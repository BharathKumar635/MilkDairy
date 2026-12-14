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

export const PRODUCT_FIELDS =
  '_id productId productName productBrand numberOfCages numberOfKgs price weight manufacturingDate expiryDate productType description imageUrl imageStorage idempotencyKey createdAt';

export async function createFeedProductRecord(body = {}) {
  const errors = [];
  const productName = cleanStr(body.productName);
  const rawBrand = body.productBrand !== undefined ? body.productBrand : body.brandName;
  const productBrand = cleanStr(rawBrand);
  const weight = cleanStr(body.weight !== undefined ? body.weight : body.netQuantity);
  const description = cleanStr(body.description);
  const idempotencyKey = cleanStr(body.idempotencyKey) || undefined;

  const productType = cleanStr(body.productType);
  if (productType && !['Feed', 'Supplement'].includes(productType)) {
    errors.push({ field: 'productType', message: 'Product type must be Feed or Supplement' });
  }

  const rawPrice = body.price !== undefined ? body.price : body.cost;
  const price = parseOptionalNumberField(rawPrice, 'price', 'Product price', errors);
  const numberOfKgs = parseOptionalNumberField(
    body.numberOfKgs,
    'numberOfKgs',
    'Number of KGs',
    errors
  );
  const numberOfCages = parseOptionalNumberField(
    body.numberOfCages,
    'numberOfCages',
    'Number of Cages',
    errors
  );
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
    throw new AppError('Validation failed for cow product creation', 400, errors);
  }

  if (idempotencyKey) {
    const existing = await FeedAndSupplement.findOne(
      { idempotencyKey },
      PRODUCT_FIELDS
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
    created = await FeedAndSupplement.create({
      productId: generateEntityId('FSP'),
      productName,
      productBrand,
      numberOfKgs: numberOfKgs ?? null,
      numberOfCages: numberOfCages ?? null,
      price: price ?? null,
      weight,
      manufacturingDate: manufacturingDate ?? null,
      expiryDate: expiryDate ?? null,
      productType,
      description,
      imageUrl,
      ...(imageStorage ? { imageStorage } : {}),
      ...(idempotencyKey ? { idempotencyKey } : {}),
    });
  } catch (err) {
    if (err?.code === 11000 && idempotencyKey) {
      const existing = await FeedAndSupplement.findOne(
        { idempotencyKey },
        PRODUCT_FIELDS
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

  const verified = await FeedAndSupplement.findOne(
    { productId: created.productId },
    PRODUCT_FIELDS
  ).lean();

  if (!verified) {
    throw new AppError('Cow product verification failed after save', 500);
  }

  return {
    record: verified,
    idempotentReplay: false,
    verifiedPersisted: true,
  };
}

export async function createFeedProduct(req, res, next) {
  try {
    assertDatabaseConnected();
    const result = await createFeedProductRecord(req.body || {});
    res.status(result.idempotentReplay ? 200 : 201).json({
      status: 'ok',
      message: result.idempotentReplay
        ? 'Existing cow product returned (idempotent replay)'
        : 'Cow product created and verified successfully',
      idempotentReplay: result.idempotentReplay,
      verifiedPersisted: result.verifiedPersisted,
      data: result.record,
    });
  } catch (error) {
    next(error);
  }
}

export async function listFeedProducts(req, res, next) {
  try {
    assertDatabaseConnected();

    const search = typeof req.query?.search === 'string' ? req.query.search.trim() : '';
    const query = {};

    if (search) {
      const regex = new RegExp(escapeRegex(search), 'i');
      query.$or = [
        { productName: regex },
        { productBrand: regex },
        { productId: regex },
      ];
    }

    const products = await FeedAndSupplement.find(query, PRODUCT_FIELDS)
      .sort({ createdAt: -1, productName: 1 })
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

export async function getFeedProductById(req, res, next) {
  try {
    assertDatabaseConnected();

    const rawId = cleanStr(req.params.productId);
    const product = await FeedAndSupplement.findOne(
      buildIdFilter('productId', rawId),
      PRODUCT_FIELDS
    ).lean();
    if (!product) {
      throw new AppError(`Cow product with ID '${rawId}' not found`, 404);
    }

    res.status(200).json({
      status: 'ok',
      data: product,
    });
  } catch (error) {
    next(error);
  }
}

export async function updateFeedProduct(req, res, next) {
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

    if (body.productType !== undefined) {
      const cleanType = cleanStr(body.productType);
      if (cleanType && !['Feed', 'Supplement'].includes(cleanType)) {
        errors.push({ field: 'productType', message: 'Product type must be Feed or Supplement' });
      } else {
        updates.productType = cleanType;
      }
    }

    const rawPrice = body.price !== undefined ? body.price : body.cost;
    const price = parseOptionalNumberField(rawPrice, 'price', 'Product price', errors);
    if (price !== undefined) updates.price = price;

    const numberOfKgs = parseOptionalNumberField(
      body.numberOfKgs,
      'numberOfKgs',
      'Number of KGs',
      errors
    );
    if (numberOfKgs !== undefined) updates.numberOfKgs = numberOfKgs;

    const numberOfCages = parseOptionalNumberField(
      body.numberOfCages,
      'numberOfCages',
      'Number of Cages',
      errors
    );
    if (numberOfCages !== undefined) updates.numberOfCages = numberOfCages;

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
      throw new AppError('Validation failed for product update', 400, errors);
    }

    if (Object.keys(updates).length === 0) {
      throw new AppError('At least one updatable product field is required', 400);
    }

    const updated = await FeedAndSupplement.findOneAndUpdate(
      buildIdFilter('productId', rawId),
      { $set: updates },
      { new: true, runValidators: true, projection: PRODUCT_FIELDS }
    ).lean();

    if (!updated) {
      throw new AppError(`Cow product with ID '${rawId}' not found`, 404);
    }

    res.status(200).json({
      status: 'ok',
      message: 'Cow product updated successfully',
      data: updated,
    });
  } catch (error) {
    next(error);
  }
}

export async function deleteFeedProduct(req, res, next) {
  try {
    assertDatabaseConnected();
    assertDeleteConfirmed(req);

    const rawId = cleanStr(req.params.productId);
    const existing = await FeedAndSupplement.findOne(
      buildIdFilter('productId', rawId),
      PRODUCT_FIELDS
    ).lean();

    if (!existing) {
      throw new AppError(`Cow product with ID '${rawId}' not found`, 404);
    }

    await FeedAndSupplement.deleteOne({ _id: existing._id });
    const stillExists = await FeedAndSupplement.exists({ _id: existing._id });
    if (stillExists) {
      throw new AppError(`Failed to delete cow product '${rawId}'`, 500);
    }

    await cleanupUnreferencedLocalImage(existing.imageUrl, [
      MilkProduct,
      FeedAndSupplement,
      Medicine,
      PendingUpdate,
    ]);

    res.status(200).json({
      status: 'ok',
      message: `Cow product '${existing.productName || existing.productId}' deleted permanently`,
      deleted: true,
      verifiedDeleted: true,
      data: existing,
    });
  } catch (error) {
    next(error);
  }
}
