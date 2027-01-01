import {
  createApi,
  fetchBaseQuery,
  type BaseQueryFn,
  type FetchArgs,
  type FetchBaseQueryError,
} from '@reduxjs/toolkit/query/react';
import { APP_TYPE, appConfig } from '../../config/env';
import { endSession, renewSession, SessionEnded } from '../session';
import type { AuthUser } from '../../types';
import { setAuthenticated, setUnauthenticated } from '../../store/slices/authSlice';

const rawBaseQuery = fetchBaseQuery({
  baseUrl: appConfig.apiBaseUrl,
  timeout: 10000,
  prepareHeaders: (headers, { getState }) => {
    headers.set('X-App-Type', APP_TYPE);
    const token = (getState() as { auth: { accessToken: string | null } }).auth.accessToken;
    if (token) headers.set('Authorization', `Bearer ${token}`);
    return headers;
  },
});

const RESTRICTION_CODES = new Set([
  'ACCOUNT_BLOCKED',
  'ACCOUNT_SUSPENDED',
  'ACCOUNT_DELETED',
  'ACCOUNT_RESTRICTED',
]);

type SessionState = { auth: { accessToken: string | null; user: AuthUser | null } };

const baseQueryWithReauth: BaseQueryFn<string | FetchArgs, unknown, FetchBaseQueryError> = async (
  args, api, extraOptions,
) => {
  const auth = () => (api.getState() as SessionState).auth;
  const original = auth().accessToken;
  const owner = auth().user?.id;
  let usedToken = original;
  const path = typeof args === 'string' ? args : args.url;
  let result = await rawBaseQuery(args, api, extraOptions);
  if (!original || (path.startsWith('/auth/') && path !== '/auth/me')) return result;

  async function expire(token: string, message: string) {
    if (auth().accessToken !== token) return;
    await endSession();
    if (auth().accessToken === token) api.dispatch(setUnauthenticated({ message }));
  }

  if (result.error?.status === 401 && !api.signal.aborted) {
    try {
      if (auth().accessToken === original) {
        const accessToken = await renewSession();
        const { user, accessToken: latest } = auth();
        if (user && latest === original) api.dispatch(setAuthenticated({ user, accessToken }));
      }
      usedToken = auth().accessToken;
      if (!usedToken || auth().user?.id !== owner || api.signal.aborted) return result;
      result = await rawBaseQuery(args, api, extraOptions);
      if (result.error?.status === 401) await expire(usedToken, 'Your session ended. Please sign in again.');
    } catch (error) {
      if (error instanceof SessionEnded) await expire(original, error.message);
      else return { error: { status: 'FETCH_ERROR', error: 'Could not refresh session. Check your connection.' } };
    }
  }
  const detail = result.error?.data as { code?: string; message?: string } | undefined;
  if (result.error?.status === 403 && detail?.code && RESTRICTION_CODES.has(detail.code)) {
    if (usedToken) await expire(usedToken, detail.message ?? 'Your account is restricted.');
  }
  return result;
};

export const baseApi = createApi({
  reducerPath: 'api',
  baseQuery: baseQueryWithReauth,
  tagTypes: ['Me'],
  endpoints: () => ({}),
});
