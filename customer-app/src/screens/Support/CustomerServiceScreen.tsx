import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AvailabilitySheet } from '../../components/AvailabilitySheet';
import { CustomHeader } from '../../components/CustomHeader';
import { EmptyState } from '../../components/EmptyState';
import { radii, spacing, typography } from '../../theme';
import { useAppTheme } from '../../theme/ThemeContext';

export function CustomerServiceScreen() {
  const router = useRouter();
  const { colors } = useAppTheme();
  const [draft, setDraft] = useState('');
  const [sheet, setSheet] = useState<{ title: string; message: string } | null>(null);

  const handleUnavailable = (feature: string) => {
    setSheet({
      title: `${feature} API Pending`,
      message:
        'Live customer service messaging requires the backend support-ticket service, which is not enabled in this phase.',
    });
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.flex}>
        <CustomHeader title="Customer Service" elevated align="left" onBack={() => router.back()} />

        <EmptyState
          icon="headset-outline"
          title="Customer Service Support"
          message="Your live support conversation will appear here once customer support ticketing launches."
          note="Support chat API is not enabled in this phase."
        />

        <View style={[styles.inputBar, { backgroundColor: colors.surface, borderTopColor: colors.border }]}>
          <View style={[styles.inputPill, { backgroundColor: colors.surface, borderColor: colors.borderStrong }]}>
            <TextInput
              value={draft}
              onChangeText={setDraft}
              placeholder="Write Your Message..."
              placeholderTextColor={colors.textMuted}
              style={[styles.input, { color: colors.textPrimary }]}
            />
            <Pressable
              onPress={() => handleUnavailable('Attachment')}
              hitSlop={8}
              accessibilityLabel="Attach image"
            >
              <Ionicons name="image-outline" size={20} color={colors.textSecondary} />
            </Pressable>
          </View>

          <Pressable
            onPress={() => handleUnavailable('Support Chat')}
            accessibilityRole="button"
            accessibilityLabel="Send support message"
            style={[styles.sendBtn, { backgroundColor: colors.accentDark }]}
          >
            <Ionicons name="send" size={18} color="#FFFFFF" />
          </Pressable>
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
  inputBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  inputPill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: radii.pill,
    borderWidth: 1,
    paddingHorizontal: spacing.lg,
    minHeight: 46,
    gap: spacing.sm,
  },
  input: {
    flex: 1,
    ...typography.body,
  },
  sendBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
