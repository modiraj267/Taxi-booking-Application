import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, View } from 'react-native';
import { Marker } from 'react-native-maps';
import type { NearbyDriver, VehicleCategory } from '../../services/api/mapsApi';
import { shadows } from '../../theme';

function iconForCategory(category: VehicleCategory): keyof typeof Ionicons.glyphMap {
  switch (category) {
    case 'BIKE':
      return 'bicycle';
    case 'AUTO':
      return 'car-outline';
    case 'SUV':
      return 'bus-outline';
    case 'SEDAN':
    case 'MINI':
    default:
      return 'car-sport';
  }
}

function colorForCategory(category: VehicleCategory): string {
  switch (category) {
    case 'BIKE':
      return '#16A34A';
    case 'AUTO':
      return '#F59E0B';
    case 'SUV':
      return '#0F172A';
    case 'SEDAN':
      return '#2563EB';
    case 'MINI':
    default:
      return '#0D9488';
  }
}

export function DriverMarkerLayer({ drivers }: { drivers: NearbyDriver[] }) {
  if (!drivers || drivers.length === 0) return null;

  return (
    <>
      {drivers.map((driver) => (
        <Marker
          key={driver.driverId}
          identifier={driver.driverId}
          coordinate={{ latitude: driver.lat, longitude: driver.lng }}
          rotation={Number.isFinite(driver.heading) ? driver.heading : 0}
          anchor={{ x: 0.5, y: 0.5 }}
          flat
          tracksViewChanges={false}
          title={driver.category}
          description={`~${Math.max(1, Math.round(driver.etaSeconds / 60))} min away`}
        >
          <View style={[styles.badge, { backgroundColor: colorForCategory(driver.category) }]}>
            <Ionicons name={iconForCategory(driver.category)} size={15} color="#FFFFFF" />
          </View>
        </Marker>
      ))}
    </>
  );
}

const styles = StyleSheet.create({
  badge: {
    width: 30,
    height: 30,
    borderRadius: 15,
    borderWidth: 2,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    ...shadows.card,
  },
});
