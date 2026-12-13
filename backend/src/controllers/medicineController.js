import { Medicine } from '../models/index.js';
import { AppError } from '../middleware/errorHandler.js';
import { assertDatabaseConnected, escapeRegex } from '../utils/controllerHelpers.js';

const MEDICINE_FIELDS =
  'medicineId medicineName brandName expiryDate manufacturingDate cost orderNumber description medicineType imageUrl imageStorage createdAt';

function cleanStr(val) {
  if (val === null || val === undefined) return '';
  return typeof val === 'string' ? val.trim() : String(val).trim();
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

    const medicineId = cleanStr(req.params.medicineId);
    const medicine = await Medicine.findOne({ medicineId }, MEDICINE_FIELDS).lean();
    if (!medicine) {
      throw new AppError(`Medicine with ID '${medicineId}' not found`, 404);
    }

    res.status(200).json({
      status: 'ok',
      data: medicine,
    });
  } catch (error) {
    next(error);
  }
}

export async function updateMedicine(req, res, next) {
  try {
    assertDatabaseConnected();

    const medicineId = cleanStr(req.params.medicineId);
    const body = req.body || {};
    const updates = {};
    const errors = [];

    if (body.medicineName !== undefined) updates.medicineName = cleanStr(body.medicineName);
    if (body.brandName !== undefined) updates.brandName = cleanStr(body.brandName);
    if (body.description !== undefined) updates.description = cleanStr(body.description);
    if (body.medicineType !== undefined) updates.medicineType = cleanStr(body.medicineType);

    const rawCost = body.cost !== undefined ? body.cost : body.price;
    if (rawCost !== undefined) {
      if (rawCost === null || rawCost === '') {
        updates.cost = null;
      } else {
        const num = Number(rawCost);
        if (Number.isNaN(num) || !Number.isFinite(num) || num < 0) {
          errors.push({ field: 'cost', message: 'Medicine price must be a non-negative number' });
        } else {
          updates.cost = num;
        }
      }
    }

    for (const [field, label] of [
      ['expiryDate', 'Expiry date'],
      ['manufacturingDate', 'Manufacturing date'],
    ]) {
      if (body[field] !== undefined) {
        const raw = cleanStr(body[field]);
        if (!raw) {
          updates[field] = null;
        } else {
          const parsed = new Date(raw);
          if (Number.isNaN(parsed.getTime())) {
            errors.push({ field, message: `${label} must be a valid date` });
          } else {
            updates[field] = parsed;
          }
        }
      }
    }

    if (body.imageUrl !== undefined) {
      const nextUrl = cleanStr(body.imageUrl);
      if (nextUrl.startsWith('data:')) {
        throw new AppError(
          'Raw base64 data URLs cannot be stored directly; upload images via /api/uploads',
          400
        );
      }
      updates.imageUrl = nextUrl;
      if (nextUrl === '') {
        updates.imageStorage = null;
      } else if (body.imageStorage && typeof body.imageStorage === 'object') {
        updates.imageStorage = {
          provider: cleanStr(body.imageStorage.provider),
          publicId: cleanStr(body.imageStorage.publicId),
        };
      }
    }

    if (errors.length > 0) {
      throw new AppError('Validation failed for medicine update', 400, errors);
    }

    if (Object.keys(updates).length === 0) {
      throw new AppError('At least one updatable medicine field is required', 400);
    }

    const updated = await Medicine.findOneAndUpdate(
      { medicineId },
      { $set: updates },
      { new: true, runValidators: true, projection: MEDICINE_FIELDS }
    ).lean();

    if (!updated) {
      throw new AppError(`Medicine with ID '${medicineId}' not found`, 404);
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
