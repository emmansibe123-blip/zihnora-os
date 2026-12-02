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
} from './types';
import { ZIHNORA_VERSION } from './data/version';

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
  if (!user.emailVerified || !user.email) return;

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

  const sanitizedItems = pack.items.slice(0, 120).map(sanitizeQuestionItem);
  if (sanitizedItems.length === 0) return;

  try {
    const snap = await getDoc(packRef);
    const commonFields = {
      title: pack.title.trim().slice(0, 180) || 'Untitled Pack',
      subject: pack.subject.trim().slice(0, 80) || 'General',
      level: pack.level,
      contentType: pack.contentType,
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
          version: String(d.version || '5.0.3'),
          notesBn: String(d.notesBn || ''),
          notesEn: String(d.notesEn || ''),
          updatedAt: tsToMillis(d.updatedAt),
        });
      }
    },
    () => {}
  );
}
