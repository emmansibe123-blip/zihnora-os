import type { AmbientSoundType, Settings } from '../types';

export type ChimeKind =
  | 'focusStart'
  | 'breakStart'
  | 'sessionComplete'
  | 'breakComplete'
  | 'violationAlarm'
  | 'adhanFallback';

let audioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) {
    audioCtx = new Ctx();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

interface ToneSpec {
  freq: number;
  start: number;
  dur: number;
  type?: OscillatorType;
}

function playNotes(notes: ToneSpec[], volume: number): void {
  const ctx = getAudioContext();
  if (!ctx || volume <= 0) return;
  const peak = Math.max(0.01, Math.min(1, volume)) * 0.25;
  const now = ctx.currentTime;

  notes.forEach(({ freq, start, dur, type = 'sine' }) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now + start);
    osc.connect(gain);
    gain.connect(ctx.destination);
    gain.gain.setValueAtTime(0.0001, now + start);
    gain.gain.exponentialRampToValueAtTime(peak, now + start + 0.025);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + start + dur);
    osc.start(now + start);
    osc.stop(now + start + dur + 0.02);
  });
}

export function playChime(kind: ChimeKind, settings: Settings, forceTest = false): void {
  if (!forceTest && !settings.soundEnabled && kind !== 'violationAlarm') return;
  if (
    !forceTest &&
    ((kind === 'focusStart' && !settings.focusStartSound) ||
      (kind === 'breakStart' && !settings.breakStartSound) ||
      (kind === 'sessionComplete' && !settings.sessionAlarm) ||
      (kind === 'breakComplete' && !settings.breakAlarm))
  ) {
    return;
  }

  const vol = forceTest ? Math.max(0.4, settings.soundVolume) : settings.soundVolume;

  switch (kind) {
    case 'focusStart':
      playNotes(
        [
          { freq: 523.25, start: 0, dur: 0.18, type: 'sine' },
          { freq: 659.25, start: 0.14, dur: 0.28, type: 'sine' },
        ],
        vol
      );
      break;
    case 'breakStart':
      playNotes(
        [
          { freq: 659.25, start: 0, dur: 0.18, type: 'triangle' },
          { freq: 587.33, start: 0.16, dur: 0.18, type: 'triangle' },
          { freq: 523.25, start: 0.32, dur: 0.32, type: 'triangle' },
        ],
        vol
      );
      break;
    case 'sessionComplete':
      playNotes(
        [
          { freq: 587.33, start: 0, dur: 0.24, type: 'sine' },
          { freq: 739.99, start: 0.22, dur: 0.24, type: 'sine' },
          { freq: 880, start: 0.44, dur: 0.38, type: 'sine' },
          { freq: 880, start: 0.9, dur: 0.45, type: 'sine' },
        ],
        vol
      );
      break;
    case 'breakComplete':
      playNotes(
        [
          { freq: 440, start: 0, dur: 0.2, type: 'triangle' },
          { freq: 659.25, start: 0.22, dur: 0.22, type: 'triangle' },
          { freq: 880, start: 0.46, dur: 0.35, type: 'triangle' },
        ],
        vol
      );
      break;
    case 'violationAlarm':
      playNotes(
        [
          { freq: 880, start: 0, dur: 0.14, type: 'sawtooth' },
          { freq: 622.25, start: 0.16, dur: 0.16, type: 'sawtooth' },
          { freq: 880, start: 0.34, dur: 0.18, type: 'sawtooth' },
        ],
        Math.max(0.45, vol)
      );
      break;
    case 'adhanFallback':
      playNotes(
        [
          { freq: 293.66, start: 0, dur: 0.45, type: 'sine' },
          { freq: 349.23, start: 0.45, dur: 0.55, type: 'sine' },
          { freq: 440.0, start: 1.0, dur: 0.85, type: 'triangle' },
          { freq: 392.0, start: 1.9, dur: 0.5, type: 'sine' },
          { freq: 349.23, start: 2.4, dur: 0.9, type: 'sine' },
        ],
        Math.max(0.5, vol)
      );
      break;
  }
}

