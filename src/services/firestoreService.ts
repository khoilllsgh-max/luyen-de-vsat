import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
  User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  Unsubscribe,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  db,
  getStudentProvisionerAuth,
  handleFirestoreError,
  normalizeStudentUsername,
  OperationType,
  usernameToStudentEmail,
} from '../firebase';
import {
  ExamAttempt,
  ExamSubject,
  ExamVisibility,
  LeaderboardEntry,
  StudentAccount,
  VsatExam,
} from '../types/exam';
import {
  compressSingleImageToLimit,
  estimateJsonBytes,
  optimizeExamImagesForStorage,
} from '../utils/imageCompression';
import { normalizeAllowedSubjects, normalizeSubject } from '../utils/subjects';

// Volumetric constraints synchronized with firebase-blueprint.json & firestore.rules
const ID_PATTERN = /^[a-zA-Z0-9_-]+$/;
const USERNAME_PATTERN = /^[a-z0-9._-]+$/;
const MAX_ID_LEN = 128;
const MAX_USERNAME_LEN = 40;
const MIN_USERNAME_LEN = 3;
const MAX_TITLE_LEN = 200;
const MAX_CODE_LEN = 50;
const MAX_SOURCE_LEN = 150;
const MAX_NAME_LEN = 80;
const MAX_CLASS_LEN = 50;
const MAX_NOTE_LEN = 200;
const MAX_EMAIL_LEN = 160;
const MAX_PHOTO_LEN = 500;
const MAX_QUESTIONS_PER_PART = 20;
const INLINE_EXAM_MAX_BYTES = 720_000;
const TARGET_COMPACT_EXAM_BYTES = 320_000;
const MAX_MEDIA_DOC_BYTES = 720_000;
const MAX_DOC_BYTES = 880_000;
const CLOUD_WRITE_TIMEOUT_MS = 10_000;
const EXAM_MEDIA_PREFIX = 'exam-media://';
const examMediaCache = new Map<string, string>();
const ensuredUserProfileUids = new Set<string>();
let cloudWriteQuotaPausedUntil = 0;

export function isQuotaExceededError(err: unknown): boolean {
  const code = String((err as { code?: unknown })?.code ?? '').toLowerCase();
  const message = (err instanceof Error ? err.message : String(err ?? '')).toLowerCase();
  return (
    code.includes('resource-exhausted') ||
    message.includes('resource-exhausted') ||
    message.includes('quota exceeded') ||
    message.includes('quota limit')
  );
}

export function isCloudWriteQuotaPaused(): boolean {
  return Date.now() < cloudWriteQuotaPausedUntil;
}

function markCloudWriteQuotaPaused(durationMs = 5 * 60_000): void {
  cloudWriteQuotaPausedUntil = Date.now() + durationMs;
}

async function withWriteTimeout<T>(promise: Promise<T>, label: string): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => {
          reject(
            new Error(
              `Quota limit exceeded or server write timeout while executing ${label} (resource-exhausted backoff).`
            )
          );
        }, CLOUD_WRITE_TIMEOUT_MS);
      }),
    ]);
  } catch (err) {
    if (isQuotaExceededError(err)) {
      markCloudWriteQuotaPaused();
    }
    throw err;
  } finally {
    if (timer !== undefined) {
      clearTimeout(timer);
    }
  }
}

export class StudentProvisionError extends Error {
  code: string;
  constructor(code: string, message: string) {
    super(message);
    this.code = code;
  }
}

export function isValidStudentUsername(raw: string): boolean {
  const clean = normalizeStudentUsername(raw);
  return (
    clean.length >= MIN_USERNAME_LEN &&
    clean.length <= MAX_USERNAME_LEN &&
    USERNAME_PATTERN.test(clean)
  );
}

export function sanitizeDocId(raw: string, fallbackPrefix: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '-').replace(/-+/g, '-').slice(0, MAX_ID_LEN);
  if (cleaned.length > 0 && ID_PATTERN.test(cleaned)) {
    return cleaned;
  }
  return `${fallbackPrefix}-${Date.now()}`;
}

function clampString(val: string | null | undefined, maxLen: number, fallback = ''): string {
  const trimmed = (val ?? '').trim();
  const safe = trimmed.length > 0 ? trimmed : fallback;
  return safe.slice(0, maxLen);
}

function stripUndefinedDeep<T>(value: T): T {
  if (typeof value === 'number' && !Number.isFinite(value)) {
    return 0 as unknown as T;
  }
  if (Array.isArray(value)) {
    return value
      .filter((item) => item !== undefined)
      .map((item) => {
        // Firestore forbids nested arrays directly inside arrays
        if (Array.isArray(item)) {
          return item.map((sub) => String(sub ?? '')).join(', ');
        }
        return stripUndefinedDeep(item);
      }) as unknown as T;
  }
  if (value !== null && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v !== undefined) {
        out[k] = stripUndefinedDeep(v);
      }
    }
    return out as T;
  }
  return value;
}

function sanitizeQuestionArray<T>(raw: unknown): T[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((item) => item !== null && typeof item === 'object' && !Array.isArray(item))
    .slice(0, MAX_QUESTIONS_PER_PART)
    .map((item) => stripUndefinedDeep(item) as T);
}

function timestampToIso(val: unknown): string {
  if (val instanceof Timestamp) {
    return val.toDate().toISOString();
  }
  if (typeof val === 'string' && val.length > 0) {
    return val;
  }
  return new Date().toISOString();
}

