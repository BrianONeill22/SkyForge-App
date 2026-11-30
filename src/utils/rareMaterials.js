const RARE_MATERIAL_IDS = new Set([
  'mat_ebony_ore',
  'mat_ebony_ingot',
  'mat_stalhrim_ore',
  'mat_stalhrim_ingot',
  'mat_dragon_scales'
]);

const RARE_MATERIAL_NAME_RE = /\b(ebony|stalhrim|dragon\s*scales?)\b/i;

export const RARE_MATERIALS_CALLOUT_TITLE = 'TREASURES OF THE CIRCLE — ALWAYS WANTED';
export const RARE_MATERIALS_CALLOUT_TEXT =
  'Ebony, Stalhrim & Dragon Scales are always sought by the Companions — bring word to Jorrvaskr or The Skyforge if you find any!';

/**
 * Returns true if a material (or material id/name) is an extremely rare resource
 * (Ebony, Stalhrim, Dragon Scales) that should not clog routine restock lists or low-stock alarms.
 */
export function isRareMaterial(matOrId) {
  if (!matOrId) return false;
  if (typeof matOrId === 'string') {
    return RARE_MATERIAL_IDS.has(matOrId) || RARE_MATERIAL_NAME_RE.test(matOrId);
  }
  const id = String(matOrId.id || matOrId.matId || '');
  const name = String(matOrId.name || matOrId.material?.name || '');
  return RARE_MATERIAL_IDS.has(id) || RARE_MATERIAL_NAME_RE.test(name);
}

/**
 * Standard low-stock check that automatically ignores extremely rare materials
 * and materials with Min set to 0.
 */
export function isRoutineLowStock(mat) {
  if (!mat || isRareMaterial(mat)) return false;
  const min = Math.max(0, Number(mat.lowThreshold ?? 5));
  if (min <= 0) return false;
  return (Number(mat.stock) || 0) < min;
}

/**
 * Computes how many units to restock to reach the material's target stock level.
 * For large stock targets (>= 50, e.g. 100 ingots or 500 ore), tops up directly to Min;
 * for small thresholds (< 50), tops up to 2x Min for a comfortable buffer.
 */
export function getSuggestedRestockQty(mat, incomingQty = 0) {
  const stock = Math.max(0, Number(mat?.stock) || 0);
  const incoming = Math.max(0, Number(incomingQty) || 0);
  const min = Math.max(0, Number(mat?.lowThreshold ?? 5));
  if (min <= 0) return 0;
  const target = min >= 50 ? min : min * 2;
  return Math.max(0, target - stock - incoming);
}
