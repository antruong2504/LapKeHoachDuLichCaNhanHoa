import api from './api';

export const weatherService = {
  // Lấy dự báo thời tiết theo tỉnh thành hoặc tọa độ (PB07)
  getWeather: async (params = {}) => {
    return await api.get('/weather', { params });
  },

  // Kiểm tra cảnh báo mưa bão cho lịch trình của thành viên (PB07 + PB13)
  checkTripAlerts: async () => {
    return await api.post('/weather/check-trip-alerts');
  },
};

export default weatherService;
