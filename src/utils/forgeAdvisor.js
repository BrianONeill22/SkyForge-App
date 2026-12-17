import { getLocalDateString } from './formatters.js';
import { isIngotOrMaterialCatalogItem } from './pricing.js';

function getOrderLinesSafe(ord) {
  if (!ord) return [];
  if (Array.isArray(ord.items) && ord.items.length > 0) {
    return ord.items.map((line) => ({
      itemId: line.itemId,
      itemName: line.itemName || 'Unnamed Item',
      qty: Math.max(1, Number(line.qty) || 1),
      totalMaterialsMap:
        line.totalMaterialsMap && typeof line.totalMaterialsMap === 'object'
          ? line.totalMaterialsMap
          : null
    }));
  }
  return [
    {
      itemId: ord.itemId,
      itemName: ord.itemName || 'Unnamed Item',
      qty: Math.max(1, Number(ord.qty) || 1),
      totalMaterialsMap:
        ord.totalMaterialsMap && typeof ord.totalMaterialsMap === 'object'
          ? ord.totalMaterialsMap
          : null
    }
  ];
}

function simulateCraftCapacityWithSmelt({
  requiredMap,
  materialMap,
  smeltRecipeByIngotId,
  maxUnitsCap = 50
}) {
  const reqEntries = Object.entries(requiredMap || {}).filter(([, q]) => (Number(q) || 0) > 0);
  if (reqEntries.length === 0) {
    return { craftableNow: 0, craftableWithSmelt: 0, smeltNeededForOne: [], missingAfterSmelt: [] };
  }

  // 1. Direct craftable count from current Vault stock (no smelting)
  let craftableNow = Infinity;
  reqEntries.forEach(([matId, perUnit]) => {
    const stock = Math.max(0, Number(materialMap[matId]?.stock) || 0);
    craftableNow = Math.min(craftableNow, Math.floor(stock / perUnit));
  });
  if (!Number.isFinite(craftableNow)) craftableNow = 0;

  // 2. Simulate crafting unit-by-unit while smelting ingot deficits from remaining raw ore + fuel
  const simStock = {};
  Object.entries(materialMap || {}).forEach(([id, mat]) => {
    simStock[id] = Math.max(0, Number(mat?.stock) || 0);
  });

  let craftableWithSmelt = 0;
  let smeltNeededForOne = [];
  let missingAfterSmelt = [];

  for (let unitIdx = 0; unitIdx < maxUnitsCap; unitIdx += 1) {
    const unitSmeltUsed = {};
    const tempStock = { ...simStock };
    const unitShortages = [];
    let ok = true;

    for (const [matId, neededQty] of reqEntries) {
      const avail = tempStock[matId] || 0;
      if (avail >= neededQty) {
        tempStock[matId] = avail - neededQty;
        continue;
      }

      const deficit = neededQty - avail;
      tempStock[matId] = 0;
      const smeltRecipe = smeltRecipeByIngotId[matId];

      if (!Array.isArray(smeltRecipe) || smeltRecipe.length === 0) {
        ok = false;
        unitShortages.push({
          materialId: matId,
          name: materialMap[matId]?.name || matId,
          deficit,
          have: avail,
          need: neededQty
        });
        continue;
      }

      let canSmeltDeficit = true;
      for (const sReq of smeltRecipe) {
        const oreNeed = (Number(sReq.qty) || 0) * deficit;
        const oreHave = tempStock[sReq.materialId] || 0;
        if (oreHave < oreNeed) {
          canSmeltDeficit = false;
          unitShortages.push({
            materialId: sReq.materialId,
            name: materialMap[sReq.materialId]?.name || sReq.materialId,
            deficit: oreNeed - oreHave,
            have: oreHave,
            need: oreNeed,
            forIngotName: materialMap[matId]?.name || matId
          });
        }
      }

      if (canSmeltDeficit) {
        for (const sReq of smeltRecipe) {
          const oreNeed = (Number(sReq.qty) || 0) * deficit;
          tempStock[sReq.materialId] = Math.max(0, (tempStock[sReq.materialId] || 0) - oreNeed);
        }
        unitSmeltUsed[matId] = (unitSmeltUsed[matId] || 0) + deficit;
      } else {
        ok = false;
      }
    }

    if (!ok) {
      if (unitIdx === 0) {
        missingAfterSmelt = unitShortages;
      }
      break;
    }

    // Commit simulated consumption for this unit
    Object.keys(tempStock).forEach((k) => {
      simStock[k] = tempStock[k];
    });
    craftableWithSmelt += 1;

    if (unitIdx === 0) {
      smeltNeededForOne = Object.entries(unitSmeltUsed).map(([ingotId, bars]) => ({
        ingotId,
        ingotName: materialMap[ingotId]?.name || ingotId,
        bars
      }));
    }
  }

  return {
    craftableNow,
    craftableWithSmelt,
    smeltNeededForOne,
    missingAfterSmelt
  };
}

