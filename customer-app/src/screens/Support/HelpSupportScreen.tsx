import { Ionicons } from '@expo/vector-icons';
import { useRouter, type Href } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AvailabilitySheet } from '../../components/AvailabilitySheet';
import { CustomHeader } from '../../components/CustomHeader';
import { EmptyState } from '../../components/EmptyState';
import { SearchInput } from '../../components/SearchInput';
import { radii, spacing, typography } from '../../theme';
import { useAppTheme } from '../../theme/ThemeContext';

const FAQS = [
  {
    id: 'faq-1',
    question: 'What if I need to cancel a booking?',
    answer:
      'Once live ride booking launches, you can cancel before pickup directly from the active trip bottom sheet by selecting a cancellation reason.',
  },
  {
    id: 'faq-2',
    question: 'How do I verify my OTP or update my email?',
    answer:
      'You can sign in using Email ID or Mobile Number OTP, and edit your name or email anytime from Account -> Edit -> My Profile.',
  },
  {
    id: 'faq-3',
    question: 'When will wallet & UPI payments activate?',
    answer:
      'Ride Wallet, UPI, and online top-ups activate after payment-gateway integration is enabled on the backend. Cash and Pay at Drop remain available for drafts.',
  },
  {
    id: 'faq-4',
    question: 'How do I report a safety issue?',
    answer:
      'Open the Help Center tab right here and select Report Safety Issue to choose a category and describe the concern.',
  },
] as const;

export function HelpSupportScreen() {
  const router = useRouter();
  const { colors } = useAppTheme();
  const [tab, setTab] = useState<'faq' | 'help_center'>('faq');
  const [query, setQuery] = useState('');
  const [expandedId, setExpandedId] = useState<string | null>(FAQS[0].id);
  const [sheet, setSheet] = useState<{ title: string; message: string } | null>(null);

  const filteredFaqs = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return FAQS;
    return FAQS.filter(
      (f) =>
        f.question.toLowerCase().includes(q) || f.answer.toLowerCase().includes(q),
    );
  }, [query]);

  const helpCenterRows = useMemo(() => {
    const rows = [
      {
        label: 'Customer Service',
        onPress: () => router.push('/(customer)/customer-service' as Href),
      },
      {
        label: 'Report Safety Issue',
        onPress: () => router.push('/(customer)/report-safety' as Href),
      },
      {
        label: 'Get Ride Help',
        onPress: () =>
          setSheet({
            title: 'Get Ride Help',
            message:
              'Trip-specific support tickets unlock after live ride history is enabled on the backend.',
          }),
      },
    ];
    const q = query.trim().toLowerCase();
    return q ? rows.filter((r) => r.label.toLowerCase().includes(q)) : rows;
  }, [query, router]);

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]}>
      <CustomHeader title="Help & Support" elevated align="left" onBack={() => router.back()} />

      <View style={styles.searchWrap}>
        <SearchInput
          surface="sunken"
          value={query}
          onChangeText={setQuery}
          placeholder={tab === 'faq' ? 'Search your queries here.' : 'Search'}
        />
      </View>

      <View style={[styles.tabsRow, { borderBottomColor: colors.border }]}>
        {(
          [
            { key: 'faq', label: 'FAQ' },
            { key: 'help_center', label: 'Help Center' },
          ] as const
        ).map((item) => {
          const active = tab === item.key;
          return (
            <Pressable
              key={item.key}
              onPress={() => setTab(item.key)}
              accessibilityRole="tab"
              accessibilityState={{ selected: active }}
              style={[
                styles.tabBtn,
                active && { borderBottomWidth: 2.5, borderBottomColor: colors.accentDark },
              ]}
            >
              <Text
                style={[
                  styles.tabText,
                  { color: active ? colors.accentDark : colors.textSecondary },
                ]}
              >
                {item.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {tab === 'faq' ? (
        <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
          <Text style={[styles.lead, { color: colors.textSecondary }]}>
            Have Queries, we are here to help.
          </Text>

          {filteredFaqs.length > 0 ? (
            filteredFaqs.map((item) => {
              const open = expandedId === item.id;
              return (
                <Pressable
                  key={item.id}
                  onPress={() => setExpandedId(open ? null : item.id)}
                  style={[
                    styles.faqCard,
                    { backgroundColor: colors.surface, borderColor: colors.borderStrong },
                  ]}
                >
                  <View style={styles.faqTop}>
                    <Text style={[styles.faqQ, { color: colors.textPrimary }]}>
                      {item.question}
                    </Text>
                    <Ionicons
                      name={open ? 'chevron-up-circle-outline' : 'chevron-down-circle-outline'}
                      size={22}
                      color={colors.textPrimary}
                    />
                  </View>
                  {open ? (
                    <Text
                      style={[
                        styles.faqA,
                        { color: colors.textSecondary, borderTopColor: colors.border },
                      ]}
                    >
                      {item.answer}
                    </Text>
                  ) : null}
                </Pressable>
              );
            })
          ) : (
            <EmptyState
              icon="search-outline"
              title="No matching questions"
              message="Try a different keyword or switch to the Help Center tab."
            />
          )}
        </ScrollView>
      ) : (
        <ScrollView contentContainerStyle={styles.scroll}>
          {helpCenterRows.length > 0 ? (
            helpCenterRows.map((row) => (
              <Pressable
                key={row.label}
                onPress={row.onPress}
                style={({ pressed }) => [
                  styles.centerRow,
                  { backgroundColor: colors.surface, borderColor: colors.borderStrong },
                  pressed && { backgroundColor: colors.surfaceSunken },
                ]}
              >
                <Text style={[styles.centerLabel, { color: colors.textPrimary }]}>{row.label}</Text>
                <View style={[styles.chevronCircle, { borderColor: colors.textPrimary }]}>
                  <Ionicons name="chevron-forward" size={13} color={colors.textPrimary} />
                </View>
              </Pressable>
            ))
          ) : (
            <EmptyState
              icon="search-outline"
              title="No matching help options"
              message="Clear the search filter to view Customer Service, Report Safety Issue, and Get Ride Help."
            />
          )}
        </ScrollView>
      )}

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
  searchWrap: {
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.lg,
  },
  tabsRow: {
    flexDirection: 'row',
    marginTop: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  tabBtn: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: spacing.md,
  },
  tabText: {
    ...typography.cardTitle,
    fontWeight: '600',
  },
  scroll: {
    padding: spacing.xl,
    gap: spacing.md,
  },
  lead: {
    ...typography.body,
    marginBottom: spacing.xs,
  },
  faqCard: {
    borderRadius: radii.control,
    borderWidth: 1,
    padding: spacing.lg,
    gap: spacing.md,
  },
  faqTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  faqQ: {
    ...typography.cardTitle,
    flex: 1,
  },
  faqA: {
    ...typography.meta,
    lineHeight: 20,
    paddingTop: spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  centerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: radii.control,
    borderWidth: 1,
    paddingHorizontal: spacing.lg,
    minHeight: 56,
  },
  centerLabel: {
    ...typography.cardTitle,
  },
  chevronCircle: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 1.4,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
