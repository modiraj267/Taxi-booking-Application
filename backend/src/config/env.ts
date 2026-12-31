import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config();

const boolFromEnv = (defaultValue: boolean) =>
  z
    .string()
    .optional()
    .transform((val) => {
      if (val === undefined || val === '') return defaultValue;
      return val.toLowerCase() === 'true' || val === '1';
    });

const intFromEnv = (defaultValue: number, min = 1, max = 10_000_000) =>
  z
    .string()
    .optional()
    .transform((val) => {
      if (val === undefined || val === '') return defaultValue;
      const n = Number(val);
      return Number.isFinite(n) ? Math.floor(n) : defaultValue;
    })
    .pipe(z.number().int().min(min).max(max));

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  HOST: z.string().default('0.0.0.0'),
  PORT: intFromEnv(3000, 1, 65535),
  API_PREFIX: z.string().default('/api/v1'),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).default('info'),
  REQUEST_TIMEOUT_MS: intFromEnv(15000, 1000, 120000),

  MONGODB_URI: z.string().default('mongodb://127.0.0.1:27017/?replicaSet=rs0'),
  MONGODB_DB_NAME: z.string().default('taxi_dev'),
  MONGODB_TEST_DB_NAME: z.string().default('taxi_test'),
  MONGODB_CONNECT_TIMEOUT_MS: intFromEnv(10000, 1000, 60000),
  MONGODB_MAX_POOL_SIZE: intFromEnv(15, 2, 100),

  REDIS_URL: z.string().default('redis://127.0.0.1:6379'),
  REDIS_KEY_PREFIX: z.string().default('taxi:dev:'),
  REDIS_CONNECT_TIMEOUT_MS: intFromEnv(5000, 500, 30000),

  JWT_ACCESS_SECRET: z.string().default(''),
  JWT_REFRESH_SECRET: z.string().default(''),
  JWT_ISSUER: z.string().default('taxi-api'),
  JWT_AUDIENCE: z.string().default('taxi-mobile'),
  AUTH_ACCESS_TTL_SECONDS: intFromEnv(900, 60, 86400),
  AUTH_REFRESH_TTL_SECONDS: intFromEnv(2592000, 300, 31536000),

  OTP_HMAC_SECRET: z.string().default(''),
  OTP_EXPIRY_SECONDS: intFromEnv(300, 30, 3600),
  OTP_RESEND_SECONDS: intFromEnv(60, 10, 600),
  OTP_MAX_ATTEMPTS: intFromEnv(5, 1, 20),
  OTP_MAX_SENDS_PER_HOUR: intFromEnv(5, 1, 100),
  OTP_IP_MAX_SENDS_PER_HOUR: intFromEnv(20, 1, 500),
  OTP_DELIVERY_MODE: z.enum(['console', 'sms', 'disabled']).default('disabled'),
  OTP_INBOX_DIR: z.string().default('./private/otp-inbox'),
  ENABLE_OTP_CONSOLE_LOG: boolFromEnv(false),

  SMTP_HOST: z.string().default('smtp.gmail.com'),
  SMTP_PORT: intFromEnv(587, 1, 65535),
  SMTP_SECURE: boolFromEnv(false),
  SMTP_USER: z.string().default(''),
  SMTP_PASS: z.string().default(''),
  SMTP_FROM: z.string().default(''),

  ADMIN_ORIGIN: z.string().default('http://localhost:5173'),
  ADMIN_COOKIE_NAME: z.string().default('taxi_admin_sid'),
  ADMIN_CSRF_COOKIE_NAME: z.string().default('taxi_admin_csrf'),
  ADMIN_ACCESS_TTL_SECONDS: intFromEnv(900, 60, 86400),
  ADMIN_REFRESH_TTL_SECONDS: intFromEnv(28800, 300, 604800),

  SWAGGER_ENABLED: boolFromEnv(true),

  OSM_NOMINATIM_URL: z.string().url().default('https://nominatim.openstreetmap.org'),
  OSM_OSRM_URL: z.string().url().default('https://router.project-osrm.org'),
  OSM_USER_AGENT: z.string().min(3).default('TaxiBookingApp/1.0 (dev@localhost)'),
  OSM_DEFAULT_COUNTRY_CODES: z.string().default('in'),
  OSM_REQUEST_TIMEOUT_MS: intFromEnv(5000, 500, 30000),
  OSM_AUTOCOMPLETE_CACHE_TTL_SEC: intFromEnv(300, 10, 86400),
  OSM_REVERSE_CACHE_TTL_SEC: intFromEnv(86400, 60, 604800),
  OSM_ROUTE_CACHE_TTL_SEC: intFromEnv(180, 10, 3600),
  DRIVER_LOCATION_TTL_SEC: intFromEnv(60, 10, 600),
  MAP_NEARBY_MAX_RADIUS_METERS: intFromEnv(10000, 100, 50000),
  MAP_REQUIRE_VERIFIED_DRIVER: boolFromEnv(false),
  SOCKET_IO_ENABLED: boolFromEnv(true),
});

export type AppEnv = z.infer<typeof envSchema>;
let cachedEnv: AppEnv | null = null;

export function getEnv(): AppEnv {
  if (!cachedEnv) {
    const parsed = envSchema.safeParse(process.env);
    if (!parsed.success) {
      throw new Error(`Invalid environment configuration: ${parsed.error.issues.map((i) => i.message).join('; ')}`);
    }
    const env = parsed.data;
    if (env.NODE_ENV === 'production') {
      if (env.JWT_ACCESS_SECRET.length < 32) throw new Error('JWT_ACCESS_SECRET must be >= 32 chars in production');
      if (env.JWT_REFRESH_SECRET.length < 32) throw new Error('JWT_REFRESH_SECRET must be >= 32 chars in production');
      if (env.OTP_HMAC_SECRET.length < 32) throw new Error('OTP_HMAC_SECRET must be >= 32 chars in production');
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

export function isOtpConsoleLogEnabled(env: AppEnv = getEnv()): boolean {
  // Strictly requires NODE_ENV=development, OTP_DELIVERY_MODE=console, AND ENABLE_OTP_CONSOLE_LOG=true.
  // Never prints OTPs in production or test regardless of env flags.
  return (
    env.NODE_ENV === 'development' &&
    env.OTP_DELIVERY_MODE === 'console' &&
    env.ENABLE_OTP_CONSOLE_LOG === true
  );
}

export function resetEnvCache(): void {
  cachedEnv = null;
}

export function isSwaggerEnabled(env: AppEnv = getEnv()): boolean {
  return env.SWAGGER_ENABLED && env.NODE_ENV !== 'production';
}

export function getAllowedCorsOrigins(env: AppEnv = getEnv()): string[] {
  const base = env.ADMIN_ORIGIN.split(',').map((s) => s.trim()).filter(Boolean);
  if (env.NODE_ENV !== 'production') {
    const out = new Set<string>(base);
    for (const o of base) {
      if (o.includes('localhost')) out.add(o.replace('localhost', '127.0.0.1'));
      if (o.includes('127.0.0.1')) out.add(o.replace('127.0.0.1', 'localhost'));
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
