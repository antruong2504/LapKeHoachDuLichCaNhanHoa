import React, { useState, useEffect } from 'react';
import adminService from '../../services/adminService';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend
} from 'recharts';
import {
  Users,
  MapPin,
  Calendar,
  BookOpen,
  Star,
  TrendingUp,
  Filter,
  Loader2,
  Printer,
  RefreshCw,
} from 'lucide-react';

const STAR_COLORS = ['#006b5f', '#10B981', '#F59E0B', '#F97316', '#EF4444'];

export default function AdminDashboardPage() {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  const fetchStats = async (start = startDate, end = endDate) => {
    setLoading(true);
    try {
      const params = {};
      if (start) params.start_date = start;
      if (end) params.end_date = end;

      const res = await adminService.getDashboardStats(params);
      if (res.success && res.data) {
        setStats(res.data);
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
    fetchStats(startDate, endDate);
  };

  const handleQuickPreset = (days) => {
    if (!days) {
      setStartDate('');
      setEndDate('');
      fetchStats('', '');
      return;
    }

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
        <form onSubmit={handleApplyFilter} className="flex flex-wrap items-center gap-2.5">
          <span className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-surface-soft text-ink-muted text-xs sm:text-sm font-medium">
            <Calendar className="w-4 h-4 text-brand" />
            <span>Khoảng thời gian:</span>
          </span>

          <button
            type="button"
            onClick={() => handleQuickPreset(7)}
            className="px-3.5 py-2 rounded-full text-xs font-semibold bg-surface-soft hover:bg-surface-muted hover:text-brand text-ink transition cursor-pointer"
          >
            7 ngày
          </button>
          <button
            type="button"
            onClick={() => handleQuickPreset(30)}
            className="px-3.5 py-2 rounded-full text-xs font-semibold bg-surface-soft hover:bg-surface-muted hover:text-brand text-ink transition cursor-pointer"
          >
            30 ngày
          </button>
          <button
            type="button"
            onClick={() => handleQuickPreset(null)}
            className="px-3.5 py-2 rounded-full text-xs font-semibold bg-surface-soft hover:bg-surface-muted hover:text-brand text-ink transition cursor-pointer"
          >
            Tất cả
          </button>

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
            className="px-5 py-2 rounded-full bg-brand-light hover:bg-brand text-[#00423b] hover:text-white text-xs sm:text-sm font-semibold transition flex items-center gap-1.5 cursor-pointer shadow-2xs"
          >
            <Filter className="w-3.5 h-3.5" />
            <span>Áp dụng</span>
          </button>
        </form>

        <div className="flex items-center gap-2 shrink-0 self-end xl:self-auto">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white border border-slate-200/80 hover:border-brand text-ink-muted hover:text-brand text-xs sm:text-sm font-semibold transition shadow-2xs cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            <span>Xuất báo cáo PDF/Excel</span>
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
          {/* KPI Stat Cards Row (Stitch UI_26) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
            {/* Stat 1: Khách hàng */}
            <div className="bg-white p-4 rounded-2xl border border-slate-100 shadow-xs flex flex-col justify-between gap-4">
              <div className="flex items-center justify-between">
                <div className="w-10 h-10 rounded-xl bg-brand-light/20 text-brand flex items-center justify-center">
                  <Users className="w-5 h-5" />
                </div>
                <span className="px-2.5 py-0.5 rounded-full bg-[#ecfdf5] text-[#059669] text-xs font-semibold">
                  +{overview.nguoi_dung_trong_ky || 0} kỳ này
                </span>
              </div>
              <div>
                <p className="text-xs text-ink-muted">Khách hàng</p>
                <p className="text-2xl font-bold text-ink tracking-tight mt-0.5">
                  {(overview.tong_nguoi_dung || 0).toLocaleString('vi-VN')}
                </p>
                <p className="text-[11px] text-ink-muted mt-0.5">Tổng tài khoản hệ thống</p>
              </div>
            </div>

            {/* Stat 2: Địa điểm du lịch */}
            <div className="bg-white p-4 rounded-2xl border border-slate-100 shadow-xs flex flex-col justify-between gap-4">
              <div className="flex items-center justify-between">
                <div className="w-10 h-10 rounded-xl bg-accent-soft text-[#775a00] flex items-center justify-center">
                  <MapPin className="w-5 h-5" />
                </div>
                <span className="px-2.5 py-0.5 rounded-full bg-[#fffbeb] text-[#b45309] text-xs font-semibold">
                  Công khai
                </span>
              </div>
              <div>
                <p className="text-xs text-ink-muted">Địa điểm du lịch</p>
                <p className="text-2xl font-bold text-ink tracking-tight mt-0.5">
                  {(overview.tong_dia_diem || 0).toLocaleString('vi-VN')}
                </p>
                <p className="text-[11px] text-ink-muted mt-0.5">Đang hiển thị toàn quốc</p>
              </div>
            </div>

            {/* Stat 3: Lịch trình tạo */}
            <div className="bg-white p-4 rounded-2xl border border-slate-100 shadow-xs flex flex-col justify-between gap-4">
              <div className="flex items-center justify-between">
                <div className="w-10 h-10 rounded-xl bg-[#dae2fd] text-indigo-700 flex items-center justify-center">
                  <Calendar className="w-5 h-5" />
                </div>
                <span className="px-2.5 py-0.5 rounded-full bg-[#f0fdfa] text-brand text-xs font-semibold">
                  AI: {overview.lich_trinh_ai || 0}
                </span>
              </div>
              <div>
                <p className="text-xs text-ink-muted">Lịch trình tạo</p>
                <p className="text-2xl font-bold text-ink tracking-tight mt-0.5">
                  {(overview.tong_lich_trinh || 0).toLocaleString('vi-VN')}
                </p>
                <p className="text-[11px] text-ink-muted mt-0.5">
                  Thủ công: {overview.lich_trinh_thu_cong || 0} chuyến
                </p>
              </div>
            </div>

            {/* Stat 4: Cẩm nang du lịch */}
            <div className="bg-white p-4 rounded-2xl border border-slate-100 shadow-xs flex flex-col justify-between gap-4">
              <div className="flex items-center justify-between">
                <div className="w-10 h-10 rounded-xl bg-surface-tint text-brand flex items-center justify-center">
                  <BookOpen className="w-5 h-5" />
                </div>
                <span className="px-2.5 py-0.5 rounded-full bg-brand/10 text-brand text-xs font-semibold">
                  Đã xuất bản
                </span>
              </div>
              <div>
                <p className="text-xs text-ink-muted">Cẩm nang du lịch</p>
                <p className="text-2xl font-bold text-ink tracking-tight mt-0.5">
                  {(overview.tong_cam_nang || 0).toLocaleString('vi-VN')}
                </p>
                <p className="text-[11px] text-ink-muted mt-0.5">Bài viết cộng đồng</p>
              </div>
            </div>

            {/* Stat 5: Đánh giá */}
            <div className="bg-white p-4 rounded-2xl border border-slate-100 shadow-xs flex flex-col justify-between gap-4">
              <div className="flex items-center justify-between">
                <div className="w-10 h-10 rounded-xl bg-[#fef3c7] text-[#92400e] flex items-center justify-center">
                  <Star className="w-5 h-5 fill-current" />
                </div>
                <span className="px-2.5 py-0.5 rounded-full bg-[#fffbeb] text-[#92400e] text-xs font-semibold">
                  {overview.diem_danh_gia_tb_he_thong || 0}★
                </span>
              </div>
              <div>
                <p className="text-xs text-ink-muted">Đánh giá cộng đồng</p>
                <p className="text-2xl font-bold text-ink tracking-tight mt-0.5">
                  {(overview.tong_danh_gia || 0).toLocaleString('vi-VN')}
                </p>
                <p className="text-[11px] text-ink-muted mt-0.5">Lượt đánh giá xác thực</p>
              </div>
            </div>
          </div>

          {/* Analytical Charts Grid (Stitch UI_26) */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* 1. Biểu đồ Tăng trưởng người dùng & lịch trình */}
            <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-xs lg:col-span-2">
              <div className="flex flex-wrap items-start justify-between gap-4 mb-5">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-brand-light" />
                    <h2 className="text-lg font-semibold text-ink">
                      Tăng trưởng người dùng &amp; lịch trình mới
                    </h2>
                  </div>
                  <p className="text-xs text-ink-muted mt-0.5 pl-4.5">
                    Theo dõi số lượng đăng ký mới và lịch trình được tạo theo ngày
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-xl font-bold text-brand">
                    +{overview.nguoi_dung_trong_ky || 0}
                  </p>
                  <p className="text-xs text-ink-muted">người dùng trong kỳ</p>
                </div>
              </div>
              <div className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={charts.tang_truong_nguoi_dung || []}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="ngay" tick={{ fontSize: 12 }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                    <Tooltip />
                    <Legend />
                    <Area
                      type="monotone"
                      dataKey="nguoi_dung_moi"
                      name="Người dùng mới"
                      stroke="#006b5f"
                      fill="#71f8e4"
                      fillOpacity={0.35}
                      strokeWidth={2}
                    />
                    <Area
                      type="monotone"
                      dataKey="lich_trinh_moi"
                      name="Lịch trình mới"
                      stroke="#6366F1"
                      fill="#C7D2FE"
                      strokeWidth={2}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* 2. Biểu đồ Lịch trình theo tỉnh thành */}
            <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-xs">
              <div className="flex items-start justify-between gap-3 mb-5">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-brand" />
                    <h2 className="text-lg font-semibold text-ink">
                      Lịch trình theo tỉnh / thành phố
                    </h2>
                  </div>
                  <p className="text-xs text-ink-muted mt-0.5 pl-4.5">
                    Phân bố điểm đến được lập kế hoạch nhiều nhất
                  </p>
                </div>
                <TrendingUp className="w-5 h-5 text-brand shrink-0" />
              </div>
              <div className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={charts.lich_trinh_theo_tinh_thanh || []}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="tinh_thanh" tick={{ fontSize: 11 }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                    <Tooltip />
                    <Bar
                      dataKey="so_lich_trinh"
                      name="Số lịch trình"
                      fill="#006b5f"
                      radius={[8, 8, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* 3. Biểu đồ Phân bố đánh giá 1-5 sao */}
            <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-xs">
              <div className="flex items-start justify-between gap-3 mb-5">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-accent" />
                    <h2 className="text-lg font-semibold text-ink">
                      Phân bố đánh giá cộng đồng (1–5 sao)
                    </h2>
                  </div>
                  <p className="text-xs text-ink-muted mt-0.5 pl-4.5">
                    Tỷ lệ mức độ hài lòng của du khách trên toàn hệ thống
                  </p>
                </div>
                <span className="px-2.5 py-1 rounded-full bg-[#fffbeb] text-[#92400e] text-xs font-bold shrink-0">
                  {overview.diem_danh_gia_tb_he_thong || 0} / 5 ★
                </span>
              </div>
              <div className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={charts.phan_bo_danh_gia || []}
                      dataKey="so_luong"
                      nameKey="nhan"
                      cx="50%"
                      cy="50%"
                      innerRadius={55}
                      outerRadius={95}
                      paddingAngle={3}
                      label
                    >
                      {(charts.phan_bo_danh_gia || []).map((entry, idx) => (
                        <Cell key={`cell-${idx}`} fill={STAR_COLORS[idx % STAR_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip />
                    <Legend />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
