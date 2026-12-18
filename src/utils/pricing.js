import { SMELTED_MAT_TO_CATALOG_ID, DEFAULT_SMELT_RECIPES_BY_ID } from '../data/seedData.js';
import {
  computeDwemerScrapBuyPrice,
  getDwemerScrapConversion,
  isDwarvenIngotMaterial,
  isDwemerScrapMaterial
} from './dwemerScrap.js';
import {
  roundToNearestFive,
  ROUND_TO_FIVE_THRESHOLD,
  getLocalDateString
} from './formatters.js';

export const CHART_PALETTE = [
  '#f59e0b',
  '#ef4444',
  '#10b981',
  '#3b82f6',
  '#a855f7',
  '#f97316',
  '#14b8a6',
  '#eab308',
  '#ec4899',
  '#6366f1'
];

export function findSmeltRecipeForMaterial(mat, catalogList, matList) {
  if (!mat || isDwarvenIngotMaterial(mat) || isDwemerScrapMaterial(mat)) {
    return null;
  }

  const mappedCatId = SMELTED_MAT_TO_CATALOG_ID[mat.id];
  if (mappedCatId) {
    const found = catalogList.find((c) => c.id === mappedCatId);
    if (found && Array.isArray(found.recipe) && found.recipe.length > 0) return found.recipe;
  }

  if (mat.category === 'Smelted Ingots' || mat.id.endsWith('_ingot')) {
    const normalizedMatName = mat.name.toLowerCase().trim();
    const byName = catalogList.find((c) => {
      const cName = c.name.toLowerCase().trim();
      return (
        cName === normalizedMatName ||
        cName.startsWith(normalizedMatName) ||
        normalizedMatName.startsWith(cName)
      );
    });
    if (byName && Array.isArray(byName.recipe) && byName.recipe.length > 0) return byName.recipe;
  }

  if (DEFAULT_SMELT_RECIPES_BY_ID[mat.id]) {
    return DEFAULT_SMELT_RECIPES_BY_ID[mat.id].map((req) => {
      const matchedIng =
        matList.find((m) => m.id === req.materialId) ||
        matList.find((m) => m.name.toLowerCase().includes(req.nameHint));
      return { materialId: matchedIng ? matchedIng.id : req.materialId, qty: req.qty };
    });
  }

  return null;
}

const METAL_TIER_PATTERNS = [
  ['iron'],
  ['corundum'],
  ['steel'],
  ['silver'],
  ['gold'],
  ['dwarven', 'dwemer'],
  ['orichalcum'],
  ['moonstone'],
  ['quicksilver'],
  ['malachite'],
  ['ebony'],
  ['stalhrim']
];

export function getMetalTierRank(item) {
  const haystack = `${item?.id || ''} ${item?.name || ''}`.toLowerCase();
  for (let i = 0; i < METAL_TIER_PATTERNS.length; i += 1) {
    if (METAL_TIER_PATTERNS[i].some((token) => haystack.includes(token))) return i;
  }
  return METAL_TIER_PATTERNS.length;
}

export function compareMaterialsInCategory(a, b, origIdxA = 0, origIdxB = 0) {
  const hasSortA = typeof a?.sortOrder === 'number' && Number.isFinite(a.sortOrder);
  const hasSortB = typeof b?.sortOrder === 'number' && Number.isFinite(b.sortOrder);
  if (hasSortA && hasSortB) {
    if (a.sortOrder !== b.sortOrder) return a.sortOrder - b.sortOrder;
    return origIdxA - origIdxB;
  }
  if (hasSortA !== hasSortB) {
    return hasSortA ? -1 : 1;
  }
  if (a?.category === 'Smelted Ingots' || a?.category === 'Raw Ore') {
    const ra = getMetalTierRank(a);
    const rb = getMetalTierRank(b);
    if (ra !== rb) return ra - rb;
  }
  return origIdxA - origIdxB;
}

