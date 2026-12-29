import * as SecureStore from 'expo-secure-store';
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useColorScheme } from 'react-native';
import { darkColors, lightColors, type ThemeColors } from './index';

export type ThemePreference = 'system' | 'light' | 'dark';

const THEME_KEY = 'taxi_customer_theme_pref';

interface ThemeContextValue {
  mode: 'light' | 'dark';
  preference: ThemePreference;
  colors: ThemeColors;
  isDark: boolean;
  setPreference: (pref: ThemePreference) => void;
  toggleTheme: () => void;
}

const ThemeContext = createContext<ThemeContextValue>({
  mode: 'light',
  preference: 'system',
  colors: lightColors,
  isDark: false,
  setPreference: () => undefined,
  toggleTheme: () => undefined,
});

export function ThemeProvider({ children }: { children: ReactNode }) {
  const systemScheme = useColorScheme();
  const [preference, setPreferenceState] = useState<ThemePreference>('system');

  useEffect(() => {
    SecureStore.getItemAsync(THEME_KEY)
      .then((val) => {
        if (val === 'light' || val === 'dark' || val === 'system') {
          setPreferenceState(val);
        }
      })
      .catch(() => undefined);
  }, []);

  const setPreference = (pref: ThemePreference) => {
    setPreferenceState(pref);
    void SecureStore.setItemAsync(THEME_KEY, pref).catch(() => undefined);
  };

  const mode: 'light' | 'dark' =
    preference === 'system' ? (systemScheme === 'dark' ? 'dark' : 'light') : preference;

  const value = useMemo<ThemeContextValue>(
    () => ({
      mode,
      preference,
      colors: mode === 'dark' ? darkColors : lightColors,
      isDark: mode === 'dark',
      setPreference,
      toggleTheme: () => setPreference(mode === 'dark' ? 'light' : 'dark'),
    }),
    [mode, preference],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useAppTheme(): ThemeContextValue {
  return useContext(ThemeContext);
}
