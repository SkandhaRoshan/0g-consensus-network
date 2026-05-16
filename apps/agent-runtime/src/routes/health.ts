import { Router } from 'express';
import { pool } from '../db/schema';
import { proposalQueue } from '../queues';
import { logger } from '../utils/logger';

const router = Router();

router.get('/', async (req, res) => {
  let postgres = 'healthy', redis = 'healthy';
  try {
    await pool.query('SELECT 1');
  } catch {
    postgres = 'unhealthy';
  }
  try {
    const client = await proposalQueue.client;
    await client.ping();
  } catch {
    redis = 'unhealthy';
  }
  res.json({
    status: postgres === 'healthy' && redis === 'healthy' ? 'healthy' : 'degraded',
    timestamp: Date.now(),
    uptime: process.uptime(),
    version: '2.0.0',
    services: { postgres, redis },
  });
});

export default router;
