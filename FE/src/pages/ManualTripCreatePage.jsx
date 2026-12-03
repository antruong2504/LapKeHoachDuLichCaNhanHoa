import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import { MapContainer, TileLayer, Marker, Popup, Polyline, useMap } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { useAuth } from '../context/AuthContext';
import { toast } from '../utils/toast';
import { destinationService } from '../services/destinationService';
import { tripService } from '../services/tripService';
import mapService from '../services/mapService';
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
  useSortable,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import {
  Calendar,
  MapPin,
  Clock,
  DollarSign,
  Users,
  Plus,
  Trash2,
  GripVertical,
  BookmarkCheck,
  AlertTriangle,
  CheckCircle2,
  Sparkles,
  Search,
  Sun,
  Sunset,
  Moon,
  Compass,
  ArrowRight,
  Layers,
  X,
  Info,
  Car,
  Lightbulb,
  ExternalLink,
  Maximize2,
  ChevronLeft,
  ChevronRight
} from 'lucide-react';

const calcRoadKm = (lat1, lon1, lat2, lon2) => {
  if (!lat1 || !lon1 || !lat2 || !lon2) return 0;
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) ** 2;
  const straightKm = R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(straightKm * 1.25 * 10) / 10;
};

function ManualMapAutoBounds({ points }) {
  const map = useMap();
  useEffect(() => {
    if (points.length > 0) {
      const bounds = L.latLngBounds(points.map((p) => [p.lat, p.lng]));
      map.fitBounds(bounds, { padding: [36, 36], maxZoom: 14 });
    }
  }, [points, map]);
  return null;
}

const createDayPinIcon = (num) =>
  L.divIcon({
    className: 'custom-day-pin',
    html: `<div style="width:28px;height:28px;border-radius:9999px;background:#006b5f;color:#fff;font-weight:700;font-size:12px;display:flex;align-items:center;justify-content:center;border:2px solid #fff;box-shadow:0 4px 10px rgba(0,0,0,0.25);">${num}</div>`,
    iconSize: [28, 28],
    iconAnchor: [14, 14],
  });

