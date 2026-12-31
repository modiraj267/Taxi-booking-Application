import { Ionicons } from '@expo/vector-icons';
import { useRouter, type Href } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CustomHeader } from '../../components/CustomHeader';
import { EmptyState } from '../../components/EmptyState';
import { ProfileAvatar } from '../../components/ProfileAvatar';
import { radii, spacing, typography } from '../../theme';
import { useAppTheme } from '../../theme/ThemeContext';

interface EmergencyContactItem {
  id: string;
  name: string;
  phone: string;
}

// Empty until backend emergency-contacts API launches (no fake contacts)
const EMERGENCY_CONTACTS: EmergencyContactItem[] = [];

export function EmergencyContactsScreen() {
  const router = useRouter();
  const { colors } = useAppTheme();

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]}>
      <CustomHeader
        title="Emergency Contact"
        elevated
        align="left"
        onBack={() => router.back()}
        rightAction={
          <Pressable
            onPress={() => router.push('/(customer)/add-emergency-contact' as Href)}
            hitSlop={8}
            accessibilityLabel="Add emergency contact"
            style={[styles.addBtn, { backgroundColor: colors.accentSoft }]}
          >
            <Ionicons name="add" size={22} color={colors.accentDark} />
          </Pressable>
        }
      />

      {EMERGENCY_CONTACTS.length > 0 ? (
        <ScrollView contentContainerStyle={styles.list}>
          {EMERGENCY_CONTACTS.map((item, idx) => (
            <View
              key={item.id}
              style={[styles.row, { borderBottomColor: colors.border }]}
            >
              <ProfileAvatar name={item.name} size={46} shape="circle" toneIndex={idx} />
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={[styles.name, { color: colors.textPrimary }]}>{item.name}</Text>
                <Text style={[styles.phone, { color: colors.textSecondary }]}>{item.phone}</Text>
              </View>
              <View style={[styles.trashBtn, { backgroundColor: colors.errorBg }]}>
                <Ionicons name="trash-outline" size={18} color={colors.error} />
              </View>
            </View>
          ))}
        </ScrollView>
      ) : (
        <EmptyState
          icon="call-outline"
          title="No emergency contacts added"
          message="Add up to 4 trusted emergency contacts to share ride status when SOS features launch."
          note="Emergency Contacts API is not enabled in this phase."
          actionLabel="Add Emergency Contact"
          onAction={() => router.push('/(customer)/add-emergency-contact' as Href)}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  addBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  list: {
    padding: spacing.xl,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  name: {
    ...typography.cardTitle,
  },
  phone: {
    ...typography.meta,
  },
  trashBtn: {
    width: 34,
    height: 34,
    borderRadius: radii.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
