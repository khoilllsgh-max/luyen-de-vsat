import React, { useRef, useState } from 'react';
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  ClipboardPaste,
  Clock,
  Download,
  FileText,
  FileUp,
  Globe,
  ListChecks,
  Lock,
  LogIn,
  PencilLine,
  Play,
  Save,
  Upload,
} from 'lucide-react';
import { ExamSubject, ExamVisibility, VsatExam } from '../types/exam';
import {
  applyAnswerKeyToExam,
  downloadTextFile,
  extractAnswerKeyTextFromFile,
  ParseExamResult,
  parseRawTextToVsatExam,
  parseUploadedExamFile,
  SAMPLE_TXT_TEMPLATE,
} from '../utils/examParser';
import {
  fromDateTimeLocalValue,
  getExamScheduleState,
  toDateTimeLocalValue,
  validateExamSchedule,
} from '../utils/examSchedule';
import { SUBJECT_META, SUBJECT_ORDER } from '../utils/subjects';
import { SAMPLE_EXAMS } from '../data/sampleExams';
import { MathText } from './MathText';
import { QuestionImage } from './QuestionImage';

interface ExamImporterProps {
  defaultSubject?: ExamSubject;
  isSignedIn: boolean;
  onSignIn: () => void;
  onSaveOnly?: (exam: VsatExam, visibility: ExamVisibility) => Promise<void> | void;
  onSaveAndStart: (exam: VsatExam, visibility: ExamVisibility) => Promise<void> | void;
  onEditImported: (exam: VsatExam, visibility: ExamVisibility) => Promise<void> | void;
}

