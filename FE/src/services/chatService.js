import api from './api';

export const chatService = {
  // Lấy danh sách nhóm chat của tôi (PB12 - UI_24)
  getMyGroups: async () => {
    return await api.get('/chat/groups');
  },

  // Lấy danh sách lời mời vào nhóm đang chờ xác nhận
  getPendingInvitations: async () => {
    return await api.get('/chat/invitations');
  },

  // Tạo nhóm chat mới
  createGroup: async (data) => {
    return await api.post('/chat/groups', data);
  },

  // Mời thành viên vào nhóm (chờ xác nhận)
  addMember: async (groupId, payload) => {
    return await api.post(`/chat/groups/${groupId}/members`, payload);
  },

  // Chấp nhận hoặc từ chối lời mời vào nhóm
  respondInvitation: async (groupId, action) => {
    return await api.post(`/chat/groups/${groupId}/respond`, { action });
  },

  // Tham gia nhóm qua link mời / mã QR
  joinGroupByLink: async (groupId) => {
    return await api.post(`/chat/groups/${groupId}/join`);
  },

  // Đổi tên nhóm
  renameGroup: async (groupId, ten_nhom) => {
    return await api.patch(`/chat/groups/${groupId}`, { ten_nhom });
  },

  // Gắn hoặc gỡ lịch trình chính của nhóm
  setGroupItinerary: async (groupId, lich_trinh_id) => {
    return await api.patch(`/chat/groups/${groupId}/itinerary`, { lich_trinh_id });
  },

  // Rời nhóm
  leaveGroup: async (groupId) => {
    return await api.delete(`/chat/groups/${groupId}/leave`);
  },

  // Lấy lịch sử tin nhắn của nhóm
  getMessages: async (groupId) => {
    return await api.get(`/chat/groups/${groupId}/messages`);
  },

  // Gửi tin nhắn qua REST (hỗ trợ văn bản, thẻ lịch trình, thẻ địa điểm)
  sendMessageRest: async (groupId, payload) => {
    const body = typeof payload === 'string' ? { noi_dung: payload } : payload;
    return await api.post(`/chat/groups/${groupId}/messages`, body);
  },

  // Upload và gửi hình ảnh vào nhóm chat
  uploadChatImage: async (groupId, file, caption = '') => {
    const formData = new FormData();
    formData.append('image', file);
    if (caption) formData.append('caption', caption);
    return await api.post(`/chat/groups/${groupId}/upload-image`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
  },

  // Tìm kiếm người dùng để mời vào nhóm
  searchUsers: async (search = '') => {
    return await api.get('/chat/users', { params: { search } });
  },
};

export default chatService;
