import test from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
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
  listMilkProducts,
  getMilkProductById,
  updateMilkProduct,
} from '../src/controllers/milkProductController.js';
import { listMedicines, getMedicineById, updateMedicine } from '../src/controllers/medicineController.js';
import {
  listFeedProducts,
  getFeedProductById,
  updateFeedProduct,
} from '../src/controllers/feedProductController.js';
import {
  createPendingUpdate,
  updatePendingUpdate,
  approvePendingUpdate,
  cancelPendingUpdate,
} from '../src/controllers/updateController.js';
import {
  detectImageMimeFromBuffer,
  persistUploadedImage,
} from '../src/services/imageStorageService.js';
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
