import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import {
  EmailAuthProvider,
  onAuthStateChanged,
  reauthenticateWithCredential,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updatePassword,
  User,
} from 'firebase/auth';
import {
  ADMIN_EMAIL,
  auth,
  googleProvider,
  isStudentEmail,
  usernameToStudentEmail,
} from '../firebase';
import { ExamSubject, StudentAccount } from '../types/exam';
import {
  CURRENT_TEACHER_LOCK_VERSION,
  ensureUserProfile,
  fetchStudentAccount,
  isValidStudentUsername,
  subscribeStudentAccount,
  subscribeTeacherDeviceLock,
  TeacherDeviceLock,
  unlockTeacherDeviceForTransfer,
  verifyOrBindTeacherDevice,
} from '../services/firestoreService';
import { normalizeAllowedSubjects, SUBJECT_ORDER } from '../utils/subjects';
import {
  buildTeacherDeviceBackupPayload,
  getCurrentDeviceLabel,
  getExistingLocalDeviceKey,
  getOrCreateLocalDeviceKey,
  parseTeacherDeviceBackupPayload,
  saveImportedLocalDeviceKey,
  sha256Hex,
} from '../utils/teacherDevice';

interface AuthContextValue {
  user: User | null;
  studentProfile: StudentAccount | null;
  teacherDeviceLock: TeacherDeviceLock | null;
  allowedSubjects: ExamSubject[];
  isAuthReady: boolean;
  isAdmin: boolean;
  isStudent: boolean;
  isSigningIn: boolean;
  authError: string | null;
  displayLabel: string;
  signInWithGoogle: () => Promise<boolean>;
  signInStudent: (username: string, password: string) => Promise<void>;
  changeStudentPassword: (currentPassword: string, newPassword: string) => Promise<void>;
  exportTeacherDeviceKeyBackup: () => Promise<void>;
  importTeacherDeviceKeyBackup: (rawJson: string) => Promise<void>;
  forceVerifyTeacherDeviceLock: () => Promise<TeacherDeviceLock>;
  unlockTeacherDeviceForNewDevice: () => Promise<void>;
  signOutUser: () => Promise<void>;
  clearAuthError: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function isTeacherAdminUser(firebaseUser: User | null): boolean {
  return Boolean(
    firebaseUser &&
      firebaseUser.emailVerified &&
      firebaseUser.email?.toLowerCase() === ADMIN_EMAIL.toLowerCase()
  );
}

function formatTeacherAuthError(err: unknown): string {
  const code = String((err as { code?: unknown })?.code ?? '');
  const rawMsg = err instanceof Error ? err.message : String(err ?? '');
  let inner = rawMsg;
  try {
    const parsed = JSON.parse(rawMsg) as { error?: string };
    if (parsed?.error) inner = parsed.error;
  } catch {
    // Plain error
  }
  const lower = `${code} ${inner}`.toLowerCase();

  if (code === 'auth/popup-blocked') {
    return 'Trình duyệt đã chặn cửa sổ đăng nhập Google. Vui lòng cho phép popup hoặc mở ứng dụng ở tab trình duyệt riêng rồi thử lại.';
  }
  if (code === 'auth/unauthorized-domain') {
    return 'Tên miền hiện tại chưa được cấp phép đăng nhập Google trong Firebase Authentication.';
  }
  if (code === 'auth/network-request-failed' || lower.includes('offline') || lower.includes('network')) {
    return 'Lỗi kết nối mạng khi đăng nhập Google. Vui lòng kiểm tra mạng và thử lại.';
  }
  if (lower.includes('permission-denied') || lower.includes('missing or insufficient permissions')) {
    return 'Chưa đủ quyền xác minh khóa thiết bị trên máy chủ. Vui lòng tải lại trang và đăng nhập lại bằng tài khoản Google giáo viên.';
  }
  if (lower.includes('quota') || lower.includes('resource-exhausted')) {
    return 'Cơ sở dữ liệu đang chạm hạn mức miễn phí trong ngày nên không thể xác minh thiết bị lúc này.';
  }
  const detail = code || (inner.length > 120 ? `${inner.slice(0, 120)}...` : inner);
  return detail
    ? `Không thể đăng nhập giáo viên (${detail}). Vui lòng thử lại hoặc mở ứng dụng ở tab riêng.`
    : 'Không thể đăng nhập giáo viên lúc này. Vui lòng thử lại.';
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [studentProfile, setStudentProfile] = useState<StudentAccount | null>(null);
  const [teacherDeviceLock, setTeacherDeviceLock] = useState<TeacherDeviceLock | null>(null);
  const [isAuthReady, setIsAuthReady] = useState(false);
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const authSeqRef = useRef(0);
  const verifiedTeacherRef = useRef<{
    uid: string;
    localHash: string;
    lock: TeacherDeviceLock;
    verifiedAt: number;
  } | null>(null);
  const pendingTeacherVerifyRef = useRef<{
    uid: string;
    promise: Promise<{
      allowed: boolean;
      lock: TeacherDeviceLock | null;
      localHash: string;
      reason?: string;
    }>;
  } | null>(null);

  const runTeacherDeviceVerification = async (
    firebaseUser: User
  ): Promise<{
    allowed: boolean;
    lock: TeacherDeviceLock | null;
    localHash: string;
    reason?: string;
  }> => {
    const cached = verifiedTeacherRef.current;
    if (
      cached &&
      cached.uid === firebaseUser.uid &&
      Date.now() - cached.verifiedAt < 15_000
    ) {
      return {
        allowed: true,
        lock: cached.lock,
        localHash: cached.localHash,
      };
    }

    if (pendingTeacherVerifyRef.current?.uid === firebaseUser.uid) {
      return pendingTeacherVerifyRef.current.promise;
    }

    const promise = (async () => {
      const localKey = await getOrCreateLocalDeviceKey();
      const localHash = await sha256Hex(localKey);
      const localLabel = getCurrentDeviceLabel();
      const verification = await verifyOrBindTeacherDevice(
        firebaseUser,
        localHash,
        localLabel
      );
      if (verification.allowed && verification.lock) {
        verifiedTeacherRef.current = {
          uid: firebaseUser.uid,
          localHash,
          lock: verification.lock,
          verifiedAt: Date.now(),
        };
      } else {
        verifiedTeacherRef.current = null;
      }
      return {
        allowed: verification.allowed,
        lock: verification.lock,
        localHash,
        reason: verification.reason,
      };
    })();

    pendingTeacherVerifyRef.current = { uid: firebaseUser.uid, promise };
    try {
      return await promise;
    } finally {
      if (pendingTeacherVerifyRef.current?.promise === promise) {
        pendingTeacherVerifyRef.current = null;
      }
    }
  };

  useEffect(() => {
    let unsubStudentDoc: (() => void) | null = null;
    let unsubTeacherDevice: (() => void) | null = null;
    let syncedProfileUid: string | null = null;

    const cleanupSubs = () => {
      if (unsubStudentDoc) {
        unsubStudentDoc();
        unsubStudentDoc = null;
      }
      if (unsubTeacherDevice) {
        unsubTeacherDevice();
        unsubTeacherDevice = null;
      }
      syncedProfileUid = null;
    };

    const unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
      const seq = ++authSeqRef.current;
      cleanupSubs();

      if (!firebaseUser) {
        verifiedTeacherRef.current = null;
        setUser(null);
        setStudentProfile(null);
        setTeacherDeviceLock(null);
        setIsAuthReady(true);
        return;
      }

      if (isStudentEmail(firebaseUser.email)) {
        setTeacherDeviceLock(null);
        unsubStudentDoc = subscribeStudentAccount(
          firebaseUser.uid,
          firebaseUser.email,
          (stu) => {
            if (seq !== authSeqRef.current) return;
            if (!stu || !stu.active) {
              cleanupSubs();
              void signOut(auth).catch(() => {});
              setUser(null);
              setStudentProfile(null);
              setAuthError(
                'Tài khoản học sinh này đang bị khóa hoặc đã bị xóa bởi giáo viên.'
              );
              setIsAuthReady(true);
              return;
            }
            setUser(firebaseUser);
            setStudentProfile(stu);
            setIsAuthReady(true);

            if (syncedProfileUid !== firebaseUser.uid) {
              syncedProfileUid = firebaseUser.uid;
              void ensureUserProfile(
                firebaseUser,
                stu.className ? `${stu.fullName} (${stu.className})` : stu.fullName
              ).catch((err) => console.error('Failed to sync student profile:', err));
            }
          },
          () => {
            if (seq !== authSeqRef.current) return;
            cleanupSubs();
            void signOut(auth).catch(() => {});
            setUser(null);
            setStudentProfile(null);
            setIsAuthReady(true);
          }
        );
        return;
      }

      // Only the verified Teacher/Admin Google account is permitted outside student accounts
      if (!isTeacherAdminUser(firebaseUser)) {
        void signOut(auth).catch(() => {});
        setUser(null);
        setStudentProfile(null);
        setTeacherDeviceLock(null);
        setAuthError(
          'Tài khoản Google này không phải tài khoản giáo viên được cấp phép. Học sinh vui lòng đăng nhập bằng tên đăng nhập và mật khẩu do giáo viên cấp.'
        );
        setIsAuthReady(true);
        return;
      }

      // Exclusive Teacher Device Lock verification (fail-closed, deduplicated)
      void (async () => {
        try {
          const verification = await runTeacherDeviceVerification(firebaseUser);
          if (seq !== authSeqRef.current) return;

          if (!verification.allowed || !verification.lock) {
            verifiedTeacherRef.current = null;
            await signOut(auth).catch(() => {});
            setUser(null);
            setStudentProfile(null);
            setTeacherDeviceLock(null);
            setAuthError(
              verification.reason ||
                'Tài khoản giáo viên đã bị khóa trên một thiết bị khác. Thiết bị này không được phép đăng nhập.'
            );
            setIsAuthReady(true);
            return;
          }

          setUser(firebaseUser);
          setStudentProfile(null);
          setTeacherDeviceLock(verification.lock);
          setIsAuthReady(true);

          void ensureUserProfile(firebaseUser).catch((err) => {
            console.error('Failed to sync teacher profile:', err);
          });

          // Live monitor: if device lock changes to another device while active, revoke immediately
          const boundHash = verification.localHash;
          unsubTeacherDevice = subscribeTeacherDeviceLock(
            firebaseUser.uid,
            (liveLock) => {
              if (seq !== authSeqRef.current) return;
              if (
                liveLock &&
                liveLock.locked &&
                liveLock.lockVersion === CURRENT_TEACHER_LOCK_VERSION &&
                liveLock.deviceKeyHash !== boundHash
              ) {
                cleanupSubs();
                verifiedTeacherRef.current = null;
                void signOut(auth).catch(() => {});
                setUser(null);
                setStudentProfile(null);
                setTeacherDeviceLock(null);
                setAuthError(
                  `Tài khoản giáo viên đã được khóa độc quyền trên thiết bị khác (${liveLock.deviceLabel}). Phiên trên thiết bị này đã bị ngắt.`
                );
                return;
              }
              setTeacherDeviceLock(liveLock);
            },
            () => {
              // Ignore transient listener disconnects once verified
            }
          );
        } catch (err) {
          if (seq !== authSeqRef.current) return;
          verifiedTeacherRef.current = null;
          await signOut(auth).catch(() => {});
          setUser(null);
          setStudentProfile(null);
          setTeacherDeviceLock(null);
          setAuthError(formatTeacherAuthError(err));
          setIsAuthReady(true);
        }
      })();
    });

    return () => {
      cleanupSubs();
      unsubscribe();
    };
  }, []);

  const signInWithGoogle = async (): Promise<boolean> => {
    setAuthError(null);
    setIsSigningIn(true);
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      const signedInUser = cred.user;
      if (!signedInUser) return false;

      if (!isTeacherAdminUser(signedInUser)) {
        await signOut(auth).catch(() => {});
        setAuthError(
          `Tài khoản Google (${signedInUser.email || 'không xác định'}) không phải tài khoản giáo viên được cấp phép (${ADMIN_EMAIL}). Học sinh vui lòng đăng nhập ở thẻ "Học sinh".`
        );
        return false;
      }

      const verification = await runTeacherDeviceVerification(signedInUser);

      if (!verification.allowed || !verification.lock) {
        verifiedTeacherRef.current = null;
        await signOut(auth).catch(() => {});
        setAuthError(
          verification.reason ||
            'Tài khoản giáo viên chỉ được phép đăng nhập trên thiết bị đã đăng ký. Thiết bị này không được phép truy cập.'
        );
        return false;
      }

      setTeacherDeviceLock(verification.lock);
      await ensureUserProfile(signedInUser).catch(() => {});
      return true;
    } catch (err) {
      const code = (err as { code?: string })?.code ?? '';
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        setAuthError(null);
      } else {
        await signOut(auth).catch(() => {});
        setAuthError(formatTeacherAuthError(err));
      }
      return false;
    } finally {
      setIsSigningIn(false);
    }
  };

  const signInStudent = async (username: string, password: string): Promise<void> => {
    setAuthError(null);
    if (!isValidStudentUsername(username)) {
      throw new Error('Tên đăng nhập không hợp lệ (chỉ gồm chữ không dấu, số, ".", "_", "-").');
    }
    if (password.trim().length < 6) {
      throw new Error('Mật khẩu phải có ít nhất 6 ký tự.');
    }

    setIsSigningIn(true);
    try {
      const email = usernameToStudentEmail(username);
      const cred = await signInWithEmailAndPassword(auth, email, password.trim());
      const stu = await fetchStudentAccount(cred.user.uid, cred.user.email);
      if (!stu || !stu.active) {
        await signOut(auth);
        throw new Error(
          'Tài khoản học sinh này đang bị khóa hoặc chưa được giáo viên cấp phép.'
        );
      }
      setStudentProfile(stu);
      await ensureUserProfile(
        cred.user,
        stu.className ? `${stu.fullName} (${stu.className})` : stu.fullName
      );
    } catch (err) {
      const code = (err as { code?: string })?.code ?? '';
      if (
        code === 'auth/invalid-credential' ||
        code === 'auth/wrong-password' ||
        code === 'auth/user-not-found'
      ) {
        throw new Error('Sai tên đăng nhập hoặc mật khẩu. Vui lòng kiểm tra lại với giáo viên.');
      }
      if (code === 'auth/operation-not-allowed') {
        throw new Error(
          'Hệ thống đăng nhập học sinh (Email/Password) chưa được giáo viên kích hoạt trong Firebase Console.'
        );
      }
      if (code === 'auth/too-many-requests') {
        throw new Error('Bạn đã thử đăng nhập sai quá nhiều lần. Vui lòng chờ vài phút rồi thử lại.');
      }
      if (err instanceof Error) {
        throw err;
      }
      throw new Error('Không thể đăng nhập lúc này. Vui lòng thử lại.');
    } finally {
      setIsSigningIn(false);
    }
  };

  const changeStudentPassword = async (
    currentPassword: string,
    newPassword: string
  ): Promise<void> => {
    if (!user || !user.email || !studentProfile) {
      throw new Error('Chỉ tài khoản học sinh đang đăng nhập mới có thể đổi mật khẩu.');
    }
    if (newPassword.trim().length < 6) {
      throw new Error('Mật khẩu mới phải có ít nhất 6 ký tự.');
    }
    try {
      const credential = EmailAuthProvider.credential(user.email, currentPassword.trim());
      await reauthenticateWithCredential(user, credential);
      await updatePassword(user, newPassword.trim());
    } catch (err) {
      const code = (err as { code?: string })?.code ?? '';
      if (code === 'auth/invalid-credential' || code === 'auth/wrong-password') {
        throw new Error('Mật khẩu hiện tại không chính xác.');
      }
      if (code === 'auth/weak-password') {
        throw new Error('Mật khẩu mới quá yếu. Vui lòng chọn mật khẩu dài ít nhất 6 ký tự.');
      }
      throw new Error('Không thể đổi mật khẩu lúc này. Vui lòng thử lại.');
    }
  };

  const exportTeacherDeviceKeyBackup = async (): Promise<void> => {
    if (!user || !isTeacherAdminUser(user)) {
      throw new Error('Chỉ tài khoản giáo viên trên thiết bị đã xác thực mới có thể tải tệp khóa.');
    }
    const localKey = await getExistingLocalDeviceKey();
    if (!localKey) {
      throw new Error('Không tìm thấy mã khóa trên thiết bị này.');
    }
    const label = teacherDeviceLock?.deviceLabel || getCurrentDeviceLabel();
    const content = buildTeacherDeviceBackupPayload(localKey, label);
    const blob = new Blob([content], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `khoa-thiet-bi-giao-vien-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const importTeacherDeviceKeyBackup = async (rawJson: string): Promise<void> => {
    const { deviceKey } = parseTeacherDeviceBackupPayload(rawJson);
    await saveImportedLocalDeviceKey(deviceKey);
  };

  const forceVerifyTeacherDeviceLock = async (): Promise<TeacherDeviceLock> => {
    if (!user || !isTeacherAdminUser(user)) {
      throw new Error('Chỉ tài khoản giáo viên đang đăng nhập mới có thể xác nhận khóa thiết bị.');
    }
    verifiedTeacherRef.current = null;
    const verification = await runTeacherDeviceVerification(user);
    if (!verification.allowed || !verification.lock) {
      await signOut(auth).catch(() => {});
      setUser(null);
      setTeacherDeviceLock(null);
      throw new Error(
        verification.reason || 'Thiết bị này không khớp với thiết bị đang giữ khóa giáo viên.'
      );
    }
    setTeacherDeviceLock(verification.lock);
    return verification.lock;
  };

  const unlockTeacherDeviceForNewDevice = async (): Promise<void> => {
    if (!user || !isTeacherAdminUser(user)) {
      throw new Error('Chỉ tài khoản giáo viên trên thiết bị đang đăng nhập mới có thể mở khóa.');
    }
    const localKey = await getExistingLocalDeviceKey();
    if (!localKey) {
      throw new Error('Không tìm thấy khóa thiết bị hợp lệ trên trình duyệt này.');
    }
    const localHash = await sha256Hex(localKey);
    if (teacherDeviceLock?.locked && teacherDeviceLock.deviceKeyHash !== localHash) {
      throw new Error('Thiết bị hiện tại không khớp với thiết bị đang giữ khóa.');
    }
    const label = teacherDeviceLock?.deviceLabel || getCurrentDeviceLabel();
    await unlockTeacherDeviceForTransfer(user, localHash, label);
    verifiedTeacherRef.current = null;
    await signOut(auth);
    setStudentProfile(null);
    setTeacherDeviceLock(null);
  };

  const signOutUser = async () => {
    setAuthError(null);
    try {
      verifiedTeacherRef.current = null;
      await signOut(auth);
      setStudentProfile(null);
      setTeacherDeviceLock(null);
    } catch {
      setAuthError('Không thể đăng xuất lúc này. Vui lòng thử lại.');
    }
  };

  const isAdmin = isTeacherAdminUser(user);
  const isStudent = Boolean(user && studentProfile);

  const allowedSubjects: ExamSubject[] = isStudent
    ? normalizeAllowedSubjects(studentProfile?.allowedSubjects, true)
    : [...SUBJECT_ORDER];

  const displayLabel = studentProfile
    ? studentProfile.className
      ? `${studentProfile.fullName} (${studentProfile.className})`
      : studentProfile.fullName
    : user?.displayName?.trim() || user?.email?.split('@')[0] || 'Tài khoản';

  return (
    <AuthContext.Provider
      value={{
        user,
        studentProfile,
        teacherDeviceLock,
        allowedSubjects,
        isAuthReady,
        isAdmin,
        isStudent,
        isSigningIn,
        authError,
        displayLabel,
        signInWithGoogle,
        signInStudent,
        changeStudentPassword,
        exportTeacherDeviceKeyBackup,
        importTeacherDeviceKeyBackup,
        forceVerifyTeacherDeviceLock,
        unlockTeacherDeviceForNewDevice,
        signOutUser,
        clearAuthError: () => setAuthError(null),
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
