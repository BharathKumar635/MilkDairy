import express, { type Express, type Request, type Response } from 'express';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import { backendClient, type BackendClient } from './services/backendClient.js';
import { getRegisteredToolNames, registerTools } from './tools/index.js';

export function createMcpServer(client: BackendClient = backendClient): {
  server: McpServer;
  registeredModules: string[];
} {
  const server = new McpServer({
    name: 'milk-dairy-mcp-server',
    version: '1.0.0',
  });

  const registeredModules = registerTools(server, client);
  return { server, registeredModules };
}

function sendMethodNotAllowed(_req: Request, res: Response) {
  res
    .status(405)
    .set('Allow', 'POST')
    .json({
      jsonrpc: '2.0',
      error: {
        code: -32000,
        message: 'Method not allowed.',
      },
      id: null,
    });
}

/**
 * Create the Express app serving stateless MCP Streamable HTTP (`POST /mcp`)
 * and health diagnostics (`GET /health`).
 */
export function createMcpApp(client: BackendClient = backendClient): Express {
  const app = express();
  app.use(express.json({ limit: '16mb' }));

  app.get('/health', async (_req: Request, res: Response) => {
    const backendStatus = await client.checkHealth();

    res.status(200).json({
      status: 'ok',
      service: 'milk-dairy-mcp-server',
      transport: 'streamable-http',
      sessionMode: 'stateless',
      backendApiUrl: client.baseUrl,
      backendReachable: backendStatus.reachable,
      backendHealth: backendStatus.data ?? null,
      registeredTools: getRegisteredToolNames(),
      timestamp: new Date().toISOString(),
    });
  });

  app.post('/mcp', async (req: Request, res: Response) => {
    const { server } = createMcpServer(client);
    const transport = new StreamableHTTPServerTransport({
      sessionIdGenerator: undefined,
    });

    let cleanedUp = false;
    const cleanup = () => {
      if (cleanedUp) return;
      cleanedUp = true;
      transport.close().catch(() => {});
      server.close().catch(() => {});
    };

    // Wait until the HTTP response actually closes before releasing the per-request server/transport.
    res.once('close', cleanup);

    try {
      await server.connect(transport);
      await transport.handleRequest(req, res, req.body);
    } catch (error) {
      console.error('[MCP] Error handling POST /mcp request:', error);
      cleanup();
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

  // In stateless Streamable HTTP mode, standalone SSE streams and session deletion are not applicable.
  app.get('/mcp', sendMethodNotAllowed);
  app.delete('/mcp', sendMethodNotAllowed);

  return app;
}
