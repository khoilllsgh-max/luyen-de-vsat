import React, { useMemo, useState } from 'react';
import { Award, Clock, LogIn, Play, Trash2, Trophy, Users } from 'lucide-react';
import { LeaderboardEntry, VsatExam } from '../types/exam';
import { formatScore } from '../utils/scoring';

interface LeaderboardViewProps {
  entries: LeaderboardEntry[];
  exams: VsatExam[];
  currentUserId?: string | null;
  isAdmin?: boolean;
  isLoading: boolean;
  onSignIn: () => void;
  onStartExam: (exam: VsatExam) => void;
  onDeleteEntry?: (entry: LeaderboardEntry) => Promise<void> | void;
}

function formatElapsed(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export const LeaderboardView: React.FC<LeaderboardViewProps> = ({
  entries,
  exams,
  currentUserId,
  isAdmin = false,
  isLoading,
  onSignIn,
  onStartExam,
  onDeleteEntry,
}) => {
  const [selectedExamId, setSelectedExamId] = useState<string>('all');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const canManageEntries = Boolean(isAdmin && onDeleteEntry);

  const handleConfirmDelete = async (entry: LeaderboardEntry) => {
    if (!onDeleteEntry || deletingId) return;
    setDeletingId(entry.id);
    try {
      await onDeleteEntry(entry);
      setConfirmDeleteId((prev) => (prev === entry.id ? null : prev));
    } finally {
      setDeletingId((prev) => (prev === entry.id ? null : prev));
    }
  };

  const examOptions = useMemo(() => {
    const map = new Map<string, { id: string; title: string; code: string }>();
    for (const exam of exams) {
      if (!exam.isCloud || exam.visibility === 'public') {
        map.set(exam.id, { id: exam.id, title: exam.title, code: exam.code });
      }
    }
    for (const entry of entries) {
      if (!map.has(entry.examId)) {
        map.set(entry.examId, {
          id: entry.examId,
          title: entry.examTitle,
          code: entry.examCode,
        });
      }
    }
    return Array.from(map.values());
  }, [exams, entries]);

  const filteredEntries = useMemo(() => {
    const base =
      selectedExamId === 'all'
        ? entries
        : entries.filter((e) => e.examId === selectedExamId);
    return [...base].sort((a, b) => {
      if (b.totalScore !== a.totalScore) return b.totalScore - a.totalScore;
      return a.elapsedSeconds - b.elapsedSeconds;
    });
  }, [entries, selectedExamId]);

  const topThree = filteredEntries.slice(0, 3);
  const selectedExamObj = exams.find((e) => e.id === selectedExamId);

  return (
    <main className="max-w-[1280px] mx-auto px-4 sm:px-6 py-10 space-y-8">
      {/* Header & Filter */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">
            Bảng xếp hạng
          </h1>
          <p className="text-sm text-slate-600">
            Cập nhật trực tiếp thành tích của thí sinh tham gia trên toàn hệ thống theo tổng điểm và
            thời gian hoàn thành.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <select
            aria-label="Lọc bảng xếp hạng theo đề thi"
            value={selectedExamId}
            onChange={(e) => setSelectedExamId(e.target.value)}
            className="h-10 px-3.5 rounded-lg border border-slate-300 bg-white text-sm text-slate-800 focus:border-[#1D4ED8] focus:outline-none max-w-xs"
          >
            <option value="all">Tất cả đề thi ({entries.length} lượt nộp)</option>
            {examOptions.map((ex) => (
              <option key={ex.id} value={ex.id}>
                [{ex.code}] {ex.title}
              </option>
            ))}
          </select>

          {selectedExamObj && (
            <button
              type="button"
              onClick={() => onStartExam(selectedExamObj)}
              className="inline-flex items-center gap-1.5 h-10 px-4 text-sm font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              <Play className="w-4 h-4" />
              {currentUserId ? 'Thi đề này' : 'Đăng nhập để thi'}
            </button>
          )}
        </div>
      </div>

      {/* Sign-in reminder for guests */}
      {!currentUserId && (
        <div className="bg-blue-50/70 border border-blue-200 rounded-xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <Users className="w-5 h-5 text-[#1D4ED8] shrink-0 mt-0.5" />
            <div className="text-sm text-slate-800">
              <strong className="font-semibold text-slate-900">
                Đăng nhập tài khoản để vào phòng thi và ghi danh bảng xếp hạng
              </strong>
              <p className="text-slate-600 mt-0.5">
                Chỉ thí sinh có tài khoản (học sinh do giáo viên cấp hoặc tài khoản giáo viên) mới
                được tham gia làm bài và lưu kết quả trực tuyến.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onSignIn}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <LogIn className="w-4 h-4" />
            Đăng nhập Google
          </button>
        </div>
      )}

      {/* Top 3 Podium Cards */}
      {topThree.length > 0 && (
        <section className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {topThree.map((item, idx) => {
            const rank = idx + 1;
            const isMe = Boolean(currentUserId && item.userId === currentUserId);
            const accentClass =
              rank === 1
                ? 'border-amber-300 bg-amber-50/40'
                : rank === 2
                  ? 'border-slate-300 bg-slate-50/60'
                  : 'border-orange-200 bg-orange-50/30';
            const rankColor =
              rank === 1
                ? 'text-amber-700'
                : rank === 2
                  ? 'text-slate-700'
                  : 'text-orange-700';

            return (
              <div
                key={item.id}
                className={`rounded-xl border p-5 space-y-4 ${accentClass} ${
                  isMe ? 'ring-2 ring-[#1D4ED8]/30' : ''
                }`}
              >
                <div className="flex items-center justify-between gap-3">
                  <div className={`inline-flex items-center gap-1.5 text-sm font-bold ${rankColor}`}>
                    {rank === 1 ? <Trophy className="w-4 h-4" /> : <Award className="w-4 h-4" />}
                    <span>Hạng #{rank}</span>
                  </div>
                  <span className="text-xs font-mono-tabular text-slate-500">
                    {item.examCode}
                  </span>
                </div>

                <div className="flex items-center gap-3">
                  {item.userPhoto ? (
                    <img
                      src={item.userPhoto}
                      alt={item.userName}
                      referrerPolicy="no-referrer"
                      className="w-10 h-10 rounded-full object-cover border border-slate-200 shrink-0"
                    />
                  ) : (
                    <div className="w-10 h-10 rounded-full bg-slate-900 text-white text-sm font-bold flex items-center justify-center shrink-0">
                      {item.userName.charAt(0).toUpperCase()}
                    </div>
                  )}
                  <div className="min-w-0">
                    <div className="font-semibold text-slate-900 truncate">
                      {item.userName}
                      {isMe && (
                        <span className="ml-1.5 text-xs font-medium text-[#1D4ED8]">(Bạn)</span>
                      )}
                    </div>
                    <div className="text-xs text-slate-500 truncate">{item.examTitle}</div>
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-200/70 flex items-baseline justify-between">
                  <div>
                    <span className="text-2xl font-bold text-[#1D4ED8] font-mono-tabular">
                      {formatScore(item.totalScore)}
                    </span>
                    <span className="text-sm text-slate-500 font-mono-tabular">
                      /{item.maxScore} đ
                    </span>
                  </div>
                  <div className="inline-flex items-center gap-1 text-xs text-slate-600 font-mono-tabular">
                    <Clock className="w-3.5 h-3.5" />
                    {formatElapsed(item.elapsedSeconds)}
                  </div>
                </div>
              </div>
            );
          })}
        </section>
      )}

      {/* Full Leaderboard Table */}
      {isLoading ? (
        <div className="bg-white border border-slate-200 rounded-xl p-12 text-center text-sm text-slate-500">
          Đang tải bảng xếp hạng trực tuyến...
        </div>
      ) : filteredEntries.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-12 text-center space-y-4">
          <Trophy className="w-10 h-10 text-slate-300 mx-auto" />
          <p className="text-base font-medium text-slate-800">
            Chưa có thí sinh nào ghi danh cho bộ đề này
          </p>
          <p className="text-sm text-slate-500 max-w-md mx-auto">
            Hãy đăng nhập bằng Google và hoàn thành bài thi đầu tiên để mở đầu bảng xếp hạng!
          </p>
        </div>
      ) : (
        <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-600">
                  <th className="py-3.5 px-5 whitespace-nowrap">Hạng</th>
                  <th className="py-3.5 px-4">Thí sinh</th>
                  <th className="py-3.5 px-4">Đề thi</th>
                  <th className="py-3.5 px-3 text-right whitespace-nowrap">P.I</th>
                  <th className="py-3.5 px-3 text-right whitespace-nowrap">P.II</th>
                  <th className="py-3.5 px-3 text-right whitespace-nowrap">P.III</th>
                  <th className="py-3.5 px-3 text-right whitespace-nowrap">P.IV</th>
                  <th className="py-3.5 px-4 text-right whitespace-nowrap">Tổng điểm</th>
                  <th className="py-3.5 px-4 text-right whitespace-nowrap">Thời lượng</th>
                  <th className="py-3.5 px-5 text-right whitespace-nowrap">Ngày nộp</th>
                  {canManageEntries && (
                    <th className="py-3.5 px-4 text-right whitespace-nowrap">Thao tác</th>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filteredEntries.map((entry, idx) => {
                  const isMe = Boolean(currentUserId && entry.userId === currentUserId);
                  const dt = new Date(entry.createdAt);
                  const dateLabel = dt.toLocaleDateString('vi-VN', {
                    day: '2-digit',
                    month: '2-digit',
                    year: 'numeric',
                  });

                  return (
                    <tr
                      key={entry.id}
                      className={`transition-colors ${
                        isMe ? 'bg-blue-50/50 hover:bg-blue-50/80' : 'hover:bg-slate-50/60'
                      }`}
                    >
                      <td className="py-3.5 px-5 font-mono-tabular font-bold text-slate-900 whitespace-nowrap">
                        #{idx + 1}
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-2.5 min-w-[160px]">
                          {entry.userPhoto ? (
                            <img
                              src={entry.userPhoto}
                              alt={entry.userName}
                              referrerPolicy="no-referrer"
                              className="w-7 h-7 rounded-full object-cover border border-slate-200 shrink-0"
                            />
                          ) : (
                            <div className="w-7 h-7 rounded-full bg-slate-800 text-white text-xs font-bold flex items-center justify-center shrink-0">
                              {entry.userName.charAt(0).toUpperCase()}
                            </div>
                          )}
                          <span className="font-medium text-slate-900 truncate max-w-[200px]">
                            {entry.userName}
                            {isMe && (
                              <span className="ml-1 text-xs font-semibold text-[#1D4ED8]">
                                (Bạn)
                              </span>
                            )}
                          </span>
                        </div>
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="text-slate-800 font-medium truncate max-w-[240px]">
                          {entry.examTitle}
                        </div>
                        <div className="text-xs text-slate-500 font-mono-tabular">
                          {entry.examCode}
                        </div>
                      </td>
                      <td className="py-3.5 px-3 text-right font-mono-tabular text-slate-600 whitespace-nowrap">
                        {formatScore(entry.part1Earned)}
                      </td>
                      <td className="py-3.5 px-3 text-right font-mono-tabular text-slate-600 whitespace-nowrap">
                        {formatScore(entry.part2Earned)}
                      </td>
                      <td className="py-3.5 px-3 text-right font-mono-tabular text-slate-600 whitespace-nowrap">
                        {formatScore(entry.part3Earned)}
                      </td>
                      <td className="py-3.5 px-3 text-right font-mono-tabular text-slate-600 whitespace-nowrap">
                        {formatScore(entry.part4Earned)}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono-tabular whitespace-nowrap">
                        <span className="font-bold text-[#1D4ED8]">
                          {formatScore(entry.totalScore)}/{entry.maxScore}
                        </span>
                        <div className="text-xs text-slate-500">
                          ({formatScore(entry.scale10Score)}/10)
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono-tabular text-slate-600 whitespace-nowrap">
                        {formatElapsed(entry.elapsedSeconds)}
                      </td>
                      <td className="py-3.5 px-5 text-right font-mono-tabular text-xs text-slate-500 whitespace-nowrap">
                        {dateLabel}
                      </td>
                      {canManageEntries && (
                        <td className="py-3.5 px-4 text-right whitespace-nowrap">
                          {confirmDeleteId === entry.id ? (
                            <div className="inline-flex items-center justify-end gap-1.5">
                              <button
                                type="button"
                                disabled={deletingId === entry.id}
                                onClick={() => void handleConfirmDelete(entry)}
                                className="px-2.5 py-1 text-xs font-semibold text-white bg-red-600 hover:bg-red-700 disabled:opacity-60 rounded-md transition-colors cursor-pointer"
                              >
                                {deletingId === entry.id ? 'Đang xóa...' : 'Xác nhận'}
                              </button>
                              <button
                                type="button"
                                disabled={deletingId === entry.id}
                                onClick={() => setConfirmDeleteId(null)}
                                className="px-2 py-1 text-xs font-medium text-slate-600 hover:bg-slate-100 rounded-md transition-colors cursor-pointer"
                              >
                                Hủy
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              disabled={Boolean(deletingId)}
                              onClick={() => setConfirmDeleteId(entry.id)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50 disabled:opacity-50 rounded-lg transition-colors cursor-pointer"
                              title="Xóa bài thi này khỏi bảng xếp hạng"
                              aria-label={`Xóa bài thi của ${entry.userName}`}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              Xóa
                            </button>
                          )}
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </main>
  );
};