export async function ensureUserProfile(
  user: User,
  overrideDisplayName?: string
): Promise<void> {
  const uid = sanitizeDocId(user.uid, 'user');
  if (ensuredUserProfileUids.has(uid) && !overrideDisplayName) {
    return;
  }
  if (isCloudWriteQuotaPaused()) {
    return;
  }

  const path = `users/${uid}`;
  const ref = doc(db, 'users', uid);

  const displayName = clampString(
    overrideDisplayName || user.displayName || user.email?.split('@')[0],
    MAX_NAME_LEN,
    'Thí sinh V-SAT'
  );
  const email = user.email ? clampString(user.email, MAX_EMAIL_LEN) : '';
  const photoURL = user.photoURL ? clampString(user.photoURL, MAX_PHOTO_LEN) : '';

  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      const payload: Record<string, unknown> = {
        uid,
        displayName,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (email) payload.email = email;
      if (photoURL) payload.photoURL = photoURL;
      await withWriteTimeout(setDoc(ref, payload), path);
      ensuredUserProfileUids.add(uid);
    } else {
      // Profile already exists (satisfying relational exists() checks in rules).
      // Avoid unnecessary writes to preserve daily Firestore write quota.
      ensuredUserProfileUids.add(uid);
      if (overrideDisplayName) {
        const existingData = snap.data() as Record<string, unknown>;
        if (existingData.displayName !== displayName) {
          try {
            await withWriteTimeout(
              updateDoc(ref, {
                displayName,
                updatedAt: serverTimestamp(),
              }),
              path
            );
          } catch {
            // Non-fatal: user profile document already exists
          }
        }
      }
    }
  } catch (error) {
    if (isQuotaExceededError(error)) {
      markCloudWriteQuotaPaused();
    }
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// ============================================================================
// STUDENT ACCOUNT MANAGEMENT (Teacher / Admin)
// ============================================================================

function docToStudentAccount(
  raw: Record<string, unknown>,
  docId: string
): StudentAccount {
  return {
    uid: typeof raw.uid === 'string' ? raw.uid : docId,
    username: typeof raw.username === 'string' ? raw.username : '',
    fullName: typeof raw.fullName === 'string' ? raw.fullName : 'Học sinh',
    className: typeof raw.className === 'string' ? raw.className : '',
    note: typeof raw.note === 'string' ? raw.note : '',
    role: 'student',
    active: raw.active === true,
    allowedSubjects: normalizeAllowedSubjects(raw.allowedSubjects, true),
    createdBy: typeof raw.createdBy === 'string' ? raw.createdBy : '',
    createdAt: timestampToIso(raw.createdAt),
    updatedAt: timestampToIso(raw.updatedAt),
  };
}

export function studentUsernameToDocId(username: string): string {
  const clean = normalizeStudentUsername(username).replace(/\./g, '_');
  return sanitizeDocId(`username_${clean}`, 'username_student');
}

export async function fetchStudentAccount(
  uid: string,
  email?: string | null
): Promise<StudentAccount | null> {
  const safeUid = sanitizeDocId(uid, 'student');
  const path = `students/${safeUid}`;
  try {
    const snap = await getDoc(doc(db, 'students', safeUid));
    if (snap.exists()) {
      return docToStudentAccount(snap.data() as Record<string, unknown>, snap.id);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }

  // Fallback for teacher-restored accounts stored under students/username_<username>
  if (email && email.toLowerCase().endsWith('@student.vsat.local')) {
    const rawUsername = email.split('@')[0];
    if (rawUsername && isValidStudentUsername(rawUsername)) {
      const usernameDocId = studentUsernameToDocId(rawUsername);
      const fallbackPath = `students/${usernameDocId}`;
      try {
        const fallbackSnap = await getDoc(doc(db, 'students', usernameDocId));
        if (fallbackSnap.exists()) {
          return docToStudentAccount(
            fallbackSnap.data() as Record<string, unknown>,
            fallbackSnap.id
          );
        }
      } catch (error) {
        handleFirestoreError(error, OperationType.GET, fallbackPath);
      }
    }
  }

  return null;
}

/**
 * Subscribes in real time to a logged-in student's own Firestore profile so
 * teacher edits to allowedSubjects or active status take effect immediately.
 */
export function subscribeStudentAccount(
  uid: string,
  email: string | null | undefined,
  onData: (account: StudentAccount | null) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const safeUid = sanitizeDocId(uid, 'student');
  const primaryRef = doc(db, 'students', safeUid);

  let fallbackDocId: string | null = null;
  if (email && email.toLowerCase().endsWith('@student.vsat.local')) {
    const rawUsername = email.split('@')[0];
    if (rawUsername && isValidStudentUsername(rawUsername)) {
      const candidate = studentUsernameToDocId(rawUsername);
      if (candidate !== safeUid) {
        fallbackDocId = candidate;
      }
    }
  }

  let primaryLoaded = false;
  let fallbackLoaded = fallbackDocId === null;
  let primaryAccount: StudentAccount | null = null;
  let fallbackAccount: StudentAccount | null = null;

  const emit = () => {
    if (!primaryLoaded || !fallbackLoaded) return;
    onData(primaryAccount ?? fallbackAccount);
  };

  const unsubPrimary = onSnapshot(
    primaryRef,
    (snap) => {
      primaryLoaded = true;
      primaryAccount = snap.exists()
        ? docToStudentAccount(snap.data() as Record<string, unknown>, snap.id)
        : null;
      emit();
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.GET, `students/${safeUid}`);
      } catch (wrapped) {
        if (onError && wrapped instanceof Error) onError(wrapped);
      }
    }
  );

  let unsubFallback: Unsubscribe | null = null;
  if (fallbackDocId) {
    const fbId = fallbackDocId;
    unsubFallback = onSnapshot(
      doc(db, 'students', fbId),
      (snap) => {
        fallbackLoaded = true;
        fallbackAccount = snap.exists()
          ? docToStudentAccount(snap.data() as Record<string, unknown>, snap.id)
          : null;
        emit();
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.GET, `students/${fbId}`);
        } catch (wrapped) {
          if (onError && wrapped instanceof Error) onError(wrapped);
        }
      }
    );
  }

  return () => {
    unsubPrimary();
    if (unsubFallback) unsubFallback();
  };
}

