const { Pool } = require('pg');
const pool = new Pool({
    host: 'localhost',
    port: 5432,
    database: 'consensus_network',
    user: 'consensus',
    password: 'consensus123',
});

const agents = [
    { address: '0xf0926acC14f3f0246B608B21Fe461dB40324Aa09', name: 'Financial Analyst AI' },
    { address: '0x1D7B319fD007c59c219Ba52C8cEB645dC443e1c9', name: 'Technical Expert AI' },
    { address: '0x44652bA8932cc477B260e7cdDAb14b5B4fC72F4A', name: 'Risk Assessor AI' }
];

(async () => {
    for (const agent of agents) {
        await pool.query(
            `INSERT INTO agents (address, name, reputation, is_active, is_verified, created_at)
             VALUES ($1, $2, 1000, true, true, NOW())
             ON CONFLICT (address) DO UPDATE SET name = EXCLUDED.name`,
            [agent.address, agent.name]
        );
        console.log(`Agent ${agent.name} inserted`);
    }
    await pool.end();
})();
