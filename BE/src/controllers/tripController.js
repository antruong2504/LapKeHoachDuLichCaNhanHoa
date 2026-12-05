import prisma from '../config/db.js';
import { createAndEmitNotification } from './notificationController.js';
import { parsePositiveBigInt } from '../utils/parseId.js';

// Helper serialize BigInt & Decimal cho JSON response (kèm dữ liệu AI phong phú từ bản nháp gốc nếu có)
const serializeTrip = (trip) => {
  if (!trip) return null;
  const linkedDraft = Array.isArray(trip.ban_nhap_ais) ? trip.ban_nhap_ais[0] : null;
  const aiInput = linkedDraft?.du_lieu_dau_vao || null;
  const aiResult = linkedDraft?.noi_dung_ket_qua || null;
  const aiDays = Array.isArray(aiResult?.cac_ngay) ? aiResult.cac_ngay : [];

  const { ban_nhap_ais, nhom_tro_chuyens, ...tripBase } = trip;

  const ngays = (trip.ngays || []).map((day) => {
    const aiDay = aiDays.find((d) => Number(d.thu_tu_ngay) === Number(day.thu_tu_ngay));
    const aiChangs = Array.isArray(aiDay?.cac_chang) ? aiDay.cac_chang : [];

    const chi_tiets = (day.chi_tiets || []).map((stop, sIdx) => {
      const aiStop =
        aiChangs.find((c) => Number(c.thu_tu) === Number(stop.thu_tu)) ||
        aiChangs.find((c) => c.ten_dia_diem === stop.ten_dia_diem_luu) ||
        aiChangs[sIdx] ||
        null;

      return {
        ...stop,
        id: stop.id.toString(),
        lich_trinh_ngay_id: stop.lich_trinh_ngay_id.toString(),
        dia_diem_id: stop.dia_diem_id ? stop.dia_diem_id.toString() : null,
        vi_do_luu: stop.vi_do_luu ? Number(stop.vi_do_luu) : null,
        kinh_do_luu: stop.kinh_do_luu ? Number(stop.kinh_do_luu) : null,
        chi_phi_uoc_tinh: stop.chi_phi_uoc_tinh ? Number(stop.chi_phi_uoc_tinh) : 0,
        dia_diem_da_xoa: stop.dia_diem?.trang_thai === 'da_xoa',
        anh_dai_dien_luu: stop.dia_diem?.anh_dai_dien || aiStop?.anh_dai_dien || null,
        phuong_tien_di_chuyen: aiStop?.phuong_tien_di_chuyen || '',
        thoi_gian_di_chuyen_phut: aiStop?.thoi_gian_di_chuyen_phut ? Number(aiStop.thoi_gian_di_chuyen_phut) : 0,
        khoang_cach_km: aiStop?.khoang_cach_km ? Number(aiStop.khoang_cach_km) : 0,
        luu_y: aiStop?.luu_y || '',
      };
    });

    const tongChiPhiNgay = chi_tiets.reduce((sum, s) => sum + Number(s.chi_phi_uoc_tinh || 0), 0);
    const tongKmNgay = Math.round(
      chi_tiets.reduce((sum, s) => sum + Number(s.khoang_cach_km || 0), 0) * 10
    ) / 10;

    return {
      ...day,
      id: day.id.toString(),
      lich_trinh_id: day.lich_trinh_id.toString(),
      thoi_tiet: aiDay?.thoi_tiet || null,
      tong_chi_phi_ngay: tongChiPhiNgay,
      tong_quang_duong_km: tongKmNgay || (aiDay?.tong_quang_duong_km ? Number(aiDay.tong_quang_duong_km) : 0),
      chi_tiets,
    };
  });

  const computedTotalKm = Math.round(
    ngays.reduce((sum, d) => sum + Number(d.tong_quang_duong_km || 0), 0) * 10
  ) / 10;

  return {
    ...tripBase,
    id: trip.id.toString(),
    tai_khoan_id: trip.tai_khoan_id?.toString(),
    tinh_thanh_id: trip.tinh_thanh_id?.toString(),
    ngan_sach_du_kien: trip.ngan_sach_du_kien ? Number(trip.ngan_sach_du_kien) : null,
    tong_chi_phi_uoc_tinh: trip.tong_chi_phi_uoc_tinh ? Number(trip.tong_chi_phi_uoc_tinh) : null,
    tinh_thanh: trip.tinh_thanh ? {
      ...trip.tinh_thanh,
      id: trip.tinh_thanh.id.toString(),
    } : null,
    ai_metadata: linkedDraft
      ? {
          ban_nhap_id: linkedDraft.id.toString(),
          ten_tinh_thanh: aiInput?.ten_tinh_thanh || trip.tinh_thanh?.ten_tinh_thanh || '',
          tom_tat_chuyen_di: aiResult?.tom_tat_chuyen_di || '',
          phan_bo_chi_phi: aiResult?.phan_bo_chi_phi || null,
          goi_y_chuan_bi: Array.isArray(aiResult?.goi_y_chuan_bi) ? aiResult.goi_y_chuan_bi : [],
          tong_quang_duong_km: computedTotalKm || Number(aiResult?.tong_quang_duong_km || 0),
        }
      : null,
    ngays,
    nhoms: (nhom_tro_chuyens || []).map((g) => ({
      id: g.id.toString(),
      ten_nhom: g.ten_nhom,
    })),
  };
};

const tripAccessWhere = (userId) => ({
  OR: [
    { tai_khoan_id: BigInt(userId) },
    {
      nhom_tro_chuyens: {
        some: {
          thanh_viens: {
            some: { tai_khoan_id: BigInt(userId), trang_thai: 'da_tham_gia' },
          },
        },
      },
    },
  ],
});

const loadFullTrip = async (tripId, userId) => {
  return await prisma.lich_trinhs.findFirst({
    where: {
      id: tripId,
      ...tripAccessWhere(userId),
    },
    include: {
      tinh_thanh: true,
      nhom_tro_chuyens: {
        select: { id: true, ten_nhom: true },
      },
      ban_nhap_ais: {
        orderBy: { id: 'desc' },
        take: 1,
      },
      ngays: {
        orderBy: { thu_tu_ngay: 'asc' },
        include: {
          chi_tiets: {
            orderBy: { thu_tu: 'asc' },
            include: { dia_diem: true },
          },
        },
      },
    },
  });
};

