import React, { useState, useEffect, useRef } from 'react';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { toast } from '../utils/toast';
import { destinationService } from '../services/destinationService';
import { aiService } from '../services/aiService';
import weatherService from '../services/weatherService';
import SearchSuggestions from '../components/SearchSuggestions';
import { normalizeVietnamese, VIETNAM_WEATHER_LOCATIONS } from '../utils/vietnamese';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { MapContainer, TileLayer, Marker, Popup, Polyline, useMap } from 'react-leaflet';
import {
  Sparkles,
  MapPin,
  Search,
  X,
  Calendar,
  DollarSign,
  Users,
  Compass,
  Clock,
  ArrowRight,
  RotateCcw,
  BookmarkCheck,
  AlertTriangle,
  CheckCircle2,
  Plus,
  Minus,
  Info,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  Sun,
  Sunset,
  Moon,
  ExternalLink,
  Layers,
  CloudSun,
  Car,
  Lightbulb,
  Route,
  Trash2,
  ArrowUp,
  ArrowDown,
  Printer,
  Zap,
  Maximize2,
  Wallet,
  Tag
} from 'lucide-react';

const createNumberedPin = (num) =>
  L.divIcon({
    className: '',
    html: `<div style="width:26px;height:26px;border-radius:9999px;background:#0F766E;color:#fff;font-weight:800;font-size:12px;display:flex;align-items:center;justify-content:center;border:2px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,0.28);">${num}</div>`,
    iconSize: [26, 26],
    iconAnchor: [13, 13],
  });

function FitBoundsOnStops({ stops }) {
  const map = useMap();
  useEffect(() => {
    if (!stops || stops.length === 0) return;
    if (stops.length === 1) {
      map.setView([stops[0].lat, stops[0].lng], 13);
      return;
    }
    const bounds = L.latLngBounds(stops.map((s) => [s.lat, s.lng]));
    if (bounds.isValid()) {
      map.fitBounds(bounds, { padding: [34, 34], maxZoom: 14 });
    }
  }, [map, stops]);
  return null;
}

const POPULAR_INTERESTS = [
  'Văn hóa & Di tích lịch sử',
  'Ẩm thực & Streetfood đặc sản',
  'Biển đảo & Nghỉ dưỡng',
  'Thiên nhiên & Trekking',
  'Cà phê & Không gian chill',
  'Chụp ảnh check-in sống ảo',
  'Chợ đêm & Giải trí',
  'Tâm linh & Chùa chiền',
  'Làng nghề & Trải nghiệm bản địa',
  'Nghệ thuật & Bảo tàng',
  'Mua sắm đặc sản & Quà tặng',
  'Du lịch tiết kiệm, trải nghiệm',
];

const PACE_OPTIONS = ['Thư giãn, thong thả', 'Cân bằng, hợp lý', 'Khám phá dày đặc'];
const TRANSPORT_OPTIONS = ['Linh hoạt', 'Xe máy tự lái', 'Ô tô / Taxi / Grab', 'Xe khách / Tàu hỏa', 'Đi bộ & Xe công cộng'];
const COMPANION_OPTIONS = ['Đi một mình (Solo)', 'Cặp đôi', 'Nhóm bạn trẻ', 'Gia đình có trẻ nhỏ', 'Gia đình có người lớn tuổi'];
const STAY_OPTIONS = ['Linh hoạt', 'Khách sạn trung tâm', 'Homestay / Villa', 'Resort nghỉ dưỡng', 'Tiết kiệm / Hostel'];
const DIET_OPTIONS = ['Không yêu cầu', 'Đặc sản địa phương', 'Ăn chay / Thanh đạm', 'Hải sản tươi sống', 'Không cay / Ít dầu mỡ', 'Quán bình dân / Streetfood'];
const TIME_PREFERENCE_OPTIONS = ['Linh hoạt', 'Dậy sớm ngắm bình minh', 'Thong thả từ 09:00', 'Ưu tiên chợ đêm / Buổi tối'];

