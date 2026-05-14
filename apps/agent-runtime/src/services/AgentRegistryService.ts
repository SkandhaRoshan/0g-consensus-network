import { logger } from '../utils/logger'

export class AgentRegistryService {
  private reputations: Map<string, number> = new Map()
  private profiles: Map<string, any> = new Map()

  constructor() {
    logger.info('AgentRegistryService initialized')
  }

  async getAgentProfile(agentAddress: string): Promise<any> {
    if (this.profiles.has(agentAddress)) {
      return this.profiles.get(agentAddress)
    }
    
    // Default profile
    return {
      name: `Agent_${agentAddress.slice(0, 6)}`,
      reputation: 1000,
      specializations: ['general'],
      successRate: 0.7,
      consecutiveFailures: 0,
      preferredModel: 'zai-org/GLM-5-FP8'
    }
  }

  async getReputation(agentAddress: string): Promise<number> {
    if (this.reputations.has(agentAddress)) {
      return this.reputations.get(agentAddress) || 1000
    }
    return 1000
  }

  async isActive(agentAddress: string): Promise<boolean> {
    return true
  }

  async canVote(agentAddress: string): Promise<boolean> {
    const reputation = await this.getReputation(agentAddress)
    return reputation > 0
  }

  async updateReputation(agentAddress: string, delta: number, proposalId: string, reason: string): Promise<void> {
    const current = await this.getReputation(agentAddress)
    const newRep = Math.max(0, current + delta)
    this.reputations.set(agentAddress, newRep)
    logger.info(`Updated reputation for ${agentAddress}: ${current} -> ${newRep} (${reason})`)
  }

  async getPublicKey(agentAddress: string): Promise<string> {
    return '0x' + 'a'.repeat(64)
  }
}
