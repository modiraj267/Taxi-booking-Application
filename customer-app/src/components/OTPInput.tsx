import { useRef, useState, type ComponentRef } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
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
      <View style={styles.row}>
        {digits.map((digit, i) => {
          const isFocused = focusedIndex === i;
          return (
            <TextInput
              key={i}
              ref={(el) => {
                refs.current[i] = el;
              }}
              value={digit}
              onChangeText={(txt) => handleChange(i, txt)}
              onFocus={() => setFocusedIndex(i)}
              onKeyPress={({ nativeEvent }) => handleKeyPress(i, nativeEvent.key)}
              placeholder="_"
              placeholderTextColor={colors.textMuted}
              keyboardType="number-pad"
              autoComplete={i === 0 ? 'sms-otp' : 'off'}
              textContentType={i === 0 ? 'oneTimeCode' : 'none'}
              autoFocus={i === 0}
              maxLength={i === 0 ? LENGTH : 1}
              selectTextOnFocus
              accessibilityLabel={`OTP digit ${i + 1}`}
              style={[
                styles.box,
                shadows.card,
                digit ? styles.boxFilled : null,
                isFocused ? styles.boxFocused : null,
                error ? styles.boxError : null,
              ]}
            />
          );
        })}
      </View>
      {error ? <Text style={styles.errorText}>{error}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.sm },
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing.sm },
  box: {
    flex: 1,
    height: 52,
    borderRadius: 14,
    borderWidth: 1.2,
    borderColor: colors.textSecondary,
    backgroundColor: colors.surfaceSunken,
    textAlign: 'center',
    fontSize: 21,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  boxFilled: { color: colors.textPrimary },
  boxFocused: { borderColor: colors.accentDark, borderWidth: 2, backgroundColor: colors.surface },
  boxError: { borderColor: colors.error, borderWidth: 1.5 },
  errorText: { ...typography.caption, color: colors.error, textAlign: 'center' },
});
