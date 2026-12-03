import { useCallback, useEffect, useRef, useState } from 'react';
import { Platform } from 'react-native';

import type {
  CinemaLiveParticipant,
  CinemaSignalPayload,
  CinemaSourceType,
  IceServerConfig,
} from '@/features/cinema/types';
import { t } from '@/i18n';

type PeerSlot = {
  pc: RTCPeerConnection;
  inboundStream: MediaStream;
  makingOffer: boolean;
  ignoreOffer: boolean;
  isSettingRemoteAnswerPending: boolean;
  queuedCandidates: RTCIceCandidateInit[];
};

type UseCinemaWebRtcOptions = {
  selfConnId: string | null;
  participants: CinemaLiveParticipant[];
  iceServers: IceServerConfig[];
  streamerConnId: string | null;
  sendSignal: (payload: {
    targetConnId: string;
    channel: 'call' | 'movie';
    description?: RTCSessionDescriptionInit | null;
    candidate?: RTCIceCandidateInit | null;
    streamStop?: boolean;
  }) => void;
  setSignalHandler: (handler: ((payload: CinemaSignalPayload) => void) | null) => void;
  sendMediaFlags: (flags: {
    isMicOn?: boolean;
    isCamOn?: boolean;
    isScreenSharing?: boolean;
  }) => void;
  changeSource: (sourceType: CinemaSourceType, sourceUrl: string, sourceTitle?: string) => void;
  onNotice?: (message: string) => void;
};

// Boost video bitrate for crisp 1080p movie streaming
function boostMovieVideoSender(sender: RTCRtpSender) {
  try {
    const params = sender.getParameters();
    if (!params.encodings || params.encodings.length === 0) {
      params.encodings = [{}];
    }
    params.encodings[0].maxBitrate = 5_000_000; // 5 Mbps
    params.encodings[0].maxFramerate = 60;
    (params as RTCRtpSendParameters & { degradationPreference?: string }).degradationPreference =
      'maintain-resolution';
    void sender.setParameters(params).catch(() => {});
  } catch {
    // Ignore browser parameter differences
  }
}

function boostMovieAudioSender(sender: RTCRtpSender) {
  try {
    const params = sender.getParameters();
    if (!params.encodings || params.encodings.length === 0) {
      params.encodings = [{}];
    }
    params.encodings[0].maxBitrate = 160_000; // 160 kbps high-clarity stereo audio
    void sender.setParameters(params).catch(() => {});
  } catch {
    // Ignore browser parameter differences
  }
}

