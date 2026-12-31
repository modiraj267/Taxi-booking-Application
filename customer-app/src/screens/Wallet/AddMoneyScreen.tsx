import { useRouter } from 'expo-router';
import { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AvailabilitySheet } from '../../components/AvailabilitySheet';
import { CustomButton } from '../../components/CustomButton';
import { CustomHeader } from '../../components/CustomHeader';
import { radii, spacing, typography } from '../../theme';
import { useAppTheme } from '../../theme/ThemeContext';

const QUICK_AMOUNTS = ['50', '100', '200'] as const;

export function AddMoneyScreen() {
  const router = useRouter();
  const { colors } = useAppTheme();
  const [amount, setAmount] = useState('0');
  const [sheet, setSheet] = useState<{ title: string; message: string } | null>(null);

  const numericAmount = Number(amount) || 0;

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.flex}>
        <CustomHeader title="Add Money" elevated align="left" onBack={() => router.back()} />

        <View style={styles.body}>
          <View style={[styles.amountCard, { backgroundColor: colors.surfaceSunken, borderColor: colors.border }]}>
            <Text style={[styles.currency, { color: colors.accentDark }]}>₹</Text>
            <TextInput
              value={amount}
              onChangeText={(txt) => {
                const digits = txt.replace(/\D/g, '').replace(/^0+(?=\d)/, '').slice(0, 6);
                setAmount(digits || '0');
              }}
              keyboardType="number-pad"
              style={[styles.amountInput, { color: colors.accentDark }]}
              accessibilityLabel="Top-up amount in rupees"
            />
          </View>

          <View style={styles.chipsRow}>
            {QUICK_AMOUNTS.map((val) => {
              const selected = amount === val;
              return (
                <Pressable
                  key={val}
                  onPress={() => setAmount(val)}
                  style={[
                    styles.chip,
                    {
                      backgroundColor: selected ? colors.accentDark : colors.accentSoft,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.chipText,
                      { color: selected ? '#FFFFFF' : colors.accentDark },
                    ]}
                  >
                    {val}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        <View style={[styles.footer, { backgroundColor: colors.surface, borderTopColor: colors.border }]}>
          <CustomButton
            label="Add Money"
            disabled={numericAmount <= 0}
            onPress={() =>
              setSheet({
                title: 'Payment Gateway Pending',
                message:
                  'Wallet top-up requires an integrated payment gateway & backend wallet ledger, which are not enabled in this phase.',
              })
            }
          />
        </View>

        <AvailabilitySheet
          visible={Boolean(sheet)}
          title={sheet?.title ?? ''}
          message={sheet?.message ?? ''}
          onClose={() => setSheet(null)}
        />
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  flex: { flex: 1 },
  body: {
    flex: 1,
    padding: spacing.xl,
    gap: spacing.xl,
  },
  amountCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.card,
    paddingVertical: spacing.xxl,
    paddingHorizontal: spacing.xl,
    gap: spacing.sm,
    borderWidth: StyleSheet.hairlineWidth,
  },
  currency: {
    fontSize: 34,
    fontWeight: '700',
  },
  amountInput: {
    fontSize: 34,
    fontWeight: '700',
    minWidth: 48,
    textAlign: 'center',
  },
  chipsRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: spacing.md,
  },
  chip: {
    minWidth: 74,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.lg,
    borderRadius: radii.pill,
    alignItems: 'center',
  },
  chipText: {
    ...typography.bodyMedium,
  },
  footer: {
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
});
