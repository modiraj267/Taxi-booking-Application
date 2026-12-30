import { useRouter } from 'expo-router';
import { useState } from 'react';
import { SafeAreaView, StyleSheet, Text, View } from 'react-native';
import { AvailabilitySheet } from '../../components/AvailabilitySheet';
import { CustomButton } from '../../components/CustomButton';
import { CustomHeader } from '../../components/CustomHeader';
import { CustomInput } from '../../components/CustomInput';
import { SearchInput } from '../../components/SearchInput';
import { spacing, typography } from '../../theme';
import { useAppTheme } from '../../theme/ThemeContext';

export function AddEmergencyContactScreen() {
  const router = useRouter();
  const { colors } = useAppTheme();
  const [search, setSearch] = useState('');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [sheet, setSheet] = useState<{ title: string; message: string } | null>(null);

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

        <View style={styles.form}>
          <CustomInput
            variant="sunken"
            label="Contact Name"
            placeholder="Full name"
            value={name}
            onChangeText={setName}
          />
          <CustomInput
            variant="sunken"
            label="Mobile Number"
            placeholder="+91 ..."
            keyboardType="phone-pad"
            value={phone}
            onChangeText={setPhone}
          />
        </View>
      </View>

      <View style={[styles.footer, { backgroundColor: colors.surface, borderTopColor: colors.border }]}>
        <CustomButton
          label={`ADD (${name.trim() && phone.trim() ? 1 : 0})`}
          disabled={!name.trim() || !phone.trim()}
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
    gap: spacing.lg,
  },
  limitHint: {
    ...typography.meta,
    textAlign: 'center',
  },
  form: {
    gap: spacing.md,
  },
  footer: {
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
});
