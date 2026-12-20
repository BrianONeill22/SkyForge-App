import { useCallback } from 'react';
import { getLocalDateString } from '../../utils/formatters';
import { ORDER_STATUS_META, normalizeOrderStatus } from '../../utils/orderUtils';

export function getOrderItems(ord) {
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

function summarizeOrderLines(items) {
  const totalQty = items.reduce((sum, l) => sum + l.qty, 0);
  const agreedTotal = Math.round(items.reduce((sum, l) => sum + l.agreedUnitPrice * l.qty, 0));
  const first = items[0];
  const itemName =
    items.length === 1
      ? first.itemName
      : `${first.itemName} + ${items.length - 1} more`;
  return {
    items,
    itemId: first?.itemId || '',
    itemName,
    category: first?.category || 'Unsorted',
    subCategory: first?.subCategory || '',
    qty: totalQty,
    agreedUnitPrice: first?.agreedUnitPrice || 0,
    unitCost: first?.unitCost || 0,
    agreedTotal
  };
}

function mergeOrderLines(existingLines, incomingLines) {
  const merged = existingLines.map((l) => ({ ...l }));
  incomingLines.forEach((inc) => {
    const match = merged.find(
      (m) =>
        m.itemId &&
        m.itemId === inc.itemId &&
        Math.round(Number(m.agreedUnitPrice) || 0) === Math.round(Number(inc.agreedUnitPrice) || 0)
    );
    if (match) {
      match.qty += inc.qty;
    } else {
      merged.push({ ...inc });
    }
  });
  return merged;
}

function resolveOrderActor(activeActorRef) {
  const actor = activeActorRef?.current || null;
  if (!actor) return {};
  const userId = String(actor.userId || '').trim();
  const name = String(actor.name || '').trim();
  const meta = {};
  if (userId) meta.recordedByUserId = userId;
  if (name) meta.recordedByName = name;
  return meta;
}

export function useOrderActions({
  enrichedCatalog,
  setOrders,
  setSales,
  applySaleInventoryDeductions,
  activeActorRef,
  logActivity,
  showToast
}) {
  const resolveIncomingLines = useCallback(
    (rawItems) => {
      const now = Date.now();
      return (rawItems || [])
        .map((entry, idx) => {
          const catalogMatch =
            entry.item || (entry.itemId ? enrichedCatalog.find((i) => i.id === entry.itemId) : null);

          if (!catalogMatch) {
            const customName = String(entry.itemName || '').trim();
            if (!customName) return null;
            const qty = Math.max(1, Math.floor(Number(entry.qty) || 1));
            const agreedUnitPrice = Math.max(0, Number(entry.agreedUnitPrice) || 0);
            const unitCost = Math.max(0, Number(entry.unitCost) || 0);
            return {
              itemId: entry.itemId || `custom_ord_${now}_${idx}`,
              itemName: customName,
              category: entry.category || 'Custom',
              subCategory: entry.subCategory || '',
              qty,
              agreedUnitPrice,
              unitCost,
              ...(entry.totalMaterialsMap ? { totalMaterialsMap: entry.totalMaterialsMap } : {})
            };
          }

          const qty = Math.max(1, Math.floor(Number(entry.qty) || 1));
          const agreedUnitPrice =
            entry.agreedUnitPrice !== undefined &&
            entry.agreedUnitPrice !== null &&
            Number.isFinite(Number(entry.agreedUnitPrice))
              ? Math.max(0, Number(entry.agreedUnitPrice))
              : Number(catalogMatch.sellPrice) || 0;
          return {
            itemId: catalogMatch.id,
            itemName: catalogMatch.name,
            category: catalogMatch.category || 'Unsorted',
            subCategory: catalogMatch.subCategory || '',
            qty,
            agreedUnitPrice,
            unitCost: Number(catalogMatch.materialCost) || 0,
            ...(catalogMatch.totalMaterialsMap
              ? { totalMaterialsMap: catalogMatch.totalMaterialsMap }
              : {})
          };
        })
        .filter(Boolean);
    },
    [enrichedCatalog]
  );

  const addItemsToOrder = useCallback(
    ({ targetOrderId = '', customerName = '', items = [], notes = '', depositPaid = 0 }) => {
      const normalizedLines = resolveIncomingLines(items);
      if (normalizedLines.length === 0) return false;

      const cleanNotes = (notes || '').trim();
      const cleanDeposit = Math.max(0, Math.round(Number(depositPaid) || 0));
      const totalAddedUnits = normalizedLines.reduce((s, l) => s + l.qty, 0);

      if (targetOrderId) {
        let matchedPatron = '';
        setOrders((prev) =>
          prev.map((ord) => {
            if (ord.id !== targetOrderId) return ord;
            matchedPatron = ord.customerName;
            const merged = mergeOrderLines(getOrderItems(ord), normalizedLines);
            const summary = summarizeOrderLines(merged);
            const combinedNotes = cleanNotes
              ? ord.notes
                ? `${ord.notes} • ${cleanNotes}`
                : cleanNotes
              : ord.notes || '';
            const nextDeposit = (Number(ord.depositPaid) || 0) + cleanDeposit;
            return {
              ...ord,
              ...summary,
              depositPaid: nextDeposit,
              notes: combinedNotes
            };
          })
        );
        logActivity?.(
          'order',
          `Added ${totalAddedUnits} ${totalAddedUnits === 1 ? 'item' : 'items'} to ${matchedPatron || 'order'}'s commission`
        );
        showToast(
          `Added ${totalAddedUnits} ${totalAddedUnits === 1 ? 'item' : 'items'} to ${
            matchedPatron || 'order'
          }'s commission!`
        );
        return true;
      }

      const patron = (customerName || '').trim() || 'Skyforge Patron';
      const summary = summarizeOrderLines(normalizedLines);
      const actorMeta = resolveOrderActor(activeActorRef);
      const nowMs = Date.now();
      const newOrder = {
        id: `ord_${nowMs}`,
        customerName: patron,
        ...summary,
        notes: cleanNotes,
        depositPaid: cleanDeposit,
        status: 'pending',
        date: getLocalDateString(0),
        createdAt: new Date(nowMs).toISOString(),
        ...actorMeta
      };

      setOrders((prev) => [newOrder, ...prev]);
      logActivity?.(
        'order',
        `Created order for ${patron} (${totalAddedUnits} ${totalAddedUnits === 1 ? 'item' : 'items'} · ${summary.agreedTotal.toLocaleString()}g)`
      );
      showToast(
        `Created order for ${patron} (${totalAddedUnits} ${
          totalAddedUnits === 1 ? 'item' : 'items'
        } • ${summary.agreedTotal.toLocaleString()}g)!`
      );
      return true;
    },
    [resolveIncomingLines, setOrders, activeActorRef, logActivity, showToast]
  );

  const addOrder = useCallback(
    ({
      customerName,
      itemId,
      itemName,
      agreedUnitPrice,
      qty = 1,
      notes = '',
      depositPaid = 0,
      targetOrderId = ''
    }) => {
      return addItemsToOrder({
        targetOrderId,
        customerName,
        items: [{ itemId, itemName, agreedUnitPrice, qty }],
        notes,
        depositPaid
      });
    },
    [addItemsToOrder]
  );

  const stepOrderLineQty = useCallback(
    (orderId, itemId, delta) => {
      setOrders((prev) =>
        prev
          .map((ord) => {
            if (ord.id !== orderId) return ord;
            const updated = getOrderItems(ord)
              .map((l) => (l.itemId === itemId ? { ...l, qty: l.qty + delta } : l))
              .filter((l) => l.qty > 0);
            if (updated.length === 0) return null;
            return { ...ord, ...summarizeOrderLines(updated) };
          })
          .filter(Boolean)
      );
    },
    [setOrders]
  );

  const updateOrderLinePrice = useCallback(
    (orderId, itemId, rawUnitPrice) => {
      const nextPrice = Math.max(0, Number(rawUnitPrice) || 0);
      setOrders((prev) =>
        prev.map((ord) => {
          if (ord.id !== orderId) return ord;
          const updated = getOrderItems(ord).map((l) =>
            l.itemId === itemId ? { ...l, agreedUnitPrice: nextPrice } : l
          );
          return { ...ord, ...summarizeOrderLines(updated) };
        })
      );
    },
    [setOrders]
  );

  const removeOrderLine = useCallback(
    (orderId, itemId) => {
      setOrders((prev) =>
        prev
          .map((ord) => {
            if (ord.id !== orderId) return ord;
            const remaining = getOrderItems(ord).filter((l) => l.itemId !== itemId);
            if (remaining.length === 0) return null;
            return { ...ord, ...summarizeOrderLines(remaining) };
          })
          .filter(Boolean)
      );
    },
    [setOrders]
  );

  const updateOrderStatus = useCallback(
    (orderId, nextStatus) => {
      const cleanStatus = normalizeOrderStatus(nextStatus);
      if (cleanStatus === 'completed') return;
      let customer = '';
      setOrders((prev) =>
        prev.map((ord) => {
          if (ord.id !== orderId) return ord;
          customer = ord.customerName || 'Patron';
          return { ...ord, status: cleanStatus };
        })
      );
      const label = ORDER_STATUS_META[cleanStatus]?.label || cleanStatus;
      if (customer) {
        logActivity?.('order', `Moved ${customer}'s order to ${label}`);
      }
      showToast(`Order marked as ${label}.`);
    },
    [setOrders, logActivity, showToast]
  );

  const assignOrderSmith = useCallback(
    (orderId, { userId = '', name = '' } = {}) => {
      const cleanUid = String(userId || '').trim();
      const cleanName = String(name || '').trim();
      let customer = '';
      setOrders((prev) =>
        prev.map((ord) => {
          if (ord.id !== orderId) return ord;
          customer = ord.customerName || 'Patron';
          const next = { ...ord };
          if (cleanName) {
            next.assignedToName = cleanName;
            if (cleanUid) next.assignedToUserId = cleanUid;
            else delete next.assignedToUserId;
          } else {
            delete next.assignedToName;
            delete next.assignedToUserId;
          }
          return next;
        })
      );
      if (cleanName) {
        logActivity?.('order', `${cleanName} claimed ${customer || 'patron'}'s order`);
        showToast(`Assigned order to ${cleanName}.`);
      } else {
        logActivity?.('order', `Unclaimed ${customer || 'patron'}'s order`);
        showToast('Order unassigned.');
      }
    },
    [setOrders, logActivity, showToast]
  );

  const updateOrderDeposit = useCallback(
    (orderId, rawDeposit) => {
      const cleanDeposit = Math.max(0, Math.round(Number(rawDeposit) || 0));
      setOrders((prev) =>
        prev.map((ord) => (ord.id === orderId ? { ...ord, depositPaid: cleanDeposit } : ord))
      );
    },
    [setOrders]
  );

  const completeOrder = useCallback(
    (ord) => {
      const orderLines = getOrderItems(ord);
      const actorMeta = resolveOrderActor(activeActorRef);
      const completedMeta = {};
      if (actorMeta.recordedByUserId) completedMeta.completedByUserId = actorMeta.recordedByUserId;
      if (actorMeta.recordedByName) completedMeta.completedByName = actorMeta.recordedByName;

      const saleActorMeta =
        actorMeta.recordedByUserId || actorMeta.recordedByName
          ? actorMeta
          : {
              ...(ord.recordedByUserId ? { recordedByUserId: ord.recordedByUserId } : {}),
              ...(ord.recordedByName ? { recordedByName: ord.recordedByName } : {})
            };

      const completedAtIso = new Date().toISOString();
      setOrders((prev) =>
        prev.map((o) =>
          o.id === ord.id
            ? { ...o, status: 'completed', completedAt: completedAtIso, ...completedMeta }
            : o
        )
      );

      const availableFinishedStockMap = {};
      enrichedCatalog.forEach((c) => {
        availableFinishedStockMap[c.id] = Math.max(0, Number(c.stock) || 0);
      });

      const stockDeductions = {};
      const materialDeductions = {};
      const todayStr = getLocalDateString(0);
      const newSaleRecords = [];

      orderLines.forEach((line, idx) => {
        const catItem = enrichedCatalog.find((c) => c.id === line.itemId);
        const unitSell = Number(line.agreedUnitPrice) || 0;
        const unitCost =
          Number(line.unitCost) > 0
            ? Number(line.unitCost)
            : Number(catItem?.materialCost) || 0;
        const qty = Math.max(1, Number(line.qty) || 1);
        const lineStockDeductions = {};
        const lineMaterialDeductions = {};

        if (catItem) {
          const availStock = availableFinishedStockMap[catItem.id] || 0;
          const fromStock = Math.min(availStock, qty);
          availableFinishedStockMap[catItem.id] = availStock - fromStock;
          const unitsToForge = qty - fromStock;

          if (fromStock > 0) {
            stockDeductions[catItem.id] = (stockDeductions[catItem.id] || 0) + fromStock;
            lineStockDeductions[catItem.id] = fromStock;
          }
          if (unitsToForge > 0 && catItem.totalMaterialsMap) {
            Object.entries(catItem.totalMaterialsMap).forEach(([matId, perUnit]) => {
              const amt = (Number(perUnit) || 0) * unitsToForge;
              if (amt <= 0) return;
              materialDeductions[matId] = (materialDeductions[matId] || 0) + amt;
              lineMaterialDeductions[matId] = (lineMaterialDeductions[matId] || 0) + amt;
            });
          }
        } else if (line.totalMaterialsMap) {
          Object.entries(line.totalMaterialsMap).forEach(([matId, perUnit]) => {
            const amt = (Number(perUnit) || 0) * qty;
            if (amt <= 0) return;
            materialDeductions[matId] = (materialDeductions[matId] || 0) + amt;
            lineMaterialDeductions[matId] = (lineMaterialDeductions[matId] || 0) + amt;
          });
        }

        newSaleRecords.push({
          id: `sale_${Date.now()}_${idx}_${Math.random().toString(36).slice(2, 5)}`,
          date: todayStr,
          createdAt: completedAtIso,
          itemId: line.itemId,
          itemName: line.itemName,
          category: line.category || 'Unsorted',
          subCategory: line.subCategory || '',
          qty,
          unitSell,
          unitCost,
          totalRevenue: Math.round(unitSell * qty),
          netProfit: Math.round((unitSell - unitCost) * qty),
          customer: ord.customerName || 'Commission Patron',
          ...(Object.keys(lineStockDeductions).length > 0
            ? { stockDeductions: lineStockDeductions }
            : {}),
          ...(Object.keys(lineMaterialDeductions).length > 0
            ? { materialDeductions: lineMaterialDeductions }
            : {}),
          ...saleActorMeta
        });
      });

      applySaleInventoryDeductions({ stockDeductions, materialDeductions });
      setSales((prev) => [...newSaleRecords, ...prev]);

      const grandTotal = newSaleRecords.reduce((s, r) => s + r.totalRevenue, 0);
      logActivity?.(
        'order',
        `Completed ${ord.customerName}'s order (+${grandTotal.toLocaleString()}g)`
      );
      showToast(
        `Completed ${ord.customerName}'s order (+${grandTotal.toLocaleString()}g) & updated vault stock!`
      );
    },
    [
      enrichedCatalog,
      setOrders,
      setSales,
      applySaleInventoryDeductions,
      activeActorRef,
      logActivity,
      showToast
    ]
  );

  const deleteOrder = useCallback(
    (orderId) => {
      setOrders((prev) => prev.filter((o) => o.id !== orderId));
    },
    [setOrders]
  );

  return {
    addOrder,
    addItemsToOrder,
    stepOrderLineQty,
    updateOrderLinePrice,
    removeOrderLine,
    updateOrderStatus,
    assignOrderSmith,
    updateOrderDeposit,
    completeOrder,
    deleteOrder
  };
}
