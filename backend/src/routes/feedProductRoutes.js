import { Router } from 'express';
import {
  listFeedProducts,
  getFeedProductById,
  updateFeedProduct,
} from '../controllers/feedProductController.js';

const router = Router();

router.get('/', listFeedProducts);
router.get('/:productId', getFeedProductById);
router.put('/:productId', updateFeedProduct);
router.patch('/:productId', updateFeedProduct);

export default router;
