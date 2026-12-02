# ZIHNORA — Complete System Architecture & Developer Debugging Guide

This document provides a complete file-by-file breakdown of the **ZIHNORA — Personal Study, Focus & Salah OS** codebase. It is designed to help you understand the architecture and debug any issues independently.

---

## 1. Root Configuration & Deployment Files

- **`package.json`**: Declares dependencies (`@google/genai`, `firebase`, `react`, `lucide-react`, `express`, `react-markdown`, etc.) and scripts (`npm run dev`, `npm run build`, `npm start`, `npm run lint`).
- **`firebase-applet-config.json`**: Stores the client-side Firebase configuration (API key, project ID, auth domain, firestoreDatabaseId).
- **`firebase-blueprint.json`**: The blueprint schema defining all Firestore collections, field types, and validation constraints.
- **`firestore.rules`**: Production-ready Firestore security rules enforcing role-based access control (`isAdmin()`, `isOwner()`), PII isolation, and payload validation.
- **`vercel.json` / `netlify.toml`**: Hosting and serverless function rewrite rules ensuring SPA routing (`/* -> /index.html`) and API routing (`/api/*`).
- **`server.ts`**: The Node.js Express full-stack entry point used during development (`npm run dev`) and production (`npm start`). It mounts API middleware, static asset serving, and serverless route handlers.

---

## 2. Serverless & Backend API Routes (`/api` & `/netlify`)

- **`netlify/shared/gemini.ts`**: The core AI orchestration layer.
  - Handles `@google/genai` client initialization.
  - Implements multi-API key round-robin rotation (`GEMINI_API_KEY`, `GEMINI_API_KEY_2`, `Gemini_API_Key_3`, `Gemini_API_Key_4`).
  - Implements `enrichBanglishPrompt()` and `BANGLISH_GLOSSARY` to correctly map Romanized Bengali / Banglish chapter names (e.g., *tapgotibidda*, *sthir torit*) to proper NCTB physics/chemistry/biology concepts.
  - Handles model fallbacks (`gemini-4-hydrogen` → `gemini-3.1-flash-lite`) and timeout/quota error recovery.
- **`api/ai/assist.ts` & `api/ai/chat.ts`**: Vercel serverless adapters for AI assist modes (notes, mcq, cq, strategy) and streaming chat.
- **`api/admin/auth.ts`**: Secure passcode verification endpoint using cryptographic timing-safe comparisons (`crypto.timingSafeEqual`) against `CREATOR_ADMIN_PASSCODE`.
- **`api/health.ts`**: Health check endpoint returning AI configuration status and runtime environment.

---

## 3. Client Source Code (`/src`)

### Core Entry & State Management
- **`src/App.tsx`**: Root React component.
  - Manages application state (`FocusmateState`), local accounts, authentication gates (`AuthGateway`), screen lock, and active navigation (`activeNav`).
  - Sets up Firebase Auth listener (`onAuthStateChanged`) and Google redirect result handler.
  - Tracks student attendance login on session start and logout on sign-out.
  - Renders the sticky **"← ড্যাশবোর্ডে ফিরুন"** (Back to Dashboard) navigation bar on mobile/desktop whenever the user enters any non-dashboard section.
- **`src/firebase.ts`**: Firebase integration module.
  - Exports `db`, `auth`, and Google Auth provider.
  - Implements privacy-masked Gmail helper (`maskGmailAddress`: e.g., `rahi***@gmail.com`).
  - Implements automatic attendance tracking (`recordStudentAttendanceLogin`, `recordStudentAttendanceLogout`, `subscribeStudentAttendance`).
  - Implements exam result submission (`submitExamResultToFirestore`, `subscribeExamResults`).
  - Implements live creator announcement publishing (`publishLiveAnnouncementToFirestore`, `subscribeLiveAnnouncement`).
- **`src/types.ts`**: Global TypeScript type definitions and interfaces.
- **`src/index.css`**: Tailwind CSS `@import "tailwindcss";` and custom theme CSS variables (`--fm-bg`, `--fm-accent`, `--fm-cyan`, `--fm-gold`, `--fm-green`, `--fm-red`).

