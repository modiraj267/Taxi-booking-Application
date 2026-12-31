import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AvailabilitySheet } from '../../components/AvailabilitySheet';
import { CustomButton } from '../../components/CustomButton';
import { CustomHeader } from '../../components/CustomHeader';
import { InteractiveMap } from '../../components/map/InteractiveMap';
import { ActiveRideView, type ActiveRideData } from '../../components/ride/ActiveRideView';
import { CancelRideSheet } from '../../components/ride/CancelRideSheet';
import { useLazyReverseGeocodeQuery } from '../../services/api/mapsApi';
import { useAppDispatch, useAppSelector } from '../../store';
import { setDestination, setPickup, updateStop } from '../../store/slices/bookingDraftSlice';
import { radii, shadows, spacing, typography } from '../../theme';
import { useAppTheme } from '../../theme/ThemeContext';
import { decodePolyline, type LatLng } from '../../utils/maps';

type SpotStage = 'confirm_drop' | 'confirm_pickup' | 'searching_driver';


export function ConfirmSpotScreen() {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const params = useLocalSearchParams<{
    stage?: string;
    returnOnConfirm?: string;
    stopIndex?: string;
  }>();
  const { colors } = useAppTheme();
  const draft = useAppSelector((s) => s.bookingDraft);
  const [triggerReverseGeocode] = useLazyReverseGeocodeQuery();

  const stopIdx = params.stopIndex !== undefined ? Number(params.stopIndex) : null;
  const isStopMode = stopIdx !== null && Number.isInteger(stopIdx) && stopIdx >= 0;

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

  const initialCoordForStage = useCallback(
    (s: SpotStage): LatLng | null => {
      if (isStopMode && stopIdx !== null) {
        const stop = draft.stops[stopIdx];
        if (typeof stop?.lat === 'number' && typeof stop?.lng === 'number') {
          return { lat: stop.lat, lng: stop.lng };
        }
      }
      if (s === 'confirm_pickup') {
        if (typeof draft.pickup.lat === 'number' && typeof draft.pickup.lng === 'number') {
          return { lat: draft.pickup.lat, lng: draft.pickup.lng };
        }
        if (draft.currentLocation) {
          return { lat: draft.currentLocation.lat, lng: draft.currentLocation.lng };
        }
      }
      if (s === 'confirm_drop') {
        if (typeof draft.destination.lat === 'number' && typeof draft.destination.lng === 'number') {
          return { lat: draft.destination.lat, lng: draft.destination.lng };
        }
        if (typeof draft.pickup.lat === 'number' && typeof draft.pickup.lng === 'number') {
          return { lat: draft.pickup.lat, lng: draft.pickup.lng };
        }
        if (draft.currentLocation) {
          return { lat: draft.currentLocation.lat, lng: draft.currentLocation.lng };
        }
      }
      if (s === 'searching_driver' && draft.pickup.lat != null && draft.pickup.lng != null) {
        return { lat: draft.pickup.lat, lng: draft.pickup.lng };
      }
      return null;
    },
    [draft.currentLocation, draft.destination.lat, draft.destination.lng, draft.pickup.lat, draft.pickup.lng, draft.stops, isStopMode, stopIdx],
  );

  const [pinCoord, setPinCoord] = useState<LatLng | null>(() => initialCoordForStage(initialStage));
  const [pinMeta, setPinMeta] = useState<{
    label: string;
    address: string;
    city: string | null;
    postalCode: string | null;
  }>(() => {
    if (isStopMode && stopIdx !== null && draft.stops[stopIdx]) {
      const s = draft.stops[stopIdx]!;
      return {
        label: s.label,
        address: s.address || s.label,
        city: s.city ?? null,
        postalCode: s.postalCode ?? null,
      };
    }
    if (initialStage === 'confirm_pickup') {
      return {
        label: draft.pickup.label,
        address: draft.pickup.address || draft.pickup.label,
        city: draft.pickup.city ?? null,
        postalCode: draft.pickup.postalCode ?? null,
      };
    }
    return {
      label: draft.destination.label,
      address: draft.destination.address || draft.destination.label,
      city: draft.destination.city ?? null,
      postalCode: draft.destination.postalCode ?? null,
    };
  });
  const [resolvingAddress, setResolvingAddress] = useState(false);
  const [resolveError, setResolveError] = useState<string | null>(null);

  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [waitingForPin, setWaitingForPin] = useState(false);
  const activeGeoReqRef = useRef<{ abort: () => void } | null>(null);
  const seqRef = useRef(0);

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

  const cancelLookup = useCallback(() => {
    ++seqRef.current;
    if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
    debounceTimerRef.current = null;
    activeGeoReqRef.current?.abort();
    activeGeoReqRef.current = null;
  }, []);

  useEffect(() => cancelLookup, [cancelLookup]);

  const handleMapMoveStart = useCallback(() => {
    cancelLookup();
    setResolvingAddress(false);
    setWaitingForPin(true);
    setResolveError(null);
    setPinMeta({ label: '', address: '', city: null, postalCode: null });
  }, [cancelLookup]);

  const resolveCoordinate = useCallback(
    (coord: LatLng) => {
      handleMapMoveStart();
      const seq = seqRef.current;
      debounceTimerRef.current = setTimeout(() => {
        if (seq !== seqRef.current) return;
        debounceTimerRef.current = null;
        setWaitingForPin(false);
        setResolvingAddress(true);
        setResolveError(null);

        const req = triggerReverseGeocode({ lat: coord.lat, lng: coord.lng });
        activeGeoReqRef.current = req;

        req
          .unwrap()
          .then((res) => {
            if (seq !== seqRef.current) return;
            setPinMeta({
              label: res.shortName || res.address,
              address: res.address,
              city: res.city,
              postalCode: res.postalCode,
            });
          })
          .catch((err: { name?: string; data?: { message?: string } }) => {
            if (seq !== seqRef.current || err?.name === 'AbortError') return;
            setResolveError(err?.data?.message || 'Unable to resolve street name for this pin.');
          })
          .finally(() => {
            if (seq === seqRef.current) setResolvingAddress(false);
          });
      }, 1500);
    },
    [triggerReverseGeocode, handleMapMoveStart],
  );

  const handleStageChange = (nextStage: SpotStage) => {
    cancelLookup();
    setWaitingForPin(false);
    setResolvingAddress(false);
    setResolveError(null);
    setStage(nextStage);
    const nextCoord = initialCoordForStage(nextStage);
    setPinCoord(nextCoord);
    if (nextStage === 'confirm_pickup') {
      setPinMeta({
        label: draft.pickup.label,
        address: draft.pickup.address || draft.pickup.label,
        city: draft.pickup.city ?? null,
        postalCode: draft.pickup.postalCode ?? null,
      });
      if (nextCoord && !draft.pickup.label) resolveCoordinate(nextCoord);
    }
  };

  const handleMapMoveEnd = (coord: LatLng) => {
    if (stage === 'searching_driver') return;
    setPinCoord(coord);
    resolveCoordinate(coord);
  };

  const handleRecenter = () => {
    const target =
      draft.currentLocation && draft.currentLocation.permissionStatus === 'granted'
        ? { lat: draft.currentLocation.lat, lng: draft.currentLocation.lng }
        : initialCoordForStage(stage);
    if (!target) return;
    setPinCoord(target);
    resolveCoordinate(target);
  };

  const commitCurrentSpot = () => {
    if (!pinCoord || waitingForPin || resolvingAddress) return;
    const fallbackLabel = `${pinCoord.lat.toFixed(5)}, ${pinCoord.lng.toFixed(5)}`;
    const patch = {
      label: pinMeta.label.trim() || fallbackLabel,
      address: pinMeta.address.trim() || pinMeta.label.trim() || fallbackLabel,
      city: pinMeta.city,
      postalCode: pinMeta.postalCode,
      lat: pinCoord.lat,
      lng: pinCoord.lng,
      placeId: null,
      isManual: true,
    };

    if (isStopMode && stopIdx !== null) {
      dispatch(updateStop({ index: stopIdx, patch }));
      router.back();
      return;
    }

    if (stage === 'confirm_drop') {
      dispatch(setDestination(patch));
      if (params.returnOnConfirm === 'back') {
        router.back();
      } else {
        handleStageChange('confirm_pickup');
      }
      return;
    }

    if (stage === 'confirm_pickup') {
      dispatch(setPickup(patch));
      if (params.returnOnConfirm === 'back') {
        router.back();
      } else {
        setStage('searching_driver');
      }
    }
  };

  const headerTitle = isStopMode
    ? `Confirm Stop ${(stopIdx ?? 0) + 1}`
    : stage === 'confirm_drop'
      ? 'Confirm Drop Spot'
      : stage === 'confirm_pickup'
        ? 'Confirm Pickup Spot'
        : undefined;

  const handleConfirmCancel = (reason: string) => {
    setCancelError(null);
    setCancelOpen(false);
    handleStageChange('confirm_pickup');
    setSheet({
      title: 'Draft Request Cancelled',
      message: `Local draft cleared (${reason}). Live ride cancellation syncs once ride dispatch API is active.`,
    });
  };

  const routeCoords = useMemo(
    () => (draft.routeSummary?.polyline ? decodePolyline(draft.routeSummary.polyline) : []),
    [draft.routeSummary?.polyline],
  );

  const pickupPoint =
    typeof draft.pickup.lat === 'number' && typeof draft.pickup.lng === 'number'
      ? { lat: draft.pickup.lat, lng: draft.pickup.lng }
      : null;
  const dropPoint =
    typeof draft.destination.lat === 'number' && typeof draft.destination.lng === 'number'
      ? { lat: draft.destination.lat, lng: draft.destination.lng }
      : null;

  if (!pinCoord) {
    return (
      <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]}>
        <CustomHeader title="Choose a location" onBack={() => router.back()} />
        <CustomButton label="Search for a place" onPress={() => router.replace({
          pathname: '/(customer)/choose-destination',
          params: { field: stage === 'confirm_pickup' ? 'pickup' : 'destination' },
        } as Href)} />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]}>
      {headerTitle ? (
        <CustomHeader
          title={headerTitle}
          elevated
          align="left"
          onBack={() => {
            if (stage === 'confirm_pickup' && initialStage === 'confirm_drop' && !isStopMode) {
              handleStageChange('confirm_drop');
            } else {
              router.back();
            }
          }}
        />
      ) : null}

      <View style={styles.mapWrap}>
        {stage === 'searching_driver' ? (
          <InteractiveMap
            center={pickupPoint ?? pinCoord}
            pickup={pickupPoint}
            destination={dropPoint}
            stops={draft.stops
              .filter((s): s is typeof s & { lat: number; lng: number } => typeof s.lat === 'number' && typeof s.lng === 'number')
              .map((s) => ({ lat: s.lat, lng: s.lng }))}
            routeCoordinates={routeCoords}
            fitBoundsPaddingBottom={56}
          />
        ) : (
          <InteractiveMap
            center={pinCoord}
            zoom={16}
            currentLocation={
              draft.currentLocation?.permissionStatus === 'granted'
                ? { lat: draft.currentLocation.lat, lng: draft.currentLocation.lng }
                : null
            }
            fixedCenterPin={stage === 'confirm_pickup' ? 'pickup' : 'drop'}
            onMapMoveStart={handleMapMoveStart}
            onMapMoveEnd={handleMapMoveEnd}
            onRecenter={handleRecenter}
            errorMessage={resolveError}
            onRetry={() => resolveCoordinate(pinCoord)}
          />
        )}
      </View>

      <View
        style={[
          styles.bottomSheet,
          activeRide && styles.activeSheetReset,
          { backgroundColor: colors.surface, borderTopColor: colors.border },
        ]}
      >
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
            onPressEditPickup={() => handleStageChange('confirm_pickup')}
            onPressEditDrop={() => handleStageChange('confirm_drop')}
            onPressChangePayment={() => router.push('/(customer)/payment-options' as Href)}
            onPressCancelRide={() => setCancelOpen(true)}
          />
        ) : stage === 'confirm_drop' ? (
          <>
            <Text style={[styles.sheetTitle, { color: colors.textPrimary }]}>
              {isStopMode ? `Select Stop ${(stopIdx ?? 0) + 1} location` : 'Select Drop location'}
            </Text>
            <View style={[styles.divider, { backgroundColor: colors.border }]} />
            <View style={styles.addressRow}>
              <View style={styles.addressTextCol}>
                {waitingForPin || resolvingAddress ? (
                  <AddressSkeleton />
                ) : (
                  <Text style={[styles.addressText, { color: colors.textPrimary }]} numberOfLines={2}>
                    {pinMeta.address.trim() ||
                      pinMeta.label.trim() ||
                      `Pinned at ${pinCoord.lat.toFixed(5)}, ${pinCoord.lng.toFixed(5)}`}
                  </Text>
                )}
              </View>
              <Pressable
                onPress={() => router.push('/(customer)/choose-destination' as Href)}
                accessibilityLabel="Search drop location"
                style={[styles.searchCircle, { backgroundColor: colors.surfaceSunken }]}
              >
                <Ionicons name="search-outline" size={20} color={colors.textPrimary} />
              </Pressable>
            </View>
            <CustomButton
              label={isStopMode ? 'Confirm Stop' : 'Confirm Drop'}
              disabled={waitingForPin || resolvingAddress} onPress={commitCurrentSpot}
            />
          </>
        ) : stage === 'confirm_pickup' ? (
          <>
            <Text style={[styles.sheetTitle, { color: colors.textPrimary }]}>
              Double check pickup point
            </Text>
            <View style={[styles.divider, { backgroundColor: colors.border }]} />
            {waitingForPin || resolvingAddress ? (
              <AddressSkeleton />
            ) : (
              <Text style={[styles.addressText, { color: colors.textPrimary }]} numberOfLines={2}>
                {pinMeta.address.trim() ||
                  pinMeta.label.trim() ||
                  `Pinned at ${pinCoord.lat.toFixed(5)}, ${pinCoord.lng.toFixed(5)}`}
              </Text>
            )}
            <CustomButton label="Confirm Pickup" disabled={waitingForPin || resolvingAddress} onPress={commitCurrentSpot} />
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

            <Pressable onPress={() => setCancelOpen(true)} style={styles.cancelLink}>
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
  addressTextCol: {
    flex: 1,
  },
  skeleton: { height: 42, justifyContent: 'center', gap: 8 },
  line: { height: 11, borderRadius: 6 },
  addressText: {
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

function AddressSkeleton() {
  const { colors } = useAppTheme();
  const opacity = useRef(new Animated.Value(0.45)).current;
  useEffect(() => {
    const pulse = Animated.loop(Animated.sequence(
      [1, 0.45].map(toValue => Animated.timing(opacity, {
        toValue, duration: 650, useNativeDriver: true, isInteraction: false,
      })),
    ));
    pulse.start();
    return () => pulse.stop();
  }, [opacity]);

  return (
    <Animated.View accessible accessibilityLabel="Finding address" accessibilityRole="progressbar"
      style={[styles.skeleton, { opacity }]}>
      <View style={[styles.line, { width: '82%', backgroundColor: colors.borderStrong }]} />
      <View style={[styles.line, { width: '56%', backgroundColor: colors.borderStrong }]} />
    </Animated.View>
  );
}
