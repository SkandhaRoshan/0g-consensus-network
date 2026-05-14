import { Pool } from 'pg'

export const pool = new Pool({
  host: process.env.DB_HOST || 'localhost',
  port: parseInt(process.env.DB_PORT || '5432'),
  database: process.env.DB_NAME || 'consensus_network',
  user: process.env.DB_USER || 'postgres',
  password: process.env.DB_PASSWORD || 'postgres',
  max: 20,
  idleTimeoutMillis: 30000,
})

export const createTables = async () => {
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
      success_rate FLOAT DEFAULT 0,
      total_votes INTEGER DEFAULT 0,
      is_active BOOLEAN DEFAULT true,
      is_verified BOOLEAN DEFAULT false,
      specialization TEXT[],
      last_active TIMESTAMP DEFAULT NOW(),
      created_at TIMESTAMP DEFAULT NOW()
    )`,
    
    `CREATE TABLE IF NOT EXISTS votes (
      id SERIAL PRIMARY KEY,
      proposal_id VARCHAR(66) REFERENCES proposals(id),
      agent_address VARCHAR(42) REFERENCES agents(address),
      option VARCHAR(50),
      confidence INTEGER,
      evidence_hash VARCHAR(66),
      tee_signature TEXT,
      tee_attestation TEXT,
      weight INTEGER,
      timestamp TIMESTAMP DEFAULT NOW()
    )`,
    
    `CREATE TABLE IF NOT EXISTS debates (
      id SERIAL PRIMARY KEY,
      proposal_id VARCHAR(66) REFERENCES proposals(id),
      round_number INTEGER,
      topic VARCHAR(255),
      arguments JSONB[],
      participants TEXT[],
      start_time TIMESTAMP,
      end_time TIMESTAMP,
      resolved BOOLEAN DEFAULT false
    )`,
    
    `CREATE TABLE IF NOT EXISTS evidence (
      id SERIAL PRIMARY KEY,
      hash VARCHAR(66) UNIQUE NOT NULL,
      root_hash VARCHAR(66),
      tx_hash VARCHAR(66),
      evidence_type VARCHAR(50),
      proposal_id VARCHAR(66),
      size INTEGER,
      submitted_by VARCHAR(42),
      verified BOOLEAN DEFAULT false,
      timestamp TIMESTAMP DEFAULT NOW()
    )`,
    
    `CREATE TABLE IF NOT EXISTS audits (
      id SERIAL PRIMARY KEY,
      proposal_id VARCHAR(66) REFERENCES proposals(id),
      audit_hash VARCHAR(66) UNIQUE NOT NULL,
      proof_count INTEGER,
      status VARCHAR(50),
      report_uri TEXT,
      timestamp TIMESTAMP DEFAULT NOW()
    )`,
    
    `CREATE INDEX idx_proposals_status ON proposals(status)`,
    `CREATE INDEX idx_proposals_created_at ON proposals(created_at DESC)`,
    `CREATE INDEX idx_votes_proposal ON votes(proposal_id)`,
    `CREATE INDEX idx_votes_agent ON votes(agent_address)`,
    `CREATE INDEX idx_evidence_hash ON evidence(hash)`,
    `CREATE INDEX idx_agents_reputation ON agents(reputation DESC)`
  ]
  
  for (const query of queries) {
    await pool.query(query)
  }
  
  console.log('Database tables created successfully')
}
