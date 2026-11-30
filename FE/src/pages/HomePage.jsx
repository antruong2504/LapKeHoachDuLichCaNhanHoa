import React, { useState, useEffect } from 'react';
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
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import destinationService from '../services/destinationService';
import categoryService from '../services/categoryService';
import weatherService from '../services/weatherService';
import DestinationCard from '../components/DestinationCard';
import DestinationSkeleton from '../components/DestinationSkeleton';
import SearchSuggestions from '../components/SearchSuggestions';
import { normalizeVietnamese } from '../utils/vietnamese';

export default function HomePage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [searchTerm, setSearchTerm] = useState('');
  const [showSuggestions, setShowSuggestions] = useState(false);

  const [featuredDestinations, setFeaturedDestinations] = useState([]);
  const [totalFeatured, setTotalFeatured] = useState(0);
  const [provinces, setProvinces] = useState([]);
  const [categoryTree, setCategoryTree] = useState([]);
  const [heroWeather, setHeroWeather] = useState(null);
  const [loadingFeatured, setLoadingFeatured] = useState(true);

  useEffect(() => {
    const loadHomeData = async () => {
      try {
        const [destRes, catRes, provRes] = await Promise.all([
          destinationService.getDestinations({ noi_bat: true, limit: 4 }),
          categoryService.getTree(),
          destinationService.getProvinces(),
        ]);
        if (destRes.success && destRes.data && destRes.data.length > 0) {
          setFeaturedDestinations(destRes.data);
          setTotalFeatured(destRes.pagination?.total ?? destRes.data.length);
          const firstProvince = destRes.data[0]?.tinh_thanh?.ten_tinh_thanh;
          if (firstProvince) {
            weatherService
              .getWeather({ tinh_thanh: firstProvince })
              .then((wRes) => {
                if (wRes?.success && wRes.data) setHeroWeather(wRes.data);
              })
              .catch(() => {});
          }
        }
        if (catRes.success && catRes.data) {
          setCategoryTree(catRes.data);
        }
        if (provRes.success && provRes.data) {
          setProvinces(provRes.data);
        }
      } catch (err) {
        console.error('Lỗi tải dữ liệu trang chủ:', err);
      } finally {
        setLoadingFeatured(false);
      }
    };
    loadHomeData();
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

  const heroDest = featuredDestinations[0];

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
                Khám phá Việt Nam theo cách của bạn
              </h1>

              <p className="text-sm sm:text-base text-ink-muted max-w-xl leading-relaxed">
                Lên lịch trình thông minh, tìm kiếm điểm đến và trải nghiệm du lịch cá nhân hóa với trợ lý AI. Đồng hành trọn vẹn từ vùng vịnh ngọc ngà đến đỉnh mây mờ sương.
              </p>

              {/* Pill Search Bar */}
              <form onSubmit={handleSearchSubmit} className="max-w-xl relative">
                <div className="flex items-center bg-white rounded-full shadow-lg shadow-slate-200/70 p-1.5 border border-slate-200/80">
                  <MapPin className="w-5 h-5 text-brand ml-3.5 shrink-0" />
                  <input
                    type="text"
                    aria-label="Tìm kiếm địa điểm du lịch"
                    placeholder="Tìm kiếm địa điểm du lịch..."
                    value={searchTerm}
                    onFocus={() => setShowSuggestions(true)}
                    onBlur={() => setTimeout(() => setShowSuggestions(false), 150)}
                    onChange={(e) => {
                      setSearchTerm(e.target.value);
                      setShowSuggestions(true);
                    }}
                    className="w-full px-3 py-2 text-sm text-ink focus:outline-none placeholder:text-slate-400"
                  />
                  <button
                    type="submit"
                    aria-label="Tìm kiếm"
                    className="w-10 h-10 rounded-full bg-brand hover:bg-brand-hover text-white flex items-center justify-center transition-colors shrink-0 cursor-pointer"
                  >
                    <Search className="w-4 h-4" />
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

              {/* AI CTA Pill + Stat */}
              <div className="flex flex-wrap items-center gap-4 pt-1">
                <Link
                  to={user ? '/trips/ai-create' : '/login'}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-accent hover:bg-[#f5bd27] text-ink font-bold text-sm shadow-md shadow-amber-400/25 transition-all"
                >
                  <span>Tạo lịch trình bằng AI</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>

                {totalFeatured > 0 && (
                  <span className="inline-flex items-center gap-2 text-xs text-ink-muted font-medium">
                    <span className="w-2 h-2 rounded-full bg-brand" />
                    {totalFeatured} điểm đến nổi bật đang chờ bạn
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

      {/* Điểm đến nổi bật (PB05, UI_03, UI_08) */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-brand flex items-center gap-1.5 mb-1">
              <Compass className="w-3.5 h-3.5" />
              <span>KHỞI HÀNH NGAY</span>
            </p>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-ink">
              Địa điểm nổi bật
            </h2>
          </div>
          <div className="flex items-center gap-4">
            <p className="hidden md:block text-xs text-ink-muted max-w-xs text-right">
              Những tọa độ được du khách trong và ngoài nước yêu thích nhất, sẵn sàng cho hành trình kế tiếp của bạn.
            </p>
            <Link
              to="/destinations"
              className="inline-flex items-center gap-1 text-xs sm:text-sm font-bold text-brand hover:text-brand-hover shrink-0"
            >
              <span>Xem tất cả</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>

        {loadingFeatured ? (
          <DestinationSkeleton count={4} />
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {featuredDestinations.map((item, idx) => (
              <DestinationCard key={item.id} destination={item} priority={idx < 2} />
            ))}
          </div>
        )}
      </section>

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
          <Link
            to="/destinations"
            className="px-6 py-2.5 rounded-full bg-white text-brand hover:bg-surface-soft text-xs sm:text-sm font-bold shadow-sm transition-colors shrink-0"
          >
            Khám phá địa điểm
          </Link>
        </div>
      </section>
    </div>
  );
}
