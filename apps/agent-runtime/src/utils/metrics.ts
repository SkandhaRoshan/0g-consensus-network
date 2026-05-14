import { updateQueueMetrics, updateActiveProposals, recordTEEVerification, recordStorageUpload } from '../middleware/metrics'
import { pool } from '../db/schema'
import { logger } from './logger'

export class MetricsCollector {
  private intervals: NodeJS.Timeout[] = []
  
  constructor() {
    this.startCollection()
  }
  
  private startCollection() {
    this.intervals.push(setInterval(async () => {
      await this.updateAllQueueMetrics()
    }, 10000))
    
    this.intervals.push(setInterval(async () => {
      await this.updateActiveProposalsCount()
    }, 30000))
    
    logger.info('Metrics collection started')
  }
  
  private async updateAllQueueMetrics() {
    try {
      const Redis = require('ioredis')
      const client = new Redis(process.env.REDIS_URL || 'redis://localhost:6379')
      
      const queues = ['proposal-processing', 'vote-processing', 'debate-processing', 'audit-processing']
      
      for (const queue of queues) {
        const waitCount = await client.llen(`bull:${queue}:wait`)
        const activeCount = await client.llen(`bull:${queue}:active`)
        updateQueueMetrics(`${queue}-wait`, waitCount)
        updateQueueMetrics(`${queue}-active`, activeCount)
      }
      
      await client.quit()
    } catch (error) {
      logger.warn('Failed to update queue metrics:', error)
    }
  }
  
  private async updateActiveProposalsCount() {
    try {
      const result = await pool.query(
        "SELECT COUNT(*) FROM proposals WHERE status = 'active' OR status = 'voting'"
      )
      updateActiveProposals(parseInt(result.rows[0].count))
    } catch (error) {
      logger.warn('Failed to update active proposals metrics:', error)
    }
  }
  
  recordProposalProcessing(durationMs: number, agentCount: number) {
    logger.debug(`Proposal processed in ${durationMs}ms with ${agentCount} agents`)
  }
  
  recordProposalError(error: string) {
    logger.error(`Proposal processing error: ${error}`)
  }
  
  recordTEESuccess(verified: boolean) {
    recordTEEVerification(verified)
  }
  
  recordStorageUpload(type: string) {
    recordStorageUpload(type)
  }
  
  stop() {
    this.intervals.forEach(interval => clearInterval(interval))
    logger.info('Metrics collection stopped')
  }
}

export const metricsCollector = new MetricsCollector()
