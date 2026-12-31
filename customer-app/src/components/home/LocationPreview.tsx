import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { radii, spacing, typography } from '../../theme';
import { useAppTheme } from '../../theme/ThemeContext';
import type { LatLng } from '../../utils/maps';
import { InteractiveMap } from '../map/InteractiveMap';


export function LocationPreview({
  center,
  currentLocation,
  addressLabel,
  retryLabel,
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
  retryLabel?: string;
  loading?: boolean;
  errorMessage?: string | null;
  onRecenter?: () => void;
  onPressMap: () => void;
  onPressRetry?: () => void;
  onPressManualPickup?: () => void;
}) {
  const { colors } = useAppTheme();
  const resolvedCenter = center ?? currentLocation;

  return (
    <View style={styles.wrap}>
      <View style={styles.headerRow}>
        <Text style={[styles.heading, { color: colors.textPrimary }]} accessibilityRole="header">
          {center ? 'Pickup location' : 'Your location'}
        </Text>
        {addressLabel ? (
          <Text style={[styles.addressBadge, { color: colors.textSecondary }]} numberOfLines={1}>
            {addressLabel}
          </Text>
        ) : null}
      </View>

      {!resolvedCenter || errorMessage ? (
        <View
          style={[
            styles.noticeCard,
            { backgroundColor: colors.accentSoft, borderColor: colors.accentBorder },
          ]}
        >
          <Ionicons name="location-outline" size={18} color={colors.accentDark} />
          <Text style={[styles.noticeText, { color: colors.textPrimary }]}>
            {loading ? 'Finding your location...' : errorMessage || 'Select a pickup point.'}
          </Text>
          <View style={styles.noticeActions}>
            {onPressRetry && !loading ? (
              <Pressable onPress={onPressRetry} hitSlop={6}>
                <Text style={[styles.noticeLink, { color: colors.accentDark }]}>{retryLabel || 'Retry'}</Text>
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

      {resolvedCenter ? <View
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
          onRetry={onPressRetry}
        />
      </View> : null}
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
