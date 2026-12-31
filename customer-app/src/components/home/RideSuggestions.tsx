import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { radii, spacing, typography } from '../../theme';
import { useAppTheme } from '../../theme/ThemeContext';

const AUTO_IMAGE = require('../../assets/images/local-ride-auto.png');

function SilverSedanArt() {
  return (
    <View style={styles.sedanWrap}>
      <View style={styles.sedanCabin}>
        <View style={styles.sedanGlass} />
      </View>
      <View style={styles.sedanBody}>
        <View style={styles.sedanLight} />
      </View>
      <View style={styles.sedanWheels}>
        <View style={styles.miniWheel} />
        <View style={styles.miniWheel} />
      </View>
    </View>
  );
}

function OrangeScooterArt() {
  return (
    <View style={styles.scooterWrap}>
      <View style={styles.scooterMirror} />
      <View style={styles.scooterBody}>
        <View style={styles.scooterSeat} />
        <View style={styles.scooterStem} />
      </View>
      <View style={styles.scooterWheels}>
        <View style={styles.miniWheel} />
        <View style={styles.miniWheel} />
      </View>
    </View>
  );
}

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
            <SilverSedanArt />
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
            <OrangeScooterArt />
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
    width: 64,
    height: 54,
  },
  sedanWrap: {
    width: 64,
    alignItems: 'center',
    transform: [{ rotate: '-6deg' }],
  },
  sedanCabin: {
    width: 38,
    height: 12,
    backgroundColor: '#C9CDD4',
    borderTopLeftRadius: 10,
    borderTopRightRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sedanGlass: {
    width: 28,
    height: 7,
    backgroundColor: '#2B303A',
    borderRadius: 3,
  },
  sedanBody: {
    width: 60,
    height: 15,
    backgroundColor: '#DCE0E6',
    borderRadius: 7,
    alignItems: 'flex-end',
    justifyContent: 'center',
    paddingRight: 4,
  },
  sedanLight: {
    width: 7,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#FFFFFF',
  },
  sedanWheels: {
    width: 44,
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: -6,
  },
  miniWheel: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: '#242424',
    borderWidth: 2,
    borderColor: '#A1A1AA',
  },
  scooterWrap: {
    width: 56,
    height: 42,
    alignItems: 'center',
    justifyContent: 'flex-end',
  },
  scooterMirror: {
    position: 'absolute',
    top: 4,
    right: 14,
    width: 6,
    height: 10,
    borderRightWidth: 2,
    borderTopWidth: 2,
    borderColor: '#52525B',
  },
  scooterBody: {
    width: 46,
    height: 18,
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
  },
  scooterSeat: {
    width: 24,
    height: 11,
    backgroundColor: '#EB8D00',
    borderTopLeftRadius: 6,
    borderTopRightRadius: 4,
    borderBottomLeftRadius: 8,
    borderTopWidth: 3,
    borderColor: '#27272A',
  },
  scooterStem: {
    width: 14,
    height: 22,
    backgroundColor: '#FEA524',
    borderTopLeftRadius: 6,
    borderTopRightRadius: 6,
  },
  scooterWheels: {
    width: 42,
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: -4,
  },
  label: {
    fontSize: 12,
    fontWeight: '500',
    textAlign: 'center',
  },
});
