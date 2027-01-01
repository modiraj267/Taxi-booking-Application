import { useAndroidBack } from '../../navigation/useAndroidBack';
import { DriverDispatch } from './DriverDispatch';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useCallback, useEffect, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Animated, {
  FadeInDown,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';
import { CustomButton } from '../../components/CustomButton';
import { authApi, useLogoutMutation } from '../../services/api/authApi';
import { endSession } from '../../services/session';
import { storageService } from '../../services/storageService';
import { useAppDispatch, useAppSelector } from '../../store';
import { setUnauthenticated } from '../../store/slices/authSlice';
import { colors, radii, shadows, spacing, typography } from '../../theme';

type TabKey = 'home' | 'trips' | 'account';
const TABS = [
  { key: 'home', label: 'Home', activeIcon: 'home', icon: 'home-outline' },
  { key: 'trips', label: 'Trips', activeIcon: 'time', icon: 'time-outline' },
  { key: 'account', label: 'Account', activeIcon: 'person', icon: 'person-outline' },
] as const;

function OnlineToggle({
  available,
  online,
  onPress,
}: {
  available: boolean;
  online: boolean;
  onPress: () => void;
}) {
  const reducedMotion = useReducedMotion();
  const isActive = available || online;
  const progress = useSharedValue(isActive ? 1 : 0);

  useEffect(() => {
    if (reducedMotion) {
      progress.value = isActive ? 1 : 0;
      return;
    }
    progress.value = withSpring(isActive ? 1 : 0, { damping: 16, stiffness: 240 });
  }, [isActive, progress, reducedMotion]);

  const trackStyle = useAnimatedStyle(() => ({
    backgroundColor: isActive ? colors.accentDark : colors.surfaceSunken,
    borderColor: isActive ? colors.accentDark : colors.borderStrong,
  }));

  const thumbStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: progress.value * 54 }],
  }));

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="switch"
      accessibilityState={{ checked: isActive }}
      accessibilityLabel={available ? (online ? 'Online, tap to go offline' : 'Connecting, tap to cancel') : 'Offline, tap to go online'}
    >
      <Animated.View style={[styles.toggleTrack, trackStyle]}>
        <Text
          style={[
            styles.toggleLabel,
            isActive ? styles.toggleLabelOnline : styles.toggleLabelOffline,
          ]}
          numberOfLines={1}
        >
          {online ? 'Online' : available ? 'Sync…' : 'Offline'}
        </Text>
        <Animated.View style={[styles.toggleThumb, thumbStyle]} />
      </Animated.View>
    </Pressable>
  );
}

