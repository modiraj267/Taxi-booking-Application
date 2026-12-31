import { useRouter, type Href } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AvailabilitySheet } from '../../components/AvailabilitySheet';
import { BottomTabBar, type CustomerTabKey } from '../../components/BottomTabBar';
import { AccountTab } from '../../components/customer/AccountTab';
import { TripsTab } from '../../components/customer/TripsTab';
import { DestinationEntry } from '../../components/home/DestinationEntry';
import { LocationPreview } from '../../components/home/LocationPreview';
import { OfferCarousel } from '../../components/home/OfferCarousel';
import { RideHeader } from '../../components/home/RideHeader';
import { RideSuggestions } from '../../components/home/RideSuggestions';
import { useLogoutMutation } from '../../services/api/authApi';
import { baseApi } from '../../services/api/baseApi';
import { storageService } from '../../services/storageService';
import { useAppDispatch } from '../../store';
import { setUnauthenticated } from '../../store/slices/authSlice';
import { spacing } from '../../theme';
import { useAppTheme } from '../../theme/ThemeContext';

export function HomeScreen() {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const { colors } = useAppTheme();
  const [logout, { isLoading: loggingOut }] = useLogoutMutation();
  const [activeTab, setActiveTab] = useState<CustomerTabKey>('home');
  const [sheet, setSheet] = useState<{ title: string; message: string } | null>(null);

  const openInfo = (title: string, message: string) => setSheet({ title, message });

  const handleLogout = async () => {
    const rt = await storageService.getRefreshToken();
    if (rt) await logout({ refreshToken: rt }).catch(() => undefined);
    await storageService.clearTokens();
    await storageService.clearPendingChallenge();
    dispatch(baseApi.util.resetApiState());
    dispatch(setUnauthenticated());
    router.replace('/(auth)/login');
  };

  return (
    <SafeAreaView
      edges={['top', 'left', 'right']}
      style={[styles.safe, { backgroundColor: colors.background }]}
    >
      {activeTab === 'home' ? (
        <>
          <RideHeader
            onPressScanQr={() =>
              openInfo(
                'Scan Driver QR',
                'Camera QR scanning is not enabled in this phase. It will launch alongside live driver dispatch.',
              )
            }
          />
          <ScrollView contentContainerStyle={styles.homeScroll} showsVerticalScrollIndicator={false}>
            <DestinationEntry
              onPressSearch={() => router.push('/(customer)/choose-destination' as Href)}
              onPressSchedule={() =>
                router.push({
                  pathname: '/(customer)/choose-ride',
                  params: { mode: 'schedule' },
                } as Href)
              }
            />
            <LocationPreview onPressMap={() => router.push('/(customer)/choose-destination' as Href)} />
            <RideSuggestions
              onPressLocalRide={() => router.push('/(customer)/choose-destination' as Href)}
              onPressUnavailable={(option) =>
                openInfo(option, `${option} booking is not enabled on the backend yet.`)
              }
            />
            <OfferCarousel
              onPressKnowMore={() =>
                openInfo(
                  'Your Price, your ride!',
                  'Flexible fare negotiation will be introduced when live ride booking launches. No fares or discounts are active yet.',
                )
              }
            />
          </ScrollView>
        </>
      ) : activeTab === 'trips' ? (
        <TripsTab />
      ) : (
        <AccountTab
          onConfirmLogout={() => void handleLogout()}
          loggingOut={loggingOut}
        />
      )}

      <BottomTabBar activeTab={activeTab} onSelectTab={setActiveTab} />

      <AvailabilitySheet
        visible={Boolean(sheet)}
        title={sheet?.title ?? ''}
        message={sheet?.message ?? ''}
        onClose={() => setSheet(null)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  homeScroll: {
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.lg,
    paddingBottom: spacing.xxl,
    gap: spacing.xl,
  },
});
