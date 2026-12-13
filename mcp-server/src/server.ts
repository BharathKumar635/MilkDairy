import { createMcpApp } from './app.js';
import { env } from './config/env.js';
import { backendClient } from './services/backendClient.js';

const app = createMcpApp(backendClient);

const httpServer = app.listen(env.port, '0.0.0.0', () => {
  console.log(`[MCP] Milk Dairy MCP server (stateless) listening on http://0.0.0.0:${env.port}`);
  console.log(`[MCP] Streamable HTTP endpoint: http://0.0.0.0:${env.port}/mcp`);
  console.log(`[MCP] Health check endpoint: http://0.0.0.0:${env.port}/health`);
});

const shutdown = (signal: string) => {
  console.log(`[MCP] Received ${signal}. Shutting down MCP server...`);
  httpServer.close(() => {
    process.exit(0);
  });
};

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
