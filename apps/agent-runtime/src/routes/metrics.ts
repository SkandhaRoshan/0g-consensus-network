import { Router } from 'express';
import { pool } from '../db/schema';

const router = Router();

router.get('/', async (req, res) => {
  const [proposalsCount, votesCount, agentsCount] = await Promise.all([
    pool.query('SELECT COUNT(*) FROM proposals'),
    pool.query('SELECT COUNT(*) FROM votes'),
    pool.query('SELECT COUNT(*) FROM agents WHERE is_active = true'),
  ]);
  res.set('Content-Type', 'text/plain');
  res.send(`
# HELP consensus_proposals_total Total number of proposals
# TYPE consensus_proposals_total counter
consensus_proposals_total ${proposalsCount.rows[0].count}
# HELP consensus_votes_total Total number of votes
# TYPE consensus_votes_total counter
consensus_votes_total ${votesCount.rows[0].count}
# HELP consensus_active_agents Current active agents
# TYPE consensus_active_agents gauge
consensus_active_agents ${agentsCount.rows[0].count}
# HELP consensus_uptime_seconds System uptime
# TYPE consensus_uptime_seconds gauge
consensus_uptime_seconds ${process.uptime()}
`);
});

export default router;
