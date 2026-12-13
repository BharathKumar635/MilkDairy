import { Router } from 'express';
import {
  listMedicines,
  getMedicineById,
  updateMedicine,
} from '../controllers/medicineController.js';

const router = Router();

router.get('/', listMedicines);
router.get('/:medicineId', getMedicineById);
router.put('/:medicineId', updateMedicine);
router.patch('/:medicineId', updateMedicine);

export default router;
