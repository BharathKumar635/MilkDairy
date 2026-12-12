import app from './app.js';
import env from './config/env.js';
import { connectDatabase } from './config/db.js';
import './models/index.js';

async function startServer() {
  await connectDatabase();

  const server = app.listen(env.port, '0.0.0.0', () => {
    console.log(`[Server] Milk Dairy backend running on http://0.0.0.0:${env.port}`);
  });

  const shutdown = (signal) => {
    console.log(`[Server] Received ${signal}. Closing HTTP server...`);
    server.close(() => {
      process.exit(0);
    });
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

startServer().catch((error) => {
  console.error('[Server] Fatal startup error:', error);
  process.exit(1);
});
