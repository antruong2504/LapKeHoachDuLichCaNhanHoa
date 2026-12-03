import axios from 'axios';
import dotenv from 'dotenv';

dotenv.config();

const OPENWEATHER_API_KEY = process.env.OPENWEATHER_API_KEY;
const OWM_BASE_URL = 'https://api.openweathermap.org/data/2.5';
const OPEN_METEO_URL = 'https://api.open-meteo.com/v1/forecast';
const OPEN_METEO_GEO_URL = 'https://geocoding-api.open-meteo.com/v1/search';

// Bộ đệm cache 10 phút (kèm ngày UTC+7) để dữ liệu cập nhật từng ngày và luôn mới
const weatherCache = new Map();
const geoCache = new Map();
const CACHE_TTL_MS = 10 * 60 * 1000;

const getTodayVNDateString = () =>
  new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' });

const buildFallback7Days = () => {
  const base = new Date(`${getTodayVNDateString()}T00:00:00+07:00`);
  const samples = [
    { nhiet_do: 29, min: 25, max: 32, mo_ta: 'Nắng nhẹ', icon: '02d', do_am: 72, gio_kmh: 12 },
    { nhiet_do: 30, min: 25, max: 33, mo_ta: 'Trời trong xanh', icon: '01d', do_am: 68, gio_kmh: 10 },
    { nhiet_do: 28, min: 24, max: 31, mo_ta: 'Có mây rải rác', icon: '03d', do_am: 75, gio_kmh: 14 },
    { nhiet_do: 27, min: 23, max: 29, mo_ta: 'Khả năng mưa rào nhẹ', icon: '10d', do_am: 82, gio_kmh: 18 },
    { nhiet_do: 28, min: 24, max: 31, mo_ta: 'Mát mẻ', icon: '02d', do_am: 74, gio_kmh: 11 },
    { nhiet_do: 29, min: 24, max: 32, mo_ta: 'Nắng nhẹ, ít mây', icon: '02d', do_am: 70, gio_kmh: 12 },
    { nhiet_do: 30, min: 25, max: 33, mo_ta: 'Trời quang đãng', icon: '01d', do_am: 69, gio_kmh: 11 },
  ];
  return samples.map((s, idx) => {
    const d = new Date(base.getTime() + idx * 86400000);
    return {
      ngay: d.toLocaleDateString('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' }),
      nhiet_do: s.nhiet_do,
      nhiet_do_min: s.min,
      nhiet_do_max: s.max,
      mo_ta: s.mo_ta,
      icon: s.icon,
      do_am: s.do_am,
      gio_kmh: s.gio_kmh,
    };
  });
};

export const geocodeCityName = async (cityName) => {
  if (!cityName) return null;
  const key = cityName.trim().toLowerCase();
  if (geoCache.has(key)) return geoCache.get(key);

  try {
    const res = await axios.get(OPEN_METEO_GEO_URL, {
      params: { name: cityName.trim(), count: 1, language: 'vi', format: 'json' },
      timeout: 5000,
    });
    const first = res.data?.results?.[0];
    if (first) {
      const coords = {
        lat: first.latitude,
        lon: first.longitude,
        resolvedName: first.name,
      };
      geoCache.set(key, coords);
      return coords;
    }
  } catch (err) {
    console.warn('Geocoding fallback:', err.message);
  }
  return null;
};

const mapWmoCode = (code) => {
  if (code === 0) return { mo_ta: 'Trời quang đãng', icon: '01d' };
  if (code === 1 || code === 2) return { mo_ta: 'Nắng nhẹ, ít mây', icon: '02d' };
  if (code === 3) return { mo_ta: 'Nhiều mây', icon: '04d' };
  if (code === 45 || code === 48) return { mo_ta: 'Có sương mù', icon: '50d' };
  if (code >= 51 && code <= 57) return { mo_ta: 'Mưa phùn nhẹ', icon: '09d' };
  if (code >= 61 && code <= 67) return { mo_ta: 'Có mưa', icon: '10d' };
  if (code >= 80 && code <= 82) return { mo_ta: 'Mưa rào rải rác', icon: '09d' };
  if (code >= 95) return { mo_ta: 'Có dông', icon: '11d' };
  return { mo_ta: 'Có mây rải rác', icon: '03d' };
};

