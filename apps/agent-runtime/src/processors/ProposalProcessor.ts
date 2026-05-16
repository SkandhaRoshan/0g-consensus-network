import { randomUUID } from 'crypto';
import { logger } from '../utils/logger';
import { pool } from '../db';
import { Real0GStorage } from '../services/Real0GStorage';
import { Real0GCompute } from '../services/Real0GCompute';
import { ConsensusContractService } from '../services/ConsensusContractService';
import { AgentRegistryService } from '../services/AgentRegistryService';
import { TEEService } from '../services/TEEService';
import { proposalQueue, debateQueue } from '../queues';

export class ProposalProcessor {
    private storage: Real0GStorage;
    private compute: Real0GCompute;
    private consensus: ConsensusContractService;
    private registry: AgentRegistryService;
    private tee: TEEService;

    constructor() {
        this.storage = new Real0GStorage();
        this.compute = new Real0GCompute();
        this.consensus = new ConsensusContractService();
        this.registry = new AgentRegistryService();
        this.tee = new TEEService();
    }

    private async withRetry<T>(fn: () => Promise<T>, retries = 3): Promise<T> {
        for (let i = 0; i < retries; i++) {
            try {
                return await fn();
            } catch (err) {
                if (i === retries - 1) throw err;
                await new Promise(resolve => setTimeout(resolve, 1000 * Math.pow(2, i)));
            }
        }
        throw new Error('Retry exhausted');
    }

    async process(data: any): Promise<any> {
        const workflowId = randomUUID();
        logger.info('Processing proposal', { workflowId, title: data.title });

        try {
            const contextHash = await this.withRetry(() =>
                this.storage.uploadJSON(
                    { proposalId: data.proposalId, title: data.title, description: data.description, context: data.context, timestamp: Date.now() },
                    'proposal-context'
                )
            );

            const selectedAgents = await Promise.all(data.agents.map((addr: string) => this.registry.getAgentProfile(addr)));
            const onChainId = await this.withRetry(() =>
                this.consensus.createProposal({
                    title: data.title,
                    description: data.description,
                    contextHash,
                    consensusType: data.consensusType,
                    threshold: data.threshold,
                    duration: data.duration,
                    agents: selectedAgents.map((a: any) => a.address),
                })
            );

            await pool.query(
                `INSERT INTO proposal_workflows (id, proposal_id, status, created_at) VALUES ($1, $2, $3, $4)`,
                [workflowId, onChainId, 'ACTIVE', new Date().toISOString()]
            );

            const evaluations = await Promise.all(
                selectedAgents.map(agent => this.evaluateAgent(agent, data.context, onChainId))
            );

            await Promise.all(evaluations.map(ev =>
                this.consensus.submitVote({
                    proposalId: onChainId,
                    agentId: ev.agentId,
                    option: { approve: 1, reject: 2, uncertain: 3 }[ev.vote],
                    confidence: ev.confidence * 100,
                    evidenceHash: ev.evidenceHash,
                    teeSignature: ev.signature,
                    teeAttestation: ev.teeAttestation,
                })
            ));

            const initialConsensus = this.calculateConsensus(evaluations, data.threshold);
            if (this.needsDebate(initialConsensus)) {
                await debateQueue.add(`debate_${onChainId}`, { proposalId: onChainId, evaluations, context: data.context });
            }

            logger.info('Proposal processed', { workflowId, onChainId, evaluations: evaluations.length });
            return { proposalId: data.proposalId, onChainId, contextHash, evaluations: evaluations.length };
        } catch (err) {
            logger.error('Proposal processing failed', { workflowId, error: (err as Error).message });
            throw err;
        }
    }

    private async evaluateAgent(agent: any, context: any, proposalId: string) {
        const teeResult = await this.compute.generateTEEReasoning(
            `You are ${agent.name}. Evaluate proposal. Return JSON: {"vote":"approve|reject|uncertain","confidence":0-100,"reasoning":"text"}`,
            context
        );
        const parsed = JSON.parse(teeResult.reasoning);
        const vote = parsed.vote;
        const confidence = Math.min(100, Math.max(0, Number(parsed.confidence)));
        const reasoning = parsed.reasoning;

        const evidenceHash = await this.storage.uploadJSON(
            { agentId: agent.address, vote, confidence, reasoning, teeVerified: teeResult.teeVerified },
            'vote-evidence'
        );
        const signature = await this.tee.generateVoteSignature({ proposalId, agentId: agent.address, vote, confidence, evidenceHash });

        return { agentId: agent.address, vote, confidence, reasoning, evidenceHash, teeAttestation: teeResult.attestation || '', signature };
    }

    private calculateConsensus(evaluations: any[], threshold: number) {
        let approve = 0, total = 0;
        for (const e of evaluations) {
            total += e.confidence;
            if (e.vote === 'approve') approve += e.confidence;
        }
        const rate = total === 0 ? 0 : (approve / total) * 100;
        return { outcome: rate >= threshold ? 'approve' : 'reject', approvalRate: rate };
    }

    private needsDebate(consensus: any) {
        return Math.abs(consensus.approvalRate - 60) < 10 && consensus.outcome !== 'approve';
    }
}