#!/bin/bash

echo "🔍 Verifying 0G Consensus Network Deployment..."
echo "=============================================="

# Check contract deployments
echo -n "Consensus Protocol: "
cast call $CONSENSUS_CONTRACT_ADDRESS "getProposalCount()" --rpc-url $ZEROG_TESTNET_RPC > /dev/null 2>&1 && echo "✅" || echo "❌"

# Check backend service
echo -n "Agent Runtime: "
curl -s http://localhost:3002/health > /dev/null && echo "✅" || echo "❌"

# Check database
echo -n "PostgreSQL: "
docker exec consensus-postgres pg_isready -U consensus > /dev/null 2>&1 && echo "✅" || echo "❌"

# Check Redis
echo -n "Redis: "
redis-cli -h localhost -p 6379 ping > /dev/null 2>&1 && echo "✅" || echo "❌"

# Check 0G Storage
echo -n "0G Storage: "
curl -s $ZEROG_STORAGE_INDEXER/health > /dev/null && echo "✅" || echo "❌"

# Test end-to-end flow
echo "🧪 Running end-to-end test..."

# Create proposal
PROPOSAL_ID=$(curl -s -X POST http://localhost:3002/api/proposals \
    -H "Content-Type: application/json" \
    -d '{"title":"Deployment Test","description":"Testing","context":{},"agents":["'$AGENT1_ADDRESS'","'$AGENT2_ADDRESS'","'$AGENT3_ADDRESS'"],"consensusType":"MAJORITY","threshold":60,"duration":3600}' \
    | jq -r '.proposalId')

echo "Proposal ID: $PROPOSAL_ID"

# Wait for processing
sleep 10

# Check result
RESULT=$(curl -s http://localhost:3002/api/proposals/$PROPOSAL_ID | jq -r '.status')
echo "Final Status: $RESULT"

echo "=============================================="
echo "🎉 Deployment Verification Complete!"
