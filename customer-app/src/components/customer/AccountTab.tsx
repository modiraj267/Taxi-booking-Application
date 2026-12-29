import { Ionicons } from '@expo/vector-icons';
import Constants from 'expo-constants';
import { useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useUpdateProfileMutation } from '../../services/api/userApi';
import { useAppDispatch, useAppSelector } from '../../store';
import { updateUser } from '../../store/slices/authSlice';
import { radii, spacing, typography } from '../../theme';
import { useAppTheme } from '../../theme/ThemeContext';

const MENU_ITEMS: Array<{ label: string; icon: keyof typeof Ionicons.glyphMap }> = [
  { label: 'Wallet', icon: 'wallet-outline' },
  { label: 'Notification', icon: 'notifications-outline' },
  { label: 'My Saved Locations', icon: 'bookmark-outline' },
  { label: 'Add Emergency Contact', icon: 'medkit-outline' },
  { label: 'Refer & Earn', icon: 'gift-outline' },
  { label: 'Help & Support', icon: 'help-circle-outline' },
  { label: 'Terms & Conditions', icon: 'document-text-outline' },
  { label: 'Privacy Policy', icon: 'shield-checkmark-outline' },
];

export function AccountTab({
  onOpenUnavailable,
  onConfirmLogout,
  loggingOut,
}: {
  onOpenUnavailable: (title: string, message: string) => void;
  onConfirmLogout: () => void;
  loggingOut: boolean;
}) {
  const { colors, isDark, toggleTheme } = useAppTheme();
  const dispatch = useAppDispatch();
  const user = useAppSelector((s) => s.auth.user);
  const [updateProfile, { isLoading: saving }] = useUpdateProfileMutation();

  const [editOpen, setEditOpen] = useState(false);
  const [editName, setEditName] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [editError, setEditError] = useState<string | null>(null);
  const [logoutModalOpen, setLogoutModalOpen] = useState(false);

  const initials = (user?.fullName ?? 'C')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('');

  const appVersion = Constants.expoConfig?.version ?? '1.0.0';

  const openEdit = () => {
    setEditName(user?.fullName ?? '');
    setEditEmail(user?.email ?? '');
    setEditError(null);
    setEditOpen(true);
  };

  const handleSaveProfile = async () => {
    setEditError(null);
    const name = editName.trim();
    if (name.length < 2) {
      setEditError('Full name must be at least 2 characters.');
      return;
    }
    try {
      const updated = await updateProfile({
        fullName: name,
        email: editEmail.trim() || null,
      }).unwrap();
      dispatch(updateUser(updated));
      setEditOpen(false);
    } catch (e) {
      setEditError((e as { data?: { message?: string } })?.data?.message ?? 'Could not update profile.');
    }
  };

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <View style={[styles.header, { backgroundColor: colors.surface, borderBottomColor: colors.border }]}>
        <Text style={[styles.headerTitle, { color: colors.textPrimary }]} accessibilityRole="header">
          Account
        </Text>
      </View>

      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <View style={[styles.identityCard, { backgroundColor: colors.surface, borderColor: colors.borderStrong }]}>
          <View style={[styles.avatar, { backgroundColor: colors.accentDark }]}>
            <Text style={styles.avatarText}>{initials}</Text>
          </View>
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={[styles.name, { color: colors.textPrimary }]} numberOfLines={1}>
              {user?.fullName ?? 'Rider'}
            </Text>
            <Text style={[styles.meta, { color: colors.textSecondary }]}>{user?.maskedPhone}</Text>
            {user?.email ? (
              <Text style={[styles.meta, { color: colors.textSecondary }]} numberOfLines={1}>
                {user.email}
              </Text>
            ) : null}
          </View>
          <Pressable
            onPress={openEdit}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Edit profile"
            style={[styles.editBtn, { backgroundColor: colors.accentSoft }]}
          >
            <Text style={[styles.editText, { color: colors.accentDark }]}>Edit</Text>
          </Pressable>
        </View>

        <View style={[styles.themeCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <View style={styles.rowLeft}>
            <Ionicons name={isDark ? 'moon' : 'sunny-outline'} size={20} color={colors.accent} />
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

        <View style={[styles.menuCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          {MENU_ITEMS.map((item, idx) => (
            <Pressable
              key={item.label}
              onPress={() =>
                onOpenUnavailable(
                  item.label,
                  `${item.label} is not active in this phase. It will launch in an upcoming release.`,
                )
              }
              accessibilityRole="button"
              accessibilityLabel={`${item.label} (coming soon)`}
              style={({ pressed }) => [
                styles.menuRow,
                idx < MENU_ITEMS.length - 1 && { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
                pressed && { backgroundColor: colors.surfaceSunken },
              ]}
            >
              <View style={styles.rowLeft}>
                <Ionicons name={item.icon} size={20} color={colors.textSecondary} />
                <Text style={[styles.rowLabel, { color: colors.textPrimary }]}>{item.label}</Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
            </Pressable>
          ))}
        </View>

        <Pressable
          onPress={() => setLogoutModalOpen(true)}
          accessibilityRole="button"
          accessibilityLabel="Logout"
          style={({ pressed }) => [
            styles.logoutBtn,
            { borderColor: colors.error, backgroundColor: colors.surface },
            pressed && { opacity: 0.85 },
          ]}
        >
          <Ionicons name="log-out-outline" size={18} color={colors.error} />
          <Text style={[styles.logoutText, { color: colors.error }]}>Logout</Text>
        </Pressable>

        <Text style={[styles.version, { color: colors.textMuted }]}>Taxi Customer · Version {appVersion}</Text>
      </ScrollView>

      {/* Edit Profile Modal (uses real PATCH /api/v1/users/me) */}
      <Modal visible={editOpen} transparent animationType="fade" onRequestClose={() => setEditOpen(false)}>
        <Pressable style={[styles.backdrop, { backgroundColor: colors.overlay }]} onPress={() => setEditOpen(false)}>
          <Pressable style={[styles.modalCard, { backgroundColor: colors.surface, borderColor: colors.border }]} onPress={(e) => e.stopPropagation()}>
            <Text style={[styles.modalTitle, { color: colors.textPrimary }]}>My Profile</Text>
            <TextInput
              value={editName}
              onChangeText={setEditName}
              placeholder="Full Name"
              placeholderTextColor={colors.textMuted}
              style={[styles.input, { color: colors.textPrimary, borderColor: colors.borderStrong, backgroundColor: colors.surfaceSunken }]}
            />
            <TextInput
              value={editEmail}
              onChangeText={setEditEmail}
              placeholder="Email (Optional)"
              placeholderTextColor={colors.textMuted}
              keyboardType="email-address"
              autoCapitalize="none"
              style={[styles.input, { color: colors.textPrimary, borderColor: colors.borderStrong, backgroundColor: colors.surfaceSunken }]}
            />
            {editError ? <Text style={[styles.errorText, { color: colors.error }]}>{editError}</Text> : null}
            <View style={styles.modalActions}>
              <Pressable onPress={() => setEditOpen(false)} style={[styles.modalBtn, { borderWidth: 1, borderColor: colors.borderStrong }]}>
                <Text style={{ color: colors.textPrimary, fontWeight: '600' }}>Cancel</Text>
              </Pressable>
              <Pressable
                onPress={() => void handleSaveProfile()}
                disabled={saving}
                style={[styles.modalBtn, { backgroundColor: colors.accentDark, opacity: saving ? 0.6 : 1 }]}
              >
                <Text style={{ color: '#FFFFFF', fontWeight: '600' }}>{saving ? 'Saving...' : 'Save'}</Text>
              </Pressable>
            </View>
          </Pressable>
        </Pressable>
      </Modal>

      {/* Logout Confirmation Modal (Figma 110:26620 / 318:10470) */}
      <Modal visible={logoutModalOpen} transparent animationType="fade" onRequestClose={() => setLogoutModalOpen(false)}>
        <Pressable style={[styles.backdrop, { backgroundColor: colors.overlay }]} onPress={() => setLogoutModalOpen(false)}>
          <Pressable style={[styles.modalCard, { backgroundColor: colors.surface, borderColor: colors.border }]} onPress={(e) => e.stopPropagation()}>
            <View style={[styles.logoutIconCircle, { backgroundColor: colors.errorBg }]}>
              <Ionicons name="log-out-outline" size={28} color={colors.error} />
            </View>
            <Text style={[styles.modalTitle, { color: colors.textPrimary, textAlign: 'center' }]}>Logout</Text>
            <Text style={[styles.modalSub, { color: colors.textSecondary }]}>
              Are you sure you want to log out from Taxi Customer?
            </Text>
            <View style={styles.modalActions}>
              <Pressable onPress={() => setLogoutModalOpen(false)} disabled={loggingOut} style={[styles.modalBtn, { borderWidth: 1, borderColor: colors.borderStrong }]}>
                <Text style={{ color: colors.textPrimary, fontWeight: '600' }}>Cancel</Text>
              </Pressable>
              <Pressable
                onPress={() => {
                  setLogoutModalOpen(false);
                  onConfirmLogout();
                }}
                disabled={loggingOut}
                style={[styles.modalBtn, { backgroundColor: colors.error }]}
              >
                <Text style={{ color: '#FFFFFF', fontWeight: '600' }}>{loggingOut ? 'Logging out...' : 'Yes, Logout'}</Text>
              </Pressable>
            </View>
          </Pressable>
        </Pressable>
      </Modal>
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
  headerTitle: { ...typography.title, fontSize: 20, fontWeight: '700' },
  scroll: { padding: spacing.lg, gap: spacing.lg, paddingBottom: spacing.xxxl },
  identityCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.lg,
    borderRadius: radii.card,
    borderWidth: 1,
  },
  avatar: { width: 52, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: '#FFFFFF', fontWeight: '700', fontSize: 18 },
  name: { ...typography.heading, fontSize: 16 },
  meta: { ...typography.meta },
  editBtn: { paddingHorizontal: spacing.md, paddingVertical: 6, borderRadius: radii.pill },
  editText: { fontSize: 13, fontWeight: '600' },
  themeCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderRadius: radii.card,
    borderWidth: 1,
  },
  menuCard: { borderRadius: radii.card, borderWidth: 1, overflow: 'hidden' },
  menuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    minHeight: 50,
  },
  rowLeft: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  rowLabel: { ...typography.body, fontWeight: '500' },
  logoutBtn: {
    minHeight: 48,
    borderRadius: radii.pill,
    borderWidth: 1.2,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
  },
  logoutText: { ...typography.bodyMedium },
  version: { ...typography.caption, textAlign: 'center', marginTop: spacing.xs },
  backdrop: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.xl },
  modalCard: { width: '100%', borderRadius: radii.card, padding: spacing.xl, gap: spacing.md, borderWidth: 1 },
  logoutIconCircle: { width: 56, height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center', alignSelf: 'center' },
  modalTitle: { ...typography.title, fontSize: 19 },
  modalSub: { ...typography.body, textAlign: 'center' },
  input: { minHeight: 48, borderRadius: radii.control, borderWidth: 1, paddingHorizontal: spacing.md, ...typography.body },
  errorText: { ...typography.caption },
  modalActions: { flexDirection: 'row', gap: spacing.md, marginTop: spacing.xs },
  modalBtn: { flex: 1, minHeight: 44, borderRadius: radii.pill, alignItems: 'center', justifyContent: 'center' },
});
