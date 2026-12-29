import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, SafeAreaView, StyleSheet, Text, View } from 'react-native';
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
        <View style={styles.container}>
          <CustomHeader title="Verify Code" onBack={() => router.replace('/(auth)/login')} />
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
    setError(null);
    try {
      const res = await resendOtp({ challengeId: pending.challengeId }).unwrap();
      dispatch(
        setPendingChallenge({
          ...pending,
          challengeId: res.challengeId,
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
        <View style={styles.container}>
          <CustomHeader title="Verify OTP" onBack={() => router.back()} />
          <View style={styles.body}>
            <Text style={styles.title}>Enter verification code</Text>
            <View style={styles.phoneRow}>
              <Text style={styles.subtitle}>
                {pending.deliveryMode === 'CONSOLE'
                  ? `Local dev OTP generated for ${pending.maskedPhone} (check backend terminal — no SMS sent).`
                  : `Verification code sent to ${pending.maskedPhone}`}
              </Text>
              <Pressable onPress={() => router.back()} hitSlop={8}>
                <Text style={styles.changeText}>Change</Text>
              </Pressable>
            </View>
            {error && <ErrorState message={error} />}
            <OTPInput value={otp} onChangeText={(v) => { setOtp(v); if (error) setError(null); }} />
            <CustomButton label="Verify & Continue" onPress={() => void handleVerify()} loading={verifying} />
            <CustomButton
              label={secondsLeft > 0 ? `Resend code in ${secondsLeft}s` : 'Resend OTP'}
              variant="secondary"
              disabled={secondsLeft > 0}
              loading={resending}
              onPress={() => void handleResend()}
            />
            <Text style={styles.helpText}>
              Didn’t receive a code? Confirm your mobile number, wait for the countdown, and tap Resend OTP.
            </Text>
          </View>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  flex: { flex: 1 },
  container: { flex: 1, paddingHorizontal: spacing.xl, gap: spacing.lg },
  body: { gap: spacing.lg, marginTop: spacing.xl },
  title: { ...typography.title, color: colors.textPrimary },
  phoneRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm },
  subtitle: { ...typography.body, color: colors.textSecondary, flexShrink: 1 },
  changeText: { ...typography.bodyMedium, color: colors.accentDark },
  helpText: { ...typography.caption, color: colors.textMuted, textAlign: 'center', lineHeight: 18 },
});
