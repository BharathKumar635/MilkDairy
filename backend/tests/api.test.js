import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import mongoose from 'mongoose';
import app from '../src/app.js';
import {
  Farmer,
  Animal,
  Medicine,
  FeedAndSupplement,
  MilkProduct,
  TreatmentRecord,
  PendingUpdate,
} from '../src/models/index.js';
import { computeDashboardStats, getDashboardStats } from '../src/controllers/dashboardController.js';
import {
  listMedicines,
  findMedicineById,
  findMedicineByName,
  getMedicineById,
  updateMedicine,
  deleteMedicine,
} from '../src/controllers/medicineController.js';
import {
  listFeedProducts,
  getFeedProductById,
  updateFeedProduct,
} from '../src/controllers/feedProductController.js';
import {
  listMilkProducts,
  getMilkProductById,
  updateMilkProduct,
} from '../src/controllers/milkProductController.js';
import {
  createProduct,
  findProductById,
  findProductByName,
  deleteProduct,
} from '../src/controllers/productController.js';
import {
  createPendingUpdate,
  updatePendingUpdate,
  approvePendingUpdate,
  cancelPendingUpdate,
} from '../src/controllers/updateController.js';
import {
  detectImageMimeFromBuffer,
  persistUploadedImage,
  validateAndProcessImage,
} from '../src/services/imageStorageService.js';
import {
  fetchRemoteImageSecurely,
  isPublicIp,
  validateRemoteImageUrlSyntax,
} from '../src/services/remoteImageService.js';
import {
  generateFiveDigitId,
  generateUniqueFiveDigitId,
  generateUniqueOrderNumber,
} from '../src/utils/idGenerator.js';

function createMockRes() {
  return {
    statusCode: 200,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.body = payload;
      return this;
    },
  };
}

function mockConnectedDb(t) {
  Object.defineProperty(mongoose.connection, 'readyState', {
    get: () => 1,
    configurable: true,
  });
  t.after(() => {
    delete mongoose.connection.readyState;
  });
}

test('generateFiveDigitId returns 5-digit strings and generateUniqueOrderNumber formats ORD-XXXXX', async (t) => {
  const id = generateFiveDigitId();
  assert.match(id, /^\d{5}$/);

  t.mock.method(Medicine, 'exists', async () => null);
  const orderNum = await generateUniqueOrderNumber(Medicine);
  assert.match(orderNum, /^ORD-\d{5}$/);
});

test('generateUniqueFiveDigitId checks both permanent and pending collections', async (t) => {
  let permCalls = 0;
  let pendingCalls = 0;
  t.mock.method(Farmer, 'exists', async () => {
    permCalls += 1;
    return permCalls === 1 ? { _id: '1' } : null;
  });
  t.mock.method(PendingUpdate, 'exists', async () => {
    pendingCalls += 1;
    return pendingCalls === 1 ? { _id: 'p1' } : null;
  });

  const uniqueId = await generateUniqueFiveDigitId(Farmer, 'farmerId', PendingUpdate, 'farmer');
  assert.match(uniqueId, /^\d{5}$/);
  assert.equal(permCalls, 3);
  assert.equal(pendingCalls, 2);
});

test('computeDashboardStats returns 4 approved metrics without totalDoctors', async (t) => {
  const animalObjId1 = new mongoose.Types.ObjectId();

  t.mock.method(Farmer, 'distinct', async (field) => {
    if (field === 'farmerId') return ['10001', '10002', '10001'];
    if (field === 'village') return ['Ramapuram', 'ramapuram '];
    return [];
  });
  t.mock.method(TreatmentRecord, 'distinct', async () => [animalObjId1]);
  t.mock.method(Animal, 'distinct', async (field) => {
    if (field === 'village') return ['Lakshmipuram'];
    if (field === 'animalId') return ['20001', '20002', '20001'];
    return [];
  });

  const stats = await computeDashboardStats();

  assert.deepEqual(stats, {
    registeredFarmers: 2,
    animalsTreated: 1,
    registeredVillages: 2,
    totalAnimals: 2,
  });
});

