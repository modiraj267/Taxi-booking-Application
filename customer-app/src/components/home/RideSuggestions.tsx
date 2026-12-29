import { Ionicons } from '@expo/vector-icons';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { radii, spacing, typography } from '../../theme';
import { useAppTheme } from '../../theme/ThemeContext';

const AUTO_IMAGE = require('../../assets/images/local-ride-auto.png');

export function RideSuggestions({
  onPressLocalRide,
  onPressUnavailable,
}: {
  onPressLocalRide: () => void;
  onPressUnavailable: (optionName: string) => void;
}) {
  const { colors } = useAppTheme();

  return (
    <View style={styles.wrap}>
      <Text style={[styles.heading, { color: colors.textPrimary }]} accessibilityRole="header">
        Ride Suggestions
      </Text>
      <View style={styles.row}>
        <Pressable
          onPress={onPressLocalRide}
          accessibilityRole="button"
          accessibilityLabel="Local Ride"
          style={({ pressed }) => [styles.item, pressed && { opacity: 0.8 }]}
        >
          <View style={[styles.tile, { backgroundColor: colors.surfaceSunken }]}>
            <Image source={AUTO_IMAGE} style={styles.autoImg} resizeMode="contain" />
          </View>
          <Text style={[styles.label, { color: colors.textPrimary }]}>Local Ride</Text>
        </Pressable>

        <Pressable
          onPress={() => onPressUnavailable('Rentals')}
          accessibilityRole="button"
          accessibilityLabel="Rentals (coming soon)"
          style={({ pressed }) => [styles.item, pressed && { opacity: 0.8 }]}
        >
          <View style={[styles.tile, { backgroundColor: colors.surfaceSunken }]}>
            <Ionicons name="car-sport" size={40} color={colors.textSecondary} />
          </View>
          <Text style={[styles.label, { color: colors.textPrimary }]}>Rentals</Text>
        </Pressable>

        <Pressable
          onPress={() => onPressUnavailable('Reserve')}
          accessibilityRole="button"
          accessibilityLabel="Reserve (coming soon)"
          style={({ pressed }) => [styles.item, pressed && { opacity: 0.8 }]}
        >
          <View style={[styles.tile, { backgroundColor: colors.surfaceSunken }]}>
            <Ionicons name="bicycle" size={38} color={colors.accent} />
          </View>
          <Text style={[styles.label, { color: colors.textPrimary }]}>Reserve</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.sm },
  heading: {
    ...typography.heading,
    fontSize: 17,
    fontWeight: '700',
  },
  row: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  item: {
    flex: 1,
    alignItems: 'center',
    gap: spacing.xs,
  },
  tile: {
    width: '100%',
    height: 78,
    borderRadius: radii.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
  autoImg: {
    width: 66,
    height: 56,
  },
  label: {
    fontSize: 12,
    fontWeight: '500',
    textAlign: 'center',
  },
});
