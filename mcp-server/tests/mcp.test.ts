import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { createMcpApp } from '../src/app.js';
import { BackendClient } from '../src/services/backendClient.js';
import { transferImageIfProvided } from '../src/services/imageTransfer.js';
import { getRegisteredToolNames, registerTools } from '../src/tools/index.js';

const TINY_PNG_BASE64 =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';

test('getRegisteredToolNames includes all dashboard, approval-submission, and existing tools', () => {
  const toolNames = getRegisteredToolNames();
  const expected = [
    'get_dashboard_stats',
    'create_milk_product',
    'list_milk_products',
    'update_milk_product',
    'create_farmer',
    'update_farmer',
    'delete_farmer',
    'list_farmers',
    'create_animal',
    'update_animal',
    'delete_animal',
    'create_medicine',
    'list_medicines',
    'update_medicine',
    'find_medicine_by_id',
    'find_medicine_by_name',
    'delete_medicine',
    'create_feed_product',
    'list_feed_products',
    'update_feed_product',
    'inspect_image_url',
    'create_product_with_image',
    'find_product_by_id',
    'find_product_by_name',
    'delete_product',
  ];

  for (const name of expected) {
    assert.ok(toolNames.includes(name), `Expected tool ${name} to be registered`);
  }
  assert.equal(toolNames.includes('create_doctor'), false);
});

