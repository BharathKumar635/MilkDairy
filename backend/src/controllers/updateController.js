import {
  MilkProduct,
  Farmer,
  Animal,
  Medicine,
  FeedAndSupplement,
  PendingUpdate,
} from '../models/index.js';
import { UPDATE_CATEGORIES } from '../models/PendingUpdate.js';
import { AppError } from '../middleware/errorHandler.js';
import {
  generateEntityId,
  generateUniqueFiveDigitId,
  generateUniqueOrderNumber,
  createWithUniqueFiveDigitId,
} from '../utils/idGenerator.js';
import { assertDatabaseConnected, escapeRegex } from '../utils/controllerHelpers.js';

function cleanStr(val) {
  if (val === null || val === undefined) return '';
  return typeof val === 'string' ? val.trim() : String(val).trim();
}

function parseOptionalNumber(rawVal, fieldName, label, errors) {
  if (rawVal === undefined || rawVal === null || rawVal === '') {
    return null;
  }
  const num = Number(rawVal);
  if (Number.isNaN(num) || !Number.isFinite(num) || num < 0) {
    errors.push({ field: fieldName, message: `${label} must be a valid non-negative number` });
    return null;
  }
  return num;
}

function parseOptionalDateIso(rawVal, fieldName, label, errors) {
  const str = cleanStr(rawVal);
  if (!str) {
    return null;
  }
  const parsed = new Date(str);
  if (Number.isNaN(parsed.getTime())) {
    errors.push({ field: fieldName, message: `${label} must be a valid date` });
    return null;
  }
  return parsed.toISOString();
}

function assertSafeImageUrl(imageUrl) {
  if (typeof imageUrl === 'string' && imageUrl.trim().startsWith('data:')) {
    throw new AppError(
      'Raw base64 data URLs cannot be stored directly; upload images via /api/uploads',
      400
    );
  }
}

function normalizeImageStorage(rawStorage) {
  if (!rawStorage || typeof rawStorage !== 'object') {
    return undefined;
  }
  const provider = cleanStr(rawStorage.provider);
  const publicId = cleanStr(rawStorage.publicId);
  if (!provider && !publicId) {
    return undefined;
  }
  return { provider, publicId };
}

