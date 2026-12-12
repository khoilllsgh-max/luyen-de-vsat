import React from 'react';
import { Cloud, Eye, HardDrive, LogIn, Trash2 } from 'lucide-react';
import { ExamAttempt } from '../types/exam';
import { formatScore } from '../utils/scoring';

interface HistoryViewProps {
  attempts: ExamAttempt[];
  isSignedIn: boolean;
  onSignIn: () => void;
  onInspectAttempt: (attempt: ExamAttempt) => void;
  onDeleteAttempt: (attempt: ExamAttempt) => void;
  onGoLibrary: () => void;
}

function formatElapsed(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export const HistoryView: React.FC<HistoryViewProps> = ({
  attempts,
  isSignedIn,
  onSignIn,
  onInspectAttempt,
  onDeleteAttempt,
  onGoLibrary,
}) => {
  return (
    <main className="max-w-[1280px] mx-auto px-4 sm:px-6 py-10 space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Lịch sử làm bài</h1>
          <p className="text-sm text-slate-600 mt-1 inline-flex items-center gap-1.5">
            {isSignedIn ? (
              <>
                <Cloud className="w-4 h-4 text-[#1D4ED8]" />
                <span>
                  Kết quả bài thi đang được đồng bộ trực tuyến theo tài khoản Google của bạn trên mọi
                  thiết bị.
                </span>
              </>
            ) : (
              <>
                <HardDrive className="w-4 h-4 text-slate-500" />
                <span>
                  Chế độ khách: kết quả hiện chỉ lưu trên trình duyệt này. Đăng nhập Google để đồng
                  bộ đám mây.
                </span>
              </>
            )}
          </p>
        </div>

        {!isSignedIn && (
          <button
            type="button"
            onClick={onSignIn}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-lg transition-colors whitespace-nowrap cursor-pointer"
          >
            <LogIn className="w-4 h-4" />
            Đăng nhập để đồng bộ
          </button>
        )}
      </div>

      {attempts.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-12 text-center space-y-4">
          <p className="text-base font-medium text-slate-800">Chưa có bài thi nào được nộp</p>
          <p className="text-sm text-slate-500 max-w-md mx-auto">
            Hãy chọn một đề thi V-SAT Toán để làm bài và xem phân tích chi tiết theo từng phần.
          </p>
          <button
            type="button"
            onClick={onGoLibrary}
            className="px-4 py-2 text-sm font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-lg transition-colors cursor-pointer"
          >
            Chọn đề thi ngay
          </button>
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-600">
                  <th className="py-3.5 px-6">Đề thi</th>
                  <th className="py-3.5 px-4 whitespace-nowrap">Thời gian nộp</th>
                  <th className="py-3.5 px-4 whitespace-nowrap text-right">Phần I</th>
                  <th className="py-3.5 px-4 whitespace-nowrap text-right">Phần II</th>
                  <th className="py-3.5 px-4 whitespace-nowrap text-right">Phần III</th>
                  <th className="py-3.5 px-4 whitespace-nowrap text-right">Phần IV</th>
                  <th className="py-3.5 px-4 whitespace-nowrap text-right">Tổng điểm</th>
                  <th className="py-3.5 px-4 whitespace-nowrap text-right">Thời lượng</th>
                  <th className="py-3.5 px-6 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {attempts.map((att) => {
                  const dt = new Date(att.submittedAt);
                  const dateLabel = dt.toLocaleString('vi-VN', {
                    day: '2-digit',
                    month: '2-digit',
                    year: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit',
                  });
                  return (
                    <tr key={att.id} className="hover:bg-slate-50/60 transition-colors">
                      <td className="py-4 px-6">
                        <div className="font-semibold text-slate-900">{att.examTitle}</div>
                        <div className="text-xs text-slate-500 mt-0.5">
                          {att.examCode} ·{' '}
                          {att.scoringMode === 'vsat_1236'
                            ? 'Thang P.I: 1-2-3-6đ'
                            : 'Thang P.I: 0,6-1,5-3-6đ'}
                        </div>
                      </td>
                      <td className="py-4 px-4 text-slate-600 font-mono-tabular whitespace-nowrap text-xs">
                        {dateLabel}
                      </td>
                      <td className="py-4 px-4 text-right font-mono-tabular text-slate-700 whitespace-nowrap">
                        {formatScore(att.result.partScores.part1.earned)}/
                        {att.result.partScores.part1.max}
                      </td>
                      <td className="py-4 px-4 text-right font-mono-tabular text-slate-700 whitespace-nowrap">
                        {formatScore(att.result.partScores.part2.earned)}/
                        {att.result.partScores.part2.max}
                      </td>
                      <td className="py-4 px-4 text-right font-mono-tabular text-slate-700 whitespace-nowrap">
                        {formatScore(att.result.partScores.part3.earned)}/
                        {att.result.partScores.part3.max}
                      </td>
                      <td className="py-4 px-4 text-right font-mono-tabular text-slate-700 whitespace-nowrap">
                        {formatScore(att.result.partScores.part4.earned)}/
                        {att.result.partScores.part4.max}
                      </td>
                      <td className="py-4 px-4 text-right font-mono-tabular whitespace-nowrap">
                        <span className="font-bold text-[#1D4ED8]">
                          {formatScore(att.result.totalScore)}/{att.result.maxScore}
                        </span>
                        <div className="text-xs text-slate-500">
                          ({formatScore(att.result.scale10Score)}/10)
                        </div>
                      </td>
                      <td className="py-4 px-4 text-right font-mono-tabular text-slate-600 whitespace-nowrap">
                        {formatElapsed(att.elapsedSeconds)}
                      </td>
                      <td className="py-4 px-6 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => onInspectAttempt(att)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-[#1D4ED8] hover:bg-blue-50 rounded-md transition-colors cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            Xem bài
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteAttempt(att)}
                            className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-md transition-colors cursor-pointer"
                            title="Xóa bản ghi"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </main>
  );
};