test('createPendingUpdate accepts incomplete medicine (only name and price) without blocking', async (t) => {
  mockConnectedDb(t);
  let permanentCreateCalled = false;
  t.mock.method(Medicine, 'create', async () => {
    permanentCreateCalled = true;
    return {};
  });
  t.mock.method(PendingUpdate, 'create', async (doc) => ({
    updateId: 'UPD-MED-PARTIAL',
    ...doc,
  }));

  const res = createMockRes();
  await createPendingUpdate(
    {
      body: {
        category: 'medicine',
        payload: {
          medicineName: 'Oxytocin Vet',
          price: 120,
        },
        imageUrl: '/uploads/med-sample.png',
        imageStorage: { provider: 'local', publicId: 'med-sample.png' },
      },
    },
    res,
    (err) => {
      throw err;
    }
  );

  assert.equal(res.statusCode, 201);
  assert.equal(res.body.data.status, 'pending');
  assert.equal(res.body.data.category, 'medicine');
  assert.equal(res.body.data.payload.medicineName, 'Oxytocin Vet');
  assert.equal(res.body.data.payload.cost, 120);
  assert.equal(res.body.data.payload.brandName, '');
  assert.equal(res.body.data.payload.expiryDate, null);
  assert.equal(res.body.data.payload.manufacturingDate, null);
  assert.equal(res.body.data.imageUrl, '/uploads/med-sample.png');
  assert.equal(permanentCreateCalled, false);
});

test('createPendingUpdate accepts incomplete product without assigning fake Feed/Supplement classification', async (t) => {
  mockConnectedDb(t);
  let permanentCreateCalled = false;
  t.mock.method(FeedAndSupplement, 'create', async () => {
    permanentCreateCalled = true;
    return {};
  });
  t.mock.method(PendingUpdate, 'create', async (doc) => ({
    updateId: 'UPD-PRD-PARTIAL',
    ...doc,
  }));

  const res = createMockRes();
  await createPendingUpdate(
    {
      body: {
        category: 'feed_product',
        payload: {
          productName: 'Dairy Mineral Block',
          price: 450,
        },
      },
    },
    res,
    (err) => {
      throw err;
    }
  );

  assert.equal(res.statusCode, 201);
  assert.equal(res.body.data.category, 'feed_product');
  assert.equal(res.body.data.payload.productName, 'Dairy Mineral Block');
  assert.equal(res.body.data.payload.price, 450);
  assert.equal(res.body.data.payload.productBrand, '');
  assert.equal(res.body.data.payload.weight, '');
  assert.equal(res.body.data.payload.numberOfCages, null);
  assert.equal(res.body.data.payload.productType, '');
  assert.equal(permanentCreateCalled, false);
});

test('createPendingUpdate rejects raw base64 data URLs to prevent storing base64 in MongoDB', async (t) => {
  mockConnectedDb(t);
  let capturedError = null;
  await createPendingUpdate(
    {
      body: {
        category: 'medicine',
        payload: { medicineName: 'TestMed' },
        imageUrl: 'data:image/png;base64,iVBORw0KGgo=',
      },
    },
    createMockRes(),
    (err) => {
      capturedError = err;
    }
  );

  assert.ok(capturedError);
  assert.equal(capturedError.statusCode, 400);
});

test('owner can complete missing medicine fields and approve into Medicine collection with manufacturingDate', async (t) => {
  mockConnectedDb(t);
  const pendingDoc = {
    updateId: 'UPD-MED1',
    category: 'medicine',
    generatedId: 'MED-AAAABBBB',
    payload: {
      medicineName: 'CalciVet Gel',
      brandName: '',
      cost: 250,
      expiryDate: null,
      manufacturingDate: null,
    },
    imageUrl: '/uploads/calcivet.png',
    imageStorage: { provider: 'local', publicId: 'calcivet.png' },
    status: 'pending',
    async save() {
      return this;
    },
    toObject() {
      return {
        updateId: this.updateId,
        category: this.category,
        status: this.status,
        approvedEntityId: this.approvedEntityId,
      };
    },
  };

  t.mock.method(PendingUpdate, 'findOne', async () => pendingDoc);
  const draftRes = createMockRes();
  await updatePendingUpdate(
    {
      params: { updateId: 'UPD-MED1' },
      body: {
        payload: {
          brandName: 'VetCare',
          expiryDate: '2027-12-31',
          manufacturingDate: '2025-01-15',
        },
      },
    },
    draftRes,
    (err) => {
      throw err;
    }
  );
  assert.equal(draftRes.statusCode, 200);
  assert.equal(pendingDoc.payload.brandName, 'VetCare');

  pendingDoc.status = 'processing';
  t.mock.method(PendingUpdate, 'findOneAndUpdate', async () => pendingDoc);
  t.mock.method(Medicine, 'exists', async () => null);
  t.mock.method(Medicine, 'create', async (doc) => ({
    ...doc,
    toObject: () => doc,
  }));

  const approveRes = createMockRes();
  await approvePendingUpdate(
    {
      params: { updateId: 'UPD-MED1' },
      body: {},
    },
    approveRes,
    (err) => {
      throw err;
    }
  );

  assert.equal(approveRes.statusCode, 200);
  assert.equal(pendingDoc.status, 'approved');
  assert.match(approveRes.body.data.approvedRecord.orderNumber, /^ORD-\d{5}$/);
  assert.equal(approveRes.body.data.approvedRecord.brandName, 'VetCare');
  assert.ok(approveRes.body.data.approvedRecord.manufacturingDate instanceof Date);
  assert.equal(approveRes.body.data.approvedRecord.imageUrl, '/uploads/calcivet.png');
});

