import React, { useState, useEffect, useRef } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { authService } from '../services/authService';
import favoriteService from '../services/favoriteService';
import tripService from '../services/tripService';
import {
  User,
  Mail,
  Phone,
  Lock,
  Camera,
  CheckCircle2,
  AlertCircle,
  KeyRound,
  LogOut,
  Compass,
  ShieldCheck,
  Eye,
  EyeOff,
  Save,
  Heart,
  ChevronRight,
  Bell,
} from 'lucide-react';

export default function ProfilePage() {
  const { user, logout, updateUser } = useAuth();
  const navigate = useNavigate();
  const fileInputRef = useRef(null);

  const [activeTab, setActiveTab] = useState('profile'); // 'profile' | 'password'

  const [profileForm, setProfileForm] = useState({
    ho_ten: '',
    so_dien_thoai: '',
    ten_dang_nhap: '',
    email: '',
    vai_tro: '',
    anh_dai_dien: '',
    created_at: '',
  });
  const [counts, setCounts] = useState({ favorites: 0, trips: 0 });

  const [passwordForm, setPasswordForm] = useState({
    mat_khau_cu: '',
    mat_khau_moi: '',
    xac_nhan_mat_khau_moi: '',
  });

  const [showOldPass, setShowOldPass] = useState(false);
  const [showNewPass, setShowNewPass] = useState(false);
  const [showConfirmPass, setShowConfirmPass] = useState(false);

  const [loadingProfile, setLoadingProfile] = useState(false);
  const [loadingPassword, setLoadingPassword] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [avatarError, setAvatarError] = useState(false);

  const [toast, setToast] = useState({ type: '', message: '' });

  const passwordCriteria = {
    hasMinLen: passwordForm.mat_khau_moi.length >= 8,
    hasUpper: /[A-Z]/.test(passwordForm.mat_khau_moi),
    hasNumber: /\d/.test(passwordForm.mat_khau_moi),
    hasSpecial: /[^a-zA-Z0-9]/.test(passwordForm.mat_khau_moi),
  };
  const isPasswordValid = Object.values(passwordCriteria).every(Boolean);
  const isConfirmMatch =
    passwordForm.mat_khau_moi &&
    passwordForm.mat_khau_moi === passwordForm.xac_nhan_mat_khau_moi;

  useEffect(() => {
    const fetchProfile = async () => {
      try {
        const [res, favRes, tripRes] = await Promise.all([
          authService.getProfile(),
          favoriteService.getMyFavoriteIds().catch(() => null),
          tripService.getMyTrips().catch(() => null),
        ]);
        if (res.success && res.data) {
          const d = res.data;
          setProfileForm({
            ho_ten: d.ho_ten || '',
            so_dien_thoai: d.so_dien_thoai || '',
            ten_dang_nhap: d.ten_dang_nhap || '',
            email: d.email || '',
            ngay_sinh: d.ngay_sinh || '',
            gioi_tinh: d.gioi_tinh || '',
            vai_tro: d.vai_tro || 'khach_hang',
            anh_dai_dien: d.anh_dai_dien || '',
            created_at: d.created_at || '',
          });
        }
        setCounts({
          favorites: Array.isArray(favRes?.data) ? favRes.data.length : 0,
          trips: Array.isArray(tripRes?.data) ? tripRes.data.length : 0,
        });
      } catch (err) {
        if (user) {
          setProfileForm({
            ho_ten: user.ho_ten || '',
            so_dien_thoai: user.so_dien_thoai || '',
            ten_dang_nhap: user.ten_dang_nhap || '',
            email: user.email || '',
            ngay_sinh: user.ngay_sinh || '',
            gioi_tinh: user.gioi_tinh || '',
            vai_tro: user.vai_tro || 'khach_hang',
            anh_dai_dien: user.anh_dai_dien || '',
            created_at: user.created_at || '',
          });
        }
      }
    };

    fetchProfile();
  }, [user]);

  const showToast = (type, message) => {
    setToast({ type, message });
    setTimeout(() => setToast({ type: '', message: '' }), 4000);
  };

  const handleUpdateProfile = async (e) => {
    e.preventDefault();
    if (!profileForm.ho_ten.trim()) {
      showToast('error', 'Họ và tên không được để trống');
      return;
    }

    if (profileForm.so_dien_thoai && !/^0\d{9}$/.test(profileForm.so_dien_thoai.trim())) {
      showToast('error', 'Số điện thoại phải gồm 10 chữ số và bắt đầu bằng số 0');
      return;
    }

    setLoadingProfile(true);
    try {
      const res = await authService.updateProfile({
        ho_ten: profileForm.ho_ten.trim(),
        so_dien_thoai: profileForm.so_dien_thoai.trim(),
        ngay_sinh: profileForm.ngay_sinh || null,
        gioi_tinh: profileForm.gioi_tinh || null,
      });
      if (res.success) {
        showToast('success', 'Cập nhật thông tin hồ sơ thành công!');
        updateUser({
          ho_ten: profileForm.ho_ten.trim(),
          so_dien_thoai: profileForm.so_dien_thoai.trim(),
          ngay_sinh: profileForm.ngay_sinh || null,
          gioi_tinh: profileForm.gioi_tinh || null,
        });
      }
    } catch (err) {
      showToast('error', err.response?.data?.message || err.message || 'Cập nhật hồ sơ thất bại');
    } finally {
      setLoadingProfile(false);
    }
  };

  const handleAvatarSelect = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      showToast('error', 'Chỉ chấp nhận file định dạng hình ảnh (JPG, PNG, WEBP)');
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      showToast('error', 'Kích thước file ảnh tối đa là 5MB');
      return;
    }

    const formData = new FormData();
    formData.append('avatar', file);

    setUploadingAvatar(true);
    try {
      const res = await authService.uploadAvatar(formData);
      if (res.success && res.data) {
        setAvatarError(false);
        setProfileForm((prev) => ({ ...prev, anh_dai_dien: res.data.anh_dai_dien }));
        updateUser({ anh_dai_dien: res.data.anh_dai_dien });
        showToast('success', 'Đổi ảnh đại diện thành công!');
      }
    } catch (err) {
      showToast('error', err.response?.data?.message || err.message || 'Tải ảnh đại diện thất bại');
    } finally {
      setUploadingAvatar(false);
      e.target.value = '';
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    if (!passwordForm.mat_khau_cu || !passwordForm.mat_khau_moi || !passwordForm.xac_nhan_mat_khau_moi) {
      showToast('error', 'Vui lòng điền đầy đủ tất cả các trường mật khẩu');
      return;
    }

    if (!isPasswordValid) {
      showToast('error', 'Mật khẩu mới chưa đạt tiêu chuẩn bảo mật (ít nhất 8 ký tự, 1 chữ hoa, 1 số, 1 ký tự đặc biệt)');
      return;
    }

    if (!isConfirmMatch) {
      showToast('error', 'Xác nhận mật khẩu không khớp');
      return;
    }

    setLoadingPassword(true);
    try {
      const res = await authService.changePassword({
        mat_khau_cu: passwordForm.mat_khau_cu,
        mat_khau_moi: passwordForm.mat_khau_moi,
        xac_nhan_mat_khau_moi: passwordForm.xac_nhan_mat_khau_moi,
      });

      if (res.success) {
        showToast('success', 'Đổi mật khẩu thành công!');
        setPasswordForm({
          mat_khau_cu: '',
          mat_khau_moi: '',
          xac_nhan_mat_khau_moi: '',
        });
      }
    } catch (err) {
      showToast('error', err.response?.data?.message || err.message || 'Đổi mật khẩu thất bại');
    } finally {
      setLoadingPassword(false);
    }
  };

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <div className="min-h-content bg-surface relative overflow-hidden py-8 sm:py-10 px-4 sm:px-6 lg:px-8">
      {/* Subtle Ambient Glows (Stitch) */}
      <div className="pointer-events-none absolute top-10 left-1/3 w-96 h-96 rounded-full bg-brand-glow/15 blur-3xl" />
      <div className="pointer-events-none absolute top-40 right-10 w-72 h-72 rounded-full bg-accent-soft/20 blur-3xl" />

      <div className="relative max-w-6xl mx-auto">
        {/* Toast Alert Notification */}
        {toast.message && (
          <div
            className={`fixed top-20 right-6 z-50 flex items-center gap-2.5 px-5 py-3 rounded-full shadow-xl text-sm font-medium transition-all ${
              toast.type === 'success' ? 'bg-brand text-white' : 'bg-red-600 text-white'
            }`}
          >
            {toast.type === 'success' ? (
              <CheckCircle2 className="w-5 h-5 shrink-0" />
            ) : (
              <AlertCircle className="w-5 h-5 shrink-0" />
            )}
            <span>{toast.message}</span>
          </div>
        )}

        {/* Page Header */}
        <div className="mb-8 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-surface-tint text-brand text-xs font-semibold mb-2">
              Trung tâm thành viên
            </span>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-ink tracking-tight">
              Cài đặt tài khoản &amp; Hồ sơ
            </h1>
            <p className="mt-1 text-sm text-ink-muted">
              Quản lý thông tin định danh cá nhân, bảo mật và tùy chọn chuyến đi trên TripMate.
            </p>
          </div>
          <span className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white shadow-xs border border-slate-100 text-brand text-xs font-semibold self-start sm:self-auto">
            <span className="w-2 h-2 rounded-full bg-brand" />
            Tài khoản đã xác thực
          </span>
        </div>

        {/* 2-Column Grid Layout (UI_13, UI_14) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-start">
          {/* Left Column: Account Navigation Sidebar */}
          <div className="lg:col-span-4 space-y-5">
            <div className="bg-white rounded-3xl border border-slate-100 shadow-xs p-5 space-y-1.5">
              <p className="px-3 pb-2 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                TÙY CHỌN TÀI KHOẢN
              </p>

              <button
                type="button"
                onClick={() => setActiveTab('profile')}
                className={`w-full flex items-center justify-between px-4 py-3 rounded-2xl text-sm font-semibold transition cursor-pointer ${
                  activeTab === 'profile'
                    ? 'bg-surface-tint text-brand'
                    : 'text-ink-muted hover:bg-surface-soft hover:text-ink'
                }`}
              >
                <span className="flex items-center gap-3">
                  <User className="w-4 h-4" />
                  <span>Hồ sơ cá nhân</span>
                </span>
                <ChevronRight className="w-4 h-4 opacity-60" />
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('password')}
                className={`w-full flex items-center justify-between px-4 py-3 rounded-2xl text-sm font-semibold transition cursor-pointer ${
                  activeTab === 'password'
                    ? 'bg-surface-tint text-brand'
                    : 'text-ink-muted hover:bg-surface-soft hover:text-ink'
                }`}
              >
                <span className="flex items-center gap-3">
                  <KeyRound className="w-4 h-4" />
                  <span>Đổi mật khẩu</span>
                </span>
                <ChevronRight className="w-4 h-4 opacity-60" />
              </button>

              <Link
                to="/favorites"
                className="w-full flex items-center justify-between px-4 py-3 rounded-2xl text-sm font-semibold text-ink-muted hover:bg-surface-soft hover:text-ink transition"
              >
                <span className="flex items-center gap-3">
                  <Heart className="w-4 h-4" />
                  <span>Địa điểm yêu thích</span>
                </span>
                <span className="px-2 py-0.5 rounded-full bg-surface-muted text-ink text-xs font-bold">
                  {counts.favorites}
                </span>
              </Link>

              <Link
                to="/my-trips"
                className="w-full flex items-center justify-between px-4 py-3 rounded-2xl text-sm font-semibold text-ink-muted hover:bg-surface-soft hover:text-ink transition"
              >
                <span className="flex items-center gap-3">
                  <Compass className="w-4 h-4" />
                  <span>Lịch trình của tôi</span>
                </span>
                <span className="px-2 py-0.5 rounded-full bg-surface-muted text-ink text-xs font-bold">
                  {counts.trips}
                </span>
              </Link>

              <div className="pt-2 border-t border-slate-100 space-y-1">
                <Link
                  to="/notifications"
                  className="w-full flex items-center gap-3 px-4 py-3 rounded-2xl text-sm font-semibold text-ink-muted hover:bg-surface-soft hover:text-ink transition"
                >
                  <Bell className="w-4 h-4" />
                  <span>Cài đặt thông báo</span>
                </Link>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="w-full flex items-center gap-3 px-4 py-3 rounded-2xl text-sm font-semibold text-red-600 hover:bg-red-50 transition text-left cursor-pointer"
                >
                  <LogOut className="w-4 h-4 text-red-500" />
                  <span>Đăng xuất</span>
                </button>
              </div>
            </div>

            {/* Security Tip Card (Stitch UI_14) */}
            <div className="bg-gradient-to-br from-surface-soft to-brand-glow/15 rounded-3xl border border-slate-200/60 p-5 space-y-2">
              <div className="flex items-center gap-2 text-xs font-bold text-ink">
                <ShieldCheck className="w-4 h-4 text-brand" />
                <span>Mẹo bảo mật</span>
              </div>
              <p className="text-xs text-ink-muted leading-relaxed">
                Không sử dụng chung mật khẩu với email hoặc tài khoản mạng xã hội khác. TripMate không bao giờ hỏi mật khẩu qua điện thoại hay tin nhắn.
              </p>
            </div>
          </div>

          {/* Right Column: Main Content Card */}
          <div className="lg:col-span-8 bg-white rounded-3xl border border-slate-100 shadow-sm p-6 sm:p-9">
            {/* TAB 1: Thông tin cá nhân (UI_13) */}
            {activeTab === 'profile' && (
              <div className="space-y-6">
                {/* Avatar Header Row */}
                <div className="flex flex-col sm:flex-row sm:items-center gap-5 pb-6 border-b border-slate-100">
                  <div className="relative inline-block self-start">
                    <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-full overflow-hidden border-4 border-surface-soft shadow-sm bg-surface-soft flex items-center justify-center">
                      {profileForm.anh_dai_dien && !avatarError ? (
                        <img
                          src={profileForm.anh_dai_dien}
                          alt={profileForm.ho_ten}
                          onError={() => setAvatarError(true)}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <span className="text-2xl font-bold text-brand">
                          {profileForm.ho_ten?.[0]?.toUpperCase() || 'U'}
                        </span>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      disabled={uploadingAvatar}
                      className="absolute bottom-0 right-0 w-8 h-8 rounded-full bg-brand hover:bg-brand-hover text-white flex items-center justify-center shadow-md transition disabled:opacity-50 cursor-pointer"
                      title="Thay đổi ảnh đại diện (Tối đa 5MB)"
                    >
                      {uploadingAvatar ? (
                        <div className="w-3.5 h-3.5 border-2 border-white/40 border-t-white rounded-full animate-spin" />
                      ) : (
                        <Camera className="w-3.5 h-3.5" />
                      )}
                    </button>
                    <input
                      type="file"
                      ref={fileInputRef}
                      onChange={handleAvatarSelect}
                      accept="image/png,image/jpeg,image/jpg,image/webp"
                      className="hidden"
                    />
                  </div>

                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-xl font-extrabold text-ink">
                        {profileForm.ho_ten || 'Người dùng TripMate'}
                      </h2>
                      <span className="px-2.5 py-0.5 rounded-full bg-surface-tint text-brand text-[11px] font-bold">
                        {profileForm.vai_tro === 'admin' ? 'Quản trị viên' : 'Thành viên TripMate'}
                      </span>
                    </div>
                    <p className="text-xs text-ink-muted mt-1">
                      @{profileForm.ten_dang_nhap}
                      {profileForm.created_at
                        ? ` • Tham gia từ ${new Date(profileForm.created_at).toLocaleDateString('vi-VN', { month: 'long', year: 'numeric' })}`
                        : ''}
                    </p>
                  </div>
                </div>

                <form onSubmit={handleUpdateProfile} className="space-y-5">
                  {/* Row 1: Họ tên (Editable) & Tên đăng nhập (Readonly) */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-ink mb-1.5">
                        Họ và tên <span className="text-red-500">*</span>
                      </label>
                      <div className="relative">
                        <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                        <input
                          type="text"
                          required
                          value={profileForm.ho_ten}
                          onChange={(e) => setProfileForm({ ...profileForm, ho_ten: e.target.value })}
                          placeholder="Nhập họ và tên"
                          className="w-full pl-10 pr-4 py-3 bg-white border border-slate-200 focus:border-brand rounded-xl text-sm text-ink focus:outline-none transition"
                        />
                      </div>
                    </div>

                    <div>
                      <div className="flex items-center justify-between mb-1.5">
                        <label className="text-xs font-semibold text-ink">
                          Tên đăng nhập
                        </label>
                        <span className="inline-flex items-center gap-1 text-[11px] text-slate-400">
                          <Lock className="w-3 h-3" />
                          Không thể thay đổi
                        </span>
                      </div>
                      <div className="relative">
                        <span className="text-slate-400 text-sm font-semibold absolute left-3.5 top-1/2 -translate-y-1/2">@</span>
                        <input
                          type="text"
                          disabled
                          value={profileForm.ten_dang_nhap}
                          className="w-full pl-9 pr-10 py-3 bg-surface-muted border border-transparent rounded-xl text-sm text-slate-500 font-mono cursor-not-allowed"
                        />
                        <Lock className="w-3.5 h-3.5 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2" />
                      </div>
                    </div>
                  </div>

                  {/* Row 2: Email (Readonly) & Số điện thoại (Editable) */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-ink mb-1.5">
                        Email <span className="text-red-500">*</span>
                      </label>
                      <div className="relative">
                        <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                        <input
                          type="email"
                          disabled
                          value={profileForm.email}
                          className="w-full pl-10 pr-4 py-3 bg-surface-soft border border-slate-200/80 rounded-xl text-sm text-slate-500 cursor-not-allowed"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-ink mb-1.5">
                        Số điện thoại <span className="text-red-500">*</span>
                      </label>
                      <div className="relative">
                        <Phone className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                        <input
                          type="tel"
                          maxLength={10}
                          value={profileForm.so_dien_thoai}
                          onChange={(e) => setProfileForm({ ...profileForm, so_dien_thoai: e.target.value })}
                          placeholder="Nhập số điện thoại"
                          className="w-full pl-10 pr-4 py-3 bg-white border border-slate-200 focus:border-brand rounded-xl text-sm text-ink focus:outline-none transition"
                        />
                      </div>
                      {profileForm.so_dien_thoai && !/^0\d{9}$/.test(profileForm.so_dien_thoai) && (
                        <p className="mt-1 text-xs text-amber-600">SĐT phải có 10 chữ số và bắt đầu bằng số 0</p>
                      )}
                    </div>
                  </div>

                  {/* Row 3: Ngày sinh (Editable) & Giới tính (Editable) */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-ink mb-1.5">
                        Ngày sinh
                      </label>
                      <div className="relative">
                        <input
                          type="date"
                          value={profileForm.ngay_sinh}
                          onChange={(e) => setProfileForm({ ...profileForm, ngay_sinh: e.target.value })}
                          className="w-full px-4 py-3 bg-white border border-slate-200 focus:border-brand rounded-xl text-sm text-ink focus:outline-none transition"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-ink mb-1.5">
                        Giới tính
                      </label>
                      <div className="relative">
                        <select
                          value={profileForm.gioi_tinh}
                          onChange={(e) => setProfileForm({ ...profileForm, gioi_tinh: e.target.value })}
                          className="w-full px-4 py-3 bg-white border border-slate-200 focus:border-brand rounded-xl text-sm text-ink focus:outline-none transition"
                        >
                          <option value="">Chọn giới tính</option>
                          <option value="Nam">Nam</option>
                          <option value="Nữ">Nữ</option>
                          <option value="Khác">Khác</option>
                        </select>
                      </div>
                    </div>
                  </div>

                  {/* Submit & Quick Switch Buttons */}
                  <div className="pt-4 border-t border-slate-100 flex flex-wrap items-center justify-end gap-3">
                    <button
                      type="button"
                      onClick={() => setActiveTab('password')}
                      className="inline-flex items-center gap-2 px-5 py-2.5 bg-surface-tint hover:bg-surface-muted text-brand text-xs sm:text-sm font-semibold rounded-full transition cursor-pointer"
                    >
                      <KeyRound className="w-4 h-4" />
                      <span>Đổi mật khẩu</span>
                    </button>

                    <button
                      type="submit"
                      disabled={loadingProfile}
                      className="inline-flex items-center gap-2 px-6 py-2.5 bg-brand hover:bg-brand-hover text-white text-xs sm:text-sm font-bold rounded-full shadow-sm transition disabled:opacity-50 cursor-pointer"
                    >
                      {loadingProfile ? (
                        <>
                          <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                          <span>Đang lưu...</span>
                        </>
                      ) : (
                        <>
                          <Save className="w-4 h-4" />
                          <span>Lưu thay đổi</span>
                        </>
                      )}
                    </button>
                  </div>
                </form>
              </div>
            )}

            {/* TAB 2: Đổi mật khẩu (UI_14) */}
            {activeTab === 'password' && (
              <div>
                <div className="mb-6">
                  <h2 className="text-xl font-extrabold text-ink border-l-4 border-brand pl-3">
                    Đổi mật khẩu
                  </h2>
                  <p className="mt-1.5 text-xs sm:text-sm text-ink-muted">
                    Để bảo vệ tài khoản, hãy sử dụng mật khẩu mạnh với ít nhất 8 ký tự bao gồm chữ hoa, số và ký tự đặc biệt.
                  </p>
                </div>

                <form onSubmit={handleChangePassword} className="space-y-5">
                  <div>
                    <label className="block text-xs font-semibold text-ink mb-1.5">
                      Mật khẩu hiện tại <span className="text-red-500">*</span>
                    </label>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        type={showOldPass ? 'text' : 'password'}
                        required
                        value={passwordForm.mat_khau_cu}
                        onChange={(e) => setPasswordForm({ ...passwordForm, mat_khau_cu: e.target.value })}
                        placeholder="Nhập mật khẩu hiện tại"
                        className="w-full pl-10 pr-11 py-3 bg-surface-soft hover:bg-white border border-transparent focus:border-brand rounded-xl text-sm text-ink focus:bg-white focus:outline-none transition"
                      />
                      <button
                        type="button"
                        onClick={() => setShowOldPass(!showOldPass)}
                        className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-ink transition cursor-pointer"
                      >
                        {showOldPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-ink mb-1.5">
                      Mật khẩu mới <span className="text-red-500">*</span>
                    </label>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        type={showNewPass ? 'text' : 'password'}
                        required
                        value={passwordForm.mat_khau_moi}
                        onChange={(e) => setPasswordForm({ ...passwordForm, mat_khau_moi: e.target.value })}
                        placeholder="Nhập mật khẩu mới"
                        className="w-full pl-10 pr-11 py-3 bg-surface-soft hover:bg-white border border-transparent focus:border-brand rounded-xl text-sm text-ink focus:bg-white focus:outline-none transition"
                      />
                      <button
                        type="button"
                        onClick={() => setShowNewPass(!showNewPass)}
                        className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-ink transition cursor-pointer"
                      >
                        {showNewPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  {/* Tiêu chí mật khẩu */}
                  <div className="bg-surface-soft rounded-2xl p-4 space-y-2 text-xs">
                    <div className="flex items-center gap-1.5 text-ink font-semibold mb-1">
                      <ShieldCheck className="w-4 h-4 text-brand" />
                      <span>Độ bảo mật mật khẩu:</span>
                    </div>
                    <div className="grid grid-cols-2 gap-2 text-ink-muted">
                      <div className={`flex items-center gap-1.5 ${passwordCriteria.hasMinLen ? 'text-brand font-semibold' : ''}`}>
                        <CheckCircle2 className={`w-3.5 h-3.5 ${passwordCriteria.hasMinLen ? 'text-brand' : 'text-slate-300'}`} />
                        <span>Tối thiểu 8 ký tự</span>
                      </div>
                      <div className={`flex items-center gap-1.5 ${passwordCriteria.hasUpper ? 'text-brand font-semibold' : ''}`}>
                        <CheckCircle2 className={`w-3.5 h-3.5 ${passwordCriteria.hasUpper ? 'text-brand' : 'text-slate-300'}`} />
                        <span>Có chữ in hoa</span>
                      </div>
                      <div className={`flex items-center gap-1.5 ${passwordCriteria.hasNumber ? 'text-brand font-semibold' : ''}`}>
                        <CheckCircle2 className={`w-3.5 h-3.5 ${passwordCriteria.hasNumber ? 'text-brand' : 'text-slate-300'}`} />
                        <span>Có chữ số (0-9)</span>
                      </div>
                      <div className={`flex items-center gap-1.5 ${passwordCriteria.hasSpecial ? 'text-brand font-semibold' : ''}`}>
                        <CheckCircle2 className={`w-3.5 h-3.5 ${passwordCriteria.hasSpecial ? 'text-brand' : 'text-slate-300'}`} />
                        <span>Có ký tự đặc biệt</span>
                      </div>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-ink mb-1.5">
                      Xác nhận mật khẩu mới <span className="text-red-500">*</span>
                    </label>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        type={showConfirmPass ? 'text' : 'password'}
                        required
                        value={passwordForm.xac_nhan_mat_khau_moi}
                        onChange={(e) => setPasswordForm({ ...passwordForm, xac_nhan_mat_khau_moi: e.target.value })}
                        placeholder="Nhập lại mật khẩu mới"
                        className={`w-full pl-10 pr-11 py-3 bg-surface-soft hover:bg-white border rounded-xl text-sm text-ink focus:bg-white focus:outline-none transition ${
                          passwordForm.xac_nhan_mat_khau_moi && !isConfirmMatch
                            ? 'border-red-300 focus:border-red-500'
                            : 'border-transparent focus:border-brand'
                        }`}
                      />
                      <button
                        type="button"
                        onClick={() => setShowConfirmPass(!showConfirmPass)}
                        className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-ink transition cursor-pointer"
                      >
                        {showConfirmPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                    {passwordForm.xac_nhan_mat_khau_moi && !isConfirmMatch && (
                      <p className="mt-1 text-xs text-red-500">Mật khẩu xác nhận không khớp</p>
                    )}
                  </div>

                  {/* Submit Buttons */}
                  <div className="pt-4 border-t border-slate-100 flex flex-wrap items-center justify-end gap-3">
                    <button
                      type="button"
                      onClick={() => setActiveTab('profile')}
                      className="px-5 py-2.5 rounded-full bg-surface-soft hover:bg-slate-200/70 text-ink text-xs sm:text-sm font-semibold transition cursor-pointer"
                    >
                      Hủy
                    </button>
                    <button
                      type="submit"
                      disabled={loadingPassword}
                      className="inline-flex items-center gap-2 px-6 py-2.5 bg-brand hover:bg-brand-hover text-white text-xs sm:text-sm font-bold rounded-full shadow-sm transition disabled:opacity-50 cursor-pointer"
                    >
                      {loadingPassword ? (
                        <>
                          <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                          <span>Đang xử lý...</span>
                        </>
                      ) : (
                        <>
                          <KeyRound className="w-4 h-4" />
                          <span>Cập nhật mật khẩu</span>
                        </>
                      )}
                    </button>
                  </div>
                </form>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
