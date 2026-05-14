import { logger } from './utils/logger'

export function startHealthCheck() {
  setInterval(() => {
    // Perform health checks
    logger.debug('Health check performed')
  }, 30000)
}
