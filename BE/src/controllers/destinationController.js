import fs from "fs";
import path from "path";
import ExcelJS from "exceljs";
import prisma from "../config/db.js";
import { removeDiacritics } from "./categoryController.js";
import { uploadImageToSupabase } from "../config/supabase.js";
import { scoreDestinationSearch } from "../utils/vietnameseSearch.js";
import { getOrSetCache, invalidateCache } from "../utils/memoryCache.js";
import { parsePositiveBigInt } from "../utils/parseId.js";

const PROVINCE_CACHE_TTL_MS = 5 * 60 * 1000;
const DEST_LIST_CACHE_TTL_MS = 60 * 1000;
const invalidateReferenceCaches = () => {
  invalidateCache("provinces:");
  invalidateCache("categories:");
  invalidateCache("destinations:");
};

// Helper format địa điểm
const formatDestination = (d) => {
  const totalStars = d.danh_gias?.reduce((sum, g) => sum + g.so_sao, 0) || 0;
  const countRatings = d.danh_gias?.length || d._count?.danh_gias || 0;
  const diem_danh_gia_tb =
    countRatings > 0 ? Number((totalStars / countRatings).toFixed(1)) : 0;

  return {
    id: d.id.toString(),
    tinh_thanh_id: d.tinh_thanh_id ? d.tinh_thanh_id.toString() : null,
    tinh_thanh: d.tinh_thanh
      ? {
          id: d.tinh_thanh.id.toString(),
          ten_tinh_thanh: d.tinh_thanh.ten_tinh_thanh,
          ma_tinh_thanh: d.tinh_thanh.ma_tinh_thanh,
        }
      : null,
    ten_dia_diem: d.ten_dia_diem,
    mo_ta_ngan: d.mo_ta_ngan,
    mo_ta_chi_tiet: d.mo_ta_chi_tiet,
    dia_chi: d.dia_chi,
    vi_do: d.vi_do !== null ? Number(d.vi_do) : null,
    kinh_do: d.kinh_do !== null ? Number(d.kinh_do) : null,
    gia_tham_quan: d.gia_tham_quan !== null ? Number(d.gia_tham_quan) : 0,
    anh_dai_dien: d.anh_dai_dien,
    thoi_diem_ly_tuong: d.thoi_diem_ly_tuong || null,
    gio_mo_cua: d.gio_mo_cua || null,
    gio_dong_cua: d.gio_dong_cua || null,
    trai_nghiem_noi_bat: Array.isArray(d.trai_nghiem_noi_bat)
      ? d.trai_nghiem_noi_bat
      : [],
    noi_bat: Boolean(d.noi_bat),
    trang_thai: d.trang_thai,
    phien_ban: d.phien_ban,
    created_at: d.created_at,
    updated_at: d.updated_at,
    danh_mucs: d.dia_diem_danh_mucs
      ? d.dia_diem_danh_mucs
          .filter((dm) => dm.danh_muc)
          .map((dm) => ({
            id: dm.danh_muc.id.toString(),
            ten_danh_muc: dm.danh_muc.ten_danh_muc,
            nhom_danh_muc_id: dm.danh_muc.nhom_danh_muc_id?.toString() || null,
          }))
      : [],
    hinh_anhs: d.dia_diem_hinh_anhs
      ? d.dia_diem_hinh_anhs.map((img) => ({
          id: img.id.toString(),
          duong_dan: img.duong_dan,
          mo_ta: img.mo_ta || null,
          thu_tu: img.thu_tu,
        }))
      : [],
    diem_danh_gia_tb,
    so_danh_gia: countRatings,
    so_yeu_thich: d._count?.yeu_thichs || 0,
    danh_gia_danh_sach: d.danh_gias
      ? d.danh_gias
          .filter((g) => g.id != null)
          .map((g) => ({
            id: g.id.toString(),
            so_sao: g.so_sao,
            noi_dung: g.noi_dung,
            hinh_anhs: Array.isArray(g.hinh_anhs) ? g.hinh_anhs : [],
            created_at: g.created_at,
            nguoi_danh_gia: g.tai_khoan
              ? {
                  id: g.tai_khoan.id.toString(),
                  ho_ten: g.tai_khoan.ho_ten,
                  anh_dai_dien: g.tai_khoan.anh_dai_dien,
                }
              : null,
          }))
      : [],
  };
};

