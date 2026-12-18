import React from 'react';
import { AlertCircle, CheckCircle2 } from 'lucide-react';
import { useForgeToast } from '../../context/ForgeContext';

export default function Toast() {
  const { toastMsg } = useForgeToast();
  if (!toastMsg) return null;

  const isError = toastMsg.type === 'error';

  return (
    <div
      role="status"
      aria-live="polite"
      className={`fixed bottom-20 lg:bottom-5 right-5 z-[60] max-w-sm px-3.5 py-2.5 rounded-xl border shadow-2xl shadow-black/80 text-xs font-medium flex items-center gap-2 backdrop-blur-xl transition-all pointer-events-none ${
        isError
          ? 'bg-[#1a1012]/95 border-rose-500/35 text-rose-100'
          : 'bg-[#141418]/95 border-white/[0.12] text-zinc-100'
      }`}
    >
      {isError ? (
        <AlertCircle className="w-3.5 h-3.5 text-rose-400 shrink-0" />
      ) : (
        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
      )}
      <span className="leading-snug">{toastMsg.text}</span>
    </div>
  );
}
