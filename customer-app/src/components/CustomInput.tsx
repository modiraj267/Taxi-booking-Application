import { useState } from 'react';
import { StyleSheet, Text, TextInput, View, type TextInputProps } from 'react-native';
import { colors, radii, spacing, typography } from '../theme';

export function CustomInput({
  label,
  error,
  style,
  onFocus,
  onBlur,
  ...props
}: TextInputProps & { label?: string; error?: string | null }) {
  const [focused, setFocused] = useState(false);

  return (
    <View style={styles.wrap}>
      <View
        style={[
          styles.fieldBox,
          focused && styles.fieldFocused,
          error ? styles.fieldError : null,
        ]}
      >
        {label ? (
          <Text
            style={[
              styles.floatingLabel,
              focused && { color: colors.accentDark },
              error ? { color: colors.error } : null,
            ]}
          >
            {label}
          </Text>
        ) : null}
        <TextInput
          placeholderTextColor={colors.textMuted}
          style={[styles.input, style]}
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
      {error ? <Text style={styles.error}>{error}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.xs },
  fieldBox: {
    position: 'relative',
    borderRadius: radii.control,
    borderWidth: 1.2,
    borderColor: colors.borderStrong,
    backgroundColor: colors.surface,
    minHeight: 52,
    justifyContent: 'center',
  },
  fieldFocused: { borderColor: colors.accentDark, borderWidth: 1.5 },
  fieldError: { borderColor: colors.error },
  floatingLabel: {
    position: 'absolute',
    top: -9,
    left: 12,
    paddingHorizontal: 5,
    backgroundColor: colors.surface,
    fontSize: 11,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  input: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    color: colors.textPrimary,
    ...typography.body,
    fontSize: 15,
  },
  error: { ...typography.caption, color: colors.error, marginLeft: 4 },
});