const estimateVisibilityKm = (code, currentVisMeters) => {
  if (currentVisMeters != null) return Math.max(1, Math.round(currentVisMeters / 1000));
  if (code === 45 || code === 48) return 2;
  if (code >= 95) return 5;
  if (code >= 61 && code <= 82) return 7;
  if (code >= 51 && code <= 57) return 8;
  return 10;
};

const fetchFromOpenMeteo = async (lat, lon, cityName) => {
  const response = await axios.get(OPEN_METEO_URL, {
    params: {
      latitude: lat,
      longitude: lon,
      current: 'temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m,visibility',
      daily: 'weather_code,temperature_2m_max,temperature_2m_min,apparent_temperature_max,wind_speed_10m_max,relative_humidity_2m_mean,precipitation_probability_max,uv_index_max',
      timezone: 'Asia/Ho_Chi_Minh',
      forecast_days: 7,
    },
    timeout: 8000,
  });

  const { current, daily } = response.data;
  const dailyForecasts = (daily?.time || []).map((dateStr, idx) => {
    const dayCode = idx === 0 && current?.weather_code != null ? current.weather_code : daily.weather_code?.[idx];
    const mapped = mapWmoCode(dayCode);
    const tMin = Math.round(daily.temperature_2m_min?.[idx] ?? 24);
    const tMax = Math.round(daily.temperature_2m_max?.[idx] ?? 30);
    const temp = idx === 0 && current?.temperature_2m != null
      ? Math.round(current.temperature_2m)
      : Math.round((tMin + tMax) / 2);
    return {
      ngay: dateStr,
      nhiet_do: temp,
      nhiet_do_min: tMin,
      nhiet_do_max: tMax,
      cam_giac_nhu: idx === 0 && current?.apparent_temperature != null
        ? Math.round(current.apparent_temperature)
        : Math.round(daily.apparent_temperature_max?.[idx] ?? temp),
      do_am: Math.round(
        idx === 0 && current?.relative_humidity_2m != null
          ? current.relative_humidity_2m
          : (daily.relative_humidity_2m_mean?.[idx] ?? 75)
      ),
      mo_ta: mapped.mo_ta,
      icon: mapped.icon,
      gio_kmh: Math.round(
        idx === 0 && current?.wind_speed_10m != null
          ? current.wind_speed_10m
          : (daily.wind_speed_10m_max?.[idx] ?? 12)
      ),
      kha_nang_mua:
        daily.precipitation_probability_max?.[idx] != null
          ? Math.round(daily.precipitation_probability_max[idx])
          : 0,
      chi_so_uv:
        daily.uv_index_max?.[idx] != null
          ? Math.round(daily.uv_index_max[idx])
          : 3,
      tam_nhin_km: estimateVisibilityKm(
        dayCode,
        idx === 0 ? current?.visibility : null
      ),
    };
  });

  const currentMapped = mapWmoCode(current?.weather_code);
  return {
    tinh_thanh: cityName,
    nguon: 'open-meteo',
    hien_tai: {
      ngay: dailyForecasts[0]?.ngay,
      nhiet_do: Math.round(current?.temperature_2m ?? dailyForecasts[0]?.nhiet_do ?? 28),
      nhiet_do_min: dailyForecasts[0]?.nhiet_do_min ?? 24,
      nhiet_do_max: dailyForecasts[0]?.nhiet_do_max ?? 31,
      cam_giac_nhu: Math.round(current?.apparent_temperature ?? current?.temperature_2m ?? 28),
      do_am: Math.round(current?.relative_humidity_2m ?? 75),
      mo_ta: currentMapped.mo_ta,
      icon: currentMapped.icon,
      gio_kmh: Math.round(current?.wind_speed_10m ?? 12),
      kha_nang_mua: dailyForecasts[0]?.kha_nang_mua ?? null,
      chi_so_uv: dailyForecasts[0]?.chi_so_uv ?? null,
      tam_nhin_km:
        current?.visibility != null ? Math.round(current.visibility / 1000) : 10,
    },
    du_bao_5_ngay: dailyForecasts,
  };
};

