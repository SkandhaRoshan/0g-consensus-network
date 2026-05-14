import { logger } from '../utils/logger';
import { DisagreementService } from '../services/DisagreementService';
import { MaliciousAgentService } from '../services/MaliciousAgentService';

const disagreementService = new DisagreementService();
const maliciousService = new MaliciousAgentService();

export class VoteProcessor {
    async processVote(voteData: any): Promise<any> {
        // Get all votes for this proposal
        const allVotes = await this.getProposalVotes(voteData.proposalId);
        
        // Calculate current consensus
        const currentConsensus = this.calculateCurrentConsensus(allVotes);
        
        // Detect disagreement
        const disagreement = disagreementService.analyzeDisagreement(allVotes, currentConsensus);
        
        if (disagreement.hasDisagreement) {
            logger.warn(`⚠️ Disagreement detected in proposal ${voteData.proposalId}`);
            disagreementService.generateDisagreementEvent(voteData.proposalId, disagreement.disagreeingAgents);
            
            // Trigger debate round if disagreement is severe
            if (disagreement.severityScore > 60) {
                await this.initiateDebateRound(voteData.proposalId, disagreement);
            }
        }
        
        // Check for malicious behavior
        const agentHistory = await this.getAgentHistory(voteData.agentId);
        const maliciousCheck = maliciousService.detectMaliciousBehavior(agentHistory);
        
        if (maliciousCheck.isMalicious) {
            logger.error(`🔴 MALICIOUS AGENT DETECTED: ${voteData.agentId}`);
            await maliciousService.executeSlash(voteData.agentId, maliciousCheck.severityScore);
        }
        
        // Calculate reputation change based on disagreement
        const penalty = disagreementService.calculateReputationPenalty(
            { 
                agentId: voteData.agentId,
                voteOption: voteData.option,
                confidence: voteData.confidence,
                agentReputation: voteData.reputation
            },
            currentConsensus
        );
        
        if (penalty > 0) {
            await this.updateAgentReputation(voteData.agentId, -penalty);
            logger.info(`📉 Agent ${voteData.agentId} penalized ${penalty} points for disagreement`);
        }
        
        return {
            processed: true,
            disagreementDetected: disagreement.hasDisagreement,
            maliciousDetected: maliciousCheck.isMalicious,
            reputationChange: -penalty,
            recommendedAction: disagreement.recommendation
        };
    }
    
    private async getProposalVotes(proposalId: string): Promise<any[]> {
        // Fetch from database
        return [];
    }
    
    private calculateCurrentConsensus(votes: any[]): any {
        let approve = 0, reject = 0, total = 0;
        for (const v of votes) {
            total += v.confidence;
            if (v.option === 'approve') approve += v.confidence;
            else if (v.option === 'reject') reject += v.confidence;
        }
        const outcome = approve > reject ? 'approve' : 'reject';
        const confidence = total > 0 ? (approve * 100) / total : 50;
        return { outcome, confidence, approvalRate: (approve * 100) / total };
    }
    
    private async initiateDebateRound(proposalId: string, disagreement: any): Promise<void> {
        logger.info(`🎭 Initiating debate round for proposal ${proposalId}`);
        // Trigger debate via smart contract or queue
    }
    
    private async getAgentHistory(agentId: string): Promise<any> {
        // Fetch agent history from database
        return {
            agentId,
            historicalVotes: [],
            reputation: 1000,
            consecutiveFailures: 0,
            votingPattern: []
        };
    }
    
    private async updateAgentReputation(agentId: string, delta: number): Promise<void> {
        // Call smart contract to update reputation
        logger.info(`Updating reputation for ${agentId}: ${delta > 0 ? '+' : ''}${delta}`);
    }
}
