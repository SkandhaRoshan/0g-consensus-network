// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

contract AgentRegistry {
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
    event ReputationUpdated(address indexed agent, uint256 newReputation);
    event AgentVerified(address indexed agent);
    
    function register(string calldata name) external {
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
    
    function verifyAgent(address agent) external {
        require(agents[agent].addr != address(0), "Agent not found");
        agents[agent].isVerified = true;
        emit AgentVerified(agent);
    }
    
    function isActive(address agent) external view returns (bool) {
        return agents[agent].isActive;
    }
    
    function canVote(address agent) external view returns (bool) {
        Agent memory a = agents[agent];
        return a.isActive && a.isVerified && a.reputation >= 100;
    }
    
    function getReputation(address agent) external view returns (uint256) {
        return agents[agent].reputation;
    }
    
    function updateReputation(address agent, int256 delta) external {
        Agent storage a = agents[agent];
        if (delta > 0) {
            a.reputation += uint256(delta);
        } else if (a.reputation > uint256(-delta)) {
            a.reputation -= uint256(-delta);
        } else {
            a.reputation = 0;
        }
        if (a.reputation < 100) a.isActive = false;
        emit ReputationUpdated(agent, a.reputation);
    }
    
    function updatePerformance(address agent, uint256 confidence) external {
        // Simple performance tracking
    }
    
    function getAllAgents() external view returns (address[] memory) {
        return agentList;
    }
}
