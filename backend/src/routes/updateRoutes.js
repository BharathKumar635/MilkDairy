import { Router } from 'express';
import {
  listUpdates,
  createPendingUpdate,
  updatePendingUpdate,
  approvePendingUpdate,
  cancelPendingUpdate,
} from '../controllers/updateController.js';

const router = Router();

router.get('/', listUpdates);
router.post('/', createPendingUpdate);
router.put('/:updateId', updatePendingUpdate);
router.patch('/:updateId', updatePendingUpdate);
router.post('/:updateId/approve', approvePendingUpdate);
router.delete('/:updateId', cancelPendingUpdate);

export default router;
