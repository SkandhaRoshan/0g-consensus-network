// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "@openzeppelin/contracts/access/AccessControl.sol";
import "@openzeppelin/contracts/security/ReentrancyGuard.sol";
import "@openzeppelin/contracts/utils/structs/EnumerableSet.sol";
import "./interfaces/IConsensusProtocol.sol";
import "./interfaces/IAgentRegistry.sol";
import "./interfaces/IEvidenceVault.sol";

contract DisputeResolver is AccessControl, ReentrancyGuard {
    using EnumerableSet for EnumerableSet.Bytes32Set;

    bytes32 public constant ADMIN_ROLE = keccak256("ADMIN_ROLE");
    bytes32 public constant ARBITER_ROLE = keccak256("ARBITER_ROLE");

    enum DisputeStatus { Open, UnderReview, Resolved, Rejected, Appealed }
    enum Resolution { None, InFavorOfChallenger, InFavorOfTarget, Partial }

    struct Dispute {
        uint256 id;
        bytes32 proposalId;
        address challenger;
        address targetAgent;          // accused agent
        string reason;
        bytes32 evidenceHash;         // 0G Storage hash of full evidence
        DisputeStatus status;
        Resolution resolution;
        uint256 createdAt;
        uint256 resolvedAt;
        address resolver;
        uint256 bond;
        bool proposalPaused;
        bool proposalVetoed;
    }

    struct Appeal {
        uint256 disputeId;
        address appellant;
        string reason;
        bytes32 evidenceHash;
        uint256 createdAt;
        bool resolved;
        Resolution resolution;
    }

    IConsensusProtocol public consensus;
    IAgentRegistry public registry;
    IEvidenceVault public evidenceVault;

    mapping(uint256 => Dispute) public disputes;
    mapping(uint256 => Appeal[]) public appeals;
    mapping(bytes32 => uint256) public activeDisputeCount; // per proposal
    EnumerableSet.Bytes32Set private _proposalsWithActiveDispute;

    uint256 public disputeCounter;
    uint256 public minBond = 1 ether;         // lower for testnet
    uint256 public resolutionPeriod = 7 days;
    uint256 public appealPeriod = 3 days;
    uint256 public slashingReputationPoints = 100;

    event DisputeCreated(
        uint256 indexed disputeId,
        bytes32 indexed proposalId,
        address indexed challenger,
        address targetAgent,
        uint256 bond
    );
    event DisputeResolved(uint256 indexed disputeId, Resolution resolution, address resolver);
    event AppealFiled(uint256 indexed disputeId, address appellant);
    event ProposalPaused(bytes32 indexed proposalId);
    event ProposalVetoed(bytes32 indexed proposalId);
    event BondRefunded(uint256 indexed disputeId, address recipient, uint256 amount);
    event BondSlashed(uint256 indexed disputeId, uint256 amount);

    constructor(address _consensus, address _registry, address _evidenceVault) {
        require(_consensus != address(0), "Invalid consensus");
        require(_registry != address(0), "Invalid registry");
        require(_evidenceVault != address(0), "Invalid vault");
        consensus = IConsensusProtocol(_consensus);
        registry = IAgentRegistry(_registry);
        evidenceVault = IEvidenceVault(_evidenceVault);
        _grantRole(DEFAULT_ADMIN_ROLE, msg.sender);
        _grantRole(ADMIN_ROLE, msg.sender);
        _grantRole(ARBITER_ROLE, msg.sender);
    }

    modifier onlyArbiter() {
        require(hasRole(ARBITER_ROLE, msg.sender), "Not arbiter");
        _;
    }

    modifier noActiveDispute(bytes32 proposalId) {
        require(activeDisputeCount[proposalId] == 0, "Active dispute exists");
        _;
    }

    function createDispute(
        bytes32 proposalId,
        address targetAgent,
        string calldata reason,
        bytes32 evidenceHash
    ) external payable nonReentrant noActiveDispute(proposalId) {
        require(msg.value >= minBond, "Bond too low");
        require(evidenceHash != bytes32(0), "Evidence hash required");
        require(evidenceVault.isStored(evidenceHash), "Evidence not stored on 0G");

        disputeCounter++;
        disputes[disputeCounter] = Dispute({
            id: disputeCounter,
            proposalId: proposalId,
            challenger: msg.sender,
            targetAgent: targetAgent,
            reason: reason,
            evidenceHash: evidenceHash,
            status: DisputeStatus.Open,
            resolution: Resolution.None,
            createdAt: block.timestamp,
            resolvedAt: 0,
            resolver: address(0),
            bond: msg.value,
            proposalPaused: false,
            proposalVetoed: false
        });
        activeDisputeCount[proposalId]++;
        _proposalsWithActiveDispute.add(proposalId);
        emit DisputeCreated(disputeCounter, proposalId, msg.sender, targetAgent, msg.value);
    }

    function pauseProposal(uint256 disputeId) external onlyArbiter {
        Dispute storage d = disputes[disputeId];
        require(d.status == DisputeStatus.Open, "Wrong status");
        require(!d.proposalPaused, "Already paused");
        d.proposalPaused = true;
        consensus.pauseProposal(d.proposalId);
        emit ProposalPaused(d.proposalId);
    }

    function vetoProposal(uint256 disputeId) external onlyArbiter {
        Dispute storage d = disputes[disputeId];
        require(d.status == DisputeStatus.Open, "Wrong status");
        require(!d.proposalVetoed, "Already vetoed");
        d.proposalVetoed = true;
        consensus.vetoProposal(d.proposalId);
        emit ProposalVetoed(d.proposalId);
    }

    function resolveDispute(
        uint256 disputeId,
        Resolution resolution,
        bytes calldata decisionHash
    ) external onlyArbiter nonReentrant {
        Dispute storage d = disputes[disputeId];
        require(d.status == DisputeStatus.Open, "Already resolved");
        require(block.timestamp >= d.createdAt + resolutionPeriod, "Too early");
        d.status = DisputeStatus.Resolved;
        d.resolution = resolution;
        d.resolvedAt = block.timestamp;
        d.resolver = msg.sender;

        // Economic outcome
        if (resolution == Resolution.InFavorOfChallenger) {
            // Refund bond to challenger
            (bool sent,) = payable(d.challenger).call{value: d.bond}("");
            require(sent, "Refund failed");
            emit BondRefunded(disputeId, d.challenger, d.bond);
            // Slash target agent's reputation
            registry.updateReputation(d.targetAgent, -int256(slashingReputationPoints));
        } else if (resolution == Resolution.InFavorOfTarget) {
            // Bond slashed (burn or send to treasury)
            (bool sent,) = payable(address(0)).call{value: d.bond}("");
            require(sent, "Slash burn failed");
            emit BondSlashed(disputeId, d.bond);
        } else {
            // Partial: half refunded, half burned
            uint256 half = d.bond / 2;
            (bool sent1,) = payable(d.challenger).call{value: half}("");
            (bool sent2,) = payable(address(0)).call{value: half}("");
            require(sent1 && sent2, "Partial refund failed");
            emit BondRefunded(disputeId, d.challenger, half);
            emit BondSlashed(disputeId, half);
        }

        activeDisputeCount[d.proposalId]--;
        if (activeDisputeCount[d.proposalId] == 0) {
            _proposalsWithActiveDispute.remove(d.proposalId);
        }
        emit DisputeResolved(disputeId, resolution, msg.sender);
    }

    function appealDispute(
        uint256 disputeId,
        string calldata reason,
        bytes32 evidenceHash
    ) external payable nonReentrant {
        Dispute storage d = disputes[disputeId];
        require(d.status == DisputeStatus.Resolved, "Not resolved");
        require(block.timestamp < d.resolvedAt + appealPeriod, "Appeal window closed");
        require(msg.value >= minBond / 2, "Appeal bond too low");
        require(evidenceVault.isStored(evidenceHash), "Evidence not stored");
        appeals[disputeId].push(Appeal({
            disputeId: disputeId,
            appellant: msg.sender,
            reason: reason,
            evidenceHash: evidenceHash,
            createdAt: block.timestamp,
            resolved: false,
            resolution: Resolution.None
        }));
        d.status = DisputeStatus.Appealed;
        emit AppealFiled(disputeId, msg.sender);
    }

    function resolveAppeal(
        uint256 disputeId,
        uint256 appealIndex,
        Resolution resolution
    ) external onlyArbiter nonReentrant {
        Dispute storage d = disputes[disputeId];
        require(d.status == DisputeStatus.Appealed, "Not appealed");
        Appeal storage a = appeals[disputeId][appealIndex];
        require(!a.resolved, "Already resolved");
        a.resolved = true;
        a.resolution = resolution;
        // Overturn original resolution if needed
        if (resolution == Resolution.InFavorOfChallenger || resolution == Resolution.InFavorOfTarget) {
            d.resolution = resolution;
        }
        d.status = DisputeStatus.Resolved;
        // Economic outcome for appellant (refund part of bond)
        (bool sent,) = payable(a.appellant).call{value: minBond / 2}("");
        require(sent, "Appeal refund failed");
        emit DisputeResolved(disputeId, resolution, msg.sender);
    }

    // View functions
    function getDispute(uint256 disputeId) external view returns (Dispute memory) {
        return disputes[disputeId];
    }

    function getAppeals(uint256 disputeId) external view returns (Appeal[] memory) {
        return appeals[disputeId];
    }

    function getActiveDisputeProposals() external view returns (bytes32[] memory) {
        return _proposalsWithActiveDispute.values();
    }

    // Admin functions
    function setMinBond(uint256 newBond) external onlyRole(ADMIN_ROLE) {
        minBond = newBond;
    }

    function setResolutionPeriod(uint256 newPeriod) external onlyRole(ADMIN_ROLE) {
        resolutionPeriod = newPeriod;
    }

    function setSlashingPenalty(uint256 penalty) external onlyRole(ADMIN_ROLE) {
        slashingReputationPoints = penalty;
    }
}