function validateCategoryPayload(category, rawPayload = {}) {
  const errors = [];

  if (category === 'milk_product') {
    const productName = cleanStr(rawPayload.productName);
    const productBrand = cleanStr(
      rawPayload.productBrand !== undefined ? rawPayload.productBrand : rawPayload.brandName
    );
    const weight = cleanStr(
      rawPayload.weight !== undefined ? rawPayload.weight : rawPayload.netQuantity
    );
    const description = cleanStr(rawPayload.description);
    const manufacturingDate = parseOptionalDateIso(
      rawPayload.manufacturingDate,
      'manufacturingDate',
      'Manufacturing date',
      errors
    );
    const expiryDate = parseOptionalDateIso(
      rawPayload.expiryDate,
      'expiryDate',
      'Expiry date',
      errors
    );
    const rawPrice = rawPayload.price !== undefined ? rawPayload.price : rawPayload.cost;
    const price = parseOptionalNumber(rawPrice, 'price', 'Milk product price', errors);

    if (errors.length > 0) {
      throw new AppError('Validation failed for milk product fields', 400, errors);
    }

    return { productName, productBrand, weight, description, manufacturingDate, expiryDate, price };
  }

  if (category === 'farmer') {
    const farmerName = cleanStr(rawPayload.farmerName);
    const phoneNumber = cleanStr(rawPayload.phoneNumber);
    const village = cleanStr(rawPayload.village);
    const address = cleanStr(rawPayload.address);

    if (farmerName.length < 2) {
      errors.push({ field: 'farmerName', message: 'Farmer name must be at least 2 characters' });
    }
    if (!/^[0-9+\-\s()]{7,20}$/.test(phoneNumber)) {
      errors.push({ field: 'phoneNumber', message: 'Valid farmer phone number is required' });
    }
    if (village.length < 2) {
      errors.push({ field: 'village', message: 'Village name must be at least 2 characters' });
    }

    if (errors.length > 0) {
      throw new AppError('Validation failed for pending farmer', 400, errors);
    }

    return { farmerName, phoneNumber, village, address };
  }

  if (category === 'animal') {
    const farmerName = cleanStr(rawPayload.farmerName);
    const mobileNumber = cleanStr(rawPayload.mobileNumber);
    const animalType = cleanStr(rawPayload.animalType) || 'Cow';
    const animalName = cleanStr(rawPayload.animalName);
    const breed = cleanStr(rawPayload.breed);
    const village = cleanStr(rawPayload.village);
    const gender = cleanStr(rawPayload.gender) || undefined;
    const age =
      rawPayload.age !== undefined && rawPayload.age !== '' && rawPayload.age !== null
        ? Number(rawPayload.age)
        : undefined;

    if (farmerName.length < 2) {
      errors.push({ field: 'farmerName', message: 'Farmer name must be at least 2 characters' });
    }
    if (!/^[0-9+\-\s()]{7,20}$/.test(mobileNumber)) {
      errors.push({ field: 'mobileNumber', message: 'Valid farmer mobile number is required' });
    }
    if (!['Cow', 'Buffalo'].includes(animalType)) {
      errors.push({ field: 'animalType', message: 'Animal type must be Cow or Buffalo' });
    }
    if (age !== undefined && (Number.isNaN(age) || age < 0 || age > 50)) {
      errors.push({ field: 'age', message: 'Age must be between 0 and 50' });
    }
    if (gender !== undefined && !['Female', 'Male'].includes(gender)) {
      errors.push({ field: 'gender', message: 'Gender must be Female or Male' });
    }

    if (errors.length > 0) {
      throw new AppError('Validation failed for pending animal', 400, errors);
    }

    return {
      farmerName,
      mobileNumber,
      animalType,
      animalName,
      breed,
      village,
      ...(age !== undefined ? { age } : {}),
      ...(gender !== undefined ? { gender } : {}),
    };
  }

  if (category === 'medicine') {
    const medicineName = cleanStr(rawPayload.medicineName);
    const brandName = cleanStr(rawPayload.brandName);
    const rawCost = rawPayload.cost !== undefined ? rawPayload.cost : rawPayload.price;
    const cost = parseOptionalNumber(rawCost, 'cost', 'Medicine price', errors);
    const expiryDate = parseOptionalDateIso(rawPayload.expiryDate, 'expiryDate', 'Expiry date', errors);
    const manufacturingDate = parseOptionalDateIso(
      rawPayload.manufacturingDate,
      'manufacturingDate',
      'Manufacturing date',
      errors
    );
    const description = cleanStr(rawPayload.description);
    const medicineType = cleanStr(rawPayload.medicineType);

    if (errors.length > 0) {
      throw new AppError('Validation failed for medicine fields', 400, errors);
    }

    return {
      medicineName,
      brandName,
      expiryDate,
      manufacturingDate,
      cost,
      description,
      medicineType,
    };
  }

  if (category === 'feed_product') {
    const productName = cleanStr(rawPayload.productName);
    const productBrand = cleanStr(
      rawPayload.productBrand !== undefined ? rawPayload.productBrand : rawPayload.brandName
    );
    const rawPrice = rawPayload.price !== undefined ? rawPayload.price : rawPayload.cost;
    const price = parseOptionalNumber(rawPrice, 'price', 'Product price', errors);
    const numberOfKgs = parseOptionalNumber(
      rawPayload.numberOfKgs,
      'numberOfKgs',
      'Number of KGs',
      errors
    );
    const numberOfCages = parseOptionalNumber(
      rawPayload.numberOfCages,
      'numberOfCages',
      'Number of Cages',
      errors
    );
    const weight = cleanStr(rawPayload.weight);
    const manufacturingDate = parseOptionalDateIso(
      rawPayload.manufacturingDate,
      'manufacturingDate',
      'Manufacturing date',
      errors
    );
    const expiryDate = parseOptionalDateIso(
      rawPayload.expiryDate,
      'expiryDate',
      'Expiry date',
      errors
    );
    const productType = cleanStr(rawPayload.productType);
    const description = cleanStr(rawPayload.description);

    if (productType && !['Feed', 'Supplement'].includes(productType)) {
      errors.push({ field: 'productType', message: 'Product type must be Feed or Supplement' });
    }

    if (errors.length > 0) {
      throw new AppError('Validation failed for product fields', 400, errors);
    }

    return {
      productName,
      productBrand,
      numberOfKgs,
      numberOfCages,
      price,
      weight,
      manufacturingDate,
      expiryDate,
      productType,
      description,
    };
  }

  throw new AppError(`Unsupported update category: ${category}`, 400);
}

