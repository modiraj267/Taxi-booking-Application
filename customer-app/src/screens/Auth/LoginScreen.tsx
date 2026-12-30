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
import { CustomInput } from '../../components/CustomInput';
import { ErrorState } from '../../components/ErrorState';
import {
  DEFAULT_COUNTRY,
  PhoneInput,
  validateAndFormatE164,
  type CountryOption,
} from '../../components/PhoneInput';
import { useSendOtpMutation } from '../../services/api/authApi';
import { storageService } from '../../services/storageService';
import { useAppDispatch, useAppSelector } from '../../store';
import {
  clearRestrictionMessage,
  setPendingChallenge,
  type PendingChallenge,
} from '../../store/slices/authSlice';
import { colors, radii, spacing, typography } from '../../theme';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function LoginScreen({ intent = 'LOGIN' }: { intent?: 'LOGIN' | 'REGISTER' }) {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const restrictionMessage = useAppSelector((s) => s.auth.restrictionMessage);
  const [mode, setMode] = useState<'EMAIL' | 'PHONE'>('EMAIL');
  const [email, setEmail] = useState('');
  const [country, setCountry] = useState<CountryOption>(DEFAULT_COUNTRY);
  const [nationalNumber, setNationalNumber] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [sendOtp, { isLoading }] = useSendOtpMutation();

  const isRegister = intent === 'REGISTER';

  const switchMode = (next: 'EMAIL' | 'PHONE') => {
    setMode(next);
    setError(null);
  };

  const handleContinue = async () => {
    setError(null);
    dispatch(clearRestrictionMessage());

    if (mode === 'EMAIL') {
      const normalizedEmail = email.trim().toLowerCase();
      if (!EMAIL_PATTERN.test(normalizedEmail)) {
        setError('Enter a valid email address.');
        return;
      }
      try {
        console.log('[customer-app][Step 1] Sending Email OTP:', { email: normalizedEmail, intent });
        const res = await sendOtp({ email: normalizedEmail, intent }).unwrap();
        const challenge: PendingChallenge = {
          challengeId: res.challengeId,
          channel: 'EMAIL',
          target: normalizedEmail,
          maskedTarget: res.maskedEmail ?? normalizedEmail,
          deliveryMode: res.deliveryMode,
          expiresAt: res.expiresAt,
          resendAvailableAt: res.resendAvailableAt,
          intent,
        };
        await storageService.savePendingChallenge(challenge);
        dispatch(setPendingChallenge(challenge));
        console.log('[customer-app][Step 1] Email OTP sent -> /(auth)/otp', {
          challengeId: res.challengeId,
          deliveryMode: res.deliveryMode,
          maskedTarget: challenge.maskedTarget,
        });
        router.push('/(auth)/otp');
      } catch (e) {
        const msg =
          (e as { data?: { message?: string } })?.data?.message ??
          'Unable to send verification code. Please check your connection and retry.';
        console.log('[customer-app][Step 1] Email sendOtp failed:', msg);
        setError(msg);
      }
      return;
    }

    const check = validateAndFormatE164(nationalNumber, country);
    if (!check.valid) {
      setError(check.reason);
      return;
    }
    try {
      console.log('[customer-app][Step 1] Sending Mobile OTP:', { phone: check.e164, intent });
      const res = await sendOtp({ phone: check.e164, intent }).unwrap();
      const challenge: PendingChallenge = {
        challengeId: res.challengeId,
        channel: 'PHONE',
        target: check.e164,
        maskedTarget: res.maskedPhone,
        deliveryMode: res.deliveryMode,
        expiresAt: res.expiresAt,
        resendAvailableAt: res.resendAvailableAt,
        intent,
      };
      await storageService.savePendingChallenge(challenge);
      dispatch(setPendingChallenge(challenge));
      console.log('[customer-app][Step 1] Mobile OTP sent -> /(auth)/otp', {
        challengeId: res.challengeId,
        deliveryMode: res.deliveryMode,
        maskedTarget: challenge.maskedTarget,
      });
      router.push('/(auth)/otp');
    } catch (e) {
      const msg =
        (e as { data?: { message?: string } })?.data?.message ??
        'Unable to send verification code. Please check your connection and retry.';
      console.log('[customer-app][Step 1] Mobile sendOtp failed:', msg);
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
              <Ionicons
                name={mode === 'EMAIL' ? 'mail-outline' : 'phone-portrait-outline'}
                size={32}
                color={colors.accentDark}
              />
            </View>
          </View>

          <View style={styles.headingWrap}>
            <Text style={styles.title}>
              {mode === 'EMAIL' ? 'Enter Your Email ID' : 'Enter Your Mobile Number'}
            </Text>
            <Text style={styles.subtitle}>
              {isRegister ? 'Register yourself as a Taxi Customer' : 'Sign in to your Taxi Customer account'}
            </Text>
          </View>

          <View style={styles.toggleRow}>
            <Pressable
              onPress={() => switchMode('EMAIL')}
              style={[styles.toggleBtn, mode === 'EMAIL' && styles.toggleBtnActive]}
            >
              <Text style={[styles.toggleText, mode === 'EMAIL' && styles.toggleTextActive]}>Email ID</Text>
            </Pressable>
            <Pressable
              onPress={() => switchMode('PHONE')}
              style={[styles.toggleBtn, mode === 'PHONE' && styles.toggleBtnActive]}
            >
              <Text style={[styles.toggleText, mode === 'PHONE' && styles.toggleTextActive]}>Mobile Number</Text>
            </Pressable>
          </View>

          {(error || restrictionMessage) && <ErrorState message={error ?? restrictionMessage ?? ''} />}

          <View style={styles.fieldWrap}>
            {mode === 'EMAIL' ? (
              <CustomInput
                label="Email Address"
                placeholder="customer@example.com"
                keyboardType="email-address"
                autoCapitalize="none"
                autoComplete="email"
                autoCorrect={false}
                textContentType="emailAddress"
                value={email}
                onChangeText={(txt) => {
                  setEmail(txt);
                  if (error) setError(null);
                }}
              />
            ) : (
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
            )}
            <Text style={styles.terms}>
              By signing up, you agree to our <Text style={styles.termsLink}>Terms of use</Text>
            </Text>
          </View>

          <Pressable
            onPress={() => router.replace(isRegister ? '/(auth)/login' : '/(auth)/register')}
            style={styles.switchLink}
          >
            <Text style={styles.switchText}>
              {isRegister ? 'Already registered? ' : 'New here? '}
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
  toggleRow: {
    flexDirection: 'row',
    backgroundColor: colors.surfaceSunken,
    borderRadius: radii.control,
    padding: 4,
    borderWidth: 1,
    borderColor: colors.borderStrong,
  },
  toggleBtn: {
    flex: 1,
    paddingVertical: spacing.sm,
    borderRadius: radii.sm,
    alignItems: 'center',
  },
  toggleBtnActive: {
    backgroundColor: colors.accentDark,
  },
  toggleText: {
    ...typography.caption,
    fontSize: 13,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  toggleTextActive: {
    color: colors.textInverse,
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
