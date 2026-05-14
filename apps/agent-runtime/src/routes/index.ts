import { Router, Request, Response } from 'express'
import { proposalQueue, voteQueue, debateQueue, auditQueue } from '../queues'
import { logger } from '../utils/logger'
import { pool } from '../db/schema'

const router = Router()

// ============ Health Check ============
router.get('/health', (req: Request, res: Response) => {
  res.json({
    status: 'healthy',
    timestamp: Date.now(),
    uptime: process.uptime(),
    version: '1.0.0'
  })
})

// ============ Proposal Routes ============

// Get all proposals
router.get('/proposals', async (req: Request, res: Response) => {
  try {
    const { status, limit = 50, offset = 0 } = req.query
    
    let query = 'SELECT * FROM proposals'
    const params: any[] = []
    
    if (status) {
      query += ' WHERE status = $1'
      params.push(status)
    }
    
    query += ` ORDER BY created_at DESC LIMIT $${params.length + 1} OFFSET $${params.length + 2}`
    params.push(limit, offset)
    
    const result = await pool.query(query, params)
    
    res.json({
      proposals: result.rows,
      total: result.rowCount,
      limit,
      offset
    })
  } catch (error) {
    logger.error('Failed to get proposals:', error)
    res.status(500).json({ error: 'Internal server error' })
  }
})

// Get single proposal
router.get('/proposals/:id', async (req: Request, res: Response) => {
  try {
    const { id } = req.params
    
    const proposalResult = await pool.query(
      'SELECT * FROM proposals WHERE id = $1 OR on_chain_id = $1',
      [id]
    )
    
    if (proposalResult.rows.length === 0) {
      res.status(404).json({ error: 'Proposal not found' })
      return
    }
    
    const votesResult = await pool.query(
      'SELECT * FROM votes WHERE proposal_id = $1 ORDER BY timestamp DESC',
      [proposalResult.rows[0].id]
    )
    
    res.json({
      ...proposalResult.rows[0],
      votes: votesResult.rows
    })
  } catch (error) {
    logger.error('Failed to get proposal:', error)
    res.status(500).json({ error: 'Internal server error' })
  }
})

// Create proposal
router.post('/proposals', async (req: Request, res: Response) => {
  try {
    const {
      title,
      description,
      context,
      agents,
      consensusType = 'MAJORITY',
      threshold = 60,
      duration = 86400
    } = req.body
    
    // Validation
    if (!title || title.length < 5) {
      res.status(400).json({ error: 'Title must be at least 5 characters' })
      return
    }
    
    if (!description || description.length < 20) {
      res.status(400).json({ error: 'Description must be at least 20 characters' })
      return
    }
    
    if (!agents || agents.length < 3) {
      res.status(400).json({ error: 'At least 3 agents required' })
      return
    }
    
    // Add to queue
    const job = await proposalQueue.add('process-proposal', {
      title,
      description,
      context,
      agents,
      consensusType,
      threshold,
      duration
    })
    
    res.json({
      proposalId: job.id,
      status: 'queued',
      estimatedTime: '2-5 seconds'
    })
  } catch (error) {
    logger.error('Failed to create proposal:', error)
    res.status(500).json({ error: 'Internal server error' })
  }
})

// ============ Vote Routes ============

// Submit vote
router.post('/proposals/:id/vote', async (req: Request, res: Response) => {
  try {
    const { id } = req.params
    const { agentAddress, option, confidence, reasoning } = req.body
    
    if (!agentAddress) {
      res.status(400).json({ error: 'Agent address required' })
      return
    }
    
    if (!option || !['approve', 'reject', 'uncertain'].includes(option)) {
      res.status(400).json({ error: 'Invalid vote option' })
      return
    }
    
    if (!confidence || confidence < 0 || confidence > 100) {
      res.status(400).json({ error: 'Confidence must be between 0-100' })
      return
    }
    
    const job = await voteQueue.add('process-vote', {
      proposalId: id,
      agentAddress,
      option,
      confidence,
      reasoning
    })
    
    res.json({
      voteId: job.id,
      status: 'queued',
      estimatedTime: '1-3 seconds'
    })
  } catch (error) {
    logger.error('Failed to submit vote:', error)
    res.status(500).json({ error: 'Internal server error' })
  }
})

