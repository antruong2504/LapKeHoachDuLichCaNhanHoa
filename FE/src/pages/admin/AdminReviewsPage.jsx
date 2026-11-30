import React, { useState, useEffect } from 'react';
import adminService from '../../services/adminService';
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
  const [searchTerm, setSearchTerm] = useState('');
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ total: 0, totalPages: 1 });
  const [toastMsg, setToastMsg] = useState('');

  // Modal Xem chi tiết (UI_38)
  const [viewingReview, setViewingReview] = useState(null);

  // Modal Xóa bắt buộc lý do (UI_39)
  const [deletingReview, setDeletingReview] = useState(null);
  const [deleteReason, setDeleteReason] = useState('');
  const [deleteError, setDeleteError] = useState('');
  const [isDeleting, setIsDeleting] = useState(false);

  const showToast = (msg) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(''), 4000);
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
        setReviews((prev) => prev.filter((r) => r.id !== deletingReview.id));
        setDeletingReview(null);
        showToast('Đã xóa đánh giá và cập nhật lại điểm trung bình.');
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
      {toastMsg && (
        <div className="fixed bottom-6 right-6 z-50 bg-emerald-600 text-white px-5 py-3 rounded-2xl shadow-xl flex items-center gap-2.5 text-sm font-semibold">
          <CheckCircle2 className="w-5 h-5 shrink-0" />
          <span>{toastMsg}</span>
        </div>
      )}

      {/* Breadcrumbs & Header Block (Stitch UI_37) */}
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

        <div className="flex items-center gap-2.5">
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
                {reviews.map((r) => (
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
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-slate-100 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="text-lg font-bold text-ink">Chi tiết đánh giá</h3>
              <button
                type="button"
                onClick={() => setViewingReview(null)}
                className="w-8 h-8 rounded-full bg-surface-soft text-ink-muted hover:text-ink flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2.5 text-sm">
              <p>
                <span className="text-ink-muted">Địa điểm:</span>{' '}
                <strong className="text-brand">{viewingReview.dia_diem?.ten_dia_diem}</strong>
              </p>
              <p>
                <span className="text-ink-muted">Người gửi:</span>{' '}
                <strong className="text-ink">{viewingReview.tai_khoan?.ho_ten}</strong>{' '}
                <span className="text-ink-muted">({viewingReview.tai_khoan?.email})</span>
              </p>
              <p className="flex items-center gap-2">
                <span className="text-ink-muted">Đánh giá:</span>
                <span className="px-2.5 py-0.5 rounded-full bg-accent-soft text-[#251a00] text-xs font-bold">
                  {viewingReview.so_sao} / 5 ★
                </span>
              </p>
              <div className="bg-surface-soft/70 p-4 rounded-2xl text-ink leading-relaxed">
                {viewingReview.noi_dung}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL XÓA ĐÁNH GIÁ BẮT BUỘC NHẬP LÝ DO (UI_39) */}
      {deletingReview && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-slate-100">
            <div className="flex items-center gap-3 pb-4 border-b border-slate-100">
              <div className="w-11 h-11 rounded-2xl bg-danger-soft/60 text-danger flex items-center justify-center shrink-0">
                <ShieldAlert className="w-6 h-6" />
              </div>
              <div className="min-w-0">
                <h3 className="text-lg font-bold text-ink">Xóa đánh giá vi phạm</h3>
                <p className="text-xs text-ink-muted truncate">
                  {deletingReview.dia_diem?.ten_dia_diem} — Tác giả: {deletingReview.tai_khoan?.ho_ten}
                </p>
              </div>
            </div>

            <form onSubmit={handleConfirmDelete} className="mt-4 space-y-4">
              {deleteError && (
                <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-medium">
                  {deleteError}
                </div>
              )}

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-ink-muted mb-2">
                  Lý do xóa đánh giá (Bắt buộc) <span className="text-danger">*</span>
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

              <div className="flex items-center gap-3 pt-2">
                <button
                  type="button"
                  disabled={isDeleting}
                  onClick={() => setDeletingReview(null)}
                  className="flex-1 py-2.5 rounded-full bg-surface-soft text-ink text-xs sm:text-sm font-semibold hover:bg-surface-muted cursor-pointer"
                >
                  Hủy bỏ
                </button>
                <button
                  type="submit"
                  disabled={isDeleting}
                  className="flex-1 py-2.5 rounded-full bg-danger hover:bg-red-700 text-white text-xs sm:text-sm font-semibold shadow-sm disabled:opacity-50 cursor-pointer"
                >
                  {isDeleting ? 'Đang xóa...' : 'Xác nhận xóa & Tính lại TB'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
