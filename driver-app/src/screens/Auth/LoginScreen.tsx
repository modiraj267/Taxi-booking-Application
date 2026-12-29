import { useRouter } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, SafeAreaView, StyleSheet, Text, View } from 'react-native';
import { CustomButton } from '../../components/CustomButton';
import { CustomHeader } from '../../components/CustomHeader';
import { ErrorState } from '../../components/ErrorState';
import {
  DEFAULT_COUNTRY,
  PhoneInput,
  validateAndFormatE164,
  type CountryOption,
} from '../../components/PhoneInput';
import { useSendOtpMutation } from '../../services/api/authApi';
import { useAppDispatch } from '../../store';
import { setPendingChallenge } from '../../store/slices/authSlice';
import { colors, spacing, typography } from '../../theme';

export function LoginScreen({ intent = 'LOGIN' }: { intent?: 'LOGIN' | 'REGISTER' }) {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const [country, setCountry] = useState<CountryOption>(DEFAULT_COUNTRY);
  const [nationalNumber, setNationalNumber] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [sendOtp, { isLoading }] = useSendOtpMutation();

  const isRegister = intent === 'REGISTER';

  const handleContinue = async () => {
    setError(null);
    const check = validateAndFormatE164(nationalNumber, country);
    if (!check.valid) {
      setError(check.reason);
      return;
    }
    try {
      const res = await sendOtp({ phone: check.e164, intent }).unwrap();
      dispatch(
        setPendingChallenge({
          challengeId: res.challengeId,
          phone: check.e164,
          maskedPhone: res.maskedPhone,
          deliveryMode: res.deliveryMode,
          resendAvailableAt: res.resendAvailableAt,
          intent,
        }),
      );
      router.push('/(auth)/otp');
    } catch (e) {
      const msg =
        (e as { data?: { message?: string } })?.data?.message ??
        'Unable to send verification code. Please check your connection and retry.';
      setError(msg);
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.flex}>
        <View style={styles.container}>
          <CustomHeader title={isRegister ? 'Create Account' : 'Sign In'} onBack={() => router.back()} />
          <View style={styles.body}>
            <Text style={styles.title}>{isRegister ? 'Join Taxi Driver' : 'Welcome back, Driver'}</Text>
            <Text style={styles.subtitle}>
              Enter your mobile number to receive a 6-digit verification code.
            </Text>
            {error && <ErrorState message={error} />}
            <PhoneInput
              country={country}
              onSelectCountry={setCountry}
              value={nationalNumber}
              onChangeText={(txt) => {
                setNationalNumber(txt);
                if (error) setError(null);
              }}
            />
            <CustomButton label="Continue" onPress={() => void handleContinue()} loading={isLoading} />
            <Text style={styles.consent}>
              By continuing, you agree to phone verification in accordance with our Terms & Privacy Policy.
            </Text>
          </View>
          <Pressable
            onPress={() => router.replace(isRegister ? '/(auth)/login' : '/(auth)/register')}
            style={styles.switchLink}
          >
            <Text style={styles.switchText}>
              {isRegister ? 'Already have an account? Sign In' : 'New here? Create Account'}
            </Text>
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  flex: { flex: 1 },
  container: { flex: 1, paddingHorizontal: spacing.xl, justifyContent: 'space-between', paddingBottom: spacing.xxl },
  body: { gap: spacing.lg, marginTop: spacing.xl },
  title: { ...typography.title, color: colors.textPrimary },
  subtitle: { ...typography.body, color: colors.textSecondary },
  consent: { ...typography.caption, color: colors.textMuted, textAlign: 'center', lineHeight: 18 },
  switchLink: { alignItems: 'center', paddingVertical: spacing.md },
  switchText: { ...typography.bodyMedium, color: colors.accentDark },
});
