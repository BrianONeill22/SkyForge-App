import React, { useState, useRef, useEffect } from 'react';
import { ChevronDown } from 'lucide-react';

export default function ActionMenu({
  label,
  icon: Icon,
  items = [],
  align = 'right',
  buttonClassName = '',
  iconClassName = '',
  chevronClassName = ''
}) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    const handleClickOutside = (e) => {
      if (rootRef.current && !rootRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  const visibleItems = items.filter(Boolean);
  if (visibleItems.length === 0) return null;

  return (
    <div ref={rootRef} className="relative inline-block">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
        className={
          buttonClassName ||
          `px-2.5 py-1.5 rounded-lg border text-xs font-medium flex items-center gap-1.5 cursor-pointer transition-colors ${
            open
              ? 'bg-white/[0.08] border-white/[0.16] text-zinc-50'
              : 'bg-[#141418] hover:bg-white/[0.06] border-white/[0.08] text-zinc-300 hover:text-zinc-100'
          }`
        }
      >
        {Icon && (
          <Icon
            className={`w-3.5 h-3.5 shrink-0 ${
              iconClassName || (buttonClassName ? 'text-current' : 'text-zinc-400')
            }`}
          />
        )}
        <span>{label}</span>
        <ChevronDown
          className={`w-3.5 h-3.5 transition-transform ${
            chevronClassName || (buttonClassName ? 'text-current opacity-75' : 'text-zinc-500')
          } ${open ? 'rotate-180' : ''}`}
        />
      </button>

      {open && (
        <div
          role="menu"
          className={`absolute z-40 mt-1.5 w-56 rounded-xl bg-[#141418] border border-white/[0.1] shadow-2xl shadow-black/80 p-1 space-y-0.5 ${
            align === 'left' ? 'left-0' : 'right-0'
          }`}
        >
          {visibleItems.map((item) => {
            const ItemIcon = item.icon;
            return (
              <button
                key={item.id || item.label}
                type="button"
                role="menuitem"
                disabled={item.disabled}
                onClick={() => {
                  setOpen(false);
                  item.onClick?.();
                }}
                className={`w-full px-2.5 py-2 rounded-lg text-left text-xs flex items-start gap-2.5 transition-colors ${
                  item.disabled
                    ? 'text-zinc-600 cursor-not-allowed'
                    : item.active
                    ? 'bg-white/[0.08] text-zinc-50 font-medium cursor-pointer'
                    : 'text-zinc-300 hover:text-zinc-50 hover:bg-white/[0.06] cursor-pointer'
                }`}
              >
                {ItemIcon && (
                  <ItemIcon
                    className={`w-3.5 h-3.5 mt-0.5 shrink-0 ${
                      item.iconClassName || 'text-amber-400/90'
                    }`}
                  />
                )}
                <div className="min-w-0">
                  <div className="font-medium leading-tight">{item.label}</div>
                  {item.description && (
                    <div className="text-[11px] text-zinc-500 leading-snug mt-0.5">
                      {item.description}
                    </div>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
