"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.getEnv = getEnv;
exports.isOtpConsoleLogEnabled = isOtpConsoleLogEnabled;
exports.resetEnvCache = resetEnvCache;
exports.isSwaggerEnabled = isSwaggerEnabled;
exports.getAllowedCorsOrigins = getAllowedCorsOrigins;
const dotenv_1 = __importDefault(require("dotenv"));
const zod_1 = require("zod");
dotenv_1.default.config();
const boolFromEnv = (defaultValue) => zod_1.z
    .string()
    .optional()
    .transform((val) => {
    if (val === undefined || val === '')
        return defaultValue;
    return val.toLowerCase() === 'true' || val === '1';
});
const intFromEnv = (defaultValue, min = 1, max = 10_000_000) => zod_1.z
    .string()
    .optional()
    .transform((val) => {
    if (val === undefined || val === '')
        return defaultValue;
    const n = Number(val);
    return Number.isFinite(n) ? Math.floor(n) : defaultValue;
})
    .pipe(zod_1.z.number().int().min(min).max(max));
const envSchema = zod_1.z.object({
    NODE_ENV: zod_1.z.enum(['development', 'test', 'production']).default('development'),
    HOST: zod_1.z.string().default('0.0.0.0'),
    PORT: intFromEnv(3000, 1, 65535),
    API_PREFIX: zod_1.z.string().default('/api/v1'),
    LOG_LEVEL: zod_1.z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).default('info'),
    REQUEST_TIMEOUT_MS: intFromEnv(15000, 1000, 120000),
    MONGODB_URI: zod_1.z.string().default('mongodb://127.0.0.1:27017/?replicaSet=rs0'),
    MONGODB_DB_NAME: zod_1.z.string().default('taxi_dev'),
    MONGODB_TEST_DB_NAME: zod_1.z.string().default('taxi_test'),
    MONGODB_CONNECT_TIMEOUT_MS: intFromEnv(10000, 1000, 60000),
    MONGODB_MAX_POOL_SIZE: intFromEnv(15, 2, 100),
    REDIS_URL: zod_1.z.string().default('redis://127.0.0.1:6379'),
    REDIS_KEY_PREFIX: zod_1.z.string().default('taxi:dev:'),
    REDIS_CONNECT_TIMEOUT_MS: intFromEnv(5000, 500, 30000),
    JWT_ACCESS_SECRET: zod_1.z.string().default(''),
    JWT_REFRESH_SECRET: zod_1.z.string().default(''),
    JWT_ISSUER: zod_1.z.string().default('taxi-api'),
    JWT_AUDIENCE: zod_1.z.string().default('taxi-mobile'),
    AUTH_ACCESS_TTL_SECONDS: intFromEnv(900, 60, 86400),
    AUTH_REFRESH_TTL_SECONDS: intFromEnv(2592000, 300, 31536000),
    OTP_HMAC_SECRET: zod_1.z.string().default(''),
    OTP_EXPIRY_SECONDS: intFromEnv(300, 30, 3600),
    OTP_RESEND_SECONDS: intFromEnv(60, 10, 600),
    OTP_MAX_ATTEMPTS: intFromEnv(5, 1, 20),
    OTP_MAX_SENDS_PER_HOUR: intFromEnv(5, 1, 100),
    OTP_IP_MAX_SENDS_PER_HOUR: intFromEnv(20, 1, 500),
    OTP_DELIVERY_MODE: zod_1.z.enum(['console', 'sms', 'disabled']).default('disabled'),
    OTP_INBOX_DIR: zod_1.z.string().default('./private/otp-inbox'),
    ENABLE_OTP_CONSOLE_LOG: boolFromEnv(false),
    SMTP_HOST: zod_1.z.string().default('smtp.gmail.com'),
    SMTP_PORT: intFromEnv(587, 1, 65535),
    SMTP_SECURE: boolFromEnv(false),
    SMTP_USER: zod_1.z.string().default(''),
    SMTP_PASS: zod_1.z.string().default(''),
    SMTP_FROM: zod_1.z.string().default(''),
    ADMIN_ORIGIN: zod_1.z.string().default('http://localhost:5173'),
    ADMIN_COOKIE_NAME: zod_1.z.string().default('taxi_admin_sid'),
    ADMIN_CSRF_COOKIE_NAME: zod_1.z.string().default('taxi_admin_csrf'),
    ADMIN_ACCESS_TTL_SECONDS: intFromEnv(900, 60, 86400),
    ADMIN_REFRESH_TTL_SECONDS: intFromEnv(28800, 300, 604800),
    SWAGGER_ENABLED: boolFromEnv(true),
    MAPS_PHOTON_URL: zod_1.z.string().url().default('https://photon.komoot.io'),
    MAPS_NOMINATIM_URL: zod_1.z.string().url().default('https://nominatim.openstreetmap.org'),
    MAPS_OSRM_URL: zod_1.z.string().url().default('https://router.project-osrm.org'),
    MAPS_PROVIDER_TIMEOUT_MS: intFromEnv(5000, 1000, 30000),
    MAPS_USER_AGENT: zod_1.z.string().min(3).default('TaxiBookingApp/1.0 (contact@taxibooking.local)'),
    MAPS_NOMINATIM_MIN_INTERVAL_MS: intFromEnv(1000, 0, 10000),
});
let cachedEnv = null;
function getEnv() {
    if (!cachedEnv) {
        const parsed = envSchema.safeParse(process.env);
        if (!parsed.success) {
            throw new Error(`Invalid environment configuration: ${parsed.error.issues.map((i) => i.message).join('; ')}`);
        }
        const env = parsed.data;
        if (env.NODE_ENV === 'production') {
            if (env.JWT_ACCESS_SECRET.length < 32)
                throw new Error('JWT_ACCESS_SECRET must be >= 32 chars in production');
            if (env.JWT_REFRESH_SECRET.length < 32)
                throw new Error('JWT_REFRESH_SECRET must be >= 32 chars in production');
            if (env.OTP_HMAC_SECRET.length < 32)
                throw new Error('OTP_HMAC_SECRET must be >= 32 chars in production');
            if (env.OTP_DELIVERY_MODE === 'console') {
                throw new Error('OTP_DELIVERY_MODE=console is strictly forbidden in production');
            }
            if (env.ENABLE_OTP_CONSOLE_LOG) {
                throw new Error('ENABLE_OTP_CONSOLE_LOG must be false in production');
            }
        }
        cachedEnv = env;
    }
    return cachedEnv;
}
function isOtpConsoleLogEnabled(env = getEnv()) {
    // Strictly requires NODE_ENV=development, OTP_DELIVERY_MODE=console, AND ENABLE_OTP_CONSOLE_LOG=true.
    // Never prints OTPs in production or test regardless of env flags.
    return (env.NODE_ENV === 'development' &&
        env.OTP_DELIVERY_MODE === 'console' &&
        env.ENABLE_OTP_CONSOLE_LOG === true);
}
function resetEnvCache() {
    cachedEnv = null;
}
function isSwaggerEnabled(env = getEnv()) {
    return env.SWAGGER_ENABLED && env.NODE_ENV !== 'production';
}
function getAllowedCorsOrigins(env = getEnv()) {
    const base = env.ADMIN_ORIGIN.split(',').map((s) => s.trim()).filter(Boolean);
    if (env.NODE_ENV !== 'production') {
        const out = new Set(base);
        for (const o of base) {
            if (o.includes('localhost'))
                out.add(o.replace('localhost', '127.0.0.1'));
            if (o.includes('127.0.0.1'))
                out.add(o.replace('127.0.0.1', 'localhost'));
        }
        if (isSwaggerEnabled(env)) {
            out.add(`http://localhost:${env.PORT}`);
            out.add(`http://127.0.0.1:${env.PORT}`);
        }
        // Always allow configured dev origins explicitly
        return [...out];
    }
    return base;
}
//# sourceMappingURL=env.js.map