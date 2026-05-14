import { Request, Response, NextFunction } from 'express'
import client from 'prom-client'

const register = new client.Registry()

client.collectDefaultMetrics({ register })

export const httpRequestDurationMicroseconds = new client.Histogram({
  name: 'http_request_duration_ms',
  help: 'Duration of HTTP requests in ms',
  labelNames: ['method', 'route', 'status_code'],
  buckets: [1, 5, 10, 25, 50, 100, 250, 500, 1000, 2500, 5000]
})

export const httpRequestsTotal = new client.Counter({
  name: 'http_requests_total',
  help: 'Total number of HTTP requests',
  labelNames: ['method', 'route', 'status_code']
})

export const activeProposalsGauge = new client.Gauge({
  name: 'active_proposals',
  help: 'Number of active proposals'
})

export const queueSizeGauge = new client.Gauge({
  name: 'queue_size',
  help: 'Size of BullMQ queues',
  labelNames: ['queue']
})

export const teeVerificationCounter = new client.Counter({
  name: 'tee_verifications_total',
  help: 'Total number of TEE verifications',
  labelNames: ['result']
})

export const storageUploadCounter = new client.Counter({
  name: 'storage_uploads_total',
  help: 'Total number of 0G Storage uploads',
  labelNames: ['type']
})

register.registerMetric(httpRequestDurationMicroseconds)
register.registerMetric(httpRequestsTotal)
register.registerMetric(activeProposalsGauge)
register.registerMetric(queueSizeGauge)
register.registerMetric(teeVerificationCounter)
register.registerMetric(storageUploadCounter)

export const metricsMiddleware = (req: Request, res: Response, next: NextFunction) => {
  const start = Date.now()
  
  res.on('finish', () => {
    const duration = Date.now() - start
    const route = req.route?.path || req.path
    const method = req.method
    const statusCode = res.statusCode.toString()
    
    httpRequestDurationMicroseconds
      .labels(method, route, statusCode)
      .observe(duration)
    
    httpRequestsTotal
      .labels(method, route, statusCode)
      .inc()
  })
  
  next()
}

export const metricsHandler = async (req: Request, res: Response) => {
  res.set('Content-Type', register.contentType)
  res.send(await register.metrics())
}

export const updateQueueMetrics = async (queueName: string, size: number) => {
  queueSizeGauge.labels(queueName).set(size)
}

export const updateActiveProposals = async (count: number) => {
  activeProposalsGauge.set(count)
}

export const recordTEEVerification = (success: boolean) => {
  teeVerificationCounter.labels(success ? 'success' : 'failure').inc()
}

export const recordStorageUpload = (type: string) => {
  storageUploadCounter.labels(type).inc()
}

export { register }
