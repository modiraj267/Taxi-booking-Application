import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import {
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AvailabilitySheet } from '../../components/AvailabilitySheet';
import { CustomHeader } from '../../components/CustomHeader';
import { EmptyState } from '../../components/EmptyState';
import { radii, spacing, typography } from '../../theme';
import { useAppTheme } from '../../theme/ThemeContext';

interface ChatMessage {
  id: string;
  sender: 'me' | 'other';
  text: string;
  timestamp: string;
}

export function ChatScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ title?: string }>();
  const { colors } = useAppTheme();
  const listRef = useRef<FlatList<ChatMessage>>(null);

  const [messages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState('');
  const [sheet, setSheet] = useState<{ title: string; message: string } | null>(null);

  const handleSend = () => {
    if (!draft.trim()) return;
    setSheet({
      title: 'Ride Chat API Pending',
      message:
        'Real-time driver messaging requires an active ride & WebSocket/chat backend, which is not enabled in this phase.',
    });
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.flex}>
        <CustomHeader
          title={params.title?.trim() || 'Ride Chat'}
          elevated
          align="left"
          onBack={() => router.back()}
          rightAction={
            <Pressable
              onPress={() =>
                setSheet({
                  title: 'Voice Call Unavailable',
                  message: 'Masked driver calling unlocks once an active ride is assigned.',
                })
              }
              hitSlop={8}
              accessibilityLabel="Call driver"
              style={styles.callBtn}
            >
              <Ionicons name="call" size={20} color={colors.accentDark} />
            </Pressable>
          }
        />

        {messages.length > 0 ? (
          <FlatList
            ref={listRef}
            data={messages}
            keyExtractor={(m) => m.id}
            contentContainerStyle={styles.chatList}
            onContentSizeChange={() => listRef.current?.scrollToEnd({ animated: true })}
            ListHeaderComponent={
              <View style={[styles.dayBadge, { backgroundColor: colors.surfaceSunken }]}>
                <Text style={[styles.dayText, { color: colors.textSecondary }]}>Today</Text>
              </View>
            }
            renderItem={({ item }) => {
              const isMe = item.sender === 'me';
              return (
                <View
                  style={[
                    styles.bubble,
                    {
                      alignSelf: isMe ? 'flex-end' : 'flex-start',
                      backgroundColor: colors.accentSoft,
                    },
                  ]}
                >
                  <Text style={[styles.msgText, { color: colors.textPrimary }]}>{item.text}</Text>
                  <Text style={[styles.msgTime, { color: colors.textMuted }]}>{item.timestamp}</Text>
                </View>
              );
            }}
          />
        ) : (
          <EmptyState
            icon="chatbubbles-outline"
            title="No active ride chat"
            message="Messages with your assigned driver will appear here during an active trip."
            note="Real-time ride chat API is not enabled in this phase."
          />
        )}

        <View style={[styles.inputBar, { backgroundColor: colors.surface, borderTopColor: colors.border }]}>
          <View style={[styles.inputPill, { backgroundColor: colors.surface, borderColor: colors.borderStrong }]}>
            <TextInput
              value={draft}
              onChangeText={setDraft}
              placeholder="Write Your Message..."
              placeholderTextColor={colors.textMuted}
              style={[styles.input, { color: colors.textPrimary }]}
            />
          </View>
          <Pressable
            onPress={handleSend}
            accessibilityRole="button"
            accessibilityLabel="Send message"
            style={[styles.sendBtn, { backgroundColor: colors.accentDark }]}
          >
            <Ionicons name="send" size={18} color="#FFFFFF" />
          </Pressable>
        </View>

        <AvailabilitySheet
          visible={Boolean(sheet)}
          title={sheet?.title ?? ''}
          message={sheet?.message ?? ''}
          onClose={() => setSheet(null)}
        />
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  flex: { flex: 1 },
  callBtn: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chatList: {
    padding: spacing.lg,
    gap: spacing.md,
  },
  dayBadge: {
    alignSelf: 'center',
    paddingHorizontal: spacing.md,
    paddingVertical: 4,
    borderRadius: radii.sm,
    marginBottom: spacing.sm,
  },
  dayText: {
    ...typography.caption,
  },
  bubble: {
    maxWidth: '78%',
    borderRadius: radii.control,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    gap: 4,
  },
  msgText: {
    ...typography.body,
  },
  msgTime: {
    fontSize: 10,
    alignSelf: 'flex-end',
  },
  inputBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  inputPill: {
    flex: 1,
    borderRadius: radii.pill,
    borderWidth: 1,
    paddingHorizontal: spacing.lg,
    minHeight: 46,
    justifyContent: 'center',
  },
  input: {
    ...typography.body,
  },
  sendBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
