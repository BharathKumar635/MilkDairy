import mongoose from 'mongoose';
import { generateEntityId } from '../utils/idGenerator.js';

const imageStorageSchema = new mongoose.Schema(
  {
    provider: {
      type: String,
      trim: true,
      default: '',
    },
    publicId: {
      type: String,
      trim: true,
      default: '',
    },
  },
  { _id: false }
);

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
      trim: true,
      maxlength: [150, 'Medicine name cannot exceed 150 characters'],
      default: '',
    },
    brandName: {
      type: String,
      trim: true,
      maxlength: [150, 'Brand name cannot exceed 150 characters'],
      default: '',
    },
    expiryDate: {
      type: Date,
      default: null,
    },
    manufacturingDate: {
      type: Date,
      default: null,
    },
    cost: {
      type: Number,
      min: [0, 'Cost cannot be negative'],
      default: null,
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
      default: '',
    },
    imageUrl: {
      type: String,
      trim: true,
      default: '',
      validate: {
        validator: (v) => !v || !v.startsWith('data:'),
        message: 'Raw base64 data URLs cannot be stored directly in MongoDB',
      },
    },
    imageStorage: {
      type: imageStorageSchema,
      default: undefined,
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