test('transferImageIfProvided validates and uploads base64 image to backend /api/uploads', async () => {
  let uploadCalled = false;

  const server = http.createServer((req, res) => {
    if (req.method === 'POST' && req.url === '/api/uploads') {
      uploadCalled = true;
      res.writeHead(201, { 'Content-Type': 'application/json' });
      res.end(
        JSON.stringify({
          status: 'ok',
          data: {
            filename: 'uploaded.png',
            imageUrl: '/uploads/uploaded.png',
            storageProvider: 'local',
            storagePublicId: 'uploaded.png',
            mimetype: 'image/png',
            size: 68,
          },
        })
      );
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

    const result = await transferImageIfProvided(client, {
      imageDataUrl: `data:image/png;base64,${TINY_PNG_BASE64}`,
      imageFileName: 'medicine-label.png',
    });

    assert.equal(uploadCalled, true);
    assert.equal(result.imageTransferred, true);
    assert.equal(result.imageUrl, '/uploads/uploaded.png');
    assert.deepEqual(result.imageStorage, { provider: 'local', publicId: 'uploaded.png' });

    const noImage = await transferImageIfProvided(client, {});
    assert.equal(noImage.imageTransferred, false);
    assert.equal(noImage.imageUrl, '');

    await assert.rejects(
      () =>
        transferImageIfProvided(client, {
          imageBase64: Buffer.from('plain text not image').toString('base64'),
        }),
      /Unsupported image format/
    );

    await assert.rejects(
      () =>
        transferImageIfProvided(client, {
          imageBase64: 'not!valid!base64',
        }),
      /Provided image base64 content is malformed/
    );
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});

test('BackendClient submits partial medicine and product updates with uploaded image metadata', async () => {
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
              imageUrl: parsed.imageUrl || '',
              status: 'pending',
              source: 'mcp',
            },
          })
        );
        return;
      }

      if (req.url === '/api/medicines' && req.method === 'GET') {
        res.end(
          JSON.stringify({
            status: 'ok',
            count: 1,
            data: [{ medicineId: 'MED-1', medicineName: 'CalciVet', cost: 150 }],
          })
        );
        return;
      }

      if (req.url === '/api/medicines/MED-1' && req.method === 'PUT') {
        const parsed = JSON.parse(rawBody || '{}');
        res.end(
          JSON.stringify({
            status: 'ok',
            data: { medicineId: 'MED-1', ...parsed },
          })
        );
        return;
      }

      if (req.url === '/api/feed-products' && req.method === 'GET') {
        res.end(
          JSON.stringify({
            status: 'ok',
            count: 1,
            data: [{ productId: 'FSP-1', productName: 'DairyGold', numberOfKgs: 50 }],
          })
        );
        return;
      }

      if (req.url === '/api/feed-products/FSP-1' && req.method === 'PUT') {
        const parsed = JSON.parse(rawBody || '{}');
        res.end(
          JSON.stringify({
            status: 'ok',
            data: { productId: 'FSP-1', ...parsed },
          })
        );
        return;
      }

      if (req.url === '/api/milk-products' && req.method === 'GET') {
        res.end(
          JSON.stringify({
            status: 'ok',
            count: 1,
            data: [{ productId: 'MPD-1', productName: 'Fresh Milk 1L', price: 65 }],
          })
        );
        return;
      }

      if (req.url === '/api/milk-products/MPD-1' && req.method === 'PUT') {
        const parsed = JSON.parse(rawBody || '{}');
        res.end(
          JSON.stringify({
            status: 'ok',
            data: { productId: 'MPD-1', ...parsed },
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

    const pendingMed = await client.createPendingUpdate(
      'medicine',
      {
        medicineName: 'CalciVet',
        brandName: null,
        cost: 150,
        expiryDate: null,
        manufacturingDate: null,
      },
      {
        imageUrl: '/uploads/med.png',
        imageStorage: { provider: 'local', publicId: 'med.png' },
      }
    );
    assert.equal(pendingMed.data.category, 'medicine');
    assert.equal(pendingMed.data.imageUrl, '/uploads/med.png');

    const pendingFeed = await client.createPendingUpdate('feed_product', {
      productName: 'DairyGold',
      productBrand: null,
      numberOfKgs: 50,
      manufacturingDate: '2026-02-01',
      expiryDate: '2027-02-01',
      price: 900,
      weight: '50 kg',
      numberOfCages: null,
      productType: null,
    });
    assert.equal(pendingFeed.data.category, 'feed_product');

    const meds = await client.listMedicines();
    assert.equal(meds.count, 1);

    const updatedMed = await client.updateMedicine('MED-1', { brandName: 'VetCare' });
    assert.equal(updatedMed.data.brandName, 'VetCare');

    const products = await client.listFeedProducts();
    assert.equal(products.count, 1);

    const updatedProd = await client.updateFeedProduct('FSP-1', { numberOfKgs: 60 });
    assert.equal(updatedProd.data.numberOfKgs, 60);

    const pendingMilk = await client.createPendingUpdate('milk_product', {
      productName: 'Fresh Milk 1L',
      manufacturingDate: '2026-04-01',
      expiryDate: '2026-04-04',
      price: 65,
    });
    assert.equal(pendingMilk.data.category, 'milk_product');

    const milkProducts = await client.listMilkProducts();
    assert.equal(milkProducts.count, 1);

    const updatedMilk = await client.updateMilkProduct('MPD-1', { price: 70 });
    assert.equal(updatedMilk.data.price, 70);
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
    'milk_products',
    'farmers',
    'animals',
    'medicines',
    'feed_products',
    'product_management',
  ]);
});

async function postMcpJsonRpc(
  mcpUrl: string,
  payload: Record<string, unknown>,
  headers: Record<string, string> = {}
): Promise<{ status: number; sessionIdHeader: string | null; body: Record<string, any> | null }> {
  const response = await fetch(mcpUrl, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json, text/event-stream',
      Connection: 'close',
      ...headers,
    },
    body: JSON.stringify(payload),
  });

  const text = await response.text();
  const contentType = response.headers.get('content-type') || '';
  const sessionIdHeader = response.headers.get('mcp-session-id');

  if (!text) {
    return { status: response.status, sessionIdHeader, body: null };
  }

  if (contentType.includes('text/event-stream')) {
    const dataLine = text
      .split(/\r?\n/)
      .filter((line) => line.startsWith('data:'))
      .map((line) => line.slice(5).trim())
      .find((line) => line.length > 0);
    return {
      status: response.status,
      sessionIdHeader,
      body: dataLine ? JSON.parse(dataLine) : null,
    };
  }

  return {
    status: response.status,
    sessionIdHeader,
    body: JSON.parse(text),
  };
}

