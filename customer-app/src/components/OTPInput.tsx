import { useRef, type ComponentRef } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import { colors, radii, spacing, typography } from '../theme';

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
  const digits = Array.from({ length: LENGTH }, (_, i) => value[i] ?? '');

  const handleChange = (index: number, raw: string) => {
    const cleaned = raw.replace(/\D/g, '');

    // Full paste / SMS autofill support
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
      <Text style={styles.label}>6-Digit Verification Code</Text>
      <View style={styles.row}>
        {digits.map((digit, i) => (
          <TextInput
            key={i}
            ref={(el) => {
              refs.current[i] = el;
            }}
            value={digit}
            onChangeText={(txt) => handleChange(i, txt)}
            onKeyPress={({ nativeEvent }) => handleKeyPress(i, nativeEvent.key)}
            keyboardType="number-pad"
            autoComplete={i === 0 ? 'sms-otp' : 'off'}
            textContentType={i === 0 ? 'oneTimeCode' : 'none'}
            autoFocus={i === 0}
            maxLength={i === 0 ? LENGTH : 1}
            selectTextOnFocus
            accessibilityLabel={`OTP digit ${i + 1}`}
            style={[
              styles.box,
              digit ? styles.boxFilled : null,
              error ? styles.boxError : null,
            ]}
          />
        ))}
      </View>
      {error ? <Text style={styles.errorText}>{error}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.sm },
  label: { ...typography.meta, fontWeight: '600', color: colors.textSecondary },
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing.sm },
  box: {
    flex: 1,
    height: 56,
    borderRadius: radii.control,
    borderWidth: 1.5,
    borderColor: colors.borderStrong,
    backgroundColor: colors.surface,
    textAlign: 'center',
    fontSize: 22,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  boxFilled: { borderColor: colors.accentDark, backgroundColor: colors.accentSoft },
  boxError: { borderColor: colors.error },
  errorText: { ...typography.caption, color: colors.error },
});
