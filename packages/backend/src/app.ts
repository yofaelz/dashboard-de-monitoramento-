import cookieParser from 'cookie-parser';
import cors from 'cors';
import express, {
  type ErrorRequestHandler,
  type Request,
  type Response,
} from 'express';
import { rateLimit } from 'express-rate-limit';
import helmet from 'helmet';
import { Prisma } from '@prisma/client';
import { ZodError } from 'zod';
import { config } from './config.js';
import { prisma } from './database.js';
import { UnsafeMonitorUrlError } from './security/monitor-url.js';
import authRouter from './routes/auth.js';
import eventsRouter from './routes/events.js';
import metricsRouter from './routes/metrics.js';
import servicesRouter from './routes/services.js';

const apiRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 2_000,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
});

export function createApp() {
  const app = express();

  app.disable('x-powered-by');
  app.use(helmet());
  app.use(
    cors({
      origin: config.FRONTEND_URL,
      credentials: true,
      methods: ['GET', 'POST', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type'],
    }),
  );
  app.use(express.json({ limit: '16kb' }));
  app.use(cookieParser());
  app.use('/api', apiRateLimit);

  app.use((request, response, next) => {
    const mutatingMethod = ['POST', 'PUT', 'PATCH', 'DELETE'].includes(
      request.method,
    );
    const requestOrigin = request.headers.origin;
    if (
      mutatingMethod &&
      requestOrigin &&
      requestOrigin !== config.FRONTEND_URL
    ) {
      response.status(403).json({ error: 'Request origin is not allowed.' });
      return;
    }
    next();
  });

  app.get(
    ['/health', '/api/health'],
    async (_request: Request, response: Response) => {
      try {
        await prisma.$queryRaw`SELECT 1`;
        response.json({ status: 'ok', database: 'connected' });
      } catch (error) {
        console.error('Health check could not reach the database:', error);
        response.status(503).json({ status: 'error', database: 'unavailable' });
      }
    },
  );

  app.use('/api/auth', authRouter);
  app.use('/api/services', servicesRouter);
  app.use('/api/metrics', metricsRouter);
  app.use('/api/events', eventsRouter);
  app.get('/', (_request, response) => {
    response.json({ service: 'PulseWatch API', status: 'online' });
  });

  app.use((_request, response) => {
    response.status(404).json({ error: 'Route not found.' });
  });

  const errorHandler: ErrorRequestHandler = (
    error,
    _request,
    response,
    next,
  ) => {
    if (response.headersSent) {
      next(error);
      return;
    }

    if (error instanceof ZodError) {
      response.status(400).json({
        error: 'Invalid request.',
        details: error.issues.map(({ path, message }) => ({
          field: path.join('.'),
          message,
        })),
      });
      return;
    }

    if (error instanceof UnsafeMonitorUrlError) {
      response.status(400).json({ error: error.message });
      return;
    }

    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === 'P2002'
    ) {
      response
        .status(409)
        .json({ error: 'A record with these values already exists.' });
      return;
    }

    if (error instanceof SyntaxError && 'body' in error) {
      response.status(400).json({ error: 'Invalid JSON body.' });
      return;
    }

    console.error('Unhandled API error:', error);
    response.status(500).json({ error: 'Internal server error.' });
  };
  app.use(errorHandler);

  return app;
}
