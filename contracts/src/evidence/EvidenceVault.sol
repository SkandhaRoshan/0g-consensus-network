// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

contract EvidenceVault {
    mapping(bytes32 => bool) public storedEvidence;
    mapping(bytes32 => uint256) public evidenceTimestamp;
    bytes32[] public allEvidence;
    
    event EvidenceStored(bytes32 indexed evidenceHash, address indexed submitter, uint256 timestamp);
    
    function store(bytes32 evidenceHash) external returns (bool) {
        require(evidenceHash != bytes32(0), "Invalid hash");
        require(!storedEvidence[evidenceHash], "Already stored");
        
        storedEvidence[evidenceHash] = true;
        evidenceTimestamp[evidenceHash] = block.timestamp;
        allEvidence.push(evidenceHash);
        
        emit EvidenceStored(evidenceHash, msg.sender, block.timestamp);
        return true;
    }
    
    function isStored(bytes32 evidenceHash) external view returns (bool) {
        return storedEvidence[evidenceHash];
    }
    
    function getAllEvidence() external view returns (bytes32[] memory) {
        return allEvidence;
    }
}
