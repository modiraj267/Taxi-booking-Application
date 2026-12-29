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

const VEHICLE_CATEGORIES = [
  { name: 'Auto', icon: 'bicycle-outline' as const },
  { name: 'Mini', icon: 'car-outline' as const },
  { name: 'Sedan', icon: 'car-sport-outline' as const },
  { name: 'SUV', icon: 'bus-outline' as const },
];

export function HomeScreen() {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const user = useAppSelector((s) => s.auth.user);
  const [logout, { isLoading }] = useLogoutMutation();

  const initials = (user?.fullName ?? 'C')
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
            <Text style={styles.greeting}>Hello, {user?.fullName ?? 'Rider'}</Text>
            <Text style={styles.sub}>{user?.maskedPhone}</Text>
          </View>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{initials}</Text>
          </View>
        </View>

        <View style={styles.searchCard}>
          <Ionicons name="search" size={20} color={colors.textMuted} />
          <Text style={styles.searchPlaceholder}>Where would you like to go?</Text>
          <View style={styles.soonBadge}>
            <Text style={styles.soonText}>Coming Soon</Text>
          </View>
        </View>

        <View style={styles.mapPreview}>
          <Ionicons name="map-outline" size={38} color={colors.accentDark} />
          <Text style={styles.mapTitle}>Map Preview</Text>
          <Text style={styles.mapSub}>Live maps and ride booking will unlock in the next phase.</Text>
        </View>

        <Text style={styles.sectionTitle}>Vehicle Categories</Text>
        <View style={styles.grid}>
          {VEHICLE_CATEGORIES.map((v) => (
            <View key={v.name} style={styles.categoryCard}>
              <Ionicons name={v.icon} size={24} color={colors.textSecondary} />
              <Text style={styles.categoryLabel}>{v.name}</Text>
              <Text style={styles.categorySoon}>Soon</Text>
            </View>
          ))}
        </View>

        <View style={styles.promoCard}>
          <Ionicons name="sparkles-outline" size={22} color={colors.accentDark} />
          <View style={{ flex: 1 }}>
            <Text style={styles.promoTitle}>Welcome to Taxi Customer</Text>
            <Text style={styles.promoSub}>Your account is verified and ready for upcoming ride features.</Text>
          </View>
        </View>

        <CustomButton label="Sign Out" variant="danger" loading={isLoading} onPress={() => void handleLogout()} />
      </ScrollView>

      <View style={styles.bottomNav}>
        <View style={styles.navItem}>
          <Ionicons name="home" size={22} color={colors.accentDark} />
          <Text style={[styles.navText, { color: colors.accentDark }]}>Home</Text>
        </View>
        <View style={styles.navItem}>
          <Ionicons name="time-outline" size={22} color={colors.textMuted} />
          <Text style={styles.navText}>Activity</Text>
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
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: colors.accentDark,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { color: colors.textInverse, fontWeight: '700', fontSize: 16 },
  searchCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.surface,
    borderRadius: radii.card,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
  },
  searchPlaceholder: { ...typography.body, color: colors.textMuted, flex: 1 },
  soonBadge: { backgroundColor: colors.accentSoft, paddingHorizontal: 10, paddingVertical: 4, borderRadius: radii.pill },
  soonText: { ...typography.caption, color: colors.accentDark },
  mapPreview: {
    height: 180,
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
  sectionTitle: { ...typography.heading, color: colors.textPrimary },
  grid: { flexDirection: 'row', gap: spacing.sm },
  categoryCard: {
    flex: 1,
    backgroundColor: colors.surface,
    borderRadius: radii.control,
    paddingVertical: spacing.md,
    alignItems: 'center',
    gap: 4,
    borderWidth: 1,
    borderColor: colors.border,
    opacity: 0.72,
  },
  categoryLabel: { ...typography.caption, color: colors.textPrimary },
  categorySoon: { fontSize: 10, color: colors.textMuted, fontWeight: '600' },
  promoCard: {
    flexDirection: 'row',
    gap: spacing.md,
    alignItems: 'center',
    backgroundColor: colors.accentSoft,
    borderRadius: radii.card,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.accentBorder,
  },
  promoTitle: { ...typography.bodyMedium, color: colors.textPrimary },
  promoSub: { ...typography.meta, color: colors.textSecondary },
  bottomNav: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingVertical: spacing.md,
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderColor: colors.border,
  },
  navItem: { alignItems: 'center', gap: 2 },
  navText: { ...typography.caption, color: colors.textMuted },
});
