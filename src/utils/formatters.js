export const ROUND_TO_FIVE_THRESHOLD = 50;

export function roundToNearestFive(amount, minThreshold = ROUND_TO_FIVE_THRESHOLD) {
  const num = Number(amount) || 0;
  if (num <= 0) return 0;
  if (num < minThreshold) {
    return Math.max(1, Math.round(num));
  }
  return Math.round(num / 5) * 5;
}

export function getLocalDateString(daysOffset = 0) {
  const d = new Date();
  d.setDate(d.getDate() + daysOffset);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function createId(prefix) {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
}

export function parseTimestampMs(value, fallbackId = '') {
  if (typeof value === 'number' && Number.isFinite(value) && value > 0) {
    return value;
  }
  if (typeof value === 'string' && value.trim()) {
    const parsed = Date.parse(value);
    if (Number.isFinite(parsed)) return parsed;
  }
  if (typeof fallbackId === 'string' && fallbackId) {
    const match = fallbackId.match(/^[a-z]+_(\d{12,15})(?:_|$)/i);
    if (match) {
      const ms = Number(match[1]);
      if (Number.isFinite(ms) && ms > 946684800000) return ms;
    }
  }
  return null;
}

export function formatLocalDateTime(value, { fallbackDate = '', fallbackId = '' } = {}) {
  const ms = parseTimestampMs(value, fallbackId);
  if (ms === null) {
    const fallback = String(fallbackDate || '').trim();
    return {
      dateLabel: fallback,
      timeLabel: '',
      display: fallback,
      fullTooltip: fallback
    };
  }

  const d = new Date(ms);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  const dateLabel = `${year}-${month}-${day}`;
  const timeLabel = d.toLocaleTimeString(undefined, {
    hour: 'numeric',
    minute: '2-digit'
  });
  const fullTooltip = d.toLocaleString(undefined, {
    dateStyle: 'full',
    timeStyle: 'long'
  });

  return {
    dateLabel,
    timeLabel,
    display: `${dateLabel} · ${timeLabel}`,
    fullTooltip
  };
}
