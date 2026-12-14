import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import healthRoutes from './routes/healthRoutes.js';
import authRoutes from './routes/authRoutes.js';
import projectRoutes from './routes/projectRoutes.js';
import releaseRoutes from './routes/releaseRoutes.js';
import dashboardRoutes from './routes/dashboardRoutes.js';
import { notFoundHandler, errorHandler } from './middleware/errorHandler.js';

export function createApp() {
  const app = express();

  if (process.env.TRUST_PROXY === 'true' || process.env.TRUST_PROXY === '1') {
    app.set('trust proxy', 1);
  }

  app.use(helmet());

  const allowedOrigin = process.env.CLIENT_ORIGIN;
  app.use(
    cors({
      origin(origin, callback) {
        if (!origin) {
          return callback(null, true);
        }
        if (allowedOrigin && origin === allowedOrigin) {
          return callback(null, true);
        }
        if (!allowedOrigin && process.env.NODE_ENV !== 'production') {
          return callback(null, true);
        }
        const corsError = new Error('Not allowed by CORS policy.');
        corsError.statusCode = 403;
        corsError.code = 'CORS_FORBIDDEN';
        return callback(corsError);
      },
      credentials: true,
    })
  );

  app.use(express.json({ limit: '200kb' }));
  app.use(cookieParser());

  app.use('/api/health', healthRoutes);
  app.use('/api/auth', authRoutes);
  app.use('/api/projects', projectRoutes);
  app.use('/api/releases', releaseRoutes);
  app.use('/api/dashboard', dashboardRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

const app = createApp();
export default app;
