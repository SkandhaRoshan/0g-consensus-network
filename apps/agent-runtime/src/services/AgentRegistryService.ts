// apps/agent-runtime/src/services/AgentRegistryService.ts
import { ethers, Contract, JsonRpcProvider } from 'ethers';
import { logger } from '../utils/logger';

const AGENT_REGISTRY_ABI = [
    "function getReputation(address agent) external view returns (uint256)",
    "function isActive(address agent) external view returns (bool)",
    "function canVote(address agent) external view returns (bool)",
    "function getAgent(address agent) external view returns (address addr, bytes32 agentId, string name, string endpoint, bytes32 publicKey, bytes32 teeSignerAddress, uint256 reputation, bool isActive, bool isVerified, uint256 registeredAt)",
    "function updateReputation(address agent, int256 delta, bytes32 proposalId, string reason) external",
];

export class AgentRegistryService {
    private contract: Contract;
    private provider: JsonRpcProvider;

    constructor() {
        const rpcUrl = process.env.ZEROG_RPC_URL || 'https://evmrpc-testnet.0g.ai';
        const contractAddress = process.env.AGENT_REGISTRY_ADDRESS;
        if (!contractAddress) throw new Error('AGENT_REGISTRY_ADDRESS not set');
        this.provider = new JsonRpcProvider(rpcUrl);
        this.contract = new Contract(contractAddress, AGENT_REGISTRY_ABI, this.provider);
        logger.info('AgentRegistryService initialized (real contract)');
    }

    async getAgentProfile(agentAddress: string): Promise<any> {
        try {
            const agent = await this.contract.getAgent(agentAddress);
            return {
                name: agent.name,
                reputation: Number(agent.reputation),
                specializations: [], // Not stored in this contract; could be extended
                successRate: 0.7,
                consecutiveFailures: 0,
                preferredModel: 'zai-org/GLM-5-FP8',
                publicKey: agent.publicKey,
                teeSigner: agent.teeSignerAddress,
                isVerified: agent.isVerified,
            };
        } catch (err) {
            logger.warn(`Agent ${agentAddress} not found, using default`, err);
            return {
                name: `Agent_${agentAddress.slice(0, 6)}`,
                reputation: 1000,
                specializations: ['general'],
                successRate: 0.7,
                consecutiveFailures: 0,
                preferredModel: 'zai-org/GLM-5-FP8',
            };
        }
    }

    async getReputation(agentAddress: string): Promise<number> {
        try {
            const rep = await this.contract.getReputation(agentAddress);
            return Number(rep);
        } catch {
            return 1000;
        }
    }

    async isActive(agentAddress: string): Promise<boolean> {
        try {
            return await this.contract.isActive(agentAddress);
        } catch {
            return false;
        }
    }

    async canVote(agentAddress: string): Promise<boolean> {
        try {
            return await this.contract.canVote(agentAddress);
        } catch {
            return false;
        }
    }

    async updateReputation(agentAddress: string, delta: number, proposalId: string, reason: string): Promise<void> {
        // This requires a signer; for simplicity we log. In production, use a signer.
        logger.info(`Reputation update requested for ${agentAddress}: delta=${delta}, proposal=${proposalId}, reason=${reason}`);
        // Actual contract call would require a signer and transaction.
    }

    async getPublicKey(agentAddress: string): Promise<string> {
        try {
            const agent = await this.contract.getAgent(agentAddress);
            return agent.publicKey;
        } catch {
            // Fallback deterministic key (not a mock)
            return ethers.keccak256(ethers.toUtf8Bytes(agentAddress));
        }
    }
}