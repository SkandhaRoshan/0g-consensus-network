// apps/agent-runtime/src/processors/AuditProcessor.ts
import { logger } from '../utils/logger';
import { pool } from '../db';
import { ConsensusContractService } from '../services/ConsensusContractService';
import { Real0GStorage } from '../services/Real0GStorage';

export class AuditProcessor {
    private contract: ConsensusContractService;
    private storage: Real0GStorage;

    constructor() {
        this.contract = new ConsensusContractService();
        this.storage = new Real0GStorage();
    }

    async process(data: any): Promise<any> {
        const start = Date.now();
        logger.info('Audit started', { proposalId: data.proposalId, votes: data.votes?.length });

        // 1. Verify each vote's evidence on 0G Storage
        const storageVerifications = [];
        if (data.votes) {
            for (const vote of data.votes) {
                const isStored = await this.storage.verifyStorage(vote.evidenceHash);
                storageVerifications.push({ voteId: vote.id, stored: isStored });
            }
        }

        // 2. Fetch final on‑chain consensus result
        let onChainResult = null;
        try {
            onChainResult = await this.contract.getConsensusResult(data.proposalId);
        } catch (err) {
            logger.warn('Could not fetch on‑chain result', { proposalId: data.proposalId, error: (err as Error).message });
        }

        // 3. Store audit report on 0G Storage
        const auditReport = {
            proposalId: data.proposalId,
            timestamp: new Date().toISOString(),
            storageVerifications,
            onChainResult,
            status: 'COMPLETED',
        };
        const auditHash = await this.storage.uploadJSON(auditReport, 'audit-report');

        // 4. Record audit in database
        const client = await pool.connect();
        try {
            await client.query(
                `INSERT INTO audits (proposal_id, audit_hash, proof_count, status, report_uri, timestamp)
                 VALUES ($1, $2, $3, $4, $5, $6)`,
                [
                    data.proposalId,
                    auditHash,
                    data.votes?.length || 0,
                    onChainResult ? 'PASSED' : 'PENDING',
                    `0g://audit/${auditHash}`,
                    new Date().toISOString(),
                ]
            );
        } finally {
            client.release();
        }

        const duration = Date.now() - start;
        logger.info('Audit completed', { proposalId: data.proposalId, duration, auditHash });
        return { success: true, auditHash, duration };
    }
}