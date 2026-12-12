import { Router } from 'express';
import healthRoutes from './healthRoutes.js';
import dashboardRoutes from './dashboardRoutes.js';
import doctorRoutes from './doctorRoutes.js';
import farmerRoutes from './farmerRoutes.js';
import animalRoutes from './animalRoutes.js';

const router = Router();

router.use('/health', healthRoutes);
router.use('/dashboard', dashboardRoutes);
router.use('/doctors', doctorRoutes);
router.use('/farmers', farmerRoutes);
router.use('/animals', animalRoutes);

export default router;
