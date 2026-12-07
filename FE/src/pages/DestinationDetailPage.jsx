import React, { useState, useEffect } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import ConfirmModal from '../components/ConfirmModal';
import { toast } from '../utils/toast';
import { MapContainer, TileLayer, Marker, Popup } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { 
  MapPin, 
  Star, 
  Clock, 
  Ticket, 
  Sparkles, 
  Heart, 
  Compass, 
  CloudSun, 
  Map as MapIcon, 
  ChevronLeft,
  ChevronRight, 
  ArrowLeft,
  Calendar,
  Share2,
  CheckCircle2,
  MessageSquarePlus,
  X,
  Trash2,
  Pencil,
  Send,
  ImagePlus,
  Lightbulb
} from 'lucide-react';
import destinationService from '../services/destinationService';
import weatherService from '../services/weatherService';
import DestinationCard from '../components/DestinationCard';
import favoriteService from '../services/favoriteService';
import reviewService from '../services/reviewService';
import { useAuth } from '../context/AuthContext';

const createPlacePinIcon = () =>
  L.divIcon({
    className: 'custom-place-pin',
    html: `<div style="width:30px;height:30px;border-radius:9999px;background:#006b5f;color:#fff;font-weight:700;font-size:13px;display:flex;align-items:center;justify-content:center;border:2px solid #fff;box-shadow:0 4px 10px rgba(0,0,0,0.28);">★</div>`,
    iconSize: [30, 30],
    iconAnchor: [15, 15],
  });

