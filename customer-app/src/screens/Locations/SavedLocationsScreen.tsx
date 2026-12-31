import { useRouter, type Href } from 'expo-router';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CustomButton } from '../../components/CustomButton';
import { CustomHeader } from '../../components/CustomHeader';
import { EmptyState } from '../../components/EmptyState';
import { LocationCard } from '../../components/LocationCard';
import { spacing, typography } from '../../theme';
import { useAppTheme } from '../../theme/ThemeContext';

interface SavedLocationItem {
  id: string;
  label: string;
  address: string;
  category: 'home' | 'work' | 'other';
}

// Empty until saved-addresses backend endpoint launches
const SAVED_LOCATIONS: SavedLocationItem[] = [];

export function SavedLocationsScreen() {
  const router = useRouter();
  const { colors } = useAppTheme();

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]}>
      <CustomHeader title="My Saved Location" elevated align="left" onBack={() => router.back()} />

      <ScrollView contentContainerStyle={styles.scroll}>
        <Text style={[styles.sectionLabel, { color: colors.textSecondary }]}>Saved Location</Text>

        {SAVED_LOCATIONS.length > 0 ? (
          <View style={styles.list}>
            {SAVED_LOCATIONS.map((item) => (
              <LocationCard
                key={item.id}
                label={item.label}
                address={item.address}
                category={item.category}
                onDelete={() => undefined}
              />
            ))}
          </View>
        ) : (
          <EmptyState
            icon="location-outline"
            title="No saved locations yet"
            message="Save your frequent Home, Work, or custom addresses once the Saved Locations API launches."
            note="Saved locations API is not enabled in this phase."
          />
        )}

        <View style={styles.ctaWrap}>
          <CustomButton
            label="+  Add new address"
            onPress={() => router.push('/(customer)/add-address' as Href)}
          />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  scroll: {
    flexGrow: 1,
    padding: spacing.xl,
    gap: spacing.lg,
  },
  sectionLabel: {
    ...typography.meta,
    fontWeight: '600',
  },
  list: {
    gap: spacing.md,
  },
  ctaWrap: {
    marginTop: spacing.md,
  },
});
