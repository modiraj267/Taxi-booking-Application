import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { radii, spacing } from '../../theme';
import { useAppTheme } from '../../theme/ThemeContext';

export function RideHeader({ onPressScanQr }: { onPressScanQr: () => void }) {
  const { colors } = useAppTheme();

  return (
    <View style={[styles.header, { backgroundColor: colors.surface, borderBottomColor: colors.border }]}>
      <Text style={[styles.brand, { color: colors.accent }]} accessibilityRole="header">
        Ride
      </Text>
      <Pressable
        onPress={onPressScanQr}
        hitSlop={8}
        accessibilityRole="button"
        accessibilityLabel="Scan Driver QR (coming soon)"
        style={({ pressed }) => [
          styles.qrPill,
          { backgroundColor: colors.surfaceSunken },
          pressed && { opacity: 0.8 },
        ]}
      >
        <Text style={[styles.qrLabel, { color: colors.textSecondary }]}>Scan Driver QR</Text>
        <Ionicons name="qr-code-outline" size={18} color={colors.textPrimary} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  brand: {
    fontSize: 22,
    fontWeight: '700',
    letterSpacing: -0.3,
  },
  qrPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radii.pill,
    minHeight: 36,
  },
  qrLabel: {
    fontSize: 12,
    fontWeight: '500',
  },
});
