import { useRef } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text } from 'react-native';
import { colors, radii, shadows, spacing, typography } from '../theme';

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
  variant?: 'primary' | 'secondary' | 'danger' | 'dangerOutline' | 'ghost';
}) {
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
        : variant === 'secondary' || variant === 'dangerOutline'
          ? colors.surface
          : 'transparent';
  const fg =
    variant === 'primary' || variant === 'danger'
      ? colors.textInverse
      : variant === 'dangerOutline'
        ? colors.error
        : variant === 'secondary'
          ? colors.textPrimary
          : colors.textSecondary;
  const borderColor =
    variant === 'secondary'
      ? colors.borderStrong
      : variant === 'dangerOutline'
        ? colors.error
        : 'transparent';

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
        (variant === 'secondary' || variant === 'dangerOutline') && styles.outlined,
        variant === 'primary' && !isDisabled && shadows.button,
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
    minHeight: 48,
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.xl,
  },
  outlined: { borderWidth: 1.2 },
  text: { ...typography.bodyMedium, fontWeight: '600' },
  disabled: { opacity: 0.45 },
  pressed: { opacity: 0.88, transform: [{ scale: 0.99 }] },
});
