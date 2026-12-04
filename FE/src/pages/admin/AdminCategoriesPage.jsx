import React, { useState, useEffect } from 'react';
import {
  FolderTree,
  FolderPlus,
  Plus,
  Edit2,
  Trash2,
  MapPin,
  AlertCircle,
  CheckCircle2,
  X,
  Layers,
  FolderOpen,
  Search,
  RefreshCw,
} from 'lucide-react';
import { categoryService } from '../../services/categoryService';
import { toast as appToast } from '../../utils/toast';

export default function AdminCategoriesPage() {
  const [treeData, setTreeData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedGroupFilter, setSelectedGroupFilter] = useState('');
  const [sortBy, setSortBy] = useState('default'); // 'default' | 'name' | 'places'

  // Modal State
  const [groupModalOpen, setGroupModalOpen] = useState(false);
  const [categoryModalOpen, setCategoryModalOpen] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState({ open: false, type: '', id: null, name: '' });

  // Form states
  const [groupForm, setGroupForm] = useState({ id: null, ten_nhom: '', mo_ta: '' });
  const [categoryForm, setCategoryForm] = useState({ id: null, nhom_danh_muc_id: '', ten_danh_muc: '', mo_ta: '' });
  const [submitting, setSubmitting] = useState(false);

  const showToast = (type, message) => {
    if (type === 'success') appToast.success(message);
    else appToast.error(message);
  };

  const fetchTree = async () => {
    try {
      setLoading(true);
      const res = await categoryService.getTree();
      if (res.success) {
        setTreeData(res.data);
      }
    } catch (err) {
      showToast('error', err?.message || err?.response?.data?.message || 'Lỗi khi tải danh mục');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTree();
  }, []);

  // --- XỬ LÝ NHÓM DANH MỤC (CẤP 1) ---
  const handleOpenCreateGroup = () => {
    setGroupForm({ id: null, ten_nhom: '', mo_ta: '' });
    setGroupModalOpen(true);
  };

  const handleOpenEditGroup = (group) => {
    setGroupForm({ id: group.id, ten_nhom: group.ten_nhom, mo_ta: group.mo_ta || '' });
    setGroupModalOpen(true);
  };

  const handleSaveGroup = async (e) => {
    e.preventDefault();
    if (!groupForm.ten_nhom.trim()) {
      showToast('error', 'Vui lòng nhập tên nhóm danh mục');
      return;
    }

    setSubmitting(true);
    try {
      if (groupForm.id) {
        await categoryService.updateGroup(groupForm.id, {
          ten_nhom: groupForm.ten_nhom.trim(),
          mo_ta: groupForm.mo_ta.trim(),
        });
        showToast('success', 'Cập nhật nhóm danh mục thành công!');
      } else {
        await categoryService.createGroup({
          ten_nhom: groupForm.ten_nhom.trim(),
          mo_ta: groupForm.mo_ta.trim(),
        });
        showToast('success', 'Tạo nhóm danh mục mới thành công!');
      }
      setGroupModalOpen(false);
      fetchTree();
    } catch (err) {
      showToast('error', err?.message || err?.response?.data?.message || 'Thao tác thất bại');
    } finally {
      setSubmitting(false);
    }
  };

  // --- XỬ LÝ DANH MỤC CON (CẤP 2) ---
  const handleOpenCreateCategory = (defaultGroupId = '') => {
    setCategoryForm({
      id: null,
      nhom_danh_muc_id: defaultGroupId || (treeData[0]?.id || ''),
      ten_danh_muc: '',
      mo_ta: '',
    });
    setCategoryModalOpen(true);
  };

  const handleOpenEditCategory = (cat) => {
    setCategoryForm({
      id: cat.id,
      nhom_danh_muc_id: cat.nhom_danh_muc_id,
      ten_danh_muc: cat.ten_danh_muc,
      mo_ta: cat.mo_ta || '',
    });
    setCategoryModalOpen(true);
  };

  const handleSaveCategory = async (e) => {
    e.preventDefault();
    if (!categoryForm.nhom_danh_muc_id || !categoryForm.ten_danh_muc.trim()) {
      showToast('error', 'Vui lòng chọn nhóm cha và nhập tên danh mục con');
      return;
    }

    setSubmitting(true);
    try {
      if (categoryForm.id) {
        await categoryService.updateCategory(categoryForm.id, {
          nhom_danh_muc_id: categoryForm.nhom_danh_muc_id,
          ten_danh_muc: categoryForm.ten_danh_muc.trim(),
          mo_ta: categoryForm.mo_ta.trim(),
        });
        showToast('success', 'Cập nhật danh mục con thành công!');
      } else {
        await categoryService.createCategory({
          nhom_danh_muc_id: categoryForm.nhom_danh_muc_id,
          ten_danh_muc: categoryForm.ten_danh_muc.trim(),
          mo_ta: categoryForm.mo_ta.trim(),
        });
        showToast('success', 'Thêm danh mục con thành công!');
      }
      setCategoryModalOpen(false);
      fetchTree();
    } catch (err) {
      showToast('error', err?.message || err?.response?.data?.message || 'Thao tác thất bại');
    } finally {
      setSubmitting(false);
    }
  };

  // --- XÓA ---
  const handleConfirmDelete = async () => {
    if (!deleteConfirm.id) return;
    try {
      if (deleteConfirm.type === 'group') {
        await categoryService.deleteGroup(deleteConfirm.id);
        showToast('success', `Đã xóa nhóm danh mục "${deleteConfirm.name}"`);
      } else {
        await categoryService.deleteCategory(deleteConfirm.id);
        showToast('success', `Đã xóa danh mục con "${deleteConfirm.name}"`);
      }
      setDeleteConfirm({ open: false, type: '', id: null, name: '' });
      fetchTree();
    } catch (err) {
      showToast('error', err?.message || err?.response?.data?.message || 'Xóa thất bại');
    }
  };

  const totalCategories = treeData.reduce((sum, g) => sum + (g.danh_mucs?.length || 0), 0);
  const totalLinkedPlaces = treeData.reduce(
    (sum, g) => sum + (g.danh_mucs || []).reduce((s, c) => s + Number(c.so_dia_diem || 0), 0),
    0
  );

  const filteredTree = treeData
    .filter((g) => (!selectedGroupFilter ? true : g.id.toString() === selectedGroupFilter.toString()))
    .map((g) => {
      if (!searchTerm.trim()) return g;
      const q = searchTerm.trim().toLowerCase();
      const groupMatch =
        (g.ten_nhom || '').toLowerCase().includes(q) ||
        (g.mo_ta || '').toLowerCase().includes(q);
      const matchedCats = (g.danh_mucs || []).filter(
        (c) =>
          (c.ten_danh_muc || '').toLowerCase().includes(q) ||
          (c.mo_ta || '').toLowerCase().includes(q)
      );
      if (groupMatch) return g;
      if (matchedCats.length > 0) return { ...g, danh_mucs: matchedCats };
      return null;
    })
    .filter(Boolean)
    .sort((a, b) => {
      if (sortBy === 'name') return (a.ten_nhom || '').localeCompare(b.ten_nhom || '', 'vi');
      if (sortBy === 'places') {
        const sumA = (a.danh_mucs || []).reduce((s, c) => s + (c.so_luong_dia_diem || 0), 0);
        const sumB = (b.danh_mucs || []).reduce((s, c) => s + (c.so_luong_dia_diem || 0), 0);
        return sumB - sumA;
      }
      return 0;
    });

  return (
    <div className="space-y-6">

      {/* Top Bar / Breadcrumb & Header (Stitch UI_29) */}
      <div className="space-y-2">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-ink-muted">
          <span>Bảng điều khiển</span>
          <span>›</span>
          <span>Quản trị hệ thống</span>
          <span>›</span>
          <span className="text-brand">Quản lý danh mục</span>
        </div>

        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pt-1">
          <div>
            <h1 className="text-2xl sm:text-[28px] font-bold text-ink tracking-tight">
              Quản lý danh mục
            </h1>
            <p className="text-sm text-ink-muted mt-1 max-w-2xl">
              Quản lý các nhóm phân loại địa điểm du lịch, cẩm nang và gợi ý AI cho người dùng toàn hệ thống.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              onClick={handleOpenCreateGroup}
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-white border border-slate-200 hover:border-brand text-ink text-xs sm:text-sm font-semibold rounded-full shadow-2xs transition cursor-pointer"
            >
              <FolderPlus className="w-4 h-4 text-brand" />
              <span>Thêm nhóm danh mục</span>
            </button>
            <button
              onClick={() => handleOpenCreateCategory()}
              className="inline-flex items-center gap-2 px-6 py-2.5 bg-brand hover:bg-brand-hover text-white text-xs sm:text-sm font-semibold rounded-full shadow-xs transition cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Thêm danh mục mới</span>
            </button>
          </div>
        </div>
      </div>

      {/* Stats Strip & Insight Cards (3 cols - Stitch UI_29) */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white rounded-xl p-4 shadow-xs border border-slate-100 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-xl bg-brand-light/10 text-brand flex items-center justify-center shrink-0">
              <Layers className="w-5 h-5" />
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
                NHÓM DANH MỤC
              </p>
              <div className="flex items-baseline gap-2 mt-0.5">
                <span className="text-2xl font-bold text-ink">{treeData.length}</span>
                <span className="text-xs font-medium text-brand">Hoạt động tốt</span>
              </div>
            </div>
          </div>
          <div className="w-10 h-10 rounded-full bg-surface-soft text-brand flex items-center justify-center shrink-0">
            <FolderTree className="w-4 h-4" />
          </div>
        </div>

        <div className="bg-white rounded-xl p-4 shadow-xs border border-slate-100 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-xl bg-accent/20 text-[#775a00] flex items-center justify-center shrink-0">
              <FolderOpen className="w-5 h-5" />
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
                DANH MỤC CON
              </p>
              <div className="flex items-baseline gap-2 mt-0.5">
                <span className="text-2xl font-bold text-ink">{totalCategories}</span>
                <span className="text-xs text-ink-muted">Tối đa 10 / nhóm</span>
              </div>
            </div>
          </div>
          <div className="w-10 h-10 rounded-full bg-surface-soft text-ink-muted flex items-center justify-center shrink-0">
            <Layers className="w-4 h-4" />
          </div>
        </div>

        <div className="bg-white rounded-xl p-4 shadow-xs border border-slate-100 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-xl bg-[#5cb2a9]/20 text-[#00423d] flex items-center justify-center shrink-0">
              <MapPin className="w-5 h-5" />
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
                ĐỊA ĐIỂM LIÊN KẾT
              </p>
              <div className="flex items-baseline gap-2 mt-0.5">
                <span className="text-2xl font-bold text-ink">
                  {totalLinkedPlaces.toLocaleString('vi-VN')}
                </span>
                <span className="text-xs font-medium text-brand">Toàn quốc</span>
              </div>
            </div>
          </div>
          <div className="w-10 h-10 rounded-full bg-surface-soft text-brand flex items-center justify-center shrink-0">
            <MapPin className="w-4 h-4" />
          </div>
        </div>
      </div>

      {/* Search & Filter Controls (Stitch UI_29) */}
      <div className="bg-white rounded-xl p-4 shadow-xs border border-slate-100 flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-ink-muted absolute left-4 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Tìm kiếm tên danh mục, mô tả..."
            className="w-full h-11 pl-11 pr-4 bg-surface-soft border border-transparent focus:border-brand/30 focus:bg-white rounded-full text-sm text-ink placeholder:text-ink-muted focus:outline-none transition"
          />
        </div>

        <select
          value={selectedGroupFilter}
          onChange={(e) => setSelectedGroupFilter(e.target.value)}
          className="h-11 px-4 bg-surface-soft rounded-full text-sm font-semibold text-ink focus:outline-none cursor-pointer"
        >
          <option value="">Tất cả nhóm danh mục</option>
          {treeData.map((g) => (
            <option key={g.id} value={g.id}>
              {g.ten_nhom}
            </option>
          ))}
        </select>

        <select
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value)}
          className="h-11 px-4 bg-surface-soft rounded-full text-sm font-semibold text-ink focus:outline-none cursor-pointer"
        >
          <option value="default">Thứ tự mặc định</option>
          <option value="name">Sắp xếp theo tên (A–Z)</option>
          <option value="places">Nhiều địa điểm liên kết nhất</option>
        </select>

        <button
          type="button"
          onClick={fetchTree}
          title="Tải lại danh sách"
          className="w-11 h-11 rounded-full bg-surface-soft hover:bg-surface-muted text-brand flex items-center justify-center transition cursor-pointer shrink-0 self-end sm:self-auto"
        >
          <RefreshCw className="w-4 h-4" />
        </button>
      </div>

      {/* Category Tree View (UI_29) */}
      {loading ? (
        <div className="space-y-4">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-44 rounded-2xl bg-slate-100 animate-pulse border border-slate-200" />
          ))}
        </div>
      ) : filteredTree.length === 0 ? (
        <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-12 text-center">
          <FolderOpen className="w-12 h-12 text-slate-300 mx-auto mb-3" />
          <h3 className="text-base font-bold text-slate-800">Chưa có danh mục phù hợp</h3>
          <p className="text-sm text-slate-500 mt-1">
            Thử thay đổi từ khóa tìm kiếm hoặc bấm nút "Thêm nhóm danh mục" để tạo mới.
          </p>
        </div>
      ) : (
        <div className="space-y-5">
          {filteredTree.map((group, groupIdx) => {
            const isFull = group.so_luong_muc_con >= 10;
            const pct = (group.so_luong_muc_con / 10) * 100;

            return (
              <div
                key={group.id}
                className="bg-white rounded-2xl border border-slate-100 shadow-xs overflow-hidden transition hover:border-brand/25"
              >
                {/* Group Header (Cấp 1) */}
                <div className="p-5 bg-surface-soft/70 border-b border-slate-100 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
                  <div className="flex items-start sm:items-center gap-3.5">
                    <div className="w-11 h-11 rounded-2xl bg-brand-light/15 text-brand flex items-center justify-center shrink-0 font-bold text-sm">
                      {String(groupIdx + 1).padStart(2, '0')}
                    </div>
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="text-base sm:text-lg font-bold text-ink">{group.ten_nhom}</h2>
                        <span className="text-[11px] font-mono px-2.5 py-0.5 rounded-full bg-white text-brand font-semibold">
                          ID #{group.id}
                        </span>
                      </div>
                      {group.mo_ta && (
                        <p className="text-xs text-ink-muted mt-0.5">{group.mo_ta}</p>
                      )}
                    </div>
                  </div>

                  {/* Progress & Actions */}
                  <div className="flex items-center gap-4 sm:gap-5 self-end md:self-auto">
                    {/* Capacity Indicator (PB15 constraint: max 10 subcategories) */}
                    <div className="w-36 text-right">
                      <div className="flex justify-between items-center text-xs font-semibold mb-1">
                        <span className="text-ink-muted text-[11px]">Sức chứa mục con</span>
                        <span className={isFull ? 'text-amber-600 font-bold' : 'text-brand'}>
                          {group.so_luong_muc_con}/10
                        </span>
                      </div>
                      <div className="w-full h-2 bg-white rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-300 ${
                            isFull ? 'bg-amber-500' : 'bg-brand'
                          }`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 border-l border-slate-200/80 pl-4">
                      <button
                        onClick={() => handleOpenCreateCategory(group.id)}
                        disabled={isFull}
                        className="px-3.5 py-2 rounded-full text-xs font-semibold bg-white text-brand hover:bg-brand hover:text-white transition disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer flex items-center gap-1 shadow-2xs"
                        title={isFull ? 'Đã đạt tối đa 10 mục con' : 'Thêm mục con vào nhóm này'}
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span className="hidden sm:inline">Thêm mục con</span>
                      </button>

                      <button
                        onClick={() => handleOpenEditGroup(group)}
                        className="w-9 h-9 rounded-full bg-white text-ink-muted hover:text-brand hover:bg-surface-muted flex items-center justify-center transition cursor-pointer shadow-2xs"
                        title="Chỉnh sửa nhóm"
                      >
                        <Edit2 className="w-4 h-4" />
                      </button>

                      <button
                        onClick={() =>
                          setDeleteConfirm({
                            open: true,
                            type: 'group',
                            id: group.id,
                            name: group.ten_nhom,
                          })
                        }
                        className="w-9 h-9 rounded-full bg-white text-slate-400 hover:text-red-600 hover:bg-red-50 flex items-center justify-center transition cursor-pointer shadow-2xs"
                        title="Xóa nhóm"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>

                {/* Subcategories Grid (Cấp 2) */}
                <div className="p-5 bg-white">
                  {group.danh_mucs.length === 0 ? (
                    <div className="text-center py-6 text-xs text-slate-400 border border-dashed border-slate-200 rounded-2xl">
                      Nhóm này chưa có danh mục con nào. Bấm nút "+ Thêm mục con" để thêm.
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                      {group.danh_mucs.map((cat) => (
                        <div
                          key={cat.id}
                          className="group relative p-3.5 rounded-2xl border border-transparent hover:border-brand/30 bg-surface-soft/65 hover:bg-surface-muted/70 transition flex items-center justify-between gap-2"
                        >
                          <div className="min-w-0 pr-1">
                            <div className="flex items-center gap-2">
                              <span className="w-2 h-2 rounded-full bg-brand-light shrink-0" />
                              <span className="text-sm font-bold text-ink truncate">
                                {cat.ten_danh_muc}
                              </span>
                            </div>
                            <div className="flex items-center gap-2 mt-1.5 pl-4 text-xs text-ink-muted">
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white text-ink font-semibold text-[11px]">
                                <MapPin className="w-3 h-3 text-brand" />
                                {cat.so_dia_diem} điểm
                              </span>
                              {cat.mo_ta && (
                                <span className="truncate max-w-[130px] text-[11px] text-ink-muted">
                                  {cat.mo_ta}
                                </span>
                              )}
                            </div>
                          </div>

                          {/* Item actions */}
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              onClick={() => handleOpenEditCategory(cat)}
                              className="w-8 h-8 rounded-full bg-white text-ink-muted hover:text-brand transition cursor-pointer flex items-center justify-center shadow-2xs"
                              title="Sửa mục con"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() =>
                                setDeleteConfirm({
                                  open: true,
                                  type: 'category',
                                  id: cat.id,
                                  name: cat.ten_danh_muc,
                                })
                              }
                              className="w-8 h-8 rounded-full bg-white text-slate-400 hover:text-red-600 transition cursor-pointer flex items-center justify-center shadow-2xs"
                              title="Xóa mục con"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* ========================================================= */}
      {/* MODAL 1: Thêm/Sửa Nhóm danh mục Cấp 1 (UI_30) */}
      {/* ========================================================= */}
      {groupModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-xs">
          <div className="bg-white rounded-3xl shadow-2xl max-w-md w-full p-6 sm:p-7 border border-slate-100 animate-in zoom-in-95">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100">
              <h3 className="text-lg font-bold text-ink">
                {groupForm.id ? 'Chỉnh sửa nhóm danh mục' : 'Thêm nhóm danh mục mới'}
              </h3>
              <button
                onClick={() => setGroupModalOpen(false)}
                className="p-1.5 rounded-full text-slate-400 hover:text-ink hover:bg-surface-soft transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveGroup} className="mt-5 space-y-4">
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-bold uppercase tracking-wider text-ink-muted">
                    Tên nhóm danh mục <span className="text-red-500">*</span>
                  </label>
                  <span className="text-[11px] text-ink-muted">{groupForm.ten_nhom.length}/60 ký tự</span>
                </div>
                <input
                  type="text"
                  required
                  maxLength={60}
                  value={groupForm.ten_nhom}
                  onChange={(e) => setGroupForm({ ...groupForm, ten_nhom: e.target.value })}
                  placeholder="Nhập tên nhóm danh mục"
                  className="w-full px-4 py-2.5 bg-surface-soft hover:bg-white hover:border-slate-300 border border-slate-200 rounded-xl text-sm text-ink focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand/20 focus:border-brand transition"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-bold uppercase tracking-wider text-ink-muted">
                    Mô tả nhóm (Tùy chọn)
                  </label>
                  <span className="text-[11px] text-ink-muted">{groupForm.mo_ta.length}/300 ký tự</span>
                </div>
                <textarea
                  rows={3}
                  maxLength={300}
                  value={groupForm.mo_ta}
                  onChange={(e) => setGroupForm({ ...groupForm, mo_ta: e.target.value })}
                  placeholder="Nhập mô tả..."
                  className="w-full px-4 py-2.5 bg-surface-soft hover:bg-white hover:border-slate-300 border border-slate-200 rounded-xl text-sm text-ink focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand/20 focus:border-brand transition"
                />
              </div>

              <div className="pt-4 border-t border-slate-100 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setGroupModalOpen(false)}
                  className="px-4 py-2.5 rounded-full text-xs font-semibold text-ink-muted hover:bg-surface-soft transition cursor-pointer"
                >
                  Hủy bỏ
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2.5 bg-brand hover:bg-brand-hover text-white text-xs font-bold rounded-full shadow-md shadow-brand/20 transition disabled:opacity-50 cursor-pointer"
                >
                  {submitting ? 'Đang lưu...' : groupForm.id ? 'Cập nhật nhóm' : 'Tạo nhóm mới'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* MODAL 2: Thêm/Sửa Danh mục con Cấp 2 (UI_30) */}
      {/* ========================================================= */}
      {categoryModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-xs">
          <div className="bg-white rounded-3xl shadow-2xl max-w-md w-full p-6 sm:p-7 border border-slate-100 animate-in zoom-in-95">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100">
              <h3 className="text-lg font-bold text-ink">
                {categoryForm.id ? 'Chỉnh sửa danh mục con' : 'Thêm danh mục con mới'}
              </h3>
              <button
                onClick={() => setCategoryModalOpen(false)}
                className="p-1.5 rounded-full text-slate-400 hover:text-ink hover:bg-surface-soft transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveCategory} className="mt-5 space-y-4">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-ink-muted mb-1.5">
                  Nhóm danh mục cha <span className="text-red-500">*</span>
                </label>
                <select
                  required
                  value={categoryForm.nhom_danh_muc_id}
                  onChange={(e) =>
                    setCategoryForm({ ...categoryForm, nhom_danh_muc_id: e.target.value })
                  }
                  className="w-full px-4 py-2.5 bg-surface-soft hover:bg-white hover:border-slate-300 border border-slate-200 rounded-xl text-sm text-ink focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand/20 focus:border-brand transition"
                >
                  <option value="">-- Chọn nhóm danh mục --</option>
                  {treeData.map((g) => (
                    <option
                      key={g.id}
                      value={g.id}
                      disabled={g.so_luong_muc_con >= 10 && g.id !== categoryForm.nhom_danh_muc_id}
                    >
                      {g.ten_nhom} ({g.so_luong_muc_con}/10 mục)
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-bold uppercase tracking-wider text-ink-muted">
                    Tên danh mục con <span className="text-red-500">*</span>
                  </label>
                  <span className="text-[11px] text-ink-muted">{categoryForm.ten_danh_muc.length}/60 ký tự</span>
                </div>
                <input
                  type="text"
                  required
                  maxLength={60}
                  value={categoryForm.ten_danh_muc}
                  onChange={(e) =>
                    setCategoryForm({ ...categoryForm, ten_danh_muc: e.target.value })
                  }
                  placeholder="Nhập tên danh mục"
                  className="w-full px-4 py-2.5 bg-surface-soft hover:bg-white hover:border-slate-300 border border-slate-200 rounded-xl text-sm text-ink focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand/20 focus:border-brand transition"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-bold uppercase tracking-wider text-ink-muted">
                    Mô tả danh mục con (Tùy chọn)
                  </label>
                  <span className="text-[11px] text-ink-muted">{categoryForm.mo_ta.length}/300 ký tự</span>
                </div>
                <textarea
                  rows={3}
                  maxLength={300}
                  value={categoryForm.mo_ta}
                  onChange={(e) =>
                    setCategoryForm({ ...categoryForm, mo_ta: e.target.value })
                  }
                  placeholder="Nhập mô tả..."
                  className="w-full px-4 py-2.5 bg-surface-soft hover:bg-white hover:border-slate-300 border border-slate-200 rounded-xl text-sm text-ink focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand/20 focus:border-brand transition"
                />
              </div>

              {categoryForm.ten_danh_muc.trim() && (
                <div className="p-3.5 rounded-2xl bg-surface-soft border border-slate-200/70 space-y-1">
                  <p className="text-[11px] font-semibold text-ink-muted">
                    Xem trước hiển thị trên bộ lọc khám phá
                  </p>
                  <p className="text-sm font-bold text-brand truncate">
                    {categoryForm.ten_danh_muc.trim()}
                  </p>
                  {categoryForm.mo_ta.trim() && (
                    <p className="text-xs text-ink-muted line-clamp-2">{categoryForm.mo_ta.trim()}</p>
                  )}
                </div>
              )}

              <div className="pt-4 border-t border-slate-100 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setCategoryModalOpen(false)}
                  className="px-4 py-2.5 rounded-full text-xs font-semibold text-ink-muted hover:bg-surface-soft transition cursor-pointer"
                >
                  Hủy bỏ
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2.5 bg-brand hover:bg-brand-hover text-white text-xs font-bold rounded-full shadow-md shadow-brand/20 transition disabled:opacity-50 cursor-pointer"
                >
                  {submitting ? 'Đang lưu...' : categoryForm.id ? 'Cập nhật mục con' : 'Thêm mục con'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* MODAL 3: Xác nhận xóa an toàn */}
      {/* ========================================================= */}
      {deleteConfirm.open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-xs">
          <div className="bg-white rounded-3xl shadow-2xl max-w-sm w-full p-6 border border-slate-100 animate-in zoom-in-95 text-center">
            <div className="w-12 h-12 rounded-full bg-red-50 text-red-600 flex items-center justify-center mx-auto mb-4">
              <Trash2 className="w-6 h-6" />
            </div>
            <h3 className="text-base font-bold text-ink">Xác nhận xóa danh mục</h3>
            <p className="text-xs text-ink-muted mt-2">
              Bạn có chắc chắn muốn xóa {deleteConfirm.type === 'group' ? 'nhóm' : 'danh mục con'}{' '}
              <strong className="text-ink">"{deleteConfirm.name}"</strong> không? Thao tác này không thể hoàn tác nếu danh mục chưa có địa điểm nào sử dụng.
            </p>

            <div className="mt-6 flex items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={() => setDeleteConfirm({ open: false, type: '', id: null, name: '' })}
                className="px-4 py-2.5 rounded-full text-xs font-semibold text-ink bg-surface-soft hover:bg-surface-muted transition cursor-pointer"
              >
                Hủy bỏ
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                className="px-5 py-2.5 bg-red-600 hover:bg-red-700 text-white text-xs font-bold rounded-full shadow-md shadow-red-600/20 transition cursor-pointer"
              >
                Xác nhận xóa
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
