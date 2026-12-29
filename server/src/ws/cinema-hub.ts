import type { IncomingMessage } from 'node:http';
import type { Duplex } from 'node:stream';
import { eq } from 'drizzle-orm';

import { db } from '../db/index.js';
import { cinemaRooms } from '../db/schema.js';
import { type CinemaParticipantRole, verifyCinemaToken } from '../lib/cinema-token.js';
import { createId, nowIso } from '../lib/id.js';
import { acceptWebSocketUpgrade, type MiniWebSocket, rejectUpgrade } from './mini-ws.js';

export type CinemaSourceType =
  | 'none'
  | 'screen'
  | 'direct_url'
  | 'youtube'
  | 'embed'
  | 'local_stream'
  | 'local_sync';

export type LiveParticipant = {
  connId: string;
  participantId: string;
  displayName: string;
  role: CinemaParticipantRole;
  isMicOn: boolean;
  isCamOn: boolean;
  isScreenSharing: boolean;
  joinedAtMs: number;
  ws: MiniWebSocket;
};

export type LivePlaybackState = {
  sourceType: CinemaSourceType;
  sourceUrl: string;
  sourceTitle: string;
  isPlaying: boolean;
  positionSec: number;
  playbackRate: number;
  updatedAtMs: number;
  updatedByName: string;
  streamerConnId: string | null;
};

export type LiveChatMessage = {
  id: string;
  senderConnId: string;
  senderName: string;
  senderRole: CinemaParticipantRole;
  text: string;
  createdAtMs: number;
};

type LiveRoom = {
  roomId: string;
  roomCode: string;
  title: string;
  allowGuestControl: boolean;
  participants: Map<string, LiveParticipant>;
  playback: LivePlaybackState;
  chatHistory: LiveChatMessage[];
};

const liveRooms = new Map<string, LiveRoom>();
const MAX_CHAT_HISTORY = 80;
const ALLOWED_SOURCE_TYPES = new Set<CinemaSourceType>([
  'none',
  'screen',
  'direct_url',
  'youtube',
  'embed',
  'local_stream',
  'local_sync',
]);

function serializeParticipant(p: LiveParticipant) {
  return {
    connId: p.connId,
    participantId: p.participantId,
    displayName: p.displayName,
    role: p.role,
    isMicOn: p.isMicOn,
    isCamOn: p.isCamOn,
    isScreenSharing: p.isScreenSharing,
    joinedAtMs: p.joinedAtMs,
  };
}

function broadcast(room: LiveRoom, message: Record<string, unknown>, excludeConnId?: string) {
  const raw = JSON.stringify(message);
  for (const [connId, participant] of room.participants) {
    if (excludeConnId && connId === excludeConnId) continue;
    participant.ws.send(raw);
  }
}

export function getRoomLiveStats(roomCode: string): {
  onlineCount: number;
  participants: { displayName: string; role: CinemaParticipantRole }[];
  isPlaying: boolean;
  sourceType: CinemaSourceType;
} {
  const room = liveRooms.get(roomCode.toUpperCase());
  if (!room) {
    return { onlineCount: 0, participants: [], isPlaying: false, sourceType: 'none' };
  }
  return {
    onlineCount: room.participants.size,
    participants: Array.from(room.participants.values()).map((p) => ({
      displayName: p.displayName,
      role: p.role,
    })),
    isPlaying: room.playback.isPlaying,
    sourceType: room.playback.sourceType,
  };
}

export function notifyRoomSettingsUpdated(
  roomCode: string,
  patch: { title?: string; allowGuestControl?: boolean },
): void {
  const room = liveRooms.get(roomCode.toUpperCase());
  if (!room) return;
  if (typeof patch.title === 'string') {
    room.title = patch.title;
  }
  if (typeof patch.allowGuestControl === 'boolean') {
    room.allowGuestControl = patch.allowGuestControl;
  }
  broadcast(room, {
    type: 'room:settings',
    title: room.title,
    allowGuestControl: room.allowGuestControl,
  });
}

