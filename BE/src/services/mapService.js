import axios from 'axios';
import dotenv from 'dotenv';
dotenv.config();

const OSRM_BASE_URL = process.env.OSRM_BASE_URL || 'https://router.project-osrm.org';
const MAPS_USER_AGENT = process.env.MAPS_USER_AGENT || 'TripMate/1.0 (Educational Capstone Project)';
const osrmCache = new Map();
const OSRM_CACHE_TTL_MS = 30 * 60 * 1000;

// Trục hành lang Quốc lộ 1A / Cao tốc Bắc-Nam giữ lộ trình OSRM chạy hoàn toàn trong lãnh thổ Việt Nam
const VN_DOMESTIC_CORRIDOR = [
  { vi_do: 10.8231, kinh_do: 106.6297 }, // TP. Hồ Chí Minh
  { vi_do: 10.9289, kinh_do: 108.1021 }, // Phan Thiết
  { vi_do: 12.2388, kinh_do: 109.1967 }, // Nha Trang
  { vi_do: 13.7830, kinh_do: 109.2197 }, // Quy Nhơn
  { vi_do: 16.0544, kinh_do: 108.2022 }, // Đà Nẵng
  { vi_do: 16.8163, kinh_do: 107.1003 }, // Đông Hà
  { vi_do: 18.6796, kinh_do: 105.6813 }, // Vinh
  { vi_do: 20.2506, kinh_do: 105.9745 }, // Ninh Bình
  { vi_do: 21.0285, kinh_do: 105.8542 }, // Hà Nội
];

const isInsideVietnam = (lat, lon) =>
  lat >= 8.1 && lat <= 23.5 && lon >= 102.1 && lon <= 109.6;

const injectDomesticVietnamCorridor = (coordinates) => {
  if (!Array.isArray(coordinates) || coordinates.length < 2) return coordinates;
  const expanded = [coordinates[0]];

  for (let i = 0; i < coordinates.length - 1; i++) {
    const a = coordinates[i];
    const b = coordinates[i + 1];
    const latA = Number(a.vi_do);
    const lonA = Number(a.kinh_do);
    const latB = Number(b.vi_do);
    const lonB = Number(b.kinh_do);

    if (isInsideVietnam(latA, lonA) && isInsideVietnam(latB, lonB) && Math.abs(latB - latA) >= 2.2) {
      const goingNorth = latB > latA;
      const minLat = Math.min(latA, latB) + 0.4;
      const maxLat = Math.max(latA, latB) - 0.4;
      const via = VN_DOMESTIC_CORRIDOR
        .filter((wp) => wp.vi_do >= minLat && wp.vi_do <= maxLat)
        .sort((p1, p2) => (goingNorth ? p1.vi_do - p2.vi_do : p2.vi_do - p1.vi_do));

      expanded.push(...via);
    }
    expanded.push(b);
  }

  return expanded;
};

/**
 * Tính khoảng cách đường chim bay giữa 2 tọa độ (Haversine Formula - km)
 */
export const calculateHaversineDistance = (lat1, lon1, lat2, lon2) => {
  const R = 6371; // Bán kính Trái Đất theo km
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c * 100) / 100; // km làm tròn 2 chữ số
};

/**
 * Thuật toán TSP chính xác (Held-Karp Dynamic Programming):
 * Tìm thứ tự tham quan có tổng quãng đường ngắn nhất tuyệt đối (PB06 - tối đa 10 địa điểm).
 */
export const optimizeRouteOrder = (startPoint, places, returnToStart = false) => {
  if (!places || places.length === 0) return [];
  if (places.length === 1) return places;

  // Giới hạn tối đa 10 địa điểm theo quy định PB06
  const limitedPlaces = places.slice(0, 10);
  const n = limitedPlaces.length;

  const distFromStart = limitedPlaces.map((p) =>
    calculateHaversineDistance(
      Number(startPoint.vi_do),
      Number(startPoint.kinh_do),
      Number(p.vi_do),
      Number(p.kinh_do)
    )
  );

  const dist = Array.from({ length: n }, () => new Array(n).fill(0));
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      const d = calculateHaversineDistance(
        Number(limitedPlaces[i].vi_do),
        Number(limitedPlaces[i].kinh_do),
        Number(limitedPlaces[j].vi_do),
        Number(limitedPlaces[j].kinh_do)
      );
      dist[i][j] = d;
      dist[j][i] = d;
    }
  }

  const numMasks = 1 << n;
  const dp = new Float64Array(numMasks * n).fill(Infinity);
  const parent = new Int8Array(numMasks * n).fill(-1);

  for (let i = 0; i < n; i++) {
    dp[(1 << i) * n + i] = distFromStart[i];
  }

  for (let mask = 1; mask < numMasks; mask++) {
    for (let last = 0; last < n; last++) {
      if ((mask & (1 << last)) === 0) continue;
      const curCost = dp[mask * n + last];
      if (!Number.isFinite(curCost)) continue;

      for (let next = 0; next < n; next++) {
        if (mask & (1 << next)) continue;
        const nextMask = mask | (1 << next);
        const nextIdx = nextMask * n + next;
        const cand = curCost + dist[last][next];
        if (cand < dp[nextIdx]) {
          dp[nextIdx] = cand;
          parent[nextIdx] = last;
        }
      }
    }
  }

  const fullMask = numMasks - 1;
  let bestLast = 0;
  let bestTotal = Infinity;
  for (let last = 0; last < n; last++) {
    const total = dp[fullMask * n + last] + (returnToStart ? distFromStart[last] : 0);
    if (total < bestTotal) {
      bestTotal = total;
      bestLast = last;
    }
  }

  const orderIndices = new Array(n);
  let mask = fullMask;
  let curr = bestLast;
  for (let pos = n - 1; pos >= 0; pos--) {
    orderIndices[pos] = curr;
    const prev = parent[mask * n + curr];
    mask ^= 1 << curr;
    curr = prev;
  }

  return orderIndices.map((idx) => limitedPlaces[idx]);
};