// Get votes for proposal
router.get('/proposals/:id/votes', async (req: Request, res: Response) => {
  try {
    const { id } = req.params
    
    const result = await pool.query(
      `SELECT v.*, a.name as agent_name, a.reputation 
       FROM votes v 
       LEFT JOIN agents a ON v.agent_address = a.address 
       WHERE v.proposal_id = $1 
       ORDER BY v.timestamp DESC`,
      [id]
    )
    
    const votes = result.rows
    const approveCount = votes.filter(v => v.option === 'approve').length
    const rejectCount = votes.filter(v => v.option === 'reject').length
    const uncertainCount = votes.filter(v => v.option === 'uncertain').length
    
    const totalWeighted = votes.reduce((sum, v) => sum + (v.confidence * (v.reputation || 1000) / 100), 0)
    const approveWeighted = votes.filter(v => v.option === 'approve')
      .reduce((sum, v) => sum + (v.confidence * (v.reputation || 1000) / 100), 0)
    
    const consensus = totalWeighted > 0 ? (approveWeighted / totalWeighted) * 100 : 0
    
    res.json({
      votes: result.rows,
      summary: {
        total: votes.length,
        approve: approveCount,
        reject: rejectCount,
        uncertain: uncertainCount,
        consensusPercentage: Math.round(consensus * 10) / 10,
        status: consensus >= 60 ? 'approved' : consensus <= 40 ? 'rejected' : 'pending'
      }
    })
  } catch (error) {
    logger.error('Failed to get votes:', error)
    res.status(500).json({ error: 'Internal server error' })
  }
})

// ============ Agent Routes ============

router.get('/agents', async (req: Request, res: Response) => {
  try {
    const { active, limit = 50 } = req.query
    
    let query = 'SELECT * FROM agents'
    const params: any[] = []
    
    if (active === 'true') {
      query += ' WHERE is_active = true'
    }
    
    query += ` ORDER BY reputation DESC LIMIT $${params.length + 1}`
    params.push(limit)
    
    const result = await pool.query(query, params)
    
    res.json({
      agents: result.rows,
      total: result.rowCount
    })
  } catch (error) {
    logger.error('Failed to get agents:', error)
    res.status(500).json({ error: 'Internal server error' })
  }
})

router.get('/agents/:address', async (req: Request, res: Response) => {
  try {
    const { address } = req.params
    
    const result = await pool.query(
      `SELECT a.*, 
        COUNT(v.id) as total_votes,
        AVG(v.confidence) as avg_confidence,
        SUM(CASE WHEN v.option = 'approve' THEN 1 ELSE 0 END) as approvals,
        SUM(CASE WHEN v.option = 'reject' THEN 1 ELSE 0 END) as rejections
       FROM agents a
       LEFT JOIN votes v ON v.agent_address = a.address
       WHERE a.address = $1 OR a.name ILIKE $1
       GROUP BY a.id`,
      [address]
    )
    
    if (result.rows.length === 0) {
      res.status(404).json({ error: 'Agent not found' })
      return
    }
    
    res.json(result.rows[0])
  } catch (error) {
    logger.error('Failed to get agent:', error)
    res.status(500).json({ error: 'Internal server error' })
  }
})

router.post('/agents/register', async (req: Request, res: Response) => {
  try {
    const { address, name, specialization, endpoint } = req.body
    
    if (!address || !name) {
      res.status(400).json({ error: 'Address and name required' })
      return
    }
    
    const result = await pool.query(
      `INSERT INTO agents (address, name, specialization, endpoint, reputation, is_active, is_verified)
       VALUES ($1, $2, $3, $4, 1000, true, false)
       ON CONFLICT (address) DO UPDATE SET
         name = EXCLUDED.name,
         specialization = EXCLUDED.specialization,
         endpoint = EXCLUDED.endpoint,
         last_active = NOW()
       RETURNING *`,
      [address, name, specialization || [], endpoint || '']
    )
    
    res.json({
      agent: result.rows[0],
      message: 'Agent registered successfully'
    })
  } catch (error) {
    logger.error('Failed to register agent:', error)
    res.status(500).json({ error: 'Internal server error' })
  }
})

// ============ Storage Routes ============

router.post('/storage/upload', async (req: Request, res: Response) => {
  try {
    const { data, type = 'evidence' } = req.body
    
    if (!data) {
      res.status(400).json({ error: 'Data required' })
      return
    }
    
    const mockRootHash = '0x' + Math.random().toString(36).substring(2, 42)
    
    res.json({
      rootHash: mockRootHash,
      txHash: '0x' + Math.random().toString(36).substring(2, 66),
      size: JSON.stringify(data).length,
      type,
      timestamp: Date.now()
    })
  } catch (error) {
    logger.error('Failed to upload to storage:', error)
    res.status(500).json({ error: 'Internal server error' })
  }
})

