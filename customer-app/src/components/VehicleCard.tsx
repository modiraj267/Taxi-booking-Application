import { Ionicons } from '@expo/vector-icons';
import { Image, Pressable, StyleSheet, Text, View, type ImageSourcePropType } from 'react-native';
import { radii, shadows, spacing, typography } from '../theme';
import { useAppTheme } from '../theme/ThemeContext';

function YellowCarGraphic() {
  return (
    <View style={styles.carWrap}>
      <View style={styles.carCabin}>
        <View style={styles.carWinLeft} />
        <View style={styles.carWinRight} />
      </View>
      <View style={styles.carBody}>
        <View style={styles.carLight} />
      </View>
      <View style={styles.carWheels}>
        <View style={styles.carWheel}>
          <View style={styles.carRim} />
        </View>
        <View style={styles.carWheel}>
          <View style={styles.carRim} />
        </View>
      </View>
    </View>
  );
}

export function VehicleCard({
  title,
  seatsLabel,
  fareLabel,
  etaLabel,
  selected,
  imageSource,
  onPress,
}: {
  title: string;
  seatsLabel: string;
  fareLabel: string;
  etaLabel: string;
  selected: boolean;
  imageSource?: ImageSourcePropType;
  fallbackIcon?: keyof typeof Ionicons.glyphMap;
  onPress: () => void;
}) {
  const { colors } = useAppTheme();

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      style={({ pressed }) => [
        styles.card,
        {
          backgroundColor: colors.surface,
          borderColor: selected ? colors.accentDark : colors.border,
          borderWidth: selected ? 1.5 : 1,
        },
        !selected && shadows.card,
        pressed && { opacity: 0.9 },
      ]}
    >
      <View style={styles.left}>
        <Text
          style={[
            styles.title,
            { color: selected ? colors.accentDark : colors.textPrimary },
          ]}
        >
          {title}
        </Text>
        <Text style={[styles.seats, { color: colors.textSecondary }]}>{seatsLabel}</Text>
        <View style={styles.metaRow}>
          <Text
            style={[
              styles.fare,
              { color: selected ? colors.accentDark : colors.textPrimary },
            ]}
          >
            {fareLabel}
          </Text>
          <View style={styles.etaRow}>
            <Ionicons name="time" size={14} color={colors.textSecondary} />
            <Text style={[styles.eta, { color: colors.textSecondary }]}>{etaLabel}</Text>
          </View>
        </View>
      </View>

      <View style={styles.artWrap}>
        {imageSource ? (
          <Image source={imageSource} style={styles.artImg} resizeMode="contain" />
        ) : (
          <YellowCarGraphic />
        )}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: radii.card,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    minHeight: 88,
  },
  left: {
    flex: 1,
    gap: 4,
  },
  title: {
    ...typography.heading,
    fontWeight: '700',
  },
  seats: {
    ...typography.caption,
  },
  metaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: spacing.sm,
    marginTop: 2,
  },
  fare: {
    ...typography.priceValue,
    fontSize: 15,
  },
  etaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  eta: {
    ...typography.caption,
  },
  artWrap: {
    width: 84,
    height: 60,
    alignItems: 'center',
    justifyContent: 'center',
  },
  artImg: {
    width: 78,
    height: 54,
  },
  carWrap: {
    width: 74,
    alignItems: 'center',
  },
  carCabin: {
    width: 48,
    height: 15,
    backgroundColor: '#F59E0B',
    borderTopLeftRadius: 12,
    borderTopRightRadius: 10,
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 5,
    paddingTop: 3,
  },
  carWinLeft: {
    width: '44%',
    height: 9,
    backgroundColor: '#1F2937',
    borderTopLeftRadius: 8,
    borderRadius: 2,
  },
  carWinRight: {
    width: '44%',
    height: 9,
    backgroundColor: '#1F2937',
    borderTopRightRadius: 6,
    borderRadius: 2,
  },
  carBody: {
    width: 72,
    height: 17,
    backgroundColor: '#FBBF24',
    borderRadius: 8,
    alignItems: 'flex-end',
    justifyContent: 'center',
    paddingRight: 4,
  },
  carLight: {
    width: 7,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#FEF3C7',
  },
  carWheels: {
    width: 54,
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: -7,
  },
  carWheel: {
    width: 15,
    height: 15,
    borderRadius: 7.5,
    backgroundColor: '#1F2937',
    alignItems: 'center',
    justifyContent: 'center',
  },
  carRim: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#E5E7EB',
  },
});
