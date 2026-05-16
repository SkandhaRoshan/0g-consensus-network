// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "forge-std/Script.sol";
import "../src/agents/AgentRegistry.sol";
import "../src/evidence/EvidenceVault.sol";
import "../src/consensus/ConsensusProtocol.sol";
import "../src/agents/AgentStaking.sol";
import "../src/agents/ReputationOracle.sol";
import "../src/consensus/DisputeResolver.sol";

contract DeployScript is Script {
    function run() external {
        uint256 deployerKey = vm.envUint("PRIVATE_KEY");
        vm.startBroadcast(deployerKey);

        AgentRegistry registry = new AgentRegistry();
        console.log("AgentRegistry deployed to:", address(registry));

        EvidenceVault vault = new EvidenceVault();
        console.log("EvidenceVault deployed to:", address(vault));

        ConsensusProtocol consensus = new ConsensusProtocol(address(registry), address(vault));
        console.log("ConsensusProtocol deployed to:", address(consensus));

        // Optional extras
        AgentStaking staking = new AgentStaking();
        console.log("AgentStaking deployed to:", address(staking));

        ReputationOracle reputationOracle = new ReputationOracle();
        console.log("ReputationOracle deployed to:", address(reputationOracle));

        DisputeResolver dispute = new DisputeResolver(address(consensus), address(registry), address(vault));
        console.log("DisputeResolver deployed to:", address(dispute));

        // Grant roles (minimal)
        bytes32 consensusRole = registry.CONSENSUS_ROLE();
        registry.grantRole(consensusRole, address(consensus));
        bytes32 slasherRole = staking.SLASHER_ROLE();
        staking.grantRole(slasherRole, address(consensus));

        vm.stopBroadcast();

        string memory output = string(abi.encodePacked(
            "AGENT_REGISTRY_ADDRESS=", vm.toString(address(registry)), "\n",
            "EVIDENCE_VAULT_ADDRESS=", vm.toString(address(vault)), "\n",
            "CONSENSUS_PROTOCOL_ADDRESS=", vm.toString(address(consensus)), "\n",
            "AGENT_STAKING_ADDRESS=", vm.toString(address(staking)), "\n",
            "REPUTATION_ORACLE_ADDRESS=", vm.toString(address(reputationOracle)), "\n",
            "DISPUTE_RESOLVER_ADDRESS=", vm.toString(address(dispute))
        ));
        vm.writeFile("deployed_addresses.env", output);
        console.log("Addresses saved to deployed_addresses.env");
    }
}
