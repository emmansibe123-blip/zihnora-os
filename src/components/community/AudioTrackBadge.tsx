import React from 'react';
import { Music2, Volume2, VolumeX } from 'lucide-react';
import type { SocialAudioAttachment } from '../../types';

interface AudioTrackBadgeProps {
  track: SocialAudioAttachment;
  playing?: boolean;
  muted?: boolean;
  variant?: 'overlay' | 'surface';
  onToggleMute?: () => void;
  className?: string;
}

export const AudioTrackBadge: React.FC<AudioTrackBadgeProps> = ({
  track,
  playing = false,
  muted = false,
  variant = 'overlay',
  onToggleMute,
  className = '',
}) => {
  const isOverlay = variant === 'overlay';

  return (
    <button
      type="button"
      onClick={(e) => {
        if (!onToggleMute) return;
        e.stopPropagation();
        onToggleMute();
      }}
      className={`inline-flex items-center gap-2 max-w-full rounded-full px-3 py-1.5 text-left transition-colors ${
        onToggleMute ? 'cursor-pointer' : 'cursor-default'
      } ${
        isOverlay
          ? 'bg-black/55 hover:bg-black/70 backdrop-blur-md text-white'
          : 'hover:opacity-90'
      } ${className}`}
      style={
        isOverlay
          ? undefined
          : {
              background: 'var(--fm-surface-2)',
              color: 'var(--fm-text)',
            }
      }
      title={`${track.title} · ${track.artist}`}
    >
      <span
        className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 ${
          isOverlay ? 'bg-white/15 text-white' : ''
        } ${playing && !muted ? 'animate-spin' : ''}`}
        style={{
          animationDuration: '6s',
          ...(isOverlay
            ? {}
            : {
                background: 'var(--fm-accent-soft)',
                color: 'var(--fm-accent)',
              }),
        }}
      >
        <Music2 className="w-3 h-3" />
      </span>

      <span className="min-w-0 flex-1 text-[11px] font-medium truncate">
        <span className="font-semibold">{track.title}</span>
        {track.artist ? (
          <span className={isOverlay ? 'text-white/70' : ''} style={isOverlay ? undefined : { color: 'var(--fm-muted)' }}>
            {' '}
            · {track.artist}
          </span>
        ) : null}
      </span>

      {onToggleMute && (
        <span
          className={isOverlay ? 'text-white/80 shrink-0' : 'shrink-0'}
          style={isOverlay ? undefined : { color: 'var(--fm-muted)' }}
        >
          {muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
        </span>
      )}
    </button>
  );
};
