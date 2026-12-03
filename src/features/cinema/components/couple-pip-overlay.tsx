import { useEffect, useRef, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { AppIcon } from '@/components/app-icon';
import type { CinemaLiveParticipant } from '@/features/cinema/types';
import { t, useLocale } from '@/i18n';
import { withAlpha } from '@/theme/colors';

type PipCorner = 'top-right' | 'bottom-right' | 'bottom-left' | 'top-left';

const CORNERS: PipCorner[] = ['top-right', 'bottom-right', 'bottom-left', 'top-left'];

function WebMediaVideo({
  stream,
  muted,
  volume = 1,
  mirror = false,
}: {
  stream: MediaStream | null;
  muted: boolean;
  volume?: number;
  mirror?: boolean;
}) {
  const videoRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    const el = videoRef.current;
    if (!el) return;
    if (el.srcObject !== stream) {
      el.srcObject = stream;
    }
    el.muted = muted;
    el.volume = Math.max(0, Math.min(1, volume));
    if (!stream) return;

    let unlockListener: (() => void) | null = null;

    el.play().catch(() => {
      if (muted) return;
      // Retry unmuted voice playback automatically on first user gesture
      unlockListener = () => {
        const currentEl = videoRef.current;
        if (currentEl) {
          currentEl.muted = false;
          currentEl.volume = Math.max(0, Math.min(1, volume));
          void currentEl.play().catch(() => {});
        }
        if (unlockListener) {
          window.removeEventListener('pointerdown', unlockListener);
          window.removeEventListener('keydown', unlockListener);
          unlockListener = null;
        }
      };
      window.addEventListener('pointerdown', unlockListener, { once: true });
      window.addEventListener('keydown', unlockListener, { once: true });
    });

    return () => {
      if (unlockListener) {
        window.removeEventListener('pointerdown', unlockListener);
        window.removeEventListener('keydown', unlockListener);
      }
    };
  }, [muted, stream, volume]);

  if (Platform.OS !== 'web' || !stream) {
    return null;
  }

  return (
    <video
      ref={videoRef}
      autoPlay
      playsInline
      muted={muted}
      style={{
        width: '100%',
        height: '100%',
        objectFit: 'cover',
        transform: mirror ? 'scaleX(-1)' : undefined,
        borderRadius: 10,
      }}
    />
  );
}

type Props = {
  selfConnId: string | null;
  isHost: boolean;
  participants: CinemaLiveParticipant[];
  isMicOn: boolean;
  isCamOn: boolean;
  localCallStream: MediaStream | null;
  remoteCallStreams: Record<string, MediaStream>;
  partnerVolume: number;
  movieVolume: number;
  accentColor: string;
  onToggleMic: () => void;
  onToggleCam: () => void;
  onChangePartnerVolume: (next: number) => void;
  onChangeMovieVolume: (next: number) => void;
  onCopyInvite: () => void;
};

