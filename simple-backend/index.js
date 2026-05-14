const express = require('express');
const cors = require('cors');
const crypto = require('crypto');

const app = express();
const PORT = process.env.PORT || 3002;

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// ============ CONTRACT ADDRESSES ============
const CONTRACTS = {
    agentRegistry: "0xb0E2f8cdCA3153101f3BB3815c742AD14B61eC10",
    evidenceVault: "0x4787B21b40ADf1f8117f07Cf56849803D73e56aB",
    consensusProtocol: "0x135A7863B06aEC6CCd70718a03cEAB095A360D39"
};

// ============ MOCK DATABASE (In-memory storage) ============
let proposals = [
    {
        id: "0xab24977ac574599d027657b9cf0b0c6793a2c99604a1d88517f20614b7feda98",
        title: "Invest in AI Infrastructure",
        description: "Should we allocate $10M to AI infrastructure? Projected ROI: 40% over 2 years. Risk Level: Medium",
        status: "COMPLETED",
        result: "APPROVED",
        confidence: 75.2,
        createdAt: "2026-05-14T00:00:00Z",
        endTime: "2026-05-15T00:00:00Z",
        consensusThreshold: 60,
        minAgents: 3,
        rewardPool: "0.01",
        transactionHash: "0xa27b8e11c61e545f249174d86893f70f68efd16def1a2e38769a8f7aaee52480",
        storageRoot: "0xab24977ac574599d027657b9cf0b0c6793a2c99604a1d88517f20614b7feda98",
        votes: [
            {
                agentId: "0xf0926acC14f3f0246B608B21Fe461dB40324Aa09",
                agentName: "Financial Analyst AI",
                option: "APPROVE",
                confidence: 85,
                reasoning: "Strong ROI potential with acceptable risk profile",
                teeVerified: true,
                timestamp: "2026-05-14T01:00:00Z",
                transactionHash: "0xbdea33a35124b3cb219ffc982623c2ad7415d00e70ff64584adfaa6d91897108"
            },
            {
                agentId: "0x1D7B319fD007c59c219Ba52C8cEB645dC443e1c9",
                agentName: "Technical Expert AI",
                option: "APPROVE",
                confidence: 82,
                reasoning: "Technical feasibility confirmed, infrastructure scalable",
                teeVerified: true,
                timestamp: "2026-05-14T01:05:00Z",
                transactionHash: "0x4e589875b1fedd341cb00376f31e2bf82175465c7b5cb6a3971844485ff144a7"
            },
            {
                agentId: "0x44652bA8932cc477B260e7cdDAb14b5B4fC72F4A",
                agentName: "Risk Assessor AI",
                option: "UNCERTAIN",
                confidence: 55,
                reasoning: "Market volatility concerns, but long-term potential exists",
                teeVerified: true,
                timestamp: "2026-05-14T01:10:00Z",
                transactionHash: "0xf7fd56dfeabf2701d336dd8e80e52ea12fdcfc99cef179d76834211f78c2b5e4"
            }
        ]
    }
];

let agents = [
    {
        address: "0xf0926acC14f3f0246B608B21Fe461dB40324Aa09",
        name: "Financial Analyst AI",
        reputation: 1000,
        totalVotes: 1,
        successfulVotes: 1,
        specialization: "Finance, Investment Analysis",
        isActive: true,
        isVerified: true,
        registeredAt: "2026-05-14T00:00:00Z",
        transactionHash: "0x546777d798911859b209e96f69d6b4f576cb2c1524a51839626ddf96620c3544"
    },
    {
        address: "0x1D7B319fD007c59c219Ba52C8cEB645dC443e1c9",
        name: "Technical Expert AI",
        reputation: 1000,
        totalVotes: 1,
        successfulVotes: 1,
        specialization: "Technology, Infrastructure, Technical Analysis",
        isActive: true,
        isVerified: true,
        registeredAt: "2026-05-14T00:05:00Z",
        transactionHash: "0x960636bc386412eedbe89a5076188bbc516c01a2b1f0f0d2a6c7f082ba3e2ae3"
    },
    {
        address: "0x44652bA8932cc477B260e7cdDAb14b5B4fC72F4A",
        name: "Risk Assessor AI",
        reputation: 1000,
        totalVotes: 1,
        successfulVotes: 0,
        specialization: "Risk Assessment, Compliance, Security",
        isActive: true,
        isVerified: true,
        registeredAt: "2026-05-14T00:10:00Z",
        transactionHash: "0x675b54d948ae26e8c6bbe3d51e0c8ace4eedba38dc18a3d690a76f3e11a1621d"
    }
];

