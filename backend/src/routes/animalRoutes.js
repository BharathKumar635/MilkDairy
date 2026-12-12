import { Router } from 'express';
import {
  listAnimals,
  getAnimalById,
  createAnimal,
  updateAnimal,
  deleteAnimal,
} from '../controllers/animalController.js';

const router = Router();

router.get('/', listAnimals);
router.get('/:animalId', getAnimalById);
router.post('/', createAnimal);
router.put('/:animalId', updateAnimal);
router.patch('/:animalId', updateAnimal);
router.delete('/:animalId', deleteAnimal);

export default router;

