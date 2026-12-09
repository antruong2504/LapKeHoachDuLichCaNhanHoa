import React, { useState, useEffect, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Sparkles,
  Search,
  MapPin,
  Compass,
  CloudSun,
  ArrowRight,
  CheckCircle2,
  ListChecks,
  Briefcase,
  Calendar,
  Wallet,
  Route,
  BookOpen,
  MessageSquare,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import destinationService from '../services/destinationService';
import categoryService from '../services/categoryService';
import weatherService from '../services/weatherService';
import { guideService } from '../services/guideService';
import { tripService } from '../services/tripService';
import DestinationSkeleton from '../components/DestinationSkeleton';
import SearchSuggestions from '../components/SearchSuggestions';
import { normalizeVietnamese } from '../utils/vietnamese';

const HOME_SNAPSHOT_KEY = 'tripmate_home_snapshot_v2';
const HOME_SNAPSHOT_TTL = 10 * 60 * 1000;

const readHomeSnapshot = () => {
  try {
    const raw = localStorage.getItem(HOME_SNAPSHOT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && parsed.expiresAt > Date.now()) return parsed;
  } catch {
    // ignore
  }
  return null;
};

export default function HomePage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const initialSnapshot = React.useMemo(() => readHomeSnapshot(), []);
  const [heroTab, setHeroTab] = useState('plan'); // 'plan' | 'search'
  const [searchTerm, setSearchTerm] = useState('');
  const [showSuggestions, setShowSuggestions] = useState(false);

  const [quickPlan, setQuickPlan] = useState({
    tinh_thanh_id: '',
    days: 3,
    budget: 5000000,
  });

  const [featuredDestinations, setFeaturedDestinations] = useState(
    initialSnapshot?.featuredDestinations || []
  );
  const [featuredTrips, setFeaturedTrips] = useState(
    initialSnapshot?.featuredTrips || []
  );
  const [totalFeatured, setTotalFeatured] = useState(
    initialSnapshot?.totalFeatured || 0
  );
  const [provinces, setProvinces] = useState(initialSnapshot?.provinces || []);
  const [categoryTree, setCategoryTree] = useState(initialSnapshot?.categoryTree || []);
  const [latestGuides, setLatestGuides] = useState(initialSnapshot?.latestGuides || []);
  const [heroWeather, setHeroWeather] = useState(null);
  const [heroIndex, setHeroIndex] = useState(0);
  const heroWeatherCacheRef = useRef(new Map());
  const [loadingFeatured, setLoadingFeatured] = useState(
    !(initialSnapshot?.featuredDestinations?.length > 0)
  );
  const [loadingTrips, setLoadingTrips] = useState(
    !(initialSnapshot?.featuredTrips?.length > 0)
  );

  useEffect(() => {
    let active = true;
    const snapshotBuffer = { ...(initialSnapshot || {}) };
    const saveSnapshot = (patch) => {
      Object.assign(snapshotBuffer, patch, { expiresAt: Date.now() + HOME_SNAPSHOT_TTL });
      try {
        localStorage.setItem(HOME_SNAPSHOT_KEY, JSON.stringify(snapshotBuffer));
      } catch {
        // ignore
      }
    };

    destinationService
      .getDestinations({ noi_bat: true, limit: 10 })
      .then((destRes) => {
        if (!active) return;
        if (destRes.success && destRes.data && destRes.data.length > 0) {
          const total = destRes.pagination?.total ?? destRes.data.length;
          setFeaturedDestinations(destRes.data);
          setTotalFeatured(total);
          saveSnapshot({ featuredDestinations: destRes.data, totalFeatured: total });
        }
      })
      .catch((err) => console.error('Lỗi tải địa điểm nổi bật:', err))
      .finally(() => {
        if (active) setLoadingFeatured(false);
      });

    categoryService
      .getTree()
      .then((catRes) => {
        if (active && catRes.success && catRes.data) {
          setCategoryTree(catRes.data);
          saveSnapshot({ categoryTree: catRes.data });
        }
      })
      .catch(() => {});

    destinationService
      .getProvinces()
      .then((provRes) => {
        if (active && provRes.success && provRes.data) {
          setProvinces(provRes.data);
          saveSnapshot({ provinces: provRes.data });
        }
      })
      .catch(() => {});

    guideService
      .getGuides()
      .then((guideRes) => {
        if (active && guideRes?.success && Array.isArray(guideRes.data)) {
          const top3 = guideRes.data.slice(0, 3);
          setLatestGuides(top3);
          saveSnapshot({ latestGuides: top3 });
        }
      })
      .catch(() => {});

    tripService
      .getFeaturedTrips()
      .then((tripRes) => {
        if (active && tripRes?.success && Array.isArray(tripRes.data)) {
          setFeaturedTrips(tripRes.data);
          saveSnapshot({ featuredTrips: tripRes.data });
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoadingTrips(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const searchSuggestions = searchTerm.trim()
    ? [
        ...featuredDestinations
          .filter((d) =>
            normalizeVietnamese(d.ten_dia_diem).includes(normalizeVietnamese(searchTerm))
          )
          .slice(0, 3)
          .map((d) => ({ id: d.id, label: d.ten_dia_diem, type: 'destination' })),
        ...categoryTree
          .flatMap((g) => g.danh_mucs || [])
          .filter((c) =>
            normalizeVietnamese(c.ten_danh_muc).includes(normalizeVietnamese(searchTerm))
          )
          .slice(0, 3)
          .map((c) => ({ id: c.id, label: c.ten_danh_muc, type: 'category' })),
        ...provinces
          .filter((p) =>
            normalizeVietnamese(p.ten_tinh_thanh).includes(normalizeVietnamese(searchTerm))
          )
          .slice(0, 3)
          .map((p) => ({ id: p.id, label: p.ten_tinh_thanh, type: 'province' })),
      ].slice(0, 7)
    : [];

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    if (searchTerm.trim()) {
      navigate(`/destinations?search=${encodeURIComponent(searchTerm.trim())}`);
    } else {
      navigate('/destinations');
    }
  };

  const handleQuickPlanSubmit = (e) => {
    e.preventDefault();
    const start = new Date();
    start.setDate(start.getDate() + 1);
    const end = new Date(start);
    end.setDate(start.getDate() + Math.max(1, Number(quickPlan.days) - 1));

    navigate('/trips/ai-create', {
      state: {
        prefill: {
          tinh_thanh_id: quickPlan.tinh_thanh_id || '',
          ngay_bat_dau: start.toISOString().split('T')[0],
          ngay_ket_thuc: end.toISOString().split('T')[0],
          ngan_sach_du_kien: Number(quickPlan.budget) || 5000000,
        },
      },
    });
  };

  const heroDest =
    featuredDestinations.length > 0
      ? featuredDestinations[heroIndex % featuredDestinations.length] || featuredDestinations[0]
      : null;

  // Nhảy ngẫu nhiên giữa các địa điểm nổi bật mỗi 5 giây
  useEffect(() => {
    const len = featuredDestinations.length;
    if (len <= 1) return;
    setHeroIndex(Math.floor(Math.random() * len));
    const timer = setInterval(() => {
      setHeroIndex((prev) => {
        let next = Math.floor(Math.random() * len);
        if (next === prev % len) {
          next = (prev + 1) % len;
        }
        return next;
      });
    }, 5000);
    return () => clearInterval(timer);
  }, [featuredDestinations.length]);

  // Cập nhật thời tiết tương ứng với địa điểm nổi bật đang hiển thị
  useEffect(() => {
    const provinceName = heroDest?.tinh_thanh?.ten_tinh_thanh;
    if (!provinceName) return;
    const cached = heroWeatherCacheRef.current.get(provinceName);
    if (cached) {
      setHeroWeather(cached);
      return;
    }
    let active = true;
    weatherService
      .getWeather({ tinh_thanh: provinceName })
      .then((wRes) => {
        if (active && wRes?.success && wRes.data) {
          heroWeatherCacheRef.current.set(provinceName, wRes.data);
          setHeroWeather(wRes.data);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [heroDest?.tinh_thanh?.ten_tinh_thanh]);

  return (
    <div className="bg-surface pb-16 space-y-16">
      {/* Hero Section (UI_03 / UI_08) */}
      <section className="relative overflow-hidden bg-surface pt-10 pb-14 border-b border-slate-200/50">
        {/* Ambient Glows giống bản thiết kế (xanh ngọc bên trái + vàng nhạt bên phải) */}
        <div className="pointer-events-none absolute -top-24 -left-24 w-[480px] h-[480px] rounded-full bg-brand-glow/35 blur-3xl" />
        <div className="pointer-events-none absolute top-8 right-0 w-[380px] h-[380px] rounded-full bg-accent-soft/35 blur-3xl" />

        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            {/* Left Column */}
            <div className="lg:col-span-7 space-y-6">
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-surface-soft text-brand text-xs font-semibold border border-brand/15">
                {user ? (
                  <>
                    <span className="w-2 h-2 rounded-full bg-brand" />
                    <span>Chào mừng trở lại, {user.ho_ten}!</span>
                  </>
                ) : (
                  <>
                    <Compass className="w-3.5 h-3.5 text-brand" />
                    <span>
                      {provinces.length > 0
                        ? `Khám phá ${provinces.length} tỉnh thành Việt Nam`
                        : 'Khám phá du lịch Việt Nam'}
                    </span>
                  </>
                )}
              </div>

              <h1 className="text-4xl sm:text-5xl font-black tracking-tight text-ink leading-[1.15]">
                Lịch trình dành riêng cho bạn, hành trình không giới hạn
              </h1>

              <p className="text-sm sm:text-base text-ink-muted max-w-xl leading-relaxed">
                Chọn điểm đến, số ngày và ngân sách — trợ lý AI của TripMate sẽ tự động sắp xếp lịch trình từng buổi Sáng, Chiều, Tối, tối ưu cung đường và kiểm tra thời tiết cho bạn.
              </p>

              {/* Quick Trip Planner & Search Tabs */}
              <div className="max-w-2xl bg-white rounded-3xl shadow-lg shadow-slate-200/70 border border-slate-200/80 p-3 sm:p-4 space-y-3">
                <div className="flex items-center gap-1.5 border-b border-slate-100 pb-2.5">
                  <button
                    type="button"
                    onClick={() => setHeroTab('plan')}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold transition cursor-pointer ${
                      heroTab === 'plan'
                        ? 'bg-brand text-white shadow-xs'
                        : 'text-ink-muted hover:text-ink hover:bg-surface-soft'
                    }`}
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>Lập lịch trình AI</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setHeroTab('search')}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold transition cursor-pointer ${
                      heroTab === 'search'
                        ? 'bg-brand text-white shadow-xs'
                        : 'text-ink-muted hover:text-ink hover:bg-surface-soft'
                    }`}
                  >
                    <Search className="w-3.5 h-3.5" />
                    <span>Tìm địa điểm</span>
                  </button>
                </div>

                {heroTab === 'plan' ? (
                  <form onSubmit={handleQuickPlanSubmit} className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end">
                    <div className="sm:col-span-5">
                      <label className="block text-[11px] font-semibold text-ink-muted mb-1 flex items-center gap-1">
                        <MapPin className="w-3 h-3 text-brand" />
                        <span>Điểm đến</span>
                      </label>
                      <select
                        value={quickPlan.tinh_thanh_id}
                        onChange={(e) => setQuickPlan((prev) => ({ ...prev, tinh_thanh_id: e.target.value }))}
                        className="w-full px-3 py-2.5 rounded-xl bg-surface-soft text-xs sm:text-sm font-semibold text-ink focus:outline-none focus:ring-2 focus:ring-brand/25 cursor-pointer"
                      >
                        <option value="">Chọn tỉnh / thành phố...</option>
                        {provinces.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.ten_tinh_thanh}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="sm:col-span-3">
                      <label className="block text-[11px] font-semibold text-ink-muted mb-1 flex items-center gap-1">
                        <Calendar className="w-3 h-3 text-brand" />
                        <span>Thời gian</span>
                      </label>
                      <select
                        value={quickPlan.days}
                        onChange={(e) => setQuickPlan((prev) => ({ ...prev, days: Number(e.target.value) }))}
                        className="w-full px-3 py-2.5 rounded-xl bg-surface-soft text-xs sm:text-sm font-semibold text-ink focus:outline-none focus:ring-2 focus:ring-brand/25 cursor-pointer"
                      >
                        <option value={2}>2 ngày 1 đêm</option>
                        <option value={3}>3 ngày 2 đêm</option>
                        <option value={4}>4 ngày 3 đêm</option>
                        <option value={5}>5 ngày 4 đêm</option>
                      </select>
                    </div>

                    <div className="sm:col-span-4">
                      <label className="block text-[11px] font-semibold text-ink-muted mb-1 flex items-center gap-1">
                        <Wallet className="w-3 h-3 text-brand" />
                        <span>Ngân sách dự kiến</span>
                      </label>
                      <select
                        value={quickPlan.budget}
                        onChange={(e) => setQuickPlan((prev) => ({ ...prev, budget: Number(e.target.value) }))}
                        className="w-full px-3 py-2.5 rounded-xl bg-surface-soft text-xs sm:text-sm font-semibold text-ink focus:outline-none focus:ring-2 focus:ring-brand/25 cursor-pointer"
                      >
                        <option value={2000000}>~ 2.000.000 đ</option>
                        <option value={5000000}>~ 5.000.000 đ</option>
                        <option value={10000000}>~ 10.000.000 đ</option>
                        <option value={15000000}>~ 15.000.000 đ</option>
                      </select>
                    </div>

                    <div className="sm:col-span-12 flex flex-wrap items-center justify-between gap-2.5 pt-1">
                      <button
                        type="submit"
                        className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-brand hover:bg-brand-hover text-white font-bold text-xs sm:text-sm shadow-sm transition-colors cursor-pointer"
                      >
                        <Sparkles className="w-4 h-4" />
                        <span>Tạo lịch trình AI ngay</span>
                        <ArrowRight className="w-4 h-4" />
                      </button>

                      <Link
                        to="/trips/manual-create"
                        className="text-xs font-semibold text-brand hover:text-brand-hover hover:underline"
                      >
                        Hoặc tự tạo lịch trình thủ công →
                      </Link>
                    </div>
                  </form>
                ) : (
                  <form onSubmit={handleSearchSubmit} className="relative">
                    <div className="flex items-center bg-surface-soft rounded-2xl p-1.5 border border-slate-200/70">
                      <MapPin className="w-5 h-5 text-brand ml-3 shrink-0" />
                      <input
                        type="text"
                        aria-label="Tìm kiếm địa điểm du lịch"
                        placeholder="Nhập tên địa điểm, tỉnh thành hoặc loại hình..."
                        value={searchTerm}
                        onFocus={() => setShowSuggestions(true)}
                        onBlur={() => setTimeout(() => setShowSuggestions(false), 150)}
                        onChange={(e) => {
                          setSearchTerm(e.target.value);
                          setShowSuggestions(true);
                        }}
                        className="w-full px-3 py-2 text-sm text-ink bg-transparent focus:outline-none placeholder:text-slate-400"
                      />
                      <button
                        type="submit"
                        aria-label="Tìm kiếm"
                        className="px-4 py-2 rounded-xl bg-brand hover:bg-brand-hover text-white text-xs font-bold flex items-center gap-1.5 transition-colors shrink-0 cursor-pointer"
                      >
                        <Search className="w-3.5 h-3.5" />
                        <span>Tìm</span>
                      </button>
                    </div>
                    <SearchSuggestions
                      items={searchSuggestions}
                      visible={showSuggestions}
                      onSelect={(item) => {
                        setShowSuggestions(false);
                        if (item.type === 'destination') {
                          navigate(`/destinations/${item.id}`);
                        } else if (item.type === 'category') {
                          navigate(`/destinations?danh_muc_ids=${item.id}`);
                        } else {
                          navigate(`/destinations?tinh_thanh_id=${item.id}`);
                        }
                      }}
                    />
                  </form>
                )}
              </div>

              {/* Secondary Links + Stat */}
              <div className="flex flex-wrap items-center gap-4 pt-0.5">
                {user && (
                  <Link
                    to="/my-trips"
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-white border border-slate-200 hover:border-brand text-ink font-semibold text-xs transition-colors shadow-xs"
                  >
                    <Briefcase className="w-3.5 h-3.5 text-brand" />
                    <span>Xem lịch trình của tôi</span>
                  </Link>
                )}

                {totalFeatured > 0 && (
                  <span className="inline-flex items-center gap-2 text-xs text-ink-muted font-medium">
                    <span className="w-2 h-2 rounded-full bg-brand" />
                    {totalFeatured} điểm đến nổi bật sẵn sàng đưa vào lịch trình
                  </span>
                )}
              </div>
            </div>

            {/* Right Column: Featured Visual Card (real data from DB + weather API) */}
            <div className="lg:col-span-5 relative">
              {provinces.length > 0 && (
                <div className="absolute -top-3 -right-2 sm:right-2 z-20 px-3.5 py-1.5 rounded-full bg-white shadow-lg border border-slate-100 flex items-center gap-1.5 text-xs font-semibold text-ink">
                  <CheckCircle2 className="w-3.5 h-3.5 text-brand" />
                  <span>{provinces.length} tỉnh thành trên hệ thống</span>
                </div>
              )}

              {loadingFeatured ? (
                <div className="rounded-3xl bg-slate-200 animate-pulse aspect-[4/4.2] max-h-[430px] w-full" />
              ) : heroDest ? (
                <Link
                  to={`/destinations/${heroDest.id}`}
                  className="block relative rounded-3xl overflow-hidden shadow-2xl shadow-slate-300/60 border border-white aspect-[4/4.2] max-h-[430px] w-full bg-slate-200 group"
                >
                  <img
                    src={heroDest.anh_dai_dien}
                    alt={heroDest.ten_dia_diem}
                    fetchPriority="high"
                    decoding="async"
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-slate-900/50 via-transparent to-transparent" />

                  {/* Bottom Glass Info Card */}
                  <div className="absolute bottom-4 left-4 right-4 bg-white/95 backdrop-blur-md rounded-2xl p-3.5 shadow-lg flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-9 h-9 rounded-full bg-[#e2f5f2] text-brand flex items-center justify-center shrink-0">
                        <CloudSun className="w-5 h-5" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-ink truncate">
                          {heroDest.ten_dia_diem}
                        </p>
                        <p className="text-[11px] text-ink-muted truncate">
                          {heroWeather?.hien_tai
                            ? `${heroWeather.hien_tai.nhiet_do}°C • ${heroWeather.hien_tai.mo_ta}`
                            : heroDest.tinh_thanh?.ten_tinh_thanh || 'Điểm đến nổi bật'}
                        </p>
                      </div>
                    </div>
                    <span className="px-2.5 py-1 rounded-full bg-accent-soft text-accent-ink text-[11px] font-bold shrink-0">
                      Nổi bật
                    </span>
                  </div>
                </Link>
              ) : null}
            </div>
          </div>
        </div>
      </section>

      {/* Bộ công cụ lập kế hoạch chuyến đi */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <Link
            to="/trips/ai-create"
            className="group bg-white rounded-2xl p-5 border border-slate-100 shadow-xs hover:shadow-md hover:border-brand/30 transition-all flex items-start gap-3.5"
          >
            <div className="w-10 h-10 rounded-xl bg-[#e2f5f2] text-brand flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-ink group-hover:text-brand transition-colors">Lịch trình AI</h3>
              <p className="text-xs text-ink-muted mt-1 leading-relaxed">
                Tự động chia buổi Sáng/Chiều/Tối theo sở thích và ngân sách.
              </p>
            </div>
          </Link>

          <Link
            to="/map"
            className="group bg-white rounded-2xl p-5 border border-slate-100 shadow-xs hover:shadow-md hover:border-brand/30 transition-all flex items-start gap-3.5"
          >
            <div className="w-10 h-10 rounded-xl bg-sky-50 text-sky-600 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
              <Route className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-ink group-hover:text-brand transition-colors">Tối ưu cung đường</h3>
              <p className="text-xs text-ink-muted mt-1 leading-relaxed">
                Sắp xếp thứ tự điểm tham quan ngắn nhất trên bản đồ thực tế.
              </p>
            </div>
          </Link>

          <Link
            to="/weather"
            className="group bg-white rounded-2xl p-5 border border-slate-100 shadow-xs hover:shadow-md hover:border-brand/30 transition-all flex items-start gap-3.5"
          >
            <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
              <CloudSun className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-ink group-hover:text-brand transition-colors">Thời tiết 7 ngày</h3>
              <p className="text-xs text-ink-muted mt-1 leading-relaxed">
                Xem dự báo từng ngày &amp; radar mưa trước khi khởi hành.
              </p>
            </div>
          </Link>

          <Link
            to={user ? '/chat' : '/guides'}
            className="group bg-white rounded-2xl p-5 border border-slate-100 shadow-xs hover:shadow-md hover:border-brand/30 transition-all flex items-start gap-3.5"
          >
            <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
              {user ? <MessageSquare className="w-5 h-5" /> : <BookOpen className="w-5 h-5" />}
            </div>
            <div>
              <h3 className="text-sm font-bold text-ink group-hover:text-brand transition-colors">
                {user ? 'Nhóm đồng hành' : 'Cẩm nang cộng đồng'}
              </h3>
              <p className="text-xs text-ink-muted mt-1 leading-relaxed">
                {user
                  ? 'Trao đổi kế hoạch và chia sẻ địa điểm real-time cùng nhóm.'
                  : 'Tham khảo lịch trình mẫu và kinh nghiệm từ cộng đồng.'}
              </p>
            </div>
          </Link>
        </div>
      </section>

      {/* Lịch trình Hot (Dữ liệu công khai từ /api/trips/featured) */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-brand flex items-center gap-1.5 mb-1">
              <Sparkles className="w-3.5 h-3.5" />
              <span>GỢI Ý CHO BẠN</span>
            </p>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-ink">
              Hành trình được yêu thích
            </h2>
          </div>
          <div className="flex items-center gap-4">
            <p className="hidden md:block text-xs text-ink-muted max-w-xs text-right">
              Các lịch trình mẫu được nhiều du khách lựa chọn — dùng ngay làm gợi ý để AI tạo hành trình riêng cho bạn.
            </p>
            <Link
              to="/trips/ai-create"
              className="inline-flex items-center gap-1 text-xs sm:text-sm font-bold text-brand hover:text-brand-hover shrink-0"
            >
              <span>Tạo lịch trình AI</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>

        {loadingTrips ? (
          <DestinationSkeleton count={4} />
        ) : featuredTrips.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {featuredTrips.map((trip) => {
              const durationLabel =
                trip.so_ngay > 1 ? `${trip.so_ngay} ngày ${trip.so_ngay - 1} đêm` : '1 ngày';
              const budgetLabel =
                trip.ngan_sach_du_kien > 0
                  ? `${Number(trip.ngan_sach_du_kien).toLocaleString('vi-VN')} đ`
                  : 'Linh hoạt';

              const handleUseTemplate = () => {
                const start = new Date();
                start.setDate(start.getDate() + 1);
                const end = new Date(start);
                end.setDate(start.getDate() + Math.max(0, (trip.so_ngay || 3) - 1));
                navigate('/trips/ai-create', {
                  state: {
                    prefill: {
                      tinh_thanh_id: trip.tinh_thanh?.id || '',
                      ngay_bat_dau: start.toISOString().split('T')[0],
                      ngay_ket_thuc: end.toISOString().split('T')[0],
                      ngan_sach_du_kien: trip.ngan_sach_du_kien || 5000000,
                    },
                  },
                });
              };

              return (
                <div
                  key={trip.id}
                  className="group bg-white rounded-3xl border border-slate-100 overflow-hidden shadow-xs hover:shadow-xl hover:border-brand/30 transition-all duration-300 flex flex-col"
                >
                  <div className="relative aspect-4/3 w-full overflow-hidden bg-surface-soft">
                    <img
                      src={trip.anh_dai_dien || '/stitch-assets/25470.png'}
                      alt={trip.ten_lich_trinh}
                      loading="lazy"
                      decoding="async"
                      onError={(e) => {
                        e.currentTarget.onerror = null;
                        e.currentTarget.src = '/stitch-assets/25470.png';
                      }}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                    />
                    {trip.tinh_thanh?.ten_tinh_thanh && (
                      <span className="absolute top-3 left-3 inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/95 backdrop-blur-xs text-ink text-[11px] font-semibold shadow-xs">
                        <MapPin className="w-3 h-3 text-brand" />
                        <span>{trip.tinh_thanh.ten_tinh_thanh}</span>
                      </span>
                    )}
                    <span className="absolute top-3 right-3 px-2.5 py-1 rounded-full bg-ink/75 text-white text-[11px] font-bold">
                      {durationLabel}
                    </span>
                  </div>

                  <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                    <div className="space-y-1.5">
                      <h3 className="text-base font-bold text-ink line-clamp-2 group-hover:text-brand transition-colors">
                        {trip.ten_lich_trinh}
                      </h3>
                      {trip.diem_dung_tieu_bieu?.length > 0 && (
                        <p className="text-xs text-ink-muted line-clamp-2 leading-relaxed">
                          {trip.diem_dung_tieu_bieu.join(' → ')}
                        </p>
                      )}
                    </div>

                    <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                      <div>
                        <p className="text-[10px] text-ink-muted">Ngân sách dự kiến</p>
                        <p className="text-xs font-bold text-ink">{budgetLabel}</p>
                      </div>
                      <button
                        type="button"
                        onClick={handleUseTemplate}
                        className="px-3.5 py-2 rounded-full bg-surface-soft hover:bg-brand text-brand hover:text-white text-xs font-bold transition-colors cursor-pointer shrink-0"
                      >
                        Tạo tương tự
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="bg-white rounded-2xl border border-slate-100 p-8 text-center text-sm text-ink-muted">
            Chưa có lịch trình mẫu nào. Hãy bắt đầu tạo lịch trình đầu tiên của bạn với AI!
          </div>
        )}
      </section>

      {/* Cẩm nang du lịch */}
      {latestGuides.length > 0 && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-7">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-brand flex items-center gap-1.5 mb-1">
                <BookOpen className="w-3.5 h-3.5" />
                <span>CHIA SẺ TỪ CỘNG ĐỒNG</span>
              </p>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-ink">
                Kinh nghiệm du lịch
              </h2>
            </div>
            <Link
              to="/guides"
              className="inline-flex items-center gap-1 text-xs sm:text-sm font-bold text-brand hover:text-brand-hover shrink-0"
            >
              <span>Xem tất cả cẩm nang</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {latestGuides.map((guide) => (
              <Link
                key={guide.id}
                to="/guides"
                className="group bg-white rounded-3xl border border-slate-100 overflow-hidden shadow-xs hover:shadow-lg hover:border-brand/30 transition-all flex flex-col"
              >
                <div className="h-44 bg-surface-soft overflow-hidden relative">
                  <img
                    src={guide.anh_dai_dien || '/stitch-assets/40a7e.png'}
                    alt={guide.tieu_de}
                    loading="lazy"
                    decoding="async"
                    onError={(e) => {
                      e.currentTarget.onerror = null;
                      e.currentTarget.src = '/stitch-assets/40a7e.png';
                    }}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                  />
                  {guide.tinh_thanh?.ten_tinh_thanh && (
                    <span className="absolute top-3 left-3 px-2.5 py-1 rounded-full bg-white/95 text-ink text-[11px] font-semibold shadow-xs">
                      {guide.tinh_thanh.ten_tinh_thanh}
                    </span>
                  )}
                </div>
                <div className="p-5 flex-1 flex flex-col justify-between gap-2">
                  <div>
                    <h3 className="text-base font-bold text-ink group-hover:text-brand transition-colors line-clamp-2">
                      {guide.tieu_de}
                    </h3>
                    <p className="text-xs text-ink-muted mt-1.5 line-clamp-2 leading-relaxed">
                      {guide.mo_ta_ngan}
                    </p>
                  </div>
                  <span className="text-xs font-bold text-brand inline-flex items-center gap-1 pt-2">
                    <span>Đọc cẩm nang</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </span>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Cách TripMate hoạt động */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center max-w-xl mx-auto mb-10">
          <span className="inline-block px-3 py-1 rounded-full bg-surface-soft text-brand text-[11px] font-bold uppercase tracking-wider mb-2">
            ĐƠN GIẢN &amp; THÔNG MINH
          </span>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-ink">
            Cách TripMate hoạt động
          </h2>
          <p className="text-xs sm:text-sm text-ink-muted mt-2">
            Biến ý tưởng kỳ nghỉ mơ ước thành hành trình thực tế chỉ với 3 bước được hỗ trợ bởi trí tuệ nhân tạo.
          </p>
        </div>

        <div className="relative grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="hidden md:block absolute top-1/2 left-16 right-16 h-0.5 bg-surface-tint -translate-y-1/2 pointer-events-none" />

          <div className="relative z-10 bg-white p-7 rounded-2xl border border-slate-100 shadow-xs text-center space-y-3">
            <div className="w-12 h-12 mx-auto rounded-2xl bg-[#e2f5f2] text-brand flex items-center justify-center">
              <ListChecks className="w-6 h-6" />
            </div>
            <span className="inline-block px-2.5 py-0.5 rounded-full bg-surface-tint text-brand text-[10px] font-bold">
              Bước 01
            </span>
            <h3 className="text-base font-bold text-ink">Chọn điểm đến &amp; sở thích</h3>
            <p className="text-xs text-ink-muted leading-relaxed">
              Chọn tỉnh thành, số ngày lưu trú, ngân sách dự kiến và phong cách du lịch của bạn (nghỉ dưỡng, phượt, ẩm thực hay văn hóa).
            </p>
          </div>

          <div className="relative z-10 bg-white p-7 rounded-2xl border border-slate-100 shadow-xs text-center space-y-3">
            <div className="w-12 h-12 mx-auto rounded-2xl bg-accent-soft/60 text-accent-ink flex items-center justify-center">
              <Sparkles className="w-6 h-6" />
            </div>
            <span className="inline-block px-2.5 py-0.5 rounded-full bg-accent-soft text-accent-ink text-[10px] font-bold">
              Bước 02
            </span>
            <h3 className="text-base font-bold text-ink">AI tối ưu hóa trong 30 giây</h3>
            <p className="text-xs text-ink-muted leading-relaxed">
              Thuật toán phân tích lộ trình di chuyển, dự báo thời tiết và giờ mở cửa để sắp xếp ngày trình tự khoa học và thoải mái nhất.
            </p>
          </div>

          <div className="relative z-10 bg-white p-7 rounded-2xl border border-slate-100 shadow-xs text-center space-y-3">
            <div className="w-12 h-12 mx-auto rounded-2xl bg-[#9cf2e8]/50 text-brand flex items-center justify-center">
              <Briefcase className="w-6 h-6" />
            </div>
            <span className="inline-block px-2.5 py-0.5 rounded-full bg-surface-tint text-brand text-[10px] font-bold">
              Bước 03
            </span>
            <h3 className="text-base font-bold text-ink">Tận hưởng chuyến đi hoàn hảo</h3>
            <p className="text-xs text-ink-muted leading-relaxed">
              Lưu lịch trình cá nhân, theo dõi bản đồ chỉ đường, kiểm tra thời tiết và chia sẻ cẩm nang cùng bạn bè đồng hành.
            </p>
          </div>
        </div>
      </section>

      {/* Bottom CTA Banner */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="bg-brand rounded-3xl px-7 py-6 sm:px-10 sm:py-7 text-white flex flex-col sm:flex-row items-center justify-between gap-4 shadow-lg">
          <div className="flex items-center gap-4">
            <div className="w-11 h-11 rounded-2xl bg-white/10 flex items-center justify-center shrink-0">
              <Compass className="w-6 h-6 text-brand-glow" />
            </div>
            <div>
              <h3 className="text-base sm:text-lg font-bold">Chưa biết bắt đầu từ đâu?</h3>
              <p className="text-xs text-white/85 mt-0.5">
                Khám phá hàng trăm địa điểm và cẩm nang du lịch được cộng đồng TripMate chia sẻ.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <Link
              to="/trips/ai-create"
              className="px-6 py-2.5 rounded-full bg-accent text-ink hover:bg-[#f5bd27] text-xs sm:text-sm font-bold shadow-sm transition-colors"
            >
              Lập kế hoạch AI ngay
            </Link>
            <Link
              to="/destinations"
              className="px-5 py-2.5 rounded-full bg-white/15 text-white hover:bg-white/25 text-xs sm:text-sm font-semibold transition-colors"
            >
              Khám phá địa điểm
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
