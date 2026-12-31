import React, { useState } from 'react';
import {
  Camera,
  CameraOff,
  Check,
  Copy,
  Link2,
  Mic,
  MicOff,
  Pin,
  PinOff,
  ShieldCheck,
  Square,
  UserCheck,
  UserMinus,
  Users,
  X,
} from 'lucide-react';
import type {
  Language,
  SocialLiveRoomType,
  SocialLiveStageParticipant,
  SocialLiveViewer,
} from '../../types';
import type { LiveWaitingRequestItem } from '../../utils/liveKitEngine';
import { buildLiveInviteUrl } from '../../utils/liveKitEngine';

interface HostManagementSidebarProps {
  language: Language;
  liveId: string;
  hostUid: string;
  myUid: string | null;
  roomType: SocialLiveRoomType;
  visibility: 'public' | 'private';
  inviteCode?: string;
  canManage: boolean;
  isLiveNow: boolean;
  stageParticipants: SocialLiveStageParticipant[];
  viewers: SocialLiveViewer[];
  waitingRequests: LiveWaitingRequestItem[];
  forcedMutedUids: string[];
  forcedCamOffUids: string[];
  guestsMutedByHost: boolean;
  spotlightUid: string | null;
  endingBusy: boolean;
  onModerate: (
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
      | 'end_room',
    targetUid?: string
  ) => void;
  onStatusToast: (msg: string) => void;
}

