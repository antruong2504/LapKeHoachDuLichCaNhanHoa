import React, { useState, useEffect } from 'react';
import guideService from '../../services/guideService';
import { toast } from '../../utils/toast';
import {
  BookOpen,
  Search,
  Eye,
  Trash2,
  X,
  ShieldAlert,
  Loader2,
  MessageCircle,
  Share2,
  ChevronLeft,
  ChevronRight,
  MapPin,
  Clock,
  Download,
  AlertTriangle,
  Calendar,
  Image as ImageIcon,
  Wallet,
} from 'lucide-react';

const QUICK_DELETE_REASONS = [
  'Nội dung vi phạm quy chuẩn cộng đồng',
  'Thông tin quảng cáo spam hoặc sai sự thật',
  'Hình ảnh không phù hợp hoặc vi phạm bản quyền',
  'Ngôn từ thiếu chuẩn mực, xúc phạm người khác',
];

export default function AdminGuidesPage() {
  const [guides, setGuides] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [sortBy, setSortBy] = useState('newest'); // 'newest' | 'comments' | 'shares'
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ total: 0, totalPages: 1 });

  // Modal Xem chi tiết (UI_35)
  const [viewingGuide, setViewingGuide] = useState(null);
  const [loadingGuideDetail, setLoadingGuideDetail] = useState(false);

  const handleOpenViewGuide = async (guide) => {
    setViewingGuide(guide);
    setLoadingGuideDetail(true);
    try {
      const res = await guideService.getGuideById(guide.id);
      if (res.success && res.data) {
        setViewingGuide((prev) => (prev?.id === guide.id ? { ...prev, ...res.data } : prev));
      }
    } catch (_) {
    } finally {
      setLoadingGuideDetail(false);
    }
  };

  // Modal Xóa bắt buộc nhập lý do (UI_36)
  const [deletingGuide, setDeletingGuide] = useState(null);
  const [deleteReason, setDeleteReason] = useState('');
  const [deleteError, setDeleteError] = useState('');
  const [isDeleting, setIsDeleting] = useState(false);

  const handleExportCsv = () => {
    if (guides.length === 0) {
      toast.info('Không có dữ liệu cẩm nang để xuất.');
      return;
    }
    const headers = ['ID', 'Tieu de', 'Tac gia', 'Tinh thanh', 'So binh luan', 'So chia se', 'Ngay dang'];
    const rows = guides.map((g) => [
      `#GD-${g.id}`,
      `"${(g.tieu_de || '').replace(/"/g, '""')}"`,
      `"${(g.tac_gia?.ho_ten || '').replace(/"/g, '""')}"`,
      `"${(g.tinh_thanh?.ten_tinh_thanh || '').replace(/"/g, '""')}"`,
      g.so_binh_luan || 0,
      g.so_chia_se || 0,
      g.ngay_dang_vn || new Date(g.ngay_dang).toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' }),
    ]);
    const csv = '\uFEFF' + [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `tripmate-cam-nang-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    toast.success('Đã xuất danh sách cẩm nang (.CSV)');
  };

  const fetchGuides = async (targetPage = page, keyword = searchTerm) => {
    setLoading(true);
    try {
      const res = await guideService.getAdminGuides({
        page: targetPage,
        limit: 10,
        ...(keyword.trim() ? { search: keyword.trim() } : {}),
      });
      if (res.success) {
        setGuides(res.data || []);
        setPagination(res.pagination || { total: 0, totalPages: 1 });
      }
    } catch (err) {
      console.error('Lỗi tải cẩm nang Admin:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchGuides(page, searchTerm);
  }, [page]);

  const handleSearch = (e) => {
    e.preventDefault();
    setPage(1);
    fetchGuides(1, searchTerm);
  };

  const handleOpenDeleteModal = (guide) => {
    setDeletingGuide(guide);
    setDeleteReason('');
    setDeleteError('');
  };

  const handleConfirmDelete = async (e) => {
    e.preventDefault();
    setDeleteError('');

    if (!deleteReason.trim()) {
      setDeleteError('Bắt buộc phải nhập lý do xóa cẩm nang trước khi xác nhận.');
      return;
    }

    setIsDeleting(true);
    try {
      const res = await guideService.adminDeleteGuide(deletingGuide.id, deleteReason.trim());
      if (res.success) {
        const nextPage = guides.length === 1 && page > 1 ? page - 1 : page;
        setDeletingGuide(null);
        toast.success('Đã xóa bài viết và gửi thông báo tới tác giả.');
        await fetchGuides(nextPage, searchTerm);
      } else {
        throw new Error(res.message || 'Xóa cẩm nang thất bại');
      }
    } catch (err) {
      setDeleteError(err.message || 'Có lỗi xảy ra khi xóa cẩm nang.');
    } finally {
      setIsDeleting(false);
    }
  };

  const totalComments = guides.reduce((sum, g) => sum + Number(g.so_binh_luan || 0), 0);
  const totalShares = guides.reduce((sum, g) => sum + Number(g.so_chia_se || 0), 0);

  const sortedGuides = [...guides].sort((a, b) => {
    if (sortBy === 'comments') return Number(b.so_binh_luan || 0) - Number(a.so_binh_luan || 0);
    if (sortBy === 'shares') return Number(b.so_chia_se || 0) - Number(a.so_chia_se || 0);
    return 0;
  });

  return (
    <div className="space-y-6">
      {/* Top Context & Header (Stitch UI_34) */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="space-y-1.5">
          <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-ink-muted">
            <span>BẢNG ĐIỀU KHIỂN</span>
            <span>›</span>
            <span>QUẢN TRỊ NỘI DUNG</span>
            <span>›</span>
            <span className="text-brand">CẨM NANG</span>
          </div>
          <h1 className="text-2xl sm:text-[28px] font-bold text-ink tracking-tight">
            Quản lý cẩm nang du lịch
          </h1>
          <p className="text-sm text-ink-muted max-w-2xl">
            Duyệt, quản lý và kiểm duyệt các bài viết cẩm nang chia sẻ kinh nghiệm du lịch từ cộng đồng TripMate.
          </p>
        </div>

        <button
          type="button"
          onClick={handleExportCsv}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-white border border-slate-200 hover:border-brand text-ink text-xs sm:text-sm font-semibold shadow-2xs transition cursor-pointer self-start md:self-auto shrink-0"
        >
          <Download className="w-4 h-4 text-brand" />
          <span>Xuất dữ liệu</span>
        </button>
      </div>

      {/* 3 Quick Metric Cards (Stitch UI_34) */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white rounded-2xl p-5 shadow-xs border border-slate-100 flex items-center justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
              ĐÃ XUẤT BẢN
            </p>
            <p className="text-3xl font-bold text-ink mt-1">{pagination.total}</p>
            <p className="text-xs text-ink-muted mt-1">Hiển thị công khai trên hệ thống</p>
          </div>
          <div className="w-13 h-13 rounded-2xl bg-surface-soft text-brand flex items-center justify-center shrink-0">
            <BookOpen className="w-6 h-6" />
          </div>
        </div>

        <div className="relative overflow-hidden bg-white rounded-2xl p-5 shadow-xs border border-slate-100 flex items-center justify-between gap-4">
          <div className="pointer-events-none absolute -bottom-4 -right-4 w-24 h-24 rounded-full bg-accent/20 blur-xl" />
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#775a00]">
              BÌNH LUẬN CỘNG ĐỒNG
            </p>
            <p className="text-3xl font-bold text-ink mt-1">{totalComments}</p>
            <p className="text-xs text-ink-muted mt-1">Tổng tương tác trên trang hiện tại</p>
          </div>
          <div className="relative w-13 h-13 rounded-2xl bg-accent/30 text-[#775a00] flex items-center justify-center shrink-0">
            <MessageCircle className="w-6 h-6" />
          </div>
        </div>

        <div className="bg-white rounded-2xl p-5 shadow-xs border border-slate-100 flex items-center justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-brand">
              LƯỢT CHIA SẺ
            </p>
            <p className="text-3xl font-bold text-ink mt-1">{totalShares}</p>
            <p className="text-xs text-ink-muted mt-1">Lan tỏa cẩm nang du lịch</p>
          </div>
          <div className="w-13 h-13 rounded-2xl bg-surface-muted text-brand flex items-center justify-center shrink-0">
            <Share2 className="w-6 h-6" />
          </div>
        </div>
      </div>

      {/* Search & Sort Ribbon (Stitch UI_34) */}
      <div className="bg-white p-4 rounded-2xl border border-slate-100 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-3">
        <form onSubmit={handleSearch} className="flex-1 flex flex-col sm:flex-row items-stretch sm:items-center gap-3 max-w-2xl">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-ink-muted absolute left-4 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Tìm tiêu đề, nội dung, tác giả..."
              className="w-full h-11 pl-11 pr-4 text-sm bg-surface-soft border border-transparent focus:border-brand/30 focus:bg-white rounded-full text-ink placeholder:text-ink-muted focus:outline-none transition"
            />
          </div>
          <button
            type="submit"
            className="h-11 px-6 rounded-full bg-brand hover:bg-brand-hover text-white text-sm font-semibold transition cursor-pointer shrink-0 inline-flex items-center justify-center gap-2"
          >
            <Search className="w-4 h-4" />
            <span>Tìm kiếm</span>
          </button>
        </form>

        <select
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value)}
          className="h-11 px-4 rounded-full bg-surface-soft text-sm font-semibold text-ink focus:outline-none cursor-pointer"
        >
          <option value="newest">Sắp xếp: Mới nhất</option>
          <option value="comments">Nhiều bình luận nhất</option>
          <option value="shares">Nhiều lượt chia sẻ nhất</option>
        </select>
      </div>

      {/* Main Content Container (Stitch UI_34) */}
      <div className="bg-white rounded-2xl border border-slate-100 shadow-xs overflow-hidden">
        <div className="bg-surface-soft px-6 py-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <BookOpen className="w-4 h-4 text-brand" />
            <h2 className="text-base sm:text-lg font-semibold text-ink">Danh sách cẩm nang</h2>
            <span className="px-2.5 py-0.5 rounded-full bg-brand/10 text-brand text-xs font-semibold">
              {pagination.total} bài viết
            </span>
          </div>
          <span className="text-xs text-ink-muted">Dữ liệu cập nhật theo thời gian thực</span>
        </div>

        {loading ? (
          <div className="py-16 text-center">
            <Loader2 className="w-8 h-8 text-brand animate-spin mx-auto mb-2" />
            <p className="text-xs text-ink-muted">Đang tải danh sách cẩm nang...</p>
          </div>
        ) : guides.length === 0 ? (
          <div className="py-16 text-center text-sm text-slate-400">
            Không có bài viết cẩm nang nào phù hợp.
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {sortedGuides.map((guide) => (
              <div
                key={guide.id}
                className="p-5 sm:p-6 hover:bg-surface transition flex flex-col md:flex-row md:items-center justify-between gap-4"
              >
                <div className="flex flex-col sm:flex-row items-start gap-4 flex-1 min-w-0">
                  <div className="w-full sm:w-36 h-40 sm:h-24 rounded-xl overflow-hidden bg-surface-muted shrink-0 shadow-xs">
                    <img
                      src={
                        guide.anh_dai_dien ||
                        'https://images.unsplash.com/photo-1528127269322-539801943592?w=300'
                      }
                      alt={guide.tieu_de}
                      className="w-full h-full object-cover"
                    />
                  </div>

                  <div className="flex-1 min-w-0 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {guide.tinh_thanh?.ten_tinh_thanh && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-accent/25 text-accent-ink text-xs font-semibold">
                          <MapPin className="w-3 h-3" />
                          {guide.tinh_thanh.ten_tinh_thanh}
                        </span>
                      )}
                      <span className="px-2.5 py-0.5 rounded-full bg-[#4fdbc8]/30 text-[#00201c] text-xs font-semibold">
                        Đã xuất bản
                      </span>
                    </div>

                    <h3 className="text-base sm:text-lg font-semibold text-ink line-clamp-1">
                      {guide.tieu_de}
                    </h3>

                    <p className="text-xs sm:text-sm text-ink-muted line-clamp-1">
                      {guide.mo_ta_ngan || guide.noi_dung}
                    </p>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 pt-1 text-xs text-ink-muted">
                      <span className="font-semibold text-ink">
                        {guide.tac_gia?.ho_ten || 'Người dùng'}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5 text-brand" />
                        {guide.ngay_dang_vn ||
                          new Date(guide.ngay_dang).toLocaleString('vi-VN', {
                            timeZone: 'Asia/Ho_Chi_Minh',
                          })}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <MessageCircle className="w-3.5 h-3.5 text-brand" />
                        {guide.so_binh_luan || 0} bình luận
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Share2 className="w-3.5 h-3.5 text-amber-500" />
                        {guide.so_chia_se || 0} chia sẻ
                      </span>
                    </div>
                  </div>
                </div>

                {/* Actions */}
                <div className="flex items-center gap-2 shrink-0 self-end md:self-center">
                  <button
                    type="button"
                    onClick={() => handleOpenViewGuide(guide)}
                    className="h-10 px-4 rounded-full bg-surface-soft hover:bg-brand text-brand hover:text-white inline-flex items-center gap-1.5 text-xs font-bold transition cursor-pointer"
                    title="Xem chi tiết"
                  >
                    <Eye className="w-4 h-4" />
                    <span>Xem chi tiết</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleOpenDeleteModal(guide)}
                    className="w-10 h-10 rounded-full bg-danger-soft/50 hover:bg-danger text-danger hover:text-white flex items-center justify-center transition cursor-pointer"
                    title="Xóa bài viết"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Pagination */}
        {pagination.totalPages > 1 && (
          <div className="px-6 py-4 bg-surface border-t border-slate-100 flex items-center justify-between text-xs text-ink-muted">
            <span>
              Trang {page} / {pagination.totalPages} (Tổng {pagination.total} bài viết)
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

      {/* ======================================================== */}
      {/* MODAL XEM CHI TIẾT CẨM NANG (UI_35) */}
      {/* ======================================================== */}
      {viewingGuide && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setViewingGuide(null)}
        >
          <div
            className="bg-white rounded-3xl max-w-5xl w-full max-h-[90vh] flex flex-col shadow-2xl border border-slate-100 overflow-hidden animate-in fade-in zoom-in-95 duration-150"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="p-5 sm:p-6 bg-surface border-b border-slate-100 flex flex-col sm:flex-row sm:items-start justify-between gap-4">
              <div className="space-y-1.5 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="px-2.5 py-0.5 rounded-full bg-surface-tint text-brand text-[11px] font-bold">
                    Đang hiển thị • Đã xuất bản
                  </span>
                  <span className="px-2.5 py-0.5 rounded-full bg-surface-soft text-ink-muted text-[11px] font-mono font-semibold">
                    #CN-{viewingGuide.id}
                  </span>
                  {viewingGuide.tinh_thanh?.ten_tinh_thanh && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-700 text-[11px] font-semibold">
                      <MapPin className="w-3 h-3" />
                      {viewingGuide.tinh_thanh.ten_tinh_thanh}
                    </span>
                  )}
                </div>
                <h3 className="text-lg sm:text-xl font-extrabold text-ink leading-snug">
                  {viewingGuide.tieu_de}
                </h3>
                <p className="text-xs text-ink-muted">
                  Tác giả: <strong className="text-ink">{viewingGuide.tac_gia?.ho_ten || 'Người dùng'}</strong>
                  {viewingGuide.tac_gia?.email ? ` (${viewingGuide.tac_gia.email})` : ''} • Đăng lúc:{' '}
                  {viewingGuide.ngay_dang_vn ||
                    new Date(viewingGuide.ngay_dang).toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' })}
                </p>
              </div>

              <div className="flex items-center gap-2 shrink-0 self-end sm:self-start">
                <button
                  type="button"
                  onClick={() => {
                    const g = viewingGuide;
                    setViewingGuide(null);
                    handleOpenDeleteModal(g);
                  }}
                  className="px-4 py-2 rounded-full bg-red-50 hover:bg-red-600 text-red-700 hover:text-white text-xs font-bold inline-flex items-center gap-1.5 transition cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Xóa bài viết</span>
                </button>
                <button
                  type="button"
                  onClick={() => setViewingGuide(null)}
                  className="w-9 h-9 rounded-full bg-white text-ink-muted hover:text-ink flex items-center justify-center shadow-xs cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* 2-Column Body (UI_35) */}
            <div className="p-5 sm:p-6 overflow-y-auto grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* Left 7 cols: Banner, Quote, Content, Itinerary, Gallery */}
              <div className="lg:col-span-7 space-y-5">
                {viewingGuide.anh_dai_dien && (
                  <div className="relative rounded-2xl overflow-hidden bg-surface-soft">
                    <img
                      src={viewingGuide.anh_dai_dien}
                      alt={viewingGuide.tieu_de}
                      className="w-full max-h-72 object-cover"
                    />
                  </div>
                )}

                {viewingGuide.mo_ta_ngan && (
                  <blockquote className="p-4 rounded-2xl bg-surface-soft border-l-4 border-brand text-sm italic text-ink leading-relaxed">
                    "{viewingGuide.mo_ta_ngan}"
                  </blockquote>
                )}

                <div className="text-sm text-ink leading-relaxed whitespace-pre-line bg-surface p-4 rounded-2xl border border-slate-100">
                  {viewingGuide.noi_dung}
                </div>

                {/* Khung lịch trình đính kèm */}
                {viewingGuide.lich_trinh?.ngays?.length > 0 && (
                  <div className="space-y-3 pt-2">
                    <div className="flex items-center justify-between">
                      <h4 className="text-sm font-bold text-ink flex items-center gap-2">
                        <Calendar className="w-4 h-4 text-brand" />
                        <span>Khung lịch trình đính kèm ({viewingGuide.lich_trinh.ngays.length} ngày)</span>
                      </h4>
                      {viewingGuide.lich_trinh.tong_chi_phi_uoc_tinh > 0 && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-800 text-[11px] font-bold">
                          <Wallet className="w-3 h-3" />
                          {Number(viewingGuide.lich_trinh.tong_chi_phi_uoc_tinh).toLocaleString('vi-VN')} đ
                        </span>
                      )}
                    </div>
                    <div className="space-y-2.5">
                      {viewingGuide.lich_trinh.ngays.map((ngay, idx) => (
                        <div key={ngay.id || idx} className="p-3.5 rounded-2xl bg-surface-soft space-y-1.5">
                          <p className="text-xs font-bold text-brand">
                            Ngày {ngay.thu_tu_ngay || idx + 1}: {ngay.ghi_chu || 'Khám phá điểm đến'}
                          </p>
                          <div className="flex flex-wrap gap-1.5">
                            {(ngay.chi_tiets || []).map((ct, cIdx) => (
                              <span
                                key={ct.id || cIdx}
                                className="px-2.5 py-1 rounded-full bg-white text-[11px] font-medium text-ink border border-slate-100"
                              >
                                {ct.ten_dia_diem_luu || ct.dia_diem?.ten_dia_diem}
                              </span>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Album ảnh đính kèm */}
                {viewingGuide.hinh_anhs?.length > 0 && (
                  <div className="space-y-2.5 pt-2">
                    <h4 className="text-sm font-bold text-ink flex items-center gap-2">
                      <ImageIcon className="w-4 h-4 text-brand" />
                      <span>Album ảnh thực tế đính kèm ({viewingGuide.hinh_anhs.length})</span>
                    </h4>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                      {viewingGuide.hinh_anhs.map((img, idx) => (
                        <img
                          key={img.id || idx}
                          src={img.duong_dan || img}
                          alt={`Ảnh ${idx + 1}`}
                          className="h-24 w-full rounded-xl object-cover border border-slate-100"
                        />
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Right 5 cols: Engagement Stats & Comments */}
              <div className="lg:col-span-5 space-y-4">
                <div className="p-4 rounded-2xl bg-surface-soft space-y-3">
                  <div className="flex items-center justify-between">
                    <h4 className="text-sm font-bold text-ink">Hiệu suất tương tác</h4>
                    {loadingGuideDetail && <Loader2 className="w-4 h-4 animate-spin text-brand" />}
                  </div>
                  <div className="grid grid-cols-2 gap-2.5">
                    <div className="p-3 rounded-xl bg-white">
                      <p className="text-[11px] text-ink-muted">Bình luận</p>
                      <p className="text-xl font-extrabold text-ink mt-0.5">
                        {viewingGuide.so_binh_luan || 0}
                      </p>
                    </div>
                    <div className="p-3 rounded-xl bg-white">
                      <p className="text-[11px] text-ink-muted">Lượt chia sẻ</p>
                      <p className="text-xl font-extrabold text-brand mt-0.5">
                        {viewingGuide.so_chia_se || 0}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Recent Comments */}
                <div className="p-4 rounded-2xl bg-surface-soft space-y-3">
                  <h4 className="text-sm font-bold text-ink flex items-center gap-1.5">
                    <MessageCircle className="w-4 h-4 text-brand" />
                    <span>Bình luận cộng đồng ({viewingGuide.binh_luans?.length || 0})</span>
                  </h4>
                  {!viewingGuide.binh_luans || viewingGuide.binh_luans.length === 0 ? (
                    <p className="text-xs text-ink-muted py-4 text-center bg-white rounded-xl">
                      Chưa có bình luận nào cho bài viết này.
                    </p>
                  ) : (
                    <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                      {viewingGuide.binh_luans.map((cmt) => (
                        <div key={cmt.id} className="p-3 rounded-xl bg-white space-y-1 text-xs">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-bold text-ink">
                              {cmt.tai_khoan?.ho_ten || 'Người dùng'}
                            </span>
                            <span className="text-[10px] text-ink-muted">
                              {new Date(cmt.created_at).toLocaleDateString('vi-VN', {
                                timeZone: 'Asia/Ho_Chi_Minh',
                              })}
                            </span>
                          </div>
                          <p className="text-ink-muted leading-relaxed">{cmt.noi_dung}</p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* MODAL XÓA CẨM NANG BẮT BUỘC NHẬP LÝ DO (UI_36) */}
      {/* ======================================================== */}
      {deletingGuide && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-slate-100 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <div className="w-11 h-11 rounded-full bg-red-50 text-danger flex items-center justify-center shrink-0">
                  <Trash2 className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-lg font-extrabold text-ink">
                    Xác nhận xóa cẩm nang du lịch
                  </h3>
                  <p className="text-xs text-ink-muted mt-0.5">
                    Hành động này sẽ gỡ bỏ bài viết khỏi toàn bộ hệ thống TripMate.
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={isDeleting}
                onClick={() => setDeletingGuide(null)}
                className="w-8 h-8 rounded-full bg-surface-soft text-ink-muted hover:text-ink flex items-center justify-center shrink-0 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Guide Preview Card */}
            <div className="mt-4 p-3.5 rounded-2xl bg-surface-soft flex items-start gap-3">
              <img
                src={
                  deletingGuide.anh_dai_dien ||
                  'https://images.unsplash.com/photo-1528127269322-539801943592?w=200'
                }
                alt={deletingGuide.tieu_de}
                className="w-16 h-16 rounded-xl object-cover shrink-0 bg-surface-muted"
              />
              <div className="min-w-0 flex-1 space-y-1">
                <p className="text-sm font-bold text-ink line-clamp-2">{deletingGuide.tieu_de}</p>
                <p className="text-xs text-ink-muted truncate">
                  {deletingGuide.tac_gia?.ho_ten || 'Tác giả'} • Đăng ngày:{' '}
                  {deletingGuide.ngay_dang_vn ||
                    new Date(deletingGuide.ngay_dang).toLocaleDateString('vi-VN', {
                      timeZone: 'Asia/Ho_Chi_Minh',
                    })}
                </p>
                <div className="flex items-center gap-3 text-[11px] text-ink-muted">
                  <span>{deletingGuide.so_binh_luan || 0} bình luận</span>
                  <span>•</span>
                  <span>{deletingGuide.so_chia_se || 0} lượt chia sẻ</span>
                </div>
              </div>
            </div>

            {/* Warning Banner */}
            <div className="mt-3 p-3 rounded-xl bg-red-50 border border-red-100 text-xs text-red-700 leading-relaxed flex items-start gap-2.5">
              <AlertTriangle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
              <div>
                <p className="font-bold">Cảnh báo quan trọng:</p>
                <p className="mt-0.5">
                  Khi xóa vĩnh viễn, bài viết sẽ <strong>không thể khôi phục</strong> và các liên kết chia sẻ sẽ ngừng hoạt động ngay lập tức. Hệ thống sẽ gửi thông báo lý do tới tác giả.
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
                  Lý do xóa bài viết (Bắt buộc gửi cho tác giả) <span className="text-danger">*</span>
                </label>

                <div className="flex flex-wrap gap-1.5 mb-2.5">
                  {QUICK_DELETE_REASONS.map((reason) => (
                    <button
                      key={reason}
                      type="button"
                      onClick={() => setDeleteReason(reason)}
                      className="text-[11px] px-3 py-1 rounded-full bg-surface-soft hover:bg-danger-soft/50 hover:text-danger text-ink-muted font-medium transition cursor-pointer"
                    >
                      {reason}
                    </button>
                  ))}
                </div>

                <textarea
                  rows="3"
                  required
                  value={deleteReason}
                  onChange={(e) => setDeleteReason(e.target.value)}
                  placeholder="Nhập lý do xóa bài viết..."
                  className="w-full px-4 py-3 text-sm bg-surface-soft border border-transparent focus:border-danger/30 focus:bg-white rounded-2xl text-ink focus:outline-none transition"
                />
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  disabled={isDeleting}
                  onClick={() => setDeletingGuide(null)}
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
                  <span>{isDeleting ? 'Đang xóa...' : 'Xác nhận xóa'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
