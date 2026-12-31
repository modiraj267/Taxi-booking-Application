import { useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { customIcons } from '../../assets/icons';
import { AvailabilitySheet } from '../../components/AvailabilitySheet';
import { CustomButton } from '../../components/CustomButton';
import { CustomHeader } from '../../components/CustomHeader';
import { PaymentMethodCard } from '../../components/PaymentMethodCard';
import { useAppDispatch, useAppSelector } from '../../store';
import {
  setPaymentSelection,
  type PaymentMethodKey,
} from '../../store/slices/bookingDraftSlice';
import { radii, shadows, spacing, typography } from '../../theme';
import { useAppTheme } from '../../theme/ThemeContext';

const UPI_APPS = [
  { key: 'gpay', label: 'GPay', badgeColor: '#1A73E8' },
  { key: 'phonepe', label: 'PhonePe', badgeColor: '#5F259F' },
  { key: 'amazonpay', label: 'AmazonPay', badgeColor: '#FF9900' },
] as const;

export function PaymentOptionsScreen() {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const params = useLocalSearchParams<{ returnTo?: string; amount?: string }>();
  const { colors } = useAppTheme();
  const currentMethod = useAppSelector((s) => s.bookingDraft.paymentMethod);

  const [selected, setSelected] = useState<PaymentMethodKey>(currentMethod);
  const [upiExpanded, setUpiExpanded] = useState(false);
  const [selectedUpiApp, setSelectedUpiApp] = useState<string>('GPay');
  const [sheet, setSheet] = useState<{ title: string; message: string } | null>(null);

  const handleConfirm = () => {
    if (selected === 'cash' || selected === 'pay_at_drop') {
      dispatch(
        setPaymentSelection({
          method: selected,
          label: selected === 'cash' ? 'Cash' : 'Pay at Drop',
        }),
      );
      router.back();
      return;
    }

    setSheet({
      title: 'Online Payment Pending',
      message:
        'Wallet and UPI payments require backend payment-gateway integration, which is not enabled in this phase. Select Cash or Pay at Drop for draft booking.',
    });
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]}>
      <CustomHeader
        title="Payment Method"
        backIcon="close"
        elevated
        align="left"
        onBack={() => router.back()}
      />

      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        {params.amount ? (
          <View style={styles.totalRow}>
            <Text style={[styles.totalLabel, { color: colors.textSecondary }]}>Total Amount</Text>
            <Text style={[styles.totalValue, { color: colors.textPrimary }]}>₹ {params.amount}</Text>
          </View>
        ) : null}

        <Text style={[styles.sectionTitle, { color: colors.textSecondary }]}>
          Preferred Payment Methods
        </Text>
        <View style={styles.group}>
          <PaymentMethodCard
            title="Google Pay"
            ionIcon="logo-google"
            iconColor="#1A73E8"
            selectionMode="checkbox"
            selected={selected === 'gpay'}
            onPress={() => setSelected('gpay')}
          />
          <PaymentMethodCard
            title="Phone Pay"
            ionIcon="phone-portrait-outline"
            iconColor="#5F259F"
            selectionMode="checkbox"
            selected={selected === 'phonepe'}
            onPress={() => setSelected('phonepe')}
          />
        </View>

        <Text style={[styles.sectionTitle, { color: colors.textSecondary }]}>
          Personal Wallet & UPI
        </Text>
        <View style={styles.group}>
          <PaymentMethodCard
            title="Ride Wallet"
            subtitle="ADD MONEY"
            onPressSubtitle={() => router.push('/(customer)/add-money' as Href)}
            rightText="₹ 0.00"
            imageIcon={customIcons.wallet}
            iconBg={colors.accentSoft}
            iconColor={colors.accentDark}
            selected={selected === 'wallet'}
            onPress={() => setSelected('wallet')}
          />

          <PaymentMethodCard
            title="UPI"
            ionIcon="swap-horizontal"
            iconColor={colors.textPrimary}
            selectionMode="chevron"
            expanded={upiExpanded}
            selected={selected === 'upi'}
            onPress={() => {
              setSelected('upi');
              setUpiExpanded((v) => !v);
            }}
          >
            <View style={styles.upiGrid}>
              {UPI_APPS.map((app) => {
                const active = selectedUpiApp === app.label;
                return (
                  <Pressable
                    key={app.key}
                    onPress={() => setSelectedUpiApp(app.label)}
                    style={[
                      styles.upiChip,
                      {
                        backgroundColor: active ? colors.accentSoft : colors.surfaceSunken,
                        borderColor: active ? colors.accentDark : colors.border,
                      },
                    ]}
                  >
                    <View style={[styles.upiBadge, { backgroundColor: app.badgeColor }]}>
                      <Text style={styles.upiBadgeText}>{app.label[0]}</Text>
                    </View>
                    <Text style={[styles.upiLabel, { color: colors.textPrimary }]}>{app.label}</Text>
                  </Pressable>
                );
              })}
            </View>
          </PaymentMethodCard>

          <PaymentMethodCard
            title="Pay at Drop"
            ionIcon="qr-code-outline"
            iconColor={colors.textPrimary}
            selected={selected === 'pay_at_drop'}
            onPress={() => setSelected('pay_at_drop')}
          />
        </View>

        <Text style={[styles.sectionTitle, { color: colors.textSecondary }]}>
          Other Payment Method
        </Text>
        <PaymentMethodCard
          title="Cash"
          ionIcon="cash-outline"
          iconBg={colors.successBg}
          iconColor={colors.success}
          selected={selected === 'cash'}
          onPress={() => setSelected('cash')}
        />
      </ScrollView>

      <View style={[styles.footer, { backgroundColor: colors.surface, borderTopColor: colors.border }]}>
        {params.amount ? (
          <View style={styles.footerSplit}>
            <Pressable
              onPress={() =>
                setSheet({
                  title: 'Fare Summary',
                  message: `Base fare: ₹ ${params.amount}. Detailed tax and distance breakdown populates once the pricing API is active.`,
                })
              }
              hitSlop={8}
            >
              <Text style={[styles.footerAmount, { color: colors.textPrimary }]}>₹ {params.amount}</Text>
              <Text style={[styles.footerSub, { color: colors.textSecondary }]}>View Details</Text>
            </Pressable>
            <View style={{ flex: 1 }}>
              <CustomButton label="Confirm" onPress={handleConfirm} />
            </View>
          </View>
        ) : (
          <CustomButton label="Confirm" onPress={handleConfirm} />
        )}
      </View>

      <AvailabilitySheet
        visible={Boolean(sheet)}
        title={sheet?.title ?? ''}
        message={sheet?.message ?? ''}
        onClose={() => setSheet(null)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  scroll: {
    padding: spacing.xl,
    gap: spacing.md,
    paddingBottom: spacing.xxl,
  },
  totalRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: spacing.sm,
  },
  totalLabel: { ...typography.body },
  totalValue: { ...typography.priceValue },
  sectionTitle: {
    ...typography.sectionHeading,
    fontSize: 15,
    marginTop: spacing.xs,
  },
  group: { gap: spacing.md },
  upiGrid: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  upiChip: {
    flex: 1,
    alignItems: 'center',
    gap: 6,
    paddingVertical: spacing.md,
    borderRadius: radii.control,
    borderWidth: 1,
  },
  upiBadge: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  upiBadgeText: { color: '#FFFFFF', fontWeight: '700', fontSize: 14 },
  upiLabel: { fontSize: 12, fontWeight: '600' },
  footer: {
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    ...shadows.navBar,
  },
  footerSplit: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xl,
  },
  footerAmount: {
    ...typography.priceValue,
    fontSize: 19,
  },
  footerSub: {
    ...typography.caption,
  },
});