export function resolveMaterialsWithSmeltCost(materials, catalogItems) {
  const baseMaterialMap = {};
  materials.forEach((m) => {
    baseMaterialMap[m.id] = m;
  });

  const dwarvenIngotMat = materials.find((m) => isDwarvenIngotMaterial(m));
  const dwarvenIngotPrice = Math.max(0, Number(dwarvenIngotMat?.buyPrice) || 0);

  const resolved = materials.map((mat, index) => {
    if (isDwarvenIngotMaterial(mat)) {
      return {
        ...mat,
        isAutoSmeltedCost: false,
        isDwarvenIngot: true,
        isDwemerScrap: false,
        isAutoDwemerPrice: false,
        _origIdx: index
      };
    }

    const dwemerConversion = getDwemerScrapConversion(mat);
    if (dwemerConversion) {
      return {
        ...mat,
        buyPrice: computeDwemerScrapBuyPrice(dwarvenIngotPrice, dwemerConversion),
        isAutoSmeltedCost: false,
        isDwarvenIngot: false,
        isDwemerScrap: true,
        isAutoDwemerPrice: true,
        dwemerConversion,
        _origIdx: index
      };
    }

    const smeltRecipe = findSmeltRecipeForMaterial(mat, catalogItems, materials);
    if (!smeltRecipe) {
      return {
        ...mat,
        isAutoSmeltedCost: false,
        isDwarvenIngot: false,
        isDwemerScrap: false,
        isAutoDwemerPrice: false,
        _origIdx: index
      };
    }
    const smeltedUnitCost = smeltRecipe.reduce((sum, req) => {
      const ing = baseMaterialMap[req.materialId];
      return sum + (ing ? (Number(ing.buyPrice) || 0) * req.qty : 0);
    }, 0);
    return {
      ...mat,
      buyPrice: smeltedUnitCost,
      isAutoSmeltedCost: true,
      isDwarvenIngot: false,
      isDwemerScrap: false,
      isAutoDwemerPrice: false,
      _origIdx: index
    };
  });

  // Group by category (preserving first-seen category order) and respect custom sortOrder (or default metal tier)
  const catOrder = new Map();
  resolved.forEach((m) => {
    const key = m.category || '';
    if (!catOrder.has(key)) catOrder.set(key, catOrder.size);
  });

  resolved.sort((a, b) => {
    const ca = catOrder.get(a.category || '') ?? 999;
    const cb = catOrder.get(b.category || '') ?? 999;
    if (ca !== cb) return ca - cb;
    return compareMaterialsInCategory(a, b, a._origIdx, b._origIdx);
  });

  return resolved.map(({ _origIdx, ...clean }) => clean);
}

export function isIngotOrMaterialCatalogItem(item) {
  if (!item) return false;
  if (item.category === 'Ingots & Materials') return true;
  if (item.subCategory === 'Smelted Ingots') return true;
  if (String(item.id || '').endsWith('_ingot')) return true;
  return false;
}

export function calculateAutoSellPrice(
  materialCost,
  profitMarginPct = 0,
  lowCostThreshold = 50,
  lowCostFlatProfit = 0,
  itemMeta = null
) {
  const cost = Math.max(0, Number(materialCost) || 0);
  if (cost <= 0) return 0;

  const threshold = Math.max(0, Number(lowCostThreshold) || 0);
  const flatProfit = Math.max(0, Number(lowCostFlatProfit) || 0);
  const isExempt = isIngotOrMaterialCatalogItem(itemMeta);

  if (!isExempt && threshold > 0 && flatProfit > 0 && cost < threshold) {
    return roundToNearestFive(cost + flatProfit);
  }

  return roundToNearestFive(cost * (1 + (Number(profitMarginPct) || 0) / 100));
}

