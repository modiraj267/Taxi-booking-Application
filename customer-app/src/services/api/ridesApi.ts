import { useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { io } from 'socket.io-client';
import { appConfig } from '../../config/env';
import { useAppSelector } from '../../store';
import { baseApi } from './baseApi';
import type { RouteCoordinate } from './mapsApi';

export type RidePoint = RouteCoordinate & { label: string };
export type FareBreakdown = {
  currency: 'INR';
  baseFare: number;
  distanceFare: number;
  timeFare: number;
  total: number;
};
export type RideEstimateResponse = {
  distanceMeters: number;
  durationSeconds: number;
  polyline: string;
  currency: 'INR';
  fares: {
    auto: FareBreakdown;
    car: FareBreakdown;
  };
};
export type Ride = {
  id: string;
  pickup: RidePoint;
  destination: RidePoint;
  stops: RidePoint[];
  vehicle: 'auto' | 'car';
  driverName?: string;
  otp?: string;
  fare?: FareBreakdown;
  paymentMethod?: string;
  status: 'searching' | 'accepted' | 'arrived' | 'started';
  distanceMeters: number;
  durationSeconds: number;
  polyline: string;
};
type Snapshot = {
  ride: Ride | null;
  offer: Ride | null;
  location?: RouteCoordinate;
  online: boolean;
  last?: { id: string; status: string };
};

export const ridesApi = baseApi.injectEndpoints({
  endpoints: builder => ({
    rideState: builder.query<Snapshot, void>({ query: () => '/rides/state', keepUnusedDataFor: 0 }),
    estimateRide: builder.mutation<
      RideEstimateResponse,
      { origin: RouteCoordinate; destination: RouteCoordinate; stops?: RouteCoordinate[] }
    >({
      query: (body) => ({
        url: '/rides/estimate',
        method: 'POST',
        body: { origin: body.origin, destination: body.destination, stops: body.stops ?? [] },
      }),
    }),
    rideAction: builder.mutation<{ id?: string }, { path: string; body?: object }>({
      query: ({ path, body }) => ({ url: '/rides/' + path, method: 'POST', body: body ?? {} }),
    }),
  }),
});

export function rideError(error: unknown) {
  return (error as { data?: { message?: string } })?.data?.message || 'Unable to sync ride. Check your connection.';
}

const selectSnapshot = ridesApi.endpoints.rideState.select();

export function useDispatchState() {
  const token = useAppSelector(s => s.auth.accessToken);
  const [foreground, setForeground] = useState(AppState.currentState === 'active' || AppState.currentState == null);
  const [connected, setConnected] = useState(false);
  const active = useAppSelector(s => {
    const data = selectSnapshot(s).data;
    return !!(data?.ride || data?.offer);
  });
  const state = ridesApi.useRideStateQuery(undefined, {
    skip: !token, pollingInterval: foreground ? (connected && !active ? 60000 : 10000) : 0, refetchOnMountOrArgChange: true,
  });
  const { refetch } = state;
  const fetching = useRef(state.isFetching);
  fetching.current = state.isFetching;
  useEffect(() => {
    const sub = AppState.addEventListener('change', status => setForeground(status === 'active'));
    return () => sub.remove();
  }, []);
  useEffect(() => {
    setConnected(false);
    if (!foreground || !token) return;
    const socket = io(appConfig.apiBaseUrl.split('/').slice(0, 3).join('/'), {
      transports: ['websocket'], auth: { token }, forceNew: true,
      reconnectionAttempts: 5, reconnectionDelay: 1500, reconnectionDelayMax: 15000,
    });
    let timer: ReturnType<typeof setTimeout> | undefined;
    let disposed = false;
    const sync = () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        if (!disposed) void refetch();
      }, 150);
    };
    let first = true;
    socket.on('connect', () => {
      setConnected(true);
      if (!first || !fetching.current) sync();
      first = false;
    });
    socket.on('disconnect', () => setConnected(false));
    socket.on('ride:changed', sync);
    return () => {
      disposed = true;
      clearTimeout(timer);
      socket.removeAllListeners();
      socket.disconnect();
    };
  }, [token, foreground, refetch]);
  return { ...state, foreground };
}
