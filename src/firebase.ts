import { initializeApp } from 'firebase/app';
import {
  getAuth,
  getRedirectResult,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getFirestore,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';
import type {
  AcademicLevel,
  CreatorContentPack,
  CreatorContentType,
  CreatorQuestionItem,
  FocusmateState,
} from './types';
import { ZIHNORA_VERSION } from './data/version';
import type { BatchCatalogItem } from './utils/storage';

export const CREATOR_OWNER_EMAIL = 'emmansibe123@gmail.com';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);

export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid ?? null,
      email: auth.currentUser?.email ?? null,
      emailVerified: auth.currentUser?.emailVerified ?? null,
      isAnonymous: auth.currentUser?.isAnonymous ?? null,
      tenantId: auth.currentUser?.tenantId ?? null,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection() {
  if (typeof window === 'undefined' || window.location.protocol === 'file:') return;
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

void testConnection();

export function isVerifiedCreatorUser(user: User | null | undefined): boolean {
  return Boolean(
    user &&
      user.email &&
      user.emailVerified &&
      user.email.toLowerCase().trim() === CREATOR_OWNER_EMAIL
  );
}

export async function signInWithGooglePopup(): Promise<User | null> {
  const isIframe = typeof window !== 'undefined' && window.self !== window.top;
  try {
    const cred = await signInWithPopup(auth, googleProvider);
    return cred.user;
  } catch (error: unknown) {
    const code =
      typeof error === 'object' && error !== null && 'code' in error
        ? String((error as { code?: unknown }).code || '')
        : '';
    if (
      !isIframe &&
      (code === 'auth/popup-blocked' ||
        code === 'auth/operation-not-supported-in-this-environment' ||
        code === 'auth/cancelled-popup-request')
    ) {
      await signInWithRedirect(auth, googleProvider);
      return null;
    }
    throw error;
  }
}

export async function consumeGoogleRedirectResult(): Promise<User | null> {
  if (typeof window === 'undefined' || window.location.protocol === 'file:') {
    return null;
  }
  try {
    const res = await getRedirectResult(auth);
    return res?.user ?? null;
  } catch (error) {
    console.warn('Google redirect result check failed:', error);
    return null;
  }
}

export function getGoogleAuthErrorMessage(err: unknown, isBn: boolean): string {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: unknown }).code || '')
      : '';
  const hostname =
    typeof window !== 'undefined' && window.location?.hostname
      ? window.location.hostname
      : 'this domain';
  const isIframe = typeof window !== 'undefined' && window.self !== window.top;

  if (code === 'auth/unauthorized-domain') {
    return isBn
      ? `এই ডোমেইনটি (${hostname}) Firebase Console > Authentication > Settings > Authorized Domains-এ যুক্ত করা নেই। ডোমেইনটি যোগ করলে Google লগইন সাথে সাথে কাজ করবে।`
      : `Domain "${hostname}" is not added to Firebase Console > Authentication > Settings > Authorized Domains. Add it to enable Google Sign-In here.`;
  }
  if (code === 'auth/popup-closed-by-user') {
    return isBn
      ? 'Google সাইন-ইন পপআপটি সম্পূর্ণ হওয়ার আগেই বন্ধ হয়ে গেছে। আবার চেষ্টা করুন।'
      : 'Google sign-in popup was closed before completing. Please try again.';
  }
  if (code === 'auth/popup-blocked' || code === 'auth/operation-not-supported-in-this-environment') {
    return isIframe
      ? isBn
        ? 'প্রিভিউ ফ্রেমের ভেতরে ব্রাউজার Google পপআপ ব্লক করেছে। পপআপ অনুমতি দিন অথবা অ্যাপটি নতুন ব্রাউজার ট্যাবে ওপেন করে লগইন করুন।'
        : 'Browser blocked the Google popup inside the preview frame. Allow popups or open the app in a new tab to sign in.'
      : isBn
        ? 'ব্রাউজার পপআপ ব্লক করেছে। পপআপ অনুমতি দিন অথবা আবার চেষ্টা করুন।'
        : 'Popup was blocked by your browser. Please allow popups or try again.';
  }
  if (code === 'auth/network-request-failed') {
    return isBn
      ? 'ইন্টারনেট সংযোগ বিচ্ছিন্ন বা দুর্বল। নেটওয়ার্ক চেক করে আবার চেষ্টা করুন।'
      : 'Network error during Google Sign-In. Please check your internet connection.';
  }
  return isBn
    ? 'Google লগইন সম্পন্ন করা যায়নি। অনুগ্রহ করে আবার চেষ্টা করুন।'
    : 'Could not complete Google Sign-In. Please try again.';
}

export async function signOutFirebase(): Promise<void> {
  await signOut(auth);
}

