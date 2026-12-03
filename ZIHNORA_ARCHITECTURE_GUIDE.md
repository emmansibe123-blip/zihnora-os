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
  - Manages application state (`FocusmateState`), local accounts, authentication gates (`AuthGateway`), screen lock, and single-arrow navigation (`activeNav` + back button to Dashboard).
  - Sets up Firebase Auth listener (`onAuthStateChanged`), hydrates & merges full cloud workspace backups before syncing, subscribes to live Creator Packs & Dynamic Custom Batches, and flushes pending workspace changes before sign-out.
  - Tracks student attendance login on session start and logout on sign-out.
- **`src/firebase.ts`**: Firebase integration module.
  - Exports `db`, `auth`, and Google Auth provider.
  - Implements full per-user workspace cloud backup & restore (`syncFullWorkspaceToFirestore`, `loadFullWorkspaceFromFirestore` at `/users/{uid}/workspace/fullbackup`), dynamic batch sync (`/system/customBatches`), privacy-masked Gmail helper (`maskGmailAddress`), attendance tracking, exam result & handwritten CQ image submission (`submitExamResultToFirestore`), Creator result grading/publishing (`publishReviewedExamResult`), and live announcements.
- **`src/types.ts`**: Global TypeScript type definitions and interfaces.
- **`src/index.css`**: Tailwind CSS `@import "tailwindcss";` and custom theme CSS variables (`--fm-bg`, `--fm-accent`, `--fm-cyan`, `--fm-gold`, `--fm-green`, `--fm-red`).

### Utilities (`/src/utils`)
- **`storage.ts`**: LocalStorage state persistence, lossless cloud/local workspace merge (`mergeCloudAndLocalWorkspace`), streak & focus duration formatting (`formatFocusDuration`), custom batch catalog, and backup JSON export/import.
- **`cqHelpers.ts`**: Creative Question (CQ) utilities — Math 3-part (`ক, খ, গ`) vs General 4-part (`ক, খ, গ, ঘ`) parser & normalizer, student CQ part serializer, and client-side Canvas JPEG compressor (`compressHandwrittenAnswerImage`) for handwritten exam photos.
- **`challengeEvaluator.ts`**: Phonetic and Banglish answer evaluator for Challenge Arena and Focus Exit Gate.
- **`salah.ts`**: Islamic prayer times calculator, juristic calculation methods, and city presets.
- **`audio.ts`**: Web Audio API chimes, Mishary Alafasy Quran recitation player, and Adhan stream player.
- **`weather.ts`**: Open-Meteo live weather integration and IP geolocation.
- **`idb.ts`**: IndexedDB offline file vault & state mirror (`FocusmateState` + uploaded PDFs/resources).
- **`cryptoVault.ts` & `offlineDownload.ts` & `usePWAInstall.ts`**: Local passcode hashing, offline resource export, and PWA install/status handling.

### Components (`/src/components`)
- **`Sidebar.tsx` & `Dashboard.tsx`**: Responsive sidebar and Dashboard hub with live weather, next salah countdown, daily focus formatting (`hours + mins` when >= 60m), Quran reflection, and pinned Creator Live Announcement Banner.
- **`AuthGateway.tsx` & `LockScreen.tsx`**: Google Sign-In (`emmansibe123@gmail.com` Creator verification), local account switcher, and passcode lock gate.
- **`StudyPlanner.tsx`**: Study tasks, exam countdowns, syllabus tracker, SRS 2.0 flashcards, digital notes, mistake notebook, IndexedDB resource vault, and **Interactive Exam & Practice Runner** (100-MCQ study sheets with serial explanations, 30-MCQ blind exams awaiting Creator review, and CQ exams with camera/gallery handwritten photo upload + zoom lightbox).
- **`CreatorStudioModal.tsx`**: Creator Content & Auto-Converter Studio Pro:
  1. *Converter & Editor*: Auto-converts MCQ (with bulk 1–100 serial Answer & Explanation Sheet support), CQ (Math 3-part vs Standard 4-part), SQ, and Notes from paste/files/AI OCR.
  2. *AI Topic Generator*: Generates 5–50+ MCQs (chunked batching), CQs, or SQs via Gemini.
  3. *Exam Settings & Dynamic Batch Manager*: Duration, marks/negative marks, option shuffling, drafts, and cloud-synced batch codes.
  4. *Attendance Sheet (`📋 অ্যাটেনডেন্স শিট`)*, *Exam Results & CQ Inspection Drawer (`🏆 এক্সাম রেজাল্ট শিট`)* (with handwritten photo zoom, manual CQ grading, compliment notes, single & bulk publish), and *Live Notice Banner (`📢 লাইভ নোটিশ`)*.
- **`FocusRoom.tsx` & `FocusOverlay.tsx`**: Pomodoro / deep work timers, ambient audio, non-lock free timer start/stop toggle, and strict focus lock exit challenges.
- **`SalahHub.tsx` & `LifeManager.tsx`**: 5 daily Salah + Nafl + Adhkar + Quran Hifz + Habits + Wellness + Goals + Journal + Book shelf + Expense tracker.
- **`AIAssistant.tsx`**: Live streaming AI Study Tutor, Voice/Photo OCR, Board CQ Master, Flashcard & Timed MCQ Generator, Weakness Coach, and **All-Class AI Study Planner** (Class 6–12 + Admission: subject, lecture count, duration -> day-by-day schedule, subject tips, self-study hacks, 1-click Task & Syllabus export).
- **`ChallengeArena.tsx`, `Insights.tsx`, `EntertainmentHub.tsx`, `StudentProfile.tsx`, `SettingsView.tsx`, `CommandPalette.tsx`, `ScientificCalculator.tsx`, `DigitalScholarIdCard.tsx`, `AppUpdatePopup.tsx`, `CreatorContentPopup.tsx`, `MathText.tsx`**.

---

## 4. Troubleshooting & Debugging Guide

1. **Google Login / Creator Role Not Working on Vercel:**
   - Ensure your domain is added to **Firebase Console → Authentication → Settings → Authorized Domains**.
   - Verify that `emmansibe123@gmail.com` is used for Creator Google Login to receive the `admin` role.

2. **AI Assistant Returning Errors or 503:**
   - Check Hosting Environment Variables (`GEMINI_API_KEY`, `GEMINI_API_KEY_2`, etc.).
   - The backend rotates healthy keys and falls back to `gemini-3.1-flash-lite` on high demand or timeout.

3. **Firestore Permission Denied / Missing Data:**
   - Deploy `firestore.rules` matching `firebase-blueprint.json` (`users/{uid}/workspace/fullbackup`, `creatorPacks`, `studentAttendance`, `examResults`, `announcements`, `system`).
   - Verified Google Sign-In automatically syncs and restores user workspace state across updates and devices.