/**
 * Gọi OSRM Routing API để lấy lộ trình polyline thực tế, khoảng cách và thời gian di chuyển
 */
export const fetchOsrmRoute = async (coordinates) => {
  try {
    if (!coordinates || coordinates.length < 2) {
      return { totalDistanceKm: 0, totalDurationMin: 0, geometry: null };
    }

    // Chèn các điểm trục nội địa Việt Nam cho các chặng dài Bắc-Nam để OSRM không đi xuyên Lào / Campuchia
    const routedCoords = injectDomesticVietnamCorridor(coordinates);

    // Format OSRM: {lon1},{lat1};{lon2},{lat2};...
    const coordsString = routedCoords
      .map((c) => `${Number(c.kinh_do).toFixed(4)},${Number(c.vi_do).toFixed(4)}`)
      .join(';');

    const cached = osrmCache.get(coordsString);
    if (cached && Date.now() - cached.timestamp < OSRM_CACHE_TTL_MS) {
      return cached.data;
    }

    const requestOsrm = async (overviewMode, timeoutMs) => {
      const url = `${OSRM_BASE_URL}/route/v1/driving/${coordsString}?overview=${overviewMode}&geometries=geojson`;
      return axios.get(url, {
        headers: { 'User-Agent': MAPS_USER_AGENT },
        timeout: timeoutMs,
      });
    };

    let response;
    try {
      response = await requestOsrm('full', 12000);
    } catch {
      response = await requestOsrm('simplified', 10000);
    }

    if (response.data && response.data.routes && response.data.routes.length > 0) {
      const primaryRoute = response.data.routes[0];
      const legs = (primaryRoute.legs || []).map((leg) => ({
        distanceKm: Math.round((leg.distance / 1000) * 10) / 10,
        durationMin: Math.max(1, Math.round(leg.duration / 60)),
      }));
      const result = {
        totalDistanceKm: Math.round((primaryRoute.distance / 1000) * 10) / 10,
        totalDurationMin: Math.round(primaryRoute.duration / 60),
        legs,
        geometry: primaryRoute.geometry, // GeoJSON Coordinates [ [lon, lat], ... ]
        is_estimated: false,
        canh_bao: null,
        osrm_error: null,
      };
      osrmCache.set(coordsString, { data: result, timestamp: Date.now() });
      return result;
    }

    // Fallback: tính xấp xỉ bằng Haversine nếu OSRM không có route
    return calculateFallbackRoute(coordinates, 'Dịch vụ định tuyến OSRM không trả về lộ trình');
  } catch (error) {
    console.warn('OSRM routing request warning (fallback to Haversine):', error.message);
    return calculateFallbackRoute(coordinates, error.message);
  }
};

const calculateFallbackRoute = (coordinates, errorMessage = 'Không thể kết nối dịch vụ OSRM') => {
  let totalKm = 0;
  let totalMin = 0;
  const legs = [];
  for (let i = 0; i < coordinates.length - 1; i++) {
    const distKm = calculateHaversineDistance(
      Number(coordinates[i].vi_do),
      Number(coordinates[i].kinh_do),
      Number(coordinates[i + 1].vi_do),
      Number(coordinates[i + 1].kinh_do)
    );
    const roadKm = Math.round(distKm * 1.25 * 10) / 10; // Hệ số đường bộ thực tế
    const speedKmh = roadKm > 40 ? 50 : 30;
    const durationMin = Math.max(5, Math.round((roadKm / speedKmh) * 60));
    totalKm += roadKm;
    totalMin += durationMin;
    legs.push({ distanceKm: roadKm, durationMin });
  }
  return {
    totalDistanceKm: Math.round(totalKm * 10) / 10,
    totalDurationMin: totalMin,
    legs,
    geometry: null,
    is_estimated: true,
    canh_bao:
      'Không thể kết nối dịch vụ bản đồ OSRM. Quãng đường và thời gian đang được ước lượng; vui lòng thử lại sau.',
    osrm_error: errorMessage,
  };
};
