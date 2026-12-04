import React, { useState, useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import adminService from '../../services/adminService';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import {
  Users,
  MapPin,
  FolderTree,
  Calendar,
  BookOpen,
  Star,
  Filter,
  Loader2,
  Printer,
  Download,
  RefreshCw,
  Search,
  Sparkles,
  History,
  ChevronLeft,
  ChevronRight,
  ArrowRight,
} from 'lucide-react';

const ITEMS_PER_PAGE = 10;

const formatTimeAgo = (dateStr) => {
  if (!dateStr) return '--';
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return '--';
  const diffMin = Math.floor((Date.now() - d.getTime()) / 60000);
  if (diffMin < 1) return 'Vừa xong';
  if (diffMin < 60) return `${diffMin} phút trước`;
  const diffHrs = Math.floor(diffMin / 60);
  if (diffHrs < 24) return `${diffHrs} giờ trước`;
  return d.toLocaleDateString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    timeZone: 'Asia/Ho_Chi_Minh',
  });
};

const getInitials = (name = '') => {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'KH';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
};

const STATUS_BADGE = {
  sap_toi: { label: 'Sắp tới', cls: 'bg-blue-50 text-blue-700 dot-blue' },
  dang_dien_ra: { label: 'Đang diễn ra', cls: 'bg-surface-soft text-brand' },
  hoan_thanh: { label: 'Hoàn thành', cls: 'bg-emerald-50 text-emerald-700' },
};

