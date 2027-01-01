import { useEffect, useRef, useState } from 'react';
import { Ionicons } from '@expo/vector-icons';
import * as Location from 'expo-location';
import { Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import Animated, { FadeInUp, useReducedMotion } from 'react-native-reanimated';
import { CustomButton } from '../../components/CustomButton';
import { InteractiveMap } from '../../components/map/InteractiveMap';
import { rideError, ridesApi, useDispatchState } from '../../services/api/ridesApi';
import { colors, radii, shadows, spacing, typography } from '../../theme';
import { decodePolyline, formatDistanceKm, formatDurationMin, type LatLng } from '../../utils/maps';
import { DriverMap } from './DriverMap';

export function DriverDispatch({
  visible,
  onRequest,
  available: externalAvailable,
  onAvailableChange,
  onStatusChange,
}: {
  visible: boolean;
  onRequest: () => void;
  available?: boolean;
  onAvailableChange?: (next: boolean) => void;
  onStatusChange?: (state: { online: boolean; hasRide: boolean; hasTrip: boolean }) => void;
}) {
  const { data, foreground, refetch, isError } = useDispatchState();
  const [send, action] = ridesApi.useRideActionMutation();
  const [publish] = ridesApi.useRideActionMutation();
  const [internalAvailable, setInternalAvailable] = useState(false);
  const available = externalAvailable ?? internalAvailable;
  const setAvailable = (next: boolean) => {
    if (onAvailableChange) onAvailableChange(next);
    else setInternalAvailable(next);
  };
  const [vehicle, setVehicle] = useState<'car' | 'auto'>('auto');
  const [gps, setGps] = useState<LatLng>();
  const [online, setOnline] = useState(false);
  const [error, setError] = useState('');
  const [otp, setOtp] = useState('');
  const reducedMotion = useReducedMotion();
  const ride = data?.ride;
  const offer = data?.offer;
  const trip = ride ?? offer;
  const tracking = available || !!ride;
  const kind = ride?.vehicle ?? vehicle;
  const current = useRef<LatLng | undefined>(undefined);
  const actionPending = useRef(false);
  const presenceQueue = useRef<Promise<unknown>>(Promise.resolve());
  const permissionRequested = useRef(false);

  const showHome = useRef(onRequest);
  showHome.current = onRequest;
  useEffect(() => {
    if (trip) showHome.current();
  }, [trip?.id]);
  useEffect(() => { setOtp(''); }, [trip?.id]);
  useEffect(() => {
    onStatusChange?.({ online, hasRide: !!ride, hasTrip: !!(trip && (ride || online)) });
  }, [online, ride, trip, onStatusChange]);
  useEffect(() => {
    if (!tracking) {
      permissionRequested.current = false;
      return;
    }
    if (!foreground) return;
    let disposed = false;
    let needsOffline = false;
    let subscription: Location.LocationSubscription | undefined;
    let timer: ReturnType<typeof setInterval> | undefined;
    let sending = false;
    let lastFix = 0;
    let watchdog: ReturnType<typeof setTimeout> | undefined;
    function queuePresence(body: object, offline = false) {
      const task = presenceQueue.current.then(async () => {
        // Evaluate cleanup after any in-flight online request has settled.
        if (offline ? !needsOffline : disposed) return;
        try {
          await publish({ path: 'presence', body }).unwrap();
          needsOffline = !offline;
        } catch (e) {
          // A lost response may have reached the server. A denied first attempt did not go online.
          if (!offline && (e as { status?: number }).status !== 403) needsOffline = true;
          throw e;
        }
      });
      presenceQueue.current = task.catch(() => undefined);
      return task;
    }
    async function heartbeat() {
      if (disposed || sending) return;
      sending = true;
      try {
        if (!current.current || Date.now() - lastFix > 25000) {
          setOnline(false);
          setError('Waiting for a fresh GPS position.');
          const fix = await Promise.race([
            Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High }),
            new Promise<never>((_, reject) => {
              watchdog = setTimeout(() => reject(new Error('GPS timeout')), 15000);
            }),
          ]);
          if (disposed || Date.now() - fix.timestamp > 25000) return;
          if (fix.timestamp > lastFix) {
            lastFix = fix.timestamp;
            current.current = { lat: fix.coords.latitude, lng: fix.coords.longitude };
            setGps(current.current);
          }
        }
        await queuePresence({ online: true, vehicle: kind, location: current.current });
        if (!disposed) {
          setOnline(true);
          setError('');
        }
      } catch (e) {
        if (!disposed) {
          setOnline(false);
          setError(rideError(e));
          if ((e as { status?: number }).status === 403) setAvailable(false);
        }
      } finally { clearTimeout(watchdog); sending = false; }
    }
    async function watch() {
      try {
        let permission = await Location.getForegroundPermissionsAsync();
        if (disposed) return;
        // The permission dialog can background the app and restart this effect.
        if (!permission.granted && permission.canAskAgain && !permissionRequested.current) {
          permissionRequested.current = true;
          permission = await Location.requestForegroundPermissionsAsync();
          if (disposed) return;
        }
        if (!permission.granted || !(await Location.hasServicesEnabledAsync())) throw new Error();
        if (disposed) return;
        subscription = await Location.watchPositionAsync({
          accuracy: Location.Accuracy.High, timeInterval: 5000, distanceInterval: 0,
        }, fix => {
          if (disposed || Date.now() - fix.timestamp > 25000) return;
          const first = !lastFix;
          lastFix = fix.timestamp;
          current.current = { lat: fix.coords.latitude, lng: fix.coords.longitude };
          setGps(current.current);
          if (first) void heartbeat();
        });
        if (disposed) { subscription.remove(); return; }
        timer = setInterval(() => void heartbeat(), 7000);
      } catch {
        if (!disposed) {
          setAvailable(false);
          setError('Enable location access and GPS to go online.');
        }
      }
    }
    void watch();
    return () => {
      disposed = true;
      subscription?.remove();
      clearInterval(timer);
      current.current = undefined;
      setOnline(false);
      clearTimeout(watchdog);
      void queuePresence({ online: false }, true).catch(() => undefined);
    };
  }, [tracking, foreground, kind, publish]);

  async function act(name: string) {
    if (!trip || actionPending.current) return;
    actionPending.current = true;
    try {
      await send({ path: trip.id + '/' + name, body: name === 'start' ? { otp } : {} }).unwrap();
      setOtp('');
      if (name === 'complete') {
        Alert.alert('Trip completed', trip.fare ? `Collect ₹${trip.fare.total} cash from passenger.` : undefined);
      }
    } catch (e) { Alert.alert('Ride update', rideError(e)); }
    finally { actionPending.current = false; void refetch(); }
  }

  return (
    <View style={styles.root}>
      {!ride && (
        <View style={styles.vehicleRow}>
          {(['auto', 'car'] as const).map(v => {
            const selected = vehicle === v;
            return (
              <Pressable
                key={v}
                disabled={available}
                onPress={() => setVehicle(v)}
                style={[
                  styles.vehicleChip,
                  selected && styles.vehicleChipActive,
                  available && styles.vehicleChipDisabled,
                ]}
              >
                <Ionicons
                  name={v === 'auto' ? 'bicycle-outline' : 'car-sport-outline'}
                  size={16}
                  color={selected ? colors.accentDark : colors.textSecondary}
                />
                <Text style={[styles.vehicleText, selected && styles.vehicleTextActive]}>
                  {v === 'auto' ? 'Auto' : 'Car'}
                </Text>
              </Pressable>
            );
          })}
          {!onAvailableChange && (
            <Pressable
              style={[
                styles.inlineStatusBtn,
                online && styles.inlineStatusBtnOnline,
              ]}
              onPress={() => { setError(''); setAvailable(!available); }}
            >
              <Text style={[styles.inlineStatusText, (online || available) && styles.inlineStatusTextActive]}>
                {available ? (online ? 'Online · Go offline' : 'Connecting…') : 'Go online'}
              </Text>
            </Pressable>
          )}
        </View>
      )}
      {(error || isError) && (
        <View style={styles.errorBanner}>
          <Ionicons name="alert-circle-outline" size={16} color={colors.error} />
          <Text style={styles.errorText}>{error || 'Reconnecting to dispatch…'}</Text>
        </View>
      )}
      {trip && (ride || online) ? (
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.tripScroll}>
          <Animated.View
            key={trip.id}
            entering={reducedMotion ? undefined : FadeInUp.duration(280)}
            style={styles.offerCard}
          >
            <View style={styles.offerHeader}>
              <Text style={styles.offerTitle}>
                {!ride ? 'Pick Up' : ride.status === 'accepted'
                  ? 'Drive to pickup' : ride.status === 'arrived' ? 'Verify ride code' : 'Trip in progress'}
              </Text>
              <Ionicons
                name={!ride ? 'accessibility-outline' : ride.status === 'started' ? 'navigate' : 'car-sport-outline'}
                size={20}
                color={colors.textPrimary}
              />
            </View>

            <View style={styles.mapFrame}>
              <InteractiveMap style={styles.tripMap} center={trip.pickup} pickup={trip.pickup}
                destination={trip.destination} currentLocation={gps} stops={trip.stops}
                routeCoordinates={decodePolyline(trip.polyline)} />
            </View>

            <View style={styles.riderSummaryRow}>
              <View style={styles.riderAvatar}>
                <Ionicons
                  name={trip.vehicle === 'auto' ? 'bicycle' : 'car-sport'}
                  size={22}
                  color={colors.accentDark}
                />
              </View>
              <View style={styles.riderInfo}>
                <Text style={styles.riderName}>{trip.vehicle.toUpperCase()} Request</Text>
                <View style={styles.tripMetaRow}>
                  <Ionicons name="time-outline" size={13} color={colors.textSecondary} />
                  <Text style={styles.tripMetaText}>
                    {formatDurationMin(trip.durationSeconds)} · {formatDistanceKm(trip.distanceMeters)}
                  </Text>
                </View>
              </View>
              <View style={styles.fareCol}>
                <Text style={styles.fareAmount}>
                  {trip.fare ? `₹${trip.fare.total}` : '--'}
                </Text>
                <Text style={styles.fareLabel}>{trip.fare ? 'Cash' : 'Fare'}</Text>
              </View>
            </View>

            <View style={styles.routeTimeline}>
              {[trip.pickup, ...trip.stops, trip.destination].map((p, i, arr) => {
                const isFirst = i === 0;
                const isLast = i === arr.length - 1;
                return (
                  <View key={i} style={styles.timelineItem}>
                    <View style={styles.timelineRail}>
                      <View
                        style={[
                          styles.timelineDot,
                          isLast ? styles.timelineDotDrop : styles.timelineDotPickup,
                        ]}
                      />
                      {!isLast && <View style={styles.timelineLine} />}
                    </View>
                    <View style={styles.timelineCopy}>
                      <Text style={styles.timelineHeading}>
                        {isFirst ? 'Pickup' : isLast ? 'Drop' : `Stop ${i}`}
                      </Text>
                      <Text style={styles.timelineAddress} numberOfLines={2}>{p.label}</Text>
                    </View>
                  </View>
                );
              })}
            </View>

            {ride?.status === 'arrived' && (
              <View style={styles.otpWrap}>
                <TextInput
                  style={styles.otpInput}
                  keyboardType="number-pad"
                  maxLength={6}
                  value={otp}
                  placeholder="Passenger ride code"
                  placeholderTextColor={colors.textMuted}
                  onChangeText={s => setOtp(s.replace(/\D/g, ''))}
                />
              </View>
            )}

            <View style={styles.actionsWrap}>
              {!ride ? (
                <View style={styles.offerBtnRow}>
                  <Pressable
                    disabled={action.isLoading}
                    style={({ pressed }) => [
                      styles.declineBtn,
                      action.isLoading && styles.btnDisabled,
                      pressed && { opacity: 0.85 },
                    ]}
                    onPress={() => void act('decline')}
                  >
                    <Text style={styles.declineText}>Decline</Text>
                  </Pressable>
                  <Pressable
                    disabled={action.isLoading}
                    style={({ pressed }) => [
                      styles.acceptBtn,
                      action.isLoading && styles.btnDisabled,
                      pressed && { opacity: 0.88 },
                    ]}
                    onPress={() => void act('accept')}
                  >
                    <Text style={styles.acceptText}>Accept</Text>
                  </Pressable>
                </View>
              ) : (
                <>
                  <CustomButton
                    disabled={action.isLoading || (ride.status === 'arrived' && otp.length !== 6)}
                    label={ride.status === 'accepted' ? 'Arrived at pickup' : ride.status === 'arrived' ? 'Start trip' : 'Complete trip'}
                    onPress={() => void act(ride.status === 'accepted' ? 'arrive' : ride.status === 'arrived' ? 'start' : 'complete')}
                  />
                  {ride.status !== 'started' && (
                    <Pressable
                      disabled={action.isLoading}
                      style={({ pressed }) => [
                        styles.cancelBtn,
                        action.isLoading && styles.btnDisabled,
                        pressed && { opacity: 0.85 },
                      ]}
                      onPress={() =>
                        Alert.alert('Cancel this ride?', undefined, [
                          { text: 'Keep ride' },
                          { text: 'Cancel ride', onPress: () => void act('cancel') },
                        ])
                      }
                    >
                      <Text style={styles.declineText}>Cancel ride</Text>
                    </Pressable>
                  )}
                </>
              )}
            </View>
          </Animated.View>
        </ScrollView>
      ) : <DriverMap visible={visible} livePosition={online ? gps : undefined} />}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, gap: spacing.sm },
  vehicleRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  vehicleChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: spacing.md,
    minHeight: 36,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    backgroundColor: colors.surface,
  },
  vehicleChipActive: {
    backgroundColor: colors.accentCard,
    borderColor: colors.accentDark,
  },
  vehicleChipDisabled: { opacity: 0.65 },
  vehicleText: { ...typography.caption, fontWeight: '500', color: colors.textSecondary },
  vehicleTextActive: { color: colors.accentDark, fontWeight: '600' },
  inlineStatusBtn: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 36,
    paddingHorizontal: spacing.md,
    borderRadius: radii.pill,
    backgroundColor: colors.accentDark,
  },
  inlineStatusBtnOnline: { backgroundColor: colors.success },
  inlineStatusText: { ...typography.caption, fontWeight: '600', color: colors.textInverse },
  inlineStatusTextActive: { color: colors.textInverse },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radii.input,
    backgroundColor: colors.errorBg,
  },
  errorText: { ...typography.caption, color: colors.error, flex: 1 },
  tripScroll: { paddingBottom: spacing.md, gap: spacing.md },
  offerCard: {
    backgroundColor: colors.surface,
    borderRadius: radii.offerCard,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    overflow: 'hidden',
    ...shadows.floatingCard,
  },
  offerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
  },
  offerTitle: { ...typography.bodyMedium, fontSize: 15, fontWeight: '600', color: colors.textPrimary },
  mapFrame: {
    marginHorizontal: spacing.md,
    borderRadius: radii.sm,
    overflow: 'hidden',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  tripMap: { height: 170 },
  riderSummaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.borderStrong,
  },
  riderAvatar: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: colors.accentSoft,
    borderWidth: 1,
    borderColor: colors.accentBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  riderInfo: { flex: 1, gap: 2 },
  riderName: { ...typography.body, fontWeight: '500', color: colors.textPrimary },
  tripMetaRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  tripMetaText: { ...typography.caption, color: colors.textSecondary, fontWeight: '400' },
  fareCol: { alignItems: 'flex-end', gap: 2 },
  fareAmount: { fontSize: 16, fontWeight: '600', color: colors.accentDark },
  fareLabel: { fontSize: 12, color: colors.textSecondary },
  routeTimeline: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    gap: 2,
  },
  timelineItem: {
    flexDirection: 'row',
    gap: spacing.md,
    minHeight: 40,
  },
  timelineRail: {
    width: 12,
    alignItems: 'center',
    paddingTop: 4,
  },
  timelineDot: { width: 10, height: 10, borderRadius: 5 },
  timelineDotPickup: { backgroundColor: colors.accentDark },
  timelineDotDrop: { backgroundColor: colors.error },
  timelineLine: {
    width: 1,
    flex: 1,
    marginVertical: 2,
    backgroundColor: colors.borderStrong,
  },
  timelineCopy: { flex: 1, paddingBottom: spacing.xs },
  timelineHeading: { fontSize: 12, fontWeight: '600', color: colors.textPrimary },
  timelineAddress: { fontSize: 11, lineHeight: 15, color: colors.textSecondary },
  otpWrap: { paddingHorizontal: spacing.md, paddingBottom: spacing.sm },
  otpInput: {
    minHeight: 46,
    borderRadius: radii.input,
    borderWidth: 1,
    borderColor: colors.accentDark,
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.md,
    color: colors.textPrimary,
    ...typography.bodyMedium,
    letterSpacing: 3,
    textAlign: 'center',
  },
  actionsWrap: {
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.md,
    gap: spacing.sm,
  },
  offerBtnRow: { flexDirection: 'row', gap: spacing.md },
  declineBtn: {
    flex: 1,
    height: 40,
    borderRadius: radii.stat,
    borderWidth: 1,
    borderColor: colors.error,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  declineText: { fontSize: 14, fontWeight: '600', color: colors.error },
  acceptBtn: {
    flex: 1,
    height: 40,
    borderRadius: radii.stat,
    backgroundColor: colors.accentDark,
    alignItems: 'center',
    justifyContent: 'center',
  },
  acceptText: { fontSize: 14, fontWeight: '600', color: colors.textInverse },
  cancelBtn: {
    height: 40,
    borderRadius: radii.stat,
    borderWidth: 1,
    borderColor: colors.error,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnDisabled: { opacity: 0.5 },
});
