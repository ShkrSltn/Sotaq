import { router, type Href } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { AppIcon } from '@/components/app-icon';
import { ConfirmDialog } from '@/components/confirm-dialog';
import { useToast } from '@/components/toast-context';
import { useAuth } from '@/features/auth/auth-context';
import {
  buildCinemaInviteUrl,
  joinCinemaRoom,
  readStoredGuestProfile,
  saveActiveCinemaBanner,
  saveStoredGuestProfile,
  updateCinemaRoom,
} from '@/features/cinema/cinema-api';
import { CinemaChatDrawer } from '@/features/cinema/components/cinema-chat-drawer';
import { CinemaStage } from '@/features/cinema/components/cinema-stage';
import { CouplePipOverlay } from '@/features/cinema/components/couple-pip-overlay';
import {
  FloatingReactions,
  QUICK_CINEMA_REACTIONS,
} from '@/features/cinema/components/floating-reactions';
import { SourcePickerModal } from '@/features/cinema/components/source-picker-modal';
import { useCinemaRoom } from '@/features/cinema/hooks/use-cinema-room';
import { useCinemaWebRtc } from '@/features/cinema/hooks/use-cinema-webrtc';
import type { CinemaJoinResult } from '@/features/cinema/types';
import { t, useLocale } from '@/i18n';
import { useViewport, withAlpha } from '@/theme/colors';

type Props = {
  code: string;
  inviteKey?: string;
};

// The room is always dark, so it uses one mid pine that carries white labels in both themes.
const CINEMA_ACCENT = '#3F7F65';

