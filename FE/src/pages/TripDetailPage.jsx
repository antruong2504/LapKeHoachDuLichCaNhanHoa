import React, { useState, useEffect, useRef } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import {
  MapContainer,
  TileLayer,
  Marker,
  Popup,
  Polyline,
  useMap,
} from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { useAuth } from "../context/AuthContext";
import { tripService } from "../services/tripService";
import DeleteTripModal from "../components/DeleteTripModal";
import ConfirmModal from "../components/ConfirmModal";
import { toast } from "../utils/toast";
import { destinationService } from "../services/destinationService";
import mapService from "../services/mapService";
import {
  Calendar,
  MapPin,
  Clock,
  DollarSign,
  Users,
  Trash2,
  Edit3,
  Check,
  X,
  Sparkles,
  Compass,
  AlertTriangle,
  CheckCircle2,
  ShieldAlert,
  ArrowLeft,
  Navigation,
  Sun,
  Sunset,
  Moon,
  Info,
  CloudSun,
  Car,
  Lightbulb,
  Route,
  ExternalLink,
  Lock,
  ChevronLeft,
  ChevronRight,
  Maximize2,
  Plus,
  Search,
  ArrowUp,
  ArrowDown,
} from "lucide-react";

function DetailMapAutoBounds({ points }) {
  const map = useMap();
  useEffect(() => {
    if (points.length > 0) {
      const bounds = L.latLngBounds(points.map((p) => [p.lat, p.lng]));
      map.fitBounds(bounds, { padding: [32, 32], maxZoom: 14 });
    }
  }, [points, map]);
  return null;
}

const createDetailPinIcon = (num) =>
  L.divIcon({
    className: "custom-detail-pin",
    html: `<div style="width:28px;height:28px;border-radius:9999px;background:#006b5f;color:#fff;font-weight:700;font-size:12px;display:flex;align-items:center;justify-content:center;border:2px solid #fff;box-shadow:0 4px 10px rgba(0,0,0,0.25);">${num}</div>`,
    iconSize: [28, 28],
    iconAnchor: [14, 14],
  });

