# V-SAT Toán — Firestore Security Specification (Phase 0 TDD)

## 1. Data Invariants

1. **Identity & Ownership**:
   - A `UserProfile` at `/users/{userId}` can only be read, created, or updated by `request.auth.uid == userId` (verified Google user or active teacher-provisioned student). Listing `/users` is strictly denied to prevent PII enumeration.
   - A `StudentAccount` at `/students/{studentId}` can only be created, updated, listed, or deleted by the verified Teacher/Admin. Individual students may only `get` their own `/students/{uid}` record (or their matching teacher-restored `/students/username_<username>` record) to verify active status and permitted subjects (`allowedSubjects`: 1..3 values strictly in `['toan', 'ly', 'hoa']`). Passwords are NEVER stored in Firestore; they are hashed and verified solely by Firebase Authentication.
   - Disabled students (`active == false`) or deleted student records immediately lose write permissions on `/users`, `/attempts`, and `/leaderboard`.
   - An `Exam` at `/exams/{examId}` can only be created/updated/deleted by verified Google accounts (students cannot alter or publish exams).
   - An `ExamAttempt` at `/attempts/{attemptId}` is private to `userId == request.auth.uid` (and inspectable by the Teacher/Admin), requires an existing `/users/{uid}` document on creation, and is strictly immutable (`allow update: if false`) once submitted.
   - A `LeaderboardEntry` at `/leaderboard/{entryId}` contains zero PII, must belong to `userId == request.auth.uid`, has `visibility == 'public'`, and is strictly immutable (`allow update: if false`).
2. **Temporal & Volumetric Integrity**:
   - Every `createdAt` must strictly equal `request.time` on create and remain unchanged on update.
   - Every `updatedAt` must strictly equal `request.time` on create and update.
   - Every document ID matches `^[a-zA-Z0-9_\-]+$` (1..128 chars); usernames match `^[a-z0-9._-]+$` (3..40 chars).
   - `allowedSubjects` on `/students/{studentId}` is strictly bounded to 1..3 items with `hasOnly(['toan', 'ly', 'hoa'])`.
3. **Privilege Isolation**:
   - `/admins/{adminId}` rejects all client writes (`allow write: if false`).
   - Admin checks strictly require `request.auth.token.email_verified == true`.
   - `/teacherDevices/{teacherUid}` stores only the SHA-256 hex digest (`deviceKeyHash`) of the authorized teacher device key, strictly owned by the verified Admin (`isOwner(teacherUid) && isAdmin()`), forbidding list queries and document deletion.

## 2. Adversarial Payloads Verified

1. Student attempting to create or list `/students` -> `PERMISSION_DENIED`.
2. Student attempting to read another student's `/students/{otherUid}` -> `PERMISSION_DENIED`.
3. Student attempting to self-update their own `allowedSubjects` on `/students/{uid}` -> `PERMISSION_DENIED`.
4. Admin or attacker submitting empty `allowedSubjects: []` or invalid subject `['toan', 'english']` -> `PERMISSION_DENIED`.
5. Locked student (`active: false`) attempting to create `/attempts/{id}` or `/leaderboard/{id}` -> `PERMISSION_DENIED`.
6. Unverified self-registered Email/Password user (not in `/students`) attempting to create `/users`, `/attempts`, or `/leaderboard` -> `PERMISSION_DENIED`.
7. Student attempting to create/edit/delete `/exams/{examId}` -> `PERMISSION_DENIED`.
8. Unverified email spoofing admin email -> `PERMISSION_DENIED`.
9. Shadow field injection (e.g., `password`, `isAdmin`, `role: "admin"`) on `/students`, `/users`, `/exams`, `/attempts`, `/leaderboard`, `/teacherDevices` -> `PERMISSION_DENIED`.
10. Immutable field tampering (`username`, `createdBy`, `createdAt`, `authorId`) -> `PERMISSION_DENIED`.
11. Attempt or Leaderboard update tampering -> `PERMISSION_DENIED`.
12. Self-assigned admin write to `/admins/{uid}` or non-admin read/write/delete on `/teacherDevices/{teacherUid}` -> `PERMISSION_DENIED`.
