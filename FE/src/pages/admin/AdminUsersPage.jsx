import React, { useState, useEffect } from 'react';
import adminService from '../../services/adminService';
import { toast } from '../../utils/toast';
import UserAvatar from '../../components/UserAvatar';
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
  Clock,
  Download,
  Eye,
  Mail,
  Phone,
  Calendar,
  BookOpen,
  Star,
  AlertTriangle,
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
  const [roleFilter, setRoleFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ total: 0, totalPages: 1 });

  // Modal Chi tiết & Khóa / Mở khóa (UI_32, UI_33)
  const [detailUser, setDetailUser] = useState(null);
  const [targetUser, setTargetUser] = useState(null);
  const [modalReason, setModalReason] = useState('');
  const [modalError, setModalError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const fetchUsers = async (
    targetPage = page,
    keyword = searchTerm,
    status = statusFilter,
    role = roleFilter
  ) => {
    setLoading(true);
    try {
      const res = await adminService.getUsers({
        page: targetPage,
        limit: 10,
        ...(keyword.trim() ? { search: keyword.trim() } : {}),
        ...(status ? { trang_thai: status } : {}),
        ...(role ? { vai_tro: role } : {}),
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
    fetchUsers(page, searchTerm, statusFilter, roleFilter);
  }, [page, statusFilter, roleFilter]);

  const handleSearch = (e) => {
    e.preventDefault();
    setPage(1);
    fetchUsers(1, searchTerm, statusFilter, roleFilter);
  };

  const handleExportUsersCsv = () => {
    if (users.length === 0) {
      toast.info('Không có dữ liệu tài khoản để xuất.');
      return;
    }
    const headers = ['ID', 'Ho ten', 'Ten dang nhap', 'Email', 'So dien thoai', 'Vai tro', 'So lich trinh', 'Trang thai'];
    const rows = users.map((u) => [
      `#USR-${u.id}`,
      `"${(u.ho_ten || '').replace(/"/g, '""')}"`,
      u.ten_dang_nhap || '',
      u.email || '',
      u.so_dien_thoai || '',
      u.vai_tro === 'admin' ? 'Quan tri vien' : 'Khach hang',
      u.so_lich_trinh || 0,
      u.trang_thai === 'bi_khoa' ? 'Bi khoa' : 'Hoat dong',
    ]);
    const csv = '\uFEFF' + [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `tripmate-nguoi-dung-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    toast.success('Đã xuất danh sách tài khoản (.CSV)');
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
    if (nextStatus === 'bi_khoa' && modalReason.trim().length < 10) {
      setModalError('Vui lòng nhập lý do khóa tài khoản (tối thiểu 10 ký tự).');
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
        toast.success(res.message || 'Cập nhật trạng thái tài khoản thành công.');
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
      {/* Top Navigation & Header (Stitch UI_31) */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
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

        <button
          type="button"
          onClick={handleExportUsersCsv}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-white border border-slate-200 hover:border-brand text-ink text-xs sm:text-sm font-semibold shadow-2xs transition cursor-pointer self-start md:self-auto shrink-0"
        >
          <Download className="w-4 h-4 text-brand" />
          <span>Xuất file Excel/CSV</span>
        </button>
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

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={roleFilter}
            onChange={(e) => {
              setPage(1);
              setRoleFilter(e.target.value);
            }}
            className="h-11 px-4 text-sm font-semibold bg-surface-soft rounded-full text-ink focus:outline-none cursor-pointer"
          >
            <option value="">Tất cả vai trò</option>
            <option value="khach_hang">Khách hàng</option>
            <option value="admin">Quản trị viên</option>
          </select>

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
                  <th className="py-4 px-4">Lịch trình đã tạo</th>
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
                          <UserAvatar
                            src={u.anh_dai_dien}
                            name={u.ho_ten}
                            sizeClass="w-10 h-10"
                            className="shadow-xs bg-surface-muted"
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

                      <td className="py-4 px-4 text-xs">
                        <p className="font-bold text-ink">{u.so_lich_trinh || 0} chuyến đi</p>
                        <p className="text-ink-muted mt-0.5">{u.so_cam_nang || 0} cẩm nang</p>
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

                      <td className="py-4 px-5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => setDetailUser(u)}
                            title="Xem chi tiết tài khoản"
                            className="w-8 h-8 rounded-full bg-surface-soft hover:bg-surface-muted text-brand inline-flex items-center justify-center transition cursor-pointer"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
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
                        </div>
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
      {/* MODAL CHI TIẾT TÀI KHOẢN NGƯỜI DÙNG (UI_32) */}
      {/* ======================================================== */}
      {detailUser && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setDetailUser(null)}
        >
          <div
            className="bg-white rounded-3xl max-w-2xl w-full p-6 sm:p-7 shadow-2xl border border-slate-100 max-h-[90vh] overflow-y-auto space-y-5 animate-in fade-in zoom-in-95 duration-150"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="flex items-start justify-between gap-3 pb-4 border-b border-slate-100">
              <div className="flex items-center gap-3.5">
                <UserAvatar
                  src={detailUser.anh_dai_dien}
                  name={detailUser.ho_ten}
                  sizeClass="w-14 h-14"
                  textClass="text-sm"
                  className="border-2 border-brand/25"
                />
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-lg font-extrabold text-ink">{detailUser.ho_ten}</h3>
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                        detailUser.trang_thai === 'bi_khoa'
                          ? 'bg-danger-soft text-danger'
                          : 'bg-surface-tint text-brand'
                      }`}
                    >
                      {detailUser.trang_thai === 'bi_khoa' ? 'Đang bị khóa' : 'Đang hoạt động'}
                    </span>
                  </div>
                  <p className="text-xs text-ink-muted mt-0.5">
                    @{detailUser.ten_dang_nhap} • Mã hồ sơ #USR-{detailUser.id} • Tham gia {detailUser.created_at_vn}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setDetailUser(null)}
                className="w-8 h-8 rounded-full bg-surface-soft hover:bg-surface-muted text-slate-400 hover:text-ink flex items-center justify-center shrink-0 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* 2-Column Info Bento (UI_32) */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Left: Thông tin tài khoản */}
              <div className="p-4 rounded-2xl bg-surface-soft space-y-2.5">
                <p className="text-[11px] font-bold uppercase tracking-wider text-ink-muted">
                  Thông tin tài khoản
                </p>
                <div className="p-2.5 rounded-xl bg-white flex items-center justify-between gap-2 text-xs">
                  <span className="text-ink-muted inline-flex items-center gap-1.5">
                    <Mail className="w-3.5 h-3.5 text-brand" />
                    Email
                  </span>
                  <span className="font-semibold text-ink truncate">{detailUser.email || '---'}</span>
                </div>
                <div className="p-2.5 rounded-xl bg-white flex items-center justify-between gap-2 text-xs">
                  <span className="text-ink-muted inline-flex items-center gap-1.5">
                    <Phone className="w-3.5 h-3.5 text-brand" />
                    Số điện thoại
                  </span>
                  <span className="font-semibold text-ink">{detailUser.so_dien_thoai || '---'}</span>
                </div>
                <div className="p-2.5 rounded-xl bg-white flex items-center justify-between gap-2 text-xs">
                  <span className="text-ink-muted">Vai trò</span>
                  <span className="px-2.5 py-0.5 rounded-full bg-surface-tint text-brand font-bold">
                    {detailUser.vai_tro === 'admin' ? 'Quản trị viên' : 'Khách hàng'}
                  </span>
                </div>
              </div>

              {/* Right: Hoạt động trên TripMate */}
              <div className="p-4 rounded-2xl bg-surface-soft space-y-2.5">
                <p className="text-[11px] font-bold uppercase tracking-wider text-ink-muted">
                  Hoạt động trên TripMate
                </p>
                <div className="grid grid-cols-3 gap-2">
                  <div className="p-3 rounded-xl bg-white text-center">
                    <Calendar className="w-4 h-4 text-brand mx-auto mb-1" />
                    <p className="text-lg font-extrabold text-ink">{detailUser.so_lich_trinh || 0}</p>
                    <p className="text-[11px] text-ink-muted">Lịch trình</p>
                  </div>
                  <div className="p-3 rounded-xl bg-white text-center">
                    <BookOpen className="w-4 h-4 text-brand mx-auto mb-1" />
                    <p className="text-lg font-extrabold text-ink">{detailUser.so_cam_nang || 0}</p>
                    <p className="text-[11px] text-ink-muted">Cẩm nang</p>
                  </div>
                  <div className="p-3 rounded-xl bg-white text-center">
                    <Star className="w-4 h-4 text-amber-500 mx-auto mb-1" />
                    <p className="text-lg font-extrabold text-ink">{detailUser.so_danh_gia || 0}</p>
                    <p className="text-[11px] text-ink-muted">Đánh giá</p>
                  </div>
                </div>

                {detailUser.trang_thai === 'bi_khoa' && (
                  <div className="p-3 rounded-xl bg-red-50 border border-red-100 text-xs text-red-800 space-y-1">
                    <p className="font-bold">Lý do khóa tài khoản:</p>
                    <p>{detailUser.ly_do_khoa || 'Không có ghi chú.'}</p>
                    {detailUser.thoi_gian_khoa_vn && (
                      <p className="text-[11px] text-red-600">
                        Thời gian khóa: {detailUser.thoi_gian_khoa_vn}
                      </p>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* Footer Actions */}
            <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setDetailUser(null)}
                className="px-4 py-2 rounded-full bg-surface-soft hover:bg-surface-muted text-ink text-xs font-bold cursor-pointer"
              >
                Đóng
              </button>
              {detailUser.vai_tro !== 'admin' && (
                <button
                  type="button"
                  onClick={() => {
                    const u = detailUser;
                    setDetailUser(null);
                    handleOpenModal(u);
                  }}
                  className={`px-5 py-2 rounded-full text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${
                    detailUser.trang_thai === 'bi_khoa'
                      ? 'bg-brand hover:bg-brand-hover'
                      : 'bg-danger hover:bg-red-700'
                  }`}
                >
                  {detailUser.trang_thai === 'bi_khoa' ? (
                    <>
                      <Unlock className="w-3.5 h-3.5" />
                      <span>Mở khóa tài khoản</span>
                    </>
                  ) : (
                    <>
                      <Lock className="w-3.5 h-3.5" />
                      <span>Khóa tài khoản</span>
                    </>
                  )}
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* MODAL KHÓA / MỞ KHÓA TÀI KHOẢN (UI_33) */}
      {/* ======================================================== */}
      {targetUser && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-slate-100 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div
                  className={`w-11 h-11 rounded-full flex items-center justify-center shrink-0 ${
                    targetUser.trang_thai === 'hoat_dong'
                      ? 'bg-red-50 text-danger'
                      : 'bg-surface-soft text-brand'
                  }`}
                >
                  {targetUser.trang_thai === 'hoat_dong' ? (
                    <ShieldAlert className="w-5 h-5" />
                  ) : (
                    <Unlock className="w-5 h-5" />
                  )}
                </div>
                <div>
                  <h3 className="text-lg font-extrabold text-ink">
                    {targetUser.trang_thai === 'hoat_dong'
                      ? 'Khóa tài khoản người dùng'
                      : 'Mở khóa tài khoản người dùng'}
                  </h3>
                  <p className="text-xs text-ink-muted">
                    Hành động kiểm duyệt quyền truy cập hệ thống TripMate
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

            {/* Target Account Card (UI_33) */}
            <div
              className={`mt-4 p-3.5 rounded-2xl border space-y-2 ${
                targetUser.trang_thai === 'hoat_dong'
                  ? 'bg-red-50/70 border-red-100'
                  : 'bg-surface-soft border-slate-200/70'
              }`}
            >
              <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider">
                <span className={targetUser.trang_thai === 'hoat_dong' ? 'text-danger' : 'text-brand'}>
                  Tài khoản mục tiêu
                </span>
                <span className="text-ink-muted">ID: #USR-{targetUser.id}</span>
              </div>
              <div className="flex items-center gap-3">
                <UserAvatar
                  src={targetUser.anh_dai_dien}
                  name={targetUser.ho_ten}
                  sizeClass="w-10 h-10"
                  className="border border-white shadow-2xs"
                />
                <div className="min-w-0">
                  <p className="text-sm font-bold text-ink truncate">{targetUser.ho_ten}</p>
                  <p className="text-xs text-ink-muted truncate">
                    {targetUser.email} • @{targetUser.ten_dang_nhap}
                  </p>
                </div>
              </div>
            </div>

            {targetUser.trang_thai === 'hoat_dong' && (
              <div className="mt-3 flex items-start gap-2 text-xs text-ink-muted leading-relaxed">
                <AlertTriangle className="w-4 h-4 text-danger shrink-0 mt-0.5" />
                <p>
                  Khi bị khóa, người dùng sẽ <strong className="text-ink">không thể đăng nhập</strong>, chỉnh sửa lịch trình hoặc đăng bài cẩm nang trên hệ thống TripMate.
                </p>
              </div>
            )}

            <form onSubmit={handleConfirmToggle} className="mt-4 space-y-4">
              {modalError && (
                <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-medium">
                  {modalError}
                </div>
              )}

              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="text-xs font-bold uppercase tracking-wider text-ink-muted">
                    {targetUser.trang_thai === 'hoat_dong'
                      ? 'Lý do khóa tài khoản *'
                      : 'Ghi chú mở khóa (Tùy chọn)'}
                  </label>
                  {targetUser.trang_thai === 'hoat_dong' && (
                    <span className="text-[11px] font-medium text-ink-muted">
                      Tối thiểu 10 ký tự ({modalReason.trim().length}/10)
                    </span>
                  )}
                </div>

                <textarea
                  rows="3"
                  required={targetUser.trang_thai === 'hoat_dong'}
                  value={modalReason}
                  onChange={(e) => setModalReason(e.target.value)}
                  placeholder={
                    targetUser.trang_thai === 'hoat_dong'
                      ? 'Nhập chi tiết lý do vi phạm chính sách cộng đồng, spam hoặc khiếu nại...'
                      : 'Nhập ghi chú xác nhận mở khóa...'
                  }
                  className="w-full px-4 py-3 text-sm bg-surface-soft border border-transparent focus:border-brand/30 focus:bg-white rounded-2xl text-ink focus:outline-none transition"
                />

                {targetUser.trang_thai === 'hoat_dong' && (
                  <div className="mt-2.5 space-y-1.5">
                    <p className="text-[11px] font-medium text-ink-muted">Gợi ý lý do xử lý nhanh:</p>
                    <div className="flex flex-wrap gap-1.5">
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
                  </div>
                )}
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => setTargetUser(null)}
                  className="px-5 py-2.5 rounded-full bg-surface-soft text-ink text-xs sm:text-sm font-semibold hover:bg-surface-muted cursor-pointer"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className={`px-5 py-2.5 rounded-full text-white text-xs sm:text-sm font-semibold shadow-sm disabled:opacity-50 inline-flex items-center gap-1.5 cursor-pointer ${
                    targetUser.trang_thai === 'hoat_dong'
                      ? 'bg-red-700 hover:bg-red-800'
                      : 'bg-brand hover:bg-brand-hover'
                  }`}
                >
                  {targetUser.trang_thai === 'hoat_dong' ? (
                    <Lock className="w-3.5 h-3.5" />
                  ) : (
                    <Unlock className="w-3.5 h-3.5" />
                  )}
                  <span>
                    {submitting
                      ? 'Đang xử lý...'
                      : targetUser.trang_thai === 'hoat_dong'
                      ? 'Xác nhận khóa'
                      : 'Xác nhận mở khóa'}
                  </span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