export function resolveWeaponUpgradeTiers({
  tiers = [],
  activeMaterialId = '',
  materialMap = {},
  profitMarginPct = 0,
  lowCostThreshold = 50,
  lowCostFlatProfit = 0
}) {
  let runningCost = 0;
  let runningSell = 0;
  const runningMaterialsMap = {};

  return (Array.isArray(tiers) ? tiers : []).map((tier, index) => {
    const qty = Math.max(1, Math.floor(Number(tier.qty) || 1));
    const hasOwnMaterial = Boolean(tier.materialId && materialMap[tier.materialId]);
    const effectiveMaterialId = hasOwnMaterial ? tier.materialId : activeMaterialId;
    const material = effectiveMaterialId ? materialMap[effectiveMaterialId] || null : null;
    const unitPrice = Number(material?.buyPrice) || 0;
    const materialCost = Math.round(unitPrice * qty);
    const autoSellPrice = calculateAutoSellPrice(
      materialCost,
      profitMarginPct,
      lowCostThreshold,
      lowCostFlatProfit,
      { category: 'Weapons' }
    );
    const sellPrice = tier.useCustomPrice
      ? Math.max(0, Math.round(Number(tier.customPrice) || 0))
      : autoSellPrice;
    const profit = sellPrice - materialCost;

    runningCost += materialCost;
    runningSell += sellPrice;
    if (effectiveMaterialId) {
      runningMaterialsMap[effectiveMaterialId] =
        (runningMaterialsMap[effectiveMaterialId] || 0) + qty;
    }

    return {
      ...tier,
      index,
      qty,
      hasOwnMaterial,
      effectiveMaterialId,
      material,
      materialName: material?.name || 'Select Material',
      unitPrice,
      vaultStock: Number(material?.stock) || 0,
      materialCost,
      autoSellPrice,
      sellPrice,
      profit,
      totalMaterialsMap: effectiveMaterialId ? { [effectiveMaterialId]: qty } : {},
      cumulativeCost: runningCost,
      cumulativeSellPrice: runningSell,
      cumulativeProfit: runningSell - runningCost,
      cumulativeMaterialsMap: { ...runningMaterialsMap }
    };
  });
}

export function summarizeUpgradeSlice(enrichedTiers = [], fromLevel = 0, toLevel = 0) {
  const safeFrom = Math.max(0, Math.min(enrichedTiers.length, Math.floor(Number(fromLevel) || 0)));
  const safeTo = Math.max(safeFrom, Math.min(enrichedTiers.length, Math.floor(Number(toLevel) || 0)));
  const includedTiers = enrichedTiers.slice(safeFrom, safeTo);

  const materialsMap = {};
  const materialLinesMap = new Map();
  let materialCost = 0;
  let sellPrice = 0;

  includedTiers.forEach((tier) => {
    materialCost += tier.materialCost;
    sellPrice += tier.sellPrice;
    if (tier.effectiveMaterialId) {
      materialsMap[tier.effectiveMaterialId] =
        (materialsMap[tier.effectiveMaterialId] || 0) + tier.qty;
      const existing = materialLinesMap.get(tier.effectiveMaterialId);
      if (existing) {
        existing.qty += tier.qty;
      } else {
        materialLinesMap.set(tier.effectiveMaterialId, {
          materialId: tier.effectiveMaterialId,
          name: tier.materialName,
          qty: tier.qty,
          unitPrice: tier.unitPrice,
          vaultStock: tier.vaultStock
        });
      }
    }
  });

  return {
    fromLevel: safeFrom,
    toLevel: safeTo,
    includedTiers,
    materialCost,
    sellPrice,
    profit: sellPrice - materialCost,
    totalMaterialsMap: materialsMap,
    materialLines: Array.from(materialLinesMap.values())
  };
}

