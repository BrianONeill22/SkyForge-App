const RARE_MATERIAL_IDS = new Set([
  'mat_ebony_ore',
  'mat_ebony_ingot',
  'mat_stalhrim_ore',
  'mat_stalhrim_ingot',
  'mat_dragon_scales'
]);

const RARE_MATERIAL_NAME_RE = /\b(ebony|stalhrim|dragon\s*scales?)\b/i;

const OPEN_BOUNTY_MATERIAL_IDS = new Set([
  'mat_malachite_ore',
  'mat_malachite_ingot',
  'mat_dwarven_ingot',
  'mat_dwemer_plate'
]);

const OPEN_BOUNTY_NAME_RE = /\b(malachite|dwarven|dwemer)\b/i;

const COMMON_SMELTED_INGOT_IDS = new Set([
  'mat_iron_ingot',
  'mat_steel_ingot',
  'mat_corundum_ingot',
  'mat_silver_ingot',
  'mat_quicksilver_ingot',
  'mat_orichalcum_ingot',
  'mat_gold_ingot',
  'mat_moonstone_ingot'
]);

export const RARE_MATERIALS_CALLOUT_TITLE = 'TREASURES OF THE CIRCLE — ALWAYS WANTED';
export const RARE_MATERIALS_CALLOUT_TEXT =
  'Ebony, Stalhrim & Dragon Scales are always sought by the Companions — bring word to Jorrvaskr or The Skyforge if you find any!';

/**
 * Extremely rare materials (Ebony, Stalhrim, Dragon Scales):
 * never listed for restock; highlighted in the rare callout note instead.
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
 * Scarce open-bounty materials (Malachite & Dwarven/Dwemer):
 * always wanted in any quantity with per-unit pay, rather than a fixed restock amount.
 */
export function isOpenBountyMaterial(matOrId) {
  if (!matOrId) return false;
  if (typeof matOrId === 'string') {
    return OPEN_BOUNTY_MATERIAL_IDS.has(matOrId) || OPEN_BOUNTY_NAME_RE.test(matOrId);
  }
  const id = String(matOrId.id || matOrId.matId || '');
  const name = String(matOrId.name || matOrId.material?.name || '');
  return OPEN_BOUNTY_MATERIAL_IDS.has(id) || OPEN_BOUNTY_NAME_RE.test(name);
}

/**
 * True if a material should be excluded from fixed-quantity routine restock lists.
 */
export function isSpecialTierMaterial(matOrId) {
  return isRareMaterial(matOrId) || isOpenBountyMaterial(matOrId);
}

/**
 * Common smelted ingots below Malachite/Dwarven tier (Iron, Steel, Corundum, Silver,
 * Quicksilver, Orichalcum, Gold, Moonstone) that The Skyforge smelts in-house rather
 * than listing to buy from suppliers.
 */
export function isCommonSmeltedIngot(matOrId) {
  if (!matOrId || isSpecialTierMaterial(matOrId)) return false;
  if (typeof matOrId === 'string') return COMMON_SMELTED_INGOT_IDS.has(matOrId);
  const id = String(matOrId.id || matOrId.matId || '');
  if (COMMON_SMELTED_INGOT_IDS.has(id)) return true;
  return matOrId.category === 'Smelted Ingots' || matOrId.material?.category === 'Smelted Ingots';
}

/**
 * Standard low-stock check that automatically ignores rare & open-bounty materials
 * and materials with Min set to 0.
 */
export function isRoutineLowStock(mat) {
  if (!mat || isSpecialTierMaterial(mat)) return false;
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
