import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, Share, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AvailabilitySheet } from '../../components/AvailabilitySheet';
import { CustomHeader } from '../../components/CustomHeader';
import { EmptyState } from '../../components/EmptyState';
import { radii, spacing, typography } from '../../theme';
import { useAppTheme } from '../../theme/ThemeContext';

export function ReferEarnScreen() {
  const router = useRouter();
  const { colors } = useAppTheme();
  const [sheet, setSheet] = useState<{ title: string; message: string } | null>(null);

  const referralCode: string | null = null;

  const handleShareOrCopy = async () => {
    if (!referralCode) {
      setSheet({
        title: 'Referral Program Pending',
        message:
          'Personal referral codes and reward credits are issued by the backend referral service, which is not yet enabled in this phase.',
      });
      return;
    }
    await Share.share({ message: `Join Taxi Customer using my code: ${referralCode}` }).catch(
      () => undefined,
    );
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]}>
      <CustomHeader title="Refer and Earn" elevated align="left" onBack={() => router.back()} />

      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <View style={[styles.hero, { backgroundColor: colors.accentDark }]}>
          <View style={styles.heroLeft}>
            <Text style={styles.heroTitle}>Refer & Earn</Text>
            <Text style={styles.heroSub}>
              Invite friends to join Taxi Customer. Referral reward amounts will activate when the Referral API launches.
            </Text>

            <Text style={styles.codeLabel}>Your referral code</Text>
            <Pressable
              onPress={() => void handleShareOrCopy()}
              style={styles.codeBox}
              accessibilityRole="button"
              accessibilityLabel="Referral code status"
            >
              <Text style={styles.codeValue}>{referralCode ?? 'PENDING API'}</Text>
              <View style={styles.codeDivider} />
              <Ionicons name="copy-outline" size={18} color="#FFFFFF" />
            </Pressable>
          </View>

          <View style={styles.giftBox}>
            <Ionicons name="gift" size={58} color="#FFFFFF" />
          </View>
        </View>

        <View style={styles.contactsHeader}>
          <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>
            Suggested Contacts
          </Text>
          <Pressable onPress={() => void handleShareOrCopy()} hitSlop={8}>
            <Text style={[styles.seeAll, { color: colors.accentDark }]}>Share Link</Text>
          </Pressable>
        </View>

        <EmptyState
          icon="people-outline"
          title="No suggested contacts"
          message="Invite links and contact suggestions will appear once the Referral backend launches."
          note="Referral API is not enabled in this phase."
        />
      </ScrollView>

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
    flexGrow: 1,
    paddingBottom: spacing.xxl,
  },
  hero: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.xxl,
    gap: spacing.md,
  },
  heroLeft: {
    flex: 1,
    gap: spacing.sm,
  },
  heroTitle: {
    ...typography.display,
    fontSize: 22,
    color: '#FFFFFF',
  },
  heroSub: {
    ...typography.meta,
    color: '#FFFFFF',
    opacity: 0.92,
    lineHeight: 19,
  },
  codeLabel: {
    ...typography.caption,
    color: '#FFFFFF',
    marginTop: spacing.xs,
  },
  codeBox: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    borderWidth: 1.2,
    borderStyle: 'dashed',
    borderColor: '#FFFFFF',
    borderRadius: radii.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    gap: spacing.md,
  },
  codeValue: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
    letterSpacing: 1,
  },
  codeDivider: {
    width: 1,
    height: 18,
    backgroundColor: 'rgba(255,255,255,0.55)',
  },
  giftBox: {
    width: 84,
    height: 84,
    borderRadius: 42,
    backgroundColor: 'rgba(255,255,255,0.18)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  contactsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.xl,
  },
  sectionTitle: {
    ...typography.sectionHeading,
  },
  seeAll: {
    ...typography.meta,
    fontWeight: '600',
  },
});
