import { DriverMap } from './DriverMap';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { CustomButton } from '../../components/CustomButton';
import { useLogoutMutation } from '../../services/api/authApi';
import { baseApi } from '../../services/api/baseApi';
import { storageService } from '../../services/storageService';
import { useAppDispatch, useAppSelector } from '../../store';
import { setUnauthenticated } from '../../store/slices/authSlice';
import { colors, radii, shadows, spacing, typography } from '../../theme';

type TabKey = 'home' | 'trips' | 'account';

export function DriverDashboardScreen() {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const user = useAppSelector((s) => s.auth.user);
  const [logout, { isLoading }] = useLogoutMutation();
  const [activeTab, setActiveTab] = useState<TabKey>('home');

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
        <View style={[styles.container, { flex: 1 }]}>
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
            <View style={styles.statusPill}>
              <Text style={styles.statusPillText}>Offline</Text>
              <View style={styles.statusDot} />
            </View>
          </View>

          <DriverMap />
        </View>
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
  statusDot: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderStrong,
  },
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
