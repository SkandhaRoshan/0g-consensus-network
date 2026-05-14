import { debateQueue } from "../queues";
import { ZeroGStorageService } from '../services/ZeroGStorageService'
import { ZeroGComputeService } from '../services/ZeroGComputeService'
import { ConsensusContractService } from '../services/ConsensusContractService'
import { AgentRegistryService } from '../services/AgentRegistryService'
import { TEEService } from '../services/TEEService'
import { logger } from '../utils/logger'
import { MetricsCollector } from '../utils/metrics'

interface ProposalData {
  proposalId: string
  title: string
  description: string
  context: any
  agents: string[]
  consensusType: string
  threshold: number
  duration: number
}

interface AgentEvaluation {
  agentId: string
  vote: 'approve' | 'reject' | 'uncertain'
  confidence: number
  reasoning: string
  evidenceHash: string
  teeAttestation: string
  signature: string
}

export class ProposalProcessor {
  private storage: ZeroGStorageService
  private compute: ZeroGComputeService
  private consensus: ConsensusContractService
  private registry: AgentRegistryService
  private tee: TEEService
  private metrics: MetricsCollector

  constructor() {
    this.storage = new ZeroGStorageService()
    this.compute = new ZeroGComputeService()
    this.consensus = new ConsensusContractService()
    this.registry = new AgentRegistryService()
    this.tee = new TEEService()
    this.metrics = new MetricsCollector()
  }

  async process(data: ProposalData): Promise<any> {
    const startTime = Date.now()
    logger.info(`Processing proposal ${data.proposalId}`)

    try {
      // Step 1: Validate proposal data
      await this.validateProposal(data)

      // Step 2: Store proposal context in 0G Storage
      const contextHash = await this.storage.uploadProposalContext({
        proposalId: data.proposalId,
        title: data.title,
        description: data.description,
        context: data.context,
        timestamp: Date.now()
      })

      // Step 3: Select optimal agents based on reputation and specialization
      const selectedAgents = await this.selectOptimalAgents(data.agents, data.context)

      // Step 4: Create on-chain proposal
      const onChainId = await this.consensus.createProposal({
        title: data.title,
        description: data.description,
        contextHash,
        consensusType: data.consensusType,
        threshold: data.threshold,
        duration: data.duration,
        agents: selectedAgents.map(a => a.address)
      })

      // Step 5: Parallel agent evaluation
      const evaluations = await this.evaluateAgentsInParallel(
        selectedAgents,
        data.context,
        data.proposalId
      )

      // Step 6: Aggregate results and submit votes
      const voteResults = await this.submitVotes(onChainId, evaluations)

      // Step 7: Calculate initial consensus
      const initialConsensus = this.calculateConsensus(evaluations, data.threshold)

      // Step 8: Check if debate is needed
      if (this.needsDebate(initialConsensus)) {
        await this.initiateDebateRound(onChainId, evaluations, data.context)
      }

      // Record metrics
      const duration = Date.now() - startTime
      this.metrics.recordProposalProcessing(duration, evaluations.length)

      logger.info(`Proposal ${data.proposalId} processed successfully in ${duration}ms`)

      return {
        proposalId: data.proposalId,
        onChainId,
        contextHash,
        evaluations: evaluations.length,
        initialConsensus,
        duration
      }

    } catch (error) {
      logger.error(`Failed to process proposal ${data.proposalId}:`, error)
      this.metrics.recordProposalError(error.message)
      throw error
    }
  }

  private async validateProposal(data: ProposalData): Promise<void> {
    if (!data.title || data.title.length < 5) {
      throw new Error('Invalid proposal title')
    }
    if (!data.description || data.description.length < 20) {
      throw new Error('Invalid proposal description')
    }
    if (!data.agents || data.agents.length < 3) {
      throw new Error('Need at least 3 agents')
    }
    if (data.duration < 300 || data.duration > 604800) {
      throw new Error('Invalid duration range')
    }
  }

