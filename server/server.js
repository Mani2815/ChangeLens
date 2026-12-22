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

  const app = createApp({
    allowedOrigins: config.allowedOrigins,
    environment: config.NODE_ENV,
  });

  const server = app.listen(config.PORT, () => {
    console.log(
      `[Server] ChangeLens API listening on http://localhost:${config.PORT} (${config.NODE_ENV})`
    );
  });

  const shutdown = async (signal) => {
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
