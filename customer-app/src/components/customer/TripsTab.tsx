import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { radii, spacing, typography } from '../../theme';
import { useAppTheme } from '../../theme/ThemeContext';

type TripFilter = 'completed' | 'scheduled' | 'cancelled';

const FILTERS: Array<{ key: TripFilter; label: string }> = [
  { key: 'completed', label: 'Completed' },
  { key: 'scheduled', label: 'Scheduled' },
  { key: 'cancelled', label: 'Cancel' },
];

export function TripsTab() {
  const { colors } = useAppTheme();
  const [filter, setFilter] = useState<TripFilter>('completed');

  const emptyMessage =
    filter === 'completed'
      ? 'Completed rides will appear here once ride booking launches.'
      : filter === 'scheduled'
        ? 'Scheduled rides are not available yet in this phase.'
        : 'Cancelled rides will appear here once ride booking launches.';

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={[styles.header, { backgroundColor: colors.surface, borderBottomColor: colors.border }]}>
        <Text style={[styles.title, { color: colors.textPrimary }]} accessibilityRole="header">
          Complete Rides
        </Text>
      </View>

      <View style={[styles.segmentWrap, { backgroundColor: colors.surfaceSunken }]}>
        {FILTERS.map((f) => {
          const active = filter === f.key;
          return (
            <Pressable
              key={f.key}
              onPress={() => setFilter(f.key)}
              accessibilityRole="tab"
              accessibilityState={{ selected: active }}
              style={[
                styles.segment,
                active && { backgroundColor: colors.accentDark },
              ]}
            >
              <Text
                style={[
                  styles.segmentText,
                  { color: active ? '#FFFFFF' : colors.textSecondary },
                  active && styles.segmentTextActive,
                ]}
              >
                {f.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <View style={styles.emptyWrap}>
        <View style={[styles.iconCircle, { backgroundColor: colors.accentSoft }]}>
          <Ionicons
            name={filter === 'scheduled' ? 'calendar-outline' : filter === 'cancelled' ? 'close-circle-outline' : 'car-outline'}
            size={36}
            color={colors.accent}
          />
        </View>
        <Text style={[styles.emptyTitle, { color: colors.textPrimary }]}>
          {filter === 'completed' ? 'No completed rides' : filter === 'scheduled' ? 'No scheduled rides' : 'No cancelled rides'}
        </Text>
        <Text style={[styles.emptySub, { color: colors.textSecondary }]}>{emptyMessage}</Text>
        <View style={[styles.notePill, { backgroundColor: colors.surfaceSunken, borderColor: colors.border }]}>
          <Ionicons name="information-circle-outline" size={14} color={colors.textSecondary} />
          <Text style={[styles.noteText, { color: colors.textSecondary }]}>
            Trip history API is not enabled in this phase.
          </Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  title: {
    ...typography.title,
    fontSize: 20,
    fontWeight: '700',
  },
  segmentWrap: {
    flexDirection: 'row',
    marginHorizontal: spacing.xl,
    marginTop: spacing.lg,
    padding: 4,
    borderRadius: radii.pill,
  },
  segment: {
    flex: 1,
    minHeight: 38,
    borderRadius: radii.pill,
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
  emptyWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.xxl,
    gap: spacing.md,
  },
  iconCircle: {
    width: 76,
    height: 76,
    borderRadius: 38,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyTitle: {
    ...typography.heading,
    fontSize: 18,
    textAlign: 'center',
  },
  emptySub: {
    ...typography.body,
    textAlign: 'center',
    lineHeight: 21,
  },
  notePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: spacing.xs,
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    borderRadius: radii.pill,
    borderWidth: StyleSheet.hairlineWidth,
  },
  noteText: {
    fontSize: 11,
    fontWeight: '500',
  },
});
