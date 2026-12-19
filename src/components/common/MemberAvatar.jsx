import React, { useState, useEffect } from 'react';
import { getMemberInitials } from '../../utils/avatarImage';

const SIZE_CLASSES = {
  xs: 'w-5 h-5 text-[9px]',
  sm: 'w-7 h-7 text-[10px]',
  md: 'w-10 h-10 text-xs',
  lg: 'w-12 h-12 text-sm'
};

const DOT_SIZES = {
  xs: 'w-1.5 h-1.5',
  sm: 'w-2 h-2',
  md: 'w-2.5 h-2.5',
  lg: 'w-3 h-3'
};

export default function MemberAvatar({
  name = '',
  avatarUrl = '',
  size = 'md',
  online = null,
  className = ''
}) {
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [avatarUrl]);

  const sizeClass = SIZE_CLASSES[size] || SIZE_CLASSES.md;
  const dotSize = DOT_SIZES[size] || DOT_SIZES.md;
  const showImage = Boolean(avatarUrl) && !imgFailed;

  return (
    <div className={`relative inline-flex shrink-0 ${className}`}>
      <div
        className={`${sizeClass} rounded-full overflow-hidden bg-[#141418] border border-white/[0.1] flex items-center justify-center font-semibold text-zinc-200 select-none`}
      >
        {showImage ? (
          <img
            src={avatarUrl}
            alt={name ? `${name} profile picture` : 'Profile picture'}
            onError={() => setImgFailed(true)}
            className="w-full h-full object-cover"
          />
        ) : (
          <span>{getMemberInitials(name)}</span>
        )}
      </div>

      {online !== null && (
        <span
          aria-hidden="true"
          className={`absolute -bottom-0.5 -right-0.5 ${dotSize} rounded-full ring-2 ring-[#0f0f12] ${
            online ? 'bg-emerald-400' : 'bg-zinc-600'
          }`}
        />
      )}
    </div>
  );
}