export function guessUpgradeMaterialForWeapon(weapon, resolvedMaterials = []) {
  if (!weapon || !Array.isArray(resolvedMaterials) || resolvedMaterials.length === 0) return '';

  const byId = new Map(resolvedMaterials.map((m) => [m.id, m]));
  // 1. Prefer primary ingot or non-strap material from the weapon's own forging recipe
  const recipeMats = (weapon.recipe || [])
    .map((r) => ({ ...r, mat: byId.get(r.materialId) }))
    .filter((r) => r.mat);

  const primaryIngot = recipeMats.find(
    (r) => r.mat.category === 'Smelted Ingots' || String(r.mat.id).endsWith('_ingot')
  );
  if (primaryIngot) return primaryIngot.materialId;

  const nonStrapMat = recipeMats.find(
    (r) => !/leather\s*strips|firewood/i.test(r.mat.name || '')
  );
  if (nonStrapMat) return nonStrapMat.materialId;

  // 2. Fallback: match by weapon subCategory / name keywords
  const hint = `${weapon.subCategory || ''} ${weapon.name || ''}`.toLowerCase();
  const keywordMap = [
    ['ebony', 'mat_ebony_ingot'],
    ['daedric', 'mat_ebony_ingot'],
    ['glass', 'mat_malachite_ingot'],
    ['malachite', 'mat_malachite_ingot'],
    ['elven', 'mat_moonstone_ingot'],
    ['moonstone', 'mat_moonstone_ingot'],
    ['orichalcum', 'mat_orichalcum_ingot'],
    ['orcish', 'mat_orichalcum_ingot'],
    ['dwarven', 'mat_dwarven_ingot'],
    ['dwemer', 'mat_dwarven_ingot'],
    ['quicksilver', 'mat_quicksilver_ingot'],
    ['nordic', 'mat_quicksilver_ingot'],
    ['stalhrim', 'mat_stalhrim_ingot'],
    ['silver', 'mat_silver_ingot'],
    ['corundum', 'mat_corundum_ingot'],
    ['steel', 'mat_steel_ingot'],
    ['iron', 'mat_iron_ingot'],
    ['dragon', 'mat_dragon_scales'],
    ['leather', 'mat_leather'],
    ['hide', 'mat_leather']
  ];
  for (const [token, matId] of keywordMap) {
    if (hint.includes(token) && byId.has(matId)) {
      return matId;
    }
  }
  return '';
}

export function distributeTotalAcrossLines(lines = [], rawTargetTotal = 0) {
  const target = Math.max(0, Math.round(Number(rawTargetTotal) || 0));
  if (!Array.isArray(lines) || lines.length === 0) return [];
  if (lines.length === 1) return [target];

  const baseWeights = lines.map((l) => Math.max(0, Number(l.weight) || 0));
  const baseSum = baseWeights.reduce((s, w) => s + w, 0);
  const weights =
    baseSum > 0 ? baseWeights : lines.map((l) => Math.max(1, Number(l.qty) || 1));
  const totalWeight = weights.reduce((s, w) => s + w, 0);

  const exactShares = weights.map((w) => (target * w) / totalWeight);
  const allocated = exactShares.map((s) => Math.floor(s));
  const remainder = target - allocated.reduce((s, v) => s + v, 0);

  const order = exactShares
    .map((s, idx) => ({ idx, frac: s - allocated[idx], weight: weights[idx] }))
    .sort((a, b) => b.frac - a.frac || b.weight - a.weight);

  for (let i = 0; i < remainder; i += 1) {
    allocated[order[i % order.length].idx] += 1;
  }
  return allocated;
}

