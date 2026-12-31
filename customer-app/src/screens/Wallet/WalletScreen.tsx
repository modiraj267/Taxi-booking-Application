import { Ionicons } from '@expo/vector-icons';
import { useRouter, type Href } from 'expo-router';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { customIcons } from '../../assets/icons';
import { CustomButton } from '../../components/CustomButton';
import { CustomHeader } from '../../components/CustomHeader';
import { StatusBadge } from '../../components/StatusBadge';
import { radii, spacing, typography } from '../../theme';
import { useAppTheme } from '../../theme/ThemeContext';

export function WalletScreen() {
  const router = useRouter();
  const { colors } = useAppTheme();

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]}>
      <CustomHeader title="Wallet" elevated align="left" onBack={() => router.back()} />

      <View style={styles.body}>
        <View style={[styles.balanceCard, { backgroundColor: colors.surfaceSunken, borderColor: colors.border }]}>
          <Text style={[styles.balanceLabel, { color: colors.textPrimary }]}>Ride Cash</Text>
          <Text style={[styles.balanceValue, { color: colors.accentDark }]}>₹ 0.00</Text>
          <View style={styles.badgeWrap}>
            <StatusBadge label="Wallet API pending" tone="neutral" />
          </View>
        </View>

        <Pressable
          onPress={() => router.push('/(customer)/wallet-transactions' as Href)}
          style={({ pressed }) => [
            styles.txRow,
            { backgroundColor: colors.surfaceSunken, borderColor: colors.border },
            pressed && { opacity: 0.85 },
          ]}
        >
          <View style={styles.txLeft}>
            <Image
              source={customIcons.wallet}
              style={[styles.txIcon, { tintColor: colors.textSecondary }]}
              resizeMode="contain"
            />
            <Text style={[styles.txLabel, { color: colors.textPrimary }]}>
              View all Wallet Transactions
            </Text>
          </View>
          <View style={[styles.chevronCircle, { borderColor: colors.textPrimary }]}>
            <Ionicons name="chevron-forward" size={13} color={colors.textPrimary} />
          </View>
        </Pressable>
      </View>

      <View style={[styles.footer, { backgroundColor: colors.surface, borderTopColor: colors.border }]}>
        <CustomButton
          label="Add Money"
          onPress={() => router.push('/(customer)/add-money' as Href)}
        />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  body: {
    flex: 1,
    padding: spacing.xl,
    gap: spacing.lg,
  },
  balanceCard: {
    borderRadius: radii.card,
    paddingVertical: spacing.xxl,
    paddingHorizontal: spacing.xl,
    alignItems: 'center',
    gap: spacing.sm,
    borderWidth: StyleSheet.hairlineWidth,
  },
  balanceLabel: {
    ...typography.cardTitle,
    fontWeight: '600',
  },
  balanceValue: {
    fontSize: 34,
    fontWeight: '700',
    letterSpacing: -0.5,
  },
  badgeWrap: {
    marginTop: spacing.xs,
  },
  txRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.lg,
    borderRadius: radii.control,
    borderWidth: StyleSheet.hairlineWidth,
  },
  txLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    flex: 1,
  },
  txIcon: {
    width: 20,
    height: 20,
  },
  txLabel: {
    ...typography.body,
    fontWeight: '500',
  },
  chevronCircle: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 1.4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  footer: {
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
});
