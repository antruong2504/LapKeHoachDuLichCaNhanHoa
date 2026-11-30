import React, { useState, useEffect, useMemo, useRef } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { toast } from '../utils/toast';
import { 
  MapContainer, 
  TileLayer, 
  Marker, 
  Popup, 
  Polyline, 
  useMap,
  useMapEvents
} from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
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
  MapPin,
  Navigation,
  GripVertical,
  Plus,
  Trash2,
  Sparkles,
  RotateCcw,
  Clock,
  Milestone,
  CheckCircle2,
  Layers,
  ChevronDown,
  ChevronUp,
  AlertCircle,
  Star,
  Home,
  CloudSun,
  ExternalLink,
  X
} from 'lucide-react';
import mapService from '../services/mapService';
import destinationService from '../services/destinationService';
import SearchSuggestions from '../components/SearchSuggestions';
import { normalizeVietnamese } from '../utils/vietnamese';

// Fix icon mặc định của Leaflet trong môi trường Vite/Webpack
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
  iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
});

// Component tự động căn chỉnh khung hình theo danh sách tọa độ
function MapAutoBounds({ coordinates }) {
  const map = useMap();
  useEffect(() => {
    if (coordinates && coordinates.length > 0) {
      const bounds = L.latLngBounds(coordinates.map(c => [Number(c.vi_do), Number(c.kinh_do)]));
      map.fitBounds(bounds, { padding: [50, 50], maxZoom: 15 });
    }
  }, [coordinates, map]);
  return null;
}

// Component cho phép click trực tiếp lên bản đồ để đặt điểm xuất phát
function MapStartPicker({ active, onPick }) {
  useMapEvents({
    click(e) {
      if (active) {
        onPick(e.latlng.lat, e.latlng.lng);
      }
    },
  });
  return null;
}

// Custom Marker Icon với số thứ tự
const createCustomMarkerIcon = (number, isStart = false) => {
  const label = isStart ? '★' : number;
  return L.divIcon({
    className: 'custom-div-icon',
    html: `
      <div style="
        width: 32px;
        height: 32px;
        background-color: ${isStart ? '#F59E0B' : '#006b5f'};
        border: 2px solid white;
        border-radius: 50%;
        color: white;
        display: flex;
        align-items: center;
        justify-content: center;
        font-weight: bold;
        font-size: 13px;
        box-shadow: 0 4px 6px -1px rgba(0,0,0,0.3);
      ">
        ${label}
      </div>
    `,
    iconSize: [32, 32],
    iconAnchor: [16, 16],
  });
};

// Item có thể kéo thả (Sortable Item)
function SortableStopItem({ id, stop, index, legDistance, onRemove }) {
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
    zIndex: isDragging ? 50 : 1,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`p-2.5 rounded-xl transition-all flex items-center gap-2.5 ${
        isDragging
          ? 'bg-surface-tint/80 border border-brand shadow-lg scale-[1.01] opacity-95'
          : 'bg-surface-soft hover:bg-surface-muted/80 border border-transparent'
      }`}
    >
      <button
        type="button"
        {...attributes}
        {...listeners}
        className="cursor-grab active:cursor-grabbing text-ink-muted hover:text-ink p-1 shrink-0"
        title="Kéo thả để đổi chặng"
      >
        <GripVertical className="w-4 h-4" />
      </button>

      <div className="w-7 h-7 rounded-full bg-brand-light text-white font-bold text-xs flex items-center justify-center shrink-0 shadow-xs">
        {index + 1}
      </div>

      <div className="min-w-0 flex-1">
        <p className="text-xs sm:text-sm font-semibold text-ink truncate">{stop.ten_dia_diem}</p>
        <p className="text-[11px] text-ink-muted truncate">
          {stop.dia_chi || stop.tinh_thanh?.ten_tinh_thanh || 'Điểm tham quan'}
        </p>
      </div>

      {legDistance != null && (
        <span className="px-2 py-0.5 rounded-md bg-white text-[11px] font-semibold text-ink-muted shrink-0 border border-slate-100">
          {legDistance} km
        </span>
      )}

      <button
        type="button"
        onClick={() => onRemove(stop.id)}
        className="p-1.5 text-slate-400 hover:text-rose-500 rounded-full hover:bg-white transition shrink-0 cursor-pointer"
        title="Xóa khỏi lộ trình"
      >
        <Trash2 className="w-3.5 h-3.5" />
      </button>
    </div>
  );
}

const MAP_DRAFT_STORAGE_KEY = 'tripmate_map_route_draft_v1';

