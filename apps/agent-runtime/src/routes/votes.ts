import { Router } from 'express';
import { z } from 'zod';
import { randomUUID } from 'crypto';
import { ethers } from 'ethers';
import { voteQueue } from '../queues';
import { logger } from '../utils/logger';
import { pool } from '../db/schema';
import { Real0GStorage } from '../services/Real0GStorage';

const router = Router();
const storage = new Real0GStorage();

const SubmitVoteSchema = z.object({
    proposalId: z.string().min(1),
    agentAddress: z.string().regex(/^0x[a-fA-F0-9]{40}$/),
    option: z.enum(['approve', 'reject', 'uncertain']),
    confidence: z.number().min(0).max(100),
    reasoning: z.string().min(10),
    signature: z.string().min(1),
});

router.post('/:proposalId/vote', async (req, res) => {
    const validated = SubmitVoteSchema.parse({ ...req.body, proposalId: req.params.proposalId });

    const message = `Vote on proposal ${validated.proposalId} as ${validated.option} with confidence ${validated.confidence}`;
    try {
        const recovered = ethers.verifyMessage(message, validated.signature);
        if (recovered.toLowerCase() !== validated.agentAddress.toLowerCase()) {
            return res.status(401).json({ error: 'Invalid signature' });
        }
    } catch (err) {
        return res.status(401).json({ error: 'Signature verification failed' });
    }

    const proposalCheck = await pool.query('SELECT id FROM proposals WHERE id = $1 OR on_chain_id = $1', [validated.proposalId]);
    if (proposalCheck.rows.length === 0) {
        return res.status(404).json({ error: 'Proposal not found' });
    }
    const proposalDbId = proposalCheck.rows[0].id;

    const evidenceHash = await storage.uploadJSON(
        {
            agent: validated.agentAddress,
            option: validated.option,
            confidence: validated.confidence,
            reasoning: validated.reasoning,
            timestamp: Date.now(),
        },
        'vote-evidence'
    );

    const voteId = randomUUID();
    await pool.query(
        `INSERT INTO votes (id, proposal_id, agent_address, option, confidence, evidence_hash, tee_signature, timestamp)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
        [voteId, proposalDbId, validated.agentAddress, validated.option, validated.confidence, evidenceHash, validated.signature, new Date()]
    );

    await voteQueue.add('process-vote', {
        voteId,
        proposalId: validated.proposalId,
        agentAddress: validated.agentAddress,
        option: validated.option,
        confidence: validated.confidence,
        reasoning: validated.reasoning,
        teeSignature: validated.signature,
        evidenceHash,
    });

    logger.info('Vote recorded', { voteId, proposalId: validated.proposalId, agent: validated.agentAddress });
    res.json({
        voteId,
        evidenceHash,
        message: 'Vote stored in database and queued for on‑chain submission',
    });
});

router.get('/:proposalId/votes', async (req, res) => {
    const { proposalId } = req.params;
    const result = await pool.query(
        `SELECT v.*, a.name as agent_name
         FROM votes v
         LEFT JOIN agents a ON v.agent_address = a.address
         WHERE v.proposal_id = (SELECT id FROM proposals WHERE id = $1 OR on_chain_id = $1)
         ORDER BY v.timestamp DESC`,
        [proposalId]
    );
    res.json({ votes: result.rows });
});

export default router;