test('Stateless MCP server handles initialize, tools/list, consecutive tools/call, stale session IDs, restarts, and image uploads', async () => {
  const createdPayloads: Array<Record<string, unknown>> = [];
  let uploadedCount = 0;

  const backendServer = http.createServer((req, res) => {
    if (req.url === '/api/health') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ status: 'ok', service: 'backend', database: { status: 'connected', name: 'milkdiary' } }));
      return;
    }

    if (req.method === 'POST' && req.url === '/api/uploads') {
      const chunks: Buffer[] = [];
      req.on('data', (chunk) => chunks.push(chunk));
      req.on('end', () => {
        uploadedCount += 1;
        res.writeHead(201, { 'Content-Type': 'application/json' });
        res.end(
          JSON.stringify({
            status: 'ok',
            data: {
              filename: `img-${uploadedCount}.png`,
              imageUrl: `/uploads/img-${uploadedCount}.png`,
              storageProvider: 'local',
              storagePublicId: `img-${uploadedCount}.png`,
              mimetype: 'image/png',
              size: Buffer.concat(chunks).length,
            },
          })
        );
      });
      return;
    }

    if (req.method === 'POST' && req.url === '/api/updates') {
      let rawBody = '';
      req.on('data', (chunk) => {
        rawBody += chunk;
      });
      req.on('end', () => {
        const parsed = JSON.parse(rawBody || '{}');
        createdPayloads.push(parsed);
        res.writeHead(201, { 'Content-Type': 'application/json' });
        res.end(
          JSON.stringify({
            status: 'ok',
            data: {
              updateId: `UPD-${createdPayloads.length}`,
              category: parsed.category,
              generatedId: parsed.category === 'medicine' ? 'MED-1' : 'FSP-1',
              payload: parsed.payload,
              imageUrl: parsed.imageUrl || '',
              imageStorage: parsed.imageStorage,
              status: 'pending',
              source: 'mcp',
            },
          })
        );
      });
      return;
    }

    res.writeHead(404, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ status: 'error', message: 'Not found' }));
  });

  await new Promise<void>((resolve) => backendServer.listen(0, '127.0.0.1', () => resolve()));
  const backendAddress = backendServer.address();
  assert.ok(backendAddress && typeof backendAddress === 'object');

  const client = new BackendClient(`http://127.0.0.1:${backendAddress.port}/api`);
  let mcpHttpServer = createMcpApp(client).listen(0, '127.0.0.1');
  await new Promise<void>((resolve) => mcpHttpServer.once('listening', () => resolve()));

  try {
    const getMcpUrl = () => {
      const addr = mcpHttpServer.address();
      assert.ok(addr && typeof addr === 'object');
      return `http://127.0.0.1:${addr.port}/mcp`;
    };
    const getHealthUrl = () => {
      const addr = mcpHttpServer.address();
      assert.ok(addr && typeof addr === 'object');
      return `http://127.0.0.1:${addr.port}/health`;
    };

    // Verify /health reports stateless mode
    const healthRes = await fetch(getHealthUrl()).then((r) => r.json());
    assert.equal(healthRes.sessionMode, 'stateless');

    // Verify GET and DELETE return 405 Method Not Allowed in stateless mode
    const getRes = await fetch(getMcpUrl(), { method: 'GET', headers: { Connection: 'close' } });
    assert.equal(getRes.status, 405);
    const delRes = await fetch(getMcpUrl(), { method: 'DELETE', headers: { Connection: 'close' } });
    assert.equal(delRes.status, 405);

    // 1. Fresh initialization without session ID returns no mcp-session-id header
    const initRes = await postMcpJsonRpc(getMcpUrl(), {
      jsonrpc: '2.0',
      id: 1,
      method: 'initialize',
      params: {
        protocolVersion: '2025-03-26',
        capabilities: {},
        clientInfo: { name: 'stateless-test', version: '1.0.0' },
      },
    });
    assert.equal(initRes.status, 200);
    assert.equal(initRes.sessionIdHeader, null);
    assert.equal(initRes.body?.result?.serverInfo?.name, 'milk-dairy-mcp-server');

    // 2. tools/list WITHOUT session ID
    const listNoSession = await postMcpJsonRpc(getMcpUrl(), {
      jsonrpc: '2.0',
      id: 2,
      method: 'tools/list',
      params: {},
    });
    assert.equal(listNoSession.status, 200);
    assert.ok(Array.isArray(listNoSession.body?.result?.tools));
    assert.ok(listNoSession.body.result.tools.some((t: any) => t.name === 'create_medicine'));

    // 3. tools/list WITH a stale session ID from a vanished session
    const listStaleSession = await postMcpJsonRpc(
      getMcpUrl(),
      { jsonrpc: '2.0', id: 3, method: 'tools/list', params: {} },
      { 'mcp-session-id': 'stale-expired-session-0000' }
    );
    assert.equal(listStaleSession.status, 200);
    assert.ok(listStaleSession.body?.result?.tools?.length >= 17);

    // 4. Consecutive tools/call requests (Medicine + Product with actual PNG upload)
    const medCall = await postMcpJsonRpc(
      getMcpUrl(),
      {
        jsonrpc: '2.0',
        id: 4,
        method: 'tools/call',
        params: {
          name: 'create_medicine',
          arguments: {
            medicineName: 'StatelessVet',
            price: 199,
            imageDataUrl: `data:image/png;base64,${TINY_PNG_BASE64}`,
            imageFileName: 'stateless-med.png',
          },
        },
      },
      { 'mcp-session-id': 'stale-expired-session-0000' }
    );
    assert.equal(medCall.status, 200);
    assert.ok(!medCall.body?.result?.isError);
    const medText = JSON.parse(medCall.body?.result?.content?.[0]?.text || '{}');
    assert.equal(medText.imageTransferred, true);
    assert.equal(medText.data.imageUrl, '/uploads/img-1.png');

    const prodCall = await postMcpJsonRpc(getMcpUrl(), {
      jsonrpc: '2.0',
      id: 5,
      method: 'tools/call',
      params: {
        name: 'create_feed_product',
        arguments: {
          productName: 'StatelessFeed',
          numberOfKgs: 30,
          price: 850,
          imageBase64: TINY_PNG_BASE64,
          imageFileName: 'stateless-feed.png',
        },
      },
    });
    assert.equal(prodCall.status, 200);
    assert.ok(!prodCall.body?.result?.isError);
    const prodText = JSON.parse(prodCall.body?.result?.content?.[0]?.text || '{}');
    assert.equal(prodText.imageTransferred, true);
    assert.equal(prodText.data.imageUrl, '/uploads/img-2.png');

    // 5. Simulate MCP server restart (close & recreate Express server) and immediately send requests
    const prevAddr = mcpHttpServer.address();
    assert.ok(prevAddr && typeof prevAddr === 'object');
    const fixedPort = prevAddr.port;
    mcpHttpServer.closeAllConnections?.();
    await new Promise<void>((resolve) => mcpHttpServer.close(() => resolve()));

    mcpHttpServer = createMcpApp(client).listen(fixedPort, '127.0.0.1');
    await new Promise<void>((resolve) => mcpHttpServer.once('listening', () => resolve()));

    // Old client sends tools/call with old session header right after restart -> succeeds without re-init!
    const postRestartCall = await postMcpJsonRpc(
      getMcpUrl(),
      {
        jsonrpc: '2.0',
        id: 6,
        method: 'tools/call',
        params: {
          name: 'create_medicine',
          arguments: {
            medicineName: 'AfterRestartMed',
            price: 120,
          },
        },
      },
      { 'mcp-session-id': 'session-before-restart' }
    );
    assert.equal(postRestartCall.status, 200);
    assert.ok(!postRestartCall.body?.result?.isError);

    // Fresh reconnect initialize after restart also succeeds
    const reinitRes = await postMcpJsonRpc(getMcpUrl(), {
      jsonrpc: '2.0',
      id: 7,
      method: 'initialize',
      params: {
        protocolVersion: '2025-03-26',
        capabilities: {},
        clientInfo: { name: 'reconnected-client', version: '1.0.0' },
      },
    });
    assert.equal(reinitRes.status, 200);
    assert.equal(reinitRes.sessionIdHeader, null);
    assert.equal(createdPayloads.length, 3);
  } finally {
    await new Promise<void>((resolve) => mcpHttpServer.close(() => resolve()));
    await new Promise<void>((resolve) => backendServer.close(() => resolve()));
  }
});

