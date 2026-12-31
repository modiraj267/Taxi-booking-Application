import { Ionicons } from '@expo/vector-icons';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { radii, shadows, spacing, typography } from '../../theme';
import { useAppTheme } from '../../theme/ThemeContext';
import { CustomButton } from '../CustomButton';
import { ProfileAvatar } from '../ProfileAvatar';
import { MapCanvas, type MapPinPoint } from '../map/MapCanvas';

export interface ActiveRideData {
  rideId: string;
  etaLabel: string;
  verificationCode: string;
  driverName: string;
  driverRating?: string;
  vehicleNumber: string;
  vehicleModel: string;
  pickupAddress: string;
  dropAddress: string;
  fareLabel: string;
  paymentLabel: string;
  pickupPin: MapPinPoint;
  dropPin: MapPinPoint;
}

export function ActiveRideView({
  ride,
  onPressMessage,
  onPressCall,
  onPressEditPickup,
  onPressEditDrop,
  onPressChangePayment,
  onPressCancelRide,
}: {
  ride: ActiveRideData;
  onPressMessage: () => void;
  onPressCall: () => void;
  onPressEditPickup?: () => void;
  onPressEditDrop?: () => void;
  onPressChangePayment: () => void;
  onPressCancelRide: () => void;
}) {
  const { colors } = useAppTheme();
  const digits = ride.verificationCode.slice(0, 4).split('');

  return (
    <View style={[styles.sheet, { backgroundColor: colors.surface }]}>
      <View style={[styles.etaBanner, { backgroundColor: colors.accentDark }]}>
        <Text style={styles.etaBannerText}>Your Cab will reach you in</Text>
        <View style={styles.etaPill}>
          <View style={styles.clockCircle}>
            <Ionicons name="time" size={14} color={colors.accentDark} />
          </View>
          <Text style={styles.etaValue}>{ride.etaLabel}</Text>
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <View style={styles.codeRow}>
          <Text style={[styles.codeLabel, { color: colors.textPrimary }]}>
            Your Verification Code
          </Text>
          <View style={[styles.codeBox, { backgroundColor: colors.surfaceSunken }]}>
            {digits.map((d, idx) => (
              <Text key={idx} style={[styles.codeDigit, { color: colors.textPrimary }]}>
                {d}
              </Text>
            ))}
          </View>
        </View>

        <View
          style={[
            styles.driverCard,
            { backgroundColor: colors.surface, borderColor: colors.border },
            shadows.card,
          ]}
        >
          <View style={styles.driverTop}>
            <ProfileAvatar name={ride.driverName} size={56} shape="rounded" />
            <View style={styles.driverInfo}>
              <View style={styles.driverNameRow}>
                <Text style={[styles.driverName, { color: colors.textPrimary }]} numberOfLines={1}>
                  {ride.driverName}
                </Text>
                {ride.driverRating ? (
                  <View style={styles.ratingRow}>
                    <Text style={[styles.ratingText, { color: colors.textPrimary }]}>
                      {ride.driverRating}
                    </Text>
                    <Ionicons name="star" size={15} color={colors.accentDark} />
                  </View>
                ) : null}
              </View>
              <Text style={[styles.vehicleMeta, { color: colors.textSecondary }]} numberOfLines={1}>
                {ride.vehicleNumber} • {ride.vehicleModel}
              </Text>
            </View>
          </View>

          <View style={[styles.driverActions, { borderTopColor: colors.border }]}>
            <Pressable
              onPress={onPressMessage}
              style={({ pressed }) => [styles.actionBtn, pressed && { opacity: 0.7 }]}
            >
              <Ionicons name="mail" size={17} color={colors.accentDark} />
              <Text style={[styles.actionLabel, { color: colors.accentDark }]}>Message</Text>
            </Pressable>
            <View style={[styles.actionDivider, { backgroundColor: colors.border }]} />
            <Pressable
              onPress={onPressCall}
              style={({ pressed }) => [styles.actionBtn, pressed && { opacity: 0.7 }]}
            >
              <Ionicons name="call" size={17} color={colors.accentDark} />
              <Text style={[styles.actionLabel, { color: colors.accentDark }]}>Call</Text>
            </Pressable>
          </View>
        </View>

        <View style={styles.tripSection}>
          <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>Trip Details</Text>
          <View style={[styles.tripRow, { borderBottomColor: colors.border }]}>
            <View style={[styles.dot, { backgroundColor: colors.accentDark }]} />
            <View style={styles.tripBody}>
              <Text style={[styles.stopTitle, { color: colors.textPrimary }]}>Pickup</Text>
              <Text style={[styles.stopAddress, { color: colors.textSecondary }]} numberOfLines={2}>
                {ride.pickupAddress}
              </Text>
            </View>
            {onPressEditPickup ? (
              <Pressable onPress={onPressEditPickup} hitSlop={8} accessibilityLabel="Edit pickup">
                <Ionicons name="pencil" size={17} color={colors.textSecondary} />
              </Pressable>
            ) : null}
          </View>

          <View style={styles.tripRow}>
            <View style={[styles.dot, { backgroundColor: colors.error }]} />
            <View style={styles.tripBody}>
              <Text style={[styles.stopTitle, { color: colors.textPrimary }]}>Drop</Text>
              <Text style={[styles.stopAddress, { color: colors.textSecondary }]} numberOfLines={2}>
                {ride.dropAddress}
              </Text>
            </View>
            {onPressEditDrop ? (
              <Pressable onPress={onPressEditDrop} hitSlop={8} accessibilityLabel="Edit drop">
                <Ionicons name="pencil" size={17} color={colors.textSecondary} />
              </Pressable>
            ) : null}
          </View>
        </View>

        <View style={styles.paymentSection}>
          <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>Payment</Text>
          <View style={[styles.paymentCard, { backgroundColor: colors.surfaceSunken }]}>
            <View style={[styles.fareRow, { borderBottomColor: colors.border }]}>
              <Text style={[styles.fareLabel, { color: colors.textPrimary }]}>Ride Fare</Text>
              <Text style={[styles.fareValue, { color: colors.textPrimary }]}>{ride.fareLabel}</Text>
            </View>
            <View style={styles.methodRow}>
              <View style={styles.methodLeft}>
                <View style={[styles.cashCircle, { backgroundColor: colors.success }]}>
                  <Text style={styles.rupee}>₹</Text>
                </View>
                <Text style={[styles.methodText, { color: colors.textPrimary }]}>
                  {ride.paymentLabel}
                </Text>
              </View>
              <Pressable onPress={onPressChangePayment} hitSlop={8}>
                <Text style={[styles.changeText, { color: colors.accentDark }]}>Change</Text>
              </Pressable>
            </View>
          </View>
        </View>

        <View style={[styles.miniMap, { borderColor: colors.border }]}>
          <MapCanvas
            showRoute
            showVehicleOnRoute
            pickup={ride.pickupPin}
            drop={ride.dropPin}
          />
        </View>

        <CustomButton label="Cancel Ride" variant="danger" onPress={onPressCancelRide} />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  sheet: {
    flex: 1,
    borderTopLeftRadius: radii.sheet,
    borderTopRightRadius: radii.sheet,
    overflow: 'hidden',
  },
  etaBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.md,
  },
  etaBannerText: {
    color: '#FFFFFF',
    ...typography.bodyMedium,
    fontWeight: '500',
  },
  etaPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  clockCircle: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  etaValue: {
    color: '#FFFFFF',
    ...typography.bodyMedium,
    fontWeight: '700',
  },
  scroll: {
    padding: spacing.xl,
    gap: spacing.lg,
    paddingBottom: spacing.xxl,
  },
  codeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  codeLabel: {
    ...typography.cardTitle,
    fontWeight: '700',
  },
  codeBox: {
    flexDirection: 'row',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radii.sm,
  },
  codeDigit: {
    fontSize: 18,
    fontWeight: '700',
    minWidth: 14,
    textAlign: 'center',
  },
  driverCard: {
    borderRadius: radii.card,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  driverTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
  },
  driverInfo: {
    flex: 1,
    gap: 4,
  },
  driverNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  driverName: {
    ...typography.heading,
    flex: 1,
  },
  ratingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  ratingText: {
    ...typography.bodyMedium,
  },
  vehicleMeta: {
    ...typography.meta,
  },
  driverActions: {
    flexDirection: 'row',
    alignItems: 'center',
    borderTopWidth: StyleSheet.hairlineWidth,
    minHeight: 44,
  },
  actionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.sm,
  },
  actionDivider: {
    width: StyleSheet.hairlineWidth,
    height: 22,
  },
  actionLabel: {
    ...typography.bodyMedium,
    fontSize: 14,
  },
  tripSection: {
    gap: spacing.sm,
  },
  sectionTitle: {
    ...typography.sectionHeading,
  },
  tripRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  dot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  tripBody: {
    flex: 1,
    gap: 2,
  },
  stopTitle: {
    ...typography.cardTitle,
    fontSize: 14,
  },
  stopAddress: {
    ...typography.caption,
  },
  paymentSection: {
    gap: spacing.sm,
  },
  paymentCard: {
    borderRadius: radii.control,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    gap: spacing.md,
  },
  fareRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  fareLabel: {
    ...typography.body,
  },
  fareValue: {
    ...typography.priceValue,
    fontSize: 16,
  },
  methodRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  methodLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  cashCircle: {
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rupee: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '700',
  },
  methodText: {
    ...typography.body,
  },
  changeText: {
    ...typography.bodyMedium,
    fontSize: 14,
  },
  miniMap: {
    height: 112,
    borderRadius: radii.card,
    overflow: 'hidden',
    borderWidth: 1,
  },
});