export function enrichCatalogItems(
  catalogItems,
  materialMap,
  profitMarginPct,
  buyBackRatePct,
  lowCostThreshold = 50,
  lowCostFlatProfit = 0
) {
  const rawItemMap = {};
  catalogItems.forEach((c) => {
    rawItemMap[c.id] = c;
  });

  const computeDirectCost = (item, visited = new Set()) => {
    if (!item || visited.has(item.id)) return 0;
    visited.add(item.id);

    const directMatCost = (item.recipe || []).reduce((sum, req) => {
      const mat = materialMap[req.materialId];
      return sum + (mat ? (Number(mat.buyPrice) || 0) * req.qty : 0);
    }, 0);

    const bundleItemsCost = (item.bundleItems || []).reduce((sum, piece) => {
      const child = rawItemMap[piece.itemId];
      if (!child) return sum;
      return sum + computeDirectCost(child, new Set(visited)) * (Number(piece.qty) || 1);
    }, 0);

    return directMatCost + bundleItemsCost;
  };

  const collectTotalMaterials = (item, multiplier = 1, visited = new Set(), acc = {}) => {
    if (!item || visited.has(item.id)) return acc;
    visited.add(item.id);

    (item.recipe || []).forEach((req) => {
      if (!req.materialId) return;
      acc[req.materialId] = (acc[req.materialId] || 0) + (Number(req.qty) || 0) * multiplier;
    });

    (item.bundleItems || []).forEach((piece) => {
      const child = rawItemMap[piece.itemId];
      if (child) {
        collectTotalMaterials(
          child,
          multiplier * (Number(piece.qty) || 1),
          new Set(visited),
          acc
        );
      }
    });

    return acc;
  };

  const enriched = catalogItems.map((item) => {
    const materialCost = computeDirectCost(item);
    const totalMaterialsMap = collectTotalMaterials(item, 1);

    const calculatedPrice = calculateAutoSellPrice(
      materialCost,
      profitMarginPct,
      lowCostThreshold,
      lowCostFlatProfit,
      item
    );
    const usesFlatLowCostProfit =
      !isIngotOrMaterialCatalogItem(item) &&
      materialCost > 0 &&
      (Number(lowCostThreshold) || 0) > 0 &&
      (Number(lowCostFlatProfit) || 0) > 0 &&
      materialCost < Number(lowCostThreshold);
    const sellPrice = item.useCustomPrice ? Number(item.customPrice) || 0 : calculatedPrice;
    const rawBuyBack = roundToNearestFive(
      materialCost * ((Number(buyBackRatePct) || 0) / 100)
    );
    const buyBackStep = sellPrice >= ROUND_TO_FIVE_THRESHOLD ? 5 : 1;
    const buyFromCustomerPrice =
      sellPrice > 0 ? Math.min(rawBuyBack, Math.max(0, sellPrice - buyBackStep)) : rawBuyBack;
    const profitPerUnit = sellPrice - materialCost;

    return {
      ...item,
      materialCost,
      totalMaterialsMap,
      calculatedPrice,
      usesFlatLowCostProfit,
      sellPrice,
      buyFromCustomerPrice,
      profitPerUnit
    };
  });

  // Sort Smelted Ingot catalog items into canonical metal tier progression in-place
  const isSmeltedIngotCatalog = (c) =>
    c.subCategory === 'Smelted Ingots' ||
    (c.category === 'Ingots & Materials' && String(c.id || '').endsWith('_ingot'));

  const ingotIndices = [];
  const ingotEntries = [];
  enriched.forEach((item, idx) => {
    if (isSmeltedIngotCatalog(item)) {
      ingotIndices.push(idx);
      ingotEntries.push(item);
    }
  });
  ingotEntries.sort((a, b) => getMetalTierRank(a) - getMetalTierRank(b));
  ingotIndices.forEach((slotIdx, i) => {
    enriched[slotIdx] = ingotEntries[i];
  });

  return enriched;
}

export function computeDashboardStats(sales, purchases) {
  const totalRevenue = sales.reduce((s, r) => s + (Number(r.totalRevenue) || 0), 0);
  const totalNetProfit = sales.reduce((s, r) => s + (Number(r.netProfit) || 0), 0);
  const totalUnitsSold = sales.reduce((s, r) => s + (Number(r.qty) || 0), 0);
  const totalSpent = purchases.reduce((s, p) => s + (Number(p.totalCost) || 0), 0);
  return { totalRevenue, totalNetProfit, totalUnitsSold, totalSpent };
}

