import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  View,
  type GestureResponderEvent,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { radii, shadows, spacing } from '../../theme';
import { useAppTheme } from '../../theme/ThemeContext';
import { MapMarker } from './MapMarker';

export interface MapPinPoint {
  xRatio: number;
  yRatio: number;
  title?: string;
  subtitle?: string;
  badgeLabel?: string;
}

export function MapCanvas({
  pickup,
  drop,
  showRoute = false,
  showVehicleOnRoute = false,
  interactive = false,
  onMovePin,
  onRecenter,
  hintBadge,
  style,
}: {
  pickup?: MapPinPoint;
  drop?: MapPinPoint;
  showRoute?: boolean;
  showVehicleOnRoute?: boolean;
  interactive?: boolean;
  onMovePin?: (xRatio: number, yRatio: number) => void;
  onRecenter?: () => void;
  hintBadge?: string;
  style?: StyleProp<ViewStyle>;
}) {
  const { colors, isDark } = useAppTheme();
  const [size, setSize] = useState({ width: 320, height: 240 });

  const roadColor = isDark ? '#2B2F37' : '#FFFFFF';
  const blockBg = isDark ? '#1D2026' : '#ECEEF1';
  const subRoad = isDark ? 'rgba(255,255,255,0.08)' : '#F8F9FA';
  const parkBg = isDark ? 'rgba(32, 153, 1, 0.14)' : '#DCEFE1';
  const roadLabelColor = isDark ? 'rgba(255,255,255,0.22)' : 'rgba(90, 96, 108, 0.45)';

  const handlePress = (e: GestureResponderEvent) => {
    if (!interactive || !onMovePin || size.width <= 0 || size.height <= 0) return;
    const x = Math.min(0.88, Math.max(0.12, e.nativeEvent.locationX / size.width));
    const y = Math.min(0.86, Math.max(0.14, e.nativeEvent.locationY / size.height));
    onMovePin(Number(x.toFixed(2)), Number(y.toFixed(2)));
  };

  // Compute route geometry between drop and pickup if both exist
  const p1 = pickup ?? { xRatio: 0.62, yRatio: 0.68 };
  const p2 = drop ?? { xRatio: 0.34, yRatio: 0.25 };
  const x1 = p1.xRatio * size.width;
  const y1 = p1.yRatio * size.height;
  const x2 = p2.xRatio * size.width;
  const y2 = p2.yRatio * size.height;
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.sqrt(dx * dx + dy * dy);
  const angleDeg = (Math.atan2(dy, dx) * 180) / Math.PI;
  const midX = (x1 + x2) / 2;
  const midY = (y1 + y2) / 2;

  return (
    <Pressable
      disabled={!interactive}
      onPress={handlePress}
      onLayout={(e) => setSize(e.nativeEvent.layout)}
      style={[styles.canvas, { backgroundColor: blockBg }, style]}
    >
      {/* Subtle architectural map grid */}
      <View style={styles.gridLayer} pointerEvents="none">
        <View style={[styles.parkPatch, { backgroundColor: parkBg, top: '12%', left: '58%' }]} />
        <View style={[styles.parkPatch, { backgroundColor: parkBg, bottom: '16%', left: '10%', width: 76, height: 50 }]} />

        <View style={[styles.avenueH, { backgroundColor: roadColor, top: '18%', transform: [{ rotate: '-18deg' }] }]} />
        <View style={[styles.avenueH, { backgroundColor: roadColor, top: '42%', height: 14, transform: [{ rotate: '-18deg' }] }]} />
        <View style={[styles.avenueH, { backgroundColor: roadColor, top: '68%', transform: [{ rotate: '-18deg' }] }]} />

        <View style={[styles.avenueV, { backgroundColor: roadColor, left: '22%', transform: [{ rotate: '22deg' }] }]} />
        <View style={[styles.avenueV, { backgroundColor: roadColor, left: '54%', width: 15, transform: [{ rotate: '22deg' }] }]} />
        <View style={[styles.avenueV, { backgroundColor: roadColor, left: '82%', transform: [{ rotate: '22deg' }] }]} />

        <View style={[styles.streetLine, { backgroundColor: subRoad, top: '30%', transform: [{ rotate: '-18deg' }] }]} />
        <View style={[styles.streetLine, { backgroundColor: subRoad, top: '56%', transform: [{ rotate: '-18deg' }] }]} />
        <View style={[styles.streetLine, { backgroundColor: subRoad, top: '82%', transform: [{ rotate: '-18deg' }] }]} />

        <Text style={[styles.roadLabel, { color: roadLabelColor, top: '26%', left: '30%', transform: [{ rotate: '22deg' }] }]}>
          AB Road
        </Text>
        <Text style={[styles.roadLabel, { color: roadLabelColor, top: '54%', left: '56%', transform: [{ rotate: '-18deg' }] }]}>
          Vishnupuri Ave
        </Text>
      </View>

      {/* Route polyline */}
      {showRoute && pickup && drop && len > 10 ? (
        <View
          pointerEvents="none"
          style={[
            styles.routeLine,
            {
              width: len,
              left: midX - len / 2,
              top: midY - 1.5,
              backgroundColor: colors.accentDark,
              transform: [{ rotate: `${angleDeg}deg` }],
            },
          ]}
        />
      ) : null}

      {showRoute && showVehicleOnRoute && pickup && drop ? (
        <View
          pointerEvents="none"
          style={[
            styles.carBadge,
            {
              left: x1 + dx * 0.25 - 15,
              top: y1 + dy * 0.25 - 15,
              backgroundColor: colors.accent,
              borderColor: colors.surface,
            },
          ]}
        >
          <Ionicons name="car" size={16} color="#FFFFFF" />
        </View>
      ) : null}

      {/* Markers */}
      {drop ? (
        <View
          pointerEvents="none"
          style={[styles.markerWrap, { left: x2 - 24, top: y2 - 24 }]}
        >
          <MapMarker
            variant="drop"
            calloutTitle={drop.title}
            calloutSubtitle={drop.subtitle}
            badgeLabel={drop.badgeLabel}
          />
        </View>
      ) : null}

      {pickup ? (
        <View
          pointerEvents="none"
          style={[styles.markerWrap, { left: x1 - 24, top: y1 - 24 }]}
        >
          <MapMarker
            variant="pickup"
            calloutTitle={pickup.title}
            calloutSubtitle={pickup.subtitle}
            badgeLabel={pickup.badgeLabel}
          />
        </View>
      ) : null}

      {hintBadge ? (
        <View
          pointerEvents="none"
          style={[
            styles.hintBadge,
            {
              backgroundColor: isDark ? 'rgba(36,36,36,0.92)' : 'rgba(255,255,255,0.94)',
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

      {onRecenter ? (
        <Pressable
          onPress={onRecenter}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel="Recenter map pin"
          style={({ pressed }) => [
            styles.recenterBtn,
            { backgroundColor: colors.surface, borderColor: colors.border },
            pressed && { opacity: 0.85 },
          ]}
        >
          <Ionicons name="locate" size={20} color={colors.accentDark} />
        </Pressable>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  canvas: {
    flex: 1,
    overflow: 'hidden',
    position: 'relative',
  },
  gridLayer: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
  },
  parkPatch: {
    position: 'absolute',
    width: 90,
    height: 62,
    borderRadius: 16,
  },
  avenueH: {
    position: 'absolute',
    left: -30,
    right: -30,
    height: 10,
  },
  avenueV: {
    position: 'absolute',
    top: -30,
    bottom: -30,
    width: 10,
  },
  streetLine: {
    position: 'absolute',
    left: -30,
    right: -30,
    height: 5,
  },
  roadLabel: {
    position: 'absolute',
    fontSize: 10,
    fontWeight: '600',
    letterSpacing: 0.4,
  },
  routeLine: {
    position: 'absolute',
    height: 3,
    borderRadius: 2,
  },
  carBadge: {
    position: 'absolute',
    width: 30,
    height: 30,
    borderRadius: 15,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadows.card,
  },
  markerWrap: {
    position: 'absolute',
    width: 48,
    height: 48,
  },
  hintBadge: {
    position: 'absolute',
    bottom: spacing.sm,
    left: spacing.sm,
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
    fontSize: 11,
    fontWeight: '600',
  },
  recenterBtn: {
    position: 'absolute',
    right: spacing.lg,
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