  private async selectOptimalAgents(agentAddresses: string[], context: any) {
    const agentProfiles = await Promise.all(
      agentAddresses.map(async addr => ({
        address: addr,
        profile: await this.registry.getAgentProfile(addr)
      }))
    )

    // Score agents based on context relevance
    const scoredAgents = agentProfiles.map(agent => ({
      ...agent,
      score: this.calculateAgentScore(agent.profile, context)
    }))

    // Sort by score and return top N
    return scoredAgents
      .sort((a, b) => b.score - a.score)
      .slice(0, Math.min(7, agentAddresses.length))
  }

  private calculateAgentScore(profile: any, context: any): number {
    let score = profile.reputation / 1000 // Base reputation score

    // Boost based on specialization match
    if (context.domain && profile.specializations.includes(context.domain)) {
      score *= 1.5
    }

    // Boost based on historical performance
    if (profile.successRate > 0.7) {
      score *= (1 + profile.successRate)
    }

    // Penalize if recently failed
    if (profile.consecutiveFailures > 3) {
      score *= 0.7
    }

    return score
  }

  private async evaluateAgentsInParallel(
    agents: any[],
    context: any,
    proposalId: string
  ): Promise<AgentEvaluation[]> {
    const evaluationPromises = agents.map(agent =>
      this.evaluateSingleAgent(agent, context, proposalId)
    )

    return await Promise.all(evaluationPromises)
  }

  private async evaluateSingleAgent(
    agent: any,
    context: any,
    proposalId: string
  ): Promise<AgentEvaluation> {
    try {
      // Generate TEE-sealed reasoning
      const teeResult = await this.compute.generateReasoning({
        model: agent.profile.preferredModel || 'zai-org/GLM-5-FP8',
        messages: [
          {
            role: 'system',
            content: `You are ${agent.profile.name}, an AI agent with specialization in ${agent.profile.specializations.join(', ')}. 
                      Your reputation score is ${agent.profile.reputation}. 
                      Analyze the proposal and provide a reasoned vote.`
          },
          {
            role: 'user',
            content: JSON.stringify(context)
          }
        ],
        temperature: 0.7,
        maxTokens: 2000,
        verify_tee: true
      })

      // Extract vote from reasoning
      const { vote, confidence, reasoning } = this.extractVoteFromReasoning(
        teeResult.choices[0].message.content
      )

      // Store reasoning in 0G Storage
      const evidenceHash = await this.storage.uploadAgentReasoning({
        proposalId,
        agentId: agent.address,
        reasoning,
        teeVerified: teeResult.x_0g_trace?.tee_verified || false,
        providerAddress: teeResult.x_0g_trace?.provider,
        timestamp: Date.now()
      })

      // Generate TEE signature for the vote
      const signature = await this.tee.generateVoteSignature({
        proposalId,
        agentId: agent.address,
        vote,
        confidence,
        evidenceHash
      })

      return {
        agentId: agent.address,
        vote,
        confidence,
        reasoning,
        evidenceHash,
        teeAttestation: teeResult.x_0g_trace?.attestation || '',
        signature
      }

    } catch (error) {
      logger.error(`Failed to evaluate agent ${agent.address}:`, error)
      
      // Return default uncertain vote on error
      return {
        agentId: agent.address,
        vote: 'uncertain',
        confidence: 30,
        reasoning: 'Evaluation failed, defaulting to uncertain',
        evidenceHash: '',
        teeAttestation: '',
        signature: ''
      }
    }
  }

  private extractVoteFromReasoning(reasoning: string): {
    vote: 'approve' | 'reject' | 'uncertain'
    confidence: number
    reasoning: string
  } {
    // Extract vote pattern
    const votePattern = /VOTE:\s*(APPROVE|REJECT|UNCERTAIN)/i
    const confidencePattern = /CONFIDENCE:\s*(\d+(?:\.\d+)?)/i
    const reasoningPattern = /REASONING:\s*(.*?)(?=\n\n|\nVOTE|$)/is

    const voteMatch = reasoning.match(votePattern)
    const confidenceMatch = reasoning.match(confidencePattern)
    const reasoningMatch = reasoning.match(reasoningPattern)

    const vote = voteMatch
      ? voteMatch[1].toLowerCase() as 'approve' | 'reject' | 'uncertain'
      : 'uncertain'

    let confidence = confidenceMatch
      ? parseFloat(confidenceMatch[1])
      : 50

    // Ensure confidence is within bounds
    confidence = Math.min(100, Math.max(0, confidence))

    const extractedReasoning = reasoningMatch
      ? reasoningMatch[1].trim()
      : reasoning

    return {
      vote,
      confidence,
      reasoning: extractedReasoning
    }
  }

