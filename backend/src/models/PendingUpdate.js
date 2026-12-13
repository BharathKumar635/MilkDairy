import mongoose from 'mongoose';
import { generateEntityId } from '../utils/idGenerator.js';

export const UPDATE_CATEGORIES = ['milk_product', 'farmer', 'animal', 'medicine', 'feed_product'];

const pendingUpdateSchema = new mongoose.Schema(
  {
    updateId: {
      type: String,
      required: true,
      unique: true,
      immutable: true,
      trim: true,
      default: () => generateEntityId('UPD'),
    },
    category: {
      type: String,
      required: [true, 'Update category is required'],
      enum: {
        values: UPDATE_CATEGORIES,
        message: 'Category must be milk_product, farmer, animal, medicine, or feed_product',
      },
    },
    generatedId: {
      type: String,
      required: true,
      trim: true,
    },
    payload: {
      type: mongoose.Schema.Types.Mixed,
      required: [true, 'Payload is required'],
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
      type: {
        provider: { type: String, trim: true, default: '' },
        publicId: { type: String, trim: true, default: '' },
      },
      _id: false,
      default: undefined,
    },
    status: {
      type: String,
      enum: ['pending', 'processing', 'approved', 'cancelled'],
      default: 'pending',
    },
    source: {
      type: String,
      trim: true,
      default: 'mcp',
    },
    approvedEntityId: {
      type: String,
      trim: true,
      default: '',
    },
    approvedAt: {
      type: Date,
      default: null,
    },
    createdAt: {
      type: Date,
      required: true,
      default: Date.now,
      immutable: true,
    },
    updatedAt: {
      type: Date,
      required: true,
      default: Date.now,
    },
  },
  {
    versionKey: false,
  }
);

pendingUpdateSchema.index({ status: 1, createdAt: -1 });
pendingUpdateSchema.index({ category: 1, status: 1 });

const PendingUpdate = mongoose.model('PendingUpdate', pendingUpdateSchema, 'pendingupdates');

export default PendingUpdate;