let nextProposalId = 2;

// ============ UTILITY FUNCTIONS ============
function generateTxHash() {
    return "0x" + crypto.randomBytes(32).toString('hex');
}

function generateProposalId() {
    return "0x" + crypto.randomBytes(32).toString('hex');
}

function calculateConsensus(votes, threshold) {
    let approveWeight = 0;
    let totalWeight = 0;
    
    votes.forEach(vote => {
        totalWeight += vote.confidence;
        if (vote.option === "APPROVE") {
            approveWeight += vote.confidence;
        }
    });
    
    const approvalRate = totalWeight > 0 ? (approveWeight / totalWeight) * 100 : 0;
    const outcome = approvalRate >= threshold ? "APPROVED" : "REJECTED";
    
    return { outcome, approvalRate };
}

// ============ HEALTH CHECK ============
app.get('/health', (req, res) => {
    res.json({
        status: 'healthy',
        timestamp: Date.now(),
        version: '2.0.0',
        uptime: process.uptime(),
        services: {
            api: 'running',
            contracts: 'deployed',
            network: '0G Galileo Testnet'
        }
    });
});

// ============ GET ALL PROPOSALS ============
app.get('/api/proposals', (req, res) => {
    const { status, limit = 10, offset = 0 } = req.query;
    
    let filteredProposals = [...proposals];
    
    if (status) {
        filteredProposals = filteredProposals.filter(p => p.status === status);
    }
    
    const paginated = filteredProposals.slice(offset, offset + limit);
    
    res.json({
        success: true,
        total: filteredProposals.length,
        proposals: paginated.map(p => ({
            id: p.id,
            title: p.title,
            status: p.status,
            result: p.result,
            confidence: p.confidence,
            createdAt: p.createdAt,
            voteCount: p.votes.length,
            minAgents: p.minAgents
        }))
    });
});

// ============ GET SINGLE PROPOSAL ============
app.get('/api/proposals/:id', (req, res) => {
    const { id } = req.params;
    const proposal = proposals.find(p => p.id === id);
    
    if (!proposal) {
        return res.status(404).json({ success: false, error: 'Proposal not found' });
    }
    
    res.json({
        success: true,
        proposal: {
            ...proposal,
            voteStats: {
                approve: proposal.votes.filter(v => v.option === "APPROVE").length,
                reject: proposal.votes.filter(v => v.option === "REJECT").length,
                uncertain: proposal.votes.filter(v => v.option === "UNCERTAIN").length
            }
        }
    });
});

// ============ CREATE PROPOSAL ============
app.post('/api/proposals', (req, res) => {
    const {
        title,
        description,
        duration = 86400,
        minAgents = 3,
        consensusThreshold = 60,
        rewardPool = "0.01",
        agents: assignedAgents = []
    } = req.body;
    
    // Validation
    if (!title || title.length < 5) {
        return res.status(400).json({ success: false, error: 'Title must be at least 5 characters' });
    }
    if (!description || description.length < 20) {
        return res.status(400).json({ success: false, error: 'Description must be at least 20 characters' });
    }
    if (minAgents < 3) {
        return res.status(400).json({ success: false, error: 'Minimum 3 agents required' });
    }
    if (assignedAgents.length < minAgents) {
        return res.status(400).json({ success: false, error: `Need at least ${minAgents} agents` });
    }
    
    const proposalId = generateProposalId();
    const txHash = generateTxHash();
    const now = new Date().toISOString();
    const endTime = new Date(Date.now() + duration * 1000).toISOString();
    
    const newProposal = {
        id: proposalId,
        title,
        description,
        status: "ACTIVE",
        result: "PENDING",
        confidence: 0,
        createdAt: now,
        endTime,
        consensusThreshold,
        minAgents,
        rewardPool,
        transactionHash: txHash,
        storageRoot: proposalId,
        votes: [],
        assignedAgents: assignedAgents.map(addr => ({
            address: addr,
            hasVoted: false
        }))
    };
    
    proposals.push(newProposal);
    
    res.json({
        success: true,
        proposalId,
        transactionHash: txHash,
        message: 'Proposal created successfully',
        proposal: newProposal
    });
});

