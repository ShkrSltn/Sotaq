import { useCallback, useEffect, useRef, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { AppIcon } from '@/components/app-icon';
import type { SyncEventMeta } from '@/features/cinema/hooks/use-cinema-room';
import type { CinemaPlaybackState } from '@/features/cinema/types';
import { createSubtitleBlobUrl } from '@/features/cinema/utils/subtitles';
import { t, useLocale } from '@/i18n';
import { withAlpha } from '@/theme/colors';

type YtPlayerInstance = {
  destroy: () => void;
  playVideo: () => void;
  pauseVideo: () => void;
  seekTo: (seconds: number, allowSeekAhead: boolean) => void;
  getCurrentTime: () => number;
  getPlayerState: () => number;
  setVolume: (vol: number) => void;
  setPlaybackRate: (rate: number) => void;
};

declare global {
  interface Window {
    YT?: {
      Player: new (
        el: HTMLElement,
        opts: {
          videoId: string;
          playerVars?: Record<string, string | number>;
          events?: {
            onReady?: () => void;
            onStateChange?: (e: { data: number }) => void;
          };
        },
      ) => YtPlayerInstance;
    };
    onYouTubeIframeAPIReady?: () => void;
    Hls?: {
      isSupported: () => boolean;
      new (): {
        loadSource: (url: string) => void;
        attachMedia: (el: HTMLVideoElement) => void;
        destroy: () => void;
      };
    };
  }
}

let ytApiPromise: Promise<void> | null = null;
function loadYouTubeIframeApi(): Promise<void> {
  if (typeof window === 'undefined') return Promise.resolve();
  if (window.YT?.Player) return Promise.resolve();
  if (ytApiPromise) return ytApiPromise;

  ytApiPromise = new Promise<void>((resolve) => {
    const prev = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      prev?.();
      resolve();
    };
    const script = document.createElement('script');
    script.src = 'https://www.youtube.com/iframe_api';
    script.async = true;
    document.head.appendChild(script);
  });
  return ytApiPromise;
}

let hlsScriptPromise: Promise<void> | null = null;
function ensureHlsLibrary(): Promise<void> {
  if (typeof window === 'undefined') return Promise.resolve();
  if (window.Hls) return Promise.resolve();
  if (hlsScriptPromise) return hlsScriptPromise;

  hlsScriptPromise = new Promise<void>((resolve) => {
    const script = document.createElement('script');
    script.src = 'https://cdn.jsdelivr.net/npm/hls.js@1.5.17/dist/hls.min.js';
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => resolve();
    document.head.appendChild(script);
  });
  return hlsScriptPromise;
}

type Props = {
  selfConnId: string | null;
  isHost: boolean;
  canControl: boolean;
  roomTitle: string;
  hostName: string;
  playback: CinemaPlaybackState;
  syncMeta: SyncEventMeta;
  localMovieStream: MediaStream | null;
  remoteMovieStream: MediaStream | null;
  screenAudioMissing: boolean;
  localFileUrl: string | null;
  localFileName: string;
  movieVolume: number;
  accentColor: string;
  computeTargetPositionSec: (state: CinemaPlaybackState) => number;
  onSendMediaState: (
    action: 'play' | 'pause' | 'seek' | 'rate' | 'heartbeat',
    patch: { isPlaying: boolean; positionSec: number; playbackRate?: number },
  ) => void;
  onOpenSourcePicker: () => void;
  onStartScreenShare: () => void;
  onStopMovieStream: () => void;
  onAttachVideoElementStream: (videoEl: HTMLVideoElement, fileName: string) => void;
  onPickMatchingLocalFile: (file: File) => void;
  onCopyInvite: () => void;
  onToggleFullscreen: () => void;
};

