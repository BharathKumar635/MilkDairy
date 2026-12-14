import mongoose from 'mongoose';
import {
  FeedAndSupplement,
  Medicine,
  MilkProduct,
  PendingUpdate,
  TreatmentRecord,
} from '../models/index.js';
import { AppError } from '../middleware/errorHandler.js';
import {
  assertDatabaseConnected,
  assertDeleteConfirmed,
  buildIdFilter,
  cleanStr,
  cleanupUnreferencedLocalImage,
  escapeRegex,
  parseOptionalDateField,
  parseOptionalNumberField,
  resolveImageFieldsFromBody,
} from '../utils/controllerHelpers.js';

const MEDICINE_FIELDS =
  '_id medicineId medicineName brandName expiryDate manufacturingDate cost orderNumber description medicineType imageUrl imageStorage createdAt';

function buildMedicineIdOrOrderFilter(rawId) {
  const cleanId = cleanStr(rawId);
  if (!cleanId) {
    throw new AppError('A valid medicine ID is required', 400);
  }
  const orClauses = [{ medicineId: cleanId }, { orderNumber: cleanId }];
  if (/^[a-f0-9]{24}$/i.test(cleanId) && mongoose.Types.ObjectId.isValid(cleanId)) {
    orClauses.push({ _id: new mongoose.Types.ObjectId(cleanId) });
  }
  return { $or: orClauses };
}

export async function listMedicines(req, res, next) {
  try {
    assertDatabaseConnected();

    const search = typeof req.query?.search === 'string' ? req.query.search.trim() : '';
    const query = {};

    if (search) {
      const regex = new RegExp(escapeRegex(search), 'i');
      query.$or = [
        { medicineName: regex },
        { brandName: regex },
        { orderNumber: regex },
      ];
    }

    const medicines = await Medicine.find(query, MEDICINE_FIELDS)
      .sort({ createdAt: -1, medicineName: 1 })
      .lean();

    res.status(200).json({
      status: 'ok',
      count: medicines.length,
      data: medicines,
    });
  } catch (error) {
    next(error);
  }
}

export async function getMedicineById(req, res, next) {
  try {
    assertDatabaseConnected();

    const rawId = cleanStr(req.params.medicineId || req.params.id);
    const medicine = await Medicine.findOne(
      buildMedicineIdOrOrderFilter(rawId),
      MEDICINE_FIELDS
    ).lean();
    if (!medicine) {
      throw new AppError(`Medicine with ID '${rawId}' not found`, 404);
    }

    res.status(200).json({
      status: 'ok',
      data: medicine,
    });
  } catch (error) {
    next(error);
  }
}

export const findMedicineById = getMedicineById;

export async function findMedicineByName(req, res, next) {
  try {
    assertDatabaseConnected();

    const name = cleanStr(req.query?.name);
    if (!name) {
      throw new AppError('Medicine name query parameter (?name=) is required', 400);
    }

    const exactRegex = new RegExp(`^${escapeRegex(name)}$`, 'i');
    const partialRegex = new RegExp(escapeRegex(name), 'i');

    const [exactMatches, allPartialMatches] = await Promise.all([
      Medicine.find({ medicineName: exactRegex }, MEDICINE_FIELDS).sort({ createdAt: -1 }).lean(),
      Medicine.find({ medicineName: partialRegex }, MEDICINE_FIELDS).sort({ createdAt: -1 }).lean(),
    ]);

    const exactIds = new Set(exactMatches.map((m) => String(m._id || m.medicineId)));
    const partialMatches = allPartialMatches.filter(
      (m) => !exactIds.has(String(m._id || m.medicineId))
    );

    res.status(200).json({
      status: 'ok',
      query: name,
      exactCount: exactMatches.length,
      partialCount: partialMatches.length,
      exactMatches,
      partialMatches,
      matches: [...exactMatches, ...partialMatches],
    });
  } catch (error) {
    next(error);
  }
}

