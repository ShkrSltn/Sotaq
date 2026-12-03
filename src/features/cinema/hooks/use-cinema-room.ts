import { useCallback, useEffect, useRef, useState } from 'react';
import { Platform } from 'react-native';

import { buildCinemaWsUrl } from '@/features/cinema/cinema-api';
import type {
  CinemaChatMessage,
  CinemaLiveParticipant,
  CinemaPlaybackState,
  CinemaReactionBurst,
  CinemaSignalPayload,
  CinemaSourceType,
} from '@/features/cinema/types';

export type SyncEventMeta = {
  seq: number;
  action: string;
  senderConnId: string;
  receivedAtMs: number;
};

const INITIAL_PLAYBACK: CinemaPlaybackState = {
  sourceType: 'none',
  sourceUrl: '',
  sourceTitle: '',
  isPlaying: false,
  positionSec: 0,
  playbackRate: 1,
  updatedAtMs: 0,
  updatedByName: '',
  streamerConnId: null,
};

type UseCinemaRoomOptions = {
  cinemaToken: string | null;
  initialTitle: string;
  initialAllowGuestControl: boolean;
  isChatOpen: boolean;
};

export function useCinemaRoom({
  cinemaToken,
  initialTitle,
  initialAllowGuestControl,
  isChatOpen,
}: UseCinemaRoomOptions) {
  const [connected, setConnected] = useState(false);
  const [selfConnId, setSelfConnId] = useState<string | null>(null);
  const [roomTitle, setRoomTitle] = useState(initialTitle);
  const [allowGuestControl, setAllowGuestControl] = useState(initialAllowGuestControl);
  const [roomClosed, setRoomClosed] = useState(false);
  const [participants, setParticipants] = useState<CinemaLiveParticipant[]>([]);
  const [playback, setPlayback] = useState<CinemaPlaybackState>(INITIAL_PLAYBACK);
  const [syncMeta, setSyncMeta] = useState<SyncEventMeta>({
    seq: 0,
    action: 'init',
    senderConnId: '',
    receivedAtMs: 0,
  });
  const [chatMessages, setChatMessages] = useState<CinemaChatMessage[]>([]);
  const [unreadChatCount, setUnreadChatCount] = useState(0);
  const [reactions, setReactions] = useState<CinemaReactionBurst[]>([]);

  const wsRef = useRef<WebSocket | null>(null);
  const clockOffsetMsRef = useRef(0);
  const isChatOpenRef = useRef(isChatOpen);
  const signalHandlerRef = useRef<((payload: CinemaSignalPayload) => void) | null>(null);

  useEffect(() => {
    isChatOpenRef.current = isChatOpen;
  }, [isChatOpen]);

  const setSignalHandler = useCallback(
    (handler: ((payload: CinemaSignalPayload) => void) | null) => {
      signalHandlerRef.current = handler;
    },
    [],
  );

  const clearUnreadChat = useCallback(() => {
    setUnreadChatCount(0);
  }, []);

  const sendRaw = useCallback((payload: Record<string, unknown>) => {
    const ws = wsRef.current;
    if (!ws || ws.readyState !== WebSocket.OPEN) return;
    ws.send(JSON.stringify(payload));
  }, []);

  useEffect(() => {
    if (Platform.OS !== 'web' || !cinemaToken) {
      return;
    }

    let cancelled = false;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
    let pingInterval: ReturnType<typeof setInterval> | null = null;
    let attempt = 0;

    function connect() {
      if (cancelled || !cinemaToken) return;
      const wsUrl = buildCinemaWsUrl(cinemaToken);
      const ws = new WebSocket(wsUrl);
      wsRef.current = ws;

      ws.onopen = () => {
        if (cancelled) {
          ws.close();
          return;
        }
        attempt = 0;
        setConnected(true);
        ws.send(JSON.stringify({ type: 'clock:ping', clientSentMs: Date.now() }));

        pingInterval = setInterval(() => {
          if (ws.readyState === WebSocket.OPEN) {
            ws.send(JSON.stringify({ type: 'clock:ping', clientSentMs: Date.now() }));
          }
        }, 15_000);
      };

      ws.onmessage = (event) => {
        if (cancelled || typeof event.data !== 'string') return;
        let msg: Record<string, unknown>;
        try {
          msg = JSON.parse(event.data) as Record<string, unknown>;
        } catch {
          return;
        }

        const msgType = typeof msg.type === 'string' ? msg.type : '';

        if (msgType === 'room:welcome') {
          const myConnId = typeof msg.selfConnId === 'string' ? msg.selfConnId : null;
          setSelfConnId(myConnId);
          if (typeof msg.serverNowMs === 'number') {
            clockOffsetMsRef.current = msg.serverNowMs - Date.now();
          }
          const r = msg.room as { title?: string; allowGuestControl?: boolean } | undefined;
          if (r?.title) setRoomTitle(r.title);
          if (typeof r?.allowGuestControl === 'boolean') {
            setAllowGuestControl(r.allowGuestControl);
          }
          if (Array.isArray(msg.participants)) {
            setParticipants(msg.participants as CinemaLiveParticipant[]);
          }
          if (msg.playback && typeof msg.playback === 'object') {
            setPlayback(msg.playback as CinemaPlaybackState);
            setSyncMeta((prev) => ({
              seq: prev.seq + 1,
              action: 'welcome',
              senderConnId: '',
              receivedAtMs: Date.now(),
            }));
          }
          if (Array.isArray(msg.chatHistory)) {
            setChatMessages(msg.chatHistory as CinemaChatMessage[]);
          }
          return;
        }

        if (msgType === 'clock:pong') {
          const sentMs = typeof msg.clientSentMs === 'number' ? msg.clientSentMs : Date.now();
          const serverNowMs = typeof msg.serverNowMs === 'number' ? msg.serverNowMs : Date.now();
          const rtt = Math.max(0, Date.now() - sentMs);
          clockOffsetMsRef.current = serverNowMs - (sentMs + rtt / 2);
          return;
        }

        if (msgType === 'peer:joined') {
          const p = msg.participant as CinemaLiveParticipant | undefined;
          if (!p) return;
          setParticipants((prev) => {
            const filtered = prev.filter((item) => item.connId !== p.connId);
            return [...filtered, p];
          });
          return;
        }

        if (msgType === 'peer:updated') {
          const p = msg.participant as CinemaLiveParticipant | undefined;
          if (!p) return;
          setParticipants((prev) =>
            prev.map((item) => (item.connId === p.connId ? p : item)),
          );
          return;
        }

        if (msgType === 'peer:left') {
          const leftId = typeof msg.connId === 'string' ? msg.connId : '';
          if (!leftId) return;
          setParticipants((prev) => prev.filter((item) => item.connId !== leftId));
          return;
        }

        if (msgType === 'media:sync') {
          if (msg.playback && typeof msg.playback === 'object') {
            const nextPlayback = msg.playback as CinemaPlaybackState;
            const action = typeof msg.action === 'string' ? msg.action : 'sync';
            const senderConnId = typeof msg.senderConnId === 'string' ? msg.senderConnId : '';
            setPlayback(nextPlayback);
            setSyncMeta((prev) => ({
              seq: prev.seq + 1,
              action,
              senderConnId,
              receivedAtMs: Date.now(),
            }));
          }
          return;
        }

        if (msgType === 'media:source_changed') {
          if (msg.playback && typeof msg.playback === 'object') {
            setPlayback(msg.playback as CinemaPlaybackState);
            setSyncMeta((prev) => ({
              seq: prev.seq + 1,
              action: 'source',
              senderConnId: typeof msg.senderConnId === 'string' ? msg.senderConnId : '',
              receivedAtMs: Date.now(),
            }));
          }
          if (Array.isArray(msg.participants)) {
            setParticipants(msg.participants as CinemaLiveParticipant[]);
          }
          return;
        }

        if (msgType === 'room:settings') {
          if (typeof msg.title === 'string') setRoomTitle(msg.title);
          if (typeof msg.allowGuestControl === 'boolean') {
            setAllowGuestControl(msg.allowGuestControl);
          }
          return;
        }

        if (msgType === 'room:closed') {
          setRoomClosed(true);
          return;
        }

        if (msgType === 'webrtc:signal') {
          const fromConnId = typeof msg.fromConnId === 'string' ? msg.fromConnId : '';
          if (!fromConnId) return;
          signalHandlerRef.current?.({
            fromConnId,
            channel: msg.channel === 'movie' ? 'movie' : 'call',
            description: (msg.description as RTCSessionDescriptionInit | null) ?? null,
            candidate: (msg.candidate as RTCIceCandidateInit | null) ?? null,
            streamStop: msg.streamStop === true,
          });
          return;
        }

        if (msgType === 'chat:message') {
          const entry = msg.message as CinemaChatMessage | undefined;
          if (!entry) return;
          setChatMessages((prev) => [...prev.slice(-79), entry]);
          if (!isChatOpenRef.current) {
            setUnreadChatCount((c) => c + 1);
          }
          return;
        }

        if (msgType === 'reaction:burst') {
          const burst: CinemaReactionBurst = {
            id: typeof msg.id === 'string' ? msg.id : `${Date.now()}_${Math.random()}`,
            senderConnId: typeof msg.senderConnId === 'string' ? msg.senderConnId : '',
            senderName: typeof msg.senderName === 'string' ? msg.senderName : '',
            emoji: typeof msg.emoji === 'string' ? msg.emoji : '❤️',
            xSeed: typeof msg.xSeed === 'number' ? msg.xSeed : 0.5,
          };
          setReactions((prev) => [...prev.slice(-18), burst]);
          setTimeout(() => {
            setReactions((prev) => prev.filter((r) => r.id !== burst.id));
          }, 3400);
        }
      };

      ws.onclose = () => {
        if (pingInterval) {
          clearInterval(pingInterval);
          pingInterval = null;
        }
        setConnected(false);
        if (cancelled) return;
        const delay = Math.min(6000, 800 * Math.pow(1.6, attempt));
        attempt += 1;
        reconnectTimer = setTimeout(connect, delay);
      };

      ws.onerror = () => {
        // onclose handles retry
      };
    }

    connect();

    return () => {
      cancelled = true;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      if (pingInterval) clearInterval(pingInterval);
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }
    };
  }, [cinemaToken]);

  const computeTargetPositionSec = useCallback((state: CinemaPlaybackState): number => {
    if (!state.isPlaying || state.updatedAtMs <= 0) {
      return Math.max(0, state.positionSec);
    }
    const estimatedServerNow = Date.now() + clockOffsetMsRef.current;
    const elapsedSec = Math.max(0, (estimatedServerNow - state.updatedAtMs) / 1000);
    return Math.max(0, state.positionSec + elapsedSec * state.playbackRate);
  }, []);

  const sendMediaState = useCallback(
    (
      action: 'play' | 'pause' | 'seek' | 'rate' | 'heartbeat',
      patch: {
        isPlaying: boolean;
        positionSec: number;
        playbackRate?: number;
      },
    ) => {
      sendRaw({
        type: 'media:state',
        action,
        isPlaying: patch.isPlaying,
        positionSec: patch.positionSec,
        playbackRate: patch.playbackRate ?? 1,
      });
    },
    [sendRaw],
  );

  const changeSource = useCallback(
    (sourceType: CinemaSourceType, sourceUrl: string, sourceTitle = '') => {
      sendRaw({
        type: 'media:source',
        sourceType,
        sourceUrl,
        sourceTitle,
      });
    },
    [sendRaw],
  );

  const sendMediaFlags = useCallback(
    (flags: { isMicOn?: boolean; isCamOn?: boolean; isScreenSharing?: boolean }) => {
      sendRaw({
        type: 'peer:media_flags',
        ...flags,
      });
    },
    [sendRaw],
  );

  const sendSignal = useCallback(
    (payload: {
      targetConnId: string;
      channel: 'call' | 'movie';
      description?: RTCSessionDescriptionInit | null;
      candidate?: RTCIceCandidateInit | null;
      streamStop?: boolean;
    }) => {
      sendRaw({
        type: 'webrtc:signal',
        ...payload,
      });
    },
    [sendRaw],
  );

  const sendChat = useCallback(
    (text: string) => {
      const trimmed = text.trim();
      if (!trimmed) return;
      sendRaw({ type: 'chat:send', text: trimmed });
    },
    [sendRaw],
  );

  const sendReaction = useCallback(
    (emoji: string) => {
      sendRaw({ type: 'reaction:send', emoji });
    },
    [sendRaw],
  );

  return {
    connected,
    selfConnId,
    roomTitle,
    allowGuestControl,
    roomClosed,
    participants,
    playback,
    syncMeta,
    chatMessages,
    unreadChatCount,
    clearUnreadChat,
    reactions,
    computeTargetPositionSec,
    sendMediaState,
    changeSource,
    sendMediaFlags,
    sendSignal,
    setSignalHandler,
    sendChat,
    sendReaction,
  };
}
