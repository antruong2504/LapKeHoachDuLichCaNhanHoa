# ĐÁNH GIÁ CÁC TÍNH NĂNG GIAO DIỆN TỪ STITCH & LỘ TRÌNH HOÀN THIỆN DỰ ÁN

Tài liệu này tổng hợp các thành phần xuất hiện trong bản thiết kế **Stitch (`Recreate_Stitch_Design.zip`)** so với hệ thống Backend/Frontend hiện tại và quy chuẩn đồ án tại `AGENTS.md`, giúp bạn quyết định **nên làm tiếp chức năng nào** và **cần làm gì để hoàn thiện dự án**.

---

## 1. CÁC THÀNH PHẦN GIAO DIỆN STITCH CHƯA CÓ API BACKEND (ĐANG ĐỂ HIỂN THỊ)

| STT | Màn hình | Thành phần / Nút trên Stitch | Trạng thái hiện tại | Khuyến nghị | Lý do & Đối chiếu `AGENTS.md` |
| :-: | :--- | :--- | :--- | :--- | :--- |
| 1 | `UI_26` Admin Tổng quan | Nút **Xuất báo cáo PDF/Excel** | Đã gắn `window.print()` xuất PDF nhanh; chưa có file Excel `.xlsx`. | **Có thể làm thêm (Nhẹ)** | Hữu ích khi bảo vệ đồ án, không vi phạm scope `AGENTS.md`. Có thể dùng `xlsx` ở FE xuất từ `stats`. |
| 2 | `UI_27 / UI_31 / UI_37` Admin | Nút **Xuất CSV/Excel** | Chưa có API/hàm export CSV bảng dữ liệu. | **Tùy chọn** | Nếu cần báo cáo nhanh có thể export trực tiếp mảng dữ liệu trang hiện tại ở FE. |
| 3 | `UI_29 / UI_37` Admin | Trang **Cấu hình thuật toán AI** (`AiFilterConfigPage`) | Chỉ là màn hình mockup tĩnh trong Stitch. | **KHÔNG nên làm** | Ngoài phạm vi 20 PB (`PB01–PB20`), dễ gây scope creep và không có bảng DB tương ứng trong 22 bảng. |
| 4 | `UI_13` Hồ sơ cá nhân | **Điểm thưởng / Hạng thành viên (Bạc/Vàng)** & **Định danh CCCD** | Không có cột trong `tai_khoans`. | **KHÔNG nên làm** | Không nằm trong 22 bảng MySQL/Prisma (`Nhom1_6.ProjectDatabase.docx`) và không có trong `PB03`. |
| 5 | `UI_20` Lịch trình của tôi | Bộ lọc trạng thái **Sắp tới / Đang diễn ra / Đã hoàn thành** | Hiện lọc theo **Tất cả / Do AI tạo / Tự tạo thủ công**. | **Có thể làm (Nhẹ)** | Có thể tính trực tiếp ở FE từ `ngay_bat_dau` và `ngay_ket_thuc` so với ngày hiện tại (UTC+7), không cần sửa DB. |
| 6 | `UI_24` Trò chuyện nhóm | **AI Assistant tự động tổng hợp quỹ nhóm** | Chưa có API. | **TUYỆT ĐỐI KHÔNG làm** | Vi phạm **Critical Guardrail #3** trong `AGENTS.md`: *"KHÔNG thêm quản lý chi tiêu thực tế / chia tiền nhóm"*. |
| 7 | `UI_25` Thông báo | Công tắc **Chế độ máy bay** & nút **Mở mã vé điện tử** | Chưa có API. | **TUYỆT ĐỐI KHÔNG làm** | Vi phạm **Critical Guardrail #3** trong `AGENTS.md`: *"KHÔNG thêm đặt phòng khách sạn, vé xe, đặt tour"*. |
| 8 | `UI_16` Đánh giá địa điểm | **Đính kèm hình ảnh thực tế** trong đánh giá | Bảng `danh_gias` hiện chỉ lưu `so_sao`, `noi_dung`. | **Không bắt buộc** | Bảng `danh_gias` theo `Nhom1_6.ProjectDatabase.docx` không có bảng ảnh đánh giá; giữ đúng 22 bảng chuẩn. |

---

## 2. CÁC VIỆC CẦN LÀM ĐỂ HOÀN THIỆN DỰ ÁN 100%

Theo `TIEN_DO_DU_AN.md`, toàn bộ **20/20 Product Backlog (`PB01–PB20`)** và **22/22 bảng Supabase** đã được xây dựng xong. Để chốt nghiệm thu và bảo vệ đồ án mượt mà, bạn chỉ cần rà soát các đầu việc sau:

1. **Kiểm thử End-to-End (E2E) trên trình duyệt với dữ liệu thật:**
   - Chạy song song `BE` (cổng `5000`) và `FE` (Vite).
   - Test đủ 3 luồng: **Khách vãng lai** (`UI_01–07`), **Khách hàng** (`UI_08–25`), **Admin** (`UI_26–39`).
   - Kiểm tra đặc biệt:
     - `UI_06 / UI_11`: Thời tiết hiển thị đủ **7 ngày**, nút **Thử lại** hoạt động khi mất kết nối.
     - `UI_07 / UI_12`: Bản đồ OSRM + kéo thả `@dnd-kit` + **không có Footer**.
     - `UI_15`: Trang Yêu thích lọc chip danh mục, điểm TB và xóa nhanh bằng nút thùng rác.
     - `UI_17 / UI_18`: Lập lịch bằng Gemini AI, cảnh báo vượt ngân sách, tạo lại ngày và lưu vào `lich_trinhs`.
     - `UI_24 / UI_25`: Chat nhóm & Thông báo realtime qua `socket.io` (múi giờ UTC+7).
2. **Kiểm tra dữ liệu mẫu (Seeder `BE/prisma/seed.js`):**
   - Đảm bảo mỗi tỉnh/thành phổ biến (Đà Nẵng, Quảng Nam, Thừa Thiên Huế, Lâm Đồng, Lào Cai, Kiên Giang, Hà Nội...) có đủ địa điểm có tọa độ (`vi_do`, `kinh_do`) và ảnh đẹp để `UI_03–05`, `UI_07`, `UI_17` hiển thị đầy đủ.
3. **Hoàn thiện nút "Xuất Excel/CSV" ở Admin (nếu muốn):**
   - Chỉ mất ~30 phút dùng thư viện thuần CSV (BOM UTF-8) ở Frontend để nút xuất báo cáo ở `UI_26` tải được file `.csv` mở được bằng Excel tiếng Việt không lỗi font.
4. **Chuẩn bị tài liệu & kịch bản Demo bảo vệ:**
   - Cập nhật `CHANGELOG.md` và `TIEN_DO_DU_AN.md` với mốc đồng bộ giao diện Stitch mới nhất.
