import mongoose from 'mongoose';
import { generateEntityId } from '../utils/idGenerator.js';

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
      required: [true, 'Product name is required'],
      trim: true,
      maxlength: [150, 'Product name cannot exceed 150 characters'],
    },
    productBrand: {
      type: String,
      required: [true, 'Product brand is required'],
      trim: true,
      maxlength: [150, 'Product brand cannot exceed 150 characters'],
    },
    numberOfCages: {
      type: Number,
      required: [true, 'Number of cages is required'],
      min: [0, 'Number of cages cannot be negative'],
    },
    price: {
      type: Number,
      required: [true, 'Price is required'],
      min: [0, 'Price cannot be negative'],
    },
    productType: {
      type: String,
      default: 'Feed',
      enum: {
        values: ['Feed', 'Supplement'],
        message: 'Product type must be Feed or Supplement',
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

const FeedAndSupplement = mongoose.model(
  'FeedAndSupplement',
  feedAndSupplementSchema,
  'feedandsupplements'
);

export default FeedAndSupplement;
