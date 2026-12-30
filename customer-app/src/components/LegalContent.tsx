import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { spacing, typography } from '../theme';
import { useAppTheme } from '../theme/ThemeContext';

const TERMS_SECTIONS = [
  {
    heading: '1. Account & Eligibility',
    body: 'By creating a Taxi Customer account, you confirm that the mobile number or email address you provide belongs to you and is accurate. You are responsible for maintaining access to your signed-in device.',
  },
  {
    heading: '2. Ride Requests & Cancellations',
    body: 'Ride availability, fare estimates, and driver assignments depend on real-time local driver availability. When live booking is enabled, cancelling after driver dispatch may be subject to applicable platform cancellation policies.',
  },
  {
    heading: '3. Acceptable Use & Safety',
    body: 'Customers and drivers must treat each other respectfully and comply with local traffic and safety laws. Any misuse, fraud, or unsafe conduct may result in temporary suspension or permanent account restriction.',
  },
];

const PRIVACY_SECTIONS = [
  {
    heading: '1. Information We Collect',
    body: 'We collect the name, verified mobile number, and email address you provide during registration and profile updates, along with session metadata needed to keep your account secure.',
  },
  {
    heading: '2. How We Use Your Data',
    body: 'Your account details are used strictly to authenticate your session, personalize your ride experience, and support future pickup/drop coordination once live ride dispatch is enabled.',
  },
  {
    heading: '3. Security & Retention',
    body: 'Authentication tokens are stored using platform secure storage on your device. You can update your profile information or sign out of your active session at any time from the Account tab.',
  },
];

export function LegalContent({ type }: { type: 'terms' | 'privacy' }) {
  const { colors } = useAppTheme();
  const sections = type === 'privacy' ? PRIVACY_SECTIONS : TERMS_SECTIONS;

  return (
    <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
      {sections.map((section) => (
        <View key={section.heading} style={styles.block}>
          <Text style={[styles.heading, { color: colors.textPrimary }]}>{section.heading}</Text>
          <Text style={[styles.body, { color: colors.textSecondary }]}>{section.body}</Text>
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
  },
  body: {
    ...typography.body,
    lineHeight: 22,
  },
});