export default function TripPlannerPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const prefill = location.state?.prefill || null;
  const { user } = useAuth();
  const dayTabsRef = useRef(null);

  // Danh sách tỉnh thành
  const [provinces, setProvinces] = useState([]);
  const [loadingProvinces, setLoadingProvinces] = useState(true);
  const [showExpandedMap, setShowExpandedMap] = useState(false);
  const [customProvinces, setCustomProvinces] = useState([]);
  const [provinceInput, setProvinceInput] = useState('');
  const [showProvinceSuggestions, setShowProvinceSuggestions] = useState(false);

  // Form 6 thông tin bắt buộc - hỗ trợ chọn 1 hoặc nhiều tỉnh/thành (cả ngoài danh sách)
  const [formData, setFormData] = useState({
    tinh_thanh_ids: [],
    ngay_bat_dau: '',
    ngay_ket_thuc: '',
    ngan_sach_du_kien: 5000000,
    so_luong_nguoi: 2,
    so_thich_tags: ['Văn hóa & Di tích lịch sử', 'Ẩm thực & Streetfood đặc sản'],
    ghi_chu_so_thich: '',
    nhip_do: 'Cân bằng, hợp lý',
    phuong_tien: 'Linh hoạt',
    doi_tuong: '',
    luu_tru: 'Linh hoạt',
    che_do_an: 'Không yêu cầu',
    khung_gio_uu_tien: 'Linh hoạt',
    diem_xuat_phat: '',
    gio_den_ngay_dau: '',
    gio_ve_ngay_cuoi: '',
    ghi_chu_nang_cao: '',
  });

  // State trạng thái AI
  const [isGenerating, setIsGenerating] = useState(false);
  const [generationStep, setGenerationStep] = useState(0);
  const [errorMessage, setErrorMessage] = useState('');

  // State kết quả AI (UI_18)
  const [draftId, setDraftId] = useState(null);
  const [itineraryResult, setItineraryResult] = useState(null);
  const [activeDayIndex, setActiveDayIndex] = useState(0);

  // State khi tạo lại 1 ngày, tối ưu ngân sách & lưu
  const [isRegeneratingDay, setIsRegeneratingDay] = useState(false);
  const [isOptimizingBudget, setIsOptimizingBudget] = useState(false);
  const [editingAiStopKey, setEditingAiStopKey] = useState(null);
  const [editingAiActivity, setEditingAiActivity] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [saveSuccessTripId, setSaveSuccessTripId] = useState(null);
  const [showAdvancedOptions, setShowAdvancedOptions] = useState(false);
  const [provincePreview, setProvincePreview] = useState({
    weather: null,
    places: [],
    totalPlaces: 0,
  });

  // Load danh sách tỉnh thành khi vào trang
  useEffect(() => {
    const fetchProvinces = async () => {
      try {
        const res = await destinationService.getProvinces();
        const data = res.data || res;
        setProvinces(Array.isArray(data) ? data : []);
      } catch (err) {
        console.error('Lỗi tải danh mục tỉnh thành:', err);
      } finally {
        setLoadingProvinces(false);
      }
    };
    fetchProvinces();

    // Thiết lập ngày mặc định (từ ngày mai, kéo dài 3 ngày 2 đêm)
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    const threeDaysLater = new Date(tomorrow);
    threeDaysLater.setDate(tomorrow.getDate() + 2);

    setFormData((prev) => ({
      ...prev,
      tinh_thanh_ids: prefill?.tinh_thanh_id ? [String(prefill.tinh_thanh_id)] : prev.tinh_thanh_ids,
      ngay_bat_dau: prefill?.ngay_bat_dau || tomorrow.toISOString().split('T')[0],
      ngay_ket_thuc: prefill?.ngay_ket_thuc || threeDaysLater.toISOString().split('T')[0],
      ngan_sach_du_kien: prefill?.ngan_sach_du_kien ? Number(prefill.ngan_sach_du_kien) : prev.ngan_sach_du_kien,
    }));
  }, []);

  // Tự động đồng bộ thời tiết & số lượng địa điểm thật tại tỉnh chính đang chọn
  useEffect(() => {
    const primaryId = formData.tinh_thanh_ids[0];
    const primaryObj = primaryId
      ? provinces.find((p) => p.id.toString() === primaryId.toString())
      : null;
    const cityName = primaryObj?.ten_tinh_thanh || customProvinces[0] || '';
    if (!cityName) {
      setProvincePreview({ weather: null, places: [], totalPlaces: 0 });
      return;
    }

    let active = true;
    Promise.all([
      weatherService.getWeather({ city: cityName }).catch(() => null),
      primaryId
        ? destinationService
            .getDestinations({ tinh_thanh_id: primaryId, limit: 3 })
            .catch(() => null)
        : destinationService.getDestinations({ search: cityName, limit: 3 }).catch(() => null),
    ]).then(([wRes, dRes]) => {
      if (!active) return;
      setProvincePreview({
        weather: wRes?.success ? wRes.data?.hien_tai : null,
        places: dRes?.success && Array.isArray(dRes.data) ? dRes.data : [],
        totalPlaces: dRes?.pagination?.total || (Array.isArray(dRes?.data) ? dRes.data.length : 0),
      });
    });

    return () => {
      active = false;
    };
  }, [formData.tinh_thanh_ids, customProvinces, provinces]);

  // Tính số ngày
  const calculateDays = () => {
    if (!formData.ngay_bat_dau || !formData.ngay_ket_thuc) return 0;
    const start = new Date(formData.ngay_bat_dau);
    const end = new Date(formData.ngay_ket_thuc);
    const diff = Math.ceil((end - start) / (1000 * 60 * 60 * 24)) + 1;
    return diff > 0 ? diff : 0;
  };

  const totalDays = calculateDays();

  // Đổi tag sở thích
  const toggleInterestTag = (tag) => {
    setFormData((prev) => {
      const exists = prev.so_thich_tags.includes(tag);
      return {
        ...prev,
        so_thich_tags: exists
          ? prev.so_thich_tags.filter((t) => t !== tag)
          : [...prev.so_thich_tags, tag],
      };
    });
  };

  // Bước mô phỏng sinh động khi chờ AI
  const aiSteps = [
    'Đang phân tích sở thích du lịch và giới hạn ngân sách...',
    'Đang tra cứu cơ sở dữ liệu các điểm đến du lịch đã kiểm duyệt...',
    'Đang kích hoạt mô hình Gemini AI để sắp xếp các cung đường...',
    'Đang tối ưu thời gian di chuyển và dự toán chi phí chi tiết...',
  ];

  // Xử lý gửi yêu cầu tạo lịch trình (UI_17 -> UI_18)
  const handleGenerate = async (e) => {
    e.preventDefault();
    setErrorMessage('');

    if (
      (!formData.tinh_thanh_ids || formData.tinh_thanh_ids.length === 0) &&
      customProvinces.length === 0
    ) {
      setErrorMessage('Vui lòng chọn hoặc nhập ít nhất 1 tỉnh / thành phố muốn đến.');
      return;
    }

    if (totalDays <= 0) {
      setErrorMessage('Ngày kết thúc phải diễn ra sau hoặc cùng ngày bắt đầu');
      return;
    }

    if (totalDays > 14) {
      setErrorMessage('Hệ thống hỗ trợ lịch trình tối đa 14 ngày. Vui lòng chọn khoảng thời gian ngắn hơn.');
      return;
    }

    if (!formData.ngan_sach_du_kien || formData.ngan_sach_du_kien < 100000) {
      setErrorMessage('Vui lòng nhập ngân sách dự kiến hợp lệ (tối thiểu 100,000 VNĐ)');
      return;
    }

    setIsGenerating(true);
    setGenerationStep(0);

    const stepInterval = setInterval(() => {
      setGenerationStep((prev) => (prev < aiSteps.length - 1 ? prev + 1 : prev));
    }, 4500);

    try {
      const so_thich = [
        ...formData.so_thich_tags,
        formData.ghi_chu_so_thich.trim(),
      ].filter(Boolean).join(', ');

      const payload = {
        tinh_thanh_id: formData.tinh_thanh_ids[0] || undefined,
        tinh_thanh_ids: formData.tinh_thanh_ids,
        tinh_thanh_names: customProvinces,
        ngay_bat_dau: formData.ngay_bat_dau,
        ngay_ket_thuc: formData.ngay_ket_thuc,
        ngan_sach_du_kien: Number(formData.ngan_sach_du_kien),
        so_luong_nguoi: Number(formData.so_luong_nguoi),
        so_thich: so_thich || 'Khám phá văn hóa ẩm thực và chụp ảnh kỷ niệm',
        nhip_do: formData.nhip_do,
        phuong_tien: formData.phuong_tien,
        doi_tuong: formData.doi_tuong,
        luu_tru: formData.luu_tru,
        che_do_an: formData.che_do_an,
        khung_gio_uu_tien: formData.khung_gio_uu_tien,
        diem_xuat_phat: formData.diem_xuat_phat.trim(),
        gio_den_ngay_dau: formData.gio_den_ngay_dau,
        gio_ve_ngay_cuoi: formData.gio_ve_ngay_cuoi,
        ghi_chu_nang_cao: formData.ghi_chu_nang_cao.trim(),
      };

      const res = await aiService.generateItinerary(payload);
      clearInterval(stepInterval);

      if (res.success && res.data) {
        setDraftId(res.data.ban_nhap_id);
        setItineraryResult(res.data.noi_dung_lich_trinh);
        setActiveDayIndex(0);
        window.scrollTo({ top: 0, behavior: 'smooth' });
      } else {
        throw new Error(res.message || 'Không thể tạo lịch trình bằng AI');
      }
    } catch (err) {
      clearInterval(stepInterval);
      setErrorMessage(err.message || 'Hệ thống AI tạm thời bận hoặc có lỗi kết nối. Vui lòng thử lại.');
    } finally {
      setIsGenerating(false);
    }
  };

  // Tạo lại 1 ngày cụ thể
  const handleRegenerateDay = async (thu_tu_ngay) => {
    if (!draftId) return;
    setIsRegeneratingDay(true);
    try {
      const res = await aiService.regenerateDay(draftId, thu_tu_ngay);
      if (res.success && res.data?.ngay_moi) {
        setItineraryResult((prev) => {
          if (!prev) return prev;
          const updatedDays = prev.cac_ngay.map((d) =>
            d.thu_tu_ngay === thu_tu_ngay ? res.data.ngay_moi : d
          );
          return {
            ...prev,
            cac_ngay: updatedDays,
            tong_quang_duong_km:
              res.data.tong_quang_duong_km ?? prev.tong_quang_duong_km,
          };
        });
      }
    } catch (err) {
      toast.error(err.message || 'Không thể tạo lại ngày này');
    } finally {
      setIsRegeneratingDay(false);
    }
  };

  // Tối ưu lại lịch trình cho vừa ngân sách
  const handleOptimizeBudget = async () => {
    if (!draftId) return;
    setIsOptimizingBudget(true);
    try {
      const res = await aiService.optimizeBudget(draftId);
      if (res.success && res.data?.noi_dung_lich_trinh) {
        setItineraryResult(res.data.noi_dung_lich_trinh);
        setActiveDayIndex(0);
      }
    } catch (err) {
      toast.error(err.message || 'Không thể tối ưu ngân sách lúc này');
    } finally {
      setIsOptimizingBudget(false);
    }
  };

  // Cập nhật nhanh thứ tự / xóa 1 chặng trong ngày trước khi lưu
  const syncUpdatedDayStops = async (thu_tu_ngay, nextChangs) => {
    if (!draftId) return;
    // Cập nhật ngay trên UI trước
    setItineraryResult((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        cac_ngay: prev.cac_ngay.map((d) =>
          d.thu_tu_ngay === thu_tu_ngay ? { ...d, cac_chang: nextChangs } : d
        ),
      };
    });
    try {
      const res = await aiService.updateDraftDay(draftId, thu_tu_ngay, nextChangs);
      if (res.success && res.data?.ngay_moi) {
        setItineraryResult((prev) => {
          if (!prev) return prev;
          return {
            ...prev,
            cac_ngay: prev.cac_ngay.map((d) =>
              d.thu_tu_ngay === thu_tu_ngay ? res.data.ngay_moi : d
            ),
            tong_quang_duong_km: res.data.tong_quang_duong_km ?? prev.tong_quang_duong_km,
            tong_chi_phi_uoc_tinh: res.data.tong_chi_phi_uoc_tinh ?? prev.tong_chi_phi_uoc_tinh,
            vuot_ngan_sach: res.data.vuot_ngan_sach ?? prev.vuot_ngan_sach,
            canh_bao: res.data.canh_bao,
          };
        });
      }
    } catch (err) {
      console.warn('Sync draft day error:', err.message);
    }
  };

  const handleMoveStop = (thu_tu_ngay, stopIdx, direction) => {
    const dayObj = itineraryResult?.cac_ngay?.find((d) => d.thu_tu_ngay === thu_tu_ngay);
    if (!dayObj?.cac_chang) return;
    const targetIdx = stopIdx + direction;
    if (targetIdx < 0 || targetIdx >= dayObj.cac_chang.length) return;
    const next = [...dayObj.cac_chang];
    [next[stopIdx], next[targetIdx]] = [next[targetIdx], next[stopIdx]];
    syncUpdatedDayStops(thu_tu_ngay, next);
  };

  const handleDeleteStop = (thu_tu_ngay, stopIdx) => {
    const dayObj = itineraryResult?.cac_ngay?.find((d) => d.thu_tu_ngay === thu_tu_ngay);
    if (!dayObj?.cac_chang || dayObj.cac_chang.length <= 1) return;
    const next = dayObj.cac_chang.filter((_, idx) => idx !== stopIdx);
    syncUpdatedDayStops(thu_tu_ngay, next);
  };

  // Lưu bản nháp AI vào lịch trình chính thức
  const handleSaveDraft = async () => {
    if (!user) {
      toast.error('Vui lòng đăng nhập để lưu lịch trình chuyến đi vào tài khoản của bạn.');
      navigate('/login');
      return;
    }

    if (!draftId) return;

    setIsSaving(true);
    try {
      const res = await aiService.saveDraft(
        draftId,
        itineraryResult.ten_lich_trinh || `Kỳ nghỉ ${selectedProvince?.ten_tinh_thanh || ''}`
      );
      if (res.success && res.data?.trip_id) {
        setSaveSuccessTripId(res.data.trip_id);
      } else {
        throw new Error(res.message || 'Lưu lịch trình thất bại');
      }
    } catch (err) {
      toast.error(err.message || 'Không thể lưu lịch trình');
    } finally {
      setIsSaving(false);
    }
  };

  const selectedProvince = provinces.find((p) => p.id.toString() === formData.tinh_thanh_id?.toString());

  return (
    <div className="min-h-screen bg-surface py-8 px-4 sm:px-6 lg:px-8">
      <div className="max-w-6xl mx-auto">
        {/* Breadcrumb & Status */}
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div className="flex items-center gap-2 text-xs text-ink-muted">
            <Link to="/" className="hover:text-brand">Trang chủ</Link>
            <span>›</span>
            <Link to="/my-trips" className="hover:text-brand">Lịch trình</Link>
            <span>›</span>
            <span className="font-semibold text-ink">Tạo lịch trình AI</span>
          </div>
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-surface-soft text-brand text-[11px] font-semibold border border-brand/15">
            <span className="w-2 h-2 rounded-full bg-brand" />
            Hệ thống gợi ý đang hoạt động tối ưu
          </span>
        </div>

        {/* Header Title (Stitch UI_18) */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8">
          <div>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-surface-tint text-brand text-[11px] font-bold mb-2">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Trợ lý lập kế hoạch thông minh</span>
            </span>
            <h1 className="text-3xl sm:text-4xl font-black text-ink tracking-tight">
              Để AI lên kế hoạch cho chuyến đi của bạn
            </h1>
            <p className="mt-2 text-ink-muted max-w-2xl text-xs sm:text-sm">
              Chỉ mất 30 giây để TripMate AI tính toán tuyến đường, dự báo thời tiết và gợi ý điểm đến hoàn hảo nhất.
            </p>
          </div>

          <Link
            to="/trips/manual-create"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-full border border-brand/20 bg-surface-soft hover:bg-surface-muted text-brand text-xs font-bold shadow-2xs transition self-start md:self-auto shrink-0"
          >
            <Compass className="w-3.5 h-3.5" />
            <span>Chuyển sang Tự tạo thủ công</span>
          </Link>
        </div>

        {/* ======================================================== */}
        {/* PHASE 1: FORM 2 CỘT TỐI ƯU (Stitch UI_18) */}
        {/* ======================================================== */}
        {!itineraryResult && !isGenerating && (
          <div className="space-y-6">
            <div className="bg-white rounded-3xl border border-slate-100 shadow-xl shadow-slate-200/40 p-6 sm:p-9">
              {errorMessage && (
                <div className="mb-6 p-4 rounded-2xl bg-red-50 border border-red-200 text-red-700 text-sm flex items-start gap-3">
                  <AlertTriangle className="w-5 h-5 text-red-500 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-semibold">Thông tin chưa hợp lệ</p>
                    <p className="mt-0.5">{errorMessage}</p>
                  </div>
                </div>
              )}

              <form onSubmit={handleGenerate} className="space-y-8">
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-start">
                  {/* CỘT TRÁI (6 cols): Điểm đến, Thời gian, Ngân sách & Đồng bộ thực tế */}
                  <div className="lg:col-span-6 space-y-5">
                    {/* 1. Điểm đến du lịch (Tỉnh / Thành phố) */}
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-2">
                        <label className="text-sm font-bold text-ink flex items-center gap-1.5">
                          <MapPin className="w-4 h-4 text-brand" />
                          <span>Điểm đến du lịch (Tỉnh / Thành phố)</span>
                          <span className="text-red-500">*</span>
                        </label>
                        <span className="text-[11px] font-semibold text-brand bg-surface-soft px-2.5 py-0.5 rounded-full">
                          Đã chọn {formData.tinh_thanh_ids.length + customProvinces.length}
                        </span>
                      </div>

                      {loadingProvinces ? (
                        <div className="h-12 bg-slate-100 rounded-xl animate-pulse" />
                      ) : (
                        <div className="space-y-2.5">
                          {(formData.tinh_thanh_ids.length > 0 || customProvinces.length > 0) && (
                            <div className="flex flex-wrap gap-1.5">
                              {formData.tinh_thanh_ids.map((provId) => {
                                const prov = provinces.find((p) => p.id.toString() === provId);
                                if (!prov) return null;
                                return (
                                  <span
                                    key={provId}
                                    className="px-3 py-1.5 rounded-full text-xs font-semibold bg-brand text-white shadow-2xs flex items-center gap-1.5"
                                  >
                                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                                    <span>{prov.ten_tinh_thanh}</span>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setFormData((prev) => ({
                                          ...prev,
                                          tinh_thanh_ids: prev.tinh_thanh_ids.filter((id) => id !== provId),
                                        }))
                                      }
                                      className="hover:bg-brand-hover rounded-full p-0.5 cursor-pointer"
                                      aria-label={`Bỏ ${prov.ten_tinh_thanh}`}
                                    >
                                      <X className="w-3 h-3" />
                                    </button>
                                  </span>
                                );
                              })}

                              {customProvinces.map((name) => (
                                <span
                                  key={`custom-${name}`}
                                  className="px-3 py-1.5 rounded-full text-xs font-semibold bg-brand text-white shadow-2xs flex items-center gap-1.5"
                                >
                                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                                  <span>{name}</span>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setCustomProvinces((prev) => prev.filter((item) => item !== name))
                                    }
                                    className="hover:bg-brand-hover rounded-full p-0.5 cursor-pointer"
                                    aria-label={`Bỏ ${name}`}
                                  >
                                    <X className="w-3 h-3" />
                                  </button>
                                </span>
                              ))}
                            </div>
                          )}

                          {(() => {
                            const addProvinceSelection = (rawOrId) => {
                              if (rawOrId && typeof rawOrId === 'object' && rawOrId.id) {
                                const idStr = rawOrId.id.toString();
                                setFormData((prev) => ({
                                  ...prev,
                                  tinh_thanh_ids: prev.tinh_thanh_ids.includes(idStr)
                                    ? prev.tinh_thanh_ids
                                    : [...prev.tinh_thanh_ids, idStr],
                                }));
                                setProvinceInput('');
                                setShowProvinceSuggestions(false);
                                return;
                              }

                              const clean = (
                                typeof rawOrId === 'string' ? rawOrId : rawOrId?.label || ''
                              ).trim();
                              if (!clean) return;
                              const normClean = normalizeVietnamese(clean);
                              const existingDb = provinces.find(
                                (p) =>
                                  normalizeVietnamese(p.ten_tinh_thanh) === normClean ||
                                  normalizeVietnamese(p.ten_tinh_thanh).includes(normClean)
                              );
                              if (existingDb && normalizeVietnamese(existingDb.ten_tinh_thanh) === normClean) {
                                const idStr = existingDb.id.toString();
                                setFormData((prev) => ({
                                  ...prev,
                                  tinh_thanh_ids: prev.tinh_thanh_ids.includes(idStr)
                                    ? prev.tinh_thanh_ids
                                    : [...prev.tinh_thanh_ids, idStr],
                                }));
                              } else if (
                                !customProvinces.some((c) => normalizeVietnamese(c) === normClean)
                              ) {
                                setCustomProvinces((prev) => [...prev, clean]);
                              }
                              setProvinceInput('');
                              setShowProvinceSuggestions(false);
                            };

                            const q = normalizeVietnamese(provinceInput);
                            const selectedIds = new Set(formData.tinh_thanh_ids);
                            const selectedCustomNorms = new Set(
                              customProvinces.map((c) => normalizeVietnamese(c))
                            );

                            const dbMatches = provinces
                              .filter((p) => {
                                if (selectedIds.has(p.id.toString())) return false;
                                const norm = normalizeVietnamese(p.ten_tinh_thanh);
                                return !q || norm.includes(q);
                              })
                              .map((p) => ({ id: p.id.toString(), label: p.ten_tinh_thanh }));

                            const dbNormSet = new Set(
                              provinces.map((p) => normalizeVietnamese(p.ten_tinh_thanh))
                            );
                            const extraMatches = VIETNAM_WEATHER_LOCATIONS.filter((loc) => {
                              const norm = normalizeVietnamese(loc);
                              if (selectedCustomNorms.has(norm)) return false;
                              if (provinces.some((p) => normalizeVietnamese(p.ten_tinh_thanh).includes(norm))) {
                                return false;
                              }
                              if (dbNormSet.has(norm)) return false;
                              return !q || norm.includes(q);
                            }).map((loc) => ({ id: null, label: loc }));

                            const suggestions = [...dbMatches, ...extraMatches].slice(0, 10);

                            return (
                              <div className="relative flex gap-2">
                                <div className="relative flex-1">
                                  <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                                  <input
                                    type="text"
                                    value={provinceInput}
                                    onFocus={() => setShowProvinceSuggestions(true)}
                                    onBlur={() => setTimeout(() => setShowProvinceSuggestions(false), 180)}
                                    onChange={(e) => {
                                      setProvinceInput(e.target.value);
                                      setShowProvinceSuggestions(true);
                                    }}
                                    onKeyDown={(e) => {
                                      if (e.key === 'Enter') {
                                        e.preventDefault();
                                        if (suggestions.length > 0 && q) {
                                          addProvinceSelection(suggestions[0]);
                                        } else {
                                          addProvinceSelection(provinceInput);
                                        }
                                      }
                                    }}
                                    placeholder="Nhập tỉnh, thành phố muốn đến..."
                                    className="w-full pl-10 pr-4 py-2.5 bg-surface-soft border border-transparent focus:border-brand/30 focus:bg-white rounded-xl text-sm text-ink placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-brand/20 transition"
                                  />
                                  <SearchSuggestions
                                    items={suggestions}
                                    visible={showProvinceSuggestions && suggestions.length > 0}
                                    onSelect={(item) => addProvinceSelection(item)}
                                  />
                                </div>
                                <button
                                  type="button"
                                  onClick={() => addProvinceSelection(provinceInput)}
                                  disabled={!provinceInput.trim()}
                                  className="px-4 py-2.5 rounded-xl text-xs font-semibold bg-surface-soft text-brand hover:bg-surface-muted disabled:opacity-50 transition cursor-pointer shrink-0"
                                >
                                  + Thêm
                                </button>
                              </div>
                            );
                          })()}
                        </div>
                      )}
                    </div>

                    {/* 2 & 3. Ngày bắt đầu & Ngày kết thúc */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-sm font-bold text-ink mb-1.5 flex items-center gap-1.5">
                          <Calendar className="w-4 h-4 text-brand" />
                          <span>Ngày bắt đầu</span>
                          <span className="text-red-500">*</span>
                        </label>
                        <input
                          type="date"
                          required
                          value={formData.ngay_bat_dau}
                          onChange={(e) => setFormData({ ...formData, ngay_bat_dau: e.target.value })}
                          className="w-full px-3.5 py-2.5 bg-surface-soft border border-transparent focus:border-brand/30 focus:bg-white rounded-xl text-sm text-ink font-medium focus:outline-none focus:ring-2 focus:ring-brand/20 transition"
                        />
                      </div>

                      <div>
                        <div className="flex items-center justify-between mb-1.5">
                          <label className="text-sm font-bold text-ink flex items-center gap-1.5">
                            <Calendar className="w-4 h-4 text-brand" />
                            <span>Ngày kết thúc</span>
                            <span className="text-red-500">*</span>
                          </label>
                          {totalDays > 0 && (
                            <span className="px-2 py-0.5 rounded-full bg-accent-soft text-accent-ink text-[11px] font-bold">
                              {totalDays}N{Math.max(0, totalDays - 1)}Đ
                            </span>
                          )}
                        </div>
                        <input
                          type="date"
                          required
                          value={formData.ngay_ket_thuc}
                          onChange={(e) => setFormData({ ...formData, ngay_ket_thuc: e.target.value })}
                          className="w-full px-3.5 py-2.5 bg-surface-soft border border-transparent focus:border-brand/30 focus:bg-white rounded-xl text-sm text-ink font-medium focus:outline-none focus:ring-2 focus:ring-brand/20 transition"
                        />
                      </div>
                    </div>

                    {/* 4. Ngân sách dự kiến */}
                    <div>
                      <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                        <label className="text-sm font-bold text-ink flex items-center gap-1.5">
                          <DollarSign className="w-4 h-4 text-brand" />
                          <span>Ngân sách dự kiến</span>
                          <span className="text-red-500">*</span>
                        </label>
                        {Number(formData.ngan_sach_du_kien) > 0 && Number(formData.so_luong_nguoi) > 0 && (
                          <span className="text-xs font-semibold text-brand">
                            Khoảng{' '}
                            {Math.round(
                              Number(formData.ngan_sach_du_kien) / Number(formData.so_luong_nguoi)
                            ).toLocaleString('vi-VN')}{' '}
                            đ / người
                          </span>
                        )}
                      </div>
                      <div className="relative">
                        <input
                          type="text"
                          inputMode="numeric"
                          required
                          placeholder="Nhập ngân sách dự kiến"
                          value={
                            formData.ngan_sach_du_kien !== '' && formData.ngan_sach_du_kien !== null
                              ? Number(formData.ngan_sach_du_kien).toLocaleString('vi-VN')
                              : ''
                          }
                          onChange={(e) => {
                            const raw = e.target.value.replace(/\D/g, '');
                            setFormData({ ...formData, ngan_sach_du_kien: raw ? Number(raw) : '' });
                          }}
                          className="w-full pl-4 pr-14 py-2.5 bg-surface-soft border border-transparent focus:border-brand/30 focus:bg-white rounded-xl text-sm text-ink font-bold focus:outline-none focus:ring-2 focus:ring-brand/20 transition"
                        />
                        <span className="absolute right-4 top-1/2 -translate-y-1/2 text-xs font-bold text-ink-muted">
                          VNĐ
                        </span>
                      </div>
                      <div className="flex flex-wrap gap-1.5 mt-2">
                        {[3000000, 5000000, 8000000, 12000000].map((quickAmount) => (
                          <button
                            type="button"
                            key={quickAmount}
                            onClick={() => setFormData({ ...formData, ngan_sach_du_kien: quickAmount })}
                            className={`text-xs px-2.5 py-1 rounded-lg border transition cursor-pointer ${
                              Number(formData.ngan_sach_du_kien) === quickAmount
                                ? 'bg-surface-tint border-brand/30 text-brand font-bold'
                                : 'bg-white border-slate-200 text-ink-muted hover:bg-surface-soft'
                            }`}
                          >
                            {(quickAmount / 1000000).toFixed(0)} triệu
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Thanh trạng thái đồng bộ gọn nhẹ (Dữ liệu thật từ DB + Open-Meteo) */}
                    {(provincePreview.weather || provincePreview.totalPlaces > 0) && (
                      <div className="rounded-xl bg-surface-soft px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className="inline-flex items-center gap-1.5 font-semibold text-brand">
                          <MapPin className="w-3.5 h-3.5 shrink-0" />
                          {provincePreview.totalPlaces > 0
                            ? `Đã đồng bộ ${provincePreview.totalPlaces} địa điểm trong hệ thống`
                            : 'Sẵn sàng gợi ý bằng TripMate AI'}
                        </span>
                        {provincePreview.weather && (
                          <span className="inline-flex items-center gap-1.5 text-ink-muted font-medium">
                            <CloudSun className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                            <span>
                              {provincePreview.weather.nhiet_do}°C • {provincePreview.weather.mo_ta}
                            </span>
                          </span>
                        )}
                      </div>
                    )}
                  </div>

                  {/* CỘT PHẢI (6 cols): Số người, Sở thích, Nhịp độ, Tùy chọn nâng cao & Mẹo */}
                  <div className="lg:col-span-6 space-y-5">
                    {/* 5. Số lượng người tham gia */}
                    <div>
                      <label className="block text-sm font-bold text-ink mb-1.5 flex items-center gap-1.5">
                        <Users className="w-4 h-4 text-brand" />
                        <span>Số lượng người tham gia</span>
                        <span className="text-red-500">*</span>
                      </label>
                      <div className="flex items-center justify-between px-4 py-2 bg-surface-soft rounded-xl">
                        <span className="text-sm font-semibold text-ink">
                          {formData.so_luong_nguoi} người
                        </span>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              setFormData((prev) => ({
                                ...prev,
                                so_luong_nguoi: Math.max(1, Number(prev.so_luong_nguoi) - 1),
                              }))
                            }
                            className="w-8 h-8 rounded-full bg-white border border-slate-200 flex items-center justify-center text-ink hover:bg-slate-100 transition cursor-pointer"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                          <span className="w-6 text-center text-sm font-bold text-ink">
                            {formData.so_luong_nguoi}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              setFormData((prev) => ({
                                ...prev,
                                so_luong_nguoi: Math.min(20, Number(prev.so_luong_nguoi) + 1),
                              }))
                            }
                            className="w-8 h-8 rounded-full bg-white border border-slate-200 flex items-center justify-center text-ink hover:bg-slate-100 transition cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>

                    {/* 6. Sở thích & Phong cách du lịch */}
                    <div>
                      <div className="flex items-center justify-between mb-2">
                        <label className="text-sm font-bold text-ink flex items-center gap-1.5">
                          <Compass className="w-4 h-4 text-brand" />
                          <span>Sở thích &amp; Phong cách du lịch</span>
                          <span className="text-red-500">*</span>
                        </label>
                        <span className="text-[11px] text-ink-muted">Chọn nhiều mục</span>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {POPULAR_INTERESTS.map((interest) => {
                          const isSelected = formData.so_thich_tags.includes(interest);
                          return (
                            <button
                              type="button"
                              key={interest}
                              onClick={() => toggleInterestTag(interest)}
                              className={`px-3 py-1.5 rounded-full text-xs font-medium border transition cursor-pointer ${
                                isSelected
                                  ? 'bg-brand border-brand text-white shadow-2xs'
                                  : 'bg-surface-soft border-transparent text-ink hover:border-brand/30'
                              }`}
                            >
                              {interest}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Nhịp độ chuyến đi (Segmented Control) */}
                    <div>
                      <p className="text-sm font-bold text-ink mb-2">Nhịp độ chuyến đi</p>
                      <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-surface-soft">
                        {PACE_OPTIONS.map((opt) => {
                          const active = formData.nhip_do === opt;
                          const shortLabel = opt.split(',')[0];
                          return (
                            <button
                              key={opt}
                              type="button"
                              onClick={() => setFormData((prev) => ({ ...prev, nhip_do: opt }))}
                              className={`py-2 px-2 rounded-lg text-xs font-semibold transition cursor-pointer ${
                                active
                                  ? 'bg-white text-brand shadow-xs'
                                  : 'text-ink-muted hover:text-ink'
                              }`}
                            >
                              {shortLabel}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Tùy chọn nâng cao (Full-width, chia 2 cột cân đối khi mở) */}
                <div className="rounded-2xl border border-slate-100 bg-surface-soft/50 overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setShowAdvancedOptions((prev) => !prev)}
                    className="w-full px-4 py-3.5 flex items-center justify-between text-xs sm:text-sm font-bold text-ink hover:bg-surface-soft transition cursor-pointer"
                  >
                    <span className="flex items-center gap-2">
                      <Layers className="w-4 h-4 text-brand" />
                      <span>Tùy chỉnh nâng cao (Phương tiện, Lưu trú, Ăn uống, Yêu cầu riêng)</span>
                    </span>
                    {showAdvancedOptions ? (
                      <ChevronUp className="w-4 h-4 text-ink-muted" />
                    ) : (
                      <ChevronDown className="w-4 h-4 text-ink-muted" />
                    )}
                  </button>

                  {showAdvancedOptions && (
                    <div className="p-4 sm:p-5 border-t border-slate-100 bg-white space-y-5">
                      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                        {/* Cột trái nâng cao: Phương tiện, Đối tượng, Lưu trú */}
                        <div className="space-y-4">
                          <div>
                            <p className="text-xs font-semibold text-ink-muted mb-2">Phương tiện ưu tiên</p>
                            <div className="flex flex-wrap gap-1.5">
                              {TRANSPORT_OPTIONS.map((opt) => (
                                <button
                                  key={opt}
                                  type="button"
                                  onClick={() => setFormData((prev) => ({ ...prev, phuong_tien: opt }))}
                                  className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition cursor-pointer ${
                                    formData.phuong_tien === opt
                                      ? 'bg-brand border-brand text-white'
                                      : 'bg-surface-soft border-transparent text-ink hover:border-brand/30'
                                  }`}
                                >
                                  {opt}
                                </button>
                              ))}
                            </div>
                          </div>

                          <div>
                            <p className="text-xs font-semibold text-ink-muted mb-2">Đối tượng đồng hành</p>
                            <div className="flex flex-wrap gap-1.5">
                              {COMPANION_OPTIONS.map((opt) => {
                                const active = formData.doi_tuong === opt;
                                return (
                                  <button
                                    key={opt}
                                    type="button"
                                    onClick={() =>
                                      setFormData((prev) => ({ ...prev, doi_tuong: active ? '' : opt }))
                                    }
                                    className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition cursor-pointer ${
                                      active
                                        ? 'bg-brand border-brand text-white'
                                        : 'bg-surface-soft border-transparent text-ink hover:border-brand/30'
                                    }`}
                                  >
                                    {opt}
                                  </button>
                                );
                              })}
                            </div>
                          </div>

                          <div>
                            <p className="text-xs font-semibold text-ink-muted mb-2">Phong cách lưu trú</p>
                            <div className="flex flex-wrap gap-1.5">
                              {STAY_OPTIONS.map((opt) => (
                                <button
                                  key={opt}
                                  type="button"
                                  onClick={() => setFormData((prev) => ({ ...prev, luu_tru: opt }))}
                                  className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition cursor-pointer ${
                                    formData.luu_tru === opt
                                      ? 'bg-brand border-brand text-white'
                                      : 'bg-surface-soft border-transparent text-ink hover:border-brand/30'
                                  }`}
                                >
                                  {opt}
                                </button>
                              ))}
                            </div>
                          </div>
                        </div>

                        {/* Cột phải nâng cao: Điểm xuất phát/Giờ, Ăn uống, Khung giờ */}
                        <div className="space-y-4">
                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                            <div>
                              <label className="block text-xs font-semibold text-ink-muted mb-1.5">
                                Điểm xuất phát (ngày 1)
                              </label>
                              <input
                                type="text"
                                value={formData.diem_xuat_phat}
                                onChange={(e) =>
                                  setFormData((prev) => ({ ...prev, diem_xuat_phat: e.target.value }))
                                }
                                placeholder="Nhập điểm xuất phát"
                                className="w-full px-3 py-2 bg-surface-soft rounded-xl text-xs text-ink focus:outline-none focus:ring-2 focus:ring-brand/20"
                              />
                            </div>
                            <div>
                              <label className="block text-xs font-semibold text-ink-muted mb-1.5">
                                Giờ đến (ngày đầu)
                              </label>
                              <input
                                type="time"
                                value={formData.gio_den_ngay_dau}
                                onChange={(e) =>
                                  setFormData((prev) => ({ ...prev, gio_den_ngay_dau: e.target.value }))
                                }
                                className="w-full px-3 py-2 bg-surface-soft rounded-xl text-xs text-ink focus:outline-none focus:ring-2 focus:ring-brand/20"
                              />
                            </div>
                            <div>
                              <label className="block text-xs font-semibold text-ink-muted mb-1.5">
                                Giờ về (ngày cuối)
                              </label>
                              <input
                                type="time"
                                value={formData.gio_ve_ngay_cuoi}
                                onChange={(e) =>
                                  setFormData((prev) => ({ ...prev, gio_ve_ngay_cuoi: e.target.value }))
                                }
                                className="w-full px-3 py-2 bg-surface-soft rounded-xl text-xs text-ink focus:outline-none focus:ring-2 focus:ring-brand/20"
                              />
                            </div>
                          </div>

                          <div>
                            <p className="text-xs font-semibold text-ink-muted mb-2">Chế độ ăn uống &amp; Ẩm thực</p>
                            <div className="flex flex-wrap gap-1.5">
                              {DIET_OPTIONS.map((opt) => (
                                <button
                                  key={opt}
                                  type="button"
                                  onClick={() => setFormData((prev) => ({ ...prev, che_do_an: opt }))}
                                  className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition cursor-pointer ${
                                    formData.che_do_an === opt
                                      ? 'bg-brand border-brand text-white'
                                      : 'bg-surface-soft border-transparent text-ink hover:border-brand/30'
                                  }`}
                                >
                                  {opt}
                                </button>
                              ))}
                            </div>
                          </div>

                          <div>
                            <p className="text-xs font-semibold text-ink-muted mb-2">Khung giờ ưu tiên hoạt động</p>
                            <div className="flex flex-wrap gap-1.5">
                              {TIME_PREFERENCE_OPTIONS.map((opt) => (
                                <button
                                  key={opt}
                                  type="button"
                                  onClick={() => setFormData((prev) => ({ ...prev, khung_gio_uu_tien: opt }))}
                                  className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition cursor-pointer ${
                                    formData.khung_gio_uu_tien === opt
                                      ? 'bg-brand border-brand text-white'
                                      : 'bg-surface-soft border-transparent text-ink hover:border-brand/30'
                                  }`}
                                >
                                  {opt}
                                </button>
                              ))}
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* Ô nhập tùy chỉnh chi tiết full-width */}
                      <div className="pt-4 border-t border-slate-100">
                        <label className="block text-xs font-semibold text-ink-muted mb-1.5">
                          Thông tin tùy chỉnh chi tiết cho AI
                        </label>
                        <textarea
                          rows={3}
                          value={formData.ghi_chu_nang_cao}
                          onChange={(e) =>
                            setFormData((prev) => ({ ...prev, ghi_chu_nang_cao: e.target.value }))
                          }
                          placeholder="Nhập mong muốn cụ thể về lịch trình, món ăn cần tránh, địa điểm muốn ghé hoặc lưu ý sức khỏe..."
                          className="w-full px-3.5 py-2.5 bg-surface-soft border border-transparent focus:border-brand/30 focus:bg-white rounded-xl text-xs text-ink placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-brand/20 transition resize-none"
                        />
                      </div>
                    </div>
                  )}
                </div>

                {/* Mẹo TripMate AI */}
                <div className="rounded-2xl bg-surface-soft px-4 py-3 flex items-center gap-3">
                  <Lightbulb className="w-4 h-4 text-brand shrink-0" />
                  <p className="text-xs text-ink-muted leading-relaxed">
                    TripMate AI sẽ tự động nhóm các địa điểm gần nhau để tối ưu quãng đường, cân đối ngân sách và gợi ý điểm trong nhà nếu dự báo có mưa.
                  </p>
                </div>

                {/* Centered CTA Footer (Stitch UI_18) */}
                <div className="pt-4 border-t border-slate-100 flex flex-col items-center gap-2.5 text-center">
                  <button
                    type="submit"
                    disabled={isGenerating}
                    className="w-full sm:w-auto min-w-[280px] px-8 py-3.5 bg-brand hover:bg-brand-hover text-white font-bold rounded-full shadow-lg shadow-brand/25 transition flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Sparkles className="w-4 h-4 text-accent" />
                    <span>Tạo lịch trình bằng AI</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                  <p className="text-[11px] text-ink-muted flex items-center gap-1.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                    <span>Trí tuệ nhân tạo đang sẵn sàng xử lý</span>
                  </p>
                  <Link
                    to="/trips/manual-create"
                    className="text-xs font-semibold text-ink-muted hover:text-brand transition"
                  >
                    Hoặc tự tạo lịch trình thủ công →
                  </Link>
                </div>
              </form>
            </div>

            {/* 3 Bottom Value Cards (Stitch UI_18) */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="bg-white rounded-2xl border border-slate-100 p-4 flex items-start gap-3 shadow-2xs">
                <div className="w-9 h-9 rounded-xl bg-surface-soft text-brand flex items-center justify-center shrink-0">
                  <Route className="w-4 h-4" />
                </div>
                <div>
                  <p className="text-xs font-bold text-ink">Tối ưu lộ trình</p>
                  <p className="text-[11px] text-ink-muted mt-0.5">
                    Sắp xếp điểm tham quan theo cụm địa lý, hạn chế đi vòng vèo tốn thời gian.
                  </p>
                </div>
              </div>
              <div className="bg-white rounded-2xl border border-slate-100 p-4 flex items-start gap-3 shadow-2xs">
                <div className="w-9 h-9 rounded-xl bg-accent-soft/50 text-amber-700 flex items-center justify-center shrink-0">
                  <CloudSun className="w-4 h-4" />
                </div>
                <div>
                  <p className="text-xs font-bold text-ink">Dự báo thời tiết</p>
                  <p className="text-[11px] text-ink-muted mt-0.5">
                    Cân nhắc nắng mưa thực tế để ưu tiên không gian ngoài trời hoặc trong nhà hợp lý.
                  </p>
                </div>
              </div>
              <div className="bg-white rounded-2xl border border-slate-100 p-4 flex items-start gap-3 shadow-2xs">
                <div className="w-9 h-9 rounded-xl bg-surface-tint/60 text-brand flex items-center justify-center shrink-0">
                  <CheckCircle2 className="w-4 h-4" />
                </div>
                <div>
                  <p className="text-xs font-bold text-ink">Địa điểm chọn lọc</p>
                  <p className="text-[11px] text-ink-muted mt-0.5">
                    Kết nối trực tiếp với hệ thống địa điểm thật và đánh giá cộng đồng trên TripMate.
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ======================================================== */}
        {/* PHASE 2: ANIMATION CHỜ GEMINI AI XỬ LÝ */}
        {/* ======================================================== */}
        {isGenerating && (
          <div className="bg-white rounded-3xl border border-slate-200 shadow-xl p-12 text-center max-w-xl mx-auto my-12">
            <div className="relative w-24 h-24 mx-auto mb-6">
              <div className="absolute inset-0 rounded-3xl bg-teal-500/20 animate-ping" />
              <div className="relative w-full h-full rounded-3xl bg-gradient-to-br from-teal-500 to-emerald-600 flex items-center justify-center text-white shadow-xl shadow-teal-500/30">
                <Sparkles className="w-12 h-12 animate-pulse text-amber-300" />
              </div>
            </div>

            <h3 className="text-xl font-black text-slate-900 mb-2">
              AI đang tạo chuyến đi của bạn
            </h3>
            <p className="text-sm text-slate-600 mb-6">
              Vui lòng đợi giây lát, quá trình phân tích và tối ưu hóa đang diễn ra.
            </p>

            <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 text-xs font-semibold text-teal-800 flex items-center justify-center gap-2">
              <span className="w-2 h-2 rounded-full bg-teal-500 animate-ping" />
              <span>{aiSteps[generationStep]}</span>
            </div>
          </div>
        )}

        {/* ======================================================== */}
        {/* PHASE 3: MÀN HÌNH KẾT QUẢ AI THEO TỪNG NGÀY (UI_18) */}
        {/* ======================================================== */}
        {itineraryResult && !isGenerating && (() => {
          const daysList = itineraryResult.cac_ngay || [];
          const activeDay = daysList[activeDayIndex] || daysList[0];
          const activeStops = activeDay?.cac_chang || [];
          const plannedBudget = Number(formData.ngan_sach_du_kien || 0);
          const estimatedTotal = Number(itineraryResult.tong_chi_phi_uoc_tinh || 0);
          const budgetPercent =
            plannedBudget > 0 ? Math.round((estimatedTotal / plannedBudget) * 1000) / 10 : 0;
          const isOverBudget =
            Boolean(itineraryResult.vuot_ngan_sach) ||
            (plannedBudget > 0 && estimatedTotal > plannedBudget);
          const overAmount = Math.max(0, estimatedTotal - plannedBudget);

          const selectedProvinceNames = [
            ...formData.tinh_thanh_ids
              .map((id) => provinces.find((p) => p.id.toString() === id)?.ten_tinh_thanh)
              .filter(Boolean),
            ...customProvinces,
          ].join(', ') || 'Việt Nam';

          const geoStops = activeStops
            .map((s, idx) => ({
              ...s,
              orderNum: idx + 1,
              lat: Number(s.vi_do),
              lng: Number(s.kinh_do),
            }))
            .filter((s) => Number.isFinite(s.lat) && Number.isFinite(s.lng) && s.lat !== 0 && s.lng !== 0);

          const mapCenter =
            geoStops.length > 0 ? [geoStops[0].lat, geoStops[0].lng] : [16.0544, 108.2022];

          const getBuoiIcon = (buoi) => {
            if (buoi === 'sang') return <Sun className="w-3.5 h-3.5 text-amber-500" />;
            if (buoi === 'chieu') return <Sunset className="w-3.5 h-3.5 text-orange-500" />;
            return <Moon className="w-3.5 h-3.5 text-indigo-500" />;
          };

          const getBuoiLabel = (buoi) => {
            if (buoi === 'sang') return 'Buổi Sáng';
            if (buoi === 'chieu') return 'Buổi Chiều';
            return 'Buổi Tối';
          };

          return (
            <div className="space-y-6 pb-8">
              {/* Modal Thông báo lưu thành công */}
              {saveSuccessTripId && (
                <div className="p-5 rounded-2xl bg-emerald-50 border border-emerald-300 text-emerald-900 flex flex-col sm:flex-row items-center justify-between gap-4 shadow-sm">
                  <div className="flex items-center gap-3">
                    <CheckCircle2 className="w-6 h-6 text-emerald-600 shrink-0" />
                    <div>
                      <h4 className="font-bold">Đã lưu lịch trình thành công!</h4>
                      <p className="text-xs text-emerald-700">
                        Chuyến đi đã được đồng bộ vào danh sách lịch trình cá nhân của bạn.
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Link
                      to={`/trips/${saveSuccessTripId}`}
                      className="px-4 py-2 bg-emerald-600 text-white rounded-xl text-xs font-bold hover:bg-emerald-700 transition"
                    >
                      Xem chi tiết lịch trình
                    </Link>
                    <Link
                      to="/my-trips"
                      className="px-4 py-2 bg-white border border-emerald-300 text-emerald-800 rounded-xl text-xs font-bold hover:bg-emerald-50 transition"
                    >
                      Về danh sách
                    </Link>
                  </div>
                </div>
              )}

              {/* KHỐI 1: Header Card & Info Pills (Stitch UI_18) */}
              <div className="bg-white rounded-3xl border border-slate-100 shadow-sm p-6 sm:p-8 space-y-5">
                <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-surface-soft text-brand font-bold">
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>Khởi tạo bởi AI TripMate</span>
                      </span>
                      {itineraryResult.tong_quang_duong_km > 0 && (
                        <span className="text-ink-muted font-medium">
                          • Tổng lộ trình ~{itineraryResult.tong_quang_duong_km} km
                        </span>
                      )}
                    </div>
                    <h2 className="text-2xl sm:text-3xl font-black text-ink tracking-tight">
                      {itineraryResult.ten_lich_trinh || 'Lịch trình du lịch cá nhân hóa'}
                    </h2>
                    {itineraryResult.tom_tat_chuyen_di && (
                      <p className="text-xs sm:text-sm text-ink-muted max-w-3xl leading-relaxed">
                        {itineraryResult.tom_tat_chuyen_di}
                      </p>
                    )}
                  </div>

                  {/* Top Action Pills */}
                  <div className="flex flex-wrap items-center gap-2 shrink-0 print:hidden">
                    <button
                      type="button"
                      onClick={() => window.print()}
                      className="px-3.5 py-2 rounded-full border border-slate-200 bg-white hover:bg-surface-soft text-ink text-xs font-bold transition inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Printer className="w-3.5 h-3.5 text-brand" />
                      <span>Xuất PDF</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleSaveDraft}
                      disabled={isSaving || saveSuccessTripId !== null}
                      className="px-4 py-2 rounded-full bg-brand hover:bg-brand-hover text-white text-xs font-bold shadow-sm disabled:opacity-50 transition inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <BookmarkCheck className="w-3.5 h-3.5" />
                      <span>{isSaving ? 'Đang lưu...' : saveSuccessTripId ? 'Đã lưu' : 'Lưu lịch trình'}</span>
                    </button>
                  </div>
                </div>

                {/* Info Pills Bar */}
                <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100">
                  <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-surface-soft text-ink text-xs font-semibold">
                    <MapPin className="w-3.5 h-3.5 text-brand" />
                    {selectedProvinceNames}
                  </span>
                  <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-surface-soft text-ink text-xs font-semibold">
                    <Calendar className="w-3.5 h-3.5 text-brand" />
                    {formData.ngay_bat_dau && formData.ngay_ket_thuc
                      ? `${new Date(formData.ngay_bat_dau).toLocaleDateString('vi-VN')} - ${new Date(formData.ngay_ket_thuc).toLocaleDateString('vi-VN')} (${daysList.length || totalDays} Ngày)`
                      : `${daysList.length || totalDays} Ngày`}
                  </span>
                  <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-surface-soft text-ink text-xs font-semibold">
                    <Users className="w-3.5 h-3.5 text-brand" />
                    {formData.so_luong_nguoi} người
                  </span>
                  {formData.so_thich_tags.length > 0 && (
                    <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-surface-soft text-ink text-xs font-semibold">
                      <Tag className="w-3.5 h-3.5 text-brand" />
                      {formData.so_thich_tags.slice(0, 2).join(', ')}
                    </span>
                  )}
                  <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-amber-50 border border-amber-200/70 text-ink text-xs font-bold">
                    <Wallet className="w-3.5 h-3.5 text-amber-600" />
                    Ngân sách dự kiến: {plannedBudget.toLocaleString('vi-VN')} VNĐ
                  </span>
                </div>
              </div>

              {/* KHỐI 4: Theo dõi chi phí ước tính & Phân bổ ngân sách (Stitch UI_18) */}
              <div className="bg-white rounded-3xl border border-slate-100 shadow-sm p-5 sm:p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-sm font-extrabold text-ink flex items-center gap-2">
                    <Wallet className="w-4 h-4 text-brand" />
                    <span>Theo dõi chi phí ước tính</span>
                  </span>
                  <div className="flex items-center gap-2 text-xs sm:text-sm font-bold">
                    <span className={isOverBudget ? 'text-red-600' : 'text-brand'}>
                      {estimatedTotal.toLocaleString('vi-VN')} VNĐ
                    </span>
                    <span className="text-ink-muted font-medium">
                      / {plannedBudget.toLocaleString('vi-VN')} VNĐ
                    </span>
                    {plannedBudget > 0 && (
                      <span
                        className={`px-2 py-0.5 rounded-full text-[11px] font-extrabold ${
                          isOverBudget ? 'bg-red-100 text-red-700' : 'bg-emerald-100 text-emerald-700'
                        }`}
                      >
                        {budgetPercent}%
                      </span>
                    )}
                  </div>
                </div>

                {/* Progress Bar */}
                <div className="w-full h-2.5 rounded-full bg-surface-soft overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${
                      isOverBudget ? 'bg-red-600' : 'bg-brand'
                    }`}
                    style={{ width: `${Math.min(100, Math.max(4, budgetPercent || 0))}%` }}
                  />
                </div>

                {/* Cảnh báo vượt ngân sách nếu có */}
                {isOverBudget && (
                  <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-start gap-2.5">
                      <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                      <div>
                        <p className="font-bold">
                          {overAmount > 0
                            ? `Ngân sách dự kiến đang vượt mức ${overAmount.toLocaleString('vi-VN')} VNĐ so với dự toán ban đầu.`
                            : itineraryResult.canh_bao}
                        </p>
                        <p className="text-amber-800 mt-0.5">
                          Bạn có thể điều chỉnh lại các điểm dừng hoặc bấm "Tối ưu ngân sách" để AI gợi ý phương án tiết kiệm hơn.
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={handleOptimizeBudget}
                      disabled={isOptimizingBudget}
                      className="px-4 py-2 rounded-full bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold shadow-xs disabled:opacity-50 transition shrink-0 cursor-pointer inline-flex items-center gap-1.5"
                    >
                      <RotateCcw className={`w-3.5 h-3.5 ${isOptimizingBudget ? 'animate-spin' : ''}`} />
                      <span>{isOptimizingBudget ? 'Đang tối ưu...' : 'Tối ưu ngân sách'}</span>
                    </button>
                  </div>
                )}

                {itineraryResult.phan_bo_chi_phi && (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
                    {[
                      { label: 'Tham quan & Vé', value: itineraryResult.phan_bo_chi_phi.tham_quan },
                      { label: 'Ăn uống', value: itineraryResult.phan_bo_chi_phi.an_uong },
                      { label: 'Di chuyển', value: itineraryResult.phan_bo_chi_phi.di_chuyen },
                      { label: 'Lưu trú', value: itineraryResult.phan_bo_chi_phi.luu_tru },
                    ].map((item) => (
                      <div key={item.label} className="px-3.5 py-2.5 rounded-2xl bg-surface-soft">
                        <p className="text-[11px] font-medium text-ink-muted">{item.label}</p>
                        <p className="text-xs sm:text-sm font-bold text-ink mt-0.5">
                          ~{Number(item.value || 0).toLocaleString('vi-VN')} đ
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* KHỐI 2: Day Tabs (1 dòng hiển thị đầy đủ, kéo ngang mượt + nút cuộn 2 bên) */}
              <div className="relative flex items-center gap-2">
                {daysList.length > 2 && (
                  <button
                    type="button"
                    onClick={() => dayTabsRef.current?.scrollBy({ left: -280, behavior: 'smooth' })}
                    aria-label="Cuộn sang trái"
                    className="w-8 h-8 rounded-full bg-white border border-slate-200 hover:border-brand/40 text-ink flex items-center justify-center shrink-0 shadow-2xs transition cursor-pointer"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                )}

                <div
                  ref={dayTabsRef}
                  className="flex-1 flex items-center gap-2.5 overflow-x-auto pb-1.5 scroll-smooth"
                >
                  {daysList.map((day, idx) => (
                    <button
                      key={day.thu_tu_ngay}
                      type="button"
                      onClick={() => setActiveDayIndex(idx)}
                      className={`px-4 py-2.5 rounded-full text-xs sm:text-sm font-bold shrink-0 whitespace-nowrap transition inline-flex items-center gap-2 cursor-pointer ${
                        activeDayIndex === idx
                          ? 'bg-brand text-white shadow-md shadow-brand/25'
                          : 'bg-white text-ink border border-slate-200 hover:border-brand/40'
                      }`}
                    >
                      <Calendar className="w-3.5 h-3.5 shrink-0" />
                      <span>
                        Ngày {day.thu_tu_ngay}
                        {day.tieu_de_ngay ? ` - ${day.tieu_de_ngay}` : ''}
                      </span>
                    </button>
                  ))}
                </div>

                {daysList.length > 2 && (
                  <button
                    type="button"
                    onClick={() => dayTabsRef.current?.scrollBy({ left: 280, behavior: 'smooth' })}
                    aria-label="Cuộn sang phải"
                    className="w-8 h-8 rounded-full bg-white border border-slate-200 hover:border-brand/40 text-ink flex items-center justify-center shrink-0 shadow-2xs transition cursor-pointer"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                )}
              </div>

              {/* KHỐI 3: 2-Column Main Workspace (Timeline Left 8 cols | Map + Weather + Tips Right 4 cols) */}
              {activeDay && (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                  {/* CỘT TRÁI (8 cols): Timeline Lịch trình chi tiết Ngày N */}
                  <div className="lg:col-span-8 bg-white rounded-3xl border border-slate-100 shadow-sm p-5 sm:p-7">
                    <div className="flex flex-wrap items-center justify-between gap-3 pb-5 border-b border-slate-100">
                      <div>
                        <h3 className="text-lg sm:text-xl font-extrabold text-ink">
                          Lịch trình chi tiết Ngày {activeDay.thu_tu_ngay}
                        </h3>
                        <p className="text-xs text-ink-muted mt-0.5">
                          {activeDay.tieu_de_ngay || 'Khám phá các điểm đến nổi bật'}
                          {activeDay.tong_quang_duong_km > 0
                            ? ` • Tổng quãng đường dự kiến: ~${activeDay.tong_quang_duong_km} km`
                            : ''}
                          {activeDay.tong_chi_phi_ngay > 0
                            ? ` • Chi phí ngày: ~${Number(activeDay.tong_chi_phi_ngay).toLocaleString('vi-VN')} đ`
                            : ''}
                        </p>
                      </div>
                      <span className="px-3 py-1 rounded-full bg-surface-soft text-brand text-xs font-bold">
                        {activeStops.length} hoạt động
                      </span>
                    </div>

                    {/* Timeline Vertical List */}
                    <div className="mt-6 space-y-5">
                      {activeStops.map((chang, cIdx) => (
                        <div key={cIdx} className="relative flex gap-3.5 sm:gap-4 items-stretch">
                          {/* Step Number + Vertical Dashed Line */}
                          <div className="flex flex-col items-center shrink-0">
                            <span className="w-7 h-7 rounded-full bg-brand text-white text-xs font-extrabold flex items-center justify-center shadow-xs z-10">
                              {cIdx + 1}
                            </span>
                            {cIdx < activeStops.length - 1 && (
                              <span className="w-0.5 flex-1 border-l-2 border-dashed border-brand/30 my-1.5" />
                            )}
                          </div>

                          {/* Stop Card */}
                          <div className="flex-1 min-w-0 p-4 sm:p-5 rounded-2xl border border-slate-100 bg-surface-soft/45 hover:bg-white hover:border-brand/30 hover:shadow-md transition">
                            <div className="flex flex-col sm:flex-row gap-4 items-start">
                              <div className="w-full sm:w-40 h-28 rounded-xl overflow-hidden bg-slate-200 shrink-0">
                                <img
                                  src={
                                    chang.anh_dai_dien ||
                                    '/stitch-assets/40a7e.png'
                                  }
                                  alt={chang.ten_dia_diem}
                                  onError={(e) => {
                                    e.currentTarget.onerror = null;
                                    e.currentTarget.src = '/stitch-assets/40a7e.png';
                                  }}
                                  className="w-full h-full object-cover"
                                />
                              </div>

                              <div className="flex-1 min-w-0 w-full">
                                <div className="flex flex-wrap items-center gap-1.5 mb-1.5">
                                  <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 text-brand text-[11px] font-bold inline-flex items-center gap-1">
                                    {getBuoiIcon(chang.buoi)}
                                    <span>{getBuoiLabel(chang.buoi)}</span>
                                  </span>
                                  <span className="text-[11px] text-ink-muted font-semibold inline-flex items-center gap-1">
                                    <Clock className="w-3 h-3 text-slate-400" />
                                    <span>{chang.thoi_gian || 'Thời gian linh hoạt'}</span>
                                  </span>
                                  {chang.thoi_gian_di_chuyen_phut > 0 && (
                                    <span className="text-[11px] font-medium text-sky-700 bg-sky-50 px-2 py-0.5 rounded-full">
                                      ~{chang.thoi_gian_di_chuyen_phut >= 60
                                        ? `${Math.floor(chang.thoi_gian_di_chuyen_phut / 60)}g ${chang.thoi_gian_di_chuyen_phut % 60}p`
                                        : `${chang.thoi_gian_di_chuyen_phut} phút`}
                                      {chang.khoang_cach_km ? ` (${chang.khoang_cach_km} km)` : ''}
                                    </span>
                                  )}
                                  {chang.phuong_tien_di_chuyen && (
                                    <span className="text-[11px] font-medium text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded-full inline-flex items-center gap-1">
                                      <Car className="w-3 h-3" />
                                      <span>{chang.phuong_tien_di_chuyen}</span>
                                    </span>
                                  )}
                                </div>

                                <div className="flex items-start justify-between gap-2">
                                  <h4 className="text-sm sm:text-base font-extrabold text-ink mb-1">
                                    {chang.ten_dia_diem}
                                  </h4>
                                  <div className="flex items-center gap-1 shrink-0 print:hidden">
                                    <button
                                      type="button"
                                      onClick={() =>
                                        handleMoveStop(activeDay.thu_tu_ngay, cIdx, -1)
                                      }
                                      disabled={cIdx === 0 || saveSuccessTripId !== null}
                                      title="Đưa lên trước"
                                      className="p-1 rounded-lg text-slate-400 hover:text-brand hover:bg-surface-soft disabled:opacity-30 transition cursor-pointer"
                                    >
                                      <ArrowUp className="w-3.5 h-3.5" />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        handleMoveStop(activeDay.thu_tu_ngay, cIdx, 1)
                                      }
                                      disabled={
                                        cIdx === activeStops.length - 1 ||
                                        saveSuccessTripId !== null
                                      }
                                      title="Đưa xuống sau"
                                      className="p-1 rounded-lg text-slate-400 hover:text-brand hover:bg-surface-soft disabled:opacity-30 transition cursor-pointer"
                                    >
                                      <ArrowDown className="w-3.5 h-3.5" />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        handleDeleteStop(activeDay.thu_tu_ngay, cIdx)
                                      }
                                      disabled={
                                        activeStops.length <= 1 ||
                                        saveSuccessTripId !== null
                                      }
                                      title="Xóa chặng này"
                                      className="p-1 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 disabled:opacity-30 transition cursor-pointer"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                </div>

                                {chang.dia_chi && (
                                  <p className="text-[11px] text-ink-muted flex items-center gap-1 mb-2">
                                    <MapPin className="w-3 h-3 text-slate-400 shrink-0" />
                                    <span className="truncate">{chang.dia_chi}</span>
                                  </p>
                                )}

                                {editingAiStopKey === `${activeDay.thu_tu_ngay}-${cIdx}` ? (
                                  <div className="space-y-2 bg-white p-3 rounded-xl border border-brand/30">
                                    <textarea
                                      rows="3"
                                      value={editingAiActivity}
                                      onChange={(e) => setEditingAiActivity(e.target.value)}
                                      placeholder="Nhập các hoạt động tại điểm này"
                                      className="w-full px-3 py-2 text-xs bg-surface-soft border border-slate-200 rounded-lg text-ink focus:bg-white focus:outline-none focus:border-brand resize-y"
                                    />
                                    <div className="flex justify-end gap-2">
                                      <button
                                        type="button"
                                        onClick={() => setEditingAiStopKey(null)}
                                        className="px-3 py-1 rounded-lg border border-slate-200 text-xs font-semibold text-ink-muted hover:bg-slate-50 cursor-pointer"
                                      >
                                        Hủy
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => {
                                          const next = activeStops.map((item, idx) =>
                                            idx === cIdx ? { ...item, hoat_dong: editingAiActivity } : item
                                          );
                                          syncUpdatedDayStops(activeDay.thu_tu_ngay, next);
                                          setEditingAiStopKey(null);
                                        }}
                                        className="px-3 py-1 rounded-lg bg-brand hover:bg-brand-hover text-white text-xs font-bold cursor-pointer"
                                      >
                                        Lưu hoạt động
                                      </button>
                                    </div>
                                  </div>
                                ) : (
                                  <div className="bg-white p-3 rounded-xl border border-slate-100 flex items-start justify-between gap-2">
                                    <p className="text-xs text-ink-muted leading-relaxed whitespace-pre-line flex-1">
                                      {(chang.hoat_dong || 'Tham quan, chụp ảnh và tận hưởng trải nghiệm địa phương.').replace(/\\n/g, '\n')}
                                    </p>
                                    {saveSuccessTripId === null && (
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setEditingAiStopKey(`${activeDay.thu_tu_ngay}-${cIdx}`);
                                          setEditingAiActivity((chang.hoat_dong || '').replace(/\\n/g, '\n'));
                                        }}
                                        className="text-[11px] font-bold text-brand hover:underline shrink-0 cursor-pointer print:hidden"
                                      >
                                        Sửa
                                      </button>
                                    )}
                                  </div>
                                )}

                                <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
                                  <span className="text-xs font-bold text-brand">
                                    {chang.chi_phi_uoc_tinh > 0
                                      ? `Chi phí ước tính: ~${Number(chang.chi_phi_uoc_tinh).toLocaleString('vi-VN')} VNĐ`
                                      : 'Miễn phí tham quan'}
                                  </span>
                                  {chang.vi_do && chang.kinh_do && (
                                    <a
                                      href={`https://www.google.com/maps/search/?api=1&query=${chang.vi_do},${chang.kinh_do}`}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="text-xs font-bold text-brand hover:underline inline-flex items-center gap-1 print:hidden"
                                    >
                                      <span>Xem vị trí</span>
                                      <ExternalLink className="w-3 h-3" />
                                    </a>
                                  )}
                                </div>

                                {chang.luu_y && (
                                  <p className="mt-2 text-[11px] text-amber-800 bg-amber-50/80 border border-amber-100 px-3 py-1.5 rounded-xl flex items-start gap-1.5">
                                    <Lightbulb className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5" />
                                    <span>{chang.luu_y}</span>
                                  </p>
                                )}
                              </div>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* CỘT PHẢI (4 cols, sticky): Bản đồ lộ trình + Thời tiết + Mẹo (Stitch UI_18) */}
                  <div className="lg:col-span-4 space-y-4 lg:sticky lg:top-20 print:hidden">
                    {/* Bản đồ lộ trình Ngày N */}
                    <div className="bg-white rounded-3xl border border-slate-100 shadow-sm p-4 space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-extrabold text-ink flex items-center gap-1.5">
                          <Route className="w-4 h-4 text-brand" />
                          <span>Bản đồ lộ trình Ngày {activeDay.thu_tu_ngay}</span>
                        </span>
                        <button
                          type="button"
                          onClick={() => setShowExpandedMap(true)}
                          className="text-[11px] font-bold text-brand hover:underline inline-flex items-center gap-1 cursor-pointer"
                        >
                          <span>Mở rộng</span>
                          <Maximize2 className="w-3 h-3" />
                        </button>
                      </div>

                      <div className="h-56 rounded-2xl overflow-hidden border border-slate-100 bg-surface-soft relative z-0">
                        {geoStops.length > 0 ? (
                          <MapContainer
                            key={`ai-map-${activeDay.thu_tu_ngay}-${geoStops.length}`}
                            center={mapCenter}
                            zoom={12}
                            scrollWheelZoom={false}
                            className="w-full h-full"
                          >
                            <TileLayer
                              attribution="&copy; OpenStreetMap"
                              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                            />
                            <FitBoundsOnStops stops={geoStops} />
                            {Array.isArray(activeDay.route_coords) && activeDay.route_coords.length >= 2 ? (
                              <Polyline
                                positions={activeDay.route_coords}
                                pathOptions={{ color: '#0F766E', weight: 4, opacity: 0.9 }}
                              />
                            ) : (
                              geoStops.length >= 2 && (
                                <Polyline
                                  positions={geoStops.map((s) => [s.lat, s.lng])}
                                  pathOptions={{ color: '#0F766E', weight: 3, opacity: 0.75, dashArray: '6 6' }}
                                />
                              )
                            )}
                            {geoStops.map((s) => (
                              <Marker
                                key={s.orderNum}
                                position={[s.lat, s.lng]}
                                icon={createNumberedPin(s.orderNum)}
                              >
                                <Popup>
                                  <div className="text-xs">
                                    <p className="font-bold">{s.orderNum}. {s.ten_dia_diem}</p>
                                    {s.thoi_gian && <p className="text-slate-500">{s.thoi_gian}</p>}
                                  </div>
                                </Popup>
                              </Marker>
                            ))}
                          </MapContainer>
                        ) : (
                          <div className="w-full h-full flex flex-col items-center justify-center text-center p-4 text-xs text-ink-muted">
                            <MapPin className="w-7 h-7 text-slate-300 mb-1.5" />
                            <span>Chưa có tọa độ bản đồ cho ngày này</span>
                          </div>
                        )}
                      </div>

                      {activeStops.length > 0 && (
                        <div className="flex items-center justify-between gap-2 text-[11px] text-ink-muted pt-1">
                          <span className="truncate">
                            Xuất phát: <strong className="text-ink">{activeStops[0]?.ten_dia_diem}</strong>
                          </span>
                          <span className="truncate">
                            Kết thúc: <strong className="text-ink">{activeStops[activeStops.length - 1]?.ten_dia_diem}</strong>
                          </span>
                        </div>
                      )}
                    </div>

                    {/* Thời tiết Ngày N */}
                    {activeDay.thoi_tiet && (
                      <div className="bg-white rounded-3xl border border-slate-100 shadow-sm p-4 flex items-center justify-between gap-3">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-2xl bg-amber-50 text-amber-500 flex items-center justify-center shrink-0">
                            <CloudSun className="w-5 h-5" />
                          </div>
                          <div>
                            <p className="text-xs font-extrabold text-ink">
                              Thời tiết Ngày {activeDay.thu_tu_ngay}
                            </p>
                            <p className="text-[11px] text-ink-muted capitalize">
                              {activeDay.thoi_tiet.mo_ta}
                            </p>
                          </div>
                        </div>
                        <div className="text-right shrink-0">
                          <p className="text-xl font-black text-ink">
                            {activeDay.thoi_tiet.nhiet_do}°C
                          </p>
                          <p className="text-[11px] text-ink-muted">
                            Độ ẩm {activeDay.thoi_tiet.do_am}%
                          </p>
                        </div>
                      </div>
                    )}

                    {/* Mẹo từ TripMate */}
                    {Array.isArray(itineraryResult.goi_y_chuan_bi) && itineraryResult.goi_y_chuan_bi.length > 0 && (
                      <div className="bg-surface-soft rounded-3xl border border-brand/15 p-4 space-y-2">
                        <p className="text-xs font-extrabold text-ink flex items-center gap-1.5">
                          <Lightbulb className="w-4 h-4 text-brand" />
                          <span>Mẹo từ TripMate</span>
                        </p>
                        <ul className="space-y-1.5 text-xs text-ink-muted leading-relaxed">
                          {itineraryResult.goi_y_chuan_bi.map((tip, idx) => (
                            <li key={idx} className="flex items-start gap-1.5">
                              <span className="text-brand font-bold">•</span>
                              <span>{tip}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* KHỐI 5, 6, 7: Bottom Action Bar (Stitch UI_18) */}
              <div className="bg-white rounded-3xl border border-slate-100 shadow-lg p-4 sm:px-6 flex flex-wrap items-center justify-between gap-3 print:hidden">
                <div className="flex flex-wrap items-center gap-2.5">
                  {activeDay && (
                    <button
                      type="button"
                      onClick={() => handleRegenerateDay(activeDay.thu_tu_ngay)}
                      disabled={isRegeneratingDay}
                      className="px-4 py-2.5 rounded-full bg-surface-soft hover:bg-slate-200/70 text-ink text-xs font-bold disabled:opacity-50 transition inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <RotateCcw className={`w-3.5 h-3.5 text-brand ${isRegeneratingDay ? 'animate-spin' : ''}`} />
                      <span>{isRegeneratingDay ? 'Đang tạo lại...' : 'Tạo lại ngày này'}</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setItineraryResult(null);
                      setDraftId(null);
                      setSaveSuccessTripId(null);
                    }}
                    className="px-4 py-2.5 rounded-full bg-surface-soft hover:bg-slate-200/70 text-ink text-xs font-bold transition inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Zap className="w-3.5 h-3.5 text-amber-500" />
                    <span>Tạo lại toàn bộ</span>
                  </button>
                </div>

                <button
                  type="button"
                  onClick={handleSaveDraft}
                  disabled={isSaving || saveSuccessTripId !== null}
                  className="px-6 py-2.5 rounded-full bg-brand hover:bg-brand-hover text-white text-xs sm:text-sm font-bold shadow-md shadow-brand/25 disabled:opacity-50 transition inline-flex items-center gap-2 cursor-pointer"
                >
                  <BookmarkCheck className="w-4 h-4" />
                  <span>{isSaving ? 'Đang lưu...' : saveSuccessTripId ? 'Đã lưu vào tài khoản' : 'Lưu lịch trình'}</span>
                </button>
              </div>

              {/* MODAL BẢN ĐỒ LỘ TRÌNH PHÓNG TO (Đúng dữ liệu Ngày N) */}
              {showExpandedMap && activeDay && (
                <div className="fixed inset-0 z-50 bg-slate-900/65 backdrop-blur-sm flex items-center justify-center p-4">
                  <div className="bg-white rounded-3xl max-w-6xl w-full max-h-[92vh] flex flex-col shadow-2xl border border-slate-100 overflow-hidden animate-in fade-in zoom-in-95 duration-150">
                    <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between gap-3">
                      <div>
                        <h3 className="text-base sm:text-lg font-extrabold text-ink flex items-center gap-2">
                          <Route className="w-4 h-4 text-brand" />
                          <span>Bản đồ lộ trình Ngày {activeDay.thu_tu_ngay}</span>
                        </h3>
                        <p className="text-xs text-ink-muted mt-0.5">
                          {activeDay.tieu_de_ngay || selectedProvinceNames}
                          {activeDay.tong_quang_duong_km > 0 ? ` • ~${activeDay.tong_quang_duong_km} km` : ''}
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
                      {/* Danh sách các điểm dừng của ngày */}
                      <div className="lg:col-span-4 border-b lg:border-b-0 lg:border-r border-slate-100 p-4 overflow-y-auto max-h-56 lg:max-h-[72vh] space-y-2.5 bg-surface-soft/40">
                        {activeStops.map((s, idx) => (
                          <div key={idx} className="p-3 rounded-2xl bg-white border border-slate-100 flex items-start gap-2.5">
                            <span className="w-6 h-6 rounded-full bg-brand text-white text-xs font-extrabold flex items-center justify-center shrink-0 mt-0.5">
                              {idx + 1}
                            </span>
                            <div className="min-w-0 flex-1">
                              <p className="text-xs font-bold text-ink">{s.ten_dia_diem}</p>
                              <p className="text-[11px] text-brand font-semibold mt-0.5">{s.thoi_gian}</p>
                              {s.dia_chi && (
                                <p className="text-[11px] text-ink-muted truncate mt-0.5">{s.dia_chi}</p>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>

                      {/* Bản đồ Leaflet cỡ lớn */}
                      <div className="lg:col-span-8 h-[420px] sm:h-[540px] lg:h-[72vh] relative z-0 bg-surface-soft">
                        {geoStops.length > 0 ? (
                          <MapContainer
                            key={`expanded-map-${activeDay.thu_tu_ngay}-${geoStops.length}`}
                            center={mapCenter}
                            zoom={12}
                            scrollWheelZoom={true}
                            className="w-full h-full"
                          >
                            <TileLayer
                              attribution="&copy; OpenStreetMap"
                              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                            />
                            <FitBoundsOnStops stops={geoStops} />
                            {Array.isArray(activeDay.route_coords) && activeDay.route_coords.length >= 2 ? (
                              <Polyline
                                positions={activeDay.route_coords}
                                pathOptions={{ color: '#0F766E', weight: 4, opacity: 0.9 }}
                              />
                            ) : (
                              geoStops.length >= 2 && (
                                <Polyline
                                  positions={geoStops.map((s) => [s.lat, s.lng])}
                                  pathOptions={{ color: '#0F766E', weight: 3, opacity: 0.75, dashArray: '6 6' }}
                                />
                              )
                            )}
                            {geoStops.map((s) => (
                              <Marker
                                key={s.orderNum}
                                position={[s.lat, s.lng]}
                                icon={createNumberedPin(s.orderNum)}
                              >
                                <Popup>
                                  <div className="text-xs space-y-0.5 max-w-[220px]">
                                    <p className="font-bold text-ink">{s.orderNum}. {s.ten_dia_diem}</p>
                                    {s.thoi_gian && <p className="text-brand font-semibold">{s.thoi_gian}</p>}
                                    {s.dia_chi && <p className="text-slate-500">{s.dia_chi}</p>}
                                  </div>
                                </Popup>
                              </Marker>
                            ))}
                          </MapContainer>
                        ) : (
                          <div className="w-full h-full flex flex-col items-center justify-center text-center p-6 text-xs text-ink-muted">
                            <MapPin className="w-8 h-8 text-slate-300 mb-2" />
                            <span>Chưa có tọa độ bản đồ cho ngày này</span>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          );
        })()}
      </div>
    </div>
  );
}
