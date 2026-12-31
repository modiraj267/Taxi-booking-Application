import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { radii, spacing, typography } from '../../theme';
import { useAppTheme } from '../../theme/ThemeContext';
import type { LatLng } from '../../utils/maps';
import { InteractiveMap } from '../map/InteractiveMap';

const DEFAULT_CENTER: LatLng = { lat: 23.0225, lng: 72.5714 };

export function LocationPreview({
  center,
  currentLocation,
  addressLabel,
  permissionStatus,
  loading,
  errorMessage,
  onRecenter,
  onPressMap,
  onPressRetry,
  onPressManualPickup,
}: {
  center?: LatLng | null;
  currentLocation?: LatLng | null;
  addressLabel?: string;
  permissionStatus?: 'unknown' | 'granted' | 'denied' | 'disabled';
  loading?: boolean;
  errorMessage?: string | null;
  onRecenter?: () => void;
  onPressMap: () => void;
  onPressRetry?: () => void;
  onPressManualPickup?: () => void;
}) {
  const { colors } = useAppTheme();
  const resolvedCenter = center ?? currentLocation ?? DEFAULT_CENTER;

  return (
    <View style={styles.wrap}>
      <View style={styles.headerRow}>
        <Text style={[styles.heading, { color: colors.textPrimary }]} accessibilityRole="header">
          Your Location
        </Text>
        {addressLabel ? (
          <Text style={[styles.addressBadge, { color: colors.textSecondary }]} numberOfLines={1}>
            {addressLabel}
          </Text>
        ) : null}
      </View>

      {permissionStatus === 'denied' || permissionStatus === 'disabled' ? (
        <View
          style={[
            styles.noticeCard,
            { backgroundColor: colors.accentSoft, borderColor: colors.accentBorder },
          ]}
        >
          <Ionicons name="location-outline" size={18} color={colors.accentDark} />
          <Text style={[styles.noticeText, { color: colors.textPrimary }]}>
            {permissionStatus === 'denied'
              ? 'Location permission denied. Enable it in settings or set your pickup manually.'
              : 'GPS is disabled on your device. Turn on location services or set pickup manually.'}
          </Text>
          <View style={styles.noticeActions}>
            {onPressRetry ? (
              <Pressable onPress={onPressRetry} hitSlop={6}>
                <Text style={[styles.noticeLink, { color: colors.accentDark }]}>Retry</Text>
              </Pressable>
            ) : null}
            {onPressManualPickup ? (
              <Pressable onPress={onPressManualPickup} hitSlop={6}>
                <Text style={[styles.noticeLink, { color: colors.accentDark }]}>Set Pickup</Text>
              </Pressable>
            ) : null}
          </View>
        </View>
      ) : null}

      <View
        style={[
          styles.mapCard,
          { borderColor: colors.border, backgroundColor: colors.surfaceSunken },
        ]}
      >
        <InteractiveMap
          center={resolvedCenter}
          zoom={15}
          currentLocation={currentLocation}
          pickup={center && !currentLocation ? center : undefined}
          onRecenter={onRecenter}
          onMapPress={onPressMap}
          loading={loading}
          errorMessage={errorMessage}
          onRetry={onPressRetry}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.sm },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  heading: {
    ...typography.sectionHeading,
  },
  addressBadge: {
    flex: 1,
    textAlign: 'right',
    ...typography.caption,
  },
  noticeCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radii.control,
    borderWidth: 1,
  },
  noticeText: {
    flex: 1,
    ...typography.caption,
    lineHeight: 16,
  },
  noticeActions: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  noticeLink: {
    ...typography.caption,
    fontWeight: '700',
  },
  mapCard: {
    height: 196,
    borderRadius: radii.card,
    overflow: 'hidden',
    borderWidth: 1,
  },
});
