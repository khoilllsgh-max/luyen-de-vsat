import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  RotateCcw,
  X,
  XCircle,
} from 'lucide-react';
import {
  ExamAnswers,
  ExamGradingResult,
  MatchLeftKey,
  VsatExam,
} from '../types/exam';
import { formatScore } from '../utils/scoring';
import { getExamSubject, SUBJECT_META } from '../utils/subjects';
import { MathText } from './MathText';
import { QuestionImage } from './QuestionImage';

interface ExamResultViewProps {
  exam: VsatExam;
  answers: ExamAnswers;
  result: ExamGradingResult;
  elapsedSeconds: number;
  initialFilter?: ReviewFilter;
  showScoreModal?: boolean;
  onCloseScoreModal?: () => void;
  onRetake: () => void;
  onBackLibrary: () => void;
}

export type ReviewFilter = 'all' | 'missed' | 'part1' | 'part2' | 'part3' | 'part4';

function formatElapsed(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m} phút ${String(s).padStart(2, '0')} giây`;
}

export const ExamResultView: React.FC<ExamResultViewProps> = ({
  exam,
  answers,
  result,
  elapsedSeconds,
  initialFilter = 'all',
  showScoreModal = false,
  onCloseScoreModal,
  onRetake,
  onBackLibrary,
}) => {
  const [filter, setFilter] = useState<ReviewFilter>(initialFilter);
  const [expandedSolutions, setExpandedSolutions] = useState<Record<string, boolean>>({});

  useEffect(() => {
    setFilter(initialFilter);
  }, [initialFilter]);

  const toggleSolution = (qId: string) => {
    setExpandedSolutions((prev) => ({ ...prev, [qId]: !prev[qId] }));
  };

  const detailMap = new Map(result.details.map((d) => [d.questionId, d]));

  const summaryRows = [
    {
      label: 'Phần I — Đúng / Sai (9 câu)',
      earned: result.partScores.part1.earned,
      max: result.partScores.part1.max,
      note: `${result.partScores.part1.fullCorrect}/${result.partScores.part1.total} câu đạt trọn 6 điểm`,
    },
    {
      label: 'Phần II — Trắc nghiệm 4 lựa chọn (6 câu)',
      earned: result.partScores.part2.earned,
      max: result.partScores.part2.max,
      note: `${result.partScores.part2.fullCorrect}/${result.partScores.part2.total} câu đúng`,
    },
    {
      label: 'Phần III — Ghép cột (5 câu · 1,5đ/ý)',
      earned: result.partScores.part3.earned,
      max: result.partScores.part3.max,
      note: `Ghép đúng ${result.partScores.part3.matchedItems}/${result.partScores.part3.totalItems} ý`,
    },
    {
      label: 'Phần IV — Trả lời ngắn (5 câu)',
      earned: result.partScores.part4.earned,
      max: result.partScores.part4.max,
      note: `${result.partScores.part4.fullCorrect}/${result.partScores.part4.total} câu đúng`,
    },
  ];

  const showPart1 = filter === 'all' || filter === 'missed' || filter === 'part1';
  const showPart2 = filter === 'all' || filter === 'missed' || filter === 'part2';
  const showPart3 = filter === 'all' || filter === 'missed' || filter === 'part3';
  const showPart4 = filter === 'all' || filter === 'missed' || filter === 'part4';

  const shouldInclude = (qId: string) => {
    if (filter !== 'missed') return true;
    const d = detailMap.get(qId);
    return d ? !d.isFullCorrect : true;
  };

  return (
    <main className="max-w-[1200px] mx-auto px-4 sm:px-6 py-8 space-y-8">
      {/* Centered Total Score Popup Modal on Submit */}
      {showScoreModal && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-[2px] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="submitted-score-heading"
        >
          <div className="relative bg-white border border-slate-200 rounded-2xl max-w-md w-full p-7 sm:p-8 text-center shadow-xl space-y-6">
            {onCloseScoreModal && (
              <button
                type="button"
                onClick={onCloseScoreModal}
                className="absolute top-4 right-4 p-2 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
                aria-label="Đóng bảng điểm"
              >
                <X className="w-5 h-5" />
              </button>
            )}

            <div className="space-y-1.5">
              <p className="text-sm font-semibold text-slate-500">
                Kết quả bài thi V-SAT {SUBJECT_META[getExamSubject(exam)].label}
              </p>
              <h2
                id="submitted-score-heading"
                className="text-lg font-bold text-slate-900 leading-snug"
              >
                {exam.title}
              </h2>
            </div>

            <div className="py-5 border-y border-slate-100 space-y-2">
              <p className="text-xs font-semibold text-slate-500">Tổng điểm đạt được</p>
              <div className="flex items-baseline justify-center gap-1.5 font-mono-tabular">
                <span className="text-6xl sm:text-7xl font-bold text-red-600 tracking-tight">
                  {formatScore(result.totalScore)}
                </span>
                <span className="text-2xl font-semibold text-red-400">
                  /{result.maxScore}
                </span>
              </div>
              <p className="text-sm text-slate-600 font-mono-tabular">
                Quy đổi thang 10:{' '}
                <span className="font-bold text-red-600">
                  {formatScore(result.scale10Score)}/10
                </span>{' '}
                · Thời gian: {formatElapsed(elapsedSeconds)}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3 text-left">
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-100">
                <div className="text-xs text-slate-500">Phần I · Đúng/Sai</div>
                <div className="text-sm font-bold text-slate-900 font-mono-tabular mt-0.5">
                  {formatScore(result.partScores.part1.earned)}/{result.partScores.part1.max} đ
                </div>
              </div>
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-100">
                <div className="text-xs text-slate-500">Phần II · Trắc nghiệm</div>
                <div className="text-sm font-bold text-slate-900 font-mono-tabular mt-0.5">
                  {formatScore(result.partScores.part2.earned)}/{result.partScores.part2.max} đ
                </div>
              </div>
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-100">
                <div className="text-xs text-slate-500">Phần III · Ghép cột</div>
                <div className="text-sm font-bold text-slate-900 font-mono-tabular mt-0.5">
                  {formatScore(result.partScores.part3.earned)}/{result.partScores.part3.max} đ
                </div>
              </div>
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-100">
                <div className="text-xs text-slate-500">Phần IV · Trả lời ngắn</div>
                <div className="text-sm font-bold text-slate-900 font-mono-tabular mt-0.5">
                  {formatScore(result.partScores.part4.earned)}/{result.partScores.part4.max} đ
                </div>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row items-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={onCloseScoreModal}
                className="w-full sm:flex-1 px-4 py-2.5 text-sm font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-lg transition-colors cursor-pointer whitespace-nowrap"
              >
                Xem đáp án & lời giải
              </button>
              <button
                type="button"
                onClick={onRetake}
                className="w-full sm:w-auto px-4 py-2.5 text-sm font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
              >
                Thi lại
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Top Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <button
          type="button"
          onClick={onBackLibrary}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          Về thư viện đề
        </button>

        <button
          type="button"
          onClick={onRetake}
          className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-lg transition-colors cursor-pointer"
        >
          <RotateCcw className="w-4 h-4" />
          Thi lại đề này
        </button>
      </div>

      {/* Score Overview Card */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-6">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-6 border-b border-slate-100">
          <div className="space-y-1.5">
            <p className="text-xs font-medium text-slate-500">
              Kết quả bài thi · Môn {SUBJECT_META[getExamSubject(exam)].label} · {exam.code} ·{' '}
              {result.scoringMode === 'vsat_1236'
                ? 'Thang Phần I: 1–2–3–6 điểm'
                : 'Thang Phần I: 0,6–1,5–3–6 điểm'}
            </p>
            <h1 className="text-2xl font-bold text-slate-900">{exam.title}</h1>
            <p className="text-sm text-slate-600">
              Thời gian hoàn thành: <span className="font-mono-tabular font-medium">{formatElapsed(elapsedSeconds)}</span>
            </p>
          </div>

          <div className="flex items-baseline gap-6 shrink-0">
            <div>
              <div className="text-xs text-slate-500">Điểm thô V-SAT</div>
              <div className="text-4xl font-bold text-red-600 font-mono-tabular">
                {formatScore(result.totalScore)}
                <span className="text-xl font-medium text-red-400">/{result.maxScore}</span>
              </div>
            </div>
            <div className="pl-6 border-l border-slate-200">
              <div className="text-xs text-slate-500">Quy đổi thang 10</div>
              <div className="text-2xl font-bold text-red-600 font-mono-tabular">
                {formatScore(result.scale10Score)}
                <span className="text-sm font-medium text-red-400">/10</span>
              </div>
            </div>
          </div>
        </div>

        {/* 4-Part Score Breakdown Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 text-xs font-semibold text-slate-500">
                <th className="py-2.5 pr-4">Phần thi</th>
                <th className="py-2.5 px-4 text-right whitespace-nowrap">Điểm đạt / Tối đa</th>
                <th className="py-2.5 px-4 text-right whitespace-nowrap">Tỉ lệ</th>
                <th className="py-2.5 pl-4">Chi tiết</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {summaryRows.map((row) => {
                const pct = row.max > 0 ? Math.round((row.earned / row.max) * 100) : 0;
                return (
                  <tr key={row.label}>
                    <td className="py-3 pr-4 font-medium text-slate-900">{row.label}</td>
                    <td className="py-3 px-4 text-right font-mono-tabular font-semibold text-slate-900 whitespace-nowrap">
                      {formatScore(row.earned)} / {row.max} đ
                    </td>
                    <td className="py-3 px-4 text-right font-mono-tabular text-slate-600 whitespace-nowrap">
                      {pct}%
                    </td>
                    <td className="py-3 pl-4 text-slate-600">{row.note}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Review Filter Bar */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h2 className="text-xl font-semibold text-slate-900">Đáp án & Lời giải chi tiết</h2>

          <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg overflow-x-auto">
            {(
              [
                { id: 'all', label: 'Tất cả' },
                { id: 'missed', label: 'Câu làm sai' },
                { id: 'part1', label: 'Phần I' },
                { id: 'part2', label: 'Phần II' },
                { id: 'part3', label: 'Phần III' },
                { id: 'part4', label: 'Phần IV' },
              ] as Array<{ id: ReviewFilter; label: string }>
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  filter === tab.id
                    ? 'bg-white text-slate-900 shadow-xs font-semibold'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {filter === 'missed' && result.details.every((d) => d.isFullCorrect) && (
          <div className="bg-white border border-slate-200 rounded-xl p-8 text-center space-y-3">
            <p className="text-base font-semibold text-emerald-700">
              Bạn không có câu nào làm sai — đạt điểm tối đa tất cả các câu!
            </p>
            <button
              type="button"
              onClick={() => setFilter('all')}
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer"
            >
              Xem toàn bộ bài làm
            </button>
          </div>
        )}

        {/* PART 1 REVIEW */}
        {showPart1 &&
          exam.part1.filter((q) => shouldInclude(q.id)).map((q) => {
            const detail = detailMap.get(q.id)!;
            const userResp = answers.part1[q.id] ?? {};
            const isOpen = Boolean(expandedSolutions[q.id]);

            return (
              <article
                key={q.id}
                className="bg-white border border-slate-200 rounded-xl p-6 space-y-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100">
                  <div className="flex items-center gap-2 text-sm">
                    <span className="font-bold text-slate-900">Câu {q.number}</span>
                    <span className="text-slate-400">·</span>
                    <span className="text-slate-600">Phần I (Đúng / Sai)</span>
                  </div>
                  <div
                    className={`inline-flex items-center gap-1.5 text-sm font-semibold font-mono-tabular ${
                      detail.isFullCorrect
                        ? 'text-emerald-700'
                        : detail.earned > 0
                          ? 'text-amber-700'
                          : 'text-red-700'
                    }`}
                  >
                    {detail.isFullCorrect ? (
                      <CheckCircle2 className="w-4 h-4" />
                    ) : (
                      <XCircle className="w-4 h-4" />
                    )}
                    <span>
                      +{formatScore(detail.earned)}/{detail.max} đ ({detail.correctCount}/4 ý đúng)
                    </span>
                  </div>
                </div>

                <MathText text={q.prompt} block className="text-slate-900 text-sm sm:text-base" />
                <QuestionImage src={q.image} caption={q.imageCaption} alt={`Hình minh họa Câu ${q.number}`} compact />

                <div className="space-y-2">
                  {q.statements.map((stmt) => {
                    const userVal = userResp[stmt.id];
                    const isRight = userVal === stmt.isTrue;
                    return (
                      <div
                        key={stmt.id}
                        className={`p-3 rounded-lg border text-sm flex flex-col sm:flex-row sm:items-center justify-between gap-2 ${
                          isRight
                            ? 'bg-emerald-50/40 border-emerald-200'
                            : 'bg-red-50/40 border-red-200'
                        }`}
                      >
                        <div className="flex items-start gap-2 text-slate-800">
                          <span className="font-mono-tabular font-semibold">{stmt.id})</span>
                          <MathText text={stmt.text} />
                        </div>
                        <div className="flex items-center gap-3 text-xs shrink-0 whitespace-nowrap">
                          <span className="text-slate-600">
                            Bạn chọn:{' '}
                            <strong>
                              {typeof userVal === 'boolean'
                                ? userVal
                                  ? 'Đúng'
                                  : 'Sai'
                                : 'Bỏ trống'}
                            </strong>
                          </span>
                          <span className="text-slate-300">|</span>
                          <span className="font-semibold text-slate-900">
                            Đáp án: {stmt.isTrue ? 'Đúng' : 'Sai'}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {q.explanation && (
                  <div className="pt-2">
                    <button
                      type="button"
                      onClick={() => toggleSolution(q.id)}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#1D4ED8] hover:underline cursor-pointer"
                    >
                      {isOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                      {isOpen ? 'Ẩn lời giải chi tiết' : 'Xem lời giải chi tiết'}
                    </button>
                    {isOpen && (
                      <div className="mt-2.5 p-4 rounded-lg bg-slate-50 border border-slate-200 text-sm text-slate-800">
                        <MathText text={q.explanation} block />
                      </div>
                    )}
                  </div>
                )}
              </article>
            );
          })}

        {/* PART 2 REVIEW */}
        {showPart2 &&
          (() => {
            const shownGroups = new Set<number>();
            return exam.part2
              .map((q, origIdx) => ({ q, origIdx }))
              .filter(({ q }) => shouldInclude(q.id))
              .map(({ q, origIdx }) => {
                const detail = detailMap.get(q.id)!;
                const userChoice = answers.part2[q.id];
                const isOpen = Boolean(expandedSolutions[q.id]);
                const groupIdx = origIdx < 3 ? 0 : 3;
                const groupLeader = exam.part2[groupIdx];
                const shouldRenderGroupCard =
                  !shownGroups.has(groupIdx) &&
                  Boolean(
                    groupLeader?.groupPrompt?.trim() ||
                      groupLeader?.groupTitle?.trim() ||
                      groupLeader?.groupImage
                  );
                if (shouldRenderGroupCard) {
                  shownGroups.add(groupIdx);
                }

                return (
                  <React.Fragment key={q.id}>
                    {shouldRenderGroupCard && groupLeader && (
                      <div className="rounded-xl border border-blue-200 bg-blue-50/40 p-5 space-y-2.5">
                        <p className="text-xs sm:text-sm font-bold text-[#1D4ED8]">
                          {groupIdx === 0
                            ? 'Câu chính 1 · Áp dụng cho Câu 10, 11, 12'
                            : 'Câu chính 2 · Áp dụng cho Câu 13, 14, 15'}
                        </p>
                        {groupLeader.groupPrompt?.trim() && (
                          <MathText
                            text={groupLeader.groupPrompt}
                            block
                            className="text-slate-900 text-sm sm:text-base"
                          />
                        )}
                        <QuestionImage
                          src={groupLeader.groupImage}
                          caption={groupLeader.groupImageCaption}
                          alt={`Hình minh họa chung cho ${groupIdx === 0 ? 'Câu 10, 11, 12' : 'Câu 13, 14, 15'}`}
                          compact
                        />
                      </div>
                    )}

                    <article className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
                      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100">
                        <div className="flex items-center gap-2 text-sm">
                          <span className="font-bold text-slate-900">Câu {q.number}</span>
                    <span className="text-slate-400">·</span>
                    <span className="text-slate-600">Phần II (Trắc nghiệm)</span>
                  </div>
                  <div
                    className={`inline-flex items-center gap-1.5 text-sm font-semibold font-mono-tabular ${
                      detail.isFullCorrect ? 'text-emerald-700' : 'text-red-700'
                    }`}
                  >
                    {detail.isFullCorrect ? (
                      <CheckCircle2 className="w-4 h-4" />
                    ) : (
                      <XCircle className="w-4 h-4" />
                    )}
                    <span>
                      +{formatScore(detail.earned)}/{detail.max} đ
                    </span>
                  </div>
                </div>

                <MathText text={q.prompt} block className="text-slate-900 text-sm sm:text-base" />
                <QuestionImage src={q.image} caption={q.imageCaption} alt={`Hình minh họa Câu ${q.number}`} compact />

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {q.options.map((opt) => {
                    const isCorrectOpt = opt.id === q.correctOption;
                    const isUserOpt = opt.id === userChoice;

                    let boxClass = 'border-slate-200 bg-white text-slate-700';
                    let tag = '';
                    if (isCorrectOpt) {
                      boxClass = 'border-emerald-300 bg-emerald-50/60 text-slate-900';
                      tag = isUserOpt ? 'Đúng (Bạn chọn)' : 'Đáp án đúng';
                    } else if (isUserOpt) {
                      boxClass = 'border-red-300 bg-red-50/60 text-slate-900';
                      tag = 'Bạn chọn (Sai)';
                    }

                    return (
                      <div
                        key={opt.id}
                        className={`p-3 rounded-lg border text-sm flex items-center justify-between gap-2 ${boxClass}`}
                      >
                        <div className="flex items-start gap-2">
                          <span className="font-mono-tabular font-bold">{opt.id}.</span>
                          <MathText text={opt.text} />
                        </div>
                        {tag && (
                          <span className="text-xs font-semibold whitespace-nowrap shrink-0">
                            {tag}
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>

                {q.explanation && (
                  <div className="pt-2">
                    <button
                      type="button"
                      onClick={() => toggleSolution(q.id)}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#1D4ED8] hover:underline cursor-pointer"
                    >
                      {isOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                      {isOpen ? 'Ẩn lời giải chi tiết' : 'Xem lời giải chi tiết'}
                    </button>
                    {isOpen && (
                      <div className="mt-2.5 p-4 rounded-lg bg-slate-50 border border-slate-200 text-sm text-slate-800">
                        <MathText text={q.explanation} block />
                      </div>
                    )}
                  </div>
                )}
                    </article>
                  </React.Fragment>
                );
              });
          })()}

        {/* PART 3 REVIEW */}
        {showPart3 &&
          exam.part3.filter((q) => shouldInclude(q.id)).map((q) => {
            const detail = detailMap.get(q.id)!;
            const userPairs = answers.part3[q.id] ?? {};
            const isOpen = Boolean(expandedSolutions[q.id]);

            return (
              <article
                key={q.id}
                className="bg-white border border-slate-200 rounded-xl p-6 space-y-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100">
                  <div className="flex items-center gap-2 text-sm">
                    <span className="font-bold text-slate-900">Câu {q.number}</span>
                    <span className="text-slate-400">·</span>
                    <span className="text-slate-600">Phần III (Ghép cột · 1,5đ/ý)</span>
                  </div>
                  <div
                    className={`inline-flex items-center gap-1.5 text-sm font-semibold font-mono-tabular ${
                      detail.isFullCorrect
                        ? 'text-emerald-700'
                        : detail.earned > 0
                          ? 'text-amber-700'
                          : 'text-red-700'
                    }`}
                  >
                    {detail.isFullCorrect ? (
                      <CheckCircle2 className="w-4 h-4" />
                    ) : (
                      <XCircle className="w-4 h-4" />
                    )}
                    <span>
                      +{formatScore(detail.earned)}/{detail.max} đ ({detail.correctCount}/4 ý đúng)
                    </span>
                  </div>
                </div>

                <MathText text={q.prompt} block className="text-slate-900 text-sm sm:text-base" />
                <QuestionImage src={q.image} caption={q.imageCaption} alt={`Hình minh họa Câu ${q.number}`} compact />

                <div className="space-y-2">
                  {(['1', '2', '3', '4'] as MatchLeftKey[]).map((lk) => {
                    const leftItem = q.leftItems.find((i) => i.id === lk);
                    const chosenKey = userPairs[lk];
                    const correctKey = q.correctPairs[lk];
                    const chosenOpt = q.rightOptions.find((o) => o.id === chosenKey);
                    const correctOpt = q.rightOptions.find((o) => o.id === correctKey);
                    const isRight = chosenKey === correctKey;

                    return (
                      <div
                        key={lk}
                        className={`p-3.5 rounded-lg border text-sm space-y-1.5 ${
                          isRight
                            ? 'bg-emerald-50/40 border-emerald-200'
                            : 'bg-red-50/40 border-red-200'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex items-start gap-2 font-medium text-slate-900">
                            <span className="font-mono-tabular font-bold">{lk}.</span>
                            <MathText text={leftItem?.text ?? ''} />
                          </div>
                          <span
                            className={`text-xs font-semibold font-mono-tabular whitespace-nowrap shrink-0 ${
                              isRight ? 'text-emerald-700' : 'text-red-700'
                            }`}
                          >
                            {isRight ? '+1,5 đ' : '0 đ'}
                          </span>
                        </div>

                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-700 pl-5">
                          <span>
                            Bạn ghép:{' '}
                            <strong>
                              {chosenKey ? `${chosenKey}. ` : 'Chưa ghép'}
                            </strong>
                            {chosenOpt && <MathText text={chosenOpt.text} />}
                          </span>
                          {!isRight && (
                            <span className="text-emerald-800">
                              Đáp án đúng: <strong>{correctKey}. </strong>
                              {correctOpt && <MathText text={correctOpt.text} />}
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {q.explanation && (
                  <div className="pt-2">
                    <button
                      type="button"
                      onClick={() => toggleSolution(q.id)}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#1D4ED8] hover:underline cursor-pointer"
                    >
                      {isOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                      {isOpen ? 'Ẩn lời giải chi tiết' : 'Xem lời giải chi tiết'}
                    </button>
                    {isOpen && (
                      <div className="mt-2.5 p-4 rounded-lg bg-slate-50 border border-slate-200 text-sm text-slate-800">
                        <MathText text={q.explanation} block />
                      </div>
                    )}
                  </div>
                )}
              </article>
            );
          })}

        {/* PART 4 REVIEW */}
        {showPart4 &&
          exam.part4.filter((q) => shouldInclude(q.id)).map((q) => {
            const detail = detailMap.get(q.id)!;
            const userText = answers.part4[q.id] ?? '';
            const isOpen = Boolean(expandedSolutions[q.id]);

            return (
              <article
                key={q.id}
                className="bg-white border border-slate-200 rounded-xl p-6 space-y-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100">
                  <div className="flex items-center gap-2 text-sm">
                    <span className="font-bold text-slate-900">Câu {q.number}</span>
                    <span className="text-slate-400">·</span>
                    <span className="text-slate-600">Phần IV (Trả lời ngắn)</span>
                  </div>
                  <div
                    className={`inline-flex items-center gap-1.5 text-sm font-semibold font-mono-tabular ${
                      detail.isFullCorrect ? 'text-emerald-700' : 'text-red-700'
                    }`}
                  >
                    {detail.isFullCorrect ? (
                      <CheckCircle2 className="w-4 h-4" />
                    ) : (
                      <XCircle className="w-4 h-4" />
                    )}
                    <span>
                      +{formatScore(detail.earned)}/{detail.max} đ
                    </span>
                  </div>
                </div>

                <MathText text={q.prompt} block className="text-slate-900 text-sm sm:text-base" />
                <QuestionImage src={q.image} caption={q.imageCaption} alt={`Hình minh họa Câu ${q.number}`} compact />

                <div className="flex flex-wrap items-center gap-6 text-sm p-3.5 rounded-lg bg-slate-50 border border-slate-200">
                  <div>
                    <span className="text-slate-500">Câu trả lời của bạn: </span>
                    <span
                      className={`font-mono-tabular font-semibold ${
                        detail.isFullCorrect ? 'text-emerald-700' : 'text-red-700'
                      }`}
                    >
                      {userText.trim() || '(Bỏ trống)'}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500">Đáp án chuẩn: </span>
                    <span className="font-mono-tabular font-bold text-emerald-700">
                      {q.correctAnswer}
                    </span>
                  </div>
                </div>

                {q.explanation && (
                  <div className="pt-2">
                    <button
                      type="button"
                      onClick={() => toggleSolution(q.id)}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#1D4ED8] hover:underline cursor-pointer"
                    >
                      {isOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                      {isOpen ? 'Ẩn lời giải chi tiết' : 'Xem lời giải chi tiết'}
                    </button>
                    {isOpen && (
                      <div className="mt-2.5 p-4 rounded-lg bg-slate-50 border border-slate-200 text-sm text-slate-800">
                        <MathText text={q.explanation} block />
                      </div>
                    )}
                  </div>
                )}
              </article>
            );
          })}
      </section>
    </main>
  );
};
