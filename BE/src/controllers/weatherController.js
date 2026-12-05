import { getWeatherForecast, geocodeCityName } from '../services/weatherService.js';
import prisma from '../config/db.js';
import { createAndEmitNotification } from './notificationController.js';
import { parsePositiveBigInt } from '../utils/parseId.js';

const CITY_COORDS = {
  'Đà Nẵng': { lat: 16.0544, lon: 108.2022 },
  'Hà Nội': { lat: 21.0285, lon: 105.8542 },
  'Hồ Chí Minh': { lat: 10.8231, lon: 106.6297 },
  'TP. Hồ Chí Minh': { lat: 10.8231, lon: 106.6297 },
  'Thừa Thiên Huế': { lat: 16.4637, lon: 107.5909 },
  'Quảng Nam': { lat: 15.5684, lon: 108.2862 },
  'Khánh Hòa': { lat: 12.2388, lon: 109.1967 },
  'Lâm Đồng': { lat: 11.9404, lon: 108.4583 },
  'Đà Lạt': { lat: 11.9404, lon: 108.4583 },
  'Sa Pa': { lat: 22.3364, lon: 103.8438 },
  'Lào Cai': { lat: 22.3364, lon: 103.8438 },
  'Phú Quốc': { lat: 10.2899, lon: 103.984 },
  'Kiên Giang': { lat: 10.2899, lon: 103.984 },
  'Hạ Long': { lat: 20.9517, lon: 107.0748 },
  'Quảng Ninh': { lat: 20.9517, lon: 107.0748 },
  'Cần Thơ': { lat: 10.0452, lon: 105.7469 },
};

const resolveCityCoords = async (cityName) => {
  const match = Object.keys(CITY_COORDS).find((k) =>
    cityName.toLowerCase().includes(k.toLowerCase())
  );
  if (match) {
    return { ...CITY_COORDS[match], resolvedName: cityName };
  }

  const parenMatch = cityName.match(/^(.*?)\((.*?)\)$/);
  const candidates = parenMatch
    ? [parenMatch[2].trim(), parenMatch[1].trim(), cityName]
    : [cityName];

  for (const candidate of candidates.filter(Boolean)) {
    const geo = await geocodeCityName(candidate);
    if (geo) {
      return {
        lat: geo.lat,
        lon: geo.lon,
        resolvedName: geo.resolvedName || cityName,
      };
    }
  }
  return null;
};

// @desc  Lấy dự báo thời tiết 7 ngày (PB07, UI_06, UI_11)
// @route GET /api/weather
export const getWeather = async (req, res) => {
  try {
    const { tinh_thanh_id, vi_do, kinh_do, city } = req.query;

    let cityName = city || 'Đà Nẵng';
    let lat = vi_do ? Number(vi_do) : null;
    let lon = kinh_do ? Number(kinh_do) : null;

    // Nếu truyền tinh_thanh_id, tra cứu tên tỉnh thành từ CSDL
    if (tinh_thanh_id) {
      const provId = parsePositiveBigInt(tinh_thanh_id);
      if (!provId) {
        return res.status(400).json({
          success: false,
          message: 'Mã tỉnh / thành phố không hợp lệ',
        });
      }
      const province = await prisma.tinh_thanh_phos.findUnique({
        where: { id: provId },
      });
      if (province) {
        cityName = province.ten_tinh_thanh;
      }
    }

    // Tọa độ mặc định cho các tỉnh thành trọng điểm nếu chưa có lat/lon
    if (!lat || !lon) {
      const resolved = await resolveCityCoords(cityName);
      if (resolved) {
        lat = resolved.lat;
        lon = resolved.lon;
        cityName = resolved.resolvedName;
      } else {
        return res.status(404).json({
          success: false,
          message: `Không tìm thấy vị trí "${cityName}". Vui lòng thử tên tỉnh thành hoặc địa danh khác.`,
        });
      }
    }

    const weatherData = await getWeatherForecast(lat, lon, cityName);

    res.json({
      success: true,
      message: 'Lấy thông tin dự báo thời tiết thành công',
      data: {
        ...weatherData,
        toa_do: { vi_do: Number(lat), kinh_do: Number(lon) },
      },
    });
  } catch (error) {
    res.status(error.statusCode || 500).json({ success: false, message: error.message, data: null });
  }
};