export default function AdminDashboardPage() {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [activePreset, setActivePreset] = useState('all');
  const [distTab, setDistTab] = useState('category'); // 'category' | 'province'
  const [searchTerm, setSearchTerm] = useState('');
  const [sourceFilter, setSourceFilter] = useState('all'); // 'all' | 'ai' | 'thu_cong'
  const [currentPage, setCurrentPage] = useState(1);

  const fetchStats = async (start = startDate, end = endDate) => {
    setLoading(true);
    try {
      const params = {};
      if (start) params.start_date = start;
      if (end) params.end_date = end;

      const res = await adminService.getDashboardStats(params);
      if (res.success && res.data) {
        setStats(res.data);
        setCurrentPage(1);
      }
    } catch (err) {
      console.error('Lỗi tải thống kê Admin:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStats('', '');
  }, []);

  const handleApplyFilter = (e) => {
    e.preventDefault();
    setActivePreset('custom');
    fetchStats(startDate, endDate);
  };

  const handleQuickPreset = (days) => {
    if (!days) {
      setActivePreset('all');
      setStartDate('');
      setEndDate('');
      fetchStats('', '');
      return;
    }

    setActivePreset(String(days));
    const now = new Date();
    const endStr = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' }).format(now);
    const startObj = new Date(now);
    startObj.setDate(now.getDate() - days);
    const startStr = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' }).format(startObj);

    setStartDate(startStr);
    setEndDate(endStr);
    fetchStats(startStr, endStr);
  };

  const overview = stats?.overview || {};
  const charts = stats?.charts || {};
  const recentTrips = stats?.recent_trips || [];

  const totalPeriodTrips = (overview.lich_trinh_ai || 0) + (overview.lich_trinh_thu_cong || 0);
  const aiPercent = totalPeriodTrips > 0 ? Math.round(((overview.lich_trinh_ai || 0) / totalPeriodTrips) * 100) : 0;
  const manualPercent = totalPeriodTrips > 0 ? 100 - aiPercent : 0;

  const totalRatingCount = useMemo(
    () => (charts.phan_bo_danh_gia || []).reduce((sum, r) => sum + (r.so_luong || 0), 0),
    [charts.phan_bo_danh_gia]
  );

  const positiveRatingCount = useMemo(
    () =>
      (charts.phan_bo_danh_gia || [])
        .filter((r) => r.so_sao >= 4)
        .reduce((sum, r) => sum + (r.so_luong || 0), 0),
    [charts.phan_bo_danh_gia]
  );
  const positivePercent = totalRatingCount > 0 ? Math.round((positiveRatingCount / totalRatingCount) * 100) : 0;

  const filteredRecentTrips = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return recentTrips.filter((item) => {
      if (sourceFilter !== 'all' && item.nguon_tao !== sourceFilter) return false;
      if (!q) return true;
      return (
        item.ma_hanh_trinh?.toLowerCase().includes(q) ||
        item.ten_lich_trinh?.toLowerCase().includes(q) ||
        item.tinh_thanh?.toLowerCase().includes(q) ||
        item.khach_hang?.ho_ten?.toLowerCase().includes(q) ||
        item.khach_hang?.email?.toLowerCase().includes(q)
      );
    });
  }, [recentTrips, searchTerm, sourceFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredRecentTrips.length / ITEMS_PER_PAGE));
  const paginatedTrips = filteredRecentTrips.slice(
    (currentPage - 1) * ITEMS_PER_PAGE,
    currentPage * ITEMS_PER_PAGE
  );

  const handleExportCsv = () => {
    const headers = ['Ma hanh trinh', 'Khach hang', 'Email', 'Diem den', 'Phuong thuc', 'Ngan sach (VND)', 'Ngay tao'];
    const rows = filteredRecentTrips.map((t) => [
      t.ma_hanh_trinh,
      `"${(t.khach_hang?.ho_ten || '').replace(/"/g, '""')}"`,
      t.khach_hang?.email || '',
      `"${(t.ten_lich_trinh || '').replace(/"/g, '""')}"`,
      t.nguon_tao === 'ai' ? 'AI Lap' : 'Thu cong',
      t.ngan_sach || 0,
      new Date(t.created_at).toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' }),
    ]);
    const csvContent = '\uFEFF' + [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `tripmate-bao-cao-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const categoryList = charts.phan_bo_dia_diem_danh_muc || [];
  const maxCategoryCount = Math.max(1, ...categoryList.map((c) => c.so_dia_diem || 0));
  const provinceList = (charts.lich_trinh_theo_tinh_thanh || []).slice(0, 6);
  const maxProvinceCount = Math.max(1, ...provinceList.map((p) => p.so_lich_trinh || 0));

  return (
    <div className="space-y-6">
      {/* Page Title */}
      <div>
        <p className="text-xs font-semibold uppercase tracking-wider text-brand">
          TỔNG QUAN, THỐNG KÊ VÀ BÁO CÁO (UTC+7)
        </p>
        <h1 className="text-2xl sm:text-[28px] font-bold text-ink tracking-tight mt-0.5">
          Tổng quan hệ thống TripMate
        </h1>
      </div>

      {/* Top Bar Filter & Actions (Stitch UI_26) */}
      <div className="bg-white p-4 rounded-2xl border border-slate-100 shadow-xs flex flex-col xl:flex-row xl:items-center justify-between gap-4">
        <form onSubmit={handleApplyFilter} className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-2 px-3.5 py-2 rounded-full bg-surface-soft text-ink-muted text-xs font-semibold">
            <Calendar className="w-4 h-4 text-brand" />
            <span>Khoảng thời gian:</span>
          </span>

          {[
            { id: '7', label: '7 ngày', days: 7 },
            { id: '30', label: '30 ngày', days: 30 },
            { id: 'all', label: 'Tất cả', days: null },
          ].map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => handleQuickPreset(preset.days)}
              className={`px-3.5 py-2 rounded-full text-xs font-semibold transition cursor-pointer ${
                activePreset === preset.id
                  ? 'bg-surface-tint text-brand'
                  : 'bg-surface-soft hover:bg-surface-muted text-ink'
              }`}
            >
              {preset.label}
            </button>
          ))}

          <input
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            className="px-3.5 py-2 text-xs bg-white border border-slate-200 rounded-full text-ink focus:outline-none focus:border-brand shadow-2xs"
          />
          <span className="text-xs text-ink-muted">→</span>
          <input
            type="date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            className="px-3.5 py-2 text-xs bg-white border border-slate-200 rounded-full text-ink focus:outline-none focus:border-brand shadow-2xs"
          />

          <button
            type="submit"
            className="px-5 py-2 rounded-full bg-brand hover:bg-brand-hover text-white text-xs font-semibold transition flex items-center gap-1.5 cursor-pointer shadow-2xs"
          >
            <Filter className="w-3.5 h-3.5" />
            <span>Áp dụng</span>
          </button>
        </form>

        <div className="flex flex-wrap items-center gap-2 shrink-0 self-end xl:self-auto">
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-white border border-slate-200/80 hover:border-brand text-ink-muted hover:text-brand text-xs font-semibold transition shadow-2xs cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Xuất Excel (CSV)</span>
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-white border border-slate-200/80 hover:border-brand text-ink-muted hover:text-brand text-xs font-semibold transition shadow-2xs cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>In PDF</span>
          </button>
          <button
            type="button"
            onClick={() => fetchStats(startDate, endDate)}
            title="Làm mới dữ liệu"
            className="w-9 h-9 rounded-full bg-white border border-slate-200/80 hover:border-brand text-ink-muted hover:text-brand flex items-center justify-center transition shadow-2xs cursor-pointer"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {loading ? (
        <div className="py-24 text-center bg-white rounded-2xl border border-slate-100 shadow-xs">
          <Loader2 className="w-9 h-9 text-brand animate-spin mx-auto mb-2" />
          <p className="text-xs text-ink-muted">Đang tổng hợp dữ liệu báo cáo...</p>
        </div>
      ) : (
        <>
          {/* 6 KPI Stat Cards Row (Stitch UI_26) */}
          <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-4">
            {/* 1. Khách hàng */}
            <div className="bg-white p-4 rounded-2xl border border-slate-100 shadow-xs flex flex-col justify-between gap-3">
              <div className="flex items-center justify-between gap-2">
                <div className="w-9 h-9 rounded-xl bg-surface-soft text-brand flex items-center justify-center shrink-0">
                  <Users className="w-4 h-4" />
                </div>
                <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[11px] font-semibold">
                  +{overview.nguoi_dung_trong_ky || 0} kỳ này
                </span>
              </div>
              <div>
                <p className="text-xs text-ink-muted">Khách hàng</p>
                <p className="text-xl sm:text-2xl font-extrabold text-ink tracking-tight mt-0.5">
                  {(overview.tong_nguoi_dung || 0).toLocaleString('vi-VN')}
                </p>
                <p className="text-[11px] text-ink-muted mt-0.5">Tài khoản hệ thống</p>
              </div>
            </div>

            {/* 2. Địa điểm du lịch */}
            <div className="bg-white p-4 rounded-2xl border border-slate-100 shadow-xs flex flex-col justify-between gap-3">
              <div className="flex items-center justify-between gap-2">
                <div className="w-9 h-9 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center shrink-0">
                  <MapPin className="w-4 h-4" />
                </div>
                <span className="px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 text-[11px] font-semibold">
                  Công khai
                </span>
              </div>
              <div>
                <p className="text-xs text-ink-muted">Địa điểm du lịch</p>
                <p className="text-xl sm:text-2xl font-extrabold text-ink tracking-tight mt-0.5">
                  {(overview.tong_dia_diem || 0).toLocaleString('vi-VN')}
                </p>
                <p className="text-[11px] text-ink-muted mt-0.5">Đang hiển thị</p>
              </div>
            </div>

            {/* 3. Danh mục */}
            <div className="bg-white p-4 rounded-2xl border border-slate-100 shadow-xs flex flex-col justify-between gap-3">
              <div className="flex items-center justify-between gap-2">
                <div className="w-9 h-9 rounded-xl bg-surface-soft text-brand flex items-center justify-center shrink-0">
                  <FolderTree className="w-4 h-4" />
                </div>
                <span className="px-2 py-0.5 rounded-full bg-surface-tint text-brand text-[11px] font-semibold">
                  Đang bật
                </span>
              </div>
              <div>
                <p className="text-xs text-ink-muted">Danh mục</p>
                <p className="text-xl sm:text-2xl font-extrabold text-ink tracking-tight mt-0.5">
                  {(overview.tong_danh_muc || 0).toLocaleString('vi-VN')}
                </p>
                <p className="text-[11px] text-ink-muted mt-0.5">
                  {overview.tong_nhom_danh_muc || 0} nhóm phân loại
                </p>
              </div>
            </div>

            {/* 4. Cẩm nang du lịch */}
            <div className="bg-white p-4 rounded-2xl border border-slate-100 shadow-xs flex flex-col justify-between gap-3">
              <div className="flex items-center justify-between gap-2">
                <div className="w-9 h-9 rounded-xl bg-surface-soft text-brand flex items-center justify-center shrink-0">
                  <BookOpen className="w-4 h-4" />
                </div>
                <span className="px-2 py-0.5 rounded-full bg-surface-soft text-brand text-[11px] font-semibold">
                  Đã xuất bản
                </span>
              </div>
              <div>
                <p className="text-xs text-ink-muted">Cẩm nang du lịch</p>
                <p className="text-xl sm:text-2xl font-extrabold text-ink tracking-tight mt-0.5">
                  {(overview.tong_cam_nang || 0).toLocaleString('vi-VN')}
                </p>
                <p className="text-[11px] text-ink-muted mt-0.5">Bài viết cộng đồng</p>
              </div>
            </div>

            {/* 5. Đánh giá */}
            <div className="bg-white p-4 rounded-2xl border border-slate-100 shadow-xs flex flex-col justify-between gap-3">
              <div className="flex items-center justify-between gap-2">
                <div className="w-9 h-9 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center shrink-0">
                  <Star className="w-4 h-4 fill-current" />
                </div>
                <span className="px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 text-[11px] font-semibold">
                  {overview.diem_danh_gia_tb_he_thong || 0}★
                </span>
              </div>
              <div>
                <p className="text-xs text-ink-muted">Đánh giá</p>
                <p className="text-xl sm:text-2xl font-extrabold text-ink tracking-tight mt-0.5">
                  {(overview.tong_danh_gia || 0).toLocaleString('vi-VN')}
                </p>
                <p className="text-[11px] text-ink-muted mt-0.5">Từ du khách xác thực</p>
              </div>
            </div>

            {/* 6. Lịch trình tạo */}
            <div className="bg-white p-4 rounded-2xl border border-slate-100 shadow-xs flex flex-col justify-between gap-3">
              <div className="flex items-center justify-between gap-2">
                <div className="w-9 h-9 rounded-xl bg-surface-tint text-brand flex items-center justify-center shrink-0">
                  <Sparkles className="w-4 h-4" />
                </div>
                <span className="px-2 py-0.5 rounded-full bg-surface-tint text-brand text-[11px] font-semibold">
                  {aiPercent}% AI
                </span>
              </div>
              <div>
                <p className="text-xs text-ink-muted">Lịch trình tạo</p>
                <p className="text-xl sm:text-2xl font-extrabold text-ink tracking-tight mt-0.5">
                  {(overview.tong_lich_trinh || 0).toLocaleString('vi-VN')}
                </p>
                <p className="text-[11px] text-ink-muted mt-0.5">
                  AI: {overview.lich_trinh_ai || 0} • Thủ công: {overview.lich_trinh_thu_cong || 0}
                </p>
              </div>
            </div>
          </div>

          {/* 2x2 Analytical Charts Grid (Stitch UI_26) */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Card 4: Tăng trưởng tài khoản khách hàng mới */}
            <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-xs flex flex-col justify-between">
              <div>
                <div className="flex items-start justify-between gap-4 mb-4">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="w-2.5 h-2.5 rounded-full bg-brand" />
                      <h2 className="text-base sm:text-lg font-bold text-ink">
                        Tăng trưởng tài khoản khách hàng mới
                      </h2>
                    </div>
                    <p className="text-xs text-ink-muted mt-0.5 pl-4.5">
                      Số lượng đăng ký mới theo ngày (UTC+7)
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-xl font-extrabold text-brand">
                      +{overview.nguoi_dung_trong_ky || 0}
                    </p>
                    <p className="text-[11px] text-ink-muted">trong kỳ lọc</p>
                  </div>
                </div>

                <div className="h-60 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={charts.tang_truong_nguoi_dung || []}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis dataKey="ngay" tick={{ fontSize: 11 }} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                      <Tooltip />
                      <Area
                        type="monotone"
                        dataKey="nguoi_dung_moi"
                        name="Khách hàng mới"
                        stroke="#006b5f"
                        fill="#71f8e4"
                        fillOpacity={0.35}
                        strokeWidth={2.5}
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="mt-4 px-3.5 py-2.5 rounded-xl bg-surface-soft flex items-center justify-between text-xs">
                <span className="text-ink-muted">Tổng tài khoản toàn hệ thống</span>
                <span className="font-bold text-brand">
                  {(overview.tong_nguoi_dung || 0).toLocaleString('vi-VN')} tài khoản
                </span>
              </div>
            </div>

            {/* Card 5: Phân bố địa điểm theo danh mục & tỉnh thành */}
            <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-xs flex flex-col justify-between">
              <div>
                <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="w-2.5 h-2.5 rounded-full bg-brand-light" />
                      <h2 className="text-base sm:text-lg font-bold text-ink">
                        Phân bố địa điểm &amp; điểm đến
                      </h2>
                    </div>
                    <p className="text-xs text-ink-muted mt-0.5 pl-4.5">
                      Thống kê theo nhóm danh mục hoặc tỉnh thành phổ biến
                    </p>
                  </div>

                  <div className="inline-flex bg-surface-soft p-1 rounded-full text-[11px] font-semibold">
                    <button
                      type="button"
                      onClick={() => setDistTab('category')}
                      className={`px-3 py-1 rounded-full transition cursor-pointer ${
                        distTab === 'category' ? 'bg-white text-brand shadow-2xs' : 'text-ink-muted'
                      }`}
                    >
                      Danh mục
                    </button>
                    <button
                      type="button"
                      onClick={() => setDistTab('province')}
                      className={`px-3 py-1 rounded-full transition cursor-pointer ${
                        distTab === 'province' ? 'bg-white text-brand shadow-2xs' : 'text-ink-muted'
                      }`}
                    >
                      Tỉnh/Thành
                    </button>
                  </div>
                </div>

                <div className="space-y-3.5 max-h-60 overflow-y-auto pr-1">
                  {distTab === 'category' ? (
                    categoryList.length === 0 ? (
                      <p className="text-xs text-ink-muted py-12 text-center">Chưa có dữ liệu nhóm danh mục.</p>
                    ) : (
                      categoryList.map((item) => {
                        const pct = Math.round(((item.so_dia_diem || 0) / maxCategoryCount) * 100);
                        return (
                          <div key={item.nhom_danh_muc} className="space-y-1.5">
                            <div className="flex items-center justify-between text-xs">
                              <span className="font-semibold text-ink truncate pr-2">
                                {item.nhom_danh_muc}
                              </span>
                              <span className="font-bold text-brand shrink-0">
                                {item.so_dia_diem} lượt gắn ({item.so_danh_muc_con} mục con)
                              </span>
                            </div>
                            <div className="h-2.5 rounded-full bg-surface-soft overflow-hidden">
                              <div
                                className="h-full rounded-full bg-gradient-to-r from-brand to-brand-light transition-all"
                                style={{ width: `${Math.max(4, pct)}%` }}
                              />
                            </div>
                          </div>
                        );
                      })
                    )
                  ) : provinceList.length === 0 ? (
                    <p className="text-xs text-ink-muted py-12 text-center">Chưa có dữ liệu lịch trình theo tỉnh thành.</p>
                  ) : (
                    provinceList.map((item) => {
                      const pct = Math.round(((item.so_lich_trinh || 0) / maxProvinceCount) * 100);
                      return (
                        <div key={item.tinh_thanh} className="space-y-1.5">
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-semibold text-ink truncate pr-2">{item.tinh_thanh}</span>
                            <span className="font-bold text-brand shrink-0">
                              {item.so_lich_trinh} lịch trình
                            </span>
                          </div>
                          <div className="h-2.5 rounded-full bg-surface-soft overflow-hidden">
                            <div
                              className="h-full rounded-full bg-gradient-to-r from-brand to-brand-light transition-all"
                              style={{ width: `${Math.max(4, pct)}%` }}
                            />
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>

              <div className="mt-4 px-3.5 py-2.5 rounded-xl bg-surface-soft flex items-center justify-between text-xs">
                <span className="text-ink-muted">Tổng địa điểm đang công khai</span>
                <Link to="/admin/destinations" className="font-bold text-brand hover:underline inline-flex items-center gap-1">
                  <span>{overview.tong_dia_diem || 0} địa điểm</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>

            {/* Card 6: Phân bố đánh giá theo số sao (1★ - 5★) */}
            <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-xs flex flex-col justify-between">
              <div>
                <div className="flex items-start justify-between gap-3 mb-5">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="w-2.5 h-2.5 rounded-full bg-accent" />
                      <h2 className="text-base sm:text-lg font-bold text-ink">
                        Phân bố đánh giá theo số sao (1★ - 5★)
                      </h2>
                    </div>
                    <p className="text-xs text-ink-muted mt-0.5 pl-4.5">
                      Mức độ hài lòng của khách hàng sau chuyến đi
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-xl font-extrabold text-amber-700">
                      {overview.diem_danh_gia_tb_he_thong || 0}{' '}
                      <span className="text-xs font-semibold text-ink-muted">/ 5.0</span>
                    </p>
                    <p className="text-[11px] text-ink-muted">({totalRatingCount} lượt)</p>
                  </div>
                </div>

                <div className="space-y-3">
                  {(charts.phan_bo_danh_gia || []).map((row) => {
                    const pct = totalRatingCount > 0 ? Math.round((row.so_luong / totalRatingCount) * 100) : 0;
                    return (
                      <div key={row.so_sao} className="flex items-center gap-3 text-xs">
                        <span className="w-9 font-bold text-ink inline-flex items-center gap-1 shrink-0">
                          {row.so_sao}
                          <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-500" />
                        </span>
                        <div className="flex-1 h-2.5 rounded-full bg-surface-soft overflow-hidden">
                          <div
                            className="h-full rounded-full bg-amber-400 transition-all"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        <span className="w-10 text-right font-bold text-ink shrink-0">{pct}%</span>
                        <span className="w-12 text-right text-ink-muted shrink-0">
                          {row.so_luong.toLocaleString('vi-VN')}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="mt-5 px-3.5 py-2.5 rounded-xl bg-surface-soft flex items-center justify-between text-xs">
                <span className="text-ink-muted">
                  {positivePercent}% đánh giá tích cực thuộc mức 4★ và 5★
                </span>
                <Link to="/admin/reviews" className="font-bold text-brand hover:underline inline-flex items-center gap-1 shrink-0">
                  <span>Chi tiết phản hồi</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>

            {/* Card 7: Xu hướng tạo lịch trình du lịch (AI vs Thủ công) */}
            <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-xs flex flex-col justify-between">
              <div>
                <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="w-2.5 h-2.5 rounded-full bg-brand" />
                      <h2 className="text-base sm:text-lg font-bold text-ink">
                        Xu hướng tạo lịch trình (AI vs Thủ công)
                      </h2>
                    </div>
                    <p className="text-xs text-ink-muted mt-0.5 pl-4.5">
                      So sánh tỷ lệ sử dụng trợ lý AI TripMate và tự lập thủ công
                    </p>
                  </div>

                  <div className="flex items-center gap-3 text-[11px] font-semibold">
                    <span className="inline-flex items-center gap-1.5 text-brand">
                      <span className="w-2.5 h-2.5 rounded-full bg-brand" />
                      AI Lập ({aiPercent}%)
                    </span>
                    <span className="inline-flex items-center gap-1.5 text-amber-700">
                      <span className="w-2.5 h-2.5 rounded-full bg-amber-400" />
                      Thủ công ({manualPercent}%)
                    </span>
                  </div>
                </div>

                <div className="h-56 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={charts.tang_truong_nguoi_dung || []}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis dataKey="ngay" tick={{ fontSize: 11 }} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                      <Tooltip />
                      <Area
                        type="monotone"
                        dataKey="lich_trinh_ai"
                        name="AI Lập"
                        stroke="#006b5f"
                        fill="#71f8e4"
                        fillOpacity={0.35}
                        strokeWidth={2.5}
                      />
                      <Area
                        type="monotone"
                        dataKey="lich_trinh_thu_cong"
                        name="Thủ công"
                        stroke="#f59e0b"
                        fill="#fde68a"
                        fillOpacity={0.35}
                        strokeWidth={2}
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="mt-4 px-3.5 py-2.5 rounded-xl bg-surface-soft flex items-center justify-between text-xs">
                <span className="text-ink-muted">Tổng lịch trình trong kỳ lọc</span>
                <span className="font-bold text-brand">
                  {totalPeriodTrips} lịch trình ({overview.lich_trinh_ai || 0} AI / {overview.lich_trinh_thu_cong || 0} Thủ công)
                </span>
              </div>
            </div>
          </div>

          {/* Section 8: Lịch trình và hoạt động gần đây của hệ thống */}
          <div className="bg-white rounded-2xl border border-slate-100 shadow-xs overflow-hidden">
            <div className="p-5 sm:p-6 border-b border-slate-100 flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <h2 className="text-base sm:text-lg font-bold text-ink flex items-center gap-2">
                  <History className="w-5 h-5 text-brand" />
                  <span>Lịch trình và hoạt động gần đây của hệ thống</span>
                </h2>
                <p className="text-xs text-ink-muted mt-0.5">
                  Giám sát các thao tác tạo mới lịch trình trên toàn hệ thống
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <div className="relative">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchTerm}
                    onChange={(e) => {
                      setSearchTerm(e.target.value);
                      setCurrentPage(1);
                    }}
                    placeholder="Tìm theo mã hoặc khách hàng"
                    className="pl-9 pr-4 py-2 text-xs bg-surface-soft rounded-full text-ink focus:bg-white focus:outline-none focus:ring-1 focus:ring-brand w-56"
                  />
                </div>

                <div className="inline-flex bg-surface-soft p-1 rounded-full text-xs font-semibold">
                  {[
                    { id: 'all', label: 'Tất cả' },
                    { id: 'ai', label: 'AI Lập' },
                    { id: 'thu_cong', label: 'Thủ công' },
                  ].map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => {
                        setSourceFilter(opt.id);
                        setCurrentPage(1);
                      }}
                      className={`px-3 py-1 rounded-full transition cursor-pointer ${
                        sourceFilter === opt.id ? 'bg-white text-brand shadow-2xs' : 'text-ink-muted'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-surface-soft/70 text-[11px] font-bold uppercase tracking-wider text-ink-muted border-b border-slate-100">
                    <th className="py-3.5 px-5">Mã hành trình</th>
                    <th className="py-3.5 px-4">Khách hàng</th>
                    <th className="py-3.5 px-4">Điểm đến chính</th>
                    <th className="py-3.5 px-4">Thời gian tạo</th>
                    <th className="py-3.5 px-4">Phương thức</th>
                    <th className="py-3.5 px-4">Ngân sách</th>
                    <th className="py-3.5 px-5 text-right">Trạng thái</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs sm:text-sm">
                  {paginatedTrips.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-12 text-center text-xs text-ink-muted">
                        Không có lịch trình nào khớp điều kiện lọc.
                      </td>
                    </tr>
                  ) : (
                    paginatedTrips.map((item) => {
                      const statusCfg = STATUS_BADGE[item.trang_thai] || STATUS_BADGE.dang_dien_ra;
                      const isAi = item.nguon_tao === 'ai';
                      return (
                        <tr key={item.id} className="hover:bg-surface-soft/40 transition">
                          <td className="py-3.5 px-5 font-bold text-brand whitespace-nowrap">
                            {item.ma_hanh_trinh}
                          </td>
                          <td className="py-3.5 px-4">
                            <div className="flex items-center gap-2.5">
                              <div className="w-8 h-8 rounded-full bg-surface-tint text-brand text-xs font-bold flex items-center justify-center shrink-0">
                                {getInitials(item.khach_hang?.ho_ten)}
                              </div>
                              <div className="min-w-0">
                                <p className="font-semibold text-ink truncate max-w-[160px]">
                                  {item.khach_hang?.ho_ten}
                                </p>
                                <p className="text-[11px] text-ink-muted truncate max-w-[160px]">
                                  {item.khach_hang?.email}
                                </p>
                              </div>
                            </div>
                          </td>
                          <td className="py-3.5 px-4 font-medium text-ink max-w-[220px] truncate">
                            {item.ten_lich_trinh}
                          </td>
                          <td className="py-3.5 px-4 text-xs text-ink-muted whitespace-nowrap">
                            {formatTimeAgo(item.created_at)}
                          </td>
                          <td className="py-3.5 px-4 whitespace-nowrap">
                            <span
                              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold ${
                                isAi
                                  ? 'bg-surface-tint text-brand'
                                  : 'bg-surface-soft text-ink-muted'
                              }`}
                            >
                              {isAi ? 'AI Lập' : 'Thủ công'}
                            </span>
                          </td>
                          <td className="py-3.5 px-4 font-bold text-ink whitespace-nowrap">
                            {(item.ngan_sach || 0).toLocaleString('vi-VN')} đ
                          </td>
                          <td className="py-3.5 px-5 text-right whitespace-nowrap">
                            <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold ${statusCfg.cls}`}>
                              <span className="w-1.5 h-1.5 rounded-full bg-current" />
                              {statusCfg.label}
                            </span>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            {filteredRecentTrips.length > 0 && (
              <div className="px-5 py-3.5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3 text-xs text-ink-muted">
                <span>
                  Hiển thị {(currentPage - 1) * ITEMS_PER_PAGE + 1}–
                  {Math.min(currentPage * ITEMS_PER_PAGE, filteredRecentTrips.length)} trên tổng số{' '}
                  <strong className="text-ink">{filteredRecentTrips.length}</strong> lịch trình
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={currentPage === 1}
                    onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                    className="w-8 h-8 rounded-full bg-surface-soft hover:bg-surface-muted flex items-center justify-center disabled:opacity-40 cursor-pointer"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <span className="px-3 py-1 rounded-full bg-brand text-white font-bold">
                    {currentPage} / {totalPages}
                  </span>
                  <button
                    type="button"
                    disabled={currentPage === totalPages}
                    onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                    className="w-8 h-8 rounded-full bg-surface-soft hover:bg-surface-muted flex items-center justify-center disabled:opacity-40 cursor-pointer"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
