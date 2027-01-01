import { Ionicons } from '@expo/vector-icons';
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { colors } from '../theme';

type HeroBadgeIcon = React.ComponentProps<typeof Ionicons>['name'];

export function HeroBadge({
  icon,
  accentIcon,
}: {
  icon: HeroBadgeIcon;
  accentIcon?: HeroBadgeIcon;
}) {
  const reducedMotion = useReducedMotion();
  const scale = useSharedValue(reducedMotion ? 1 : 0.84);
  const pulse = useSharedValue(1);

  useEffect(() => {
    if (reducedMotion) return;
    scale.value = withSpring(1, { damping: 14, stiffness: 160 });
    pulse.value = withRepeat(
      withSequence(
        withTiming(1.06, { duration: 1800, easing: Easing.inOut(Easing.ease) }),
        withTiming(1, { duration: 1800, easing: Easing.inOut(Easing.ease) }),
      ),
      -1,
      false,
    );
  }, [pulse, reducedMotion, scale]);

  const outerStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  const ringStyle = useAnimatedStyle(() => ({ transform: [{ scale: pulse.value }] }));

  return (
    <Animated.View style={[styles.badge, outerStyle]}>
      <Animated.View style={[styles.dashedRing, ringStyle]} />
      <View style={styles.innerCircle}>
        <Ionicons name={icon} size={30} color={colors.textPrimary} />
        {accentIcon ? (
          <View style={styles.miniAccent}>
            <Ionicons name={accentIcon} size={12} color={colors.textInverse} />
          </View>
        ) : null}
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  badge: {
    width: 98,
    height: 98,
    borderRadius: 49,
    backgroundColor: colors.accentDark,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  dashedRing: {
    position: 'absolute',
    width: 78,
    height: 78,
    borderRadius: 39,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.5)',
    borderStyle: 'dashed',
  },
  innerCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  miniAccent: {
    position: 'absolute',
    right: -2,
    bottom: -2,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: colors.accent,
    borderWidth: 2,
    borderColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
