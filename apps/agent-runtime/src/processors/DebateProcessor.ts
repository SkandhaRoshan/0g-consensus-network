// apps/agent-runtime/src/processors/DebateProcessor.ts
import { logger } from '../utils/logger';
import { pool } from '../db';
import { Real0GCompute } from '../services/Real0GCompute';
import { Real0GStorage } from '../services/Real0GStorage';

export class DebateProcessor {
    private compute: Real0GCompute;
    private storage: Real0GStorage;

    constructor() {
        this.compute = new Real0GCompute();
        this.storage = new Real0GStorage();
    }

    async process(data: any): Promise<any> {
        const start = Date.now();
        logger.info('Debate round started', { proposalId: data.proposalId, round: data.round });

        const { proposalId, round, votes, consensus } = data;

        // Separate opposing views
        const approveVotes = votes?.filter(v => v.option === 'approve') || [];
        const rejectVotes = votes?.filter(v => v.option === 'reject') || [];

        let rebuttals = [];
        if (approveVotes.length > 0 && rejectVotes.length > 0) {
            // Generate rebuttals using real 0G Compute
            for (const a of approveVotes.slice(0, 2)) {
                for (const r of rejectVotes.slice(0, 2)) {
                    const prompt = `Agent A approved with confidence ${a.confidence}. Reasoning: ${a.reasoning || 'N/A'}
Agent R rejected with confidence ${r.confidence}. Reasoning: ${r.reasoning || 'N/A'}
Generate a short rebuttal from the APPROVE side.`;
                    const result = await this.compute.generateTEEReasoning(prompt, {});
                    rebuttals.push({
                        from: a.agentId,
                        to: r.agentId,
                        content: result.reasoning,
                        teeVerified: result.teeVerified,
                    });
                }
            }

            // Store each rebuttal on 0G Storage
            const stored = [];
            for (const r of rebuttals) {
                const hash = await this.storage.uploadJSON(r, 'debate-argument');
                stored.push({ ...r, rootHash: hash });
            }

            // Record debate round in database
            const client = await pool.connect();
            try {
                await client.query(
                    `INSERT INTO debates (proposal_id, round_number, arguments, participants, start_time, resolved)
                     VALUES ($1, $2, $3, $4, $5, false)`,
                    [
                        proposalId,
                        round,
                        JSON.stringify(stored),
                        JSON.stringify([...approveVotes.map(v => v.agentId), ...rejectVotes.map(v => v.agentId)]),
                        new Date().toISOString(),
                    ]
                );
            } finally {
                client.release();
            }
        }

        const duration = Date.now() - start;
        logger.info('Debate round completed', { proposalId: data.proposalId, round: data.round, rebuttals: rebuttals.length, duration });
        return { success: true, rebuttals, duration };
    }
}