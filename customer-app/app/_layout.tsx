import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { restoreSession } from '../src/services/session';
import { Provider } from 'react-redux';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { store, useAppDispatch } from '../src/store';
import { setAuthenticated, setBootstrapped, setPendingChallenge, setUnauthenticated } from '../src/store/slices/authSlice';
import { ThemeProvider, useAppTheme } from '../src/theme/ThemeContext';

function SessionBootstrap() {
  const dispatch = useAppDispatch();
  const { isDark } = useAppTheme();

  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let active = true;
    restoreSession().then(result => {
      if (!active) return;
      if (result.session) {
        dispatch(setAuthenticated(result.session));
      } else {
        dispatch(setUnauthenticated({ message: result.message }));
        if (result.challenge) dispatch(setPendingChallenge(result.challenge));
      }
      dispatch(setBootstrapped({ hasSeenOnboarding: result.seen }));
    }).catch(() => {
      if (active) setFailed(true);
    });
    return () => { active = false; };
  }, [dispatch, attempt]);

  if (failed) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', padding: 28, gap: 16, backgroundColor: '#fff' }}>
        <Text style={{ fontSize: 22, fontWeight: '700', color: '#242424' }}>Couldn't restore your session</Text>
        <Text style={{ fontSize: 16, lineHeight: 23, color: '#555' }}>Check your connection and try again.</Text>
        <Pressable accessibilityRole="button" onPress={() => {
          setFailed(false);
          setAttempt(n => n + 1);
        }} style={{ padding: 16, borderRadius: 12, backgroundColor: '#FEA524' }}>
          <Text style={{ color: '#242424', fontWeight: '700', textAlign: 'center' }}>Try again</Text>
        </Pressable>
      </View>
    );
  }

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
