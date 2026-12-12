import { Router } from 'express';
import healthRoutes from './healthRoutes.js';
import dashboardRoutes from './dashboardRoutes.js';
import doctorRoutes from './doctorRoutes.js';
import farmerRoutes from './farmerRoutes.js';
import animalRoutes from './animalRoutes.js';
import medicineRoutes from './medicineRoutes.js';
import feedProductRoutes from './feedProductRoutes.js';
import updateRoutes from './updateRoutes.js';
import uploadRoutes from './uploadRoutes.js';

const router = Router();

router.use('/health', healthRoutes);
router.use('/dashboard', dashboardRoutes);
router.use('/doctors', doctorRoutes);
router.use('/farmers', farmerRoutes);
router.use('/animals', animalRoutes);
router.use('/medicines', medicineRoutes);
router.use('/feed-products', feedProductRoutes);
router.use('/updates', updateRoutes);
router.use('/uploads', uploadRoutes);

export default router;
