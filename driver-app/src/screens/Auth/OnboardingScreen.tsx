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
    icon: 'speedometer' as const,
    accentIcon: 'car-sport' as const,
    title: 'Drive As Ride Captain',
    body: 'Enable multiple services and work any time of the day once verification launches.',
  },
  {
    icon: 'shield-checkmark' as const,
    accentIcon: 'person' as const,
    title: 'Quick Captain Setup',
    body: 'Sign in with your mobile number and complete your basic profile. KYC launches next phase.',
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
      <View style={styles.topBar}>
        <Pressable onPress={() => void finish('/(auth)/login')} hitSlop={12}>
          <Text style={styles.skip}>Skip</Text>
        </Pressable>
      </View>

      <View style={styles.heroWrap}>
        <View style={styles.outerRing}>
          <View style={styles.innerCircle}>
            <Ionicons name={slide.icon} size={72} color={colors.accentDark} />
          </View>
          <View style={styles.accentBadge}>
            <Ionicons name={slide.accentIcon} size={22} color={colors.textInverse} />
          </View>
        </View>

        <View style={styles.textBlock}>
          <Text style={styles.title}>{slide.title}</Text>
          <Text style={styles.body}>{slide.body}</Text>
        </View>

        <View style={styles.dots}>
          {SLIDES.map((s, i) => (
            <Pressable
              key={s.title}
              onPress={() => setIndex(i)}
              hitSlop={8}
              style={[styles.dot, i === index && styles.dotActive]}
            />
          ))}
        </View>
      </View>

      <View style={styles.footer}>
        <CustomButton label={isLast ? 'Get Started' : 'Next'} onPress={handleNext} />
        {isLast ? (
          <Pressable onPress={() => void finish('/(auth)/register')} style={styles.altLink}>
            <Text style={styles.altText}>
              New captain? <Text style={styles.altAccent}>Register</Text>
            </Text>
          </Pressable>
        ) : null}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background, justifyContent: 'space-between' },
  topBar: {
    alignItems: 'flex-end',
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.md,
    minHeight: 40,
  },
  skip: { ...typography.body, fontWeight: '500', color: colors.textSecondary, paddingHorizontal: spacing.sm },
  heroWrap: {
    alignItems: 'center',
    paddingHorizontal: spacing.xxl,
    gap: spacing.xxl,
  },
  outerRing: {
    width: 224,
    height: 224,
    borderRadius: 112,
    backgroundColor: colors.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  innerCircle: {
    width: 156,
    height: 156,
    borderRadius: 78,
    backgroundColor: colors.accentBanner,
    alignItems: 'center',
    justifyContent: 'center',
  },
  accentBadge: {
    position: 'absolute',
    bottom: 26,
    right: 24,
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: colors.accentDark,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 3,
    borderColor: colors.surface,
  },
  textBlock: { alignItems: 'center', gap: spacing.sm },
  title: {
    ...typography.title,
    fontSize: 22,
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
  dots: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  dot: { width: 6, height: 6, borderRadius: radii.pill, backgroundColor: colors.accentDotInactive },
  dotActive: { width: 36, height: 6, backgroundColor: colors.accentDark },
  footer: {
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.lg,
    backgroundColor: colors.surfaceSunken,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
    gap: spacing.md,
  },
  altLink: { alignItems: 'center' },
  altText: { ...typography.meta, color: colors.textSecondary },
  altAccent: { color: colors.accentDark, fontWeight: '600' },
});
