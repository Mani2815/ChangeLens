import 'dotenv/config';
import { createApp } from './src/app.js';
import { parseEnv } from './src/config/env.js';
import { connectDatabase, disconnectDatabase } from './src/config/db.js';

async function startServer() {
  const config = parseEnv(process.env);
  const dbResult = await connectDatabase(config.MONGODB_URI);

  if (dbResult.connected) {
    console.log(`[Database] ${dbResult.message}`);
  } else {
    console.warn(`[Database] ${dbResult.message}`);
    if (config.NODE_ENV === 'production') {
      throw new Error('MongoDB connection is required in production.');
    }
  }

  const effectiveAccessKey = config.PUBLIC_DEMO_MODE ? '' : config.DEMO_ACCESS_KEY;
  const app = createApp({
    allowedOrigins: config.allowedOrigins,
    environment: config.NODE_ENV,
    demoAccessKey: effectiveAccessKey,
    publicDemoMode: config.PUBLIC_DEMO_MODE,
  });

  const server = app.listen(config.PORT, () => {
    console.log(
      `[Server] ChangeLens API listening on port ${config.PORT} (${config.NODE_ENV}, publicDemoMode=${config.PUBLIC_DEMO_MODE}, accessProtected=${Boolean(effectiveAccessKey)})`
    );
  });

  server.on('error', async (error) => {
    if (error?.code === 'EADDRINUSE') {
      console.error(
        `[StartupError] Port ${config.PORT} is already in use (EADDRINUSE). Stop the conflicting process or set a different PORT in server/.env.`
      );
    } else if (error?.code === 'EACCES') {
      console.error(
        `[StartupError] Insufficient permissions to bind port ${config.PORT} (EACCES).`
      );
    } else {
      console.error('[StartupError] HTTP server failed to start:', error?.message || error);
    }

    try {
      await disconnectDatabase();
    } catch (disconnectError) {
      console.error('[Server] Error closing database connection:', disconnectError.message);
    }

    process.exit(1);
  });

  let isShuttingDown = false;
  const shutdown = async (signal) => {
    if (isShuttingDown) {
      return;
    }
    isShuttingDown = true;

    console.log(`[Server] Received ${signal}. Shutting down gracefully...`);
    server.close(async () => {
      try {
        await disconnectDatabase();
        console.log('[Server] Shutdown complete.');
        process.exit(0);
      } catch (error) {
        console.error('[Server] Error during shutdown:', error.message);
        process.exit(1);
      }
    });
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

startServer().catch((error) => {
  console.error('[StartupError]', error.message);
  process.exit(1);
});
