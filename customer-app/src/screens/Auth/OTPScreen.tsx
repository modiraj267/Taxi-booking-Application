import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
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
import { OTPInput } from '../../components/OTPInput';
import { useResendOtpMutation, useVerifyOtpMutation } from '../../services/api/authApi';
import { storageService } from '../../services/storageService';
import { useAppDispatch, useAppSelector } from '../../store';
import { setAuthenticated, setPendingChallenge } from '../../store/slices/authSlice';
import { colors, spacing, typography } from '../../theme';

export function OTPScreen() {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const pending = useAppSelector((s) => s.auth.pendingChallenge);
  const [otp, setOtp] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [secondsLeft, setSecondsLeft] = useState(60);

  const [verifyOtp, { isLoading: verifying }] = useVerifyOtpMutation();
  const [resendOtp, { isLoading: resending }] = useResendOtpMutation();

  useEffect(() => {
    if (!pending) return;
    const update = () => {
      setSecondsLeft(Math.max(0, Math.ceil((Date.parse(pending.resendAvailableAt) - Date.now()) / 1000)));
    };
    update();
    const t = setInterval(update, 1000);
    return () => clearInterval(t);
  }, [pending]);

  if (!pending) {
    return (
      <SafeAreaView style={styles.safe}>
        <CustomHeader title="Enter OTP" onBack={() => router.replace('/(auth)/login')} />
        <View style={styles.emptyWrap}>
          <ErrorState message="Your verification session has expired. Please enter your mobile number again." />
          <CustomButton label="Enter Mobile Number" onPress={() => router.replace('/(auth)/login')} />
        </View>
      </SafeAreaView>
    );
  }

  const handleVerify = async () => {
    setError(null);
    if (otp.length !== 6) {
      setError('Enter all 6 digits of your verification code.');
      return;
    }
    try {
      const res = await verifyOtp({ challengeId: pending.challengeId, otp }).unwrap();
      await storageService.saveTokens(res.accessToken, res.refreshToken);
      dispatch(setAuthenticated({ user: res.user, accessToken: res.accessToken }));
      router.replace(res.user.isProfileComplete ? '/(customer)/home' : '/(auth)/complete-profile');
    } catch (e) {
      setError(
        (e as { data?: { message?: string } })?.data?.message ??
          'Verification failed. Check the code and try again.',
      );
    }
  };

  const handleResend = async () => {
    if (secondsLeft > 0 || resending) return;
    setError(null);
    try {
      const res = await resendOtp({ challengeId: pending.challengeId }).unwrap();
      dispatch(
        setPendingChallenge({
          ...pending,
          challengeId: res.challengeId,
          deliveryMode: res.deliveryMode,
          resendAvailableAt: res.resendAvailableAt,
        }),
      );
      setOtp('');
    } catch (e) {
      setError((e as { data?: { message?: string } })?.data?.message ?? 'Unable to resend code right now.');
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.flex}>
        <CustomHeader onBack={() => router.back()} />
        <View style={styles.container}>
          <View style={styles.headingWrap}>
            <Text style={styles.title}>Enter OTP</Text>
            <Text style={styles.subtitle}>
              {pending.deliveryMode === 'CONSOLE'
                ? 'Local dev OTP printed in backend terminal (no SMS sent).'
                : 'Enter OTP received on your mobile number'}
            </Text>
            <View style={styles.phoneRow}>
              <Text style={styles.phoneText}>{pending.maskedPhone}</Text>
              <Pressable onPress={() => router.back()} hitSlop={8}>
                <Text style={styles.editText}>Edit</Text>
              </Pressable>
            </View>
          </View>

          {error && <ErrorState message={error} />}

          <OTPInput
            value={otp}
            onChangeText={(v) => {
              setOtp(v);
              if (error) setError(null);
            }}
          />

          <View style={styles.resendWrap}>
            <Pressable onPress={() => void handleResend()} disabled={secondsLeft > 0 || resending} hitSlop={8}>
              <Text style={[styles.resendText, secondsLeft > 0 && styles.resendMuted]}>
                {resending
                  ? 'Sending new code...'
                  : secondsLeft > 0
                    ? `Resend OTP in ${secondsLeft}s`
                    : 'Resend OTP'}
              </Text>
            </Pressable>
          </View>

          <CustomButton label="Verify & Continue" onPress={() => void handleVerify()} loading={verifying} />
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
  container: {
    flex: 1,
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.xl,
    gap: spacing.xxl,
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
  },
  subtitle: {
    ...typography.caption,
    fontSize: 12,
    color: colors.textSecondary,
    textAlign: 'center',
  },
  phoneRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.md,
    marginTop: 2,
  },
  phoneText: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  editText: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.accentDark,
  },
  resendWrap: {
    alignItems: 'center',
  },
  resendText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.accentDark,
  },
  resendMuted: {
    color: colors.textMuted,
  },
});
