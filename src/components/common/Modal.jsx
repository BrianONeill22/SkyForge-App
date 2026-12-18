import React, { useEffect } from 'react';
import { X } from 'lucide-react';

export default function Modal({
  title,
  subtitle,
  titleClassName = 'text-zinc-50',
  icon,
  headerRight,
  maxWidthClass = 'max-w-md',
  borderClass = 'border-white/[0.09]',
  onClose,
  children
}) {
  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, []);

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm"
    >
      <div
        className={`bg-[#0f0f12] border ${borderClass} rounded-2xl ${maxWidthClass} w-full max-h-[90vh] flex flex-col shadow-2xl shadow-black/80`}
      >
        {(title || onClose) && (
          <div className="px-5 py-4 border-b border-white/[0.07] flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              {icon}
              <div className="min-w-0">
                {title && (
                  <h3 className={`text-[15px] font-semibold tracking-tight ${titleClassName}`}>
                    {title}
                  </h3>
                )}
                {subtitle && <p className="text-xs text-zinc-500 mt-0.5">{subtitle}</p>}
              </div>
            </div>
            <div className="flex items-center gap-2">
              {headerRight}
              {onClose && (
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close modal"
                  title="Close"
                  className="p-1.5 rounded-lg text-zinc-500 hover:text-zinc-100 hover:bg-white/[0.06] transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
        )}
        {children}
      </div>
    </div>
  );
}
