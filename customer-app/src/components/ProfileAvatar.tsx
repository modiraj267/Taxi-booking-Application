import { StyleSheet, Text, View } from 'react-native';
import { radii } from '../theme';
import { useAppTheme } from '../theme/ThemeContext';

const AVATAR_TONES = [
  { bg: '#FDE7C2', fg: '#242424' },
  { bg: '#FCE7F3', fg: '#242424' },
  { bg: '#DBEAFE', fg: '#242424' },
  { bg: '#D1FAE5', fg: '#242424' },
];

export function ProfileAvatar({
  name,
  size = 56,
  shape = 'rounded',
  toneIndex,
}: {
  name?: string | null;
  size?: number;
  shape?: 'circle' | 'rounded';
  toneIndex?: number;
}) {
  const { colors } = useAppTheme();

  const initials = (name ?? 'U')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('') || 'U';

  const tone = toneIndex !== undefined ? AVATAR_TONES[toneIndex % AVATAR_TONES.length]! : null;
  const bg = tone ? tone.bg : colors.accentDark;
  const fg = tone ? tone.fg : colors.textInverse;

  return (
    <View
      style={[
        styles.box,
        {
          width: size,
          height: size,
          borderRadius: shape === 'circle' ? size / 2 : radii.control,
          backgroundColor: bg,
        },
      ]}
    >
      <Text style={[styles.text, { color: fg, fontSize: Math.round(size * 0.34) }]}>{initials}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: {
    fontWeight: '700',
  },
});
