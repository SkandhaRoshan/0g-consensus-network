import { createTables, closeDatabase } from './schema';
import { logger } from '../utils/logger';

export async function initializeDatabase(): Promise<void> {
    try {
        await createTables();
        logger.info('Database initialized successfully');
    } catch (error) {
        logger.error('Database initialization failed', error);
        throw error;
    }
}

// Optionally call this on app shutdown (e.g., in index.ts)
export { closeDatabase };