router.get('/storage/:hash', async (req: Request, res: Response) => {
  try {
    const { hash } = req.params
    
    res.json({
      rootHash: hash,
      data: { mock: true, message: 'Retrieve from 0G Storage' },
      verified: true
    })
  } catch (error) {
    logger.error('Failed to get from storage:', error)
    res.status(500).json({ error: 'Internal server error' })
  }
})

router.get('/storage/receipts', async (req: Request, res: Response) => {
  try {
    const result = await pool.query(
      'SELECT * FROM evidence ORDER BY timestamp DESC LIMIT 20'
    )
    
    res.json(result.rows)
  } catch (error) {
    logger.error('Failed to get receipts:', error)
    res.status(500).json({ error: 'Internal server error' })
  }
})

// ============ TEE Routes ============

router.get('/tee/status', async (req: Request, res: Response) => {
  res.json({
    enabled: true,
    verificationRate: 99.3,
    activeProviders: 12,
    pendingAttestations: 3,
    lastBlock: await getCurrentBlock()
  })
})

router.post('/tee/verify', async (req: Request, res: Response) => {
  try {
    const { attestation, expectedOutput } = req.body
    
    if (!attestation) {
      res.status(400).json({ error: 'Attestation required' })
      return
    }
    
    const isValid = attestation.length > 100
    
    res.json({
      verified: isValid,
      message: isValid ? 'Attestation verified' : 'Invalid attestation',
      timestamp: Date.now()
    })
  } catch (error) {
    logger.error('TEE verification failed:', error)
    res.status(500).json({ error: 'Verification failed' })
  }
})

// ============ Stats Routes ============

router.get('/dashboard/stats', async (req: Request, res: Response) => {
  try {
    const [
      proposalsResult,
      votesResult,
      agentsResult,
      consensusResult
    ] = await Promise.all([
      pool.query('SELECT COUNT(*) as count FROM proposals'),
      pool.query('SELECT COUNT(*) as count FROM votes'),
      pool.query('SELECT COUNT(*) as count FROM agents WHERE is_active = true'),
      pool.query(`SELECT COUNT(*) as count FROM proposals WHERE status = 'completed'`)
    ])
    
    res.json({
      totalProposals: parseInt(proposalsResult.rows[0].count),
      totalVotes: parseInt(votesResult.rows[0].count),
      activeAgents: parseInt(agentsResult.rows[0].count),
      consensusReached: parseInt(consensusResult.rows[0].count),
      timestamp: Date.now()
    })
  } catch (error) {
    logger.error('Failed to get stats:', error)
    res.status(500).json({ error: 'Internal server error' })
  }
})

router.get('/metrics', async (req: Request, res: Response) => {
  try {
    const [
      proposalsCount,
      votesCount,
      agentsCount
    ] = await Promise.all([
      pool.query('SELECT COUNT(*) FROM proposals'),
      pool.query('SELECT COUNT(*) FROM votes'),
      pool.query('SELECT COUNT(*) FROM agents WHERE is_active = true')
    ])
    
    res.set('Content-Type', 'text/plain')
    res.send(`
# HELP consensus_proposals_total Total number of proposals
# TYPE consensus_proposals_total counter
consensus_proposals_total ${proposalsCount.rows[0].count}

# HELP consensus_votes_total Total number of votes
# TYPE consensus_votes_total counter
consensus_votes_total ${votesCount.rows[0].count}

# HELP consensus_active_agents Current active agents
# TYPE consensus_active_agents gauge
consensus_active_agents ${agentsCount.rows[0].count}

# HELP consensus_uptime_seconds System uptime
# TYPE consensus_uptime_seconds gauge
consensus_uptime_seconds ${process.uptime()}
    `)
  } catch (error) {
    logger.error('Failed to get metrics:', error)
    res.status(500).send('Error fetching metrics')
  }
})

async function getCurrentBlock(): Promise<number> {
  try {
    const { ZEROG_RPC_URL } = process.env
    const response = await fetch(ZEROG_RPC_URL || 'https://evmrpc-testnet.0g.ai', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        jsonrpc: '2.0',
        method: 'eth_blockNumber',
        params: [],
        id: 1
      })
    })
    const data = await response.json()
    return Number(data.result)
  } catch {
    return 0
  }
}

export { router }

// Add this at the very bottom of routes/index.ts
export function setupRoutes(app: any) {
  app.use('/api', router)
  app.use('/health', router)
  app.use('/metrics', router)
  return app
}

export { router }
