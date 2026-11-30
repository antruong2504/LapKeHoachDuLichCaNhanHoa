import api from './api';

export const reviewService = {
  // Gửi đánh giá 1-5 sao (có thể kèm FormData ảnh) cho địa điểm (PB10 - UI_16)
  createReview: async (data) => {
    if (data instanceof FormData) {
      return await api.post('/reviews', data, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
    }
    return await api.post('/reviews', data);
  },

  // Cập nhật đánh giá của chính mình (PB10)
  updateReview: async (reviewId, data) => {
    if (data instanceof FormData) {
      return await api.put(`/reviews/${reviewId}`, data, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
    }
    return await api.put(`/reviews/${reviewId}`, data);
  },

  // Lấy danh sách đánh giá của 1 địa điểm
  getReviewsByDestination: async (diaDiemId) => {
    return await api.get(`/reviews/destination/${diaDiemId}`);
  },

  // Xóa đánh giá
  deleteReview: async (reviewId) => {
    return await api.delete(`/reviews/${reviewId}`);
  },
};

export default reviewService;
