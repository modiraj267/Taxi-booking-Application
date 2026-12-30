import { StyleSheet, Text, View } from 'react-native';
import { radii, spacing, typography } from '../theme';
import { useAppTheme } from '../theme/ThemeContext';

export function StatusBadge({
  label,
  tone = 'warning',
}: {
  label: string;
  tone?: 'success' | 'warning' | 'error' | 'neutral';
}) {
  const { colors } = useAppTheme();

  const bg =
    tone === 'success'
      ? colors.successBg
      : tone === 'error'
        ? colors.errorBg
        : tone === 'warning'
          ? colors.warningBg
          : colors.surfaceSunken;

  const fg =
    tone === 'success'
      ? colors.success
      : tone === 'error'
        ? colors.error
        : tone === 'warning'
          ? colors.accentDark
          : colors.textSecondary;

  return (
    <View style={[styles.badge, { backgroundColor: bg }]}>
      <Text style={[styles.text, { color: fg }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
    borderRadius: radii.sm,
    alignSelf: 'flex-start',
  },
  text: {
    ...typography.statusLabel,
  },
});
