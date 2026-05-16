// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "@openzeppelin/contracts/access/AccessControl.sol";
import "@openzeppelin/contracts/utils/structs/EnumerableSet.sol";

contract ReputationOracle is AccessControl {
    using EnumerableSet for EnumerableSet.AddressSet;

    bytes32 public constant ORACLE_ROLE = keccak256("ORACLE_ROLE");

    struct ReputationUpdate {
        uint256 oldScore;
        uint256 newScore;
        uint256 timestamp;
        string reason;
        address updater;
    }

    mapping(address => uint256) public reputationScores;
    mapping(address => ReputationUpdate[]) public reputationHistory;

    uint256 public constant INITIAL_SCORE = 1000;
    uint256 public constant MAX_SCORE = 10000;
    uint256 public constant MIN_SCORE = 0;

    uint256 public decayRate = 1; // 1% per day
    uint256 public lastDecayTimestamp;
    EnumerableSet.AddressSet private _allAgents;

    event ReputationUpdated(address indexed agent, uint256 oldScore, uint256 newScore);
    event ReputationDecayed(uint256 timestamp, uint256 agentsProcessed);

    constructor() {
        _grantRole(DEFAULT_ADMIN_ROLE, msg.sender);
        _grantRole(ORACLE_ROLE, msg.sender);
        lastDecayTimestamp = block.timestamp;
    }

    function initializeReputation(address agent) external onlyRole(ORACLE_ROLE) {
        if (reputationScores[agent] == 0) {
            reputationScores[agent] = INITIAL_SCORE;
            _allAgents.add(agent);
            emit ReputationUpdated(agent, 0, INITIAL_SCORE);
        }
    }

    function updateReputation(address agent, int256 delta, string calldata reason)
        external onlyRole(ORACLE_ROLE)
    {
        if (reputationScores[agent] == 0) {
            initializeReputation(agent);
        }
        uint256 oldScore = reputationScores[agent];
        uint256 newScore;

        if (delta > 0) {
            newScore = oldScore + uint256(delta);
            if (newScore > MAX_SCORE) newScore = MAX_SCORE;
        } else {
            uint256 decrease = uint256(-delta);
            newScore = oldScore > decrease ? oldScore - decrease : MIN_SCORE;
        }

        reputationScores[agent] = newScore;
        reputationHistory[agent].push(ReputationUpdate({
            oldScore: oldScore,
            newScore: newScore,
            timestamp: block.timestamp,
            reason: reason,
            updater: msg.sender
        }));

        emit ReputationUpdated(agent, oldScore, newScore);
    }

    // Decay only a subset of agents to avoid gas limit (paginated)
    function decayReputation(uint256 startIndex, uint256 batchSize) external onlyRole(ORACLE_ROLE) {
        uint256 daysPassed = (block.timestamp - lastDecayTimestamp) / 1 days;
        if (daysPassed == 0) return;

        uint256 decayPercent = decayRate * daysPassed;
        uint256 agentsCount = _allAgents.length();
        uint256 endIndex = startIndex + batchSize;
        if (endIndex > agentsCount) endIndex = agentsCount;
        uint256 processed = 0;

        for (uint256 i = startIndex; i < endIndex; i++) {
            address agent = _allAgents.at(i);
            uint256 oldScore = reputationScores[agent];
            uint256 decayAmount = (oldScore * decayPercent) / 100;

            if (decayAmount > 0 && oldScore > 0) {
                uint256 newScore = oldScore > decayAmount ? oldScore - decayAmount : 0;
                reputationScores[agent] = newScore;
                reputationHistory[agent].push(ReputationUpdate({
                    oldScore: oldScore,
                    newScore: newScore,
                    timestamp: block.timestamp,
                    reason: "Automatic decay",
                    updater: address(this)
                }));
                emit ReputationUpdated(agent, oldScore, newScore);
                processed++;
            }
        }

        if (endIndex >= agentsCount) {
            lastDecayTimestamp = block.timestamp;
        }
        emit ReputationDecayed(block.timestamp, processed);
    }

    function getReputation(address agent) external view returns (uint256) {
        return reputationScores[agent];
    }

    function getReputationHistory(address agent, uint256 startIndex, uint256 limit)
        external view returns (ReputationUpdate[] memory)
    {
        uint256 historyLength = reputationHistory[agent].length;
        uint256 end = startIndex + limit;
        if (end > historyLength) end = historyLength;
        uint256 resultLength = end - startIndex;
        ReputationUpdate[] memory result = new ReputationUpdate[](resultLength);
        for (uint256 i = 0; i < resultLength; i++) {
            result[i] = reputationHistory[agent][startIndex + i];
        }
        return result;
    }

    function getAgentCount() external view returns (uint256) {
        return _allAgents.length();
    }
}