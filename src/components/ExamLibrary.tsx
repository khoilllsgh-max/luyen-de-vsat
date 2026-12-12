import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Atom,
  Calculator,
  Calendar,
  Check,
  Clock,
  Download,
  FileUp,
  FlaskConical,
  Globe,
  Lock,
  LogIn,
  PencilLine,
  Play,
  Share2,
  Trash2,
  Upload,
} from 'lucide-react';
import { ExamSubject, Part1ScoringMode, VsatExam } from '../types/exam';
import { downloadTextFile } from '../utils/examParser';
import { formatExamDateTime, getExamScheduleState } from '../utils/examSchedule';
import {
  formatAllowedSubjects,
  getExamSubject,
  normalizeAllowedSubjects,
  SUBJECT_META,
  SUBJECT_ORDER,
} from '../utils/subjects';

interface ExamLibraryProps {
  exams: VsatExam[];
  enteredSubject: ExamSubject | null;
  allowedSubjects?: ExamSubject[];
  onEnterSubject: (subject: ExamSubject) => void;
  onBackToSubjects: () => void;
  currentUserId?: string | null;
  isSignedIn?: boolean;
  isAdmin?: boolean;
  isStudent?: boolean;
  onRequireSignIn?: () => void;
  scoringMode: Part1ScoringMode;
  onScoringModeChange: (mode: Part1ScoringMode) => void;
  onStartExam: (exam: VsatExam) => void;
  onEditExam: (exam: VsatExam) => void;
  onDeleteExam: (exam: VsatExam) => Promise<void> | void;
  onRestoreExamBank?: (exams: VsatExam[]) => Promise<number> | number;
  onOpenImport: () => void;
}

type LibraryFilter = 'all' | 'community' | 'mine';

const SUBJECT_ICONS: Record<ExamSubject, React.FC<{ className?: string }>> = {
  toan: Calculator,
  ly: Atom,
  hoa: FlaskConical,
};

