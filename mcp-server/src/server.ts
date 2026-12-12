import { randomUUID } from 'node:crypto';
import express, { type Request, type Response } from 'express';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import { isInitializeRequest } from '@modelcontextprotocol/sdk/types.js';
import { env } from './config/env.js';
import { backendClient } from './services/backendClient.js';
import { getRegisteredToolNames, registerTools } from './tools/index.js';

const app = express();
app.use(express.json());

function createMcpServer(): { server: McpServer; registeredModules: string[] } {
  const server = new McpServer({
    name: 'milk-dairy-mcp-server',
    version: '1.0.0',
  });

  const registeredModules = registerTools(server, backendClient);
  return { server, registeredModules };
}

const transports = new Map<string, StreamableHTTPServerTransport>();

app.get('/health', async (_req: Request, res: Response) => {
  const backendStatus = await backendClient.checkHealth();

  res.status(200).json({
    status: 'ok',
    service: 'milk-dairy-mcp-server',
    transport: 'streamable-http',
    backendApiUrl: backendClient.baseUrl,
    backendReachable: backendStatus.reachable,
    backendHealth: backendStatus.data ?? null,
    registeredTools: getRegisteredToolNames(),
    activeSessions: transports.size,
    timestamp: new Date().toISOString(),
  });
});

app.post('/mcp', async (req: Request, res: Response) => {
  try {
    const sessionIdHeader = req.headers['mcp-session-id'];
    const sessionId = Array.isArray(sessionIdHeader) ? sessionIdHeader[0] : sessionIdHeader;

    let transport: StreamableHTTPServerTransport | undefined;

    if (sessionId && transports.has(sessionId)) {
      transport = transports.get(sessionId);
    } else if (!sessionId && isInitializeRequest(req.body)) {
      transport = new StreamableHTTPServerTransport({
        sessionIdGenerator: () => randomUUID(),
        onsessioninitialized: (newSessionId) => {
          if (transport) {
            transports.set(newSessionId, transport);
          }
        },
      });

      transport.onclose = () => {
        if (transport?.sessionId) {
          transports.delete(transport.sessionId);
        }
      };

      const { server } = createMcpServer();
      await server.connect(transport);
    } else {
      res.status(400).json({
        jsonrpc: '2.0',
        error: {
          code: -32000,
          message: 'Bad Request: No valid session ID provided',
        },
        id: null,
      });
      return;
    }

    if (transport) {
      await transport.handleRequest(req, res, req.body);
    }
  } catch (error) {
    console.error('[MCP] Error handling POST /mcp request:', error);
    if (!res.headersSent) {
      res.status(500).json({
        jsonrpc: '2.0',
        error: {
          code: -32603,
          message: 'Internal server error',
        },
        id: null,
      });
    }
  }
});

app.get('/mcp', async (req: Request, res: Response) => {
  const sessionIdHeader = req.headers['mcp-session-id'];
  const sessionId = Array.isArray(sessionIdHeader) ? sessionIdHeader[0] : sessionIdHeader;

  if (!sessionId || !transports.has(sessionId)) {
    res.status(400).send('Invalid or missing session ID');
    return;
  }

  const transport = transports.get(sessionId);
  if (transport) {
    await transport.handleRequest(req, res);
  }
});

app.delete('/mcp', async (req: Request, res: Response) => {
  const sessionIdHeader = req.headers['mcp-session-id'];
  const sessionId = Array.isArray(sessionIdHeader) ? sessionIdHeader[0] : sessionIdHeader;

  if (!sessionId || !transports.has(sessionId)) {
    res.status(400).send('Invalid or missing session ID');
    return;
  }

  const transport = transports.get(sessionId);
  if (transport) {
    await transport.handleRequest(req, res);
  }
});

const server = app.listen(env.port, '0.0.0.0', () => {
  console.log(`[MCP] Milk Dairy MCP server listening on http://0.0.0.0:${env.port}`);
  console.log(`[MCP] Streamable HTTP endpoint: http://0.0.0.0:${env.port}/mcp`);
  console.log(`[MCP] Health check endpoint: http://0.0.0.0:${env.port}/health`);
});

const shutdown = (signal: string) => {
  console.log(`[MCP] Received ${signal}. Shutting down MCP server...`);
  for (const transport of transports.values()) {
    transport.close().catch(() => {});
  }
  server.close(() => {
    process.exit(0);
  });
};

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