test('approvePendingUpdate rejects already-approved update with 409', async (t) => {
  mockConnectedDb(t);
  t.mock.method(PendingUpdate, 'findOneAndUpdate', async () => null);
  t.mock.method(PendingUpdate, 'findOne', () => ({
    lean: async () => ({ updateId: 'UPD-1', status: 'approved' }),
  }));

  let capturedError = null;
  await approvePendingUpdate(
    { params: { updateId: 'UPD-1' }, body: {} },
    createMockRes(),
    (err) => {
      capturedError = err;
    }
  );

  assert.ok(capturedError);
  assert.equal(capturedError.statusCode, 409);
});

test('approvePendingUpdate promotes pending feed_product with weight and preserves empty productType', async (t) => {
  mockConnectedDb(t);
  const pendingDoc = {
    updateId: 'UPD-FEED1',
    category: 'feed_product',
    generatedId: 'FSP-11112222',
    payload: {
      productName: 'DairyGold Pellets',
      productBrand: 'AgroFeed',
      numberOfCages: 10,
      price: 1200,
      weight: '50 kg',
      productType: '',
    },
    imageUrl: '/uploads/feed.png',
    status: 'processing',
    async save() {
      return this;
    },
    toObject() {
      return {
        updateId: this.updateId,
        category: this.category,
        status: this.status,
        approvedEntityId: this.approvedEntityId,
      };
    },
  };

  t.mock.method(PendingUpdate, 'findOneAndUpdate', async () => pendingDoc);
  t.mock.method(FeedAndSupplement, 'create', async (doc) => ({
    ...doc,
    toObject: () => doc,
  }));

  const res = createMockRes();
  await approvePendingUpdate(
    {
      params: { updateId: 'UPD-FEED1' },
      body: { payload: { numberOfCages: 15 } },
    },
    res,
    (err) => {
      throw err;
    }
  );

  assert.equal(res.statusCode, 200);
  assert.equal(pendingDoc.status, 'approved');
  assert.equal(res.body.data.approvedRecord.numberOfCages, 15);
  assert.equal(res.body.data.approvedRecord.weight, '50 kg');
  assert.equal(res.body.data.approvedRecord.productType, '');
  assert.equal(res.body.data.approvedRecord.imageUrl, '/uploads/feed.png');
});

test('detectImageMimeFromBuffer and persistUploadedImage validate file signatures and limits', async () => {
  const pngHeader = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  assert.equal(detectImageMimeFromBuffer(pngHeader), 'image/png');

  await assert.rejects(
    () =>
      persistUploadedImage({
        buffer: Buffer.from('not-an-image'),
        mimetype: 'text/plain',
        originalname: 'bad.txt',
      }),
    /Only JPEG, PNG, WebP, or GIF images are allowed/
  );
});

test('listMedicines supports search query across name, brand, and orderNumber', async (t) => {
  mockConnectedDb(t);
  let capturedQuery = null;
  t.mock.method(Medicine, 'find', (query) => {
    capturedQuery = query;
    return {
      sort: () => ({
        lean: async () => [{ medicineName: 'CalciVet', orderNumber: 'ORD-12345' }],
      }),
    };
  });

  const res = createMockRes();
  await listMedicines({ query: { search: 'ORD-12345' } }, res, (err) => {
    throw err;
  });

  assert.equal(res.statusCode, 200);
  assert.equal(res.body.count, 1);
  assert.equal(capturedQuery.$or.length, 3);
});