export const ExamLibrary: React.FC<ExamLibraryProps> = ({
  exams,
  enteredSubject,
  allowedSubjects,
  onEnterSubject,
  onBackToSubjects,
  currentUserId,
  isSignedIn = false,
  isAdmin = false,
  isStudent = false,
  onRequireSignIn,
  scoringMode,
  onScoringModeChange,
  onStartExam,
  onEditExam,
  onDeleteExam,
  onRestoreExamBank,
  onOpenImport,
}) => {
  const [filter, setFilter] = useState<LibraryFilter>('all');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [restoreNotice, setRestoreNotice] = useState<string | null>(null);
  const [isRestoringBank, setIsRestoringBank] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const restoreBankInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const timer = window.setInterval(() => setNowMs(Date.now()), 30_000);
    return () => window.clearInterval(timer);
  }, []);

  const visibleSubjects = useMemo(
    () => normalizeAllowedSubjects(allowedSubjects, true),
    [allowedSubjects]
  );

  const activeSubject: ExamSubject =
    enteredSubject && visibleSubjects.includes(enteredSubject)
      ? enteredSubject
      : visibleSubjects[0];
  const activeSubjectMeta = SUBJECT_META[activeSubject];

  const subjectCounts = useMemo(() => {
    const map: Record<ExamSubject, number> = { toan: 0, ly: 0, hoa: 0 };
    for (const ex of exams) {
      map[getExamSubject(ex)] += 1;
    }
    return map;
  }, [exams]);

  const subjectExams = useMemo(
    () => exams.filter((e) => getExamSubject(e) === activeSubject),
    [exams, activeSubject]
  );

  const filteredExams = useMemo(() => {
    if (filter === 'all') return subjectExams;
    if (filter === 'community') return subjectExams.filter((e) => e.isCloud && e.visibility === 'public');
    return subjectExams.filter(
      (e) =>
        (e.isCloud && currentUserId && e.authorId === currentUserId) ||
        (!e.isCloud && e.isCustom)
    );
  }, [subjectExams, filter, currentUserId]);

  const counts = useMemo(() => {
    const community = subjectExams.filter((e) => e.isCloud && e.visibility === 'public').length;
    const mine = subjectExams.filter(
      (e) =>
        (e.isCloud && currentUserId && e.authorId === currentUserId) ||
        (!e.isCloud && e.isCustom)
    ).length;
    return { all: subjectExams.length, community, mine };
  }, [subjectExams, currentUserId]);

  const teacherUploadedExams = useMemo(
    () => exams.filter((e) => e.isCustom || e.isCloud),
    [exams]
  );

  const handleExportJson = (exam: VsatExam) => {
    downloadTextFile(
      `${exam.code || 'de-vsat'}.json`,
      JSON.stringify(exam, null, 2),
      'application/json;charset=utf-8'
    );
  };

  const handleBackupExamBank = () => {
    const listToExport = teacherUploadedExams.length > 0 ? teacherUploadedExams : exams;
    downloadTextFile(
      `sao-luu-kho-de-vsat-${new Date().toISOString().slice(0, 10)}.json`,
      JSON.stringify(listToExport, null, 2),
      'application/json;charset=utf-8'
    );
  };

  const handleRestoreBankFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !onRestoreExamBank) return;

    setRestoreNotice(null);
    setIsRestoringBank(true);
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const list: VsatExam[] = Array.isArray(parsed) ? parsed : [parsed];
      const valid = list.filter(
        (item) =>
          item &&
          typeof item === 'object' &&
          typeof item.title === 'string' &&
          (Array.isArray(item.part1) ||
            Array.isArray(item.part2) ||
            Array.isArray(item.part3) ||
            Array.isArray(item.part4))
      );
      if (valid.length === 0) {
        setRestoreNotice('Tệp JSON không chứa bộ đề V-SAT hợp lệ.');
        return;
      }
      await onRestoreExamBank(valid);
    } catch {
      setRestoreNotice('Không thể đọc tệp sao lưu JSON. Vui lòng kiểm tra lại tệp.');
    } finally {
      setIsRestoringBank(false);
    }
  };

  const handleShareLink = async (exam: VsatExam) => {
    const shareUrl = `${window.location.origin}/luyen-thi-vsat?exam=${encodeURIComponent(
      exam.id
    )}`;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedId(exam.id);
      window.setTimeout(() => setCopiedId((prev) => (prev === exam.id ? null : prev)), 2500);
    } catch {
      const input = document.createElement('input');
      input.value = shareUrl;
      document.body.appendChild(input);
      input.select();
      document.execCommand('copy');
      document.body.removeChild(input);
      setCopiedId(exam.id);
      window.setTimeout(() => setCopiedId((prev) => (prev === exam.id ? null : prev)), 2500);
    }
  };

  // Minimalist Homepage: Show only permitted subjects
  if (!enteredSubject) {
    const gridClass =
      visibleSubjects.length === 1
        ? 'grid grid-cols-1 max-w-sm mx-auto gap-5'
        : visibleSubjects.length === 2
        ? 'grid grid-cols-1 sm:grid-cols-2 max-w-2xl mx-auto gap-5'
        : 'grid grid-cols-1 sm:grid-cols-3 gap-5';

    return (
      <main className="max-w-[960px] mx-auto px-4 sm:px-6 py-16 sm:py-24">
        <div className="text-center space-y-2 mb-10 sm:mb-12">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            Chọn môn thi
          </h1>
          <p className="text-sm sm:text-base text-slate-500">
            Kỳ thi V-SAT · 25 câu · Thang điểm 150
          </p>
          {isStudent && visibleSubjects.length < SUBJECT_ORDER.length && (
            <p className="text-xs text-slate-500">
              Môn thi được giáo viên cấp quyền: {formatAllowedSubjects(visibleSubjects)}
            </p>
          )}
          {!isSignedIn && (
            <div className="pt-3 flex flex-col sm:flex-row items-center justify-center gap-2.5">
              <span className="text-xs sm:text-sm text-slate-600">
                Chỉ tài khoản đã đăng nhập (học sinh hoặc giáo viên) mới có thể vào phòng thi.
              </span>
              {onRequireSignIn && (
                <button
                  type="button"
                  onClick={onRequireSignIn}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-lg transition-colors cursor-pointer"
                >
                  <LogIn className="w-3.5 h-3.5" />
                  Đăng nhập ngay
                </button>
              )}
            </div>
          )}
        </div>

        <div className={gridClass}>
          {visibleSubjects.map((subjId) => {
            const meta = SUBJECT_META[subjId];
            const Icon = SUBJECT_ICONS[subjId];
            const examCount = subjectCounts[subjId];

            return (
              <button
                key={subjId}
                type="button"
                onClick={() => {
                  setFilter('all');
                  onEnterSubject(subjId);
                }}
                className="group text-left bg-white border border-slate-200 hover:border-[#1D4ED8] hover:shadow-sm rounded-xl p-7 transition-all duration-150 cursor-pointer flex flex-col justify-between gap-7 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8]"
              >
                <div className="w-12 h-12 rounded-xl bg-slate-100 text-slate-700 group-hover:bg-[#1D4ED8] group-hover:text-white transition-colors flex items-center justify-center">
                  <Icon className="w-6 h-6" />
                </div>

                <div className="space-y-1">
                  <h2 className="text-xl font-bold text-slate-900">{meta.label}</h2>
                  <p className="text-sm text-slate-500 font-mono-tabular">
                    {meta.defaultDuration} phút · {examCount} đề thi
                  </p>
                </div>

                <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#1D4ED8]">
                  <span>Vào chọn đề</span>
                  <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
                </span>
              </button>
            );
          })}
        </div>
      </main>
    );
  }

  return (
    <main className="max-w-[1200px] mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-6">
      {/* Subject Header Bar */}
      <section className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-slate-200">
        <div className="space-y-1">
          <button
            type="button"
            onClick={onBackToSubjects}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-slate-900 transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>{visibleSubjects.length > 1 ? 'Chọn môn khác' : 'Quay lại trang chủ'}</span>
          </button>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            {activeSubjectMeta.fullLabel}
          </h1>
          <p className="text-sm text-slate-500 font-mono-tabular">
            {filteredExams.length} bộ đề · {activeSubjectMeta.defaultDuration} phút · 25 câu · 150 điểm
          </p>
        </div>

        {/* Quick Subject Switcher (only shown when > 1 permitted subject) */}
        {visibleSubjects.length > 1 && (
          <div className="inline-flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg">
            {visibleSubjects.map((subjId) => (
              <button
                key={subjId}
                type="button"
                onClick={() => {
                  setFilter('all');
                  onEnterSubject(subjId);
                }}
                className={`px-3.5 py-1.5 text-xs sm:text-sm font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  activeSubject === subjId
                    ? 'bg-white text-[#1D4ED8] shadow-xs font-semibold'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {SUBJECT_META[subjId].label}
              </button>
            ))}
          </div>
        )}
      </section>

      {/* Toolbar: Filter Tabs + Scoring Scale + Teacher Actions */}
      <section className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Filter Tabs */}
          <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg w-fit overflow-x-auto max-w-full">
            {(
              [
                { id: 'all', label: `Tất cả (${counts.all})` },
                { id: 'community', label: `Cộng đồng (${counts.community})` },
                ...(!isStudent ? [{ id: 'mine' as const, label: `Của tôi (${counts.mine})` }] : []),
              ] as Array<{ id: LibraryFilter; label: string }>
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={`px-3 py-1.5 text-xs sm:text-sm font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  filter === tab.id
                    ? 'bg-white text-slate-900 shadow-xs font-semibold'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Compact Part 1 Scoring Mode Switch */}
            <div
              className="inline-flex items-center gap-1 p-1 bg-white border border-slate-200 rounded-lg text-xs"
              title="Thang điểm Phần I (Đúng/Sai)"
            >
              <button
                type="button"
                onClick={() => onScoringModeChange('vsat_1236')}
                className={`px-2.5 py-1 rounded-md font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  scoringMode === 'vsat_1236'
                    ? 'bg-blue-50 text-[#1D4ED8] font-semibold'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                P.I: 1-2-3-6đ
              </button>
              <button
                type="button"
                onClick={() => onScoringModeChange('gdpt_percent')}
                className={`px-2.5 py-1 rounded-md font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  scoringMode === 'gdpt_percent'
                    ? 'bg-blue-50 text-[#1D4ED8] font-semibold'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                P.I: GDPT %
              </button>
            </div>

            {!isStudent && (
              <>
                {teacherUploadedExams.length > 0 && (
                  <button
                    type="button"
                    onClick={handleBackupExamBank}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg cursor-pointer whitespace-nowrap"
                    title="Tải xuống toàn bộ các đề đã nạp dưới dạng tệp JSON sao lưu"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Sao lưu ({teacherUploadedExams.length})
                  </button>
                )}
                {onRestoreExamBank && (
                  <>
                    <input
                      ref={restoreBankInputRef}
                      type="file"
                      accept=".json"
                      onChange={(e) => void handleRestoreBankFile(e)}
                      className="hidden"
                    />
                    <button
                      type="button"
                      disabled={isRestoringBank}
                      onClick={() => restoreBankInputRef.current?.click()}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 disabled:opacity-60 rounded-lg cursor-pointer whitespace-nowrap"
                      title="Khôi phục đề thi từ tệp JSON đã sao lưu"
                    >
                      <Upload className="w-3.5 h-3.5" />
                      {isRestoringBank ? 'Đang khôi phục...' : 'Khôi phục'}
                    </button>
                  </>
                )}
                <button
                  type="button"
                  onClick={onOpenImport}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                >
                  <FileUp className="w-3.5 h-3.5" />
                  Đăng đề thi
                </button>
              </>
            )}
          </div>
        </div>

        {restoreNotice && (
          <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900">
            {restoreNotice}
          </div>
        )}

        {filteredExams.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-3">
            <p className="text-base font-medium text-slate-800">
              Chưa có bộ đề nào trong mục này
            </p>
            <p className="text-sm text-slate-500">
              {isStudent
                ? 'Hiện chưa có đề thi nào cho môn này. Vui lòng chờ giáo viên đăng tải đề thi.'
                : 'Bạn có thể đăng tải file đề thi mới để chia sẻ với mọi người hoặc lưu riêng tư cho tài khoản của bạn.'}
            </p>
            {!isStudent && (
              <button
                type="button"
                onClick={onOpenImport}
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-lg transition-colors cursor-pointer"
              >
                <FileUp className="w-4 h-4" />
                Nhập file đề ngay
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {filteredExams.map((exam) => {
              const totalQ =
                exam.part1.length + exam.part2.length + exam.part3.length + exam.part4.length;
              const totalPoints = totalQ * 6;
              const isMine = Boolean(currentUserId && exam.authorId === currentUserId);
              const canDelete = !isStudent && (!exam.isCloud || isMine || isAdmin);
              const canShare = Boolean(exam.isCloud && exam.visibility === 'public');
              const schedule = getExamScheduleState(exam, nowMs);
              const hasSchedule = schedule.status !== 'always';
              const isBlockedForStudent = isStudent && !schedule.canStudentEnter;
              const examTimestampLabel = formatExamDateTime(exam.updatedAt || exam.createdAt);

              return (
                <article
                  key={exam.id}
                  className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between gap-5 hover:border-slate-300 transition-colors"
                >
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-3 text-xs text-slate-500">
                      <span className="font-mono-tabular font-medium text-slate-700">
                        {exam.code}
                      </span>
                      <span className="inline-flex items-center gap-1 truncate">
                        {exam.isCloud ? (
                          exam.visibility === 'private' ? (
                            <>
                              <Lock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                              <span>Riêng tư · {exam.authorName || 'Của bạn'}</span>
                            </>
                          ) : (
                            <>
                              <Globe className="w-3.5 h-3.5 text-[#1D4ED8] shrink-0" />
                              <span className="text-slate-700">
                                Công khai · {exam.authorName || 'Cộng đồng'}
                              </span>
                            </>
                          )
                        ) : (
                          <span>Lưu trên trình duyệt (cục bộ)</span>
                        )}
                      </span>
                    </div>

                    <h3 className="text-lg font-semibold text-slate-900 leading-snug">
                      {exam.title}
                    </h3>

                    <p className="text-sm text-slate-600">
                      {totalQ} câu · {exam.durationMinutes} phút · Tối đa {totalPoints} điểm ·{' '}
                      {exam.source}
                    </p>

                    <div className="pt-1 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 font-mono-tabular">
                      <span>
                        P.I: {exam.part1.length} câu · P.II: {exam.part2.length} câu · P.III:{' '}
                        {exam.part3.length} câu · P.IV: {exam.part4.length} câu
                      </span>
                      {examTimestampLabel && (
                        <span className="inline-flex items-center gap-1 text-slate-500">
                          <Calendar className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                          <span>Ngày đề: {examTimestampLabel}</span>
                        </span>
                      )}
                    </div>

                    {hasSchedule && (
                      <div
                        className={`mt-2 p-2.5 rounded-lg border text-xs space-y-1 ${
                          schedule.status === 'open'
                            ? 'bg-emerald-50/70 border-emerald-200 text-emerald-900'
                            : schedule.status === 'upcoming'
                              ? 'bg-amber-50/80 border-amber-200 text-amber-900'
                              : 'bg-red-50/70 border-red-200 text-red-900'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 font-semibold">
                          <span className="inline-flex items-center gap-1.5">
                            <Clock className="w-3.5 h-3.5 shrink-0" />
                            Lịch kiểm tra: {schedule.label}
                          </span>
                        </div>
                        <div className="font-mono-tabular text-[11px] flex flex-wrap items-center gap-x-3 gap-y-0.5">
                          {schedule.openLabel && <span>Mở: {schedule.openLabel}</span>}
                          {schedule.closeLabel && <span>Đóng: {schedule.closeLabel}</span>}
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
                    <button
                      type="button"
                      disabled={isBlockedForStudent}
                      onClick={() => onStartExam(exam)}
                      className={`inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                        isBlockedForStudent
                          ? 'bg-slate-200 text-slate-500 cursor-not-allowed'
                          : 'text-white bg-[#1D4ED8] hover:bg-[#1E40AF] cursor-pointer'
                      }`}
                    >
                      {!isSignedIn ? (
                        <>
                          <Lock className="w-4 h-4" />
                          Đăng nhập để thi
                        </>
                      ) : isBlockedForStudent ? (
                        <>
                          {schedule.status === 'upcoming' ? (
                            <Clock className="w-4 h-4" />
                          ) : (
                            <Lock className="w-4 h-4" />
                          )}
                          {schedule.status === 'upcoming' ? 'Chưa tới giờ thi' : 'Đã hết hạn thi'}
                        </>
                      ) : (
                        <>
                          <Play className="w-4 h-4" />
                          {!isStudent && hasSchedule && !schedule.canStudentEnter
                            ? 'Thi thử (GV)'
                            : 'Bắt đầu thi'}
                        </>
                      )}
                    </button>

                    <div className="flex items-center gap-1">
                      {canShare && (
                        <button
                          type="button"
                          onClick={() => void handleShareLink(exam)}
                          className={`inline-flex items-center gap-1.5 px-2.5 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                            copiedId === exam.id
                              ? 'text-emerald-700 bg-emerald-50'
                              : 'text-slate-700 hover:bg-slate-100'
                          }`}
                          title="Sao chép đường dẫn để chia sẻ cho nhiều người cùng làm đề này"
                        >
                          {copiedId === exam.id ? (
                            <>
                              <Check className="w-3.5 h-3.5" />
                              Đã chép link
                            </>
                          ) : (
                            <>
                              <Share2 className="w-3.5 h-3.5" />
                              Chia sẻ
                            </>
                          )}
                        </button>
                      )}
                      {!isStudent && (
                        <>
                          <button
                            type="button"
                            onClick={() => onEditExam(exam)}
                            className="inline-flex items-center gap-1.5 px-2.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                            title={
                              isMine || !exam.isCloud
                                ? 'Chỉnh sửa câu hỏi & công thức'
                                : 'Tạo bản sao để chỉnh sửa'
                            }
                          >
                            <PencilLine className="w-3.5 h-3.5" />
                            {isMine || !exam.isCloud ? 'Sửa' : 'Nhân bản'}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleExportJson(exam)}
                            className="inline-flex items-center gap-1 px-2.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                            title="Tải file JSON bộ đề"
                          >
                            <Download className="w-3.5 h-3.5" />
                            JSON
                          </button>
                        </>
                      )}
                      {canDelete && (
                        <button
                          type="button"
                          disabled={deletingId === exam.id}
                          onClick={() => {
                            setDeletingId(exam.id);
                            void Promise.resolve(onDeleteExam(exam)).finally(() => {
                              setDeletingId((prev) => (prev === exam.id ? null : prev));
                            });
                          }}
                          className="inline-flex items-center gap-1 px-2 py-2 text-xs font-medium text-red-600 hover:bg-red-50 disabled:opacity-50 rounded-lg transition-colors cursor-pointer"
                          title="Xóa đề này"
                          aria-label={`Xóa đề ${exam.title}`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </main>
  );
};
