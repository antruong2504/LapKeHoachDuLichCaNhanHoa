import api from './api';

export const tripService = {
  // Lấy top 4 lịch trình công khai nổi bật cho Trang chủ
  getFeaturedTrips: async () => {
    return await api.get('/trips/featured');
  },

  // Lấy danh sách lịch trình cá nhân (PB09 - UI_20)
  getMyTrips: async () => {
    return await api.get('/trips');
  },

  // Lấy chi tiết lịch trình (PB09 - UI_21)
  getTripById: async (id) => {
    return await api.get(`/trips/${id}`);
  },

  // Tạo lịch trình thủ công (PB20 - UI_19)
  createManualTrip: async (tripData) => {
    return await api.post('/trips/manual', tripData);
  },

  // Cập nhật lịch trình - Optimistic Locking (PB09 - UI_21)
  updateTrip: async (id, tripData) => {
    return await api.put(`/trips/${id}`, tripData);
  },

  // Cập nhật thông tin ngày & chặng chi tiết trong lịch trình đã lưu
  addTripDay: async (tripId) => {
    return await api.post(`/trips/${tripId}/days`);
  },
  deleteTripDay: async (tripId, dayId) => {
    return await api.delete(`/trips/${tripId}/days/${dayId}`);
  },
  reorderTripStops: async (tripId, dayId, stopIds) => {
    return await api.put(`/trips/${tripId}/days/${dayId}/reorder`, { stop_ids: stopIds });
  },
  updateTripDay: async (tripId, dayId, data) => {
    return await api.put(`/trips/${tripId}/days/${dayId}`, data);
  },
  addTripStop: async (tripId, dayId, data) => {
    return await api.post(`/trips/${tripId}/days/${dayId}/stops`, data);
  },
  updateTripStop: async (tripId, stopId, data) => {
    return await api.put(`/trips/${tripId}/stops/${stopId}`, data);
  },
  deleteTripStop: async (tripId, stopId) => {
    return await api.delete(`/trips/${tripId}/stops/${stopId}`);
  },

  // Xóa lịch trình (PB09 - UI_22)
  deleteTrip: async (id) => {
    return await api.delete(`/trips/${id}`);
  },
};

export default tripService;
