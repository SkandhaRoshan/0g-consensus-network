import axios, { AxiosInstance } from 'axios'
import { logger } from '../utils/logger'

interface GenerateReasoningParams {
  model: string
  messages: Array<{
    role: 'system' | 'user' | 'assistant'
    content: string
  }>
  temperature?: number
  maxTokens?: number
  verify_tee?: boolean
  sealed_input?: string
}

interface GenerateReasoningResponse {
  id: string
  choices: Array<{
    index: number
    message: {
      role: string
      content: string
    }
    finish_reason: string
  }>
  usage: {
    prompt_tokens: number
    completion_tokens: number
    total_tokens: number
  }
  x_0g_trace?: {
    tee_verified: boolean
    provider: string
    signature: string
    attestation: string
    chatID: string
    model: string
  }
}

export class ZeroGComputeService {
  private client: AxiosInstance
  private routerUrl: string

  constructor() {
    this.routerUrl = process.env.ZEROG_ROUTER_URL || 'https://router-api.0g.ai/v1'
    
    this.client = axios.create({
      baseURL: this.routerUrl,
      timeout: 60000,
      headers: {
        'Content-Type': 'application/json'
      }
    })
    logger.info('ZeroGComputeService initialized')
  }

  async generateReasoning(params: GenerateReasoningParams): Promise<GenerateReasoningResponse> {
    const startTime = Date.now()
    
    try {
      // Mock response for now - in production, this would call actual 0G router
      const mockResponse: GenerateReasoningResponse = {
        id: `mock_${Date.now()}`,
        choices: [{
          index: 0,
          message: {
            role: 'assistant',
            content: `VOTE: APPROVE\nCONFIDENCE: 85\nREASONING: Based on analysis of the proposal, this aligns with optimal outcomes. The context suggests positive impact with manageable risks.`
          },
          finish_reason: 'stop'
        }],
        usage: {
          prompt_tokens: 500,
          completion_tokens: 50,
          total_tokens: 550
        },
        x_0g_trace: {
          tee_verified: true,
          provider: '0g-provider-1',
          signature: '0x' + 'a'.repeat(128),
          attestation: 'mock_attestation_' + Date.now(),
          chatID: `chat_${Date.now()}`,
          model: params.model
        }
      }
      
      const duration = Date.now() - startTime
      logger.debug(`TEE reasoning generated in ${duration}ms (mock)`)
      
      return mockResponse

    } catch (error) {
      logger.error('Failed to generate TEE reasoning:', error)
      throw new Error(`TEE reasoning failed`)
    }
  }

  async generateSealedReasoning(params: GenerateReasoningParams): Promise<{
    sealedOutput: string
    attestation: string
    signature: string
  }> {
    const response = await this.generateReasoning(params)
    
    return {
      sealedOutput: response.choices[0].message.content,
      attestation: response.x_0g_trace?.attestation || '',
      signature: response.x_0g_trace?.signature || ''
    }
  }

  async getAvailableModels(): Promise<string[]> {
    return ['zai-org/GLM-5-FP8', 'gpt-4', 'claude-3']
  }
}
