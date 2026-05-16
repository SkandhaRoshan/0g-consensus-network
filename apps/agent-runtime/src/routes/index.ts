import { Router } from 'express';
import proposalsRouter from './proposals';
import votesRouter from './votes';
import agentsRouter from './agents';
import storageRouter from './storage';
import teeRouter from './tee';
import statsRouter from './stats';
import networkRouter from './network';
import healthRouter from './health';
import metricsRouter from './metrics';

const router = Router();

router.use('/proposals', proposalsRouter);
router.use('/votes', votesRouter);
router.use('/agents', agentsRouter);
router.use('/storage', storageRouter);
router.use('/tee', teeRouter);
router.use('/stats', statsRouter);
router.use('/network', networkRouter);
router.use('/health', healthRouter);
router.use('/metrics', metricsRouter);

export default router;
