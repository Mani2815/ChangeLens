import mongoose from 'mongoose';
import {
  ACTIVITY_TYPES,
  CHANGE_PRIORITIES,
  CHANGE_STATUSES,
  CHANGE_TYPES,
  IMPACT_LEVELS,
  VALIDATION_CHECK_SOURCES,
  VALIDATION_CHECK_STATUSES,
} from '../utils/constants.js';

const impactedServiceSchema = new mongoose.Schema(
  {
    serviceId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Service',
      required: [true, 'Impacted serviceId is required.'],
    },
    impactLevel: {
      type: String,
      enum: {
        values: IMPACT_LEVELS,
        message: `Impact level must be one of: ${IMPACT_LEVELS.join(', ')}.`,
      },
      required: [true, 'impactLevel is required.'],
    },
    depth: {
      type: Number,
      required: [true, 'Traversal depth is required.'],
      min: [1, 'Traversal depth must be at least 1.'],
      validate: {
        validator: Number.isInteger,
        message: 'Traversal depth must be an integer.',
      },
    },
    dependencyPath: {
      type: [
        {
          type: mongoose.Schema.Types.ObjectId,
          ref: 'Service',
          required: true,
        },
      ],
      default: [],
      validate: {
        validator(path) {
          return Array.isArray(path) && (path.length === 0 || path.length >= 2);
        },
        message: 'dependencyPath must contain at least 2 service references when provided.',
      },
    },
  },
  { _id: false }
);

const impactSnapshotSchema = new mongoose.Schema(
  {
    changeType: { type: String, enum: CHANGE_TYPES },
    analyzedAt: {
      type: Date,
      required: [true, 'analyzedAt is required for a completed impact snapshot.'],
    },
    graphRevision: {
      type: Number,
      required: [true, 'graphRevision is required for stale-analysis detection.'],
      min: [0, 'graphRevision cannot be negative.'],
      validate: {
        validator: Number.isInteger,
        message: 'graphRevision must be an integer.',
      },
    },
    hasCycle: {
      type: Boolean,
      default: false,
    },
    impactedServices: {
      type: [impactedServiceSchema],
      default: [],
    },
  },
  { _id: false }
);

const validationCheckSchema = new mongoose.Schema(
  {
    serviceId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Service',
      required: [true, 'Validation check serviceId is required.'],
    },
    title: {
      type: String,
      required: [true, 'Validation check title is required.'],
      trim: true,
      minlength: [2, 'Validation check title must be at least 2 characters long.'],
      maxlength: [200, 'Validation check title must not exceed 200 characters.'],
    },
    expectedResult: {
      type: String,
      trim: true,
      maxlength: [1000, 'expectedResult must not exceed 1000 characters.'],
      default: '',
    },
    actualResult: {
      type: String,
      trim: true,
      maxlength: [1000, 'actualResult must not exceed 1000 characters.'],
      default: '',
    },
    required: {
      type: Boolean,
      default: true,
    },
    source: {
      type: String,
      enum: {
        values: VALIDATION_CHECK_SOURCES,
        message: `Validation check source must be one of: ${VALIDATION_CHECK_SOURCES.join(', ')}.`,
      },
      default: 'manual',
    },
    generationKey: {
      type: String,
      trim: true,
      maxlength: [200, 'generationKey must not exceed 200 characters.'],
      default: null,
    },
    status: {
      type: String,
      enum: {
        values: VALIDATION_CHECK_STATUSES,
        message: `Validation check status must be one of: ${VALIDATION_CHECK_STATUSES.join(', ')}.`,
      },
      default: 'pending',
    },
    createdAt: {
      type: Date,
      default: Date.now,
    },
    verifiedAt: {
      type: Date,
      default: null,
    },
  },
  { _id: true }
);

validationCheckSchema.pre('validate', function enforceVerificationRules(next) {
  const isCompleted = this.status === 'passed' || this.status === 'failed';

  if (isCompleted) {
    if (!this.actualResult || this.actualResult.trim().length === 0) {
      this.invalidate(
        'actualResult',
        'actualResult or verification note is required when status is passed or failed.'
      );
    }
    if (!this.verifiedAt) {
      this.verifiedAt = new Date();
    }
  } else {
    this.verifiedAt = null;
  }

  next();
});

const activityHistorySchema = new mongoose.Schema(
  {
    action: {
      type: String,
      enum: {
        values: ACTIVITY_TYPES,
        message: `Activity action must be one of: ${ACTIVITY_TYPES.join(', ')}.`,
      },
      required: [true, 'Activity action is required.'],
    },
    description: {
      type: String,
      required: [true, 'Activity description is required.'],
      trim: true,
      maxlength: [500, 'Activity description must not exceed 500 characters.'],
    },
    timestamp: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: true }
);

const changeRequestSchema = new mongoose.Schema(
  {
    projectId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Project',
      required: [true, 'projectId is required.'],
    },
    targetServiceId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Service',
      required: [true, 'targetServiceId is required.'],
    },
    title: {
      type: String,
      required: [true, 'Change request title is required.'],
      trim: true,
      minlength: [3, 'Change request title must be at least 3 characters long.'],
      maxlength: [150, 'Change request title must not exceed 150 characters.'],
    },
    description: {
      type: String,
      required: [true, 'Change request description is required.'],
      trim: true,
      maxlength: [2000, 'Change request description must not exceed 2000 characters.'],
    },
    changeType: {
      type: String,
      enum: {
        values: CHANGE_TYPES,
        message: `Change type must be one of: ${CHANGE_TYPES.join(', ')}.`,
      },
      required: [true, 'changeType is required.'],
    },
    priority: {
      type: String,
      enum: {
        values: CHANGE_PRIORITIES,
        message: `Priority must be one of: ${CHANGE_PRIORITIES.join(', ')}.`,
      },
      default: 'medium',
      required: true,
    },
    status: {
      type: String,
      enum: {
        values: CHANGE_STATUSES,
        message: `Status must be one of: ${CHANGE_STATUSES.join(', ')}.`,
      },
      default: 'draft',
      required: true,
    },
    impactSnapshot: {
      type: impactSnapshotSchema,
      default: null,
    },
    validationChecks: {
      type: [validationCheckSchema],
      default: [],
    },
    activityHistory: {
      type: [activityHistorySchema],
      default: [],
    },
    approvedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

// Support filtering change requests by project and lifecycle status.
changeRequestSchema.index({ projectId: 1, status: 1 });
// Support listing project change requests sorted newest-first.
changeRequestSchema.index({ projectId: 1, createdAt: -1 });
// Support service safe-delete checks against change request targets.
changeRequestSchema.index({ targetServiceId: 1 });
// Support service safe-delete checks against persisted impact snapshots.
changeRequestSchema.index({ 'impactSnapshot.impactedServices.serviceId': 1 });

export const ChangeRequest = mongoose.model('ChangeRequest', changeRequestSchema);
