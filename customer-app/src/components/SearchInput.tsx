import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, TextInput, View, type TextInputProps } from 'react-native';
import { layout, radii, spacing, typography } from '../theme';
import { useAppTheme } from '../theme/ThemeContext';

export function SearchInput({
  value,
  onChangeText,
  placeholder = 'Search',
  surface = 'white',
  ...props
}: TextInputProps & {
  value: string;
  onChangeText: (val: string) => void;
  surface?: 'white' | 'sunken';
}) {
  const { colors } = useAppTheme();

  return (
    <View
      style={[
        styles.wrap,
        {
          backgroundColor: surface === 'sunken' ? colors.surfaceSunken : colors.surface,
          borderColor: surface === 'sunken' ? colors.border : colors.borderStrong,
        },
      ]}
    >
      <Ionicons name="search-outline" size={20} color={colors.textSecondary} />
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={colors.textMuted}
        style={[styles.input, { color: colors.textPrimary }]}
        {...props}
      />
      {value.length > 0 ? (
        <Pressable onPress={() => onChangeText('')} hitSlop={8} accessibilityLabel="Clear search">
          <Ionicons name="close-circle" size={18} color={colors.textMuted} />
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: layout.inputHeight - 2,
    borderRadius: radii.control,
    borderWidth: 1,
    paddingHorizontal: spacing.md,
    gap: spacing.sm,
  },
  input: {
    flex: 1,
    ...typography.body,
    paddingVertical: spacing.sm,
  },
});
