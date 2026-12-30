import { Redirect } from 'expo-router';
import { SplashScreen } from '../src/screens/Auth/SplashScreen';
import { useAppSelector } from '../src/store';

export default function IndexRoute() {
  const { status, user, hasSeenOnboarding, pendingChallenge } = useAppSelector((s) => s.auth);
  if (status === 'bootstrapping') return <SplashScreen />;
  if (status === 'authenticated' && user) {
    const target = user.isProfileComplete ? '/(driver)/home' : '/(auth)/complete-profile';
    console.log('[driver-app][Nav] IndexRoute authenticated redirect ->', target);
    return <Redirect href={target} />;
  }
  if (
    pendingChallenge &&
    (!pendingChallenge.expiresAt || Date.parse(pendingChallenge.expiresAt) > Date.now())
  ) {
    console.log('[driver-app][Nav] IndexRoute restoring pending OTP route -> /(auth)/otp');
    return <Redirect href="/(auth)/otp" />;
  }
  const nextRoute = hasSeenOnboarding ? '/(auth)/login' : '/(auth)/onboarding';
  console.log('[driver-app][Nav] IndexRoute unauthenticated redirect ->', nextRoute);
  return <Redirect href={nextRoute} />;
}
