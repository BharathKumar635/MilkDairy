import test from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import { Farmer, Doctor, Animal, TreatmentRecord } from '../src/models/index.js';
import { computeDashboardStats, getDashboardStats } from '../src/controllers/dashboardController.js';
import { listDoctors } from '../src/controllers/doctorController.js';

function createMockRes() {
  const res = {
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
  return res;
}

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
    if (field === 'farmerId') return ['FRM-001', 'FRM-002', 'FRM-001', ''];
    if (field === 'village') return ['Greenville', 'greenville ', 'Oakridge'];
    return [];
  });
  t.mock.method(Doctor, 'countDocuments', async () => 3);
  t.mock.method(TreatmentRecord, 'distinct', async (field) => {
    if (field === 'animalId') return [animalObjId1, animalObjId2, new mongoose.Types.ObjectId(animalObjId1.toString())];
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

test('getDashboardStats returns 503 AppError when database is disconnected', async () => {
  let capturedError = null;
  const res = createMockRes();

  await getDashboardStats({}, res, (err) => {
    capturedError = err;
  });

  assert.ok(capturedError);
  assert.equal(capturedError.statusCode, 503);
  assert.equal(capturedError.message, 'Database is not connected');
});

test('listDoctors returns 503 AppError when database is disconnected', async () => {
  let capturedError = null;
  const res = createMockRes();

  await listDoctors({}, res, (err) => {
    capturedError = err;
  });

  assert.ok(capturedError);
  assert.equal(capturedError.statusCode, 503);
  assert.equal(capturedError.message, 'Database is not connected');
});
