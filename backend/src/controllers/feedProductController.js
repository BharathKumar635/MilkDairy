import { FeedAndSupplement } from '../models/index.js';
import { assertDatabaseConnected } from '../utils/controllerHelpers.js';

const PRODUCT_FIELDS =
  'productId productName productBrand numberOfCages price productType description imageUrl createdAt';

export async function listFeedProducts(_req, res, next) {
  try {
    assertDatabaseConnected();

    const products = await FeedAndSupplement.find({}, PRODUCT_FIELDS)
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