export async function requestNotificationPermission(): Promise<NotificationPermission | 'unsupported'> {
  if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported';
  if (Notification.permission === 'granted' || Notification.permission === 'denied') {
    return Notification.permission;
  }
  try {
    return await Notification.requestPermission();
  } catch {
    return Notification.permission;
  }
}

export function showBrowserNotification(title: string, body: string, enabled: boolean): void {
  if (!enabled || typeof window === 'undefined' || !('Notification' in window)) return;
  if (Notification.permission === 'granted') {
    try {
      new Notification(title, { body });
    } catch {
      // Ignore notification errors in restricted contexts
    }
  }
}

// Offline Web Audio API Ambient Soundscape Synthesizer (Rain, Brown Noise, Deep Focus Drone)
class AmbientEngine {
  private activeNodes: AudioNode[] = [];
  private activeSources: (AudioBufferSourceNode | OscillatorNode)[] = [];
  private masterGain: GainNode | null = null;
  private currentType: AmbientSoundType = 'off';

  public start(type: AmbientSoundType, volume: number): void {
    if (type === 'off') {
      this.stop();
      return;
    }

    const ctx = getAudioContext();
    if (!ctx) return;

    if (this.currentType === type && this.masterGain) {
      this.setVolume(volume);
      return;
    }

    this.stop();
    this.currentType = type;

    const gain = ctx.createGain();
    const targetGain = Math.max(0, Math.min(1, volume)) * 0.28;
    gain.gain.setValueAtTime(0.0001, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.001, targetGain), ctx.currentTime + 0.6);
    gain.connect(ctx.destination);
    this.masterGain = gain;
    this.activeNodes.push(gain);

    if (type === 'rain' || type === 'brown') {
      const bufferSize = ctx.sampleRate * 3;
      const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const data = buffer.getChannelData(0);

      if (type === 'brown') {
        let lastOut = 0;
        for (let i = 0; i < bufferSize; i++) {
          const white = Math.random() * 2 - 1;
          lastOut = (lastOut + 0.02 * white) / 1.02;
          data[i] = lastOut * 3.2;
        }
      } else {
        let b0 = 0;
        let b1 = 0;
        let b2 = 0;
        for (let i = 0; i < bufferSize; i++) {
          const white = Math.random() * 2 - 1;
          b0 = 0.99765 * b0 + white * 0.099046;
          b1 = 0.963 * b1 + white * 0.2965164;
          b2 = 0.57 * b2 + white * 1.0526913;
          data[i] = (b0 + b1 + b2 + white * 0.1848) * 0.14;
        }
      }

      const noise = ctx.createBufferSource();
      noise.buffer = buffer;
      noise.loop = true;

      const filter = ctx.createBiquadFilter();
      if (type === 'brown') {
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(340, ctx.currentTime);
      } else {
        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(1100, ctx.currentTime);
        filter.Q.setValueAtTime(0.55, ctx.currentTime);
      }

      noise.connect(filter);
      filter.connect(gain);
      noise.start();

      this.activeSources.push(noise);
      this.activeNodes.push(filter);
    } else if (type === 'drone') {
      const freqs = [136.1, 204.15, 272.2];
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(480, ctx.currentTime);
      filter.connect(gain);
      this.activeNodes.push(filter);

      freqs.forEach((f, idx) => {
        const osc = ctx.createOscillator();
        const subGain = ctx.createGain();
        osc.type = idx === 1 ? 'triangle' : 'sine';
        osc.frequency.setValueAtTime(f, ctx.currentTime);
        osc.detune.setValueAtTime(idx === 2 ? 3 : -2, ctx.currentTime);
        subGain.gain.setValueAtTime(idx === 0 ? 0.45 : 0.22, ctx.currentTime);
        osc.connect(subGain);
        subGain.connect(filter);
        osc.start();
        this.activeSources.push(osc);
        this.activeNodes.push(subGain);
      });
    }
  }

  public setVolume(volume: number): void {
    const ctx = getAudioContext();
    if (!ctx || !this.masterGain) return;
    const targetGain = Math.max(0.0001, Math.min(1, volume) * 0.28);
    this.masterGain.gain.setTargetAtTime(targetGain, ctx.currentTime, 0.1);
  }

  public stop(): void {
    this.currentType = 'off';
    this.activeSources.forEach((src) => {
      try {
        src.stop();
        src.disconnect();
      } catch {
        // Ignore already stopped sources
      }
    });
    this.activeNodes.forEach((node) => {
      try {
        node.disconnect();
      } catch {
        // Ignore
      }
    });
    this.activeSources = [];
    this.activeNodes = [];
    this.masterGain = null;
  }
}

