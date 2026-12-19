/**
 * Client-side avatar helpers for member profile pictures.
 * Images uploaded from disk are center-cropped to a square and compressed so they
 * sync smoothly inside the single-document Firestore ledger without bloating storage.
 */

const MAX_AVATAR_DIMENSION = 160;
const MAX_AVATAR_DATA_URL_LENGTH = 48000;

export function getMemberInitials(name) {
  const clean = String(name || '').trim();
  if (!clean) return '?';
  const parts = clean.split(/\s+/).filter(Boolean);
  if (parts.length === 1) {
    return parts[0].slice(0, 2).toUpperCase();
  }
  return `${parts[0][0] || ''}${parts[parts.length - 1][0] || ''}`.toUpperCase();
}

export function sanitizeAvatarUrl(raw) {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (/^data:image\/(png|jpeg|jpg|webp|gif);base64,/i.test(trimmed)) {
    return trimmed.length <= MAX_AVATAR_DATA_URL_LENGTH ? trimmed : '';
  }
  if (/^https?:\/\//i.test(trimmed) && trimmed.length <= 2048) {
    return trimmed;
  }
  return '';
}

export function compressAvatarFile(file) {
  return new Promise((resolve, reject) => {
    if (!file || !(file instanceof Blob)) {
      reject(new Error('Please select a valid image file.'));
      return;
    }
    if (!String(file.type || '').startsWith('image/')) {
      reject(new Error('Only image files (PNG, JPG, WebP, GIF) are supported.'));
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read the selected image file.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Could not decode the selected image.'));
      img.onload = () => {
        try {
          const srcW = img.naturalWidth || img.width || 1;
          const srcH = img.naturalHeight || img.height || 1;
          const side = Math.min(srcW, srcH);
          const sx = Math.floor((srcW - side) / 2);
          const sy = Math.floor((srcH - side) / 2);

          const targetSize = Math.min(MAX_AVATAR_DIMENSION, side);
          const canvas = document.createElement('canvas');
          canvas.width = targetSize;
          canvas.height = targetSize;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            reject(new Error('Canvas rendering is unavailable in this browser.'));
            return;
          }

          ctx.fillStyle = '#0f0f12';
          ctx.fillRect(0, 0, targetSize, targetSize);
          ctx.drawImage(img, sx, sy, side, side, 0, 0, targetSize, targetSize);

          // Try WebP first for best quality-per-byte, fall back to JPEG
          let dataUrl = '';
          const qualities = [0.82, 0.7, 0.55];
          for (const q of qualities) {
            const webp = canvas.toDataURL('image/webp', q);
            if (webp.startsWith('data:image/webp') && webp.length <= MAX_AVATAR_DATA_URL_LENGTH) {
              dataUrl = webp;
              break;
            }
            const jpeg = canvas.toDataURL('image/jpeg', q);
            if (jpeg.length <= MAX_AVATAR_DATA_URL_LENGTH) {
              dataUrl = jpeg;
              break;
            }
          }

          if (!dataUrl) {
            // Last resort: smaller dimensions
            const smallCanvas = document.createElement('canvas');
            smallCanvas.width = 96;
            smallCanvas.height = 96;
            const sCtx = smallCanvas.getContext('2d');
            sCtx.fillStyle = '#0f0f12';
            sCtx.fillRect(0, 0, 96, 96);
            sCtx.drawImage(canvas, 0, 0, 96, 96);
            dataUrl = smallCanvas.toDataURL('image/jpeg', 0.65);
          }

          resolve(dataUrl);
        } catch {
          reject(new Error('Failed to process profile image.'));
        }
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  });
}
