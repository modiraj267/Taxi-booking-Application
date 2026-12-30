import mongoose from 'mongoose';
import { getEnv } from './env';
import { logger } from './logger';

let connected = false;
let supportsTransactionsCached: boolean | null = null;

export async function connectMongo(options?: {
  uri?: string;
  dbName?: string;
}): Promise<typeof mongoose> {
  const env = getEnv();
  const uri = options?.uri ?? env.MONGODB_URI;
  const dbName = options?.dbName ?? (env.NODE_ENV === 'test' ? env.MONGODB_TEST_DB_NAME : env.MONGODB_DB_NAME);

  mongoose.set('strictQuery', true);
  // Never auto-build indexes in production; use explicit db:indexes script.
  mongoose.set('autoIndex', env.NODE_ENV !== 'production');

  const conn = await mongoose.connect(uri, {
    dbName,
    maxPoolSize: env.MONGODB_MAX_POOL_SIZE,
    minPoolSize: 1,
    serverSelectionTimeoutMS: env.MONGODB_CONNECT_TIMEOUT_MS,
    connectTimeoutMS: env.MONGODB_CONNECT_TIMEOUT_MS,
    socketTimeoutMS: 30000,
    retryWrites: true,
    w: 'majority',
  });

  connected = true;
  supportsTransactionsCached = null;

  // Migrate legacy non-partial unique index on users.phoneE164 if present so email-only drivers can exist.
  if (env.NODE_ENV !== 'production' && mongoose.connection.db) {
    try {
      const usersColl = mongoose.connection.db.collection('users');
      const indexes = await usersColl.indexes();
      const legacyPhoneIdx = indexes.find(
        (idx) => idx.name === 'phoneE164_1' && idx.unique && !idx.partialFilterExpression,
      );
      if (legacyPhoneIdx) {
        await usersColl.dropIndex('phoneE164_1');
        await usersColl.createIndex(
          { phoneE164: 1 },
          { unique: true, partialFilterExpression: { phoneE164: { $type: 'string' } } },
        );
        logger.info('Migrated users.phoneE164_1 index to partial unique index');
      }
    } catch (err) {
      logger.warn({ err: sanitizeMongoError(err) }, 'Could not check/migrate users.phoneE164_1 index');
    }
  }

  mongoose.connection.on('disconnected', () => {
    connected = false;
    logger.warn('MongoDB disconnected');
  });
  mongoose.connection.on('reconnected', () => {
    connected = true;
    logger.info('MongoDB reconnected');
  });
  mongoose.connection.on('error', (err) => {
    logger.error({ err: sanitizeMongoError(err) }, 'MongoDB connection error');
  });

  logger.info({ dbName }, 'MongoDB connected');
  return conn;
}

export async function disconnectMongo(): Promise<void> {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
  connected = false;
  supportsTransactionsCached = null;
}

export async function checkMongoHealth(): Promise<{ status: 'up' | 'down'; latencyMs?: number }> {
  if (mongoose.connection.readyState !== 1 || !mongoose.connection.db) {
    return { status: 'down' };
  }
  const start = Date.now();
  try {
    await mongoose.connection.db.admin().command({ ping: 1 });
    return { status: 'up', latencyMs: Date.now() - start };
  } catch {
    return { status: 'down' };
  }
}

export function isMongoConnected(): boolean {
  return connected && mongoose.connection.readyState === 1;
}

/**
 * Checks whether the connected MongoDB topology supports multi-document transactions
 * (replica set or Atlas or sharded cluster). Standalone mongod returns false.
 */
export async function supportsMongoTransactions(): Promise<boolean> {
  if (supportsTransactionsCached !== null) return supportsTransactionsCached;
  if (mongoose.connection.readyState !== 1 || !mongoose.connection.db) return false;
  try {
    const hello = await mongoose.connection.db.admin().command({ hello: 1 });
    supportsTransactionsCached = Boolean(hello.setName || hello.msg === 'isdbgrid');
    return supportsTransactionsCached;
  } catch {
    return false;
  }
}

/**
 * Executes work inside a MongoDB transaction when supported (Atlas / Replica Set).
 * Fails closed when `requireTransaction` is true and topology lacks replica set support.
 */
export async function withTransaction<T>(
  work: (session: mongoose.ClientSession | null) => Promise<T>,
  requireTransaction = false,
): Promise<T> {
  const canTx = await supportsMongoTransactions();
  if (!canTx) {
    if (requireTransaction) {
      throw new Error('MongoDB replica set or Atlas is required for atomic transactions');
    }
    return work(null);
  }
  const session = await mongoose.startSession();
  try {
    let result!: T;
    await session.withTransaction(async () => {
      result = await work(session);
    });
    return result;
  } finally {
    await session.endSession();
  }
}

export function sanitizeMongoError(err: unknown): string {
  const msg = err instanceof Error ? err.message : String(err ?? 'Unknown MongoDB error');
  return msg
    .replace(/mongodb(?:\+srv)?:\/\/\S+/gi, 'mongodb://[REDACTED]')
    .slice(0, 240);
}
