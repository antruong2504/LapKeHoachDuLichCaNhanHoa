import fs from 'fs';
import path from 'path';
import prisma from '../config/db.js';
import { uploadImageToSupabase } from '../config/supabase.js';
import { createAndEmitNotification } from './notificationController.js';
import { parsePositiveBigInt } from '../utils/parseId.js';

// Helper kiểm tra quyền thành viên đã tham gia trong nhóm chat
const checkGroupMembership = async (groupId, userId) => {
  const member = await prisma.thanh_vien_nhoms.findUnique({
    where: {
      nhom_id_tai_khoan_id: {
        nhom_id: BigInt(groupId),
        tai_khoan_id: BigInt(userId),
      },
    },
  });
  return member && member.trang_thai === 'da_tham_gia' ? member : null;
};

// Format tin nhắn
const formatMessage = (m) => ({
  id: m.id.toString(),
  nhom_id: m.nhom_id.toString(),
  noi_dung: m.noi_dung,
  loai_tin_nhan: m.loai_tin_nhan || 'van_ban',
  tep_dinh_kem: m.tep_dinh_kem ?? null,
  created_at: m.created_at,
  nguoi_gui: m.nguoi_gui
    ? {
        id: m.nguoi_gui.id.toString(),
        ho_ten: m.nguoi_gui.ho_ten,
        anh_dai_dien: m.nguoi_gui.anh_dai_dien,
      }
    : null,
});

// Format nhóm chat cho response
const formatGroup = (g) => ({
  id: g.id.toString(),
  ten_nhom: g.ten_nhom,
  lich_trinh_id: g.lich_trinh_id ? g.lich_trinh_id.toString() : null,
  lich_trinh: g.lich_trinh
    ? {
        id: g.lich_trinh.id.toString(),
        ten_lich_trinh: g.lich_trinh.ten_lich_trinh,
        ngay_bat_dau: g.lich_trinh.ngay_bat_dau,
        ngay_ket_thuc: g.lich_trinh.ngay_ket_thuc,
        tinh_thanh: g.lich_trinh.tinh_thanh
          ? {
              id: g.lich_trinh.tinh_thanh.id.toString(),
              ten_tinh_thanh: g.lich_trinh.tinh_thanh.ten_tinh_thanh,
            }
          : null,
      }
    : null,
  created_at: g.created_at,
  thanh_viens: (g.thanh_viens || []).map((tv) => ({
    tai_khoan_id: tv.tai_khoan_id.toString(),
    trang_thai: tv.trang_thai || 'da_tham_gia',
    ngay_tham_gia: tv.ngay_tham_gia,
    tai_khoan: tv.tai_khoan
      ? {
          id: tv.tai_khoan.id.toString(),
          ten_dang_nhap: tv.tai_khoan.ten_dang_nhap,
          ho_ten: tv.tai_khoan.ho_ten,
          email: tv.tai_khoan.email,
          anh_dai_dien: tv.tai_khoan.anh_dai_dien,
        }
      : null,
  })),
  tin_nhan_cuoi:
    g.tin_nhans && g.tin_nhans.length > 0
      ? {
          id: g.tin_nhans[0].id.toString(),
          noi_dung: g.tin_nhans[0].noi_dung,
          loai_tin_nhan: g.tin_nhans[0].loai_tin_nhan || 'van_ban',
          created_at: g.tin_nhans[0].created_at,
          nguoi_gui: g.tin_nhans[0].nguoi_gui
            ? {
                id: g.tin_nhans[0].nguoi_gui.id.toString(),
                ho_ten: g.tin_nhans[0].nguoi_gui.ho_ten,
              }
            : null,
        }
      : null,
});

