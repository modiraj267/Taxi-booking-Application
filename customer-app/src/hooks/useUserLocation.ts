import * as Location from 'expo-location';
import { useCallback, useEffect, useState } from 'react';
import { Linking } from 'react-native';
import type { LatLng } from '../utils/geo';

export type LocationPermissionState = 'checking' | 'granted' | 'denied' | 'services_disabled';

export function useUserLocation(autoRequest = true) {
  const [coords, setCoords] = useState<LatLng | null>(null);
  const [status, setStatus] = useState<LocationPermissionState>('checking');
  const [loading, setLoading] = useState(autoRequest);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const enabled = await Location.hasServicesEnabledAsync();
      if (!enabled) {
        setStatus('services_disabled');
        setError('Please turn on GPS / Location Services on your device.');
        return null;
      }

      const perm = await Location.requestForegroundPermissionsAsync();
      if (perm.status !== 'granted') {
        setStatus('denied');
        setError('Location permission denied. Showing default city view.');
        return null;
      }

      setStatus('granted');
      const pos = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      const next: LatLng = {
        lat: pos.coords.latitude,
        lng: pos.coords.longitude,
      };
      setCoords(next);
      return next;
    } catch {
      setError('Unable to detect your current GPS position.');
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (autoRequest) {
      void refresh();
    }
  }, [autoRequest, refresh]);

  const openSettings = useCallback(() => {
    void Linking.openSettings();
  }, []);

  return { coords, status, loading, error, refresh, openSettings };
}
