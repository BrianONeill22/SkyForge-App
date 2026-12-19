import {
  DEFAULT_CATEGORIES,
  DEFAULT_SUBCATEGORIES,
  INITIAL_MATERIALS,
  INITIAL_CATALOG_ITEMS_RAW
} from '../data/seedData.js';
import { syncAutoArmorSets } from './armorSets.js';
import {
  DWEMER_SCRAP_CATEGORY,
  DWARVEN_INGOT_ID,
  isDwemerScrapName
} from './dwemerScrap.js';
import { sanitizeAvatarUrl } from './avatarImage.js';

const SEED_PACK_ORDER = [
  '',
  'skyrim_base_pack_v1',
  'skyrim_base_pack_v2',
  'skyrim_base_pack_v3',
  'skyrim_base_pack_v4',
  'skyrim_base_pack_v5',
  'skyrim_base_pack_v6',
  'skyrim_base_pack_v7',
  'skyrim_base_pack_v8'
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
    .map((m) => {
      const {
        sortOrder: rawSortOrder,
        dwarvenScrapQty: rawScrapQty,
        dwarvenIngotYield: rawIngotYield,
        ...rest
      } = m;
      const clean = {
        ...rest,
        name: String(m.name || 'Unnamed Resource'),
        category: String(m.category || 'Raw Ore'),
        buyPrice: Math.max(0, Number(m.buyPrice) || 0),
        stock: Math.max(0, Number(m.stock) || 0),
        lowThreshold: Math.max(0, Number(m.lowThreshold ?? 5))
      };
      if (typeof rawSortOrder === 'number' && Number.isFinite(rawSortOrder)) {
        clean.sortOrder = rawSortOrder;
      }
      if (typeof rawScrapQty === 'number' && Number.isFinite(rawScrapQty) && rawScrapQty >= 1) {
        clean.dwarvenScrapQty = Math.floor(rawScrapQty);
      }
      if (
        typeof rawIngotYield === 'number' &&
        Number.isFinite(rawIngotYield) &&
        rawIngotYield >= 0
      ) {
        clean.dwarvenIngotYield = Math.floor(rawIngotYield);
      }
      return clean;
    });
}

export const DEFAULT_WEAPON_UPGRADES = {
  defaultMaterialId: 'mat_iron_ingot',
  activePresetId: '',
  tiers: [
    {
      id: 'upg_tier_1',
      name: 'Tier 1',
      qty: 1,
      materialId: '',
      customPrice: 0,
      useCustomPrice: false
    },
    {
      id: 'upg_tier_2',
      name: 'Tier 2',
      qty: 2,
      materialId: '',
      customPrice: 0,
      useCustomPrice: false
    },
    {
      id: 'upg_tier_3',
      name: 'Tier 3',
      qty: 3,
      materialId: '',
      customPrice: 0,
      useCustomPrice: false
    },
    {
      id: 'upg_tier_4',
      name: 'Tier 4',
      qty: 4,
      materialId: '',
      customPrice: 0,
      useCustomPrice: false
    }
  ],
  presets: []
};

export function cloneDefaultWeaponUpgrades() {
  return {
    defaultMaterialId: DEFAULT_WEAPON_UPGRADES.defaultMaterialId,
    activePresetId: '',
    tiers: DEFAULT_WEAPON_UPGRADES.tiers.map((t) => ({ ...t })),
    presets: []
  };
}

function sanitizeUpgradeTierList(rawTiers) {
  return (Array.isArray(rawTiers) ? rawTiers : [])
    .filter((t) => t && typeof t === 'object')
    .slice(0, 25)
    .map((t, idx) => {
      // Support migrating legacy per-tier materials[] array into single materialId + qty
      const legacyFirstMat =
        Array.isArray(t.materials) && t.materials.length > 0 && t.materials[0]
          ? t.materials[0]
          : null;
      const rawQty = t.qty !== undefined ? t.qty : legacyFirstMat?.qty;
      const qty = Math.max(1, Math.floor(Number(rawQty) || 1));
      const materialId =
        typeof t.materialId === 'string'
          ? t.materialId.trim()
          : legacyFirstMat?.materialId
          ? String(legacyFirstMat.materialId).trim()
          : '';
      return {
        id: String(t.id || `upg_tier_${idx + 1}`),
        name: String(t.name || `Tier ${idx + 1}`),
        qty,
        materialId,
        customPrice: Math.max(0, Math.round(Number(t.customPrice) || 0)),
        useCustomPrice: Boolean(t.useCustomPrice)
      };
    });
}

function sanitizeUpgradePresetList(rawPresets) {
  return (Array.isArray(rawPresets) ? rawPresets : [])
    .filter((p) => p && typeof p === 'object')
    .slice(0, 50)
    .map((p, idx) => ({
      id: String(p.id || `upg_preset_${idx + 1}`),
      name: String(p.name || `Preset ${idx + 1}`).trim() || `Preset ${idx + 1}`,
      defaultMaterialId:
        typeof p.defaultMaterialId === 'string' && p.defaultMaterialId.trim()
          ? p.defaultMaterialId.trim()
          : DEFAULT_WEAPON_UPGRADES.defaultMaterialId,
      tiers: sanitizeUpgradeTierList(p.tiers)
    }));
}

