import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, SafeAreaView, StyleSheet, Text, View } from 'react-native';
import { AvailabilitySheet } from '../../components/AvailabilitySheet';
import { CustomButton } from '../../components/CustomButton';
import { CustomHeader } from '../../components/CustomHeader';
import { OsmMapView } from '../../components/map/OsmMapView';
import { CancelRideSheet } from '../../components/ride/CancelRideSheet';
import { appConfig } from '../../config/env';
import { useUserLocation } from '../../hooks/useUserLocation';
import { useLazyReverseGeocodeQuery } from '../../services/api/mapsApi';
import { useAppDispatch, useAppSelector } from '../../store';
import { setDestination, setPickup } from '../../store/slices/bookingDraftSlice';
import { radii, shadows, spacing, typography } from '../../theme';
import { useAppTheme } from '../../theme/ThemeContext';
import { haversineMeters, type LatLng } from '../../utils/geo';

type SpotStage = 'confirm_drop' | 'confirm_pickup' | 'searching_driver';

export function ConfirmSpotScreen() {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const params = useLocalSearchParams<{ stage?: string }>();
  const { colors } = useAppTheme();
  const draft = useAppSelector((s) => s.bookingDraft);
  const { coords: gpsCoords, refresh: refreshGps } = useUserLocation(false);
  const [reverseGeocode] = useLazyReverseGeocodeQuery();

  const initialStage: SpotStage =
    params.stage === 'confirm_pickup'
      ? 'confirm_pickup'
      : params.stage === 'searching_driver'
        ? 'searching_driver'
        : 'confirm_drop';

  const [stage, setStage] = useState<SpotStage>(initialStage);
  const [resolving, setResolving] = useState(false);
  const [resolvedAddress, setResolvedAddress] = useState<string | null>(null);
  const [resolvedShortName, setResolvedShortName] = useState<string | null>(null);
  const [resolvedCity, setResolvedCity] = useState<string | null>(null);
  const [pinCoord, setPinCoord] = useState<LatLng>(() => {
    if (initialStage === 'confirm_drop' && draft.destination.lat !== null && draft.destination.lng !== null) {
      return { lat: draft.destination.lat, lng: draft.destination.lng };
    }
    if (draft.pickup.lat !== null && draft.pickup.lng !== null) {
      return { lat: draft.pickup.lat, lng: draft.pickup.lng };
    }
    return gpsCoords ?? appConfig.defaultLocation;
  });

  const lastGeocodedRef = useRef<LatLng | null>(null);
  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [cancelOpen, setCancelOpen] = useState(false);
  const [cancelError, setCancelError] = useState<string | null>(null);
  const [sheet, setSheet] = useState<{ title: string; message: string } | null>(null);

  const handleRegionSettled = useCallback(
    (coord: LatLng) => {
      setPinCoord(coord);
      const last = lastGeocodedRef.current;
      // Skip redundant reverse-geocode requests for tiny pin shifts (< 15m).
      if (last && haversineMeters(last, coord) < 15) return;

      if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = setTimeout(async () => {
        setResolving(true);
        try {
          const res = await reverseGeocode({ lat: coord.lat, lng: coord.lng }).unwrap();
          lastGeocodedRef.current = coord;
          setResolvedAddress(res.address);
          setResolvedShortName(res.shortName);
          setResolvedCity(res.city);
        } catch {
          setResolvedAddress(`${coord.lat.toFixed(5)}, ${coord.lng.toFixed(5)}`);
          setResolvedShortName('Pinned Location');
          setResolvedCity(null);
        } finally {
          setResolving(false);
        }
      }, 400);
    },
    [reverseGeocode],
  );

  const handleRecenter = async () => {
    const pos = await refreshGps();
    if (pos) {
      handleRegionSettled(pos);
    }
  };

  const confirmDrop = () => {
    dispatch(
      setDestination({
        label: resolvedShortName ?? (draft.destination.label.trim() || 'Pinned Drop'),
        address: resolvedAddress ?? draft.destination.address,
        city: resolvedCity ?? draft.destination.city,
        lat: pinCoord.lat,
        lng: pinCoord.lng,
      }),
    );
    if (draft.pickup.lat !== null && draft.pickup.lng !== null) {
      setPinCoord({ lat: draft.pickup.lat, lng: draft.pickup.lng });
      setResolvedAddress(draft.pickup.address ?? null);
      setResolvedShortName(draft.pickup.label || null);
    }
    setStage('confirm_pickup');
  };

  const confirmPickup = () => {
    dispatch(
      setPickup({
        label: resolvedShortName ?? (draft.pickup.label.trim() || 'Pinned Pickup'),
        address: resolvedAddress ?? draft.pickup.address,
        city: resolvedCity ?? draft.pickup.city,
        lat: pinCoord.lat,
        lng: pinCoord.lng,
      }),
    );
    if (draft.destination.lat !== null && draft.destination.lng !== null) {
      router.push('/(customer)/choose-ride' as Href);
    } else {
      setStage('confirm_drop');
    }
  };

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

  const pickupLatLng =
    draft.pickup.lat !== null && draft.pickup.lng !== null
      ? { lat: draft.pickup.lat, lng: draft.pickup.lng, title: 'Pickup' }
      : null;
  const dropLatLng =
    draft.destination.lat !== null && draft.destination.lng !== null
      ? { lat: draft.destination.lat, lng: draft.destination.lng, title: 'Drop' }
      : null;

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
        {stage === 'searching_driver' ? (
          <OsmMapView
            interactive
            fitToRoute
            routePolyline={draft.routePolyline}
            pickup={pickupLatLng}
            drop={dropLatLng}
          />
        ) : (
          <OsmMapView
            interactive
            center={pinCoord}
            showCenterPin
            centerPinVariant={stage === 'confirm_drop' ? 'drop' : 'pickup'}
            centerPinLabel={stage === 'confirm_drop' ? 'Drop Here' : 'Pickup Here'}
            loading={resolving}
            onRegionSettled={handleRegionSettled}
            onRecenter={() => void handleRecenter()}
          />
        )}
      </View>

      <View style={[styles.bottomSheet, { backgroundColor: colors.surface, borderTopColor: colors.border }]}>
        {stage === 'confirm_drop' ? (
          <>
            <Text style={[styles.sheetTitle, { color: colors.textPrimary }]}>
              Select Drop location
            </Text>
            <View style={[styles.divider, { backgroundColor: colors.border }]} />
            <View style={styles.addressRow}>
              <View style={{ flex: 1, gap: 4 }}>
                {resolving ? (
                  <View style={styles.resolvingRow}>
                    <ActivityIndicator size="small" color={colors.accentDark} />
                    <Text style={[styles.addressSub, { color: colors.textSecondary }]}>
                      Fetching street address…
                    </Text>
                  </View>
                ) : (
                  <Text style={[styles.addressText, { color: colors.textPrimary }]} numberOfLines={2}>
                    {resolvedAddress || draft.destination.label.trim() || 'Move the map to place the drop pin'}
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
            <CustomButton label="Confirm Drop" onPress={confirmDrop} disabled={resolving} />
          </>
        ) : stage === 'confirm_pickup' ? (
          <>
            <Text style={[styles.sheetTitle, { color: colors.textPrimary }]}>
              Double check pickup point
            </Text>
            <View style={[styles.divider, { backgroundColor: colors.border }]} />
            {resolving ? (
              <View style={styles.resolvingRow}>
                <ActivityIndicator size="small" color={colors.accentDark} />
                <Text style={[styles.addressSub, { color: colors.textSecondary }]}>
                  Fetching street address…
                </Text>
              </View>
            ) : (
              <Text style={[styles.addressText, { color: colors.textPrimary }]} numberOfLines={2}>
                {resolvedAddress || draft.pickup.label.trim() || 'Move the map to place the pickup pin'}
              </Text>
            )}
            <CustomButton label="Confirm Pickup" onPress={confirmPickup} disabled={resolving} />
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
              <View style={[styles.pulseOuter, { backgroundColor: colors.accentSoft }]}>
                <View style={[styles.pulseInner, { backgroundColor: colors.accentDark }]}>
                  <Ionicons name="location-outline" size={26} color="#FFFFFF" />
                </View>
              </View>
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
  resolvingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  addressSub: {
    ...typography.caption,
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
  },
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