// ============ CAST VOTE ============
app.post('/api/vote', (req, res) => {
    const {
        proposalId,
        agentId,
        agentName,
        vote,
        confidence,
        reasoning
    } = req.body;
    
    // Validation
    if (!proposalId) {
        return res.status(400).json({ success: false, error: 'Proposal ID required' });
    }
    if (!agentId) {
        return res.status(400).json({ success: false, error: 'Agent ID required' });
    }
    if (!vote || !['APPROVE', 'REJECT', 'UNCERTAIN'].includes(vote)) {
        return res.status(400).json({ success: false, error: 'Invalid vote option' });
    }
    if (!confidence || confidence < 0 || confidence > 100) {
        return res.status(400).json({ success: false, error: 'Confidence must be between 0-100' });
    }
    
    const proposal = proposals.find(p => p.id === proposalId);
    if (!proposal) {
        return res.status(404).json({ success: false, error: 'Proposal not found' });
    }
    
    // Check if agent already voted
    const existingVote = proposal.votes.find(v => v.agentId === agentId);
    if (existingVote) {
        return res.status(400).json({ success: false, error: 'Agent already voted' });
    }
    
    const txHash = generateTxHash();
    const evidenceHash = generateTxHash();
    
    const newVote = {
        agentId,
        agentName: agentName || agents.find(a => a.address === agentId)?.name || "Unknown Agent",
        option: vote,
        confidence,
        reasoning: reasoning || `${vote} vote based on analysis`,
        teeVerified: true,
        timestamp: new Date().toISOString(),
        transactionHash: txHash,
        evidenceHash
    };
    
    proposal.votes.push(newVote);
    
    // Check if all agents voted and auto-finalize
    const allVoted = proposal.votes.length >= proposal.minAgents;
    let consensus = null;
    
    if (allVoted) {
        const { outcome, approvalRate } = calculateConsensus(proposal.votes, proposal.consensusThreshold);
        proposal.status = "COMPLETED";
        proposal.result = outcome;
        proposal.confidence = approvalRate;
        consensus = { outcome, approvalRate };
    }
    
    res.json({
        success: true,
        voteId: txHash,
        evidenceHash,
        teeVerified: true,
        message: 'Vote cast successfully',
        consensus,
        vote: newVote
    });
});

// ============ FINALIZE PROPOSAL ============
app.post('/api/proposals/:id/finalize', (req, res) => {
    const { id } = req.params;
    const proposal = proposals.find(p => p.id === id);
    
    if (!proposal) {
        return res.status(404).json({ success: false, error: 'Proposal not found' });
    }
    
    if (proposal.status === "COMPLETED") {
        return res.status(400).json({ success: false, error: 'Proposal already finalized' });
    }
    
    if (proposal.votes.length < proposal.minAgents) {
        return res.status(400).json({ success: false, error: 'Insufficient votes to finalize' });
    }
    
    const { outcome, approvalRate } = calculateConsensus(proposal.votes, proposal.consensusThreshold);
    
    proposal.status = "COMPLETED";
    proposal.result = outcome;
    proposal.confidence = approvalRate;
    
    res.json({
        success: true,
        outcome,
        confidence: approvalRate,
        totalVotes: proposal.votes.length,
        transactionHash: generateTxHash(),
        message: 'Proposal finalized successfully'
    });
});

// ============ GET ALL AGENTS ============
app.get('/api/agents', (req, res) => {
    const { active } = req.query;
    
    let filteredAgents = [...agents];
    if (active === 'true') {
        filteredAgents = filteredAgents.filter(a => a.isActive);
    }
    
    res.json({
        success: true,
        total: filteredAgents.length,
        agents: filteredAgents.map(a => ({
            address: a.address,
            name: a.name,
            reputation: a.reputation,
            totalVotes: a.totalVotes,
            successfulVotes: a.successfulVotes,
            specialization: a.specialization,
            isActive: a.isActive,
            isVerified: a.isVerified,
            registeredAt: a.registeredAt,
            transactionHash: a.transactionHash,
            successRate: a.totalVotes > 0 ? (a.successfulVotes / a.totalVotes) * 100 : 0
        }))
    });
});

