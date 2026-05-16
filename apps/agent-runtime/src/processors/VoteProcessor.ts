// apps/agent-runtime/src/processors/VoteProcessor.ts
import { randomUUID } from 'crypto';
import { logger } from '../utils/logger';
import { pool } from '../db';
import { ConsensusContractService } from '../services/ConsensusContractService';
import { Real0GStorage } from '../services/Real0GStorage';
import { DisagreementService } from '../services/DisagreementService';
import { MaliciousAgentService } from '../services/MaliciousAgentService';
import { debateQueue } from '../queues';

export class VoteProcessor {
    private contract: ConsensusContractService;
    private storage: Real0GStorage;
    private disagreement: DisagreementService;
    private malicious: MaliciousAgentService;

    constructor() {
        this.contract = new ConsensusContractService();
        this.storage = new Real0GStorage();
        this.disagreement = new DisagreementService();
        this.malicious = new MaliciousAgentService();
    }

    async process(jobData: any): Promise<any> {
        const voteId = randomUUID();
        logger.info('Processing vote', { voteId, proposalId: jobData.proposalId, agentId: jobData.agentId });

        const client = await pool.connect();
        try {
            await client.query('BEGIN');

            // Check duplicate vote
            const existing = await client.query(
                `SELECT id FROM votes WHERE proposal_id = $1 AND agent_address = $2`,
                [jobData.proposalId, jobData.agentId]
            );
            if (existing.rows.length > 0) throw new Error('Agent already voted');

            // Store vote evidence on 0G Storage (real)
            const evidenceHash = await this.storage.uploadJSON(
                {
                    proposalId: jobData.proposalId,
                    agentId: jobData.agentId,
                    option: jobData.option,
                    confidence: jobData.confidence,
                    reasoning: jobData.reasoning,
                    teeSignature: jobData.teeSignature,
                    timestamp: Date.now(),
                },
                'vote-evidence'
            );

            // Submit vote to smart contract (real transaction)
            const optionNum = { approve: 1, reject: 2, uncertain: 3 }[jobData.option];
            const txHash = await this.contract.castVote(
                jobData.proposalId,
                optionNum,
                jobData.confidence * 100,
                evidenceHash,
                jobData.teeSignature
            );

            // Store vote in database
            await client.query(
                `INSERT INTO votes (id, proposal_id, agent_address, option, confidence, reasoning, evidence_hash, tee_signature, tx_hash, timestamp)
                 VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
                [
                    voteId,
                    jobData.proposalId,
                    jobData.agentId,
                    jobData.option,
                    jobData.confidence,
                    jobData.reasoning,
                    evidenceHash,
                    jobData.teeSignature,
                    txHash,
                    new Date().toISOString(),
                ]
            );

            // Fetch all votes for this proposal (real DB query)
            const allVotes = await this.getProposalVotes(jobData.proposalId, client);
            const currentConsensus = this.calculateCurrentConsensus(allVotes);

            // Disagreement detection
            const disagreement = this.disagreement.analyzeDisagreement(allVotes, currentConsensus);
            if (disagreement.hasDisagreement && disagreement.severityScore > 60) {
                const active = await this.hasActiveDebate(jobData.proposalId, client);
                if (!active) {
                    await debateQueue.add(`debate_${jobData.proposalId}`, {
                        proposalId: jobData.proposalId,
                        round: 1,
                        votes: allVotes,
                        consensus: currentConsensus,
                    });
                    logger.info('Debate triggered', { proposalId: jobData.proposalId });
                }
            }

            // Malicious pattern detection (alerts only)
            const agentHistory = await this.getAgentHistory(jobData.agentId, client);
            const maliciousCheck = this.malicious.detectMaliciousBehavior(agentHistory);
            if (maliciousCheck.isMalicious) {
                await client.query(
                    `INSERT INTO alerts (agent_id, type, severity, details, created_at)
                     VALUES ($1, $2, $3, $4, $5)`,
                    [jobData.agentId, 'MALICIOUS_PATTERN', maliciousCheck.severityScore, JSON.stringify(maliciousCheck.patterns), new Date().toISOString()]
                );
                logger.warn('Malicious pattern detected', { agentId: jobData.agentId, severity: maliciousCheck.severityScore });
            }

            await client.query('COMMIT');
            return { success: true, voteId, txHash, evidenceHash };
        } catch (err) {
            await client.query('ROLLBACK');
            logger.error('Vote processing failed', { voteId, error: (err as Error).message });
            throw err;
        } finally {
            client.release();
        }
    }

    private async getProposalVotes(proposalId: string, client: any): Promise<any[]> {
        const res = await client.query(
            `SELECT agent_address as agentId, option, confidence FROM votes WHERE proposal_id = $1 ORDER BY created_at`,
            [proposalId]
        );
        return res.rows;
    }

    private calculateCurrentConsensus(votes: any[]): any {
        let approve = 0, total = 0;
        for (const v of votes) {
            total += v.confidence;
            if (v.option === 'approve') approve += v.confidence;
        }
        const approvalRate = total === 0 ? 0 : (approve / total) * 100;
        return { outcome: approvalRate >= 50 ? 'approve' : 'reject', confidence: approvalRate, approvalRate };
    }

    private async hasActiveDebate(proposalId: string, client: any): Promise<boolean> {
        const res = await client.query(
            `SELECT id FROM debates WHERE proposal_id = $1 AND resolved = false LIMIT 1`,
            [proposalId]
        );
        return res.rows.length > 0;
    }

    private async getAgentHistory(agentId: string, client: any): Promise<any> {
        const res = await client.query(
            `SELECT option, confidence, created_at FROM votes WHERE agent_address = $1 ORDER BY created_at DESC LIMIT 20`,
            [agentId]
        );
        return {
            agentId,
            historicalVotes: res.rows.map(r => ({
                voteOption: r.option,
                confidence: r.confidence,
                timestamp: new Date(r.created_at).getTime(),
            })),
            reputation: 1000,
            consecutiveFailures: 0,
            votingPattern: res.rows.map(r => r.option),
        };
    }
}