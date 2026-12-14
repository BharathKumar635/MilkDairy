import { FeedAndSupplement, Medicine, MilkProduct, PendingUpdate } from '../models/index.js';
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
import { generateEntityId } from '../utils/idGenerator.js';

export const MILK_PRODUCT_FIELDS =
  '_id productId productName productBrand weight description manufacturingDate expiryDate price imageUrl imageStorage idempotencyKey createdAt';

export async function createMilkProductPayload(body = {}) {
  const errors = [];
  const productName = cleanStr(body.productName);
  const productBrand = cleanStr(
    body.productBrand !== undefined ? body.productBrand : body.brandName
  );
  const weight = cleanStr(body.weight !== undefined ? body.weight : body.netQuantity);
  const description = cleanStr(body.description);
  const idempotencyKey = cleanStr(body.idempotencyKey) || undefined;

  const rawPrice = body.price !== undefined ? body.price : body.cost;
  const price = parseOptionalNumberField(rawPrice, 'price', 'Milk product price', errors);
  const manufacturingDate = parseOptionalDateField(
    body.manufacturingDate,
    'manufacturingDate',
    'Manufacturing date',
    errors
  );
  const expiryDate = parseOptionalDateField(
    body.expiryDate,
    'expiryDate',
    'Expiry date',
    errors
  );

  if (errors.length > 0) {
    throw new AppError('Validation failed for milk product creation', 400, errors);
  }

  return {
    productName,
    productBrand,
    weight,
    description,
    price: price ?? null,
    manufacturingDate: manufacturingDate ?? null,
    expiryDate: expiryDate ?? null,
    idempotencyKey,
  };
}

export async function createMilkProductRecord(body = {}) {
  const fields = await createMilkProductPayload(body);

  if (fields.idempotencyKey) {
    const existing = await MilkProduct.findOne(
      { idempotencyKey: fields.idempotencyKey },
      MILK_PRODUCT_FIELDS
    ).lean();
    if (existing) {
      return {
        record: existing,
        idempotentReplay: true,
        verifiedPersisted: true,
      };
    }
  }

  const { imageUrl, imageStorage } = await resolveImageFieldsFromBody(body);

  let created;
  try {
    created = await MilkProduct.create({
      productId: generateEntityId('MPD'),
      productName: fields.productName,
      productBrand: fields.productBrand,
      weight: fields.weight,
      description: fields.description,
      manufacturingDate: fields.manufacturingDate,
      expiryDate: fields.expiryDate,
      price: fields.price,
      imageUrl,
      ...(imageStorage ? { imageStorage } : {}),
      ...(fields.idempotencyKey ? { idempotencyKey: fields.idempotencyKey } : {}),
    });
  } catch (err) {
    if (err?.code === 11000 && fields.idempotencyKey) {
      const existing = await MilkProduct.findOne(
        { idempotencyKey: fields.idempotencyKey },
        MILK_PRODUCT_FIELDS
      ).lean();
      if (existing) {
        return {
          record: existing,
          idempotentReplay: true,
          verifiedPersisted: true,
        };
      }
    }
    throw err;
  }

  const verified = await MilkProduct.findOne(
    { productId: created.productId },
    MILK_PRODUCT_FIELDS
  ).lean();

  if (!verified) {
    throw new AppError('Milk product verification failed after save', 500);
  }

  return {
    record: verified,
    idempotentReplay: false,
    verifiedPersisted: true,
  };
}

export async function createMilkProduct(req, res, next) {
  try {
    assertDatabaseConnected();
    const result = await createMilkProductRecord(req.body || {});
    res.status(result.idempotentReplay ? 200 : 201).json({
      status: 'ok',
      message: result.idempotentReplay
        ? 'Existing milk product returned (idempotent replay)'
        : 'Milk product created and verified successfully',
      idempotentReplay: result.idempotentReplay,
      verifiedPersisted: result.verifiedPersisted,
      data: result.record,
    });
  } catch (error) {
    next(error);
  }
}

export async function listMilkProducts(req, res, next) {
  try {
    assertDatabaseConnected();

    const search = typeof req.query?.search === 'string' ? req.query.search.trim() : '';
    const query = {};

    if (search) {
      const pattern = new RegExp(escapeRegex(search), 'i');
      query.$or = [{ productName: pattern }, { productBrand: pattern }, { productId: pattern }];
    }

    const products = await MilkProduct.find(query, MILK_PRODUCT_FIELDS)
      .sort({ createdAt: -1 })
      .lean();

    res.status(200).json({
      status: 'ok',
      count: products.length,
      data: products,
    });
  } catch (error) {
    next(error);
  }
}

