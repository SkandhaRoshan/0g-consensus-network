// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "forge-std/Script.sol";
import "../src/agents/AgentRegistry.sol";
import "../src/evidence/EvidenceVault.sol";
import "../src/consensus/ConsensusProtocol.sol";

contract DeployScript is Script {
    function run() external {
        uint256 deployerKey = vm.envUint("PRIVATE_KEY");
        
        vm.startBroadcast(deployerKey);
        
        // Deploy AgentRegistry
        AgentRegistry registry = new AgentRegistry();
        console.log("AgentRegistry deployed to:", address(registry));
        
        // Deploy EvidenceVault
        EvidenceVault vault = new EvidenceVault();
        console.log("EvidenceVault deployed to:", address(vault));
        
        // Deploy ConsensusProtocol
        ConsensusProtocol consensus = new ConsensusProtocol(address(registry), address(vault));
        console.log("ConsensusProtocol deployed to:", address(consensus));
        
        vm.stopBroadcast();
    }
}
