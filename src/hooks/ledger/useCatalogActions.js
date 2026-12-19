import { useCallback } from 'react';
import {
  extractArmorPieceInfo,
  syncAutoArmorSets,
  removeCatalogItemAndCleanSets
} from '../../utils/armorSets';

function inferCategoryAndTier(name) {
  const lower = String(name || '').toLowerCase();

  let category = 'Unsorted';
  let packSize = 1;
  if (/\b(ingot|refined malachite|refined moonstone|leather strips?)\b/.test(lower)) {
    category = 'Ingots & Materials';
  } else if (/\b(arrows?|bolts?|quarrels?|ammo|ammunition|darts?)\b/.test(lower)) {
    category = 'Ammo';
    packSize = 24;
  } else if (
    /\b(armor|cuirass|helmet|helm|gauntlets?|boots?|greaves|bracers?|shield|plate|mail|pauldron|hood|gloves?)\b/.test(
      lower
    )
  ) {
    category = 'Armor';
  } else if (
    /\b(sword|greatsword|dagger|axe|war axe|battleaxe|mace|warhammer|hammer|bow|crossbow|spear|halberd|katana|blade|claymore|glaive|scimitar|club|staff)\b/.test(
      lower
    )
  ) {
    category = 'Weapons';
  }

  const tierMatchers = [
    ['Dragonbone', /\bdragonbone\b/],
    ['Dragonscale', /\bdragonscale\b/],
    ['Daedric', /\bdaedric\b/],
    ['Ebony', /\bebony\b/],
    ['Stalhrim', /\bstalhrim\b/],
    ['Glass', /\b(glass|malachite)\b/],
    ['Elven', /\b(elven|moonstone)\b/],
    ['Orichalcum', /\b(orcish|orichalcum)\b/],
    ['Dwarven', /\b(dwarven|dwemer)\b/],
    ['Scaled', /\bscaled\b/],
    ['Steel', /\bsteel\b/],
    ['Iron', /\biron\b/],
    ['Leather', /\bleather\b/],
    ['Hide', /\b(hide|fur|studded)\b/]
  ];

  let subCategory = category === 'Ingots & Materials' ? 'Smelted Ingots' : '';
  if (!subCategory) {
    for (const [label, regex] of tierMatchers) {
      if (regex.test(lower)) {
        subCategory = label;
        break;
      }
    }
  }

  return { category, subCategory, packSize };
}

export function useCatalogActions({ setCatalogItems, setSubCategories, logActivity, showToast }) {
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
      packSize = 1,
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
        packSize: Math.max(1, Math.floor(Number(packSize) || 1)),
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
      logActivity?.('catalog', `Added catalog item "${created.name}"`);
      showToast(`Added "${created.name}" to catalog${setFeedback || '!'}`);
      return true;
    },
    [setCatalogItems, logActivity, showToast]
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
        packSize: Math.max(1, Math.floor(Number(editedItem.packSize) || 1)),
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

  const batchUpsertScannedRecipes = useCallback(
    (entries = []) => {
      const valid = (entries || [])
        .map((e) => ({
          name: String(e.name || '').trim(),
          recipe: Array.isArray(e.recipe)
            ? e.recipe
                .map((r) => ({
                  materialId: r.materialId,
                  qty: Math.max(1, Math.floor(Number(r.qty) || 1))
                }))
                .filter((r) => r.materialId)
            : [],
          updateExistingId: e.updateExistingId || ''
        }))
        .filter((e) => e.name);

      if (valid.length === 0) {
        showToast('Select at least one recipe to save.', 'error');
        return false;
      }

      let addedCount = 0;
      let updatedCount = 0;
      const now = Date.now();

      setCatalogItems((prev) => {
        let next = [...prev];
        const armorKeys = new Set();

        valid.forEach((entry, idx) => {
          const matchIdx = entry.updateExistingId
            ? next.findIndex((c) => c.id === entry.updateExistingId)
            : -1;

          if (matchIdx >= 0) {
            next[matchIdx] = {
              ...next[matchIdx],
              name: entry.name,
              recipe: entry.recipe
            };
            updatedCount += 1;
            const info = extractArmorPieceInfo(next[matchIdx]);
            if (info) armorKeys.add(info.key);
          } else {
            const { category, subCategory, packSize } = inferCategoryAndTier(entry.name);
            const created = {
              id: `cat_${now}_${idx}`,
              name: entry.name,
              category,
              subCategory,
              description: '',
              packSize,
              stock: 0,
              customPrice: 0,
              useCustomPrice: false,
              recipe: entry.recipe,
              bundleItems: []
            };
            next.push(created);
            addedCount += 1;
            const info = extractArmorPieceInfo(created);
            if (info) armorKeys.add(info.key);
          }
        });

        if (armorKeys.size === 0) return next;
        return syncAutoArmorSets(next, { onlyKeys: Array.from(armorKeys) }).items;
      });

      const parts = [];
      if (addedCount > 0) parts.push(`${addedCount} added`);
      if (updatedCount > 0) parts.push(`${updatedCount} updated`);
      showToast(`Saved ${valid.length} ${valid.length === 1 ? 'recipe' : 'recipes'} (${parts.join(', ')})!`);
      return true;
    },
    [setCatalogItems, showToast]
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
    updateIngotSmeltRecipe,
    batchUpsertScannedRecipes
  };
}