export const ambientEngine = new AmbientEngine();

export const ADHAN_STREAM_URL = 'https://www.islamcan.com/audio/adhan/azan1.mp3';

class StreamRecitationPlayer {
  private audio: HTMLAudioElement | null = null;
  private currentUrl: string | null = null;
  private listeners: Set<() => void> = new Set();
  public isPlaying = false;
  public currentLabel = '';
  public errorMessage: string | null = null;

  private chainSession = 0;

  public subscribe(fn: () => void): () => void {
    this.listeners.add(fn);
    return () => {
      this.listeners.delete(fn);
    };
  }

  private notify(): void {
    this.listeners.forEach((fn) => fn());
  }

  public playUrl(url: string, label: string, volume = 0.85, onFallback?: () => void): void {
    this.playCandidates([url], label, volume, onFallback);
  }

  public playCandidates(urls: string[], label: string, volume = 0.85, onFallback?: () => void): void {
    const clean = urls.filter(Boolean);
    if (!clean.length) return;
    if (this.currentLabel === label && this.isPlaying) {
      this.stop();
      return;
    }
    this.stop();

    const sid = ++this.chainSession;
    this.currentLabel = label;
    this.errorMessage = null;
    this.isPlaying = true;
    this.notify();

    const tryCandidate = (idx: number) => {
      if (this.chainSession !== sid) return;
      if (idx >= clean.length) {
        this.isPlaying = false;
        this.currentUrl = null;
        this.errorMessage = 'Stream unavailable offline — harmonic tone fallback used.';
        this.notify();
        if (onFallback) onFallback();
        return;
      }

      const candidateUrl = clean[idx];
      try {
        const audio = new Audio(candidateUrl);
        audio.volume = Math.max(0, Math.min(1, volume));
        audio.onended = () => {
          if (this.chainSession !== sid) return;
          this.isPlaying = false;
          this.currentUrl = null;
          this.notify();
        };
        audio.onerror = () => {
          if (this.chainSession !== sid) return;
          tryCandidate(idx + 1);
        };
        this.audio = audio;
        this.currentUrl = candidateUrl;
        audio.play().catch(() => {
          if (this.chainSession !== sid) return;
          tryCandidate(idx + 1);
        });
      } catch {
        tryCandidate(idx + 1);
      }
    };

    tryCandidate(0);
  }

  public playUrls(urls: string[], label: string, volume = 0.85, onFallback?: () => void): void {
    if (this.currentLabel === label && this.isPlaying) {
      this.stop();
      return;
    }
    this.stop();
    const list = urls.filter(Boolean);
    if (!list.length) return;

    const sid = ++this.chainSession;
    this.currentLabel = label;
    this.errorMessage = null;
    this.isPlaying = true;
    this.notify();

    let playedAny = false;
    const playAt = (idx: number) => {
      if (this.chainSession !== sid) return;
      if (idx >= list.length) {
        this.isPlaying = false;
        this.currentUrl = null;
        if (!playedAny && onFallback) {
          this.errorMessage = 'Stream unavailable offline — harmonic tone fallback used.';
          this.notify();
          onFallback();
          return;
        }
        this.notify();
        return;
      }

      const url = list[idx];
      try {
        const audio = new Audio(url);
        audio.volume = Math.max(0, Math.min(1, volume));
        audio.onended = () => {
          if (this.chainSession !== sid) return;
          playedAny = true;
          playAt(idx + 1);
        };
        audio.onerror = () => {
          if (this.chainSession !== sid) return;
          playAt(idx + 1);
        };
        this.audio = audio;
        this.currentUrl = url;
        audio.play().catch(() => {
          if (this.chainSession !== sid) return;
          playAt(idx + 1);
        });
      } catch {
        playAt(idx + 1);
      }
    };

    playAt(0);
  }

