import { Router } from 'express';
import {
  listDoctors,
  getDoctorById,
  createDoctor,
  updateDoctor,
  deleteDoctor,
} from '../controllers/doctorController.js';

const router = Router();

router.get('/', listDoctors);
router.get('/:doctorId', getDoctorById);
router.post('/', createDoctor);
router.put('/:doctorId', updateDoctor);
router.patch('/:doctorId', updateDoctor);
router.delete('/:doctorId', deleteDoctor);

export default router;
