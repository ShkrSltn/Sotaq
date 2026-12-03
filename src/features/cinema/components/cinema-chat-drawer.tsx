import { type ComponentRef, useEffect, useRef, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { AppIcon } from '@/components/app-icon';
import { QUICK_CINEMA_REACTIONS } from '@/features/cinema/components/floating-reactions';
import type { CinemaChatMessage } from '@/features/cinema/types';
import { t, useLocale } from '@/i18n';
import { withAlpha } from '@/theme/colors';

type Props = {
  visible: boolean;
  selfConnId: string | null;
  messages: CinemaChatMessage[];
  accentColor: string;
  onSendChat: (text: string) => void;
  onSendReaction: (emoji: string) => void;
  onClose: () => void;
};

function formatMessageTime(ms: number): string {
  const d = new Date(ms);
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}

export function CinemaChatDrawer({
  visible,
  selfConnId,
  messages,
  accentColor,
  onSendChat,
  onSendReaction,
  onClose,
}: Props) {
  useLocale();

  const [draft, setDraft] = useState('');
  const scrollRef = useRef<ComponentRef<typeof ScrollView> | null>(null);

  useEffect(() => {
    if (visible) {
      setTimeout(() => {
        scrollRef.current?.scrollToEnd({ animated: true });
      }, 60);
    }
  }, [messages.length, visible]);

  if (!visible) return null;

  function handleSubmit() {
    const clean = draft.trim();
    if (!clean) return;
    onSendChat(clean);
    setDraft('');
  }

  return (
    <View style={styles.drawer}>
      <View style={styles.header}>
        <View style={styles.headerTitleRow}>
          <AppIcon name="chat" size={16} color={accentColor} />
          <Text style={styles.headerTitle}>{t('Чат зала')}</Text>
        </View>
        <Pressable onPress={onClose} style={styles.closeBtn} hitSlop={8}>
          <AppIcon name="close" size={16} color="#9CA3AF" />
        </Pressable>
      </View>

      <ScrollView
        ref={scrollRef}
        style={styles.messagesList}
        contentContainerStyle={styles.messagesContent}
        showsVerticalScrollIndicator={false}>
        {messages.length === 0 ? (
          <View style={styles.emptyWrap}>
            <Text style={styles.emptyText}>
              {t('Напишите что-нибудь или отправьте тихую реакцию во время фильма')}
            </Text>
          </View>
        ) : (
          messages.map((msg) => {
            const isMine = msg.senderConnId === selfConnId;
            return (
              <View
                key={msg.id}
                style={[
                  styles.msgRow,
                  isMine ? styles.msgRowMine : styles.msgRowOther,
                ]}>
                <View style={styles.msgMeta}>
                  <Text style={styles.msgSender}>
                    {isMine ? t('Вы') : msg.senderName}
                  </Text>
                  <Text style={styles.msgTime}>{formatMessageTime(msg.createdAtMs)}</Text>
                </View>
                <View
                  style={[
                    styles.msgBubble,
                    isMine
                      ? { backgroundColor: withAlpha(accentColor, 0.22), borderColor: withAlpha(accentColor, 0.4) }
                      : styles.msgBubbleOther,
                  ]}>
                  <Text style={styles.msgText}>{msg.text}</Text>
                </View>
              </View>
            );
          })
        )}
      </ScrollView>

      <View style={styles.reactionStrip}>
        {QUICK_CINEMA_REACTIONS.map((emoji) => (
          <Pressable
            key={emoji}
            onPress={() => onSendReaction(emoji)}
            style={({ pressed }) => [
              styles.reactionBtn,
              pressed ? styles.reactionBtnPressed : null,
            ]}>
            <Text style={styles.reactionEmoji}>{emoji}</Text>
          </Pressable>
        ))}
      </View>

      <View style={styles.inputRow}>
        <TextInput
          value={draft}
          onChangeText={setDraft}
          placeholder={t('Сообщение...')}
          placeholderTextColor="#6B7280"
          style={styles.input}
          onSubmitEditing={handleSubmit}
          returnKeyType="send"
        />
        <Pressable
          onPress={handleSubmit}
          disabled={!draft.trim()}
          style={[
            styles.sendBtn,
            {
              backgroundColor: draft.trim() ? accentColor : 'rgba(255,255,255,0.08)',
            },
          ]}>
          <AppIcon
            name="send"
            size={15}
            color={draft.trim() ? '#FFFFFF' : '#6B7280'}
          />
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  drawer: {
    width: 320,
    flexGrow: 0,
    flexShrink: 0,
    backgroundColor: '#121318',
    borderLeftWidth: 1,
    borderLeftColor: 'rgba(255,255,255,0.08)',
    display: 'flex',
    flexDirection: 'column',
  },
  header: {
    height: 52,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.07)',
  },
  headerTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  headerTitle: {
    color: '#F3F4F6',
    fontSize: 14,
    fontWeight: '600',
  },
  closeBtn: {
    width: 28,
    height: 28,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.05)',
  },
  messagesList: {
    flex: 1,
  },
  messagesContent: {
    padding: 14,
    gap: 10,
  },
  emptyWrap: {
    paddingVertical: 36,
    paddingHorizontal: 12,
    alignItems: 'center',
  },
  emptyText: {
    color: '#6B7280',
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 19,
  },
  msgRow: {
    maxWidth: '88%',
    gap: 3,
  },
  msgRowMine: {
    alignSelf: 'flex-end',
    alignItems: 'flex-end',
  },
  msgRowOther: {
    alignSelf: 'flex-start',
    alignItems: 'flex-start',
  },
  msgMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 2,
  },
  msgSender: {
    color: '#9CA3AF',
    fontSize: 11,
    fontWeight: '600',
  },
  msgTime: {
    color: '#6B7280',
    fontSize: 10,
  },
  msgBubble: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
    borderWidth: 1,
  },
  msgBubbleOther: {
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderColor: 'rgba(255,255,255,0.09)',
  },
  msgText: {
    color: '#F3F4F6',
    fontSize: 13.5,
    lineHeight: 19,
  },
  reactionStrip: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.06)',
  },
  reactionBtn: {
    width: 38,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.04)',
  },
  reactionBtnPressed: {
    transform: [{ scale: 0.9 }],
    backgroundColor: 'rgba(255,255,255,0.12)',
  },
  reactionEmoji: {
    fontSize: 18,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.07)',
  },
  input: {
    flex: 1,
    height: 38,
    borderRadius: 10,
    paddingHorizontal: 12,
    backgroundColor: 'rgba(255,255,255,0.06)',
    color: '#F9FAFB',
    fontSize: 13.5,
  },
  sendBtn: {
    width: 38,
    height: 38,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
