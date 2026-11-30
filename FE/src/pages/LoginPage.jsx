import React, { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import {
  User,
  Lock,
  Eye,
  EyeOff,
  Compass,
  AlertCircle,
  ArrowRight,
  ShieldAlert,
} from 'lucide-react';

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const redirectTarget = location.state?.from;

  const [form, setForm] = useState({
    ten_dang_nhap: '',
    mat_khau: '',
  });

  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [isLocked, setIsLocked] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
    if (error) {
      setError('');
      setIsLocked(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setIsLocked(false);

    if (!form.ten_dang_nhap.trim() || !form.mat_khau) {
      setError('Vui lòng nhập tên đăng nhập và mật khẩu');
      return;
    }

    setLoading(true);
    try {
      const userData = await login(form.ten_dang_nhap.trim(), form.mat_khau);
      if (redirectTarget) {
        navigate(redirectTarget, { replace: true });
      } else if (userData.vai_tro === 'admin') {
        navigate('/admin');
      } else {
        navigate('/');
      }
    } catch (err) {
      let msg = err.message || err.response?.data?.message || 'Đăng nhập thất bại';
      if (err.message === 'Network Error' || err.code === 'ERR_NETWORK') {
        msg = 'Không thể kết nối máy chủ backend. Vui lòng kiểm tra lại dịch vụ hoặc thử lại sau.';
      }
      setError(msg);
      if (msg.includes('bị khóa') || err.data?.trang_thai === 'bi_khoa') {
        setIsLocked(true);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-content bg-surface relative overflow-hidden py-12 px-4 sm:px-6 flex items-center justify-center">
      {/* Subtle radial glow matching Stitch UI_02 */}
      <div className="pointer-events-none absolute -top-24 -left-24 w-96 h-96 rounded-full bg-brand-glow/20 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-24 -right-24 w-96 h-96 rounded-full bg-accent-soft/25 blur-3xl" />

      <div className="relative w-full max-w-md bg-white rounded-3xl shadow-xl shadow-slate-200/60 border border-slate-100 p-8 sm:p-10">
        {/* Top Logo */}
        <Link to="/" className="inline-flex items-center gap-2.5 mb-6 group">
          <div className="w-9 h-9 rounded-full bg-surface-soft text-brand flex items-center justify-center group-hover:scale-105 transition-transform">
            <Compass className="w-5 h-5" />
          </div>
          <span className="text-lg font-extrabold text-ink">
            TripMate<span className="text-amber-500">.</span>
          </span>
        </Link>

        <h1 className="text-2xl sm:text-3xl font-extrabold text-ink tracking-tight">
          Chào mừng trở lại
        </h1>
        <p className="mt-1.5 text-sm text-ink-muted leading-relaxed">
          Đăng nhập để tiếp tục quản lý hành trình du lịch của bạn
        </p>

        {error && (
          <div
            className={`mt-5 rounded-2xl border p-3.5 text-sm flex items-start gap-3 ${
              isLocked
                ? 'bg-amber-50 border-amber-300 text-amber-900'
                : 'bg-red-50 border-red-200 text-red-700'
            }`}
          >
            {isLocked ? (
              <ShieldAlert className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
            ) : (
              <AlertCircle className="w-5 h-5 text-red-500 shrink-0 mt-0.5" />
            )}
            <div>
              <p className="font-semibold">
                {isLocked ? 'Cảnh báo tài khoản bị khóa' : 'Đăng nhập không thành công'}
              </p>
              <p className="mt-0.5 text-xs leading-relaxed">{error}</p>
            </div>
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          {/* Tên đăng nhập */}
          <div>
            <label className="flex items-center gap-1.5 text-xs font-semibold text-ink mb-1.5">
              <User className="w-3.5 h-3.5 text-ink-muted" />
              <span>Tên đăng nhập</span>
            </label>
            <input
              type="text"
              name="ten_dang_nhap"
              required
              value={form.ten_dang_nhap}
              onChange={handleChange}
              placeholder="Nhập tên đăng nhập hoặc email"
              className="w-full px-4 py-3 bg-surface-soft hover:bg-slate-100/70 border border-slate-200/80 rounded-xl text-sm text-ink placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand/20 focus:border-brand transition"
            />
          </div>

          {/* Mật khẩu */}
          <div>
            <label className="flex items-center gap-1.5 text-xs font-semibold text-ink mb-1.5">
              <Lock className="w-3.5 h-3.5 text-ink-muted" />
              <span>Mật khẩu</span>
            </label>
            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                name="mat_khau"
                required
                value={form.mat_khau}
                onChange={handleChange}
                placeholder="Nhập mật khẩu của bạn"
                className="w-full pl-4 pr-11 py-3 bg-surface-soft hover:bg-slate-100/70 border border-slate-200/80 rounded-xl text-sm text-ink placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand/20 focus:border-brand transition"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-ink transition cursor-pointer"
                aria-label="Hiện/ẩn mật khẩu"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {/* Nút Đăng nhập pill */}
          <button
            type="submit"
            disabled={loading}
            className="w-full mt-2 py-3.5 px-5 bg-brand hover:bg-brand-hover text-white text-sm font-semibold rounded-full shadow-md shadow-brand/20 flex items-center justify-center gap-2 transition disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
          >
            {loading ? (
              <>
                <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                <span>Đang xác thực...</span>
              </>
            ) : (
              <>
                <span>Đăng nhập</span>
                <ArrowRight className="w-4 h-4" />
              </>
            )}
          </button>
        </form>

        <div className="mt-7 pt-5 border-t border-slate-100 text-center">
          <p className="text-xs sm:text-sm text-ink-muted">
            Chưa có tài khoản?{' '}
            <Link to="/register" className="font-bold text-brand hover:text-brand-hover transition">
              Đăng ký
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
