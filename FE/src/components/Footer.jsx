import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Compass, X, ShieldCheck, FileText } from 'lucide-react';

const LEGAL_CONTENT = {
  terms: {
    title: 'Điều khoản sử dụng',
    icon: FileText,
    updatedAt: 'Cập nhật: 11/2026',
    sections: [
      {
        heading: '1. Phạm vi dịch vụ',
        body: 'TripMate cung cấp nền tảng gợi ý địa điểm du lịch, dự báo thời tiết, tối ưu lộ trình bản đồ và lập kế hoạch lịch trình cá nhân hóa ứng dụng AI cùng công cụ chia sẻ cộng đồng.',
      },
      {
        heading: '2. Trách nhiệm tài khoản & nội dung',
        body: 'Người dùng chịu trách nhiệm bảo mật thông tin đăng nhập và đảm bảo nội dung cẩm nang, đánh giá, tin nhắn nhóm tuân thủ quy định pháp luật, không đăng tải thông tin sai sự thật hoặc vi phạm bản quyền.',
      },
      {
        heading: '3. Tính chất tham khảo của gợi ý AI & chi phí',
        body: 'Lộ trình, thời gian di chuyển và mức chi phí dự kiến do AI hoặc hệ thống ước tính chỉ mang tính tham khảo. Bạn nên kiểm tra lại giờ mở cửa và giá vé thực tế trước chuyến đi.',
      },
    ],
  },
  privacy: {
    title: 'Chính sách bảo mật',
    icon: ShieldCheck,
    updatedAt: 'Cập nhật: 11/2026',
    sections: [
      {
        heading: '1. Dữ liệu thu thập',
        body: 'TripMate chỉ thu thập các thông tin cần thiết để vận hành tài khoản và cá nhân hóa trải nghiệm gồm: họ tên, email, số điện thoại, ảnh đại diện, lịch trình và địa điểm yêu thích bạn tự lưu.',
      },
      {
        heading: '2. Bảo mật & sử dụng thông tin',
        body: 'Mật khẩu được mã hóa một chiều (bcrypt) trước khi lưu trữ. Chúng tôi không bán hoặc chia sẻ thông tin cá nhân của bạn cho bên thứ ba ngoài phạm vi vận hành tính năng bạn chủ động sử dụng.',
      },
      {
        heading: '3. Quyền của người dùng',
        body: 'Bạn có thể chỉnh sửa thông tin hồ sơ, xóa lịch trình hoặc liên hệ bộ phận hỗ trợ qua email support@tripmate.vn (Hotline: 1900 6868) để được giải đáp các vấn đề liên quan đến dữ liệu cá nhân.',
      },
    ],
  },
};

