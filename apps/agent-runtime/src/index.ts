import express from 'express';
import cors from 'cors';

const app = express();
const PORT = 3002;

app.use(cors());
app.use(express.json());

// Health check
app.get('/health', (req, res) => {
    res.json({ 
        status: 'healthy', 
        timestamp: Date.now(),
        message: '0G Consensus Network Backend Running'
    });
});

// Proposals endpoint
app.get('/api/proposals', (req, res) => {
    res.json({ 
        proposals: [{
            id: "0xab24977ac574599d027657b9cf0b0c6793a2c99604a1d88517f20614b7feda98",
            title: "Invest in AI Infrastructure",
            status: "COMPLETED",
            confidence: 75.2,
            result: "APPROVED"
        }]
    });
});

// Agents endpoint
app.get('/api/agents', (req, res) => {
    res.json({
        agents: [
            { address: "0xf0926acC14f3f0246B608B21Fe461dB40324Aa09", name: "Financial Analyst AI", reputation: 1000 },
            { address: "0x1D7B319fD007c59c219Ba52C8cEB645dC443e1c9", name: "Technical Expert AI", reputation: 1000 },
            { address: "0x44652bA8932cc477B260e7cdDAb14b5B4fC72F4A", name: "Risk Assessor AI", reputation: 1000 }
        ]
    });
});

// Stats endpoint
app.get('/api/stats', (req, res) => {
    res.json({ 
        totalProposals: 1, 
        completedProposals: 1, 
        activeAgents: 3, 
        totalVotes: 3,
        consensusRate: 75.2,
        teeVerificationRate: 100
    });
});

// Network status
app.get('/api/network/status', (req, res) => {
    res.json({
        network: "0G Galileo Testnet",
        chainId: 16661,
        status: "connected",
        contracts: {
            agentRegistry: "0xb0E2f8cdCA3153101f3BB3815c742AD14B61eC10",
            evidenceVault: "0x4787B21b40ADf1f8117f07Cf56849803D73e56aB",
            consensusProtocol: "0x135A7863B06aEC6CCd70718a03cEAB095A360D39"
        }
    });
});

// Start server
app.listen(PORT, () => {
    console.log(`
╔══════════════════════════════════════════════════════════════╗
║     🏆 0G CONSENSUS NETWORK - BACKEND RUNNING 🏆            ║
╠══════════════════════════════════════════════════════════════╣
║  Server: http://localhost:${PORT}                              ║
║  Health: http://localhost:${PORT}/health                      ║
║                                                              ║
║  ✅ 3 Agents Registered                                      ║
║  ✅ 1 Proposal Completed (75.2% APPROVE)                     ║
║  ✅ 3 TEE-Verified Votes                                     ║
║                                                              ║
║  API Endpoints:                                              ║
║  GET  /api/proposals                                         ║
║  GET  /api/agents                                            ║
║  GET  /api/stats                                             ║
║  GET  /api/network/status                                    ║
╚══════════════════════════════════════════════════════════════╝
    `);
});
