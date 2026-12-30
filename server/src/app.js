import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import { env } from './config/env.js';
import { getDbStatus } from './config/db.js';
import { getAiServiceInfo } from './services/ai/index.js';
import { generalLimiter } from './middleware/rateLimit.js';
import { notFoundHandler, errorHandler } from './middleware/errorHandler.js';
import authRoutes from './routes/authRoutes.js';
import analysisRoutes from './routes/analysisRoutes.js';
import projectRoutes from './routes/projectRoutes.js';
import shareRoutes from './routes/shareRoutes.js';

export function createApp() {
  const app = express();

  // Security headers
  app.use(helmet());

  // Trust proxy for Render / reverse proxy rate limiting
  app.set('trust proxy', 1);

  // Strict CORS configuration
  app.use(
    cors({
      origin(origin, callback) {
        if (!origin) return callback(null, true); // allow curl / server-to-server
        const normalized = origin.replace(/\/+$/, '');
        if (env.clientUrls.includes('*') || env.clientUrls.includes(normalized)) {
          return callback(null, true);
        }
        return callback(new Error(`Origin ${origin} is not allowed by CORS policy.`));
      },
      credentials: true,
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization'],
    })
  );

  // Body parser with reasonable limit
  app.use(express.json({ limit: '1mb' }));

  if (env.nodeEnv !== 'test') {
    app.use(morgan(env.isProd ? 'combined' : 'dev'));
  }

  app.use('/api', generalLimiter);

  // Health endpoint
  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      service: 'ClearBrief API',
      team: 'Team Zoro',
      timestamp: new Date().toISOString(),
      database: getDbStatus(),
      ai: getAiServiceInfo(),
    });
  });

  // REST API routes
  app.use('/api/auth', authRoutes);
  app.use('/api/analyze', analysisRoutes);
  app.use('/api/projects', projectRoutes);
  app.use('/api/share', shareRoutes);

  // 404 & global error handler
  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
