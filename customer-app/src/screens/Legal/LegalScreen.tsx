import { useLocalSearchParams, useRouter } from 'expo-router';
import { StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CustomHeader } from '../../components/CustomHeader';
import { LegalContent } from '../../components/LegalContent';
import { useAppTheme } from '../../theme/ThemeContext';

export function LegalScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ type?: string }>();
  const { colors } = useAppTheme();

  const docType: 'terms' | 'privacy' = params.type === 'privacy' ? 'privacy' : 'terms';

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]}>
      <CustomHeader
        title={docType === 'privacy' ? 'Privacy Policy' : 'Terms & Conditions'}
        elevated
        align="left"
        onBack={() => router.back()}
      />
      <LegalContent type={docType} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
});
