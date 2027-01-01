import { useRef } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text } from 'react-native';
import { layout, radii, shadows, spacing, typography } from '../theme';
import { useAppTheme } from '../theme/ThemeContext';

export function CustomButton({
  label,
  onPress,
  loading = false,
  disabled = false,
  variant = 'primary',
}: {
  label: string;
  onPress: () => void;
  loading?: boolean;
  disabled?: boolean;
  variant?: 'primary' | 'secondary' | 'outlineAccent' | 'danger' | 'dangerOutline' | 'ghost';
}) {
  const { colors } = useAppTheme();
  const lastPress = useRef(0);
  const isDisabled = disabled || loading;
  const handlePress = () => {
    const now = Date.now();
    if (isDisabled || now - lastPress.current < 450) return;
    lastPress.current = now;
    onPress();
  };

  const bg =
    variant === 'primary'
      ? colors.accentDark
      : variant === 'danger'
        ? colors.error
        : variant === 'secondary' || variant === 'dangerOutline' || variant === 'outlineAccent'
          ? colors.surface
          : 'transparent';

  const fg =
    variant === 'primary' || variant === 'danger'
      ? colors.textInverse
      : variant === 'dangerOutline'
        ? colors.error
        : variant === 'outlineAccent'
          ? colors.accentDark
          : variant === 'secondary'
            ? colors.textPrimary
            : colors.textSecondary;

  const borderColor =
    variant === 'secondary'
      ? colors.borderStrong
      : variant === 'outlineAccent'
        ? colors.accentDark
        : variant === 'dangerOutline'
          ? colors.error
          : 'transparent';

  const outlined =
    variant === 'secondary' || variant === 'dangerOutline' || variant === 'outlineAccent';

  return (
    <Pressable
      onPress={handlePress}
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      disabled={isDisabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [
        styles.btn,
        { backgroundColor: bg, borderColor },
        outlined && styles.outlined,
        variant === 'primary' && !isDisabled && shadows.button,
        pressed && !isDisabled && variant === 'primary' && { backgroundColor: colors.accentPressed },
        isDisabled && styles.disabled,
        pressed && !isDisabled && styles.pressed,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={fg} size="small" />
      ) : (
        <Text style={[styles.text, { color: fg }]}>{label}</Text>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  btn: {
    minHeight: layout.buttonHeight,
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.xl,
  },
  outlined: { borderWidth: 1.4 },
  text: { ...typography.buttonLabel },
  disabled: { opacity: 0.45 },
  pressed: { opacity: 0.92, transform: [{ scale: 0.99 }] },
});
