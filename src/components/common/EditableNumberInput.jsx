import React, { useState, useEffect, useRef } from 'react';

/**
 * Ergonomic numeric input that never snaps to 0 while backspacing/typing.
 * - Maintains local string state while focused so clearing the box works naturally.
 * - Optional `allowDelta` lets users type "+50" or "-12" to adjust relative to current value.
 * - Optional `commitOnChange` updates parent immediately when a valid number is typed
 *   (useful for live cart totals) while still allowing empty intermediate text.
 * - Pressing Escape cancels and restores the original value.
 */
export default function EditableNumberInput({
  value,
  onCommit,
  min = 0,
  max = Infinity,
  integer = true,
  allowDelta = false,
  commitOnChange = false,
  emptyDisplaysBlank = false,
  revertOnEmpty = true,
  disabled = false,
  placeholder = '0',
  className = '',
  title,
  onNavigate,
  onKeyDown,
  ...rest
}) {
  const numVal = Number.isFinite(Number(value)) ? Number(value) : 0;
  const displayFromProp = emptyDisplaysBlank && numVal === 0 ? '' : String(numVal);

  const [focused, setFocused] = useState(false);
  const [draft, setDraft] = useState(displayFromProp);
  const inputRef = useRef(null);
  const cancelledRef = useRef(false);

  useEffect(() => {
    if (!focused) {
      setDraft(emptyDisplaysBlank && numVal === 0 ? '' : String(numVal));
    }
  }, [numVal, focused, emptyDisplaysBlank]);

  const clampAndRound = (rawNum) => {
    let n = integer ? Math.round(rawNum) : Math.round(rawNum * 100) / 100;
    if (Number.isFinite(min)) n = Math.max(min, n);
    if (Number.isFinite(max)) n = Math.min(max, n);
    return n;
  };

  const parseDraft = (rawText) => {
    const trimmed = String(rawText ?? '').trim();
    if (trimmed === '') return { valid: false, isEmpty: true };

    if (allowDelta && /^[+-]\s*\d+(\.\d+)?$/.test(trimmed)) {
      const delta = Number(trimmed.replace(/\s+/g, ''));
      if (Number.isFinite(delta)) {
        return { valid: true, isDelta: true, delta, next: clampAndRound(numVal + delta) };
      }
    }

    const parsed = Number(trimmed);
    if (!Number.isFinite(parsed)) return { valid: false, isEmpty: false };
    return { valid: true, isDelta: false, next: clampAndRound(parsed) };
  };

  const commitValue = (rawText) => {
    const res = parseDraft(rawText);
    if (res.valid) {
      if (res.next !== numVal || res.isDelta) {
        onCommit?.(res.next);
      }
      return res.next;
    }
    if (res.isEmpty && !revertOnEmpty) {
      const fallback = Number.isFinite(min) ? min : 0;
      if (fallback !== numVal) onCommit?.(fallback);
      return fallback;
    }
    return numVal;
  };

  const handleFocus = (e) => {
    cancelledRef.current = false;
    setFocused(true);
    setDraft(emptyDisplaysBlank && numVal === 0 ? '' : String(numVal));
    requestAnimationFrame(() => {
      e.target.select?.();
    });
  };

  const handleChange = (e) => {
    const nextText = e.target.value;
    // Allow digits, optional leading +/- (when allowDelta), and decimal point (when !integer)
    const pattern = allowDelta
      ? integer
        ? /^[+-]?\d*$/
        : /^[+-]?\d*\.?\d*$/
      : integer
      ? /^\d*$/
      : /^\d*\.?\d*$/;

    if (!pattern.test(nextText)) return;
    setDraft(nextText);

    if (commitOnChange && !allowDelta) {
      if (nextText === '') {
        if (!revertOnEmpty) onCommit?.(Number.isFinite(min) ? min : 0);
        return;
      }
      const parsed = Number(nextText);
      if (Number.isFinite(parsed)) {
        const clamped = clampAndRound(parsed);
        if (clamped !== numVal) onCommit?.(clamped);
      }
    }
  };

  const handleBlur = () => {
    setFocused(false);
    if (cancelledRef.current) {
      cancelledRef.current = false;
      setDraft(displayFromProp);
      return;
    }
    const finalVal = commitValue(draft);
    setDraft(emptyDisplaysBlank && finalVal === 0 ? '' : String(finalVal));
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      cancelledRef.current = true;
      setDraft(displayFromProp);
      inputRef.current?.blur();
      return;
    }

    if (e.key === 'Enter' || e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      if (onNavigate) {
        e.preventDefault();
        const finalVal = commitValue(draft);
        setDraft(emptyDisplaysBlank && finalVal === 0 ? '' : String(finalVal));
        onNavigate(e, e.key === 'ArrowUp' ? -1 : 1);
        return;
      }
      if (e.key === 'Enter') {
        e.preventDefault();
        const finalVal = commitValue(draft);
        setDraft(emptyDisplaysBlank && finalVal === 0 ? '' : String(finalVal));
        inputRef.current?.blur();
      }
    }

    onKeyDown?.(e);
  };

  const liveDeltaPreview =
    focused && allowDelta ? parseDraft(draft) : null;
  const showDeltaPreview = Boolean(liveDeltaPreview?.valid && liveDeltaPreview.isDelta);

  if (showDeltaPreview) {
    return (
      <span className="relative inline-flex items-center">
        <input
          ref={inputRef}
          type="text"
          inputMode="numeric"
          disabled={disabled}
          value={draft}
          placeholder={placeholder}
          title={title}
          onFocus={handleFocus}
          onChange={handleChange}
          onBlur={handleBlur}
          onKeyDown={handleKeyDown}
          className={className}
          {...rest}
        />
        <span className="pointer-events-none absolute -top-5 left-1/2 -translate-x-1/2 px-1.5 py-0.5 rounded bg-amber-500 text-zinc-950 text-[10px] font-bold whitespace-nowrap shadow-md tabular-nums z-20">
          → {liveDeltaPreview.next}
        </span>
      </span>
    );
  }

  return (
    <input
      ref={inputRef}
      type="text"
      inputMode={integer && !allowDelta ? 'numeric' : 'decimal'}
      disabled={disabled}
      value={focused ? draft : displayFromProp}
      placeholder={placeholder}
      title={title}
      onFocus={handleFocus}
      onChange={handleChange}
      onBlur={handleBlur}
      onKeyDown={handleKeyDown}
      className={className}
      {...rest}
    />
  );
}