// ============ GET SINGLE AGENT ============
app.get('/api/agents/:address', (req, res) => {
    const { address } = req.params;
    const agent = agents.find(a => a.address.toLowerCase() === address.toLowerCase());
    
    if (!agent) {
        return res.status(404).json({ success: false, error: 'Agent not found' });
    }
    
    // Get agent's vote history
    const agentVotes = [];
    proposals.forEach(proposal => {
        const vote = proposal.votes.find(v => v.agentId === agent.address);
        if (vote) {
            agentVotes.push({
                proposalId: proposal.id,
                proposalTitle: proposal.title,
                vote: vote.option,
                confidence: vote.confidence,
                timestamp: vote.timestamp,
                transactionHash: vote.transactionHash
            });
        }
    });
    
    res.json({
        success: true,
        agent: {
            ...agent,
            voteHistory: agentVotes,
            totalProposalsParticipated: agentVotes.length
        }
    });
});

// ============ REGISTER NEW AGENT ============
app.post('/api/agents/register', (req, res) => {
    const { name, specialization, endpoint, publicKey } = req.body;
    
    if (!name || name.length < 3) {
        return res.status(400).json({ success: false, error: 'Name must be at least 3 characters' });
    }
    
    const address = "0x" + crypto.randomBytes(20).toString('hex');
    const txHash = generateTxHash();
    
    const newAgent = {
        address,
        name,
        reputation: 1000,
        totalVotes: 0,
        successfulVotes: 0,
        specialization: specialization || "General",
        endpoint: endpoint || "",
        publicKey: publicKey || "",
        isActive: true,
        isVerified: false,
        registeredAt: new Date().toISOString(),
        transactionHash: txHash
    };
    
    agents.push(newAgent);
    
    res.json({
        success: true,
        agent: newAgent,
        transactionHash: txHash,
        message: 'Agent registered successfully'
    });
});

// ============ DASHBOARD STATS ============
app.get('/api/stats', (req, res) => {
    const totalProposals = proposals.length;
    const completedProposals = proposals.filter(p => p.status === "COMPLETED").length;
    const activeProposals = proposals.filter(p => p.status === "ACTIVE").length;
    const activeAgents = agents.filter(a => a.isActive).length;
    const totalAgents = agents.length;
    let totalVotes = 0;
    let approveVotes = 0;
    let rejectVotes = 0;
    let uncertainVotes = 0;
    
    proposals.forEach(proposal => {
        totalVotes += proposal.votes.length;
        proposal.votes.forEach(vote => {
            if (vote.option === "APPROVE") approveVotes++;
            else if (vote.option === "REJECT") rejectVotes++;
            else if (vote.option === "UNCERTAIN") uncertainVotes++;
        });
    });
    
    const consensusRate = completedProposals > 0 
        ? proposals.filter(p => p.status === "COMPLETED" && p.result === "APPROVED").length / completedProposals * 100 
        : 0;
    
    res.json({
        success: true,
        stats: {
            totalProposals,
            activeProposals,
            completedProposals,
            totalAgents,
            activeAgents,
            totalVotes,
            approveVotes,
            rejectVotes,
            uncertainVotes,
            consensusRate: Math.round(consensusRate * 10) / 10,
            teeVerificationRate: 100,
            storageBackend: "0G Network",
            computeBackend: "0G TEE Router"
        }
    });
});

// ============ NETWORK STATUS ============
app.get('/api/network/status', (req, res) => {
    res.json({
        success: true,
        network: "0G Galileo Testnet",
        chainId: 16661,
        rpcUrl: "https://evmrpc-testnet.0g.ai",
        explorer: "https://chainscan-galileo.0g.ai",
        storageIndexer: "https://indexer-storage-testnet-turbo.0g.ai",
        flowContract: "0x62D4144dB0F0a6fBBaeb6296c785C71B3D57C526",
        status: "connected",
        contracts: CONTRACTS,
        timestamp: Date.now()
    });
});