### Utilities (`/src/utils`)
- **`storage.ts`**: LocalStorage state persistence, streak calculations, backup JSON export/import.
- **`challengeEvaluator.ts`**: Phonetic and Banglish answer evaluator for Challenge Arena and Focus Exit Gate. Supports Bangla, English, and Romanized Banglish (numbers, units, synonyms, and Bengali conjuncts like ক্ষ, জ্ঞ).
- **`salah.ts`**: Islamic prayer times calculator, juristic calculation methods, and city presets.
- **`audio.ts`**: Web Audio API chimes, Mishary Alafasy Quran recitation player, and Adhan stream player.
- **`weather.ts`**: Open-Meteo live weather integration and IP geolocation.
- **`idb.ts`**: IndexedDB local vault backup mirror.
- **`usePWAInstall.ts`**: PWA install prompt and offline status hook.

### Components (`/src/components`)
- **`Sidebar.tsx`**: Navigation sidebar with responsive mobile drawer and quick action buttons.
- **`Dashboard.tsx`**: Overview hub with live weather, next salah countdown, daily Quran reflection, productivity metrics, and pinned Creator Live Announcement Banner.
- **`AuthGateway.tsx`**: Google sign-in (restricted to `emmansibe123@gmail.com` for admin role), local account switcher, and secure passcode login.
- **`StudyPlanner.tsx`**: Academic tasks, exam countdowns, syllabus tracker, flashcards, digital notes, mistake log, and **Interactive Creator MCQ Exam Student Runner** (auto-submitting scores to Firestore `examResults`).
- **`CreatorStudioModal.tsx`**: Advanced Creator Studio Pro featuring:
  1. *Converter & Editor*: Auto-converts raw text/files (.txt, .md, .csv, .json, .pdf) or camera photos (OCR) into structured MCQ/CQ/SQ/Notes.
  2. *AI Topic Generator*: Automatically generates high-yield board-standard questions via Gemini.
  3. *Exam Settings*: Duration, marks per question, negative marking, shuffling, publish/draft toggle.
  4. *Attendance Sheet (`📋 অ্যাটেনডেন্স শিট`)*: Total students, Present (green) / Absent (red) indicators, privacy-masked Gmails, and UTF-8 BOM CSV/Excel download.
  5. *Exam Result Merit List (`🏆 এক্সাম রেজাল্ট শিট`)*: Ranked student leaderboards (`1st`, `2nd`, `3rd`...), scores, correct/wrong counts, and CSV download.
  6. *Live Notice Banner (`📢 লাইভ নোটিশ`)*: Pinned announcement publisher (`urgent`, `exam`, `info`).
- **`FocusRoom.tsx` & `FocusOverlay.tsx`**: Pomodoro / deep work timers, ambient sound generator, and strict focus lock exit gate challenges.
- **`SalahHub.tsx`**: Salah tracking, Quran Hifz, adhkar, and audio player.
- **`AIAssistant.tsx`**: Streaming AI study tutor chat with voice input, image OCR attachment, and automatic flashcard generator.
- **`ChallengeArena.tsx`**: Math, English, and IQ practice drills with Banglish answer evaluation.
- **`Insights.tsx`, `LifeManager.tsx`, `StudentProfile.tsx`, `SettingsView.tsx`, `CommandPalette.tsx`, `ScientificCalculator.tsx`, `DigitalScholarIdCard.tsx`, `AppUpdatePopup.tsx`, `CreatorContentPopup.tsx`, etc.**

---

## 4. Troubleshooting & Debugging Guide

1. **Google Login / Creator Role Not Working on Vercel:**
   - Ensure your Vercel domain (e.g., `zihnora-os.vercel.app`) is added to **Firebase Console → Authentication → Settings → Authorized Domains**.
   - Verify that only `emmansibe123@gmail.com` is used for Creator Google Login to receive the `admin` role.

2. **AI Assistant Returning Errors or 503:**
   - Check Vercel/Netlify Environment Variables to ensure `GEMINI_API_KEY` (or `GEMINI_API_KEY_2`, etc.) is correctly configured and active.
   - If rate limits are hit (429), the app automatically rotates through secondary API keys or falls back to `gemini-3.1-flash-lite`.

3. **Firestore Permission Denied / Missing Data:**
   - Check that `firestore.rules` is published in your Firebase Console and matches the collections (`users`, `creatorPacks`, `studentAttendance`, `examResults`, `announcements`, `system`).
   - Ensure the user is signed in with a verified email when interacting with protected cloud collections.
