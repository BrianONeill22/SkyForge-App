import { getLocalDateString } from './formatters.js';
import { isIngotOrMaterialCatalogItem } from './pricing.js';
import { isRareMaterial, isOpenBountyMaterial } from './rareMaterials.js';

function roundPracticalTarget(rawVal) {
  const val = Math.max(0, Number(rawVal) || 0);
  if (val <= 0) return 0;
  if (val < 15) return Math.max(5, Math.ceil(val / 5) * 5);
  if (val < 100) return Math.ceil(val / 10) * 10;
  if (val < 300) return Math.ceil(val / 25) * 25;
  return Math.ceil(val / 50) * 50;
}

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

function computeActiveSpanDays(sales, timeframeDays) {
  if (timeframeDays > 0) return timeframeDays;
  const dates = sales
    .map((s) => s.date)
    .filter((d) => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d))
    .sort();
  if (dates.length === 0) return 1;
  const oldest = new Date(`${dates[0]}T12:00:00`);
  const newest = new Date(`${dates[dates.length - 1]}T12:00:00`);
  const diffDays = Math.round((newest - oldest) / (1000 * 60 * 60 * 24)) + 1;
  return Math.max(1, diffDays);
}

/**
 * Analyzes sales history, pending orders, and Vault ore/fuel/ingot stock
 * to advise which ores to smelt first and which ingots to prioritize.
 */
