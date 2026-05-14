// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "forge-std/Script.sol";
import "../src/agents/AgentRegistry.sol";
import "../src/agents/AgentINFT.sol";
import "../src/evidence/EvidenceVault.sol";
import "../src/evidence/ProofAnchor.sol";
import "../src/consensus/ConsensusProtocol.sol";

contract DeployTestnetScript is Script {
    function run() external {
        uint256 deployerKey = vm.envUint("PRIVATE_KEY");
        address flowContract = vm.envAddress("ZEROG_FLOW_CONTRACT");
        string memory indexerUrl = vm.envString("ZEROG_STORAGE_INDEXER");
        address consensusAddress = vm.envAddress("CONSENSUS_CONTRACT_ADDRESS");
        
        vm.startBroadcast(deployerKey);
        
        // Deploy AgentRegistry
        AgentRegistry registry = new AgentRegistry();
        console.log("AgentRegistry deployed to:", address(registry));
        
        // Deploy AgentINFT
        AgentINFT agentINFT = new AgentINFT();
        console.log("AgentINFT deployed to:", address(agentINFT));
        
        // Deploy EvidenceVault
        EvidenceVault vault = new EvidenceVault(flowContract, indexerUrl);
        console.log("EvidenceVault deployed to:", address(vault));
        
        // Deploy ProofAnchor
        ProofAnchor anchor = new ProofAnchor(consensusAddress, indexerUrl);
        console.log("ProofAnchor deployed to:", address(anchor));
        
        // Deploy ConsensusProtocol
        ConsensusProtocol consensus = new ConsensusProtocol(
            address(registry),
            address(agentINFT),
            address(vault),
            address(anchor)
        );
        console.log("ConsensusProtocol deployed to:", address(consensus));
        
        // Setup relationships
        registry.setConsensusContract(address(consensus));
        
        bytes32 minterRole = agentINFT.MINTER_ROLE();
        agentINFT.grantRole(minterRole, address(consensus));
        
        vm.stopBroadcast();
        
        // Save addresses to file
        string memory output = string(abi.encodePacked(
            "AGENT_REGISTRY_ADDRESS=", vm.toString(address(registry)), "\n",
            "AGENT_INFT_ADDRESS=", vm.toString(address(agentINFT)), "\n",
            "EVIDENCE_VAULT_ADDRESS=", vm.toString(address(vault)), "\n",
            "PROOF_ANCHOR_ADDRESS=", vm.toString(address(anchor)), "\n",
            "CONSENSUS_CONTRACT_ADDRESS=", vm.toString(address(consensus))
        ));
        
        vm.writeFile("deployed_addresses.env", output);
    }
}
