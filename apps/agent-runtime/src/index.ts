import dotenv from "dotenv"; dotenv.config(); console.log("ENV loaded, PRIVATE_KEY length:", process.env.PRIVATE_KEY?.length);
// apps/agent-runtime/src/index.ts
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import { errorHandler, notFoundHandler, requestLogger } from './middleware/errorHandler';
import { metricsMiddleware, metricsHandler } from './middleware/metrics';
import { logger } from './utils/logger';
import { worker } from './queues';
import { initializeDatabase, closeDatabase } from './db/init';
import { startHealthCheck, healthCheck } from './health';
import apiRouter from './routes';

const app = express();
const PORT = process.env.PORT || 3002;

// Security & standard middleware
app.use(helmet());
app.use(cors());
app.use(express.json({ limit: '10mb' }));
app.use(rateLimit({ windowMs: 15 * 60 * 1000, max: 100 }));
app.use(requestLogger);
app.use(metricsMiddleware);

// API routes
app.use('/api', apiRouter);

// Metrics endpoint (Prometheus)
app.get('/metrics', metricsHandler);

// Simple health check (used by Docker, load balancers)
app.get('/health', async (req, res) => {
    const { postgres, redis, rpc } = await healthCheck();
    const healthy = postgres && redis && rpc;
    res.status(healthy ? 200 : 503).json({
        status: healthy ? 'healthy' : 'degraded',
        services: { postgres, redis, rpc },
        timestamp: Date.now(),
    });
});

// 404 & error handlers (must be after routes)
app.use(notFoundHandler);
app.use(errorHandler);

async function start() {
    await initializeDatabase();
    await worker.start();
    const healthTimer = startHealthCheck();

    app.listen(PORT, () => {
        logger.info(`🚀 Server running on http://localhost:${PORT}`);
        logger.info(`📊 Metrics available at http://localhost:${PORT}/metrics`);
        logger.info(`🔍 Health check at http://localhost:${PORT}/health`);
    });

    // Graceful shutdown
    const shutdown = async () => {
        logger.info('Shutting down gracefully...');
        clearInterval(healthTimer);
        await worker.close();
        await closeDatabase();
        process.exit(0);
    };
    process.on('SIGTERM', shutdown);
    process.on('SIGINT', shutdown);
}

start().catch(err => {
    logger.error('Failed to start server', err);
    process.exit(1);
});