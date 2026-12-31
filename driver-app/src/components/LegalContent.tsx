import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { colors, spacing, typography } from '../theme';

const TERMS_SECTIONS = [
  {
    heading: '1. Captain Account & Eligibility',
    body: 'By creating a Ride Captain account, you confirm that the mobile number and email address you provide belong to you and are accurate. Operational ride access remains subject to captain verification.',
  },
  {
    heading: '2. Acceptable Use & Safety',
    body: 'Captains and passengers must comply with local traffic regulations and platform safety standards. Any misuse, fraud, or unsafe conduct may result in suspension or account restriction.',
  },
  {
    heading: '3. Security & Privacy',
    body: 'Your session tokens are stored securely on your device and your personal contact details are used solely for authentication and account administration.',
  },
];

export function LegalContent() {
  return (
    <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
      {TERMS_SECTIONS.map((section) => (
        <View key={section.heading} style={styles.block}>
          <Text style={styles.heading}>{section.heading}</Text>
          <Text style={styles.body}>{section.body}</Text>
        </View>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: {
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.xl,
    gap: spacing.xl,
  },
  block: {
    gap: spacing.sm,
  },
  heading: {
    ...typography.heading,
    fontSize: 16,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  body: {
    ...typography.body,
    lineHeight: 22,
    color: colors.textSecondary,
  },
});
