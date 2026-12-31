import type { User } from 'firebase/auth';
import {
  ConnectionQuality,
  ConnectionState,
  Room,
  RoomEvent,
  Track,
  VideoPresets,
  type Participant,
  type RemoteParticipant,
} from 'livekit-client';
import type { SocialLiveRoomType } from '../types';

export interface LiveWaitingRequestItem {
  uid: string;
  displayName: string;
  avatarUrl: string;
  kind: 'join' | 'speaker_request';
  note: string;
  requestedAt: number;
}

export interface LiveRoomServerConfig {
  roomType: SocialLiveRoomType;
  visibility: 'public' | 'private';
  approvalRequired: boolean;
  hasPasscode: boolean;
  coachInfo: string;
  maxParticipants: number;
  hostUid: string | null;
  spotlightUid: string | null;
}

export interface LiveTokenResponse {
  ok: boolean;
  engine: 'livekit' | 'webrtc_relay';
  url: string | null;
  token: string;
  role: 'publisher' | 'viewer';
  uid: string;
  liveKitConfigured?: boolean;
  roomConfig?: LiveRoomServerConfig;
  waitingRequests?: LiveWaitingRequestItem[];
  approvedUids?: string[];
  forcedMutedUids?: string[];
  forcedCamOffUids?: string[];
  spotlightUid?: string | null;
  error?: string;
}

export type LiveQualityLevel = 'excellent' | 'good' | 'fair' | 'poor';

export interface LiveKitRemoteTileState {
  uid: string;
  displayName: string;
  stream: MediaStream | null;
  hasVideo: boolean;
  hasAudio: boolean;
  micEnabled: boolean;
  camEnabled: boolean;
  isScreenShare: boolean;
  isSpeaking: boolean;
  quality: LiveQualityLevel;
}

function mapConnectionQuality(q: ConnectionQuality): LiveQualityLevel {
  switch (q) {
    case ConnectionQuality.Excellent:
      return 'excellent';
    case ConnectionQuality.Good:
      return 'good';
    case ConnectionQuality.Poor:
      return 'poor';
    default:
      return 'fair';
  }
}

