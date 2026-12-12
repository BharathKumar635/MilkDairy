import mongoose from 'mongoose';
import { Doctor } from '../models/index.js';
import { AppError } from '../middleware/errorHandler.js';

export async function listDoctors(_req, res, next) {
  try {
    if (mongoose.connection.readyState !== 1) {
      throw new AppError('Database is not connected', 503);
    }

    const doctors = await Doctor.find(
      {},
      'doctorId doctorName phoneNumber professionalDetails registrationDate'
    )
      .sort({ registrationDate: -1, doctorName: 1 })
      .lean();

    res.status(200).json({
      status: 'ok',
      count: doctors.length,
      data: doctors,
    });
  } catch (error) {
    next(error);
  }
}
