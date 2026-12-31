import { baseApi } from './baseApi';

export type VehicleCategory = 'BIKE' | 'AUTO' | 'MINI' | 'SEDAN' | 'SUV';
export type NearbyVehicleFilter = 'ALL' | VehicleCategory;

export interface PlaceSuggestion {
  placeId: string;
  title: string;
  subtitle: string;
  address: string;
  city: string | null;
  postalCode: string | null;
  lat: number;
  lng: number;
  distanceMeters: number | null;
}

export interface PlaceDetails {
  placeId: string;
  name: string;
  address: string;
  city: string | null;
  postalCode: string | null;
  lat: number;
  lng: number;
}

export interface ReverseGeocodeResult {
  address: string;
  shortName: string;
  city: string | null;
  postalCode: string | null;
  lat: number;
  lng: number;
}

export interface RouteResponse {
  distanceMeters: number;
  durationSeconds: number;
  polyline: string;
}

export interface NearbyDriver {
  driverId: string;
  category: VehicleCategory;
  lat: number;
  lng: number;
  heading: number;
  distanceMeters: number;
  etaSeconds: number;
}

export interface RouteRequest {
  origin: { lat: number; lng: number };
  destination: { lat: number; lng: number };
  stops?: Array<{ lat: number; lng: number }>;
}

export const mapsApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    autocomplete: builder.query<
      { items: PlaceSuggestion[] },
      { q: string; lat?: number; lng?: number; limit?: number }
    >({
      query: (params) => ({
        url: '/maps/autocomplete',
        params: {
          q: params.q,
          ...(params.lat !== undefined ? { lat: params.lat } : {}),
          ...(params.lng !== undefined ? { lng: params.lng } : {}),
          limit: params.limit ?? 6,
        },
      }),
    }),
    getPlaceDetails: builder.query<PlaceDetails, { placeId: string }>({
      query: ({ placeId }) => ({
        url: '/maps/place-details',
        params: { placeId },
      }),
    }),
    reverseGeocode: builder.query<ReverseGeocodeResult, { lat: number; lng: number }>({
      query: ({ lat, lng }) => ({
        url: '/maps/reverse-geocode',
        params: { lat, lng },
      }),
    }),
    computeRoute: builder.mutation<RouteResponse, RouteRequest>({
      query: (body) => ({
        url: '/maps/route',
        method: 'POST',
        body,
      }),
    }),
    getNearbyDrivers: builder.query<
      { drivers: NearbyDriver[] },
      { lat: number; lng: number; radiusMeters?: number; category?: NearbyVehicleFilter }
    >({
      query: (params) => ({
        url: '/maps/nearby-drivers',
        params: {
          lat: params.lat,
          lng: params.lng,
          radiusMeters: params.radiusMeters ?? 3000,
          category: params.category ?? 'ALL',
        },
      }),
    }),
  }),
});

export const {
  useAutocompleteQuery,
  useLazyGetPlaceDetailsQuery,
  useLazyReverseGeocodeQuery,
  useComputeRouteMutation,
  useGetNearbyDriversQuery,
} = mapsApi;
