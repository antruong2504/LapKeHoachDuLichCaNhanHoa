import jwt from 'jsonwebtoken';
import prisma from '../config/db.js';
import { parsePositiveBigInt } from '../utils/parseId.js';

const getJwtSecret = () => {
  const secret = process.env.JWT_SECRET?.trim();
  if (!secret) {
    throw new Error('Thiếu cấu hình biến môi trường JWT_SECRET');
  }
  return secret;
};

const extractSocketToken = (socket) => {
  const authToken = socket.handshake?.auth?.token;
  if (typeof authToken === 'string' && authToken.trim()) {
    return authToken.replace(/^Bearer\s+/i, '').trim();
  }
  const headerAuth = socket.handshake?.headers?.authorization;
  if (typeof headerAuth === 'string' && headerAuth.startsWith('Bearer ')) {
    return headerAuth.slice(7).trim();
  }
  return null;
};

export const setupSocketHandlers = (io) => {
  // Xác thực JWT khi kết nối Socket.io (nếu không có/sai token -> socket.userId = null, không cho join room hay gửi tin)
  io.use(async (socket, next) => {
    try {
      const token = extractSocketToken(socket);
      if (!token) {
        socket.userId = null;
        return next();
      }
      const decoded = jwt.verify(token, getJwtSecret());
      const parsedId = parsePositiveBigInt(decoded?.id);
      if (!parsedId) {
        socket.userId = null;
        return next();
      }
      const user = await prisma.tai_khoans.findUnique({
        where: { id: parsedId },
        select: { id: true, trang_thai: true },
      });
      if (!user || user.trang_thai === 'bi_khoa') {
        socket.userId = null;
        return next();
      }
      socket.userId = user.id.toString();
      return next();
    } catch {
      socket.userId = null;
      return next();
    }
  });

  io.on('connection', (socket) => {
    console.log(`[Socket.io] Người dùng kết nối: ${socket.id} (userId=${socket.userId || 'anonymous'})`);

    if (socket.userId) {
      socket.join(`user-${socket.userId}`);
      socket.join(`user_${socket.userId}`);
    }

    // Tham gia phòng thông báo cá nhân (PB13: user-{id}) - chỉ cho phép chính chủ đã xác thực
    socket.on('join_user', (userId) => {
      if (!socket.userId) {
        socket.emit('auth_error', { message: 'Vui lòng đăng nhập để nhận thông báo realtime' });
        return;
      }
      if (userId !== undefined && userId !== null && String(userId) !== socket.userId) {
        socket.emit('auth_error', { message: 'Từ chối truy cập phòng thông báo của người dùng khác' });
        return;
      }
      socket.join(`user-${socket.userId}`);
      socket.join(`user_${socket.userId}`);
    });

    // Tham gia phòng chat nhóm (PB12) - bắt buộc xác thực JWT và là thành viên da_tham_gia
    socket.on('join_group', async (payload) => {
      try {
        if (!socket.userId) {
          socket.emit('chat_error', { message: 'Vui lòng đăng nhập để tham gia phòng chat' });
          return;
        }
        const rawGroupId = typeof payload === 'object' && payload !== null ? payload.groupId : payload;
        const parsedGroupId = parsePositiveBigInt(rawGroupId);
        if (!parsedGroupId) return;

        const isMember = await prisma.thanh_vien_nhoms.findUnique({
          where: {
            nhom_id_tai_khoan_id: {
              nhom_id: parsedGroupId,
              tai_khoan_id: BigInt(socket.userId),
            },
          },
        });
        if (!isMember || isMember.trang_thai !== 'da_tham_gia') {
          socket.emit('chat_error', {
            message: 'Từ chối truy cập: Bạn không phải thành viên của phòng chat này',
          });
          return;
        }

        socket.join(`group_${parsedGroupId.toString()}`);
      } catch (err) {
        console.error('[Socket.io] Lỗi join_group:', err);
      }
    });

    // Rời phòng chat nhóm
    socket.on('leave_group', (groupId) => {
      if (groupId) {
        socket.leave(`group_${groupId}`);
      }
    });

    // Gửi tin nhắn trong nhóm (PB12) - dùng socket.userId đã xác thực, chống giả mạo nguoi_gui_id
    socket.on('send_message', async (data) => {
      try {
        if (!socket.userId) {
          socket.emit('chat_error', { message: 'Vui lòng đăng nhập để gửi tin nhắn' });
          return;
        }
        const { nhom_id, nguoi_gui_id, noi_dung } = data || {};
        const parsedGroupId = parsePositiveBigInt(nhom_id);
        if (!parsedGroupId || typeof noi_dung !== 'string' || !noi_dung.trim()) return;

        if (
          nguoi_gui_id !== undefined &&
          nguoi_gui_id !== null &&
          String(nguoi_gui_id) !== socket.userId
        ) {
          socket.emit('chat_error', {
            message: 'Từ chối gửi tin: Không thể giả mạo người gửi khác',
          });
          return;
        }

        const senderId = BigInt(socket.userId);

        // Bảo mật: Kiểm tra người gửi có phải thành viên đã tham gia nhóm không
        const isMember = await prisma.thanh_vien_nhoms.findUnique({
          where: {
            nhom_id_tai_khoan_id: {
              nhom_id: parsedGroupId,
              tai_khoan_id: senderId,
            },
          },
        });

        if (!isMember || isMember.trang_thai !== 'da_tham_gia') {
          socket.emit('chat_error', {
            message: 'Từ chối gửi tin: Bạn không phải thành viên của nhóm này',
          });
          return;
        }

        // Lưu tin nhắn vào database
        const newMsg = await prisma.tin_nhans.create({
          data: {
            nhom_id: parsedGroupId,
            nguoi_gui_id: senderId,
            noi_dung: noi_dung.trim(),
            loai_tin_nhan: data?.loai_tin_nhan || 'van_ban',
            ...(data?.tep_dinh_kem ? { tep_dinh_kem: data.tep_dinh_kem } : {}),
          },
          include: {
            nguoi_gui: {
              select: {
                id: true,
                ho_ten: true,
                anh_dai_dien: true,
              },
            },
          },
        });

        // Format BigInt sang string để phát qua Socket
        const formatted = {
          id: newMsg.id.toString(),
          nhom_id: newMsg.nhom_id.toString(),
          noi_dung: newMsg.noi_dung,
          loai_tin_nhan: newMsg.loai_tin_nhan || 'van_ban',
          tep_dinh_kem: newMsg.tep_dinh_kem ?? null,
          created_at: newMsg.created_at,
          nguoi_gui: {
            id: newMsg.nguoi_gui.id.toString(),
            ho_ten: newMsg.nguoi_gui.ho_ten,
            anh_dai_dien: newMsg.nguoi_gui.anh_dai_dien,
          },
        };

        // Phát tới tất cả thành viên trong nhóm
        io.to(`group_${parsedGroupId.toString()}`).emit('new_message', formatted);
      } catch (err) {
        console.error('[Socket.io] Lỗi gửi tin nhắn:', err);
      }
    });

    socket.on('disconnect', () => {
      console.log(`[Socket.io] Ngắt kết nối: ${socket.id}`);
    });
  });
};

/**
 * Helper phát thông báo realtime tới người dùng cụ thể (PB13)
 */
export const emitNotification = (io, userId, notificationData) => {
  if (io && userId) {
    io.to(`user-${userId}`).emit('notification_received', notificationData);
    io.to(`user_${userId}`).emit('notification_received', notificationData);
  }
};
