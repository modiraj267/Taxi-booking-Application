import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, shadows, spacing, typography } from '../theme';

export function CustomHeader({
  title,
  onBack,
  elevated = false,
  align = 'center',
}: {
  title?: string;
  onBack?: () => void;
  elevated?: boolean;
  align?: 'center' | 'left';
}) {
  return (
    <View style={[styles.row, elevated && styles.elevated]}>
      {onBack ? (
        <Pressable
          onPress={onBack}
          style={styles.back}
          hitSlop={10}
          accessibilityRole="button"
          accessibilityLabel="Go back"
        >
          <Ionicons name="arrow-back" size={22} color={colors.textPrimary} />
        </Pressable>
      ) : (
        <View style={align === 'center' ? styles.spacer : null} />
      )}
      <Text
        style={[
          styles.title,
          align === 'left' && { flex: 1, textAlign: 'left', marginLeft: onBack ? spacing.sm : 0 },
        ]}
        numberOfLines={1}
      >
        {title ?? ''}
      </Text>
      {align === 'center' ? <View style={styles.spacer} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 52,
    paddingHorizontal: spacing.md,
    backgroundColor: colors.surface,
  },
  elevated: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
    ...shadows.header,
  },
  back: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  spacer: { width: 40 },
  title: { ...typography.heading, fontSize: 17, color: colors.textPrimary, textAlign: 'center' },
});
