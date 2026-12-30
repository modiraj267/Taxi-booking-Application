import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, SafeAreaView, StyleSheet, Text, View } from 'react-native';
import { CustomButton } from '../../components/CustomButton';
import { storageService } from '../../services/storageService';
import { useAppDispatch } from '../../store';
import { setOnboardingSeen } from '../../store/slices/authSlice';
import { colors, radii, shadows, spacing, typography } from '../../theme';

const SLIDES = [
  {
    key: 'request',
    title: 'Request Ride',
    body: 'Request a ride get picked up by a nearby community driver',
  },
  {
    key: 'confirm',
    title: 'Confirm Your Driver',
    body: 'Huge drivers network helps you find comfortable, safe and cheap ride',
  },
  {
    key: 'service',
    title: '24 x 7 Service',
    body: 'Huge drivers network helps you find comfortable, safe and cheap ride',
  },
] as const;

function SlideIllustration({ slideKey }: { slideKey: (typeof SLIDES)[number]['key'] }) {
  if (slideKey === 'request') {
    return (
      <View style={styles.sceneBox}>
        {/* Skyline silhouettes */}
        <View style={[styles.building, { left: 26, width: 34, height: 86 }]} />
        <View style={[styles.building, { left: 66, width: 44, height: 112 }]} />
        <View style={[styles.building, { right: 54, width: 42, height: 102 }]} />
        <View style={[styles.building, { right: 16, width: 32, height: 74 }]} />

        {/* Phone map frame */}
        <View style={styles.phoneFrame}>
          <View style={styles.phoneScreen}>
            <Ionicons name="location" size={18} color={colors.accentDark} />
          </View>
        </View>

        {/* Pin & passenger badge */}
        <View style={styles.topPin}>
          <Ionicons name="location" size={26} color={colors.accentDark} />
        </View>

        {/* Grounded taxi & luggage composition */}
        <View style={styles.taxiRow}>
          <View style={styles.luggage}>
            <Ionicons name="briefcase" size={22} color={colors.textPrimary} />
          </View>
          <View style={styles.taxiBody}>
            <View style={styles.taxiRoof}>
              <Text style={styles.taxiSign}>TAXI</Text>
            </View>
            <View style={styles.taxiChassis}>
              <Ionicons name="car-sport" size={44} color={colors.textPrimary} />
            </View>
          </View>
        </View>
        <View style={styles.groundLine} />
      </View>
    );
  }

  if (slideKey === 'confirm') {
    return (
      <View style={styles.sceneBox}>
        <View style={styles.softBlob} />
        <View style={styles.topPinCenter}>
          <Ionicons name="location" size={28} color={colors.accentDark} />
        </View>
        <View style={styles.driverCarCard}>
          <View style={styles.driverAvatar}>
            <Ionicons name="person" size={28} color={colors.accentDark} />
          </View>
          <View style={styles.carShowcase}>
            <Ionicons name="car" size={62} color={colors.textInverse} />
          </View>
        </View>
        <View style={styles.groundLine} />
      </View>
    );
  }

  return (
    <View style={styles.sceneBox}>
      <View style={[styles.building, { left: 28, width: 36, height: 92 }]} />
      <View style={[styles.building, { right: 28, width: 40, height: 100 }]} />
      <View style={styles.servicePhone}>
        <Ionicons name="navigate" size={24} color={colors.accentDark} />
      </View>
      <View style={styles.serviceCarPill}>
        <Ionicons name="car-sport" size={50} color={colors.textInverse} />
      </View>
      <View style={styles.clockChip}>
        <Ionicons name="time" size={18} color={colors.textInverse} />
        <Text style={styles.clockText}>24/7</Text>
      </View>
      <View style={styles.groundLine} />
    </View>
  );
}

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
          <SlideIllustration slideKey={slide.key} />

          <View style={styles.textBlock}>
            <Text style={styles.title}>{slide.title}</Text>
            <Text style={styles.body}>{slide.body}</Text>
          </View>
        </View>

        <View style={styles.bottomBlock}>
          <View style={styles.dots}>
            {SLIDES.map((s, i) => (
              <Pressable
                key={s.key}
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
    gap: spacing.xxl,
  },
  sceneBox: {
    width: 270,
    height: 196,
    alignItems: 'center',
    justifyContent: 'flex-end',
    position: 'relative',
  },
  building: {
    position: 'absolute',
    bottom: 14,
    backgroundColor: colors.accentSoft,
    borderTopLeftRadius: 6,
    borderTopRightRadius: 6,
  },
  phoneFrame: {
    position: 'absolute',
    right: 48,
    bottom: 24,
    width: 68,
    height: 108,
    borderRadius: 12,
    borderWidth: 3,
    borderColor: colors.accent,
    backgroundColor: colors.surface,
    padding: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  phoneScreen: {
    width: '100%',
    height: '100%',
    borderRadius: 6,
    backgroundColor: colors.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  topPin: {
    position: 'absolute',
    top: 26,
    left: 106,
  },
  taxiRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 10,
    marginBottom: 14,
  },
  luggage: {
    width: 34,
    height: 44,
    borderRadius: 6,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  taxiBody: {
    alignItems: 'center',
  },
  taxiRoof: {
    backgroundColor: colors.textPrimary,
    paddingHorizontal: 8,
    paddingVertical: 1,
    borderTopLeftRadius: 4,
    borderTopRightRadius: 4,
  },
  taxiSign: {
    color: colors.accent,
    fontSize: 8,
    fontWeight: '700',
  },
  taxiChassis: {
    backgroundColor: colors.accent,
    borderRadius: 14,
    paddingHorizontal: 18,
    paddingVertical: 6,
    ...shadows.card,
  },
  softBlob: {
    position: 'absolute',
    width: 210,
    height: 146,
    borderRadius: 73,
    backgroundColor: colors.accentSoft,
    bottom: 18,
  },
  topPinCenter: {
    position: 'absolute',
    top: 18,
  },
  driverCarCard: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 8,
    marginBottom: 16,
  },
  driverAvatar: {
    width: 48,
    height: 62,
    borderRadius: 24,
    backgroundColor: colors.accentBanner,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: colors.surface,
  },
  carShowcase: {
    backgroundColor: colors.accentDark,
    borderRadius: 20,
    paddingHorizontal: 24,
    paddingVertical: 10,
    ...shadows.button,
  },
  servicePhone: {
    position: 'absolute',
    left: 48,
    bottom: 26,
    width: 72,
    height: 112,
    borderRadius: 12,
    borderWidth: 3,
    borderColor: colors.accent,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  serviceCarPill: {
    marginLeft: 32,
    marginBottom: 14,
    backgroundColor: colors.accent,
    borderRadius: 18,
    paddingHorizontal: 22,
    paddingVertical: 10,
    ...shadows.card,
  },
  clockChip: {
    position: 'absolute',
    top: 22,
    right: 36,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.accentDark,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radii.pill,
  },
  clockText: {
    color: colors.textInverse,
    fontSize: 12,
    fontWeight: '700',
  },
  groundLine: {
    width: 220,
    height: 2,
    backgroundColor: colors.textPrimary,
    borderRadius: 1,
    position: 'absolute',
    bottom: 12,
  },
  textBlock: {
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.md,
  },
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
