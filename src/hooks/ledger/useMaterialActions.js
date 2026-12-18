import { useCallback } from 'react';
import { INITIAL_MATERIALS } from '../../data/seedData';
import { compareMaterialsInCategory, findSmeltRecipeForMaterial } from '../../utils/pricing';
import {
  getDwemerScrapConversion,
  isDwarvenIngotMaterial
} from '../../utils/dwemerScrap';

export function useMaterialActions({
  materials,
  setMaterials,
  materialCategories,
  setMaterialCategories,
  catalogItems,
  setCatalogItems,
  smeltableVaultIngots,
  showToast
}) {
  const recalculateIngotCosts = useCallback(() => {
    let updatedCount = 0;
    setMaterials((prev) =>
      prev.map((mat) => {
        const smeltRecipe = findSmeltRecipeForMaterial(mat, catalogItems, prev);
        if (!smeltRecipe) return mat;
        const newCost = smeltRecipe.reduce((sum, req) => {
          const ing = prev.find((m) => m.id === req.materialId);
          return sum + (ing ? (Number(ing.buyPrice) || 0) * req.qty : 0);
        }, 0);
        updatedCount += 1;
        return { ...mat, buyPrice: newCost };
      })
    );
    showToast(`Synced ${updatedCount} smelted ingot costs from your Ore & Fuel buy prices!`);
  }, [catalogItems, setMaterials, showToast]);

  const smeltBatch = useCallback(
    (ingotId, rawQty) => {
      const targetIngot = smeltableVaultIngots.find((m) => m.id === ingotId);
      if (!targetIngot) {
        showToast('Select a valid ingot to smelt.', 'error');
        return false;
      }
      const barsCount = Math.max(1, Math.floor(Number(rawQty) || 1));
      const recipe = targetIngot.smeltRecipe || [];

      const shortages = recipe
        .map((req) => {
          const currentMat = materials.find((m) => m.id === req.materialId);
          const needed = req.qty * barsCount;
          const available = Number(currentMat?.stock) || 0;
          if (available < needed) {
            return `${currentMat?.name || req.materialId} (need ${needed}, have ${available})`;
          }
          return null;
        })
        .filter(Boolean);

      if (shortages.length > 0) {
        showToast(`Not enough ore/fuel in vault: ${shortages.join(', ')}`, 'error');
        return false;
      }

      const deductions = {};
      recipe.forEach((req) => {
        deductions[req.materialId] = (deductions[req.materialId] || 0) + req.qty * barsCount;
      });

      setMaterials((prev) =>
        prev.map((m) => {
          let nextStock = Number(m.stock) || 0;
          if (deductions[m.id]) {
            nextStock = Math.max(0, nextStock - deductions[m.id]);
          }
          if (m.id === targetIngot.id) {
            nextStock += barsCount;
          }
          return { ...m, stock: nextStock };
        })
      );

      showToast(`Smelted ${barsCount}x ${targetIngot.name} & deducted ores/fuel!`);
      return true;
    },
    [smeltableVaultIngots, materials, setMaterials, showToast]
  );

  const smeltDwemerScrap = useCallback(
    (scrapMatId, rawBatches = 1) => {
      const scrapMat = materials.find((m) => m.id === scrapMatId);
      const conversion = getDwemerScrapConversion(scrapMat);
      if (!scrapMat || !conversion) {
        showToast('Select a valid Dwemer scrap item to smelt.', 'error');
        return false;
      }

      const dwarvenIngot = materials.find((m) => isDwarvenIngotMaterial(m));
      if (!dwarvenIngot) {
        showToast('Dwarven Metal Ingot was not found in the Vault.', 'error');
        return false;
      }

      const batches = Math.max(1, Math.floor(Number(rawBatches) || 1));
      const scrapNeeded = conversion.scrapQty * batches;
      const ingotsProduced = conversion.ingotYield * batches;
      const available = Number(scrapMat.stock) || 0;

      if (available < scrapNeeded) {
        showToast(
          `Not enough ${scrapMat.name} in vault (need ${scrapNeeded}, have ${available}).`,
          'error'
        );
        return false;
      }

      setMaterials((prev) =>
        prev.map((m) => {
          if (m.id === scrapMat.id) {
            return { ...m, stock: Math.max(0, (Number(m.stock) || 0) - scrapNeeded) };
          }
          if (m.id === dwarvenIngot.id) {
            return { ...m, stock: Math.max(0, (Number(m.stock) || 0) + ingotsProduced) };
          }
          return m;
        })
      );

      showToast(
        `Smelted ${scrapNeeded}x ${scrapMat.name} → +${ingotsProduced} ${dwarvenIngot.name}!`
      );
      return true;
    },
    [materials, setMaterials, showToast]
  );

  const updateDwemerScrapConversion = useCallback(
    (matId, { scrapQty, ingotYield }) => {
      if (!matId) return false;
      const cleanYield = Math.max(0, Math.floor(Number(ingotYield) || 0));
      const cleanScrapQty = Math.max(1, Math.floor(Number(scrapQty) || 1));
      setMaterials((prev) =>
        prev.map((m) => {
          if (m.id !== matId) return m;
          return {
            ...m,
            dwarvenScrapQty: cleanScrapQty,
            dwarvenIngotYield: cleanYield
          };
        })
      );
      return true;
    },
    [setMaterials]
  );

  const updateMaterialBuyPrice = useCallback(
    (matId, rawVal) => {
      const val = Math.max(0, Number(rawVal) || 0);
      setMaterials((prev) => prev.map((m) => (m.id === matId ? { ...m, buyPrice: val } : m)));
    },
    [setMaterials]
  );

  const updateMaterialLowThreshold = useCallback(
    (matId, rawVal) => {
      const val = Math.max(0, Math.floor(Number(rawVal) || 0));
      setMaterials((prev) =>
        prev.map((m) => (m.id === matId ? { ...m, lowThreshold: val } : m))
      );
    },
    [setMaterials]
  );

  const batchUpdateMaterialLowThresholds = useCallback(
    (updates = []) => {
      const valid = (updates || []).filter((u) => u && u.materialId);
      if (valid.length === 0) return false;
      const byId = {};
      valid.forEach((u) => {
        byId[u.materialId] = Math.max(0, Math.floor(Number(u.target) || 0));
      });
      setMaterials((prev) =>
        prev.map((m) =>
          byId[m.id] !== undefined ? { ...m, lowThreshold: byId[m.id] } : m
        )
      );
      showToast(
        valid.length === 1
          ? `Updated desired stock target for ${valid[0].name || 'resource'} to ${byId[valid[0].materialId]}.`
          : `Updated desired stock targets for ${valid.length} resources!`
      );
      return true;
    },
    [setMaterials, showToast]
  );

  const resetMaterialThresholdsToDefaults = useCallback(() => {
    const defaultById = {};
    INITIAL_MATERIALS.forEach((m) => {
      defaultById[m.id] = m.lowThreshold;
    });
    setMaterials((prev) =>
      prev.map((m) =>
        defaultById[m.id] !== undefined ? { ...m, lowThreshold: defaultById[m.id] } : m
      )
    );
    showToast('Reset stock targets to Skyforge defaults.');
  }, [setMaterials, showToast]);

  const adjustMaterialStock = useCallback(
    (matId, delta) => {
      setMaterials((prev) =>
        prev.map((m) =>
          m.id === matId ? { ...m, stock: Math.max(0, (Number(m.stock) || 0) + delta) } : m
        )
      );
    },
    [setMaterials]
  );

  const setMaterialStockDirect = useCallback(
    (matId, rawVal) => {
      const val = Math.max(0, Math.floor(Number(rawVal) || 0));
      setMaterials((prev) => prev.map((m) => (m.id === matId ? { ...m, stock: val } : m)));
    },
    [setMaterials]
  );

  const batchUpdateMaterialStock = useCallback(
    (updates = []) => {
      const valid = (updates || []).filter((u) => u && u.matId);
      if (valid.length === 0) return false;

      setMaterials((prev) => {
        const next = prev.map((m) => ({ ...m }));
        const byId = {};
        next.forEach((m) => {
          byId[m.id] = m;
        });

        valid.forEach((u) => {
          const target = byId[u.matId];
          if (!target) return;
          if (u.mode === 'set') {
            target.stock = Math.max(0, Math.floor(Number(u.amount) || 0));
          } else {
            target.stock = Math.max(
              0,
              (Number(target.stock) || 0) + Math.trunc(Number(u.amount) || 0)
            );
          }
        });
        return next;
      });

      const summary =
        valid.length === 1
          ? `${valid[0].name}: ${
              valid[0].mode === 'set'
                ? `set to ${valid[0].amount}`
                : `${valid[0].amount >= 0 ? '+' : ''}${valid[0].amount}`
            }`
          : `Updated stock for ${valid.length} vault materials!`;
      showToast(summary);
      return true;
    },
    [setMaterials, showToast]
  );

  const addMaterial = useCallback(
    ({ name, category, buyPrice, stock }) => {
      const trimmed = name.trim();
      if (!trimmed) return false;
      const newMatBase = {
        id: `mat_${Date.now()}`,
        name: trimmed,
        category,
        buyPrice: Math.max(0, Number(buyPrice) || 0),
        stock: Math.max(0, Number(stock) || 0),
        lowThreshold: 5
      };
      setMaterials((prev) => {
        const sameCatOrders = prev
          .filter(
            (m) =>
              m.category === category &&
              typeof m.sortOrder === 'number' &&
              Number.isFinite(m.sortOrder)
          )
          .map((m) => m.sortOrder);
        const newMat =
          sameCatOrders.length > 0
            ? { ...newMatBase, sortOrder: Math.max(...sameCatOrders) + 1 }
            : newMatBase;
        return [...prev, newMat];
      });
      showToast(`Added ${newMatBase.name} to ${newMatBase.category}`);
      return true;
    },
    [setMaterials, showToast]
  );

  const reorderMaterial = useCallback(
    ({ sourceId, targetId = null, targetCategory = null, position = 'before' }) => {
      if (!sourceId) return false;
      const currentSource = materials.find((m) => m.id === sourceId);
      if (!currentSource) return false;

      const destCategory = targetCategory || currentSource.category;
      if (!destCategory) return false;
      if (sourceId === targetId && currentSource.category === destCategory) return false;

      const changedCategory = currentSource.category !== destCategory;

      setMaterials((prev) => {
        const indexedPrev = prev.map((m, origIdx) => ({ mat: m, origIdx }));
        const sourceEntry = indexedPrev.find((e) => e.mat.id === sourceId);
        if (!sourceEntry) return prev;

        const srcCat = sourceEntry.mat.category;
        const dstCat = targetCategory || srcCat;
        const isSameCat = srcCat === dstCat;

        const destEntriesBefore = indexedPrev
          .filter((e) => e.mat.category === dstCat)
          .sort((a, b) => compareMaterialsInCategory(a.mat, b.mat, a.origIdx, b.origIdx));

        const destWithoutSource = destEntriesBefore
          .filter((e) => e.mat.id !== sourceId)
          .map((e) => e.mat);

        let insertIdx = destWithoutSource.length;
        if (targetId) {
          const targetIdx = destWithoutSource.findIndex((m) => m.id === targetId);
          if (targetIdx !== -1) {
            insertIdx = position === 'after' ? targetIdx + 1 : targetIdx;
          }
        } else if (position === 'start') {
          insertIdx = 0;
        }

        const movedMat = { ...sourceEntry.mat, category: dstCat };
        const nextDestList = [...destWithoutSource];
        nextDestList.splice(insertIdx, 0, movedMat);

        if (
          isSameCat &&
          destEntriesBefore.length === nextDestList.length &&
          destEntriesBefore.every((e, i) => e.mat.id === nextDestList[i].id)
        ) {
          return prev;
        }

        const finalizedDest = nextDestList.map((m, idx) => ({ ...m, sortOrder: idx }));
        const finalizedByCategory = { [dstCat]: finalizedDest };

        if (!isSameCat) {
          const sourceRemaining = indexedPrev
            .filter((e) => e.mat.category === srcCat && e.mat.id !== sourceId)
            .sort((a, b) => compareMaterialsInCategory(a.mat, b.mat, a.origIdx, b.origIdx))
            .map((e) => e.mat);
          const sourceHadCustomOrder = sourceRemaining.some(
            (m) => typeof m.sortOrder === 'number' && Number.isFinite(m.sortOrder)
          );
          finalizedByCategory[srcCat] = sourceHadCustomOrder
            ? sourceRemaining.map((m, idx) => ({ ...m, sortOrder: idx }))
            : sourceRemaining;
        }

        const emitted = new Set();
        const nextMaterials = [];
        prev.forEach((m) => {
          const cat = m.category;
          if (Object.prototype.hasOwnProperty.call(finalizedByCategory, cat)) {
            if (!emitted.has(cat)) {
              emitted.add(cat);
              nextMaterials.push(...finalizedByCategory[cat]);
            }
          } else {
            nextMaterials.push(m);
          }
        });

        if (!emitted.has(dstCat)) {
          nextMaterials.push(...finalizedDest);
        }

        return nextMaterials;
      });

      if (changedCategory) {
        showToast(`Moved "${currentSource.name}" to ${destCategory}.`);
      }
      return true;
    },
    [materials, setMaterials, showToast]
  );

  const resetMaterialOrder = useCallback(() => {
    setMaterials((prev) =>
      prev.map((m) => {
        if (m.sortOrder === undefined) return m;
        const { sortOrder: _removed, ...rest } = m;
        return rest;
      })
    );
    showToast('Restored default vault item order.');
  }, [setMaterials, showToast]);

  const deleteMaterial = useCallback(
    (matId) => {
      setMaterials((prev) => prev.filter((m) => m.id !== matId));
      setCatalogItems((prev) =>
        prev.map((item) => ({
          ...item,
          recipe: (item.recipe || []).filter((r) => r.materialId !== matId)
        }))
      );
      showToast('Material removed from vault.');
    },
    [setMaterials, setCatalogItems, showToast]
  );

  const addResourceCategory = useCallback(
    (rawName) => {
      const trimmed = rawName.trim();
      if (!trimmed) return false;
      if (!materialCategories.includes(trimmed)) {
        setMaterialCategories((prev) => [...prev, trimmed]);
        showToast(`Created resource category "${trimmed}"`);
      }
      return true;
    },
    [materialCategories, setMaterialCategories, showToast]
  );

  return {
    recalculateIngotCosts,
    smeltBatch,
    smeltDwemerScrap,
    updateDwemerScrapConversion,
    updateMaterialBuyPrice,
    updateMaterialLowThreshold,
    batchUpdateMaterialLowThresholds,
    resetMaterialThresholdsToDefaults,
    adjustMaterialStock,
    setMaterialStockDirect,
    batchUpdateMaterialStock,
    addMaterial,
    reorderMaterial,
    resetMaterialOrder,
    deleteMaterial,
    addResourceCategory
  };
}
