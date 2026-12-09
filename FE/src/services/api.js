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
  { pattern: /^\/provinces/, ttl: 120_000 },
  { pattern: /^\/categories/, ttl: 120_000 },
  { pattern: /^\/weather/, ttl: 180_000 },
  { pattern: /^\/trips\/featured/, ttl: 120_000 },
  { pattern: /^\/destinations$/, ttl: 30_000 },
  { pattern: /^\/guides$/, ttl: 30_000 },
  { pattern: /^\/admin\/(stats|users|guides|reviews)$/, ttl: 45_000 },
];

const SESSION_CACHE_PREFIX = 'tm_api_cache:';

const readSessionCache = (key) => {
  try {
    const raw = sessionStorage.getItem(`${SESSION_CACHE_PREFIX}${key}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && parsed.expiresAt > Date.now()) {
      return parsed;
    }
    sessionStorage.removeItem(`${SESSION_CACHE_PREFIX}${key}`);
  } catch {
    // Bỏ qua nếu sessionStorage không khả dụng
  }
  return null;
};

const writeSessionCache = (key, data, expiresAt) => {
  try {
    sessionStorage.setItem(
      `${SESSION_CACHE_PREFIX}${key}`,
      JSON.stringify({ data, expiresAt })
    );
  } catch {
    // Bỏ qua nếu vượt quota sessionStorage
  }
};

const invalidateStaticCacheByUrl = (url = '') => {
  if (/^\/(categories|destinations|guides|admin|reviews|trips)/.test(url)) {
    for (const key of staticGetCache.keys()) {
      if (
        key.startsWith('/categories') ||
        key.startsWith('/destinations') ||
        key.startsWith('/provinces') ||
        key.startsWith('/guides') ||
        key.startsWith('/admin') ||
        key.startsWith('/reviews') ||
        key.startsWith('/trips')
      ) {
        staticGetCache.delete(key);
      }
    }
    try {
      for (let i = sessionStorage.length - 1; i >= 0; i -= 1) {
        const sKey = sessionStorage.key(i);
        if (
          sKey &&
          sKey.startsWith(SESSION_CACHE_PREFIX) &&
          /\/(categories|destinations|provinces|guides|admin|reviews|trips)/.test(sKey)
        ) {
          sessionStorage.removeItem(sKey);
        }
      }
    } catch {
      // ignore
    }
  }
};

['post', 'put', 'patch', 'delete'].forEach((method) => {
  const original = api[method].bind(api);
  api[method] = (...args) =>
    original(...args).then((res) => {
      invalidateStaticCacheByUrl(args[0]);
      return res;
    });
});

const rawGet = api.get.bind(api);
api.get = (url, config = {}) => {
  const key = `${url}::${JSON.stringify(config?.params || {})}`;
  const staticRule = STATIC_CACHE_RULES.find((r) => r.pattern.test(url));
  if (staticRule) {
    const cached = staticGetCache.get(key) || readSessionCache(key);
    if (cached && cached.expiresAt > Date.now()) {
      staticGetCache.set(key, cached);
      return Promise.resolve(cached.data);
    }
  }

  if (inflightGets.has(key)) {
    return inflightGets.get(key);
  }

  const reqPromise = rawGet(url, config)
    .then((data) => {
      if (staticRule) {
        const expiresAt = Date.now() + staticRule.ttl;
        staticGetCache.set(key, { data, expiresAt });
        writeSessionCache(key, data, expiresAt);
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