async function assignGeneratedId(category) {
  if (category === 'milk_product') {
    return generateEntityId('MPD');
  }
  if (category === 'farmer') {
    return generateUniqueFiveDigitId(Farmer, 'farmerId', PendingUpdate, 'farmer');
  }
  if (category === 'animal') {
    return generateUniqueFiveDigitId(Animal, 'animalId', PendingUpdate, 'animal');
  }
  if (category === 'medicine') {
    return generateEntityId('MED');
  }
  if (category === 'feed_product') {
    return generateEntityId('FSP');
  }
  throw new AppError(`Unsupported update category: ${category}`, 400);
}

async function persistApprovedRecord(pendingDoc, mergedPayload, imageUrl, imageStorage) {
  const { category, generatedId } = pendingDoc;

  if (category === 'milk_product') {
    const created = await MilkProduct.create({
      productId: generatedId || generateEntityId('MPD'),
      productName: mergedPayload.productName || '',
      productBrand: mergedPayload.productBrand || '',
      weight: mergedPayload.weight || '',
      description: mergedPayload.description || '',
      manufacturingDate: mergedPayload.manufacturingDate
        ? new Date(mergedPayload.manufacturingDate)
        : null,
      expiryDate: mergedPayload.expiryDate ? new Date(mergedPayload.expiryDate) : null,
      price: mergedPayload.price !== undefined ? mergedPayload.price : null,
      imageUrl,
      ...(imageStorage ? { imageStorage } : {}),
    });
    return { entityId: created.productId, record: created.toObject() };
  }

  if (category === 'farmer') {
    const created = await createWithUniqueFiveDigitId(Farmer, 'farmerId', {
      farmerId: generatedId,
      farmerName: mergedPayload.farmerName,
      phoneNumber: mergedPayload.phoneNumber,
      village: mergedPayload.village,
      address: mergedPayload.address || '',
      imageUrl,
    });
    return { entityId: created.farmerId, record: created.toObject() };
  }

  if (category === 'animal') {
    let linkedFarmer = null;
    if (mergedPayload.farmerName && mergedPayload.mobileNumber) {
      linkedFarmer = await Farmer.findOne({
        farmerName: { $regex: new RegExp(`^${escapeRegex(mergedPayload.farmerName)}$`, 'i') },
        phoneNumber: mergedPayload.mobileNumber,
      }).lean();
    }

    const created = await createWithUniqueFiveDigitId(Animal, 'animalId', {
      animalId: generatedId,
      farmerName: mergedPayload.farmerName,
      mobileNumber: mergedPayload.mobileNumber,
      animalType: mergedPayload.animalType || 'Cow',
      animalName: mergedPayload.animalName || '',
      breed: mergedPayload.breed || '',
      ...(mergedPayload.age !== undefined ? { age: mergedPayload.age } : {}),
      ...(mergedPayload.gender !== undefined ? { gender: mergedPayload.gender } : {}),
      ...(linkedFarmer?._id ? { farmerId: linkedFarmer._id } : {}),
      village: mergedPayload.village || linkedFarmer?.village || '',
      imageUrl,
    });
    return { entityId: created.animalId, record: created.toObject() };
  }

  if (category === 'medicine') {
    const orderNumber = await generateUniqueOrderNumber(Medicine);
    const created = await Medicine.create({
      medicineId: generatedId || generateEntityId('MED'),
      medicineName: mergedPayload.medicineName || '',
      brandName: mergedPayload.brandName || '',
      expiryDate: mergedPayload.expiryDate ? new Date(mergedPayload.expiryDate) : null,
      manufacturingDate: mergedPayload.manufacturingDate
        ? new Date(mergedPayload.manufacturingDate)
        : null,
      cost: mergedPayload.cost !== undefined ? mergedPayload.cost : null,
      orderNumber,
      description: mergedPayload.description || '',
      medicineType: mergedPayload.medicineType || '',
      imageUrl,
      ...(imageStorage ? { imageStorage } : {}),
    });
    return { entityId: created.medicineId, record: created.toObject() };
  }

  if (category === 'feed_product') {
    const created = await FeedAndSupplement.create({
      productId: generatedId || generateEntityId('FSP'),
      productName: mergedPayload.productName || '',
      productBrand: mergedPayload.productBrand || '',
      numberOfKgs:
        mergedPayload.numberOfKgs !== undefined ? mergedPayload.numberOfKgs : null,
      numberOfCages:
        mergedPayload.numberOfCages !== undefined ? mergedPayload.numberOfCages : null,
      price: mergedPayload.price !== undefined ? mergedPayload.price : null,
      weight: mergedPayload.weight || '',
      manufacturingDate: mergedPayload.manufacturingDate
        ? new Date(mergedPayload.manufacturingDate)
        : null,
      expiryDate: mergedPayload.expiryDate ? new Date(mergedPayload.expiryDate) : null,
      productType: mergedPayload.productType || '',
      description: mergedPayload.description || '',
      imageUrl,
      ...(imageStorage ? { imageStorage } : {}),
    });
    return { entityId: created.productId, record: created.toObject() };
  }

  throw new AppError(`Unsupported update category: ${category}`, 400);
}

