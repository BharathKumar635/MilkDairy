import test from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import { Farmer, Doctor, Animal, TreatmentRecord } from '../src/models/index.js';
import { computeDashboardStats, getDashboardStats } from '../src/controllers/dashboardController.js';
import {
  listDoctors,
  createDoctor,
  updateDoctor,
  deleteDoctor,
} from '../src/controllers/doctorController.js';
import {
  listFarmers,
  createFarmer,
  updateFarmer,
  deleteFarmer,
} from '../src/controllers/farmerController.js';
import {
  createAnimal,
  updateAnimal,
  deleteAnimal,
} from '../src/controllers/animalController.js';
import {
  generateFiveDigitId,
  generateUniqueFiveDigitId,
  createWithUniqueFiveDigitId,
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
  t.mock.getter(mongoose.connection, 'readyState', () => 1);
}

test('generateFiveDigitId always returns a 5-digit string', () => {
  for (let i = 0; i < 50; i += 1) {
    const id = generateFiveDigitId();
    assert.match(id, /^\d{5}$/);
    const numeric = Number(id);
    assert.ok(numeric >= 10000 && numeric <= 99999);
  }
});

test('generateUniqueFiveDigitId retries when candidate already exists', async (t) => {
  let calls = 0;
  t.mock.method(Doctor, 'exists', async () => {
    calls += 1;
    return calls === 1 ? { _id: 'existing' } : null;
  });

  const uniqueId = await generateUniqueFiveDigitId(Doctor, 'doctorId');
  assert.match(uniqueId, /^\d{5}$/);
  assert.equal(calls, 2);
});

test('createWithUniqueFiveDigitId retries on 11000 duplicate key error', async (t) => {
  t.mock.method(Doctor, 'exists', async () => null);
  let createAttempts = 0;
  t.mock.method(Doctor, 'create', async (doc) => {
    createAttempts += 1;
    if (createAttempts === 1) {
      const dupErr = new Error('Duplicate key');
      dupErr.code = 11000;
      dupErr.keyPattern = { doctorId: 1 };
      throw dupErr;
    }
    return doc;
  });

  const created = await createWithUniqueFiveDigitId(Doctor, 'doctorId', {
    doctorName: 'Ravi Kumar',
    phoneNumber: '9876543210',
  });

  assert.equal(createAttempts, 2);
  assert.match(created.doctorId, /^\d{5}$/);
});

test('computeDashboardStats returns zeroes when collections are empty', async (t) => {
  t.mock.method(Farmer, 'distinct', async () => []);
  t.mock.method(Doctor, 'countDocuments', async () => 0);
  t.mock.method(TreatmentRecord, 'distinct', async () => []);
  t.mock.method(Animal, 'distinct', async () => []);

  const stats = await computeDashboardStats();

  assert.deepEqual(stats, {
    registeredFarmers: 0,
    totalDoctors: 0,
    animalsTreated: 0,
    registeredVillages: 0,
  });
});

test('computeDashboardStats deduplicates villages, farmerIds, and treated animalIds', async (t) => {
  const animalObjId1 = new mongoose.Types.ObjectId();
  const animalObjId2 = new mongoose.Types.ObjectId();

  t.mock.method(Farmer, 'distinct', async (field) => {
    if (field === 'farmerId') return ['10001', '10002', '10001', ''];
    if (field === 'village') return ['Greenville', 'greenville ', 'Oakridge'];
    return [];
  });
  t.mock.method(Doctor, 'countDocuments', async () => 3);
  t.mock.method(TreatmentRecord, 'distinct', async (field) => {
    if (field === 'animalId') {
      return [animalObjId1, animalObjId2, new mongoose.Types.ObjectId(animalObjId1.toString())];
    }
    return [];
  });
  t.mock.method(Animal, 'distinct', async (field) => {
    if (field === 'village') return ['OAKRIDGE', 'Meadowbrook', ''];
    return [];
  });

  const stats = await computeDashboardStats();

  assert.deepEqual(stats, {
    registeredFarmers: 2,
    totalDoctors: 3,
    animalsTreated: 2,
    registeredVillages: 3,
  });
});

test('getDashboardStats and listDoctors return 503 AppError when database is disconnected', async () => {
  for (const handler of [getDashboardStats, listDoctors]) {
    let capturedError = null;
    const res = createMockRes();
    await handler({}, res, (err) => {
      capturedError = err;
    });
    assert.ok(capturedError);
    assert.equal(capturedError.statusCode, 503);
  }
});