export function closeLiveRoom(roomCode: string): void {
  const code = roomCode.toUpperCase();
  const room = liveRooms.get(code);
  if (!room) return;
  broadcast(room, { type: 'room:closed' });
  for (const participant of room.participants.values()) {
    participant.ws.close(1000, 'Room closed');
  }
  liveRooms.delete(code);
}

async function ensureLiveRoom(roomCode: string): Promise<LiveRoom | null> {
  const code = roomCode.toUpperCase();
  const existing = liveRooms.get(code);
  if (existing) return existing;

  const [row] = await db
    .select()
    .from(cinemaRooms)
    .where(eq(cinemaRooms.code, code))
    .limit(1);

  if (!row || !row.isActive) {
    return null;
  }

  const sourceType = ALLOWED_SOURCE_TYPES.has(row.sourceType as CinemaSourceType)
    ? (row.sourceType as CinemaSourceType)
    : 'none';

  const created: LiveRoom = {
    roomId: row.id,
    roomCode: row.code,
    title: row.title,
    allowGuestControl: row.allowGuestControl,
    participants: new Map(),
    playback: {
      sourceType,
      sourceUrl: row.sourceUrl,
      sourceTitle: '',
      isPlaying: false,
      positionSec: 0,
      playbackRate: 1,
      updatedAtMs: Date.now(),
      updatedByName: '',
      streamerConnId: null,
    },
    chatHistory: [],
  };

  liveRooms.set(code, created);
  return created;
}

function canControlMedia(room: LiveRoom, participant: LiveParticipant): boolean {
  return participant.role === 'host' || room.allowGuestControl;
}

function computeEffectivePositionSec(playback: LivePlaybackState): number {
  if (!playback.isPlaying) {
    return playback.positionSec;
  }
  const elapsedSec = Math.max(0, (Date.now() - playback.updatedAtMs) / 1000);
  return playback.positionSec + elapsedSec * playback.playbackRate;
}