export async function updateMedicine(req, res, next) {
  try {
    assertDatabaseConnected();

    const rawId = cleanStr(req.params.medicineId);
    const body = req.body || {};
    const updates = {};
    const errors = [];

    if (body.medicineName !== undefined) updates.medicineName = cleanStr(body.medicineName);
    if (body.brandName !== undefined) updates.brandName = cleanStr(body.brandName);
    if (body.description !== undefined) updates.description = cleanStr(body.description);
    if (body.medicineType !== undefined) updates.medicineType = cleanStr(body.medicineType);

    const rawCost = body.cost !== undefined ? body.cost : body.price;
    const cost = parseOptionalNumberField(rawCost, 'cost', 'Medicine price', errors);
    if (cost !== undefined) updates.cost = cost;

    const exp = parseOptionalDateField(body.expiryDate, 'expiryDate', 'Expiry date', errors);
    if (exp !== undefined) updates.expiryDate = exp;

    const mfd = parseOptionalDateField(
      body.manufacturingDate,
      'manufacturingDate',
      'Manufacturing date',
      errors
    );
    if (mfd !== undefined) updates.manufacturingDate = mfd;

    if (body.imageUrl !== undefined || body.sourceImageUrl !== undefined) {
      const resolved = await resolveImageFieldsFromBody(body);
      updates.imageUrl = resolved.imageUrl;
      updates.imageStorage = resolved.imageUrl === '' ? null : resolved.imageStorage;
    }

    if (errors.length > 0) {
      throw new AppError('Validation failed for medicine update', 400, errors);
    }

    if (Object.keys(updates).length === 0) {
      throw new AppError('At least one updatable medicine field is required', 400);
    }

    const updated = await Medicine.findOneAndUpdate(
      buildIdFilter('medicineId', rawId),
      { $set: updates },
      { new: true, runValidators: true, projection: MEDICINE_FIELDS }
    ).lean();

    if (!updated) {
      throw new AppError(`Medicine with ID '${rawId}' not found`, 404);
    }

    res.status(200).json({
      status: 'ok',
      message: 'Medicine updated successfully',
      data: updated,
    });
  } catch (error) {
    next(error);
  }
}

export async function deleteMedicine(req, res, next) {
  try {
    assertDatabaseConnected();
    assertDeleteConfirmed(req);

    const rawId = cleanStr(req.params.medicineId || req.params.id);
    const existing = await Medicine.findOne(
      buildMedicineIdOrOrderFilter(rawId),
      MEDICINE_FIELDS
    ).lean();

    if (!existing) {
      throw new AppError(`Medicine with ID '${rawId}' not found`, 404);
    }

    // Data-integrity check: block deleting a medicine referenced in treatment records
    const refCount = existing._id
      ? await TreatmentRecord.countDocuments({ 'prescribedMedicines.medicineId': existing._id })
      : 0;
    if (refCount > 0) {
      throw new AppError(
        `Cannot delete medicine '${existing.medicineName || existing.medicineId}' because it is referenced in ${refCount} treatment record(s)`,
        409
      );
    }

    await Medicine.deleteOne(
      existing._id ? { _id: existing._id } : { medicineId: existing.medicineId }
    );
    const stillExists = await Medicine.exists(
      existing._id ? { _id: existing._id } : { medicineId: existing.medicineId }
    );
    if (stillExists) {
      throw new AppError(`Failed to delete medicine '${rawId}'`, 500);
    }

    await cleanupUnreferencedLocalImage(existing.imageUrl, [
      Medicine,
      MilkProduct,
      FeedAndSupplement,
      PendingUpdate,
    ]);

    res.status(200).json({
      status: 'ok',
      message: `Medicine '${existing.medicineName || existing.medicineId}' deleted permanently`,
      deleted: true,
      verifiedDeleted: true,
      data: existing,
    });
  } catch (error) {
    next(error);
  }
}
