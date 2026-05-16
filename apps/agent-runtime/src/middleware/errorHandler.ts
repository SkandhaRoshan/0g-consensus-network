import { Request, Response, NextFunction } from 'express';
import { ZodError } from 'zod';
import { logger } from '../utils/logger';

export class AppError extends Error {
    public readonly statusCode: number;
    public readonly isOperational: boolean;
    public readonly details?: any;
    constructor(message: string, statusCode: number, isOperational = true, details?: any) {
        super(message);
        this.statusCode = statusCode;
        this.isOperational = isOperational;
        this.details = details;
        Error.captureStackTrace(this, this.constructor);
    }
}

export const errorHandler = (err: Error | AppError | ZodError, req: Request, res: Response, _next: NextFunction) => {
    let statusCode = 500;
    let message = 'Internal server error';
    let isOperational = false;
    let details: any = undefined;

    if (err instanceof AppError) {
        statusCode = err.statusCode;
        message = err.message;
        isOperational = err.isOperational;
        details = err.details;
    } else if (err instanceof ZodError) {
        statusCode = 400;
        message = 'Validation failed';
        details = err.errors;
        isOperational = true;
    }

    logger.error(message, { statusCode, path: req.path, method: req.method, error: err.message, stack: err.stack });
    const isProduction = process.env.NODE_ENV === 'production';
    const payload: any = {
        error: { message: isProduction && statusCode === 500 ? 'Internal server error' : message, code: statusCode },
        timestamp: Date.now(),
        path: req.path,
    };
    if (details && !isProduction) payload.error.details = details;
    if (isOperational) payload.error.operational = true;
    res.status(statusCode).json(payload);
};

export const notFoundHandler = (req: Request, res: Response) => {
    res.status(404).json({ error: { message: `Cannot ${req.method} ${req.path}`, code: 404 }, timestamp: Date.now(), path: req.path });
};

export const requestLogger = (req: Request, res: Response, next: NextFunction) => {
    const start = Date.now();
    res.on('finish', () => {
        const duration = Date.now() - start;
        logger.debug(`${req.method} ${req.path} ${res.statusCode} - ${duration}ms`);
    });
    next();
};

export const corsMiddleware = (req: Request, res: Response, next: NextFunction) => {
    const allowedOrigins = process.env.CORS_ORIGINS?.split(',') || ['http://localhost:3000', 'http://localhost:3001'];
    const origin = req.headers.origin;
    if (origin && allowedOrigins.includes(origin)) res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Requested-With');
    res.setHeader('Access-Control-Allow-Credentials', 'true');
    if (req.method === 'OPTIONS') { res.sendStatus(204); return; }
    next();
};
