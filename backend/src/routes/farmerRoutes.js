import { Router } from 'express';
import {
  listFarmers,
  getFarmerById,
  createFarmer,
  updateFarmer,
  deleteFarmer,
} from '../controllers/farmerController.js';

const router = Router();

router.get('/', listFarmers);
router.get('/:farmerId', getFarmerById);
router.post('/', createFarmer);
router.put('/:farmerId', updateFarmer);
router.patch('/:farmerId', updateFarmer);
router.delete('/:farmerId', deleteFarmer);

export default router;

