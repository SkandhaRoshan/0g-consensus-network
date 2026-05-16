import { Router } from 'express';
import { pool } from '../db/schema';

const router = Router();

router.get('/', async (req, res) => {
    const proposalsResult = await pool.query('SELECT COUNT(*) FROM proposals');
    const completedResult = await pool.query("SELECT COUNT(*) FROM proposals WHERE status = 'COMPLETED'");
    const agentsResult = await pool.query('SELECT COUNT(*) FROM agents');
    const votesResult = await pool.query('SELECT COUNT(*) FROM votes');
    res.json({
        totalProposals: parseInt(proposalsResult.rows[0].count),
        completedProposals: parseInt(completedResult.rows[0].count),
        activeAgents: parseInt(agentsResult.rows[0].count),
        totalVotes: parseInt(votesResult.rows[0].count),
        timestamp: Date.now()
    });
});

export default router;
