import mongoose from 'mongoose';
import { DEPENDENCY_TYPES } from '../utils/constants.js';

/**
 * Directed dependency edge: A -> B means service A (sourceServiceId)
 * depends on service B (targetServiceId).
 *
 * Note: Circular dependencies are intentionally allowed at the schema level
 * so existing cyclic architectures can be modeled; graph traversal in Phase 3
 * handles cycles safely with a visited set.
 *
 * Note: MongoDB ObjectId references do not enforce cross-collection foreign-key
 * constraints. Same-project membership and entity existence checks must be
 * enforced in the service layer (Phase 3).
 */
const dependencySchema = new mongoose.Schema(
  {
    projectId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Project',
      required: [true, 'projectId is required.'],
    },
    sourceServiceId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Service',
      required: [true, 'sourceServiceId is required.'],
    },
    targetServiceId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Service',
      required: [true, 'targetServiceId is required.'],
    },
    type: {
      type: String,
      enum: {
        values: DEPENDENCY_TYPES,
        message: `Dependency type must be one of: ${DEPENDENCY_TYPES.join(', ')}.`,
      },
      default: 'API',
      required: true,
    },
    description: {
      type: String,
      trim: true,
      maxlength: [500, 'Dependency description must not exceed 500 characters.'],
      default: '',
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

dependencySchema.pre('validate', function preventSelfDependency(next) {
  if (
    this.sourceServiceId &&
    this.targetServiceId &&
    this.sourceServiceId.toString() === this.targetServiceId.toString()
  ) {
    this.invalidate('targetServiceId', 'A service cannot depend on itself.');
  }
  next();
});

dependencySchema.pre('findOneAndUpdate', function preventSelfDependencyOnUpdate(next) {
  const update = this.getUpdate();
  if (!update) {
    return next();
  }

  const nextSource = update.sourceServiceId ?? update.$set?.sourceServiceId;
  const nextTarget = update.targetServiceId ?? update.$set?.targetServiceId;

  if (nextSource && nextTarget && nextSource.toString() === nextTarget.toString()) {
    const error = new mongoose.Error.ValidationError();
    error.addError(
      'targetServiceId',
      new mongoose.Error.ValidatorError({
        path: 'targetServiceId',
        message: 'A service cannot depend on itself.',
        value: nextTarget,
      })
    );
    return next(error);
  }

  return next();
});

// Prevent duplicate directed dependencies within a project.
// By left-prefix rule, this index also serves { projectId } and { projectId, sourceServiceId } queries.
dependencySchema.index({ projectId: 1, sourceServiceId: 1, targetServiceId: 1 }, { unique: true });
// Support reverse-dependency lookups (BFS impact traversal) and target-side safe-delete checks.
dependencySchema.index({ projectId: 1, targetServiceId: 1 });

export const Dependency = mongoose.model('Dependency', dependencySchema);
