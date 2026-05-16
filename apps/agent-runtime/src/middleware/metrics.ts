import { Request, Response, NextFunction } from 'express';
import client from 'prom-client';

// Create a registry
const register = new client.Registry();

// Add default metrics (node.js event loop, memory, etc.)
client.collectDefaultMetrics({ register });

// Custom metrics
export const httpRequestDurationSeconds = new client.Histogram({
    name: 'http_request_duration_seconds',
    help: 'Duration of HTTP requests in seconds',
    labelNames: ['method', 'route', 'status_code'],
    buckets: [0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5],
});

export const httpRequestsTotal = new client.Counter({
    name: 'http_requests_total',
    help: 'Total number of HTTP requests',
    labelNames: ['method', 'route', 'status_code'],
});

export const activeProposalsGauge = new client.Gauge({
    name: 'active_proposals',
    help: 'Number of active proposals',
});

export const queueSizeGauge = new client.Gauge({
    name: 'queue_size',
    help: 'Size of BullMQ queues',
    labelNames: ['queue', 'type'], // type = waiting / active / failed
});

export const teeVerificationCounter = new client.Counter({
    name: 'tee_verifications_total',
    help: 'Total number of TEE verifications',
    labelNames: ['result'], // success / failure
});

export const storageUploadCounter = new client.Counter({
    name: 'storage_uploads_total',
    help: 'Total number of 0G Storage uploads',
    labelNames: ['type'],
});

export const consensusDurationSeconds = new client.Histogram({
    name: 'consensus_duration_seconds',
    help: 'Time to reach consensus per proposal',
    buckets: [1, 5, 10, 30, 60, 120, 300],
});

// Register all custom metrics
register.registerMetric(httpRequestDurationSeconds);
register.registerMetric(httpRequestsTotal);
register.registerMetric(activeProposalsGauge);
register.registerMetric(queueSizeGauge);
register.registerMetric(teeVerificationCounter);
register.registerMetric(storageUploadCounter);
register.registerMetric(consensusDurationSeconds);

// Middleware to collect request metrics
export const metricsMiddleware = (req: Request, res: Response, next: NextFunction) => {
    const start = Date.now();
    res.on('finish', () => {
        const duration = (Date.now() - start) / 1000;
        const route = req.route?.path || req.path || 'unknown';
        const method = req.method;
        const statusCode = res.statusCode.toString();
        httpRequestDurationSeconds.labels(method, route, statusCode).observe(duration);
        httpRequestsTotal.labels(method, route, statusCode).inc();
    });
    next();
};

// Metrics endpoint handler
export const metricsHandler = async (_req: Request, res: Response) => {
    res.set('Content-Type', register.contentType);
    res.send(await register.metrics());
};

// Helpers to update gauges (call these from your business logic)
export const updateQueueMetrics = async (queueName: string, type: 'waiting' | 'active' | 'failed', size: number) => {
    queueSizeGauge.labels(queueName, type).set(size);
};

export const updateActiveProposals = async (count: number) => {
    activeProposalsGauge.set(count);
};

export const recordTEEVerification = (success: boolean) => {
    teeVerificationCounter.labels(success ? 'success' : 'failure').inc();
};

export const recordStorageUpload = (type: string) => {
    storageUploadCounter.labels(type).inc();
};

export const recordConsensusDuration = (durationSeconds: number) => {
    consensusDurationSeconds.observe(durationSeconds);
};

export { register };