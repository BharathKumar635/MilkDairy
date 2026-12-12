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
    brandName: {
      type: String,
      required: [true, 'Medicine brand name is required'],
      trim: true,
      maxlength: [150, 'Brand name cannot exceed 150 characters'],
    },
    expiryDate: {
      type: Date,
      required: [true, 'Expiry date is required'],
    },
    cost: {
      type: Number,
      required: [true, 'Cost is required'],
      min: [0, 'Cost cannot be negative'],
    },
    orderNumber: {
      type: String,
      required: true,
      unique: true,
      immutable: true,
      trim: true,
    },
    description: {
      type: String,
      trim: true,
      maxlength: [500, 'Description cannot exceed 500 characters'],
      default: '',
    },
    medicineType: {
      type: String,
      trim: true,
      maxlength: [100, 'Medicine type cannot exceed 100 characters'],
      default: 'General',
    },
    imageUrl: {
      type: String,
      trim: true,
      default: '',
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
medicineSchema.index({ brandName: 1 });
medicineSchema.index({ medicineType: 1 });

const Medicine = mongoose.model('Medicine', medicineSchema, 'medicines');

export default Medicine;
