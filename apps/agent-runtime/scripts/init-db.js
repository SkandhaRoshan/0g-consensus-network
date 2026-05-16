const { Pool } = require('pg');
const pool = new Pool({
    host: 'localhost',
    port: 5432,
    database: 'consensus_network',
    user: 'consensus',
    password: 'consensus123',
});

const queries = [
    `CREATE TABLE IF NOT EXISTS proposals (
        id VARCHAR(66) PRIMARY KEY,
        on_chain_id VARCHAR(66) UNIQUE NOT NULL,
        title VARCHAR(255) NOT NULL,
        description TEXT,
        context_hash VARCHAR(66),
        status VARCHAR(50),
        consensus_type VARCHAR(50),
        threshold INTEGER,
        created_at TIMESTAMP DEFAULT NOW(),
        finalized_at TIMESTAMP,
        result VARCHAR(50),
        confidence INTEGER
    )`,
    `CREATE TABLE IF NOT EXISTS agents (
        address VARCHAR(42) PRIMARY KEY,
        name VARCHAR(255),
        reputation INTEGER DEFAULT 1000,
        is_active BOOLEAN DEFAULT true,
        is_verified BOOLEAN DEFAULT false,
        created_at TIMESTAMP DEFAULT NOW()
    )`,
    `CREATE TABLE IF NOT EXISTS votes (
        id SERIAL PRIMARY KEY,
        proposal_id VARCHAR(66) REFERENCES proposals(id),
        agent_address VARCHAR(42) REFERENCES agents(address),
        option VARCHAR(50),
        confidence INTEGER,
        evidence_hash VARCHAR(66),
        timestamp TIMESTAMP DEFAULT NOW()
    )`,
];

(async () => {
    for (const query of queries) {
        await pool.query(query);
        console.log('✅ Table created/verified');
    }
    await pool.end();
    console.log('✅ Database initialization complete');
})();