test('Doctor CRUD controllers create, update, and delete with 5-digit doctorId', async (t) => {
  mockConnectedDb(t);
  t.mock.method(Doctor, 'exists', async () => null);
  t.mock.method(Doctor, 'create', async (payload) => payload);
  t.mock.method(Doctor, 'findOneAndUpdate', async (_filter, update) => ({
    lean: async () => ({
      doctorId: '12345',
      doctorName: 'Ravi Kumar',
      ...update.$set,
    }),
  }));
  t.mock.method(Doctor, 'findOneAndDelete', async () => ({
    lean: async () => ({
      doctorId: '12345',
      doctorName: 'Ravi Kumar',
      phoneNumber: '9999999999',
    }),
  }));

  const createRes = createMockRes();
  await createDoctor(
    { body: { doctorName: 'Ravi Kumar', phoneNumber: '9876543210' } },
    createRes,
    (err) => { throw err; }
  );
  assert.equal(createRes.statusCode, 201);
  assert.match(createRes.body.data.doctorId, /^\d{5}$/);

  const updateRes = createMockRes();
  await updateDoctor(
    { params: { doctorId: '12345' }, body: { phoneNumber: '9999999999' } },
    updateRes,
    (err) => { throw err; }
  );
  assert.equal(updateRes.statusCode, 200);
  assert.equal(updateRes.body.data.phoneNumber, '9999999999');

  const deleteRes = createMockRes();
  await deleteDoctor({ params: { doctorId: '12345' } }, deleteRes, (err) => { throw err; });
  assert.equal(deleteRes.statusCode, 200);
  assert.equal(deleteRes.body.data.doctorId, '12345');
});

test('Farmer CRUD controllers support village filtering, creation, update, and delete', async (t) => {
  mockConnectedDb(t);
  let capturedQuery = null;
  t.mock.method(Farmer, 'find', (query) => {
    capturedQuery = query;
    return {
      sort: () => ({
        lean: async () => [
          {
            farmerId: '23456',
            farmerName: 'Suresh',
            phoneNumber: '9876543210',
            village: 'Ramapuram',
          },
        ],
      }),
    };
  });
  t.mock.method(Farmer, 'exists', async () => null);
  t.mock.method(Farmer, 'create', async (payload) => payload);
  t.mock.method(Farmer, 'findOneAndUpdate', async (_filter, update) => ({
    lean: async () => ({
      farmerId: '23456',
      farmerName: 'Suresh',
      ...update.$set,
    }),
  }));
  t.mock.method(Farmer, 'findOneAndDelete', async () => ({
    lean: async () => ({ farmerId: '23456' }),
  }));

  const createRes = createMockRes();
  await createFarmer(
    { body: { farmerName: 'Suresh', phoneNumber: '9876543210', village: 'Ramapuram' } },
    createRes,
    (err) => { throw err; }
  );
  assert.equal(createRes.statusCode, 201);
  assert.match(createRes.body.data.farmerId, /^\d{5}$/);
  assert.equal(createRes.body.data.village, 'Ramapuram');

  const listRes = createMockRes();
  await listFarmers({ query: { village: 'Ramapuram' } }, listRes, (err) => { throw err; });
  assert.equal(listRes.statusCode, 200);
  assert.equal(listRes.body.count, 1);
  assert.ok(capturedQuery.village.$regex instanceof RegExp);

  const updateRes = createMockRes();
  await updateFarmer(
    { params: { farmerId: '23456' }, body: { village: 'Lakshmipuram' } },
    updateRes,
    (err) => { throw err; }
  );
  assert.equal(updateRes.statusCode, 200);
  assert.equal(updateRes.body.data.village, 'Lakshmipuram');

  const deleteRes = createMockRes();
  await deleteFarmer({ params: { farmerId: '23456' } }, deleteRes, (err) => { throw err; });
  assert.equal(deleteRes.statusCode, 200);
});

test('Animal CRUD controllers create, update, and delete cow with farmerName and mobileNumber', async (t) => {
  mockConnectedDb(t);
  t.mock.method(Farmer, 'findOne', () => ({ lean: async () => null }));
  t.mock.method(Animal, 'exists', async () => null);
  t.mock.method(Animal, 'create', async (payload) => payload);
  t.mock.method(Animal, 'findOneAndUpdate', async (_filter, update) => ({
    lean: async () => ({
      animalId: '34567',
      farmerName: 'Suresh',
      ...update.$set,
    }),
  }));
  t.mock.method(Animal, 'findOneAndDelete', async () => ({
    lean: async () => ({ animalId: '34567' }),
  }));

  const createRes = createMockRes();
  await createAnimal(
    { body: { farmerName: 'Suresh', mobileNumber: '9876543210' } },
    createRes,
    (err) => { throw err; }
  );
  assert.equal(createRes.statusCode, 201);
  assert.match(createRes.body.data.animalId, /^\d{5}$/);
  assert.equal(createRes.body.data.farmerName, 'Suresh');
  assert.equal(createRes.body.data.mobileNumber, '9876543210');

  const updateRes = createMockRes();
  await updateAnimal(
    { params: { animalId: '34567' }, body: { mobileNumber: '9999999999' } },
    updateRes,
    (err) => { throw err; }
  );
  assert.equal(updateRes.statusCode, 200);
  assert.equal(updateRes.body.data.mobileNumber, '9999999999');

  const deleteRes = createMockRes();
  await deleteAnimal({ params: { animalId: '34567' } }, deleteRes, (err) => { throw err; });
  assert.equal(deleteRes.statusCode, 200);
});
