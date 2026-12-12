import { ExamAttempt, StudentAccount, VsatExam } from '../types/exam';
import { normalizeAllowedSubjects } from './subjects';

const CUSTOM_EXAMS_KEY = 'vsat_toan_custom_exams_v1';
const ATTEMPTS_KEY = 'vsat_toan_attempts_v1';
const CACHED_STUDENTS_KEY = 'vsat_toan_cached_students_v1';
const DELETED_STUDENTS_KEY = 'vsat_toan_deleted_students_v1';
const DELETED_EXAMS_KEY = 'vsat_toan_deleted_exams_v1';

export function loadCustomExams(): VsatExam[] {
  try {
    const raw = localStorage.getItem(CUSTOM_EXAMS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveCustomExams(exams: VsatExam[]): boolean {
  try {
    localStorage.setItem(CUSTOM_EXAMS_KEY, JSON.stringify(exams));
    return true;
  } catch {
    // Quota exceeded: drop already-synced cloud mirrors first (they live in Firestore)
    const unsyncedOnly = exams.filter((ex) => !ex.isCloud);
    const candidates = unsyncedOnly.length > 0 ? unsyncedOnly : exams;
    for (let count = candidates.length; count >= 1; count--) {
      try {
        localStorage.setItem(CUSTOM_EXAMS_KEY, JSON.stringify(candidates.slice(0, count)));
        return true;
      } catch {
        // Continue trimming oldest cached exams until write fits
      }
    }
    return false;
  }
}

export function loadAttempts(): ExamAttempt[] {
  try {
    const raw = localStorage.getItem(ATTEMPTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveAttempts(attempts: ExamAttempt[]): void {
  try {
    localStorage.setItem(ATTEMPTS_KEY, JSON.stringify(attempts));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function loadCachedStudents(): StudentAccount[] {
  try {
    const raw = localStorage.getItem(CACHED_STUDENTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.map((item) => ({
      ...item,
      allowedSubjects: normalizeAllowedSubjects(item?.allowedSubjects, true),
    }));
  } catch {
    return [];
  }
}

export function saveCachedStudents(students: StudentAccount[]): void {
  try {
    localStorage.setItem(CACHED_STUDENTS_KEY, JSON.stringify(students));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function getDeletedStudentUsernames(): string[] {
  try {
    const raw = localStorage.getItem(DELETED_STUDENTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function markStudentUsernameDeleted(username: string): void {
  try {
    const norm = username.trim().toLowerCase();
    const list = new Set(getDeletedStudentUsernames());
    list.add(norm);
    localStorage.setItem(DELETED_STUDENTS_KEY, JSON.stringify(Array.from(list)));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function unmarkStudentUsernameDeleted(username: string): void {
  try {
    const norm = username.trim().toLowerCase();
    const list = getDeletedStudentUsernames().filter((u) => u !== norm);
    localStorage.setItem(DELETED_STUDENTS_KEY, JSON.stringify(list));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function getDeletedExamIds(): string[] {
  try {
    const raw = localStorage.getItem(DELETED_EXAMS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function markExamIdDeleted(examId: string): void {
  try {
    const clean = examId.trim();
    if (!clean) return;
    const list = new Set(getDeletedExamIds());
    list.add(clean);
    localStorage.setItem(DELETED_EXAMS_KEY, JSON.stringify(Array.from(list)));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function unmarkExamIdDeleted(examId: string): void {
  try {
    const clean = examId.trim();
    const list = getDeletedExamIds().filter((id) => id !== clean);
    localStorage.setItem(DELETED_EXAMS_KEY, JSON.stringify(list));
  } catch {
    // Ignore storage quota errors gracefully
  }
}
