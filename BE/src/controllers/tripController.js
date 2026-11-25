import prisma from '../config/db.js';

// Helper serialize BigInt & Decimal cho JSON response (kèm dữ liệu AI phong phú từ bản nháp gốc nếu có)
const serializeTrip = (trip) => {
  if (!trip) return null;
  const linkedDraft = Array.isArray(trip.ban_nhap_ais) ? trip.ban_nhap_ais[0] : null;
  const aiInput = linkedDraft?.du_lieu_dau_vao || null;
  const aiResult = linkedDraft?.noi_dung_ket_qua || null;
  const aiDays = Array.isArray(aiResult?.cac_ngay) ? aiResult.cac_ngay : [];

  const { ban_nhap_ais, ...tripBase } = trip;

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
  };
};

const loadFullTrip = async (tripId, userId) => {
  return await prisma.lich_trinhs.findFirst({
    where: {
      id: tripId,
      tai_khoan_id: BigInt(userId),
    },
    include: {
      tinh_thanh: true,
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
    if (!ten_lich_trinh || !ten_lich_trinh.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Vui lòng nhập tên lịch trình',
        errors: [{ field: 'ten_lich_trinh', message: 'Tên lịch trình không được để trống' }],
      });
    }

    if (!tinh_thanh_id) {
      return res.status(400).json({
        success: false,
        message: 'Vui lòng chọn tỉnh / thành phố cho chuyến đi',
        errors: [{ field: 'tinh_thanh_id', message: 'Tỉnh thành là bắt buộc' }],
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

    if (endDate < startDate) {
      return res.status(400).json({
        success: false,
        message: 'Ngày kết thúc phải diễn ra sau hoặc cùng ngày bắt đầu',
        errors: [{ field: 'ngay_ket_thuc', message: 'Ngày kết thúc không hợp lệ' }],
      });
    }

    const diffDays = Math.ceil((endDate - startDate) / (1000 * 60 * 60 * 24)) + 1;
    if (diffDays > 14) {
      return res.status(400).json({
        success: false,
        message: 'Hệ thống hỗ trợ lịch trình tối đa 14 ngày',
        errors: [{ field: 'ngay_ket_thuc', message: 'Số ngày vượt quá giới hạn 14 ngày' }],
      });
    }

    if (!Array.isArray(danh_sach_ngay) || danh_sach_ngay.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Lịch trình phải có ít nhất 1 ngày tham quan',
        errors: [{ field: 'danh_sach_ngay', message: 'Danh sách ngày không được rỗng' }],
      });
    }

    // 2. Kiểm tra tỉnh thành hợp lệ
    const province = await prisma.tinh_thanh_phos.findUnique({
      where: { id: BigInt(tinh_thanh_id) },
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

    const dbPlaces = placeIds.length > 0
      ? await prisma.dia_diems.findMany({
          where: { id: { in: placeIds } },
        })
      : [];
    const placeMap = new Map(dbPlaces.map((p) => [p.id.toString(), p]));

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
      where: { tai_khoan_id: BigInt(userId) },
      include: {
        tinh_thanh: true,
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
      where: { id: tripId, tai_khoan_id: BigInt(userId) },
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

    await prisma.lich_trinhs.update({
      where: { id: tripId },
      data: {
        ...(ten_lich_trinh && { ten_lich_trinh: ten_lich_trinh.trim() }),
        ...(ngan_sach_du_kien !== undefined && { ngan_sach_du_kien: Number(ngan_sach_du_kien) }),
        ...(so_nguoi !== undefined && { so_nguoi: Number(so_nguoi) }),
        ...(so_thich !== undefined && { so_thich }),
        phien_ban: { increment: 1 },
      },
    });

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
      where: { id: tripId, tai_khoan_id: BigInt(userId) },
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
      where: { id: tripId, tai_khoan_id: BigInt(userId) },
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
        lich_trinh_ngay: { lich_trinh_id: tripId, lich_trinh: { tai_khoan_id: BigInt(userId) } },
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

    const remaining = await prisma.lich_trinh_chi_tiets.findMany({
      where: { lich_trinh_ngay_id: stop.lich_trinh_ngay_id },
      orderBy: { thu_tu: 'asc' },
    });
    for (let i = 0; i < remaining.length; i++) {
      await prisma.lich_trinh_chi_tiets.update({
        where: { id: remaining[i].id },
        data: { thu_tu: i + 1 },
      });
    }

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

    const existing = await prisma.lich_trinhs.findFirst({
      where: { id: tripId, tai_khoan_id: BigInt(userId) },
    });

    if (!existing) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy lịch trình cần xóa' });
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
