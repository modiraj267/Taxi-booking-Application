import { Ionicons } from '@expo/vector-icons';
import { Image, Pressable, StyleSheet, Text, View, type ImageSourcePropType } from 'react-native';
import { radii, shadows, spacing, typography } from '../theme';
import { useAppTheme } from '../theme/ThemeContext';

export function VehicleCard({
  title,
  seatsLabel,
  fareLabel,
  etaLabel,
  selected,
  imageSource,
  fallbackIcon = 'car',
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
          <Ionicons
            name={fallbackIcon}
            size={48}
            color={selected ? colors.accentDark : colors.textSecondary}
          />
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
    alignItems: 'center',
    gap: spacing.md,
    marginTop: 2,
  },
  fare: {
    ...typography.priceValue,
    fontSize: 16,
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
});
