import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { SafeAreaView, StyleSheet, Text, View } from 'react-native';
import { CustomButton } from '../../components/CustomButton';
import { storageService } from '../../services/storageService';
import { useAppDispatch } from '../../store';
import { setOnboardingSeen } from '../../store/slices/authSlice';
import { colors, radii, spacing, typography } from '../../theme';

export function OnboardingScreen() {
  const router = useRouter();
  const dispatch = useAppDispatch();

  const finish = async (target: '/(auth)/login' | '/(auth)/register') => {
    await storageService.setOnboarded();
    dispatch(setOnboardingSeen());
    router.replace(target);
  };

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.container}>
        <View style={styles.hero}>
          <View style={styles.badge}>
            <Ionicons name="location" size={38} color={colors.accentDark} />
          </View>
          <Text style={styles.title}>Your ride, right on time</Text>
          <Text style={styles.body}>
            Sign in with your mobile number to get started with Taxi Customer. Ride booking launches in the next phase.
          </Text>
        </View>

        <View style={styles.features}>
          {[
            { icon: 'shield-checkmark-outline' as const, label: 'Secure OTP authentication' },
            { icon: 'flash-outline' as const, label: 'Simple profile & instant session restore' },
            { icon: 'car-outline' as const, label: 'City rides, sedans & autos coming soon' },
          ].map((f) => (
            <View key={f.label} style={styles.featureRow}>
              <Ionicons name={f.icon} size={20} color={colors.accentDark} />
              <Text style={styles.featureText}>{f.label}</Text>
            </View>
          ))}
        </View>

        <View style={styles.actions}>
          <CustomButton label="Sign In" onPress={() => void finish('/(auth)/login')} />
          <CustomButton label="Create Account" variant="secondary" onPress={() => void finish('/(auth)/register')} />
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  container: { flex: 1, padding: spacing.xxl, justifyContent: 'space-between' },
  hero: { marginTop: spacing.xxxl, gap: spacing.lg },
  badge: {
    width: 76,
    height: 76,
    borderRadius: 24,
    backgroundColor: colors.accentSoft,
    borderWidth: 1,
    borderColor: colors.accentBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { ...typography.display, color: colors.textPrimary },
  body: { ...typography.body, color: colors.textSecondary },
  features: {
    backgroundColor: colors.surface,
    borderRadius: radii.card,
    padding: spacing.xl,
    gap: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
  },
  featureRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  featureText: { ...typography.bodyMedium, color: colors.textPrimary, flex: 1 },
  actions: { gap: spacing.md },
});
