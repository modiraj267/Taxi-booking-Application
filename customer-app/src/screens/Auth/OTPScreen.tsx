import { Ionicons } from '@expo/vector-icons';
import { Redirect, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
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
import { OTPInput } from '../../components/OTPInput';
import { useResendOtpMutation, useVerifyOtpMutation } from '../../services/api/authApi';
import { storageService } from '../../services/storageService';
import { useAppDispatch, useAppSelector } from '../../store';
import { setAuthenticated, setPendingChallenge, type PendingChallenge } from '../../store/slices/authSlice';
import { colors, spacing, typography } from '../../theme';

export function OTPScreen() {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const { pendingChallenge: pending, status, user, restrictionMessage } = useAppSelector((s) => s.auth);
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

  if (status === 'authenticated' && user) {
    const target = user.isProfileComplete ? '/(customer)/home' : '/(auth)/complete-profile';
    console.log('[customer-app][Step 2] Authenticated -> redirecting to', target);
    return <Redirect href={target} />;
  }

  if (!pending && restrictionMessage) {
    console.log('[customer-app][Step 2] Account restricted -> redirecting to /(auth)/login:', restrictionMessage);
    return <Redirect href="/(auth)/login" />;
  }

  if (!pending) {
    console.log('[customer-app][Step 2] No pending challenge found -> showing session expired screen');
    return (
      <SafeAreaView style={styles.safe}>
        <CustomHeader
          elevated
          title="Enter OTP"
          onBack={() => {
            void storageService.clearPendingChallenge();
            router.replace('/(auth)/login');
          }}
        />
        <View style={styles.emptyWrap}>
          <ErrorState message="Your verification session has expired. Please enter your email or mobile number again." />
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

  const handleVerify = async () => {
    setError(null);
    if (otp.length !== 6) {
      setError('Enter all 6 digits of your verification code.');
      return;
    }
    try {
      console.log('[customer-app][Step 2] Verifying OTP:', {
        challengeId: pending.challengeId,
        channel: pending.channel,
      });
      const res = await verifyOtp({ challengeId: pending.challengeId, otp }).unwrap();
      console.log('[customer-app][Step 2] verifyOtp success:', {
        userId: res.user.id,
        email: res.user.email,
        maskedPhone: res.user.maskedPhone,
        isProfileComplete: res.user.isProfileComplete,
      });
      await storageService.saveTokens(res.accessToken, res.refreshToken);
      await storageService.clearPendingChallenge();
      dispatch(setAuthenticated({ user: res.user, accessToken: res.accessToken }));
      const nextRoute = res.user.isProfileComplete ? '/(customer)/home' : '/(auth)/complete-profile';
      console.log('[customer-app][Step 2] Navigating ->', nextRoute);
      router.replace(nextRoute);
    } catch (e) {
      const msg =
        (e as { data?: { message?: string } })?.data?.message ??
        'Verification failed. Check the code and try again.';
      console.log('[customer-app][Step 2] verifyOtp failed:', msg);
      setError(msg);
    }
  };

  const handleResend = async () => {
    if (secondsLeft > 0 || resending) return;
    setError(null);
    try {
      console.log('[customer-app][Step 2] Resending OTP:', {
        challengeId: pending.challengeId,
        channel: pending.channel,
      });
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
      console.log('[customer-app][Step 2] Resend OTP success:', { challengeId: res.challengeId });
    } catch (e) {
      const msg = (e as { data?: { message?: string } })?.data?.message ?? 'Unable to resend code right now.';
      console.log('[customer-app][Step 2] Resend OTP failed:', msg);
      setError(msg);
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.flex}>
        <CustomHeader elevated onBack={() => router.back()} />
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <View style={styles.emblemOuter}>
            <View style={styles.emblemInner}>
              <Ionicons name="chatbox-ellipses-outline" size={30} color={colors.accentDark} />
            </View>
          </View>

          <View style={styles.headingWrap}>
            <Text style={styles.title}>Enter OTP</Text>
            <Text style={styles.subtitle}>
              {pending.deliveryMode === 'CONSOLE'
                ? 'OTP printed in backend terminal console.log.'
                : pending.channel === 'PHONE'
                  ? 'Enter OTP received on your mobile number'
                  : 'Enter the 6-digit OTP sent to your email'}
            </Text>
            <View style={styles.phoneRow}>
              <Text style={styles.phoneText}>{pending.maskedTarget}</Text>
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
        </ScrollView>

        <View style={styles.footer}>
          <CustomButton label="Continue" onPress={() => void handleVerify()} loading={verifying} />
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
  title: { ...typography.title, fontSize: 20, fontWeight: '700', color: colors.textPrimary },
  subtitle: { ...typography.caption, fontSize: 12, color: colors.textSecondary, textAlign: 'center' },
  phoneRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.md,
    marginTop: 4,
  },
  phoneText: { fontSize: 14, fontWeight: '600', color: colors.textPrimary },
  editText: { fontSize: 14, fontWeight: '600', color: colors.accentDark },
  resendWrap: { alignItems: 'center' },
  resendText: { fontSize: 12, fontWeight: '600', color: colors.accentDark },
  resendMuted: { color: colors.textMuted },
  footer: {
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.md,
    backgroundColor: colors.surfaceSunken,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
});