export function CouplePipOverlay({
  selfConnId,
  isHost,
  participants,
  isMicOn,
  isCamOn,
  localCallStream,
  remoteCallStreams,
  partnerVolume,
  movieVolume,
  accentColor,
  onToggleMic,
  onToggleCam,
  onChangePartnerVolume,
  onChangeMovieVolume,
  onCopyInvite,
}: Props) {
  useLocale();

  const [collapsed, setCollapsed] = useState(false);
  const [mixerOpen, setMixerOpen] = useState(false);
  const [cornerIdx, setCornerIdx] = useState(0);

  const remotes = participants.filter((p) => p.connId !== selfConnId);
  const primaryPartner = remotes[0] ?? null;
  const partnerStream = primaryPartner ? remoteCallStreams[primaryPartner.connId] ?? null : null;
  const partnerHasVideo = Boolean(
    primaryPartner?.isCamOn &&
      partnerStream &&
      partnerStream.getVideoTracks().some((tr) => tr.readyState === 'live'),
  );
  const selfHasVideo = Boolean(
    isCamOn &&
      localCallStream &&
      localCallStream.getVideoTracks().some((tr) => tr.readyState === 'live'),
  );

  const corner = CORNERS[cornerIdx % CORNERS.length];
  const cornerStyle =
    corner === 'top-right'
      ? styles.posTopRight
      : corner === 'bottom-right'
        ? styles.posBottomRight
        : corner === 'bottom-left'
          ? styles.posBottomLeft
          : styles.posTopLeft;

  return (
    <View style={[styles.container, cornerStyle]}>
      {/* Always keep hidden audio playback alive even when collapsed */}
      {collapsed && partnerStream ? (
        <View style={styles.hiddenAudio}>
          <WebMediaVideo stream={partnerStream} muted={false} volume={partnerVolume} />
        </View>
      ) : null}

      {collapsed ? (
        <View style={styles.collapsedPill}>
          <View
            style={[
              styles.statusDot,
              { backgroundColor: primaryPartner ? '#34D399' : '#F59E0B' },
            ]}
          />
          <Text style={styles.collapsedName} numberOfLines={1}>
            {primaryPartner ? primaryPartner.displayName : t('Ожидание партнёра')}
          </Text>
          <Pressable
            onPress={onToggleMic}
            style={[
              styles.miniIconBtn,
              isMicOn ? { backgroundColor: withAlpha(accentColor, 0.25) } : null,
            ]}>
            <AppIcon
              name={isMicOn ? 'mic' : 'micOff'}
              size={13}
              color={isMicOn ? accentColor : '#9CA3AF'}
            />
          </Pressable>
          <Pressable onPress={() => setCollapsed(false)} style={styles.miniIconBtn}>
            <AppIcon name="maximize" size={13} color="#D1D5DB" />
          </Pressable>
        </View>
      ) : (
        <View style={styles.card}>
          {/* Header: Partner Status + Corner Move + Minimize */}
          <View style={styles.cardHeader}>
            <View style={styles.partnerBadge}>
              <View
                style={[
                  styles.statusDot,
                  { backgroundColor: primaryPartner ? '#34D399' : '#F59E0B' },
                ]}
              />
              <Text style={styles.partnerName} numberOfLines={1}>
                {primaryPartner ? primaryPartner.displayName : t('Ждём в зале...')}
              </Text>
              {primaryPartner?.isMicOn ? (
                <AppIcon name="mic" size={12} color="#34D399" />
              ) : null}
            </View>

            <View style={styles.headerActions}>
              <Pressable
                onPress={() => setCornerIdx((i) => (i + 1) % CORNERS.length)}
                hitSlop={6}
                style={styles.tinyHeaderBtn}>
                <AppIcon name="turnInto" size={12} color="#9CA3AF" />
              </Pressable>
              <Pressable
                onPress={() => setCollapsed(true)}
                hitSlop={6}
                style={styles.tinyHeaderBtn}>
                <AppIcon name="minimize" size={12} color="#9CA3AF" />
              </Pressable>
            </View>
          </View>

          {/* Video Area (when camera is on or partner is present) */}
          {primaryPartner ? (
            <View style={styles.videoViewport}>
              {partnerStream ? (
                <WebMediaVideo
                  stream={partnerStream}
                  muted={false}
                  volume={partnerVolume}
                />
              ) : null}

              {!partnerHasVideo ? (
                <View style={styles.avatarFallback}>
                  <View
                    style={[
                      styles.avatarCircle,
                      { borderColor: primaryPartner.isMicOn ? '#34D399' : 'rgba(255,255,255,0.14)' },
                    ]}>
                    <Text style={styles.avatarInitial}>
                      {primaryPartner.displayName.slice(0, 1).toUpperCase()}
                    </Text>
                  </View>
                  <Text style={styles.avatarSub}>
                    {primaryPartner.isMicOn ? t('Голос включён') : t('Микрофон выкл.')}
                  </Text>
                </View>
              ) : null}

              {/* Self mini camera preview in bottom-right corner */}
              {selfHasVideo && localCallStream ? (
                <View style={styles.selfPreview}>
                  <WebMediaVideo stream={localCallStream} muted mirror />
                </View>
              ) : null}
            </View>
          ) : (
            <View style={styles.waitingBox}>
              {selfHasVideo && localCallStream ? (
                <View style={styles.selfSoloPreview}>
                  <WebMediaVideo stream={localCallStream} muted mirror />
                </View>
              ) : (
                <Text style={styles.waitingHint}>
                  {isHost
                    ? t('Отправьте ссылку партнёру — вход в 1 клик без регистрации')
                    : t('Ожидание хоста в зале...')}
                </Text>
              )}
              {isHost ? (
                <Pressable
                  onPress={onCopyInvite}
                  style={[styles.inviteSmallBtn, { backgroundColor: withAlpha(accentColor, 0.2), borderColor: withAlpha(accentColor, 0.45) }]}>
                  <AppIcon name="link" size={13} color={accentColor} />
                  <Text style={[styles.inviteSmallText, { color: '#F9FAFB' }]}>
                    {t('Скопировать ссылку')}
                  </Text>
                </Pressable>
              ) : null}
            </View>
          )}

          {/* Call Controls + Independent Couple Audio Mixer */}
          <View style={styles.controlsRow}>
            <Pressable
              onPress={onToggleMic}
              style={[
                styles.callBtn,
                isMicOn
                  ? { backgroundColor: withAlpha('#34D399', 0.2), borderColor: 'rgba(52,211,153,0.45)' }
                  : styles.callBtnMuted,
              ]}>
              <AppIcon
                name={isMicOn ? 'mic' : 'micOff'}
                size={15}
                color={isMicOn ? '#34D399' : '#D1D5DB'}
              />
            </Pressable>

            <Pressable
              onPress={onToggleCam}
              style={[
                styles.callBtn,
                isCamOn
                  ? { backgroundColor: withAlpha(accentColor, 0.24), borderColor: withAlpha(accentColor, 0.5) }
                  : styles.callBtnMuted,
              ]}>
              <AppIcon
                name={isCamOn ? 'video' : 'videoOff'}
                size={15}
                color={isCamOn ? accentColor : '#D1D5DB'}
              />
            </Pressable>

            <Pressable
              onPress={() => setMixerOpen((v) => !v)}
              style={[
                styles.callBtn,
                mixerOpen ? { backgroundColor: 'rgba(255,255,255,0.16)' } : styles.callBtnMuted,
              ]}>
              <AppIcon name="filter" size={14} color="#E5E7EB" />
              <Text style={styles.mixerLabel}>{t('Звук')}</Text>
            </Pressable>
          </View>

          {mixerOpen ? (
            <View style={styles.mixerPanel}>
              <VolumeStepBar
                label={t('Голос партнёра')}
                value={partnerVolume}
                color="#34D399"
                onChange={onChangePartnerVolume}
              />
              <VolumeStepBar
                label={t('Громкость фильма')}
                value={movieVolume}
                color={accentColor}
                onChange={onChangeMovieVolume}
              />
            </View>
          ) : null}
        </View>
      )}
    </View>
  );
}

