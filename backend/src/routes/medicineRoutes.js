import { Router } from 'express';
import {
  listMedicines,
  findMedicineById,
  findMedicineByName,
  getMedicineById,
  updateMedicine,
  deleteMedicine,
} from '../controllers/medicineController.js';

const router = Router();

router.get('/', listMedicines);
router.get('/find-by-name', findMedicineByName);
router.get('/find-by-id/:id', findMedicineById);
router.get('/:medicineId', getMedicineById);
router.put('/:medicineId', updateMedicine);
router.patch('/:medicineId', updateMedicine);
router.delete('/:medicineId', deleteMedicine);

export default router;
