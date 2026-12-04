import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import notificationService from '../services/notificationService';
import chatService from '../services/chatService';
import { getSocket } from '../services/socket';
import { toast } from '../utils/toast';
import {
  Bell,
  CheckCheck,
  Clock,
  Info,
  AlertTriangle,
  ShieldAlert,
  Loader2,
  CheckCircle2,
  Calendar,
  Users
} from 'lucide-react';

export default function NotificationsPage() {
  const navigate = useNavigate();
  const { user } = useAuth();

  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('all'); // 'all' | 'unread'
  const [markingAll, setMarkingAll] = useState(false);

  const syncNavbarBadge = (nextUnreadCount) => {
    window.dispatchEvent(
      new CustomEvent('notifications_updated', { detail: { unread_count: nextUnreadCount } })
    );
  };

  useEffect(() => {
    if (!user) {
      navigate('/login');
      return;
    }

    const fetchNotifications = async () => {
      setLoading(true);
      try {
        const res = await notificationService.getMyNotifications();
        if (res.success && res.data) {
          setNotifications(res.data.notifications || []);
          setUnreadCount(res.data.unread_count || 0);
          syncNavbarBadge(res.data.unread_count || 0);
        }
      } catch (err) {
        console.error('Lỗi tải thông báo:', err);
      } finally {
        setLoading(false);
      }
    };

    fetchNotifications();

    // Lắng nghe thông báo realtime qua Socket.io
    const socket = getSocket();
    socket.emit('join_user', user.id);

    const handleRealtimeNoti = (newNoti) => {
      setNotifications((prev) => {
        if (prev.some((n) => n.id === newNoti.id)) return prev;
        return [newNoti, ...prev];
      });
      setUnreadCount((prev) => prev + 1);
    };

    socket.on('notification_received', handleRealtimeNoti);
    return () => {
      socket.off('notification_received', handleRealtimeNoti);
    };
  }, [user, navigate]);

  const handleMarkAsRead = async (noti) => {
    if (noti.da_doc) return;
    try {
      const res = await notificationService.markAsRead(noti.id);
      if (res.success && res.data) {
        setNotifications((prev) =>
          prev.map((item) => (item.id === noti.id ? res.data.notification : item))
        );
        const nextUnread = res.data.unread_count ?? Math.max(0, unreadCount - 1);
        setUnreadCount(nextUnread);
        syncNavbarBadge(nextUnread);
      }
    } catch (err) {
      console.error('Lỗi đánh dấu đã đọc:', err);
    }
  };

  const handleMarkAllAsRead = async () => {
    if (unreadCount === 0) return;
    setMarkingAll(true);
    try {
      const res = await notificationService.markAllAsRead();
      if (res.success) {
        setNotifications((prev) =>
          prev.map((n) => ({ ...n, da_doc: true, read_at: n.read_at || new Date().toISOString() }))
        );
        setUnreadCount(0);
        syncNavbarBadge(0);
      }
    } catch (err) {
      toast.error(err.message || 'Không thể đánh dấu tất cả là đã đọc.');
    } finally {
      setMarkingAll(false);
    }
  };

  const getTypeIcon = (type) => {
    if (type === 'canh_bao' || type === 'khoa_tai_khoan') {
      return <ShieldAlert className="w-5 h-5 text-red-500" />;
    }
    if (type === 'xoa_noi_dung') {
      return <AlertTriangle className="w-5 h-5 text-amber-500" />;
    }
    return <Info className="w-5 h-5 text-brand" />;
  };

  const isTripNotification = (n) => {
    const type = (n.loai_thong_bao || '').toLowerCase();
    const text = `${n.tieu_de || ''} ${n.noi_dung || ''}`.toLowerCase();
    return (
      type.includes('lich_trinh') ||
      type.includes('thoi_tiet') ||
      type === 'canh_bao' ||
      /(lịch trình|chuyến đi|thời tiết|mưa|bão|dự báo)/.test(text)
    );
  };

  const isCommunityNotification = (n) => {
    const type = (n.loai_thong_bao || '').toLowerCase();
    const text = `${n.tieu_de || ''} ${n.noi_dung || ''}`.toLowerCase();
    return (
      type.includes('chat') ||
      type.includes('nhom') ||
      type.includes('cam_nang') ||
      type.includes('binh_luan') ||
      type.includes('danh_gia') ||
      type === 'xoa_noi_dung' ||
      /(nhóm|trò chuyện|tin nhắn|cẩm nang|bình luận|đánh giá|chia sẻ)/.test(text)
    );
  };

  const filteredList =
    filter === 'unread'
      ? notifications.filter((n) => !n.da_doc)
      : filter === 'trip'
      ? notifications.filter(isTripNotification)
      : filter === 'community'
      ? notifications.filter(isCommunityNotification)
      : notifications;

  return (
    <div className="min-h-screen bg-surface py-8 px-4 sm:px-6 lg:px-8">
      <div className="max-w-6xl mx-auto space-y-6">
        {/* Breadcrumb & Live Status */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs text-ink-muted">
            <span>Trang chủ</span>
            <span>›</span>
            <span className="font-semibold text-ink">Trung tâm thông báo</span>
          </div>
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-surface-soft text-brand text-[11px] font-semibold border border-brand/15">
            <span className="w-2 h-2 rounded-full bg-brand" />
            Đồng bộ theo thời gian thực
          </span>
        </div>

        {/* 2-Column Layout matching UI_25 */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Summary Sidebar */}
          <div className="lg:col-span-4 space-y-4">
            <div className="bg-white rounded-3xl border border-slate-100 shadow-xs p-5 space-y-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-surface-soft text-brand flex items-center justify-center shrink-0">
                  <Bell className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-sm font-bold text-ink">Hộp thư du lịch</h2>
                  <p className="text-[11px] text-ink-muted">Cập nhật tự động UTC+7</p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="p-3.5 rounded-2xl bg-surface-soft">
                  <p className="text-2xl font-black text-ink">{unreadCount}</p>
                  <p className="text-[11px] text-ink-muted mt-0.5">Tin chưa đọc</p>
                </div>
                <div className="p-3.5 rounded-2xl bg-surface-soft">
                  <p className="text-2xl font-black text-ink">{notifications.length}</p>
                  <p className="text-[11px] text-ink-muted mt-0.5">Tổng thông báo</p>
                </div>
              </div>
            </div>

            <div className="bg-gradient-to-br from-surface-soft to-amber-50/40 rounded-3xl border border-brand/15 p-5 space-y-2">
              <p className="text-xs font-bold text-ink">Mẹo TripMate</p>
              <p className="text-xs text-ink-muted leading-relaxed">
                Mọi cập nhật về lịch trình, bình luận cẩm nang và trạng thái tài khoản sẽ hiển thị ngay tại đây theo thời gian thực.
              </p>
            </div>
          </div>

          {/* Right Main Notifications Card */}
          <div className="lg:col-span-8 bg-white rounded-3xl border border-slate-100 shadow-xs p-6 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h1 className="text-2xl font-extrabold text-ink tracking-tight">
                  Thông báo của bạn
                </h1>
                <p className="text-xs text-ink-muted mt-0.5">
                  Lưu vết mọi cập nhật hành trình, nhóm du lịch và hệ thống mới nhất.
                </p>
              </div>

              <button
                type="button"
                disabled={markingAll || unreadCount === 0}
                onClick={handleMarkAllAsRead}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-slate-200 bg-white hover:bg-surface-soft disabled:opacity-40 text-ink text-xs font-semibold transition self-start sm:self-auto cursor-pointer"
              >
                <CheckCheck className="w-4 h-4 text-brand" />
                <span>{markingAll ? 'Đang xử lý...' : 'Đánh dấu tất cả đã đọc'}</span>
              </button>
            </div>

            {/* Filter Pills */}
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setFilter('all')}
                className={`px-4 py-1.5 rounded-full text-xs font-bold transition cursor-pointer ${
                  filter === 'all' ? 'bg-brand text-white' : 'bg-surface-soft text-ink-muted hover:bg-slate-200/70'
                }`}
              >
                Tất cả ({notifications.length})
              </button>
              <button
                type="button"
                onClick={() => setFilter('unread')}
                className={`px-4 py-1.5 rounded-full text-xs font-bold transition inline-flex items-center gap-1.5 cursor-pointer ${
                  filter === 'unread' ? 'bg-brand text-white' : 'bg-surface-soft text-ink-muted hover:bg-slate-200/70'
                }`}
              >
                <span>Chưa đọc ({unreadCount})</span>
                {unreadCount > 0 && (
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      filter === 'unread' ? 'bg-white' : 'bg-brand'
                    }`}
                  />
                )}
              </button>
              <button
                type="button"
                onClick={() => setFilter('trip')}
                className={`px-4 py-1.5 rounded-full text-xs font-bold transition inline-flex items-center gap-1.5 cursor-pointer ${
                  filter === 'trip' ? 'bg-brand text-white' : 'bg-surface-soft text-ink-muted hover:bg-slate-200/70'
                }`}
              >
                <Calendar className="w-3.5 h-3.5" />
                <span>Lịch trình</span>
              </button>
              <button
                type="button"
                onClick={() => setFilter('community')}
                className={`px-4 py-1.5 rounded-full text-xs font-bold transition inline-flex items-center gap-1.5 cursor-pointer ${
                  filter === 'community' ? 'bg-brand text-white' : 'bg-surface-soft text-ink-muted hover:bg-slate-200/70'
                }`}
              >
                <Users className="w-3.5 h-3.5" />
                <span>Cộng đồng</span>
              </button>
            </div>

            {/* Notifications Timeline */}
            {loading ? (
              <div className="py-16 text-center">
                <Loader2 className="w-8 h-8 text-brand animate-spin mx-auto mb-2" />
                <p className="text-xs text-ink-muted">Đang tải thông báo...</p>
              </div>
            ) : filteredList.length === 0 ? (
              <div className="rounded-3xl border border-dashed border-slate-200 p-12 text-center">
                <CheckCircle2 className="w-12 h-12 text-brand mx-auto mb-3" />
                <h3 className="text-base font-bold text-ink">
                  {filter === 'unread'
                    ? 'Bạn đã đọc hết tất cả thông báo!'
                    : filter === 'trip'
                    ? 'Chưa có thông báo lịch trình nào'
                    : filter === 'community'
                    ? 'Chưa có thông báo cộng đồng nào'
                    : 'Chưa có thông báo nào'}
                </h3>
                <p className="text-xs text-ink-muted mt-1">
                  Mọi thông báo quan trọng từ TripMate sẽ hiển thị tại đây theo thời gian thực.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {filteredList.map((noti) => (
                  <div
                    key={noti.id}
                    onClick={() => handleMarkAsRead(noti)}
                    className={`p-4 sm:p-5 rounded-2xl border transition cursor-pointer flex items-start gap-4 ${
                      noti.da_doc
                        ? 'bg-white border-slate-100 hover:border-slate-200'
                        : 'bg-surface-soft border-brand/25 shadow-2xs hover:bg-brand/10'
                    }`}
                  >
                    <div className="w-10 h-10 rounded-xl bg-white border border-slate-100 flex items-center justify-center shrink-0">
                      {getTypeIcon(noti.loai_thong_bao)}
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-3">
                        <h3
                          className={`text-sm ${
                            noti.da_doc ? 'font-semibold text-ink' : 'font-extrabold text-ink'
                          }`}
                        >
                          {noti.tieu_de}
                        </h3>
                        {!noti.da_doc && (
                          <span className="w-2.5 h-2.5 rounded-full bg-brand shrink-0 mt-1.5" />
                        )}
                      </div>

                      <p className="text-xs text-ink-muted mt-1 leading-relaxed">
                        {noti.noi_dung}
                      </p>

                      {noti.loai_thong_bao === 'moi_nhom_chat' && noti.du_lieu?.nhom_id && !noti.da_doc && (
                        <div
                          className="mt-3 flex flex-wrap items-center gap-2"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <button
                            type="button"
                            onClick={async () => {
                              try {
                                await chatService.respondInvitation(noti.du_lieu.nhom_id, 'accept');
                                await handleMarkAsRead(noti);
                                navigate('/chat');
                              } catch (err) {
                                toast.error(err.message || 'Không thể chấp nhận lời mời.');
                              }
                            }}
                            className="px-3.5 py-1.5 rounded-full bg-brand hover:bg-brand-hover text-white text-xs font-bold transition cursor-pointer"
                          >
                            Chấp nhận vào nhóm
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              try {
                                await chatService.respondInvitation(noti.du_lieu.nhom_id, 'decline');
                                await handleMarkAsRead(noti);
                              } catch (err) {
                                toast.error(err.message || 'Không thể từ chối lời mời.');
                              }
                            }}
                            className="px-3.5 py-1.5 rounded-full bg-surface-soft hover:bg-surface-muted text-ink-muted text-xs font-semibold transition cursor-pointer"
                          >
                            Từ chối
                          </button>
                        </div>
                      )}

                      <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                        <p className="text-[11px] text-slate-400 flex items-center gap-1.5">
                          <Clock className="w-3.5 h-3.5" />
                          <span>
                            {noti.thoi_gian_vn ||
                              new Date(noti.created_at).toLocaleString('vi-VN', {
                                timeZone: 'Asia/Ho_Chi_Minh',
                              })}
                          </span>
                        </p>
                        {noti.du_lieu?.lien_ket && (
                          <button
                            type="button"
                            onClick={async (e) => {
                              e.stopPropagation();
                              await handleMarkAsRead(noti);
                              navigate(noti.du_lieu.lien_ket);
                            }}
                            className="text-xs font-bold text-brand hover:underline cursor-pointer"
                          >
                            Xem chi tiết →
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
