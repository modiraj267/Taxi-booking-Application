import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  SafeAreaView,
  ScrollView,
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
        <CustomHeader elevated onBack={router.canGoBack() ? () => router.back() : undefined} />
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <View style={styles.emblemOuter}>
            <View style={styles.emblemInner}>
              <Ionicons name="phone-portrait-outline" size={32} color={colors.accentDark} />
            </View>
          </View>

          <View style={styles.headingWrap}>
            <Text style={styles.title}>Enter Your Mobile Number</Text>
            <Text style={styles.subtitle}>
              {isRegister ? 'Register yourself as a Ride Captain' : 'Sign in to your Ride Captain account'}
            </Text>
          </View>

          {(error || restrictionMessage) && <ErrorState message={error ?? restrictionMessage ?? ''} />}

          <View style={styles.fieldWrap}>
            <PhoneInput
              surface="sunken"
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

          <Pressable
            onPress={() => router.replace(isRegister ? '/(auth)/login' : '/(auth)/register')}
            style={styles.switchLink}
          >
            <Text style={styles.switchText}>
              {isRegister ? 'Already registered? ' : 'New captain? '}
              <Text style={styles.switchAccent}>{isRegister ? 'Sign In' : 'Register'}</Text>
            </Text>
          </Pressable>
        </ScrollView>

        <View style={styles.footer}>
          <CustomButton
            label={isRegister ? 'Register' : 'Continue'}
            onPress={() => void handleContinue()}
            loading={isLoading}
          />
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
  headingWrap: { alignItems: 'center', gap: spacing.xs },
  title: {
    ...typography.title,
    fontSize: 20,
    fontWeight: '700',
    color: colors.textPrimary,
    textAlign: 'center',
  },
  subtitle: {
    ...typography.meta,
    color: colors.textSecondary,
    textAlign: 'center',
  },
  fieldWrap: { gap: spacing.sm },
  terms: { fontSize: 11, lineHeight: 16, color: colors.textSecondary },
  termsLink: { color: colors.accentDark, fontWeight: '600' },
  switchLink: { alignItems: 'center', paddingVertical: spacing.sm },
  switchText: { ...typography.meta, color: colors.textSecondary },
  switchAccent: { color: colors.accentDark, fontWeight: '600' },
  footer: {
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.md,
    backgroundColor: colors.surfaceSunken,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
});
