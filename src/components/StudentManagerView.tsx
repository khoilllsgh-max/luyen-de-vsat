import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  ClipboardCopy,
  Download,
  ExternalLink,
  Eye,
  Lock,
  PencilLine,
  RefreshCw,
  RotateCcw,
  Search,
  Trash2,
  Unlock,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { User } from 'firebase/auth';
import { FIREBASE_PROJECT_ID } from '../firebase';
import { ExamAttempt, ExamSubject, StudentAccount } from '../types/exam';
import {
  createStudentAccountByAdmin,
  deleteStudentAccountByAdmin,
  restoreStudentAccountByUsername,
  StudentProvisionError,
  updateStudentAccountByAdmin,
} from '../services/firestoreService';
import { downloadTextFile } from '../utils/examParser';
import { formatScore } from '../utils/scoring';
import {
  formatAllowedSubjects,
  normalizeAllowedSubjects,
  parseSubjectsText,
  SUBJECT_META,
  SUBJECT_ORDER,
} from '../utils/subjects';
import {
  markStudentUsernameDeleted,
  unmarkStudentUsernameDeleted,
} from '../utils/storage';

interface StudentManagerViewProps {
  adminUser: User;
  students: StudentAccount[];
  allAttempts: ExamAttempt[];
  onInspectAttempt: (attempt: ExamAttempt) => void;
}

interface CreatedCredential {
  username: string;
  password: string;
  fullName: string;
  className: string;
  allowedSubjects: ExamSubject[];
  restoredExisting?: boolean;
  keptExistingPassword?: boolean;
}

function toggleSubjectInList(current: ExamSubject[], subject: ExamSubject): ExamSubject[] {
  const exists = current.includes(subject);
  const next = exists
    ? current.filter((s) => s !== subject)
    : [...current, subject];
  return SUBJECT_ORDER.filter((s) => next.includes(s));
}

