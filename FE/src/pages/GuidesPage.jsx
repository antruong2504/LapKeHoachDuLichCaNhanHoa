import React, { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import guideService from '../services/guideService';
import tripService from '../services/tripService';
import chatService from '../services/chatService';
import ConfirmModal from '../components/ConfirmModal';
import { toast } from '../utils/toast';
import {
  BookOpen,
  PenSquare,
  Search,
  MessageCircle,
  Share2,
  Calendar,
  X,
  ImagePlus,
  Send,
  Trash2,
  CheckCircle2,
  AlertCircle,
  Loader2,
  User,
  Clock,
  Link2,
  Check,
  MapPin,
  Wallet,
  Utensils,
  Camera,
  Users
} from 'lucide-react';

export default function GuidesPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { user } = useAuth();

  const [guides, setGuides] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [error, setError] = useState('');

  // Modal Viết cẩm nang mới (E2E UI_23)
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [createForm, setCreateForm] = useState({
    tieu_de: '',
    mo_ta_ngan: '',
    noi_dung: '',
    anh_dai_dien: '',
    lich_trinh_id: '',
  });
  const [myTrips, setMyTrips] = useState([]);
  const [uploadedImages, setUploadedImages] = useState([]); // [{ id, url }]
  const [uploadingImage, setUploadingImage] = useState(false);
  const [submittingGuide, setSubmittingGuide] = useState(false);
  const [createError, setCreateError] = useState('');
  const [toastMsg, setToastMsg] = useState('');

  // Modal Chi tiết & Bình luận cẩm nang
  const [selectedGuide, setSelectedGuide] = useState(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [commentText, setCommentText] = useState('');
  const [submittingComment, setSubmittingComment] = useState(false);
  const [leftTab, setLeftTab] = useState('all'); // 'all' | 'mine' | 'popular'
  const [shareMessage, setShareMessage] = useState('');
  const [copiedGuideLink, setCopiedGuideLink] = useState(false);
  const [showShareGroupModal, setShowShareGroupModal] = useState(false);
  const [myChatGroups, setMyChatGroups] = useState([]);
  const [loadingChatGroups, setLoadingChatGroups] = useState(false);
  const [sendingToGroupId, setSendingToGroupId] = useState(null);

  const showToast = (msg) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(''), 4000);
  };

  // Tải danh sách cẩm nang
  const fetchGuides = async (keyword = '') => {
    setLoading(true);
    setError('');
    try {
      const res = await guideService.getGuides(keyword ? { search: keyword } : {});
      if (res.success && Array.isArray(res.data)) {
        setGuides(res.data);
        if (res.data.length > 0) {
          const targetId = searchParams.get('id');
          const matched = targetId
            ? res.data.find((g) => g.id?.toString() === targetId.toString())
            : null;
          handleOpenDetail((matched || res.data[0]).id);
        } else {
          setSelectedGuide(null);
        }
      }
    } catch (err) {
      setError(err.message || 'Không thể tải danh sách cẩm nang du lịch.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchGuides();
  }, []);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    fetchGuides(searchTerm);
  };

  // Mở modal Viết cẩm nang mới
  const handleOpenCreateModal = async () => {
    if (!user) {
      navigate('/login');
      return;
    }
    setCreateForm({ tieu_de: '', mo_ta_ngan: '', noi_dung: '', anh_dai_dien: '', lich_trinh_id: '' });
    setUploadedImages([]);
    setCreateError('');
    setShowCreateModal(true);

    if (myTrips.length === 0) {
      try {
        const res = await tripService.getMyTrips();
        if (res.success && Array.isArray(res.data)) {
          setMyTrips(res.data);
        }
      } catch (_) {}
    }
  };

  const handleSelectTripForGuide = (tripId) => {
    const trip = myTrips.find((t) => t.id?.toString() === tripId);
    setCreateForm((prev) => {
      if (!trip) return { ...prev, lich_trinh_id: '' };
      const provinceName = trip.tinh_thanh?.ten_tinh_thanh || '';
      const totalDays = trip.ngays?.length || 0;
      const defaultTitle = prev.tieu_de || `Cẩm nang du lịch ${trip.ten_lich_trinh || provinceName}`.trim();
      const defaultSummary =
        prev.mo_ta_ngan ||
        `Chia sẻ kinh nghiệm chuyến đi ${provinceName}${totalDays > 0 ? ` ${totalDays} ngày ${Math.max(0, totalDays - 1)} đêm` : ''} thực tế.`;
      return {
        ...prev,
        lich_trinh_id: tripId,
        tieu_de: defaultTitle,
        mo_ta_ngan: defaultSummary,
      };
    });
  };

  // Upload ảnh cẩm nang (lưu cam_nang_hinh_anhs)
  const handleFileUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadingImage(true);
    setCreateError('');
    try {
      const formData = new FormData();
      formData.append('image', file);
      const res = await guideService.uploadImage(formData);
      if (res.success && res.data?.id && res.data?.url) {
        const newImg = { id: res.data.id, url: res.data.url };
        setUploadedImages((prev) => [...prev, newImg]);
        if (!createForm.anh_dai_dien) {
          setCreateForm((prev) => ({ ...prev, anh_dai_dien: res.data.url }));
        }
      } else {
        throw new Error(res.message || 'Tải ảnh thất bại');
      }
    } catch (err) {
      setCreateError(err.message || 'Lỗi khi tải lên hình ảnh.');
    } finally {
      setUploadingImage(false);
      e.target.value = '';
    }
  };

  // Đăng cẩm nang mới
  const handleCreateGuide = async (e) => {
    e.preventDefault();
    setCreateError('');

    if (!createForm.tieu_de.trim() || !createForm.noi_dung.trim()) {
      setCreateError('Vui lòng nhập đầy đủ tiêu đề và nội dung cẩm nang.');
      return;
    }

    setSubmittingGuide(true);
    try {
      const payload = {
        tieu_de: createForm.tieu_de.trim(),
        mo_ta_ngan: createForm.mo_ta_ngan.trim(),
        noi_dung: createForm.noi_dung.trim(),
        anh_dai_dien: createForm.anh_dai_dien.trim() || uploadedImages[0]?.url || '',
        hinh_anh_ids: uploadedImages.map((img) => img.id),
        ...(createForm.lich_trinh_id ? { lich_trinh_id: createForm.lich_trinh_id } : {}),
      };

      const res = await guideService.createGuide(payload);
      if (res.success && res.data) {
        setGuides((prev) => [res.data, ...prev]);
        setShowCreateModal(false);
        showToast('Đăng bài viết cẩm nang mới thành công!');
      } else {
        throw new Error(res.message || 'Không thể đăng cẩm nang');
      }
    } catch (err) {
      setCreateError(err.message || 'Có lỗi xảy ra khi đăng cẩm nang.');
    } finally {
      setSubmittingGuide(false);
    }
  };

  // Mở chi tiết cẩm nang
  const handleOpenDetail = async (guideId) => {
    setLoadingDetail(true);
    setSelectedGuide({ id: guideId });
    setCommentText('');
    try {
      const res = await guideService.getGuideById(guideId);
      if (res.success && res.data) {
        setSelectedGuide(res.data);
        setShareMessage(`Mình vừa chia sẻ cẩm nang "${res.data.tieu_de}" trên TripMate`);
      }
    } catch (err) {
      toast.error(err.message || 'Không thể tải chi tiết cẩm nang.');
      setSelectedGuide(null);
    } finally {
      setLoadingDetail(false);
    }
  };

  // Gửi bình luận cẩm nang
  const handleSubmitComment = async (e) => {
    e.preventDefault();
    if (!user) {
      navigate('/login');
      return;
    }
    if (!commentText.trim() || !selectedGuide) return;

    setSubmittingComment(true);
    try {
      const res = await guideService.addComment(selectedGuide.id, commentText.trim());
      if (res.success && res.data) {
        const newComment = res.data;
        setSelectedGuide((prev) => ({
          ...prev,
          so_binh_luan: (prev.so_binh_luan || 0) + 1,
          binh_luans: [newComment, ...(prev.binh_luans || [])],
        }));
        setGuides((prev) =>
          prev.map((g) =>
            g.id === selectedGuide.id ? { ...g, so_binh_luan: (g.so_binh_luan || 0) + 1 } : g
          )
        );
        setCommentText('');
      }
    } catch (err) {
      toast.error(err.message || 'Không thể gửi bình luận.');
    } finally {
      setSubmittingComment(false);
    }
  };

  const recordGuideShare = async (guideId) => {
    if (!user) return;
    try {
      const res = await guideService.shareGuide(guideId);
      if (res.success && res.data) {
        setSelectedGuide((prev) =>
          prev && prev.id === guideId ? { ...prev, so_chia_se: res.data.so_chia_se } : prev
        );
        setGuides((prev) =>
          prev.map((g) => (g.id === guideId ? { ...g, so_chia_se: res.data.so_chia_se } : g))
        );
      }
    } catch (_) {}
  };

  const handleCopyShareLink = async () => {
    if (!selectedGuide) return;
    const shareUrl = `${window.location.origin}/guides?id=${selectedGuide.id}`;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedGuideLink(true);
      setTimeout(() => setCopiedGuideLink(false), 2000);
      await recordGuideShare(selectedGuide.id);
      showToast('Đã sao chép đường dẫn cẩm nang!');
    } catch (_) {
      showToast('Không thể truy cập clipboard.');
    }
  };

  const handleOpenShareGroupModal = async () => {
    if (!selectedGuide) return;
    if (!user) {
      navigate('/login', { state: { from: `/guides?id=${selectedGuide.id}` } });
      return;
    }
    setShowShareGroupModal(true);
    setLoadingChatGroups(true);
    try {
      const res = await chatService.getMyGroups();
      if (res.success && Array.isArray(res.data)) {
        setMyChatGroups(res.data);
      }
    } catch (_) {
      showToast('Không thể tải danh sách nhóm trò chuyện.');
    } finally {
      setLoadingChatGroups(false);
    }
  };

  const handleSendGuideToGroup = async (group) => {
    if (!selectedGuide || !group) return;
    setSendingToGroupId(group.id);
    try {
      const caption = shareMessage.trim() || `Chia sẻ cẩm nang: ${selectedGuide.tieu_de}`;
      await chatService.sendMessageRest(group.id, {
        noi_dung: caption,
        loai_tin_nhan: 'cam_nang',
        tep_dinh_kem: {
          id: selectedGuide.id,
          ten: selectedGuide.tieu_de,
          subtitle: selectedGuide.tinh_thanh?.ten_tinh_thanh
            ? `Cẩm nang • ${selectedGuide.tinh_thanh.ten_tinh_thanh}`
            : 'Cẩm nang du lịch TripMate',
          anh_dai_dien: selectedGuide.anh_dai_dien || '',
        },
      });
      await recordGuideShare(selectedGuide.id);
      setShowShareGroupModal(false);
      showToast(`Đã gửi thẻ cẩm nang vào nhóm "${group.ten_nhom}"!`);
    } catch (err) {
      showToast(err.message || 'Không thể gửi vào nhóm trò chuyện.');
    } finally {
      setSendingToGroupId(null);
    }
  };

  const [deletingGuideId, setDeletingGuideId] = useState(null);
  const [isDeletingGuide, setIsDeletingGuide] = useState(false);

  // Xóa cẩm nang
  const handleDeleteGuide = (guideId) => {
    setDeletingGuideId(guideId);
  };

  const handleConfirmDeleteGuide = async () => {
    if (!deletingGuideId) return;
    setIsDeletingGuide(true);
    try {
      const res = await guideService.deleteGuide(deletingGuideId);
      if (res.success) {
        setGuides((prev) => prev.filter((g) => g.id !== deletingGuideId));
        setSelectedGuide(null);
        setDeletingGuideId(null);
        showToast('Đã xóa bài viết cẩm nang.');
      }
    } catch (err) {
      toast.error(err.message || 'Không thể xóa bài viết.');
    } finally {
      setIsDeletingGuide(false);
    }
  };

  return (
    <div className="min-h-screen bg-surface py-8 px-4 sm:px-6 lg:px-8">
      <div className="max-w-7xl mx-auto">
        {/* Toast notification */}
        {toastMsg && (
          <div className="fixed bottom-6 right-6 z-50 bg-brand text-white px-5 py-3 rounded-full shadow-xl flex items-center gap-2.5 text-sm font-semibold animate-in fade-in slide-in-from-bottom-4">
            <CheckCircle2 className="w-5 h-5 shrink-0" />
            <span>{toastMsg}</span>
          </div>
        )}

        {/* Breadcrumb */}
        <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
          <div className="flex items-center gap-2 text-xs text-slate-400">
            <span>Cẩm nang của tôi</span>
            <span>›</span>
            <span className="font-semibold text-ink">Chia sẻ cộng đồng</span>
          </div>
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-surface-soft text-brand text-[11px] font-semibold">
            <span className="w-2 h-2 rounded-full bg-brand" />
            {guides.length} cẩm nang sẵn sàng chia sẻ
          </span>
        </div>

        {/* Header & Nút Viết cẩm nang mới (UI_23) */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-ink tracking-tight">
              Chia Sẻ Cẩm Nang Du Lịch
            </h1>
            <p className="mt-1 text-ink-muted text-xs sm:text-sm">
              Lan tỏa kinh nghiệm du lịch quý giá và truyền cảm hứng xê dịch đến cộng đồng TripMate.
            </p>
          </div>

          <button
            type="button"
            onClick={handleOpenCreateModal}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-brand hover:bg-brand-hover text-white text-xs sm:text-sm font-bold shadow-sm transition self-start md:self-auto cursor-pointer"
          >
            <PenSquare className="w-4 h-4" />
            <span>Viết cẩm nang mới</span>
          </button>
        </div>

        {/* Pill Search Bar */}
        <form
          onSubmit={handleSearchSubmit}
          className="bg-white rounded-full border border-slate-200 shadow-xs p-1.5 mb-7 flex items-center gap-2"
        >
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Tìm kiếm cẩm nang, điểm đến, tác giả..."
              className="w-full pl-10 pr-4 py-2 text-sm bg-transparent focus:outline-none placeholder:text-slate-400"
            />
          </div>
          <button
            type="submit"
            className="px-5 py-2 rounded-full bg-brand hover:bg-brand-hover text-white text-xs sm:text-sm font-bold transition cursor-pointer"
          >
            Tìm kiếm
          </button>
        </form>

        {/* Loading / Error */}
        {loading && (
          <div className="py-20 text-center">
            <Loader2 className="w-9 h-9 text-brand animate-spin mx-auto mb-3" />
            <p className="text-sm font-medium text-ink-muted">Đang tải cẩm nang cộng đồng...</p>
          </div>
        )}

        {error && (
          <div className="p-4 rounded-2xl bg-red-50 border border-red-200 text-red-700 text-sm flex items-center gap-2 mb-6">
            <AlertCircle className="w-5 h-5 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* 2-Column Layout (Stitch UI_23: Left Guide List + Right Live Preview) */}
        {!loading && !error && guides.length === 0 ? (
          <div className="bg-white rounded-3xl border border-dashed border-slate-300 p-12 text-center max-w-lg mx-auto">
            <BookOpen className="w-12 h-12 text-slate-300 mx-auto mb-3" />
            <h3 className="text-lg font-bold text-ink">Chưa có cẩm nang nào</h3>
            <p className="text-xs sm:text-sm text-ink-muted mt-1 mb-5">
              Hãy là người đầu tiên chia sẻ kinh nghiệm du lịch hữu ích tới cộng đồng TripMate!
            </p>
            <button
              type="button"
              onClick={handleOpenCreateModal}
              className="px-6 py-2.5 rounded-full bg-brand hover:bg-brand-hover text-white text-xs font-bold transition cursor-pointer"
            >
              Viết cẩm nang mới
            </button>
          </div>
        ) : !loading && !error && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-start">
            {/* Cột trái (5/12): Danh sách chọn cẩm nang */}
            <div className="lg:col-span-5 space-y-4">
              <div className="flex items-center justify-between px-1">
                <h2 className="text-sm font-extrabold text-ink flex items-center gap-2">
                  <BookOpen className="w-4 h-4 text-brand" />
                  <span>Chọn cẩm nang</span>
                </h2>
                <span className="text-xs text-ink-muted">Chọn 1 để xem trước</span>
              </div>

              {/* Tab lọc nhanh theo Stitch UI_23 */}
              <div className="flex flex-wrap items-center gap-2 px-1">
                {[
                  { id: 'all', label: `Tất cả (${guides.length})` },
                  ...(user
                    ? [
                        {
                          id: 'mine',
                          label: `Của tôi (${guides.filter((g) => g.tac_gia_id?.toString() === user.id?.toString()).length})`,
                        },
                      ]
                    : []),
                  { id: 'popular', label: 'Phổ biến' },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setLeftTab(tab.id)}
                    className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition cursor-pointer ${
                      leftTab === tab.id
                        ? 'bg-brand text-white shadow-2xs'
                        : 'bg-white border border-slate-200 text-ink-muted hover:border-brand/40'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              <div className="space-y-3">
                {(() => {
                  const displayedGuides =
                    leftTab === 'mine' && user
                      ? guides.filter((g) => g.tac_gia_id?.toString() === user.id?.toString())
                      : leftTab === 'popular'
                      ? [...guides].sort(
                          (a, b) =>
                            (b.so_chia_se || 0) +
                            (b.so_binh_luan || 0) -
                            ((a.so_chia_se || 0) + (a.so_binh_luan || 0))
                        )
                      : guides;

                  if (displayedGuides.length === 0) {
                    return (
                      <div className="p-8 rounded-3xl bg-white border border-dashed border-slate-200 text-center space-y-2">
                        <BookOpen className="w-8 h-8 text-slate-300 mx-auto" />
                        <p className="text-xs font-semibold text-ink">Bạn chưa có bài cẩm nang nào</p>
                        <p className="text-[11px] text-ink-muted">
                          Bấm "Viết cẩm nang mới" ở góc trên để chia sẻ trải nghiệm đầu tiên nhé.
                        </p>
                      </div>
                    );
                  }

                  return displayedGuides.map((guide) => {
                  const isSelected = selectedGuide?.id?.toString() === guide.id?.toString();
                  return (
                    <article
                      key={guide.id}
                      role="button"
                      tabIndex={0}
                      onClick={() => handleOpenDetail(guide.id)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          handleOpenDetail(guide.id);
                        }
                      }}
                      className={`p-4 rounded-3xl bg-white transition-all cursor-pointer flex gap-3 items-start ${
                        isSelected
                          ? 'border-2 border-brand shadow-md'
                          : 'border border-slate-100 shadow-xs hover:border-brand/40 hover:shadow-md'
                      }`}
                    >
                      {/* Radio / Check indicator giống Stitch UI_23 */}
                      <span
                        className={`mt-1 w-5 h-5 rounded-full flex items-center justify-center shrink-0 transition ${
                          isSelected
                            ? 'bg-brand text-white'
                            : 'bg-slate-100 border border-slate-200 text-transparent'
                        }`}
                      >
                        <Check className="w-3 h-3" />
                      </span>

                      <div className="w-20 h-20 rounded-2xl overflow-hidden bg-surface-soft shrink-0">
                        <img
                          src={guide.anh_dai_dien || '/stitch-assets/40a7e.png'}
                          alt={guide.tieu_de}
                          loading="lazy"
                          onError={(e) => {
                            e.currentTarget.onerror = null;
                            e.currentTarget.src = '/stitch-assets/40a7e.png';
                          }}
                          className="w-full h-full object-cover"
                        />
                      </div>

                      <div className="flex-1 min-w-0">
                        <div className="flex flex-wrap items-center justify-between gap-1.5 mb-1">
                          <span className="text-[11px] font-semibold text-brand flex items-center gap-1">
                            <Calendar className="w-3 h-3" />
                            {new Date(guide.ngay_dang).toLocaleDateString('vi-VN')}
                          </span>
                          {guide.lich_trinh?.ten_tinh_thanh && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-surface-soft text-brand text-[10px] font-bold">
                              <MapPin className="w-2.5 h-2.5" />
                              {guide.lich_trinh.ten_tinh_thanh}
                              {guide.lich_trinh.so_ngay > 0 ? ` • ${guide.lich_trinh.so_ngay}N${Math.max(0, guide.lich_trinh.so_ngay - 1)}Đ` : ''}
                            </span>
                          )}
                        </div>
                        <h3 className="text-sm font-bold text-ink line-clamp-1">
                          {guide.tieu_de}
                        </h3>
                        <p className="text-xs text-ink-muted line-clamp-2 mt-1 leading-relaxed">
                          {guide.mo_ta_ngan || guide.noi_dung}
                        </p>
                        <div className="flex items-center justify-between mt-2.5 text-[11px] text-slate-400">
                          <span className="font-semibold text-ink truncate">
                            Tác giả: {guide.tac_gia?.ho_ten || 'Thành viên TripMate'}
                          </span>
                          <span className="flex items-center gap-2.5 shrink-0">
                            <span className="flex items-center gap-1">
                              <MessageCircle className="w-3 h-3 text-brand" />
                              {guide.so_binh_luan || 0}
                            </span>
                            <span className="flex items-center gap-1">
                              <Share2 className="w-3 h-3 text-amber-500" />
                              {guide.so_chia_se || 0}
                            </span>
                          </span>
                        </div>
                      </div>
                    </article>
                  );
                });
                })()}
              </div>

              <div className="bg-gradient-to-br from-surface-soft to-brand-glow/15 rounded-3xl border border-slate-200/60 p-4 text-xs text-ink-muted leading-relaxed">
                Cẩm nang được chia sẻ công khai sẽ truyền cảm hứng cho hàng nghìn du khách trên nền tảng TripMate.
              </div>
            </div>

            {/* Cột phải (7/12): Xem trước cẩm nang & Bình luận */}
            <div className="lg:col-span-7 bg-white rounded-3xl border border-slate-100 shadow-sm overflow-hidden lg:sticky lg:top-20">
              {!selectedGuide && !loadingDetail ? (
                <div className="p-14 text-center space-y-3">
                  <BookOpen className="w-12 h-12 text-slate-300 mx-auto" />
                  <h3 className="text-base font-bold text-ink">Chọn một cẩm nang ở cột bên trái</h3>
                  <p className="text-xs text-ink-muted max-w-sm mx-auto">
                    Bấm vào bất kỳ bài viết nào để xem trước nội dung chi tiết, chia sẻ liên kết hoặc gửi bình luận.
                  </p>
                </div>
              ) : loadingDetail ? (
                <div className="p-16 text-center">
                  <Loader2 className="w-8 h-8 text-brand animate-spin mx-auto mb-2" />
                  <p className="text-xs text-ink-muted">Đang tải nội dung cẩm nang...</p>
                </div>
              ) : (
                <div>
                  {/* Top Preview Header */}
                  <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between gap-3">
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-brand">
                      <span className="w-2 h-2 rounded-full bg-brand" />
                      XEM TRƯỚC CẨM NANG
                    </span>
                    <div className="flex items-center gap-3">
                      <span className="text-[11px] font-semibold text-ink-muted inline-flex items-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                        Đã xác thực
                      </span>
                      <span className="text-[11px] font-semibold text-ink-muted inline-flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5 text-ink-muted" />
                        {Math.max(1, Math.ceil((selectedGuide.noi_dung?.length || 0) / 800))} phút đọc
                      </span>
                      {user &&
                        (user.id?.toString() === selectedGuide.tac_gia_id?.toString() ||
                          user.vai_tro === 'admin') && (
                          <button
                            type="button"
                            onClick={() => handleDeleteGuide(selectedGuide.id)}
                            className="p-1.5 rounded-full text-red-500 hover:bg-red-50 transition cursor-pointer"
                            title="Xóa bài viết"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                    </div>
                  </div>

                  {/* Hero Cover Image */}
                  {selectedGuide.anh_dai_dien && (
                    <div className="relative h-64 bg-slate-200 overflow-hidden">
                      <img
                        src={selectedGuide.anh_dai_dien}
                        alt={selectedGuide.tieu_de}
                        className="w-full h-full object-cover"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-slate-900/75 via-slate-900/20 to-transparent" />
                      {selectedGuide.lich_trinh && (
                        <div className="absolute top-4 left-6 flex flex-wrap items-center gap-2">
                          {selectedGuide.lich_trinh.ten_tinh_thanh && (
                            <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-white/90 backdrop-blur text-ink text-[11px] font-bold shadow-xs">
                              <MapPin className="w-3 h-3 text-brand" />
                              {selectedGuide.lich_trinh.ten_tinh_thanh}
                            </span>
                          )}
                          {selectedGuide.lich_trinh.so_ngay > 0 && (
                            <span className="px-3 py-1 rounded-full bg-amber-400 text-slate-900 text-[11px] font-bold shadow-xs">
                              {selectedGuide.lich_trinh.so_ngay}N{Math.max(0, selectedGuide.lich_trinh.so_ngay - 1)}Đ
                            </span>
                          )}
                        </div>
                      )}
                      <div className="absolute bottom-4 left-6 right-6 text-white">
                        <span className="inline-block px-2.5 py-0.5 rounded-full bg-amber-400 text-slate-900 text-[10px] font-bold uppercase mb-2">
                          HÀNH TRÌNH TRẢI NGHIỆM
                        </span>
                        <h2 className="text-xl sm:text-2xl font-extrabold leading-snug">
                          {selectedGuide.tieu_de}
                        </h2>
                      </div>
                    </div>
                  )}

                  <div className="p-6 space-y-5">
                    {/* Author & Stats */}
                    <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100">
                      <div className="flex items-center gap-3">
                        {selectedGuide.tac_gia?.anh_dai_dien ? (
                          <img
                            src={selectedGuide.tac_gia.anh_dai_dien}
                            alt={selectedGuide.tac_gia?.ho_ten || 'Tác giả'}
                            className="w-10 h-10 rounded-full object-cover border border-slate-200"
                          />
                        ) : (
                          <div className="w-10 h-10 rounded-full bg-brand text-white font-bold text-xs flex items-center justify-center shrink-0">
                            {(selectedGuide.tac_gia?.ho_ten || 'TM').slice(0, 2).toUpperCase()}
                          </div>
                        )}
                        <div>
                          <p className="text-sm font-bold text-ink flex items-center gap-1.5">
                            <span>{selectedGuide.tac_gia?.ho_ten || 'Thành viên TripMate'}</span>
                            <CheckCircle2 className="w-3.5 h-3.5 text-brand shrink-0" />
                          </p>
                          <p className="text-[11px] text-slate-400">
                            Đăng ngày: {new Date(selectedGuide.ngay_dang).toLocaleDateString('vi-VN')}
                          </p>
                        </div>
                      </div>

                      <div className="inline-flex items-center gap-3 px-3.5 py-1.5 rounded-full bg-surface-soft text-xs font-semibold text-ink-muted">
                        <span className="flex items-center gap-1">
                          <MessageCircle className="w-3.5 h-3.5 text-brand" />
                          {selectedGuide.binh_luans?.length || selectedGuide.so_binh_luan || 0} bình luận
                        </span>
                        <span className="text-slate-300">|</span>
                        <span className="flex items-center gap-1">
                          <Share2 className="w-3.5 h-3.5 text-amber-500" />
                          {selectedGuide.so_chia_se || 0} chia sẻ
                        </span>
                      </div>
                    </div>

                    {/* Gallery */}
                    {selectedGuide.hinh_anhs && selectedGuide.hinh_anhs.length > 1 && (
                      <div className="grid grid-cols-3 gap-2.5">
                        {selectedGuide.hinh_anhs.map((img) => (
                          <div key={img.id} className="aspect-4/3 rounded-xl overflow-hidden bg-surface-soft">
                            <img src={img.duong_dan} alt="Gallery" className="w-full h-full object-cover" />
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Tóm tắt & Nội dung */}
                    <div className="space-y-2">
                      <p className="text-[11px] font-bold uppercase tracking-wider text-ink-muted">
                        TÓM TẮT NỘI DUNG
                      </p>
                      {selectedGuide.mo_ta_ngan && (
                        <p className="text-sm font-semibold text-ink leading-relaxed">
                          {selectedGuide.mo_ta_ngan}
                        </p>
                      )}
                      <div className="text-sm text-ink-muted leading-relaxed whitespace-pre-line">
                        {selectedGuide.noi_dung}
                      </div>

                      {/* Thông số thật từ lịch trình gắn kèm */}
                      {selectedGuide.lich_trinh && (
                        <div className="flex flex-wrap items-center gap-2 pt-2">
                          {selectedGuide.lich_trinh.so_diem_an_uong > 0 && (
                            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-surface-soft text-ink text-xs font-semibold">
                              <Utensils className="w-3.5 h-3.5 text-brand" />
                              {selectedGuide.lich_trinh.so_diem_an_uong} Địa điểm ăn uống
                            </span>
                          )}
                          {selectedGuide.lich_trinh.so_diem_tham_quan > 0 && (
                            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-surface-soft text-ink text-xs font-semibold">
                              <Camera className="w-3.5 h-3.5 text-brand" />
                              {selectedGuide.lich_trinh.so_diem_tham_quan} Điểm tham quan &amp; check-in
                            </span>
                          )}
                          {selectedGuide.lich_trinh.chi_phi_moi_nguoi > 0 && (
                            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-surface-soft text-ink text-xs font-semibold">
                              <Wallet className="w-3.5 h-3.5 text-brand" />
                              Chi phí ~{selectedGuide.lich_trinh.chi_phi_moi_nguoi.toLocaleString('vi-VN')}đ/người
                            </span>
                          )}
                        </div>
                      )}

                      {/* Chi tiết lịch trình đi kèm của tác giả */}
                      {selectedGuide.lich_trinh?.ngays?.length > 0 && (
                        <div className="mt-3 rounded-2xl border border-slate-100 bg-surface-soft/60 p-4 space-y-3">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <p className="text-xs font-extrabold text-ink flex items-center gap-1.5">
                              <MapPin className="w-3.5 h-3.5 text-brand" />
                              <span>
                                Lịch trình tham khảo: {selectedGuide.lich_trinh.ten_lich_trinh || selectedGuide.lich_trinh.ten_tinh_thanh}
                              </span>
                            </p>
                            {selectedGuide.lich_trinh.ten_tinh_thanh && (
                              <span className="text-[11px] font-semibold text-brand">
                                Điểm đến: {selectedGuide.lich_trinh.ten_tinh_thanh}
                              </span>
                            )}
                          </div>
                          <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                            {selectedGuide.lich_trinh.ngays.map((ngay) => (
                              <div key={ngay.id} className="rounded-xl bg-white p-3 border border-slate-100">
                                <p className="text-xs font-bold text-brand mb-1.5">
                                  Ngày {ngay.thu_tu_ngay}
                                  {ngay.ngay_tham_quan
                                    ? ` (${new Date(ngay.ngay_tham_quan).toLocaleDateString('vi-VN')})`
                                    : ''}
                                </p>
                                <div className="space-y-1">
                                  {(ngay.chi_tiets || []).map((ct) => (
                                    <div key={ct.id} className="flex items-start gap-2 text-xs text-ink-muted">
                                      <span className="font-semibold text-ink shrink-0 min-w-[46px]">
                                        {ct.thoi_gian_du_kien || (ct.buoi === 'sang' ? 'Sáng' : ct.buoi === 'chieu' ? 'Chiều' : 'Tối')}
                                      </span>
                                      <span className="font-medium text-ink">{ct.ten_dia_diem_luu}</span>
                                    </div>
                                  ))}
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Khối Chia sẻ cẩm nang */}
                    <div className="pt-4 border-t border-slate-100 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-extrabold text-ink flex items-center gap-1.5">
                          <Share2 className="w-3.5 h-3.5 text-brand" />
                          <span>Chia sẻ cẩm nang</span>
                        </span>
                        <span className="text-[11px] font-semibold text-ink-muted bg-surface-soft px-2.5 py-0.5 rounded-full">
                          {selectedGuide.so_chia_se || 0} lượt chia sẻ
                        </span>
                      </div>

                      <div>
                        <label className="block text-[11px] font-semibold text-ink-muted mb-1">
                          Lời nhắn đính kèm khi chia sẻ
                        </label>
                        <input
                          type="text"
                          value={shareMessage}
                          onChange={(e) => setShareMessage(e.target.value)}
                          placeholder="Nhập lời nhắn đi kèm khi chia sẻ cẩm nang..."
                          className="w-full px-3.5 py-2.5 bg-surface-soft border border-transparent focus:border-brand/30 focus:bg-white rounded-xl text-xs text-ink focus:outline-none focus:ring-2 focus:ring-brand/20 transition"
                        />
                      </div>

                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        <button
                          type="button"
                          onClick={handleCopyShareLink}
                          className="px-4 py-2 rounded-full bg-brand hover:bg-brand-hover text-white text-xs font-bold shadow-sm inline-flex items-center gap-1.5 transition cursor-pointer"
                        >
                          {copiedGuideLink ? <Check className="w-3.5 h-3.5" /> : <Link2 className="w-3.5 h-3.5" />}
                          <span>{copiedGuideLink ? 'Đã sao chép link' : 'Sao chép link'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={handleOpenShareGroupModal}
                          className="px-4 py-2 rounded-full bg-surface-soft hover:bg-surface-muted text-ink text-xs font-semibold inline-flex items-center gap-1.5 transition cursor-pointer"
                        >
                          <Users className="w-3.5 h-3.5 text-brand" />
                          <span>Gửi vào nhóm chat</span>
                        </button>
                      </div>
                    </div>

                    {/* Comments */}
                    <div className="pt-4 border-t border-slate-100 space-y-4">
                      <h3 className="text-sm font-extrabold text-ink flex items-center gap-2">
                        <MessageCircle className="w-4 h-4 text-brand" />
                        <span>Bình luận ({selectedGuide.binh_luans?.length || 0})</span>
                      </h3>

                      <form onSubmit={handleSubmitComment} className="flex items-center gap-2">
                        <input
                          type="text"
                          value={commentText}
                          onChange={(e) => setCommentText(e.target.value)}
                          placeholder={
                            user
                              ? 'Viết bình luận của bạn về bài viết này...'
                              : 'Đăng nhập để tham gia bình luận...'
                          }
                          className="flex-1 px-4 py-2.5 text-xs sm:text-sm bg-surface-soft rounded-full focus:bg-white focus:outline-none focus:ring-1 focus:ring-brand"
                        />
                        <button
                          type="submit"
                          disabled={submittingComment || !commentText.trim()}
                          className="px-5 py-2.5 rounded-full bg-brand hover:bg-brand-hover text-white text-xs font-bold disabled:opacity-50 transition flex items-center gap-1.5 shrink-0 cursor-pointer"
                        >
                          <Send className="w-3.5 h-3.5" />
                          <span>Gửi</span>
                        </button>
                      </form>

                      <div className="space-y-2.5 max-h-64 overflow-y-auto pr-1">
                        {(selectedGuide.binh_luans || []).length === 0 ? (
                          <p className="text-xs text-slate-400 text-center py-3">
                            Chưa có bình luận nào. Hãy là người đầu tiên nhận xét!
                          </p>
                        ) : (
                          selectedGuide.binh_luans.map((c) => (
                            <div
                              key={c.id}
                              className="p-3.5 rounded-2xl bg-surface-soft flex items-start gap-3"
                            >
                              <img
                                src={
                                  c.tai_khoan?.anh_dai_dien ||
                                  'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=100'
                                }
                                alt={c.tai_khoan?.ho_ten || 'User'}
                                className="w-8 h-8 rounded-full object-cover border border-slate-200 shrink-0"
                              />
                              <div className="flex-1 min-w-0">
                                <div className="flex items-center justify-between gap-2">
                                  <span className="text-xs font-bold text-ink">
                                    {c.tai_khoan?.ho_ten || 'Du khách TripMate'}
                                  </span>
                                  <span className="text-[11px] text-slate-400">
                                    {new Date(c.created_at).toLocaleDateString('vi-VN')}
                                  </span>
                                </div>
                                <p className="text-xs text-ink-muted mt-1">{c.noi_dung}</p>
                              </div>
                            </div>
                          ))
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* ======================================================== */}
        {/* MODAL VIẾT CẨM NANG MỚI (UI_23) */}
        {/* ======================================================== */}
        {showCreateModal && (
          <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="bg-white rounded-3xl max-w-2xl w-full max-h-[90vh] flex flex-col shadow-2xl border border-slate-100 overflow-hidden animate-in fade-in zoom-in-95 duration-150">
              <div className="p-5 sm:p-6 border-b border-slate-100 flex items-center justify-between">
                <div>
                  <h3 className="text-lg sm:text-xl font-bold text-ink">Viết cẩm nang du lịch mới</h3>
                  <p className="text-xs text-ink-muted mt-0.5">
                    Chia sẻ kinh nghiệm và hình ảnh chuyến đi của bạn với cộng đồng
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="p-2 rounded-full text-slate-400 hover:text-ink hover:bg-surface-soft transition cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleCreateGuide} className="p-5 sm:p-6 overflow-y-auto space-y-4">
                {createError && (
                  <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-medium">
                    {createError}
                  </div>
                )}

                {myTrips.length > 0 && (
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-ink-muted mb-1.5">
                      Gắn với Lịch trình của bạn (Tùy chọn)
                    </label>
                    <select
                      value={createForm.lich_trinh_id}
                      onChange={(e) => handleSelectTripForGuide(e.target.value)}
                      className="w-full px-4 py-2.5 bg-surface-soft rounded-xl text-sm text-ink focus:bg-white focus:outline-none focus:ring-1 focus:ring-brand"
                    >
                      <option value="">-- Không gắn lịch trình --</option>
                      {myTrips.map((trip) => (
                        <option key={trip.id} value={trip.id}>
                          {trip.ten_lich_trinh || `Chuyến đi ${trip.tinh_thanh?.ten_tinh_thanh || ''}`}
                          {trip.tinh_thanh?.ten_tinh_thanh ? ` (${trip.tinh_thanh.ten_tinh_thanh})` : ''}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-ink-muted mb-1.5">
                    Tiêu đề bài viết <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={createForm.tieu_de}
                    onChange={(e) => setCreateForm({ ...createForm, tieu_de: e.target.value })}
                    placeholder="Nhập tiêu đề cẩm nang"
                    className="w-full px-4 py-2.5 bg-surface-soft rounded-xl text-sm text-ink font-semibold focus:bg-white focus:outline-none focus:ring-1 focus:ring-brand"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-ink-muted mb-1.5">
                    Mô tả ngắn
                  </label>
                  <input
                    type="text"
                    value={createForm.mo_ta_ngan}
                    onChange={(e) => setCreateForm({ ...createForm, mo_ta_ngan: e.target.value })}
                    placeholder="Nhập mô tả ngắn..."
                    className="w-full px-4 py-2.5 bg-surface-soft rounded-xl text-sm text-ink focus:bg-white focus:outline-none focus:ring-1 focus:ring-brand"
                  />
                </div>

                {/* Upload ảnh cẩm nang */}
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-ink-muted mb-1.5">
                    Hình ảnh đính kèm &amp; Ảnh bìa
                  </label>
                  <div className="flex flex-wrap items-center gap-3">
                    <label className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-surface-soft hover:bg-slate-200/70 text-brand text-xs font-bold cursor-pointer transition">
                      {uploadingImage ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <ImagePlus className="w-4 h-4" />
                      )}
                      <span>{uploadingImage ? 'Đang tải ảnh...' : 'Tải ảnh từ máy'}</span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleFileUpload}
                        disabled={uploadingImage}
                        className="hidden"
                      />
                    </label>

                    <input
                      type="text"
                      value={createForm.anh_dai_dien}
                      onChange={(e) => setCreateForm({ ...createForm, anh_dai_dien: e.target.value })}
                      placeholder="Dán đường dẫn ảnh bìa..."
                      className="flex-1 min-w-[200px] px-4 py-2 text-xs bg-surface-soft rounded-full focus:bg-white focus:outline-none focus:ring-1 focus:ring-brand"
                    />
                  </div>

                  {uploadedImages.length > 0 && (
                    <div className="flex flex-wrap gap-2.5 mt-3">
                      {uploadedImages.map((img) => (
                        <div key={img.id} className="relative w-20 h-20 rounded-xl overflow-hidden border border-slate-200">
                          <img src={img.url} alt="Uploaded" className="w-full h-full object-cover" />
                          <button
                            type="button"
                            onClick={() =>
                              setUploadedImages((prev) => prev.filter((item) => item.id !== img.id))
                            }
                            className="absolute top-1 right-1 w-5 h-5 rounded-full bg-black/60 text-white flex items-center justify-center hover:bg-red-600 transition"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-ink-muted mb-1.5">
                    Nội dung chi tiết <span className="text-red-500">*</span>
                  </label>
                  <textarea
                    rows="6"
                    required
                    value={createForm.noi_dung}
                    onChange={(e) => setCreateForm({ ...createForm, noi_dung: e.target.value })}
                    placeholder="Nhập nội dung cẩm nang..."
                    className="w-full px-4 py-3 bg-surface-soft rounded-2xl text-sm text-ink focus:bg-white focus:outline-none focus:ring-1 focus:ring-brand"
                  />
                </div>

                <div className="flex items-center gap-3 pt-3 border-t border-slate-100">
                  <button
                    type="button"
                    disabled={submittingGuide}
                    onClick={() => setShowCreateModal(false)}
                    className="flex-1 py-3 rounded-full bg-surface-soft text-ink text-xs sm:text-sm font-bold hover:bg-slate-200/70 transition cursor-pointer"
                  >
                    Hủy bỏ
                  </button>
                  <button
                    type="submit"
                    disabled={submittingGuide || uploadingImage}
                    className="flex-1 py-3 rounded-full bg-brand hover:bg-brand-hover text-white text-xs sm:text-sm font-bold shadow-sm disabled:opacity-50 transition cursor-pointer"
                  >
                    {submittingGuide ? 'Đang đăng bài...' : 'Đăng cẩm nang'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* MODAL CHỌN NHÓM CHAT ĐỂ CHIA SẺ CẨM NANG */}
        {showShareGroupModal && selectedGuide && (
          <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-100">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <h3 className="text-base font-bold text-ink flex items-center gap-2">
                  <Users className="w-4 h-4 text-brand" />
                  <span>Gửi vào nhóm trò chuyện</span>
                </h3>
                <button
                  type="button"
                  onClick={() => setShowShareGroupModal(false)}
                  className="p-1.5 rounded-full text-slate-400 hover:bg-surface-soft cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="mt-4 space-y-3">
                <p className="text-xs text-ink-muted line-clamp-2">
                  Chọn nhóm trò chuyện để gửi cẩm nang{' '}
                  <span className="font-semibold text-ink">"{selectedGuide.tieu_de}"</span>:
                </p>

                {loadingChatGroups ? (
                  <div className="py-8 flex items-center justify-center gap-2 text-xs text-ink-muted">
                    <Loader2 className="w-4 h-4 animate-spin text-brand" />
                    <span>Đang tải danh sách nhóm...</span>
                  </div>
                ) : myChatGroups.length === 0 ? (
                  <div className="p-5 rounded-2xl bg-surface-soft text-center space-y-2.5">
                    <p className="text-xs text-ink-muted">
                      Bạn chưa tham gia nhóm trò chuyện nào.
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setShowShareGroupModal(false);
                        navigate('/chat');
                      }}
                      className="px-4 py-2 rounded-full bg-brand hover:bg-brand-hover text-white text-xs font-bold cursor-pointer"
                    >
                      Đi tới Trò chuyện nhóm
                    </button>
                  </div>
                ) : (
                  <div className="max-h-64 overflow-y-auto space-y-2 pr-1">
                    {myChatGroups.map((group) => (
                      <div
                        key={group.id}
                        className="p-3 rounded-2xl bg-surface-soft flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-ink truncate">{group.ten_nhom}</p>
                          <p className="text-[11px] text-ink-muted">
                            {group.thanh_viens?.length || 1} thành viên
                          </p>
                        </div>
                        <button
                          type="button"
                          disabled={sendingToGroupId === group.id}
                          onClick={() => handleSendGuideToGroup(group)}
                          className="px-3.5 py-1.5 rounded-full bg-brand hover:bg-brand-hover text-white text-xs font-bold shrink-0 disabled:opacity-50 inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          {sendingToGroupId === group.id ? (
                            <>
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              <span>Đang gửi...</span>
                            </>
                          ) : (
                            <>
                              <Send className="w-3.5 h-3.5" />
                              <span>Gửi</span>
                            </>
                          )}
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
        <ConfirmModal
          isOpen={Boolean(deletingGuideId)}
          title="Xác nhận xóa cẩm nang"
          message="Bạn có chắc chắn muốn xóa bài viết cẩm nang này? Hành động này không thể hoàn tác."
          confirmLabel="Xóa bài viết"
          loading={isDeletingGuide}
          onClose={() => setDeletingGuideId(null)}
          onConfirm={handleConfirmDeleteGuide}
        />
      </div>
    </div>
  );
}
