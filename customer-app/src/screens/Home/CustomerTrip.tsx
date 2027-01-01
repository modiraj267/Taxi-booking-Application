import { Alert, Pressable, ScrollView, Text, View } from 'react-native';
import { InteractiveMap } from '../../components/map/InteractiveMap';
import { rideError, ridesApi, type Ride } from '../../services/api/ridesApi';
import { useAppTheme } from '../../theme/ThemeContext';
import { decodePolyline, formatDistanceKm, formatDurationMin, type LatLng } from '../../utils/maps';

const titles = {
  searching: 'Finding a nearby driver',
  accepted: 'Your driver is on the way',
  arrived: 'Your driver has arrived',
  started: 'Trip in progress',
};

export function CustomerTrip({ ride, location, offline, refresh }: {
  ride: Ride; location?: LatLng; offline: boolean; refresh: () => void;
}) {
  const { colors } = useAppTheme();
  const [command, state] = ridesApi.useRideActionMutation();
  const approaching = ride.status === 'accepted' || ride.status === 'arrived';
  async function cancel() {
    try {
      await command({ path: ride.id + '/cancel' }).unwrap();
    } catch (error) { Alert.alert('Ride update', rideError(error)); }
    finally { refresh(); }
  }
  return (
    <View style={{ flex: 1 }}>
      <InteractiveMap style={{ flex: 1 }} center={ride.pickup} pickup={ride.pickup}
        destination={approaching && location ? location : ride.destination}
        currentLocation={location} stops={approaching ? [] : ride.stops}
        routeCoordinates={approaching ? [] : decodePolyline(ride.polyline)} />
      <ScrollView style={{ maxHeight: '48%' }} contentContainerStyle={{ gap: 12, padding: 20 }}>
        <Text style={{ fontSize: 21, fontWeight: '700', color: colors.textPrimary }}>{titles[ride.status]}</Text>
        {offline && <Text style={{ color: colors.error }}>Reconnecting. Map may be out of date.</Text>}
        {ride.driverName && <Text style={{ fontSize: 17, color: colors.textPrimary }}>{ride.driverName} · {ride.vehicle.toUpperCase()}</Text>}
        {ride.otp && (
          <View style={{ padding: 12, backgroundColor: colors.accentSoft, borderRadius: 14 }}>
            <Text style={{ fontWeight: '700', fontSize: 22, color: colors.textPrimary }}>Ride code  {ride.otp}</Text>
            <Text style={{ color: colors.textSecondary }}>Share only when you are in the vehicle.</Text>
          </View>
        )}
        {ride.status === 'searching' && <Text style={{ color: colors.textSecondary }}>Waiting for a driver to accept. Keep this app open.</Text>}
        {ride.driverName && !location && <Text style={{ color: colors.textSecondary }}>Waiting for a fresh driver location.</Text>}
        <Text style={{ color: colors.textPrimary }}>{ride.pickup.label} → {ride.destination.label}</Text>
        <Text style={{ color: colors.textSecondary }}>
          {ride.fare ? `₹${ride.fare.total} · ` : ''}{formatDistanceKm(ride.distanceMeters)} · {formatDurationMin(ride.durationSeconds)} · Cash
        </Text>
        {ride.status !== 'started' && (
          <Pressable accessibilityRole="button" disabled={state.isLoading} style={{ padding: 12 }}
            onPress={() => Alert.alert('Cancel ride?', 'Your request will be withdrawn.', [
              { text: 'Keep ride' }, { text: 'Cancel ride', style: 'destructive', onPress: () => void cancel() },
            ])}>
            <Text style={{ color: colors.error, textAlign: 'center', fontWeight: '600' }}>Cancel ride</Text>
          </Pressable>
        )}
      </ScrollView>
    </View>
  );
}
