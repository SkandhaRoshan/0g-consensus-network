// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "@openzeppelin/contracts/access/AccessControl.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

contract DisputeResolver is AccessControl, ReentrancyGuard {
    bytes32 public constant ARBITER_ROLE = keccak256("ARBITER_ROLE");
    bytes32 public constant RESOLVER_ROLE = keccak256("RESOLVER_ROLE");
    
    enum DisputeStatus { Pending, UnderReview, Resolved, Rejected, Appealed }
    enum Resolution { None, InFavorOfProposer, InFavorOfChallenger, Partial }
    
    struct Dispute {
        uint256 id;
        bytes32 proposalId;
        address proposer;
        address challenger;
        string reason;
        string evidence;
        DisputeStatus status;
        Resolution resolution;
        uint256 createdAt;
        uint256 resolvedAt;
        address resolver;
        uint256 bondAmount;
        uint256 rewardAmount;
    }
    
    struct Appeal {
        uint256 disputeId;
        address appellant;
        string reason;
        uint256 createdAt;
        bool resolved;
        Resolution resolution;
    }
    
    mapping(uint256 => Dispute) public disputes;
    mapping(uint256 => Appeal[]) public appeals;
    mapping(bytes32 => uint256) public proposalDisputeCount;
    
    uint256 public disputeCounter;
    uint256 public minBond = 10 ether;
    uint256 public resolutionTimeLimit = 7 days;
    uint256 public appealTimeLimit = 3 days;
    
    event DisputeCreated(uint256 indexed disputeId, bytes32 indexed proposalId, address challenger);
    event DisputeResolved(uint256 indexed disputeId, Resolution resolution);
    event AppealFiled(uint256 indexed disputeId, address appellant);
    event BondReleased(uint256 indexed disputeId, address recipient, uint256 amount);
    
    function createDispute(
        bytes32 proposalId,
        string calldata reason,
        string calldata evidence
    ) external payable nonReentrant {
        require(msg.value >= minBond, "Insufficient bond");
        
        disputeCounter++;
        
        disputes[disputeCounter] = Dispute({
            id: disputeCounter,
            proposalId: proposalId,
            proposer: msg.sender,
            challenger: msg.sender,
            reason: reason,
            evidence: evidence,
            status: DisputeStatus.Pending,
            resolution: Resolution.None,
            createdAt: block.timestamp,
            resolvedAt: 0,
            resolver: address(0),
            bondAmount: msg.value,
            rewardAmount: 0
        });
        
        proposalDisputeCount[proposalId]++;
        
        emit DisputeCreated(disputeCounter, proposalId, msg.sender);
    }
    
    function resolveDispute(
        uint256 disputeId,
        Resolution resolution,
        string calldata decision
    ) external onlyRole(ARBITER_ROLE) nonReentrant {
        Dispute storage dispute = disputes[disputeId];
        require(dispute.status == DisputeStatus.Pending, "Already resolved");
        
        dispute.status = DisputeStatus.Resolved;
        dispute.resolution = resolution;
        dispute.resolvedAt = block.timestamp;
        dispute.resolver = msg.sender;
        
        uint256 reward = dispute.bondAmount;
        
        if (resolution == Resolution.InFavorOfProposer) {
            payable(dispute.proposer).transfer(reward);
            emit BondReleased(disputeId, dispute.proposer, reward);
        } else if (resolution == Resolution.InFavorOfChallenger) {
            payable(dispute.challenger).transfer(reward);
            emit BondReleased(disputeId, dispute.challenger, reward);
        } else if (resolution == Resolution.Partial) {
            uint256 half = reward / 2;
            payable(dispute.proposer).transfer(half);
            payable(dispute.challenger).transfer(half);
            emit BondReleased(disputeId, dispute.proposer, half);
            emit BondReleased(disputeId, dispute.challenger, half);
        }
        
        emit DisputeResolved(disputeId, resolution);
    }
    
    function appealDispute(uint256 disputeId, string calldata reason) 
        external payable nonReentrant {
        Dispute storage dispute = disputes[disputeId];
        require(dispute.status == DisputeStatus.Resolved, "Not resolved");
        require(block.timestamp < dispute.resolvedAt + appealTimeLimit, "Appeal window closed");
        require(msg.value >= minBond / 2, "Insufficient appeal bond");
        
        appeals[disputeId].push(Appeal({
            disputeId: disputeId,
            appellant: msg.sender,
            reason: reason,
            createdAt: block.timestamp,
            resolved: false,
            resolution: Resolution.None
        }));
        
        dispute.status = DisputeStatus.Appealed;
        
        emit AppealFiled(disputeId, msg.sender);
    }
    
    function getDispute(uint256 disputeId) external view returns (Dispute memory) {
        return disputes[disputeId];
    }
    
    function getAppeals(uint256 disputeId) external view returns (Appeal[] memory) {
        return appeals[disputeId];
    }
}