function VolumeStepBar({
  label,
  value,
  color,
  onChange,
}: {
  label: string;
  value: number;
  color: string;
  onChange: (next: number) => void;
}) {
  const steps = [0, 0.25, 0.5, 0.75, 1];
  const pct = Math.round(value * 100);

  return (
    <View style={styles.volBlock}>
      <View style={styles.volHeader}>
        <Text style={styles.volLabel}>{label}</Text>
        <Text style={styles.volPct}>{pct}%</Text>
      </View>
      <View style={styles.volSteps}>
        {steps.map((step) => {
          const active = Math.abs(value - step) < 0.13 || (step > 0 && value >= step);
          return (
            <Pressable
              key={step}
              onPress={() => onChange(step)}
              style={[
                styles.volSegment,
                active
                  ? { backgroundColor: step === 0 && value === 0 ? '#EF4444' : color }
                  : styles.volSegmentIdle,
              ]}>
              <Text style={styles.volSegText}>{Math.round(step * 100)}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    zIndex: 35,
  },
  posTopRight: {
    top: 66,
    right: 18,
  },
  posBottomRight: {
    bottom: 84,
    right: 18,
  },
  posBottomLeft: {
    bottom: 84,
    left: 18,
  },
  posTopLeft: {
    top: 66,
    left: 18,
  },
  hiddenAudio: {
    width: 1,
    height: 1,
    opacity: 0,
    overflow: 'hidden',
  },
  collapsedPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: 'rgba(17, 18, 24, 0.86)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
  },
  collapsedName: {
    color: '#F3F4F6',
    fontSize: 12.5,
    fontWeight: '600',
    maxWidth: 120,
  },
  miniIconBtn: {
    width: 26,
    height: 26,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.07)',
  },
  card: {
    width: 236,
    borderRadius: 16,
    padding: 10,
    gap: 8,
    backgroundColor: 'rgba(15, 16, 22, 0.88)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  partnerBadge: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  statusDot: {
    width: 7,
    height: 7,
    borderRadius: 999,
  },
  partnerName: {
    color: '#F3F4F6',
    fontSize: 12,
    fontWeight: '600',
    flexShrink: 1,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  tinyHeaderBtn: {
    width: 22,
    height: 22,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.06)',
  },
  videoViewport: {
    width: '100%',
    height: 124,
    borderRadius: 10,
    overflow: 'hidden',
    backgroundColor: '#090A0E',
    position: 'relative',
  },
  avatarFallback: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#0D0E14',
  },
  avatarCircle: {
    width: 44,
    height: 44,
    borderRadius: 999,
    borderWidth: 1.5,
    backgroundColor: 'rgba(255,255,255,0.05)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInitial: {
    color: '#F9FAFB',
    fontSize: 17,
    fontWeight: '700',
  },
  avatarSub: {
    color: '#9CA3AF',
    fontSize: 11,
  },
  selfPreview: {
    position: 'absolute',
    right: 6,
    bottom: 6,
    width: 68,
    height: 44,
    borderRadius: 8,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.25)',
    backgroundColor: '#000',
  },
  waitingBox: {
    borderRadius: 10,
    padding: 10,
    gap: 8,
    backgroundColor: 'rgba(255,255,255,0.03)',
    alignItems: 'center',
  },
  selfSoloPreview: {
    width: '100%',
    height: 96,
    borderRadius: 8,
    overflow: 'hidden',
    backgroundColor: '#000',
  },
  waitingHint: {
    color: '#9CA3AF',
    fontSize: 11.5,
    lineHeight: 16,
    textAlign: 'center',
  },
  inviteSmallBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    width: '100%',
    paddingVertical: 7,
    borderRadius: 8,
    borderWidth: 1,
  },
  inviteSmallText: {
    fontSize: 12,
    fontWeight: '600',
  },
  controlsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  callBtn: {
    flex: 1,
    height: 32,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'transparent',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
  },
  callBtnMuted: {
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderColor: 'rgba(255,255,255,0.08)',
  },
  mixerLabel: {
    color: '#E5E7EB',
    fontSize: 11.5,
    fontWeight: '600',
  },
  mixerPanel: {
    paddingTop: 6,
    gap: 8,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.08)',
  },
  volBlock: {
    gap: 4,
  },
  volHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  volLabel: {
    color: '#9CA3AF',
    fontSize: 11,
  },
  volPct: {
    color: '#E5E7EB',
    fontSize: 11,
    fontWeight: '600',
  },
  volSteps: {
    flexDirection: 'row',
    gap: 4,
  },
  volSegment: {
    flex: 1,
    height: 22,
    borderRadius: 5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  volSegmentIdle: {
    backgroundColor: 'rgba(255,255,255,0.07)',
  },
  volSegText: {
    color: '#FFFFFF',
    fontSize: 9.5,
    fontWeight: '700',
  },
});
