import { useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { radii, shadows, spacing, typography } from '../../theme';
import { useAppTheme } from '../../theme/ThemeContext';
import { EmptyState } from '../EmptyState';
import { RideCard, type RideCardData } from '../RideCard';

type TripFilter = 'completed' | 'scheduled' | 'cancelled';

const FILTERS: Array<{ key: TripFilter; label: string; headerTitle: string }> = [
  { key: 'completed', label: 'Completed', headerTitle: 'Complete Rides' },
  { key: 'scheduled', label: 'Scheduled', headerTitle: 'Scheduled Rides' },
  { key: 'cancelled', label: 'Cancel', headerTitle: 'Cancel Rides' },
];

// Empty until backend ride history APIs launch (never fabricate rides or fares)
const RIDES_BY_FILTER: Record<TripFilter, RideCardData[]> = {
  completed: [],
  scheduled: [],
  cancelled: [],
};

export function TripsTab() {
  const { colors } = useAppTheme();
  const [filter, setFilter] = useState<TripFilter>('completed');

  const activeConfig = FILTERS.find((f) => f.key === filter) ?? FILTERS[0]!;
  const rides = RIDES_BY_FILTER[filter];

  const emptyMessage =
    filter === 'completed'
      ? 'Completed rides will appear here once ride booking launches.'
      : filter === 'scheduled'
        ? 'Scheduled rides will appear here once scheduled booking launches.'
        : 'Cancelled rides will appear here once ride booking launches.';

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={[styles.header, { backgroundColor: colors.surface }]}>
        <Text style={[styles.title, { color: colors.textPrimary }]} accessibilityRole="header">
          {activeConfig.headerTitle}
        </Text>
      </View>

      <View style={[styles.segmentWrap, { backgroundColor: colors.surfaceSunken }, shadows.card]}>
        {FILTERS.map((f) => {
          const active = filter === f.key;
          return (
            <Pressable
              key={f.key}
              onPress={() => setFilter(f.key)}
              accessibilityRole="tab"
              accessibilityState={{ selected: active }}
              style={[styles.segment, active && { backgroundColor: colors.accentDark }]}
            >
              <Text
                style={[
                  styles.segmentText,
                  { color: active ? '#FFFFFF' : colors.textPrimary },
                  active && styles.segmentTextActive,
                ]}
              >
                {f.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {rides.length > 0 ? (
        <FlatList
          data={rides}
          keyExtractor={(ride) => ride.id}
          renderItem={({ item }) => <RideCard ride={item} />}
          contentContainerStyle={styles.list}
          showsVerticalScrollIndicator={false}
        />
      ) : (
        <EmptyState
          icon={
            filter === 'scheduled'
              ? 'calendar-outline'
              : filter === 'cancelled'
                ? 'close-circle-outline'
                : 'car-outline'
          }
          title={
            filter === 'completed'
              ? 'No completed rides'
              : filter === 'scheduled'
                ? 'No scheduled rides'
                : 'No cancelled rides'
          }
          message={emptyMessage}
          note="Trip history API is not enabled in this phase."
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.md,
    ...shadows.header,
  },
  title: {
    ...typography.screenTitle,
  },
  segmentWrap: {
    flexDirection: 'row',
    marginHorizontal: spacing.xl,
    marginTop: spacing.lg,
    padding: 4,
    borderRadius: radii.control,
  },
  segment: {
    flex: 1,
    minHeight: 40,
    borderRadius: radii.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentText: {
    fontSize: 13,
    fontWeight: '500',
  },
  segmentTextActive: {
    fontWeight: '600',
  },
  list: {
    padding: spacing.xl,
    gap: spacing.lg,
  },
});
