import { Router } from 'express';
import { listFeedProducts } from '../controllers/feedProductController.js';

const router = Router();

router.get('/', listFeedProducts);

export default router;
