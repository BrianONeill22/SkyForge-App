import { useCallback } from 'react';
import {
  extractArmorPieceInfo,
  syncAutoArmorSets,
  removeCatalogItemAndCleanSets
} from '../../utils/armorSets';

export function useCatalogActions({ setCatalogItems, setSubCategories, showToast }) {
  const quickChangeItemSubCategory = useCallback(
    (itemId, nextSubCat) => {
      setCatalogItems((prev) =>
        prev.map((c) => (c.id === itemId ? { ...c, subCategory: nextSubCat } : c))
      );
      showToast(`Updated type to ${nextSubCat || 'None'}.`);
    },
    [setCatalogItems, showToast]
  );

  const adjustCatalogStock = useCallback(
    (itemId, delta) => {
      setCatalogItems((prev) =>
        prev.map((c) =>
          c.id === itemId ? { ...c, stock: Math.max(0, (Number(c.stock) || 0) + delta) } : c
        )
      );
    },
    [setCatalogItems]
  );

  const setCatalogStockDirect = useCallback(
    (itemId, rawVal) => {
      const val = Math.max(0, Math.floor(Number(rawVal) || 0));
      setCatalogItems((prev) =>
        prev.map((c) => (c.id === itemId ? { ...c, stock: val } : c))
      );
    },
    [setCatalogItems]
  );

  const addSubTier = useCallback(
    (categoryName, rawTier) => {
      const trimmed = rawTier.trim();
      if (!trimmed || categoryName === 'All') return false;
      setSubCategories((prev) => {
        const existing = prev[categoryName] || [];
        if (existing.includes(trimmed)) return prev;
        return { ...prev, [categoryName]: [...existing, trimmed] };
      });
      showToast(`Added "${trimmed}" tier to ${categoryName}`);
      return true;
    },
    [setSubCategories, showToast]
  );

  const removeSubTier = useCallback(
    (categoryName, tierName) => {
      setSubCategories((prev) => ({
        ...prev,
        [categoryName]: (prev[categoryName] || []).filter((t) => t !== tierName)
      }));
      showToast(`Removed tier "${tierName}"`);
    },
    [setSubCategories, showToast]
  );

  const createCatalogItem = useCallback(
    ({
      name,
      category,
      subCategory,
      description,
      recipe,
      bundleItems,
      customPrice = 0,
      useCustomPrice = false
    }) => {
      const trimmedName = name.trim();
      if (!trimmedName) {
        showToast('Please enter an item or armor set name first.', 'error');
        return false;
      }
      const created = {
        id: `cat_${Date.now()}`,
        name: trimmedName,
        category,
        subCategory: subCategory || '',
        description:
          description.trim() ||
          (bundleItems.length > 0
            ? `Complete set (${bundleItems.length} pieces) forged at the Skyforge.`
            : 'Hand-forged at the Skyforge.'),
        stock: 0,
        customPrice: useCustomPrice ? Math.max(0, Math.round(Number(customPrice) || 0)) : 0,
        useCustomPrice: Boolean(useCustomPrice),
        recipe: [...recipe],
        bundleItems: [...bundleItems]
      };
      const pieceInfo = extractArmorPieceInfo(created);
      let setFeedback = '';
      setCatalogItems((prev) => {
        const next = [...prev, created];
        if (!pieceInfo) return next;
        const synced = syncAutoArmorSets(next, { onlyKeys: [pieceInfo.key] });
        if (synced.createdSets.length > 0) {
          setFeedback = ` + auto-created ${synced.createdSets[0].name}!`;
        } else if (synced.updatedSets.length > 0) {
          setFeedback = ` + updated ${synced.updatedSets[0].name} (${synced.updatedSets[0].bundleItems.length} pcs)!`;
        }
        return synced.items;
      });
      showToast(`Added "${created.name}" to catalog${setFeedback || '!'}`);
      return true;
    },
    [setCatalogItems, showToast]
  );

  const setCatalogManualPrice = useCallback(
    (itemId, rawPrice) => {
      const val = Math.max(0, Math.round(Number(rawPrice) || 0));
      setCatalogItems((prev) =>
        prev.map((c) =>
          c.id === itemId ? { ...c, customPrice: val, useCustomPrice: true } : c
        )
      );
    },
    [setCatalogItems]
  );

  const resetCatalogAutoPrice = useCallback(
    (itemId) => {
      setCatalogItems((prev) =>
        prev.map((c) => (c.id === itemId ? { ...c, useCustomPrice: false } : c))
      );
      showToast('Reset item back to auto-calculated margin price.');
    },
    [setCatalogItems, showToast]
  );

  const updateCatalogItem = useCallback(
    (editedItem) => {
      const cleaned = {
        ...editedItem,
        id: editedItem.id,
        name: String(editedItem.name || 'Unnamed Item'),
        category: String(editedItem.category || 'Unsorted'),
        subCategory: String(editedItem.subCategory || ''),
        description: String(editedItem.description || ''),
        stock: Math.max(0, Number(editedItem.stock) || 0),
        customPrice: Math.max(0, Number(editedItem.customPrice) || 0),
        useCustomPrice: Boolean(editedItem.useCustomPrice),
        recipe: Array.isArray(editedItem.recipe) ? editedItem.recipe : [],
        bundleItems: Array.isArray(editedItem.bundleItems) ? editedItem.bundleItems : []
      };
      setCatalogItems((prev) => {
        const oldItem = prev.find((c) => c.id === cleaned.id);
        const next = prev.map((c) => (c.id === cleaned.id ? cleaned : c));
        const keysToSync = [];
        const oldInfo = extractArmorPieceInfo(oldItem);
        const newInfo = extractArmorPieceInfo(cleaned);
        if (oldInfo) keysToSync.push(oldInfo.key);
        if (newInfo) keysToSync.push(newInfo.key);
        if (keysToSync.length === 0) return next;
        return syncAutoArmorSets(next, { onlyKeys: keysToSync }).items;
      });
      showToast('Saved item changes.');
    },
    [setCatalogItems, showToast]
  );

  const deleteCatalogItem = useCallback(
    (itemId) => {
      setCatalogItems((prev) => removeCatalogItemAndCleanSets(prev, itemId));
    },
    [setCatalogItems]
  );

  const updateIngotSmeltRecipe = useCallback(
    (targetIngot, recipeUpdater) => {
      setCatalogItems((prev) => {
        const exists = prev.some((c) => c.id === targetIngot.id);
        if (exists) {
          return prev.map((c) => {
            if (c.id !== targetIngot.id) return c;
            const baseRecipe =
              Array.isArray(c.recipe) && c.recipe.length > 0 ? c.recipe : targetIngot.recipe || [];
            return { ...c, recipe: recipeUpdater(baseRecipe) };
          });
        }
        const { _isVirtual, ...cleanTarget } = targetIngot;
        return [
          ...prev,
          {
            ...cleanTarget,
            recipe: recipeUpdater(targetIngot.recipe || [])
          }
        ];
      });
    },
    [setCatalogItems]
  );

  return {
    quickChangeItemSubCategory,
    adjustCatalogStock,
    setCatalogStockDirect,
    addSubTier,
    removeSubTier,
    createCatalogItem,
    setCatalogManualPrice,
    resetCatalogAutoPrice,
    updateCatalogItem,
    deleteCatalogItem,
    updateIngotSmeltRecipe
  };
}