/**
 * Lấy dự báo thời tiết theo tọa độ (vi_do, kinh_do) hoặc tên tỉnh thành (PB07)
 */
export const getWeatherForecast = async (lat, lon, cityName = 'Hà Nội') => {
  const todayVN = getTodayVNDateString();
  const cacheKey = `${lat}_${lon}_${cityName}_${todayVN}`;
  const cached = weatherCache.get(cacheKey);

  if (cached && Date.now() - cached.timestamp < CACHE_TTL_MS) {
    return cached.data;
  }

  // 1. Ưu tiên Open-Meteo thời gian thực để luôn có đủ 7 ngày cập nhật từng ngày (UTC+7)
  try {
    const realResult = await fetchFromOpenMeteo(lat || 21.0285, lon || 105.8542, cityName);
    if (Array.isArray(realResult?.du_bao_5_ngay) && realResult.du_bao_5_ngay.length >= 7) {
      weatherCache.set(cacheKey, { data: realResult, timestamp: Date.now() });
      return realResult;
    }
  } catch (meteoErr) {
    console.warn('Open-Meteo tạm thời lỗi, thử OpenWeatherMap:', meteoErr.message);
  }

  // 2. Dự phòng bằng OpenWeatherMap nếu có API key hợp lệ
  if (OPENWEATHER_API_KEY) {
    try {
      let url = `${OWM_BASE_URL}/forecast?lat=${lat}&lon=${lon}&units=metric&lang=vi&appid=${OPENWEATHER_API_KEY}`;
      if (!lat || !lon) {
        url = `${OWM_BASE_URL}/forecast?q=${encodeURIComponent(cityName)},VN&units=metric&lang=vi&appid=${OPENWEATHER_API_KEY}`;
      }

      const response = await axios.get(url, { timeout: 6000 });
      const list = response.data.list || [];

      const dailyForecasts = [];
      const seenDays = new Set();

      for (const item of list) {
        const dateStr = item.dt_txt.split(' ')[0];
        if (!seenDays.has(dateStr)) {
          seenDays.add(dateStr);
          dailyForecasts.push({
            ngay: dateStr,
            nhiet_do: Math.round(item.main.temp),
            nhiet_do_min: Math.round(item.main.temp_min),
            nhiet_do_max: Math.round(item.main.temp_max),
            do_am: item.main.humidity,
            mo_ta: item.weather[0]?.description || 'Trời nắng',
            icon: item.weather[0]?.icon || '01d',
            gio_kmh: Math.round(item.wind.speed * 3.6),
          });
        }
      }

      const result = {
        tinh_thanh: response.data.city?.name || cityName,
        nguon: 'openweathermap',
        hien_tai: dailyForecasts[0] || {
          nhiet_do: 28,
          mo_ta: 'Trời quang đãng',
          icon: '01d',
          do_am: 70,
          gio_kmh: 15,
        },
        du_bao_5_ngay: dailyForecasts,
      };

      weatherCache.set(cacheKey, { data: result, timestamp: Date.now() });
      return result;
    } catch (owmErr) {
      console.warn('OpenWeatherMap không khả dụng (dùng dữ liệu dự phòng):', owmErr.message);
    }
  }

  // 3. Fallback cuối cùng khi mất kết nối mạng hoàn toàn (không cache để tự thử lại lần sau)
  const fallbackDays = buildFallback7Days();
  return {
    tinh_thanh: cityName,
    nguon: 'fallback',
    hien_tai: {
      ...fallbackDays[0],
      mo_ta: 'Nắng nhẹ, gió mát',
    },
    du_bao_5_ngay: fallbackDays,
  };
};
