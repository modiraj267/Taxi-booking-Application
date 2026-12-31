import type { AuthUser } from '../../types';
import { baseApi } from './baseApi';

export const userApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    completeProfile: builder.mutation<
      AuthUser,
      {
        fullName?: string;
        firstName?: string;
        lastName?: string;
        email?: string;
        phone?: string;
        city?: string;
        promoCode?: string;
      }
    >({
      query: (body) => ({
        url: '/users/complete-profile',
        method: 'POST',
        body,
      }),
      invalidatesTags: ['Me'],
    }),
    updateProfile: builder.mutation<AuthUser, { fullName?: string; email?: string | null; city?: string | null }>({
      query: (body) => ({
        url: '/users/me',
        method: 'PATCH',
        body,
      }),
      invalidatesTags: ['Me'],
    }),
  }),
});

export const { useCompleteProfileMutation, useUpdateProfileMutation } = userApi;
