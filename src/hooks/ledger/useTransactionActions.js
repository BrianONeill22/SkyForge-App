import { useCallback } from 'react';
import { getLocalDateString } from '../../utils/formatters';
import { inferDefaultMaterialCategory } from '../../utils/dwemerScrap';

function resolveActorMeta(explicitActor, activeActorRef) {
  const actor = explicitActor || activeActorRef?.current || null;
  if (!actor) return {};
  const userId = String(actor.userId || '').trim();
  const name = String(actor.name || '').trim();
  const meta = {};
  if (userId) meta.recordedByUserId = userId;
  if (name) meta.recordedByName = name;
  return meta;
}

export function useTransactionActions({
  materials,
  setMaterials,
  materialCategories,
  catalogItems,
  setCatalogItems,
  categories,
  setCategories,
  sales = [],
  setSales,
  purchases = [],
  setPurchases,
  applySaleInventoryDeductions,
  activeActorRef,
  logActivity,
  showToast
}) {
  const recordSaleLines = useCallback(
    ({ lines, customer, deductStock, deductMaterials, recordedBy }) => {
      if (!lines || lines.length === 0) {
        showToast('Select an item or add at least one item to the sale.', 'error');
        return false;
      }

      const nowMs = Date.now();
      const createdAtIso = new Date(nowMs).toISOString();
      const todayStr = getLocalDateString(0);
      const buyerName = (customer || '').trim() || 'Walk-in Traveler';
      const actorMeta = resolveActorMeta(recordedBy, activeActorRef);
      const newCatalogEntries = [];
      const stockDeductions = {};
      const materialDeductions = {};
      const newSaleRecords = [];

      const availableFinishedStockMap = {};
      catalogItems.forEach((c) => {
        availableFinishedStockMap[c.id] = Math.max(0, Number(c.stock) || 0);
      });

      lines.forEach((line, idx) => {
        const qty = Math.max(1, Number(line.qty) || 1);
        const totalRevenue =
          line.totalRevenue !== undefined && line.totalRevenue !== null
            ? Math.max(0, Math.round(Number(line.totalRevenue) || 0))
            : Math.round((Number(line.unitSell) || 0) * qty);
        const unitSell =
          line.totalRevenue !== undefined && line.totalRevenue !== null
            ? Math.round((totalRevenue / qty) * 100) / 100
            : Math.max(0, Number(line.unitSell) || 0);
        const unitCost = Math.max(0, Number(line.unitCost) || 0);
        const netProfit = Math.round(totalRevenue - unitCost * qty);
        let resolvedItemId = line.itemId;
        let unitsToForgeFromMaterials = qty;
        const lineStockDeductions = {};
        const lineMaterialDeductions = {};

        if (line.mode === 'custom') {
          const newCatId = `cat_${nowMs}_${idx}`;
          resolvedItemId = line.saveToRecipes ? newCatId : `custom_${nowMs}_${idx}`;
          if (line.saveToRecipes) {
            newCatalogEntries.push({
              id: newCatId,
              name: line.itemName,
              category: line.category || 'Unsorted',
              subCategory: line.subCategory || '',
              description: 'Forged & logged directly from a custom sale.',
              stock: 0,
              customPrice: line.hasOverride ? line.unitSell : 0,
              useCustomPrice: Boolean(line.hasOverride),
              recipe: line.recipe || [],
              bundleItems: []
            });
          }
          if (deductMaterials && Array.isArray(line.recipe)) {
            line.recipe.forEach((req) => {
              if (!req.materialId) return;
              const amt = (Number(req.qty) || 0) * line.qty;
              if (amt <= 0) return;
              materialDeductions[req.materialId] = (materialDeductions[req.materialId] || 0) + amt;
              lineMaterialDeductions[req.materialId] =
                (lineMaterialDeductions[req.materialId] || 0) + amt;
            });
          }
        } else if (line.itemId) {
          if (deductStock) {
            const avail = availableFinishedStockMap[line.itemId] || 0;
            const usedFromStock = Math.min(avail, line.qty);
            availableFinishedStockMap[line.itemId] = avail - usedFromStock;
            if (usedFromStock > 0) {
              stockDeductions[line.itemId] = (stockDeductions[line.itemId] || 0) + usedFromStock;
              lineStockDeductions[line.itemId] = usedFromStock;
            }
            unitsToForgeFromMaterials = line.qty - usedFromStock;
          }
          if (deductMaterials && unitsToForgeFromMaterials > 0 && line.totalMaterialsMap) {
            Object.entries(line.totalMaterialsMap).forEach(([matId, perUnitQty]) => {
              const amt = (Number(perUnitQty) || 0) * unitsToForgeFromMaterials;
              if (amt <= 0) return;
              materialDeductions[matId] = (materialDeductions[matId] || 0) + amt;
              lineMaterialDeductions[matId] = (lineMaterialDeductions[matId] || 0) + amt;
            });
          }
        }

        newSaleRecords.push({
          id: `sale_${nowMs}_${idx}_${Math.random().toString(36).slice(2, 5)}`,
          date: todayStr,
          createdAt: createdAtIso,
          itemId: resolvedItemId,
          itemName: line.itemName,
          category: line.category || 'Unsorted',
          subCategory: line.subCategory || '',
          qty,
          unitSell,
          unitCost,
          totalRevenue,
          netProfit,
          customer: buyerName,
          ...(Object.keys(lineStockDeductions).length > 0
            ? { stockDeductions: lineStockDeductions }
            : {}),
          ...(Object.keys(lineMaterialDeductions).length > 0
            ? { materialDeductions: lineMaterialDeductions }
            : {}),
          ...actorMeta
        });
      });

      setSales((prev) => [...newSaleRecords, ...prev]);
      const deductedMaterials = applySaleInventoryDeductions({
        stockDeductions,
        materialDeductions,
        newCatalogEntries
      });

      const grandRev = newSaleRecords.reduce((s, r) => s + r.totalRevenue, 0);
      const insertedIds = new Set(newSaleRecords.map((r) => r.id));

      logActivity?.(
        'sale',
        `Logged sale to ${buyerName}: ${newSaleRecords
          .map((r) => `${r.qty}× ${r.itemName}`)
          .slice(0, 3)
          .join(', ')}${newSaleRecords.length > 3 ? ` +${newSaleRecords.length - 3} more` : ''} (+${grandRev.toLocaleString()}g)`
      );

      const undoSale = () => {
        setSales((prev) => prev.filter((s) => !insertedIds.has(s.id)));
        if (Object.keys(stockDeductions).length > 0) {
          setCatalogItems((prev) =>
            prev.map((c) =>
              stockDeductions[c.id]
                ? { ...c, stock: (Number(c.stock) || 0) + stockDeductions[c.id] }
                : c
            )
          );
        }
        if (Object.keys(materialDeductions).length > 0) {
          setMaterials((prev) =>
            prev.map((m) =>
              materialDeductions[m.id]
                ? { ...m, stock: (Number(m.stock) || 0) + materialDeductions[m.id] }
                : m
            )
          );
        }
        logActivity?.('undo', `Undid sale to ${buyerName} (+${grandRev.toLocaleString()}g) & restored inventory`);
        showToast('Undid sale & restored inventory!');
      };

      showToast(
        `Logged ${newSaleRecords.length} sale ${newSaleRecords.length === 1 ? 'item' : 'items'} (+${grandRev.toLocaleString()}g)${
          deductedMaterials ? ' & deducted vault materials!' : '!'
        }`,
        'success',
        { action: { label: 'Undo', onClick: undoSale } }
      );
      return true;
    },
    [
      catalogItems,
      setCatalogItems,
      setMaterials,
      setSales,
      applySaleInventoryDeductions,
      activeActorRef,
      logActivity,
      showToast
    ]
  );

  const updateSale = useCallback(
    (editedSale) => {
      const qty = Math.max(1, Number(editedSale.qty) || 1);
      const hasExplicitTotal =
        editedSale.totalRevenue !== undefined &&
        editedSale.totalRevenue !== null &&
        editedSale.totalRevenue !== '';
      const totalRevenue = hasExplicitTotal
        ? Math.max(0, Math.round(Number(editedSale.totalRevenue) || 0))
        : Math.round(Math.max(0, Number(editedSale.unitSell) || 0) * qty);
      const unitSell = hasExplicitTotal
        ? Math.round((totalRevenue / qty) * 100) / 100
        : Math.max(0, Number(editedSale.unitSell) || 0);
      const unitCost = Math.max(0, Number(editedSale.unitCost) || 0);
      const netProfit = Math.round(totalRevenue - unitCost * qty);
      const hasActorField =
        Object.prototype.hasOwnProperty.call(editedSale, 'recordedByUserId') ||
        Object.prototype.hasOwnProperty.call(editedSale, 'recordedByName');

      setSales((prev) =>
        prev.map((s) => {
          if (s.id !== editedSale.id) return s;
          const next = {
            ...s,
            itemName: editedSale.itemName?.trim() || s.itemName,
            qty,
            unitSell,
            unitCost,
            totalRevenue,
            netProfit,
            customer: editedSale.customer?.trim() || 'Walk-in Traveler',
            date: editedSale.date || s.date
          };
          if (hasActorField) {
            const nextUid = String(editedSale.recordedByUserId || '').trim();
            const nextUname = String(editedSale.recordedByName || '').trim();
            if (nextUid) next.recordedByUserId = nextUid;
            else delete next.recordedByUserId;
            if (nextUname) next.recordedByName = nextUname;
            else delete next.recordedByName;
          }
          return next;
        })
      );
      showToast('Updated sale record!');
    },
    [setSales, showToast]
  );

  const deleteSale = useCallback(
    (saleId, { restoreInventory = false } = {}) => {
      const target = sales.find((s) => s.id === saleId);
      setSales((prev) => prev.filter((s) => s.id !== saleId));

      let restoredAny = false;
      if (restoreInventory && target) {
        const stockToRestore =
          target.stockDeductions && Object.keys(target.stockDeductions).length > 0
            ? target.stockDeductions
            : !target.materialDeductions &&
              target.itemId &&
              catalogItems.some((c) => c.id === target.itemId)
            ? { [target.itemId]: Math.max(1, Number(target.qty) || 1) }
            : {};

        const matsToRestore =
          target.materialDeductions && Object.keys(target.materialDeductions).length > 0
            ? target.materialDeductions
            : {};

        if (Object.keys(stockToRestore).length > 0) {
          restoredAny = true;
          setCatalogItems((prev) =>
            prev.map((c) =>
              stockToRestore[c.id]
                ? { ...c, stock: (Number(c.stock) || 0) + stockToRestore[c.id] }
                : c
            )
          );
        }
        if (Object.keys(matsToRestore).length > 0) {
          restoredAny = true;
          setMaterials((prev) =>
            prev.map((m) =>
              matsToRestore[m.id]
                ? { ...m, stock: (Number(m.stock) || 0) + matsToRestore[m.id] }
                : m
            )
          );
        }
      }

      if (target) {
        logActivity?.(
          'void',
          `${restoreInventory ? 'Voided sale & restored stock' : 'Removed sale'}: ${target.qty}× ${target.itemName} (${target.customer || 'Patron'})`
        );
      }

      showToast(
        restoreInventory && restoredAny
          ? 'Voided sale & restored deducted stock/materials.'
          : 'Removed sale entry.'
      );
    },
    [sales, catalogItems, setSales, setCatalogItems, setMaterials, logActivity, showToast]
  );

  const recordPurchaseLines = useCallback(
    ({ lines, supplier: rawSupplier, updateUnitCost, recordedBy }) => {
      if (!lines || lines.length === 0) {
        showToast('Select or enter at least one item to purchase.', 'error');
        return false;
      }

      const nowMs = Date.now();
      const createdAtIso = new Date(nowMs).toISOString();
      const todayStr = getLocalDateString(0);
      const supplier = (rawSupplier || '').trim() || 'Traveling Merchant';
      const actorMeta = resolveActorMeta(recordedBy, activeActorRef);
      let nextMats = [...materials];
      let nextCats = [...catalogItems];
      let matsChanged = false;
      let needsUnsorted = false;
      const newPurchaseRecords = [];
      const addedMatStock = {};
      const addedCatStock = {};

      lines.forEach((line, idx) => {
        const totalCost =
          line.totalCost !== undefined && line.totalCost !== null
            ? Math.max(0, Math.round(Number(line.totalCost) || 0))
            : Math.round(line.qty * line.unitCost);
        let resolvedTargetId = line.targetId || '';
        let resolvedTargetKind = line.kind || (line.dest === 'material' ? 'mat' : 'cat');

        if (line.targetType === 'existing') {
          if (line.kind === 'mat') {
            matsChanged = true;
            addedMatStock[line.targetId] = (addedMatStock[line.targetId] || 0) + line.qty;
            nextMats = nextMats.map((m) => {
              if (m.id !== line.targetId) return m;
              const nextPrice =
                updateUnitCost && !line.isAutoSmeltedCost && !line.isAutoDwemerPrice
                  ? line.unitCost
                  : m.buyPrice;
              return {
                ...m,
                stock: (Number(m.stock) || 0) + line.qty,
                buyPrice: nextPrice
              };
            });
          } else {
            addedCatStock[line.targetId] = (addedCatStock[line.targetId] || 0) + line.qty;
            nextCats = nextCats.map((c) =>
              c.id === line.targetId
                ? {
                    ...c,
                    stock: (Number(c.stock) || 0) + line.qty
                  }
                : c
            );
          }
        } else if (line.dest === 'material') {
          matsChanged = true;
          resolvedTargetId = `mat_${nowMs}_${idx}`;
          resolvedTargetKind = 'mat';
          addedMatStock[resolvedTargetId] = line.qty;
          nextMats.push({
            id: resolvedTargetId,
            name: line.itemName,
            category: inferDefaultMaterialCategory(line.itemName, materialCategories),
            buyPrice: line.unitCost,
            stock: line.qty,
            lowThreshold: 5
          });
        } else {
          needsUnsorted = true;
          resolvedTargetId = `cat_${nowMs}_${idx}`;
          resolvedTargetKind = 'cat';
          addedCatStock[resolvedTargetId] = line.qty;
          nextCats.push({
            id: resolvedTargetId,
            name: line.itemName,
            category: 'Unsorted',
            subCategory: 'General',
            description: `Purchased from ${supplier}.`,
            stock: line.qty,
            customPrice: line.unitCost,
            useCustomPrice: line.unitCost > 0,
            recipe: [],
            bundleItems: []
          });
        }

        newPurchaseRecords.push({
          id: `pur_${nowMs}_${idx}_${Math.random().toString(36).slice(2, 5)}`,
          date: todayStr,
          createdAt: createdAtIso,
          itemName: line.itemName,
          kind: line.displayKind,
          qty: line.qty,
          unitCost: line.unitCost,
          totalCost,
          supplier,
          targetId: resolvedTargetId,
          targetKind: resolvedTargetKind,
          ...actorMeta
        });
      });

      if (matsChanged) {
        setMaterials(nextMats);
      }
      if (needsUnsorted && !categories.includes('Unsorted')) {
        setCategories((prev) => [...prev, 'Unsorted']);
      }
      setCatalogItems(nextCats);
      setPurchases((prev) => [...newPurchaseRecords, ...prev]);

      const grandSpent = newPurchaseRecords.reduce((s, r) => s + r.totalCost, 0);
      const insertedIds = new Set(newPurchaseRecords.map((r) => r.id));

      logActivity?.(
        'purchase',
        `Purchased from ${supplier}: ${newPurchaseRecords
          .map((r) => `${r.qty}× ${r.itemName}`)
          .slice(0, 3)
          .join(', ')}${newPurchaseRecords.length > 3 ? ` +${newPurchaseRecords.length - 3} more` : ''} (-${grandSpent.toLocaleString()}g)`
      );

      const undoPurchase = () => {
        setPurchases((prev) => prev.filter((p) => !insertedIds.has(p.id)));
        if (Object.keys(addedMatStock).length > 0) {
          setMaterials((prev) =>
            prev.map((m) =>
              addedMatStock[m.id]
                ? { ...m, stock: Math.max(0, (Number(m.stock) || 0) - addedMatStock[m.id]) }
                : m
            )
          );
        }
        if (Object.keys(addedCatStock).length > 0) {
          setCatalogItems((prev) =>
            prev.map((c) =>
              addedCatStock[c.id]
                ? { ...c, stock: Math.max(0, (Number(c.stock) || 0) - addedCatStock[c.id]) }
                : c
            )
          );
        }
        logActivity?.('undo', `Undid purchase from ${supplier} (-${grandSpent.toLocaleString()}g)`);
        showToast('Undid purchase & removed added stock!');
      };

      showToast(
        `Logged ${newPurchaseRecords.length} purchased ${
          newPurchaseRecords.length === 1 ? 'item' : 'items'
        } (-${grandSpent.toLocaleString()}g)!`,
        'success',
        { action: { label: 'Undo', onClick: undoPurchase } }
      );
      return true;
    },
    [
      materials,
      catalogItems,
      materialCategories,
      categories,
      setMaterials,
      setCategories,
      setCatalogItems,
      setPurchases,
      activeActorRef,
      logActivity,
      showToast
    ]
  );

  const updatePurchase = useCallback(
    (editedPurchase) => {
      const qty = Math.max(1, Number(editedPurchase.qty) || 1);
      const unitCost = Math.max(0, Number(editedPurchase.unitCost) || 0);
      const totalCost = Math.round(unitCost * qty);
      const hasActorField =
        Object.prototype.hasOwnProperty.call(editedPurchase, 'recordedByUserId') ||
        Object.prototype.hasOwnProperty.call(editedPurchase, 'recordedByName');

      setPurchases((prev) =>
        prev.map((p) => {
          if (p.id !== editedPurchase.id) return p;
          const next = {
            ...p,
            itemName: editedPurchase.itemName?.trim() || p.itemName,
            qty,
            unitCost,
            totalCost,
            supplier: editedPurchase.supplier?.trim() || 'Traveling Merchant',
            date: editedPurchase.date || p.date
          };
          if (hasActorField) {
            const nextUid = String(editedPurchase.recordedByUserId || '').trim();
            const nextUname = String(editedPurchase.recordedByName || '').trim();
            if (nextUid) next.recordedByUserId = nextUid;
            else delete next.recordedByUserId;
            if (nextUname) next.recordedByName = nextUname;
            else delete next.recordedByName;
          }
          return next;
        })
      );
      showToast('Updated purchase record!');
    },
    [setPurchases, showToast]
  );

  const deletePurchase = useCallback(
    (purchaseId, { revertInventory = false } = {}) => {
      const target = purchases.find((p) => p.id === purchaseId);
      setPurchases((prev) => prev.filter((p) => p.id !== purchaseId));

      let revertedAny = false;
      if (revertInventory && target) {
        const qty = Math.max(1, Number(target.qty) || 1);
        const targetId = target.targetId || '';
        const targetKind = target.targetKind || '';
        const normName = String(target.itemName || '').trim().toLowerCase();

        if (targetKind === 'mat' || (!targetKind && target.kind !== 'Armory Ware')) {
          const matchedMat = targetId
            ? materials.find((m) => m.id === targetId)
            : materials.find((m) => m.name.trim().toLowerCase() === normName);
          if (matchedMat) {
            revertedAny = true;
            setMaterials((prev) =>
              prev.map((m) =>
                m.id === matchedMat.id
                  ? { ...m, stock: Math.max(0, (Number(m.stock) || 0) - qty) }
                  : m
              )
            );
          }
        } else {
          const matchedCat = targetId
            ? catalogItems.find((c) => c.id === targetId)
            : catalogItems.find((c) => c.name.trim().toLowerCase() === normName);
          if (matchedCat) {
            revertedAny = true;
            setCatalogItems((prev) =>
              prev.map((c) =>
                c.id === matchedCat.id
                  ? { ...c, stock: Math.max(0, (Number(c.stock) || 0) - qty) }
                  : c
              )
            );
          }
        }
      }

      if (target) {
        logActivity?.(
          'void',
          `${revertInventory ? 'Voided purchase & reverted stock' : 'Removed purchase'}: ${target.qty}× ${target.itemName} (${target.supplier || 'Supplier'})`
        );
      }

      showToast(
        revertInventory && revertedAny
          ? 'Voided purchase & removed added stock.'
          : 'Removed purchase entry.'
      );
    },
    [purchases, materials, catalogItems, setPurchases, setMaterials, setCatalogItems, logActivity, showToast]
  );

  return {
    recordSaleLines,
    updateSale,
    deleteSale,
    recordPurchaseLines,
    updatePurchase,
    deletePurchase
  };
}
