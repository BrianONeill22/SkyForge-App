import { useState, useRef, useCallback, useEffect } from 'react';

export function useToast() {
  const [toastMsg, setToastMsg] = useState(null);
  const timerRef = useRef(null);

  const dismissToast = useCallback(() => {
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = null;
    setToastMsg(null);
  }, []);

  const showToast = useCallback((text, type = 'success', options = {}) => {
    if (timerRef.current) clearTimeout(timerRef.current);
    const action = options?.action || null;
    const duration = Number(options?.durationMs) || (action ? 6500 : 3500);
    setToastMsg({ text, type, action });
    timerRef.current = setTimeout(() => setToastMsg(null), duration);
  }, []);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  return { toastMsg, showToast, dismissToast };
}
