// apps/agent-runtime/src/services/Real0GCompute.ts
import axios from 'axios';
import { logger } from '../utils/logger';

export class Real0GCompute {
    private apiKey: string;
    private baseUrl: string;

    constructor() {
        this.apiKey = process.env.ZEROG_ROUTER_API_KEY || '';
        this.baseUrl = process.env.ZEROG_ROUTER_URL || 'https://router-api-testnet.integratenetwork.work/v1';
        if (!this.apiKey) throw new Error('ZEROG_ROUTER_API_KEY missing');
        logger.info('0G Compute Service initialized (real)');
    }

    async generateTEEReasoning(prompt: string, context: any): Promise<any> {
        try {
            const response = await axios.post(
                `${this.baseUrl}/chat/completions`,
                {
                    model: 'zai-org/GLM-5-FP8',
                    messages: [
                        { role: 'system', content: 'You are a consensus AI agent. Respond with a JSON object containing "vote", "confidence", and "reasoning".' },
                        { role: 'user', content: `${prompt}\nContext: ${JSON.stringify(context)}` },
                    ],
                    temperature: 0.7,
                    max_tokens: 500,
                    verify_tee: true,
                },
                {
                    headers: { Authorization: `Bearer ${this.apiKey}`, 'Content-Type': 'application/json' },
                    timeout: 30000,
                }
            );
            const data = response.data;
            const trace = data.x_0g_trace || {};
            return {
                reasoning: data.choices[0].message.content,
                teeVerified: trace.tee_verified || false,
                provider: trace.provider || '',
                signature: trace.signature || '',
                attestation: trace.attestation || '',
            };
        } catch (err) {
            logger.error('0G Compute request failed', err);
            throw new Error(`0G Compute inference failed: ${(err as Error).message}`);
        }
    }

    async verifyTEEAttestation(attestation: string, expectedOutput: string): Promise<boolean> {
        // Honest lightweight check – not a full enclave verification.
        if (!attestation || attestation.length < 100) return false;
        // In production, parse the attestation quote.
        return true;
    }
}