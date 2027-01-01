import { useEffect, useRef, useState } from 'react';
import * as Location from 'expo-location';
import { Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { CustomButton } from '../../components/CustomButton';
import { InteractiveMap } from '../../components/map/InteractiveMap';
import { rideError, ridesApi, useDispatchState } from '../../services/api/ridesApi';
import { colors, typography } from '../../theme';
import { decodePolyline, formatDistanceKm, formatDurationMin, type LatLng } from '../../utils/maps';
import { DriverMap } from './DriverMap';

export function DriverDispatch({ visible, onRequest }: { visible: boolean; onRequest: () => void }) {
  const { data, foreground, refetch, isError } = useDispatchState();
  const [send, action] = ridesApi.useRideActionMutation();
  const [publish] = ridesApi.useRideActionMutation();
  const [available, setAvailable] = useState(false);
  const [vehicle, setVehicle] = useState<'car' | 'auto'>('auto');
  const [gps, setGps] = useState<LatLng>();
  const [online, setOnline] = useState(false);
  const [error, setError] = useState('');
  const [otp, setOtp] = useState('');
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
    if (!tracking) {
      permissionRequested.current = false;
      return;
    }
    if (!foreground) return;
    let disposed = false;
    let sentOnline = false;
    let subscription: Location.LocationSubscription | undefined;
    let timer: ReturnType<typeof setInterval> | undefined;
    let sending = false;
    let lastFix = 0;
    let watchdog: ReturnType<typeof setTimeout> | undefined;
    function queuePresence(body: object, offline = false) {
      const task = presenceQueue.current.then(async () => {
        if (!offline) {
          if (disposed) return;
          // Cleanup must also cover an online request still in flight.
          sentOnline = true;
        }
        await publish({ path: 'presence', body }).unwrap();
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
      if (sentOnline) void queuePresence({ online: false }, true).catch(() => undefined);
    };
  }, [tracking, foreground, kind, publish]);

  async function act(name: string) {
    if (!trip || actionPending.current) return;
    actionPending.current = true;
    try {
      await send({ path: trip.id + '/' + name, body: name === 'start' ? { otp } : {} }).unwrap();
      setOtp('');
      if (name === 'complete') Alert.alert('Trip completed');
    } catch (e) { Alert.alert('Ride update', rideError(e)); }
    finally { actionPending.current = false; void refetch(); }
  }

  return (
    <View style={{ flex: 1, gap: 10 }}>
      {!ride && (
        <View style={styles.row}>
          {(['auto', 'car'] as const).map(v => (
            <Pressable key={v} disabled={available} onPress={() => setVehicle(v)}
              style={[styles.option, vehicle === v && { backgroundColor: colors.accentSoft, borderColor: colors.accentDark }]}>
              <Text style={styles.label}>{v === 'auto' ? 'Auto' : 'Car'}</Text>
            </Pressable>
          ))}
          <Pressable style={[styles.option, { flex: 1, backgroundColor: online ? colors.successBg : colors.accent }]}
            onPress={() => { setError(''); setAvailable(!available); }}>
            <Text style={styles.label}>{available ? online ? 'Online · Go offline' : 'Connecting · Cancel' : 'Go online'}</Text>
          </Pressable>
        </View>
      )}
      {(error || isError) && <Text style={{ color: colors.error }}>{error || 'Reconnecting to dispatch…'}</Text>}
      {trip && (ride || online) ? (
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 12 }}>
          <Text style={typography.title}>{!ride ? 'New ride request' : ride.status === 'accepted' ?
            'Drive to pickup' : ride.status === 'arrived' ? 'Verify the ride code' : 'Trip in progress'}</Text>
          <InteractiveMap style={{ height: 180 }} center={trip.pickup} pickup={trip.pickup}
            destination={trip.destination} currentLocation={gps} stops={trip.stops}
            routeCoordinates={decodePolyline(trip.polyline)} />
          <Text style={styles.label}>{trip.vehicle.toUpperCase()} · {formatDistanceKm(trip.distanceMeters)} · {formatDurationMin(trip.durationSeconds)}</Text>
          {[trip.pickup, ...trip.stops, trip.destination].map((p, i) => (
            <View key={i}>
              <Text style={styles.note}>{i === 0 ? 'PICKUP' : i === trip.stops.length + 1 ? 'DESTINATION' : 'STOP ' + i}</Text>
              <Text style={styles.label}>{p.label}</Text>
            </View>
          ))}
          {ride?.status === 'arrived' && (
            <TextInput style={styles.option} keyboardType="number-pad" maxLength={6} value={otp}
              placeholder="Passenger ride code" onChangeText={s => setOtp(s.replace(/\D/g, ''))} />
          )}
          <CustomButton disabled={action.isLoading || (ride?.status === 'arrived' && otp.length !== 6)}
            label={!ride ? 'Accept ride' : ride.status === 'accepted' ? 'Arrived at pickup' : ride.status === 'arrived' ? 'Start trip' : 'Complete trip'}
            onPress={() => void act(!ride ? 'accept' : ride.status === 'accepted' ? 'arrive' : ride.status === 'arrived' ? 'start' : 'complete')} />
          {ride?.status !== 'started' && (
            <Pressable disabled={action.isLoading} style={styles.option} onPress={() => {
              if (!ride) void act('decline');
              else Alert.alert('Cancel this ride?', undefined, [{ text: 'Keep ride' }, { text: 'Cancel ride', onPress: () => void act('cancel') }]);
            }}><Text style={{ color: colors.error }}>{ride ? 'Cancel ride' : 'Decline'}</Text></Pressable>
          )}
        </ScrollView>
      ) : <DriverMap visible={visible} livePosition={online ? gps : undefined} />}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 8 },
  option: { alignItems: 'center', justifyContent: 'center', padding: 12, borderRadius: 12, borderWidth: 1, borderColor: colors.borderStrong },
  label: { ...typography.bodyMedium, color: colors.textPrimary },
  note: { ...typography.caption, color: colors.textSecondary },
});
