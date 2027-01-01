import { useAndroidBack } from '../../navigation/useAndroidBack';
import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, Animated, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { rideError, ridesApi } from '../../services/api/ridesApi';
import { CustomButton } from '../../components/CustomButton';
import { CustomHeader } from '../../components/CustomHeader';
import { InteractiveMap } from '../../components/map/InteractiveMap';
import { useLazyReverseGeocodeQuery } from '../../services/api/mapsApi';
import { useAppDispatch, useAppSelector } from '../../store';
import { setDestination, setPickup, updateStop } from '../../store/slices/bookingDraftSlice';
import { radii, shadows, spacing, typography } from '../../theme';
import { useAppTheme } from '../../theme/ThemeContext';
import { type LatLng } from '../../utils/maps';

type SpotStage = 'confirm_drop' | 'confirm_pickup';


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
      : 'confirm_drop';

  const [stage, setStage] = useState<SpotStage>(initialStage);
  const [requestRide, requestState] = ridesApi.useRideActionMutation();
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
            const street = stage === 'confirm_pickup' ? res.pickupAddress : undefined;
            setPinMeta({
              label: street || res.shortName || res.address,
              address: street || res.address,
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
    [triggerReverseGeocode, handleMapMoveStart, stage],
  );

  const handleStageChange = (nextStage: SpotStage) => {
    cancelLookup();
    setWaitingForPin(false);
    setResolvingAddress(false);
    setResolveError(null);
    setStage(nextStage);
    const nextCoord = initialCoordForStage(nextStage);
    setPinCoord(nextCoord);
    if (nextStage === 'confirm_drop') {
      setPinMeta({
        label: draft.destination.label, address: draft.destination.address || draft.destination.label,
        city: draft.destination.city ?? null, postalCode: draft.destination.postalCode ?? null,
      });
    } else if (nextStage === 'confirm_pickup') {
      setPinMeta({
        label: draft.pickup.label,
        address: draft.pickup.address || draft.pickup.label,
        city: draft.pickup.city ?? null,
        postalCode: draft.pickup.postalCode ?? null,
      });
      if (nextCoord && !draft.pickup.label) resolveCoordinate(nextCoord);
    }
  };

  useAndroidBack(() => {
    if (requestState.isLoading) return true;
    if (stage !== 'confirm_pickup' || initialStage !== 'confirm_drop' || isStopMode) return false;
    handleStageChange('confirm_drop');
    return true;
  });

  const handleMapMoveEnd = (coord: LatLng) => {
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

  const commitCurrentSpot = async () => {
    if (!pinCoord || waitingForPin || resolvingAddress || requestState.isLoading) return;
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
        if (requestState.isLoading) return;
        if (draft.scheduledAtLabel || draft.paymentMethod !== 'cash') {
          Alert.alert('Immediate cash rides only', 'Choose cash and remove the scheduled time before requesting a ride.');
          return;
        }
        try {
          await requestRide({ path: 'request', body: {
            pickup: patch, destination: draft.destination,
            stops: draft.stops.filter(stop => stop.label.trim()), vehicle: draft.selectedVehicle,
          } }).unwrap();
          dispatch(ridesApi.endpoints.rideState.initiate(undefined, { subscribe: false, forceRefetch: true }));
          router.dismissTo('/(customer)/home' as Href);
        } catch (error) {
          Alert.alert('Ride request', rideError(error));
        }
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
            if (requestState.isLoading) return;
            if (stage === 'confirm_pickup' && initialStage === 'confirm_drop' && !isStopMode) {
              handleStageChange('confirm_drop');
            } else {
              router.back();
            }
          }}
        />
      ) : null}

      <View style={styles.mapWrap}>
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
      </View>

      <View
        style={[
          styles.bottomSheet,
          { backgroundColor: colors.surface, borderTopColor: colors.border },
        ]}
      >
        {stage === 'confirm_drop' ? (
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
                onPress={() => router.navigate('/(customer)/choose-destination' as Href)}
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
        ) : (
          <>
            <Text style={[styles.sheetTitle, { color: colors.textPrimary }]}>
              {!draft.pickup.isManual && pinCoord.lat === draft.currentLocation?.lat &&
                pinCoord.lng === draft.currentLocation?.lng ? 'Current Location' : 'Confirm pickup point'}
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
            <CustomButton label={params.returnOnConfirm === 'back' ? 'Confirm Pickup' : 'Request ride now'} loading={requestState.isLoading} disabled={waitingForPin || resolvingAddress} onPress={commitCurrentSpot} />
          </>
        )}
      </View>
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
