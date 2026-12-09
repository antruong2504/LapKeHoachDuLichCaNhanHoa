import api from '../services/api';

const prefetchedPaths = new Set();
const prefetchedDataAt = new Map();
const pendingTimers = new Map();
const DATA_PREFETCH_DEBOUNCE_MS = 150;
const DATA_PREFETCH_COOLDOWN_MS = 30_000;

const ROUTE_IMPORTERS = {
  '/destinations': () => import('../pages/DestinationsPage'),
  '/map': () => import('../pages/MapRoutePage'),
  '/weather': () => import('../pages/WeatherPage'),
  '/trips/ai-create': () => import('../pages/TripPlannerPage'),
  '/trips/manual-create': () => import('../pages/ManualTripCreatePage'),
  '/guides': () => import('../pages/GuidesPage'),
  '/my-trips': () => import('../pages/MyTripsPage'),
  '/favorites': () => import('../pages/FavoritesPage'),
  '/chat': () => import('../pages/ChatPage'),
  '/notifications': () => import('../pages/NotificationsPage'),
  '/profile': () => import('../pages/ProfilePage'),
  '/admin': () => import('../pages/admin/AdminDashboardPage'),
  '/admin/destinations': () => import('../pages/admin/AdminDestinationsPage'),
  '/admin/categories': () => import('../pages/admin/AdminCategoriesPage'),
  '/admin/users': () => import('../pages/admin/AdminUsersPage'),
  '/admin/guides': () => import('../pages/admin/AdminGuidesPage'),
  '/admin/reviews': () => import('../pages/admin/AdminReviewsPage'),
};

// Chỉ prefetch dữ liệu API nhẹ, công khai / danh mục tham chiếu (có cache).
// KHÔNG prefetch các API nặng (Gemini AI, OSRM) hoặc dữ liệu riêng tư người dùng.
const DATA_PREFETCHERS = {
  '/destinations': () =>
    Promise.allSettled([
      api.get('/destinations/provinces'),
      api.get('/categories/tree'),
      api.get('/destinations', { params: { page: 1, limit: 10 } }),
    ]),
  '/guides': () => api.get('/guides'),
  '/weather': () => api.get('/weather', { params: { city: 'Hà Nội' } }),
  '/map': () => api.get('/destinations/provinces'),
  '/trips/ai-create': () =>
    Promise.allSettled([api.get('/destinations/provinces'), api.get('/categories/tree')]),
  '/trips/manual-create': () => api.get('/destinations/provinces'),
};

/**
 * Tải trước chunk JS của trang (an toàn, không gọi API/DB).
 * @param {string} path
 */
export const prefetchRoute = (path) => {
  if (!path || prefetchedPaths.has(path)) return;
  const loader = ROUTE_IMPORTERS[path];
  if (!loader) return;
  prefetchedPaths.add(path);
  loader().catch(() => {
    prefetchedPaths.delete(path);
  });
};

/**
 * Khi hover vào menu: tải ngay JS chunk và đợi 150ms mới tải dữ liệu nhẹ phù hợp từng trang.
 * @param {string} path
 */
export const scheduleRoutePrefetch = (path) => {
  prefetchRoute(path);
  if (!DATA_PREFETCHERS[path]) return;

  const lastAt = prefetchedDataAt.get(path) || 0;
  if (Date.now() - lastAt < DATA_PREFETCH_COOLDOWN_MS) return;

  if (pendingTimers.has(path)) return;
  const timerId = setTimeout(() => {
    pendingTimers.delete(path);
    prefetchedDataAt.set(path, Date.now());
    Promise.resolve(DATA_PREFETCHERS[path]()).catch(() => {});
  }, DATA_PREFETCH_DEBOUNCE_MS);
  pendingTimers.set(path, timerId);
};

/**
 * Hủy tải dữ liệu nếu người dùng chỉ lướt chuột qua nhanh (< 150ms).
 * @param {string} path
 */
export const cancelRoutePrefetch = (path) => {
  const timerId = pendingTimers.get(path);
  if (timerId) {
    clearTimeout(timerId);
    pendingTimers.delete(path);
  }
};

let idlePrefetchStarted = false;

/**
 * Tự động tải trước chunk JS của các trang chính và làm ấm dữ liệu nhẹ khi trình duyệt rảnh,
 * giúp chuyển trang gần như tức thì khi người dùng bấm menu.
 */
export const prefetchCorePagesIdle = () => {
  if (idlePrefetchStarted || typeof window === 'undefined') return;
  idlePrefetchStarted = true;

  const coreRoutes = [
    '/destinations',
    '/map',
    '/weather',
    '/trips/ai-create',
    '/guides',
    '/my-trips',
    '/favorites',
    '/chat',
    '/notifications',
  ];

  const run = () => {
    coreRoutes.forEach((path, idx) => {
      setTimeout(() => {
        prefetchRoute(path);
        if (DATA_PREFETCHERS[path] && idx < 4) {
          const lastAt = prefetchedDataAt.get(path) || 0;
          if (Date.now() - lastAt >= DATA_PREFETCH_COOLDOWN_MS) {
            prefetchedDataAt.set(path, Date.now());
            Promise.resolve(DATA_PREFETCHERS[path]()).catch(() => {});
          }
        }
      }, idx * 120);
    });
  };

  if ('requestIdleCallback' in window) {
    window.requestIdleCallback(run, { timeout: 2500 });
  } else {
    setTimeout(run, 1200);
  }
};
