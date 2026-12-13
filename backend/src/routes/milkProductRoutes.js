import { Router } from 'express';
import {
  listMilkProducts,
  getMilkProductById,
  updateMilkProduct,
} from '../controllers/milkProductController.js';

const router = Router();

router.get('/', listMilkProducts);
router.get('/:productId', getMilkProductById);
router.put('/:productId', updateMilkProduct);
router.patch('/:productId', updateMilkProduct);

export default router;
