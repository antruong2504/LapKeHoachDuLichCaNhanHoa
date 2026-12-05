import React, { useState, useEffect, useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { tripService } from '../services/tripService';
import DeleteTripModal from '../components/DeleteTripModal';
import { toast } from '../utils/toast';
import {
  Calendar,
  MapPin,
  Plus,
  Trash2,
  Sparkles,
  Compass,
  Search,
  ArrowRight,
  ShieldAlert,
  User,
  Lock,
  Heart,
  Bell,
  LogOut,
  Users,
} from 'lucide-react';

export default function MyTripsPage() {
  const navigate = useNavigate();
  const { user, logout } = useAuth();

  const [trips, setTrips] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Bộ lọc
  const [activeTab, setActiveTab] = useState('all'); // 'all', 'ai', 'thu_cong'
  const [searchTerm, setSearchTerm] = useState('');

  // Modal Xóa màu đỏ (UI_22)
  const [deletingTrip, setDeletingTrip] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // Tải danh sách lịch trình cá nhân (PB09 - UI_20)
  const fetchTrips = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await tripService.getMyTrips();
      const list = res.data || [];
      setTrips(Array.isArray(list) ? list : []);
    } catch (err) {
      setError(err.message || 'Không thể tải danh sách chuyến đi của bạn.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!user) {
      navigate('/login');
      return;
    }
    fetchTrips();
  }, [user]);

  // Xử lý xác nhận xóa lịch trình (UI_22)
  const handleConfirmDelete = async () => {
    if (!deletingTrip) return;
    setIsDeleting(true);
    try {
      const res = await tripService.deleteTrip(deletingTrip.id);
      if (res.success) {
        setTrips((prev) => prev.filter((t) => t.id !== deletingTrip.id));
        setDeletingTrip(null);
        toast.success('Xóa lịch trình thành công');
        toast.success('Xóa lịch trình thành công');
      } else {
        throw new Error(res.message || 'Xóa lịch trình thất bại');
      }
    } catch (err) {
      toast.error(err.message || 'Có lỗi xảy ra khi xóa lịch trình.');
    } finally {
      setIsDeleting(false);
    }
  };

  // Lọc chuyến đi theo tab và từ khóa
  const filteredTrips = useMemo(() => {
    return trips.filter((trip) => {
      // Lọc theo nguồn tạo
      if (activeTab === 'ai' && trip.nguon_tao !== 'ai') return false;
      if (activeTab === 'thu_cong' && trip.nguon_tao !== 'thu_cong') return false;

      // Lọc theo từ khóa tìm kiếm
      if (searchTerm.trim()) {
        const term = searchTerm.toLowerCase();
        const titleMatch = (trip.ten_lich_trinh || '').toLowerCase().includes(term);
        const provMatch = (trip.ai_metadata?.ten_tinh_thanh || trip.tinh_thanh?.ten_tinh_thanh || '').toLowerCase().includes(term);
        if (!titleMatch && !provMatch) return false;
      }

      return true;
    });
  }, [trips, activeTab, searchTerm]);

  const initials = (user?.ho_ten || user?.ten_dang_nhap || 'TM')
    .split(' ')
    .filter(Boolean)
    .slice(-2)
    .map((w) => w[0]?.toUpperCase())
    .join('');

  return (
    <div className="min-h-screen bg-surface relative overflow-hidden py-6 px-4 sm:px-6 lg:px-8 pb-20">
      {/* Decorative ambient glow backdrops (Stitch UI_20) */}
      <div className="pointer-events-none absolute top-0 left-[45%] right-1/4 h-96 rounded-full bg-brand-light/10 blur-3xl" />
      <div className="pointer-events-none absolute top-48 left-10 w-80 h-80 rounded-full bg-accent-soft/30 blur-3xl" />

      <div className="relative max-w-7xl mx-auto space-y-5">
        {/* Breadcrumb & Top Overview */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs sm:text-sm text-ink-muted">
            <Link to="/" className="hover:text-brand">Trang chủ</Link>
            <span>›</span>
            <Link to="/profile" className="hover:text-brand">Tài khoản</Link>
            <span>›</span>
            <span className="font-semibold text-brand">Lịch trình của tôi</span>
          </div>
          <span className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white text-ink-muted text-xs font-medium shadow-xs">
            <span className="w-2 h-2 rounded-full bg-brand-light" />
            <span>Đồng bộ dữ liệu thời gian thực • {trips.length} chuyến đi đã lưu</span>
          </span>
        </div>

        {/* 12-Column Grid: 3-col Account Sidebar + 9-col Main Itinerary Workspace */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left 3 Columns: Account Sidebar */}
          <aside className="lg:col-span-3 space-y-4">
            {/* User Info Snapshot */}
            <div className="bg-white rounded-xl p-4 shadow-xs border border-slate-100 flex items-center gap-3">
              <div className="relative shrink-0">
                <div
                  className="w-12 h-12 rounded-full flex items-center justify-center text-white font-semibold text-lg shadow-inner"
                  style={{
                    backgroundImage: 'linear-gradient(45deg, rgb(0, 107, 95) 0%, rgb(20, 184, 166) 100%)',
                  }}
                >
                  {initials || 'TM'}
                </div>
                <span className="absolute bottom-0 right-0 w-3.5 h-3.5 rounded-full bg-brand-light ring-2 ring-white" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-base font-semibold text-ink truncate">
                  {user?.ho_ten || user?.ten_dang_nhap || 'Thành viên TripMate'}
                </p>
                <p className="text-xs text-ink-muted truncate">{user?.email || ''}</p>
              </div>
            </div>

            {/* Sidebar Navigation List */}
            <nav className="bg-white rounded-xl p-1.5 shadow-xs border border-slate-100 space-y-1">
              <Link
                to="/profile"
                className="flex items-center gap-2.5 px-4 py-2.5 rounded-lg text-sm font-semibold text-ink-muted hover:bg-surface-soft hover:text-ink transition"
              >
                <User className="w-4 h-4" />
                <span>Hồ sơ cá nhân</span>
              </Link>
              <Link
                to="/change-password"
                className="flex items-center gap-2.5 px-4 py-2.5 rounded-lg text-sm font-semibold text-ink-muted hover:bg-surface-soft hover:text-ink transition"
              >
                <Lock className="w-4 h-4" />
                <span>Đổi mật khẩu</span>
              </Link>
              <Link
                to="/favorites"
                className="flex items-center justify-between px-4 py-2.5 rounded-lg text-sm font-semibold text-ink-muted hover:bg-surface-soft hover:text-ink transition"
              >
                <span className="flex items-center gap-2.5">
                  <Heart className="w-4 h-4" />
                  <span>Địa điểm yêu thích</span>
                </span>
              </Link>
              <Link
                to="/trips"
                className="flex items-center justify-between px-4 py-2.5 rounded-lg text-sm font-semibold bg-surface-soft text-brand"
              >
                <span className="flex items-center gap-2.5">
                  <Compass className="w-4 h-4" />
                  <span>Lịch trình của tôi</span>
                </span>
                <span className="px-2 py-0.5 rounded-full bg-brand text-white text-xs font-semibold">
                  {trips.length}
                </span>
              </Link>
              <Link
                to="/notifications"
                className="flex items-center gap-2.5 px-4 py-2.5 rounded-lg text-sm font-semibold text-ink-muted hover:bg-surface-soft hover:text-ink transition"
              >
                <Bell className="w-4 h-4" />
                <span>Thông báo</span>
              </Link>
              <div className="px-2 py-1">
                <div className="h-px bg-surface-tint" />
              </div>
              <button
                type="button"
                onClick={() => {
                  logout();
                  navigate('/login');
                }}
                className="w-full flex items-center gap-2.5 px-4 py-2.5 rounded-lg text-sm font-semibold text-danger hover:bg-red-50 transition cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
                <span>Đăng xuất</span>
              </button>
            </nav>

            {/* Travel Stat Micro-Widget */}
            <div
              className="rounded-xl p-4 shadow-xs border border-surface-tint/60 space-y-2"
              style={{
                backgroundImage: 'linear-gradient(159deg, rgba(226, 231, 255, 0.8) 0%, rgb(255, 255, 255) 100%)',
              }}
            >
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                  HÀNH TRÌNH ĐÃ LƯU
                </span>
                <Sparkles className="w-4 h-4 text-brand" />
              </div>
              <div className="flex items-baseline gap-1.5">
                <span className="text-2xl font-bold text-ink">{trips.length}</span>
                <span className="text-xs text-ink-muted">lịch trình cá nhân</span>
              </div>
              <div className="h-2 rounded-full bg-[#dae2fd] overflow-hidden">
                <div
                  className="h-full rounded-full bg-brand transition-all"
                  style={{ width: `${Math.min(100, Math.max(15, trips.length * 15))}%` }}
                />
              </div>
            </div>
          </aside>

          {/* Right 9 Columns: Main Itinerary Workspace */}
          <main className="lg:col-span-9 space-y-5">
            {/* Brand AI Promo Banner (Stitch UI_20) */}
            <div className="relative overflow-hidden bg-gradient-to-r from-brand to-brand-light rounded-xl p-6 text-white flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-md">
              <div className="pointer-events-none absolute -bottom-12 -right-12 w-48 h-48 rounded-full bg-white/10 blur-2xl" />
              <div className="relative flex items-start gap-4">
                <div className="w-12 h-12 rounded-xl bg-white/15 backdrop-blur-md flex items-center justify-center shrink-0 shadow-inner">
                  <Sparkles className="w-6 h-6 text-accent" />
                </div>
                <div className="space-y-1">
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-accent text-accent-ink text-xs font-semibold">
                    ⚡ Trợ lý AI TripMate
                  </span>
                  <h1 className="text-xl sm:text-[22px] font-bold tracking-tight">
                    Lên kế hoạch tự động trong 30 giây
                  </h1>
                  <p className="text-xs sm:text-sm text-white/85 max-w-xl">
                    Chỉ cần nhập điểm đến và sở thích, AI sẽ tối ưu lộ trình, gợi ý thời gian và dự toán ngân sách chi tiết nhất.
                  </p>
                </div>
              </div>
              <Link
                to="/trips/ai-create"
                className="relative inline-flex items-center gap-2 px-6 py-3 rounded-full bg-white hover:bg-surface-soft text-brand text-xs sm:text-sm font-semibold shadow-xs transition shrink-0 self-start md:self-auto"
              >
                <Sparkles className="w-4 h-4 text-accent" />
                <span>Tạo lịch trình bằng AI</span>
              </Link>
            </div>

            {/* Controls Toolbar: Tabs & Main CTA */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="bg-white p-1 rounded-full shadow-xs flex items-center gap-1 overflow-x-auto max-w-full">
                <button
                  type="button"
                  onClick={() => setActiveTab('all')}
                  className={`px-4 py-1.5 rounded-full text-xs sm:text-sm font-semibold transition shrink-0 flex items-center gap-1.5 cursor-pointer ${
                    activeTab === 'all'
                      ? 'bg-brand text-white'
                      : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  <span>Tất cả</span>
                  <span
                    className={`px-1.5 py-0.5 rounded-full text-[11px] ${
                      activeTab === 'all' ? 'bg-white/20 text-white' : 'bg-surface-muted text-ink-muted'
                    }`}
                  >
                    {trips.length}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('ai')}
                  className={`px-4 py-1.5 rounded-full text-xs sm:text-sm font-semibold transition shrink-0 flex items-center gap-1.5 cursor-pointer ${
                    activeTab === 'ai'
                      ? 'bg-brand text-white'
                      : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  <span>Do AI tạo</span>
                  <span
                    className={`px-1.5 py-0.5 rounded-full text-[11px] ${
                      activeTab === 'ai' ? 'bg-white/20 text-white' : 'bg-surface-muted text-ink-muted'
                    }`}
                  >
                    {trips.filter((t) => t.nguon_tao === 'ai').length}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('thu_cong')}
                  className={`px-4 py-1.5 rounded-full text-xs sm:text-sm font-semibold transition shrink-0 flex items-center gap-1.5 cursor-pointer ${
                    activeTab === 'thu_cong'
                      ? 'bg-brand text-white'
                      : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  <span>Tự tạo thủ công</span>
                  <span
                    className={`px-1.5 py-0.5 rounded-full text-[11px] ${
                      activeTab === 'thu_cong' ? 'bg-white/20 text-white' : 'bg-surface-muted text-ink-muted'
                    }`}
                  >
                    {trips.filter((t) => t.nguon_tao === 'thu_cong').length}
                  </span>
                </button>
              </div>

              <Link
                to="/trips/manual-create"
                className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-brand hover:bg-brand-hover text-white text-xs sm:text-sm font-semibold shadow-xs transition"
              >
                <Plus className="w-4 h-4" />
                <span>Tạo lịch trình mới</span>
              </Link>
            </div>

            {/* Search Input Field */}
            <div className="relative bg-white rounded-full shadow-xs border border-slate-100 px-4 py-1.5 flex items-center">
              <Search className="w-4 h-4 text-ink-muted shrink-0 mr-2.5" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Tìm kiếm lịch trình, điểm đến..."
                className="w-full py-2 text-sm bg-transparent focus:outline-none text-ink placeholder:text-slate-400"
              />
            </div>

            {/* Loading & Error */}
            {loading && (
              <div className="py-20 text-center">
                <div className="w-10 h-10 border-4 border-brand border-t-transparent rounded-full animate-spin mx-auto mb-3" />
                <p className="text-sm font-semibold text-ink-muted">Đang tải danh sách lịch trình...</p>
              </div>
            )}

            {error && (
              <div className="p-4 rounded-2xl bg-red-50 border border-red-200 text-red-700 text-sm flex items-center justify-between">
                <p>{error}</p>
                <button
                  onClick={fetchTrips}
                  className="px-3 py-1 bg-red-600 text-white text-xs font-bold rounded-lg hover:bg-red-700 transition cursor-pointer"
                >
                  Thử lại
                </button>
              </div>
            )}

            {/* Empty State */}
            {!loading && !error && filteredTrips.length === 0 && (
              <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-12 text-center max-w-lg mx-auto my-6">
                <div className="w-16 h-16 rounded-2xl bg-surface-soft border border-brand/15 flex items-center justify-center text-brand mx-auto mb-4">
                  <Compass className="w-8 h-8" />
                </div>
                <h3 className="text-lg font-bold text-ink mb-1">
                  {trips.length === 0
                    ? 'Bạn chưa có lịch trình du lịch nào'
                    : 'Không tìm thấy chuyến đi phù hợp'}
                </h3>
                <p className="text-xs sm:text-sm text-ink-muted mb-6">
                  {trips.length === 0
                    ? 'Hãy để Gemini AI gợi ý chuyến đi hoặc tự mình thiết kế cung đường theo phong cách riêng!'
                    : 'Thử tìm kiếm với từ khóa khác hoặc chuyển sang tab bộ lọc khác.'}
                </p>
                <div className="flex flex-wrap justify-center gap-3">
                  <Link
                    to="/trips/ai-create"
                    className="px-5 py-2.5 rounded-full bg-brand hover:bg-brand-hover text-white text-xs font-bold transition flex items-center gap-2"
                  >
                    <Sparkles className="w-4 h-4" />
                    <span>Tạo ngay với Gemini AI</span>
                  </Link>
                  <Link
                    to="/trips/manual-create"
                    className="px-5 py-2.5 rounded-full bg-surface-soft hover:bg-slate-200/70 text-ink text-xs font-bold transition"
                  >
                    Tự tạo thủ công
                  </Link>
                </div>
              </div>
            )}

            {/* Horizontal Itinerary Cards List (Stitch UI_20) */}
            {!loading && !error && filteredTrips.length > 0 && (
              <div className="space-y-4">
                {filteredTrips.map((trip) => {
                  const totalStops = (trip.ngays || []).reduce(
                    (sum, d) => sum + (d.chi_tiets?.length || 0),
                    0
                  );
                  const isAi = trip.nguon_tao === 'ai';
                  const provinceName =
                    trip.ai_metadata?.ten_tinh_thanh || trip.tinh_thanh?.ten_tinh_thanh || 'Việt Nam';

                  return (
                    <article
                      key={trip.id}
                      className="bg-white rounded-xl p-4 shadow-xs border border-slate-100 hover:border-brand/30 hover:shadow-md transition-all flex flex-col sm:flex-row gap-4 group"
                    >
                      {/* Card Thumbnail */}
                      <div className="relative sm:w-64 h-44 sm:h-auto rounded-lg overflow-hidden bg-surface-soft shrink-0">
                        <img
                          src={
                            trip.tinh_thanh?.anh_dai_dien ||
                            'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?w=800'
                          }
                          alt={trip.ten_lich_trinh}
                          loading="lazy"
                          decoding="async"
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                        />
                        <div className="absolute top-2.5 left-2.5 px-2.5 py-1 rounded-full bg-white/90 backdrop-blur-md shadow-xs flex items-center gap-1.5">
                          <span
                            className={`w-2 h-2 rounded-full ${
                              isAi ? 'bg-accent' : 'bg-brand-light'
                            }`}
                          />
                          <span className="text-xs font-semibold text-brand">
                            {isAi ? 'Gemini AI' : 'Thủ công'}
                          </span>
                        </div>

                        <span className="absolute bottom-2.5 right-2.5 px-2.5 py-0.5 rounded-full bg-[#283044]/80 text-[#eef0ff] text-xs font-medium">
                          {totalStops} chặng
                        </span>
                      </div>

                      {/* Card Body Content */}
                      <div className="flex-1 min-w-0 flex flex-col justify-between gap-3">
                        <div className="space-y-1.5">
                          <div className="flex items-start justify-between gap-3">
                            <div className="flex flex-wrap items-center gap-1.5 text-xs">
                              <span className="inline-flex items-center gap-1 font-semibold text-brand">
                                <MapPin className="w-3.5 h-3.5" />
                                <span>{provinceName}</span>
                              </span>
                              <span className="text-ink-muted">•</span>
                              <span className="px-2 py-0.5 rounded-md bg-surface-soft text-ink-muted font-medium">
                                {trip.ngays?.length || 1} Ngày
                              </span>
                              <span className="px-2 py-0.5 rounded-md bg-surface-soft text-brand font-semibold">
                                v{trip.phien_ban || 1}
                              </span>
                              {trip.nhoms?.length > 0 && (
                                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-surface-tint text-brand font-bold">
                                  <Users className="w-3 h-3" />
                                  <span>Nhóm: {trip.nhoms[0].ten_nhom}</span>
                                </span>
                              )}
                            </div>

                            {(!user || trip.tai_khoan_id === user.id?.toString()) && (
                              <button
                                type="button"
                                onClick={() => setDeletingTrip(trip)}
                                className="p-2 rounded-full text-slate-400 hover:text-red-600 hover:bg-red-50 transition cursor-pointer shrink-0"
                                title="Xóa lịch trình này"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            )}
                          </div>

                          <h3 className="text-lg sm:text-xl font-bold text-ink group-hover:text-brand transition line-clamp-1">
                            {trip.ten_lich_trinh || 'Lịch trình du lịch'}
                          </h3>

                          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-ink-muted">
                            <span className="inline-flex items-center gap-1.5">
                              <Calendar className="w-3.5 h-3.5 text-brand" />
                              <span>
                                {new Date(trip.ngay_bat_dau).toLocaleDateString('vi-VN')} →{' '}
                                {new Date(trip.ngay_ket_thuc).toLocaleDateString('vi-VN')}
                              </span>
                            </span>
                            <span className="inline-flex items-center gap-1.5">
                              <Users className="w-3.5 h-3.5 text-brand" />
                              <span>{trip.so_nguoi || 1} người</span>
                            </span>
                          </div>
                        </div>

                        {/* Bottom Metadata & Action Row */}
                        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-100">
                          <div>
                            <span className="text-[11px] text-ink-muted block">Dự toán ngân sách</span>
                            <span className="text-base font-extrabold text-brand">
                              {Number(trip.tong_chi_phi_uoc_tinh || 0).toLocaleString('vi-VN')} đ
                            </span>
                          </div>

                          <div className="flex flex-wrap items-center gap-2">
                            {trip.nhoms?.length > 0 && (
                              <Link
                                to="/chat"
                                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-surface-tint hover:bg-surface-muted text-brand text-xs font-bold transition"
                              >
                                <Users className="w-3.5 h-3.5" />
                                <span>Phòng chat nhóm</span>
                              </Link>
                            )}
                            <Link
                              to={`/trips/${trip.id}`}
                              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-brand hover:bg-brand-hover text-white text-xs font-semibold transition shadow-xs"
                            >
                              <span>Xem chi tiết &amp; Sửa</span>
                              <ArrowRight className="w-3.5 h-3.5" />
                            </Link>
                          </div>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </main>
        </div>

        {/* ======================================================== */}
        {/* MODAL XÁC NHẬN XÓA (UI_22) */}
        <DeleteTripModal
          isOpen={Boolean(deletingTrip)}
          trip={deletingTrip}
          isDeleting={isDeleting}
          onClose={() => setDeletingTrip(null)}
          onConfirm={handleConfirmDelete}
        />
      </div>
    </div>
  );
}
