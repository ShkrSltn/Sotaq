import { router, type Href } from 'expo-router';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { AppIcon } from '@/components/app-icon';
import { ConfirmDialog } from '@/components/confirm-dialog';
import { FadeIn as ContentFade } from '@/components/screen-loader';
import { useToast } from '@/components/toast-context';
import {
  buildCinemaInviteUrl,
  createCinemaRoom,
  deleteCinemaRoom,
  listMyCinemaRooms,
  readActiveCinemaBanner,
  saveActiveCinemaBanner,
} from '@/features/cinema/cinema-api';
import type { CinemaRoomSummary } from '@/features/cinema/types';
import { t, useLocale } from '@/i18n';
import { useThemeColors, useViewport, withAlpha } from '@/theme/colors';

function parseJoinInput(raw: string): { code: string; key: string } | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  // Handle pasted full invite URL: https://.../watch/ABC123?k=xyz
  try {
    if (trimmed.includes('/watch/')) {
      const url = new URL(trimmed.startsWith('http') ? trimmed : `https://sotaq.local/${trimmed.replace(/^\/+/, '')}`);
      const parts = url.pathname.split('/').filter(Boolean);
      const watchIdx = parts.findIndex((p) => p.toLowerCase() === 'watch');
      const codePart = watchIdx >= 0 ? parts[watchIdx + 1] : parts[parts.length - 1];
      if (codePart) {
        return {
          code: codePart.toUpperCase(),
          key: url.searchParams.get('k') ?? url.searchParams.get('key') ?? '',
        };
      }
    }
  } catch {
    // Fallback to raw code
  }

  const cleanCode = trimmed.replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
  if (cleanCode.length >= 4 && cleanCode.length <= 12) {
    return { code: cleanCode, key: '' };
  }
  return null;
}

