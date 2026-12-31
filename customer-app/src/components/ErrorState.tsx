import { StyleSheet, Text, View } from 'react-native';
import { radii, spacing, typography } from '../theme';
import { useAppTheme } from '../theme/ThemeContext';

export function ErrorState({ message }: { message: string }) {
  const { colors } = useAppTheme();

  return (
    <View
      style={[
        styles.box,
        {
          backgroundColor: colors.errorBg,
          borderColor: 'rgba(206, 66, 67, 0.28)',
        },
      ]}
      accessibilityRole="alert"
    >
      <Text style={[styles.text, { color: colors.error }]}>{message}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    borderRadius: radii.sm,
    padding: spacing.md,
    borderWidth: 1,
  },
  text: { ...typography.meta },
});
