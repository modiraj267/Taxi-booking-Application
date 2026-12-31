import { useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { io } from 'socket.io-client';
import { appConfig } from '../../config/env';
import { useAppSelector } from '../../store';
import { baseApi } from './baseApi';
import type { RouteCoordinate } from './mapsApi';

export type RidePoint = RouteCoordinate & { label: string };
export type Ride = {
  id: string;
  pickup: RidePoint;
  destination: RidePoint;
  stops: RidePoint[];
  vehicle: 'auto' | 'car';
  driverName?: string;
  otp?: string;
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
    rideAction: builder.mutation<{ id?: string }, { path: string; body?: object }>({
      query: ({ path, body }) => ({ url: '/rides/' + path, method: 'POST', body: body ?? {} }),
    }),
  }),
});

export function rideError(error: unknown) {
  return (error as { data?: { message?: string } })?.data?.message || 'Unable to sync ride. Check your connection.';
}

export function useDispatchState() {
  const token = useAppSelector(s => s.auth.accessToken);
  const [foreground, setForeground] = useState(AppState.currentState !== 'background');
  const state = ridesApi.useRideStateQuery(undefined, {
    skip: !token, pollingInterval: foreground ? 10000 : 0, refetchOnMountOrArgChange: true,
  });
  const { refetch } = state;
  useEffect(() => {
    const sub = AppState.addEventListener('change', status => setForeground(status === 'active'));
    return () => sub.remove();
  }, []);
  useEffect(() => {
    if (!foreground || !token) return;
    const socket = io(appConfig.apiBaseUrl.split('/').slice(0, 3).join('/'), {
      transports: ['websocket'], auth: { token }, forceNew: true,
    });
    const sync = () => { void refetch(); };
    socket.on('connect', sync);
    socket.on('ride:changed', sync);
    return () => { socket.disconnect(); };
  }, [token, foreground, refetch]);
  return { ...state, foreground };
}
