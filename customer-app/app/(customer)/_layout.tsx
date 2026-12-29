import { Stack } from 'expo-router';
import { AuthGuard } from '../../src/navigation/AuthGuard';

export default function CustomerLayout() {
  return (
    <AuthGuard>
      <Stack screenOptions={{ headerShown: false }} />
    </AuthGuard>
  );
}
