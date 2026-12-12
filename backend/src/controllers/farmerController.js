import { Farmer } from '../models/index.js';
import { AppError } from '../middleware/errorHandler.js';
import { createWithUniqueFiveDigitId } from '../utils/idGenerator.js';
import {
  assertDatabaseConnected,
  escapeRegex,
  pickAllowedUpdates,
} from '../utils/controllerHelpers.js';

const FARMER_FIELDS = 'farmerId farmerName phoneNumber village address registrationDate';
const UPDATABLE_FARMER_FIELDS = ['farmerName', 'phoneNumber', 'village', 'address'];

export async function listFarmers(req, res, next) {
  try {
    assertDatabaseConnected();

    const query = {};
    const villageFilter = typeof req.query?.village === 'string' ? req.query.village.trim() : '';
    if (villageFilter) {
      query.village = { $regex: new RegExp(`^${escapeRegex(villageFilter)}$`, 'i') };
    }

    const farmers = await Farmer.find(query, FARMER_FIELDS)
      .sort({ village: 1, farmerName: 1 })
      .lean();

    res.status(200).json({
      status: 'ok',
      count: farmers.length,
      ...(villageFilter ? { village: villageFilter } : {}),
      data: farmers,
    });
  } catch (error) {
    next(error);
  }
}

export async function getFarmerById(req, res, next) {
  try {
    assertDatabaseConnected();

    const farmerId = String(req.params.farmerId || '').trim();
    const farmer = await Farmer.findOne({ farmerId }, FARMER_FIELDS).lean();
    if (!farmer) {
      throw new AppError(`Farmer with ID '${farmerId}' not found`, 404);
    }

    res.status(200).json({
      status: 'ok',
      data: farmer,
    });
  } catch (error) {
    next(error);
  }
}

export async function createFarmer(req, res, next) {
  try {
    assertDatabaseConnected();

    const { farmerName, phoneNumber, village, address } = req.body || {};

    const farmer = await createWithUniqueFiveDigitId(Farmer, 'farmerId', {
      farmerName: typeof farmerName === 'string' ? farmerName.trim() : farmerName,
      phoneNumber: typeof phoneNumber === 'string' ? phoneNumber.trim() : phoneNumber,
      village: typeof village === 'string' ? village.trim() : village,
      ...(address !== undefined
        ? { address: typeof address === 'string' ? address.trim() : address }
        : {}),
    });

    res.status(201).json({
      status: 'ok',
      message: 'Farmer created successfully',
      data: farmer,
    });
  } catch (error) {
    next(error);
  }
}

export async function updateFarmer(req, res, next) {
  try {
    assertDatabaseConnected();

    const farmerId = String(req.params.farmerId || '').trim();
    const updates = pickAllowedUpdates(req.body, UPDATABLE_FARMER_FIELDS);

    const farmer = await Farmer.findOneAndUpdate(
      { farmerId },
      { $set: updates },
      { new: true, runValidators: true, projection: FARMER_FIELDS }
    ).lean();

    if (!farmer) {
      throw new AppError(`Farmer with ID '${farmerId}' not found`, 404);
    }

    res.status(200).json({
      status: 'ok',
      message: 'Farmer updated successfully',
      data: farmer,
    });
  } catch (error) {
    next(error);
  }
}

export async function deleteFarmer(req, res, next) {
  try {
    assertDatabaseConnected();

    const farmerId = String(req.params.farmerId || '').trim();
    const deleted = await Farmer.findOneAndDelete(
      { farmerId },
      { projection: FARMER_FIELDS }
    ).lean();

    if (!deleted) {
      throw new AppError(`Farmer with ID '${farmerId}' not found`, 404);
    }

    res.status(200).json({
      status: 'ok',
      message: 'Farmer deleted successfully',
      data: deleted,
    });
  } catch (error) {
    next(error);
  }
}