test('Failed or timed-out image upload aborts MCP creation without creating partial medicine or product records', async () => {
  let updatesCalled = 0;

  const slowBackend = http.createServer((req, res) => {
    if (req.method === 'POST' && req.url === '/api/uploads') {
      // Intentionally delay response longer than uploadTimeoutMs to trigger AbortSignal.timeout()
      setTimeout(() => {
        if (!res.writableEnded) {
          res.writeHead(201, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ status: 'ok', data: { imageUrl: '/uploads/late.png' } }));
        }
      }, 400);
      return;
    }

    if (req.method === 'POST' && req.url === '/api/updates') {
      updatesCalled += 1;
      res.writeHead(201, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ status: 'ok', data: {} }));
      return;
    }

    res.writeHead(500, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ status: 'error', message: 'Backend failure' }));
  });

  await new Promise<void>((resolve) => slowBackend.listen(0, '127.0.0.1', () => resolve()));
  const addr = slowBackend.address();
  assert.ok(addr && typeof addr === 'object');

  const timeoutClient = new BackendClient(`http://127.0.0.1:${addr.port}/api`, {
    uploadTimeoutMs: 75,
  });
  const mcpServer = createMcpApp(timeoutClient).listen(0, '127.0.0.1');
  await new Promise<void>((resolve) => mcpServer.once('listening', () => resolve()));

  try {
    const mcpAddr = mcpServer.address();
    assert.ok(mcpAddr && typeof mcpAddr === 'object');
    const mcpUrl = `http://127.0.0.1:${mcpAddr.port}/mcp`;

    const timedOutMed = await postMcpJsonRpc(mcpUrl, {
      jsonrpc: '2.0',
      id: 1,
      method: 'tools/call',
      params: {
        name: 'create_medicine',
        arguments: {
          medicineName: 'ShouldNotExist',
          price: 100,
          imageBase64: TINY_PNG_BASE64,
        },
      },
    });
    assert.equal(timedOutMed.status, 200);
    assert.equal(timedOutMed.body?.result?.isError, true);
    assert.match(timedOutMed.body?.result?.content?.[0]?.text || '', /timed out/i);

    const invalidProd = await postMcpJsonRpc(mcpUrl, {
      jsonrpc: '2.0',
      id: 2,
      method: 'tools/call',
      params: {
        name: 'create_feed_product',
        arguments: {
          productName: 'ShouldNotExistProduct',
          imageBase64: Buffer.from('not-an-image').toString('base64'),
        },
      },
    });
    assert.equal(invalidProd.status, 200);
    assert.equal(invalidProd.body?.result?.isError, true);
    assert.match(invalidProd.body?.result?.content?.[0]?.text || '', /Unsupported image format/);

    // Confirm neither timed-out upload nor invalid upload sent a pending record to /api/updates
    assert.equal(updatesCalled, 0);
  } finally {
    await new Promise<void>((resolve) => mcpServer.close(() => resolve()));
    await new Promise<void>((resolve) => slowBackend.close(() => resolve()));
  }
});

