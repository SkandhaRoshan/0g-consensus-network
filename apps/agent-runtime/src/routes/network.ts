import { Router } from 'express';

const router = Router();

router.get('/status', (req, res) => {
    res.json({
        network: '0G Galileo Testnet',
        chainId: 16602,
        rpcUrl: process.env.ZEROG_RPC_URL,
        explorer: 'https://chainscan-galileo.0g.ai',
        status: 'connected',
        contracts: {
            agentRegistry: process.env.AGENT_REGISTRY_ADDRESS,
            evidenceVault: process.env.EVIDENCE_VAULT_ADDRESS,
            consensusProtocol: process.env.CONSENSUS_PROTOCOL_ADDRESS
        },
        timestamp: Date.now()
    });
});

export default router;
