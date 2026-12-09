import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  console.log('--- BẮT ĐẦU SEED DỮ LIỆU TRIPMATE VÀO SUPABASE CLOUD ---');

  // 1. Tỉnh / Thành phố (đầy đủ 63 tỉnh/thành Việt Nam)
  const provincesData = [
    { ten_tinh_thanh: 'Đà Nẵng', ma_tinh_thanh: 'DAD' },
    { ten_tinh_thanh: 'Quảng Nam', ma_tinh_thanh: 'QNA' },
    { ten_tinh_thanh: 'Thừa Thiên Huế', ma_tinh_thanh: 'HUE' },
    { ten_tinh_thanh: 'Hà Nội', ma_tinh_thanh: 'HAN' },
    { ten_tinh_thanh: 'Hồ Chí Minh', ma_tinh_thanh: 'SGN' },
    { ten_tinh_thanh: 'Lâm Đồng (Đà Lạt)', ma_tinh_thanh: 'LDG' },
    { ten_tinh_thanh: 'Khánh Hòa (Nha Trang)', ma_tinh_thanh: 'KHA' },
    { ten_tinh_thanh: 'An Giang', ma_tinh_thanh: 'AGI' },
    { ten_tinh_thanh: 'Bà Rịa - Vũng Tàu', ma_tinh_thanh: 'BVT' },
    { ten_tinh_thanh: 'Bắc Giang', ma_tinh_thanh: 'BGI' },
    { ten_tinh_thanh: 'Bắc Kạn', ma_tinh_thanh: 'BKA' },
    { ten_tinh_thanh: 'Bạc Liêu', ma_tinh_thanh: 'BLI' },
    { ten_tinh_thanh: 'Bắc Ninh', ma_tinh_thanh: 'BNI' },
    { ten_tinh_thanh: 'Bến Tre', ma_tinh_thanh: 'BTR' },
    { ten_tinh_thanh: 'Bình Định', ma_tinh_thanh: 'BDI' },
    { ten_tinh_thanh: 'Bình Dương', ma_tinh_thanh: 'BDU' },
    { ten_tinh_thanh: 'Bình Phước', ma_tinh_thanh: 'BPH' },
    { ten_tinh_thanh: 'Bình Thuận', ma_tinh_thanh: 'BTH' },
    { ten_tinh_thanh: 'Cà Mau', ma_tinh_thanh: 'CMA' },
    { ten_tinh_thanh: 'Cần Thơ', ma_tinh_thanh: 'CTO' },
    { ten_tinh_thanh: 'Cao Bằng', ma_tinh_thanh: 'CBA' },
    { ten_tinh_thanh: 'Đắk Lắk', ma_tinh_thanh: 'DLA' },
    { ten_tinh_thanh: 'Đắk Nông', ma_tinh_thanh: 'DNO' },
    { ten_tinh_thanh: 'Điện Biên', ma_tinh_thanh: 'DBI' },
    { ten_tinh_thanh: 'Đồng Nai', ma_tinh_thanh: 'DNA' },
    { ten_tinh_thanh: 'Đồng Tháp', ma_tinh_thanh: 'DTH' },
    { ten_tinh_thanh: 'Gia Lai', ma_tinh_thanh: 'GLA' },
    { ten_tinh_thanh: 'Hà Giang', ma_tinh_thanh: 'HGI' },
    { ten_tinh_thanh: 'Hà Nam', ma_tinh_thanh: 'HNA' },
    { ten_tinh_thanh: 'Hà Tĩnh', ma_tinh_thanh: 'HTI' },
    { ten_tinh_thanh: 'Hải Dương', ma_tinh_thanh: 'HDU' },
    { ten_tinh_thanh: 'Hải Phòng', ma_tinh_thanh: 'HPH' },
    { ten_tinh_thanh: 'Hậu Giang', ma_tinh_thanh: 'HUG' },
    { ten_tinh_thanh: 'Hòa Bình', ma_tinh_thanh: 'HBI' },
    { ten_tinh_thanh: 'Hưng Yên', ma_tinh_thanh: 'HYE' },
    { ten_tinh_thanh: 'Kiên Giang (Phú Quốc)', ma_tinh_thanh: 'KGI' },
    { ten_tinh_thanh: 'Kon Tum', ma_tinh_thanh: 'KTU' },
    { ten_tinh_thanh: 'Lai Châu', ma_tinh_thanh: 'LCH' },
    { ten_tinh_thanh: 'Lạng Sơn', ma_tinh_thanh: 'LSO' },
    { ten_tinh_thanh: 'Lào Cai (Sa Pa)', ma_tinh_thanh: 'LCA' },
    { ten_tinh_thanh: 'Long An', ma_tinh_thanh: 'LAN' },
    { ten_tinh_thanh: 'Nam Định', ma_tinh_thanh: 'NDI' },
    { ten_tinh_thanh: 'Nghệ An', ma_tinh_thanh: 'NAN' },
    { ten_tinh_thanh: 'Ninh Bình', ma_tinh_thanh: 'NBI' },
    { ten_tinh_thanh: 'Ninh Thuận', ma_tinh_thanh: 'NTH' },
    { ten_tinh_thanh: 'Phú Thọ', ma_tinh_thanh: 'PTH' },
    { ten_tinh_thanh: 'Phú Yên', ma_tinh_thanh: 'PYE' },
    { ten_tinh_thanh: 'Quảng Bình', ma_tinh_thanh: 'QBI' },
    { ten_tinh_thanh: 'Quảng Ngãi', ma_tinh_thanh: 'QNG' },
    { ten_tinh_thanh: 'Quảng Ninh (Hạ Long)', ma_tinh_thanh: 'QNI' },
    { ten_tinh_thanh: 'Quảng Trị', ma_tinh_thanh: 'QTR' },
    { ten_tinh_thanh: 'Sóc Trăng', ma_tinh_thanh: 'STR' },
    { ten_tinh_thanh: 'Sơn La', ma_tinh_thanh: 'SLA' },
    { ten_tinh_thanh: 'Tây Ninh', ma_tinh_thanh: 'TNI' },
    { ten_tinh_thanh: 'Thái Bình', ma_tinh_thanh: 'TBI' },
    { ten_tinh_thanh: 'Thái Nguyên', ma_tinh_thanh: 'TNG' },
    { ten_tinh_thanh: 'Thanh Hóa', ma_tinh_thanh: 'THO' },
    { ten_tinh_thanh: 'Tiền Giang', ma_tinh_thanh: 'TGI' },
    { ten_tinh_thanh: 'Trà Vinh', ma_tinh_thanh: 'TVI' },
    { ten_tinh_thanh: 'Tuyên Quang', ma_tinh_thanh: 'TQU' },
    { ten_tinh_thanh: 'Vĩnh Long', ma_tinh_thanh: 'VLO' },
    { ten_tinh_thanh: 'Vĩnh Phúc', ma_tinh_thanh: 'VPH' },
    { ten_tinh_thanh: 'Yên Bái', ma_tinh_thanh: 'YBA' },
  ];

  const provinces = {};
  for (const p of provincesData) {
    const record = await prisma.tinh_thanh_phos.upsert({
      where: { ten_tinh_thanh: p.ten_tinh_thanh },
      update: {},
      create: p,
    });
    provinces[p.ten_tinh_thanh] = record.id;
  }
  console.log('✅ Đã tạo Tỉnh/Thành phố:', Object.keys(provinces).length);

  // 2. Nhóm danh mục (Cấp 1) & Danh mục con (Cấp 2)
  const categoryGroupsData = [
    {
      ten_nhom: 'Tham quan & Di tích',
      mo_ta: 'Các điểm đến mang tính lịch sử, danh lam thắng cảnh và tâm linh',
      children: [
        { ten_danh_muc: 'Di tích lịch sử', mo_ta: 'Di tích, bảo tàng, lăng tẩm' },
        { ten_danh_muc: 'Thắng cảnh thiên nhiên', mo_ta: 'Núi, thác, vịnh, hang động' },
        { ten_danh_muc: 'Kiến trúc & Cầu biểu tượng', mo_ta: 'Cầu, tượng đài, công trình độc đáo' },
        { ten_danh_muc: 'Chùa chiền & Tâm linh', mo_ta: 'Chùa, đền, miếu, nhà thờ, thánh thất' },
        { ten_danh_muc: 'Bảo tàng & Triển lãm', mo_ta: 'Bảo tàng lịch sử, nghệ thuật, không gian trưng bày' },
        { ten_danh_muc: 'Hang động & Thác nước', mo_ta: 'Động đá vôi, thác tự nhiên, hẻm núi' },
        { ten_danh_muc: 'Ruộng bậc thang & Đèo núi', mo_ta: 'Đèo hiểm trở, thung lũng, điểm săn mây' },
        { ten_danh_muc: 'Hải đăng & Mũi biển', mo_ta: 'Ngọn hải đăng, mũi đất cực Đông/Nam' },
      ],
    },
    {
      ten_nhom: 'Nghỉ dưỡng & Sinh thái',
      mo_ta: 'Du lịch biển đảo, sinh thái, suối khoáng và nghỉ dưỡng',
      children: [
        { ten_danh_muc: 'Bãi biển & Vịnh', mo_ta: 'Bãi biển, tắm biển, thể thao nước' },
        { ten_danh_muc: 'Rừng & Vườn quốc gia', mo_ta: 'Khu bảo tồn thiên nhiên, bán đảo sinh thái' },
        { ten_danh_muc: 'Đảo & Quần đảo', mo_ta: 'Đảo du lịch, lặn ngắm san hô' },
        { ten_danh_muc: 'Hồ, Sông & Kênh rạch', mo_ta: 'Du lịch sông nước, chèo thuyền, hồ sinh thái' },
        { ten_danh_muc: 'Suối khoáng & Spa nghỉ dưỡng', mo_ta: 'Tắm bùn, suối nước nóng, resort chăm sóc sức khỏe' },
        { ten_danh_muc: 'Khu du lịch sinh thái & Cắm trại', mo_ta: 'Glamping, trang trại, vườn trái cây miệt vườn' },
        { ten_danh_muc: 'Cao nguyên & Đồi chè', mo_ta: 'Khí hậu mát mẻ, đồi thông, nông trại hoa' },
      ],
    },
    {
      ten_nhom: 'Văn hóa & Ẩm thực',
      mo_ta: 'Khám phá văn hóa bản địa, làng nghề, ẩm thực và chợ đêm',
      children: [
        { ten_danh_muc: 'Chợ truyền thống', mo_ta: 'Chợ địa phương, mua sắm đặc sản' },
        { ten_danh_muc: 'Phố cổ & Đi bộ', mo_ta: 'Phố cổ, phố đi bộ về đêm' },
        { ten_danh_muc: 'Trải nghiệm ẩm thực', mo_ta: 'Quán ăn ngon, đặc sản vùng miền' },
        { ten_danh_muc: 'Làng nghề truyền thống', mo_ta: 'Làng gốm, dệt lụa, làm nón, đan lát' },
        { ten_danh_muc: 'Bản làng & Văn hóa dân tộc', mo_ta: 'Bản vùng cao, nhà rông, lễ hội bản địa' },
        { ten_danh_muc: 'Chợ nổi & Chợ đêm', mo_ta: 'Chợ nổi sông nước, chợ đêm ẩm thực' },
        { ten_danh_muc: 'Café & Trà đạo view đẹp', mo_ta: 'Quán cà phê ngắm cảnh, rooftop, không gian cổ điển' },
        { ten_danh_muc: 'Nhà hát & Nghệ thuật truyền thống', mo_ta: 'Múa rối nước, nhã nhạc, show thực cảnh' },
      ],
    },
    {
      ten_nhom: 'Vui chơi & Giải trí',
      mo_ta: 'Công viên chủ đề, thể thao mạo hiểm và địa điểm check-in',
      children: [
        { ten_danh_muc: 'Công viên giải trí', mo_ta: 'Theme park, khu vui chơi cảm giác mạnh' },
        { ten_danh_muc: 'Điểm check-in sống ảo', mo_ta: 'Các điểm chụp ảnh đẹp nổi tiếng' },
        { ten_danh_muc: 'Du lịch mạo hiểm & Trekking', mo_ta: 'Leo núi, zipline, dù lượn, chèo SUP/kayak' },
        { ten_danh_muc: 'Công viên nước & Thủy cung', mo_ta: 'Trò chơi nước, khám phá đại dương' },
        { ten_danh_muc: 'Vườn thú & Safari', mo_ta: 'Công viên động vật bán hoang dã' },
        { ten_danh_muc: 'Giải trí về đêm & Phố Tây', mo_ta: 'Phố đêm sôi động, du thuyền ngắm cảnh đêm' },
        { ten_danh_muc: 'Trung tâm thương mại & Mua sắm', mo_ta: 'Tổ hợp mua sắm, giải trí trong nhà' },
      ],
    },
    {
      ten_nhom: 'Lưu trú & Tiện ích du lịch',
      mo_ta: 'Cơ sở lưu trú đặc trưng, du thuyền và không gian công cộng',
      children: [
        { ten_danh_muc: 'Resort & Khách sạn nghỉ dưỡng', mo_ta: 'Khu nghỉ dưỡng cao cấp, khách sạn trung tâm' },
        { ten_danh_muc: 'Homestay & Farmstay', mo_ta: 'Lưu trú bản địa, nhà vườn trải nghiệm' },
        { ten_danh_muc: 'Du thuyền & Bến tàu', mo_ta: 'Du thuyền vịnh, cảng tàu du lịch' },
        { ten_danh_muc: 'Sân golf & Thể thao ngoài trời', mo_ta: 'Sân golf, đạp xe, chạy bộ ven biển' },
        { ten_danh_muc: 'Quảng trường & Công viên trung tâm', mo_ta: 'Không gian công cộng, tụ điểm sự kiện' },
      ],
    },
    {
      ten_nhom: 'Gia đình & Giáo dục trải nghiệm',
      mo_ta: 'Điểm đến phù hợp cho gia đình, trẻ em và hoạt động workshop',
      children: [
        { ten_danh_muc: 'Khu vui chơi trẻ em & Kidzania', mo_ta: 'Khu vui chơi trong nhà, giáo dục kỹ năng cho bé' },
        { ten_danh_muc: 'Nông trại giáo dục & Trải nghiệm', mo_ta: 'Nông trại học tập, vườn thú mini, trồng trọt' },
        { ten_danh_muc: 'Không gian sáng tạo & Workshop', mo_ta: 'Làm gốm, vẽ tranh, thủ công, trải nghiệm nghệ thuật' },
      ],
    },
    {
      ten_nhom: 'Điểm dừng chân & Hạ tầng du lịch',
      mo_ta: 'Điểm trung chuyển, sân bay, nhà ga và trạm hỗ trợ du khách',
      children: [
        { ten_danh_muc: 'Sân bay & Ga tàu du lịch', mo_ta: 'Sân bay, nhà ga, bến xe trung tâm' },
        { ten_danh_muc: 'Trạm dừng chân & Cửa khẩu', mo_ta: 'Trạm dừng nghỉ, đèo, cửa khẩu biên giới' },
        { ten_danh_muc: 'Trung tâm thông tin du lịch', mo_ta: 'Trạm hỗ trợ du khách, nhà chờ cáp treo/tàu' },
      ],
    },
  ];

  const categories = {};
  for (const group of categoryGroupsData) {
    const parent = await prisma.nhom_danh_mucs.upsert({
      where: { ten_nhom: group.ten_nhom },
      update: {},
      create: { ten_nhom: group.ten_nhom, mo_ta: group.mo_ta },
    });

    for (const child of group.children) {
      const cat = await prisma.danh_mucs.upsert({
        where: { ten_danh_muc: child.ten_danh_muc },
        update: { nhom_danh_muc_id: parent.id },
        create: {
          nhom_danh_muc_id: parent.id,
          ten_danh_muc: child.ten_danh_muc,
          mo_ta: child.mo_ta,
        },
      });
      categories[child.ten_danh_muc] = cat.id;
    }
  }
  console.log('✅ Đã tạo Nhóm & Danh mục con:', Object.keys(categories).length);

  // 3. Tài khoản mẫu
  const passwordAdminHash = await bcrypt.hash('Admin@123', 10);
  const passwordCustomerHash = await bcrypt.hash('Customer@123', 10);

  const admin = await prisma.tai_khoans.upsert({
    where: { ten_dang_nhap: 'admin' },
    update: {},
    create: {
      ten_dang_nhap: 'admin',
      mat_khau_hash: passwordAdminHash,
      ho_ten: 'Quản Trị Viên TripMate',
      email: 'admin@tripmate.vn',
      so_dien_thoai: '0901234567',
      vai_tro: 'admin',
      trang_thai: 'hoat_dong',
      anh_dai_dien: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=400',
    },
  });

  const user1 = await prisma.tai_khoans.upsert({
    where: { ten_dang_nhap: 'customer' },
    update: {},
    create: {
      ten_dang_nhap: 'customer',
      mat_khau_hash: passwordCustomerHash,
      ho_ten: 'Nguyễn Văn An',
      email: 'customer@tripmate.vn',
      so_dien_thoai: '0912345678',
      vai_tro: 'khach_hang',
      trang_thai: 'hoat_dong',
      anh_dai_dien: 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=400',
    },
  });

  const user2 = await prisma.tai_khoans.upsert({
    where: { ten_dang_nhap: 'thuyan' },
    update: {},
    create: {
      ten_dang_nhap: 'thuyan',
      mat_khau_hash: passwordCustomerHash,
      ho_ten: 'Phan Hoàng Thúy An',
      email: 'thuyan@example.com',
      so_dien_thoai: '0705202440',
      vai_tro: 'khach_hang',
      trang_thai: 'hoat_dong',
      anh_dai_dien: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=400',
    },
  });

  const userSpam = await prisma.tai_khoans.upsert({
    where: { ten_dang_nhap: 'spammer_user' },
    update: {},
    create: {
      ten_dang_nhap: 'spammer_user',
      mat_khau_hash: passwordCustomerHash,
      ho_ten: 'Tài Khoản Spam',
      email: 'spam@example.com',
      so_dien_thoai: '0988776655',
      vai_tro: 'khach_hang',
      trang_thai: 'bi_khoa',
      ly_do_khoa: 'Vi phạm quy định: Spam bình luận quảng cáo trái phép',
    },
  });
  console.log('✅ Đã tạo Tài khoản mẫu (Admin, Customer, Locked user)');

  // 4. Địa điểm du lịch thực tế (đồng bộ hình ảnh & dữ liệu trực quan từ Stitch)
  const destinationsData = [
    {
      tinh: 'Quảng Ninh (Hạ Long)',
      ten_dia_diem: 'Vịnh Hạ Long & Bái Tử Long',
      mo_ta_ngan: 'Di sản thiên nhiên thế giới với hàng nghìn đảo đá vôi kỳ vĩ trên làn nước ngọc bích.',
      mo_ta_chi_tiet: 'Vịnh Hạ Long là điểm đến biểu tượng của du lịch Việt Nam với hang Sửng Sốt, đảo Ti Tốp, làng chài Cửa Vạn và trải nghiệm du thuyền ngủ đêm giữa vịnh.',
      dia_chi: 'TP. Hạ Long, Tỉnh Quảng Ninh',
      vi_do: 20.9101,
      kinh_do: 107.1839,
      gia_tham_quan: 290000,
      anh_dai_dien: '/stitch-assets/683b8.png',
      noi_bat: true,
      cats: ['Bãi biển & Vịnh', 'Thắng cảnh thiên nhiên'],
    },
    {
      tinh: 'Kiên Giang (Phú Quốc)',
      ten_dia_diem: 'Bãi Sao & Quần đảo An Thới',
      mo_ta_ngan: 'Thiên đường đảo ngọc với bờ cát trắng mịn như kem, lặn ngắm san hô và cáp treo vượt biển.',
      mo_ta_chi_tiet: 'Bãi Sao nổi tiếng với làn nước trong xanh màu ngọc bích, sóng êm dịu quanh năm, kết hợp tour 4 đảo An Thới và Hòn Thơm tuyệt đẹp.',
      dia_chi: 'Phường An Thới, TP. Phú Quốc, Tỉnh Kiên Giang',
      vi_do: 10.0564,
      kinh_do: 104.0365,
      gia_tham_quan: 0,
      anh_dai_dien: '/stitch-assets/b3b57.png',
      noi_bat: true,
      cats: ['Bãi biển & Vịnh', 'Điểm check-in sống ảo'],
    },
    {
      tinh: 'Lào Cai (Sa Pa)',
      ten_dia_diem: 'Thung lũng Mường Hoa',
      mo_ta_ngan: 'Biển ruộng bậc thang kỳ vĩ, nét văn hóa bản địa nguyên sơ và cung đường săn mây Sa Pa.',
      mo_ta_chi_tiet: 'Thung lũng Mường Hoa nối liền các bản Lao Chải, Tả Van với những thửa ruộng bậc thang uốn lượn bên suối Hoa và bãi đá cổ nghìn năm.',
      dia_chi: 'Xã Mường Hoa, Thị xã Sa Pa, Tỉnh Lào Cai',
      vi_do: 22.3075,
      kinh_do: 103.8842,
      gia_tham_quan: 150000,
      anh_dai_dien: '/stitch-assets/b2714.png',
      noi_bat: true,
      cats: ['Thắng cảnh thiên nhiên', 'Rừng & Vườn quốc gia'],
    },
    {
      tinh: 'Lâm Đồng (Đà Lạt)',
      ten_dia_diem: 'Quảng trường Lâm Viên & Hồ Tuyền Lâm',
      mo_ta_ngan: 'Biểu tượng nụ hoa Atiso bên hồ Xuân Hương cùng không gian rừng thông Đà Lạt mộng mơ.',
      mo_ta_chi_tiet: 'Điểm check-in nổi tiếng bậc nhất Đà Lạt với khối kiến trúc hoa dã quỳ, nụ hoa Atiso và không khí se lạnh đặc trưng quanh năm.',
      dia_chi: 'Đường Trần Quốc Toản, P. 1, TP. Đà Lạt, Tỉnh Lâm Đồng',
      vi_do: 11.9404,
      kinh_do: 108.4446,
      gia_tham_quan: 0,
      anh_dai_dien: '/stitch-assets/963d7.png',
      noi_bat: true,
      cats: ['Điểm check-in sống ảo', 'Thắng cảnh thiên nhiên'],
    },
    {
      tinh: 'Cần Thơ',
      ten_dia_diem: 'Chợ Nổi Cái Răng',
      mo_ta_ngan: 'Nét văn hóa sông nước miền Tây độc đáo với ghe thuyền tấp nập từ sáng sớm.',
      mo_ta_chi_tiet: 'Chợ nổi Cái Răng họp từ 5h sáng trên sông Cần Thơ, nổi tiếng với cảnh mua bán nông sản trên ghe, thưởng thức hủ tiếu và cà phê bồng bềnh.',
      dia_chi: 'Quận Cái Răng, TP. Cần Thơ',
      vi_do: 10.0028,
      kinh_do: 105.7469,
      gia_tham_quan: 150000,
      anh_dai_dien: '/stitch-assets/25470.png',
      noi_bat: false,
      cats: ['Chợ truyền thống', 'Trải nghiệm ẩm thực'],
    },
    {
      tinh: 'Đà Nẵng',
      ten_dia_diem: 'Cầu Rồng Đà Nẵng',
      mo_ta_ngan: 'Cây cầu thép hình rồng độc đáo phun lửa và phun nước vào tối cuối tuần.',
      mo_ta_chi_tiet: 'Cầu Rồng bắc qua sông Hàn, là biểu tượng kiến trúc hiện đại của Đà Nẵng. Vào lúc 21h thứ Bảy và Chủ nhật, cầu sẽ phun lửa và phun nước thu hút đông đảo du khách.',
      dia_chi: 'Đường Nguyễn Văn Linh, P. An Hải Tây, Q. Sơn Trà, TP. Đà Nẵng',
      vi_do: 16.0610,
      kinh_do: 108.2272,
      gia_tham_quan: 0,
      anh_dai_dien: '/stitch-assets/63113.png',
      noi_bat: true,
      cats: ['Kiến trúc & Cầu biểu tượng'],
    },
    {
      tinh: 'Đà Nẵng',
      ten_dia_diem: 'Sun World Bà Nà Hills',
      mo_ta_ngan: 'Khu du lịch trên đỉnh núi Chúa với Cầu Vàng lừng danh thế giới.',
      mo_ta_chi_tiet: 'Nằm ở độ cao 1.487m so với mực nước biển, Bà Nà Hills sở hữu khí hậu 4 mùa trong 1 ngày, làng Pháp cổ kính và Cầu Vàng nâng đỡ bởi bàn tay khổng lồ.',
      dia_chi: 'Thôn An Sơn, Xã Hòa Ninh, H. Hòa Vang, TP. Đà Nẵng',
      vi_do: 15.9988,
      kinh_do: 107.9961,
      gia_tham_quan: 900000,
      anh_dai_dien: '/stitch-assets/fb412.png',
      noi_bat: true,
      cats: ['Công viên giải trí', 'Điểm check-in sống ảo'],
    },
    {
      tinh: 'Đà Nẵng',
      ten_dia_diem: 'Bán đảo Sơn Trà & Chùa Linh Ứng',
      mo_ta_ngan: 'Lá phổi xanh của Đà Nẵng với tượng Phật Quan Âm cao 67m hướng ra biển.',
      mo_ta_chi_tiet: 'Bán đảo Sơn Trà là khu bảo tồn thiên nhiên đa dạng sinh học với loài Voọc chà và chân nâu quý hiếm. Chùa Linh Ứng Bãi Bụt là chốn tâm linh thanh tịnh.',
      dia_chi: 'Hoàng Sa, Bãi Bụt, P. Thọ Quang, Q. Sơn Trà, TP. Đà Nẵng',
      vi_do: 16.1042,
      kinh_do: 108.2778,
      gia_tham_quan: 0,
      anh_dai_dien: '/stitch-assets/0d7fe.png',
      noi_bat: true,
      cats: ['Rừng & Vườn quốc gia', 'Thắng cảnh thiên nhiên'],
    },
    {
      tinh: 'Đà Nẵng',
      ten_dia_diem: 'Danh thắng Ngũ Hành Sơn',
      mo_ta_ngan: 'Quần thể 5 ngọn núi đá vôi với hệ thống hang động và chùa chiền huyền bí.',
      mo_ta_chi_tiet: 'Ngũ Hành Sơn gồm Kim, Mộc, Thủy, Hỏa, Thổ. Nổi tiếng với động Huyền Không, động Âm Phủ và chùa Tam Thai cổ kính cùng làng đá mỹ nghệ Non Nước dưới chân núi.',
      dia_chi: '81 Huyền Trân Công Chúa, P. Hòa Hải, Q. Ngũ Hành Sơn, TP. Đà Nẵng',
      vi_do: 16.0044,
      kinh_do: 108.2632,
      gia_tham_quan: 40000,
      anh_dai_dien: '/stitch-assets/40a7e.png',
      noi_bat: true,
      cats: ['Di tích lịch sử', 'Thắng cảnh thiên nhiên'],
    },
    {
      tinh: 'Đà Nẵng',
      ten_dia_diem: 'Bãi biển Mỹ Khê',
      mo_ta_ngan: 'Một trong những bãi biển quyến rũ nhất hành tinh với cát trắng mịn và biển xanh.',
      mo_ta_chi_tiet: 'Bãi biển Mỹ Khê trải dài thoai thoải, nước biển trong ấm quanh năm, sóng êm đềm và là nơi lý tưởng để tắm biển, lướt ván và ngắm bình minh.',
      dia_chi: 'Đường Võ Nguyên Giáp, P. Phước Mỹ, Q. Sơn Trà, TP. Đà Nẵng',
      vi_do: 16.0601,
      kinh_do: 108.2464,
      gia_tham_quan: 0,
      anh_dai_dien: '/stitch-assets/bd39b.png',
      noi_bat: true,
      cats: ['Bãi biển & Vịnh'],
    },
    {
      tinh: 'Đà Nẵng',
      ten_dia_diem: 'Chợ Cồn',
      mo_ta_ngan: 'Thiên đường ẩm thực đường phố và quà đặc sản Đà Nẵng nức tiếng.',
      mo_ta_chi_tiet: 'Chợ Cồn có khu ẩm thực sầm uất với đủ món ngon miền Trung: bánh xèo, bún mắm nêm, mì Quảng, chè sầu Liên, tré, chả bò và các món hải sản khô.',
      dia_chi: 'Góc Hùng Vương - Ông Ích Khiêm, P. Vĩnh Trung, Q. Thanh Khê, TP. Đà Nẵng',
      vi_do: 16.0694,
      kinh_do: 108.2163,
      gia_tham_quan: 0,
      anh_dai_dien: '/stitch-assets/ba432.png',
      noi_bat: false,
      cats: ['Chợ truyền thống', 'Trải nghiệm ẩm thực'],
    },
    {
      tinh: 'Đà Nẵng',
      ten_dia_diem: 'Bảo tàng Điêu khắc Chăm',
      mo_ta_ngan: 'Nơi lưu giữ bộ sưu tập nghệ thuật điêu khắc Champa lớn nhất thế giới.',
      mo_ta_chi_tiet: 'Tọa lạc bên bờ sông Hàn, bảo tàng trưng bày hàng trăm hiện vật điêu khắc sa thạch tinh xảo từ thế kỷ 7 đến 15, phản ánh thời kỳ rực rỡ của nền văn hóa Chăm.',
      dia_chi: 'Số 02 đường 2 Tháng 9, P. Bình Hiên, Q. Hải Châu, TP. Đà Nẵng',
      vi_do: 16.0608,
      kinh_do: 108.2229,
      gia_tham_quan: 60000,
      anh_dai_dien: '/stitch-assets/1a157.png',
      noi_bat: false,
      cats: ['Di tích lịch sử'],
    },
    {
      tinh: 'Quảng Nam',
      ten_dia_diem: 'Phố cổ Hội An',
      mo_ta_ngan: 'Di sản Văn hóa Thế giới với những ngôi nhà cổ tường vàng và đèn lồng lung linh.',
      mo_ta_chi_tiet: 'Thương cảng quốc tế sầm uất từ thế kỷ 16, Hội An lưu giữ nguyên vẹn kiến trúc giao thoa Việt - Nhật - Hoa. Đêm rằm Hội An rực rỡ với hoa đăng trên sông Hoài.',
      dia_chi: 'Phường Minh An, TP. Hội An, Tỉnh Quảng Nam',
      vi_do: 15.8794,
      kinh_do: 108.3350,
      gia_tham_quan: 120000,
      anh_dai_dien: '/stitch-assets/0195d.png',
      noi_bat: true,
      cats: ['Phố cổ & Đi bộ', 'Di tích lịch sử'],
    },
    {
      tinh: 'Quảng Nam',
      ten_dia_diem: 'Rừng dừa Bảy Mẫu Cẩm Thanh',
      mo_ta_ngan: 'Trải nghiệm đi thuyền thúng múa thúng thú vị giữa rừng dừa nước bạt ngàn.',
      mo_ta_chi_tiet: 'Được mệnh danh là miền Tây thu nhỏ giữa lòng phố Hội, du khách sẽ được chèo thuyền thúng len lỏi qua rặng dừa và thưởng thức màn múa thúng xoay điêu luyện.',
      dia_chi: 'Xã Cẩm Thanh, TP. Hội An, Tỉnh Quảng Nam',
      vi_do: 15.8672,
      kinh_do: 108.3694,
      gia_tham_quan: 150000,
      anh_dai_dien: '/stitch-assets/f2e4c.png',
      noi_bat: false,
      cats: ['Thắng cảnh thiên nhiên', 'Điểm check-in sống ảo'],
    },
    {
      tinh: 'Thừa Thiên Huế',
      ten_dia_diem: 'Quần thể Đại Nội Huế (Cố đô Huế)',
      mo_ta_ngan: 'Kinh thành triều Nguyễn - Di sản Văn hóa Thế giới uy nghiêm và tráng lệ.',
      mo_ta_chi_tiet: 'Đại Nội Huế gồm Hoàng Thành và Tử Cấm Thành, nơi ở và làm việc của 13 vị vua triều Nguyễn với Ngọ Môn, Điện Thái Hòa, Thế Miếu...',
      dia_chi: 'Đường 23 Tháng 8, P. Thuận Hòa, TP. Huế, Tỉnh Thừa Thiên Huế',
      vi_do: 16.4697,
      kinh_do: 107.5786,
      gia_tham_quan: 200000,
      anh_dai_dien: '/stitch-assets/1a157.png',
      noi_bat: true,
      cats: ['Di tích lịch sử'],
    },
    {
      tinh: 'Thừa Thiên Huế',
      ten_dia_diem: 'Chùa Thiên Mụ',
      mo_ta_ngan: 'Ngôi chùa cổ kính hơn 400 năm tuổi soi bóng bên dòng sông Hương thơ mộng.',
      mo_ta_chi_tiet: 'Tháp Phước Duyên 7 tầng hình bát giác cao 21m là biểu tượng của chùa Thiên Mụ. Ngôi chùa gắn liền với nhiều huyền tích lịch sử và cảnh sắc trầm mặc.',
      dia_chi: 'Đường Kim Long, P. Kim Long, TP. Huế, Tỉnh Thừa Thiên Huế',
      vi_do: 16.4528,
      kinh_do: 107.5450,
      gia_tham_quan: 0,
      anh_dai_dien: '/stitch-assets/22ecc.png',
      noi_bat: false,
      cats: ['Di tích lịch sử', 'Thắng cảnh thiên nhiên'],
    },
    {
      tinh: 'Đà Nẵng',
      ten_dia_diem: 'Đèo Hải Vân (Thiên hạ đệ nhất hùng quan)',
      mo_ta_ngan: 'Cung đèo hiểm trở và tuyệt đẹp nối liền Đà Nẵng và Thừa Thiên Huế.',
      mo_ta_chi_tiet: 'Một bên là núi cao hùng vĩ, một bên là vịnh Đà Nẵng xanh thẳm. Trên đỉnh đèo là di tích Hải Vân Quan được xây dựng từ thời nhà Trần và trùng tu thời Nguyễn.',
      dia_chi: 'Ranh giới TT Lăng Cô (Thừa Thiên Huế) và P. Hòa Hiệp Bắc (Đà Nẵng)',
      vi_do: 16.1950,
      kinh_do: 108.1322,
      gia_tham_quan: 0,
      anh_dai_dien: '/stitch-assets/f7007.png',
      noi_bat: true,
      cats: ['Thắng cảnh thiên nhiên', 'Điểm check-in sống ảo'],
    },
  ];

  const createdDests = [];
  for (const item of destinationsData) {
    const pId = provinces[item.tinh];
    if (!pId) continue;

    let dest = await prisma.dia_diems.findFirst({
      where: { tinh_thanh_id: pId, ten_dia_diem: item.ten_dia_diem },
    });
    if (!dest) {
      dest = await prisma.dia_diems.create({
        data: {
          tinh_thanh_id: pId,
          ten_dia_diem: item.ten_dia_diem,
          mo_ta_ngan: item.mo_ta_ngan,
          mo_ta_chi_tiet: item.mo_ta_chi_tiet,
          dia_chi: item.dia_chi,
          vi_do: item.vi_do,
          kinh_do: item.kinh_do,
          gia_tham_quan: item.gia_tham_quan,
          anh_dai_dien: item.anh_dai_dien,
          noi_bat: item.noi_bat,
          trang_thai: 'hien_thi',
        },
      });
    } else {
      dest = await prisma.dia_diems.update({
        where: { id: dest.id },
        data: { anh_dai_dien: item.anh_dai_dien, noi_bat: item.noi_bat },
      });
    }
    createdDests.push(dest);

    for (const catName of item.cats) {
      const cId = categories[catName];
      if (cId) {
        await prisma.dia_diem_danh_mucs.create({
          data: {
            dia_diem_id: dest.id,
            danh_muc_id: cId,
          },
        }).catch(() => {});
      }
    }
  }
  console.log('✅ Đã tạo/cập nhật Địa điểm du lịch Stitch:', createdDests.length);

  // Yêu thích mẫu cho tài khoản customer (để UI_15 hiển thị trực quan)
  for (const dest of createdDests.slice(0, 4)) {
    await prisma.dia_diem_yeu_thichs.upsert({
      where: {
        tai_khoan_id_dia_diem_id: {
          tai_khoan_id: user1.id,
          dia_diem_id: dest.id,
        },
      },
      update: {},
      create: {
        tai_khoan_id: user1.id,
        dia_diem_id: dest.id,
      },
    });
  }

  // 5. Cẩm nang mẫu (Stitch)
  const guidesData = [
    {
      tac_gia_id: user1.id,
      tieu_de: 'Cẩm nang du lịch Đà Nẵng - Hội An tự túc từ A-Z 4N3Đ',
      mo_ta_ngan: 'Lộ trình chi tiết từng quán ngon, điểm ngắm hoàng hôn đỉnh chóp tại bán đảo Sơn Trà và Phố cổ Hội An.',
      noi_dung: 'Tổng hợp trọn vẹn lịch trình 4 ngày 3 đêm tự túc: Ngày 1 check-in biển Mỹ Khê, tối ngắm Cầu Rồng. Ngày 2 chinh phục Bà Nà Hills & Cầu Vàng. Ngày 3 bán đảo Sơn Trà - Chùa Linh Ứng, chiều thả đèn hoa đăng phố cổ Hội An. Ngày 4 mua đặc sản Chợ Cồn.',
      anh_dai_dien: '/stitch-assets/40a7e.png',
    },
    {
      tac_gia_id: user2.id,
      tieu_de: 'Bí kíp săn mây Fansipan và trekking bản Tả Van 3N2Đ',
      mo_ta_ngan: 'Check-in những homestay view ruộng bậc thang thơ mộng và mẹo tránh lạnh mùa sương mù Sa Pa.',
      noi_dung: 'Thung lũng Mường Hoa đẹp nhất vào mùa lúa chín và mùa nước đổ. Nên đi cáp treo Fansipan buổi sáng sớm để săn biển mây và dành buổi chiều dạo bản Tả Van, thưởng thức lẩu cá hồi.',
      anh_dai_dien: '/stitch-assets/28b29.png',
    },
    {
      tac_gia_id: user1.id,
      tieu_de: 'Trọn bộ kinh nghiệm ăn chơi đảo Ngọc Phú Quốc 5N4Đ',
      mo_ta_ngan: 'Lặn ngắm san hô Hòn Gầm Ghì, tắm biển Bãi Sao và ăn hải sản tươi ngon giá bản địa.',
      noi_dung: 'Thời điểm đẹp nhất khám phá Phú Quốc là từ tháng 11 đến tháng 4. Đừng bỏ lỡ Bãi Sao cát trắng mịn, cáp treo Hòn Thơm và ngắm hoàng hôn tuyệt đẹp bên bờ biển.',
      anh_dai_dien: '/stitch-assets/22ecc.png',
    },
  ];

  let guide = null;
  for (const g of guidesData) {
    const existing = await prisma.cam_nangs.findFirst({ where: { tieu_de: g.tieu_de } });
    if (!existing) {
      guide = await prisma.cam_nangs.create({ data: g });
    } else {
      guide = await prisma.cam_nangs.update({
        where: { id: existing.id },
        data: { anh_dai_dien: g.anh_dai_dien },
      });
    }
  }
  console.log('✅ Đã tạo Cẩm nang du lịch mẫu:', guidesData.length);

  // 6. Nhóm trò chuyện mẫu
  let group = await prisma.nhom_tro_chuyens.findFirst({
    where: { ten_nhom: 'Hội Phượt Đà Nẵng 2026' },
  });
  if (!group) {
    group = await prisma.nhom_tro_chuyens.create({
      data: {
        ten_nhom: 'Hội Phượt Đà Nẵng 2026',
      },
    });

    await prisma.thanh_vien_nhoms.createMany({
      data: [
        { nhom_id: group.id, tai_khoan_id: user1.id },
        { nhom_id: group.id, tai_khoan_id: user2.id },
      ],
      skipDuplicates: true,
    });

    await prisma.tin_nhans.createMany({
      data: [
        { nhom_id: group.id, nguoi_gui_id: user1.id, noi_dung: 'Chào bạn, cuối tuần này mình đi Bà Nà Hills nhé!' },
        { nhom_id: group.id, nguoi_gui_id: user2.id, noi_dung: 'Ok bạn ơi, mình đặt vé cáp treo sớm cho đỡ đông nha.' },
      ],
    });
  }
  console.log('✅ Đã tạo Nhóm chat & Tin nhắn mẫu');

  // 7. Thông báo mẫu
  const existingNotifCount = await prisma.thong_baos.count({
    where: { tieu_de: 'Chào mừng bạn đến với TripMate!' },
  });
  if (existingNotifCount === 0) {
    await prisma.thong_baos.createMany({
      data: [
        {
          tai_khoan_id: user1.id,
          tieu_de: 'Chào mừng bạn đến với TripMate!',
          noi_dung: 'Hãy bắt đầu tạo lịch trình du lịch thông minh bằng AI đầu tiên của bạn ngay hôm nay.',
          loai_thong_bao: 'he_thong',
        },
        {
          tai_khoan_id: user2.id,
          tieu_de: 'Chào mừng bạn đến với TripMate!',
          noi_dung: 'Hãy bắt đầu tạo lịch trình du lịch thông minh bằng AI đầu tiên của bạn ngay hôm nay.',
          loai_thong_bao: 'he_thong',
        },
      ],
    });
  }
  console.log('✅ Đã tạo Thông báo chào mừng');

  console.log('--- SEED TOÀN BỘ DỮ LIỆU THÀNH CÔNG VÀO SUPABASE! ---');
}

main()
  .catch((e) => {
    console.error('❌ Lỗi khi seed dữ liệu:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
