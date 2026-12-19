import React from 'react';
import { AlertCircle, CheckCircle2, RotateCcw } from 'lucide-react';
import { useForgeToast } from '../../context/ForgeContext';

export default function Toast() {
  const { toastMsg, dismissToast } = useForgeToast();
  if (!toastMsg) return null;

  const isError = toastMsg.type === 'error';
  const hasAction = Boolean(toastMsg.action && typeof toastMsg.action.onClick === 'function');

  return (
    <div
      role="status"
      aria-live="polite"
      className={`fixed bottom-20 lg:bottom-5 right-5 z-[60] max-w-md px-3.5 py-2.5 rounded-xl border shadow-2xl shadow-black/80 text-xs font-medium flex items-center gap-2.5 backdrop-blur-xl transition-all ${
        hasAction ? 'pointer-events-auto' : 'pointer-events-none'
      } ${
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
      <span className="leading-snug flex-1">{toastMsg.text}</span>
      {hasAction && (
        <button
          type="button"
          onClick={() => {
            const fn = toastMsg.action.onClick;
            dismissToast();
            fn();
          }}
          className="px-2 py-1 rounded-md bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/35 text-amber-200 font-semibold text-[11px] inline-flex items-center gap-1 shrink-0 cursor-pointer transition-colors"
        >
          <RotateCcw className="w-3 h-3" />
          <span>{toastMsg.action.label || 'Undo'}</span>
        </button>
      )}
    </div>
  );
}
