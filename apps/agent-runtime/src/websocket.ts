import WebSocket from 'ws';
import { logger } from './utils/logger';

const wss = new WebSocket.Server({ port: 3003 });

interface LiveUpdate {
    type: 'vote' | 'consensus' | 'disagreement' | 'malicious';
    data: any;
    timestamp: number;
}

export class LiveUpdateServer {
    private clients: Set<WebSocket> = new Set();
    
    constructor() {
        wss.on('connection', (ws: WebSocket) => {
            this.clients.add(ws);
            logger.info(`Client connected. Total clients: ${this.clients.size}`);
            
            ws.on('close', () => {
                this.clients.delete(ws);
                logger.info(`Client disconnected. Total clients: ${this.clients.size}`);
            });
        });
    }
    
    broadcast(update: LiveUpdate) {
        const message = JSON.stringify(update);
        this.clients.forEach(client => {
            if (client.readyState === WebSocket.OPEN) {
                client.send(message);
            }
        });
    }
    
    sendVoteUpdate(proposalId: string, agentId: string, vote: string, confidence: number) {
        this.broadcast({
            type: 'vote',
            data: { proposalId, agentId, vote, confidence },
            timestamp: Date.now()
        });
    }
    
    sendConsensusUpdate(proposalId: string, outcome: string, confidence: number) {
        this.broadcast({
            type: 'consensus',
            data: { proposalId, outcome, confidence },
            timestamp: Date.now()
        });
    }
    
    sendDisagreementAlert(proposalId: string, disagreeingAgents: string[], severity: number) {
        this.broadcast({
            type: 'disagreement',
            data: { proposalId, disagreeingAgents, severity },
            timestamp: Date.now()
        });
    }
    
    sendMaliciousAlert(agentId: string, pattern: string, penalty: number) {
        this.broadcast({
            type: 'malicious',
            data: { agentId, pattern, penalty },
            timestamp: Date.now()
        });
    }
}

export const liveUpdates = new LiveUpdateServer();
