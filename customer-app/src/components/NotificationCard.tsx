import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, Text, View } from 'react-native';
import { radii, spacing, typography } from '../theme';
import { useAppTheme } from '../theme/ThemeContext';

export function NotificationCard({
  category = 'info',
  title,
  body,
  timestamp,
}: {
  category?: 'info' | 'promo' | 'cancel';
  title: string;
  body: string;
  timestamp: string;
}) {
  const { colors } = useAppTheme();

  const iconBg =
    category === 'promo'
      ? colors.successBg
      : category === 'cancel'
        ? colors.errorBg
        : colors.accentBanner;

  const iconColor =
    category === 'promo'
      ? colors.success
      : category === 'cancel'
        ? colors.error
        : colors.accentDark;

  const iconName: keyof typeof Ionicons.glyphMap =
    category === 'promo'
      ? 'pricetag'
      : category === 'cancel'
        ? 'close'
        : 'notifications';

  return (
    <View style={[styles.card, { backgroundColor: colors.surfaceSunken, borderColor: colors.border }]}>
      <View style={styles.topRow}>
        <View style={[styles.iconBox, { backgroundColor: iconBg }]}>
          <Ionicons name={iconName} size={20} color={iconColor} />
        </View>
        <View style={styles.textCol}>
          <Text style={[styles.title, { color: colors.textPrimary }]} numberOfLines={1}>
            {title}
          </Text>
          <Text style={[styles.body, { color: colors.textSecondary }]} numberOfLines={2}>
            {body}
          </Text>
        </View>
      </View>
      <Text style={[styles.time, { color: colors.textMuted }]}>{timestamp}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: radii.card,
    padding: spacing.lg,
    gap: spacing.sm,
    borderWidth: StyleSheet.hairlineWidth,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  iconBox: {
    width: 42,
    height: 42,
    borderRadius: radii.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  textCol: {
    flex: 1,
    gap: 2,
  },
  title: {
    ...typography.cardTitle,
    fontWeight: '700',
  },
  body: {
    ...typography.meta,
  },
  time: {
    ...typography.caption,
  },
});
