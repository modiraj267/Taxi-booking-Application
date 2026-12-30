import { StyleSheet, Text, View } from 'react-native';
import { radii, shadows, spacing } from '../../theme';
import { useAppTheme } from '../../theme/ThemeContext';

export function MapMarker({
  variant = 'pickup',
  calloutTitle,
  calloutSubtitle,
  badgeLabel,
}: {
  variant?: 'pickup' | 'drop';
  calloutTitle?: string;
  calloutSubtitle?: string;
  badgeLabel?: string;
}) {
  const { colors } = useAppTheme();
  const isPickup = variant === 'pickup';
  const dotColor = isPickup ? colors.mapMarkerPickup : colors.mapMarkerDrop;

  return (
    <View style={styles.anchor} pointerEvents="none">
      <View style={[styles.outerHalo, { backgroundColor: isPickup ? 'rgba(235, 141, 0, 0.16)' : 'rgba(206, 66, 67, 0.16)' }]}>
        <View style={[styles.innerHalo, { backgroundColor: isPickup ? 'rgba(235, 141, 0, 0.30)' : 'rgba(206, 66, 67, 0.30)' }]}>
          <View style={[styles.core, { backgroundColor: '#242424', borderColor: dotColor }]} />
        </View>
      </View>

      {badgeLabel ? (
        <View style={[styles.orangePill, { backgroundColor: colors.accentDark }]}>
          <Text style={styles.orangePillText} numberOfLines={1}>
            {badgeLabel}
          </Text>
        </View>
      ) : null}

      {calloutTitle ? (
        <View style={[styles.callout, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <View style={styles.calloutHead}>
            <View style={[styles.calloutDot, { backgroundColor: dotColor }]} />
            <Text style={[styles.calloutTitle, { color: dotColor }]} numberOfLines={1}>
              {calloutTitle}
            </Text>
          </View>
          {calloutSubtitle ? (
            <Text style={[styles.calloutSub, { color: colors.textPrimary }]} numberOfLines={1}>
              {calloutSubtitle}
            </Text>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  anchor: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  outerHalo: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  innerHalo: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  core: {
    width: 10,
    height: 10,
    borderRadius: 5,
    borderWidth: 2,
  },
  orangePill: {
    position: 'absolute',
    left: 42,
    top: 4,
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    borderRadius: radii.sm,
    maxWidth: 160,
    ...shadows.card,
  },
  orangePillText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '600',
  },
  callout: {
    position: 'absolute',
    left: 44,
    top: 2,
    minWidth: 132,
    maxWidth: 164,
    borderRadius: radii.sm,
    paddingHorizontal: spacing.sm,
    paddingVertical: 6,
    borderWidth: StyleSheet.hairlineWidth,
    ...shadows.card,
  },
  calloutHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  calloutDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  calloutTitle: {
    fontSize: 11,
    fontWeight: '600',
  },
  calloutSub: {
    fontSize: 11,
    fontWeight: '500',
    marginTop: 2,
  },
});
