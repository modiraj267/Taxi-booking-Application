import {
  createApi,
  fetchBaseQuery,
  type BaseQueryFn,
  type FetchArgs,
  type FetchBaseQueryError,
} from '@reduxjs/toolkit/query/react';
import { APP_TYPE, appConfig } from '../../config/env';
import { storageService } from '../storageService';
import type { AuthRefreshResponse, AuthUser } from '../../types';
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

const baseQueryWithReauth: BaseQueryFn<string | FetchArgs, unknown, FetchBaseQueryError> = async (
  args,
  api,
  extraOptions,
) => {
  let result = await rawBaseQuery(args, api, extraOptions);
  const errData = result.error?.data as { code?: string; message?: string } | undefined;

  if (result.error?.status === 403 && errData?.code && RESTRICTION_CODES.has(errData.code)) {
    await storageService.clearTokens();
    await storageService.clearPendingChallenge();
    api.dispatch(setUnauthenticated({ message: errData.message ?? 'Your account is restricted.' }));
    return result;
  }

  if (result.error?.status === 401) {
    const refreshToken = await storageService.getRefreshToken();
    if (refreshToken) {
      const refreshRes = await rawBaseQuery(
        {
          url: '/auth/refresh',
          method: 'POST',
          body: { refreshToken, appType: APP_TYPE },
        },
        api,
        extraOptions,
      );
      if (refreshRes.data) {
        const tokens = refreshRes.data as AuthRefreshResponse;
        await storageService.saveTokens(tokens.accessToken, tokens.refreshToken);
        const me = (api.getState() as { auth: { user: unknown } }).auth.user;
        if (me) {
          api.dispatch(
            setAuthenticated({
              user: me as AuthUser,
              accessToken: tokens.accessToken,
            }),
          );
        }
        result = await rawBaseQuery(args, api, extraOptions);
      } else {
        const refErr = refreshRes.error?.data as { code?: string; message?: string } | undefined;
        await storageService.clearTokens();
        api.dispatch(
          setUnauthenticated({
            message:
              refErr?.code && RESTRICTION_CODES.has(refErr.code)
                ? refErr.message ?? 'Your account is restricted.'
                : refErr?.code === 'SESSION_REVOKED'
                  ? 'Your session ended. Please sign in again.'
                  : null,
          }),
        );
      }
    }
  }
  return result;
};

export const baseApi = createApi({
  reducerPath: 'api',
  baseQuery: baseQueryWithReauth,
  tagTypes: ['Me'],
  endpoints: () => ({}),
});
