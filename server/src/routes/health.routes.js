import { Router } from 'express';
import { getDatabaseStatus } from '../config/db.js';
import { sendSuccess } from '../utils/response.js';

export function createHealthRouter({ environment = 'development', accessProtected = false } = {}) {
  const router = Router();

  router.get('/', (_req, res) => {
    const database = getDatabaseStatus();
    const isDatabaseConnected = database === 'connected';
    const statusCode = environment === 'production' && !isDatabaseConnected ? 503 : 200;

    return sendSuccess(
      res,
      {
        application: 'ChangeLens',
        status: isDatabaseConnected ? 'healthy' : 'degraded',
        api: 'available',
        environment,
        database,
        accessProtected: Boolean(accessProtected),
        timestamp: new Date().toISOString(),
      },
      statusCode
    );
  });

  return router;
}
