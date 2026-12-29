import { Ionicons } from '@expo/vector-icons';
import { useRouter, type Href } from 'expo-router';
import { useState } from 'react';
import { Pressable, SafeAreaView, ScrollView, StyleSheet, Text, View } from 'react-native';
import { AvailabilitySheet } from '../../components/AvailabilitySheet';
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
import { radii, shadows, spacing } from '../../theme';
import { useAppTheme } from '../../theme/ThemeContext';

type TabKey = 'home' | 'trips' | 'account';

export function HomeScreen() {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const { colors } = useAppTheme();
  const [logout, { isLoading: loggingOut }] = useLogoutMutation();
  const [activeTab, setActiveTab] = useState<TabKey>('home');
  const [sheet, setSheet] = useState<{ title: string; message: string } | null>(null);

  const openInfo = (title: string, message: string) => setSheet({ title, message });

  const handleLogout = async () => {
    const rt = await storageService.getRefreshToken();
    if (rt) await logout({ refreshToken: rt }).catch(() => undefined);
    await storageService.clearTokens();
    dispatch(baseApi.util.resetApiState());
    dispatch(setUnauthenticated());
    router.replace('/(auth)/login');
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]}>
      {activeTab === 'home' ? (
        <>
          <RideHeader
            onPressScanQr={() =>
              openInfo(
                'Scan Driver QR',
                'Camera QR scanning is not enabled in this phase. It will launch alongside ride booking.',
              )
            }
          />
          <ScrollView contentContainerStyle={styles.homeScroll} showsVerticalScrollIndicator={false}>
            <DestinationEntry
              onPressSearch={() => router.push('/(customer)/choose-destination' as Href)}
              onPressSchedule={() =>
                openInfo(
                  'Schedule a Ride',
                  'Scheduled bookings are not available in this phase. Ride booking launches next.',
                )
              }
            />
            <LocationPreview onPressMap={() => router.push('/(customer)/choose-destination' as Href)} />
            <RideSuggestions
              onPressLocalRide={() => router.push('/(customer)/choose-destination' as Href)}
              onPressUnavailable={(option) =>
                openInfo(option, `${option} is not available yet in this phase.`)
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
          onOpenUnavailable={openInfo}
          onConfirmLogout={() => void handleLogout()}
          loggingOut={loggingOut}
        />
      )}

      <View style={[styles.bottomNav, { backgroundColor: colors.surface }]}>
        {(
          [
            { key: 'home', label: 'Home', activeIcon: 'home', icon: 'home-outline' },
            { key: 'trips', label: 'Trips', activeIcon: 'time', icon: 'time-outline' },
            { key: 'account', label: 'Account', activeIcon: 'person', icon: 'person-outline' },
          ] as const
        ).map((tab) => {
          const active = activeTab === tab.key;
          return (
            <Pressable
              key={tab.key}
              onPress={() => setActiveTab(tab.key)}
              hitSlop={8}
              style={styles.navItem}
              accessibilityRole="tab"
              accessibilityState={{ selected: active }}
            >
              <View style={[styles.navIndicator, active && { backgroundColor: colors.accentDark }]} />
              <Ionicons
                name={active ? tab.activeIcon : tab.icon}
                size={22}
                color={active ? colors.accentDark : colors.textSecondary}
              />
              <Text
                style={[
                  styles.navText,
                  { color: active ? colors.accentDark : colors.textSecondary },
                  active && styles.navTextActive,
                ]}
              >
                {tab.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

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
  bottomNav: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    borderTopLeftRadius: radii.sheet,
    borderTopRightRadius: radii.sheet,
    paddingBottom: spacing.md,
    ...shadows.navBar,
  },
  navItem: {
    alignItems: 'center',
    gap: 3,
    minWidth: 76,
    paddingBottom: 2,
  },
  navIndicator: {
    width: 34,
    height: 3,
    borderBottomLeftRadius: 3,
    borderBottomRightRadius: 3,
    backgroundColor: 'transparent',
    marginBottom: spacing.sm,
  },
  navText: {
    fontSize: 11,
    fontWeight: '500',
  },
  navTextActive: {
    fontWeight: '600',
  },
});