export function buildForgeAdvisorReport({
  sales = [],
  orders = [],
  enrichedCatalog = [],
  resolvedMaterials = [],
  materialMap = {},
  smeltableVaultIngots = [],
  timeframeDays = 30,
  bufferDays = 14
}) {
  const cutoffDateStr = timeframeDays > 0 ? getLocalDateString(-(timeframeDays - 1)) : '';
  const windowSales =
    timeframeDays > 0
      ? sales.filter((s) => (s.date || '') >= cutoffDateStr)
      : sales;
  const spanDays = computeActiveSpanDays(windowSales, timeframeDays);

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

  // 1. Track how much of each Vault material/ingot was consumed by sales history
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

    const itemKey = itemName || 'Other Sale';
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
          return {
            matId,
            perUnit: Number(perUnit) || 0,
            weight: unitCost * (Number(perUnit) || 0)
          };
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

  // 2. Track immediate ingot demand from pending customer orders
  const pendingOrders = orders.filter((o) => o.status === 'pending');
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

  // Total smeltable ingot bars consumed in sales (for usage share %)
  const totalIngotsBurnedInSales = smeltableVaultIngots.reduce(
    (sum, ing) => sum + Math.round(materialSalesUsage[ing.id]?.qty || 0),
    0
  );

  // Map which ingots share each ore or fuel
  const oreUsersMap = {};
  smeltableVaultIngots.forEach((ing) => {
    (ing.smeltRecipe || []).forEach((req) => {
      if (!req.materialId) return;
      if (!oreUsersMap[req.materialId]) oreUsersMap[req.materialId] = [];
      oreUsersMap[req.materialId].push({ ingotId: ing.id, ingotName: ing.name, perBar: req.qty });
    });
  });

  // 3. Score & rank every smeltable ingot
  const ingotRankings = smeltableVaultIngots.map((ing) => {
    const currentStock = Math.max(0, Number(ing.stock) || 0);
    const targetStock = Math.max(0, Number(ing.lowThreshold) || 0);
    const recipe = Array.isArray(ing.smeltRecipe) ? ing.smeltRecipe : [];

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
    const usageSharePct =
      totalIngotsBurnedInSales > 0 ? Math.round((salesUsed / totalIngotsBurnedInSales) * 100) : 0;
    const dailyBurnRate = salesUsed > 0 ? Math.round((salesUsed / spanDays) * 10) / 10 : 0;
    const daysOfStockLeft =
      dailyBurnRate > 0 ? Math.round((currentStock / dailyBurnRate) * 10) / 10 : null;

    const desiredStock = Math.max(
      pendingNeed,
      targetStock,
      salesUsed > 0 ? Math.ceil(salesUsed * 1.25) : 0
    );
    const shortage = Math.max(0, desiredStock - currentStock);

    let recommendedSmeltQty = 0;
    if (maxSmeltable > 0) {
      if (shortage > 0) {
        recommendedSmeltQty = Math.min(maxSmeltable, shortage);
      } else if (salesUsed > 0) {
        recommendedSmeltQty = Math.min(maxSmeltable, Math.max(1, Math.ceil(salesUsed * 0.5)));
      }
    }

    const sharedResources = [];
    const competingSet = new Set();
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

    // Urgency ranking: Pending order deficits > High sales burn with low stock > Target shortages > Idle ores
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
      urgencyScore += (salesUsed * 12 + Math.max(0, salesProfitDriven) / 25) * scarcityMultiplier;
    }
    if (shortage > 0 && targetStock > 0) {
      const missingRatio = shortage / Math.max(1, targetStock);
      urgencyScore += missingRatio * 45 + Math.min(60, shortage * 0.5);
    }
    if (maxSmeltable > 0 && urgencyScore === 0) {
      urgencyScore += Math.min(15, maxSmeltable * 0.25);
    }

    let status = 'stocked'; // 'urgent_smelt' | 'smelt_now' | 'need_materials' | 'idle_smelt' | 'stocked'
    if (pendingDeficit > 0) {
      status = maxSmeltable > 0 ? 'urgent_smelt' : 'need_materials';
    } else if (
      (salesUsed > 0 && currentStock < Math.ceil(salesUsed * 1.1)) ||
      (shortage > 0 && targetStock > 0)
    ) {
      status = maxSmeltable > 0 ? 'smelt_now' : 'need_materials';
    } else if (maxSmeltable > 0) {
      status = 'idle_smelt';
    }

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
      usageSharePct,
      dailyBurnRate,
      daysOfStockLeft,
      salesCount: usage.salesCount,
      salesRevenueDriven,
      salesProfitDriven,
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

  const ingotsByNeed = [...ingotRankings].sort(
    (a, b) =>
      b.urgencyScore - a.urgencyScore ||
      b.salesUsed - a.salesUsed ||
      b.shortage - a.shortage ||
      a.name.localeCompare(b.name)
  );

  // Attach explicit lower-priority competing ingots so the UI can say "Use X here BEFORE Y"
  const ingotRankIndex = {};
  ingotsByNeed.forEach((ing, idx) => {
    ingotRankIndex[ing.id] = idx;
  });

  ingotsByNeed.forEach((ing) => {
    const lowerPriorityCompetitors = [];
    ing.sharedResources.forEach((sr) => {
      const users = oreUsersMap[sr.materialId] || [];
      users.forEach((u) => {
        if (u.ingotId !== ing.id && (ingotRankIndex[u.ingotId] ?? 999) > ingotRankIndex[ing.id]) {
          if (!lowerPriorityCompetitors.includes(u.ingotName)) {
            lowerPriorityCompetitors.push(u.ingotName);
          }
        }
      });
    });
    ing.prioritizeOverIngots = lowerPriorityCompetitors;
  });

  const smeltQueue = ingotsByNeed.filter((ing) => ing.maxSmeltable > 0);
  const blockedIngots = ingotsByNeed.filter(
    (ing) => ing.status === 'need_materials' && ing.maxSmeltable === 0
  );

  // 4. Raw Ore & Fuel Allocation Advice ("Where should each ore & fuel go first?")
  const orePriorityMap = {};
  ingotsByNeed.forEach((ing, rankIdx) => {
    ing.recipeBreakdown.forEach((rb) => {
      if (!orePriorityMap[rb.materialId]) {
        const mat = materialMap[rb.materialId];
        orePriorityMap[rb.materialId] = {
          materialId: rb.materialId,
          name: rb.name,
          category: mat?.category || rb.category || 'Raw Ore',
          stock: rb.have,
          targetStock: Number(mat?.lowThreshold) || 0,
          salesBurn: 0,
          missingForShortages: 0,
          targets: []
        };
      }
      const entry = orePriorityMap[rb.materialId];
      entry.salesBurn += ing.salesUsed * rb.perBar;
      entry.targets.push({
        ingotId: ing.id,
        ingotName: ing.name,
        perBar: rb.perBar,
        maxSmeltable: ing.maxSmeltable,
        recommendedSmeltQty: ing.recommendedSmeltQty,
        salesUsed: ing.salesUsed,
        status: ing.status,
        rank: rankIdx + 1
      });
    });

    ing.missingInputsToCoverShortage.forEach((miss) => {
      if (orePriorityMap[miss.materialId]) {
        orePriorityMap[miss.materialId].missingForShortages += miss.qty;
      }
    });
  });

  const orePriorities = Object.values(orePriorityMap)
    .map((entry) => {
      const sortedTargets = [...entry.targets].sort((a, b) => a.rank - b.rank);
      const primaryTarget = sortedTargets[0] || null;
      const secondaryTargets = sortedTargets.slice(1);
      const canSmeltAny = sortedTargets.some((t) => t.maxSmeltable > 0);
      return {
        ...entry,
        primaryTarget,
        secondaryTargets,
        canSmeltAny
      };
    })
    .filter((entry) => entry.stock > 0 || entry.salesBurn > 0 || entry.missingForShortages > 0)
    .sort(
      (a, b) =>
        b.salesBurn - a.salesBurn ||
        b.missingForShortages - a.missingForShortages ||
        b.stock - a.stock ||
        a.name.localeCompare(b.name)
    );

  // Biggest single missing ore/fuel bottleneck
  const topBottleneck =
    [...orePriorities]
      .filter((o) => o.missingForShortages > 0)
      .sort(
        (a, b) =>
          (b.primaryTarget ? 100 - b.primaryTarget.rank : 0) -
            (a.primaryTarget ? 100 - a.primaryTarget.rank : 0) ||
          b.salesBurn - a.salesBurn ||
          b.missingForShortages - a.missingForShortages
      )[0] || null;

  // 5. Desired Stock Target Advisor for EVERY Vault resource (ingots, ores, fuel, leather, etc.)
  const safeBufferDays = Math.max(1, Math.min(90, Math.floor(Number(bufferDays) || 14)));
  const upstreamSmeltBurnByMatId = {};
  const upstreamPendingByMatId = {};
  ingotsByNeed.forEach((ing) => {
    ing.recipeBreakdown.forEach((rb) => {
      upstreamSmeltBurnByMatId[rb.materialId] =
        (upstreamSmeltBurnByMatId[rb.materialId] || 0) + ing.salesUsed * rb.perBar;
      upstreamPendingByMatId[rb.materialId] =
        (upstreamPendingByMatId[rb.materialId] || 0) + ing.pendingNeed * rb.perBar;
    });
  });

  const resourceStockAdvice = resolvedMaterials.map((mat) => {
    const currentStock = Math.max(0, Number(mat.stock) || 0);
    const currentTarget = Math.max(0, Number(mat.lowThreshold ?? 0));
    const isRare = isRareMaterial(mat);
    const isOpenBounty = !isRare && isOpenBountyMaterial(mat);

    const directSalesBurn = Math.round(materialSalesUsage[mat.id]?.qty || 0);
    const upstreamBurn = Math.round(upstreamSmeltBurnByMatId[mat.id] || 0);
    const totalSalesBurn = directSalesBurn + upstreamBurn;
    const directPending = Math.round(pendingMaterialNeed[mat.id] || 0);
    const upstreamPending = Math.round(upstreamPendingByMatId[mat.id] || 0);
    const totalPendingNeed = directPending + upstreamPending;

    const dailyBurn =
      totalSalesBurn > 0 ? Math.round((totalSalesBurn / spanDays) * 10) / 10 : 0;
    const currentTargetDays =
      dailyBurn > 0 && currentTarget > 0
        ? Math.round((currentTarget / dailyBurn) * 10) / 10
        : null;
    const stockRunwayDays =
      dailyBurn > 0 ? Math.round((currentStock / dailyBurn) * 10) / 10 : null;

    let suggestedTarget = currentTarget;
    let recommendation = 'good'; // 'raise' | 'lower' | 'good' | 'rare' | 'bounty'
    let reason = '';

    if (isRare) {
      suggestedTarget = 0;
      recommendation = 'rare';
      reason =
        totalSalesBurn > 0
          ? `Rare material (${totalSalesBurn} used in sales) — kept at 0 routine target and always wanted in any quantity.`
          : 'Rare material — kept at 0 routine target (always wanted in any quantity).';
    } else if (isOpenBounty) {
      suggestedTarget = currentTarget;
      recommendation = 'bounty';
      reason =
        totalSalesBurn > 0
          ? `Open bounty (${totalSalesBurn} used • ${dailyBurn}/day) — buy whenever available.`
          : 'Open bounty material — buying any quantity available rather than a fixed cap.';
    } else if (windowSales.length === 0 && totalPendingNeed === 0) {
      // No sales data yet: keep current target as baseline
      suggestedTarget = currentTarget;
      recommendation = 'good';
      reason =
        currentTarget > 0
          ? `Target set to ${currentTarget} — log sales to calibrate this to your real burn pace.`
          : 'No sales history yet — set a starter target if you want low-stock alerts.';
    } else if (totalSalesBurn > 0 || totalPendingNeed > 0) {
      const rawBuffer = Math.max(totalPendingNeed, dailyBurn * safeBufferDays * 1.15);
      suggestedTarget = roundPracticalTarget(rawBuffer);

      if (currentTarget === 0 || (suggestedTarget > currentTarget * 1.25 && suggestedTarget - currentTarget >= 5)) {
        recommendation = 'raise';
        reason =
          currentTargetDays !== null
            ? `Burning ${dailyBurn}/day — current target (${currentTarget}) only covers ~${currentTargetDays}d. Raise to ${suggestedTarget} for a ${safeBufferDays}d buffer.`
            : `Burning ${dailyBurn}/day (${totalSalesBurn} used) — set target to ${suggestedTarget} to keep a ${safeBufferDays}d buffer.`;
      } else if (
        currentTarget > 0 &&
        suggestedTarget < currentTarget * 0.65 &&
        currentTarget - suggestedTarget >= 15
      ) {
        recommendation = 'lower';
        reason = `Burning ${dailyBurn}/day — current target (${currentTarget}) is ~${currentTargetDays}d of stock. ${suggestedTarget} gives a clean ${safeBufferDays}d buffer.`;
      } else {
        recommendation = 'good';
        reason =
          currentTargetDays !== null
            ? `Burning ${dailyBurn}/day — current target (${currentTarget}) covers ~${currentTargetDays}d, right in line with your ${safeBufferDays}d buffer.`
            : `Current target (${currentTarget}) matches active demand.`;
      }
    } else {
      // Has sales in window, but 0 burn for this specific resource
      const idleFloor =
        mat.category === 'Raw Ore' || mat.category === 'Fuel'
          ? 25
          : mat.category === 'Smelted Ingots' || mat.category === 'Leather & Pelts'
          ? 15
          : 10;
      if (currentTarget > idleFloor * 2 && currentTarget - idleFloor >= 20) {
        suggestedTarget = idleFloor;
        recommendation = 'lower';
        reason = `0 used in your last ${timeframeDays > 0 ? `${timeframeDays} days` : 'sales'} — current target (${currentTarget}) can be trimmed to ${idleFloor} to avoid over-stocking.`;
      } else {
        suggestedTarget = currentTarget;
        recommendation = 'good';
        reason = `0 used recently — modest target (${currentTarget}) is fine as standby stock.`;
      }
    }

    const targetDelta = suggestedTarget - currentTarget;
    const stockGapVsSuggested = Math.max(0, suggestedTarget - currentStock);

    // Importance rank: Raise targets & heavy-burn resources float to the top
    const priorityRankScore =
      (recommendation === 'raise' ? 500 : recommendation === 'lower' ? 120 : 0) +
      totalSalesBurn * 4 +
      totalPendingNeed * 10 +
      Math.abs(targetDelta) * 0.5;

    return {
      materialId: mat.id,
      name: mat.name,
      category: mat.category || 'Other',
      currentStock,
      currentTarget,
      suggestedTarget,
      targetDelta,
      stockGapVsSuggested,
      directSalesBurn,
      upstreamBurn,
      totalSalesBurn,
      totalPendingNeed,
      dailyBurn,
      currentTargetDays,
      stockRunwayDays,
      isRare,
      isOpenBounty,
      recommendation,
      reason,
      priorityRankScore: Math.round(priorityRankScore * 10) / 10
    };
  });

  const sortedStockAdvice = [...resourceStockAdvice].sort(
    (a, b) =>
      b.priorityRankScore - a.priorityRankScore ||
      b.totalSalesBurn - a.totalSalesBurn ||
      a.name.localeCompare(b.name)
  );

  const adjustableTargets = sortedStockAdvice.filter(
    (r) => r.recommendation === 'raise' || r.recommendation === 'lower'
  );

  return {
    timeframeDays,
    bufferDays: safeBufferDays,
    spanDays,
    windowSalesCount: windowSales.length,
    totalWindowUnits,
    totalWindowRevenue: Math.round(totalWindowRevenue),
    totalWindowProfit: Math.round(totalWindowProfit),
    totalIngotsBurnedInSales,
    hasSalesData: windowSales.length > 0,
    pendingOrdersCount: pendingOrders.length,
    smeltQueue,
    ingotsByNeed,
    blockedIngots,
    orePriorities,
    resourceStockAdvice: sortedStockAdvice,
    adjustableTargets,
    topSmeltPick: smeltQueue[0] || null,
    topNeededIngot: ingotsByNeed[0] || null,
    topBottleneck
  };
}
