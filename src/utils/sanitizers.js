import {
  SEED_CATALOG_PACK_VERSION,
  DEFAULT_SUBCATEGORIES,
  INITIAL_MATERIALS,
  INITIAL_CATALOG_ITEMS_RAW
} from '../data/seedData.js';

export function sanitizeCatalogArray(list) {
  if (!Array.isArray(list)) return [];
  return list
    .filter((item) => item && typeof item === 'object' && item.id)
    .map((item) => ({
      ...item,
      name: String(item.name || 'Unnamed Item'),
      category: String(item.category || 'Unsorted'),
      subCategory: String(item.subCategory || ''),
      description: String(item.description || ''),
      stock: Math.max(0, Number(item.stock) || 0),
      customPrice: Math.max(0, Number(item.customPrice) || 0),
      useCustomPrice: Boolean(item.useCustomPrice),
      recipe: Array.isArray(item.recipe) ? item.recipe.filter((r) => r && r.materialId) : [],
      bundleItems: Array.isArray(item.bundleItems)
        ? item.bundleItems.filter((p) => p && p.itemId)
        : []
    }));
}

export function sanitizeMaterialsArray(list) {
  if (!Array.isArray(list)) return [];
  return list
    .filter((m) => m && typeof m === 'object' && m.id)
    .map((m) => ({
      ...m,
      name: String(m.name || 'Unnamed Resource'),
      category: String(m.category || 'Raw Ore'),
      buyPrice: Math.max(0, Number(m.buyPrice) || 0),
      stock: Math.max(0, Number(m.stock) || 0),
      lowThreshold: Math.max(0, Number(m.lowThreshold ?? 5))
    }));
}

export function mergeMissingSeedPack({
  materials,
  catalogItems,
  subCategories,
  currentVersion = '',
  isFreshDefault = false
}) {
  const safeMaterials = sanitizeMaterialsArray(materials);
  const existingMatIds = new Set(safeMaterials.map((m) => m.id));
  const existingMatNames = new Set(safeMaterials.map((m) => m.name.trim().toLowerCase()));
  const missingMaterials = INITIAL_MATERIALS.filter(
    (seed) => !existingMatIds.has(seed.id) && !existingMatNames.has(seed.name.trim().toLowerCase())
  );
  const mergedMaterials =
    missingMaterials.length > 0 ? [...safeMaterials, ...missingMaterials] : safeMaterials;

  const ingotMatIds = new Set(
    mergedMaterials
      .filter((m) => m.category === 'Smelted Ingots' || String(m.id).endsWith('_ingot'))
      .map((m) => m.id)
  );

  let safeCatalog = sanitizeCatalogArray(catalogItems);
  let upgradedGlassEbonyCount = 0;

  // One-time v2 upgrade: double ingot quantities on already-saved Glass & Ebony gear
  if (!isFreshDefault && currentVersion !== SEED_CATALOG_PACK_VERSION) {
    safeCatalog = safeCatalog.map((item) => {
      const sub = (item.subCategory || '').trim().toLowerCase();
      if (sub !== 'glass' && sub !== 'ebony') return item;
      if (item.category === 'Ingots & Materials') return item;
      let touched = false;
      const nextRecipe = (item.recipe || []).map((req) => {
        if (ingotMatIds.has(req.materialId)) {
          touched = true;
          return { ...req, qty: (Number(req.qty) || 0) * 2 };
        }
        return req;
      });
      if (!touched) return item;
      upgradedGlassEbonyCount += 1;
      return { ...item, recipe: nextRecipe };
    });
  }

  const existingCatIds = new Set(safeCatalog.map((c) => c.id));
  const existingCatNames = new Set(safeCatalog.map((c) => c.name.trim().toLowerCase()));
  const missingCatalog = INITIAL_CATALOG_ITEMS_RAW.filter(
    (seed) => !existingCatIds.has(seed.id) && !existingCatNames.has(seed.name.trim().toLowerCase())
  );
  const mergedCatalog =
    missingCatalog.length > 0 ? [...safeCatalog, ...missingCatalog] : safeCatalog;

  const baseSub = subCategories && typeof subCategories === 'object' ? { ...subCategories } : {};
  let subChanged = false;
  Object.entries(DEFAULT_SUBCATEGORIES).forEach(([cat, defaultTiers]) => {
    const current = Array.isArray(baseSub[cat]) ? baseSub[cat] : [];
    const currentSet = new Set(current.map((t) => String(t).toLowerCase()));
    const toAdd = defaultTiers.filter((t) => !currentSet.has(t.toLowerCase()));
    if (toAdd.length > 0) {
      baseSub[cat] = [...current, ...toAdd];
      subChanged = true;
    }
  });

  return {
    materials: mergedMaterials,
    catalogItems: mergedCatalog,
    subCategories: baseSub,
    addedCatalogCount: missingCatalog.length,
    addedMaterialsCount: missingMaterials.length,
    upgradedGlassEbonyCount,
    changed:
      missingMaterials.length > 0 ||
      missingCatalog.length > 0 ||
      upgradedGlassEbonyCount > 0 ||
      subChanged
  };
}
