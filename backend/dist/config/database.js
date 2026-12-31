"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.connectMongo = connectMongo;
exports.disconnectMongo = disconnectMongo;
exports.checkMongoHealth = checkMongoHealth;
exports.isMongoConnected = isMongoConnected;
exports.supportsMongoTransactions = supportsMongoTransactions;
exports.withTransaction = withTransaction;
exports.sanitizeMongoError = sanitizeMongoError;
const mongoose_1 = __importDefault(require("mongoose"));
const env_1 = require("./env");
const logger_1 = require("./logger");
let connected = false;
let supportsTransactionsCached = null;
async function connectMongo(options) {
    const env = (0, env_1.getEnv)();
    const uri = options?.uri ?? env.MONGODB_URI;
    const dbName = options?.dbName ?? (env.NODE_ENV === 'test' ? env.MONGODB_TEST_DB_NAME : env.MONGODB_DB_NAME);
    mongoose_1.default.set('strictQuery', true);
    // Never auto-build indexes in production; use explicit db:indexes script.
    mongoose_1.default.set('autoIndex', env.NODE_ENV !== 'production');
    const conn = await mongoose_1.default.connect(uri, {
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
    if (env.NODE_ENV !== 'production' && mongoose_1.default.connection.db) {
        try {
            const usersColl = mongoose_1.default.connection.db.collection('users');
            const indexes = await usersColl.indexes();
            const legacyPhoneIdx = indexes.find((idx) => idx.name === 'phoneE164_1' && idx.unique && !idx.partialFilterExpression);
            if (legacyPhoneIdx) {
                await usersColl.dropIndex('phoneE164_1');
                await usersColl.createIndex({ phoneE164: 1 }, { unique: true, partialFilterExpression: { phoneE164: { $type: 'string' } } });
                logger_1.logger.info('Migrated users.phoneE164_1 index to partial unique index');
            }
        }
        catch (err) {
            logger_1.logger.warn({ err: sanitizeMongoError(err) }, 'Could not check/migrate users.phoneE164_1 index');
        }
    }
    mongoose_1.default.connection.on('disconnected', () => {
        connected = false;
        logger_1.logger.warn('MongoDB disconnected');
    });
    mongoose_1.default.connection.on('reconnected', () => {
        connected = true;
        logger_1.logger.info('MongoDB reconnected');
    });
    mongoose_1.default.connection.on('error', (err) => {
        logger_1.logger.error({ err: sanitizeMongoError(err) }, 'MongoDB connection error');
    });
    logger_1.logger.info({ dbName }, 'MongoDB connected');
    return conn;
}
async function disconnectMongo() {
    if (mongoose_1.default.connection.readyState !== 0) {
        await mongoose_1.default.disconnect();
    }
    connected = false;
    supportsTransactionsCached = null;
}
async function checkMongoHealth() {
    if (mongoose_1.default.connection.readyState !== 1 || !mongoose_1.default.connection.db) {
        return { status: 'down' };
    }
    const start = Date.now();
    try {
        await mongoose_1.default.connection.db.admin().command({ ping: 1 });
        return { status: 'up', latencyMs: Date.now() - start };
    }
    catch {
        return { status: 'down' };
    }
}
function isMongoConnected() {
    return connected && mongoose_1.default.connection.readyState === 1;
}
/**
 * Checks whether the connected MongoDB topology supports multi-document transactions
 * (replica set or Atlas or sharded cluster). Standalone mongod returns false.
 */
async function supportsMongoTransactions() {
    if (supportsTransactionsCached !== null)
        return supportsTransactionsCached;
    if (mongoose_1.default.connection.readyState !== 1 || !mongoose_1.default.connection.db)
        return false;
    try {
        const hello = await mongoose_1.default.connection.db.admin().command({ hello: 1 });
        supportsTransactionsCached = Boolean(hello.setName || hello.msg === 'isdbgrid');
        return supportsTransactionsCached;
    }
    catch {
        return false;
    }
}
/**
 * Executes work inside a MongoDB transaction when supported (Atlas / Replica Set).
 * Fails closed when `requireTransaction` is true and topology lacks replica set support.
 */
async function withTransaction(work, requireTransaction = false) {
    const canTx = await supportsMongoTransactions();
    if (!canTx) {
        if (requireTransaction) {
            throw new Error('MongoDB replica set or Atlas is required for atomic transactions');
        }
        return work(null);
    }
    const session = await mongoose_1.default.startSession();
    try {
        let result;
        await session.withTransaction(async () => {
            result = await work(session);
        });
        return result;
    }
    finally {
        await session.endSession();
    }
}
function sanitizeMongoError(err) {
    const msg = err instanceof Error ? err.message : String(err ?? 'Unknown MongoDB error');
    return msg
        .replace(/mongodb(?:\+srv)?:\/\/\S+/gi, 'mongodb://[REDACTED]')
        .slice(0, 240);
}
//# sourceMappingURL=database.js.map