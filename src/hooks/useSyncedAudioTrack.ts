import { useEffect, useRef } from 'react';
import type { SocialAudioAttachment } from '../types';

interface UseSyncedAudioTrackOptions {
  audioTrack?: SocialAudioAttachment | null;
  videoRef?: React.RefObject<HTMLVideoElement | null>;
  isActive: boolean;
  isPaused: boolean;
  isMuted: boolean;
}

/**
 * Keeps an attached Nasheed/audio track synchronized with a video element
 * (or plays standalone for image/text stories and photo posts).
 */
export function useSyncedAudioTrack({
  audioTrack,
  videoRef,
  isActive,
  isPaused,
  isMuted,
}: UseSyncedAudioTrackOptions) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const loadedUrlRef = useRef<string>('');

  // Sync audio source & volume whenever track/mute changes
  useEffect(() => {
    const url = audioTrack?.audioUrl || '';
    if (!url) {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current.src = '';
        audioRef.current = null;
      }
      loadedUrlRef.current = '';
      if (videoRef?.current) {
        videoRef.current.volume = 1;
      }
      return;
    }

    let audio = audioRef.current;
    if (!audio) {
      audio = new Audio();
      audio.preload = 'auto';
      audio.loop = true;
      audioRef.current = audio;
    }
    if (loadedUrlRef.current !== url) {
      loadedUrlRef.current = url;
      const startOffset = Math.max(0, audioTrack?.startSec || 0);
      audio.src = url;
      audio.load();
      if (startOffset > 0) {
        const applyStart = () => {
          try {
            if (Number.isFinite(audio!.duration) && audio!.duration > 0) {
              audio!.currentTime = startOffset % audio!.duration;
            } else {
              audio!.currentTime = startOffset;
            }
          } catch {
            // ignore seek errors before buffered
          }
        };
        if (audio.readyState >= 1) {
          applyStart();
        } else {
          audio.addEventListener('loadedmetadata', applyStart, { once: true });
        }
      }
    }

    const aVol = Math.min(1, Math.max(0, audioTrack?.audioVolume ?? 0.85));
    const vVol = Math.min(1, Math.max(0, audioTrack?.videoVolume ?? 0.2));
    audio.muted = isMuted || aVol <= 0.005;
    audio.volume = isMuted ? 0 : aVol;
    if (videoRef?.current) {
      videoRef.current.volume = isMuted ? 0 : vVol;
      videoRef.current.muted = isMuted || vVol <= 0.01;
    }
  }, [audioTrack?.audioUrl, audioTrack?.startSec, audioTrack?.audioVolume, audioTrack?.videoVolume, isMuted, videoRef]);

  // Play / pause + smooth periodic drift sync with video
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio || !audioTrack?.audioUrl) return;

    const shouldPlay = isActive && !isPaused;
    if (!shouldPlay) {
      audio.pause();
      return;
    }

    const startOffset = Math.max(0, audioTrack.startSec || 0);
    const syncToVideo = () => {
      const vid = videoRef?.current;
      if (!vid || !Number.isFinite(audio.duration) || audio.duration <= 0) return;
      const desired = (startOffset + (vid.currentTime || 0)) % audio.duration;
      if (Math.abs(audio.currentTime - desired) > 0.65) {
        try {
          audio.currentTime = desired;
        } catch {
          // ignore seek errors before metadata is ready
        }
      }
    };

    if (videoRef?.current) {
      syncToVideo();
    }

    audio.play().catch(() => {
      // Browser autoplay policy may pause until user interacts (unmute/tap)
    });

    const interval = videoRef?.current ? window.setInterval(syncToVideo, 1400) : null;
    return () => {
      if (interval !== null) window.clearInterval(interval);
    };
  }, [audioTrack?.audioUrl, audioTrack?.startSec, isActive, isPaused, isMuted, videoRef]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current.src = '';
        audioRef.current = null;
      }
      loadedUrlRef.current = '';
    };
  }, []);

  return audioRef;
}
