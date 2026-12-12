import mongoose from 'mongoose';
import { generateEntityId } from '../utils/idGenerator.js';

const animalSchema = new mongoose.Schema(
  {
    animalId: {
      type: String,
      required: true,
      unique: true,
      immutable: true,
      trim: true,
      default: () => generateEntityId('ANM'),
    },
    animalType: {
      type: String,
      required: [true, 'Animal type is required'],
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
      required: [true, 'Breed is required'],
      trim: true,
      maxlength: [100, 'Breed cannot exceed 100 characters'],
    },
    age: {
      type: Number,
      required: [true, 'Age is required'],
      min: [0, 'Age cannot be negative'],
      max: [50, 'Age cannot exceed 50 years'],
    },
    gender: {
      type: String,
      required: [true, 'Gender is required'],
      enum: {
        values: ['Female', 'Male'],
        message: 'Gender must be Female or Male',
      },
    },
    farmerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Farmer',
      required: [true, 'Farmer reference is required'],
    },
    village: {
      type: String,
      required: [true, 'Village is required'],
      trim: true,
      maxlength: [120, 'Village cannot exceed 120 characters'],
    },
    registrationDate: {
      type: Date,
      required: true,
      default: Date.now,
    },
  },
  {
    versionKey: false,
  }
);

animalSchema.index({ farmerId: 1, animalType: 1 });
animalSchema.index({ village: 1 });

const Animal = mongoose.model('Animal', animalSchema, 'animals');

export default Animal;