test('cancelPendingUpdate marks pending update cancelled and disconnected DB returns 503', async (t) => {
  for (const handler of [getDashboardStats, listMilkProducts, listFeedProducts]) {
    let errCaptured = null;
    await handler({}, createMockRes(), (err) => {
      errCaptured = err;
    });
    assert.equal(errCaptured.statusCode, 503);
  }

  mockConnectedDb(t);
  t.mock.method(PendingUpdate, 'findOneAndUpdate', () => ({
    lean: async () => ({ updateId: 'UPD-X', status: 'cancelled' }),
  }));
  const res = createMockRes();
  await cancelPendingUpdate({ params: { updateId: 'UPD-X' } }, res, (err) => {
    throw err;
  });
  assert.equal(res.statusCode, 200);
  assert.equal(res.body.data.status, 'cancelled');
});

test('approvePendingUpdate promotes feed_product with numberOfKgs, manufacturingDate, and expiryDate', async (t) => {
  mockConnectedDb(t);
  const pendingDoc = {
    updateId: 'UPD-FEED2',
    category: 'feed_product',
    generatedId: 'FSP-22223333',
    payload: {
      productName: 'CattleMix Pro',
      productBrand: null,
      numberOfKgs: 25,
      numberOfCages: null,
      price: 1450,
      weight: '25 kg',
      manufacturingDate: '2026-01-10',
      expiryDate: '2027-01-10',
      productType: '',
    },
    imageUrl: '/uploads/cattlemix.png',
    status: 'processing',
    async save() {
      return this;
    },
    toObject() {
      return {
        updateId: this.updateId,
        category: this.category,
        status: this.status,
        approvedEntityId: this.approvedEntityId,
      };
    },
  };

  t.mock.method(PendingUpdate, 'findOneAndUpdate', async () => pendingDoc);
  t.mock.method(FeedAndSupplement, 'create', async (doc) => ({
    ...doc,
    toObject: () => doc,
  }));

  const res = createMockRes();
  await approvePendingUpdate(
    { params: { updateId: 'UPD-FEED2' }, body: {} },
    res,
    (err) => {
      throw err;
    }
  );

  assert.equal(res.statusCode, 200);
  assert.equal(res.body.data.approvedRecord.numberOfKgs, 25);
  assert.ok(res.body.data.approvedRecord.manufacturingDate instanceof Date);
  assert.ok(res.body.data.approvedRecord.expiryDate instanceof Date);
  assert.equal(res.body.data.approvedRecord.productType, '');
});

test('updateMedicine updates approved medicine fields and rejects invalid cost or data URLs', async (t) => {
  mockConnectedDb(t);

  t.mock.method(Medicine, 'findOneAndUpdate', (filter, update) => ({
    lean: async () => ({
      medicineId: filter.medicineId,
      medicineName: 'VetGrow',
      ...update.$set,
    }),
  }));

  const res = createMockRes();
  await updateMedicine(
    {
      params: { medicineId: 'MED-10001' },
      body: {
        brandName: 'VetCare',
        manufacturingDate: '2026-02-01',
        expiryDate: '2028-02-01',
        price: 150,
        imageUrl: '/uploads/vetgrow.png',
      },
    },
    res,
    (err) => {
      throw err;
    }
  );

  assert.equal(res.statusCode, 200);
  assert.equal(res.body.data.brandName, 'VetCare');
  assert.equal(res.body.data.cost, 150);
  assert.ok(res.body.data.manufacturingDate instanceof Date);
  assert.ok(res.body.data.expiryDate instanceof Date);
  assert.equal(res.body.data.imageUrl, '/uploads/vetgrow.png');

  let invalidErr = null;
  await updateMedicine(
    { params: { medicineId: 'MED-10001' }, body: { imageUrl: 'data:image/png;base64,AAA' } },
    createMockRes(),
    (err) => {
      invalidErr = err;
    }
  );
  assert.equal(invalidErr.statusCode, 400);

  let getErr = null;
  t.mock.method(Medicine, 'findOne', () => ({ lean: async () => null }));
  await getMedicineById({ params: { medicineId: 'MED-MISSING' } }, createMockRes(), (err) => {
    getErr = err;
  });
  assert.equal(getErr.statusCode, 404);
});

