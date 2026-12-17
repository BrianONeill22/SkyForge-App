import { isRareMaterial, isOpenBountyMaterial } from './rareMaterials.js';

/**
 * Pure Vault & Cut-Off Target Smelt Advisor.
 * Prioritizes filling materials up to their configured Vault cut-off point (lowThreshold),
 * putting the largest shortages / highest cut-off targets first and simulating shared ore/fuel
 * consumption step-by-step so the smelt queue is immediately executable.
 */
export function buildForgeAdvisorReport({
  resolvedMaterials = [],
  materialMap = {},
  smeltableVaultIngots = []
}) {
  // Map which ingots share each raw ore or fuel
  const oreUsersMap = {};
  smeltableVaultIngots.forEach((ing) => {
    (ing.smeltRecipe || []).forEach((req) => {
      if (!req.materialId) return;
      if (!oreUsersMap[req.materialId]) oreUsersMap[req.materialId] = [];
      oreUsersMap[req.materialId].push({ ingotId: ing.id, ingotName: ing.name, perBar: req.qty });
    });
  });

  // 1. Evaluate every smeltable ingot purely against its Vault cut-off point (lowThreshold)
  const ingotEntries = smeltableVaultIngots.map((ing) => {
    const currentStock = Math.max(0, Number(ing.stock) || 0);
    const cutoffTarget = Math.max(0, Number(ing.lowThreshold) || 0);
    const shortage = Math.max(0, cutoffTarget - currentStock);
    const fillPct =
      cutoffTarget > 0 ? Math.min(100, Math.round((currentStock / cutoffTarget) * 100)) : 100;
    const isRare = isRareMaterial(ing);
    const isOpenBounty = !isRare && isOpenBountyMaterial(ing);
    const recipe = Array.isArray(ing.smeltRecipe) ? ing.smeltRecipe : [];

    // Standalone max bars smeltable from current Vault ore & fuel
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

    // Bars needed to reach cut-off that we could smelt standalone
    const standaloneSmeltToCap = shortage > 0 ? Math.min(maxSmeltable, shortage) : 0;

    // Exact missing ore/fuel to fill full shortage to cut-off
    const missingInputsToCutoff =
      shortage > 0
        ? recipeBreakdown
            .map((rb) => {
              const totalNeed = rb.perBar * shortage;
              const deficit = Math.max(0, totalNeed - rb.have);
              return deficit > 0
                ? { materialId: rb.materialId, name: rb.name, qty: deficit, have: rb.have }
                : null;
            })
            .filter(Boolean)
        : [];

    const sharedResources = [];
    recipeBreakdown.forEach((rb) => {
      const others = (oreUsersMap[rb.materialId] || []).filter((u) => u.ingotId !== ing.id);
      if (others.length > 0) {
        sharedResources.push({
          materialId: rb.materialId,
          materialName: rb.name,
          sharedWith: others.map((o) => o.ingotName)
        });
      }
    });

    return {
      id: ing.id,
      name: ing.name,
      unitCost: Number(ing.buyPrice) || 0,
      currentStock,
      cutoffTarget,
      shortage,
      fillPct,
      isRare,
      isOpenBounty,
      maxSmeltable,
      standaloneSmeltToCap,
      recipeBreakdown,
      bottleneck,
      missingInputsToCutoff,
      sharedResources,
      // Populated during greedy smelt simulation below:
      plannedSmeltQty: 0,
      afterPlanStock: currentStock,
      afterPlanFillPct: fillPct,
      remainingAfterPlan: shortage,
      fillsToCutoff: false,
      prioritizeOverIngots: [],
      status: 'at_cutoff' // 'fill_complete' | 'smelt_now' | 'need_materials' | 'surplus_ore' | 'at_cutoff'
    };
  });

  // 2. Sort ingots strictly by LARGEST shortage first, then LARGEST cut-off target, then maxSmeltable
  const ingotsByCutoffPriority = [...ingotEntries].sort((a, b) => {
    // Active shortages always come before ingots already at/above cut-off
    const aNeeds = a.shortage > 0 ? 1 : 0;
    const bNeeds = b.shortage > 0 ? 1 : 0;
    if (aNeeds !== bNeeds) return bNeeds - aNeeds;
    // Prioritize the largest number shortages & largest cut-off targets first
    if (b.shortage !== a.shortage) return b.shortage - a.shortage;
    if (b.cutoffTarget !== a.cutoffTarget) return b.cutoffTarget - a.cutoffTarget;
    if (b.maxSmeltable !== a.maxSmeltable) return b.maxSmeltable - a.maxSmeltable;
    return a.name.localeCompare(b.name);
  });

  // 3. Simulate conflict-free step-by-step Smelt Plan using shared Vault ore & fuel
  // Priority: Largest shortages that can actually be smelted first!
  const simStock = {};
  Object.entries(materialMap || {}).forEach(([id, mat]) => {
    simStock[id] = Math.max(0, Number(mat?.stock) || 0);
  });

  const smeltPlan = [];
  const rankById = {};
  ingotsByCutoffPriority.forEach((ing, idx) => {
    rankById[ing.id] = idx;
  });

  ingotsByCutoffPriority.forEach((ing) => {
    if (ing.shortage > 0 && ing.recipeBreakdown.length > 0) {
      let availBars = Infinity;
      ing.recipeBreakdown.forEach((rb) => {
        const haveNow = simStock[rb.materialId] || 0;
        availBars = Math.min(availBars, Math.floor(haveNow / rb.perBar));
      });
      if (!Number.isFinite(availBars)) availBars = 0;

      const planned = Math.min(availBars, ing.shortage);
      if (planned > 0) {
        const inputsUsed = ing.recipeBreakdown.map((rb) => {
          const used = rb.perBar * planned;
          simStock[rb.materialId] = Math.max(0, (simStock[rb.materialId] || 0) - used);
          return {
            materialId: rb.materialId,
            name: rb.name,
            used,
            remaining: simStock[rb.materialId]
          };
        });

        ing.plannedSmeltQty = planned;
        ing.afterPlanStock = ing.currentStock + planned;
        ing.afterPlanFillPct =
          ing.cutoffTarget > 0
            ? Math.min(100, Math.round((ing.afterPlanStock / ing.cutoffTarget) * 100))
            : 100;
        ing.remainingAfterPlan = Math.max(0, ing.shortage - planned);
        ing.fillsToCutoff = ing.remainingAfterPlan === 0;
        ing.plannedInputsUsed = inputsUsed;

        smeltPlan.push(ing);
      }
    }

    // Assign clear status
    if (ing.shortage > 0) {
      if (ing.plannedSmeltQty > 0) {
        ing.status = ing.fillsToCutoff ? 'fill_complete' : 'smelt_now';
      } else {
        ing.status = 'need_materials';
      }
    } else if (ing.maxSmeltable > 0) {
      ing.status = 'surplus_ore';
    } else {
      ing.status = 'at_cutoff';
    }

    // Shared ore contention callout: which lower-priority ingots share this ore/fuel
    const lowerCompetitors = [];
    ing.sharedResources.forEach((sr) => {
      (oreUsersMap[sr.materialId] || []).forEach((u) => {
        if (u.ingotId !== ing.id && (rankById[u.ingotId] ?? 999) > rankById[ing.id]) {
          if (!lowerCompetitors.includes(u.ingotName)) {
            lowerCompetitors.push(u.ingotName);
          }
        }
      });
    });
    ing.prioritizeOverIngots = lowerCompetitors;
  });

  // Blocked ingots: below cut-off and 0 planned bars (either no ore/fuel or higher-priority ingot took shared ore/fuel)
  const blockedIngots = ingotsByCutoffPriority.filter(
    (ing) => ing.shortage > 0 && ing.plannedSmeltQty === 0
  );

  // 4. All Vault resources below their cut-off point — ranked by LARGEST shortage first
  const resourcesBelowCutoff = resolvedMaterials
    .map((mat) => {
      const currentStock = Math.max(0, Number(mat.stock) || 0);
      const cutoffTarget = Math.max(0, Number(mat.lowThreshold) || 0);
      const shortage = Math.max(0, cutoffTarget - currentStock);
      const fillPct =
        cutoffTarget > 0 ? Math.min(100, Math.round((currentStock / cutoffTarget) * 100)) : 100;
      const isRare = isRareMaterial(mat);
      const isOpenBounty = !isRare && isOpenBountyMaterial(mat);
      const matchingIngot = ingotsByCutoffPriority.find((i) => i.id === mat.id) || null;

      return {
        materialId: mat.id,
        name: mat.name,
        category: mat.category || 'Other',
        currentStock,
        cutoffTarget,
        shortage,
        fillPct,
        isRare,
        isOpenBounty,
        isSmeltableIngot: Boolean(matchingIngot),
        plannedSmeltQty: matchingIngot?.plannedSmeltQty || 0,
        maxSmeltable: matchingIngot?.maxSmeltable || 0
      };
    })
    .filter((r) => !r.isRare && r.cutoffTarget > 0 && r.shortage > 0)
    .sort(
      (a, b) =>
        b.shortage - a.shortage ||
        b.cutoffTarget - a.cutoffTarget ||
        a.currentStock - b.currentStock ||
        a.name.localeCompare(b.name)
    );

  // 5. Biggest ore/fuel bottleneck blocking the largest ingot shortages
  const bottleneckAgg = {};
  ingotsByCutoffPriority.forEach((ing) => {
    if (ing.shortage <= 0) return;
    ing.missingInputsToCutoff.forEach((miss) => {
      if (!bottleneckAgg[miss.materialId]) {
        const mat = materialMap[miss.materialId];
        bottleneckAgg[miss.materialId] = {
          materialId: miss.materialId,
          name: miss.name,
          have: miss.have,
          cutoffTarget: Number(mat?.lowThreshold) || 0,
          totalShortageForIngots: 0,
          blocksIngots: []
        };
      }
      bottleneckAgg[miss.materialId].totalShortageForIngots += miss.qty;
      bottleneckAgg[miss.materialId].blocksIngots.push({
        ingotId: ing.id,
        ingotName: ing.name,
        ingotShortage: ing.shortage,
        qtyNeeded: miss.qty
      });
    });
  });

  const topBottlenecks = Object.values(bottleneckAgg).sort(
    (a, b) => b.totalShortageForIngots - a.totalShortageForIngots || a.name.localeCompare(b.name)
  );

  // Summary totals
  const totalIngotShortage = ingotsByCutoffPriority.reduce((s, i) => s + i.shortage, 0);
  const totalPlannedBars = smeltPlan.reduce((s, i) => s + i.plannedSmeltQty, 0);
  const totalResourceShortageUnits = resourcesBelowCutoff.reduce((s, r) => s + r.shortage, 0);

  return {
    smeltPlan,
    ingotsByCutoffPriority,
    blockedIngots,
    resourcesBelowCutoff,
    topBottlenecks,
    topSmeltStep: smeltPlan[0] || null,
    largestIngotGap: ingotsByCutoffPriority.find((i) => i.shortage > 0) || null,
    largestResourceGap: resourcesBelowCutoff[0] || null,
    topBottleneck: topBottlenecks[0] || null,
    totalIngotShortage,
    totalPlannedBars,
    totalResourceShortageUnits
  };
}
