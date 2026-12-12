import {
  ExamAnswers,
  ExamGradingResult,
  MatchLeftKey,
  Part1Question,
  Part1ScoringMode,
  Part2Question,
  Part3Question,
  Part4Question,
  QuestionScoreDetail,
  TrueFalseKey,
  VsatExam,
} from '../types/exam';

export const PART1_MAX_POINTS = 6;
export const PART2_MAX_POINTS = 6;
export const PART3_MAX_POINTS = 6;
export const PART3_POINTS_PER_ITEM = 1.5;
export const PART4_MAX_POINTS = 6;

const PART1_POINTS_TABLE: Record<Part1ScoringMode, [number, number, number, number, number]> = {
  // Chuẩn V-SAT chính thức (thang 150đ): 1 ý = 1đ, 2 ý = 2đ, 3 ý = 3đ, 4 ý = 6đ
  vsat_1236: [0, 1, 2, 3, 6],
  // Tỉ lệ GDPT 2018 (10% - 25% - 50% - 100%) quy đổi sang thang 6đ/câu
  gdpt_percent: [0, 0.6, 1.5, 3, 6],
};

export function getPart1RubricTable(mode: Part1ScoringMode): [number, number, number, number, number] {
  return PART1_POINTS_TABLE[mode];
}

export function scorePart1Question(
  question: Part1Question,
  userResponse: Partial<Record<TrueFalseKey, boolean>> | undefined,
  mode: Part1ScoringMode
): QuestionScoreDetail {
  const keys: TrueFalseKey[] = ['a', 'b', 'c', 'd'];
  let correctCount = 0;
  let answeredCount = 0;

  for (const key of keys) {
    const stmt = question.statements.find((s) => s.id === key);
    const ans = userResponse?.[key];
    if (typeof ans === 'boolean') {
      answeredCount++;
      if (stmt && ans === stmt.isTrue) {
        correctCount++;
      }
    }
  }

  const earned = PART1_POINTS_TABLE[mode][correctCount] ?? 0;
  return {
    questionId: question.id,
    number: question.number,
    part: 1,
    earned,
    max: PART1_MAX_POINTS,
    correctCount,
    totalSubItems: 4,
    isFullCorrect: correctCount === 4,
    isAttempted: answeredCount > 0,
  };
}

export function scorePart2Question(
  question: Part2Question,
  userOption: string | undefined
): QuestionScoreDetail {
  const isAttempted = Boolean(userOption);
  const isFullCorrect = userOption === question.correctOption;
  return {
    questionId: question.id,
    number: question.number,
    part: 2,
    earned: isFullCorrect ? PART2_MAX_POINTS : 0,
    max: PART2_MAX_POINTS,
    isFullCorrect,
    isAttempted,
  };
}

export function scorePart3Question(
  question: Part3Question,
  userPairs: Partial<Record<MatchLeftKey, string>> | undefined
): QuestionScoreDetail {
  const leftKeys: MatchLeftKey[] = ['1', '2', '3', '4'];
  let correctCount = 0;
  let answeredCount = 0;

  for (const key of leftKeys) {
    const selected = userPairs?.[key];
    if (selected) {
      answeredCount++;
      if (selected === question.correctPairs[key]) {
        correctCount++;
      }
    }
  }

  const earned = Number((correctCount * PART3_POINTS_PER_ITEM).toFixed(2));
  return {
    questionId: question.id,
    number: question.number,
    part: 3,
    earned,
    max: PART3_MAX_POINTS,
    correctCount,
    totalSubItems: 4,
    isFullCorrect: correctCount === 4,
    isAttempted: answeredCount > 0,
  };
}

function normalizeMathString(raw: string): string {
  return raw
    .trim()
    .replace(/\s+/g, '')
    .replace(/,/g, '.')
    .replace(/−/g, '-')
    .replace(/^\+/, '')
    .toLowerCase();
}

function parseNumericValue(raw: string): number | null {
  const cleaned = normalizeMathString(raw);
  if (!cleaned) return null;

  // Support fraction format like -3/4 or 5/2
  const fractionMatch = cleaned.match(/^(-?\d+(?:\.\d+)?)\/(-?\d+(?:\.\d+)?)$/);
  if (fractionMatch) {
    const num = Number(fractionMatch[1]);
    const den = Number(fractionMatch[2]);
    if (Number.isFinite(num) && Number.isFinite(den) && den !== 0) {
      return num / den;
    }
  }

  const parsed = Number(cleaned);
  return Number.isFinite(parsed) ? parsed : null;
}

