import React, { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import type { User } from 'firebase/auth';
import {
  Heart,
  Link2,
  Music2,
  Pause,
  Play,
  Plus,
  Repeat,
  Search,
  Shuffle,
  SkipBack,
  SkipForward,
  Trash2,
  UploadCloud,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type { CommunityProfile, Language, NasheedCategory, NasheedTrack } from '../../types';
import { sanitizeHttpUrl } from '../../data/communityData';
import {
  formatBytesCompact,
  isSupportedAudioFile,
  MAX_AUDIO_BYTES,
  MAX_VIDEO_MB_LABEL,
  uploadSocialAudio,
} from '../../socialMedia';
import { createSocialNasheed, deleteSocialNasheed } from '../../communityFirebase';

interface SocialNasheedViewProps {
  language: Language;
  fbUser: User | null;
  isAdmin: boolean;
  myProfile: CommunityProfile;
  tracks: NasheedTrack[];
  currentTrack: NasheedTrack | null;
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  volume: number;
  muted: boolean;
  loopOne: boolean;
  shuffle: boolean;
  favoriteIds: string[];
  audioError: string | null;
  onSelectTrack: (track: NasheedTrack) => void;
  onTogglePlay: () => void;
  onPrev: () => void;
  onNext: () => void;
  onSeek: (timeSec: number) => void;
  onVolumeChange: (val: number) => void;
  onToggleMute: () => void;
  onToggleLoop: () => void;
  onToggleShuffle: () => void;
  onToggleFavorite: (trackId: string) => void;
  onRequestSignIn: () => void;
  onStatusToast: (msg: string) => void;
}

function fmtSec(sec: number): string {
  if (!Number.isFinite(sec) || sec <= 0) return '0:00';
  const s = Math.floor(sec);
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${r.toString().padStart(2, '0')}`;
}

export const SocialNasheedView: React.FC<SocialNasheedViewProps> = ({
  language,
  fbUser,
  isAdmin,
  myProfile,
  tracks,
  currentTrack,
  isPlaying,
  currentTime,
  duration,
  volume,
  muted,
  loopOne,
  shuffle,
  favoriteIds,
  audioError,
  onSelectTrack,
  onTogglePlay,
  onPrev,
  onNext,
  onSeek,
  onVolumeChange,
  onToggleMute,
  onToggleLoop,
  onToggleShuffle,
  onToggleFavorite,
  onRequestSignIn,
  onStatusToast,
}) => {
  const isBn = language === 'bn';
  const [category, setCategory] = useState<'all' | NasheedCategory | 'favorites'>('all');
  const [search, setSearch] = useState('');

  // Add Nasheed Modal
  const [addOpen, setAddOpen] = useState(false);
  const [sourceType, setSourceType] = useState<'url' | 'file'>('file');
  const [title, setTitle] = useState('');
  const [artist, setArtist] = useState('');
  const [trackCat, setTrackCat] = useState<NasheedCategory>('bangla');
  const [audioUrl, setAudioUrl] = useState('');
  const [audioFile, setAudioFile] = useState<File | null>(null);
  const [description, setDescription] = useState('');
  const [uploadPct, setUploadPct] = useState(0);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const favSet = useMemo(() => new Set(favoriteIds), [favoriteIds]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tracks.filter((t) => {
      if (category === 'favorites' && !favSet.has(t.id)) return false;
      if (category === 'community' && t.isBuiltIn) return false;
      if (
        category !== 'all' &&
        category !== 'favorites' &&
        category !== 'community' &&
        t.category !== category
      ) {
        return false;
      }
      if (!q) return true;
      return (
        t.title.toLowerCase().includes(q) ||
        t.artist.toLowerCase().includes(q) ||
        (t.description || '').toLowerCase().includes(q)
      );
    });
  }, [tracks, category, search, favSet]);

  const handleAddNasheed = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fbUser) {
      onRequestSignIn();
      return;
    }
    if (title.trim().length < 2) {
      setFormError(isBn ? 'নাশিদের শিরোনাম লিখুন।' : 'Please enter a track title.');
      return;
    }
    setSaving(true);
    setFormError(null);
    setUploadPct(0);
    try {
      let finalUrl = '';
      if (sourceType === 'file') {
        if (!audioFile) {
          throw new Error(isBn ? 'একটি অডিও ফাইল নির্বাচন করুন।' : 'Please choose an audio file.');
        }
        const uploaded = await uploadSocialAudio(fbUser, audioFile, setUploadPct);
        finalUrl = uploaded.url;
      } else {
        const clean = sanitizeHttpUrl(audioUrl);
        if (!clean) {
          throw new Error(isBn ? 'বৈধ https:// অডিও লিংক দিন।' : 'Enter a valid https:// audio URL.');
        }
        finalUrl = clean;
      }

      await createSocialNasheed(fbUser, myProfile, {
        title: title.trim(),
        artist: artist.trim() || myProfile.username,
        category: trackCat,
        audioUrl: finalUrl,
        description: description.trim(),
      });

      setAddOpen(false);
      setTitle('');
      setArtist('');
      setAudioUrl('');
      setAudioFile(null);
      setDescription('');
      setUploadPct(0);
      onStatusToast(isBn ? 'নাশিদ লাইব্রেরিতে যুক্ত হয়েছে!' : 'Nasheed added to library!');
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Could not add nasheed.');
    } finally {
      setSaving(false);
    }
  };

  const categoryLabel = (c: NasheedCategory) => {
    if (c === 'bangla') return isBn ? 'বাংলা' : 'Bangla';
    if (c === 'arabic') return isBn ? 'আরবি' : 'Arabic';
    if (c === 'tilawat') return isBn ? 'তিলাওয়াত' : 'Tilawat';
    return isBn ? 'কমিউনিটি' : 'Community';
  };

  return (
    <div className="space-y-4">
      {/* Header + Search */}
      <div
        className="fm-card p-4 sm:p-5 space-y-3"
        style={{ background: 'var(--fm-surface)', borderColor: 'var(--fm-line)' }}
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-extrabold flex items-center gap-2" style={{ color: 'var(--fm-text)' }}>
              <Music2 className="w-5 h-5" style={{ color: 'var(--fm-green)' }} />
              <span>{isBn ? 'ইসলামিক নাশিদ ও তিলাওয়াত' : 'Islamic Nasheed & Tilawat'}</span>
            </h2>
            <p className="text-xs" style={{ color: 'var(--fm-muted)' }}>
              {isBn
                ? `${tracks.length}টি অডিও ট্র্যাক · অন্য ট্যাবে গেলেও মিনি-প্লেয়ারে চলতে থাকবে`
                : `${tracks.length} playable tracks · Keeps playing in mini-player while browsing`}
            </p>
          </div>

          <button
            type="button"
            onClick={() => {
              if (!fbUser) {
                onRequestSignIn();
                return;
              }
              setAddOpen(true);
            }}
            className="fm-btn-primary px-3.5 py-2 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>{isBn ? 'নাশিদ যোগ করুন' : 'Add Nasheed'}</span>
          </button>
        </div>

        <div className="flex flex-col sm:flex-row gap-2.5">
          <div className="relative flex-1">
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
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto pt-1">
          {(
            [
              { id: 'all', en: 'All', bn: 'সব' },
              { id: 'bangla', en: 'Bangla', bn: 'বাংলা' },
              { id: 'arabic', en: 'Arabic', bn: 'আরবি' },
              { id: 'tilawat', en: 'Quran Tilawat', bn: 'কুরআন তিলাওয়াত' },
              { id: 'community', en: 'Community', bn: 'কমিউনিটি' },
              { id: 'favorites', en: `Favorites (${favoriteIds.length})`, bn: `পছন্দ (${favoriteIds.length})` },
            ] as const
          ).map((tab) => {
            const active = category === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setCategory(tab.id)}
                className="px-3 py-1.5 rounded-xl border text-xs font-semibold cursor-pointer whitespace-nowrap"
                style={{
                  background: active ? 'var(--fm-accent-soft)' : 'var(--fm-surface-2)',
                  borderColor: active ? 'var(--fm-accent)' : 'var(--fm-line)',
                  color: active ? 'var(--fm-accent)' : 'var(--fm-muted)',
                }}
              >
                {isBn ? tab.bn : tab.en}
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Audio Player Card */}
      {currentTrack && (
        <div
          className="fm-card p-4 sm:p-5 space-y-3"
          style={{
            background:
              'linear-gradient(135deg, var(--fm-surface) 0%, color-mix(in srgb, var(--fm-green) 14%, var(--fm-surface)) 100%)',
            borderColor: 'var(--fm-accent)',
          }}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="text-[11px] font-bold uppercase tracking-wider" style={{ color: 'var(--fm-green)' }}>
                {isPlaying ? (isBn ? 'এখন চলছে' : 'Now Playing') : isBn ? 'বিরতি' : 'Paused'} · {categoryLabel(currentTrack.category)}
              </div>
              <h3 className="font-display text-base sm:text-lg font-extrabold truncate" style={{ color: 'var(--fm-text)' }}>
                {currentTrack.title}
              </h3>
              <p className="text-xs truncate" style={{ color: 'var(--fm-muted)' }}>
                {currentTrack.artist}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onToggleFavorite(currentTrack.id)}
              className="p-2 rounded-full border cursor-pointer"
              style={{
                borderColor: 'var(--fm-line)',
                color: favSet.has(currentTrack.id) ? '#ef4444' : 'var(--fm-muted)',
              }}
              aria-label="Toggle favorite"
            >
              <Heart className={`w-4 h-4 ${favSet.has(currentTrack.id) ? 'fill-red-500' : ''}`} />
            </button>
          </div>

          {audioError && (
            <div className="text-xs font-medium px-3 py-1.5 rounded-lg bg-red-500/10" style={{ color: 'var(--fm-red)' }}>
              {audioError}
            </div>
          )}

          {/* Seek Bar */}
          <div className="space-y-1">
            <input
              type="range"
              min={0}
              max={duration > 0 ? duration : currentTrack.durationSec || 100}
              value={Math.min(currentTime, duration > 0 ? duration : currentTrack.durationSec || 100)}
              onChange={(e) => onSeek(Number(e.target.value))}
              className="w-full accent-emerald-500 cursor-pointer"
            />
            <div className="flex justify-between text-[11px] tabular-nums" style={{ color: 'var(--fm-muted)' }}>
              <span>{fmtSec(currentTime)}</span>
              <span>{fmtSec(duration > 0 ? duration : currentTrack.durationSec || 0)}</span>
            </div>
          </div>

          {/* Controls */}
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onToggleShuffle}
                className="p-2 rounded-full cursor-pointer"
                style={{ color: shuffle ? 'var(--fm-green)' : 'var(--fm-muted)' }}
                title="Shuffle"
              >
                <Shuffle className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={onPrev}
                className="p-2 rounded-full cursor-pointer"
                style={{ color: 'var(--fm-text)' }}
                aria-label="Previous track"
              >
                <SkipBack className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={onTogglePlay}
                className="w-11 h-11 rounded-full bg-emerald-500 hover:bg-emerald-600 text-white flex items-center justify-center shadow-lg cursor-pointer"
                aria-label={isPlaying ? 'Pause' : 'Play'}
              >
                {isPlaying ? <Pause className="w-5 h-5" /> : <Play className="w-5 h-5 ml-0.5 fill-white" />}
              </button>
              <button
                type="button"
                onClick={onNext}
                className="p-2 rounded-full cursor-pointer"
                style={{ color: 'var(--fm-text)' }}
                aria-label="Next track"
              >
                <SkipForward className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={onToggleLoop}
                className="p-2 rounded-full cursor-pointer"
                style={{ color: loopOne ? 'var(--fm-green)' : 'var(--fm-muted)' }}
                title="Repeat one"
              >
                <Repeat className="w-4 h-4" />
              </button>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onToggleMute}
                className="p-1.5 cursor-pointer"
                style={{ color: 'var(--fm-muted)' }}
                aria-label={muted ? 'Unmute' : 'Mute'}
              >
                {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
              </button>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={muted ? 0 : volume}
                onChange={(e) => onVolumeChange(Number(e.target.value))}
                className="w-20 accent-emerald-500 cursor-pointer"
                aria-label="Volume"
              />
            </div>
          </div>
        </div>
      )}

      {/* Track List */}
      <div className="space-y-2">
        {filtered.length === 0 ? (
          <div className="fm-card p-8 text-center text-xs" style={{ color: 'var(--fm-muted)' }}>
            {isBn ? 'এই ফিল্টারে কোনো নাশিদ পাওয়া যায়নি।' : 'No tracks match your filter.'}
          </div>
        ) : (
          filtered.map((t) => {
            const active = currentTrack?.id === t.id;
            const canDelete = !t.isBuiltIn && (isAdmin || fbUser?.uid === t.addedByUid);
            return (
              <div
                key={t.id}
                className="fm-card p-3 flex items-center gap-3 transition-colors"
                style={{
                  background: active ? 'var(--fm-accent-soft)' : 'var(--fm-surface)',
                  borderColor: active ? 'var(--fm-accent)' : 'var(--fm-line)',
                }}
              >
                <button
                  type="button"
                  onClick={() => (active ? onTogglePlay() : onSelectTrack(t))}
                  className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 cursor-pointer"
                  style={{
                    background: active ? '#10b981' : 'var(--fm-surface-2)',
                    color: active ? '#fff' : 'var(--fm-text)',
                  }}
                  aria-label={active && isPlaying ? 'Pause' : 'Play'}
                >
                  {active && isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 ml-0.5" />}
                </button>

                <button
                  type="button"
                  onClick={() => onSelectTrack(t)}
                  className="flex-1 min-w-0 text-left cursor-pointer"
                >
                  <div className="text-sm font-bold truncate" style={{ color: 'var(--fm-text)' }}>
                    {t.title}
                  </div>
                  <div className="text-[11px] truncate" style={{ color: 'var(--fm-muted)' }}>
                    {t.artist} · {categoryLabel(t.category)}
                    {t.durationSec ? ` · ${fmtSec(t.durationSec)}` : ''}
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => onToggleFavorite(t.id)}
                  className="p-2 cursor-pointer"
                  style={{ color: favSet.has(t.id) ? '#ef4444' : 'var(--fm-muted)' }}
                  aria-label="Favorite track"
                >
                  <Heart className={`w-4 h-4 ${favSet.has(t.id) ? 'fill-red-500' : ''}`} />
                </button>

                {canDelete && (
                  <button
                    type="button"
                    onClick={async () => {
                      await deleteSocialNasheed(t.id);
                      onStatusToast(isBn ? 'ট্র্যাক মুছে ফেলা হয়েছে।' : 'Track deleted.');
                    }}
                    className="p-2 cursor-pointer opacity-75 hover:opacity-100"
                    style={{ color: 'var(--fm-red)' }}
                    title="Delete track"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* Add Nasheed Modal (Portaled) */}
      {addOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-[220] bg-black/75 backdrop-blur-xs flex items-center justify-center p-4"
            onClick={() => !saving && setAddOpen(false)}
          >
            <form
              onSubmit={handleAddNasheed}
              className="fm-card w-full max-w-md p-5 space-y-4 max-h-[90dvh] overflow-y-auto"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between">
                <h3 className="font-display text-base font-extrabold" style={{ color: 'var(--fm-text)' }}>
                  {isBn ? 'নতুন নাশিদ যুক্ত করুন' : 'Add Nasheed to Library'}
                </h3>
                <button type="button" onClick={() => setAddOpen(false)} className="cursor-pointer">
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setSourceType('file')}
                  className="py-2 rounded-xl border text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  style={{
                    background: sourceType === 'file' ? 'var(--fm-accent-soft)' : 'var(--fm-surface-2)',
                    borderColor: sourceType === 'file' ? 'var(--fm-accent)' : 'var(--fm-line)',
                    color: sourceType === 'file' ? 'var(--fm-accent)' : 'var(--fm-muted)',
                  }}
                >
                  <UploadCloud className="w-3.5 h-3.5" />
                  {isBn ? 'অডিও আপলোড' : 'Upload MP3'}
                </button>
                <button
                  type="button"
                  onClick={() => setSourceType('url')}
                  className="py-2 rounded-xl border text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  style={{
                    background: sourceType === 'url' ? 'var(--fm-accent-soft)' : 'var(--fm-surface-2)',
                    borderColor: sourceType === 'url' ? 'var(--fm-accent)' : 'var(--fm-line)',
                    color: sourceType === 'url' ? 'var(--fm-accent)' : 'var(--fm-muted)',
                  }}
                >
                  <Link2 className="w-3.5 h-3.5" />
                  {isBn ? 'অডিও লিংক' : 'HTTPS Link'}
                </button>
              </div>

              {sourceType === 'file' ? (
                <label
                  className="block rounded-xl border border-dashed p-4 text-center cursor-pointer"
                  style={{ background: 'var(--fm-surface-2)', borderColor: 'var(--fm-line)' }}
                >
                  <div className="text-xs font-semibold" style={{ color: 'var(--fm-text)' }}>
                    {audioFile
                      ? `${audioFile.name} (${formatBytesCompact(audioFile.size)})`
                      : isBn
                        ? `MP3/M4A/OGG/WAV নির্বাচন করুন (সর্বোচ্চ ${MAX_VIDEO_MB_LABEL})`
                        : `Choose MP3/M4A/OGG/WAV (up to ${MAX_VIDEO_MB_LABEL})`}
                  </div>
                  <input
                    type="file"
                    accept="audio/mpeg,audio/mp3,audio/mp4,audio/x-m4a,audio/ogg,audio/wav,.mp3,.m4a,.ogg,.wav"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0] || null;
                      setFormError(null);
                      if (f && !isSupportedAudioFile(f)) {
                        setFormError(isBn ? 'সাপোর্টেড ফরম্যাট: MP3, M4A, OGG, WAV।' : 'Supported: MP3, M4A, OGG, WAV.');
                        return;
                      }
                      if (f && f.size > MAX_AUDIO_BYTES) {
                        setFormError(isBn ? `সর্বোচ্চ ${MAX_VIDEO_MB_LABEL}।` : `Max ${MAX_VIDEO_MB_LABEL}.`);
                        return;
                      }
                      setAudioFile(f);
                      if (f && !title) setTitle(f.name.replace(/\.[^.]+$/, ''));
                    }}
                  />
                </label>
              ) : (
                <input
                  type="url"
                  value={audioUrl}
                  onChange={(e) => setAudioUrl(e.target.value)}
                  placeholder="https://example.com/nasheed.mp3"
                  className="fm-input w-full px-3 py-2 text-xs"
                />
              )}

              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
                maxLength={120}
                placeholder={isBn ? 'নাশিদের শিরোনাম' : 'Track title'}
                className="fm-input w-full px-3 py-2 text-sm"
              />

              <input
                type="text"
                value={artist}
                onChange={(e) => setArtist(e.target.value)}
                maxLength={80}
                placeholder={isBn ? 'শিল্পীর নাম' : 'Artist / Reciter'}
                className="fm-input w-full px-3 py-2 text-sm"
              />

              <select
                value={trackCat}
                onChange={(e) => setTrackCat(e.target.value as NasheedCategory)}
                className="fm-input w-full px-3 py-2 text-xs font-semibold"
              >
                <option value="bangla">{isBn ? 'বাংলা নাশিদ' : 'Bangla Nasheed'}</option>
                <option value="arabic">{isBn ? 'আরবি নাশিদ' : 'Arabic Nasheed'}</option>
                <option value="tilawat">{isBn ? 'কুরআন তিলাওয়াত' : 'Quran Tilawat'}</option>
                <option value="community">{isBn ? 'কমিউনিটি শেয়ার' : 'Community Share'}</option>
              </select>

              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                rows={2}
                maxLength={300}
                placeholder={isBn ? 'সংক্ষিপ্ত নোট (ঐচ্ছিক)' : 'Short note (optional)'}
                className="fm-input w-full px-3 py-2 text-xs resize-none"
              />

              {saving && sourceType === 'file' && uploadPct > 0 && (
                <div className="space-y-1">
                  <div className="flex justify-between text-[11px]" style={{ color: 'var(--fm-muted)' }}>
                    <span>{isBn ? 'আপলোড হচ্ছে...' : 'Uploading audio...'}</span>
                    <span>{uploadPct}%</span>
                  </div>
                  <div className="h-1.5 rounded-full overflow-hidden" style={{ background: 'var(--fm-surface-2)' }}>
                    <div className="h-full bg-emerald-500 transition-all" style={{ width: `${uploadPct}%` }} />
                  </div>
                </div>
              )}

              {formError && (
                <div className="text-xs font-medium" style={{ color: 'var(--fm-red)' }}>
                  {formError}
                </div>
              )}

              <button
                type="submit"
                disabled={saving}
                className="fm-btn-primary w-full py-2.5 text-xs font-bold cursor-pointer disabled:opacity-50"
              >
                {saving ? (isBn ? 'সেভ হচ্ছে...' : 'Saving...') : isBn ? 'লাইব্রেরিতে যুক্ত করুন' : 'Add to Library'}
              </button>
            </form>
          </div>,
          document.body
        )}
    </div>
  );
};
