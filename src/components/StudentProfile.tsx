import React, { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  Camera,
  Check,
  ExternalLink,
  GraduationCap,
  Printer,
  Save,
  Trash2,
  User,
  Users,
} from 'lucide-react';
import type { AcademicLevel, FocusmateState, StudentProfile } from '../types';
import { calculateStreak, compressAvatarImage } from '../utils/storage';
import { ZihnoraLogo } from './ZihnoraLogo';

interface StudentProfileProps {
  state: FocusmateState;
  onUpdateProfile: (patch: Partial<StudentProfile>) => void;
}

const BOARDS = [
  'Dhaka',
  'Rajshahi',
  'Chattogram',
  'Cumilla',
  'Sylhet',
  'Jessore',
  'Dinajpur',
  'Barishal',
  'Mymensingh',
  'Madrasah',
  'Technical',
];

const GROUPS = ['Science', 'Business Studies', 'Humanities', 'Other'];

export const StudentProfileView: React.FC<StudentProfileProps> = ({
  state,
  onUpdateProfile,
}) => {
  const isBn = state.settings.language === 'bn';
  const [draft, setDraft] = useState<StudentProfile>(state.studentProfile);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<'form' | 'sheet'>('form');

  useEffect(() => {
    setDraft(state.studentProfile);
  }, [state.studentProfile]);

  const totalHours = useMemo(() => {
    const mins = Object.values(state.days).reduce((acc, d) => acc + d.focusMinutes, 0);
    return (mins / 60).toFixed(1);
  }, [state.days]);

  const streak = useMemo(() => calculateStreak(state.days), [state.days]);

  const updateDraft = (field: keyof StudentProfile, value: string | null) => {
    setDraft((prev) => ({ ...prev, [field]: value }));
  };

  const handlePhotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setPhotoError(null);
    try {
      const compressed = await compressAvatarImage(file);
      const next = { ...draft, avatarDataUrl: compressed };
      setDraft(next);
      onUpdateProfile({ avatarDataUrl: compressed });
      setSavedNotice(isBn ? 'প্রোফাইল ছবি সংরক্ষিত হয়েছে' : 'Profile photo saved');
      window.setTimeout(() => setSavedNotice(null), 2200);
    } catch {
      setPhotoError(isBn ? 'ছবি আপলোড করা যায়নি।' : 'Could not load selected image.');
    }
  };

  const handleSaveForm = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateProfile(draft);
    setSavedNotice(isBn ? 'স্টুডেন্ট প্রোফাইল সংরক্ষিত হয়েছে!' : 'Student Profile saved successfully!');
    window.setTimeout(() => setSavedNotice(null), 2500);
  };

  const handlePrint = () => {
    onUpdateProfile(draft);
    window.setTimeout(() => window.print(), 60);
  };

  const inIframe = typeof window !== 'undefined' && window.self !== window.top;

  return (
    <div className="space-y-6">
      {/* Header */}
      <section className="no-print fm-hero fm-hero-atmosphere p-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-extrabold flex items-center gap-2">
            <User className="w-6 h-6" style={{ color: 'var(--fm-accent)' }} />
            <span>{isBn ? 'স্টুডেন্ট প্রোফাইল ও প্রিন্ট' : 'Student Profile'}</span>
          </h1>
          <p className="text-xs mt-1" style={{ color: 'var(--fm-muted)' }}>
            {isBn
              ? 'ব্যক্তিগত, একাডেমিক, SSC, HSC ও পারিবারিক তথ্য সংরক্ষণ ও প্রিন্ট / PDF'
              : 'Personal, Academic, SSC, HSC & Family records with Print / PDF export'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setViewMode(viewMode === 'form' ? 'sheet' : 'form')}
            className="fm-btn-secondary px-3.5 py-2.5 text-xs font-bold cursor-pointer"
          >
            {viewMode === 'form'
              ? isBn ? 'প্রিন্ট প্রিভিউ শিট' : 'Preview Print Sheet'
              : isBn ? 'ফর্ম এডিট করুন' : 'Edit Profile Form'}
          </button>
          <button
            type="button"
            onClick={handlePrint}
            className="fm-btn-primary px-5 py-2.5 text-sm flex items-center gap-2 cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            <span>{isBn ? 'প্রিন্ট / PDF' : 'Print / PDF'}</span>
          </button>
          {inIframe && (
            <a
              href={window.location.href}
              target="_blank"
              rel="noopener noreferrer"
              className="fm-btn-secondary px-3 py-2.5 text-xs font-bold flex items-center gap-1.5"
              title={isBn ? 'নতুন ট্যাবে খুলে প্রিন্ট করুন' : 'Open in new tab for printing'}
            >
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          )}
        </div>
      </section>

      {savedNotice && (
        <div
          className="no-print px-4 py-3 rounded-xl border flex items-center gap-2 text-xs font-bold"
          style={{
            background: 'rgba(90, 216, 166, 0.1)',
            borderColor: 'var(--fm-green)',
            color: 'var(--fm-green)',
          }}
        >
          <Check className="w-4 h-4" />
          <span>{savedNotice}</span>
        </div>
      )}

      {/* Interactive Structured Student Profile Form */}
      {viewMode === 'form' && (
        <form onSubmit={handleSaveForm} className="no-print space-y-6">
          {/* Photo + Quick Identity Header */}
          <section className="fm-card fm-hero-atmosphere p-6 flex flex-wrap items-center gap-5">
            <div
              className="w-24 h-24 rounded-full p-[3px] shrink-0 shadow-lg"
              style={{
                background: 'linear-gradient(135deg, var(--fm-accent), var(--fm-cyan), var(--fm-violet))',
              }}
            >
              <div
                className="w-full h-full rounded-full overflow-hidden flex items-center justify-center font-display text-3xl font-extrabold border-2"
                style={{
                  borderColor: 'var(--fm-surface)',
                  background: 'var(--fm-input)',
                  color: 'var(--fm-accent)',
                }}
              >
                {draft.avatarDataUrl ? (
                  <img src={draft.avatarDataUrl} alt={draft.fullName} className="w-full h-full object-cover" />
                ) : (
                  (draft.fullName || 'Z').charAt(0).toUpperCase()
                )}
              </div>
            </div>

            <div className="flex-1 min-w-[220px] space-y-2.5">
              <div>
                <div className="font-display text-lg font-extrabold">{draft.fullName || 'Student Scholar'}</div>
                <div className="text-xs" style={{ color: 'var(--fm-muted)' }}>
                  {draft.targetExam || 'Academic Scholar'} · {totalHours}h {isBn ? 'ফোকাস' : 'Focus'} · {streak}d {isBn ? 'স্ট্রিক' : 'Streak'}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <label className="fm-btn-primary px-4 py-2 text-xs flex items-center gap-1.5 cursor-pointer">
                  <Camera className="w-3.5 h-3.5" />
                  <span>{isBn ? 'ছবি আপলোড / পরিবর্তন' : 'Upload / Change Photo'}</span>
                  <input type="file" accept="image/*" onChange={handlePhotoChange} className="hidden" />
                </label>
                {draft.avatarDataUrl && (
                  <button
                    type="button"
                    onClick={() => {
                      updateDraft('avatarDataUrl', null);
                      onUpdateProfile({ avatarDataUrl: null });
                    }}
                    className="fm-btn-secondary px-3 py-2 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                    style={{ color: 'var(--fm-red)' }}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>{isBn ? 'ছবি সরান' : 'Remove Photo'}</span>
                  </button>
                )}
                {photoError && (
                  <span className="text-xs" style={{ color: 'var(--fm-red)' }}>
                    {photoError}
                  </span>
                )}
              </div>
            </div>

            <button
              type="submit"
              className="fm-btn-primary px-5 py-3 text-sm flex items-center gap-2 cursor-pointer"
            >
              <Save className="w-4 h-4" />
              <span>{isBn ? 'প্রোফাইল সেভ করুন' : 'Save Profile'}</span>
            </button>
          </section>

          {/* 1. Personal Information */}
          <section className="fm-card p-6 space-y-4">
            <h2 className="font-display text-lg font-extrabold flex items-center gap-2">
              <User className="w-5 h-5" style={{ color: 'var(--fm-accent)' }} />
              <span>{isBn ? '১. ব্যক্তিগত তথ্য (Personal Info)' : '1. Personal Information'}</span>
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--fm-muted)' }}>
                  {isBn ? 'পূর্ণ নাম' : 'Full Name'}
                </label>
                <input
                  type="text"
                  value={draft.fullName}
                  onChange={(e) => updateDraft('fullName', e.target.value)}
                  className="fm-input w-full px-3.5 py-2.5 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--fm-muted)' }}>
                  {isBn ? 'ইমেইল' : 'Email Address'}
                </label>
                <input
                  type="email"
                  value={draft.email}
                  onChange={(e) => updateDraft('email', e.target.value)}
                  placeholder="student@example.com"
                  className="fm-input w-full px-3.5 py-2.5 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--fm-muted)' }}>
                  {isBn ? 'মোবাইল নম্বর' : 'Phone Number'}
                </label>
                <input
                  type="text"
                  value={draft.phone}
                  onChange={(e) => updateDraft('phone', e.target.value)}
                  placeholder="+8801..."
                  className="fm-input w-full px-3.5 py-2.5 text-sm font-mono-num"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--fm-muted)' }}>
                  {isBn ? 'জন্ম তারিখ' : 'Date of Birth'}
                </label>
                <input
                  type="date"
                  value={draft.dateOfBirth}
                  onChange={(e) => updateDraft('dateOfBirth', e.target.value)}
                  className="fm-input w-full px-3.5 py-2.5 text-sm font-mono-num"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--fm-muted)' }}>
                  {isBn ? 'লিঙ্গ' : 'Gender'}
                </label>
                <select
                  value={draft.gender}
                  onChange={(e) => updateDraft('gender', e.target.value)}
                  className="fm-input w-full px-3.5 py-2.5 text-sm"
                >
                  <option value="Male">Male</option>
                  <option value="Female">Female</option>
                  <option value="Other">Other</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--fm-muted)' }}>
                  {isBn ? 'রক্তের গ্রুপ' : 'Blood Group'}
                </label>
                <select
                  value={draft.bloodGroup}
                  onChange={(e) => updateDraft('bloodGroup', e.target.value)}
                  className="fm-input w-full px-3.5 py-2.5 text-sm"
                >
                  {['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'].map((bg) => (
                    <option key={bg} value={bg}>
                      {bg}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--fm-muted)' }}>
                  {isBn ? 'জাতীয়তা' : 'Nationality'}
                </label>
                <input
                  type="text"
                  value={draft.nationality}
                  onChange={(e) => updateDraft('nationality', e.target.value)}
                  className="fm-input w-full px-3.5 py-2.5 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--fm-muted)' }}>
                  {isBn ? 'ধর্ম' : 'Religion'}
                </label>
                <input
                  type="text"
                  value={draft.religion}
                  onChange={(e) => updateDraft('religion', e.target.value)}
                  className="fm-input w-full px-3.5 py-2.5 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--fm-muted)' }}>
                  {isBn ? 'একাডেমিক স্তর' : 'Academic Level'}
                </label>
                <select
                  value={draft.academicLevel || state.settings.academicLevel || 'hsc'}
                  onChange={(e) => updateDraft('academicLevel', e.target.value as AcademicLevel)}
                  className="fm-input w-full px-3.5 py-2.5 text-sm"
                >
                  <option value="junior">{isBn ? 'নিম্ন মাধ্যমিক (৬ষ্ঠ–৮ম)' : 'Junior (Class 6–8)'}</option>
                  <option value="ssc">{isBn ? 'মাধ্যমিক (SSC ৯ম–১০ম)' : 'SSC (Class 9–10)'}</option>
                  <option value="hsc">{isBn ? 'উচ্চ মাধ্যমিক (HSC ১১–১২)' : 'HSC (Class 11–12)'}</option>
                  <option value="admission">{isBn ? 'অ্যাডমিশন (বিশ্ববিদ্যালয়/মেডিকেল/বুয়েট)' : 'Admission (Varsity/Medical/BUET)'}</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--fm-muted)' }}>
                  {isBn ? 'লক্ষ্য পরীক্ষা' : 'Target Exam / Goal'}
                </label>
                <input
                  type="text"
                  value={draft.targetExam}
                  onChange={(e) => updateDraft('targetExam', e.target.value)}
                  className="fm-input w-full px-3.5 py-2.5 text-sm"
                />
              </div>

              <div className="sm:col-span-2 lg:col-span-1">
                <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--fm-muted)' }}>
                  {isBn ? 'বর্তমান ঠিকানা' : 'Present Address'}
                </label>
                <input
                  type="text"
                  value={draft.presentAddress}
                  onChange={(e) => updateDraft('presentAddress', e.target.value)}
                  className="fm-input w-full px-3.5 py-2.5 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--fm-muted)' }}>
                  {isBn ? 'স্থায়ী ঠিকানা' : 'Permanent Address'}
                </label>
                <input
                  type="text"
                  value={draft.permanentAddress}
                  onChange={(e) => updateDraft('permanentAddress', e.target.value)}
                  className="fm-input w-full px-3.5 py-2.5 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--fm-muted)' }}>
                  {isBn ? 'ব্যক্তিগত লক্ষ্যবাণী' : 'Personal Motto'}
                </label>
                <input
                  type="text"
                  value={draft.motto}
                  onChange={(e) => updateDraft('motto', e.target.value)}
                  className="fm-input w-full px-3.5 py-2.5 text-sm"
                />
              </div>
            </div>
          </section>

          {/* 2. SSC Information */}
          <section className="fm-card p-6 space-y-4">
            <h2 className="font-display text-lg font-extrabold flex items-center gap-2">
              <BookOpen className="w-5 h-5" style={{ color: 'var(--fm-cyan)' }} />
              <span>{isBn ? '২. এসএসসি (SSC) তথ্য' : '2. SSC Academic Information'}</span>
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--fm-muted)' }}>
                  {isBn ? 'বিদ্যালয়ের নাম (School)' : 'School / Institution Name'}
                </label>
                <input
                  type="text"
                  value={draft.sscSchool}
                  onChange={(e) => updateDraft('sscSchool', e.target.value)}
                  placeholder="e.g., Ideal School & College"
                  className="fm-input w-full px-3.5 py-2.5 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--fm-muted)' }}>
                  {isBn ? 'শিক্ষাবোর্ড (Board)' : 'Education Board'}
                </label>
                <select
                  value={draft.sscBoard}
                  onChange={(e) => updateDraft('sscBoard', e.target.value)}
                  className="fm-input w-full px-3.5 py-2.5 text-sm"
                >
                  {BOARDS.map((b) => (
                    <option key={b} value={b}>
                      {b}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--fm-muted)' }}>
                  {isBn ? 'বিভাগ (Group)' : 'Group'}
                </label>
                <select
                  value={draft.sscGroup}
                  onChange={(e) => updateDraft('sscGroup', e.target.value)}
                  className="fm-input w-full px-3.5 py-2.5 text-sm"
                >
                  {GROUPS.map((g) => (
                    <option key={g} value={g}>
                      {g}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--fm-muted)' }}>
                  {isBn ? 'পাশের সাল' : 'Passing Year'}
                </label>
                <input
                  type="text"
                  value={draft.sscYear}
                  onChange={(e) => updateDraft('sscYear', e.target.value)}
                  placeholder="2024"
                  className="fm-input w-full px-3.5 py-2.5 text-sm font-mono-num"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--fm-muted)' }}>
                  {isBn ? 'রোল নম্বর' : 'Roll Number'}
                </label>
                <input
                  type="text"
                  value={draft.sscRoll}
                  onChange={(e) => updateDraft('sscRoll', e.target.value)}
                  className="fm-input w-full px-3.5 py-2.5 text-sm font-mono-num"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--fm-muted)' }}>
                  {isBn ? 'রেজিস্ট্রেশন নম্বর' : 'Registration Number'}
                </label>
                <input
                  type="text"
                  value={draft.sscReg}
                  onChange={(e) => updateDraft('sscReg', e.target.value)}
                  className="fm-input w-full px-3.5 py-2.5 text-sm font-mono-num"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--fm-muted)' }}>
                  {isBn ? 'জিপিএ (GPA)' : 'GPA / Grade'}
                </label>
                <input
                  type="text"
                  value={draft.sscGpa}
                  onChange={(e) => updateDraft('sscGpa', e.target.value)}
                  placeholder="5.00"
                  className="fm-input w-full px-3.5 py-2.5 text-sm font-mono-num"
                />
              </div>
            </div>
          </section>

          {/* 3. HSC Information */}
          <section className="fm-card p-6 space-y-4">
            <h2 className="font-display text-lg font-extrabold flex items-center gap-2">
              <GraduationCap className="w-5 h-5" style={{ color: 'var(--fm-gold)' }} />
              <span>{isBn ? '৩. এইচএসসি (HSC) তথ্য' : '3. HSC Academic Information'}</span>
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--fm-muted)' }}>
                  {isBn ? 'কলেজের নাম (College)' : 'College / Institution Name'}
                </label>
                <input
                  type="text"
                  value={draft.hscCollege}
                  onChange={(e) => updateDraft('hscCollege', e.target.value)}
                  placeholder="e.g., Notre Dame College"
                  className="fm-input w-full px-3.5 py-2.5 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--fm-muted)' }}>
                  {isBn ? 'শিক্ষাবোর্ড (Board)' : 'Education Board'}
                </label>
                <select
                  value={draft.hscBoard}
                  onChange={(e) => updateDraft('hscBoard', e.target.value)}
                  className="fm-input w-full px-3.5 py-2.5 text-sm"
                >
                  {BOARDS.map((b) => (
                    <option key={b} value={b}>
                      {b}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--fm-muted)' }}>
                  {isBn ? 'বিভাগ (Group)' : 'Group'}
                </label>
                <select
                  value={draft.hscGroup}
                  onChange={(e) => updateDraft('hscGroup', e.target.value)}
                  className="fm-input w-full px-3.5 py-2.5 text-sm"
                >
                  {GROUPS.map((g) => (
                    <option key={g} value={g}>
                      {g}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--fm-muted)' }}>
                  {isBn ? 'পাশের সাল / সেশন' : 'Passing Year / Session'}
                </label>
                <input
                  type="text"
                  value={draft.hscYear}
                  onChange={(e) => updateDraft('hscYear', e.target.value)}
                  placeholder="2026"
                  className="fm-input w-full px-3.5 py-2.5 text-sm font-mono-num"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--fm-muted)' }}>
                  {isBn ? 'রোল নম্বর' : 'Roll Number'}
                </label>
                <input
                  type="text"
                  value={draft.hscRoll}
                  onChange={(e) => updateDraft('hscRoll', e.target.value)}
                  className="fm-input w-full px-3.5 py-2.5 text-sm font-mono-num"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--fm-muted)' }}>
                  {isBn ? 'রেজিস্ট্রেশন নম্বর' : 'Registration Number'}
                </label>
                <input
                  type="text"
                  value={draft.hscReg}
                  onChange={(e) => updateDraft('hscReg', e.target.value)}
                  className="fm-input w-full px-3.5 py-2.5 text-sm font-mono-num"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--fm-muted)' }}>
                  {isBn ? 'জিপিএ (GPA)' : 'GPA / Expected'}
                </label>
                <input
                  type="text"
                  value={draft.hscGpa}
                  onChange={(e) => updateDraft('hscGpa', e.target.value)}
                  placeholder="5.00"
                  className="fm-input w-full px-3.5 py-2.5 text-sm font-mono-num"
                />
              </div>
            </div>
          </section>

          {/* 4. Family Information */}
          <section className="fm-card p-6 space-y-4">
            <h2 className="font-display text-lg font-extrabold flex items-center gap-2">
              <Users className="w-5 h-5" style={{ color: 'var(--fm-green)' }} />
              <span>{isBn ? '৪. পারিবারিক তথ্য (Family Info)' : '4. Family Information'}</span>
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--fm-muted)' }}>
                  {isBn ? 'পিতার নাম' : "Father's Name"}
                </label>
                <input
                  type="text"
                  value={draft.fatherName}
                  onChange={(e) => updateDraft('fatherName', e.target.value)}
                  className="fm-input w-full px-3.5 py-2.5 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--fm-muted)' }}>
                  {isBn ? 'পিতার পেশা' : "Father's Occupation"}
                </label>
                <input
                  type="text"
                  value={draft.fatherOccupation}
                  onChange={(e) => updateDraft('fatherOccupation', e.target.value)}
                  className="fm-input w-full px-3.5 py-2.5 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--fm-muted)' }}>
                  {isBn ? 'পিতার মোবাইল' : "Father's Phone"}
                </label>
                <input
                  type="text"
                  value={draft.fatherPhone}
                  onChange={(e) => updateDraft('fatherPhone', e.target.value)}
                  className="fm-input w-full px-3.5 py-2.5 text-sm font-mono-num"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--fm-muted)' }}>
                  {isBn ? 'মাতার নাম' : "Mother's Name"}
                </label>
                <input
                  type="text"
                  value={draft.motherName}
                  onChange={(e) => updateDraft('motherName', e.target.value)}
                  className="fm-input w-full px-3.5 py-2.5 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--fm-muted)' }}>
                  {isBn ? 'মাতার পেশা' : "Mother's Occupation"}
                </label>
                <input
                  type="text"
                  value={draft.motherOccupation}
                  onChange={(e) => updateDraft('motherOccupation', e.target.value)}
                  className="fm-input w-full px-3.5 py-2.5 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--fm-muted)' }}>
                  {isBn ? 'মাতার মোবাইল' : "Mother's Phone"}
                </label>
                <input
                  type="text"
                  value={draft.motherPhone}
                  onChange={(e) => updateDraft('motherPhone', e.target.value)}
                  className="fm-input w-full px-3.5 py-2.5 text-sm font-mono-num"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--fm-muted)' }}>
                  {isBn ? 'অভিভাবকের নাম (Guardian)' : 'Local Guardian Name'}
                </label>
                <input
                  type="text"
                  value={draft.guardianName}
                  onChange={(e) => updateDraft('guardianName', e.target.value)}
                  className="fm-input w-full px-3.5 py-2.5 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--fm-muted)' }}>
                  {isBn ? 'জরুরি যোগাযোগ নম্বর' : 'Emergency Contact'}
                </label>
                <input
                  type="text"
                  value={draft.emergencyContact}
                  onChange={(e) => updateDraft('emergencyContact', e.target.value)}
                  className="fm-input w-full px-3.5 py-2.5 text-sm font-mono-num"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--fm-muted)' }}>
                  {isBn ? 'নিজ জেলা (Home District)' : 'Home District'}
                </label>
                <input
                  type="text"
                  value={draft.homeDistrict}
                  onChange={(e) => updateDraft('homeDistrict', e.target.value)}
                  className="fm-input w-full px-3.5 py-2.5 text-sm"
                />
              </div>
            </div>

            <div className="pt-3 flex flex-wrap justify-end gap-3">
              <button
                type="button"
                onClick={handlePrint}
                className="fm-btn-secondary px-5 py-3 text-sm font-bold flex items-center gap-2 cursor-pointer"
              >
                <Printer className="w-4 h-4" />
                <span>{isBn ? 'প্রিন্ট / PDF ডাউনলোড' : 'Print / Save as PDF'}</span>
              </button>
              <button
                type="submit"
                className="fm-btn-primary px-6 py-3 text-sm flex items-center gap-2 cursor-pointer"
              >
                <Save className="w-4 h-4" />
                <span>{isBn ? 'সব তথ্য সেভ করুন' : 'Save Complete Profile'}</span>
              </button>
            </div>
          </section>
        </form>
      )}

      {/* Printable Complete Student Profile Sheet (always mounted for window.print(), also viewable in Sheet mode) */}
      <section
        id="printable-student-profile"
        className={`fm-card p-7 sm:p-9 space-y-6 ${viewMode === 'form' ? 'hidden print:block' : 'block'}`}
      >
        <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b" style={{ borderColor: 'var(--fm-line)' }}>
          <div className="flex items-center gap-3.5">
            <ZihnoraLogo size={42} />
            <div>
              <div className="text-[10px] font-extrabold uppercase tracking-[0.2em]" style={{ color: 'var(--fm-cyan)' }}>
                ZIHNORA STUDENT PROFILE DOSSIER
              </div>
              <h2 className="font-display text-2xl font-extrabold">
                {draft.fullName || 'Student Scholar'}
              </h2>
              <div className="text-xs mt-0.5" style={{ color: 'var(--fm-muted)' }}>
                {draft.targetExam || 'Scholar'} · {totalHours}h Total Focus · {streak}d Streak
              </div>
            </div>
          </div>

          <div
            className="w-24 h-24 rounded-2xl border-2 overflow-hidden shrink-0 flex items-center justify-center font-display text-3xl font-extrabold"
            style={{ borderColor: 'var(--fm-accent)', background: 'var(--fm-input)' }}
          >
            {draft.avatarDataUrl ? (
              <img src={draft.avatarDataUrl} alt={draft.fullName} className="w-full h-full object-cover" />
            ) : (
              (draft.fullName || 'Z').charAt(0).toUpperCase()
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-xs">
          <div className="space-y-2.5">
            <h3 className={`text-xs font-extrabold uppercase pb-1 border-b ${isBn ? 'tracking-normal' : 'tracking-wider'}`} style={{ color: 'var(--fm-accent)', borderColor: 'var(--fm-line)' }}>
              {isBn ? 'ব্যক্তিগত তথ্য' : 'Personal Information'}
            </h3>
            <div><span style={{ color: 'var(--fm-muted)' }}>Email:</span> <strong>{draft.email || '—'}</strong></div>
            <div><span style={{ color: 'var(--fm-muted)' }}>Phone:</span> <strong className="font-mono-num">{draft.phone || '—'}</strong></div>
            <div><span style={{ color: 'var(--fm-muted)' }}>Date of Birth:</span> <strong className="font-mono-num">{draft.dateOfBirth || '—'}</strong></div>
            <div><span style={{ color: 'var(--fm-muted)' }}>Gender / Blood Group:</span> <strong>{draft.gender} · {draft.bloodGroup}</strong></div>
            <div><span style={{ color: 'var(--fm-muted)' }}>Nationality / Religion:</span> <strong>{draft.nationality} · {draft.religion}</strong></div>
            <div><span style={{ color: 'var(--fm-muted)' }}>Present Address:</span> <strong>{draft.presentAddress || '—'}</strong></div>
            <div><span style={{ color: 'var(--fm-muted)' }}>Permanent Address:</span> <strong>{draft.permanentAddress || '—'}</strong></div>
          </div>

          <div className="space-y-2.5">
            <h3 className={`text-xs font-extrabold uppercase pb-1 border-b ${isBn ? 'tracking-normal' : 'tracking-wider'}`} style={{ color: 'var(--fm-green)', borderColor: 'var(--fm-line)' }}>
              {isBn ? 'পারিবারিক তথ্য' : 'Family Information'}
            </h3>
            <div><span style={{ color: 'var(--fm-muted)' }}>Father:</span> <strong>{draft.fatherName || '—'}</strong> ({draft.fatherOccupation || '—'})</div>
            <div><span style={{ color: 'var(--fm-muted)' }}>Father Phone:</span> <strong className="font-mono-num">{draft.fatherPhone || '—'}</strong></div>
            <div><span style={{ color: 'var(--fm-muted)' }}>Mother:</span> <strong>{draft.motherName || '—'}</strong> ({draft.motherOccupation || '—'})</div>
            <div><span style={{ color: 'var(--fm-muted)' }}>Mother Phone:</span> <strong className="font-mono-num">{draft.motherPhone || '—'}</strong></div>
            <div><span style={{ color: 'var(--fm-muted)' }}>Local Guardian:</span> <strong>{draft.guardianName || '—'}</strong></div>
            <div><span style={{ color: 'var(--fm-muted)' }}>Emergency Contact:</span> <strong className="font-mono-num">{draft.emergencyContact || '—'}</strong></div>
            <div><span style={{ color: 'var(--fm-muted)' }}>Home District:</span> <strong>{draft.homeDistrict || '—'}</strong></div>
          </div>

          <div className="space-y-2.5">
            <h3 className={`text-xs font-extrabold uppercase pb-1 border-b ${isBn ? 'tracking-normal' : 'tracking-wider'}`} style={{ color: 'var(--fm-cyan)', borderColor: 'var(--fm-line)' }}>
              {isBn ? 'এসএসসি (SSC) তথ্য' : 'SSC Record'}
            </h3>
            <div><span style={{ color: 'var(--fm-muted)' }}>School:</span> <strong>{draft.sscSchool || '—'}</strong></div>
            <div><span style={{ color: 'var(--fm-muted)' }}>Board & Group:</span> <strong>{draft.sscBoard} · {draft.sscGroup}</strong></div>
            <div><span style={{ color: 'var(--fm-muted)' }}>Year & GPA:</span> <strong className="font-mono-num">{draft.sscYear || '—'} · GPA {draft.sscGpa || '—'}</strong></div>
            <div><span style={{ color: 'var(--fm-muted)' }}>Roll / Reg:</span> <strong className="font-mono-num">{draft.sscRoll || '—'} / {draft.sscReg || '—'}</strong></div>
          </div>

          <div className="space-y-2.5">
            <h3 className={`text-xs font-extrabold uppercase pb-1 border-b ${isBn ? 'tracking-normal' : 'tracking-wider'}`} style={{ color: 'var(--fm-gold)', borderColor: 'var(--fm-line)' }}>
              {isBn ? 'এইচএসসি (HSC) তথ্য' : 'HSC Record'}
            </h3>
            <div><span style={{ color: 'var(--fm-muted)' }}>College:</span> <strong>{draft.hscCollege || '—'}</strong></div>
            <div><span style={{ color: 'var(--fm-muted)' }}>Board & Group:</span> <strong>{draft.hscBoard} · {draft.hscGroup}</strong></div>
            <div><span style={{ color: 'var(--fm-muted)' }}>Year & GPA:</span> <strong className="font-mono-num">{draft.hscYear || '—'} · GPA {draft.hscGpa || '—'}</strong></div>
            <div><span style={{ color: 'var(--fm-muted)' }}>Roll / Reg:</span> <strong className="font-mono-num">{draft.hscRoll || '—'} / {draft.hscReg || '—'}</strong></div>
          </div>
        </div>

        {draft.motto && (
          <div className="pt-4 border-t text-xs italic text-center" style={{ borderColor: 'var(--fm-line)', color: 'var(--fm-muted)' }}>
            “{draft.motto}”
          </div>
        )}
      </section>
    </div>
  );
};