// @desc  Lấy danh sách tỉnh / thành phố
// @route GET /api/destinations/provinces hoặc GET /api/provinces
export const getProvinces = async (req, res) => {
  try {
    const data = await getOrSetCache(
      "provinces:all",
      PROVINCE_CACHE_TTL_MS,
      async () => {
        const provinces = await prisma.tinh_thanh_phos.findMany({
          orderBy: { ten_tinh_thanh: "asc" },
          include: {
            _count: {
              select: {
                dia_diems: { where: { trang_thai: "hien_thi" } },
              },
            },
          },
        });
        return provinces.map((p) => ({
          id: p.id.toString(),
          ten_tinh_thanh: p.ten_tinh_thanh,
          ma_tinh_thanh: p.ma_tinh_thanh,
          so_dia_diem: p._count?.dia_diems || 0,
        }));
      },
    );

    res.set("Cache-Control", "public, max-age=60");
    res.json({
      success: true,
      data,
    });
  } catch (error) {
    if (error.statusCode === 409) {
      return res.status(409).json({
        success: false,
        conflict: true,
        message: error.message,
      });
    }
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc  Lấy danh sách địa điểm du lịch (PB05, PB19, UI_27)
// @route GET /api/destinations
export const getDestinations = async (req, res) => {
  try {
    const page = Math.max(1, parseInt(req.query.page) || 1);
    const limit = Math.min(10, Math.max(1, parseInt(req.query.limit) || 10));
    const skip = (page - 1) * limit;

    const {
      search,
      tinh_thanh_id,
      danh_muc_id,
      trang_thai,
      noi_bat,
      min_rating,
      sort,
    } = req.query;

    const where = {};

    // Lọc theo trạng thái xóa (chỉ Admin mới được phép lọc da_xoa hoặc xem all)
    if (req.user?.vai_tro === "admin") {
      if (trang_thai && trang_thai !== "all") {
        where.trang_thai = trang_thai;
      }
    } else {
      // Người dùng bình thường / khách vãng lai chỉ xem địa điểm hiển thị
      where.trang_thai = "hien_thi";
    }

    // Lọc theo tỉnh thành
    if (tinh_thanh_id) {
      const provId = parsePositiveBigInt(tinh_thanh_id);
      if (!provId) {
        return res
          .status(400)
          .json({
            success: false,
            message: "Mã tỉnh / thành phố không hợp lệ",
          });
      }
      where.tinh_thanh_id = provId;
    }

    // Lọc theo cờ nổi bật
    if (noi_bat !== undefined && noi_bat !== "") {
      where.noi_bat = noi_bat === "true" || noi_bat === true || noi_bat === "1";
    }

    // Lọc theo điểm đánh giá tối thiểu (lọc theo điểm trung bình thực tế từ danh_gias)
    const minRatingNum =
      min_rating !== undefined &&
      min_rating !== "" &&
      !Number.isNaN(Number(min_rating))
        ? Number(min_rating)
        : null;

    // Tìm kiếm thông minh tiếng Việt (có dấu/không dấu, hoa/thường, đa trường, chịu lỗi gõ nhầm)
    const hasSearch = Boolean(search && search.trim());

    // Lọc theo nhiều danh mục con cùng lúc (PB05)
    let catIds = [];
    const dmParam = req.query.danh_muc_ids || req.query.danh_muc_id;
    if (dmParam) {
      const rawCatList = Array.isArray(dmParam)
        ? dmParam
        : typeof dmParam === "string" && dmParam.includes(",")
          ? dmParam.split(",")
          : [dmParam];
      for (const rawId of rawCatList) {
        const trimmed = String(rawId || "").trim();
        if (!trimmed) continue;
        const parsedCat = parsePositiveBigInt(trimmed);
        if (!parsedCat) {
          return res
            .status(400)
            .json({ success: false, message: "Mã danh mục không hợp lệ" });
        }
        catIds.push(parsedCat);
      }
    }

    if (catIds.length > 0) {
      where.dia_diem_danh_mucs = {
        some: {
          danh_muc_id: { in: catIds },
        },
      };
    } else if (req.query.nhom_danh_muc_id) {
      const groupId = parsePositiveBigInt(req.query.nhom_danh_muc_id);
      if (!groupId) {
        return res
          .status(400)
          .json({ success: false, message: "Mã nhóm danh mục không hợp lệ" });
      }
      where.dia_diem_danh_mucs = {
        some: {
          danh_muc: {
            nhom_danh_muc_id: groupId,
          },
        },
      };
    }

    const hasFilter = Boolean(
      tinh_thanh_id ||
      catIds.length > 0 ||
      req.query.nhom_danh_muc_id ||
      (noi_bat !== undefined && noi_bat !== "") ||
      (min_rating !== undefined && min_rating !== ""),
    );

    const getComputedRating = (d) => {
      const reviews = d.danh_gias || [];
      if (reviews.length === 0) return 0;
      return Number(
        (
          reviews.reduce((sum, g) => sum + Number(g.so_sao || 0), 0) /
          reviews.length
        ).toFixed(1),
      );
    };

    // Sắp xếp
    let orderBy = { created_at: "desc" };
    if (sort === "oldest") orderBy = { created_at: "asc" };
    if (sort === "name_asc") orderBy = { ten_dia_diem: "asc" };
    if (sort === "name_desc") orderBy = { ten_dia_diem: "desc" };
    if (sort === "price_asc") orderBy = { gia_tham_quan: "asc" };
    if (sort === "price_desc") orderBy = { gia_tham_quan: "desc" };
    if (sort === "rating_desc")
      orderBy = [{ diem_danh_gia_tb: "desc" }, { created_at: "desc" }];

    const isAdmin = req.user?.vai_tro === "admin";
    const cacheKey = `destinations:list:${isAdmin ? "admin" : "public"}:${JSON.stringify({
      page,
      limit,
      search: search || "",
      tinh_thanh_id: tinh_thanh_id || "",
      danh_muc_ids: req.query.danh_muc_ids || danh_muc_id || "",
      nhom_danh_muc_id: req.query.nhom_danh_muc_id || "",
      trang_thai: trang_thai || "",
      noi_bat: noi_bat ?? "",
      min_rating: min_rating ?? "",
      sort: sort || "",
    })}`;

    const responsePayload = await getOrSetCache(
      cacheKey,
      DEST_LIST_CACHE_TTL_MS,
      async () => {
        const includeObj = {
          tinh_thanh: true,
          dia_diem_danh_mucs: {
            include: {
              danh_muc: true,
            },
          },
          dia_diem_hinh_anhs: true,
          danh_gias: {
            select: { so_sao: true },
          },
          _count: {
            select: { danh_gias: true, yeu_thichs: true },
          },
        };

        let total = 0;
        let destinations = [];
        let totalFeatured = 0;
        let avgRating = 0;

        if (hasSearch || minRatingNum !== null) {
          // Chỉ tải các trường nhẹ phục vụ chấm điểm / lọc, sau đó mới query chi tiết đúng 10 dòng của trang
          const lightCandidates = await prisma.dia_diems.findMany({
            where,
            orderBy,
            select: {
              id: true,
              ten_dia_diem: true,
              mo_ta_ngan: true,
              dia_chi: true,
              noi_bat: true,
              diem_danh_gia_tb: true,
              created_at: true,
              tinh_thanh: { select: { ten_tinh_thanh: true } },
              dia_diem_danh_mucs: {
                select: {
                  danh_muc: { select: { ten_danh_muc: true } },
                },
              },
            },
          });

          const getLightRating = (d) => Number(d.diem_danh_gia_tb || 0);

          let matched = lightCandidates.filter((d) =>
            minRatingNum !== null ? getLightRating(d) >= minRatingNum : true,
          );

          if (hasSearch) {
            matched = matched
              .map((d) => ({
                dest: d,
                score: scoreDestinationSearch(d, search.trim()),
              }))
              .filter((item) => item.score > 0);

            if (!sort) {
              matched.sort((a, b) => b.score - a.score);
            }
            matched = matched.map((item) => item.dest);
          } else if (!sort || sort === "rating_desc") {
            matched.sort((a, b) => {
              const diff = getLightRating(b) - getLightRating(a);
              if (diff !== 0) return diff;
              return (
                new Date(b.created_at).getTime() -
                new Date(a.created_at).getTime()
              );
            });
          }

          total = matched.length;
          totalFeatured = matched.filter((d) => d.noi_bat).length;
          const rated = matched.filter((d) => getLightRating(d) > 0);
          avgRating =
            rated.length > 0
              ? Number(
                  (
                    rated.reduce((sum, d) => sum + getLightRating(d), 0) /
                    rated.length
                  ).toFixed(2),
                )
              : 0;

          const pageSlice = matched.slice(skip, skip + limit);
          const pageIds = pageSlice.map((d) => d.id);
          if (pageIds.length > 0) {
            const fullRows = await prisma.dia_diems.findMany({
              where: { id: { in: pageIds } },
              include: includeObj,
            });
            const rowById = new Map(fullRows.map((r) => [r.id.toString(), r]));
            destinations = pageIds
              .map((id) => rowById.get(id.toString()))
              .filter(Boolean);
          }
        } else {
          // Phân trang trực tiếp ở SQL (kể cả khi lọc theo tỉnh/danh mục) -> chỉ tải 10 bản ghi
          const effectiveOrderBy =
            !sort && hasFilter
              ? [{ diem_danh_gia_tb: "desc" }, { created_at: "desc" }]
              : orderBy;

          const [cnt, list, featCnt, ratingAgg] = await Promise.all([
            prisma.dia_diems.count({ where }),
            prisma.dia_diems.findMany({
              where,
              skip,
              take: limit,
              orderBy: effectiveOrderBy,
              include: includeObj,
            }),
            prisma.dia_diems.count({ where: { ...where, noi_bat: true } }),
            prisma.danh_gias.aggregate({
              _avg: { so_sao: true },
              where: { dia_diem: where },
            }),
          ]);
          total = cnt;
          destinations = list;
          totalFeatured = featCnt;
          avgRating = ratingAgg._avg?.so_sao
            ? Number(Number(ratingAgg._avg.so_sao).toFixed(2))
            : 0;
        }

        return {
          success: true,
          message: "Lấy danh sách địa điểm thành công",
          data: destinations.map(formatDestination),
          stats: {
            total_featured: totalFeatured,
            avg_rating: avgRating,
          },
          pagination: {
            page,
            limit,
            total,
            totalPages: Math.ceil(total / limit) || 1,
          },
        };
      },
    );

    res.json(responsePayload);
  } catch (error) {
    if (error.statusCode === 409) {
      return res.status(409).json({
        success: false,
        conflict: true,
        message: error.message,
      });
    }
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc  Lấy chi tiết một địa điểm du lịch (PB05, PB19)
// @route GET /api/destinations/:id
export const getDestinationById = async (req, res) => {
  try {
    const id = BigInt(req.params.id);
    const destination = await prisma.dia_diems.findUnique({
      where: { id },
      include: {
        tinh_thanh: true,
        dia_diem_danh_mucs: {
          include: { danh_muc: true },
        },
        dia_diem_hinh_anhs: {
          orderBy: { thu_tu: "asc" },
        },
        danh_gias: {
          orderBy: { created_at: "desc" },
          include: {
            tai_khoan: {
              select: { id: true, ho_ten: true, anh_dai_dien: true },
            },
          },
        },
        _count: {
          select: { danh_gias: true, yeu_thichs: true },
        },
      },
    });

    if (
      !destination ||
      (destination.trang_thai === "da_xoa" && req.user?.vai_tro !== "admin")
    ) {
      return res.status(404).json({
        success: false,
        message: "Không tìm thấy địa điểm du lịch",
      });
    }

    res.json({
      success: true,
      data: formatDestination(destination),
    });
  } catch (error) {
    if (error.statusCode === 409) {
      return res.status(409).json({
        success: false,
        conflict: true,
        message: error.message,
      });
    }
    res.status(500).json({ success: false, message: error.message });
  }
};

const normalizeSubImages = (hinhAnhPhu, diaDiemId) => {
  if (!Array.isArray(hinhAnhPhu)) return [];
  return hinhAnhPhu
    .map((item, idx) => {
      const url =
        typeof item === "string" ? item.trim() : (item?.duong_dan || "").trim();
      const moTa =
        typeof item === "object" && item?.mo_ta
          ? String(item.mo_ta).trim().slice(0, 255)
          : null;
      return {
        dia_diem_id: diaDiemId,
        duong_dan: url,
        mo_ta: moTa || null,
        thu_tu: idx + 1,
      };
    })
    .filter((img) => Boolean(img.duong_dan));
};

const normalizeExperiences = (raw) => {
  const list = Array.isArray(raw)
    ? raw
    : typeof raw === "string"
      ? raw.split("\n")
      : [];
  const cleaned = list
    .map((s) => String(s || "").trim())
    .filter(Boolean)
    .slice(0, 4);
  return cleaned.length > 0 ? cleaned : null;
};

// @desc  Admin tạo mới địa điểm du lịch (PB19, UI_28)
// @route POST /api/destinations
export const createDestination = async (req, res) => {
  try {
    const {
      ten_dia_diem,
      tinh_thanh_id,
      mo_ta_ngan,
      mo_ta_chi_tiet,
      dia_chi,
      vi_do,
      kinh_do,
      gia_tham_quan,
      anh_dai_dien,
      thoi_diem_ly_tuong,
      gio_mo_cua,
      gio_dong_cua,
      trai_nghiem_noi_bat,
      noi_bat,
      danh_muc_ids,
      hinh_anh_phu,
    } = req.body;

    if (typeof ten_dia_diem !== "string" || !ten_dia_diem.trim()) {
      return res.status(400).json({
        success: false,
        message: "Tên địa điểm du lịch không được để trống",
      });
    }

    const tinhThanhId = parsePositiveBigInt(tinh_thanh_id);
    if (!tinhThanhId) {
      return res.status(400).json({
        success: false,
        message: "Vui lòng chọn Tỉnh / Thành phố hợp lệ cho địa điểm",
      });
    }

    const hasVal = (v) => v !== undefined && v !== "" && v !== null;
    if (hasVal(vi_do)) {
      const lat = Number(vi_do);
      if (!Number.isFinite(lat) || lat < -90 || lat > 90) {
        return res
          .status(400)
          .json({
            success: false,
            message: "Vĩ độ phải nằm trong khoảng từ -90 đến 90",
          });
      }
    }
    if (hasVal(kinh_do)) {
      const lng = Number(kinh_do);
      if (!Number.isFinite(lng) || lng < -180 || lng > 180) {
        return res
          .status(400)
          .json({
            success: false,
            message: "Kinh độ phải nằm trong khoảng từ -180 đến 180",
          });
      }
    }
    if (hasVal(gia_tham_quan)) {
      const price = Number(gia_tham_quan);
      if (!Number.isFinite(price) || price < 0) {
        return res
          .status(400)
          .json({ success: false, message: "Giá tham quan không được âm" });
      }
    }

    const province = await prisma.tinh_thanh_phos.findUnique({
      where: { id: tinhThanhId },
      select: { id: true },
    });
    if (!province) {
      return res.status(400).json({
        success: false,
        message: "Tỉnh / Thành phố không tồn tại trong hệ thống",
      });
    }

    let validCatIds = [];
    if (Array.isArray(danh_muc_ids) && danh_muc_ids.length > 0) {
      const parsed = danh_muc_ids.map(parsePositiveBigInt);
      if (parsed.some((c) => c === null)) {
        return res.status(400).json({
          success: false,
          message: "Danh mục không hợp lệ",
        });
      }
      validCatIds = [...new Set(parsed)];
      const existingCatCount = await prisma.danh_mucs.count({
        where: { id: { in: validCatIds } },
      });
      if (existingCatCount !== validCatIds.length) {
        return res.status(400).json({
          success: false,
          message: "Một hoặc nhiều danh mục không tồn tại trong hệ thống",
        });
      }
    }

    // Thực hiện trong Transaction để đảm bảo tính toàn vẹn
    const result = await prisma.$transaction(async (tx) => {
      // 1. Tạo địa điểm
      const newDest = await tx.dia_diems.create({
        data: {
          ten_dia_diem: ten_dia_diem.trim(),
          tinh_thanh_id: tinhThanhId,
          mo_ta_ngan: mo_ta_ngan ? mo_ta_ngan.trim() : null,
          mo_ta_chi_tiet: mo_ta_chi_tiet ? mo_ta_chi_tiet.trim() : null,
          dia_chi: dia_chi ? dia_chi.trim() : null,
          vi_do:
            vi_do !== undefined && vi_do !== "" && vi_do !== null
              ? Number(vi_do)
              : null,
          kinh_do:
            kinh_do !== undefined && kinh_do !== "" && kinh_do !== null
              ? Number(kinh_do)
              : null,
          gia_tham_quan:
            gia_tham_quan !== undefined &&
            gia_tham_quan !== "" &&
            gia_tham_quan !== null
              ? Number(gia_tham_quan)
              : 0,
          anh_dai_dien: anh_dai_dien || null,
          thoi_diem_ly_tuong: thoi_diem_ly_tuong
            ? String(thoi_diem_ly_tuong).trim().slice(0, 100)
            : null,
          gio_mo_cua: gio_mo_cua ? String(gio_mo_cua).trim().slice(0, 20) : null,
          gio_dong_cua: gio_dong_cua ? String(gio_dong_cua).trim().slice(0, 20) : null,
          trai_nghiem_noi_bat: normalizeExperiences(trai_nghiem_noi_bat),
          noi_bat: Boolean(noi_bat),
          trang_thai: "hien_thi",
          phien_ban: 1,
        },
      });

      // 2. Gắn các danh mục liên kết nếu có
      if (validCatIds.length > 0) {
        const relations = validCatIds.map((dmId) => ({
          dia_diem_id: newDest.id,
          danh_muc_id: dmId,
        }));
        await tx.dia_diem_danh_mucs.createMany({
          data: relations,
          skipDuplicates: true,
        });
      }

      // 3. Thêm danh sách ảnh phụ nếu có
      const subImages = normalizeSubImages(hinh_anh_phu, newDest.id);
      if (subImages.length > 0) {
        await tx.dia_diem_hinh_anhs.createMany({
          data: subImages,
        });
      }

      return newDest;
    });

    // Lấy bản ghi đầy đủ vừa tạo
    const created = await prisma.dia_diems.findUnique({
      where: { id: result.id },
      include: {
        tinh_thanh: true,
        dia_diem_danh_mucs: { include: { danh_muc: true } },
        dia_diem_hinh_anhs: true,
      },
    });
    invalidateReferenceCaches();

    res.status(201).json({
      success: true,
      message: "Tạo địa điểm du lịch thành công",
      data: formatDestination(created),
    });
  } catch (error) {
    if (error.statusCode === 409) {
      return res.status(409).json({
        success: false,
        conflict: true,
        message: error.message,
      });
    }
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc  Admin cập nhật địa điểm du lịch (PB19, UI_28) - Có Optimistic Locking (phien_ban)
// @route PUT /api/destinations/:id
export const updateDestination = async (req, res) => {
  try {
    const id = BigInt(req.params.id);
    const {
      ten_dia_diem,
      tinh_thanh_id,
      mo_ta_ngan,
      mo_ta_chi_tiet,
      dia_chi,
      vi_do,
      kinh_do,
      gia_tham_quan,
      anh_dai_dien,
      thoi_diem_ly_tuong,
      gio_mo_cua,
      gio_dong_cua,
      trai_nghiem_noi_bat,
      noi_bat,
      trang_thai,
      phien_ban,
      danh_muc_ids,
      hinh_anh_phu,
    } = req.body;

    const existing = await prisma.dia_diems.findUnique({
      where: { id },
    });

    if (!existing) {
      return res.status(404).json({
        success: false,
        message: "Địa điểm du lịch không tồn tại",
      });
    }

    // 🔴 RÀNG BUỘC OPTIMISTIC LOCKING: Kiểm tra phiên bản dữ liệu
    if (phien_ban !== undefined && existing.phien_ban !== Number(phien_ban)) {
      return res.status(409).json({
        success: false,
        conflict: true,
        current_version: existing.phien_ban,
        message:
          "Dữ liệu địa điểm đã được cập nhật bởi một người quản trị khác. Vui lòng tải lại trang để xem thông tin mới nhất.",
      });
    }

    if (
      ten_dia_diem !== undefined &&
      (typeof ten_dia_diem !== "string" || !ten_dia_diem.trim())
    ) {
      return res
        .status(400)
        .json({ success: false, message: "Tên địa điểm du lịch không hợp lệ" });
    }

    const hasVal = (v) => v !== undefined && v !== "" && v !== null;
    if (hasVal(vi_do)) {
      const lat = Number(vi_do);
      if (!Number.isFinite(lat) || lat < -90 || lat > 90) {
        return res
          .status(400)
          .json({
            success: false,
            message: "Vĩ độ phải nằm trong khoảng từ -90 đến 90",
          });
      }
    }
    if (hasVal(kinh_do)) {
      const lng = Number(kinh_do);
      if (!Number.isFinite(lng) || lng < -180 || lng > 180) {
        return res
          .status(400)
          .json({
            success: false,
            message: "Kinh độ phải nằm trong khoảng từ -180 đến 180",
          });
      }
    }
    if (hasVal(gia_tham_quan)) {
      const price = Number(gia_tham_quan);
      if (!Number.isFinite(price) || price < 0) {
        return res
          .status(400)
          .json({ success: false, message: "Giá tham quan không được âm" });
      }
    }

    let parsedTinhThanhId = null;
    if (tinh_thanh_id !== undefined) {
      parsedTinhThanhId = parsePositiveBigInt(tinh_thanh_id);
      if (!parsedTinhThanhId) {
        return res
          .status(400)
          .json({
            success: false,
            message: "Mã Tỉnh / Thành phố không hợp lệ",
          });
      }
      const province = await prisma.tinh_thanh_phos.findUnique({
        where: { id: parsedTinhThanhId },
        select: { id: true },
      });
      if (!province) {
        return res
          .status(400)
          .json({
            success: false,
            message: "Tỉnh / Thành phố không tồn tại trong hệ thống",
          });
      }
    }

    const updated = await prisma.$transaction(async (tx) => {
      // 1. Cập nhật thông tin chính & tăng phien_ban + 1
      const updateData = {
        phien_ban: existing.phien_ban + 1,
      };

      if (ten_dia_diem !== undefined) {
        updateData.ten_dia_diem = ten_dia_diem.trim();
      }
      if (parsedTinhThanhId !== null) {
        updateData.tinh_thanh_id = parsedTinhThanhId;
      }
      if (mo_ta_ngan !== undefined)
        updateData.mo_ta_ngan = mo_ta_ngan ? mo_ta_ngan.trim() : null;
      if (mo_ta_chi_tiet !== undefined)
        updateData.mo_ta_chi_tiet = mo_ta_chi_tiet
          ? mo_ta_chi_tiet.trim()
          : null;
      if (dia_chi !== undefined)
        updateData.dia_chi = dia_chi ? dia_chi.trim() : null;
      if (vi_do !== undefined)
        updateData.vi_do =
          vi_do !== "" && vi_do !== null ? Number(vi_do) : null;
      if (kinh_do !== undefined)
        updateData.kinh_do =
          kinh_do !== "" && kinh_do !== null ? Number(kinh_do) : null;
      if (gia_tham_quan !== undefined)
        updateData.gia_tham_quan =
          gia_tham_quan !== "" && gia_tham_quan !== null
            ? Number(gia_tham_quan)
            : 0;
      if (anh_dai_dien !== undefined)
        updateData.anh_dai_dien = anh_dai_dien || null;
      if (thoi_diem_ly_tuong !== undefined) {
        updateData.thoi_diem_ly_tuong = thoi_diem_ly_tuong
          ? String(thoi_diem_ly_tuong).trim().slice(0, 100)
          : null;
      }
      if (gio_mo_cua !== undefined) {
        updateData.gio_mo_cua = gio_mo_cua
          ? String(gio_mo_cua).trim().slice(0, 20)
          : null;
      }
      if (gio_dong_cua !== undefined) {
        updateData.gio_dong_cua = gio_dong_cua
          ? String(gio_dong_cua).trim().slice(0, 20)
          : null;
      }
      if (trai_nghiem_noi_bat !== undefined) {
        updateData.trai_nghiem_noi_bat =
          normalizeExperiences(trai_nghiem_noi_bat);
      }
      if (noi_bat !== undefined) updateData.noi_bat = Boolean(noi_bat);
      if (trang_thai !== undefined) updateData.trang_thai = trang_thai;

      const updateResult = await tx.dia_diems.updateMany({
        where: {
          id,
          ...(phien_ban !== undefined ? { phien_ban: Number(phien_ban) } : {}),
        },
        data: {
          ...updateData,
          phien_ban: { increment: 1 },
        },
      });

      if (updateResult.count === 0) {
        const conflictErr = new Error(
          "Dữ liệu địa điểm đã được cập nhật bởi một người quản trị khác. Vui lòng tải lại trang để xem thông tin mới nhất.",
        );
        conflictErr.statusCode = 409;
        conflictErr.conflict = true;
        throw conflictErr;
      }

      const dest = { id };

      // 2. Cập nhật danh mục con nếu danh sách được gửi lên
      if (Array.isArray(danh_muc_ids)) {
        await tx.dia_diem_danh_mucs.deleteMany({
          where: { dia_diem_id: id },
        });

        if (danh_muc_ids.length > 0) {
          const relations = danh_muc_ids.map((dmId) => ({
            dia_diem_id: id,
            danh_muc_id: BigInt(dmId),
          }));
          await tx.dia_diem_danh_mucs.createMany({
            data: relations,
            skipDuplicates: true,
          });
        }
      }

      // 3. Cập nhật ảnh phụ nếu có
      if (Array.isArray(hinh_anh_phu)) {
        await tx.dia_diem_hinh_anhs.deleteMany({
          where: { dia_diem_id: id },
        });

        const subImages = normalizeSubImages(hinh_anh_phu, id);
        if (subImages.length > 0) {
          await tx.dia_diem_hinh_anhs.createMany({
            data: subImages,
          });
        }
      }

      return dest;
    });

    const fullResult = await prisma.dia_diems.findUnique({
      where: { id },
      include: {
        tinh_thanh: true,
        dia_diem_danh_mucs: { include: { danh_muc: true } },
        dia_diem_hinh_anhs: true,
      },
    });
    invalidateReferenceCaches();

    res.json({
      success: true,
      message: "Cập nhật địa điểm du lịch thành công",
      data: formatDestination(fullResult),
    });
  } catch (error) {
    if (error.statusCode === 409) {
      return res.status(409).json({
        success: false,
        conflict: true,
        message: error.message,
      });
    }
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc  Admin bật/tắt cờ nổi bật nhanh chóng (PB19, UI_27) - 1 query tối ưu cho Cloud DB
// @route PATCH /api/destinations/:id/toggle-featured
export const toggleFeatured = async (req, res) => {
  try {
    const id = BigInt(req.params.id);
    const affected = await prisma.$executeRaw`
      UPDATE dia_diems
      SET noi_bat = NOT noi_bat,
          phien_ban = phien_ban + 1,
          updated_at = NOW()
      WHERE id = ${id}
    `;

    if (!affected) {
      return res.status(404).json({
        success: false,
        message: "Địa điểm du lịch không tồn tại",
      });
    }

    invalidateCache("destinations:");

    res.json({
      success: true,
      message: "Đã cập nhật trạng thái nổi bật thành công",
      data: {
        id: id.toString(),
      },
    });
  } catch (error) {
    if (error.statusCode === 409) {
      return res.status(409).json({
        success: false,
        conflict: true,
        message: error.message,
      });
    }
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc  Admin xóa địa điểm du lịch (PB19, UI_27)
// @route DELETE /api/destinations/:id
export const deleteDestination = async (req, res) => {
  try {
    const id = BigInt(req.params.id);
    const existing = await prisma.dia_diems.findUnique({ where: { id } });

    if (!existing) {
      return res.status(404).json({
        success: false,
        message: "Địa điểm không tồn tại",
      });
    }

    // xóa: đánh dấu trang_thai = 'da_xoa'
    const softDeleted = await prisma.dia_diems.update({
      where: { id },
      data: {
        trang_thai: "da_xoa",
        phien_ban: existing.phien_ban + 1,
      },
    });
    invalidateReferenceCaches();

    res.json({
      success: true,
      message: `Đã xóa địa điểm "${softDeleted.ten_dia_diem}" vào thùng rác`,
      data: {
        id: softDeleted.id.toString(),
        trang_thai: softDeleted.trang_thai,
      },
    });
  } catch (error) {
    if (error.statusCode === 409) {
      return res.status(409).json({
        success: false,
        conflict: true,
        message: error.message,
      });
    }
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc  Admin KHÔI PHỤC địa điểm bị xóa (PB19, UI_27)
// @route PATCH /api/destinations/:id/restore
export const restoreDestination = async (req, res) => {
  try {
    const id = BigInt(req.params.id);
    const existing = await prisma.dia_diems.findUnique({ where: { id } });

    if (!existing) {
      return res.status(404).json({
        success: false,
        message: "Địa điểm không tồn tại",
      });
    }

    const restored = await prisma.dia_diems.update({
      where: { id },
      data: {
        trang_thai: "hien_thi",
        phien_ban: existing.phien_ban + 1,
      },
    });
    invalidateReferenceCaches();

    res.json({
      success: true,
      message: `Đã khôi phục địa điểm "${restored.ten_dia_diem}" thành công`,
      data: {
        id: restored.id.toString(),
        trang_thai: restored.trang_thai,
      },
    });
  } catch (error) {
    if (error.statusCode === 409) {
      return res.status(409).json({
        success: false,
        conflict: true,
        message: error.message,
      });
    }
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc  Upload ảnh địa điểm du lịch lên Supabase Storage / local
// @route POST /api/destinations/upload
export const uploadDestinationImage = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: "Vui lòng chọn file hình ảnh",
      });
    }

    let finalUrl = null;
    try {
      finalUrl = await uploadImageToSupabase(
        req.file.buffer,
        `dest_${Date.now()}_${req.file.originalname}`,
        req.file.mimetype,
      );
    } catch (e) {
      console.warn("Lỗi upload Supabase Storage, fallback local:", e.message);
    }

    if (!finalUrl) {
      const uploadDir = path.join(process.cwd(), "uploads/destinations");
      if (!fs.existsSync(uploadDir)) {
        fs.mkdirSync(uploadDir, { recursive: true });
      }
      const ext = path.extname(req.file.originalname) || ".jpg";
      const fileName = `dest_${Date.now()}${ext}`;
      const localFilePath = path.join(uploadDir, fileName);
      fs.writeFileSync(localFilePath, req.file.buffer);
      finalUrl = `/uploads/destinations/${fileName}`;
    }

    res.json({
      success: true,
      message: "Tải lên hình ảnh địa điểm thành công",
      data: {
        url: finalUrl,
      },
    });
  } catch (error) {
    if (error.statusCode === 409) {
      return res.status(409).json({
        success: false,
        conflict: true,
        message: error.message,
      });
    }
    res.status(500).json({ success: false, message: error.message });
  }
};

const normalizeImportImageUrl = (raw) => {
  const val = String(raw || "").trim();
  if (!val) return "";
  return val.replace(/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?/i, "");
};

const parseImportPrice = (raw) => {
  if (raw === null || raw === undefined || raw === "") return 0;
  if (typeof raw === "number")
    return Number.isFinite(raw) && raw >= 0 ? Math.round(raw) : NaN;
  const s = String(raw).trim().toLowerCase();
  if (s === "miễn phí" || s === "mien phi" || s === "free") return 0;
  const digits = s.replace(/[^\d.-]/g, "");
  const n = Number(digits);
  return Number.isFinite(n) && n >= 0 ? Math.round(n) : NaN;
};

const parseImportBool = (raw) => {
  if (typeof raw === "boolean") return raw;
  const s = removeDiacritics(String(raw || ""));
  return s === "co" || s === "true" || s === "1" || s === "yes";
};

// @desc  Admin nhập hàng loạt địa điểm từ file CSV/JSON (hỗ trợ dryRun xem trước)
// @route POST /api/destinations/bulk-import
export const bulkImportDestinations = async (req, res) => {
  try {
    const { items, mode = "skip", dryRun = false } = req.body || {};
    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({
        success: false,
        message: "Danh sách địa điểm nhập vào đang trống",
      });
    }
    if (items.length > 1500) {
      return res.status(400).json({
        success: false,
        message: "Mỗi lần chỉ nhập tối đa 1500 địa điểm để đảm bảo ổn định",
      });
    }

    const [provinces, categories] = await Promise.all([
      prisma.tinh_thanh_phos.findMany(),
      prisma.danh_mucs.findMany(),
    ]);

    const normalizeDedupName = (str) =>
      removeDiacritics(String(str || ""))
        .replace(/[-–—_.,/\\()]+/g, " ")
        .replace(/\s+/g, " ")
        .trim();

    const GENERIC_PLACE_STOPWORDS = new Set([
      "khu",
      "du",
      "lich",
      "di",
      "tich",
      "su",
      "thang",
      "canh",
      "bai",
      "bien",
      "vinh",
      "chua",
      "den",
      "bao",
      "tang",
      "pho",
      "co",
      "cau",
      "cho",
      "cong",
      "vien",
      "danh",
      "lam",
      "quan",
      "the",
      "sun",
      "world",
      "vinwonders",
      "lang",
      "nghe",
      "vuon",
      "quoc",
      "gia",
      "dao",
      "nui",
      "deo",
      "thac",
      "ho",
      "suoi",
      "nha",
      "tho",
      "dinh",
      "cung",
      "thanh",
      "tai",
      "mien",
      "nam",
      "bac",
      "trung",
      "da",
      "nang",
      "hoi",
      "an",
      "hai",
      "chau",
      "son",
      "tra",
      "thanh",
      "khe",
      "cam",
      "le",
      "ngu",
      "hanh",
      "lien",
      "chieu",
      "hoa",
      "vang",
      "my",
      "xuan",
      "khanh",
      "phuoc",
      "viet",
      "nha",
      "hang",
      "tiem",
      "vat",
      "cafe",
      "coffee",
      "ca",
      "phe",
      "sua",
      "bun",
      "cha",
      "banh",
      "mi",
      "com",
      "lau",
      "nuong",
      "vui",
      "choi",
      "giai",
      "tri",
      "khach",
      "san",
      "hotel",
      "homestay",
      "resort",
      "villa",
      "tin",
      "lanh",
      "giao",
      "xu",
      "apartment",
      "quang",
      "truong",
      "kem",
      "thuong",
      "nghe",
      "thuat",
    ]);

    const getCoreTokens = (str) => {
      const rawTokens = normalizeDedupName(str).split(" ").filter(Boolean);
      return rawTokens.filter((t) => !GENERIC_PLACE_STOPWORDS.has(t));
    };

    const hasCoreTokenOverlap = (tokensA, tokensB) => {
      if (!tokensA?.length || !tokensB?.length) return false;
      const setB = new Set(tokensB);
      const common = tokensA.filter((t) => setB.has(t));
      if (common.length === 0) return false;
      const minLen = Math.min(tokensA.length, tokensB.length);
      if (minLen === 1) {
        return tokensA.length === 1 && tokensB.length === 1;
      }
      return common.length >= 2 && common.length / minLen >= 0.6;
    };

    const COORD_EPSILON = 0.00027; // ~30m
    const WIDE_COORD_EPSILON = 0.0045; // ~500m (khu du lịch rộng có tên gần giống)
    const isNearCoord = (lat1, lng1, lat2, lng2, epsilon = COORD_EPSILON) =>
      lat1 !== null &&
      lng1 !== null &&
      lat2 !== null &&
      lng2 !== null &&
      Math.abs(Number(lat1) - Number(lat2)) <= epsilon &&
      Math.abs(Number(lng1) - Number(lng2)) <= epsilon;

    const provByNorm = new Map();
    for (const p of provinces) {
      provByNorm.set(removeDiacritics(p.ten_tinh_thanh), p);
    }

    const findProvince = (rawProv) => {
      const s = removeDiacritics(String(rawProv || ""));
      if (!s) return null;
      if (provByNorm.has(s)) return provByNorm.get(s);
      for (const p of provinces) {
        const raw = p.ten_tinh_thanh || "";
        const paren = raw.match(/^(.*?)\((.*?)\)$/);
        const candidates = paren
          ? [
              removeDiacritics(paren[1]),
              removeDiacritics(paren[2]),
              removeDiacritics(raw),
            ]
          : [removeDiacritics(raw)];
        if (candidates.some((c) => c === s)) return p;
      }
      return null;
    };

    const catByNorm = new Map();
    for (const c of categories) {
      catByNorm.set(removeDiacritics(c.ten_danh_muc), c);
    }

    const evaluateImportRows = (existingDests) => {
      const existingMap = new Map();
      const existingByProv = new Map();
      for (const d of existingDests) {
        const provKey = d.tinh_thanh_id.toString();
        const enriched = { ...d, coreTokens: getCoreTokens(d.ten_dia_diem) };
        existingMap.set(
          `${provKey}_${normalizeDedupName(d.ten_dia_diem)}`,
          enriched,
        );
        if (!existingByProv.has(provKey)) existingByProv.set(provKey, []);
        existingByProv.get(provKey).push(enriched);
      }

      const seenInFile = new Set();
      const seenCoordsByProv = new Map();
      return items.map((raw, idx) => {
        const rowNum = raw.rowNumber || idx + 1;
        const ten = String(raw.ten_dia_diem || "").trim();
        const tinhRaw = String(raw.tinh_thanh || "").trim();
        const diaChi = String(raw.dia_chi || "").trim();
        const lat = Number(raw.vi_do);
        const lng = Number(raw.kinh_do);
        const giaVe = parseImportPrice(raw.gia_tham_quan ?? raw.gia_ve);

        if (!ten) {
          return {
            rowNumber: rowNum,
            ten_dia_diem: "(Trống)",
            tinh_thanh: tinhRaw,
            status: "error",
            message: "Thiếu tên địa điểm",
          };
        }
        const matchedProv = findProvince(tinhRaw);
        if (!tinhRaw) {
          return {
            rowNumber: rowNum,
            ten_dia_diem: ten,
            tinh_thanh: "",
            status: "error",
            message: "Thiếu Tỉnh / Thành phố",
          };
        }
        if (!matchedProv) {
          return {
            rowNumber: rowNum,
            ten_dia_diem: ten,
            tinh_thanh: tinhRaw,
            status: "error",
            message: `Tỉnh/thành "${tinhRaw}" không tồn tại hoặc sai chính tả`,
          };
        }
        if (!diaChi) {
          return {
            rowNumber: rowNum,
            ten_dia_diem: ten,
            tinh_thanh: matchedProv.ten_tinh_thanh,
            status: "error",
            message: "Thiếu địa chỉ",
          };
        }
        if (
          !Number.isFinite(lat) ||
          lat < -90 ||
          lat > 90 ||
          !Number.isFinite(lng) ||
          lng < -180 ||
          lng > 180
        ) {
          return {
            rowNumber: rowNum,
            ten_dia_diem: ten,
            tinh_thanh: matchedProv.ten_tinh_thanh,
            status: "error",
            message: "Vĩ độ / Kinh độ không hợp lệ",
          };
        }
        if (Number.isNaN(giaVe)) {
          return {
            rowNumber: rowNum,
            ten_dia_diem: ten,
            tinh_thanh: matchedProv.ten_tinh_thanh,
            status: "error",
            message: 'Giá vé phải là số >= 0 hoặc "Miễn phí"',
          };
        }

        const provKey = matchedProv.id.toString();
        const fileKey = `${provKey}_${normalizeDedupName(ten)}`;
        const coreTokens = getCoreTokens(ten);
        const provCoordsInFile = seenCoordsByProv.get(provKey) || [];
        const dupCoordInFile = provCoordsInFile.find((c) =>
          isNearCoord(c.lat, c.lng, lat, lng, COORD_EPSILON),
        );
        const dupFuzzyInFile = !dupCoordInFile
          ? provCoordsInFile.find(
              (c) =>
                isNearCoord(c.lat, c.lng, lat, lng, WIDE_COORD_EPSILON) &&
                hasCoreTokenOverlap(coreTokens, c.coreTokens),
            )
          : null;
        if (seenInFile.has(fileKey) || dupCoordInFile || dupFuzzyInFile) {
          return {
            rowNumber: rowNum,
            ten_dia_diem: ten,
            tinh_thanh: matchedProv.ten_tinh_thanh,
            status: "skip",
            message: dupCoordInFile
              ? `Trùng tọa độ (~30m) ngay trong file với "${dupCoordInFile.ten}"`
              : dupFuzzyInFile
                ? `Trùng tên gần giống & vùng (~500m) ngay trong file với "${dupFuzzyInFile.ten}"`
                : "Trùng lặp ngay trong file tải lên",
          };
        }
        seenInFile.add(fileKey);
        provCoordsInFile.push({ lat, lng, ten, coreTokens });
        seenCoordsByProv.set(provKey, provCoordsInFile);

        const rawCatChunks = String(raw.danh_mucs || "")
          .split(";")
          .map((s) => s.trim())
          .filter(Boolean);
        const catNames = [];
        for (const chunk of rawCatChunks) {
          if (catByNorm.has(removeDiacritics(chunk))) {
            catNames.push(chunk);
          } else {
            catNames.push(
              ...chunk
                .split(",")
                .map((s) => s.trim())
                .filter(Boolean),
            );
          }
        }
        const catIds = [];
        const unknownCats = [];
        for (const cn of catNames) {
          const foundCat = catByNorm.get(removeDiacritics(cn));
          if (foundCat) {
            if (!catIds.includes(foundCat.id)) catIds.push(foundCat.id);
          } else {
            unknownCats.push(cn);
          }
        }

        // Bỏ qua các danh mục không tồn tại trong DB, vẫn nhập địa điểm với các danh mục hợp lệ còn lại

        const galleryItems = Array.isArray(raw.hinh_anhs)
          ? raw.hinh_anhs
              .map((u) => {
                if (typeof u === "string") {
                  const [urlPart, ...capParts] = u.split("|");
                  return {
                    duong_dan: normalizeImportImageUrl(urlPart),
                    mo_ta: capParts.join("|").trim() || null,
                  };
                }
                return {
                  duong_dan: normalizeImportImageUrl(u?.duong_dan),
                  mo_ta: String(u?.mo_ta || "").trim() || null,
                };
              })
              .filter((g) => g.duong_dan)
          : String(raw.hinh_anhs || "")
              .split(/[;\n]/)
              .map((entry) => {
                const [urlPart, ...capParts] = entry.split("|");
                return {
                  duong_dan: normalizeImportImageUrl(urlPart),
                  mo_ta: capParts.join("|").trim() || null,
                };
              })
              .filter((g) => g.duong_dan);

        const experiences = Array.isArray(raw.trai_nghiem_noi_bat)
          ? raw.trai_nghiem_noi_bat
              .map((s) => String(s).trim())
              .filter(Boolean)
              .slice(0, 4)
          : String(raw.trai_nghiem_noi_bat || "")
              .split(/[;\n|]/)
              .map((s) => s.trim())
              .filter(Boolean)
              .slice(0, 4);

        const payload = {
          tinh_thanh_id: matchedProv.id,
          ten_dia_diem: ten,
          mo_ta_ngan:
            String(raw.mo_ta_ngan || "").trim() ||
            `Khám phá ${ten} tại ${matchedProv.ten_tinh_thanh}`,
          mo_ta_chi_tiet: String(raw.mo_ta_chi_tiet || "").trim() || null,
          dia_chi: diaChi,
          vi_do: lat,
          kinh_do: lng,
          gia_tham_quan: giaVe,
          thoi_diem_ly_tuong: String(raw.thoi_diem_ly_tuong || "").trim() || null,
          gio_mo_cua: String(raw.gio_mo_cua || "").trim().slice(0, 20) || null,
          gio_dong_cua: String(raw.gio_dong_cua || "").trim().slice(0, 20) || null,
          trai_nghiem_noi_bat: experiences.length > 0 ? experiences : null,
          anh_dai_dien:
            normalizeImportImageUrl(raw.anh_dai_dien) ||
            galleryItems[0]?.duong_dan ||
            "/stitch-assets/25470.png",
          noi_bat: false,
          catIds,
          galleryItems,
        };

        const provExisting = existingByProv.get(provKey) || [];
        const existingByName = existingMap.get(fileKey);
        const existingByCoord = !existingByName
          ? provExisting.find((d) =>
              isNearCoord(d.vi_do, d.kinh_do, lat, lng, COORD_EPSILON),
            )
          : null;
        const existingByFuzzy =
          !existingByName && !existingByCoord
            ? provExisting.find(
                (d) =>
                  isNearCoord(
                    d.vi_do,
                    d.kinh_do,
                    lat,
                    lng,
                    WIDE_COORD_EPSILON,
                  ) && hasCoreTokenOverlap(coreTokens, d.coreTokens),
              )
            : null;
        const existing = existingByName || existingByCoord || existingByFuzzy;
        if (existing) {
          if (mode === "update") {
            return {
              rowNumber: rowNum,
              ten_dia_diem: ten,
              tinh_thanh: matchedProv.ten_tinh_thanh,
              status: "update",
              message: existingByCoord
                ? `Cập nhật đè bản ghi trùng tọa độ "${existing.ten_dia_diem}"`
                : existingByFuzzy
                  ? `Cập nhật đè bản ghi gần giống "${existing.ten_dia_diem}"`
                  : "Sẽ cập nhật đè bản ghi hiện có",
              existingId: existing.id,
              existingVersion: existing.phien_ban,
              payload,
            };
          }
          return {
            rowNumber: rowNum,
            ten_dia_diem: ten,
            tinh_thanh: matchedProv.ten_tinh_thanh,
            status: "skip",
            message: existingByCoord
              ? `Trùng tọa độ (~30m) với "${existing.ten_dia_diem}" (bỏ qua)`
              : existingByFuzzy
                ? `Trùng tên gần giống & vùng (~500m) với "${existing.ten_dia_diem}" (bỏ qua)`
                : "Đã tồn tại trong hệ thống (bỏ qua)",
          };
        }

        return {
          rowNumber: rowNum,
          ten_dia_diem: ten,
          tinh_thanh: matchedProv.ten_tinh_thanh,
          status: "create",
          message: "Hợp lệ — thêm mới",
          payload,
        };
      });
    };

    const existingSelect = {
      id: true,
      tinh_thanh_id: true,
      ten_dia_diem: true,
      vi_do: true,
      kinh_do: true,
      phien_ban: true,
    };

    if (dryRun) {
      const existingDests = await prisma.dia_diems.findMany({
        where: { trang_thai: "hien_thi" },
        select: existingSelect,
      });
      const evaluatedRows = evaluateImportRows(existingDests);
      const summary = {
        total: evaluatedRows.length,
        create: evaluatedRows.filter((r) => r.status === "create").length,
        update: evaluatedRows.filter((r) => r.status === "update").length,
        skip: evaluatedRows.filter((r) => r.status === "skip").length,
        error: evaluatedRows.filter((r) => r.status === "error").length,
      };
      return res.json({
        success: true,
        message: `Đã kiểm tra ${summary.total} dòng dữ liệu`,
        data: {
          summary,
          rows: evaluatedRows.map(
            ({ payload, existingId, existingVersion, ...rest }) => rest,
          ),
        },
      });
    }

    const { evaluatedRows, summary, toCreate, toUpdate } =
      await prisma.$transaction(
        async (tx) => {
          // Khóa tuần tự theo transaction để chống 2 Admin nhập song song tạo trùng
          await tx.$executeRawUnsafe("SELECT pg_advisory_xact_lock(982451)");

          const existingDests = await tx.dia_diems.findMany({
            where: { trang_thai: "hien_thi" },
            select: existingSelect,
          });
          const evaluated = evaluateImportRows(existingDests);
          const sum = {
            total: evaluated.length,
            create: evaluated.filter((r) => r.status === "create").length,
            update: evaluated.filter((r) => r.status === "update").length,
            skip: evaluated.filter((r) => r.status === "skip").length,
            error: evaluated.filter((r) => r.status === "error").length,
          };

          const createList = evaluated.filter((r) => r.status === "create");
          const updateList = evaluated.filter((r) => r.status === "update");

          const CREATE_BATCH_SIZE = 100;
          const UPDATE_BATCH_SIZE = 20;

          for (let i = 0; i < createList.length; i += CREATE_BATCH_SIZE) {
            const chunk = createList.slice(i, i + CREATE_BATCH_SIZE);
            const createdDests = await tx.dia_diems.createManyAndReturn({
              data: chunk.map((row) => ({
                tinh_thanh_id: row.payload.tinh_thanh_id,
                ten_dia_diem: row.payload.ten_dia_diem,
                mo_ta_ngan: row.payload.mo_ta_ngan,
                mo_ta_chi_tiet: row.payload.mo_ta_chi_tiet,
                dia_chi: row.payload.dia_chi,
                vi_do: row.payload.vi_do,
                kinh_do: row.payload.kinh_do,
                gia_tham_quan: row.payload.gia_tham_quan,
                thoi_diem_ly_tuong: row.payload.thoi_diem_ly_tuong,
                gio_mo_cua: row.payload.gio_mo_cua,
                gio_dong_cua: row.payload.gio_dong_cua,
                trai_nghiem_noi_bat: row.payload.trai_nghiem_noi_bat,
                anh_dai_dien: row.payload.anh_dai_dien,
                noi_bat: false,
                trang_thai: "hien_thi",
                phien_ban: 1,
              })),
            });

            const catRelations = [];
            const imageRecords = [];
            createdDests.forEach((created, idx) => {
              const payload = chunk[idx]?.payload;
              if (!payload) return;
              for (const cid of payload.catIds) {
                catRelations.push({ dia_diem_id: created.id, danh_muc_id: cid });
              }
              payload.galleryItems.forEach((img, imgIdx) => {
                imageRecords.push({
                  dia_diem_id: created.id,
                  duong_dan: img.duong_dan,
                  mo_ta: img.mo_ta,
                  thu_tu: imgIdx + 1,
                });
              });
            });

            if (catRelations.length > 0) {
              await tx.dia_diem_danh_mucs.createMany({
                data: catRelations,
                skipDuplicates: true,
              });
            }
            if (imageRecords.length > 0) {
              await tx.dia_diem_hinh_anhs.createMany({
                data: imageRecords,
              });
            }
          }

          for (let i = 0; i < updateList.length; i += UPDATE_BATCH_SIZE) {
            const chunk = updateList.slice(i, i + UPDATE_BATCH_SIZE);
            await Promise.all(
              chunk.map((row) =>
                tx.dia_diems.update({
                  where: { id: row.existingId },
                  data: {
                    mo_ta_ngan: row.payload.mo_ta_ngan,
                    mo_ta_chi_tiet: row.payload.mo_ta_chi_tiet,
                    dia_chi: row.payload.dia_chi,
                    vi_do: row.payload.vi_do,
                    kinh_do: row.payload.kinh_do,
                    gia_tham_quan: row.payload.gia_tham_quan,
                    thoi_diem_ly_tuong: row.payload.thoi_diem_ly_tuong,
                    gio_mo_cua: row.payload.gio_mo_cua,
                    gio_dong_cua: row.payload.gio_dong_cua,
                    trai_nghiem_noi_bat: row.payload.trai_nghiem_noi_bat,
                    anh_dai_dien: row.payload.anh_dai_dien,
                    trang_thai: "hien_thi",
                    phien_ban: row.existingVersion + 1,
                    ...(row.payload.catIds.length > 0
                      ? {
                          dia_diem_danh_mucs: {
                            deleteMany: {},
                            create: row.payload.catIds.map((cid) => ({
                              danh_muc_id: cid,
                            })),
                          },
                        }
                      : {}),
                    ...(row.payload.galleryItems.length > 0
                      ? {
                          dia_diem_hinh_anhs: {
                            deleteMany: {},
                            create: row.payload.galleryItems.map((img, idx) => ({
                              duong_dan: img.duong_dan,
                              mo_ta: img.mo_ta,
                              thu_tu: idx + 1,
                            })),
                          },
                        }
                      : {}),
                  },
                }),
              ),
            );
          }

          return {
            evaluatedRows: evaluated,
            summary: sum,
            toCreate: createList,
            toUpdate: updateList,
          };
        },
        { maxWait: 20000, timeout: 180000 },
      );

    invalidateReferenceCaches();
    invalidateCache("destinations:");

    res.status(201).json({
      success: true,
      message: `Nhập hoàn tất: thêm mới ${toCreate.length}, cập nhật ${toUpdate.length}, bỏ qua ${summary.skip}, lỗi ${summary.error}.`,
      data: {
        summary,
        rows: evaluatedRows.map(
          ({ payload, existingId, existingVersion, ...rest }) => rest,
        ),
      },
    });
  } catch (error) {
    if (error.code === "P2002") {
      return res.status(409).json({
        success: false,
        conflict: true,
        message: "Phát hiện địa điểm trùng lặp trong cơ sở dữ liệu, vui lòng kiểm tra lại.",
      });
    }
    if (error.statusCode === 409) {
      return res.status(409).json({
        success: false,
        conflict: true,
        message: error.message,
      });
    }
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc  Admin tải file Excel mẫu (.xlsx) có sẵn Dropdown khóa dữ liệu Tỉnh/Nổi bật & Sheet Tham khảo
// @route GET /api/destinations/import-template
export const downloadImportTemplateXlsx = async (req, res) => {
  try {
    const [provinces, categories] = await Promise.all([
      prisma.tinh_thanh_phos.findMany({ orderBy: { ten_tinh_thanh: "asc" } }),
      prisma.danh_mucs.findMany({
        include: { nhom_danh_muc: true },
        orderBy: [{ nhom_danh_muc_id: "asc" }, { id: "asc" }],
      }),
    ]);

    const workbook = new ExcelJS.Workbook();
    workbook.creator = "TripMate";
    workbook.created = new Date();

    const sheet = workbook.addWorksheet("Nhap_Dia_Diem", {
      views: [{ state: "frozen", ySplit: 1 }],
    });
    const refSheet = workbook.addWorksheet("Tham_Khao");

    // Sheet 2: Danh sách Tỉnh & Danh mục chuẩn từ DB
    refSheet.columns = [
      { header: "Tỉnh / Thành phố hợp lệ", key: "tinh", width: 30 },
      { header: "", key: "gap", width: 4 },
      {
        header: "Danh mục hợp lệ (cách nhau dấu ;)",
        key: "danh_muc",
        width: 36,
      },
      { header: "Nhóm danh mục", key: "nhom", width: 28 },
    ];
    refSheet.getRow(1).font = { bold: true, color: { argb: "FFFFFFFF" } };
    refSheet.getRow(1).fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FF0F766E" },
    };

    const maxRefRows = Math.max(provinces.length, categories.length);
    for (let i = 0; i < maxRefRows; i += 1) {
      refSheet.addRow({
        tinh: provinces[i]?.ten_tinh_thanh || "",
        gap: "",
        danh_muc: categories[i]?.ten_danh_muc || "",
        nhom: categories[i]?.nhom_danh_muc?.ten_nhom || "",
      });
    }

    // Sheet 1: Bảng nhập liệu 15 cột (mặc định noi_bat = false khi nhập, Admin bật sau)
    sheet.columns = [
      { header: "Tên địa điểm *", key: "ten_dia_diem", width: 32 },
      { header: "Tỉnh / Thành phố *", key: "tinh_thanh", width: 26 },
      { header: "Danh mục", key: "danh_mucs", width: 34 },
      { header: "Mô tả ngắn", key: "mo_ta_ngan", width: 36 },
      { header: "Mô tả chi tiết", key: "mo_ta_chi_tiet", width: 42 },
      { header: "Địa chỉ *", key: "dia_chi", width: 36 },
      { header: "Vĩ độ *", key: "vi_do", width: 14 },
      { header: "Kinh độ *", key: "kinh_do", width: 14 },
      { header: "Giá vé (VNĐ)", key: "gia_tham_quan", width: 16 },
      { header: "Thời điểm lý tưởng", key: "thoi_diem_ly_tuong", width: 28 },
      { header: "Giờ mở cửa", key: "gio_mo_cua", width: 14 },
      { header: "Giờ đóng cửa", key: "gio_dong_cua", width: 14 },
      { header: "Trải nghiệm nổi bật", key: "trai_nghiem_noi_bat", width: 42 },
      { header: "Ảnh đại diện", key: "anh_dai_dien", width: 36 },
      { header: "Hình ảnh phụ & Chú thích", key: "hinh_anhs", width: 44 },
    ];

    const headerRow = sheet.getRow(1);
    headerRow.height = 28;
    headerRow.font = { bold: true, color: { argb: "FFFFFFFF" }, size: 11 };
    headerRow.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FF0F766E" },
    };
    headerRow.alignment = {
      vertical: "middle",
      horizontal: "center",
      wrapText: true,
    };

    const sampleProv =
      provinces.find((p) => p.ten_tinh_thanh.includes("Hà Nội"))
        ?.ten_tinh_thanh ||
      provinces[0]?.ten_tinh_thanh ||
      "Hà Nội";
    const sampleCat1 = categories[0]?.ten_danh_muc || "Di tích lịch sử";
    const sampleCat2 = categories[1]?.ten_danh_muc || sampleCat1;

    sheet.addRow({
      ten_dia_diem: "Hồ Hoàn Kiếm & Đền Ngọc Sơn",
      tinh_thanh: sampleProv,
      danh_mucs: `${sampleCat1}; ${sampleCat2}`,
      mo_ta_ngan: "Trái tim văn hóa lịch sử giữa lòng Thủ đô.",
      mo_ta_chi_tiet:
        "Khu di tích lịch sử nổi tiếng với cầu Thê Húc đỏ rực và Tháp Rùa.",
      dia_chi: "Phố Đinh Tiên Hoàng, Quận Hoàn Kiếm, Hà Nội",
      vi_do: 21.0288,
      kinh_do: 105.8525,
      gia_tham_quan: 30000,
      thoi_diem_ly_tuong: "Tháng 9 - Tháng 11 (06:00 - 09:00)",
      gio_mo_cua: "06:00",
      gio_dong_cua: "22:00",
      trai_nghiem_noi_bat:
        "Đi bộ quanh hồ; Check-in cầu Thê Húc; Thưởng thức kem Tràng Tiền",
      anh_dai_dien:
        "https://images.unsplash.com/photo-1555921015-5532091f6026?w=800",
      hinh_anhs:
        "https://images.unsplash.com/photo-1509030450996-dd1a26dda07a?w=800 | Toàn cảnh buổi sáng",
    });

    // Khóa sheet Tham_Khao để tránh sửa nhầm danh sách chuẩn
    await refSheet.protect("tripmate-lock", {
      selectLockedCells: true,
      selectUnlockedCells: true,
    });

    // Data Validation khóa chặt mọi trường có thể kiểm soát cho 300 dòng nhập liệu
    const provRange = `'Tham_Khao'!$A$2:$A$${Math.max(2, provinces.length + 1)}`;
    const catRange = `'Tham_Khao'!$C$2:$C$${Math.max(2, categories.length + 1)}`;

    for (let r = 2; r <= 300; r += 1) {
      sheet.getCell(`A${r}`).dataValidation = {
        type: "textLength",
        operator: "between",
        allowBlank: false,
        formulae: [2, 100],
        showErrorMessage: true,
        errorStyle: "stop",
        errorTitle: "Tên địa điểm không hợp lệ",
        error: "Tên địa điểm phải dài từ 2 đến 100 ký tự.",
      };
      sheet.getCell(`B${r}`).dataValidation = {
        type: "list",
        allowBlank: false,
        formulae: [provRange],
        showErrorMessage: true,
        errorStyle: "stop",
        errorTitle: "Tỉnh / Thành phố không hợp lệ",
        error: "Vui lòng chọn đúng Tỉnh / Thành phố từ danh sách thả xuống.",
      };
      sheet.getCell(`C${r}`).dataValidation = {
        type: "list",
        allowBlank: true,
        formulae: [catRange],
        showErrorMessage: true,
        errorStyle: "warning",
        errorTitle: "Lưu ý Danh mục",
        error:
          "Nên chọn đúng tên Danh mục từ danh sách (hoặc nhập nhiều danh mục cách nhau dấu ; đúng tên ở sheet Tham_Khao).",
      };
      sheet.getCell(`D${r}`).dataValidation = {
        type: "textLength",
        operator: "lessThanOrEqual",
        allowBlank: true,
        formulae: [300],
        showErrorMessage: true,
        errorStyle: "stop",
        errorTitle: "Mô tả ngắn quá dài",
        error: "Mô tả ngắn tối đa 300 ký tự.",
      };
      sheet.getCell(`F${r}`).dataValidation = {
        type: "textLength",
        operator: "between",
        allowBlank: false,
        formulae: [3, 255],
        showErrorMessage: true,
        errorStyle: "stop",
        errorTitle: "Địa chỉ không hợp lệ",
        error: "Địa chỉ phải từ 3 đến 255 ký tự.",
      };
      sheet.getCell(`G${r}`).dataValidation = {
        type: "decimal",
        operator: "between",
        allowBlank: false,
        formulae: [-90, 90],
        showErrorMessage: true,
        errorStyle: "stop",
        errorTitle: "Vĩ độ không hợp lệ",
        error: "Vĩ độ phải là số nằm trong khoảng -90 đến 90.",
      };
      sheet.getCell(`H${r}`).dataValidation = {
        type: "decimal",
        operator: "between",
        allowBlank: false,
        formulae: [-180, 180],
        showErrorMessage: true,
        errorStyle: "stop",
        errorTitle: "Kinh độ không hợp lệ",
        error: "Kinh độ phải là số nằm trong khoảng -180 đến 180.",
      };
      sheet.getCell(`I${r}`).dataValidation = {
        type: "whole",
        operator: "greaterThanOrEqual",
        allowBlank: true,
        formulae: [0],
        showErrorMessage: true,
        errorStyle: "stop",
        errorTitle: "Giá vé không hợp lệ",
        error: "Giá vé phải là số nguyên >= 0 (nhập 0 nếu miễn phí).",
      };
      sheet.getCell(`J${r}`).dataValidation = {
        type: "textLength",
        operator: "lessThanOrEqual",
        allowBlank: true,
        formulae: [150],
        showErrorMessage: true,
        errorStyle: "stop",
        errorTitle: "Thời điểm lý tưởng quá dài",
        error: "Thời điểm lý tưởng tối đa 150 ký tự.",
      };
      sheet.getCell(`N${r}`).dataValidation = {
        type: "custom",
        allowBlank: true,
        formulae: [
          `OR(LEFT(N${r},7)="http://",LEFT(N${r},8)="https://",LEFT(N${r},1)="/")`,
        ],
        showErrorMessage: true,
        errorStyle: "stop",
        errorTitle: "Đường dẫn ảnh không hợp lệ",
        error: "Ảnh đại diện phải bắt đầu bằng https://, http:// hoặc /.",
      };
    }

    res.setHeader(
      "Content-Type",
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    );
    res.setHeader(
      "Content-Disposition",
      'attachment; filename="tripmate-mau-nhap-dia-diem.xlsx"',
    );
    await workbook.xlsx.write(res);
    res.end();
  } catch (error) {
    if (error.statusCode === 409) {
      return res.status(409).json({
        success: false,
        conflict: true,
        message: error.message,
      });
    }
    res.status(500).json({ success: false, message: error.message });
  }
};

const EXCEL_HEADER_MAP = {
  "ten dia diem": "ten_dia_diem",
  "ten dia diem *": "ten_dia_diem",
  ten_dia_diem: "ten_dia_diem",
  "tinh / thanh pho": "tinh_thanh",
  "tinh / thanh pho *": "tinh_thanh",
  tinh_thanh: "tinh_thanh",
  "danh muc": "danh_mucs",
  danh_mucs: "danh_mucs",
  "mo ta ngan": "mo_ta_ngan",
  mo_ta_ngan: "mo_ta_ngan",
  "mo ta chi tiet": "mo_ta_chi_tiet",
  mo_ta_chi_tiet: "mo_ta_chi_tiet",
  "dia chi": "dia_chi",
  "dia chi *": "dia_chi",
  dia_chi: "dia_chi",
  "vi do": "vi_do",
  "vi do *": "vi_do",
  vi_do: "vi_do",
  "kinh do": "kinh_do",
  "kinh do *": "kinh_do",
  kinh_do: "kinh_do",
  "gia ve (vnd)": "gia_tham_quan",
  "gia ve": "gia_tham_quan",
  gia_tham_quan: "gia_tham_quan",
  "thoi diem ly tuong": "thoi_diem_ly_tuong",
  thoi_diem_ly_tuong: "thoi_diem_ly_tuong",
  "gio mo cua": "gio_mo_cua",
  gio_mo_cua: "gio_mo_cua",
  "gio dong cua": "gio_dong_cua",
  gio_dong_cua: "gio_dong_cua",
  "trai nghiem noi bat": "trai_nghiem_noi_bat",
  trai_nghiem_noi_bat: "trai_nghiem_noi_bat",
  "noi bat": "noi_bat",
  noi_bat: "noi_bat",
  "anh dai dien": "anh_dai_dien",
  anh_dai_dien: "anh_dai_dien",
  "hinh anh phu & chu thich": "hinh_anhs",
  "hinh anh phu": "hinh_anhs",
  hinh_anhs: "hinh_anhs",
};

const cellToText = (val) => {
  if (val === null || val === undefined) return "";
  if (typeof val === "object") {
    if (val.text) return String(val.text).trim();
    if (Array.isArray(val.richText))
      return val.richText
        .map((t) => t.text)
        .join("")
        .trim();
    if (val.result !== undefined) return String(val.result).trim();
  }
  return String(val).trim();
};

// @desc  Admin parse file Excel (.xlsx) tải lên thành danh sách item chuẩn
// @route POST /api/destinations/import-parse
export const parseImportExcelFile = async (req, res) => {
  try {
    if (!req.file?.buffer) {
      return res.status(400).json({
        success: false,
        message: "Vui lòng chọn file Excel (.xlsx) để tải lên",
      });
    }

    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(req.file.buffer);
    const worksheet =
      workbook.getWorksheet("Nhap_Dia_Diem") || workbook.worksheets[0];
    if (!worksheet) {
      return res.status(400).json({
        success: false,
        message: "File Excel không có trang tính hợp lệ",
      });
    }

    const headerRow = worksheet.getRow(1);
    const colFieldMap = {};
    headerRow.eachCell((cell, colNumber) => {
      const mapped = EXCEL_HEADER_MAP[removeDiacritics(cellToText(cell.value))];
      if (mapped) colFieldMap[colNumber] = mapped;
    });

    if (!Object.values(colFieldMap).includes("ten_dia_diem")) {
      return res.status(400).json({
        success: false,
        message:
          'Không tìm thấy cột "Tên địa điểm". Vui lòng dùng đúng file mẫu .xlsx của hệ thống.',
      });
    }

    const items = [];
    worksheet.eachRow((row, rowNumber) => {
      if (rowNumber === 1) return;
      const obj = { rowNumber };
      let hasData = false;
      Object.entries(colFieldMap).forEach(([colIdx, field]) => {
        const textVal = cellToText(row.getCell(Number(colIdx)).value);
        if (textVal !== "") hasData = true;
        obj[field] = textVal;
      });
      if (hasData) items.push(obj);
    });

    res.json({
      success: true,
      message: `Đã đọc ${items.length} dòng từ file Excel`,
      data: { items },
    });
  } catch (error) {
    res.status(400).json({
      success: false,
      message:
        "Không thể đọc file Excel. Vui lòng kiểm tra định dạng .xlsx hợp lệ.",
    });
  }
};