export function CinemaLobby() {
  useLocale();

  const colors = useThemeColors();
  const accent = colors.modules.cinema;
  const { isDesktop } = useViewport();
  const { show: showToastObj } = useToast();

  function showToast(title: string) {
    showToastObj({ title, tone: 'info' });
  }

  const [rooms, setRooms] = useState<CinemaRoomSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [joinInput, setJoinInput] = useState('');
  const [pendingDeleteRoom, setPendingDeleteRoom] = useState<CinemaRoomSummary | null>(null);

  useEffect(() => {
    let cancelled = false;
    listMyCinemaRooms()
      .then((list) => {
        if (!cancelled) {
          setRooms(list);
          const active = readActiveCinemaBanner();
          if (active) {
            const match = list.find((r) => r.code === active.code);
            if (!match || match.onlineCount === 0) {
              saveActiveCinemaBanner(null);
            }
          }
        }
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  function openRoomAsHost(code: string, inviteKey: string, title?: string) {
    if (title) {
      saveActiveCinemaBanner({ code, inviteKey, title });
    }
    router.push(`/watch/${encodeURIComponent(code.toUpperCase())}` as Href);
  }

  function openRoomByInvite(code: string, inviteKey: string) {
    const qs = inviteKey ? `?k=${encodeURIComponent(inviteKey)}` : '';
    router.push(`/watch/${encodeURIComponent(code.toUpperCase())}${qs}` as Href);
  }

  async function handleCreateRoom() {
    if (creating) return;
    setCreating(true);
    try {
      const created = await createCinemaRoom({
        title: newTitle.trim() || t('Вечер кино вдвоём'),
        allowGuestControl: true,
      });
      setNewTitle('');
      openRoomAsHost(created.code, created.inviteKey, created.title);
    } catch (err) {
      showToast(err instanceof Error ? err.message : t('Не удалось создать кинозал'));
    } finally {
      setCreating(false);
    }
  }

  function handleJoinByInput() {
    const parsed = parseJoinInput(joinInput);
    if (!parsed) {
      showToast(t('Вставьте ссылку-приглашение или 6-значный код комнаты'));
      return;
    }
    setJoinInput('');
    openRoomByInvite(parsed.code, parsed.key);
  }

  async function handleCopyRoomLink(room: CinemaRoomSummary) {
    const url = buildCinemaInviteUrl(room.code, room.inviteKey);
    if (Platform.OS === 'web' && typeof navigator !== 'undefined' && navigator.clipboard) {
      try {
        await navigator.clipboard.writeText(url);
        showToast(t('Ссылка приглашения скопирована'));
        return;
      } catch {
        // Fallback
      }
    }
    showToast(url);
  }

  async function confirmDeleteRoom() {
    if (!pendingDeleteRoom) return;
    const target = pendingDeleteRoom;
    setPendingDeleteRoom(null);
    try {
      await deleteCinemaRoom(target.code);
      setRooms((prev) => prev.filter((r) => r.id !== target.id));
      const active = readActiveCinemaBanner();
      if (active?.code.toUpperCase() === target.code.toUpperCase()) {
        saveActiveCinemaBanner(null);
      }
      showToast(t('Кинозал удалён'));
    } catch (err) {
      showToast(err instanceof Error ? err.message : t('Не удалось удалить зал'));
    }
  }

  return (
    <ContentFade>
      <View style={[styles.screen, { backgroundColor: colors.background }]}>
        <ScrollView
          contentContainerStyle={[
            styles.scrollContent,
            isDesktop ? styles.scrollDesktop : styles.scrollMobile,
          ]}
          showsVerticalScrollIndicator={false}>
          {/* Header */}
          <View style={styles.headerBlock}>
            <View style={[styles.iconHero, { backgroundColor: withAlpha(accent, 0.14) }]}>
              <AppIcon name="cinema" size={26} color={accent} />
            </View>
            <View style={styles.headerTexts}>
              <Text style={[styles.pageTitle, { color: colors.text }]}>{t('Кинозал')}</Text>
              <Text style={[styles.pageSubtitle, { color: colors.muted }]}>
                {t(
                  'Смотрите фильмы и сериалы вместе на расстоянии: демонстрация вкладки со звуком, прямые ссылки, YouTube, локальные файлы и видеозвонок поверх экрана.',
                )}
              </Text>
            </View>
          </View>

          {/* Action Cards Row: Create Room & Join by Code/Link */}
          <View style={styles.cardsGrid}>
            {/* Create Room Card */}
            <View
              style={[
                styles.actionCard,
                {
                  backgroundColor: colors.surface,
                  borderColor: withAlpha(accent, 0.35),
                },
              ]}>
              <View style={styles.cardHeadRow}>
                <AppIcon name="sparkles" size={18} color={accent} />
                <Text style={[styles.cardTitle, { color: colors.text }]}>
                  {t('Новый сеанс для двоих')}
                </Text>
              </View>
              <Text style={[styles.cardDesc, { color: colors.muted }]}>
                {t(
                  'Создайте комнату и отправьте гостевую ссылку партнёру — вход в 1 клик без создания аккаунта.',
                )}
              </Text>

              <TextInput
                value={newTitle}
                onChangeText={setNewTitle}
                placeholder={t('Название вечера (например, Смотрим Интерстеллар)')}
                placeholderTextColor={colors.muted}
                style={[
                  styles.input,
                  {
                    backgroundColor: colors.surfaceSubtle,
                    borderColor: colors.line,
                    color: colors.text,
                  },
                ]}
                onSubmitEditing={() => {
                  void handleCreateRoom();
                }}
              />

              <Pressable
                onPress={() => {
                  void handleCreateRoom();
                }}
                disabled={creating}
                style={[styles.createBtn, { backgroundColor: accent }]}>
                <AppIcon name="play" size={16} color="#FFFFFF" />
                <Text style={styles.createBtnText}>
                  {creating ? t('Создаём зал...') : t('Создать и войти в Кинозал')}
                </Text>
              </Pressable>
            </View>

            {/* Join Room by Link or Code */}
            <View
              style={[
                styles.actionCard,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.line,
                },
              ]}>
              <View style={styles.cardHeadRow}>
                <AppIcon name="link" size={18} color={colors.info} />
                <Text style={[styles.cardTitle, { color: colors.text }]}>
                  {t('Войти по коду или ссылке')}
                </Text>
              </View>
              <Text style={[styles.cardDesc, { color: colors.muted }]}>
                {t('Если комнату создал партнёр — вставьте ссылку приглашения или код зала.')}
              </Text>

              <TextInput
                value={joinInput}
                onChangeText={setJoinInput}
                placeholder={t('Ссылка /watch/... или код K9M4X2')}
                placeholderTextColor={colors.muted}
                autoCapitalize="characters"
                autoCorrect={false}
                style={[
                  styles.input,
                  {
                    backgroundColor: colors.surfaceSubtle,
                    borderColor: colors.line,
                    color: colors.text,
                  },
                ]}
                onSubmitEditing={handleJoinByInput}
              />

              <Pressable
                onPress={handleJoinByInput}
                style={[
                  styles.secondaryBtn,
                  {
                    backgroundColor: colors.surfaceSubtle,
                    borderColor: colors.line,
                  },
                ]}>
                <AppIcon name="arrowRight" size={16} color={colors.text} />
                <Text style={[styles.secondaryBtnText, { color: colors.text }]}>
                  {t('Подключиться к залу')}
                </Text>
              </Pressable>
            </View>
          </View>

          {/* Feature Capabilities Strip */}
          <View
            style={[
              styles.modesBanner,
              { backgroundColor: colors.surface, borderColor: colors.line },
            ]}>
            <View style={styles.modeChip}>
              <AppIcon name="screenShare" size={15} color={accent} />
              <Text style={[styles.modeChipText, { color: colors.text }]}>
                {t('Вкладка со звуком 1080p')}
              </Text>
            </View>
            <View style={styles.modeChip}>
              <AppIcon name="globe" size={15} color="#3B82F6" />
              <Text style={[styles.modeChipText, { color: colors.text }]}>
                {t('YouTube · MP4 · HLS')}
              </Text>
            </View>
            <View style={styles.modeChip}>
              <AppIcon name="upload" size={15} color="#10B981" />
              <Text style={[styles.modeChipText, { color: colors.text }]}>
                {t('Стрим файла с ПК + .SRT')}
              </Text>
            </View>
            <View style={styles.modeChip}>
              <AppIcon name="video" size={15} color="#F59E0B" />
              <Text style={[styles.modeChipText, { color: colors.text }]}>
                {t('Голос + PiP камеры')}
              </Text>
            </View>
          </View>

          {/* My Active Rooms */}
          <View style={styles.roomsSection}>
            <Text style={[styles.sectionEyebrow, { color: colors.muted }]}>
              {t('МОИ ЗАЛЫ')}
            </Text>

            {loading ? (
              <View style={styles.loaderWrap}>
                <ActivityIndicator color={accent} />
              </View>
            ) : rooms.length === 0 ? (
              <View
                style={[
                  styles.emptyRoomsCard,
                  { backgroundColor: colors.surface, borderColor: colors.line },
                ]}>
                <Text style={[styles.emptyRoomsText, { color: colors.muted }]}>
                  {t('Активных комнат пока нет. Создайте первый зал выше!')}
                </Text>
              </View>
            ) : (
              <View style={styles.roomsList}>
                {rooms.map((room) => (
                  <View
                    key={room.id}
                    style={[
                      styles.roomRow,
                      { backgroundColor: colors.surface, borderColor: colors.line },
                    ]}>
                    <Pressable
                      onPress={() => openRoomAsHost(room.code, room.inviteKey, room.title)}
                      style={styles.roomRowMain}>
                      <View
                        style={[
                          styles.roomBadge,
                          {
                            backgroundColor:
                              room.onlineCount > 0
                                ? withAlpha('#10B981', 0.16)
                                : colors.surfaceSubtle,
                          },
                        ]}>
                        <AppIcon
                          name="cinema"
                          size={18}
                          color={room.onlineCount > 0 ? '#10B981' : accent}
                        />
                      </View>

                      <View style={styles.roomTexts}>
                        <View style={styles.roomTitleLine}>
                          <Text
                            style={[styles.roomTitle, { color: colors.text }]}
                            numberOfLines={1}>
                            {room.title}
                          </Text>
                          {room.onlineCount > 0 ? (
                            <View style={styles.liveCountPill}>
                              <View style={styles.liveGreenDot} />
                              <Text style={styles.liveCountText}>
                                {t('Онлайн: {n}', { n: room.onlineCount })}
                              </Text>
                            </View>
                          ) : null}
                        </View>
                        <Text style={[styles.roomMeta, { color: colors.muted }]}>
                          {t('Код')}: {room.code}
                          {room.allowGuestControl
                            ? ` · ${t('Совместный пульт')}`
                            : ` · ${t('Пульт у хоста')}`}
                        </Text>
                      </View>
                    </Pressable>

                    <View style={styles.roomActions}>
                      <Pressable
                        onPress={() => {
                          void handleCopyRoomLink(room);
                        }}
                        style={[
                          styles.iconBtn,
                          { backgroundColor: colors.surfaceSubtle, borderColor: colors.line },
                        ]}>
                        <AppIcon name="link" size={15} color={colors.text} />
                      </Pressable>

                      <Pressable
                        onPress={() => openRoomAsHost(room.code, room.inviteKey, room.title)}
                        style={[styles.enterRoomBtn, { backgroundColor: accent }]}>
                        <Text style={styles.enterRoomBtnText}>{t('Войти')}</Text>
                      </Pressable>

                      <Pressable
                        onPress={() => setPendingDeleteRoom(room)}
                        style={[
                          styles.iconBtn,
                          { backgroundColor: colors.surfaceSubtle, borderColor: colors.line },
                        ]}>
                        <AppIcon name="trash" size={15} color={colors.danger} />
                      </Pressable>
                    </View>
                  </View>
                ))}
              </View>
            )}
          </View>
        </ScrollView>

        <ConfirmDialog
          visible={Boolean(pendingDeleteRoom)}
          title={t('Закрыть и удалить кинозал?')}
          message={
            pendingDeleteRoom
              ? t('Комната «{title}» и её гостевая ссылка перестанут работать.', {
                  title: pendingDeleteRoom.title,
                })
              : undefined
          }
          confirmLabel={t('Да, удалить')}
          cancelLabel={t('Нет')}
          destructive
          onConfirm={confirmDeleteRoom}
          onCancel={() => setPendingDeleteRoom(null)}
        />
      </View>
    </ContentFade>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  scrollContent: {
    maxWidth: 960,
    width: '100%',
    alignSelf: 'center',
    gap: 20,
  },
  scrollDesktop: {
    paddingHorizontal: 32,
    paddingVertical: 28,
  },
  scrollMobile: {
    paddingHorizontal: 16,
    paddingVertical: 18,
  },
  headerBlock: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 14,
  },
  iconHero: {
    width: 52,
    height: 52,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTexts: {
    flex: 1,
    gap: 4,
  },
  pageTitle: {
    fontSize: 24,
    fontWeight: '700',
  },
  pageSubtitle: {
    fontSize: 13.5,
    lineHeight: 20,
  },
  cardsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 16,
  },
  actionCard: {
    flex: 1,
    minWidth: 280,
    borderRadius: 18,
    borderWidth: 1,
    padding: 20,
    gap: 12,
  },
  cardHeadRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '700',
  },
  cardDesc: {
    fontSize: 13,
    lineHeight: 18.5,
  },
  input: {
    height: 42,
    borderRadius: 11,
    borderWidth: 1,
    paddingHorizontal: 13,
    fontSize: 13.5,
    marginTop: 'auto',
  },
  createBtn: {
    height: 42,
    borderRadius: 11,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  createBtnText: {
    color: '#FFFFFF',
    fontSize: 13.5,
    fontWeight: '700',
  },
  secondaryBtn: {
    height: 42,
    borderRadius: 11,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  secondaryBtnText: {
    fontSize: 13.5,
    fontWeight: '600',
  },
  modesBanner: {
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 16,
    paddingVertical: 12,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 16,
    justifyContent: 'space-between',
  },
  modeChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  modeChipText: {
    fontSize: 12.5,
    fontWeight: '600',
  },
  roomsSection: {
    gap: 10,
  },
  sectionEyebrow: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.9,
  },
  loaderWrap: {
    paddingVertical: 28,
    alignItems: 'center',
  },
  emptyRoomsCard: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 24,
    alignItems: 'center',
  },
  emptyRoomsText: {
    fontSize: 13.5,
  },
  roomsList: {
    gap: 10,
  },
  roomRow: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 12,
  },
  roomRowMain: {
    flex: 1,
    minWidth: 200,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  roomBadge: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  roomTexts: {
    flex: 1,
    gap: 2,
  },
  roomTitleLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  roomTitle: {
    fontSize: 14.5,
    fontWeight: '700',
    flexShrink: 1,
  },
  liveCountPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
    backgroundColor: 'rgba(16, 185, 129, 0.14)',
  },
  liveGreenDot: {
    width: 6,
    height: 6,
    borderRadius: 999,
    backgroundColor: '#10B981',
  },
  liveCountText: {
    color: '#10B981',
    fontSize: 11,
    fontWeight: '700',
  },
  roomMeta: {
    fontSize: 12,
  },
  roomActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  iconBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  enterRoomBtn: {
    height: 36,
    paddingHorizontal: 14,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  enterRoomBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
});
