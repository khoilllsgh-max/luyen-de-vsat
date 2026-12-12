import { useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, CheckCircle2, Play, Share2, X } from 'lucide-react';
import {
  ExamAnswers,
  ExamAttempt,
  ExamSubject,
  ExamVisibility,
  LeaderboardEntry,
  Part1ScoringMode,
  StudentAccount,
  VsatExam,
} from './types/exam';
import { formatScore, gradeExam } from './utils/scoring';
import { formatExamDateTime, getExamScheduleState } from './utils/examSchedule';
import {
  formatAllowedSubjects,
  getExamSubject,
  normalizeSubject,
  SUBJECT_META,
} from './utils/subjects';
import {
  getDeletedExamIds,
  getDeletedStudentUsernames,
  loadAttempts,
  loadCachedStudents,
  loadCustomExams,
  markExamIdDeleted,
  saveAttempts,
  saveCachedStudents,
  saveCustomExams,
  unmarkExamIdDeleted,
} from './utils/storage';
import { optimizeExamImagesForStorage } from './utils/imageCompression';
import { useAuth } from './contexts/AuthContext';
import {
  deleteAttemptFromCloud,
  deleteExamFromCloud,
  deleteLeaderboardEntryFromCloud,
  fetchExamById,
  isCloudWriteQuotaPaused,
  isQuotaExceededError,
  restoreStudentAccountByUsername,
  saveAttemptAndLeaderboard,
  saveExamToCloud,
  subscribeAllSubmittedAttempts,
  subscribeLeaderboard,
  subscribePublicExams,
  subscribeStudents,
  subscribeUserAttempts,
  subscribeUserExams,
} from './services/firestoreService';
import { AppView, TopBar } from './components/TopBar';
import { ExamLibrary } from './components/ExamLibrary';
import { ExamWorkspace } from './components/ExamWorkspace';
import { ExamResultView } from './components/ExamResultView';
import { ExamImporter } from './components/ExamImporter';
import { ExamEditor } from './components/ExamEditor';
import { HistoryView } from './components/HistoryView';
import { LeaderboardView } from './components/LeaderboardView';
import { StudentManagerView } from './components/StudentManagerView';
import { AuthModal, ChangePasswordModal, TeacherDeviceModal } from './components/AuthModal';

function createBlankExam(subject: ExamSubject): VsatExam {
  const meta = SUBJECT_META[subject];
  return {
    id: `vsat-draft-${subject}-${Date.now()}`,
    subject,
    title: `Đề thi V-SAT ${meta.label} mới`,
    code: `${meta.codePrefix}-01`,
    source: 'Biên soạn mới',
    durationMinutes: meta.defaultDuration,
    createdAt: new Date().toISOString(),
    isCustom: true,
    isCloud: false,
    visibility: 'public',
    part1: [],
    part2: [],
    part3: [],
    part4: [],
  };
}

function formatCloudSaveError(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err ?? '');
  let inner = raw;
  let pathHint = '';
  try {
    const parsed = JSON.parse(raw) as { error?: string; operationType?: string; path?: string };
    if (parsed && typeof parsed.error === 'string' && parsed.error.trim()) {
      inner = parsed.error;
    }
    if (parsed?.operationType && parsed?.path) {
      pathHint = ` [${parsed.operationType} ${parsed.path}]`;
    }
  } catch {
    // Plain error message
  }

  const lower = inner.toLowerCase();
  if (
    lower.includes('quota exceeded') ||
    lower.includes('quota limit') ||
    lower.includes('resource-exhausted') ||
    lower.includes('write timeout')
  ) {
    return 'Cơ sở dữ liệu đám mây đã hết hạn mức ghi miễn phí trong ngày (sẽ tự động đặt lại vào ngày mai)';
  }
  if (
    lower.includes('exceeds maximum size') ||
    lower.includes('longer than') ||
    lower.includes('880kb') ||
    lower.includes('900kb')
  ) {
    return `Dung lượng bộ đề vượt quá giới hạn máy chủ${pathHint}`;
  }
  if (lower.includes('missing or insufficient permissions') || lower.includes('permission-denied')) {
    return `Tài khoản chưa đủ quyền ghi lên máy chủ${pathHint} — vui lòng đăng xuất và đăng nhập lại bằng tài khoản Google giáo viên`;
  }
  if (lower.includes('offline') || lower.includes('unavailable') || lower.includes('network')) {
    return 'Không có kết nối mạng tới máy chủ';
  }
  const shortInner = inner.length > 160 ? `${inner.slice(0, 160)}...` : inner || 'Lỗi kết nối máy chủ';
  return `${shortInner}${pathHint}`;
}

