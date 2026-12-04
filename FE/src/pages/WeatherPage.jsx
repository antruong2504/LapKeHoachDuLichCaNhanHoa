import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { MapContainer, TileLayer, useMap } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import {
  CloudSun,
  Sun,
  CloudRain,
  Cloud,
  CloudLightning,
  Wind,
  Droplets,
  Compass,
  Sparkles,
  RefreshCw,
  AlertTriangle,
  MapPin,
  Calendar,
  ArrowRight,
  Search,
  Eye,
  Umbrella,
  ChevronRight,
  ShieldCheck,
} from 'lucide-react';
import weatherService from '../services/weatherService';
import destinationService from '../services/destinationService';
import { useAuth } from '../context/AuthContext';
import SearchSuggestions from '../components/SearchSuggestions';
import { normalizeVietnamese, VIETNAM_WEATHER_LOCATIONS } from '../utils/vietnamese';

const RadarCenterUpdater = ({ center }) => {
  const map = useMap();
  useEffect(() => {
    if (center) {
      map.setView(center, 7, { animate: true });
    }
  }, [center, map]);
  return null;
};

const formatDayLabel = (dateStr, idx) => {
  if (!dateStr) return { title: `Ngày ${idx + 1}`, shortDate: '' };
  const date = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(date.getTime())) return { title: `Ngày ${idx + 1}`, shortDate: dateStr };

  const dd = String(date.getDate()).padStart(2, '0');
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const weekdays = ['Chủ Nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'];
  const shortWeekdays = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];
  const dow = date.getDay();

  if (idx === 0) return { title: 'Hôm nay', shortDate: `${dd}/${mm}` };
  if (idx === 1) return { title: `Ngày mai (${shortWeekdays[dow]})`, shortDate: `${dd}/${mm}` };
  return { title: weekdays[dow], shortDate: `${dd}/${mm}` };
};

const getUvLabel = (uv) => {
  if (uv == null) return '';
  if (uv <= 2) return '(Thấp)';
  if (uv <= 5) return '(TB)';
  if (uv <= 7) return '(Cao)';
  return '(Rất cao)';
};

