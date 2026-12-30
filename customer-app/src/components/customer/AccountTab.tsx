import { Ionicons } from '@expo/vector-icons';
import Constants from 'expo-constants';
import { useRouter, type Href } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { customIcons } from '../../assets/icons';
import { useAppSelector } from '../../store';
import { radii, spacing, typography } from '../../theme';
import { useAppTheme } from '../../theme/ThemeContext';
import { AccountMenuItem } from '../AccountMenuItem';
import { ConfirmationModal } from '../ConfirmationModal';
import { ProfileAvatar } from '../ProfileAvatar';

export function AccountTab({
  onConfirmLogout,
  loggingOut,
}: {
  onConfirmLogout: () => void;
  loggingOut: boolean;
}) {
  const router = useRouter();
  const { colors, isDark, toggleTheme } = useAppTheme();
  const user = useAppSelector((s) => s.auth.user);
  const [logoutModalOpen, setLogoutModalOpen] = useState(false);

  const appVersion = Constants.expoConfig?.version ?? '1.0.0';
  const hasPhone = Boolean(user?.maskedPhone && user.maskedPhone !== '—');

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <View
        style={[
          styles.header,
          { backgroundColor: colors.surface, borderBottomColor: colors.border },
        ]}
      >
        <Text style={[styles.headerTitle, { color: colors.textPrimary }]} accessibilityRole="header">
          Account
        </Text>
      </View>

      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <View
          style={[
            styles.identityCard,
            { backgroundColor: colors.surfaceSunken, borderColor: colors.border },
          ]}
        >
          <ProfileAvatar name={user?.fullName} size={62} shape="rounded" />
          <View style={styles.identityMeta}>
            <Text style={[styles.name, { color: colors.textPrimary }]} numberOfLines={1}>
              {user?.fullName ?? 'Rider'}
            </Text>
            {hasPhone ? (
              <Text style={[styles.meta, { color: colors.textSecondary }]} numberOfLines={1}>
                {user?.maskedPhone}
              </Text>
            ) : null}
            {user?.email ? (
              <Text style={[styles.meta, { color: colors.textSecondary }]} numberOfLines={1}>
                {user.email}
              </Text>
            ) : null}
          </View>

          <Pressable
            onPress={() => router.push('/(customer)/profile' as Href)}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Edit profile"
            style={({ pressed }) => [
              styles.editBtn,
              { borderColor: colors.accentDark, backgroundColor: colors.surface },
              pressed && { opacity: 0.8 },
            ]}
          >
            <Text style={[styles.editText, { color: colors.accentDark }]}>Edit</Text>
            <Ionicons name="pencil" size={14} color={colors.accentDark} />
          </Pressable>
        </View>

        <View
          style={[
            styles.themeCard,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <View style={styles.rowLeft}>
            <Ionicons name={isDark ? 'moon' : 'sunny-outline'} size={20} color={colors.accentDark} />
            <Text style={[styles.rowLabel, { color: colors.textPrimary }]}>Dark Mode</Text>
          </View>
          <Switch
            value={isDark}
            onValueChange={toggleTheme}
            trackColor={{ false: colors.borderStrong, true: colors.accentDark }}
            thumbColor="#FFFFFF"
            accessibilityLabel="Toggle dark mode"
          />
        </View>

        <View style={styles.menuList}>
          <AccountMenuItem
            label="Wallet"
            imageIcon={customIcons.wallet}
            onPress={() => router.push('/(customer)/wallet' as Href)}
          />
          <AccountMenuItem
            label="Notification"
            imageIcon={customIcons.notification}
            onPress={() => router.push('/(customer)/notifications' as Href)}
          />
          <AccountMenuItem
            label="My Saved Locations"
            imageIcon={customIcons.location}
            onPress={() => router.push('/(customer)/saved-locations' as Href)}
          />
          <AccountMenuItem
            label="Add Emergency Contact"
            imageIcon={customIcons.emergencyContact}
            onPress={() => router.push('/(customer)/emergency-contacts' as Href)}
          />
          <AccountMenuItem
            label="Refer & Earn"
            ionIcon="gift"
            onPress={() => router.push('/(customer)/refer-earn' as Href)}
          />
          <AccountMenuItem
            label="Help & Support"
            ionIcon="headset"
            onPress={() => router.push('/(customer)/help-support' as Href)}
          />
          <AccountMenuItem
            label="Terms & Conditions"
            ionIcon="document-text"
            onPress={() =>
              router.push({
                pathname: '/(customer)/legal',
                params: { type: 'terms' },
              } as Href)
            }
          />
          <AccountMenuItem
            label="Privacy Policy"
            imageIcon={customIcons.privacyPolicy}
            showDivider={false}
            onPress={() =>
              router.push({
                pathname: '/(customer)/legal',
                params: { type: 'privacy' },
              } as Href)
            }
          />
        </View>

        <Pressable
          onPress={() => setLogoutModalOpen(true)}
          accessibilityRole="button"
          accessibilityLabel="Logout"
          style={({ pressed }) => [styles.logoutWrap, pressed && { opacity: 0.7 }]}
        >
          <Text style={[styles.logoutText, { color: colors.error }]}>LOGOUT</Text>
        </Pressable>

        <Text style={[styles.version, { color: colors.textMuted }]}>Version {appVersion}</Text>
      </ScrollView>

      <ConfirmationModal
        visible={logoutModalOpen}
        title="Logout"
        message="Are you sure you want to log out from Taxi Customer?"
        confirmLabel="Yes, Logout"
        icon="log-out-outline"
        tone="danger"
        loading={loggingOut}
        onCancel={() => setLogoutModalOpen(false)}
        onConfirm={() => {
          setLogoutModalOpen(false);
          onConfirmLogout();
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: {
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  headerTitle: { ...typography.screenTitle },
  scroll: { padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.xxxl },
  identityCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radii.card,
    borderWidth: StyleSheet.hairlineWidth,
  },
  identityMeta: { flex: 1, gap: 2 },
  name: { ...typography.heading, fontWeight: '700' },
  meta: { ...typography.caption },
  editBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: spacing.md,
    paddingVertical: 7,
    borderRadius: radii.sm,
    borderWidth: 1.2,
  },
  editText: { fontSize: 13, fontWeight: '600' },
  themeCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderRadius: radii.control,
    borderWidth: 1,
  },
  rowLeft: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  rowLabel: { ...typography.body, fontWeight: '500' },
  menuList: {
    marginTop: spacing.xs,
  },
  logoutWrap: {
    alignItems: 'center',
    paddingVertical: spacing.md,
    marginTop: spacing.xs,
  },
  logoutText: {
    fontSize: 15,
    fontWeight: '700',
    letterSpacing: 0.6,
  },
  version: { ...typography.caption, textAlign: 'center' },
});