test('listFeedProducts supports search and updateFeedProduct updates numberOfKgs and dates', async (t) => {
  mockConnectedDb(t);
  let capturedQuery = null;
  t.mock.method(FeedAndSupplement, 'find', (query) => {
    capturedQuery = query;
    return {
      sort: () => ({
        lean: async () => [{ productId: 'FSP-1', productName: 'DairyRich' }],
      }),
    };
  });

  const listRes = createMockRes();
  await listFeedProducts({ query: { search: 'DairyRich' } }, listRes, (err) => {
    throw err;
  });
  assert.equal(listRes.statusCode, 200);
  assert.equal(capturedQuery.$or.length, 3);

  t.mock.method(FeedAndSupplement, 'findOneAndUpdate', (filter, update) => ({
    lean: async () => ({
      productId: filter.productId,
      productName: 'DairyRich',
      price: 900,
      ...update.$set,
    }),
  }));

  const updRes = createMockRes();
  await updateFeedProduct(
    {
      params: { productId: 'FSP-1' },
      body: {
        numberOfKgs: 40,
        weight: '40 kg',
        manufacturingDate: '2026-03-01',
        expiryDate: '2027-03-01',
      },
    },
    updRes,
    (err) => {
      throw err;
    }
  );
  assert.equal(updRes.statusCode, 200);
  assert.equal(updRes.body.data.numberOfKgs, 40);
  assert.equal(updRes.body.data.weight, '40 kg');
  assert.ok(updRes.body.data.manufacturingDate instanceof Date);
  assert.ok(updRes.body.data.expiryDate instanceof Date);

  let badKgsErr = null;
  await updateFeedProduct(
    { params: { productId: 'FSP-1' }, body: { numberOfKgs: -5 } },
    createMockRes(),
    (err) => {
      badKgsErr = err;
    }
  );
  assert.equal(badKgsErr.statusCode, 400);

  let missingProductErr = null;
  t.mock.method(FeedAndSupplement, 'findOne', () => ({ lean: async () => null }));
  await getFeedProductById({ params: { productId: 'FSP-404' } }, createMockRes(), (err) => {
    missingProductErr = err;
  });
  assert.equal(missingProductErr.statusCode, 404);
});

test('createPendingUpdate, approvePendingUpdate, listMilkProducts, and updateMilkProduct handle milk_product workflow', async (t) => {
  mockConnectedDb(t);

  t.mock.method(PendingUpdate, 'create', async (doc) => ({
    updateId: 'UPD-MILK1',
    ...doc,
  }));

  const createRes = createMockRes();
  await createPendingUpdate(
    {
      body: {
        category: 'milk_product',
        payload: {
          productName: 'Fresh Cow Milk 1L',
          manufacturingDate: '2026-04-01',
          expiryDate: null,
          price: 65,
        },
        imageUrl: '/uploads/milk.png',
      },
    },
    createRes,
    (err) => {
      throw err;
    }
  );
  assert.equal(createRes.statusCode, 201);
  assert.equal(createRes.body.data.category, 'milk_product');
  assert.equal(createRes.body.data.payload.productName, 'Fresh Cow Milk 1L');
  assert.equal(createRes.body.data.payload.price, 65);
  assert.equal(createRes.body.data.payload.expiryDate, null);

  const pendingDoc = {
    updateId: 'UPD-MILK1',
    category: 'milk_product',
    generatedId: 'MPD-12345678',
    payload: createRes.body.data.payload,
    imageUrl: '/uploads/milk.png',
    status: 'processing',
    async save() {
      return this;
    },
    toObject() {
      return {
        updateId: this.updateId,
        category: this.category,
        status: this.status,
        approvedEntityId: this.approvedEntityId,
      };
    },
  };

  t.mock.method(PendingUpdate, 'findOneAndUpdate', async () => pendingDoc);
  t.mock.method(MilkProduct, 'create', async (doc) => ({
    ...doc,
    toObject: () => doc,
  }));

  const approveRes = createMockRes();
  await approvePendingUpdate(
    {
      params: { updateId: 'UPD-MILK1' },
      body: { payload: { expiryDate: '2026-04-05' } },
    },
    approveRes,
    (err) => {
      throw err;
    }
  );
  assert.equal(approveRes.statusCode, 200);
  assert.equal(pendingDoc.status, 'approved');
  assert.equal(approveRes.body.data.approvedRecord.productName, 'Fresh Cow Milk 1L');
  assert.ok(approveRes.body.data.approvedRecord.manufacturingDate instanceof Date);
  assert.ok(approveRes.body.data.approvedRecord.expiryDate instanceof Date);
  assert.equal(approveRes.body.data.approvedRecord.price, 65);

  t.mock.method(MilkProduct, 'find', () => ({
    sort: () => ({
      lean: async () => [{ productId: 'MPD-12345678', productName: 'Fresh Cow Milk 1L', price: 65 }],
    }),
  }));
  const listRes = createMockRes();
  await listMilkProducts({ query: { search: 'Milk' } }, listRes, (err) => {
    throw err;
  });
  assert.equal(listRes.statusCode, 200);
  assert.equal(listRes.body.count, 1);

  t.mock.method(MilkProduct, 'findOneAndUpdate', (filter, update) => ({
    lean: async () => ({
      productId: filter.productId,
      productName: 'Fresh Cow Milk 1L',
      ...update.$set,
    }),
  }));
  const updRes = createMockRes();
  await updateMilkProduct(
    { params: { productId: 'MPD-12345678' }, body: { price: 70 } },
    updRes,
    (err) => {
      throw err;
    }
  );
  assert.equal(updRes.statusCode, 200);
  assert.equal(updRes.body.data.price, 70);

  let notFoundErr = null;
  t.mock.method(MilkProduct, 'findOne', () => ({ lean: async () => null }));
  await getMilkProductById({ params: { productId: 'MPD-404' } }, createMockRes(), (err) => {
    notFoundErr = err;
  });
  assert.equal(notFoundErr.statusCode, 404);
});

