import { baseApi } from './baseApi';

export type VehicleCategory = 'BIKE' | 'AUTO' | 'MINI' | 'SEDAN' | 'SUV';

export interface DriverLocationPayload {
  lat: number;
  lng: number;
  heading?: number;
  speedKmh?: number;
  accuracy?: number;
  category?: VehicleCategory;
  rideId?: string;
}

export const locationApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    sendDriverLocation: builder.mutation<void, DriverLocationPayload>({
      query: (body) => ({
        url: '/drivers/me/location',
        method: 'POST',
        body,
      }),
    }),
  }),
});

export const { useSendDriverLocationMutation } = locationApi;