export async function getMilkProductById(req, res, next) {
  try {
    assertDatabaseConnected();

    const rawId = cleanStr(req.params.productId);
    const product = await MilkProduct.findOne(
      buildIdFilter('productId', rawId),
      MILK_PRODUCT_FIELDS
    ).lean();
    if (!product) {
      throw new AppError(`Milk product with ID '${rawId}' not found`, 404);
    }

    res.status(200).json({
      status: 'ok',
      data: product,
    });
  } catch (error) {
    next(error);
  }
}

export async function updateMilkProduct(req, res, next) {
  try {
    assertDatabaseConnected();

    const rawId = cleanStr(req.params.productId);
    const body = req.body || {};
    const updates = {};
    const errors = [];

    if (body.productName !== undefined) updates.productName = cleanStr(body.productName);
    const rawBrand = body.productBrand !== undefined ? body.productBrand : body.brandName;
    if (rawBrand !== undefined) updates.productBrand = cleanStr(rawBrand);
    const rawWeight = body.weight !== undefined ? body.weight : body.netQuantity;
    if (rawWeight !== undefined) updates.weight = cleanStr(rawWeight);
    if (body.description !== undefined) updates.description = cleanStr(body.description);

    const rawPrice = body.price !== undefined ? body.price : body.cost;
    const parsedPrice = parseOptionalNumberField(rawPrice, 'price', 'Milk product price', errors);
    if (parsedPrice !== undefined) updates.price = parsedPrice;

    const mfd = parseOptionalDateField(
      body.manufacturingDate,
      'manufacturingDate',
      'Manufacturing date',
      errors
    );
    if (mfd !== undefined) updates.manufacturingDate = mfd;

    const exp = parseOptionalDateField(body.expiryDate, 'expiryDate', 'Expiry date', errors);
    if (exp !== undefined) updates.expiryDate = exp;

    if (body.imageUrl !== undefined || body.sourceImageUrl !== undefined) {
      const resolved = await resolveImageFieldsFromBody(body);
      updates.imageUrl = resolved.imageUrl;
      updates.imageStorage = resolved.imageUrl === '' ? null : resolved.imageStorage;
    }

    if (errors.length > 0) {
      throw new AppError('Validation failed for milk product update', 400, errors);
    }

    if (Object.keys(updates).length === 0) {
      throw new AppError('At least one updatable milk product field is required', 400);
    }

    const updated = await MilkProduct.findOneAndUpdate(
      buildIdFilter('productId', rawId),
      { $set: updates },
      { new: true, runValidators: true, projection: MILK_PRODUCT_FIELDS }
    ).lean();

    if (!updated) {
      throw new AppError(`Milk product with ID '${rawId}' not found`, 404);
    }

    res.status(200).json({
      status: 'ok',
      message: 'Milk product updated successfully',
      data: updated,
    });
  } catch (error) {
    next(error);
  }
}

export async function deleteMilkProduct(req, res, next) {
  try {
    assertDatabaseConnected();
    assertDeleteConfirmed(req);

    const rawId = cleanStr(req.params.productId);
    const existing = await MilkProduct.findOne(
      buildIdFilter('productId', rawId),
      MILK_PRODUCT_FIELDS
    ).lean();

    if (!existing) {
      throw new AppError(`Milk product with ID '${rawId}' not found`, 404);
    }

    await MilkProduct.deleteOne({ _id: existing._id });
    const stillExists = await MilkProduct.exists({ _id: existing._id });
    if (stillExists) {
      throw new AppError(`Failed to delete milk product '${rawId}'`, 500);
    }

    await cleanupUnreferencedLocalImage(existing.imageUrl, [
      MilkProduct,
      FeedAndSupplement,
      Medicine,
      PendingUpdate,
    ]);

    res.status(200).json({
      status: 'ok',
      message: `Milk product '${existing.productName || existing.productId}' deleted permanently`,
      deleted: true,
      verifiedDeleted: true,
      data: existing,
    });
  } catch (error) {
    next(error);
  }
}
