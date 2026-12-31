import { Ionicons } from '@expo/vector-icons';
import { useRouter, type Href } from 'expo-router';
import { useState } from 'react';
import {
  Keyboard,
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
import { AvailabilitySheet } from '../../components/AvailabilitySheet';
import { CustomButton } from '../../components/CustomButton';
import { CustomHeader } from '../../components/CustomHeader';
import { useAppDispatch, useAppSelector } from '../../store';
import { setDestination, setPickup } from '../../store/slices/bookingDraftSlice';
import { radii, spacing, typography } from '../../theme';
import { useAppTheme } from '../../theme/ThemeContext';

export function ChooseDestinationScreen() {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const { colors } = useAppTheme();
  const draft = useAppSelector((s) => s.bookingDraft);
  const [focusedField, setFocusedField] = useState<'pickup' | 'destination'>('pickup');
  const [sheet, setSheet] = useState<{ title: string; message: string } | null>(null);

  const openInfo = (title: string, message: string) => {
    Keyboard.dismiss();
    setSheet({ title, message });
  };

  const canContinue =
    draft.pickup.label.trim().length > 0 || draft.destination.label.trim().length > 0;

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.flex}>
        <CustomHeader title="Choose Destination" elevated align="left" onBack={() => router.back()} />

        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <View style={styles.inputsWrap}>
            <View
              style={[
                styles.inputBox,
                {
                  backgroundColor: colors.surface,
                  borderColor:
                    focusedField === 'pickup' ? colors.accentDark : colors.borderStrong,
                  borderWidth: focusedField === 'pickup' ? 1.5 : 1,
                },
              ]}
            >
              <View style={[styles.pickupRing, { borderColor: colors.accentDark }]} />
              <TextInput
                value={draft.pickup.label}
                onChangeText={(txt) => dispatch(setPickup({ label: txt }))}
                onFocus={() => setFocusedField('pickup')}
                placeholder="Choose pick up point"
                placeholderTextColor={colors.textMuted}
                style={[styles.input, { color: colors.textPrimary }]}
                returnKeyType="next"
              />
              {draft.pickup.label.length > 0 ? (
                <Pressable
                  onPress={() => dispatch(setPickup({ label: '' }))}
                  hitSlop={8}
                  accessibilityLabel="Clear pickup"
                >
                  <Ionicons name="close-circle" size={18} color={colors.textMuted} />
                </Pressable>
              ) : null}
            </View>

            <View style={[styles.connectorLine, { borderColor: colors.textMuted }]} />

            <View
              style={[
                styles.inputBox,
                {
                  backgroundColor: colors.surface,
                  borderColor:
                    focusedField === 'destination' ? colors.accentDark : colors.borderStrong,
                  borderWidth: focusedField === 'destination' ? 1.5 : 1,
                },
              ]}
            >
              <Ionicons name="location" size={18} color={colors.error} />
              <TextInput
                value={draft.destination.label}
                onChangeText={(txt) => dispatch(setDestination({ label: txt }))}
                onFocus={() => setFocusedField('destination')}
                placeholder="Choose your destination"
                placeholderTextColor={colors.textMuted}
                style={[styles.input, { color: colors.textPrimary }]}
                returnKeyType="done"
                onSubmitEditing={() => Keyboard.dismiss()}
              />
              {draft.destination.label.length > 0 ? (
                <Pressable
                  onPress={() => dispatch(setDestination({ label: '' }))}
                  hitSlop={8}
                  accessibilityLabel="Clear destination"
                >
                  <Ionicons name="close-circle" size={18} color={colors.textMuted} />
                </Pressable>
              ) : null}
            </View>
          </View>

          <Pressable
            onPress={() =>
              router.push({
                pathname: '/(customer)/confirm-spot',
                params: { stage: focusedField === 'pickup' ? 'confirm_pickup' : 'confirm_drop' },
              } as Href)
            }
            style={({ pressed }) => [
              styles.mapActionRow,
              { borderBottomColor: colors.border },
              pressed && { opacity: 0.75 },
            ]}
          >
            <View style={[styles.actionIcon, { backgroundColor: colors.surfaceSunken }]}>
              <Ionicons name="map-outline" size={20} color={colors.textSecondary} />
            </View>
            <Text style={[styles.mapActionText, { color: colors.textSecondary }]}>
              Set Location on map
            </Text>
          </Pressable>

          <View style={styles.savedSection}>
            <View style={styles.sectionHeader}>
              <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>Saved Place</Text>
              <Pressable onPress={() => router.push('/(customer)/saved-locations' as Href)} hitSlop={8}>
                <Text style={[styles.manageLink, { color: colors.accentDark }]}>Manage</Text>
              </Pressable>
            </View>

            <Pressable
              onPress={() =>
                router.push({
                  pathname: '/(customer)/add-address',
                  params: { defaultCategory: 'home' },
                } as Href)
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
                <Text style={[styles.savedSub, { color: colors.textMuted }]}>
                  Saved places API pending
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
            </Pressable>

            <Pressable
              onPress={() =>
                router.push({
                  pathname: '/(customer)/add-address',
                  params: { defaultCategory: 'work' },
                } as Href)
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
                <Text style={[styles.savedSub, { color: colors.textMuted }]}>
                  Saved places API pending
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
            </Pressable>
          </View>

          <View style={[styles.infoBox, { backgroundColor: colors.accentSoft, borderColor: colors.accentBorder }]}>
            <Ionicons name="information-circle-outline" size={18} color={colors.accentDark} />
            <Text style={[styles.infoText, { color: colors.textPrimary }]}>
              Enter pickup or destination, or tap Set Location on map to continue to vehicle selection.
            </Text>
          </View>
        </ScrollView>

        <View style={[styles.footer, { backgroundColor: colors.surface, borderTopColor: colors.border }]}>
          <CustomButton
            label="Continue"
            onPress={() => {
              if (!canContinue) {
                openInfo(
                  'Enter Location',
                  'Please enter a pickup or destination address, or choose Set Location on map.',
                );
                return;
              }
              router.push('/(customer)/choose-ride' as Href);
            }}
          />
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
  scroll: { padding: spacing.xl, gap: spacing.lg },
  inputsWrap: {
    position: 'relative',
    gap: spacing.md,
  },
  inputBox: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: radii.control,
    paddingHorizontal: spacing.md,
    minHeight: 50,
    gap: spacing.md,
  },
  pickupRing: {
    width: 14,
    height: 14,
    borderRadius: 7,
    borderWidth: 4,
    marginLeft: 2,
  },
  connectorLine: {
    position: 'absolute',
    left: 20.5,
    top: 46,
    height: 20,
    borderLeftWidth: 1.5,
    borderStyle: 'dashed',
    zIndex: 2,
  },
  input: { flex: 1, ...typography.body, paddingVertical: spacing.sm },
  mapActionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingBottom: spacing.lg,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  actionIcon: { width: 40, height: 40, borderRadius: radii.sm, alignItems: 'center', justifyContent: 'center' },
  mapActionText: { ...typography.bodyMedium },
  savedSection: { gap: spacing.xs },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.xs,
  },
  sectionTitle: { ...typography.sectionHeading },
  manageLink: { ...typography.meta, fontWeight: '600' },
  savedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  savedTitle: { ...typography.cardTitle },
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
  footer: {
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
});
