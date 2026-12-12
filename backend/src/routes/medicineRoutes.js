import { Router } from 'express';
import { listMedicines } from '../controllers/medicineController.js';

const router = Router();

router.get('/', listMedicines);

export default router;
