import {
  Doctor,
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
  return typeof val === 'string' ? val.trim() : val;
}

function validateCategoryPayload(category, rawPayload = {}) {
  const errors = [];

  if (category === 'doctor') {
    const doctorName = cleanStr(rawPayload.doctorName) || '';
    const phoneNumber = cleanStr(rawPayload.phoneNumber) || '';
    const professionalDetails = cleanStr(rawPayload.professionalDetails) || '';

    if (doctorName.length < 2) {
      errors.push({ field: 'doctorName', message: 'Doctor name must be at least 2 characters' });
    }
    if (!/^[0-9+\-\s()]{7,20}$/.test(phoneNumber)) {
      errors.push({ field: 'phoneNumber', message: 'Valid doctor phone number is required' });
    }

    if (errors.length > 0) {
      throw new AppError('Validation failed for pending doctor', 400, errors);
    }

    return { doctorName, phoneNumber, professionalDetails };
  }

  if (category === 'farmer') {
    const farmerName = cleanStr(rawPayload.farmerName) || '';
    const phoneNumber = cleanStr(rawPayload.phoneNumber) || '';
    const village = cleanStr(rawPayload.village) || '';
    const address = cleanStr(rawPayload.address) || '';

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
    const farmerName = cleanStr(rawPayload.farmerName) || '';
    const mobileNumber = cleanStr(rawPayload.mobileNumber) || '';
    const animalType = cleanStr(rawPayload.animalType) || 'Cow';
    const animalName = cleanStr(rawPayload.animalName) || '';
    const breed = cleanStr(rawPayload.breed) || '';
    const village = cleanStr(rawPayload.village) || '';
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
    const medicineName = cleanStr(rawPayload.medicineName) || '';
    const brandName = cleanStr(rawPayload.brandName) || '';
    const expiryDateRaw = cleanStr(rawPayload.expiryDate) || '';
    const cost = Number(rawPayload.cost);
    const description = cleanStr(rawPayload.description) || '';
    const medicineType = cleanStr(rawPayload.medicineType) || 'General';

    if (medicineName.length < 2) {
      errors.push({ field: 'medicineName', message: 'Medicine name is required' });
    }
    if (brandName.length < 2) {
      errors.push({ field: 'brandName', message: 'Medicine brand name is required' });
    }
    const parsedDate = new Date(expiryDateRaw);
    if (!expiryDateRaw || Number.isNaN(parsedDate.getTime())) {
      errors.push({ field: 'expiryDate', message: 'Valid expiry date is required' });
    }
    if (rawPayload.cost === undefined || rawPayload.cost === '' || Number.isNaN(cost) || cost < 0) {
      errors.push({ field: 'cost', message: 'Valid non-negative cost is required' });
    }

    if (errors.length > 0) {
      throw new AppError('Validation failed for pending medicine', 400, errors);
    }

    return {
      medicineName,
      brandName,
      expiryDate: parsedDate.toISOString(),
      cost,
      description,
      medicineType,
    };
  }

  if (category === 'feed_product') {
    const productName = cleanStr(rawPayload.productName) || '';
    const productBrand = cleanStr(rawPayload.productBrand) || '';
    const numberOfCages = Number(rawPayload.numberOfCages);
    const price = Number(rawPayload.price);
    const productType = cleanStr(rawPayload.productType) || 'Feed';
    const description = cleanStr(rawPayload.description) || '';

    if (productName.length < 2) {
      errors.push({ field: 'productName', message: 'Product name is required' });
    }
    if (productBrand.length < 2) {
      errors.push({ field: 'productBrand', message: 'Product brand is required' });
    }
    if (
      rawPayload.numberOfCages === undefined ||
      rawPayload.numberOfCages === '' ||
      Number.isNaN(numberOfCages) ||
      numberOfCages < 0
    ) {
      errors.push({
        field: 'numberOfCages',
        message: 'Valid non-negative Number of Cages is required',
      });
    }
    if (rawPayload.price === undefined || rawPayload.price === '' || Number.isNaN(price) || price < 0) {
      errors.push({ field: 'price', message: 'Valid non-negative price is required' });
    }
    if (!['Feed', 'Supplement'].includes(productType)) {
      errors.push({ field: 'productType', message: 'Product type must be Feed or Supplement' });
    }

    if (errors.length > 0) {
      throw new AppError('Validation failed for pending feed/product', 400, errors);
    }

    return {
      productName,
      productBrand,
      numberOfCages,
      price,
      productType,
      description,
    };
  }

  throw new AppError(`Unsupported update category: ${category}`, 400);
}

async function assignGeneratedId(category) {
  if (category === 'doctor') {
    return generateUniqueFiveDigitId(Doctor, 'doctorId', PendingUpdate, 'doctor');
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

async function persistApprovedRecord(pendingDoc, mergedPayload, imageUrl) {
  const { category, generatedId } = pendingDoc;

  if (category === 'doctor') {
    const created = await createWithUniqueFiveDigitId(Doctor, 'doctorId', {
      doctorId: generatedId,
      doctorName: mergedPayload.doctorName,
      phoneNumber: mergedPayload.phoneNumber,
      professionalDetails: mergedPayload.professionalDetails || '',
      imageUrl,
    });
    return { entityId: created.doctorId, record: created.toObject() };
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
      medicineName: mergedPayload.medicineName,
      brandName: mergedPayload.brandName,
      expiryDate: new Date(mergedPayload.expiryDate),
      cost: mergedPayload.cost,
      orderNumber,
      description: mergedPayload.description || '',
      medicineType: mergedPayload.medicineType || 'General',
      imageUrl,
    });
    return { entityId: created.medicineId, record: created.toObject() };
  }

  if (category === 'feed_product') {
    const created = await FeedAndSupplement.create({
      productId: generatedId || generateEntityId('FSP'),
      productName: mergedPayload.productName,
      productBrand: mergedPayload.productBrand,
      numberOfCages: mergedPayload.numberOfCages,
      price: mergedPayload.price,
      productType: mergedPayload.productType || 'Feed',
      description: mergedPayload.description || '',
      imageUrl,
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

    const { category, payload, imageUrl, source } = req.body || {};
    if (!UPDATE_CATEGORIES.includes(category)) {
      throw new AppError(
        `Invalid category. Must be one of: ${UPDATE_CATEGORIES.join(', ')}`,
        400
      );
    }

    const validatedPayload = validateCategoryPayload(category, payload || {});
    const generatedId = await assignGeneratedId(category);

    const pending = await PendingUpdate.create({
      category,
      generatedId,
      payload: validatedPayload,
      imageUrl: typeof imageUrl === 'string' ? imageUrl.trim() : '',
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
    const mergedPayload = body.payload
      ? validateCategoryPayload(existing.category, { ...existing.payload, ...body.payload })
      : existing.payload;

    const nextImageUrl =
      body.imageUrl !== undefined
        ? typeof body.imageUrl === 'string'
          ? body.imageUrl.trim()
          : ''
        : existing.imageUrl;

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

      const { entityId, record } = await persistApprovedRecord(locked, mergedPayload, finalImageUrl);

      locked.payload = mergedPayload;
      locked.imageUrl = finalImageUrl;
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
