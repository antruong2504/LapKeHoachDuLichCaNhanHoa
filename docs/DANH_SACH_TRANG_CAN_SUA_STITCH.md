# DANH SÁCH RÀ SOÁT & CHỈNH SỬA TỪNG TRANG THEO STITCH

Dùng danh sách này để kiểm tra từng trang một trên trình duyệt (`http://localhost:3000`). Trang nào đã kiểm tra ổn thì đánh dấu `[x]`, trang nào lỗi thì nhắn số thứ tự hoặc tên trang kèm ảnh/mô tả để sửa dứt điểm.

---

## A. GIAO DIỆN KHÁCH VÃNG LAI & KHÁCH HÀNG (16 trang)

1. [x] **Trang chủ (`UI_03`, `UI_08`)** — `/` — `FE/src/pages/HomePage.jsx`
2. [x] **Đăng ký (`UI_01`)** — `/register` — `FE/src/pages/RegisterPage.jsx`
3. [x] **Đăng nhập (`UI_02`)** — `/login` — `FE/src/pages/LoginPage.jsx`
4. [x] **Tìm kiếm & lọc địa điểm (`UI_04`, `UI_09`)** — `/destinations` — `FE/src/pages/DestinationsPage.jsx`
5. [x] **Chi tiết địa điểm (`UI_05`, `UI_10`, `UI_16`)** — `/destinations/:id` — `FE/src/pages/DestinationDetailPage.jsx`
6. [x] **Dự báo thời tiết (`UI_06`, `UI_11`)** — `/weather` — `FE/src/pages/WeatherPage.jsx`
7. [x] **Bản đồ & lộ trình (`UI_07`, `UI_12`)** — `/map` — `FE/src/pages/MapRoutePage.jsx`
8. [x] **Hồ sơ & Đổi mật khẩu (`UI_13`, `UI_14`)** — `/profile` — `FE/src/pages/ProfilePage.jsx`
9. [x] **Địa điểm yêu thích (`UI_15`)** — `/favorites` — `FE/src/pages/FavoritesPage.jsx`
10. [ ] **Tạo lịch trình bằng AI (`UI_17`, `UI_18`)** — `/trips/ai-create` — `FE/src/pages/TripPlannerPage.jsx` *(giữ nguyên luồng AI)*
11. [ ] **Tạo lịch trình thủ công (`UI_19`)** — `/trips/manual-create` — `FE/src/pages/ManualTripCreatePage.jsx`
12. [x] **Lịch trình của tôi (`UI_20`)** — `/my-trips` — `FE/src/pages/MyTripsPage.jsx`
13. [x] **Chi tiết & sửa lịch trình (`UI_21`, `UI_22`)** — `/my-trips/:id` — `FE/src/pages/TripDetailPage.jsx`
14. [ ] **Cẩm nang du lịch (`UI_23`)** — `/guides` — `FE/src/pages/GuidesPage.jsx`
15. [ ] **Trò chuyện nhóm (`UI_24`)** — `/chat` — `FE/src/pages/ChatPage.jsx`
16. [ ] **Thông báo (`UI_25`)** — `/notifications` — `FE/src/pages/NotificationsPage.jsx`
17. [ ] **Trang 404** — `/khong-ton-tai` — `FE/src/pages/NotFoundPage.jsx`

---

## B. GIAO DIỆN QUẢN TRỊ VIÊN - ADMIN (6 trang)

18. [ ] **Tổng quan & Thống kê (`UI_26`)** — `/admin` — `FE/src/pages/admin/AdminDashboardPage.jsx`
19. [ ] **Quản lý địa điểm (`UI_27`, `UI_28`)** — `/admin/destinations` — `FE/src/pages/admin/AdminDestinationsPage.jsx`
20. [ ] **Quản lý danh mục (`UI_29`, `UI_30`)** — `/admin/categories` — `FE/src/pages/admin/AdminCategoriesPage.jsx`
21. [ ] **Quản lý tài khoản (`UI_31–33`)** — `/admin/users` — `FE/src/pages/admin/AdminUsersPage.jsx`
22. [ ] **Quản lý cẩm nang (`UI_34–36`)** — `/admin/guides` — `FE/src/pages/admin/AdminGuidesPage.jsx`
23. [ ] **Quản lý đánh giá (`UI_37–39`)** — `/admin/reviews` — `FE/src/pages/admin/AdminReviewsPage.jsx`
