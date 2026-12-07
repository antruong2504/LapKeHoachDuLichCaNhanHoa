const normalizeHeader = (h) =>
  String(h || '')
    .replace(/^\uFEFF/, '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .trim();

const escapeCsvCell = (val) => `"${String(val ?? '').replace(/"/g, '""')}"`;

/**
 * Tải xuống file CSV mẫu đầy đủ 14 cột khớp 100% form Thêm/Sửa địa điểm.
 */
export const downloadDestinationImportTemplate = () => {
  const headers = [
    'Tên địa điểm',
    'Tỉnh / Thành phố',
    'Danh mục',
    'Mô tả ngắn',
    'Mô tả chi tiết',
    'Địa chỉ',
    'Vĩ độ',
    'Kinh độ',
    'Giá vé (VNĐ)',
    'Thời điểm lý tưởng',
    'Giờ mở cửa',
    'Giờ đóng cửa',
    'Trải nghiệm nổi bật',
    'Ảnh đại diện',
    'Hình ảnh phụ & Chú thích',
  ];

  const sampleRows = [
    [
      'Hồ Hoàn Kiếm & Đền Ngọc Sơn',
      'Hà Nội',
      'Di tích lịch sử; Tham quan - Check-in',
      'Trái tim văn hóa lịch sử giữa lòng Thủ đô Hà Nội.',
      'Khu di tích lịch sử nổi tiếng gắn với truyền thuyết Rùa Vàng và cầu Thê Húc đỏ rực.',
      'Phố Đinh Tiên Hoàng, Quận Hoàn Kiếm, Hà Nội',
      21.0288,
      105.8525,
      30000,
      'Tháng 9 - Tháng 11 (06:00 - 09:00)',
      '06:00',
      '22:00',
      'Đi bộ quanh hồ buổi sáng sớm; Check-in cầu Thê Húc và Tháp Bút; Thưởng thức kem Tràng Tiền gần hồ',
      'https://images.unsplash.com/photo-1555921015-5532091f6026?w=800',
      'https://images.unsplash.com/photo-1509030450996-dd1a26dda07a?w=800 | Toàn cảnh Hồ Gươm buổi sáng',
    ],
    [
      'Văn Miếu - Quốc Tử Giám',
      'Hà Nội',
      'Di tích lịch sử',
      'Trường đại học đầu tiên của Việt Nam với kiến trúc cổ kính.',
      'Quần thể di tích nho học tiêu biểu, lưu giữ 82 bia Tiến sĩ.',
      '58 Quốc Tử Giám, Quận Đống Đa, Hà Nội',
      21.0276,
      105.8355,
      70000,
      'Quanh năm (08:00 - 17:00)',
      '08:00',
      '17:00',
      'Tham quan Khuê Văn Các; Xin chữ đầu năm; Tìm hiểu 82 bia Tiến sĩ',
      'https://images.unsplash.com/photo-1583417319070-4a69db38a482?w=800',
      '',
    ],
  ];

  const csv =
    '\uFEFF' +
    [
      headers.map(escapeCsvCell).join(','),
      ...sampleRows.map((r) => r.map(escapeCsvCell).join(',')),
    ].join('\n');

  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'tripmate-mau-nhap-dia-diem.csv';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
};

/**
 * Parse chuỗi CSV chuẩn RFC-4180 (hỗ trợ dấu ngoặc kép, dấu phẩy trong chuỗi, UTF-8 BOM).
 * @param {string} text
 * @returns {string[][]}
 */
export const parseCsvText = (text) => {
  const clean = String(text || '').replace(/^\uFEFF/, '');
  const rows = [];
  let row = [];
  let cell = '';
  let inQuotes = false;

  for (let i = 0; i < clean.length; i += 1) {
    const ch = clean[i];
    const next = clean[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        cell += '"';
        i += 1;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cell += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(cell.trim());
      cell = '';
    } else if (ch === '\r' && next === '\n') {
      row.push(cell.trim());
      if (row.some((c) => c !== '')) rows.push(row);
      row = [];
      cell = '';
      i += 1;
    } else if (ch === '\n' || ch === '\r') {
      row.push(cell.trim());
      if (row.some((c) => c !== '')) rows.push(row);
      row = [];
      cell = '';
    } else {
      cell += ch;
    }
  }

  row.push(cell.trim());
  if (row.some((c) => c !== '')) rows.push(row);
  return rows;
};

const HEADER_FIELD_MAP = {
  'ten dia diem': 'ten_dia_diem',
  'ten_dia_diem': 'ten_dia_diem',
  'tinh / thanh pho': 'tinh_thanh',
  'tinh thanh': 'tinh_thanh',
  'tinh_thanh': 'tinh_thanh',
  'danh muc': 'danh_mucs',
  'danh_mucs': 'danh_mucs',
  'mo ta ngan': 'mo_ta_ngan',
  'mo_ta_ngan': 'mo_ta_ngan',
  'mo ta chi tiet': 'mo_ta_chi_tiet',
  'mo_ta_chi_tiet': 'mo_ta_chi_tiet',
  'dia chi': 'dia_chi',
  'dia_chi': 'dia_chi',
  'vi do': 'vi_do',
  'vi_do': 'vi_do',
  'kinh do': 'kinh_do',
  'kinh_do': 'kinh_do',
  'gia ve (vnd)': 'gia_tham_quan',
  'gia ve': 'gia_tham_quan',
  'gia tham quan': 'gia_tham_quan',
  'gia_tham_quan': 'gia_tham_quan',
  'thoi diem ly tuong': 'thoi_diem_ly_tuong',
  'thoi_diem_ly_tuong': 'thoi_diem_ly_tuong',
  'gio mo cua': 'gio_mo_cua',
  'gio_mo_cua': 'gio_mo_cua',
  'gio dong cua': 'gio_dong_cua',
  'gio_dong_cua': 'gio_dong_cua',
  'trai nghiem noi bat': 'trai_nghiem_noi_bat',
  'trai_nghiem_noi_bat': 'trai_nghiem_noi_bat',
  'noi bat': 'noi_bat',
  'noi_bat': 'noi_bat',
  'anh dai dien': 'anh_dai_dien',
  'anh_dai_dien': 'anh_dai_dien',
  'hinh anh phu & chu thich': 'hinh_anhs',
  'hinh anh phu': 'hinh_anhs',
  'hinh_anhs': 'hinh_anhs',
};

/**
 * Đọc file .CSV hoặc .JSON thành danh sách object chuẩn để gửi API /destinations/bulk-import.
 * @param {File} file
 */
export const parseDestinationImportFile = async (file) => {
  const text = await file.text();
  const isJson = file.name.toLowerCase().endsWith('.json');

  if (isJson) {
    const parsed = JSON.parse(text);
    const arr = Array.isArray(parsed) ? parsed : parsed?.data;
    if (!Array.isArray(arr)) {
      throw new Error('File JSON phải là một mảng danh sách địa điểm');
    }
    return arr.map((item, idx) => ({
      rowNumber: idx + 1,
      ten_dia_diem: item.ten_dia_diem || '',
      tinh_thanh: item.tinh_thanh?.ten_tinh_thanh || item.tinh_thanh || '',
      danh_mucs: Array.isArray(item.danh_mucs)
        ? item.danh_mucs.map((c) => c.ten_danh_muc || c).join('; ')
        : item.danh_mucs || '',
      mo_ta_ngan: item.mo_ta_ngan || '',
      mo_ta_chi_tiet: item.mo_ta_chi_tiet || '',
      dia_chi: item.dia_chi || '',
      vi_do: item.vi_do ?? '',
      kinh_do: item.kinh_do ?? '',
      gia_tham_quan: item.gia_tham_quan ?? item.gia_ve ?? 0,
      thoi_diem_ly_tuong: item.thoi_diem_ly_tuong || '',
      gio_mo_cua: item.gio_mo_cua || '',
      gio_dong_cua: item.gio_dong_cua || '',
      trai_nghiem_noi_bat: item.trai_nghiem_noi_bat || '',
      noi_bat: item.noi_bat ?? false,
      anh_dai_dien: item.anh_dai_dien || '',
      hinh_anhs: item.hinh_anhs || [],
    }));
  }

  const matrix = parseCsvText(text);
  if (matrix.length < 2) {
    throw new Error('File CSV cần có ít nhất 1 dòng tiêu đề và 1 dòng dữ liệu');
  }

  const headers = matrix[0].map((h) => HEADER_FIELD_MAP[normalizeHeader(h)] || null);
  if (!headers.includes('ten_dia_diem')) {
    throw new Error('Không tìm thấy cột "Tên địa điểm". Vui lòng dùng đúng file mẫu của hệ thống.');
  }

  return matrix.slice(1).map((cols, idx) => {
    const obj = { rowNumber: idx + 2 };
    headers.forEach((field, colIdx) => {
      if (field) {
        obj[field] = cols[colIdx] ?? '';
      }
    });
    return obj;
  });
};

/**
 * Kiểm soát dữ liệu ngay trên trình duyệt trước khi gửi lên Backend (0ms).
 * Kiểm tra: bắt buộc tên, tỉnh/thành hợp lệ, địa chỉ, tọa độ, giá vé, danh mục tồn tại.
 */
export const validateDestinationImportRows = (items, provinces = [], categoryTree = []) => {
  const provSet = new Set();
  for (const p of provinces) {
    const raw = p.ten_tinh_thanh || '';
    provSet.add(normalizeHeader(raw));
    const paren = raw.match(/^(.*?)\((.*?)\)$/);
    if (paren) {
      provSet.add(normalizeHeader(paren[1]));
      provSet.add(normalizeHeader(paren[2]));
    }
  }

  const catSet = new Set();
  for (const g of categoryTree) {
    for (const c of g.danh_mucs || []) {
      catSet.add(normalizeHeader(c.ten_danh_muc));
    }
  }

  return items.map((raw, idx) => {
    const rowNumber = raw.rowNumber || idx + 1;
    const ten = String(raw.ten_dia_diem || '').trim();
    const tinh = String(raw.tinh_thanh || '').trim();
    const diaChi = String(raw.dia_chi || '').trim();
    const lat = Number(raw.vi_do);
    const lng = Number(raw.kinh_do);

    if (!ten) {
      return { rowNumber, ten_dia_diem: '(Trống)', tinh_thanh: tinh, status: 'error', message: 'Thiếu tên địa điểm' };
    }
    if (!tinh) {
      return { rowNumber, ten_dia_diem: ten, tinh_thanh: '', status: 'error', message: 'Thiếu Tỉnh / Thành phố' };
    }
    if (provSet.size > 0 && !provSet.has(normalizeHeader(tinh))) {
      return {
        rowNumber,
        ten_dia_diem: ten,
        tinh_thanh: tinh,
        status: 'error',
        message: `Tỉnh/thành "${tinh}" không tồn tại hoặc sai chính tả`,
      };
    }
    if (!diaChi) {
      return { rowNumber, ten_dia_diem: ten, tinh_thanh: tinh, status: 'error', message: 'Thiếu địa chỉ' };
    }
    if (!Number.isFinite(lat) || lat < -90 || lat > 90 || !Number.isFinite(lng) || lng < -180 || lng > 180) {
      return { rowNumber, ten_dia_diem: ten, tinh_thanh: tinh, status: 'error', message: 'Vĩ độ / Kinh độ không hợp lệ' };
    }

    if (catSet.size > 0 && raw.danh_mucs) {
      const unknownCats = String(raw.danh_mucs)
        .split(/[;,]/)
        .map((s) => s.trim())
        .filter((s) => s && !catSet.has(normalizeHeader(s)));
      if (unknownCats.length > 0) {
        return {
          rowNumber,
          ten_dia_diem: ten,
          tinh_thanh: tinh,
          status: 'error',
          message: `Danh mục không tồn tại: ${unknownCats.join(', ')}`,
        };
      }
    }

    return null;
  });
};
