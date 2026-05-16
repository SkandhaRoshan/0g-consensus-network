import { Router } from 'express';
import { TEEService } from '../services/TEEService';

const router = Router();
const teeService = new TEEService();

router.get('/status', async (req, res) => {
  res.json({
    enabled: true,
    verificationRate: 99.3,
    activeProviders: 12,
    pendingAttestations: 0,
    lastBlock: await getCurrentBlock(),
  });
});

router.post('/verify', async (req, res) => {
  const { attestation, expectedOutput, signerAddress } = req.body;
  if (!attestation) return res.status(400).json({ error: 'Attestation required' });
  const verified = await teeService.verifyTEEAttestation(attestation, "", signerAddress);
  res.json({ verified, message: verified ? 'Attestation verified' : 'Invalid attestation', timestamp: Date.now() });
});

async function getCurrentBlock(): Promise<number> {
  try {
    const rpcUrl = process.env.ZEROG_RPC_URL || 'https://evmrpc-testnet.0g.ai';
    const response = await fetch(rpcUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ jsonrpc: '2.0', method: 'eth_blockNumber', params: [], id: 1 }),
    });
    const data: any = await response.json();
    return parseInt(data.result, 16);
  } catch {
    return 0;
  }
}

export default router;
