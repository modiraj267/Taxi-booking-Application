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
import Animated, { FadeInDown, useReducedMotion } from 'react-native-reanimated';
import { AvailabilitySheet } from '../../components/AvailabilitySheet';
import { CustomButton } from '../../components/CustomButton';
import { CustomHeader } from '../../components/CustomHeader';
import { ErrorState } from '../../components/ErrorState';
import { HeroBadge } from '../../components/HeroBadge';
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
  setPendingRegistration,
  setPendingChallenge,
  type PendingChallenge,
} from '../../store/slices/authSlice';
import { colors, shadows, spacing, typography } from '../../theme';

export function LoginScreen({ intent = 'LOGIN' }: { intent?: 'LOGIN' | 'REGISTER' }) {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const restrictionMessage = useAppSelector((s) => s.auth.restrictionMessage);
  const [country, setCountry] = useState<CountryOption>(DEFAULT_COUNTRY);
  const [nationalNumber, setNationalNumber] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [socialNotice, setSocialNotice] = useState<string | null>(null);
  const [termsOpen, setTermsOpen] = useState(false);
  const [sendOtp, { isLoading }] = useSendOtpMutation();

  const isRegister = intent === 'REGISTER';
  const reducedMotion = useReducedMotion();

  const handleContinue = async () => {
    if (isLoading) return;
    setError(null);
    dispatch(clearRestrictionMessage());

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
      dispatch(setPendingRegistration(null));
      dispatch(setPendingChallenge(challenge));
      router.navigate('/(auth)/otp');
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
          <Animated.View
            entering={reducedMotion ? undefined : FadeInDown.duration(280)}
            style={styles.badgeWrap}
          >
            <HeroBadge icon="phone-portrait-outline" accentIcon="hand-left-outline" />
          </Animated.View>

          <Animated.View
            entering={reducedMotion ? undefined : FadeInDown.delay(60).duration(280)}
            style={styles.headingWrap}
          >
            <Text style={styles.title}>Enter Your Mobile Number</Text>
            <Text style={styles.subtitle}>
              {isRegister
                ? 'Fill your information below or register with your social account.'
                : 'Fill your information below or sign in with your social account.'}
            </Text>
          </Animated.View>

          {(error || restrictionMessage) && <ErrorState message={error ?? restrictionMessage ?? ''} />}

          <Animated.View
            entering={reducedMotion ? undefined : FadeInDown.delay(110).duration(280)}
            style={styles.fieldWrap}
          >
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
              By signing up, you agree to our{' '}
              <Text style={styles.termsLink} onPress={() => setTermsOpen(true)}>
                Terms of use
              </Text>
            </Text>
          </Animated.View>

          <View style={styles.dividerRow}>
            <View style={styles.dividerLine} />
            <Text style={styles.dividerLabel}>{isRegister ? 'Or sign up with' : 'Or sign in with'}</Text>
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
              {isRegister ? 'Already registered? ' : 'New captain? '}
              <Text style={styles.switchAccent}>{isRegister ? 'Sign In' : 'Register'}</Text>
            </Text>
          </Pressable>
        </ScrollView>

        <View style={styles.footer}>
          <CustomButton label="Continue" onPress={() => void handleContinue()} loading={isLoading} />
        </View>
      </KeyboardAvoidingView>

      <AvailabilitySheet
        visible={Boolean(socialNotice)}
        title={`${socialNotice ?? 'Social'} Sign-In Unavailable`}
        message="Social OAuth is not implemented on the backend yet. Please continue with Mobile Number OTP."
        onClose={() => setSocialNotice(null)}
      />

      <Modal visible={termsOpen} animationType="slide" onRequestClose={() => setTermsOpen(false)}>
        <SafeAreaView style={styles.safe}>
          <CustomHeader title="Terms & Conditions" elevated onBack={() => setTermsOpen(false)} />
          <LegalContent />
        </SafeAreaView>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  flex: { flex: 1 },
  scroll: {
    flexGrow: 1,
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.xxl,
    paddingBottom: spacing.xl,
    gap: spacing.xl,
  },
  badgeWrap: {
    alignItems: 'center',
    marginTop: spacing.xs,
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
    ...typography.meta,
    fontSize: 12,
    color: colors.textSecondary,
    textAlign: 'center',
    lineHeight: 18,
    maxWidth: 290,
  },
  fieldWrap: { gap: spacing.sm },
  terms: { fontSize: 11, lineHeight: 16, color: colors.textSecondary },
  termsLink: { color: colors.accentDark, fontWeight: '600' },
  dividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    marginTop: spacing.sm,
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
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadows.card,
  },
  switchLink: {
    alignItems: 'center',
    paddingVertical: spacing.sm,
    marginTop: 'auto',
  },
  switchText: { ...typography.meta, color: colors.textSecondary },
  switchAccent: { color: colors.accentDark, fontWeight: '600' },
  footer: {
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.md,
    paddingBottom: spacing.lg,
    backgroundColor: colors.surfaceSunken,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
});
