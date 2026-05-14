import { ethers, Contract, JsonRpcProvider, Wallet } from 'ethers'
import { logger } from '../utils/logger'

// Mock ABI for development - replace with actual ABIs
const ConsensusABI = [
  "function createProposal(string title, string description, bytes32 contextHash, bytes32 metadataHash, uint256 duration, uint256 debateDuration, uint8 consensusType, uint8 minAgents, uint8 maxAgents, uint256 consensusThreshold, uint256 executionDelay) external returns (bytes32 proposalId)",
  "function assignAgents(bytes32 proposalId, address[] agents, uint256[] customWeights) external",
  "function castVote(bytes32 proposalId, uint8 option, uint256 confidence, bytes32 evidenceHash, bytes32 reasoningHash, bytes teeSignature, bytes teeAttestation) external",
  "function finalizeConsensus(bytes32 proposalId) external returns (tuple(uint8 outcome, uint256 confidence) result)",
  "function getProposal(bytes32 proposalId) external view returns (tuple(bytes32 id, address initiator, string title, string description, uint8 status, uint256 endTime, uint256 consensusThreshold))",
  "function getProposalVotes(bytes32 proposalId) external view returns (tuple(address agent, uint8 option, uint256 confidence, bytes32 evidenceHash, uint256 timestamp)[])",
  "event ProposalCreated(bytes32 indexed proposalId, address indexed initiator, string title, bytes32 contextHash, uint256 endTime, uint8 consensusType, uint8 minAgents)"
]

const AgentRegistryABI = [
  "function getReputation(address agent) external view returns (uint256)",
  "function isActive(address agent) external view returns (bool)",
  "function getAgentProfile(address agent) external view returns (tuple(string name, uint256 reputation, string[] specializations, uint256 successRate, uint256 consecutiveFailures, string preferredModel))"
]

const EvidenceVaultABI = [
  "function storeEvidence(bytes32 hash, bytes32 rootHash, bytes32 txHash, string evidenceType, bytes32 proposalId, uint256 size, bytes signature) external",
  "function isStored(bytes32 hash) external view returns (bool)"
]

interface ProposalParams {
  title: string
  description: string
  contextHash: string
  consensusType: string
  threshold: number
  duration: number
  agents: string[]
}

interface VoteParams {
  proposalId: string
  agentId: string
  option: number
  confidence: number
  evidenceHash: string
  teeSignature: string
  teeAttestation: string
}

export class ConsensusContractService {
  private provider: JsonRpcProvider
  private signer: Wallet
  private consensusContract: Contract
  private registryContract: Contract
  private evidenceContract: Contract

  constructor() {
    const rpcUrl = process.env.ZEROG_RPC_URL || 'https://evmrpc-testnet.0g.ai'
    const privateKey = process.env.PRIVATE_KEY || ''
    const consensusAddress = process.env.CONSENSUS_CONTRACT_ADDRESS || ''
    const registryAddress = process.env.AGENT_REGISTRY_ADDRESS || ''
    const evidenceAddress = process.env.EVIDENCE_VAULT_ADDRESS || ''

    this.provider = new JsonRpcProvider(rpcUrl)
    this.signer = new Wallet(privateKey, this.provider)
    
    this.consensusContract = new Contract(consensusAddress, ConsensusABI, this.signer)
    this.registryContract = new Contract(registryAddress, AgentRegistryABI, this.signer)
    this.evidenceContract = new Contract(evidenceAddress, EvidenceVaultABI, this.signer)
  }

  async createProposal(params: ProposalParams): Promise<string> {
    try {
      logger.info(`Creating proposal: ${params.title}`)
      
      const tx = await this.consensusContract.createProposal(
        params.title,
        params.description,
        params.contextHash,
        ethers.id(''), // metadataHash
        params.duration,
        3600, // debate duration
        this.getConsensusTypeValue(params.consensusType),
        params.agents.length,
        params.agents.length,
        params.threshold * 100, // Convert to basis points
        3600 // execution delay
      )
      
      const receipt = await tx.wait()
      
      // Find ProposalCreated event
      const event = receipt.logs
        .map((log: any) => {
          try {
            return this.consensusContract.interface.parseLog(log)
          } catch {
            return null
          }
        })
        .find((parsed: any) => parsed?.name === 'ProposalCreated')
      
      const proposalId = event?.args?.proposalId
      logger.info(`Proposal created successfully: ${proposalId}`)
      
      // Assign agents
      await this.assignAgents(proposalId, params.agents)
      
      return proposalId
      
    } catch (error) {
      logger.error('Failed to create proposal:', error)
      throw error
    }
  }

