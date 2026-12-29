import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import {
  Image,
  Pressable,
  SafeAreaView,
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

const MAP_PREVIEW = require('../../assets/images/map-preview.png');
const AUTO_IMAGE = require('../../assets/images/local-ride-auto.png');

export function HomeScreen() {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const user = useAppSelector((s) => s.auth.user);
  const [logout, { isLoading }] = useLogoutMutation();
  const [activeTab, setActiveTab] = useState<TabKey>('home');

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
      {activeTab === 'home' ? (
        <ScrollView contentContainerStyle={styles.container} showsVerticalScrollIndicator={false}>
          <View style={styles.topRow}>
            <Text style={styles.brandTitle}>Ride</Text>
            <View style={styles.qrPill}>
              <Text style={styles.qrText}>Scan Driver QR</Text>
              <Ionicons name="qr-code-outline" size={18} color={colors.textPrimary} />
            </View>
          </View>

          <View style={styles.searchBar}>
            <Ionicons name="search-outline" size={20} color={colors.textSecondary} />
            <Text style={styles.searchText}>Where You want to go?</Text>
            <View style={styles.calChip}>
              <Ionicons name="calendar-outline" size={16} color={colors.textSecondary} />
            </View>
          </View>

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Your Location</Text>
            <View style={styles.mapCard}>
              <Image source={MAP_PREVIEW} style={styles.mapImage} resizeMode="cover" />
              <View style={styles.mapOverlayBadge}>
                <Ionicons name="location" size={14} color={colors.accentDark} />
                <Text style={styles.mapOverlayText}>Live booking coming soon</Text>
              </View>
            </View>
          </View>

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Ride Suggestions</Text>
            <View style={styles.suggestionRow}>
              <View style={styles.suggestionItem}>
                <View style={styles.suggestionBox}>
                  <Image source={AUTO_IMAGE} style={styles.autoImg} resizeMode="contain" />
                </View>
                <Text style={styles.suggestionLabel}>Local Ride</Text>
              </View>
              <View style={styles.suggestionItem}>
                <View style={styles.suggestionBox}>
                  <Ionicons name="car-sport" size={40} color={colors.textSecondary} />
                </View>
                <Text style={styles.suggestionLabel}>Rentals</Text>
              </View>
              <View style={styles.suggestionItem}>
                <View style={styles.suggestionBox}>
                  <Ionicons name="time" size={38} color={colors.accentDark} />
                </View>
                <Text style={styles.suggestionLabel}>Reserve</Text>
              </View>
            </View>
          </View>

          <View style={styles.promoCard}>
            <View style={styles.promoLeft}>
              <Text style={styles.promoHeading}>Your Price, your ride!</Text>
              <Text style={styles.promoLink}>Coming Soon →</Text>
              <View style={styles.promoDots}>
                <View style={[styles.promoDot, styles.promoDotActive]} />
                <View style={styles.promoDot} />
                <View style={styles.promoDot} />
              </View>
            </View>
            <View style={styles.promoRight}>
              <Ionicons name="car-sport" size={56} color={colors.textInverse} />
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
            Ride booking and trip history will appear here in the next phase.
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
              <Text style={styles.profileName}>{user?.fullName ?? 'Rider'}</Text>
              <Text style={styles.profileMeta}>{user?.maskedPhone}</Text>
              {user?.email ? <Text style={styles.profileMeta}>{user.email}</Text> : null}
            </View>
            <View style={styles.activeBadge}>
              <Text style={styles.activeBadgeText}>{user?.accountStatus ?? 'ACTIVE'}</Text>
            </View>
          </View>

          <View style={styles.infoNote}>
            <Ionicons name="shield-checkmark-outline" size={20} color={colors.accentDark} />
            <Text style={styles.infoNoteText}>
              Your Taxi Customer account is verified and signed in securely.
            </Text>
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
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  brandTitle: {
    fontSize: 22,
    fontWeight: '700',
    color: colors.accentDark,
  },
  qrPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.surfaceSunken,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radii.pill,
  },
  qrText: {
    fontSize: 12,
    fontWeight: '500',
    color: colors.textSecondary,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.surface,
    borderRadius: radii.control,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    paddingLeft: spacing.md,
    paddingRight: spacing.xs,
    minHeight: 48,
  },
  searchText: {
    flex: 1,
    ...typography.body,
    color: colors.textSecondary,
  },
  calChip: {
    width: 36,
    height: 36,
    borderRadius: radii.sm,
    backgroundColor: colors.surfaceSunken,
    alignItems: 'center',
    justifyContent: 'center',
  },
  section: { gap: spacing.sm },
  sectionTitle: {
    ...typography.heading,
    fontSize: 17,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  mapCard: {
    height: 196,
    borderRadius: radii.card,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: colors.border,
    position: 'relative',
  },
  mapImage: {
    width: '100%',
    height: '100%',
  },
  mapOverlayBadge: {
    position: 'absolute',
    bottom: spacing.sm,
    left: spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(255,255,255,0.95)',
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    borderRadius: radii.pill,
    ...shadows.card,
  },
  mapOverlayText: {
    fontSize: 11,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  suggestionRow: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  suggestionItem: {
    flex: 1,
    alignItems: 'center',
    gap: spacing.xs,
  },
  suggestionBox: {
    width: '100%',
    height: 76,
    borderRadius: radii.control,
    backgroundColor: '#EAEAEA',
    alignItems: 'center',
    justifyContent: 'center',
  },
  autoImg: {
    width: 66,
    height: 56,
  },
  suggestionLabel: {
    fontSize: 12,
    fontWeight: '500',
    color: colors.textPrimary,
  },
  promoCard: {
    flexDirection: 'row',
    borderRadius: radii.card,
    overflow: 'hidden',
    minHeight: 132,
  },
  promoLeft: {
    flex: 1.55,
    backgroundColor: colors.accentBanner,
    padding: spacing.lg,
    justifyContent: 'space-between',
  },
  promoHeading: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  promoLink: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.textPrimary,
    marginTop: spacing.xs,
  },
  promoDots: {
    flexDirection: 'row',
    gap: 6,
    marginTop: spacing.md,
  },
  promoDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: 'rgba(36, 36, 36, 0.25)',
  },
  promoDotActive: {
    backgroundColor: colors.accentDark,
  },
  promoRight: {
    flex: 1,
    backgroundColor: colors.accentDark,
    alignItems: 'center',
    justifyContent: 'center',
  },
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
  avatar: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: colors.accentDark,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { color: colors.textInverse, fontWeight: '700', fontSize: 17 },
  profileName: { ...typography.heading, color: colors.textPrimary },
  profileMeta: { ...typography.meta, color: colors.textSecondary },
  activeBadge: {
    backgroundColor: colors.successBg,
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
    borderRadius: radii.pill,
  },
  activeBadgeText: { fontSize: 10, fontWeight: '700', color: colors.success },
  infoNote: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.accentSoft,
    borderRadius: radii.control,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.accentBorder,
  },
  infoNoteText: { ...typography.meta, color: colors.textPrimary, flex: 1 },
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
  navItem: {
    alignItems: 'center',
    gap: 3,
    minWidth: 72,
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
  navIndicatorActive: {
    backgroundColor: colors.accentDark,
  },
  navText: {
    fontSize: 11,
    fontWeight: '500',
    color: colors.textSecondary,
  },
  navTextActive: {
    color: colors.accentDark,
    fontWeight: '600',
  },
});
