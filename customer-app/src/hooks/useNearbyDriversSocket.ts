import { useEffect, useRef, useState } from 'react';
import { io, type Socket } from 'socket.io-client';
import { appConfig } from '../config/env';
import {
  useGetNearbyDriversQuery,
  type NearbyDriver,
  type NearbyVehicleFilter,
} from '../services/api/mapsApi';
import { useAppSelector } from '../store';

export function useNearbyDriversSocket(params: {
  lat: number | null;
  lng: number | null;
  radiusMeters?: number;
  category?: NearbyVehicleFilter;
  enabled?: boolean;
}) {
  const accessToken = useAppSelector((s) => s.auth.accessToken);
  const [socketConnected, setSocketConnected] = useState(false);
  const [liveDrivers, setLiveDrivers] = useState<NearbyDriver[]>([]);
  const socketRef = useRef<Socket | null>(null);

  const enabled = Boolean(params.enabled && params.lat !== null && params.lng !== null && accessToken);
  const radiusMeters = params.radiusMeters ?? 3000;
  const category: NearbyVehicleFilter = params.category ?? 'ALL';

  // Fallback HTTP polling runs only when Socket.IO is disconnected.
  const { data: polledData } = useGetNearbyDriversQuery(
    {
      lat: params.lat ?? appConfig.defaultLocation.lat,
      lng: params.lng ?? appConfig.defaultLocation.lng,
      radiusMeters,
      category,
    },
    {
      skip: !enabled || socketConnected,
      pollingInterval: socketConnected ? 0 : 8000,
    },
  );

  useEffect(() => {
    if (!enabled || !accessToken) {
      if (socketRef.current) {
        socketRef.current.disconnect();
        socketRef.current = null;
      }
      setSocketConnected(false);
      return;
    }

    const socket = io(`${appConfig.socketUrl}/ride`, {
      path: '/socket.io',
      transports: ['websocket', 'polling'],
      auth: {
        token: accessToken,
        appType: 'CUSTOMER',
      },
      reconnectionAttempts: 5,
      reconnectionDelay: 2000,
    });

    socketRef.current = socket;

    socket.on('connect', () => {
      setSocketConnected(true);
    });

    socket.on('disconnect', () => {
      setSocketConnected(false);
    });

    socket.on('connect_error', () => {
      setSocketConnected(false);
    });

    socket.on('map:nearby-drivers', (payload: { drivers?: NearbyDriver[] }) => {
      if (Array.isArray(payload?.drivers)) {
        setLiveDrivers(payload.drivers);
      }
    });

    return () => {
      socket.emit('map:unsubscribe-area');
      socket.disconnect();
      socketRef.current = null;
      setSocketConnected(false);
    };
  }, [enabled, accessToken]);

  useEffect(() => {
    if (!socketConnected || !socketRef.current || params.lat === null || params.lng === null) return;
    socketRef.current.emit('map:subscribe-area', {
      lat: params.lat,
      lng: params.lng,
      radiusMeters,
      category,
    });
  }, [socketConnected, params.lat, params.lng, radiusMeters, category]);

  return {
    drivers: socketConnected ? liveDrivers : (polledData?.drivers ?? liveDrivers),
    isLiveSocket: socketConnected,
  };
}