test('validateAndProcessImage compresses oversized JPEG, verifies magic bytes, and rejects corrupted images', async () => {
  const { default: sharp } = await import('sharp');

  const bigJpeg = await sharp({
    create: {
      width: 2200,
      height: 1400,
      channels: 3,
      background: { r: 22, g: 163, b: 74 },
    },
  })
    .jpeg({ quality: 95 })
    .toBuffer();

  const processed = await validateAndProcessImage(bigJpeg, 'image/jpeg');
  assert.equal(processed.mimetype, 'image/jpeg');
  assert.ok(processed.width <= 1600);
  assert.ok(processed.height <= 1600);

  await assert.rejects(
    () => validateAndProcessImage(Buffer.from([0xff, 0xd8, 0xff, 0x00, 0x11, 0x22]), 'image/jpeg'),
    /Invalid or corrupted image file/
  );

  await assert.rejects(
    () => validateAndProcessImage(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"></svg>'), 'image/jpeg'),
    /Only JPEG, PNG, WebP, or GIF images are allowed/
  );
});

test('remoteImageService enforces SSRF protection on private IPs, localhost, and redirects', async () => {
  assert.equal(isPublicIp('8.8.8.8'), true);
  assert.equal(isPublicIp('127.0.0.1'), false);
  assert.equal(isPublicIp('10.0.0.5'), false);
  assert.equal(isPublicIp('169.254.169.254'), false);
  assert.equal(isPublicIp('192.168.1.1'), false);
  assert.equal(isPublicIp('::1'), false);
  assert.equal(isPublicIp('::ffff:127.0.0.1'), false);

  for (const blockedUrl of [
    'http://127.0.0.1/test.jpg',
    'http://localhost:5000/test.jpg',
    'http://169.254.169.254/latest/meta-data',
    'file:///etc/passwd',
    'https://user:pass@example.com/a.jpg',
  ]) {
    assert.throws(() => validateRemoteImageUrlSyntax(blockedUrl));
  }

  // Block DNS resolving to private IP
  await assert.rejects(
    () =>
      fetchRemoteImageSecurely('https://evil.example.com/pic.png', {
        lookupFn: async () => [{ address: '10.20.30.40', family: 4 }],
      }),
    /private or non-public IP/
  );

  // Block redirect destination pointing to loopback
  await assert.rejects(
    () =>
      fetchRemoteImageSecurely('https://good.example.com/pic.png', {
        lookupFn: async () => [{ address: '93.184.216.34', family: 4 }],
        transportFn: async () => ({ redirectLocation: 'http://127.0.0.1/internal.png', statusCode: 302 }),
      }),
    /Blocked host|private/i
  );

  // Succeed for valid public DNS + valid PNG bytes
  const pngBuffer = Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
    'base64'
  );
  const fetched = await fetchRemoteImageSecurely('https://cdn.example.com/a2-ghee.png', {
    lookupFn: async () => [{ address: '93.184.216.34', family: 4 }],
    transportFn: async () => ({
      buffer: pngBuffer,
      contentType: 'image/png',
      finalUrl: 'https://cdn.example.com/a2-ghee.png',
    }),
  });
  assert.equal(fetched.contentType, 'image/png');
  assert.equal(fetched.buffer.length, pngBuffer.length);
});

