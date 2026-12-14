import { Router } from 'express';
import {
  createMilkProduct,
  listMilkProducts,
  getMilkProductById,
  updateMilkProduct,
  deleteMilkProduct,
} from '../controllers/milkProductController.js';

const router = Router();

router.get('/', listMilkProducts);
router.post('/', createMilkProduct);
router.get('/:productId', getMilkProductById);
router.put('/:productId', updateMilkProduct);
router.patch('/:productId', updateMilkProduct);
router.delete('/:productId', deleteMilkProduct);

export default router;
