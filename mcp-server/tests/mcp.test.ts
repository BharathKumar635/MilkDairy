import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { BackendClient } from '../src/services/backendClient.js';
import { getRegisteredToolNames, registerTools } from '../src/tools/index.js';

test('getRegisteredToolNames includes all dashboard, approval-submission, and existing tools', () => {
  const toolNames = getRegisteredToolNames();
  const expected = [
    'get_dashboard_stats',
    'create_doctor',
    'update_doctor',
    'delete_doctor',
    'create_farmer',
    'update_farmer',
    'delete_farmer',
    'list_farmers',
    'create_animal',
    'update_animal',
    'delete_animal',
    'create_medicine',
    'create_feed_product',
  ];

  for (const name of expected) {
    assert.ok(toolNames.includes(name), `Expected tool ${name} to be registered`);
  }
});

test('BackendClient submits pending updates to /api/updates and reads dashboard stats', async () => {
  const requests: Array<{ method?: string; url?: string; body?: string }> = [];

  const server = http.createServer((req, res) => {
    let rawBody = '';
    req.on('data', (chunk) => {
      rawBody += chunk;
    });
    req.on('end', () => {
      requests.push({ method: req.method, url: req.url, body: rawBody });
      res.writeHead(200, { 'Content-Type': 'application/json' });

      if (req.url === '/api/dashboard/stats') {
        res.end(
          JSON.stringify({
            status: 'ok',
            data: {
              registeredFarmers: 1,
              totalDoctors: 1,
              animalsTreated: 0,
              registeredVillages: 1,
              totalAnimals: 2,
            },
          })
        );
        return;
      }

      if (req.url === '/api/updates') {
        const parsed = JSON.parse(rawBody || '{}');
        res.end(
          JSON.stringify({
            status: 'ok',
            data: {
              updateId: 'UPD-1234',
              category: parsed.category,
              generatedId: '12345',
              payload: parsed.payload,
              status: 'pending',
              source: 'mcp',
            },
          })
        );
        return;
      }

      res.end(JSON.stringify({ status: 'ok', count: 0, data: [] }));
    });
  });

  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));

  try {
    const address = server.address();
    assert.ok(address && typeof address === 'object');
    const client = new BackendClient(`http://127.0.0.1:${address.port}/api`);

    const stats = await client.getDashboardStats();
    assert.equal(stats.totalAnimals, 2);

    const pendingDoc = await client.createPendingUpdate('doctor', {
      doctorName: 'Ravi Kumar',
      phoneNumber: '9876543210',
    });
    assert.equal(pendingDoc.data.status, 'pending');
    assert.equal(pendingDoc.data.category, 'doctor');

    const pendingMed = await client.createPendingUpdate('medicine', {
      medicineName: 'CalciVet',
      brandName: 'VetCare',
      expiryDate: '2027-12-31',
      cost: 150,
    });
    assert.equal(pendingMed.data.category, 'medicine');

    const pendingFeed = await client.createPendingUpdate('feed_product', {
      productName: 'DairyGold',
      productBrand: 'AgroFeed',
      numberOfCages: 5,
      price: 900,
    });
    assert.equal(pendingFeed.data.category, 'feed_product');

    assert.equal(
      requests.filter((r) => r.method === 'POST' && r.url === '/api/updates').length,
      3
    );
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});

test('registerTools registers all 6 modules onto McpServer', () => {
  const mcpServer = new McpServer({ name: 'test-mcp', version: '1.0.0' });
  const client = new BackendClient('http://127.0.0.1:59999/api');
  const modules = registerTools(mcpServer, client);

  assert.deepEqual(modules, [
    'dashboard',
    'doctors',
    'farmers',
    'animals',
    'medicines',
    'feed_products',
  ]);
});
