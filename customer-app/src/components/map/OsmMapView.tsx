import { Ionicons } from '@expo/vector-icons';
import { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import MapView, { Marker, UrlTile, type Region } from 'react-native-maps';
import { appConfig } from '../../config/env';
import type { NearbyDriver } from '../../services/api/mapsApi';
import { radii, shadows, spacing } from '../../theme';
import { useAppTheme } from '../../theme/ThemeContext';
import { decodePolyline, toMapRegion, type LatLng, type MapRegion } from '../../utils/geo';
import { CenterPinOverlay } from './CenterPinOverlay';
import { DriverMarkerLayer } from './DriverMarkerLayer';
import { RoutePolylineLayer } from './RoutePolylineLayer';

export interface OsmMapViewProps {
  center?: LatLng | null;
  pickup?: (LatLng & { title?: string }) | null;
  drop?: (LatLng & { title?: string }) | null;
  routePolyline?: string | null;
  nearbyDrivers?: NearbyDriver[];
  showCenterPin?: boolean;
  centerPinVariant?: 'pickup' | 'drop';
  centerPinLabel?: string;
  interactive?: boolean;
  loading?: boolean;
  hintBadge?: string;
  fitToRoute?: boolean;
  edgePadding?: { top: number; right: number; bottom: number; left: number };
  onRegionSettled?: (coord: LatLng) => void;
  onRecenter?: () => void;
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
}

export function OsmMapView({
  center,
  pickup,
  drop,
  routePolyline,
  nearbyDrivers = [],
  showCenterPin = false,
  centerPinVariant = 'pickup',
  centerPinLabel,
  interactive = true,
  loading = false,
  hintBadge,
  fitToRoute = false,
  edgePadding = { top: 64, right: 48, bottom: 64, left: 48 },
  onRegionSettled,
  onRecenter,
  onPress,
  style,
}: OsmMapViewProps) {
  const { colors, isDark } = useAppTheme();
  const mapRef = useRef<MapView | null>(null);
  const [dragging, setDragging] = useState(false);

  const initialPoint = center ?? pickup ?? drop ?? appConfig.defaultLocation;
  const initialRegion: MapRegion = toMapRegion(initialPoint);

  useEffect(() => {
    if (!mapRef.current || !center || fitToRoute) return;
    mapRef.current.animateToRegion(toMapRegion(center), 350);
  }, [center?.lat, center?.lng, fitToRoute]);

  useEffect(() => {
    if (!mapRef.current || !fitToRoute) return;
    const decoded = routePolyline ? decodePolyline(routePolyline) : [];
    const coords =
      decoded.length >= 2
        ? decoded
        : [pickup, drop]
            .filter((p): p is LatLng => Boolean(p))
            .map((p) => ({ latitude: p.lat, longitude: p.lng }));

    if (coords.length >= 2) {
      mapRef.current.fitToCoordinates(coords, {
        edgePadding,
        animated: true,
      });
    } else if (coords.length === 1) {
      mapRef.current.animateToRegion(
        toMapRegion({ lat: coords[0]!.latitude, lng: coords[0]!.longitude }),
        350,
      );
    }
  }, [fitToRoute, routePolyline, pickup?.lat, pickup?.lng, drop?.lat, drop?.lng]);

  const handleRegionChangeComplete = (region: Region) => {
    setDragging(false);
    if (onRegionSettled) {
      onRegionSettled({
        lat: Number(region.latitude.toFixed(6)),
        lng: Number(region.longitude.toFixed(6)),
      });
    }
  };

  return (
    <View style={[styles.container, { backgroundColor: isDark ? '#1D2026' : '#ECEFF1' }, style]}>
      <MapView
        ref={mapRef}
        style={StyleSheet.absoluteFill}
        initialRegion={initialRegion}
        mapType={Platform.OS === 'android' ? 'none' : 'mutedStandard'}
        showsUserLocation={false}
        showsMyLocationButton={false}
        showsCompass={false}
        rotateEnabled={interactive}
        scrollEnabled={interactive}
        zoomEnabled={interactive}
        pitchEnabled={false}
        onPanDrag={showCenterPin ? () => setDragging(true) : undefined}
        onRegionChangeComplete={interactive ? handleRegionChangeComplete : undefined}
        onPress={onPress ? () => onPress() : undefined}
      >
        <UrlTile
          urlTemplate={appConfig.mapTileUrl}
          maximumZ={19}
          minimumZ={2}
          flipY={false}
          shouldReplaceMapContent
          zIndex={-1}
        />

        {routePolyline || (pickup && drop && !showCenterPin) ? (
          <RoutePolylineLayer
            polyline={routePolyline}
            pickup={pickup}
            drop={drop}
            pickupTitle={pickup?.title ?? 'Pickup'}
            dropTitle={drop?.title ?? 'Drop'}
          />
        ) : (
          <>
            {!showCenterPin && pickup ? (
              <Marker
                coordinate={{ latitude: pickup.lat, longitude: pickup.lng }}
                title={pickup.title ?? 'Pickup'}
                pinColor={colors.accentDark}
              />
            ) : null}
            {!showCenterPin && drop ? (
              <Marker
                coordinate={{ latitude: drop.lat, longitude: drop.lng }}
                title={drop.title ?? 'Drop'}
                pinColor={colors.error}
              />
            ) : null}
          </>
        )}

        <DriverMarkerLayer drivers={nearbyDrivers} />
      </MapView>

      {/* Subtle dark tint so OSM raster tiles match dark UI without breaking contrast */}
      {isDark ? <View pointerEvents="none" style={styles.darkTint} /> : null}

      {showCenterPin ? (
        <CenterPinOverlay
          variant={centerPinVariant}
          lifting={dragging}
          label={centerPinLabel}
        />
      ) : null}

      {loading ? (
        <View
          pointerEvents="none"
          style={[
            styles.loadingPill,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <ActivityIndicator size="small" color={colors.accentDark} />
        </View>
      ) : null}

      {hintBadge ? (
        <View
          pointerEvents="none"
          style={[
            styles.hintBadge,
            {
              backgroundColor: isDark ? 'rgba(30,32,38,0.92)' : 'rgba(255,255,255,0.94)',
              borderColor: colors.border,
            },
          ]}
        >
          <Ionicons name="locate-outline" size={13} color={colors.accentDark} />
          <Text style={[styles.hintText, { color: colors.textPrimary }]} numberOfLines={1}>
            {hintBadge}
          </Text>
        </View>
      ) : null}

      {/* Required OpenStreetMap legal attribution */}
      <View
        pointerEvents="none"
        style={[
          styles.attribution,
          { backgroundColor: isDark ? 'rgba(20,22,27,0.72)' : 'rgba(255,255,255,0.78)' },
        ]}
      >
        <Text style={[styles.attrText, { color: isDark ? '#CBD5E1' : '#334155' }]}>
          © OpenStreetMap contributors
        </Text>
      </View>

      {onRecenter ? (
        <Pressable
          onPress={onRecenter}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel="Recenter map to current location"
          style={({ pressed }) => [
            styles.recenterBtn,
            { backgroundColor: colors.surface, borderColor: colors.border },
            pressed && { opacity: 0.85 },
          ]}
        >
          <Ionicons name="locate" size={20} color={colors.accentDark} />
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    overflow: 'hidden',
    position: 'relative',
  },
  darkTint: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'rgba(15, 23, 42, 0.22)',
  },
  loadingPill: {
    position: 'absolute',
    top: spacing.md,
    right: spacing.md,
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadows.card,
  },
  hintBadge: {
    position: 'absolute',
    bottom: spacing.lg + 10,
    left: spacing.sm,
    right: 68,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    borderRadius: radii.pill,
    borderWidth: StyleSheet.hairlineWidth,
    ...shadows.card,
  },
  hintText: {
    flex: 1,
    fontSize: 11,
    fontWeight: '600',
  },
  attribution: {
    position: 'absolute',
    bottom: 4,
    left: 6,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  attrText: {
    fontSize: 9,
    fontWeight: '500',
  },
  recenterBtn: {
    position: 'absolute',
    right: spacing.md,
    bottom: spacing.lg,
    width: 42,
    height: 42,
    borderRadius: 21,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadows.card,
  },
});
