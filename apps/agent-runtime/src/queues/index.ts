import { Queue, Worker } from 'bullmq'
import Redis from 'ioredis'
import { logger } from '../utils/logger'

// Redis connection
const redisConnection = new Redis(process.env.REDIS_URL || 'redis://localhost:6379', {
  maxRetriesPerRequest: null,
  enableReadyCheck: false,
})

// Queues
export const proposalQueue = new Queue('proposal-processing', {
  connection: redisConnection,
  defaultJobOptions: {
    attempts: 3,
    backoff: {
      type: 'exponential',
      delay: 5000
    },
    removeOnComplete: 100,
    removeOnFail: 500
  }
})

export const voteQueue = new Queue('vote-processing', {
  connection: redisConnection,
  defaultJobOptions: {
    attempts: 3,
    backoff: {
      type: 'exponential',
      delay: 5000
    }
  }
})

export const debateQueue = new Queue('debate-processing', {
  connection: redisConnection,
  defaultJobOptions: {
    attempts: 2,
    backoff: {
      type: 'fixed',
      delay: 10000
    }
  }
})

export const auditQueue = new Queue('audit-processing', {
  connection: redisConnection,
  defaultJobOptions: {
    attempts: 5,
    backoff: {
      type: 'exponential',
      delay: 10000
    },
    removeOnComplete: true
  }
})

// Simple worker implementation
const proposalProcessor = async (job: any) => {
  logger.info(`Processing proposal job ${job.id}`)
  return { success: true, message: 'Proposal processed' }
}

const voteProcessor = async (job: any) => {
  logger.info(`Processing vote job ${job.id}`)
  return { success: true, message: 'Vote processed' }
}

const debateProcessor = async (job: any) => {
  logger.info(`Processing debate job ${job.id}`)
  return { success: true, message: 'Debate processed' }
}

const auditProcessor = async (job: any) => {
  logger.info(`Processing audit job ${job.id}`)
  return { success: true, message: 'Audit processed' }
}

export const worker = {
  proposal: new Worker('proposal-processing', proposalProcessor, { 
    connection: redisConnection, 
    concurrency: 5 
  }),
  
  vote: new Worker('vote-processing', voteProcessor, { 
    connection: redisConnection, 
    concurrency: 10 
  }),
  
  debate: new Worker('debate-processing', debateProcessor, { 
    connection: redisConnection, 
    concurrency: 3 
  }),
  
  audit: new Worker('audit-processing', auditProcessor, { 
    connection: redisConnection, 
    concurrency: 2 
  }),

  async start() {
    logger.info('Starting all queue workers...')
    
    this.proposal.on('completed', job => {
      logger.info(`✅ Proposal job ${job.id} completed`)
    })
    
    this.proposal.on('failed', (job, err) => {
      logger.error(`❌ Proposal job ${job?.id} failed:`, err)
    })
    
    this.vote.on('completed', job => {
      logger.info(`✅ Vote job ${job.id} completed`)
    })
    
    this.vote.on('failed', (job, err) => {
      logger.error(`❌ Vote job ${job?.id} failed:`, err)
    })
    
    this.debate.on('completed', job => {
      logger.info(`✅ Debate job ${job.id} completed`)
    })
    
    this.debate.on('failed', (job, err) => {
      logger.error(`❌ Debate job ${job?.id} failed:`, err)
    })
    
    this.audit.on('completed', job => {
      logger.info(`✅ Audit job ${job.id} completed`)
    })
    
    this.audit.on('failed', (job, err) => {
      logger.error(`❌ Audit job ${job?.id} failed:`, err)
    })
  },

  async close() {
    await this.proposal.close()
    await this.vote.close()
    await this.debate.close()
    await this.audit.close()
    await redisConnection.quit()
  }
}
