import express from 'express';
import {
  getMyNotifications,
  markAsRead,
  markAllAsRead,
  createTestNotification,
} from '../controllers/notificationController.js';
import { authenticate, requireAdmin } from '../middleware/authMiddleware.js';
import { invalidateUserOnMutation } from '../utils/memoryCache.js';

const router = express.Router();
const clearNotiCache = invalidateUserOnMutation(['notifications:']);

router.use(authenticate);

router.get('/', getMyNotifications);
router.patch('/read-all', clearNotiCache, markAllAsRead);
router.patch('/:id/read', clearNotiCache, markAsRead);
router.post('/test', requireAdmin, clearNotiCache, createTestNotification);

export default router;
