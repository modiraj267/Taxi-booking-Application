import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, Text, View } from 'react-native';
import { radii, shadows } from '../../theme';
import { useAppTheme } from '../../theme/ThemeContext';

export function CenterPinOverlay({
  variant = 'pickup',
  lifting = false,
  label,
}: {
  variant?: 'pickup' | 'drop';
  lifting?: boolean;
  label?: string;
}) {
  const { colors } = useAppTheme();
  const pinColor = variant === 'drop' ? colors.error : colors.accentDark;

  return (
    <View style={styles.overlay} pointerEvents="none">
      <View style={[styles.pinContainer, lifting && styles.pinLifted]}>
        {label ? (
          <View style={[styles.callout, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Text style={[styles.calloutText, { color: colors.textPrimary }]} numberOfLines={1}>
              {label}
            </Text>
          </View>
        ) : null}
        <View style={[styles.head, { backgroundColor: pinColor, borderColor: '#FFFFFF' }]}>
          <Ionicons name={variant === 'drop' ? 'location' : 'radio-button-on'} size={16} color="#FFFFFF" />
        </View>
        <View style={[styles.stem, { backgroundColor: pinColor }]} />
      </View>
      <View style={[styles.shadowDot, lifting && styles.shadowDotLifted]} />
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pinContainer: {
    alignItems: 'center',
    transform: [{ translateY: -22 }],
  },
  pinLifted: {
    transform: [{ translateY: -34 }],
  },
  callout: {
    maxWidth: 180,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radii.pill,
    borderWidth: StyleSheet.hairlineWidth,
    marginBottom: 6,
    ...shadows.card,
  },
  calloutText: {
    fontSize: 11,
    fontWeight: '600',
  },
  head: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 2.5,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadows.card,
  },
  stem: {
    width: 3,
    height: 12,
    borderBottomLeftRadius: 2,
    borderBottomRightRadius: 2,
  },
  shadowDot: {
    width: 8,
    height: 4,
    borderRadius: 4,
    backgroundColor: 'rgba(0,0,0,0.28)',
    transform: [{ translateY: -22 }],
  },
  shadowDotLifted: {
    width: 12,
    opacity: 0.4,
  },
});
