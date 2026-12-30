import { useCallback, useEffect, useRef, useState } from 'react';
import type { SocialAudioAttachment } from '../types';
import { useResolvedMediaUrl } from '../socialMedia';

interface UseSyncedAudioTrackOptions {
  audioTrack?: SocialAudioAttachment | null;
  videoRef?: React.RefObject<HTMLVideoElement | null>;
  isActive: boolean;
  isPaused: boolean;
  isMuted: boolean;
}

export interface SyncedAudioResult {
  audioRef: React.MutableRefObject<HTMLAudioElement | null>;
  isAudioPlaying: boolean;
  isAudioBlocked: boolean;
  unmuteAndPlay: () => Promise<void>;
}

/**
 * Keeps an attached Halal Islamic Nasheed / audio track synchronized with a video element
 * (or plays standalone for image/text stories and photo posts), guaranteed to bypass browser autoplay
 * restrictions via direct synchronous video DOM event binding and user gesture unlockers.
 */
export function useSyncedAudioTrack({
  audioTrack,
  videoRef,
  isActive,
  isPaused,
  isMuted,
}: UseSyncedAudioTrackOptions): SyncedAudioResult {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const loadedUrlRef = useRef<string>('');
  const [isAudioPlaying, setIsAudioPlaying] = useState(false);
  const [isAudioBlocked, setIsAudioBlocked] = useState(false);

  // Resolve custom audio URL (handles direct HTTP/HTTPS links and blob/media:... chunked storage)
  const resolvedUrl = useResolvedMediaUrl(audioTrack?.audioUrl);

  // Sync audio source & volume whenever track/mute changes
  useEffect(() => {
    const url = resolvedUrl || '';
    if (!url) {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current.src = '';
        audioRef.current = null;
      }
      loadedUrlRef.current = '';
      setIsAudioPlaying(false);
      setIsAudioBlocked(false);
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
  }, [
    resolvedUrl,
    audioTrack?.startSec,
    audioTrack?.audioVolume,
    audioTrack?.videoVolume,
    isMuted,
    videoRef,
  ]);

  // Precise time synchronization helper
  const syncToVideo = useCallback(() => {
    const audio = audioRef.current;
    if (!audio || !Number.isFinite(audio.duration) || audio.duration <= 0) return;
    const vid = videoRef?.current;
    const startOffset = Math.max(0, audioTrack?.startSec || 0);
    const desired = vid
      ? (startOffset + (vid.currentTime || 0)) % audio.duration
      : startOffset;
    if (Math.abs(audio.currentTime - desired) > 0.45) {
      try {
        audio.currentTime = desired;
      } catch {
        // metadata pending
      }
    }
  }, [audioTrack?.startSec, videoRef]);

  // Synchronous DOM event listeners on native video element.
  // Crucial: When the user clicks play on the native video player, the 'play' event fires
  // within the user gesture callstack, which allows audio.play() to succeed without autoplay blockage!
  useEffect(() => {
    const vid = videoRef?.current;
    if (!vid) return;

    const handleVideoPlay = () => {
      const audio = audioRef.current;
      if (!audio || !resolvedUrl) return;
      syncToVideo();
      const p = audio.play();
      if (p && typeof p.then === 'function') {
        p.then(() => {
          setIsAudioPlaying(true);
          setIsAudioBlocked(false);
        }).catch((err: unknown) => {
          console.warn('Audio play deferred waiting for user gesture:', err);
          setIsAudioBlocked(true);
        });
      }
    };

    const handleVideoPause = () => {
      if (audioRef.current && !audioRef.current.paused) {
        audioRef.current.pause();
        setIsAudioPlaying(false);
      }
    };

    const handleVideoSeeking = () => {
      syncToVideo();
    };

    const handleVideoEnded = () => {
      if (audioRef.current && !audioRef.current.paused) {
        audioRef.current.pause();
        setIsAudioPlaying(false);
      }
    };

    vid.addEventListener('play', handleVideoPlay);
    vid.addEventListener('playing', handleVideoPlay);
    vid.addEventListener('pause', handleVideoPause);
    vid.addEventListener('seeking', handleVideoSeeking);
    vid.addEventListener('seeked', handleVideoSeeking);
    vid.addEventListener('ended', handleVideoEnded);

    return () => {
      vid.removeEventListener('play', handleVideoPlay);
      vid.removeEventListener('playing', handleVideoPlay);
      vid.removeEventListener('pause', handleVideoPause);
      vid.removeEventListener('seeking', handleVideoSeeking);
      vid.removeEventListener('seeked', handleVideoSeeking);
      vid.removeEventListener('ended', handleVideoEnded);
    };
  }, [videoRef, resolvedUrl, syncToVideo]);

  // Reactive state play / pause effect (for standalone audio, reels, stories, or external play toggle)
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio || !resolvedUrl) return;

    const shouldPlay = isActive && !isPaused;
    if (!shouldPlay) {
      if (!audio.paused) {
        audio.pause();
        setIsAudioPlaying(false);
      }
      return;
    }

    syncToVideo();
    const p = audio.play();
    if (p && typeof p.then === 'function') {
      p.then(() => {
        setIsAudioPlaying(true);
        setIsAudioBlocked(false);
      }).catch((err: unknown) => {
        console.warn('Autoplay prevented synced audio, waiting for user gesture:', err);
        setIsAudioBlocked(true);
      });
    }

    const interval = videoRef?.current ? window.setInterval(syncToVideo, 1200) : null;
    return () => {
      if (interval !== null) window.clearInterval(interval);
    };
  }, [isActive, isPaused, resolvedUrl, syncToVideo, videoRef]);

  // Global gesture unlocker: if autoplay was blocked by the browser, the very next click or tap anywhere
  // on the page will automatically resume and unblock the audio playback seamlessly.
  useEffect(() => {
    if (!isAudioBlocked) return;

    const handleGestureUnlock = () => {
      const audio = audioRef.current;
      const shouldPlay = isActive && !isPaused;
      if (audio && shouldPlay) {
        audio
          .play()
          .then(() => {
            setIsAudioBlocked(false);
            setIsAudioPlaying(true);
          })
          .catch(() => {});
      }
    };

    window.addEventListener('pointerdown', handleGestureUnlock, { once: true, capture: true });
    window.addEventListener('click', handleGestureUnlock, { once: true, capture: true });

    return () => {
      window.removeEventListener('pointerdown', handleGestureUnlock, { capture: true });
      window.removeEventListener('click', handleGestureUnlock, { capture: true });
    };
  }, [isAudioBlocked, isActive, isPaused]);

  // Direct manual trigger to unmute and play
  const unmuteAndPlay = useCallback(async () => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.muted = false;
    syncToVideo();
    try {
      await audio.play();
      setIsAudioPlaying(true);
      setIsAudioBlocked(false);
    } catch (e) {
      console.warn('Manual audio play failed:', e);
    }
  }, [syncToVideo]);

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

  return {
    audioRef,
    isAudioPlaying,
    isAudioBlocked,
    unmuteAndPlay,
  };
}
