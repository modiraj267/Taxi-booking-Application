import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { BottomSheet } from '../BottomSheet';
import { CustomButton } from '../CustomButton';
import { ErrorState } from '../ErrorState';
import { radii, spacing, typography } from '../../theme';
import { useAppTheme } from '../../theme/ThemeContext';

const CANCEL_REASONS = [
  'Driver is late',
  'Change my mind',
  'Select wrong drop location',
  'Select wrong pickup location',
  'Booked by mistake',
] as const;

export function CancelRideSheet({
  visible,
  onClose,
  onConfirmCancel,
  submitting = false,
  error,
}: {
  visible: boolean;
  onClose: () => void;
  onConfirmCancel: (reason: string) => void;
  submitting?: boolean;
  error?: string | null;
}) {
  const { colors } = useAppTheme();
  const [selectedReason, setSelectedReason] = useState<string | null>(null);

  return (
    <BottomSheet visible={visible} onClose={onClose}>
      <View style={styles.wrap}>
        <Text style={[styles.title, { color: colors.textPrimary }]}>Cancel Ride?</Text>
        <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
          Please mention your reason for ride cancellation
        </Text>

        {error ? <ErrorState message={error} /> : null}

        <View style={styles.list}>
          {CANCEL_REASONS.map((reason) => {
            const active = selectedReason === reason;
            return (
              <Pressable
                key={reason}
                onPress={() => setSelectedReason(reason)}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: active }}
                style={styles.reasonRow}
              >
                <View
                  style={[
                    styles.checkbox,
                    {
                      borderColor: active ? colors.accentDark : colors.borderStrong,
                      backgroundColor: active ? colors.accentDark : 'transparent',
                    },
                  ]}
                >
                  {active ? <Ionicons name="checkmark" size={14} color="#FFFFFF" /> : null}
                </View>
                <Text style={[styles.reasonText, { color: colors.textPrimary }]}>{reason}</Text>
              </Pressable>
            );
          })}
        </View>

        <View style={styles.actions}>
          <Pressable
            onPress={onClose}
            disabled={submitting}
            style={styles.dismissBtn}
          >
            <Text style={[styles.dismissText, { color: colors.textPrimary }]}>Cancel Ride</Text>
          </Pressable>
          <View style={styles.okWrap}>
            <CustomButton
              label="ok"
              disabled={!selectedReason}
              loading={submitting}
              onPress={() => {
                if (selectedReason && !submitting) {
                  onConfirmCancel(selectedReason);
                }
              }}
            />
          </View>
        </View>
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  wrap: {
    gap: spacing.md,
  },
  title: {
    ...typography.screenTitle,
    textAlign: 'center',
  },
  subtitle: {
    ...typography.meta,
    textAlign: 'center',
  },
  list: {
    gap: spacing.md,
    marginVertical: spacing.sm,
  },
  reasonRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: 32,
  },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  reasonText: {
    ...typography.body,
    flex: 1,
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    marginTop: spacing.sm,
  },
  dismissBtn: {
    flex: 1,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.pill,
  },
  dismissText: {
    ...typography.buttonLabel,
    fontWeight: '700',
  },
  okWrap: {
    flex: 1,
  },
});
