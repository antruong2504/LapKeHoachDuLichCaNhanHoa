import React from 'react';
import { NavLink, Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { prefetchRoute } from '../utils/prefetch';
import {
  LayoutDashboard,
  MapPin,
  FolderTree,
  Users,
  BookOpen,
  Star,
  Compass,
  ArrowLeft,
  LogOut,
  X,
} from 'lucide-react';

const AdminSidebar = ({ isOpen = false, onClose = () => {} }) => {
  const { logout } = useAuth();
  const navigate = useNavigate();

  const adminNav = [
    { name: 'Tổng quan', path: '/admin', icon: LayoutDashboard },
    { name: 'Địa điểm', path: '/admin/destinations', icon: MapPin },
    { name: 'Danh mục', path: '/admin/categories', icon: FolderTree },
    { name: 'Tài khoản', path: '/admin/users', icon: Users },
    { name: 'Cẩm nang', path: '/admin/guides', icon: BookOpen },
    { name: 'Đánh giá', path: '/admin/reviews', icon: Star },
  ];

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <>
      {isOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-900/50 backdrop-blur-xs md:hidden"
          onClick={onClose}
        />
      )}
      <aside
        className={`fixed inset-y-0 left-0 z-50 w-64 bg-white text-slate-700 min-h-screen flex flex-col border-r border-slate-200/80 shrink-0 transition-transform duration-200 md:static md:translate-x-0 ${
          isOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Brand Header */}
        <div className="h-16 flex items-center justify-between px-5 border-b border-slate-100">
          <Link to="/admin" onClick={onClose} className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-full bg-brand flex items-center justify-center text-white shadow-sm">
              <Compass className="w-5 h-5" />
            </div>
            <div>
              <p className="font-extrabold text-ink text-base leading-none">TripMate</p>
              <p className="text-[11px] text-ink-muted mt-0.5">Hệ thống Du lịch</p>
            </div>
          </Link>
          <div className="flex items-center gap-1.5">
            <span className="px-2 py-0.5 text-[10px] font-bold bg-amber-100 text-amber-700 border border-amber-200 rounded-full">
              ADMIN
            </span>
            <button
              type="button"
              onClick={onClose}
              aria-label="Đóng menu"
              className="md:hidden p-1 rounded-lg text-slate-400 hover:bg-surface-soft cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

      {/* Navigation Menu */}
      <nav className="flex-1 px-4 py-5 space-y-1 overflow-y-auto">
        <p className="px-3 mb-3 text-[11px] font-bold uppercase tracking-wider text-slate-400">
          QUẢN TRỊ HỆ THỐNG
        </p>

        {adminNav.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.path}
              to={item.path}
              onMouseEnter={() => prefetchRoute(item.path)}
              onFocus={() => prefetchRoute(item.path)}
              end={item.path === '/admin'}
              onClick={onClose}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all ${
                  isActive
                    ? 'bg-brand text-white shadow-sm font-semibold'
                    : 'text-ink-muted hover:text-brand hover:bg-surface-soft'
                }`
              }
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span>{item.name}</span>
            </NavLink>
          );
        })}
      </nav>

      {/* Server Status & Return */}
      <div className="p-4 space-y-2 border-t border-slate-100">
        <div className="bg-slate-50 border border-slate-200/70 rounded-2xl p-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-700">Máy chủ TripMate</span>
            <span className="w-2 h-2 rounded-full bg-emerald-500" />
          </div>
          <p className="text-[11px] text-slate-500 mt-0.5">v2.4 • Đang hoạt động</p>
        </div>

        <Link
          to="/"
          onClick={onClose}
          className="flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-medium text-ink-muted hover:text-brand hover:bg-surface-soft transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Về trang chủ TripMate</span>
        </Link>

        <button
          type="button"
          onClick={handleLogout}
          className="w-full flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span>Đăng xuất</span>
        </button>
      </div>
    </aside>
    </>
  );
};

export default AdminSidebar;
