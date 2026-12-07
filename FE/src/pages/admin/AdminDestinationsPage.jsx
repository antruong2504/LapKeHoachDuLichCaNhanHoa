import React, { useState, useEffect } from "react";
import { MapContainer, TileLayer, Marker, useMapEvents } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import {
  MapPin,
  Search,
  Plus,
  Edit,
  Trash2,
  RotateCcw,
  Star,
  Eye,
  Filter,
  CheckCircle2,
  AlertCircle,
  X,
  Upload,
  RefreshCw,
  ExternalLink,
  Navigation,
  Image as ImageIcon,
  ShieldCheck,
  Download,
} from "lucide-react";
import { destinationService } from "../../services/destinationService";
import { categoryService } from "../../services/categoryService";
import { toast } from "../../utils/toast";
import {
  downloadDestinationImportTemplate,
  parseDestinationImportFile,
  validateDestinationImportRows,
} from "../../utils/destinationCsv";

const mapPinIcon = L.divIcon({
  className: "",
  html: '<div style="width:26px;height:26px;border-radius:9999px;background:#006b5f;border:3px solid #fff;box-shadow:0 2px 8px rgba(0,0,0,0.3);"></div>',
  iconSize: [26, 26],
  iconAnchor: [13, 13],
});

function LocationPickerEvents({ onPick }) {
  useMapEvents({
    click(e) {
      onPick(e.latlng.lat, e.latlng.lng);
    },
  });
  return null;
}

