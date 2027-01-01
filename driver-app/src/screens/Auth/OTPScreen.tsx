import { useAndroidBack } from '../../navigation/useAndroidBack';
import { Redirect, useRouter } from 'expo-router';
import { parsePhoneNumberFromString } from 'libphonenumber-js';
import { useEffect, useRef, useState } from 'react';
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
import Animated, { FadeInDown, useReducedMotion } from 'react-native-reanimated';
import { CustomButton } from '../../components/CustomButton';
import { CustomHeader } from '../../components/CustomHeader';
import { HeroBadge } from '../../components/HeroBadge';
import { Loader } from '../../components/Loader';
import { ErrorState } from '../../components/ErrorState';
import { OTPInput } from '../../components/OTPInput';
import { useResendOtpMutation, useVerifyOtpMutation } from '../../services/api/authApi';
import { useCompleteProfileMutation } from '../../services/api/userApi';
import { storageService } from '../../services/storageService';
import { useAppDispatch, useAppSelector } from '../../store';
import {
  setAuthenticated,
  setPendingChallenge,
  setPendingRegistration,
  setRegistrationError,
  updateUser,
  type PendingChallenge,
} from '../../store/slices/authSlice';
import { colors, spacing, typography } from '../../theme';

function formatDisplayTarget(target: string, fallback: string): string {
  const parsed = parsePhoneNumberFromString(target);
  return parsed ? parsed.formatInternational() : fallback;
}

