import mongoose from 'mongoose';
import { Project } from '../models/index.js';
import { AppError } from '../utils/AppError.js';

// Propagate the session to every Mongoose operation in the callback, including
// model helpers. Keep operations sequential and do not nest transactions.
mongoose.set('transactionAsyncLocalStorage', true);

export function transactional(operation) {
  return (...args) => {
    let attempted = false;
    return mongoose.connection.transaction(
      async () => {
        // Do not replay an old decision or edit against a new snapshot on driver retry.
        if (attempted) {
          throw new AppError(409, 'WRITE_CONFLICT', 'Concurrent update. Reload and try again.');
        }
        attempted = true;
        return operation(...args);
      },
      { readConcern: { level: 'snapshot' }, writeConcern: { w: 'majority' } }
    );
  };
}

// Snapshot reads alone cannot conflict with graph writes. Force an actual
// write on the same project without invalidating unrelated impact snapshots.
export async function guardProject(projectId) {
  const result = await Project.updateOne(
    { _id: projectId },
    { $inc: { writeSequence: 1 } },
    { timestamps: false }
  );
  if (!result.matchedCount) throw new AppError(404, 'PROJECT_NOT_FOUND', 'Project not found.');
}