export function buildDailyPerformanceData(sales, purchases = [], daysCount = 7) {
  const days = [];
  for (let i = daysCount - 1; i >= 0; i--) {
    const dateStr = getLocalDateString(-i);
    const dateObj = new Date(`${dateStr}T12:00:00`);
    const label =
      daysCount <= 7
        ? dateObj.toLocaleDateString(undefined, { weekday: 'short' })
        : dateObj.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
    const fullLabel = dateObj.toLocaleDateString(undefined, {
      weekday: 'short',
      month: 'short',
      day: 'numeric'
    });

    const daySales = sales.filter((s) => s.date === dateStr);
    const dayPurchases = purchases.filter((p) => p.date === dateStr);

    const revenue = daySales.reduce((sum, s) => sum + (Number(s.totalRevenue) || 0), 0);
    const profit = daySales.reduce((sum, s) => sum + (Number(s.netProfit) || 0), 0);
    const units = daySales.reduce((sum, s) => sum + (Number(s.qty) || 0), 0);
    const spent = dayPurchases.reduce((sum, p) => sum + (Number(p.totalCost) || 0), 0);
    const marginPct = revenue > 0 ? Math.round((profit / revenue) * 100) : 0;

    days.push({
      date: dateStr,
      label,
      fullLabel,
      revenue,
      profit,
      spent,
      units,
      marginPct,
      salesCount: daySales.length
    });
  }
  return days;
}

export function buildSevenDayChartData(sales) {
  return buildDailyPerformanceData(sales, [], 7);
}

export function buildBreakdownChartsData(sales, catalogItems, pieMetricMode) {
  const itemLookup = {};
  catalogItems.forEach((c) => {
    itemLookup[c.id] = c;
  });

  const catTotals = {};
  const subTotals = {};
  const itemAgg = {};
  const buyerAgg = {};

  sales.forEach((s) => {
    const catItem = itemLookup[s.itemId];
    const category = s.category || catItem?.category || 'Uncategorized';
    const subType =
      s.subCategory || (catItem?.subCategory ? catItem.subCategory : `${category} (General)`);

    const rev = Math.max(0, Number(s.totalRevenue) || 0);
    const prof = Math.max(0, Number(s.netProfit) || 0);
    const units = Math.max(0, Number(s.qty) || 0);

    const amount =
      pieMetricMode === 'profit' ? prof : pieMetricMode === 'units' ? units : rev;

    catTotals[category] = (catTotals[category] || 0) + amount;
    subTotals[subType] = (subTotals[subType] || 0) + amount;

    const itemKey = s.itemName || catItem?.name || 'Unnamed Ware';
    if (!itemAgg[itemKey]) {
      itemAgg[itemKey] = { name: itemKey, category, revenue: 0, profit: 0, units: 0 };
    }
    itemAgg[itemKey].revenue += rev;
    itemAgg[itemKey].profit += prof;
    itemAgg[itemKey].units += units;

    const buyerKey = (s.customer || '').trim() || 'Walk-in Traveler';
    if (!buyerAgg[buyerKey]) {
      buyerAgg[buyerKey] = { name: buyerKey, revenue: 0, profit: 0, units: 0, orders: 0 };
    }
    buyerAgg[buyerKey].revenue += rev;
    buyerAgg[buyerKey].profit += prof;
    buyerAgg[buyerKey].units += units;
    buyerAgg[buyerKey].orders += 1;
  });

  const buildSlices = (totalsMap, palette = CHART_PALETTE) => {
    const entries = Object.entries(totalsMap)
      .filter(([, val]) => val > 0)
      .sort((a, b) => b[1] - a[1]);
    const grandTotal = entries.reduce((sum, [, val]) => sum + val, 0);
    let cumulativePct = 0;

    return {
      grandTotal,
      slices: entries.map(([label, value], idx) => {
        const pct = grandTotal > 0 ? (value / grandTotal) * 100 : 0;
        const startPct = cumulativePct;
        cumulativePct += pct;
        return {
          label,
          value,
          pct,
          startPct,
          color: palette[idx % palette.length]
        };
      })
    };
  };

  const sortMetric = (a, b) => {
    if (pieMetricMode === 'profit') return b.profit - a.profit;
    if (pieMetricMode === 'units') return b.units - a.units;
    return b.revenue - a.revenue;
  };

  const topItems = Object.values(itemAgg).sort(sortMetric).slice(0, 5);
  const topBuyers = Object.values(buyerAgg).sort(sortMetric).slice(0, 5);

  return {
    byCategory: buildSlices(catTotals),
    bySubType: buildSlices(subTotals),
    topItems,
    topBuyers
  };
}

