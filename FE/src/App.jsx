import React, { Suspense, lazy, useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import GuestLayout from './layouts/GuestLayout';
import AdminLayout from './layouts/AdminLayout';
import ToastContainer from './components/ToastContainer';
import { prefetchCorePagesIdle } from './utils/prefetch';

// Core Public Pages (eager load for instant first paint)
import HomePage from './pages/HomePage';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import NotFoundPage from './pages/NotFoundPage';

// Lazy-loaded Pages (bundle splitting for fast load)
const ProfilePage = lazy(() => import('./pages/ProfilePage'));
const MyTripsPage = lazy(() => import('./pages/MyTripsPage'));
const TripDetailPage = lazy(() => import('./pages/TripDetailPage'));
const DestinationsPage = lazy(() => import('./pages/DestinationsPage'));
const DestinationDetailPage = lazy(() => import('./pages/DestinationDetailPage'));
const FavoritesPage = lazy(() => import('./pages/FavoritesPage'));
const MapRoutePage = lazy(() => import('./pages/MapRoutePage'));
const WeatherPage = lazy(() => import('./pages/WeatherPage'));
const TripPlannerPage = lazy(() => import('./pages/TripPlannerPage'));
const ManualTripCreatePage = lazy(() => import('./pages/ManualTripCreatePage'));
const GuidesPage = lazy(() => import('./pages/GuidesPage'));
const ChatPage = lazy(() => import('./pages/ChatPage'));
const NotificationsPage = lazy(() => import('./pages/NotificationsPage'));

const AdminCategoriesPage = lazy(() => import('./pages/admin/AdminCategoriesPage'));
const AdminDestinationsPage = lazy(() => import('./pages/admin/AdminDestinationsPage'));
const AdminGuidesPage = lazy(() => import('./pages/admin/AdminGuidesPage'));
const AdminUsersPage = lazy(() => import('./pages/admin/AdminUsersPage'));
const AdminReviewsPage = lazy(() => import('./pages/admin/AdminReviewsPage'));
const AdminDashboardPage = lazy(() => import('./pages/admin/AdminDashboardPage'));

const PageLoader = () => (
  <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 animate-pulse">
    <div className="h-8 w-56 bg-slate-200 rounded-lg mb-3" />
    <div className="h-4 w-80 bg-slate-100 rounded mb-8" />
    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
      {[1, 2, 3].map((item) => (
        <div key={item} className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
          <div className="h-44 bg-slate-200" />
          <div className="p-4 space-y-2.5">
            <div className="h-5 w-3/4 bg-slate-200 rounded" />
            <div className="h-4 w-1/2 bg-slate-100 rounded" />
          </div>
        </div>
      ))}
    </div>
  </div>
);

function RequireAuth({ children }) {
  const { user, loading } = useAuth();
  if (loading && localStorage.getItem('token')) {
    return <PageLoader />;
  }
  if (!user) {
    return <Navigate to="/login" replace />;
  }
  return children;
}

function App() {
  useEffect(() => {
    prefetchCorePagesIdle();
  }, []);

  return (
    <AuthProvider>
      <BrowserRouter>
        <ToastContainer />
        <Suspense fallback={<PageLoader />}>
          <Routes>
          {/* Main User & Guest Layout (UI_01 - UI_25) */}
          <Route element={<GuestLayout />}>
            <Route path="/" element={<HomePage />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/profile" element={<RequireAuth><ProfilePage /></RequireAuth>} />
            <Route path="/my-trips" element={<RequireAuth><MyTripsPage /></RequireAuth>} />
            <Route path="/my-trips/:id" element={<RequireAuth><TripDetailPage /></RequireAuth>} />
            <Route path="/trips/:id" element={<RequireAuth><TripDetailPage /></RequireAuth>} />

            {/* Sprint 2: PB05 Trang Khám phá & Chi tiết địa điểm (UI_04, UI_05, UI_09, UI_10) */}
            <Route path="/destinations" element={<DestinationsPage />} />
            <Route path="/destinations/:id" element={<DestinationDetailPage />} />
            {/* Sprint 2: PB06 Trang Bản đồ & Lộ trình OSRM/TSP (UI_07, UI_12) */}
            <Route path="/map" element={<MapRoutePage />} />
            {/* Sprint 2: PB07 Trang Dự báo thời tiết 7 ngày (UI_06, UI_11) */}
            <Route path="/weather" element={<WeatherPage />} />
            {/* Sprint 2: PB08 Tạo lịch trình du lịch bằng Gemini AI (UI_17, UI_18) */}
            <Route path="/trips/ai-create" element={<RequireAuth><TripPlannerPage /></RequireAuth>} />
            <Route path="/trips/create" element={<RequireAuth><TripPlannerPage /></RequireAuth>} />
            {/* Sprint 2: PB20 Tạo lịch trình thủ công (UI_19) */}
            <Route path="/trips/manual-create" element={<RequireAuth><ManualTripCreatePage /></RequireAuth>} />
            {/* Sprint 3: PB11 Chia sẻ cẩm nang du lịch (UI_23) */}
            <Route path="/guides" element={<GuidesPage />} />
            {/* Sprint 3: PB12 Trò chuyện nhóm realtime Socket.io (UI_24) */}
            <Route path="/chat" element={<RequireAuth><ChatPage /></RequireAuth>} />
            {/* Sprint 2: PB04 Trang Danh sách yêu thích (UI_15) */}
            <Route path="/favorites" element={<RequireAuth><FavoritesPage /></RequireAuth>} />
            {/* Sprint 3: PB13 Nhận thông báo realtime (UI_25) */}
            <Route path="/notifications" element={<RequireAuth><NotificationsPage /></RequireAuth>} />
          </Route>

          {/* Admin Layout (UI_26 - UI_39) */}
          <Route path="/admin" element={<AdminLayout />}>
            <Route index element={<AdminDashboardPage />} />
            <Route path="destinations" element={<AdminDestinationsPage />} />
            <Route path="categories" element={<AdminCategoriesPage />} />
            <Route path="users" element={<AdminUsersPage />} />
            <Route path="guides" element={<AdminGuidesPage />} />
            <Route path="reviews" element={<AdminReviewsPage />} />
          </Route>

          {/* 404 Not Found */}
          <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </Suspense>
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;
