import { Ionicons } from '@expo/vector-icons';
import { Image, Pressable, StyleSheet, Text, View, type ImageSourcePropType } from 'react-native';
import { radii, spacing, typography } from '../theme';
import { useAppTheme } from '../theme/ThemeContext';

export function AccountMenuItem({
  label,
  imageIcon,
  ionIcon,
  onPress,
  showDivider = true,
}: {
  label: string;
  imageIcon?: ImageSourcePropType;
  ionIcon?: keyof typeof Ionicons.glyphMap;
  onPress: () => void;
  showDivider?: boolean;
}) {
  const { colors } = useAppTheme();

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [
        styles.row,
        showDivider && {
          borderBottomWidth: StyleSheet.hairlineWidth,
          borderBottomColor: colors.border,
        },
        pressed && { backgroundColor: colors.surfaceSunken },
      ]}
    >
      <View style={styles.left}>
        <View style={[styles.iconBox, { backgroundColor: colors.surfaceSunken }]}>
          {imageIcon ? (
            <Image
              source={imageIcon}
              style={[styles.iconImg, { tintColor: colors.textPrimary }]}
              resizeMode="contain"
            />
          ) : ionIcon ? (
            <Ionicons name={ionIcon} size={18} color={colors.textPrimary} />
          ) : null}
        </View>
        <Text style={[styles.label, { color: colors.textPrimary }]} numberOfLines={1}>
          {label}
        </Text>
      </View>

      <View style={[styles.chevronCircle, { borderColor: colors.textPrimary }]}>
        <Ionicons name="chevron-forward" size={13} color={colors.textPrimary} />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.md,
    minHeight: 56,
  },
  left: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    flex: 1,
  },
  iconBox: {
    width: 36,
    height: 36,
    borderRadius: radii.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconImg: {
    width: 18,
    height: 18,
  },
  label: {
    ...typography.cardTitle,
    fontWeight: '500',
    flex: 1,
  },
  chevronCircle: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 1.4,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
