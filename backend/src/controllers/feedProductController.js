import { FeedAndSupplement } from '../models/index.js';
import { AppError } from '../middleware/errorHandler.js';
import { assertDatabaseConnected, escapeRegex } from '../utils/controllerHelpers.js';

const PRODUCT_FIELDS =
  'productId productName productBrand numberOfCages numberOfKgs price weight manufacturingDate expiryDate productType description imageUrl imageStorage createdAt';

function cleanStr(val) {
  if (val === null || val === undefined) return '';
  return typeof val === 'string' ? val.trim() : String(val).trim();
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

    const productId = cleanStr(req.params.productId);
    const product = await FeedAndSupplement.findOne({ productId }, PRODUCT_FIELDS).lean();
    if (!product) {
      throw new AppError(`Feed/Product with ID '${productId}' not found`, 404);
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

    const productId = cleanStr(req.params.productId);
    const body = req.body || {};
    const updates = {};
    const errors = [];

    if (body.productName !== undefined) updates.productName = cleanStr(body.productName);

    const rawBrand = body.productBrand !== undefined ? body.productBrand : body.brandName;
    if (rawBrand !== undefined) updates.productBrand = cleanStr(rawBrand);

    if (body.weight !== undefined) updates.weight = cleanStr(body.weight);
    if (body.description !== undefined) updates.description = cleanStr(body.description);

    if (body.productType !== undefined) {
      const cleanType = cleanStr(body.productType);
      if (cleanType && !['Feed', 'Supplement'].includes(cleanType)) {
        errors.push({ field: 'productType', message: 'Product type must be Feed or Supplement' });
      } else {
        updates.productType = cleanType;
      }
    }

    for (const [field, label] of [
      ['price', 'Product price'],
      ['numberOfKgs', 'Number of KGs'],
      ['numberOfCages', 'Number of Cages'],
    ]) {
      const rawVal = field === 'price' && body.price === undefined ? body.cost : body[field];
      if (rawVal !== undefined) {
        if (rawVal === null || rawVal === '') {
          updates[field] = null;
        } else {
          const num = Number(rawVal);
          if (Number.isNaN(num) || !Number.isFinite(num) || num < 0) {
            errors.push({ field, message: `${label} must be a non-negative number` });
          } else {
            updates[field] = num;
          }
        }
      }
    }

    for (const [field, label] of [
      ['manufacturingDate', 'Manufacturing date'],
      ['expiryDate', 'Expiry date'],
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
      throw new AppError('Validation failed for product update', 400, errors);
    }

    if (Object.keys(updates).length === 0) {
      throw new AppError('At least one updatable product field is required', 400);
    }

    const updated = await FeedAndSupplement.findOneAndUpdate(
      { productId },
      { $set: updates },
      { new: true, runValidators: true, projection: PRODUCT_FIELDS }
    ).lean();

    if (!updated) {
      throw new AppError(`Feed/Product with ID '${productId}' not found`, 404);
    }

    res.status(200).json({
      status: 'ok',
      message: 'Product updated successfully',
      data: updated,
    });
  } catch (error) {
    next(error);
  }
}
