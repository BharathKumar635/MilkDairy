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

const feedAndSupplementSchema = new mongoose.Schema(
  {
    productId: {
      type: String,
      required: true,
      unique: true,
      immutable: true,
      trim: true,
      default: () => generateEntityId('FSP'),
    },
    productName: {
      type: String,
      trim: true,
      maxlength: [150, 'Product name cannot exceed 150 characters'],
      default: '',
    },
    productBrand: {
      type: String,
      trim: true,
      maxlength: [150, 'Product brand cannot exceed 150 characters'],
      default: '',
    },
    numberOfCages: {
      type: Number,
      min: [0, 'Number of cages cannot be negative'],
      default: null,
    },
    numberOfKgs: {
      type: Number,
      min: [0, 'Number of KGs cannot be negative'],
      default: null,
    },
    price: {
      type: Number,
      min: [0, 'Price cannot be negative'],
      default: null,
    },
    weight: {
      type: String,
      trim: true,
      maxlength: [80, 'Product weight cannot exceed 80 characters'],
      default: '',
    },
    manufacturingDate: {
      type: Date,
      default: null,
    },
    expiryDate: {
      type: Date,
      default: null,
    },
    productType: {
      type: String,
      default: '',
      enum: {
        values: ['Feed', 'Supplement', ''],
        message: 'Product type must be Feed, Supplement, or empty',
      },
    },
    description: {
      type: String,
      trim: true,
      maxlength: [500, 'Description cannot exceed 500 characters'],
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
    idempotencyKey: {
      type: String,
      trim: true,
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

feedAndSupplementSchema.index({ productName: 1 });
feedAndSupplementSchema.index({ productBrand: 1 });
feedAndSupplementSchema.index({ productType: 1 });
feedAndSupplementSchema.index({ idempotencyKey: 1 }, { unique: true, sparse: true });

const FeedAndSupplement = mongoose.model(
  'FeedAndSupplement',
  feedAndSupplementSchema,
  'feedandsupplements'
);

export default FeedAndSupplement;
