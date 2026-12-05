import jwt from 'jsonwebtoken';
import prisma from '../config/db.js';
import { getOrSetCache } from '../utils/memoryCache.js';

const getJwtSecret = () => {
  const secret = process.env.JWT_SECRET?.trim();
  if (!secret) {
    throw new Error('Thiếu cấu hình biến môi trường JWT_SECRET');
  }
  return secret;
};
const AUTH_USER_CACHE_TTL_MS = 30_000;

/**
 * Middleware xác thực Access Token JWT
 */
export const authenticate = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({
        success: false,
        message: 'Vui lòng đăng nhập để thực hiện chức năng này',
        data: null,
        errors: [{ field: 'token', message: 'Không tìm thấy Bearer token' }],
      });
    }

    const token = authHeader.split(' ')[1];
    const decoded = jwt.verify(token, getJwtSecret());

    // Kiểm tra tài khoản trong database (cache RAM 30s để tránh +1.1s Cloud DB mỗi request)
    const user = await getOrSetCache(
      `auth:user:${decoded.id}`,
      AUTH_USER_CACHE_TTL_MS,
      () =>
        prisma.tai_khoans.findUnique({
          where: { id: BigInt(decoded.id) },
          select: {
            id: true,
            ten_dang_nhap: true,
            ho_ten: true,
            email: true,
            so_dien_thoai: true,
            vai_tro: true,
            trang_thai: true,
            anh_dai_dien: true,
            ly_do_khoa: true,
          },
        })
    );

    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Tài khoản không tồn tại trên hệ thống',
        data: null,
      });
    }

    // Kiểm tra tài khoản có bị khóa không (PB02, PB16)
    if (user.trang_thai === 'bi_khoa') {
      return res.status(403).json({
        success: false,
        message: `Tài khoản của bạn đã bị khóa. Lý do: ${user.ly_do_khoa || 'Vi phạm điều khoản cộng đồng'}`,
        data: { trang_thai: 'bi_khoa', ly_do_khoa: user.ly_do_khoa },
      });
    }

    req.user = user;
    next();
  } catch (error) {
    return res.status(401).json({
      success: false,
      message: 'Phiên đăng nhập đã hết hạn hoặc token không hợp lệ',
      data: null,
      errors: error.message,
    });
  }
};

/**
 * Middleware xác thực tùy chọn (gắn req.user nếu có Bearer token hợp lệ, không chặn khách vãng lai)
 */
export const optionalAuthenticate = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return next();
    }
    const token = authHeader.split(' ')[1];
    const decoded = jwt.verify(token, getJwtSecret());
    const user = await getOrSetCache(
      `auth:user:${decoded.id}`,
      AUTH_USER_CACHE_TTL_MS,
      () =>
        prisma.tai_khoans.findUnique({
          where: { id: BigInt(decoded.id) },
          select: {
            id: true,
            ten_dang_nhap: true,
            ho_ten: true,
            email: true,
            so_dien_thoai: true,
            vai_tro: true,
            trang_thai: true,
            anh_dai_dien: true,
            ly_do_khoa: true,
          },
        })
    );
    if (user && user.trang_thai !== 'bi_khoa') {
      req.user = user;
    }
  } catch {
    // Bỏ qua token lỗi cho route công khai
  }
  return next();
};

/**
 * Middleware phân quyền Admin (RBAC)
 */
export const requireAdmin = (req, res, next) => {
  if (!req.user || req.user.vai_tro !== 'admin') {
    return res.status(403).json({
      success: false,
      message: 'Bạn không có quyền truy cập khu vực Quản trị viên',
      data: null,
    });
  }
  next();
};
