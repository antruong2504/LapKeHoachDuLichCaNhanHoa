import React from 'react';

export default function DestinationSkeleton({ count = 8, layout = 'grid' }) {
  if (layout === 'horizontal') {
    return (
      <div className="space-y-4">
        {Array.from({ length: count }).map((_, idx) => (
          <div
            key={idx}
            className="bg-white rounded-3xl border border-slate-100 p-4 shadow-xs animate-pulse flex flex-col sm:flex-row gap-5"
          >
            <div className="sm:w-64 aspect-[4/3] rounded-2xl bg-slate-200 shrink-0" />
            <div className="flex-1 flex flex-col justify-between py-1 space-y-3">
              <div className="space-y-2.5">
                <div className="w-40 h-3.5 bg-slate-100 rounded-full" />
                <div className="w-2/3 h-6 bg-slate-200 rounded-lg" />
                <div className="flex gap-2">
                  <div className="w-24 h-5 bg-amber-100/70 rounded-full" />
                  <div className="w-28 h-5 bg-surface-soft rounded-full" />
                </div>
                <div className="w-full h-4 bg-slate-100 rounded-md" />
                <div className="w-4/5 h-4 bg-slate-100 rounded-md" />
              </div>
              <div className="flex items-center justify-between pt-3 border-t border-slate-100">
                <div className="flex gap-2">
                  <div className="w-20 h-6 bg-slate-100 rounded-full" />
                  <div className="w-24 h-6 bg-slate-100 rounded-full" />
                </div>
                <div className="w-28 h-8 bg-slate-200 rounded-full" />
              </div>
            </div>
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className="bg-white rounded-3xl border border-slate-100 overflow-hidden shadow-xs animate-pulse flex flex-col"
        >
          {/* Image skeleton */}
          <div className="relative aspect-4/3 w-full bg-slate-200">
            <div className="absolute top-3 left-3 w-20 h-6 bg-slate-300 rounded-full" />
            <div className="absolute top-3 right-3 w-8 h-8 bg-slate-300 rounded-full" />
          </div>

          {/* Content skeleton */}
          <div className="p-4 flex-1 flex flex-col justify-between space-y-3">
            <div className="space-y-2.5">
              <div className="w-24 h-4 bg-slate-200 rounded-md" />
              <div className="w-4/5 h-5 bg-slate-200 rounded-md" />
              <div className="w-full h-4 bg-slate-100 rounded-md" />
            </div>

            <div className="pt-2">
              <div className="w-full h-9 bg-slate-100 rounded-full" />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
