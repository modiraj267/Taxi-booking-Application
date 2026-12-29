import { Ionicons } from '@expo/vector-icons';
import { StatusBar } from 'expo-status-bar';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { colors, spacing } from '../../theme';

export function SplashScreen() {
  return (
    <View style={styles.container}>
      <StatusBar style="light" />
      <View style={styles.logoWrap}>
        <Ionicons name="car" size={44} color={colors.accentDark} />
      </View>
      <Text style={styles.title}>Taxi Customer</Text>
      <ActivityIndicator color={colors.textInverse} style={styles.loader} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.accentDark,
    padding: spacing.xxl,
  },
  logoWrap: {
    width: 84,
    height: 84,
    borderRadius: 42,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    marginTop: spacing.md,
    fontSize: 19,
    fontWeight: '600',
    color: colors.textInverse,
  },
  loader: {
    marginTop: spacing.xxl,
  },
});
