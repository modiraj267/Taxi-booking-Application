import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { radii, shadows, spacing } from '../theme';
import { useAppTheme } from '../theme/ThemeContext';

export type CustomerTabKey = 'home' | 'trips' | 'account';

const TABS: Array<{
  key: CustomerTabKey;
  label: string;
  activeIcon: keyof typeof Ionicons.glyphMap;
  icon: keyof typeof Ionicons.glyphMap;
}> = [
  { key: 'home', label: 'Home', activeIcon: 'home', icon: 'home-outline' },
  { key: 'trips', label: 'Trips', activeIcon: 'time', icon: 'time-outline' },
  { key: 'account', label: 'Account', activeIcon: 'person', icon: 'person-outline' },
];

export function BottomTabBar({
  activeTab,
  onSelectTab,
}: {
  activeTab: CustomerTabKey;
  onSelectTab: (tab: CustomerTabKey) => void;
}) {
  const { colors } = useAppTheme();
  const insets = useSafeAreaInsets();
  const bottomPad = Math.max(insets.bottom, spacing.md);

  return (
    <View style={[styles.bottomNav, { backgroundColor: colors.surface, paddingBottom: bottomPad }]}>
      {TABS.map((tab) => {
        const active = activeTab === tab.key;
        return (
          <Pressable
            key={tab.key}
            onPress={() => onSelectTab(tab.key)}
            hitSlop={8}
            style={styles.navItem}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            accessibilityLabel={tab.label}
          >
            <View
              style={[
                styles.navIndicator,
                active && { backgroundColor: colors.accentDark },
              ]}
            />
            <Ionicons
              name={active ? tab.activeIcon : tab.icon}
              size={22}
              color={active ? colors.accentDark : colors.textSecondary}
            />
            <Text
              style={[
                styles.navText,
                { color: active ? colors.accentDark : colors.textSecondary },
                active && styles.navTextActive,
              ]}
            >
              {tab.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bottomNav: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    borderTopLeftRadius: radii.sheet,
    borderTopRightRadius: radii.sheet,
    ...shadows.navBar,
  },
  navItem: {
    alignItems: 'center',
    gap: 3,
    minWidth: 80,
    paddingBottom: 2,
  },
  navIndicator: {
    width: 28,
    height: 3.5,
    borderRadius: 2,
    backgroundColor: 'transparent',
    marginBottom: spacing.sm,
  },
  navText: {
    fontSize: 11,
    fontWeight: '500',
  },
  navTextActive: {
    fontWeight: '600',
  },
});
