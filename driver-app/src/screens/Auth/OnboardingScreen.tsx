import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, SafeAreaView, StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  FadeIn,
  FadeInDown,
  FadeOut,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { CustomButton } from '../../components/CustomButton';
import { storageService } from '../../services/storageService';
import { useAppDispatch } from '../../store';
import { setOnboardingSeen } from '../../store/slices/authSlice';
import { colors, radii, spacing, typography } from '../../theme';

const SLIDES = [
  {
    key: 'services',
    icon: 'bicycle' as const,
    vehicleIcon: 'car-sport' as const,
    accentIcon: 'location' as const,
    title: 'Flexible timings and Services',
    body: 'Enable multiple services and work any time of the day',
  },
  {
    key: 'setup',
    icon: 'cash' as const,
    vehicleIcon: 'car' as const,
    accentIcon: 'checkmark' as const,
    title: 'Quick Captain Setup',
    body: 'Sign in with your mobile number and complete your quick captain profile.',
  },
];

function OnboardingDot({ active, onPress, label }: { active: boolean; onPress: () => void; label: string }) {
  const reducedMotion = useReducedMotion();
  const width = useSharedValue(active ? 36 : 6);
  const opacity = useSharedValue(active ? 1 : 0.6);

  useEffect(() => {
    if (reducedMotion) {
      width.value = active ? 36 : 6;
      opacity.value = active ? 1 : 0.6;
      return;
    }
    width.value = withSpring(active ? 36 : 6, { damping: 16, stiffness: 220 });
    opacity.value = withTiming(active ? 1 : 0.6, { duration: 180 });
  }, [active, opacity, reducedMotion, width]);

  const dotStyle = useAnimatedStyle(() => ({
    width: width.value,
    opacity: opacity.value,
    backgroundColor: active ? colors.accentDark : colors.accent,
  }));

  return (
    <Pressable onPress={onPress} hitSlop={8} accessibilityRole="button" accessibilityLabel={label}>
      <Animated.View style={[styles.dot, dotStyle]} />
    </Pressable>
  );
}

function OnboardingIllustration({ slide }: { slide: (typeof SLIDES)[number] }) {
  const reducedMotion = useReducedMotion();
  const floatY = useSharedValue(0);
  const vehicleX = useSharedValue(0);

  useEffect(() => {
    if (reducedMotion) return;
    floatY.value = withRepeat(
      withSequence(
        withTiming(-6, { duration: 1700, easing: Easing.inOut(Easing.ease) }),
        withTiming(0, { duration: 1700, easing: Easing.inOut(Easing.ease) }),
      ),
      -1,
      false,
    );
    vehicleX.value = withRepeat(
      withSequence(
        withTiming(5, { duration: 2200, easing: Easing.inOut(Easing.ease) }),
        withTiming(-5, { duration: 2200, easing: Easing.inOut(Easing.ease) }),
      ),
      -1,
      false,
    );
  }, [floatY, reducedMotion, vehicleX]);

  const pinStyle = useAnimatedStyle(() => ({ transform: [{ translateY: floatY.value }] }));
  const vehicleStyle = useAnimatedStyle(() => ({ transform: [{ translateX: vehicleX.value }] }));

  return (
    <Animated.View
      key={slide.key}
      entering={reducedMotion ? undefined : FadeIn.duration(260)}
      exiting={reducedMotion ? undefined : FadeOut.duration(180)}
      style={styles.heroCanvas}
    >
      <View style={styles.archBackdrop} />
      <View style={styles.skylineRow}>
        <View style={[styles.building, { height: 68, width: 22 }]} />
        <View style={[styles.building, { height: 102, width: 26 }]} />
        <View style={[styles.building, { height: 84, width: 20 }]} />
        <View style={[styles.building, { height: 112, width: 28 }]} />
        <View style={[styles.building, { height: 74, width: 24 }]} />
      </View>

      <View style={styles.phoneCard}>
        <View style={styles.phoneNotch} />
        <View style={styles.phoneScreen}>
          {slide.key === 'services' ? (
            <>
              <View style={styles.routeLineV} />
              <View style={styles.routeLineH} />
              <View style={[styles.routePinDot, { top: 14, left: 10 }]} />
              <View style={[styles.routePinDot, { bottom: 16, right: 10 }]} />
            </>
          ) : (
            <Ionicons name={slide.icon} size={38} color={colors.accentDark} />
          )}
        </View>
      </View>

      <Animated.View style={[styles.vehicleWrap, vehicleStyle]}>
        <View style={styles.vehicleCircle}>
          <Ionicons name={slide.vehicleIcon} size={44} color={colors.accentDark} />
        </View>
        <Animated.View style={[styles.accentPin, pinStyle]}>
          <Ionicons name={slide.accentIcon} size={18} color={colors.textInverse} />
        </Animated.View>
      </Animated.View>

      <View style={styles.groundLine} />
    </Animated.View>
  );
}

