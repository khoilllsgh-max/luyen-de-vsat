import React, { useRef, useState } from 'react';
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  Clock,
  Download,
  Globe,
  Image as ImageIcon,
  ListChecks,
  Lock,
  LogIn,
  Play,
  Save,
  Upload,
  X,
} from 'lucide-react';
import {
  ChoiceKey,
  ExamSubject,
  ExamVisibility,
  MatchLeftKey,
  MatchRightKey,
  VsatExam,
} from '../types/exam';
import {
  applyAnswerKeyToExam,
  downloadTextFile,
  extractAnswerKeyTextFromFile,
} from '../utils/examParser';
import {
  formatExamDateTime,
  fromDateTimeLocalValue,
  getExamScheduleState,
  toDateTimeLocalValue,
  validateExamSchedule,
} from '../utils/examSchedule';
import { getExamSubject, SUBJECT_META, SUBJECT_ORDER } from '../utils/subjects';
import { MathText } from './MathText';
import { QuestionImage } from './QuestionImage';
import { QuestionImageInput } from './QuestionImageInput';

interface ExamEditorProps {
  initialExam: VsatExam;
  isSignedIn: boolean;
  onSignIn: () => void;
  onSave: (
    exam: VsatExam,
    visibility: ExamVisibility,
    startAfterSave: boolean
  ) => Promise<VsatExam | void> | VsatExam | void;
}

const MATH_SNIPPETS: Array<{ label: string; snippet: string }> = [
  { label: 'Phân số', snippet: '$\\frac{a}{b}$' },
  { label: 'Căn bậc 2', snippet: '$\\sqrt{x}$' },
  { label: 'Lũy thừa', snippet: '$x^2$' },
  { label: 'Tích phân', snippet: '$\\int_{0}^{1} f(x)\\,dx$' },
  { label: 'Vectơ', snippet: '$\\overrightarrow{AB}$' },
  { label: 'Logarit', snippet: '$\\log_{a}(x)$' },
  { label: 'Giới hạn', snippet: '$\\lim_{x \\to 0}$' },
  { label: 'Hệ PT', snippet: '$\\begin{cases} x + y = 1 \\\\ x - y = 0 \\end{cases}$' },
  { label: 'Tập số thực', snippet: '$\\mathbb{R}$' },
  { label: 'Vô cực', snippet: '$+\\infty$' },
];

