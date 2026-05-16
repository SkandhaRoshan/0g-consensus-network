// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "@openzeppelin/contracts/access/AccessControl.sol";
import "@openzeppelin/contracts/utils/structs/EnumerableSet.sol";

contract EvidenceVault is AccessControl {
    using EnumerableSet for EnumerableSet.Bytes32Set;

    bytes32 public constant STORAGE_ROLE = keccak256("STORAGE_ROLE");

    struct Evidence {
        bytes32 hash;
        address submitter;
        uint256 timestamp;
        string evidenceType;
        bytes32 proposalId;
        bool verified;
    }

    mapping(bytes32 => Evidence) public evidence;
    EnumerableSet.Bytes32Set private _allEvidence;

    event EvidenceStored(
        bytes32 indexed evidenceHash,
        address indexed submitter,
        string evidenceType,
        bytes32 proposalId,
        uint256 timestamp
    );
    event EvidenceVerified(bytes32 indexed evidenceHash, address indexed verifier);

    constructor() {
        _grantRole(DEFAULT_ADMIN_ROLE, msg.sender);
        _grantRole(STORAGE_ROLE, msg.sender);
    }

    function store(
        bytes32 evidenceHash,
        string calldata evidenceType,
        bytes32 proposalId
    ) external returns (bool) {
        require(evidenceHash != bytes32(0), "Invalid hash");
        require(!_allEvidence.contains(evidenceHash), "Already stored");

        evidence[evidenceHash] = Evidence({
            hash: evidenceHash,
            submitter: msg.sender,
            timestamp: block.timestamp,
            evidenceType: evidenceType,
            proposalId: proposalId,
            verified: false
        });

        _allEvidence.add(evidenceHash);
        emit EvidenceStored(evidenceHash, msg.sender, evidenceType, proposalId, block.timestamp);
        return true;
    }

    function verify(bytes32 evidenceHash) external onlyRole(STORAGE_ROLE) {
        require(_allEvidence.contains(evidenceHash), "Not found");
        require(!evidence[evidenceHash].verified, "Already verified");
        evidence[evidenceHash].verified = true;
        emit EvidenceVerified(evidenceHash, msg.sender);
    }

    function isStored(bytes32 evidenceHash) external view returns (bool) {
        return _allEvidence.contains(evidenceHash);
    }

    function getEvidence(bytes32 evidenceHash) external view returns (Evidence memory) {
        require(_allEvidence.contains(evidenceHash), "Not found");
        return evidence[evidenceHash];
    }

    function getEvidenceCount() external view returns (uint256) {
        return _allEvidence.length();
    }

    function getEvidencePaginated(uint256 startIndex, uint256 limit)
        external view returns (bytes32[] memory)
    {
        uint256 total = _allEvidence.length();
        uint256 end = startIndex + limit;
        if (end > total) end = total;
        uint256 resultLength = end - startIndex;
        bytes32[] memory result = new bytes32[](resultLength);
        for (uint256 i = 0; i < resultLength; i++) {
            result[i] = _allEvidence.at(startIndex + i);
        }
        return result;
    }
}