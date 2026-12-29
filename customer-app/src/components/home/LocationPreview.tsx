import { Ionicons } from '@expo/vector-icons';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { radii, shadows, spacing, typography } from '../../theme';
import { useAppTheme } from '../../theme/ThemeContext';

const MAP_PREVIEW = require('../../assets/images/map-preview.png');

export function LocationPreview({ onPressMap }: { onPressMap: () => void }) {
  const { colors, isDark } = useAppTheme();

  return (
    <View style={styles.wrap}>
      <Text style={[styles.heading, { color: colors.textPrimary }]} accessibilityRole="header">
        Your Location
      </Text>
      <Pressable
        onPress={onPressMap}
        accessibilityRole="button"
        accessibilityLabel="Sample map preview. Tap to enter destination."
        style={({ pressed }) => [
          styles.mapCard,
          { borderColor: colors.border, backgroundColor: colors.surfaceSunken },
          pressed && { opacity: 0.92 },
        ]}
      >
        <Image
          source={MAP_PREVIEW}
          style={[styles.mapImage, isDark && styles.darkTint]}
          resizeMode="cover"
        />
        {isDark ? <View style={styles.darkOverlay} /> : null}
        <View style={[styles.badge, { backgroundColor: isDark ? 'rgba(36,36,36,0.92)' : 'rgba(255,255,255,0.94)', borderColor: colors.border }]}>
          <Ionicons name="map-outline" size={14} color={colors.accent} />
          <Text style={[styles.badgeText, { color: colors.textPrimary }]}>
            Sample map · Live GPS coming soon
          </Text>
        </View>
      </Pressable>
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
  mapCard: {
    height: 196,
    borderRadius: radii.card,
    overflow: 'hidden',
    borderWidth: 1,
    position: 'relative',
  },
  mapImage: {
    width: '100%',
    height: '100%',
  },
  darkTint: {
    opacity: 0.55,
  },
  darkOverlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'rgba(24, 24, 28, 0.35)',
  },
  badge: {
    position: 'absolute',
    bottom: spacing.sm,
    left: spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    borderRadius: radii.pill,
    borderWidth: StyleSheet.hairlineWidth,
    ...shadows.card,
  },
  badgeText: {
    fontSize: 11,
    fontWeight: '600',
  },
});
