import prisma from '../config/db.js';

// Helper format ngày YYYY-MM-DD theo múi giờ UTC+7 (Asia/Ho_Chi_Minh)
const toVnDateKey = (date) => {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Ho_Chi_Minh',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date(date));
};

const toVnShortLabel = (yyyyMmDd) => {
  const [, m, d] = yyyyMmDd.split('-');
  return `${d}/${m}`;
};

// @desc  Admin tổng hợp số liệu thống kê & báo cáo theo khoảng thời gian (UTC+7) (PB18 - UI_26)
// @route GET /api/admin/stats
export const getDashboardStats = async (req, res) => {
  try {
    const { start_date, end_date } = req.query;

    // Xây dựng khoảng thời gian lọc theo UTC+7
    let startUtc = null;
    let endUtc = null;

    if (start_date) {
      startUtc = new Date(`${start_date}T00:00:00+07:00`);
      if (isNaN(startUtc.getTime())) {
        return res.status(400).json({
          success: false,
          message: 'Ngày bắt đầu (start_date) không hợp lệ',
        });
      }
    }
    if (end_date) {
      endUtc = new Date(`${end_date}T23:59:59.999+07:00`);
      if (isNaN(endUtc.getTime())) {
        return res.status(400).json({
          success: false,
          message: 'Ngày kết thúc (end_date) không hợp lệ',
        });
      }
    }
    if (startUtc && endUtc && startUtc > endUtc) {
      return res.status(400).json({
        success: false,
        message: 'Khoảng thời gian không hợp lệ: ngày bắt đầu phải nhỏ hơn hoặc bằng ngày kết thúc',
      });
    }

    const createdAtFilter =
      startUtc || endUtc
        ? {
            created_at: {
              ...(startUtc && !isNaN(startUtc.getTime()) ? { gte: startUtc } : {}),
              ...(endUtc && !isNaN(endUtc.getTime()) ? { lte: endUtc } : {}),
            },
          }
        : {};

    const guideDateFilter =
      startUtc || endUtc
        ? {
            ngay_dang: {
              ...(startUtc && !isNaN(startUtc.getTime()) ? { gte: startUtc } : {}),
              ...(endUtc && !isNaN(endUtc.getTime()) ? { lte: endUtc } : {}),
            },
          }
        : {};

    // 1. Tổng hợp KPI toàn hệ thống & trong khoảng lọc
    const [
      totalUsers,
      filteredUsers,
      totalDestinations,
      totalCategories,
      totalCategoryGroups,
      totalTrips,
      filteredTrips,
      recentTrips,
      totalGuides,
      totalReviews,
      reviewAvgAgg,
      provinces,
      ratingGroups,
      categoryGroups,
    ] = await Promise.all([
      prisma.tai_khoans.count(),
      prisma.tai_khoans.findMany({
        where: createdAtFilter,
        select: { created_at: true },
        orderBy: { created_at: 'asc' },
      }),
      prisma.dia_diems.count({ where: { trang_thai: 'hien_thi' } }),
      prisma.danh_mucs.count(),
      prisma.nhom_danh_mucs.count(),
      prisma.lich_trinhs.count(),
      prisma.lich_trinhs.findMany({
        where: createdAtFilter,
        select: { created_at: true, nguon_tao: true, tinh_thanh_id: true },
        orderBy: { created_at: 'asc' },
      }),
      prisma.lich_trinhs.findMany({
        where: createdAtFilter,
        take: 100,
        orderBy: { created_at: 'desc' },
        select: {
          id: true,
          ten_lich_trinh: true,
          nguon_tao: true,
          ngay_bat_dau: true,
          ngay_ket_thuc: true,
          ngan_sach_du_kien: true,
          tong_chi_phi_uoc_tinh: true,
          created_at: true,
          tai_khoan: { select: { id: true, ho_ten: true, email: true } },
          tinh_thanh: { select: { ten_tinh_thanh: true } },
        },
      }),
      prisma.cam_nangs.count({ where: guideDateFilter }),
      prisma.danh_gias.count({ where: createdAtFilter }),
      prisma.danh_gias.aggregate({
        where: createdAtFilter,
        _avg: { so_sao: true },
      }),
      prisma.tinh_thanh_phos.findMany({
        select: { id: true, ten_tinh_thanh: true },
      }),
      prisma.danh_gias.groupBy({
        by: ['so_sao'],
        where: createdAtFilter,
        _count: { id: true },
      }),
      prisma.nhom_danh_mucs.findMany({
        select: {
          id: true,
          ten_nhom: true,
          danh_mucs: {
            select: {
              id: true,
              ten_danh_muc: true,
              _count: { select: { dia_diem_danh_mucs: true } },
            },
          },
        },
      }),
    ]);

    // 2. Biểu đồ tăng trưởng người dùng & lịch trình (AI vs Thủ công) theo ngày (UTC+7)
    const growthMap = new Map();
    const ensureDay = (key) => {
      if (!growthMap.has(key)) {
        growthMap.set(key, {
          dateKey: key,
          nguoi_dung_moi: 0,
          lich_trinh_moi: 0,
          lich_trinh_ai: 0,
          lich_trinh_thu_cong: 0,
        });
      }
      return growthMap.get(key);
    };

    filteredUsers.forEach((u) => {
      ensureDay(toVnDateKey(u.created_at)).nguoi_dung_moi += 1;
    });
    filteredTrips.forEach((t) => {
      const entry = ensureDay(toVnDateKey(t.created_at));
      entry.lich_trinh_moi += 1;
      if (t.nguon_tao === 'ai') entry.lich_trinh_ai += 1;
      else entry.lich_trinh_thu_cong += 1;
    });

    const userGrowthChart = Array.from(growthMap.values())
      .sort((a, b) => a.dateKey.localeCompare(b.dateKey))
      .map((item) => ({
        ngay: toVnShortLabel(item.dateKey),
        date_iso: item.dateKey,
        nguoi_dung_moi: item.nguoi_dung_moi,
        lich_trinh_moi: item.lich_trinh_moi,
        lich_trinh_ai: item.lich_trinh_ai,
        lich_trinh_thu_cong: item.lich_trinh_thu_cong,
      }));

    // 3. Biểu đồ lịch trình theo tỉnh thành & phân bố địa điểm theo nhóm danh mục
    const provinceNameMap = new Map(provinces.map((p) => [p.id.toString(), p.ten_tinh_thanh]));
    const tripProvinceMap = new Map();
    filteredTrips.forEach((t) => {
      const pName = provinceNameMap.get(t.tinh_thanh_id.toString()) || 'Khác';
      tripProvinceMap.set(pName, (tripProvinceMap.get(pName) || 0) + 1);
    });

    const tripsByProvinceChart = Array.from(tripProvinceMap.entries())
      .map(([tinh_thanh, so_lich_trinh]) => ({ tinh_thanh, so_lich_trinh }))
      .sort((a, b) => b.so_lich_trinh - a.so_lich_trinh);

    const destinationCategoriesChart = categoryGroups
      .map((grp) => {
        const count = (grp.danh_mucs || []).reduce(
          (sum, dm) => sum + (dm._count?.dia_diem_danh_mucs || 0),
          0
        );
        return {
          nhom_danh_muc: grp.ten_nhom,
          so_dia_diem: count,
          so_danh_muc_con: grp.danh_mucs?.length || 0,
        };
      })
      .sort((a, b) => b.so_dia_diem - a.so_dia_diem);

    // 4. Biểu đồ phân bố đánh giá 1-5 sao
    const starCountMap = new Map([1, 2, 3, 4, 5].map((s) => [s, 0]));
    ratingGroups.forEach((g) => {
      starCountMap.set(g.so_sao, g._count.id);
    });

    const ratingDistributionChart = [5, 4, 3, 2, 1].map((star) => ({
      so_sao: star,
      nhan: `${star} sao`,
      so_luong: starCountMap.get(star) || 0,
    }));

    const aiTripsCount = filteredTrips.filter((t) => t.nguon_tao === 'ai').length;
    const manualTripsCount = filteredTrips.filter((t) => t.nguon_tao === 'thu_cong').length;

    const nowMs = Date.now();
    const formattedRecentTrips = recentTrips.map((t) => {
      const startMs = new Date(t.ngay_bat_dau).getTime();
      const endMs = new Date(t.ngay_ket_thuc).getTime() + 86400000 - 1;
      let trang_thai = 'dang_dien_ra';
      if (nowMs < startMs) trang_thai = 'sap_toi';
      else if (nowMs > endMs) trang_thai = 'hoan_thanh';

      return {
        id: t.id.toString(),
        ma_hanh_trinh: `#TM-${t.id.toString().padStart(4, '0')}`,
        ten_lich_trinh: t.ten_lich_trinh || `Chuyến đi ${t.tinh_thanh?.ten_tinh_thanh || ''}`.trim(),
        tinh_thanh: t.tinh_thanh?.ten_tinh_thanh || 'Việt Nam',
        nguon_tao: t.nguon_tao,
        ngan_sach: Number(t.ngan_sach_du_kien || t.tong_chi_phi_uoc_tinh || 0),
        ngay_bat_dau: t.ngay_bat_dau,
        ngay_ket_thuc: t.ngay_ket_thuc,
        created_at: t.created_at,
        trang_thai,
        khach_hang: {
          id: t.tai_khoan?.id?.toString() || '',
          ho_ten: t.tai_khoan?.ho_ten || 'Khách hàng',
          email: t.tai_khoan?.email || '',
        },
      };
    });

    res.json({
      success: true,
      message: 'Tổng hợp số liệu thống kê Admin thành công (UTC+7)',
      data: {
        filter: {
          timezone: 'Asia/Ho_Chi_Minh (UTC+7)',
          start_date: start_date || null,
          end_date: end_date || null,
        },
        overview: {
          tong_nguoi_dung: totalUsers,
          nguoi_dung_trong_ky: filteredUsers.length,
          tong_dia_diem: totalDestinations,
          tong_danh_muc: totalCategories,
          tong_nhom_danh_muc: totalCategoryGroups,
          tong_lich_trinh: totalTrips,
          lich_trinh_trong_ky: filteredTrips.length,
          lich_trinh_ai: aiTripsCount,
          lich_trinh_thu_cong: manualTripsCount,
          tong_cam_nang: totalGuides,
          tong_danh_gia: totalReviews,
          diem_danh_gia_tb_he_thong: reviewAvgAgg._avg.so_sao
            ? Number(reviewAvgAgg._avg.so_sao.toFixed(1))
            : 0,
        },
        charts: {
          tang_truong_nguoi_dung: userGrowthChart,
          lich_trinh_theo_tinh_thanh: tripsByProvinceChart,
          phan_bo_dia_diem_danh_muc: destinationCategoriesChart,
          phan_bo_danh_gia: ratingDistributionChart,
        },
        recent_trips: formattedRecentTrips,
      },
    });
  } catch (error) {
    console.error('Lỗi getDashboardStats:', error);
    res.status(500).json({ success: false, message: error.message });
  }
};
