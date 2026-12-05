import express from 'express';
import path from 'path';
import multer from 'multer';
import {
  getProfile,
  updateProfile,
  uploadAvatar,
  changePassword,
} from '../controllers/userController.js';
import { authenticate } from '../middleware/authMiddleware.js';

const router = express.Router();

const ALLOWED_MIME_TYPES = ['image/jpeg', 'image/jpg', 'image/png'];
const ALLOWED_EXT_REGEX = /^\.(jpe?g|png)$/i;

// Cấu hình Multer lưu bộ nhớ tạm (Buffer) để upload lên Supabase hoặc ghi đĩa
const storage = multer.memoryStorage();
const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 }, // Tối đa 5MB theo chuẩn PB03
  fileFilter: (req, file, cb) => {
    const ext = path.extname(file.originalname || '');
    const isValidExt = !ext || ALLOWED_EXT_REGEX.test(ext);
    if (ALLOWED_MIME_TYPES.includes(file.mimetype) && isValidExt) {
      cb(null, true);
    } else {
      cb(new Error('Chỉ chấp nhận file định dạng hình ảnh (JPG, JPEG, PNG)'));
    }
  },
});

const handleAvatarUpload = (req, res, next) => {
  upload.single('avatar')(req, res, (err) => {
    if (!err) return next();
    const message =
      err.code === 'LIMIT_FILE_SIZE'
        ? 'Kích thước file ảnh tối đa là 5MB'
        : err.message || 'Tải lên ảnh đại diện thất bại';
    return res.status(400).json({
      success: false,
      message,
      data: null,
      errors: [{ field: 'avatar', message }],
    });
  });
};

// Tất cả routes hồ sơ cá nhân đều yêu cầu xác thực JWT (PB03)
router.use(authenticate);

router.get('/profile', getProfile);
router.put('/profile', updateProfile);
router.post('/avatar', handleAvatarUpload, uploadAvatar);
router.put('/change-password', changePassword);

export default router;
