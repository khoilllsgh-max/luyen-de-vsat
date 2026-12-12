export type TrueFalseKey = 'a' | 'b' | 'c' | 'd';
export type ChoiceKey = 'A' | 'B' | 'C' | 'D';
export type MatchLeftKey = '1' | '2' | '3' | '4';
export type MatchRightKey = 'A' | 'B' | 'C' | 'D' | 'E' | 'F';

export type Part1ScoringMode = 'vsat_1236' | 'gdpt_percent';
export type ExamVisibility = 'public' | 'private';
export type ExamSubject = 'toan' | 'ly' | 'hoa';

export interface TrueFalseStatement {
  id: TrueFalseKey;
  text: string;
  isTrue: boolean;
}

export interface Part1Question {
  id: string;
  number: number; // 1..9
  topic?: string;
  prompt: string;
  image?: string;
  imageCaption?: string;
  statements: TrueFalseStatement[]; // 4 statements: a, b, c, d
  explanation?: string;
}

export interface ChoiceOption {
  id: ChoiceKey;
  text: string;
}

export interface Part2Question {
  id: string;
  number: number; // 10..15
  topic?: string;
  groupTitle?: string;
  groupPrompt?: string;
  groupImage?: string;
  groupImageCaption?: string;
  prompt: string;
  image?: string;
  imageCaption?: string;
  options: ChoiceOption[]; // 4 options: A, B, C, D
  correctOption: ChoiceKey;
  explanation?: string;
}

export interface MatchItem {
  id: MatchLeftKey;
  text: string;
}

export interface MatchOption {
  id: MatchRightKey;
  text: string;
}

export interface Part3Question {
  id: string;
  number: number; // 16..20
  topic?: string;
  prompt: string;
  image?: string;
  imageCaption?: string;
  leftTitle?: string;
  rightTitle?: string;
  leftItems: MatchItem[]; // 4 items: 1, 2, 3, 4
  rightOptions: MatchOption[]; // 6 options: A, B, C, D, E, F (4 correct + 2 distractors)
  correctPairs: Record<MatchLeftKey, MatchRightKey>;
  explanation?: string;
}

export interface Part4Question {
  id: string;
  number: number; // 21..25
  topic?: string;
  prompt: string;
  image?: string;
  imageCaption?: string;
  correctAnswer: string;
  acceptedAnswers?: string[];
  unit?: string;
  explanation?: string;
}

export interface VsatExam {
  id: string;
  subject?: ExamSubject;
  title: string;
  code: string;
  source: string;
  durationMinutes: number;
  openAt?: string;
  closeAt?: string;
  createdAt: string;
  updatedAt?: string;
  isCustom?: boolean;
  isCloud?: boolean;
  visibility?: ExamVisibility;
  authorId?: string;
  authorName?: string;
  part1: Part1Question[]; // 9 câu × 6đ = 54đ
  part2: Part2Question[]; // 6 câu × 6đ = 36đ
  part3: Part3Question[]; // 5 câu × 6đ = 30đ
  part4: Part4Question[]; // 5 câu × 6đ = 30đ
}

export interface ExamAnswers {
  part1: Record<string, Partial<Record<TrueFalseKey, boolean>>>;
  part2: Record<string, ChoiceKey | undefined>;
  part3: Record<string, Partial<Record<MatchLeftKey, MatchRightKey>>>;
  part4: Record<string, string>;
}

export interface QuestionScoreDetail {
  questionId: string;
  number: number;
  part: 1 | 2 | 3 | 4;
  earned: number;
  max: number;
  correctCount?: number;
  totalSubItems?: number;
  isFullCorrect: boolean;
  isAttempted: boolean;
}

export interface ExamGradingResult {
  totalScore: number;
  maxScore: number;
  scale10Score: number;
  scoringMode: Part1ScoringMode;
  partScores: {
    part1: { earned: number; max: number; fullCorrect: number; total: number };
    part2: { earned: number; max: number; fullCorrect: number; total: number };
    part3: { earned: number; max: number; fullCorrect: number; total: number; matchedItems: number; totalItems: number };
    part4: { earned: number; max: number; fullCorrect: number; total: number };
  };
  details: QuestionScoreDetail[];
}

export interface ExamAttempt {
  id: string;
  userId?: string;
  isCloud?: boolean;
  examId: string;
  examTitle: string;
  examCode: string;
  submittedAt: string;
  elapsedSeconds: number;
  scoringMode: Part1ScoringMode;
  answers: ExamAnswers;
  result: ExamGradingResult;
}

export interface LeaderboardEntry {
  id: string;
  examId: string;
  examTitle: string;
  examCode: string;
  userId: string;
  userName: string;
  userPhoto?: string;
  totalScore: number;
  maxScore: number;
  scale10Score: number;
  part1Earned: number;
  part2Earned: number;
  part3Earned: number;
  part4Earned: number;
  elapsedSeconds: number;
  scoringMode: Part1ScoringMode;
  visibility: 'public';
  createdAt: string;
}

export interface StudentAccount {
  uid: string;
  username: string;
  fullName: string;
  className: string;
  note: string;
  role: 'student';
  active: boolean;
  allowedSubjects: ExamSubject[];
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