  public setVolume(volume: number): void {
    if (this.audio) {
      this.audio.volume = Math.max(0, Math.min(1, volume));
    }
  }

  public stop(): void {
    this.chainSession += 1;
    if (this.audio) {
      try {
        this.audio.onended = null;
        this.audio.onerror = null;
        this.audio.pause();
        this.audio.currentTime = 0;
      } catch {
        // Ignore
      }
      this.audio = null;
    }
    this.isPlaying = false;
    this.currentUrl = null;
    this.notify();
  }
}

export const recitationPlayer = new StreamRecitationPlayer();

export type QuranPlaybackMode = 'arabic-bangla' | 'arabic-only' | 'bangla-only';

export interface SequenceAyahItem {
  num: number;
  arabicUrl: string;
  banglaText: string;
}

class QuranSequencePlayer {
  private audio: HTMLAudioElement | null = null;
  private listeners: Set<() => void> = new Set();
  private sessionId = 0;
  private items: SequenceAyahItem[] = [];
  private currentIdx = 0;

  public isPlaying = false;
  public activeSurahNum: number | null = null;
  public activeAyahNum: number | null = null;
  public activeIndex = 0;
  public phase: 'idle' | 'arabic' | 'bangla' = 'idle';
  public mode: QuranPlaybackMode = 'arabic-bangla';
  public statusMessage: string | null = null;

  public subscribe(fn: () => void): () => void {
    this.listeners.add(fn);
    return () => {
      this.listeners.delete(fn);
    };
  }

  private notify(): void {
    this.listeners.forEach((fn) => fn());
  }

