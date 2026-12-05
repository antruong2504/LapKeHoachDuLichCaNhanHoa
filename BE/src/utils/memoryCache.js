const cacheStore = new Map();
const MAX_CACHE_ENTRIES = 250;

/**
 * Lấy dữ liệu từ cache RAM hoặc thực thi loader nếu hết hạn / chưa có.
 * @param {string} key
 * @param {number} ttlMs
 * @param {() => Promise<any>} loader
 */
export const getOrSetCache = async (key, ttlMs, loader) => {
  const entry = cacheStore.get(key);
  if (entry && entry.expiresAt > Date.now()) {
    return entry.value;
  }
  const value = await loader();
  if (cacheStore.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = cacheStore.keys().next().value;
    cacheStore.delete(oldestKey);
  }
  cacheStore.set(key, {
    value,
    expiresAt: Date.now() + ttlMs,
  });
  return value;
};

/**
 * Middleware cache phản hồi JSON cho các endpoint GET công khai.
 * Giúp giảm độ trễ mạng từ Cloud DB (~1.5-4s) xuống ~2-10ms cho các lần truy cập lặp lại.
 */
export const cacheResponse = (prefix, ttlMs = 120_000) => (req, res, next) => {
  if (req.method !== 'GET') return next();

  const roleScope = req.user?.vai_tro === 'admin' ? 'admin:' : 'public:';
  const key = `${prefix}${roleScope}${req.originalUrl}`;
  const cached = cacheStore.get(key);

  if (cached && cached.expiresAt > Date.now()) {
    res.set('X-Cache', 'HIT');
    res.set('Cache-Control', 'public, max-age=30, stale-while-revalidate=60');
    return res.status(200).json(cached.payload);
  }

  if (cached) {
    cacheStore.delete(key);
  }

  const originalJson = res.json.bind(res);
  res.json = (body) => {
    if (res.statusCode >= 200 && res.statusCode < 300 && body && body.success !== false) {
      if (cacheStore.size >= MAX_CACHE_ENTRIES) {
        const oldestKey = cacheStore.keys().next().value;
        cacheStore.delete(oldestKey);
      }
      cacheStore.set(key, {
        payload: body,
        expiresAt: Date.now() + ttlMs,
      });
      res.set('X-Cache', 'MISS');
      res.set('Cache-Control', 'public, max-age=30, stale-while-revalidate=60');
    }
    return originalJson(body);
  };

  next();
};

/**
 * Xóa toàn bộ cache theo danh sách tiền tố (prefix)
 */
export const invalidateCache = (prefixes = []) => {
  const list = Array.isArray(prefixes) ? prefixes : [prefixes];
  if (list.length === 0) {
    cacheStore.clear();
    return;
  }
  for (const key of cacheStore.keys()) {
    if (list.some((p) => key.startsWith(p))) {
      cacheStore.delete(key);
    }
  }
};

/**
 * Middleware tự động xóa cache liên quan khi có thao tác thêm/sửa/xóa thành công
 */
export const invalidateOnMutation = (prefixes) => (req, res, next) => {
  res.on('finish', () => {
    if (res.statusCode >= 200 && res.statusCode < 400) {
      invalidateCache(prefixes);
    }
  });
  next();
};

/**
 * Cache theo từng người dùng (req.user.id) cho các endpoint GET cá nhân.
 */
export const cacheUserResponse = (prefix, ttlMs = 45_000) => (req, res, next) => {
  if (req.method !== 'GET' || !req.user?.id) return next();

  const userPrefix = `${prefix}${req.user.id.toString()}:`;
  const key = `${userPrefix}${req.originalUrl}`;
  const cached = cacheStore.get(key);

  if (cached && cached.expiresAt > Date.now()) {
    res.set('X-Cache', 'HIT');
    res.set('Cache-Control', 'private, max-age=10');
    return res.status(200).json(cached.payload);
  }

  if (cached) cacheStore.delete(key);

  const originalJson = res.json.bind(res);
  res.json = (body) => {
    if (res.statusCode >= 200 && res.statusCode < 300 && body && body.success !== false) {
      if (cacheStore.size >= MAX_CACHE_ENTRIES) {
        const oldestKey = cacheStore.keys().next().value;
        cacheStore.delete(oldestKey);
      }
      cacheStore.set(key, { payload: body, expiresAt: Date.now() + ttlMs });
      res.set('X-Cache', 'MISS');
    }
    return originalJson(body);
  };

  next();
};

/**
 * Xóa cache của chính người dùng hiện tại khi phát sinh mutation
 */
export const invalidateUserOnMutation = (prefixes) => (req, res, next) => {
  res.on('finish', () => {
    if (res.statusCode >= 200 && res.statusCode < 400 && req.user?.id) {
      const list = Array.isArray(prefixes) ? prefixes : [prefixes];
      const uid = req.user.id.toString();
      invalidateCache(list.map((p) => `${p}${uid}:`));
    }
  });
  next();
};