// @desc  Lấy danh sách nhóm chat mà người dùng đã tham gia (PB12 - UI_24)
// @route GET /api/chat/groups
export const getMyChatGroups = async (req, res) => {
  try {
    const userId = BigInt(req.user.id);

    const groups = await prisma.nhom_tro_chuyens.findMany({
      where: {
        thanh_viens: {
          some: { tai_khoan_id: userId, trang_thai: 'da_tham_gia' },
        },
      },
      orderBy: { created_at: 'desc' },
      include: {
        lich_trinh: {
          include: {
            tinh_thanh: { select: { id: true, ten_tinh_thanh: true } },
          },
        },
        thanh_viens: {
          include: {
            tai_khoan: {
              select: {
                id: true,
                ten_dang_nhap: true,
                ho_ten: true,
                email: true,
                anh_dai_dien: true,
              },
            },
          },
        },
        tin_nhans: {
          orderBy: { created_at: 'desc' },
          take: 1,
          include: {
            nguoi_gui: {
              select: { id: true, ho_ten: true },
            },
          },
        },
      },
    });

    res.json({
      success: true,
      message: 'Lấy danh sách nhóm chat thành công',
      data: groups.map(formatGroup),
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc  Lấy danh sách lời mời vào nhóm đang chờ xác nhận
// @route GET /api/chat/invitations
export const getPendingInvitations = async (req, res) => {
  try {
    const userId = BigInt(req.user.id);
    const invites = await prisma.nhom_tro_chuyens.findMany({
      where: {
        thanh_viens: {
          some: { tai_khoan_id: userId, trang_thai: 'cho_xac_nhan' },
        },
      },
      orderBy: { created_at: 'desc' },
      include: {
        lich_trinh: {
          include: {
            tinh_thanh: { select: { id: true, ten_tinh_thanh: true } },
          },
        },
        thanh_viens: {
          include: {
            tai_khoan: {
              select: {
                id: true,
                ten_dang_nhap: true,
                ho_ten: true,
                email: true,
                anh_dai_dien: true,
              },
            },
          },
        },
      },
    });
    res.json({
      success: true,
      data: invites.map(formatGroup),
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc  Tạo nhóm chat mới (PB12 - UI_24)
// @route POST /api/chat/groups
export const createChatGroup = async (req, res) => {
  try {
    const userId = req.user.id.toString();
    const { ten_nhom, thanh_vien_ids } = req.body;

    if (!ten_nhom || !ten_nhom.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Vui lòng nhập tên nhóm trò chuyện',
      });
    }

    const invitedIds = [];
    if (Array.isArray(thanh_vien_ids)) {
      thanh_vien_ids.forEach((id) => {
        if (id && !isNaN(id) && id.toString() !== userId && !invitedIds.includes(id.toString())) {
          invitedIds.push(id.toString());
        }
      });
    }

    const newGroup = await prisma.$transaction(async (tx) => {
      const group = await tx.nhom_tro_chuyens.create({
        data: {
          ten_nhom: ten_nhom.trim(),
        },
      });

      await tx.thanh_vien_nhoms.create({
        data: {
          nhom_id: group.id,
          tai_khoan_id: BigInt(userId),
          trang_thai: 'da_tham_gia',
        },
      });

      for (const mId of invitedIds) {
        const userExists = await tx.tai_khoans.findUnique({
          where: { id: BigInt(mId) },
        });
        if (userExists) {
          await tx.thanh_vien_nhoms.create({
            data: {
              nhom_id: group.id,
              tai_khoan_id: BigInt(mId),
              trang_thai: 'cho_xac_nhan',
            },
          });
        }
      }

      return await tx.nhom_tro_chuyens.findUnique({
        where: { id: group.id },
        include: {
          thanh_viens: {
            include: {
              tai_khoan: {
                select: {
                  id: true,
                  ten_dang_nhap: true,
                  ho_ten: true,
                  email: true,
                  anh_dai_dien: true,
                },
              },
            },
          },
          tin_nhans: true,
        },
      });
    });

    const io = req.app.get('io');
    for (const mId of invitedIds) {
      await createAndEmitNotification(io, {
        tai_khoan_id: mId,
        tieu_de: 'Lời mời tham gia nhóm trò chuyện',
        noi_dung: `${req.user.ho_ten} đã mời bạn tham gia nhóm "${newGroup.ten_nhom}"`,
        loai_thong_bao: 'moi_nhom_chat',
        du_lieu: {
          nhom_id: newGroup.id.toString(),
          ten_nhom: newGroup.ten_nhom,
          nguoi_moi: req.user.ho_ten,
        },
      }).catch(() => {});
    }

    res.status(201).json({
      success: true,
      message: 'Tạo nhóm trò chuyện mới thành công',
      data: formatGroup(newGroup),
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc  Thêm thành viên vào nhóm chat (PB12 - UI_24)
// @route POST /api/chat/groups/:id/members
export const addGroupMember = async (req, res) => {
  try {
    const groupId = BigInt(req.params.id);
    const currentUserId = req.user.id;
    const { tai_khoan_id, identifier } = req.body;

    // Bảo mật: Chỉ thành viên hiện tại mới có quyền thêm thành viên khác
    const isMember = await checkGroupMembership(groupId, currentUserId);
    if (!isMember) {
      return res.status(403).json({
        success: false,
        message: 'Bạn không phải thành viên của nhóm này nên không có quyền thêm người mới',
      });
    }

    let targetUser = null;
    if (tai_khoan_id && !isNaN(tai_khoan_id)) {
      targetUser = await prisma.tai_khoans.findUnique({
        where: { id: BigInt(tai_khoan_id) },
      });
    } else if (identifier && identifier.trim()) {
      const cleanId = identifier.trim();
      targetUser = await prisma.tai_khoans.findFirst({
        where: {
          OR: [
            { ten_dang_nhap: { equals: cleanId, mode: 'insensitive' } },
            { email: { equals: cleanId, mode: 'insensitive' } },
          ],
        },
      });
    }

    if (!targetUser) {
      return res.status(404).json({
        success: false,
        message: 'Không tìm thấy tài khoản thành viên cần thêm',
      });
    }

    const existingMembership = await prisma.thanh_vien_nhoms.findUnique({
      where: {
        nhom_id_tai_khoan_id: {
          nhom_id: groupId,
          tai_khoan_id: targetUser.id,
        },
      },
    });
    if (existingMembership) {
      return res.status(400).json({
        success: false,
        message:
          existingMembership.trang_thai === 'cho_xac_nhan'
            ? 'Đã gửi lời mời tới người dùng này, đang chờ xác nhận'
            : 'Người dùng này đã là thành viên trong nhóm',
      });
    }

    const group = await prisma.nhom_tro_chuyens.findUnique({
      where: { id: groupId },
    });

    await prisma.thanh_vien_nhoms.create({
      data: {
        nhom_id: groupId,
        tai_khoan_id: targetUser.id,
        trang_thai: 'cho_xac_nhan',
      },
    });

    const io = req.app.get('io');
    await createAndEmitNotification(io, {
      tai_khoan_id: targetUser.id.toString(),
      tieu_de: 'Lời mời tham gia nhóm trò chuyện',
      noi_dung: `${req.user.ho_ten} đã mời bạn tham gia nhóm "${group?.ten_nhom || 'Trò chuyện'}"`,
      loai_thong_bao: 'moi_nhom_chat',
      du_lieu: {
        nhom_id: groupId.toString(),
        ten_nhom: group?.ten_nhom || '',
        nguoi_moi: req.user.ho_ten,
      },
    }).catch(() => {});

    res.status(201).json({
      success: true,
      message: `Đã gửi lời mời tới ${targetUser.ho_ten}`,
      data: {
        tai_khoan_id: targetUser.id.toString(),
        trang_thai: 'cho_xac_nhan',
        tai_khoan: {
          id: targetUser.id.toString(),
          ten_dang_nhap: targetUser.ten_dang_nhap,
          ho_ten: targetUser.ho_ten,
          email: targetUser.email,
          anh_dai_dien: targetUser.anh_dai_dien,
        },
      },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc  Chấp nhận hoặc từ chối lời mời tham gia nhóm chat
// @route POST /api/chat/groups/:id/respond
export const respondGroupInvitation = async (req, res) => {
  try {
    const groupId = BigInt(req.params.id);
    const userId = BigInt(req.user.id);
    const { action } = req.body;

    if (!['accept', 'decline'].includes(action)) {
      return res.status(400).json({
        success: false,
        message: 'Hành động không hợp lệ (chỉ chấp nhận accept hoặc decline)',
      });
    }

    const membership = await prisma.thanh_vien_nhoms.findUnique({
      where: {
        nhom_id_tai_khoan_id: {
          nhom_id: groupId,
          tai_khoan_id: userId,
        },
      },
    });

    if (!membership || membership.trang_thai !== 'cho_xac_nhan') {
      return res.status(404).json({
        success: false,
        message: 'Không tìm thấy lời mời đang chờ xác nhận cho nhóm này',
      });
    }

    if (action === 'accept') {
      await prisma.thanh_vien_nhoms.update({
        where: {
          nhom_id_tai_khoan_id: {
            nhom_id: groupId,
            tai_khoan_id: userId,
          },
        },
        data: {
          trang_thai: 'da_tham_gia',
          ngay_tham_gia: new Date(),
        },
      });
    } else {
      await prisma.thanh_vien_nhoms.delete({
        where: {
          nhom_id_tai_khoan_id: {
            nhom_id: groupId,
            tai_khoan_id: userId,
          },
        },
      });
    }

    // Đánh dấu đã đọc các thông báo lời mời nhóm này
    await prisma.thong_baos.updateMany({
      where: {
        tai_khoan_id: userId,
        loai_thong_bao: 'moi_nhom_chat',
        da_doc: false,
      },
      data: { da_doc: true, read_at: new Date() },
    });

    if (action === 'accept') {
      const io = req.app.get('io');
      if (io) {
        io.to(`group_${groupId.toString()}`).emit('group_member_updated', {
          groupId: groupId.toString(),
          tai_khoan_id: userId.toString(),
          trang_thai: 'da_tham_gia',
        });
      }
    }

    res.json({
      success: true,
      message:
        action === 'accept'
          ? 'Đã tham gia nhóm trò chuyện thành công'
          : 'Đã từ chối lời mời tham gia nhóm',
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc  Tham gia nhóm trò chuyện thông qua link mời / mã QR
// @route POST /api/chat/groups/:id/join
export const joinGroupByLink = async (req, res) => {
  try {
    const groupId = BigInt(req.params.id);
    const userId = BigInt(req.user.id);

    const group = await prisma.nhom_tro_chuyens.findUnique({
      where: { id: groupId },
    });

    if (!group) {
      return res.status(404).json({
        success: false,
        message: 'Không tìm thấy nhóm trò chuyện hoặc nhóm đã bị giải tán',
      });
    }

    const existing = await prisma.thanh_vien_nhoms.findUnique({
      where: {
        nhom_id_tai_khoan_id: {
          nhom_id: groupId,
          tai_khoan_id: userId,
        },
      },
    });

    if (!existing) {
      return res.status(403).json({
        success: false,
        message: 'Bạn chưa được mời vào nhóm trò chuyện này',
        data: null,
      });
    }

    const alreadyJoined = existing.trang_thai === 'da_tham_gia';

    if (!alreadyJoined) {
      await prisma.thanh_vien_nhoms.update({
        where: {
          nhom_id_tai_khoan_id: {
            nhom_id: groupId,
            tai_khoan_id: userId,
          },
        },
        data: {
          trang_thai: 'da_tham_gia',
          ngay_tham_gia: new Date(),
        },
      });

      const io = req.app.get('io');
      if (io) {
        io.to(`group_${groupId.toString()}`).emit('group_member_updated', {
          groupId: groupId.toString(),
          tai_khoan_id: userId.toString(),
          trang_thai: 'da_tham_gia',
        });
      }
    }

    const updatedGroup = await prisma.nhom_tro_chuyens.findUnique({
      where: { id: groupId },
      include: {
        lich_trinh: {
          select: { id: true, ten_lich_trinh: true, ngay_bat_dau: true, ngay_ket_thuc: true },
        },
        thanh_viens: {
          include: {
            tai_khoan: { select: { id: true, ten_dang_nhap: true, ho_ten: true, anh_dai_dien: true } },
          },
        },
        tin_nhans: {
          orderBy: { created_at: 'desc' },
          take: 1,
          include: {
            nguoi_gui: { select: { id: true, ho_ten: true } },
          },
        },
      },
    });

    return res.json({
      success: true,
      message: alreadyJoined
        ? 'Bạn đã là thành viên của nhóm này'
        : `Đã tham gia nhóm "${group.ten_nhom}" thành công!`,
      data: formatGroup(updatedGroup),
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

// @desc  Đổi tên nhóm trò chuyện
// @route PATCH /api/chat/groups/:id
export const renameChatGroup = async (req, res) => {
  try {
    const groupId = BigInt(req.params.id);
    const { ten_nhom } = req.body;

    const isMember = await checkGroupMembership(groupId, req.user.id);
    if (!isMember) {
      return res.status(403).json({
        success: false,
        message: 'Bạn không phải thành viên của nhóm này',
      });
    }

    if (!ten_nhom || !ten_nhom.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Tên nhóm không được để trống',
      });
    }

    const updated = await prisma.nhom_tro_chuyens.update({
      where: { id: groupId },
      data: { ten_nhom: ten_nhom.trim() },
    });

    res.json({
      success: true,
      message: 'Đổi tên nhóm thành công',
      data: { id: updated.id.toString(), ten_nhom: updated.ten_nhom },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc  Gắn hoặc gỡ lịch trình chính của nhóm (cho phép các thành viên cùng xem & chỉnh sửa)
// @route PATCH /api/chat/groups/:id/itinerary
export const setGroupItinerary = async (req, res) => {
  try {
    const groupId = BigInt(req.params.id);
    const { lich_trinh_id } = req.body;

    const isMember = await checkGroupMembership(groupId, req.user.id);
    if (!isMember) {
      return res.status(403).json({
        success: false,
        message: 'Bạn không phải thành viên của nhóm này',
      });
    }

    let targetTripId = null;
    if (lich_trinh_id !== undefined && lich_trinh_id !== null && lich_trinh_id !== '') {
      const parsedTripId = parsePositiveBigInt(lich_trinh_id);
      if (!parsedTripId) {
        return res.status(400).json({
          success: false,
          message: 'Mã lịch trình không hợp lệ',
        });
      }
      const trip = await prisma.lich_trinhs.findUnique({
        where: { id: parsedTripId },
      });
      if (!trip) {
        return res.status(404).json({
          success: false,
          message: 'Không tìm thấy lịch trình được chọn',
        });
      }
      if (trip.tai_khoan_id !== BigInt(req.user.id)) {
        return res.status(403).json({
          success: false,
          message: 'Bạn chỉ có thể gắn lịch trình thuộc sở hữu của mình vào nhóm',
        });
      }
      targetTripId = trip.id;
    }

    const updated = await prisma.nhom_tro_chuyens.update({
      where: { id: groupId },
      data: { lich_trinh_id: targetTripId },
      include: {
        lich_trinh: {
          include: {
            tinh_thanh: { select: { id: true, ten_tinh_thanh: true } },
          },
        },
      },
    });

    const formattedTrip = updated.lich_trinh
      ? {
          id: updated.lich_trinh.id.toString(),
          ten_lich_trinh: updated.lich_trinh.ten_lich_trinh,
          ngay_bat_dau: updated.lich_trinh.ngay_bat_dau,
          ngay_ket_thuc: updated.lich_trinh.ngay_ket_thuc,
          tinh_thanh: updated.lich_trinh.tinh_thanh
            ? {
                id: updated.lich_trinh.tinh_thanh.id.toString(),
                ten_tinh_thanh: updated.lich_trinh.tinh_thanh.ten_tinh_thanh,
              }
            : null,
        }
      : null;

    const io = req.app.get('io');
    if (io) {
      io.to(`group_${groupId.toString()}`).emit('group_itinerary_updated', {
        groupId: groupId.toString(),
        lich_trinh: formattedTrip,
      });
    }

    if (formattedTrip) {
      const sysMsg = await prisma.tin_nhans.create({
        data: {
          nhom_id: groupId,
          nguoi_gui_id: BigInt(req.user.id),
          noi_dung: `Đã gắn lịch trình chính cho nhóm: ${formattedTrip.ten_lich_trinh}`,
          loai_tin_nhan: 'lich_trinh',
          tep_dinh_kem: {
            id: formattedTrip.id,
            ten: formattedTrip.ten_lich_trinh,
            subtitle: formattedTrip.tinh_thanh?.ten_tinh_thanh || 'Lịch trình nhóm',
          },
        },
        include: {
          nguoi_gui: { select: { id: true, ho_ten: true, anh_dai_dien: true } },
        },
      });
      if (io) {
        io.to(`group_${groupId.toString()}`).emit('new_message', formatMessage(sysMsg));
      }
    }

    res.json({
      success: true,
      message: formattedTrip
        ? 'Đã gắn lịch trình chính cho nhóm'
        : 'Đã gỡ lịch trình chính khỏi nhóm',
      data: {
        id: updated.id.toString(),
        lich_trinh: formattedTrip,
      },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc  Rời khỏi nhóm trò chuyện
// @route DELETE /api/chat/groups/:id/leave
export const leaveChatGroup = async (req, res) => {
  try {
    const groupId = BigInt(req.params.id);
    const userId = BigInt(req.user.id);

    const isMember = await checkGroupMembership(groupId, req.user.id);
    if (!isMember) {
      return res.status(403).json({
        success: false,
        message: 'Bạn không phải thành viên của nhóm này',
      });
    }

    await prisma.thanh_vien_nhoms.delete({
      where: {
        nhom_id_tai_khoan_id: {
          nhom_id: groupId,
          tai_khoan_id: userId,
        },
      },
    });

    // Nếu nhóm không còn thành viên nào (kể cả lời mời chờ), dọn dẹp xóa nhóm rỗng
    const remainingCount = await prisma.thanh_vien_nhoms.count({
      where: { nhom_id: groupId },
    });
    if (remainingCount === 0) {
      await prisma.nhom_tro_chuyens.delete({ where: { id: groupId } });
    } else {
      const io = req.app.get('io');
      if (io) {
        io.to(`group_${groupId.toString()}`).emit('group_member_updated', {
          groupId: groupId.toString(),
          removed_id: userId.toString(),
        });
      }
    }

    res.json({
      success: true,
      message: 'Bạn đã rời khỏi nhóm trò chuyện',
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc  Lấy lịch sử tin nhắn của nhóm (Bảo mật thành viên)
// @route GET /api/chat/groups/:id/messages
export const getGroupMessages = async (req, res) => {
  try {
    const groupId = BigInt(req.params.id);
    const currentUserId = req.user.id;

    // Chạy song song kiểm tra thành viên & tải tin nhắn để giảm 50% độ trễ Supabase
    const [isMember, messages] = await Promise.all([
      checkGroupMembership(groupId, currentUserId),
      prisma.tin_nhans.findMany({
        where: { nhom_id: groupId },
        orderBy: { created_at: 'asc' },
        include: {
          nguoi_gui: {
            select: {
              id: true,
              ho_ten: true,
              anh_dai_dien: true,
            },
          },
        },
      }),
    ]);

    if (!isMember) {
      return res.status(403).json({
        success: false,
        message: 'Từ chối truy cập: Bạn không phải thành viên của phòng chat này',
      });
    }

    res.json({
      success: true,
      message: 'Lấy lịch sử tin nhắn thành công',
      data: messages.map(formatMessage),
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc  Gửi tin nhắn qua REST API (hỗ trợ văn bản, thẻ lịch trình, thẻ địa điểm)
// @route POST /api/chat/groups/:id/messages
export const sendMessageRest = async (req, res) => {
  try {
    const groupId = BigInt(req.params.id);
    const currentUserId = req.user.id;
    const { noi_dung, loai_tin_nhan = 'van_ban', tep_dinh_kem = null } = req.body;

    const isMember = await checkGroupMembership(groupId, currentUserId);
    if (!isMember) {
      return res.status(403).json({
        success: false,
        message: 'Từ chối truy cập: Bạn không phải thành viên của phòng chat này',
      });
    }

    if (!noi_dung || !noi_dung.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Nội dung tin nhắn không được để trống',
      });
    }

    const newMsg = await prisma.tin_nhans.create({
      data: {
        nhom_id: groupId,
        nguoi_gui_id: BigInt(currentUserId),
        noi_dung: noi_dung.trim(),
        loai_tin_nhan,
        ...(tep_dinh_kem ? { tep_dinh_kem } : {}),
      },
      include: {
        nguoi_gui: {
          select: { id: true, ho_ten: true, anh_dai_dien: true },
        },
      },
    });

    const formatted = formatMessage(newMsg);

    const io = req.app.get('io');
    if (io) {
      io.to(`group_${groupId.toString()}`).emit('new_message', formatted);
    }

    res.status(201).json({
      success: true,
      message: 'Gửi tin nhắn thành công',
      data: formatted,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc  Upload và gửi hình ảnh vào nhóm chat
// @route POST /api/chat/groups/:id/upload-image
export const uploadChatImage = async (req, res) => {
  try {
    const groupId = BigInt(req.params.id);
    const currentUserId = req.user.id;

    const isMember = await checkGroupMembership(groupId, currentUserId);
    if (!isMember) {
      return res.status(403).json({
        success: false,
        message: 'Từ chối truy cập: Bạn không phải thành viên của phòng chat này',
      });
    }

    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: 'Vui lòng chọn file hình ảnh',
      });
    }

    let finalUrl = null;
    try {
      finalUrl = await uploadImageToSupabase(
        req.file.buffer,
        `chat_${groupId.toString()}_${Date.now()}_${req.file.originalname}`,
        req.file.mimetype
      );
    } catch (e) {
      console.warn('Lỗi upload ảnh chat lên Supabase, fallback local:', e.message);
    }

    if (!finalUrl) {
      const uploadDir = path.join(process.cwd(), 'uploads/chat');
      if (!fs.existsSync(uploadDir)) {
        fs.mkdirSync(uploadDir, { recursive: true });
      }
      const ext = path.extname(req.file.originalname) || '.jpg';
      const fileName = `chat_${groupId.toString()}_${Date.now()}${ext}`;
      fs.writeFileSync(path.join(uploadDir, fileName), req.file.buffer);
      finalUrl = `/uploads/chat/${fileName}`;
    }

    const newMsg = await prisma.tin_nhans.create({
      data: {
        nhom_id: groupId,
        nguoi_gui_id: BigInt(currentUserId),
        noi_dung: req.body?.caption?.trim() || 'Đã gửi một hình ảnh',
        loai_tin_nhan: 'hinh_anh',
        tep_dinh_kem: { url: finalUrl },
      },
      include: {
        nguoi_gui: {
          select: { id: true, ho_ten: true, anh_dai_dien: true },
        },
      },
    });

    const formatted = formatMessage(newMsg);
    const io = req.app.get('io');
    if (io) {
      io.to(`group_${groupId.toString()}`).emit('new_message', formatted);
    }

    res.status(201).json({
      success: true,
      message: 'Gửi hình ảnh thành công',
      data: formatted,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc  Tìm kiếm người dùng khác để mời vào nhóm chat
// @route GET /api/chat/users?search=...
export const searchChatUsers = async (req, res) => {
  try {
    const currentUserId = BigInt(req.user.id);
    const { search } = req.query;

    const users = await prisma.tai_khoans.findMany({
      where: {
        id: { not: currentUserId },
        trang_thai: 'hoat_dong',
        ...(search?.trim()
          ? {
              OR: [
                { ho_ten: { contains: search.trim(), mode: 'insensitive' } },
                { ten_dang_nhap: { contains: search.trim(), mode: 'insensitive' } },
                { email: { contains: search.trim(), mode: 'insensitive' } },
              ],
            }
          : {}),
      },
      take: 15,
      select: {
        id: true,
        ten_dang_nhap: true,
        ho_ten: true,
        email: true,
        anh_dai_dien: true,
      },
    });

    res.json({
      success: true,
      data: users.map((u) => ({ ...u, id: u.id.toString() })),
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};
