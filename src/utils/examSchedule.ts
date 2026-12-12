import { VsatExam } from '../types/exam';

export type ExamScheduleStatus = 'always' | 'upcoming' | 'open' | 'closed';

export interface ExamScheduleState {
  status: ExamScheduleStatus;
  label: string;
  canStudentEnter: boolean;
  openLabel?: string;
  closeLabel?: string;
  reason?: string;
}

export function parseValidTimestamp(iso?: string | null): number | null {
  if (!iso || typeof iso !== 'string') return null;
  const trimmed = iso.trim();
  if (!trimmed) return null;
  const ms = Date.parse(trimmed);
  return Number.isFinite(ms) ? ms : null;
}

export function formatExamDateTime(iso?: string | null): string {
  const ms = parseValidTimestamp(iso);
  if (ms === null) return '';
  const dt = new Date(ms);
  return dt.toLocaleString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatExamDateOnly(iso?: string | null): string {
  const ms = parseValidTimestamp(iso);
  if (ms === null) return '';
  const dt = new Date(ms);
  return dt.toLocaleDateString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
}

/**
 * Converts an ISO timestamp string to local `<input type="datetime-local">` value (`YYYY-MM-DDTHH:mm`).
 */
export function toDateTimeLocalValue(iso?: string | null): string {
  const ms = parseValidTimestamp(iso);
  if (ms === null) return '';
  const dt = new Date(ms);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())}T${pad(
    dt.getHours()
  )}:${pad(dt.getMinutes())}`;
}

/**
 * Converts a local `<input type="datetime-local">` value (`YYYY-MM-DDTHH:mm`) to an ISO timestamp string.
 */
export function fromDateTimeLocalValue(localValue: string): string | undefined {
  const trimmed = localValue.trim();
  if (!trimmed) return undefined;
  const dt = new Date(trimmed);
  if (!Number.isFinite(dt.getTime())) return undefined;
  return dt.toISOString();
}

export function validateExamSchedule(openAt?: string, closeAt?: string): string | null {
  const openMs = parseValidTimestamp(openAt);
  const closeMs = parseValidTimestamp(closeAt);
  if (openAt && openMs === null) {
    return 'Ngày giờ mở đề không hợp lệ.';
  }
  if (closeAt && closeMs === null) {
    return 'Ngày giờ đóng đề không hợp lệ.';
  }
  if (openMs !== null && closeMs !== null && closeMs <= openMs) {
    return 'Thời điểm đóng đề phải sau thời điểm mở đề.';
  }
  return null;
}

export function getExamScheduleState(
  exam: Pick<VsatExam, 'openAt' | 'closeAt'>,
  nowMs = Date.now()
): ExamScheduleState {
  const openMs = parseValidTimestamp(exam.openAt);
  const closeMs = parseValidTimestamp(exam.closeAt);
  const openLabel = openMs !== null ? formatExamDateTime(exam.openAt) : undefined;
  const closeLabel = closeMs !== null ? formatExamDateTime(exam.closeAt) : undefined;

  if (openMs === null && closeMs === null) {
    return {
      status: 'always',
      label: 'Mở tự do',
      canStudentEnter: true,
    };
  }

  if (openMs !== null && nowMs < openMs) {
    return {
      status: 'upcoming',
      label: 'Chưa tới giờ mở',
      canStudentEnter: false,
      openLabel,
      closeLabel,
      reason: `Đề thi này sẽ mở vào lúc ${openLabel}. Vui lòng quay lại đúng giờ quy định.`,
    };
  }

  if (closeMs !== null && nowMs > closeMs) {
    return {
      status: 'closed',
      label: 'Đã hết hạn',
      canStudentEnter: false,
      openLabel,
      closeLabel,
      reason: `Đề thi này đã hết hạn làm bài từ lúc ${closeLabel}.`,
    };
  }

  return {
    status: 'open',
    label: 'Đang mở thi',
    canStudentEnter: true,
    openLabel,
    closeLabel,
  };
}
