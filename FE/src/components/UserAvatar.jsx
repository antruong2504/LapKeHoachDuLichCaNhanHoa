import React, { useState, useEffect } from 'react';

const getInitials = (name = '') => {
  const parts = String(name || '').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'U';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
};

export default function UserAvatar({
  src,
  name = 'Người dùng',
  sizeClass = 'w-10 h-10',
  textClass = 'text-xs',
  className = '',
  fallbackClass = 'bg-brand text-white',
}) {
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    setImgError(false);
  }, [src]);

  const cleanSrc = typeof src === 'string' ? src.trim() : '';

  if (cleanSrc && !imgError) {
    return (
      <img
        src={cleanSrc}
        alt={name}
        loading="lazy"
        decoding="async"
        onError={() => setImgError(true)}
        className={`${sizeClass} rounded-full object-cover shrink-0 ${className}`}
      />
    );
  }

  return (
    <div
      aria-label={name}
      className={`${sizeClass} rounded-full flex items-center justify-center font-bold shrink-0 select-none ${fallbackClass} ${textClass} ${className}`}
    >
      {getInitials(name)}
    </div>
  );
}
