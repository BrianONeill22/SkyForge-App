import React from 'react';
import { Search, X } from 'lucide-react';

export default function SearchInput({
  value,
  onChange,
  placeholder = 'Search...',
  className = '',
  inputClassName = 'w-full pl-8 pr-7 py-1.5 rounded-lg bg-[#141418] border border-white/[0.08] hover:border-white/[0.14] focus:border-white/25 text-xs text-zinc-100 placeholder:text-zinc-500 focus:outline-none transition-colors',
  iconClassName = 'w-3.5 h-3.5 text-zinc-500 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none',
  clearable = true
}) {
  return (
    <div className={`relative ${className}`}>
      <Search className={iconClassName} />
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className={inputClassName}
      />
      {clearable && value && (
        <button
          type="button"
          onClick={() => onChange('')}
          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-zinc-200 cursor-pointer transition-colors"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      )}
    </div>
  );
}
