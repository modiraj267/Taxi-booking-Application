import { useRouter } from 'expo-router';
import { parsePhoneNumberFromString } from 'libphonenumber-js';
import { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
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
import { useCompleteProfileMutation } from '../../services/api/userApi';
import { storageService } from '../../services/storageService';
import { useAppDispatch, useAppSelector } from '../../store';
import {
  setPendingChallenge,
  setPendingRegistration,
  setRegistrationError,
  updateUser,
  type PendingChallenge,
} from '../../store/slices/authSlice';
import { colors, radii, shadows, spacing, typography } from '../../theme';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function splitName(fullName?: string | null): { first: string; last: string } {
  const parts = (fullName ?? '').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return { first: '', last: '' };
  if (parts.length === 1) return { first: parts[0]!, last: '' };
  return { first: parts[0]!, last: parts.slice(1).join(' ') };
}

function formatVerifiedPhone(raw?: string | null, masked?: string | null): string {
  if (raw) {
    const parsed = parsePhoneNumberFromString(raw);
    return parsed ? parsed.formatInternational() : raw;
  }
  if (masked && masked !== '—') return masked;
  return '';
}

export function CompleteProfileScreen({ mode = 'COMPLETE' }: { mode?: 'REGISTER' | 'COMPLETE' }) {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const { status, user, verifiedPhone, pendingRegistration, registrationError } = useAppSelector(
    (s) => s.auth,
  );

  const isPreOtpRegister = mode === 'REGISTER' && status !== 'authenticated';

  const initialSplit = splitName(user?.fullName);
  const [firstName, setFirstName] = useState(
    pendingRegistration?.firstName ?? user?.firstName ?? initialSplit.first,
  );
  const [lastName, setLastName] = useState(
    pendingRegistration?.lastName ?? user?.lastName ?? initialSplit.last,
  );
  const [country, setCountry] = useState<CountryOption>(DEFAULT_COUNTRY);
  const [nationalNumber, setNationalNumber] = useState('');
  const prefilledPhone = formatVerifiedPhone(
    verifiedPhone ?? pendingRegistration?.phone,
    user?.maskedPhone,
  );
  const isPhoneLocked =
    !isPreOtpRegister && Boolean(verifiedPhone || (user?.maskedPhone && user.maskedPhone !== '—'));
  const [phoneInput, setPhoneInput] = useState(prefilledPhone);
  const [email, setEmail] = useState(pendingRegistration?.email ?? user?.email ?? '');
  const [promoCode, setPromoCode] = useState(pendingRegistration?.promoCode ?? user?.promoCode ?? '');
  const [error, setError] = useState<string | null>(registrationError);

  const [sendOtp, { isLoading: sendingOtp }] = useSendOtpMutation();
  const [completeProfile, { isLoading: savingProfile }] = useCompleteProfileMutation();

  const handleConfirm = async () => {
    if (sendingOtp || savingProfile) return;
    setError(null);
    dispatch(setRegistrationError(null));

    const trimmedFirst = firstName.trim();
    const trimmedLast = lastName.trim();
    const trimmedEmail = email.trim().toLowerCase();
    const trimmedPromo = promoCode.trim().toUpperCase();

    if (trimmedFirst.length < 1) {
      setError('Please enter your first name.');
      return;
    }
    if (trimmedLast.length < 1) {
      setError('Please enter your last name.');
      return;
    }
    const combinedName = `${trimmedFirst} ${trimmedLast}`.trim();
    if (combinedName.length < 2) {
      setError('Full name must be at least 2 characters.');
      return;
    }
    if (!EMAIL_PATTERN.test(trimmedEmail)) {
      setError('Please enter a valid email address.');
      return;
    }
    if (trimmedPromo && !/^[A-Za-z0-9_-]{2,32}$/.test(trimmedPromo)) {
      setError('Promo code must be 2 to 32 letters or numbers.');
      return;
    }

    if (isPreOtpRegister) {
      const check = validateAndFormatE164(nationalNumber, country);
      if (!check.valid) {
        setError(check.reason);
        return;
      }
      try {
        const res = await sendOtp({ phone: check.e164, intent: 'REGISTER' }).unwrap();
        const challenge: PendingChallenge = {
          challengeId: res.challengeId,
          channel: 'PHONE',
          target: check.e164,
          maskedTarget: res.maskedPhone,
          deliveryMode: res.deliveryMode,
          expiresAt: res.expiresAt,
          resendAvailableAt: res.resendAvailableAt,
          intent: 'REGISTER',
        };
        await storageService.savePendingChallenge(challenge);
        dispatch(setPendingChallenge(challenge));
        dispatch(
          setPendingRegistration({
            fullName: combinedName,
            firstName: trimmedFirst,
            lastName: trimmedLast,
            phone: check.e164,
            email: trimmedEmail,
            ...(trimmedPromo ? { promoCode: trimmedPromo } : {}),
          }),
        );
        router.navigate('/(auth)/otp');
      } catch (e) {
        const msg =
          (e as { data?: { message?: string } })?.data?.message ??
          'Unable to send verification code. Please check your connection and retry.';
        setError(msg);
      }
      return;
    }

    if (!isPhoneLocked && phoneInput.trim().length < 6) {
      setError('Please enter a valid mobile number including country code.');
      return;
    }

    try {
      const updated = await completeProfile({
        fullName: combinedName,
        firstName: trimmedFirst,
        lastName: trimmedLast,
        email: trimmedEmail,
        ...(!isPhoneLocked && phoneInput.trim() ? { phone: phoneInput.trim() } : {}),
        ...(trimmedPromo ? { promoCode: trimmedPromo } : {}),
      }).unwrap();
      dispatch(setPendingRegistration(null));
      dispatch(updateUser(updated));
      router.replace('/(customer)/home');
    } catch (e) {
      const msg = (e as { data?: { message?: string } })?.data?.message ?? 'Could not complete registration.';
      setError(msg);
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.flex}>
        <CustomHeader onBack={isPreOtpRegister && router.canGoBack() ? () => router.back() : undefined} />
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <View style={styles.headingWrap}>
            <Text style={styles.title}>Registration</Text>
            <Text style={styles.subtitle}>Enter Your personal information</Text>
          </View>

          {error && <ErrorState message={error} />}

          <View style={styles.form}>
            <TextInput
              style={styles.input}
              placeholder="First Name"
              placeholderTextColor={colors.textMuted}
              autoCapitalize="words"
              value={firstName}
              onChangeText={(txt) => {
                setFirstName(txt);
                if (error) setError(null);
              }}
            />
            <TextInput
              style={styles.input}
              placeholder="Last Name"
              placeholderTextColor={colors.textMuted}
              autoCapitalize="words"
              value={lastName}
              onChangeText={(txt) => {
                setLastName(txt);
                if (error) setError(null);
              }}
            />
            {isPreOtpRegister ? (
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
            ) : (
              <TextInput
                style={[styles.input, isPhoneLocked && styles.inputReadOnly]}
                placeholder="Phone number"
                placeholderTextColor={colors.textMuted}
                keyboardType="phone-pad"
                editable={!isPhoneLocked}
                value={phoneInput}
                onChangeText={(txt) => {
                  setPhoneInput(txt);
                  if (error) setError(null);
                }}
              />
            )}
            <TextInput
              style={styles.input}
              placeholder="Email"
              placeholderTextColor={colors.textMuted}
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

            <View style={styles.promoWrap}>
              <Text style={styles.promoLabel}>Do you have a promocode ?</Text>
              <TextInput
                style={styles.input}
                placeholder="Enter promo code (Optional)"
                placeholderTextColor={colors.textMuted}
                autoCapitalize="characters"
                autoCorrect={false}
                value={promoCode}
                onChangeText={(txt) => {
                  setPromoCode(txt);
                  if (error) setError(null);
                }}
              />
            </View>
          </View>

          <View style={styles.btnWrap}>
            <CustomButton
              label="Confirm"
              onPress={() => void handleConfirm()}
              loading={sendingOtp || savingProfile}
            />
          </View>

          {isPreOtpRegister ? (
            <Pressable onPress={() => router.replace('/(auth)/login')} style={styles.switchLink}>
              <Text style={styles.switchText}>
                Already registered? <Text style={styles.switchAccent}>Sign In</Text>
              </Text>
            </Pressable>
          ) : null}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  flex: { flex: 1 },
  scroll: {
    flexGrow: 1,
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.lg,
    paddingBottom: spacing.xxl,
    gap: spacing.xl,
  },
  headingWrap: {
    alignItems: 'center',
    gap: spacing.xs,
    marginTop: spacing.xs,
  },
  title: {
    ...typography.title,
    fontSize: 22,
    fontWeight: '700',
    color: colors.textPrimary,
    textAlign: 'center',
  },
  subtitle: {
    ...typography.meta,
    color: colors.textSecondary,
    textAlign: 'center',
  },
  form: {
    gap: spacing.md,
  },
  input: {
    minHeight: 50,
    borderRadius: radii.sm,
    borderWidth: 1,
    borderColor: '#EAEAEA',
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    color: colors.textPrimary,
    ...typography.body,
    fontSize: 15,
    ...shadows.card,
  },
  inputReadOnly: {
    backgroundColor: colors.surfaceSunken,
    color: colors.textSecondary,
  },
  promoWrap: {
    gap: spacing.sm,
    marginTop: spacing.xs,
  },
  promoLabel: {
    ...typography.caption,
    fontSize: 13,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  btnWrap: {
    marginTop: spacing.xs,
  },
  switchLink: {
    alignItems: 'center',
    paddingVertical: spacing.sm,
    marginTop: 'auto',
  },
  switchText: { ...typography.meta, color: colors.textSecondary },
  switchAccent: { color: colors.accentDark, fontWeight: '600' },
});
