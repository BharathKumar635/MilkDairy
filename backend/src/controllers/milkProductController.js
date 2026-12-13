import MilkProduct from '../models/MilkProduct.js';
import { AppError } from '../middleware/errorHandler.js';
import { assertDatabaseConnected, escapeRegex } from '../utils/controllerHelpers.js';

const MILK_PRODUCT_FIELDS =
  'productId productName manufacturingDate expiryDate price imageUrl imageStorage createdAt';

function cleanStr(val) {
  if (val === null || val === undefined) return '';
  return typeof val === 'string' ? val.trim() : String(val).trim();
}

export async function listMilkProducts(req, res, next) {
  try {
    assertDatabaseConnected();

    const search = typeof req.query?.search === 'string' ? req.query.search.trim() : '';
    const query = {};

    if (search) {
      const pattern = new RegExp(escapeRegex(search), 'i');
      query.$or = [{ productName: pattern }, { productId: pattern }];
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

    const productId = cleanStr(req.params.productId);
    const product = await MilkProduct.findOne({ productId }, MILK_PRODUCT_FIELDS).lean();
    if (!product) {
      throw new AppError(`Milk product with ID '${productId}' not found`, 404);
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

    const productId = cleanStr(req.params.productId);
    const body = req.body || {};
    const updates = {};
    const errors = [];

    if (body.productName !== undefined) updates.productName = cleanStr(body.productName);

    const rawPrice = body.price !== undefined ? body.price : body.cost;
    if (rawPrice !== undefined) {
      if (rawPrice === null || rawPrice === '') {
        updates.price = null;
      } else {
        const num = Number(rawPrice);
        if (Number.isNaN(num) || !Number.isFinite(num) || num < 0) {
          errors.push({ field: 'price', message: 'Milk product price must be a non-negative number' });
        } else {
          updates.price = num;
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
      throw new AppError('Validation failed for milk product update', 400, errors);
    }

    if (Object.keys(updates).length === 0) {
      throw new AppError('At least one updatable milk product field is required', 400);
    }

    const updated = await MilkProduct.findOneAndUpdate(
      { productId },
      { $set: updates },
      { new: true, runValidators: true, projection: MILK_PRODUCT_FIELDS }
    ).lean();

    if (!updated) {
      throw new AppError(`Milk product with ID '${productId}' not found`, 404);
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