// @desc  Kiểm tra cảnh báo mưa/bão cho các lịch trình của người dùng và gửi thông báo (PB07 + PB13)
// @route POST /api/weather/check-trip-alerts
export const checkTripWeatherAlerts = async (req, res) => {
  try {
    const userId = BigInt(req.user.id);
    const trips = await prisma.lich_trinhs.findMany({
      where: { tai_khoan_id: userId },
      include: {
        tinh_thanh: true,
        ngays: { orderBy: { thu_tu_ngay: 'asc' } },
      },
      orderBy: { created_at: 'desc' },
      take: 10,
    });

    if (trips.length === 0) {
      return res.json({
        success: true,
        message: 'Bạn chưa có lịch trình nào để kiểm tra thời tiết.',
        data: { alerts: [], notifications_created: 0, trips_checked: 0 },
      });
    }

    const alerts = [];
    let notificationsCreated = 0;

    for (const trip of trips) {
      const provinceName = trip.tinh_thanh?.ten_tinh_thanh;
      if (!provinceName) continue;

      const resolved = await resolveCityCoords(provinceName);
      if (!resolved) continue;

      const forecast = await getWeatherForecast(resolved.lat, resolved.lon, provinceName);
      const days = forecast?.du_bao_5_ngay || [];

      const riskyDays = days.filter((d) => {
        const desc = (d.mo_ta || '').toLowerCase();
        const rainProb = Number(d.kha_nang_mua ?? 0);
        return desc.includes('dông') || desc.includes('bão') || desc.includes('mưa') || rainProb >= 70;
      });

      if (riskyDays.length > 0) {
        const firstRisk = riskyDays[0];
        const link = `/my-trips/${trip.id.toString()}`;
        const title = `Cảnh báo thời tiết: ${trip.ten_lich_trinh}`;
        const content = `Dự báo tại ${provinceName} ngày ${firstRisk.ngay} có ${firstRisk.mo_ta?.toLowerCase()} (xác suất mưa ${firstRisk.kha_nang_mua ?? 70}%). Bạn nên ưu tiên điểm tham quan trong nhà hoặc chuẩn bị áo mưa/ô.`;

        alerts.push({
          lich_trinh_id: trip.id.toString(),
          ten_lich_trinh: trip.ten_lich_trinh,
          tinh_thanh: provinceName,
          ngay: firstRisk.ngay,
          mo_ta: firstRisk.mo_ta,
          kha_nang_mua: firstRisk.kha_nang_mua,
          link,
        });

        // Tránh tạo trùng thông báo cùng ngày cho cùng lịch trình
        const startOfToday = new Date();
        startOfToday.setHours(0, 0, 0, 0);
        const existingNoti = await prisma.thong_baos.findFirst({
          where: {
            tai_khoan_id: userId,
            loai_thong_bao: 'canh_bao_thoi_tiet',
            tieu_de: title,
            created_at: { gte: startOfToday },
          },
        });

        if (!existingNoti) {
          await createAndEmitNotification(req.app.get('io'), {
            tai_khoan_id: userId,
            tieu_de: title,
            noi_dung: content,
            loai_thong_bao: 'canh_bao_thoi_tiet',
            du_lieu: {
              lich_trinh_id: trip.id.toString(),
              lien_ket: link,
              tinh_thanh: provinceName,
              ngay: firstRisk.ngay,
            },
          });
          notificationsCreated++;
        }
      }
    }

    res.json({
      success: true,
      message:
        alerts.length > 0
          ? `Phát hiện ${alerts.length} lịch trình có khả năng mưa/thời tiết xấu.`
          : 'Thời tiết tại các lịch trình của bạn đang thuận lợi!',
      data: {
        alerts,
        notifications_created: notificationsCreated,
        trips_checked: trips.length,
      },
    });
  } catch (error) {
    console.error('Lỗi checkTripWeatherAlerts:', error);
    res.status(500).json({ success: false, message: error.message });
  }
};
