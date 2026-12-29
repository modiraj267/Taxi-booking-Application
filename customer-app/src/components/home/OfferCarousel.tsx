import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { radii, spacing } from '../../theme';
import { useAppTheme } from '../../theme/ThemeContext';

// Single neutral editorial slide (no invented discounts or fake offers API)
export function OfferCarousel({ onPressKnowMore }: { onPressKnowMore: () => void }) {
  const { colors } = useAppTheme();

  return (
    <Pressable
      onPress={onPressKnowMore}
      accessibilityRole="button"
      accessibilityLabel="Your Price, your ride! Know More"
      style={({ pressed }) => [styles.card, pressed && { opacity: 0.92 }]}
    >
      <View style={[styles.left, { backgroundColor: colors.accentBanner }]}>
        <Text style={styles.title}>Your Price, your ride!</Text>
        <View style={styles.linkRow}>
          <Text style={styles.linkText}>Know More</Text>
          <Ionicons name="arrow-forward" size={14} color="#242424" />
        </View>
        {/* Real slide count: 1 editorial slide */}
        <View style={styles.dots}>
          <View style={[styles.dot, { backgroundColor: colors.accentDark }]} />
        </View>
      </View>
      <View style={[styles.right, { backgroundColor: colors.accentDark }]}>
        <Ionicons name="car-sport" size={56} color="#FFFFFF" />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    borderRadius: radii.card,
    overflow: 'hidden',
    minHeight: 132,
  },
  left: {
    flex: 1.55,
    padding: spacing.lg,
    justifyContent: 'space-between',
  },
  title: {
    fontSize: 16,
    fontWeight: '700',
    color: '#242424',
  },
  linkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: spacing.xs,
  },
  linkText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#242424',
  },
  dots: {
    flexDirection: 'row',
    gap: 6,
    marginTop: spacing.md,
  },
  dot: {
    width: 18,
    height: 5,
    borderRadius: radii.pill,
  },
  right: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
