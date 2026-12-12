import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { BackendClient } from '../src/services/backendClient.js';
import { getRegisteredToolNames, registerTools } from '../src/tools/index.js';

test('getRegisteredToolNames includes get_dashboard_stats', () => {
  const toolNames = getRegisteredToolNames();
  assert.ok(toolNames.includes('get_dashboard_stats'));
});

test('BackendClient.getDashboardStats fetches four required metrics from backend API', async () => {
  const mockPayload = {
    status: 'ok',
    data: {
      registeredFarmers: 12,
      totalDoctors: 4,
      animalsTreated: 9,
      registeredVillages: 5,
    },
  };

  const server = http.createServer((req, res) => {
    if (req.url === '/api/dashboard/stats') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(mockPayload));
      return;
    }
    res.writeHead(404);
    res.end();
  });

  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));

  try {
    const address = server.address();
    assert.ok(address && typeof address === 'object');
    const client = new BackendClient(`http://127.0.0.1:${address.port}/api`);
    const stats = await client.getDashboardStats();

    assert.deepEqual(stats, mockPayload.data);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});

test('registerTools registers dashboard module onto McpServer', () => {
  const mcpServer = new McpServer({ name: 'test-mcp', version: '1.0.0' });
  const client = new BackendClient('http://127.0.0.1:59999/api');
  const modules = registerTools(mcpServer, client);

  assert.deepEqual(modules, ['dashboard']);
});