/**
 * Computes Forge Advisor recommendations from Vault materials, smeltable ingots,
 * sales history, pending customer orders, and catalog recipes.
 */
export function buildForgeAdvisorReport({
  sales = [],
  orders = [],
  enrichedCatalog = [],
  resolvedMaterials = [],
  materialMap = {},
  smeltableVaultIngots = [],
  timeframeDays = 30
}) {
  const cutoffDateStr = timeframeDays > 0 ? getLocalDateString(-(timeframeDays - 1)) : '';
  const windowSales =
    timeframeDays > 0
      ? sales.filter((s) => (s.date || '') >= cutoffDateStr)
      : sales;

  const catalogById = {};
  const catalogByName = {};
  enrichedCatalog.forEach((item) => {
    catalogById[item.id] = item;
    const key = (item.name || '').trim().toLowerCase();
    if (key && !catalogByName[key]) catalogByName[key] = item;
  });

  const materialByName = {};
  resolvedMaterials.forEach((m) => {
    const key = (m.name || '').trim().toLowerCase();
    if (key && !materialByName[key]) materialByName[key] = m;
  });

  const smeltRecipeByIngotId = {};
  smeltableVaultIngots.forEach((ing) => {
    if (Array.isArray(ing.smeltRecipe) && ing.smeltRecipe.length > 0) {
      smeltRecipeByIngotId[ing.id] = ing.smeltRecipe;
    }
  });

  // 1. Aggregate sales history per catalog item & per Vault material consumed
  const itemSalesStats = {};
  const materialSalesUsage = {}; // { [matId]: { qty, revenue, profit, salesCount, byItem: { [name]: { name, unitsSold, matQty } } } }

  const addMaterialUsage = (matId, matQty, revenueShare, profitShare, itemName, unitsSold) => {
    if (!matId || matQty <= 0) return;
    if (!materialSalesUsage[matId]) {
      materialSalesUsage[matId] = {
        qty: 0,
        revenue: 0,
        profit: 0,
        salesCount: 0,
        byItem: {}
      };
    }
    const bucket = materialSalesUsage[matId];
    bucket.qty += matQty;
    bucket.revenue += revenueShare;
    bucket.profit += profitShare;
    bucket.salesCount += 1;

    const itemKey = itemName || 'Other Ware';
    if (!bucket.byItem[itemKey]) {
      bucket.byItem[itemKey] = { name: itemKey, unitsSold: 0, matQty: 0 };
    }
    bucket.byItem[itemKey].unitsSold += unitsSold;
    bucket.byItem[itemKey].matQty += matQty;
  };

  let totalWindowRevenue = 0;
  let totalWindowProfit = 0;
  let totalWindowUnits = 0;

  windowSales.forEach((sale) => {
    const qty = Math.max(1, Number(sale.qty) || 1);
    const rev = Math.max(0, Number(sale.totalRevenue) || 0);
    const prof = Number(sale.netProfit) || 0;
    const saleName = (sale.itemName || '').trim();
    const saleNameLower = saleName.toLowerCase();

    totalWindowRevenue += rev;
    totalWindowProfit += prof;
    totalWindowUnits += qty;

    const matchedItem =
      (sale.itemId && catalogById[sale.itemId]) ||
      (saleNameLower ? catalogByName[saleNameLower] : null);

    if (matchedItem) {
      if (!itemSalesStats[matchedItem.id]) {
        itemSalesStats[matchedItem.id] = {
          unitsSold: 0,
          salesCount: 0,
          revenue: 0,
          profit: 0,
          lastSoldDate: ''
        };
      }
      const stat = itemSalesStats[matchedItem.id];
      stat.unitsSold += qty;
      stat.salesCount += 1;
      stat.revenue += rev;
      stat.profit += prof;
      if ((sale.date || '') > stat.lastSoldDate) stat.lastSoldDate = sale.date || '';

      // If this sold item IS a smelted ingot directly (e.g. Steel Ingot sold over the counter)
      const directMat = materialByName[(matchedItem.name || '').trim().toLowerCase()];
      if (isIngotOrMaterialCatalogItem(matchedItem) && directMat) {
        addMaterialUsage(directMat.id, qty, rev, prof, `${matchedItem.name} (Direct)`, qty);
        return;
      }

      const matEntries = Object.entries(matchedItem.totalMaterialsMap || {}).filter(
        ([, perUnit]) => (Number(perUnit) || 0) > 0
      );
      if (matEntries.length > 0) {
        const weightedCosts = matEntries.map(([matId, perUnit]) => {
          const unitCost = Number(materialMap[matId]?.buyPrice) || 0;
          return { matId, perUnit: Number(perUnit) || 0, weight: unitCost * (Number(perUnit) || 0) };
        });
        const totalWeight = weightedCosts.reduce((s, w) => s + w.weight, 0);
        const totalQtyWeight = weightedCosts.reduce((s, w) => s + w.perUnit, 0);

        weightedCosts.forEach(({ matId, perUnit, weight }) => {
          const share =
            totalWeight > 0
              ? weight / totalWeight
              : totalQtyWeight > 0
              ? perUnit / totalQtyWeight
              : 1 / weightedCosts.length;
          addMaterialUsage(matId, perUnit * qty, rev * share, prof * share, matchedItem.name, qty);
        });
      }
    } else if (saleNameLower && materialByName[saleNameLower]) {
      const directMat = materialByName[saleNameLower];
      addMaterialUsage(directMat.id, qty, rev, prof, `${directMat.name} (Direct)`, qty);
    }
  });

  // 2. Aggregate pending customer orders (immediate commitments)
  const pendingOrders = orders.filter((o) => o.status === 'pending');
  const pendingByItemId = {};
  const pendingMaterialNeed = {};
  const remainingArmoryStock = {};
  enrichedCatalog.forEach((c) => {
    remainingArmoryStock[c.id] = Math.max(0, Number(c.stock) || 0);
  });

  pendingOrders.forEach((ord) => {
    getOrderLinesSafe(ord).forEach((line) => {
      const catItem =
        (line.itemId && catalogById[line.itemId]) ||
        catalogByName[(line.itemName || '').trim().toLowerCase()];
      const qty = Math.max(1, Number(line.qty) || 1);

      if (catItem) {
        pendingByItemId[catItem.id] = (pendingByItemId[catItem.id] || 0) + qty;
        const avail = remainingArmoryStock[catItem.id] || 0;
        const usedFromStock = Math.min(avail, qty);
        remainingArmoryStock[catItem.id] = avail - usedFromStock;
        const toForge = qty - usedFromStock;

        if (toForge > 0) {
          const directMat = isIngotOrMaterialCatalogItem(catItem)
            ? materialByName[(catItem.name || '').trim().toLowerCase()]
            : null;
          if (directMat) {
            pendingMaterialNeed[directMat.id] =
              (pendingMaterialNeed[directMat.id] || 0) + toForge;
          } else {
            Object.entries(catItem.totalMaterialsMap || {}).forEach(([matId, perUnit]) => {
              pendingMaterialNeed[matId] =
                (pendingMaterialNeed[matId] || 0) + (Number(perUnit) || 0) * toForge;
            });
          }
        }
      } else if (line.totalMaterialsMap) {
        Object.entries(line.totalMaterialsMap).forEach(([matId, perUnit]) => {
          pendingMaterialNeed[matId] =
            (pendingMaterialNeed[matId] || 0) + (Number(perUnit) || 0) * qty;
        });
      }
    });
  });

  // 3. Detect shared ores & fuel across smeltable ingots (contention map)
  const oreUsersMap = {}; // { [oreOrFuelId]: [{ ingotId, ingotName }] }
  smeltableVaultIngots.forEach((ing) => {
    (ing.smeltRecipe || []).forEach((req) => {
      if (!req.materialId) return;
      if (!oreUsersMap[req.materialId]) oreUsersMap[req.materialId] = [];
      oreUsersMap[req.materialId].push({ ingotId: ing.id, ingotName: ing.name });
    });
  });

  // 4. Score & rank every smeltable ingot (What ingot do I need most / What ore to smelt first)
  const ingotRankings = smeltableVaultIngots.map((ing) => {
    const currentStock = Math.max(0, Number(ing.stock) || 0);
    const targetStock = Math.max(0, Number(ing.lowThreshold) || 0);
    const recipe = Array.isArray(ing.smeltRecipe) ? ing.smeltRecipe : [];

    // Compute maxSmeltable and exact bottleneck ingredient
    let maxSmeltable = recipe.length > 0 ? Infinity : 0;
    let bottleneck = null;
    const recipeBreakdown = recipe.map((req) => {
      const mat = materialMap[req.materialId];
      const have = Math.max(0, Number(mat?.stock) || 0);
      const perBar = Math.max(1, Number(req.qty) || 1);
      const possibleBars = Math.floor(have / perBar);
      if (possibleBars < maxSmeltable) {
        maxSmeltable = possibleBars;
        bottleneck = {
          materialId: req.materialId,
          name: mat?.name || req.materialId,
          have,
          perBar,
          possibleBars
        };
      }
      return {
        materialId: req.materialId,
        name: mat?.name || req.materialId,
        have,
        perBar,
        possibleBars,
        category: mat?.category || ''
      };
    });
    if (!Number.isFinite(maxSmeltable)) maxSmeltable = 0;

    const usage = materialSalesUsage[ing.id] || {
      qty: 0,
      revenue: 0,
      profit: 0,
      salesCount: 0,
      byItem: {}
    };
    const pendingNeed = Math.round(pendingMaterialNeed[ing.id] || 0);
    const pendingDeficit = Math.max(0, pendingNeed - currentStock);
    const salesUsed = Math.round(usage.qty);
    const salesProfitDriven = Math.round(usage.profit);
    const salesRevenueDriven = Math.round(usage.revenue);

    // Desired bars on hand: cover pending orders, target threshold, or 1.25x window sales burn
    const desiredStock = Math.max(
      pendingNeed,
      targetStock,
      salesUsed > 0 ? Math.ceil(salesUsed * 1.25) : 0
    );
    const shortage = Math.max(0, desiredStock - currentStock);

    // How many bars we recommend smelting right now from available ore/fuel
    let recommendedSmeltQty = 0;
    if (maxSmeltable > 0) {
      if (shortage > 0) {
        recommendedSmeltQty = Math.min(maxSmeltable, shortage);
      } else if (salesUsed > 0) {
        recommendedSmeltQty = Math.min(maxSmeltable, Math.max(1, Math.ceil(salesUsed * 0.5)));
      }
    }

    // Coverage ratio (how well stocked relative to demand)
    const demandBaseline = Math.max(pendingNeed, salesUsed, targetStock);
    const coveragePct =
      demandBaseline > 0 ? Math.min(200, Math.round((currentStock / demandBaseline) * 100)) : 100;

    // Shared ore/fuel contention notes
    const competingSet = new Set();
    const sharedResources = [];
    recipeBreakdown.forEach((rb) => {
      const others = (oreUsersMap[rb.materialId] || []).filter((u) => u.ingotId !== ing.id);
      if (others.length > 0) {
        sharedResources.push({
          materialId: rb.materialId,
          materialName: rb.name,
          sharedWith: others.map((o) => o.ingotName)
        });
        others.forEach((o) => competingSet.add(o.ingotName));
      }
    });

    // Urgency score: Pending deficits > Sales burn with low stock > Target stock deficits > Idle ore
    let urgencyScore = 0;
    if (pendingDeficit > 0) {
      urgencyScore += 1000 + pendingDeficit * 35;
    }
    if (salesUsed > 0) {
      const scarcityMultiplier =
        currentStock === 0
          ? 2.2
          : currentStock < salesUsed * 0.5
          ? 1.7
          : currentStock < salesUsed
          ? 1.25
          : 0.65;
      urgencyScore += (salesUsed * 10 + Math.max(0, salesProfitDriven) / 20) * scarcityMultiplier;
    }
    if (shortage > 0 && targetStock > 0) {
      const missingRatio = shortage / Math.max(1, targetStock);
      urgencyScore += missingRatio * 45 + Math.min(60, shortage * 0.5);
    }
    if (maxSmeltable > 0 && urgencyScore === 0) {
      // Has idle raw ore that can be converted even without sales yet
      urgencyScore += Math.min(15, maxSmeltable * 0.25);
    }

    // Determine clear actionable status
    let status = 'stocked'; // 'urgent_smelt' | 'smelt_now' | 'need_materials' | 'idle_smelt' | 'stocked'
    if (pendingDeficit > 0) {
      status = maxSmeltable > 0 ? 'urgent_smelt' : 'need_materials';
    } else if ((salesUsed > 0 && currentStock < Math.ceil(salesUsed * 1.1)) || (shortage > 0 && targetStock > 0)) {
      status = maxSmeltable > 0 ? 'smelt_now' : 'need_materials';
    } else if (maxSmeltable > 0) {
      status = 'idle_smelt';
    }

    // Exact missing ingredients to smelt the remaining shortage (for 1-click Buy Missing)
    const barsStillMissing = Math.max(0, shortage - maxSmeltable);
    const missingInputsToCoverShortage =
      barsStillMissing > 0
        ? recipeBreakdown
            .map((rb) => {
              const totalNeed = rb.perBar * shortage;
              const buyQty = Math.max(0, totalNeed - rb.have);
              return buyQty > 0
                ? { materialId: rb.materialId, name: rb.name, qty: buyQty, have: rb.have }
                : null;
            })
            .filter(Boolean)
        : [];

    const topItemsDriven = Object.values(usage.byItem)
      .sort((a, b) => b.matQty - a.matQty || b.unitsSold - a.unitsSold)
      .slice(0, 3);

    return {
      id: ing.id,
      name: ing.name,
      unitCost: Number(ing.buyPrice) || 0,
      currentStock,
      targetStock,
      desiredStock,
      shortage,
      pendingNeed,
      pendingDeficit,
      salesUsed,
      salesCount: usage.salesCount,
      salesRevenueDriven,
      salesProfitDriven,
      coveragePct,
      maxSmeltable,
      recommendedSmeltQty,
      recipeBreakdown,
      bottleneck,
      sharedResources,
      competingIngots: Array.from(competingSet),
      missingInputsToCoverShortage,
      topItemsDriven,
      status,
      urgencyScore: Math.round(urgencyScore * 10) / 10
    };
  });

  // Ranked by overall need (answers: "What ingot do I need most?")
  const ingotsByNeed = [...ingotRankings].sort(
    (a, b) =>
      b.urgencyScore - a.urgencyScore ||
      b.salesUsed - a.salesUsed ||
      b.shortage - a.shortage ||
      a.name.localeCompare(b.name)
  );

  // Filtered to ingots you have ore & fuel to smelt right now (answers: "What ores should I smelt first?")
  const smeltQueue = ingotsByNeed.filter((ing) => ing.maxSmeltable > 0);

  // Ingots needed but currently blocked by missing ore or fuel
  const blockedIngots = ingotsByNeed.filter(
    (ing) => ing.status === 'need_materials' && ing.maxSmeltable === 0
  );

  // 5. Evaluate every forgeable ware (answers: "What is most beneficial for me to make?")
  const craftCandidates = enrichedCatalog
    .filter((item) => {
      if (isIngotOrMaterialCatalogItem(item)) return false;
      const mats = Object.entries(item.totalMaterialsMap || {}).filter(
        ([, q]) => (Number(q) || 0) > 0
      );
      return mats.length > 0;
    })
    .map((item) => {
      const sim = simulateCraftCapacityWithSmelt({
        requiredMap: item.totalMaterialsMap,
        materialMap,
        smeltRecipeByIngotId,
        maxUnitsCap: 50
      });

      const stats = itemSalesStats[item.id] || {
        unitsSold: 0,
        salesCount: 0,
        revenue: 0,
        profit: 0,
        lastSoldDate: ''
      };

      const armoryStock = Math.max(0, Number(item.stock) || 0);
      const pendingOrderQty = pendingByItemId[item.id] || 0;
      const unfulfilledOrders = Math.max(0, pendingOrderQty - armoryStock);
      const profitPerUnit = Number(item.profitPerUnit) || 0;
      const materialCost = Number(item.materialCost) || 0;
      const sellPrice = Number(item.sellPrice) || 0;
      const roiPct = materialCost > 0 ? Math.round((profitPerUnit / materialCost) * 100) : 0;

      // Suggested quantity to forge next
      let targetReady = unfulfilledOrders;
      if (stats.unitsSold > 0) {
        const salesTarget = Math.max(1, Math.ceil(stats.unitsSold * 0.5));
        targetReady = Math.max(targetReady, Math.max(0, salesTarget - armoryStock));
      }
      const suggestedMakeQty =
        sim.craftableWithSmelt > 0
          ? Math.max(1, Math.min(sim.craftableWithSmelt, targetReady || 1))
          : 0;

      // Composite benefit score
      let benefitScore = 0;
      if (unfulfilledOrders > 0) {
        benefitScore += 1200 + unfulfilledOrders * 80;
      }
      if (stats.unitsSold > 0) {
        const shelfFactor =
          armoryStock === 0
            ? 1.5
            : armoryStock < stats.unitsSold * 0.5
            ? 1.15
            : 0.6;
        benefitScore +=
          (stats.unitsSold * 30 +
            Math.max(0, stats.profit) * 0.15 +
            Math.max(0, profitPerUnit) * 0.35) *
          shelfFactor;
      } else {
        // Fallback when item has no sales in window: rank gently by unit profit & ROI
        benefitScore += Math.max(0, profitPerUnit) * 0.12 + Math.min(25, roiPct * 0.1);
      }

      // Strong preference for items you can actually craft right now or after smelting
      if (sim.craftableNow > 0) {
        benefitScore += 50;
      } else if (sim.craftableWithSmelt > 0) {
        benefitScore += 28;
      } else {
        benefitScore *= 0.45;
      }

      const recipeLines = Object.entries(item.totalMaterialsMap || {})
        .filter(([, q]) => (Number(q) || 0) > 0)
        .map(([matId, qty]) => {
          const mat = materialMap[matId];
          const have = Math.max(0, Number(mat?.stock) || 0);
          return {
            materialId: matId,
            name: mat?.name || matId,
            qty,
            have,
            enoughNow: have >= qty
          };
        });

      const isSet = (item.bundleItems || []).length > 0;

      return {
        id: item.id,
        item,
        name: item.name,
        category: item.category,
        subCategory: item.subCategory || '',
        isSet,
        armoryStock,
        sellPrice,
        materialCost,
        profitPerUnit,
        roiPct,
        unitsSold: stats.unitsSold,
        salesCount: stats.salesCount,
        salesRevenue: Math.round(stats.revenue),
        salesProfit: Math.round(stats.profit),
        lastSoldDate: stats.lastSoldDate,
        pendingOrderQty,
        unfulfilledOrders,
        craftableNow: sim.craftableNow,
        craftableWithSmelt: sim.craftableWithSmelt,
        needsSmeltFirst: sim.craftableNow === 0 && sim.craftableWithSmelt > 0,
        smeltNeededForOne: sim.smeltNeededForOne,
        missingAfterSmelt: sim.missingAfterSmelt,
        suggestedMakeQty,
        potentialProfitNow: Math.round(sim.craftableNow * Math.max(0, profitPerUnit)),
        potentialProfitWithSmelt: Math.round(sim.craftableWithSmelt * Math.max(0, profitPerUnit)),
        recipeLines,
        benefitScore: Math.round(benefitScore * 10) / 10
      };
    });

  const craftRecommendations = [...craftCandidates].sort(
    (a, b) =>
      b.benefitScore - a.benefitScore ||
      b.unitsSold - a.unitsSold ||
      b.profitPerUnit - a.profitPerUnit ||
      a.name.localeCompare(b.name)
  );

  // Best ware that can actually be made (now or after smelting)
  const topCraftableNowOrSmelt =
    craftRecommendations.find((c) => c.craftableNow > 0 || c.craftableWithSmelt > 0) || null;

  // Urgent smelt count for sidebar badge
  const urgentSmeltCount = smeltQueue.filter(
    (ing) => ing.status === 'urgent_smelt' || ing.status === 'smelt_now'
  ).length;

  return {
    timeframeDays,
    windowSalesCount: windowSales.length,
    totalWindowUnits,
    totalWindowRevenue: Math.round(totalWindowRevenue),
    totalWindowProfit: Math.round(totalWindowProfit),
    hasSalesData: windowSales.length > 0,
    pendingOrdersCount: pendingOrders.length,
    smeltQueue,
    ingotsByNeed,
    blockedIngots,
    craftRecommendations,
    topSmeltPick: smeltQueue[0] || null,
    topNeededIngot: ingotsByNeed[0] || null,
    topCraftPick: topCraftableNowOrSmelt,
    urgentSmeltCount
  };
}
