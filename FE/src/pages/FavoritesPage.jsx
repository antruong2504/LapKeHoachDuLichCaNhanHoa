import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Heart,
  Search,
  MapPin,
  Compass,
  ChevronRight,
  ChevronLeft,
  ArrowRight,
  Trash2,
  Star,
  Bookmark,
  Briefcase,
} from 'lucide-react';
import favoriteService from '../services/favoriteService';
import DestinationSkeleton from '../components/DestinationSkeleton';
import { useAuth } from '../context/AuthContext';

export default function FavoritesPage() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [favorites, setFavorites] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, totalPages: 1 });
  const [currentPage, setCurrentPage] = useState(1);

  const fetchFavorites = useCallback(async () => {
    setLoading(true);
    try {
      const res = await favoriteService.getMyFavorites({
        page: currentPage,
        limit: 10,
      });
      if (res.success && res.data) {
        setFavorites(res.data);
        if (res.pagination) {
          setPagination(res.pagination);
        }
      }
    } catch (err) {
      console.error('Lỗi tải danh sách yêu thích:', err);
    } finally {
      setLoading(false);
    }
  }, [currentPage]);

  useEffect(() => {
    if (!user) {
      navigate('/login');
      return;
    }
    fetchFavorites();
  }, [user, navigate, fetchFavorites]);

  const handleToggleFavorite = async (destinationId) => {
    try {
      await favoriteService.removeFavorite(destinationId);
      setFavorites((prev) => prev.filter((item) => item.destination.id !== destinationId.toString()));
      setPagination((prev) => ({
        ...prev,
        total: Math.max(0, prev.total - 1),
      }));
    } catch (err) {
      console.error('Lỗi khi bỏ thích địa điểm:', err);
    }
  };

  // Trích xuất danh mục động từ các địa điểm đã lưu
  const availableCategories = useMemo(() => {
    const names = new Set();
    favorites.forEach((item) => {
      (item.destination?.danh_mucs || []).forEach((dm) => {
        if (dm.ten_danh_muc) names.add(dm.ten_danh_muc);
      });
    });
    return Array.from(names).slice(0, 4);
  }, [favorites]);

  // Tính điểm đánh giá trung bình (chỉ tính các địa điểm đã có đánh giá thật)
  const avgRating = useMemo(() => {
    const rated = favorites.filter(
      (item) => item.destination?.so_danh_gia > 0 && item.destination?.diem_danh_gia_tb
    );
    if (rated.length === 0) return '0.0';
    const sum = rated.reduce(
      (acc, item) => acc + Number(item.destination.diem_danh_gia_tb),
      0
    );
    return (sum / rated.length).toFixed(1);
  }, [favorites]);

  // Lọc theo từ khóa và chip danh mục
  const filteredFavorites = useMemo(() => {
    return favorites.filter((item) => {
      const dest = item.destination;
      if (!dest) return false;

      if (selectedCategory !== 'all') {
        const hasCat = (dest.danh_mucs || []).some((dm) => dm.ten_danh_muc === selectedCategory);
        if (!hasCat) return false;
      }

      if (searchTerm.trim()) {
        const kw = searchTerm.toLowerCase();
        return (
          dest.ten_dia_diem?.toLowerCase().includes(kw) ||
          dest.tinh_thanh?.ten_tinh_thanh?.toLowerCase().includes(kw) ||
          dest.dia_chi?.toLowerCase().includes(kw)
        );
      }
      return true;
    });
  }, [favorites, searchTerm, selectedCategory]);

  const defaultImg = 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?w=800';

  return (
    <div className="min-h-screen bg-surface relative overflow-hidden pb-20">
      {/* Subtle Ambient Glows (Stitch UI_15) */}
      <div className="pointer-events-none absolute top-12 left-1/3 w-96 h-96 rounded-full bg-brand-glow/20 blur-3xl" />
      <div className="pointer-events-none absolute top-40 right-10 w-72 h-72 rounded-full bg-accent-soft/25 blur-3xl" />

      <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 space-y-8">
        {/* Header + Quick Summary Stats Pills (UI_15) */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-brand flex items-center gap-1.5 mb-1">
              <Bookmark className="w-3.5 h-3.5" />
              <span>BỘ SƯU TẬP CÁ NHÂN</span>
            </p>
            <h1 className="text-3xl sm:text-4xl font-bold text-ink tracking-tight">
              Địa điểm yêu thích
            </h1>
            <p className="mt-1.5 text-sm sm:text-base text-ink-muted">
              Lưu trữ những điểm dừng chân mơ ước trên dải đất hình chữ S của bạn
            </p>
          </div>

          <div className="inline-flex items-center gap-3 px-4 py-2 rounded-full bg-surface-soft text-xs sm:text-sm font-semibold text-ink-muted shadow-2xs self-start md:self-auto">
            <span className="inline-flex items-center gap-1.5">
              <Heart className="w-4 h-4 text-rose-500 fill-rose-500" />
              <span>{pagination.total} địa điểm</span>
            </span>
            <span className="w-1 h-1 rounded-full bg-[#bbcac6]" />
            <span className="inline-flex items-center gap-1">
              <Star className="w-4 h-4 text-amber-400 fill-amber-400" />
              <span>{avgRating} Đánh giá TB</span>
            </span>
          </div>
        </div>

        {/* Search & Quick Category Filter Bar (Stitch UI_15) */}
        {pagination.total > 0 && (
          <div className="bg-white p-2 rounded-3xl lg:rounded-full shadow-md shadow-slate-200/50 border border-slate-100 flex flex-col lg:flex-row items-stretch lg:items-center gap-2">
            <div className="relative flex-1 min-w-[240px] flex items-center pl-4 pr-2">
              <Search className="w-4 h-4 text-[#6c7a77] shrink-0" />
              <input
                type="text"
                placeholder="Tìm kiếm trong danh sách đã lưu..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full px-3 py-2 bg-transparent text-sm text-ink placeholder:text-[#6c7a77] focus:outline-none"
              />
            </div>

            {/* Quick Filter Chips (giới hạn tối đa 3 danh mục nổi bật để không lấn ô tìm kiếm) */}
            <div className="flex flex-wrap items-center gap-1.5 px-2 shrink-0">
              <button
                type="button"
                onClick={() => setSelectedCategory('all')}
                className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition cursor-pointer whitespace-nowrap ${
                  selectedCategory === 'all'
                    ? 'bg-brand-light/20 text-brand'
                    : 'bg-surface-muted text-ink-muted hover:bg-slate-200/70'
                }`}
              >
                Tất cả ({favorites.length})
              </button>
              {availableCategories.slice(0, 3).map((catName) => (
                <button
                  key={catName}
                  type="button"
                  onClick={() => setSelectedCategory(catName)}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition cursor-pointer whitespace-nowrap ${
                    selectedCategory === catName
                      ? 'bg-brand-light/20 text-brand'
                      : 'bg-surface-muted text-ink-muted hover:bg-slate-200/70'
                  }`}
                >
                  {catName}
                </button>
              ))}
            </div>

            <Link
              to="/destinations"
              className="inline-flex items-center justify-center gap-1.5 px-6 py-2.5 rounded-full bg-brand hover:bg-brand-hover text-white text-xs sm:text-sm font-semibold shadow-sm transition shrink-0"
            >
              <span>Khám phá thêm</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        )}

        {/* Content Grid / Loading / Empty */}
        {loading ? (
          <DestinationSkeleton count={6} />
        ) : filteredFavorites.length === 0 ? (
          <div className="relative overflow-hidden bg-white rounded-3xl border border-slate-100 p-12 sm:p-16 text-center shadow-xs space-y-5 my-4">
            <div className="pointer-events-none -top-12 -left-12 absolute w-56 h-56 rounded-full bg-amber-100/50 blur-3xl" />
            <div className="pointer-events-none -bottom-12 -right-12 absolute w-64 h-64 rounded-full bg-brand-glow/25 blur-3xl" />

            <div className="relative w-18 h-18 mx-auto rounded-full bg-surface-soft flex items-center justify-center text-brand">
              <Briefcase className="w-8 h-8" />
              <span className="w-7 h-7 rounded-full bg-white shadow-sm border border-slate-100 flex items-center justify-center absolute -bottom-0.5 -right-0.5">
                <Heart className="w-3.5 h-3.5 text-ink-muted" />
              </span>
            </div>
            <div className="relative space-y-2">
              <h3 className="text-xl sm:text-2xl font-bold text-ink">
                {searchTerm || selectedCategory !== 'all'
                  ? 'Chưa có địa điểm yêu thích nào trong danh mục này'
                  : 'Bạn chưa có địa điểm yêu thích nào'}
              </h3>
              <p className="text-xs sm:text-sm text-ink-muted max-w-md mx-auto leading-relaxed">
                {searchTerm || selectedCategory !== 'all'
                  ? 'Thử thay đổi từ khóa lọc hoặc chọn lại mục Tất cả.'
                  : 'Hãy tiếp tục hành trình trải nghiệm và thả tim những tọa độ hấp dẫn từ bắc chí nam để tạo nên cẩm nang của riêng bạn.'}
              </p>
            </div>
            <div className="relative">
              {searchTerm || selectedCategory !== 'all' ? (
                <button
                  type="button"
                  onClick={() => {
                    setSearchTerm('');
                    setSelectedCategory('all');
                  }}
                  className="inline-flex items-center gap-2 px-6 py-2.5 bg-brand hover:bg-brand-hover text-white rounded-full text-sm font-semibold transition shadow-sm cursor-pointer"
                >
                  <span>Xem tất cả đã lưu</span>
                </button>
              ) : (
                <Link
                  to="/destinations"
                  className="inline-flex items-center gap-2 px-6 py-2.5 bg-brand hover:bg-brand-hover text-white rounded-full text-sm font-semibold transition shadow-sm"
                >
                  <Compass className="w-4 h-4" />
                  <span>Khám phá địa điểm</span>
                </Link>
              )}
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {filteredFavorites.map((item) => {
              const dest = item.destination;
              return (
                <div
                  key={dest.id}
                  onClick={() => navigate(`/destinations/${dest.id}`)}
                  className="group bg-white rounded-3xl border border-slate-100 overflow-hidden shadow-xs hover:shadow-xl transition-all duration-300 flex flex-col cursor-pointer"
                >
                  {/* Thumbnail with Province + Rating Pills (Stitch UI_15) */}
                  <div className="relative aspect-[4/3] w-full overflow-hidden bg-slate-100">
                    <img
                      src={dest.anh_dai_dien || defaultImg}
                      alt={dest.ten_dia_diem}
                      loading="lazy"
                      decoding="async"
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                      onError={(e) => {
                        e.currentTarget.onerror = null;
                        e.currentTarget.src = defaultImg;
                      }}
                    />

                    {dest.tinh_thanh?.ten_tinh_thanh && (
                      <div className="absolute top-3 left-3 flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/95 backdrop-blur-sm text-ink text-[11px] font-semibold shadow-xs">
                        <MapPin className="w-3 h-3 text-brand" />
                        <span>{dest.tinh_thanh.ten_tinh_thanh}</span>
                      </div>
                    )}

                    <div className="absolute top-3 right-3 flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/95 backdrop-blur-sm text-ink text-[11px] font-bold shadow-xs">
                      <Star className="w-3 h-3 text-amber-400 fill-amber-400" />
                      <span>
                        {dest.so_danh_gia > 0 && dest.diem_danh_gia_tb
                          ? dest.diem_danh_gia_tb
                          : 'Mới'}
                      </span>
                    </div>
                  </div>

                  {/* Body */}
                  <div className="p-4 flex-1 flex flex-col justify-between space-y-4">
                    <div>
                      <h3 className="font-bold text-ink group-hover:text-brand transition-colors line-clamp-1 text-base">
                        {dest.ten_dia_diem}
                      </h3>
                      <p className="text-xs text-ink-muted line-clamp-2 mt-1.5 leading-relaxed">
                        {dest.mo_ta_ngan || dest.dia_chi || 'Điểm đến du lịch hấp dẫn tại Việt Nam.'}
                      </p>
                    </div>

                    {/* Footer Buttons: Xem chi tiết + Trash Delete (Stitch UI_15) */}
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          navigate(`/destinations/${dest.id}`);
                        }}
                        className="flex-1 py-2.5 px-4 rounded-full bg-brand hover:bg-brand-hover text-white text-xs font-semibold transition flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <span>Xem chi tiết</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleToggleFavorite(dest.id);
                        }}
                        title="Xóa khỏi danh sách yêu thích"
                        aria-label="Xóa khỏi danh sách yêu thích"
                        className="w-9 h-9 rounded-full bg-surface-soft hover:bg-rose-50 text-[#6c7a77] hover:text-rose-600 flex items-center justify-center transition shrink-0 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Pagination */}
        {!loading && pagination.totalPages > 1 && (
          <div className="pt-4 flex items-center justify-center gap-2">
            <button
              disabled={currentPage <= 1}
              onClick={() => {
                setCurrentPage((p) => p - 1);
                window.scrollTo({ top: 150, behavior: 'smooth' });
              }}
              className="px-3.5 py-2 rounded-full border border-slate-200 bg-white text-ink-muted hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-1 text-xs font-semibold transition-colors cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
              <span>Trước</span>
            </button>

            {Array.from({ length: pagination.totalPages }).map((_, idx) => {
              const p = idx + 1;
              return (
                <button
                  key={p}
                  onClick={() => {
                    setCurrentPage(p);
                    window.scrollTo({ top: 150, behavior: 'smooth' });
                  }}
                  className={`w-9 h-9 rounded-full text-xs font-bold transition-colors cursor-pointer ${
                    p === currentPage
                      ? 'bg-brand text-white shadow-xs'
                      : 'bg-white border border-slate-200 text-ink-muted hover:bg-slate-50'
                  }`}
                >
                  {p}
                </button>
              );
            })}

            <button
              disabled={currentPage >= pagination.totalPages}
              onClick={() => {
                setCurrentPage((p) => p + 1);
                window.scrollTo({ top: 150, behavior: 'smooth' });
              }}
              className="px-3.5 py-2 rounded-full border border-slate-200 bg-white text-ink-muted hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-1 text-xs font-semibold transition-colors cursor-pointer"
            >
              <span>Sau</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