// Sortable Stop Component cho từng chặng tham quan
function SortableStopCard({
  id,
  stop,
  index,
  onUpdateStop,
  onRemoveStop,
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.6 : 1,
    zIndex: isDragging ? 50 : 1,
  };

  const getBuoiBadge = (buoi) => {
    if (buoi === 'sang') return { label: 'Sáng', icon: <Sun className="w-3.5 h-3.5 text-amber-500" />, bg: 'bg-amber-50 text-amber-800 border-amber-200' };
    if (buoi === 'chieu') return { label: 'Chiều', icon: <Sunset className="w-3.5 h-3.5 text-orange-500" />, bg: 'bg-orange-50 text-orange-800 border-orange-200' };
    return { label: 'Tối', icon: <Moon className="w-3.5 h-3.5 text-indigo-500" />, bg: 'bg-indigo-50 text-indigo-800 border-indigo-200' };
  };

  const buoiInfo = getBuoiBadge(stop.buoi);

  return (
    <div
      ref={setNodeRef}
      style={style}
      className="p-4 sm:p-5 rounded-3xl bg-white border border-slate-100 shadow-xs hover:border-brand/40 hover:shadow-md transition-all duration-200 group overflow-hidden"
    >
      <div className="flex items-start gap-3 sm:gap-4">
        {/* Drag Handle */}
        <button
          type="button"
          {...attributes}
          {...listeners}
          className="mt-2 text-slate-400 hover:text-brand cursor-grab active:cursor-grabbing p-1 rounded-lg hover:bg-surface-soft transition"
          title="Kéo thả để sắp xếp thứ tự chặng"
        >
          <GripVertical className="w-5 h-5" />
        </button>

        {/* Số thứ tự chặng */}
        <div className="w-8 h-8 rounded-full bg-brand text-white font-bold text-sm flex items-center justify-center shrink-0 shadow-sm mt-1">
          {index + 1}
        </div>

        {/* Ảnh đại diện chặng nếu có */}
        {stop.anh_dai_dien && (
          <div className="w-20 h-20 rounded-2xl overflow-hidden bg-surface-soft shrink-0 hidden sm:block">
            <img
              src={stop.anh_dai_dien}
              alt={stop.ten_dia_diem_luu}
              className="w-full h-full object-cover"
            />
          </div>
        )}

        {/* Thông tin chặng & các trường chỉnh sửa */}
        <div className="flex-1 min-w-0 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
            <div className="min-w-0 flex-1">
              <h4 className="text-sm sm:text-base font-bold text-ink group-hover:text-brand transition flex flex-wrap items-center gap-x-2 gap-y-1">
                <span className="break-words">{stop.ten_dia_diem_luu}</span>
                {stop.vi_do_luu && stop.kinh_do_luu && (
                  <a
                    href={`https://www.google.com/maps/search/?api=1&query=${stop.vi_do_luu},${stop.kinh_do_luu}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[11px] font-semibold text-brand hover:underline inline-flex items-center gap-0.5 shrink-0"
                  >
                    <span>Bản đồ</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                )}
              </h4>
              {stop.dia_chi_luu && (
                <p className="text-xs text-ink-muted flex items-center gap-1 mt-0.5 min-w-0">
                  <MapPin className="w-3 h-3 shrink-0 text-brand" />
                  <span className="truncate">{stop.dia_chi_luu}</span>
                </p>
              )}
            </div>

            {/* Buổi & Xóa */}
            <div className="flex items-center gap-2 shrink-0 self-start">
              <select
                value={stop.buoi || 'sang'}
                onChange={(e) => onUpdateStop(index, { buoi: e.target.value })}
                className="text-xs font-semibold px-3 py-1.5 rounded-full bg-surface-soft text-ink focus:outline-none focus:ring-2 focus:ring-brand/20"
              >
                <option value="sang">🌅 Buổi Sáng</option>
                <option value="chieu">🌇 Buổi Chiều</option>
                <option value="toi">🌙 Buổi Tối</option>
              </select>

              <button
                type="button"
                onClick={() => onRemoveStop(index)}
                className="p-1.5 rounded-full text-slate-400 hover:text-red-600 hover:bg-red-50 transition cursor-pointer"
                title="Xóa chặng này"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Thời gian, Chi phí, Phương tiện */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-2 border-t border-slate-100">
            <div>
              <label className="block text-[11px] font-bold text-ink-muted mb-1 flex items-center gap-1 whitespace-nowrap">
                <Clock className="w-3 h-3 text-slate-400 shrink-0" />
                <span>Thời gian</span>
              </label>
              <input
                type="text"
                value={stop.thoi_gian_du_kien || ''}
                onChange={(e) => onUpdateStop(index, { thoi_gian_du_kien: e.target.value })}
                placeholder="Nhập khung giờ"
                className="w-full px-3 py-1.5 text-xs bg-surface-soft rounded-xl text-ink font-medium focus:bg-white focus:outline-none focus:ring-1 focus:ring-brand"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-ink-muted mb-1 flex items-center gap-1 whitespace-nowrap">
                <DollarSign className="w-3 h-3 text-slate-400 shrink-0" />
                <span>Chi phí (VNĐ)</span>
              </label>
              <input
                type="number"
                step="any"
                min="0"
                value={stop.chi_phi_uoc_tinh || 0}
                onChange={(e) => onUpdateStop(index, { chi_phi_uoc_tinh: Number(e.target.value) || 0 })}
                className="w-full px-3 py-1.5 text-xs bg-surface-soft rounded-xl text-ink font-semibold focus:bg-white focus:outline-none focus:ring-1 focus:ring-brand"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-ink-muted mb-1 flex items-center gap-1 whitespace-nowrap">
                <Car className="w-3 h-3 text-slate-400 shrink-0" />
                <span>Phương tiện</span>
              </label>
              <input
                type="text"
                value={stop.phuong_tien_di_chuyen || ''}
                onChange={(e) => onUpdateStop(index, { phuong_tien_di_chuyen: e.target.value })}
                placeholder="Taxi, Xe máy..."
                className="w-full px-3 py-1.5 text-xs bg-surface-soft rounded-xl text-ink font-medium focus:bg-white focus:outline-none focus:ring-1 focus:ring-brand"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block text-[11px] font-semibold text-ink-muted mb-1">
                Di chuyển (phút)
              </label>
              <input
                type="number"
                min="0"
                value={stop.thoi_gian_di_chuyen_phut || 0}
                onChange={(e) =>
                  onUpdateStop(index, { thoi_gian_di_chuyen_phut: Number(e.target.value) || 0 })
                }
                className="w-full px-3 py-1.5 text-xs bg-surface-soft rounded-xl text-ink focus:bg-white focus:outline-none focus:ring-1 focus:ring-brand"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-ink-muted mb-1">
                Quãng đường (km)
              </label>
              <input
                type="number"
                min="0"
                step="0.1"
                value={stop.khoang_cach_km || 0}
                onChange={(e) => onUpdateStop(index, { khoang_cach_km: Number(e.target.value) || 0 })}
                className="w-full px-3 py-1.5 text-xs bg-surface-soft rounded-xl text-ink focus:bg-white focus:outline-none focus:ring-1 focus:ring-brand"
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-ink-muted mb-1">
              Các hoạt động tại điểm này
            </label>
            <textarea
              rows="2"
              value={stop.ghi_chu || ''}
              onChange={(e) => onUpdateStop(index, { ghi_chu: e.target.value })}
              placeholder="Nhập các hoạt động tại điểm này"
              className="w-full px-3 py-2 text-xs bg-surface-soft rounded-xl text-ink placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-1 focus:ring-brand resize-y"
            />
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-ink-muted mb-1 flex items-center gap-1">
              <Lightbulb className="w-3 h-3 text-amber-500 shrink-0" />
              <span>Lưu ý / Mẹo tham quan</span>
            </label>
            <input
              type="text"
              value={stop.luu_y || ''}
              onChange={(e) => onUpdateStop(index, { luu_y: e.target.value })}
              placeholder="Nhập lưu ý giờ mở cửa, trang phục, đặt chỗ..."
              className="w-full px-3 py-2 text-xs bg-amber-50/60 rounded-xl text-ink placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-1 focus:ring-amber-400"
            />
          </div>
        </div>
      </div>
    </div>
  );
}

export default function ManualTripCreatePage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { user } = useAuth();
  const manualDayTabsRef = useRef(null);
  const prefillStops = location.state?.prefillStops;
  const prefillProvinceId = location.state?.prefillProvinceId;

  // Tỉnh thành & địa điểm
  const [provinces, setProvinces] = useState([]);
  const [loadingProvinces, setLoadingProvinces] = useState(true);
  const [availableDestinations, setAvailableDestinations] = useState([]);
  const [loadingDestinations, setLoadingDestinations] = useState(false);

  // Form thông tin chung
  const [tripInfo, setTripInfo] = useState({
    ten_lich_trinh: '',
    tinh_thanh_id: '',
    ngay_bat_dau: '',
    ngay_ket_thuc: '',
    ngan_sach_du_kien: 5000000,
    so_nguoi: 2,
    so_thich: '',
  });

  // Cấu trúc ngày & chặng
  const [days, setDays] = useState([
    {
      thu_tu_ngay: 1,
      ngay_tham_quan: '',
      ghi_chu: 'Ngày 1: Khởi hành và khám phá các điểm nổi bật',
      cac_chang: [],
    },
  ]);
  const [activeDayIndex, setActiveDayIndex] = useState(0);

  // Modal thêm địa điểm từ CSDL & Tìm nhanh
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [searchModalKeyword, setSearchModalKeyword] = useState('');
  const [modalProvinceId, setModalProvinceId] = useState('all');
  const [quickSearch, setQuickSearch] = useState('');
  const [showQuickDropdown, setShowQuickDropdown] = useState(false);

  // Bản đồ OSRM thực tế & Modal phóng to
  const [roadRoute, setRoadRoute] = useState({ coords: [], distanceKm: null, durationMin: null });
  const [showExpandedMap, setShowExpandedMap] = useState(false);

  // Trạng thái lưu
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [successTripId, setSuccessTripId] = useState(null);

  // DnD sensors
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  // Tải danh sách tỉnh thành ban đầu
  useEffect(() => {
    const fetchProvinces = async () => {
      try {
        const res = await destinationService.getProvinces();
        const data = res.data || res;
        if (Array.isArray(data) && data.length > 0) {
          setProvinces(data);
          const preferredProv =
            prefillProvinceId &&
            data.find((p) => p.id.toString() === prefillProvinceId.toString());
          if (preferredProv) {
            setTripInfo((prev) => ({
              ...prev,
              tinh_thanh_id: preferredProv.id.toString(),
              ten_lich_trinh: `Kỳ nghỉ tự túc ${preferredProv.ten_tinh_thanh}`,
            }));
          }
        }
      } catch (err) {
        console.error('Lỗi tải tỉnh thành:', err);
      } finally {
        setLoadingProvinces(false);
      }
    };
    fetchProvinces();

    // Thiết lập ngày mặc định (mặc định 1 ngày, qua ngày 2 chỉ khi khách hàng bấm Thêm ngày)
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    const startStr = tomorrow.toISOString().split('T')[0];

    setTripInfo((prev) => ({
      ...prev,
      ngay_bat_dau: startStr,
      ngay_ket_thuc: startStr,
    }));

    // Khởi tạo mặc định 1 ngày
    const initialStops = Array.isArray(prefillStops) && prefillStops.length > 0
      ? prefillStops.map((place, idx) => {
          const prev = idx > 0 ? prefillStops[idx - 1] : null;
          const roadKm = prev
            ? calcRoadKm(
                Number(prev.vi_do),
                Number(prev.kinh_do),
                Number(place.vi_do),
                Number(place.kinh_do)
              )
            : 0;
          const moveMin =
            roadKm > 0 ? Math.max(5, Math.round((roadKm / (roadKm > 35 ? 50 : 30)) * 60)) : 0;
          const defaultTime =
            idx === 0 ? '08:30 - 11:30' : idx === 1 ? '14:00 - 16:30' : '18:30 - 21:00';
          return {
            dia_diem_id: place.id ? place.id.toString() : null,
            thu_tu: idx + 1,
            buoi: idx === 0 ? 'sang' : idx === 1 ? 'chieu' : 'toi',
            thoi_gian_du_kien: defaultTime,
            ten_dia_diem_luu: place.ten_dia_diem,
            dia_chi_luu: place.dia_chi || '',
            vi_do_luu: Number(place.vi_do),
            kinh_do_luu: Number(place.kinh_do),
            anh_dai_dien: place.anh_dai_dien || '',
            chi_phi_uoc_tinh: place.gia_tham_quan ? Number(place.gia_tham_quan) : 100000,
            phuong_tien_di_chuyen:
              roadKm > 35 ? 'Ô tô / Xe khách' : roadKm > 1.5 ? 'Taxi / Xe máy' : 'Đi bộ / Taxi',
            thoi_gian_di_chuyen_phut: moveMin,
            khoang_cach_km: roadKm,
            luu_y: '',
            ghi_chu: `Tham quan ${place.ten_dia_diem}`,
          };
        })
      : [];

    setDays([
      {
        thu_tu_ngay: 1,
        ngay_tham_quan: startStr,
        ghi_chu: 'Ngày 1: Khám phá các điểm đến nổi bật',
        cac_chang: initialStops,
      },
    ]);
  }, []);

  // Tải danh sách địa điểm theo tỉnh đang lọc (hỗ trợ tất cả tỉnh/thành)
  useEffect(() => {
    const fetchDestinations = async () => {
      setLoadingDestinations(true);
      try {
        const params = { limit: 80 };
        const filterProv = modalProvinceId === 'all' ? '' : modalProvinceId || tripInfo.tinh_thanh_id;
        if (filterProv) params.tinh_thanh_id = filterProv;
        const res = await destinationService.getDestinations(params);
        const list = res.data?.danh_sach || res.data || [];
        setAvailableDestinations(Array.isArray(list) ? list : []);
      } catch (err) {
        console.error('Lỗi tải địa điểm:', err);
      } finally {
        setLoadingDestinations(false);
      }
    };
    fetchDestinations();
  }, [tripInfo.tinh_thanh_id, modalProvinceId]);

  // Tính đường bộ OSRM thực tế cho ngày đang chọn khi có >= 2 điểm có tọa độ
  const activeDayStopsKey = useMemo(() => {
    const stops = days[activeDayIndex]?.cac_chang || [];
    return stops
      .map((s) => `${s.vi_do_luu || ''},${s.kinh_do_luu || ''}`)
      .join('|');
  }, [days, activeDayIndex]);

  useEffect(() => {
    const stops = (days[activeDayIndex]?.cac_chang || []).filter(
      (s) => Number(s.vi_do_luu) && Number(s.kinh_do_luu)
    );
    if (stops.length < 2) {
      setRoadRoute({ coords: [], distanceKm: null, durationMin: null });
      return;
    }

    let cancelled = false;
    const timer = setTimeout(async () => {
      try {
        const res = await mapService.calculateRoute({
          danh_sach_dia_diem: stops.slice(0, 12).map((s) => ({
            ten_dia_diem: s.ten_dia_diem_luu,
            vi_do: Number(s.vi_do_luu),
            kinh_do: Number(s.kinh_do_luu),
            dia_chi: s.dia_chi_luu || '',
          })),
        });
        if (!cancelled && res.success && res.data) {
          const geom = res.data.route?.geometry?.coordinates || res.data.geometry?.coordinates;
          const coords = Array.isArray(geom) ? geom.map(([lng, lat]) => [lat, lng]) : [];
          setRoadRoute({
            coords,
            distanceKm: res.data.totalDistanceKm ?? res.data.route?.totalDistanceKm ?? null,
            durationMin: res.data.totalDurationMin ?? res.data.route?.totalDurationMin ?? null,
          });
        }
      } catch (_) {
        if (!cancelled) setRoadRoute({ coords: [], distanceKm: null, durationMin: null });
      }
    }, 250);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [activeDayStopsKey, activeDayIndex]);

  // Cập nhật lại số ngày khi đổi Ngày bắt đầu / kết thúc
  const handleDateChange = (field, val) => {
    const updated = { ...tripInfo, [field]: val };
    setTripInfo(updated);

    if (updated.ngay_bat_dau && updated.ngay_ket_thuc) {
      const s = new Date(updated.ngay_bat_dau);
      const e = new Date(updated.ngay_ket_thuc);
      const diff = Math.ceil((e - s) / (1000 * 60 * 60 * 24)) + 1;
      if (diff > 0 && diff <= 14) {
        const newDays = [];
        for (let i = 0; i < diff; i++) {
          const d = new Date(s);
          d.setDate(s.getDate() + i);
          const existingDay = days[i];
          newDays.push({
            thu_tu_ngay: i + 1,
            ngay_tham_quan: d.toISOString().split('T')[0],
            ghi_chu: existingDay?.ghi_chu || `Ngày ${i + 1}: Lộ trình tham quan`,
            cac_chang: existingDay?.cac_chang || [],
          });
        }
        setDays(newDays);
        if (activeDayIndex >= newDays.length) setActiveDayIndex(0);
      }
    }
  };

  // Thêm 1 ngày mới thủ công
  const handleAddDay = () => {
    if (days.length >= 14) {
      toast.error('Tối đa 14 ngày cho một chuyến đi.');
      return;
    }
    const nextIndex = days.length + 1;
    let nextDateStr = '';
    if (tripInfo.ngay_bat_dau) {
      const d = new Date(tripInfo.ngay_bat_dau);
      d.setDate(d.getDate() + (nextIndex - 1));
      nextDateStr = d.toISOString().split('T')[0];
    }

    setDays((prev) => [
      ...prev,
      {
        thu_tu_ngay: nextIndex,
        ngay_tham_quan: nextDateStr,
        ghi_chu: `Ngày ${nextIndex}: Lộ trình tự túc`,
        cac_chang: [],
      },
    ]);
    setActiveDayIndex(days.length);
  };

  // Xóa ngày
  const handleRemoveDay = (indexToRemove) => {
    if (days.length <= 1) {
      toast.error('Lịch trình cần có ít nhất 1 ngày tham quan.');
      return;
    }
    const newDays = days
      .filter((_, idx) => idx !== indexToRemove)
      .map((d, idx) => ({ ...d, thu_tu_ngay: idx + 1 }));
    setDays(newDays);
    setActiveDayIndex(Math.max(0, indexToRemove - 1));
  };

  // Xử lý kéo thả sắp xếp chặng trong ngày hiện tại
  const handleDragEnd = (event) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;

    setDays((prevDays) => {
      const currentDay = prevDays[activeDayIndex];
      const oldIndex = currentDay.cac_chang.findIndex(
        (c, idx) => `stop-${activeDayIndex}-${idx}` === active.id
      );
      const newIndex = currentDay.cac_chang.findIndex(
        (c, idx) => `stop-${activeDayIndex}-${idx}` === over.id
      );

      if (oldIndex === -1 || newIndex === -1) return prevDays;

      const reorderedChangs = arrayMove(currentDay.cac_chang, oldIndex, newIndex).map(
        (c, idx) => ({ ...c, thu_tu: idx + 1 })
      );

      const updatedDays = [...prevDays];
      updatedDays[activeDayIndex] = {
        ...currentDay,
        cac_chang: reorderedChangs,
      };
      return updatedDays;
    });
  };

  // Cập nhật thông tin 1 chặng
  const handleUpdateStop = (stopIndex, updatedFields) => {
    setDays((prevDays) => {
      const currentDay = prevDays[activeDayIndex];
      const updatedChangs = [...currentDay.cac_chang];
      updatedChangs[stopIndex] = {
        ...updatedChangs[stopIndex],
        ...updatedFields,
      };
      const updatedDays = [...prevDays];
      updatedDays[activeDayIndex] = {
        ...currentDay,
        cac_chang: updatedChangs,
      };
      return updatedDays;
    });
  };

  // Xóa 1 chặng
  const handleRemoveStop = (stopIndex) => {
    setDays((prevDays) => {
      const currentDay = prevDays[activeDayIndex];
      const filtered = currentDay.cac_chang
        .filter((_, idx) => idx !== stopIndex)
        .map((c, idx) => ({ ...c, thu_tu: idx + 1 }));
      const updatedDays = [...prevDays];
      updatedDays[activeDayIndex] = {
        ...currentDay,
        cac_chang: filtered,
      };
      return updatedDays;
    });
  };

  // Thêm địa điểm từ modal vào ngày hiện tại (tự tính khoảng cách & thời gian di chuyển từ điểm trước)
  const handleAddDestinationFromModal = (place) => {
    const currentDay = days[activeDayIndex];
    const idx = currentDay.cac_chang.length;
    const prevStop = idx > 0 ? currentDay.cac_chang[idx - 1] : null;
    const roadKm = prevStop
      ? calcRoadKm(prevStop.vi_do_luu, prevStop.kinh_do_luu, Number(place.vi_do), Number(place.kinh_do))
      : 0;
    const moveMin = roadKm > 0 ? Math.max(5, Math.round((roadKm / (roadKm > 35 ? 50 : 30)) * 60)) : 0;
    const defaultTime = idx === 0 ? '08:30 - 11:30' : idx === 1 ? '14:00 - 16:30' : '18:30 - 21:00';
    const newStop = {
      dia_diem_id: place.id.toString(),
      thu_tu: idx + 1,
      buoi: idx === 0 ? 'sang' : idx === 1 ? 'chieu' : 'toi',
      thoi_gian_du_kien: defaultTime,
      ten_dia_diem_luu: place.ten_dia_diem,
      dia_chi_luu: place.dia_chi,
      vi_do_luu: Number(place.vi_do),
      kinh_do_luu: Number(place.kinh_do),
      anh_dai_dien: place.anh_dai_dien,
      chi_phi_uoc_tinh: place.gia_tham_quan ? Number(place.gia_tham_quan) : 100000,
      phuong_tien_di_chuyen: roadKm > 35 ? 'Ô tô / Xe khách' : roadKm > 1.5 ? 'Taxi / Xe máy' : 'Đi bộ / Taxi',
      thoi_gian_di_chuyen_phut: moveMin,
      khoang_cach_km: roadKm,
      luu_y: '',
      ghi_chu: `Tham quan ${place.ten_dia_diem}`,
    };

    setDays((prevDays) => {
      const updatedDays = [...prevDays];
      updatedDays[activeDayIndex] = {
        ...currentDay,
        cac_chang: [...currentDay.cac_chang, newStop],
      };
      return updatedDays;
    });
    setIsModalOpen(false);
  };

  // Thêm địa điểm tự do (custom stop)
  const handleAddCustomStop = () => {
    const customName = prompt('Nhập tên điểm tham quan / quán ăn tự do:');
    if (!customName || !customName.trim()) return;

    const currentDay = days[activeDayIndex];
    const newStop = {
      dia_diem_id: null,
      thu_tu: currentDay.cac_chang.length + 1,
      buoi: 'chieu',
      thoi_gian_du_kien: '14:00 - 16:30',
      ten_dia_diem_luu: customName.trim(),
      dia_chi_luu: selectedProvince?.ten_tinh_thanh || '',
      vi_do_luu: null,
      kinh_do_luu: null,
      anh_dai_dien: 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?w=500',
      chi_phi_uoc_tinh: 150000,
      phuong_tien_di_chuyen: 'Taxi / Xe máy',
      thoi_gian_di_chuyen_phut: 0,
      khoang_cach_km: 0,
      luu_y: '',
      ghi_chu: 'Tham quan và trải nghiệm tự do',
    };

    setDays((prevDays) => {
      const updatedDays = [...prevDays];
      updatedDays[activeDayIndex] = {
        ...currentDay,
        cac_chang: [...currentDay.cac_chang, newStop],
      };
      return updatedDays;
    });
  };

  // Tính tổng chi phí ước tính toàn bộ chuyến đi
  const totalEstimatedCost = useMemo(() => {
    let sum = 0;
    days.forEach((day) => {
      (day.cac_chang || []).forEach((chang) => {
        sum += Number(chang.chi_phi_uoc_tinh) || 0;
      });
    });
    return sum;
  }, [days]);

  const totalStopsCount = useMemo(() => {
    return days.reduce((acc, d) => acc + (d.cac_chang?.length || 0), 0);
  }, [days]);

  const budget = Number(tripInfo.ngan_sach_du_kien) || 0;
  const isOverBudget = budget > 0 && totalEstimatedCost > budget;

  // Xử lý gửi Form tạo lịch trình thủ công (PB20)
  const handleSaveTrip = async (e) => {
    e.preventDefault();
    setErrorMessage('');

    if (!user) {
      toast.error('Vui lòng đăng nhập để lưu lịch trình của bạn.');
      navigate('/login');
      return;
    }

    if (!tripInfo.ten_lich_trinh.trim()) {
      setErrorMessage('Vui lòng nhập tên lịch trình');
      return;
    }

    if (!tripInfo.tinh_thanh_id) {
      setErrorMessage('Vui lòng chọn tỉnh / thành phố du lịch');
      return;
    }

    if (totalStopsCount === 0) {
      setErrorMessage('Lịch trình cần có ít nhất 1 điểm dừng tham quan.');
      return;
    }

    if (isSubmitting || successTripId !== null) return;
    setIsSubmitting(true);
    try {
      const payload = {
        ten_lich_trinh: tripInfo.ten_lich_trinh.trim(),
        tinh_thanh_id: tripInfo.tinh_thanh_id,
        ngay_bat_dau: tripInfo.ngay_bat_dau,
        ngay_ket_thuc: tripInfo.ngay_ket_thuc,
        ngan_sach_du_kien: budget,
        so_nguoi: Number(tripInfo.so_nguoi) || 1,
        so_thich: tripInfo.so_thich || '',
        danh_sach_ngay: days,
      };

      const res = await tripService.createManualTrip(payload);
      if (res.success && res.data?.trip_id) {
        setSuccessTripId(res.data.trip_id);
        navigate(`/trips/${res.data.trip_id}`);
      } else {
        throw new Error(res.message || 'Lưu lịch trình thất bại');
      }
    } catch (err) {
      setErrorMessage(err.message || 'Có lỗi xảy ra khi lưu lịch trình. Vui lòng thử lại.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const selectedProvince = provinces.find((p) => p.id.toString() === tripInfo.tinh_thanh_id?.toString());

  // Lọc địa điểm trong Modal
  const filteredModalDestinations = availableDestinations.filter((d) =>
    d.ten_dia_diem.toLowerCase().includes(searchModalKeyword.toLowerCase()) ||
    (d.dia_chi && d.dia_chi.toLowerCase().includes(searchModalKeyword.toLowerCase()))
  );

  return (
    <div className="min-h-screen bg-surface py-8 px-4 sm:px-6 lg:px-8">
      <div className="max-w-6xl mx-auto">
        {/* Breadcrumb & Mode Badge */}
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div className="flex items-center gap-2 text-xs text-ink-muted">
            <Link to="/" className="hover:text-brand">Trang chủ</Link>
            <span>›</span>
            <Link to="/my-trips" className="hover:text-brand">Lịch trình</Link>
            <span>›</span>
            <span className="font-semibold text-ink">Tự tạo lịch trình mới</span>
          </div>
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-surface-soft text-brand text-[11px] font-semibold border border-brand/15">
            <Compass className="w-3.5 h-3.5" />
            Chế độ tùy biến thủ công
          </span>
        </div>

        {/* Header Title & Switch to AI (UI_19) */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-ink tracking-tight">
              Tự tạo lịch trình mới
            </h1>
            <p className="mt-1 text-ink-muted text-xs sm:text-sm">
              Tự do sắp xếp từng ngày, chọn các điểm đến theo sở thích và kéo thả để tối ưu lộ trình.
            </p>
          </div>

          <Link
            to="/trips/ai-create"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-full border border-amber-200 bg-amber-50 hover:bg-amber-100 text-amber-900 text-xs font-bold shadow-2xs transition self-start md:self-auto"
          >
            <Sparkles className="w-3.5 h-3.5 text-amber-600" />
            <span>Chuyển sang Tạo bằng AI</span>
          </Link>
        </div>

        {/* Modal Thông báo lưu thành công */}
        {successTripId && (
          <div className="mb-6 p-6 rounded-3xl bg-emerald-50 border border-emerald-300 text-emerald-950 flex flex-col sm:flex-row items-center justify-between gap-4 shadow-md">
            <div className="flex items-center gap-3">
              <CheckCircle2 className="w-8 h-8 text-emerald-600 shrink-0" />
              <div>
                <h3 className="text-lg font-bold">Lịch trình tự tạo đã được lưu thành công!</h3>
                <p className="text-xs text-emerald-700">
                  Dữ liệu chuyến đi và các snapshot điểm dừng đã được bảo toàn trong cơ sở dữ liệu.
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <Link
                to={`/trips/${successTripId}`}
                className="px-5 py-2.5 bg-emerald-600 text-white rounded-xl text-xs sm:text-sm font-bold hover:bg-emerald-700 transition"
              >
                Xem chi tiết lịch trình
              </Link>
              <Link
                to="/my-trips"
                className="px-4 py-2.5 bg-white border border-emerald-300 text-emerald-800 rounded-xl text-xs sm:text-sm font-bold hover:bg-emerald-50 transition"
              >
                Về danh sách
              </Link>
            </div>
          </div>
        )}

        {errorMessage && (
          <div className="mb-6 p-4 rounded-2xl bg-red-50 border border-red-200 text-red-700 text-sm flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-red-500 shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold">Chưa thể lưu lịch trình</p>
              <p className="mt-0.5">{errorMessage}</p>
            </div>
          </div>
        )}

        <form onSubmit={handleSaveTrip} className="space-y-8">
          {/* ======================================================== */}
          {/* SECTION 1: CÀI ĐẶT THÔNG TIN CHUYẾN ĐI (4 Cột Stitch UI_19) */}
          {/* ======================================================== */}
          <div className="bg-white rounded-3xl border border-slate-100 shadow-sm p-5 sm:p-6 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {/* Tên lịch trình */}
              <div>
                <label className="block text-xs font-semibold text-ink-muted mb-1.5 flex items-center gap-1.5">
                  <Layers className="w-3.5 h-3.5 text-brand" />
                  <span>Tên lịch trình</span>
                  <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={tripInfo.ten_lich_trinh}
                  onChange={(e) => setTripInfo({ ...tripInfo, ten_lich_trinh: e.target.value })}
                  placeholder="Nhập tên lịch trình"
                  className="w-full px-3.5 py-2.5 bg-surface-soft rounded-xl text-sm text-ink font-bold focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand/20 transition"
                />
              </div>

              {/* Điểm đến du lịch */}
              <div>
                <label className="block text-xs font-semibold text-ink-muted mb-1.5 flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-brand" />
                  <span>Điểm đến du lịch</span>
                  <span className="text-red-500">*</span>
                </label>
                <select
                  value={tripInfo.tinh_thanh_id}
                  onChange={(e) => setTripInfo({ ...tripInfo, tinh_thanh_id: e.target.value })}
                  disabled={loadingProvinces}
                  className="w-full px-3.5 py-2.5 bg-surface-soft rounded-xl text-sm text-ink font-semibold focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand/20 transition"
                >
                  <option value="">-- Chọn tỉnh / thành phố --</option>
                  {provinces.map((prov) => (
                    <option key={prov.id} value={prov.id.toString()}>
                      {prov.ten_tinh_thanh} ({prov.vung_mien || 'Việt Nam'})
                    </option>
                  ))}
                </select>
              </div>

              {/* Ngày bắt đầu */}
              <div>
                <label className="block text-xs font-semibold text-ink-muted mb-1.5 flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5 text-brand" />
                  <span>Ngày bắt đầu</span>
                  <span className="text-red-500">*</span>
                </label>
                <input
                  type="date"
                  required
                  value={tripInfo.ngay_bat_dau}
                  onChange={(e) => handleDateChange('ngay_bat_dau', e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-surface-soft rounded-xl text-sm text-ink font-semibold focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand/20 transition"
                />
              </div>

              {/* Ngày kết thúc + badge số ngày đêm */}
              <div>
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <label className="text-xs font-semibold text-ink-muted flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5 text-brand" />
                    <span>Ngày kết thúc</span>
                    <span className="text-red-500">*</span>
                  </label>
                  <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-brand text-[10px] font-extrabold">
                    {days.length} ngày {Math.max(0, days.length - 1)} đêm
                  </span>
                </div>
                <input
                  type="date"
                  required
                  value={tripInfo.ngay_ket_thuc}
                  onChange={(e) => handleDateChange('ngay_ket_thuc', e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-surface-soft rounded-xl text-sm text-ink font-semibold focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand/20 transition"
                />
              </div>
            </div>

            {/* Ngân sách & Số người (gọn nhẹ) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-3 border-t border-slate-100">
              <div>
                <label className="block text-xs font-semibold text-ink-muted mb-1 flex items-center gap-1.5">
                  <DollarSign className="w-3.5 h-3.5 text-brand" />
                  <span>Ngân sách dự kiến (VNĐ)</span>
                </label>
                <div className="relative">
                  <input
                    type="text"
                    inputMode="numeric"
                    placeholder="Nhập ngân sách dự kiến"
                    value={
                      tripInfo.ngan_sach_du_kien !== '' && tripInfo.ngan_sach_du_kien !== null
                        ? Number(tripInfo.ngan_sach_du_kien).toLocaleString('vi-VN')
                        : ''
                    }
                    onChange={(e) => {
                      const raw = e.target.value.replace(/\D/g, '');
                      setTripInfo({ ...tripInfo, ngan_sach_du_kien: raw ? Number(raw) : '' });
                    }}
                    className="w-full pl-3.5 pr-14 py-2 bg-surface-soft rounded-xl text-sm text-ink font-semibold focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand/20 transition"
                  />
                  <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400">
                    VNĐ
                  </span>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-ink-muted mb-1 flex items-center gap-1.5">
                  <Users className="w-3.5 h-3.5 text-brand" />
                  <span>Số người tham gia</span>
                </label>
                <input
                  type="number"
                  min={1}
                  max={30}
                  value={tripInfo.so_nguoi}
                  onChange={(e) => setTripInfo({ ...tripInfo, so_nguoi: Number(e.target.value) || 1 })}
                  className="w-full px-3.5 py-2 bg-surface-soft rounded-xl text-sm text-ink font-semibold focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand/20 transition"
                />
              </div>
            </div>
          </div>

          {/* ======================================================== */}
          {/* SECTION 2: CHIA NGÀY & KÉO THẢ + BẢN ĐỒ LỘ TRÌNH BÊN PHẢI (UI_19) */}
          {/* ======================================================== */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Cột trái (7/12): Tabs ngày + Danh sách chặng kéo thả */}
            <div className="lg:col-span-7 bg-white rounded-3xl border border-slate-100 shadow-sm p-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
                <div>
                  <h3 className="text-lg font-extrabold text-ink flex items-center gap-2">
                    <Calendar className="w-5 h-5 text-brand" />
                    2. Thiết kế từng ngày tham quan
                  </h3>
                  <p className="text-xs text-ink-muted mt-0.5">
                    Chọn ngày, thêm điểm đến và kéo thả icon ⠿ để đổi thứ tự chặng.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={handleAddDay}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-surface-soft hover:bg-slate-200/70 text-brand text-xs font-bold transition self-start sm:self-auto cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>+ Thêm ngày</span>
                </button>
              </div>

              {/* Day Selector Tabs (Kéo ngang mượt + nút mũi tên 2 bên) */}
              <div className="flex items-center gap-2 py-4">
                {days.length > 4 && (
                  <button
                    type="button"
                    onClick={() => manualDayTabsRef.current?.scrollBy({ left: -240, behavior: 'smooth' })}
                    aria-label="Cuộn sang trái"
                    className="w-7 h-7 rounded-full bg-surface-soft hover:bg-slate-200/70 text-ink flex items-center justify-center shrink-0 transition cursor-pointer"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                )}

                <div
                  ref={manualDayTabsRef}
                  className="flex-1 flex items-center gap-2 overflow-x-auto pb-1 scroll-smooth"
                >
                  {days.map((day, idx) => (
                    <button
                      type="button"
                      key={day.thu_tu_ngay}
                      onClick={() => setActiveDayIndex(idx)}
                      className={`px-4 py-2 rounded-full text-xs font-bold shrink-0 whitespace-nowrap transition flex items-center gap-2 cursor-pointer ${
                        activeDayIndex === idx
                          ? 'bg-brand text-white shadow-sm'
                          : 'bg-surface-soft text-ink-muted hover:bg-slate-200/70'
                      }`}
                    >
                      <span>Ngày {day.thu_tu_ngay}</span>
                      <span
                        className={`text-[11px] px-1.5 py-0.5 rounded-full ${
                          activeDayIndex === idx ? 'bg-white/20 text-white' : 'bg-white text-ink'
                        }`}
                      >
                        {day.cac_chang?.length || 0}
                      </span>
                    </button>
                  ))}
                </div>

                {days.length > 4 && (
                  <button
                    type="button"
                    onClick={() => manualDayTabsRef.current?.scrollBy({ left: 240, behavior: 'smooth' })}
                    aria-label="Cuộn sang phải"
                    className="w-7 h-7 rounded-full bg-surface-soft hover:bg-slate-200/70 text-ink flex items-center justify-center shrink-0 transition cursor-pointer"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                )}
              </div>

              {/* Content của Ngày đang chọn */}
              {days[activeDayIndex] && (
                <div className="mt-2 p-4 sm:p-5 rounded-2xl bg-surface-soft/60 border border-slate-100 space-y-4">
                  {/* Thanh tìm kiếm nhanh + nút Thêm địa điểm (Stitch UI_19) */}
                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                    <div className="relative flex-1">
                      <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={quickSearch}
                        onFocus={() => setShowQuickDropdown(true)}
                        onBlur={() => setTimeout(() => setShowQuickDropdown(false), 180)}
                        onChange={(e) => {
                          setQuickSearch(e.target.value);
                          setShowQuickDropdown(true);
                        }}
                        placeholder="Tìm địa điểm muốn thêm vào ngày này..."
                        className="w-full pl-10 pr-4 py-2.5 bg-white border border-slate-200/80 rounded-full text-xs sm:text-sm text-ink focus:outline-none focus:border-brand transition"
                      />
                      {showQuickDropdown && availableDestinations.length > 0 && (
                        <div className="absolute left-0 right-0 top-full mt-1.5 bg-white rounded-2xl border border-slate-200 shadow-xl max-h-60 overflow-y-auto z-30 divide-y divide-slate-100">
                          {availableDestinations
                            .filter(
                              (d) =>
                                !quickSearch.trim() ||
                                d.ten_dia_diem.toLowerCase().includes(quickSearch.toLowerCase()) ||
                                (d.dia_chi && d.dia_chi.toLowerCase().includes(quickSearch.toLowerCase()))
                            )
                            .slice(0, 6)
                            .map((place) => (
                              <button
                                key={place.id}
                                type="button"
                                onMouseDown={(e) => {
                                  e.preventDefault();
                                  handleAddDestinationFromModal(place);
                                  setQuickSearch('');
                                  setShowQuickDropdown(false);
                                }}
                                className="w-full px-3.5 py-2.5 text-left hover:bg-surface-soft flex items-center justify-between gap-2 transition cursor-pointer"
                              >
                                <div className="min-w-0">
                                  <p className="text-xs font-bold text-ink truncate">{place.ten_dia_diem}</p>
                                  {place.dia_chi && (
                                    <p className="text-[11px] text-ink-muted truncate">{place.dia_chi}</p>
                                  )}
                                </div>
                                <span className="text-[11px] font-bold text-brand shrink-0">+ Thêm</span>
                              </button>
                            ))}
                        </div>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setSearchModalKeyword('');
                        setIsModalOpen(true);
                      }}
                      className="px-4 py-2.5 rounded-full bg-white border border-slate-200 hover:border-brand text-ink text-xs font-bold inline-flex items-center justify-center gap-1.5 shrink-0 transition cursor-pointer"
                    >
                      <Plus className="w-4 h-4 text-brand" />
                      <span>Thêm địa điểm</span>
                    </button>
                  </div>

                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex-1">
                      <label className="block text-[11px] font-bold text-ink-muted uppercase tracking-wider mb-1">
                        Tiêu đề / Ghi chú Ngày {days[activeDayIndex].thu_tu_ngay}
                      </label>
                      <input
                        type="text"
                        value={days[activeDayIndex].ghi_chu || ''}
                        onChange={(e) => {
                          const val = e.target.value;
                          setDays((prev) => {
                            const updated = [...prev];
                            updated[activeDayIndex].ghi_chu = val;
                            return updated;
                          });
                        }}
                        placeholder="Nhập tiêu đề ngày"
                        className="w-full px-3.5 py-2 text-sm bg-white border border-slate-200/80 rounded-xl text-ink font-semibold focus:outline-none focus:border-brand"
                      />
                    </div>

                    {days.length > 1 && (
                      <button
                        type="button"
                        onClick={() => handleRemoveDay(activeDayIndex)}
                        className="px-3 py-2 text-xs font-semibold text-red-600 hover:bg-red-50 rounded-full transition self-end sm:self-auto cursor-pointer"
                      >
                        Xóa ngày này
                      </button>
                    )}
                  </div>

                  {/* Danh sách các chặng dạng Sortable DnD */}
                  {days[activeDayIndex].cac_chang?.length === 0 ? (
                    <div className="py-10 text-center bg-white rounded-2xl border border-dashed border-slate-300 p-6">
                      <Compass className="w-10 h-10 text-slate-300 mx-auto mb-2" />
                      <p className="text-sm font-bold text-ink">Ngày này chưa có điểm dừng nào</p>
                      <p className="text-xs text-ink-muted mt-1 max-w-sm mx-auto">
                        Hãy chọn từ danh mục địa điểm có sẵn của {selectedProvince?.ten_tinh_thanh || 'tỉnh thành'} hoặc thêm điểm tự do.
                      </p>
                    </div>
                  ) : (
                    <DndContext
                      sensors={sensors}
                      collisionDetection={closestCenter}
                      onDragEnd={handleDragEnd}
                    >
                      <SortableContext
                        items={days[activeDayIndex].cac_chang.map((_, idx) => `stop-${activeDayIndex}-${idx}`)}
                        strategy={verticalListSortingStrategy}
                      >
                        <div className="space-y-3">
                          {days[activeDayIndex].cac_chang.map((stop, sIdx) => (
                            <SortableStopCard
                              key={`stop-${activeDayIndex}-${sIdx}`}
                              id={`stop-${activeDayIndex}-${sIdx}`}
                              stop={stop}
                              index={sIdx}
                              onUpdateStop={handleUpdateStop}
                              onRemoveStop={handleRemoveStop}
                            />
                          ))}
                        </div>
                      </SortableContext>
                    </DndContext>
                  )}

                  {/* Action buttons: Thêm điểm dừng */}
                  <div className="flex flex-wrap items-center gap-3 pt-2">
                    <button
                      type="button"
                      onClick={() => {
                        setSearchModalKeyword('');
                        setIsModalOpen(true);
                      }}
                      className="px-5 py-2.5 rounded-full bg-brand hover:bg-brand-hover text-white text-xs font-bold shadow-sm transition flex items-center gap-2 cursor-pointer"
                    >
                      <Plus className="w-4 h-4" />
                      <span>Thêm địa điểm ({selectedProvince?.ten_tinh_thanh || 'CSDL'})</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleAddCustomStop}
                      className="px-4 py-2.5 rounded-full bg-white border border-slate-200 hover:border-brand text-ink text-xs font-semibold transition flex items-center gap-2 cursor-pointer"
                    >
                      <Plus className="w-4 h-4 text-brand" />
                      <span>Thêm điểm tự do</span>
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Cột phải (5/12): Bản đồ Lộ trình Ngày đang chọn + Mẹo sắp xếp (Stitch UI_19) */}
            <div className="lg:col-span-5 space-y-4 lg:sticky lg:top-20">
              {(() => {
                const currentDayStops = days[activeDayIndex]?.cac_chang || [];
                const mapPoints = currentDayStops
                  .map((s, idx) => ({
                    index: idx + 1,
                    name: s.ten_dia_diem_luu,
                    lat: Number(s.vi_do_luu),
                    lng: Number(s.kinh_do_luu),
                  }))
                  .filter((p) => Number.isFinite(p.lat) && Number.isFinite(p.lng) && p.lat !== 0 && p.lng !== 0);

                const dayKm = currentDayStops.reduce((sum, s) => sum + (Number(s.khoang_cach_km) || 0), 0);
                const dayMins = currentDayStops.reduce((sum, s) => sum + (Number(s.thoi_gian_di_chuyen_phut) || 0), 0);
                const center = mapPoints.length > 0 ? [mapPoints[0].lat, mapPoints[0].lng] : [16.0544, 108.2022];

                return (
                  <div className="bg-white rounded-3xl border border-slate-100 shadow-sm p-5 space-y-4">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <MapPin className="w-4 h-4 text-brand" />
                        <h4 className="text-sm font-extrabold text-ink">
                          Lộ trình Ngày {days[activeDayIndex]?.thu_tu_ngay || 1}
                        </h4>
                      </div>
                      <span className="text-xs font-bold text-brand">
                        Tổng quãng đường: {(roadRoute.distanceKm ?? dayKm.toFixed(1))} km
                      </span>
                    </div>

                    <div className="h-72 rounded-2xl overflow-hidden border border-slate-200 relative z-0">
                      <MapContainer center={center} zoom={12} className="w-full h-full">
                        <TileLayer
                          attribution="&copy; OpenStreetMap"
                          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                        />
                        {mapPoints.length > 0 && <ManualMapAutoBounds points={mapPoints} />}
                        {mapPoints.map((pt) => (
                          <Marker key={pt.index} position={[pt.lat, pt.lng]} icon={createDayPinIcon(pt.index)}>
                            <Popup>
                              <div className="text-xs font-semibold">
                                #{pt.index}. {pt.name}
                              </div>
                            </Popup>
                          </Marker>
                        ))}
                        {roadRoute.coords.length >= 2 ? (
                          <Polyline
                            positions={roadRoute.coords}
                            pathOptions={{ color: '#006b5f', weight: 4, opacity: 0.9 }}
                          />
                        ) : (
                          mapPoints.length >= 2 && (
                            <Polyline
                              positions={mapPoints.map((p) => [p.lat, p.lng])}
                              pathOptions={{ color: '#006b5f', weight: 3, dashArray: '6, 6' }}
                            />
                          )
                        )}
                      </MapContainer>
                    </div>

                    <div className="flex items-center justify-between text-xs text-ink-muted pt-1">
                      <span>
                        Ước tính di chuyển: <strong className="text-ink">{roadRoute.durationMin ?? dayMins} phút</strong>
                      </span>
                      <button
                        type="button"
                        onClick={() => setShowExpandedMap(true)}
                        className="font-bold text-brand hover:underline inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Maximize2 className="w-3.5 h-3.5" />
                        <span>Mở toàn màn hình</span>
                      </button>
                    </div>
                  </div>
                );
              })()}

              <div className="bg-gradient-to-br from-surface-soft to-brand-glow/15 rounded-3xl border border-slate-200/60 p-5 space-y-2">
                <div className="flex items-center gap-2 text-xs font-bold text-ink">
                  <Lightbulb className="w-4 h-4 text-amber-500" />
                  <span>Mẹo sắp xếp từ TripMate</span>
                </div>
                <p className="text-xs text-ink-muted leading-relaxed">
                  Kéo thả các điểm tham quan ở cột bên trái theo thứ tự gần nhau để giảm thời gian di chuyển. Bản đồ bên trên sẽ tự động nối tuyến theo thứ tự mới.
                </p>
              </div>
            </div>
          </div>

          {/* ======================================================== */}
          {/* SECTION 3: TỔNG KẾT & NÚT LƯU LỊCH TRÌNH */}
          {/* ======================================================== */}
          <div className="bg-white rounded-3xl border border-slate-100 shadow-sm p-6 sm:p-8">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
              {/* Thống kê chuyến đi */}
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                <div className="p-3.5 bg-surface-soft rounded-2xl">
                  <span className="text-xs text-ink-muted font-medium">Tổng số ngày</span>
                  <p className="text-base font-bold text-ink mt-0.5">{days.length} ngày</p>
                </div>
                <div className="p-3.5 bg-surface-soft rounded-2xl">
                  <span className="text-xs text-ink-muted font-medium">Tổng số điểm dừng</span>
                  <p className="text-base font-bold text-ink mt-0.5">{totalStopsCount} chặng</p>
                </div>
                <div className="p-3.5 bg-surface-soft rounded-2xl col-span-2 sm:col-span-1">
                  <span className="text-xs text-ink-muted font-medium">Tổng chi phí ước tính</span>
                  <p className="text-base font-black text-brand mt-0.5">
                    {totalEstimatedCost.toLocaleString('vi-VN')} đ
                  </p>
                </div>
              </div>

              {/* Submit CTA */}
              <div className="flex items-center gap-3">
                <Link
                  to="/my-trips"
                  className="px-5 py-3 rounded-full bg-surface-soft hover:bg-slate-200/70 text-ink text-xs sm:text-sm font-semibold transition"
                >
                  Hủy
                </Link>
                <button
                  type="submit"
                  disabled={isSubmitting || successTripId !== null}
                  className="px-7 py-3 rounded-full bg-brand hover:bg-brand-hover text-white text-xs sm:text-sm font-bold shadow-sm disabled:opacity-50 transition flex items-center justify-center gap-2 cursor-pointer"
                >
                  <BookmarkCheck className="w-4 h-4" />
                  <span>{isSubmitting ? 'Đang lưu lịch trình...' : successTripId ? 'Đã lưu' : 'Lưu lịch trình'}</span>
                </button>
              </div>
            </div>

            {/* Cảnh báo vượt ngân sách */}
            {isOverBudget && (
              <div className="mt-4 p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs sm:text-sm flex items-start gap-2.5">
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <span>
                  <strong>Cảnh báo ngân sách:</strong> Chi phí ước tính ({totalEstimatedCost.toLocaleString('vi-VN')} đ) đang vượt quá ngân sách dự kiến ({budget.toLocaleString('vi-VN')} đ). Bạn vẫn có thể lưu lịch trình này bình thường.
                </span>
              </div>
            )}
          </div>
        </form>

        {/* ======================================================== */}
        {/* MODAL CHỌN ĐỊA ĐIỂM TỪ CƠ SỞ DỮ LIỆU */}
        {/* ======================================================== */}
        {isModalOpen && (
          <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="bg-white rounded-3xl max-w-2xl w-full max-h-[85vh] flex flex-col shadow-2xl border border-slate-100 overflow-hidden animate-in fade-in duration-200">
              {/* Modal Header */}
              <div className="p-5 sm:p-6 border-b border-slate-100 flex items-center justify-between">
                <div>
                  <h3 className="text-lg font-bold text-slate-900">
                    Chọn địa điểm tại {selectedProvince?.ten_tinh_thanh || 'tỉnh thành'}
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Thêm vào Ngày {days[activeDayIndex]?.thu_tu_ngay}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="p-2 rounded-xl text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Search & Province filter in modal (hỗ trợ chọn nhiều tỉnh) */}
              <div className="p-4 border-b border-slate-100 bg-slate-50/50 flex flex-col sm:flex-row gap-2.5">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchModalKeyword}
                    onChange={(e) => setSearchModalKeyword(e.target.value)}
                    placeholder="Tìm theo tên địa điểm hoặc địa chỉ..."
                    className="w-full pl-10 pr-4 py-2 text-xs sm:text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:border-brand"
                  />
                </div>
                <select
                  value={modalProvinceId}
                  onChange={(e) => setModalProvinceId(e.target.value)}
                  className="px-3 py-2 text-xs sm:text-sm bg-white border border-slate-200 rounded-xl text-ink font-semibold focus:outline-none focus:border-brand"
                >
                  <option value="all">Tất cả tỉnh / thành phố</option>
                  {provinces.map((prov) => (
                    <option key={prov.id} value={prov.id.toString()}>
                      {prov.ten_tinh_thanh}
                    </option>
                  ))}
                </select>
              </div>

              {/* Destinations List */}
              <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-3">
                {loadingDestinations ? (
                  <div className="py-12 text-center text-xs text-ink-muted">Đang tải địa điểm...</div>
                ) : filteredModalDestinations.length === 0 ? (
                  <div className="py-12 text-center text-xs text-ink-muted">
                    Không tìm thấy địa điểm phù hợp trong cơ sở dữ liệu.
                  </div>
                ) : (
                  filteredModalDestinations.map((place) => (
                    <div
                      key={place.id}
                      className="p-3 sm:p-4 rounded-2xl border border-slate-200 hover:border-brand/40 hover:shadow-sm bg-white flex items-center justify-between gap-4 transition"
                    >
                      <div className="flex items-center gap-3.5 min-w-0">
                        <div className="w-16 h-16 rounded-xl overflow-hidden bg-surface-soft shrink-0">
                          <img
                            src={
                              place.anh_dai_dien ||
                              'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?w=300'
                            }
                            alt={place.ten_dia_diem}
                            className="w-full h-full object-cover"
                          />
                        </div>
                        <div className="min-w-0">
                          <h4 className="text-sm font-bold text-ink truncate">
                            {place.ten_dia_diem}
                          </h4>
                          {place.dia_chi && (
                            <p className="text-xs text-ink-muted truncate mt-0.5">
                              {place.dia_chi}
                            </p>
                          )}
                          <div className="flex items-center gap-2 mt-1">
                            {place.gia_ve_trung_binh ? (
                              <span className="text-[11px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded">
                                ~{Number(place.gia_ve_trung_binh).toLocaleString('vi-VN')} đ
                              </span>
                            ) : (
                              <span className="text-[11px] text-slate-400">Miễn phí vé vào</span>
                            )}
                          </div>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleAddDestinationFromModal(place)}
                        className="px-4 py-2 rounded-full bg-brand hover:bg-brand-hover text-white text-xs font-bold shrink-0 transition cursor-pointer"
                      >
                        + Thêm vào ngày
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        )}

        {/* ======================================================== */}
        {/* MODAL BẢN ĐỒ LỘ TRÌNH TOÀN MÀN HÌNH (Stitch UI_19) */}
        {/* ======================================================== */}
        {showExpandedMap && (() => {
          const currentDayStops = days[activeDayIndex]?.cac_chang || [];
          const mapPoints = currentDayStops
            .map((s, idx) => ({
              index: idx + 1,
              name: s.ten_dia_diem_luu,
              time: s.thoi_gian_du_kien,
              address: s.dia_chi_luu,
              lat: Number(s.vi_do_luu),
              lng: Number(s.kinh_do_luu),
            }))
            .filter((p) => Number.isFinite(p.lat) && Number.isFinite(p.lng) && p.lat !== 0 && p.lng !== 0);
          const center = mapPoints.length > 0 ? [mapPoints[0].lat, mapPoints[0].lng] : [16.0544, 108.2022];

          return (
            <div className="fixed inset-0 z-50 bg-slate-900/65 backdrop-blur-sm flex items-center justify-center p-4">
              <div className="bg-white rounded-3xl max-w-6xl w-full max-h-[92vh] flex flex-col shadow-2xl border border-slate-100 overflow-hidden animate-in fade-in zoom-in-95 duration-150">
                <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between gap-3">
                  <div>
                    <h3 className="text-base sm:text-lg font-extrabold text-ink flex items-center gap-2">
                      <MapPin className="w-4 h-4 text-brand" />
                      <span>Lộ trình Ngày {days[activeDayIndex]?.thu_tu_ngay || 1}</span>
                    </h3>
                    <p className="text-xs text-ink-muted mt-0.5">
                      {selectedProvince?.ten_tinh_thanh || 'Việt Nam'}
                      {roadRoute.distanceKm ? ` • ~${roadRoute.distanceKm} km` : ''}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowExpandedMap(false)}
                    className="p-2 rounded-full text-slate-400 hover:text-ink hover:bg-surface-soft transition cursor-pointer"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-12 flex-1 min-h-0">
                  <div className="lg:col-span-4 border-b lg:border-b-0 lg:border-r border-slate-100 p-4 overflow-y-auto max-h-56 lg:max-h-[72vh] space-y-2.5 bg-surface-soft/40">
                    {currentDayStops.length === 0 ? (
                      <p className="text-xs text-ink-muted text-center py-6">Chưa có điểm dừng nào trong ngày này.</p>
                    ) : (
                      currentDayStops.map((s, idx) => (
                        <div key={idx} className="p-3 rounded-2xl bg-white border border-slate-100 flex items-start gap-2.5">
                          <span className="w-6 h-6 rounded-full bg-brand text-white text-xs font-extrabold flex items-center justify-center shrink-0 mt-0.5">
                            {idx + 1}
                          </span>
                          <div className="min-w-0 flex-1">
                            <p className="text-xs font-bold text-ink">{s.ten_dia_diem_luu}</p>
                            {s.thoi_gian_du_kien && (
                              <p className="text-[11px] text-brand font-semibold mt-0.5">{s.thoi_gian_du_kien}</p>
                            )}
                            {s.dia_chi_luu && (
                              <p className="text-[11px] text-ink-muted truncate mt-0.5">{s.dia_chi_luu}</p>
                            )}
                          </div>
                        </div>
                      ))
                    )}
                  </div>

                  <div className="lg:col-span-8 h-[420px] sm:h-[540px] lg:h-[72vh] relative z-0 bg-surface-soft">
                    <MapContainer center={center} zoom={12} scrollWheelZoom={true} className="w-full h-full">
                      <TileLayer
                        attribution="&copy; OpenStreetMap"
                        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                      />
                      {mapPoints.length > 0 && <ManualMapAutoBounds points={mapPoints} />}
                      {mapPoints.map((pt) => (
                        <Marker key={pt.index} position={[pt.lat, pt.lng]} icon={createDayPinIcon(pt.index)}>
                          <Popup>
                            <div className="text-xs space-y-0.5 max-w-[220px]">
                              <p className="font-bold text-ink">#{pt.index}. {pt.name}</p>
                              {pt.time && <p className="text-brand font-semibold">{pt.time}</p>}
                              {pt.address && <p className="text-slate-500">{pt.address}</p>}
                            </div>
                          </Popup>
                        </Marker>
                      ))}
                      {roadRoute.coords.length >= 2 ? (
                        <Polyline
                          positions={roadRoute.coords}
                          pathOptions={{ color: '#006b5f', weight: 4, opacity: 0.9 }}
                        />
                      ) : (
                        mapPoints.length >= 2 && (
                          <Polyline
                            positions={mapPoints.map((p) => [p.lat, p.lng])}
                            pathOptions={{ color: '#006b5f', weight: 3, dashArray: '6, 6' }}
                          />
                        )
                      )}
                    </MapContainer>
                  </div>
                </div>
              </div>
            </div>
          );
        })()}
      </div>
    </div>
  );
}
