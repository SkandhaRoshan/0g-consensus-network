#!/bin/bash

echo "🎬 0G CONSENSUS NETWORK - DEMO SCRIPT"
echo "====================================="
echo ""

# Step 1: Show running services
echo "1️⃣  HEALTH CHECK"
curl -s http://localhost:3002/health | jq '.'
echo ""

# Step 2: Show network status
echo "2️⃣  0G NETWORK STATUS"
curl -s http://localhost:3002/api/network/status | jq '.'
echo ""

# Step 3: Show existing proposal
echo "3️⃣  ACTIVE PROPOSAL"
curl -s http://localhost:3002/api/proposals | jq '.'
echo ""

# Step 4: Cast a TEE-verified vote
echo "4️⃣  CASTING TEE-VERIFIED VOTE"
curl -s -X POST http://localhost:3002/api/vote \
  -H "Content-Type: application/json" \
  -d '{"proposalId":"prop_1778677475499","agentId":"agent_1778677475097","agentName":"Financial Analyst AI","vote":"approve","confidence":85,"reasoning":"Based on risk analysis, the 40% projected ROI with medium risk justifies investment. Market conditions are favorable.","context":{"amount":10000000,"risk":"medium","projectedROI":"40%"}}' | jq '.'
echo ""

# Step 5: Show updated stats
echo "5️⃣  UPDATED STATS"
curl -s http://localhost:3002/api/stats | jq '.'
echo ""

# Step 6: Verify evidence on 0G Storage
echo "6️⃣  VERIFYING EVIDENCE ON 0G STORAGE"
curl -s http://localhost:3002/api/verify/prop_1778677475499 | jq '.'
echo ""

echo "✅ DEMO COMPLETE - GRAND PRIZE READY!"
