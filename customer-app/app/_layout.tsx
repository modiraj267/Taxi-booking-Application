import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { Provider } from 'react-redux';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { APP_TYPE, appConfig } from '../src/config/env';
import { storageService } from '../src/services/storageService';
import { store, useAppDispatch } from '../src/store';
import { setAuthenticated, setBootstrapped, setPendingChallenge, setUnauthenticated } from '../src/store/slices/authSlice';
import { ThemeProvider, useAppTheme } from '../src/theme/ThemeContext';
import type { AuthRefreshResponse, AuthUser } from '../src/types';

const RESTRICTION_CODES = new Set([
  'ACCOUNT_BLOCKED',
  'ACCOUNT_SUSPENDED',
  'ACCOUNT_DELETED',
  'ACCOUNT_RESTRICTED',
]);

function SessionBootstrap() {
  const dispatch = useAppDispatch();
  const { isDark } = useAppTheme();

  useEffect(() => {
    let active = true;
    (async () => {
      const seen = await storageService.isOnboarded();
      const access = await storageService.getAccessToken();
      const refresh = await storageService.getRefreshToken();
      let restrictionMsg: string | null = null;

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
          if (meRes.status === 403) {
            const errBody = (await meRes.json().catch(() => null)) as { code?: string; message?: string } | null;
            if (errBody?.code && RESTRICTION_CODES.has(errBody.code)) {
              restrictionMsg = errBody.message ?? 'Your account is restricted.';
            }
          }
        } catch {
          // fallback to refresh
        }
      }

      if (refresh && !restrictionMsg) {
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
          } else if (refRes.status === 403) {
            const errBody = (await refRes.json().catch(() => null)) as { code?: string; message?: string } | null;
            if (errBody?.code && RESTRICTION_CODES.has(errBody.code)) {
              restrictionMsg = errBody.message ?? 'Your account is restricted.';
            }
          }
        } catch {
          // fall through to unauthenticated
        }
        await storageService.clearTokens();
      } else if (restrictionMsg) {
        await storageService.clearTokens();
      }

      const savedChallenge = await storageService.getPendingChallenge();
      if (active) {
        dispatch(setUnauthenticated(restrictionMsg ? { message: restrictionMsg } : undefined));
        if (savedChallenge && !restrictionMsg) {
          dispatch(setPendingChallenge(savedChallenge));
        }
        dispatch(setBootstrapped({ hasSeenOnboarding: seen }));
      }
    })();

    return () => {
      active = false;
    };
  }, [dispatch]);

  return (
    <>
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <Stack screenOptions={{ headerShown: false }} />
    </>
  );
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <Provider store={store}>
        <ThemeProvider>
          <SessionBootstrap />
        </ThemeProvider>
      </Provider>
    </SafeAreaProvider>
  );
}
