import { useRouter } from 'expo-router';
import { ScrollView, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CustomHeader } from '../../components/CustomHeader';
import { EmptyState } from '../../components/EmptyState';
import { WalletTransactionItem } from '../../components/WalletTransactionItem';
import { spacing } from '../../theme';
import { useAppTheme } from '../../theme/ThemeContext';

interface WalletTx {
  id: string;
  type: 'credit' | 'debit';
  title: string;
  timestamp: string;
  amountLabel: string;
}

// Empty until backend wallet transactions API launches
const TRANSACTIONS: WalletTx[] = [];

export function WalletTransactionsScreen() {
  const router = useRouter();
  const { colors } = useAppTheme();

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]}>
      <CustomHeader title="Wallet Transactions" elevated align="left" onBack={() => router.back()} />

      {TRANSACTIONS.length > 0 ? (
        <ScrollView contentContainerStyle={styles.list}>
          {TRANSACTIONS.map((tx) => (
            <WalletTransactionItem
              key={tx.id}
              type={tx.type}
              title={tx.title}
              timestamp={tx.timestamp}
              amountLabel={tx.amountLabel}
            />
          ))}
        </ScrollView>
      ) : (
        <EmptyState
          icon="receipt-outline"
          title="No wallet transactions"
          message="Credits and ride debits will appear here once the Wallet & Payments backend launches."
          note="Wallet transactions API is not enabled in this phase."
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  list: {
    padding: spacing.xl,
    gap: spacing.md,
  },
});
