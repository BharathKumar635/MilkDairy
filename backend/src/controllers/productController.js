import { FeedAndSupplement, Medicine, MilkProduct, PendingUpdate } from '../models/index.js';
import { AppError } from '../middleware/errorHandler.js';
import {
  assertDatabaseConnected,
  assertDeleteConfirmed,
  buildIdFilter,
  cleanStr,
  cleanupUnreferencedLocalImage,
  escapeRegex,
} from '../utils/controllerHelpers.js';
import {
  MILK_PRODUCT_FIELDS,
  createMilkProductRecord,
} from './milkProductController.js';
import {
  PRODUCT_FIELDS,
  createFeedProductRecord,
} from './feedProductController.js';

function normalizeProductCategory(rawCategory) {
  const clean = cleanStr(rawCategory).toLowerCase();
  if (!clean || clean === 'milk_product' || clean === 'milk' || clean === 'dairy') {
    return 'milk_product';
  }
  if (clean === 'cow_product' || clean === 'feed_product' || clean === 'cow' || clean === 'feed') {
    return 'cow_product';
  }
  throw new AppError(
    `Invalid productCategory '${rawCategory}'. Must be 'milk_product' or 'cow_product'`,
    400
  );
}

function annotateProduct(doc, productCategory) {
  return {
    ...doc,
    productCategory,
  };
}

export async function createProduct(req, res, next) {
  try {
    assertDatabaseConnected();
    const body = req.body || {};
    const category = normalizeProductCategory(body.productCategory || body.category);

    const result =
      category === 'cow_product'
        ? await createFeedProductRecord(body)
        : await createMilkProductRecord(body);

    res.status(result.idempotentReplay ? 200 : 201).json({
      status: 'ok',
      message: result.idempotentReplay
        ? 'Existing product returned (idempotent replay)'
        : 'Product created and verified successfully',
      productCategory: category,
      idempotentReplay: result.idempotentReplay,
      verifiedPersisted: result.verifiedPersisted,
      data: annotateProduct(result.record, category),
    });
  } catch (error) {
    next(error);
  }
}

export async function findProductById(req, res, next) {
  try {
    assertDatabaseConnected();

    const rawId = cleanStr(req.params.id || req.params.productId);
    const categoryParam = req.query?.category ? normalizeProductCategory(req.query.category) : null;

    const searchMilk = !categoryParam || categoryParam === 'milk_product';
    const searchCow = !categoryParam || categoryParam === 'cow_product';

    const [milkMatch, cowMatch] = await Promise.all([
      searchMilk
        ? MilkProduct.findOne(buildIdFilter('productId', rawId), MILK_PRODUCT_FIELDS).lean()
        : null,
      searchCow
        ? FeedAndSupplement.findOne(buildIdFilter('productId', rawId), PRODUCT_FIELDS).lean()
        : null,
    ]);

    const matches = [];
    if (milkMatch) matches.push(annotateProduct(milkMatch, 'milk_product'));
    if (cowMatch) matches.push(annotateProduct(cowMatch, 'cow_product'));

    if (matches.length === 0) {
      throw new AppError(`Product with ID '${rawId}' not found`, 404);
    }

    res.status(200).json({
      status: 'ok',
      count: matches.length,
      data: matches.length === 1 ? matches[0] : matches,
      matches,
    });
  } catch (error) {
    next(error);
  }
}

