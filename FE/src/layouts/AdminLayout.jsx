import React, { useState, useEffect } from 'react';
import { Outlet, Navigate, useLocation, Link, useNavigate } from 'react-router-dom';
import AdminSidebar from '../components/AdminSidebar';
import UserAvatar from '../components/UserAvatar';
import { useAuth } from '../context/AuthContext';
import notificationService from '../services/notificationService';
import { Bell, ChevronRight, Menu, LogOut } from 'lucide-react';

const ROUTE_TITLES = {
  '/admin': 'Tổng quan',
  '/admin/destinations': 'Quản lý địa điểm',
  '/admin/categories': 'Quản lý danh mục',
  '/admin/users': 'Quản lý tài khoản',
  '/admin/guides': 'Quản lý cẩm nang',
  '/admin/reviews': 'Quản lý đánh giá',
};

const AdminLayout = () => {
  const { user, loading, isAdmin, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);

  useEffect(() => {
    if (!user || !isAdmin) return;
    notificationService
      .getMyNotifications()
      .then((res) => {
        if (res?.success && res.data) {
          setUnreadCount(res.data.unread_count || 0);
        }
      })
      .catch(() => {});
  }, [user, isAdmin]);

  if (loading) {
    return (
      <div
        className="flex items-center justify-center bg-surface text-ink"
        style={{ zoom: 0.82, minHeight: 'calc(100vh / 0.82)' }}
      >
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 border-3 border-brand border-t-transparent rounded-full animate-spin" />
          <p className="text-sm text-ink-muted">Đang tải bảng điều khiển Quản trị...</p>
        </div>
      </div>
    );
  }

  if (!user || !isAdmin) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  const pageTitle = ROUTE_TITLES[location.pathname] || 'TripMate Portal';

  return (
    <div
      className="flex bg-surface text-ink font-sans antialiased"
      style={{ zoom: 0.82, minHeight: 'calc(100vh / 0.82)' }}
    >
      {/* Sidebar Admin bên trái */}
      <AdminSidebar isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Topbar Admin */}
        <header className="h-16 bg-white border-b border-slate-200/80 px-4 sm:px-6 flex items-center justify-between sticky top-0 z-40">
          <div className="flex items-center gap-2 text-xs sm:text-sm min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Mở menu quản trị"
              className="md:hidden p-2 rounded-xl text-ink-muted hover:bg-surface-soft cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>
            <Link to="/admin" className="text-slate-400 hover:text-slate-700 font-medium truncate">
              Bảng điều khiển
            </Link>
            <ChevronRight className="w-3.5 h-3.5 text-slate-300 shrink-0" />
            <span className="font-semibold text-brand truncate">{pageTitle}</span>
          </div>

          <div className="flex items-center gap-2.5 sm:gap-3">
            <Link
              to="/notifications"
              className="relative p-2 rounded-full text-ink-muted hover:text-brand hover:bg-surface-soft transition-colors"
              title="Thông báo hệ thống"
            >
              <Bell className="w-4 h-4" />
              {unreadCount > 0 && (
                <span className="absolute top-0.5 right-0.5 min-w-[15px] h-[15px] px-1 rounded-full bg-red-500 text-white text-[9px] font-bold flex items-center justify-center">
                  {unreadCount > 99 ? '99+' : unreadCount}
                </span>
              )}
            </Link>

            <div className="flex items-center gap-2.5 pl-3 border-l border-slate-200">
              <UserAvatar
                src={user.anh_dai_dien}
                name={user.ho_ten}
                sizeClass="w-8 h-8"
                className="border border-brand/30"
              />
              <div className="text-left hidden sm:block">
                <p className="text-xs font-bold text-slate-800 leading-tight">{user.ho_ten}</p>
                <p className="text-[11px] text-slate-400">{user.email || 'admin@tripmate.vn'}</p>
              </div>
              <button
                type="button"
                onClick={() => {
                  logout();
                  navigate('/login');
                }}
                title="Đăng xuất"
                className="p-2 rounded-full text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          </div>
        </header>

        {/* Content Outlet */}
        <main className="flex-1 p-4 sm:p-5 lg:p-6 overflow-y-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
};

export default AdminLayout;
