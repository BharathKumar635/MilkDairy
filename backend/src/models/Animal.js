import mongoose from 'mongoose';
import { generateFiveDigitId } from '../utils/idGenerator.js';

const animalSchema = new mongoose.Schema(
  {
    animalId: {
      type: String,
      required: true,
      unique: true,
      immutable: true,
      trim: true,
      default: () => generateFiveDigitId(),
    },
    animalType: {
      type: String,
      default: 'Cow',
      enum: {
        values: ['Cow', 'Buffalo'],
        message: 'Animal type must be Cow or Buffalo',
      },
    },
    animalName: {
      type: String,
      trim: true,
      maxlength: [100, 'Animal name cannot exceed 100 characters'],
      default: '',
    },
    breed: {
      type: String,
      trim: true,
      maxlength: [100, 'Breed cannot exceed 100 characters'],
      default: '',
    },
    age: {
      type: Number,
      min: [0, 'Age cannot be negative'],
      max: [50, 'Age cannot exceed 50 years'],
    },
    gender: {
      type: String,
      enum: {
        values: ['Female', 'Male'],
        message: 'Gender must be Female or Male',
      },
    },
    farmerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Farmer',
    },
    farmerName: {
      type: String,
      required: [true, 'Farmer name is required'],
      trim: true,
      minlength: [2, 'Farmer name must be at least 2 characters'],
      maxlength: [120, 'Farmer name cannot exceed 120 characters'],
    },
    mobileNumber: {
      type: String,
      required: [true, 'Mobile number is required'],
      trim: true,
      match: [/^[0-9+\-\s()]{7,20}$/, 'Invalid mobile number format'],
    },
    village: {
      type: String,
      trim: true,
      maxlength: [120, 'Village cannot exceed 120 characters'],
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

animalSchema.index({ farmerId: 1, animalType: 1 });
animalSchema.index({ farmerName: 1 });
animalSchema.index({ mobileNumber: 1 });
animalSchema.index({ village: 1 });

const Animal = mongoose.model('Animal', animalSchema, 'animals');

export default Animal;