export default function AdminDestinationsPage() {
  const [destinations, setDestinations] = useState([]);
  const [provinces, setProvinces] = useState([]);
  const [categoryTree, setCategoryTree] = useState([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [showMapPicker, setShowMapPicker] = useState(false);
  const [isDraggingImg, setIsDraggingImg] = useState(false);

  // Filters & Pagination
  const [search, setSearch] = useState("");
  const [selectedProvince, setSelectedProvince] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("");
  const [selectedStatus, setSelectedStatus] = useState("all");
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 10,
    total: 0,
    totalPages: 1,
  });
  const [globalStats, setGlobalStats] = useState({
    total_featured: 0,
    avg_rating: 0,
  });

  // Modal State (UI_28)
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [categorySearch, setCategorySearch] = useState("");
  const [formData, setFormData] = useState({
    id: null,
    ten_dia_diem: "",
    tinh_thanh_id: "",
    mo_ta_ngan: "",
    mo_ta_chi_tiet: "",
    dia_chi: "",
    vi_do: "",
    kinh_do: "",
    gia_tham_quan: 0,
    anh_dai_dien: "",
    thoi_diem_ly_tuong: "",
    gio_mo_cua: "",
    gio_dong_cua: "",
    trai_nghiem_noi_bat: "",
    hinh_anh_phu: [],
    noi_bat: false,
    danh_muc_ids: [],
    phien_ban: 1,
  });

  // Delete & Conflict Modals
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [conflictError, setConflictError] = useState(null);

  // Bulk Import State
  const [isImportOpen, setIsImportOpen] = useState(false);
  const [importFileName, setImportFileName] = useState("");
  const [importItems, setImportItems] = useState([]);
  const [importMode, setImportMode] = useState("skip");
  const [importPreview, setImportPreview] = useState(null);
  const [importLoading, setImportLoading] = useState(false);

  const runImportPreview = async (itemsToCheck, modeToUse) => {
    if (!itemsToCheck || itemsToCheck.length === 0) return;
    const localChecks = validateDestinationImportRows(
      itemsToCheck,
      provinces,
      categoryTree,
    );
    const localErrors = localChecks.filter(Boolean);
    const validItems = itemsToCheck.filter((_, idx) => !localChecks[idx]);

    if (validItems.length === 0) {
      setImportPreview({
        summary: {
          total: itemsToCheck.length,
          create: 0,
          update: 0,
          skip: 0,
          error: localErrors.length,
        },
        rows: localErrors,
      });
      return;
    }

    try {
      setImportLoading(true);
      const res = await destinationService.bulkImport({
        items: validItems,
        mode: modeToUse,
        dryRun: true,
      });
      if (res?.success && res.data) {
        const mergedRows = [...(res.data.rows || []), ...localErrors].sort(
          (a, b) => a.rowNumber - b.rowNumber,
        );
        setImportPreview({
          summary: {
            total: itemsToCheck.length,
            create: res.data.summary?.create || 0,
            update: res.data.summary?.update || 0,
            skip: res.data.summary?.skip || 0,
            error: (res.data.summary?.error || 0) + localErrors.length,
          },
          rows: mergedRows,
        });
      }
    } catch (err) {
      toast.error(err?.message || "Không thể kiểm tra dữ liệu file tải lên");
    } finally {
      setImportLoading(false);
    }
  };

  const handleDownloadExcelTemplate = async () => {
    try {
      const blob = await destinationService.downloadImportTemplateXlsx();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "tripmate-mau-nhap-dia-diem.xlsx";
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      toast.success("Đã tải file Excel mẫu (.XLSX) kèm Dropdown khóa dữ liệu");
    } catch {
      downloadDestinationImportTemplate();
      toast.info("Đã tải file mẫu (.CSV) dự phòng");
    }
  };

  const handleImportFileChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      setImportFileName(file.name);
      let parsed = [];
      if (/\.xlsx?$/i.test(file.name)) {
        setImportLoading(true);
        const fd = new FormData();
        fd.append("file", file);
        const res = await destinationService.parseExcelImport(fd);
        parsed = res?.data?.items || [];
      } else {
        parsed = await parseDestinationImportFile(file);
      }
      setImportItems(parsed);
      await runImportPreview(parsed, importMode);
    } catch (err) {
      setImportItems([]);
      setImportPreview(null);
      toast.error(
        err?.message ||
          "Không thể đọc file. Vui lòng dùng đúng file mẫu .XLSX, .CSV hoặc .JSON.",
      );
    } finally {
      setImportLoading(false);
      e.target.value = "";
    }
  };

  const handleImportModeChange = async (newMode) => {
    setImportMode(newMode);
    if (importItems.length > 0) {
      await runImportPreview(importItems, newMode);
    }
  };

  const handleConfirmImport = async () => {
    if (importItems.length === 0 || !importPreview) return;
    const actionable =
      (importPreview.summary?.create || 0) +
      (importPreview.summary?.update || 0);
    if (actionable === 0) {
      toast.info("Không có dòng hợp lệ nào để nhập vào hệ thống.");
      return;
    }
    try {
      setImportLoading(true);
      const res = await destinationService.bulkImport({
        items: importItems,
        mode: importMode,
        dryRun: false,
      });
      if (res?.success) {
        toast.success(res.message || "Nhập hàng loạt địa điểm thành công!");
        try {
          localStorage.removeItem("tripmate_home_snapshot_v1");
        } catch {
          // ignore
        }
        setIsImportOpen(false);
        setImportFileName("");
        setImportItems([]);
        setImportPreview(null);
        setPage(1);
        fetchDestinations();
      }
    } catch (err) {
      toast.error(err?.message || "Lỗi khi nhập hàng loạt địa điểm");
    } finally {
      setImportLoading(false);
    }
  };

  // Load Initial Metadata
  useEffect(() => {
    fetchMetadata();
  }, []);

  // Fetch destinations when filter or page changes
  useEffect(() => {
    fetchDestinations();
  }, [page, selectedProvince, selectedCategory, selectedStatus]);

  const fetchMetadata = async () => {
    try {
      const [provRes, treeRes] = await Promise.all([
        destinationService.getProvinces(),
        categoryService.getTree(),
      ]);
      if (provRes?.data) setProvinces(provRes.data);
      if (treeRes?.data) setCategoryTree(treeRes.data);
    } catch (err) {
      console.error("Lỗi tải dữ liệu danh mục & tỉnh thành:", err);
    }
  };

  const fetchDestinations = async () => {
    try {
      setLoading(true);
      setError("");
      const params = {
        page,
        limit: 10,
        trang_thai: selectedStatus,
      };
      if (search.trim()) params.search = search.trim();
      if (selectedProvince) params.tinh_thanh_id = selectedProvince;
      if (selectedCategory) params.danh_muc_id = selectedCategory;

      const res = await destinationService.getDestinations(params);
      if (res?.success) {
        setDestinations(res.data || []);
        if (res.pagination) setPagination(res.pagination);
        if (res.stats) setGlobalStats(res.stats);
      }
    } catch (err) {
      setError("Không thể tải danh sách địa điểm. Vui lòng thử lại sau.");
    } finally {
      setLoading(false);
    }
  };

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    setPage(1);
    fetchDestinations();
  };

  // Open Form for Create
  const handleOpenCreate = () => {
    setFormData({
      id: null,
      ten_dia_diem: "",
      tinh_thanh_id: provinces[0]?.id || "",
      mo_ta_ngan: "",
      mo_ta_chi_tiet: "",
      dia_chi: "",
      vi_do: "",
      kinh_do: "",
      gia_tham_quan: 0,
      anh_dai_dien: "",
      thoi_diem_ly_tuong: "",
      gio_mo_cua: "",
      gio_dong_cua: "",
      trai_nghiem_noi_bat: "",
      hinh_anh_phu: [],
      noi_bat: false,
      danh_muc_ids: [],
      phien_ban: 1,
    });
    setIsEditing(false);
    setCategorySearch("");
    setConflictError(null);
    setIsFormOpen(true);
  };

  // Open Form for Edit (UI_28)
  const handleOpenEdit = (dest) => {
    setFormData({
      id: dest.id,
      ten_dia_diem: dest.ten_dia_diem || "",
      tinh_thanh_id: dest.tinh_thanh_id || "",
      mo_ta_ngan: dest.mo_ta_ngan || "",
      mo_ta_chi_tiet: dest.mo_ta_chi_tiet || "",
      dia_chi: dest.dia_chi || "",
      vi_do: dest.vi_do !== null ? dest.vi_do : "",
      kinh_do: dest.kinh_do !== null ? dest.kinh_do : "",
      gia_tham_quan: dest.gia_tham_quan || 0,
      anh_dai_dien: dest.anh_dai_dien || "",
      thoi_diem_ly_tuong: dest.thoi_diem_ly_tuong || "",
      gio_mo_cua: dest.gio_mo_cua || "",
      gio_dong_cua: dest.gio_dong_cua || "",
      trai_nghiem_noi_bat: Array.isArray(dest.trai_nghiem_noi_bat)
        ? dest.trai_nghiem_noi_bat.join("\n")
        : "",
      hinh_anh_phu: Array.isArray(dest.hinh_anhs)
        ? dest.hinh_anhs.map((img) => ({
            duong_dan: img.duong_dan || "",
            mo_ta: img.mo_ta || "",
          }))
        : [],
      noi_bat: Boolean(dest.noi_bat),
      danh_muc_ids: dest.danh_mucs ? dest.danh_mucs.map((dm) => dm.id) : [],
      phien_ban: dest.phien_ban || 1,
    });
    setIsEditing(true);
    setCategorySearch("");
    setConflictError(null);
    setIsFormOpen(true);
  };

  // Save (Create or Update with Optimistic Locking)
  const handleSaveDestination = async (e) => {
    e.preventDefault();
    if (!formData.ten_dia_diem.trim()) {
      toast.error("Vui lòng nhập tên địa điểm");
      return;
    }
    if (!formData.tinh_thanh_id) {
      toast.error("Vui lòng chọn Tỉnh / Thành phố");
      return;
    }

    try {
      setActionLoading(true);
      if (isEditing) {
        await destinationService.updateDestination(formData.id, formData);
        setSuccess(`Cập nhật địa điểm "${formData.ten_dia_diem}" thành công!`);
        toast.success(`Đã lưu thay đổi cho "${formData.ten_dia_diem}"`);
      } else {
        await destinationService.createDestination(formData);
        setSuccess(`Tạo mới địa điểm "${formData.ten_dia_diem}" thành công!`);
        toast.success(`Đã tạo địa điểm "${formData.ten_dia_diem}"`);
      }
      setIsFormOpen(false);
      fetchDestinations();
      setTimeout(() => setSuccess(""), 4000);
    } catch (err) {
      if (err.response?.status === 409) {
        // Xung đột Optimistic Locking
        setConflictError(
          err.response.data.message || "Xung đột phiên bản dữ liệu!",
        );
      } else {
        toast.error(
          err.response?.data?.message || "Có lỗi xảy ra khi lưu địa điểm",
        );
      }
    } finally {
      setActionLoading(false);
    }
  };

  // Toggle Featured (Optimistic UI: chuyển trạng thái ngay 0ms, hoàn tác nếu API lỗi)
  const [togglingIds, setTogglingIds] = useState({});

  const handleToggleFeatured = async (dest) => {
    if (togglingIds[dest.id]) return;
    const prevValue = Boolean(dest.noi_bat);
    const prevVersion = dest.phien_ban;

    setTogglingIds((prev) => ({ ...prev, [dest.id]: true }));
    setDestinations((prev) =>
      prev.map((d) =>
        d.id === dest.id
          ? { ...d, noi_bat: !prevValue, phien_ban: prevVersion + 1 }
          : d,
      ),
    );
    setGlobalStats((prev) => ({
      ...prev,
      total_featured: Math.max(
        0,
        (prev.total_featured || 0) + (prevValue ? -1 : 1),
      ),
    }));

    try {
      const res = await destinationService.toggleFeatured(dest.id);
      if (res?.data && typeof res.data.noi_bat === "boolean") {
        setDestinations((prev) =>
          prev.map((d) =>
            d.id === dest.id
              ? {
                  ...d,
                  noi_bat: res.data.noi_bat,
                  phien_ban: res.data.phien_ban ?? d.phien_ban,
                }
              : d,
          ),
        );
      }
      try {
        localStorage.removeItem("tripmate_home_snapshot_v1");
      } catch {
        // ignore
      }
    } catch (err) {
      setDestinations((prev) =>
        prev.map((d) =>
          d.id === dest.id
            ? { ...d, noi_bat: prevValue, phien_ban: prevVersion }
            : d,
        ),
      );
      setGlobalStats((prev) => ({
        ...prev,
        total_featured: Math.max(
          0,
          (prev.total_featured || 0) + (prevValue ? 1 : -1),
        ),
      }));
      toast.error("Không thể đổi trạng thái nổi bật");
    } finally {
      setTogglingIds((prev) => {
        const next = { ...prev };
        delete next[dest.id];
        return next;
      });
    }
  };

  // Soft Delete
  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      setActionLoading(true);
      await destinationService.deleteDestination(deleteTarget.id);
      setSuccess(
        `Đã xóa địa điểm "${deleteTarget.ten_dia_diem}" vào thùng rác.`,
      );
      toast.success("Đã chuyển địa điểm vào thùng rác.");
      setDeleteTarget(null);
      fetchDestinations();
      setTimeout(() => setSuccess(""), 4000);
    } catch (err) {
      toast.error("Lỗi khi xóa địa điểm");
    } finally {
      setActionLoading(false);
    }
  };

  // Restore Soft-deleted Destination
  const handleRestore = async (dest) => {
    try {
      setActionLoading(true);
      await destinationService.restoreDestination(dest.id);
      setSuccess(`Đã khôi phục địa điểm "${dest.ten_dia_diem}"!`);
      toast.success(`Đã khôi phục "${dest.ten_dia_diem}"`);
      fetchDestinations();
      setTimeout(() => setSuccess(""), 4000);
    } catch (err) {
      toast.error("Lỗi khi khôi phục địa điểm");
    } finally {
      setActionLoading(false);
    }
  };

  // Handle Image Upload (supports cover & gallery up to 10 images)
  const uploadSingleImage = async (file, asGallery = false) => {
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      toast.error("Ảnh vượt quá giới hạn 5MB.");
      return;
    }

    const uploadData = new FormData();
    uploadData.append("image", file);

    try {
      setActionLoading(true);
      const res = await destinationService.uploadImage(uploadData);
      if (res?.data?.url) {
        setFormData((prev) => {
          if (!prev.anh_dai_dien && !asGallery) {
            return { ...prev, anh_dai_dien: res.data.url };
          }
          if (asGallery || prev.anh_dai_dien) {
            if (prev.hinh_anh_phu.length >= 9 && prev.anh_dai_dien) {
              toast.error("Tối đa 10 ảnh (1 ảnh đại diện + 9 ảnh phụ).");
              return prev;
            }
            return {
              ...prev,
              anh_dai_dien: prev.anh_dai_dien || res.data.url,
              hinh_anh_phu: prev.anh_dai_dien
                ? [...prev.hinh_anh_phu, { duong_dan: res.data.url, mo_ta: "" }]
                : prev.hinh_anh_phu,
            };
          }
          return { ...prev, anh_dai_dien: res.data.url };
        });
        toast.success("Đã tải ảnh lên thành công!");
      }
    } catch (err) {
      toast.error("Không thể tải ảnh lên. Vui lòng thử lại.");
    } finally {
      setActionLoading(false);
    }
  };

  const handleFileUpload = async (e) => {
    const file = e.target.files?.[0];
    await uploadSingleImage(file, false);
    e.target.value = "";
  };

  const handleDropImages = async (e) => {
    e.preventDefault();
    setIsDraggingImg(false);
    const files = Array.from(e.dataTransfer.files || []).filter((f) =>
      f.type.startsWith("image/"),
    );
    for (const file of files.slice(0, 5)) {
      await uploadSingleImage(file, true);
    }
  };

  const escapeCsvCell = (val) => `"${String(val ?? "").replace(/"/g, '""')}"`;

  const handleExportDestinations = async (format) => {
    let exportList = destinations;
    try {
      const baseParams = {
        limit: 10,
        trang_thai: selectedStatus,
      };
      if (search.trim()) baseParams.search = search.trim();
      if (selectedProvince) baseParams.tinh_thanh_id = selectedProvince;
      if (selectedCategory) baseParams.danh_muc_id = selectedCategory;

      const firstRes = await destinationService.getDestinations({
        ...baseParams,
        page: 1,
      });
      if (firstRes?.success && Array.isArray(firstRes.data)) {
        const collected = [...firstRes.data];
        const totalPages = firstRes.pagination?.totalPages || 1;
        if (totalPages > 1) {
          const pagePromises = [];
          for (let p = 2; p <= totalPages; p += 1) {
            pagePromises.push(
              destinationService.getDestinations({ ...baseParams, page: p }),
            );
          }
          const rest = await Promise.all(pagePromises);
          rest.forEach((r) => {
            if (r?.success && Array.isArray(r.data)) collected.push(...r.data);
          });
        }
        exportList = collected;
      }
    } catch {
      // Fallback sang danh sách hiện tại nếu gọi lại thất bại
    }

    if (exportList.length === 0) {
      toast.info("Không có dữ liệu địa điểm để xuất.");
      return;
    }

    const dateTag = new Date().toISOString().slice(0, 10);

    if (format === "json") {
      const blob = new Blob([JSON.stringify(exportList, null, 2)], {
        type: "application/json",
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `tripmate-dia-diem-${dateTag}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      toast.success(`Đã xuất ${exportList.length} địa điểm (.JSON)`);
      return;
    }

    const headers = [
      "Mã ĐĐ",
      "Tên địa điểm",
      "Tỉnh / Thành phố",
      "Danh mục",
      "Mô tả ngắn",
      "Mô tả chi tiết",
      "Địa chỉ",
      "Vĩ độ",
      "Kinh độ",
      "Giá vé (VNĐ)",
      "Giờ mở cửa",
      "Giờ đóng cửa",
      "Thời điểm lý tưởng",
      "Trải nghiệm nổi bật",
      "Đánh giá TB",
      "Số đánh giá",
      "Trạng thái",
      "Phiên bản",
      "Ảnh đại diện",
      "Hình ảnh phụ & Chú thích",
    ];
    const toFullImageUrl = (rawUrl) => {
      if (!rawUrl) return "";
      if (/^https?:\/\//i.test(rawUrl)) return rawUrl;
      const normalized = rawUrl.startsWith("/") ? rawUrl : `/${rawUrl}`;
      return `${window.location.origin}${normalized}`;
    };

    const rows = exportList.map((d) => {
      const categories = (d.danh_mucs || [])
        .map((c) => c.ten_danh_muc)
        .filter(Boolean)
        .join("; ");
      const gallery = (d.hinh_anhs || [])
        .map((img) => {
          const fullUrl = toFullImageUrl(img.duong_dan);
          if (!fullUrl) return "";
          return img.mo_ta ? `${fullUrl} | ${img.mo_ta}` : fullUrl;
        })
        .filter(Boolean)
        .join("; ");
      const experiences = Array.isArray(d.trai_nghiem_noi_bat)
        ? d.trai_nghiem_noi_bat.filter(Boolean).join("; ")
        : "";
      return [
        escapeCsvCell(`#LOC-${d.id}`),
        escapeCsvCell(d.ten_dia_diem || ""),
        escapeCsvCell(d.tinh_thanh?.ten_tinh_thanh || ""),
        escapeCsvCell(categories),
        escapeCsvCell(d.mo_ta_ngan || ""),
        escapeCsvCell(d.mo_ta_chi_tiet || ""),
        escapeCsvCell(d.dia_chi || ""),
        d.vi_do ?? "",
        d.kinh_do ?? "",
        d.gia_tham_quan ?? 0,
        escapeCsvCell(d.gio_mo_cua || ""),
        escapeCsvCell(d.gio_dong_cua || ""),
        escapeCsvCell(d.thoi_diem_ly_tuong || ""),
        escapeCsvCell(experiences),
        d.diem_danh_gia_tb ?? 0,
        d.so_danh_gia ?? 0,
        escapeCsvCell(d.trang_thai === "da_xoa" ? "Đã xóa" : "Hiển thị"),
        escapeCsvCell(`v${d.phien_ban || 1}`),
        escapeCsvCell(toFullImageUrl(d.anh_dai_dien || "")),
        escapeCsvCell(gallery),
      ];
    });

    const csv =
      "\uFEFF" +
      [
        headers.map(escapeCsvCell).join(","),
        ...rows.map((r) => r.join(",")),
      ].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `tripmate-dia-diem-${dateTag}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    toast.success(`Đã xuất ${exportList.length} địa điểm (.CSV)`);
  };

  const ratedDestinations = destinations.filter(
    (d) => (d.so_danh_gia || 0) > 0,
  );
  const avgRatingPage =
    ratedDestinations.length > 0
      ? (
          ratedDestinations.reduce(
            (sum, d) => sum + Number(d.diem_danh_gia_tb || 0),
            0,
          ) / ratedDestinations.length
        ).toFixed(2)
      : "0.0";

  return (
    <div className="space-y-6">
      {/* Page Header & Live Telemetry Stats (Stitch UI_27) */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-1.5 text-brand font-semibold text-xs uppercase tracking-wider">
            <MapPin className="w-3.5 h-3.5" />
            <span>HỆ THỐNG CƠ SỞ DỮ LIỆU QUỐC GIA</span>
          </div>
          <h1 className="text-2xl sm:text-[28px] font-bold text-ink tracking-tight">
            Quản lý địa điểm du lịch
          </h1>
          <p className="text-ink-muted text-sm">
            Quản trị danh sách {pagination.total || destinations.length} địa
            điểm, điểm tham quan, lưu trú và ẩm thực trên toàn quốc.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="bg-white rounded-xl px-4 py-2.5 shadow-xs border border-slate-100 flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-surface-muted text-brand flex items-center justify-center shrink-0">
              <CheckCircle2 className="w-4 h-4" />
            </div>
            <div>
              <p className="text-xs text-ink-muted leading-tight">
                Điểm nổi bật
              </p>
              <p className="text-base font-bold text-ink">
                {globalStats.total_featured ??
                  destinations.filter((d) => d.noi_bat).length}
              </p>
            </div>
          </div>

          <div className="bg-white rounded-xl px-4 py-2.5 shadow-xs border border-slate-100 flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-amber-50 text-amber-500 flex items-center justify-center shrink-0">
              <Star className="w-4 h-4 fill-amber-400 text-amber-500" />
            </div>
            <div>
              <p className="text-xs text-ink-muted leading-tight">
                Đánh giá trung bình
              </p>
              <p className="text-base font-bold text-ink">
                {Number(globalStats.avg_rating || 0).toFixed(2)}{" "}
                <span className="text-xs font-normal text-ink-muted">
                  / 5.0
                </span>
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Notifications */}
      {success && (
        <div className="flex items-center gap-3 p-4 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-2xl text-sm font-medium animate-fadeIn">
          <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
          <span>{success}</span>
        </div>
      )}

      {error && (
        <div className="flex items-center gap-3 p-4 bg-rose-50 border border-rose-200 text-rose-800 rounded-2xl text-sm font-medium">
          <AlertCircle className="w-5 h-5 text-rose-600 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Action Bar & Filter Controls (Stitch UI_27) */}
      <div className="bg-white p-4 rounded-2xl shadow-xs border border-slate-100">
        <form
          onSubmit={handleSearchSubmit}
          className="flex flex-wrap items-center gap-3"
        >
          {/* Search Input */}
          <div className="relative flex-1 min-w-[230px]">
            <Search className="w-4 h-4 text-ink-muted absolute left-4 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Tìm theo tên địa điểm, tỉnh thành..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full h-11 pl-11 pr-4 bg-surface-soft border border-transparent focus:border-brand/30 focus:bg-white rounded-full text-sm text-ink placeholder:text-ink-muted focus:outline-none transition-all"
            />
          </div>

          {/* Filter Province */}
          <select
            value={selectedProvince}
            onChange={(e) => {
              setSelectedProvince(e.target.value);
              setPage(1);
            }}
            className="h-11 px-4 bg-surface-soft border border-transparent focus:border-brand/30 rounded-full text-sm font-semibold text-ink focus:outline-none cursor-pointer"
          >
            <option value="">Tất cả Tỉnh / Thành</option>
            {provinces.map((p) => (
              <option key={p.id} value={p.id}>
                {p.ten_tinh_thanh}
              </option>
            ))}
          </select>

          {/* Filter Category */}
          <select
            value={selectedCategory}
            onChange={(e) => {
              setSelectedCategory(e.target.value);
              setPage(1);
            }}
            className="h-11 px-4 bg-surface-soft border border-transparent focus:border-brand/30 rounded-full text-sm font-semibold text-ink focus:outline-none cursor-pointer"
          >
            <option value="">Tất cả danh mục</option>
            {categoryTree.flatMap((g) =>
              g.danh_mucs.map((dm) => (
                <option key={dm.id} value={dm.id}>
                  {g.ten_nhom} &gt; {dm.ten_danh_muc}
                </option>
              )),
            )}
          </select>

          {/* Filter Status (Soft Delete) */}
          <select
            value={selectedStatus}
            onChange={(e) => {
              setSelectedStatus(e.target.value);
              setPage(1);
            }}
            className="h-11 px-4 bg-surface-soft border border-transparent focus:border-brand/30 rounded-full text-sm font-semibold text-ink focus:outline-none cursor-pointer"
          >
            <option value="all">Tất cả trạng thái</option>
            <option value="hien_thi">Đang hiển thị</option>
            <option value="da_xoa">Thùng rác (Đã xóa)</option>
          </select>

          <button
            type="submit"
            className="h-11 px-5 bg-surface-muted hover:bg-brand text-brand hover:text-white rounded-full text-sm font-semibold transition-all cursor-pointer"
          >
            Lọc
          </button>

          <button
            type="button"
            onClick={handleOpenCreate}
            className="h-11 inline-flex items-center justify-center gap-2 px-6 bg-brand hover:bg-brand-hover text-white rounded-full text-sm font-semibold shadow-xs transition-all cursor-pointer ml-auto"
          >
            <Plus className="w-4 h-4" />
            <span>Thêm địa điểm</span>
          </button>
        </form>
      </div>

      {/* Destinations Table (UI_27) */}
      <div className="bg-white rounded-2xl border border-slate-100 shadow-xs overflow-hidden">
        {loading ? (
          <div className="p-12 text-center">
            <RefreshCw className="w-8 h-8 text-brand animate-spin mx-auto mb-3" />
            <p className="text-ink-muted text-sm">
              Đang tải danh sách địa điểm du lịch...
            </p>
          </div>
        ) : destinations.length === 0 ? (
          <div className="p-12 text-center text-slate-500">
            <MapPin className="w-12 h-12 text-slate-300 mx-auto mb-3" />
            <p className="font-semibold text-slate-700">
              Chưa tìm thấy địa điểm nào
            </p>
            <p className="text-sm text-slate-400 mt-1">
              Thử thay đổi bộ lọc hoặc thêm địa điểm mới vào hệ thống.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-surface-soft text-xs font-bold uppercase text-ink-muted tracking-wider">
                  <th className="py-4 px-5">Hình ảnh &amp; Tên địa điểm</th>
                  <th className="py-4 px-4">Tỉnh / Thành phố</th>
                  <th className="py-4 px-4">Phân loại danh mục</th>
                  <th className="py-4 px-4">Giá vé tham quan</th>
                  <th className="py-4 px-4">Đánh giá trung bình</th>
                  <th className="py-4 px-4 text-center">Nổi bật</th>
                  <th className="py-4 px-4 text-center">Trạng thái</th>
                  <th className="py-4 px-4 text-center">Phiên bản</th>
                  <th className="py-4 px-5 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {destinations.map((dest) => {
                  const isDeleted = dest.trang_thai === "da_xoa";
                  return (
                    <tr
                      key={dest.id}
                      className={`hover:bg-surface transition-colors ${
                        isDeleted ? "bg-rose-50/30 text-slate-400" : ""
                      }`}
                    >
                      {/* Name & Thumbnail */}
                      <td className="py-4 px-5">
                        <div className="flex items-center gap-3.5 max-w-[320px]">
                          <img
                            src={
                              dest.anh_dai_dien ||
                              "https://images.unsplash.com/photo-1507525428034-b723cf961d3e?w=150"
                            }
                            alt={dest.ten_dia_diem}
                            className="w-14 h-14 rounded-xl object-cover shrink-0 bg-surface-muted shadow-xs"
                            onError={(e) => {
                              e.target.src =
                                "https://images.unsplash.com/photo-1507525428034-b723cf961d3e?w=150";
                            }}
                          />
                          <div className="min-w-0">
                            <p
                              className={`text-base font-bold truncate ${
                                isDeleted
                                  ? "line-through text-slate-500"
                                  : "text-ink"
                              }`}
                              title={dest.ten_dia_diem}
                            >
                              {dest.ten_dia_diem}
                            </p>
                            <p
                              className="text-xs text-ink-muted truncate mt-0.5"
                              title={dest.dia_chi}
                            >
                              #LOC-{dest.id} •{" "}
                              {dest.dia_chi || "Chưa cập nhật địa chỉ"}
                            </p>
                          </div>
                        </div>
                      </td>

                      {/* Province */}
                      <td className="py-4 px-4 whitespace-nowrap">
                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-surface-muted text-ink-muted text-xs font-semibold">
                          <MapPin className="w-3 h-3 text-brand" />
                          <span>
                            {dest.tinh_thanh?.ten_tinh_thanh || "---"}
                          </span>
                        </span>
                      </td>

                      {/* Categories */}
                      <td className="py-4 px-4">
                        <div className="flex flex-wrap gap-1.5 max-w-[220px]">
                          {dest.danh_mucs && dest.danh_mucs.length > 0 ? (
                            dest.danh_mucs.map((dm, idx) => (
                              <span
                                key={dm.id}
                                className={`px-2.5 py-0.5 text-xs rounded-full font-semibold ${
                                  idx % 2 === 0
                                    ? "bg-surface-tint text-ink"
                                    : "bg-[#5cb2a9]/30 text-[#00423d]"
                                }`}
                              >
                                {dm.ten_danh_muc}
                              </span>
                            ))
                          ) : (
                            <span className="text-xs text-slate-400 italic">
                              Chưa gắn danh mục
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Ticket Price */}
                      <td className="py-4 px-4 whitespace-nowrap">
                        <span className="inline-flex px-3 py-1 rounded-full bg-surface-tint text-brand text-xs font-bold">
                          {dest.gia_tham_quan > 0
                            ? `${Number(dest.gia_tham_quan).toLocaleString("vi-VN")} đ`
                            : "Miễn phí"}
                        </span>
                      </td>

                      {/* Average Rating (UI_27) */}
                      <td className="py-4 px-4 whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 text-xs font-bold">
                            <Star className="w-3 h-3 fill-amber-400 text-amber-500" />
                            <span>
                              {Number(dest.diem_danh_gia_tb || 0).toFixed(1)}
                            </span>
                          </span>
                          <span className="text-xs text-ink-muted">
                            ({(dest.so_danh_gia || 0).toLocaleString("vi-VN")})
                          </span>
                        </div>
                      </td>

                      {/* Featured Toggle Switch (Stitch UI_27) */}
                      <td className="py-4 px-4 text-center">
                        <button
                          type="button"
                          onClick={() => handleToggleFeatured(dest)}
                          disabled={isDeleted}
                          title={
                            dest.noi_bat ? "Bỏ cờ nổi bật" : "Đặt làm nổi bật"
                          }
                          className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors cursor-pointer disabled:opacity-40 ${
                            dest.noi_bat ? "bg-brand-light" : "bg-slate-200"
                          }`}
                        >
                          <span
                            className={`inline-block h-5 w-5 transform rounded-full bg-white shadow-xs transition-transform ${
                              dest.noi_bat
                                ? "translate-x-5.5"
                                : "translate-x-0.5"
                            }`}
                          />
                        </button>
                      </td>

                      {/* Status */}
                      <td className="py-4 px-4 text-center whitespace-nowrap">
                        {isDeleted ? (
                          <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold bg-rose-100 text-rose-700">
                            Đã xóa
                          </span>
                        ) : (
                          <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-700">
                            Hiển thị
                          </span>
                        )}
                      </td>

                      {/* Optimistic Version */}
                      <td className="py-4 px-4 text-center">
                        <span className="px-2.5 py-0.5 rounded-full text-xs font-mono font-bold bg-surface-soft text-ink-muted">
                          v{dest.phien_ban}
                        </span>
                      </td>

                      {/* Actions */}
                      <td className="py-4 px-5 text-right whitespace-nowrap">
                        <div className="flex items-center justify-end gap-2">
                          {isDeleted ? (
                            <button
                              onClick={() => handleRestore(dest)}
                              title="Khôi phục địa điểm"
                              className="w-9 h-9 rounded-full bg-emerald-50 text-emerald-600 hover:bg-emerald-600 hover:text-white flex items-center justify-center transition-colors cursor-pointer"
                            >
                              <RotateCcw className="w-4 h-4" />
                            </button>
                          ) : (
                            <>
                              <button
                                onClick={() => handleOpenEdit(dest)}
                                title="Chỉnh sửa địa điểm"
                                className="w-9 h-9 rounded-full bg-surface-muted text-brand hover:bg-brand hover:text-white flex items-center justify-center transition-colors cursor-pointer"
                              >
                                <Edit className="w-4 h-4" />
                              </button>
                              <button
                                onClick={() => setDeleteTarget(dest)}
                                title="xóa vào thùng rác"
                                className="w-9 h-9 rounded-full bg-surface-muted text-slate-600 hover:bg-rose-600 hover:text-white flex items-center justify-center transition-colors cursor-pointer"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination Footer */}
        {pagination.totalPages > 1 && (
          <div className="flex items-center justify-between px-6 py-4 bg-surface border-t border-slate-100 text-sm">
            <span className="text-ink-muted">
              Hiển thị {(pagination.page - 1) * 10 + 1} -{" "}
              {Math.min(pagination.page * 10, pagination.total)} trong tổng số{" "}
              <strong className="text-ink">{pagination.total}</strong> địa điểm
            </span>
            <div className="flex items-center gap-2">
              <button
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="px-3.5 py-1.5 bg-white border border-slate-200 rounded-full text-ink-muted hover:text-brand disabled:opacity-40 disabled:cursor-not-allowed transition-all cursor-pointer"
              >
                Trang trước
              </button>
              <span className="px-3.5 py-1.5 font-semibold text-brand bg-surface-muted rounded-full">
                {page} / {pagination.totalPages}
              </span>
              <button
                disabled={page >= pagination.totalPages}
                onClick={() =>
                  setPage((p) => Math.min(pagination.totalPages, p + 1))
                }
                className="px-3.5 py-1.5 bg-white border border-slate-200 rounded-full text-ink-muted hover:text-brand disabled:opacity-40 disabled:cursor-not-allowed transition-all cursor-pointer"
              >
                Trang sau
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Bottom Data Export Bar (Stitch UI_27) */}
      <div className="bg-white rounded-2xl border border-slate-100 shadow-xs p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-surface-soft text-brand flex items-center justify-center shrink-0">
            <Download className="w-5 h-5" />
          </div>
          <div>
            <p className="text-sm font-bold text-ink">
              Xuất dữ liệu địa điểm (.CSV / .JSON)
            </p>
            <p className="text-xs text-ink-muted">
              Tải xuống toàn bộ danh sách địa điểm theo bộ lọc (kèm danh mục,
              tọa độ, hình ảnh) để báo cáo hoặc sao lưu.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleDownloadExcelTemplate}
            className="px-4 py-2 rounded-full bg-surface-soft hover:bg-surface-muted text-ink text-xs font-bold transition cursor-pointer"
          >
            Tải file mẫu (.XLSX)
          </button>
          <button
            type="button"
            onClick={() => setIsImportOpen(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-brand hover:bg-brand-hover text-white text-xs font-bold transition cursor-pointer shadow-xs"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>Nhập hàng loạt</span>
          </button>
          <button
            type="button"
            onClick={() => handleExportDestinations("csv")}
            className="px-4 py-2 rounded-full bg-surface-soft hover:bg-surface-muted text-brand text-xs font-bold transition cursor-pointer"
          >
            Xuất .CSV
          </button>
          <button
            type="button"
            onClick={() => handleExportDestinations("json")}
            className="px-4 py-2 rounded-full bg-surface-soft hover:bg-surface-muted text-ink text-xs font-bold transition cursor-pointer"
          >
            Xuất .JSON
          </button>
        </div>
      </div>

      {/* Modal Form Thêm / Sửa Địa Điểm (PB19 - Stitch UI_28 2-Column Bento) */}
      {isFormOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs overflow-y-auto">
          <div className="bg-white rounded-3xl max-w-4xl w-full border border-slate-100 shadow-2xl overflow-hidden my-8 animate-fadeIn">
            <div className="px-6 py-5 border-b border-slate-100 flex items-center justify-between bg-surface">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-brand text-white flex items-center justify-center font-bold shadow-xs">
                  <MapPin className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-ink">
                    {isEditing
                      ? `Chỉnh sửa địa điểm: ${formData.ten_dia_diem}`
                      : "Thêm địa điểm du lịch mới"}
                  </h3>
                  <p className="text-xs text-ink-muted">
                    {isEditing
                      ? `Mã định danh #LOC-${formData.id} • Phiên bản v${formData.phien_ban}`
                      : "Điền đầy đủ thông tin để đưa địa điểm vào hệ thống TripMate"}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setIsFormOpen(false)}
                className="w-9 h-9 rounded-full bg-white text-slate-400 hover:text-ink flex items-center justify-center shadow-xs transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Optimistic Conflict Warning */}
            {conflictError && (
              <div className="mx-6 mt-5 p-4 bg-amber-50 border border-amber-200 rounded-2xl flex items-start gap-3">
                <AlertCircle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                <div className="text-sm text-amber-800">
                  <p className="font-bold">
                    Dữ liệu vừa được cập nhật bởi phiên khác:
                  </p>
                  <p className="mt-1">{conflictError}</p>
                  <button
                    type="button"
                    onClick={() => {
                      setIsFormOpen(false);
                      fetchDestinations();
                    }}
                    className="mt-3 px-3 py-1.5 bg-amber-600 text-white rounded-full text-xs font-semibold hover:bg-amber-700 transition-colors"
                  >
                    Tải lại danh sách mới nhất
                  </button>
                </div>
              </div>
            )}

            <form
              onSubmit={handleSaveDestination}
              className="p-6 space-y-6 max-h-[78vh] overflow-y-auto"
            >
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                {/* Column 1 (7 cols): Basic Info, Description, Address & GPS, Ticket Price */}
                <div className="lg:col-span-7 space-y-5">
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="text-sm font-semibold text-ink">
                        Tên địa điểm du lịch{" "}
                        <span className="text-danger">*</span>
                      </label>
                      <span className="text-[11px] font-medium text-ink-muted">
                        {formData.ten_dia_diem.length}/100 ký tự
                      </span>
                    </div>
                    <input
                      type="text"
                      required
                      maxLength={100}
                      placeholder="Nhập tên địa điểm"
                      value={formData.ten_dia_diem}
                      onChange={(e) =>
                        setFormData({
                          ...formData,
                          ten_dia_diem: e.target.value,
                        })
                      }
                      className="w-full px-4 py-2.5 bg-white border border-slate-200 rounded-xl text-sm text-ink focus:outline-none focus:ring-2 focus:ring-brand/20 focus:border-brand shadow-2xs"
                    />
                    <p className="text-[11px] text-ink-muted mt-1">
                      Tên xuất hiện trên cổng TripMate, kết quả tìm kiếm và lịch
                      trình thông minh AI gợi ý.
                    </p>
                  </div>

                  <div>
                    <label className="block text-sm font-semibold text-ink mb-1.5">
                      Tỉnh / Thành phố trực thuộc{" "}
                      <span className="text-danger">*</span>
                    </label>
                    <select
                      required
                      value={formData.tinh_thanh_id}
                      onChange={(e) =>
                        setFormData({
                          ...formData,
                          tinh_thanh_id: e.target.value,
                        })
                      }
                      className="w-full px-4 py-2.5 bg-white border border-slate-200 rounded-xl text-sm text-ink focus:outline-none focus:ring-2 focus:ring-brand/20 focus:border-brand shadow-2xs"
                    >
                      <option value="">-- Chọn Tỉnh / Thành phố --</option>
                      {provinces.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.ten_tinh_thanh}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-sm font-semibold text-ink mb-1.5">
                      Mô tả ngắn gọn
                    </label>
                    <textarea
                      rows="2"
                      placeholder="Nhập mô tả ngắn..."
                      value={formData.mo_ta_ngan}
                      onChange={(e) =>
                        setFormData({ ...formData, mo_ta_ngan: e.target.value })
                      }
                      className="w-full px-4 py-2.5 bg-white border border-slate-200 rounded-xl text-sm text-ink focus:outline-none focus:ring-2 focus:ring-brand/20 focus:border-brand shadow-2xs"
                    />
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="text-sm font-semibold text-ink">
                        Mô tả chi tiết &amp; Giới thiệu văn hóa
                      </label>
                      <span className="text-[11px] font-medium text-ink-muted">
                        {(formData.mo_ta_chi_tiet || "").length} ký tự
                      </span>
                    </div>
                    <textarea
                      rows="4"
                      placeholder="Nhập mô tả chi tiết..."
                      value={formData.mo_ta_chi_tiet}
                      onChange={(e) =>
                        setFormData({
                          ...formData,
                          mo_ta_chi_tiet: e.target.value,
                        })
                      }
                      className="w-full px-4 py-2.5 bg-white border border-slate-200 rounded-xl text-sm text-ink focus:outline-none focus:ring-2 focus:ring-brand/20 focus:border-brand shadow-2xs"
                    />
                  </div>

                  {/* Address & GPS Box (UI_28) */}
                  <div className="bg-surface-soft rounded-2xl p-4 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 text-sm font-semibold text-ink">
                        <MapPin className="w-4 h-4 text-brand" />
                        <span>Địa chỉ cụ thể &amp; Tọa độ GPS</span>
                      </div>
                      {formData.vi_do && formData.kinh_do && (
                        <span className="px-2.5 py-0.5 rounded-full bg-surface-tint text-brand text-[11px] font-semibold">
                          Đã gắn tọa độ GPS
                        </span>
                      )}
                    </div>
                    <input
                      type="text"
                      placeholder="Nhập địa chỉ chi tiết"
                      value={formData.dia_chi}
                      onChange={(e) =>
                        setFormData({ ...formData, dia_chi: e.target.value })
                      }
                      className="w-full px-3.5 py-2 bg-white rounded-xl text-sm text-ink focus:outline-none focus:ring-2 focus:ring-brand/20 shadow-2xs"
                    />
                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-center">
                      <div className="sm:col-span-4">
                        <input
                          type="number"
                          step="any"
                          placeholder="Vĩ độ"
                          value={formData.vi_do}
                          onChange={(e) =>
                            setFormData({ ...formData, vi_do: e.target.value })
                          }
                          className="w-full px-3.5 py-2 bg-white rounded-xl text-sm text-ink focus:outline-none focus:ring-2 focus:ring-brand/20 shadow-2xs"
                        />
                      </div>
                      <div className="sm:col-span-4">
                        <input
                          type="number"
                          step="any"
                          placeholder="Kinh độ"
                          value={formData.kinh_do}
                          onChange={(e) =>
                            setFormData({
                              ...formData,
                              kinh_do: e.target.value,
                            })
                          }
                          className="w-full px-3.5 py-2 bg-white rounded-xl text-sm text-ink focus:outline-none focus:ring-2 focus:ring-brand/20 shadow-2xs"
                        />
                      </div>
                      <div className="sm:col-span-4">
                        <button
                          type="button"
                          onClick={() => setShowMapPicker(true)}
                          className="w-full px-3 py-2 rounded-xl bg-white border border-brand/25 hover:bg-surface-tint text-brand text-xs font-bold inline-flex items-center justify-center gap-1.5 transition cursor-pointer shadow-2xs"
                        >
                          <Navigation className="w-3.5 h-3.5" />
                          <span>Ghim trên bản đồ</span>
                        </button>
                      </div>
                    </div>

                    {Number.isFinite(Number(formData.vi_do)) &&
                      Number.isFinite(Number(formData.kinh_do)) &&
                      formData.vi_do !== "" &&
                      formData.kinh_do !== "" && (
                        <div className="h-32 rounded-xl overflow-hidden border border-slate-200/80 z-0">
                          <MapContainer
                            key={`${formData.vi_do}-${formData.kinh_do}`}
                            center={[
                              Number(formData.vi_do),
                              Number(formData.kinh_do),
                            ]}
                            zoom={13}
                            scrollWheelZoom={false}
                            dragging={false}
                            zoomControl={false}
                            className="w-full h-full z-0"
                          >
                            <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
                            <Marker
                              position={[
                                Number(formData.vi_do),
                                Number(formData.kinh_do),
                              ]}
                              icon={mapPinIcon}
                            />
                          </MapContainer>
                        </div>
                      )}
                  </div>

                  {/* Ticket Price Box (UI_28) */}
                  <div className="bg-surface-soft rounded-2xl p-4 space-y-2.5">
                    <label className="block text-sm font-semibold text-ink">
                      Giá vé tham quan / vào cửa (VNĐ)
                    </label>
                    <div className="flex flex-wrap items-center gap-3">
                      <div className="relative flex-1 min-w-[160px]">
                        <input
                          type="number"
                          min="0"
                          step="1000"
                          placeholder="Nhập giá vé"
                          value={formData.gia_tham_quan}
                          onChange={(e) =>
                            setFormData({
                              ...formData,
                              gia_tham_quan: e.target.value,
                            })
                          }
                          className="w-full pl-3.5 pr-12 py-2 bg-white rounded-xl text-sm font-semibold text-ink focus:outline-none focus:ring-2 focus:ring-brand/20 shadow-2xs"
                        />
                        <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-ink-muted">
                          VNĐ
                        </span>
                      </div>
                      <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white border border-slate-200/80 text-xs font-semibold text-ink cursor-pointer shadow-2xs select-none">
                        <input
                          type="checkbox"
                          checked={Number(formData.gia_tham_quan || 0) === 0}
                          onChange={(e) =>
                            setFormData({
                              ...formData,
                              gia_tham_quan: e.target.checked
                                ? 0
                                : formData.gia_tham_quan || 50000,
                            })
                          }
                          className="w-4 h-4 rounded accent-brand"
                        />
                        <span>Miễn phí vé vào cửa</span>
                      </label>
                    </div>
                  </div>

                  {/* Giờ mở cửa, Thời điểm lý tưởng & Trải nghiệm không thể bỏ lỡ */}
                  <div className="bg-surface-soft rounded-2xl p-4 space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-sm font-semibold text-ink mb-1">
                          Giờ mở cửa
                        </label>
                        <input
                          type="time"
                          value={formData.gio_mo_cua}
                          onChange={(e) =>
                            setFormData({
                              ...formData,
                              gio_mo_cua: e.target.value,
                            })
                          }
                          className="w-full px-3.5 py-2 bg-white rounded-xl text-sm text-ink focus:outline-none focus:ring-2 focus:ring-brand/20 shadow-2xs"
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-semibold text-ink mb-1">
                          Giờ đóng cửa
                        </label>
                        <input
                          type="time"
                          value={formData.gio_dong_cua}
                          onChange={(e) =>
                            setFormData({
                              ...formData,
                              gio_dong_cua: e.target.value,
                            })
                          }
                          className="w-full px-3.5 py-2 bg-white rounded-xl text-sm text-ink focus:outline-none focus:ring-2 focus:ring-brand/20 shadow-2xs"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block text-sm font-semibold text-ink mb-1">
                        Thời điểm lý tưởng
                      </label>
                      <input
                        type="text"
                        placeholder="Nhập thời điểm tham quan lý tưởng"
                        value={formData.thoi_diem_ly_tuong}
                        onChange={(e) =>
                          setFormData({
                            ...formData,
                            thoi_diem_ly_tuong: e.target.value,
                          })
                        }
                        className="w-full px-3.5 py-2 bg-white rounded-xl text-sm text-ink focus:outline-none focus:ring-2 focus:ring-brand/20 shadow-2xs"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-semibold text-ink mb-1">
                        Trải nghiệm không thể bỏ lỡ (tối đa 4 dòng)
                      </label>
                      <textarea
                        rows={4}
                        placeholder="Mỗi dòng là 1 trải nghiệm nổi bật..."
                        value={formData.trai_nghiem_noi_bat}
                        onChange={(e) =>
                          setFormData({
                            ...formData,
                            trai_nghiem_noi_bat: e.target.value,
                          })
                        }
                        className="w-full px-3.5 py-2 bg-white rounded-xl text-xs text-ink focus:outline-none focus:ring-2 focus:ring-brand/20 shadow-2xs"
                      />
                    </div>
                  </div>
                </div>

                {/* Column 2 (5 cols): Categories Multi-select, Image Upload & Preview, Featured Flag */}
                <div className="lg:col-span-5 space-y-5">
                  {/* Categories Multi-select */}
                  <div className="bg-surface border border-slate-100 rounded-2xl p-4 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-ink">
                        Phân loại danh mục
                      </span>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-semibold text-brand">
                          Đã chọn: {formData.danh_muc_ids.length} thẻ
                        </span>
                        {formData.danh_muc_ids.length > 0 && (
                          <button
                            type="button"
                            onClick={() =>
                              setFormData((prev) => ({
                                ...prev,
                                danh_muc_ids: [],
                              }))
                            }
                            className="text-[11px] font-semibold text-rose-600 hover:underline cursor-pointer"
                          >
                            Bỏ chọn hết
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Tìm kiếm nhanh danh mục */}
                    <div className="relative">
                      <Search className="w-3.5 h-3.5 text-ink-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="text"
                        value={categorySearch}
                        onChange={(e) => setCategorySearch(e.target.value)}
                        placeholder="Tìm nhanh danh mục..."
                        className="w-full pl-8 pr-8 py-1.5 bg-white border border-slate-200 rounded-xl text-xs text-ink focus:outline-none focus:ring-2 focus:ring-brand/20 focus:border-brand"
                      />
                      {categorySearch && (
                        <button
                          type="button"
                          onClick={() => setCategorySearch("")}
                          aria-label="Xóa tìm kiếm danh mục"
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>

                    {/* Các danh mục đã chọn (dễ bấm xóa nhanh) */}
                    {formData.danh_muc_ids.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 pb-2 border-b border-slate-200/70">
                        {categoryTree
                          .flatMap((g) => g.danh_mucs || [])
                          .filter((dm) => formData.danh_muc_ids.includes(dm.id))
                          .map((dm) => (
                            <button
                              key={`sel-${dm.id}`}
                              type="button"
                              onClick={() =>
                                setFormData((prev) => ({
                                  ...prev,
                                  danh_muc_ids: prev.danh_muc_ids.filter(
                                    (id) => id !== dm.id,
                                  ),
                                }))
                              }
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-brand text-white shadow-2xs hover:bg-brand/90 transition cursor-pointer"
                            >
                              <span>{dm.ten_danh_muc}</span>
                              <X className="w-3 h-3" />
                            </button>
                          ))}
                      </div>
                    )}

                    <div className="max-h-64 overflow-y-auto space-y-3 pr-1">
                      {(() => {
                        const norm = (str) =>
                          String(str || "")
                            .normalize("NFD")
                            .replace(/[\u0300-\u036f]/g, "")
                            .replace(/đ/g, "d")
                            .replace(/Đ/g, "D")
                            .toLowerCase()
                            .trim();
                        const q = norm(categorySearch);
                        const filteredGroups = categoryTree
                          .map((g) => ({
                            ...g,
                            danh_mucs: (g.danh_mucs || []).filter((dm) =>
                              !q || norm(dm.ten_danh_muc).includes(q) || norm(g.ten_nhom).includes(q),
                            ),
                          }))
                          .filter((g) => g.danh_mucs.length > 0);

                        if (filteredGroups.length === 0) {
                          return (
                            <p className="text-xs text-ink-muted text-center py-4">
                              Không tìm thấy danh mục phù hợp.
                            </p>
                          );
                        }

                        return filteredGroups.map((g) => (
                          <div key={g.id} className="space-y-1.5">
                            <p className="text-[11px] font-bold text-ink-muted uppercase tracking-wide">
                              {g.ten_nhom}
                            </p>
                            <div className="flex flex-wrap gap-1.5">
                              {g.danh_mucs.map((dm) => {
                                const checked = formData.danh_muc_ids.includes(
                                  dm.id,
                                );
                                return (
                                  <button
                                    key={dm.id}
                                    type="button"
                                    onClick={() => {
                                      setFormData((prev) => ({
                                        ...prev,
                                        danh_muc_ids: checked
                                          ? prev.danh_muc_ids.filter(
                                              (id) => id !== dm.id,
                                            )
                                          : [...prev.danh_muc_ids, dm.id],
                                      }));
                                    }}
                                    className={`px-3 py-1.5 rounded-full text-xs font-semibold transition cursor-pointer ${
                                      checked
                                        ? "bg-brand text-white border border-brand shadow-xs"
                                        : "bg-white border border-slate-200 text-ink hover:border-brand/60 hover:bg-surface-soft"
                                    }`}
                                  >
                                    {checked ? "✓ " : "+ "}
                                    {dm.ten_danh_muc}
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        ));
                      })()}
                    </div>
                  </div>

                  {/* Bộ sưu tập ảnh địa điểm (UI_28 Dropzone + Gallery) */}
                  <div className="bg-surface border border-slate-100 rounded-2xl p-4 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-ink flex items-center gap-1.5">
                        <ImageIcon className="w-4 h-4 text-brand" />
                        <span>Bộ sưu tập ảnh địa điểm</span>
                      </span>
                      <span className="text-[11px] font-medium text-ink-muted">
                        Tối đa 10 ảnh • JPG, PNG, WebP
                      </span>
                    </div>

                    <div
                      onDragOver={(e) => {
                        e.preventDefault();
                        setIsDraggingImg(true);
                      }}
                      onDragLeave={() => setIsDraggingImg(false)}
                      onDrop={handleDropImages}
                      className={`rounded-2xl border-2 border-dashed p-5 text-center transition ${
                        isDraggingImg
                          ? "border-brand bg-surface-tint/60"
                          : "border-slate-200 bg-surface-soft/60"
                      }`}
                    >
                      <Upload className="w-6 h-6 text-brand mx-auto mb-1.5" />
                      <p className="text-xs font-semibold text-ink">
                        Kéo và thả ảnh tại đây, hoặc{" "}
                        <label className="text-brand underline cursor-pointer">
                          chọn từ thiết bị
                          <input
                            type="file"
                            accept="image/jpeg,image/png,image/webp"
                            className="hidden"
                            onChange={handleFileUpload}
                          />
                        </label>
                      </p>
                      <p className="text-[11px] text-ink-muted mt-0.5">
                        Độ phân giải khuyến nghị: 1920x1080 (tối đa 5MB mỗi ảnh)
                      </p>
                    </div>

                    {/* Thumbnail Preview Strip */}
                    {(formData.anh_dai_dien ||
                      formData.hinh_anh_phu.length > 0) && (
                      <div className="grid grid-cols-3 gap-2">
                        {formData.anh_dai_dien && (
                          <div className="relative h-20 rounded-xl overflow-hidden border-2 border-brand">
                            <img
                              src={formData.anh_dai_dien}
                              alt="Ảnh đại diện"
                              className="w-full h-full object-cover"
                            />
                            <span className="absolute top-1 left-1 px-1.5 py-0.5 rounded bg-brand text-white text-[9px] font-bold">
                              Ảnh đại diện
                            </span>
                          </div>
                        )}
                        {formData.hinh_anh_phu.map((img, idx) =>
                          img.duong_dan ? (
                            <div
                              key={idx}
                              className="relative h-20 rounded-xl overflow-hidden border border-slate-200"
                            >
                              <img
                                src={img.duong_dan}
                                alt={img.mo_ta || `Ảnh ${idx + 1}`}
                                className="w-full h-full object-cover"
                              />
                              <button
                                type="button"
                                onClick={() =>
                                  setFormData((prev) => ({
                                    ...prev,
                                    hinh_anh_phu: prev.hinh_anh_phu.filter(
                                      (_, i) => i !== idx,
                                    ),
                                  }))
                                }
                                className="absolute top-1 right-1 w-5 h-5 rounded-full bg-slate-900/70 text-white flex items-center justify-center text-[10px] cursor-pointer"
                              >
                                <X className="w-3 h-3" />
                              </button>
                            </div>
                          ) : null,
                        )}
                      </div>
                    )}

                    <div className="flex gap-2">
                      <input
                        type="url"
                        placeholder="Dán đường dẫn ảnh đại diện (URL)"
                        value={formData.anh_dai_dien}
                        onChange={(e) =>
                          setFormData({
                            ...formData,
                            anh_dai_dien: e.target.value,
                          })
                        }
                        className="flex-1 px-3.5 py-2 bg-white border border-slate-200 rounded-xl text-xs text-ink focus:outline-none focus:ring-2 focus:ring-brand/20"
                      />
                      <label className="flex items-center justify-center gap-1.5 px-3.5 py-2 bg-surface-muted hover:bg-brand text-brand hover:text-white rounded-xl text-xs font-semibold cursor-pointer transition-colors shrink-0">
                        <Plus className="w-3.5 h-3.5" />
                        <span>
                          Thêm ảnh (
                          {(formData.anh_dai_dien ? 1 : 0) +
                            formData.hinh_anh_phu.length}
                          /10)
                        </span>
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          className="hidden"
                          onChange={async (e) => {
                            const f = e.target.files?.[0];
                            await uploadSingleImage(f, true);
                            e.target.value = "";
                          }}
                        />
                      </label>
                    </div>
                  </div>

                  {/* Bộ sưu tập ảnh phụ & chú thích từng ảnh */}
                  <div className="bg-surface border border-slate-100 rounded-2xl p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-semibold text-ink">
                        Chú thích &amp; URL ảnh phụ (
                        {formData.hinh_anh_phu.length})
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setFormData((prev) => ({
                            ...prev,
                            hinh_anh_phu: [
                              ...prev.hinh_anh_phu,
                              { duong_dan: "", mo_ta: "" },
                            ],
                          }))
                        }
                        className="px-2.5 py-1 rounded-lg bg-surface-muted hover:bg-brand text-brand hover:text-white text-xs font-semibold transition cursor-pointer"
                      >
                        + Thêm URL
                      </button>
                    </div>

                    {formData.hinh_anh_phu.length === 0 ? (
                      <p className="text-xs text-ink-muted">
                        Chưa có ảnh phụ. Bấm &ldquo;+ Thêm ảnh&rdquo; để thêm
                        ảnh và chú thích hiển thị trên gallery.
                      </p>
                    ) : (
                      <div className="space-y-2.5 max-h-56 overflow-y-auto pr-1">
                        {formData.hinh_anh_phu.map((item, idx) => (
                          <div
                            key={idx}
                            className="p-2.5 rounded-xl bg-surface-soft border border-slate-100 space-y-1.5"
                          >
                            <div className="flex items-center gap-2">
                              <input
                                type="text"
                                placeholder="Đường dẫn ảnh (URL)"
                                value={item.duong_dan}
                                onChange={(e) => {
                                  const next = [...formData.hinh_anh_phu];
                                  next[idx] = {
                                    ...next[idx],
                                    duong_dan: e.target.value,
                                  };
                                  setFormData({
                                    ...formData,
                                    hinh_anh_phu: next,
                                  });
                                }}
                                className="flex-1 px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg text-xs text-ink focus:outline-none focus:ring-2 focus:ring-brand/20"
                              />
                              <button
                                type="button"
                                onClick={() =>
                                  setFormData((prev) => ({
                                    ...prev,
                                    hinh_anh_phu: prev.hinh_anh_phu.filter(
                                      (_, i) => i !== idx,
                                    ),
                                  }))
                                }
                                className="px-2 py-1.5 rounded-lg text-danger hover:bg-red-50 text-xs font-semibold cursor-pointer"
                              >
                                Xóa
                              </button>
                            </div>
                            <input
                              type="text"
                              placeholder="Nhập mô tả ngắn hiển thị trên ảnh"
                              value={item.mo_ta || ""}
                              onChange={(e) => {
                                const next = [...formData.hinh_anh_phu];
                                next[idx] = {
                                  ...next[idx],
                                  mo_ta: e.target.value,
                                };
                                setFormData({
                                  ...formData,
                                  hinh_anh_phu: next,
                                });
                              }}
                              className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg text-xs text-ink focus:outline-none focus:ring-2 focus:ring-brand/20"
                            />
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Featured Toggle Card (UI_28) */}
                  <div className="flex items-center justify-between gap-3 p-4 bg-surface-soft border border-slate-200/70 rounded-2xl">
                    <div className="flex items-start gap-3">
                      <div className="w-9 h-9 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
                        <Star className="w-4 h-4 fill-current" />
                      </div>
                      <div>
                        <p className="text-xs sm:text-sm font-bold text-ink">
                          Địa điểm nổi bật trên trang chủ
                        </p>
                        <p className="text-[11px] text-ink-muted mt-0.5">
                          Ưu tiên xuất hiện trong mục Khám phá và gợi ý AI.
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setFormData({ ...formData, noi_bat: !formData.noi_bat })
                      }
                      className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors cursor-pointer shrink-0 ${
                        formData.noi_bat ? "bg-brand" : "bg-slate-300"
                      }`}
                    >
                      <span
                        className={`inline-block h-5 w-5 transform rounded-full bg-white shadow-xs transition-transform ${
                          formData.noi_bat
                            ? "translate-x-5.5"
                            : "translate-x-0.5"
                        }`}
                      />
                    </button>
                  </div>
                </div>
              </div>

              {/* Actions (UI_28 Footer) */}
              <div className="pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
                <span className="inline-flex items-center gap-1.5 text-[11px] text-ink-muted">
                  <ShieldCheck className="w-4 h-4 text-brand" />
                  <span>
                    Dữ liệu tuân thủ quy chuẩn biên tập bản đồ du lịch TripMate.
                  </span>
                </span>
                <div className="flex items-center gap-3 ml-auto">
                  <button
                    type="button"
                    onClick={() => setIsFormOpen(false)}
                    className="px-5 py-2.5 bg-surface-soft text-ink hover:bg-surface-muted rounded-full font-semibold text-sm transition-colors cursor-pointer"
                  >
                    Hủy bỏ
                  </button>
                  <button
                    type="submit"
                    disabled={actionLoading}
                    className="px-6 py-2.5 bg-brand hover:bg-brand-hover text-white font-semibold rounded-full text-sm shadow-sm transition-all disabled:opacity-50 flex items-center gap-2 cursor-pointer"
                  >
                    {actionLoading && (
                      <RefreshCw className="w-4 h-4 animate-spin" />
                    )}
                    <span>{isEditing ? "Lưu thay đổi" : "Tạo địa điểm"}</span>
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Ghim Tọa Độ Trên Bản Đồ (UI_28) */}
      {showMapPicker && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="bg-white rounded-3xl max-w-2xl w-full overflow-hidden shadow-2xl border border-slate-100">
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
              <div>
                <h4 className="text-base font-bold text-ink">
                  Chọn vị trí địa điểm trên bản đồ
                </h4>
                <p className="text-xs text-ink-muted">
                  Nhấn vào bất kỳ điểm nào trên bản đồ để cập nhật Vĩ độ &amp;
                  Kinh độ.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowMapPicker(false)}
                className="w-8 h-8 rounded-full bg-surface-soft hover:bg-surface-muted flex items-center justify-center text-slate-500 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="h-96 w-full relative">
              <MapContainer
                center={[
                  Number(formData.vi_do) || 16.0544,
                  Number(formData.kinh_do) || 108.2022,
                ]}
                zoom={12}
                className="w-full h-full z-0"
              >
                <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
                <LocationPickerEvents
                  onPick={(lat, lng) => {
                    setFormData((prev) => ({
                      ...prev,
                      vi_do: Number(lat.toFixed(6)),
                      kinh_do: Number(lng.toFixed(6)),
                    }));
                  }}
                />
                {formData.vi_do !== "" && formData.kinh_do !== "" && (
                  <Marker
                    position={[
                      Number(formData.vi_do),
                      Number(formData.kinh_do),
                    ]}
                    icon={mapPinIcon}
                  />
                )}
              </MapContainer>
            </div>
            <div className="px-5 py-3.5 border-t border-slate-100 flex items-center justify-between gap-3 bg-surface">
              <span className="text-xs font-mono text-ink-muted">
                Vĩ độ:{" "}
                <strong className="text-ink">{formData.vi_do || "--"}</strong> •
                Kinh độ:{" "}
                <strong className="text-ink">{formData.kinh_do || "--"}</strong>
              </span>
              <button
                type="button"
                onClick={() => setShowMapPicker(false)}
                className="px-5 py-2 rounded-full bg-brand hover:bg-brand-hover text-white text-xs font-bold cursor-pointer"
              >
                Xác nhận vị trí
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Xác nhận xóa */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 border border-slate-200 shadow-2xl animate-fadeIn space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-rose-100 text-rose-600 flex items-center justify-center mx-auto">
              <Trash2 className="w-6 h-6" />
            </div>
            <div className="text-center">
              <h3 className="text-lg font-bold text-slate-900">
                Xác nhận xóa Địa điểm
              </h3>
              <p className="text-sm text-slate-500 mt-1">
                Bạn có chắc chắn muốn chuyển địa điểm{" "}
                <strong className="text-slate-800">
                  "{deleteTarget.ten_dia_diem}"
                </strong>{" "}
                vào thùng rác?
              </p>
              <p className="text-xs text-slate-400 mt-2">
                Địa điểm sẽ được ẩn khỏi người dùng nhưng dữ liệu lịch trình cũ
                vẫn được bảo toàn nguyên vẹn.
              </p>
            </div>
            <div className="flex gap-3 pt-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="flex-1 py-2.5 text-slate-600 hover:bg-slate-100 rounded-xl font-medium text-sm transition-colors"
              >
                Hủy bỏ
              </button>
              <button
                type="button"
                disabled={actionLoading}
                onClick={handleConfirmDelete}
                className="flex-1 py-2.5 bg-rose-600 hover:bg-rose-700 text-white font-semibold rounded-xl text-sm shadow-sm transition-colors disabled:opacity-50"
              >
                {actionLoading ? "Đang xóa..." : "Đồng ý xóa"}
              </button>
            </div>
          </div>
        </div>
      )}
      {/* Modal Nhập Hàng Loạt Địa Điểm (.CSV / .JSON) */}
      {isImportOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs overflow-y-auto">
          <div className="bg-white rounded-3xl max-w-4xl w-full border border-slate-100 shadow-2xl overflow-hidden my-8 animate-fadeIn">
            <div className="px-6 py-5 border-b border-slate-100 flex items-center justify-between bg-surface">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-brand/10 text-brand flex items-center justify-center">
                  <Upload className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-ink">
                    Nhập hàng loạt địa điểm từ Excel (.XLSX / .CSV / .JSON)
                  </h3>
                  <p className="text-xs text-ink-muted">
                    Tải file Excel mẫu .XLSX (có sẵn Dropdown Tỉnh &amp; Nổi bật
                    + Sheet Tham khảo), điền dữ liệu rồi tải lên.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsImportOpen(false)}
                className="p-2 rounded-full text-slate-400 hover:bg-slate-100 hover:text-slate-600 transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-5 max-h-[75vh] overflow-y-auto">
              {/* Bước 1 & 2: Tải mẫu + Chọn file + Chế độ trùng */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="p-4 rounded-2xl bg-surface-soft border border-slate-100 space-y-3">
                  <p className="text-xs font-bold uppercase tracking-wider text-brand">
                    Bước 1: Tải file mẫu &amp; chọn file (.XLSX / .CSV / .JSON)
                  </p>
                  <div className="flex flex-wrap items-center gap-2.5">
                    <button
                      type="button"
                      onClick={handleDownloadExcelTemplate}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-slate-200 hover:border-brand text-xs font-bold text-ink transition cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5 text-brand" />
                      <span>Tải file mẫu .XLSX</span>
                    </button>

                    <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-brand hover:bg-brand-hover text-white text-xs font-bold transition cursor-pointer">
                      <Upload className="w-3.5 h-3.5" />
                      <span>
                        {importFileName
                          ? "Chọn file khác"
                          : "Chọn file tải lên"}
                      </span>
                      <input
                        type="file"
                        accept=".xlsx,.xls,.csv,.json,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv,application/json"
                        onChange={handleImportFileChange}
                        className="hidden"
                      />
                    </label>
                  </div>
                  {importFileName && (
                    <p className="text-xs text-ink-muted truncate">
                      File đã chọn:{" "}
                      <strong className="text-ink">{importFileName}</strong> (
                      {importItems.length} dòng)
                    </p>
                  )}
                </div>

                <div className="p-4 rounded-2xl bg-surface-soft border border-slate-100 space-y-2.5">
                  <p className="text-xs font-bold uppercase tracking-wider text-brand">
                    Bước 2: Xử lý khi trùng Tên + Tỉnh
                  </p>
                  <div className="space-y-2">
                    <label className="flex items-center gap-2 text-xs font-medium text-ink cursor-pointer">
                      <input
                        type="radio"
                        name="importMode"
                        checked={importMode === "skip"}
                        onChange={() => handleImportModeChange("skip")}
                        className="accent-brand"
                      />
                      <span>Bỏ qua dòng đã tồn tại (chỉ thêm mới)</span>
                    </label>
                    <label className="flex items-center gap-2 text-xs font-medium text-ink cursor-pointer">
                      <input
                        type="radio"
                        name="importMode"
                        checked={importMode === "update"}
                        onChange={() => handleImportModeChange("update")}
                        className="accent-brand"
                      />
                      <span>
                        Cập nhật đè thông tin &amp; hình ảnh nếu đã tồn tại
                      </span>
                    </label>
                  </div>
                </div>
              </div>

              {/* Bước 3: Kết quả kiểm tra (Preview) */}
              {importLoading && (
                <div className="py-8 text-center text-sm text-ink-muted">
                  Đang kiểm tra và xử lý dữ liệu...
                </div>
              )}

              {!importLoading && importPreview && (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
                    <span className="px-3 py-1 rounded-full bg-slate-100 text-ink">
                      Tổng: {importPreview.summary.total}
                    </span>
                    <span className="px-3 py-1 rounded-full bg-emerald-50 text-emerald-700">
                      Thêm mới: {importPreview.summary.create}
                    </span>
                    <span className="px-3 py-1 rounded-full bg-sky-50 text-sky-700">
                      Cập nhật: {importPreview.summary.update}
                    </span>
                    <span className="px-3 py-1 rounded-full bg-amber-50 text-amber-700">
                      Bỏ qua: {importPreview.summary.skip}
                    </span>
                    <span className="px-3 py-1 rounded-full bg-rose-50 text-rose-700">
                      Lỗi: {importPreview.summary.error}
                    </span>
                  </div>

                  <div className="border border-slate-200 rounded-2xl overflow-hidden max-h-72 overflow-y-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead className="bg-surface-soft text-ink-muted sticky top-0">
                        <tr>
                          <th className="py-2.5 px-3 font-semibold">Dòng</th>
                          <th className="py-2.5 px-3 font-semibold">
                            Tên địa điểm
                          </th>
                          <th className="py-2.5 px-3 font-semibold">
                            Tỉnh / Thành
                          </th>
                          <th className="py-2.5 px-3 font-semibold">
                            Trạng thái
                          </th>
                          <th className="py-2.5 px-3 font-semibold">
                            Chi tiết
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {importPreview.rows.map((r, i) => (
                          <tr key={i} className="hover:bg-slate-50/70">
                            <td className="py-2 px-3 text-ink-muted">
                              #{r.rowNumber}
                            </td>
                            <td className="py-2 px-3 font-semibold text-ink">
                              {r.ten_dia_diem}
                            </td>
                            <td className="py-2 px-3 text-ink-muted">
                              {r.tinh_thanh || "—"}
                            </td>
                            <td className="py-2 px-3">
                              <span
                                className={`inline-block px-2 py-0.5 rounded-full text-[11px] font-bold ${
                                  r.status === "create"
                                    ? "bg-emerald-50 text-emerald-700"
                                    : r.status === "update"
                                      ? "bg-sky-50 text-sky-700"
                                      : r.status === "skip"
                                        ? "bg-amber-50 text-amber-700"
                                        : "bg-rose-50 text-rose-700"
                                }`}
                              >
                                {r.status === "create"
                                  ? "Thêm mới"
                                  : r.status === "update"
                                    ? "Cập nhật"
                                    : r.status === "skip"
                                      ? "Bỏ qua"
                                      : "Lỗi"}
                              </span>
                            </td>
                            <td className="py-2 px-3 text-ink-muted">
                              {r.message}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>

            <div className="px-6 py-4 bg-surface-soft border-t border-slate-100 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setIsImportOpen(false)}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-200/70 transition cursor-pointer"
              >
                Đóng
              </button>
              <button
                type="button"
                disabled={
                  importLoading ||
                  !importPreview ||
                  importPreview.summary.create +
                    importPreview.summary.update ===
                    0
                }
                onClick={handleConfirmImport}
                className="px-5 py-2 rounded-xl bg-brand hover:bg-brand-hover text-white text-xs font-bold shadow-sm transition cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {importLoading
                  ? "Đang nhập..."
                  : `Xác nhận nhập ${
                      importPreview
                        ? importPreview.summary.create +
                          importPreview.summary.update
                        : 0
                    } địa điểm`}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