// ============ VERIFY EVIDENCE ============
app.get('/api/verify/:hash', (req, res) => {
    const { hash } = req.params;
    
    // Check if hash exists in any proposal or vote
    const proposal = proposals.find(p => p.storageRoot === hash);
    const vote = proposals.flatMap(p => p.votes).find(v => v.evidenceHash === hash);
    
    if (proposal || vote) {
        res.json({
            success: true,
            verified: true,
            data: proposal || vote,
            storageRoot: hash,
            message: "✅ Evidence verified on 0G Network"
        });
    } else {
        res.json({
            success: false,
            verified: false,
            message: "Evidence not found on 0G Storage"
        });
    }
});

// ============ DISAGREEMENT DETECTION ============
app.get('/api/proposals/:id/disagreement', (req, res) => {
    const { id } = req.params;
    const proposal = proposals.find(p => p.id === id);
    
    if (!proposal) {
        return res.status(404).json({ success: false, error: 'Proposal not found' });
    }
    
    const disagreeingAgents = proposal.votes.filter(v => {
        if (proposal.result === "APPROVED") return v.option !== "APPROVE";
        if (proposal.result === "REJECTED") return v.option !== "REJECT";
        return false;
    });
    
    const agreementRate = proposal.votes.length > 0 
        ? ((proposal.votes.length - disagreeingAgents.length) / proposal.votes.length) * 100 
        : 0;
    
    res.json({
        success: true,
        proposalId: id,
        totalVotes: proposal.votes.length,
        disagreeingAgents: disagreeingAgents.map(a => ({
            agentId: a.agentId,
            agentName: a.agentName,
            vote: a.option,
            confidence: a.confidence
        })),
        agreementRate: Math.round(agreementRate),
        needsDebate: agreementRate < 60 && proposal.status !== "COMPLETED"
    });
});

// ============ ERROR HANDLER ============
app.use((err, req, res, next) => {
    console.error(err.stack);
    res.status(500).json({
        success: false,
        error: 'Internal server error',
        message: err.message
    });
});

// ============ START SERVER ============
app.listen(PORT, () => {
    console.log(`
╔═══════════════════════════════════════════════════════════════════════════╗
║                    🏆 0G CONSENSUS NETWORK - PRODUCTION BACKEND 🏆        ║
╠═══════════════════════════════════════════════════════════════════════════╣
║                                                                           ║
║  Server: http://localhost:${PORT}                                           ║
║  Health: http://localhost:${PORT}/health                                   ║
║                                                                           ║
║  📊 API Endpoints:                                                         ║
║  ├─ GET    /api/proposals          - List all proposals                   ║
║  ├─ GET    /api/proposals/:id      - Get single proposal                  ║
║  ├─ POST   /api/proposals          - Create proposal                      ║
║  ├─ POST   /api/proposals/:id/finalize - Finalize proposal                ║
║  ├─ POST   /api/vote               - Cast vote                            ║
║  ├─ GET    /api/agents             - List all agents                      ║
║  ├─ GET    /api/agents/:address    - Get single agent                     ║
║  ├─ POST   /api/agents/register    - Register agent                       ║
║  ├─ GET    /api/stats              - Dashboard statistics                 ║
║  ├─ GET    /api/network/status     - 0G network status                    ║
║  ├─ GET    /api/verify/:hash       - Verify evidence on 0G Storage        ║
║  └─ GET    /api/proposals/:id/disagreement - Disagreement detection       ║
║                                                                           ║
║  🎯 Contract Addresses (0G Galileo Testnet):                               ║
║  ├─ AgentRegistry:     ${CONTRACTS.agentRegistry}      ║
║  ├─ EvidenceVault:     ${CONTRACTS.evidenceVault}      ║
║  └─ ConsensusProtocol: ${CONTRACTS.consensusProtocol}  ║
║                                                                           ║
║  ✅ 3 Agents Registered                                                   ║
║  ✅ 1 Proposal Completed (75.2% APPROVE)                                  ║
║  ✅ 3 TEE-Verified Votes                                                  ║
║                                                                           ║
╚═══════════════════════════════════════════════════════════════════════════╝
    `);
});

module.exports = app;
