import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import {
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { AvailabilitySheet } from '../../components/AvailabilitySheet';
import { radii, spacing, typography } from '../../theme';
import { useAppTheme } from '../../theme/ThemeContext';

export function ChooseDestinationScreen() {
  const router = useRouter();
  const { colors } = useAppTheme();
  const [pickup, setPickup] = useState('');
  const [destination, setDestination] = useState('');
  const [focusedField, setFocusedField] = useState<'pickup' | 'destination'>('destination');
  const [sheet, setSheet] = useState<{ title: string; message: string } | null>(null);

  const openInfo = (title: string, message: string) => {
    Keyboard.dismiss();
    setSheet({ title, message });
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.flex}>
        <View style={[styles.header, { backgroundColor: colors.surface, borderBottomColor: colors.border }]}>
          <Pressable
            onPress={() => router.back()}
            hitSlop={10}
            style={styles.backBtn}
            accessibilityRole="button"
            accessibilityLabel="Go back"
          >
            <Ionicons name="arrow-back" size={22} color={colors.textPrimary} />
          </Pressable>
          <Text style={[styles.headerTitle, { color: colors.textPrimary }]}>Choose Destination</Text>
          <View style={styles.backBtn} />
        </View>

        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <View style={[styles.inputsCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <View style={styles.markerColumn}>
              <View style={[styles.dot, { backgroundColor: colors.accentDark }]} />
              <View style={[styles.connector, { borderColor: colors.textMuted }]} />
              <View style={[styles.dot, { backgroundColor: colors.error }]} />
            </View>

            <View style={styles.fieldsColumn}>
              <View
                style={[
                  styles.fieldBox,
                  { backgroundColor: colors.surfaceSunken, borderColor: colors.border },
                  focusedField === 'pickup' && { borderColor: colors.accentDark, backgroundColor: colors.surface },
                ]}
              >
                <TextInput
                  value={pickup}
                  onChangeText={setPickup}
                  onFocus={() => setFocusedField('pickup')}
                  placeholder="Enter pickup location"
                  placeholderTextColor={colors.textMuted}
                  style={[styles.input, { color: colors.textPrimary }]}
                  returnKeyType="next"
                />
                {pickup.length > 0 && (
                  <Pressable onPress={() => setPickup('')} hitSlop={8} accessibilityLabel="Clear pickup">
                    <Ionicons name="close-circle" size={18} color={colors.textMuted} />
                  </Pressable>
                )}
              </View>

              <View
                style={[
                  styles.fieldBox,
                  { backgroundColor: colors.surfaceSunken, borderColor: colors.border },
                  focusedField === 'destination' && { borderColor: colors.accentDark, backgroundColor: colors.surface },
                ]}
              >
                <TextInput
                  value={destination}
                  onChangeText={setDestination}
                  onFocus={() => setFocusedField('destination')}
                  autoFocus
                  placeholder="Where to?"
                  placeholderTextColor={colors.textMuted}
                  style={[styles.input, { color: colors.textPrimary }]}
                  returnKeyType="done"
                  onSubmitEditing={() => Keyboard.dismiss()}
                />
                {destination.length > 0 && (
                  <Pressable onPress={() => setDestination('')} hitSlop={8} accessibilityLabel="Clear destination">
                    <Ionicons name="close-circle" size={18} color={colors.textMuted} />
                  </Pressable>
                )}
              </View>
            </View>
          </View>

          <Pressable
            onPress={() =>
              openInfo(
                'Set Location on Map',
                'Interactive map pin selection requires live map tiles and location permissions, launching in the next phase.',
              )
            }
            style={({ pressed }) => [
              styles.actionRow,
              { backgroundColor: colors.surface, borderColor: colors.border },
              pressed && { backgroundColor: colors.surfaceSunken },
            ]}
          >
            <View style={[styles.actionIcon, { backgroundColor: colors.accentSoft }]}>
              <Ionicons name="map-outline" size={20} color={colors.accentDark} />
            </View>
            <Text style={[styles.actionLabel, { color: colors.textPrimary }]}>Set Location on map</Text>
            <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
          </Pressable>

          <View style={styles.savedSection}>
            <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>Saved Place</Text>

            <Pressable
              onPress={() =>
                openInfo(
                  'Saved Places',
                  'Saving Home and Work addresses is not active in this phase. No address API is enabled yet.',
                )
              }
              style={({ pressed }) => [
                styles.savedRow,
                { borderBottomColor: colors.border },
                pressed && { opacity: 0.7 },
              ]}
            >
              <View style={[styles.actionIcon, { backgroundColor: colors.surfaceSunken }]}>
                <Ionicons name="home-outline" size={20} color={colors.textSecondary} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.savedTitle, { color: colors.textPrimary }]}>Add Home</Text>
                <Text style={[styles.savedSub, { color: colors.textMuted }]}>Coming soon</Text>
              </View>
              <Ionicons name="add" size={20} color={colors.accentDark} />
            </Pressable>

            <Pressable
              onPress={() =>
                openInfo(
                  'Saved Places',
                  'Saving Home and Work addresses is not active in this phase. No address API is enabled yet.',
                )
              }
              style={({ pressed }) => [
                styles.savedRow,
                { borderBottomColor: colors.border },
                pressed && { opacity: 0.7 },
              ]}
            >
              <View style={[styles.actionIcon, { backgroundColor: colors.surfaceSunken }]}>
                <Ionicons name="briefcase-outline" size={20} color={colors.textSecondary} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.savedTitle, { color: colors.textPrimary }]}>Add Work</Text>
                <Text style={[styles.savedSub, { color: colors.textMuted }]}>Coming soon</Text>
              </View>
              <Ionicons name="add" size={20} color={colors.accentDark} />
            </Pressable>
          </View>

          <View style={[styles.infoBox, { backgroundColor: colors.accentSoft, borderColor: colors.accentBorder }]}>
            <Ionicons name="information-circle-outline" size={18} color={colors.accentDark} />
            <Text style={[styles.infoText, { color: colors.textPrimary }]}>
              Draft entries stay local only. Address search, fare calculation, and ride booking launch in a future phase.
            </Text>
          </View>
        </ScrollView>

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
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 54,
    paddingHorizontal: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  backBtn: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { ...typography.heading, fontSize: 17, fontWeight: '700' },
  scroll: { padding: spacing.xl, gap: spacing.lg },
  inputsCard: {
    flexDirection: 'row',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radii.card,
    borderWidth: 1,
  },
  markerColumn: { alignItems: 'center', justifyContent: 'center', paddingVertical: 14, width: 16 },
  dot: { width: 10, height: 10, borderRadius: 5 },
  connector: { flex: 1, width: 0, borderLeftWidth: 1.5, borderStyle: 'dashed', marginVertical: 4 },
  fieldsColumn: { flex: 1, gap: spacing.md },
  fieldBox: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: radii.control,
    borderWidth: 1.3,
    paddingHorizontal: spacing.md,
    minHeight: 46,
    gap: spacing.sm,
  },
  input: { flex: 1, ...typography.body, paddingVertical: spacing.sm },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radii.card,
    borderWidth: 1,
  },
  actionIcon: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
  actionLabel: { flex: 1, ...typography.bodyMedium },
  savedSection: { gap: spacing.xs },
  sectionTitle: { ...typography.heading, marginBottom: spacing.xs },
  savedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  savedTitle: { ...typography.body, fontWeight: '600' },
  savedSub: { ...typography.caption },
  infoBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radii.control,
    borderWidth: 1,
  },
  infoText: { flex: 1, ...typography.caption, lineHeight: 17 },
});
