import { Doctor } from '../models/index.js';
import { AppError } from '../middleware/errorHandler.js';
import { createWithUniqueFiveDigitId } from '../utils/idGenerator.js';
import { assertDatabaseConnected, pickAllowedUpdates } from '../utils/controllerHelpers.js';

const DOCTOR_FIELDS = 'doctorId doctorName phoneNumber professionalDetails registrationDate imageUrl';
const UPDATABLE_DOCTOR_FIELDS = ['doctorName', 'phoneNumber', 'professionalDetails', 'imageUrl'];

export async function listDoctors(_req, res, next) {
  try {
    assertDatabaseConnected();

    const doctors = await Doctor.find({}, DOCTOR_FIELDS)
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

export async function getDoctorById(req, res, next) {
  try {
    assertDatabaseConnected();

    const doctorId = String(req.params.doctorId || '').trim();
    const doctor = await Doctor.findOne({ doctorId }, DOCTOR_FIELDS).lean();
    if (!doctor) {
      throw new AppError(`Doctor with ID '${doctorId}' not found`, 404);
    }

    res.status(200).json({
      status: 'ok',
      data: doctor,
    });
  } catch (error) {
    next(error);
  }
}

export async function createDoctor(req, res, next) {
  try {
    assertDatabaseConnected();

    const { doctorName, phoneNumber, professionalDetails } = req.body || {};

    const doctor = await createWithUniqueFiveDigitId(Doctor, 'doctorId', {
      doctorName: typeof doctorName === 'string' ? doctorName.trim() : doctorName,
      phoneNumber: typeof phoneNumber === 'string' ? phoneNumber.trim() : phoneNumber,
      ...(professionalDetails !== undefined
        ? {
            professionalDetails:
              typeof professionalDetails === 'string'
                ? professionalDetails.trim()
                : professionalDetails,
          }
        : {}),
    });

    res.status(201).json({
      status: 'ok',
      message: 'Doctor created successfully',
      data: doctor,
    });
  } catch (error) {
    next(error);
  }
}

export async function updateDoctor(req, res, next) {
  try {
    assertDatabaseConnected();

    const doctorId = String(req.params.doctorId || '').trim();
    const updates = pickAllowedUpdates(req.body, UPDATABLE_DOCTOR_FIELDS);

    const doctor = await Doctor.findOneAndUpdate(
      { doctorId },
      { $set: updates },
      { new: true, runValidators: true, projection: DOCTOR_FIELDS }
    ).lean();

    if (!doctor) {
      throw new AppError(`Doctor with ID '${doctorId}' not found`, 404);
    }

    res.status(200).json({
      status: 'ok',
      message: 'Doctor updated successfully',
      data: doctor,
    });
  } catch (error) {
    next(error);
  }
}

export async function deleteDoctor(req, res, next) {
  try {
    assertDatabaseConnected();

    const doctorId = String(req.params.doctorId || '').trim();
    const deleted = await Doctor.findOneAndDelete(
      { doctorId },
      { projection: DOCTOR_FIELDS }
    ).lean();

    if (!deleted) {
      throw new AppError(`Doctor with ID '${doctorId}' not found`, 404);
    }

    res.status(200).json({
      status: 'ok',
      message: 'Doctor deleted successfully',
      data: deleted,
    });
  } catch (error) {
    next(error);
  }
}
