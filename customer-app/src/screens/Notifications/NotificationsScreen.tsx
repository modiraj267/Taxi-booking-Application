import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AvailabilitySheet } from '../../components/AvailabilitySheet';
import { CustomHeader } from '../../components/CustomHeader';
import { EmptyState } from '../../components/EmptyState';
import { NotificationCard } from '../../components/NotificationCard';
import { spacing, typography } from '../../theme';
import { useAppTheme } from '../../theme/ThemeContext';

interface NotificationItem {
  id: string;
  category: 'info' | 'promo' | 'cancel';
  title: string;
  body: string;
  timestamp: string;
}

// Empty until backend notifications API launches
const NOTIFICATIONS: NotificationItem[] = [];

export function NotificationsScreen() {
  const router = useRouter();
  const { colors } = useAppTheme();
  const [sheet, setSheet] = useState<{ title: string; message: string } | null>(null);

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]}>
      <CustomHeader
        title="Notification"
        elevated
        align="left"
        onBack={() => router.back()}
        rightAction={
          <Pressable
            onPress={() =>
              setSheet({
                title: 'Notifications',
                message: 'There are no notifications to clear right now.',
              })
            }
            hitSlop={8}
          >
            <Text style={[styles.clearText, { color: colors.accentDark }]}>Clear</Text>
          </Pressable>
        }
      />

      {NOTIFICATIONS.length > 0 ? (
        <ScrollView contentContainerStyle={styles.list}>
          {NOTIFICATIONS.map((item) => (
            <NotificationCard
              key={item.id}
              category={item.category}
              title={item.title}
              body={item.body}
              timestamp={item.timestamp}
            />
          ))}
        </ScrollView>
      ) : (
        <EmptyState
          icon="notifications-outline"
          title="No notifications yet"
          message="Ride updates, driver alerts, and account messages will appear here once notifications launch."
          note="Notifications API is not enabled in this phase."
        />
      )}

      <AvailabilitySheet
        visible={Boolean(sheet)}
        title={sheet?.title ?? ''}
        message={sheet?.message ?? ''}
        onClose={() => setSheet(null)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  clearText: {
    ...typography.bodyMedium,
    paddingHorizontal: spacing.sm,
  },
  list: {
    padding: spacing.xl,
    gap: spacing.md,
  },
});
