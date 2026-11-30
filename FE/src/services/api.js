import axios from 'axios';

// Tự động nhận diện URL: dùng /api khi có Vite proxy, fallback trực tiếp 127.0.0.1:5001
const getBaseURL = () => {
  if (import.meta.env.VITE_API_URL) {
    return import.meta.env.VITE_API_URL;
  }
  return '/api';
};

const api = axios.create({
  baseURL: getBaseURL(),
  timeout: 120000, // 2 phút cho AI generation
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request interceptor: tự động đính kèm JWT Bearer Token
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Response interceptor: xử lý 401 Unauthorized
api.interceptors.response.use(
  (response) => response.data,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      // Không tự chuyển trang nếu đang ở trang login/register
      if (!window.location.pathname.includes('/login') && !window.location.pathname.includes('/register')) {
        window.location.href = '/login';
      }
    }
    return Promise.reject(error.response?.data || error);
  }
);

// In-flight GET deduplication & short TTL cache cho dữ liệu danh mục ít thay đổi
const inflightGets = new Map();
const staticGetCache = new Map();
const STATIC_CACHE_RULES = [
  { pattern: /^\/destinations\/provinces/, ttl: 120_000 },
  { pattern: /^\/categories/, ttl: 120_000 },
];

const rawGet = api.get.bind(api);
api.get = (url, config = {}) => {
  const key = `${url}::${JSON.stringify(config?.params || {})}`;
  const staticRule = STATIC_CACHE_RULES.find((r) => r.pattern.test(url));
  if (staticRule) {
    const cached = staticGetCache.get(key);
    if (cached && cached.expiresAt > Date.now()) {
      return Promise.resolve(cached.data);
    }
  }

  if (inflightGets.has(key)) {
    return inflightGets.get(key);
  }

  const reqPromise = rawGet(url, config)
    .then((data) => {
      if (staticRule) {
        staticGetCache.set(key, { data, expiresAt: Date.now() + staticRule.ttl });
      }
      return data;
    })
    .finally(() => {
      inflightGets.delete(key);
    });

  inflightGets.set(key, reqPromise);
  return reqPromise;
};

export default api;
