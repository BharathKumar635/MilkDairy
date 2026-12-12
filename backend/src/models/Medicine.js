import mongoose from 'mongoose';
import { generateEntityId } from '../utils/idGenerator.js';

const medicineSchema = new mongoose.Schema(
  {
    medicineId: {
      type: String,
      required: true,
      unique: true,
      immutable: true,
      trim: true,
      default: () => generateEntityId('MED'),
    },
    medicineName: {
      type: String,
      required: [true, 'Medicine name is required'],
      trim: true,
      maxlength: [150, 'Medicine name cannot exceed 150 characters'],
    },
    description: {
      type: String,
      trim: true,
      maxlength: [500, 'Description cannot exceed 500 characters'],
      default: '',
    },
    medicineType: {
      type: String,
      required: [true, 'Medicine type is required'],
      trim: true,
      maxlength: [100, 'Medicine type cannot exceed 100 characters'],
    },
    createdAt: {
      type: Date,
      required: true,
      default: Date.now,
      immutable: true,
    },
  },
  {
    versionKey: false,
  }
);

medicineSchema.index({ medicineName: 1 });
medicineSchema.index({ medicineType: 1 });

const Medicine = mongoose.model('Medicine', medicineSchema, 'medicines');

export default Medicine;
