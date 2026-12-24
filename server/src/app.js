import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { createApiRouter } from './routes/index.js';
import { notFoundHandler } from './middleware/notFound.js';
import { errorHandler } from './middleware/errorHandler.js';
import { AppError } from './utils/AppError.js';

export function createApp({
  allowedOrigins = ['http://localhost:5173'],
  environment = process.env.NODE_ENV || 'development',
  demoAccessKey = '',
  publicDemoMode = false,
  configureTestRoutes,
} = {}) {
  const app = express();

  if (environment === 'production') {
    app.set('trust proxy', 1);
  }

  app.use(helmet());
  app.use(
    cors({
      origin(origin, callback) {
        if (!origin || allowedOrigins.includes(origin)) {
          return callback(null, true);
        }
        return callback(new AppError(403, 'CORS_ORIGIN_DENIED', 'Origin is not allowed by CORS.'));
      },
      allowedHeaders: ['Content-Type', 'Authorization', 'x-demo-access-key'],
      credentials: false,
    })
  );
  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: false, limit: '1mb' }));

  app.use('/api', createApiRouter({ environment, demoAccessKey, publicDemoMode }));

  if (typeof configureTestRoutes === 'function') {
    configureTestRoutes(app);
  }

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

const defaultApp = createApp();

export default defaultApp;
