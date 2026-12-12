import mongoose from 'mongoose';
import { generateEntityId } from '../utils/idGenerator.js';

const prescribedMedicineSchema = new mongoose.Schema(
  {
    medicineId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Medicine',
      required: [true, 'Medicine reference is required'],
    },
    medicineName: {
      type: String,
      trim: true,
      maxlength: [150, 'Medicine name cannot exceed 150 characters'],
    },
    dosage: {
      type: String,
      trim: true,
      maxlength: [100, 'Dosage cannot exceed 100 characters'],
    },
    duration: {
      type: String,
      trim: true,
      maxlength: [100, 'Duration cannot exceed 100 characters'],
    },
    instructions: {
      type: String,
      trim: true,
      maxlength: [300, 'Instructions cannot exceed 300 characters'],
    },
  },
  { _id: false }
);

/**
 * Each treatment is stored as an independent append-only document linked to animalId,
 * preserving complete treatment history without overwriting prior records.
 */
const treatmentRecordSchema = new mongoose.Schema(
  {
    treatmentRecordId: {
      type: String,
      required: true,
      unique: true,
      immutable: true,
      trim: true,
      default: () => generateEntityId('TRT'),
    },
    animalId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Animal',
      required: [true, 'Animal reference is required'],
    },
    farmerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Farmer',
      required: [true, 'Farmer reference is required'],
    },
    doctorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Doctor',
      required: [true, 'Doctor reference is required'],
    },
    animalProblem: {
      type: String,
      required: [true, 'Animal problem is required'],
      trim: true,
      maxlength: [500, 'Animal problem cannot exceed 500 characters'],
    },
    treatmentDetails: {
      type: String,
      required: [true, 'Treatment details are required'],
      trim: true,
      maxlength: [1500, 'Treatment details cannot exceed 1500 characters'],
    },
    prescribedMedicines: {
      type: [prescribedMedicineSchema],
      default: [],
    },
    treatmentDate: {
      type: Date,
      required: true,
      default: Date.now,
    },
    notes: {
      type: String,
      trim: true,
      maxlength: [1000, 'Notes cannot exceed 1000 characters'],
      default: '',
    },
  },
  {
    versionKey: false,
  }
);

treatmentRecordSchema.index({ animalId: 1, treatmentDate: -1 });
treatmentRecordSchema.index({ farmerId: 1, treatmentDate: -1 });
treatmentRecordSchema.index({ doctorId: 1, treatmentDate: -1 });

const TreatmentRecord = mongoose.model(
  'TreatmentRecord',
  treatmentRecordSchema,
  'treatmentrecords'
);

export default TreatmentRecord;
