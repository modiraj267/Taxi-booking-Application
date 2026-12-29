import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { SafeAreaView, ScrollView, StyleSheet, Text, View } from 'react-native';
import { CustomButton } from '../../components/CustomButton';
import { useLogoutMutation } from '../../services/api/authApi';
import { baseApi } from '../../services/api/baseApi';
import { storageService } from '../../services/storageService';
import { useAppDispatch, useAppSelector } from '../../store';
import { setUnauthenticated } from '../../store/slices/authSlice';
import { colors, radii, spacing, typography } from '../../theme';

export function DriverDashboardScreen() {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const user = useAppSelector((s) => s.auth.user);
  const [logout, { isLoading }] = useLogoutMutation();

  const initials = (user?.fullName ?? 'D')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('');

  const handleLogout = async () => {
    const rt = await storageService.getRefreshToken();
    if (rt) await logout({ refreshToken: rt }).catch(() => undefined);
    await storageService.clearTokens();
    dispatch(baseApi.util.resetApiState());
    dispatch(setUnauthenticated());
    router.replace('/(auth)/login');
  };

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.container}>
        <View style={styles.header}>
          <View>
            <Text style={styles.greeting}>Hello, {user?.fullName ?? 'Driver'}</Text>
            <Text style={styles.sub}>{user?.city ? `${user.city} · ` : ''}{user?.maskedPhone}</Text>
          </View>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{initials}</Text>
          </View>
        </View>

        <View style={styles.statusBanner}>
          <Ionicons name="shield-outline" size={24} color={colors.warn} />
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={styles.statusTitle}>Verification Required</Text>
            <Text style={styles.statusSub}>
              Account Status: {(user?.driverStatus ?? 'PENDING_VERIFICATION').replace(/_/g, ' ')}. Document KYC & vehicle onboarding will open in a future phase.
            </Text>
          </View>
        </View>

        <View style={styles.card}>
          <View style={styles.cardHead}>
            <Ionicons name="notifications-off-outline" size={20} color={colors.textMuted} />
            <Text style={styles.cardTitle}>Ride Requests</Text>
            <View style={styles.soonBadge}>
              <Text style={styles.soonText}>Coming Soon</Text>
            </View>
          </View>
          <Text style={styles.cardSub}>Going online and accepting ride requests are disabled until driver verification launches.</Text>
        </View>

        <View style={styles.card}>
          <View style={styles.cardHead}>
            <Ionicons name="wallet-outline" size={20} color={colors.textMuted} />
            <Text style={styles.cardTitle}>Earnings Overview</Text>
            <View style={styles.soonBadge}>
              <Text style={styles.soonText}>Coming Soon</Text>
            </View>
          </View>
          <Text style={styles.cardSub}>Real trip earnings and payout history will appear here once trips are enabled.</Text>
        </View>

        <View style={styles.mapPreview}>
          <Ionicons name="navigate-outline" size={34} color={colors.accentDark} />
          <Text style={styles.mapTitle}>Map Preview Unavailable</Text>
          <Text style={styles.mapSub}>Live GPS tracking and navigation are not active in this phase.</Text>
        </View>

        <CustomButton label="Sign Out" variant="danger" loading={isLoading} onPress={() => void handleLogout()} />
      </ScrollView>

      <View style={styles.bottomNav}>
        <View style={styles.navItem}>
          <Ionicons name="grid" size={22} color={colors.accentDark} />
          <Text style={[styles.navText, { color: colors.accentDark }]}>Dashboard</Text>
        </View>
        <View style={styles.navItem}>
          <Ionicons name="wallet-outline" size={22} color={colors.textMuted} />
          <Text style={styles.navText}>Earnings</Text>
        </View>
        <View style={styles.navItem}>
          <Ionicons name="person-outline" size={22} color={colors.textMuted} />
          <Text style={styles.navText}>Account</Text>
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  container: { padding: spacing.xl, gap: spacing.lg, paddingBottom: spacing.xxxl },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  greeting: { ...typography.title, color: colors.textPrimary },
  sub: { ...typography.meta, color: colors.textSecondary, marginTop: 2 },
  avatar: { width: 48, height: 48, borderRadius: 24, backgroundColor: colors.accentDark, alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: colors.textInverse, fontWeight: '700', fontSize: 16 },
  statusBanner: {
    flexDirection: 'row',
    gap: spacing.md,
    alignItems: 'center',
    backgroundColor: colors.warnBg,
    borderRadius: radii.card,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.warnBorder,
  },
  statusTitle: { ...typography.bodyMedium, color: colors.warn },
  statusSub: { ...typography.meta, color: colors.textSecondary },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radii.card,
    padding: spacing.lg,
    gap: spacing.sm,
    borderWidth: 1,
    borderColor: colors.border,
  },
  cardHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  cardTitle: { ...typography.heading, color: colors.textPrimary, flex: 1 },
  cardSub: { ...typography.meta, color: colors.textSecondary },
  soonBadge: { backgroundColor: colors.accentSoft, paddingHorizontal: 10, paddingVertical: 4, borderRadius: radii.pill },
  soonText: { ...typography.caption, color: colors.accentDark },
  mapPreview: {
    height: 160,
    borderRadius: radii.card,
    backgroundColor: colors.surfaceSunken,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    padding: spacing.xl,
  },
  mapTitle: { ...typography.heading, color: colors.textPrimary },
  mapSub: { ...typography.meta, color: colors.textSecondary, textAlign: 'center' },
  bottomNav: { flexDirection: 'row', justifyContent: 'space-around', paddingVertical: spacing.md, backgroundColor: colors.surface, borderTopWidth: 1, borderColor: colors.border },
  navItem: { alignItems: 'center', gap: 2 },
  navText: { ...typography.caption, color: colors.textMuted },
});
