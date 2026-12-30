import { Redirect } from 'expo-router';
import type { ReactNode } from 'react';
import { Loader } from '../components/Loader';
import { useAppSelector } from '../store';

export function AuthGuard({ children }: { children: ReactNode }) {
  const { status, user, hasSeenOnboarding } = useAppSelector((s) => s.auth);

  if (status === 'bootstrapping') return <Loader message="Restoring your session..." />;
  if (status === 'unauthenticated' || !user) {
    const target = hasSeenOnboarding ? '/(auth)/login' : '/(auth)/onboarding';
    console.log('[driver-app][AuthGuard] Unauthenticated ->', target);
    return <Redirect href={target} />;
  }
  if (!user.isProfileComplete) {
    console.log('[driver-app][AuthGuard] Incomplete profile -> /(auth)/complete-profile');
    return <Redirect href="/(auth)/complete-profile" />;
  }
  return <>{children}</>;
}