export default function App() {
  const {
    user,
    studentProfile,
    allowedSubjects,
    isAuthReady,
    isAdmin,
    isStudent,
    displayLabel,
    authError,
    clearAuthError,
  } = useAuth();

  const examAccountLabel = studentProfile?.username || displayLabel;

  // Local fallback state (used for guest mode & backup cache)
  const [localExams, setLocalExams] = useState<VsatExam[]>(() => {
    const deletedSet = new Set(getDeletedExamIds());
    return loadCustomExams().filter((ex) => !deletedSet.has(ex.id));
  });
  const [localAttempts, setLocalAttempts] = useState<ExamAttempt[]>(() => loadAttempts());

  // Real-time cloud state (Firestore)
  const [publicExams, setPublicExams] = useState<VsatExam[]>([]);
  const [myCloudExams, setMyCloudExams] = useState<VsatExam[]>([]);
  const [cloudAttempts, setCloudAttempts] = useState<ExamAttempt[]>([]);
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [isLeaderboardLoading, setIsLeaderboardLoading] = useState(true);

  // Admin-only real-time state
  const [students, setStudents] = useState<StudentAccount[]>([]);
  const [adminAllAttempts, setAdminAllAttempts] = useState<ExamAttempt[]>([]);

  const [selectedSubject, setSelectedSubject] = useState<ExamSubject>('toan');
  const [enteredSubject, setEnteredSubject] = useState<ExamSubject | null>(null);
  const [scoringMode, setScoringMode] = useState<Part1ScoringMode>('vsat_1236');
  const [view, setView] = useState<AppView>('library');
  const [activeExam, setActiveExam] = useState<VsatExam | null>(null);
  const [editorExam, setEditorExam] = useState<VsatExam>(() => createBlankExam('toan'));
  const [editorSessionKey, setEditorSessionKey] = useState(0);
  const [activeAttempt, setActiveAttempt] = useState<ExamAttempt | null>(null);
  const [showScoreModal, setShowScoreModal] = useState(false);
  const [resultInitialFilter, setResultInitialFilter] = useState<'all' | 'missed'>('all');

  // Modals & notifications
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalTab, setAuthModalTab] = useState<'student' | 'teacher'>('student');
  const [changePwOpen, setChangePwOpen] = useState(false);
  const [deviceModalOpen, setDeviceModalOpen] = useState(false);
  const [sharedExamBanner, setSharedExamBanner] = useState<VsatExam | null>(null);
  const [pendingExamToStart, setPendingExamToStart] = useState<VsatExam | null>(null);
  const [noticeError, setNoticeError] = useState<string | null>(null);
  const [noticeSuccess, setNoticeSuccess] = useState<string | null>(null);

  // Sync & auto-recovery tracking refs
  const autoRestoreStudentsRanRef = useRef(false);
  const deletedExamIdsRef = useRef<Set<string>>(new Set(getDeletedExamIds()));

  const openAuthModal = (defaultTab: 'student' | 'teacher' = 'student') => {
    setAuthModalTab(defaultTab);
    setAuthModalOpen(true);
  };

  // Subscribe to public community exams & public leaderboard (available to all visitors)
  useEffect(() => {
    const unsubPublic = subscribePublicExams(
      (list) => {
        const filtered = list.filter((ex) => !deletedExamIdsRef.current.has(ex.id));
        setPublicExams(filtered);
      },
      (err) => {
        if (err.message.includes('Quota exceeded')) {
          setNoticeError(
            'Hệ thống tạm vượt hạn mức truy cập miễn phí hôm nay. Vui lòng thử lại sau.'
          );
        }
      }
    );

    const unsubLb = subscribeLeaderboard(
      (entries) => {
        setLeaderboard(entries);
        setIsLeaderboardLoading(false);
      },
      () => {
        setIsLeaderboardLoading(false);
      }
    );

    return () => {
      unsubPublic();
      unsubLb();
    };
  }, []);

  // Subscribe to authenticated user's own cloud exams & attempts
  useEffect(() => {
    if (!isAuthReady || !user) {
      setMyCloudExams([]);
      setCloudAttempts([]);
      return;
    }

    const unsubMyExams = !isStudent
      ? subscribeUserExams(
          user.uid,
          (list) => {
            const filtered = list.filter((ex) => !deletedExamIdsRef.current.has(ex.id));
            setMyCloudExams(filtered);
            // Mirror live cloud exams to local backup cache (never re-add explicitly deleted exams)
            if (filtered.length > 0) {
              setLocalExams((prev) => {
                const byId = new Map<string, VsatExam>();
                for (const ex of filtered) byId.set(ex.id, ex);
                for (const ex of prev) {
                  if (!byId.has(ex.id) && !deletedExamIdsRef.current.has(ex.id)) {
                    byId.set(ex.id, ex);
                  }
                }
                const merged = Array.from(byId.values());
                saveCustomExams(merged);
                return merged;
              });
            }
          },
          () => {
            setNoticeError(
              'Tạm thời không thể đồng bộ kho đề cá nhân từ máy chủ. Các đề đã lưu cục bộ vẫn được giữ nguyên.'
            );
          }
        )
      : () => {};

    const unsubAttempts = subscribeUserAttempts(user.uid, (list) => {
      setCloudAttempts(list);
    });

    return () => {
      unsubMyExams();
      unsubAttempts();
    };
  }, [isAuthReady, user, isStudent]);

  // Admin-only subscriptions: managed students (with auto-restore of khoi12 & cached accounts) & all submitted attempts
  useEffect(() => {
    if (!isAuthReady || !isAdmin || !user) {
      setStudents([]);
      setAdminAllAttempts([]);
      autoRestoreStudentsRanRef.current = false;
      return;
    }

    const cachedBeforeSnapshot = loadCachedStudents();
    if (cachedBeforeSnapshot.length > 0) {
      setStudents(cachedBeforeSnapshot);
    }

    const unsubStudents = subscribeStudents(
      (list) => {
        setStudents(list);
        if (list.length > 0) {
          saveCachedStudents(list);
        }

        // On first snapshot, auto-restore 'khoi12' and any cached teacher-created students missing from Firestore
        if (!autoRestoreStudentsRanRef.current) {
          autoRestoreStudentsRanRef.current = true;
          const deletedSet = new Set(getDeletedStudentUsernames());
          const presentUsernames = new Set(list.map((s) => s.username.trim().toLowerCase()));

          const toRestore: Array<{
            username: string;
            fullName?: string;
            className?: string;
            note?: string;
            allowedSubjects?: ExamSubject[];
          }> = [];

          if (!presentUsernames.has('khoi12') && !deletedSet.has('khoi12')) {
            const cachedKhoi = cachedBeforeSnapshot.find(
              (s) => s.username.trim().toLowerCase() === 'khoi12'
            );
            toRestore.push({
              username: 'khoi12',
              fullName: cachedKhoi?.fullName || 'khoi12',
              className: cachedKhoi?.className || '',
              note: cachedKhoi?.note || 'Tài khoản học sinh đã khôi phục',
              allowedSubjects: cachedKhoi?.allowedSubjects,
            });
          }

          for (const cached of cachedBeforeSnapshot) {
            const norm = cached.username.trim().toLowerCase();
            if (
              norm &&
              norm !== 'khoi12' &&
              !presentUsernames.has(norm) &&
              !deletedSet.has(norm)
            ) {
              toRestore.push({
                username: norm,
                fullName: cached.fullName,
                className: cached.className,
                note: cached.note || 'Tài khoản học sinh đã khôi phục từ bản lưu',
                allowedSubjects: cached.allowedSubjects,
              });
            }
          }

          if (toRestore.length === 0 && list.length === 0) {
            saveCachedStudents([]);
          }

          if (toRestore.length > 0 && !isCloudWriteQuotaPaused()) {
            void (async () => {
              for (const item of toRestore) {
                if (isCloudWriteQuotaPaused()) break;
                try {
                  await restoreStudentAccountByUsername(user, item);
                } catch (err) {
                  if (isQuotaExceededError(err)) break;
                }
              }
            })();
          }
        } else if (list.length === 0) {
          saveCachedStudents([]);
        }
      },
      () => {
        setNoticeError(
          'Tạm thời không thể tải danh sách học sinh từ máy chủ. Đang hiển thị bản lưu gần nhất.'
        );
      }
    );

    const unsubAllAttempts = subscribeAllSubmittedAttempts(
      (list) => setAdminAllAttempts(list),
      () => {
        // Non-fatal; individual student views will still work once connection resumes
      }
    );

    return () => {
      unsubStudents();
      unsubAllAttempts();
    };
  }, [isAuthReady, isAdmin, user]);

  // Redirect away from protected views if auth or role changes (never allow guest exam taking)
  useEffect(() => {
    if (view === 'exam' && isAuthReady && !user) {
      setShowScoreModal(false);
      setActiveExam(null);
      setView('library');
      setNoticeError('Chỉ tài khoản đã đăng nhập mới được vào phòng thi. Vui lòng đăng nhập lại.');
      return;
    }
    if (view === 'students' && !isAdmin) {
      setView('library');
    } else if (isStudent && (view === 'import' || view === 'editor')) {
      setView('library');
    }
  }, [view, isAuthReady, user, isAdmin, isStudent]);

  // If user clicked an exam while signed out, enter it automatically right after signing in
  useEffect(() => {
    if (!isAuthReady || !user || !pendingExamToStart) return;
    const examToOpen = pendingExamToStart;
    setPendingExamToStart(null);
    const examSubject = getExamSubject(examToOpen);
    if (isStudent && !allowedSubjects.includes(examSubject)) {
      setSharedExamBanner(null);
      clearExamQueryParam();
      setNoticeError(
        `Tài khoản của bạn không có quyền dự thi ${SUBJECT_META[examSubject].fullLabel}. Các môn được phép: ${formatAllowedSubjects(
          allowedSubjects
        )}.`
      );
      return;
    }
    if (isStudent) {
      const schedule = getExamScheduleState(examToOpen);
      if (!schedule.canStudentEnter) {
        setSharedExamBanner(null);
        clearExamQueryParam();
        setNoticeError(schedule.reason || 'Đề thi này hiện chưa nằm trong khung giờ mở thi.');
        return;
      }
    }
    setNoticeError(null);
    setActiveExam(examToOpen);
    setSharedExamBanner(null);
    clearExamQueryParam();
    setShowScoreModal(false);
    setView('exam');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [isAuthReady, user, isStudent, allowedSubjects, pendingExamToStart]);

  // Keep selected/entered subject synced with a student's real-time allowedSubjects
  useEffect(() => {
    if (!isStudent || allowedSubjects.length === 0) return;
    if (!allowedSubjects.includes(selectedSubject)) {
      setSelectedSubject(allowedSubjects[0]);
    }
    if (enteredSubject && !allowedSubjects.includes(enteredSubject)) {
      setEnteredSubject(null);
    }
    if (view === 'exam' && activeExam && !allowedSubjects.includes(getExamSubject(activeExam))) {
      setView('library');
      setNoticeError(
        `Tài khoản của bạn hiện chỉ được giáo viên cấp quyền thi môn: ${formatAllowedSubjects(
          allowedSubjects
        )}.`
      );
    }
  }, [isStudent, allowedSubjects, selectedSubject, enteredSubject, view, activeExam]);

  const liveCloudExamIds = useMemo(() => {
    const ids = new Set<string>();
    for (const ex of myCloudExams) ids.add(ex.id);
    for (const ex of publicExams) ids.add(ex.id);
    return ids;
  }, [myCloudExams, publicExams]);

  // Merge live cloud exams + local custom exams (deduplicated by id, no built-in sample exams)
  const allExams = useMemo(() => {
    const map = new Map<string, VsatExam>();
    for (const ex of myCloudExams) {
      if (!deletedExamIdsRef.current.has(ex.id)) map.set(ex.id, ex);
    }
    for (const ex of publicExams) {
      if (!map.has(ex.id) && !deletedExamIdsRef.current.has(ex.id)) map.set(ex.id, ex);
    }
    for (const ex of localExams) {
      if (!map.has(ex.id) && !deletedExamIdsRef.current.has(ex.id)) {
        // If an exam only exists in localStorage (not live in Firestore), expose as local-only so it can always be edited or deleted cleanly
        map.set(ex.id, { ...ex, isCloud: false, isCustom: true });
      }
    }
    return Array.from(map.values());
  }, [myCloudExams, publicExams, localExams]);

  const visibleAttempts = useMemo(() => {
    return user ? cloudAttempts : localAttempts;
  }, [user, cloudAttempts, localAttempts]);

  // Handle direct shared exam URL (?exam=<examId>)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const sharedId = params.get('exam')?.trim();
    if (!sharedId) return;

    let cancelled = false;
    void fetchExamById(sharedId)
      .then((found) => {
        if (!cancelled && found) {
          setSharedExamBanner(found);
        }
      })
      .catch(() => {
        // Private or nonexistent exam ID
      });

    return () => {
      cancelled = true;
    };
  }, []);

  // Normalize canonical URL path to /luyen-thi-vsat while keeping query params & hash
  useEffect(() => {
    try {
      const url = new URL(window.location.href);
      if (url.pathname === '/' || url.pathname === '/index.html') {
        window.history.replaceState({}, '', `/luyen-thi-vsat${url.search}${url.hash}`);
      }
    } catch {
      // Ignore history API restrictions in embedded sandboxes
    }
  }, []);

  const clearExamQueryParam = () => {
    const url = new URL(window.location.href);
    if (url.searchParams.has('exam')) {
      url.searchParams.delete('exam');
      const targetPath =
        url.pathname === '/' || url.pathname === '/index.html' ? '/luyen-thi-vsat' : url.pathname;
      window.history.replaceState({}, '', targetPath + url.search);
    }
  };

  const upsertExam = async (
    exam: VsatExam,
    visibility: ExamVisibility
  ): Promise<VsatExam> => {
    setNoticeError(null);
    if (user && !isStudent) {
      try {
        const saved = await saveExamToCloud(user, exam, visibility);
        deletedExamIdsRef.current.delete(saved.id);
        unmarkExamIdDeleted(saved.id);
        // Optimistically reflect in live cloud state immediately (before next snapshot arrives)
        setMyCloudExams((prev) => [saved, ...prev.filter((e) => e.id !== saved.id)]);
        if (saved.visibility === 'public') {
          setPublicExams((prev) => [saved, ...prev.filter((e) => e.id !== saved.id)]);
        } else {
          setPublicExams((prev) => prev.filter((e) => e.id !== saved.id));
        }
        setLocalExams((prev) => {
          const filtered = prev.filter((e) => e.id !== exam.id && e.id !== saved.id);
          const next = [saved, ...filtered];
          saveCustomExams(next);
          return next;
        });
        return saved;
      } catch (err) {
        console.error('saveExamToCloud failed:', err);
        // Fallback to local backup cache (compressed first) so teacher-uploaded exam is never lost
        const optimizedLocal = await optimizeExamImagesForStorage(exam, 620_000);
        const localSaved: VsatExam = {
          ...optimizedLocal,
          isCustom: true,
          isCloud: false,
          visibility,
          updatedAt: new Date().toISOString(),
        };
        deletedExamIdsRef.current.delete(localSaved.id);
        unmarkExamIdDeleted(localSaved.id);
        const existingLocal = loadCustomExams().filter(
          (e) => !deletedExamIdsRef.current.has(e.id)
        );
        const nextLocal = existingLocal.some((e) => e.id === localSaved.id)
          ? existingLocal.map((e) => (e.id === localSaved.id ? localSaved : e))
          : [localSaved, ...existingLocal];
        const persistedLocally = saveCustomExams(nextLocal);
        setLocalExams((prev) => {
          const exists = prev.some((e) => e.id === localSaved.id);
          return exists
            ? prev.map((e) => (e.id === localSaved.id ? localSaved : e))
            : [localSaved, ...prev];
        });
        const friendlyReason = formatCloudSaveError(err);
        setNoticeError(
          persistedLocally
            ? `Chưa lưu được lên máy chủ (${friendlyReason}). Đề thi đã được giữ tạm trên máy này.`
            : `Chưa lưu được lên máy chủ (${friendlyReason}) và trình duyệt đang hạn chế bộ nhớ cục bộ. Đề hiện chỉ tạm giữ trong phiên mở trang này.`
        );
        return localSaved;
      }
    }
    const optimizedGuest = await optimizeExamImagesForStorage(exam, 620_000);
    const saved: VsatExam = {
      ...optimizedGuest,
      isCustom: true,
      isCloud: false,
      visibility,
      updatedAt: new Date().toISOString(),
    };
    deletedExamIdsRef.current.delete(saved.id);
    unmarkExamIdDeleted(saved.id);
    const existingGuest = loadCustomExams().filter(
      (e) => !deletedExamIdsRef.current.has(e.id)
    );
    const nextGuest = existingGuest.some((e) => e.id === saved.id)
      ? existingGuest.map((e) => (e.id === saved.id ? saved : e))
      : [saved, ...existingGuest];
    const persistedLocally = saveCustomExams(nextGuest);
    setLocalExams((prev) => {
      const exists = prev.some((e) => e.id === saved.id);
      return exists
        ? prev.map((e) => (e.id === saved.id ? saved : e))
        : [saved, ...prev];
    });
    if (!persistedLocally) {
      setNoticeError(
        'Trình duyệt đang hạn chế hoặc đầy bộ nhớ cục bộ nên đề chỉ tạm giữ trong phiên này. Hãy đăng nhập Google để lưu vĩnh viễn lên đám mây.'
      );
    }
    return saved;
  };

  const handleDeleteExam = async (exam: VsatExam) => {
    setNoticeError(null);
    setNoticeSuccess(null);

    const isLiveInCloud = liveCloudExamIds.has(exam.id);

    // Mark deleted and purge from local cache FIRST so it cannot reappear
    deletedExamIdsRef.current.add(exam.id);
    markExamIdDeleted(exam.id);
    setLocalExams((prev) => {
      const next = prev.filter((e) => e.id !== exam.id);
      saveCustomExams(next);
      return next;
    });

    if (isLiveInCloud) {
      const prevMyCloud = myCloudExams;
      const prevPublic = publicExams;
      setMyCloudExams((prev) => prev.filter((e) => e.id !== exam.id));
      setPublicExams((prev) => prev.filter((e) => e.id !== exam.id));
      try {
        await deleteExamFromCloud(exam.id);
        if (activeExam?.id === exam.id) {
          setActiveExam(null);
        }
        setNoticeSuccess(`Đã xóa bộ đề "${exam.title}".`);
      } catch (err) {
        // Restore cloud lists if server rejected deletion (e.g. quota exceeded or non-owner)
        deletedExamIdsRef.current.delete(exam.id);
        unmarkExamIdDeleted(exam.id);
        setMyCloudExams(prevMyCloud);
        setPublicExams(prevPublic);
        setNoticeError(
          isQuotaExceededError(err)
            ? 'Cơ sở dữ liệu đám mây đã hết hạn mức ghi miễn phí trong ngày (sẽ tự động đặt lại vào ngày mai), nên tạm thời chưa xóa được đề trên máy chủ.'
            : 'Không thể xóa bộ đề này trên máy chủ. Bạn chỉ có thể xóa đề do chính mình đăng tải (hoặc cần đăng nhập tài khoản quản trị).'
        );
      }
      return;
    }

    if (activeExam?.id === exam.id) {
      setActiveExam(null);
    }
    setNoticeSuccess(`Đã xóa bộ đề "${exam.title}".`);
  };

  const handleStartExam = (exam: VsatExam, preserveNotice = false) => {
    if (!user) {
      setPendingExamToStart(exam);
      setNoticeError(
        'Chỉ tài khoản đã đăng nhập mới được vào phòng thi. Vui lòng đăng nhập tài khoản học sinh hoặc giáo viên để bắt đầu làm bài.'
      );
      openAuthModal('student');
      return;
    }
    const examSubject = getExamSubject(exam);
    if (isStudent && !allowedSubjects.includes(examSubject)) {
      setSharedExamBanner(null);
      clearExamQueryParam();
      setNoticeError(
        `Tài khoản của bạn không có quyền dự thi ${SUBJECT_META[examSubject].fullLabel}. Các môn được phép: ${formatAllowedSubjects(
          allowedSubjects
        )}.`
      );
      return;
    }
    if (isStudent) {
      const schedule = getExamScheduleState(exam);
      if (!schedule.canStudentEnter) {
        setSharedExamBanner(null);
        clearExamQueryParam();
        setNoticeError(schedule.reason || 'Đề thi này hiện chưa nằm trong khung giờ mở thi.');
        return;
      }
    }
    if (!preserveNotice) {
      setNoticeError(null);
    }
    setActiveExam(exam);
    setSharedExamBanner(null);
    clearExamQueryParam();
    setShowScoreModal(false);
    setView('exam');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenEditor = (exam: VsatExam) => {
    if (isStudent) return;
    const isOwnCloud = Boolean(exam.isCloud && user && exam.authorId === user.uid);
    const editableCopy: VsatExam = isOwnCloud
      ? exam
      : {
          ...exam,
          isCloud: false,
          authorId: undefined,
          authorName: undefined,
          isCustom: exam.isCustom && !exam.isCloud,
        };
    setEditorExam(editableCopy);
    setEditorSessionKey((k) => k + 1);
    setView('editor');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSaveEditorExam = async (
    exam: VsatExam,
    visibility: ExamVisibility,
    startAfterSave: boolean
  ): Promise<VsatExam> => {
    const saved = await upsertExam(exam, visibility);
    setEditorExam(saved);
    if (startAfterSave) {
      handleStartExam(saved, true);
    }
    return saved;
  };

  const handleImportAndStart = async (exam: VsatExam, visibility: ExamVisibility) => {
    const saved = await upsertExam(exam, visibility);
    handleStartExam(saved, true);
  };

  const handleImportSaveOnly = async (exam: VsatExam, visibility: ExamVisibility) => {
    const saved = await upsertExam(exam, visibility);
    const savedSubj = getExamSubject(saved);
    setSelectedSubject(savedSubj);
    setEnteredSubject(savedSubj);
    if (saved.isCloud || !user) {
      setNoticeSuccess(
        `Đã lưu bộ đề "${saved.title}" vào kho đề${saved.isCloud ? ' trực tuyến (đồng bộ đám mây & máy tính)' : ' trên máy tính'}.`
      );
    } else {
      setNoticeSuccess(null);
    }
    setView('library');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleImportAndEdit = async (exam: VsatExam, visibility: ExamVisibility) => {
    const saved = await upsertExam(exam, visibility);
    setEditorExam(saved);
    setEditorSessionKey((k) => k + 1);
    setView('editor');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleRestoreExamBank = async (examsToRestore: VsatExam[]): Promise<number> => {
    let restoredCount = 0;
    for (const item of examsToRestore) {
      if (!item || typeof item.title !== 'string') continue;
      const restoredSubject = normalizeSubject(item.subject);
      const cleanDraft: VsatExam = {
        ...item,
        id: item.id || `vsat-restored-${Date.now()}-${restoredCount}`,
        subject: restoredSubject,
        code: item.code || `VSAT-${restoredCount + 1}`,
        source: item.source || 'Khôi phục từ tệp sao lưu',
        durationMinutes:
          typeof item.durationMinutes === 'number'
            ? item.durationMinutes
            : SUBJECT_META[restoredSubject].defaultDuration,
        createdAt: item.createdAt || new Date().toISOString(),
        isCustom: true,
        isCloud: false,
        authorId: undefined,
        part1: Array.isArray(item.part1) ? item.part1 : [],
        part2: Array.isArray(item.part2) ? item.part2 : [],
        part3: Array.isArray(item.part3) ? item.part3 : [],
        part4: Array.isArray(item.part4) ? item.part4 : [],
      };
      await upsertExam(cleanDraft, item.visibility ?? 'public');
      restoredCount += 1;
    }
    if (restoredCount > 0) {
      setNoticeSuccess(`Đã khôi phục và lưu ${restoredCount} bộ đề vào kho đề.`);
    }
    return restoredCount;
  };

  const handleExamSubmit = (answers: ExamAnswers, elapsedSeconds: number) => {
    if (!activeExam) return;
    const result = gradeExam(activeExam, answers, scoringMode);
    const attempt: ExamAttempt = {
      id: `att-${Date.now()}`,
      userId: user?.uid,
      isCloud: Boolean(user),
      examId: activeExam.id,
      examTitle: activeExam.title,
      examCode: activeExam.code,
      submittedAt: new Date().toISOString(),
      elapsedSeconds,
      scoringMode,
      answers,
      result,
    };

    if (user) {
      const shouldPublishLeaderboard =
        !activeExam.isCloud || activeExam.visibility === 'public';
      void saveAttemptAndLeaderboard(
        user,
        activeExam,
        attempt,
        shouldPublishLeaderboard,
        displayLabel
      ).catch(() => {
        setNoticeError(
          'Bài thi đã được chấm điểm nhưng tạm thời chưa đồng bộ được lên đám mây. Kết quả đã được lưu tạm trên trình duyệt.'
        );
        setLocalAttempts((prev) => {
          const next = [attempt, ...prev].slice(0, 50);
          saveAttempts(next);
          return next;
        });
      });
    } else {
      setLocalAttempts((prev) => {
        const next = [attempt, ...prev].slice(0, 50);
        saveAttempts(next);
        return next;
      });
    }

    setActiveAttempt(attempt);
    setShowScoreModal(true);
  };

  const handleInspectAttempt = (attempt: ExamAttempt) => {
    const foundExam = allExams.find((e) => e.id === attempt.examId);
    if (foundExam) {
      setActiveExam(foundExam);
    } else {
      setActiveExam({
        ...createBlankExam(selectedSubject),
        id: attempt.examId,
        title: attempt.examTitle,
        code: attempt.examCode,
      });
    }
    setActiveAttempt(attempt);
    setResultInitialFilter('all');
    setShowScoreModal(false);
    setView('result');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDeleteAttempt = async (attempt: ExamAttempt) => {
    if (attempt.isCloud && user) {
      try {
        await deleteAttemptFromCloud(attempt.id);
      } catch {
        setNoticeError('Không thể xóa lịch sử bài thi này lúc này.');
      }
      return;
    }
    setLocalAttempts((prev) => {
      const next = prev.filter((a) => a.id !== attempt.id);
      saveAttempts(next);
      return next;
    });
  };

  const handleDeleteLeaderboardEntry = async (entry: LeaderboardEntry) => {
    if (!isAdmin || !user) {
      setNoticeError('Chỉ tài khoản giáo viên mới có quyền xóa bài thi trên bảng xếp hạng.');
      return;
    }
    setNoticeError(null);
    setNoticeSuccess(null);
    try {
      await deleteLeaderboardEntryFromCloud(entry.id);
      const linkedAttemptId = entry.id.startsWith('lb-') ? entry.id.slice(3) : '';
      if (linkedAttemptId && adminAllAttempts.some((a) => a.id === linkedAttemptId)) {
        await deleteAttemptFromCloud(linkedAttemptId).catch(() => {});
      }
      setNoticeSuccess(`Đã xóa bài thi của "${entry.userName}" khỏi bảng xếp hạng.`);
    } catch (err) {
      setNoticeError(`Không thể xóa bài thi trên bảng xếp hạng: ${formatCloudSaveError(err)}.`);
    }
  };

  if (view === 'exam' && activeExam && user) {
    return (
      <>
        <ExamWorkspace
          exam={activeExam}
          scoringMode={scoringMode}
          accountLabel={examAccountLabel}
          isSubmitted={showScoreModal}
          onSubmit={handleExamSubmit}
          onExit={() => {
            setShowScoreModal(false);
            setView('library');
          }}
        />

        {showScoreModal && activeAttempt && (
          <div
            className="fixed inset-0 z-50 bg-[#E5E8EB] flex flex-col justify-between overflow-y-auto"
            role="dialog"
            aria-modal="true"
            aria-labelledby="exam-score-modal-title"
          >
            {/* Top spacer for vertical centering */}
            <div className="h-12 shrink-0" aria-hidden="true" />

            {/* Centered V-SAT Candidate Score Card */}
            <div className="px-4 sm:px-6 flex items-center justify-center">
              <div className="w-full max-w-[680px] bg-[#F5F6F8] border border-[#D8DCE1] rounded-lg shadow-[0_2px_16px_rgba(15,23,42,0.06)] px-8 sm:px-16 py-12 sm:py-16 text-center">
                <h2
                  id="exam-score-modal-title"
                  className="text-2xl sm:text-[32px] font-bold text-[#0F172A] tracking-tight"
                >
                  Thông tin thí sinh
                </h2>

                <div className="mt-6 space-y-2 text-base sm:text-lg text-[#4B5563]">
                  <p>Tài khoản: {examAccountLabel}</p>
                  <p>Môn thi: {SUBJECT_META[getExamSubject(activeExam)].label}</p>
                </div>

                <div className="mt-6 text-3xl sm:text-[40px] font-bold text-[#B22222] font-mono-tabular tracking-tight leading-tight">
                  Điểm thi: {formatScore(activeAttempt.result.totalScore)} điểm
                </div>

                <p className="mt-4 text-xs sm:text-sm text-[#6B7280]">
                  {activeExam.title} · Thang điểm {activeAttempt.result.maxScore}
                </p>

                <div className="mt-6">
                  <button
                    type="button"
                    onClick={() => {
                      setResultInitialFilter('all');
                      setShowScoreModal(false);
                      setView('result');
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    className="text-sm font-semibold text-[#0284C7] hover:text-[#0369A1] hover:underline underline-offset-4 transition-colors cursor-pointer"
                  >
                    Xem lại bài làm &amp; đáp án chi tiết
                  </button>
                </div>
              </div>
            </div>

            {/* Bottom-Left Thoát Link */}
            <div className="px-6 py-5 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setShowScoreModal(false);
                  setView('library');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className="text-sm font-medium text-[#334155] underline underline-offset-4 hover:text-[#0F172A] transition-colors cursor-pointer"
              >
                Thoát
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#F7F8FA]">
      <TopBar
        currentView={view}
        onNavigate={(nextView) => {
          if (nextView === 'editor') {
            const subjectExam =
              allExams.find((e) => getExamSubject(e) === selectedSubject) ??
              activeExam ??
              createBlankExam(selectedSubject);
            handleOpenEditor(subjectExam);
            return;
          }
          if (nextView === 'library') {
            setEnteredSubject(null);
          }
          setView(nextView);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        onQuickStart={() => {
          if (!user) {
            setNoticeError(
              'Chỉ tài khoản đã đăng nhập mới được vào phòng thi. Vui lòng đăng nhập tài khoản học sinh hoặc giáo viên.'
            );
            openAuthModal('student');
            return;
          }
          const targetSubject =
            isStudent && !allowedSubjects.includes(selectedSubject)
              ? allowedSubjects[0]
              : selectedSubject;
          const subjectExam =
            allExams.find(
              (e) =>
                getExamSubject(e) === targetSubject &&
                (!isStudent || getExamScheduleState(e).canStudentEnter)
            ) ??
            allExams.find(
              (e) =>
                (!isStudent || allowedSubjects.includes(getExamSubject(e))) &&
                (!isStudent || getExamScheduleState(e).canStudentEnter)
            ) ??
            allExams.find((e) => getExamSubject(e) === targetSubject);
          if (subjectExam) {
            handleStartExam(subjectExam);
          } else {
            setView('library');
            setNoticeError(
              isStudent
                ? 'Hiện chưa có đề thi nào đang mở cho môn học của bạn.'
                : 'Thư viện hiện chưa có đề thi nào. Vui lòng đăng file đề thi hoặc soạn đề mới trước khi bắt đầu.'
            );
          }
        }}
        onOpenAuthModal={() => openAuthModal('student')}
        onOpenChangePassword={() => setChangePwOpen(true)}
        onOpenDeviceSecurity={() => setDeviceModalOpen(true)}
      />

      {/* Shared Exam Link Banner */}
      {sharedExamBanner && (
        <div className="bg-blue-50 border-b border-blue-200">
          <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-3.5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 text-sm text-slate-900">
              <Share2 className="w-4 h-4 text-[#1D4ED8] shrink-0" />
              <span>
                Đề thi được chia sẻ: <strong>{sharedExamBanner.title}</strong> (
                {sharedExamBanner.code} · {sharedExamBanner.durationMinutes} phút
                {sharedExamBanner.openAt ? ` · Mở: ${formatExamDateTime(sharedExamBanner.openAt)}` : ''}
                {sharedExamBanner.closeAt ? ` · Đóng: ${formatExamDateTime(sharedExamBanner.closeAt)}` : ''})
              </span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => handleStartExam(sharedExamBanner)}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-lg cursor-pointer"
              >
                <Play className="w-3.5 h-3.5" />
                {user ? 'Vào làm bài ngay' : 'Đăng nhập để làm bài'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setSharedExamBanner(null);
                  clearExamQueryParam();
                }}
                className="p-1.5 text-slate-500 hover:text-slate-800 rounded-md cursor-pointer"
                aria-label="Đóng thông báo"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Auth / Cloud Notice Banner */}
      {(authError || noticeError) && (
        <div className="max-w-[1280px] w-full mx-auto px-4 sm:px-6 pt-4">
          <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-between gap-3 text-sm text-amber-900">
            <div className="flex items-center gap-2.5">
              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
              <span>{authError || noticeError}</span>
            </div>
            <button
              type="button"
              onClick={() => {
                clearAuthError();
                setNoticeError(null);
              }}
              className="p-1 text-amber-700 hover:text-amber-950 rounded cursor-pointer"
              aria-label="Đóng thông báo"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Success Confirmation Banner */}
      {noticeSuccess && (
        <div className="max-w-[1280px] w-full mx-auto px-4 sm:px-6 pt-4">
          <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-between gap-3 text-sm text-emerald-900">
            <div className="flex items-center gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>{noticeSuccess}</span>
            </div>
            <button
              type="button"
              onClick={() => setNoticeSuccess(null)}
              className="p-1 text-emerald-700 hover:text-emerald-950 rounded cursor-pointer"
              aria-label="Đóng thông báo"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      <div className="flex-1">
        {view === 'library' && (
          <ExamLibrary
            exams={allExams}
            enteredSubject={enteredSubject}
            allowedSubjects={allowedSubjects}
            onEnterSubject={(subj) => {
              if (isStudent && !allowedSubjects.includes(subj)) {
                setNoticeError(
                  `Tài khoản của bạn không có quyền dự thi ${SUBJECT_META[subj].fullLabel}. Các môn được phép: ${formatAllowedSubjects(
                    allowedSubjects
                  )}.`
                );
                return;
              }
              setNoticeError(null);
              setSelectedSubject(subj);
              setEnteredSubject(subj);
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onBackToSubjects={() => {
              setEnteredSubject(null);
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            currentUserId={user?.uid}
            isSignedIn={Boolean(user)}
            isAdmin={isAdmin}
            isStudent={isStudent}
            onRequireSignIn={() => openAuthModal('student')}
            scoringMode={scoringMode}
            onScoringModeChange={setScoringMode}
            onStartExam={handleStartExam}
            onEditExam={handleOpenEditor}
            onDeleteExam={handleDeleteExam}
            onRestoreExamBank={handleRestoreExamBank}
            onOpenImport={() => {
              if (isStudent) {
                setNoticeError('Tài khoản học sinh chỉ có quyền làm bài thi và xem kết quả.');
                return;
              }
              setView('import');
            }}
          />
        )}

        {view === 'import' && !isStudent && (
          <ExamImporter
            defaultSubject={selectedSubject}
            isSignedIn={Boolean(user && !isStudent)}
            onSignIn={() => openAuthModal('teacher')}
            onSaveOnly={handleImportSaveOnly}
            onSaveAndStart={handleImportAndStart}
            onEditImported={handleImportAndEdit}
          />
        )}

        {view === 'editor' && !isStudent && (
          <ExamEditor
            key={editorSessionKey}
            initialExam={editorExam}
            isSignedIn={Boolean(user && !isStudent)}
            onSignIn={() => openAuthModal('teacher')}
            onSave={handleSaveEditorExam}
          />
        )}

        {view === 'leaderboard' && (
          <LeaderboardView
            entries={leaderboard}
            exams={allExams}
            currentUserId={user?.uid}
            isAdmin={isAdmin}
            isLoading={isLeaderboardLoading}
            onSignIn={() => openAuthModal('student')}
            onStartExam={handleStartExam}
            onDeleteEntry={isAdmin ? handleDeleteLeaderboardEntry : undefined}
          />
        )}

        {view === 'history' && (
          <HistoryView
            attempts={visibleAttempts}
            isSignedIn={Boolean(user)}
            onSignIn={() => openAuthModal('student')}
            onInspectAttempt={handleInspectAttempt}
            onDeleteAttempt={(att) => void handleDeleteAttempt(att)}
            onGoLibrary={() => setView('library')}
          />
        )}

        {view === 'students' && isAdmin && user && (
          <StudentManagerView
            adminUser={user}
            students={students}
            allAttempts={adminAllAttempts}
            onInspectAttempt={handleInspectAttempt}
          />
        )}

        {view === 'result' && activeAttempt && (() => {
          const resultExam =
            allExams.find((e) => e.id === activeAttempt.examId) ??
            activeExam ?? {
              ...createBlankExam(selectedSubject),
              id: activeAttempt.examId,
              title: activeAttempt.examTitle,
              code: activeAttempt.examCode,
            };
          return (
            <ExamResultView
              exam={resultExam}
              answers={activeAttempt.answers}
              result={activeAttempt.result}
              elapsedSeconds={activeAttempt.elapsedSeconds}
              initialFilter={resultInitialFilter}
              showScoreModal={showScoreModal}
              onCloseScoreModal={() => setShowScoreModal(false)}
              onRetake={() => {
                const liveTarget = allExams.find((e) => e.id === activeAttempt.examId);
                if (liveTarget) {
                  handleStartExam(liveTarget);
                } else if (activeExam && activeExam.part1.length + activeExam.part2.length + activeExam.part3.length + activeExam.part4.length > 0) {
                  handleStartExam(activeExam);
                } else {
                  setView('library');
                  setNoticeError('Bộ đề này đã bị xóa khỏi thư viện nên không thể làm lại.');
                }
              }}
              onBackLibrary={() => setView('library')}
            />
          );
        })()}
      </div>

      <AuthModal
        key={authModalTab}
        isOpen={authModalOpen}
        defaultTab={authModalTab}
        onClose={(authenticated) => {
          setAuthModalOpen(false);
          if (!authenticated) {
            setPendingExamToStart(null);
          }
        }}
      />

      <ChangePasswordModal
        isOpen={changePwOpen}
        onClose={() => setChangePwOpen(false)}
      />

      <TeacherDeviceModal
        isOpen={deviceModalOpen}
        onClose={() => setDeviceModalOpen(false)}
      />
    </div>
  );
}
