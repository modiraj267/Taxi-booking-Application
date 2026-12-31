import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CustomButton } from '../../components/CustomButton';
import { CustomHeader } from '../../components/CustomHeader';
import { ErrorState } from '../../components/ErrorState';
import { radii, spacing, typography } from '../../theme';
import { useAppTheme } from '../../theme/ThemeContext';

const SAFETY_CATEGORIES = [
  'My driver was impaired',
  'My driver drove dangerously',
  'Contact the driver about a lost item',
  'Any other query',
] as const;

export function ReportSafetyScreen() {
  const router = useRouter();
  const { colors } = useAppTheme();
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [comment, setComment] = useState('');
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = () => {
    setError(null);
    if (comment.trim().length < 5) {
      setError('Please describe the issue (at least 5 characters).');
      return;
    }
    setError(
      'Safety incident reporting API is not enabled in this phase. Your report was not submitted to a server.',
    );
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.flex}>
        <CustomHeader
          title="Report Safety Issue"
          elevated
          align="left"
          onBack={() => {
            if (selectedCategory) {
              setSelectedCategory(null);
              setError(null);
            } else {
              router.back();
            }
          }}
        />

        {!selectedCategory ? (
          <ScrollView contentContainerStyle={styles.scroll}>
            <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>Ride Safety</Text>
            {SAFETY_CATEGORIES.map((category) => (
              <Pressable
                key={category}
                onPress={() => {
                  setSelectedCategory(category);
                  setError(null);
                }}
                style={({ pressed }) => [
                  styles.categoryRow,
                  { borderBottomColor: colors.borderStrong },
                  pressed && { backgroundColor: colors.surfaceSunken },
                ]}
              >
                <Text style={[styles.categoryLabel, { color: colors.textPrimary }]}>{category}</Text>
                <View style={[styles.chevronCircle, { borderColor: colors.textPrimary }]}>
                  <Ionicons name="chevron-forward" size={13} color={colors.textPrimary} />
                </View>
              </Pressable>
            ))}
          </ScrollView>
        ) : (
          <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
            <Text style={[styles.selectedHeading, { color: colors.textPrimary }]}>
              {selectedCategory}
            </Text>

            <TextInput
              value={comment}
              onChangeText={(txt) => {
                setComment(txt);
                if (error) setError(null);
              }}
              placeholder="Leave a comment"
              placeholderTextColor={colors.textMuted}
              multiline
              numberOfLines={5}
              textAlignVertical="top"
              style={[
                styles.textarea,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.borderStrong,
                  color: colors.textPrimary,
                },
              ]}
            />

            {error ? <ErrorState message={error} /> : null}

            <CustomButton label="Submit" onPress={handleSubmit} />
          </ScrollView>
        )}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  flex: { flex: 1 },
  scroll: {
    padding: spacing.xl,
    gap: spacing.lg,
  },
  sectionTitle: {
    ...typography.sectionHeading,
  },
  categoryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  categoryLabel: {
    ...typography.body,
    flex: 1,
    paddingRight: spacing.md,
  },
  chevronCircle: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 1.4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  selectedHeading: {
    ...typography.sectionHeading,
  },
  textarea: {
    minHeight: 130,
    borderRadius: radii.control,
    borderWidth: 1,
    padding: spacing.md,
    ...typography.body,
  },
});
