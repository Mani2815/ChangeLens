import mongoose from 'mongoose';

const READY_STATE_LABELS = {
  0: 'disconnected',
  1: 'connected',
  2: 'connecting',
  3: 'disconnecting',
};

let lastConfigurationState = 'not_configured';

/**
 * Reports the real Mongoose connection state without exposing URIs or credentials.
 */
export function getDatabaseStatus() {
  const state = mongoose.connection.readyState;

  if (state === 1) {
    return 'connected';
  }
  if (state === 2) {
    return 'connecting';
  }
  if (state === 3) {
    return 'disconnecting';
  }
  if (lastConfigurationState === 'not_configured') {
    return 'not_configured';
  }

  return READY_STATE_LABELS[state] ?? 'disconnected';
}

export async function connectDatabase(mongoUri) {
  if (!mongoUri) {
    lastConfigurationState = 'not_configured';
    return {
      connected: false,
      status: 'not_configured',
      message: 'MONGODB_URI is not configured. Database readiness is pending.',
    };
  }

  lastConfigurationState = 'configured';

  try {
    await mongoose.connect(mongoUri, {
      serverSelectionTimeoutMS: 5000,
    });

    const hello = await mongoose.connection.db.admin().command({ hello: 1 });
    if (!hello.setName && hello.msg !== 'isdbgrid') {
      await mongoose.disconnect();
      return {
        connected: false,
        status: 'disconnected',
        message: 'ChangeLens requires a MongoDB replica set or sharded cluster.',
      };
    }

    // Finish collection and index creation before the first transaction.
    await Promise.all(Object.values(mongoose.models).map((model) => model.init()));

    return {
      connected: true,
      status: getDatabaseStatus(),
      message: 'Connected to MongoDB.',
    };
  } catch (error) {
    if (mongoose.connection.readyState !== 0) await mongoose.disconnect();
    return {
      connected: false,
      status: 'disconnected',
      message: `MongoDB connection failed (${error.name}).`,
    };
  }
}

export async function disconnectDatabase() {
  if (mongoose.connection.readyState === 0) {
    return;
  }

  await mongoose.disconnect();
}