export default function DestinationDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [destination, setDestination] = useState(null);
  const [placeWeather, setPlaceWeather] = useState(null);
  const [nearbyDestinations, setNearbyDestinations] = useState([]);
  const [activeImageIndex, setActiveImageIndex] = useState(0);
  const [showGalleryModal, setShowGalleryModal] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [isFavorite, setIsFavorite] = useState(false);

  // State Modal Đánh giá 1-5 sao (PB10 - UI_16)
  const [showReviewModal, setShowReviewModal] = useState(false);
  const [editingReviewId, setEditingReviewId] = useState(null);
  const [reviewStars, setReviewStars] = useState(5);
  const [hoverStars, setHoverStars] = useState(0);
  const [reviewContent, setReviewContent] = useState('');
  const [reviewImages, setReviewImages] = useState([]);
  const [submittingReview, setSubmittingReview] = useState(false);
  const [reviewError, setReviewError] = useState('');
  const [reviewSuccessMsg, setReviewSuccessMsg] = useState('');
  const [reviewFilter, setReviewFilter] = useState('all'); // 'all' | '5star'
  const [failedAvatarIds, setFailedAvatarIds] = useState({});
  const [copiedLink, setCopiedLink] = useState(false);

  const handleShareLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2500);
    } catch (_) {
      // Fallback noop
    }
  };

  useEffect(() => {
    const fetchDetail = async () => {
      setLoading(true);
      setError(null);
      try {
        const res = await destinationService.getDestinationById(id);
        if (res.success && res.data) {
          setDestination(res.data);
          setActiveImageIndex(0);

          // Tải thời tiết thực tế tại địa điểm (không cần sửa DB)
          weatherService
            .getWeather({
              lat: res.data.vi_do || undefined,
              lon: res.data.kinh_do || undefined,
              tinh_thanh: res.data.tinh_thanh?.ten_tinh_thanh || undefined,
            })
            .then((wRes) => {
              if (wRes?.success && wRes.data?.hien_tai) {
                setPlaceWeather(wRes.data.hien_tai);
              }
            })
            .catch(() => {});

          // Tải các địa điểm lân cận cùng tỉnh thành
          if (res.data.tinh_thanh_id) {
            const nearbyRes = await destinationService.getDestinations({
              tinh_thanh_id: res.data.tinh_thanh_id,
              limit: 4,
            });
            if (nearbyRes.success && nearbyRes.data) {
              setNearbyDestinations(
                nearbyRes.data.filter((d) => d.id.toString() !== id.toString())
              );
            }
          }

          // Kiểm tra xem user hiện tại đã yêu thích địa điểm này chưa
          if (user) {
            try {
              const favRes = await favoriteService.getMyFavoriteIds();
              if (favRes.success && favRes.data) {
                setIsFavorite(favRes.data.includes(id.toString()));
              }
            } catch (favErr) {
              console.error('Lỗi kiểm tra yêu thích:', favErr);
            }
          }
        } else {
          setError('Không tìm thấy thông tin địa điểm.');
        }
      } catch (err) {
        setError(err.message || 'Không thể tải thông tin địa điểm.');
      } finally {
        setLoading(false);
      }
    };

    fetchDetail();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [id, user]);

  // Phím tắt cho Lightbox: Esc đóng, ArrowLeft / ArrowRight chuyển ảnh
  useEffect(() => {
    if (!showGalleryModal) return;
    const total = [
      destination?.anh_dai_dien,
      ...(destination?.hinh_anhs || []).map((img) => img.duong_dan || img.url_hinh_anh),
    ].filter(Boolean).length;

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        setShowGalleryModal(false);
      } else if (e.key === 'ArrowLeft' && total >= 2) {
        setActiveImageIndex((prev) => (prev - 1 + total) % total);
      } else if (e.key === 'ArrowRight' && total >= 2) {
        setActiveImageIndex((prev) => (prev + 1) % total);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [showGalleryModal, destination]);

  const handleToggleFavorite = async () => {
    if (!user) {
      navigate('/login');
      return;
    }
    const nextState = !isFavorite;
    setIsFavorite(nextState);
    try {
      await favoriteService.toggleFavorite(id);
    } catch (err) {
      setIsFavorite(!nextState);
    }
  };

  // Mở modal đánh giá mới (UI_16)
  const handleOpenReviewModal = () => {
    if (!user) {
      navigate('/login');
      return;
    }
    setEditingReviewId(null);
    setReviewStars(5);
    setHoverStars(0);
    setReviewContent('');
    setReviewImages([]);
    setReviewError('');
    setShowReviewModal(true);
  };

  // Mở modal sửa đánh giá của chính mình
  const handleOpenEditReviewModal = (review) => {
    if (!user) {
      navigate('/login');
      return;
    }
    setEditingReviewId(review.id);
    setReviewStars(Number(review.so_sao) || 5);
    setHoverStars(0);
    setReviewContent(review.noi_dung || '');
    setReviewImages(
      Array.isArray(review.hinh_anhs)
        ? review.hinh_anhs.map((url) => ({ url, preview: url }))
        : []
    );
    setReviewError('');
    setShowReviewModal(true);
  };

  const handleSelectReviewImages = (e) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;

    const remaining = 5 - reviewImages.length;
    if (remaining <= 0) {
      setReviewError('Chỉ được đính kèm tối đa 5 hình ảnh.');
      return;
    }

    const validFiles = [];
    for (const file of files.slice(0, remaining)) {
      if (!file.type.startsWith('image/')) {
        setReviewError('Chỉ chấp nhận file hình ảnh (JPG, PNG, WEBP).');
        continue;
      }
      if (file.size > 5 * 1024 * 1024) {
        setReviewError('Mỗi hình ảnh không được vượt quá 5MB.');
        continue;
      }
      validFiles.push({
        file,
        preview: URL.createObjectURL(file),
      });
    }
    if (validFiles.length > 0) {
      setReviewImages((prev) => [...prev, ...validFiles]);
    }
    e.target.value = '';
  };

  const handleRemoveReviewImage = (idx) => {
    setReviewImages((prev) => {
      const removed = prev[idx];
      if (removed?.preview) URL.revokeObjectURL(removed.preview);
      return prev.filter((_, i) => i !== idx);
    });
  };

  // Gửi đánh giá 1-5 sao (PB10)
  const handleSubmitReview = async (e) => {
    e.preventDefault();
    setReviewError('');

    if (!reviewContent.trim()) {
      setReviewError('Vui lòng nhập nội dung nhận xét trải nghiệm của bạn.');
      return;
    }

    setSubmittingReview(true);
    try {
      const formData = new FormData();
      if (!editingReviewId) {
        formData.append('dia_diem_id', id);
      } else {
        const keptUrls = reviewImages
          .filter((item) => !item.file && item.url)
          .map((item) => item.url);
        formData.append('existing_images', JSON.stringify(keptUrls));
      }
      formData.append('so_sao', String(reviewStars));
      formData.append('noi_dung', reviewContent.trim());
      reviewImages.forEach((item) => {
        if (item.file) {
          formData.append('images', item.file);
        }
      });

      const res = editingReviewId
        ? await reviewService.updateReview(editingReviewId, formData)
        : await reviewService.createReview(formData);

      if (res.success && res.data?.review) {
        reviewImages.forEach((item) => item.file && item.preview && URL.revokeObjectURL(item.preview));
        setReviewImages([]);
        setDestination((prev) => ({
          ...prev,
          diem_danh_gia_tb: res.data.diem_danh_gia_tb,
          so_danh_gia: res.data.so_danh_gia,
          danh_gia_danh_sach: editingReviewId
            ? (prev.danh_gia_danh_sach || []).map((r) =>
                String(r.id) === String(editingReviewId) ? res.data.review : r
              )
            : [res.data.review, ...(prev.danh_gia_danh_sach || [])],
        }));
        setShowReviewModal(false);
        setEditingReviewId(null);
        setReviewSuccessMsg(
          editingReviewId
            ? 'Đã cập nhật đánh giá của bạn!'
            : 'Cảm ơn bạn đã gửi đánh giá! Điểm trung bình địa điểm đã được cập nhật.'
        );
        setTimeout(() => setReviewSuccessMsg(''), 5000);
      } else {
        throw new Error(res.message || 'Gửi đánh giá thất bại');
      }
    } catch (err) {
      setReviewError(err.message || 'Có lỗi xảy ra khi gửi đánh giá.');
    } finally {
      setSubmittingReview(false);
    }
  };

  const [deletingReviewId, setDeletingReviewId] = useState(null);
  const [isDeletingReview, setIsDeletingReview] = useState(false);

  // Xóa đánh giá
  const handleDeleteReview = (reviewId) => {
    setDeletingReviewId(reviewId);
  };

  const handleConfirmDeleteReview = async () => {
    if (!deletingReviewId) return;
    setIsDeletingReview(true);
    try {
      const res = await reviewService.deleteReview(deletingReviewId);
      if (res.success) {
        setDestination((prev) => ({
          ...prev,
          diem_danh_gia_tb: res.data?.diem_danh_gia_tb ?? prev.diem_danh_gia_tb,
          so_danh_gia: res.data?.so_danh_gia ?? Math.max(0, (prev.so_danh_gia || 1) - 1),
          danh_gia_danh_sach: (prev.danh_gia_danh_sach || []).filter(
            (r) => String(r.id) !== String(deletingReviewId)
          ),
        }));
        setDeletingReviewId(null);
        toast.success('Đã xóa đánh giá.');
      }
    } catch (err) {
      toast.error(err.message || 'Không thể xóa đánh giá.');
    } finally {
      setIsDeletingReview(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-content bg-surface flex items-center justify-center p-4">
        <div className="text-center space-y-4">
          <div className="w-12 h-12 border-4 border-brand border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-ink-muted text-sm font-medium">Đang tải thông tin chi tiết địa điểm...</p>
        </div>
      </div>
    );
  }

  if (error || !destination) {
    return (
      <div className="min-h-content bg-surface flex items-center justify-center p-4">
        <div className="bg-white p-8 rounded-3xl border border-slate-100 text-center max-w-md shadow-xs space-y-4">
          <div className="w-16 h-16 bg-rose-50 text-rose-500 rounded-full flex items-center justify-center mx-auto">
            <Compass className="w-8 h-8" />
          </div>
          <h2 className="text-xl font-bold text-ink">Không tìm thấy địa điểm</h2>
          <p className="text-sm text-ink-muted">{error || 'Địa điểm không tồn tại hoặc đã bị gỡ bỏ.'}</p>
          <Link
            to="/destinations"
            className="inline-flex items-center gap-2 px-6 py-2.5 bg-brand text-white rounded-full text-sm font-semibold hover:bg-brand-hover transition"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Quay lại Khám phá</span>
          </Link>
        </div>
      </div>
    );
  }

  // Gallery images (kèm mô tả từng ảnh từ DB)
  const DEFAULT_DEST_IMAGE =
    'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?w=1200';
  const handleImgFallback = (e) => {
    e.currentTarget.onerror = null;
    e.currentTarget.src = DEFAULT_DEST_IMAGE;
  };

  const allImageItems = [
    destination.anh_dai_dien ? { url: destination.anh_dai_dien, mo_ta: null } : null,
    ...(destination.hinh_anhs || [])
      .map((img) => ({
        url: img.duong_dan || img.url_hinh_anh,
        mo_ta: img.mo_ta || null,
      }))
      .filter((img) => Boolean(img.url)),
  ].filter(Boolean);
  const allImages = allImageItems.map((img) => img.url);

  const formattedPrice = destination.gia_tham_quan > 0
    ? `${Number(destination.gia_tham_quan).toLocaleString('vi-VN')} đ`
    : 'Miễn phí';

  const filteredReviews = (destination.danh_gia_danh_sach || []).filter((r) =>
    reviewFilter === '5star' ? Number(r.so_sao) === 5 : true
  );
  const fiveStarCount = (destination.danh_gia_danh_sach || []).filter(
    (r) => Number(r.so_sao) === 5
  ).length;

  return (
    <div className="min-h-screen bg-surface pb-20">
      {/* Main Container */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-5 space-y-6">
        {/* Breadcrumb Navigation (UI_05 / UI_10) */}
        <div className="flex items-center gap-1.5 text-xs text-ink-muted overflow-x-auto">
          <Link to="/" className="hover:text-brand transition shrink-0">
            Trang chủ
          </Link>
          <ChevronRight className="w-3.5 h-3.5 text-slate-300 shrink-0" />
          <Link to="/destinations" className="hover:text-brand transition shrink-0">
            Khám phá
          </Link>
          {destination.tinh_thanh?.ten_tinh_thanh && (
            <>
              <ChevronRight className="w-3.5 h-3.5 text-slate-300 shrink-0" />
              <Link
                to={`/destinations?tinh_thanh_id=${destination.tinh_thanh_id}`}
                className="hover:text-brand transition shrink-0"
              >
                {destination.tinh_thanh.ten_tinh_thanh}
              </Link>
            </>
          )}
          <ChevronRight className="w-3.5 h-3.5 text-slate-300 shrink-0" />
          <span className="font-semibold text-ink truncate">
            {destination.ten_dia_diem}
          </span>
        </div>

        {/* SECTION 1: PHOTO GALLERY (Stitch UI_05 / UI_10: 480px height, responsive 1 vs multi-image) */}
        <div className="bg-white p-2 rounded-2xl border border-slate-100 shadow-xs">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-2.5">
            <div
              className={`${
                allImages.length >= 2 ? 'lg:col-span-8' : 'lg:col-span-12'
              } relative h-[280px] sm:h-[480px] rounded-xl overflow-hidden bg-surface-soft group`}
            >
              <img
                src={allImages[activeImageIndex] || destination.anh_dai_dien || DEFAULT_DEST_IMAGE}
                alt={destination.ten_dia_diem}
                onClick={() => setShowGalleryModal(true)}
                onError={handleImgFallback}
                className="w-full h-full object-cover transition-all duration-300 cursor-pointer"
              />
              {allImages.length >= 2 && (
                <>
                  <button
                    type="button"
                    aria-label="Ảnh trước"
                    onClick={() =>
                      setActiveImageIndex((prev) => (prev - 1 + allImages.length) % allImages.length)
                    }
                    className="absolute left-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-white/90 hover:bg-white text-ink shadow-md flex items-center justify-center opacity-0 group-hover:opacity-100 transition cursor-pointer"
                  >
                    <ChevronLeft className="w-5 h-5" />
                  </button>
                  <button
                    type="button"
                    aria-label="Ảnh tiếp theo"
                    onClick={() =>
                      setActiveImageIndex((prev) => (prev + 1) % allImages.length)
                    }
                    className="absolute right-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-white/90 hover:bg-white text-ink shadow-md flex items-center justify-center opacity-0 group-hover:opacity-100 transition cursor-pointer"
                  >
                    <ChevronRight className="w-5 h-5" />
                  </button>
                </>
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-ink/70 via-ink/0 to-transparent pointer-events-none" />
              <div className="absolute bottom-4 left-4 right-4 flex items-end justify-between gap-3">
                <div className="space-y-1.5 min-w-0">
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-brand/85 backdrop-blur-md text-white text-[11px] font-semibold">
                    Ảnh thực tế bởi TripMate
                  </span>
                  <h2 className="text-lg sm:text-xl font-bold text-white truncate drop-shadow">
                    {destination.ten_dia_diem}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setShowGalleryModal(true)}
                  className="px-3.5 py-1 rounded-full bg-white/90 hover:bg-white backdrop-blur-md text-ink text-xs font-semibold shadow-sm shrink-0 transition cursor-pointer"
                >
                  {allImages.length >= 2
                    ? `${activeImageIndex + 1} / ${allImages.length} bức ảnh`
                    : allImages.length === 1
                    ? '1 bức ảnh'
                    : 'Ảnh mặc định'}
                </button>
              </div>
            </div>

            {allImages.length >= 2 && (() => {
              const startOffset = allImages.length >= 4 ? 1 : 0;
              const sideImages = allImages.slice(startOffset, startOffset + 3);
              const extraCount = allImages.length > 4 ? allImages.length - 4 : 0;

              return (
                <div
                  className={`lg:col-span-4 grid grid-cols-3 lg:grid-cols-1 gap-2.5 lg:h-[480px] ${
                    sideImages.length === 2 ? 'lg:grid-rows-2' : 'lg:grid-rows-3'
                  }`}
                >
                  {sideImages.map((img, idx) => {
                    const realIdx = startOffset + idx;
                    const isLastWithMore = extraCount > 0 && idx === sideImages.length - 1;
                    const caption = allImageItems[realIdx]?.mo_ta;
                    return (
                      <button
                        type="button"
                        key={realIdx}
                        onClick={() =>
                          isLastWithMore ? setShowGalleryModal(true) : setActiveImageIndex(realIdx)
                        }
                        className={`relative rounded-xl overflow-hidden cursor-pointer transition h-24 lg:h-full min-h-0 ${
                          activeImageIndex === realIdx
                            ? 'ring-2 ring-brand shadow-md'
                            : 'opacity-85 hover:opacity-100'
                        }`}
                      >
                        <img
                          src={img}
                          alt={caption || `${destination.ten_dia_diem} ${realIdx + 1}`}
                          onError={handleImgFallback}
                          className="w-full h-full object-cover"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-ink/45 via-transparent to-transparent" />
                        {caption && !isLastWithMore && (
                          <span className="absolute bottom-2.5 left-2.5 px-2.5 py-0.5 rounded-full bg-ink/65 backdrop-blur-xs text-white text-[11px] font-medium truncate max-w-[85%]">
                            {caption}
                          </span>
                        )}
                        {isLastWithMore && (
                          <div className="absolute inset-0 bg-ink/55 backdrop-blur-[1px] flex items-center justify-center">
                            <span className="px-3 py-1 rounded-full bg-white/90 text-ink text-xs font-bold shadow">
                              +{extraCount} ảnh
                            </span>
                          </div>
                        )}
                      </button>
                    );
                  })}
                </div>
              );
            })()}
          </div>
        </div>

        {/* PLACE HEADER: ADDRESS TOP -> TITLE -> BADGES + RATING (Stitch UI_05) */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-2 flex-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-xs sm:text-sm text-ink-muted">
              <MapPin className="w-4 h-4 text-brand shrink-0" />
              <span>{destination.dia_chi || destination.tinh_thanh?.ten_tinh_thanh}</span>
              {destination.tinh_thanh?.ten_tinh_thanh && (
                <>
                  <span className="text-slate-300">•</span>
                  <span className="text-brand font-semibold text-xs">
                    {destination.tinh_thanh.ten_tinh_thanh}
                  </span>
                </>
              )}
            </div>

            <h1 className="text-2xl sm:text-4xl font-bold text-ink tracking-tight">
              {destination.ten_dia_diem}
            </h1>

            <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
              {destination.danh_mucs?.map((cat) => (
                <span
                  key={cat.id}
                  className="px-3 py-0.5 rounded-full bg-surface-tint text-brand text-xs font-semibold"
                >
                  {cat.ten_danh_muc}
                </span>
              ))}
              {destination.noi_bat && (
                <span className="inline-flex items-center gap-1 px-3 py-0.5 rounded-full bg-accent-soft text-[#5a4300] text-xs font-bold">
                  <Sparkles className="w-3 h-3" />
                  Điểm đến nổi bật
                </span>
              )}
              <button
                type="button"
                onClick={handleShareLink}
                className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full bg-white border border-slate-200 hover:border-brand text-ink-muted hover:text-brand text-xs font-semibold transition cursor-pointer ml-1"
                title="Sao chép liên kết địa điểm"
              >
                <Share2 className="w-3 h-3" />
                <span>{copiedLink ? '✓ Đã sao chép' : 'Chia sẻ'}</span>
              </button>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-100 shadow-xs px-5 py-3.5 shrink-0 self-start lg:self-auto text-center">
            <div className="flex items-center justify-center gap-3">
              <div className="flex items-center gap-0.5 text-amber-400">
                {Array.from({ length: 5 }).map((_, i) => (
                  <Star key={i} className="w-4 h-4 fill-current" />
                ))}
              </div>
              <div className="flex items-center gap-1.5">
                <span className="text-2xl font-extrabold text-ink leading-none">
                  {destination.so_danh_gia > 0 && destination.diem_danh_gia_tb ? destination.diem_danh_gia_tb : '0.0'}
                </span>
                <span className="text-[10px] font-bold uppercase tracking-wider text-brand leading-tight text-left">
                  {destination.so_danh_gia > 0 ? 'TUYỆT\nHẢO' : 'MỚI'}
                </span>
              </div>
            </div>
            <p className="text-xs text-ink-muted mt-1">
              ({destination.so_danh_gia || 0} đánh giá thực tế)
            </p>
          </div>
        </div>

        {/* MAIN TWO-COLUMN SPLIT LAYOUT (Stitch UI_10: 7 Cols Left + 5 Cols Right) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start pt-1">
          {/* LEFT COLUMN: CONTENT (7 Cols) */}
          <div className="lg:col-span-7 space-y-6">
            {/* Overview / Description & 3 Highlight Metric Pills */}
            <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-xs space-y-5">
              <div className="flex items-center gap-2.5">
                <span className="w-1.5 h-6 rounded-full bg-brand shrink-0" />
                <h2 className="text-lg font-bold text-ink">Giới thiệu địa điểm</h2>
              </div>

              {destination.mo_ta_ngan && (
                <p className="text-sm font-medium text-ink leading-relaxed">
                  {destination.mo_ta_ngan}
                </p>
              )}
              <div className="text-sm text-ink-muted leading-relaxed whitespace-pre-line">
                {destination.mo_ta_chi_tiet || 'Hiện tại chưa có mô tả chi tiết mở rộng cho địa điểm này.'}
              </div>

              {/* Unified 3-Column Metric Bar (Stitch UI_05 style) */}
              <div className="rounded-2xl bg-surface-soft p-3.5 grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-brand-glow/40 text-brand flex items-center justify-center shrink-0">
                    <Ticket className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[11px] text-ink-muted">Vé tham quan</p>
                    <p className="text-sm font-bold text-ink truncate">
                      {destination.gia_tham_quan > 0 ? formattedPrice : 'Miễn phí vé vào cửa'}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-accent-soft text-accent-ink flex items-center justify-center shrink-0">
                    <Clock className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[11px] text-ink-muted">Giờ mở cửa</p>
                    <p className="text-sm font-bold text-ink truncate">
                      {destination.gio_mo_cua && destination.gio_dong_cua
                        ? `${destination.gio_mo_cua} - ${destination.gio_dong_cua}`
                        : 'Mở cửa cả ngày'}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-brand-light/20 text-brand flex items-center justify-center shrink-0">
                    <CloudSun className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[11px] text-ink-muted">
                      {destination.thoi_diem_ly_tuong ? 'Thời điểm lý tưởng' : 'Thời tiết hiện tại'}
                    </p>
                    <p className="text-sm font-bold text-ink truncate">
                      {destination.thoi_diem_ly_tuong
                        ? destination.thoi_diem_ly_tuong
                        : placeWeather
                        ? `${placeWeather.nhiet_do}°C • ${placeWeather.mo_ta}`
                        : destination.vi_do
                        ? `${Number(destination.vi_do).toFixed(2)}, ${Number(destination.kinh_do).toFixed(2)}`
                        : 'Đang cập nhật'}
                    </p>
                  </div>
                </div>
              </div>

              {/* TRẢI NGHIỆM KHÔNG THỂ BỎ LỠ (dữ liệu từ DB) */}
              {Array.isArray(destination.trai_nghiem_noi_bat) &&
                destination.trai_nghiem_noi_bat.length > 0 && (
                  <div className="pt-2 space-y-3">
                    <p className="text-xs font-extrabold uppercase tracking-wider text-ink">
                      TRẢI NGHIỆM KHÔNG THỂ BỎ LỠ
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {destination.trai_nghiem_noi_bat.slice(0, 4).map((item, idx) => (
                        <div
                          key={idx}
                          className="p-3 rounded-xl bg-surface-soft flex items-start gap-2.5"
                        >
                          <Compass className="w-4 h-4 text-brand shrink-0 mt-0.5" />
                          <span className="text-xs text-ink leading-relaxed">{item}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
            </div>

            {/* Community Reviews Section (PB05 & PB10 - UI_16) */}
            <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-xs space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2.5">
                    <span className="w-1.5 h-6 rounded-full bg-brand shrink-0" />
                    <h2 className="text-lg font-bold text-ink">
                      Đánh giá từ du khách ({destination.so_danh_gia || 0})
                    </h2>
                  </div>
                  <p className="text-xs text-ink-muted mt-1 pl-4">
                    Cảm nhận thực tế từ những người đã trải nghiệm tại {destination.ten_dia_diem}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-surface-soft text-brand text-[11px] font-semibold mr-1">
                    <CheckCircle2 className="w-3 h-3" />
                    <span>100% Đánh giá xác thực</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => setReviewFilter('all')}
                    className={`px-3 py-1 rounded-full text-xs font-semibold transition cursor-pointer ${
                      reviewFilter === 'all'
                        ? 'bg-surface-muted text-brand'
                        : 'bg-surface text-ink-muted hover:bg-surface-soft'
                    }`}
                  >
                    Tất cả ({destination.danh_gia_danh_sach?.length || 0})
                  </button>
                  <button
                    type="button"
                    onClick={() => setReviewFilter('5star')}
                    className={`px-3 py-1 rounded-full text-xs font-semibold transition cursor-pointer ${
                      reviewFilter === '5star'
                        ? 'bg-surface-muted text-brand'
                        : 'bg-surface text-ink-muted hover:bg-surface-soft'
                    }`}
                  >
                    5 sao ({fiveStarCount})
                  </button>
                </div>
              </div>

              {reviewSuccessMsg && (
                <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs sm:text-sm flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>{reviewSuccessMsg}</span>
                </div>
              )}

              {filteredReviews.length > 0 ? (
                <div className="space-y-3">
                  {filteredReviews.map((review) => {
                    const reviewer = review.nguoi_danh_gia || review.tai_khoan;
                    const isOwner = Boolean(user && user.id?.toString() === reviewer?.id?.toString());
                    const canDelete = Boolean(isOwner || user?.vai_tro === 'admin');

                    return (
                      <div key={review.id} className="p-4 rounded-xl bg-surface border border-slate-100 space-y-2.5">
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex items-center gap-3">
                            {reviewer?.anh_dai_dien && !failedAvatarIds[review.id] ? (
                              <img
                                src={reviewer.anh_dai_dien}
                                alt={reviewer?.ho_ten || 'Du khách'}
                                onError={() =>
                                  setFailedAvatarIds((prev) => ({ ...prev, [review.id]: true }))
                                }
                                className="w-10 h-10 rounded-full object-cover border border-slate-200 shrink-0"
                              />
                            ) : (
                              <div className="w-10 h-10 rounded-full bg-surface-muted text-brand font-bold text-sm flex items-center justify-center border border-slate-200 shrink-0">
                                {(reviewer?.ho_ten || 'K').charAt(0).toUpperCase()}
                              </div>
                            )}
                            <div>
                              <div className="flex items-center gap-2">
                                <p className="text-sm font-bold text-ink">
                                  {reviewer?.ho_ten || 'Du khách TripMate'}
                                </p>
                                <span className="px-1.5 py-0.5 rounded bg-brand/10 text-brand text-[10px] font-medium">
                                  Đã xác thực
                                </span>
                              </div>
                              <p className="text-xs text-ink-muted mt-0.5">
                                {new Date(review.created_at).toLocaleDateString('vi-VN')}
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center gap-2">
                            <div className="flex items-center gap-0.5 text-amber-400">
                              {Array.from({ length: 5 }).map((_, i) => (
                                <Star
                                  key={i}
                                  className={`w-3.5 h-3.5 ${
                                    i < review.so_sao ? 'fill-current' : 'text-slate-200'
                                  }`}
                                />
                              ))}
                            </div>

                            {isOwner && (
                              <button
                                type="button"
                                onClick={() => handleOpenEditReviewModal(review)}
                                className="p-1 text-slate-400 hover:text-brand rounded-lg hover:bg-surface-muted transition cursor-pointer"
                                title="Sửa đánh giá"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                            )}

                            {canDelete && (
                              <button
                                type="button"
                                onClick={() => handleDeleteReview(review.id)}
                                className="p-1 text-slate-400 hover:text-red-500 rounded-lg hover:bg-red-50 transition cursor-pointer"
                                title="Xóa đánh giá"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </div>
                        <p className="text-sm text-ink leading-relaxed">
                          {review.noi_dung}
                        </p>

                        {Array.isArray(review.hinh_anhs) && review.hinh_anhs.length > 0 && (
                          <div className="flex flex-wrap gap-2 pt-1">
                            {review.hinh_anhs.map((imgUrl, imgIdx) => (
                              <a
                                key={imgIdx}
                                href={imgUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="w-16 h-16 rounded-xl overflow-hidden border border-slate-200 hover:ring-2 hover:ring-brand transition shrink-0"
                              >
                                <img
                                  src={imgUrl}
                                  alt={`Ảnh đánh giá ${imgIdx + 1}`}
                                  className="w-full h-full object-cover"
                                />
                              </a>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="text-center py-6 text-ink-muted text-xs">
                  {reviewFilter === '5star'
                    ? 'Chưa có đánh giá 5 sao nào cho địa điểm này.'
                    : 'Chưa có nhận xét nào cho địa điểm này. Hãy là người đầu tiên chia sẻ trải nghiệm!'}
                </div>
              )}

              {/* Bottom Review Prompt Bar */}
              <div className="p-4 rounded-xl bg-surface-soft flex flex-col sm:flex-row items-center justify-between gap-3">
                <p className="text-xs text-ink font-medium">
                  Bạn đã từng đặt chân đến {destination.ten_dia_diem}? Chia sẻ trải nghiệm để giúp cộng đồng nhé!
                </p>
                <button
                  type="button"
                  onClick={handleOpenReviewModal}
                  className="px-5 py-2 rounded-full bg-brand hover:bg-brand-hover text-white text-xs font-bold shrink-0 transition cursor-pointer shadow-xs"
                >
                  {user ? 'Viết đánh giá' : 'Đăng nhập ngay'}
                </button>
              </div>
            </div>
          </div>

          {/* RIGHT COLUMN: STICKY ACTION CARD & UTILITIES (5 Cols) */}
          <div className="lg:col-span-5 space-y-6 lg:sticky lg:top-20">
            <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-md space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-ink-muted">
                    CHI PHÍ THAM QUAN
                  </p>
                  <p className="text-2xl sm:text-3xl font-bold text-brand mt-0.5">
                    {formattedPrice}
                    <span className="text-xs font-normal text-ink-muted"> / khách</span>
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleToggleFavorite}
                  className={`w-11 h-11 rounded-full flex items-center justify-center transition cursor-pointer ${
                    isFavorite
                      ? 'bg-rose-50 text-rose-500 ring-1 ring-rose-200'
                      : 'bg-surface-soft text-ink-muted hover:text-rose-500 border border-slate-200/70'
                  }`}
                  title={isFavorite ? 'Bỏ yêu thích' : 'Lưu yêu thích'}
                >
                  <Heart className={`w-5 h-5 ${isFavorite ? 'fill-current' : ''}`} />
                </button>
              </div>

              <div className="space-y-2.5">
                <Link
                  to={`/map?destinationId=${destination.id}`}
                  className="w-full h-11 px-4 rounded-full bg-white hover:bg-surface-soft border border-brand/30 text-brand text-sm font-semibold flex items-center justify-center gap-2 transition"
                >
                  <MapIcon className="w-4 h-4" />
                  <span>Xem trên bản đồ tương tác</span>
                </Link>

                <Link
                  to={`/weather${
                    destination.tinh_thanh?.ten_tinh_thanh
                      ? `?city=${encodeURIComponent(destination.tinh_thanh.ten_tinh_thanh)}`
                      : ''
                  }`}
                  className="w-full h-11 px-4 rounded-full bg-white hover:bg-surface-soft border border-brand/30 text-brand text-sm font-semibold flex items-center justify-center gap-2 transition"
                >
                  <CloudSun className="w-4 h-4" />
                  <span>Xem thời tiết hôm nay</span>
                </Link>

                <button
                  type="button"
                  onClick={handleOpenReviewModal}
                  className="w-full h-12 px-4 rounded-full bg-accent hover:bg-amber-400 text-accent-ink text-sm font-bold shadow-md shadow-amber-400/25 flex items-center justify-center gap-2 transition cursor-pointer"
                >
                  <MessageSquarePlus className="w-4 h-4" />
                  <span>{user ? 'Viết đánh giá' : 'Đăng nhập để đánh giá'}</span>
                </button>
              </div>

              {!user && (
                <p className="text-[11px] text-ink-muted leading-relaxed text-center">
                  Bạn đang ở chế độ <strong>Khách vãng lai</strong>. Đăng nhập hoặc đăng ký tài khoản TripMate để gửi đánh giá, lưu lịch trình và mở khóa bản đồ AI.
                </p>
              )}

              {/* Mẹo du lịch hữu ích (theo thời tiết thực tế & thông tin địa điểm) */}
              <div className="p-3.5 rounded-xl bg-surface-soft space-y-1">
                <p className="text-xs font-bold text-ink flex items-center gap-1.5">
                  <Lightbulb className="w-3.5 h-3.5 text-amber-600" />
                  <span>Mẹo du lịch hữu ích</span>
                </p>
                <p className="text-[11px] text-ink-muted leading-relaxed">
                  {placeWeather
                    ? placeWeather.mo_ta?.toLowerCase().includes('mưa')
                      ? `Thời tiết hiện tại đang có mưa (${placeWeather.nhiet_do}°C). Bạn nên mang theo ô hoặc áo mưa mỏng khi tham quan ${destination.ten_dia_diem}.`
                      : Number(placeWeather.nhiet_do) >= 31
                      ? `Trời khá nắng (${placeWeather.nhiet_do}°C). Nên mang kem chống nắng, mũ và ưu tiên tham quan vào sáng sớm hoặc chiều mát.`
                      : `Thời tiết tại ${destination.tinh_thanh?.ten_tinh_thanh || destination.ten_dia_diem} đang rất dễ chịu (${placeWeather.nhiet_do}°C, ${placeWeather.mo_ta?.toLowerCase()}), rất thuận lợi để tham quan và chụp ảnh.`
                    : destination.gio_mo_cua && destination.gio_dong_cua
                    ? `Khung giờ mở cửa: ${destination.gio_mo_cua} - ${destination.gio_dong_cua}. Hãy kiểm tra dự báo thời tiết trước khi khởi hành để có trải nghiệm trọn vẹn nhất.`
                    : `Kiểm tra dự báo thời tiết tại ${destination.tinh_thanh?.ten_tinh_thanh || 'địa điểm này'} và tối ưu lộ trình di chuyển trên bản đồ trước khi khởi hành.`}
                </p>
              </div>

              {/* Mini Interactive Leaflet Map Preview */}
              <div className="pt-1 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-ink-muted flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-brand" />
                    <span>Vị trí thực tế</span>
                  </span>
                  <Link
                    to={`/map?destinationId=${destination.id}`}
                    className="font-bold text-brand hover:underline"
                  >
                    Xem toàn màn hình →
                  </Link>
                </div>

                {destination.vi_do && destination.kinh_do ? (
                  <div className="relative h-44 rounded-xl overflow-hidden border border-slate-200 z-0">
                    <MapContainer
                      center={[Number(destination.vi_do), Number(destination.kinh_do)]}
                      zoom={14}
                      scrollWheelZoom={false}
                      className="w-full h-full"
                    >
                      <TileLayer
                        attribution="&copy; OpenStreetMap"
                        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                      />
                      <Marker
                        position={[Number(destination.vi_do), Number(destination.kinh_do)]}
                        icon={createPlacePinIcon()}
                      >
                        <Popup>
                          <div className="text-xs font-semibold">{destination.ten_dia_diem}</div>
                        </Popup>
                      </Marker>
                    </MapContainer>
                    <a
                      href={`https://www.google.com/maps/search/?api=1&query=${destination.vi_do},${destination.kinh_do}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="absolute bottom-2 right-2 z-[400] px-2.5 py-1 rounded-full bg-white/95 hover:bg-white shadow-md text-brand text-[10px] font-bold transition"
                    >
                      Chỉ đường (Google Maps) ↗
                    </a>
                  </div>
                ) : (
                  <Link
                    to="/map"
                    className="block relative h-32 rounded-xl overflow-hidden bg-surface-soft border border-slate-200/70 flex items-center justify-center text-xs font-semibold text-brand hover:bg-surface-muted transition"
                  >
                    Mở trên bản đồ tương tác →
                  </Link>
                )}
              </div>
            </div>

            {/* Nearby Destinations */}
            {nearbyDestinations.length > 0 && (
              <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-xs space-y-3">
                <h3 className="text-sm font-bold text-ink">Địa điểm lân cận cùng tỉnh</h3>
                <div className="space-y-2">
                  {nearbyDestinations.map((near) => (
                    <Link
                      key={near.id}
                      to={`/destinations/${near.id}`}
                      className="flex items-center gap-3 p-2 rounded-xl hover:bg-surface-soft transition group"
                    >
                      <img
                        src={near.anh_dai_dien || DEFAULT_DEST_IMAGE}
                        alt={near.ten_dia_diem}
                        onError={handleImgFallback}
                        className="w-14 h-14 rounded-xl object-cover shrink-0"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-bold text-ink truncate group-hover:text-brand transition">
                          {near.ten_dia_diem}
                        </p>
                        <p className="text-[11px] text-amber-500 font-medium flex items-center gap-1 mt-0.5">
                          <Star className="w-3 h-3 fill-current" />
                          <span>{near.so_danh_gia > 0 && near.diem_danh_gia_tb ? near.diem_danh_gia_tb : 'Mới'}</span>
                          <span className="text-ink-muted">
                            · {near.gia_tham_quan > 0 ? `${Number(near.gia_tham_quan).toLocaleString('vi-VN')} đ` : 'Miễn phí'}
                          </span>
                        </p>
                      </div>
                    </Link>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* ======================================================== */}
      {/* MODAL ĐÁNH GIÁ ĐỊA ĐIỂM 1–5 SAO (PB10 - UI_16) */}
      {/* ======================================================== */}
      {showReviewModal && (
        <div className="fixed inset-0 z-50 bg-ink/55 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-lg w-full overflow-hidden shadow-2xl border border-slate-100 animate-in fade-in zoom-in-95 duration-150">
            {/* Top gradient accent bar matching Stitch UI_16 */}
            <div className="h-1.5 w-full bg-gradient-to-r from-brand via-brand-light to-accent" />

            <div className="flex items-start justify-between px-6 sm:px-7 pt-5 pb-4 border-b border-slate-100">
              <div className="space-y-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-surface-tint text-brand text-[11px] font-bold">
                    <CheckCircle2 className="w-3 h-3" />
                    <span>Đánh giá thực tế</span>
                  </span>
                  {destination.tinh_thanh?.ten_tinh_thanh && (
                    <span className="text-xs text-ink-muted">
                      • {destination.tinh_thanh.ten_tinh_thanh}
                    </span>
                  )}
                </div>
                <h3 className="text-xl font-extrabold text-ink">
                  {editingReviewId ? 'Chỉnh sửa đánh giá' : 'Đánh giá của bạn'}
                </h3>
                <p className="text-xs text-ink-muted flex items-center gap-1 truncate max-w-xs sm:max-w-sm">
                  <MapPin className="w-3.5 h-3.5 text-brand shrink-0" />
                  <span className="truncate">{destination.ten_dia_diem}</span>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowReviewModal(false)}
                className="w-9 h-9 rounded-full bg-surface-soft text-ink-muted hover:text-ink hover:bg-surface-muted transition flex items-center justify-center cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmitReview}>
              <div className="px-6 sm:px-7 py-5 space-y-5">
                {reviewError && (
                  <div className="p-3 rounded-2xl bg-red-50 border border-red-200 text-red-700 text-xs font-medium">
                    {reviewError}
                  </div>
                )}

                {/* Chọn 1-5 sao */}
                <div className="text-center py-4 px-4 rounded-2xl bg-surface-soft">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-ink-muted mb-3">
                    Chất lượng trải nghiệm tổng thể
                  </p>
                  <div className="flex items-center justify-center gap-2">
                    {[1, 2, 3, 4, 5].map((star) => {
                      const active = star <= (hoverStars || reviewStars);
                      return (
                        <button
                          key={star}
                          type="button"
                          onMouseEnter={() => setHoverStars(star)}
                          onMouseLeave={() => setHoverStars(0)}
                          onClick={() => setReviewStars(star)}
                          className="p-1.5 transition-transform hover:scale-110 focus:outline-none cursor-pointer"
                        >
                          <Star
                            className={`w-9 h-9 transition-colors ${
                              active
                                ? 'fill-amber-400 text-amber-400 drop-shadow-sm'
                                : 'text-slate-300'
                            }`}
                          />
                        </button>
                      );
                    })}
                  </div>
                  <div className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-accent-soft/70 text-accent-ink text-xs font-bold mt-2.5">
                    <span className="w-2 h-2 rounded-full bg-accent" />
                    <span>
                      {
                        {
                          1: 'Rất không hài lòng (1/5)',
                          2: 'Chưa như mong đợi (2/5)',
                          3: 'Bình thường (3/5)',
                          4: 'Khá hài lòng (4/5)',
                          5: 'Tuyệt vời (5/5)',
                        }[hoverStars || reviewStars]
                      }
                    </span>
                  </div>
                </div>

                {/* Nội dung nhận xét */}
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="block text-xs font-bold text-ink">
                      Nội dung đánh giá <span className="text-red-500">*</span>
                    </label>
                    <span className="text-[11px] text-ink-muted">
                      {reviewContent.length}/500 ký tự
                    </span>
                  </div>
                  <textarea
                    rows="4"
                    maxLength={500}
                    required
                    value={reviewContent}
                    onChange={(e) => setReviewContent(e.target.value)}
                    placeholder="Viết đánh giá của bạn..."
                    className="w-full px-4 py-3 bg-surface-soft border border-transparent rounded-2xl text-sm text-ink placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand/20 focus:border-brand transition"
                  />
                </div>

                {/* Hình ảnh thực tế đính kèm (tối đa 5 ảnh) */}
                <div>
                  <p className="text-xs font-bold text-ink mb-2">
                    Hình ảnh thực tế đính kèm ({reviewImages.length}/5)
                  </p>
                  <div className="flex flex-wrap items-center gap-2.5">
                    {reviewImages.map((item, idx) => (
                      <div
                        key={idx}
                        className="relative w-16 h-16 rounded-xl overflow-hidden border border-slate-200 group shrink-0"
                      >
                        <img
                          src={item.preview}
                          alt={`Ảnh ${idx + 1}`}
                          className="w-full h-full object-cover"
                        />
                        <button
                          type="button"
                          onClick={() => handleRemoveReviewImage(idx)}
                          className="absolute top-1 right-1 w-5 h-5 rounded-full bg-ink/75 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition cursor-pointer"
                          title="Xóa ảnh"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                    ))}

                    {reviewImages.length < 5 && (
                      <label className="w-16 h-16 rounded-xl bg-surface-soft hover:bg-surface-muted border border-dashed border-slate-300 text-ink-muted hover:text-brand flex flex-col items-center justify-center gap-1 cursor-pointer transition shrink-0">
                        <ImagePlus className="w-4 h-4" />
                        <span className="text-[10px] font-semibold">Thêm ảnh</span>
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          multiple
                          onChange={handleSelectReviewImages}
                          className="hidden"
                        />
                      </label>
                    )}
                  </div>
                </div>
              </div>

              {/* Action buttons */}
              <div className="bg-surface-soft px-6 sm:px-7 py-4 flex items-center justify-between gap-3 border-t border-slate-100">
                <div>
                  {(() => {
                    const myReview = user
                      ? (destination.danh_gia_danh_sach || []).find(
                          (r) => (r.nguoi_danh_gia?.id || r.tai_khoan?.id)?.toString() === user.id?.toString()
                        )
                      : null;
                    return myReview ? (
                      <button
                        type="button"
                        onClick={async () => {
                          await handleDeleteReview(myReview.id);
                          setShowReviewModal(false);
                        }}
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-danger hover:underline cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Xóa đánh giá</span>
                      </button>
                    ) : null;
                  })()}
                </div>

                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    disabled={submittingReview}
                    onClick={() => setShowReviewModal(false)}
                    className="py-2.5 px-6 rounded-full bg-white border border-slate-200 text-ink text-xs sm:text-sm font-semibold hover:bg-slate-50 transition cursor-pointer"
                  >
                    Hủy
                  </button>
                  <button
                    type="submit"
                    disabled={submittingReview}
                    className="py-2.5 px-7 rounded-full bg-brand hover:bg-brand-hover text-white text-xs sm:text-sm font-semibold shadow-lg shadow-brand/25 disabled:opacity-50 transition flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <span>
                      {submittingReview
                        ? 'Đang gửi...'
                        : editingReviewId
                        ? 'Lưu thay đổi'
                        : 'Gửi đánh giá'}
                    </span>
                    <Send className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Lightbox Gallery Modal */}
      {showGalleryModal && allImages.length > 0 && (
        <div
          className="fixed inset-0 z-50 bg-ink/90 backdrop-blur-sm flex flex-col justify-between p-4 sm:p-6"
          onClick={() => setShowGalleryModal(false)}
        >
          <div
            className="flex items-center justify-between text-white"
            onClick={(e) => e.stopPropagation()}
          >
            <div>
              <h3 className="text-sm sm:text-base font-bold">{destination.ten_dia_diem}</h3>
              <p className="text-xs text-white/70">
                Ảnh {activeImageIndex + 1} / {allImages.length}
                {allImageItems[activeImageIndex]?.mo_ta
                  ? ` • ${allImageItems[activeImageIndex].mo_ta}`
                  : ''}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowGalleryModal(false)}
              className="w-9 h-9 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center text-white transition cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div
            className="relative flex-1 flex items-center justify-center my-4 min-h-0"
            onClick={(e) => e.stopPropagation()}
          >
            {allImages.length >= 2 && (
              <button
                type="button"
                aria-label="Ảnh trước"
                onClick={() =>
                  setActiveImageIndex((prev) => (prev - 1 + allImages.length) % allImages.length)
                }
                className="absolute left-2 sm:left-6 w-10 h-10 rounded-full bg-white/15 hover:bg-white/30 text-white flex items-center justify-center transition cursor-pointer"
              >
                <ChevronLeft className="w-6 h-6" />
              </button>
            )}
            <img
              src={allImages[activeImageIndex] || destination.anh_dai_dien || DEFAULT_DEST_IMAGE}
              alt={`${destination.ten_dia_diem} ${activeImageIndex + 1}`}
              onError={handleImgFallback}
              className="max-h-full max-w-full rounded-2xl object-contain shadow-2xl"
            />
            {allImages.length >= 2 && (
              <button
                type="button"
                aria-label="Ảnh tiếp theo"
                onClick={() =>
                  setActiveImageIndex((prev) => (prev + 1) % allImages.length)
                }
                className="absolute right-2 sm:right-6 w-10 h-10 rounded-full bg-white/15 hover:bg-white/30 text-white flex items-center justify-center transition cursor-pointer"
              >
                <ChevronRight className="w-6 h-6" />
              </button>
            )}
          </div>

          {allImages.length >= 2 && (
            <div
              className="flex items-center justify-center gap-2 overflow-x-auto py-1"
              onClick={(e) => e.stopPropagation()}
            >
              {allImages.map((img, idx) => (
                <button
                  type="button"
                  key={idx}
                  onClick={() => setActiveImageIndex(idx)}
                  className={`w-16 h-12 rounded-lg overflow-hidden shrink-0 transition cursor-pointer ${
                    activeImageIndex === idx
                      ? 'ring-2 ring-brand opacity-100 scale-105'
                      : 'opacity-55 hover:opacity-90'
                  }`}
                >
                  <img
                    src={img}
                    alt={`${destination.ten_dia_diem} ${idx + 1}`}
                    onError={handleImgFallback}
                    className="w-full h-full object-cover"
                  />
                </button>
              ))}
            </div>
          )}
        </div>
      )}
      <ConfirmModal
        isOpen={Boolean(deletingReviewId)}
        title="Xác nhận xóa đánh giá"
        message="Bạn có chắc chắn muốn xóa đánh giá này? Hành động này không thể hoàn tác."
        confirmLabel="Xóa đánh giá"
        loading={isDeletingReview}
        onClose={() => setDeletingReviewId(null)}
        onConfirm={handleConfirmDeleteReview}
      />
    </div>
  );
}
