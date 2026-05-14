import { Request, Response, NextFunction } from 'express'
import { logger } from '../utils/logger'

export class AppError extends Error {
  statusCode: number
  isOperational: boolean

  constructor(message: string, statusCode: number, isOperational = true) {
    super(message)
    this.statusCode = statusCode
    this.isOperational = isOperational
    Error.captureStackTrace(this, this.constructor)
  }
}

export const errorHandler = (
  err: Error | AppError,
  req: Request,
  res: Response,
  next: NextFunction
) => {
  const statusCode = (err as AppError).statusCode || 500
  const isOperational = (err as AppError).isOperational || false

  if (statusCode === 500) {
    logger.error('Unhandled error:', {
      error: err.message,
      stack: err.stack,
      path: req.path,
      method: req.method,
      ip: req.ip
    })
  } else {
    logger.warn('Operational error:', {
      error: err.message,
      path: req.path,
      statusCode
    })
  }

  const isProduction = process.env.NODE_ENV === 'production'
  
  res.status(statusCode).json({
    error: {
      message: isProduction && statusCode === 500 ? 'Internal server error' : err.message,
      code: statusCode,
      ...(isOperational && { operational: true })
    },
    timestamp: Date.now(),
    path: req.path
  })
}

export const notFoundHandler = (req: Request, res: Response) => {
  res.status(404).json({
    error: {
      message: `Cannot ${req.method} ${req.path}`,
      code: 404
    },
    timestamp: Date.now()
  })
}

export const requestLogger = (req: Request, res: Response, next: NextFunction) => {
  const start = Date.now()
  
  res.on('finish', () => {
    const duration = Date.now() - start
    logger.debug(`${req.method} ${req.path} ${res.statusCode} - ${duration}ms`)
  })
  
  next()
}

const rateLimitMap = new Map<string, { count: number; resetTime: number }>()

export const rateLimiter = (windowMs: number = 60000, maxRequests: number = 100) => {
  return (req: Request, res: Response, next: NextFunction) => {
    const ip = req.ip || req.socket.remoteAddress || 'unknown'
    const now = Date.now()
    
    const record = rateLimitMap.get(ip)
    
    if (record) {
      if (now > record.resetTime) {
        rateLimitMap.set(ip, {
          count: 1,
          resetTime: now + windowMs
        })
        next()
      } else if (record.count < maxRequests) {
        record.count++
        rateLimitMap.set(ip, record)
        next()
      } else {
        res.status(429).json({
          error: {
            message: 'Too many requests, please try again later',
            code: 429,
            retryAfter: Math.ceil((record.resetTime - now) / 1000)
          }
        })
      }
    } else {
      rateLimitMap.set(ip, {
        count: 1,
        resetTime: now + windowMs
      })
      next()
    }
  }
}

export const validateRequestBody = (schema: (body: any) => { valid: boolean; errors?: string[] }) => {
  return (req: Request, res: Response, next: NextFunction) => {
    const { valid, errors } = schema(req.body)
    
    if (!valid) {
      res.status(400).json({
        error: {
          message: 'Validation failed',
          code: 400,
          details: errors
        }
      })
      return
    }
    
    next()
  }
}

export const proposalValidationSchema = (body: any): { valid: boolean; errors?: string[] } => {
  const errors: string[] = []
  
  if (!body.title || body.title.length < 5) {
    errors.push('Title must be at least 5 characters')
  }
  
  if (!body.description || body.description.length < 20) {
    errors.push('Description must be at least 20 characters')
  }
  
  if (!body.agents || !Array.isArray(body.agents) || body.agents.length < 3) {
    errors.push('At least 3 agents are required')
  }
  
  if (body.threshold && (body.threshold < 0 || body.threshold > 100)) {
    errors.push('Threshold must be between 0 and 100')
  }
  
  return {
    valid: errors.length === 0,
    errors
  }
}

export const voteValidationSchema = (body: any): { valid: boolean; errors?: string[] } => {
  const errors: string[] = []
  
  if (!body.agentAddress) {
    errors.push('Agent address is required')
  }
  
  if (!body.option || !['approve', 'reject', 'uncertain'].includes(body.option)) {
    errors.push('Invalid vote option')
  }
  
  if (!body.confidence || body.confidence < 0 || body.confidence > 100) {
    errors.push('Confidence must be between 0 and 100')
  }
  
  return {
    valid: errors.length === 0,
    errors
  }
}

export const corsMiddleware = (req: Request, res: Response, next: NextFunction) => {
  const allowedOrigins = process.env.CORS_ORIGINS?.split(',') || ['http://localhost:3000', 'http://localhost:3001']
  const origin = req.headers.origin
  
  if (origin && allowedOrigins.includes(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin)
  }
  
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS')
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Requested-With')
  res.setHeader('Access-Control-Allow-Credentials', 'true')
  
  if (req.method === 'OPTIONS') {
    res.sendStatus(200)
    return
  }
  
  next()
}