export function DriverDashboardScreen() {
  const dispatch = useAppDispatch();
  const user = useAppSelector((s) => s.auth.user);
  const [logout, { isLoading }] = useLogoutMutation();
  const [activeTab, setActiveTab] = useState<TabKey>('home');
  const { data: profile } = authApi.useGetMeQuery(undefined, {
    skip: activeTab !== 'account', refetchOnMountOrArgChange: true,
  });
  const [available, setAvailable] = useState(false);
  const [dispatchState, setDispatchState] = useState({ online: false, hasRide: false, hasTrip: false });
  const [navWidth, setNavWidth] = useState(0);
  const reducedMotion = useReducedMotion();

  const tabIndex = TABS.findIndex((t) => t.key === activeTab);
  const indicatorX = useSharedValue(0);

  useEffect(() => {
    if (!navWidth) return;
    const itemWidth = (navWidth - 30) / TABS.length;
    const target = 15 + itemWidth * tabIndex + (itemWidth - 34) / 2;
    if (reducedMotion) {
      indicatorX.value = target;
    } else {
      indicatorX.value = withSpring(target, { damping: 18, stiffness: 260 });
    }
  }, [indicatorX, navWidth, reducedMotion, tabIndex]);

  const indicatorStyle = useAnimatedStyle(() => ({
    opacity: navWidth > 0 ? 1 : 0,
    transform: [{ translateX: indicatorX.value }],
  }));

  const handleStatusChange = useCallback(
    (next: { online: boolean; hasRide: boolean; hasTrip: boolean }) => {
      setDispatchState((prev) =>
        prev.online === next.online && prev.hasRide === next.hasRide && prev.hasTrip === next.hasTrip
          ? prev
          : next,
      );
    },
    [],
  );

  useAndroidBack(() => {
    if (activeTab === 'home') return false;
    setActiveTab('home');
    return true;
  });

  const firstName = (user?.fullName ?? 'Captain').trim().split(/\s+/)[0] ?? 'Captain';
  const initials = (user?.fullName ?? 'D')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('');

  const statusLabel = (profile?.driverStatus ?? user?.driverStatus ?? 'PENDING_VERIFICATION').replace(/_/g, ' ');

  const handleLogout = async () => {
    const rt = await storageService.getRefreshToken();
    if (rt) await logout({ refreshToken: rt }).catch(() => undefined);
    await endSession();
    dispatch(setUnauthenticated());
  };

  return (
    <SafeAreaView style={styles.safe}>
      <View style={[styles.homeWrap, { display: activeTab === 'home' ? 'flex' : 'none' }]}>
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
          {!dispatchState.hasRide && (
            <OnlineToggle
              available={available}
              online={dispatchState.online}
              onPress={() => setAvailable((prev) => !prev)}
            />
          )}
        </View>

        <View style={styles.homeBody}>
          {!dispatchState.hasTrip && (
            <Animated.View
              entering={reducedMotion ? undefined : FadeInDown.duration(260)}
              style={styles.statsRow}
            >
              <View style={styles.statCard}>
                <Text style={styles.statValue}>--</Text>
                <Text style={styles.statLabel}>Overall Earning</Text>
              </View>
              <View style={styles.statCard}>
                <Text style={styles.statValue}>--</Text>
                <Text style={styles.statLabel}>Today Booking</Text>
              </View>
            </Animated.View>
          )}

          <DriverDispatch
            visible={activeTab === 'home'}
            onRequest={() => setActiveTab('home')}
            available={available}
            onAvailableChange={setAvailable}
            onStatusChange={handleStatusChange}
          />
        </View>
      </View>

      {activeTab === 'home' ? null : activeTab === 'trips' ? (
        <Animated.View
          entering={reducedMotion ? undefined : FadeInDown.duration(240)}
          style={styles.centeredTab}
        >
          <View style={styles.emptyIconCircle}>
            <Ionicons name="time-outline" size={36} color={colors.accentDark} />
          </View>
          <Text style={styles.emptyTitle}>No trips yet</Text>
          <Text style={styles.emptySub}>
            Completed rides and earnings history will appear here once trips launch.
          </Text>
        </Animated.View>
      ) : (
        <ScrollView contentContainerStyle={styles.container}>
          <Animated.View
            entering={reducedMotion ? undefined : FadeInDown.duration(240)}
            style={styles.accountStack}
          >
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
          </Animated.View>
        </ScrollView>
      )}

      <View
        style={styles.bottomNav}
        onLayout={(e) => setNavWidth(e.nativeEvent.layout.width)}
      >
        <Animated.View style={[styles.navIndicator, indicatorStyle]} />
        {TABS.map((tab) => {
          const active = activeTab === tab.key;
          return (
            <Pressable
              key={tab.key}
              onPress={() => setActiveTab(tab.key)}
              style={styles.navItem}
              accessibilityRole="tab"
              accessibilityState={{ selected: active }}
            >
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
  homeWrap: { flex: 1 },
  homeBody: {
    flex: 1,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.sm,
    gap: spacing.md,
  },
  container: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.xxl,
  },
  accountStack: { gap: spacing.lg },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.md,
    backgroundColor: colors.surface,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: 'rgba(29, 30, 32, 0.08)',
    ...shadows.header,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    flex: 1,
  },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.accentDark,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { color: colors.textInverse, fontWeight: '700', fontSize: 15 },
  greeting: { ...typography.heading, fontSize: 15, fontWeight: '600', color: colors.textPrimary },
  sub: { ...typography.meta, fontSize: 12, color: colors.textSecondary },
  toggleTrack: {
    width: 82,
    height: 28,
    borderRadius: radii.pill,
    borderWidth: 1,
    justifyContent: 'center',
    paddingHorizontal: 3,
    position: 'relative',
  },
  toggleThumb: {
    position: 'absolute',
    left: 3,
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: colors.surface,
    ...shadows.card,
  },
  toggleLabel: {
    fontSize: 11,
    fontWeight: '600',
  },
  toggleLabelOnline: {
    color: colors.textInverse,
    paddingLeft: 8,
    textAlign: 'left',
  },
  toggleLabelOffline: {
    color: colors.textSecondary,
    paddingRight: 8,
    textAlign: 'right',
  },
  statsRow: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  statCard: {
    flex: 1,
    backgroundColor: colors.accentCard,
    borderWidth: 1,
    borderColor: colors.accentDark,
    borderRadius: radii.stat,
    padding: spacing.md,
    alignItems: 'center',
    gap: 4,
  },
  statValue: {
    fontSize: 18,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  statLabel: {
    fontSize: 12,
    fontWeight: '400',
    color: colors.textSecondary,
  },
  verifyBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: colors.accentCard,
    borderRadius: radii.input,
    borderWidth: 1,
    borderColor: colors.accentDark,
    padding: spacing.md,
  },
  verifySub: { ...typography.meta, color: colors.textSecondary },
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
    borderRadius: radii.offerCard,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    ...shadows.card,
  },
  profileName: { ...typography.heading, color: colors.textPrimary },
  profileMeta: { ...typography.meta, color: colors.textSecondary },
  bottomNav: {
    flexDirection: 'row',
    backgroundColor: colors.surface,
    borderTopLeftRadius: radii.navBar,
    borderTopRightRadius: radii.navBar,
    paddingHorizontal: 15,
    paddingBottom: spacing.md,
    paddingTop: spacing.md,
    position: 'relative',
    ...shadows.navBar,
  },
  navIndicator: {
    position: 'absolute',
    top: 0,
    left: 0,
    width: 34,
    height: 3,
    borderBottomLeftRadius: 3,
    borderBottomRightRadius: 3,
    backgroundColor: colors.accentDark,
  },
  navItem: { flex: 1, alignItems: 'center', gap: 3, paddingBottom: 2 },
  navText: { fontSize: 11, fontWeight: '500', color: colors.textSecondary },
  navTextActive: { color: colors.accentDark, fontWeight: '600' },
});
