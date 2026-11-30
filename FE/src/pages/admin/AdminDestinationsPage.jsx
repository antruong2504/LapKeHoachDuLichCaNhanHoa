import React, { useState, useEffect } from 'react';
import {
  MapPin,
  Search,
  Plus,
  Edit,
  Trash2,
  RotateCcw,
  Star,
  Eye,
  Filter,
  CheckCircle2,
  AlertCircle,
  X,
  Upload,
  RefreshCw,
  ExternalLink,
} from 'lucide-react';
import { destinationService } from '../../services/destinationService';
import { categoryService } from '../../services/categoryService';

export default function AdminDestinationsPage() {
  const [destinations, setDestinations] = useState([]);
  const [provinces, setProvinces] = useState([]);
  const [categoryTree, setCategoryTree] = useState([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // Filters & Pagination
  const [search, setSearch] = useState('');
  const [selectedProvince, setSelectedProvince] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('');
  const [selectedStatus, setSelectedStatus] = useState('all');
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, totalPages: 1 });

  // Modal State (UI_28)
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [formData, setFormData] = useState({
    id: null,
    ten_dia_diem: '',
    tinh_thanh_id: '',
    mo_ta_ngan: '',
    mo_ta_chi_tiet: '',
    dia_chi: '',
    vi_do: '',
    kinh_do: '',
    gia_tham_quan: 0,
    anh_dai_dien: '',
    thoi_diem_ly_tuong: '',
    trai_nghiem_noi_bat: '',
    hinh_anh_phu: [],
    noi_bat: false,
    danh_muc_ids: [],
    phien_ban: 1,
  });

  // Delete & Conflict Modals
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [conflictError, setConflictError] = useState(null);

  // Load Initial Metadata
  useEffect(() => {
    fetchMetadata();
  }, []);

  // Fetch destinations when filter or page changes
  useEffect(() => {
    fetchDestinations();
  }, [page, selectedProvince, selectedCategory, selectedStatus]);

  const fetchMetadata = async () => {
    try {
      const [provRes, treeRes] = await Promise.all([
        destinationService.getProvinces(),
        categoryService.getTree(),
      ]);
      if (provRes?.data) setProvinces(provRes.data);
      if (treeRes?.data) setCategoryTree(treeRes.data);
    } catch (err) {
      console.error('Lỗi tải dữ liệu danh mục & tỉnh thành:', err);
    }
  };

  const fetchDestinations = async () => {
    try {
      setLoading(true);
      setError('');
      const params = {
        page,
        limit: 10,
        trang_thai: selectedStatus,
      };
      if (search.trim()) params.search = search.trim();
      if (selectedProvince) params.tinh_thanh_id = selectedProvince;
      if (selectedCategory) params.danh_muc_id = selectedCategory;

      const res = await destinationService.getDestinations(params);
      if (res?.success) {
        setDestinations(res.data || []);
        if (res.pagination) setPagination(res.pagination);
      }
    } catch (err) {
      setError('Không thể tải danh sách địa điểm. Vui lòng thử lại sau.');
    } finally {
      setLoading(false);
    }
  };

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    setPage(1);
    fetchDestinations();
  };

  // Open Form for Create
  const handleOpenCreate = () => {
    setFormData({
      id: null,
      ten_dia_diem: '',
      tinh_thanh_id: provinces[0]?.id || '',
      mo_ta_ngan: '',
      mo_ta_chi_tiet: '',
      dia_chi: '',
      vi_do: '',
      kinh_do: '',
      gia_tham_quan: 0,
      anh_dai_dien: '',
      thoi_diem_ly_tuong: '',
      trai_nghiem_noi_bat: '',
      hinh_anh_phu: [],
      noi_bat: false,
      danh_muc_ids: [],
      phien_ban: 1,
    });
    setIsEditing(false);
    setConflictError(null);
    setIsFormOpen(true);
  };

  // Open Form for Edit (UI_28)
  const handleOpenEdit = (dest) => {
    setFormData({
      id: dest.id,
      ten_dia_diem: dest.ten_dia_diem || '',
      tinh_thanh_id: dest.tinh_thanh_id || '',
      mo_ta_ngan: dest.mo_ta_ngan || '',
      mo_ta_chi_tiet: dest.mo_ta_chi_tiet || '',
      dia_chi: dest.dia_chi || '',
      vi_do: dest.vi_do !== null ? dest.vi_do : '',
      kinh_do: dest.kinh_do !== null ? dest.kinh_do : '',
      gia_tham_quan: dest.gia_tham_quan || 0,
      anh_dai_dien: dest.anh_dai_dien || '',
      thoi_diem_ly_tuong: dest.thoi_diem_ly_tuong || '',
      trai_nghiem_noi_bat: Array.isArray(dest.trai_nghiem_noi_bat)
        ? dest.trai_nghiem_noi_bat.join('\n')
        : '',
      hinh_anh_phu: Array.isArray(dest.hinh_anhs)
        ? dest.hinh_anhs.map((img) => ({
            duong_dan: img.duong_dan || '',
            mo_ta: img.mo_ta || '',
          }))
        : [],
      noi_bat: Boolean(dest.noi_bat),
      danh_muc_ids: dest.danh_mucs ? dest.danh_mucs.map((dm) => dm.id) : [],
      phien_ban: dest.phien_ban || 1,
    });
    setIsEditing(true);
    setConflictError(null);
    setIsFormOpen(true);
  };

  // Save (Create or Update with Optimistic Locking)
  const handleSaveDestination = async (e) => {
    e.preventDefault();
    if (!formData.ten_dia_diem.trim()) {
      alert('Vui lòng nhập tên địa điểm');
      return;
    }
    if (!formData.tinh_thanh_id) {
      alert('Vui lòng chọn Tỉnh / Thành phố');
      return;
    }

    try {
      setActionLoading(true);
      if (isEditing) {
        await destinationService.updateDestination(formData.id, formData);
        setSuccess(`Cập nhật địa điểm "${formData.ten_dia_diem}" thành công!`);
      } else {
        await destinationService.createDestination(formData);
        setSuccess(`Tạo mới địa điểm "${formData.ten_dia_diem}" thành công!`);
      }
      setIsFormOpen(false);
      fetchDestinations();
      setTimeout(() => setSuccess(''), 4000);
    } catch (err) {
      if (err.response?.status === 409) {
        // Xung đột Optimistic Locking
        setConflictError(err.response.data.message || 'Xung đột phiên bản dữ liệu!');
      } else {
        alert(err.response?.data?.message || 'Có lỗi xảy ra khi lưu địa điểm');
      }
    } finally {
      setActionLoading(false);
    }
  };

  // Toggle Featured
  const handleToggleFeatured = async (dest) => {
    try {
      await destinationService.toggleFeatured(dest.id);
      setDestinations((prev) =>
        prev.map((d) => (d.id === dest.id ? { ...d, noi_bat: !d.noi_bat, phien_ban: d.phien_ban + 1 } : d))
      );
    } catch (err) {
      alert('Không thể đổi trạng thái nổi bật');
    }
  };

  // Soft Delete
  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      setActionLoading(true);
      await destinationService.deleteDestination(deleteTarget.id);
      setSuccess(`Đã xóa mềm địa điểm "${deleteTarget.ten_dia_diem}" vào thùng rác.`);
      setDeleteTarget(null);
      fetchDestinations();
      setTimeout(() => setSuccess(''), 4000);
    } catch (err) {
      alert('Lỗi khi xóa địa điểm');
    } finally {
      setActionLoading(false);
    }
  };

  // Restore Soft-deleted Destination
  const handleRestore = async (dest) => {
    try {
      setActionLoading(true);
      await destinationService.restoreDestination(dest.id);
      setSuccess(`Đã khôi phục địa điểm "${dest.ten_dia_diem}"!`);
      fetchDestinations();
      setTimeout(() => setSuccess(''), 4000);
    } catch (err) {
      alert('Lỗi khi khôi phục địa điểm');
    } finally {
      setActionLoading(false);
    }
  };

  // Handle Image Upload
  const handleFileUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const uploadData = new FormData();
    uploadData.append('image', file);

    try {
      setActionLoading(true);
      const res = await destinationService.uploadImage(uploadData);
      if (res?.data?.url) {
        setFormData((prev) => ({ ...prev, anh_dai_dien: res.data.url }));
      }
    } catch (err) {
      alert('Không thể tải ảnh lên. Vui lòng thử lại.');
    } finally {
      setActionLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Page Header & Live Telemetry Stats (Stitch UI_27) */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-1.5 text-brand font-semibold text-xs uppercase tracking-wider">
            <MapPin className="w-3.5 h-3.5" />
            <span>HỆ THỐNG CƠ SỞ DỮ LIỆU QUỐC GIA</span>
          </div>
          <h1 className="text-2xl sm:text-[28px] font-bold text-ink tracking-tight">
            Quản lý địa điểm du lịch
          </h1>
          <p className="text-ink-muted text-sm">
            Quản trị danh sách {pagination.total || destinations.length} địa điểm, điểm tham quan, lưu trú và ẩm thực trên toàn quốc.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="bg-white rounded-xl px-4 py-2.5 shadow-xs border border-slate-100 flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-surface-muted text-brand flex items-center justify-center shrink-0">
              <MapPin className="w-4 h-4" />
            </div>
            <div>
              <p className="text-xs text-ink-muted leading-tight">Tổng địa điểm</p>
              <p className="text-base font-bold text-ink">{pagination.total}</p>
            </div>
          </div>

          <div className="bg-white rounded-xl px-4 py-2.5 shadow-xs border border-slate-100 flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-surface-muted text-brand flex items-center justify-center shrink-0">
              <Star className="w-4 h-4 fill-amber-400 text-amber-500" />
            </div>
            <div>
              <p className="text-xs text-ink-muted leading-tight">Nổi bật (trang này)</p>
              <p className="text-base font-bold text-ink">
                {destinations.filter((d) => d.noi_bat).length}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Notifications */}
      {success && (
        <div className="flex items-center gap-3 p-4 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-2xl text-sm font-medium animate-fadeIn">
          <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
          <span>{success}</span>
        </div>
      )}

      {error && (
        <div className="flex items-center gap-3 p-4 bg-rose-50 border border-rose-200 text-rose-800 rounded-2xl text-sm font-medium">
          <AlertCircle className="w-5 h-5 text-rose-600 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Action Bar & Filter Controls (Stitch UI_27) */}
      <div className="bg-white p-4 rounded-2xl shadow-xs border border-slate-100">
        <form onSubmit={handleSearchSubmit} className="flex flex-wrap items-center gap-3">
          {/* Search Input */}
          <div className="relative flex-1 min-w-[230px]">
            <Search className="w-4 h-4 text-ink-muted absolute left-4 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Tìm theo tên địa điểm, tỉnh thành..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full h-11 pl-11 pr-4 bg-surface-soft border border-transparent focus:border-brand/30 focus:bg-white rounded-full text-sm text-ink placeholder:text-ink-muted focus:outline-none transition-all"
            />
          </div>

          {/* Filter Province */}
          <select
            value={selectedProvince}
            onChange={(e) => {
              setSelectedProvince(e.target.value);
              setPage(1);
            }}
            className="h-11 px-4 bg-surface-soft border border-transparent focus:border-brand/30 rounded-full text-sm font-semibold text-ink focus:outline-none cursor-pointer"
          >
            <option value="">Tất cả Tỉnh / Thành</option>
            {provinces.map((p) => (
              <option key={p.id} value={p.id}>
                {p.ten_tinh_thanh}
              </option>
            ))}
          </select>

          {/* Filter Category */}
          <select
            value={selectedCategory}
            onChange={(e) => {
              setSelectedCategory(e.target.value);
              setPage(1);
            }}
            className="h-11 px-4 bg-surface-soft border border-transparent focus:border-brand/30 rounded-full text-sm font-semibold text-ink focus:outline-none cursor-pointer"
          >
            <option value="">Tất cả danh mục</option>
            {categoryTree.flatMap((g) =>
              g.danh_mucs.map((dm) => (
                <option key={dm.id} value={dm.id}>
                  {g.ten_nhom} &gt; {dm.ten_danh_muc}
                </option>
              ))
            )}
          </select>

          {/* Filter Status (Soft Delete) */}
          <select
            value={selectedStatus}
            onChange={(e) => {
              setSelectedStatus(e.target.value);
              setPage(1);
            }}
            className="h-11 px-4 bg-surface-soft border border-transparent focus:border-brand/30 rounded-full text-sm font-semibold text-ink focus:outline-none cursor-pointer"
          >
            <option value="all">Tất cả trạng thái</option>
            <option value="hien_thi">Đang hiển thị</option>
            <option value="da_xoa">Thùng rác (Đã xóa mềm)</option>
          </select>

          <button
            type="submit"
            className="h-11 px-5 bg-surface-muted hover:bg-brand text-brand hover:text-white rounded-full text-sm font-semibold transition-all cursor-pointer"
          >
            Lọc
          </button>

          <button
            type="button"
            onClick={handleOpenCreate}
            className="h-11 inline-flex items-center justify-center gap-2 px-6 bg-brand hover:bg-brand-hover text-white rounded-full text-sm font-semibold shadow-xs transition-all cursor-pointer ml-auto"
          >
            <Plus className="w-4 h-4" />
            <span>Thêm địa điểm</span>
          </button>
        </form>
      </div>

      {/* Destinations Table (UI_27) */}
      <div className="bg-white rounded-2xl border border-slate-100 shadow-xs overflow-hidden">
        {loading ? (
          <div className="p-12 text-center">
            <RefreshCw className="w-8 h-8 text-brand animate-spin mx-auto mb-3" />
            <p className="text-ink-muted text-sm">Đang tải danh sách địa điểm du lịch...</p>
          </div>
        ) : destinations.length === 0 ? (
          <div className="p-12 text-center text-slate-500">
            <MapPin className="w-12 h-12 text-slate-300 mx-auto mb-3" />
            <p className="font-semibold text-slate-700">Chưa tìm thấy địa điểm nào</p>
            <p className="text-sm text-slate-400 mt-1">Thử thay đổi bộ lọc hoặc thêm địa điểm mới vào hệ thống.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-surface-soft text-xs font-bold uppercase text-ink-muted tracking-wider">
                  <th className="py-4 px-5">Hình ảnh &amp; Tên địa điểm</th>
                  <th className="py-4 px-4">Tỉnh / Thành phố</th>
                  <th className="py-4 px-4">Phân loại danh mục</th>
                  <th className="py-4 px-4">Giá vé tham quan</th>
                  <th className="py-4 px-4 text-center">Nổi bật</th>
                  <th className="py-4 px-4 text-center">Trạng thái</th>
                  <th className="py-4 px-4 text-center">Phiên bản</th>
                  <th className="py-4 px-5 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {destinations.map((dest) => {
                  const isDeleted = dest.trang_thai === 'da_xoa';
                  return (
                    <tr
                      key={dest.id}
                      className={`hover:bg-surface transition-colors ${
                        isDeleted ? 'bg-rose-50/30 text-slate-400' : ''
                      }`}
                    >
                      {/* Name & Thumbnail */}
                      <td className="py-4 px-5">
                        <div className="flex items-center gap-3.5 max-w-[320px]">
                          <img
                            src={
                              dest.anh_dai_dien ||
                              'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?w=150'
                            }
                            alt={dest.ten_dia_diem}
                            className="w-14 h-14 rounded-xl object-cover shrink-0 bg-surface-muted shadow-xs"
                            onError={(e) => {
                              e.target.src = 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?w=150';
                            }}
                          />
                          <div className="min-w-0">
                            <p
                              className={`text-base font-bold truncate ${
                                isDeleted ? 'line-through text-slate-500' : 'text-ink'
                              }`}
                              title={dest.ten_dia_diem}
                            >
                              {dest.ten_dia_diem}
                            </p>
                            <p className="text-xs text-ink-muted truncate mt-0.5" title={dest.dia_chi}>
                              #LOC-{dest.id} • {dest.dia_chi || 'Chưa cập nhật địa chỉ'}
                            </p>
                          </div>
                        </div>
                      </td>

                      {/* Province */}
                      <td className="py-4 px-4 whitespace-nowrap">
                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-surface-muted text-ink-muted text-xs font-semibold">
                          <MapPin className="w-3 h-3 text-brand" />
                          <span>{dest.tinh_thanh?.ten_tinh_thanh || '---'}</span>
                        </span>
                      </td>

                      {/* Categories */}
                      <td className="py-4 px-4">
                        <div className="flex flex-wrap gap-1.5 max-w-[220px]">
                          {dest.danh_mucs && dest.danh_mucs.length > 0 ? (
                            dest.danh_mucs.map((dm, idx) => (
                              <span
                                key={dm.id}
                                className={`px-2.5 py-0.5 text-xs rounded-full font-semibold ${
                                  idx % 2 === 0
                                    ? 'bg-surface-tint text-ink'
                                    : 'bg-[#5cb2a9]/30 text-[#00423d]'
                                }`}
                              >
                                {dm.ten_danh_muc}
                              </span>
                            ))
                          ) : (
                            <span className="text-xs text-slate-400 italic">Chưa gắn danh mục</span>
                          )}
                        </div>
                      </td>

                      {/* Ticket Price */}
                      <td className="py-4 px-4 whitespace-nowrap">
                        <span className="inline-flex px-3 py-1 rounded-full bg-surface-tint text-brand text-xs font-bold">
                          {dest.gia_tham_quan > 0
                            ? `${Number(dest.gia_tham_quan).toLocaleString('vi-VN')} đ`
                            : 'Miễn phí'}
                        </span>
                      </td>

                      {/* Featured Toggle Switch (Stitch UI_27) */}
                      <td className="py-4 px-4 text-center">
                        <button
                          type="button"
                          onClick={() => handleToggleFeatured(dest)}
                          disabled={isDeleted}
                          title={dest.noi_bat ? 'Bỏ cờ nổi bật' : 'Đặt làm nổi bật'}
                          className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors cursor-pointer disabled:opacity-40 ${
                            dest.noi_bat ? 'bg-brand-light' : 'bg-slate-200'
                          }`}
                        >
                          <span
                            className={`inline-block h-5 w-5 transform rounded-full bg-white shadow-xs transition-transform ${
                              dest.noi_bat ? 'translate-x-5.5' : 'translate-x-0.5'
                            }`}
                          />
                        </button>
                      </td>

                      {/* Status */}
                      <td className="py-4 px-4 text-center whitespace-nowrap">
                        {isDeleted ? (
                          <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold bg-rose-100 text-rose-700">
                            Đã xóa mềm
                          </span>
                        ) : (
                          <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-700">
                            Hiển thị
                          </span>
                        )}
                      </td>

                      {/* Optimistic Version */}
                      <td className="py-4 px-4 text-center">
                        <span className="px-2.5 py-0.5 rounded-full text-xs font-mono font-bold bg-surface-soft text-ink-muted">
                          v{dest.phien_ban}
                        </span>
                      </td>

                      {/* Actions */}
                      <td className="py-4 px-5 text-right whitespace-nowrap">
                        <div className="flex items-center justify-end gap-2">
                          {isDeleted ? (
                            <button
                              onClick={() => handleRestore(dest)}
                              title="Khôi phục địa điểm"
                              className="w-9 h-9 rounded-full bg-emerald-50 text-emerald-600 hover:bg-emerald-600 hover:text-white flex items-center justify-center transition-colors cursor-pointer"
                            >
                              <RotateCcw className="w-4 h-4" />
                            </button>
                          ) : (
                            <>
                              <button
                                onClick={() => handleOpenEdit(dest)}
                                title="Chỉnh sửa địa điểm"
                                className="w-9 h-9 rounded-full bg-surface-muted text-brand hover:bg-brand hover:text-white flex items-center justify-center transition-colors cursor-pointer"
                              >
                                <Edit className="w-4 h-4" />
                              </button>
                              <button
                                onClick={() => setDeleteTarget(dest)}
                                title="Xóa mềm vào thùng rác"
                                className="w-9 h-9 rounded-full bg-surface-muted text-slate-600 hover:bg-rose-600 hover:text-white flex items-center justify-center transition-colors cursor-pointer"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination Footer */}
        {pagination.totalPages > 1 && (
          <div className="flex items-center justify-between px-6 py-4 bg-surface border-t border-slate-100 text-sm">
            <span className="text-ink-muted">
              Hiển thị {(pagination.page - 1) * 10 + 1} -{' '}
              {Math.min(pagination.page * 10, pagination.total)} trong tổng số{' '}
              <strong className="text-ink">{pagination.total}</strong> địa điểm
            </span>
            <div className="flex items-center gap-2">
              <button
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="px-3.5 py-1.5 bg-white border border-slate-200 rounded-full text-ink-muted hover:text-brand disabled:opacity-40 disabled:cursor-not-allowed transition-all cursor-pointer"
              >
                Trang trước
              </button>
              <span className="px-3.5 py-1.5 font-semibold text-brand bg-surface-muted rounded-full">
                {page} / {pagination.totalPages}
              </span>
              <button
                disabled={page >= pagination.totalPages}
                onClick={() => setPage((p) => Math.min(pagination.totalPages, p + 1))}
                className="px-3.5 py-1.5 bg-white border border-slate-200 rounded-full text-ink-muted hover:text-brand disabled:opacity-40 disabled:cursor-not-allowed transition-all cursor-pointer"
              >
                Trang sau
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Modal Form Thêm / Sửa Địa Điểm (PB19 - Stitch UI_28 2-Column Bento) */}
      {isFormOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs overflow-y-auto">
          <div className="bg-white rounded-3xl max-w-4xl w-full border border-slate-100 shadow-2xl overflow-hidden my-8 animate-fadeIn">
            <div className="px-6 py-5 border-b border-slate-100 flex items-center justify-between bg-surface">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-brand text-white flex items-center justify-center font-bold shadow-xs">
                  <MapPin className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-ink">
                    {isEditing
                      ? `Chỉnh sửa địa điểm: ${formData.ten_dia_diem}`
                      : 'Thêm địa điểm du lịch mới'}
                  </h3>
                  <p className="text-xs text-ink-muted">
                    {isEditing
                      ? `Mã định danh #LOC-${formData.id} • Phiên bản v${formData.phien_ban}`
                      : 'Điền đầy đủ thông tin để đưa địa điểm vào hệ thống TripMate'}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setIsFormOpen(false)}
                className="w-9 h-9 rounded-full bg-white text-slate-400 hover:text-ink flex items-center justify-center shadow-xs transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Optimistic Conflict Warning */}
            {conflictError && (
              <div className="mx-6 mt-5 p-4 bg-amber-50 border border-amber-200 rounded-2xl flex items-start gap-3">
                <AlertCircle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                <div className="text-sm text-amber-800">
                  <p className="font-bold">Dữ liệu vừa được cập nhật bởi phiên khác:</p>
                  <p className="mt-1">{conflictError}</p>
                  <button
                    type="button"
                    onClick={() => {
                      setIsFormOpen(false);
                      fetchDestinations();
                    }}
                    className="mt-3 px-3 py-1.5 bg-amber-600 text-white rounded-full text-xs font-semibold hover:bg-amber-700 transition-colors"
                  >
                    Tải lại danh sách mới nhất
                  </button>
                </div>
              </div>
            )}

            <form onSubmit={handleSaveDestination} className="p-6 space-y-6 max-h-[78vh] overflow-y-auto">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                {/* Column 1 (7 cols): Basic Info, Description, Address & GPS, Ticket Price */}
                <div className="lg:col-span-7 space-y-5">
                  <div>
                    <label className="block text-sm font-semibold text-ink mb-1.5">
                      Tên địa điểm du lịch <span className="text-danger">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="Nhập tên địa điểm"
                      value={formData.ten_dia_diem}
                      onChange={(e) => setFormData({ ...formData, ten_dia_diem: e.target.value })}
                      className="w-full px-4 py-2.5 bg-white border border-slate-200 rounded-xl text-sm text-ink focus:outline-none focus:ring-2 focus:ring-brand/20 focus:border-brand shadow-2xs"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-semibold text-ink mb-1.5">
                      Tỉnh / Thành phố trực thuộc <span className="text-danger">*</span>
                    </label>
                    <select
                      required
                      value={formData.tinh_thanh_id}
                      onChange={(e) => setFormData({ ...formData, tinh_thanh_id: e.target.value })}
                      className="w-full px-4 py-2.5 bg-white border border-slate-200 rounded-xl text-sm text-ink focus:outline-none focus:ring-2 focus:ring-brand/20 focus:border-brand shadow-2xs"
                    >
                      <option value="">-- Chọn Tỉnh / Thành phố --</option>
                      {provinces.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.ten_tinh_thanh}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-sm font-semibold text-ink mb-1.5">
                      Mô tả ngắn gọn
                    </label>
                    <textarea
                      rows="2"
                      placeholder="Nhập mô tả ngắn..."
                      value={formData.mo_ta_ngan}
                      onChange={(e) => setFormData({ ...formData, mo_ta_ngan: e.target.value })}
                      className="w-full px-4 py-2.5 bg-white border border-slate-200 rounded-xl text-sm text-ink focus:outline-none focus:ring-2 focus:ring-brand/20 focus:border-brand shadow-2xs"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-semibold text-ink mb-1.5">
                      Mô tả chi tiết &amp; Giới thiệu
                    </label>
                    <textarea
                      rows="4"
                      placeholder="Nhập mô tả chi tiết..."
                      value={formData.mo_ta_chi_tiet}
                      onChange={(e) => setFormData({ ...formData, mo_ta_chi_tiet: e.target.value })}
                      className="w-full px-4 py-2.5 bg-white border border-slate-200 rounded-xl text-sm text-ink focus:outline-none focus:ring-2 focus:ring-brand/20 focus:border-brand shadow-2xs"
                    />
                  </div>

                  {/* Address & GPS Box */}
                  <div className="bg-surface-soft rounded-2xl p-4 space-y-3">
                    <div className="flex items-center gap-2 text-sm font-semibold text-ink">
                      <MapPin className="w-4 h-4 text-brand" />
                      <span>Địa chỉ cụ thể &amp; Tọa độ GPS</span>
                    </div>
                    <input
                      type="text"
                      placeholder="Nhập địa chỉ chi tiết"
                      value={formData.dia_chi}
                      onChange={(e) => setFormData({ ...formData, dia_chi: e.target.value })}
                      className="w-full px-3.5 py-2 bg-white rounded-xl text-sm text-ink focus:outline-none focus:ring-2 focus:ring-brand/20 shadow-2xs"
                    />
                    <div className="grid grid-cols-2 gap-3">
                      <input
                        type="number"
                        step="any"
                        placeholder="Vĩ độ"
                        value={formData.vi_do}
                        onChange={(e) => setFormData({ ...formData, vi_do: e.target.value })}
                        className="w-full px-3.5 py-2 bg-white rounded-xl text-sm text-ink focus:outline-none focus:ring-2 focus:ring-brand/20 shadow-2xs"
                      />
                      <input
                        type="number"
                        step="any"
                        placeholder="Kinh độ"
                        value={formData.kinh_do}
                        onChange={(e) => setFormData({ ...formData, kinh_do: e.target.value })}
                        className="w-full px-3.5 py-2 bg-white rounded-xl text-sm text-ink focus:outline-none focus:ring-2 focus:ring-brand/20 shadow-2xs"
                      />
                    </div>
                  </div>

                  {/* Ticket Price Box */}
                  <div className="bg-surface-soft rounded-2xl p-4 space-y-2.5">
                    <label className="block text-sm font-semibold text-ink">
                      Giá vé tham quan / vào cửa (VNĐ)
                    </label>
                    <div className="flex flex-wrap items-center gap-3">
                      <input
                        type="number"
                        min="0"
                        step="1000"
                        placeholder="Nhập giá vé"
                        value={formData.gia_tham_quan}
                        onChange={(e) => setFormData({ ...formData, gia_tham_quan: e.target.value })}
                        className="flex-1 min-w-[160px] px-3.5 py-2 bg-white rounded-xl text-sm font-semibold text-ink focus:outline-none focus:ring-2 focus:ring-brand/20 shadow-2xs"
                      />
                      <button
                        type="button"
                        onClick={() => setFormData({ ...formData, gia_tham_quan: 0 })}
                        className="px-3.5 py-2 rounded-xl bg-white text-xs font-semibold text-brand hover:bg-surface-muted transition cursor-pointer shadow-2xs"
                      >
                        Đặt miễn phí (0 đ)
                      </button>
                    </div>
                  </div>

                  {/* Thời điểm lý tưởng & Trải nghiệm không thể bỏ lỡ */}
                  <div className="bg-surface-soft rounded-2xl p-4 space-y-3">
                    <div>
                      <label className="block text-sm font-semibold text-ink mb-1">
                        Thời điểm lý tưởng
                      </label>
                      <input
                        type="text"
                        placeholder="Nhập thời điểm tham quan lý tưởng"
                        value={formData.thoi_diem_ly_tuong}
                        onChange={(e) =>
                          setFormData({ ...formData, thoi_diem_ly_tuong: e.target.value })
                        }
                        className="w-full px-3.5 py-2 bg-white rounded-xl text-sm text-ink focus:outline-none focus:ring-2 focus:ring-brand/20 shadow-2xs"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-semibold text-ink mb-1">
                        Trải nghiệm không thể bỏ lỡ (tối đa 4 dòng)
                      </label>
                      <textarea
                        rows={4}
                        placeholder="Mỗi dòng là 1 trải nghiệm nổi bật..."
                        value={formData.trai_nghiem_noi_bat}
                        onChange={(e) =>
                          setFormData({ ...formData, trai_nghiem_noi_bat: e.target.value })
                        }
                        className="w-full px-3.5 py-2 bg-white rounded-xl text-xs text-ink focus:outline-none focus:ring-2 focus:ring-brand/20 shadow-2xs"
                      />
                    </div>
                  </div>
                </div>

                {/* Column 2 (5 cols): Categories Multi-select, Image Upload & Preview, Featured Flag */}
                <div className="lg:col-span-5 space-y-5">
                  {/* Categories Multi-select */}
                  <div className="bg-surface border border-slate-100 rounded-2xl p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-semibold text-ink">Phân loại danh mục</span>
                      <span className="text-xs font-semibold text-brand">
                        Đã chọn: {formData.danh_muc_ids.length} thẻ
                      </span>
                    </div>
                    <div className="max-h-56 overflow-y-auto space-y-3 pr-1">
                      {categoryTree.map((g) => (
                        <div key={g.id} className="space-y-1.5">
                          <p className="text-xs font-bold text-ink-muted uppercase">{g.ten_nhom}</p>
                          <div className="flex flex-wrap gap-1.5">
                            {g.danh_mucs.map((dm) => {
                              const checked = formData.danh_muc_ids.includes(dm.id);
                              return (
                                <button
                                  key={dm.id}
                                  type="button"
                                  onClick={() => {
                                    setFormData((prev) => ({
                                      ...prev,
                                      danh_muc_ids: checked
                                        ? prev.danh_muc_ids.filter((id) => id !== dm.id)
                                        : [...prev.danh_muc_ids, dm.id],
                                    }));
                                  }}
                                  className={`px-3 py-1.5 rounded-full text-xs font-semibold transition cursor-pointer ${
                                    checked
                                      ? 'bg-brand-light text-[#00423b] shadow-2xs'
                                      : 'bg-white border border-slate-200 text-ink-muted hover:border-brand'
                                  }`}
                                >
                                  {checked ? '✓ ' : ''}
                                  {dm.ten_danh_muc}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Image Upload & Preview */}
                  <div className="bg-surface border border-slate-100 rounded-2xl p-4 space-y-3">
                    <label className="block text-sm font-semibold text-ink">
                      Ảnh đại diện địa điểm
                    </label>
                    {formData.anh_dai_dien && (
                      <div className="h-36 rounded-xl overflow-hidden bg-surface-muted">
                        <img
                          src={formData.anh_dai_dien}
                          alt="Xem trước"
                          className="w-full h-full object-cover"
                        />
                      </div>
                    )}
                    <div className="flex gap-2">
                      <input
                        type="url"
                        placeholder="Dán đường dẫn ảnh hoặc tải lên"
                        value={formData.anh_dai_dien}
                        onChange={(e) => setFormData({ ...formData, anh_dai_dien: e.target.value })}
                        className="flex-1 px-3.5 py-2 bg-white border border-slate-200 rounded-xl text-xs text-ink focus:outline-none focus:ring-2 focus:ring-brand/20"
                      />
                      <label className="flex items-center justify-center gap-1.5 px-3.5 py-2 bg-surface-muted hover:bg-brand text-brand hover:text-white rounded-xl text-xs font-semibold cursor-pointer transition-colors shrink-0">
                        <Upload className="w-3.5 h-3.5" />
                        <span>Tải ảnh</span>
                        <input type="file" accept="image/*" className="hidden" onChange={handleFileUpload} />
                      </label>
                    </div>
                  </div>

                  {/* Bộ sưu tập ảnh phụ & chú thích từng ảnh */}
                  <div className="bg-surface border border-slate-100 rounded-2xl p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-semibold text-ink">
                        Ảnh phụ &amp; mô tả ({formData.hinh_anh_phu.length})
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setFormData((prev) => ({
                            ...prev,
                            hinh_anh_phu: [...prev.hinh_anh_phu, { duong_dan: '', mo_ta: '' }],
                          }))
                        }
                        className="px-2.5 py-1 rounded-lg bg-surface-muted hover:bg-brand text-brand hover:text-white text-xs font-semibold transition cursor-pointer"
                      >
                        + Thêm ảnh
                      </button>
                    </div>

                    {formData.hinh_anh_phu.length === 0 ? (
                      <p className="text-xs text-ink-muted">
                        Chưa có ảnh phụ. Bấm &ldquo;+ Thêm ảnh&rdquo; để thêm ảnh và chú thích hiển thị trên gallery.
                      </p>
                    ) : (
                      <div className="space-y-2.5 max-h-56 overflow-y-auto pr-1">
                        {formData.hinh_anh_phu.map((item, idx) => (
                          <div
                            key={idx}
                            className="p-2.5 rounded-xl bg-surface-soft border border-slate-100 space-y-1.5"
                          >
                            <div className="flex items-center gap-2">
                              <input
                                type="text"
                                placeholder="Đường dẫn ảnh (URL)"
                                value={item.duong_dan}
                                onChange={(e) => {
                                  const next = [...formData.hinh_anh_phu];
                                  next[idx] = { ...next[idx], duong_dan: e.target.value };
                                  setFormData({ ...formData, hinh_anh_phu: next });
                                }}
                                className="flex-1 px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg text-xs text-ink focus:outline-none focus:ring-2 focus:ring-brand/20"
                              />
                              <button
                                type="button"
                                onClick={() =>
                                  setFormData((prev) => ({
                                    ...prev,
                                    hinh_anh_phu: prev.hinh_anh_phu.filter((_, i) => i !== idx),
                                  }))
                                }
                                className="px-2 py-1.5 rounded-lg text-danger hover:bg-red-50 text-xs font-semibold cursor-pointer"
                              >
                                Xóa
                              </button>
                            </div>
                            <input
                              type="text"
                              placeholder="Nhập mô tả ngắn hiển thị trên ảnh"
                              value={item.mo_ta || ''}
                              onChange={(e) => {
                                const next = [...formData.hinh_anh_phu];
                                next[idx] = { ...next[idx], mo_ta: e.target.value };
                                setFormData({ ...formData, hinh_anh_phu: next });
                              }}
                              className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg text-xs text-ink focus:outline-none focus:ring-2 focus:ring-brand/20"
                            />
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Featured Toggle Card */}
                  <div className="flex items-center gap-3 p-4 bg-accent-soft/35 border border-accent/40 rounded-2xl">
                    <input
                      type="checkbox"
                      id="noi_bat_toggle"
                      checked={formData.noi_bat}
                      onChange={(e) => setFormData({ ...formData, noi_bat: e.target.checked })}
                      className="w-4 h-4 rounded accent-brand focus:ring-brand"
                    />
                    <label htmlFor="noi_bat_toggle" className="text-xs sm:text-sm font-semibold text-[#251a00] cursor-pointer">
                      Đánh dấu địa điểm nổi bật (Ưu tiên hiển thị trên Hero Banner và gợi ý AI)
                    </label>
                  </div>
                </div>
              </div>

              {/* Actions */}
              <div className="pt-4 border-t border-slate-100 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setIsFormOpen(false)}
                  className="px-5 py-2.5 text-ink-muted hover:bg-surface-soft rounded-full font-semibold text-sm transition-colors cursor-pointer"
                >
                  Hủy bỏ
                </button>
                <button
                  type="submit"
                  disabled={actionLoading}
                  className="px-6 py-2.5 bg-brand hover:bg-brand-hover text-white font-semibold rounded-full text-sm shadow-sm transition-all disabled:opacity-50 flex items-center gap-2 cursor-pointer"
                >
                  {actionLoading && <RefreshCw className="w-4 h-4 animate-spin" />}
                  <span>{isEditing ? 'Lưu thay đổi' : 'Tạo địa điểm'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Xác nhận Xóa Mềm */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 border border-slate-200 shadow-2xl animate-fadeIn space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-rose-100 text-rose-600 flex items-center justify-center mx-auto">
              <Trash2 className="w-6 h-6" />
            </div>
            <div className="text-center">
              <h3 className="text-lg font-bold text-slate-900">Xác nhận Xóa mềm Địa điểm</h3>
              <p className="text-sm text-slate-500 mt-1">
                Bạn có chắc chắn muốn chuyển địa điểm{' '}
                <strong className="text-slate-800">"{deleteTarget.ten_dia_diem}"</strong> vào thùng rác?
              </p>
              <p className="text-xs text-slate-400 mt-2">
                Địa điểm sẽ được ẩn khỏi người dùng nhưng dữ liệu lịch trình cũ vẫn được bảo toàn nguyên vẹn.
              </p>
            </div>
            <div className="flex gap-3 pt-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="flex-1 py-2.5 text-slate-600 hover:bg-slate-100 rounded-xl font-medium text-sm transition-colors"
              >
                Hủy bỏ
              </button>
              <button
                type="button"
                disabled={actionLoading}
                onClick={handleConfirmDelete}
                className="flex-1 py-2.5 bg-rose-600 hover:bg-rose-700 text-white font-semibold rounded-xl text-sm shadow-sm transition-colors disabled:opacity-50"
              >
                {actionLoading ? 'Đang xóa...' : 'Đồng ý xóa mềm'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