export async function listUpdates(req, res, next) {
  try {
    assertDatabaseConnected();

    const statusFilter =
      typeof req.query?.status === 'string' && req.query.status.trim()
        ? req.query.status.trim()
        : 'pending';

    const query = statusFilter === 'all' ? {} : { status: statusFilter };

    const [updates, pendingCount] = await Promise.all([
      PendingUpdate.find(query).sort({ createdAt: -1 }).lean(),
      PendingUpdate.countDocuments({ status: 'pending' }),
    ]);

    res.status(200).json({
      status: 'ok',
      count: updates.length,
      pendingCount,
      data: updates,
    });
  } catch (error) {
    next(error);
  }
}

export async function createPendingUpdate(req, res, next) {
  try {
    assertDatabaseConnected();

    const { category, payload, imageUrl, imageStorage, source } = req.body || {};
    if (!UPDATE_CATEGORIES.includes(category)) {
      throw new AppError(
        `Invalid category. Must be one of: ${UPDATE_CATEGORIES.join(', ')}`,
        400
      );
    }

    assertSafeImageUrl(imageUrl);

    const validatedPayload = validateCategoryPayload(category, payload || {});
    const generatedId = await assignGeneratedId(category);
    const normalizedStorage = normalizeImageStorage(imageStorage);

    const pending = await PendingUpdate.create({
      category,
      generatedId,
      payload: validatedPayload,
      imageUrl: typeof imageUrl === 'string' ? imageUrl.trim() : '',
      ...(normalizedStorage ? { imageStorage: normalizedStorage } : {}),
      status: 'pending',
      source: typeof source === 'string' && source.trim() ? source.trim() : 'mcp',
    });

    res.status(201).json({
      status: 'ok',
      message: `Pending ${category} record submitted to Updates for owner approval`,
      data: pending,
    });
  } catch (error) {
    next(error);
  }
}

