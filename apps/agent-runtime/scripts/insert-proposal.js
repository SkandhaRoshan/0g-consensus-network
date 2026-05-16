const { Pool } = require('pg');
const pool = new Pool({
    host: 'localhost',
    port: 5432,
    database: 'consensus_network',
    user: 'consensus',
    password: 'consensus123',
});

const proposal = {
    id: '0xab24977ac574599d027657b9cf0b0c6793a2c99604a1d88517f20614b7feda98',
    on_chain_id: '0xab24977ac574599d027657b9cf0b0c6793a2c99604a1d88517f20614b7feda98',
    title: 'Invest in AI Infrastructure',
    description: 'Should we allocate $10M to AI infrastructure? Projected ROI: 40% over 2 years. Risk Level: Medium',
    status: 'COMPLETED',
    consensus_type: 'MAJORITY',
    threshold: 60,
    result: 'APPROVED',
    confidence: 75,   // integer
    created_at: new Date('2026-05-14T00:00:00Z'),
    finalized_at: new Date('2026-05-15T00:00:00Z')
};

(async () => {
    await pool.query(
        `INSERT INTO proposals (id, on_chain_id, title, description, status, consensus_type, threshold, result, confidence, created_at, finalized_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
         ON CONFLICT (id) DO UPDATE SET title = EXCLUDED.title`,
        [proposal.id, proposal.on_chain_id, proposal.title, proposal.description, proposal.status, proposal.consensus_type, proposal.threshold, proposal.result, proposal.confidence, proposal.created_at, proposal.finalized_at]
    );
    console.log('Proposal inserted');
    await pool.end();
})();