export default function TripDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const detailDayTabsRef = useRef(null);
  const placesCacheRef = useRef({});
  const [showExpandedMap, setShowExpandedMap] = useState(false);

  // Modal thêm chặng mới vào ngày của lịch trình đã lưu
  const [showAddStopModal, setShowAddStopModal] = useState(false);
  const [addStopTab, setAddStopTab] = useState("db"); // 'db' | 'custom'
  const [availablePlaces, setAvailablePlaces] = useState([]);
  const [provincesList, setProvincesList] = useState([]);
  const [modalProvinceId, setModalProvinceId] = useState("all");
  const [loadingPlaces, setLoadingPlaces] = useState(false);
  const [placeSearchKeyword, setPlaceSearchKeyword] = useState("");
  const [addingStop, setAddingStop] = useState(false);
  const [customStopForm, setCustomStopForm] = useState({
    ten_dia_diem_luu: "",
    dia_chi_luu: "",
    buoi: "chieu",
    thoi_gian_du_kien: "14:00 - 16:00",
    chi_phi_uoc_tinh: 0,
    ghi_chu: "",
  });

  const [trip, setTrip] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Tab ngày đang xem
  const [activeDayIndex, setActiveDayIndex] = useState(0);

  // Chế độ chỉnh sửa thông tin (In-place edit với Optimistic Locking)
  const [isEditing, setIsEditing] = useState(false);
  const [editForm, setEditForm] = useState({
    ten_lich_trinh: "",
    ngan_sach_du_kien: 0,
    so_nguoi: 1,
    so_thich: "",
  });
  const [isSaving, setIsSaving] = useState(false);
  const [conflictError, setConflictError] = useState("");

  // Modal Xóa màu đỏ (UI_22)
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  // Chỉnh sửa tiêu đề ngày & từng chặng chi tiết
  const [editingDayId, setEditingDayId] = useState(null);
  const [dayTitleInput, setDayTitleInput] = useState("");
  const [isSavingDay, setIsSavingDay] = useState(false);

  const [editingStopId, setEditingStopId] = useState(null);
  const [stopEditForm, setStopEditForm] = useState({
    buoi: "sang",
    thoi_gian_du_kien: "",
    phuong_tien_di_chuyen: "",
    thoi_gian_di_chuyen_phut: 0,
    khoang_cach_km: 0,
    chi_phi_uoc_tinh: 0,
    ghi_chu: "",
    luu_y: "",
    dia_chi_luu: "",
  });
  const [isSavingStop, setIsSavingStop] = useState(false);
  const [osrmPositions, setOsrmPositions] = useState([]);

  useEffect(() => {
    const day = trip?.ngays?.[activeDayIndex];
    const pts = (day?.chi_tiets || [])
      .map((s) => ({
        ten_dia_diem: s.ten_dia_diem_luu,
        vi_do: Number(s.vi_do_luu),
        kinh_do: Number(s.kinh_do_luu),
      }))
      .filter(
        (p) =>
          Number.isFinite(p.vi_do) &&
          Number.isFinite(p.kinh_do) &&
          p.vi_do !== 0 &&
          p.kinh_do !== 0,
      );

    if (pts.length < 2) {
      setOsrmPositions([]);
      return;
    }

    let cancelled = false;
    mapService
      .calculateRoute({ danh_sach_dia_diem: pts })
      .then((res) => {
        if (cancelled) return;
        const coords = res?.data?.geometry?.coordinates;
        if (Array.isArray(coords) && coords.length >= 2) {
          setOsrmPositions(coords.map((c) => [c[1], c[0]]));
        } else {
          setOsrmPositions([]);
        }
      })
      .catch(() => {
        if (!cancelled) setOsrmPositions([]);
      });

    return () => {
      cancelled = true;
    };
  }, [trip, activeDayIndex]);

  // Tải chi tiết lịch trình (PB09 - UI_21)
  const fetchTripDetail = async () => {
    setLoading(true);
    setError("");
    setConflictError("");
    try {
      const res = await tripService.getTripById(id);
      if (res.success && res.data) {
        setTrip(res.data);
        setEditForm({
          ten_lich_trinh: res.data.ten_lich_trinh || "",
          ngan_sach_du_kien: res.data.ngan_sach_du_kien || 0,
          so_nguoi: res.data.so_nguoi || 1,
          so_thich: res.data.so_thich || "",
        });
      } else {
        throw new Error(res.message || "Không tìm thấy lịch trình");
      }
    } catch (err) {
      setError(err.message || "Không thể tải chi tiết lịch trình");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!user) {
      navigate("/login");
      return;
    }
    fetchTripDetail();
  }, [id, user]);

  // Xử lý lưu chỉnh sửa với Khóa lạc quan (Optimistic Locking)
  const handleSaveEdit = async (e) => {
    e.preventDefault();
    setConflictError("");
    setIsSaving(true);

    try {
      const payload = {
        ten_lich_trinh: editForm.ten_lich_trinh.trim(),
        ngan_sach_du_kien: Number(editForm.ngan_sach_du_kien) || 0,
        so_nguoi: Number(editForm.so_nguoi) || 1,
        so_thich: editForm.so_thich || "",
        phien_ban: trip.phien_ban, // Gửi phiên bản hiện tại để kiểm tra khóa lạc quan
      };

      const res = await tripService.updateTrip(id, payload);
      if (res.success && res.data) {
        setTrip(res.data);
        setIsEditing(false);
      } else {
        throw new Error(res.message || "Cập nhật lịch trình thất bại");
      }
    } catch (err) {
      if (
        err.response?.status === 409 ||
        err.message?.includes("phiên khác") ||
        err.message?.includes("xung đột")
      ) {
        setConflictError(
          "⚠️ Xung đột phiên làm việc: Lịch trình này vừa được cập nhật bởi một phiên khác. Vui lòng tải lại trang để lấy dữ liệu mới nhất.",
        );
      } else {
        toast.error(err.message || "Có lỗi xảy ra khi lưu thay đổi.");
      }
    } finally {
      setIsSaving(false);
    }
  };

  const handleSaveDayTitle = async (dayId) => {
    setIsSavingDay(true);
    try {
      const res = await tripService.updateTripDay(id, dayId, {
        ghi_chu: dayTitleInput,
      });
      if (res.success && res.data) {
        setTrip(res.data);
        setEditingDayId(null);
      }
    } catch (err) {
      toast.error(err.message || "Không thể cập nhật tiêu đề ngày");
    } finally {
      setIsSavingDay(false);
    }
  };

  const handleStartEditStop = (stop) => {
    setEditingStopId(stop.id);
    setStopEditForm({
      buoi: stop.buoi || "sang",
      thoi_gian_du_kien: stop.thoi_gian_du_kien || "",
      phuong_tien_di_chuyen: stop.phuong_tien_di_chuyen || "",
      thoi_gian_di_chuyen_phut: stop.thoi_gian_di_chuyen_phut || 0,
      khoang_cach_km: stop.khoang_cach_km || 0,
      chi_phi_uoc_tinh: stop.chi_phi_uoc_tinh || 0,
      ghi_chu: stop.ghi_chu || "",
      luu_y: stop.luu_y || "",
      dia_chi_luu: stop.dia_chi_luu || "",
    });
  };

  const handleSaveStop = async (stopId) => {
    setIsSavingStop(true);
    try {
      const res = await tripService.updateTripStop(id, stopId, stopEditForm);
      if (res.success && res.data) {
        setTrip(res.data);
        setEditingStopId(null);
      }
    } catch (err) {
      toast.error(err.message || "Không thể cập nhật chặng tham quan");
    } finally {
      setIsSavingStop(false);
    }
  };

  const handleDeleteStop = async (stopId) => {
    if (!trip || !currentDay) return;
    if ((currentDay.chi_tiets?.length || 0) <= 1) {
      toast.error("Mỗi ngày phải có ít nhất 1 chặng tham quan.");
      return;
    }
    const prevTrip = trip;
    // Optimistic UI: xóa ngay lập tức trên giao diện
    setTrip((prev) => {
      if (!prev) return prev;
      const nextNgays = prev.ngays.map((d) =>
        d.id === currentDay.id
          ? {
              ...d,
              chi_tiets: d.chi_tiets
                .filter((s) => s.id !== stopId)
                .map((s, idx) => ({ ...s, thu_tu: idx + 1 })),
            }
          : d,
      );
      const nextCost = nextNgays.reduce(
        (sum, d) =>
          sum +
          (d.chi_tiets || []).reduce(
            (s2, c) => s2 + Number(c.chi_phi_uoc_tinh || 0),
            0,
          ),
        0,
      );
      return { ...prev, ngays: nextNgays, tong_chi_phi_uoc_tinh: nextCost };
    });

    try {
      const res = await tripService.deleteTripStop(id, stopId);
      if (res.success && res.data) {
        setTrip(res.data);
      }
    } catch (err) {
      setTrip(prevTrip);
      toast.error(err.message || "Không thể xóa chặng tham quan");
    }
  };

  // Xử lý xóa lịch trình (UI_22)
  const handleConfirmDelete = async () => {
    setIsDeleting(true);
    try {
      const res = await tripService.deleteTrip(id);
      if (res.success) {
        navigate("/my-trips");
      } else {
        throw new Error(res.message || "Xóa lịch trình thất bại");
      }
    } catch (err) {
      toast.error(err.message || "Có lỗi xảy ra khi xóa lịch trình.");
      setIsDeleting(false);
    }
  };

  const loadPlacesForModal = async (provId) => {
    const cacheKey = provId || "all";
    if (placesCacheRef.current[cacheKey]) {
      setAvailablePlaces(placesCacheRef.current[cacheKey]);
      return;
    }
    setLoadingPlaces(true);
    try {
      const params = { limit: 80 };
      if (provId && provId !== "all") params.tinh_thanh_id = provId;
      const res = await destinationService.getDestinations(params);
      const list = Array.isArray(res.data?.danh_sach || res.data)
        ? res.data?.danh_sach || res.data
        : [];
      placesCacheRef.current[cacheKey] = list;
      setAvailablePlaces(list);
    } catch (_) {
    } finally {
      setLoadingPlaces(false);
    }
  };

  const handleOpenAddStopModal = async () => {
    setPlaceSearchKeyword("");
    setAddStopTab("db");
    setModalProvinceId("all");
    setCustomStopForm({
      ten_dia_diem_luu: "",
      dia_chi_luu: "",
      buoi: "chieu",
      thoi_gian_du_kien: "14:00 - 16:00",
      chi_phi_uoc_tinh: 0,
      ghi_chu: "",
    });
    setShowAddStopModal(true);

    if (provincesList.length === 0) {
      try {
        const pRes = await destinationService.getProvinces();
        const pList = pRes.data || pRes;
        if (Array.isArray(pList)) setProvincesList(pList);
      } catch (_) {}
    }
    await loadPlacesForModal("all");
  };

  const handleAddTripDay = async () => {
    try {
      const res = await tripService.addTripDay(trip.id);
      if (res.success && res.data) {
        setTrip(res.data);
        setActiveDayIndex((res.data.ngays?.length || 1) - 1);
      }
    } catch (err) {
      toast.error(err.message || "Không thể thêm ngày mới.");
    }
  };

  const [deletingDayId, setDeletingDayId] = useState(null);
  const [isDeletingDay, setIsDeletingDay] = useState(false);

  const handleDeleteTripDay = (dayId) => {
    if ((trip?.ngays?.length || 0) <= 1) return;
    setDeletingDayId(dayId);
  };

  const handleConfirmDeleteTripDay = async () => {
    if (!deletingDayId) return;
    setIsDeletingDay(true);
    try {
      const res = await tripService.deleteTripDay(trip.id, deletingDayId);
      if (res.success && res.data) {
        setTrip(res.data);
        setActiveDayIndex((prev) =>
          Math.max(0, Math.min(prev, (res.data.ngays?.length || 1) - 1)),
        );
        setDeletingDayId(null);
        toast.success("Đã xóa ngày khỏi lịch trình.");
      }
    } catch (err) {
      toast.error(err.message || "Không thể xóa ngày này.");
    } finally {
      setIsDeletingDay(false);
    }
  };

  const handleMoveDetailStop = async (stopIndex, delta) => {
    const stops = currentDay?.chi_tiets || [];
    const targetIndex = stopIndex + delta;
    if (targetIndex < 0 || targetIndex >= stops.length) return;
    const prevTrip = trip;
    const reordered = [...stops];
    const [moved] = reordered.splice(stopIndex, 1);
    reordered.splice(targetIndex, 0, moved);

    // Optimistic UI: cập nhật thứ tự ngay lập tức
    setTrip((prev) => ({
      ...prev,
      ngays: prev.ngays.map((d) =>
        d.id === currentDay.id
          ? {
              ...d,
              chi_tiets: reordered.map((s, idx) => ({ ...s, thu_tu: idx + 1 })),
            }
          : d,
      ),
    }));

    try {
      const res = await tripService.reorderTripStops(
        trip.id,
        currentDay.id,
        reordered.map((s) => s.id),
      );
      if (res.success && res.data) {
        setTrip(res.data);
      }
    } catch (err) {
      setTrip(prevTrip);
      toast.error(err.message || "Không thể đổi thứ tự chặng.");
    }
  };

  const handleAddDbStop = async (place) => {
    if (!currentDay || addingStop) return;
    setAddingStop(true);
    try {
      const res = await tripService.addTripStop(trip.id, currentDay.id, {
        dia_diem_id: place.id,
        buoi: "chieu",
        thoi_gian_du_kien: "14:00 - 16:00",
      });
      if (res.success && res.data) {
        setTrip(res.data);
        setShowAddStopModal(false);
      }
    } catch (err) {
      toast.error(err.message || "Không thể thêm địa điểm vào ngày này.");
    } finally {
      setAddingStop(false);
    }
  };

  const handleAddCustomStop = async (e) => {
    e.preventDefault();
    if (!currentDay || !customStopForm.ten_dia_diem_luu.trim() || addingStop)
      return;
    setAddingStop(true);
    try {
      const res = await tripService.addTripStop(
        trip.id,
        currentDay.id,
        customStopForm,
      );
      if (res.success && res.data) {
        setTrip(res.data);
        setShowAddStopModal(false);
      }
    } catch (err) {
      toast.error(err.message || "Không thể thêm điểm tự do.");
    } finally {
      setAddingStop(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-content bg-surface flex items-center justify-center py-20">
        <div className="text-center">
          <div className="w-10 h-10 border-4 border-brand border-t-transparent rounded-full animate-spin mx-auto mb-3" />
          <p className="text-sm font-semibold text-ink-muted">
            Đang tải chi tiết chuyến đi...
          </p>
        </div>
      </div>
    );
  }

  if (error || !trip) {
    return (
      <div className="min-h-content bg-surface py-16 px-4">
        <div className="max-w-md mx-auto text-center bg-white p-8 rounded-3xl border border-slate-100 shadow-sm">
          <AlertTriangle className="w-12 h-12 text-red-500 mx-auto mb-3" />
          <h2 className="text-lg font-bold text-ink mb-1">
            Không thể mở lịch trình
          </h2>
          <p className="text-xs text-ink-muted mb-6">
            {error || "Lịch trình không tồn tại hoặc đã bị xóa."}
          </p>
          <Link
            to="/my-trips"
            className="px-6 py-2.5 rounded-full bg-brand text-white text-xs font-bold hover:bg-brand-hover transition"
          >
            Quay lại danh sách
          </Link>
        </div>
      </div>
    );
  }

  const isAi = trip.nguon_tao === "ai";
  const currentDay = trip.ngays?.[activeDayIndex];
  const budget = Number(trip.ngan_sach_du_kien) || 0;
  const estimatedCost = Number(trip.tong_chi_phi_uoc_tinh) || 0;
  const isOverBudget = budget > 0 && estimatedCost > budget;

  return (
    <div className="min-h-screen bg-surface py-8 px-4 sm:px-6 lg:px-8">
      <div className="max-w-6xl mx-auto">
        {/* Navigation Breadcrumb */}
        <div className="flex items-center justify-between mb-6">
          <Link
            to="/my-trips"
            className="inline-flex items-center gap-1.5 text-xs font-bold text-ink-muted hover:text-brand transition"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Về danh sách chuyến đi của tôi</span>
          </Link>

          {/* Quick Route Link */}
          <Link
            to="/map"
            className="inline-flex items-center gap-1.5 text-xs font-bold text-brand hover:text-brand-hover bg-surface-soft hover:bg-brand/10 px-3.5 py-1.5 rounded-full border border-brand/20 transition"
          >
            <Navigation className="w-3.5 h-3.5" />
            <span>Mở trên bản đồ & Lộ trình</span>
          </Link>
        </div>

        {/* Xung đột Optimistic Locking Alert */}
        {conflictError && (
          <div className="mb-6 p-4 rounded-2xl bg-amber-50 border border-amber-300 text-amber-900 text-sm flex items-center justify-between gap-3 shadow-sm">
            <div className="flex items-center gap-2.5">
              <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0" />
              <p className="font-medium text-xs sm:text-sm">{conflictError}</p>
            </div>
            <button
              onClick={fetchTripDetail}
              className="px-3.5 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold transition shrink-0"
            >
              Tải lại trang
            </button>
          </div>
        )}

        {/* ======================================================== */}
        {/* BANNER TỔNG QUAN LỊCH TRÌNH (UI_21) */}
        {/* ======================================================== */}
        <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-6 sm:p-8 mb-8">
          <div className="flex flex-col md:flex-row md:items-start justify-between gap-4 pb-6 border-b border-slate-100">
            <div className="flex-1">
              <div className="flex flex-wrap items-center gap-2 mb-2">
                <span
                  className={`px-3 py-1 rounded-full text-xs font-bold flex items-center gap-1.5 ${
                    isAi
                      ? "bg-amber-100 text-amber-800"
                      : "bg-surface-soft text-brand"
                  }`}
                >
                  {isAi ? (
                    <Sparkles className="w-3.5 h-3.5 text-amber-600" />
                  ) : (
                    <Compass className="w-3.5 h-3.5 text-brand" />
                  )}
                  <span>
                    {isAi ? "Được tạo bởi Gemini AI" : "Tự tạo thủ công"}
                  </span>
                </span>

                <span className="px-2.5 py-1 rounded-lg bg-surface-soft text-ink-muted text-xs font-bold border border-slate-200">
                  Phiên bản: v{trip.phien_ban || 1}
                </span>

                {trip.nhoms?.length > 0 && (
                  <Link
                    to="/chat"
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-surface-tint hover:bg-surface-muted text-brand text-xs font-bold transition"
                  >
                    <Users className="w-3.5 h-3.5" />
                    <span>Lịch trình nhóm: {trip.nhoms[0].ten_nhom}</span>
                  </Link>
                )}

                <span className="text-xs text-slate-400">
                  Mã chuyến đi: #{trip.id}
                </span>
              </div>

              {!isEditing ? (
                <h1 className="text-2xl sm:text-3xl font-black text-ink tracking-tight">
                  {trip.ten_lich_trinh || "Lịch trình du lịch"}
                </h1>
              ) : (
                <div className="mt-2">
                  <label className="block text-xs font-bold uppercase text-ink-muted mb-1">
                    Tên lịch trình
                  </label>
                  <input
                    type="text"
                    value={editForm.ten_lich_trinh}
                    onChange={(e) =>
                      setEditForm({
                        ...editForm,
                        ten_lich_trinh: e.target.value,
                      })
                    }
                    className="w-full text-lg sm:text-xl font-bold px-3 py-2 bg-surface-soft border border-brand/40 rounded-xl text-ink focus:bg-white focus:outline-none"
                  />
                </div>
              )}

              <p className="text-xs sm:text-sm text-ink-muted flex flex-wrap items-center gap-2 mt-2">
                <MapPin className="w-4 h-4 text-brand shrink-0" />
                <span className="font-semibold text-ink">
                  {trip.ai_metadata?.ten_tinh_thanh ||
                    trip.tinh_thanh?.ten_tinh_thanh ||
                    "Việt Nam"}
                </span>
                <span>•</span>
                <Calendar className="w-4 h-4 text-slate-400 shrink-0" />
                <span>
                  {new Date(trip.ngay_bat_dau).toLocaleDateString("vi-VN")} →{" "}
                  {new Date(trip.ngay_ket_thuc).toLocaleDateString("vi-VN")}
                </span>
              </p>
              {trip.ai_metadata?.tom_tat_chuyen_di && (
                <p className="text-xs sm:text-sm text-slate-600 mt-2.5 max-w-3xl leading-relaxed">
                  {trip.ai_metadata.tom_tat_chuyen_di}
                </p>
              )}
            </div>

            {/* Top Action Buttons: Chỉnh sửa & Xóa */}
            <div className="flex items-center gap-2 self-start md:self-auto shrink-0">
              {!isEditing ? (
                <button
                  type="button"
                  onClick={() => setIsEditing(true)}
                  className="px-4 py-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 text-xs sm:text-sm font-semibold transition flex items-center gap-1.5"
                >
                  <Edit3 className="w-4 h-4" />
                  <span>Sửa thông tin</span>
                </button>
              ) : (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={isSaving}
                    onClick={() => {
                      setIsEditing(false);
                      setEditForm({
                        ten_lich_trinh: trip.ten_lich_trinh || "",
                        ngan_sach_du_kien: trip.ngan_sach_du_kien || 0,
                        so_nguoi: trip.so_nguoi || 1,
                        so_thich: trip.so_thich || "",
                      });
                    }}
                    className="p-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-100 transition"
                    title="Hủy bỏ"
                  >
                    <X className="w-4 h-4" />
                  </button>

                  <button
                    type="button"
                    disabled={isSaving}
                    onClick={handleSaveEdit}
                    className="px-4 py-2 rounded-full bg-brand hover:bg-brand-hover text-white text-xs sm:text-sm font-bold shadow-sm transition flex items-center gap-1.5 cursor-pointer"
                  >
                    <Check className="w-4 h-4" />
                    <span>{isSaving ? "Đang lưu..." : "Lưu thay đổi"}</span>
                  </button>
                </div>
              )}

              {(!user || trip.tai_khoan_id === user.id?.toString()) && (
                <button
                  type="button"
                  onClick={() => setShowDeleteModal(true)}
                  className="p-2 rounded-xl border border-red-200 text-red-600 hover:bg-red-50 transition"
                  title="Xóa lịch trình này"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>

          {/* Form chỉnh sửa inline nếu bật Edit mode */}
          {isEditing && (
            <div className="py-5 border-b border-slate-100 grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-bold text-ink-muted mb-1">
                  Ngân sách dự kiến (VNĐ)
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  placeholder="Nhập ngân sách"
                  value={
                    editForm.ngan_sach_du_kien !== "" &&
                    editForm.ngan_sach_du_kien !== null
                      ? Number(editForm.ngan_sach_du_kien).toLocaleString(
                          "vi-VN",
                        )
                      : ""
                  }
                  onChange={(e) => {
                    const raw = e.target.value.replace(/\D/g, "");
                    setEditForm({
                      ...editForm,
                      ngan_sach_du_kien: raw ? Number(raw) : 0,
                    });
                  }}
                  className="w-full px-3 py-1.5 text-xs bg-surface-soft border border-slate-200 rounded-lg text-ink font-semibold focus:outline-none focus:border-brand"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-ink-muted mb-1">
                  Số lượng người
                </label>
                <input
                  type="number"
                  min="1"
                  max="50"
                  value={editForm.so_nguoi}
                  onChange={(e) =>
                    setEditForm({
                      ...editForm,
                      so_nguoi: Number(e.target.value) || 1,
                    })
                  }
                  className="w-full px-3 py-1.5 text-xs bg-surface-soft border border-slate-200 rounded-lg text-ink font-semibold focus:outline-none focus:border-brand"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-ink-muted mb-1">
                  Ghi chú sở thích
                </label>
                <input
                  type="text"
                  value={editForm.so_thich}
                  onChange={(e) =>
                    setEditForm({ ...editForm, so_thich: e.target.value })
                  }
                  placeholder="Nhập sở thích hoặc ghi chú"
                  className="w-full px-3 py-1.5 text-xs bg-surface-soft border border-slate-200 rounded-lg text-ink focus:outline-none focus:border-brand"
                />
              </div>
              <div className="sm:col-span-3 flex items-center gap-2 text-[11px] text-slate-500 bg-slate-50 px-3 py-2 rounded-lg border border-slate-100">
                <Lock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                <span>
                  Ngày khởi hành/kết thúc và nguồn tạo được cố định. Các mục
                  tên, ngân sách, số người, sở thích, tiêu đề ngày và chi tiết
                  từng chặng đều có thể chỉnh sửa.
                </span>
              </div>
            </div>
          )}

          {/* Overview Stats */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mt-6">
            <div className="p-3.5 bg-slate-50 rounded-2xl border border-slate-100">
              <span className="text-xs text-slate-500 font-medium">
                Thời lượng & Quãng đường
              </span>
              <p className="text-sm font-bold text-slate-900 mt-0.5">
                {trip.ngays?.length || 1} ngày
                {trip.ai_metadata?.tong_quang_duong_km > 0
                  ? ` • ~${trip.ai_metadata.tong_quang_duong_km} km`
                  : ""}
              </p>
            </div>
            <div className="p-3.5 bg-slate-50 rounded-2xl border border-slate-100">
              <span className="text-xs text-slate-500 font-medium">
                Số người
              </span>
              <p className="text-sm font-bold text-slate-900 mt-0.5">
                {trip.so_nguoi || 1} người
              </p>
            </div>
            <div className="p-3.5 bg-slate-50 rounded-2xl border border-slate-100">
              <span className="text-xs text-slate-500 font-medium">
                Ngân sách
              </span>
              <p className="text-sm font-bold text-slate-900 mt-0.5">
                {budget > 0
                  ? `${budget.toLocaleString("vi-VN")} đ`
                  : "Chưa đặt"}
              </p>
            </div>
            <div className="p-3.5 bg-surface-soft rounded-2xl border border-slate-100">
              <span className="text-xs text-ink-muted font-medium">
                Tổng chi phí ước tính
              </span>
              <p className="text-sm font-black text-brand mt-0.5">
                {estimatedCost.toLocaleString("vi-VN")} đ
              </p>
            </div>
          </div>

          {trip.ai_metadata?.phan_bo_chi_phi && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-4">
              {[
                {
                  label: "Tham quan & Vé",
                  value: trip.ai_metadata.phan_bo_chi_phi.tham_quan,
                },
                {
                  label: "Ăn uống",
                  value: trip.ai_metadata.phan_bo_chi_phi.an_uong,
                },
                {
                  label: "Di chuyển",
                  value: trip.ai_metadata.phan_bo_chi_phi.di_chuyen,
                },
                {
                  label: "Lưu trú",
                  value: trip.ai_metadata.phan_bo_chi_phi.luu_tru,
                },
              ].map((item) => (
                <div
                  key={item.label}
                  className="px-3.5 py-2.5 rounded-xl bg-emerald-50/60 border border-emerald-100"
                >
                  <p className="text-[11px] font-medium text-emerald-800">
                    {item.label}
                  </p>
                  <p className="text-xs sm:text-sm font-bold text-emerald-900 mt-0.5">
                    ~{Number(item.value || 0).toLocaleString("vi-VN")} đ
                  </p>
                </div>
              ))}
            </div>
          )}

          {Array.isArray(trip.ai_metadata?.goi_y_chuan_bi) &&
            trip.ai_metadata.goi_y_chuan_bi.length > 0 && (
              <div className="mt-4 p-4 rounded-2xl bg-surface-soft border border-brand/15">
                <p className="text-xs font-bold text-brand uppercase tracking-wider flex items-center gap-1.5 mb-2">
                  <Lightbulb className="w-3.5 h-3.5 text-brand" />
                  Gợi ý chuẩn bị theo thời tiết & hành trình
                </p>
                <ul className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs text-ink">
                  {trip.ai_metadata.goi_y_chuan_bi.map((tip, idx) => (
                    <li key={idx} className="flex items-start gap-1.5">
                      <span className="text-brand font-bold">•</span>
                      <span>{tip}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

          {/* Cảnh báo vượt ngân sách */}
          {isOverBudget && (
            <div className="mt-5 p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-800 text-xs sm:text-sm flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
              <div>
                <span className="font-bold">Cảnh báo vượt ngân sách: </span>
                Chi phí ước tính ({estimatedCost.toLocaleString("vi-VN")} đ)
                đang cao hơn ngân sách dự kiến ({budget.toLocaleString("vi-VN")}{" "}
                đ).
              </div>
            </div>
          )}
        </div>

        {/* ======================================================== */}
        {/* DAY SELECTOR TABS & 2-COLUMN LAYOUT (STITCH UI_21) */}
        {/* ======================================================== */}
        <div className="space-y-6">
          {/* Day Tabs (Kéo ngang mượt + nút mũi tên 2 bên) */}
          <div className="flex items-center gap-2 pb-2">
            {(trip.ngays || []).length > 4 && (
              <button
                type="button"
                onClick={() =>
                  detailDayTabsRef.current?.scrollBy({
                    left: -240,
                    behavior: "smooth",
                  })
                }
                aria-label="Cuộn sang trái"
                className="w-8 h-8 rounded-full bg-white border border-slate-200 hover:border-brand/40 text-ink flex items-center justify-center shrink-0 transition cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
            )}

            <div
              ref={detailDayTabsRef}
              className="flex-1 flex items-center gap-2 overflow-x-auto pb-1 scroll-smooth"
            >
              {(trip.ngays || []).map((day, idx) => (
                <button
                  key={day.id}
                  type="button"
                  onClick={() => setActiveDayIndex(idx)}
                  className={`px-5 py-2.5 rounded-full text-xs sm:text-sm font-bold shrink-0 whitespace-nowrap transition flex items-center gap-2 cursor-pointer ${
                    activeDayIndex === idx
                      ? "bg-brand text-white shadow-sm"
                      : "bg-white text-ink-muted border border-slate-200 hover:bg-surface-soft"
                  }`}
                >
                  <Calendar className="w-4 h-4 shrink-0" />
                  <span>Ngày {day.thu_tu_ngay}</span>
                  <span
                    className={`text-[11px] px-1.5 py-0.5 rounded-full ${
                      activeDayIndex === idx
                        ? "bg-white/20 text-white"
                        : "bg-surface-soft text-ink"
                    }`}
                  >
                    {day.chi_tiets?.length || 0} chặng
                  </span>
                </button>
              ))}
            </div>

            {(trip.ngays || []).length > 4 && (
              <button
                type="button"
                onClick={() =>
                  detailDayTabsRef.current?.scrollBy({
                    left: 240,
                    behavior: "smooth",
                  })
                }
                aria-label="Cuộn sang phải"
                className="w-8 h-8 rounded-full bg-white border border-slate-200 hover:border-brand/40 text-ink flex items-center justify-center shrink-0 transition cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            )}

            <button
              type="button"
              onClick={handleAddTripDay}
              className="px-4 py-2.5 rounded-full bg-surface-soft hover:bg-slate-200/70 text-brand text-xs font-bold shrink-0 inline-flex items-center gap-1.5 transition cursor-pointer print:hidden"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Thêm ngày</span>
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Cột trái (8/12): Chi tiết các chặng trong ngày được chọn */}
            <div className="lg:col-span-8">
              {currentDay && (
                <div className="bg-white rounded-3xl border border-slate-100 shadow-sm p-6 sm:p-8">
                  <div className="pb-6 border-b border-slate-100">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="flex-1">
                        <span className="text-xs font-bold text-brand uppercase tracking-wider">
                          Kế hoạch Ngày {currentDay.thu_tu_ngay} •{" "}
                          {new Date(
                            currentDay.ngay_tham_quan,
                          ).toLocaleDateString("vi-VN")}
                        </span>
                        {editingDayId === currentDay.id ? (
                          <div className="flex items-center gap-2 mt-1.5">
                            <input
                              type="text"
                              value={dayTitleInput}
                              onChange={(e) => setDayTitleInput(e.target.value)}
                              className="flex-1 px-3 py-1.5 text-sm font-bold bg-surface-soft border border-brand/40 rounded-xl text-ink focus:bg-white focus:outline-none"
                            />
                            <button
                              type="button"
                              disabled={isSavingDay}
                              onClick={() => handleSaveDayTitle(currentDay.id)}
                              className="px-3.5 py-1.5 rounded-full bg-brand text-white text-xs font-bold hover:bg-brand-hover disabled:opacity-50 cursor-pointer"
                            >
                              {isSavingDay ? "Đang lưu..." : "Lưu"}
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingDayId(null)}
                              className="p-1.5 rounded-xl border border-slate-200 text-ink-muted hover:bg-surface-soft"
                            >
                              <X className="w-4 h-4" />
                            </button>
                          </div>
                        ) : (
                          <div className="flex items-center justify-between gap-2 mt-1">
                            <div className="flex items-center gap-2">
                              <h3 className="text-xl font-bold text-ink">
                                {currentDay.ghi_chu ||
                                  `Hành trình khám phá ${trip.tinh_thanh?.ten_tinh_thanh || ""}`}
                              </h3>
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingDayId(currentDay.id);
                                  setDayTitleInput(currentDay.ghi_chu || "");
                                }}
                                title="Sửa tiêu đề ngày"
                                className="p-1.5 rounded-lg text-slate-400 hover:text-brand hover:bg-surface-soft transition cursor-pointer"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                            {(trip.ngays?.length || 0) > 1 && (
                              <button
                                type="button"
                                onClick={() =>
                                  handleDeleteTripDay(currentDay.id)
                                }
                                className="px-3 py-1.5 rounded-full text-xs font-semibold text-red-600 hover:bg-red-50 transition shrink-0 cursor-pointer print:hidden"
                              >
                                Xóa ngày này
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 mt-2.5">
                      {currentDay.thoi_tiet && (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-50 border border-amber-200 text-amber-800 text-xs font-semibold">
                          <CloudSun className="w-3.5 h-3.5 text-amber-600" />
                          <span>
                            {currentDay.thoi_tiet.nhiet_do}°C •{" "}
                            {currentDay.thoi_tiet.mo_ta} • Ẩm{" "}
                            {currentDay.thoi_tiet.do_am}%
                          </span>
                        </span>
                      )}
                      {currentDay.tong_quang_duong_km > 0 && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-sky-50 border border-sky-200 text-sky-800 text-xs font-semibold">
                          <Route className="w-3.5 h-3.5 text-sky-600" />
                          <span>
                            ~{currentDay.tong_quang_duong_km} km trong ngày
                          </span>
                        </span>
                      )}
                      {currentDay.tong_chi_phi_ngay > 0 && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold">
                          <span>
                            Chi phí ngày: ~
                            {Number(
                              currentDay.tong_chi_phi_ngay,
                            ).toLocaleString("vi-VN")}{" "}
                            đ
                          </span>
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Danh sách các chặng dừng */}
                  <div className="mt-6 space-y-5">
                    {(currentDay.chi_tiets || []).length === 0 ? (
                      <div className="py-12 text-center text-slate-400 text-sm">
                        Ngày này chưa có điểm dừng nào.
                      </div>
                    ) : (
                      currentDay.chi_tiets.map((stop, sIdx) => {
                        const getBuoiBadge = (buoi) => {
                          if (buoi === "sang")
                            return {
                              label: "Buổi Sáng",
                              icon: (
                                <Sun className="w-3.5 h-3.5 text-amber-500" />
                              ),
                            };
                          if (buoi === "chieu")
                            return {
                              label: "Buổi Chiều",
                              icon: (
                                <Sunset className="w-3.5 h-3.5 text-orange-500" />
                              ),
                            };
                          return {
                            label: "Buổi Tối",
                            icon: (
                              <Moon className="w-3.5 h-3.5 text-indigo-500" />
                            ),
                          };
                        };
                        const buoiInfo = getBuoiBadge(stop.buoi);

                        return (
                          <div
                            key={stop.id}
                            className={`p-5 rounded-2xl border transition duration-200 ${
                              stop.dia_diem_da_xoa
                                ? "bg-amber-50/40 border-amber-300"
                                : "bg-surface-soft/50 border-slate-200 hover:bg-white hover:border-brand/30 hover:shadow-sm"
                            }`}
                          >
                            {/* ======================================================== */}
                            {/* CẢNH BÁO BẢO TOÀN SNAPSHOT KHI ĐỊA ĐIỂM GỐC BỊ xóa */}
                            {/* ======================================================== */}
                            {stop.dia_diem_da_xoa && (
                              <div className="mb-4 p-3 rounded-xl bg-amber-100/80 border border-amber-300 text-amber-900 text-xs flex items-start gap-2.5">
                                <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                                <div>
                                  <strong className="font-bold">
                                    Lưu ý địa điểm:{" "}
                                  </strong>
                                  Điểm tham quan này hiện đã tạm ngưng hoạt động
                                  hoặc được gỡ bỏ khỏi hệ thống. Thông tin trên
                                  lịch trình của bạn được bảo toàn nguyên vẹn từ
                                  bản sao lưu (Snapshot).
                                </div>
                              </div>
                            )}

                            <div className="flex flex-col sm:flex-row gap-5 items-start">
                              {/* Ảnh đại diện chặng (lấy từ địa điểm hoặc ảnh fallback) */}
                              <div className="w-full sm:w-40 h-28 rounded-xl overflow-hidden bg-slate-200 shrink-0">
                                <img
                                  src={
                                    stop.dia_diem?.anh_dai_dien ||
                                    stop.anh_dai_dien_luu ||
                                    "https://images.unsplash.com/photo-1507525428034-b723cf961d3e?w=500"
                                  }
                                  alt={stop.ten_dia_diem_luu}
                                  className="w-full h-full object-cover"
                                />
                              </div>

                              {/* Chi tiết chặng */}
                              <div className="flex-1 min-w-0">
                                <div className="flex flex-wrap items-center gap-2 mb-1.5">
                                  <span className="w-6 h-6 rounded-lg bg-brand text-white font-bold text-xs flex items-center justify-center">
                                    {sIdx + 1}
                                  </span>

                                  <span className="px-2.5 py-0.5 rounded-full bg-surface-soft text-brand text-xs font-bold flex items-center gap-1">
                                    {buoiInfo.icon}
                                    <span>{buoiInfo.label}</span>
                                  </span>

                                  <span className="text-xs text-slate-500 font-medium flex items-center gap-1">
                                    <Clock className="w-3.5 h-3.5 text-slate-400" />
                                    <span>
                                      {stop.thoi_gian_du_kien ||
                                        "Thời gian linh hoạt"}
                                    </span>
                                  </span>

                                  {stop.thoi_gian_di_chuyen_phut > 0 && (
                                    <span className="text-xs font-medium text-sky-700 bg-sky-50 px-2 py-0.5 rounded-md">
                                      Di chuyển ~
                                      {stop.thoi_gian_di_chuyen_phut >= 60
                                        ? `${Math.floor(stop.thoi_gian_di_chuyen_phut / 60)}g ${stop.thoi_gian_di_chuyen_phut % 60}p`
                                        : `${stop.thoi_gian_di_chuyen_phut} phút`}
                                      {stop.khoang_cach_km
                                        ? ` (${stop.khoang_cach_km} km)`
                                        : ""}
                                    </span>
                                  )}

                                  {stop.phuong_tien_di_chuyen && (
                                    <span className="text-xs font-medium text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded-md flex items-center gap-1">
                                      <Car className="w-3 h-3" />
                                      <span>{stop.phuong_tien_di_chuyen}</span>
                                    </span>
                                  )}

                                  {stop.chi_phi_uoc_tinh > 0 && (
                                    <span className="text-xs font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md">
                                      ~
                                      {Number(
                                        stop.chi_phi_uoc_tinh,
                                      ).toLocaleString("vi-VN")}{" "}
                                      đ
                                    </span>
                                  )}
                                </div>

                                <div className="flex items-start justify-between gap-2">
                                  <h4 className="text-base sm:text-lg font-bold text-slate-900 mb-1">
                                    {stop.ten_dia_diem_luu}
                                  </h4>
                                  <div className="flex items-center gap-1.5 shrink-0">
                                    {stop.vi_do_luu && stop.kinh_do_luu && (
                                      <a
                                        href={`https://www.google.com/maps/search/?api=1&query=${stop.vi_do_luu},${stop.kinh_do_luu}`}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="text-xs font-semibold text-brand hover:text-brand-hover inline-flex items-center gap-1 px-2 py-1 rounded-lg hover:bg-surface-soft"
                                      >
                                        <span>Bản đồ</span>
                                        <ExternalLink className="w-3 h-3" />
                                      </a>
                                    )}
                                    <button
                                      type="button"
                                      onClick={() =>
                                        editingStopId === stop.id
                                          ? setEditingStopId(null)
                                          : handleStartEditStop(stop)
                                      }
                                      className="text-xs font-semibold text-ink-muted hover:text-brand inline-flex items-center gap-1 px-2 py-1 rounded-lg hover:bg-surface-soft cursor-pointer"
                                    >
                                      <Edit3 className="w-3.5 h-3.5" />
                                      <span>
                                        {editingStopId === stop.id
                                          ? "Đóng"
                                          : "Sửa"}
                                      </span>
                                    </button>
                                    {(currentDay.chi_tiets?.length || 0) >
                                      1 && (
                                      <>
                                        <button
                                          type="button"
                                          disabled={sIdx === 0}
                                          onClick={() =>
                                            handleMoveDetailStop(sIdx, -1)
                                          }
                                          title="Đưa lên trước"
                                          className="p-1.5 rounded-lg text-slate-400 hover:text-brand hover:bg-surface-soft disabled:opacity-30 transition cursor-pointer"
                                        >
                                          <ArrowUp className="w-3.5 h-3.5" />
                                        </button>
                                        <button
                                          type="button"
                                          disabled={
                                            sIdx ===
                                            (currentDay.chi_tiets?.length ||
                                              1) -
                                              1
                                          }
                                          onClick={() =>
                                            handleMoveDetailStop(sIdx, 1)
                                          }
                                          title="Đưa xuống sau"
                                          className="p-1.5 rounded-lg text-slate-400 hover:text-brand hover:bg-surface-soft disabled:opacity-30 transition cursor-pointer"
                                        >
                                          <ArrowDown className="w-3.5 h-3.5" />
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() =>
                                            handleDeleteStop(stop.id)
                                          }
                                          title="Xóa chặng này"
                                          className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 transition cursor-pointer"
                                        >
                                          <Trash2 className="w-3.5 h-3.5" />
                                        </button>
                                      </>
                                    )}
                                  </div>
                                </div>

                                {stop.dia_chi_luu && (
                                  <p className="text-xs text-slate-500 flex items-center gap-1 mb-2">
                                    <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                                    <span className="truncate">
                                      {stop.dia_chi_luu}
                                    </span>
                                  </p>
                                )}

                                {editingStopId === stop.id ? (
                                  <div className="mt-3 p-4 rounded-2xl bg-white border border-brand/30 space-y-3">
                                    <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
                                      <Lock className="w-3 h-3 text-slate-400" />
                                      <span>
                                        Tên điểm đến
                                        {stop.dia_diem_id
                                          ? " & địa chỉ chuẩn CSDL"
                                          : ""}{" "}
                                        được giữ cố định; các thông tin bên dưới
                                        có thể chỉnh sửa tự do.
                                      </span>
                                    </div>

                                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                                      <div>
                                        <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                                          Buổi
                                        </label>
                                        <select
                                          value={stopEditForm.buoi}
                                          onChange={(e) =>
                                            setStopEditForm({
                                              ...stopEditForm,
                                              buoi: e.target.value,
                                            })
                                          }
                                          className="w-full px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-800"
                                        >
                                          <option value="sang">
                                            Buổi Sáng
                                          </option>
                                          <option value="chieu">
                                            Buổi Chiều
                                          </option>
                                          <option value="toi">Buổi Tối</option>
                                        </select>
                                      </div>
                                      <div>
                                        <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                                          Khung giờ
                                        </label>
                                        <input
                                          type="text"
                                          value={stopEditForm.thoi_gian_du_kien}
                                          onChange={(e) =>
                                            setStopEditForm({
                                              ...stopEditForm,
                                              thoi_gian_du_kien: e.target.value,
                                            })
                                          }
                                          className="w-full px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-800"
                                        />
                                      </div>
                                      <div>
                                        <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                                          Chi phí dự kiến (VNĐ)
                                        </label>
                                        <input
                                          type="number"
                                          min="0"
                                          step="10000"
                                          value={stopEditForm.chi_phi_uoc_tinh}
                                          onChange={(e) =>
                                            setStopEditForm({
                                              ...stopEditForm,
                                              chi_phi_uoc_tinh:
                                                Number(e.target.value) || 0,
                                            })
                                          }
                                          className="w-full px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-800"
                                        />
                                      </div>
                                    </div>

                                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                                      <div>
                                        <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                                          Phương tiện di chuyển
                                        </label>
                                        <input
                                          type="text"
                                          value={
                                            stopEditForm.phuong_tien_di_chuyen
                                          }
                                          onChange={(e) =>
                                            setStopEditForm({
                                              ...stopEditForm,
                                              phuong_tien_di_chuyen:
                                                e.target.value,
                                            })
                                          }
                                          placeholder="Taxi, Xe máy, Đi bộ..."
                                          className="w-full px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-800"
                                        />
                                      </div>
                                      <div>
                                        <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                                          Thời gian di chuyển (phút)
                                        </label>
                                        <input
                                          type="number"
                                          min="0"
                                          value={
                                            stopEditForm.thoi_gian_di_chuyen_phut
                                          }
                                          onChange={(e) =>
                                            setStopEditForm({
                                              ...stopEditForm,
                                              thoi_gian_di_chuyen_phut:
                                                Number(e.target.value) || 0,
                                            })
                                          }
                                          className="w-full px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-800"
                                        />
                                      </div>
                                      <div>
                                        <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                                          Quãng đường (km)
                                        </label>
                                        <input
                                          type="number"
                                          min="0"
                                          step="0.1"
                                          value={stopEditForm.khoang_cach_km}
                                          onChange={(e) =>
                                            setStopEditForm({
                                              ...stopEditForm,
                                              khoang_cach_km:
                                                Number(e.target.value) || 0,
                                            })
                                          }
                                          className="w-full px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-800"
                                        />
                                      </div>
                                    </div>

                                    {!stop.dia_diem_id && (
                                      <div>
                                        <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                                          Địa chỉ
                                        </label>
                                        <input
                                          type="text"
                                          value={stopEditForm.dia_chi_luu}
                                          onChange={(e) =>
                                            setStopEditForm({
                                              ...stopEditForm,
                                              dia_chi_luu: e.target.value,
                                            })
                                          }
                                          className="w-full px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-800"
                                        />
                                      </div>
                                    )}

                                    <div>
                                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                                        Các hoạt động chi tiết
                                      </label>
                                      <textarea
                                        rows="3"
                                        value={stopEditForm.ghi_chu}
                                        onChange={(e) =>
                                          setStopEditForm({
                                            ...stopEditForm,
                                            ghi_chu: e.target.value,
                                          })
                                        }
                                        className="w-full px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-800 resize-y"
                                      />
                                    </div>

                                    <div>
                                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                                        Lưu ý / Mẹo tham quan
                                      </label>
                                      <input
                                        type="text"
                                        value={stopEditForm.luu_y}
                                        onChange={(e) =>
                                          setStopEditForm({
                                            ...stopEditForm,
                                            luu_y: e.target.value,
                                          })
                                        }
                                        className="w-full px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-800"
                                      />
                                    </div>

                                    <div className="flex justify-end gap-2 pt-1">
                                      <button
                                        type="button"
                                        onClick={() => setEditingStopId(null)}
                                        className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                                      >
                                        Hủy
                                      </button>
                                      <button
                                        type="button"
                                        disabled={isSavingStop}
                                        onClick={() => handleSaveStop(stop.id)}
                                        className="px-4 py-1.5 rounded-full bg-brand hover:bg-brand-hover text-white text-xs font-bold disabled:opacity-50 cursor-pointer"
                                      >
                                        {isSavingStop
                                          ? "Đang lưu..."
                                          : "Lưu chặng"}
                                      </button>
                                    </div>
                                  </div>
                                ) : (
                                  <>
                                    {stop.ghi_chu && (
                                      <p className="text-xs sm:text-sm text-slate-700 leading-relaxed whitespace-pre-line bg-white p-3 rounded-xl border border-slate-100 mt-2">
                                        {stop.ghi_chu.replace(/\\n/g, "\n")}
                                      </p>
                                    )}
                                    {stop.luu_y && (
                                      <p className="mt-2 text-xs text-amber-800 bg-amber-50/70 border border-amber-100 px-3 py-2 rounded-xl flex items-start gap-1.5">
                                        <Lightbulb className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5" />
                                        <span>{stop.luu_y}</span>
                                      </p>
                                    )}
                                  </>
                                )}
                              </div>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>

                  {/* Nút Thêm địa điểm / Điểm tự do vào ngày đang chọn */}
                  <div className="mt-5 pt-4 border-t border-slate-100 flex flex-wrap items-center gap-3 print:hidden">
                    <button
                      type="button"
                      onClick={handleOpenAddStopModal}
                      className="px-5 py-2.5 rounded-full bg-brand hover:bg-brand-hover text-white text-xs font-bold shadow-xs transition inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Plus className="w-4 h-4" />
                      <span>
                        Thêm địa điểm vào Ngày {currentDay.thu_tu_ngay}
                      </span>
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Cột phải (4/12): Mini-map lộ trình ngày + Thanh theo dõi ngân sách (Stitch UI_21) */}
            <div className="lg:col-span-4 space-y-5 lg:sticky lg:top-20">
              {(() => {
                const stops = currentDay?.chi_tiets || [];
                const mapPoints = stops
                  .map((s, idx) => ({
                    index: idx + 1,
                    name: s.ten_dia_diem_luu,
                    lat: Number(s.vi_do_luu),
                    lng: Number(s.kinh_do_luu),
                  }))
                  .filter(
                    (p) =>
                      Number.isFinite(p.lat) &&
                      Number.isFinite(p.lng) &&
                      p.lat !== 0 &&
                      p.lng !== 0,
                  );

                const center =
                  mapPoints.length > 0
                    ? [mapPoints[0].lat, mapPoints[0].lng]
                    : [16.0544, 108.2022];
                const budgetRatio =
                  budget > 0
                    ? Math.min(100, Math.round((estimatedCost / budget) * 100))
                    : 0;
                const actualPct =
                  budget > 0
                    ? ((estimatedCost / budget) * 100).toFixed(1)
                    : "0";
                const perPerson = Math.round(
                  estimatedCost / (Number(trip.so_nguoi) || 1),
                );

                return (
                  <>
                    {/* Mini-map lộ trình ngày */}
                    <div className="bg-white rounded-3xl border border-slate-100 shadow-sm p-5 space-y-3.5">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <Navigation className="w-4 h-4 text-brand" />
                          <h4 className="text-sm font-extrabold text-ink">
                            Bản đồ lộ trình ngày {currentDay?.thu_tu_ngay || 1}
                          </h4>
                        </div>
                        <button
                          type="button"
                          onClick={() => setShowExpandedMap(true)}
                          className="text-[11px] font-bold text-brand hover:underline inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Maximize2 className="w-3 h-3" />
                          <span>Mở toàn màn hình</span>
                        </button>
                      </div>

                      <div className="h-56 rounded-2xl overflow-hidden border border-slate-200 relative z-0">
                        <MapContainer
                          center={center}
                          zoom={12}
                          className="w-full h-full"
                        >
                          <TileLayer
                            attribution="&copy; OpenStreetMap"
                            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                          />
                          {mapPoints.length > 0 && (
                            <DetailMapAutoBounds points={mapPoints} />
                          )}
                          {mapPoints.map((pt) => (
                            <Marker
                              key={pt.index}
                              position={[pt.lat, pt.lng]}
                              icon={createDetailPinIcon(pt.index)}
                            >
                              <Popup>
                                <div className="text-xs font-semibold">
                                  #{pt.index}. {pt.name}
                                </div>
                              </Popup>
                            </Marker>
                          ))}
                          {mapPoints.length >= 2 && (
                            <Polyline
                              positions={
                                osrmPositions.length >= 2
                                  ? osrmPositions
                                  : mapPoints.map((p) => [p.lat, p.lng])
                              }
                              pathOptions={
                                osrmPositions.length >= 2
                                  ? {
                                      color: "#006b5f",
                                      weight: 4,
                                      opacity: 0.9,
                                    }
                                  : {
                                      color: "#006b5f",
                                      weight: 4,
                                      dashArray: "6, 6",
                                    }
                              }
                            />
                          )}
                        </MapContainer>
                      </div>

                      <div className="flex items-center justify-between text-xs text-ink-muted">
                        <span>
                          Quãng đường ngày:{" "}
                          <strong className="text-ink">
                            ~{currentDay?.tong_quang_duong_km || 0} km
                          </strong>
                        </span>
                        <span>{stops.length} điểm dừng</span>
                      </div>
                    </div>

                    {/* Thanh theo dõi ngân sách */}
                    <div className="bg-white rounded-3xl border border-slate-100 shadow-sm p-5 space-y-3.5">
                      <div className="flex items-center justify-between gap-2">
                        <h4 className="text-sm font-extrabold text-ink flex items-center gap-1.5">
                          <DollarSign className="w-4 h-4 text-brand" />
                          <span>Theo dõi ngân sách</span>
                        </h4>
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                            isOverBudget
                              ? "bg-red-50 text-red-600"
                              : "bg-surface-soft text-brand"
                          }`}
                        >
                          {isOverBudget
                            ? `Vượt ${actualPct}%`
                            : `${actualPct}% hạn mức`}
                        </span>
                      </div>

                      <div className="space-y-1.5">
                        <div className="flex justify-between text-xs">
                          <span className="text-ink-muted">
                            Ước tính:{" "}
                            <strong
                              className={
                                isOverBudget ? "text-red-600" : "text-ink"
                              }
                            >
                              {estimatedCost.toLocaleString("vi-VN")} đ
                            </strong>
                          </span>
                          <span className="text-ink-muted">
                            Hạn mức:{" "}
                            <strong className="text-ink">
                              {budget.toLocaleString("vi-VN")} đ
                            </strong>
                          </span>
                        </div>
                        <div className="w-full h-2.5 rounded-full bg-surface-soft overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all ${isOverBudget ? "bg-red-500" : "bg-brand"}`}
                            style={{ width: `${budgetRatio}%` }}
                          />
                        </div>
                      </div>

                      <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs">
                        <span className="text-ink-muted">
                          Trung bình / người
                        </span>
                        <span className="font-extrabold text-brand">
                          {perPerson.toLocaleString("vi-VN")} đ
                        </span>
                      </div>
                    </div>

                    {/* Mẹo nhỏ từ TripMate */}
                    <div className="bg-gradient-to-br from-surface-soft to-brand-glow/15 rounded-3xl border border-slate-200/60 p-5 space-y-1.5">
                      <p className="text-xs font-bold text-ink flex items-center gap-1.5">
                        <Lightbulb className="w-4 h-4 text-amber-500" />
                        <span>Mẹo nhỏ từ TripMate</span>
                      </p>
                      <p className="text-xs text-ink-muted leading-relaxed">
                        Bạn có thể nhấn nút Sửa trên từng chặng để điều chỉnh
                        giờ tham quan, chi phí hoặc ghi chú cho phù hợp với nhóm
                        của mình.
                      </p>
                    </div>
                  </>
                );
              })()}
            </div>
          </div>
        </div>

        {/* ======================================================== */}
        {/* MODAL XÁC NHẬN XÓA (UI_22) */}
        <DeleteTripModal
          isOpen={showDeleteModal}
          trip={trip}
          isDeleting={isDeleting}
          onClose={() => setShowDeleteModal(false)}
          onConfirm={handleConfirmDelete}
        />

        {/* Modal Bản đồ lộ trình phóng to (Đồng bộ UI_18/UI_19) */}
        {showExpandedMap &&
          currentDay &&
          (() => {
            const stops = currentDay.chi_tiets || [];
            const mapPoints = stops
              .map((s, idx) => ({
                index: idx + 1,
                name: s.ten_dia_diem_luu,
                time: s.thoi_gian_du_kien,
                address: s.dia_chi_luu,
                lat: Number(s.vi_do_luu),
                lng: Number(s.kinh_do_luu),
              }))
              .filter(
                (p) =>
                  Number.isFinite(p.lat) &&
                  Number.isFinite(p.lng) &&
                  p.lat !== 0 &&
                  p.lng !== 0,
              );
            const center =
              mapPoints.length > 0
                ? [mapPoints[0].lat, mapPoints[0].lng]
                : [16.0544, 108.2022];

            return (
              <div className="fixed inset-0 z-50 bg-slate-900/65 backdrop-blur-sm flex items-center justify-center p-4">
                <div className="bg-white rounded-3xl max-w-6xl w-full max-h-[92vh] flex flex-col shadow-2xl border border-slate-100 overflow-hidden animate-in fade-in zoom-in-95 duration-150">
                  <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between gap-3">
                    <div>
                      <h3 className="text-base sm:text-lg font-extrabold text-ink flex items-center gap-2">
                        <Navigation className="w-4 h-4 text-brand" />
                        <span>
                          Bản đồ lộ trình Ngày {currentDay.thu_tu_ngay}
                        </span>
                      </h3>
                      <p className="text-xs text-ink-muted mt-0.5">
                        {currentDay.ghi_chu ||
                          trip.tinh_thanh?.ten_tinh_thanh ||
                          "Việt Nam"}
                        {currentDay.tong_quang_duong_km > 0
                          ? ` • ~${currentDay.tong_quang_duong_km} km`
                          : ""}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowExpandedMap(false)}
                      className="p-2 rounded-full text-slate-400 hover:text-ink hover:bg-surface-soft transition cursor-pointer"
                    >
                      <X className="w-5 h-5" />
                    </button>
                  </div>

                  <div className="grid grid-cols-1 lg:grid-cols-12 flex-1 min-h-0">
                    <div className="lg:col-span-4 border-b lg:border-b-0 lg:border-r border-slate-100 p-4 overflow-y-auto max-h-56 lg:max-h-[72vh] space-y-2.5 bg-surface-soft/40">
                      {stops.map((s, idx) => (
                        <div
                          key={s.id || idx}
                          className="p-3 rounded-2xl bg-white border border-slate-100 flex items-start gap-2.5"
                        >
                          <span className="w-6 h-6 rounded-full bg-brand text-white text-xs font-extrabold flex items-center justify-center shrink-0 mt-0.5">
                            {idx + 1}
                          </span>
                          <div className="min-w-0 flex-1">
                            <p className="text-xs font-bold text-ink">
                              {s.ten_dia_diem_luu}
                            </p>
                            {s.thoi_gian_du_kien && (
                              <p className="text-[11px] text-brand font-semibold mt-0.5">
                                {s.thoi_gian_du_kien}
                              </p>
                            )}
                            {s.dia_chi_luu && (
                              <p className="text-[11px] text-ink-muted truncate mt-0.5">
                                {s.dia_chi_luu}
                              </p>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>

                    <div className="lg:col-span-8 h-[420px] sm:h-[540px] lg:h-[72vh] relative z-0 bg-surface-soft">
                      <MapContainer
                        center={center}
                        zoom={12}
                        scrollWheelZoom={true}
                        className="w-full h-full"
                      >
                        <TileLayer
                          attribution="&copy; OpenStreetMap"
                          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                        />
                        {mapPoints.length > 0 && (
                          <DetailMapAutoBounds points={mapPoints} />
                        )}
                        {mapPoints.map((pt) => (
                          <Marker
                            key={pt.index}
                            position={[pt.lat, pt.lng]}
                            icon={createDetailPinIcon(pt.index)}
                          >
                            <Popup>
                              <div className="text-xs space-y-0.5 max-w-[220px]">
                                <p className="font-bold text-ink">
                                  #{pt.index}. {pt.name}
                                </p>
                                {pt.time && (
                                  <p className="text-brand font-semibold">
                                    {pt.time}
                                  </p>
                                )}
                                {pt.address && (
                                  <p className="text-slate-500">{pt.address}</p>
                                )}
                              </div>
                            </Popup>
                          </Marker>
                        ))}
                        {mapPoints.length >= 2 && (
                          <Polyline
                            positions={
                              osrmPositions.length >= 2
                                ? osrmPositions
                                : mapPoints.map((p) => [p.lat, p.lng])
                            }
                            pathOptions={
                              osrmPositions.length >= 2
                                ? { color: "#006b5f", weight: 4, opacity: 0.9 }
                                : {
                                    color: "#006b5f",
                                    weight: 4,
                                    dashArray: "6, 6",
                                  }
                            }
                          />
                        )}
                      </MapContainer>
                    </div>
                  </div>
                </div>
              </div>
            );
          })()}

        {/* Modal Thêm địa điểm / Điểm tự do vào ngày của lịch trình đã lưu */}
        {showAddStopModal && currentDay && (
          <div className="fixed inset-0 z-50 bg-slate-900/55 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="bg-white rounded-3xl max-w-2xl w-full max-h-[85vh] flex flex-col shadow-2xl border border-slate-100 overflow-hidden animate-in fade-in duration-150">
              <div className="p-5 sm:p-6 border-b border-slate-100 flex items-center justify-between gap-3">
                <div>
                  <h3 className="text-lg font-bold text-ink">
                    Thêm điểm dừng vào Ngày {currentDay.thu_tu_ngay}
                  </h3>
                  <p className="text-xs text-ink-muted mt-0.5">
                    Chọn từ hệ thống địa điểm{" "}
                    {trip.tinh_thanh?.ten_tinh_thanh || ""} hoặc nhập điểm tự do
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowAddStopModal(false)}
                  className="p-2 rounded-full text-slate-400 hover:text-ink hover:bg-surface-soft transition cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="px-5 pt-3 flex items-center gap-2 border-b border-slate-100 pb-3">
                <button
                  type="button"
                  onClick={() => setAddStopTab("db")}
                  className={`px-4 py-1.5 rounded-full text-xs font-bold transition cursor-pointer ${
                    addStopTab === "db"
                      ? "bg-brand text-white"
                      : "bg-surface-soft text-ink-muted"
                  }`}
                >
                  Chọn từ địa điểm có sẵn
                </button>
                <button
                  type="button"
                  onClick={() => setAddStopTab("custom")}
                  className={`px-4 py-1.5 rounded-full text-xs font-bold transition cursor-pointer ${
                    addStopTab === "custom"
                      ? "bg-brand text-white"
                      : "bg-surface-soft text-ink-muted"
                  }`}
                >
                  Thêm điểm tự do
                </button>
              </div>

              {addStopTab === "db" ? (
                <>
                  <div className="p-4 border-b border-slate-100 bg-surface-soft/40 flex flex-col sm:flex-row gap-2.5">
                    <div className="relative flex-1">
                      <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={placeSearchKeyword}
                        onChange={(e) => setPlaceSearchKeyword(e.target.value)}
                        placeholder="Tìm theo tên địa điểm hoặc địa chỉ..."
                        className="w-full pl-10 pr-4 py-2 text-xs sm:text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:border-brand"
                      />
                    </div>
                    <select
                      value={modalProvinceId}
                      onChange={(e) => {
                        const val = e.target.value;
                        setModalProvinceId(val);
                        loadPlacesForModal(val);
                      }}
                      className="px-3 py-2 text-xs sm:text-sm bg-white border border-slate-200 rounded-xl text-ink font-semibold focus:outline-none focus:border-brand"
                    >
                      <option value="all">Tất cả tỉnh / thành phố</option>
                      {provincesList.map((prov) => (
                        <option key={prov.id} value={prov.id.toString()}>
                          {prov.ten_tinh_thanh}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-2.5">
                    {loadingPlaces ? (
                      <div className="py-10 text-center text-xs text-ink-muted">
                        Đang tải địa điểm...
                      </div>
                    ) : availablePlaces.filter(
                        (p) =>
                          !placeSearchKeyword.trim() ||
                          p.ten_dia_diem
                            .toLowerCase()
                            .includes(placeSearchKeyword.toLowerCase()) ||
                          (p.dia_chi &&
                            p.dia_chi
                              .toLowerCase()
                              .includes(placeSearchKeyword.toLowerCase())),
                      ).length === 0 ? (
                      <div className="py-10 text-center text-xs text-ink-muted">
                        Không tìm thấy địa điểm phù hợp. Bạn có thể chuyển sang
                        tab "Thêm điểm tự do".
                      </div>
                    ) : (
                      availablePlaces
                        .filter(
                          (p) =>
                            !placeSearchKeyword.trim() ||
                            p.ten_dia_diem
                              .toLowerCase()
                              .includes(placeSearchKeyword.toLowerCase()) ||
                            (p.dia_chi &&
                              p.dia_chi
                                .toLowerCase()
                                .includes(placeSearchKeyword.toLowerCase())),
                        )
                        .map((place) => (
                          <div
                            key={place.id}
                            className="p-3 rounded-2xl border border-slate-200 hover:border-brand/40 bg-white flex items-center justify-between gap-3 transition"
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <img
                                src={
                                  place.anh_dai_dien ||
                                  "/stitch-assets/40a7e.png"
                                }
                                alt={place.ten_dia_diem}
                                className="w-14 h-14 rounded-xl object-cover shrink-0 bg-surface-soft"
                              />
                              <div className="min-w-0">
                                <h4 className="text-sm font-bold text-ink truncate">
                                  {place.ten_dia_diem}
                                </h4>
                                {place.dia_chi && (
                                  <p className="text-xs text-ink-muted truncate mt-0.5">
                                    {place.dia_chi}
                                  </p>
                                )}
                              </div>
                            </div>
                            <button
                              type="button"
                              disabled={addingStop}
                              onClick={() => handleAddDbStop(place)}
                              className="px-4 py-2 rounded-full bg-brand hover:bg-brand-hover text-white text-xs font-bold shrink-0 disabled:opacity-50 transition cursor-pointer"
                            >
                              + Thêm
                            </button>
                          </div>
                        ))
                    )}
                  </div>
                </>
              ) : (
                <form
                  onSubmit={handleAddCustomStop}
                  className="p-5 sm:p-6 space-y-4 overflow-y-auto"
                >
                  <div>
                    <label className="block text-xs font-bold text-ink-muted mb-1">
                      Tên địa điểm / Quán ăn{" "}
                      <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      value={customStopForm.ten_dia_diem_luu}
                      onChange={(e) =>
                        setCustomStopForm({
                          ...customStopForm,
                          ten_dia_diem_luu: e.target.value,
                        })
                      }
                      placeholder="Nhập tên địa điểm, quán ăn hoặc khách sạn"
                      className="w-full px-3.5 py-2 bg-surface-soft rounded-xl text-sm text-ink focus:bg-white focus:outline-none focus:ring-1 focus:ring-brand"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-ink-muted mb-1">
                      Địa chỉ
                    </label>
                    <input
                      type="text"
                      value={customStopForm.dia_chi_luu}
                      onChange={(e) =>
                        setCustomStopForm({
                          ...customStopForm,
                          dia_chi_luu: e.target.value,
                        })
                      }
                      placeholder="Nhập địa chỉ cụ thể"
                      className="w-full px-3.5 py-2 bg-surface-soft rounded-xl text-sm text-ink focus:bg-white focus:outline-none focus:ring-1 focus:ring-brand"
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-xs font-bold text-ink-muted mb-1">
                        Buổi
                      </label>
                      <select
                        value={customStopForm.buoi}
                        onChange={(e) =>
                          setCustomStopForm({
                            ...customStopForm,
                            buoi: e.target.value,
                          })
                        }
                        className="w-full px-3 py-2 bg-surface-soft rounded-xl text-xs text-ink font-semibold"
                      >
                        <option value="sang">Buổi Sáng</option>
                        <option value="chieu">Buổi Chiều</option>
                        <option value="toi">Buổi Tối</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-ink-muted mb-1">
                        Khung giờ
                      </label>
                      <input
                        type="text"
                        value={customStopForm.thoi_gian_du_kien}
                        onChange={(e) =>
                          setCustomStopForm({
                            ...customStopForm,
                            thoi_gian_du_kien: e.target.value,
                          })
                        }
                        placeholder="14:00 - 16:00"
                        className="w-full px-3 py-2 bg-surface-soft rounded-xl text-xs text-ink"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-ink-muted mb-1">
                        Chi phí (VNĐ)
                      </label>
                      <input
                        type="number"
                        min="0"
                        value={customStopForm.chi_phi_uoc_tinh}
                        onChange={(e) =>
                          setCustomStopForm({
                            ...customStopForm,
                            chi_phi_uoc_tinh: Number(e.target.value) || 0,
                          })
                        }
                        className="w-full px-3 py-2 bg-surface-soft rounded-xl text-xs text-ink font-semibold"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-ink-muted mb-1">
                      Hoạt động chi tiết
                    </label>
                    <textarea
                      rows="2"
                      value={customStopForm.ghi_chu}
                      onChange={(e) =>
                        setCustomStopForm({
                          ...customStopForm,
                          ghi_chu: e.target.value,
                        })
                      }
                      placeholder="Nhập mô tả hoạt động tại điểm này"
                      className="w-full px-3.5 py-2 bg-surface-soft rounded-xl text-xs text-ink focus:bg-white focus:outline-none focus:ring-1 focus:ring-brand resize-none"
                    />
                  </div>
                  <div className="flex justify-end gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => setShowAddStopModal(false)}
                      className="px-4 py-2 rounded-full bg-surface-soft text-ink text-xs font-bold cursor-pointer"
                    >
                      Hủy
                    </button>
                    <button
                      type="submit"
                      disabled={addingStop}
                      className="px-5 py-2 rounded-full bg-brand hover:bg-brand-hover text-white text-xs font-bold disabled:opacity-50 cursor-pointer"
                    >
                      {addingStop ? "Đang thêm..." : "Thêm vào ngày"}
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>
        )}
        <ConfirmModal
          isOpen={Boolean(deletingDayId)}
          title="Xác nhận xóa ngày tham quan"
          message="Bạn có chắc muốn xóa ngày này cùng các chặng dừng bên trong khỏi lịch trình?"
          confirmLabel="Xóa ngày này"
          loading={isDeletingDay}
          onClose={() => setDeletingDayId(null)}
          onConfirm={handleConfirmDeleteTripDay}
        />
      </div>
    </div>
  );
}
