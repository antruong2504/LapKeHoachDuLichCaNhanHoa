import React, { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { tripService } from '../services/tripService';
import {
  Calendar,
  MapPin,
  Clock,
  DollarSign,
  Users,
  Trash2,
  Edit3,
  Check,
  X,
  Sparkles,
  Compass,
  AlertTriangle,
  CheckCircle2,
  ShieldAlert,
  ArrowLeft,
  Navigation,
  Sun,
  Sunset,
  Moon,
  Info,
  CloudSun,
  Car,
  Lightbulb,
  Route,
  ExternalLink,
  Lock
} from 'lucide-react';

export default function TripDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [trip, setTrip] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Tab ngày đang xem
  const [activeDayIndex, setActiveDayIndex] = useState(0);

  // Chế độ chỉnh sửa thông tin (In-place edit với Optimistic Locking)
  const [isEditing, setIsEditing] = useState(false);
  const [editForm, setEditForm] = useState({
    ten_lich_trinh: '',
    ngan_sach_du_kien: 0,
    so_nguoi: 1,
    so_thich: '',
  });
  const [isSaving, setIsSaving] = useState(false);
  const [conflictError, setConflictError] = useState('');

  // Modal Xóa màu đỏ (UI_22)
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  // Chỉnh sửa tiêu đề ngày & từng chặng chi tiết
  const [editingDayId, setEditingDayId] = useState(null);
  const [dayTitleInput, setDayTitleInput] = useState('');
  const [isSavingDay, setIsSavingDay] = useState(false);

  const [editingStopId, setEditingStopId] = useState(null);
  const [stopEditForm, setStopEditForm] = useState({
    buoi: 'sang',
    thoi_gian_du_kien: '',
    phuong_tien_di_chuyen: '',
    thoi_gian_di_chuyen_phut: 0,
    khoang_cach_km: 0,
    chi_phi_uoc_tinh: 0,
    ghi_chu: '',
    luu_y: '',
    dia_chi_luu: '',
  });
  const [isSavingStop, setIsSavingStop] = useState(false);

  // Tải chi tiết lịch trình (PB09 - UI_21)
  const fetchTripDetail = async () => {
    setLoading(true);
    setError('');
    setConflictError('');
    try {
      const res = await tripService.getTripById(id);
      if (res.success && res.data) {
        setTrip(res.data);
        setEditForm({
          ten_lich_trinh: res.data.ten_lich_trinh || '',
          ngan_sach_du_kien: res.data.ngan_sach_du_kien || 0,
          so_nguoi: res.data.so_nguoi || 1,
          so_thich: res.data.so_thich || '',
        });
      } else {
        throw new Error(res.message || 'Không tìm thấy lịch trình');
      }
    } catch (err) {
      setError(err.message || 'Không thể tải chi tiết lịch trình');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!user) {
      navigate('/login');
      return;
    }
    fetchTripDetail();
  }, [id, user]);

  // Xử lý lưu chỉnh sửa với Khóa lạc quan (Optimistic Locking)
  const handleSaveEdit = async (e) => {
    e.preventDefault();
    setConflictError('');
    setIsSaving(true);

    try {
      const payload = {
        ten_lich_trinh: editForm.ten_lich_trinh.trim(),
        ngan_sach_du_kien: Number(editForm.ngan_sach_du_kien) || 0,
        so_nguoi: Number(editForm.so_nguoi) || 1,
        so_thich: editForm.so_thich || '',
        phien_ban: trip.phien_ban, // Gửi phiên bản hiện tại để kiểm tra khóa lạc quan
      };

      const res = await tripService.updateTrip(id, payload);
      if (res.success && res.data) {
        setTrip(res.data);
        setIsEditing(false);
      } else {
        throw new Error(res.message || 'Cập nhật lịch trình thất bại');
      }
    } catch (err) {
      if (err.response?.status === 409 || err.message?.includes('phiên khác') || err.message?.includes('xung đột')) {
        setConflictError(
          '⚠️ Xung đột phiên làm việc: Lịch trình này vừa được cập nhật bởi một phiên khác. Vui lòng tải lại trang để lấy dữ liệu mới nhất.'
        );
      } else {
        alert(err.message || 'Có lỗi xảy ra khi lưu thay đổi.');
      }
    } finally {
      setIsSaving(false);
    }
  };

  const handleSaveDayTitle = async (dayId) => {
    setIsSavingDay(true);
    try {
      const res = await tripService.updateTripDay(id, dayId, { ghi_chu: dayTitleInput });
      if (res.success && res.data) {
        setTrip(res.data);
        setEditingDayId(null);
      }
    } catch (err) {
      alert(err.message || 'Không thể cập nhật tiêu đề ngày');
    } finally {
      setIsSavingDay(false);
    }
  };

  const handleStartEditStop = (stop) => {
    setEditingStopId(stop.id);
    setStopEditForm({
      buoi: stop.buoi || 'sang',
      thoi_gian_du_kien: stop.thoi_gian_du_kien || '',
      phuong_tien_di_chuyen: stop.phuong_tien_di_chuyen || '',
      thoi_gian_di_chuyen_phut: stop.thoi_gian_di_chuyen_phut || 0,
      khoang_cach_km: stop.khoang_cach_km || 0,
      chi_phi_uoc_tinh: stop.chi_phi_uoc_tinh || 0,
      ghi_chu: stop.ghi_chu || '',
      luu_y: stop.luu_y || '',
      dia_chi_luu: stop.dia_chi_luu || '',
    });
  };

  const handleSaveStop = async (stopId) => {
    setIsSavingStop(true);
    try {
      const res = await tripService.updateTripStop(id, stopId, stopEditForm);
      if (res.success && res.data) {
        setTrip(res.data);
        setEditingStopId(null);
      }
    } catch (err) {
      alert(err.message || 'Không thể cập nhật chặng tham quan');
    } finally {
      setIsSavingStop(false);
    }
  };

  const handleDeleteStop = async (stopId) => {
    try {
      const res = await tripService.deleteTripStop(id, stopId);
      if (res.success && res.data) {
        setTrip(res.data);
      }
    } catch (err) {
      alert(err.message || 'Không thể xóa chặng tham quan');
    }
  };

  // Xử lý xóa lịch trình (UI_22)
  const handleConfirmDelete = async () => {
    setIsDeleting(true);
    try {
      const res = await tripService.deleteTrip(id);
      if (res.success) {
        navigate('/my-trips');
      } else {
        throw new Error(res.message || 'Xóa lịch trình thất bại');
      }
    } catch (err) {
      alert(err.message || 'Có lỗi xảy ra khi xóa lịch trình.');
      setIsDeleting(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center py-20">
        <div className="text-center">
          <div className="w-10 h-10 border-4 border-teal-600 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
          <p className="text-sm font-semibold text-slate-600">Đang tải chi tiết chuyến đi...</p>
        </div>
      </div>
    );
  }

  if (error || !trip) {
    return (
      <div className="min-h-screen bg-slate-50 py-16 px-4">
        <div className="max-w-md mx-auto text-center bg-white p-8 rounded-3xl border border-slate-200 shadow-sm">
          <AlertTriangle className="w-12 h-12 text-red-500 mx-auto mb-3" />
          <h2 className="text-lg font-bold text-slate-900 mb-1">Không thể mở lịch trình</h2>
          <p className="text-xs text-slate-500 mb-6">{error || 'Lịch trình không tồn tại hoặc đã bị xóa.'}</p>
          <Link
            to="/my-trips"
            className="px-5 py-2.5 rounded-xl bg-teal-600 text-white text-xs font-bold hover:bg-teal-700 transition"
          >
            Quay lại danh sách
          </Link>
        </div>
      </div>
    );
  }

  const isAi = trip.nguon_tao === 'ai';
  const currentDay = trip.ngays?.[activeDayIndex];
  const budget = Number(trip.ngan_sach_du_kien) || 0;
  const estimatedCost = Number(trip.tong_chi_phi_uoc_tinh) || 0;
  const isOverBudget = budget > 0 && estimatedCost > budget;

  return (
    <div className="min-h-screen bg-slate-50 py-10 px-4 sm:px-6 lg:px-8">
      <div className="max-w-5xl mx-auto">
        {/* Navigation Breadcrumb */}
        <div className="flex items-center justify-between mb-6">
          <Link
            to="/my-trips"
            className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-500 hover:text-teal-600 transition"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Về danh sách chuyến đi của tôi</span>
          </Link>

          {/* Quick Route Link */}
          <Link
            to="/map"
            className="inline-flex items-center gap-1.5 text-xs font-bold text-teal-700 hover:text-teal-800 bg-teal-50 hover:bg-teal-100 px-3 py-1.5 rounded-xl border border-teal-200 transition"
          >
            <Navigation className="w-3.5 h-3.5" />
            <span>Mở trên bản đồ & Lộ trình</span>
          </Link>
        </div>

        {/* Xung đột Optimistic Locking Alert */}
        {conflictError && (
          <div className="mb-6 p-4 rounded-2xl bg-amber-50 border border-amber-300 text-amber-900 text-sm flex items-center justify-between gap-3 shadow-sm">
            <div className="flex items-center gap-2.5">
              <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0" />
              <p className="font-medium text-xs sm:text-sm">{conflictError}</p>
            </div>
            <button
              onClick={fetchTripDetail}
              className="px-3.5 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold transition shrink-0"
            >
              Tải lại trang
            </button>
          </div>
        )}

        {/* ======================================================== */}
        {/* BANNER TỔNG QUAN LỊCH TRÌNH (UI_21) */}
        {/* ======================================================== */}
        <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-6 sm:p-8 mb-8">
          <div className="flex flex-col md:flex-row md:items-start justify-between gap-4 pb-6 border-b border-slate-100">
            <div className="flex-1">
              <div className="flex flex-wrap items-center gap-2 mb-2">
                <span
                  className={`px-3 py-1 rounded-xl text-xs font-bold flex items-center gap-1.5 ${
                    isAi
                      ? 'bg-amber-100 text-amber-800'
                      : 'bg-teal-100 text-teal-800'
                  }`}
                >
                  {isAi ? <Sparkles className="w-3.5 h-3.5 text-amber-600" /> : <Compass className="w-3.5 h-3.5 text-teal-600" />}
                  <span>{isAi ? 'Được tạo bởi Gemini AI' : 'Tự tạo thủ công'}</span>
                </span>

                <span className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 text-xs font-bold border border-slate-200">
                  Phiên bản: v{trip.phien_ban || 1}
                </span>

                <span className="text-xs text-slate-400">
                  Mã chuyến đi: #{trip.id}
                </span>
              </div>

              {!isEditing ? (
                <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
                  {trip.ten_lich_trinh || 'Lịch trình du lịch'}
                </h1>
              ) : (
                <div className="mt-2">
                  <label className="block text-xs font-bold uppercase text-slate-500 mb-1">Tên lịch trình</label>
                  <input
                    type="text"
                    value={editForm.ten_lich_trinh}
                    onChange={(e) => setEditForm({ ...editForm, ten_lich_trinh: e.target.value })}
                    className="w-full text-lg sm:text-xl font-bold px-3 py-2 bg-slate-50 border border-teal-300 rounded-xl text-slate-900 focus:bg-white focus:outline-none"
                  />
                </div>
              )}

              <p className="text-xs sm:text-sm text-slate-500 flex flex-wrap items-center gap-2 mt-2">
                <MapPin className="w-4 h-4 text-teal-600 shrink-0" />
                <span className="font-semibold text-slate-700">
                  {trip.ai_metadata?.ten_tinh_thanh || trip.tinh_thanh?.ten_tinh_thanh || 'Việt Nam'}
                </span>
                <span>•</span>
                <Calendar className="w-4 h-4 text-slate-400 shrink-0" />
                <span>
                  {new Date(trip.ngay_bat_dau).toLocaleDateString('vi-VN')} →{' '}
                  {new Date(trip.ngay_ket_thuc).toLocaleDateString('vi-VN')}
                </span>
              </p>
              {trip.ai_metadata?.tom_tat_chuyen_di && (
                <p className="text-xs sm:text-sm text-slate-600 mt-2.5 max-w-3xl leading-relaxed">
                  {trip.ai_metadata.tom_tat_chuyen_di}
                </p>
              )}
            </div>

            {/* Top Action Buttons: Chỉnh sửa & Xóa */}
            <div className="flex items-center gap-2 self-start md:self-auto shrink-0">
              {!isEditing ? (
                <button
                  type="button"
                  onClick={() => setIsEditing(true)}
                  className="px-4 py-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 text-xs sm:text-sm font-semibold transition flex items-center gap-1.5"
                >
                  <Edit3 className="w-4 h-4" />
                  <span>Sửa thông tin</span>
                </button>
              ) : (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={isSaving}
                    onClick={() => {
                      setIsEditing(false);
                      setEditForm({
                        ten_lich_trinh: trip.ten_lich_trinh || '',
                        ngan_sach_du_kien: trip.ngan_sach_du_kien || 0,
                        so_nguoi: trip.so_nguoi || 1,
                        so_thich: trip.so_thich || '',
                      });
                    }}
                    className="p-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-100 transition"
                    title="Hủy bỏ"
                  >
                    <X className="w-4 h-4" />
                  </button>

                  <button
                    type="button"
                    disabled={isSaving}
                    onClick={handleSaveEdit}
                    className="px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs sm:text-sm font-bold shadow-sm transition flex items-center gap-1.5"
                  >
                    <Check className="w-4 h-4" />
                    <span>{isSaving ? 'Đang lưu...' : 'Lưu thay đổi'}</span>
                  </button>
                </div>
              )}

              <button
                type="button"
                onClick={() => setShowDeleteModal(true)}
                className="p-2 rounded-xl border border-red-200 text-red-600 hover:bg-red-50 transition"
                title="Xóa lịch trình này"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Form chỉnh sửa inline nếu bật Edit mode */}
          {isEditing && (
            <div className="py-5 border-b border-slate-100 grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Ngân sách dự kiến (VNĐ)</label>
                <input
                  type="text"
                  inputMode="numeric"
                  placeholder="Nhập ngân sách"
                  value={
                    editForm.ngan_sach_du_kien !== '' && editForm.ngan_sach_du_kien !== null
                      ? Number(editForm.ngan_sach_du_kien).toLocaleString('vi-VN')
                      : ''
                  }
                  onChange={(e) => {
                    const raw = e.target.value.replace(/\D/g, '');
                    setEditForm({ ...editForm, ngan_sach_du_kien: raw ? Number(raw) : 0 });
                  }}
                  className="w-full px-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-800 font-semibold focus:outline-none focus:border-teal-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Số lượng người</label>
                <input
                  type="number"
                  min="1"
                  max="50"
                  value={editForm.so_nguoi}
                  onChange={(e) => setEditForm({ ...editForm, so_nguoi: Number(e.target.value) || 1 })}
                  className="w-full px-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-800 font-semibold focus:outline-none focus:border-teal-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Ghi chú sở thích</label>
                <input
                  type="text"
                  value={editForm.so_thich}
                  onChange={(e) => setEditForm({ ...editForm, so_thich: e.target.value })}
                  placeholder="Nhập sở thích hoặc ghi chú"
                  className="w-full px-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-800 focus:outline-none focus:border-teal-500"
                />
              </div>
              <div className="sm:col-span-3 flex items-center gap-2 text-[11px] text-slate-500 bg-slate-50 px-3 py-2 rounded-lg border border-slate-100">
                <Lock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                <span>
                  Ngày khởi hành/kết thúc và nguồn tạo được cố định. Các mục tên, ngân sách, số người, sở thích, tiêu đề ngày và chi tiết từng chặng đều có thể chỉnh sửa.
                </span>
              </div>
            </div>
          )}

          {/* Overview Stats */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mt-6">
            <div className="p-3.5 bg-slate-50 rounded-2xl border border-slate-100">
              <span className="text-xs text-slate-500 font-medium">Thời lượng & Quãng đường</span>
              <p className="text-sm font-bold text-slate-900 mt-0.5">
                {trip.ngays?.length || 1} ngày
                {trip.ai_metadata?.tong_quang_duong_km > 0 ? ` • ~${trip.ai_metadata.tong_quang_duong_km} km` : ''}
              </p>
            </div>
            <div className="p-3.5 bg-slate-50 rounded-2xl border border-slate-100">
              <span className="text-xs text-slate-500 font-medium">Số người</span>
              <p className="text-sm font-bold text-slate-900 mt-0.5">{trip.so_nguoi || 1} người</p>
            </div>
            <div className="p-3.5 bg-slate-50 rounded-2xl border border-slate-100">
              <span className="text-xs text-slate-500 font-medium">Ngân sách</span>
              <p className="text-sm font-bold text-slate-900 mt-0.5">
                {budget > 0 ? `${budget.toLocaleString('vi-VN')} đ` : 'Chưa đặt'}
              </p>
            </div>
            <div className="p-3.5 bg-slate-50 rounded-2xl border border-slate-100">
              <span className="text-xs text-slate-500 font-medium">Tổng chi phí ước tính</span>
              <p className="text-sm font-black text-teal-700 mt-0.5">
                {estimatedCost.toLocaleString('vi-VN')} đ
              </p>
            </div>
          </div>

          {trip.ai_metadata?.phan_bo_chi_phi && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-4">
              {[
                { label: 'Tham quan & Vé', value: trip.ai_metadata.phan_bo_chi_phi.tham_quan },
                { label: 'Ăn uống', value: trip.ai_metadata.phan_bo_chi_phi.an_uong },
                { label: 'Di chuyển', value: trip.ai_metadata.phan_bo_chi_phi.di_chuyen },
                { label: 'Lưu trú', value: trip.ai_metadata.phan_bo_chi_phi.luu_tru },
              ].map((item) => (
                <div key={item.label} className="px-3.5 py-2.5 rounded-xl bg-emerald-50/60 border border-emerald-100">
                  <p className="text-[11px] font-medium text-emerald-800">{item.label}</p>
                  <p className="text-xs sm:text-sm font-bold text-emerald-900 mt-0.5">
                    ~{Number(item.value || 0).toLocaleString('vi-VN')} đ
                  </p>
                </div>
              ))}
            </div>
          )}

          {Array.isArray(trip.ai_metadata?.goi_y_chuan_bi) && trip.ai_metadata.goi_y_chuan_bi.length > 0 && (
            <div className="mt-4 p-4 rounded-2xl bg-teal-50/70 border border-teal-100">
              <p className="text-xs font-bold text-teal-800 uppercase tracking-wider flex items-center gap-1.5 mb-2">
                <Lightbulb className="w-3.5 h-3.5 text-teal-600" />
                Gợi ý chuẩn bị theo thời tiết & hành trình
              </p>
              <ul className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs text-slate-700">
                {trip.ai_metadata.goi_y_chuan_bi.map((tip, idx) => (
                  <li key={idx} className="flex items-start gap-1.5">
                    <span className="text-teal-600 font-bold">•</span>
                    <span>{tip}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Cảnh báo vượt ngân sách */}
          {isOverBudget && (
            <div className="mt-5 p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-800 text-xs sm:text-sm flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
              <div>
                <span className="font-bold">Cảnh báo vượt ngân sách: </span>
                Chi phí ước tính ({estimatedCost.toLocaleString('vi-VN')} đ) đang cao hơn ngân sách dự kiến ({budget.toLocaleString('vi-VN')} đ).
              </div>
            </div>
          )}
        </div>

        {/* ======================================================== */}
        {/* DAY SELECTOR TABS & CHẶNG THAM QUAN */}
        {/* ======================================================== */}
        <div className="space-y-6">
          {/* Day Tabs */}
          <div className="flex items-center gap-2 overflow-x-auto pb-2 scrollbar-none">
            {(trip.ngays || []).map((day, idx) => (
              <button
                key={day.id}
                onClick={() => setActiveDayIndex(idx)}
                className={`px-5 py-3 rounded-2xl text-xs sm:text-sm font-bold shrink-0 transition flex items-center gap-2 ${
                  activeDayIndex === idx
                    ? 'bg-teal-600 text-white shadow-md shadow-teal-600/30'
                    : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-50'
                }`}
              >
                <Calendar className="w-4 h-4" />
                <span>Ngày {day.thu_tu_ngay}</span>
                <span className={`text-[11px] px-1.5 py-0.5 rounded-full ${
                  activeDayIndex === idx ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-600'
                }`}>
                  {day.chi_tiets?.length || 0} chặng
                </span>
              </button>
            ))}
          </div>

          {/* Chi tiết các chặng trong ngày được chọn */}
          {currentDay && (
            <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-6 sm:p-8">
              <div className="pb-6 border-b border-slate-100">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex-1">
                    <span className="text-xs font-bold text-teal-600 uppercase tracking-wider">
                      Kế hoạch Ngày {currentDay.thu_tu_ngay} • {new Date(currentDay.ngay_tham_quan).toLocaleDateString('vi-VN')}
                    </span>
                    {editingDayId === currentDay.id ? (
                      <div className="flex items-center gap-2 mt-1.5">
                        <input
                          type="text"
                          value={dayTitleInput}
                          onChange={(e) => setDayTitleInput(e.target.value)}
                          className="flex-1 px-3 py-1.5 text-sm font-bold bg-slate-50 border border-teal-300 rounded-xl text-slate-900 focus:bg-white focus:outline-none"
                        />
                        <button
                          type="button"
                          disabled={isSavingDay}
                          onClick={() => handleSaveDayTitle(currentDay.id)}
                          className="px-3 py-1.5 rounded-xl bg-teal-600 text-white text-xs font-bold hover:bg-teal-700 disabled:opacity-50"
                        >
                          {isSavingDay ? 'Đang lưu...' : 'Lưu'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingDayId(null)}
                          className="p-1.5 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-100"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    ) : (
                      <div className="flex items-center gap-2 mt-1">
                        <h3 className="text-xl font-bold text-slate-900">
                          {currentDay.ghi_chu || `Hành trình khám phá ${trip.tinh_thanh?.ten_tinh_thanh || ''}`}
                        </h3>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingDayId(currentDay.id);
                            setDayTitleInput(currentDay.ghi_chu || '');
                          }}
                          title="Sửa tiêu đề ngày"
                          className="p-1.5 rounded-lg text-slate-400 hover:text-teal-700 hover:bg-teal-50 transition cursor-pointer"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 mt-2.5">
                  {currentDay.thoi_tiet && (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-50 border border-amber-200 text-amber-800 text-xs font-semibold">
                      <CloudSun className="w-3.5 h-3.5 text-amber-600" />
                      <span>
                        {currentDay.thoi_tiet.nhiet_do}°C • {currentDay.thoi_tiet.mo_ta} • Ẩm {currentDay.thoi_tiet.do_am}%
                      </span>
                    </span>
                  )}
                  {currentDay.tong_quang_duong_km > 0 && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-sky-50 border border-sky-200 text-sky-800 text-xs font-semibold">
                      <Route className="w-3.5 h-3.5 text-sky-600" />
                      <span>~{currentDay.tong_quang_duong_km} km trong ngày</span>
                    </span>
                  )}
                  {currentDay.tong_chi_phi_ngay > 0 && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold">
                      <span>Chi phí ngày: ~{Number(currentDay.tong_chi_phi_ngay).toLocaleString('vi-VN')} đ</span>
                    </span>
                  )}
                </div>
              </div>

              {/* Danh sách các chặng dừng */}
              <div className="mt-6 space-y-5">
                {(currentDay.chi_tiets || []).length === 0 ? (
                  <div className="py-12 text-center text-slate-400 text-sm">
                    Ngày này chưa có điểm dừng nào.
                  </div>
                ) : (
                  currentDay.chi_tiets.map((stop, sIdx) => {
                    const getBuoiBadge = (buoi) => {
                      if (buoi === 'sang') return { label: 'Buổi Sáng', icon: <Sun className="w-3.5 h-3.5 text-amber-500" /> };
                      if (buoi === 'chieu') return { label: 'Buổi Chiều', icon: <Sunset className="w-3.5 h-3.5 text-orange-500" /> };
                      return { label: 'Buổi Tối', icon: <Moon className="w-3.5 h-3.5 text-indigo-500" /> };
                    };
                    const buoiInfo = getBuoiBadge(stop.buoi);

                    return (
                      <div
                        key={stop.id}
                        className={`p-5 rounded-2xl border transition duration-200 ${
                          stop.dia_diem_da_xoa
                            ? 'bg-amber-50/40 border-amber-300'
                            : 'bg-slate-50/50 border-slate-200 hover:bg-white hover:border-teal-200 hover:shadow-sm'
                        }`}
                      >
                        {/* ======================================================== */}
                        {/* CẢNH BÁO BẢO TOÀN SNAPSHOT KHI ĐỊA ĐIỂM GỐC BỊ XÓA MỀM */}
                        {/* ======================================================== */}
                        {stop.dia_diem_da_xoa && (
                          <div className="mb-4 p-3 rounded-xl bg-amber-100/80 border border-amber-300 text-amber-900 text-xs flex items-start gap-2.5">
                            <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                            <div>
                              <strong className="font-bold">Lưu ý địa điểm: </strong>
                              Điểm tham quan này hiện đã tạm ngưng hoạt động hoặc được gỡ bỏ khỏi hệ thống. Thông tin trên lịch trình của bạn được bảo toàn nguyên vẹn từ bản sao lưu (Snapshot).
                            </div>
                          </div>
                        )}

                        <div className="flex flex-col sm:flex-row gap-5 items-start">
                          {/* Ảnh đại diện chặng (lấy từ địa điểm hoặc ảnh fallback) */}
                          <div className="w-full sm:w-40 h-28 rounded-xl overflow-hidden bg-slate-200 shrink-0">
                            <img
                              src={
                                stop.dia_diem?.anh_dai_dien ||
                                stop.anh_dai_dien_luu ||
                                'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?w=500'
                              }
                              alt={stop.ten_dia_diem_luu}
                              className="w-full h-full object-cover"
                            />
                          </div>

                          {/* Chi tiết chặng */}
                          <div className="flex-1 min-w-0">
                            <div className="flex flex-wrap items-center gap-2 mb-1.5">
                              <span className="w-6 h-6 rounded-lg bg-teal-600 text-white font-bold text-xs flex items-center justify-center">
                                {sIdx + 1}
                              </span>

                              <span className="px-2.5 py-0.5 rounded-lg bg-teal-100 text-teal-800 text-xs font-bold flex items-center gap-1">
                                {buoiInfo.icon}
                                <span>{buoiInfo.label}</span>
                              </span>

                              <span className="text-xs text-slate-500 font-medium flex items-center gap-1">
                                <Clock className="w-3.5 h-3.5 text-slate-400" />
                                <span>{stop.thoi_gian_du_kien || 'Thời gian linh hoạt'}</span>
                              </span>

                              {stop.thoi_gian_di_chuyen_phut > 0 && (
                                <span className="text-xs font-medium text-sky-700 bg-sky-50 px-2 py-0.5 rounded-md">
                                  Di chuyển ~{stop.thoi_gian_di_chuyen_phut >= 60
                                    ? `${Math.floor(stop.thoi_gian_di_chuyen_phut / 60)}g ${stop.thoi_gian_di_chuyen_phut % 60}p`
                                    : `${stop.thoi_gian_di_chuyen_phut} phút`}
                                  {stop.khoang_cach_km ? ` (${stop.khoang_cach_km} km)` : ''}
                                </span>
                              )}

                              {stop.phuong_tien_di_chuyen && (
                                <span className="text-xs font-medium text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded-md flex items-center gap-1">
                                  <Car className="w-3 h-3" />
                                  <span>{stop.phuong_tien_di_chuyen}</span>
                                </span>
                              )}

                              {stop.chi_phi_uoc_tinh > 0 && (
                                <span className="text-xs font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md">
                                  ~{Number(stop.chi_phi_uoc_tinh).toLocaleString('vi-VN')} đ
                                </span>
                              )}
                            </div>

                            <div className="flex items-start justify-between gap-2">
                              <h4 className="text-base sm:text-lg font-bold text-slate-900 mb-1">
                                {stop.ten_dia_diem_luu}
                              </h4>
                              <div className="flex items-center gap-1.5 shrink-0">
                                {stop.vi_do_luu && stop.kinh_do_luu && (
                                  <a
                                    href={`https://www.google.com/maps/search/?api=1&query=${stop.vi_do_luu},${stop.kinh_do_luu}`}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="text-xs font-semibold text-teal-700 hover:text-teal-800 inline-flex items-center gap-1 px-2 py-1 rounded-lg hover:bg-teal-50"
                                  >
                                    <span>Bản đồ</span>
                                    <ExternalLink className="w-3 h-3" />
                                  </a>
                                )}
                                <button
                                  type="button"
                                  onClick={() =>
                                    editingStopId === stop.id ? setEditingStopId(null) : handleStartEditStop(stop)
                                  }
                                  className="text-xs font-semibold text-slate-600 hover:text-teal-700 inline-flex items-center gap-1 px-2 py-1 rounded-lg hover:bg-teal-50 cursor-pointer"
                                >
                                  <Edit3 className="w-3.5 h-3.5" />
                                  <span>{editingStopId === stop.id ? 'Đóng' : 'Sửa'}</span>
                                </button>
                                {(currentDay.chi_tiets?.length || 0) > 1 && (
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteStop(stop.id)}
                                    title="Xóa chặng này"
                                    className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 transition cursor-pointer"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                )}
                              </div>
                            </div>

                            {stop.dia_chi_luu && (
                              <p className="text-xs text-slate-500 flex items-center gap-1 mb-2">
                                <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                                <span className="truncate">{stop.dia_chi_luu}</span>
                              </p>
                            )}

                            {editingStopId === stop.id ? (
                              <div className="mt-3 p-4 rounded-2xl bg-white border border-teal-200 space-y-3">
                                <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
                                  <Lock className="w-3 h-3 text-slate-400" />
                                  <span>
                                    Tên điểm đến{stop.dia_diem_id ? ' & địa chỉ chuẩn CSDL' : ''} được giữ cố định; các thông tin bên dưới có thể chỉnh sửa tự do.
                                  </span>
                                </div>

                                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                                  <div>
                                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">Buổi</label>
                                    <select
                                      value={stopEditForm.buoi}
                                      onChange={(e) => setStopEditForm({ ...stopEditForm, buoi: e.target.value })}
                                      className="w-full px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-800"
                                    >
                                      <option value="sang">Buổi Sáng</option>
                                      <option value="chieu">Buổi Chiều</option>
                                      <option value="toi">Buổi Tối</option>
                                    </select>
                                  </div>
                                  <div>
                                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">Khung giờ</label>
                                    <input
                                      type="text"
                                      value={stopEditForm.thoi_gian_du_kien}
                                      onChange={(e) => setStopEditForm({ ...stopEditForm, thoi_gian_du_kien: e.target.value })}
                                      className="w-full px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-800"
                                    />
                                  </div>
                                  <div>
                                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">Chi phí dự kiến (VNĐ)</label>
                                    <input
                                      type="number"
                                      min="0"
                                      step="10000"
                                      value={stopEditForm.chi_phi_uoc_tinh}
                                      onChange={(e) => setStopEditForm({ ...stopEditForm, chi_phi_uoc_tinh: Number(e.target.value) || 0 })}
                                      className="w-full px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-800"
                                    />
                                  </div>
                                </div>

                                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                                  <div>
                                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">Phương tiện di chuyển</label>
                                    <input
                                      type="text"
                                      value={stopEditForm.phuong_tien_di_chuyen}
                                      onChange={(e) => setStopEditForm({ ...stopEditForm, phuong_tien_di_chuyen: e.target.value })}
                                      placeholder="Taxi, Xe máy, Đi bộ..."
                                      className="w-full px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-800"
                                    />
                                  </div>
                                  <div>
                                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">Thời gian di chuyển (phút)</label>
                                    <input
                                      type="number"
                                      min="0"
                                      value={stopEditForm.thoi_gian_di_chuyen_phut}
                                      onChange={(e) => setStopEditForm({ ...stopEditForm, thoi_gian_di_chuyen_phut: Number(e.target.value) || 0 })}
                                      className="w-full px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-800"
                                    />
                                  </div>
                                  <div>
                                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">Quãng đường (km)</label>
                                    <input
                                      type="number"
                                      min="0"
                                      step="0.1"
                                      value={stopEditForm.khoang_cach_km}
                                      onChange={(e) => setStopEditForm({ ...stopEditForm, khoang_cach_km: Number(e.target.value) || 0 })}
                                      className="w-full px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-800"
                                    />
                                  </div>
                                </div>

                                {!stop.dia_diem_id && (
                                  <div>
                                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">Địa chỉ</label>
                                    <input
                                      type="text"
                                      value={stopEditForm.dia_chi_luu}
                                      onChange={(e) => setStopEditForm({ ...stopEditForm, dia_chi_luu: e.target.value })}
                                      className="w-full px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-800"
                                    />
                                  </div>
                                )}

                                <div>
                                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                                    Các hoạt động chi tiết (nhấn Enter để xuống dòng)
                                  </label>
                                  <textarea
                                    rows="3"
                                    value={stopEditForm.ghi_chu}
                                    onChange={(e) => setStopEditForm({ ...stopEditForm, ghi_chu: e.target.value })}
                                    className="w-full px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-800 resize-y"
                                  />
                                </div>

                                <div>
                                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">Lưu ý / Mẹo tham quan</label>
                                  <input
                                    type="text"
                                    value={stopEditForm.luu_y}
                                    onChange={(e) => setStopEditForm({ ...stopEditForm, luu_y: e.target.value })}
                                    className="w-full px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-800"
                                  />
                                </div>

                                <div className="flex justify-end gap-2 pt-1">
                                  <button
                                    type="button"
                                    onClick={() => setEditingStopId(null)}
                                    className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                                  >
                                    Hủy
                                  </button>
                                  <button
                                    type="button"
                                    disabled={isSavingStop}
                                    onClick={() => handleSaveStop(stop.id)}
                                    className="px-4 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold disabled:opacity-50"
                                  >
                                    {isSavingStop ? 'Đang lưu...' : 'Lưu chặng'}
                                  </button>
                                </div>
                              </div>
                            ) : (
                              <>
                                {stop.ghi_chu && (
                                  <p className="text-xs sm:text-sm text-slate-700 leading-relaxed whitespace-pre-line bg-white p-3 rounded-xl border border-slate-100 mt-2">
                                    {stop.ghi_chu}
                                  </p>
                                )}
                                {stop.luu_y && (
                                  <p className="mt-2 text-xs text-amber-800 bg-amber-50/70 border border-amber-100 px-3 py-2 rounded-xl flex items-start gap-1.5">
                                    <Lightbulb className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5" />
                                    <span>{stop.luu_y}</span>
                                  </p>
                                )}
                              </>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          )}
        </div>

        {/* ======================================================== */}
        {/* MODAL XÁC NHẬN XÓA MÀU ĐỎ (UI_22) */}
        {/* ======================================================== */}
        {showDeleteModal && (
          <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="bg-white rounded-3xl max-w-md w-full p-6 sm:p-7 shadow-2xl border border-red-100 animate-in fade-in zoom-in-95 duration-150">
              <div className="w-14 h-14 rounded-2xl bg-red-100 text-red-600 flex items-center justify-center mx-auto mb-4">
                <ShieldAlert className="w-8 h-8" />
              </div>

              <div className="text-center mb-6">
                <h3 className="text-lg sm:text-xl font-black text-slate-900 mb-1">
                  Xác nhận xóa vĩnh viễn?
                </h3>
                <p className="text-xs sm:text-sm text-slate-600">
                  Bạn có chắc chắn muốn xóa lịch trình:
                </p>
                <p className="text-sm font-bold text-red-600 bg-red-50 p-2.5 rounded-xl border border-red-100 mt-2 truncate">
                  "{trip.ten_lich_trinh}"
                </p>
                <p className="text-[11px] text-slate-400 mt-2">
                  Dữ liệu lịch trình và tất cả chặng dừng sẽ bị xóa vĩnh viễn. Hành động này không thể hoàn tác.
                </p>
              </div>

              <div className="flex items-center gap-3">
                <button
                  type="button"
                  disabled={isDeleting}
                  onClick={() => setShowDeleteModal(false)}
                  className="flex-1 py-3 px-4 rounded-xl border border-slate-200 text-slate-700 text-xs sm:text-sm font-bold hover:bg-slate-100 transition"
                >
                  Hủy bỏ
                </button>
                <button
                  type="button"
                  disabled={isDeleting}
                  onClick={handleConfirmDelete}
                  className="flex-1 py-3 px-4 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs sm:text-sm font-bold shadow-md shadow-red-600/30 transition flex items-center justify-center gap-2"
                >
                  <Trash2 className="w-4 h-4" />
                  <span>{isDeleting ? 'Đang xóa...' : 'Xác nhận xóa'}</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
