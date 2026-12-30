import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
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
import { useCompleteProfileMutation } from '../../services/api/userApi';
import { useAppDispatch, useAppSelector } from '../../store';
import { updateUser } from '../../store/slices/authSlice';
import { colors, spacing, typography } from '../../theme';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function CompleteProfileScreen() {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const user = useAppSelector((s) => s.auth.user);
  const loginChannel = useAppSelector((s) => s.auth.loginChannel);

  const [step, setStep] = useState<3 | 4>(3);
  const [fullName, setFullName] = useState(user?.fullName ?? '');
  const [email, setEmail] = useState(user?.email ?? '');
  const [country, setCountry] = useState<CountryOption>(DEFAULT_COUNTRY);
  const [nationalNumber, setNationalNumber] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [completeProfile, { isLoading }] = useCompleteProfileMutation();

  // If Step 1 was PHONE (or user has a phone and no email yet), Step 4 automatically shows Email ID (without OTP).
  // Otherwise Step 1 was EMAIL, so Step 4 automatically shows Mobile Number.
  const hasPhone = Boolean(user?.maskedPhone && user.maskedPhone !== '—');
  const needsEmail = loginChannel === 'PHONE' || (!loginChannel && hasPhone && !user?.email);

  const handleNextFromName = () => {
    setError(null);
    if (fullName.trim().length < 2) {
      setError('Please enter your user name (minimum 2 characters).');
      return;
    }
    console.log('[customer-app][Step 3] Name entered -> moving to Step 4', {
      fullName: fullName.trim(),
      loginChannel,
      step4Field: needsEmail ? 'EMAIL (no OTP)' : 'MOBILE',
    });
    setStep(4);
  };

  const handleRegister = async () => {
    setError(null);
    if (fullName.trim().length < 2) {
      setError('Please enter your user name (minimum 2 characters).');
      setStep(3);
      return;
    }

    if (needsEmail) {
      const normalizedEmail = email.trim().toLowerCase();
      if (!EMAIL_PATTERN.test(normalizedEmail)) {
        setError('Enter a valid email address.');
        return;
      }
      try {
        console.log('[customer-app][Step 4] Direct register with Email (no OTP):', {
          fullName: fullName.trim(),
          email: normalizedEmail,
        });
        const updated = await completeProfile({
          fullName: fullName.trim(),
          email: normalizedEmail,
        }).unwrap();
        console.log('[customer-app][Step 4] Registration complete -> /(customer)/home', {
          userId: updated.id,
          isProfileComplete: updated.isProfileComplete,
        });
        dispatch(updateUser(updated));
        router.replace('/(customer)/home');
      } catch (e) {
        const msg = (e as { data?: { message?: string } })?.data?.message ?? 'Could not complete registration.';
        console.log('[customer-app][Step 4] Registration failed:', msg);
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
      console.log('[customer-app][Step 4] Direct register with Mobile:', {
        fullName: fullName.trim(),
        phone: check.e164,
      });
      const updated = await completeProfile({
        fullName: fullName.trim(),
        phone: check.e164,
      }).unwrap();
      console.log('[customer-app][Step 4] Registration complete -> /(customer)/home', {
        userId: updated.id,
        isProfileComplete: updated.isProfileComplete,
      });
      dispatch(updateUser(updated));
      router.replace('/(customer)/home');
    } catch (e) {
      const msg = (e as { data?: { message?: string } })?.data?.message ?? 'Could not complete registration.';
      console.log('[customer-app][Step 4] Registration failed:', msg);
      setError(msg);
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.flex}>
        <CustomHeader
          elevated
          title={step === 3 ? 'User Name' : needsEmail ? 'Email Address' : 'Mobile Number'}
          align="left"
          onBack={step === 4 ? () => { setError(null); setStep(3); } : undefined}
        />
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <View style={styles.emblemOuter}>
            <View style={styles.emblemInner}>
              <Ionicons
                name={
                  step === 3
                    ? 'person-outline'
                    : needsEmail
                      ? 'mail-outline'
                      : 'phone-portrait-outline'
                }
                size={30}
                color={colors.accentDark}
              />
            </View>
          </View>

          <View style={styles.headingWrap}>
            <Text style={styles.stepTag}>{step === 3 ? 'Step 3 of 4' : 'Step 4 of 4'}</Text>
            <Text style={styles.title}>
              {step === 3
                ? 'Enter Your Name'
                : needsEmail
                  ? 'Enter Your Email ID'
                  : 'Enter Your Mobile Number'}
            </Text>
            <Text style={styles.subtitle}>
              {step === 3
                ? 'Tell us your name to set up your Taxi Customer profile.'
                : needsEmail
                  ? 'Add your email address to complete registration directly.'
                  : 'Add your mobile number to complete registration.'}
            </Text>
          </View>

          {error && <ErrorState message={error} />}

          {step === 3 ? (
            <View style={styles.form}>
              <CustomInput
                label="User Name"
                placeholder="e.g. Aarav Patel"
                value={fullName}
                onChangeText={(txt) => {
                  setFullName(txt);
                  if (error) setError(null);
                }}
              />
            </View>
          ) : needsEmail ? (
            <View style={styles.form}>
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
            </View>
          ) : (
            <View style={styles.form}>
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
            </View>
          )}
        </ScrollView>

        <View style={styles.footer}>
          {step === 3 ? (
            <CustomButton label="Continue" onPress={handleNextFromName} />
          ) : (
            <CustomButton label="Register" onPress={() => void handleRegister()} loading={isLoading} />
          )}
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
  stepTag: {
    ...typography.caption,
    color: colors.accentDark,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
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
  form: { gap: spacing.lg },
  footer: {
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.md,
    backgroundColor: colors.surfaceSunken,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
});
