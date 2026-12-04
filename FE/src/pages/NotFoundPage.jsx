import React from 'react';
import { Link } from 'react-router-dom';
import { Compass, ArrowLeft, MapPin } from 'lucide-react';

export default function NotFoundPage() {
  return (
    <div className="min-h-screen bg-surface relative overflow-hidden flex flex-col items-center justify-center px-4 py-16">
      {/* Ambient Glows (Stitch) */}
      <div className="pointer-events-none absolute -top-24 left-1/4 w-96 h-96 rounded-full bg-brand-glow/25 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-24 right-1/4 w-80 h-80 rounded-full bg-accent-soft/30 blur-3xl" />

      <div className="relative z-10 max-w-md w-full bg-white rounded-3xl border border-slate-100 shadow-xl shadow-slate-200/50 p-8 sm:p-10 text-center space-y-5">
        <div className="w-20 h-20 mx-auto rounded-3xl bg-surface-soft text-brand flex items-center justify-center shadow-xs">
          <Compass className="w-10 h-10" />
        </div>

        <div className="space-y-2">
          <span className="inline-block px-3 py-1 rounded-full bg-surface-soft text-brand text-xs font-bold tracking-wider uppercase">
            Lỗi 404
          </span>
          <h1 className="text-3xl sm:text-4xl font-extrabold text-ink tracking-tight">
            Không tìm thấy trang
          </h1>
          <p className="text-xs sm:text-sm text-ink-muted leading-relaxed">
            Đường dẫn bạn truy cập không tồn tại hoặc đã được di chuyển sang tọa độ khác.
          </p>
        </div>

        <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-3">
          <Link
            to="/"
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 rounded-full bg-brand hover:bg-brand-hover text-white text-xs sm:text-sm font-semibold shadow-sm transition"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Về trang chủ</span>
          </Link>
          <Link
            to="/destinations"
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-3 rounded-full bg-surface-soft hover:bg-slate-200/70 text-ink text-xs sm:text-sm font-semibold transition"
          >
            <MapPin className="w-4 h-4 text-brand" />
            <span>Khám phá địa điểm</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
