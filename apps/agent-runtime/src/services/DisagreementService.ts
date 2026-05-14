import { logger } from '../utils/logger';

interface VoteData {
    proposalId: string;
    agentId: string;
    voteOption: string;
    confidence: number;
    agentReputation: number;
}

interface ConsensusResult {
    outcome: string;
    confidence: number;
    approvalRate: number;
}

export class DisagreementService {
    private disagreementThreshold: number = 0.3; // 30% difference triggers alert
    
    analyzeDisagreement(votes: VoteData[], consensus: ConsensusResult): {
        hasDisagreement: boolean;
        disagreeingAgents: VoteData[];
        severityScore: number;
        recommendation: string;
    } {
        const disagreeingAgents = votes.filter(v => v.voteOption !== consensus.outcome);
        const disagreementRatio = disagreeingAgents.length / votes.length;
        const hasDisagreement = disagreementRatio > this.disagreementThreshold;
        
        // Calculate severity based on confidence of disagreeing agents
        let severityScore = 0;
        for (const agent of disagreeingAgents) {
            severityScore += agent.confidence * (agent.agentReputation / 1000);
        }
        severityScore = severityScore / (disagreeingAgents.length || 1);
        
        let recommendation = '';
        if (severityScore > 70) {
            recommendation = 'High confidence disagreement detected. Initiate debate round.';
        } else if (severityScore > 40) {
            recommendation = 'Moderate disagreement. Request additional evidence.';
        } else {
            recommendation = 'Low confidence disagreement. Allow voting to continue.';
        }
        
        return {
            hasDisagreement,
            disagreeingAgents,
            severityScore,
            recommendation
        };
    }
    
    calculateReputationPenalty(agent: VoteData, consensus: ConsensusResult): number {
        if (agent.voteOption === consensus.outcome) return 0;
        
        // Penalty based on how far the agent was from consensus
        const distance = Math.abs(agent.confidence - consensus.confidence);
        let penalty = 5; // Base penalty
        
        if (distance > 30) penalty += 10;
        if (distance > 50) penalty += 20;
        if (agent.agentReputation < 500) penalty += 5; // Low reputation agents get extra penalty
        
        return Math.min(penalty, 50); // Max 50 points penalty
    }
    
    generateDisagreementEvent(proposalId: string, disagreeingAgents: VoteData[]): void {
        logger.warn(`⚠️ DISAGREEMENT DETECTED in proposal ${proposalId}`, {
            proposalId,
            disagreeingCount: disagreeingAgents.length,
            agents: disagreeingAgents.map(a => ({ id: a.agentId, confidence: a.confidence }))
        });
    }
}
