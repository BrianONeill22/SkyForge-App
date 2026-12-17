import { useCallback } from 'react';
import { INITIAL_MATERIALS } from '../../data/seedData';
import { findSmeltRecipeForMaterial } from '../../utils/pricing';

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
      const newMat = {
        id: `mat_${Date.now()}`,
        name: trimmed,
        category,
        buyPrice: Math.max(0, Number(buyPrice) || 0),
        stock: Math.max(0, Number(stock) || 0),
        lowThreshold: 5
      };
      setMaterials((prev) => [...prev, newMat]);
      showToast(`Added ${newMat.name} to ${newMat.category}`);
      return true;
    },
    [setMaterials, showToast]
  );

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
    updateMaterialBuyPrice,
    updateMaterialLowThreshold,
    batchUpdateMaterialLowThresholds,
    resetMaterialThresholdsToDefaults,
    adjustMaterialStock,
    setMaterialStockDirect,
    batchUpdateMaterialStock,
    addMaterial,
    deleteMaterial,
    addResourceCategory
  };
}