const SubjectMultiSelect: React.FC<{
  label: string;
  hint?: string;
  selected: ExamSubject[];
  onChange: (next: ExamSubject[]) => void;
}> = ({ label, hint, selected, onChange }) => {
  const allSelected = selected.length === SUBJECT_ORDER.length;

  return (
    <div className="space-y-1.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label className="text-xs font-semibold text-slate-700">
          {label} <span className="text-red-600">*</span>
        </label>
        <div className="flex items-center gap-2 text-xs">
          <span className="text-slate-500 font-mono-tabular">
            Đã chọn {selected.length}/{SUBJECT_ORDER.length} môn
          </span>
          {!allSelected && (
            <button
              type="button"
              onClick={() => onChange([...SUBJECT_ORDER])}
              className="font-semibold text-[#1D4ED8] hover:underline cursor-pointer whitespace-nowrap"
            >
              Chọn tất cả
            </button>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {SUBJECT_ORDER.map((subjId) => {
          const active = selected.includes(subjId);
          return (
            <button
              key={subjId}
              type="button"
              aria-pressed={active}
              onClick={() => onChange(toggleSubjectInList(selected, subjId))}
              className={`inline-flex items-center gap-2 h-10 px-3.5 rounded-lg border text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8] ${
                active
                  ? 'border-[#1D4ED8] bg-blue-50/80 text-[#1D4ED8] font-semibold'
                  : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50 hover:border-slate-400'
              }`}
            >
              <span
                className={`w-4 h-4 rounded flex items-center justify-center border transition-colors ${
                  active
                    ? 'bg-[#1D4ED8] border-[#1D4ED8] text-white'
                    : 'bg-white border-slate-300 text-transparent'
                }`}
                aria-hidden="true"
              >
                <Check className="w-3 h-3 stroke-[3]" />
              </span>
              <span>{SUBJECT_META[subjId].label}</span>
            </button>
          );
        })}
      </div>

      {selected.length === 0 ? (
        <p className="text-xs text-red-600">
          Vui lòng chọn ít nhất 1 môn thi cho tài khoản học sinh.
        </p>
      ) : hint ? (
        <p className="text-xs text-slate-500">{hint}</p>
      ) : null}
    </div>
  );
};

function generatePassword(length = 8): string {
  const chars = 'abcdefghjkmnpqrstuvwxyz23456789';
  const arr = new Uint32Array(length);
  crypto.getRandomValues(arr);
  return Array.from(arr, (n) => chars[n % chars.length]).join('');
}

export const StudentManagerView: React.FC<StudentManagerViewProps> = ({
  adminUser,
  students,
  allAttempts,
  onInspectAttempt,
}) => {
  const [createMode, setCreateMode] = useState<'single' | 'bulk' | 'restore'>('single');

  // Single create form state
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState(() => generatePassword(8));
  const [fullName, setFullName] = useState('');
  const [className, setClassName] = useState('');
  const [note, setNote] = useState('');
  const [allowedSubjects, setAllowedSubjects] = useState<ExamSubject[]>([...SUBJECT_ORDER]);

  // Quick restore form state
  const [restoreUsername, setRestoreUsername] = useState('');
  const [restoreFullName, setRestoreFullName] = useState('');
  const [restoreClassName, setRestoreClassName] = useState('');
  const [restoreSubjects, setRestoreSubjects] = useState<ExamSubject[]>([...SUBJECT_ORDER]);
  const [restoreSuccessMsg, setRestoreSuccessMsg] = useState<string | null>(null);

  // Bulk create state
  const [bulkText, setBulkText] = useState('');
  const [bulkSubjects, setBulkSubjects] = useState<ExamSubject[]>([...SUBJECT_ORDER]);
  const [bulkReport, setBulkReport] = useState<string[]>([]);

  const [isCreating, setIsCreating] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [showProviderSetupHelp, setShowProviderSetupHelp] = useState(false);

  // Transient newly created credentials (kept only in memory for teacher to copy & hand out)
  const [recentCreated, setRecentCreated] = useState<CreatedCredential[]>([]);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Directory filters
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'locked'>('all');
  const [classFilter, setClassFilter] = useState<string>('all');
  const [subjectFilter, setSubjectFilter] = useState<'all' | ExamSubject>('all');

  // Editing modal/row state
  const [editingStudent, setEditingStudent] = useState<StudentAccount | null>(null);
  const [editFullName, setEditFullName] = useState('');
  const [editClassName, setEditClassName] = useState('');
  const [editNote, setEditNote] = useState('');
  const [editAllowedSubjects, setEditAllowedSubjects] = useState<ExamSubject[]>([
    ...SUBJECT_ORDER,
  ]);
  const [isUpdating, setIsUpdating] = useState(false);

  // Selected student for viewing attempts
  const [selectedStudent, setSelectedStudent] = useState<StudentAccount | null>(null);
  const [actionBusyUid, setActionBusyUid] = useState<string | null>(null);

  const firebaseAuthConsoleUrl = `https://console.firebase.google.com/project/${FIREBASE_PROJECT_ID}/authentication/providers`;

  // Map attempts by userId for instant stats
  const attemptsByUser = useMemo(() => {
    const map = new Map<string, ExamAttempt[]>();
    for (const att of allAttempts) {
      if (!att.userId) continue;
      const list = map.get(att.userId) ?? [];
      list.push(att);
      map.set(att.userId, list);
    }
    return map;
  }, [allAttempts]);

  const classList = useMemo(() => {
    const set = new Set<string>();
    for (const s of students) {
      if (s.className.trim()) set.add(s.className.trim());
    }
    return Array.from(set).sort();
  }, [students]);

  const filteredStudents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return students.filter((s) => {
      if (statusFilter === 'active' && !s.active) return false;
      if (statusFilter === 'locked' && s.active) return false;
      if (classFilter !== 'all' && s.className.trim() !== classFilter) return false;
      if (subjectFilter !== 'all') {
        const stuSubjects = normalizeAllowedSubjects(s.allowedSubjects, true);
        if (!stuSubjects.includes(subjectFilter)) return false;
      }
      if (q) {
        return (
          s.fullName.toLowerCase().includes(q) ||
          s.username.toLowerCase().includes(q) ||
          s.className.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [students, searchQuery, statusFilter, classFilter, subjectFilter]);

  const activeCount = students.filter((s) => s.active).length;

  const copyText = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    setCopiedKey(key);
    window.setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 2500);
  };

  const handleSingleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setRestoreSuccessMsg(null);
    setBulkReport([]);
    if (allowedSubjects.length === 0) {
      setFormError('Vui lòng chọn ít nhất 1 môn thi cho tài khoản học sinh.');
      return;
    }
    setIsCreating(true);
    try {
      const created = await createStudentAccountByAdmin(adminUser, {
        username,
        password,
        fullName,
        className,
        note,
        allowedSubjects,
      });
      unmarkStudentUsernameDeleted(created.username);
      setRecentCreated((prev) => [
        {
          username: created.username,
          password: created.keptExistingPassword
            ? '(Giữ nguyên mật khẩu cũ trên hệ thống)'
            : password.trim(),
          fullName: created.fullName,
          className: created.className,
          allowedSubjects: created.allowedSubjects,
          restoredExisting: created.restoredExisting,
          keptExistingPassword: created.keptExistingPassword,
        },
        ...prev,
      ]);
      if (created.restoredExisting) {
        setRestoreSuccessMsg(
          `Tài khoản "${created.username}" đã tồn tại trước đó và vừa được khôi phục lại vào danh sách học sinh.`
        );
      }
      setUsername('');
      setFullName('');
      setNote('');
      setPassword(generatePassword(8));
    } catch (err) {
      if (err instanceof StudentProvisionError && err.code === 'EMAIL_PASSWORD_DISABLED') {
        setShowProviderSetupHelp(true);
      }
      setFormError(
        err instanceof Error ? err.message : 'Không thể tạo tài khoản học sinh.'
      );
    } finally {
      setIsCreating(false);
    }
  };

  const handleRestoreStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setRestoreSuccessMsg(null);
    if (restoreSubjects.length === 0) {
      setFormError('Vui lòng chọn ít nhất 1 môn thi cho tài khoản cần khôi phục.');
      return;
    }
    setIsCreating(true);
    try {
      const restored = await restoreStudentAccountByUsername(adminUser, {
        username: restoreUsername,
        fullName: restoreFullName.trim() || restoreUsername.trim(),
        className: restoreClassName.trim(),
        note: 'Tài khoản học sinh đã khôi phục',
        allowedSubjects: restoreSubjects,
      });
      unmarkStudentUsernameDeleted(restored.username);
      setRestoreSuccessMsg(
        `Đã khôi phục tài khoản "${restored.username}" (${formatAllowedSubjects(
          restored.allowedSubjects
        )}) vào danh sách. Học sinh có thể đăng nhập lại bằng mật khẩu cũ.`
      );
      setRestoreUsername('');
      setRestoreFullName('');
      setRestoreClassName('');
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : 'Không thể khôi phục tài khoản học sinh.'
      );
    } finally {
      setIsCreating(false);
    }
  };

  const handleBulkCreate = async () => {
    setFormError(null);
    setRestoreSuccessMsg(null);
    setBulkReport([]);
    if (bulkSubjects.length === 0) {
      setFormError('Vui lòng chọn ít nhất 1 môn thi mặc định cho danh sách học sinh.');
      return;
    }
    const lines = bulkText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);

    if (lines.length === 0) {
      setFormError('Vui lòng nhập ít nhất 1 dòng danh sách học sinh.');
      return;
    }

    setIsCreating(true);
    const reports: string[] = [];
    const createdBatch: CreatedCredential[] = [];

    for (let i = 0; i < lines.length; i++) {
      const parts = lines[i].split(/[|,;\t]/).map((p) => p.trim());
      const [u, name, cls = '', pw = '', subjRaw = ''] = parts;
      const finalPw = pw.length >= 6 ? pw : generatePassword(8);
      if (!u || !name) {
        reports.push(`Dòng ${i + 1}: Thiếu tên đăng nhập hoặc họ tên.`);
        continue;
      }
      const parsedRowSubjects = subjRaw ? parseSubjectsText(subjRaw) : null;
      if (subjRaw && !parsedRowSubjects) {
        reports.push(
          `Dòng ${i + 1} (${u}): Không nhận diện được môn thi "${subjRaw}" (dùng toan, ly, hoa hoặc toan+ly).`
        );
        continue;
      }
      const rowSubjects = parsedRowSubjects ?? bulkSubjects;
      try {
        const created = await createStudentAccountByAdmin(adminUser, {
          username: u,
          password: finalPw,
          fullName: name,
          className: cls,
          note: '',
          allowedSubjects: rowSubjects,
        });
        unmarkStudentUsernameDeleted(created.username);
        createdBatch.push({
          username: created.username,
          password: created.keptExistingPassword
            ? '(Giữ nguyên mật khẩu cũ trên hệ thống)'
            : finalPw,
          fullName: created.fullName,
          className: created.className,
          allowedSubjects: created.allowedSubjects,
          restoredExisting: created.restoredExisting,
          keptExistingPassword: created.keptExistingPassword,
        });
      } catch (err) {
        if (err instanceof StudentProvisionError && err.code === 'EMAIL_PASSWORD_DISABLED') {
          setShowProviderSetupHelp(true);
          setFormError(err.message);
          break;
        }
        reports.push(
          `Dòng ${i + 1} (${u}): ${err instanceof Error ? err.message : 'Lỗi tạo tài khoản'}`
        );
      }
    }

    if (createdBatch.length > 0) {
      setRecentCreated((prev) => [...createdBatch, ...prev]);
      setBulkText('');
    }
    setBulkReport(reports);
    setIsCreating(false);
  };

  const handleExportStudentsJson = () => {
    const exportData = students.map((s) => ({
      username: s.username,
      fullName: s.fullName,
      className: s.className,
      note: s.note,
      active: s.active,
      allowedSubjects: normalizeAllowedSubjects(s.allowedSubjects, true),
      createdAt: s.createdAt,
    }));
    downloadTextFile(
      'danh-sach-hoc-sinh-vsat.json',
      JSON.stringify(exportData, null, 2),
      'application/json;charset=utf-8'
    );
  };

  const handleToggleActive = async (student: StudentAccount) => {
    setActionBusyUid(student.uid);
    setFormError(null);
    try {
      await updateStudentAccountByAdmin(student.uid, {
        fullName: student.fullName,
        className: student.className,
        note: student.note,
        active: !student.active,
        allowedSubjects: normalizeAllowedSubjects(student.allowedSubjects, true),
      });
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : 'Không thể cập nhật trạng thái tài khoản.'
      );
    } finally {
      setActionBusyUid(null);
    }
  };

  const handleDeleteStudent = async (student: StudentAccount) => {
    setActionBusyUid(student.uid);
    setFormError(null);
    try {
      await deleteStudentAccountByAdmin(student.uid);
      markStudentUsernameDeleted(student.username);
      if (selectedStudent?.uid === student.uid) {
        setSelectedStudent(null);
      }
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : 'Không thể xóa tài khoản học sinh.'
      );
    } finally {
      setActionBusyUid(null);
    }
  };

  const startEdit = (student: StudentAccount) => {
    setEditingStudent(student);
    setEditFullName(student.fullName);
    setEditClassName(student.className);
    setEditNote(student.note);
    setEditAllowedSubjects(normalizeAllowedSubjects(student.allowedSubjects, true));
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingStudent) return;
    if (editAllowedSubjects.length === 0) {
      setFormError('Vui lòng chọn ít nhất 1 môn thi cho tài khoản học sinh.');
      return;
    }
    setIsUpdating(true);
    try {
      await updateStudentAccountByAdmin(editingStudent.uid, {
        fullName: editFullName,
        className: editClassName,
        note: editNote,
        active: editingStudent.active,
        allowedSubjects: editAllowedSubjects,
      });
      setEditingStudent(null);
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : 'Không thể cập nhật thông tin học sinh.'
      );
    } finally {
      setIsUpdating(false);
    }
  };

  const selectedStudentAttempts = selectedStudent
    ? attemptsByUser.get(selectedStudent.uid) ?? []
    : [];

  return (
    <main className="max-w-[1280px] mx-auto px-4 sm:px-6 py-10 space-y-8">
      {/* Header & Summary Stats */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1">
          <p className="text-xs font-semibold text-[#1D4ED8] uppercase tracking-wider">
            Khu vực quản trị giáo viên
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">
            Quản lý tài khoản học sinh
          </h1>
          <p className="text-sm text-slate-600 max-w-2xl">
            Tạo tên đăng nhập &amp; mật khẩu cho học sinh, khóa/mở khóa quyền vào thi theo thời gian
            thực và theo dõi chi tiết kết quả làm bài của từng em.
          </p>
        </div>

        <div className="grid grid-cols-3 gap-4 bg-white border border-slate-200 rounded-xl px-5 py-3 text-center">
          <div>
            <div className="text-lg font-bold text-slate-900 font-mono-tabular">
              {students.length}
            </div>
            <div className="text-xs text-slate-500">Tổng học sinh</div>
          </div>
          <div className="pl-4 border-l border-slate-100">
            <div className="text-lg font-bold text-emerald-700 font-mono-tabular">
              {activeCount}
            </div>
            <div className="text-xs text-slate-500">Đang mở</div>
          </div>
          <div className="pl-4 border-l border-slate-100">
            <div className="text-lg font-bold text-[#1D4ED8] font-mono-tabular">
              {allAttempts.length}
            </div>
            <div className="text-xs text-slate-500">Bài đã nộp</div>
          </div>
        </div>
      </div>

      {/* Firebase Email/Password Provider Setup Guide (shown on error or toggle) */}
      {showProviderSetupHelp && (
        <section className="bg-amber-50 border border-amber-300 rounded-xl p-5 space-y-3">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
              <div className="space-y-1 text-sm text-amber-950">
                <h2 className="font-bold">
                  Cần bật phương thức Email/Password trong Firebase Console (1 lần duy nhất)
                </h2>
                <p>
                  Mặc định hệ thống chỉ bật sẵn Google Sign-In. Để tạo và cho học sinh đăng nhập
                  bằng tên đăng nhập + mật khẩu, bạn thực hiện 3 bước nhanh sau:
                </p>
                <ol className="list-decimal pl-5 space-y-1 pt-1 text-amber-900">
                  <li>
                    Mở mục <strong>Authentication → Sign-in method</strong> của dự án Firebase.
                  </li>
                  <li>
                    Nhấn <strong>Add new provider → Email/Password</strong>.
                  </li>
                  <li>
                    Gạt bật <strong>Email/Password</strong> và nhấn <strong>Save</strong>, sau đó
                    quay lại đây bấm Tạo tài khoản.
                  </li>
                </ol>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setShowProviderSetupHelp(false)}
              className="p-1 text-amber-700 hover:text-amber-950 cursor-pointer"
              aria-label="Đóng hướng dẫn"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="pl-7">
            <a
              href={firebaseAuthConsoleUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-amber-700 hover:bg-amber-800 rounded-lg transition-colors"
            >
              Mở Firebase Authentication Console
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>
        </section>
      )}

      {/* Create Student Account Section */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-blue-50 text-[#1D4ED8] flex items-center justify-center">
              <UserPlus className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Cấp tài khoản học sinh mới
              </h2>
              <p className="text-xs text-slate-500">
                Mật khẩu được mã hóa an toàn trên Firebase Auth và không lưu dạng văn bản thô trong
                cơ sở dữ liệu.
              </p>
            </div>
          </div>

          <div className="inline-flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg text-xs">
            <button
              type="button"
              onClick={() => {
                setCreateMode('single');
                setFormError(null);
                setRestoreSuccessMsg(null);
              }}
              className={`px-3 py-1.5 rounded-md font-semibold cursor-pointer transition-colors whitespace-nowrap ${
                createMode === 'single'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Tạo từng học sinh
            </button>
            <button
              type="button"
              onClick={() => {
                setCreateMode('bulk');
                setFormError(null);
                setRestoreSuccessMsg(null);
              }}
              className={`px-3 py-1.5 rounded-md font-semibold cursor-pointer transition-colors whitespace-nowrap ${
                createMode === 'bulk'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Tạo hàng loạt (cả lớp)
            </button>
            <button
              type="button"
              onClick={() => {
                setCreateMode('restore');
                setFormError(null);
                setRestoreSuccessMsg(null);
              }}
              className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-md font-semibold cursor-pointer transition-colors whitespace-nowrap ${
                createMode === 'restore'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Khôi phục tài khoản cũ
            </button>
          </div>
        </div>

        {formError && (
          <div className="p-3.5 rounded-lg bg-red-50 border border-red-200 flex items-start gap-2.5 text-sm text-red-800">
            <AlertTriangle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
            <span>{formError}</span>
          </div>
        )}

        {restoreSuccessMsg && (
          <div className="p-3.5 rounded-lg bg-emerald-50 border border-emerald-200 flex items-start gap-2.5 text-sm text-emerald-900">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
            <span>{restoreSuccessMsg}</span>
          </div>
        )}

        {createMode === 'single' ? (
          <form onSubmit={(e) => void handleSingleCreate(e)} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-4">
              <div className="lg:col-span-3">
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Tên đăng nhập *
                </label>
                <input
                  type="text"
                  required
                  maxLength={40}
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="vd: an12a1"
                  className="w-full h-10 px-3 rounded-lg border border-slate-300 font-mono-tabular text-sm focus:border-[#1D4ED8] focus:outline-none"
                />
              </div>

              <div className="lg:col-span-3">
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Mật khẩu (tối thiểu 6 ký tự) *
                </label>
                <div className="flex items-center gap-1.5">
                  <input
                    type="text"
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="flex-1 min-w-0 h-10 px-3 rounded-lg border border-slate-300 font-mono-tabular text-sm focus:border-[#1D4ED8] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setPassword(generatePassword(8))}
                    className="h-10 px-2.5 rounded-lg border border-slate-300 bg-slate-50 hover:bg-slate-100 text-slate-600 cursor-pointer shrink-0"
                    title="Tạo mật khẩu ngẫu nhiên"
                  >
                    <RefreshCw className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="lg:col-span-3">
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Họ và tên học sinh *
                </label>
                <input
                  type="text"
                  required
                  maxLength={80}
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Nguyễn Văn An"
                  className="w-full h-10 px-3 rounded-lg border border-slate-300 text-sm focus:border-[#1D4ED8] focus:outline-none"
                />
              </div>

              <div className="lg:col-span-3">
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Lớp / Nhóm
                </label>
                <input
                  type="text"
                  maxLength={50}
                  value={className}
                  onChange={(e) => setClassName(e.target.value)}
                  placeholder="12A1"
                  className="w-full h-10 px-3 rounded-lg border border-slate-300 text-sm focus:border-[#1D4ED8] focus:outline-none"
                />
              </div>
            </div>

            <SubjectMultiSelect
              label="Môn thi được cấp phép (chọn 1 hoặc nhiều môn)"
              hint="Học sinh khi đăng nhập sẽ chỉ nhìn thấy và vào thi được các môn đã chọn."
              selected={allowedSubjects}
              onChange={setAllowedSubjects}
            />

            <div className="flex flex-wrap items-end justify-between gap-4">
              <div className="flex-1 min-w-[240px]">
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Ghi chú của giáo viên (tùy chọn)
                </label>
                <input
                  type="text"
                  maxLength={200}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Ví dụ: Học sinh đội tuyển, thi ca 1..."
                  className="w-full h-10 px-3 rounded-lg border border-slate-300 text-sm focus:border-[#1D4ED8] focus:outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={isCreating || allowedSubjects.length === 0}
                className="inline-flex items-center gap-2 h-10 px-5 text-sm font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
              >
                <UserPlus className="w-4 h-4" />
                {isCreating ? 'Đang tạo tài khoản...' : 'Tạo tài khoản học sinh'}
              </button>
            </div>
          </form>
        ) : createMode === 'bulk' ? (
          <div className="space-y-4">
            <SubjectMultiSelect
              label="Môn thi mặc định cho danh sách (chọn 1 hoặc nhiều môn)"
              hint="Có thể ghi đè riêng cho từng học sinh ở cột thứ 5 (ví dụ: toan+ly, ly, toan+ly+hoa)."
              selected={bulkSubjects}
              onChange={setBulkSubjects}
            />

            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
              <span>
                Mỗi dòng 1 học sinh theo định dạng:{' '}
                <strong className="font-mono-tabular text-slate-900">
                  tên_đăng_nhập, Họ và tên, Lớp, mật_khẩu, môn_thi
                </strong>{' '}
                (mật khẩu &amp; môn thi là tùy chọn).
              </span>
              <button
                type="button"
                onClick={() =>
                  setBulkText(
                    'an12a1, Nguyễn Văn An, 12A1, vsat2026, toan+ly\nbinh12a1, Trần Thị Bình, 12A1, vsat2026, toan+hoa\ncuong12a2, Lê Minh Cường, 12A2'
                  )
                }
                className="font-semibold text-[#1D4ED8] hover:underline cursor-pointer"
              >
                Chèn danh sách mẫu
              </button>
            </div>

            <textarea
              rows={5}
              value={bulkText}
              onChange={(e) => setBulkText(e.target.value)}
              placeholder="an12a1, Nguyễn Văn An, 12A1, 123456, toan+ly&#10;binh12a1, Trần Thị Bình, 12A1, 123456"
              className="w-full p-3.5 rounded-lg border border-slate-300 font-mono text-sm focus:border-[#1D4ED8] focus:outline-none"
            />

            {bulkReport.length > 0 && (
              <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900 space-y-1">
                {bulkReport.map((msg, idx) => (
                  <div key={idx}>{msg}</div>
                ))}
              </div>
            )}

            <div className="flex justify-end">
              <button
                type="button"
                disabled={isCreating || bulkSubjects.length === 0}
                onClick={() => void handleBulkCreate()}
                className="inline-flex items-center gap-2 h-10 px-5 text-sm font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
              >
                <Users className="w-4 h-4" />
                {isCreating ? 'Đang tạo hàng loạt...' : 'Tạo danh sách học sinh'}
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={(e) => void handleRestoreStudent(e)} className="space-y-4">
            <p className="text-xs text-slate-600">
              Dùng khi một tài khoản học sinh đã từng được tạo trước đây (ví dụ:{' '}
              <strong className="font-mono-tabular text-slate-900">khoi12</strong>) nhưng chưa hiện
              trong danh sách sau khi cập nhật web. Tài khoản sẽ giữ nguyên mật khẩu cũ.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Tên đăng nhập cũ *
                </label>
                <input
                  type="text"
                  required
                  maxLength={40}
                  value={restoreUsername}
                  onChange={(e) => setRestoreUsername(e.target.value)}
                  placeholder="vd: khoi12"
                  className="w-full h-10 px-3 rounded-lg border border-slate-300 font-mono-tabular text-sm focus:border-[#1D4ED8] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Họ và tên (tùy chọn)
                </label>
                <input
                  type="text"
                  maxLength={80}
                  value={restoreFullName}
                  onChange={(e) => setRestoreFullName(e.target.value)}
                  placeholder="Để trống sẽ lấy theo tên đăng nhập"
                  className="w-full h-10 px-3 rounded-lg border border-slate-300 text-sm focus:border-[#1D4ED8] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Lớp / Nhóm (tùy chọn)
                </label>
                <input
                  type="text"
                  maxLength={50}
                  value={restoreClassName}
                  onChange={(e) => setRestoreClassName(e.target.value)}
                  placeholder="12A1"
                  className="w-full h-10 px-3 rounded-lg border border-slate-300 text-sm focus:border-[#1D4ED8] focus:outline-none"
                />
              </div>
            </div>

            <SubjectMultiSelect
              label="Môn thi được cấp phép (chọn 1 hoặc nhiều môn)"
              selected={restoreSubjects}
              onChange={setRestoreSubjects}
            />

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={isCreating || restoreSubjects.length === 0}
                className="inline-flex items-center gap-2 h-10 px-5 text-sm font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                {isCreating ? 'Đang khôi phục...' : 'Khôi phục vào danh sách'}
              </button>
            </div>
          </form>
        )}

        {/* Newly Created Credentials Copy Panel (Session-only memory) */}
        {recentCreated.length > 0 && (
          <div className="p-4 rounded-xl bg-emerald-50/70 border border-emerald-200 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm font-semibold text-emerald-900">
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                <span>
                  Tài khoản vừa tạo ({recentCreated.length}) — Hãy sao chép gửi cho học sinh trước
                  khi rời trang
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const siteUrl = `${window.location.origin}${window.location.pathname}`;
                    const text = [
                      `Link thi WEB V-SAT: ${siteUrl}`,
                      ...recentCreated.map(
                        (c) =>
                          `- ${c.fullName}${c.className ? ` (${c.className})` : ''}: TK "${c.username}" | MK "${c.password}" | Môn: ${formatAllowedSubjects(c.allowedSubjects)}`
                      ),
                    ].join('\n');
                    void copyText('all-recent', text);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-emerald-900 bg-white border border-emerald-300 hover:bg-emerald-50 rounded-lg cursor-pointer"
                >
                  {copiedKey === 'all-recent' ? (
                    <>
                      <Check className="w-3.5 h-3.5" />
                      Đã sao chép tất cả
                    </>
                  ) : (
                    <>
                      <ClipboardCopy className="w-3.5 h-3.5" />
                      Sao chép tất cả
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => setRecentCreated([])}
                  className="p-1 text-emerald-700 hover:text-emerald-950 cursor-pointer"
                  title="Ẩn danh sách tạm"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
              {recentCreated.map((cred, idx) => {
                const key = `${cred.username}-${idx}`;
                return (
                  <div
                    key={key}
                    className="p-3 rounded-lg bg-white border border-emerald-200 flex items-center justify-between gap-3 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="font-semibold text-slate-900 truncate">
                        {cred.fullName} {cred.className ? `(${cred.className})` : ''}
                      </div>
                      <div className="font-mono-tabular text-slate-700 mt-0.5">
                        TK: <strong>{cred.username}</strong> · MK:{' '}
                        <strong className="text-[#1D4ED8]">{cred.password}</strong>
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        Môn thi: {formatAllowedSubjects(cred.allowedSubjects)}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        const siteUrl = `${window.location.origin}${window.location.pathname}`;
                        void copyText(
                          key,
                          `Tài khoản WEB V-SAT (${cred.fullName}):\nLink: ${siteUrl}\nTên đăng nhập: ${cred.username}\nMật khẩu: ${cred.password}\nMôn thi: ${formatAllowedSubjects(cred.allowedSubjects)}`
                        );
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold shrink-0 cursor-pointer"
                    >
                      {copiedKey === key ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-600" />
                          Đã chép
                        </>
                      ) : (
                        <>
                          <ClipboardCopy className="w-3.5 h-3.5" />
                          Chép
                        </>
                      )}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </section>

      {/* Student Directory Table */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="p-5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-base font-bold text-slate-900">
            Danh sách học sinh ({filteredStudents.length})
          </h2>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Tìm họ tên, tài khoản..."
                className="h-9 pl-9 pr-3 rounded-lg border border-slate-300 text-sm focus:border-[#1D4ED8] focus:outline-none w-52"
              />
            </div>

            {classList.length > 0 && (
              <select
                value={classFilter}
                onChange={(e) => setClassFilter(e.target.value)}
                className="h-9 px-3 rounded-lg border border-slate-300 bg-white text-sm text-slate-700 focus:border-[#1D4ED8] focus:outline-none"
              >
                <option value="all">Tất cả lớp</option>
                {classList.map((cls) => (
                  <option key={cls} value={cls}>
                    Lớp {cls}
                  </option>
                ))}
              </select>
            )}

            <select
              value={subjectFilter}
              onChange={(e) => setSubjectFilter(e.target.value as 'all' | ExamSubject)}
              className="h-9 px-3 rounded-lg border border-slate-300 bg-white text-sm text-slate-700 focus:border-[#1D4ED8] focus:outline-none"
            >
              <option value="all">Tất cả môn thi</option>
              {SUBJECT_ORDER.map((subjId) => (
                <option key={subjId} value={subjId}>
                  {SUBJECT_META[subjId].fullLabel}
                </option>
              ))}
            </select>

            <select
              value={statusFilter}
              onChange={(e) =>
                setStatusFilter(e.target.value as 'all' | 'active' | 'locked')
              }
              className="h-9 px-3 rounded-lg border border-slate-300 bg-white text-sm text-slate-700 focus:border-[#1D4ED8] focus:outline-none"
            >
              <option value="all">Tất cả trạng thái</option>
              <option value="active">Đang hoạt động</option>
              <option value="locked">Đã khóa</option>
            </select>

            {students.length > 0 && (
              <button
                type="button"
                onClick={handleExportStudentsJson}
                className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 whitespace-nowrap cursor-pointer"
                title="Sao lưu danh sách học sinh ra file JSON"
              >
                <Download className="w-3.5 h-3.5" />
                Sao lưu (.JSON)
              </button>
            )}
          </div>
        </div>

        {filteredStudents.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <p className="text-sm font-medium text-slate-700">
              {students.length === 0
                ? 'Chưa có tài khoản học sinh nào được tạo.'
                : 'Không tìm thấy học sinh phù hợp bộ lọc.'}
            </p>
            <p className="text-xs text-slate-500">
              Hãy dùng biểu mẫu phía trên để tạo tài khoản đầu tiên cho học sinh của bạn.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-5">Học sinh</th>
                  <th className="py-3 px-4 whitespace-nowrap">Tên đăng nhập</th>
                  <th className="py-3 px-4 whitespace-nowrap">Lớp</th>
                  <th className="py-3 px-4 whitespace-nowrap">Môn thi</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">Số bài nộp</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">Điểm cao nhất</th>
                  <th className="py-3 px-4 whitespace-nowrap">Trạng thái</th>
                  <th className="py-3 px-5 text-right whitespace-nowrap">Quản lý</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filteredStudents.map((stu) => {
                  const stuAttempts = attemptsByUser.get(stu.uid) ?? [];
                  const bestScore =
                    stuAttempts.length > 0
                      ? Math.max(...stuAttempts.map((a) => a.result.totalScore))
                      : null;
                  const isBusy = actionBusyUid === stu.uid;

                  return (
                    <tr key={stu.uid} className="hover:bg-slate-50/60 transition-colors">
                      <td className="py-3.5 px-5">
                        <div className="font-semibold text-slate-900">{stu.fullName}</div>
                        {stu.note && (
                          <div className="text-xs text-slate-500 truncate max-w-[220px]">
                            {stu.note}
                          </div>
                        )}
                      </td>
                      <td className="py-3.5 px-4 font-mono-tabular text-slate-700 whitespace-nowrap">
                        <div>{stu.username}</div>
                        {stu.uid.startsWith('username_') && (
                          <div className="text-[11px] font-sans text-slate-500">
                            Đã khôi phục · Dùng mật khẩu cũ
                          </div>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-slate-700 whitespace-nowrap">
                        {stu.className || '—'}
                      </td>
                      <td className="py-3.5 px-4 text-xs text-slate-700 whitespace-nowrap">
                        {formatAllowedSubjects(stu.allowedSubjects)}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono-tabular text-slate-700 whitespace-nowrap">
                        {stuAttempts.length}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono-tabular font-semibold text-[#1D4ED8] whitespace-nowrap">
                        {bestScore !== null ? `${formatScore(bestScore)}/150` : '—'}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap text-xs font-semibold">
                        <span
                          className={
                            stu.active ? 'text-emerald-700' : 'text-red-700'
                          }
                        >
                          {stu.active ? 'Đang hoạt động' : 'Đã khóa'}
                        </span>
                      </td>
                      <td className="py-3.5 px-5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => setSelectedStudent(stu)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-[#1D4ED8] hover:bg-blue-50 rounded-md cursor-pointer"
                            title="Xem lịch sử bài làm của học sinh này"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            Bài thi
                          </button>
                          <button
                            type="button"
                            onClick={() => startEdit(stu)}
                            className="p-1.5 text-slate-600 hover:bg-slate-100 rounded-md cursor-pointer"
                            title="Chỉnh sửa thông tin"
                          >
                            <PencilLine className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleToggleActive(stu)}
                            className={`p-1.5 rounded-md cursor-pointer disabled:opacity-50 ${
                              stu.active
                                ? 'text-amber-700 hover:bg-amber-50'
                                : 'text-emerald-700 hover:bg-emerald-50'
                            }`}
                            title={stu.active ? 'Khóa tài khoản' : 'Mở khóa tài khoản'}
                          >
                            {stu.active ? (
                              <Lock className="w-3.5 h-3.5" />
                            ) : (
                              <Unlock className="w-3.5 h-3.5" />
                            )}
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleDeleteStudent(stu)}
                            className="p-1.5 text-red-600 hover:bg-red-50 rounded-md cursor-pointer disabled:opacity-50"
                            title="Xóa quyền truy cập học sinh"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Selected Student Attempt History Panel */}
      {selectedStudent && (
        <section className="bg-white border border-blue-200 rounded-xl overflow-hidden">
          <div className="px-6 py-4 bg-blue-50/60 border-b border-blue-200 flex items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Kết quả thi của {selectedStudent.fullName}{' '}
                {selectedStudent.className ? `(${selectedStudent.className})` : ''}
              </h2>
              <p className="text-xs text-slate-600 font-mono-tabular">
                Tài khoản: {selectedStudent.username} · {selectedStudentAttempts.length} lượt nộp
              </p>
            </div>
            <button
              type="button"
              onClick={() => setSelectedStudent(null)}
              className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-white rounded-lg cursor-pointer"
              aria-label="Đóng bảng điểm học sinh"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {selectedStudentAttempts.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">
              Học sinh này chưa nộp bài thi nào.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-600">
                    <th className="py-3 px-6">Đề thi</th>
                    <th className="py-3 px-4 whitespace-nowrap">Thời gian nộp</th>
                    <th className="py-3 px-4 text-right whitespace-nowrap">P.I / P.II / P.III / P.IV</th>
                    <th className="py-3 px-4 text-right whitespace-nowrap">Tổng điểm</th>
                    <th className="py-3 px-6 text-right whitespace-nowrap">Chi tiết</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {selectedStudentAttempts.map((att) => (
                    <tr key={att.id} className="hover:bg-slate-50/60">
                      <td className="py-3.5 px-6">
                        <div className="font-semibold text-slate-900">{att.examTitle}</div>
                        <div className="text-xs text-slate-500 font-mono-tabular">
                          {att.examCode}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-xs text-slate-600 font-mono-tabular whitespace-nowrap">
                        {new Date(att.submittedAt).toLocaleString('vi-VN')}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono-tabular text-xs text-slate-700 whitespace-nowrap">
                        {formatScore(att.result.partScores.part1.earned)} /{' '}
                        {formatScore(att.result.partScores.part2.earned)} /{' '}
                        {formatScore(att.result.partScores.part3.earned)} /{' '}
                        {formatScore(att.result.partScores.part4.earned)}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono-tabular font-bold text-[#1D4ED8] whitespace-nowrap">
                        {formatScore(att.result.totalScore)}/{att.result.maxScore}
                      </td>
                      <td className="py-3.5 px-6 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => onInspectAttempt(att)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-[#1D4ED8] hover:bg-blue-50 rounded-md cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          Xem bài làm
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {/* Edit Student Modal */}
      {editingStudent && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-[2px] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white border border-slate-200 rounded-2xl max-w-md w-full p-6 shadow-xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-slate-900">
                Chỉnh sửa học sinh ({editingStudent.username})
              </h3>
              <button
                type="button"
                onClick={() => setEditingStudent(null)}
                className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={(e) => void handleSaveEdit(e)} className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Họ và tên
                </label>
                <input
                  type="text"
                  required
                  maxLength={80}
                  value={editFullName}
                  onChange={(e) => setEditFullName(e.target.value)}
                  className="w-full h-10 px-3 rounded-lg border border-slate-300 text-sm focus:border-[#1D4ED8] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Lớp / Nhóm
                </label>
                <input
                  type="text"
                  maxLength={50}
                  value={editClassName}
                  onChange={(e) => setEditClassName(e.target.value)}
                  className="w-full h-10 px-3 rounded-lg border border-slate-300 text-sm focus:border-[#1D4ED8] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Ghi chú
                </label>
                <input
                  type="text"
                  maxLength={200}
                  value={editNote}
                  onChange={(e) => setEditNote(e.target.value)}
                  className="w-full h-10 px-3 rounded-lg border border-slate-300 text-sm focus:border-[#1D4ED8] focus:outline-none"
                />
              </div>

              <SubjectMultiSelect
                label="Môn thi được cấp phép"
                selected={editAllowedSubjects}
                onChange={setEditAllowedSubjects}
              />

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingStudent(null)}
                  className="px-4 py-2 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={isUpdating || editAllowedSubjects.length === 0}
                  className="px-4 py-2 text-sm font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:opacity-60 rounded-lg cursor-pointer"
                >
                  {isUpdating ? 'Đang lưu...' : 'Lưu thay đổi'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </main>
  );
};
