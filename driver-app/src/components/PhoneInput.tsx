import { Ionicons } from '@expo/vector-icons';
import { AsYouType, parsePhoneNumberFromString, type CountryCode } from 'libphonenumber-js';
import { useMemo, useState } from 'react';
import {
  FlatList,
  Modal,
  Pressable,
  SafeAreaView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { colors, radii, shadows, spacing, typography } from '../theme';

export interface CountryOption {
  code: CountryCode;
  name: string;
  dialCode: string;
  flag: string;
}

export const SUPPORTED_COUNTRIES: CountryOption[] = [
  { code: 'IN', name: 'India', dialCode: '+91', flag: '🇮🇳' },
  { code: 'US', name: 'United States', dialCode: '+1', flag: '🇺🇸' },
  { code: 'GB', name: 'United Kingdom', dialCode: '+44', flag: '🇬🇧' },
  { code: 'AE', name: 'United Arab Emirates', dialCode: '+971', flag: '🇦🇪' },
  { code: 'CA', name: 'Canada', dialCode: '+1', flag: '🇨🇦' },
  { code: 'AU', name: 'Australia', dialCode: '+61', flag: '🇦🇺' },
  { code: 'SG', name: 'Singapore', dialCode: '+65', flag: '🇸🇬' },
  { code: 'DE', name: 'Germany', dialCode: '+49', flag: '🇩🇪' },
  { code: 'FR', name: 'France', dialCode: '+33', flag: '🇫🇷' },
  { code: 'SA', name: 'Saudi Arabia', dialCode: '+966', flag: '🇸🇦' },
  { code: 'NP', name: 'Nepal', dialCode: '+977', flag: '🇳🇵' },
  { code: 'LK', name: 'Sri Lanka', dialCode: '+94', flag: '🇱🇰' },
  { code: 'BD', name: 'Bangladesh', dialCode: '+880', flag: '🇧🇩' },
  { code: 'MY', name: 'Malaysia', dialCode: '+60', flag: '🇲🇾' },
];

export const DEFAULT_COUNTRY = SUPPORTED_COUNTRIES[0]!;

export function validateAndFormatE164(
  nationalDigits: string,
  country: CountryOption,
): { valid: true; e164: string } | { valid: false; reason: string } {
  const digits = nationalDigits.replace(/\D/g, '');
  if (digits.length < 6) {
    return { valid: false, reason: `Enter a valid ${country.name} mobile number.` };
  }
  const parsed = parsePhoneNumberFromString(`${country.dialCode}${digits}`, country.code);
  if (!parsed || !parsed.isValid()) {
    return { valid: false, reason: `That doesn't look like a valid ${country.name} mobile number.` };
  }
  return { valid: true, e164: parsed.format('E.164') };
}

export function PhoneInput({
  country,
  onSelectCountry,
  value,
  onChangeText,
  error,
  surface = 'white',
}: {
  country: CountryOption;
  onSelectCountry: (country: CountryOption) => void;
  value: string;
  onChangeText: (val: string) => void;
  error?: string | null;
  surface?: 'white' | 'sunken';
}) {
  const [modalOpen, setModalOpen] = useState(false);
  const [focused, setFocused] = useState(false);
  const [search, setSearch] = useState('');

  const formatted = useMemo(() => {
    const digits = value.replace(/\D/g, '');
    if (!digits) return '';
    return new AsYouType(country.code).input(digits);
  }, [value, country.code]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return SUPPORTED_COUNTRIES;
    return SUPPORTED_COUNTRIES.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.dialCode.includes(q) ||
        c.code.toLowerCase().includes(q),
    );
  }, [search]);

  return (
    <View style={styles.wrap}>
      <View
        style={[
          styles.row,
          surface === 'sunken' ? styles.rowSunken : styles.rowWhite,
          focused && styles.rowFocused,
          error ? styles.rowError : null,
        ]}
      >
        <Pressable
          onPress={() => setModalOpen(true)}
          style={styles.countryBtn}
          accessibilityRole="button"
          accessibilityLabel={`Country ${country.name} ${country.dialCode}`}
        >
          <Text style={styles.dialCode}>{country.dialCode}</Text>
          <Ionicons name="chevron-down" size={16} color={colors.textPrimary} />
        </Pressable>
        <TextInput
          value={formatted}
          onChangeText={(txt) => onChangeText(txt.replace(/\D/g, '').slice(0, 15))}
          placeholder="Phone Number"
          placeholderTextColor={colors.textSecondary}
          keyboardType="phone-pad"
          autoComplete="tel"
          textContentType="telephoneNumber"
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          style={styles.input}
        />
      </View>
      {error ? <Text style={styles.errorText}>{error}</Text> : null}

      <Modal visible={modalOpen} animationType="slide" onRequestClose={() => setModalOpen(false)}>
        <SafeAreaView style={styles.modalSafe}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>Select Country</Text>
            <Pressable onPress={() => setModalOpen(false)} style={styles.closeBtn} accessibilityLabel="Close">
              <Ionicons name="close" size={22} color={colors.textPrimary} />
            </Pressable>
          </View>
          <View style={styles.searchWrap}>
            <Ionicons name="search" size={18} color={colors.textMuted} />
            <TextInput
              value={search}
              onChangeText={setSearch}
              placeholder="Search country or code (e.g. India, +91)"
              placeholderTextColor={colors.textMuted}
              style={styles.searchInput}
              autoCorrect={false}
            />
          </View>
          <FlatList
            data={filtered}
            keyExtractor={(item) => `${item.code}-${item.dialCode}`}
            renderItem={({ item }) => (
              <Pressable
                onPress={() => {
                  onSelectCountry(item);
                  setModalOpen(false);
                  setSearch('');
                }}
                style={({ pressed }) => [styles.countryItem, pressed && { backgroundColor: colors.surfaceSunken }]}
              >
                <Text style={styles.itemFlag}>{item.flag}</Text>
                <Text style={styles.itemName}>{item.name}</Text>
                <Text style={styles.itemDial}>{item.dialCode}</Text>
              </Pressable>
            )}
          />
        </SafeAreaView>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.xs },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 46,
    borderRadius: radii.input,
    borderWidth: 1,
    paddingHorizontal: spacing.md,
  },
  rowWhite: {
    backgroundColor: colors.surface,
    borderColor: colors.borderStrong,
  },
  rowSunken: {
    backgroundColor: colors.surfaceSunken,
    borderColor: colors.borderStrong,
    ...shadows.card,
  },
  rowFocused: {
    borderColor: colors.accentDark,
    borderWidth: 1.5,
    backgroundColor: colors.surface,
  },
  rowError: { borderColor: colors.error },
  countryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingRight: spacing.md,
    height: '100%',
  },
  dialCode: { ...typography.body, fontWeight: '600', color: colors.textPrimary },
  input: {
    flex: 1,
    color: colors.textPrimary,
    ...typography.body,
    fontSize: 14,
  },
  errorText: { ...typography.caption, color: colors.error },
  modalSafe: { flex: 1, backgroundColor: colors.background },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: spacing.xl,
    borderBottomWidth: 1,
    borderColor: colors.border,
  },
  modalTitle: { ...typography.title, color: colors.textPrimary },
  closeBtn: { padding: spacing.xs },
  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    margin: spacing.lg,
    paddingHorizontal: spacing.md,
    minHeight: 46,
    borderRadius: radii.control,
    backgroundColor: colors.surfaceSunken,
    borderWidth: 1,
    borderColor: colors.borderStrong,
  },
  searchInput: { flex: 1, ...typography.body, color: colors.textPrimary },
  countryItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.lg,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  itemFlag: { fontSize: 22 },
  itemName: { flex: 1, ...typography.body, color: colors.textPrimary },
  itemDial: { ...typography.bodyMedium, color: colors.textSecondary },
});
