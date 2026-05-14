// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "forge-std/Script.sol";
import "../src/agents/AgentRegistry.sol";
import "../src/agents/AgentINFT.sol";
import "../src/evidence/EvidenceVault.sol";
import "../src/evidence/ProofAnchor.sol";
import "../src/consensus/ConsensusProtocol.sol";

contract DeployGalileoScript is Script {
    function run() external {
        uint256 deployerKey = vm.envUint("PRIVATE_KEY");
        address flowContract = 0x62D4144dB0F0a6fBBaeb6296c785C71B3D57C526;
        string memory indexerUrl = "https://indexer-storage-testnet-turbo.0g.ai";
        address consensusAddress = 0x0000000000000000000000000000000000000000;
        
        vm.startBroadcast(deployerKey);
        
        AgentRegistry registry = new AgentRegistry();
        console.log("AgentRegistry:", address(registry));
        
        AgentINFT agentINFT = new AgentINFT();
        console.log("AgentINFT:", address(agentINFT));
        
        EvidenceVault vault = new EvidenceVault(flowContract, indexerUrl);
        console.log("EvidenceVault:", address(vault));
        
        ProofAnchor anchor = new ProofAnchor(consensusAddress, indexerUrl);
        console.log("ProofAnchor:", address(anchor));
        
        ConsensusProtocol consensus = new ConsensusProtocol(
            address(registry),
            address(agentINFT),
            address(vault),
            address(anchor)
        );
        console.log("ConsensusProtocol:", address(consensus));
        
        registry.setConsensusContract(address(consensus));
        
        bytes32 minterRole = agentINFT.MINTER_ROLE();
        agentINFT.grantRole(minterRole, address(consensus));
        
        vm.stopBroadcast();
    }
}
