import { Ionicons } from '@expo/vector-icons';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { layout, shadows, spacing, typography } from '../theme';
import { useAppTheme } from '../theme/ThemeContext';

export function CustomHeader({
  title,
  onBack,
  backIcon = 'arrow-back',
  elevated = false,
  align = 'center',
  rightAction,
}: {
  title?: string;
  onBack?: () => void;
  backIcon?: keyof typeof Ionicons.glyphMap;
  elevated?: boolean;
  align?: 'center' | 'left';
  rightAction?: ReactNode;
}) {
  const { colors } = useAppTheme();

  return (
    <View
      style={[
        styles.row,
        { backgroundColor: colors.surface },
        elevated && [styles.elevated, { borderBottomColor: colors.border }],
      ]}
    >
      {onBack ? (
        <Pressable
          onPress={onBack}
          style={styles.back}
          hitSlop={10}
          accessibilityRole="button"
          accessibilityLabel="Go back"
        >
          <Ionicons name={backIcon} size={22} color={colors.textPrimary} />
        </Pressable>
      ) : align === 'center' ? (
        <View style={styles.spacer} />
      ) : null}

      <Text
        style={[
          styles.title,
          { color: colors.textPrimary },
          align === 'left' && {
            flex: 1,
            textAlign: 'left',
            marginLeft: onBack ? spacing.xs : spacing.sm,
          },
        ]}
        numberOfLines={1}
        accessibilityRole="header"
      >
        {title ?? ''}
      </Text>

      {rightAction ? (
        <View style={styles.rightSlot}>{rightAction}</View>
      ) : align === 'center' ? (
        <View style={styles.spacer} />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: layout.headerHeight,
    paddingHorizontal: spacing.md,
  },
  elevated: {
    borderBottomWidth: StyleSheet.hairlineWidth,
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
  rightSlot: {
    minWidth: 40,
    alignItems: 'flex-end',
    justifyContent: 'center',
  },
  title: {
    ...typography.screenTitle,
    fontSize: 18,
    textAlign: 'center',
  },
});
