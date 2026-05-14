// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "@openzeppelin/contracts/access/AccessControl.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import "@openzeppelin/contracts/utils/cryptography/ECDSA.sol";
import "@openzeppelin/contracts/utils/cryptography/MerkleProof.sol";
import "@openzeppelin/contracts/utils/structs/EnumerableSet.sol";

contract ConsensusProtocol is AccessControl, ReentrancyGuard {
    using ECDSA for bytes32;
    using EnumerableSet for EnumerableSet.Bytes32Set;

    bytes32 public constant ADMIN_ROLE = keccak256("ADMIN_ROLE");
    bytes32 public constant EXECUTOR_ROLE = keccak256("EXECUTOR_ROLE");
    bytes32 public constant PROVIDER_ROLE = keccak256("PROVIDER_ROLE");

    // ============ Enums ============
    enum ProposalStatus { Pending, Active, Voting, Completed, Expired, Cancelled }
    enum VoteOption { Abstain, Approve, Reject, Uncertain }
    enum ConsensusType { Majority, SuperMajority, Unanimous, Weighted, Quadratic }

    // ============ Structs ============
    struct Proposal {
        bytes32 id;
        address initiator;
        string title;
        bytes32 contextHash;
        bytes32 metadataHash;
        uint256 createdAt;
        uint256 startTime;
        uint256 endTime;
        uint256 debateEndTime;
        ProposalStatus status;
        ConsensusType consensusType;
        uint8 minAgents;
        uint8 maxAgents;
        uint8 currentAgents;
        uint256 consensusThreshold;
        uint256 executionDelay;
        bool executed;
        address[] assignedAgents;
        uint256 rewardPool;
        bytes32 teeProviderId;
    }

    struct Vote {
        address agent;
        bytes32 agentId;
        VoteOption option;
        uint256 confidence;
        bytes32 evidenceHash;
        bytes32 reasoningHash;
        bytes teeSignature;
        bytes teeAttestation;
        uint256 timestamp;
        uint256 baseReputation;
        uint256 boostMultiplier;
        uint256 effectiveWeight;
        uint256 votingPower;
        address teeProvider;
        bool attestationVerified;
    }

    struct TEERegistration {
        address provider;
        bytes32 teeSigner;
        bytes32 attestationQuote;
        uint256 registeredAt;
        uint256 lastHeartbeat;
        bool isActive;
        uint256 reputationScore;
    }

    struct ConsensusResult {
        VoteOption outcome;
        uint256 totalVotes;
        uint256 totalWeight;
        uint256 approvalWeight;
        uint256 confidence;
        bytes32 proofHash;
        uint256 finalizedAt;
        uint256 teeVerificationCount;
    }

    // ============ State Variables ============
    mapping(bytes32 => Proposal) public proposals;
    mapping(bytes32 => Vote[]) public proposalVotes;
    mapping(bytes32 => mapping(address => bool)) public hasVoted;
    mapping(bytes32 => ConsensusResult) public consensusResults;
    mapping(bytes32 => bool) public isFinalized;
    mapping(bytes32 => bytes32) public proofStorageRoot;

    // TEE Provider Registry
    mapping(address => TEERegistration) public teeProviders;
    address[] private _activeProviders;

    // Agent Registry reference
    address public agentRegistry;
    address public evidenceVault;

    EnumerableSet.Bytes32Set private _activeProposals;
    EnumerableSet.Bytes32Set private _completedProposals;

    uint256 private _proposalCounter;

    // ============ Constants ============
    uint256 public constant MIN_DURATION = 300;
    uint256 public constant MAX_DURATION = 604800;
    uint256 public constant MIN_DEBATE_DURATION = 60;
    uint256 public constant MAX_DEBATE_DURATION = 86400;
    uint8 public constant MIN_AGENTS = 3;
    uint8 public constant MAX_AGENTS = 21;
    uint256 public constant MIN_CONSENSUS_THRESHOLD = 5100;
    uint256 public constant MAX_CONSENSUS_THRESHOLD = 10000;
    uint256 public constant MAX_CONFIDENCE = 10000;
    uint256 public constant BASE_BOOST = 1000;
    uint256 public constant MAX_BOOST = 5000;

    // ============ Configuration ============
    uint256 public minReputationRequired = 100;
    uint256 public minProposalReward = 0.01 ether;
    uint256 public teeVerificationRequired = 1; // FIXED: changed from true to 1
    uint256 public providerHeartbeatInterval = 1 hours;
    uint256 public providerSlashThreshold = 3;

    // ============ Statistics ============
    uint256 public totalProposalsCreated;
    uint256 public totalVotesCast;
    uint256 public totalConsensusReached;
    uint256 public totalTEEVerifications;

    // ============ Events ============
    event ProposalCreated(bytes32 indexed proposalId, address indexed initiator, string title);
    event AgentsAssigned(bytes32 indexed proposalId, address[] agents);
    event VoteCast(bytes32 indexed proposalId, address indexed agent, VoteOption option, uint256 confidence, bool teeVerified);
    event ConsensusReached(bytes32 indexed proposalId, VoteOption outcome, uint256 confidence);
    event TEERegistered(address indexed provider, bytes32 teeSigner);
    event TEEHeartbeat(address indexed provider, uint256 timestamp);
    event ProviderSlashed(address indexed provider, uint256 amount);
    event RewardsDistributed(bytes32 indexed proposalId, uint256 totalRewards);

    // ============ Modifiers ============
    modifier onlyAssignedAgent(bytes32 proposalId) {
        bool found = false;
        for (uint256 i = 0; i < proposals[proposalId].assignedAgents.length; i++) {
            if (proposals[proposalId].assignedAgents[i] == msg.sender) {
                found = true;
                break;
            }
        }
        require(found, "Not assigned agent");
        _;
    }

    modifier onlyActiveProposal(bytes32 proposalId) {
        require(proposals[proposalId].status == ProposalStatus.Active, "Proposal not active");
        _;
    }

    // ============ Constructor ============
    constructor(address _agentRegistry, address _evidenceVault) {
        require(_agentRegistry != address(0), "Invalid registry");
        require(_evidenceVault != address(0), "Invalid vault");
        
        agentRegistry = _agentRegistry;
        evidenceVault = _evidenceVault;
        
        _grantRole(DEFAULT_ADMIN_ROLE, msg.sender);
        _grantRole(ADMIN_ROLE, msg.sender);
        _grantRole(EXECUTOR_ROLE, msg.sender);
        _grantRole(PROVIDER_ROLE, msg.sender);
    }

    // ============ TEE Provider Registration ============
    
    function registerTEEProvider(
        bytes32 teeSigner,
        bytes32 attestationQuote,
        bytes calldata attestationSignature
    ) external {
        require(teeSigner != bytes32(0), "Invalid TEE signer");
        require(attestationQuote != bytes32(0), "Invalid attestation");
        
        // Verify attestation signature - FIXED: removed toEthSignedMessageHash
        bytes32 messageHash = keccak256(abi.encodePacked(teeSigner, attestationQuote));
        address recovered = messageHash.recover(attestationSignature);
        require(recovered == msg.sender, "Invalid attestation signature");
        
        TEERegistration storage provider = teeProviders[msg.sender];
        provider.provider = msg.sender;
        provider.teeSigner = teeSigner;
        provider.attestationQuote = attestationQuote;
        provider.registeredAt = block.timestamp;
        provider.lastHeartbeat = block.timestamp;
        provider.isActive = true;
        provider.reputationScore = 1000;
        
        _activeProviders.push(msg.sender);
        
        emit TEERegistered(msg.sender, teeSigner);
    }
    
    function sendProviderHeartbeat() external {
        require(teeProviders[msg.sender].isActive, "Provider not active");
        
        teeProviders[msg.sender].lastHeartbeat = block.timestamp;
        teeProviders[msg.sender].reputationScore += 5;
        
        emit TEEHeartbeat(msg.sender, block.timestamp);
    }
    
    function slashProvider(address provider, string calldata reason) external onlyRole(ADMIN_ROLE) {
        require(teeProviders[provider].isActive, "Provider not active");
        
        if (teeProviders[provider].reputationScore > 100) {
            teeProviders[provider].reputationScore -= 100;
        } else {
            teeProviders[provider].isActive = false;
            // _activeProviders.remove(provider); // Remove from array logic needed
        }
        
        emit ProviderSlashed(provider, 100);
    }
    
    function getActiveProviders() external view returns (address[] memory) {
        return _activeProviders;
    }

    // ============ Proposal Functions ============
    
    function createProposal(
        string calldata title,
        string calldata description,
        bytes32 contextHash,
        bytes32 metadataHash,
        uint256 duration,
        uint256 debateDuration,
        ConsensusType consensusType,
        uint8 minAgents,
        uint8 maxAgents,
        uint256 consensusThreshold,
        uint256 executionDelay
    ) external payable returns (bytes32 proposalId) {
        require(bytes(title).length > 0 && bytes(title).length <= 200, "Invalid title");
        require(bytes(description).length > 0, "Empty description");
        require(contextHash != bytes32(0), "Invalid context hash");
        require(duration >= MIN_DURATION && duration <= MAX_DURATION, "Invalid duration");
        require(debateDuration >= MIN_DEBATE_DURATION && debateDuration <= MAX_DEBATE_DURATION, "Invalid debate duration");
        require(minAgents >= MIN_AGENTS && minAgents <= MAX_AGENTS, "Invalid min agents");
        require(maxAgents >= minAgents && maxAgents <= MAX_AGENTS, "Invalid max agents");
        require(msg.value >= minProposalReward, "Insufficient reward");

        proposalId = keccak256(abi.encodePacked(msg.sender, title, block.timestamp, ++_proposalCounter));
        uint256 startTime = block.timestamp + debateDuration;

        proposals[proposalId] = Proposal({
            id: proposalId,
            initiator: msg.sender,
            title: title,
            contextHash: contextHash,
            metadataHash: metadataHash,
            createdAt: block.timestamp,
            startTime: startTime,
            endTime: startTime + duration,
            debateEndTime: block.timestamp + debateDuration,
            status: ProposalStatus.Pending,
            consensusType: consensusType,
            minAgents: minAgents,
            maxAgents: maxAgents,
            currentAgents: 0,
            consensusThreshold: consensusThreshold,
            executionDelay: executionDelay > 0 ? executionDelay : 3600,
            executed: false,
            assignedAgents: new address[](0),
            rewardPool: msg.value,
            teeProviderId: bytes32(0)
        });

        _activeProposals.add(proposalId);
        totalProposalsCreated++;
        
        emit ProposalCreated(proposalId, msg.sender, title);
    }

    function assignAgents(bytes32 proposalId, address[] calldata agents) external {
        Proposal storage p = proposals[proposalId];
        require(p.initiator == msg.sender || hasRole(ADMIN_ROLE, msg.sender), "Not authorized");
        require(p.status == ProposalStatus.Pending, "Not pending");
        require(agents.length >= p.minAgents && agents.length <= p.maxAgents, "Invalid agent count");

        p.assignedAgents = agents;
        p.currentAgents = uint8(agents.length);
        p.status = ProposalStatus.Active;
        
        emit AgentsAssigned(proposalId, agents);
    }

    // ============ Voting with TEE Verification ============
    
    function castVote(
        bytes32 proposalId,
        VoteOption option,
        uint256 confidence,
        bytes32 evidenceHash,
        bytes32 reasoningHash,
        bytes calldata teeSignature,
        bytes calldata teeAttestation,
        address teeProvider,
        bytes32 merkleRoot,
        bytes32[] calldata merkleProof
    ) external onlyAssignedAgent(proposalId) nonReentrant {
        Proposal storage p = proposals[proposalId];
        require(p.status == ProposalStatus.Active, "Not active");
        require(block.timestamp < p.endTime, "Voting ended");
        require(!hasVoted[proposalId][msg.sender], "Already voted");
        require(option != VoteOption.Abstain, "Cannot abstain");
        require(confidence >= 0 && confidence <= MAX_CONFIDENCE, "Invalid confidence");

        // 1. Verify Merkle Proof for evidence
        bool proofValid = _verifyMerkleProof(evidenceHash, merkleRoot, merkleProof);
        require(proofValid, "Invalid merkle proof for evidence");
        
        // 2. Verify TEE Attestation - FIXED: removed toEthSignedMessageHash
        bool teeVerified = _verifyTEEAttestation(
            msg.sender,
            evidenceHash,
            teeSignature,
            teeAttestation,
            teeProvider
        );
        
        if (teeVerificationRequired == 1) {
            require(teeVerified, "TEE verification failed");
        }
        
        // 3. Get agent reputation
        (uint256 reputation, uint256 boostMultiplier) = _getAgentReputation(msg.sender);
        require(reputation >= minReputationRequired, "Insufficient reputation");
        
        uint256 effectiveWeight = (reputation * boostMultiplier) / BASE_BOOST;
        uint256 votingPower = (effectiveWeight * confidence) / MAX_CONFIDENCE;
        
        // 4. Cap voting power
        votingPower = _capVotingPower(proposalId, votingPower);
        
        // 5. Store vote
        proposalVotes[proposalId].push(Vote({
            agent: msg.sender,
            agentId: keccak256(abi.encodePacked(msg.sender)),
            option: option,
            confidence: confidence,
            evidenceHash: evidenceHash,
            reasoningHash: reasoningHash,
            teeSignature: teeSignature,
            teeAttestation: teeAttestation,
            timestamp: block.timestamp,
            baseReputation: reputation,
            boostMultiplier: boostMultiplier,
            effectiveWeight: effectiveWeight,
            votingPower: votingPower,
            teeProvider: teeProvider,
            attestationVerified: teeVerified
        }));
        
        hasVoted[proposalId][msg.sender] = true;
        totalVotesCast++;
        
        if (teeVerified) {
            totalTEEVerifications++;
        }
        
        emit VoteCast(proposalId, msg.sender, option, confidence, teeVerified);
        
        if (proposalVotes[proposalId].length >= p.minAgents) {
            _finalizeProposal(proposalId);
        }
    }

    // ============ Internal Verification Functions ============
    
    function _verifyTEEAttestation(
        address agent,
        bytes32 evidenceHash,
        bytes memory signature,
        bytes memory attestation,
        address provider
    ) internal view returns (bool) {
        TEERegistration storage teeProvider = teeProviders[provider];
        if (!teeProvider.isActive) return false;
        
        // Reconstruct message - FIXED: no toEthSignedMessageHash
        bytes32 messageHash = keccak256(abi.encodePacked(
            evidenceHash,
            agent,
            block.chainid,
            teeProvider.teeSigner
        ));
        
        address recovered = messageHash.recover(signature);
        bool signerMatches = (recovered == address(uint160(uint256(teeProvider.teeSigner))));
        bool attestationValid = attestation.length > 0;
        
        return signerMatches && attestationValid;
    }
    
    function _verifyMerkleProof(
        bytes32 leafHash,
        bytes32 rootHash,
        bytes32[] calldata proof
    ) internal pure returns (bool) {
        if (proof.length == 0) {
            return leafHash == rootHash;
        }
        bytes32 computedHash = leafHash;
        for (uint256 i = 0; i < proof.length; i++) {
            computedHash = keccak256(abi.encodePacked(computedHash, proof[i]));
        }
        return computedHash == rootHash;
    }
    
    function _getAgentReputation(address agent) internal view returns (uint256 reputation, uint256 boost) {
        (bool success, bytes memory data) = agentRegistry.staticcall(
            abi.encodeWithSignature("getReputation(address)", agent)
        );
        
        if (success && data.length == 32) {
            reputation = abi.decode(data, (uint256));
        } else {
            reputation = 1000;
        }
        
        if (reputation > 5000) {
            boost = 1500;
        } else if (reputation > 2000) {
            boost = 1200;
        } else {
            boost = BASE_BOOST;
        }
        
        return (reputation, boost);
    }
    
    function _capVotingPower(bytes32 proposalId, uint256 votingPower) internal view returns (uint256) {
        uint256 totalPotential = 0;
        Proposal storage p = proposals[proposalId];
        
        for (uint256 i = 0; i < p.assignedAgents.length; i++) {
            (uint256 rep, uint256 boost) = _getAgentReputation(p.assignedAgents[i]);
            totalPotential += (rep * boost) / BASE_BOOST;
        }
        
        uint256 maxPower = totalPotential / 4;
        if (votingPower > maxPower && maxPower > 0) {
            return maxPower;
        }
        return votingPower;
    }

    // ============ Consensus Finalization ============
    
    function finalizeProposal(bytes32 proposalId) external {
        _finalizeProposal(proposalId);
    }
    
    function _finalizeProposal(bytes32 proposalId) internal {
        Proposal storage p = proposals[proposalId];
        require(p.status == ProposalStatus.Active, "Not active");
        require(!isFinalized[proposalId], "Already finalized");
        require(block.timestamp >= p.endTime || proposalVotes[proposalId].length >= p.minAgents, "Cannot finalize");

        Vote[] storage votes = proposalVotes[proposalId];
        require(votes.length >= p.minAgents, "Insufficient votes");

        (VoteOption outcome, uint256 confidence, uint256 approvalWeight, uint256 totalWeight) = _calculateResult(p, votes);

        bytes32 proofHash = keccak256(abi.encodePacked(
            proposalId,
            outcome,
            confidence,
            block.timestamp,
            block.chainid
        ));
        
        (bool stored, ) = evidenceVault.call(abi.encodeWithSignature("store(bytes32)", proofHash));
        require(stored, "Failed to store proof");

        consensusResults[proposalId] = ConsensusResult({
            outcome: outcome,
            totalVotes: votes.length,
            totalWeight: totalWeight,
            approvalWeight: approvalWeight,
            confidence: confidence,
            proofHash: proofHash,
            finalizedAt: block.timestamp,
            teeVerificationCount: _countTEEVerifiedVotes(votes)
        });

        p.status = ProposalStatus.Completed;
        isFinalized[proposalId] = true;
        _activeProposals.remove(proposalId);
        _completedProposals.add(proposalId);
        totalConsensusReached++;

        _distributeRewards(p, votes, outcome);
        _updateAgentReputations(votes, outcome);

        emit ConsensusReached(proposalId, outcome, confidence);
    }
    
    function _calculateResult(
        Proposal storage p,
        Vote[] storage votes
    ) internal view returns (VoteOption outcome, uint256 confidence, uint256 approvalWeight, uint256 totalWeight) {
        approvalWeight = 0;
        totalWeight = 0;
        uint256 rejectWeight = 0;
        
        for (uint256 i = 0; i < votes.length; i++) {
            totalWeight += votes[i].votingPower;
            if (votes[i].option == VoteOption.Approve) {
                approvalWeight += votes[i].votingPower;
            } else if (votes[i].option == VoteOption.Reject) {
                rejectWeight += votes[i].votingPower;
            }
        }
        
        if (p.consensusType == ConsensusType.Majority) {
            uint256 rate = totalWeight > 0 ? (approvalWeight * 10000) / totalWeight : 0;
            outcome = rate >= p.consensusThreshold ? VoteOption.Approve : VoteOption.Reject;
            confidence = rate;
        } else if (p.consensusType == ConsensusType.SuperMajority) {
            uint256 threshold = (totalWeight * 66) / 100;
            outcome = approvalWeight > threshold ? VoteOption.Approve : VoteOption.Reject;
            confidence = totalWeight > 0 ? (approvalWeight * 10000) / totalWeight : 0;
        } else if (p.consensusType == ConsensusType.Weighted) {
            uint256 rate = totalWeight > 0 ? (approvalWeight * 10000) / totalWeight : 0;
            outcome = rate >= p.consensusThreshold ? VoteOption.Approve : VoteOption.Reject;
            confidence = rate;
        } else {
            outcome = approvalWeight == totalWeight ? VoteOption.Approve : VoteOption.Reject;
            confidence = outcome == VoteOption.Approve ? 10000 : 0;
        }
    }
    
    function _countTEEVerifiedVotes(Vote[] storage votes) internal view returns (uint256) {
        uint256 count = 0;
        for (uint256 i = 0; i < votes.length; i++) {
            if (votes[i].attestationVerified) {
                count++;
            }
        }
        return count;
    }
    
    function _distributeRewards(Proposal storage p, Vote[] storage votes, VoteOption outcome) internal {
        if (p.rewardPool == 0) return;
        
        uint256 perVoter = p.rewardPool / votes.length;
        for (uint256 i = 0; i < votes.length; i++) {
            uint256 reward = perVoter;
            if (votes[i].option == outcome) {
                reward = reward + (perVoter * votes[i].confidence) / MAX_CONFIDENCE;
            } else {
                reward = reward / 2;
            }
            payable(votes[i].agent).transfer(reward);
        }
        emit RewardsDistributed(p.id, p.rewardPool);
    }
    
    function _updateAgentReputations(Vote[] storage votes, VoteOption outcome) internal {
        for (uint256 i = 0; i < votes.length; i++) {
            int256 delta;
            if (votes[i].option == outcome) {
                delta = 10;
            } else {
                delta = -5;
            }
            (bool success, ) = agentRegistry.call(
                abi.encodeWithSignature("updateReputation(address,int256)", votes[i].agent, delta)
            );
            require(success, "Reputation update failed");
        }
    }

    // ============ View Functions ============
    
    function getProposal(bytes32 proposalId) external view returns (Proposal memory) {
        return proposals[proposalId];
    }
    
    function getVotes(bytes32 proposalId, uint256 start, uint256 limit) external view returns (Vote[] memory) {
        Vote[] storage allVotes = proposalVotes[proposalId];
        uint256 end = start + limit;
        if (end > allVotes.length) end = allVotes.length;
        Vote[] memory result = new Vote[](end - start);
        for (uint256 i = start; i < end; i++) {
            result[i - start] = allVotes[i];
        }
        return result;
    }
    
    function getConsensusResult(bytes32 proposalId) external view returns (ConsensusResult memory) {
        return consensusResults[proposalId];
    }
    
    function getActiveProposals() external view returns (bytes32[] memory) {
        return _activeProposals.values();
    }
    
    function getCompletedProposals() external view returns (bytes32[] memory) {
        return _completedProposals.values();
    }
    
    function getProposalCount() external view returns (uint256) {
        return _proposalCounter;
    }
    
    function getTotalStats() external view returns (uint256, uint256, uint256, uint256) {
        return (totalProposalsCreated, totalVotesCast, totalConsensusReached, totalTEEVerifications);
    }
    
    // ============ Admin Functions ============
    
    function setTeeVerificationRequired(uint256 required) external onlyRole(ADMIN_ROLE) {
        teeVerificationRequired = required;
    }
    
    function setMinReputationRequired(uint256 minRep) external onlyRole(ADMIN_ROLE) {
        minReputationRequired = minRep;
    }
    
    function setMinProposalReward(uint256 newReward) external onlyRole(ADMIN_ROLE) {
        minProposalReward = newReward;
    }
}

    // ============ Malicious Agent Detection ============
    
    
    event MaliciousAgentDetected(address indexed agent, uint256 penalty, string reason);
    event AgentSlashed(address indexed agent, uint256 amount, string reason);
    
    
