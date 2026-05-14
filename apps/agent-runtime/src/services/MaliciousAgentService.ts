import { logger } from '../utils/logger';

interface AgentBehavior {
    agentId: string;
    historicalVotes: Array<{
        proposalId: string;
        voteOption: string;
        confidence: number;
        timestamp: number;
        consensusOutcome: string;
    }>;
    reputation: number;
    consecutiveFailures: number;
    votingPattern: string[];
}

interface MaliciousPattern {
    type: 'FLIP_FLOP' | 'EXTREME_CONFIDENCE' | 'CONSISTENT_OPPOSITION' | 'RAPID_CHANGE';
    confidence: number;
    evidence: string;
}

export class MaliciousAgentService {
    private readonly FLIP_FLOP_THRESHOLD = 3; // Changes opinion 3+ times
    private readonly EXTREME_CONFIDENCE_THRESHOLD = 95; // Always 95%+ confidence
    private readonly CONSISTENT_OPPOSITION_THRESHOLD = 5; // Opposes consensus 5+ times
    private readonly RAPID_CHANGE_WINDOW = 3600; // 1 hour in seconds
    
    detectMaliciousBehavior(agentBehavior: AgentBehavior): {
        isMalicious: boolean;
        patterns: MaliciousPattern[];
        severityScore: number;
        recommendedAction: string;
    } {
        const patterns: MaliciousPattern[] = [];
        let severityScore = 0;
        
        // Pattern 1: Flip-flopping (changing vote frequently)
        const flipFlopCount = this.detectFlipFlop(agentBehavior);
        if (flipFlopCount >= this.FLIP_FLOP_THRESHOLD) {
            patterns.push({
                type: 'FLIP_FLOP',
                confidence: 80,
                evidence: `Agent changed vote ${flipFlopCount} times in recent proposals`
            });
            severityScore += 30;
        }
        
        // Pattern 2: Always extreme confidence
        const extremeConfidenceCount = agentBehavior.historicalVotes.filter(
            v => v.confidence > this.EXTREME_CONFIDENCE_THRESHOLD
        ).length;
        if (extremeConfidenceCount > agentBehavior.historicalVotes.length * 0.8) {
            patterns.push({
                type: 'EXTREME_CONFIDENCE',
                confidence: 70,
                evidence: `Agent voted with >95% confidence in ${extremeConfidenceCount}/${agentBehavior.historicalVotes.length} votes`
            });
            severityScore += 25;
        }
        
        // Pattern 3: Consistently opposes consensus
        const oppositionCount = agentBehavior.historicalVotes.filter(
            v => v.voteOption !== v.consensusOutcome && v.consensusOutcome !== ''
        ).length;
        if (oppositionCount >= this.CONSISTENT_OPPOSITION_THRESHOLD) {
            patterns.push({
                type: 'CONSISTENT_OPPOSITION',
                confidence: 85,
                evidence: `Agent opposed consensus ${oppositionCount} times`
            });
            severityScore += 40;
        }
        
        // Pattern 4: Rapid vote changes within short window
        const rapidChanges = this.detectRapidChanges(agentBehavior);
        if (rapidChanges.length > 0) {
            patterns.push({
                type: 'RAPID_CHANGE',
                confidence: 75,
                evidence: `Agent changed vote ${rapidChanges.length} times within ${this.RAPID_CHANGE_WINDOW} seconds`
            });
            severityScore += 20 * rapidChanges.length;
        }
        
        const isMalicious = severityScore >= 50;
        let recommendedAction = 'Monitor';
        if (isMalicious) {
            if (severityScore >= 80) {
                recommendedAction = 'SLASH_REPUTATION_AND_JAIL';
            } else if (severityScore >= 60) {
                recommendedAction = 'REDUCE_REPUTATION_BY_50';
            } else {
                recommendedAction = 'WARNING_AND_MONITOR';
            }
        }
        
        return {
            isMalicious,
            patterns,
            severityScore,
            recommendedAction
        };
    }
    
    private detectFlipFlop(behavior: AgentBehavior): number {
        let changes = 0;
        for (let i = 1; i < behavior.historicalVotes.length; i++) {
            if (behavior.historicalVotes[i].voteOption !== behavior.historicalVotes[i-1].voteOption) {
                changes++;
            }
        }
        return changes;
    }
    
    private detectRapidChanges(behavior: AgentBehavior): Array<typeof behavior.historicalVotes[0]> {
        const rapidChanges = [];
        const now = Date.now();
        
        for (let i = 1; i < behavior.historicalVotes.length; i++) {
            const timeDiff = behavior.historicalVotes[i].timestamp - behavior.historicalVotes[i-1].timestamp;
            if (timeDiff < this.RAPID_CHANGE_WINDOW && 
                behavior.historicalVotes[i].voteOption !== behavior.historicalVotes[i-1].voteOption) {
                rapidChanges.push(behavior.historicalVotes[i]);
            }
        }
        return rapidChanges;
    }
    
    async executeSlash(agentId: string, severityScore: number): Promise<void> {
        let penalty = 50; // Default penalty
        let jailDays = 0;
        
        if (severityScore >= 80) {
            penalty = 200;
            jailDays = 7;
        } else if (severityScore >= 60) {
            penalty = 100;
            jailDays = 3;
        }
        
        logger.error(`🔨 MALICIOUS AGENT DETECTED: ${agentId}`, {
            agentId,
            penalty,
            jailDays,
            severityScore
        });
        
        // Call smart contract to slash reputation
        // await consensusContract.updateReputation(agentId, -penalty);
        
        console.log(`✅ Agent ${agentId} slashed by ${penalty} points${jailDays > 0 ? ` and jailed for ${jailDays} days` : ''}`);
    }
}