export const HostManagementSidebar: React.FC<HostManagementSidebarProps> = ({
  language,
  liveId,
  hostUid,
  myUid,
  roomType,
  visibility,
  inviteCode = '',
  canManage,
  isLiveNow,
  stageParticipants,
  viewers,
  waitingRequests,
  forcedMutedUids,
  forcedCamOffUids,
  guestsMutedByHost,
  spotlightUid,
  endingBusy,
  onModerate,
  onStatusToast,
}) => {
  const isBn = language === 'bn';
  const [copiedKey, setCopiedKey] = useState<'link' | 'id' | null>(null);

  const inviteUrl = buildLiveInviteUrl(liveId, inviteCode);

  const handleCopy = async (kind: 'link' | 'id') => {
    const val = kind === 'link' ? inviteUrl : liveId;
    try {
      await navigator.clipboard.writeText(val);
      setCopiedKey(kind);
      setTimeout(() => setCopiedKey(null), 2000);
      onStatusToast(
        kind === 'link'
          ? isBn
            ? 'ইনভাইট লিংক কপি হয়েছে!'
            : 'Invite link copied!'
          : isBn
            ? 'রুম আইডি কপি হয়েছে!'
            : 'Room ID copied!'
      );
    } catch {
      onStatusToast(val);
    }
  };

  return (
    <div className="flex flex-col h-full overflow-y-auto p-3.5 space-y-4 text-xs">
      {/* Room Invitation & Quick Host Actions */}
      <div
        className="rounded-xl border p-3 space-y-2.5"
        style={{ borderColor: 'var(--fm-line)', background: 'rgba(15,23,42,0.4)' }}
      >
        <div className="flex items-center justify-between gap-2">
          <span className="font-bold flex items-center gap-1.5 text-sky-300">
            <Link2 className="w-4 h-4" />
            <span>{isBn ? 'ইনভাইট লিংক ও রুম আইডি' : 'Invite Link & Room ID'}</span>
          </span>
          <span className="text-[11px] font-semibold opacity-75">
            {visibility === 'private' ? (isBn ? 'প্রাইভেট' : 'Private') : isBn ? 'পাবলিক' : 'Public'}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void handleCopy('link')}
            className="flex-1 h-10 px-3 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
          >
            {copiedKey === 'link' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{isBn ? 'লিংক কপি করুন' : 'Copy Invite Link'}</span>
          </button>
          <button
            type="button"
            onClick={() => void handleCopy('id')}
            className="h-10 px-3 rounded-lg border font-semibold inline-flex items-center gap-1 cursor-pointer hover:opacity-85"
            style={{ borderColor: 'var(--fm-line)' }}
            title={liveId}
          >
            {copiedKey === 'id' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
            <span>ID</span>
          </button>
        </div>

        {inviteCode && (
          <div className="text-[11px] opacity-85 flex items-center justify-between px-2 py-1.5 rounded-lg bg-amber-500/10 border border-amber-500/25">
            <span>{isBn ? 'ইনভাইট কোড:' : 'Invite Code:'}</span>
            <code className="font-mono font-bold text-amber-300">{inviteCode}</code>
          </div>
        )}
      </div>

      {/* Host Waiting Room / Join Requests Queue */}
      {canManage && isLiveNow && (
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="font-bold flex items-center gap-1.5 text-amber-300">
              <ShieldCheck className="w-4 h-4" />
              <span>
                {roomType === 'solo_qa'
                  ? isBn
                    ? 'স্পিকার রিকোয়েস্ট'
                    : 'Join Stage Requests'
                  : isBn
                    ? 'ওয়েটিং রুম অনুরোধ'
                    : 'Waiting Room Requests'}
              </span>
            </span>
            <span className="px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 font-bold">
              {waitingRequests.length}
            </span>
          </div>

          {waitingRequests.length === 0 ? (
            <p className="text-[11px] opacity-65 px-2 py-2 rounded-lg border border-dashed" style={{ borderColor: 'var(--fm-line)' }}>
              {isBn ? 'কোনো পেন্ডিং জয়েন অনুরোধ নেই।' : 'No pending join requests.'}
            </p>
          ) : (
            <div className="space-y-2">
              {waitingRequests.map((req) => (
                <div
                  key={req.uid}
                  className="p-2.5 rounded-xl border flex items-center justify-between gap-2 bg-amber-500/10 border-amber-500/30"
                >
                  <div className="min-w-0 flex-1">
                    <p className="font-bold truncate">{req.displayName}</p>
                    <p className="text-[11px] opacity-80 truncate">
                      {req.kind === 'speaker_request'
                        ? isBn
                          ? 'ক্যামেরা/মাইকে যুক্ত হতে চান'
                          : 'Requests to join on camera'
                        : isBn
                          ? 'রুমে প্রবেশ করতে চান'
                          : 'Waiting to enter room'}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => onModerate('approve', req.uid)}
                      className="h-9 px-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold inline-flex items-center gap-1 cursor-pointer"
                      title={isBn ? 'অনুমোদন দিন' : 'Approve'}
                    >
                      <UserCheck className="w-3.5 h-3.5" />
                      <span>{isBn ? 'গ্রহণ' : 'Allow'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onModerate('reject', req.uid)}
                      className="h-9 w-9 rounded-lg bg-rose-600/80 hover:bg-rose-600 text-white flex items-center justify-center cursor-pointer"
                      title={isBn ? 'বাতিল করুন' : 'Reject'}
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Host Mass Controls */}
      {canManage && isLiveNow && (
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onModerate(guestsMutedByHost ? 'unmute_all' : 'mute_all')}
            className={`flex-1 h-10 px-3 rounded-xl font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer ${
              guestsMutedByHost
                ? 'bg-amber-600 hover:bg-amber-500 text-white'
                : 'border hover:opacity-90'
            }`}
            style={!guestsMutedByHost ? { borderColor: 'var(--fm-line)' } : undefined}
          >
            {guestsMutedByHost ? <Mic className="w-3.5 h-3.5" /> : <MicOff className="w-3.5 h-3.5" />}
            <span>
              {guestsMutedByHost
                ? isBn
                  ? 'সবাইকে আনমিউট'
                  : 'Unmute All'
                : isBn
                  ? 'সবাইকে মিউট'
                  : 'Mute Everyone'}
            </span>
          </button>

          <button
            type="button"
            disabled={endingBusy}
            onClick={() => onModerate('end_room')}
            className="h-10 px-3 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <Square className="w-3.5 h-3.5 fill-white" />
            <span>{isBn ? 'রুম শেষ' : 'End Room'}</span>
          </button>
        </div>
      )}

      {/* Active Stage Participants */}
      <div className="space-y-2">
        <div className="flex items-center justify-between font-bold opacity-85">
          <span className="flex items-center gap-1.5">
            <Users className="w-4 h-4 text-indigo-400" />
            <span>
              {isBn ? 'স্টেজ ও অংশগ্রহণকারী' : 'Active Participants'} ({stageParticipants.length})
            </span>
          </span>
          <span className="text-[11px] opacity-70">
            {viewers.length} {isBn ? 'দর্শক' : 'in room'}
          </span>
        </div>

        <div className="space-y-1.5">
          {stageParticipants.map((p) => {
            const isP_Host = p.uid === hostUid;
            const isMe = p.uid === myUid;
            const isMuted = forcedMutedUids.includes(p.uid) || !p.micEnabled;
            const isCamBlocked = forcedCamOffUids.includes(p.uid) || !p.camEnabled;
            const isPinned = spotlightUid === p.uid;
            return (
              <div
                key={p.uid}
                className="p-2.5 rounded-xl border flex items-center justify-between gap-2"
                style={{ borderColor: 'var(--fm-line)', background: 'rgba(15,23,42,0.3)' }}
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <span className="font-bold truncate">{p.displayName}</span>
                    {isP_Host && (
                      <span className="px-1.5 py-0.5 rounded bg-rose-600 text-white text-[9px] font-extrabold">
                        HOST
                      </span>
                    )}
                    {isMe && (
                      <span className="text-[10px] text-emerald-400 font-semibold">
                        ({isBn ? 'আপনি' : 'You'})
                      </span>
                    )}
                  </div>
                  <div className="text-[10px] opacity-70 flex items-center gap-2 mt-0.5">
                    <span>{p.micEnabled ? 'Mic ON' : 'Mic Muted'}</span>
                    <span>•</span>
                    <span>{p.camEnabled ? 'Cam ON' : 'Cam OFF'}</span>
                  </div>
                </div>

                {canManage && isLiveNow && (
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => onModerate('spotlight', isPinned ? '' : p.uid)}
                      className={`h-8 w-8 rounded-lg flex items-center justify-center cursor-pointer ${
                        isPinned ? 'bg-indigo-600 text-white' : 'bg-white/10 hover:bg-white/20'
                      }`}
                      title={isPinned ? (isBn ? 'পিন সরান' : 'Unpin') : isBn ? 'পিন করুন' : 'Spotlight'}
                    >
                      {isPinned ? <PinOff className="w-3.5 h-3.5" /> : <Pin className="w-3.5 h-3.5" />}
                    </button>

                    {!isP_Host && !isMe && (
                      <>
                        <button
                          type="button"
                          onClick={() => onModerate(isMuted ? 'unmute_one' : 'mute_one', p.uid)}
                          className={`h-8 w-8 rounded-lg flex items-center justify-center cursor-pointer ${
                            isMuted ? 'bg-rose-600 text-white' : 'bg-white/10 hover:bg-white/20'
                          }`}
                          title={isMuted ? (isBn ? 'আনমিউট অনুমতি' : 'Allow Mic') : isBn ? 'মিউট করুন' : 'Mute'}
                        >
                          {isMuted ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
                        </button>

                        <button
                          type="button"
                          onClick={() => onModerate(isCamBlocked ? 'cam_allow' : 'cam_off', p.uid)}
                          className={`h-8 w-8 rounded-lg flex items-center justify-center cursor-pointer ${
                            isCamBlocked ? 'bg-amber-600 text-white' : 'bg-white/10 hover:bg-white/20'
                          }`}
                          title={isCamBlocked ? (isBn ? 'ক্যামেরা অনুমতি' : 'Allow Camera') : isBn ? 'ক্যামেরা বন্ধ করুন' : 'Disable Camera'}
                        >
                          {isCamBlocked ? (
                            <CameraOff className="w-3.5 h-3.5" />
                          ) : (
                            <Camera className="w-3.5 h-3.5" />
                          )}
                        </button>

                        <button
                          type="button"
                          onClick={() =>
                            onModerate(roomType === 'solo_qa' ? 'end_guest_turn' : 'kick', p.uid)
                          }
                          className="h-8 w-8 rounded-lg bg-rose-600/85 hover:bg-rose-600 text-white flex items-center justify-center cursor-pointer"
                          title={
                            roomType === 'solo_qa'
                              ? isBn
                                ? 'সোলো মোডে ফিরুন'
                                : 'End Guest Turn'
                              : isBn
                                ? 'রুম থেকে সরান'
                                : 'Remove Participant'
                          }
                        >
                          <UserMinus className="w-3.5 h-3.5" />
                        </button>
                      </>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Room Viewers List */}
      {viewers.length > stageParticipants.length && (
        <div className="space-y-1.5 pt-2 border-t" style={{ borderColor: 'var(--fm-line)' }}>
          <div className="font-semibold opacity-75">
            {isBn ? 'দর্শক তালিকা' : 'Viewers Listening'} (
            {viewers.filter((v) => !stageParticipants.some((p) => p.uid === v.uid)).length})
          </div>
          <div className="space-y-1">
            {viewers
              .filter((v) => !stageParticipants.some((p) => p.uid === v.uid))
              .map((v) => (
                <div key={v.uid} className="px-2 py-1 rounded-lg bg-white/5 flex items-center justify-between">
                  <span className="truncate">{v.displayName}</span>
                  <span className="text-[10px] opacity-60">{isBn ? 'দর্শক' : 'Viewer'}</span>
                </div>
              ))}
          </div>
        </div>
      )}
    </div>
  );
};
