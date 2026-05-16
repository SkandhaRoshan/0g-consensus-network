import { Router } from 'express';
import { pool } from '../db/schema';
import { logger } from '../utils/logger';
import { Real0GStorage } from '../services/Real0GStorage';

const router = Router();
const storage = new Real0GStorage();

router.post('/upload', async (req, res) => {
  try {
    const { data, type = 'evidence' } = req.body;
    if (!data) return res.status(400).json({ error: 'Data required' });
    const rootHash = await storage.uploadJSON(data, type);
    res.json({ rootHash, size: JSON.stringify(data).length, type, timestamp: Date.now() });
  } catch (error) {
    logger.error('Failed to upload to storage:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.get('/:hash', async (req, res) => {
  try {
    const { hash } = req.params;
    const data = await storage.downloadJSON(hash);
    res.json({ rootHash: hash, data, verified: true });
  } catch (error) {
    logger.error('Failed to get from storage:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.get('/receipts', async (req, res) => {
  try {
    const result = await pool.query('SELECT root_hash, tx_hash, block_number, timestamp, storage_size FROM evidence ORDER BY timestamp DESC LIMIT 20');
    res.json(result.rows);
  } catch (error) {
    logger.error('Failed to get receipts:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;