export function useCinemaWebRtc({
  selfConnId,
  participants,
  iceServers,
  streamerConnId,
  sendSignal,
  setSignalHandler,
  sendMediaFlags,
  changeSource,
  onNotice,
}: UseCinemaWebRtcOptions) {
  const [isMicOn, setIsMicOn] = useState(false);
  const [isCamOn, setIsCamOn] = useState(false);
  const [localCallStream, setLocalCallStream] = useState<MediaStream | null>(null);
  const [remoteCallStreams, setRemoteCallStreams] = useState<Record<string, MediaStream>>({});

  const [localMovieStream, setLocalMovieStream] = useState<MediaStream | null>(null);
  const [remoteMovieStream, setRemoteMovieStream] = useState<MediaStream | null>(null);
  const [screenAudioMissing, setScreenAudioMissing] = useState(false);

  const callPeersRef = useRef<Map<string, PeerSlot>>(new Map());
  const moviePeersRef = useRef<Map<string, PeerSlot>>(new Map());
  const localCallStreamRef = useRef<MediaStream | null>(null);
  const localMovieStreamRef = useRef<MediaStream | null>(null);
  const hiddenCaptureVideoRef = useRef<HTMLVideoElement | null>(null);
  const hiddenCaptureUrlRef = useRef<string | null>(null);

  const selfConnIdRef = useRef<string | null>(selfConnId);
  const iceServersRef = useRef<IceServerConfig[]>(iceServers);
  useEffect(() => {
    selfConnIdRef.current = selfConnId;
  }, [selfConnId]);
  useEffect(() => {
    iceServersRef.current = iceServers;
  }, [iceServers]);

  const createPeerSlot = useCallback(
    (peerConnId: string, channel: 'call' | 'movie'): PeerSlot => {
      const map = channel === 'call' ? callPeersRef.current : moviePeersRef.current;
      const existing = map.get(peerConnId);
      if (existing) return existing;

      const pc = new RTCPeerConnection({
        iceServers: iceServersRef.current.length > 0
          ? (iceServersRef.current as RTCIceServer[])
          : [{ urls: 'stun:stun.l.google.com:19302' }],
      });

      const slot: PeerSlot = {
        pc,
        inboundStream: new MediaStream(),
        makingOffer: false,
        ignoreOffer: false,
        isSettingRemoteAnswerPending: false,
        queuedCandidates: [],
      };

      pc.onicecandidate = (event) => {
        if (event.candidate) {
          sendSignal({
            targetConnId: peerConnId,
            channel,
            candidate: event.candidate.toJSON(),
          });
        }
      };

      pc.onnegotiationneeded = async () => {
        try {
          slot.makingOffer = true;
          await pc.setLocalDescription();
          if (pc.localDescription) {
            sendSignal({
              targetConnId: peerConnId,
              channel,
              description: pc.localDescription,
            });
          }
        } catch (err) {
          console.warn(`[Cinema WebRTC ${channel}] negotiation error`, err);
        } finally {
          slot.makingOffer = false;
        }
      };

      pc.ontrack = (event) => {
        event.track.enabled = true;

        // Accumulate both video + audio tracks reliably even when ontrack fires separately per track!
        for (const existing of slot.inboundStream.getTracks()) {
          if (
            existing.id === event.track.id ||
            existing.kind === event.track.kind ||
            existing.readyState === 'ended'
          ) {
            slot.inboundStream.removeTrack(existing);
          }
        }
        slot.inboundStream.addTrack(event.track);

        // Always create a new MediaStream reference so React re-renders and updates <video>.srcObject!
        const freshStream = new MediaStream(slot.inboundStream.getTracks());
        if (channel === 'call') {
          setRemoteCallStreams((prev) => ({
            ...prev,
            [peerConnId]: freshStream,
          }));
        } else {
          setRemoteMovieStream(freshStream);
        }
      };

      pc.onconnectionstatechange = () => {
        if (pc.connectionState === 'failed') {
          try {
            pc.restartIce();
          } catch {
            // Ignore
          }
        }
      };

      // Attach any already-active local tracks immediately
      if (channel === 'call' && localCallStreamRef.current) {
        for (const track of localCallStreamRef.current.getTracks()) {
          pc.addTrack(track, localCallStreamRef.current);
        }
      }

      if (channel === 'movie' && localMovieStreamRef.current) {
        for (const track of localMovieStreamRef.current.getTracks()) {
          const sender = pc.addTrack(track, localMovieStreamRef.current);
          if (track.kind === 'video') {
            boostMovieVideoSender(sender);
          } else if (track.kind === 'audio') {
            boostMovieAudioSender(sender);
          }
        }
      }

      map.set(peerConnId, slot);
      return slot;
    },
    [sendSignal],
  );

  // Subscribe to WebSocket signaling events using Perfect Negotiation
  useEffect(() => {
    if (Platform.OS !== 'web') return;

    const handleSignal = async (payload: CinemaSignalPayload) => {
      const myId = selfConnIdRef.current;
      if (!myId) return;

      const { fromConnId, channel, description, candidate, streamStop } = payload;

      if (channel === 'movie' && streamStop) {
        const movieSlot = moviePeersRef.current.get(fromConnId);
        if (movieSlot) {
          movieSlot.pc.close();
          moviePeersRef.current.delete(fromConnId);
        }
        setRemoteMovieStream(null);
        return;
      }

      const slot = createPeerSlot(fromConnId, channel);
      const { pc } = slot;
      const polite = myId < fromConnId;

      try {
        if (description) {
          const readyForOffer =
            !slot.makingOffer &&
            (pc.signalingState === 'stable' || slot.isSettingRemoteAnswerPending);
          const offerCollision = description.type === 'offer' && !readyForOffer;

          slot.ignoreOffer = !polite && offerCollision;
          if (slot.ignoreOffer) {
            return;
          }

          slot.isSettingRemoteAnswerPending = description.type === 'answer';
          await pc.setRemoteDescription(description);
          slot.isSettingRemoteAnswerPending = false;

          // Flush any ICE candidates that arrived before remoteDescription was ready
          if (slot.queuedCandidates.length > 0) {
            const pending = slot.queuedCandidates.splice(0, slot.queuedCandidates.length);
            for (const cand of pending) {
              await pc.addIceCandidate(cand).catch(() => {});
            }
          }

          if (description.type === 'offer') {
            await pc.setLocalDescription();
            if (pc.localDescription) {
              sendSignal({
                targetConnId: fromConnId,
                channel,
                description: pc.localDescription,
              });
            }
          }
        } else if (candidate) {
          try {
            if (pc.remoteDescription && pc.remoteDescription.type) {
              await pc.addIceCandidate(candidate);
            } else {
              slot.queuedCandidates.push(candidate);
            }
          } catch (err) {
            if (!slot.ignoreOffer) {
              console.warn(`[Cinema WebRTC ${channel}] ICE candidate error`, err);
            }
          }
        }
      } catch (err) {
        slot.isSettingRemoteAnswerPending = false;
        console.warn(`[Cinema WebRTC ${channel}] signal handling error`, err);
      }
    };

    setSignalHandler(handleSignal);
    return () => {
      setSignalHandler(null);
    };
  }, [createPeerSlot, sendSignal, setSignalHandler]);

  // Keep peer connections synchronized with current room participants
  useEffect(() => {
    if (Platform.OS !== 'web' || !selfConnId) return;

    const remoteIds = new Set(
      participants.filter((p) => p.connId !== selfConnId).map((p) => p.connId),
    );

    // Tear down disconnected peers
    for (const [peerId, slot] of callPeersRef.current) {
      if (!remoteIds.has(peerId)) {
        slot.pc.close();
        callPeersRef.current.delete(peerId);
        setRemoteCallStreams((prev) => {
          if (!(peerId in prev)) return prev;
          const copy = { ...prev };
          delete copy[peerId];
          return copy;
        });
      }
    }

    for (const [peerId, slot] of moviePeersRef.current) {
      if (!remoteIds.has(peerId)) {
        slot.pc.close();
        moviePeersRef.current.delete(peerId);
      }
    }

    // If we have active call media, ensure every remote participant has a call PeerConnection
    if (localCallStreamRef.current) {
      for (const peerId of remoteIds) {
        createPeerSlot(peerId, 'call');
      }
    }

    // If we are currently streaming a movie (screen share or local file), connect to every newly joined viewer!
    if (localMovieStreamRef.current && streamerConnId === selfConnId) {
      for (const peerId of remoteIds) {
        createPeerSlot(peerId, 'movie');
      }
    }
  }, [createPeerSlot, participants, selfConnId, streamerConnId]);

  // Clear remote movie stream if no one is streaming anymore
  useEffect(() => {
    if (!streamerConnId || streamerConnId === selfConnId) {
      for (const slot of moviePeersRef.current.values()) {
        if (!localMovieStreamRef.current) {
          slot.pc.close();
        }
      }
      if (!localMovieStreamRef.current) {
        moviePeersRef.current.clear();
      }
    }
  }, [selfConnId, streamerConnId]);

  // Full cleanup on unmount
  useEffect(() => {
    const callPeers = callPeersRef.current;
    const moviePeers = moviePeersRef.current;
    return () => {
      for (const slot of callPeers.values()) slot.pc.close();
      callPeers.clear();
      for (const slot of moviePeers.values()) slot.pc.close();
      moviePeers.clear();

      if (localCallStreamRef.current) {
        for (const tr of localCallStreamRef.current.getTracks()) tr.stop();
        localCallStreamRef.current = null;
      }
      if (localMovieStreamRef.current) {
        for (const tr of localMovieStreamRef.current.getTracks()) tr.stop();
        localMovieStreamRef.current = null;
      }
      if (hiddenCaptureVideoRef.current) {
        hiddenCaptureVideoRef.current.pause();
        hiddenCaptureVideoRef.current.src = '';
        hiddenCaptureVideoRef.current = null;
      }
      if (hiddenCaptureUrlRef.current) {
        URL.revokeObjectURL(hiddenCaptureUrlRef.current);
        hiddenCaptureUrlRef.current = null;
      }
    };
  }, []);

  const syncCallTracksToPeers = useCallback(
    (stream: MediaStream) => {
      if (!selfConnIdRef.current) return;
      const remotes = participants.filter((p) => p.connId !== selfConnIdRef.current);
      for (const remote of remotes) {
        const slot = createPeerSlot(remote.connId, 'call');
        const senders = slot.pc.getSenders();
        for (const track of stream.getTracks()) {
          const existingSameKind = senders.find((s) => s.track?.kind === track.kind);
          if (existingSameKind) {
            void existingSameKind.replaceTrack(track);
          } else {
            slot.pc.addTrack(track, stream);
          }
        }
      }
    },
    [createPeerSlot, participants],
  );

  const toggleMic = useCallback(async () => {
    if (Platform.OS !== 'web' || typeof navigator === 'undefined') return;
    try {
      const current = localCallStreamRef.current;
      const existingAudio = current?.getAudioTracks()[0];

      if (existingAudio) {
        const nextEnabled = !existingAudio.enabled;
        existingAudio.enabled = nextEnabled;
        setIsMicOn(nextEnabled);
        sendMediaFlags({ isMicOn: nextEnabled });
        return;
      }

      const audioStream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
        video: false,
      });

      const audioTrack = audioStream.getAudioTracks()[0];
      if (!audioTrack) return;

      const combined = current ? new MediaStream([...current.getTracks(), audioTrack]) : audioStream;
      localCallStreamRef.current = combined;
      setLocalCallStream(combined);
      setIsMicOn(true);
      sendMediaFlags({ isMicOn: true });
      syncCallTracksToPeers(combined);
    } catch {
      onNotice?.(t('Не удалось получить доступ к микрофону. Проверьте разрешения браузера.'));
    }
  }, [onNotice, sendMediaFlags, syncCallTracksToPeers]);

  const toggleCam = useCallback(async () => {
    if (Platform.OS !== 'web' || typeof navigator === 'undefined') return;
    try {
      const current = localCallStreamRef.current;
      const existingVideo = current?.getVideoTracks()[0];

      if (existingVideo) {
        if (existingVideo.enabled) {
          // Stop camera hardware light when turning camera off!
          existingVideo.stop();
          current?.removeTrack(existingVideo);
          for (const slot of callPeersRef.current.values()) {
            const vSender = slot.pc.getSenders().find((s) => s.track?.kind === 'video');
            if (vSender) {
              slot.pc.removeTrack(vSender);
            }
          }
          const updated = current ? new MediaStream(current.getTracks()) : null;
          localCallStreamRef.current = updated;
          setLocalCallStream(updated);
          setIsCamOn(false);
          sendMediaFlags({ isCamOn: false });
          return;
        }
      }

      const camStream = await navigator.mediaDevices.getUserMedia({
        video: {
          width: { ideal: 640 },
          height: { ideal: 360 },
          frameRate: { ideal: 24 },
          facingMode: 'user',
        },
        audio: false,
      });

      const videoTrack = camStream.getVideoTracks()[0];
      if (!videoTrack) return;

      const combined = current
        ? new MediaStream([...current.getAudioTracks(), videoTrack])
        : camStream;
      localCallStreamRef.current = combined;
      setLocalCallStream(combined);
      setIsCamOn(true);
      sendMediaFlags({ isCamOn: true });
      syncCallTracksToPeers(combined);
    } catch {
      onNotice?.(t('Не удалось включить камеру. Проверьте разрешения браузера.'));
    }
  }, [onNotice, sendMediaFlags, syncCallTracksToPeers]);

  const stopMovieStream = useCallback(
    (notifyRoom = true) => {
      if (localMovieStreamRef.current) {
        for (const tr of localMovieStreamRef.current.getTracks()) {
          tr.onended = null;
          tr.stop();
        }
        localMovieStreamRef.current = null;
      }
      setLocalMovieStream(null);
      setScreenAudioMissing(false);

      if (hiddenCaptureVideoRef.current) {
        hiddenCaptureVideoRef.current.pause();
        hiddenCaptureVideoRef.current.src = '';
        hiddenCaptureVideoRef.current = null;
      }
      if (hiddenCaptureUrlRef.current) {
        URL.revokeObjectURL(hiddenCaptureUrlRef.current);
        hiddenCaptureUrlRef.current = null;
      }

      for (const [peerId, slot] of moviePeersRef.current) {
        sendSignal({
          targetConnId: peerId,
          channel: 'movie',
          streamStop: true,
        });
        slot.pc.close();
      }
      moviePeersRef.current.clear();

      if (notifyRoom) {
        sendMediaFlags({ isScreenSharing: false });
        changeSource('none', '', '');
      }
    },
    [changeSource, sendMediaFlags, sendSignal],
  );

  const publishMovieStream = useCallback(
    (stream: MediaStream, sourceType: 'screen' | 'local_stream', title: string) => {
      // Tear down any previous movie peer connections cleanly
      for (const [, slot] of moviePeersRef.current) {
        slot.pc.close();
      }
      moviePeersRef.current.clear();

      localMovieStreamRef.current = stream;
      setLocalMovieStream(stream);

      changeSource(sourceType, '', title);
      sendMediaFlags({ isScreenSharing: true });

      const myId = selfConnIdRef.current;
      if (myId) {
        const remotes = participants.filter((p) => p.connId !== myId);
        for (const remote of remotes) {
          createPeerSlot(remote.connId, 'movie');
        }
      }

      const primaryVideoTrack = stream.getVideoTracks()[0];
      if (primaryVideoTrack) {
        primaryVideoTrack.onended = () => {
          stopMovieStream(true);
        };
      }
    },
    [changeSource, createPeerSlot, participants, sendMediaFlags, stopMovieStream],
  );

  const startScreenShare = useCallback(async (): Promise<boolean> => {
    if (
      Platform.OS !== 'web' ||
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices?.getDisplayMedia
    ) {
      onNotice?.(t('Демонстрация экрана поддерживается в настольных браузерах (Chrome, Edge, Safari, Firefox).'));
      return false;
    }

    try {
      const displayConstraints = {
        video: {
          width: { ideal: 1920, max: 1920 },
          height: { ideal: 1080, max: 1080 },
          frameRate: { ideal: 30, max: 60 },
        },
        audio: true,
        // Chromium hints: enable macOS/Windows system audio & tab audio toggle, avoid mirroring current tab
        systemAudio: 'include',
        surfaceSwitching: 'include',
        selfBrowserSurface: 'exclude',
      } as DisplayMediaStreamOptions;

      const displayStream = await navigator.mediaDevices.getDisplayMedia(displayConstraints);

      const audioTracks = displayStream.getAudioTracks();
      for (const aTrack of audioTracks) {
        aTrack.enabled = true;
        void aTrack
          .applyConstraints({
            echoCancellation: false,
            noiseSuppression: false,
            autoGainControl: false,
          })
          .catch(() => {});
      }

      const hasAudio = audioTracks.length > 0;
      setScreenAudioMissing(!hasAudio);
      if (!hasAudio) {
        onNotice?.(
          t('Трансляция запущена без звука! На Mac при шаринге «Окна» браузер не передаёт звук — выберите «Вкладку браузера» и включите тумблер «Поделиться аудио вкладки».'),
        );
      }

      publishMovieStream(displayStream, 'screen', t('Демонстрация экрана'));
      return true;
    } catch {
      return false;
    }
  }, [onNotice, publishMovieStream]);

  const attachStreamFromVideoElement = useCallback(
    (videoEl: HTMLVideoElement, fileName: string): boolean => {
      // Ensure element is not muted locally so captureStream() captures full audio
      videoEl.muted = false;
      const anyVideo = videoEl as HTMLVideoElement & {
        captureStream?: () => MediaStream;
        mozCaptureStream?: () => MediaStream;
      };
      const stream =
        typeof anyVideo.captureStream === 'function'
          ? anyVideo.captureStream()
          : typeof anyVideo.mozCaptureStream === 'function'
            ? anyVideo.mozCaptureStream()
            : null;

      if (!stream) {
        onNotice?.(t('Ваш браузер не поддерживает прямой захват потока из файла. Используйте демонстрацию вкладки или режим локального синка.'));
        return false;
      }

      for (const tr of stream.getAudioTracks()) {
        tr.enabled = true;
      }

      const hasFileAudio = stream.getAudioTracks().length > 0;
      setScreenAudioMissing(!hasFileAudio);
      if (!hasFileAudio) {
        onNotice?.(
          t('В этом файле браузер не распознал аудиодорожку (часто бывает у .MKV с кодеком AC3/DTS). Откройте файл в MP4 или запустите через VLC + демонстрацию экрана.'),
        );
      }

      publishMovieStream(stream, 'local_stream', fileName);
      return true;
    },
    [onNotice, publishMovieStream],
  );

  const stopAllMedia = useCallback(() => {
    stopMovieStream(false);
    for (const slot of callPeersRef.current.values()) slot.pc.close();
    callPeersRef.current.clear();
    if (localCallStreamRef.current) {
      for (const tr of localCallStreamRef.current.getTracks()) tr.stop();
      localCallStreamRef.current = null;
    }
    setLocalCallStream(null);
    setRemoteCallStreams({});
    setRemoteMovieStream(null);
    setIsMicOn(false);
    setIsCamOn(false);
  }, [stopMovieStream]);

  const effectiveRemoteMovieStream =
    streamerConnId && streamerConnId !== selfConnId ? remoteMovieStream : null;

  return {
    isMicOn,
    isCamOn,
    localCallStream,
    remoteCallStreams,
    localMovieStream,
    remoteMovieStream: effectiveRemoteMovieStream,
    screenAudioMissing,
    toggleMic,
    toggleCam,
    startScreenShare,
    attachStreamFromVideoElement,
    stopMovieStream,
    stopAllMedia,
  };
}