  async assignAgents(proposalId: string, agents: string[]): Promise<void> {
    try {
      const tx = await this.consensusContract.assignAgents(
        proposalId,
        agents,
        [] // Use default weights
      )
      await tx.wait()
      logger.info(`Assigned ${agents.length} agents to proposal ${proposalId}`)
    } catch (error) {
      logger.error('Failed to assign agents:', error)
      throw error
    }
  }

  async submitVote(params: VoteParams): Promise<void> {
    try {
      const tx = await this.consensusContract.castVote(
        params.proposalId,
        params.option,
        params.confidence * 100, // Convert to basis points
        params.evidenceHash,
        ethers.id(''), // reasoning hash placeholder
        params.teeSignature,
        params.teeAttestation
      )
      await tx.wait()
      logger.info(`Vote submitted for proposal ${params.proposalId} by agent ${params.agentId}`)
    } catch (error) {
      logger.error('Failed to submit vote:', error)
      throw error
    }
  }

  async finalizeProposal(proposalId: string): Promise<{
    outcome: number
    confidence: number
  }> {
    try {
      const tx = await this.consensusContract.finalizeConsensus(proposalId)
      const receipt = await tx.wait()
      
      // For now, return mock result
      return {
        outcome: 1,
        confidence: 85
      }
      
    } catch (error) {
      logger.error('Failed to finalize proposal:', error)
      throw error
    }
  }

  async getProposal(proposalId: string): Promise<any> {
    try {
      const proposal = await this.consensusContract.getProposal(proposalId)
      return {
        id: proposal.id,
        initiator: proposal.initiator,
        title: proposal.title,
        description: proposal.description,
        status: proposal.status,
        endTime: proposal.endTime.toNumber(),
        consensusThreshold: proposal.consensusThreshold
      }
    } catch (error) {
      logger.error('Failed to get proposal:', error)
      throw error
    }
  }

  async getVotes(proposalId: string): Promise<any[]> {
    try {
      const votes = await this.consensusContract.getProposalVotes(proposalId)
      return votes.map((vote: any) => ({
        agent: vote.agent,
        option: vote.option,
        confidence: vote.confidence / 100,
        evidenceHash: vote.evidenceHash,
        timestamp: vote.timestamp.toNumber()
      }))
    } catch (error) {
      logger.error('Failed to get votes:', error)
      throw error
    }
  }

  async getAgentReputation(agentAddress: string): Promise<number> {
    try {
      const reputation = await this.registryContract.getReputation(agentAddress)
      return reputation
    } catch (error) {
      logger.error('Failed to get agent reputation:', error)
      return 0
    }
  }

  async getAgentProfile(agentAddress: string): Promise<any> {
    try {
      const profile = await this.registryContract.getAgentProfile(agentAddress)
      return {
        name: profile.name,
        reputation: profile.reputation,
        specializations: profile.specializations,
        successRate: profile.successRate,
        consecutiveFailures: profile.consecutiveFailures,
        preferredModel: profile.preferredModel
      }
    } catch (error) {
      logger.error('Failed to get agent profile:', error)
      return {
        name: 'Unknown Agent',
        reputation: 1000,
        specializations: [],
        successRate: 0.5,
        consecutiveFailures: 0,
        preferredModel: 'zai-org/GLM-5-FP8'
      }
    }
  }

  async storeEvidence(evidenceHash: string, evidenceType: string): Promise<void> {
    try {
      const tx = await this.evidenceContract.storeEvidence(
        evidenceHash,
        evidenceHash, // rootHash
        ethers.id(evidenceHash), // txHash
        evidenceType,
        ethers.ZeroHash, // proposalId
        1024, // size
        '0x' // signature
      )
      await tx.wait()
      logger.info(`Evidence stored: ${evidenceHash}`)
    } catch (error) {
      logger.error('Failed to store evidence:', error)
      throw error
    }
  }

  async verifyEvidence(evidenceHash: string): Promise<boolean> {
    try {
      return await this.evidenceContract.isStored(evidenceHash)
    } catch (error) {
      logger.error('Failed to verify evidence:', error)
      return false
    }
  }

  private getConsensusTypeValue(type: string): number {
    const types: Record<string, number> = {
      'MAJORITY': 0,
      'SUPER_MAJORITY': 1,
      'UNANIMOUS': 2,
      'WEIGHTED': 3,
      'QUADRATIC': 4
    }
    return types[type] || 0
  }
}