export function isShortAnswerCorrect(
  userInput: string | undefined,
  correctAnswer: string,
  acceptedAnswers?: string[]
): boolean {
  if (!userInput || !userInput.trim()) return false;

  const candidates = [correctAnswer, ...(acceptedAnswers ?? [])].filter(Boolean);
  const normUser = normalizeMathString(userInput);
  const userNum = parseNumericValue(userInput);

  for (const candidate of candidates) {
    const normCand = normalizeMathString(candidate);
    if (normUser === normCand) return true;

    const candNum = parseNumericValue(candidate);
    if (userNum !== null && candNum !== null) {
      if (Math.abs(userNum - candNum) <= 1e-4) {
        return true;
      }
    }
  }
  return false;
}

export function scorePart4Question(
  question: Part4Question,
  userInput: string | undefined
): QuestionScoreDetail {
  const isAttempted = Boolean(userInput && userInput.trim().length > 0);
  const isFullCorrect = isShortAnswerCorrect(
    userInput,
    question.correctAnswer,
    question.acceptedAnswers
  );

  return {
    questionId: question.id,
    number: question.number,
    part: 4,
    earned: isFullCorrect ? PART4_MAX_POINTS : 0,
    max: PART4_MAX_POINTS,
    isFullCorrect,
    isAttempted,
  };
}

export function gradeExam(
  exam: VsatExam,
  answers: ExamAnswers,
  scoringMode: Part1ScoringMode
): ExamGradingResult {
  const p1Details = exam.part1.map((q) =>
    scorePart1Question(q, answers.part1[q.id], scoringMode)
  );
  const p2Details = exam.part2.map((q) =>
    scorePart2Question(q, answers.part2[q.id])
  );
  const p3Details = exam.part3.map((q) =>
    scorePart3Question(q, answers.part3[q.id])
  );
  const p4Details = exam.part4.map((q) =>
    scorePart4Question(q, answers.part4[q.id])
  );

  const sumEarned = (list: QuestionScoreDetail[]) =>
    Number(list.reduce((acc, item) => acc + item.earned, 0).toFixed(2));
  const sumMax = (list: QuestionScoreDetail[]) =>
    Number(list.reduce((acc, item) => acc + item.max, 0).toFixed(2));

  const p1Earned = sumEarned(p1Details);
  const p1Max = sumMax(p1Details);
  const p2Earned = sumEarned(p2Details);
  const p2Max = sumMax(p2Details);
  const p3Earned = sumEarned(p3Details);
  const p3Max = sumMax(p3Details);
  const p4Earned = sumEarned(p4Details);
  const p4Max = sumMax(p4Details);

  const totalScore = Number((p1Earned + p2Earned + p3Earned + p4Earned).toFixed(2));
  const maxScore = Number((p1Max + p2Max + p3Max + p4Max).toFixed(2));
  const scale10Score = maxScore > 0 ? Number(((totalScore / maxScore) * 10).toFixed(2)) : 0;

  return {
    totalScore,
    maxScore,
    scale10Score,
    scoringMode,
    partScores: {
      part1: {
        earned: p1Earned,
        max: p1Max,
        fullCorrect: p1Details.filter((d) => d.isFullCorrect).length,
        total: exam.part1.length,
      },
      part2: {
        earned: p2Earned,
        max: p2Max,
        fullCorrect: p2Details.filter((d) => d.isFullCorrect).length,
        total: exam.part2.length,
      },
      part3: {
        earned: p3Earned,
        max: p3Max,
        fullCorrect: p3Details.filter((d) => d.isFullCorrect).length,
        total: exam.part3.length,
        matchedItems: p3Details.reduce((acc, d) => acc + (d.correctCount ?? 0), 0),
        totalItems: exam.part3.length * 4,
      },
      part4: {
        earned: p4Earned,
        max: p4Max,
        fullCorrect: p4Details.filter((d) => d.isFullCorrect).length,
        total: exam.part4.length,
      },
    },
    details: [...p1Details, ...p2Details, ...p3Details, ...p4Details],
  };
}

export function createEmptyAnswers(): ExamAnswers {
  return {
    part1: {},
    part2: {},
    part3: {},
    part4: {},
  };
}

export function formatScore(value: number): string {
  if (Number.isInteger(value)) return String(value);
  return value.toFixed(2).replace(/\.?0+$/, '').replace('.', ',');
}
