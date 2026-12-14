import { Router } from 'express';
import {
  createFeedProduct,
  listFeedProducts,
  getFeedProductById,
  updateFeedProduct,
  deleteFeedProduct,
} from '../controllers/feedProductController.js';

const router = Router();

router.get('/', listFeedProducts);
router.post('/', createFeedProduct);
router.get('/:productId', getFeedProductById);
router.put('/:productId', updateFeedProduct);
router.patch('/:productId', updateFeedProduct);
router.delete('/:productId', deleteFeedProduct);

export default router;