async function authedJsonFetch<T>(
  fbUser: User | null,
  url: string,
  method: 'GET' | 'POST',
  body?: Record<string, unknown>
): Promise<{ status: number; data: T }> {
  const headers: Record<string, string> = {};
  if (body) headers['Content-Type'] = 'application/json';
  if (fbUser) {
    try {
      const idToken = await fbUser.getIdToken();
      if (idToken) headers.Authorization = `Bearer ${idToken}`;
    } catch {
      // Proceed; server returns 401 if auth required
    }
  }
  const resp = await fetch(url, {
    method,
    headers,
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  const data = (await resp.json().catch(() => ({}))) as T;
  return { status: resp.status, data };
}

export async function fetchLiveEngineStatus(): Promise<{
  liveKitConfigured: boolean;
  liveKitUrl: string | null;
  relayAvailable: boolean;
}> {
  try {
    const resp = await fetch('/api/live/engine-status');
    if (resp.ok) {
      return (await resp.json()) as {
        liveKitConfigured: boolean;
        liveKitUrl: string | null;
        relayAvailable: boolean;
      };
    }
  } catch {
    // Ignore transient status lookup errors
  }
  return { liveKitConfigured: false, liveKitUrl: null, relayAvailable: true };
}

export async function postLiveRoomConfigure(
  fbUser: User | null,
  payload: {
    liveId: string;
    roomType: SocialLiveRoomType;
    visibility: 'public' | 'private';
    approvalRequired: boolean;
    inviteCode?: string;
    coachInfo?: string;
    maxParticipants?: number;
  }
) {
  return authedJsonFetch<{
    ok?: boolean;
    error?: string;
    roomConfig?: LiveRoomServerConfig;
    waitingRequests?: LiveWaitingRequestItem[];
    approvedUids?: string[];
  }>(fbUser, '/api/live/room/configure', 'POST', payload);
}

export async function postLiveJoinRequest(
  fbUser: User | null,
  payload: {
    liveId: string;
    displayName: string;
    avatarUrl?: string;
    inviteCode?: string;
    kind?: 'join' | 'speaker_request';
    note?: string;
  }
) {
  return authedJsonFetch<{
    ok?: boolean;
    status?: 'approved' | 'waiting' | 'rejected' | 'full';
    error?: string;
    roomConfig?: LiveRoomServerConfig;
    waitingRequests?: LiveWaitingRequestItem[];
    approvedUids?: string[];
  }>(fbUser, '/api/live/join-request', 'POST', payload);
}

export async function postLiveModerateAction(
  fbUser: User | null,
  payload: {
    liveId: string;
    action:
      | 'approve'
      | 'reject'
      | 'mute_one'
      | 'unmute_one'
      | 'mute_all'
      | 'unmute_all'
      | 'cam_off'
      | 'cam_allow'
      | 'kick'
      | 'end_guest_turn'
      | 'spotlight'
      | 'end_room';
    targetUid?: string;
  }
) {
  return authedJsonFetch<{
    ok?: boolean;
    error?: string;
    roomConfig?: LiveRoomServerConfig;
    waitingRequests?: LiveWaitingRequestItem[];
    approvedUids?: string[];
    forcedMutedUids?: string[];
    forcedCamOffUids?: string[];
    spotlightUid?: string | null;
  }>(fbUser, '/api/live/moderate', 'POST', payload);
}

export async function fetchLiveRoomToken(
  fbUser: User | null,
  payload: {
    liveId: string;
    displayName: string;
    inviteCode?: string;
    role: 'publisher' | 'viewer';
  }
) {
  return authedJsonFetch<LiveTokenResponse>(fbUser, '/api/live/token', 'POST', payload);
}

export function buildLiveInviteUrl(liveId: string, inviteCode?: string): string {
  if (typeof window === 'undefined') return '';
  const url = new URL(window.location.href);
  url.search = '';
  url.searchParams.set('live', liveId);
  if (inviteCode && inviteCode.trim()) {
    url.searchParams.set('code', inviteCode.trim());
  }
  return url.toString();
}

export class LiveKitRoomAdapter {
  private room: Room | null = null;
  private participantStreams = new Map<string, MediaStream>();
  private publishedTracks = new Set<string>();
  private onParticipantsChange: (tiles: Map<string, LiveKitRemoteTileState>) => void;
  private onStateChange: (state: ConnectionState) => void;
  private onLocalQualityChange: (quality: LiveQualityLevel) => void;
  private speakingUids = new Set<string>();
  private destroyed = false;

  constructor(callbacks: {
    onParticipantsChange: (tiles: Map<string, LiveKitRemoteTileState>) => void;
    onStateChange?: (state: ConnectionState) => void;
    onLocalQualityChange?: (quality: LiveQualityLevel) => void;
  }) {
    this.onParticipantsChange = callbacks.onParticipantsChange;
    this.onStateChange = callbacks.onStateChange || (() => {});
    this.onLocalQualityChange = callbacks.onLocalQualityChange || (() => {});
  }

  async connect(opts: {
    url: string;
    token: string;
    localStream: MediaStream | null;
    canPublish: boolean;
  }): Promise<void> {
    this.destroyed = false;
    const room = new Room({
      adaptiveStream: true,
      dynacast: true,
      stopLocalTrackOnUnpublish: false,
      audioCaptureDefaults: {
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
      },
      videoCaptureDefaults: {
        resolution: VideoPresets.h540.resolution,
      },
    });
    this.room = room;

    const emitSnapshot = () => {
      if (this.destroyed) return;
      this.syncAndEmitParticipants();
    };

    room
      .on(RoomEvent.ParticipantConnected, emitSnapshot)
      .on(RoomEvent.ParticipantDisconnected, (p: RemoteParticipant) => {
        this.participantStreams.delete(p.identity);
        emitSnapshot();
      })
      .on(RoomEvent.TrackSubscribed, emitSnapshot)
      .on(RoomEvent.TrackUnsubscribed, emitSnapshot)
      .on(RoomEvent.TrackMuted, emitSnapshot)
      .on(RoomEvent.TrackUnmuted, emitSnapshot)
      .on(RoomEvent.ConnectionQualityChanged, (quality: ConnectionQuality, participant: Participant) => {
        if (participant.identity === room.localParticipant.identity) {
          this.onLocalQualityChange(mapConnectionQuality(quality));
        }
        emitSnapshot();
      })
      .on(RoomEvent.ActiveSpeakersChanged, (speakers: Participant[]) => {
        this.speakingUids = new Set(speakers.map((s) => s.identity));
        emitSnapshot();
      })
      .on(RoomEvent.ConnectionStateChanged, (st: ConnectionState) => {
        this.onStateChange(st);
      });

    await room.connect(opts.url, opts.token);
    if (this.destroyed) {
      await room.disconnect();
      return;
    }

    if (opts.canPublish && opts.localStream) {
      await this.syncLocalStreamTracks(opts.localStream);
    }
    emitSnapshot();
  }

  async syncLocalStreamTracks(stream: MediaStream | null): Promise<void> {
    const room = this.room;
    if (!room || room.state !== ConnectionState.Connected || !stream) return;

    const desiredTracks = new Map<string, MediaStreamTrack>();
    for (const track of stream.getTracks()) {
      desiredTracks.set(track.id, track);
    }

    // Unpublish removed tracks
    for (const pub of Array.from(room.localParticipant.trackPublications.values())) {
      const mediaTrack = pub.track?.mediaStreamTrack;
      if (!mediaTrack || !desiredTracks.has(mediaTrack.id)) {
        try {
          if (pub.track) {
            await room.localParticipant.unpublishTrack(pub.track, false);
          }
        } catch {
          // ignore transient unpublish error
        }
        if (mediaTrack) this.publishedTracks.delete(mediaTrack.id);
      }
    }

    // Publish new tracks
    for (const track of desiredTracks.values()) {
      if (this.publishedTracks.has(track.id)) continue;
      try {
        const source =
          track.kind === 'audio'
            ? Track.Source.Microphone
            : track.label.toLowerCase().includes('screen') ||
                track.label.toLowerCase().includes('window') ||
                track.label.toLowerCase().includes('display')
              ? Track.Source.ScreenShare
              : Track.Source.Camera;
        await room.localParticipant.publishTrack(track, { source });
        this.publishedTracks.add(track.id);
      } catch {
        // Ignore publish failure when track is stopped or permission revoked
      }
    }
  }

  private syncAndEmitParticipants(): void {
    const room = this.room;
    if (!room) return;
    const map = new Map<string, LiveKitRemoteTileState>();

    for (const remote of room.remoteParticipants.values()) {
      let stream = this.participantStreams.get(remote.identity);
      if (!stream) {
        stream = new MediaStream();
        this.participantStreams.set(remote.identity, stream);
      }

      const activeTrackIds = new Set<string>();
      let hasVideo = false;
      let hasAudio = false;
      let micEnabled = false;
      let camEnabled = false;
      let isScreenShare = false;

      for (const pub of remote.trackPublications.values()) {
        const mediaTrack = pub.track?.mediaStreamTrack;
        if (pub.kind === Track.Kind.Video) {
          if (!pub.isMuted && mediaTrack) {
            hasVideo = true;
            camEnabled = true;
            if (pub.source === Track.Source.ScreenShare) {
              isScreenShare = true;
            }
          }
        } else if (pub.kind === Track.Kind.Audio) {
          if (!pub.isMuted && mediaTrack) {
            hasAudio = true;
            micEnabled = true;
          }
        }

        if (mediaTrack && mediaTrack.readyState !== 'ended') {
          activeTrackIds.add(mediaTrack.id);
          const already = stream.getTracks().some((t) => t.id === mediaTrack.id);
          if (!already) {
            stream.addTrack(mediaTrack);
          }
        }
      }

      for (const existingTrack of stream.getTracks()) {
        if (!activeTrackIds.has(existingTrack.id)) {
          stream.removeTrack(existingTrack);
        }
      }

      map.set(remote.identity, {
        uid: remote.identity,
        displayName: remote.name || 'Scholar',
        stream: stream.getTracks().length > 0 ? stream : null,
        hasVideo,
        hasAudio,
        micEnabled,
        camEnabled,
        isScreenShare,
        isSpeaking: this.speakingUids.has(remote.identity),
        quality: mapConnectionQuality(remote.connectionQuality),
      });
    }

    this.onParticipantsChange(map);
  }

  disconnect(): void {
    this.destroyed = true;
    this.publishedTracks.clear();
    this.participantStreams.clear();
    if (this.room) {
      try {
        this.room.disconnect();
      } catch {
        // Ignore disconnect error
      }
      this.room = null;
    }
    this.onParticipantsChange(new Map());
  }
}
