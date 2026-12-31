import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AvailabilitySheet } from '../../components/AvailabilitySheet';
import { CustomButton } from '../../components/CustomButton';
import { CustomHeader } from '../../components/CustomHeader';
import { MapCanvas } from '../../components/map/MapCanvas';
import { ActiveRideView, type ActiveRideData } from '../../components/ride/ActiveRideView';
import { CancelRideSheet } from '../../components/ride/CancelRideSheet';
import { useAppDispatch, useAppSelector } from '../../store';
import { setDestination, setPickup } from '../../store/slices/bookingDraftSlice';
import { radii, shadows, spacing, typography } from '../../theme';
import { useAppTheme } from '../../theme/ThemeContext';

type SpotStage = 'confirm_drop' | 'confirm_pickup' | 'searching_driver';

export function ConfirmSpotScreen() {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const params = useLocalSearchParams<{ stage?: string }>();
  const { colors } = useAppTheme();
  const draft = useAppSelector((s) => s.bookingDraft);

  const initialStage: SpotStage =
    params.stage === 'confirm_pickup'
      ? 'confirm_pickup'
      : params.stage === 'searching_driver'
        ? 'searching_driver'
        : 'confirm_drop';

  const [stage, setStage] = useState<SpotStage>(initialStage);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [cancelError, setCancelError] = useState<string | null>(null);
  const [sheet, setSheet] = useState<{ title: string; message: string } | null>(null);
  const pulseAnim = useRef(new Animated.Value(0.88)).current;

  // Populated strictly from live backend dispatch response (never fabricated locally)
  const [activeRide] = useState<ActiveRideData | null>(null);

  useEffect(() => {
    if (stage !== 'searching_driver') return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, { toValue: 1.08, duration: 900, useNativeDriver: true }),
        Animated.timing(pulseAnim, { toValue: 0.88, duration: 900, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [stage, pulseAnim]);

  const headerTitle =
    stage === 'confirm_drop'
      ? 'Confirm Drop Spot'
      : stage === 'confirm_pickup'
        ? 'Confirm Pickup Spot'
        : undefined;

  const handleConfirmCancel = (reason: string) => {
    setCancelError(null);
    setCancelOpen(false);
    setStage('confirm_pickup');
    setSheet({
      title: 'Draft Request Cancelled',
      message: `Local draft cleared (${reason}). Live ride cancellation syncs once ride dispatch API is active.`,
    });
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]}>
      {headerTitle ? (
        <CustomHeader
          title={headerTitle}
          elevated
          align="left"
          onBack={() => {
            if (stage === 'confirm_pickup' && initialStage === 'confirm_drop') {
              setStage('confirm_drop');
            } else {
              router.back();
            }
          }}
        />
      ) : null}

      <View style={styles.mapWrap}>
        {stage === 'confirm_drop' ? (
          <MapCanvas
            interactive
            drop={{
              xRatio: draft.destination.xRatio,
              yRatio: draft.destination.yRatio,
              title: 'You Drop Off',
              subtitle: draft.destination.label.trim() || 'Tap map to adjust pin',
            }}
            onMovePin={(xRatio, yRatio) => dispatch(setDestination({ xRatio, yRatio }))}
            onRecenter={() => dispatch(setDestination({ xRatio: 0.34, yRatio: 0.28 }))}
          />
        ) : stage === 'confirm_pickup' ? (
          <MapCanvas
            interactive
            pickup={{
              xRatio: draft.pickup.xRatio,
              yRatio: draft.pickup.yRatio,
              title: 'You Pick Up',
              subtitle: draft.pickup.label.trim() || 'Tap map to adjust pin',
            }}
            onMovePin={(xRatio, yRatio) => dispatch(setPickup({ xRatio, yRatio }))}
            onRecenter={() => dispatch(setPickup({ xRatio: 0.5, yRatio: 0.45 }))}
          />
        ) : (
          <MapCanvas
            showRoute
            pickup={{
              xRatio: draft.pickup.xRatio,
              yRatio: draft.pickup.yRatio,
              title: 'You Pick Up',
              subtitle: draft.pickup.label.trim() || 'Selected pickup spot',
            }}
            drop={{
              xRatio: draft.destination.xRatio,
              yRatio: draft.destination.yRatio,
              title: 'You Drop Off',
              subtitle: draft.destination.label.trim() || 'Selected drop spot',
            }}
          />
        )}
      </View>

      <View style={[styles.bottomSheet, activeRide && styles.activeSheetReset, { backgroundColor: colors.surface, borderTopColor: colors.border }]}>
        {activeRide ? (
          <ActiveRideView
            ride={activeRide}
            onPressMessage={() =>
              router.push({
                pathname: '/(customer)/chat',
                params: { title: activeRide.driverName },
              } as Href)
            }
            onPressCall={() =>
              setSheet({
                title: 'Voice Call',
                message: 'Masked driver calling requires the telephony bridge API.',
              })
            }
            onPressEditPickup={() => setStage('confirm_pickup')}
            onPressEditDrop={() => setStage('confirm_drop')}
            onPressChangePayment={() => router.push('/(customer)/payment-options' as Href)}
            onPressCancelRide={() => setCancelOpen(true)}
          />
        ) : stage === 'confirm_drop' ? (
          <>
            <Text style={[styles.sheetTitle, { color: colors.textPrimary }]}>
              Select Drop location
            </Text>
            <View style={[styles.divider, { backgroundColor: colors.border }]} />
            <View style={styles.addressRow}>
              <Text style={[styles.addressText, { color: colors.textPrimary }]} numberOfLines={2}>
                {draft.destination.label.trim() || 'Pin selected on map — tap search to enter full address'}
              </Text>
              <Pressable
                onPress={() => router.push('/(customer)/choose-destination' as Href)}
                accessibilityLabel="Search drop location"
                style={[styles.searchCircle, { backgroundColor: colors.surfaceSunken }]}
              >
                <Ionicons name="search-outline" size={20} color={colors.textPrimary} />
              </Pressable>
            </View>
            <CustomButton
              label="Confirm Drop"
              onPress={() => setStage('confirm_pickup')}
            />
          </>
        ) : stage === 'confirm_pickup' ? (
          <>
            <Text style={[styles.sheetTitle, { color: colors.textPrimary }]}>
              Double check pickup point
            </Text>
            <View style={[styles.divider, { backgroundColor: colors.border }]} />
            <Text style={[styles.addressText, { color: colors.textPrimary }]} numberOfLines={2}>
              {draft.pickup.label.trim() || 'Pickup pin selected on map'}
            </Text>
            <CustomButton
              label="Confirm Pickup"
              onPress={() => setStage('searching_driver')}
            />
          </>
        ) : (
          <View style={styles.searchingWrap}>
            <View style={[styles.routeSummary, { backgroundColor: colors.surfaceSunken }]}>
              <View style={[styles.carBadge, { backgroundColor: colors.surface }]}>
                <Ionicons name="car" size={20} color={colors.accentDark} />
              </View>
              <View style={styles.dotsCol}>
                <View style={[styles.dot, { backgroundColor: colors.accentDark }]} />
                <View style={[styles.miniDash, { borderColor: colors.textMuted }]} />
                <View style={[styles.dot, { backgroundColor: colors.error }]} />
              </View>
              <View style={styles.routeTextCol}>
                <Text style={[styles.routeLineText, { color: colors.textPrimary }]} numberOfLines={1}>
                  {draft.pickup.label.trim() || 'Selected pickup location'}
                </Text>
                <Text style={[styles.routeLineText, { color: colors.textSecondary }]} numberOfLines={1}>
                  {draft.destination.label.trim() || 'Selected drop location'}
                </Text>
              </View>
            </View>

            <View style={styles.pulseWrap}>
              <View style={[styles.orbitDot, styles.orbitDotLeft, { backgroundColor: colors.accentDark }]} />
              <View style={[styles.orbitDot, styles.orbitDotRight, { backgroundColor: colors.accentDark }]} />
              <View style={[styles.orbitDot, styles.orbitDotBottom, { backgroundColor: colors.accentDark }]} />
              <Animated.View
                style={[
                  styles.pulseOuter,
                  { backgroundColor: colors.accentSoft, transform: [{ scale: pulseAnim }] },
                ]}
              >
                <View style={[styles.pulseInner, { backgroundColor: colors.accentDark }]}>
                  <Ionicons name="location-outline" size={26} color="#FFFFFF" />
                </View>
              </Animated.View>
            </View>

            <Text style={[styles.findingTitle, { color: colors.textPrimary }]}>
              Finding the perfect captain for you
            </Text>
            <Text style={[styles.findingSub, { color: colors.textSecondary }]}>
              Live driver matching & verification PIN require the ride-dispatch backend API, which is not yet enabled in this phase.
            </Text>

            <Pressable
              onPress={() => setCancelOpen(true)}
              style={styles.cancelLink}
            >
              <Text style={[styles.cancelText, { color: colors.error }]}>Cancel</Text>
            </Pressable>
          </View>
        )}
      </View>

      <CancelRideSheet
        visible={cancelOpen}
        onClose={() => setCancelOpen(false)}
        onConfirmCancel={handleConfirmCancel}
        error={cancelError}
      />

      <AvailabilitySheet
        visible={Boolean(sheet)}
        title={sheet?.title ?? ''}
        message={sheet?.message ?? ''}
        onClose={() => setSheet(null)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  mapWrap: { flex: 1 },
  bottomSheet: {
    borderTopLeftRadius: radii.sheet,
    borderTopRightRadius: radii.sheet,
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.xl,
    paddingBottom: spacing.xxl,
    gap: spacing.lg,
    borderTopWidth: StyleSheet.hairlineWidth,
    ...shadows.navBar,
  },
  activeSheetReset: {
    flex: 4,
    paddingHorizontal: 0,
    paddingTop: 0,
    paddingBottom: 0,
  },
  sheetTitle: {
    ...typography.sectionHeading,
    textAlign: 'center',
  },
  divider: {
    height: StyleSheet.hairlineWidth,
  },
  addressRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  addressText: {
    flex: 1,
    ...typography.body,
    lineHeight: 21,
  },
  searchCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchingWrap: {
    gap: spacing.md,
    alignItems: 'center',
  },
  routeSummary: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radii.control,
  },
  carBadge: {
    width: 36,
    height: 36,
    borderRadius: radii.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dotsCol: {
    alignItems: 'center',
    gap: 3,
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
  },
  miniDash: {
    height: 14,
    borderLeftWidth: 1.5,
    borderStyle: 'dashed',
  },
  routeTextCol: {
    flex: 1,
    gap: 6,
  },
  routeLineText: {
    ...typography.caption,
  },
  pulseWrap: {
    paddingVertical: spacing.sm,
    width: 150,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  orbitDot: {
    position: 'absolute',
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  orbitDotLeft: { left: 16, top: 22 },
  orbitDotRight: { right: 14, top: 18 },
  orbitDotBottom: { left: 48, bottom: 4 },
  pulseOuter: {
    width: 84,
    height: 84,
    borderRadius: 42,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pulseInner: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
  },
  findingTitle: {
    ...typography.heading,
    textAlign: 'center',
  },
  findingSub: {
    ...typography.caption,
    textAlign: 'center',
    lineHeight: 18,
    maxWidth: 300,
  },
  cancelLink: {
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.lg,
  },
  cancelText: {
    ...typography.bodyMedium,
    fontWeight: '700',
  },
});
