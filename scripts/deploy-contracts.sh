#!/bin/bash

set -e

echo "🚀 Deploying 0G Consensus Network Smart Contracts..."

# Load environment variables
source .env

# Check required environment variables
if [ -z "$PRIVATE_KEY" ]; then
    echo "❌ PRIVATE_KEY not set in .env"
    exit 1
fi

if [ -z "$ZEROG_RPC_URL" ]; then
    echo "❌ ZEROG_RPC_URL not set in .env"
    exit 1
fi

# Deploy contracts
echo "📝 Deploying to 0G Network..."

cd contracts

# Deploy AgentRegistry
echo "Deploying AgentRegistry..."
AGENT_REGISTRY=$(forge create src/agents/AgentRegistry.sol:AgentRegistry \
    --rpc-url $ZEROG_RPC_URL \
    --private-key $PRIVATE_KEY \
    --broadcast \
    | grep "Deployed to:" | awk '{print $3}')

echo "✅ AgentRegistry deployed to: $AGENT_REGISTRY"

# Deploy AgentINFT
echo "Deploying AgentINFT..."
AGENT_INFT=$(forge create src/agents/AgentINFT.sol:AgentINFT \
    --rpc-url $ZEROG_RPC_URL \
    --private-key $PRIVATE_KEY \
    --broadcast \
    | grep "Deployed to:" | awk '{print $3}')

echo "✅ AgentINFT deployed to: $AGENT_INFT"

# Deploy EvidenceVault
echo "Deploying EvidenceVault..."
EVIDENCE_VAULT=$(forge create src/evidence/EvidenceVault.sol:EvidenceVault \
    --rpc-url $ZEROG_RPC_URL \
    --private-key $PRIVATE_KEY \
    --constructor-args $ZEROG_FLOW_CONTRACT $ZEROG_STORAGE_INDEXER \
    --broadcast \
    | grep "Deployed to:" | awk '{print $3}')

echo "✅ EvidenceVault deployed to: $EVIDENCE_VAULT"

# Deploy ProofAnchor
echo "Deploying ProofAnchor..."
PROOF_ANCHOR=$(forge create src/evidence/ProofAnchor.sol:ProofAnchor \
    --rpc-url $ZEROG_RPC_URL \
    --private-key $PRIVATE_KEY \
    --constructor-args $CONSENSUS_CONTRACT_ADDRESS $ZEROG_STORAGE_INDEXER \
    --broadcast \
    | grep "Deployed to:" | awk '{print $3}')

echo "✅ ProofAnchor deployed to: $PROOF_ANCHOR"

# Deploy ConsensusProtocol
echo "Deploying ConsensusProtocol..."
CONSENSUS=$(forge create src/consensus/ConsensusProtocol.sol:ConsensusProtocol \
    --rpc-url $ZEROG_RPC_URL \
    --private-key $PRIVATE_KEY \
    --constructor-args $AGENT_REGISTRY $AGENT_INFT $EVIDENCE_VAULT $PROOF_ANCHOR \
    --broadcast \
    | grep "Deployed to:" | awk '{print $3}')

echo "✅ ConsensusProtocol deployed to: $CONSENSUS"

# Set up contract relationships
echo "🔗 Setting up contract relationships..."

# Set consensus contract in AgentRegistry
cast send $AGENT_REGISTRY "setConsensusContract(address)" $CONSENSUS \
    --rpc-url $ZEROG_RPC_URL \
    --private-key $PRIVATE_KEY

# Grant MINTER_ROLE in AgentINFT
MINTER_ROLE=$(cast call $AGENT_INFT "MINTER_ROLE()" --rpc-url $ZEROG_RPC_URL)
cast send $AGENT_INFT "grantRole(bytes32,address)" $MINTER_ROLE $CONSENSUS \
    --rpc-url $ZEROG_RPC_URL \
    --private-key $PRIVATE_KEY

# Output deployed addresses
echo ""
echo "🎉 Deployment Complete!"
echo "================================"
echo "AgentRegistry:    $AGENT_REGISTRY"
echo "AgentINFT:        $AGENT_INFT"
echo "EvidenceVault:    $EVIDENCE_VAULT"
echo "ProofAnchor:      $PROOF_ANCHOR"
echo "ConsensusProtocol: $CONSENSUS"
echo "================================"

# Save to .env
echo "" >> .env
echo "# Deployed Contract Addresses" >> .env
echo "AGENT_REGISTRY_ADDRESS=$AGENT_REGISTRY" >> .env
echo "AGENT_INFT_ADDRESS=$AGENT_INFT" >> .env
echo "EVIDENCE_VAULT_ADDRESS=$EVIDENCE_VAULT" >> .env
echo "PROOF_ANCHOR_ADDRESS=$PROOF_ANCHOR" >> .env
echo "CONSENSUS_CONTRACT_ADDRESS=$CONSENSUS" >> .env

echo "✅ Addresses saved to .env"