export function subscribeStudents(
  onData: (students: StudentAccount[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = 'students';
  const q = query(
    collection(db, path),
    where('role', '==', 'student'),
    limit(500)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const list = snapshot.docs.map((d) =>
        docToStudentAccount(d.data() as Record<string, unknown>, d.id)
      );
      list.sort(
        (a, b) =>
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );
      onData(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        if (onError && wrapped instanceof Error) {
          onError(wrapped);
        }
      }
    }
  );
}

export interface CreateStudentInput {
  username: string;
  password: string;
  fullName: string;
  className?: string;
  note?: string;
  allowedSubjects?: ExamSubject[];
}

export interface CreateStudentResult extends StudentAccount {
  restoredExisting?: boolean;
  keptExistingPassword?: boolean;
}

export async function restoreStudentAccountByUsername(
  adminUser: User,
  input: {
    username: string;
    fullName?: string;
    className?: string;
    note?: string;
    allowedSubjects?: ExamSubject[];
  }
): Promise<StudentAccount> {
  const username = normalizeStudentUsername(input.username);
  if (!isValidStudentUsername(username)) {
    throw new StudentProvisionError(
      'INVALID_USERNAME',
      'Tên đăng nhập chỉ gồm chữ thường không dấu, số, dấu chấm (.), gạch dưới (_) hoặc gạch ngang (-), dài 3–40 ký tự.'
    );
  }

  const allowedSubjects =
    input.allowedSubjects !== undefined
      ? normalizeAllowedSubjects(input.allowedSubjects, false)
      : normalizeAllowedSubjects(undefined, true);
  if (allowedSubjects.length === 0) {
    throw new StudentProvisionError(
      'INVALID_SUBJECTS',
      'Vui lòng chọn ít nhất 1 môn thi cho tài khoản học sinh.'
    );
  }

  const fullName = clampString(input.fullName, MAX_NAME_LEN, username);
  const className = clampString(input.className, MAX_CLASS_LEN);
  const note = clampString(input.note, MAX_NOTE_LEN);
  const docId = studentUsernameToDocId(username);
  const path = `students/${docId}`;
  const ref = doc(db, 'students', docId);

  try {
    const existing = await getDoc(ref);
    if (existing.exists()) {
      await updateDoc(ref, {
        fullName,
        className,
        note,
        active: true,
        allowedSubjects,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        uid: docId,
        username,
        fullName,
        className,
        note,
        role: 'student',
        active: true,
        allowedSubjects,
        createdBy: adminUser.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }

  const nowIso = new Date().toISOString();
  return {
    uid: docId,
    username,
    fullName,
    className,
    note,
    role: 'student',
    active: true,
    allowedSubjects,
    createdBy: adminUser.uid,
    createdAt: nowIso,
    updatedAt: nowIso,
  };
}

export async function createStudentAccountByAdmin(
  adminUser: User,
  input: CreateStudentInput
): Promise<CreateStudentResult> {
  const username = normalizeStudentUsername(input.username);
  if (!isValidStudentUsername(username)) {
    throw new StudentProvisionError(
      'INVALID_USERNAME',
      'Tên đăng nhập chỉ gồm chữ thường không dấu, số, dấu chấm (.), gạch dưới (_) hoặc gạch ngang (-), dài 3–40 ký tự.'
    );
  }

  const password = input.password.trim();
  if (password.length < 6) {
    throw new StudentProvisionError(
      'WEAK_PASSWORD',
      'Mật khẩu phải có ít nhất 6 ký tự.'
    );
  }

  const fullName = clampString(input.fullName, MAX_NAME_LEN);
  if (!fullName) {
    throw new StudentProvisionError(
      'INVALID_NAME',
      'Vui lòng nhập họ và tên học sinh.'
    );
  }

  const allowedSubjects =
    input.allowedSubjects !== undefined
      ? normalizeAllowedSubjects(input.allowedSubjects, false)
      : normalizeAllowedSubjects(undefined, true);
  if (allowedSubjects.length === 0) {
    throw new StudentProvisionError(
      'INVALID_SUBJECTS',
      'Vui lòng chọn ít nhất 1 môn thi cho tài khoản học sinh.'
    );
  }

  const className = clampString(input.className, MAX_CLASS_LEN);
  const note = clampString(input.note, MAX_NOTE_LEN);

  // Create Firebase Auth account on secondary app so the Admin stays logged in
  const provisionerAuth = getStudentProvisionerAuth();
  const studentEmail = usernameToStudentEmail(username);
  let studentUid = '';
  let restoredExisting = false;
  let keptExistingPassword = false;

  try {
    const cred = await createUserWithEmailAndPassword(
      provisionerAuth,
      studentEmail,
      password
    );
    studentUid = cred.user.uid;
    try {
      await updateProfile(cred.user, { displayName: fullName });
    } catch {
      // Non-fatal profile sync error
    }
  } catch (err) {
    const code = (err as { code?: string })?.code ?? '';
    if (
      code === 'auth/operation-not-allowed' ||
      code === 'auth/admin-restricted-operation'
    ) {
      throw new StudentProvisionError(
        'EMAIL_PASSWORD_DISABLED',
        'Tính năng đăng nhập bằng Email/Mật khẩu chưa được bật trong Firebase Console. Vui lòng bật Email/Password trong Firebase Authentication (chỉ mất 10 giây) rồi thử lại.'
      );
    }
    if (code === 'auth/email-already-in-use') {
      // Account already exists on Firebase Auth (e.g., from previous version/remix).
      // Try signing in with provided password to recover exact Auth UID; otherwise restore by username doc ID.
      restoredExisting = true;
      try {
        const existingCred = await signInWithEmailAndPassword(
          provisionerAuth,
          studentEmail,
          password
        );
        studentUid = existingCred.user.uid;
      } catch {
        keptExistingPassword = true;
        const restored = await restoreStudentAccountByUsername(adminUser, {
          username,
          fullName,
          className,
          note: note || 'Tài khoản đã tồn tại trên hệ thống — dùng mật khẩu cũ để đăng nhập',
          allowedSubjects,
        });
        return {
          ...restored,
          restoredExisting: true,
          keptExistingPassword: true,
        };
      }
    } else if (code === 'auth/weak-password') {
      throw new StudentProvisionError(
        'WEAK_PASSWORD',
        'Mật khẩu quá yếu. Vui lòng nhập ít nhất 6 ký tự.'
      );
    } else {
      throw new StudentProvisionError(
        'AUTH_CREATE_FAILED',
        err instanceof Error
          ? `Không thể tạo tài khoản: ${err.message}`
          : 'Không thể tạo tài khoản học sinh lúc này.'
      );
    }
  } finally {
    await signOut(provisionerAuth).catch(() => {});
  }

  const safeUid = sanitizeDocId(studentUid, 'student');
  const path = `students/${safeUid}`;
  const ref = doc(db, 'students', safeUid);
  try {
    const existingSnap = await getDoc(ref);
    if (existingSnap.exists()) {
      await updateDoc(ref, {
        fullName,
        className,
        note,
        active: true,
        allowedSubjects,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        uid: safeUid,
        username,
        fullName,
        className,
        note,
        role: 'student',
        active: true,
        allowedSubjects,
        createdBy: adminUser.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    // Remove any temporary username-keyed doc once real Auth UID doc is linked
    const usernameDocId = studentUsernameToDocId(username);
    if (usernameDocId !== safeUid) {
      await deleteDoc(doc(db, 'students', usernameDocId)).catch(() => {});
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }

  const nowIso = new Date().toISOString();
  return {
    uid: safeUid,
    username,
    fullName,
    className,
    note,
    role: 'student',
    active: true,
    allowedSubjects,
    createdBy: adminUser.uid,
    createdAt: nowIso,
    updatedAt: nowIso,
    restoredExisting,
    keptExistingPassword,
  };
}

export async function updateStudentAccountByAdmin(
  studentUid: string,
  updates: {
    fullName: string;
    className: string;
    note: string;
    active: boolean;
    allowedSubjects?: ExamSubject[];
  }
): Promise<void> {
  const safeUid = sanitizeDocId(studentUid, 'student');
  const path = `students/${safeUid}`;
  const fullName = clampString(updates.fullName, MAX_NAME_LEN, 'Học sinh');
  const className = clampString(updates.className, MAX_CLASS_LEN);
  const note = clampString(updates.note, MAX_NOTE_LEN);

  const payload: Record<string, unknown> = {
    fullName,
    className,
    note,
    active: Boolean(updates.active),
    updatedAt: serverTimestamp(),
  };

  if (updates.allowedSubjects !== undefined) {
    const cleanSubjects = normalizeAllowedSubjects(updates.allowedSubjects, false);
    if (cleanSubjects.length === 0) {
      throw new StudentProvisionError(
        'INVALID_SUBJECTS',
        'Vui lòng chọn ít nhất 1 môn thi cho tài khoản học sinh.'
      );
    }
    payload.allowedSubjects = cleanSubjects;
  }

  try {
    await updateDoc(doc(db, 'students', safeUid), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteStudentAccountByAdmin(studentUid: string): Promise<void> {
  const safeUid = sanitizeDocId(studentUid, 'student');
  const path = `students/${safeUid}`;
  try {
    await deleteDoc(doc(db, 'students', safeUid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ============================================================================
// EXAMS COLLECTION
// ============================================================================

function sanitizeScheduleIso(val: unknown): string {
  if (typeof val !== 'string') return '';
  const trimmed = val.trim().slice(0, 40);
  if (!trimmed) return '';
  const ms = Date.parse(trimmed);
  return Number.isFinite(ms) ? new Date(ms).toISOString() : '';
}

function docToVsatExam(raw: Record<string, unknown>, docId: string): VsatExam {
  const openAt = sanitizeScheduleIso(raw.openAt) || undefined;
  const closeAt = sanitizeScheduleIso(raw.closeAt) || undefined;
  return {
    id: typeof raw.id === 'string' ? raw.id : docId,
    subject: normalizeSubject(raw.subject),
    title: typeof raw.title === 'string' ? raw.title : 'Đề thi V-SAT',
    code: typeof raw.code === 'string' ? raw.code : 'VSAT',
    source: typeof raw.source === 'string' ? raw.source : 'Cộng đồng V-SAT',
    durationMinutes:
      typeof raw.durationMinutes === 'number' ? raw.durationMinutes : 90,
    openAt,
    closeAt,
    createdAt: timestampToIso(raw.createdAt),
    updatedAt: timestampToIso(raw.updatedAt),
    isCustom: true,
    isCloud: true,
    visibility: raw.visibility === 'private' ? 'private' : 'public',
    authorId: typeof raw.authorId === 'string' ? raw.authorId : undefined,
    authorName:
      typeof raw.authorName === 'string' ? raw.authorName : 'Giáo viên / Thành viên',
    part1: Array.isArray(raw.part1) ? (raw.part1 as VsatExam['part1']) : [],
    part2: Array.isArray(raw.part2) ? (raw.part2 as VsatExam['part2']) : [],
    part3: Array.isArray(raw.part3) ? (raw.part3 as VsatExam['part3']) : [],
    part4: Array.isArray(raw.part4) ? (raw.part4 as VsatExam['part4']) : [],
  };
}

function collectExamMediaIds(exam: VsatExam): string[] {
  const ids = new Set<string>();
  const inspect = (val: string | undefined) => {
    if (typeof val === 'string' && val.startsWith(EXAM_MEDIA_PREFIX)) {
      const id = val.slice(EXAM_MEDIA_PREFIX.length).trim();
      if (id && ID_PATTERN.test(id)) ids.add(id);
    }
  };
  for (const q of exam.part1) inspect(q.image);
  for (const q of exam.part2) {
    inspect(q.image);
    inspect(q.groupImage);
  }
  for (const q of exam.part3) inspect(q.image);
  for (const q of exam.part4) inspect(q.image);
  return Array.from(ids);
}

async function hydrateExamMedia(exam: VsatExam): Promise<VsatExam> {
  const mediaIds = collectExamMediaIds(exam);
  if (mediaIds.length === 0) return exam;

  const safeExamId = sanitizeDocId(exam.id, 'exam');
  const resolved = new Map<string, string>();

  await Promise.all(
    mediaIds.map(async (mediaId) => {
      const cacheKey = `${safeExamId}/${mediaId}`;
      const cached = examMediaCache.get(cacheKey);
      if (cached) {
        resolved.set(mediaId, cached);
        return;
      }
      try {
        const snap = await getDoc(doc(db, 'exams', safeExamId, 'media', mediaId));
        if (snap.exists()) {
          const dataUrl = snap.data()?.dataUrl;
          if (typeof dataUrl === 'string' && dataUrl.length > 0) {
            examMediaCache.set(cacheKey, dataUrl);
            resolved.set(mediaId, dataUrl);
          }
        }
      } catch {
        // Non-fatal: leave unresolvable image blank rather than failing whole exam list
      }
    })
  );

  const resolveField = (val: string | undefined): string | undefined => {
    if (!val || !val.startsWith(EXAM_MEDIA_PREFIX)) return val;
    const id = val.slice(EXAM_MEDIA_PREFIX.length).trim();
    return resolved.get(id) ?? undefined;
  };

  return {
    ...exam,
    part1: exam.part1.map((q) => (q.image ? { ...q, image: resolveField(q.image) } : q)),
    part2: exam.part2.map((q) => ({
      ...q,
      ...(q.image ? { image: resolveField(q.image) } : {}),
      ...(q.groupImage ? { groupImage: resolveField(q.groupImage) } : {}),
    })),
    part3: exam.part3.map((q) => (q.image ? { ...q, image: resolveField(q.image) } : q)),
    part4: exam.part4.map((q) => (q.image ? { ...q, image: resolveField(q.image) } : q)),
  };
}

async function extractMediaForSubcollection(parts: {
  part1: VsatExam['part1'];
  part2: VsatExam['part2'];
  part3: VsatExam['part3'];
  part4: VsatExam['part4'];
}): Promise<{
  lightParts: {
    part1: VsatExam['part1'];
    part2: VsatExam['part2'];
    part3: VsatExam['part3'];
    part4: VsatExam['part4'];
  };
  mediaItems: Array<{ mediaId: string; dataUrl: string }>;
}> {
  const dataUrlToMediaId = new Map<string, string>();
  const mediaItems: Array<{ mediaId: string; dataUrl: string }> = [];

  const registerImage = async (val: string | undefined): Promise<string | undefined> => {
    if (!val || !val.startsWith('data:image/')) return val;
    const existingId = dataUrlToMediaId.get(val);
    if (existingId) return `${EXAM_MEDIA_PREFIX}${existingId}`;

    const compressed = await compressSingleImageToLimit(val, 580_000);
    if (estimateJsonBytes(compressed) > MAX_MEDIA_DOC_BYTES) {
      throw new Error(
        'Một hình ảnh nhúng trong đề có dung lượng quá lớn (trên 720KB sau khi nén). Vui lòng thay thế ảnh đó bằng ảnh nhẹ hơn.'
      );
    }

    const mediaId = `m${mediaItems.length}`;
    dataUrlToMediaId.set(val, mediaId);
    mediaItems.push({ mediaId, dataUrl: compressed });
    return `${EXAM_MEDIA_PREFIX}${mediaId}`;
  };

  const part1 = await Promise.all(
    parts.part1.map(async (q) => ({
      ...q,
      ...(q.image ? { image: await registerImage(q.image) } : {}),
    }))
  );
  const part2 = await Promise.all(
    parts.part2.map(async (q) => ({
      ...q,
      ...(q.image ? { image: await registerImage(q.image) } : {}),
      ...(q.groupImage ? { groupImage: await registerImage(q.groupImage) } : {}),
    }))
  );
  const part3 = await Promise.all(
    parts.part3.map(async (q) => ({
      ...q,
      ...(q.image ? { image: await registerImage(q.image) } : {}),
    }))
  );
  const part4 = await Promise.all(
    parts.part4.map(async (q) => ({
      ...q,
      ...(q.image ? { image: await registerImage(q.image) } : {}),
    }))
  );

  return {
    lightParts: { part1, part2, part3, part4 },
    mediaItems,
  };
}

export function subscribePublicExams(
  onData: (exams: VsatExam[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = 'exams';
  const q = query(
    collection(db, path),
    where('visibility', '==', 'public'),
    limit(60)
  );
  let seq = 0;
  return onSnapshot(
    q,
    (snapshot) => {
      const currentSeq = ++seq;
      const list = snapshot.docs.map((d) =>
        docToVsatExam(d.data() as Record<string, unknown>, d.id)
      );
      list.sort(
        (a, b) =>
          new Date(b.updatedAt ?? b.createdAt).getTime() -
          new Date(a.updatedAt ?? a.createdAt).getTime()
      );
      const needsHydration = list.some((ex) => collectExamMediaIds(ex).length > 0);
      if (!needsHydration) {
        onData(list);
        return;
      }
      void Promise.all(list.map((ex) => hydrateExamMedia(ex))).then((hydrated) => {
        if (currentSeq === seq) {
          onData(hydrated);
        }
      });
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        if (onError && wrapped instanceof Error) {
          onError(wrapped);
        }
      }
    }
  );
}

export function subscribeUserExams(
  userId: string,
  onData: (exams: VsatExam[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = 'exams';
  const q = query(
    collection(db, path),
    where('authorId', '==', userId),
    limit(60)
  );
  let seq = 0;
  return onSnapshot(
    q,
    (snapshot) => {
      const currentSeq = ++seq;
      const list = snapshot.docs.map((d) =>
        docToVsatExam(d.data() as Record<string, unknown>, d.id)
      );
      list.sort(
        (a, b) =>
          new Date(b.updatedAt ?? b.createdAt).getTime() -
          new Date(a.updatedAt ?? a.createdAt).getTime()
      );
      const needsHydration = list.some((ex) => collectExamMediaIds(ex).length > 0);
      if (!needsHydration) {
        onData(list);
        return;
      }
      void Promise.all(list.map((ex) => hydrateExamMedia(ex))).then((hydrated) => {
        if (currentSeq === seq) {
          onData(hydrated);
        }
      });
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        if (onError && wrapped instanceof Error) {
          onError(wrapped);
        }
      }
    }
  );
}

export async function fetchExamById(examId: string): Promise<VsatExam | null> {
  const safeId = sanitizeDocId(examId, 'exam');
  const path = `exams/${safeId}`;
  try {
    const snap = await getDoc(doc(db, 'exams', safeId));
    if (!snap.exists()) return null;
    const rawExam = docToVsatExam(snap.data() as Record<string, unknown>, snap.id);
    return await hydrateExamMedia(rawExam);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveExamToCloud(
  user: User,
  exam: VsatExam,
  visibility: ExamVisibility
): Promise<VsatExam> {
  if (isCloudWriteQuotaPaused()) {
    throw new Error('Quota limit exceeded: Free daily write units per project (free tier database).');
  }

  await ensureUserProfile(user);

  // Compress images compactly first to minimize Firestore Enterprise write units (billed per KiB);
  // if still large, automatically offload images to /exams/{examId}/media/{mediaId}
  const optimizedExam = await optimizeExamImagesForStorage(exam, TARGET_COMPACT_EXAM_BYTES);

  const isEditingOwnCloudExam = Boolean(
    optimizedExam.isCloud && optimizedExam.authorId === user.uid
  );
  let examId = isEditingOwnCloudExam
    ? sanitizeDocId(optimizedExam.id, 'exam')
    : sanitizeDocId(`vsat-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, 'exam');

  const authorName = clampString(
    user.displayName || user.email?.split('@')[0],
    MAX_NAME_LEN,
    'Giáo viên'
  );

  const cleanPart1 = sanitizeQuestionArray<VsatExam['part1'][number]>(optimizedExam.part1);
  const cleanPart2 = sanitizeQuestionArray<VsatExam['part2'][number]>(optimizedExam.part2);
  const cleanPart3 = sanitizeQuestionArray<VsatExam['part3'][number]>(optimizedExam.part3);
  const cleanPart4 = sanitizeQuestionArray<VsatExam['part4'][number]>(optimizedExam.part4);

  const subject = normalizeSubject(optimizedExam.subject);
  const openAtStr = sanitizeScheduleIso(optimizedExam.openAt);
  const closeAtStr = sanitizeScheduleIso(optimizedExam.closeAt);
  const metadataFields = {
    subject,
    title: clampString(optimizedExam.title, MAX_TITLE_LEN, 'Đề thi V-SAT mới'),
    code: clampString(optimizedExam.code, MAX_CODE_LEN, 'VSAT-NEW'),
    source: clampString(optimizedExam.source, MAX_SOURCE_LEN, `Đăng tải bởi ${authorName}`),
    durationMinutes: Math.min(
      240,
      Math.max(10, Math.round(Number(optimizedExam.durationMinutes) || 90))
    ),
    openAt: openAtStr,
    closeAt: closeAtStr,
    visibility,
    authorName,
  };

  let partsToStore = {
    part1: cleanPart1,
    part2: cleanPart2,
    part3: cleanPart3,
    part4: cleanPart4,
  };
  let offloadedMedia: Array<{ mediaId: string; dataUrl: string }> = [];

  const inlineEstimatedBytes = estimateJsonBytes({
    id: examId,
    authorId: user.uid,
    ...metadataFields,
    ...partsToStore,
  });

  if (inlineEstimatedBytes > INLINE_EXAM_MAX_BYTES) {
    // Offload embedded data-URL images to /exams/{examId}/media/{mediaId} subcollection
    const extracted = await extractMediaForSubcollection(partsToStore);
    partsToStore = extracted.lightParts;
    offloadedMedia = extracted.mediaItems;
  }

  const baseFields = {
    ...metadataFields,
    ...partsToStore,
  };

  const finalEstimatedBytes = estimateJsonBytes({
    id: examId,
    authorId: user.uid,
    ...baseFields,
  });
  if (finalEstimatedBytes > MAX_DOC_BYTES) {
    throw new Error(
      `Nội dung văn bản của bộ đề (~${Math.round(
        finalEstimatedBytes / 1024
      )}KB) vượt quá giới hạn 880KB của máy chủ. Vui lòng rút gọn nội dung đề rồi thử lại.`
    );
  }

  let ref = doc(db, 'exams', examId);
  let operationType: OperationType = OperationType.CREATE;
  try {
    let shouldUpdateExisting = false;
    if (isEditingOwnCloudExam) {
      try {
        const existingSnap = await getDoc(ref);
        if (existingSnap.exists()) {
          if (existingSnap.data()?.authorId === user.uid) {
            shouldUpdateExisting = true;
          } else {
            examId = sanitizeDocId(
              `vsat-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
              'exam'
            );
            ref = doc(db, 'exams', examId);
          }
        }
      } catch {
        examId = sanitizeDocId(
          `vsat-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          'exam'
        );
        ref = doc(db, 'exams', examId);
      }
    }

    // Pre-populate in-memory media cache before writing the parent exam doc
    // so immediate latency-compensated onSnapshot listeners hydrate images cleanly
    if (offloadedMedia.length > 0) {
      for (const item of offloadedMedia) {
        examMediaCache.set(`${examId}/${item.mediaId}`, item.dataUrl);
      }
    }

    if (shouldUpdateExisting) {
      operationType = OperationType.UPDATE;
      await withWriteTimeout(
        updateDoc(ref, {
          ...baseFields,
          updatedAt: serverTimestamp(),
        }),
        `exams/${examId}`
      );
    } else {
      operationType = OperationType.CREATE;
      await withWriteTimeout(
        setDoc(ref, {
          id: examId,
          authorId: user.uid,
          ...baseFields,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        }),
        `exams/${examId}`
      );
    }
  } catch (error) {
    handleFirestoreError(error, operationType, `exams/${examId}`);
  }

  // Persist any offloaded media documents into /exams/{examId}/media/{mediaId}
  if (offloadedMedia.length > 0) {
    for (const item of offloadedMedia) {
      const mediaPath = `exams/${examId}/media/${item.mediaId}`;
      const mediaRef = doc(db, 'exams', examId, 'media', item.mediaId);
      try {
        const existingMedia = await getDoc(mediaRef);
        if (existingMedia.exists()) {
          await withWriteTimeout(
            updateDoc(mediaRef, {
              dataUrl: item.dataUrl,
            }),
            mediaPath
          );
        } else {
          await withWriteTimeout(
            setDoc(mediaRef, {
              id: item.mediaId,
              examId,
              authorId: user.uid,
              dataUrl: item.dataUrl,
              createdAt: serverTimestamp(),
            }),
            mediaPath
          );
        }
        examMediaCache.set(`${examId}/${item.mediaId}`, item.dataUrl);
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, mediaPath);
      }
    }
  }

  const nowIso = new Date().toISOString();
  // Return full hydrated exam (with real data-URL images intact in memory)
  return {
    ...optimizedExam,
    id: examId,
    ...metadataFields,
    openAt: openAtStr || undefined,
    closeAt: closeAtStr || undefined,
    part1: cleanPart1,
    part2: cleanPart2,
    part3: cleanPart3,
    part4: cleanPart4,
    isCustom: true,
    isCloud: true,
    authorId: user.uid,
    createdAt: optimizedExam.createdAt || nowIso,
    updatedAt: nowIso,
  };
}

export async function deleteExamFromCloud(examId: string): Promise<void> {
  const safeId = sanitizeDocId(examId, 'exam');
  const path = `exams/${safeId}`;
  try {
    await withWriteTimeout(deleteDoc(doc(db, 'exams', safeId)), path);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ============================================================================
// ATTEMPTS & LEADERBOARD
// ============================================================================

function docToAttempt(raw: Record<string, unknown>, docId: string): ExamAttempt {
  return {
    id: typeof raw.id === 'string' ? raw.id : docId,
    userId: typeof raw.userId === 'string' ? raw.userId : '',
    isCloud: true,
    examId: typeof raw.examId === 'string' ? raw.examId : '',
    examTitle: typeof raw.examTitle === 'string' ? raw.examTitle : 'Đề thi V-SAT',
    examCode: typeof raw.examCode === 'string' ? raw.examCode : 'VSAT',
    submittedAt: timestampToIso(raw.createdAt),
    elapsedSeconds: typeof raw.elapsedSeconds === 'number' ? raw.elapsedSeconds : 0,
    scoringMode: raw.scoringMode === 'gdpt_percent' ? 'gdpt_percent' : 'vsat_1236',
    answers: raw.answers as ExamAttempt['answers'],
    result: raw.result as ExamAttempt['result'],
  };
}

export function subscribeUserAttempts(
  userId: string,
  onData: (attempts: ExamAttempt[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = 'attempts';
  const q = query(
    collection(db, path),
    where('userId', '==', userId),
    limit(50)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const list = snapshot.docs.map((d) =>
        docToAttempt(d.data() as Record<string, unknown>, d.id)
      );
      list.sort(
        (a, b) => new Date(b.submittedAt).getTime() - new Date(a.submittedAt).getTime()
      );
      onData(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        if (onError && wrapped instanceof Error) {
          onError(wrapped);
        }
      }
    }
  );
}

/**
 * Admin-only subscription to all submitted attempts across students for teacher review.
 */
export function subscribeAllSubmittedAttempts(
  onData: (attempts: ExamAttempt[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = 'attempts';
  const q = query(
    collection(db, path),
    where('status', '==', 'submitted'),
    limit(300)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const list = snapshot.docs.map((d) =>
        docToAttempt(d.data() as Record<string, unknown>, d.id)
      );
      list.sort(
        (a, b) => new Date(b.submittedAt).getTime() - new Date(a.submittedAt).getTime()
      );
      onData(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        if (onError && wrapped instanceof Error) {
          onError(wrapped);
        }
      }
    }
  );
}

export async function saveAttemptAndLeaderboard(
  user: User,
  exam: VsatExam,
  attempt: ExamAttempt,
  publishToLeaderboard: boolean,
  displayNameOverride?: string
): Promise<ExamAttempt> {
  await ensureUserProfile(user, displayNameOverride);

  const attemptId = sanitizeDocId(
    `att-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    'att'
  );
  const safeExamId = sanitizeDocId(exam.id, 'exam');
  const safeTitle = clampString(exam.title, MAX_TITLE_LEN, 'Đề thi V-SAT Toán');
  const safeCode = clampString(exam.code, MAX_CODE_LEN, 'VSAT');
  const safeElapsed = Math.min(86400, Math.max(0, Math.round(attempt.elapsedSeconds || 0)));

  const cleanAnswers = {
    part1: stripUndefinedDeep(attempt.answers.part1 ?? {}),
    part2: stripUndefinedDeep(attempt.answers.part2 ?? {}),
    part3: stripUndefinedDeep(attempt.answers.part3 ?? {}),
    part4: stripUndefinedDeep(attempt.answers.part4 ?? {}),
  };

  const cleanResult = {
    totalScore: attempt.result.totalScore,
    maxScore: attempt.result.maxScore,
    scale10Score: attempt.result.scale10Score,
    scoringMode: attempt.result.scoringMode,
    partScores: stripUndefinedDeep(attempt.result.partScores),
    details: stripUndefinedDeep(attempt.result.details),
  };

  const attemptPath = `attempts/${attemptId}`;
  try {
    await withWriteTimeout(
      setDoc(doc(db, 'attempts', attemptId), {
        id: attemptId,
        userId: user.uid,
        examId: safeExamId,
        examTitle: safeTitle,
        examCode: safeCode,
        elapsedSeconds: safeElapsed,
        scoringMode: attempt.scoringMode,
        answers: cleanAnswers,
        result: cleanResult,
        status: 'submitted',
        createdAt: serverTimestamp(),
      }),
      attemptPath
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, attemptPath);
  }

  if (publishToLeaderboard) {
    const lbId = sanitizeDocId(`lb-${attemptId}`, 'lb');
    const lbPath = `leaderboard/${lbId}`;
    const userName = clampString(
      displayNameOverride || user.displayName || user.email?.split('@')[0],
      MAX_NAME_LEN,
      'Thí sinh V-SAT'
    );
    const lbPayload: Record<string, unknown> = {
      id: lbId,
      examId: safeExamId,
      examTitle: safeTitle,
      examCode: safeCode,
      userId: user.uid,
      userName,
      totalScore: Math.min(attempt.result.maxScore, Math.max(0, attempt.result.totalScore)),
      maxScore: Math.min(300, Math.max(1, attempt.result.maxScore)),
      scale10Score: Math.min(10, Math.max(0, attempt.result.scale10Score)),
      part1Earned: Math.min(120, Math.max(0, attempt.result.partScores.part1.earned)),
      part2Earned: Math.min(120, Math.max(0, attempt.result.partScores.part2.earned)),
      part3Earned: Math.min(120, Math.max(0, attempt.result.partScores.part3.earned)),
      part4Earned: Math.min(120, Math.max(0, attempt.result.partScores.part4.earned)),
      elapsedSeconds: safeElapsed,
      scoringMode: attempt.scoringMode,
      visibility: 'public',
      createdAt: serverTimestamp(),
    };
    if (user.photoURL) {
      lbPayload.userPhoto = clampString(user.photoURL, MAX_PHOTO_LEN);
    }

    try {
      await withWriteTimeout(setDoc(doc(db, 'leaderboard', lbId), lbPayload), lbPath);
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, lbPath);
    }
  }

  return {
    ...attempt,
    id: attemptId,
    userId: user.uid,
    isCloud: true,
  };
}

export async function deleteAttemptFromCloud(attemptId: string): Promise<void> {
  const safeId = sanitizeDocId(attemptId, 'att');
  const path = `attempts/${safeId}`;
  try {
    await withWriteTimeout(deleteDoc(doc(db, 'attempts', safeId)), path);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function deleteLeaderboardEntryFromCloud(entryId: string): Promise<void> {
  const safeId = sanitizeDocId(entryId, 'lb');
  const path = `leaderboard/${safeId}`;
  try {
    await withWriteTimeout(deleteDoc(doc(db, 'leaderboard', safeId)), path);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export function subscribeLeaderboard(
  onData: (entries: LeaderboardEntry[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = 'leaderboard';
  const q = query(
    collection(db, path),
    where('visibility', '==', 'public'),
    limit(100)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const list: LeaderboardEntry[] = snapshot.docs.map((d) => {
        const raw = d.data() as Record<string, unknown>;
        return {
          id: typeof raw.id === 'string' ? raw.id : d.id,
          examId: typeof raw.examId === 'string' ? raw.examId : '',
          examTitle: typeof raw.examTitle === 'string' ? raw.examTitle : 'Đề thi V-SAT',
          examCode: typeof raw.examCode === 'string' ? raw.examCode : 'VSAT',
          userId: typeof raw.userId === 'string' ? raw.userId : '',
          userName: typeof raw.userName === 'string' ? raw.userName : 'Thí sinh',
          userPhoto: typeof raw.userPhoto === 'string' ? raw.userPhoto : undefined,
          totalScore: typeof raw.totalScore === 'number' ? raw.totalScore : 0,
          maxScore: typeof raw.maxScore === 'number' ? raw.maxScore : 150,
          scale10Score: typeof raw.scale10Score === 'number' ? raw.scale10Score : 0,
          part1Earned: typeof raw.part1Earned === 'number' ? raw.part1Earned : 0,
          part2Earned: typeof raw.part2Earned === 'number' ? raw.part2Earned : 0,
          part3Earned: typeof raw.part3Earned === 'number' ? raw.part3Earned : 0,
          part4Earned: typeof raw.part4Earned === 'number' ? raw.part4Earned : 0,
          elapsedSeconds: typeof raw.elapsedSeconds === 'number' ? raw.elapsedSeconds : 0,
          scoringMode: raw.scoringMode === 'gdpt_percent' ? 'gdpt_percent' : 'vsat_1236',
          visibility: 'public',
          createdAt: timestampToIso(raw.createdAt),
        };
      });
      list.sort((a, b) => {
        if (b.totalScore !== a.totalScore) return b.totalScore - a.totalScore;
        return a.elapsedSeconds - b.elapsedSeconds;
      });
      onData(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        if (onError && wrapped instanceof Error) {
          onError(wrapped);
        }
      }
    }
  );
}

// ============================================================================
// EXCLUSIVE TEACHER DEVICE LOCK (/teacherDevices/{teacherUid})
// ============================================================================

export interface TeacherDeviceLock {
  uid: string;
  deviceKeyHash: string;
  deviceLabel: string;
  locked: boolean;
  lockVersion: number;
  createdAt: string;
  updatedAt: string;
}

export const CURRENT_TEACHER_LOCK_VERSION = 2;
const SHA256_HEX_PATTERN = /^[a-f0-9]{64}$/;

function docToTeacherDeviceLock(
  raw: Record<string, unknown>,
  docId: string
): TeacherDeviceLock {
  return {
    uid: typeof raw.uid === 'string' ? raw.uid : docId,
    deviceKeyHash: typeof raw.deviceKeyHash === 'string' ? raw.deviceKeyHash : '',
    deviceLabel:
      typeof raw.deviceLabel === 'string' && raw.deviceLabel.trim()
        ? raw.deviceLabel
        : 'Thiết bị đã đăng ký',
    locked: raw.locked === true,
    lockVersion: typeof raw.lockVersion === 'number' ? raw.lockVersion : 1,
    createdAt: timestampToIso(raw.createdAt),
    updatedAt: timestampToIso(raw.updatedAt),
  };
}

export async function verifyOrBindTeacherDevice(
  teacherUser: User,
  localDeviceKeyHash: string,
  localDeviceLabel: string
): Promise<{
  allowed: boolean;
  lock: TeacherDeviceLock | null;
  newlyBound?: boolean;
  quotaDeferred?: boolean;
  reason?: string;
}> {
  const safeUid = sanitizeDocId(teacherUser.uid, 'teacher');
  const cleanHash = localDeviceKeyHash.trim().toLowerCase();
  if (!SHA256_HEX_PATTERN.test(cleanHash)) {
    return {
      allowed: false,
      lock: null,
      reason: 'Không thể xác thực mã nhận dạng thiết bị trên trình duyệt này.',
    };
  }

  const cleanLabel = clampString(localDeviceLabel, 120, 'Thiết bị giáo viên');
  const path = `teacherDevices/${safeUid}`;
  const ref = doc(db, 'teacherDevices', safeUid);
  const nowIso = new Date().toISOString();

  const localFallbackLock: TeacherDeviceLock = {
    uid: safeUid,
    deviceKeyHash: cleanHash,
    deviceLabel: cleanLabel,
    locked: true,
    lockVersion: CURRENT_TEACHER_LOCK_VERSION,
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  let snap;
  try {
    snap = await getDoc(ref);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }

  if (!snap.exists()) {
    try {
      await withWriteTimeout(
        setDoc(ref, {
          uid: safeUid,
          deviceKeyHash: cleanHash,
          deviceLabel: cleanLabel,
          locked: true,
          lockVersion: CURRENT_TEACHER_LOCK_VERSION,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        }),
        path
      );
      return {
        allowed: true,
        newlyBound: true,
        lock: localFallbackLock,
      };
    } catch (writeErr) {
      handleFirestoreError(writeErr, OperationType.CREATE, path);
    }
  }

  const existing = docToTeacherDeviceLock(
    snap.data() as Record<string, unknown>,
    snap.id
  );

  // Strict single-device enforcement for active v2 locks
  if (existing.locked && existing.lockVersion === CURRENT_TEACHER_LOCK_VERSION) {
    if (existing.deviceKeyHash === cleanHash) {
      return { allowed: true, lock: existing };
    }
    return {
      allowed: false,
      lock: existing,
      reason: `Tài khoản giáo viên đã bị khóa độc quyền trên thiết bị khác (${existing.deviceLabel}). Thiết bị hoặc trình duyệt này không được phép đăng nhập.`,
    };
  }

  // Either unlocked for device transfer OR migrating from legacy v1 record -> bind & lock to THIS device now
  try {
    await withWriteTimeout(
      updateDoc(ref, {
        deviceKeyHash: cleanHash,
        deviceLabel: cleanLabel,
        locked: true,
        lockVersion: CURRENT_TEACHER_LOCK_VERSION,
        updatedAt: serverTimestamp(),
      }),
      path
    );
    return {
      allowed: true,
      newlyBound: true,
      lock: {
        ...existing,
        deviceKeyHash: cleanHash,
        deviceLabel: cleanLabel,
        locked: true,
        lockVersion: CURRENT_TEACHER_LOCK_VERSION,
        updatedAt: nowIso,
      },
    };
  } catch (writeErr) {
    handleFirestoreError(writeErr, OperationType.UPDATE, path);
  }
}

export async function unlockTeacherDeviceForTransfer(
  teacherUser: User,
  currentDeviceKeyHash: string,
  currentDeviceLabel: string
): Promise<void> {
  const safeUid = sanitizeDocId(teacherUser.uid, 'teacher');
  const cleanHash = currentDeviceKeyHash.trim().toLowerCase();
  const cleanLabel = clampString(currentDeviceLabel, 120, 'Thiết bị giáo viên');
  const path = `teacherDevices/${safeUid}`;
  try {
    await withWriteTimeout(
      updateDoc(doc(db, 'teacherDevices', safeUid), {
        deviceKeyHash: cleanHash,
        deviceLabel: cleanLabel,
        locked: false,
        lockVersion: CURRENT_TEACHER_LOCK_VERSION,
        updatedAt: serverTimestamp(),
      }),
      path
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export function subscribeTeacherDeviceLock(
  teacherUid: string,
  onData: (lock: TeacherDeviceLock | null) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const safeUid = sanitizeDocId(teacherUid, 'teacher');
  const path = `teacherDevices/${safeUid}`;
  return onSnapshot(
    doc(db, 'teacherDevices', safeUid),
    (snap) => {
      if (!snap.exists()) {
        onData(null);
        return;
      }
      onData(docToTeacherDeviceLock(snap.data() as Record<string, unknown>, snap.id));
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.GET, path);
      } catch (wrapped) {
        if (onError && wrapped instanceof Error) {
          onError(wrapped);
        }
      }
    }
  );
}

