import {
  DEFAULT_CATEGORIES,
  DEFAULT_SUBCATEGORIES,
  INITIAL_MATERIALS,
  INITIAL_CATALOG_ITEMS_RAW
} from '../data/seedData.js';
import { syncAutoArmorSets } from './armorSets.js';

const SEED_PACK_ORDER = [
  '',
  'skyrim_base_pack_v1',
  'skyrim_base_pack_v2',
  'skyrim_base_pack_v3',
  'skyrim_base_pack_v4',
  'skyrim_base_pack_v5',
  'skyrim_base_pack_v6',
  'skyrim_base_pack_v7'
];

function getSeedPackRank(version) {
  const idx = SEED_PACK_ORDER.indexOf(version || '');
  return idx === -1 ? 0 : idx;
}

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
      packSize: Math.max(1, Math.floor(Number(item.packSize) || 1)),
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

export function sanitizeWeaponUpgradesMap(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const clean = {};
  Object.entries(raw).forEach(([weaponId, config]) => {
    if (!weaponId || !config || typeof config !== 'object') return;
    const rawTiers = Array.isArray(config.tiers) ? config.tiers : [];
    const tiers = rawTiers
      .filter((t) => t && typeof t === 'object')
      .map((t, idx) => {
        const mergedMats = new Map();
        (Array.isArray(t.materials) ? t.materials : []).forEach((m) => {
          if (!m || typeof m !== 'object' || !m.materialId) return;
          const qty = Math.max(0, Math.floor(Number(m.qty) || 0));
          if (qty <= 0) return;
          mergedMats.set(m.materialId, (mergedMats.get(m.materialId) || 0) + qty);
        });
        return {
          id: String(t.id || `tier_${idx + 1}`),
          name: String(t.name || `Tier ${idx + 1}`),
          materials: Array.from(mergedMats.entries()).map(([materialId, qty]) => ({
            materialId,
            qty
          })),
          customPrice: Math.max(0, Math.round(Number(t.customPrice) || 0)),
          useCustomPrice: Boolean(t.useCustomPrice)
        };
      });
    if (tiers.length > 0) {
      clean[weaponId] = { tiers };
    }
  });
  return clean;
}

