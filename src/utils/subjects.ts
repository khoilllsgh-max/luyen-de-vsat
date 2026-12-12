import { ExamSubject } from '../types/exam';

export interface SubjectMeta {
  id: ExamSubject;
  label: string;
  shortLabel: string;
  fullLabel: string;
  defaultDuration: number;
  questionCount: number;
  maxScore: number;
  codePrefix: string;
  summary: string;
}

export const SUBJECT_ORDER: ExamSubject[] = ['toan', 'ly', 'hoa'];

export const SUBJECT_META: Record<ExamSubject, SubjectMeta> = {
  toan: {
    id: 'toan',
    label: 'Toán',
    shortLabel: 'Toán',
    fullLabel: 'Môn Toán',
    defaultDuration: 90,
    questionCount: 25,
    maxScore: 150,
    codePrefix: 'VSAT-T',
    summary: 'Hàm số, Nguyên hàm – Tích phân, Hình học Oxyz, Xác suất & Thống kê',
  },
  ly: {
    id: 'ly',
    label: 'Vật lý',
    shortLabel: 'Lý',
    fullLabel: 'Môn Vật lý',
    defaultDuration: 60,
    questionCount: 25,
    maxScore: 150,
    codePrefix: 'VSAT-L',
    summary: 'Vật lý nhiệt, Khí lý tưởng, Từ trường, Dòng điện xoay chiều & Hạt nhân',
  },
  hoa: {
    id: 'hoa',
    label: 'Hóa học',
    shortLabel: 'Hóa',
    fullLabel: 'Môn Hóa học',
    defaultDuration: 60,
    questionCount: 25,
    maxScore: 150,
    codePrefix: 'VSAT-H',
    summary: 'Ester – Lipid, Carbohydrate, Amine – Polymer, Pin điện & Kim loại',
  },
};

export function normalizeSubject(value: unknown): ExamSubject {
  if (value === 'ly' || value === 'hoa' || value === 'toan') {
    return value;
  }
  return 'toan';
}

export function getExamSubject(exam?: { subject?: ExamSubject } | null): ExamSubject {
  return normalizeSubject(exam?.subject);
}

/**
 * Normalizes an arbitrary value into a deduplicated, canonically ordered list of ExamSubjects.
 * When fallbackAll is true (default), missing/empty values resolve to all 3 subjects for backward compatibility.
 */
export function normalizeAllowedSubjects(
  value: unknown,
  fallbackAll = true
): ExamSubject[] {
  if (!Array.isArray(value)) {
    return fallbackAll ? [...SUBJECT_ORDER] : [];
  }
  const set = new Set<ExamSubject>();
  for (const item of value) {
    if (item === 'toan' || item === 'ly' || item === 'hoa') {
      set.add(item);
    }
  }
  const ordered = SUBJECT_ORDER.filter((s) => set.has(s));
  if (ordered.length === 0 && fallbackAll) {
    return [...SUBJECT_ORDER];
  }
  return ordered;
}

/**
 * Parses a teacher-entered subject token string (e.g. "toan+ly", "Toán/Hóa", "ly hoa", "tat ca").
 * Returns null if no valid subject tokens were recognized.
 */
export function parseSubjectsText(raw: string): ExamSubject[] | null {
  const cleaned = raw
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd');

  if (!cleaned) return null;

  if (
    cleaned === 'all' ||
    cleaned === 'tat ca' ||
    cleaned === 'tatca' ||
    cleaned === '3 mon' ||
    cleaned === 'full'
  ) {
    return [...SUBJECT_ORDER];
  }

  const tokens = cleaned
    .split(/[+/&;,\s]+/)
    .map((t) => t.trim())
    .filter(Boolean);

  const found = new Set<ExamSubject>();
  for (const token of tokens) {
    if (token === 'toan' || token === 't' || token === 'math') {
      found.add('toan');
    } else if (
      token === 'ly' ||
      token === 'li' ||
      token === 'vatly' ||
      token === 'vatli' ||
      token === 'l' ||
      token === 'physics'
    ) {
      found.add('ly');
    } else if (
      token === 'hoa' ||
      token === 'hoahoc' ||
      token === 'h' ||
      token === 'chem' ||
      token === 'chemistry'
    ) {
      found.add('hoa');
    }
  }

  if (found.size === 0) return null;
  return SUBJECT_ORDER.filter((s) => found.has(s));
}

export function formatAllowedSubjects(subjects?: ExamSubject[] | null): string {
  const list = normalizeAllowedSubjects(subjects, true);
  return list.map((s) => SUBJECT_META[s].label).join(' · ');
}

