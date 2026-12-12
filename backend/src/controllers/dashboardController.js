import mongoose from 'mongoose';
import { Farmer, Doctor, Animal, TreatmentRecord } from '../models/index.js';
import { AppError } from '../middleware/errorHandler.js';

export async function computeDashboardStats() {
  const [farmerIds, totalDoctors, treatedAnimalIds, farmerVillages, animalVillages] =
    await Promise.all([
      Farmer.distinct('farmerId'),
      Doctor.countDocuments(),
      TreatmentRecord.distinct('animalId'),
      Farmer.distinct('village'),
      Animal.distinct('village'),
    ]);

  const uniqueFarmerIds = new Set(
    farmerIds.map((id) => (typeof id === 'string' ? id.trim() : '')).filter(Boolean)
  );

  const uniqueTreatedAnimals = new Set(
    treatedAnimalIds.filter(Boolean).map((id) => String(id))
  );

  const uniqueVillages = new Set(
    [...farmerVillages, ...animalVillages]
      .map((village) => (typeof village === 'string' ? village.trim().toLowerCase() : ''))
      .filter(Boolean)
  );

  return {
    registeredFarmers: uniqueFarmerIds.size,
    totalDoctors: Number(totalDoctors) || 0,
    animalsTreated: uniqueTreatedAnimals.size,
    registeredVillages: uniqueVillages.size,
  };
}

export async function getDashboardStats(_req, res, next) {
  try {
    if (mongoose.connection.readyState !== 1) {
      throw new AppError('Database is not connected', 503);
    }

    const stats = await computeDashboardStats();

    res.status(200).json({
      status: 'ok',
      data: stats,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    next(error);
  }
}