export default function WeatherPage() {
  const { user } = useAuth();
  const [searchParams] = useSearchParams();
  const initialCity = searchParams.get('city')?.trim() || 'Hà Nội';
  const [selectedCity, setSelectedCity] = useState(initialCity);
  const [cityInput, setCityInput] = useState('');
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [weatherData, setWeatherData] = useState(null);
  const [recommendedPlaces, setRecommendedPlaces] = useState([]);
  const [isFallbackPlace, setIsFallbackPlace] = useState(false);
  const [radarTileUrl, setRadarTileUrl] = useState(null);
  const [selectedDayIndex, setSelectedDayIndex] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [checkingAlerts, setCheckingAlerts] = useState(false);
  const [tripAlertResult, setTripAlertResult] = useState(null);
  const [alertError, setAlertError] = useState('');

  const handleCheckTripAlerts = async () => {
    setCheckingAlerts(true);
    setAlertError('');
    try {
      const res = await weatherService.checkTripAlerts();
      if (res?.success) {
        setTripAlertResult({
          message: res.message,
          ...(res.data || {}),
        });
      } else {
        setAlertError(res?.message || 'Không thể kiểm tra cảnh báo thời tiết lúc này.');
      }
    } catch (err) {
      setAlertError(err?.message || 'Không thể kiểm tra cảnh báo thời tiết lúc này.');
    } finally {
      setCheckingAlerts(false);
    }
  };

  useEffect(() => {
    const paramCity = searchParams.get('city')?.trim();
    if (paramCity && paramCity !== selectedCity) {
      setSelectedCity(paramCity);
    }
  }, [searchParams]);

  const quickCities = ['Hà Nội', 'Đà Nẵng', 'Phú Quốc', 'Đà Lạt', 'Sa Pa', 'Huế', 'Hội An'];

  const handleCitySearch = (e) => {
    e.preventDefault();
    const trimmed = cityInput.trim();
    if (trimmed) {
      setSelectedCity(trimmed);
      setShowSuggestions(false);
    }
  };

  const citySuggestions = cityInput.trim()
    ? VIETNAM_WEATHER_LOCATIONS.filter((name) =>
        normalizeVietnamese(name).includes(normalizeVietnamese(cityInput))
      ).slice(0, 6)
    : [];

  const fetchWeather = useCallback(async (city) => {
    setLoading(true);
    setError(null);
    try {
      const res = await weatherService.getWeather({ city });
      if (res.success && res.data) {
        setWeatherData(res.data);
        setSelectedDayIndex(0);
      } else {
        setError('Không thể lấy thông tin dự báo thời tiết.');
      }
    } catch (err) {
      setError(err.message || 'Mất kết nối máy chủ dữ liệu khí tượng.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchWeather(selectedCity);
  }, [selectedCity, fetchWeather]);

  // Nạp lớp phủ radar mây/mưa vệ tinh thời gian thực từ RainViewer
  useEffect(() => {
    let active = true;
    fetch('https://api.rainviewer.com/public/weather-maps.json')
      .then((r) => r.json())
      .then((json) => {
        if (!active) return;
        const past = json?.radar?.past;
        const host = json?.host || 'https://tilecache.rainviewer.com';
        if (Array.isArray(past) && past.length > 0) {
          const latest = past[past.length - 1];
          setRadarTileUrl(`${host}${latest.path}/256/{z}/{x}/{y}/2/1_1.png`);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  // Nạp địa điểm thật tại tỉnh/thành phố đang xem cho thẻ Khuyến nghị di chuyển
  useEffect(() => {
    const cityName = weatherData?.tinh_thanh || selectedCity;
    if (!cityName) return;
    const parenMatch = cityName.match(/\((.*?)\)/);
    const searchKeyword = (parenMatch ? parenMatch[1] : cityName).trim();
    const normKeyword = normalizeVietnamese(searchKeyword);

    let active = true;
    const loadRecommended = async () => {
      try {
        const provRes = await destinationService.getProvinces();
        const provinces = Array.isArray(provRes?.data) ? provRes.data : [];
        const matchedProv = provinces.find((p) => {
          const normProv = normalizeVietnamese(p.ten_tinh_thanh);
          return normProv.includes(normKeyword) || normKeyword.includes(normProv);
        });

        if (matchedProv) {
          const res = await destinationService.getDestinations({
            tinh_thanh_id: matchedProv.id,
            limit: 4,
          });
          if (!active) return;
          if (res?.success && Array.isArray(res.data) && res.data.length > 0) {
            setRecommendedPlaces(res.data);
            setIsFallbackPlace(false);
            return;
          }
        }

        // Fallback lấy địa điểm nổi bật nếu tỉnh/thành phố chưa có địa điểm trong DB
        const fb = await destinationService.getDestinations({ noi_bat: true, limit: 3 });
        if (active && fb?.success && Array.isArray(fb.data)) {
          setRecommendedPlaces(fb.data);
          setIsFallbackPlace(true);
        }
      } catch {
        // Bỏ qua lỗi phụ khi tải gợi ý địa điểm
      }
    };

    loadRecommended();
    return () => {
      active = false;
    };
  }, [weatherData?.tinh_thanh, selectedCity]);

  const getTravelAdvice = (current = {}) => {
    const temp = Number(current.nhiet_do ?? 28);
    const wind = Number(current.gio_kmh ?? 10);
    const humidity = Number(current.do_am ?? 70);
    const text = (current.mo_ta || '').toLowerCase();

    if (text.includes('dông') || text.includes('bão')) {
      return {
        badge: 'Cảnh báo dông',
        headline: 'Hạn chế di chuyển ngoài trời khi có dông',
        suitableScore: 'Lưu ý an toàn',
        suitableClass: 'bg-red-50 text-red-700 border-red-200',
        advice: 'Có khả năng xuất hiện mưa dông và gió giật mạnh. Ưu tiên tham quan bảo tàng, trung tâm thương mại hoặc không gian trong nhà.',
        tags: ['Không gian trong nhà', 'Áo mưa chống thấm', 'Theo dõi cảnh báo'],
      };
    }

    if (text.includes('mưa')) {
      return {
        badge: 'Có mưa nhẹ',
        headline: 'Chuẩn bị ô / áo mưa khi tham quan',
        suitableScore: 'Phù hợp trong nhà',
        suitableClass: 'bg-sky-50 text-sky-700 border-sky-200',
        advice: 'Trời có mưa rải rác, bạn nên mang theo ô gấp gọn hoặc áo khoác mỏng chống thấm và ưu tiên điểm check-in có mái che, quán cà phê, ẩm thực địa phương.',
        tags: ['Áo khoác mỏng', 'Ô gấp gọn', 'Ẩm thực & Bảo tàng'],
      };
    }

    if (temp >= 33) {
      return {
        badge: 'Nắng nóng',
        headline: 'Ưu tiên tham quan sáng sớm hoặc chiều mát',
        suitableScore: 'Nắng cao điểm',
        suitableClass: 'bg-amber-50 text-amber-800 border-amber-200',
        advice: 'Nắng gắt vào giữa trưa, ưu tiên quần áo cotton thoáng mát, thoa kem chống nắng, đội mũ rộng vành và uống đủ nước.',
        tags: ['Trang phục thoáng mát', 'Kem chống nắng & Mũ', 'Bổ sung nước'],
      };
    }

    if (wind >= 25) {
      return {
        badge: 'Gió mạnh',
        headline: 'Lưu ý gió lớn khi đi cung đường ven biển / đèo',
        suitableScore: 'Cần lưu ý gió',
        suitableClass: 'bg-cyan-50 text-cyan-800 border-cyan-200',
        advice: 'Gió thổi khá mạnh, nên mang áo khoác chắn gió và cân nhắc kỹ nếu tham gia các tour tàu thuyền hoặc cano.',
        tags: ['Áo khoác chắn gió', 'Kính bảo vệ mắt', 'Hạn chế tour biển'],
      };
    }

    if (text.includes('nhiều mây') || text.includes('sương mù') || humidity >= 85) {
      return {
        badge: 'Dịu mát',
        headline: 'Thời tiết dịu mát, thuận lợi dạo bộ & khám phá',
        suitableScore: 'Thích hợp 90%',
        suitableClass: 'bg-surface-tint text-brand border-brand/20',
        advice: 'Trời râm mát, ít nắng gắt — rất thuận lợi cho các hoạt động đi bộ tham quan di tích và khám phá ngoài trời cả ngày.',
        tags: ['Trang phục thoải mái', 'Nước uống', 'Tham quan ngoài trời'],
      };
    }

    return {
      badge: 'Thời tiết lý tưởng',
      headline: 'Thời điểm hoàn hảo cho hoạt động ngoài trời',
      suitableScore: 'Thích hợp 95%',
      suitableClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
      advice: 'Thời tiết nắng nhẹ và khô ráo, cực kỳ thuận lợi cho việc chụp ảnh, tắm biển và tham gia các hoạt động ngoài trời.',
      tags: ['Trang phục năng động', 'Kính râm', 'Chụp ảnh & Tắm biển'],
    };
  };

  const activeDay =
    selectedDayIndex === 0
      ? weatherData?.hien_tai
      : weatherData?.du_bao_5_ngay?.[selectedDayIndex] || weatherData?.hien_tai;

  const advice = activeDay ? getTravelAdvice(activeDay) : null;

  const dateRangeLabel = useMemo(() => {
    const days = weatherData?.du_bao_5_ngay || [];
    if (days.length === 0) return '7 ngày tới';
    const first = formatDayLabel(days[0]?.ngay, 0).shortDate;
    const last = formatDayLabel(days[days.length - 1]?.ngay, days.length - 1).shortDate;
    return first && last ? `${days.length} ngày (${first} - ${last})` : '7 ngày tới';
  }, [weatherData]);

  // Chọn địa điểm khuyến nghị phù hợp (ưu tiên điểm trong nhà nếu trời mưa)
  const recommendedPlace = useMemo(() => {
    if (recommendedPlaces.length === 0) return null;
    const isRainy = (activeDay?.mo_ta || '').toLowerCase().includes('mưa');
    if (isRainy) {
      const indoor = recommendedPlaces.find((p) =>
        /(bảo tàng|chợ|cà phê|coffee|chùa|nhà cổ|phố cổ)/i.test(p.ten_dia_diem || '')
      );
      if (indoor) return indoor;
    }
    return recommendedPlaces[0];
  }, [recommendedPlaces, activeDay?.mo_ta]);

  const renderWeatherIcon = (icon, sizeClass = 'w-6 h-6') => {
    if (icon?.startsWith('09') || icon?.startsWith('10')) {
      return <CloudRain className={`${sizeClass} text-sky-500`} />;
    }
    if (icon?.startsWith('11')) {
      return <CloudLightning className={`${sizeClass} text-indigo-600`} />;
    }
    if (icon?.startsWith('03') || icon?.startsWith('04') || icon?.startsWith('50')) {
      return <Cloud className={`${sizeClass} text-slate-500`} />;
    }
    if (icon?.startsWith('02')) {
      return <CloudSun className={`${sizeClass} text-amber-500`} />;
    }
    return <Sun className={`${sizeClass} text-amber-500`} />;
  };

  return (
    <div className="min-h-screen bg-surface pb-20">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 space-y-6">
        {/* Breadcrumb + Live Status Pill (Stitch UI_06 / UI_11) */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <nav className="flex items-center gap-1.5 text-xs text-ink-muted">
            <Link to="/" className="hover:text-brand transition">
              Trang chủ
            </Link>
            <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
            <span className="font-semibold text-ink">Thời tiết du lịch</span>
          </nav>

          <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-surface-tint text-brand text-[11px] font-semibold">
            <span className="w-2 h-2 rounded-full bg-brand animate-pulse" />
            <span>Dữ liệu khí tượng trực tuyến • Open-Meteo</span>
          </span>
        </div>

        {/* Title + Quick Suggestions */}
        <section className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-brand mb-1">
              KHÍ TƯỢNG THỜI GIAN THỰC
            </p>
            <h1 className="text-3xl sm:text-4xl font-extrabold text-ink tracking-tight">
              Dự báo thời tiết điểm đến
            </h1>
            <p className="text-sm text-ink-muted mt-1 max-w-2xl">
              Cập nhật tình hình thời tiết theo thời gian thực để chuyến đi của bạn luôn trọn vẹn và an tâm khám phá từng cung đường.
            </p>
          </div>
        </section>

        {/* Full-Width Horizontal Search Bar (Stitch UI_06 / UI_11) */}
        <form
          onSubmit={handleCitySearch}
          className="bg-white rounded-2xl border border-slate-100 shadow-xs p-2.5 flex flex-col md:flex-row items-stretch md:items-center gap-2.5"
        >
          <div className="flex-1 flex items-center gap-3 px-3.5 py-2 rounded-xl bg-surface-soft relative min-w-0">
            <MapPin className="w-4 h-4 text-brand shrink-0" />
            <div className="flex-1 min-w-0">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-ink-muted leading-none">
                Địa điểm quan sát
              </p>
              <input
                type="text"
                aria-label="Tìm kiếm thời tiết theo tỉnh thành hoặc địa danh"
                value={cityInput}
                onChange={(e) => {
                  setCityInput(e.target.value);
                  setShowSuggestions(true);
                }}
                onFocus={() => setShowSuggestions(true)}
                onBlur={() => setTimeout(() => setShowSuggestions(false), 180)}
                placeholder="Nhập tỉnh, thành phố..."
                className="w-full bg-transparent text-sm font-semibold text-ink placeholder:text-ink-muted placeholder:font-normal focus:outline-none mt-1"
              />
            </div>
            <SearchSuggestions
              items={citySuggestions}
              visible={showSuggestions}
              onSelect={(cityName) => {
                setSelectedCity(cityName);
                setCityInput(cityName);
                setShowSuggestions(false);
              }}
            />
          </div>

          <div className="flex items-center justify-between gap-4 px-4 py-2 rounded-xl bg-surface-soft md:w-auto md:min-w-[280px] shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <Calendar className="w-4 h-4 text-brand shrink-0" />
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-wider text-ink-muted leading-none">
                  Khung thời gian
                </p>
                <p className="text-xs sm:text-sm font-semibold text-ink mt-1 whitespace-nowrap">
                  {dateRangeLabel}
                </p>
              </div>
            </div>
            <span className="px-2.5 py-0.5 rounded-full bg-white text-brand text-[10px] font-bold shrink-0">
              Trực tiếp
            </span>
          </div>

          <button
            type="submit"
            className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-brand hover:bg-brand-hover text-white text-sm font-bold transition shadow-xs cursor-pointer shrink-0"
          >
            <Search className="w-4 h-4" />
            <span>Xem thời tiết</span>
          </button>
        </form>

        {/* Loading State Skeleton */}
        {loading ? (
          <div className="space-y-6 animate-pulse">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-7 h-80 bg-slate-200 rounded-3xl" />
              <div className="lg:col-span-5 h-80 bg-slate-200 rounded-3xl" />
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
              {Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className="h-44 bg-slate-200 rounded-2xl" />
              ))}
            </div>
          </div>
        ) : error ? (
          /* Error Alert Banner (Stitch UI_06) */
          <div className="bg-danger-soft/40 border border-danger/15 rounded-2xl p-5 flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <div className="w-11 h-11 rounded-full bg-white text-danger flex items-center justify-center shrink-0 shadow-xs">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-[#410002]">Tín hiệu vệ tinh gián đoạn</h3>
                <p className="text-xs text-[#93000a] mt-0.5">{error}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => fetchWeather(selectedCity)}
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-white hover:bg-slate-50 text-danger border border-danger/20 rounded-full text-xs font-bold transition shadow-xs cursor-pointer shrink-0"
            >
              <RefreshCw className="w-4 h-4" />
              <span>Thử lại</span>
            </button>
          </div>
        ) : weatherData ? (
          <>
            {/* Main Split Bento: Left White Weather Card (7 cols) + Right Travel Recommendation Card (5 cols) */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
              {/* Left 7 cols: Clean White Weather Card (Stitch UI_06) */}
              <div className="lg:col-span-7 relative overflow-hidden rounded-3xl bg-white border border-slate-100 shadow-xs p-6 sm:p-7 flex flex-col justify-between gap-5">
                {/* Soft pastel decorative sun/sky glow */}
                <div className="pointer-events-none absolute -top-10 -right-10 w-56 h-56 rounded-full bg-amber-200/35 blur-2xl" />
                <div className="pointer-events-none absolute top-14 right-16 w-24 h-24 rounded-full bg-surface-tint/80 flex items-center justify-center">
                  {renderWeatherIcon(activeDay?.icon, 'w-12 h-12 opacity-80')}
                </div>

                {/* Top Metadata */}
                <div className="relative space-y-1 pr-24">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-ink-muted">
                    <span className="inline-flex items-center gap-1 font-semibold text-brand">
                      <Compass className="w-3.5 h-3.5" />
                      <span>Trạm quan trắc {weatherData.tinh_thanh}</span>
                    </span>
                    {selectedDayIndex > 0 && (
                      <button
                        type="button"
                        onClick={() => setSelectedDayIndex(0)}
                        className="px-2.5 py-0.5 rounded-full bg-surface-soft hover:bg-surface-tint text-brand text-[11px] font-semibold transition cursor-pointer"
                      >
                        ← Quay về hôm nay
                      </button>
                    )}
                  </div>
                  <h2 className="text-2xl sm:text-3xl font-extrabold text-ink tracking-tight">
                    {weatherData.tinh_thanh}
                  </h2>
                  <p className="text-xs text-ink-muted">
                    {formatDayLabel(activeDay?.ngay, selectedDayIndex).title}
                    {activeDay?.ngay ? ` (${activeDay.ngay})` : ''} • Cảm giác thực tế{' '}
                    {activeDay?.cam_giac_nhu ?? activeDay?.nhiet_do ?? 28}°C
                  </p>
                </div>

                {/* Big Temperature */}
                <div className="relative flex flex-wrap items-center gap-5 py-1">
                  <span className="text-6xl sm:text-7xl font-extrabold text-ink tracking-tighter leading-none">
                    {activeDay?.nhiet_do ?? 28}°
                  </span>
                  <div className="space-y-1">
                    <p className="text-base sm:text-lg font-bold text-ink">{activeDay?.mo_ta}</p>
                    <p className="text-xs text-ink-muted">
                      Thấp nhất {activeDay?.nhiet_do_min ?? activeDay?.nhiet_do}° • Cao nhất{' '}
                      {activeDay?.nhiet_do_max ?? activeDay?.nhiet_do}°
                    </p>
                  </div>
                </div>

                {/* Unified 5-Metric Soft Gray Bar (Stitch UI_06) */}
                <div className="relative rounded-2xl bg-surface-soft px-4 py-3 grid grid-cols-2 sm:grid-cols-5 gap-3 sm:divide-x sm:divide-slate-200/70">
                  <div className="sm:pr-2">
                    <p className="text-[11px] text-ink-muted flex items-center gap-1">
                      <Droplets className="w-3.5 h-3.5 text-brand" />
                      <span>Độ ẩm</span>
                    </p>
                    <p className="text-sm font-bold text-ink mt-1">{activeDay?.do_am ?? 70}%</p>
                  </div>

                  <div className="sm:px-3">
                    <p className="text-[11px] text-ink-muted flex items-center gap-1">
                      <Wind className="w-3.5 h-3.5 text-brand" />
                      <span>Gió</span>
                    </p>
                    <p className="text-sm font-bold text-ink mt-1">{activeDay?.gio_kmh ?? 12} km/h</p>
                  </div>

                  <div className="sm:px-3">
                    <p className="text-[11px] text-ink-muted flex items-center gap-1">
                      <Umbrella className="w-3.5 h-3.5 text-sky-600" />
                      <span>Khả năng mưa</span>
                    </p>
                    <p className="text-sm font-bold text-ink mt-1">
                      {activeDay?.kha_nang_mua != null ? `${activeDay.kha_nang_mua}%` : 'Đang cập nhật'}
                    </p>
                  </div>

                  <div className="sm:px-3">
                    <p className="text-[11px] text-ink-muted flex items-center gap-1">
                      <Sun className="w-3.5 h-3.5 text-amber-500" />
                      <span>Chỉ số UV</span>
                    </p>
                    <p className="text-sm font-bold text-ink mt-1">
                      {activeDay?.chi_so_uv != null
                        ? `${activeDay.chi_so_uv} ${getUvLabel(activeDay.chi_so_uv)}`
                        : 'Trung bình'}
                    </p>
                  </div>

                  <div className="sm:pl-3 col-span-2 sm:col-span-1">
                    <p className="text-[11px] text-ink-muted flex items-center gap-1">
                      <Eye className="w-3.5 h-3.5 text-brand" />
                      <span>Tầm nhìn</span>
                    </p>
                    <p className="text-sm font-bold text-ink mt-1">
                      {activeDay?.tam_nhin_km != null ? `${activeDay.tam_nhin_km} km` : '10 km'}
                    </p>
                  </div>
                </div>

                {/* Soft Teal Advice Strip */}
                {advice && (
                  <div className="relative rounded-2xl bg-surface-tint/60 px-4 py-3 flex items-start gap-3">
                    <div className="w-7 h-7 rounded-full bg-brand text-white flex items-center justify-center shrink-0 mt-0.5">
                      <Sparkles className="w-3.5 h-3.5" />
                    </div>
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <p className="text-xs text-ink leading-relaxed">{advice.advice}</p>
                      <div className="flex flex-wrap gap-1.5">
                        {advice.tags.map((tag) => (
                          <span
                            key={tag}
                            className="px-2.5 py-0.5 rounded-full bg-white/80 text-brand text-[11px] font-semibold"
                          >
                            {tag}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Right 5 cols: Khuyến nghị di chuyển Card (Real Destination Data) */}
              <div className="lg:col-span-5 bg-white rounded-3xl border border-slate-100 shadow-xs overflow-hidden flex flex-col justify-between">
                <div className="relative h-48 sm:h-52 bg-surface-soft overflow-hidden">
                  <img
                    src={recommendedPlace?.anh_dai_dien || '/stitch-assets/63113.png'}
                    alt={recommendedPlace?.ten_dia_diem || weatherData.tinh_thanh}
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-ink/40 via-transparent to-transparent" />
                  <span className="absolute top-3 left-3 inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-ink/60 backdrop-blur-xs text-white text-[11px] font-semibold">
                    <MapPin className="w-3 h-3 text-accent" />
                    <span>
                      {isFallbackPlace
                        ? 'Điểm đến nổi bật gợi ý'
                        : `Điểm đến gợi ý tại ${weatherData.tinh_thanh}`}
                    </span>
                  </span>
                </div>

                <div className="p-5 sm:p-6 flex-1 flex flex-col justify-between gap-4">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-extrabold uppercase tracking-wider text-brand">
                        KHUYẾN NGHỊ DI CHUYỂN
                      </span>
                      {advice && (
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${advice.suitableClass}`}
                        >
                          {advice.suitableScore}
                        </span>
                      )}
                    </div>

                    <h3 className="text-lg font-bold text-ink leading-snug">
                      {recommendedPlace?.ten_dia_diem || `Khám phá ${weatherData.tinh_thanh}`}
                    </h3>
                    <p className="text-xs text-ink-muted leading-relaxed line-clamp-3">
                      {recommendedPlace?.mo_ta_ngan ||
                        `Tham khảo các địa điểm du lịch nổi bật tại ${weatherData.tinh_thanh} phù hợp với điều kiện thời tiết hiện tại.`}
                    </p>
                  </div>

                  <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-3">
                    {recommendedPlace ? (
                      <Link
                        to={`/destinations/${recommendedPlace.id}`}
                        className="text-xs font-semibold text-ink-muted hover:text-brand transition truncate"
                      >
                        Xem địa điểm →
                      </Link>
                    ) : (
                      <span className="text-xs text-ink-muted">Cập nhật theo thời tiết</span>
                    )}
                    <Link
                      to="/trips/ai-create"
                      className="inline-flex items-center gap-1 text-xs font-bold text-brand hover:underline shrink-0"
                    >
                      <span>Xem lịch trình</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                </div>
              </div>
            </div>

            {/* 6-Day Upcoming Forecast with Min-Max Gradient Bar (Stitch UI_06 / UI_11) */}
            {(() => {
              const allDays = weatherData.du_bao_5_ngay || [];
              const upcomingDays = allDays.length > 1 ? allDays.slice(1, 7) : allDays;
              const startOffset = allDays.length > 1 ? 1 : 0;
              const globalMin = Math.min(...upcomingDays.map((d) => Number(d.nhiet_do_min ?? d.nhiet_do ?? 20)));
              const globalMax = Math.max(...upcomingDays.map((d) => Number(d.nhiet_do_max ?? d.nhiet_do ?? 32)));
              const span = Math.max(1, globalMax - globalMin);

              return (
                <div className="space-y-4 pt-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Calendar className="w-4 h-4 text-brand" />
                      <h2 className="text-lg font-bold text-ink">
                        Dự báo {upcomingDays.length} ngày tiếp theo tại {weatherData.tinh_thanh}
                      </h2>
                    </div>
                    <p className="text-xs text-ink-muted">
                      Bấm vào từng ngày để xem chi tiết độ ẩm, UV và gợi ý di chuyển
                    </p>
                  </div>

                  <div
                    className={`grid grid-cols-2 sm:grid-cols-2 gap-3.5 ${
                      upcomingDays.length <= 4
                        ? 'lg:grid-cols-4'
                        : upcomingDays.length === 5
                        ? 'lg:grid-cols-5'
                        : 'lg:grid-cols-6'
                    }`}
                  >
                    {upcomingDays.map((day, i) => {
                      const idx = i + startOffset;
                      const isSelected = selectedDayIndex === idx;
                      const { title, shortDate } = formatDayLabel(day.ngay, idx);
                      const tMin = Number(day.nhiet_do_min ?? Math.max(15, (day.nhiet_do ?? 28) - 4));
                      const tMax = Number(day.nhiet_do_max ?? day.nhiet_do ?? 28);
                      const leftPct = Math.round(((tMin - globalMin) / span) * 100);
                      const widthPct = Math.max(18, Math.round(((tMax - tMin) / span) * 100));

                      return (
                        <button
                          type="button"
                          key={idx}
                          onClick={() => setSelectedDayIndex(idx)}
                          className={`p-4 rounded-2xl transition text-left flex flex-col justify-between gap-3 cursor-pointer min-w-0 ${
                            isSelected
                              ? 'bg-white ring-2 ring-brand shadow-md'
                              : 'bg-white shadow-xs hover:shadow-md border border-slate-100/80'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-1 w-full">
                            <span className={`text-xs font-bold truncate ${isSelected ? 'text-brand' : 'text-ink'}`}>
                              {title}
                            </span>
                            <span className="px-2 py-0.5 rounded-full bg-surface-soft text-[10px] font-semibold text-ink-muted shrink-0">
                              {shortDate}
                            </span>
                          </div>

                          <div className="flex flex-col items-center text-center gap-1.5 py-1">
                            {renderWeatherIcon(day.icon, 'w-8 h-8')}
                            <p className="text-xs font-semibold text-ink-muted capitalize line-clamp-1">
                              {day.mo_ta}
                            </p>
                          </div>

                          <div className="space-y-1.5 w-full">
                            <div className="flex items-center gap-2 text-xs font-bold">
                              <span className="text-ink shrink-0">{tMax}°</span>
                              <div className="h-1.5 flex-1 rounded-full bg-slate-100 relative overflow-hidden">
                                <div
                                  className="h-full rounded-full bg-gradient-to-r from-brand to-amber-400"
                                  style={{
                                    marginLeft: `${Math.min(75, leftPct)}%`,
                                    width: `${Math.min(100 - Math.min(75, leftPct), widthPct)}%`,
                                  }}
                                />
                              </div>
                              <span className="text-ink-muted font-semibold shrink-0">{tMin}°</span>
                            </div>
                            <p className="text-[11px] text-ink-muted text-center">
                              Độ ẩm {day.do_am}%
                            </p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })()}

            {/* Bottom 2-Column Row: Rain Radar (7 cols) + Trip Weather Alerts (5 cols) */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-100 shadow-xs p-5 sm:p-6 flex flex-col justify-between gap-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-2xl bg-surface-tint text-brand flex items-center justify-center shrink-0">
                      <Compass className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="text-sm sm:text-base font-bold text-ink leading-tight">
                        Radar Khí Tượng &amp; Lượng Mưa Trực Tiếp
                      </h3>
                      <p className="text-xs text-ink-muted mt-0.5">
                        {weatherData.tinh_thanh} • {advice?.headline || 'Theo dõi lớp phủ mưa trực tiếp'}
                      </p>
                    </div>
                  </div>
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-brand shrink-0">
                    <span className="w-2 h-2 rounded-full bg-brand animate-pulse" />
                    <span>RainViewer</span>
                  </span>
                </div>

                {/* Interactive Rain Radar Map */}
                <div className="relative w-full aspect-square max-h-[440px] rounded-xl overflow-hidden border border-slate-200 z-0">
                  <MapContainer
                    center={[
                      weatherData.toa_do?.vi_do ?? 16.0544,
                      weatherData.toa_do?.kinh_do ?? 108.2022,
                    ]}
                    zoom={7}
                    maxZoom={12}
                    scrollWheelZoom={false}
                    className="w-full h-full"
                  >
                    <RadarCenterUpdater
                      center={
                        weatherData.toa_do
                          ? [weatherData.toa_do.vi_do, weatherData.toa_do.kinh_do]
                          : null
                      }
                    />
                    <TileLayer
                      attribution="&copy; OpenStreetMap"
                      url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                    />
                    {radarTileUrl && (
                      <TileLayer
                        url={radarTileUrl}
                        opacity={0.65}
                        maxNativeZoom={7}
                        maxZoom={12}
                        attribution="RainViewer"
                      />
                    )}
                  </MapContainer>
                  <span className="absolute bottom-2 left-2 z-[400] px-2.5 py-0.5 rounded-full bg-ink/70 text-white text-[10px] font-semibold">
                    {radarTileUrl ? 'Lớp phủ radar mưa trực tiếp' : 'Bản đồ khu vực'}
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-2.5 text-center">
                  <div className="bg-surface-soft rounded-xl p-2.5">
                    <p className="text-[11px] text-ink-muted">Độ ẩm</p>
                    <p className="text-sm font-bold text-ink mt-0.5">{activeDay?.do_am ?? 70}%</p>
                  </div>
                  <div className="bg-surface-soft rounded-xl p-2.5">
                    <p className="text-[11px] text-ink-muted">Xác suất mưa</p>
                    <p className="text-sm font-bold text-sky-600 mt-0.5">
                      {activeDay?.kha_nang_mua != null ? `${activeDay.kha_nang_mua}%` : '--'}
                    </p>
                  </div>
                  <div className="bg-surface-soft rounded-xl p-2.5">
                    <p className="text-[11px] text-ink-muted">Tốc độ gió</p>
                    <p className="text-sm font-bold text-brand mt-0.5">
                      {activeDay?.gio_kmh ?? 12} km/h
                    </p>
                  </div>
                </div>
              </div>

              {/* Right 5 cols: Tính năng thành viên TripMate — Cảnh báo mưa bão cho lịch trình */}
              <div className="lg:col-span-5 bg-accent-soft/35 border border-accent/30 rounded-2xl p-5 sm:p-6 flex flex-col justify-between gap-4">
                <div className="space-y-2">
                  <p className="text-xs font-bold text-amber-800 flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4" />
                    <span>Tính năng thành viên TripMate</span>
                  </p>
                  <h3 className="text-base sm:text-lg font-bold text-ink leading-snug">
                    Nhận cảnh báo mưa bão cho lịch trình của bạn
                  </h3>
                  <p className="text-xs text-ink-muted leading-relaxed">
                    {user
                      ? 'Quét dự báo 7 ngày cho các lịch trình bạn đã lưu và gửi cảnh báo thời tiết xấu trực tiếp vào chuông thông báo.'
                      : 'Đăng ký tài khoản miễn phí để TripMate tự động kiểm tra và gửi cảnh báo nếu xuất hiện mưa lớn bất chợt tại điểm du lịch trong lịch trình của bạn.'}
                  </p>
                </div>

                {user && tripAlertResult && (
                  <div className="rounded-xl bg-white/90 border border-amber-200/70 p-3 space-y-2 max-h-40 overflow-y-auto">
                    <p className="text-xs font-bold text-ink">{tripAlertResult.message}</p>
                    {Array.isArray(tripAlertResult.alerts) && tripAlertResult.alerts.length > 0 ? (
                      <div className="space-y-1.5">
                        {tripAlertResult.alerts.map((al) => (
                          <Link
                            key={al.lich_trinh_id}
                            to={al.link}
                            className="block p-2 rounded-lg bg-surface-soft hover:bg-surface-tint/60 transition"
                          >
                            <p className="text-xs font-bold text-brand truncate">
                              {al.ten_lich_trinh} ({al.tinh_thanh})
                            </p>
                            <p className="text-[11px] text-ink-muted">
                              {al.ngay}: {al.mo_ta} • Mưa {al.kha_nang_mua ?? 70}%
                            </p>
                          </Link>
                        ))}
                      </div>
                    ) : (
                      <p className="text-[11px] text-emerald-700">
                        Đã kiểm tra {tripAlertResult.trips_checked || 0} lịch trình — không phát hiện mưa bão.
                      </p>
                    )}
                  </div>
                )}

                {alertError && (
                  <p className="text-xs font-medium text-danger bg-white/80 rounded-xl px-3 py-2">
                    {alertError}
                  </p>
                )}

                <div className="flex flex-wrap items-center gap-2.5">
                  {user ? (
                    <>
                      <button
                        type="button"
                        onClick={handleCheckTripAlerts}
                        disabled={checkingAlerts}
                        className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-brand hover:bg-brand-hover disabled:opacity-50 text-white text-xs font-bold transition shadow-xs cursor-pointer"
                      >
                        <RefreshCw className={`w-3.5 h-3.5 ${checkingAlerts ? 'animate-spin' : ''}`} />
                        <span>
                          {checkingAlerts ? 'Đang quét lịch trình...' : 'Kiểm tra lịch trình của tôi'}
                        </span>
                      </button>
                      <Link
                        to="/trips/ai-create"
                        className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-white hover:bg-slate-50 border border-slate-200 text-ink text-xs font-bold transition"
                      >
                        <Sparkles className="w-3.5 h-3.5 text-brand" />
                        <span>Lập lịch trình AI</span>
                      </Link>
                    </>
                  ) : (
                    <>
                      <Link
                        to="/register"
                        className="inline-flex items-center px-5 py-2.5 rounded-full bg-brand hover:bg-brand-hover text-white text-xs font-bold transition shadow-xs"
                      >
                        Tạo tài khoản miễn phí
                      </Link>
                      <Link
                        to="/login"
                        className="inline-flex items-center px-5 py-2.5 rounded-full bg-white hover:bg-slate-50 border border-slate-200 text-ink text-xs font-bold transition"
                      >
                        Đăng nhập
                      </Link>
                    </>
                  )}
                </div>
              </div>
            </div>
          </>
        ) : null}
      </div>
    </div>
  );
}