export function mergeMissingSeedPack({
  materials,
  catalogItems,
  categories,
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
  let mergedMaterials =
    missingMaterials.length > 0 ? [...safeMaterials, ...missingMaterials] : safeMaterials;

  const currentRank = getSeedPackRank(currentVersion);

  // One-time v4 upgrade: raise legacy tiny lowThreshold defaults (<= 25) to realistic Skyforge targets
  let upgradedThresholdsCount = 0;
  if (!isFreshDefault && currentRank < getSeedPackRank('skyrim_base_pack_v4')) {
    const seedById = {};
    INITIAL_MATERIALS.forEach((seed) => {
      seedById[seed.id] = seed;
    });
    mergedMaterials = mergedMaterials.map((m) => {
      const seed = seedById[m.id];
      if (!seed) return m;
      const curMin = Number(m.lowThreshold ?? 5);
      if (curMin <= 25 && curMin !== seed.lowThreshold) {
        upgradedThresholdsCount += 1;
        return { ...m, lowThreshold: seed.lowThreshold };
      }
      return m;
    });
  }

  // One-time v5 upgrade: tune Moonstone (40), Quicksilver (60), and Orichalcum (60) defaults
  if (!isFreshDefault && currentRank < getSeedPackRank('skyrim_base_pack_v5')) {
    const v5Targets = {
      mat_moonstone_ore: { oldDefaults: [10, 200], next: 40 },
      mat_moonstone_ingot: { oldDefaults: [5, 100], next: 40 },
      mat_quicksilver_ore: { oldDefaults: [10, 200], next: 60 },
      mat_quicksilver_ingot: { oldDefaults: [5, 100], next: 60 },
      mat_orichalcum_ore: { oldDefaults: [10, 200], next: 60 },
      mat_orichalcum_ingot: { oldDefaults: [5, 100], next: 60 }
    };
    mergedMaterials = mergedMaterials.map((m) => {
      const rule = v5Targets[m.id];
      if (!rule) return m;
      const curMin = Number(m.lowThreshold ?? 5);
      if (rule.oldDefaults.includes(curMin) && curMin !== rule.next) {
        upgradedThresholdsCount += 1;
        return { ...m, lowThreshold: rule.next };
      }
      return m;
    });
  }

  const ingotMatIds = new Set(
    mergedMaterials
      .filter((m) => m.category === 'Smelted Ingots' || String(m.id).endsWith('_ingot'))
      .map((m) => m.id)
  );

  let safeCatalog = sanitizeCatalogArray(catalogItems);
  let upgradedGlassEbonyCount = 0;

  // One-time v2 upgrade: double ingot quantities on already-saved Glass & Ebony gear (only for < v2)
  if (!isFreshDefault && currentRank < getSeedPackRank('skyrim_base_pack_v2')) {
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
  // Only seed non-auto-set items first; then run syncAutoArmorSets so sets point to the ledger's actual piece IDs
  const missingCatalog = INITIAL_CATALOG_ITEMS_RAW.filter(
    (seed) =>
      !seed.autoGeneratedSet &&
      !existingCatIds.has(seed.id) &&
      !existingCatNames.has(seed.name.trim().toLowerCase())
  );
  let mergedCatalog =
    missingCatalog.length > 0 ? [...safeCatalog, ...missingCatalog] : safeCatalog;

  // One-time v3 upgrade: auto-generate Armor Sets for any 2+ Armor pieces sharing a base name
  let autoCreatedSetsCount = 0;
  if (!isFreshDefault && currentRank < getSeedPackRank('skyrim_base_pack_v3')) {
    const synced = syncAutoArmorSets(mergedCatalog);
    mergedCatalog = synced.items;
    autoCreatedSetsCount = synced.createdSets.length;
  }

  // One-time v7 upgrade: move existing Leather armor items from Hide/blank to Leather tier & sync Leather Armor Set
  let migratedLeatherTierCount = 0;
  if (!isFreshDefault && currentRank < getSeedPackRank('skyrim_base_pack_v7')) {
    mergedCatalog = mergedCatalog.map((item) => {
      if (item.category !== 'Armor') return item;
      const sub = (item.subCategory || '').trim().toLowerCase();
      if ((sub === '' || sub === 'hide') && /\bleather\b/i.test(item.name || '')) {
        migratedLeatherTierCount += 1;
        return { ...item, subCategory: 'Leather' };
      }
      return item;
    });
    const syncedLeather = syncAutoArmorSets(mergedCatalog, { onlyKeys: ['leather'] });
    mergedCatalog = syncedLeather.items;
    autoCreatedSetsCount += syncedLeather.createdSets.length;
  }

  const baseCategories = Array.isArray(categories) && categories.length > 0 ? [...categories] : [...DEFAULT_CATEGORIES];
  let categoriesChanged = false;
  DEFAULT_CATEGORIES.forEach((defaultCat) => {
    if (!baseCategories.includes(defaultCat)) {
      if (defaultCat === 'Ammo') {
        const armorIdx = baseCategories.indexOf('Armor');
        if (armorIdx >= 0) {
          baseCategories.splice(armorIdx + 1, 0, 'Ammo');
        } else {
          baseCategories.push('Ammo');
        }
      } else {
        baseCategories.push(defaultCat);
      }
      categoriesChanged = true;
    }
  });

  const baseSub = subCategories && typeof subCategories === 'object' ? { ...subCategories } : {};
  let subChanged = false;
  Object.entries(DEFAULT_SUBCATEGORIES).forEach(([cat, defaultTiers]) => {
    const current = Array.isArray(baseSub[cat]) ? [...baseSub[cat]] : [];
    const currentSet = new Set(current.map((t) => String(t).toLowerCase()));
    const toAdd = defaultTiers.filter((t) => !currentSet.has(t.toLowerCase()));
    if (toAdd.length > 0) {
      toAdd.forEach((tier) => {
        if (cat === 'Armor' && tier === 'Leather') {
          const hideIdx = current.findIndex((t) => String(t).toLowerCase() === 'hide');
          const ironIdx = current.findIndex((t) => String(t).toLowerCase() === 'iron');
          if (hideIdx >= 0) {
            current.splice(hideIdx + 1, 0, tier);
          } else if (ironIdx >= 0) {
            current.splice(ironIdx, 0, tier);
          } else {
            current.push(tier);
          }
        } else {
          current.push(tier);
        }
      });
      baseSub[cat] = current;
      subChanged = true;
    }
  });

  return {
    materials: mergedMaterials,
    catalogItems: mergedCatalog,
    categories: baseCategories,
    subCategories: baseSub,
    addedCatalogCount: missingCatalog.length,
    addedMaterialsCount: missingMaterials.length,
    upgradedGlassEbonyCount,
    autoCreatedSetsCount,
    upgradedThresholdsCount,
    changed:
      missingMaterials.length > 0 ||
      missingCatalog.length > 0 ||
      upgradedGlassEbonyCount > 0 ||
      autoCreatedSetsCount > 0 ||
      migratedLeatherTierCount > 0 ||
      upgradedThresholdsCount > 0 ||
      categoriesChanged ||
      subChanged
  };
}
