import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { customIcons } from '../../assets/icons';
import { CustomButton } from '../../components/CustomButton';
import { CustomHeader } from '../../components/CustomHeader';
import { CustomInput } from '../../components/CustomInput';
import { ErrorState } from '../../components/ErrorState';
import { ProfileAvatar } from '../../components/ProfileAvatar';
import { useUpdateProfileMutation } from '../../services/api/userApi';
import { useAppDispatch, useAppSelector } from '../../store';
import { updateUser } from '../../store/slices/authSlice';
import { spacing, typography } from '../../theme';
import { useAppTheme } from '../../theme/ThemeContext';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function splitName(fullName?: string | null): { first: string; last: string } {
  const parts = (fullName ?? '').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return { first: '', last: '' };
  if (parts.length === 1) return { first: parts[0]!, last: '' };
  return { first: parts[0]!, last: parts.slice(1).join(' ') };
}

export function MyProfileScreen() {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const { colors } = useAppTheme();
  const user = useAppSelector((s) => s.auth.user);
  const [updateProfile, { isLoading }] = useUpdateProfileMutation();

  const initial = splitName(user?.fullName);
  const [editing, setEditing] = useState(false);
  const [firstName, setFirstName] = useState(initial.first);
  const [lastName, setLastName] = useState(initial.last);
  const [email, setEmail] = useState(user?.email ?? '');
  const [error, setError] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  const handleSave = async () => {
    setError(null);
    setSavedNotice(null);
    const combinedName = `${firstName.trim()} ${lastName.trim()}`.trim();
    if (combinedName.length < 2) {
      setError('Please enter your name (at least 2 characters).');
      return;
    }
    const trimmedEmail = email.trim().toLowerCase();
    if (trimmedEmail && !EMAIL_PATTERN.test(trimmedEmail)) {
      setError('Please enter a valid email address.');
      return;
    }
    try {
      const updated = await updateProfile({
        fullName: combinedName,
        email: trimmedEmail || null,
      }).unwrap();
      dispatch(updateUser(updated));
      setEditing(false);
      setSavedNotice('Profile updated successfully.');
    } catch (e) {
      setError(
        (e as { data?: { message?: string } })?.data?.message ??
          'Could not save profile changes.',
      );
    }
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.flex}>
        <CustomHeader title="My Profile" elevated align="left" onBack={() => router.back()} />

        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <View style={styles.avatarWrap}>
            <ProfileAvatar
              name={`${firstName} ${lastName}`.trim() || user?.fullName}
              size={84}
              shape="rounded"
            />
          </View>

          <View style={styles.sectionHeader}>
            <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>Personal Info</Text>
            <Pressable
              onPress={() => {
                setError(null);
                setSavedNotice(null);
                setEditing((v) => !v);
              }}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel={editing ? 'Cancel editing' : 'Edit personal info'}
            >
              <Ionicons
                name={editing ? 'close' : 'pencil'}
                size={20}
                color={colors.accentDark}
              />
            </Pressable>
          </View>

          {error ? <ErrorState message={error} /> : null}
          {savedNotice ? (
            <View style={[styles.successBanner, { backgroundColor: colors.successBg }]}>
              <Ionicons name="checkmark-circle" size={18} color={colors.success} />
              <Text style={[styles.successText, { color: colors.success }]}>{savedNotice}</Text>
            </View>
          ) : null}

          <View style={styles.form}>
            <CustomInput
              variant="sunken"
              label="First Name"
              leftImageIcon={customIcons.user}
              value={firstName}
              editable={editing}
              placeholder="First Name"
              onChangeText={(txt) => {
                setFirstName(txt);
                if (error) setError(null);
              }}
            />

            <CustomInput
              variant="sunken"
              label="Last Name"
              leftImageIcon={customIcons.user}
              value={lastName}
              editable={editing}
              placeholder="Last Name"
              onChangeText={(txt) => {
                setLastName(txt);
                if (error) setError(null);
              }}
            />

            <CustomInput
              variant="sunken"
              label="Email"
              leftImageIcon={customIcons.email}
              value={email}
              editable={editing}
              placeholder="name@example.com"
              keyboardType="email-address"
              autoCapitalize="none"
              onChangeText={(txt) => {
                setEmail(txt);
                if (error) setError(null);
              }}
            />

            <CustomInput
              variant="sunken"
              label="Phone Number"
              leftImageIcon={customIcons.phone}
              value={user?.maskedPhone && user.maskedPhone !== '—' ? user.maskedPhone : 'Not linked'}
              editable={false}
            />
          </View>
        </ScrollView>

        {editing ? (
          <View style={[styles.footer, { backgroundColor: colors.surface, borderTopColor: colors.border }]}>
            <CustomButton label="Save Change" onPress={() => void handleSave()} loading={isLoading} />
          </View>
        ) : null}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  flex: { flex: 1 },
  scroll: {
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.xl,
    paddingBottom: spacing.xxl,
    gap: spacing.lg,
  },
  avatarWrap: {
    alignItems: 'center',
    paddingVertical: spacing.sm,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sectionTitle: {
    ...typography.sectionHeading,
  },
  successBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: 10,
  },
  successText: {
    ...typography.meta,
    fontWeight: '600',
  },
  form: {
    gap: spacing.md,
  },
  footer: {
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
});
