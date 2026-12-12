import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { BackendClient } from '../src/services/backendClient.js';
import { getRegisteredToolNames, registerTools } from '../src/tools/index.js';

test('getRegisteredToolNames includes dashboard, doctor, farmer, and animal tools', () => {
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
  ];

  for (const name of expected) {
    assert.ok(toolNames.includes(name), `Expected tool ${name} to be registered`);
  }
});

test('BackendClient CRUD methods call backend endpoints cleanly', async () => {
  const requests: Array<{ method?: string; url?: string }> = [];

  const server = http.createServer((req, res) => {
    requests.push({ method: req.method, url: req.url });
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
          },
        })
      );
      return;
    }

    if (req.url?.startsWith('/api/farmers')) {
      res.end(
        JSON.stringify({
          status: 'ok',
          count: 1,
          data: req.method === 'GET' ? [{ farmerId: '23456', village: 'Ramapuram' }] : { farmerId: '23456' },
        })
      );
      return;
    }

    res.end(
      JSON.stringify({
        status: 'ok',
        data: { id: '12345' },
      })
    );
  });

  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));

  try {
    const address = server.address();
    assert.ok(address && typeof address === 'object');
    const client = new BackendClient(`http://127.0.0.1:${address.port}/api`);

    const stats = await client.getDashboardStats();
    assert.equal(stats.registeredFarmers, 1);

    await client.createDoctor({ doctorName: 'Ravi Kumar', phoneNumber: '9876543210' });
    await client.updateDoctor('12345', { phoneNumber: '9999999999' });
    await client.deleteDoctor('12345');

    await client.createFarmer({ farmerName: 'Suresh', phoneNumber: '9876543210', village: 'Ramapuram' });
    const farmers = await client.listFarmers('Ramapuram');
    assert.equal(farmers.count, 1);
    await client.updateFarmer('23456', { village: 'Lakshmipuram' });
    await client.deleteFarmer('23456');

    await client.createAnimal({ farmerName: 'Suresh', mobileNumber: '9876543210' });
    await client.updateAnimal('34567', { mobileNumber: '9999999999' });
    await client.deleteAnimal('34567');

    assert.ok(requests.some((r) => r.method === 'GET' && r.url === '/api/farmers?village=Ramapuram'));
    assert.ok(requests.some((r) => r.method === 'POST' && r.url === '/api/doctors'));
    assert.ok(requests.some((r) => r.method === 'POST' && r.url === '/api/animals'));
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});

test('registerTools registers all modules onto McpServer', () => {
  const mcpServer = new McpServer({ name: 'test-mcp', version: '1.0.0' });
  const client = new BackendClient('http://127.0.0.1:59999/api');
  const modules = registerTools(mcpServer, client);

  assert.deepEqual(modules, ['dashboard', 'doctors', 'farmers', 'animals']);
});
