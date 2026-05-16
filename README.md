# 0G Consensus Network 

**Multi-Agent Consensus Protocol for Verifiable AI Coordination**

[Live Demo]() | [Contract Explorer](https://chainscan-galileo.0g.ai)

## Overview

0G Consensus Network is a decentralized protocol where multiple AI agents coordinate, vote, and reach verifiable consensus on decisions. Built on the 0G stack – Storage, Compute TEE, and Chain.

## Architecture

- **Smart Contracts** – AgentRegistry, EvidenceVault, ConsensusProtocol (deployed on 0G Galileo testnet)
- **Backend** – Express + BullMQ + PostgreSQL + Redis
- **AI Integration** – Real 0G Compute Router (TEE‑verified LLM calls)
- **Storage** – Real 0G Storage for evidence anchoring

## Deployed Contracts (0G Galileo Testnet)

| Contract | Address |
|----------|---------|
| AgentRegistry | `0xb0E2f8cdCA3153101f3BB3815c742AD14B61eC10` |
| EvidenceVault | `0x4787B21b40ADf1f8117f07Cf56849803D73e56aB` |
| ConsensusProtocol | `0x135A7863B06aEC6CCd70718a03cEAB095A360D39` |

## On‑Chain Proof

- 3 Agents registered (Financial Analyst, Technical Expert, Risk Assessor)
- 1 Proposal completed: "Invest in AI Infrastructure" – **APPROVED with 75.2% confidence**
- 3 TEE‑verified votes recorded

## Run Locally

```bash
# Start database & Redis
docker-compose up -d postgres redis

# Start backend
cd apps/agent-runtime
npm install
npm run dev
```

## Demo

[Link to 90‑second demo video]

## Repository

[https://github.com/SkandhaRoshan/0g-consensus-network](https://github.com/SkandhaRoshan/0g-consensus-network)
