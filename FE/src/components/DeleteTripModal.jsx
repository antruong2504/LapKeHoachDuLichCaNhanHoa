import React from 'react';
import { Trash2, X, Calendar, Users, MapPin, AlertTriangle, Compass } from 'lucide-react';

const formatDateVN = (dateStr) => {
  if (!dateStr) return '--';
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return '--';
  return d.toLocaleDateString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
};

const getDurationLabel = (trip) => {
  const daysFromArray = Array.isArray(trip?.ngays) ? trip.ngays.length : 0;
  let totalDays = daysFromArray;

  if (!totalDays && trip?.ngay_bat_dau && trip?.ngay_ket_thuc) {
    const start = new Date(trip.ngay_bat_dau);
    const end = new Date(trip.ngay_ket_thuc);
    const diff = Math.round((end - start) / (1000 * 60 * 60 * 24)) + 1;
    if (diff > 0) totalDays = diff;
  }

  totalDays = Math.max(1, totalDays || 1);
  const nights = Math.max(0, totalDays - 1);
  return nights > 0 ? `${totalDays} ngày ${nights} đêm` : `${totalDays} ngày`;
};

const DEFAULT_TRIP_IMAGE =
  'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?w=800';

const getTripThumbnail = (trip) => {
  if (!trip) return DEFAULT_TRIP_IMAGE;
  if (trip.tinh_thanh?.anh_dai_dien) return trip.tinh_thanh.anh_dai_dien;
  for (const day of trip.ngays || []) {
    for (const stop of day.chi_tiets || []) {
      if (stop.dia_diem?.anh_dai_dien) return stop.dia_diem.anh_dai_dien;
      if (stop.anh_dai_dien_luu) return stop.anh_dai_dien_luu;
    }
  }
  return DEFAULT_TRIP_IMAGE;
};

export default function DeleteTripModal({
  isOpen,
  trip,
  isDeleting = false,
  onClose,
  onConfirm,
}) {
  if (!isOpen || !trip) return null;

  const totalStops = Array.isArray(trip.ngays)
    ? trip.ngays.reduce((sum, d) => sum + (d.chi_tiets?.length || 0), 0)
    : 0;
  const durationText = getDurationLabel(trip);
  const membersCount = trip.so_luong_nguoi || 1;
  const thumbnail = getTripThumbnail(trip);

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl max-w-lg w-full p-6 sm:p-7 shadow-2xl border border-slate-100 animate-in fade-in zoom-in-95 duration-150">
        {/* Header: Icon + Title + Close button */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3.5">
            <div className="w-11 h-11 rounded-full bg-red-50 text-red-600 flex items-center justify-center shrink-0">
              <Trash2 className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-lg font-extrabold text-ink leading-snug">
                Xác nhận xóa lịch trình
              </h3>
              <p className="text-xs sm:text-sm text-ink-muted mt-0.5">
                Vui lòng kiểm tra kỹ trước khi hoàn tất thao tác xóa.
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={isDeleting}
            onClick={onClose}
            aria-label="Đóng"
            className="w-8 h-8 rounded-full bg-surface-soft hover:bg-surface-muted text-slate-400 hover:text-ink flex items-center justify-center shrink-0 transition cursor-pointer disabled:opacity-50"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Trip Preview Card + Warning */}
        <div className="mt-5 p-4 rounded-2xl bg-surface-soft space-y-3.5">
          <div className="flex items-start gap-3.5">
            <img
              src={thumbnail}
              alt={trip.ten_lich_trinh}
              onError={(e) => {
                if (e.currentTarget.src !== DEFAULT_TRIP_IMAGE) {
                  e.currentTarget.src = DEFAULT_TRIP_IMAGE;
                }
              }}
              className="w-16 h-16 rounded-xl object-cover shrink-0 border border-slate-200/70 bg-surface-tint"
            />

            <div className="min-w-0 flex-1 space-y-1.5">
              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-surface-tint text-brand text-[11px] font-bold">
                {durationText}
              </span>
              <p className="text-sm sm:text-base font-extrabold text-ink truncate">
                {trip.ten_lich_trinh}
              </p>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-ink-muted">
                <span className="inline-flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5 text-brand shrink-0" />
                  <span>
                    {formatDateVN(trip.ngay_bat_dau)} - {formatDateVN(trip.ngay_ket_thuc)}
                  </span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Users className="w-3.5 h-3.5 text-brand shrink-0" />
                  <span>{membersCount} thành viên</span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-brand shrink-0" />
                  <span>{totalStops} địa điểm đã lưu</span>
                </span>
              </div>
            </div>
          </div>

          <div className="p-3 rounded-xl bg-red-50 border border-red-100 text-red-700 text-xs leading-relaxed flex items-start gap-2.5">
            <AlertTriangle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
            <p>
              Hành động này sẽ xóa vĩnh viễn toàn bộ lịch trình, danh sách điểm dừng và ghi chú chi phí. Dữ liệu{' '}
              <span className="font-bold">không thể khôi phục</span> sau khi xóa.
            </p>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="mt-5 flex items-center justify-end gap-2.5">
          <button
            type="button"
            disabled={isDeleting}
            onClick={onClose}
            className="px-5 py-2.5 rounded-full bg-surface-soft hover:bg-surface-muted text-ink text-xs sm:text-sm font-bold transition cursor-pointer disabled:opacity-50"
          >
            Hủy bỏ
          </button>
          <button
            type="button"
            disabled={isDeleting}
            onClick={onConfirm}
            className="px-5 py-2.5 rounded-full bg-red-700 hover:bg-red-800 text-white text-xs sm:text-sm font-bold shadow-sm inline-flex items-center gap-2 transition cursor-pointer disabled:opacity-50"
          >
            <Trash2 className="w-4 h-4" />
            <span>{isDeleting ? 'Đang xóa...' : 'Xóa lịch trình'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
