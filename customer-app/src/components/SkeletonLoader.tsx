import { StyleSheet, View } from 'react-native';
import { radii, spacing } from '../theme';
import { useAppTheme } from '../theme/ThemeContext';

export function SkeletonLoader({ rows = 3 }: { rows?: number }) {
  const { colors } = useAppTheme();

  return (
    <View style={styles.wrap}>
      {Array.from({ length: rows }).map((_, idx) => (
        <View
          key={idx}
          style={[
            styles.card,
            { backgroundColor: colors.surfaceSunken, borderColor: colors.border },
          ]}
        >
          <View style={[styles.avatar, { backgroundColor: colors.borderStrong }]} />
          <View style={styles.lines}>
            <View style={[styles.linePrimary, { backgroundColor: colors.borderStrong }]} />
            <View style={[styles.lineSecondary, { backgroundColor: colors.border }]} />
          </View>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    gap: spacing.md,
    padding: spacing.lg,
  },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.lg,
    borderRadius: radii.card,
    borderWidth: StyleSheet.hairlineWidth,
  },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
  },
  lines: {
    flex: 1,
    gap: spacing.sm,
  },
  linePrimary: {
    height: 14,
    borderRadius: 7,
    width: '62%',
  },
  lineSecondary: {
    height: 12,
    borderRadius: 6,
    width: '88%',
  },
});
