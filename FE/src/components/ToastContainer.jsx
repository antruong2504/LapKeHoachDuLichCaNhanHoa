import React, { useEffect, useState } from 'react';
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';

export default function ToastContainer() {
  const [toasts, setToasts] = useState([]);

  useEffect(() => {
    const handleToast = (e) => {
      const item = e.detail;
      if (!item?.message) return;
      setToasts((prev) => [...prev.slice(-3), item]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== item.id));
      }, 3600);
    };

    window.addEventListener('tripmate:toast', handleToast);
    return () => window.removeEventListener('tripmate:toast', handleToast);
  }, []);

  if (toasts.length === 0) return null;

  return (
    <div className="fixed top-20 right-4 sm:right-6 z-[100] flex flex-col gap-2.5 max-w-sm w-[calc(100%-2rem)] pointer-events-none">
      {toasts.map((t) => {
        const isSuccess = t.type === 'success';
        const isInfo = t.type === 'info';
        return (
          <div
            key={t.id}
            role="alert"
            className={`pointer-events-auto flex items-start gap-2.5 px-4 py-3 rounded-2xl shadow-lg border backdrop-blur-md text-xs sm:text-sm font-medium animate-in fade-in slide-in-from-top-2 duration-150 ${
              isSuccess
                ? 'bg-white/95 border-brand/25 text-ink'
                : isInfo
                  ? 'bg-white/95 border-slate-200 text-ink'
                  : 'bg-red-50/95 border-red-200 text-red-800'
            }`}
          >
            {isSuccess ? (
              <CheckCircle2 className="w-4 h-4 text-brand shrink-0 mt-0.5" />
            ) : isInfo ? (
              <Info className="w-4 h-4 text-brand shrink-0 mt-0.5" />
            ) : (
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
            )}
            <p className="flex-1 leading-relaxed">{t.message}</p>
            <button
              type="button"
              onClick={() => setToasts((prev) => prev.filter((item) => item.id !== t.id))}
              aria-label="Đóng thông báo"
              className="p-0.5 rounded-full hover:bg-black/5 text-slate-400 hover:text-ink shrink-0 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