export async function findProductByName(req, res, next) {
  try {
    assertDatabaseConnected();

    const name = cleanStr(req.query?.name);
    if (!name) {
      throw new AppError('Product name query parameter (?name=) is required', 400);
    }

    const categoryParam = req.query?.category ? normalizeProductCategory(req.query.category) : null;
    const searchMilk = !categoryParam || categoryParam === 'milk_product';
    const searchCow = !categoryParam || categoryParam === 'cow_product';

    const exactRegex = new RegExp(`^${escapeRegex(name)}$`, 'i');
    const partialRegex = new RegExp(escapeRegex(name), 'i');

    const [milkExact, milkPartial, cowExact, cowPartial] = await Promise.all([
      searchMilk
        ? MilkProduct.find({ productName: exactRegex }, MILK_PRODUCT_FIELDS)
            .sort({ createdAt: -1 })
            .lean()
        : [],
      searchMilk
        ? MilkProduct.find({ productName: partialRegex }, MILK_PRODUCT_FIELDS)
            .sort({ createdAt: -1 })
            .lean()
        : [],
      searchCow
        ? FeedAndSupplement.find({ productName: exactRegex }, PRODUCT_FIELDS)
            .sort({ createdAt: -1 })
            .lean()
        : [],
      searchCow
        ? FeedAndSupplement.find({ productName: partialRegex }, PRODUCT_FIELDS)
            .sort({ createdAt: -1 })
            .lean()
        : [],
    ]);

    const exactMatches = [
      ...milkExact.map((d) => annotateProduct(d, 'milk_product')),
      ...cowExact.map((d) => annotateProduct(d, 'cow_product')),
    ];

    const exactKeySet = new Set(
      exactMatches.map((m) => `${m.productCategory}:${String(m._id || m.productId)}`)
    );

    const partialMatches = [
      ...milkPartial.map((d) => annotateProduct(d, 'milk_product')),
      ...cowPartial.map((d) => annotateProduct(d, 'cow_product')),
    ].filter((m) => !exactKeySet.has(`${m.productCategory}:${String(m._id || m.productId)}`));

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

export async function deleteProduct(req, res, next) {
  try {
    assertDatabaseConnected();
    assertDeleteConfirmed(req);

    const rawId = cleanStr(req.params.id || req.params.productId);
    const categoryParam =
      req.body?.productCategory || req.query?.category
        ? normalizeProductCategory(req.body?.productCategory || req.query?.category)
        : null;

    const searchMilk = !categoryParam || categoryParam === 'milk_product';
    const searchCow = !categoryParam || categoryParam === 'cow_product';

    const [milkMatch, cowMatch] = await Promise.all([
      searchMilk
        ? MilkProduct.findOne(buildIdFilter('productId', rawId), MILK_PRODUCT_FIELDS).lean()
        : null,
      searchCow
        ? FeedAndSupplement.findOne(buildIdFilter('productId', rawId), PRODUCT_FIELDS).lean()
        : null,
    ]);

    const matches = [];
    if (milkMatch) matches.push({ Model: MilkProduct, doc: milkMatch, productCategory: 'milk_product' });
    if (cowMatch) matches.push({ Model: FeedAndSupplement, doc: cowMatch, productCategory: 'cow_product' });

    if (matches.length === 0) {
      throw new AppError(`Product with ID '${rawId}' not found`, 404);
    }

    if (matches.length > 1) {
      throw new AppError(
        `Multiple products matched ID '${rawId}'. Specify productCategory ('milk_product' or 'cow_product')`,
        409,
        matches.map((m) => ({
          productCategory: m.productCategory,
          productId: m.doc.productId,
          _id: String(m.doc._id),
          productName: m.doc.productName,
        }))
      );
    }

    const { Model, doc, productCategory } = matches[0];
    await Model.deleteOne(doc._id ? { _id: doc._id } : { productId: doc.productId });

    const stillExists = await Model.exists(doc._id ? { _id: doc._id } : { productId: doc.productId });
    if (stillExists) {
      throw new AppError(`Failed to delete product '${rawId}'`, 500);
    }

    await cleanupUnreferencedLocalImage(doc.imageUrl, [
      MilkProduct,
      FeedAndSupplement,
      Medicine,
      PendingUpdate,
    ]);

    res.status(200).json({
      status: 'ok',
      message: `Product '${doc.productName || doc.productId}' deleted permanently`,
      deleted: true,
      verifiedDeleted: true,
      productCategory,
      data: annotateProduct(doc, productCategory),
    });
  } catch (error) {
    next(error);
  }
}
