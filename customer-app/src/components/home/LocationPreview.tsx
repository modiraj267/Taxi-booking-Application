import { StyleSheet, Text, View } from 'react-native';
import { radii, spacing, typography } from '../../theme';
import { useAppTheme } from '../../theme/ThemeContext';
import { MapCanvas } from '../map/MapCanvas';

export function LocationPreview({ onPressMap }: { onPressMap: () => void }) {
  const { colors } = useAppTheme();

  return (
    <View style={styles.wrap}>
      <Text style={[styles.heading, { color: colors.textPrimary }]} accessibilityRole="header">
        Your Location
      </Text>
      <View
        style={[
          styles.mapCard,
          { borderColor: colors.border, backgroundColor: colors.surfaceSunken },
        ]}
      >
        <MapCanvas
          interactive
          onMovePin={onPressMap}
          pickup={{ xRatio: 0.5, yRatio: 0.5 }}
          hintBadge="Tap map to set pickup & destination · Live GPS pending"
        />
      </View>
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