export async function updatePendingUpdate(req, res, next) {
  try {
    assertDatabaseConnected();

    const updateId = String(req.params.updateId || '').trim();
    const existing = await PendingUpdate.findOne({ updateId, status: 'pending' });

    if (!existing) {
      throw new AppError(`Pending update '${updateId}' not found or already processed`, 404);
    }

    const body = req.body || {};
    assertSafeImageUrl(body.imageUrl);

    const mergedPayload = body.payload
      ? validateCategoryPayload(existing.category, { ...existing.payload, ...body.payload })
      : existing.payload;

    const nextImageUrl =
      body.imageUrl !== undefined
        ? typeof body.imageUrl === 'string'
          ? body.imageUrl.trim()
          : ''
        : existing.imageUrl;

    if (body.imageUrl === '') {
      existing.imageStorage = undefined;
    } else if (body.imageStorage !== undefined) {
      existing.imageStorage = normalizeImageStorage(body.imageStorage);
    }

    existing.payload = mergedPayload;
    existing.imageUrl = nextImageUrl;
    existing.updatedAt = new Date();
    await existing.save();

    res.status(200).json({
      status: 'ok',
      message: 'Pending update saved',
      data: existing,
    });
  } catch (error) {
    next(error);
  }
}

export async function approvePendingUpdate(req, res, next) {
  try {
    assertDatabaseConnected();

    const updateId = String(req.params.updateId || '').trim();

    // Atomically claim the pending update to prevent duplicate approvals on concurrent/repeated clicks
    const locked = await PendingUpdate.findOneAndUpdate(
      { updateId, status: 'pending' },
      { $set: { status: 'processing', updatedAt: new Date() } },
      { new: true }
    );

    if (!locked) {
      const existingAny = await PendingUpdate.findOne({ updateId }).lean();
      if (existingAny && existingAny.status === 'approved') {
        throw new AppError(`Update '${updateId}' has already been approved`, 409);
      }
      throw new AppError(`Pending update '${updateId}' not found`, 404);
    }

    try {
      const body = req.body || {};
      assertSafeImageUrl(body.imageUrl);

      const mergedPayload = validateCategoryPayload(locked.category, {
        ...locked.payload,
        ...(body.payload || {}),
      });

      const finalImageUrl =
        body.imageUrl !== undefined
          ? typeof body.imageUrl === 'string'
            ? body.imageUrl.trim()
            : ''
          : locked.imageUrl || '';

      const finalImageStorage =
        finalImageUrl === ''
          ? undefined
          : body.imageStorage !== undefined
          ? normalizeImageStorage(body.imageStorage)
          : locked.imageStorage;

      const { entityId, record } = await persistApprovedRecord(
        locked,
        mergedPayload,
        finalImageUrl,
        finalImageStorage
      );

      locked.payload = mergedPayload;
      locked.imageUrl = finalImageUrl;
      locked.imageStorage = finalImageStorage;
      locked.status = 'approved';
      locked.approvedEntityId = entityId;
      locked.approvedAt = new Date();
      locked.updatedAt = new Date();
      await locked.save();

      res.status(200).json({
        status: 'ok',
        message: `${locked.category} approved and saved permanently`,
        data: {
          update: locked.toObject(),
          approvedRecord: record,
        },
      });
    } catch (innerError) {
      // Revert lock to pending so the owner can fix validation errors and retry
      await PendingUpdate.updateOne(
        { updateId, status: 'processing' },
        { $set: { status: 'pending', updatedAt: new Date() } }
      );
      throw innerError;
    }
  } catch (error) {
    next(error);
  }
}

export async function cancelPendingUpdate(req, res, next) {
  try {
    assertDatabaseConnected();

    const updateId = String(req.params.updateId || '').trim();
    const cancelled = await PendingUpdate.findOneAndUpdate(
      { updateId, status: 'pending' },
      { $set: { status: 'cancelled', updatedAt: new Date() } },
      { new: true }
    ).lean();

    if (!cancelled) {
      throw new AppError(`Pending update '${updateId}' not found or already processed`, 404);
    }

    res.status(200).json({
      status: 'ok',
      message: 'Pending update cancelled',
      data: cancelled,
    });
  } catch (error) {
    next(error);
  }
}
