import * as Location from 'expo-location';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Linking, Platform } from 'react-native';
import type { LatLng } from '../utils/maps';

type Fix = { gps?: LatLng; loading?: boolean; message?: string; blocked?: boolean };

export function useDeviceLocation() {
  const [fix, setFix] = useState<Fix>({ loading: true });
  const pending = useRef(false);
  const refresh = useCallback(async (prompt = true) => {
    if (pending.current) return;
    pending.current = true;
    setFix({ loading: true });
    let timeout: ReturnType<typeof setTimeout> | undefined;
    try {
      let permission = await Location.getForegroundPermissionsAsync();
      if (!permission.granted && permission.canAskAgain && prompt) {
        permission = await Location.requestForegroundPermissionsAsync();
      }
      if (!permission.granted) {
        setFix({
          blocked: !permission.canAskAgain,
          message: permission.canAskAgain
            ? 'Allow location access to see your position.'
            : 'Enable location access for this app in Settings.',
        });
        return;
      }
      let enabled = await Location.hasServicesEnabledAsync();
      if (!enabled && prompt && Platform.OS === 'android') {
        await Location.enableNetworkProviderAsync().catch(() => undefined);
        enabled = await Location.hasServicesEnabledAsync();
      }
      if (!enabled) {
        setFix({ message: 'Turn on device location services, then retry.' });
        return;
      }
      const position = await Promise.race([
        Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High }),
        new Promise<never>((_, reject) => {
          timeout = setTimeout(() => reject(new Error('GPS timeout')), 20000);
        }),
      ]);
      const { latitude: lat, longitude: lng } = position.coords;
      setFix({ gps: { lat, lng } });
    } catch {
      setFix({ message: 'Unable to get a fresh location. Check GPS and retry.' });
    } finally {
      clearTimeout(timeout);
      pending.current = false;
    }
  }, []);

  useEffect(() => {
    void refresh();
    const subscription = AppState.addEventListener('change', state => {
      if (state === 'active') void refresh(false);
    });
    return () => subscription.remove();
  }, [refresh]);

  const retry = () => {
    if (fix.blocked) {
      void Linking.openSettings().catch(() => refresh());
    } else {
      void refresh();
    }
  };
  return { ...fix, retry, action: fix.blocked ? 'Open Settings' : 'Retry' };
}
