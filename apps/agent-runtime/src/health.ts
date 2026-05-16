// apps/agent-runtime/src/health.ts
import { logger } from './utils/logger';
import { pool } from './db/schema';
import { proposalQueue } from './queues';
import { ethers } from 'ethers';

export async function healthCheck(): Promise<{
    postgres: boolean;
    redis: boolean;
    rpc: boolean;
}> {
    let postgres = false, redis = false, rpc = false;

    try {
        await pool.query('SELECT 1');
        postgres = true;
    } catch (err) {
        logger.error('Postgres health check failed', err);
    }

    try {
        const client = await proposalQueue.client;
        await client.ping();
        redis = true;
    } catch (err) {
        logger.error('Redis health check failed', err);
    }

    try {
        const provider = new ethers.JsonRpcProvider(process.env.ZEROG_RPC_URL || 'https://evmrpc-testnet.0g.ai');
        await provider.getBlockNumber();
        rpc = true;
    } catch (err) {
        logger.error('RPC health check failed', err);
    }

    return { postgres, redis, rpc };
}

export function startHealthCheck(intervalMs: number = 30000) {
    const timer = setInterval(async () => {
        const status = await healthCheck();
        const overall = status.postgres && status.redis && status.rpc;
        if (!overall) {
            logger.warn('Health check degraded', status);
        } else {
            logger.debug('Health check OK', status);
        }
    }, intervalMs);
    return timer;
}