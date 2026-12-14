import mongoose from 'mongoose';
import { generateEntityId } from '../utils/idGenerator.js';

const milkProductSchema = new mongoose.Schema(
  {
    productId: {
      type: String,
      required: true,
      unique: true,
      immutable: true,
      trim: true,
      default: () => generateEntityId('MPD'),
    },
    productName: {
      type: String,
      trim: true,
      maxlength: [200, 'Product name cannot exceed 200 characters'],
      default: '',
    },
    productBrand: {
      type: String,
      trim: true,
      maxlength: [150, 'Product brand cannot exceed 150 characters'],
      default: '',
    },
    weight: {
      type: String,
      trim: true,
      maxlength: [80, 'Quantity or weight cannot exceed 80 characters'],
      default: '',
    },
    description: {
      type: String,
      trim: true,
      maxlength: [500, 'Description cannot exceed 500 characters'],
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
    price: {
      type: Number,
      min: [0, 'Price cannot be negative'],
      default: null,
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
    idempotencyKey: {
      type: String,
      trim: true,
      default: undefined,
    },
    createdAt: {
      type: Date,
      required: true,
      default: Date.now,
    },
  },
  {
    versionKey: false,
  }
);

milkProductSchema.index({ productName: 1 });
milkProductSchema.index({ createdAt: -1 });
milkProductSchema.index({ idempotencyKey: 1 }, { unique: true, sparse: true });

const MilkProduct = mongoose.model('MilkProduct', milkProductSchema, 'milkproducts');

export default MilkProduct;
