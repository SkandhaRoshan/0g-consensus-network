import { logger } from '../utils/logger'

export class DebateProcessor {
  async process(data: any): Promise<any> {
    logger.info(`Processing debate: ${data}`)
    return { success: true }
  }
}
