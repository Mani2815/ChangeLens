import mongoose from 'mongoose';
import { PROJECT_STATUSES, normalizeName } from '../utils/constants.js';

const projectSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Project name is required.'],
      trim: true,
      minlength: [2, 'Project name must be at least 2 characters long.'],
      maxlength: [100, 'Project name must not exceed 100 characters.'],
    },
    nameNormalized: {
      type: String,
      required: true,
      select: false,
    },
    description: {
      type: String,
      trim: true,
      maxlength: [1000, 'Project description must not exceed 1000 characters.'],
      default: '',
    },
    status: {
      type: String,
      enum: {
        values: PROJECT_STATUSES,
        message: `Project status must be one of: ${PROJECT_STATUSES.join(', ')}.`,
      },
      default: 'active',
    },
    writeSequence: { type: Number, select: false },
    graphRevision: {
      type: Number,
      default: 0,
      min: [0, 'graphRevision cannot be negative.'],
      validate: {
        validator: Number.isInteger,
        message: 'graphRevision must be an integer.',
      },
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

projectSchema.pre('validate', function syncNormalizedName(next) {
  if (typeof this.name === 'string') {
    this.nameNormalized = normalizeName(this.name);
  }
  next();
});

projectSchema.pre('findOneAndUpdate', function syncNormalizedNameOnUpdate(next) {
  const update = this.getUpdate();
  if (!update) {
    return next();
  }

  const nextName = update.name ?? update.$set?.name;
  if (typeof nextName === 'string') {
    if (update.$set) {
      update.$set.nameNormalized = normalizeName(nextName);
    } else {
      update.nameNormalized = normalizeName(nextName);
    }
    this.setUpdate(update);
  }

  return next();
});

// Enforce case-insensitive unique project names at the database layer.
projectSchema.index({ nameNormalized: 1 }, { unique: true });
// Support filtering projects by status ordered by most recently updated.
projectSchema.index({ status: 1, updatedAt: -1 });

export const Project = mongoose.model('Project', projectSchema);