const Footer = () => {
  const [legalModal, setLegalModal] = useState(null); // 'terms' | 'privacy' | null
  const activeDoc = legalModal ? LEGAL_CONTENT[legalModal] : null;
  const ActiveIcon = activeDoc?.icon;
  return (
    <footer className="bg-white text-slate-600 pt-14 pb-8 border-t border-slate-200/80">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-10 mb-10">
          {/* Cột 1: Giới thiệu TripMate */}
          <div className="space-y-3.5">
            <Link to="/" className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-full bg-brand flex items-center justify-center text-white">
                <Compass className="w-4 h-4" />
              </div>
              <span className="text-lg font-extrabold text-ink">TripMate</span>
            </Link>
            <p className="text-xs leading-relaxed text-ink-muted max-w-xs">
              Người bạn đồng hành thông minh, cùng bạn khám phá từng nẻo đường tuyệt tác khắp Việt Nam.
            </p>
          </div>

          {/* Cột 2: Khám Phá */}
          <div>
            <h4 className="text-ink font-bold mb-3.5 text-sm">Khám Phá</h4>
            <ul className="space-y-2 text-xs text-ink-muted">
              <li>
                <Link to="/destinations" className="hover:text-brand transition-colors">
                  Điểm đến nổi bật
                </Link>
              </li>
              <li>
                <Link to="/map" className="hover:text-brand transition-colors">
                  Bản đồ du lịch tương tác
                </Link>
              </li>
              <li>
                <Link to="/weather" className="hover:text-brand transition-colors">
                  Dự báo thời tiết du lịch
                </Link>
              </li>
              <li>
                <Link to="/guides" className="hover:text-brand transition-colors">
                  Kinh nghiệm &amp; Ẩm thực
                </Link>
              </li>
            </ul>
          </div>

          {/* Cột 3: Công Cụ */}
          <div>
            <h4 className="text-ink font-bold mb-3.5 text-sm">Công Cụ</h4>
            <ul className="space-y-2 text-xs text-ink-muted">
              <li>
                <Link to="/trips/ai-create" className="hover:text-brand transition-colors">
                  Lập kế hoạch AI
                </Link>
              </li>
              <li>
                <Link to="/my-trips" className="hover:text-brand transition-colors">
                  Lịch trình của tôi
                </Link>
              </li>
              <li>
                <Link to="/destinations" className="hover:text-brand transition-colors">
                  Tìm kiếm địa điểm
                </Link>
              </li>
            </ul>
          </div>

          {/* Cột 4: Cộng Đồng & Trợ Giúp */}
          <div>
            <h4 className="text-ink font-bold mb-3.5 text-sm">Cộng Đồng &amp; Trợ Giúp</h4>
            <ul className="space-y-2 text-xs text-ink-muted">
              <li>
                <Link to="/guides" className="hover:text-brand transition-colors">
                  Về TripMate
                </Link>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => setLegalModal('terms')}
                  className="hover:text-brand transition-colors cursor-pointer text-left"
                >
                  Điều khoản sử dụng
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => setLegalModal('privacy')}
                  className="hover:text-brand transition-colors cursor-pointer text-left"
                >
                  Chính sách bảo mật
                </button>
              </li>
              <li>
                <span className="text-slate-500">Liên hệ hỗ trợ: support@tripmate.vn</span>
              </li>
            </ul>
          </div>
        </div>

        <div className="pt-6 border-t border-slate-100 text-xs text-slate-400 flex flex-col sm:flex-row justify-between items-center gap-3">
          <p>© 2026 TripMate Vietnam. Mọi quyền được bảo lưu.</p>
          <p>Thiết kế với cảm hứng từ bờ biển Việt Nam</p>
        </div>
      </div>

      {activeDoc && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setLegalModal(null)}
        >
          <div
            className="bg-white rounded-3xl max-w-lg w-full p-6 sm:p-7 shadow-2xl border border-slate-100 max-h-[85vh] flex flex-col animate-in fade-in zoom-in-95 duration-150"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 pb-4 border-b border-slate-100">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-surface-soft text-brand flex items-center justify-center shrink-0">
                  {ActiveIcon && <ActiveIcon className="w-5 h-5" />}
                </div>
                <div>
                  <h3 className="text-lg font-extrabold text-ink">{activeDoc.title}</h3>
                  <p className="text-[11px] text-ink-muted">{activeDoc.updatedAt}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setLegalModal(null)}
                aria-label="Đóng"
                className="w-8 h-8 rounded-full bg-surface-soft hover:bg-surface-muted text-slate-400 hover:text-ink flex items-center justify-center shrink-0 transition cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="mt-4 space-y-4 overflow-y-auto pr-1 text-xs sm:text-sm text-ink-muted leading-relaxed">
              {activeDoc.sections.map((sec) => (
                <div key={sec.heading} className="p-3.5 rounded-2xl bg-surface-soft space-y-1">
                  <h4 className="font-bold text-ink">{sec.heading}</h4>
                  <p>{sec.body}</p>
                </div>
              ))}
            </div>

            <div className="mt-5 pt-3 border-t border-slate-100 flex justify-end">
              <button
                type="button"
                onClick={() => setLegalModal(null)}
                className="px-5 py-2 rounded-full bg-brand hover:bg-brand-hover text-white text-xs sm:text-sm font-bold transition cursor-pointer"
              >
                Đã hiểu
              </button>
            </div>
          </div>
        </div>
      )}
    </footer>
  );
};

export default Footer;
