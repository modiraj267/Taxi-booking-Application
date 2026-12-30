import { APP_TYPE } from '../../config/env';
import type { AuthSessionResponse, AuthUser, OtpChallengeResponse } from '../../types';
import { baseApi } from './baseApi';

export type SendOtpPayload =
  | { email: string; intent: 'LOGIN' | 'REGISTER' }
  | { phone: string; intent: 'LOGIN' | 'REGISTER' };

export const authApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    sendOtp: builder.mutation<OtpChallengeResponse, SendOtpPayload>({
      query: (body) => ({
        url: '/auth/send-otp',
        method: 'POST',
        body: { ...body, appType: APP_TYPE },
      }),
    }),
    resendOtp: builder.mutation<OtpChallengeResponse, { challengeId: string }>({
      query: ({ challengeId }) => ({
        url: '/auth/resend-otp',
        method: 'POST',
        body: { challengeId, appType: APP_TYPE },
      }),
    }),
    verifyOtp: builder.mutation<AuthSessionResponse, { challengeId: string; otp: string }>({
      query: ({ challengeId, otp }) => ({
        url: '/auth/verify-otp',
        method: 'POST',
        body: { challengeId, otp, appType: APP_TYPE },
      }),
      invalidatesTags: ['Me'],
    }),
    logout: builder.mutation<void, { refreshToken: string }>({
      query: ({ refreshToken }) => ({
        url: '/auth/logout',
        method: 'POST',
        body: { refreshToken, appType: APP_TYPE },
      }),
    }),
    getMe: builder.query<AuthUser, void>({
      query: () => '/auth/me',
      providesTags: ['Me'],
    }),
  }),
});

export const {
  useSendOtpMutation,
  useResendOtpMutation,
  useVerifyOtpMutation,
  useLogoutMutation,
  useLazyGetMeQuery,
} = authApi;
