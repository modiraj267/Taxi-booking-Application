import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { radii, spacing, typography } from '../theme';
import { useAppTheme } from '../theme/ThemeContext';

export function LocationCard({
  label,
  address,
  category = 'home',
  onPress,
  onDelete,
}: {
  label: string;
  address: string;
  category?: 'home' | 'work' | 'other';
  onPress?: () => void;
  onDelete?: () => void;
}) {
  const { colors } = useAppTheme();

  const iconName: keyof typeof Ionicons.glyphMap =
    category === 'work' ? 'briefcase' : category === 'other' ? 'location' : 'home';

  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      style={({ pressed }) => [
        styles.card,
        { backgroundColor: colors.surfaceSunken, borderColor: colors.border },
        pressed && onPress && { opacity: 0.88 },
      ]}
    >
      <View style={styles.topRow}>
        <View style={styles.leftTitle}>
          <Ionicons name={iconName} size={18} color={colors.accentDark} />
          <Text style={[styles.label, { color: colors.textPrimary }]} numberOfLines={1}>
            {label}
          </Text>
        </View>
        {onDelete ? (
          <Pressable
            onPress={onDelete}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel={`Delete ${label}`}
            style={[styles.trashBtn, { backgroundColor: colors.errorBg }]}
          >
            <Ionicons name="trash-outline" size={16} color={colors.error} />
          </Pressable>
        ) : null}
      </View>
      <Text style={[styles.address, { color: colors.textSecondary }]} numberOfLines={2}>
        {address}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: radii.control,
    padding: spacing.lg,
    gap: spacing.sm,
    borderWidth: StyleSheet.hairlineWidth,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  leftTitle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    flex: 1,
  },
  label: {
    ...typography.cardTitle,
    fontWeight: '700',
  },
  trashBtn: {
    width: 30,
    height: 30,
    borderRadius: radii.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  address: {
    ...typography.meta,
    lineHeight: 19,
  },
});
