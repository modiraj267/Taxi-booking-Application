import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AvailabilitySheet } from '../../components/AvailabilitySheet';
import { CustomButton } from '../../components/CustomButton';
import { CustomHeader } from '../../components/CustomHeader';
import { InteractiveMap } from '../../components/map/InteractiveMap';
import { VehicleCard } from '../../components/VehicleCard';
import { ridesApi } from '../../services/api/ridesApi';
import { useAppDispatch, useAppSelector } from '../../store';
import {
  setPromoCode,
  setRouteSummary,
  setScheduledAtLabel,
  setSelectedVehicle,
} from '../../store/slices/bookingDraftSlice';
import { radii, shadows, spacing, typography } from '../../theme';
import { useAppTheme } from '../../theme/ThemeContext';
import {
  decodePolyline,
  formatDistanceKm,
  formatDurationMin,
  type LatLng,
} from '../../utils/maps';

const AUTO_IMG = require('../../assets/images/local-ride-auto.png');

export function ChooseRideScreen() {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const params = useLocalSearchParams<{ mode?: string }>();
  const { colors } = useAppTheme();
  const draft = useAppSelector((s) => s.bookingDraft);
  const [estimateRide] = ridesApi.useEstimateRideMutation();

  const [scheduleMode, setScheduleMode] = useState(
    params.mode === 'schedule' || Boolean(draft.scheduledAtLabel),
  );
  const [promoModalOpen, setPromoModalOpen] = useState(false);
  const [promoInput, setPromoInput] = useState(draft.promoCode ?? '');
  const [scheduleModalOpen, setScheduleModalOpen] = useState(false);
  const [scheduleInput, setScheduleInput] = useState(draft.scheduledAtLabel ?? '');
  const [sheet, setSheet] = useState<{ title: string; message: string } | null>(null);
  const [routeLoading, setRouteLoading] = useState(false);
  const [routeError, setRouteError] = useState<string | null>(null);

  const pickupPoint = useMemo<LatLng | null>(() => {
    if (typeof draft.pickup.lat === 'number' && typeof draft.pickup.lng === 'number') {
      return { lat: draft.pickup.lat, lng: draft.pickup.lng };
    }
    if (draft.currentLocation) {
      return { lat: draft.currentLocation.lat, lng: draft.currentLocation.lng };
    }
    return null;
  }, [draft.currentLocation, draft.pickup.lat, draft.pickup.lng]);

  const dropPoint = useMemo<LatLng | null>(() => {
    if (typeof draft.destination.lat === 'number' && typeof draft.destination.lng === 'number') {
      return { lat: draft.destination.lat, lng: draft.destination.lng };
    }
    return null;
  }, [draft.destination.lat, draft.destination.lng]);

  const validStops = useMemo<LatLng[]>(
    () =>
      draft.stops
        .filter(
          (s): s is typeof s & { lat: number; lng: number } =>
            typeof s.lat === 'number' && typeof s.lng === 'number',
        )
        .slice(0, 5)
        .map((s) => ({ lat: s.lat, lng: s.lng })),
    [draft.stops],
  );

  const routeKey = useMemo(() => {
    if (!pickupPoint || !dropPoint) return '';
    return [pickupPoint, ...validStops, dropPoint]
      .map((p) => `${p.lat.toFixed(5)},${p.lng.toFixed(5)}`)
      .join(';');
  }, [pickupPoint, dropPoint, validStops]);

  const inFlight = useRef<ReturnType<typeof estimateRide> | undefined>(undefined);
  const fetchRoute = useCallback(async () => {
    if (!pickupPoint || !dropPoint || !routeKey) return;
    setRouteLoading(true);
    setRouteError(null);
    inFlight.current?.abort();
    const request = estimateRide({ origin: pickupPoint, destination: dropPoint, stops: validStops });
    inFlight.current = request;
    try {
      const res = await request.unwrap();
      if (inFlight.current !== request) return;
      dispatch(
        setRouteSummary({
          distanceMeters: res.distanceMeters,
          durationSeconds: res.durationSeconds,
          polyline: res.polyline,
          routeKey,
          fares: res.fares,
        }),
      );
    } catch (err) {
      if (inFlight.current !== request) return;
      const apiErr = err as { status?: number | string; data?: { message?: string } };
      setRouteError(
        apiErr?.status === 'FETCH_ERROR'
          ? 'Offline or network error while calculating route.'
          : apiErr?.data?.message || 'Unable to calculate driving route.',
      );
    } finally {
      if (inFlight.current === request) {
        inFlight.current = undefined;
        setRouteLoading(false);
      }
    }
  }, [dispatch, dropPoint, estimateRide, pickupPoint, routeKey, validStops]);

  useEffect(() => {
    if (routeKey && (draft.routeSummary?.routeKey !== routeKey || !draft.routeSummary?.fares)) {
      void fetchRoute();
    } else {
      setRouteLoading(false);
      setRouteError(null);
    }
    return () => {
      inFlight.current?.abort();
      inFlight.current = undefined;
    };
  }, [draft.routeSummary?.fares, draft.routeSummary?.routeKey, fetchRoute, routeKey]);

  const routeCoordinates = useMemo(
    () => (draft.routeSummary?.polyline ? decodePolyline(draft.routeSummary.polyline) : []),
    [draft.routeSummary?.polyline],
  );

  const distanceText = draft.routeSummary
    ? formatDistanceKm(draft.routeSummary.distanceMeters)
    : '-- km';
  const durationText = draft.routeSummary
    ? formatDurationMin(draft.routeSummary.durationSeconds)
    : '-- min';
  const autoFare = draft.routeSummary?.fares?.auto;
  const carFare = draft.routeSummary?.fares?.car;
  const selectedFare = draft.selectedVehicle === 'auto' ? autoFare : carFare;
  const formatFare = (fare?: { total: number }) =>
    routeLoading ? 'Calculating…' : fare ? `₹${fare.total}` : routeError ? 'Fare unavailable' : 'Fare --';

  const applyScheduleSlot = () => {
    const trimmed = scheduleInput.trim();
    dispatch(setScheduledAtLabel(trimmed || 'Schedule time selected'));
    setScheduleMode(true);
    setScheduleModalOpen(false);
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]}>
      <CustomHeader
        title="Choose a Ride"
        elevated
        align="left"
        onBack={() => router.back()}
        rightAction={
          <Pressable
            onPress={() =>
              router.push({
                pathname: '/(customer)/confirm-spot',
                params: { stage: 'confirm_drop', returnOnConfirm: 'back' },
              } as Href)
            }
            style={[styles.locateHeaderBtn, { backgroundColor: colors.surfaceSunken }]}
            accessibilityLabel="Adjust route pins"
          >
            <Ionicons name="locate" size={18} color={colors.accentDark} />
          </Pressable>
        }
      />

      <View style={styles.mapWrap}>
        {pickupPoint || dropPoint ? <InteractiveMap
          center={pickupPoint ?? dropPoint!}
          currentLocation={draft.currentLocation?.permissionStatus === 'granted' ? draft.currentLocation : null}
          pickup={pickupPoint}
          destination={dropPoint}
          stops={validStops}
          routeCoordinates={routeCoordinates}
          fitBoundsPaddingBottom={56}
          loading={routeLoading}
          errorMessage={routeError}
          onRetry={() => void fetchRoute()}
          showLocationControl
          onRecenter={draft.currentLocation?.permissionStatus === 'granted' ? undefined : () =>
            router.push({
              pathname: '/(customer)/confirm-spot',
              params: { stage: 'confirm_pickup', returnOnConfirm: 'back' },
            } as Href)
          }
        /> : (
          <CustomButton label="Choose pickup and destination"
            onPress={() => router.navigate('/(customer)/choose-destination' as Href)} />
        )}

        {draft.routeSummary ? (
          <View
            style={[
              styles.routeMetricsPill,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <Ionicons name="navigate" size={14} color={colors.accentDark} />
            <Text style={[styles.routeMetricsText, { color: colors.textPrimary }]}>
              {`${distanceText} • ${durationText}`}
            </Text>
          </View>
        ) : !pickupPoint || !dropPoint ? (
          <Pressable
            onPress={() => router.navigate('/(customer)/choose-destination' as Href)}
            style={[
              styles.routeMetricsPill,
              { backgroundColor: colors.surface, borderColor: colors.accentBorder },
            ]}
          >
            <Ionicons name="location-outline" size={14} color={colors.accentDark} />
            <Text style={[styles.routeMetricsText, { color: colors.accentDark }]}>
              Select pickup & destination to view route
            </Text>
          </Pressable>
        ) : routeLoading ? (
          <View
            style={[
              styles.routeMetricsPill,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <ActivityIndicator size="small" color={colors.accentDark} />
            <Text style={[styles.routeMetricsText, { color: colors.textSecondary }]}>
              Calculating route…
            </Text>
          </View>
        ) : null}
      </View>

      <View style={[styles.bottomArea, { backgroundColor: colors.surface }]}>
        <ScrollView contentContainerStyle={styles.vehiclesWrap} showsVerticalScrollIndicator={false}>
          <VehicleCard
            title="Auto"
            seatsLabel="3 seats"
            fareLabel={formatFare(autoFare)}
            etaLabel={draft.routeSummary ? `${durationText} • ${distanceText}` : 'ETA --'}
            selected={draft.selectedVehicle === 'auto'}
            imageSource={AUTO_IMG}
            onPress={() => dispatch(setSelectedVehicle('auto'))}
          />
          <VehicleCard
            title="Car"
            seatsLabel="4 seats"
            fareLabel={formatFare(carFare)}
            etaLabel={draft.routeSummary ? `${durationText} • ${distanceText}` : 'ETA --'}
            selected={draft.selectedVehicle === 'car'}
            fallbackIcon="car-sport"
            onPress={() => dispatch(setSelectedVehicle('car'))}
          />
        </ScrollView>

        <View style={[styles.optionsBlock, { borderTopColor: colors.border }]}>
          <Pressable
            onPress={() => setPromoModalOpen(true)}
            style={[styles.optionRow, { borderBottomColor: colors.border }]}
          >
            <View style={styles.optionLeft}>
              <Ionicons name="pricetag" size={18} color={colors.accentDark} />
              <Text style={[styles.optionTitle, { color: colors.textPrimary }]}>
                {draft.promoCode ? draft.promoCode : 'Promo Code'}
              </Text>
              <Text style={[styles.optionSub, { color: colors.textSecondary }]}>
                {draft.promoCode ? 'draft entered' : 'validation API pending'}
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={colors.textSecondary} />
          </Pressable>

          <Pressable
            onPress={() =>
              router.push({
                pathname: '/(customer)/payment-options',
                params: { returnTo: 'choose-ride' },
              } as Href)
            }
            style={styles.optionRow}
          >
            <View style={styles.optionLeft}>
              <View style={[styles.cashCircle, { backgroundColor: colors.success }]}>
                <Text style={styles.rupeeText}>₹</Text>
              </View>
              <Text style={[styles.optionTitle, { color: colors.textPrimary }]}>
                {draft.paymentLabel}
              </Text>
            </View>
            <Ionicons name="chevron-down" size={18} color={colors.textSecondary} />
          </Pressable>

          {scheduleMode ? (
            <View style={styles.scheduleFooter}>
              <Pressable
                onPress={() => setScheduleModalOpen(true)}
                accessibilityRole="button"
                accessibilityLabel="Press here to Schedule a ride"
                style={({ pressed }) => [
                  styles.schedulePill,
                  {
                    backgroundColor: colors.surface,
                    borderColor: colors.accentDark,
                  },
                  pressed && { opacity: 0.85 },
                ]}
              >
                <Text style={[styles.schedulePillTitle, { color: colors.accentDark }]}>
                  Press here to Schedule a ride
                </Text>
                <Text style={[styles.schedulePillSub, { color: colors.accentDark }]}>
                  {draft.scheduledAtLabel ?? 'Tap to select date & time'}
                </Text>
              </Pressable>
              <Pressable
                onPress={() => {
                  setScheduleMode(false);
                  dispatch(setScheduledAtLabel(null));
                }}
                accessibilityLabel="Switch back to immediate ride"
                style={[styles.calendarFab, { backgroundColor: colors.accentDark }]}
              >
                <Ionicons name="calendar-outline" size={22} color="#FFFFFF" />
              </Pressable>
            </View>
          ) : (
            <View style={styles.scheduleFooter}>
              <View style={{ flex: 1 }}>
                <CustomButton
                  label={selectedFare ? `Confirm Request · ₹${selectedFare.total}` : 'Confirm Request'}
                  disabled={routeLoading || !pickupPoint || !dropPoint}
                  onPress={() =>
                    router.push({
                      pathname: '/(customer)/confirm-spot',
                      params: { stage: 'confirm_pickup' },
                    } as Href)
                  }
                />
              </View>
              <Pressable
                onPress={() => setScheduleModalOpen(true)}
                accessibilityLabel="Schedule a ride"
                style={[
                  styles.calendarFab,
                  {
                    backgroundColor: colors.surfaceSunken,
                    borderWidth: 1,
                    borderColor: colors.borderStrong,
                  },
                ]}
              >
                <Ionicons name="calendar-outline" size={22} color={colors.accentDark} />
              </Pressable>
            </View>
          )}
        </View>
      </View>

      <Modal visible={promoModalOpen} transparent animationType="fade" onRequestClose={() => setPromoModalOpen(false)}>
        <Pressable style={[styles.backdrop, { backgroundColor: colors.overlay }]} onPress={() => setPromoModalOpen(false)}>
          <Pressable style={[styles.modalCard, { backgroundColor: colors.surface, borderColor: colors.border }]} onPress={(e) => e.stopPropagation()}>
            <Text style={[styles.modalTitle, { color: colors.textPrimary }]}>Apply Promo Code</Text>
            <TextInput
              value={promoInput}
              onChangeText={setPromoInput}
              placeholder="Enter promo code"
              placeholderTextColor={colors.textMuted}
              autoCapitalize="characters"
              style={[styles.modalInput, { color: colors.textPrimary, borderColor: colors.borderStrong, backgroundColor: colors.surfaceSunken }]}
            />
            <CustomButton
              label="Save Draft Code"
              onPress={() => {
                dispatch(setPromoCode(promoInput.trim() || null));
                setPromoModalOpen(false);
                if (promoInput.trim()) {
                  setSheet({
                    title: 'Promo Validation Pending',
                    message: 'Promo verification will run against the backend once ride pricing launches.',
                  });
                }
              }}
            />
          </Pressable>
        </Pressable>
      </Modal>

      <Modal visible={scheduleModalOpen} transparent animationType="fade" onRequestClose={() => setScheduleModalOpen(false)}>
        <Pressable style={[styles.backdrop, { backgroundColor: colors.overlay }]} onPress={() => setScheduleModalOpen(false)}>
          <Pressable style={[styles.modalCard, { backgroundColor: colors.surface, borderColor: colors.border }]} onPress={(e) => e.stopPropagation()}>
            <Text style={[styles.modalTitle, { color: colors.textPrimary }]}>Schedule Pickup Time</Text>
            <TextInput
              value={scheduleInput}
              onChangeText={setScheduleInput}
              placeholder="e.g. Tomorrow, 10:20 AM"
              placeholderTextColor={colors.textMuted}
              style={[styles.modalInput, { color: colors.textPrimary, borderColor: colors.borderStrong, backgroundColor: colors.surfaceSunken }]}
            />
            <CustomButton label="Set Schedule Time" onPress={applyScheduleSlot} />
          </Pressable>
        </Pressable>
      </Modal>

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
  locateHeaderBtn: {
    width: 36,
    height: 36,
    borderRadius: radii.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  mapWrap: {
    flex: 1,
    minHeight: 200,
    position: 'relative',
  },
  routeMetricsPill: {
    position: 'absolute',
    bottom: spacing.lg,
    left: spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: spacing.md,
    paddingVertical: 7,
    borderRadius: radii.pill,
    borderWidth: StyleSheet.hairlineWidth,
    ...shadows.card,
  },
  routeMetricsText: {
    fontSize: 12,
    fontWeight: '700',
  },
  bottomArea: {
    borderTopLeftRadius: radii.sheet,
    borderTopRightRadius: radii.sheet,
    ...shadows.navBar,
  },
  vehiclesWrap: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
    paddingBottom: spacing.md,
    gap: spacing.md,
    maxHeight: 224,
  },
  optionsBlock: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.lg,
  },
  optionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  optionLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  optionTitle: {
    ...typography.cardTitle,
    fontWeight: '700',
  },
  optionSub: {
    ...typography.meta,
  },
  cashCircle: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rupeeText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  scheduleFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    marginTop: spacing.sm,
  },
  schedulePill: {
    flex: 1,
    minHeight: 52,
    borderRadius: radii.pill,
    borderWidth: 1.4,
    paddingHorizontal: spacing.lg,
    paddingVertical: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  schedulePillTitle: {
    fontSize: 13,
    fontWeight: '700',
  },
  schedulePillSub: {
    fontSize: 11,
    fontWeight: '500',
    marginTop: 1,
  },
  calendarFab: {
    width: 50,
    height: 50,
    borderRadius: radii.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
  backdrop: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xl,
  },
  modalCard: {
    width: '100%',
    borderRadius: radii.card,
    padding: spacing.xl,
    gap: spacing.md,
    borderWidth: 1,
  },
  modalTitle: {
    ...typography.sectionHeading,
  },
  modalInput: {
    minHeight: 48,
    borderRadius: radii.control,
    borderWidth: 1,
    paddingHorizontal: spacing.md,
    ...typography.body,
  },
});
