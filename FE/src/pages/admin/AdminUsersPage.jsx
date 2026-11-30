import React, { useState, useEffect } from 'react';
import adminService from '../../services/adminService';
import {
  Users,
  Search,
  Lock,
  Unlock,
  ShieldAlert,
  CheckCircle2,
  Loader2,
  X,
  ChevronLeft,
  ChevronRight,
  Clock
} from 'lucide-react';

const QUICK_LOCK_REASONS = [
  'Spam bình luận quảng cáo trái phép',
  'Đăng tải nội dung vi phạm thuần phong mỹ tục',
  'Phát hiện hành vi gian lận hoặc giả mạo tài khoản',
];

export default function AdminUsersPage() {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ total: 0, totalPages: 1 });
  const [toastMsg, setToastMsg] = useState('');

  // Modal Khóa / Mở khóa (UI_32, UI_33)
  const [targetUser, setTargetUser] = useState(null);
  const [modalReason, setModalReason] = useState('');
  const [modalError, setModalError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const showToast = (msg) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(''), 4000);
  };

  const fetchUsers = async (targetPage = page, keyword = searchTerm, status = statusFilter) => {
    setLoading(true);
    try {
      const res = await adminService.getUsers({
        page: targetPage,
        limit: 10,
        ...(keyword.trim() ? { search: keyword.trim() } : {}),
        ...(status ? { trang_thai: status } : {}),
      });
      if (res.success) {
        setUsers(res.data || []);
        setPagination(res.pagination || { total: 0, totalPages: 1 });
      }
    } catch (err) {
      console.error('Lỗi tải danh sách tài khoản:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchUsers(page, searchTerm, statusFilter);
  }, [page, statusFilter]);

  const handleSearch = (e) => {
    e.preventDefault();
    setPage(1);
    fetchUsers(1, searchTerm, statusFilter);
  };

  const handleOpenModal = (userItem) => {
    setTargetUser(userItem);
    setModalReason('');
    setModalError('');
  };

  const handleConfirmToggle = async (e) => {
    e.preventDefault();
    setModalError('');

    const nextStatus = targetUser.trang_thai === 'hoat_dong' ? 'bi_khoa' : 'hoat_dong';
    if (nextStatus === 'bi_khoa' && !modalReason.trim()) {
      setModalError('Vui lòng nhập lý do khóa tài khoản.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await adminService.toggleUserStatus(targetUser.id, {
        trang_thai: nextStatus,
        ly_do_khoa: modalReason.trim(),
      });

      if (res.success && res.data?.user) {
        setUsers((prev) =>
          prev.map((u) => (u.id === targetUser.id ? res.data.user : u))
        );
        setTargetUser(null);
        showToast(res.message || 'Cập nhật trạng thái tài khoản thành công.');
      } else {
        throw new Error(res.message || 'Thao tác thất bại');
      }
    } catch (err) {
      setModalError(err.message || 'Có lỗi xảy ra khi cập nhật trạng thái tài khoản.');
    } finally {
      setSubmitting(false);
    }
  };

  const activeCount = users.filter((u) => u.trang_thai === 'hoat_dong').length;
  const lockedCount = users.filter((u) => u.trang_thai === 'bi_khoa').length;
  const adminCount = users.filter((u) => u.vai_tro === 'admin').length;

  return (
    <div className="space-y-6">
      {toastMsg && (
        <div className="fixed bottom-6 right-6 z-50 bg-emerald-600 text-white px-5 py-3 rounded-2xl shadow-xl flex items-center gap-2.5 text-sm font-semibold">
          <CheckCircle2 className="w-5 h-5 shrink-0" />
          <span>{toastMsg}</span>
        </div>
      )}

      {/* Top Navigation & Header (Stitch UI_31) */}
      <div className="space-y-1.5">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-ink-muted">
          <span>Bảng điều khiển</span>
          <span>›</span>
          <span>Quản trị hệ thống</span>
          <span>›</span>
          <span className="text-brand">Quản lý tài khoản</span>
        </div>
        <h1 className="text-2xl sm:text-[28px] font-bold text-ink tracking-tight">
          Quản lý tài khoản người dùng
        </h1>
        <p className="text-sm text-ink-muted max-w-2xl">
          Quản lý thông tin {pagination.total} người dùng, phân quyền quản trị và trạng thái hoạt động trên hệ thống TripMate.
        </p>
      </div>

      {/* 4 KPI Summary Cards (Stitch UI_31) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl p-4 shadow-xs border border-slate-100 flex flex-col justify-between gap-4">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
                TỔNG NGƯỜI DÙNG
              </p>
              <p className="text-2xl sm:text-[28px] font-bold text-ink mt-1">
                {pagination.total}
              </p>
            </div>
            <div className="w-11 h-11 rounded-xl bg-surface-tint text-brand flex items-center justify-center shrink-0">
              <Users className="w-5 h-5" />
            </div>
          </div>
          <p className="text-xs text-ink-muted">Toàn bộ tài khoản đã đăng ký</p>
        </div>

        <div className="bg-white rounded-2xl p-4 shadow-xs border border-slate-100 flex flex-col justify-between gap-4">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
                ĐANG HOẠT ĐỘNG
              </p>
              <p className="text-2xl sm:text-[28px] font-bold text-ink mt-1">{activeCount}</p>
            </div>
            <div className="w-11 h-11 rounded-xl bg-brand-glow/30 text-[#005048] flex items-center justify-center shrink-0">
              <CheckCircle2 className="w-5 h-5" />
            </div>
          </div>
          <div className="flex items-center gap-2 text-xs">
            <span className="px-2 py-0.5 rounded-full bg-brand-glow/40 text-[#005048] font-semibold">
              Trang hiện tại
            </span>
            <span className="text-ink-muted">trạng thái bình thường</span>
          </div>
        </div>

        <div className="bg-white rounded-2xl p-4 shadow-xs border border-slate-100 flex flex-col justify-between gap-4">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
                TÀI KHOẢN BỊ KHÓA
              </p>
              <p className="text-2xl sm:text-[28px] font-bold text-danger mt-1">
                {lockedCount}
              </p>
            </div>
            <div className="w-11 h-11 rounded-xl bg-danger-soft/40 text-danger flex items-center justify-center shrink-0">
              <Lock className="w-5 h-5" />
            </div>
          </div>
          <div className="flex items-center gap-1.5 text-xs font-medium text-danger">
            <span className="w-2 h-2 rounded-full bg-danger" />
            <span>Theo dõi xử lý vi phạm</span>
          </div>
        </div>

        <div className="bg-white rounded-2xl p-4 shadow-xs border border-slate-100 flex flex-col justify-between gap-4">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
                QUẢN TRỊ VIÊN
              </p>
              <p className="text-2xl sm:text-[28px] font-bold text-ink mt-1">{adminCount}</p>
            </div>
            <div className="w-11 h-11 rounded-xl bg-accent-soft/50 text-[#775a00] flex items-center justify-center shrink-0">
              <ShieldAlert className="w-5 h-5" />
            </div>
          </div>
          <p className="text-xs font-medium text-[#775a00]">Quản trị &amp; điều hành hệ thống</p>
        </div>
      </div>

      {/* Search & Filter Controls (Stitch UI_31) */}
      <div className="bg-white p-4 rounded-2xl border border-slate-100 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-3">
        <form onSubmit={handleSearch} className="flex-1 flex items-center gap-2.5 max-w-xl">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-ink-muted absolute left-4 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Tìm kiếm theo họ tên, email, số điện thoại..."
              className="w-full h-11 pl-11 pr-4 text-sm bg-surface-soft border border-transparent focus:border-brand/30 focus:bg-white rounded-full text-ink placeholder:text-ink-muted focus:outline-none transition"
            />
          </div>
          <button
            type="submit"
            className="h-11 px-6 rounded-full bg-brand hover:bg-brand-hover text-white text-sm font-semibold transition cursor-pointer shrink-0"
          >
            Tìm kiếm
          </button>
        </form>

        <div className="flex items-center gap-2.5">
          <select
            value={statusFilter}
            onChange={(e) => {
              setPage(1);
              setStatusFilter(e.target.value);
            }}
            className="h-11 px-4 text-sm font-semibold bg-surface-soft rounded-full text-ink focus:outline-none cursor-pointer"
          >
            <option value="">Tất cả trạng thái</option>
            <option value="hoat_dong">Đang hoạt động</option>
            <option value="bi_khoa">Đang bị khóa</option>
          </select>
        </div>
      </div>

      {/* Table 10 dòng/trang (Stitch UI_31) */}
      <div className="bg-white rounded-2xl border border-slate-100 shadow-xs overflow-hidden">
        {loading ? (
          <div className="py-16 text-center">
            <Loader2 className="w-8 h-8 text-brand animate-spin mx-auto mb-2" />
            <p className="text-xs text-ink-muted">Đang tải danh sách tài khoản...</p>
          </div>
        ) : users.length === 0 ? (
          <div className="py-16 text-center text-sm text-slate-400">
            Không tìm thấy tài khoản nào phù hợp.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-surface-soft/60 text-xs font-bold uppercase tracking-wider text-ink-muted">
                  <th className="py-4 px-5">Thông tin người dùng</th>
                  <th className="py-4 px-4">Liên hệ</th>
                  <th className="py-4 px-4">Vai trò / Phân quyền</th>
                  <th className="py-4 px-4">Trạng thái</th>
                  <th className="py-4 px-4">Thời gian khóa</th>
                  <th className="py-4 px-5 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {users.map((u) => {
                  const isLocked = u.trang_thai === 'bi_khoa';
                  return (
                    <tr key={u.id} className="hover:bg-surface transition">
                      <td className="py-4 px-5">
                        <div className="flex items-center gap-3">
                          <img
                            src={
                              u.anh_dai_dien ||
                              'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=100'
                            }
                            alt={u.ho_ten}
                            className="w-10 h-10 rounded-full object-cover shadow-xs shrink-0 bg-surface-muted"
                          />
                          <div className="min-w-0">
                            <p className="font-semibold text-ink truncate">{u.ho_ten}</p>
                            <p className="text-xs text-ink-muted truncate">
                              {u.email} <span className="text-brand font-medium">• #USR-{u.id}</span>
                            </p>
                          </div>
                        </div>
                      </td>

                      <td className="py-4 px-4 text-xs text-ink-muted">
                        <p className="font-medium text-ink">{u.so_dien_thoai || '---'}</p>
                        <p className="text-ink-muted mt-0.5">@{u.ten_dang_nhap}</p>
                      </td>

                      <td className="py-4 px-4">
                        <span
                          className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold ${
                            u.vai_tro === 'admin'
                              ? 'bg-surface-tint text-brand'
                              : 'bg-brand-glow/30 text-[#005048]'
                          }`}
                        >
                          {u.vai_tro === 'admin' ? 'Quản trị viên' : 'Khách hàng'}
                        </span>
                      </td>

                      <td className="py-4 px-4">
                        <span
                          className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold ${
                            isLocked
                              ? 'bg-danger-soft/50 text-danger'
                              : 'bg-brand-glow/20 text-brand'
                          }`}
                        >
                          <span
                            className={`w-2 h-2 rounded-full ${
                              isLocked ? 'bg-danger' : 'bg-brand-light'
                            }`}
                          />
                          <span>{isLocked ? 'Bị khóa' : 'Đang hoạt động'}</span>
                        </span>
                        {isLocked && u.ly_do_khoa && (
                          <p
                            className="text-[11px] text-danger mt-1 max-w-[200px] truncate"
                            title={u.ly_do_khoa}
                          >
                            Lý do: {u.ly_do_khoa}
                          </p>
                        )}
                      </td>

                      <td className="py-4 px-4 text-xs text-ink-muted">
                        {u.thoi_gian_khoa_vn ? (
                          <span className="inline-flex items-center gap-1 text-danger font-medium">
                            <Clock className="w-3.5 h-3.5" />
                            {u.thoi_gian_khoa_vn}
                          </span>
                        ) : (
                          '—'
                        )}
                      </td>

                      <td className="py-4 px-5 text-right">
                        {u.vai_tro !== 'admin' && (
                          <button
                            type="button"
                            onClick={() => handleOpenModal(u)}
                            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold transition cursor-pointer ${
                              isLocked
                                ? 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                                : 'bg-danger-soft/50 text-danger hover:bg-danger-soft'
                            }`}
                          >
                            {isLocked ? (
                              <>
                                <Unlock className="w-3.5 h-3.5" />
                                <span>Mở khóa</span>
                              </>
                            ) : (
                              <>
                                <Lock className="w-3.5 h-3.5" />
                                <span>Khóa tài khoản</span>
                              </>
                            )}
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination */}
        {pagination.totalPages > 1 && (
          <div className="px-5 py-3.5 bg-surface border-t border-slate-100 flex items-center justify-between text-xs text-ink-muted">
            <span>
              Trang {page} / {pagination.totalPages} (Tổng {pagination.total} tài khoản)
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
      {/* MODAL KHÓA / MỞ KHÓA TÀI KHOẢN (UI_32, UI_33) */}
      {/* ======================================================== */}
      {targetUser && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-slate-100">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100">
              <div className="flex items-center gap-3">
                <div
                  className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 ${
                    targetUser.trang_thai === 'hoat_dong'
                      ? 'bg-danger-soft/60 text-danger'
                      : 'bg-brand-glow/30 text-brand'
                  }`}
                >
                  {targetUser.trang_thai === 'hoat_dong' ? (
                    <ShieldAlert className="w-6 h-6" />
                  ) : (
                    <Unlock className="w-6 h-6" />
                  )}
                </div>
                <div>
                  <h3 className="text-lg font-bold text-ink">
                    {targetUser.trang_thai === 'hoat_dong'
                      ? 'Khóa tài khoản người dùng'
                      : 'Mở khóa tài khoản người dùng'}
                  </h3>
                  <p className="text-xs text-ink-muted">
                    {targetUser.ho_ten} (@{targetUser.ten_dang_nhap})
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setTargetUser(null)}
                className="w-8 h-8 rounded-full bg-surface-soft text-ink-muted hover:text-ink flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleConfirmToggle} className="mt-4 space-y-4">
              {modalError && (
                <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-medium">
                  {modalError}
                </div>
              )}

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-ink-muted mb-2">
                  {targetUser.trang_thai === 'hoat_dong'
                    ? 'Lý do khóa tài khoản (Bắt buộc) *'
                    : 'Ghi chú mở khóa (Tùy chọn)'}
                </label>

                {targetUser.trang_thai === 'hoat_dong' && (
                  <div className="flex flex-wrap gap-1.5 mb-2.5">
                    {QUICK_LOCK_REASONS.map((r) => (
                      <button
                        key={r}
                        type="button"
                        onClick={() => setModalReason(r)}
                        className="text-[11px] px-3 py-1 rounded-full bg-surface-soft hover:bg-danger-soft/50 hover:text-danger text-ink-muted font-medium transition cursor-pointer"
                      >
                        {r}
                      </button>
                    ))}
                  </div>
                )}

                <textarea
                  rows="3"
                  required={targetUser.trang_thai === 'hoat_dong'}
                  value={modalReason}
                  onChange={(e) => setModalReason(e.target.value)}
                  placeholder={
                    targetUser.trang_thai === 'hoat_dong'
                      ? 'Nhập lý do khóa tài khoản...'
                      : 'Nhập ghi chú xác nhận mở khóa...'
                  }
                  className="w-full px-4 py-3 text-sm bg-surface-soft border border-transparent focus:border-brand/30 focus:bg-white rounded-2xl text-ink focus:outline-none transition"
                />
              </div>

              <div className="flex items-center gap-3 pt-2">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => setTargetUser(null)}
                  className="flex-1 py-2.5 rounded-full bg-surface-soft text-ink text-xs sm:text-sm font-semibold hover:bg-surface-muted cursor-pointer"
                >
                  Hủy bỏ
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className={`flex-1 py-2.5 rounded-full text-white text-xs sm:text-sm font-semibold shadow-sm disabled:opacity-50 cursor-pointer ${
                    targetUser.trang_thai === 'hoat_dong'
                      ? 'bg-danger hover:bg-red-700'
                      : 'bg-brand hover:bg-brand-hover'
                  }`}
                >
                  {submitting
                    ? 'Đang xử lý...'
                    : targetUser.trang_thai === 'hoat_dong'
                    ? 'Xác nhận khóa'
                    : 'Xác nhận mở khóa'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
