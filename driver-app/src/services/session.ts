import { APP_TYPE, appConfig } from '../config/env';
import type { AuthRefreshResponse, AuthUser } from '../types';
import { storageService } from './storageService';

export class SessionEnded extends Error {
  constructor(message: string, readonly status = 401) { super(message); }
}

async function request<T>(path: string, token: string, refresh = false): Promise<T> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10000);
  try {
    const response = await fetch(appConfig.apiBaseUrl + path, {
      signal: controller.signal,
      method: refresh ? 'POST' : 'GET',
      headers: {
        'X-App-Type': APP_TYPE,
        'Content-Type': 'application/json',
        ...(refresh ? {} : { Authorization: 'Bearer ' + token }),
      },
      ...(refresh ? { body: JSON.stringify({ refreshToken: token, appType: APP_TYPE }) } : {}),
    });
    if (response.status === 401 || response.status === 403) {
      const error = await response.json().catch(() => null);
      throw new SessionEnded(response.status === 403 && error?.message
        ? error.message : 'Your session ended. Please sign in again.', response.status);
    }
    if (!response.ok) throw new Error('Session service unavailable');
    return await response.json() as T;
  } finally {
    clearTimeout(timeout);
  }
}

// A rotating refresh token may be consumed only once. Do not tie this request
// to an individual screen's abort signal.
let renewal: Promise<string> | undefined;
export function renewSession() {
  if (!renewal) {
    renewal = (async () => {
      const current = await storageService.getRefreshToken();
      if (!current) throw new SessionEnded('Please sign in again.');
      const tokens = await request<AuthRefreshResponse>('/auth/refresh', current, true);
      if (!tokens.accessToken || !tokens.refreshToken) throw new Error('Invalid session response');
      if (await storageService.getRefreshToken() !== current) throw new Error('Session changed');
      await storageService.saveTokens(tokens.accessToken, tokens.refreshToken);
      return tokens.accessToken;
    })().finally(() => { renewal = undefined; });
  }
  return renewal;
}

export async function endSession() {
  await renewal?.catch(() => undefined);
  await Promise.all([storageService.clearTokens(), storageService.clearPendingChallenge()]);
}

async function restore() {
  const seen = await storageService.isOnboarded();
  let access = await storageService.getAccessToken();
  let message: string | undefined;
  try {
    if (access || await storageService.getRefreshToken()) {
      let user: AuthUser;
      if (access) {
        try {
          user = await request<AuthUser>('/auth/me', access);
        } catch (error) {
          if (!(error instanceof SessionEnded) || error.status !== 401) throw error;
          access = await renewSession();
          user = await request<AuthUser>('/auth/me', access);
        }
      } else {
        access = await renewSession();
        user = await request<AuthUser>('/auth/me', access);
      }
      if (!user?.id) throw new Error('Invalid profile response');
      return { seen, session: { user, accessToken: access } };
    }
  } catch (error) {
    if (!(error instanceof SessionEnded)) throw error;
    message = error.message;
    await endSession();
  }
  return { seen, message, challenge: await storageService.getPendingChallenge() };
}

let restoring: ReturnType<typeof restore> | undefined;
export function restoreSession() {
  restoring ??= restore().finally(() => { restoring = undefined; });
  return restoring;
}
