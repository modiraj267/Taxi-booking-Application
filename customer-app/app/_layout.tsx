import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { Provider } from 'react-redux';
import { APP_TYPE, appConfig } from '../src/config/env';
import { storageService } from '../src/services/storageService';
import { store, useAppDispatch } from '../src/store';
import { setAuthenticated, setBootstrapped, setUnauthenticated } from '../src/store/slices/authSlice';
import type { AuthRefreshResponse, AuthUser } from '../src/types';

function SessionBootstrap() {
  const dispatch = useAppDispatch();

  useEffect(() => {
    let active = true;
    (async () => {
      const seen = await storageService.isOnboarded();
      const access = await storageService.getAccessToken();
      const refresh = await storageService.getRefreshToken();

      if (access) {
        try {
          const meRes = await fetch(`${appConfig.apiBaseUrl}/auth/me`, {
            headers: { Authorization: `Bearer ${access}`, 'X-App-Type': APP_TYPE },
          });
          if (meRes.ok) {
            const user = (await meRes.json()) as AuthUser;
            if (active) {
              dispatch(setBootstrapped({ hasSeenOnboarding: seen }));
              dispatch(setAuthenticated({ user, accessToken: access }));
            }
            return;
          }
        } catch {
          // fallback to refresh
        }
      }

      if (refresh) {
        try {
          const refRes = await fetch(`${appConfig.apiBaseUrl}/auth/refresh`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ refreshToken: refresh, appType: APP_TYPE }),
          });
          if (refRes.ok) {
            const tokens = (await refRes.json()) as AuthRefreshResponse;
            await storageService.saveTokens(tokens.accessToken, tokens.refreshToken);
            const meRes = await fetch(`${appConfig.apiBaseUrl}/auth/me`, {
              headers: { Authorization: `Bearer ${tokens.accessToken}`, 'X-App-Type': APP_TYPE },
            });
            if (meRes.ok) {
              const user = (await meRes.json()) as AuthUser;
              if (active) {
                dispatch(setBootstrapped({ hasSeenOnboarding: seen }));
                dispatch(setAuthenticated({ user, accessToken: tokens.accessToken }));
              }
              return;
            }
          }
        } catch {
          // fall through to unauthenticated
        }
        await storageService.clearTokens();
      }

      if (active) {
        dispatch(setUnauthenticated());
        dispatch(setBootstrapped({ hasSeenOnboarding: seen }));
      }
    })();

    return () => {
      active = false;
    };
  }, [dispatch]);

  return (
    <>
      <StatusBar style="dark" />
      <Stack screenOptions={{ headerShown: false }} />
    </>
  );
}

export default function RootLayout() {
  return (
    <Provider store={store}>
      <SessionBootstrap />
    </Provider>
  );
}
