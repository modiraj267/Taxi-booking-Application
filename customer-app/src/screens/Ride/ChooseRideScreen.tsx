import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { useEffect, useState } from 'react';
import {
  Modal,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { AvailabilitySheet } from '../../components/AvailabilitySheet';
import { CustomButton } from '../../components/CustomButton';
import { CustomHeader } from '../../components/CustomHeader';
import { OsmMapView } from '../../components/map/OsmMapView';
import { VehicleCard } from '../../components/VehicleCard';
import { useNearbyDriversSocket } from '../../hooks/useNearbyDriversSocket';
import { useScreenFocused } from '../../hooks/useScreenFocused';
import { useComputeRouteMutation } from '../../services/api/mapsApi';
import { useAppDispatch, useAppSelector } from '../../store';
import {
  setPromoCode,
  setRouteSummary,
  setScheduledAtLabel,
  setSelectedVehicle,
  type VehicleTypeKey,
} from '../../store/slices/bookingDraftSlice';
import { radii, shadows, spacing, typography } from '../../theme';
import { useAppTheme } from '../../theme/ThemeContext';
import { formatDistanceLabel, formatDurationLabel } from '../../utils/geo';

const AUTO_IMG = require('../../assets/images/local-ride-auto.png');

const VEHICLES: Array<{
  key: VehicleTypeKey;
  title: string;
  seatsLabel: string;
  icon?: keyof typeof Ionicons.glyphMap;
  useAutoImg?: boolean;
}> = [
  { key: 'BIKE', title: 'Bike', seatsLabel: '1 seat', icon: 'bicycle' },
  { key: 'AUTO', title: 'Auto', seatsLabel: '3 seats', useAutoImg: true },
  { key: 'MINI', title: 'Mini', seatsLabel: '4 seats', icon: 'car' },
  { key: 'SEDAN', title: 'Sedan', seatsLabel: '4 seats', icon: 'car-sport' },
  { key: 'SUV', title: 'SUV', seatsLabel: '6 seats', icon: 'bus-outline' },
];

export function ChooseRideScreen() {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const isFocused = useScreenFocused();
  const params = useLocalSearchParams<{ mode?: string }>();
  const { colors } = useAppTheme();
  const draft = useAppSelector((s) => s.bookingDraft);
  const [computeRoute, { isLoading: routeLoading }] = useComputeRouteMutation();

  const [scheduleMode, setScheduleMode] = useState(
    params.mode === 'schedule' || Boolean(draft.scheduledAtLabel),
  );
  const [promoModalOpen, setPromoModalOpen] = useState(false);
  const [promoInput, setPromoInput] = useState(draft.promoCode ?? '');
  const [scheduleModalOpen, setScheduleModalOpen] = useState(false);
  const [scheduleInput, setScheduleInput] = useState(draft.scheduledAtLabel ?? '');
  const [sheet, setSheet] = useState<{ title: string; message: string } | null>(null);

  const pickupCoord =
    draft.pickup.lat !== null && draft.pickup.lng !== null
      ? { lat: draft.pickup.lat, lng: draft.pickup.lng, title: draft.pickup.label || 'Pickup' }
      : null;
  const dropCoord =
    draft.destination.lat !== null && draft.destination.lng !== null
      ? {
          lat: draft.destination.lat,
          lng: draft.destination.lng,
          title: draft.destination.label || 'Drop',
        }
      : null;

  useEffect(() => {
    if (!pickupCoord || !dropCoord || draft.routePolyline) return;
    let cancelled = false;
    computeRoute({
      origin: { lat: pickupCoord.lat, lng: pickupCoord.lng },
      destination: { lat: dropCoord.lat, lng: dropCoord.lng },
    })
      .unwrap()
      .then((res) => {
        if (!cancelled) {
          dispatch(
            setRouteSummary({
              polyline: res.polyline,
              distanceMeters: res.distanceMeters,
              durationSeconds: res.durationSeconds,
            }),
          );
        }
      })
      .catch(() => {
        // Keep straight fallback markers visible if OSRM is unreachable.
      });
    return () => {
      cancelled = true;
    };
  }, [
    pickupCoord?.lat,
    pickupCoord?.lng,
    dropCoord?.lat,
    dropCoord?.lng,
    draft.routePolyline,
    computeRoute,
    dispatch,
  ]);

  const { drivers } = useNearbyDriversSocket({
    lat: pickupCoord?.lat ?? null,
    lng: pickupCoord?.lng ?? null,
    radiusMeters: 4000,
    category: 'ALL',
    enabled: isFocused && Boolean(pickupCoord),
  });

  const applyScheduleSlot = () => {
    const trimmed = scheduleInput.trim();
    dispatch(setScheduledAtLabel(trimmed || 'Schedule time selected'));
    setScheduleMode(true);
    setScheduleModalOpen(false);
  };

  const routeBadge =
    draft.distanceMeters !== null && draft.durationSeconds !== null
      ? `${formatDistanceLabel(draft.distanceMeters)} · ${formatDurationLabel(draft.durationSeconds)}`
      : undefined;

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
                params: { stage: 'confirm_drop' },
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
        <OsmMapView
          interactive
          fitToRoute={Boolean(pickupCoord && dropCoord)}
          pickup={pickupCoord}
          drop={dropCoord}
          routePolyline={draft.routePolyline}
          nearbyDrivers={drivers}
          loading={routeLoading}
          hintBadge={routeBadge}
          onRecenter={() =>
            router.push({
              pathname: '/(customer)/confirm-spot',
              params: { stage: 'confirm_pickup' },
            } as Href)
          }
        />
      </View>

      <View style={[styles.bottomArea, { backgroundColor: colors.surface }]}>
        <ScrollView contentContainerStyle={styles.vehiclesWrap} showsVerticalScrollIndicator={false}>
          {VEHICLES.map((v) => {
            const nearest = drivers.find((d) => d.category === v.key);
            const etaLabel = nearest
              ? `${Math.max(1, Math.round(nearest.etaSeconds / 60))} min`
              : draft.durationSeconds !== null
                ? formatDurationLabel(draft.durationSeconds)
                : 'ETA --';
            return (
              <VehicleCard
                key={v.key}
                title={v.title}
                seatsLabel={v.seatsLabel}
                fareLabel="Fare API pending"
                etaLabel={etaLabel}
                selected={draft.selectedVehicle === v.key}
                imageSource={v.useAutoImg ? AUTO_IMG : undefined}
                fallbackIcon={v.icon}
                onPress={() => dispatch(setSelectedVehicle(v.key))}
              />
            );
          })}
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
              <View style={{ flex: 1 }}>
                <CustomButton
                  variant="outlineAccent"
                  label={
                    draft.scheduledAtLabel
                      ? `Schedule: ${draft.scheduledAtLabel}`
                      : 'Press here to Schedule a ride'
                  }
                  onPress={() => setScheduleModalOpen(true)}
                />
              </View>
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
                  label="Confirm Request"
                  onPress={() =>
                    router.push({
                      pathname: '/(customer)/confirm-spot',
                      params: { stage: 'searching_driver' },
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

      <Modal
        visible={promoModalOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setPromoModalOpen(false)}
      >
        <Pressable
          style={[styles.backdrop, { backgroundColor: colors.overlay }]}
          onPress={() => setPromoModalOpen(false)}
        >
          <Pressable
            style={[styles.modalCard, { backgroundColor: colors.surface, borderColor: colors.border }]}
            onPress={(e) => e.stopPropagation()}
          >
            <Text style={[styles.modalTitle, { color: colors.textPrimary }]}>Apply Promo Code</Text>
            <TextInput
              value={promoInput}
              onChangeText={setPromoInput}
              placeholder="Enter promo code"
              placeholderTextColor={colors.textMuted}
              autoCapitalize="characters"
              style={[
                styles.modalInput,
                {
                  color: colors.textPrimary,
                  borderColor: colors.borderStrong,
                  backgroundColor: colors.surfaceSunken,
                },
              ]}
            />
            <CustomButton
              label="Save Draft Code"
              onPress={() => {
                dispatch(setPromoCode(promoInput.trim() || null));
                setPromoModalOpen(false);
                if (promoInput.trim()) {
                  setSheet({
                    title: 'Promo Validation Pending',
                    message:
                      'Promo verification will run against the backend once ride pricing launches.',
                  });
                }
              }}
            />
          </Pressable>
        </Pressable>
      </Modal>

      <Modal
        visible={scheduleModalOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setScheduleModalOpen(false)}
      >
        <Pressable
          style={[styles.backdrop, { backgroundColor: colors.overlay }]}
          onPress={() => setScheduleModalOpen(false)}
        >
          <Pressable
            style={[styles.modalCard, { backgroundColor: colors.surface, borderColor: colors.border }]}
            onPress={(e) => e.stopPropagation()}
          >
            <Text style={[styles.modalTitle, { color: colors.textPrimary }]}>
              Schedule Pickup Time
            </Text>
            <TextInput
              value={scheduleInput}
              onChangeText={setScheduleInput}
              placeholder="e.g. Tomorrow, 10:20 AM"
              placeholderTextColor={colors.textMuted}
              style={[
                styles.modalInput,
                {
                  color: colors.textPrimary,
                  borderColor: colors.borderStrong,
                  backgroundColor: colors.surfaceSunken,
                },
              ]}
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
