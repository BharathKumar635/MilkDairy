import mongoose from 'mongoose';
import { generateFiveDigitId } from '../utils/idGenerator.js';

const doctorSchema = new mongoose.Schema(
  {
    doctorId: {
      type: String,
      required: true,
      unique: true,
      immutable: true,
      trim: true,
      default: () => generateFiveDigitId(),
    },
    doctorName: {
      type: String,
      required: [true, 'Doctor name is required'],
      trim: true,
      minlength: [2, 'Doctor name must be at least 2 characters'],
      maxlength: [120, 'Doctor name cannot exceed 120 characters'],
    },
    phoneNumber: {
      type: String,
      required: [true, 'Phone number is required'],
      trim: true,
      match: [/^[0-9+\-\s()]{7,20}$/, 'Invalid phone number format'],
    },
    professionalDetails: {
      type: String,
      trim: true,
      maxlength: [500, 'Professional details cannot exceed 500 characters'],
      default: '',
    },
    registrationDate: {
      type: Date,
      required: true,
      default: Date.now,
    },
    imageUrl: {
      type: String,
      trim: true,
      default: '',
    },
  },
  {
    versionKey: false,
  }
);

doctorSchema.index({ doctorName: 1 });
doctorSchema.index({ phoneNumber: 1 });

const Doctor = mongoose.model('Doctor', doctorSchema, 'doctors');

export default Doctor;
