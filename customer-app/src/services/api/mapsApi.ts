import { baseApi } from './baseApi';

export interface AutocompletePlaceItem {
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

export interface PlaceDetailsResponse {
  placeId: string;
  name: string;
  address: string;
  city: string | null;
  postalCode: string | null;
  lat: number;
  lng: number;
}

export interface ReverseGeocodeResponse {
  pickupAddress?: string;
  address: string;
  shortName: string;
  city: string | null;
  postalCode: string | null;
  lat: number;
  lng: number;
}

export interface RouteCoordinate {
  lat: number;
  lng: number;
}

export interface RouteResponse {
  distanceMeters: number;
  durationSeconds: number;
  polyline: string;
}

export const mapsApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    autocompletePlaces: builder.query<
      { items: AutocompletePlaceItem[] },
      { q: string; lat?: number; lng?: number; limit?: number }
    >({
      query: ({ q, lat, lng, limit = 6 }) => {
        const params = new URLSearchParams({ q, limit: String(limit) });
        if (lat !== undefined && lng !== undefined) {
          params.set('lat', String(lat));
          params.set('lng', String(lng));
        }
        return `/maps/autocomplete?${params.toString()}`;
      },
    }),

    getPlaceDetails: builder.query<PlaceDetailsResponse, { placeId: string }>({
      query: ({ placeId }) => `/maps/place-details?placeId=${encodeURIComponent(placeId)}`,
    }),

    reverseGeocode: builder.query<ReverseGeocodeResponse, { lat: number; lng: number }>({
      query: ({ lat, lng }) => `/maps/reverse-geocode?lat=${lat}&lng=${lng}`,
    }),

    computeRoute: builder.mutation<
      RouteResponse,
      { origin: RouteCoordinate; destination: RouteCoordinate; stops?: RouteCoordinate[] }
    >({
      query: (body) => ({
        url: '/maps/route',
        method: 'POST',
        body: {
          origin: body.origin,
          destination: body.destination,
          stops: body.stops ?? [],
        },
      }),
    }),
  }),
  overrideExisting: false,
});

export const {
  useLazyAutocompletePlacesQuery,
  useLazyGetPlaceDetailsQuery,
  useLazyReverseGeocodeQuery,
  useComputeRouteMutation,
} = mapsApi;