const loadMapDraft = () => {
  try {
    const raw = sessionStorage.getItem(MAP_DRAFT_STORAGE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
};

export default function MapRoutePage() {
  const initialDraft = useMemo(() => loadMapDraft(), []);

  // Điểm xuất phát (khôi phục từ sessionStorage nếu quay lại trang)
  const [startPoint, setStartPoint] = useState(initialDraft.startPoint ?? null);
  const hasValidStart = Boolean(
    startPoint && startPoint.vi_do != null && startPoint.kinh_do != null
  );

  // Preset điểm xuất phát phổ biến
  const startPresets = [
    { ten_dia_diem: 'Khách sạn Sông Hàn', dia_chi: 'Bạch Đằng, Đà Nẵng', vi_do: 16.0718, kinh_do: 108.2231 },
    { ten_dia_diem: 'Sân bay Quốc tế Đà Nẵng', dia_chi: 'Hòa Thuận Tây, Đà Nẵng', vi_do: 16.0538, kinh_do: 108.2022 },
    { ten_dia_diem: 'Ga Đà Nẵng', dia_chi: 'Hải Phòng, Đà Nẵng', vi_do: 16.0694, kinh_do: 108.2125 },
    { ten_dia_diem: 'Bãi biển Mỹ Khê', dia_chi: 'Võ Nguyên Giáp, Đà Nẵng', vi_do: 16.0592, kinh_do: 108.2467 },
  ];

  // Danh sách các điểm dừng tham quan
  const [searchParams] = useSearchParams();
  const [stops, setStops] = useState(Array.isArray(initialDraft.stops) ? initialDraft.stops : []);

  // Tự động nạp địa điểm từ query ?destinationId=... (khi mở từ trang chi tiết địa điểm)
  useEffect(() => {
    const destId = searchParams.get('destinationId');
    if (!destId) return;
    let active = true;
    destinationService
      .getDestinationById(destId)
      .then((res) => {
        if (!active || !res?.success || !res?.data) return;
        const place = res.data;
        if (!place.vi_do || !place.kinh_do) return;
        setStops((prev) =>
          prev.some((s) => String(s.id) === String(place.id)) ? prev : [place, ...prev]
        );
      })
      .catch((err) => console.error('Lỗi focus địa điểm trên bản đồ:', err));
    return () => {
      active = false;
    };
  }, [searchParams]);
  const [availableDestinations, setAvailableDestinations] = useState([]);
  const [provinces, setProvinces] = useState([]);
  const [selectedProvince, setSelectedProvince] = useState(initialDraft.selectedProvince || '');
  const [returnToStart, setReturnToStart] = useState(Boolean(initialDraft.returnToStart));

  // Tự động lưu trạng thái lộ trình vào sessionStorage để không bị mất khi bấm sang trang khác rồi quay lại
  useEffect(() => {
    try {
      sessionStorage.setItem(
        MAP_DRAFT_STORAGE_KEY,
        JSON.stringify({ startPoint, stops, selectedProvince, returnToStart })
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [startPoint, stops, selectedProvince, returnToStart]);
  const [isOptimizing, setIsOptimizing] = useState(false);
  const [showAddModal, setShowAddModal] = useState(false);
  const [modalMode, setModalMode] = useState('stop'); // 'stop' | 'start'
  const [showStartSuggestions, setShowStartSuggestions] = useState(false);
  const [pickingStartOnMap, setPickingStartOnMap] = useState(false);
  const [routeResult, setRouteResult] = useState(null);
  const [showLegs, setShowLegs] = useState(true);

  // DnD Sensors
  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  // Tải danh sách địa điểm & tỉnh thành từ DB
  useEffect(() => {
    const fetchPlaces = async () => {
      try {
        const params = { limit: 30 };
        if (selectedProvince) params.tinh_thanh_id = selectedProvince;
        const [res, provRes] = await Promise.all([
          destinationService.getDestinations(params),
          provinces.length === 0 ? destinationService.getProvinces() : Promise.resolve(null),
        ]);
        if (res.success && res.data) {
          setAvailableDestinations(res.data);
        }
        if (provRes?.success && provRes.data) {
          setProvinces(provRes.data);
        }
      } catch (err) {
        console.error('Lỗi nạp địa điểm:', err);
      }
    };
    fetchPlaces();
  }, [selectedProvince]);

  // Tự động tính toán lại lộ trình khi danh sách điểm dừng thay đổi
  useEffect(() => {
    if (stops.length >= 1) {
      handleCalculateRoute();
    } else {
      setRouteResult(null);
    }
  }, [stops, returnToStart, startPoint]);

  // Xử lý kéo thả xong
  const handleDragEnd = (event) => {
    const { active, over } = event;
    if (active.id !== over.id) {
      setStops((items) => {
        const oldIndex = items.findIndex((i) => i.id.toString() === active.id.toString());
        const newIndex = items.findIndex((i) => i.id.toString() === over.id.toString());
        return arrayMove(items, oldIndex, newIndex);
      });
    }
  };

  // Thêm điểm dừng
  const handleAddStop = (dest) => {
    if (stops.some((s) => s.id.toString() === dest.id.toString())) {
      toast.error('Địa điểm này đã có trong lộ trình của bạn!');
      return;
    }
    if (stops.length >= 10) {
      toast.error('Lộ trình chỉ hỗ trợ tối đa 10 điểm dừng mỗi ngày.');
      return;
    }
    setStops((prev) => [...prev, dest]);
    setShowAddModal(false);
  };

  // Xóa điểm dừng
  const handleRemoveStop = (id) => {
    setStops((prev) => prev.filter((s) => s.id.toString() !== id.toString()));
  };

  // Tính toán lộ trình theo thứ tự hiện tại
  const handleCalculateRoute = async () => {
    const validStops = stops.filter((s) => s.vi_do != null && s.kinh_do != null);
    if (validStops.length === 0 || (!hasValidStart && validStops.length < 2)) {
      setRouteResult(null);
      return;
    }
    try {
      const fullList = [
        ...(hasValidStart ? [startPoint] : []),
        ...validStops,
        ...(hasValidStart && returnToStart
          ? [{ ...startPoint, id: 'return_point', ten_dia_diem: `Quay lại: ${startPoint.ten_dia_diem}` }]
          : []),
      ];
      const res = await mapService.calculateRoute({ danh_sach_dia_diem: fullList });
      if (res.success && res.data) {
        setRouteResult(res.data);
      }
    } catch (err) {
      console.error('Lỗi tính toán lộ trình:', err);
    }
  };

  // Tự động tối ưu hóa thứ tự tham quan bằng thuật toán TSP
  const handleOptimizeTSP = async () => {
    if (stops.length < 2) {
      toast.error('Vui lòng chọn ít nhất 2 điểm dừng để hệ thống tối ưu hóa!');
      return;
    }
    setIsOptimizing(true);
    try {
      const effectiveStart = hasValidStart ? startPoint : stops[0];
      const remainingStops = hasValidStart ? stops : stops.slice(1);
      const res = await mapService.optimizeRoute({
        diem_xuat_phat: effectiveStart,
        danh_sach_dia_diem: remainingStops,
        quay_ve_diem_xuat_phat: hasValidStart ? returnToStart : false,
      });

      if (res.success && res.data) {
        setRouteResult(res.data);
        // Cập nhật lại thứ tự stops trên giao diện (loại bỏ điểm xuất phát ở đầu và cuối nếu có startPoint riêng)
        const reordered = hasValidStart
          ? res.data.lo_trinh.filter(
              (p) => p.id !== 'start_point' && p.id !== 'return_point'
            )
          : res.data.lo_trinh.filter((p) => p.id !== 'return_point');
        setStops(reordered);
      }
    } catch (err) {
      toast.error(err.message || 'Lỗi khi tối ưu hóa lộ trình');
    } finally {
      setIsOptimizing(false);
    }
  };

  // Chuẩn bị danh sách tọa độ Polyline cho Leaflet
  const polylinePositions = useMemo(() => {
    if (!routeResult || stops.length === 0) return [];
    // Nếu có geometry GeoJSON từ OSRM (lưu ý GeoJSON là [lon, lat], Leaflet cần [lat, lon])
    if (routeResult.geometry && routeResult.geometry.coordinates) {
      return routeResult.geometry.coordinates.map((coord) => [coord[1], coord[0]]);
    }
    // Fallback: nối thẳng các điểm dừng
    if (routeResult.lo_trinh) {
      return routeResult.lo_trinh.map((p) => [Number(p.vi_do), Number(p.kinh_do)]);
    }
    return [];
  }, [routeResult, stops.length]);

  // Tất cả các điểm để căn chỉnh bounds
  const allMapPoints = useMemo(() => {
    return [
      ...(hasValidStart ? [startPoint] : []),
      ...stops,
      ...(hasValidStart && returnToStart ? [startPoint] : []),
    ];
  }, [hasValidStart, startPoint, stops, returnToStart]);

  return (
    <div className="min-h-content bg-surface pb-10">
      {/* Top Context & Action Bar (Stitch UI_12) */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-5 pb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-xs text-ink-muted">
          <Link to="/" className="inline-flex items-center gap-1 hover:text-brand transition">
            <Home className="w-3.5 h-3.5" />
            <span>Trang chủ</span>
          </Link>
          <span>›</span>
          <span className="font-semibold text-brand">Bản đồ &amp; Lộ trình thông minh</span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="hidden sm:inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-surface-muted text-ink-muted text-xs font-semibold">
            <span className="w-2 h-2 rounded-full bg-brand-light" />
            <span>Tuyến đường OSRM · Tối đa 10 điểm/ngày</span>
          </div>
          <Link
            to="/trips/manual-create"
            className="inline-flex items-center gap-1.5 px-4 py-1.5 bg-surface-tint hover:bg-surface-muted text-brand rounded-full text-xs font-bold transition"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            <span>Lưu lịch trình</span>
          </Link>
        </div>
      </div>

      {/* Main Split Layout: Left Control Panel (Stitch 4-Card Column) + Right Rounded Map */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* PANEL TRÁI: Route Manager (5 cols) */}
        <div className="lg:col-span-5 space-y-4">
          {/* Card 1: Header, Province & Start Location Selector */}
          <div className="bg-white rounded-2xl p-5 shadow-xs border border-slate-100 space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div className="space-y-1">
                <span className="inline-block px-2.5 py-0.5 rounded-full bg-surface-muted text-brand text-[11px] font-semibold uppercase tracking-wider">
                  LẬP KẾ HOẠCH DI CHUYỂN
                </span>
                <h1 className="text-xl font-bold text-ink tracking-tight">
                  Tối ưu lộ trình điểm đến
                </h1>
              </div>
              <button
                type="button"
                onClick={() => {
                  setStartPoint(null);
                  setStops([]);
                  setReturnToStart(false);
                  setRouteResult(null);
                  try {
                    sessionStorage.removeItem(MAP_DRAFT_STORAGE_KEY);
                  } catch {}
                }}
                title="Làm mới lộ trình"
                className="w-8 h-8 rounded-full bg-surface-soft hover:bg-surface-muted text-brand flex items-center justify-center transition cursor-pointer shrink-0"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Tỉnh / Thành phố du lịch (DB real data) */}
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-ink-muted">
                Tỉnh / Thành phố du lịch
              </label>
              <select
                value={selectedProvince}
                onChange={(e) => setSelectedProvince(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-surface-soft border border-transparent focus:border-brand/30 focus:bg-white rounded-xl text-xs sm:text-sm font-medium text-ink focus:outline-none transition cursor-pointer"
              >
                <option value="">Tất cả tỉnh / thành phố</option>
                {provinces.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.ten_tinh_thanh}
                  </option>
                ))}
              </select>
            </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <label className="text-xs font-semibold text-ink-muted">
                    Điểm xuất phát ban đầu
                  </label>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setModalMode('start');
                        setShowAddModal(true);
                      }}
                      className="text-[11px] font-semibold text-brand bg-surface-muted hover:bg-brand hover:text-white px-2.5 py-0.5 rounded-full transition cursor-pointer"
                    >
                      Chọn điểm
                    </button>
                    <button
                      type="button"
                      onClick={() => setPickingStartOnMap((prev) => !prev)}
                      className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full transition cursor-pointer ${
                        pickingStartOnMap
                          ? 'bg-amber-500 text-white'
                          : 'bg-surface-soft text-ink-muted hover:text-brand'
                      }`}
                    >
                      {pickingStartOnMap ? 'Đang chọn...' : 'Chọn trên bản đồ'}
                    </button>
                  </div>
                </div>

                {pickingStartOnMap && (
                  <p className="text-[11px] font-medium text-amber-800 bg-amber-50 border border-amber-200 px-2.5 py-1.5 rounded-lg">
                    Bấm vào một vị trí bất kỳ trên bản đồ bên phải để đặt điểm xuất phát.
                  </p>
                )}

                <div className="relative">
                  <MapPin className="w-4 h-4 text-brand absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={startPoint?.ten_dia_diem || ''}
                    onFocus={() => setShowStartSuggestions(true)}
                    onBlur={() => setTimeout(() => setShowStartSuggestions(false), 150)}
                    onChange={(e) => {
                      const val = e.target.value;
                      if (!val) {
                        setStartPoint(null);
                      } else {
                        setStartPoint({
                          id: 'start_point',
                          ten_dia_diem: val,
                          dia_chi: startPoint?.dia_chi || '',
                          vi_do: startPoint?.vi_do ?? null,
                          kinh_do: startPoint?.kinh_do ?? null,
                        });
                      }
                      setShowStartSuggestions(true);
                    }}
                    placeholder="Nhập điểm xuất phát (không bắt buộc)..."
                    className="w-full pl-10 pr-8 py-2.5 bg-surface-soft border border-transparent focus:border-brand/30 focus:bg-white rounded-xl text-xs sm:text-sm font-medium text-ink focus:outline-none transition"
                  />
                  {startPoint && (
                    <button
                      type="button"
                      onClick={() => setStartPoint(null)}
                      title="Xóa điểm xuất phát"
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-ink cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                  <SearchSuggestions
                    items={
                      (startPoint?.ten_dia_diem || '').trim()
                        ? [
                            ...startPresets.map((p) => ({ ...p, id: `preset-${p.ten_dia_diem}` })),
                            ...availableDestinations,
                          ]
                            .filter((item) =>
                              normalizeVietnamese(item.ten_dia_diem).includes(
                                normalizeVietnamese(startPoint?.ten_dia_diem || '')
                              )
                            )
                            .slice(0, 5)
                            .map((item) => ({
                              id: item.id,
                              label: item.ten_dia_diem,
                              type: 'destination',
                              raw: item,
                            }))
                        : []
                    }
                    visible={showStartSuggestions}
                    onSelect={(item) => {
                      const p = item.raw;
                      setStartPoint({
                        id: 'start_point',
                        ten_dia_diem: p.ten_dia_diem,
                        dia_chi: p.dia_chi || '',
                        vi_do: Number(p.vi_do),
                        kinh_do: Number(p.kinh_do),
                      });
                      setShowStartSuggestions(false);
                    }}
                  />
                </div>
              </div>
            </div>

            {/* Card 2: Draggable Waypoints List */}
            <div className="bg-white rounded-xl p-4 shadow-xs border border-slate-100 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <Navigation className="w-4 h-4 text-brand" />
                  <h2 className="text-sm sm:text-base font-bold text-ink">
                    Danh sách các chặng dừng ({stops.length}/10)
                  </h2>
                </div>
                <span className="text-[11px] text-ink-muted">Kéo để đổi thứ tự</span>
              </div>

              {stops.length === 0 ? (
                <div className="p-5 text-center border-2 border-dashed border-slate-200 rounded-xl text-ink-muted text-xs space-y-2">
                  <Milestone className="w-7 h-7 mx-auto text-slate-300" />
                  <p>Chưa có địa điểm tham quan nào trong hành trình.</p>
                </div>
              ) : (
                <DndContext
                  sensors={sensors}
                  collisionDetection={closestCenter}
                  onDragEnd={handleDragEnd}
                >
                  <SortableContext
                    items={stops.map((s) => s.id.toString())}
                    strategy={verticalListSortingStrategy}
                  >
                    <div className="space-y-2">
                      {stops.map((stop, idx) => (
                        <SortableStopItem
                          key={stop.id.toString()}
                          id={stop.id.toString()}
                          stop={stop}
                          index={idx}
                          legDistance={routeResult?.cac_chang?.[idx]?.distance_km}
                          onRemove={handleRemoveStop}
                        />
                      ))}
                    </div>
                  </SortableContext>
                </DndContext>
              )}

              <button
                type="button"
                onClick={() => {
                  setModalMode('stop');
                  setShowAddModal(true);
                }}
                disabled={stops.length >= 10}
                className="w-full py-2.5 rounded-xl bg-surface hover:bg-surface-muted text-brand text-xs font-semibold transition flex items-center justify-center gap-1.5 disabled:opacity-40 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Thêm điểm dừng mới vào lộ trình</span>
              </button>
            </div>

            {/* Card 3: Radio Options for Route End */}
            <div className="bg-white rounded-xl p-4 shadow-xs border border-slate-100 space-y-2.5">
              <p className="text-xs font-semibold text-ink-muted">Quy cách kết thúc chuyến đi</p>
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setReturnToStart(true)}
                  className={`p-3 rounded-xl text-left flex items-start gap-2.5 transition cursor-pointer ${
                    returnToStart
                      ? 'bg-brand/10 border border-brand/30 shadow-2xs'
                      : 'bg-surface-soft border border-transparent hover:bg-surface-muted'
                  }`}
                >
                  <span
                    className={`mt-0.5 w-4 h-4 rounded-full border flex items-center justify-center shrink-0 ${
                      returnToStart ? 'border-brand bg-white' : 'border-slate-400 bg-white'
                    }`}
                  >
                    {returnToStart && <span className="w-2 h-2 rounded-full bg-brand" />}
                  </span>
                  <div className="min-w-0">
                    <p className={`text-xs font-bold ${returnToStart ? 'text-brand' : 'text-ink'}`}>
                      Khứ hồi
                    </p>
                    <p className="text-[11px] text-ink-muted leading-tight mt-0.5">
                      Quay lại điểm xuất phát
                    </p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setReturnToStart(false)}
                  className={`p-3 rounded-xl text-left flex items-start gap-2.5 transition cursor-pointer ${
                    !returnToStart
                      ? 'bg-brand/10 border border-brand/30 shadow-2xs'
                      : 'bg-surface-soft border border-transparent hover:bg-surface-muted'
                  }`}
                >
                  <span
                    className={`mt-0.5 w-4 h-4 rounded-full border flex items-center justify-center shrink-0 ${
                      !returnToStart ? 'border-brand bg-white' : 'border-slate-400 bg-white'
                    }`}
                  >
                    {!returnToStart && <span className="w-2 h-2 rounded-full bg-brand" />}
                  </span>
                  <div className="min-w-0">
                    <p className={`text-xs font-bold ${!returnToStart ? 'text-brand' : 'text-ink'}`}>
                      Một chiều
                    </p>
                    <p className="text-[11px] text-ink-muted leading-tight mt-0.5">
                      Kết thúc tại điểm cuối
                    </p>
                  </div>
                </button>
              </div>
            </div>

            {/* Card 4: Summary Card (OSRM) + Primary Optimize CTA */}
            <div className="bg-white rounded-2xl p-5 shadow-xs border border-slate-100 space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-surface-tint/60">
                <div>
                  <p className="text-xs text-ink-muted">Tổng quãng đường ước tính</p>
                  <p className="text-2xl font-bold text-brand tracking-tight">
                    {routeResult ? routeResult.tong_quang_duong_km : '0.0'}{' '}
                    <span className="text-xs font-semibold text-ink-muted">km</span>
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-xs text-ink-muted">Thời gian di chuyển</p>
                  <p className="text-xl font-bold text-amber-600">
                    {!routeResult
                      ? '0 phút'
                      : routeResult.tong_thoi_gian_phut >= 60
                      ? `${Math.floor(routeResult.tong_thoi_gian_phut / 60)}h ${routeResult.tong_thoi_gian_phut % 60}m`
                      : `${routeResult.tong_thoi_gian_phut} phút`}
                  </p>
                </div>
              </div>

              {/* 3 compact real-data metrics */}
              <div className="grid grid-cols-3 gap-2 bg-surface-soft rounded-xl p-2.5 text-center">
                <div>
                  <p className="text-[10px] text-ink-muted">Định tuyến</p>
                  <p className="text-xs font-bold text-brand mt-0.5">OSRM</p>
                </div>
                <div>
                  <p className="text-[10px] text-ink-muted">Chế độ</p>
                  <p className="text-xs font-bold text-ink mt-0.5">
                    {returnToStart ? 'Khứ hồi' : 'Một chiều'}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] text-ink-muted">Trạm dừng</p>
                  <p className="text-xs font-bold text-ink mt-0.5">{stops.length} Điểm</p>
                </div>
              </div>

              {/* Chi tiết từng chặng (Legs) */}
              {routeResult?.cac_chang && routeResult.cac_chang.length > 0 && (
                <div>
                  <button
                    type="button"
                    onClick={() => setShowLegs(!showLegs)}
                    className="w-full flex items-center justify-between text-xs text-ink-muted hover:text-brand font-semibold cursor-pointer"
                  >
                    <span>Chi tiết {routeResult.cac_chang.length} chặng di chuyển</span>
                    {showLegs ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                  </button>

                  {showLegs && (
                    <div className="mt-2.5 space-y-1.5 max-h-40 overflow-y-auto pr-1 text-[11px] text-ink-muted">
                      {routeResult.cac_chang.map((leg, idx) => (
                        <div
                          key={idx}
                          className="p-2 bg-surface-soft rounded-lg flex items-center justify-between gap-2"
                        >
                          <span className="truncate font-medium text-ink">
                            {idx + 1}. {leg.from} → {leg.to}
                          </span>
                          <span className="text-brand font-mono font-bold shrink-0">
                            {leg.distance_km} km
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              <div className="space-y-2.5 pt-1">
                <button
                  type="button"
                  onClick={handleOptimizeTSP}
                  disabled={isOptimizing || stops.length < 2}
                  className="w-full py-3 px-5 bg-brand-light hover:bg-brand disabled:opacity-50 text-white rounded-full text-xs sm:text-sm font-bold transition shadow-md shadow-brand/20 flex items-center justify-center gap-2 cursor-pointer disabled:cursor-not-allowed"
                >
                  <Sparkles className="w-4 h-4" />
                  <span>{isOptimizing ? 'Đang tối ưu lộ trình...' : 'Tối ưu lộ trình & Bắt đầu định vị'}</span>
                </button>

                <Link
                  to="/trips/manual-create"
                  state={{
                    prefillStops: stops,
                    prefillProvinceId:
                      selectedProvince || stops[0]?.tinh_thanh_id?.toString() || '',
                  }}
                  className="w-full py-1.5 inline-flex items-center justify-center gap-1.5 text-xs font-semibold text-brand hover:underline"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>Lưu vào lịch trình của tôi</span>
                </Link>
              </div>
            </div>
        </div>

        {/* PANEL PHẢI: Bản đồ Leaflet tương tác (7 cols) */}
        <div className="lg:col-span-7 space-y-4">
          <div className="relative h-[540px] lg:h-[640px] rounded-2xl overflow-hidden shadow-xs border border-slate-100 bg-white">
          {/* Top-left floating map badge */}
          <div className="pointer-events-none absolute top-3 left-14 z-[400] hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/95 backdrop-blur-xs shadow-md border border-slate-100 text-xs font-semibold text-ink">
            <Layers className="w-3.5 h-3.5 text-brand" />
            <span>Bản đồ vệ tinh &amp; Lộ trình OSRM</span>
          </div>

          {/* Bottom floating current route leg bar (real OSRM data) */}
          {routeResult?.cac_chang?.length > 0 && (
            <div className="pointer-events-none absolute bottom-4 left-4 right-4 z-[400] hidden sm:flex items-center justify-between gap-3 px-4 py-2.5 rounded-xl bg-white/95 backdrop-blur-md shadow-lg border border-slate-100 text-xs">
              <div className="flex items-center gap-2 min-w-0">
                <span className="w-2 h-2 rounded-full bg-brand shrink-0" />
                <span className="font-semibold text-ink shrink-0">Chặng đầu:</span>
                <span className="text-ink-muted truncate">
                  {routeResult.cac_chang[0].from} → {routeResult.cac_chang[0].to} ({routeResult.cac_chang[0].distance_km} km)
                </span>
              </div>
              <span className="font-bold text-brand shrink-0">
                Tổng {routeResult.tong_quang_duong_km} km • {routeResult.tong_thoi_gian_phut} phút
              </span>
            </div>
          )}

          <MapContainer
            center={[16.0718, 108.2231]}
            zoom={13}
            scrollWheelZoom={true}
            className="w-full h-full z-0"
          >
            <TileLayer
              attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            />

            {/* Tự động fit bounds khi lộ trình thay đổi */}
            <MapAutoBounds coordinates={allMapPoints} />
            <MapStartPicker
              active={pickingStartOnMap}
              onPick={(lat, lng) => {
                setStartPoint({
                  id: 'start_point',
                  ten_dia_diem: `Điểm đã chọn (${lat.toFixed(4)}, ${lng.toFixed(4)})`,
                  dia_chi: `Tọa độ ${lat.toFixed(5)}, ${lng.toFixed(5)}`,
                  vi_do: lat,
                  kinh_do: lng,
                });
                setPickingStartOnMap(false);
              }}
            />

            {/* Đường lộ trình Polyline */}
            {polylinePositions.length > 1 && (
              <Polyline
                positions={polylinePositions}
                pathOptions={{
                  color: '#006b5f',
                  weight: 5,
                  opacity: 0.85,
                  lineJoin: 'round',
                }}
              />
            )}

            {/* Marker Điểm xuất phát (chỉ hiển thị khi đã chọn) */}
            {hasValidStart && (
              <Marker
                position={[Number(startPoint.vi_do), Number(startPoint.kinh_do)]}
                icon={createCustomMarkerIcon(0, true)}
              >
                <Popup>
                  <div className="text-xs font-sans space-y-1">
                    <p className="font-bold text-amber-700 uppercase">★ Điểm xuất phát</p>
                    <p className="font-semibold text-slate-900">{startPoint.ten_dia_diem}</p>
                    <p className="text-slate-500">{startPoint.dia_chi}</p>
                  </div>
                </Popup>
              </Marker>
            )}

            {/* Markers các điểm tham quan */}
            {stops
              .filter((stop) => stop.vi_do != null && stop.kinh_do != null)
              .map((stop, idx) => (
              <Marker
                key={stop.id.toString()}
                position={[Number(stop.vi_do), Number(stop.kinh_do)]}
                icon={createCustomMarkerIcon(idx + 1, false)}
              >
                <Popup maxWidth={300}>
                  <div className="font-sans space-y-2.5 w-[250px] sm:w-[270px] py-0.5">
                    {stop.anh_dai_dien ? (
                      <div className="relative h-32 w-full rounded-xl overflow-hidden bg-surface-soft">
                        <img
                          src={stop.anh_dai_dien}
                          alt={stop.ten_dia_diem}
                          className="w-full h-full object-cover"
                        />
                        <span className="absolute top-2 left-2 px-2.5 py-1 rounded-full bg-white/95 backdrop-blur-xs text-brand text-[11px] font-bold shadow-xs">
                          Chặng {idx + 1} của hành trình
                        </span>
                      </div>
                    ) : (
                      <span className="inline-flex items-center px-2.5 py-1 rounded-full bg-surface-tint text-brand text-[11px] font-bold">
                        Chặng {idx + 1} của hành trình
                      </span>
                    )}

                    <div className="flex items-start justify-between gap-2">
                      <h4 className="font-bold text-ink text-sm leading-snug line-clamp-1">
                        {stop.ten_dia_diem}
                      </h4>
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-accent-soft/60 text-accent-ink text-[11px] font-bold shrink-0">
                        <Star className="w-3 h-3 text-amber-500 fill-amber-500" />
                        <span>
                          {stop.so_danh_gia > 0 && stop.diem_danh_gia_tb
                            ? `${stop.diem_danh_gia_tb} (${stop.so_danh_gia})`
                            : 'Mới'}
                        </span>
                      </span>
                    </div>

                    <p className="text-xs text-ink-muted leading-relaxed line-clamp-2 !my-0">
                      {stop.mo_ta_ngan || stop.dia_chi || stop.tinh_thanh?.ten_tinh_thanh || 'Điểm đến trong lộ trình'}
                    </p>

                    <div className="flex items-center gap-1.5 text-[11px] text-ink-muted">
                      <Clock className="w-3.5 h-3.5 text-brand shrink-0" />
                      <span>
                        {stop.gio_mo_cua && stop.gio_dong_cua
                          ? `Mở cửa ${stop.gio_mo_cua} - ${stop.gio_dong_cua}`
                          : 'Mở cửa cả ngày'}
                      </span>
                      <span>•</span>
                      <span className="font-semibold text-brand">
                        {stop.gia_tham_quan > 0
                          ? `${Number(stop.gia_tham_quan).toLocaleString('vi-VN')} đ`
                          : 'Miễn phí vé'}
                      </span>
                    </div>

                    <Link
                      to={`/destinations/${stop.id}`}
                      className="w-full py-2 px-3 rounded-full bg-brand hover:bg-brand-hover !text-white no-underline text-xs font-bold flex items-center justify-center gap-1.5 transition"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                      <span>Đã có trong lộ trình (Chặng {idx + 1})</span>
                    </Link>
                  </div>
                </Popup>
              </Marker>
            ))}
          </MapContainer>
          </div>

          {/* 3 Compact Real-data Cards Underneath Map (Stitch UI_12) */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            <button
              type="button"
              onClick={() => {
                setModalMode('stop');
                setShowAddModal(true);
              }}
              className="bg-white rounded-2xl p-3.5 shadow-xs border border-slate-100 hover:border-brand/40 flex items-center gap-3 text-left transition cursor-pointer"
            >
              <div className="w-10 h-10 rounded-xl bg-surface-tint text-brand flex items-center justify-center shrink-0">
                <MapPin className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-bold text-ink truncate">Thêm điểm tham quan</p>
                <p className="text-[11px] text-ink-muted truncate">
                  {availableDestinations.length} địa điểm sẵn có
                </p>
              </div>
            </button>

            {(() => {
              const selectedProvObj = provinces.find(
                (p) => p.id.toString() === selectedProvince?.toString()
              );
              const weatherCity =
                stops[0]?.tinh_thanh?.ten_tinh_thanh ||
                selectedProvObj?.ten_tinh_thanh ||
                '';
              return (
                <Link
                  to={`/weather${weatherCity ? `?city=${encodeURIComponent(weatherCity)}` : ''}`}
                  className="bg-white rounded-2xl p-3.5 shadow-xs border border-slate-100 hover:border-brand/40 flex items-center gap-3 transition"
                >
                  <div className="w-10 h-10 rounded-xl bg-accent-soft/60 text-accent-ink flex items-center justify-center shrink-0">
                    <CloudSun className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-ink truncate">Thời tiết tuyến đường</p>
                    <p className="text-[11px] text-ink-muted truncate">
                      {weatherCity ? `Dự báo tại ${weatherCity}` : 'Xem dự báo 7 ngày'}
                    </p>
                  </div>
                </Link>
              );
            })()}

            <Link
              to="/trips/ai-create"
              className="bg-white rounded-2xl p-3.5 shadow-xs border border-slate-100 hover:border-brand/40 flex items-center gap-3 transition"
            >
              <div className="w-10 h-10 rounded-xl bg-surface-soft text-brand flex items-center justify-center shrink-0">
                <Sparkles className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-bold text-ink truncate">Tạo lịch trình AI</p>
                <p className="text-[11px] text-ink-muted truncate">Gợi ý tự động theo ngày</p>
              </div>
            </Link>
          </div>
        </div>
      </div>

      {/* Modal Chọn Thêm Điểm Tham Quan */}
      {showAddModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-in fade-in duration-150">
          <div className="bg-white rounded-3xl max-w-lg w-full max-h-[80vh] flex flex-col shadow-2xl border border-slate-100">
            <div className="p-5 border-b border-slate-100 flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  {modalMode === 'start'
                    ? 'Chọn điểm xuất phát'
                    : 'Chọn địa điểm thêm vào hành trình'}
                </h3>
                <p className="text-xs text-slate-500">
                  {modalMode === 'start'
                    ? 'Chọn một địa điểm có sẵn làm điểm khởi hành'
                    : 'Danh sách các điểm đến có tọa độ chuẩn'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-500 flex items-center justify-center text-sm font-bold"
              >
                ✕
              </button>
            </div>

            <div className="p-4 overflow-y-auto space-y-2 flex-1">
              {availableDestinations.map((dest) => {
                const isSelected =
                  modalMode === 'stop' &&
                  stops.some((s) => s.id.toString() === dest.id.toString());
                return (
                  <div
                    key={dest.id}
                    className="p-3 rounded-2xl border border-slate-200 hover:border-brand/50 flex items-center justify-between gap-3 transition"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      {dest.anh_dai_dien ? (
                        <img
                          src={dest.anh_dai_dien}
                          alt={dest.ten_dia_diem}
                          className="w-12 h-12 rounded-xl object-cover shrink-0"
                        />
                      ) : (
                        <div className="w-12 h-12 rounded-xl bg-surface-soft text-brand flex items-center justify-center shrink-0">
                          <MapPin className="w-5 h-5" />
                        </div>
                      )}
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-ink truncate">{dest.ten_dia_diem}</p>
                        <p className="text-[11px] text-ink-muted truncate">{dest.dia_chi || dest.tinh_thanh?.ten_tinh_thanh}</p>
                        <span className="text-[10px] font-semibold text-brand bg-surface-soft px-2 py-0.5 rounded-md mt-1 inline-block">
                          {dest.gia_tham_quan > 0 ? `${Number(dest.gia_tham_quan).toLocaleString('vi-VN')} đ` : 'Miễn phí'}
                        </span>
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={isSelected}
                      onClick={() => {
                        if (modalMode === 'start') {
                          setStartPoint({
                            id: 'start_point',
                            ten_dia_diem: dest.ten_dia_diem,
                            dia_chi: dest.dia_chi || dest.tinh_thanh?.ten_tinh_thanh || '',
                            vi_do: Number(dest.vi_do),
                            kinh_do: Number(dest.kinh_do),
                          });
                          setShowAddModal(false);
                        } else {
                          handleAddStop(dest);
                        }
                      }}
                      className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition shrink-0 ${
                        isSelected
                          ? 'bg-slate-100 text-slate-400 cursor-not-allowed'
                          : 'bg-brand hover:bg-brand-hover text-white cursor-pointer shadow-xs'
                      }`}
                    >
                      {isSelected ? 'Đã thêm' : 'Chọn'}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
