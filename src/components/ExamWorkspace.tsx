import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Clock,
  Flag,
  Hourglass,
} from 'lucide-react';
import {
  ChoiceKey,
  ExamAnswers,
  MatchLeftKey,
  MatchRightKey,
  Part1Question,
  Part1ScoringMode,
  Part2Question,
  Part3Question,
  Part4Question,
  TrueFalseKey,
  VsatExam,
} from '../types/exam';
import { createEmptyAnswers } from '../utils/scoring';
import { formatExamDateOnly, formatExamDateTime } from '../utils/examSchedule';
import { getExamSubject, SUBJECT_META } from '../utils/subjects';
import { MathText } from './MathText';
import { QuestionImage } from './QuestionImage';

interface ExamWorkspaceProps {
  exam: VsatExam;
  scoringMode: Part1ScoringMode;
  accountLabel?: string;
  isSubmitted?: boolean;
  onSubmit: (answers: ExamAnswers, elapsedSeconds: number) => void;
  onExit: () => void;
}

type FlatQuestion =
  | { part: 1; index: number; question: Part1Question }
  | { part: 2; index: number; question: Part2Question }
  | { part: 3; index: number; question: Part3Question }
  | { part: 4; index: number; question: Part4Question };

type QuestionStatus = 'full' | 'partial' | 'none';