export function OTPScreen() {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const {
    pendingChallenge: pending,
    pendingRegistration,
    status,
    user,
    restrictionMessage,
  } = useAppSelector((s) => s.auth);
  const [otp, setOtp] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [secondsLeft, setSecondsLeft] = useState(60);
  const [submitting, setSubmitting] = useState(false);
  const reducedMotion = useReducedMotion();

  const [verifyOtp, { isLoading: verifying }] = useVerifyOtpMutation();
  const [resendOtp, { isLoading: resending }] = useResendOtpMutation();
  const [completeProfile, { isLoading: savingProfile }] = useCompleteProfileMutation();

  const busy = useRef(false);
  useEffect(() => {
    if (!pending) return;
    let timer: ReturnType<typeof setTimeout>;
    const update = () => {
      const remaining = Date.parse(pending.resendAvailableAt) - Date.now();
      setSecondsLeft(remaining > 0 ? Math.ceil(remaining / 1000) : 0);
      if (remaining > 0) timer = setTimeout(update, Math.min(1000, remaining));
    };
    update();
    return () => clearTimeout(timer);
  }, [pending]);

  const editNumber = () => {
    if (busy.current) return;
    void storageService.clearPendingChallenge();
    dispatch(setPendingChallenge(null));
    dispatch(setPendingRegistration(null));
    if (router.canGoBack()) router.back();
    else router.replace('/(auth)/login');
  };

  useAndroidBack(() => {
    if (!pending && !busy.current) return false;
    editNumber();
    return true;
  });

  if (submitting && status === 'authenticated') return <Loader message="Finishing sign-in..." />;

  if (status === 'authenticated' && user && !submitting && !pendingRegistration) {
    const target = user.isProfileComplete ? '/(driver)/home' : '/(auth)/complete-profile';
    return <Redirect href={target} />;
  }

  if (!pending && restrictionMessage) {
    return <Redirect href="/(auth)/login" />;
  }

  if (!pending) {
    return (
      <SafeAreaView style={styles.safe}>
        <CustomHeader
          title="Enter OTP"
          onBack={() => {
            void storageService.clearPendingChallenge();
            router.replace('/(auth)/login');
          }}
        />
        <View style={styles.emptyWrap}>
          <ErrorState message="Your verification session has expired. Please enter your mobile number again." />
          <CustomButton
            label="Back to Login"
            onPress={() => {
              void storageService.clearPendingChallenge();
              router.replace('/(auth)/login');
            }}
          />
        </View>
      </SafeAreaView>
    );
  }

  const displayPhone = formatDisplayTarget(pending.target, pending.maskedTarget);

  const handleVerify = async () => {
    if (busy.current) return;
    setError(null);
    if (otp.length !== 6) {
      setError('Enter all 6 digits of your verification code.');
      return;
    }
    busy.current = true;
    setSubmitting(true);
    try {
      const res = await verifyOtp({ challengeId: pending.challengeId, otp }).unwrap();
      await storageService.saveTokens(res.accessToken, res.refreshToken);
      await storageService.clearPendingChallenge();
      dispatch(setAuthenticated({ user: res.user, accessToken: res.accessToken }));

      if (pendingRegistration && !res.user.isProfileComplete) {
        try {
          const updated = await completeProfile({
            fullName: pendingRegistration.fullName,
            firstName: pendingRegistration.firstName,
            lastName: pendingRegistration.lastName,
            email: pendingRegistration.email,
            ...(pendingRegistration.promoCode ? { promoCode: pendingRegistration.promoCode } : {}),
          }).unwrap();
          dispatch(updateUser(updated));
          dispatch(setPendingRegistration(null));
          dispatch(setRegistrationError(null));
          router.replace('/(driver)/home');
        } catch (regErr) {
          const regMsg =
            (regErr as { data?: { message?: string } })?.data?.message ??
            'Could not complete registration. Please check your details.';
          dispatch(setRegistrationError(regMsg));
          router.replace('/(auth)/complete-profile');
        }
        return;
      }

      dispatch(setPendingRegistration(null));
      router.replace(res.user.isProfileComplete ? '/(driver)/home' : '/(auth)/complete-profile');
    } catch (e) {
      const msg =
        (e as { data?: { message?: string } })?.data?.message ??
        'Verification failed. Check the code and try again.';
      setError(msg);
      busy.current = false;
      setSubmitting(false);
    }
  };

  const handleResend = async () => {
    if (secondsLeft > 0 || busy.current) return;
    busy.current = true;
    setError(null);
    try {
      const res = await resendOtp({ challengeId: pending.challengeId }).unwrap();
      const updatedChallenge: PendingChallenge = {
        ...pending,
        challengeId: res.challengeId,
        deliveryMode: res.deliveryMode,
        expiresAt: res.expiresAt,
        resendAvailableAt: res.resendAvailableAt,
      };
      await storageService.savePendingChallenge(updatedChallenge);
      dispatch(setPendingChallenge(updatedChallenge));
      setOtp('');
    } catch (e) {
      const msg = (e as { data?: { message?: string } })?.data?.message ?? 'Unable to resend code right now.';
      setError(msg);
    } finally {
      busy.current = false;
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.flex}>
        <CustomHeader elevated onBack={editNumber} />
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <Animated.View
            entering={reducedMotion ? undefined : FadeInDown.duration(280)}
            style={styles.badgeWrap}
          >
            <HeroBadge icon="phone-portrait-outline" accentIcon="shield-checkmark" />
          </Animated.View>

          <Animated.View
            entering={reducedMotion ? undefined : FadeInDown.delay(60).duration(280)}
            style={styles.headingWrap}
          >
            <Text style={styles.title}>Enter OTP</Text>
            <Text style={styles.subtitle}>Enter OTP Received On Your Mobile Number</Text>
            <View style={styles.phoneRow}>
              <Text style={styles.phoneText}>{displayPhone}</Text>
              <Pressable onPress={editNumber} hitSlop={8}>
                <Text style={styles.editText}>Edit</Text>
              </Pressable>
            </View>
          </Animated.View>

          {error && <ErrorState message={error} />}

          <Animated.View entering={reducedMotion ? undefined : FadeInDown.delay(110).duration(280)}>
            <OTPInput
              value={otp}
              error={error}
              onChangeText={(v) => {
                setOtp(v);
                if (error) setError(null);
              }}
            />
          </Animated.View>

          <View style={styles.resendWrap}>
            <Pressable onPress={() => void handleResend()} disabled={secondsLeft > 0 || resending || submitting} hitSlop={8}>
              <Text style={[styles.resendText, secondsLeft > 0 && styles.resendMuted]}>
                {resending
                  ? 'Sending new code...'
                  : secondsLeft > 0
                    ? `Resend OTP in ${secondsLeft}s`
                    : 'Resend OTP'}
              </Text>
            </Pressable>
            {pending.deliveryMode === 'CONSOLE' ? (
              <Text style={styles.devHint}>Dev mode: check backend terminal for your 6-digit OTP.</Text>
            ) : null}
          </View>
        </ScrollView>

        <View style={styles.footer}>
          <CustomButton
            label="Continue"
            onPress={() => void handleVerify()}
            disabled={resending || otp.length !== 6}
            loading={verifying || savingProfile || submitting}
          />
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  flex: { flex: 1 },
  emptyWrap: {
    flex: 1,
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.xxl,
    gap: spacing.lg,
  },
  scroll: {
    flexGrow: 1,
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.xxl,
    paddingBottom: spacing.xl,
    gap: spacing.xl,
  },
  badgeWrap: { alignItems: 'center', marginTop: spacing.xs },
  headingWrap: { alignItems: 'center', gap: spacing.xs },
  title: { ...typography.title, fontSize: 20, fontWeight: '600', color: colors.textPrimary },
  subtitle: { ...typography.caption, fontSize: 12, color: colors.textSecondary, textAlign: 'center' },
  phoneRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.md,
    marginTop: 6,
  },
  phoneText: { fontSize: 15, fontWeight: '600', color: colors.textPrimary },
  editText: { fontSize: 14, fontWeight: '600', color: colors.accentDark },
  resendWrap: { alignItems: 'center', gap: spacing.xs },
  resendText: { fontSize: 13, fontWeight: '600', color: colors.accentDark },
  resendMuted: { color: colors.textMuted },
  devHint: { fontSize: 11, color: colors.textMuted, textAlign: 'center' },
  footer: {
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.md,
    paddingBottom: spacing.lg,
    backgroundColor: colors.surfaceSunken,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
});
