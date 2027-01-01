import { useRef } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';
import { colors, radii, shadows, spacing, typography } from '../theme';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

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
  const reducedMotion = useReducedMotion();
  const pressScale = useSharedValue(1);
  const isDisabled = disabled || loading;

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: pressScale.value }],
  }));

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
    <AnimatedPressable
      onPress={handlePress}
      onPressIn={() => {
        if (!reducedMotion && !isDisabled) {
          pressScale.value = withSpring(0.97, { damping: 18, stiffness: 320 });
        }
      }}
      onPressOut={() => {
        if (!reducedMotion) {
          pressScale.value = withSpring(1, { damping: 16, stiffness: 260 });
        }
      }}
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      disabled={isDisabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={[
        styles.btn,
        { backgroundColor: bg, borderColor },
        (variant === 'secondary' || variant === 'dangerOutline') && styles.outlined,
        variant === 'primary' && !isDisabled && shadows.button,
        isDisabled && styles.disabled,
        animatedStyle,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={fg} size="small" />
      ) : (
        <Text style={[styles.text, { color: fg }]}>{label}</Text>
      )}
    </AnimatedPressable>
  );
}

const styles = StyleSheet.create({
  btn: {
    minHeight: 46,
    borderRadius: radii.button,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.xl,
  },
  outlined: { borderWidth: 1.2 },
  text: { ...typography.bodyMedium, fontSize: 14, fontWeight: '600' },
  disabled: { opacity: 0.45 },
});