export function OnboardingScreen() {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const reducedMotion = useReducedMotion();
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
        <OnboardingIllustration slide={slide} />

        <Animated.View
          key={`copy-${slide.key}`}
          entering={reducedMotion ? undefined : FadeInDown.duration(280)}
          style={styles.textBlock}
        >
          <Text style={styles.title}>{slide.title}</Text>
          <Text style={styles.body}>{slide.body}</Text>
        </Animated.View>

        <View style={styles.dots}>
          {SLIDES.map((s, i) => (
            <OnboardingDot
              key={s.key}
              active={i === index}
              onPress={() => setIndex(i)}
              label={`Go to slide ${i + 1}`}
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
  heroCanvas: {
    width: 288,
    height: 250,
    alignItems: 'center',
    justifyContent: 'flex-end',
    position: 'relative',
  },
  archBackdrop: {
    position: 'absolute',
    bottom: 24,
    width: 268,
    height: 158,
    borderTopLeftRadius: 134,
    borderTopRightRadius: 134,
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
    backgroundColor: colors.accentSoft,
  },
  skylineRow: {
    position: 'absolute',
    bottom: 24,
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 10,
    opacity: 0.7,
  },
  building: {
    backgroundColor: colors.accentBanner,
    borderTopLeftRadius: 4,
    borderTopRightRadius: 4,
  },
  phoneCard: {
    position: 'absolute',
    left: 34,
    bottom: 24,
    width: 82,
    height: 138,
    borderRadius: 12,
    backgroundColor: colors.textPrimary,
    padding: 5,
    justifyContent: 'flex-start',
  },
  phoneNotch: {
    width: 26,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.accentDark,
    alignSelf: 'center',
    marginBottom: 4,
  },
  phoneScreen: {
    flex: 1,
    borderRadius: 8,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    position: 'relative',
  },
  routeLineV: {
    position: 'absolute',
    top: 22,
    bottom: 24,
    left: 16,
    width: 2,
    backgroundColor: colors.accent,
  },
  routeLineH: {
    position: 'absolute',
    top: 62,
    left: 16,
    right: 16,
    height: 2,
    backgroundColor: colors.accent,
  },
  routePinDot: {
    position: 'absolute',
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: colors.error,
    borderWidth: 2,
    borderColor: colors.surface,
  },
  vehicleWrap: {
    position: 'absolute',
    right: 26,
    bottom: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  vehicleCircle: {
    width: 104,
    height: 104,
    borderRadius: 52,
    backgroundColor: colors.accentBanner,
    borderWidth: 3,
    borderColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  accentPin: {
    position: 'absolute',
    top: -10,
    left: 6,
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: colors.accentDark,
    borderWidth: 2.5,
    borderColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  groundLine: {
    width: 272,
    height: 2,
    borderRadius: 1,
    backgroundColor: colors.accentBanner,
    marginBottom: 22,
  },
  textBlock: { alignItems: 'center', gap: spacing.md },
  title: {
    ...typography.title,
    fontSize: 20,
    fontWeight: '600',
    color: colors.textPrimary,
    textAlign: 'center',
  },
  body: {
    ...typography.body,
    fontSize: 15,
    color: colors.textSecondary,
    textAlign: 'center',
    lineHeight: 22,
    maxWidth: 288,
  },
  dots: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  dot: { height: 6, borderRadius: radii.pill },
  footer: {
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.md,
    paddingBottom: spacing.lg,
    backgroundColor: colors.surfaceSunken,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
    gap: spacing.md,
  },
  altLink: { alignItems: 'center' },
  altText: { ...typography.meta, color: colors.textSecondary },
  altAccent: { color: colors.accentDark, fontWeight: '600' },
});
