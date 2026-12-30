import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, SafeAreaView, StyleSheet, Text, View } from 'react-native';
import { CustomButton } from '../../components/CustomButton';
import { storageService } from '../../services/storageService';
import { useAppDispatch } from '../../store';
import { setOnboardingSeen } from '../../store/slices/authSlice';
import { colors, radii, spacing, typography } from '../../theme';

const SLIDES = [
  {
    icon: 'car-sport' as const,
    accentIcon: 'location' as const,
    title: 'Request Ride',
    body: 'Request a ride and get picked up by a nearby community driver.',
  },
  {
    icon: 'phone-portrait' as const,
    accentIcon: 'shield-checkmark' as const,
    title: 'Quick & Secure Login',
    body: 'Verify with your email or mobile number using fast 6-digit OTP authentication.',
  },
  {
    icon: 'time' as const,
    accentIcon: 'sparkles' as const,
    title: 'Ready For Your Trip',
    body: 'Set up your profile once and stay signed in seamlessly on every launch.',
  },
];

export function OnboardingScreen() {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const [index, setIndex] = useState(0);

  const slide = SLIDES[index]!;
  const isLast = index === SLIDES.length - 1;

  const finish = async (target: '/(auth)/login' | '/(auth)/register' = '/(auth)/login') => {
    await storageService.setOnboarded();
    dispatch(setOnboardingSeen());
    router.replace(target);
  };

  const handleNext = () => {
    if (isLast) {
      void finish('/(auth)/login');
    } else {
      setIndex((i) => Math.min(i + 1, SLIDES.length - 1));
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.container}>
        <View style={styles.topBar}>
          <Pressable onPress={() => void finish('/(auth)/login')} hitSlop={12}>
            <Text style={styles.skip}>Skip</Text>
          </Pressable>
        </View>

        <View style={styles.heroWrap}>
          <View style={styles.outerRing}>
            <View style={styles.innerCircle}>
              <Ionicons name={slide.icon} size={74} color={colors.accentDark} />
            </View>
            <View style={styles.pinBadge}>
              <Ionicons name={slide.accentIcon} size={22} color={colors.textInverse} />
            </View>
          </View>

          <View style={styles.textBlock}>
            <Text style={styles.title}>{slide.title}</Text>
            <Text style={styles.body}>{slide.body}</Text>
          </View>
        </View>

        <View style={styles.bottomBlock}>
          <View style={styles.dots}>
            {SLIDES.map((s, i) => (
              <Pressable
                key={s.title}
                onPress={() => setIndex(i)}
                hitSlop={8}
                accessibilityLabel={`Go to slide ${i + 1}`}
                style={[styles.dot, i === index && styles.dotActive]}
              />
            ))}
          </View>

          <CustomButton label={isLast ? 'Get Started' : 'Next'} onPress={handleNext} />

          {isLast ? (
            <Pressable onPress={() => void finish('/(auth)/register')} style={styles.altLink}>
              <Text style={styles.altText}>
                New here? <Text style={styles.altAccent}>Register</Text>
              </Text>
            </Pressable>
          ) : (
            <View style={styles.altSpacer} />
          )}
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  container: {
    flex: 1,
    paddingHorizontal: spacing.xl,
    paddingBottom: spacing.xxl,
    justifyContent: 'space-between',
  },
  topBar: {
    alignItems: 'flex-end',
    paddingTop: spacing.md,
    minHeight: 40,
  },
  skip: {
    ...typography.body,
    fontWeight: '500',
    color: colors.textSecondary,
    paddingHorizontal: spacing.sm,
  },
  heroWrap: {
    alignItems: 'center',
    gap: spacing.xxxl,
  },
  outerRing: {
    width: 228,
    height: 228,
    borderRadius: 114,
    backgroundColor: colors.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  innerCircle: {
    width: 158,
    height: 158,
    borderRadius: 79,
    backgroundColor: colors.accentBanner,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pinBadge: {
    position: 'absolute',
    top: 26,
    right: 26,
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.accentDark,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 3,
    borderColor: colors.surface,
  },
  textBlock: {
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.md,
  },
  title: {
    ...typography.title,
    fontSize: 24,
    fontWeight: '700',
    color: colors.textPrimary,
    textAlign: 'center',
  },
  body: {
    ...typography.body,
    color: colors.textSecondary,
    textAlign: 'center',
    lineHeight: 22,
    maxWidth: 290,
  },
  bottomBlock: {
    gap: spacing.xl,
  },
  dots: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: radii.pill,
    backgroundColor: colors.accentDotInactive,
  },
  dotActive: {
    width: 36,
    height: 6,
    backgroundColor: colors.accentDark,
  },
  altLink: {
    alignItems: 'center',
    minHeight: 24,
  },
  altText: {
    ...typography.meta,
    color: colors.textSecondary,
  },
  altAccent: {
    color: colors.accentDark,
    fontWeight: '600',
  },
  altSpacer: {
    minHeight: 24,
  },
});
