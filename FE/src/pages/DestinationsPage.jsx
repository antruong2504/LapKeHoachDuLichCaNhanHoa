import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { 
  Search, 
  MapPin, 
  Filter, 
  X, 
  ChevronLeft, 
  ChevronRight, 
  Compass, 
  Sparkles,
  SlidersHorizontal,
  RotateCcw
} from 'lucide-react';
import DestinationCard from '../components/DestinationCard';
import DestinationSkeleton from '../components/DestinationSkeleton';
import SearchSuggestions from '../components/SearchSuggestions';
import { normalizeVietnamese } from '../utils/vietnamese';
import destinationService from '../services/destinationService';
import categoryService from '../services/categoryService';
import favoriteService from '../services/favoriteService';
import { useAuth } from '../context/AuthContext';
import toast from '../utils/toast';

export default function DestinationsPage() {
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();

  // Search & Filter State from URL
  const [keyword, setKeyword] = useState(searchParams.get('keyword') || searchParams.get('search') || '');
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [selectedProvince, setSelectedProvince] = useState(searchParams.get('tinh_thanh_id') || '');
  const [selectedCategories, setSelectedCategories] = useState(
    searchParams.get('danh_muc_ids') ? searchParams.get('danh_muc_ids').split(',') : []
  );
  const [minRating, setMinRating] = useState(searchParams.get('min_rating') || '');
  const [sortBy, setSortBy] = useState(searchParams.get('sort') || '');
  const [currentPage, setCurrentPage] = useState(parseInt(searchParams.get('page')) || 1);

  // Data state
  const [destinations, setDestinations] = useState([]);
  const [favoriteIds, setFavoriteIds] = useState([]);
  const [provinces, setProvinces] = useState([]);
  const [categoryTree, setCategoryTree] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [showMobileFilter, setShowMobileFilter] = useState(false);
  const [searchError, setSearchError] = useState('');

  // Load provinces and categories on mount
  useEffect(() => {
    const fetchMetadata = async () => {
      try {
        const [provRes, catRes] = await Promise.all([
          destinationService.getProvinces(),
          categoryService.getTree(),
        ]);
        if (provRes.success) setProvinces(provRes.data || []);
        if (catRes.success) setCategoryTree(catRes.data || []);

        // Tải danh sách yêu thích nếu đã đăng nhập
        if (user) {
          const favRes = await favoriteService.getMyFavoriteIds();
          if (favRes.success && favRes.data) {
            setFavoriteIds(favRes.data);
          }
        }
      } catch (err) {
        console.error('Lỗi tải danh mục/tỉnh thành/yêu thích:', err);
      }
    };
    fetchMetadata();
  }, [user]);

  const latestRequestIdRef = useRef(0);

  // Fetch Destinations (with stale-response protection)
  const fetchDestinations = useCallback(async () => {
    const reqId = ++latestRequestIdRef.current;
    setLoading(true);
    try {
      const params = {
        page: currentPage,
        limit: 10,
      };

      if (keyword.trim()) params.search = keyword.trim();
      if (selectedProvince) params.tinh_thanh_id = selectedProvince;
      if (selectedCategories.length > 0) params.danh_muc_ids = selectedCategories.join(',');
      if (minRating) params.min_rating = minRating;
      if (sortBy) params.sort = sortBy;

      // PB05 tiêu chí 1: Mặc định khi chưa tìm kiếm/lọc thì chỉ hiển thị địa điểm nổi bật
      if (!keyword.trim() && !selectedProvince && selectedCategories.length === 0 && !minRating && !sortBy) {
        params.noi_bat = 'true';
      }

      const res = await destinationService.getDestinations(params);
      if (reqId !== latestRequestIdRef.current) return;
      if (res.success) {
        setDestinations(res.data || []);
        if (res.pagination) {
          setPagination(res.pagination);
        }
      }
    } catch (err) {
      if (reqId === latestRequestIdRef.current) {
        console.error('Lỗi tải danh sách địa điểm:', err);
      }
    } finally {
      if (reqId === latestRequestIdRef.current) {
        setLoading(false);
      }
    }
  }, [keyword, selectedProvince, selectedCategories, minRating, sortBy, currentPage]);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchDestinations();
    }, 450);
    return () => clearTimeout(timer);
  }, [fetchDestinations]);

  // Sync state to URL params
  const updateURLParams = (newParams) => {
    const updated = new URLSearchParams(searchParams);
    Object.entries(newParams).forEach(([k, v]) => {
      if (v) {
        updated.set(k, v);
      } else {
        updated.delete(k);
      }
    });
    setSearchParams(updated);
  };

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    if (!keyword.trim()) {
      setSearchError('Vui lòng nhập từ khóa tìm kiếm');
      toast.error('Vui lòng nhập từ khóa tìm kiếm');
      return;
    }
    setSearchError('');
    setCurrentPage(1);
    updateURLParams({
      search: keyword.trim(),
      keyword: keyword.trim(),
      page: '1',
    });
  };

  const handleProvinceChange = (provinceId) => {
    setSelectedProvince(provinceId);
    setCurrentPage(1);
    updateURLParams({ tinh_thanh_id: provinceId, page: '1' });
  };

  const handleCategoryToggle = (categoryId) => {
    const strId = categoryId.toString();
    let updated;
    if (selectedCategories.includes(strId)) {
      updated = selectedCategories.filter((id) => id !== strId);
    } else {
      updated = [...selectedCategories, strId];
    }
    setSelectedCategories(updated);
    setCurrentPage(1);
    updateURLParams({ danh_muc_ids: updated.join(','), page: '1' });
  };

  const handleSortChange = (e) => {
    const val = e.target.value;
    setSortBy(val);
    setCurrentPage(1);
    updateURLParams({ sort: val, page: '1' });
  };

  const handleMinRatingChange = (val) => {
    const next = minRating === val ? '' : val;
    setMinRating(next);
    setCurrentPage(1);
    updateURLParams({ min_rating: next, page: '1' });
  };

  const handleResetFilters = () => {
    setKeyword('');
    setSelectedProvince('');
    setSelectedCategories([]);
    setMinRating('');
    setSortBy('');
    setCurrentPage(1);
    setSearchParams({});
  };

  const hasActiveFilters = Boolean(
    keyword || selectedProvince || selectedCategories.length > 0 || minRating || sortBy
  );

  const handleToggleFavInline = async (e, destId) => {
    e.stopPropagation();
    if (!user) {
      toast.info('Vui lòng đăng nhập để thêm địa điểm yêu thích');
      navigate('/login');
      return;
    }
    const strId = destId.toString();
    const exists = favoriteIds.includes(strId);
    setFavoriteIds((prev) => (exists ? prev.filter((id) => id !== strId) : [...prev, strId]));
    try {
      await favoriteService.toggleFavorite(destId);
    } catch (_) {
      setFavoriteIds((prev) => (exists ? [...prev, strId] : prev.filter((id) => id !== strId)));
    }
  };

  return (
    <div className="min-h-screen bg-surface relative overflow-hidden pb-20">
      {/* Subtle decorative ambient glow backdrops (Stitch UI_09) */}
      <div className="pointer-events-none absolute top-10 left-1/4 w-96 h-96 rounded-full bg-brand/10 blur-3xl" />
      <div className="pointer-events-none absolute top-48 right-12 w-80 h-80 rounded-full bg-accent/15 blur-3xl" />

      <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 space-y-6">
        {/* Breadcrumb */}
        <div className="flex items-center gap-2 text-xs text-ink-muted">
          <span onClick={() => navigate('/')} className="hover:text-brand cursor-pointer">
            Trang chủ
          </span>
          <span>›</span>
          <span>Khám phá Việt Nam</span>
          <span>›</span>
          <span className="font-semibold text-brand">Tìm kiếm &amp; Bộ lọc</span>
        </div>

        {/* Search Hero Header Card (Stitch UI_09) */}
        <section className="bg-white rounded-2xl p-6 shadow-xs border border-slate-100/80 space-y-5">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
            <div className="space-y-1.5">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-surface-muted text-brand text-xs font-semibold">
                <Sparkles className="w-3.5 h-3.5" />
                <span>Kho tàng trải nghiệm Việt Nam</span>
              </span>
              <h1 className="text-2xl sm:text-3xl font-bold text-ink tracking-tight pt-1">
                Tìm kiếm điểm đến mơ ước
              </h1>
              <p className="text-sm text-ink-muted">
                {pagination.total > 0
                  ? `Khám phá ${pagination.total} điểm đến du lịch đặc sắc khắp Việt Nam`
                  : 'Khám phá các điểm đến du lịch đặc sắc khắp Việt Nam'}
              </p>
            </div>

            {/* Quick Province Suggestions from DB (only provinces with destinations) */}
            {provinces.some((p) => (p.so_dia_diem || 0) > 0) && (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-xs text-ink-muted mr-1">Gợi ý nhanh:</span>
                {provinces
                  .filter((p) => (p.so_dia_diem || 0) > 0)
                  .slice(0, 3)
                  .map((prov) => (
                    <button
                      key={prov.id}
                      type="button"
                      onClick={() => handleProvinceChange(prov.id.toString())}
                      className={`px-3 py-1 rounded-full text-xs font-semibold transition cursor-pointer ${
                        selectedProvince === prov.id.toString()
                          ? 'bg-brand text-white'
                          : 'bg-surface-soft hover:bg-surface-muted text-brand'
                      }`}
                    >
                      {prov.ten_tinh_thanh}
                    </button>
                  ))}
              </div>
            )}
          </div>

          {/* Main Master Search Bar (Pill) — PB05: không lọc theo giá */}
          <form onSubmit={handleSearchSubmit} className="relative">
            <div className="bg-surface-soft rounded-3xl sm:rounded-full p-2 flex flex-col sm:flex-row items-stretch sm:items-center gap-2 shadow-xs">
              {/* Segment 1: Keyword Input */}
              <div className="relative flex-1 bg-white rounded-full pl-4 pr-3 py-2 flex items-center gap-2.5 min-w-0">
                <Search className="w-4 h-4 text-brand shrink-0" />
                <div className="flex-1 min-w-0">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-ink-muted leading-none">
                    TỪ KHÓA &amp; ĐIỂM ĐẾN
                  </p>
                  <input
                    type="text"
                    aria-label="Tìm kiếm địa điểm du lịch"
                    placeholder="Tìm kiếm địa điểm du lịch..."
                    value={keyword}
                    onFocus={() => setShowSuggestions(true)}
                    onBlur={() => setTimeout(() => setShowSuggestions(false), 150)}
                    onChange={(e) => {
                      setKeyword(e.target.value);
                      if (searchError) setSearchError('');
                      setCurrentPage(1);
                      setShowSuggestions(true);
                    }}
                    className="w-full pr-6 bg-transparent text-ink text-sm sm:text-base font-semibold focus:outline-none placeholder:text-slate-400 placeholder:font-normal mt-0.5"
                  />
                  {searchError && (
                    <p className="text-[11px] font-medium text-red-600 mt-0.5">{searchError}</p>
                  )}
                </div>
                {keyword && (
                  <button
                    type="button"
                    onClick={() => {
                      setKeyword('');
                      updateURLParams({ search: '', keyword: '' });
                    }}
                    className="text-slate-400 hover:text-slate-600 shrink-0 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
                <SearchSuggestions
                  items={
                    keyword.trim()
                      ? [
                          ...destinations
                            .filter((d) =>
                              normalizeVietnamese(d.ten_dia_diem).includes(normalizeVietnamese(keyword))
                            )
                            .slice(0, 3)
                            .map((d) => ({ id: d.id, label: d.ten_dia_diem, type: 'destination' })),
                          ...categoryTree
                            .flatMap((g) => g.danh_mucs || [])
                            .filter((c) =>
                              normalizeVietnamese(c.ten_danh_muc).includes(normalizeVietnamese(keyword))
                            )
                            .slice(0, 3)
                            .map((c) => ({ id: c.id, label: c.ten_danh_muc, type: 'category' })),
                          ...provinces
                            .filter((p) =>
                              normalizeVietnamese(p.ten_tinh_thanh).includes(normalizeVietnamese(keyword))
                            )
                            .slice(0, 3)
                            .map((p) => ({ id: p.id, label: p.ten_tinh_thanh, type: 'province' })),
                        ].slice(0, 7)
                      : []
                  }
                  visible={showSuggestions}
                  onSelect={(item) => {
                    setShowSuggestions(false);
                    if (item.type === 'destination') {
                      navigate(`/destinations/${item.id}`);
                    } else if (item.type === 'category') {
                      const catIdStr = item.id.toString();
                      const nextCats = selectedCategories.includes(catIdStr)
                        ? selectedCategories
                        : [...selectedCategories, catIdStr];
                      setSelectedCategories(nextCats);
                      setKeyword('');
                      setCurrentPage(1);
                      updateURLParams({
                        danh_muc_ids: nextCats.join(','),
                        search: '',
                        keyword: '',
                        page: '1',
                      });
                    } else {
                      setSelectedProvince(item.id.toString());
                      setKeyword('');
                      setCurrentPage(1);
                      updateURLParams({
                        tinh_thanh_id: item.id.toString(),
                        search: '',
                        keyword: '',
                        page: '1',
                      });
                    }
                  }}
                />
              </div>

              {/* Segment 2: Province Dropdown */}
              <div className="bg-white rounded-full px-4 py-2 sm:w-64 flex items-center gap-2.5 shrink-0">
                <MapPin className="w-4 h-4 text-brand shrink-0" />
                <div className="flex-1 min-w-0">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-ink-muted leading-none">
                    TỈNH / THÀNH PHỐ
                  </p>
                  <select
                    value={selectedProvince}
                    onChange={(e) => handleProvinceChange(e.target.value)}
                    className="w-full bg-transparent text-sm font-semibold text-ink focus:outline-none cursor-pointer mt-0.5"
                  >
                    <option value="">Toàn quốc (Tất cả)</option>
                    {provinces.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.ten_tinh_thanh}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Search Action Button */}
              <button
                type="submit"
                className="px-7 py-3.5 bg-brand hover:bg-brand-hover text-white font-semibold rounded-full text-sm transition-colors shadow-md shadow-brand/25 flex items-center justify-center gap-2 shrink-0 cursor-pointer"
              >
                <Search className="w-4 h-4" />
                <span>Tìm kiếm</span>
              </button>
            </div>
          </form>
        </section>

        {/* Sub-header Results Bar */}
        <div className="flex flex-wrap items-center justify-between gap-4 pt-1">
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className="text-xl sm:text-[22px] font-bold text-ink">
              Kết quả tìm kiếm
            </h2>
            <span className="px-3 py-1 rounded-full bg-surface-muted text-brand text-xs sm:text-sm font-semibold">
              Tìm thấy {pagination.total} địa điểm phù hợp
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => setShowMobileFilter((prev) => !prev)}
              className="lg:hidden inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-white border border-slate-200 text-xs font-semibold text-ink shadow-xs cursor-pointer"
            >
              <Filter className="w-3.5 h-3.5 text-brand" />
              <span>Bộ lọc</span>
            </button>

            <div className="bg-white border border-slate-100 rounded-full px-3.5 py-2 shadow-xs flex items-center gap-1.5">
              <span className="text-xs font-semibold text-ink-muted">Sắp xếp:</span>
              <select
                id="sort-select"
                value={sortBy}
                onChange={handleSortChange}
                className="bg-transparent text-xs font-bold text-ink focus:outline-none cursor-pointer"
              >
                <option value="">Mặc định (Mới nhất)</option>
                <option value="name_asc">Tên (A → Z)</option>
                <option value="name_desc">Tên (Z → A)</option>
              </select>
            </div>

            <button
              type="button"
              onClick={() => navigate('/map')}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white border border-slate-100 hover:border-brand text-xs sm:text-sm font-semibold text-brand shadow-xs transition cursor-pointer"
            >
              <Compass className="w-4 h-4 text-brand" />
              <span>Xem bản đồ</span>
              <span className="w-2 h-2 rounded-full bg-accent" />
            </button>
          </div>
        </div>

        {/* Main 2-column layout (Filter Left 4 cols : Results Right 8 cols) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Filter Sidebar */}
          <aside className={`lg:col-span-4 xl:col-span-3 space-y-4 ${showMobileFilter ? 'block' : 'hidden lg:block'}`}>
            <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-xs space-y-5">
              <div className="flex items-center justify-between pb-3 border-b border-surface-muted">
                <div className="flex items-center gap-2 font-bold text-ink text-base">
                  <SlidersHorizontal className="w-4 h-4 text-brand" />
                  <span>Bộ lọc địa điểm</span>
                </div>
                <span className="px-2.5 py-0.5 rounded-full bg-surface-muted text-brand text-xs font-semibold">
                  Đang chọn: {selectedCategories.length + (minRating ? 1 : 0)}
                </span>
              </div>

              <div className="space-y-4">
                {categoryTree.map((group) => (
                  <div key={group.id} className="space-y-2">
                    <div className="flex items-center justify-between">
                      <p className="text-xs font-bold text-ink">{group.ten_nhom}</p>
                      <span className="text-[11px] text-ink-muted">
                        {group.danh_mucs?.length || 0} mục
                      </span>
                    </div>
                    <div className="space-y-1">
                      {group.danh_mucs?.map((cat) => {
                        const isChecked = selectedCategories.includes(cat.id.toString());
                        return (
                          <label
                            key={cat.id}
                            className={`flex items-center justify-between px-3 py-2 rounded-xl text-xs sm:text-sm cursor-pointer transition ${
                              isChecked
                                ? 'bg-surface-soft text-brand font-semibold'
                                : 'text-ink hover:bg-surface-soft/60'
                            }`}
                          >
                            <span className="flex items-center gap-2.5">
                              <input
                                type="checkbox"
                                checked={isChecked}
                                onChange={() => handleCategoryToggle(cat.id)}
                                className="w-4 h-4 accent-brand rounded"
                              />
                              <span>{cat.ten_danh_muc}</span>
                            </span>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>

              {/* Đánh giá tối thiểu (Stitch UI_09) */}
              <div className="pt-3 border-t border-surface-muted space-y-2.5">
                <p className="text-xs font-bold text-ink">Đánh giá tối thiểu</p>
                <div className="grid grid-cols-2 gap-2">
                  {['3.5', '4.0', '4.5', '5.0'].map((ratingVal) => {
                    const isActive = minRating === ratingVal;
                    return (
                      <button
                        key={ratingVal}
                        type="button"
                        onClick={() => handleMinRatingChange(ratingVal)}
                        className={`py-2 px-3 rounded-xl text-xs font-semibold border transition cursor-pointer ${
                          isActive
                            ? 'bg-brand text-white border-brand shadow-xs'
                            : 'bg-surface-soft/70 text-ink border-transparent hover:border-brand/30'
                        }`}
                      >
                        {ratingVal} ★ trở lên
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="pt-3 border-t border-surface-muted space-y-2">
                <button
                  type="button"
                  onClick={fetchDestinations}
                  className="w-full py-3 bg-brand hover:bg-brand-hover text-white rounded-full text-sm font-semibold transition shadow-md shadow-brand/25 cursor-pointer"
                >
                  Áp dụng bộ lọc
                </button>
                {hasActiveFilters && (
                  <button
                    type="button"
                    onClick={handleResetFilters}
                    className="w-full py-1.5 text-xs text-ink-muted hover:text-rose-600 font-semibold transition cursor-pointer inline-flex items-center justify-center gap-1.5"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Xóa bộ lọc</span>
                  </button>
                )}
              </div>
            </div>

            {/* Mẹo TripMate AI (Stitch UI_09) */}
            <div
              onClick={() => navigate('/trips/ai-create')}
              className="bg-accent-soft/40 border border-accent/30 rounded-2xl p-4 flex items-start gap-3 cursor-pointer hover:bg-accent-soft/60 transition"
            >
              <div className="w-8 h-8 rounded-xl bg-accent text-accent-ink flex items-center justify-center shrink-0">
                <Sparkles className="w-4 h-4" />
              </div>
              <div className="space-y-1">
                <p className="text-xs font-bold text-ink">Mẹo TripMate AI</p>
                <p className="text-[11px] text-ink-muted leading-relaxed">
                  Bạn có thể tạo lịch trình tự động từ các địa điểm yêu thích để tối ưu quãng đường &amp; thời gian di chuyển.
                </p>
              </div>
            </div>
          </aside>

          {/* Results Area (Horizontal Cards per UI_04) */}
          <main className="lg:col-span-8 xl:col-span-9 space-y-4">
            {loading ? (
              <DestinationSkeleton count={4} layout="horizontal" />
            ) : destinations.length === 0 ? (
              <div className="bg-white rounded-3xl border border-slate-100 p-12 text-center shadow-xs space-y-4">
                <div className="w-16 h-16 mx-auto rounded-full bg-surface-soft flex items-center justify-center text-ink-muted">
                  <Compass className="w-8 h-8" />
                </div>
                <h3 className="text-lg font-bold text-ink">
                  Không tìm thấy địa điểm nào phù hợp
                </h3>
                <p className="text-sm text-ink-muted max-w-md mx-auto">
                  Hãy thử từ khóa khác hoặc bỏ bớt bộ lọc đang chọn.
                </p>
                {hasActiveFilters && (
                  <button
                    onClick={handleResetFilters}
                    className="inline-flex items-center gap-2 px-5 py-2.5 bg-brand hover:bg-brand-hover text-white rounded-full text-sm font-semibold transition-colors cursor-pointer"
                  >
                    <RotateCcw className="w-4 h-4" />
                    <span>Xóa bộ lọc &amp; Tải lại</span>
                  </button>
                )}
              </div>
            ) : (
              <div className="space-y-4">
                {destinations.map((dest) => {
                  const isFav = favoriteIds.includes(dest.id.toString());
                  const formattedPrice =
                    dest.gia_tham_quan > 0
                      ? `${Number(dest.gia_tham_quan).toLocaleString('vi-VN')} VNĐ / người`
                      : 'Miễn phí vé vào';
                  return (
                    <div
                      key={dest.id}
                      onClick={() => navigate(`/destinations/${dest.id}`)}
                      className="group bg-white rounded-3xl border border-slate-100 p-4 shadow-xs hover:shadow-lg hover:border-brand/30 transition-all flex flex-col sm:flex-row gap-5 cursor-pointer"
                    >
                      <div className="relative sm:w-64 aspect-[4/3] rounded-2xl overflow-hidden bg-surface-soft shrink-0">
                        <img
                          src={
                            dest.anh_dai_dien ||
                            'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?w=800'
                          }
                          alt={dest.ten_dia_diem}
                          loading="lazy"
                          decoding="async"
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                        />
                        {(dest.danh_mucs?.[0]?.ten_danh_muc || dest.noi_bat) && (
                          <span className="absolute top-2.5 left-2.5 px-3 py-1 rounded-full bg-white/95 backdrop-blur-xs text-brand text-[11px] font-bold shadow-xs max-w-[85%] truncate">
                            {dest.danh_mucs?.[0]?.ten_danh_muc || 'Đặc sắc nhất'}
                          </span>
                        )}
                      </div>

                      <div className="flex-1 flex flex-col justify-between min-w-0 py-1">
                        <div>
                          <div className="flex items-start justify-between gap-3">
                            <div>
                              <p className="text-xs text-ink-muted flex items-center gap-1 mb-1">
                                <MapPin className="w-3.5 h-3.5 text-brand" />
                                <span>{dest.dia_chi || dest.tinh_thanh?.ten_tinh_thanh}</span>
                              </p>
                              <h3 className="text-lg font-extrabold text-ink group-hover:text-brand transition-colors">
                                {dest.ten_dia_diem}
                              </h3>
                            </div>
                            <button
                              type="button"
                              onClick={(e) => handleToggleFavInline(e, dest.id)}
                              aria-label="Yêu thích"
                              className={`w-9 h-9 rounded-full border flex items-center justify-center shrink-0 transition cursor-pointer ${
                                isFav
                                  ? 'bg-rose-50 border-rose-200 text-rose-500'
                                  : 'bg-white border-slate-200 text-slate-400 hover:text-rose-500'
                              }`}
                            >
                              <span className="text-sm">{isFav ? '♥' : '♡'}</span>
                            </button>
                          </div>

                          <div className="flex flex-wrap items-center gap-2 mt-2">
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-800 text-xs font-bold">
                              {dest.so_danh_gia > 0 ? (
                                <>
                                  ★ {dest.diem_danh_gia_tb}{' '}
                                  <span className="font-normal text-amber-700">
                                    ({dest.so_danh_gia} đánh giá)
                                  </span>
                                </>
                              ) : (
                                <span>Chưa có đánh giá</span>
                              )}
                            </span>
                            <span className="text-xs text-ink-muted">
                              Vé tham quan:{' '}
                              <strong className="font-bold text-ink">{formattedPrice}</strong>
                            </span>
                          </div>

                          <p className="text-xs sm:text-sm text-ink-muted line-clamp-2 mt-2.5 leading-relaxed">
                            {dest.mo_ta_ngan ||
                              'Điểm đến du lịch hấp dẫn không thể bỏ lỡ tại Việt Nam.'}
                          </p>
                          <div className="flex flex-wrap gap-1.5 mt-2.5">
                            {dest.danh_mucs?.slice(0, 3).map((dm) => (
                              <span
                                key={dm.id}
                                className="px-2.5 py-0.5 rounded-full bg-surface-soft text-ink-muted text-[11px] font-medium"
                              >
                                # {dm.ten_danh_muc}
                              </span>
                            ))}
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 mt-3 border-t border-slate-100">
                          <span className="text-[11px] text-ink-muted flex items-center gap-1.5">
                            <Compass className="w-3.5 h-3.5 text-brand shrink-0" />
                            <span>
                              {dest.thoi_diem_ly_tuong
                                ? `Thời điểm lý tưởng: ${dest.thoi_diem_ly_tuong}`
                                : 'Điểm đến được kiểm duyệt bởi TripMate'}
                            </span>
                          </span>
                          <span className="px-4 py-2 rounded-full bg-brand group-hover:bg-brand-hover text-white text-xs font-semibold transition-colors inline-flex items-center gap-1">
                            <span>Xem chi tiết</span>
                            <span>→</span>
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Pagination Controls (PB05: 10 items/page - Stitch UI_09) */}
            {!loading && pagination.total > 0 && (
              <div className="mt-4 bg-white rounded-2xl border border-slate-100 shadow-xs px-5 py-3.5 flex flex-wrap items-center justify-between gap-4">
                <p className="text-xs text-ink-muted">
                  Hiển thị{' '}
                  <strong className="font-bold text-ink">
                    {(currentPage - 1) * (pagination.limit || 10) + 1} -{' '}
                    {Math.min(currentPage * (pagination.limit || 10), pagination.total)}
                  </strong>{' '}
                  trong tổng số{' '}
                  <strong className="font-bold text-ink">{pagination.total}</strong> địa điểm
                </p>

                {pagination.totalPages > 1 && (
                  <div className="flex items-center gap-1.5">
                    <button
                      disabled={currentPage <= 1}
                      onClick={() => {
                        const p = currentPage - 1;
                        setCurrentPage(p);
                        updateURLParams({ page: p.toString() });
                        window.scrollTo({ top: 150, behavior: 'smooth' });
                      }}
                      className="px-3.5 py-2 rounded-full bg-surface-soft text-ink-muted hover:bg-surface-muted disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-1 text-xs font-semibold transition-colors cursor-pointer"
                    >
                      <ChevronLeft className="w-4 h-4" />
                      <span>Trước</span>
                    </button>

                    {Array.from({ length: pagination.totalPages }).map((_, idx) => {
                      const p = idx + 1;
                      const isActive = p === currentPage;
                      return (
                        <button
                          key={p}
                          onClick={() => {
                            setCurrentPage(p);
                            updateURLParams({ page: p.toString() });
                            window.scrollTo({ top: 150, behavior: 'smooth' });
                          }}
                          className={`w-9 h-9 rounded-full text-xs font-bold transition-colors cursor-pointer ${
                            isActive
                              ? 'bg-brand text-white shadow-xs'
                              : 'bg-surface-soft text-ink hover:bg-surface-muted'
                          }`}
                        >
                          {p}
                        </button>
                      );
                    })}

                    <button
                      disabled={currentPage >= pagination.totalPages}
                      onClick={() => {
                        const p = currentPage + 1;
                        setCurrentPage(p);
                        updateURLParams({ page: p.toString() });
                        window.scrollTo({ top: 150, behavior: 'smooth' });
                      }}
                      className="px-3.5 py-2 rounded-full bg-surface-soft text-ink hover:bg-surface-muted disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-1 text-xs font-semibold transition-colors cursor-pointer"
                    >
                      <span>Sau</span>
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </div>
            )}
          </main>
        </div>
      </div>
    </div>
  );
}