  private async submitVotes(
    onChainId: string,
    evaluations: AgentEvaluation[]
  ): Promise<any[]> {
    const votePromises = evaluations.map(evaluation =>
      this.consensus.submitVote({
        proposalId: onChainId,
        agentId: evaluation.agentId,
        option: this.mapVoteToOption(evaluation.vote),
        confidence: evaluation.confidence,
        evidenceHash: evaluation.evidenceHash,
        teeSignature: evaluation.signature,
        teeAttestation: evaluation.teeAttestation
      })
    )

    return await Promise.allSettled(votePromises)
  }

  private mapVoteToOption(vote: string): number {
    const mapping = {
      approve: 1,
      reject: 2,
      uncertain: 3
    }
    return mapping[vote] || 3
  }

  private calculateConsensus(
    evaluations: AgentEvaluation[],
    threshold: number
  ): any {
    let approveWeight = 0
    let rejectWeight = 0
    let totalConfidence = 0

    for (const evaluation of evaluations) {
      const weightedConfidence = evaluation.confidence / 100
      
      if (evaluation.vote === 'approve') {
        approveWeight += weightedConfidence
      } else if (evaluation.vote === 'reject') {
        rejectWeight += weightedConfidence
      }
      
      totalConfidence += weightedConfidence
    }

    const approvalRate = totalConfidence > 0
      ? (approveWeight / totalConfidence) * 100
      : 0

    const reachedConsensus = approvalRate >= threshold
    const outcome = reachedConsensus ? 'approve' : 'reject'

    return {
      outcome,
      approvalRate,
      threshold,
      approveWeight,
      rejectWeight,
      totalConfidence,
      reachedConsensus
    }
  }

  private needsDebate(consensus: any): boolean {
    // Debate needed if consensus is close (within 10% of threshold)
    const proximity = Math.abs(consensus.approvalRate - consensus.threshold)
    return proximity < 10 && !consensus.reachedConsensus
  }

  private async initiateDebateRound(
    proposalId: string,
    evaluations: AgentEvaluation[],
    context: any
  ): Promise<void> {
    logger.info(`Initiating debate round for proposal ${proposalId}`)
    
    // Identify opposing viewpoints
    const approvers = evaluations.filter(e => e.vote === 'approve')
    const rejecters = evaluations.filter(e => e.vote === 'reject')
    
    if (approvers.length === 0 || rejecters.length === 0) return
    
    // Generate debate prompts
    const debatePrompts = await this.generateDebatePrompts(
      approvers,
      rejecters,
      context
    )
    
    // Queue debate jobs
    for (const prompt of debatePrompts) {
      await debateQueue.add('debate-round', {
        proposalId,
        ...prompt
      })
    }
  }

  private async generateDebatePrompts(
    approvers: AgentEvaluation[],
    rejecters: AgentEvaluation[],
    context: any
  ): Promise<any[]> {
    const prompts = []
    
    // Generate prompts for approvers to defend their position
    for (const approver of approvers.slice(0, 2)) {
      prompts.push({
        type: 'defense',
        agentId: approver.agentId,
        position: 'approve',
        opposingArguments: rejecters.map(r => r.reasoning),
        context
      })
    }
    
    // Generate prompts for rejecters to defend their position
    for (const rejecter of rejecters.slice(0, 2)) {
      prompts.push({
        type: 'defense',
        agentId: rejecter.agentId,
        position: 'reject',
        opposingArguments: approvers.map(a => a.reasoning),
        context
      })
    }
    
    return prompts
  }
}
