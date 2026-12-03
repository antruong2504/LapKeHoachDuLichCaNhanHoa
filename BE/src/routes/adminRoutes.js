import express from 'express';
import { getAdminGuides, adminDeleteGuide } from '../controllers/guideController.js';
import { getAdminUsers, toggleUserStatus } from '../controllers/adminUserController.js';
import { getAdminReviews, adminDeleteReview } from '../controllers/reviewController.js';
import { getDashboardStats } from '../controllers/adminStatsController.js';
import { authenticate, requireAdmin } from '../middleware/authMiddleware.js';
import { cacheResponse, invalidateOnMutation } from '../utils/memoryCache.js';

const router = express.Router();

// Tất cả API quản trị yêu cầu đăng nhập và vai trò admin
router.use(authenticate, requireAdmin);

// PB14: Admin Quản lý cẩm nang du lịch (UI_34 - UI_36)
router.get('/guides', cacheResponse('admin-guides:', 120_000), getAdminGuides);
router.delete(
  '/guides/:id',
  invalidateOnMutation(['guides:', 'admin-guides:', 'admin-stats:']),
  adminDeleteGuide
);

// PB16: Admin Quản lý tài khoản người dùng (UI_31 - UI_33)
router.get('/users', cacheResponse('admin-users:', 120_000), getAdminUsers);
router.patch(
  '/users/:id/status',
  invalidateOnMutation(['admin-users:', 'admin-stats:', 'auth:user:']),
  toggleUserStatus
);

// PB17: Admin Quản lý đánh giá (UI_37 - UI_39)
router.get('/reviews', cacheResponse('admin-reviews:', 120_000), getAdminReviews);
router.delete(
  '/reviews/:id',
  invalidateOnMutation(['destinations:', 'admin-reviews:', 'admin-stats:']),
  adminDeleteReview
);

// PB18: Admin Tổng quan, Thống kê & Báo cáo (UI_26)
router.get('/stats', cacheResponse('admin-stats:', 120_000), getDashboardStats);

export default router;
