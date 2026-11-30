import express from 'express';
import {
  getMyNotifications,
  markAsRead,
  markAllAsRead,
  createTestNotification,
} from '../controllers/notificationController.js';
import { authenticate } from '../middleware/authMiddleware.js';
import { cacheUserResponse, invalidateUserOnMutation } from '../utils/memoryCache.js';

const router = express.Router();
const clearNotiCache = invalidateUserOnMutation(['notifications:']);

router.use(authenticate);

router.get('/', cacheUserResponse('notifications:', 20_000), getMyNotifications);
router.patch('/read-all', clearNotiCache, markAllAsRead);
router.patch('/:id/read', clearNotiCache, markAsRead);
router.post('/test', clearNotiCache, createTestNotification);

export default router;