test('createProduct supports idempotencyKey replay and DB read-back verification', async (t) => {
  mockConnectedDb(t);

  const savedDocs = [];
  t.mock.method(MilkProduct, 'findOne', (filter) => ({
    lean: async () => {
      if (filter.idempotencyKey) {
        return savedDocs.find((d) => d.idempotencyKey === filter.idempotencyKey) || null;
      }
      return savedDocs.find((d) => d.productId === filter.productId) || null;
    },
  }));
  t.mock.method(MilkProduct, 'create', async (doc) => {
    const full = { _id: new mongoose.Types.ObjectId(), ...doc };
    savedDocs.push(full);
    return full;
  });

  const reqBody = {
    productCategory: 'milk_product',
    productName: 'A2 Ghee',
    productBrand: 'ABC',
    weight: '1 litre',
    price: 650,
    imageUrl: '/uploads/a2-ghee.png',
    idempotencyKey: 'idem-a2-ghee-1',
  };

  const res1 = createMockRes();
  await createProduct({ body: reqBody }, res1, (err) => {
    throw err;
  });
  assert.equal(res1.statusCode, 201);
  assert.equal(res1.body.verifiedPersisted, true);
  assert.equal(res1.body.idempotentReplay, false);
  assert.equal(res1.body.data.productName, 'A2 Ghee');
  assert.equal(res1.body.data.productBrand, 'ABC');
  assert.equal(res1.body.data.weight, '1 litre');
  assert.equal(res1.body.data.price, 650);

  // Retry with identical idempotencyKey -> returns existing record without creating a duplicate
  const res2 = createMockRes();
  await createProduct({ body: reqBody }, res2, (err) => {
    throw err;
  });
  assert.equal(res2.statusCode, 200);
  assert.equal(res2.body.idempotentReplay, true);
  assert.equal(savedDocs.length, 1);
});

test('findProductById, findProductByName, and deleteProduct enforce confirmation and verification', async (t) => {
  mockConnectedDb(t);

  const gheeObjId = new mongoose.Types.ObjectId();
  const sampleGhee = {
    _id: gheeObjId,
    productId: 'MPD-12345',
    productName: 'A2 Ghee',
    productBrand: 'ABC',
    price: 650,
    imageUrl: '',
  };

  t.mock.method(MilkProduct, 'findOne', () => ({ lean: async () => sampleGhee }));
  t.mock.method(FeedAndSupplement, 'findOne', () => ({ lean: async () => null }));

  const byIdRes = createMockRes();
  await findProductById({ params: { id: 'MPD-12345' }, query: {} }, byIdRes, (err) => {
    throw err;
  });
  assert.equal(byIdRes.statusCode, 200);
  assert.equal(byIdRes.body.data.productName, 'A2 Ghee');

  t.mock.method(MilkProduct, 'find', () => ({
    sort: () => ({ lean: async () => [sampleGhee] }),
  }));
  t.mock.method(FeedAndSupplement, 'find', () => ({
    sort: () => ({ lean: async () => [] }),
  }));
  const byNameRes = createMockRes();
  await findProductByName({ query: { name: 'A2 Ghee' } }, byNameRes, (err) => {
    throw err;
  });
  assert.equal(byNameRes.statusCode, 200);
  assert.equal(byNameRes.body.exactCount, 1);

  // Without confirm: true -> must reject with 400
  let noConfirmErr = null;
  await deleteProduct(
    { params: { id: 'MPD-12345' }, body: { confirm: false }, query: {} },
    createMockRes(),
    (err) => {
      noConfirmErr = err;
    }
  );
  assert.equal(noConfirmErr.statusCode, 400);

  // Confirmed deletion -> deletes and verifies removal
  let deleted = false;
  t.mock.method(MilkProduct, 'deleteOne', async () => {
    deleted = true;
    return { deletedCount: 1 };
  });
  t.mock.method(MilkProduct, 'exists', async () => (deleted ? null : { _id: gheeObjId }));

  const delRes = createMockRes();
  await deleteProduct(
    { params: { id: 'MPD-12345' }, body: { confirm: true }, query: {} },
    delRes,
    (err) => {
      throw err;
    }
  );
  assert.equal(delRes.statusCode, 200);
  assert.equal(delRes.body.deleted, true);
  assert.equal(delRes.body.verifiedDeleted, true);
});

