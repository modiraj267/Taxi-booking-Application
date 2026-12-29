import { useRouter } from 'expo-router';
import { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  SafeAreaView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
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
import { useAppDispatch, useAppSelector } from '../../store';
import { clearRestrictionMessage, setPendingChallenge } from '../../store/slices/authSlice';
import { colors, spacing, typography } from '../../theme';

export function LoginScreen({ intent = 'LOGIN' }: { intent?: 'LOGIN' | 'REGISTER' }) {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const restrictionMessage = useAppSelector((s) => s.auth.restrictionMessage);
  const [country, setCountry] = useState<CountryOption>(DEFAULT_COUNTRY);
  const [nationalNumber, setNationalNumber] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [sendOtp, { isLoading }] = useSendOtpMutation();

  const isRegister = intent === 'REGISTER';

  const handleContinue = async () => {
    setError(null);
    dispatch(clearRestrictionMessage());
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
        <CustomHeader onBack={router.canGoBack() ? () => router.back() : undefined} />
        <View style={styles.container}>
          <View style={styles.topSection}>
            <View style={styles.headingWrap}>
              <Text style={styles.title}>Enter Your Mobile Number</Text>
              <Text style={styles.subtitle}>
                {isRegister
                  ? 'Create your Taxi Customer account with a quick OTP verification.'
                  : 'Sign in with your mobile number to receive a 6-digit verification code.'}
              </Text>
            </View>

            {(error || restrictionMessage) && <ErrorState message={error ?? restrictionMessage ?? ''} />}

            <View style={styles.fieldWrap}>
              <PhoneInput
                surface="white"
                country={country}
                onSelectCountry={setCountry}
                value={nationalNumber}
                onChangeText={(txt) => {
                  setNationalNumber(txt);
                  if (error) setError(null);
                }}
              />
              <Text style={styles.terms}>
                By signing up, you agree to our <Text style={styles.termsLink}>Terms of use</Text>
              </Text>
            </View>

            <CustomButton label="Continue" onPress={() => void handleContinue()} loading={isLoading} />
          </View>

          <Pressable
            onPress={() => router.replace(isRegister ? '/(auth)/login' : '/(auth)/register')}
            style={styles.switchLink}
          >
            <Text style={styles.switchText}>
              {isRegister ? 'Already have an account? ' : 'New here? '}
              <Text style={styles.switchAccent}>{isRegister ? 'Sign In' : 'Create Account'}</Text>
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
  container: {
    flex: 1,
    paddingHorizontal: spacing.xl,
    paddingBottom: spacing.xxl,
    justifyContent: 'space-between',
  },
  topSection: {
    gap: spacing.xxl,
    marginTop: spacing.xl,
  },
  headingWrap: {
    alignItems: 'center',
    gap: spacing.sm,
  },
  title: {
    ...typography.title,
    fontSize: 20,
    fontWeight: '600',
    color: colors.textPrimary,
    textAlign: 'center',
  },
  subtitle: {
    ...typography.caption,
    fontSize: 12,
    lineHeight: 18,
    color: colors.textSecondary,
    textAlign: 'center',
    maxWidth: 280,
  },
  fieldWrap: {
    gap: spacing.sm,
  },
  terms: {
    fontSize: 11,
    lineHeight: 16,
    color: colors.textSecondary,
  },
  termsLink: {
    color: colors.accentDark,
    fontWeight: '600',
  },
  switchLink: {
    alignItems: 'center',
    paddingVertical: spacing.md,
  },
  switchText: {
    ...typography.meta,
    color: colors.textSecondary,
  },
  switchAccent: {
    color: colors.accentDark,
    fontWeight: '600',
  },
});
