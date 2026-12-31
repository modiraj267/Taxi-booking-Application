import * as Location from 'expo-location';
import { useCallback, useEffect, useRef, useState } from 'react';
import { io, type Socket } from 'socket.io-client';
import { appConfig } from '../config/env';
import {
  useSendDriverLocationMutation,
  type DriverLocationPayload,
  type VehicleCategory,
} from '../services/api/locationApi';
import { useAppSelector } from '../store';

export interface DriverPosition {
  lat: number;
  lng: number;
  heading: number;
  speedKmh: number;
  accuracy: number;
  updatedAt: number;
}

export function useDriverLocationBroadcast(category: VehicleCategory) {
  const accessToken = useAppSelector((s) => s.auth.accessToken);
  const [sharing, setSharing] = useState(false);
  const [socketConnected, setSocketConnected] = useState(false);
  const [position, setPosition] = useState<DriverPosition | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [sendLocationHttp] = useSendDriverLocationMutation();

  const socketRef = useRef<Socket | null>(null);
  const watcherRef = useRef<Location.LocationSubscription | null>(null);
  const categoryRef = useRef<VehicleCategory>(category);
  categoryRef.current = category;

  const stopSharing = useCallback(async () => {
    setSharing(false);
    if (watcherRef.current) {
      watcherRef.current.remove();
      watcherRef.current = null;
    }
    if (socketRef.current) {
      if (socketRef.current.connected) {
        socketRef.current.emit('driver:location:offline');
      }
      socketRef.current.disconnect();
      socketRef.current = null;
    }
    setSocketConnected(false);
  }, []);

  const pushPayload = useCallback(
    (payload: DriverLocationPayload) => {
      const socket = socketRef.current;
      if (socket && socket.connected) {
        socket.emit('driver:location:update', payload);
      } else {
        void sendLocationHttp(payload).catch(() => undefined);
      }
    },
    [sendLocationHttp],
  );

  const startSharing = useCallback(async () => {
    setError(null);
    if (!accessToken) {
      setError('Sign in required before sharing location.');
      return;
    }

    const enabled = await Location.hasServicesEnabledAsync();
    if (!enabled) {
      setError('Please turn on GPS / Location Services on your device.');
      return;
    }

    const perm = await Location.requestForegroundPermissionsAsync();
    if (perm.status !== 'granted') {
      setError('Location permission denied. Enable it in Settings to go online.');
      return;
    }

    const socket = io(`${appConfig.socketUrl}/driver`, {
      path: '/socket.io',
      transports: ['websocket', 'polling'],
      auth: {
        token: accessToken,
        appType: 'DRIVER',
      },
      reconnectionAttempts: 5,
      reconnectionDelay: 2000,
    });
    socketRef.current = socket;

    socket.on('connect', () => setSocketConnected(true));
    socket.on('disconnect', () => setSocketConnected(false));
    socket.on('connect_error', () => setSocketConnected(false));

    try {
      const initial = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.High,
      });
      const initialPos: DriverPosition = {
        lat: initial.coords.latitude,
        lng: initial.coords.longitude,
        heading: Math.max(0, initial.coords.heading ?? 0),
        speedKmh: Math.max(0, (initial.coords.speed ?? 0) * 3.6),
        accuracy: Math.max(0, initial.coords.accuracy ?? 0),
        updatedAt: Date.now(),
      };
      setPosition(initialPos);
      pushPayload({
        lat: initialPos.lat,
        lng: initialPos.lng,
        heading: initialPos.heading,
        speedKmh: initialPos.speedKmh,
        accuracy: initialPos.accuracy,
        category: categoryRef.current,
      });

      const sub = await Location.watchPositionAsync(
        {
          accuracy: Location.Accuracy.High,
          timeInterval: 3500,
          distanceInterval: 5,
        },
        (loc) => {
          const next: DriverPosition = {
            lat: loc.coords.latitude,
            lng: loc.coords.longitude,
            heading: Math.max(0, loc.coords.heading ?? 0),
            speedKmh: Math.max(0, (loc.coords.speed ?? 0) * 3.6),
            accuracy: Math.max(0, loc.coords.accuracy ?? 0),
            updatedAt: Date.now(),
          };
          setPosition(next);
          pushPayload({
            lat: next.lat,
            lng: next.lng,
            heading: next.heading,
            speedKmh: next.speedKmh,
            accuracy: next.accuracy,
            category: categoryRef.current,
          });
        },
      );
      watcherRef.current = sub;
      setSharing(true);
    } catch {
      setError('Could not start GPS tracking. Please retry.');
      await stopSharing();
    }
  }, [accessToken, pushPayload, stopSharing]);

  const toggleSharing = useCallback(() => {
    if (sharing) {
      void stopSharing();
    } else {
      void startSharing();
    }
  }, [sharing, startSharing, stopSharing]);

  // Stop broadcasting automatically on logout or unmount.
  useEffect(() => {
    if (!accessToken && sharing) {
      void stopSharing();
    }
  }, [accessToken, sharing, stopSharing]);

  useEffect(() => {
    return () => {
      if (watcherRef.current) {
        watcherRef.current.remove();
        watcherRef.current = null;
      }
      if (socketRef.current) {
        if (socketRef.current.connected) {
          socketRef.current.emit('driver:location:offline');
        }
        socketRef.current.disconnect();
        socketRef.current = null;
      }
    };
  }, []);

  return {
    sharing,
    socketConnected,
    position,
    error,
    toggleSharing,
    stopSharing,
  };
}
