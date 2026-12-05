import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { MapPin, Star, Heart, ChevronRight } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import favoriteService from '../services/favoriteService';
import toast from '../utils/toast';

export default function DestinationCard({ destination, onToggleFavorite, isFavorite = false, priority = false }) {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [favActive, setFavActive] = useState(isFavorite);

  useEffect(() => {
    setFavActive(isFavorite);
  }, [isFavorite]);

  if (!destination) return null;

  const handleFavoriteClick = async (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (!user) {
      toast.info('Vui lòng đăng nhập để thêm địa điểm yêu thích');
      toast.info('Vui lòng đăng nhập để thêm địa điểm yêu thích');
      navigate('/login');
      return;
    }
    if (onToggleFavorite) {
      onToggleFavorite(destination.id);
    } else {
      const nextState = !favActive;
      setFavActive(nextState);
      try {
        await favoriteService.toggleFavorite(destination.id);
      } catch (err) {
        setFavActive(!nextState);
      }
    }
  };

  const defaultImg = 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?w=800';

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={() => navigate(`/destinations/${destination.id}`)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          navigate(`/destinations/${destination.id}`);
        }
      }}
      className="group bg-white rounded-3xl border border-slate-100 overflow-hidden shadow-xs hover:shadow-xl hover:border-brand/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand transition-all duration-300 flex flex-col cursor-pointer"
    >
      {/* Thumbnail Container */}
      <div className="relative aspect-4/3 w-full overflow-hidden bg-surface-soft m-2.5 mb-0 rounded-2xl" style={{ width: 'calc(100% - 1.25rem)' }}>
        <img
          src={destination.anh_dai_dien || defaultImg}
          alt={destination.ten_dia_diem}
          loading={priority ? 'eager' : 'lazy'}
          fetchPriority={priority ? 'high' : 'auto'}
          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
          onError={(e) => {
            e.currentTarget.onerror = null;
            e.currentTarget.src = defaultImg;
          }}
        />

        {/* Province Pill (Bottom Left) */}
        {destination.tinh_thanh?.ten_tinh_thanh && (
          <div className="absolute bottom-2.5 left-2.5 flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/95 backdrop-blur-sm text-ink text-[11px] font-semibold shadow-xs">
            <MapPin className="w-3 h-3 text-brand" />
            <span>{destination.tinh_thanh.ten_tinh_thanh}</span>
          </div>
        )}

        {/* Favorite Button (Top Right) */}
        <button
          type="button"
          onClick={handleFavoriteClick}
          aria-label={favActive ? 'Bỏ thích' : 'Yêu thích'}
          className={`absolute top-2.5 right-2.5 w-8 h-8 rounded-full flex items-center justify-center backdrop-blur-sm transition-all shadow-xs cursor-pointer ${
            favActive
              ? 'bg-rose-500 text-white'
              : 'bg-white/90 text-slate-600 hover:bg-white hover:text-rose-500'
          }`}
        >
          <Heart className={`w-4 h-4 ${favActive ? 'fill-current' : ''}`} />
        </button>
      </div>

      {/* Content Body */}
      <div className="p-4 flex-1 flex flex-col justify-between space-y-3">
        <div>
          <div className="flex items-center gap-1 text-xs font-bold text-slate-800 mb-1.5">
            <Star className="w-3.5 h-3.5 text-amber-400 fill-amber-400" />
            <span>
              {destination.so_danh_gia > 0 && destination.diem_danh_gia_tb
                ? destination.diem_danh_gia_tb
                : 'Mới'}
            </span>
            <span className="text-slate-400 font-normal">
              ({destination.so_danh_gia || 0} đánh giá)
            </span>
          </div>

          <h3
            className="font-bold text-ink group-hover:text-brand transition-colors line-clamp-1 text-base"
            title={destination.ten_dia_diem}
          >
            {destination.ten_dia_diem}
          </h3>

          <p className="text-xs text-ink-muted line-clamp-2 mt-1 leading-relaxed">
            {destination.mo_ta_ngan || destination.dia_chi || 'Điểm đến du lịch hấp dẫn không thể bỏ lỡ tại Việt Nam.'}
          </p>
        </div>

        <div className="pt-1">
          <span className="w-full py-2.5 px-4 rounded-full bg-surface-soft group-hover:bg-brand text-ink group-hover:text-white text-xs font-semibold transition-colors flex items-center justify-center gap-1">
            <span>Xem chi tiết</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </span>
        </div>
      </div>
    </div>
  );
}