export function sanitizeWeaponUpgrades(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return cloneDefaultWeaponUpgrades();
  }

  // New bench-level shape: { defaultMaterialId, activePresetId, tiers: [...], presets: [...] }
  if (Array.isArray(raw.tiers)) {
    const presets = sanitizeUpgradePresetList(raw.presets);
    const rawActiveId = typeof raw.activePresetId === 'string' ? raw.activePresetId.trim() : '';
    const activePresetId = presets.some((p) => p.id === rawActiveId) ? rawActiveId : '';
    return {
      defaultMaterialId:
        typeof raw.defaultMaterialId === 'string' && raw.defaultMaterialId.trim()
          ? raw.defaultMaterialId.trim()
          : DEFAULT_WEAPON_UPGRADES.defaultMaterialId,
      activePresetId,
      tiers: sanitizeUpgradeTierList(raw.tiers),
      presets
    };
  }

  // Legacy per-weapon map shape: { [weaponId]: { tiers: [...] } }
  const legacyEntries = Object.values(raw).filter(
    (cfg) => cfg && typeof cfg === 'object' && Array.isArray(cfg.tiers) && cfg.tiers.length > 0
  );
  if (legacyEntries.length > 0) {
    const firstTiers = sanitizeUpgradeTierList(legacyEntries[0].tiers);
    const detectedDefault =
      firstTiers.find((t) => t.materialId)?.materialId ||
      DEFAULT_WEAPON_UPGRADES.defaultMaterialId;
    return {
      defaultMaterialId: detectedDefault,
      activePresetId: '',
      tiers: firstTiers.map((t) => ({
        ...t,
        materialId: t.materialId === detectedDefault ? '' : t.materialId
      })),
      presets: []
    };
  }

  return cloneDefaultWeaponUpgrades();
}

export const sanitizeWeaponUpgradesMap = sanitizeWeaponUpgrades;

export function sanitizeParchmentPriceModes(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const clean = {};
  Object.entries(raw).forEach(([matId, mode]) => {
    if (!matId) return;
    if (mode === 'ask' || mode === 'omit') {
      clean[String(matId)] = mode;
    }
  });
  return clean;
}

export function sanitizeManagedUsersArray(list) {
  if (!Array.isArray(list)) return [];
  return list
    .filter((u) => u && typeof u === 'object' && u.id)
    .map((u) => {
      const { avatarUrl: rawAvatar, ...rest } = u;
      const cleanAvatar = sanitizeAvatarUrl(rawAvatar);
      const clean = {
        ...rest,
        id: String(u.id),
        displayName: String(u.displayName || u.username || 'Member'),
        username: String(u.username || ''),
        password: String(u.password || ''),
        role: String(u.role || 'smith'),
        isOnline: u.isOnline !== false
      };
      if (cleanAvatar) {
        clean.avatarUrl = cleanAvatar;
      }
      return clean;
    });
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

  // One-time v8 upgrade: move Dwemer scrap items out of Smelted Ingots & decouple Dwarven Metal Ingot recipe
  let migratedDwemerCount = 0;
  if (!isFreshDefault && currentRank < getSeedPackRank('skyrim_base_pack_v8')) {
    const legacyPlatePrice =
      Number(mergedMaterials.find((m) => m.id === 'mat_dwemer_plate')?.buyPrice) || 0;
    mergedMaterials = mergedMaterials.map((m) => {
      if (m.category === 'Smelted Ingots' && isDwemerScrapName(m.name)) {
        migratedDwemerCount += 1;
        return { ...m, category: DWEMER_SCRAP_CATEGORY };
      }
      if (m.id === DWARVEN_INGOT_ID && (Number(m.buyPrice) || 0) <= 0 && legacyPlatePrice > 0) {
        migratedDwemerCount += 1;
        return { ...m, buyPrice: legacyPlatePrice };
      }
      return m;
    });

    mergedCatalog = mergedCatalog.map((item) => {
      if (item.id !== 'cat_dwarven_ingot') return item;
      const isLegacyPlateRecipe =
        Array.isArray(item.recipe) &&
        item.recipe.length === 1 &&
        item.recipe[0]?.materialId === 'mat_dwemer_plate';
      if (!isLegacyPlateRecipe) return item;
      migratedDwemerCount += 1;
      return {
        ...item,
        description: 'Smelted from Dwemer scrap metal (yield varies by scrap piece).',
        recipe: [{ materialId: DWARVEN_INGOT_ID, qty: 1 }]
      };
    });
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
      migratedDwemerCount > 0 ||
      upgradedThresholdsCount > 0 ||
      categoriesChanged ||
      subChanged
  };
}
