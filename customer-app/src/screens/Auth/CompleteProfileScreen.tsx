import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { CustomButton } from '../../components/CustomButton';
import { CustomHeader } from '../../components/CustomHeader';
import { CustomInput } from '../../components/CustomInput';
import { ErrorState } from '../../components/ErrorState';
import { useCompleteProfileMutation } from '../../services/api/userApi';
import { useAppDispatch, useAppSelector } from '../../store';
import { updateUser } from '../../store/slices/authSlice';
import { colors, spacing, typography } from '../../theme';

export function CompleteProfileScreen() {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const user = useAppSelector((s) => s.auth.user);
  const [fullName, setFullName] = useState(user?.fullName ?? '');
  const [email, setEmail] = useState(user?.email ?? '');
  const [error, setError] = useState<string | null>(null);
  const [completeProfile, { isLoading }] = useCompleteProfileMutation();

  const handleSave = async () => {
    setError(null);
    if (fullName.trim().length < 2) {
      setError('Please enter your full name (minimum 2 characters).');
      return;
    }
    try {
      const updated = await completeProfile({
        fullName: fullName.trim(),
        ...(email.trim() ? { email: email.trim() } : {}),
      }).unwrap();
      dispatch(updateUser(updated));
      router.replace('/(customer)/home');
    } catch (e) {
      setError((e as { data?: { message?: string } })?.data?.message ?? 'Could not save profile.');
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.flex}>
        <CustomHeader title="Personal Info" elevated align="left" />
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <View style={styles.emblemWrap}>
            <View style={styles.emblem}>
              <Ionicons name="person-outline" size={32} color={colors.textInverse} />
            </View>
            <Text style={styles.subtitle}>Finish setting up your profile to continue to Ride.</Text>
          </View>

          {error && <ErrorState message={error} />}

          <View style={styles.form}>
            <CustomInput
              label="Full Name"
              placeholder="e.g. Aarav Patel"
              value={fullName}
              onChangeText={(txt) => {
                setFullName(txt);
                if (error) setError(null);
              }}
            />
            <CustomInput
              label="Email (Optional)"
              placeholder="name@example.com"
              keyboardType="email-address"
              autoCapitalize="none"
              value={email}
              onChangeText={setEmail}
            />
          </View>
        </ScrollView>

        <View style={styles.footer}>
          <CustomButton label="Continue" onPress={() => void handleSave()} loading={isLoading} />
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  flex: { flex: 1 },
  scroll: {
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.xxl,
    paddingBottom: spacing.xxl,
    gap: spacing.xl,
  },
  emblemWrap: {
    alignItems: 'center',
    gap: spacing.md,
  },
  emblem: {
    width: 76,
    height: 76,
    borderRadius: 38,
    backgroundColor: colors.accentDark,
    alignItems: 'center',
    justifyContent: 'center',
  },
  subtitle: {
    ...typography.meta,
    color: colors.textSecondary,
    textAlign: 'center',
  },
  form: {
    gap: spacing.lg,
  },
  footer: {
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.md,
    backgroundColor: colors.surfaceSunken,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
});
