import { Router } from 'express';
import { z } from 'zod';
import { randomUUID } from 'crypto';
import { pool } from '../db/schema';
import { logger } from '../utils/logger';
import { ethers } from 'ethers';

const router = Router();

const RegisterAgentSchema = z.object({
    address: z.string().regex(/^0x[a-fA-F0-9]{40}$/),
    name: z.string().min(3).max(64),
    specialization: z.string().optional(),
    endpoint: z.string().url().optional(),
});

// Get all agents
router.get('/', async (req, res) => {
    const result = await pool.query('SELECT * FROM agents ORDER BY created_at DESC');
    res.json({ agents: result.rows, total: result.rowCount });
});

// Get single agent
router.get('/:address', async (req, res) => {
    const { address } = req.params;
    const result = await pool.query('SELECT * FROM agents WHERE address = $1', [address]);
    if (result.rows.length === 0) return res.status(404).json({ error: 'Agent not found' });
    res.json(result.rows[0]);
});

// Register a new agent (stores in DB and optionally calls on‑chain registry)
router.post('/register', async (req, res) => {
    const validated = RegisterAgentSchema.parse(req.body);

    // 1. Store in PostgreSQL
    const result = await pool.query(
        `INSERT INTO agents (address, name, specialization, endpoint, reputation, is_active, is_verified, created_at)
         VALUES ($1, $2, $3, $4, 1000, true, false, NOW())
         ON CONFLICT (address) DO UPDATE SET
             name = EXCLUDED.name,
             specialization = EXCLUDED.specialization,
             endpoint = EXCLUDED.endpoint,
             last_active = NOW()
         RETURNING *`,
        [validated.address, validated.name, validated.specialization || null, validated.endpoint || null]
    );

    // 2. (Optional) Call smart contract to register agent on‑chain.
    //    For the demo, we just log. You can integrate your AgentRegistry contract here.
    logger.info('New agent registered in database', { address: validated.address, name: validated.name });

    res.json({
        success: true,
        agent: result.rows[0],
        message: 'Agent registered in database. On‑chain registration can be added.',
    });
});

export default router;