export async function syncUserProfileToFirestore(
  user: User,
  academicLevel: AcademicLevel,
  phone?: string
): Promise<void> {
  if (!user.email) return;

  const publicPath = `users/${user.uid}`;
  const publicRef = doc(db, 'users', user.uid);
  const safeDisplayName = (user.displayName || user.email.split('@')[0] || 'Scholar')
    .trim()
    .slice(0, 120);
  const safeLevel: AcademicLevel =
    academicLevel === 'junior' ||
    academicLevel === 'ssc' ||
    academicLevel === 'hsc' ||
    academicLevel === 'admission'
      ? academicLevel
      : 'hsc';

  try {
    await setDoc(publicRef, {
      uid: user.uid,
      displayName: safeDisplayName,
      academicLevel: safeLevel,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, publicPath);
  }

  const privatePath = `users/${user.uid}/private/info`;
  const privateRef = doc(db, 'users', user.uid, 'private', 'info');
  const safeEmail = user.email.trim().slice(0, 180);
  const cleanPhone = phone?.trim().slice(0, 40);

  try {
    const existingSnap = await getDoc(privateRef);
    if (!existingSnap.exists()) {
      await setDoc(privateRef, {
        uid: user.uid,
        email: safeEmail,
        ...(cleanPhone ? { phone: cleanPhone } : {}),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(privateRef, {
        email: safeEmail,
        ...(cleanPhone ? { phone: cleanPhone } : {}),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, privatePath);
  }
}

export async function syncStudyWorkspaceSummary(
  user: User,
  payload: { xp: number; totalFocusMinutes: number; unlockedBatches: string[] }
): Promise<void> {
  if (!user.emailVerified) return;
  const workspacePath = `users/${user.uid}/workspace/state`;
  const workspaceRef = doc(db, 'users', user.uid, 'workspace', 'state');

  const safeXp = Math.max(0, Math.min(10_000_000, Math.round(payload.xp || 0)));
  const safeMinutes = Math.max(0, Math.min(10_000_000, Math.round(payload.totalFocusMinutes || 0)));
  const safeBatches = payload.unlockedBatches
    .map((b) => String(b).trim().slice(0, 64))
    .filter(Boolean)
    .slice(0, 20);

  try {
    await setDoc(workspaceRef, {
      uid: user.uid,
      appVersion: ZIHNORA_VERSION.slice(0, 32),
      xp: safeXp,
      totalFocusMinutes: safeMinutes,
      unlockedBatches: safeBatches,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, workspacePath);
  }
}

function stripUndefinedDeep(val: unknown): unknown {
  if (val === undefined) return undefined;
  if (val === null) return null;
  if (typeof val === 'number') return Number.isFinite(val) ? val : 0;
  if (typeof val === 'string' || typeof val === 'boolean') return val;
  if (Array.isArray(val)) {
    return val.map(stripUndefinedDeep).filter((item) => item !== undefined);
  }
  if (typeof val === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(val as Record<string, unknown>)) {
      if (!k) continue;
      const cleaned = stripUndefinedDeep(v);
      if (cleaned !== undefined) {
        out[k] = cleaned;
      }
    }
    return out;
  }
  return undefined;
}

function trimDateRecord<T>(rec: Record<string, T> | undefined, maxKeys: number): Record<string, T> {
  if (!rec || typeof rec !== 'object') return {};
  const keys = Object.keys(rec).sort().reverse().slice(0, maxKeys);
  const out: Record<string, T> = {};
  for (const k of keys) {
    out[k] = rec[k];
  }
  return out;
}

function buildCloudWorkspaceSnapshot(state: FocusmateState): Record<string, unknown> {
  const safeAvatar =
    state.studentProfile.avatarDataUrl &&
    state.studentProfile.avatarDataUrl.length <= 65_000
      ? state.studentProfile.avatarDataUrl
      : null;

  const rawSnapshot = {
    days: trimDateRecord(state.days, 730),
    history: state.history.slice(0, 300),
    tasks: state.tasks.slice(0, 400),
    notes: state.notes.slice(0, 200),
    exams: state.exams.slice(0, 100),
    chapters: state.chapters.slice(0, 400),
    flashcards: state.flashcards.slice(0, 500),
    digitalNotes: state.digitalNotes.slice(0, 250).map((dn) => ({
      ...dn,
      content: String(dn.content || '').slice(0, 25_000),
    })),
    mistakes: state.mistakes.slice(0, 300),
    mockTests: state.mockTests.slice(0, 200),
    resources: state.resources.slice(0, 100),
    contentVersion: state.contentVersion ?? 1,
    distractionLogs: state.distractionLogs.slice(0, 200),
    spacedRepetition: state.spacedRepetition.slice(0, 300),
    review: state.review,
    customSubjects: state.customSubjects.slice(0, 50),
    schedules: state.schedules.slice(0, 50),
    salahLogs: trimDateRecord(state.salahLogs, 730),
    adhkarLogs: trimDateRecord(state.adhkarLogs, 365),
    quranHifz: state.quranHifz,
    salahSettings: state.salahSettings,
    habits: state.habits.slice(0, 40),
    habitLogs: trimDateRecord(state.habitLogs, 365),
    wellnessLogs: trimDateRecord(state.wellnessLogs, 365),
    goals: state.goals.slice(0, 100),
    journals: state.journals.slice(0, 250),
    books: state.books.slice(0, 200),
    expenses: state.expenses.slice(0, 500),
    studentProfile: {
      ...state.studentProfile,
      avatarDataUrl: safeAvatar,
    },
    entertainStats: state.entertainStats,
    settings: state.settings,
    longestStreakEver: state.longestStreakEver ?? 0,
    xp: state.xp ?? 0,
    unlockedAchievements: state.unlockedAchievements.slice(0, 100),
    bookmarkedReflections: state.bookmarkedReflections.slice(0, 200),
  };

  const cleaned = stripUndefinedDeep(rawSnapshot) as Record<string, unknown>;
  try {
    if (JSON.stringify(cleaned).length > 850_000) {
      cleaned.digitalNotes = (state.digitalNotes || []).slice(0, 80).map((dn) => ({
        ...dn,
        content: String(dn.content || '').slice(0, 6000),
      }));
      cleaned.history = (state.history || []).slice(0, 120);
      cleaned.journals = (state.journals || []).slice(0, 80);
    }
  } catch {
    // Keep cleaned snapshot
  }
  return cleaned;
}

export async function syncFullWorkspaceToFirestore(
  user: User,
  state: FocusmateState,
  clientUpdatedAt = Date.now()
): Promise<boolean> {
  if (typeof window === 'undefined' || window.location.protocol === 'file:') return false;
  if (!user.emailVerified) return false;

  const path = `users/${user.uid}/workspace/fullbackup`;
  const ref = doc(db, 'users', user.uid, 'workspace', 'fullbackup');
  const snapshot = buildCloudWorkspaceSnapshot(state);

  try {
    await setDoc(ref, {
      uid: user.uid,
      appVersion: ZIHNORA_VERSION.slice(0, 32),
      clientUpdatedAt: Math.max(0, Math.round(clientUpdatedAt)),
      snapshot,
      updatedAt: serverTimestamp(),
    });
    return true;
  } catch (error) {
    console.warn(`Full workspace sync warning (${path}):`, error);
    return false;
  }
}

export async function loadFullWorkspaceFromFirestore(user: User): Promise<{
  snapshot: Partial<FocusmateState> | null;
  clientUpdatedAt: number;
  legacySummary?: { xp: number; totalFocusMinutes: number; unlockedBatches: string[] };
}> {
  if (typeof window === 'undefined' || window.location.protocol === 'file:') {
    return { snapshot: null, clientUpdatedAt: 0 };
  }
  try {
    const fullRef = doc(db, 'users', user.uid, 'workspace', 'fullbackup');
    const fullSnap = await getDoc(fullRef);
    if (fullSnap.exists()) {
      const d = fullSnap.data();
      const snapshot =
        d.snapshot && typeof d.snapshot === 'object'
          ? (d.snapshot as Partial<FocusmateState>)
          : null;
      return {
        snapshot,
        clientUpdatedAt: Number(d.clientUpdatedAt) || tsToMillis(d.updatedAt),
      };
    }

    const legacyRef = doc(db, 'users', user.uid, 'workspace', 'state');
    const legacySnap = await getDoc(legacyRef);
    if (legacySnap.exists()) {
      const ld = legacySnap.data();
      return {
        snapshot: null,
        clientUpdatedAt: tsToMillis(ld.updatedAt),
        legacySummary: {
          xp: Number(ld.xp) || 0,
          totalFocusMinutes: Number(ld.totalFocusMinutes) || 0,
          unlockedBatches: Array.isArray(ld.unlockedBatches)
            ? ld.unlockedBatches.map((b: unknown) => String(b))
            : [],
        },
      };
    }
  } catch (error) {
    console.warn('Could not load cloud workspace backup:', error);
  }
  return { snapshot: null, clientUpdatedAt: 0 };
}

export async function syncCustomBatchesToFirestore(
  batches: BatchCatalogItem[],
  user: User | null
): Promise<void> {
  if (!isVerifiedCreatorUser(user)) return;
  const cleanBatches = batches.slice(0, 50).map((b) => ({
    code: String(b.code || '').trim().toUpperCase().slice(0, 40),
    tag: String(b.tag || '').trim().slice(0, 64),
    titleEn: String(b.titleEn || '').trim().slice(0, 140),
    titleBn: String(b.titleBn || '').trim().slice(0, 140),
    level:
      b.level === 'junior' || b.level === 'ssc' || b.level === 'admission'
        ? b.level
        : 'hsc',
  }));
  try {
    await setDoc(doc(db, 'system', 'customBatches'), {
      batches: cleanBatches,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    console.warn('Custom batches cloud sync failed:', error);
  }
}

export function subscribeCustomBatches(
  onBatches: (batches: BatchCatalogItem[]) => void
): () => void {
  if (typeof window === 'undefined' || window.location.protocol === 'file:') {
    return () => {};
  }
  return onSnapshot(
    doc(db, 'system', 'customBatches'),
    (docSnap) => {
      if (!docSnap.exists()) return;
      const d = docSnap.data();
      if (Array.isArray(d.batches)) {
        const cleaned: BatchCatalogItem[] = d.batches
          .filter((b: unknown): b is BatchCatalogItem => Boolean(b && typeof b === 'object' && 'code' in b))
          .map((b) => ({
            code: String(b.code || '').trim().toUpperCase(),
            tag: String(b.tag || b.code || '').trim(),
            titleEn: String(b.titleEn || b.code || ''),
            titleBn: String(b.titleBn || b.code || ''),
            level: (
              b.level === 'junior' || b.level === 'ssc' || b.level === 'admission'
                ? b.level
                : 'hsc'
            ) as AcademicLevel,
          }))
          .filter((b) => b.code && b.code !== 'ZHN-ACS26');
        onBatches(cleaned);
      }
    },
    () => {}
  );
}

function sanitizeQuestionItem(item: CreatorQuestionItem): Record<string, unknown> {
  const clean: Record<string, unknown> = {
    id: String(item.id || `q-${Date.now()}`).slice(0, 128),
    type: item.type,
    question: String(item.question || '').slice(0, 2000),
    answer: String(item.answer || '').slice(0, 4000),
  };
  if (Array.isArray(item.options) && item.options.length > 0) {
    clean.options = item.options.slice(0, 8).map((o) => String(o).slice(0, 400));
  }
  if (typeof item.correctIndex === 'number' && Number.isFinite(item.correctIndex)) {
    clean.correctIndex = item.correctIndex;
  }
  if (Array.isArray(item.subQuestions) && item.subQuestions.length > 0) {
    clean.subQuestions = item.subQuestions.slice(0, 6).map((sq) => String(sq).slice(0, 500));
  }
  if (typeof item.explanation === 'string' && item.explanation.trim()) {
    clean.explanation = item.explanation.trim().slice(0, 2000);
  }
  return clean;
}

export async function publishCreatorPackToFirestore(
  pack: CreatorContentPack,
  user: User
): Promise<void> {
  if (!isVerifiedCreatorUser(user)) return;
  const safePackId = pack.id.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 128);
  const path = `creatorPacks/${safePackId}`;
  const packRef = doc(db, 'creatorPacks', safePackId);

  const normalizedBatch = (pack.batchTag || 'Public').trim().slice(0, 64);
  const visibility =
    !normalizedBatch || /^public/i.test(normalizedBatch) ? 'public' : 'batch';

  const sanitizedItems = pack.items.slice(0, 200).map(sanitizeQuestionItem);
  if (sanitizedItems.length === 0) return;

  try {
    const snap = await getDoc(packRef);
    const commonFields = {
      title: pack.title.trim().slice(0, 180) || 'Untitled Pack',
      subject: pack.subject.trim().slice(0, 80) || 'General',
      level: pack.level,
      contentType: pack.contentType,
      packMode: pack.packMode || (pack.contentType === 'mcq' && pack.items.length > 40 ? 'study' : 'exam'),
      batchTag: normalizedBatch,
      visibility,
      items: sanitizedItems,
      ...(pack.rawSourceName?.trim()
        ? { rawSourceName: pack.rawSourceName.trim().slice(0, 160) }
        : {}),
      ...(pack.examSettings ? { examSettings: pack.examSettings } : {}),
      status: pack.status || 'published',
      updatedAt: serverTimestamp(),
    };

    if (!snap.exists()) {
      await setDoc(packRef, {
        id: safePackId,
        ...commonFields,
        authorUid: user.uid,
        createdAt: serverTimestamp(),
      });
    } else {
      await updateDoc(packRef, commonFields);
    }

    // Auto-broadcast new content notification alert to all students (published packs only)
    if ((pack.status || 'published') !== 'draft') {
      void publishContentAlertToFirestore(
        {
          packId: safePackId,
          title: pack.title.trim() || 'New Study Pack',
          subject: pack.subject.trim() || 'General',
          batchTag: normalizedBatch,
          contentType: pack.contentType,
          itemCount: sanitizedItems.length,
          timestamp: Date.now(),
        },
        user
      );
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteCreatorPackFromFirestore(
  packId: string,
  user: User
): Promise<void> {
  if (!isVerifiedCreatorUser(user)) return;
  const safePackId = packId.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 128);
  const path = `creatorPacks/${safePackId}`;
  try {
    await deleteDoc(doc(db, 'creatorPacks', safePackId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

function tsToMillis(val: unknown, fallback = 0): number {
  if (val instanceof Timestamp) return val.toMillis();
  if (typeof val === 'number') return val;
  return fallback;
}

export function subscribeCreatorPacks(
  user: User | null,
  onPacks: (packs: CreatorContentPack[]) => void,
  onError?: (err: unknown) => void
): () => void {
  if (typeof window === 'undefined' || window.location.protocol === 'file:') {
    return () => {};
  }

  const packsQuery = query(
    collection(db, 'creatorPacks'),
    where('visibility', 'in', ['public', 'batch'])
  );

  return onSnapshot(
    packsQuery,
    (snapshot) => {
      const parsed: CreatorContentPack[] = snapshot.docs.map((docSnap) => {
        const d = docSnap.data();
        return {
          id: String(d.id || docSnap.id),
          title: String(d.title || 'Study Pack'),
          subject: String(d.subject || 'General'),
          level: (d.level as AcademicLevel) || 'hsc',
          batchTag: String(d.batchTag || 'Public'),
          contentType: d.contentType || 'note',
          packMode: d.packMode === 'study' || d.packMode === 'exam' ? d.packMode : undefined,
          items: Array.isArray(d.items) ? (d.items as CreatorQuestionItem[]) : [],
          rawSourceName: typeof d.rawSourceName === 'string' ? d.rawSourceName : undefined,
          examSettings: d.examSettings,
          status: d.status,
          createdAt: tsToMillis(d.createdAt),
          updatedAt: tsToMillis(d.updatedAt),
        };
      });
      onPacks(parsed);
    },
    (error) => {
      if (onError) {
        onError(error);
      } else {
        handleFirestoreError(error, OperationType.LIST, 'creatorPacks');
      }
    }
  );
}

export interface CreatorContentAlert {
  packId: string;
  title: string;
  subject: string;
  batchTag: string;
  contentType: CreatorContentType;
  itemCount: number;
  timestamp: number;
}

export async function publishContentAlertToFirestore(
  alert: CreatorContentAlert,
  user: User
): Promise<void> {
  if (!isVerifiedCreatorUser(user)) return;
  const alertRef = doc(db, 'system', 'contentAlert');
  try {
    await setDoc(alertRef, {
      ...alert,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    console.warn('Error broadcasting content alert:', error);
  }
}

export function subscribeContentAlert(
  onAlert: (alert: CreatorContentAlert) => void
): () => void {
  if (typeof window === 'undefined' || window.location.protocol === 'file:') {
    return () => {};
  }
  const alertRef = doc(db, 'system', 'contentAlert');
  return onSnapshot(
    alertRef,
    (docSnap) => {
      if (docSnap.exists()) {
        const d = docSnap.data();
        onAlert({
          packId: String(d.packId || ''),
          title: String(d.title || 'New Study Pack'),
          subject: String(d.subject || 'General'),
          batchTag: String(d.batchTag || 'Public'),
          contentType: (d.contentType as CreatorContentType) || 'mcq',
          itemCount: Number(d.itemCount) || 1,
          timestamp: Number(d.timestamp) || Date.now(),
        });
      }
    },
    () => {}
  );
}

export interface AppVersionManifest {
  version: string;
  notesBn: string;
  notesEn: string;
  updatedAt: number;
}

export async function publishAppManifestToFirestore(
  manifest: { version: string; notesBn: string; notesEn: string },
  user: User
): Promise<void> {
  if (!isVerifiedCreatorUser(user)) return;
  const manifestRef = doc(db, 'system', 'appManifest');
  try {
    await setDoc(manifestRef, {
      version: manifest.version.trim().slice(0, 32),
      notesBn: manifest.notesBn.trim().slice(0, 1000),
      notesEn: manifest.notesEn.trim().slice(0, 1000),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'system/appManifest');
  }
}

export function subscribeAppManifest(
  onManifest: (manifest: AppVersionManifest) => void
): () => void {
  const manifestRef = doc(db, 'system', 'appManifest');
  return onSnapshot(
    manifestRef,
    (docSnap) => {
      if (docSnap.exists()) {
        const d = docSnap.data();
        onManifest({
          version: String(d.version || '5.0.4'),
          notesBn: String(d.notesBn || ''),
          notesEn: String(d.notesEn || ''),
          updatedAt: tsToMillis(d.updatedAt),
        });
      }
    },
    () => {}
  );
}

// =========================================================================
// Privacy-Masked Gmail & Local Date Helpers
// =========================================================================
export function maskGmailAddress(email: string | null | undefined): string {
  const raw = String(email || '').trim().toLowerCase();
  if (!raw || !raw.includes('@')) return 'stu***@zihnora.app';
  const [localPart, domain] = raw.split('@');
  if (!localPart || !domain) return 'stu***@zihnora.app';
  if (localPart.length <= 2) {
    return `${localPart[0]}***@${domain}`;
  }
  const visibleLen = localPart.length >= 7 ? 4 : 3;
  return `${localPart.slice(0, visibleLen)}***@${domain}`;
}

export function getLocalDateKey(d = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

// =========================================================================
// Automatic Student Attendance & Login/Logout Tracking
// =========================================================================
export interface StudentAttendanceRecord {
  uid: string;
  fullName: string;
  maskedEmail: string;
  loginCount: number;
  logoutCount: number;
  lastSeenDate: string;
  status: 'login' | 'logout';
  lastActiveAt: number;
}

export async function recordStudentAttendanceLogin(
  user: User,
  fullName?: string
): Promise<void> {
  if (typeof window === 'undefined' || window.location.protocol === 'file:') return;
  if (!user.email) return;

  const path = `studentAttendance/${user.uid}`;
  const ref = doc(db, 'studentAttendance', user.uid);
  const safeName =
    (fullName || user.displayName || user.email.split('@')[0] || 'Scholar')
      .trim()
      .slice(0, 120) || 'Scholar';
  const maskedEmail = maskGmailAddress(user.email);
  const todayKey = getLocalDateKey();

  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        uid: user.uid,
        fullName: safeName,
        maskedEmail,
        loginCount: 1,
        logoutCount: 0,
        lastSeenDate: todayKey,
        status: 'login',
        lastActiveAt: serverTimestamp(),
      });
    } else {
      const d = snap.data();
      const prevLogins =
        typeof d.loginCount === 'number' && Number.isFinite(d.loginCount) ? d.loginCount : 0;
      const prevLogouts =
        typeof d.logoutCount === 'number' && Number.isFinite(d.logoutCount) ? d.logoutCount : 0;
      await updateDoc(ref, {
        fullName: safeName,
        maskedEmail,
        loginCount: Math.min(1_000_000, prevLogins + 1),
        logoutCount: Math.min(1_000_000, prevLogouts),
        lastSeenDate: todayKey,
        status: 'login',
        lastActiveAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function recordStudentAttendanceLogout(user: User): Promise<void> {
  if (typeof window === 'undefined' || window.location.protocol === 'file:') return;
  if (!user.email) return;

  const path = `studentAttendance/${user.uid}`;
  const ref = doc(db, 'studentAttendance', user.uid);
  const maskedEmail = maskGmailAddress(user.email);
  const safeName =
    (user.displayName || user.email.split('@')[0] || 'Scholar').trim().slice(0, 120) || 'Scholar';
  const todayKey = getLocalDateKey();

  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        uid: user.uid,
        fullName: safeName,
        maskedEmail,
        loginCount: 1,
        logoutCount: 1,
        lastSeenDate: todayKey,
        status: 'logout',
        lastActiveAt: serverTimestamp(),
      });
    } else {
      const d = snap.data();
      const prevLogins =
        typeof d.loginCount === 'number' && Number.isFinite(d.loginCount) ? d.loginCount : 0;
      const prevLogouts =
        typeof d.logoutCount === 'number' && Number.isFinite(d.logoutCount) ? d.logoutCount : 0;
      await updateDoc(ref, {
        fullName: String(d.fullName || safeName).slice(0, 120),
        maskedEmail,
        loginCount: Math.min(1_000_000, prevLogins),
        logoutCount: Math.min(1_000_000, prevLogouts + 1),
        lastSeenDate: todayKey,
        status: 'logout',
        lastActiveAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export function subscribeStudentAttendance(
  user: User | null,
  onRows: (rows: StudentAttendanceRecord[]) => void,
  onError?: (err: unknown) => void
): () => void {
  if (typeof window === 'undefined' || window.location.protocol === 'file:') {
    return () => {};
  }
  if (!isVerifiedCreatorUser(user)) {
    return () => {};
  }

  return onSnapshot(
    collection(db, 'studentAttendance'),
    (snapshot) => {
      const rows: StudentAttendanceRecord[] = snapshot.docs.map((docSnap) => {
        const d = docSnap.data();
        return {
          uid: String(d.uid || docSnap.id),
          fullName: String(d.fullName || 'Scholar'),
          maskedEmail: String(d.maskedEmail || 'stu***@gmail.com'),
          loginCount: Number(d.loginCount) || 0,
          logoutCount: Number(d.logoutCount) || 0,
          lastSeenDate: String(d.lastSeenDate || ''),
          status: d.status === 'logout' ? 'logout' : 'login',
          lastActiveAt: tsToMillis(d.lastActiveAt),
        };
      });
      rows.sort((a, b) => b.lastActiveAt - a.lastActiveAt);
      onRows(rows);
    },
    (error) => {
      if (onError) onError(error);
      else handleFirestoreError(error, OperationType.LIST, 'studentAttendance');
    }
  );
}

// =========================================================================
// Live Exam Results & Creator Merit List
// =========================================================================
export interface WrittenAnswerImageItem {
  qIndex: number;
  dataUrl: string;
}

export interface ExamResultRecord {
  id: string;
  uid: string;
  studentName: string;
  maskedEmail: string;
  packId: string;
  examTitle: string;
  subject: string;
  score: number;
  maxScore: number;
  correctCount: number;
  wrongCount: number;
  totalQuestions: number;
  percentage: number;
  durationSeconds: number;
  contentType?: 'mcq' | 'cq';
  selectedAnswers?: number[];
  writtenAnswers?: string[];
  writtenAnswerImages?: WrittenAnswerImageItem[];
  resultPublished: boolean;
  creatorComment?: string;
  reviewedAt?: number;
  submittedAt: number;
}

export async function submitExamResultToFirestore(
  payload: {
    packId: string;
    examTitle: string;
    subject: string;
    score: number;
    maxScore: number;
    correctCount: number;
    wrongCount: number;
    totalQuestions: number;
    durationSeconds: number;
    contentType?: 'mcq' | 'cq';
    selectedAnswers?: number[];
    writtenAnswers?: string[];
    writtenAnswerImages?: WrittenAnswerImageItem[];
    studentName?: string;
  },
  user: User | null
): Promise<{ savedToCloud: boolean; resultId?: string }> {
  if (typeof window === 'undefined' || window.location.protocol === 'file:') {
    return { savedToCloud: false };
  }
  if (!user || !user.email) {
    return { savedToCloud: false };
  }

  const safeResultId = `res-${user.uid.slice(0, 16)}-${Date.now()}-${Math.random()
    .toString(36)
    .slice(2, 6)}`.replace(/[^a-zA-Z0-9_-]/g, '-');
  const path = `examResults/${safeResultId}`;

  const safeMax = Math.max(0.5, Math.min(10_000, Number(payload.maxScore) || 1));
  const safeScore = Math.round(Math.max(-1000, Math.min(10_000, Number(payload.score) || 0)) * 100) / 100;
  const rawPct = (safeScore / safeMax) * 100;
  const clampedPct = Math.round(Math.max(0, Math.min(100, rawPct)) * 100) / 100;
  const safeName =
    (payload.studentName || user.displayName || user.email.split('@')[0] || 'Scholar')
      .trim()
      .slice(0, 120) || 'Scholar';
  const safeAnswers = Array.isArray(payload.selectedAnswers)
    ? payload.selectedAnswers
        .slice(0, 200)
        .map((v) => (typeof v === 'number' && Number.isInteger(v) && v >= -1 && v <= 10 ? v : -1))
    : [];
  const safeWrittenAnswers = Array.isArray(payload.writtenAnswers)
    ? payload.writtenAnswers.slice(0, 100).map((v) => String(v || '').slice(0, 11800))
    : [];
  const safeWrittenImages: WrittenAnswerImageItem[] = [];
  if (Array.isArray(payload.writtenAnswerImages)) {
    let totalImgChars = 0;
    for (const img of payload.writtenAnswerImages.slice(0, 18)) {
      const qIdx = Math.max(0, Math.min(100, Math.round(Number(img?.qIndex) || 0)));
      const dataUrl = typeof img?.dataUrl === 'string' ? img.dataUrl.trim() : '';
      if (
        /^data:image\/(jpeg|jpg|png|webp);base64,/i.test(dataUrl) &&
        dataUrl.length <= 180_000 &&
        totalImgChars + dataUrl.length <= 760_000
      ) {
        safeWrittenImages.push({ qIndex: qIdx, dataUrl });
        totalImgChars += dataUrl.length;
      }
    }
  }
  const safeContentType: 'mcq' | 'cq' = payload.contentType === 'cq' ? 'cq' : 'mcq';

  try {
    await setDoc(doc(db, 'examResults', safeResultId), {
      id: safeResultId,
      uid: user.uid,
      studentName: safeName,
      maskedEmail: maskGmailAddress(user.email),
      packId: String(payload.packId || 'pack').slice(0, 128),
      examTitle: String(payload.examTitle || 'Creator Exam').trim().slice(0, 180) || 'Creator Exam',
      subject: String(payload.subject || 'General').trim().slice(0, 80) || 'General',
      score: safeScore,
      maxScore: Math.round(safeMax * 100) / 100,
      correctCount: Math.max(0, Math.min(500, Math.round(payload.correctCount || 0))),
      wrongCount: Math.max(0, Math.min(500, Math.round(payload.wrongCount || 0))),
      totalQuestions: Math.max(1, Math.min(500, Math.round(payload.totalQuestions || 1))),
      percentage: clampedPct,
      durationSeconds: Math.max(0, Math.min(86400, Math.round(payload.durationSeconds || 0))),
      contentType: safeContentType,
      selectedAnswers: safeAnswers,
      writtenAnswers: safeWrittenAnswers,
      ...(safeWrittenImages.length > 0 ? { writtenAnswerImages: safeWrittenImages } : {}),
      resultPublished: false,
      creatorComment: '',
      submittedAt: serverTimestamp(),
    });
    return { savedToCloud: true, resultId: safeResultId };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function publishReviewedExamResult(
  resultId: string,
  payload: {
    resultPublished: boolean;
    creatorComment: string;
    score?: number;
    maxScore?: number;
    correctCount?: number;
    wrongCount?: number;
  },
  user: User | null
): Promise<void> {
  if (!isVerifiedCreatorUser(user)) return;
  const safeId = resultId.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 128);
  const path = `examResults/${safeId}`;
  const updateBody: Record<string, unknown> = {
    resultPublished: Boolean(payload.resultPublished),
    creatorComment: String(payload.creatorComment || '').trim().slice(0, 500),
    reviewedAt: serverTimestamp(),
  };

  if (typeof payload.score === 'number' && Number.isFinite(payload.score)) {
    const safeMax = Math.max(0.5, Number(payload.maxScore) || 1);
    const boundedScore = Math.round(Math.max(0, Math.min(safeMax, payload.score)) * 100) / 100;
    const pct = Math.round(Math.max(0, Math.min(100, (boundedScore / safeMax) * 100)) * 100) / 100;
    updateBody.score = boundedScore;
    updateBody.percentage = pct;
  }
  if (typeof payload.correctCount === 'number' && Number.isFinite(payload.correctCount)) {
    updateBody.correctCount = Math.max(0, Math.min(500, Math.round(payload.correctCount)));
  }
  if (typeof payload.wrongCount === 'number' && Number.isFinite(payload.wrongCount)) {
    updateBody.wrongCount = Math.max(0, Math.min(500, Math.round(payload.wrongCount)));
  }

  try {
    await updateDoc(doc(db, 'examResults', safeId), updateBody);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

function mapExamResultDoc(docSnap: { id: string; data: () => Record<string, unknown> }): ExamResultRecord {
  const d = docSnap.data();
  const writtenAnswers = Array.isArray(d.writtenAnswers)
    ? d.writtenAnswers.map((v) => String(v ?? ''))
    : undefined;
  const writtenAnswerImages = Array.isArray(d.writtenAnswerImages)
    ? d.writtenAnswerImages
        .filter((it): it is { qIndex: number; dataUrl: string } =>
          Boolean(it && typeof it === 'object' && 'dataUrl' in it)
        )
        .map((it) => ({
          qIndex: Number(it.qIndex) || 0,
          dataUrl: String(it.dataUrl || ''),
        }))
        .filter((it) => it.dataUrl.startsWith('data:image/'))
    : undefined;
  return {
    id: String(d.id || docSnap.id),
    uid: String(d.uid || ''),
    studentName: String(d.studentName || 'Scholar'),
    maskedEmail: String(d.maskedEmail || 'stu***@gmail.com'),
    packId: String(d.packId || ''),
    examTitle: String(d.examTitle || 'Creator Exam'),
    subject: String(d.subject || 'General'),
    score: Number(d.score) || 0,
    maxScore: Number(d.maxScore) || 1,
    correctCount: Number(d.correctCount) || 0,
    wrongCount: Number(d.wrongCount) || 0,
    totalQuestions: Number(d.totalQuestions) || 1,
    percentage: Number(d.percentage) || 0,
    durationSeconds: Number(d.durationSeconds) || 0,
    contentType:
      d.contentType === 'cq' ||
      (writtenAnswers && writtenAnswers.length > 0) ||
      (writtenAnswerImages && writtenAnswerImages.length > 0)
        ? 'cq'
        : 'mcq',
    selectedAnswers: Array.isArray(d.selectedAnswers)
      ? d.selectedAnswers.map((v) => (typeof v === 'number' ? v : -1))
      : undefined,
    writtenAnswers,
    writtenAnswerImages,
    // Backwards compatibility: legacy rows created before resultPublished existed remain visible
    resultPublished: typeof d.resultPublished === 'boolean' ? d.resultPublished : true,
    creatorComment: typeof d.creatorComment === 'string' ? d.creatorComment : '',
    reviewedAt: tsToMillis(d.reviewedAt),
    submittedAt: tsToMillis(d.submittedAt),
  };
}

export function subscribeExamResults(
  user: User | null,
  onRows: (rows: ExamResultRecord[]) => void,
  onError?: (err: unknown) => void
): () => void {
  if (typeof window === 'undefined' || window.location.protocol === 'file:') {
    return () => {};
  }
  if (!isVerifiedCreatorUser(user)) {
    return () => {};
  }

  return onSnapshot(
    collection(db, 'examResults'),
    (snapshot) => {
      const rows: ExamResultRecord[] = snapshot.docs.map(mapExamResultDoc);
      rows.sort((a, b) => {
        if (b.submittedAt !== a.submittedAt) return b.submittedAt - a.submittedAt;
        if (b.percentage !== a.percentage) return b.percentage - a.percentage;
        return b.score - a.score;
      });
      onRows(rows);
    },
    (error) => {
      if (onError) onError(error);
      else handleFirestoreError(error, OperationType.LIST, 'examResults');
    }
  );
}

export function subscribeMyExamResults(
  user: User | null,
  onRows: (rows: ExamResultRecord[]) => void
): () => void {
  if (typeof window === 'undefined' || window.location.protocol === 'file:') {
    return () => {};
  }
  if (!user?.uid) {
    onRows([]);
    return () => {};
  }

  const myQuery = query(collection(db, 'examResults'), where('uid', '==', user.uid));
  return onSnapshot(
    myQuery,
    (snapshot) => {
      const rows = snapshot.docs.map(mapExamResultDoc);
      rows.sort((a, b) => b.submittedAt - a.submittedAt);
      onRows(rows);
    },
    () => {
      // Ignore permission transient if signed out mid-flight
    }
  );
}

// =========================================================================
// Creator Live Announcement Banner
// =========================================================================
export type AnnouncementPriority = 'urgent' | 'exam' | 'info';

export interface LiveAnnouncement {
  id: string;
  title: string;
  message: string;
  priority: AnnouncementPriority;
  active: boolean;
  updatedAt: number;
}

export async function publishLiveAnnouncementToFirestore(
  payload: {
    title: string;
    message: string;
    priority: AnnouncementPriority;
    active: boolean;
  },
  user: User
): Promise<void> {
  if (!isVerifiedCreatorUser(user)) return;
  const path = 'announcements/live';
  const ref = doc(db, 'announcements', 'live');
  const safeTitle = payload.title.trim().slice(0, 160) || 'ZIHNORA Notice';
  const safeMsg = payload.message.trim().slice(0, 1200);
  const safePriority: AnnouncementPriority =
    payload.priority === 'urgent' || payload.priority === 'exam' ? payload.priority : 'info';

  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        id: 'live',
        title: safeTitle,
        message: safeMsg,
        priority: safePriority,
        active: Boolean(payload.active),
        authorUid: user.uid,
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        title: safeTitle,
        message: safeMsg,
        priority: safePriority,
        active: Boolean(payload.active),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export function subscribeLiveAnnouncement(
  onNotice: (notice: LiveAnnouncement | null) => void
): () => void {
  if (typeof window === 'undefined' || window.location.protocol === 'file:') {
    return () => {};
  }
  const ref = doc(db, 'announcements', 'live');
  return onSnapshot(
    ref,
    (docSnap) => {
      if (!docSnap.exists()) {
        onNotice(null);
        return;
      }
      const d = docSnap.data();
      onNotice({
        id: String(d.id || 'live'),
        title: String(d.title || 'ZIHNORA Notice'),
        message: String(d.message || ''),
        priority:
          d.priority === 'urgent' || d.priority === 'exam'
            ? (d.priority as AnnouncementPriority)
            : 'info',
        active: Boolean(d.active),
        updatedAt: tsToMillis(d.updatedAt),
      });
    },
    () => {}
  );
}

