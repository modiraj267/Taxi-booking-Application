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
  const [city, setCity] = useState(user?.city ?? '');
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
        ...(city.trim() ? { city: city.trim() } : {}),
        ...(email.trim() ? { email: email.trim() } : {}),
      }).unwrap();
      dispatch(updateUser(updated));
      router.replace('/(driver)/home');
    } catch (e) {
      setError((e as { data?: { message?: string } })?.data?.message ?? 'Could not save profile.');
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.flex}>
        <CustomHeader elevated title="Personal Info" align="left" />
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <View style={styles.emblemOuter}>
            <View style={styles.emblemInner}>
              <Ionicons name="clipboard-outline" size={30} color={colors.accentDark} />
            </View>
          </View>

          <Text style={styles.subtitle}>
            Complete your basic Ride Captain profile. No KYC documents are required in this phase.
          </Text>

          {error && <ErrorState message={error} />}

          <View style={styles.form}>
            <CustomInput
              label="Full Name"
              placeholder="e.g. Rohan Shah"
              value={fullName}
              onChangeText={(txt) => {
                setFullName(txt);
                if (error) setError(null);
              }}
            />
            <CustomInput
              label="City (Optional)"
              placeholder="e.g. Ahmedabad"
              value={city}
              onChangeText={setCity}
            />
            <CustomInput
              label="Email (Optional)"
              placeholder="driver@example.com"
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
  emblemOuter: {
    width: 96,
    height: 96,
    borderRadius: 48,
    backgroundColor: colors.accentDark,
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
  },
  emblemInner: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  subtitle: {
    ...typography.meta,
    color: colors.textSecondary,
    textAlign: 'center',
  },
  form: { gap: spacing.lg },
  footer: {
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.md,
    backgroundColor: colors.surfaceSunken,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
});
