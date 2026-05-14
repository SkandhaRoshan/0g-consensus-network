import { pool, createTables } from './schema'
import { logger } from '../utils/logger'

export async function initializeDatabase() {
  try {
    await createTables()
    logger.info('Database initialized successfully')
  } catch (error) {
    logger.error('Failed to initialize database:', error)
    throw error
  }
}
