import { Animal, Farmer } from '../models/index.js';
import { AppError } from '../middleware/errorHandler.js';
import { createWithUniqueFiveDigitId } from '../utils/idGenerator.js';
import {
  assertDatabaseConnected,
  escapeRegex,
  pickAllowedUpdates,
} from '../utils/controllerHelpers.js';

const ANIMAL_FIELDS =
  'animalId animalType animalName breed age gender farmerId farmerName mobileNumber village registrationDate';
const UPDATABLE_ANIMAL_FIELDS = [
  'farmerName',
  'mobileNumber',
  'animalType',
  'animalName',
  'breed',
  'age',
  'gender',
  'village',
];

export async function listAnimals(req, res, next) {
  try {
    assertDatabaseConnected();

    const query = {};
    if (typeof req.query?.animalType === 'string' && req.query.animalType.trim()) {
      query.animalType = req.query.animalType.trim();
    }
    if (typeof req.query?.farmerName === 'string' && req.query.farmerName.trim()) {
      query.farmerName = {
        $regex: new RegExp(`^${escapeRegex(req.query.farmerName.trim())}$`, 'i'),
      };
    }
    if (typeof req.query?.mobileNumber === 'string' && req.query.mobileNumber.trim()) {
      query.mobileNumber = req.query.mobileNumber.trim();
    }

    const animals = await Animal.find(query, ANIMAL_FIELDS)
      .sort({ registrationDate: -1 })
      .lean();

    res.status(200).json({
      status: 'ok',
      count: animals.length,
      data: animals,
    });
  } catch (error) {
    next(error);
  }
}

export async function getAnimalById(req, res, next) {
  try {
    assertDatabaseConnected();

    const animalId = String(req.params.animalId || '').trim();
    const animal = await Animal.findOne({ animalId }, ANIMAL_FIELDS).lean();
    if (!animal) {
      throw new AppError(`Animal with ID '${animalId}' not found`, 404);
    }

    res.status(200).json({
      status: 'ok',
      data: animal,
    });
  } catch (error) {
    next(error);
  }
}

export async function createAnimal(req, res, next) {
  try {
    assertDatabaseConnected();

    const {
      farmerName,
      mobileNumber,
      animalType,
      animalName,
      breed,
      age,
      gender,
      village,
    } = req.body || {};

    const cleanFarmerName = typeof farmerName === 'string' ? farmerName.trim() : farmerName;
    const cleanMobileNumber =
      typeof mobileNumber === 'string' ? mobileNumber.trim() : mobileNumber;

    // Link existing Farmer record if a matching farmerName + phoneNumber exists
    let linkedFarmer = null;
    if (typeof cleanFarmerName === 'string' && typeof cleanMobileNumber === 'string') {
      linkedFarmer = await Farmer.findOne({
        farmerName: { $regex: new RegExp(`^${escapeRegex(cleanFarmerName)}$`, 'i') },
        phoneNumber: cleanMobileNumber,
      }).lean();
    }

    const payload = {
      farmerName: cleanFarmerName,
      mobileNumber: cleanMobileNumber,
      ...(animalType !== undefined ? { animalType } : {}),
      ...(animalName !== undefined
        ? { animalName: typeof animalName === 'string' ? animalName.trim() : animalName }
        : {}),
      ...(breed !== undefined ? { breed: typeof breed === 'string' ? breed.trim() : breed } : {}),
      ...(age !== undefined ? { age } : {}),
      ...(gender !== undefined ? { gender } : {}),
      ...(linkedFarmer?._id ? { farmerId: linkedFarmer._id } : {}),
      ...(village !== undefined
        ? { village: typeof village === 'string' ? village.trim() : village }
        : linkedFarmer?.village
        ? { village: linkedFarmer.village }
        : {}),
    };

    const animal = await createWithUniqueFiveDigitId(Animal, 'animalId', payload);

    res.status(201).json({
      status: 'ok',
      message: 'Animal created successfully',
      data: animal,
    });
  } catch (error) {
    next(error);
  }
}

export async function updateAnimal(req, res, next) {
  try {
    assertDatabaseConnected();

    const animalId = String(req.params.animalId || '').trim();
    const updates = pickAllowedUpdates(req.body, UPDATABLE_ANIMAL_FIELDS);

    const animal = await Animal.findOneAndUpdate(
      { animalId },
      { $set: updates },
      { new: true, runValidators: true, projection: ANIMAL_FIELDS }
    ).lean();

    if (!animal) {
      throw new AppError(`Animal with ID '${animalId}' not found`, 404);
    }

    res.status(200).json({
      status: 'ok',
      message: 'Animal updated successfully',
      data: animal,
    });
  } catch (error) {
    next(error);
  }
}

export async function deleteAnimal(req, res, next) {
  try {
    assertDatabaseConnected();

    const animalId = String(req.params.animalId || '').trim();
    const deleted = await Animal.findOneAndDelete(
      { animalId },
      { projection: ANIMAL_FIELDS }
    ).lean();

    if (!deleted) {
      throw new AppError(`Animal with ID '${animalId}' not found`, 404);
    }

    res.status(200).json({
      status: 'ok',
      message: 'Animal deleted successfully',
      data: deleted,
    });
  } catch (error) {
    next(error);
  }
}

