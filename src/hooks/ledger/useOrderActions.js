import { useCallback } from 'react';
import { getLocalDateString } from '../../utils/formatters';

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
  const agreedTotal = items.reduce((sum, l) => sum + l.agreedUnitPrice * l.qty, 0);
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
    const match = merged.find((m) => m.itemId && m.itemId === inc.itemId);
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
  showToast
}) {
  const resolveIncomingLines = useCallback(
    (rawItems) => {
      return (rawItems || [])
        .map((entry) => {
          const item =
            entry.item || enrichedCatalog.find((i) => i.id === entry.itemId);
          if (!item) return null;
          const qty = Math.max(1, Math.floor(Number(entry.qty) || 1));
          const agreedUnitPrice =
            entry.agreedUnitPrice !== undefined &&
            entry.agreedUnitPrice !== null &&
            Number.isFinite(Number(entry.agreedUnitPrice))
              ? Math.max(0, Number(entry.agreedUnitPrice))
              : Number(item.sellPrice) || 0;
          return {
            itemId: item.id,
            itemName: item.name,
            category: item.category || 'Unsorted',
            subCategory: item.subCategory || '',
            qty,
            agreedUnitPrice,
            unitCost: Number(item.materialCost) || 0,
            ...(item.totalMaterialsMap ? { totalMaterialsMap: item.totalMaterialsMap } : {})
          };
        })
        .filter(Boolean);
    },
    [enrichedCatalog]
  );

  const addItemsToOrder = useCallback(
    ({ targetOrderId = '', customerName = '', items = [], notes = '' }) => {
      const normalizedLines = resolveIncomingLines(items);
      if (normalizedLines.length === 0) return false;

      const cleanNotes = (notes || '').trim();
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
            return {
              ...ord,
              ...summary,
              notes: combinedNotes
            };
          })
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
      const newOrder = {
        id: `ord_${Date.now()}`,
        customerName: patron,
        ...summary,
        notes: cleanNotes,
        status: 'pending',
        date: getLocalDateString(0),
        ...actorMeta
      };

      setOrders((prev) => [newOrder, ...prev]);
      showToast(
        `Created order for ${patron} (${totalAddedUnits} ${
          totalAddedUnits === 1 ? 'item' : 'items'
        } • ${summary.agreedTotal.toLocaleString()}g)!`
      );
      return true;
    },
    [resolveIncomingLines, setOrders, activeActorRef, showToast]
  );

  const addOrder = useCallback(
    ({ customerName, itemId, qty = 1, notes = '', targetOrderId = '' }) => {
      return addItemsToOrder({
        targetOrderId,
        customerName,
        items: [{ itemId, qty }],
        notes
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

  const completeOrder = useCallback(
    (ord) => {
      const orderLines = getOrderItems(ord);
      const actorMeta = resolveOrderActor(activeActorRef);
      const completedMeta = {};
      if (actorMeta.recordedByUserId) completedMeta.completedByUserId = actorMeta.recordedByUserId;
      if (actorMeta.recordedByName) completedMeta.completedByName = actorMeta.recordedByName;

      const saleActorMeta = actorMeta.recordedByUserId || actorMeta.recordedByName
        ? actorMeta
        : {
            ...(ord.recordedByUserId ? { recordedByUserId: ord.recordedByUserId } : {}),
            ...(ord.recordedByName ? { recordedByName: ord.recordedByName } : {})
          };

      setOrders((prev) =>
        prev.map((o) =>
          o.id === ord.id ? { ...o, status: 'completed', ...completedMeta } : o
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
        const unitSell = Number(line.agreedUnitPrice) || 0;
        const unitCost = Number(line.unitCost) || 0;
        const qty = Math.max(1, Number(line.qty) || 1);

        const catItem = enrichedCatalog.find((c) => c.id === line.itemId);
        if (catItem) {
          const availStock = availableFinishedStockMap[catItem.id] || 0;
          const fromStock = Math.min(availStock, qty);
          availableFinishedStockMap[catItem.id] = availStock - fromStock;
          const unitsToForge = qty - fromStock;

          if (fromStock > 0) {
            stockDeductions[catItem.id] = (stockDeductions[catItem.id] || 0) + fromStock;
          }
          if (unitsToForge > 0 && catItem.totalMaterialsMap) {
            Object.entries(catItem.totalMaterialsMap).forEach(([matId, perUnit]) => {
              materialDeductions[matId] =
                (materialDeductions[matId] || 0) + (Number(perUnit) || 0) * unitsToForge;
            });
          }
        } else if (line.totalMaterialsMap) {
          Object.entries(line.totalMaterialsMap).forEach(([matId, perUnit]) => {
            materialDeductions[matId] =
              (materialDeductions[matId] || 0) + (Number(perUnit) || 0) * qty;
          });
        }

        newSaleRecords.push({
          id: `sale_${Date.now()}_${idx}_${Math.random().toString(36).slice(2, 5)}`,
          date: todayStr,
          itemId: line.itemId,
          itemName: line.itemName,
          category: line.category || 'Unsorted',
          subCategory: line.subCategory || '',
          qty,
          unitSell,
          unitCost,
          totalRevenue: unitSell * qty,
          netProfit: (unitSell - unitCost) * qty,
          customer: ord.customerName || 'Commission Patron',
          ...saleActorMeta
        });
      });

      applySaleInventoryDeductions({ stockDeductions, materialDeductions });
      setSales((prev) => [...newSaleRecords, ...prev]);

      const grandTotal = newSaleRecords.reduce((s, r) => s + r.totalRevenue, 0);
      showToast(
        `Completed ${ord.customerName}'s order (+${grandTotal.toLocaleString()}g) & updated vault stock!`
      );
    },
    [enrichedCatalog, setOrders, setSales, applySaleInventoryDeductions, activeActorRef, showToast]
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
    removeOrderLine,
    completeOrder,
    deleteOrder
  };
}