export const ExamEditor: React.FC<ExamEditorProps> = ({
  initialExam,
  isSignedIn,
  onSignIn,
  onSave,
}) => {
  const [draft, setDraft] = useState<VsatExam>(() => JSON.parse(JSON.stringify(initialExam)));
  const [visibility, setVisibility] = useState<ExamVisibility>(
    initialExam.visibility ?? 'public'
  );
  const [activePart, setActivePart] = useState<1 | 2 | 3 | 4>(1);
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  // Quick bulk answer key import panel
  const [showQuickAnswerPanel, setShowQuickAnswerPanel] = useState(false);
  const [quickAnswerText, setQuickAnswerText] = useState('');
  const [quickAnswerNotice, setQuickAnswerNotice] = useState<string | null>(null);
  const answerFileInputRef = useRef<HTMLInputElement>(null);

  const currentListLength =
    activePart === 1
      ? draft.part1.length
      : activePart === 2
        ? draft.part2.length
        : activePart === 3
          ? draft.part3.length
          : draft.part4.length;

  const safeIdx = Math.min(selectedIdx, Math.max(0, currentListLength - 1));

  const switchPart = (part: 1 | 2 | 3 | 4) => {
    setActivePart(part);
    setSelectedIdx(0);
  };

  const insertSnippetToActivePrompt = (snippet: string) => {
    setDraft((prev) => {
      const next: VsatExam = JSON.parse(JSON.stringify(prev));
      if (activePart === 1 && next.part1[safeIdx]) {
        next.part1[safeIdx].prompt += ` ${snippet}`;
      } else if (activePart === 2 && next.part2[safeIdx]) {
        next.part2[safeIdx].prompt += ` ${snippet}`;
      } else if (activePart === 3 && next.part3[safeIdx]) {
        next.part3[safeIdx].prompt += ` ${snippet}`;
      } else if (activePart === 4 && next.part4[safeIdx]) {
        next.part4[safeIdx].prompt += ` ${snippet}`;
      }
      return next;
    });
  };

  const handleSaveClick = async (startAfter: boolean) => {
    setSaveError(null);
    const scheduleErr = validateExamSchedule(draft.openAt, draft.closeAt);
    if (scheduleErr) {
      setSaveError(scheduleErr);
      return;
    }
    setIsSaving(true);
    try {
      const finalized: VsatExam = {
        ...draft,
        id: draft.isCustom ? draft.id : `custom-${Date.now()}`,
        isCustom: true,
        visibility,
        createdAt: draft.createdAt || new Date().toISOString(),
      };
      const saved = await onSave(finalized, visibility, startAfter);
      if (saved) {
        setDraft((prev) => ({
          ...prev,
          id: saved.id,
          isCloud: saved.isCloud,
          isCustom: saved.isCustom,
          authorId: saved.authorId,
          authorName: saved.authorName,
          visibility: saved.visibility,
          openAt: saved.openAt,
          closeAt: saved.closeAt,
          createdAt: saved.createdAt,
          updatedAt: saved.updatedAt,
        }));
      }
      if (!startAfter) {
        const savedToCloud = saved ? Boolean(saved.isCloud) : isSignedIn;
        setSavedNotice(
          savedToCloud
            ? visibility === 'public'
              ? 'Đã đăng lên kho đề cộng đồng'
              : 'Đã lưu đề riêng tư trên đám mây'
            : 'Đã lưu cục bộ trên trình duyệt'
        );
        window.setTimeout(() => setSavedNotice(null), 3500);
      }
    } catch (err) {
      setSaveError(
        err instanceof Error
          ? err.message
          : 'Không thể lưu bộ đề lúc này. Vui lòng thử lại.'
      );
    } finally {
      setIsSaving(false);
    }
  };

  const handleExport = () => {
    downloadTextFile(
      `${draft.code || 'de-vsat-toan'}.json`,
      JSON.stringify(draft, null, 2),
      'application/json;charset=utf-8'
    );
  };

  const handleApplyQuickAnswers = (rawText?: string) => {
    const content = (rawText ?? quickAnswerText).trim();
    if (!content) {
      setQuickAnswerNotice('Vui lòng dán bảng đáp án hoặc tải tệp đáp án trước.');
      return;
    }
    const { exam: updated, stats } = applyAnswerKeyToExam(draft, content);
    if (stats.totalApplied > 0) {
      setDraft(updated);
      setQuickAnswerNotice(
        `Đã tự động cập nhật đáp án cho ${stats.totalApplied} câu (P.I: ${stats.part1Applied} · P.II: ${stats.part2Applied} · P.III: ${stats.part3Applied} · P.IV: ${stats.part4Applied}).`
      );
    } else {
      setQuickAnswerNotice(
        'Chưa nhận diện được đáp án hợp lệ. Kiểm tra lại định dạng (vd: Câu 1: ĐSĐĐ, Câu 10: B, Câu 16: 1-B, 2-A, 3-D, 4-E, Câu 21: 9).'
      );
    }
  };

  const handleQuickAnswerFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setQuickAnswerNotice(null);
    try {
      const extracted = await extractAnswerKeyTextFromFile(file);
      setQuickAnswerText(extracted);
      handleApplyQuickAnswers(extracted);
    } catch {
      setQuickAnswerNotice('Không thể đọc tệp đáp án. Hỗ trợ .docx, .pdf, .txt, .md, .tex.');
    }
  };

  const p1 = activePart === 1 ? draft.part1[safeIdx] : null;
  const p2 = activePart === 2 ? draft.part2[safeIdx] : null;
  const p3 = activePart === 3 ? draft.part3[safeIdx] : null;
  const p4 = activePart === 4 ? draft.part4[safeIdx] : null;

  return (
    <main className="max-w-[1280px] mx-auto px-4 sm:px-6 py-8 space-y-6">
      {/* Header & Metadata */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900">
              Trình soạn &amp; kiểm tra đề V-SAT ({SUBJECT_META[getExamSubject(draft)].label})
            </h1>
            <p className="text-sm text-slate-600 mt-0.5">
              Chỉnh sửa trực tiếp 25 câu hỏi và xem trước công thức KaTeX theo thời gian thực.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {savedNotice && (
              <span className="text-xs font-semibold text-emerald-700">{savedNotice}</span>
            )}
            <button
              type="button"
              onClick={() => {
                setShowQuickAnswerPanel((v) => !v);
                setQuickAnswerNotice(null);
              }}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap cursor-pointer ${
                showQuickAnswerPanel
                  ? 'border-[#1D4ED8] bg-blue-50 text-[#1D4ED8]'
                  : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              <ListChecks className="w-3.5 h-3.5" />
              Nạp đáp án nhanh
            </button>
            <button
              type="button"
              onClick={handleExport}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              Xuất JSON
            </button>
            <button
              type="button"
              disabled={isSaving}
              onClick={() => void handleSaveClick(false)}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold text-slate-900 bg-white border border-slate-300 hover:bg-slate-50 disabled:opacity-60 rounded-lg cursor-pointer whitespace-nowrap"
            >
              <Save className="w-4 h-4" />
              {isSaving ? 'Đang lưu...' : isSignedIn ? 'Lưu lên hệ thống' : 'Lưu cục bộ'}
            </button>
            <button
              type="button"
              disabled={isSaving}
              onClick={() => void handleSaveClick(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:opacity-60 rounded-lg cursor-pointer whitespace-nowrap"
            >
              <Play className="w-4 h-4" />
              Lưu & Thi ngay
            </button>
          </div>
        </div>

        {showQuickAnswerPanel && (
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-semibold text-slate-900">
                  Tự động điền đáp án cho cả 25 câu
                </h2>
                <p className="text-xs text-slate-600">
                  Dán phần đáp án cuối file hoặc tải tệp đáp án (.docx, .pdf, .txt) để tự động cập
                  nhật vào đề.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <input
                  ref={answerFileInputRef}
                  type="file"
                  accept=".docx,.pdf,.txt,.md,.tex"
                  onChange={(e) => void handleQuickAnswerFile(e)}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => answerFileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg cursor-pointer whitespace-nowrap"
                >
                  <Upload className="w-3.5 h-3.5" />
                  Tải tệp đáp án
                </button>
                <button
                  type="button"
                  onClick={() => setShowQuickAnswerPanel(false)}
                  className="p-1 text-slate-400 hover:text-slate-700 rounded cursor-pointer"
                  aria-label="Đóng"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <textarea
              rows={4}
              value={quickAnswerText}
              onChange={(e) => setQuickAnswerText(e.target.value)}
              placeholder={'BẢNG ĐÁP ÁN\nCâu 1: Đ - S - Đ - Đ\nCâu 10: B\nCâu 16: 1-B, 2-A, 3-D, 4-E (hoặc 1B-2A-3D-4E / BADE)\nCâu 21: 9'}
              className="w-full p-3 rounded-lg border border-slate-300 bg-white font-mono text-xs text-slate-800 focus:border-[#1D4ED8] focus:outline-none"
            />

            <div className="flex flex-wrap items-center justify-between gap-3">
              {quickAnswerNotice ? (
                <span className="text-xs font-medium text-emerald-800">{quickAnswerNotice}</span>
              ) : (
                <span className="text-xs text-slate-500">
                  Hỗ trợ đánh số 1–25, bảng Word, và nhiều kiểu ghép cột (1-B 2-A 3-D 4-E, 1B-2A-3D-4E, BADE, 1→B...).
                </span>
              )}
              <button
                type="button"
                onClick={() => handleApplyQuickAnswers()}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-lg cursor-pointer whitespace-nowrap"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                Tự động cập nhật đáp án
              </button>
            </div>
          </div>
        )}

        {saveError && (
          <div className="p-3.5 rounded-lg bg-red-50 border border-red-200 flex items-start gap-2.5 text-sm text-red-800">
            <AlertTriangle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
            <span>{saveError}</span>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-12 gap-4 pt-2 border-t border-slate-100">
          <div className="md:col-span-4">
            <label className="block text-xs font-medium text-slate-600 mb-1">Tên bộ đề</label>
            <input
              type="text"
              maxLength={200}
              value={draft.title}
              onChange={(e) => setDraft({ ...draft, title: e.target.value })}
              className="w-full h-10 px-3 rounded-lg border border-slate-300 text-sm focus:border-[#1D4ED8] focus:outline-none"
            />
          </div>
          <div className="md:col-span-2">
            <label className="block text-xs font-medium text-slate-600 mb-1">Môn thi</label>
            <select
              value={getExamSubject(draft)}
              onChange={(e) => {
                const nextSubj = e.target.value as ExamSubject;
                setDraft({
                  ...draft,
                  subject: nextSubj,
                  durationMinutes:
                    draft.durationMinutes === SUBJECT_META[getExamSubject(draft)].defaultDuration
                      ? SUBJECT_META[nextSubj].defaultDuration
                      : draft.durationMinutes,
                });
              }}
              className="w-full h-10 px-3 rounded-lg border border-slate-300 bg-white text-sm font-medium text-slate-800 focus:border-[#1D4ED8] focus:outline-none"
            >
              {SUBJECT_ORDER.map((subjId) => (
                <option key={subjId} value={subjId}>
                  {SUBJECT_META[subjId].label}
                </option>
              ))}
            </select>
          </div>
          <div className="md:col-span-2">
            <label className="block text-xs font-medium text-slate-600 mb-1">Mã đề</label>
            <input
              type="text"
              maxLength={50}
              value={draft.code}
              onChange={(e) => setDraft({ ...draft, code: e.target.value })}
              className="w-full h-10 px-3 rounded-lg border border-slate-300 text-sm font-mono-tabular focus:border-[#1D4ED8] focus:outline-none"
            />
          </div>
          <div className="md:col-span-1">
            <label className="block text-xs font-medium text-slate-600 mb-1">Phút</label>
            <input
              type="number"
              min={10}
              max={240}
              value={draft.durationMinutes}
              onChange={(e) =>
                setDraft({ ...draft, durationMinutes: Math.max(10, Number(e.target.value) || 60) })
              }
              className="w-full h-10 px-2.5 rounded-lg border border-slate-300 text-sm font-mono-tabular focus:border-[#1D4ED8] focus:outline-none"
            />
          </div>
          <div className="md:col-span-3">
            <label className="block text-xs font-medium text-slate-600 mb-1">
              Quyền truy cập
            </label>
            {isSignedIn ? (
              <div className="grid grid-cols-2 gap-1.5 h-10">
                <button
                  type="button"
                  onClick={() => setVisibility('public')}
                  className={`inline-flex items-center justify-center gap-1 rounded-lg border text-xs font-semibold cursor-pointer transition-colors ${
                    visibility === 'public'
                      ? 'border-[#1D4ED8] bg-blue-50 text-[#1D4ED8]'
                      : 'border-slate-300 bg-white text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  <Globe className="w-3.5 h-3.5" />
                  Công khai
                </button>
                <button
                  type="button"
                  onClick={() => setVisibility('private')}
                  className={`inline-flex items-center justify-center gap-1 rounded-lg border text-xs font-semibold cursor-pointer transition-colors ${
                    visibility === 'private'
                      ? 'border-slate-800 bg-slate-100 text-slate-900'
                      : 'border-slate-300 bg-white text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  <Lock className="w-3.5 h-3.5" />
                  Riêng tư
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={onSignIn}
                className="w-full h-10 px-3 rounded-lg border border-blue-200 bg-blue-50/60 hover:bg-blue-50 text-xs font-semibold text-[#1D4ED8] inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <LogIn className="w-3.5 h-3.5" />
                Đăng nhập để chia sẻ
              </button>
            )}
          </div>
        </div>

        {/* Exam Schedule: Open & Close Date/Time for Student Testing */}
        {(() => {
          const scheduleState = getExamScheduleState(draft);
          const statusColor =
            scheduleState.status === 'open'
              ? 'text-emerald-700'
              : scheduleState.status === 'upcoming'
                ? 'text-amber-700'
                : scheduleState.status === 'closed'
                  ? 'text-red-700'
                  : 'text-slate-500';
          return (
            <div className="pt-4 border-t border-slate-100 grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
              <div className="md:col-span-4">
                <label
                  htmlFor="editor-open-at"
                  className="flex items-center gap-1.5 text-xs font-medium text-slate-600 mb-1"
                >
                  <Calendar className="w-3.5 h-3.5 text-[#1D4ED8]" />
                  Ngày &amp; giờ mở đề kiểm tra
                </label>
                <input
                  id="editor-open-at"
                  type="datetime-local"
                  value={toDateTimeLocalValue(draft.openAt)}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      openAt: fromDateTimeLocalValue(e.target.value),
                    })
                  }
                  className="w-full h-10 px-3 rounded-lg border border-slate-300 text-sm font-mono-tabular focus:border-[#1D4ED8] focus:outline-none"
                />
              </div>

              <div className="md:col-span-4">
                <label
                  htmlFor="editor-close-at"
                  className="flex items-center gap-1.5 text-xs font-medium text-slate-600 mb-1"
                >
                  <Clock className="w-3.5 h-3.5 text-[#1D4ED8]" />
                  Ngày &amp; giờ đóng đề (hạn vào thi)
                </label>
                <input
                  id="editor-close-at"
                  type="datetime-local"
                  value={toDateTimeLocalValue(draft.closeAt)}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      closeAt: fromDateTimeLocalValue(e.target.value),
                    })
                  }
                  className="w-full h-10 px-3 rounded-lg border border-slate-300 text-sm font-mono-tabular focus:border-[#1D4ED8] focus:outline-none"
                />
              </div>

              <div className="md:col-span-4 flex flex-wrap items-center justify-between gap-2 pb-1">
                <div className="space-y-0.5">
                  <div className={`text-xs font-semibold ${statusColor}`}>
                    Trạng thái lịch: {scheduleState.label}
                  </div>
                  <div className="text-[11px] text-slate-500 font-mono-tabular">
                    {draft.updatedAt
                      ? `Cập nhật: ${formatExamDateTime(draft.updatedAt)}`
                      : draft.createdAt
                        ? `Ngày tạo: ${formatExamDateTime(draft.createdAt)}`
                        : 'Để trống nếu cho phép học sinh thi tự do'}
                  </div>
                </div>
                {(draft.openAt || draft.closeAt) && (
                  <button
                    type="button"
                    onClick={() =>
                      setDraft({
                        ...draft,
                        openAt: undefined,
                        closeAt: undefined,
                      })
                    }
                    className="px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:text-red-700 hover:bg-red-50 border border-slate-200 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                  >
                    Xóa lịch
                  </button>
                )}
              </div>
            </div>
          );
        })()}
      </section>

      {/* Part Tabs + Question Index Selector */}
      <section className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {(
            [
              { part: 1, label: `Phần I · Đúng/Sai (${draft.part1.length} câu)` },
              { part: 2, label: `Phần II · Trắc nghiệm (${draft.part2.length} câu)` },
              { part: 3, label: `Phần III · Ghép cột (${draft.part3.length} câu)` },
              { part: 4, label: `Phần IV · Trả lời ngắn (${draft.part4.length} câu)` },
            ] as Array<{ part: 1 | 2 | 3 | 4; label: string }>
          ).map((t) => (
            <button
              key={t.part}
              type="button"
              onClick={() => switchPart(t.part)}
              className={`px-3.5 py-2 rounded-lg text-xs sm:text-sm font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                activePart === t.part
                  ? 'bg-[#1D4ED8] text-white font-semibold'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2 flex-wrap pt-2 border-t border-slate-100">
          <span className="text-xs text-slate-500 mr-1">Chọn câu:</span>
          {Array.from({ length: currentListLength }).map((_, idx) => {
            const qObj =
              activePart === 1
                ? draft.part1[idx]
                : activePart === 2
                  ? draft.part2[idx]
                  : activePart === 3
                    ? draft.part3[idx]
                    : draft.part4[idx];
            const qNum = qObj.number;
            const hasImage =
              activePart === 2
                ? Boolean(
                    draft.part2[idx]?.image ||
                      ((idx === 0 || idx === 3) && draft.part2[idx]?.groupImage)
                  )
                : Boolean(qObj.image);
            const showPart2GroupTag = activePart === 2 && (idx === 0 || idx === 3);
            return (
              <React.Fragment key={idx}>
                {showPart2GroupTag && (
                  <span
                    className={`text-[11px] font-semibold text-[#1D4ED8] whitespace-nowrap ${
                      idx === 3 ? 'pl-2 ml-1 border-l border-slate-200' : ''
                    }`}
                  >
                    {idx === 0 ? 'Câu chính 1 (10–12):' : 'Câu chính 2 (13–15):'}
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => setSelectedIdx(idx)}
                  className={`inline-flex items-center gap-1 h-9 min-w-[44px] px-2.5 rounded-lg text-xs font-semibold font-mono-tabular border cursor-pointer transition-colors ${
                    safeIdx === idx
                      ? 'bg-slate-900 border-slate-900 text-white'
                      : 'bg-white border-slate-200 text-slate-700 hover:border-slate-400'
                  }`}
                >
                  <span>Câu {qNum}</span>
                  {hasImage && <ImageIcon className="w-3 h-3 opacity-80" />}
                </button>
              </React.Fragment>
            );
          })}
        </div>
      </section>

      {/* Split Editor + Live KaTeX Preview */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Raw Editor */}
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          {/* Quick Math Formula Insertion Bar */}
          <div className="space-y-2 pb-4 border-b border-slate-100">
            <p className="text-xs font-medium text-slate-600">
              Chèn nhanh công thức LaTeX vào đề bài (đặt công thức trong cặp dấu $...$):
            </p>
            <div className="flex items-center gap-1.5 flex-wrap">
              {MATH_SNIPPETS.map((s) => (
                <button
                  key={s.label}
                  type="button"
                  onClick={() => insertSnippetToActivePrompt(s.snippet)}
                  className="px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors cursor-pointer"
                >
                  {s.label}
                </button>
              ))}
            </div>
          </div>

          {/* PART 1 EDITOR */}
          {p1 && (
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Đề bài Câu {p1.number}
                </label>
                <textarea
                  rows={3}
                  value={p1.prompt}
                  onChange={(e) => {
                    const next: VsatExam = JSON.parse(JSON.stringify(draft));
                    next.part1[safeIdx].prompt = e.target.value;
                    setDraft(next);
                  }}
                  className="w-full p-3 rounded-lg border border-slate-300 font-mono text-sm focus:border-[#1D4ED8] focus:outline-none"
                />
              </div>

              <QuestionImageInput
                image={p1.image}
                imageCaption={p1.imageCaption}
                onChangeImage={(img) => {
                  const next: VsatExam = JSON.parse(JSON.stringify(draft));
                  next.part1[safeIdx].image = img;
                  setDraft(next);
                }}
                onChangeCaption={(cap) => {
                  const next: VsatExam = JSON.parse(JSON.stringify(draft));
                  next.part1[safeIdx].imageCaption = cap;
                  setDraft(next);
                }}
              />

              <div className="space-y-3">
                <p className="text-xs font-semibold text-slate-700">4 mệnh đề Đúng / Sai</p>
                {p1.statements.map((stmt, sIdx) => (
                  <div key={stmt.id} className="flex items-start gap-2.5">
                    <span className="font-mono-tabular font-bold text-sm text-slate-700 pt-2">
                      {stmt.id})
                    </span>
                    <input
                      type="text"
                      value={stmt.text}
                      onChange={(e) => {
                        const next: VsatExam = JSON.parse(JSON.stringify(draft));
                        next.part1[safeIdx].statements[sIdx].text = e.target.value;
                        setDraft(next);
                      }}
                      className="flex-1 h-10 px-3 rounded-lg border border-slate-300 font-mono text-xs focus:border-[#1D4ED8] focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const next: VsatExam = JSON.parse(JSON.stringify(draft));
                        next.part1[safeIdx].statements[sIdx].isTrue = !stmt.isTrue;
                        setDraft(next);
                      }}
                      className={`h-10 px-3 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer border ${
                        stmt.isTrue
                          ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                          : 'bg-red-50 border-red-300 text-red-800'
                      }`}
                    >
                      {stmt.isTrue ? 'Đáp án: Đúng' : 'Đáp án: Sai'}
                    </button>
                  </div>
                ))}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Lời giải chi tiết (tùy chọn)
                </label>
                <textarea
                  rows={2}
                  value={p1.explanation ?? ''}
                  onChange={(e) => {
                    const next: VsatExam = JSON.parse(JSON.stringify(draft));
                    next.part1[safeIdx].explanation = e.target.value;
                    setDraft(next);
                  }}
                  className="w-full p-3 rounded-lg border border-slate-300 font-mono text-xs focus:border-[#1D4ED8] focus:outline-none"
                />
              </div>
            </div>
          )}

          {/* PART 2 EDITOR */}
          {p2 &&
            (() => {
              const groupLeaderIdx = safeIdx < 3 ? 0 : 3;
              const groupLeader = draft.part2[groupLeaderIdx];
              const groupLabel = safeIdx < 3 ? 'Câu chính 1 (trước Câu 10, 11, 12)' : 'Câu chính 2 (trước Câu 13, 14, 15)';

              return (
                <div className="space-y-4">
                  {/* Shared Main Passage + Image for the 3-Question Group */}
                  {groupLeader && (
                    <div className="rounded-xl border border-blue-200 bg-blue-50/35 p-4 space-y-3">
                      <div className="space-y-0.5">
                        <p className="text-xs font-bold text-[#1D4ED8]">{groupLabel}</p>
                        <p className="text-[11px] text-slate-600">
                          Nội dung & hình ảnh chung hiển thị ngay trước 3 câu{' '}
                          {safeIdx < 3 ? '10, 11, 12' : '13, 14, 15'} trong phòng thi (để trống nếu không có).
                        </p>
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          Đoạn đề dẫn / thông tin chung
                        </label>
                        <textarea
                          rows={3}
                          value={groupLeader.groupPrompt ?? ''}
                          onChange={(e) => {
                            const next: VsatExam = JSON.parse(JSON.stringify(draft));
                            if (next.part2[groupLeaderIdx]) {
                              next.part2[groupLeaderIdx].groupPrompt = e.target.value;
                            }
                            setDraft(next);
                          }}
                          placeholder={`Nhập đề dẫn / ngữ cảnh chung cho 3 câu ${safeIdx < 3 ? '10, 11, 12' : '13, 14, 15'}...`}
                          className="w-full p-3 rounded-lg border border-slate-300 bg-white font-mono text-xs sm:text-sm focus:border-[#1D4ED8] focus:outline-none"
                        />
                      </div>

                      <QuestionImageInput
                        label={`Hình ảnh chung của ${safeIdx < 3 ? 'Câu chính 1 (Câu 10, 11, 12)' : 'Câu chính 2 (Câu 13, 14, 15)'}`}
                        image={groupLeader.groupImage}
                        imageCaption={groupLeader.groupImageCaption}
                        onChangeImage={(img) => {
                          const next: VsatExam = JSON.parse(JSON.stringify(draft));
                          if (next.part2[groupLeaderIdx]) {
                            next.part2[groupLeaderIdx].groupImage = img;
                          }
                          setDraft(next);
                        }}
                        onChangeCaption={(cap) => {
                          const next: VsatExam = JSON.parse(JSON.stringify(draft));
                          if (next.part2[groupLeaderIdx]) {
                            next.part2[groupLeaderIdx].groupImageCaption = cap;
                          }
                          setDraft(next);
                        }}
                      />
                    </div>
                  )}

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Đề bài Câu {p2.number}
                    </label>
                    <textarea
                      rows={3}
                      value={p2.prompt}
                      onChange={(e) => {
                        const next: VsatExam = JSON.parse(JSON.stringify(draft));
                        next.part2[safeIdx].prompt = e.target.value;
                        setDraft(next);
                      }}
                      className="w-full p-3 rounded-lg border border-slate-300 font-mono text-sm focus:border-[#1D4ED8] focus:outline-none"
                    />
                  </div>

                  <QuestionImageInput
                    label={`Hình ảnh riêng của Câu ${p2.number} (nếu có)`}
                    image={p2.image}
                    imageCaption={p2.imageCaption}
                    onChangeImage={(img) => {
                      const next: VsatExam = JSON.parse(JSON.stringify(draft));
                      next.part2[safeIdx].image = img;
                      setDraft(next);
                    }}
                    onChangeCaption={(cap) => {
                      const next: VsatExam = JSON.parse(JSON.stringify(draft));
                      next.part2[safeIdx].imageCaption = cap;
                      setDraft(next);
                    }}
                  />

              <div className="space-y-2.5">
                <p className="text-xs font-semibold text-slate-700">4 phương án (nhấn chữ cái để chọn đáp án đúng)</p>
                {p2.options.map((opt, oIdx) => {
                  const isCorrect = p2.correctOption === opt.id;
                  return (
                    <div key={opt.id} className="flex items-center gap-2.5">
                      <button
                        type="button"
                        onClick={() => {
                          const next: VsatExam = JSON.parse(JSON.stringify(draft));
                          next.part2[safeIdx].correctOption = opt.id as ChoiceKey;
                          setDraft(next);
                        }}
                        className={`w-10 h-10 rounded-lg font-mono-tabular font-bold text-sm border cursor-pointer shrink-0 ${
                          isCorrect
                            ? 'bg-emerald-600 border-emerald-600 text-white'
                            : 'bg-white border-slate-300 text-slate-700 hover:border-slate-400'
                        }`}
                        title="Đặt làm đáp án đúng"
                      >
                        {opt.id}
                      </button>
                      <input
                        type="text"
                        value={opt.text}
                        onChange={(e) => {
                          const next: VsatExam = JSON.parse(JSON.stringify(draft));
                          next.part2[safeIdx].options[oIdx].text = e.target.value;
                          setDraft(next);
                        }}
                        className="flex-1 h-10 px-3 rounded-lg border border-slate-300 font-mono text-xs focus:border-[#1D4ED8] focus:outline-none"
                      />
                    </div>
                  );
                })}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Lời giải chi tiết (tùy chọn)
                </label>
                <textarea
                  rows={2}
                  value={p2.explanation ?? ''}
                  onChange={(e) => {
                    const next: VsatExam = JSON.parse(JSON.stringify(draft));
                    next.part2[safeIdx].explanation = e.target.value;
                    setDraft(next);
                  }}
                  className="w-full p-3 rounded-lg border border-slate-300 font-mono text-xs focus:border-[#1D4ED8] focus:outline-none"
                />
              </div>
                </div>
              );
            })()}

          {/* PART 3 EDITOR */}
          {p3 && (
            <div className="space-y-5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Đề bài Câu {p3.number} (Ghép cột)
                </label>
                <textarea
                  rows={2}
                  value={p3.prompt}
                  onChange={(e) => {
                    const next: VsatExam = JSON.parse(JSON.stringify(draft));
                    next.part3[safeIdx].prompt = e.target.value;
                    setDraft(next);
                  }}
                  className="w-full p-3 rounded-lg border border-slate-300 font-mono text-sm focus:border-[#1D4ED8] focus:outline-none"
                />
              </div>

              <QuestionImageInput
                image={p3.image}
                imageCaption={p3.imageCaption}
                onChangeImage={(img) => {
                  const next: VsatExam = JSON.parse(JSON.stringify(draft));
                  next.part3[safeIdx].image = img;
                  setDraft(next);
                }}
                onChangeCaption={(cap) => {
                  const next: VsatExam = JSON.parse(JSON.stringify(draft));
                  next.part3[safeIdx].imageCaption = cap;
                  setDraft(next);
                }}
              />

              <div className="space-y-2.5">
                <p className="text-xs font-semibold text-slate-700">Cột I (4 ý) & Đáp án ghép đúng</p>
                {p3.leftItems.map((item, idx) => (
                  <div key={item.id} className="flex items-center gap-2">
                    <span className="font-mono-tabular font-bold text-sm text-slate-700 w-5">
                      {item.id}.
                    </span>
                    <input
                      type="text"
                      value={item.text}
                      onChange={(e) => {
                        const next: VsatExam = JSON.parse(JSON.stringify(draft));
                        next.part3[safeIdx].leftItems[idx].text = e.target.value;
                        setDraft(next);
                      }}
                      className="flex-1 h-10 px-3 rounded-lg border border-slate-300 font-mono text-xs focus:border-[#1D4ED8] focus:outline-none"
                    />
                    <select
                      value={p3.correctPairs[item.id as MatchLeftKey]}
                      onChange={(e) => {
                        const next: VsatExam = JSON.parse(JSON.stringify(draft));
                        next.part3[safeIdx].correctPairs[item.id as MatchLeftKey] = e.target
                          .value as MatchRightKey;
                        setDraft(next);
                      }}
                      className="h-10 px-2.5 rounded-lg border border-slate-300 bg-white text-xs font-mono-tabular font-semibold"
                    >
                      {(['A', 'B', 'C', 'D', 'E', 'F'] as MatchRightKey[]).map((rk) => (
                        <option key={rk} value={rk}>
                          Ghép → {rk}
                        </option>
                      ))}
                    </select>
                  </div>
                ))}
              </div>

              <div className="space-y-2.5">
                <p className="text-xs font-semibold text-slate-700">
                  Cột II (6 phương án A–F, trong đó 4 đúng + 2 nhiễu)
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {p3.rightOptions.map((opt, idx) => (
                    <div key={opt.id} className="flex items-center gap-2">
                      <span className="font-mono-tabular font-bold text-xs text-slate-700 w-5">
                        {opt.id}.
                      </span>
                      <input
                        type="text"
                        value={opt.text}
                        onChange={(e) => {
                          const next: VsatExam = JSON.parse(JSON.stringify(draft));
                          next.part3[safeIdx].rightOptions[idx].text = e.target.value;
                          setDraft(next);
                        }}
                        className="flex-1 h-9 px-2.5 rounded-lg border border-slate-300 font-mono text-xs focus:border-[#1D4ED8] focus:outline-none"
                      />
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* PART 4 EDITOR */}
          {p4 && (
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Đề bài Câu {p4.number} (Trả lời ngắn)
                </label>
                <textarea
                  rows={4}
                  value={p4.prompt}
                  onChange={(e) => {
                    const next: VsatExam = JSON.parse(JSON.stringify(draft));
                    next.part4[safeIdx].prompt = e.target.value;
                    setDraft(next);
                  }}
                  className="w-full p-3 rounded-lg border border-slate-300 font-mono text-sm focus:border-[#1D4ED8] focus:outline-none"
                />
              </div>

              <QuestionImageInput
                image={p4.image}
                imageCaption={p4.imageCaption}
                onChangeImage={(img) => {
                  const next: VsatExam = JSON.parse(JSON.stringify(draft));
                  next.part4[safeIdx].image = img;
                  setDraft(next);
                }}
                onChangeCaption={(cap) => {
                  const next: VsatExam = JSON.parse(JSON.stringify(draft));
                  next.part4[safeIdx].imageCaption = cap;
                  setDraft(next);
                }}
              />

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Đáp án chuẩn
                  </label>
                  <input
                    type="text"
                    value={p4.correctAnswer}
                    onChange={(e) => {
                      const next: VsatExam = JSON.parse(JSON.stringify(draft));
                      next.part4[safeIdx].correctAnswer = e.target.value;
                      setDraft(next);
                    }}
                    className="w-full h-10 px-3 rounded-lg border border-slate-300 font-mono-tabular text-sm focus:border-[#1D4ED8] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Đơn vị hiển thị (tùy chọn)
                  </label>
                  <input
                    type="text"
                    value={p4.unit ?? ''}
                    onChange={(e) => {
                      const next: VsatExam = JSON.parse(JSON.stringify(draft));
                      next.part4[safeIdx].unit = e.target.value;
                      setDraft(next);
                    }}
                    placeholder="cm³, phút, ..."
                    className="w-full h-10 px-3 rounded-lg border border-slate-300 text-sm focus:border-[#1D4ED8] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Lời giải chi tiết (tùy chọn)
                </label>
                <textarea
                  rows={3}
                  value={p4.explanation ?? ''}
                  onChange={(e) => {
                    const next: VsatExam = JSON.parse(JSON.stringify(draft));
                    next.part4[safeIdx].explanation = e.target.value;
                    setDraft(next);
                  }}
                  className="w-full p-3 rounded-lg border border-slate-300 font-mono text-xs focus:border-[#1D4ED8] focus:outline-none"
                />
              </div>
            </div>
          )}
        </div>

        {/* Right: Real-time KaTeX Preview */}
        <div className="lg:col-span-5 lg:sticky lg:top-20 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div className="pb-3 border-b border-slate-100">
            <h2 className="text-sm font-semibold text-slate-900">
              Xem trước công thức toán học (KaTeX)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Hiển thị chính xác như thí sinh nhìn thấy trong phòng thi
            </p>
          </div>

          {p1 && (
            <div className="space-y-3 text-sm">
              <MathText text={p1.prompt} block className="text-slate-900" />
              <QuestionImage src={p1.image} caption={p1.imageCaption} compact />
              <div className="space-y-2 pt-2">
                {p1.statements.map((s) => (
                  <div
                    key={s.id}
                    className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 flex items-start justify-between gap-2"
                  >
                    <div>
                      <strong className="font-mono-tabular">{s.id})</strong>{' '}
                      <MathText text={s.text} />
                    </div>
                    <span
                      className={`text-xs font-semibold shrink-0 ${
                        s.isTrue ? 'text-emerald-700' : 'text-red-700'
                      }`}
                    >
                      {s.isTrue ? 'Đúng' : 'Sai'}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {p2 &&
            (() => {
              const groupLeader = draft.part2[safeIdx < 3 ? 0 : 3];
              const hasGroupContext = Boolean(
                groupLeader?.groupPrompt?.trim() ||
                  groupLeader?.groupTitle?.trim() ||
                  groupLeader?.groupImage
              );
              return (
                <div className="space-y-3 text-sm">
                  {hasGroupContext && groupLeader && (
                    <div className="p-3 rounded-lg border border-blue-200 bg-blue-50/40 space-y-2">
                      <p className="text-[11px] font-bold text-[#1D4ED8]">
                        {safeIdx < 3
                          ? 'Câu chính 1 · Chung cho Câu 10, 11, 12'
                          : 'Câu chính 2 · Chung cho Câu 13, 14, 15'}
                      </p>
                      {groupLeader.groupPrompt?.trim() && (
                        <MathText text={groupLeader.groupPrompt} block className="text-slate-900" />
                      )}
                      <QuestionImage
                        src={groupLeader.groupImage}
                        caption={groupLeader.groupImageCaption}
                        compact
                      />
                    </div>
                  )}
                  <MathText text={p2.prompt} block className="text-slate-900" />
                  <QuestionImage src={p2.image} caption={p2.imageCaption} compact />
                  <div className="grid grid-cols-1 gap-2 pt-2">
                    {p2.options.map((o) => (
                      <div
                        key={o.id}
                        className={`p-2.5 rounded-lg border ${
                          o.id === p2.correctOption
                            ? 'bg-emerald-50/60 border-emerald-300'
                            : 'bg-slate-50 border-slate-200'
                        }`}
                      >
                        <strong className="font-mono-tabular">{o.id}.</strong>{' '}
                        <MathText text={o.text} />
                      </div>
                    ))}
                  </div>
                </div>
              );
            })()}

          {p3 && (
            <div className="space-y-3 text-sm">
              <MathText text={p3.prompt} block className="text-slate-900" />
              <QuestionImage src={p3.image} caption={p3.imageCaption} compact />
              <div className="space-y-1.5 pt-2">
                {p3.leftItems.map((item) => {
                  const ansKey = p3.correctPairs[item.id as MatchLeftKey];
                  const ansOpt = p3.rightOptions.find((r) => r.id === ansKey);
                  return (
                    <div
                      key={item.id}
                      className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 space-y-1"
                    >
                      <div>
                        <strong className="font-mono-tabular">{item.id}.</strong>{' '}
                        <MathText text={item.text} />
                      </div>
                      <div className="text-xs text-emerald-800 pl-4">
                        → <strong>{ansKey}.</strong> <MathText text={ansOpt?.text ?? ''} />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {p4 && (
            <div className="space-y-3 text-sm">
              <MathText text={p4.prompt} block className="text-slate-900" />
              <QuestionImage src={p4.image} caption={p4.imageCaption} compact />
              <div className="p-3 rounded-lg bg-emerald-50/60 border border-emerald-200 text-xs">
                Đáp án chuẩn:{' '}
                <span className="font-mono-tabular font-bold text-emerald-800 text-sm">
                  {p4.correctAnswer} {p4.unit || ''}
                </span>
              </div>
            </div>
          )}
        </div>
      </section>
    </main>
  );
};
