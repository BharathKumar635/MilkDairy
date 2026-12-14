import { Router } from 'express';
import {
  createProduct,
  findProductById,
  findProductByName,
  deleteProduct,
} from '../controllers/productController.js';

const router = Router();

router.post('/', createProduct);
router.get('/find-by-name', findProductByName);
router.get('/find-by-id/:id', findProductById);
router.delete('/:id', deleteProduct);

export default router;
