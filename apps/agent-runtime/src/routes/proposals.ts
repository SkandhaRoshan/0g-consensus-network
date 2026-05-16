import { Router } from 'express';
import { z } from 'zod';
import { randomUUID } from 'crypto';
import { proposalQueue } from '../queues';
import { logger } from '../utils/logger';
import { pool } from '../db/schema';
import { Real0GStorage } from '../services/Real0GStorage';

const router = Router();
const storage = new Real0GStorage();

const CreateProposalSchema = z.object({
    title: z.string().min(5).max(200),
    description: z.string().min(20),
    context: z.any(),
    agents: z.array(z.string().regex(/^0x[a-fA-F0-9]{40}$/)).min(3),
    consensusType: z.enum(['MAJORITY', 'SUPER_MAJORITY', 'UNANIMOUS', 'WEIGHTED', 'QUADRATIC']).default('MAJORITY'),
    threshold: z.number().min(51).max(100).default(60),
    duration: z.number().min(300).max(604800).default(86400),
});

router.get('/', async (req, res) => {
    const { status, limit = '50', offset = '0' } = req.query;
    const parsedLimit = Math.min(Number(limit) || 50, 100);
    const parsedOffset = Number(offset) || 0;

    let query = 'SELECT * FROM proposals';
    const params: any[] = [];
    if (status) {
        query += ' WHERE status = $1';
        params.push(status);
    }
    query += ' ORDER BY created_at DESC LIMIT $' + (params.length + 1) + ' OFFSET $' + (params.length + 2);
    params.push(parsedLimit, parsedOffset);

    const countQuery = status
        ? 'SELECT COUNT(*) as total FROM proposals WHERE status = $1'
        : 'SELECT COUNT(*) as total FROM proposals';
    const countParams = status ? [status] : [];
    const countResult = await pool.query(countQuery, countParams);
    const total = parseInt(countResult.rows[0].total);

    const result = await pool.query(query, params);
    res.json({
        proposals: result.rows,
        total,
        limit: parsedLimit,
        offset: parsedOffset,
    });
});

router.get('/:id', async (req, res) => {
    const { id } = req.params;
    const result = await pool.query('SELECT * FROM proposals WHERE id = $1 OR on_chain_id = $1', [id]);
    if (result.rows.length === 0) return res.status(404).json({ error: 'Proposal not found' });
    const votes = await pool.query('SELECT * FROM votes WHERE proposal_id = $1 ORDER BY timestamp DESC', [result.rows[0].id]);
    res.json({ ...result.rows[0], votes: votes.rows });
});

router.post('/', async (req, res) => {
    const validated = CreateProposalSchema.parse(req.body);
    const proposalId = randomUUID();
    const onChainId = proposalId;

    const contextHash = await storage.uploadJSON(validated.context, 'proposal-context');

    await pool.query(
        `INSERT INTO proposals (id, on_chain_id, title, description, context_hash, status, consensus_type, threshold, created_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
        [proposalId, onChainId, validated.title, validated.description, contextHash, 'PENDING', validated.consensusType, validated.threshold, new Date()]
    );

    await proposalQueue.add('process-proposal', {
        proposalId,
        title: validated.title,
        description: validated.description,
        context: validated.context,
        agents: validated.agents,
        consensusType: validated.consensusType,
        threshold: validated.threshold,
        duration: validated.duration,
    });

    logger.info('Proposal created', { proposalId, title: validated.title });
    res.json({
        proposalId,
        contextHash,
        status: 'queued',
        message: 'Proposal stored in database and queued for on‑chain creation',
    });
});

export default router;
