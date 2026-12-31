import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AvailabilitySheet } from '../../components/AvailabilitySheet';
import { CustomButton } from '../../components/CustomButton';
import { CustomHeader } from '../../components/CustomHeader';
import { CustomInput } from '../../components/CustomInput';
import { ErrorState } from '../../components/ErrorState';
import { ProfileAvatar } from '../../components/ProfileAvatar';
import { SearchInput } from '../../components/SearchInput';
import { spacing, typography } from '../../theme';
import { useAppTheme } from '../../theme/ThemeContext';

interface DraftContact {
  id: string;
  name: string;
  phone: string;
  selected: boolean;
}

const MAX_EMERGENCY_CONTACTS = 4;

export function AddEmergencyContactScreen() {
  const router = useRouter();
  const { colors } = useAppTheme();
  const [search, setSearch] = useState('');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [draftContacts, setDraftContacts] = useState<DraftContact[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [sheet, setSheet] = useState<{ title: string; message: string } | null>(null);

  const selectedCount = draftContacts.filter((c) => c.selected).length;

  const filteredContacts = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return draftContacts;
    return draftContacts.filter(
      (c) => c.name.toLowerCase().includes(q) || c.phone.toLowerCase().includes(q),
    );
  }, [draftContacts, search]);

  const handleQueueContact = () => {
    setError(null);
    const trimmedName = name.trim();
    const trimmedPhone = phone.trim();
    if (trimmedName.length < 2) {
      setError('Enter a valid contact name (at least 2 characters).');
      return;
    }
    if (trimmedPhone.replace(/\D/g, '').length < 7) {
      setError('Enter a valid mobile number.');
      return;
    }
    const autoSelect = selectedCount < MAX_EMERGENCY_CONTACTS;
    setDraftContacts((prev) => [
      ...prev,
      {
        id: `${Date.now()}-${prev.length}`,
        name: trimmedName,
        phone: trimmedPhone,
        selected: autoSelect,
      },
    ]);
    setName('');
    setPhone('');
  };

  const toggleContact = (id: string) => {
    setError(null);
    setDraftContacts((prev) =>
      prev.map((item) => {
        if (item.id !== id) return item;
        if (!item.selected && selectedCount >= MAX_EMERGENCY_CONTACTS) {
          setError('You can select up to 4 emergency contacts only.');
          return item;
        }
        return { ...item, selected: !item.selected };
      }),
    );
  };

  const activeCount = selectedCount > 0 ? selectedCount : name.trim() && phone.trim() ? 1 : 0;

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]}>
      <CustomHeader
        title="Add Emergency Contact"
        elevated
        align="left"
        onBack={() => router.back()}
      />

      <View style={styles.body}>
        <SearchInput
          value={search}
          onChangeText={setSearch}
          placeholder="Search Contact"
        />

        <Text style={[styles.limitHint, { color: colors.textSecondary }]}>
          You can add 4 contacts only
        </Text>

        {error ? <ErrorState message={error} /> : null}

        <View style={styles.form}>
          <CustomInput
            variant="sunken"
            label="Contact Name"
            placeholder="Full name"
            value={name}
            onChangeText={(txt) => {
              setName(txt);
              if (error) setError(null);
            }}
          />
          <CustomInput
            variant="sunken"
            label="Mobile Number"
            placeholder="+91 ..."
            keyboardType="phone-pad"
            value={phone}
            onChangeText={(txt) => {
              setPhone(txt);
              if (error) setError(null);
            }}
          />
          <CustomButton
            variant="secondary"
            label="Stage Contact to List"
            disabled={!name.trim() || !phone.trim()}
            onPress={handleQueueContact}
          />
        </View>

        <FlatList
          data={filteredContacts}
          keyExtractor={(item) => item.id}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.listContent}
          renderItem={({ item, index }) => (
            <Pressable
              onPress={() => toggleContact(item.id)}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: item.selected }}
              style={[styles.contactRow, { borderBottomColor: colors.border }]}
            >
              <ProfileAvatar name={item.name} size={44} shape="circle" toneIndex={index} />
              <View style={styles.contactMeta}>
                <Text style={[styles.contactName, { color: colors.textPrimary }]} numberOfLines={1}>
                  {item.name}
                </Text>
                <Text style={[styles.contactPhone, { color: colors.textSecondary }]} numberOfLines={1}>
                  {item.phone}
                </Text>
              </View>
              <View
                style={[
                  styles.checkbox,
                  {
                    borderColor: item.selected ? colors.accentDark : colors.borderStrong,
                    backgroundColor: item.selected ? colors.accentDark : 'transparent',
                  },
                ]}
              >
                {item.selected ? <Ionicons name="checkmark" size={14} color="#FFFFFF" /> : null}
              </View>
            </Pressable>
          )}
        />
      </View>

      <View style={[styles.footer, { backgroundColor: colors.surface, borderTopColor: colors.border }]}>
        <CustomButton
          label={`ADD (${activeCount})`}
          disabled={activeCount === 0}
          onPress={() =>
            setSheet({
              title: 'Emergency Contacts API Pending',
              message:
                'Saving emergency contacts to your account requires the backend Emergency Contacts API, which is not yet enabled.',
            })
          }
        />
      </View>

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
  body: {
    flex: 1,
    padding: spacing.xl,
    gap: spacing.md,
  },
  limitHint: {
    ...typography.meta,
    textAlign: 'center',
  },
  form: {
    gap: spacing.sm,
  },
  listContent: {
    paddingTop: spacing.xs,
  },
  contactRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  contactMeta: {
    flex: 1,
    gap: 2,
  },
  contactName: {
    ...typography.cardTitle,
  },
  contactPhone: {
    ...typography.meta,
  },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  footer: {
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
});
