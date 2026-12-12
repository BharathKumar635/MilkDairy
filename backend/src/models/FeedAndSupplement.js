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
    productType: {
      type: String,
      required: [true, 'Product type is required'],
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
feedAndSupplementSchema.index({ productType: 1 });

const FeedAndSupplement = mongoose.model(
  'FeedAndSupplement',
  feedAndSupplementSchema,
  'feedandsupplements'
);

export default FeedAndSupplement;
