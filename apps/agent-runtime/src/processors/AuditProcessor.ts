import { logger } from '../utils/logger'

export class AuditProcessor {
  async process(data: any): Promise<any> {
    logger.info(`Processing audit: ${data}`)
    return { success: true }
  }
}
