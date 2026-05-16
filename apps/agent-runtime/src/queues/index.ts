import { Queue, Worker, Job } from 'bullmq';
import Redis from 'ioredis';
import { logger } from '../utils/logger';
import { ProposalProcessor } from '../processors/ProposalProcessor';
import { VoteProcessor } from '../processors/VoteProcessor';
import { DebateProcessor } from '../processors/DebateProcessor';
import { AuditProcessor } from '../processors/AuditProcessor';

// Redis connection with retry strategy
const redisConnection = new Redis(process.env.REDIS_URL || 'redis://localhost:6379', {
    maxRetriesPerRequest: null,
    enableReadyCheck: false,
    retryStrategy(times: number) {
        const delay = Math.min(times * 1000, 30000);
        logger.warn(`Redis connection lost, retrying in ${delay}ms...`);
        return delay;
    },
    reconnectOnError(err: Error) {
        logger.error('Redis reconnect on error', err);
        return true;
    },
});

// BullMQ v5 does not have QueueScheduler – it's integrated. We'll skip.
// No QueueScheduler needed.

// Dead letter queue
export const deadLetterQueue = new Queue('dead-letter', {
    connection: redisConnection,
    defaultJobOptions: {
        removeOnComplete: true,
        removeOnFail: false,
    },
});

// Main queues – remove 'timeout' (not a valid option)
export const proposalQueue = new Queue('proposal-processing', {
    connection: redisConnection,
    defaultJobOptions: {
        attempts: 3,
        backoff: { type: 'exponential', delay: 5000 },
        removeOnComplete: 100,
        removeOnFail: 500,
    },
});

export const voteQueue = new Queue('vote-processing', {
    connection: redisConnection,
    defaultJobOptions: {
        attempts: 3,
        backoff: { type: 'exponential', delay: 5000 },
    },
});

export const debateQueue = new Queue('debate-processing', {
    connection: redisConnection,
    defaultJobOptions: {
        attempts: 2,
        backoff: { type: 'fixed', delay: 10000 },
    },
});

export const auditQueue = new Queue('audit-processing', {
    connection: redisConnection,
    defaultJobOptions: {
        attempts: 5,
        backoff: { type: 'exponential', delay: 10000 },
        removeOnComplete: true,
    },
});

// Processor instances
const proposalProcessorInstance = new ProposalProcessor();
const voteProcessorInstance = new VoteProcessor();
const debateProcessorInstance = new DebateProcessor();
const auditProcessorInstance = new AuditProcessor();

// Workers
export const worker = {
    proposal: new Worker(
        'proposal-processing',
        async (job: Job) => {
            logger.info('Proposal job started', { jobId: job.id });
            return await proposalProcessorInstance.process(job.data);
        },
        { connection: redisConnection, concurrency: 5 }
    ),
    vote: new Worker(
        'vote-processing',
        async (job: Job) => {
            logger.info('Vote job started', { jobId: job.id });
            return await voteProcessorInstance.process(job.data);
        },
        { connection: redisConnection, concurrency: 10 }
    ),
    debate: new Worker(
        'debate-processing',
        async (job: Job) => {
            logger.info('Debate job started', { jobId: job.id });
            return await debateProcessorInstance.process(job.data);
        },
        { connection: redisConnection, concurrency: 3 }
    ),
    audit: new Worker(
        'audit-processing',
        async (job: Job) => {
            logger.info('Audit job started', { jobId: job.id });
            return await auditProcessorInstance.process(job.data);
        },
        { connection: redisConnection, concurrency: 2 }
    ),

    async start() {
        logger.info('Starting all queue workers...');

        const workers = [this.proposal, this.vote, this.debate, this.audit];
        for (const w of workers) {
            w.on('completed', (job: Job) => {
                logger.info('Job completed', { jobId: job.id, queue: job.name });
            });
            w.on('failed', (job: Job | undefined, err: Error) => {
                logger.error('Job failed', { jobId: job?.id, queue: job?.name, error: err.message });
                if (job) {
                    deadLetterQueue
                        .add(
                            `failed-${job.name}`,
                            {
                                originalQueue: job.name,
                                jobId: job.id,
                                data: job.data,
                                error: err.message,
                                timestamp: Date.now(),
                            },
                            { jobId: `${job.name}-${job.id}` }
                        )
                        .catch(e => logger.error('Failed to send to DLQ', e));
                }
            });
            w.on('stalled', (jobId: string) => {
                logger.warn('Job stalled', { jobId });
            });
        }

        // Periodic queue stats logging
        setInterval(async () => {
            const stats = {
                proposal: await proposalQueue.getJobCounts(),
                vote: await voteQueue.getJobCounts(),
                debate: await debateQueue.getJobCounts(),
                audit: await auditQueue.getJobCounts(),
            };
            logger.debug('Queue stats', stats);
        }, 60000);
    },

    async close() {
        logger.info('Closing all queue workers...');
        await this.proposal.close();
        await this.vote.close();
        await this.debate.close();
        await this.audit.close();
        await deadLetterQueue.close();
        await redisConnection.quit();
    },
};

// Graceful shutdown handlers
process.on('SIGTERM', async () => {
    logger.info('SIGTERM received, closing workers...');
    await worker.close();
    process.exit(0);
});

process.on('SIGINT', async () => {
    logger.info('SIGINT received, closing workers...');
    await worker.close();
    process.exit(0);
});