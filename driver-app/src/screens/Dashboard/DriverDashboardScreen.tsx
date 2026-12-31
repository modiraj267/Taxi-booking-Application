import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import {
  Platform,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import MapView, { Marker, UrlTile } from 'react-native-maps';
import { CustomButton } from '../../components/CustomButton';
import { appConfig } from '../../config/env';
import { useDriverLocationBroadcast } from '../../hooks/useDriverLocationBroadcast';
import { useLogoutMutation } from '../../services/api/authApi';
import { baseApi } from '../../services/api/baseApi';
import type { VehicleCategory } from '../../services/api/locationApi';
import { storageService } from '../../services/storageService';
import { useAppDispatch, useAppSelector } from '../../store';
import { setUnauthenticated } from '../../store/slices/authSlice';
import { colors, radii, shadows, spacing, typography } from '../../theme';

type TabKey = 'home' | 'trips' | 'account';
const VEHICLE_CATEGORIES: VehicleCategory[] = ['BIKE', 'AUTO', 'MINI', 'SEDAN', 'SUV'];

export function DriverDashboardScreen() {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const user = useAppSelector((s) => s.auth.user);
  const [logout, { isLoading }] = useLogoutMutation();
  const [activeTab, setActiveTab] = useState<TabKey>('home');
  const [vehicleCategory, setVehicleCategory] = useState<VehicleCategory>('MINI');
  const { sharing, socketConnected, position, error: gpsError, toggleSharing, stopSharing } =
    useDriverLocationBroadcast(vehicleCategory);

  const firstName = (user?.fullName ?? 'Captain').trim().split(/\s+/)[0] ?? 'Captain';
  const initials = (user?.fullName ?? 'D')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('');

  const statusLabel = (user?.driverStatus ?? 'PENDING_VERIFICATION').replace(/_/g, ' ');

  const handleLogout = async () => {
    console.log('[driver-app][Dashboard] Logging out user:', user?.id);
    await stopSharing();
    const rt = await storageService.getRefreshToken();
    if (rt) await logout({ refreshToken: rt }).catch(() => undefined);
    await storageService.clearTokens();
    await storageService.clearPendingChallenge();
    dispatch(baseApi.util.resetApiState());
    dispatch(setUnauthenticated());
    router.replace('/(auth)/login');
  };

  return (
    <SafeAreaView style={styles.safe}>
      {activeTab === 'home' ? (
        <ScrollView contentContainerStyle={styles.container} showsVerticalScrollIndicator={false}>
          <View style={styles.header}>
            <View style={styles.headerLeft}>
              <View style={styles.avatar}>
                <Text style={styles.avatarText}>{initials}</Text>
              </View>
              <View style={{ flexShrink: 1 }}>
                <Text style={styles.greeting} numberOfLines={1}>Hello {firstName}</Text>
                <Text style={styles.sub} numberOfLines={1}>
                  {user?.city ? `${user.city} · ` : ''}
                  {user?.email ?? (user?.maskedPhone && user.maskedPhone !== '—' ? user.maskedPhone : '')}
                </Text>
              </View>
            </View>
            <Pressable
              onPress={toggleSharing}
              accessibilityRole="switch"
              accessibilityState={{ checked: sharing }}
              accessibilityLabel="Toggle live GPS location sharing"
              style={[styles.statusPill, sharing && styles.statusPillOnline]}
            >
              <Text style={[styles.statusPillText, sharing && styles.statusPillTextOnline]}>
                {sharing ? 'Live' : 'Offline'}
              </Text>
              <View style={[styles.statusDot, sharing && styles.statusDotOnline]} />
            </Pressable>
          </View>

          <View style={styles.mapTestCard}>
            <View style={styles.mapTestHeader}>
              <Text style={styles.mapTestTitle}>
                Live Map Preview ({sharing ? (socketConnected ? 'Socket.IO' : 'HTTP fallback') : 'Paused'})
              </Text>
              {position ? (
                <Text style={styles.mapTestMeta}>
                  ±{Math.round(position.accuracy)}m · {Math.round(position.heading)}°
                </Text>
              ) : null}
            </View>

            <View style={styles.categoryRow}>
              {VEHICLE_CATEGORIES.map((cat) => {
                const selected = vehicleCategory === cat;
                return (
                  <Pressable
                    key={cat}
                    onPress={() => setVehicleCategory(cat)}
                    style={[styles.categoryChip, selected && styles.categoryChipActive]}
                  >
                    <Text style={[styles.categoryChipText, selected && styles.categoryChipTextActive]}>
                      {cat}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            {gpsError ? <Text style={styles.gpsErrorText}>{gpsError}</Text> : null}

            <View style={styles.mapFrame}>
              <MapView
                style={StyleSheet.absoluteFill}
                mapType={Platform.OS === 'android' ? 'none' : 'mutedStandard'}
                region={{
                  latitude: position?.lat ?? appConfig.defaultLocation.lat,
                  longitude: position?.lng ?? appConfig.defaultLocation.lng,
                  latitudeDelta: 0.012,
                  longitudeDelta: 0.012,
                }}
              >
                <UrlTile
                  urlTemplate={appConfig.mapTileUrl}
                  maximumZ={19}
                  minimumZ={2}
                  flipY={false}
                  shouldReplaceMapContent
                  zIndex={-1}
                />
                {position ? (
                  <Marker
                    coordinate={{ latitude: position.lat, longitude: position.lng }}
                    rotation={position.heading}
                    anchor={{ x: 0.5, y: 0.5 }}
                    flat
                    title={`You (${vehicleCategory})`}
                  >
                    <View style={styles.driverMarkerDot}>
                      <Ionicons name="navigate" size={14} color="#FFFFFF" />
                    </View>
                  </Marker>
                ) : null}
              </MapView>
              <View pointerEvents="none" style={styles.osmAttr}>
                <Text style={styles.osmAttrText}>© OpenStreetMap contributors</Text>
              </View>
            </View>
          </View>

          <View style={styles.statsRow}>
            <View style={styles.statCard}>
              <Text style={styles.statValue}>₹0</Text>
              <Text style={styles.statLabel}>Overall Earning</Text>
            </View>
            <View style={styles.statCard}>
              <Text style={styles.statValue}>0</Text>
              <Text style={styles.statLabel}>Today Booking</Text>
            </View>
          </View>

          <View style={styles.verifyBanner}>
            <View style={styles.verifyIcon}>
              <Ionicons name="shield-outline" size={22} color={colors.accentDark} />
            </View>
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={styles.verifyTitle}>Verification Required</Text>
              <Text style={styles.verifySub}>
                Status: {statusLabel}. Document KYC & vehicle onboarding open in the next phase.
              </Text>
            </View>
          </View>

          <Text style={styles.sectionTitle}>New Request</Text>
          <View style={styles.requestCard}>
            <View style={styles.requestTop}>
              <Text style={styles.requestTitle}>No active requests</Text>
              <View style={styles.soonBadge}>
                <Text style={styles.soonBadgeText}>Coming Soon</Text>
              </View>
            </View>
            <Text style={styles.requestSub}>
              Going online and accepting passenger ride requests will unlock after driver KYC verification launches.
            </Text>
            <View style={styles.requestActions}>
              <View style={styles.declineFake}>
                <Text style={styles.declineFakeText}>Decline</Text>
              </View>
              <View style={styles.acceptFake}>
                <Text style={styles.acceptFakeText}>Accept</Text>
              </View>
            </View>
          </View>
        </ScrollView>
      ) : activeTab === 'trips' ? (
        <View style={styles.centeredTab}>
          <View style={styles.emptyIconCircle}>
            <Ionicons name="time-outline" size={36} color={colors.accentDark} />
          </View>
          <Text style={styles.emptyTitle}>No trips yet</Text>
          <Text style={styles.emptySub}>
            Completed rides and earnings history will appear here once trips launch.
          </Text>
        </View>
      ) : (
        <ScrollView contentContainerStyle={styles.container}>
          <Text style={styles.accountTitle}>Account</Text>
          <View style={styles.profileCard}>
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>{initials}</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.profileName}>{user?.fullName ?? 'Ride Captain'}</Text>
              {user?.email ? <Text style={styles.profileMeta}>{user.email}</Text> : null}
              {user?.maskedPhone && user.maskedPhone !== '—' ? (
                <Text style={styles.profileMeta}>{user.maskedPhone}</Text>
              ) : null}
              {user?.city ? <Text style={styles.profileMeta}>{user.city}</Text> : null}
            </View>
          </View>

          <View style={styles.verifyBanner}>
            <Ionicons name="information-circle-outline" size={20} color={colors.accentDark} />
            <Text style={styles.verifySub}>Driver Status: {statusLabel}</Text>
          </View>

          <CustomButton
            label="Sign Out"
            variant="dangerOutline"
            loading={isLoading}
            onPress={() => void handleLogout()}
          />
        </ScrollView>
      )}

      <View style={styles.bottomNav}>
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
              style={styles.navItem}
              accessibilityRole="tab"
              accessibilityState={{ selected: active }}
            >
              <View style={[styles.navIndicator, active && styles.navIndicatorActive]} />
              <Ionicons
                name={active ? tab.activeIcon : tab.icon}
                size={22}
                color={active ? colors.accentDark : colors.textSecondary}
              />
              <Text style={[styles.navText, active && styles.navTextActive]}>{tab.label}</Text>
            </Pressable>
          );
        })}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  container: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.xxl,
    gap: spacing.lg,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    paddingBottom: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    flex: 1,
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: colors.accentDark,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { color: colors.textInverse, fontWeight: '700', fontSize: 16 },
  greeting: { ...typography.heading, fontSize: 17, fontWeight: '700', color: colors.textPrimary },
  sub: { ...typography.meta, color: colors.textSecondary },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.surfaceSunken,
    paddingLeft: spacing.md,
    paddingRight: 4,
    paddingVertical: 4,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: colors.borderStrong,
  },
  statusPillText: { fontSize: 12, fontWeight: '600', color: colors.textSecondary },
  statusPillOnline: {
    backgroundColor: colors.accentSoft,
    borderColor: colors.accentDark,
  },
  statusPillTextOnline: {
    color: colors.accentDark,
  },
  statusDot: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderStrong,
  },
  statusDotOnline: {
    backgroundColor: colors.accentDark,
    borderColor: colors.accentDark,
  },
  mapTestCard: {
    backgroundColor: colors.surface,
    borderRadius: radii.card,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    padding: spacing.md,
    gap: spacing.sm,
    ...shadows.card,
  },
  mapTestHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  mapTestTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  mapTestMeta: {
    fontSize: 11,
    color: colors.textSecondary,
    fontWeight: '500',
  },
  categoryRow: {
    flexDirection: 'row',
    gap: 6,
    flexWrap: 'wrap',
  },
  categoryChip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radii.pill,
    backgroundColor: colors.surfaceSunken,
    borderWidth: 1,
    borderColor: colors.borderStrong,
  },
  categoryChipActive: {
    backgroundColor: colors.accentDark,
    borderColor: colors.accentDark,
  },
  categoryChipText: {
    fontSize: 11,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  categoryChipTextActive: {
    color: '#FFFFFF',
  },
  gpsErrorText: {
    fontSize: 12,
    color: colors.error,
  },
  mapFrame: {
    height: 170,
    borderRadius: radii.control,
    overflow: 'hidden',
    position: 'relative',
  },
  driverMarkerDot: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: colors.accentDark,
    borderWidth: 2,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  osmAttr: {
    position: 'absolute',
    bottom: 4,
    left: 6,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    backgroundColor: 'rgba(255,255,255,0.78)',
  },
  osmAttrText: {
    fontSize: 9,
    color: '#334155',
  },
  statsRow: { flexDirection: 'row', gap: spacing.md },
  statCard: {
    flex: 1,
    backgroundColor: colors.surface,
    borderRadius: radii.control,
    borderWidth: 1.2,
    borderColor: colors.accentDark,
    paddingVertical: spacing.lg,
    alignItems: 'center',
    gap: 4,
  },
  statValue: { fontSize: 20, fontWeight: '700', color: colors.textPrimary },
  statLabel: { ...typography.meta, color: colors.textSecondary },
  verifyBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: colors.accentSoft,
    borderRadius: radii.control,
    borderWidth: 1,
    borderColor: colors.accentBorder,
    padding: spacing.md,
  },
  verifyIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  verifyTitle: { ...typography.bodyMedium, color: colors.accentDark },
  verifySub: { ...typography.meta, color: colors.textSecondary },
  sectionTitle: { ...typography.heading, fontSize: 17, fontWeight: '700', color: colors.textPrimary },
  requestCard: {
    backgroundColor: colors.surface,
    borderRadius: radii.card,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    padding: spacing.lg,
    gap: spacing.md,
    ...shadows.card,
  },
  requestTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  requestTitle: { ...typography.heading, color: colors.textPrimary },
  soonBadge: {
    backgroundColor: colors.accentSoft,
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
    borderRadius: radii.pill,
  },
  soonBadgeText: { fontSize: 11, fontWeight: '600', color: colors.accentDark },
  requestSub: { ...typography.meta, color: colors.textSecondary, lineHeight: 19 },
  requestActions: {
    flexDirection: 'row',
    gap: spacing.md,
    opacity: 0.45,
  },
  declineFake: {
    flex: 1,
    minHeight: 42,
    borderRadius: radii.sm,
    borderWidth: 1.2,
    borderColor: colors.error,
    alignItems: 'center',
    justifyContent: 'center',
  },
  declineFakeText: { fontSize: 14, fontWeight: '600', color: colors.error },
  acceptFake: {
    flex: 1,
    minHeight: 42,
    borderRadius: radii.sm,
    backgroundColor: colors.accentDark,
    alignItems: 'center',
    justifyContent: 'center',
  },
  acceptFakeText: { fontSize: 14, fontWeight: '600', color: colors.textInverse },
  centeredTab: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xxl,
    gap: spacing.md,
  },
  emptyIconCircle: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: colors.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyTitle: { ...typography.title, color: colors.textPrimary },
  emptySub: { ...typography.body, color: colors.textSecondary, textAlign: 'center' },
  accountTitle: { ...typography.title, color: colors.textPrimary },
  profileCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: colors.surface,
    padding: spacing.lg,
    borderRadius: radii.card,
    borderWidth: 1,
    borderColor: colors.borderStrong,
  },
  profileName: { ...typography.heading, color: colors.textPrimary },
  profileMeta: { ...typography.meta, color: colors.textSecondary },
  bottomNav: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    backgroundColor: colors.surface,
    borderTopLeftRadius: radii.sheet,
    borderTopRightRadius: radii.sheet,
    paddingBottom: spacing.md,
    paddingTop: 0,
    ...shadows.navBar,
  },
  navItem: { alignItems: 'center', gap: 3, minWidth: 72, paddingBottom: 2 },
  navIndicator: {
    width: 34,
    height: 3,
    borderBottomLeftRadius: 3,
    borderBottomRightRadius: 3,
    backgroundColor: 'transparent',
    marginBottom: spacing.sm,
  },
  navIndicatorActive: { backgroundColor: colors.accentDark },
  navText: { fontSize: 11, fontWeight: '500', color: colors.textSecondary },
  navTextActive: { color: colors.accentDark, fontWeight: '600' },
});
