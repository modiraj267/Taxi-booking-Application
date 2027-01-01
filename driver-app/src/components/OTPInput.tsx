import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { colors, shadows, spacing, typography } from '../theme';

const LENGTH = 6;

export function OTPInput({
  value,
  onChangeText,
  error,
}: {
  value: string;
  onChangeText: (val: string) => void;
  error?: string | null;
}) {
  const refs = useRef<Array<ComponentRef<typeof TextInput> | null>>([]);
  const [focusedIndex, setFocusedIndex] = useState<number>(0);
  const digits = Array.from({ length: LENGTH }, (_, i) => value[i] ?? '');
  const reducedMotion = useReducedMotion();
  const shakeX = useSharedValue(0);

  useEffect(() => {
    if (!error || reducedMotion) return;
    shakeX.value = withSequence(
      withTiming(-8, { duration: 45 }),
      withTiming(8, { duration: 55 }),
      withTiming(-6, { duration: 55 }),
      withTiming(6, { duration: 55 }),
      withTiming(0, { duration: 45 }),
    );
  }, [error, reducedMotion, shakeX]);

  const rowAnimStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: shakeX.value }],
  }));

  const handleChange = (index: number, raw: string) => {
    const cleaned = raw.replace(/\D/g, '');

    if (cleaned.length > 1) {
      const next = cleaned.slice(0, LENGTH);
      onChangeText(next);
      const focusIdx = Math.min(next.length, LENGTH - 1);
      refs.current[focusIdx]?.focus();
      return;
    }

    const chars = digits.slice();
    chars[index] = cleaned;
    const joined = chars.join('').slice(0, LENGTH);
    onChangeText(joined);

    if (cleaned && index < LENGTH - 1) {
      refs.current[index + 1]?.focus();
    }
  };

  const handleKeyPress = (index: number, key: string) => {
    if (key === 'Backspace' && !digits[index] && index > 0) {
      refs.current[index - 1]?.focus();
      const chars = digits.slice();
      chars[index - 1] = '';
      onChangeText(chars.join(''));
    }
  };

  return (
    <View style={styles.wrap}>
      <Animated.View style={[styles.row, rowAnimStyle]}>
        {digits.map((digit, i) => (
          <OTPBox
            key={i}
            index={i}
            digit={digit}
            isFocused={focusedIndex === i}
            hasError={Boolean(error)}
            inputRef={(el) => {
              refs.current[i] = el;
            }}
            onChangeText={(txt) => handleChange(i, txt)}
            onFocus={() => setFocusedIndex(i)}
            onKeyPress={({ nativeEvent }) => handleKeyPress(i, nativeEvent.key)}
          />
        ))}
      </Animated.View>
      {error ? <Text style={styles.errorText}>{error}</Text> : null}
    </View>
  );
}

function OTPBox({
  index,
  digit,
  isFocused,
  hasError,
  inputRef,
  onChangeText,
  onFocus,
  onKeyPress,
}: {
  index: number;
  digit: string;
  isFocused: boolean;
  hasError: boolean;
  inputRef: (el: ComponentRef<typeof TextInput> | null) => void;
  onChangeText: (txt: string) => void;
  onFocus: () => void;
  onKeyPress: (e: { nativeEvent: { key: string } }) => void;
}) {
  const reducedMotion = useReducedMotion();
  const scale = useSharedValue(1);

  useEffect(() => {
    if (reducedMotion) return;
    if (digit) {
      scale.value = withSequence(
        withTiming(1.08, { duration: 70 }),
        withSpring(1, { damping: 12, stiffness: 260 }),
      );
    } else if (isFocused) {
      scale.value = withSpring(1.03, { damping: 14, stiffness: 220 });
    } else {
      scale.value = withSpring(1, { damping: 14, stiffness: 220 });
    }
  }, [digit, isFocused, reducedMotion, scale]);

  const boxStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  return (
    <Animated.View style={[styles.boxOuter, boxStyle]}>
      <TextInput
        ref={inputRef}
        value={digit}
        onChangeText={onChangeText}
        onFocus={onFocus}
        onKeyPress={onKeyPress}
        placeholder="_"
        placeholderTextColor={colors.textMuted}
        keyboardType="number-pad"
        autoComplete={index === 0 ? 'sms-otp' : 'off'}
        textContentType={index === 0 ? 'oneTimeCode' : 'none'}
        autoFocus={index === 0}
        maxLength={index === 0 ? LENGTH : 1}
        selectTextOnFocus
        accessibilityLabel={`OTP digit ${index + 1}`}
        style={[
          styles.box,
          shadows.card,
          digit ? styles.boxFilled : null,
          isFocused ? styles.boxFocused : null,
          hasError ? styles.boxError : null,
        ]}
      />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.sm },
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing.sm },
  boxOuter: { flex: 1 },
  box: {
    width: '100%',
    height: 52,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    backgroundColor: colors.surfaceSunken,
    textAlign: 'center',
    fontSize: 21,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  boxFilled: { color: colors.textPrimary, borderColor: colors.textSecondary },
  boxFocused: { borderColor: colors.accentDark, borderWidth: 2, backgroundColor: colors.surface },
  boxError: { borderColor: colors.error, borderWidth: 1.5 },
  errorText: { ...typography.caption, color: colors.error, textAlign: 'center' },
});
