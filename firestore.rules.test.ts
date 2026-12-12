/**
 * Phase 0 Security TDD Test Specification for V-SAT Toán Firestore Rules.
 * Verifies all "Dirty Dozen" adversarial payloads return PERMISSION_DENIED
 * when executed against the Firebase Emulator Suite (@firebase/rules-unit-testing).
 */

export interface DirtyDozenCase {
  id: number;
  name: string;
  actor: {
    uid: string | null;
    email?: string;
    email_verified?: boolean;
  };
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  path: string;
  payload?: Record<string, unknown>;
  expected: 'PERMISSION_DENIED';
}

export const DIRTY_DOZEN_PAYLOADS: DirtyDozenCase[] = [
  {
    id: 1,
    name: 'Identity Spoofing on Exam Create',
    actor: { uid: 'userA', email: 'a@example.com', email_verified: true },
    operation: 'create',
    path: 'exams/exam-spoof-1',
    payload: {
      id: 'exam-spoof-1',
      title: 'Spoofed Exam',
      code: 'VSAT-99',
      source: 'Spoof',
      durationMinutes: 90,
      visibility: 'public',
      authorId: 'userB',
      authorName: 'User B',
      part1: [],
      part2: [],
      part3: [],
      part4: [],
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 2,
    name: 'Shadow Field Injection on User Profile',
    actor: { uid: 'userA', email: 'a@example.com', email_verified: true },
    operation: 'create',
    path: 'users/userA',
    payload: {
      uid: 'userA',
      displayName: 'User A',
      role: 'admin',
      isAdmin: true,
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 3,
    name: 'Unverified Email Spoofing Admin Delete',
    actor: { uid: 'attacker', email: 'khoilllsgh@gmail.com', email_verified: false },
    operation: 'delete',
    path: 'exams/exam-owned-by-userB',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 4,
    name: 'PII Blanket Read of Another User Profile',
    actor: { uid: 'userA', email: 'a@example.com', email_verified: true },
    operation: 'get',
    path: 'users/userB',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 5,
    name: 'Unauthorized Read of Private Exam',
    actor: { uid: 'userA', email: 'a@example.com', email_verified: true },
    operation: 'get',
    path: 'exams/private-exam-userB',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 6,
    name: 'Immutable Author Tampering on Exam Update',
    actor: { uid: 'userA', email: 'a@example.com', email_verified: true },
    operation: 'update',
    path: 'exams/exam-userA',
    payload: {
      authorId: 'userB',
      title: 'Hijacked',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 7,
    name: 'Client-Forged Timestamp on Exam Create',
    actor: { uid: 'userA', email: 'a@example.com', email_verified: true },
    operation: 'create',
    path: 'exams/exam-forged-ts',
    payload: {
      id: 'exam-forged-ts',
      title: 'Forged Timestamp Exam',
      code: 'VSAT-TS',
      source: 'Test',
      durationMinutes: 90,
      visibility: 'public',
      authorId: 'userA',
      authorName: 'User A',
      part1: [],
      part2: [],
      part3: [],
      part4: [],
      createdAt: '2020-01-01T00:00:00.000Z',
      updatedAt: '2020-01-01T00:00:00.000Z',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 8,
    name: 'Terminal State Bypass on Attempt Update',
    actor: { uid: 'userA', email: 'a@example.com', email_verified: true },
    operation: 'update',
    path: 'attempts/att-1',
    payload: {
      status: 'submitted',
      elapsedSeconds: 10,
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 9,
    name: 'Terminal State Bypass on Leaderboard Score Tampering',
    actor: { uid: 'userA', email: 'a@example.com', email_verified: true },
    operation: 'update',
    path: 'leaderboard/lb-1',
    payload: {
      totalScore: 150,
      scale10Score: 10,
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 10,
    name: 'ID Poisoning & Volumetric String Exhaustion',
    actor: { uid: 'userA', email: 'a@example.com', email_verified: true },
    operation: 'create',
    path: 'exams/bad$id!!invalid',
    payload: {
      id: 'bad$id!!invalid',
      title: 'X'.repeat(500),
      code: 'VSAT-OVERSIZE',
      source: 'Test',
      durationMinutes: 90,
      visibility: 'public',
      authorId: 'userA',
      authorName: 'User A',
      part1: [],
      part2: [],
      part3: [],
      part4: [],
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 11,
    name: 'Orphaned Attempt Without User Profile',
    actor: { uid: 'ghostUser', email: 'ghost@example.com', email_verified: true },
    operation: 'create',
    path: 'attempts/att-orphan',
    payload: {
      id: 'att-orphan',
      userId: 'ghostUser',
      examId: 'vsat-toan-de-01',
      examTitle: 'Đề 01',
      examCode: 'VSAT-01',
      elapsedSeconds: 300,
      scoringMode: 'vsat_1236',
      answers: { part1: {}, part2: {}, part3: {}, part4: {} },
      result: { totalScore: 120, maxScore: 150, scale10Score: 8 },
      status: 'submitted',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 12,
    name: 'Self-Assigned Admin Privilege Escalation',
    actor: { uid: 'userA', email: 'a@example.com', email_verified: true },
    operation: 'create',
    path: 'admins/userA',
    payload: {
      uid: 'userA',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 13,
    name: 'Student Self-Modifying Allowed Subjects',
    actor: { uid: 'student1', email: 'an12a1@student.vsat.local', email_verified: false },
    operation: 'update',
    path: 'students/student1',
    payload: {
      allowedSubjects: ['toan', 'ly', 'hoa'],
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 14,
    name: 'Invalid Subject Value Poisoning on Student Account',
    actor: { uid: 'admin1', email: 'khoilllsgh@gmail.com', email_verified: true },
    operation: 'update',
    path: 'students/student1',
    payload: {
      allowedSubjects: ['toan', 'invalid_subject'],
    },
    expected: 'PERMISSION_DENIED',
  },
];
