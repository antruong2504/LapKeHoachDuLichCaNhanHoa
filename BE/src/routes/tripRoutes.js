import express from 'express';
import {
  getTrips,
  getTripById,
  createManualTrip,
  updateTrip,
  updateTripDay,
  addTripDay,
  deleteTripDay,
  reorderTripStops,
  updateTripStop,
  addTripStop,
  deleteTripStop,
  deleteTrip,
} from '../controllers/tripController.js';
import { authenticate } from '../middleware/authMiddleware.js';
import { cacheUserResponse, invalidateUserOnMutation } from '../utils/memoryCache.js';

const router = express.Router();
const clearTripCache = invalidateUserOnMutation(['trips:']);

// Tất cả các thao tác lịch trình yêu cầu đăng nhập
router.use(authenticate);

// PB20: Tạo lịch trình thủ công (UI_19)
router.post('/manual', clearTripCache, createManualTrip);

// PB09: Lấy danh sách lịch trình của tôi (UI_20) & Tạo lịch trình
router.route('/')
  .get(cacheUserResponse('trips:', 45_000), getTrips)
  .post(clearTripCache, createManualTrip);

// PB09: Xem chi tiết (UI_21), Cập nhật (Optimistic Locking) và Xóa (UI_22)
router.route('/:id')
  .get(cacheUserResponse('trips:', 45_000), getTripById)
  .put(clearTripCache, updateTrip)
  .delete(clearTripCache, deleteTrip);

// Cập nhật ngày & chặng chi tiết trong lịch trình đã lưu
router.post('/:id/days', clearTripCache, addTripDay);
router.put('/:id/days/:dayId', clearTripCache, updateTripDay);
router.delete('/:id/days/:dayId', clearTripCache, deleteTripDay);
router.put('/:id/days/:dayId/reorder', clearTripCache, reorderTripStops);
router.post('/:id/days/:dayId/stops', clearTripCache, addTripStop);
router.put('/:id/stops/:stopId', clearTripCache, updateTripStop);
router.delete('/:id/stops/:stopId', clearTripCache, deleteTripStop);

export default router;
