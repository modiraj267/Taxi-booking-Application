import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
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
import { AvailabilitySheet } from '../../components/AvailabilitySheet';
import { CustomButton } from '../../components/CustomButton';
import { CustomHeader } from '../../components/CustomHeader';
import { ErrorState } from '../../components/ErrorState';
import { MapCanvas } from '../../components/map/MapCanvas';
import { radii, shadows, spacing, typography } from '../../theme';
import { useAppTheme } from '../../theme/ThemeContext';

type Category = 'home' | 'work' | 'other';

export function AddAddressScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ defaultCategory?: string }>();
  const { colors } = useAppTheme();

  const initialCat: Category =
    params.defaultCategory === 'work'
      ? 'work'
      : params.defaultCategory === 'other'
        ? 'other'
        : 'home';

  const [step, setStep] = useState<'pick_map' | 'confirm_details'>('pick_map');
  const [pin, setPin] = useState({ xRatio: 0.48, yRatio: 0.46 });
  const [category, setCategory] = useState<Category>(initialCat);
  const [line1, setLine1] = useState('');
  const [line2, setLine2] = useState('');
  const [line3, setLine3] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [sheet, setSheet] = useState<{ title: string; message: string } | null>(null);

  const handleSaveAddress = () => {
    if (!line1.trim() && !line2.trim() && !line3.trim()) {
      setFormError('Please enter at least one address line before continuing.');
      return;
    }
    setFormError(null);
    setSheet({
      title: 'Saved Locations API Pending',
      message:
        'Saving custom addresses to your profile requires the backend Saved Addresses API, which is not yet enabled.',
    });
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.flex}>
        <CustomHeader
          title={step === 'pick_map' ? 'Add New Address' : 'Confirm Address'}
          elevated
          align="left"
          onBack={() => {
            if (step === 'confirm_details') setStep('pick_map');
            else router.back();
          }}
        />

        <View style={styles.mapWrap}>
          <MapCanvas
            interactive
            pickup={{
              xRatio: pin.xRatio,
              yRatio: pin.yRatio,
              title: 'Selected Pin',
              subtitle: line1.trim() || 'Tap map to move pin',
            }}
            onMovePin={(xRatio, yRatio) => setPin({ xRatio, yRatio })}
            onRecenter={() => setPin({ xRatio: 0.5, yRatio: 0.48 })}
          />
        </View>

        {step === 'pick_map' ? (
          <View style={[styles.bottomBar, { backgroundColor: colors.surface, borderTopColor: colors.border }]}>
            <View style={[styles.pinInput, { backgroundColor: colors.surface, borderColor: colors.borderStrong }]}>
              <Ionicons name="location" size={18} color={colors.textSecondary} />
              <TextInput
                value={line1}
                onChangeText={setLine1}
                placeholder="Enter street, building, or area"
                placeholderTextColor={colors.textMuted}
                style={[styles.input, { color: colors.textPrimary }]}
              />
            </View>
            <CustomButton label="Continue" onPress={() => setStep('confirm_details')} />
          </View>
        ) : (
          <View style={[styles.confirmSheet, { backgroundColor: colors.surface, borderTopColor: colors.border }]}>
            <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.confirmScroll}>
              <View style={styles.chipRow}>
                {(
                  [
                    { key: 'home', label: 'Home', icon: 'home' },
                    { key: 'work', label: 'Work', icon: 'briefcase' },
                    { key: 'other', label: 'Other', icon: 'location' },
                  ] as const
                ).map((item) => {
                  const active = category === item.key;
                  return (
                    <Pressable
                      key={item.key}
                      onPress={() => setCategory(item.key)}
                      style={[
                        styles.chip,
                        {
                          backgroundColor: active ? colors.accentSoft : 'transparent',
                          borderColor: active ? colors.accentBorder : 'transparent',
                        },
                      ]}
                    >
                      <Ionicons
                        name={item.icon}
                        size={17}
                        color={active ? colors.accentDark : colors.textSecondary}
                      />
                      <Text
                        style={[
                          styles.chipLabel,
                          { color: active ? colors.accentDark : colors.textPrimary },
                        ]}
                      >
                        {item.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              <View style={[styles.detailRow, { borderBottomColor: colors.border }]}>
                <Ionicons name="location" size={18} color={colors.textSecondary} />
                <TextInput
                  value={line1}
                  onChangeText={(txt) => {
                    setLine1(txt);
                    if (formError) setFormError(null);
                  }}
                  placeholder="House / Flat / Building"
                  placeholderTextColor={colors.textMuted}
                  style={[styles.input, { color: colors.textPrimary }]}
                />
              </View>

              <View style={[styles.detailRow, { borderBottomColor: colors.border }]}>
                <Ionicons name="location" size={18} color={colors.textSecondary} />
                <TextInput
                  value={line2}
                  onChangeText={(txt) => {
                    setLine2(txt);
                    if (formError) setFormError(null);
                  }}
                  placeholder="Street / Colony"
                  placeholderTextColor={colors.textMuted}
                  style={[styles.input, { color: colors.textPrimary }]}
                />
              </View>

              <View style={[styles.detailRow, { borderBottomColor: colors.border }]}>
                <Ionicons name="location" size={18} color={colors.textSecondary} />
                <TextInput
                  value={line3}
                  onChangeText={(txt) => {
                    setLine3(txt);
                    if (formError) setFormError(null);
                  }}
                  placeholder="City / Landmark"
                  placeholderTextColor={colors.textMuted}
                  style={[styles.input, { color: colors.textPrimary }]}
                />
              </View>

              {formError ? <ErrorState message={formError} /> : null}

              <CustomButton label="Continue" onPress={handleSaveAddress} />
            </ScrollView>
          </View>
        )}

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
  mapWrap: { flex: 1 },
  bottomBar: {
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.lg,
    paddingBottom: spacing.xxl,
    gap: spacing.lg,
    borderTopLeftRadius: radii.sheet,
    borderTopRightRadius: radii.sheet,
    borderTopWidth: StyleSheet.hairlineWidth,
    ...shadows.navBar,
  },
  pinInput: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    borderWidth: 1,
    borderRadius: radii.control,
    paddingHorizontal: spacing.md,
    minHeight: 48,
  },
  input: {
    flex: 1,
    ...typography.body,
    paddingVertical: spacing.sm,
  },
  confirmSheet: {
    borderTopLeftRadius: radii.sheet,
    borderTopRightRadius: radii.sheet,
    borderTopWidth: StyleSheet.hairlineWidth,
    ...shadows.navBar,
  },
  confirmScroll: {
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.lg,
    paddingBottom: spacing.xxl,
    gap: spacing.lg,
  },
  chipRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  chip: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: spacing.md,
    borderRadius: radii.sm,
    borderWidth: 1,
  },
  chipLabel: {
    ...typography.cardTitle,
    fontSize: 14,
  },
  detailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    paddingBottom: spacing.xs,
  },
});