  private clearActiveMedia(): void {
    if (this.audio) {
      try {
        this.audio.onended = null;
        this.audio.onerror = null;
        this.audio.pause();
        this.audio.currentTime = 0;
      } catch {
        // Ignore
      }
      this.audio = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore
      }
    }
  }

  public stop(): void {
    this.sessionId += 1;
    this.clearActiveMedia();
    this.isPlaying = false;
    this.activeSurahNum = null;
    this.activeAyahNum = null;
    this.activeIndex = 0;
    this.phase = 'idle';
    this.notify();
  }

  public startSequence(
    surahNum: number,
    items: SequenceAyahItem[],
    startAyahNum: number,
    mode: QuranPlaybackMode,
    volume = 0.85,
    startIndex?: number
  ): void {
    recitationPlayer.stop();
    this.stop();
    if (!items.length) return;

    const idx =
      typeof startIndex === 'number'
        ? Math.max(0, Math.min(items.length - 1, startIndex))
        : Math.max(
            0,
            items.findIndex((it) => it.num === startAyahNum)
          );

    this.items = items;
    this.currentIdx = idx;
    this.activeIndex = idx;
    this.activeSurahNum = surahNum;
    this.mode = mode;
    this.statusMessage = null;
    this.isPlaying = true;
    const sid = this.sessionId;
    this.runStep(sid, volume);
  }

  public playSingleBangla(
    surahNum: number,
    ayahNum: number,
    banglaText: string,
    volume = 0.85
  ): void {
    recitationPlayer.stop();
    this.stop();
    const sid = ++this.sessionId;
    this.activeSurahNum = surahNum;
    this.activeAyahNum = ayahNum;
    this.phase = 'bangla';
    this.mode = 'bangla-only';
    this.isPlaying = true;
    this.statusMessage = null;
    this.notify();

    this.playBanglaTranslation(
      banglaText,
      volume,
      sid,
      () => {
        if (this.sessionId === sid) this.stop();
      },
      () => {
        if (this.sessionId === sid) {
          this.statusMessage = 'Bangla audio unavailable offline.';
          this.stop();
        }
      }
    );
  }

  private runStep(sid: number, volume: number): void {
    if (this.sessionId !== sid) return;
    if (this.currentIdx >= this.items.length) {
      this.stop();
      return;
    }

    const item = this.items[this.currentIdx];
    this.activeIndex = this.currentIdx;
    this.activeAyahNum = item.num;

    const advance = () => {
      if (this.sessionId !== sid) return;
      this.currentIdx += 1;
      this.runStep(sid, volume);
    };

    if (this.mode === 'bangla-only') {
      this.phase = 'bangla';
      this.notify();
      this.playBanglaTranslation(
        item.banglaText,
        volume,
        sid,
        advance,
        () => {
          if (this.sessionId !== sid) return;
          this.statusMessage = 'Bangla translation audio unavailable offline.';
          this.stop();
        }
      );
      return;
    }

    this.phase = 'arabic';
    this.notify();

    this.playAudioUrl(
      item.arabicUrl,
      volume,
      sid,
      () => {
        if (this.sessionId !== sid) return;
        if (this.mode === 'arabic-bangla' && item.banglaText.trim()) {
          this.phase = 'bangla';
          this.notify();
          this.playBanglaTranslation(item.banglaText, volume, sid, advance, advance);
        } else {
          advance();
        }
      },
      () => {
        if (this.sessionId !== sid) return;
        this.statusMessage = 'Arabic stream unavailable offline.';
        this.stop();
      }
    );
  }

  private playBanglaTranslation(
    text: string,
    volume: number,
    sid: number,
    onDone: () => void,
    onFail: () => void
  ): void {
    if (this.sessionId !== sid) return;
    const clean = text.trim();
    if (!clean) {
      onDone();
      return;
    }

    const ttsUrl = `/api/tts/bn?text=${encodeURIComponent(clean.slice(0, 480))}`;
    this.playAudioUrl(ttsUrl, volume, sid, onDone, () => {
      if (this.sessionId !== sid) return;
      // Fallback to browser Web Speech bn-BD / bn-IN
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        try {
          window.speechSynthesis.cancel();
          const utter = new SpeechSynthesisUtterance(clean);
          const voices = window.speechSynthesis.getVoices();
          const bnVoice = voices.find((v) => v.lang.toLowerCase().startsWith('bn'));
          if (bnVoice) utter.voice = bnVoice;
          utter.lang = bnVoice?.lang || 'bn-BD';
          utter.volume = Math.max(0, Math.min(1, volume));
          utter.rate = 0.96;
          utter.onend = () => {
            if (this.sessionId === sid) onDone();
          };
          utter.onerror = () => {
            if (this.sessionId === sid) onFail();
          };
          window.speechSynthesis.speak(utter);
          return;
        } catch {
          onFail();
          return;
        }
      }
      onFail();
    });
  }

  private playAudioUrl(
    url: string,
    volume: number,
    sid: number,
    onDone: () => void,
    onFail: () => void
  ): void {
    if (this.sessionId !== sid) return;
    try {
      const audio = new Audio(url);
      audio.volume = Math.max(0, Math.min(1, volume));
      audio.onended = () => {
        if (this.sessionId === sid) onDone();
      };
      audio.onerror = () => {
        if (this.sessionId === sid) onFail();
      };
      this.audio = audio;
      audio.play().catch(() => {
        if (this.sessionId === sid) onFail();
      });
    } catch {
      onFail();
    }
  }
}

export const quranSequencePlayer = new QuranSequencePlayer();