export const ExamWorkspace: React.FC<ExamWorkspaceProps> = ({
  exam,
  scoringMode,
  accountLabel = 'Thí sinh',
  isSubmitted = false,
  onSubmit,
  onExit,
}) => {
  const flatQuestions: FlatQuestion[] = useMemo(() => {
    const list: FlatQuestion[] = [];
    exam.part1.forEach((q) => list.push({ part: 1, index: list.length, question: q }));
    exam.part2.forEach((q) => list.push({ part: 2, index: list.length, question: q }));
    exam.part3.forEach((q) => list.push({ part: 3, index: list.length, question: q }));
    exam.part4.forEach((q) => list.push({ part: 4, index: list.length, question: q }));
    return list;
  }, [exam]);

  const totalSeconds = exam.durationMinutes * 60;
  const [remainingSeconds, setRemainingSeconds] = useState(totalSeconds);
  const [activeIndex, setActiveIndex] = useState(0);
  const [answers, setAnswers] = useState<ExamAnswers>(() => createEmptyAnswers());
  const [flaggedIds, setFlaggedIds] = useState<Record<string, boolean>>({});
  const [showSubmitModal, setShowSubmitModal] = useState(false);
  const [showExitModal, setShowExitModal] = useState(false);

  const questionRefs = useRef<Record<string, HTMLElement | null>>({});
  const navStripRef = useRef<HTMLDivElement | null>(null);
  const navButtonRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const programmaticScrollRef = useRef(false);
  const programmaticTimerRef = useRef<number | null>(null);

  // Countdown timer (paused once submitted)
  useEffect(() => {
    if (isSubmitted) return;
    const timer = window.setInterval(() => {
      setRemainingSeconds((prev) => {
        if (prev <= 1) {
          window.clearInterval(timer);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [isSubmitted]);

  // Auto-submit when timer hits 0
  useEffect(() => {
    if (remainingSeconds === 0 && !isSubmitted) {
      onSubmit(answers, totalSeconds);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [remainingSeconds, isSubmitted]);

  // Clean up programmatic scroll lock timer on unmount
  useEffect(() => {
    return () => {
      if (programmaticTimerRef.current !== null) {
        window.clearTimeout(programmaticTimerRef.current);
      }
    };
  }, []);

  // Scroll-spy: update activeIndex smoothly as student scrolls through the exam paper
  useEffect(() => {
    let rafId = 0;

    const updateActiveOnScroll = () => {
      if (programmaticScrollRef.current || flatQuestions.length === 0) return;

      const scrollBottom = window.scrollY + window.innerHeight;
      const docHeight = document.documentElement.scrollHeight;
      if (docHeight - scrollBottom <= 48) {
        setActiveIndex(flatQuestions.length - 1);
        return;
      }

      const anchorY = 140;
      let currentIdx = 0;
      for (let i = 0; i < flatQuestions.length; i++) {
        const el = questionRefs.current[flatQuestions[i].question.id];
        if (!el) continue;
        const rect = el.getBoundingClientRect();
        if (rect.top <= anchorY) {
          currentIdx = i;
        } else {
          break;
        }
      }
      setActiveIndex((prev) => (prev === currentIdx ? prev : currentIdx));
    };

    const handleScroll = () => {
      if (rafId) return;
      rafId = window.requestAnimationFrame(() => {
        rafId = 0;
        updateActiveOnScroll();
      });
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', handleScroll);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [flatQuestions]);

  // Keep active question button horizontally visible in the bottom strip on narrower viewports
  useEffect(() => {
    const activeItem = flatQuestions[activeIndex];
    const strip = navStripRef.current;
    if (!activeItem || !strip) return;
    const btn = navButtonRefs.current[activeItem.question.id];
    if (!btn) return;

    const stripLeft = strip.scrollLeft;
    const stripRight = stripLeft + strip.clientWidth;
    const btnLeft = btn.offsetLeft;
    const btnRight = btnLeft + btn.offsetWidth;

    if (btnLeft < stripLeft + 12) {
      strip.scrollTo({ left: Math.max(0, btnLeft - 16), behavior: 'smooth' });
    } else if (btnRight > stripRight - 12) {
      strip.scrollTo({
        left: btnRight - strip.clientWidth + 16,
        behavior: 'smooth',
      });
    }
  }, [activeIndex, flatQuestions]);

  const scrollToQuestionIndex = useCallback(
    (index: number) => {
      const clamped = Math.max(0, Math.min(flatQuestions.length - 1, index));
      const target = flatQuestions[clamped];
      if (!target) return;
      setActiveIndex(clamped);

      const el = questionRefs.current[target.question.id];
      if (!el) return;

      programmaticScrollRef.current = true;
      if (programmaticTimerRef.current !== null) {
        window.clearTimeout(programmaticTimerRef.current);
      }

      el.scrollIntoView({ behavior: 'smooth', block: 'start' });

      programmaticTimerRef.current = window.setTimeout(() => {
        programmaticScrollRef.current = false;
      }, 600);
    },
    [flatQuestions]
  );

  const getQuestionProgress = useCallback(
    (item: FlatQuestion): { status: QuestionStatus; done: number; total: number } => {
      if (item.part === 1) {
        const resp = answers.part1[item.question.id];
        if (!resp) return { status: 'none', done: 0, total: 4 };
        const count = (['a', 'b', 'c', 'd'] as TrueFalseKey[]).filter(
          (k) => typeof resp[k] === 'boolean'
        ).length;
        if (count === 4) return { status: 'full', done: 4, total: 4 };
        return { status: count > 0 ? 'partial' : 'none', done: count, total: 4 };
      }
      if (item.part === 2) {
        const done = answers.part2[item.question.id] ? 1 : 0;
        return { status: done ? 'full' : 'none', done, total: 1 };
      }
      if (item.part === 3) {
        const resp = answers.part3[item.question.id];
        if (!resp) return { status: 'none', done: 0, total: 4 };
        const count = (['1', '2', '3', '4'] as MatchLeftKey[]).filter((k) =>
          Boolean(resp[k])
        ).length;
        if (count === 4) return { status: 'full', done: 4, total: 4 };
        return { status: count > 0 ? 'partial' : 'none', done: count, total: 4 };
      }
      const text = answers.part4[item.question.id];
      const done = text && text.trim().length > 0 ? 1 : 0;
      return { status: done ? 'full' : 'none', done, total: 1 };
    },
    [answers]
  );

  const completedCount = useMemo(
    () => flatQuestions.filter((item) => getQuestionProgress(item).status === 'full').length,
    [flatQuestions, getQuestionProgress]
  );

  const partialCount = useMemo(
    () => flatQuestions.filter((item) => getQuestionProgress(item).status === 'partial').length,
    [flatQuestions, getQuestionProgress]
  );

  const unansweredCount = flatQuestions.length - completedCount - partialCount;

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const toggleFlag = (qId: string) => {
    setFlaggedIds((prev) => ({ ...prev, [qId]: !prev[qId] }));
  };

  const handlePart1Select = (qId: string, stmtId: TrueFalseKey, value: boolean) => {
    setAnswers((prev) => ({
      ...prev,
      part1: {
        ...prev.part1,
        [qId]: {
          ...prev.part1[qId],
          [stmtId]: value,
        },
      },
    }));
  };

  const handlePart2Select = (qId: string, option: ChoiceKey) => {
    setAnswers((prev) => ({
      ...prev,
      part2: {
        ...prev.part2,
        [qId]: option,
      },
    }));
  };

  const handlePart3Select = (
    qId: string,
    leftKey: MatchLeftKey,
    rightKey: MatchRightKey | ''
  ) => {
    setAnswers((prev) => {
      const existing = { ...(prev.part3[qId] ?? {}) };
      if (!rightKey) {
        delete existing[leftKey];
      } else {
        existing[leftKey] = rightKey;
      }
      return {
        ...prev,
        part3: {
          ...prev.part3,
          [qId]: existing,
        },
      };
    });
  };

  const handlePart4Change = (qId: string, value: string) => {
    setAnswers((prev) => ({
      ...prev,
      part4: {
        ...prev.part4,
        [qId]: value,
      },
    }));
  };

  const handleConfirmSubmit = () => {
    setShowSubmitModal(false);
    onSubmit(answers, totalSeconds - remainingSeconds);
  };

  const timerUrgent = remainingSeconds <= 180;

  const partSections = useMemo(() => {
    const p1End = exam.part1.length;
    const p2End = p1End + exam.part2.length;
    const p3End = p2End + exam.part3.length;
    const p4End = p3End + exam.part4.length;

    const defs: Array<{
      part: 1 | 2 | 3 | 4;
      short: string;
      heading: string;
      range: string;
      desc: string;
      items: FlatQuestion[];
    }> = [
      {
        part: 1,
        short: 'Phần I · Đúng/Sai',
        heading: 'Phần I — Câu trắc nghiệm đúng sai',
        range: `Câu 1–${p1End}`,
        desc:
          scoringMode === 'vsat_1236'
            ? 'Mỗi câu 6đ (1 ý: 1đ · 2 ý: 2đ · 3 ý: 3đ · 4 ý: 6đ)'
            : 'Mỗi câu 6đ (1 ý: 0,6đ · 2 ý: 1,5đ · 3 ý: 3đ · 4 ý: 6đ)',
        items: flatQuestions.filter((q) => q.part === 1),
      },
      {
        part: 2,
        short: 'Phần II · Trắc nghiệm',
        heading: 'Phần II — Trắc nghiệm 4 lựa chọn',
        range: `Câu ${p1End + 1}–${p2End}`,
        desc: 'Chọn 1 đáp án đúng nhất (6 điểm / câu)',
        items: flatQuestions.filter((q) => q.part === 2),
      },
      {
        part: 3,
        short: 'Phần III · Ghép cột',
        heading: 'Phần III — Câu hỏi ghép cặp',
        range: `Câu ${p2End + 1}–${p3End}`,
        desc: '4 ý ghép 6 đáp án · 1,5 điểm mỗi ý đúng (tối đa 6đ / câu)',
        items: flatQuestions.filter((q) => q.part === 3),
      },
      {
        part: 4,
        short: 'Phần IV · Trả lời ngắn',
        heading: 'Phần IV — Câu trả lời ngắn',
        range: `Câu ${p3End + 1}–${p4End}`,
        desc: 'Nhập đáp số chính xác (6 điểm / câu)',
        items: flatQuestions.filter((q) => q.part === 4),
      },
    ];

    return defs.filter((s) => s.items.length > 0);
  }, [exam, flatQuestions, scoringMode]);

  return (
    <div className="min-h-screen bg-[#EAF4FB] flex flex-col text-[#1E293B]">
      {/* V-SAT Top Exam Header Bar */}
      <header className="sticky top-0 z-30 bg-[#1EC4F4] border-b-2 border-[#0B98C9] shadow-xs">
        <div className="max-w-[1380px] mx-auto px-3 sm:px-5 h-14 flex items-center justify-between gap-3">
          {/* Left: Account Field */}
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="text-xs sm:text-sm font-bold text-[#0F172A] whitespace-nowrap shrink-0">
              Tài khoản:
            </span>
            <div className="bg-white/95 border border-[#0B98C9]/40 rounded px-3 py-1 text-xs sm:text-sm font-medium text-[#0F172A] min-w-[110px] sm:min-w-[170px] max-w-[240px] truncate">
              {accountLabel}
            </div>
          </div>

          {/* Right: Quay lại · MÔN THI Toán · Timer · NỘP BÀI */}
          <div className="flex items-center gap-2 sm:gap-3.5 shrink-0">
            <button
              type="button"
              onClick={() => setShowExitModal(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-white/35 hover:bg-white/55 border border-white/50 text-xs sm:text-sm font-semibold text-[#0F172A] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Quay lại</span>
            </button>

            <div className="hidden sm:flex flex-col items-center justify-center px-1.5 leading-tight shrink-0">
              <span className="text-[10px] font-bold text-[#0F172A]/80 tracking-wide">
                MÔN THI
              </span>
              <span className="text-sm font-bold text-[#0F172A]">
                {SUBJECT_META[getExamSubject(exam)].label}
              </span>
            </div>

            <div
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md font-mono-tabular text-sm sm:text-base font-bold whitespace-nowrap shrink-0 border ${
                timerUrgent
                  ? 'bg-[#FEE2E2] border-[#EF4444] text-[#B91C1C]'
                  : 'bg-[#F3C636] border-[#D9AA1E] text-[#1E293B]'
              }`}
              aria-label="Thời gian còn lại"
            >
              <Hourglass className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
              <span>{formatTimer(remainingSeconds)}</span>
            </div>

            <button
              type="button"
              onClick={() => setShowSubmitModal(true)}
              className="px-3.5 sm:px-4 py-1.5 rounded-md bg-[#D32F2F] hover:bg-[#B71C1C] text-white text-xs sm:text-sm font-bold tracking-wide transition-colors whitespace-nowrap shrink-0 cursor-pointer shadow-xs"
            >
              NỘP BÀI
            </button>
          </div>
        </div>
      </header>

      {/* Main Continuous Exam Paper */}
      <main className="max-w-[1280px] w-full mx-auto px-3 sm:px-5 pt-5 pb-24 flex-1 space-y-6">
        {/* Exam Paper Metadata Bar: Title, Code, Date & Schedule */}
        <div className="bg-white border border-slate-200 rounded-xl px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 text-xs sm:text-sm">
          <div className="min-w-0 space-y-0.5">
            <h1 className="font-bold text-slate-900 truncate">{exam.title}</h1>
            <div className="text-xs text-slate-500 font-mono-tabular flex flex-wrap items-center gap-x-3 gap-y-1">
              <span>Mã đề: {exam.code}</span>
              <span>Thời gian làm bài: {exam.durationMinutes} phút</span>
              <span className="inline-flex items-center gap-1">
                <Calendar className="w-3.5 h-3.5 text-slate-400" />
                Ngày thi: {formatExamDateOnly(new Date().toISOString())}
              </span>
            </div>
          </div>
          {(exam.openAt || exam.closeAt) && (
            <div className="inline-flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-700 font-mono-tabular">
              <Clock className="w-3.5 h-3.5 text-[#1D4ED8] shrink-0" />
              {exam.openAt && <span>Mở: {formatExamDateTime(exam.openAt)}</span>}
              {exam.closeAt && <span>Đóng: {formatExamDateTime(exam.closeAt)}</span>}
            </div>
          )}
        </div>

        {/* Continuous Sections & Questions (1 -> 25) */}
        {partSections.map((section) => {
          return (
            <section
              key={section.part}
              aria-labelledby={`part-heading-${section.part}`}
              className="space-y-5"
            >
              {/* V-SAT Bright Sky-Cyan Part Banner */}
              <div className="bg-[#1EC4F4] border border-[#0DA6D8] rounded-xl px-5 py-3.5 shadow-2xs space-y-1">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h2
                    id={`part-heading-${section.part}`}
                    className="text-sm sm:text-base font-bold text-[#0F172A]"
                  >
                    {section.heading}
                  </h2>
                  <span className="text-xs font-semibold text-[#0F172A]/80 font-mono-tabular">
                    {section.range}
                  </span>
                </div>
                <p className="text-xs sm:text-sm italic font-medium text-[#0F172A]/90">
                  {section.desc}
                </p>
              </div>

              {/* Stack of Question Cards */}
              <div className="space-y-5">
                {section.items.map((item, idxInPart) => {
                  const q = item.question;
                  const isCurrent = item.index === activeIndex;
                  const isFlagged = Boolean(flaggedIds[q.id]);

                  const showPart2GroupCard =
                    item.part === 2 &&
                    (idxInPart === 0 || idxInPart === 3) &&
                    Boolean(
                      item.question.groupPrompt?.trim() ||
                        item.question.groupTitle?.trim() ||
                        item.question.groupImage
                    );
                  const part2GroupRange =
                    idxInPart === 0 ? 'Câu 10, 11, 12' : 'Câu 13, 14, 15';

                  return (
                    <React.Fragment key={q.id}>
                      {showPart2GroupCard && item.part === 2 && (
                        <div className="rounded-lg border-[1.5px] border-[#1EC4F4] bg-[#E8F8FE] p-4 sm:p-5 space-y-3">
                          <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#1EC4F4]/40">
                            <span className="text-xs sm:text-sm font-bold text-[#0369A1]">
                              {idxInPart === 0 ? 'Câu chính 1' : 'Câu chính 2'} · Áp dụng cho{' '}
                              {part2GroupRange}
                            </span>
                            {item.question.groupTitle?.trim() && (
                              <span className="text-xs font-medium text-slate-700">
                                {item.question.groupTitle}
                              </span>
                            )}
                          </div>
                          {item.question.groupPrompt?.trim() && (
                            <div className="text-sm sm:text-[15px] text-[#0F172A] leading-relaxed">
                              <MathText text={item.question.groupPrompt} block />
                            </div>
                          )}
                          <QuestionImage
                            src={item.question.groupImage}
                            caption={item.question.groupImageCaption}
                            alt={`Hình minh họa chung cho ${part2GroupRange}`}
                          />
                        </div>
                      )}

                      <article
                        id={`question-${q.number}`}
                        ref={(el) => {
                          questionRefs.current[q.id] = el;
                        }}
                        onClick={() => {
                          if (activeIndex !== item.index) {
                            setActiveIndex(item.index);
                          }
                        }}
                        className={`scroll-mt-18 bg-white rounded-lg border-[1.5px] border-[#1EC4F4] overflow-hidden transition-shadow ${
                          isCurrent
                            ? 'ring-2 ring-[#1EC4F4]/30 shadow-sm'
                            : 'shadow-[0_1px_6px_rgba(14,165,233,0.08)]'
                        }`}
                      >
                        {/* V-SAT Bright Sky-Cyan Question Header Bar */}
                        <div className="bg-[#1EC4F4] px-4 sm:px-5 py-2.5 flex items-center justify-between gap-3">
                          <span className="text-sm sm:text-base font-bold text-[#0F172A] font-mono-tabular">
                            Câu {q.number}.
                          </span>

                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              toggleFlag(q.id);
                            }}
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                              isFlagged
                                ? 'bg-[#FDE047] text-[#0F172A]'
                                : 'bg-white/30 text-[#0F172A] hover:bg-white/50'
                            }`}
                          >
                            <Flag className="w-3.5 h-3.5" />
                            <span>{isFlagged ? 'Đã đánh dấu' : 'Đánh dấu'}</span>
                          </button>
                        </div>

                        {/* Question Content Body */}
                        <div className="p-4 sm:p-6 space-y-5">
                          {/* Question Prompt & Optional Image */}
                          <div className="text-[15px] sm:text-base text-[#1E293B] leading-relaxed space-y-3">
                            <MathText text={q.prompt} block />
                            <QuestionImage
                              src={q.image}
                              caption={q.imageCaption}
                              alt={`Hình minh họa Câu ${q.number}`}
                            />
                          </div>

                          {/* PART 1: True/False 3-Column Table (Đúng | Sai | Mệnh đề) */}
                          {item.part === 1 && (
                            <div className="overflow-x-auto rounded-sm border border-[#B8E6F8]">
                              <table className="w-full border-collapse text-sm sm:text-[15px]">
                                <thead>
                                  <tr className="bg-[#E5E7EB] text-[#1E293B]">
                                    <th className="w-[88px] sm:w-[136px] py-3 px-2 text-center font-bold">
                                      Đúng
                                    </th>
                                    <th className="w-[88px] sm:w-[136px] py-3 px-2 text-center font-bold">
                                      Sai
                                    </th>
                                    <th className="py-3 px-4 text-center font-bold">
                                      Mệnh đề
                                    </th>
                                  </tr>
                                </thead>
                                <tbody>
                                  {item.question.statements.map((stmt, stmtIdx) => {
                                    const currentVal = answers.part1[item.question.id]?.[stmt.id];
                                    const rowBg =
                                      stmtIdx % 2 === 0 ? 'bg-[#F3F4F6]' : 'bg-white';

                                    return (
                                      <tr
                                        key={stmt.id}
                                        className={`${rowBg} border-t border-[#E5E7EB] transition-colors`}
                                      >
                                        {/* Đúng Radio Cell */}
                                        <td
                                          onClick={() =>
                                            handlePart1Select(item.question.id, stmt.id, true)
                                          }
                                          className="py-3.5 px-2 text-center align-middle cursor-pointer select-none hover:bg-[#1EC4F4]/15"
                                        >
                                          <button
                                            type="button"
                                            role="radio"
                                            aria-checked={currentVal === true}
                                            aria-label={`Câu ${q.number} mệnh đề ${stmtIdx + 1}: Đúng`}
                                            onClick={(e) => {
                                              e.stopPropagation();
                                              handlePart1Select(item.question.id, stmt.id, true);
                                            }}
                                            className={`w-5 h-5 mx-auto rounded-full border-2 flex items-center justify-center transition-colors cursor-pointer ${
                                              currentVal === true
                                                ? 'border-[#0284C7] bg-white'
                                                : 'border-[#94A3B8] bg-white hover:border-[#0EA5E9]'
                                            }`}
                                          >
                                            {currentVal === true && (
                                              <span className="w-2.5 h-2.5 rounded-full bg-[#0284C7]" />
                                            )}
                                          </button>
                                        </td>

                                        {/* Sai Radio Cell */}
                                        <td
                                          onClick={() =>
                                            handlePart1Select(item.question.id, stmt.id, false)
                                          }
                                          className="py-3.5 px-2 text-center align-middle cursor-pointer select-none hover:bg-[#1EC4F4]/15"
                                        >
                                          <button
                                            type="button"
                                            role="radio"
                                            aria-checked={currentVal === false}
                                            aria-label={`Câu ${q.number} mệnh đề ${stmtIdx + 1}: Sai`}
                                            onClick={(e) => {
                                              e.stopPropagation();
                                              handlePart1Select(item.question.id, stmt.id, false);
                                            }}
                                            className={`w-5 h-5 mx-auto rounded-full border-2 flex items-center justify-center transition-colors cursor-pointer ${
                                              currentVal === false
                                                ? 'border-[#0284C7] bg-white'
                                                : 'border-[#94A3B8] bg-white hover:border-[#0EA5E9]'
                                            }`}
                                          >
                                            {currentVal === false && (
                                              <span className="w-2.5 h-2.5 rounded-full bg-[#0284C7]" />
                                            )}
                                          </button>
                                        </td>

                                        {/* Mệnh đề Content Cell */}
                                        <td className="py-3.5 px-4 sm:px-6 text-left align-middle text-[#1E293B]">
                                          <div className="flex items-start gap-2">
                                            <span className="font-bold text-[#0F172A] shrink-0 font-mono-tabular">
                                              {stmtIdx + 1}.
                                            </span>
                                            <div className="min-w-0 flex-1">
                                              <MathText text={stmt.text} />
                                            </div>
                                          </div>
                                        </td>
                                      </tr>
                                    );
                                  })}
                                </tbody>
                              </table>
                            </div>
                          )}

                          {/* PART 2: 4-Option Multiple Choice (Full-Width Horizontal Rows) */}
                          {item.part === 2 && (
                            <div
                              role="radiogroup"
                              aria-label={`Đáp án Câu ${q.number}`}
                              className="flex flex-col rounded-sm border border-[#B8E6F8] divide-y divide-[#E5E7EB] overflow-hidden"
                            >
                              {item.question.options.map((opt, optIdx) => {
                                const selected = answers.part2[item.question.id] === opt.id;
                                const rowBg = selected
                                  ? 'bg-[#E8F8FE] text-[#0F172A]'
                                  : optIdx % 2 === 0
                                    ? 'bg-[#F8FAFC] hover:bg-[#F0FAFF] text-[#1E293B]'
                                    : 'bg-white hover:bg-[#F0FAFF] text-[#1E293B]';
                                return (
                                  <button
                                    key={opt.id}
                                    type="button"
                                    role="radio"
                                    aria-checked={selected}
                                    onClick={() => handlePart2Select(item.question.id, opt.id)}
                                    className={`w-full text-left px-4 sm:px-5 py-3.5 transition-colors cursor-pointer flex items-center gap-3.5 min-h-[50px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#0284C7] ${rowBg}`}
                                  >
                                    <span
                                      className={`w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 transition-colors ${
                                        selected
                                          ? 'border-[#0284C7] bg-white'
                                          : 'border-[#94A3B8] bg-white'
                                      }`}
                                    >
                                      {selected && (
                                        <span className="w-2.5 h-2.5 rounded-full bg-[#0284C7]" />
                                      )}
                                    </span>
                                    <span className="font-bold font-mono-tabular text-[#0F172A] shrink-0">
                                      {opt.id}.
                                    </span>
                                    <span className="text-sm sm:text-[15px] min-w-0 flex-1">
                                      <MathText text={opt.text} />
                                    </span>
                                  </button>
                                );
                              })}
                            </div>
                          )}

                          {/* PART 3: Matching — Official V-SAT 2-Column Table + Inline Dropdown Answer Bar */}
                          {item.part === 3 &&
                            (() => {
                              const pq = item.question;
                              const userPairs = answers.part3[pq.id] ?? {};
                              const rowCount = Math.max(
                                pq.leftItems.length,
                                pq.rightOptions.length
                              );

                              const selectedCounts: Partial<Record<MatchRightKey, number>> = {};
                              pq.leftItems.forEach((leftItem) => {
                                const picked = userPairs[leftItem.id];
                                if (picked) {
                                  selectedCounts[picked] = (selectedCounts[picked] ?? 0) + 1;
                                }
                              });
                              const duplicateLetters = (
                                Object.keys(selectedCounts) as MatchRightKey[]
                              ).filter((rk) => (selectedCounts[rk] ?? 0) > 1);

                              return (
                                <div className="space-y-3 pt-1">
                                  <div className="overflow-x-auto rounded-sm border border-[#CBD5E1]">
                                    <table className="w-full border-collapse text-sm sm:text-[15px] table-fixed min-w-[520px]">
                                      <tbody>
                                        {Array.from({ length: rowCount }).map((_, rowIdx) => {
                                          const leftItem = pq.leftItems[rowIdx];
                                          const rightOpt = pq.rightOptions[rowIdx];
                                          return (
                                            <tr
                                              key={rowIdx}
                                              className="border-t first:border-t-0 border-[#CBD5E1] bg-white"
                                            >
                                              <td className="w-1/2 px-3.5 sm:px-4 py-3 align-middle border-r border-[#CBD5E1] text-[#0F172A]">
                                                {leftItem ? (
                                                  <div className="flex items-start gap-1.5">
                                                    <span className="font-bold font-mono-tabular shrink-0">
                                                      {leftItem.id}.
                                                    </span>
                                                    <div className="min-w-0 flex-1">
                                                      <MathText text={leftItem.text} />
                                                    </div>
                                                  </div>
                                                ) : (
                                                  <span className="select-none" aria-hidden="true">
                                                    &nbsp;
                                                  </span>
                                                )}
                                              </td>
                                              <td className="w-1/2 px-3.5 sm:px-4 py-3 align-middle text-[#0F172A]">
                                                {rightOpt ? (
                                                  <div className="flex items-start gap-1.5">
                                                    <span className="font-semibold font-mono-tabular shrink-0">
                                                      {rightOpt.id}.
                                                    </span>
                                                    <div className="min-w-0 flex-1">
                                                      <MathText text={rightOpt.text} />
                                                    </div>
                                                  </div>
                                                ) : (
                                                  <span className="select-none" aria-hidden="true">
                                                    &nbsp;
                                                  </span>
                                                )}
                                              </td>
                                            </tr>
                                          );
                                        })}
                                      </tbody>
                                    </table>
                                  </div>

                                  {/* Inline Answer Dropdown Bar (Trả lời: Ý 1 [Chọn] Ý 2 [Chọn] Ý 3 [Chọn] Ý 4 [Chọn]) */}
                                  <div className="pt-2.5 border-t border-[#E2E8F0] space-y-2">
                                    <div className="flex flex-wrap items-center gap-x-4 gap-y-2.5">
                                      <span className="text-sm font-bold text-[#0F172A] whitespace-nowrap">
                                        Trả lời:
                                      </span>

                                      {pq.leftItems.map((leftItem) => {
                                        const selectedVal = userPairs[leftItem.id] ?? '';
                                        const isDuplicate =
                                          Boolean(selectedVal) &&
                                          (selectedCounts[selectedVal as MatchRightKey] ?? 0) > 1;
                                        const selectId = `match-${pq.id}-${leftItem.id}`;

                                        return (
                                          <div
                                            key={leftItem.id}
                                            className="inline-flex items-center gap-1.5"
                                          >
                                            <label
                                              htmlFor={selectId}
                                              className="text-sm font-medium text-[#1E293B] whitespace-nowrap"
                                            >
                                              Ý {leftItem.id}:
                                            </label>
                                            <select
                                              id={selectId}
                                              value={selectedVal}
                                              onChange={(e) =>
                                                handlePart3Select(
                                                  pq.id,
                                                  leftItem.id,
                                                  e.target.value as MatchRightKey | ''
                                                )
                                              }
                                              aria-label={`Câu ${q.number} — Chọn đáp án cho Ý ${leftItem.id}`}
                                              className={`h-9 min-w-[84px] px-2.5 rounded border text-sm font-mono-tabular transition-colors cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#1EC4F4]/40 focus:border-[#0284C7] ${
                                                isDuplicate
                                                  ? 'border-amber-500 bg-amber-50 text-amber-900 font-bold'
                                                  : selectedVal
                                                    ? 'border-[#0284C7] bg-[#E8F8FE] text-[#0F172A] font-bold'
                                                    : 'border-[#94A3B8] bg-white text-slate-600 font-normal'
                                              }`}
                                            >
                                              <option value="">Chọn</option>
                                              {pq.rightOptions.map((opt) => (
                                                <option key={opt.id} value={opt.id}>
                                                  {opt.id}
                                                </option>
                                              ))}
                                            </select>
                                          </div>
                                        );
                                      })}
                                    </div>

                                    {duplicateLetters.length > 0 && (
                                      <p className="text-xs font-medium text-amber-700">
                                        Lưu ý: Đáp án {duplicateLetters.join(', ')} đang được chọn
                                        trùng cho nhiều hơn 1 ý.
                                      </p>
                                    )}
                                  </div>
                                </div>
                              );
                            })()}

                          {/* PART 4: Short Answer */}
                          {item.part === 4 && (
                            <div className="space-y-3 pt-1 max-w-lg">
                              <label
                                htmlFor={`short-ans-${item.question.id}`}
                                className="block text-sm font-semibold text-[#1E293B]"
                              >
                                Nhập đáp án của bạn
                                {item.question.unit ? ` (đơn vị: ${item.question.unit})` : ''}:
                              </label>
                              <div className="flex items-center gap-2">
                                <input
                                  id={`short-ans-${item.question.id}`}
                                  type="text"
                                  inputMode="decimal"
                                  value={answers.part4[item.question.id] ?? ''}
                                  onChange={(e) =>
                                    handlePart4Change(item.question.id, e.target.value)
                                  }
                                  placeholder="Ví dụ: 128 hoặc -2,5 hoặc 3/4"
                                  className="flex-1 h-11 px-4 rounded-md border border-[#9CDCF5] focus:border-[#0EA5E9] focus:ring-2 focus:ring-[#1EC4F4]/30 focus:outline-none font-mono-tabular text-base text-[#0F172A] bg-[#F8FAFC] focus:bg-white"
                                />
                                {answers.part4[item.question.id] && (
                                  <button
                                    type="button"
                                    onClick={() => handlePart4Change(item.question.id, '')}
                                    className="h-11 px-3 rounded-md border border-[#CBD5E1] text-xs font-medium text-slate-600 hover:bg-slate-100 cursor-pointer whitespace-nowrap"
                                  >
                                    Xóa
                                  </button>
                                )}
                              </div>

                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="text-xs text-slate-500">Ký tự nhanh:</span>
                                {['-', ',', '.', '/'].map((sym) => (
                                  <button
                                    key={sym}
                                    type="button"
                                    onClick={() =>
                                      handlePart4Change(
                                        item.question.id,
                                        (answers.part4[item.question.id] ?? '') + sym
                                      )
                                    }
                                    className="w-8 h-8 rounded border border-[#CBD5E1] bg-[#F1F5F9] hover:bg-[#E2E8F0] text-sm font-mono-tabular font-semibold text-[#0F172A] cursor-pointer"
                                  >
                                    {sym}
                                  </button>
                                ))}
                              </div>
                            </div>
                          )}
                        </div>
                      </article>
                    </React.Fragment>
                  );
                })}
              </div>
            </section>
          );
        })}
      </main>

      {/* V-SAT Bottom Fixed Bright Sky-Cyan Question Navigation Bar */}
      <footer
        aria-label="Thanh chuyển nhanh câu hỏi"
        className="fixed bottom-0 inset-x-0 z-30 bg-[#1EC4F4] border-t-2 border-[#0B98C9] shadow-[0_-2px_12px_rgba(14,165,233,0.18)]"
      >
        <div className="max-w-[1380px] mx-auto px-2.5 sm:px-4 h-[52px] flex items-center gap-2 sm:gap-3">
          {/* Prev Question Button */}
          <button
            type="button"
            onClick={() => scrollToQuestionIndex(activeIndex - 1)}
            disabled={activeIndex <= 0}
            aria-label="Câu trước"
            className="w-8 h-8 rounded bg-white/35 hover:bg-white/55 disabled:opacity-40 disabled:cursor-not-allowed text-[#0F172A] flex items-center justify-center shrink-0 transition-colors cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>

          {/* Single-Row 1..25 Question Buttons */}
          <div
            ref={navStripRef}
            className="flex-1 flex flex-nowrap items-center justify-start xl:justify-center gap-1.5 overflow-x-auto no-scrollbar py-1 px-0.5"
          >
            {flatQuestions.map((item) => {
              const { status } = getQuestionProgress(item);
              const isCurrent = item.index === activeIndex;
              const isFlagged = Boolean(flaggedIds[item.question.id]);

              let cellStyle =
                'bg-white border-white/90 text-[#0F172A] hover:bg-[#F0FAFF]';
              let statusLabel = 'Chưa làm';
              if (status === 'full') {
                cellStyle = 'bg-[#15803D] border-[#15803D] text-white hover:bg-[#166534]';
                statusLabel = 'Đã làm đủ';
              } else if (status === 'partial') {
                cellStyle = 'bg-[#F3C636] border-[#D9AA1E] text-[#0F172A] hover:bg-[#FACC15]';
                statusLabel = 'Đang làm dở';
              }

              return (
                <button
                  key={item.question.id}
                  ref={(el) => {
                    navButtonRefs.current[item.question.id] = el;
                  }}
                  type="button"
                  onClick={() => scrollToQuestionIndex(item.index)}
                  aria-current={isCurrent ? 'step' : undefined}
                  aria-label={`Câu ${item.question.number} — ${statusLabel}${isFlagged ? ' — Đã đánh dấu' : ''}`}
                  title={`Câu ${item.question.number} (${statusLabel})`}
                  className={`relative w-8 h-8 sm:w-9 sm:h-8 rounded-[5px] border text-xs sm:text-sm font-bold font-mono-tabular transition-colors cursor-pointer flex items-center justify-center shrink-0 ${cellStyle} ${
                    isCurrent
                      ? 'ring-2 ring-[#0F172A] ring-offset-1 ring-offset-[#1EC4F4]'
                      : ''
                  }`}
                >
                  {item.question.number}
                  {isFlagged && (
                    <span
                      className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-[#FDE047] border border-[#0F172A]/40"
                      aria-hidden="true"
                    />
                  )}
                </button>
              );
            })}
          </div>

          {/* Next Question Button */}
          <button
            type="button"
            onClick={() => scrollToQuestionIndex(activeIndex + 1)}
            disabled={activeIndex >= flatQuestions.length - 1}
            aria-label="Câu tiếp theo"
            className="w-8 h-8 rounded bg-white/35 hover:bg-white/55 disabled:opacity-40 disabled:cursor-not-allowed text-[#0F172A] flex items-center justify-center shrink-0 transition-colors cursor-pointer"
          >
            <ChevronRight className="w-4 h-4" />
          </button>

          {/* Right Progress Count: Đã làm: 0/25 */}
          <span className="text-xs sm:text-sm font-bold text-[#0F172A] font-mono-tabular whitespace-nowrap shrink-0 pl-1">
            Đã làm: {completedCount}/{flatQuestions.length}
          </span>
        </div>
      </footer>

      {/* Submit Confirmation Modal */}
      {showSubmitModal && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white border border-slate-200 rounded-lg max-w-md w-full p-6 space-y-5 shadow-lg">
            <div className="flex items-start gap-3">
              <AlertCircle className="w-5 h-5 text-[#D32F2F] shrink-0 mt-0.5" />
              <div className="space-y-1.5">
                <h2 className="text-lg font-bold text-slate-900">Xác nhận nộp bài thi</h2>
                <p className="text-sm text-slate-600 leading-relaxed">
                  Bạn đã làm đủ <strong>{completedCount}/{flatQuestions.length}</strong> câu
                  {partialCount > 0 ? ` (${partialCount} câu làm dở)` : ''}.
                  {unansweredCount > 0
                    ? ` Còn ${unansweredCount} câu chưa trả lời.`
                    : ' Tất cả câu hỏi đều đã được điền.'}
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setShowSubmitModal(false)}
                className="px-4 py-2 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md cursor-pointer"
              >
                Tiếp tục làm bài
              </button>
              <button
                type="button"
                onClick={handleConfirmSubmit}
                className="px-4 py-2 text-sm font-bold text-white bg-[#D32F2F] hover:bg-[#B71C1C] rounded-md cursor-pointer"
              >
                Nộp bài ngay
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Exit Confirmation Modal */}
      {showExitModal && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white border border-slate-200 rounded-lg max-w-md w-full p-6 space-y-5 shadow-lg">
            <div className="space-y-1.5">
              <h2 className="text-lg font-bold text-slate-900">Quay lại thư viện đề?</h2>
              <p className="text-sm text-slate-600 leading-relaxed">
                Bài làm hiện tại sẽ không được lưu nếu bạn thoát khỏi phòng thi ngay lúc này.
              </p>
            </div>
            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setShowExitModal(false)}
                className="px-4 py-2 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md cursor-pointer"
              >
                Ở lại làm tiếp
              </button>
              <button
                type="button"
                onClick={onExit}
                className="px-4 py-2 text-sm font-bold text-white bg-[#D32F2F] hover:bg-[#B71C1C] rounded-md cursor-pointer"
              >
                Thoát phòng thi
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
