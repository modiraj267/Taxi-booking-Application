import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CustomButton } from '../../components/CustomButton';
import { storageService } from '../../services/storageService';
import { useAppDispatch } from '../../store';
import { setOnboardingSeen } from '../../store/slices/authSlice';
import { colors, radii, spacing, typography } from '../../theme';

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

function VectorCar({
  showTaxiSign = false,
  width = 148,
}: {
  showTaxiSign?: boolean;
  width?: number;
}) {
  return (
    <View style={[styles.carWrap, { width }]}>
      {showTaxiSign ? (
        <View style={styles.taxiRoof}>
          <Text style={styles.taxiSign}>TAXI</Text>
        </View>
      ) : null}
      <View style={styles.carCabin}>
        <View style={styles.carWindowLeft} />
        <View style={styles.carWindowRight} />
      </View>
      <View style={styles.carBody}>
        <View style={styles.carHeadlight} />
      </View>
      <View style={styles.wheelsRow}>
        <View style={styles.wheel}>
          <View style={styles.hubcap} />
        </View>
        <View style={styles.wheel}>
          <View style={styles.hubcap} />
        </View>
      </View>
    </View>
  );
}

function SlideIllustration({ slideKey }: { slideKey: (typeof SLIDES)[number]['key'] }) {
  if (slideKey === 'request') {
    return (
      <View style={styles.sceneBox}>
        <View style={[styles.building, { left: 22, width: 32, height: 84 }]} />
        <View style={[styles.building, { left: 60, width: 42, height: 110 }]} />
        <View style={[styles.building, { right: 48, width: 40, height: 98 }]} />
        <View style={[styles.building, { right: 12, width: 30, height: 72 }]} />

        <View style={styles.phoneFrame}>
          <View style={styles.phoneScreen}>
            <View style={styles.phoneRoadH} />
            <View style={styles.phoneRoadV} />
            <Ionicons name="location" size={18} color={colors.accentDark} />
          </View>
        </View>

        <View style={styles.topPin}>
          <Ionicons name="location" size={26} color={colors.accentDark} />
        </View>

        <View style={styles.taxiRow}>
          <View style={styles.luggage}>
            <View style={styles.luggageHandle} />
            <View style={styles.luggageStripe} />
          </View>
          <View style={styles.passengerStick}>
            <View style={styles.personHead} />
            <View style={styles.personTorso} />
          </View>
          <VectorCar showTaxiSign width={144} />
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
          <View style={styles.passengerHero}>
            <View style={styles.personHead} />
            <View style={[styles.personTorso, { backgroundColor: colors.accentBanner, height: 34 }]} />
            <View style={styles.personLegs} />
          </View>
          <VectorCar width={156} />
        </View>
        <View style={styles.groundLine} />
      </View>
    );
  }

  return (
    <View style={styles.sceneBox}>
      <View style={[styles.building, { left: 26, width: 34, height: 92 }]} />
      <View style={[styles.building, { left: 108, width: 42, height: 112 }]} />
      <View style={[styles.building, { right: 26, width: 38, height: 96 }]} />
      <View style={styles.servicePhone}>
        <View style={styles.phoneScreen}>
          <View style={styles.phoneRoadH} />
          <View style={styles.phoneRoadV} />
          <Ionicons name="location" size={16} color={colors.textPrimary} />
        </View>
      </View>
      <View style={styles.serviceCarRow}>
        <VectorCar width={146} />
        <View style={styles.passengerHero}>
          <View style={styles.personHead} />
          <View style={[styles.personTorso, { backgroundColor: colors.textPrimary, height: 30 }]} />
          <View style={styles.personLegs} />
        </View>
      </View>
      <View style={styles.clockChip}>
        <Ionicons name="time" size={15} color={colors.textInverse} />
        <Text style={styles.clockText}>24 x 7</Text>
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
    overflow: 'hidden',
  },
  phoneRoadH: {
    position: 'absolute',
    left: -10,
    right: -10,
    height: 5,
    backgroundColor: colors.surface,
    transform: [{ rotate: '-18deg' }],
  },
  phoneRoadV: {
    position: 'absolute',
    top: -10,
    bottom: -10,
    width: 5,
    backgroundColor: colors.surface,
    transform: [{ rotate: '16deg' }],
  },
  topPin: {
    position: 'absolute',
    top: 24,
    left: 104,
  },
  taxiRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 6,
    marginBottom: 14,
  },
  luggage: {
    width: 24,
    height: 36,
    borderRadius: 5,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  luggageHandle: {
    position: 'absolute',
    top: -8,
    width: 12,
    height: 9,
    borderWidth: 2,
    borderBottomWidth: 0,
    borderColor: colors.textPrimary,
    borderTopLeftRadius: 4,
    borderTopRightRadius: 4,
  },
  luggageStripe: {
    width: 3,
    height: 24,
    backgroundColor: colors.textPrimary,
    borderRadius: 2,
  },
  passengerStick: {
    alignItems: 'center',
    marginBottom: 4,
  },
  passengerHero: {
    alignItems: 'center',
  },
  personHead: {
    width: 15,
    height: 15,
    borderRadius: 7.5,
    backgroundColor: '#242424',
    marginBottom: 2,
  },
  personTorso: {
    width: 18,
    height: 26,
    borderRadius: 7,
    backgroundColor: colors.accentDark,
  },
  personLegs: {
    width: 12,
    height: 22,
    borderLeftWidth: 4,
    borderRightWidth: 4,
    borderColor: colors.accentDark,
  },
  carWrap: {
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
  carCabin: {
    width: '62%',
    height: 22,
    backgroundColor: colors.accentDark,
    borderTopLeftRadius: 16,
    borderTopRightRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 8,
    paddingTop: 4,
  },
  carWindowLeft: {
    width: '44%',
    height: 13,
    backgroundColor: '#242424',
    borderTopLeftRadius: 10,
    borderRadius: 3,
  },
  carWindowRight: {
    width: '44%',
    height: 13,
    backgroundColor: '#242424',
    borderTopRightRadius: 8,
    borderRadius: 3,
  },
  carBody: {
    width: '100%',
    height: 24,
    backgroundColor: colors.accent,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'flex-end',
    paddingRight: 4,
  },
  carHeadlight: {
    width: 10,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#FFF7E6',
  },
  wheelsRow: {
    width: '74%',
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: -10,
  },
  wheel: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#1E1E1E',
    alignItems: 'center',
    justifyContent: 'center',
  },
  hubcap: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: '#D4D4D8',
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
    marginBottom: 14,
  },
  servicePhone: {
    position: 'absolute',
    left: 38,
    bottom: 24,
    width: 72,
    height: 112,
    borderRadius: 12,
    borderWidth: 3,
    borderColor: colors.accent,
    backgroundColor: colors.surface,
    padding: 5,
  },
  serviceCarRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 8,
    marginLeft: 32,
    marginBottom: 14,
  },
  clockChip: {
    position: 'absolute',
    top: 22,
    right: 28,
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
