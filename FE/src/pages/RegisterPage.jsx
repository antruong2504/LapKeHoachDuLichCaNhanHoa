import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import {
  User,
  Mail,
  Phone,
  Eye,
  EyeOff,
  Compass,
  CheckCircle2,
  AlertCircle,
  ArrowRight,
  Sparkles,
  ShieldCheck,
  Plane,
} from 'lucide-react';

export default function RegisterPage() {
  const { register } = useAuth();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    ten_dang_nhap: '',
    ho_ten: '',
    email: '',
    so_dien_thoai: '',
    mat_khau: '',
    xac_nhan_mat_khau: '',
  });

  const [agreeTerms, setAgreeTerms] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [successMsg, setSuccessMsg] = useState('');

  const passwordCriteria = {
    hasMinLen: form.mat_khau.length >= 8,
    hasUpper: /[A-Z]/.test(form.mat_khau),
    hasNumber: /\d/.test(form.mat_khau),
    hasSpecial: /[^a-zA-Z0-9]/.test(form.mat_khau),
  };
  const isPasswordValid = Object.values(passwordCriteria).every(Boolean);
  const isPhoneValid = /^0\d{9}$/.test(form.so_dien_thoai);
  const isConfirmMatch = form.mat_khau && form.mat_khau === form.xac_nhan_mat_khau;

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
    if (error) setError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!form.ten_dang_nhap.trim() || !form.ho_ten.trim() || !form.email.trim() || !form.so_dien_thoai.trim()) {
      setError('Vui lòng điền đầy đủ các trường thông tin bắt buộc.');
      return;
    }

    if (!isPhoneValid) {
      setError('Số điện thoại phải gồm 10 chữ số và bắt đầu bằng số 0.');
      return;
    }

    if (!isPasswordValid) {
      setError('Mật khẩu phải có ít nhất 8 ký tự, bao gồm chữ hoa, chữ số và ký tự đặc biệt.');
      return;
    }

    if (!isConfirmMatch) {
      setError('Mật khẩu xác nhận không khớp. Vui lòng kiểm tra lại.');
      return;
    }

    if (!agreeTerms) {
      setError('Vui lòng đồng ý với Điều khoản dịch vụ và Chính sách bảo mật.');
      return;
    }

    setLoading(true);
    try {
      await register({
        ten_dang_nhap: form.ten_dang_nhap.trim(),
        ho_ten: form.ho_ten.trim(),
        email: form.email.trim(),
        so_dien_thoai: form.so_dien_thoai.trim(),
        mat_khau: form.mat_khau,
        xac_nhan_mat_khau: form.xac_nhan_mat_khau,
      });

      setSuccessMsg('Đăng ký tài khoản thành công! Đang chuyển sang trang đăng nhập...');
      setTimeout(() => {
        navigate('/login');
      }, 1000);
    } catch (err) {
      let serverMsg = err.response?.data?.message || err.message || 'Đăng ký tài khoản thất bại';
      if (err.message === 'Network Error' || err.code === 'ERR_NETWORK') {
        serverMsg = 'Không thể kết nối máy chủ backend. Vui lòng kiểm tra lại dịch vụ hoặc thử lại sau.';
      }
      setError(serverMsg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-content bg-surface relative overflow-hidden py-10 px-4 sm:px-6 flex items-center justify-center">
      <div className="pointer-events-none absolute -top-24 left-1/4 w-96 h-96 rounded-full bg-brand-glow/20 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-24 right-1/4 w-80 h-80 rounded-full bg-accent-soft/25 blur-3xl" />
      <div className="relative w-full max-w-4xl bg-white rounded-3xl shadow-xl shadow-slate-200/60 border border-slate-100 overflow-hidden grid grid-cols-1 md:grid-cols-12">
        {/* Left Brand Panel (UI_01) */}
        <div className="md:col-span-5 bg-gradient-to-br from-brand via-brand to-brand-hover text-white p-8 flex flex-col justify-between relative overflow-hidden">
          <div className="pointer-events-none absolute -bottom-16 -right-16 w-56 h-56 rounded-full bg-white/10" />
          <div>
            <Link to="/" className="inline-flex items-center gap-2">
              <div className="w-8 h-8 rounded-full bg-white text-brand flex items-center justify-center shadow-sm">
                <Compass className="w-4 h-4" />
              </div>
              <span className="text-lg font-extrabold tracking-tight">TripMate</span>
            </Link>
          </div>

          <div className="my-8 text-center">
            <div className="w-36 h-36 mx-auto rounded-full bg-white/10 backdrop-blur-xs border border-white/15 flex items-center justify-center mb-6">
              <div className="w-16 h-16 rounded-2xl bg-white text-brand flex items-center justify-center shadow-lg">
                <Plane className="w-8 h-8" />
              </div>
            </div>
            <h2 className="text-2xl font-extrabold leading-snug">
              Lên kế hoạch du lịch cùng AI
            </h2>
            <p className="mt-3 text-xs sm:text-sm text-white/85 leading-relaxed">
              Khám phá hàng ngàn điểm đến tuyệt đẹp khắp Việt Nam với lịch trình thông minh, cá nhân hoá từng trải nghiệm.
            </p>
          </div>

          <div className="space-y-2.5">
            <div className="flex items-center gap-2 px-4 py-2 rounded-full bg-white/15 backdrop-blur-xs text-xs font-medium">
              <Sparkles className="w-3.5 h-3.5 text-amber-300 shrink-0" />
              <span>Gợi ý AI chuẩn xác</span>
            </div>
            <div className="flex items-center gap-2 px-4 py-2 rounded-full bg-white/15 backdrop-blur-xs text-xs font-medium">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
              <span>100% Miễn phí</span>
            </div>
          </div>
        </div>

        {/* Right Form Panel */}
        <div className="md:col-span-7 p-7 sm:p-10">
          <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-brand mb-1">
            <Plane className="w-3.5 h-3.5" />
            <span>CHÀO MỪNG BẠN MỚI</span>
          </div>
          <h1 className="text-2xl font-extrabold text-ink">Tạo tài khoản</h1>
          <p className="mt-1 text-xs sm:text-sm text-ink-muted">
            Bắt đầu hành trình khám phá cùng TripMate ngay hôm nay
          </p>

          {error && (
            <div className="mt-4 rounded-2xl bg-red-50 border border-red-200 p-3.5 text-xs sm:text-sm text-red-700 flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 text-red-500 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {successMsg && (
            <div className="mt-4 rounded-2xl bg-surface-soft border border-brand/25 p-3.5 text-xs sm:text-sm text-brand flex items-center gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-brand shrink-0" />
              <span className="font-medium">{successMsg}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-5 space-y-3">
            {/* Họ và tên */}
            <div className="bg-surface-soft rounded-xl px-3.5 py-2 border border-transparent focus-within:border-brand focus-within:bg-white transition">
              <label className="block text-[10px] font-semibold text-ink-muted">Họ và tên *</label>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  name="ho_ten"
                  required
                  value={form.ho_ten}
                  onChange={handleChange}
                  placeholder="Nhập họ và tên"
                  className="w-full bg-transparent text-sm font-medium text-ink placeholder:text-slate-400 focus:outline-none"
                />
                <User className="w-4 h-4 text-slate-400 shrink-0" />
              </div>
            </div>

            {/* Số điện thoại */}
            <div className="bg-surface-soft rounded-xl px-3.5 py-2 border border-transparent focus-within:border-brand focus-within:bg-white transition">
              <label className="block text-[10px] font-semibold text-ink-muted">Số điện thoại *</label>
              <div className="flex items-center gap-2">
                <input
                  type="tel"
                  name="so_dien_thoai"
                  required
                  maxLength={10}
                  value={form.so_dien_thoai}
                  onChange={handleChange}
                  placeholder="Nhập số điện thoại"
                  className="w-full bg-transparent text-sm font-medium text-ink placeholder:text-slate-400 focus:outline-none"
                />
                <Phone className="w-4 h-4 text-slate-400 shrink-0" />
              </div>
            </div>
            {form.so_dien_thoai && !isPhoneValid && (
              <p className="text-[11px] text-amber-600 px-1">SĐT phải gồm 10 chữ số và bắt đầu bằng số 0</p>
            )}

            {/* Email */}
            <div className="bg-surface-soft rounded-xl px-3.5 py-2 border border-transparent focus-within:border-brand focus-within:bg-white transition">
              <label className="block text-[10px] font-semibold text-ink-muted">Email *</label>
              <div className="flex items-center gap-2">
                <input
                  type="email"
                  name="email"
                  required
                  value={form.email}
                  onChange={handleChange}
                  placeholder="Nhập địa chỉ email"
                  className="w-full bg-transparent text-sm font-medium text-ink placeholder:text-slate-400 focus:outline-none"
                />
                <Mail className="w-4 h-4 text-slate-400 shrink-0" />
              </div>
            </div>

            {/* Tên đăng nhập */}
            <div className="bg-surface-soft rounded-xl px-3.5 py-2 border border-transparent focus-within:border-brand focus-within:bg-white transition">
              <label className="block text-[10px] font-semibold text-ink-muted">Tên đăng nhập *</label>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  name="ten_dang_nhap"
                  required
                  value={form.ten_dang_nhap}
                  onChange={handleChange}
                  placeholder="Nhập tên đăng nhập"
                  className="w-full bg-transparent text-sm font-medium text-ink placeholder:text-slate-400 focus:outline-none"
                />
                <User className="w-4 h-4 text-slate-400 shrink-0" />
              </div>
            </div>

            {/* Mật khẩu */}
            <div className="bg-surface-soft rounded-xl px-3.5 py-2 border border-transparent focus-within:border-brand focus-within:bg-white transition">
              <label className="block text-[10px] font-semibold text-ink-muted">Mật khẩu *</label>
              <div className="flex items-center gap-2">
                <input
                  type={showPassword ? 'text' : 'password'}
                  name="mat_khau"
                  required
                  value={form.mat_khau}
                  onChange={handleChange}
                  placeholder="Tối thiểu 8 ký tự (Hoa, số, ký tự đặc biệt)"
                  className="w-full bg-transparent text-sm font-medium text-ink placeholder:text-slate-400 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="text-slate-400 hover:text-ink cursor-pointer"
                  aria-label="Hiện/ẩn mật khẩu"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {form.mat_khau && (
              <div className="grid grid-cols-2 gap-1.5 px-1 text-[11px]">
                <span className={passwordCriteria.hasMinLen ? 'text-brand font-medium' : 'text-slate-400'}>
                  ✓ Tối thiểu 8 ký tự
                </span>
                <span className={passwordCriteria.hasUpper ? 'text-brand font-medium' : 'text-slate-400'}>
                  ✓ Có chữ in hoa
                </span>
                <span className={passwordCriteria.hasNumber ? 'text-brand font-medium' : 'text-slate-400'}>
                  ✓ Có chữ số (0-9)
                </span>
                <span className={passwordCriteria.hasSpecial ? 'text-brand font-medium' : 'text-slate-400'}>
                  ✓ Có ký tự đặc biệt
                </span>
              </div>
            )}

            {/* Xác nhận mật khẩu */}
            <div className="bg-surface-soft rounded-xl px-3.5 py-2 border border-transparent focus-within:border-brand focus-within:bg-white transition">
              <label className="block text-[10px] font-semibold text-ink-muted">Xác nhận mật khẩu *</label>
              <div className="flex items-center gap-2">
                <input
                  type={showConfirmPassword ? 'text' : 'password'}
                  name="xac_nhan_mat_khau"
                  required
                  value={form.xac_nhan_mat_khau}
                  onChange={handleChange}
                  placeholder="Nhập lại mật khẩu"
                  className="w-full bg-transparent text-sm font-medium text-ink placeholder:text-slate-400 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                  className="text-slate-400 hover:text-ink cursor-pointer"
                  aria-label="Hiện/ẩn mật khẩu xác nhận"
                >
                  {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {/* Checkbox Điều khoản */}
            <label className="flex items-start gap-2.5 pt-1 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={agreeTerms}
                onChange={(e) => setAgreeTerms(e.target.checked)}
                className="mt-0.5 w-4 h-4 rounded accent-brand"
              />
              <span className="text-xs text-ink-muted leading-relaxed">
                Tôi đồng ý với <span className="font-semibold text-brand">Điều khoản dịch vụ</span> và{' '}
                <span className="font-semibold text-brand">Chính sách bảo mật</span> của TripMate
              </span>
            </label>

            {/* Nút Đăng ký pill */}
            <button
              type="submit"
              disabled={loading}
              className="w-full mt-2 py-3.5 px-5 bg-brand hover:bg-brand-hover text-white text-sm font-semibold rounded-full shadow-md shadow-brand/20 flex items-center justify-center gap-2 transition disabled:opacity-50 cursor-pointer"
            >
              {loading ? (
                <>
                  <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  <span>Đang tạo tài khoản...</span>
                </>
              ) : (
                <>
                  <span>Đăng ký</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </form>

          <div className="mt-5 text-center text-xs text-ink-muted">
            Đã có tài khoản?{' '}
            <Link to="/login" className="font-bold text-brand hover:text-brand-hover transition">
              Đăng nhập ngay →
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
