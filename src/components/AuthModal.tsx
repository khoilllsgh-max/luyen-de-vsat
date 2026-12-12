import React, { useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  Eye,
  EyeOff,
  GraduationCap,
  KeyRound,
  Laptop,
  Lock,
  LogIn,
  ShieldCheck,
  Unlock,
  Upload,
  X,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';

interface AuthModalProps {
  isOpen: boolean;
  defaultTab?: 'student' | 'teacher';
  onClose: (authenticated?: boolean) => void;
}

export const AuthModal: React.FC<AuthModalProps> = ({
  isOpen,
  defaultTab = 'student',
  onClose,
}) => {
  const {
    signInStudent,
    signInWithGoogle,
    importTeacherDeviceKeyBackup,
    isSigningIn,
    authError,
    clearAuthError,
  } = useAuth();
  const [tab, setTab] = useState<'student' | 'teacher'>(defaultTab);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [recoveryNotice, setRecoveryNotice] = useState<string | null>(null);
  const keyFileInputRef = useRef<HTMLInputElement | null>(null);

  if (!isOpen) return null;

  const displayedError = errorMsg || authError;

  const handleStudentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    clearAuthError();
    try {
      await signInStudent(username, password);
      setUsername('');
      setPassword('');
      onClose(true);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Không thể đăng nhập. Vui lòng kiểm tra lại tên đăng nhập và mật khẩu.'
      );
    }
  };

  const handleGoogleClick = async () => {
    setErrorMsg(null);
    setRecoveryNotice(null);
    clearAuthError();
    const ok = await signInWithGoogle();
    if (ok) {
      onClose(true);
    }
  };

  const handleImportKeyFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setErrorMsg(null);
    setRecoveryNotice(null);
    clearAuthError();
    try {
      const text = await file.text();
      await importTeacherDeviceKeyBackup(text);
      setRecoveryNotice(
        'Đã nạp tệp khóa thiết bị thành công. Vui lòng bấm "Đăng nhập giáo viên bằng Google" để tiếp tục.'
      );
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Không thể đọc tệp khóa thiết bị.'
      );
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-[2px] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-heading"
    >
      <div className="relative bg-white border border-slate-200 rounded-2xl max-w-md w-full p-6 sm:p-7 shadow-xl space-y-5">
        <button
          type="button"
          onClick={() => onClose(false)}
          className="absolute top-4 right-4 p-2 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
          aria-label="Đóng hộp thoại đăng nhập"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="space-y-1">
          <h2 id="auth-modal-heading" className="text-xl font-bold text-slate-900">
            Đăng nhập tài khoản
          </h2>
          <p className="text-sm text-slate-500">
            Chọn vai trò để vào phòng thi hoặc quản lý lớp học.
          </p>
        </div>

        {/* Role Switcher */}
        <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-lg text-sm">
          <button
            type="button"
            onClick={() => {
              setTab('student');
              setErrorMsg(null);
              setRecoveryNotice(null);
              clearAuthError();
            }}
            className={`inline-flex items-center justify-center gap-1.5 py-2 rounded-md font-semibold transition-colors cursor-pointer ${
              tab === 'student'
                ? 'bg-white text-[#1D4ED8] shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <GraduationCap className="w-4 h-4" />
            Học sinh
          </button>
          <button
            type="button"
            onClick={() => {
              setTab('teacher');
              setErrorMsg(null);
              setRecoveryNotice(null);
              clearAuthError();
            }}
            className={`inline-flex items-center justify-center gap-1.5 py-2 rounded-md font-semibold transition-colors cursor-pointer ${
              tab === 'teacher'
                ? 'bg-white text-[#1D4ED8] shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <ShieldCheck className="w-4 h-4" />
            Giáo viên
          </button>
        </div>

        {displayedError && (
          <div className="p-3.5 rounded-lg bg-red-50 border border-red-200 flex items-start gap-2.5 text-xs sm:text-sm text-red-800">
            <AlertTriangle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
            <span>{displayedError}</span>
          </div>
        )}

        {recoveryNotice && (
          <div className="p-3.5 rounded-lg bg-emerald-50 border border-emerald-200 flex items-start gap-2.5 text-xs sm:text-sm text-emerald-800">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
            <span>{recoveryNotice}</span>
          </div>
        )}

        {tab === 'student' ? (
          <form onSubmit={(e) => void handleStudentSubmit(e)} className="space-y-4">
            <div className="space-y-1.5">
              <label
                htmlFor="student-login-username"
                className="block text-xs font-semibold text-slate-700"
              >
                Tên đăng nhập (do giáo viên cấp)
              </label>
              <input
                id="student-login-username"
                type="text"
                autoComplete="username"
                required
                maxLength={40}
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Ví dụ: an12a1"
                className="w-full h-11 px-3.5 rounded-lg border border-slate-300 font-mono-tabular text-sm focus:border-[#1D4ED8] focus:outline-none"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="student-login-password"
                className="block text-xs font-semibold text-slate-700"
              >
                Mật khẩu
              </label>
              <div className="relative">
                <input
                  id="student-login-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Nhập mật khẩu..."
                  className="w-full h-11 pl-3.5 pr-10 rounded-lg border border-slate-300 text-sm focus:border-[#1D4ED8] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 text-slate-400 hover:text-slate-700 cursor-pointer"
                  aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={isSigningIn}
              className="w-full h-11 inline-flex items-center justify-center gap-2 text-sm font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
            >
              <LogIn className="w-4 h-4" />
              {isSigningIn ? 'Đang đăng nhập...' : 'Đăng nhập học sinh'}
            </button>

            <p className="text-xs text-slate-500 text-center">
              Quên mật khẩu hoặc chưa có tài khoản? Hãy liên hệ trực tiếp giáo viên phụ trách.
            </p>
          </form>
        ) : (
          <div className="space-y-4 pt-1">
            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex items-start gap-2.5 text-xs text-slate-600 leading-relaxed">
              <Lock className="w-4 h-4 text-[#1D4ED8] shrink-0 mt-0.5" />
              <span>
                Không cần đăng ký trước — bấm nút bên dưới bằng tài khoản Google giáo viên, hệ
                thống sẽ <strong>tự động ghi nhận và khóa độc quyền thiết bị này</strong> ngay ở
                lần đăng nhập đầu tiên.
              </span>
            </div>

            <button
              type="button"
              disabled={isSigningIn}
              onClick={() => void handleGoogleClick()}
              className="w-full h-11 inline-flex items-center justify-center gap-2 text-sm font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
            >
              <LogIn className="w-4 h-4" />
              {isSigningIn ? 'Đang xác minh thiết bị...' : 'Đăng nhập giáo viên bằng Google'}
            </button>

            <div className="pt-2 border-t border-slate-100 text-center">
              <input
                ref={keyFileInputRef}
                type="file"
                accept=".json,application/json"
                onChange={(e) => void handleImportKeyFile(e)}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => keyFileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-[#1D4ED8] transition-colors cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5" />
                Khôi phục từ tệp khóa thiết bị (.json)
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

interface ChangePasswordModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const ChangePasswordModal: React.FC<ChangePasswordModalProps> = ({
  isOpen,
  onClose,
}) => {
  const { changeStudentPassword } = useAuth();
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (newPassword.trim().length < 6) {
      setErrorMsg('Mật khẩu mới phải có ít nhất 6 ký tự.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setErrorMsg('Mật khẩu xác nhận không khớp.');
      return;
    }

    setIsSaving(true);
    try {
      await changeStudentPassword(currentPassword, newPassword);
      setSuccess(true);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      window.setTimeout(() => {
        setSuccess(false);
        onClose();
      }, 1500);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Không thể đổi mật khẩu lúc này.'
      );
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-[2px] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="change-pw-heading"
    >
      <div className="relative bg-white border border-slate-200 rounded-2xl max-w-md w-full p-6 sm:p-7 shadow-xl space-y-5">
        <button
          type="button"
          onClick={onClose}
          className="absolute top-4 right-4 p-2 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg cursor-pointer"
          aria-label="Đóng"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-lg bg-blue-50 text-[#1D4ED8] flex items-center justify-center">
            <KeyRound className="w-4 h-4" />
          </div>
          <div>
            <h2 id="change-pw-heading" className="text-lg font-bold text-slate-900">
              Đổi mật khẩu học sinh
            </h2>
            <p className="text-xs text-slate-500">Mật khẩu mới tối thiểu 6 ký tự</p>
          </div>
        </div>

        {errorMsg && (
          <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs sm:text-sm text-red-800">
            {errorMsg}
          </div>
        )}

        {success && (
          <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 flex items-center gap-2 text-sm text-emerald-800">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            Đã cập nhật mật khẩu thành công!
          </div>
        )}

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3.5">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Mật khẩu hiện tại
            </label>
            <input
              type="password"
              required
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              className="w-full h-10 px-3 rounded-lg border border-slate-300 text-sm focus:border-[#1D4ED8] focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Mật khẩu mới
            </label>
            <input
              type="password"
              required
              minLength={6}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="w-full h-10 px-3 rounded-lg border border-slate-300 text-sm focus:border-[#1D4ED8] focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Nhập lại mật khẩu mới
            </label>
            <input
              type="password"
              required
              minLength={6}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="w-full h-10 px-3 rounded-lg border border-slate-300 text-sm focus:border-[#1D4ED8] focus:outline-none"
            />
          </div>
          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="px-4 py-2 text-sm font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:opacity-60 rounded-lg cursor-pointer"
            >
              {isSaving ? 'Đang lưu...' : 'Cập nhật mật khẩu'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

interface TeacherDeviceModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const TeacherDeviceModal: React.FC<TeacherDeviceModalProps> = ({
  isOpen,
  onClose,
}) => {
  const {
    teacherDeviceLock,
    exportTeacherDeviceKeyBackup,
    forceVerifyTeacherDeviceLock,
    unlockTeacherDeviceForNewDevice,
  } = useAuth();
  const [confirmUnlock, setConfirmUnlock] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!isOpen) return null;

  const updatedLabel = teacherDeviceLock?.updatedAt
    ? new Date(teacherDeviceLock.updatedAt).toLocaleString('vi-VN', {
        hour: '2-digit',
        minute: '2-digit',
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
      })
    : 'Vừa kích hoạt';

  const handleVerifyLock = async () => {
    setErrorMsg(null);
    setFeedback(null);
    setIsProcessing(true);
    try {
      const lock = await forceVerifyTeacherDeviceLock();
      setFeedback(
        `Đã xác nhận khóa trên máy chủ cho thiết bị "${lock.deviceLabel}". Mọi thiết bị hoặc trình duyệt khác đều bị chặn đăng nhập giáo viên.`
      );
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Không thể xác nhận khóa thiết bị trên máy chủ.'
      );
    } finally {
      setIsProcessing(false);
    }
  };

  const handleExportBackup = async () => {
    setErrorMsg(null);
    setFeedback(null);
    try {
      await exportTeacherDeviceKeyBackup();
      setFeedback(
        'Đã tải tệp khóa dự phòng. Hãy lưu giữ cẩn thận phòng trường hợp xóa dữ liệu trình duyệt trên máy này.'
      );
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Không thể xuất tệp khóa thiết bị.'
      );
    }
  };

  const handleUnlock = async () => {
    setErrorMsg(null);
    setFeedback(null);
    setIsProcessing(true);
    try {
      await unlockTeacherDeviceForNewDevice();
      setConfirmUnlock(false);
      onClose();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Không thể mở khóa thiết bị lúc này.'
      );
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-[2px] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="teacher-device-heading"
    >
      <div className="relative bg-white border border-slate-200 rounded-2xl max-w-md w-full p-6 sm:p-7 shadow-xl space-y-5">
        <button
          type="button"
          onClick={() => {
            setConfirmUnlock(false);
            onClose();
          }}
          className="absolute top-4 right-4 p-2 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg cursor-pointer"
          aria-label="Đóng"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div>
            <h2 id="teacher-device-heading" className="text-lg font-bold text-slate-900">
              Khóa thiết bị giáo viên
            </h2>
            <p className="text-xs text-slate-500">
              Chỉ duy nhất thiết bị này được phép đăng nhập
            </p>
          </div>
        </div>

        <div className="p-4 rounded-xl bg-emerald-50/70 border border-emerald-200 space-y-2 text-sm">
          <div className="flex items-center gap-2 font-semibold text-emerald-900">
            <Laptop className="w-4 h-4 text-emerald-700 shrink-0" />
            <span>{teacherDeviceLock?.deviceLabel || 'Thiết bị hiện tại'}</span>
          </div>
          <p className="text-xs text-emerald-800 leading-relaxed">
            Trạng thái: <strong>Đang khóa độc quyền</strong> · Cập nhật: {updatedLabel}
          </p>
          <p className="text-xs text-emerald-800/90 leading-relaxed">
            Mọi thiết bị hoặc trình duyệt khác cố đăng nhập bằng tài khoản giáo viên sẽ tự động bị
            chặn và đăng xuất ngay lập tức.
          </p>
        </div>

        {errorMsg && (
          <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs sm:text-sm text-red-800">
            {errorMsg}
          </div>
        )}

        {feedback && (
          <div className="p-3 rounded-lg bg-blue-50 border border-blue-200 text-xs sm:text-sm text-blue-900">
            {feedback}
          </div>
        )}

        <div className="space-y-2.5 pt-1">
          <button
            type="button"
            disabled={isProcessing}
            onClick={() => void handleVerifyLock()}
            className="w-full h-10 inline-flex items-center justify-center gap-2 text-sm font-semibold text-white bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
          >
            <Lock className="w-4 h-4" />
            {isProcessing ? 'Đang kiểm tra...' : 'Xác nhận khóa thiết bị trên máy chủ'}
          </button>

          <button
            type="button"
            disabled={isProcessing}
            onClick={() => void handleExportBackup()}
            className="w-full h-10 inline-flex items-center justify-center gap-2 text-sm font-semibold text-slate-800 bg-slate-100 hover:bg-slate-200 disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
          >
            <Download className="w-4 h-4" />
            Tải tệp khóa dự phòng (.json)
          </button>

          {confirmUnlock ? (
            <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 space-y-3">
              <p className="text-xs text-amber-900 leading-relaxed">
                Sau khi mở khóa, hệ thống sẽ đăng xuất khỏi máy này và tự động khóa vào thiết bị
                tiếp theo đăng nhập bằng tài khoản giáo viên. Bạn có chắc muốn chuyển thiết bị?
              </p>
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  disabled={isProcessing}
                  onClick={() => setConfirmUnlock(false)}
                  className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg cursor-pointer"
                >
                  Hủy
                </button>
                <button
                  type="button"
                  disabled={isProcessing}
                  onClick={() => void handleUnlock()}
                  className="px-3 py-1.5 text-xs font-semibold text-white bg-red-600 hover:bg-red-700 disabled:opacity-60 rounded-lg cursor-pointer"
                >
                  {isProcessing ? 'Đang mở khóa...' : 'Xác nhận mở khóa'}
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              disabled={isProcessing}
              onClick={() => setConfirmUnlock(true)}
              className="w-full h-10 inline-flex items-center justify-center gap-2 text-xs font-semibold text-red-600 hover:bg-red-50 border border-red-200 rounded-lg transition-colors cursor-pointer"
            >
              <Unlock className="w-3.5 h-3.5" />
              Mở khóa để chuyển sang thiết bị mới
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
