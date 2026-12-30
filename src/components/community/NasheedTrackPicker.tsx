import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, Music2, Pause, Play, Search, SlidersHorizontal, Trash2, Volume2, X } from 'lucide-react';
import type { Language, NasheedCategory, NasheedTrack, SocialAudioAttachment } from '../../types';

interface NasheedTrackPickerProps {
  language: Language;
  tracks: NasheedTrack[];
  value: SocialAudioAttachment | null;
  onChange: (next: SocialAudioAttachment | null) => void;
  hasVideo?: boolean;
  compact?: boolean;
}

function fmtSec(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${r.toString().padStart(2, '0')}`;
}

export const NasheedTrackPicker: React.FC<NasheedTrackPickerProps> = ({
  language,
  tracks,
  value,
  onChange,
  hasVideo = false,
  compact = false,
}) => {
  const isBn = language === 'bn';
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [cat, setCat] = useState<'all' | NasheedCategory>('all');
  const [draft, setDraft] = useState<SocialAudioAttachment | null>(value);
  const [previewId, setPreviewId] = useState<string | null>(null);
  const [previewDuration, setPreviewDuration] = useState(180);
  const previewAudioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    if (open) {
      setDraft(value);
    } else if (previewAudioRef.current) {
      previewAudioRef.current.pause();
      setPreviewId(null);
    }
  }, [open, value]);

  useEffect(() => {
    return () => {
      if (previewAudioRef.current) {
        previewAudioRef.current.pause();
        previewAudioRef.current.src = '';
      }
    };
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tracks.filter((t) => {
      if (cat !== 'all' && t.category !== cat) return false;
      if (!q) return true;
      return t.title.toLowerCase().includes(q) || t.artist.toLowerCase().includes(q);
    });
  }, [tracks, search, cat]);

  const stopPreview = () => {
    if (previewAudioRef.current) {
      previewAudioRef.current.pause();
    }
    setPreviewId(null);
  };

  const togglePreview = (track: NasheedTrack, startAt = 0) => {
    let audio = previewAudioRef.current;
    if (!audio) {
      audio = new Audio();
      audio.preload = 'none';
      audio.onloadedmetadata = () => {
        if (Number.isFinite(audio!.duration) && audio!.duration > 0) {
          setPreviewDuration(Math.max(15, Math.floor(audio!.duration)));
        }
      };
      audio.onended = () => setPreviewId(null);
      previewAudioRef.current = audio;
    }

    if (previewId === track.id) {
      stopPreview();
      return;
    }

    if (audio.src !== track.audioUrl) {
      audio.src = track.audioUrl;
      audio.load();
    }
    audio.volume = draft?.id === track.id ? draft.audioVolume : 0.85;
    try {
      audio.currentTime = Math.max(0, startAt);
    } catch {
      // wait for metadata
    }
    audio.play().catch(() => {});
    setPreviewId(track.id);
  };

  const selectTrack = (track: NasheedTrack) => {
    const next: SocialAudioAttachment = {
      id: track.id,
      title: track.title,
      artist: track.artist,
      audioUrl: track.audioUrl,
      startSec: draft?.id === track.id ? draft.startSec : 0,
      audioVolume: draft?.id === track.id ? draft.audioVolume : 0.85,
      videoVolume: draft?.id === track.id ? draft.videoVolume : hasVideo ? 0.25 : 0,
    };
    setDraft(next);
    if (track.durationSec && track.durationSec > 10) {
      setPreviewDuration(track.durationSec);
    }
    togglePreview(track, next.startSec);
  };

  const handleApply = () => {
    stopPreview();
    onChange(draft);
    setOpen(false);
  };

  const maxStart = Math.max(30, Math.min(360, previewDuration - 5));

  return (
    <>
      {value ? (
        <div
          className={`flex items-center justify-between gap-2.5 rounded-xl px-3 ${
            compact ? 'py-2' : 'py-2.5'
          }`}
          style={{ background: 'var(--fm-accent-soft)' }}
        >
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="flex items-center gap-2.5 min-w-0 flex-1 text-left cursor-pointer"
          >
            <span
              className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0"
              style={{ background: 'var(--fm-accent)', color: '#fff' }}
            >
              <Music2 className="w-4 h-4" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-xs font-semibold truncate" style={{ color: 'var(--fm-text)' }}>
                {value.title}
              </span>
              <span className="block text-[11px] truncate tabular-nums" style={{ color: 'var(--fm-muted)' }}>
                {value.artist} · {fmtSec(value.startSec)} · {Math.round(value.audioVolume * 100)}%
                {hasVideo ? ` / ${isBn ? 'মূল' : 'Orig'} ${Math.round(value.videoVolume * 100)}%` : ''}
              </span>
            </span>
          </button>
          <button
            type="button"
            onClick={() => onChange(null)}
            className="p-2 rounded-lg cursor-pointer hover:opacity-80 shrink-0"
            style={{ color: 'var(--fm-muted)' }}
            aria-label="Remove nasheed"
            title={isBn ? 'নাশিদ সরান' : 'Remove nasheed'}
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className={`w-full flex items-center justify-between gap-2 rounded-xl px-3 ${
            compact ? 'py-2' : 'py-2.5'
          } text-xs font-medium cursor-pointer transition-opacity hover:opacity-90`}
          style={{ background: 'var(--fm-surface-2)', color: 'var(--fm-text)' }}
        >
          <span className="inline-flex items-center gap-2">
            <Music2 className="w-4 h-4" style={{ color: 'var(--fm-accent)' }} />
            <span>{isBn ? 'নাশিদ / ব্যাকগ্রাউন্ড অডিও যুক্ত করুন' : 'Add Nasheed audio'}</span>
          </span>
          <span className="text-[11px]" style={{ color: 'var(--fm-muted)' }}>
            {isBn ? 'বাছাই করুন' : 'Browse'}
          </span>
        </button>
      )}

      {open &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-[240] bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
            onClick={() => {
              stopPreview();
              setOpen(false);
            }}
          >
            <div
              className="w-full sm:max-w-lg max-h-[86dvh] rounded-t-3xl sm:rounded-3xl flex flex-col overflow-hidden shadow-2xl"
              style={{
                background: 'var(--fm-surface)',
                border: '1px solid var(--fm-line)',
              }}
              onClick={(e) => e.stopPropagation()}
            >
              {/* Drag indicator for mobile */}
              <div className="sm:hidden w-10 h-1 rounded-full bg-white/20 mx-auto mt-2.5" />

              {/* Header */}
              <div
                className="px-5 py-3.5 flex items-center justify-between border-b"
                style={{ borderColor: 'var(--fm-line)' }}
              >
                <div>
                  <h3 className="font-display text-base font-bold" style={{ color: 'var(--fm-text)' }}>
                    {isBn ? 'নাশিদ নির্বাচন করুন' : 'Add Nasheed Audio'}
                  </h3>
                  <p className="text-[11px]" style={{ color: 'var(--fm-muted)' }}>
                    {isBn ? 'যেকোনো ট্র্যাক শুনে ভিডিওর সাথে সিঙ্ক করুন' : 'Preview a track and balance its volume'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    stopPreview();
                    setOpen(false);
                  }}
                  className="w-9 h-9 rounded-full flex items-center justify-center cursor-pointer"
                  style={{ color: 'var(--fm-muted)', background: 'var(--fm-surface-2)' }}
                  aria-label="Close picker"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Search & Segmented Filter */}
              <div className="px-5 pt-3.5 pb-2 space-y-2.5">
                <div className="relative">
                  <Search
                    className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2"
                    style={{ color: 'var(--fm-muted)' }}
                  />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder={isBn ? 'নাশিদ বা শিল্পী খুঁজুন...' : 'Search nasheed or artist...'}
                    className="fm-input w-full pl-9 pr-3 py-2 text-xs"
                  />
                </div>

                <div
                  className="flex items-center gap-1 p-1 rounded-xl overflow-x-auto"
                  style={{ background: 'var(--fm-surface-2)' }}
                >
                  {(
                    [
                      { id: 'all', en: 'All', bn: 'সব' },
                      { id: 'bangla', en: 'Bangla', bn: 'বাংলা' },
                      { id: 'arabic', en: 'Arabic', bn: 'আরবি' },
                      { id: 'tilawat', en: 'Tilawat', bn: 'তিলাওয়াত' },
                      { id: 'community', en: 'Community', bn: 'কমিউনিটি' },
                    ] as const
                  ).map((t) => {
                    const active = cat === t.id;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setCat(t.id)}
                        className="px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                        style={{
                          background: active ? 'var(--fm-surface)' : 'transparent',
                          color: active ? 'var(--fm-text)' : 'var(--fm-muted)',
                        }}
                      >
                        {isBn ? t.bn : t.en}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Track List */}
              <div className="flex-1 overflow-y-auto px-3 py-1 divide-y" style={{ borderColor: 'var(--fm-line)' }}>
                {filtered.length === 0 ? (
                  <p className="text-xs text-center py-8" style={{ color: 'var(--fm-muted)' }}>
                    {isBn ? 'কোনো নাশিদ পাওয়া যায়নি।' : 'No matching nasheeds found.'}
                  </p>
                ) : (
                  filtered.map((t) => {
                    const selected = draft?.id === t.id;
                    const playing = previewId === t.id;
                    return (
                      <div
                        key={t.id}
                        className="flex items-center gap-3 px-2 py-2.5 rounded-xl transition-colors"
                        style={{
                          background: selected ? 'var(--fm-accent-soft)' : 'transparent',
                          borderColor: 'var(--fm-line)',
                        }}
                      >
                        <button
                          type="button"
                          onClick={() => togglePreview(t, selected ? draft?.startSec || 0 : 0)}
                          className="w-10 h-10 rounded-full flex items-center justify-center shrink-0 cursor-pointer"
                          style={{
                            background: playing ? 'var(--fm-accent)' : 'var(--fm-surface-2)',
                            color: playing ? '#fff' : 'var(--fm-text)',
                          }}
                          aria-label={playing ? 'Pause preview' : 'Play preview'}
                        >
                          {playing ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 ml-0.5" />}
                        </button>

                        <button
                          type="button"
                          onClick={() => selectTrack(t)}
                          className="flex-1 min-w-0 text-left cursor-pointer"
                        >
                          <div className="text-xs font-semibold truncate" style={{ color: 'var(--fm-text)' }}>
                            {t.title}
                          </div>
                          <div className="text-[11px] truncate" style={{ color: 'var(--fm-muted)' }}>
                            {t.artist}
                            {t.category === 'tilawat'
                              ? isBn ? ' · তিলাওয়াত' : ' · Tilawat'
                              : t.category === 'arabic'
                                ? isBn ? ' · আরবি' : ' · Arabic'
                                : t.category === 'bangla'
                                  ? isBn ? ' · বাংলা' : ' · Bangla'
                                  : ''}
                          </div>
                        </button>

                        <button
                          type="button"
                          onClick={() => selectTrack(t)}
                          className="w-8 h-8 rounded-full flex items-center justify-center shrink-0 cursor-pointer"
                          style={{
                            background: selected ? 'var(--fm-accent)' : 'var(--fm-surface-2)',
                            color: selected ? '#fff' : 'var(--fm-muted)',
                          }}
                          aria-label="Select track"
                        >
                          {selected ? <Check className="w-4 h-4" /> : <Music2 className="w-3.5 h-3.5" />}
                        </button>
                      </div>
                    );
                  })
                )}
              </div>

              {/* Clean Mixer Controls for Selected Track */}
              {draft && (
                <div
                  className="px-5 py-3.5 border-t space-y-2.5"
                  style={{ borderColor: 'var(--fm-line)', background: 'var(--fm-surface-2)' }}
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-semibold inline-flex items-center gap-1.5" style={{ color: 'var(--fm-text)' }}>
                      <SlidersHorizontal className="w-3.5 h-3.5" style={{ color: 'var(--fm-accent)' }} />
                      <span className="truncate max-w-[200px]">{draft.title}</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        stopPreview();
                        setDraft(null);
                      }}
                      className="text-[11px] cursor-pointer hover:underline"
                      style={{ color: 'var(--fm-muted)' }}
                    >
                      {isBn ? 'মুছে ফেলুন' : 'Clear'}
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-5 gap-y-2">
                    <label className="space-y-1">
                      <span className="flex justify-between text-[11px] tabular-nums" style={{ color: 'var(--fm-muted)' }}>
                        <span>{isBn ? 'শুরুর সময়' : 'Start at'}</span>
                        <span style={{ color: 'var(--fm-text)' }}>{fmtSec(draft.startSec)}</span>
                      </span>
                      <input
                        type="range"
                        min={0}
                        max={maxStart}
                        step={1}
                        value={Math.min(maxStart, draft.startSec)}
                        onChange={(e) => {
                          const s = Number(e.target.value);
                          setDraft((prev) => (prev ? { ...prev, startSec: s } : prev));
                          if (previewAudioRef.current && previewId === draft.id) {
                            try {
                              previewAudioRef.current.currentTime = s;
                            } catch {
                              // ignore
                            }
                          }
                        }}
                        className="w-full accent-[var(--fm-accent)]"
                      />
                    </label>

                    <label className="space-y-1">
                      <span className="flex justify-between text-[11px] tabular-nums" style={{ color: 'var(--fm-muted)' }}>
                        <span className="inline-flex items-center gap-1">
                          <Volume2 className="w-3 h-3" />
                          {isBn ? 'নাশিদ ভলিউম' : 'Nasheed volume'}
                        </span>
                        <span style={{ color: 'var(--fm-text)' }}>{Math.round(draft.audioVolume * 100)}%</span>
                      </span>
                      <input
                        type="range"
                        min={0.1}
                        max={1}
                        step={0.05}
                        value={draft.audioVolume}
                        onChange={(e) => {
                          const v = Number(e.target.value);
                          setDraft((prev) => (prev ? { ...prev, audioVolume: v } : prev));
                          if (previewAudioRef.current && previewId === draft.id) {
                            previewAudioRef.current.volume = v;
                          }
                        }}
                        className="w-full accent-[var(--fm-accent)]"
                      />
                    </label>

                    {hasVideo && (
                      <label className="space-y-1 sm:col-span-2">
                        <span className="flex justify-between text-[11px] tabular-nums" style={{ color: 'var(--fm-muted)' }}>
                          <span>{isBn ? 'ভিডিওর আসল সাউন্ড' : 'Original video sound'}</span>
                          <span style={{ color: 'var(--fm-text)' }}>
                            {draft.videoVolume === 0
                              ? isBn ? 'মিউট' : 'Muted'
                              : `${Math.round(draft.videoVolume * 100)}%`}
                          </span>
                        </span>
                        <input
                          type="range"
                          min={0}
                          max={1}
                          step={0.05}
                          value={draft.videoVolume}
                          onChange={(e) =>
                            setDraft((prev) => (prev ? { ...prev, videoVolume: Number(e.target.value) } : prev))
                          }
                          className="w-full accent-[var(--fm-accent)]"
                        />
                      </label>
                    )}
                  </div>
                </div>
              )}

              {/* Footer Actions */}
              <div
                className="px-5 py-3 border-t flex items-center justify-end gap-2.5"
                style={{ borderColor: 'var(--fm-line)' }}
              >
                <button
                  type="button"
                  onClick={() => {
                    stopPreview();
                    setOpen(false);
                  }}
                  className="px-4 py-2 rounded-xl text-xs font-medium cursor-pointer"
                  style={{ color: 'var(--fm-muted)' }}
                >
                  {isBn ? 'বাতিল' : 'Cancel'}
                </button>
                <button
                  type="button"
                  onClick={handleApply}
                  className="fm-btn-primary px-5 py-2 text-xs font-semibold cursor-pointer"
                >
                  {isBn ? 'যুক্ত করুন' : 'Done'}
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </>
  );
};
