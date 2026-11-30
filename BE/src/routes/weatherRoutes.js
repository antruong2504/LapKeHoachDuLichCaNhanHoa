import express from 'express';
import { getWeather, checkTripWeatherAlerts } from '../controllers/weatherController.js';
import { authenticate } from '../middleware/authMiddleware.js';

const router = express.Router();

// Lấy dự báo thời tiết (Public) - PB07, UI_06, UI_11
router.get('/', getWeather);

// Kiểm tra cảnh báo mưa bão cho lịch trình của người dùng (Member) - PB07 + PB13
router.post('/check-trip-alerts', authenticate, checkTripWeatherAlerts);

export default router;