// @desc  Tạo lịch trình thủ công (PB20 - UI_19)
// @route POST /api/trips/manual
export const createManualTrip = async (req, res) => {
  try {
    const userId = req.user.id;
    const {
      ten_lich_trinh,
      tinh_thanh_id,
      ngay_bat_dau,
      ngay_ket_thuc,
      ngan_sach_du_kien,
      so_nguoi,
      so_thich,
      danh_sach_ngay,
    } = req.body;

    // 1. Validation thông tin bắt buộc
    if (typeof ten_lich_trinh !== 'string' || !ten_lich_trinh.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Vui lòng nhập tên lịch trình',
        errors: [{ field: 'ten_lich_trinh', message: 'Tên lịch trình không được để trống' }],
      });
    }

    const parsedTinhThanhId = parsePositiveBigInt(tinh_thanh_id);
    if (!parsedTinhThanhId) {
      return res.status(400).json({
        success: false,
        message: 'Vui lòng chọn tỉnh / thành phố hợp lệ cho chuyến đi',
        errors: [{ field: 'tinh_thanh_id', message: 'Tỉnh thành không hợp lệ' }],
      });
    }

    if (!ngay_bat_dau || !ngay_ket_thuc) {
      return res.status(400).json({
        success: false,
        message: 'Vui lòng chọn ngày bắt đầu và ngày kết thúc',
        errors: [{ field: 'ngay_bat_dau', message: 'Ngày bắt đầu và kết thúc là bắt buộc' }],
      });
    }

    const startDate = new Date(ngay_bat_dau);
    const endDate = new Date(ngay_ket_thuc);

    if (isNaN(startDate.getTime()) || isNaN(endDate.getTime())) {
      return res.status(400).json({
        success: false,
        message: 'Định dạng ngày không hợp lệ (chuẩn YYYY-MM-DD)',
      });
    }

    const todayVn = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' }).format(new Date());
    const startVn =
      typeof ngay_bat_dau === 'string' && /^\d{4}-\d{2}-\d{2}/.test(ngay_bat_dau.trim())
        ? ngay_bat_dau.trim().slice(0, 10)
        : new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' }).format(startDate);
    if (startVn < todayVn) {
      return res.status(400).json({
        success: false,
        message: 'Ngày bắt đầu không được ở trong quá khứ',
        errors: [{ field: 'ngay_bat_dau', message: 'Ngày bắt đầu không được ở trong quá khứ' }],
      });
    }

    if (endDate < startDate) {
      return res.status(400).json({
        success: false,
        message: 'Ngày kết thúc phải diễn ra sau hoặc cùng ngày bắt đầu',
        errors: [{ field: 'ngay_ket_thuc', message: 'Ngày kết thúc không hợp lệ' }],
      });
    }

    if (so_nguoi !== undefined && so_nguoi !== null && so_nguoi !== '') {
      const numPeople = typeof so_nguoi === 'boolean' ? NaN : Number(so_nguoi);
      if (!Number.isInteger(numPeople) || numPeople < 1) {
        return res.status(400).json({
          success: false,
          message: 'Số lượng người phải là số nguyên dương lớn hơn 0',
          errors: [{ field: 'so_nguoi', message: 'Số người không hợp lệ' }],
        });
      }
    }

    if (ngan_sach_du_kien !== undefined && ngan_sach_du_kien !== null && ngan_sach_du_kien !== '') {
      const numBudget = typeof ngan_sach_du_kien === 'boolean' ? NaN : Number(ngan_sach_du_kien);
      if (!Number.isFinite(numBudget) || numBudget < 0) {
        return res.status(400).json({
          success: false,
          message: 'Ngân sách dự kiến không được âm',
          errors: [{ field: 'ngan_sach_du_kien', message: 'Ngân sách không hợp lệ' }],
        });
      }
    }

    const diffDays = Math.ceil((endDate - startDate) / (1000 * 60 * 60 * 24)) + 1;

    if (!Array.isArray(danh_sach_ngay) || danh_sach_ngay.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Lịch trình phải có ít nhất 1 ngày tham quan',
        errors: [{ field: 'danh_sach_ngay', message: 'Danh sách ngày không được rỗng' }],
      });
    }

    // 2. Kiểm tra tỉnh thành hợp lệ
    const province = await prisma.tinh_thanh_phos.findUnique({
      where: { id: parsedTinhThanhId },
    });
    if (!province) {
      return res.status(404).json({
        success: false,
        message: 'Tỉnh / thành phố được chọn không tồn tại trong hệ thống',
      });
    }

    // 3. Tính toán tổng chi phí ước tính và kiểm tra vượt ngân sách
    let totalEstimatedCost = 0;
    danh_sach_ngay.forEach((day) => {
      (day.cac_chang || []).forEach((chang) => {
        const cost = Number(chang.chi_phi_uoc_tinh) || 0;
        totalEstimatedCost += cost;
      });
    });

    const budget = Number(ngan_sach_du_kien) || 0;
    const isOverBudget = budget > 0 && totalEstimatedCost > budget;

    // 4. Lấy map thông tin địa điểm trong DB để bổ sung snapshot nếu client chưa có
    const placeIds = [];
    danh_sach_ngay.forEach((day) => {
      (day.cac_chang || []).forEach((chang) => {
        if (chang.dia_diem_id && !isNaN(chang.dia_diem_id)) {
          placeIds.push(BigInt(chang.dia_diem_id));
        }
      });
    });

    const uniquePlaceIds = [...new Set(placeIds.map((p) => p.toString()))];
    const dbPlaces = uniquePlaceIds.length > 0
      ? await prisma.dia_diems.findMany({
          where: { id: { in: uniquePlaceIds.map((idStr) => BigInt(idStr)) } },
        })
      : [];
    const placeMap = new Map(dbPlaces.map((p) => [p.id.toString(), p]));

    const invalidOrDeletedPlace = uniquePlaceIds.find((idStr) => {
      const place = placeMap.get(idStr);
      return !place || place.trang_thai === 'da_xoa';
    });
    if (invalidOrDeletedPlace) {
      return res.status(400).json({
        success: false,
        message: 'Một hoặc nhiều địa điểm trong lịch trình không tồn tại hoặc đã bị xóa. Vui lòng chọn địa điểm khác thay thế.',
        data: null,
      });
    }

    // 5. Sử dụng Prisma Transaction để lưu dữ liệu an toàn vào Cloud Database
    const newTrip = await prisma.$transaction(
      async (tx) => {
        // Tạo lịch trình chính
        const trip = await tx.lich_trinhs.create({
          data: {
            tai_khoan_id: BigInt(userId),
            tinh_thanh_id: BigInt(tinh_thanh_id),
            ten_lich_trinh: ten_lich_trinh.trim(),
            nguon_tao: 'thu_cong',
            ngay_bat_dau: startDate,
            ngay_ket_thuc: endDate,
            ngan_sach_du_kien: budget > 0 ? budget : null,
            so_nguoi: Number(so_nguoi) || 1,
            so_thich: so_thich || '',
            tong_chi_phi_uoc_tinh: totalEstimatedCost,
            da_xac_nhan_vuot_ngan_sach: isOverBudget,
            phien_ban: 1,
          },
        });

        // Tạo từng ngày và từng chặng tham quan
        for (let i = 0; i < danh_sach_ngay.length; i++) {
          const day = danh_sach_ngay[i];
          const thuTuNgay = Number(day.thu_tu_ngay) || (i + 1);

          let dayDate = new Date(startDate);
          dayDate.setDate(startDate.getDate() + (thuTuNgay - 1));
          if (day.ngay_tham_quan) {
            const parsed = new Date(day.ngay_tham_quan);
            if (!isNaN(parsed.getTime())) dayDate = parsed;
          }

          const tripDay = await tx.lich_trinh_ngays.create({
            data: {
              lich_trinh_id: trip.id,
              ngay_tham_quan: dayDate,
              thu_tu_ngay: thuTuNgay,
              ghi_chu: day.ghi_chu || `Ngày ${thuTuNgay}: Khám phá ${province.ten_tinh_thanh}`,
            },
          });

          // Tạo các chặng tham quan kèm Snapshot
          const changs = day.cac_chang || [];
          for (let j = 0; j < changs.length; j++) {
            const chang = changs[j];
            const thuTuChang = Number(chang.thu_tu) || (j + 1);

            let diaDiemId = null;
            let refPlace = null;
            if (chang.dia_diem_id && !isNaN(chang.dia_diem_id)) {
              diaDiemId = BigInt(chang.dia_diem_id);
              refPlace = placeMap.get(chang.dia_diem_id.toString());
            }

            const tenLuu = chang.ten_dia_diem_luu || refPlace?.ten_dia_diem || chang.ten_dia_diem || 'Điểm tham quan';
            const diaChiLuu = chang.dia_chi_luu || refPlace?.dia_chi || province.ten_tinh_thanh;
            const viDoLuu = chang.vi_do_luu !== undefined ? Number(chang.vi_do_luu) : (refPlace?.vi_do ? Number(refPlace.vi_do) : null);
            const kinhDoLuu = chang.kinh_do_luu !== undefined ? Number(chang.kinh_do_luu) : (refPlace?.kinh_do ? Number(refPlace.kinh_do) : null);
            const chiPhi = Number(chang.chi_phi_uoc_tinh) || 0;

            await tx.lich_trinh_chi_tiets.create({
              data: {
                lich_trinh_ngay_id: tripDay.id,
                dia_diem_id: diaDiemId,
                thu_tu: thuTuChang,
                buoi: chang.buoi || 'sang',
                thoi_gian_du_kien: chang.thoi_gian_du_kien || '08:00 - 11:30',
                ten_dia_diem_luu: tenLuu,
                dia_chi_luu: diaChiLuu,
                vi_do_luu: viDoLuu,
                kinh_do_luu: kinhDoLuu,
                chi_phi_uoc_tinh: chiPhi,
                ghi_chu: chang.ghi_chu || null,
              },
            });
          }
        }

        // Tạo bản ghi liên kết ban_nhap_ais để đồng nhất hiển thị & chỉnh sửa chi tiết giữa lịch trình Tự xếp và AI
        const aiCompatibleDays = danh_sach_ngay.map((day, dIdx) => {
          const changs = (day.cac_chang || []).map((chang, j) => {
            const refPlace = chang.dia_diem_id ? placeMap.get(chang.dia_diem_id.toString()) : null;
            return {
              thu_tu: Number(chang.thu_tu) || j + 1,
              buoi: chang.buoi || 'sang',
              thoi_gian: chang.thoi_gian_du_kien || '08:30 - 11:30',
              dia_diem_id: chang.dia_diem_id ? chang.dia_diem_id.toString() : null,
              ten_dia_diem: chang.ten_dia_diem_luu || refPlace?.ten_dia_diem || chang.ten_dia_diem || 'Điểm tham quan',
              dia_chi: chang.dia_chi_luu || refPlace?.dia_chi || province.ten_tinh_thanh,
              anh_dai_dien: chang.anh_dai_dien || refPlace?.anh_dai_dien || null,
              phuong_tien_di_chuyen: chang.phuong_tien_di_chuyen || '',
              thoi_gian_di_chuyen_phut: Number(chang.thoi_gian_di_chuyen_phut || 0),
              khoang_cach_km: Number(chang.khoang_cach_km || 0),
              hoat_dong: chang.ghi_chu || '',
              luu_y: chang.luu_y || '',
              chi_phi_uoc_tinh: Number(chang.chi_phi_uoc_tinh) || 0,
            };
          });
          return {
            thu_tu_ngay: Number(day.thu_tu_ngay) || dIdx + 1,
            tieu_de_ngay: day.ghi_chu || `Ngày ${dIdx + 1}: Khám phá ${province.ten_tinh_thanh}`,
            tong_chi_phi_ngay: changs.reduce((s, c) => s + Number(c.chi_phi_uoc_tinh || 0), 0),
            tong_quang_duong_km: Math.round(changs.reduce((s, c) => s + Number(c.khoang_cach_km || 0), 0) * 10) / 10,
            cac_chang: changs,
          };
        });

        const totalKm = Math.round(
          aiCompatibleDays.reduce((s, d) => s + Number(d.tong_quang_duong_km || 0), 0) * 10
        ) / 10;

        await tx.ban_nhap_ais.create({
          data: {
            tai_khoan_id: BigInt(userId),
            lich_trinh_goc_id: trip.id,
            trang_thai: 'da_luu',
            vuot_ngan_sach: isOverBudget,
            du_lieu_dau_vao: {
              tinh_thanh_id: Number(province.id),
              ten_tinh_thanh: province.ten_tinh_thanh,
              ngay_bat_dau,
              ngay_ket_thuc,
              ngan_sach_du_kien: budget,
              so_luong_nguoi: Number(so_nguoi) || 1,
              so_thich: so_thich || '',
            },
            noi_dung_ket_qua: {
              ten_lich_trinh: trip.ten_lich_trinh,
              tong_so_ngay: aiCompatibleDays.length,
              tong_chi_phi_uoc_tinh: totalEstimatedCost,
              tong_quang_duong_km: totalKm,
              phan_bo_chi_phi: {
                tham_quan: Math.round(totalEstimatedCost * 0.25),
                an_uong: Math.round(totalEstimatedCost * 0.3),
                di_chuyen: Math.round(totalEstimatedCost * 0.2),
                luu_tru: Math.round(totalEstimatedCost * 0.25),
              },
              cac_ngay: aiCompatibleDays,
            },
          },
        });

        return trip;
      },
      {
        maxWait: 15000,
        timeout: 45000,
      }
    );

    try {
      await createAndEmitNotification(req.app.get('io'), {
        tai_khoan_id: userId,
        tieu_de: 'Tạo lịch trình mới thành công',
        noi_dung: `Lịch trình "${newTrip.ten_lich_trinh}" đã được lưu vào danh sách chuyến đi của bạn.`,
        loai_thong_bao: 'lich_trinh',
        du_lieu: { lien_ket: `/trips/${newTrip.id.toString()}` },
      });
    } catch (_) {}

    res.status(201).json({
      success: true,
      message: 'Tạo lịch trình thủ công thành công',
      data: {
        trip_id: newTrip.id.toString(),
        ten_lich_trinh: newTrip.ten_lich_trinh,
        tong_chi_phi_uoc_tinh: totalEstimatedCost,
        vuot_ngan_sach: isOverBudget,
        canh_bao: isOverBudget
          ? `Chi phí ước tính (${totalEstimatedCost.toLocaleString('vi-VN')} đ) đang vượt quá ngân sách dự kiến (${budget.toLocaleString('vi-VN')} đ)`
          : null,
      },
    });
  } catch (error) {
    console.error('Lỗi createManualTrip:', error);
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc  Lấy danh sách lịch trình của người dùng (PB09 - UI_20)
// @route GET /api/trips
export const getTrips = async (req, res) => {
  try {
    const userId = req.user.id;
    const trips = await prisma.lich_trinhs.findMany({
      where: tripAccessWhere(userId),
      include: {
        tinh_thanh: true,
        nhom_tro_chuyens: {
          select: { id: true, ten_nhom: true },
        },
        ban_nhap_ais: {
          orderBy: { id: 'desc' },
          take: 1,
        },
        ngays: {
          orderBy: { thu_tu_ngay: 'asc' },
          include: {
            chi_tiets: {
              orderBy: { thu_tu: 'asc' },
              include: { dia_diem: true },
            },
          },
        },
      },
      orderBy: { created_at: 'desc' },
    });

    res.json({
      success: true,
      message: 'Lấy danh sách lịch trình thành công',
      data: trips.map(serializeTrip),
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc  Lấy chi tiết 1 lịch trình (PB09 - UI_21)
// @route GET /api/trips/:id
export const getTripById = async (req, res) => {
  try {
    const userId = req.user.id;
    const tripId = BigInt(req.params.id);

    const trip = await loadFullTrip(tripId, userId);

    if (!trip) {
      return res.status(404).json({
        success: false,
        message: 'Không tìm thấy lịch trình hoặc bạn không có quyền truy cập',
      });
    }

    res.json({
      success: true,
      message: 'Lấy chi tiết lịch trình thành công',
      data: serializeTrip(trip),
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc  Cập nhật lịch trình (PB09 - UI_21 - Optimistic Locking)
// @route PUT /api/trips/:id
export const updateTrip = async (req, res) => {
  try {
    const userId = req.user.id;
    const tripId = BigInt(req.params.id);
    const { ten_lich_trinh, ngan_sach_du_kien, so_nguoi, so_thich, phien_ban } = req.body;

    const existing = await prisma.lich_trinhs.findFirst({
      where: { id: tripId, ...tripAccessWhere(userId) },
    });

    if (!existing) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy lịch trình' });
    }

    // Optimistic locking
    if (phien_ban !== undefined && existing.phien_ban !== Number(phien_ban)) {
      return res.status(409).json({
        success: false,
        message: 'Lịch trình đã được chỉnh sửa bởi phiên khác. Vui lòng tải lại trang.',
      });
    }

    if (ten_lich_trinh !== undefined && (typeof ten_lich_trinh !== 'string' || !ten_lich_trinh.trim())) {
      return res.status(400).json({ success: false, message: 'Tên lịch trình không hợp lệ' });
    }
    if (ngan_sach_du_kien !== undefined) {
      const numBudget = ngan_sach_du_kien === '' || ngan_sach_du_kien === null || typeof ngan_sach_du_kien === 'boolean' ? NaN : Number(ngan_sach_du_kien);
      if (!Number.isFinite(numBudget) || numBudget < 0) {
        return res.status(400).json({ success: false, message: 'Ngân sách dự kiến không được âm' });
      }
    }
    if (so_nguoi !== undefined) {
      const numPeople = so_nguoi === '' || so_nguoi === null || typeof so_nguoi === 'boolean' ? NaN : Number(so_nguoi);
      if (!Number.isInteger(numPeople) || numPeople < 1) {
        return res.status(400).json({ success: false, message: 'Số lượng người phải là số nguyên dương lớn hơn 0' });
      }
    }

    const updateResult = await prisma.lich_trinhs.updateMany({
      where: {
        id: tripId,
        ...(phien_ban !== undefined ? { phien_ban: Number(phien_ban) } : {}),
      },
      data: {
        ...(ten_lich_trinh && { ten_lich_trinh: ten_lich_trinh.trim() }),
        ...(ngan_sach_du_kien !== undefined && { ngan_sach_du_kien: Number(ngan_sach_du_kien) }),
        ...(so_nguoi !== undefined && { so_nguoi: Number(so_nguoi) }),
        ...(so_thich !== undefined && { so_thich }),
        phien_ban: { increment: 1 },
      },
    });

    if (updateResult.count === 0) {
      return res.status(409).json({
        success: false,
        message: 'Lịch trình đã được chỉnh sửa bởi phiên khác. Vui lòng tải lại trang.',
      });
    }

    const fullUpdated = await loadFullTrip(tripId, userId);

    res.json({
      success: true,
      message: 'Cập nhật lịch trình thành công',
      data: serializeTrip(fullUpdated),
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc  Cập nhật tiêu đề/ghi chú ngày trong lịch trình đã lưu
// @route PUT /api/trips/:id/days/:dayId
export const updateTripDay = async (req, res) => {
  try {
    const userId = req.user.id;
    const tripId = BigInt(req.params.id);
    const dayId = BigInt(req.params.dayId);
    const { ghi_chu } = req.body;

    const trip = await prisma.lich_trinhs.findFirst({
      where: { id: tripId, ...tripAccessWhere(userId) },
    });
    if (!trip) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy lịch trình' });
    }

    const day = await prisma.lich_trinh_ngays.findFirst({
      where: { id: dayId, lich_trinh_id: tripId },
    });
    if (!day) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy ngày tham quan' });
    }

    await prisma.lich_trinh_ngays.update({
      where: { id: dayId },
      data: { ghi_chu: ghi_chu !== undefined ? String(ghi_chu).trim() : day.ghi_chu },
    });

    const fullUpdated = await loadFullTrip(tripId, userId);
    res.json({
      success: true,
      message: 'Cập nhật thông tin ngày thành công',
      data: serializeTrip(fullUpdated),
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc  Cập nhật chi tiết 1 chặng trong lịch trình đã lưu (thời gian, buổi, phương tiện, quãng đường, chi phí, hoạt động, lưu ý)
// @route PUT /api/trips/:id/stops/:stopId
export const updateTripStop = async (req, res) => {
  try {
    const userId = req.user.id;
    const tripId = BigInt(req.params.id);
    const stopId = BigInt(req.params.stopId);
    const {
      buoi,
      thoi_gian_du_kien,
      chi_phi_uoc_tinh,
      ghi_chu,
      dia_chi_luu,
      phuong_tien_di_chuyen,
      thoi_gian_di_chuyen_phut,
      khoang_cach_km,
      luu_y,
    } = req.body;

    const trip = await prisma.lich_trinhs.findFirst({
      where: { id: tripId, ...tripAccessWhere(userId) },
      include: { ban_nhap_ais: { orderBy: { id: 'desc' }, take: 1 } },
    });
    if (!trip) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy lịch trình' });
    }

    const stop = await prisma.lich_trinh_chi_tiets.findFirst({
      where: { id: stopId, lich_trinh_ngay: { lich_trinh_id: tripId } },
      include: { lich_trinh_ngay: true },
    });
    if (!stop) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy chặng tham quan' });
    }

    // Khóa tên địa điểm & địa chỉ chuẩn với các điểm liên kết từ CSDL địa điểm
    const canEditAddress = !stop.dia_diem_id;

    await prisma.lich_trinh_chi_tiets.update({
      where: { id: stopId },
      data: {
        ...(buoi && ['sang', 'chieu', 'toi'].includes(buoi) ? { buoi } : {}),
        ...(thoi_gian_du_kien !== undefined ? { thoi_gian_du_kien: String(thoi_gian_du_kien).trim() } : {}),
        ...(chi_phi_uoc_tinh !== undefined ? { chi_phi_uoc_tinh: Math.max(0, Number(chi_phi_uoc_tinh) || 0) } : {}),
        ...(ghi_chu !== undefined ? { ghi_chu: String(ghi_chu).trim() } : {}),
        ...(canEditAddress && dia_chi_luu !== undefined ? { dia_chi_luu: String(dia_chi_luu).trim() } : {}),
      },
    });

    // Cập nhật lại tổng chi phí ước tính của lịch trình
    const allStops = await prisma.lich_trinh_chi_tiets.findMany({
      where: { lich_trinh_ngay: { lich_trinh_id: tripId } },
      select: { chi_phi_uoc_tinh: true },
    });
    const newTotalCost = allStops.reduce((sum, s) => sum + Number(s.chi_phi_uoc_tinh || 0), 0);

    await prisma.lich_trinhs.update({
      where: { id: tripId },
      data: {
        tong_chi_phi_uoc_tinh: newTotalCost,
        da_xac_nhan_vuot_ngan_sach: trip.ngan_sach_du_kien
          ? newTotalCost > Number(trip.ngan_sach_du_kien)
          : false,
        phien_ban: { increment: 1 },
      },
    });

    // Đồng bộ các trường AI mở rộng (phương tiện, thời gian di chuyển, km, lưu ý) vào bản nháp liên kết
    const linkedDraft = trip.ban_nhap_ais?.[0];
    if (linkedDraft?.noi_dung_ket_qua?.cac_ngay) {
      const nextAiResult = structuredClone(linkedDraft.noi_dung_ket_qua);
      const targetDay = nextAiResult.cac_ngay.find(
        (d) => Number(d.thu_tu_ngay) === Number(stop.lich_trinh_ngay.thu_tu_ngay)
      );
      if (targetDay?.cac_chang) {
        const targetStop =
          targetDay.cac_chang.find((c) => Number(c.thu_tu) === Number(stop.thu_tu)) ||
          targetDay.cac_chang.find((c) => c.ten_dia_diem === stop.ten_dia_diem_luu);
        if (targetStop) {
          if (buoi) targetStop.buoi = buoi;
          if (thoi_gian_du_kien !== undefined) targetStop.thoi_gian = String(thoi_gian_du_kien).trim();
          if (chi_phi_uoc_tinh !== undefined) targetStop.chi_phi_uoc_tinh = Math.max(0, Number(chi_phi_uoc_tinh) || 0);
          if (ghi_chu !== undefined) targetStop.hoat_dong = String(ghi_chu).trim();
          if (phuong_tien_di_chuyen !== undefined) targetStop.phuong_tien_di_chuyen = String(phuong_tien_di_chuyen).trim();
          if (thoi_gian_di_chuyen_phut !== undefined) {
            targetStop.thoi_gian_di_chuyen_phut = Math.max(0, Number(thoi_gian_di_chuyen_phut) || 0);
          }
          if (khoang_cach_km !== undefined) {
            targetStop.khoang_cach_km = Math.max(0, Number(khoang_cach_km) || 0);
          }
          if (luu_y !== undefined) targetStop.luu_y = String(luu_y).trim();
        }
      }
      nextAiResult.tong_chi_phi_uoc_tinh = newTotalCost;
      await prisma.ban_nhap_ais.update({
        where: { id: linkedDraft.id },
        data: { noi_dung_ket_qua: nextAiResult },
      });
    }

    const fullUpdated = await loadFullTrip(tripId, userId);
    res.json({
      success: true,
      message: 'Cập nhật chặng tham quan thành công',
      data: serializeTrip(fullUpdated),
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc  Thêm chặng mới (từ CSDL hoặc tự do) vào 1 ngày trong lịch trình đã lưu
// @route POST /api/trips/:id/days/:dayId/stops
export const addTripStop = async (req, res) => {
  try {
    const userId = req.user.id;
    const tripId = BigInt(req.params.id);
    const dayId = BigInt(req.params.dayId);
    const {
      dia_diem_id,
      ten_dia_diem_luu,
      dia_chi_luu,
      vi_do_luu,
      kinh_do_luu,
      buoi,
      thoi_gian_du_kien,
      chi_phi_uoc_tinh,
      ghi_chu,
    } = req.body;

    const dayRecord = await prisma.lich_trinh_ngays.findFirst({
      where: {
        id: dayId,
        lich_trinh_id: tripId,
        lich_trinh: tripAccessWhere(userId),
      },
      include: { chi_tiets: { select: { thu_tu: true } } },
    });

    if (!dayRecord) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy ngày lịch trình' });
    }

    let snapshot = {
      dia_diem_id: null,
      ten_dia_diem_luu: ten_dia_diem_luu?.trim() || '',
      dia_chi_luu: dia_chi_luu?.trim() || '',
      vi_do_luu: vi_do_luu ? Number(vi_do_luu) : null,
      kinh_do_luu: kinh_do_luu ? Number(kinh_do_luu) : null,
      chi_phi_uoc_tinh: chi_phi_uoc_tinh !== undefined ? Number(chi_phi_uoc_tinh) : 0,
    };

    if (dia_diem_id && !isNaN(dia_diem_id)) {
      const place = await prisma.dia_diems.findUnique({
        where: { id: BigInt(dia_diem_id) },
      });
      if (place) {
        snapshot = {
          dia_diem_id: place.id,
          ten_dia_diem_luu: place.ten_dia_diem,
          dia_chi_luu: place.dia_chi || '',
          vi_do_luu: place.vi_do ? Number(place.vi_do) : null,
          kinh_do_luu: place.kinh_do ? Number(place.kinh_do) : null,
          chi_phi_uoc_tinh:
            chi_phi_uoc_tinh !== undefined
              ? Number(chi_phi_uoc_tinh)
              : place.gia_tham_quan
              ? Number(place.gia_tham_quan)
              : 0,
        };
      }
    }

    if (!snapshot.ten_dia_diem_luu) {
      return res.status(400).json({
        success: false,
        message: 'Vui lòng nhập hoặc chọn tên địa điểm',
      });
    }

    const nextOrder =
      dayRecord.chi_tiets.reduce((max, s) => Math.max(max, Number(s.thu_tu || 0)), 0) + 1;

    await prisma.lich_trinh_chi_tiets.create({
      data: {
        lich_trinh_ngay_id: dayId,
        dia_diem_id: snapshot.dia_diem_id,
        thu_tu: nextOrder,
        buoi: ['sang', 'chieu', 'toi'].includes(buoi) ? buoi : 'chieu',
        thoi_gian_du_kien: thoi_gian_du_kien?.trim() || '14:00 - 16:00',
        ten_dia_diem_luu: snapshot.ten_dia_diem_luu,
        dia_chi_luu: snapshot.dia_chi_luu || null,
        vi_do_luu: snapshot.vi_do_luu,
        kinh_do_luu: snapshot.kinh_do_luu,
        chi_phi_uoc_tinh: Number.isFinite(snapshot.chi_phi_uoc_tinh) ? snapshot.chi_phi_uoc_tinh : 0,
        ghi_chu: ghi_chu?.trim() || `Tham quan ${snapshot.ten_dia_diem_luu}`,
      },
    });

    const allStops = await prisma.lich_trinh_chi_tiets.findMany({
      where: { lich_trinh_ngay: { lich_trinh_id: tripId } },
      select: { chi_phi_uoc_tinh: true },
    });
    const newTotalCost = allStops.reduce((sum, s) => sum + Number(s.chi_phi_uoc_tinh || 0), 0);

    await prisma.lich_trinhs.update({
      where: { id: tripId },
      data: {
        tong_chi_phi_uoc_tinh: newTotalCost,
        phien_ban: { increment: 1 },
      },
    });

    const fullUpdated = await loadFullTrip(tripId, userId);
    res.status(201).json({
      success: true,
      message: 'Đã thêm chặng tham quan mới',
      data: serializeTrip(fullUpdated),
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc  Thêm ngày mới vào lịch trình đã lưu
// @route POST /api/trips/:id/days
export const addTripDay = async (req, res) => {
  try {
    const userId = req.user.id;
    const tripId = BigInt(req.params.id);

    const trip = await prisma.lich_trinhs.findFirst({
      where: { id: tripId, ...tripAccessWhere(userId) },
      include: { ngays: { orderBy: { thu_tu_ngay: 'desc' }, take: 1 } },
    });
    if (!trip) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy lịch trình' });
    }

    const lastDay = trip.ngays?.[0];
    const nextOrder = (lastDay?.thu_tu_ngay || 0) + 1;
    const baseDate = lastDay?.ngay_tham_quan
      ? new Date(lastDay.ngay_tham_quan)
      : new Date(trip.ngay_bat_dau);
    if (lastDay) {
      baseDate.setDate(baseDate.getDate() + 1);
    }

    await prisma.lich_trinh_ngays.create({
      data: {
        lich_trinh_id: tripId,
        thu_tu_ngay: nextOrder,
        ngay_tham_quan: baseDate,
        ghi_chu: `Ngày ${nextOrder}: Khám phá các điểm đến mới`,
      },
    });

    await prisma.lich_trinhs.update({
      where: { id: tripId },
      data: {
        ngay_ket_thuc: baseDate,
        phien_ban: { increment: 1 },
      },
    });

    const fullUpdated = await loadFullTrip(tripId, userId);
    res.status(201).json({
      success: true,
      message: `Đã thêm Ngày ${nextOrder} vào lịch trình`,
      data: serializeTrip(fullUpdated),
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc  Xóa 1 ngày khỏi lịch trình đã lưu (giữ tối thiểu 1 ngày)
// @route DELETE /api/trips/:id/days/:dayId
export const deleteTripDay = async (req, res) => {
  try {
    const userId = req.user.id;
    const tripId = BigInt(req.params.id);
    const dayId = BigInt(req.params.dayId);

    const trip = await prisma.lich_trinhs.findFirst({
      where: { id: tripId, ...tripAccessWhere(userId) },
      include: { ngays: { orderBy: { thu_tu_ngay: 'asc' } } },
    });
    if (!trip) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy lịch trình' });
    }
    if ((trip.ngays?.length || 0) <= 1) {
      return res.status(400).json({ success: false, message: 'Lịch trình phải có ít nhất 1 ngày' });
    }

    const targetDay = trip.ngays.find((d) => d.id === dayId);
    if (!targetDay) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy ngày cần xóa' });
    }

    await prisma.lich_trinh_ngays.delete({ where: { id: dayId } });

    const [remainingDays, allStops] = await Promise.all([
      prisma.lich_trinh_ngays.findMany({
        where: { lich_trinh_id: tripId },
        orderBy: { thu_tu_ngay: 'asc' },
      }),
      prisma.lich_trinh_chi_tiets.findMany({
        where: { lich_trinh_ngay: { lich_trinh_id: tripId } },
        select: { chi_phi_uoc_tinh: true },
      }),
    ]);

    const startDate = new Date(trip.ngay_bat_dau);
    let lastDate = startDate;
    await Promise.all(
      remainingDays.map((remDay, i) => {
        const d = new Date(startDate);
        d.setDate(startDate.getDate() + i);
        if (i === remainingDays.length - 1) lastDate = d;
        return prisma.lich_trinh_ngays.update({
          where: { id: remDay.id },
          data: { thu_tu_ngay: i + 1, ngay_tham_quan: d },
        });
      })
    );

    const newTotalCost = allStops.reduce((sum, s) => sum + Number(s.chi_phi_uoc_tinh || 0), 0);

    await prisma.lich_trinhs.update({
      where: { id: tripId },
      data: {
        ngay_ket_thuc: lastDate,
        tong_chi_phi_uoc_tinh: newTotalCost,
        phien_ban: { increment: 1 },
      },
    });

    const fullUpdated = await loadFullTrip(tripId, userId);
    res.json({
      success: true,
      message: 'Đã xóa ngày khỏi lịch trình',
      data: serializeTrip(fullUpdated),
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc  Sắp xếp lại thứ tự các chặng trong 1 ngày của lịch trình đã lưu
// @route PUT /api/trips/:id/days/:dayId/reorder
export const reorderTripStops = async (req, res) => {
  try {
    const userId = req.user.id;
    const tripId = BigInt(req.params.id);
    const dayId = BigInt(req.params.dayId);
    const { stop_ids } = req.body;

    if (!Array.isArray(stop_ids) || stop_ids.length === 0) {
      return res.status(400).json({ success: false, message: 'Danh sách thứ tự chặng không hợp lệ' });
    }

    const dayRecord = await prisma.lich_trinh_ngays.findFirst({
      where: { id: dayId, lich_trinh_id: tripId, lich_trinh: tripAccessWhere(userId) },
    });
    if (!dayRecord) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy ngày lịch trình' });
    }

    await Promise.all([
      ...stop_ids.map((sId, i) =>
        prisma.lich_trinh_chi_tiets.updateMany({
          where: { id: BigInt(sId), lich_trinh_ngay_id: dayId },
          data: { thu_tu: i + 1 },
        })
      ),
      prisma.lich_trinhs.update({
        where: { id: tripId },
        data: { phien_ban: { increment: 1 } },
      }),
    ]);

    const fullUpdated = await loadFullTrip(tripId, userId);
    res.json({
      success: true,
      message: 'Đã cập nhật thứ tự các chặng',
      data: serializeTrip(fullUpdated),
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc  Xóa 1 chặng khỏi ngày trong lịch trình đã lưu (giữ tối thiểu 1 chặng/ngày)
// @route DELETE /api/trips/:id/stops/:stopId
export const deleteTripStop = async (req, res) => {
  try {
    const userId = req.user.id;
    const tripId = BigInt(req.params.id);
    const stopId = BigInt(req.params.stopId);

    const stop = await prisma.lich_trinh_chi_tiets.findFirst({
      where: {
        id: stopId,
        lich_trinh_ngay: { lich_trinh_id: tripId, lich_trinh: tripAccessWhere(userId) },
      },
      include: { lich_trinh_ngay: true },
    });

    if (!stop) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy chặng tham quan' });
    }

    const siblingCount = await prisma.lich_trinh_chi_tiets.count({
      where: { lich_trinh_ngay_id: stop.lich_trinh_ngay_id },
    });
    if (siblingCount <= 1) {
      return res.status(400).json({
        success: false,
        message: 'Mỗi ngày phải có ít nhất 1 chặng tham quan',
      });
    }

    await prisma.lich_trinh_chi_tiets.delete({ where: { id: stopId } });

    const [remaining, allStops] = await Promise.all([
      prisma.lich_trinh_chi_tiets.findMany({
        where: { lich_trinh_ngay_id: stop.lich_trinh_ngay_id },
        orderBy: { thu_tu: 'asc' },
      }),
      prisma.lich_trinh_chi_tiets.findMany({
        where: { lich_trinh_ngay: { lich_trinh_id: tripId } },
        select: { chi_phi_uoc_tinh: true },
      }),
    ]);

    const newTotalCost = allStops.reduce((sum, s) => sum + Number(s.chi_phi_uoc_tinh || 0), 0);
    await Promise.all([
      ...remaining.map((rem, i) =>
        prisma.lich_trinh_chi_tiets.update({
          where: { id: rem.id },
          data: { thu_tu: i + 1 },
        })
      ),
      prisma.lich_trinhs.update({
        where: { id: tripId },
        data: {
          tong_chi_phi_uoc_tinh: newTotalCost,
          phien_ban: { increment: 1 },
        },
      }),
    ]);

    const fullUpdated = await loadFullTrip(tripId, userId);
    res.json({
      success: true,
      message: 'Đã xóa chặng tham quan',
      data: serializeTrip(fullUpdated),
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc  Xóa lịch trình (PB09 - UI_22)
// @route DELETE /api/trips/:id
export const deleteTrip = async (req, res) => {
  try {
    const userId = req.user.id;
    const tripId = BigInt(req.params.id);

    const existing = await prisma.lich_trinhs.findUnique({
      where: { id: tripId },
    });

    if (!existing) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy lịch trình cần xóa' });
    }

    if (existing.tai_khoan_id !== BigInt(userId)) {
      return res.status(403).json({
        success: false,
        message: 'Chỉ chủ sở hữu mới có quyền xóa lịch trình này',
      });
    }

    await prisma.lich_trinhs.delete({
      where: { id: tripId },
    });

    res.json({
      success: true,
      message: 'Đã xóa lịch trình thành công',
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc  Lấy top 4 lịch trình công khai nổi bật / đa dạng tỉnh thành cho Trang chủ (không lộ PII)
// @route GET /api/trips/featured
export const getFeaturedTrips = async (req, res) => {
  try {
    const rawTrips = await prisma.lich_trinhs.findMany({
      take: 24,
      orderBy: { id: 'desc' },
      select: {
        id: true,
        ten_lich_trinh: true,
        nguon_tao: true,
        ngan_sach_du_kien: true,
        so_nguoi: true,
        tinh_thanh: {
          select: {
            id: true,
            ten_tinh_thanh: true,
          },
        },
        ngays: {
          orderBy: { thu_tu_ngay: 'asc' },
          select: {
            id: true,
            chi_tiets: {
              orderBy: { thu_tu: 'asc' },
              select: {
                ten_dia_diem_luu: true,
                dia_diem: {
                  select: {
                    ten_dia_diem: true,
                    anh_dai_dien: true,
                  },
                },
              },
            },
          },
        },
      },
    });

    const formattedCandidates = rawTrips
      .map((t) => {
        const allStops = (t.ngays || []).flatMap((n) => n.chi_tiets || []);
        if (allStops.length === 0) return null;

        const stopNames = [];
        let coverImage = null;
        for (const s of allStops) {
          const name = s.dia_diem?.ten_dia_diem || s.ten_dia_diem_luu;
          if (name && !stopNames.includes(name)) stopNames.push(name);
          if (!coverImage && s.dia_diem?.anh_dai_dien) {
            coverImage = s.dia_diem.anh_dai_dien;
          }
        }

        return {
          id: t.id.toString(),
          ten_lich_trinh: t.ten_lich_trinh,
          nguon_tao: t.nguon_tao,
          tinh_thanh: t.tinh_thanh
            ? { id: t.tinh_thanh.id.toString(), ten_tinh_thanh: t.tinh_thanh.ten_tinh_thanh }
            : null,
          so_ngay: Math.max(1, (t.ngays || []).length),
          ngan_sach_du_kien: t.ngan_sach_du_kien ? Number(t.ngan_sach_du_kien) : 0,
          so_luong_nguoi: t.so_nguoi || 1,
          anh_dai_dien: coverImage || '/stitch-assets/25470.png',
          diem_dung_tieu_bieu: stopNames.slice(0, 3),
          tong_diem_dung: allStops.length,
        };
      })
      .filter(Boolean);

    // Ưu tiên chọn 4 lịch trình đa dạng tỉnh thành nhất
    const picked = [];
    const seenProvinces = new Set();
    for (const item of formattedCandidates) {
      const provKey = item.tinh_thanh?.id || item.ten_lich_trinh;
      if (!seenProvinces.has(provKey)) {
        seenProvinces.add(provKey);
        picked.push(item);
      }
      if (picked.length >= 4) break;
    }

    if (picked.length < 4) {
      for (const item of formattedCandidates) {
        if (!picked.some((p) => p.id === item.id)) {
          picked.push(item);
        }
        if (picked.length >= 4) break;
      }
    }

    res.json({
      success: true,
      message: 'Lấy danh sách lịch trình nổi bật thành công',
      data: picked,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};