test('findMedicineById, findMedicineByName, and deleteMedicine check TreatmentRecord integrity and confirm flag', async (t) => {
  mockConnectedDb(t);

  const medObjId = new mongoose.Types.ObjectId();
  const sampleMed = {
    _id: medObjId,
    medicineId: 'MED-99999',
    medicineName: 'Paracetamol',
    brandName: 'VetCure',
    orderNumber: 'ORD-99999',
    cost: 45,
    imageUrl: '',
  };

  t.mock.method(Medicine, 'findOne', () => ({ lean: async () => sampleMed }));
  const findRes = createMockRes();
  await findMedicineById({ params: { id: String(medObjId) } }, findRes, (err) => {
    throw err;
  });
  assert.equal(findRes.statusCode, 200);
  assert.equal(findRes.body.data.medicineName, 'Paracetamol');

  t.mock.method(Medicine, 'find', () => ({
    sort: () => ({ lean: async () => [sampleMed] }),
  }));
  const nameRes = createMockRes();
  await findMedicineByName({ query: { name: 'Paracetamol' } }, nameRes, (err) => {
    throw err;
  });
  assert.equal(nameRes.statusCode, 200);
  assert.equal(nameRes.body.exactCount, 1);

  // Referenced by TreatmentRecord -> block deletion with 409 Conflict
  t.mock.method(TreatmentRecord, 'countDocuments', async () => 2);
  let integrityErr = null;
  await deleteMedicine(
    { params: { medicineId: 'MED-99999' }, body: { confirm: true }, query: {} },
    createMockRes(),
    (err) => {
      integrityErr = err;
    }
  );
  assert.equal(integrityErr.statusCode, 409);

  // Unreferenced + confirmed -> deletes and verifies removal
  t.mock.method(TreatmentRecord, 'countDocuments', async () => 0);
  let medDeleted = false;
  t.mock.method(Medicine, 'deleteOne', async () => {
    medDeleted = true;
    return { deletedCount: 1 };
  });
  t.mock.method(Medicine, 'exists', async () => (medDeleted ? null : { _id: medObjId }));

  const delMedRes = createMockRes();
  await deleteMedicine(
    { params: { medicineId: 'MED-99999' }, body: { confirm: true }, query: {} },
    delMedRes,
    (err) => {
      throw err;
    }
  );
  assert.equal(delMedRes.statusCode, 200);
  assert.equal(delMedRes.body.deleted, true);
  assert.equal(delMedRes.body.verifiedDeleted, true);
});

test('Express CORS middleware allows http://localhost:5174 and handles OPTIONS preflight requests', async (t) => {
  mockConnectedDb(t);
  t.mock.method(Farmer, 'distinct', async () => []);
  t.mock.method(TreatmentRecord, 'distinct', async () => []);
  t.mock.method(Animal, 'distinct', async () => []);
  t.mock.method(PendingUpdate, 'find', () => ({
    sort: () => ({ lean: async () => [] }),
  }));
  t.mock.method(PendingUpdate, 'countDocuments', async () => 0);

  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));

  try {
    const { port } = server.address();
    const baseUrl = `http://127.0.0.1:${port}`;

    const preflight = await fetch(`${baseUrl}/api/updates`, {
      method: 'OPTIONS',
      headers: {
        Origin: 'http://localhost:5174',
        'Access-Control-Request-Method': 'GET',
        'Access-Control-Request-Headers': 'Content-Type',
      },
    });
    assert.equal(preflight.status, 204);
    assert.equal(preflight.headers.get('access-control-allow-origin'), 'http://localhost:5174');
    assert.equal(preflight.headers.get('access-control-allow-credentials'), 'true');
    assert.match(preflight.headers.get('access-control-allow-methods') || '', /GET/);
    assert.match(preflight.headers.get('access-control-allow-methods') || '', /DELETE/);

    for (const path of ['/api/dashboard/stats', '/api/updates?status=pending']) {
      const res = await fetch(`${baseUrl}${path}`, {
        headers: { Origin: 'http://localhost:5174' },
      });
      assert.equal(res.status, 200);
      assert.equal(res.headers.get('access-control-allow-origin'), 'http://localhost:5174');
      assert.equal(res.headers.get('access-control-allow-credentials'), 'true');
    }
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});