export const ExamImporter: React.FC<ExamImporterProps> = ({
  defaultSubject = 'toan',
  isSignedIn,
  onSignIn,
  onSaveOnly,
  onSaveAndStart,
  onEditImported,
}) => {
  const [subject, setSubject] = useState<ExamSubject>(defaultSubject);
  const [mode, setMode] = useState<'file' | 'paste'>('file');
  const [isDragging, setIsDragging] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [visibility, setVisibility] = useState<ExamVisibility>('public');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [pasteTitle, setPasteTitle] = useState(
    `Đề thi V-SAT ${SUBJECT_META[defaultSubject].label} mới`
  );
  const [pasteContent, setPasteContent] = useState('');
  const [parseResult, setParseResult] = useState<ParseExamResult | null>(null);
  const [showRawText, setShowRawText] = useState(false);
  const [showAnswerKeyBox, setShowAnswerKeyBox] = useState(false);
  const [answerKeyDraft, setAnswerKeyDraft] = useState('');
  const [answerKeyNotice, setAnswerKeyNotice] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const answerKeyFileRef = useRef<HTMLInputElement>(null);

  const handleSelectSubject = (nextSubject: ExamSubject) => {
    setSubject(nextSubject);
    setPasteTitle((prev) =>
      prev.startsWith('Đề thi V-SAT ') && prev.endsWith(' mới')
        ? `Đề thi V-SAT ${SUBJECT_META[nextSubject].label} mới`
        : prev
    );
    setParseResult((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        exam: {
          ...prev.exam,
          subject: nextSubject,
          durationMinutes: SUBJECT_META[nextSubject].defaultDuration,
        },
      };
    });
  };

  const handleFile = async (file: File) => {
    setErrorMsg(null);
    setAnswerKeyNotice(null);
    setIsProcessing(true);
    try {
      const res = await parseUploadedExamFile(file);
      const resolvedSubject: ExamSubject = res.exam.subject ?? subject;
      if (res.exam.subject) {
        setSubject(res.exam.subject);
      }
      const enrichedExam: VsatExam = {
        ...res.exam,
        subject: resolvedSubject,
        durationMinutes:
          res.exam.subject
            ? res.exam.durationMinutes
            : SUBJECT_META[resolvedSubject].defaultDuration,
      };
      setParseResult({ ...res, exam: enrichedExam });
      setAnswerKeyDraft(res.answerKeyText ?? '');
      setShowAnswerKeyBox(false);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Không thể đọc tệp đề thi. Vui lòng kiểm tra định dạng tệp.'
      );
      setParseResult(null);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      void handleFile(file);
    }
    e.target.value = '';
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      void handleFile(file);
    }
  };

  const handleParsePasted = () => {
    setErrorMsg(null);
    setAnswerKeyNotice(null);
    if (!pasteContent.trim()) {
      setErrorMsg('Vui lòng dán nội dung đề thi trước khi phân tích.');
      return;
    }
    const res = parseRawTextToVsatExam(
      pasteContent,
      pasteTitle.trim() || `Đề thi V-SAT ${SUBJECT_META[subject].label} mới`
    );
    const enrichedExam: VsatExam = {
      ...res.exam,
      subject,
      durationMinutes: SUBJECT_META[subject].defaultDuration,
    };
    setParseResult({ ...res, exam: enrichedExam });
    setAnswerKeyDraft(res.answerKeyText ?? '');
    setShowAnswerKeyBox(false);
  };

  const handleApplyManualAnswerKey = (rawKeyText?: string) => {
    if (!parseResult) return;
    const textToParse = (rawKeyText ?? answerKeyDraft).trim();
    if (!textToParse) {
      setAnswerKeyNotice('Vui lòng dán nội dung đáp án hoặc chọn tệp đáp án trước.');
      return;
    }
    const { exam: updatedExam, stats } = applyAnswerKeyToExam(parseResult.exam, textToParse);
    setParseResult({
      ...parseResult,
      exam: updatedExam,
      answerKeyText: textToParse,
      answerKeyStats: {
        ...stats,
        detectedSection: true,
      },
    });
    if (stats.totalApplied > 0) {
      setAnswerKeyNotice(
        `Đã tự động cập nhật đáp án cho ${stats.totalApplied} câu (P.I: ${stats.part1Applied} · P.II: ${stats.part2Applied} · P.III: ${stats.part3Applied} · P.IV: ${stats.part4Applied}).`
      );
    } else {
      setAnswerKeyNotice(
        'Chưa nhận diện được đáp án hợp lệ. Hãy kiểm tra định dạng (vd: Câu 1: ĐSĐĐ, Câu 10: B, Câu 16: 1-B, 2-A, 3-D, 4-E, Câu 21: 9).'
      );
    }
  };

  const handleAnswerKeyFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setAnswerKeyNotice(null);
    try {
      const extracted = await extractAnswerKeyTextFromFile(file);
      setAnswerKeyDraft(extracted);
      handleApplyManualAnswerKey(extracted);
    } catch {
      setAnswerKeyNotice('Không thể đọc tệp đáp án. Hãy thử tệp .docx, .pdf hoặc .txt.');
    }
  };

  const handleDownloadTxtSample = () => {
    downloadTextFile('mau-de-vsat-toan.txt', SAMPLE_TXT_TEMPLATE);
  };

  const handleDownloadJsonSample = () => {
    const sample = SAMPLE_EXAMS.find((e) => e.subject === subject) ?? SAMPLE_EXAMS[0];
    downloadTextFile(
      `mau-de-vsat-${subject}.json`,
      JSON.stringify(sample, null, 2),
      'application/json;charset=utf-8'
    );
  };

  return (
    <main className="max-w-[1200px] mx-auto px-4 sm:px-6 py-10 space-y-8">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1.5">
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">
            Nhập file đề thi V-SAT ({SUBJECT_META[subject].label})
          </h1>
          <p className="text-sm sm:text-base text-slate-600 max-w-2xl">
            Hỗ trợ tệp Word (<span className="font-mono-tabular">.docx</span> có công thức
            Equation), <span className="font-mono-tabular">.pdf</span>,{' '}
            <span className="font-mono-tabular">.tex</span>,{' '}
            <span className="font-mono-tabular">.txt</span>,{' '}
            <span className="font-mono-tabular">.md</span> và{' '}
            <span className="font-mono-tabular">.json</span>. Tự động chuyển đổi công thức sang
            chuẩn KaTeX không lỗi ký hiệu.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleDownloadTxtSample}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg cursor-pointer whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            Tải file mẫu .TXT
          </button>
          <button
            type="button"
            onClick={handleDownloadJsonSample}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg cursor-pointer whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            Tải file mẫu .JSON
          </button>
        </div>
      </div>

      {/* Mode Switcher + Subject Selector */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="inline-flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg">
          <button
            type="button"
            onClick={() => setMode('file')}
            className={`inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
              mode === 'file' ? 'bg-white text-slate-900 shadow-xs font-semibold' : 'text-slate-600'
            }`}
          >
            <FileUp className="w-4 h-4" />
            Tải file từ máy tính
          </button>
          <button
            type="button"
            onClick={() => setMode('paste')}
            className={`inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
              mode === 'paste' ? 'bg-white text-slate-900 shadow-xs font-semibold' : 'text-slate-600'
            }`}
          >
            <ClipboardPaste className="w-4 h-4" />
            Dán văn bản / LaTeX
          </button>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-xs font-semibold text-slate-600 whitespace-nowrap">Môn thi:</span>
          <div className="inline-flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg">
            {SUBJECT_ORDER.map((subjId) => (
              <button
                key={subjId}
                type="button"
                onClick={() => handleSelectSubject(subjId)}
                className={`px-3 py-1.5 text-xs sm:text-sm font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  subject === subjId
                    ? 'bg-white text-[#1D4ED8] shadow-xs font-semibold'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {SUBJECT_META[subjId].label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Upload / Paste Workspace */}
      {mode === 'file' ? (
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
            className={`lg:col-span-7 bg-white border-2 border-dashed rounded-xl p-10 text-center transition-colors cursor-pointer space-y-4 ${
              isDragging
                ? 'border-[#1D4ED8] bg-blue-50/50'
                : 'border-slate-300 hover:border-[#1D4ED8]/70 hover:bg-slate-50/50'
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".docx,.pdf,.txt,.md,.tex,.json"
              onChange={handleFileInputChange}
              className="hidden"
            />

            <div className="w-12 h-12 rounded-xl bg-blue-50 text-[#1D4ED8] mx-auto flex items-center justify-center">
              <FileUp className="w-6 h-6" />
            </div>

            <div className="space-y-1">
              <p className="text-base font-semibold text-slate-900">
                {isProcessing
                  ? 'Đang phân tích file và chuyển đổi công thức toán...'
                  : 'Kéo thả file đề thi vào đây hoặc nhấn để chọn tệp'}
              </p>
              <p className="text-sm text-slate-500">
                Chấp nhận: .docx (Microsoft Word + Equation), .pdf, .tex, .txt, .md, .json
              </p>
            </div>

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                fileInputRef.current?.click();
              }}
              className="px-4 py-2 text-sm font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-lg transition-colors cursor-pointer"
            >
              Chọn file từ máy
            </button>
          </div>

          <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <h2 className="text-base font-semibold text-slate-900">
              Quy tắc nhận diện chuẩn xác 4 phần
            </h2>
            <ul className="space-y-2.5 text-sm text-slate-600 leading-relaxed">
              <li>
                <strong className="text-slate-900">Công thức & Hình vẽ:</strong> Tự động chuyển đổi
                Word Equation (<span className="font-mono-tabular">.docx</span>) sang LaTeX và tự
                động tách ảnh minh họa nhúng trong file Word. Bạn cũng có thể thêm hoặc dán ảnh
                (<span className="font-mono-tabular">Ctrl+V</span>) cho từng câu trong mục{' '}
                <strong className="text-slate-800">Soạn đề</strong>.
              </li>
              <li>
                <strong className="text-slate-900">Phần I (9 câu Đúng/Sai):</strong> Dùng{' '}
                <span className="font-mono-tabular">a) b) c) d)</span>, đánh dấu đáp án bằng{' '}
                <span className="font-mono-tabular">[Đ]</span> /{' '}
                <span className="font-mono-tabular">[S]</span> hoặc dòng{' '}
                <span className="font-mono-tabular">Đáp án: Đ - S - Đ - Đ</span>.
              </li>
              <li>
                <strong className="text-slate-900">Phần II (6 câu Trắc nghiệm · 2 câu chính):</strong>{' '}
                Tự động tách <strong className="text-slate-800">2 câu chính kèm hình ảnh</strong>{' '}
                đứng trước nhóm 3 câu <span className="font-mono-tabular">10–12</span> và nhóm 3 câu{' '}
                <span className="font-mono-tabular">13–15</span>; mỗi câu dùng{' '}
                <span className="font-mono-tabular">A. B. C. D.</span> và đáp án{' '}
                <span className="font-mono-tabular">*A.</span> hoặc{' '}
                <span className="font-mono-tabular">Đáp án: B</span>.
              </li>
              <li>
                <strong className="text-slate-900">Phần III (5 câu Ghép cột):</strong> 4 ý{' '}
                <span className="font-mono-tabular">1. 2. 3. 4.</span> và 6 đáp án{' '}
                <span className="font-mono-tabular">A–F</span>. Hỗ trợ đa dạng kiểu đáp án:{' '}
                <span className="font-mono-tabular">1-B, 2-A, 3-D, 4-E</span>,{' '}
                <span className="font-mono-tabular">1B-2A-3D-4E</span>,{' '}
                <span className="font-mono-tabular">BADE</span>,{' '}
                <span className="font-mono-tabular">1→B</span> hoặc bảng Word.
              </li>
              <li>
                <strong className="text-slate-900">Phần IV (5 câu Trả lời ngắn):</strong> Ghi{' '}
                <span className="font-mono-tabular">Đáp án: 128</span> sau đề bài hoặc ở cuối file.
              </li>
              <li>
                <strong className="text-emerald-800">Tự động nạp đáp án cuối file:</strong> Chỉ cần
                đặt mục <span className="font-mono-tabular">BẢNG ĐÁP ÁN</span> hoặc{' '}
                <span className="font-mono-tabular">ĐÁP ÁN</span> ở cuối file đề (hỗ trợ cả dạng
                dòng và bảng Word), hệ thống sẽ tự động cập nhật đáp án đúng cho cả 25 câu.
              </li>
            </ul>
          </div>
        </section>
      ) : (
        <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-end">
            <div>
              <label
                htmlFor="paste-exam-title"
                className="block text-sm font-medium text-slate-700 mb-1.5"
              >
                Tên bộ đề
              </label>
              <input
                id="paste-exam-title"
                type="text"
                value={pasteTitle}
                onChange={(e) => setPasteTitle(e.target.value)}
                className="w-full h-10 px-3.5 rounded-lg border border-slate-300 text-sm focus:border-[#1D4ED8] focus:outline-none"
              />
            </div>

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setPasteContent(SAMPLE_TXT_TEMPLATE)}
                className="px-3.5 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer"
              >
                Chèn đoạn mẫu thử nghiệm
              </button>
              <button
                type="button"
                onClick={handleParsePasted}
                className="px-4 py-2 text-sm font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-lg cursor-pointer"
              >
                Phân tích đề thi
              </button>
            </div>
          </div>

          <textarea
            rows={12}
            value={pasteContent}
            onChange={(e) => setPasteContent(e.target.value)}
            placeholder="Dán nội dung đề thi có chứa công thức LaTeX ($...$) hoặc ký hiệu toán học vào đây..."
            className="w-full p-4 rounded-lg border border-slate-300 font-mono text-sm text-slate-800 focus:border-[#1D4ED8] focus:outline-none"
          />
        </section>
      )}

      {/* Error Box */}
      {errorMsg && (
        <div className="p-4 rounded-xl bg-red-50 border border-red-200 flex items-start gap-3 text-sm text-red-800">
          <AlertTriangle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
          <div>{errorMsg}</div>
        </div>
      )}

      {/* Parse Result Preview */}
      {parseResult && (
        <section className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-6">
          <div className="flex flex-wrap items-start justify-between gap-4 pb-5 border-b border-slate-100">
            <div className="space-y-1">
              <div className="inline-flex items-center gap-2 text-sm font-semibold text-emerald-700">
                <CheckCircle2 className="w-4 h-4" />
                Đã phân tích xong tệp đề thi
              </div>
              <h2 className="text-xl font-bold text-slate-900">{parseResult.exam.title}</h2>
              <p className="text-sm text-slate-600 font-mono-tabular">
                Nhận diện tự động: Phần I ({parseResult.stats.part1}/9) · Phần II (
                {parseResult.stats.part2}/6) · Phần III ({parseResult.stats.part3}/5) · Phần IV (
                {parseResult.stats.part4}/5)
              </p>
              {parseResult.answerKeyStats.totalApplied > 0 ? (
                <p className="text-xs sm:text-sm font-medium text-emerald-700 font-mono-tabular">
                  Đã tự động nạp đáp án cuối file: {parseResult.answerKeyStats.totalApplied}/25 câu
                  (P.I: {parseResult.answerKeyStats.part1Applied} · P.II:{' '}
                  {parseResult.answerKeyStats.part2Applied} · P.III:{' '}
                  {parseResult.answerKeyStats.part3Applied} · P.IV:{' '}
                  {parseResult.answerKeyStats.part4Applied})
                </p>
              ) : (
                <p className="text-xs text-slate-500">
                  Chưa thấy bảng đáp án ở cuối file — dùng đáp án đi kèm từng câu hoặc nạp bảng đáp
                  án bên dưới.
                </p>
              )}
            </div>

            <div className="flex flex-col items-start sm:items-end gap-3">
              {isSignedIn ? (
                <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg text-xs">
                  <button
                    type="button"
                    onClick={() => setVisibility('public')}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md font-semibold transition-colors cursor-pointer ${
                      visibility === 'public'
                        ? 'bg-white text-[#1D4ED8] shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <Globe className="w-3.5 h-3.5" />
                    Công khai lên kho chung
                  </button>
                  <button
                    type="button"
                    onClick={() => setVisibility('private')}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md font-semibold transition-colors cursor-pointer ${
                      visibility === 'private'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <Lock className="w-3.5 h-3.5" />
                    Lưu riêng tư
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={onSignIn}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1D4ED8] hover:underline cursor-pointer"
                >
                  <LogIn className="w-3.5 h-3.5" />
                  Đăng nhập Google để đăng đề cho nhiều người cùng làm
                </button>
              )}

              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  disabled={isSaving}
                  onClick={async () => {
                    setErrorMsg(null);
                    const scheduleErr = validateExamSchedule(
                      parseResult.exam.openAt,
                      parseResult.exam.closeAt
                    );
                    if (scheduleErr) {
                      setErrorMsg(scheduleErr);
                      return;
                    }
                    setIsSaving(true);
                    try {
                      await onEditImported(parseResult.exam, visibility);
                    } catch (err) {
                      setErrorMsg(
                        err instanceof Error
                          ? err.message
                          : 'Không thể lưu bộ đề lên máy chủ.'
                      );
                    } finally {
                      setIsSaving(false);
                    }
                  }}
                  className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-slate-800 bg-slate-100 hover:bg-slate-200 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                >
                  <PencilLine className="w-4 h-4" />
                  Kiểm tra & Chỉnh sửa đề
                </button>
                {onSaveOnly && (
                  <button
                    type="button"
                    disabled={isSaving}
                    onClick={async () => {
                      setErrorMsg(null);
                      const scheduleErr = validateExamSchedule(
                        parseResult.exam.openAt,
                        parseResult.exam.closeAt
                      );
                      if (scheduleErr) {
                        setErrorMsg(scheduleErr);
                        return;
                      }
                      setIsSaving(true);
                      try {
                        await onSaveOnly(parseResult.exam, visibility);
                      } catch (err) {
                        setErrorMsg(
                          err instanceof Error
                            ? err.message
                            : 'Không thể lưu bộ đề lên máy chủ.'
                        );
                      } finally {
                        setIsSaving(false);
                      }
                    }}
                    className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <Save className="w-4 h-4" />
                    {isSaving ? 'Đang lưu...' : 'Lưu vào kho đề'}
                  </button>
                )}
                <button
                  type="button"
                  disabled={isSaving}
                  onClick={async () => {
                    setErrorMsg(null);
                    const scheduleErr = validateExamSchedule(
                      parseResult.exam.openAt,
                      parseResult.exam.closeAt
                    );
                    if (scheduleErr) {
                      setErrorMsg(scheduleErr);
                      return;
                    }
                    setIsSaving(true);
                    try {
                      await onSaveAndStart(parseResult.exam, visibility);
                    } catch (err) {
                      setErrorMsg(
                        err instanceof Error
                          ? err.message
                          : 'Không thể lưu bộ đề lên máy chủ.'
                      );
                    } finally {
                      setIsSaving(false);
                    }
                  }}
                  className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                >
                  <Play className="w-4 h-4" />
                  {isSaving ? 'Đang lưu...' : 'Lưu & Vào thi ngay'}
                </button>
              </div>
            </div>
          </div>

          {/* Optional Exam Schedule for Teacher Testing */}
          {(() => {
            const scheduleState = getExamScheduleState(parseResult.exam);
            return (
              <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/70 grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
                <div className="md:col-span-4">
                  <label
                    htmlFor="import-open-at"
                    className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 mb-1"
                  >
                    <Calendar className="w-3.5 h-3.5 text-[#1D4ED8]" />
                    Ngày &amp; giờ mở đề (tùy chọn)
                  </label>
                  <input
                    id="import-open-at"
                    type="datetime-local"
                    value={toDateTimeLocalValue(parseResult.exam.openAt)}
                    onChange={(e) => {
                      const nextOpenAt = fromDateTimeLocalValue(e.target.value);
                      setParseResult((prev) =>
                        prev
                          ? { ...prev, exam: { ...prev.exam, openAt: nextOpenAt } }
                          : prev
                      );
                    }}
                    className="w-full h-10 px-3 rounded-lg border border-slate-300 bg-white text-sm font-mono-tabular focus:border-[#1D4ED8] focus:outline-none"
                  />
                </div>
                <div className="md:col-span-4">
                  <label
                    htmlFor="import-close-at"
                    className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 mb-1"
                  >
                    <Clock className="w-3.5 h-3.5 text-[#1D4ED8]" />
                    Ngày &amp; giờ đóng đề (tùy chọn)
                  </label>
                  <input
                    id="import-close-at"
                    type="datetime-local"
                    value={toDateTimeLocalValue(parseResult.exam.closeAt)}
                    onChange={(e) => {
                      const nextCloseAt = fromDateTimeLocalValue(e.target.value);
                      setParseResult((prev) =>
                        prev
                          ? { ...prev, exam: { ...prev.exam, closeAt: nextCloseAt } }
                          : prev
                      );
                    }}
                    className="w-full h-10 px-3 rounded-lg border border-slate-300 bg-white text-sm font-mono-tabular focus:border-[#1D4ED8] focus:outline-none"
                  />
                </div>
                <div className="md:col-span-4 flex flex-wrap items-center justify-between gap-2 pb-1">
                  <div className="space-y-0.5">
                    <div className="text-xs font-semibold text-slate-800">
                      Lịch kiểm tra: {scheduleState.label}
                    </div>
                    <p className="text-[11px] text-slate-500">
                      Học sinh chỉ vào thi được trong khung ngày &amp; giờ đã cài.
                    </p>
                  </div>
                  {(parseResult.exam.openAt || parseResult.exam.closeAt) && (
                    <button
                      type="button"
                      onClick={() =>
                        setParseResult((prev) =>
                          prev
                            ? {
                                ...prev,
                                exam: {
                                  ...prev.exam,
                                  openAt: undefined,
                                  closeAt: undefined,
                                },
                              }
                            : prev
                        )
                      }
                      className="px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:text-red-700 hover:bg-red-50 bg-white border border-slate-200 rounded-lg cursor-pointer whitespace-nowrap"
                    >
                      Xóa lịch
                    </button>
                  )}
                </div>
              </div>
            );
          })()}

          {parseResult.warnings.length > 0 && (
            <div className="p-4 rounded-lg bg-amber-50 border border-amber-200 space-y-1.5 text-sm text-amber-900">
              <p className="font-semibold flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-600" />
                Lưu ý khi phân tích tệp:
              </p>
              <ul className="list-disc pl-5 space-y-1 text-xs sm:text-sm">
                {parseResult.warnings.map((w, idx) => (
                  <li key={idx}>{w}</li>
                ))}
              </ul>
            </div>
          )}

          {/* Auto-filled Answer Key Overview & Quick Re-Apply Panel */}
          <div className="p-4 sm:p-5 rounded-xl border border-slate-200 bg-slate-50/70 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <ListChecks className="w-4 h-4 text-[#1D4ED8]" />
                <h3 className="text-sm font-semibold text-slate-900">
                  Bảng đáp án đã tự động tích hợp (25 câu)
                </h3>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  ref={answerKeyFileRef}
                  type="file"
                  accept=".docx,.pdf,.txt,.md,.tex"
                  onChange={(e) => void handleAnswerKeyFileUpload(e)}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => answerKeyFileRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg cursor-pointer whitespace-nowrap"
                >
                  <Upload className="w-3.5 h-3.5" />
                  Tải file đáp án riêng
                </button>
                <button
                  type="button"
                  onClick={() => setShowAnswerKeyBox((v) => !v)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#1D4ED8] bg-white border border-blue-200 hover:bg-blue-50 rounded-lg cursor-pointer whitespace-nowrap"
                >
                  <ClipboardPaste className="w-3.5 h-3.5" />
                  {showAnswerKeyBox ? 'Ẩn khung dán đáp án' : 'Dán / Sửa bảng đáp án cuối file'}
                </button>
              </div>
            </div>

            {answerKeyNotice && (
              <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs font-medium text-emerald-900">
                {answerKeyNotice}
              </div>
            )}

            {showAnswerKeyBox && (
              <div className="space-y-2.5 bg-white border border-slate-200 rounded-lg p-3.5">
                <p className="text-xs text-slate-600">
                  Dán phần đáp án cuối file (vd:{' '}
                  <span className="font-mono-tabular text-slate-900">
                    Câu 1: ĐSĐĐ · Câu 10: B · Câu 16: 1-B, 2-A, 3-D, 4-E · Câu 21: 9
                  </span>
                  ) rồi bấm cập nhật để tự động điền vào đề:
                </p>
                <textarea
                  rows={5}
                  value={answerKeyDraft}
                  onChange={(e) => setAnswerKeyDraft(e.target.value)}
                  placeholder={'BẢNG ĐÁP ÁN\nCâu 1: Đ - S - Đ - Đ\nCâu 10: B\nCâu 16: 1-B, 2-A, 3-D, 4-E\nCâu 21: 9'}
                  className="w-full p-3 rounded-lg border border-slate-300 font-mono text-xs text-slate-800 focus:border-[#1D4ED8] focus:outline-none"
                />
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => handleApplyManualAnswerKey()}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-lg cursor-pointer whitespace-nowrap"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Tự động cập nhật đáp án
                  </button>
                </div>
              </div>
            )}

            {/* Compact 4-part summary grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
              <div className="bg-white border border-slate-200 rounded-lg p-3 space-y-1.5">
                <p className="font-semibold text-slate-900">Phần I (Câu 1–9 · Đ/S)</p>
                <div className="grid grid-cols-3 gap-x-2 gap-y-1 font-mono-tabular">
                  {parseResult.exam.part1.map((q) => {
                    const code = q.statements.map((s) => (s.isTrue ? 'Đ' : 'S')).join('');
                    const applied = parseResult.answerKeyStats.appliedQuestionNumbers.includes(
                      q.number
                    );
                    return (
                      <div key={q.id} className={applied ? 'text-emerald-700 font-semibold' : 'text-slate-600'}>
                        {q.number}: {code}
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="bg-white border border-slate-200 rounded-lg p-3 space-y-1.5">
                <p className="font-semibold text-slate-900">Phần II (Câu 10–15 · TN)</p>
                <div className="grid grid-cols-3 gap-x-2 gap-y-1 font-mono-tabular">
                  {parseResult.exam.part2.map((q) => {
                    const applied = parseResult.answerKeyStats.appliedQuestionNumbers.includes(
                      q.number
                    );
                    return (
                      <div key={q.id} className={applied ? 'text-emerald-700 font-semibold' : 'text-slate-600'}>
                        {q.number}: {q.correctOption}
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="bg-white border border-slate-200 rounded-lg p-3 space-y-1.5">
                <p className="font-semibold text-slate-900">Phần III (Câu 16–20 · Ghép)</p>
                <div className="space-y-1 font-mono-tabular">
                  {parseResult.exam.part3.map((q) => {
                    const applied = parseResult.answerKeyStats.appliedQuestionNumbers.includes(
                      q.number
                    );
                    const seq = `${q.correctPairs['1']}${q.correctPairs['2']}${q.correctPairs['3']}${q.correctPairs['4']}`;
                    return (
                      <div key={q.id} className={applied ? 'text-emerald-700 font-semibold' : 'text-slate-600'}>
                        {q.number}: 1-{q.correctPairs['1']} 2-{q.correctPairs['2']} 3-
                        {q.correctPairs['3']} 4-{q.correctPairs['4']} ({seq})
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="bg-white border border-slate-200 rounded-lg p-3 space-y-1.5">
                <p className="font-semibold text-slate-900">Phần IV (Câu 21–25 · TLN)</p>
                <div className="space-y-1 font-mono-tabular">
                  {parseResult.exam.part4.map((q) => {
                    const applied = parseResult.answerKeyStats.appliedQuestionNumbers.includes(
                      q.number
                    );
                    return (
                      <div
                        key={q.id}
                        className={`truncate ${applied ? 'text-emerald-700 font-semibold' : 'text-slate-600'}`}
                        title={q.correctAnswer}
                      >
                        {q.number}: {q.correctAnswer}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>

          {/* Live KaTeX Preview of First Question of Each Part */}
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-4">
              <h3 className="text-sm font-semibold text-slate-900">
                Xem trước hiển thị ký hiệu toán học (KaTeX)
              </h3>
              <button
                type="button"
                onClick={() => setShowRawText((v) => !v)}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
              >
                <FileText className="w-3.5 h-3.5" />
                {showRawText ? 'Ẩn văn bản trích xuất thô' : 'Xem văn bản trích xuất thô'}
              </button>
            </div>

            {showRawText && (
              <pre className="p-4 rounded-lg bg-slate-900 text-slate-100 text-xs overflow-x-auto max-h-60 font-mono">
                {parseResult.rawText}
              </pre>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {parseResult.exam.part1[0] && (
                <div className="p-4 rounded-lg border border-slate-200 bg-slate-50/50 space-y-2 text-sm">
                  <p className="text-xs font-semibold text-[#1D4ED8]">Phần I · Câu 1</p>
                  <MathText text={parseResult.exam.part1[0].prompt} block className="text-slate-900" />
                  <QuestionImage src={parseResult.exam.part1[0].image} compact />
                  <div className="text-xs text-slate-700 space-y-1 pt-1">
                    {parseResult.exam.part1[0].statements.map((s) => (
                      <div key={s.id}>
                        <strong>{s.id})</strong> <MathText text={s.text} />{' '}
                        <span className="text-slate-500">({s.isTrue ? 'Đúng' : 'Sai'})</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {parseResult.exam.part2[0] && (
                <div className="p-4 rounded-lg border border-slate-200 bg-slate-50/50 space-y-2 text-sm">
                  <p className="text-xs font-semibold text-[#1D4ED8]">
                    Phần II · Câu 10
                    {(parseResult.exam.part2[0].groupPrompt ||
                      parseResult.exam.part2[0].groupImage ||
                      parseResult.exam.part2[3]?.groupPrompt ||
                      parseResult.exam.part2[3]?.groupImage) && (
                      <span className="text-emerald-700 font-normal">
                        {' '}
                        · Đã nhận diện câu chính
                      </span>
                    )}
                  </p>
                  {(parseResult.exam.part2[0].groupPrompt?.trim() ||
                    parseResult.exam.part2[0].groupImage) && (
                    <div className="p-2.5 rounded-md border border-blue-200 bg-blue-50/50 space-y-1.5 text-xs">
                      <p className="font-semibold text-[#1D4ED8]">Câu chính 1 (Câu 10, 11, 12)</p>
                      {parseResult.exam.part2[0].groupPrompt?.trim() && (
                        <MathText
                          text={parseResult.exam.part2[0].groupPrompt}
                          block
                          className="text-slate-800"
                        />
                      )}
                      <QuestionImage src={parseResult.exam.part2[0].groupImage} compact />
                    </div>
                  )}
                  <MathText text={parseResult.exam.part2[0].prompt} block className="text-slate-900" />
                  <QuestionImage src={parseResult.exam.part2[0].image} compact />
                  <div className="grid grid-cols-2 gap-1 text-xs text-slate-700 pt-1">
                    {parseResult.exam.part2[0].options.map((o) => (
                      <div key={o.id}>
                        <strong>{o.id}.</strong> <MathText text={o.text} />
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {parseResult.exam.part3[0] && (
                <div className="p-4 rounded-lg border border-slate-200 bg-slate-50/50 space-y-2 text-sm">
                  <p className="text-xs font-semibold text-[#1D4ED8]">Phần III · Câu 16 (Ghép cột)</p>
                  <MathText text={parseResult.exam.part3[0].prompt} block className="text-slate-900" />
                  <QuestionImage src={parseResult.exam.part3[0].image} compact />
                  <div className="text-xs text-slate-700">
                    4 ý Cột I · 6 đáp án Cột II · Khóa:{' '}
                    <span className="font-mono-tabular font-semibold">
                      1-{parseResult.exam.part3[0].correctPairs['1']}, 2-
                      {parseResult.exam.part3[0].correctPairs['2']}, 3-
                      {parseResult.exam.part3[0].correctPairs['3']}, 4-
                      {parseResult.exam.part3[0].correctPairs['4']}
                    </span>
                  </div>
                </div>
              )}

              {parseResult.exam.part4[0] && (
                <div className="p-4 rounded-lg border border-slate-200 bg-slate-50/50 space-y-2 text-sm">
                  <p className="text-xs font-semibold text-[#1D4ED8]">Phần IV · Câu 21 (Trả lời ngắn)</p>
                  <MathText text={parseResult.exam.part4[0].prompt} block className="text-slate-900" />
                  <QuestionImage src={parseResult.exam.part4[0].image} compact />
                  <div className="text-xs text-slate-700">
                    Đáp án:{' '}
                    <span className="font-mono-tabular font-semibold text-emerald-700">
                      {parseResult.exam.part4[0].correctAnswer}
                    </span>
                  </div>
                </div>
              )}
            </div>
          </div>
        </section>
      )}
    </main>
  );
};
