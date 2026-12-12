import mongoose from 'mongoose';
import { generateFiveDigitId } from '../utils/idGenerator.js';

const farmerSchema = new mongoose.Schema(
  {
    farmerId: {
      type: String,
      required: true,
      unique: true,
      immutable: true,
      trim: true,
      default: () => generateFiveDigitId(),
    },
    farmerName: {
      type: String,
      required: [true, 'Farmer name is required'],
      trim: true,
      minlength: [2, 'Farmer name must be at least 2 characters'],
      maxlength: [120, 'Farmer name cannot exceed 120 characters'],
    },
    phoneNumber: {
      type: String,
      required: [true, 'Phone number is required'],
      trim: true,
      match: [/^[0-9+\-\s()]{7,20}$/, 'Invalid phone number format'],
    },
    village: {
      type: String,
      required: [true, 'Village is required'],
      trim: true,
      minlength: [2, 'Village name must be at least 2 characters'],
      maxlength: [120, 'Village cannot exceed 120 characters'],
    },
    address: {
      type: String,
      trim: true,
      maxlength: [300, 'Address cannot exceed 300 characters'],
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

farmerSchema.index({ farmerName: 1 });
farmerSchema.index({ village: 1 });
farmerSchema.index({ phoneNumber: 1 });

const Farmer = mongoose.model('Farmer', farmerSchema, 'farmers');

export default Farmer;
