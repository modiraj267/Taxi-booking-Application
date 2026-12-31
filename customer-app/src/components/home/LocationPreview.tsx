import { Pressable, StyleSheet, Text, View } from 'react-native';
import { appConfig } from '../../config/env';
import { useNearbyDriversSocket } from '../../hooks/useNearbyDriversSocket';
import { useScreenFocused } from '../../hooks/useScreenFocused';
import { useUserLocation } from '../../hooks/useUserLocation';
import { radii, spacing, typography } from '../../theme';
import { useAppTheme } from '../../theme/ThemeContext';
import { OsmMapView } from '../map/OsmMapView';

export function LocationPreview({ onPressMap }: { onPressMap: () => void }) {
  const { colors } = useAppTheme();
  const isFocused = useScreenFocused();
  const { coords, loading, status, refresh } = useUserLocation(true);

  const center = coords ?? appConfig.defaultLocation;
  const { drivers, isLiveSocket } = useNearbyDriversSocket({
    lat: center.lat,
    lng: center.lng,
    radiusMeters: 3000,
    category: 'ALL',
    enabled: isFocused,
  });

  const hintText =
    status === 'denied' || status === 'services_disabled'
      ? 'GPS off · Showing Ahmedabad · Tap to choose pickup'
      : drivers.length > 0
        ? `${drivers.length} nearby ${drivers.length === 1 ? 'vehicle' : 'vehicles'}${isLiveSocket ? ' live' : ''} · Tap to book`
        : 'Tap map to set pickup & destination';

  return (
    <View style={styles.wrap}>
      <Text style={[styles.heading, { color: colors.textPrimary }]} accessibilityRole="header">
        Your Location
      </Text>
      <Pressable
        onPress={onPressMap}
        style={[
          styles.mapCard,
          { borderColor: colors.border, backgroundColor: colors.surfaceSunken },
        ]}
      >
        <OsmMapView
          center={center}
          pickup={{ ...center, title: 'Your Location' }}
          nearbyDrivers={drivers}
          interactive={false}
          loading={loading}
          hintBadge={hintText}
          onRecenter={() => void refresh()}
          onPress={onPressMap}
        />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.sm },
  heading: {
    ...typography.sectionHeading,
  },
  mapCard: {
    height: 196,
    borderRadius: radii.card,
    overflow: 'hidden',
    borderWidth: 1,
  },
});
