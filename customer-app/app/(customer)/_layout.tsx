import { Stack } from 'expo-router';
import { AuthGuard } from '../../src/navigation/AuthGuard';

export const unstable_settings = { initialRouteName: 'home' };

export default function CustomerLayout() {
  return (
    <AuthGuard>
      <Stack screenOptions={{ headerShown: false }} />
    </AuthGuard>
  );
}
