import test from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import {
  Farmer,
  Doctor,
  Animal,
  Medicine,
  FeedAndSupplement,
  TreatmentRecord,
  PendingUpdate,
} from '../src/models/index.js';
import { computeDashboardStats, getDashboardStats } from '../src/controllers/dashboardController.js';
import { listDoctors } from '../src/controllers/doctorController.js';
import { listMedicines } from '../src/controllers/medicineController.js';
import { listFeedProducts } from '../src/controllers/feedProductController.js';
import {
  createPendingUpdate,
  approvePendingUpdate,
  cancelPendingUpdate,
} from '../src/controllers/updateController.js';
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
  t.mock.method(Doctor, 'exists', async () => {
    permCalls += 1;
    return permCalls === 1 ? { _id: '1' } : null;
  });
  t.mock.method(PendingUpdate, 'exists', async () => {
    pendingCalls += 1;
    return pendingCalls === 1 ? { _id: 'p1' } : null;
  });

  const uniqueId = await generateUniqueFiveDigitId(Doctor, 'doctorId', PendingUpdate, 'doctor');
  assert.match(uniqueId, /^\d{5}$/);
  assert.equal(permCalls, 3);
  assert.equal(pendingCalls, 2);
});

test('computeDashboardStats returns 5 approved metrics including totalAnimals', async (t) => {
  const animalObjId1 = new mongoose.Types.ObjectId();

  t.mock.method(Farmer, 'distinct', async (field) => {
    if (field === 'farmerId') return ['10001', '10002', '10001'];
    if (field === 'village') return ['Ramapuram', 'ramapuram '];
    return [];
  });
  t.mock.method(Doctor, 'countDocuments', async () => 2);
  t.mock.method(TreatmentRecord, 'distinct', async () => [animalObjId1]);
  t.mock.method(Animal, 'distinct', async (field) => {
    if (field === 'village') return ['Lakshmipuram'];
    if (field === 'animalId') return ['20001', '20002', '20001'];
    return [];
  });

  const stats = await computeDashboardStats();

  assert.deepEqual(stats, {
    registeredFarmers: 2,
    totalDoctors: 2,
    animalsTreated: 1,
    registeredVillages: 2,
    totalAnimals: 2,
  });
});

test('createPendingUpdate stores pending medicine without inserting into Medicine collection', async (t) => {
  mockConnectedDb(t);
  let permanentCreateCalled = false;
  t.mock.method(Medicine, 'create', async () => {
    permanentCreateCalled = true;
    return {};
  });
  t.mock.method(PendingUpdate, 'create', async (doc) => ({
    updateId: 'UPD-1234ABCD',
    ...doc,
  }));

  const res = createMockRes();
  await createPendingUpdate(
    {
      body: {
        category: 'medicine',
        payload: {
          medicineName: 'CalciVet Gel',
          brandName: 'VetCare',
          expiryDate: '2027-12-31',
          cost: 250,
        },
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
  assert.equal(permanentCreateCalled, false);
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

test('approvePendingUpdate promotes pending feed_product and marks update approved', async (t) => {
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
  assert.equal(res.body.data.approvedRecord.imageUrl, '/uploads/feed.png');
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

test('cancelPendingUpdate marks pending update cancelled and listFeedProducts/getDashboardStats handle disconnected DB', async (t) => {
  for (const handler of [getDashboardStats, listDoctors, listFeedProducts]) {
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