export function CinemaStage({
  selfConnId,
  isHost,
  canControl,
  roomTitle,
  hostName,
  playback,
  syncMeta,
  localMovieStream,
  remoteMovieStream,
  screenAudioMissing,
  localFileUrl,
  localFileName,
  movieVolume,
  accentColor,
  computeTargetPositionSec,
  onSendMediaState,
  onOpenSourcePicker,
  onStartScreenShare,
  onStopMovieStream,
  onAttachVideoElementStream,
  onPickMatchingLocalFile,
  onCopyInvite,
  onToggleFullscreen,
}: Props) {
  useLocale();

  const [showSelfScreenPreview, setShowSelfScreenPreview] = useState(false);
  const [needsSoundUnlock, setNeedsSoundUnlock] = useState(false);
  const [subtitleUrl, setSubtitleUrl] = useState<string | null>(null);
  const [subtitleLabel, setSubtitleLabel] = useState<string>('');

  const streamVideoRef = useRef<HTMLVideoElement | null>(null);
  const syncedVideoRef = useRef<HTMLVideoElement | null>(null);
  const localStreamVideoRef = useRef<HTMLVideoElement | null>(null);
  const ytHostRef = useRef<HTMLDivElement | null>(null);
  const ytPlayerRef = useRef<YtPlayerInstance | null>(null);
  const suppressUntilRef = useRef(0);
  const playbackRef = useRef(playback);

  useEffect(() => {
    playbackRef.current = playback;
  }, [playback]);

  useEffect(() => {
    return () => {
      if (subtitleUrl) {
        URL.revokeObjectURL(subtitleUrl);
      }
    };
  }, [subtitleUrl]);

  const isSelfStreamer = Boolean(
    selfConnId && playback.streamerConnId && selfConnId === playback.streamerConnId,
  );

  // 1. Bind WebRTC remote stream (or self screen preview) to streamVideoRef
  const activeWebRtcStream =
    playback.sourceType === 'screen'
      ? isSelfStreamer
        ? showSelfScreenPreview
          ? localMovieStream
          : null
        : remoteMovieStream
      : playback.sourceType === 'local_stream' && !isSelfStreamer
        ? remoteMovieStream
        : null;

  const remoteStreamHasAudio = Boolean(
    activeWebRtcStream && activeWebRtcStream.getAudioTracks().length > 0,
  );

  useEffect(() => {
    const el = streamVideoRef.current;
    if (!el || !activeWebRtcStream) return;

    for (const aTrack of activeWebRtcStream.getAudioTracks()) {
      aTrack.enabled = true;
    }

    el.srcObject = activeWebRtcStream;
    el.muted = isSelfStreamer;
    el.volume = isSelfStreamer ? 0 : Math.max(0, Math.min(1, movieVolume));

    el.play()
      .then(() => {
        setNeedsSoundUnlock(false);
      })
      .catch(() => {
        // Browser blocked unmuted autoplay — play muted first and show 1-click unmute button!
        el.muted = true;
        void el.play().catch(() => {});
        if (!isSelfStreamer) {
          setNeedsSoundUnlock(true);
        }
      });
  }, [activeWebRtcStream, isSelfStreamer, movieVolume]);

  const handleUnlockStreamAudio = useCallback(() => {
    const el = streamVideoRef.current;
    if (!el) return;
    el.muted = false;
    el.volume = Math.max(0.2, Math.min(1, movieVolume));
    void el.play().catch(() => {});
    setNeedsSoundUnlock(false);
  }, [movieVolume]);

  // 2. Bind HLS / Direct URL / Local Sync <video>
  const isSyncedVideoMode =
    playback.sourceType === 'direct_url' || playback.sourceType === 'local_sync';
  const effectiveVideoUrl =
    playback.sourceType === 'local_sync' ? localFileUrl || '' : playback.sourceUrl;

  useEffect(() => {
    if (Platform.OS !== 'web' || !isSyncedVideoMode || !effectiveVideoUrl) return;
    const el = syncedVideoRef.current;
    if (!el) return;

    let hlsInstance: { destroy: () => void } | null = null;
    let cancelled = false;

    const isM3u8 = /\.m3u8(\?|$)/i.test(effectiveVideoUrl);
    const nativeHls = el.canPlayType('application/vnd.apple.mpegurl') !== '';

    if (isM3u8 && !nativeHls) {
      void ensureHlsLibrary().then(() => {
        if (cancelled || !window.Hls?.isSupported()) {
          el.src = effectiveVideoUrl;
          return;
        }
        const hls = new window.Hls();
        hls.loadSource(effectiveVideoUrl);
        hls.attachMedia(el);
        hlsInstance = hls;
      });
    } else if (el.src !== effectiveVideoUrl) {
      el.src = effectiveVideoUrl;
    }

    return () => {
      cancelled = true;
      hlsInstance?.destroy();
    };
  }, [effectiveVideoUrl, isSyncedVideoMode]);

  useEffect(() => {
    const el = syncedVideoRef.current;
    if (el) {
      el.volume = Math.max(0, Math.min(1, movieVolume));
    }
    const localStreamerEl = localStreamVideoRef.current;
    if (localStreamerEl) {
      localStreamerEl.volume = Math.max(0, Math.min(1, movieVolume));
    }
    if (ytPlayerRef.current) {
      try {
        ytPlayerRef.current.setVolume(Math.round(Math.max(0, Math.min(1, movieVolume)) * 100));
      } catch {
        // Ignore if YT player not ready yet
      }
    }
  }, [movieVolume]);

  // Apply incoming WebSocket sync events to HTML5 <video>
  useEffect(() => {
    if (Platform.OS !== 'web' || !isSyncedVideoMode) return;
    const el = syncedVideoRef.current;
    if (!el || !effectiveVideoUrl) return;
    if (syncMeta.senderConnId && syncMeta.senderConnId === selfConnId) return;

    const targetSec = computeTargetPositionSec(playback);
    const diff = Math.abs((el.currentTime || 0) - targetSec);

    suppressUntilRef.current = Date.now() + 650;

    if (diff > 0.75 || syncMeta.action === 'seek' || syncMeta.action === 'welcome') {
      try {
        el.currentTime = targetSec;
      } catch {
        // Ignore before metadata loaded
      }
    }

    if (Math.abs(el.playbackRate - playback.playbackRate) > 0.05) {
      el.playbackRate = playback.playbackRate;
    }

    if (playback.isPlaying && el.paused) {
      el.play().catch(() => {
        el.muted = true;
        setNeedsSoundUnlock(true);
        void el.play().catch(() => {});
      });
    } else if (!playback.isPlaying && !el.paused) {
      el.pause();
    }
  }, [
    computeTargetPositionSec,
    effectiveVideoUrl,
    isSyncedVideoMode,
    playback,
    selfConnId,
    syncMeta,
  ]);

  // Gentle periodic drift correction for HTML5 <video> + host heartbeat
  useEffect(() => {
    if (Platform.OS !== 'web' || !isSyncedVideoMode || !effectiveVideoUrl) return;

    const timer = setInterval(() => {
      const el = syncedVideoRef.current;
      const state = playbackRef.current;
      if (!el || !state.isPlaying || el.paused) return;

      const targetSec = computeTargetPositionSec(state);
      const drift = targetSec - el.currentTime;

      if (Math.abs(drift) > 1.4) {
        suppressUntilRef.current = Date.now() + 500;
        el.currentTime = targetSec;
        el.playbackRate = state.playbackRate;
      } else if (Math.abs(drift) > 0.35) {
        // Nudge smoothly by 4% without audio glitching!
        el.playbackRate = state.playbackRate * (drift > 0 ? 1.04 : 0.96);
      } else if (Math.abs(el.playbackRate - state.playbackRate) > 0.01) {
        el.playbackRate = state.playbackRate;
      }
    }, 2800);

    return () => clearInterval(timer);
  }, [computeTargetPositionSec, effectiveVideoUrl, isSyncedVideoMode]);

  // 3. YouTube IFrame Player API Sync
  useEffect(() => {
    if (Platform.OS !== 'web' || playback.sourceType !== 'youtube' || !playback.sourceUrl) {
      return;
    }

    let cancelled = false;
    const videoId = playback.sourceUrl;

    void loadYouTubeIframeApi().then(() => {
      if (cancelled || !ytHostRef.current || !window.YT?.Player) return;

      ytHostRef.current.innerHTML = '';
      const mountDiv = document.createElement('div');
      mountDiv.style.width = '100%';
      mountDiv.style.height = '100%';
      ytHostRef.current.appendChild(mountDiv);

      const player = new window.YT.Player(mountDiv, {
        videoId,
        playerVars: {
          autoplay: playbackRef.current.isPlaying ? 1 : 0,
          controls: 1,
          rel: 0,
          modestbranding: 1,
          playsinline: 1,
        },
        events: {
          onReady: () => {
            if (cancelled) return;
            const st = playbackRef.current;
            const target = computeTargetPositionSec(st);
            player.setVolume(Math.round(movieVolume * 100));
            if (target > 1) {
              player.seekTo(target, true);
            }
            if (st.isPlaying) {
              player.playVideo();
            } else {
              player.pauseVideo();
            }
          },
          onStateChange: (e) => {
            if (cancelled || Date.now() < suppressUntilRef.current || !canControl) return;
            // YT.PlayerState: 1 = PLAYING, 2 = PAUSED
            if (e.data === 1) {
              onSendMediaState('play', {
                isPlaying: true,
                positionSec: player.getCurrentTime() || 0,
              });
            } else if (e.data === 2) {
              onSendMediaState('pause', {
                isPlaying: false,
                positionSec: player.getCurrentTime() || 0,
              });
            }
          },
        },
      });

      ytPlayerRef.current = player;
    });

    return () => {
      cancelled = true;
      if (ytPlayerRef.current) {
        try {
          ytPlayerRef.current.destroy();
        } catch {
          // Ignore
        }
        ytPlayerRef.current = null;
      }
    };
    // Only recreate YT player when videoId / sourceType changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playback.sourceType, playback.sourceUrl]);

  // Apply incoming sync events to YouTube Player
  useEffect(() => {
    if (playback.sourceType !== 'youtube' || !ytPlayerRef.current) return;
    if (syncMeta.senderConnId && syncMeta.senderConnId === selfConnId) return;

    const player = ytPlayerRef.current;
    try {
      const targetSec = computeTargetPositionSec(playback);
      const current = player.getCurrentTime?.() ?? 0;
      suppressUntilRef.current = Date.now() + 750;

      if (Math.abs(current - targetSec) > 1.2 || syncMeta.action === 'seek') {
        player.seekTo(targetSec, true);
      }
      const ytState = player.getPlayerState?.();
      if (playback.isPlaying && ytState !== 1) {
        player.playVideo();
      } else if (!playback.isPlaying && ytState === 1) {
        player.pauseVideo();
      }
    } catch {
      // Ignore if YT player is still initializing
    }
  }, [computeTargetPositionSec, playback, selfConnId, syncMeta]);

  function handleSubtitlePick() {
    if (Platform.OS !== 'web' || typeof document === 'undefined') return;
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.srt,.vtt,text/vtt';
    input.onchange = async () => {
      const file = input.files?.[0];
      if (!file) return;
      const rawText = await file.text();
      const blobUrl = createSubtitleBlobUrl(rawText, file.name);
      setSubtitleUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return blobUrl;
      });
      setSubtitleLabel(file.name);
    };
    input.click();
  }

  function handlePickPartnerLocalFile() {
    if (Platform.OS !== 'web' || typeof document === 'undefined') return;
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'video/*,.mkv,.mp4,.webm,.mov';
    input.onchange = () => {
      const file = input.files?.[0];
      if (file) onPickMatchingLocalFile(file);
    };
    input.click();
  }

  if (Platform.OS !== 'web') {
    return (
      <View style={styles.emptyStage}>
        <AppIcon name="cinema" size={42} color={accentColor} />
        <Text style={styles.emptyTitle}>
          {t('Откройте Кинозал в веб-браузере')}
        </Text>
        <Text style={styles.emptySub}>
          {t('Трансляция экрана со звуком и P2P-видео работают прямо в браузере на ПК, ноутбуке или телефоне.')}
        </Text>
      </View>
    );
  }

  // ============================================================================
  // MODE A: EMPTY STAGE (NO SOURCE SELECTED YET)
  // ============================================================================
  if (playback.sourceType === 'none') {
    if (!isHost) {
      return (
        <View style={styles.emptyStage}>
          <View style={[styles.heroGlow, { backgroundColor: withAlpha(accentColor, 0.1) }]} />
          <View style={styles.viewerWaitingCard}>
            <View style={[styles.cinemaBadge, { backgroundColor: withAlpha(accentColor, 0.16) }]}>
              <AppIcon name="cinema" size={26} color={accentColor} />
            </View>
            <Text style={styles.emptyTitle}>{roomTitle || t('Вечер кино вдвоём')}</Text>
            <Text style={styles.emptySub}>
              {t('{host} сейчас включит фильм — картинка и звук появятся автоматически.', {
                host: hostName || t('Хост'),
              })}
            </Text>
          </View>
        </View>
      );
    }

    return (
      <View style={styles.emptyStage}>
        <View style={[styles.heroGlow, { backgroundColor: withAlpha(accentColor, 0.14) }]} />

        <View style={styles.emptyCard}>
          <View style={[styles.cinemaBadge, { backgroundColor: withAlpha(accentColor, 0.18) }]}>
            <AppIcon name="cinema" size={26} color={accentColor} />
          </View>

          <Text style={styles.emptyTitle}>{t('Кинозал готов к сеансу')}</Text>
          <Text style={styles.emptySub}>
            {t(
              'Выберите любой удобный способ: транслируйте вкладку с фильмом и звуком, вставьте ссылку или откройте скачанный файл.',
            )}
          </Text>

          <View style={styles.quickActionGrid}>
            <Pressable
              onPress={onStartScreenShare}
              style={[styles.quickCard, { borderColor: withAlpha(accentColor, 0.45) }]}>
              <AppIcon name="screenShare" size={22} color={accentColor} />
              <Text style={styles.quickCardTitle}>{t('Экран / Вкладка со звуком')}</Text>
              <Text style={styles.quickCardDesc}>
                {t('Кинопоиск, Netflix, Rezka и любые сайты в 1080p')}
              </Text>
            </Pressable>

            <Pressable onPress={onOpenSourcePicker} style={styles.quickCard}>
              <AppIcon name="globe" size={22} color="#60A5FA" />
              <Text style={styles.quickCardTitle}>{t('Ссылка или Видеофайл')}</Text>
              <Text style={styles.quickCardDesc}>
                {t('YouTube, прямые .mp4/.m3u8 или файл с диска')}
              </Text>
            </Pressable>
          </View>

          <Pressable onPress={onCopyInvite} style={styles.copyInviteBar}>
            <AppIcon name="link" size={15} color="#34D399" />
            <Text style={styles.copyInviteText}>
              {t('Скопировать гостевую ссылку для партнёра')}
            </Text>
          </Pressable>
        </View>
      </View>
    );
  }

  // ============================================================================
  // MODE B: SCREEN / TAB SHARE WITH AUDIO
  // ============================================================================
  if (playback.sourceType === 'screen') {
    if (isSelfStreamer && !showSelfScreenPreview) {
      return (
        <View style={styles.emptyStage}>
          <View style={styles.streamerStatusCard}>
            <View style={styles.livePulseRow}>
              <View style={styles.liveDot} />
              <Text style={styles.liveLabel}>{t('ИДЁТ ТРАНСЛЯЦИЯ ЭКРАНА')}</Text>
            </View>
            <Text style={styles.streamerTitle}>
              {t('Партнёр видит ваш экран в прямом эфире')}
            </Text>
            <Text style={styles.streamerDesc}>
              {screenAudioMissing
                ? t(
                    'Внимание: звук вкладки сейчас не захвачен. Нажмите «Перевыбрать со звуком» и поставьте галочку «Поделиться аудио вкладки».',
                  )
                : t(
                    'Превью скрыто, чтобы не дублировать картинку. Переключитесь на вкладку с фильмом и наслаждайтесь просмотром!',
                  )}
            </Text>

            <View style={styles.streamerBtnRow}>
              <Pressable
                onPress={() => setShowSelfScreenPreview(true)}
                style={styles.neutralActionBtn}>
                <AppIcon name="video" size={15} color="#E5E7EB" />
                <Text style={styles.neutralActionText}>{t('Показать превью')}</Text>
              </Pressable>

              {screenAudioMissing ? (
                <Pressable
                  onPress={onStartScreenShare}
                  style={[styles.neutralActionBtn, { borderColor: '#F59E0B' }]}>
                  <AppIcon name="volume" size={15} color="#F59E0B" />
                  <Text style={[styles.neutralActionText, { color: '#FDE68A' }]}>
                    {t('Перевыбрать со звуком')}
                  </Text>
                </Pressable>
              ) : null}

              <Pressable onPress={onStopMovieStream} style={styles.dangerActionBtn}>
                <AppIcon name="close" size={15} color="#FFFFFF" />
                <Text style={styles.dangerActionText}>{t('Остановить')}</Text>
              </Pressable>
            </View>
          </View>
        </View>
      );
    }

    return (
      <View style={styles.stageViewport}>
        {activeWebRtcStream ? (
          <video
            ref={streamVideoRef}
            autoPlay
            playsInline
            muted={isSelfStreamer}
            controls={!isSelfStreamer}
            onDoubleClick={onToggleFullscreen}
            style={{
              width: '100%',
              height: '100%',
              objectFit: 'contain',
              backgroundColor: '#000000',
            }}
          />
        ) : (
          <View style={styles.connectingWrap}>
            <AppIcon name="radio" size={28} color={accentColor} />
            <Text style={styles.connectingText}>
              {t('Подключаемся к видеопотоку партнёра...')}
            </Text>
          </View>
        )}

        {needsSoundUnlock && !isSelfStreamer ? (
          <Pressable
            onPress={handleUnlockStreamAudio}
            style={[styles.unmuteBanner, { backgroundColor: accentColor }]}>
            <AppIcon name="volume" size={18} color="#FFFFFF" />
            <Text style={styles.unmuteBannerText}>
              {t('Нажмите, чтобы включить звук фильма')}
            </Text>
          </Pressable>
        ) : null}

        {!isSelfStreamer && activeWebRtcStream && !remoteStreamHasAudio ? (
          <View style={styles.noSourceAudioBanner}>
            <AppIcon name="volumeOff" size={16} color="#FBBF24" />
            <Text style={styles.noSourceAudioText}>
              {t(
                'Партнёр запустил показ без звука. Ему нужно выбрать «Вкладку браузера» и включить тумблер «Поделиться аудио вкладки».',
              )}
            </Text>
          </View>
        ) : null}

        {isSelfStreamer && showSelfScreenPreview ? (
          <View style={styles.floatingTopNotice}>
            <View style={styles.smallFloatBtn}>
              <Text style={styles.smallFloatBtnText}>
                {t('У вас превью без звука (защита от эха)')}
              </Text>
            </View>
            <Pressable
              onPress={() => setShowSelfScreenPreview(false)}
              style={styles.smallFloatBtn}>
              <Text style={styles.smallFloatBtnText}>{t('Скрыть превью зеркала')}</Text>
            </Pressable>
            <Pressable onPress={onStopMovieStream} style={styles.smallFloatDangerBtn}>
              <Text style={styles.smallFloatBtnText}>{t('Остановить показ')}</Text>
            </Pressable>
          </View>
        ) : null}
      </View>
    );
  }

  // ============================================================================
  // MODE C: STREAMING LOCAL FILE OVER WEBRTC (HOST PLAYS FILE -> VIEWER WATCHES WEBRTC)
  // ============================================================================
  if (playback.sourceType === 'local_stream') {
    if (isSelfStreamer && localFileUrl) {
      return (
        <View style={styles.stageViewport}>
          <video
            ref={localStreamVideoRef}
            src={localFileUrl}
            controls
            autoPlay
            playsInline
            onCanPlay={(e) => {
              if (!localMovieStream) {
                onAttachVideoElementStream(e.currentTarget, localFileName);
              }
            }}
            style={{
              width: '100%',
              height: '100%',
              objectFit: 'contain',
              backgroundColor: '#000000',
            }}>
            {subtitleUrl ? (
              <track
                kind="subtitles"
                src={subtitleUrl}
                srcLang="ru"
                label={subtitleLabel || 'Subtitles'}
                default
              />
            ) : null}
          </video>

          <View style={styles.bottomHelperBar}>
            <Pressable onPress={handleSubtitlePick} style={styles.subBtn}>
              <AppIcon name="subtitles" size={14} color="#E5E7EB" />
              <Text style={styles.subBtnText}>
                {subtitleLabel ? subtitleLabel : t('+ Субтитры (.srt / .vtt)')}
              </Text>
            </Pressable>
            <Pressable onPress={onStopMovieStream} style={styles.smallFloatDangerBtn}>
              <Text style={styles.smallFloatBtnText}>{t('Закрыть файл')}</Text>
            </Pressable>
          </View>
        </View>
      );
    }

    return (
      <View style={styles.stageViewport}>
        {remoteMovieStream ? (
          <video
            ref={streamVideoRef}
            autoPlay
            playsInline
            muted={false}
            controls
            onDoubleClick={onToggleFullscreen}
            style={{
              width: '100%',
              height: '100%',
              objectFit: 'contain',
              backgroundColor: '#000000',
            }}
          />
        ) : (
          <View style={styles.connectingWrap}>
            <AppIcon name="cinema" size={28} color={accentColor} />
            <Text style={styles.connectingText}>
              {t('Получаем поток фильма «{title}»...', {
                title: playback.sourceTitle || t('Фильм'),
              })}
            </Text>
          </View>
        )}

        {needsSoundUnlock ? (
          <Pressable
            onPress={handleUnlockStreamAudio}
            style={[styles.unmuteBanner, { backgroundColor: accentColor }]}>
            <AppIcon name="volume" size={18} color="#FFFFFF" />
            <Text style={styles.unmuteBannerText}>
              {t('Нажмите, чтобы включить звук фильма')}
            </Text>
          </Pressable>
        ) : null}
      </View>
    );
  }

  // ============================================================================
  // MODE D: SYNCED DIRECT URL (.MP4 / .M3U8) OR DUAL LOCAL FILE (4K SYNC)
  // ============================================================================
  if (isSyncedVideoMode) {
    if (playback.sourceType === 'local_sync' && !localFileUrl) {
      return (
        <View style={styles.emptyStage}>
          <View style={styles.streamerStatusCard}>
            <AppIcon name="upload" size={28} color="#A78BFA" />
            <Text style={styles.streamerTitle}>
              {t('Синхронный просмотр файла в 4K')}
            </Text>
            <Text style={styles.streamerDesc}>
              {t(
                'Партнёр открыл файл «{title}». Выберите этот же скачанный фильм на своём устройстве — пауза и перемотка будут синхронизироваться автоматически.',
                { title: playback.sourceTitle || t('Видеофайл') },
              )}
            </Text>
            <Pressable
              onPress={handlePickPartnerLocalFile}
              style={[styles.primaryInlineBtn, { backgroundColor: accentColor }]}>
              <AppIcon name="upload" size={16} color="#FFFFFF" />
              <Text style={styles.primaryInlineBtnText}>{t('Выбрать файл с устройства')}</Text>
            </Pressable>
          </View>
        </View>
      );
    }

    return (
      <View style={styles.stageViewport}>
        <video
          ref={syncedVideoRef}
          controls
          playsInline
          onPlay={(e) => {
            if (Date.now() < suppressUntilRef.current || !canControl) return;
            onSendMediaState('play', {
              isPlaying: true,
              positionSec: e.currentTarget.currentTime || 0,
              playbackRate: e.currentTarget.playbackRate || 1,
            });
          }}
          onPause={(e) => {
            if (Date.now() < suppressUntilRef.current || !canControl) return;
            if (e.currentTarget.ended) return;
            onSendMediaState('pause', {
              isPlaying: false,
              positionSec: e.currentTarget.currentTime || 0,
              playbackRate: e.currentTarget.playbackRate || 1,
            });
          }}
          onSeeked={(e) => {
            if (Date.now() < suppressUntilRef.current || !canControl) return;
            onSendMediaState('seek', {
              isPlaying: !e.currentTarget.paused,
              positionSec: e.currentTarget.currentTime || 0,
              playbackRate: e.currentTarget.playbackRate || 1,
            });
          }}
          style={{
            width: '100%',
            height: '100%',
            objectFit: 'contain',
            backgroundColor: '#000000',
          }}>
          {subtitleUrl ? (
            <track
              kind="subtitles"
              src={subtitleUrl}
              srcLang="ru"
              label={subtitleLabel || 'Subtitles'}
              default
            />
          ) : null}
        </video>

        {needsSoundUnlock ? (
          <Pressable
            onPress={() => {
              const el = syncedVideoRef.current;
              if (el) {
                el.muted = false;
                el.volume = Math.max(0.2, movieVolume);
                void el.play().catch(() => {});
              }
              setNeedsSoundUnlock(false);
            }}
            style={[styles.unmuteBanner, { backgroundColor: accentColor }]}>
            <AppIcon name="volume" size={18} color="#FFFFFF" />
            <Text style={styles.unmuteBannerText}>
              {t('Нажмите, чтобы включить звук фильма')}
            </Text>
          </Pressable>
        ) : null}

        <View style={styles.topSubPillWrap}>
          <Pressable onPress={handleSubtitlePick} style={styles.subBtn}>
            <AppIcon name="subtitles" size={13} color="#E5E7EB" />
            <Text style={styles.subBtnText}>
              {subtitleLabel ? subtitleLabel : t('+ Субтитры')}
            </Text>
          </Pressable>
        </View>
      </View>
    );
  }

  // ============================================================================
  // MODE E: YOUTUBE SYNCED PLAYER
  // ============================================================================
  if (playback.sourceType === 'youtube') {
    return (
      <View style={styles.stageViewport}>
        <div
          ref={ytHostRef}
          style={{
            width: '100%',
            height: '100%',
            backgroundColor: '#000000',
          }}
        />
      </View>
    );
  }

  // ============================================================================
  // MODE F: EXTERNAL WEBSITE / EMBED IFRAME + 1-CLICK TAB SHARE FALLBACK
  // ============================================================================
  return (
    <View style={styles.stageViewport}>
      {isHost ? (
        <View style={styles.embedNoticeBar}>
          <Text style={styles.embedNoticeText} numberOfLines={1}>
            {t('Некоторые сайты блокируют встраивание или авто-паузу.')}
          </Text>
          <Pressable
            onPress={onStartScreenShare}
            style={[styles.embedFallbackBtn, { backgroundColor: accentColor }]}>
            <AppIcon name="screenShare" size={13} color="#FFFFFF" />
            <Text style={styles.embedFallbackBtnText}>
              {t('Транслировать вкладку со звуком')}
            </Text>
          </Pressable>
        </View>
      ) : null}

      <iframe
        title="Cinema Embed"
        src={playback.sourceUrl}
        allow="autoplay; fullscreen; encrypted-media; picture-in-picture"
        allowFullScreen
        style={{
          width: '100%',
          flex: 1,
          border: 'none',
          backgroundColor: '#000000',
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  stageViewport: {
    flex: 1,
    backgroundColor: '#000000',
    position: 'relative',
    overflow: 'hidden',
  },
  emptyStage: {
    flex: 1,
    backgroundColor: '#08090D',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    position: 'relative',
    overflow: 'hidden',
  },
  heroGlow: {
    position: 'absolute',
    width: 440,
    height: 440,
    borderRadius: 999,
    opacity: 0.45,
  },
  emptyCard: {
    width: '100%',
    maxWidth: 580,
    borderRadius: 22,
    padding: 26,
    gap: 16,
    alignItems: 'center',
    backgroundColor: 'rgba(20, 22, 30, 0.86)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.09)',
  },
  viewerWaitingCard: {
    width: '100%',
    maxWidth: 420,
    padding: 24,
    gap: 12,
    alignItems: 'center',
  },
  cinemaBadge: {
    width: 56,
    height: 56,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyTitle: {
    color: '#F9FAFB',
    fontSize: 22,
    fontWeight: '700',
    textAlign: 'center',
  },
  emptySub: {
    color: '#9CA3AF',
    fontSize: 13.5,
    lineHeight: 20,
    textAlign: 'center',
    maxWidth: 460,
  },
  quickActionGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    width: '100%',
    marginTop: 4,
  },
  quickCard: {
    flex: 1,
    minWidth: 220,
    borderRadius: 14,
    padding: 16,
    gap: 7,
    backgroundColor: 'rgba(255,255,255,0.04)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  quickCardTitle: {
    color: '#F3F4F6',
    fontSize: 14,
    fontWeight: '700',
  },
  quickCardDesc: {
    color: '#9CA3AF',
    fontSize: 12,
    lineHeight: 17,
  },
  copyInviteBar: {
    marginTop: 2,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 999,
    backgroundColor: 'rgba(52, 211, 153, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(52, 211, 153, 0.3)',
  },
  copyInviteText: {
    color: '#A7F3D0',
    fontSize: 13,
    fontWeight: '600',
  },
  streamerStatusCard: {
    width: '100%',
    maxWidth: 500,
    borderRadius: 20,
    padding: 24,
    gap: 12,
    alignItems: 'center',
    backgroundColor: '#13151C',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  livePulseRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: 'rgba(239, 68, 68, 0.16)',
  },
  liveDot: {
    width: 8,
    height: 8,
    borderRadius: 999,
    backgroundColor: '#EF4444',
  },
  liveLabel: {
    color: '#FCA5A5',
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.6,
  },
  streamerTitle: {
    color: '#F9FAFB',
    fontSize: 18,
    fontWeight: '700',
    textAlign: 'center',
  },
  streamerDesc: {
    color: '#9CA3AF',
    fontSize: 13,
    lineHeight: 19,
    textAlign: 'center',
  },
  streamerBtnRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 10,
    marginTop: 6,
  },
  neutralActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 10,
    backgroundColor: 'rgba(255,255,255,0.07)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
  },
  neutralActionText: {
    color: '#F3F4F6',
    fontSize: 13,
    fontWeight: '600',
  },
  dangerActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 10,
    backgroundColor: '#DC2626',
  },
  dangerActionText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  connectingWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
  connectingText: {
    color: '#D1D5DB',
    fontSize: 14,
    fontWeight: '500',
  },
  unmuteBanner: {
    position: 'absolute',
    alignSelf: 'center',
    bottom: 36,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 999,
    zIndex: 30,
  },
  unmuteBannerText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  noSourceAudioBanner: {
    position: 'absolute',
    alignSelf: 'center',
    top: 64,
    maxWidth: 560,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 12,
    backgroundColor: 'rgba(24, 20, 12, 0.9)',
    borderWidth: 1,
    borderColor: 'rgba(251, 191, 36, 0.4)',
    zIndex: 28,
  },
  noSourceAudioText: {
    color: '#FDE68A',
    fontSize: 12.5,
    fontWeight: '600',
    flexShrink: 1,
  },
  floatingTopNotice: {
    position: 'absolute',
    top: 64,
    left: 18,
    flexDirection: 'row',
    gap: 8,
    zIndex: 25,
  },
  smallFloatBtn: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 8,
    backgroundColor: 'rgba(17, 18, 24, 0.85)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.15)',
  },
  smallFloatDangerBtn: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 8,
    backgroundColor: 'rgba(220, 38, 38, 0.88)',
  },
  smallFloatBtnText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '600',
  },
  bottomHelperBar: {
    position: 'absolute',
    top: 64,
    left: 18,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    zIndex: 25,
  },
  topSubPillWrap: {
    position: 'absolute',
    top: 64,
    left: 18,
    zIndex: 25,
  },
  subBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: 'rgba(15, 16, 22, 0.82)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.14)',
  },
  subBtnText: {
    color: '#E5E7EB',
    fontSize: 12,
    fontWeight: '600',
  },
  primaryInlineBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 18,
    paddingVertical: 11,
    borderRadius: 11,
    marginTop: 4,
  },
  primaryInlineBtnText: {
    color: '#FFFFFF',
    fontSize: 13.5,
    fontWeight: '700',
  },
  embedNoticeBar: {
    height: 40,
    marginTop: 54,
    paddingHorizontal: 16,
    backgroundColor: '#111218',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.08)',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  embedNoticeText: {
    color: '#9CA3AF',
    fontSize: 12,
    flex: 1,
  },
  embedFallbackBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: 7,
  },
  embedFallbackBtnText: {
    color: '#FFFFFF',
    fontSize: 11.5,
    fontWeight: '600',
  },
});
