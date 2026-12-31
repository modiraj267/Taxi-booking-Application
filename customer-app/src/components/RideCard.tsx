import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, Text, View } from 'react-native';
import { radii, shadows, spacing, typography } from '../theme';
import { useAppTheme } from '../theme/ThemeContext';
import { StatusBadge } from './StatusBadge';

export interface RideCardData {
  id: string;
  status: 'completed' | 'scheduled' | 'cancelled';
  dateLabel: string;
  pickupAddress: string;
  dropAddress: string;
  vehicleLabel: string;
  fareLabel: string;
  vehicleNumber?: string;
}

export function RideCard({ ride }: { ride: RideCardData }) {
  const { colors } = useAppTheme();

  return (
    <View
      style={[
        styles.card,
        { backgroundColor: colors.surface, borderColor: colors.border },
      ]}
    >
      {ride.status === 'scheduled' ? (
        <>
          <View style={[styles.topRow, styles.scheduledTop, { borderBottomColor: colors.border }]}>
            <StatusBadge label="RIDE SCHEDULED" tone="success" />
            {ride.vehicleNumber ? (
              <Text style={[styles.plateText, { color: colors.textSecondary }]}>
                {ride.vehicleNumber}
              </Text>
            ) : null}
          </View>
          <View style={[styles.scheduleRow, { borderBottomColor: colors.border }]}>
            <Text style={[styles.metaMuted, { color: colors.textSecondary }]}>
              Pickup time :{' '}
              <Text style={{ color: colors.textPrimary, fontWeight: '600' }}>
                {ride.dateLabel}
              </Text>
            </Text>
          </View>
        </>
      ) : (
        <View style={styles.topRow}>
          <Text style={[styles.metaMuted, { color: colors.textSecondary }]}>
            {ride.dateLabel}
          </Text>
          <Text
            style={[
              styles.statusText,
              {
                color: ride.status === 'cancelled' ? colors.error : colors.accentDark,
              },
            ]}
          >
            {ride.status === 'cancelled' ? 'Ride Cancelled' : 'Completed'}
          </Text>
        </View>
      )}

      <View style={styles.stops}>
        <View style={styles.stopRow}>
          <View style={[styles.dot, { backgroundColor: colors.accentDark }]} />
          <View style={styles.stopBody}>
            <Text style={[styles.stopLabel, { color: colors.textPrimary }]}>Pickup</Text>
            <Text style={[styles.stopAddress, { color: colors.textSecondary }]} numberOfLines={2}>
              {ride.pickupAddress}
            </Text>
          </View>
        </View>

        <View style={styles.stopRow}>
          <View style={[styles.dot, { backgroundColor: colors.error }]} />
          <View style={styles.stopBody}>
            <Text style={[styles.stopLabel, { color: colors.textPrimary }]}>Drop</Text>
            <Text style={[styles.stopAddress, { color: colors.textSecondary }]} numberOfLines={2}>
              {ride.dropAddress}
            </Text>
          </View>
        </View>
      </View>

      <View style={[styles.footer, { backgroundColor: colors.surfaceSunken, borderTopColor: colors.border }]}>
        <View style={styles.vehicleRow}>
          <View style={[styles.vehicleIcon, { backgroundColor: colors.accentDark }]}>
            <Ionicons name="car" size={14} color="#FFFFFF" />
          </View>
          <Text style={[styles.vehicleLabel, { color: colors.accentDark }]}>
            {ride.vehicleLabel}
          </Text>
        </View>
        <Text style={[styles.fare, { color: colors.accentDark }]}>{ride.fareLabel}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: radii.card,
    borderWidth: 1,
    overflow: 'hidden',
    ...shadows.card,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.xs,
  },
  scheduledTop: {
    paddingBottom: spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  scheduleRow: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  plateText: {
    ...typography.meta,
    fontWeight: '600',
  },
  metaMuted: {
    ...typography.meta,
  },
  statusText: {
    ...typography.meta,
    fontWeight: '600',
  },
  stops: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    gap: spacing.md,
  },
  stopRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
  },
  dot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    marginTop: 5,
  },
  stopBody: {
    flex: 1,
    gap: 2,
  },
  stopLabel: {
    ...typography.cardTitle,
    fontSize: 14,
  },
  stopAddress: {
    ...typography.caption,
    lineHeight: 17,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  vehicleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  vehicleIcon: {
    width: 24,
    height: 24,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  vehicleLabel: {
    ...typography.bodyMedium,
    fontSize: 14,
  },
  fare: {
    ...typography.priceValue,
  },
});
