import { useRouter } from 'expo-router';
import { parsePhoneNumberFromString } from 'libphonenumber-js';
import { useEffect, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import Animated, {
  FadeInDown,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { CustomButton } from '../../components/CustomButton';
import { CustomHeader } from '../../components/CustomHeader';
import { ErrorState } from '../../components/ErrorState';
import { HeroBadge } from '../../components/HeroBadge';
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
import { colors, radii, spacing, typography } from '../../theme';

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

function OutlinedField({
  label,
  value,
  placeholder,
  editable = true,
  keyboardType,
  autoCapitalize,
  autoComplete,
  autoCorrect,
  textContentType,
  onChangeText,
}: {
  label: string;
  value: string;
  placeholder: string;
  editable?: boolean;
  keyboardType?: React.ComponentProps<typeof TextInput>['keyboardType'];
  autoCapitalize?: React.ComponentProps<typeof TextInput>['autoCapitalize'];
  autoComplete?: React.ComponentProps<typeof TextInput>['autoComplete'];
  autoCorrect?: boolean;
  textContentType?: React.ComponentProps<typeof TextInput>['textContentType'];
  onChangeText: (txt: string) => void;
}) {
  const [focused, setFocused] = useState(false);
  const reducedMotion = useReducedMotion();
  const floated = useSharedValue(focused || value.length > 0 ? 1 : 0);

  const showLabel = focused || value.length > 0;
  useEffect(() => {
    floated.value = reducedMotion ? (showLabel ? 1 : 0) : withTiming(showLabel ? 1 : 0, { duration: 150 });
  }, [floated, reducedMotion, showLabel]);

  const labelStyle = useAnimatedStyle(() => ({
    opacity: floated.value,
    transform: [{ translateY: (1 - floated.value) * 6 }],
  }));

  return (
    <View style={styles.floatingWrap}>
      <Animated.View pointerEvents="none" style={[styles.floatingLabelWrap, labelStyle]}>
        <Text style={[styles.floatingLabel, focused && styles.floatingLabelFocused]}>{label}</Text>
      </Animated.View>
      <TextInput
        style={[
          styles.input,
          focused && styles.inputFocused,
          !editable && styles.inputReadOnly,
        ]}
        placeholder={showLabel ? '' : placeholder}
        placeholderTextColor={colors.textSecondary}
        editable={editable}
        keyboardType={keyboardType}
        autoCapitalize={autoCapitalize}
        autoComplete={autoComplete}
        autoCorrect={autoCorrect}
        textContentType={textContentType}
        value={value}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        onChangeText={onChangeText}
      />
    </View>
  );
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
  const reducedMotion = useReducedMotion();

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
      router.replace('/(driver)/home');
    } catch (e) {
      const msg = (e as { data?: { message?: string } })?.data?.message ?? 'Could not complete registration.';
      setError(msg);
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.flex}>
        <CustomHeader
          title="Personal Info"
          align="left"
          elevated
          onBack={isPreOtpRegister && router.canGoBack() ? () => router.back() : undefined}
        />
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <Animated.View
            entering={reducedMotion ? undefined : FadeInDown.duration(280)}
            style={styles.badgeWrap}
          >
            <HeroBadge icon="document-text-outline" accentIcon="person" />
          </Animated.View>

          <Animated.View
            entering={reducedMotion ? undefined : FadeInDown.delay(50).duration(280)}
            style={styles.headingWrap}
          >
            <Text style={styles.subtitle}>Enter your personal information</Text>
          </Animated.View>

          {error && <ErrorState message={error} />}

          <Animated.View
            entering={reducedMotion ? undefined : FadeInDown.delay(90).duration(280)}
            style={styles.form}
          >
            <OutlinedField
              label="First Name"
              placeholder="First Name"
              autoCapitalize="words"
              value={firstName}
              onChangeText={(txt) => {
                setFirstName(txt);
                if (error) setError(null);
              }}
            />
            <OutlinedField
              label="Last Name"
              placeholder="Last Name"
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
              <OutlinedField
                label="Phone Number"
                placeholder="Phone Number"
                keyboardType="phone-pad"
                editable={!isPhoneLocked}
                value={phoneInput}
                onChangeText={(txt) => {
                  setPhoneInput(txt);
                  if (error) setError(null);
                }}
              />
            )}
            <OutlinedField
              label="Email"
              placeholder="Email"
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
              <OutlinedField
                label="Promo Code"
                placeholder="Enter promo code (Optional)"
                autoCapitalize="characters"
                autoCorrect={false}
                value={promoCode}
                onChangeText={(txt) => {
                  setPromoCode(txt);
                  if (error) setError(null);
                }}
              />
            </View>
          </Animated.View>

          {isPreOtpRegister ? (
            <Pressable onPress={() => router.replace('/(auth)/login')} style={styles.switchLink}>
              <Text style={styles.switchText}>
                Already registered? <Text style={styles.switchAccent}>Sign In</Text>
              </Text>
            </Pressable>
          ) : null}
        </ScrollView>

        <View style={styles.footer}>
          <CustomButton
            label="Confirm"
            onPress={() => void handleConfirm()}
            loading={sendingOtp || savingProfile}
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
    flexGrow: 1,
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.xl,
    paddingBottom: spacing.xl,
    gap: spacing.lg,
  },
  badgeWrap: {
    alignItems: 'center',
  },
  headingWrap: {
    alignItems: 'center',
    gap: spacing.xs,
  },
  subtitle: {
    ...typography.meta,
    fontSize: 12,
    color: colors.textSecondary,
    textAlign: 'center',
  },
  form: {
    gap: spacing.md,
  },
  floatingWrap: {
    position: 'relative',
    paddingTop: 6,
  },
  floatingLabelWrap: {
    position: 'absolute',
    top: -1,
    left: 10,
    zIndex: 2,
    backgroundColor: colors.surface,
    paddingHorizontal: 4,
  },
  floatingLabel: {
    fontSize: 11,
    fontWeight: '500',
    color: colors.textSecondary,
  },
  floatingLabelFocused: {
    color: colors.accentDark,
  },
  input: {
    minHeight: 46,
    borderRadius: radii.input,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    color: colors.textPrimary,
    ...typography.body,
    fontSize: 14,
  },
  inputFocused: {
    borderColor: colors.accentDark,
  },
  inputReadOnly: {
    backgroundColor: colors.surfaceSunken,
    color: colors.textSecondary,
  },
  promoWrap: {
    gap: spacing.xs,
    marginTop: spacing.xs,
  },
  promoLabel: {
    ...typography.caption,
    fontSize: 12,
    fontWeight: '600',
    color: colors.textPrimary,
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