test('MCP inspect_image_url, create_product_with_image, and safe delete tools handle URL images, idempotency, confirmation, and ambiguity', async () => {
  const productsStore = [
    {
      _id: '65a000000000000000000001',
      productCategory: 'milk_product',
      productId: 'MPD-11111',
      productName: 'A2 Ghee',
      productBrand: 'ABC',
      weight: '1 litre',
      price: 650,
      imageUrl: '/uploads/ghee.png',
      idempotencyKey: 'ghee-key-1',
    },
    {
      _id: '65a000000000000000000002',
      productCategory: 'milk_product',
      productId: 'MPD-22222',
      productName: 'Fresh Paneer',
      productBrand: 'FarmFresh',
      weight: '500 g',
      price: 220,
      imageUrl: '/uploads/paneer.png',
    },
    {
      _id: '65a000000000000000000003',
      productCategory: 'cow_product',
      productId: 'FSP-33333',
      productName: 'Fresh Paneer',
      productBrand: 'DairyCo',
      weight: '1 kg',
      price: 400,
      imageUrl: '/uploads/paneer2.png',
    },
  ];
  const medicinesStore = [
    {
      _id: '65b000000000000000000001',
      medicineId: 'MED-12345',
      medicineName: 'Paracetamol',
      brandName: 'VetCure',
      orderNumber: 'ORD-12345',
      cost: 50,
    },
  ];

  let deleteCalls = 0;

  const mockBackend = http.createServer((req, res) => {
    const reqUrl = new URL(req.url || '/', 'http://127.0.0.1');
    let body = '';
    req.on('data', (chunk) => {
      body += chunk;
    });
    req.on('end', () => {
      const json = body ? JSON.parse(body) : {};
      res.setHeader('Content-Type', 'application/json');

      if (req.method === 'POST' && reqUrl.pathname === '/api/uploads/from-url') {
        res.writeHead(201);
        res.end(
          JSON.stringify({
            status: 'ok',
            data: {
              filename: 'remote-ghee.png',
              imageUrl: '/uploads/remote-ghee.png',
              storageProvider: 'local',
              storagePublicId: 'remote-ghee.png',
              mimetype: 'image/png',
              size: 68,
              width: 1,
              height: 1,
              compressed: false,
              ...(json.returnPreviewBase64
                ? { previewBase64: TINY_PNG_BASE64, previewMimeType: 'image/png' }
                : {}),
            },
          })
        );
        return;
      }

      if (req.method === 'POST' && reqUrl.pathname === '/api/products') {
        const existing = json.idempotencyKey
          ? productsStore.find((p) => p.idempotencyKey === json.idempotencyKey)
          : undefined;
        if (existing) {
          res.writeHead(200);
          res.end(
            JSON.stringify({
              status: 'ok',
              idempotentReplay: true,
              verifiedPersisted: true,
              data: existing,
            })
          );
          return;
        }
        const created = {
          _id: `65a00000000000000000000${productsStore.length + 1}`,
          productCategory: json.productCategory || 'milk_product',
          productId: `MPD-${productsStore.length + 1}`,
          productName: json.productName || '',
          productBrand: json.productBrand || '',
          weight: json.weight || '',
          price: json.price ?? null,
          imageUrl: json.imageUrl || '',
          idempotencyKey: json.idempotencyKey,
        };
        productsStore.push(created);
        res.writeHead(201);
        res.end(
          JSON.stringify({
            status: 'ok',
            idempotentReplay: false,
            verifiedPersisted: true,
            data: created,
          })
        );
        return;
      }

      if (req.method === 'GET' && reqUrl.pathname.startsWith('/api/products/find-by-id/')) {
        const id = decodeURIComponent(reqUrl.pathname.split('/').pop() || '');
        const match = productsStore.find((p) => p.productId === id || p._id === id);
        if (!match) {
          res.writeHead(404);
          res.end(JSON.stringify({ status: 'error', message: `Product '${id}' not found` }));
          return;
        }
        res.writeHead(200);
        res.end(JSON.stringify({ status: 'ok', count: 1, data: match, matches: [match] }));
        return;
      }

      if (req.method === 'GET' && reqUrl.pathname === '/api/products/find-by-name') {
        const q = (reqUrl.searchParams.get('name') || '').trim().toLowerCase();
        const exactMatches = productsStore.filter((p) => p.productName.toLowerCase() === q);
        const partialMatches = productsStore.filter(
          (p) => p.productName.toLowerCase().includes(q) && p.productName.toLowerCase() !== q
        );
        res.writeHead(200);
        res.end(
          JSON.stringify({
            status: 'ok',
            query: q,
            exactCount: exactMatches.length,
            partialCount: partialMatches.length,
            exactMatches,
            partialMatches,
            matches: [...exactMatches, ...partialMatches],
          })
        );
        return;
      }

      if (req.method === 'DELETE' && reqUrl.pathname.startsWith('/api/products/')) {
        deleteCalls += 1;
        const id = decodeURIComponent(reqUrl.pathname.split('/').pop() || '');
        const idx = productsStore.findIndex((p) => p.productId === id || p._id === id);
        if (idx === -1 || json.confirm !== true) {
          res.writeHead(idx === -1 ? 404 : 400);
          res.end(JSON.stringify({ status: 'error', message: 'Cannot delete' }));
          return;
        }
        const [removed] = productsStore.splice(idx, 1);
        res.writeHead(200);
        res.end(JSON.stringify({ status: 'ok', deleted: true, verifiedDeleted: true, data: removed }));
        return;
      }

      if (req.method === 'GET' && reqUrl.pathname.startsWith('/api/medicines/find-by-id/')) {
        const id = decodeURIComponent(reqUrl.pathname.split('/').pop() || '');
        const match = medicinesStore.find((m) => m.medicineId === id || m._id === id);
        if (!match) {
          res.writeHead(404);
          res.end(JSON.stringify({ status: 'error', message: `Medicine '${id}' not found` }));
          return;
        }
        res.writeHead(200);
        res.end(JSON.stringify({ status: 'ok', data: match }));
        return;
      }

      if (req.method === 'DELETE' && reqUrl.pathname.startsWith('/api/medicines/')) {
        deleteCalls += 1;
        const id = decodeURIComponent(reqUrl.pathname.split('/').pop() || '');
        const idx = medicinesStore.findIndex((m) => m.medicineId === id || m._id === id);
        const [removed] = medicinesStore.splice(idx, 1);
        res.writeHead(200);
        res.end(JSON.stringify({ status: 'ok', deleted: true, verifiedDeleted: true, data: removed }));
        return;
      }

      res.writeHead(404);
      res.end(JSON.stringify({ status: 'error', message: 'Unhandled mock route' }));
    });
  });

  await new Promise<void>((resolve) => mockBackend.listen(0, '127.0.0.1', () => resolve()));
  const backendAddr = mockBackend.address();
  assert.ok(backendAddr && typeof backendAddr === 'object');

  const client = new BackendClient(`http://127.0.0.1:${backendAddr.port}/api`);
  const mcpServer = createMcpApp(client).listen(0, '127.0.0.1');
  await new Promise<void>((resolve) => mcpServer.once('listening', () => resolve()));

  try {
    const mcpAddr = mcpServer.address();
    assert.ok(mcpAddr && typeof mcpAddr === 'object');
    const mcpUrl = `http://127.0.0.1:${mcpAddr.port}/mcp`;

    // 1. inspect_image_url returns both MCP image block & storedImageRef
    const inspectRes = await postMcpJsonRpc(mcpUrl, {
      jsonrpc: '2.0',
      id: 1,
      method: 'tools/call',
      params: {
        name: 'inspect_image_url',
        arguments: { imageUrl: 'https://cdn.example.com/product.png' },
      },
    });
    assert.equal(inspectRes.status, 200);
    const contentBlocks = inspectRes.body?.result?.content || [];
    assert.ok(contentBlocks.some((c: any) => c.type === 'image' && c.mimeType === 'image/png'));
    const inspectText = JSON.parse(contentBlocks.find((c: any) => c.type === 'text').text);
    assert.equal(inspectText.storedImageRef.imageUrl, '/uploads/remote-ghee.png');

    // 2. create_product_with_image using external sourceImageUrl + idempotencyKey
    const createRes = await postMcpJsonRpc(mcpUrl, {
      jsonrpc: '2.0',
      id: 2,
      method: 'tools/call',
      params: {
        name: 'create_product_with_image',
        arguments: {
          productName: 'Cow Butter',
          productCategory: 'milk_product',
          price: 500,
          sourceImageUrl: 'https://cdn.example.com/butter.png',
          idempotencyKey: 'butter-idem-1',
        },
      },
    });
    assert.equal(createRes.status, 200);
    const createdData = JSON.parse(createRes.body?.result?.content?.[0]?.text || '{}');
    assert.equal(createdData.verifiedPersisted, true);
    assert.equal(createdData.imageTransferred, true);
    assert.equal(createdData.data.imageUrl, '/uploads/remote-ghee.png');

    // Retry with same idempotencyKey -> idempotentReplay
    const retryRes = await postMcpJsonRpc(mcpUrl, {
      jsonrpc: '2.0',
      id: 3,
      method: 'tools/call',
      params: {
        name: 'create_product_with_image',
        arguments: {
          productName: 'Cow Butter',
          productCategory: 'milk_product',
          price: 500,
          idempotencyKey: 'butter-idem-1',
        },
      },
    });
    const retryData = JSON.parse(retryRes.body?.result?.content?.[0]?.text || '{}');
    assert.equal(retryData.idempotentReplay, true);

    // 3. delete_product without confirmation -> refuses to delete
    const unconfirmedDel = await postMcpJsonRpc(mcpUrl, {
      jsonrpc: '2.0',
      id: 4,
      method: 'tools/call',
      params: {
        name: 'delete_product',
        arguments: { name: 'A2 Ghee', confirm: false },
      },
    });
    const unconfirmedPayload = JSON.parse(unconfirmedDel.body?.result?.content?.[0]?.text || '{}');
    assert.equal(unconfirmedPayload.deleted, false);
    assert.equal(unconfirmedPayload.confirmationRequired, true);

    // 4. delete_product with ambiguous multiple matches ("Fresh Paneer") -> requires selection
    const ambiguousDel = await postMcpJsonRpc(mcpUrl, {
      jsonrpc: '2.0',
      id: 5,
      method: 'tools/call',
      params: {
        name: 'delete_product',
        arguments: { name: 'Fresh Paneer', confirm: true },
      },
    });
    const ambiguousPayload = JSON.parse(ambiguousDel.body?.result?.content?.[0]?.text || '{}');
    assert.equal(ambiguousPayload.deleted, false);
    assert.equal(ambiguousPayload.requiresSelection, true);
    assert.equal(deleteCalls, 0);

    // 5. delete_product with partial name ("Ghee") -> does NOT delete partial match
    const partialDel = await postMcpJsonRpc(mcpUrl, {
      jsonrpc: '2.0',
      id: 6,
      method: 'tools/call',
      params: {
        name: 'delete_product',
        arguments: { name: 'Ghee', confirm: true },
      },
    });
    const partialPayload = JSON.parse(partialDel.body?.result?.content?.[0]?.text || '{}');
    assert.equal(partialPayload.deleted, false);
    assert.equal(partialPayload.exactMatchFound, false);
    assert.equal(deleteCalls, 0);

    // 6. Confirmed delete_product by exact ID + delete_medicine by ID
    const delProdOk = await postMcpJsonRpc(mcpUrl, {
      jsonrpc: '2.0',
      id: 7,
      method: 'tools/call',
      params: {
        name: 'delete_product',
        arguments: { id: 'MPD-11111', confirm: true },
      },
    });
    assert.equal(JSON.parse(delProdOk.body?.result?.content?.[0]?.text || '{}').verifiedDeleted, true);

    const delMedOk = await postMcpJsonRpc(mcpUrl, {
      jsonrpc: '2.0',
      id: 8,
      method: 'tools/call',
      params: {
        name: 'delete_medicine',
        arguments: { id: 'MED-12345', confirm: true },
      },
    });
    assert.equal(JSON.parse(delMedOk.body?.result?.content?.[0]?.text || '{}').verifiedDeleted, true);
    assert.equal(deleteCalls, 2);
  } finally {
    await new Promise<void>((resolve) => mcpServer.close(() => resolve()));
    await new Promise<void>((resolve) => mockBackend.close(() => resolve()));
  }
});
