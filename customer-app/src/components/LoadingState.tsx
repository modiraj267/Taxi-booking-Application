import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { spacing, typography } from '../theme';
import { useAppTheme } from '../theme/ThemeContext';

export function LoadingState({ message = 'Loading...' }: { message?: string }) {
  const { colors } = useAppTheme();

  return (
    <View style={[styles.wrap, { backgroundColor: colors.background }]}>
      <ActivityIndicator size="large" color={colors.accentDark} />
      <Text style={[styles.text, { color: colors.textSecondary }]}>{message}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.md,
    padding: spacing.xxl,
  },
  text: {
    ...typography.meta,
    textAlign: 'center',
  },
});
