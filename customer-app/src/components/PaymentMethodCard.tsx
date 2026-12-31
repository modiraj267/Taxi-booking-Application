import { Ionicons } from '@expo/vector-icons';
import type { ReactNode } from 'react';
import { Image, Pressable, StyleSheet, Text, View, type ImageSourcePropType } from 'react-native';
import { radii, spacing, typography } from '../theme';
import { useAppTheme } from '../theme/ThemeContext';

export function PaymentMethodCard({
  title,
  subtitle,
  onPressSubtitle,
  rightText,
  imageIcon,
  ionIcon,
  iconBg,
  iconColor,
  selected = false,
  selectionMode = 'radio',
  expanded = false,
  onPress,
  children,
}: {
  title: string;
  subtitle?: string;
  onPressSubtitle?: () => void;
  rightText?: string;
  imageIcon?: ImageSourcePropType;
  ionIcon?: keyof typeof Ionicons.glyphMap;
  iconBg?: string;
  iconColor?: string;
  selected?: boolean;
  selectionMode?: 'radio' | 'checkbox' | 'chevron' | 'none';
  expanded?: boolean;
  onPress: () => void;
  children?: ReactNode;
}) {
  const { colors } = useAppTheme();

  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: colors.surface,
          borderColor: selected ? colors.accentDark : colors.borderStrong,
          borderWidth: selected ? 1.4 : 1,
        },
      ]}
    >
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityState={{ selected }}
        style={({ pressed }) => [styles.row, pressed && { opacity: 0.85 }]}
      >
        <View style={[styles.iconBox, { backgroundColor: iconBg ?? colors.surfaceSunken }]}>
          {imageIcon ? (
            <Image
              source={imageIcon}
              style={[styles.iconImg, { tintColor: iconColor ?? colors.accentDark }]}
              resizeMode="contain"
            />
          ) : ionIcon ? (
            <Ionicons name={ionIcon} size={18} color={iconColor ?? colors.textPrimary} />
          ) : null}
        </View>

        <View style={styles.body}>
          <Text style={[styles.title, { color: colors.textPrimary }]}>{title}</Text>
          {subtitle ? (
            onPressSubtitle ? (
              <Pressable onPress={onPressSubtitle} hitSlop={6}>
                <Text style={[styles.subtitle, { color: colors.accentDark }]}>{subtitle}</Text>
              </Pressable>
            ) : (
              <Text style={[styles.subtitle, { color: colors.accentDark }]}>{subtitle}</Text>
            )
          ) : null}
        </View>

        {rightText ? (
          <Text style={[styles.rightText, { color: colors.textPrimary }]}>{rightText}</Text>
        ) : null}

        {selectionMode === 'checkbox' ? (
          <View
            style={[
              styles.checkbox,
              {
                borderColor: selected ? colors.accentDark : colors.borderStrong,
                backgroundColor: selected ? colors.accentDark : 'transparent',
              },
            ]}
          >
            {selected ? <Ionicons name="checkmark" size={14} color="#FFFFFF" /> : null}
          </View>
        ) : selectionMode === 'radio' ? (
          <View
            style={[
              styles.radio,
              { borderColor: selected ? colors.accentDark : colors.borderStrong },
            ]}
          >
            {selected ? (
              <View style={[styles.radioDot, { backgroundColor: colors.accentDark }]} />
            ) : null}
          </View>
        ) : selectionMode === 'chevron' ? (
          <View style={styles.expandRow}>
            <Text style={[styles.selectApp, { color: colors.accentDark }]}>Select App</Text>
            <Ionicons
              name={expanded ? 'chevron-up' : 'chevron-down'}
              size={16}
              color={colors.accentDark}
            />
          </View>
        ) : null}
      </Pressable>

      {expanded && children ? (
        <View style={[styles.childrenWrap, { borderTopColor: colors.border }]}>{children}</View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: radii.control,
    overflow: 'hidden',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    minHeight: 58,
  },
  iconBox: {
    width: 34,
    height: 34,
    borderRadius: radii.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconImg: {
    width: 18,
    height: 18,
  },
  body: {
    flex: 1,
    gap: 2,
  },
  title: {
    ...typography.cardTitle,
  },
  subtitle: {
    fontSize: 11,
    fontWeight: '600',
  },
  rightText: {
    ...typography.bodyMedium,
    marginRight: spacing.xs,
  },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radio: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  expandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  selectApp: {
    fontSize: 12,
    fontWeight: '600',
  },
  childrenWrap: {
    borderTopWidth: StyleSheet.hairlineWidth,
    padding: spacing.md,
  },
});
