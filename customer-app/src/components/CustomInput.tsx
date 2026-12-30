import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import {
  Image,
  StyleSheet,
  Text,
  TextInput,
  View,
  type ImageSourcePropType,
  type TextInputProps,
} from 'react-native';
import { layout, radii, spacing, typography } from '../theme';
import { useAppTheme } from '../theme/ThemeContext';

export function CustomInput({
  label,
  error,
  style,
  onFocus,
  onBlur,
  variant = 'floating',
  leftIcon,
  leftImageIcon,
  ...props
}: TextInputProps & {
  label?: string;
  error?: string | null;
  variant?: 'floating' | 'sunken';
  leftIcon?: keyof typeof Ionicons.glyphMap;
  leftImageIcon?: ImageSourcePropType;
}) {
  const { colors } = useAppTheme();
  const [focused, setFocused] = useState(false);

  if (variant === 'sunken') {
    return (
      <View style={styles.wrap}>
        {label ? (
          <Text style={[styles.topLabel, { color: colors.textSecondary }]}>{label}</Text>
        ) : null}
        <View
          style={[
            styles.sunkenBox,
            { backgroundColor: colors.surfaceSunken, borderColor: colors.border },
            focused && { borderColor: colors.accentDark, backgroundColor: colors.surface },
            error ? { borderColor: colors.error } : null,
          ]}
        >
          {leftImageIcon ? (
            <Image
              source={leftImageIcon}
              style={[styles.imgIcon, { tintColor: colors.textSecondary }]}
              resizeMode="contain"
            />
          ) : leftIcon ? (
            <Ionicons name={leftIcon} size={18} color={colors.textSecondary} />
          ) : null}
          <TextInput
            placeholderTextColor={colors.textMuted}
            style={[styles.sunkenInput, { color: colors.textPrimary }, style]}
            onFocus={(e) => {
              setFocused(true);
              onFocus?.(e);
            }}
            onBlur={(e) => {
              setFocused(false);
              onBlur?.(e);
            }}
            {...props}
          />
        </View>
        {error ? <Text style={[styles.error, { color: colors.error }]}>{error}</Text> : null}
      </View>
    );
  }

  return (
    <View style={styles.wrap}>
      <View
        style={[
          styles.fieldBox,
          { backgroundColor: colors.surface, borderColor: colors.borderStrong },
          focused && { borderColor: colors.accentDark, borderWidth: 1.5 },
          error ? { borderColor: colors.error } : null,
        ]}
      >
        {label ? (
          <Text
            style={[
              styles.floatingLabel,
              { backgroundColor: colors.surface, color: colors.textSecondary },
              focused && { color: colors.accentDark },
              error ? { color: colors.error } : null,
            ]}
          >
            {label}
          </Text>
        ) : null}
        <TextInput
          placeholderTextColor={colors.textMuted}
          style={[styles.input, { color: colors.textPrimary }, style]}
          onFocus={(e) => {
            setFocused(true);
            onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            onBlur?.(e);
          }}
          {...props}
        />
      </View>
      {error ? <Text style={[styles.error, { color: colors.error }]}>{error}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.xs },
  topLabel: {
    ...typography.inputLabel,
    marginBottom: 2,
  },
  sunkenBox: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: radii.control,
    borderWidth: 1.2,
    minHeight: layout.inputHeight,
    paddingHorizontal: spacing.md,
    gap: spacing.md,
  },
  sunkenInput: {
    flex: 1,
    paddingVertical: spacing.md,
    ...typography.body,
    fontSize: 15,
  },
  imgIcon: {
    width: 18,
    height: 18,
  },
  fieldBox: {
    position: 'relative',
    borderRadius: radii.control,
    borderWidth: 1.2,
    minHeight: 52,
    justifyContent: 'center',
  },
  floatingLabel: {
    position: 'absolute',
    top: -9,
    left: 12,
    paddingHorizontal: 5,
    fontSize: 11,
    fontWeight: '600',
  },
  input: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    ...typography.body,
    fontSize: 15,
  },
  error: { ...typography.caption, marginLeft: 4 },
});
