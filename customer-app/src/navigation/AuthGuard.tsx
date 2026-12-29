import { Redirect } from 'expo-router';
import type { ReactNode } from 'react';
import { Loader } from '../components/Loader';
import { useAppSelector } from '../store';

export function AuthGuard({ children }: { children: ReactNode }) {
  const { status, user, hasSeenOnboarding } = useAppSelector((s) => s.auth);

  if (status === 'bootstrapping') return <Loader message="Restoring your session..." />;
  if (status === 'unauthenticated' || !user) {
    return <Redirect href={hasSeenOnboarding ? '/(auth)/login' : '/(auth)/onboarding'} />;
  }
  if (!user.isProfileComplete) {
    return <Redirect href="/(auth)/complete-profile" />;
  }
  return <>{children}</>;
}