export function CinemaRoomScreen({ code, inviteKey = '' }: Props) {
  useLocale();

  const accentColor = CINEMA_ACCENT;
  const { isDesktop } = useViewport();
  const { status: authStatus, user } = useAuth();
  const { show: showToastObj } = useToast();

  const showToast = useCallback(
    (title: string) => {
      showToastObj({ title, tone: 'info' });
    },
    [showToastObj],
  );

  const [phase, setPhase] = useState<'loading' | 'joined' | 'error' | 'left'>('loading');
  const [leaveConfirmOpen, setLeaveConfirmOpen] = useState(false);
  const [rejoinTick, setRejoinTick] = useState(0);
  const [errorMsg, setErrorMsg] = useState('');
  const [guestNameInput, setGuestNameInput] = useState(() => readStoredGuestProfile().displayName);
  const [renameModalOpen, setRenameModalOpen] = useState(false);
  const [session, setSession] = useState<CinemaJoinResult | null>(null);

  const [chatOpen, setChatOpen] = useState(false);
  const [sourceModalOpen, setSourceModalOpen] = useState(false);
  const [partnerVolume, setPartnerVolume] = useState(1);
  const [movieVolume, setMovieVolume] = useState(0.85);
  const [chromeVisible, setChromeVisible] = useState(true);

  const [localFileUrl, setLocalFileUrl] = useState<string | null>(null);
  const [localFileName, setLocalFileName] = useState('');

  const hideChromeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (localFileUrl) {
        URL.revokeObjectURL(localFileUrl);
      }
      if (hideChromeTimerRef.current) {
        clearTimeout(hideChromeTimerRef.current);
      }
    };
  }, [localFileUrl]);

  // Instant zero-screen join for both host and invited guest!
  useEffect(() => {
    if (authStatus === 'loading') return;
    let cancelled = false;

    async function bootstrap() {
      try {
        const stored = readStoredGuestProfile();
        const fallbackName = stored.displayName.trim() || t('Партнёр');

        const joined = await joinCinemaRoom({
          code,
          inviteKey,
          displayName: fallbackName,
          participantId: stored.participantId,
        });
        if (cancelled) return;

        setSession(joined);
        if (joined.participant.role === 'host') {
          saveActiveCinemaBanner({
            code: joined.room.code,
            inviteKey: joined.room.inviteKey || inviteKey,
            title: joined.room.title,
          });
        }
        setPhase('joined');
      } catch (err) {
        if (cancelled) return;
        saveActiveCinemaBanner(null);
        setErrorMsg(err instanceof Error ? err.message : t('Кинозал не найден'));
        setPhase('error');
      }
    }

    void bootstrap();
    return () => {
      cancelled = true;
    };
  }, [authStatus, code, inviteKey, user, rejoinTick]);

  async function handleSaveGuestName() {
    const cleanName = guestNameInput.trim();
    if (!cleanName) {
      setRenameModalOpen(false);
      return;
    }
    const stored = readStoredGuestProfile();
    const nextProfile = {
      participantId: stored.participantId,
      displayName: cleanName,
    };
    saveStoredGuestProfile(nextProfile);
    setRenameModalOpen(false);
    try {
      const rejoined = await joinCinemaRoom({
        code,
        inviteKey,
        displayName: cleanName,
        participantId: nextProfile.participantId,
      });
      setSession(rejoined);
    } catch {
      // Ignore rename error
    }
  }

  const room = useCinemaRoom({
    cinemaToken: session?.cinemaToken ?? null,
    initialTitle: session?.room.title ?? t('Кинозал'),
    initialAllowGuestControl: session?.room.allowGuestControl ?? true,
    isChatOpen: chatOpen,
  });

  const handleNotice = useCallback(
    (msg: string) => {
      showToast(msg);
    },
    [showToast],
  );

  const webrtc = useCinemaWebRtc({
    selfConnId: room.selfConnId,
    participants: room.participants,
    iceServers: session?.iceServers ?? [],
    streamerConnId: room.playback.streamerConnId,
    sendSignal: room.sendSignal,
    setSignalHandler: room.setSignalHandler,
    sendMediaFlags: room.sendMediaFlags,
    changeSource: room.changeSource,
    onNotice: handleNotice,
  });

  const isHost = session?.participant.role === 'host';
  const canControl = Boolean(isHost || room.allowGuestControl);

  useEffect(() => {
    if (room.roomClosed) {
      saveActiveCinemaBanner(null);
    }
  }, [room.roomClosed]);

  const bumpChromeActivity = useCallback(() => {
    setChromeVisible(true);
    if (hideChromeTimerRef.current) {
      clearTimeout(hideChromeTimerRef.current);
    }
    if (room.playback.sourceType !== 'none') {
      hideChromeTimerRef.current = setTimeout(() => {
        setChromeVisible(false);
      }, 3600);
    }
  }, [room.playback.sourceType]);

  // Auto-hide top bar on mouse idle during active playback on Web
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;
    const onMove = () => bumpChromeActivity();
    window.addEventListener('mousemove', onMove, { passive: true });
    window.addEventListener('touchstart', onMove, { passive: true });
    return () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('touchstart', onMove);
    };
  }, [bumpChromeActivity]);

  const handleCopyInvite = useCallback(async () => {
    const key = session?.room.inviteKey || inviteKey;
    const url = buildCinemaInviteUrl(code, key);
    if (Platform.OS === 'web' && typeof navigator !== 'undefined' && navigator.clipboard) {
      try {
        await navigator.clipboard.writeText(url);
        showToast(t('Ссылка в Кинозал скопирована! Отправьте её партнёру'));
        return;
      } catch {
        // Fallback below
      }
    }
    showToast(url);
  }, [code, inviteKey, session?.room.inviteKey, showToast]);

  const handleToggleFullscreen = useCallback(() => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') return;
    if (document.fullscreenElement) {
      void document.exitFullscreen().catch(() => {});
    } else {
      void document.documentElement.requestFullscreen?.().catch(() => {});
    }
  }, []);

  const handlePickLocalFile = useCallback(
    (file: File, mode: 'local_stream' | 'local_sync') => {
      if (webrtc.localMovieStream) {
        webrtc.stopMovieStream(false);
      }
      const nextUrl = URL.createObjectURL(file);
      setLocalFileUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return nextUrl;
      });
      setLocalFileName(file.name);

      if (mode === 'local_sync') {
        room.changeSource('local_sync', '', file.name);
      } else {
        // local_stream: CinemaStage mounts <video src={localFileUrl}> and invokes attachStreamFromVideoElement on metadata load
        room.changeSource('local_stream', '', file.name);
      }
    },
    [room, webrtc],
  );

  const handlePickMatchingLocalFile = useCallback((file: File) => {
    const nextUrl = URL.createObjectURL(file);
    setLocalFileUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return nextUrl;
    });
    setLocalFileName(file.name);
  }, []);

  const handleToggleGuestControl = useCallback(async () => {
    if (!isHost) return;
    const next = !room.allowGuestControl;
    try {
      await updateCinemaRoom(code, { allowGuestControl: next });
      showToast(
        next
          ? t('Совместный пульт включён: паузу могут нажимать оба')
          : t('Управлять плеером теперь может только хост'),
      );
    } catch {
      // Ignore
    }
  }, [code, isHost, room.allowGuestControl, showToast]);

  function handleExitRoom() {
    webrtc.stopAllMedia();
    saveActiveCinemaBanner(null);
    setSession(null);
    setLeaveConfirmOpen(false);
    if (authStatus === 'authenticated' && isHost) {
      router.replace('/cinema' as Href);
      return;
    }
    setPhase('left');
  }

  function handleRejoin() {
    setErrorMsg('');
    setPhase('loading');
    setRejoinTick((n) => n + 1);
  }

  function handleGoToApp() {
    router.replace((authStatus === 'authenticated' ? '/' : '/login') as Href);
  }

  // ============================================================================
  // LOADING / ERROR / 1-CLICK GUEST ENTRY STATES
  // ============================================================================

  if (phase === 'loading') {
    return (
      <View style={styles.centerScreen}>
        <ActivityIndicator size="large" color={accentColor} />
        <Text style={styles.loadingText}>{t('Открываем двери кинозала...')}</Text>
      </View>
    );
  }

  if (phase === 'left') {
    return (
      <View style={styles.centerScreen}>
        <View style={styles.gateCard}>
          <View style={[styles.gateIconBadge, { backgroundColor: withAlpha(accentColor, 0.18) }]}>
            <AppIcon name="logout" size={26} color={accentColor} />
          </View>
          <Text style={styles.gateTitle}>{t('Вы вышли из кинозала')}</Text>
          <Text style={styles.gateSub}>
            {t('Камера и микрофон выключены. Если вышли случайно — можно вернуться по той же ссылке.')}
          </Text>
          <Pressable
            onPress={handleRejoin}
            style={[styles.gatePrimaryBtn, { backgroundColor: accentColor }]}>
            <AppIcon name="play" size={16} color="#FFFFFF" />
            <Text style={styles.gatePrimaryBtnText}>{t('Вернуться в зал')}</Text>
          </Pressable>
          <Pressable onPress={handleGoToApp} style={styles.gateSecondaryBtn}>
            <Text style={styles.gateSecondaryBtnText}>
              {authStatus === 'authenticated' ? t('На главную Sotaq') : t('Закрыть')}
            </Text>
          </Pressable>
        </View>
      </View>
    );
  }

  if (phase === 'error' || room.roomClosed) {
    return (
      <View style={styles.centerScreen}>
        <View style={styles.gateCard}>
          <AppIcon name="cinema" size={34} color={accentColor} />
          <Text style={styles.gateTitle}>
            {room.roomClosed ? t('Сеанс завершён') : t('Не удалось открыть зал')}
          </Text>
          <Text style={styles.gateSub}>
            {room.roomClosed
              ? t('Хост закрыл эту комнату просмотра.')
              : errorMsg || t('Проверьте ссылку-приглашение и попробуйте снова.')}
          </Text>
          {authStatus === 'authenticated' && isHost ? (
            <Pressable
              onPress={() => router.replace('/cinema' as Href)}
              style={[styles.gatePrimaryBtn, { backgroundColor: accentColor }]}>
              <Text style={styles.gatePrimaryBtnText}>{t('Вернуться в Кинозал')}</Text>
            </Pressable>
          ) : null}
        </View>
      </View>
    );
  }

  // ============================================================================
  // LIVE CINEMA THEATER VIEW
  // ============================================================================
  const showTopBar = chromeVisible || (isHost && room.playback.sourceType === 'none') || chatOpen;
  const isGuestViewer = session?.participant.role === 'guest';

  return (
    <View style={styles.theaterRoot}>
      <View style={styles.mainStageColumn}>
        {/* Auto-hiding Floating Top Bar */}
        {showTopBar ? (
          <View style={styles.topBar}>
            <View style={styles.topLeft}>
              <View style={styles.titleBlock}>
                <View style={styles.titleRow}>
                  <Text style={styles.roomTitleText} numberOfLines={1}>
                    {room.roomTitle}
                  </Text>
                  <View
                    style={[
                      styles.connDot,
                      { backgroundColor: room.connected ? '#8CC4A8' : '#D9A44A' },
                    ]}
                  />
                </View>
                <Text style={styles.roomSubText} numberOfLines={1}>
                  {room.playback.sourceTitle
                    ? `${room.playback.sourceTitle} · ${t('В зале: {n}', { n: room.participants.length })}`
                    : t('В зале: {n}', { n: room.participants.length })}
                </Text>
              </View>
            </View>

            <View style={styles.topRight}>
              {isGuestViewer ? (
                <Pressable
                  onPress={() => {
                    setGuestNameInput(session?.participant.displayName || '');
                    setRenameModalOpen(true);
                  }}
                  style={styles.topPillBtnNeutral}>
                  <AppIcon name="edit" size={13} color="#9BA5A0" />
                  <Text style={styles.topPillText} numberOfLines={1}>
                    {session?.participant.displayName || t('Партнёр')}
                  </Text>
                </Pressable>
              ) : null}

              {isHost ? (
                <Pressable
                  onPress={() => setSourceModalOpen(true)}
                  style={[styles.topPillBtn, { backgroundColor: withAlpha(accentColor, 0.22), borderColor: withAlpha(accentColor, 0.45) }]}>
                  <AppIcon name="cinema" size={14} color={accentColor} />
                  {isDesktop ? (
                    <Text style={styles.topPillText}>{t('Источник')}</Text>
                  ) : null}
                </Pressable>
              ) : null}

              {isHost && isDesktop ? (
                <Pressable
                  onPress={handleToggleGuestControl}
                  style={styles.topPillBtnNeutral}>
                  <AppIcon
                    name="users"
                    size={14}
                    color={room.allowGuestControl ? '#8CC4A8' : '#9BA5A0'}
                  />
                  <Text style={styles.topPillText}>
                    {room.allowGuestControl ? t('Общий пульт') : t('Только хост')}
                  </Text>
                </Pressable>
              ) : null}

              {isHost ? (
                <Pressable onPress={handleCopyInvite} style={styles.topPillBtnNeutral}>
                  <AppIcon name="link" size={14} color="#8CC4A8" />
                  {isDesktop ? (
                    <Text style={styles.topPillText}>{t('Пригласить')}</Text>
                  ) : null}
                </Pressable>
              ) : null}

              {/* Silent Quick Heart Reaction */}
              {isDesktop ? (
                <View style={styles.quickReactionsInline}>
                  {QUICK_CINEMA_REACTIONS.slice(0, 3).map((emoji) => (
                    <Pressable
                      key={emoji}
                      onPress={() => room.sendReaction(emoji)}
                      style={styles.topEmojiBtn}>
                      <Text style={styles.topEmojiText}>{emoji}</Text>
                    </Pressable>
                  ))}
                </View>
              ) : null}

              <Pressable
                onPress={() => {
                  setChatOpen((prev) => {
                    const next = !prev;
                    if (next) room.clearUnreadChat();
                    return next;
                  });
                }}
                style={[
                  styles.topIconBtn,
                  chatOpen ? { backgroundColor: withAlpha(accentColor, 0.28) } : null,
                ]}>
                <AppIcon name="chat" size={16} color="#EEF1EF" />
                {room.unreadChatCount > 0 && !chatOpen ? (
                  <View style={[styles.unreadBadge, { backgroundColor: accentColor }]}>
                    <Text style={styles.unreadBadgeText}>
                      {room.unreadChatCount > 9 ? '9+' : room.unreadChatCount}
                    </Text>
                  </View>
                ) : null}
              </Pressable>

              <Pressable onPress={handleToggleFullscreen} style={styles.topIconBtn}>
                <AppIcon name="maximize" size={15} color="#E2E6E3" />
              </Pressable>

              <View style={styles.topDivider} />

              <Pressable
                onPress={() => setLeaveConfirmOpen(true)}
                accessibilityRole="button"
                accessibilityLabel={t('Выйти из комнаты')}
                style={({ hovered }: { hovered?: boolean }) => [
                  styles.exitBtn,
                  hovered ? styles.exitBtnHover : null,
                ]}>
                <AppIcon name="logout" size={15} color="#FFFFFF" />
                <Text style={styles.exitBtnText}>{t('Выйти')}</Text>
              </Pressable>
            </View>
          </View>
        ) : null}

        {/* Video / Stream Stage */}
        <CinemaStage
          selfConnId={room.selfConnId}
          isHost={Boolean(isHost)}
          canControl={canControl}
          roomTitle={room.roomTitle}
          hostName={session?.room.hostName || ''}
          playback={room.playback}
          syncMeta={room.syncMeta}
          localMovieStream={webrtc.localMovieStream}
          remoteMovieStream={webrtc.remoteMovieStream}
          screenAudioMissing={webrtc.screenAudioMissing}
          localFileUrl={localFileUrl}
          localFileName={localFileName}
          movieVolume={movieVolume}
          accentColor={accentColor}
          computeTargetPositionSec={room.computeTargetPositionSec}
          onSendMediaState={room.sendMediaState}
          onOpenSourcePicker={() => setSourceModalOpen(true)}
          onStartScreenShare={() => {
            void webrtc.startScreenShare();
          }}
          onStopMovieStream={() => webrtc.stopMovieStream(true)}
          onAttachVideoElementStream={webrtc.attachStreamFromVideoElement}
          onPickMatchingLocalFile={handlePickMatchingLocalFile}
          onCopyInvite={() => {
            void handleCopyInvite();
          }}
          onToggleFullscreen={handleToggleFullscreen}
        />

        {/* Floating Couple PiP Webcam + Independent Audio Mixer */}
        <CouplePipOverlay
          selfConnId={room.selfConnId}
          isHost={Boolean(isHost)}
          participants={room.participants}
          isMicOn={webrtc.isMicOn}
          isCamOn={webrtc.isCamOn}
          localCallStream={webrtc.localCallStream}
          remoteCallStreams={webrtc.remoteCallStreams}
          partnerVolume={partnerVolume}
          movieVolume={movieVolume}
          accentColor={accentColor}
          onToggleMic={() => {
            void webrtc.toggleMic();
          }}
          onToggleCam={() => {
            void webrtc.toggleCam();
          }}
          onChangePartnerVolume={setPartnerVolume}
          onChangeMovieVolume={setMovieVolume}
          onCopyInvite={() => {
            void handleCopyInvite();
          }}
        />

        {/* Quiet Floating Reactions */}
        <FloatingReactions reactions={room.reactions} />
      </View>

      {/* Collapsible Side Chat */}
      <CinemaChatDrawer
        visible={chatOpen}
        selfConnId={room.selfConnId}
        messages={room.chatMessages}
        accentColor={accentColor}
        onSendChat={room.sendChat}
        onSendReaction={room.sendReaction}
        onClose={() => setChatOpen(false)}
      />

      {/* Source Picker Modal */}
      {isHost ? (
        <SourcePickerModal
          visible={sourceModalOpen}
          accentColor={accentColor}
          onClose={() => setSourceModalOpen(false)}
          onStartScreenShare={() => {
            void webrtc.startScreenShare();
          }}
          onSelectUrl={(sourceType, normalizedUrl, title) => {
            if (webrtc.localMovieStream) {
              webrtc.stopMovieStream(false);
            }
            room.changeSource(sourceType, normalizedUrl, title);
          }}
          onPickLocalFile={handlePickLocalFile}
        />
      ) : null}

      <ConfirmDialog
        visible={leaveConfirmOpen}
        title={t('Выйти из комнаты?')}
        message={
          isHost
            ? t('Комната останется открытой — партнёр сможет дождаться вас или вы вернётесь по ссылке. Трансляция, камера и микрофон будут остановлены.')
            : t('Вы покинете сеанс. Вернуться можно в любой момент по той же ссылке.')
        }
        confirmLabel={t('Да, выйти')}
        cancelLabel={t('Остаться')}
        destructive
        onConfirm={handleExitRoom}
        onCancel={() => setLeaveConfirmOpen(false)}
      />

      {/* Optional lightweight rename modal for guest */}
      <Modal
        visible={renameModalOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setRenameModalOpen(false)}>
        <View style={styles.centerScreenOverlay}>
          <Pressable style={styles.modalBackdrop} onPress={() => setRenameModalOpen(false)} />
          <View style={styles.gateCard}>
            <Text style={styles.gateTitle}>{t('Ваше имя в зале')}</Text>
            <TextInput
              value={guestNameInput}
              onChangeText={setGuestNameInput}
              placeholder={t('Как вас подписать в зале?')}
              placeholderTextColor="#717B76"
              autoFocus
              style={styles.gateInput}
              onSubmitEditing={() => {
                void handleSaveGuestName();
              }}
            />
            <Pressable
              onPress={() => {
                void handleSaveGuestName();
              }}
              style={[styles.gatePrimaryBtn, { backgroundColor: accentColor }]}>
              <Text style={styles.gatePrimaryBtnText}>{t('Сохранить')}</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  theaterRoot: {
    flex: 1,
    flexDirection: 'row',
    backgroundColor: '#070908',
  },
  mainStageColumn: {
    flex: 1,
    position: 'relative',
    backgroundColor: '#000000',
  },
  topBar: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 54,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: 'rgba(12,15,14, 0.82)',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.07)',
    zIndex: 30,
  },
  topLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
    marginRight: 10,
  },
  titleBlock: {
    flex: 1,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  roomTitleText: {
    color: '#F5F7F5',
    fontSize: 14,
    fontWeight: '600',
    flexShrink: 1,
  },
  connDot: {
    width: 7,
    height: 7,
    borderRadius: 999,
  },
  roomSubText: {
    color: '#9BA5A0',
    fontSize: 12,
  },
  topRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  topIconBtn: {
    width: 34,
    height: 34,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.07)',
    position: 'relative',
  },
  topPillBtn: {
    height: 34,
    paddingHorizontal: 11,
    borderRadius: 8,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  topDivider: {
    width: 1,
    height: 22,
    marginHorizontal: 2,
    backgroundColor: 'rgba(255,255,255,0.14)',
  },
  exitBtn: {
    height: 34,
    paddingHorizontal: 13,
    borderRadius: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    backgroundColor: 'rgba(255,255,255,0.08)',
  },
  exitBtnHover: {
    backgroundColor: '#9E463C',
  },
  exitBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '600',
  },
  gateSecondaryBtn: {
    paddingVertical: 8,
    paddingHorizontal: 12,
  },
  gateSecondaryBtnText: {
    color: '#9BA5A0',
    fontSize: 13,
    fontWeight: '500',
  },
  topPillBtnNeutral: {
    height: 34,
    paddingHorizontal: 11,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
    backgroundColor: 'rgba(255,255,255,0.06)',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  topPillText: {
    color: '#EEF1EF',
    fontSize: 13,
    fontWeight: '500',
  },
  quickReactionsInline: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  topEmojiBtn: {
    width: 30,
    height: 30,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.05)',
  },
  topEmojiText: {
    fontSize: 15,
  },
  unreadBadge: {
    position: 'absolute',
    top: -3,
    right: -3,
    minWidth: 16,
    height: 16,
    paddingHorizontal: 4,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  unreadBadgeText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '600',
  },
  centerScreen: {
    flex: 1,
    backgroundColor: '#0C0F0E',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
    gap: 14,
  },
  centerScreenOverlay: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  modalBackdrop: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(0,0,0,0.72)',
  },
  loadingText: {
    color: '#9BA5A0',
    fontSize: 14,
  },
  gateCard: {
    width: '100%',
    maxWidth: 420,
    borderRadius: 16,
    padding: 26,
    gap: 12,
    alignItems: 'center',
    backgroundColor: '#1A1E1C',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  gateIconBadge: {
    width: 56,
    height: 56,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  gateEyebrow: {
    color: '#717B76',
    fontSize: 11,
    fontWeight: '600',
    letterSpacing: 1.2,
  },
  gateTitle: {
    color: '#F5F7F5',
    fontSize: 20,
    fontWeight: '600',
    textAlign: 'center',
  },
  gateSub: {
    color: '#9BA5A0',
    fontSize: 14,
    lineHeight: 19,
    textAlign: 'center',
  },
  gateInput: {
    width: '100%',
    height: 44,
    borderRadius: 12,
    paddingHorizontal: 14,
    marginTop: 4,
    backgroundColor: 'rgba(0,0,0,0.35)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
    color: '#F5F7F5',
    fontSize: 14,
  },
  gateError: {
    color: '#E08A7F',
    fontSize: 13,
    textAlign: 'center',
  },
  gatePrimaryBtn: {
    width: '100%',
    height: 44,
    borderRadius: 12,
    marginTop: 2,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  gatePrimaryBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
  },
});