export function attachCinemaWebSocket(server: {
  on(
    event: 'upgrade',
    listener: (req: IncomingMessage, socket: Duplex, head: Buffer) => void,
  ): unknown;
}): void {
  server.on('upgrade', async (req: IncomingMessage, socket: Duplex, head: Buffer) => {
    // Node removes its own error handler on upgrade; an unhandled socket error would crash the process
    socket.on('error', () => socket.destroy());

    try {
      const host = req.headers.host || 'localhost';
      const url = new URL(req.url || '/', `http://${host}`);

      if (url.pathname !== '/api/v1/cinema/ws') {
        rejectUpgrade(socket, 404, 'Not Found');
        return;
      }

      const token = url.searchParams.get('token')?.trim() ?? '';
      if (!token) {
        rejectUpgrade(socket, 401, 'Unauthorized');
        return;
      }

      const claims = await verifyCinemaToken(token);
      if (!claims) {
        rejectUpgrade(socket, 401, 'Invalid token');
        return;
      }

      const room = await ensureLiveRoom(claims.roomCode);
      if (!room || room.roomId !== claims.roomId) {
        rejectUpgrade(socket, 404, 'Room closed or not found');
        return;
      }

      // The client may have disconnected while we were waiting for the database
      if (socket.destroyed) return;

      const ws = acceptWebSocketUpgrade(req, socket, head);
      if (!ws) return;

      const connId = createId();
      const participant: LiveParticipant = {
        connId,
        participantId: claims.participantId,
        displayName: claims.displayName,
        role: claims.role,
        isMicOn: false,
        isCamOn: false,
        isScreenSharing: false,
        joinedAtMs: Date.now(),
        ws,
      };

      room.participants.set(connId, participant);

      // Snapshot current playback position accurately for the newly joined viewer
      const snapshotPosition = computeEffectivePositionSec(room.playback);
      room.playback.positionSec = snapshotPosition;
      room.playback.updatedAtMs = Date.now();

      ws.send({
        type: 'room:welcome',
        selfConnId: connId,
        serverNowMs: Date.now(),
        room: {
          roomId: room.roomId,
          roomCode: room.roomCode,
          title: room.title,
          allowGuestControl: room.allowGuestControl,
        },
        participants: Array.from(room.participants.values()).map(serializeParticipant),
        playback: room.playback,
        chatHistory: room.chatHistory,
      });

      broadcast(
        room,
        {
          type: 'peer:joined',
          participant: serializeParticipant(participant),
        },
        connId,
      );

      ws.onMessage = (raw) => {
        let msg: Record<string, unknown>;
        try {
          msg = JSON.parse(raw) as Record<string, unknown>;
        } catch {
          return;
        }

        const msgType = typeof msg.type === 'string' ? msg.type : '';

        if (msgType === 'clock:ping') {
          ws.send({
            type: 'clock:pong',
            clientSentMs: typeof msg.clientSentMs === 'number' ? msg.clientSentMs : Date.now(),
            serverNowMs: Date.now(),
          });
          return;
        }

        if (msgType === 'media:state') {
          if (!canControlMedia(room, participant)) return;
          const action = typeof msg.action === 'string' ? msg.action : 'sync';
          const isPlaying =
            typeof msg.isPlaying === 'boolean' ? msg.isPlaying : room.playback.isPlaying;
          const positionSec =
            typeof msg.positionSec === 'number' && Number.isFinite(msg.positionSec)
              ? Math.max(0, msg.positionSec)
              : computeEffectivePositionSec(room.playback);
          const playbackRate =
            typeof msg.playbackRate === 'number' &&
            msg.playbackRate >= 0.25 &&
            msg.playbackRate <= 2
              ? msg.playbackRate
              : room.playback.playbackRate;

          room.playback = {
            ...room.playback,
            isPlaying,
            positionSec,
            playbackRate,
            updatedAtMs: Date.now(),
            updatedByName: participant.displayName,
          };

          broadcast(
            room,
            {
              type: 'media:sync',
              action,
              senderConnId: connId,
              playback: room.playback,
            },
            action === 'heartbeat' ? connId : undefined,
          );
          return;
        }

        if (msgType === 'media:source') {
          if (!canControlMedia(room, participant)) return;
          const rawSourceType = typeof msg.sourceType === 'string' ? msg.sourceType : 'none';
          const sourceType = ALLOWED_SOURCE_TYPES.has(rawSourceType as CinemaSourceType)
            ? (rawSourceType as CinemaSourceType)
            : 'none';
          const sourceUrl =
            typeof msg.sourceUrl === 'string' ? msg.sourceUrl.trim().slice(0, 2048) : '';
          const sourceTitle =
            typeof msg.sourceTitle === 'string' ? msg.sourceTitle.trim().slice(0, 200) : '';

          const isWebRtcMovie = sourceType === 'screen' || sourceType === 'local_stream';
          participant.isScreenSharing = isWebRtcMovie;
          if (isWebRtcMovie) {
            for (const [otherId, other] of room.participants) {
              if (otherId !== connId) {
                other.isScreenSharing = false;
              }
            }
          }

          room.playback = {
            sourceType,
            sourceUrl: isWebRtcMovie ? '' : sourceUrl,
            sourceTitle,
            isPlaying: isWebRtcMovie,
            positionSec: 0,
            playbackRate: 1,
            updatedAtMs: Date.now(),
            updatedByName: participant.displayName,
            streamerConnId: isWebRtcMovie ? connId : null,
          };

          // Persist durable URL sources (YouTube / Direct URL / Embed) so refreshes keep the movie
          const persistedType = isWebRtcMovie ? 'none' : sourceType;
          const persistedUrl = isWebRtcMovie ? '' : sourceUrl;
          void db
            .update(cinemaRooms)
            .set({
              sourceType: persistedType,
              sourceUrl: persistedUrl,
              updatedAt: nowIso(),
            })
            .where(eq(cinemaRooms.id, room.roomId))
            .catch(() => {});

          broadcast(room, {
            type: 'media:source_changed',
            senderConnId: connId,
            playback: room.playback,
            participants: Array.from(room.participants.values()).map(serializeParticipant),
          });
          return;
        }

        if (msgType === 'peer:media_flags') {
          if (typeof msg.isMicOn === 'boolean') participant.isMicOn = msg.isMicOn;
          if (typeof msg.isCamOn === 'boolean') participant.isCamOn = msg.isCamOn;
          if (typeof msg.isScreenSharing === 'boolean') {
            participant.isScreenSharing = msg.isScreenSharing;
            if (!msg.isScreenSharing && room.playback.streamerConnId === connId) {
              room.playback = {
                ...room.playback,
                sourceType: 'none',
                sourceTitle: '',
                isPlaying: false,
                streamerConnId: null,
                updatedAtMs: Date.now(),
              };
              broadcast(room, {
                type: 'media:source_changed',
                senderConnId: connId,
                playback: room.playback,
                participants: Array.from(room.participants.values()).map(serializeParticipant),
              });
            }
          }
          broadcast(room, {
            type: 'peer:updated',
            participant: serializeParticipant(participant),
          });
          return;
        }

        if (msgType === 'webrtc:signal') {
          const targetConnId = typeof msg.targetConnId === 'string' ? msg.targetConnId : '';
          const target = room.participants.get(targetConnId);
          if (!target) return;
          target.ws.send({
            type: 'webrtc:signal',
            fromConnId: connId,
            channel: msg.channel === 'movie' ? 'movie' : 'call',
            description: msg.description ?? null,
            candidate: msg.candidate ?? null,
            streamStop: msg.streamStop === true,
          });
          return;
        }

        if (msgType === 'chat:send') {
          const text = typeof msg.text === 'string' ? msg.text.trim().slice(0, 1000) : '';
          if (!text) return;
          const chatEntry: LiveChatMessage = {
            id: createId(),
            senderConnId: connId,
            senderName: participant.displayName,
            senderRole: participant.role,
            text,
            createdAtMs: Date.now(),
          };
          room.chatHistory.push(chatEntry);
          if (room.chatHistory.length > MAX_CHAT_HISTORY) {
            room.chatHistory.shift();
          }
          broadcast(room, {
            type: 'chat:message',
            message: chatEntry,
          });
          return;
        }

        if (msgType === 'reaction:send') {
          const emoji = typeof msg.emoji === 'string' ? msg.emoji.trim().slice(0, 12) : '';
          if (!emoji) return;
          broadcast(room, {
            type: 'reaction:burst',
            id: createId(),
            senderConnId: connId,
            senderName: participant.displayName,
            emoji,
            xSeed: Math.random(),
          });
        }
      };

      ws.onClose = () => {
        room.participants.delete(connId);

        if (room.playback.streamerConnId === connId) {
          room.playback = {
            ...room.playback,
            sourceType: 'none',
            sourceTitle: '',
            isPlaying: false,
            streamerConnId: null,
            updatedAtMs: Date.now(),
          };
          broadcast(room, {
            type: 'media:source_changed',
            senderConnId: connId,
            playback: room.playback,
            participants: Array.from(room.participants.values()).map(serializeParticipant),
          });
        }

        broadcast(room, {
          type: 'peer:left',
          connId,
        });

        // Clean up empty room state after 10 minutes of inactivity if still empty
        if (room.participants.size === 0) {
          setTimeout(() => {
            const current = liveRooms.get(room.roomCode);
            if (current && current.participants.size === 0) {
              liveRooms.delete(room.roomCode);
            }
          }, 10 * 60 * 1000);
        }
      };
    } catch (err) {
      console.error('[Cinema WS Upgrade] failed:', err);
      rejectUpgrade(socket, 500, 'Internal Server Error');
    }
  });
}
