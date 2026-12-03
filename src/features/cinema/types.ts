export type CinemaSourceType =
  | 'none'
  | 'screen'
  | 'direct_url'
  | 'youtube'
  | 'embed'
  | 'local_stream'
  | 'local_sync';

export type CinemaParticipantRole = 'host' | 'member' | 'guest';

export type CinemaParticipantBrief = {
  displayName: string;
  role: CinemaParticipantRole;
};

export type CinemaRoomSummary = {
  id: string;
  code: string;
  inviteKey: string;
  hostUserId: string;
  title: string;
  sourceType: string;
  sourceUrl: string;
  allowGuestControl: boolean;
  isActive: boolean;
  onlineCount: number;
  participants: CinemaParticipantBrief[];
  isPlaying: boolean;
  liveSourceType: CinemaSourceType;
  createdAt: string;
  updatedAt: string;
};

export type CinemaRoomPreview = {
  id: string;
  code: string;
  title: string;
  hostName: string;
  isHost: boolean;
  allowGuestControl: boolean;
  onlineCount: number;
  participants: CinemaParticipantBrief[];
};

export type IceServerConfig = {
  urls: string | string[];
  username?: string;
  credential?: string;
};

export type CinemaJoinResult = {
  cinemaToken: string;
  participant: {
    participantId: string;
    displayName: string;
    role: CinemaParticipantRole;
  };
  room: {
    id: string;
    code: string;
    inviteKey: string;
    title: string;
    hostName: string;
    allowGuestControl: boolean;
  };
  iceServers: IceServerConfig[];
};

export type CinemaLiveParticipant = {
  connId: string;
  participantId: string;
  displayName: string;
  role: CinemaParticipantRole;
  isMicOn: boolean;
  isCamOn: boolean;
  isScreenSharing: boolean;
  joinedAtMs: number;
};

export type CinemaPlaybackState = {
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

export type CinemaChatMessage = {
  id: string;
  senderConnId: string;
  senderName: string;
  senderRole: CinemaParticipantRole;
  text: string;
  createdAtMs: number;
};

export type CinemaReactionBurst = {
  id: string;
  senderConnId: string;
  senderName: string;
  emoji: string;
  xSeed: number;
};

export type CinemaSignalPayload = {
  fromConnId: string;
  channel: 'call' | 'movie';
  description: RTCSessionDescriptionInit | null;
  candidate: RTCIceCandidateInit | null;
  streamStop?: boolean;
};

export function extractYouTubeVideoId(raw: string): string | null {
  const trimmed = raw.trim();
  if (/^[a-zA-Z0-9_-]{11}$/.test(trimmed)) {
    return trimmed;
  }
  try {
    const url = new URL(trimmed);
    const host = url.hostname.replace(/^www\./, '').toLowerCase();
    if (host === 'youtu.be') {
      const id = url.pathname.split('/').filter(Boolean)[0];
      return id && /^[a-zA-Z0-9_-]{11}$/.test(id) ? id : null;
    }
    if (host === 'youtube.com' || host === 'm.youtube.com' || host === 'youtube-nocookie.com') {
      const v = url.searchParams.get('v');
      if (v && /^[a-zA-Z0-9_-]{11}$/.test(v)) return v;
      const parts = url.pathname.split('/').filter(Boolean);
      if ((parts[0] === 'embed' || parts[0] === 'shorts' || parts[0] === 'live') && parts[1]) {
        const clean = parts[1].slice(0, 11);
        return /^[a-zA-Z0-9_-]{11}$/.test(clean) ? clean : null;
      }
    }
  } catch {
    return null;
  }
  return null;
}

export function detectCinemaUrlSource(rawInput: string): {
  sourceType: 'youtube' | 'direct_url' | 'embed';
  normalizedUrl: string;
  suggestedTitle: string;
} | null {
  const trimmed = rawInput.trim();
  if (!trimmed) return null;

  const ytId = extractYouTubeVideoId(trimmed);
  if (ytId) {
    return {
      sourceType: 'youtube',
      normalizedUrl: ytId,
      suggestedTitle: `YouTube · ${ytId}`,
    };
  }

  let normalized = trimmed;
  if (!/^https?:\/\//i.test(normalized)) {
    normalized = `https://${normalized}`;
  }

  let parsed: URL;
  try {
    parsed = new URL(normalized);
  } catch {
    return null;
  }

  const lowerPath = parsed.pathname.toLowerCase();
  const lowerFull = normalized.toLowerCase();

  if (
    /\.(mp4|webm|ogg|ogv|mov|m4v|m3u8)(\?|$)/i.test(lowerFull) ||
    lowerPath.endsWith('.mp4') ||
    lowerPath.endsWith('.m3u8') ||
    lowerPath.endsWith('.webm')
  ) {
    const fileSegment = decodeURIComponent(parsed.pathname.split('/').pop() || '').trim();
    return {
      sourceType: 'direct_url',
      normalizedUrl: normalized,
      suggestedTitle: fileSegment || parsed.hostname,
    };
  }

  // Convert common video hosts into clean embed URLs automatically
  const host = parsed.hostname.replace(/^www\./, '').toLowerCase();
  if (host === 'vimeo.com') {
    const vimeoId = parsed.pathname.split('/').filter(Boolean)[0];
    if (vimeoId && /^\d+$/.test(vimeoId)) {
      return {
        sourceType: 'embed',
        normalizedUrl: `https://player.vimeo.com/video/${vimeoId}`,
        suggestedTitle: `Vimeo · ${vimeoId}`,
      };
    }
  }
  if (host === 'rutube.ru' && parsed.pathname.startsWith('/video/')) {
    const rutubeId = parsed.pathname.split('/').filter(Boolean)[1];
    if (rutubeId) {
      return {
        sourceType: 'embed',
        normalizedUrl: `https://rutube.ru/play/embed/${rutubeId}`,
        suggestedTitle: 'Rutube',
      };
    }
  }

  return {
    sourceType: 'embed',
    normalizedUrl: normalized,
    suggestedTitle: host,
  };
}
