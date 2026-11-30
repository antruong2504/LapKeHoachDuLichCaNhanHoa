import React from 'react';
import { Outlet, Navigate, useLocation, Link } from 'react-router-dom';
import AdminSidebar from '../components/AdminSidebar';
import { useAuth } from '../context/AuthContext';
import { Bell, ChevronRight } from 'lucide-react';

const ROUTE_TITLES = {
  '/admin': 'Tổng quan',
  '/admin/destinations': 'Quản lý địa điểm',
  '/admin/categories': 'Quản lý danh mục',
  '/admin/users': 'Quản lý tài khoản',
  '/admin/guides': 'Quản lý cẩm nang',
  '/admin/reviews': 'Quản lý đánh giá',
};

const AdminLayout = () => {
  const { user, loading, isAdmin } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-surface text-ink">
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
    <div className="min-h-screen flex bg-surface text-ink font-sans antialiased">
      {/* Sidebar Admin bên trái */}
      <AdminSidebar />

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Topbar Admin */}
        <header className="h-16 bg-white border-b border-slate-200/80 px-6 flex items-center justify-between sticky top-0 z-40">
          <div className="flex items-center gap-2 text-xs sm:text-sm">
            <Link to="/admin" className="text-slate-400 hover:text-slate-700 font-medium">
              Bảng điều khiển
            </Link>
            <ChevronRight className="w-3.5 h-3.5 text-slate-300" />
            <span className="font-semibold text-brand">{pageTitle}</span>
          </div>

          <div className="flex items-center gap-3">
            <Link
              to="/notifications"
              className="p-2 rounded-full text-ink-muted hover:text-brand hover:bg-surface-soft transition-colors"
              title="Thông báo hệ thống"
            >
              <Bell className="w-4 h-4" />
            </Link>

            <div className="flex items-center gap-2.5 pl-3 border-l border-slate-200">
              {user.anh_dai_dien ? (
                <img
                  src={user.anh_dai_dien}
                  alt={user.ho_ten}
                  className="w-8 h-8 rounded-full object-cover border border-brand/30"
                />
              ) : (
                <div className="w-8 h-8 rounded-full bg-brand text-white text-xs font-bold flex items-center justify-center">
                  {user.ho_ten?.[0]?.toUpperCase() || 'A'}
                </div>
              )}
              <div className="text-left hidden sm:block">
                <p className="text-xs font-bold text-slate-800 leading-tight">{user.ho_ten}</p>
                <p className="text-[11px] text-slate-400">{user.email || 'admin@tripmate.vn'}</p>
              </div>
            </div>
          </div>
        </header>

        {/* Content Outlet */}
        <main className="flex-1 p-5 sm:p-6 lg:p-8 overflow-y-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
};

export default AdminLayout;
