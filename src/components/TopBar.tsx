import React from 'react';
import { KeyRound, LogIn, LogOut, ShieldCheck } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';

export type AppView =
  | 'library'
  | 'import'
  | 'editor'
  | 'history'
  | 'leaderboard'
  | 'students'
  | 'exam'
  | 'result';

interface TopBarProps {
  currentView: AppView;
  onNavigate: (view: AppView) => void;
  onQuickStart: () => void;
  onOpenAuthModal: () => void;
  onOpenChangePassword: () => void;
  onOpenDeviceSecurity: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  currentView,
  onNavigate,
  onQuickStart,
  onOpenAuthModal,
  onOpenChangePassword,
  onOpenDeviceSecurity,
}) => {
  const { user, isAdmin, isStudent, displayLabel, signOutUser } = useAuth();

  const navItems: Array<{ id: AppView; label: string }> = isStudent
    ? [
        { id: 'library', label: 'Thư viện đề' },
        { id: 'leaderboard', label: 'Bảng xếp hạng' },
        { id: 'history', label: 'Lịch sử thi' },
      ]
    : [
        { id: 'library', label: 'Thư viện đề' },
        { id: 'import', label: 'Nhập file đề' },
        { id: 'editor', label: 'Soạn đề' },
        { id: 'leaderboard', label: 'Bảng xếp hạng' },
        { id: 'history', label: 'Lịch sử thi' },
        ...(isAdmin ? [{ id: 'students' as AppView, label: 'Quản lý học sinh' }] : []),
      ];

  return (
    <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-sm border-b border-slate-200">
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
        {/* Zone 1: Single-line text nav links */}
        <nav className="hidden xl:flex items-center gap-5 text-sm font-medium">
          {navItems.map((item) => {
            const active = currentView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                className={`py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer border-b-2 ${
                  active
                    ? 'text-[#1D4ED8] border-[#1D4ED8]'
                    : 'text-slate-600 border-transparent hover:text-slate-900 hover:border-slate-300'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Zone 2: Auth status + primary CTA */}
        <div className="flex items-center gap-2 shrink-0 ml-auto">
          {user ? (
            <>
              <div className="flex items-center gap-1.5 pl-2 pr-1 py-1 rounded-lg border border-slate-200 bg-slate-50">
                {user.photoURL ? (
                  <img
                    src={user.photoURL}
                    alt={displayLabel}
                    referrerPolicy="no-referrer"
                    className="w-6 h-6 rounded-full object-cover shrink-0"
                  />
                ) : (
                  <div className="w-6 h-6 rounded-full bg-[#1D4ED8] text-white text-xs font-bold flex items-center justify-center shrink-0">
                    {displayLabel.charAt(0).toUpperCase()}
                  </div>
                )}
                <span className="hidden sm:inline text-xs font-semibold text-slate-800 max-w-[140px] truncate">
                  {displayLabel}
                </span>
                {isStudent && (
                  <button
                    type="button"
                    onClick={onOpenChangePassword}
                    className="p-1.5 text-slate-500 hover:text-[#1D4ED8] hover:bg-white rounded-md transition-colors cursor-pointer"
                    title="Đổi mật khẩu"
                    aria-label="Đổi mật khẩu"
                  >
                    <KeyRound className="w-3.5 h-3.5" />
                  </button>
                )}
                {isAdmin && (
                  <button
                    type="button"
                    onClick={onOpenDeviceSecurity}
                    className="p-1.5 text-emerald-600 hover:text-emerald-700 hover:bg-white rounded-md transition-colors cursor-pointer"
                    title="Khóa thiết bị giáo viên (chỉ thiết bị này)"
                    aria-label="Khóa thiết bị giáo viên"
                  >
                    <ShieldCheck className="w-3.5 h-3.5" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => void signOutUser()}
                  className="p-1.5 text-slate-500 hover:text-red-600 hover:bg-white rounded-md transition-colors cursor-pointer"
                  title="Đăng xuất"
                  aria-label="Đăng xuất"
                >
                  <LogOut className="w-3.5 h-3.5" />
                </button>
              </div>

              <button
                type="button"
                onClick={onQuickStart}
                className="px-4 py-2 text-sm font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] active:bg-[#1E3A8A] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8]"
              >
                Vào thi ngay
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={onOpenAuthModal}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] active:bg-[#1E3A8A] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8]"
            >
              <LogIn className="w-4 h-4" />
              <span>Đăng nhập vào thi</span>
            </button>
          )}
        </div>
      </div>

      {/* Compact navigation strip for tablet & mobile */}
      <nav className="flex xl:hidden items-center justify-start sm:justify-around overflow-x-auto border-t border-slate-100 px-2 py-1.5 bg-white text-xs font-medium gap-1">
        {navItems.map((item) => {
          const active = currentView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onNavigate(item.id)}
              className={`px-2.5 py-1.5 rounded-md whitespace-nowrap shrink-0 cursor-pointer ${
                active ? 'text-[#1D4ED8] bg-blue-50 font-semibold' : 'text-slate-600'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </nav>
    </header>
  );
};