const SPEND_CHART_PALETTE = [
  '#f43f5e',
  '#f97316',
  '#f59e0b',
  '#ec4899',
  '#a855f7',
  '#38bdf8',
  '#14b8a6',
  '#84cc16'
];

export function buildSpendingBreakdownData(purchases = [], resolvedMaterials = []) {
  const matCategoryByName = {};
  resolvedMaterials.forEach((m) => {
    const key = (m.name || '').trim().toLowerCase();
    if (key && m.category) matCategoryByName[key] = m.category;
  });

  const catTotals = {};
  const itemTotals = {};
  const supplierAgg = {};
  let totalSpent = 0;

  purchases.forEach((p) => {
    const cost = Math.max(0, Number(p.totalCost) || 0);
    if (cost <= 0) return;
    const units = Math.max(0, Number(p.qty) || 0);
    const itemName = (p.itemName || 'Unnamed Supply').trim();
    const cat = matCategoryByName[itemName.toLowerCase()] || p.kind || 'Other Supplies';
    const supplier = (p.supplier || '').trim() || 'Traveling Merchant';

    totalSpent += cost;
    catTotals[cat] = (catTotals[cat] || 0) + cost;
    itemTotals[itemName] = (itemTotals[itemName] || 0) + cost;

    if (!supplierAgg[supplier]) {
      supplierAgg[supplier] = { name: supplier, spent: 0, units: 0, orders: 0 };
    }
    supplierAgg[supplier].spent += cost;
    supplierAgg[supplier].units += units;
    supplierAgg[supplier].orders += 1;
  });

  const buildSlices = (totalsMap, maxSlices = 8) => {
    const sorted = Object.entries(totalsMap)
      .filter(([, val]) => val > 0)
      .sort((a, b) => b[1] - a[1]);

    let entries = sorted;
    if (sorted.length > maxSlices) {
      const top = sorted.slice(0, maxSlices - 1);
      const otherVal = sorted.slice(maxSlices - 1).reduce((s, [, v]) => s + v, 0);
      entries = [...top, ['Other', otherVal]];
    }

    const grandTotal = entries.reduce((sum, [, val]) => sum + val, 0);
    let cumulativePct = 0;

    return {
      grandTotal,
      slices: entries.map(([label, value], idx) => {
        const pct = grandTotal > 0 ? (value / grandTotal) * 100 : 0;
        const startPct = cumulativePct;
        cumulativePct += pct;
        return {
          label,
          value,
          pct,
          startPct,
          color: SPEND_CHART_PALETTE[idx % SPEND_CHART_PALETTE.length]
        };
      })
    };
  };

  const topSuppliers = Object.values(supplierAgg)
    .sort((a, b) => b.spent - a.spent)
    .slice(0, 6);

  return {
    totalSpent,
    purchaseCount: purchases.length,
    byCategory: buildSlices(catTotals, 7),
    byItem: buildSlices(itemTotals, 7),
    topSuppliers
  };
}
