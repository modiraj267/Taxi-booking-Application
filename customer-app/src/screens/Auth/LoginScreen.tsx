import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { AvailabilitySheet } from '../../components/AvailabilitySheet';
import { CustomButton } from '../../components/CustomButton';
import { CustomHeader } from '../../components/CustomHeader';
import { CustomInput } from '../../components/CustomInput';
import { ErrorState } from '../../components/ErrorState';
import { LegalContent } from '../../components/LegalContent';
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
import { colors, radii, shadows, spacing, typography } from '../../theme';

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
  const [socialNotice, setSocialNotice] = useState<string | null>(null);
  const [termsOpen, setTermsOpen] = useState(false);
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
        router.push('/(auth)/otp');
      } catch (e) {
        const msg =
          (e as { data?: { message?: string } })?.data?.message ??
          'Unable to send verification code. Please check your connection and retry.';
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
              <Ionicons
                name={mode === 'EMAIL' ? 'mail-outline' : 'phone-portrait-outline'}
                size={30}
                color={colors.accentDark}
              />
            </View>
          </View>

          <View style={styles.headingWrap}>
            <Text style={styles.title}>
              {mode === 'EMAIL' ? 'Enter Your Email ID' : 'Enter Your Mobile Number'}
            </Text>
            <Text style={styles.subtitle}>
              {isRegister
                ? 'Fill your information below or register yourself as a Taxi Customer.'
                : 'Fill your information below to sign in to your Taxi Customer account.'}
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
                surface="white"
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
              By signing up, you agree to our{' '}
              <Text style={styles.termsLink} onPress={() => setTermsOpen(true)}>
                Terms of use
              </Text>
            </Text>
          </View>

          <View style={styles.dividerRow}>
            <View style={styles.dividerLine} />
            <Text style={styles.dividerLabel}>Or sign up with</Text>
            <View style={styles.dividerLine} />
          </View>

          <View style={styles.socialRow}>
            {(
              [
                { name: 'Facebook', icon: 'logo-facebook', color: '#1877F2' },
                { name: 'Google', icon: 'logo-google', color: '#DB4437' },
                { name: 'Apple', icon: 'logo-apple', color: '#242424' },
              ] as const
            ).map((provider) => (
              <Pressable
                key={provider.name}
                onPress={() => setSocialNotice(provider.name)}
                accessibilityRole="button"
                accessibilityLabel={`Continue with ${provider.name} (unavailable)`}
                style={({ pressed }) => [styles.socialBtn, pressed && { opacity: 0.75 }]}
              >
                <Ionicons name={provider.icon} size={22} color={provider.color} />
              </Pressable>
            ))}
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

      <AvailabilitySheet
        visible={Boolean(socialNotice)}
        title={`${socialNotice ?? 'Social'} Sign-In Unavailable`}
        message="Social OAuth is not implemented on the backend yet. Please continue with Email ID or Mobile Number OTP."
        onClose={() => setSocialNotice(null)}
      />

      <Modal visible={termsOpen} animationType="slide" onRequestClose={() => setTermsOpen(false)}>
        <SafeAreaView style={styles.safe}>
          <CustomHeader title="Terms & Conditions" elevated onBack={() => setTermsOpen(false)} />
          <LegalContent type="terms" />
        </SafeAreaView>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  flex: { flex: 1 },
  scroll: {
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.xl,
    paddingBottom: spacing.xxl,
    gap: spacing.lg,
  },
  emblemOuter: {
    width: 88,
    height: 88,
    borderRadius: 44,
    backgroundColor: colors.accentDark,
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
  },
  emblemInner: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headingWrap: { alignItems: 'center', gap: spacing.xs },
  title: {
    ...typography.screenTitle,
    color: colors.textPrimary,
    textAlign: 'center',
  },
  subtitle: {
    ...typography.meta,
    color: colors.textSecondary,
    textAlign: 'center',
    maxWidth: 280,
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
  dividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    marginTop: spacing.xs,
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: colors.borderStrong,
  },
  dividerLabel: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  socialRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: spacing.xl,
  },
  socialBtn: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadows.card,
  },
  switchLink: { alignItems: 'center', paddingVertical: spacing.xs },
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
