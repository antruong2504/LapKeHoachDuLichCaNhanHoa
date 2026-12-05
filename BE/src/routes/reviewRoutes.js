import express from 'express';
import multer from 'multer';
import {
  createReview,
  updateReview,
  getReviewsByDestination,
  deleteReview,
} from '../controllers/reviewController.js';
import { authenticate } from '../middleware/authMiddleware.js';
import { invalidateOnMutation } from '../utils/memoryCache.js';

const router = express.Router();
const clearDestReviewCache = invalidateOnMutation(['destinations:']);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (file.mimetype.startsWith('image/')) {
      cb(null, true);
    } else {
      const err = new Error('Chỉ chấp nhận file hình ảnh định dạng JPG, PNG, WEBP');
      err.statusCode = 400;
      cb(err);
    }
  },
});

// Public: Lấy danh sách đánh giá theo địa điểm
router.get('/destination/:dia_diem_id', getReviewsByDestination);

// Private (Khách hàng / Admin): Gửi đánh giá (kèm tối đa 5 ảnh) & Xóa đánh giá
router.post('/', authenticate, upload.array('images', 5), clearDestReviewCache, createReview);
router.put('/:id', authenticate, upload.array('images', 5), clearDestReviewCache, updateReview);
router.delete('/:id', authenticate, clearDestReviewCache, deleteReview);

export default router;
