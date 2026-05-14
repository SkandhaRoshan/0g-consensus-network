// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "forge-std/Script.sol";
import "../src/agents/AgentRegistry.sol";
import "../src/agents/AgentINFT.sol";

contract RegisterAgentsScript is Script {
    function run() external {
        uint256 deployerKey = vm.envUint("PRIVATE_KEY");
        address registryAddr = vm.envAddress("AGENT_REGISTRY_ADDRESS");
        address inftAddr = vm.envAddress("AGENT_INFT_ADDRESS");
        
        vm.startBroadcast(deployerKey);
        
        AgentRegistry registry = AgentRegistry(registryAddr);
        AgentINFT agentINFT = AgentINFT(inftAddr);
        
        // Register Financial Agent
        bytes32 agentId1 = keccak256("financial_agent_v1");
        agentINFT.mintAgent(
            vm.addr(deployerKey),
            agentId1,
            bytes32(uint256(0x1001)),
            bytes32(uint256(0x2001)),
            "https://financial-agent.0g.ai",
            "https://metadata.0g.ai/financial",
            0xFF
        );
        
        // Register Technical Agent
        bytes32 agentId2 = keccak256("technical_agent_v1");
        agentINFT.mintAgent(
            vm.addr(deployerKey),
            agentId2,
            bytes32(uint256(0x1002)),
            bytes32(uint256(0x2002)),
            "https://technical-agent.0g.ai",
            "https://metadata.0g.ai/technical",
            0xFF
        );
        
        // Register Risk Agent
        bytes32 agentId3 = keccak256("risk_agent_v1");
        agentINFT.mintAgent(
            vm.addr(deployerKey),
            agentId3,
            bytes32(uint256(0x1003)),
            bytes32(uint256(0x2003)),
            "https://risk-agent.0g.ai",
            "https://metadata.0g.ai/risk",
            0xFF
        );
        
        console.log("Agents registered successfully!");
        
        vm.stopBroadcast();
    }
}
