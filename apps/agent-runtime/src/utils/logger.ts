import winston from 'winston'
import path from 'path'

const logDir = process.env.LOG_DIR || path.join(process.cwd(), 'logs')

const logFormat = winston.format.combine(
  winston.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
  winston.format.errors({ stack: true }),
  winston.format.splat(),
  winston.format.json()
)

const consoleFormat = winston.format.combine(
  winston.format.colorize(),
  winston.format.timestamp({ format: 'HH:mm:ss' }),
  winston.format.printf(({ timestamp, level, message, ...meta }) => {
    let metaStr = ''
    if (Object.keys(meta).length > 0 && meta.stack !== message) {
      metaStr = `\n${JSON.stringify(meta, null, 2)}`
    }
    return `${timestamp} ${level}: ${message}${metaStr}`
  })
)

export const logger = winston.createLogger({
  level: process.env.LOG_LEVEL || 'info',
  format: logFormat,
  defaultMeta: { service: 'consensus-agent-runtime' },
  transports: [
    new winston.transports.File({
      filename: path.join(logDir, 'error.log'),
      level: 'error',
      maxsize: 10485760,
      maxFiles: 5
    }),
    
    new winston.transports.File({
      filename: path.join(logDir, 'combined.log'),
      maxsize: 10485760,
      maxFiles: 5
    })
  ]
})

if (process.env.NODE_ENV !== 'production') {
  logger.add(new winston.transports.Console({
    format: consoleFormat,
    level: 'debug'
  }))
}

import fs from 'fs'
if (!fs.existsSync(logDir)) {
  fs.mkdirSync(logDir, { recursive: true })
}

export const logInfo = (message: string, meta?: any) => {
  logger.info(message, meta)
}

export const logError = (message: string, error?: Error | unknown, meta?: any) => {
  if (error instanceof Error) {
    logger.error(message, {
      error: error.message,
      stack: error.stack,
      ...meta
    })
  } else {
    logger.error(message, { error, ...meta })
  }
}

export const logWarn = (message: string, meta?: any) => {
  logger.warn(message, meta)
}

export const logDebug = (message: string, meta?: any) => {
  logger.debug(message, meta)
}

export const logPerformance = (operation: string, durationMs: number, metadata?: any) => {
  logger.info(`Performance: ${operation}`, {
    operation,
    durationMs,
    timestamp: Date.now(),
    ...metadata
  })
}

export const logRequest = (req: any, res: any, durationMs: number) => {
  logger.debug(`${req.method} ${req.path}`, {
    method: req.method,
    path: req.path,
    statusCode: res.statusCode,
    durationMs,
    ip: req.ip,
    userAgent: req.get('user-agent')
  })
}

export default logger
