import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { radii, shadows, spacing, typography } from '../../theme';
import { useAppTheme } from '../../theme/ThemeContext';

export function DestinationEntry({
  onPressSearch,
  onPressSchedule,
}: {
  onPressSearch: () => void;
  onPressSchedule: () => void;
}) {
  const { colors } = useAppTheme();

  return (
    <View
      style={[
        styles.bar,
        { backgroundColor: colors.surface, borderColor: colors.border },
        shadows.card,
      ]}
    >
      <Pressable
        onPress={onPressSearch}
        accessibilityRole="button"
        accessibilityLabel="Where You want to go?"
        style={({ pressed }) => [styles.searchArea, pressed && { opacity: 0.75 }]}
      >
        <Ionicons name="search-outline" size={20} color={colors.textSecondary} />
        <Text style={[styles.placeholder, { color: colors.textSecondary }]} numberOfLines={1}>
          Where You want to go?
        </Text>
      </Pressable>
      <Pressable
        onPress={onPressSchedule}
        hitSlop={8}
        accessibilityRole="button"
        accessibilityLabel="Schedule a ride (coming soon)"
        style={({ pressed }) => [
          styles.calendarBtn,
          { backgroundColor: colors.surfaceSunken },
          pressed && { opacity: 0.75 },
        ]}
      >
        <Ionicons name="calendar" size={18} color={colors.textSecondary} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 48,
    borderRadius: radii.control,
    borderWidth: 1,
    paddingLeft: spacing.md,
    paddingRight: 5,
    gap: spacing.sm,
  },
  searchArea: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: 44,
  },
  placeholder: {
    ...typography.body,
    flex: 1,
  },
  calendarBtn: {
    width: 38,
    height: 38,
    borderRadius: radii.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
