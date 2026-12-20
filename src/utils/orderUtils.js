/**
 * Shared Customer Order status definitions, open-order helpers,
 * and order-aware material reservation / craftability calculations.
 */

export const ORDER_STATUS_META = {
  pending: {
    id: 'pending',
    label: 'Pending',
    badgeClass: 'bg-amber-500/10 text-amber-300 border-amber-500/25'
  },
  in_progress: {
    id: 'in_progress',
    label: 'Forging',
    badgeClass: 'bg-sky-500/10 text-sky-300 border-sky-500/25'
  },
  ready: {
    id: 'ready',
    label: 'Ready for Pickup',
    badgeClass: 'bg-violet-500/10 text-violet-300 border-violet-500/25'
  },
  completed: {
    id: 'completed',
    label: 'Completed',
    badgeClass: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/25'
  }
};

export const OPEN_ORDER_STATUSES = ['pending', 'in_progress', 'ready'];

export function normalizeOrderStatus(status) {
  if (status && ORDER_STATUS_META[status]) return status;
  return 'pending';
}

export function isOrderOpen(ord) {
  return normalizeOrderStatus(ord?.status) !== 'completed';
}

export function getNormalizedOrderLines(ord) {
  if (!ord) return [];
  if (Array.isArray(ord.items) && ord.items.length > 0) {
    return ord.items.map((line) => ({
      itemId: line.itemId,
      itemName: line.itemName || 'Unnamed Item',
      category: line.category || 'Unsorted',
      subCategory: line.subCategory || '',
      qty: Math.max(1, Number(line.qty) || 1),
      agreedUnitPrice: Number(line.agreedUnitPrice) || 0,
      unitCost: Number(line.unitCost) || 0,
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
      category: ord.category || 'Unsorted',
      subCategory: ord.subCategory || '',
      qty: Math.max(1, Number(ord.qty) || 1),
      agreedUnitPrice: Number(ord.agreedUnitPrice) || 0,
      unitCost: Number(ord.unitCost) || 0,
      totalMaterialsMap:
        ord.totalMaterialsMap && typeof ord.totalMaterialsMap === 'object'
          ? ord.totalMaterialsMap
          : null
    }
  ];
}

/**
 * Evaluates craftability & material requirements for all open customer orders.
 * - Uses finished armory stock first, then checks required Vault materials.
 * - Tracks both standalone per-order readiness and total aggregated open-order demand
 *   so Smelt Advisor & Restock Parchment can factor in commissions.
 */
export function computeOpenOrdersMaterialDemand({
  orders = [],
  enrichedCatalog = [],
  materialMap = {}
} = {}) {
  const catalogById = {};
  (enrichedCatalog || []).forEach((item) => {
    if (item?.id) catalogById[item.id] = item;
  });

  const openOrders = (orders || []).filter(isOrderOpen);
  const totalRequiredByMatId = {};
  const byOrderId = {};

  // Track sequential reservation across open orders (oldest first) for BOTH finished stock and Vault materials
  const stockPool = {};
  (enrichedCatalog || []).forEach((item) => {
    if (item?.id) stockPool[item.id] = Math.max(0, Number(item.stock) || 0);
  });

  const vaultPool = {};
  Object.entries(materialMap || {}).forEach(([matId, mat]) => {
    vaultPool[matId] = Math.max(0, Number(mat?.stock) || 0);
  });

  // Process oldest open orders first so earlier commissions get first claim on shared stock/materials
  const prioritizedOpenOrders = [...openOrders].reverse();

  prioritizedOpenOrders.forEach((ord) => {
    const lines = getNormalizedOrderLines(ord);
    const neededMats = {};
    let totalUnits = 0;
    let unitsFromStock = 0;
    let unitsToForge = 0;

    lines.forEach((line) => {
      const qty = Math.max(1, Number(line.qty) || 1);
      totalUnits += qty;
      const catItem = line.itemId ? catalogById[line.itemId] : null;
      const availFinished = catItem ? stockPool[catItem.id] || 0 : 0;
      const takeFinished = Math.min(availFinished, qty);
      if (catItem && takeFinished > 0) {
        stockPool[catItem.id] = availFinished - takeFinished;
      }
      unitsFromStock += takeFinished;
      const toForge = qty - takeFinished;
      unitsToForge += toForge;

      if (toForge > 0) {
        const matMapForLine = catItem?.totalMaterialsMap || line.totalMaterialsMap || null;
        if (matMapForLine && typeof matMapForLine === 'object') {
          Object.entries(matMapForLine).forEach(([matId, perUnit]) => {
            const need = Math.max(0, Number(perUnit) || 0) * toForge;
            if (need <= 0) return;
            neededMats[matId] = (neededMats[matId] || 0) + need;
            totalRequiredByMatId[matId] = (totalRequiredByMatId[matId] || 0) + need;
          });
        }
      }
    });

    const materialRows = Object.entries(neededMats)
      .map(([matId, required]) => {
        const mat = materialMap[matId];
        const totalVaultHave = Math.max(0, Number(mat?.stock) || 0);
        const availableAfterEarlier = Math.max(0, vaultPool[matId] ?? totalVaultHave);
        const reservedForThis = Math.min(availableAfterEarlier, required);
        vaultPool[matId] = Math.max(0, availableAfterEarlier - reservedForThis);
        const missing = Math.max(0, required - availableAfterEarlier);
        const standaloneMissing = Math.max(0, required - totalVaultHave);
        return {
          materialId: matId,
          name: mat?.name || matId,
          required,
          have: availableAfterEarlier,
          totalVaultHave,
          missing,
          isContested: missing > 0 && standaloneMissing === 0
        };
      })
      .sort((a, b) => b.missing - a.missing || b.required - a.required || a.name.localeCompare(b.name));

    const missingRows = materialRows.filter((r) => r.missing > 0);
    let readiness = 'ready_to_forge';
    if (unitsToForge === 0) {
      readiness = 'in_stock';
    } else if (missingRows.length > 0) {
      readiness = 'missing_materials';
    }

    byOrderId[ord.id] = {
      orderId: ord.id,
      totalUnits,
      unitsFromStock,
      unitsToForge,
      readiness,
      materialRows,
      missingRows,
      totalMissingUnits: missingRows.reduce((s, r) => s + r.missing, 0)
    };
  });

  const totalShortageByMatId = {};
  Object.entries(totalRequiredByMatId).forEach(([matId, required]) => {
    const have = Math.max(0, Number(materialMap[matId]?.stock) || 0);
    const missing = Math.max(0, required - have);
    if (missing > 0) {
      totalShortageByMatId[matId] = missing;
    }
  });

  return {
    openOrdersCount: openOrders.length,
    byOrderId,
    totalRequiredByMatId,
    totalShortageByMatId
  };
}
