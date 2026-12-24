import mongoose from 'mongoose';
import { CRITICALITY_LEVELS, SERVICE_TYPES, normalizeName } from '../utils/constants.js';

const serviceSchema = new mongoose.Schema(
  {
    projectId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Project',
      required: [true, 'projectId is required.'],
    },
    name: {
      type: String,
      required: [true, 'Service name is required.'],
      trim: true,
      minlength: [2, 'Service name must be at least 2 characters long.'],
      maxlength: [100, 'Service name must not exceed 100 characters.'],
    },
    nameNormalized: {
      type: String,
      required: true,
      select: false,
    },
    description: {
      type: String,
      trim: true,
      maxlength: [1000, 'Service description must not exceed 1000 characters.'],
      default: '',
    },
    type: {
      type: String,
      enum: {
        values: SERVICE_TYPES,
        message: `Service type must be one of: ${SERVICE_TYPES.join(', ')}.`,
      },
      required: [true, 'Service type is required.'],
    },
    criticality: {
      type: String,
      enum: {
        values: CRITICALITY_LEVELS,
        message: `Criticality must be one of: ${CRITICALITY_LEVELS.join(', ')}.`,
      },
      default: 'medium',
      required: true,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

serviceSchema.pre('validate', function syncNormalizedName(next) {
  if (typeof this.name === 'string') {
    this.nameNormalized = normalizeName(this.name);
  }
  next();
});

serviceSchema.pre('findOneAndUpdate', function syncNormalizedNameOnUpdate(next) {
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

// Enforce case-insensitive unique service names within each project while allowing reuse across projects.
serviceSchema.index({ projectId: 1, nameNormalized: 1 }, { unique: true });
// Support catalog filtering by project and service type (also covers projectId-only lookups).
serviceSchema.index({ projectId: 1, type: 1 });

export const Service = mongoose.model('Service', serviceSchema);
