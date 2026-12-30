import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, Text, View } from 'react-native';
import { radii, spacing, typography } from '../theme';
import { useAppTheme } from '../theme/ThemeContext';

export function WalletTransactionItem({
  type,
  title,
  timestamp,
  amountLabel,
}: {
  type: 'credit' | 'debit';
  title: string;
  timestamp: string;
  amountLabel: string;
}) {
  const { colors } = useAppTheme();
  const isCredit = type === 'credit';

  return (
    <View style={[styles.card, { backgroundColor: colors.surfaceSunken, borderColor: colors.border }]}>
      <View
        style={[
          styles.circle,
          { backgroundColor: isCredit ? colors.successBg : colors.errorBg },
        ]}
      >
        <Ionicons
          name={isCredit ? 'arrow-up-outline' : 'arrow-down-outline'}
          size={18}
          color={isCredit ? colors.success : colors.error}
          style={{ transform: [{ rotate: '45deg' }] }}
        />
      </View>
      <View style={styles.mid}>
        <Text style={[styles.title, { color: colors.textPrimary }]} numberOfLines={1}>
          {title}
        </Text>
        <Text style={[styles.time, { color: colors.textSecondary }]}>{timestamp}</Text>
      </View>
      <Text style={[styles.amount, { color: colors.textPrimary }]}>{amountLabel}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    borderRadius: radii.control,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderWidth: StyleSheet.hairlineWidth,
  },
  circle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
  mid: {
    flex: 1,
    gap: 2,
  },
  title: {
    ...typography.cardTitle,
  },
  time: {
    ...typography.caption,
  },
  amount: {
    ...typography.priceValue,
    fontSize: 16,
  },
});
