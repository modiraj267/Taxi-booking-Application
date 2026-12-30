import { Redirect } from 'expo-router';
import { SplashScreen } from '../src/screens/Auth/SplashScreen';
import { useAppSelector } from '../src/store';

export default function IndexRoute() {
  const { status, user, hasSeenOnboarding, pendingChallenge } = useAppSelector((s) => s.auth);

  if (status === 'bootstrapping') return <SplashScreen />;
  if (status === 'authenticated' && user) {
    return <Redirect href={user.isProfileComplete ? '/(customer)/home' : '/(auth)/complete-profile'} />;
  }
  if (
    pendingChallenge &&
    (!pendingChallenge.expiresAt || Date.parse(pendingChallenge.expiresAt) > Date.now())
  ) {
    return <Redirect href="/(auth)/otp" />;
  }
  return <Redirect href={hasSeenOnboarding ? '/(auth)/login' : '/(auth)/onboarding'} />;
}
