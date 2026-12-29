const BUILD_APP_TYPE = 'CUSTOMER' as const;

function normalizeApiBaseUrl(raw: string): string {
  const trimmed = raw.trim().replace(/\/+$/, '');
  return /\/api\/v1$/i.test(trimmed) ? trimmed : `${trimmed}/api/v1`;
}

// Defensive: never let an env var silently switch Customer App to Driver App.
const configuredAppType = process.env.EXPO_PUBLIC_APP_TYPE?.trim().toUpperCase();
if (configuredAppType && configuredAppType !== BUILD_APP_TYPE) {
  throw new Error(
    `Invalid EXPO_PUBLIC_APP_TYPE="${configuredAppType}" for Taxi Customer app (expected "${BUILD_APP_TYPE}").`,
  );
}

export const APP_TYPE = BUILD_APP_TYPE;

export const appConfig = {
  appName: 'Taxi Customer',
  appType: APP_TYPE,
  apiBaseUrl: normalizeApiBaseUrl(process.env.EXPO_PUBLIC_API_URL ?? 'http://10.0.2.2:3000/api/v1'),
};
