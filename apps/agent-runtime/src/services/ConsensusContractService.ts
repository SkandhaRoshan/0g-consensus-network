import { ethers, Contract, JsonRpcProvider, Wallet } from 'ethers';
import { logger } from '../utils/logger';

const ConsensusABI = [
    "function createProposal(string title, string description, bytes32 contextHash, bytes32 metadataHash, uint256 duration, uint256 debateDuration, uint8 consensusType, uint8 minAgents, uint8 maxAgents, uint256 consensusThreshold, uint256 executionDelay) external payable returns (bytes32 proposalId)",
    "function assignAgents(bytes32 proposalId, address[] agents, uint256[] customWeights) external",
    "function castVote(bytes32 proposalId, uint8 option, uint256 confidence, bytes32 evidenceHash, bytes32 reasoningHash, bytes teeSignature, bytes teeAttestation) external",
    "function finalizeConsensus(bytes32 proposalId) external returns (tuple(uint8 outcome, uint256 confidence))",
    "function getProposal(bytes32 proposalId) external view returns (tuple(bytes32 id, address initiator, string title, string description, uint8 status, uint256 endTime, uint256 consensusThreshold))",
    "function getProposalVotes(bytes32 proposalId) external view returns (tuple(address agent, uint8 option, uint256 confidence, bytes32 evidenceHash, uint256 timestamp)[])",
    "function getConsensusResult(bytes32 proposalId) external view returns (tuple(uint8 outcome, uint256 totalVotes, uint256 approvalWeight, uint256 totalWeight, uint256 confidence, bytes32 proofHash))",
];

const AgentRegistryABI = [
    "function getReputation(address agent) external view returns (uint256)",
    "function isActive(address agent) external view returns (bool)",
];

export class ConsensusContractService {
    private provider: JsonRpcProvider;
    private signer: Wallet;
    private consensusContract: Contract;
    private registryContract: Contract;

    constructor() {
        const rpcUrl = process.env.ZEROG_RPC_URL || 'https://evmrpc-testnet.0g.ai';
        const privateKey = process.env.PRIVATE_KEY!;
        const consensusAddress = process.env.CONSENSUS_CONTRACT_ADDRESS!;
        const registryAddress = process.env.AGENT_REGISTRY_ADDRESS!;
        this.provider = new JsonRpcProvider(rpcUrl);
        this.signer = new Wallet(privateKey, this.provider);
        this.consensusContract = new Contract(consensusAddress, ConsensusABI, this.signer);
        this.registryContract = new Contract(registryAddress, AgentRegistryABI, this.provider);
        logger.info('ConsensusContractService initialized');
    }

    async createProposal(params: any): Promise<string> {
        logger.info('Creating proposal on-chain', { title: params.title });
        const tx = await this.consensusContract.createProposal(
            params.title,
            params.description,
            params.contextHash,
            ethers.id(''),
            params.duration,
            3600,
            0,
            params.agents.length,
            params.agents.length,
            params.threshold * 100,
            3600,
            { value: ethers.parseEther('0.01') }
        );
        const receipt = await tx.wait();
        const event = receipt.logs.find((log: any) => log.eventName === 'ProposalCreated');
        const proposalId = event?.args?.proposalId;
        logger.info('Proposal created on-chain', { proposalId });
        await this.assignAgents(proposalId, params.agents);
        return proposalId;
    }

    async assignAgents(proposalId: string, agents: string[]): Promise<void> {
        const tx = await this.consensusContract.assignAgents(proposalId, agents, []);
        await tx.wait();
        logger.info('Agents assigned', { proposalId, count: agents.length });
    }

    async submitVote(params: any): Promise<void> {
        const tx = await this.consensusContract.castVote(
            params.proposalId,
            params.option,
            params.confidence,
            params.evidenceHash,
            ethers.id(''),
            params.teeSignature,
            params.teeAttestation
        );
        await tx.wait();
        logger.info('Vote cast', { proposalId: params.proposalId });
    }

    async updateReputation(agent: string, delta: number): Promise<void> {
        logger.info('Reputation update requested', { agent, delta });
    }

    async finalizeProposal(proposalId: string): Promise<{ outcome: number; confidence: number }> {
        const tx = await this.consensusContract.finalizeConsensus(proposalId);
        await tx.wait();
        const result = await this.consensusContract.getConsensusResult(proposalId);
        return { outcome: result.outcome, confidence: Number(result.confidence) / 100 };
    }

    async castVote(
        proposalId: string,
        option: number,
        confidence: number,
        evidenceHash: string,
        teeSignature: string
    ): Promise<string> {
        const tx = await this.consensusContract.castVote(
            proposalId,
            option,
            confidence,
            evidenceHash,
            ethers.id(''),
            teeSignature,
            '0x'
        );
        const receipt = await tx.wait();
        logger.info('Vote cast', { proposalId, txHash: receipt.transactionHash });
        return receipt.transactionHash;
    }

    async getConsensusResult(proposalId: string): Promise<{ outcome: number; confidence: number }> {
        const result = await this.consensusContract.getConsensusResult(proposalId);
        return {
            outcome: result.outcome,
            confidence: Number(result.confidence) / 100,
        };
    }
}