import fs from 'node:fs';
import mongoose from 'mongoose';
import { MongoMemoryReplSet } from 'mongodb-memory-server';
import { ChangeRequest, Dependency, Project, Service } from '../../src/models/index.js';

const SYSTEM_MONGOD_PATHS = [
  '/opt/homebrew/bin/mongod',
  '/usr/local/bin/mongod',
  '/usr/bin/mongod',
];

let memoryServer = null;
let activeDbIsMemory = false;

function extractDatabaseName(uri) {
  try {
    const parsed = new URL(uri);
    return parsed.pathname.replace(/^\/+/, '').split('/')[0] || '';
  } catch {
    return '';
  }
}

export function assertSafeTestDatabase(dbName) {
  if (dbName !== 'changelens_test') {
    throw new Error(
      `Refusing to run destructive test operations against non-test database "${dbName || '<unnamed>'}". ` +
        'Configure TEST_MONGODB_URI with the disposable database "changelens_test".'
    );
  }
}

function findSystemMongod() {
  return SYSTEM_MONGOD_PATHS.find((candidate) => fs.existsSync(candidate)) || null;
}

export async function connectTestDatabase() {
  if (mongoose.connection.readyState === 1) {
    return mongoose.connection;
  }

  const externalTestUri = process.env.TEST_MONGODB_URI?.trim();

  if (externalTestUri) {
    const dbName = extractDatabaseName(externalTestUri);
    assertSafeTestDatabase(dbName);
    activeDbIsMemory = false;
    await mongoose.connect(externalTestUri, { serverSelectionTimeoutMS: 5000 });
  } else {
    const systemBinary = findSystemMongod();
    memoryServer = await MongoMemoryReplSet.create({
      binary: systemBinary ? { systemBinary } : undefined,
      replSet: { count: 1 },
    });
    activeDbIsMemory = true;
    await mongoose.connect(memoryServer.getUri('changelens_test'), {
      serverSelectionTimeoutMS: 5000,
    });
  }

  assertSafeTestDatabase(mongoose.connection.name);
  // Ensure all schema indexes (including unique compound indexes) are built before tests run.
  await Promise.all([
    Project.syncIndexes(),
    Service.syncIndexes(),
    Dependency.syncIndexes(),
    ChangeRequest.syncIndexes(),
  ]);

  return mongoose.connection;
}

export async function clearTestDatabase() {
  if (mongoose.connection.readyState !== 1) {
    return;
  }

  const dbName = mongoose.connection.name;
  assertSafeTestDatabase(dbName);

  await Promise.all(
    Object.values(mongoose.connection.collections).map((collection) => collection.deleteMany({}))
  );
}

export async function disconnectTestDatabase() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }

  if (memoryServer && activeDbIsMemory) {
    await memoryServer.stop();
    memoryServer = null;
    activeDbIsMemory = false;
  }
}

export function getTestDbMode() {
  if (activeDbIsMemory) {
    return 'mongodb-memory-server';
  }
  return process.env.TEST_MONGODB_URI?.trim() ? 'external-test-uri' : 'disconnected';
}
