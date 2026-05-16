import { Pool } from 'pg';
export const pool = new Pool({
    host: process.env.DB_HOST || 'localhost',
    port: parseInt(process.env.DB_PORT || '5432'),
    database: process.env.DB_NAME || 'consensus_network',
    user: process.env.DB_USER || 'consensus',
    password: process.env.DB_PASSWORD || 'consensus123',
});
export async function createTables() {
    console.log('DB tables creation skipped for demo');
}
export async function closeDatabase() {
    await pool.end();
    console.log('Database connection closed');
}
