// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "@openzeppelin/contracts/access/AccessControl.sol";
import "@openzeppelin/contracts/security/ReentrancyGuard.sol";

contract AgentRegistry is AccessControl, ReentrancyGuard {
    bytes32 public constant CONSENSUS_ROLE = keccak256("CONSENSUS_ROLE");
    bytes32 public constant VERIFIER_ROLE = keccak256("VERIFIER_ROLE");

    struct Agent {
        address addr;
        string name;
        uint256 reputation;
        bool isActive;
        bool isVerified;
        uint256 registeredAt;
    }

    mapping(address => Agent) public agents;
    address[] public agentList;

    event AgentRegistered(address indexed agent, string name);
    event AgentVerified(address indexed agent);
    event ReputationUpdated(address indexed agent, uint256 oldRep, uint256 newRep);

    constructor() {
        _grantRole(DEFAULT_ADMIN_ROLE, msg.sender);
        _grantRole(CONSENSUS_ROLE, msg.sender);
        _grantRole(VERIFIER_ROLE, msg.sender);
    }

    modifier onlyConsensus() {
        require(hasRole(CONSENSUS_ROLE, msg.sender), "Only consensus contract");
        _;
    }

    modifier onlyVerifier() {
        require(hasRole(VERIFIER_ROLE, msg.sender), "Only verifier");
        _;
    }

    function register(string calldata name) external nonReentrant {
        require(agents[msg.sender].addr == address(0), "Already registered");
        agents[msg.sender] = Agent({
            addr: msg.sender,
            name: name,
            reputation: 1000,
            isActive: true,
            isVerified: false,
            registeredAt: block.timestamp
        });
        agentList.push(msg.sender);
        emit AgentRegistered(msg.sender, name);
    }

    function verifyAgent(address agent) external onlyVerifier {
        require(agents[agent].addr != address(0), "Agent not found");
        require(!agents[agent].isVerified, "Already verified");
        agents[agent].isVerified = true;
        emit AgentVerified(agent);
    }

    function updateReputation(address agent, int256 delta) external onlyConsensus {
        Agent storage a = agents[agent];
        require(a.addr != address(0), "Agent not found");
        uint256 oldRep = a.reputation;
        if (delta > 0) {
            a.reputation += uint256(delta);
        } else {
            uint256 dec = uint256(-delta);
            a.reputation = a.reputation > dec ? a.reputation - dec : 0;
        }
        if (a.reputation < 100) a.isActive = false;
        emit ReputationUpdated(agent, oldRep, a.reputation);
    }

    // view functions
    function isActive(address agent) external view returns (bool) {
        Agent memory a = agents[agent];
        return a.isActive && a.isVerified && a.reputation >= 100;
    }

    function canVote(address agent) external view returns (bool) {
        Agent memory a = agents[agent];
        return a.isActive && a.isVerified && a.reputation >= 100;
    }

    function getReputation(address agent) external view returns (uint256) {
        return agents[agent].reputation;
    }

    function getAllAgents() external view returns (address[] memory) {
        return agentList;
    }
}