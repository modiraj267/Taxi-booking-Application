import { useRouter } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, SafeAreaView, StyleSheet, Text, View } from 'react-native';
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
        <View style={styles.container}>
          <CustomHeader title="Complete Profile" />
          <View style={styles.body}>
            <Text style={styles.title}>Tell us your name</Text>
            <Text style={styles.subtitle}>Finish setting up your Customer profile to continue to Home.</Text>
            {error && <ErrorState message={error} />}
            <CustomInput label="Full Name" placeholder="e.g. Aarav Patel" value={fullName} onChangeText={setFullName} />
            <CustomInput
              label="Email (Optional)"
              placeholder="name@example.com"
              keyboardType="email-address"
              autoCapitalize="none"
              value={email}
              onChangeText={setEmail}
            />
            <CustomButton label="Save & Go Home" onPress={() => void handleSave()} loading={isLoading} />
          </View>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  flex: { flex: 1 },
  container: { flex: 1, paddingHorizontal: spacing.xl },
  body: { gap: spacing.lg, marginTop: spacing.xl },
  title: { ...typography.title, color: colors.textPrimary },
  subtitle: { ...typography.body, color: colors.textSecondary },
});
