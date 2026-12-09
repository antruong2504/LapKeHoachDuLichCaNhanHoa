import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import adminService from '../../services/adminService';
import { toast } from '../../utils/toast';
import {
  Star,
  Search,
  Eye,
  Trash2,
  ShieldAlert,
  CheckCircle2,
  Loader2,
  X,
  ChevronLeft,
  ChevronRight,
  MessageSquare,
  RefreshCw,
  Download,
  MapPin,
  AlertTriangle,
  ShieldCheck,
  Clock,
  ExternalLink,
  Image as ImageIcon,
} from 'lucide-react';

const QUICK_REVIEW_DELETE_REASONS = [
  'Ngôn từ thiếu chuẩn mực, xúc phạm',
  'Đánh giá spam hoặc quảng cáo trá hình',
  'Nội dung không liên quan tới địa điểm du lịch',
];

export default function AdminReviewsPage() {
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [starFilter, setStarFilter] = useState('');
  const [sortBy, setSortBy] = useState('newest'); // 'newest' | 'lowest' | 'highest'
  const [searchTerm, setSearchTerm] = useState('');
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ total: 0, totalPages: 1 });

  // Modal Xem chi tiết (UI_38)
  const [viewingReview, setViewingReview] = useState(null);

  // Modal Xóa bắt buộc lý do (UI_39)
  const [deletingReview, setDeletingReview] = useState(null);
  const [deleteReason, setDeleteReason] = useState('');
  const [deleteError, setDeleteError] = useState('');
  const [isDeleting, setIsDeleting] = useState(false);

  const handleExportCsv = () => {
    if (reviews.length === 0) {
      toast.info('Không có dữ liệu đánh giá để xuất.');
      return;
    }
    const headers = ['ID', 'Khach hang', 'Email', 'Dia diem', 'So sao', 'Noi dung', 'Thoi gian'];
    const rows = reviews.map((r) => [
      `#RV-${r.id}`,
      `"${(r.tai_khoan?.ho_ten || '').replace(/"/g, '""')}"`,
      r.tai_khoan?.email || '',
      `"${(r.dia_diem?.ten_dia_diem || '').replace(/"/g, '""')}"`,
      r.so_sao || 0,
      `"${(r.noi_dung || '').replace(/"/g, '""')}"`,
      r.created_at_vn || new Date(r.created_at).toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' }),
    ]);
    const csv = '\uFEFF' + [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `tripmate-danh-gia-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    toast.success('Đã xuất danh sách đánh giá (.CSV)');
  };

  const fetchReviews = async (targetPage = page, stars = starFilter, keyword = searchTerm) => {
    setLoading(true);
    try {
      const res = await adminService.getReviews({
        page: targetPage,
        limit: 10,
        ...(stars ? { so_sao: stars } : {}),
        ...(keyword.trim() ? { search: keyword.trim() } : {}),
      });
      if (res.success) {
        setReviews(res.data || []);
        setPagination(res.pagination || { total: 0, totalPages: 1 });
      }
    } catch (err) {
      console.error('Lỗi tải danh sách đánh giá:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReviews(page, starFilter, searchTerm);
  }, [page, starFilter]);

  const handleSearch = (e) => {
    e.preventDefault();
    setPage(1);
    fetchReviews(1, starFilter, searchTerm);
  };

  const handleConfirmDelete = async (e) => {
    e.preventDefault();
    setDeleteError('');

    if (!deleteReason.trim()) {
      setDeleteError('Bắt buộc phải nhập lý do xóa đánh giá.');
      return;
    }

    setIsDeleting(true);
    try {
      const res = await adminService.deleteReview(deletingReview.id, deleteReason.trim());
      if (res.success) {
        const nextPage = reviews.length === 1 && page > 1 ? page - 1 : page;
        setDeletingReview(null);
        toast.success('Đã xóa đánh giá và cập nhật lại điểm trung bình.');
        await fetchReviews(nextPage, starFilter, searchTerm);
      } else {
        throw new Error(res.message || 'Xóa đánh giá thất bại');
      }
    } catch (err) {
      setDeleteError(err.message || 'Có lỗi xảy ra khi xóa đánh giá.');
    } finally {
      setIsDeleting(false);
    }
  };

  const avgStars =
    reviews.length > 0
      ? (reviews.reduce((sum, r) => sum + Number(r.so_sao || 0), 0) / reviews.length).toFixed(1)
      : '0.0';
  const positiveCount = reviews.filter((r) => Number(r.so_sao) >= 4).length;
  const lowCount = reviews.filter((r) => Number(r.so_sao) <= 2).length;

  return (
    <div className="space-y-6">
      {/* Breadcrumbs & Header Block (Stitch UI_37) */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="space-y-1.5">
          <div className="flex items-center gap-1.5 text-xs text-ink-muted">
            <span>TripMate</span>
            <span>›</span>
            <span>Quản Trị Viên</span>
            <span>›</span>
            <span>Quản trị nội dung</span>
            <span>›</span>
            <span className="font-semibold text-brand">Quản lý đánh giá</span>
          </div>
          <h1 className="text-2xl sm:text-[28px] font-bold text-ink tracking-tight">
            Quản lý đánh giá &amp; phản hồi
          </h1>
          <p className="text-sm text-ink-muted max-w-2xl">
            Kiểm duyệt, theo dõi và xử lý các đánh giá từ khách hàng về các địa điểm du lịch trên toàn hệ thống TripMate.
          </p>
        </div>

        <button
          type="button"
          onClick={handleExportCsv}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-white border border-slate-200 hover:border-brand text-ink text-xs sm:text-sm font-semibold shadow-2xs transition cursor-pointer self-start md:self-auto shrink-0"
        >
          <Download className="w-4 h-4 text-brand" />
          <span>Xuất dữ liệu (.CSV)</span>
        </button>
      </div>

      {/* 4 KPI Metrics Bento Grid (Stitch UI_37) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="relative overflow-hidden bg-white rounded-xl p-4 shadow-xs border border-slate-100 flex flex-col justify-between gap-4">
          <div className="pointer-events-none absolute -top-8 -right-8 w-28 h-28 rounded-full bg-brand/5 blur-2xl" />
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
              TỔNG ĐÁNH GIÁ
            </span>
            <div className="w-9 h-9 rounded-full bg-brand/10 text-brand flex items-center justify-center shrink-0">
              <MessageSquare className="w-4 h-4" />
            </div>
          </div>
          <div>
            <p className="text-3xl font-bold text-ink">{pagination.total}</p>
            <p className="text-xs text-ink-muted mt-1">Đánh giá trên toàn hệ thống</p>
          </div>
        </div>

        <div className="relative overflow-hidden bg-white rounded-xl p-4 shadow-xs border border-slate-100 flex flex-col justify-between gap-4">
          <div className="pointer-events-none absolute -top-8 -right-8 w-28 h-28 rounded-full bg-accent/15 blur-2xl" />
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
              ĐIỂM TRUNG BÌNH
            </span>
            <div className="w-9 h-9 rounded-full bg-accent/20 text-[#775a00] flex items-center justify-center shrink-0">
              <Star className="w-4 h-4 fill-accent text-accent" />
            </div>
          </div>
          <div>
            <p className="text-3xl font-bold text-ink">
              {avgStars} <span className="text-base font-semibold text-ink-muted">/ 5.0</span>
            </p>
            <p className="text-xs text-[#775a00] font-medium mt-1">Tính trên trang hiện tại</p>
          </div>
        </div>

        <div className="bg-white rounded-xl p-4 shadow-xs border border-slate-100 flex flex-col justify-between gap-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
              ĐÁNH GIÁ 4–5 SAO
            </span>
            <div className="w-9 h-9 rounded-full bg-brand-glow/30 text-brand flex items-center justify-center shrink-0">
              <CheckCircle2 className="w-4 h-4" />
            </div>
          </div>
          <div>
            <div className="flex items-center gap-2">
              <p className="text-3xl font-bold text-ink">{positiveCount}</p>
              <span className="px-2 py-0.5 rounded-full bg-brand-glow/30 text-[#005048] text-xs font-semibold">
                Tích cực
              </span>
            </div>
            <p className="text-xs text-ink-muted mt-1">Phản hồi trải nghiệm tốt</p>
          </div>
        </div>

        <div className="bg-white rounded-xl p-4 shadow-xs border border-slate-100 flex flex-col justify-between gap-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
              ĐÁNH GIÁ 1–2 SAO
            </span>
            <div className="w-9 h-9 rounded-full bg-danger-soft text-danger flex items-center justify-center shrink-0">
              <ShieldAlert className="w-4 h-4" />
            </div>
          </div>
          <div>
            <div className="flex items-center gap-2">
              <p className="text-3xl font-bold text-danger">{lowCount}</p>
              <span className="px-2 py-0.5 rounded-full bg-danger/10 text-danger text-xs font-semibold">
                Cần xem xét
              </span>
            </div>
            <p className="text-xs text-danger mt-1">Theo dõi kiểm duyệt nội dung</p>
          </div>
        </div>
      </div>

      {/* Search & Filter Controls (Stitch UI_37) */}
      <div className="bg-white p-4 rounded-xl border border-slate-100 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-3">
        <form onSubmit={handleSearch} className="flex items-center gap-2 flex-1 max-w-md">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-ink-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Tìm theo tên khách hàng, địa điểm..."
              className="w-full h-11 pl-10 pr-4 text-sm bg-surface-soft border border-transparent focus:border-brand/30 focus:bg-white rounded-xl text-ink placeholder:text-ink-muted focus:outline-none transition"
            />
          </div>
          <button
            type="submit"
            className="h-11 px-5 rounded-xl bg-brand hover:bg-brand-hover text-white text-sm font-semibold transition cursor-pointer shrink-0 inline-flex items-center gap-1.5"
          >
            <Search className="w-4 h-4" />
            <span>Tìm</span>
          </button>
        </form>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={starFilter}
            onChange={(e) => {
              setPage(1);
              setStarFilter(e.target.value);
            }}
            className="h-11 px-4 text-sm bg-surface-soft rounded-xl text-ink focus:outline-none font-medium cursor-pointer"
          >
            <option value="">Tất cả số sao (1★ - 5★)</option>
            {[5, 4, 3, 2, 1].map((s) => (
              <option key={s} value={s}>
                {s} sao
              </option>
            ))}
          </select>

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
            className="h-11 px-4 text-sm bg-surface-soft rounded-xl text-ink focus:outline-none font-medium cursor-pointer"
          >
            <option value="newest">Mới nhất trước</option>
            <option value="lowest">Số sao thấp nhất trước</option>
            <option value="highest">Số sao cao nhất trước</option>
          </select>

          <button
            type="button"
            onClick={() => fetchReviews(page, starFilter, searchTerm)}
            title="Làm mới danh sách"
            className="w-11 h-11 rounded-xl bg-surface-tint hover:bg-brand text-brand hover:text-white flex items-center justify-center transition cursor-pointer shrink-0"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Reviews List & Table Shell (Stitch UI_37) */}
      <div className="bg-white rounded-xl border border-slate-100 shadow-xs overflow-hidden">
        {/* Quick Star Tabs Header */}
        <div className="bg-surface-soft/40 px-4 pt-2 flex items-center gap-1 overflow-x-auto border-b border-slate-100">
          {[
            { value: '', label: 'Tất cả' },
            { value: '5', label: '5 ★' },
            { value: '4', label: '4 ★' },
            { value: '3', label: '3 ★' },
            { value: '2', label: '2 ★' },
            { value: '1', label: '1 ★' },
          ].map((tab) => {
            const active = starFilter.toString() === tab.value;
            return (
              <button
                key={tab.label}
                type="button"
                onClick={() => {
                  setPage(1);
                  setStarFilter(tab.value);
                }}
                className={`px-4 py-2.5 text-xs sm:text-sm font-semibold rounded-t-xl transition shrink-0 cursor-pointer ${
                  active
                    ? 'bg-white text-brand shadow-xs'
                    : 'text-ink-muted hover:text-ink'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {loading ? (
          <div className="py-16 text-center">
            <Loader2 className="w-8 h-8 text-brand animate-spin mx-auto mb-2" />
            <p className="text-xs text-ink-muted">Đang tải danh sách đánh giá...</p>
          </div>
        ) : reviews.length === 0 ? (
          <div className="py-16 text-center text-sm text-slate-400">
            Không có đánh giá nào phù hợp.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-surface-soft text-xs font-semibold uppercase tracking-wider text-ink-muted">
                  <th className="py-4 px-5">Khách hàng</th>
                  <th className="py-4 px-4">Địa điểm</th>
                  <th className="py-4 px-4">Số sao</th>
                  <th className="py-4 px-4">Nội dung nhận xét</th>
                  <th className="py-4 px-4">Thời gian</th>
                  <th className="py-4 px-5 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {[...reviews]
                  .sort((a, b) => {
                    if (sortBy === 'lowest') return Number(a.so_sao || 0) - Number(b.so_sao || 0);
                    if (sortBy === 'highest') return Number(b.so_sao || 0) - Number(a.so_sao || 0);
                    return 0;
                  })
                  .map((r) => (
                  <tr key={r.id} className="hover:bg-surface transition">
                    <td className="py-4 px-5">
                      <p className="font-semibold text-ink text-sm">
                        {r.tai_khoan?.ho_ten || 'Người dùng'}
                      </p>
                      <p className="text-xs text-ink-muted">{r.tai_khoan?.email}</p>
                    </td>

                    <td className="py-4 px-4 font-semibold text-brand max-w-[210px] truncate">
                      {r.dia_diem?.ten_dia_diem || 'Địa điểm du lịch'}
                    </td>

                    <td className="py-4 px-4">
                      <div className="inline-flex items-center gap-0.5 text-accent">
                        {Array.from({ length: 5 }).map((_, idx) => (
                          <Star
                            key={idx}
                            className={`w-3.5 h-3.5 ${
                              idx < r.so_sao ? 'fill-current' : 'text-slate-200'
                            }`}
                          />
                        ))}
                      </div>
                    </td>

                    <td className="py-4 px-4 text-xs sm:text-sm text-ink-muted max-w-xs truncate">
                      {r.noi_dung}
                    </td>

                    <td className="py-4 px-4 text-xs text-ink-muted whitespace-nowrap">
                      {r.created_at_vn}
                    </td>

                    <td className="py-4 px-5 text-right">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setViewingReview(r)}
                          className="w-9 h-9 rounded-full bg-surface-soft hover:bg-brand text-brand hover:text-white flex items-center justify-center transition cursor-pointer"
                          title="Xem chi tiết"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setDeletingReview(r);
                            setDeleteReason('');
                            setDeleteError('');
                          }}
                          className="w-9 h-9 rounded-full bg-danger-soft/50 hover:bg-danger text-danger hover:text-white flex items-center justify-center transition cursor-pointer"
                          title="Xóa đánh giá"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination */}
        {pagination.totalPages > 1 && (
          <div className="px-5 py-3.5 bg-surface border-t border-slate-100 flex items-center justify-between text-xs text-ink-muted">
            <span>
              Trang {page} / {pagination.totalPages} (Tổng {pagination.total} đánh giá)
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => p - 1)}
                className="w-8 h-8 rounded-full bg-white border border-slate-200 disabled:opacity-40 hover:border-brand flex items-center justify-center cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                disabled={page >= pagination.totalPages}
                onClick={() => setPage((p) => p + 1)}
                className="w-8 h-8 rounded-full bg-white border border-slate-200 disabled:opacity-40 hover:border-brand flex items-center justify-center cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* MODAL XEM CHI TIẾT ĐÁNH GIÁ (UI_38) */}
      {viewingReview && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setViewingReview(null)}
        >
          <div
            className="bg-white rounded-3xl max-w-2xl w-full p-6 sm:p-7 shadow-2xl border border-slate-100 space-y-5 max-h-[90vh] overflow-y-auto animate-in fade-in zoom-in-95 duration-150"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="flex items-start justify-between gap-3 pb-4 border-b border-slate-100">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="px-2.5 py-0.5 rounded-full bg-surface-tint text-brand text-[11px] font-bold">
                    Hiển thị công khai
                  </span>
                  <span className="px-2.5 py-0.5 rounded-full bg-surface-soft text-ink-muted text-[11px] font-mono font-semibold">
                    #RV-{viewingReview.id}
                  </span>
                </div>
                <h3 className="text-lg font-extrabold text-ink">Chi tiết đánh giá khách hàng</h3>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const rv = viewingReview;
                    setViewingReview(null);
                    setDeletingReview(rv);
                    setDeleteReason('');
                    setDeleteError('');
                  }}
                  className="px-3.5 py-1.5 rounded-full bg-red-50 hover:bg-red-600 text-red-700 hover:text-white text-xs font-bold inline-flex items-center gap-1.5 transition cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Xóa đánh giá</span>
                </button>
                <button
                  type="button"
                  onClick={() => setViewingReview(null)}
                  className="w-8 h-8 rounded-full bg-surface-soft text-ink-muted hover:text-ink flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Reviewer & Destination */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="p-3.5 rounded-2xl bg-surface-soft flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-brand text-white text-xs font-bold flex items-center justify-center shrink-0">
                  {(viewingReview.tai_khoan?.ho_ten || 'ND').slice(0, 2).toUpperCase()}
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-bold text-ink truncate">
                    {viewingReview.tai_khoan?.ho_ten || 'Người dùng'}
                  </p>
                  <p className="text-xs text-ink-muted truncate">{viewingReview.tai_khoan?.email}</p>
                </div>
              </div>

              <div className="p-3.5 rounded-2xl bg-surface-soft flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-[11px] text-ink-muted">Địa điểm đánh giá</p>
                  <p className="text-sm font-bold text-brand truncate">
                    {viewingReview.dia_diem?.ten_dia_diem || 'Địa điểm'}
                  </p>
                </div>
                {viewingReview.dia_diem?.id && (
                  <Link
                    to={`/destinations/${viewingReview.dia_diem.id}`}
                    target="_blank"
                    className="w-8 h-8 rounded-full bg-white text-brand hover:bg-brand hover:text-white flex items-center justify-center shrink-0 transition"
                    title="Xem trang địa điểm"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                  </Link>
                )}
              </div>
            </div>

            {/* Star Rating & Content */}
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-50 text-amber-800 text-xs font-bold">
                  {[1, 2, 3, 4, 5].map((s) => (
                    <Star
                      key={s}
                      className={`w-3.5 h-3.5 ${
                        s <= Number(viewingReview.so_sao || 0)
                          ? 'fill-amber-400 text-amber-500'
                          : 'text-slate-300'
                      }`}
                    />
                  ))}
                  <span className="ml-1">{Number(viewingReview.so_sao || 0).toFixed(1)} / 5.0</span>
                </div>

                <span className="inline-flex items-center gap-1.5 text-xs text-ink-muted">
                  <Clock className="w-3.5 h-3.5 text-brand" />
                  {viewingReview.created_at_vn ||
                    new Date(viewingReview.created_at).toLocaleString('vi-VN', {
                      timeZone: 'Asia/Ho_Chi_Minh',
                    })}
                </span>
              </div>

              <div className="p-4 rounded-2xl bg-surface-soft text-sm text-ink leading-relaxed italic border border-slate-100">
                "{viewingReview.noi_dung}"
              </div>
            </div>

            {/* Attached Images */}
            {Array.isArray(viewingReview.hinh_anhs) && viewingReview.hinh_anhs.length > 0 && (
              <div className="space-y-2">
                <p className="text-xs font-bold text-ink flex items-center gap-1.5">
                  <ImageIcon className="w-4 h-4 text-brand" />
                  <span>Hình ảnh đính kèm ({viewingReview.hinh_anhs.length})</span>
                </p>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                  {viewingReview.hinh_anhs.map((img, idx) => (
                    <a
                      key={idx}
                      href={img.duong_dan || img}
                      target="_blank"
                      rel="noreferrer"
                      className="block h-28 rounded-xl overflow-hidden border border-slate-100"
                    >
                      <img
                        src={img.duong_dan || img}
                        alt={`Ảnh đánh giá ${idx + 1}`}
                        className="w-full h-full object-cover"
                      />
                    </a>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* MODAL XÓA ĐÁNH GIÁ BẮT BUỘC NHẬP LÝ DO (UI_38 / UI_39) */}
      {deletingReview && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-slate-100 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <div className="w-11 h-11 rounded-full bg-red-50 text-danger flex items-center justify-center shrink-0">
                  <ShieldAlert className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-lg font-extrabold text-ink">
                    Xử Lý &amp; Kiểm Duyệt Đánh Giá
                  </h3>
                  <p className="text-xs text-ink-muted mt-0.5">
                    Thực hiện kiểm duyệt theo bộ tiêu chuẩn cộng đồng TripMate Vietnam
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={isDeleting}
                onClick={() => setDeletingReview(null)}
                className="w-8 h-8 rounded-full bg-surface-soft text-ink-muted hover:text-ink flex items-center justify-center shrink-0 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Review Preview Card */}
            <div className="mt-4 p-3.5 rounded-2xl bg-surface-soft space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-sm font-bold text-ink truncate">
                    {deletingReview.tai_khoan?.ho_ten || 'Người dùng'}{' '}
                    <span className="text-xs font-normal text-ink-muted">
                      • {deletingReview.tai_khoan?.email}
                    </span>
                  </p>
                  <div className="flex flex-wrap items-center gap-2 mt-1 text-xs">
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 font-bold">
                      <Star className="w-3 h-3 fill-amber-400 text-amber-500" />
                      {Number(deletingReview.so_sao || 0).toFixed(1)}
                    </span>
                    <span className="inline-flex items-center gap-1 text-brand font-semibold truncate">
                      <MapPin className="w-3 h-3 shrink-0" />
                      {deletingReview.dia_diem?.ten_dia_diem || 'Địa điểm'}
                    </span>
                  </div>
                </div>
              </div>

              <div className="p-3 rounded-xl bg-white text-xs italic text-ink leading-relaxed border border-slate-100">
                "{deletingReview.noi_dung}"
              </div>
            </div>

            <div className="mt-3 p-3 rounded-xl bg-red-50 border border-red-100 text-xs text-red-700 leading-relaxed flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
              <p>
                Hành động <strong>không thể hoàn tác</strong>: xóa đánh giá vi phạm khỏi hệ thống, tính lại điểm trung bình địa điểm và gửi thông báo lý do tới tác giả.
              </p>
            </div>

            <form onSubmit={handleConfirmDelete} className="mt-4 space-y-4">
              {deleteError && (
                <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-medium">
                  {deleteError}
                </div>
              )}

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-ink-muted mb-2">
                  Lý do kiểm duyệt vi phạm (Bắt buộc) <span className="text-danger">*</span>
                </label>

                <div className="flex flex-wrap gap-1.5 mb-2.5">
                  {QUICK_REVIEW_DELETE_REASONS.map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => setDeleteReason(r)}
                      className="text-[11px] px-3 py-1 rounded-full bg-surface-soft hover:bg-danger-soft/50 hover:text-danger text-ink-muted font-medium transition cursor-pointer"
                    >
                      {r}
                    </button>
                  ))}
                </div>

                <textarea
                  rows="3"
                  required
                  value={deleteReason}
                  onChange={(e) => setDeleteReason(e.target.value)}
                  placeholder="Nhập lý do xóa đánh giá..."
                  className="w-full px-4 py-3 text-sm bg-surface-soft border border-transparent focus:border-danger/30 focus:bg-white rounded-2xl text-ink focus:outline-none transition"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
                <span className="inline-flex items-center gap-1.5 text-[11px] text-ink-muted">
                  <ShieldCheck className="w-4 h-4 text-brand" />
                  <span>Bảo vệ bởi TripMate Guard</span>
                </span>
                <div className="flex items-center gap-2.5 ml-auto">
                  <button
                    type="button"
                    disabled={isDeleting}
                    onClick={() => setDeletingReview(null)}
                    className="px-5 py-2.5 rounded-full bg-surface-soft text-ink text-xs sm:text-sm font-semibold hover:bg-surface-muted cursor-pointer"
                  >
                    Hủy bỏ
                  </button>
                  <button
                    type="submit"
                    disabled={isDeleting}
                    className="px-5 py-2.5 rounded-full bg-red-700 hover:bg-red-800 text-white text-xs sm:text-sm font-semibold shadow-sm disabled:opacity-50 inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>{isDeleting ? 'Đang xử lý...' : 'Xác nhận xử lý'}</span>
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
