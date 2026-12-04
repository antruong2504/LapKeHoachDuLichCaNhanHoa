import React, { useState, useEffect } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { Compass, Sparkles, Bell, User, LogOut, Heart, Calendar, Shield, Menu, X, MessageSquare } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import notificationService from '../services/notificationService';
import { getSocket } from '../services/socket';
import { prefetchRoute, scheduleRoutePrefetch, cancelRoutePrefetch } from '../utils/prefetch';

const Navbar = () => {
  const { user, logout, isAdmin } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [avatarError, setAvatarError] = useState(false);

  useEffect(() => {
    setAvatarError(false);
  }, [user?.anh_dai_dien]);

  useEffect(() => {
    if (!user) {
      setUnreadCount(0);
      return;
    }

    const fetchUnread = async () => {
      try {
        const res = await notificationService.getMyNotifications();
        if (res.success && res.data) {
          setUnreadCount(res.data.unread_count || 0);
        }
      } catch (_) {}
    };

    fetchUnread();

    const socket = getSocket();
    socket.emit('join_user', user.id);

    const handleNewNotification = () => {
      setUnreadCount((prev) => prev + 1);
    };

    const handleSyncUpdated = (e) => {
      if (typeof e.detail?.unread_count === 'number') {
        setUnreadCount(e.detail.unread_count);
      }
    };

    socket.on('notification_received', handleNewNotification);
    window.addEventListener('notifications_updated', handleSyncUpdated);

    return () => {
      socket.off('notification_received', handleNewNotification);
      window.removeEventListener('notifications_updated', handleSyncUpdated);
    };
  }, [user]);

  const navLinks = [
    { name: 'Khám phá', path: '/destinations' },
    { name: 'Bản đồ', path: '/map' },
    { name: 'Thời tiết', path: '/weather' },
    { name: 'Lịch trình', path: '/trips/ai-create' },
    { name: 'Cẩm nang', path: '/guides' },
  ];

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <header className="sticky top-0 z-50 bg-white/95 backdrop-blur-md border-b border-slate-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between items-center h-16">
          {/* Logo */}
          <Link to="/" className="flex items-center gap-2.5 group">
            <div className="w-9 h-9 rounded-full bg-brand flex items-center justify-center text-white shadow-sm group-hover:scale-105 transition-transform">
              <Compass className="w-5 h-5" />
            </div>
            <span className="text-xl font-extrabold tracking-tight text-ink">
              TripMate
            </span>
          </Link>

          {/* 5 Menu Links ở giữa */}
          <nav className="hidden md:flex items-center gap-2 lg:gap-6">
            {navLinks.map((link) => {
              const active =
                link.path === '/trips/ai-create'
                  ? location.pathname.startsWith('/trips') || location.pathname.startsWith('/my-trips')
                  : location.pathname === link.path || (link.path !== '/' && location.pathname.startsWith(link.path));
              return (
                <Link
                  key={link.path}
                  to={link.path}
                  onMouseEnter={() => scheduleRoutePrefetch(link.path)}
                  onMouseLeave={() => cancelRoutePrefetch(link.path)}
                  onFocus={() => prefetchRoute(link.path)}
                  className={`px-2 py-1.5 text-sm transition-colors ${
                    active
                      ? 'text-brand font-semibold'
                      : 'text-ink-muted hover:text-brand font-medium'
                  }`}
                >
                  {link.name}
                </Link>
              );
            })}
          </nav>

          {/* Góc phải: User / Auth */}
          <div className="hidden md:flex items-center gap-2.5">
            {user ? (
              <div className="flex items-center gap-2">
                {/* Nhóm trò chuyện */}
                <Link
                  to="/chat"
                  onMouseEnter={() => prefetchRoute('/chat')}
                  className={`p-2 rounded-full transition-colors ${
                    location.pathname.startsWith('/chat')
                      ? 'text-brand bg-surface-soft'
                      : 'text-ink-muted hover:text-brand hover:bg-surface-soft'
                  }`}
                  title="Trò chuyện nhóm"
                >
                  <MessageSquare className="w-5 h-5" />
                </Link>

                {/* Chuông thông báo (PB13 - Badge đỏ đếm tin chưa đọc) */}
                <Link
                  to="/notifications"
                  onMouseEnter={() => prefetchRoute('/notifications')}
                  className={`relative p-2 rounded-full transition-colors ${
                    location.pathname.startsWith('/notifications')
                      ? 'text-brand bg-surface-soft'
                      : 'text-ink-muted hover:text-brand hover:bg-surface-soft'
                  }`}
                  title="Thông báo"
                >
                  <Bell className="w-5 h-5" />
                  {unreadCount > 0 && (
                    <span className="absolute top-0.5 right-0.5 min-w-[16px] h-[16px] px-1 rounded-full bg-red-500 text-white text-[10px] font-bold flex items-center justify-center shadow-xs">
                      {unreadCount > 99 ? '99+' : unreadCount}
                    </span>
                  )}
                </Link>

                {/* Avatar & Dropdown */}
                <div className="relative">
                  <button
                    onClick={() => setDropdownOpen(!dropdownOpen)}
                    className="flex items-center gap-1.5 p-1 rounded-full hover:bg-surface-soft transition-colors cursor-pointer"
                  >
                    {user.anh_dai_dien && !avatarError ? (
                      <img
                        src={user.anh_dai_dien}
                        alt={user.ho_ten}
                        onError={() => setAvatarError(true)}
                        className="w-8 h-8 rounded-full object-cover border-2 border-brand"
                      />
                    ) : (
                      <div className="w-8 h-8 rounded-full bg-brand text-white font-bold text-sm flex items-center justify-center">
                        {user.ho_ten?.[0]?.toUpperCase() || 'U'}
                      </div>
                    )}
                  </button>

                  {dropdownOpen && (
                    <div
                      className="absolute right-0 mt-2 w-56 bg-white rounded-2xl shadow-xl border border-slate-200 py-2 z-50 animate-in fade-in slide-in-from-top-2 duration-150"
                      onClick={() => setDropdownOpen(false)}
                    >
                      <div className="px-4 py-2 border-b border-slate-100">
                        <p className="text-sm font-semibold text-ink truncate">{user.ho_ten}</p>
                        <p className="text-xs text-ink-muted truncate">{user.email}</p>
                      </div>

                      {isAdmin && (
                        <Link
                          to="/admin"
                          onMouseEnter={() => prefetchRoute('/admin')}
                          className="flex items-center gap-2.5 px-4 py-2.5 text-sm text-brand hover:bg-surface-soft font-semibold"
                        >
                          <Shield className="w-4 h-4" />
                          <span>Khu vực Quản trị Admin</span>
                        </Link>
                      )}

                      <Link
                        to="/profile"
                        onMouseEnter={() => prefetchRoute('/profile')}
                        className="flex items-center gap-2.5 px-4 py-2 text-sm text-slate-700 hover:bg-slate-50"
                      >
                        <User className="w-4 h-4 text-slate-400" />
                        <span>Hồ sơ cá nhân</span>
                      </Link>

                      <Link
                        to="/my-trips"
                        onMouseEnter={() => prefetchRoute('/my-trips')}
                        className="flex items-center gap-2.5 px-4 py-2 text-sm text-slate-700 hover:bg-slate-50"
                      >
                        <Calendar className="w-4 h-4 text-slate-400" />
                        <span>Lịch trình của tôi</span>
                      </Link>

                      <Link
                        to="/trips/manual-create"
                        onMouseEnter={() => scheduleRoutePrefetch('/trips/manual-create')}
                        onMouseLeave={() => cancelRoutePrefetch('/trips/manual-create')}
                        className="flex items-center gap-2.5 px-4 py-2 text-sm text-slate-700 hover:bg-slate-50"
                      >
                        <Compass className="w-4 h-4 text-slate-400" />
                        <span>Tự tạo lịch trình</span>
                      </Link>

                      <Link
                        to="/favorites"
                        className="flex items-center gap-2.5 px-4 py-2 text-sm text-slate-700 hover:bg-slate-50"
                      >
                        <Heart className="w-4 h-4 text-slate-400" />
                        <span>Địa điểm yêu thích</span>
                      </Link>

                      <Link
                        to="/chat"
                        className="flex items-center gap-2.5 px-4 py-2 text-sm text-slate-700 hover:bg-slate-50"
                      >
                        <MessageSquare className="w-4 h-4 text-slate-400" />
                        <span>Nhóm chat du lịch</span>
                      </Link>

                      <div className="border-t border-slate-100 my-1" />

                      <button
                        onClick={handleLogout}
                        className="w-full text-left flex items-center gap-2.5 px-4 py-2 text-sm text-red-600 hover:bg-red-50"
                      >
                        <LogOut className="w-4 h-4" />
                        <span>Đăng xuất</span>
                      </button>
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div className="flex items-center gap-2.5">
                <Link
                  to="/login"
                  className="px-5 py-2 text-sm font-semibold text-brand border border-slate-200 hover:border-brand hover:bg-surface-soft rounded-full transition-colors"
                >
                  Đăng nhập
                </Link>
                <Link
                  to="/register"
                  className="px-5 py-2 text-sm font-semibold text-white bg-brand hover:bg-brand-hover rounded-full shadow-sm transition-colors"
                >
                  Đăng ký
                </Link>
              </div>
            )}
          </div>

          {/* Nút Mobile Menu */}
          <div className="md:hidden flex items-center gap-2">
            {user && (
              <Link
                to="/notifications"
                aria-label="Thông báo"
                className="relative p-2 rounded-xl text-slate-600 hover:bg-slate-100"
              >
                <Bell className="w-5 h-5" />
                {unreadCount > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-[16px] px-1 rounded-full bg-red-500 text-white text-[10px] font-bold flex items-center justify-center">
                    {unreadCount > 99 ? '99+' : unreadCount}
                  </span>
                )}
              </Link>
            )}
            <button
              type="button"
              aria-label={mobileMenuOpen ? 'Đóng menu' : 'Mở menu'}
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="p-2 rounded-xl text-slate-600 hover:bg-slate-100"
            >
              {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Drawer Menu */}
      {mobileMenuOpen && (
        <div className="md:hidden border-t border-slate-200 bg-white px-4 pt-3 pb-6 space-y-2">
          {navLinks.map((link) => (
            <Link
              key={link.path}
              to={link.path}
              onClick={() => setMobileMenuOpen(false)}
              className="block px-3 py-2 rounded-xl text-base font-medium text-ink hover:bg-surface-soft hover:text-brand"
            >
              {link.name}
            </Link>
          ))}
          <div className="border-t border-slate-100 pt-3">
            {user ? (
              <div className="space-y-1.5">
                {isAdmin && (
                  <Link
                    to="/admin"
                    onClick={() => setMobileMenuOpen(false)}
                    className="block px-3 py-2 rounded-xl text-sm font-semibold text-brand bg-surface-soft"
                  >
                    Khu vực Quản trị Admin
                  </Link>
                )}
                <Link
                  to="/profile"
                  onClick={() => setMobileMenuOpen(false)}
                  className="block px-3 py-2 rounded-xl text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Hồ sơ ({user.ho_ten})
                </Link>
                <Link
                  to="/my-trips"
                  onClick={() => setMobileMenuOpen(false)}
                  className="block px-3 py-2 rounded-xl text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Lịch trình của tôi
                </Link>
                <Link
                  to="/trips/manual-create"
                  onClick={() => setMobileMenuOpen(false)}
                  className="block px-3 py-2 rounded-xl text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Tự tạo lịch trình
                </Link>
                <Link
                  to="/favorites"
                  onClick={() => setMobileMenuOpen(false)}
                  className="block px-3 py-2 rounded-xl text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Địa điểm yêu thích
                </Link>
                <Link
                  to="/chat"
                  onClick={() => setMobileMenuOpen(false)}
                  className="block px-3 py-2 rounded-xl text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Nhóm chat du lịch
                </Link>
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    handleLogout();
                  }}
                  className="block w-full text-left px-3 py-2 rounded-xl text-sm font-medium text-red-600 hover:bg-red-50"
                >
                  Đăng xuất
                </button>
              </div>
            ) : (
              <div className="flex gap-2 pt-2">
                <Link
                  to="/login"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex-1 text-center py-2.5 text-sm font-medium border border-slate-200 rounded-xl"
                >
                  Đăng nhập
                </Link>
                <Link
                  to="/register"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex-1 text-center py-2.5 text-sm font-medium bg-brand hover:bg-brand-hover text-white rounded-full"
                >
                  Đăng ký
                </Link>
              </div>
            )}
          </div>
        </div>
      )}
    </header>
  );
};

export default Navbar;
