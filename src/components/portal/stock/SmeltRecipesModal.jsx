import React, { useState, useMemo } from 'react';
import { INITIAL_CATALOG_ITEMS_RAW } from '../../../data/seedData';
import { useForgeAuth, useForgeLedgerContext } from '../../../context/ForgeContext';
import {
  DWEMER_SCRAP_CATEGORY,
  isDwarvenIngotMaterial,
  isDwemerScrapName
} from '../../../utils/dwemerScrap';
import Modal from '../../common/Modal';
import SearchInput from '../../common/SearchInput';

export default function SmeltRecipesModal({ onClose }) {
  const {
    catalogItems,
    resolvedMaterials,
    dwemerScrapSources,
    materialMap,
    updateIngotSmeltRecipe,
    updateDwemerScrapConversion
  } = useForgeLedgerContext();
  const { canEditRecipes } = useForgeAuth();
  const [search, setSearch] = useState('');

  const dwarvenIngotMat = useMemo(
    () => resolvedMaterials.find((m) => m.isDwarvenIngot) || null,
    [resolvedMaterials]
  );
  const dwarvenIngotPrice = Number(dwarvenIngotMat?.buyPrice) || 0;

  const filteredIngots = useMemo(() => {
    const defaultIngots = INITIAL_CATALOG_ITEMS_RAW.filter(
      (c) => c.category === 'Ingots & Materials' && c.id !== 'cat_dwarven_ingot'
    );

    const ingotCatalogItems = defaultIngots.map((defIngot) => {
      const existing = catalogItems.find((c) => c.id === defIngot.id);
      if (existing) {
        const effectiveRecipe =
          Array.isArray(existing.recipe) && existing.recipe.length > 0
            ? existing.recipe
            : defIngot.recipe;
        return { ...existing, recipe: effectiveRecipe, _isVirtual: false };
      }
      return { ...defIngot, _isVirtual: true };
    });

    const extraIngots = catalogItems.filter(
      (item) =>
        item.id !== 'cat_dwarven_ingot' &&
        !isDwemerScrapName(item.name) &&
        !defaultIngots.some((d) => d.id === item.id) &&
        (item.category === 'Ingots & Materials' ||
          item.subCategory === 'Smelted Ingots' ||
          item.name.toLowerCase().includes('ingot'))
    );

    const allSmeltEntries = [...ingotCatalogItems, ...extraIngots];

    return allSmeltEntries.filter((item) => {
      if (!search.trim()) return true;
      const q = search.toLowerCase();
      const matchesName = item.name.toLowerCase().includes(q);
      const matchesIng = (item.recipe || []).some((r) =>
        (materialMap[r.materialId]?.name || r.materialId).toLowerCase().includes(q)
      );
      return matchesName || matchesIng;
    });
  }, [catalogItems, materialMap, search]);

  const filteredDwemerScrap = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (dwemerScrapSources || []).filter((scrap) => {
      if (!q) return true;
      return (
        scrap.name.toLowerCase().includes(q) ||
        'dwarven metal ingot'.includes(q) ||
        'dwemer'.includes(q)
      );
    });
  }, [dwemerScrapSources, search]);

  const addableDwemerCandidates = useMemo(() => {
    const activeIds = new Set((dwemerScrapSources || []).map((s) => s.id));
    return resolvedMaterials
      .filter((m) => !activeIds.has(m.id) && !isDwarvenIngotMaterial(m))
      .sort((a, b) => {
        const aInDwemer = a.category === DWEMER_SCRAP_CATEGORY ? 0 : 1;
        const bInDwemer = b.category === DWEMER_SCRAP_CATEGORY ? 0 : 1;
        if (aInDwemer !== bInDwemer) return aInDwemer - bInDwemer;
        return a.name.localeCompare(b.name);
      });
  }, [resolvedMaterials, dwemerScrapSources]);

  const showDwemerSection =
    filteredDwemerScrap.length > 0 ||
    !search.trim() ||
    'dwarven metal ingot'.includes(search.trim().toLowerCase()) ||
    'dwemer'.includes(search.trim().toLowerCase());

  return (
    <Modal
      title="Ingot Smelting Formulas"
      subtitle="Adjust ore/fuel ratios and Dwemer scrap yields used for smelting & auto-pricing."
      maxWidthClass="max-w-2xl"
      onClose={onClose}
      headerRight={
        <SearchInput
          value={search}
          onChange={setSearch}
          placeholder="Search ingots, ores, Dwemer..."
          className="w-44 sm:w-56"
          iconClassName="w-3.5 h-3.5 text-zinc-500 absolute left-2.5 top-1/2 -translate-y-1/2"
          inputClassName="w-full pl-8 pr-3 py-1.5 rounded-lg bg-zinc-950 border border-zinc-800 text-xs text-zinc-100 focus:outline-none"
          clearable={false}
        />
      }
    >
      <div className="p-5 overflow-y-auto space-y-4">
        {/* Dwemer Scrap -> Dwarven Metal Ingot Conversions */}
        {showDwemerSection && (
          <div className="p-3.5 rounded-xl bg-amber-500/[0.04] border border-amber-500/35 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-xs font-bold text-amber-200">
                  Dwemer Scrap → Dwarven Metal Ingot
                </h3>
                <p className="text-[11px] text-zinc-400">
                  Each Dwemer scrap item&apos;s Vault buy price auto-calculates from{' '}
                  <strong className="text-zinc-200">Dwarven Metal Ingot</strong>&apos;s price (
                  <span className="text-amber-300 font-semibold tabular-nums">
                    {dwarvenIngotPrice}g
                  </span>
                  ).
                </p>
              </div>
              {canEditRecipes && addableDwemerCandidates.length > 0 && (
                <select
                  value=""
                  onChange={(e) => {
                    const matId = e.target.value;
                    if (!matId) return;
                    updateDwemerScrapConversion(matId, { scrapQty: 1, ingotYield: 1 });
                  }}
                  className="px-2.5 py-1 rounded bg-zinc-900 border border-zinc-700 text-xs text-amber-300 focus:outline-none"
                >
                  <option value="">+ Add Dwemer scrap item...</option>
                  {addableDwemerCandidates.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name} ({m.category})
                    </option>
                  ))}
                </select>
              )}
            </div>

            {filteredDwemerScrap.length === 0 ? (
              <p className="text-xs text-zinc-500 py-2">
                No Dwemer scrap conversions configured yet.
              </p>
            ) : (
              <div className="space-y-2">
                {filteredDwemerScrap.map((scrap) => {
                  const scrapQty = scrap.dwemerConversion?.scrapQty || 1;
                  const ingotYield = scrap.dwemerConversion?.ingotYield || 1;
                  return (
                    <div
                      key={scrap.id}
                      className="px-3 py-2 rounded-lg bg-zinc-950/90 border border-zinc-800 flex flex-wrap items-center justify-between gap-2 text-xs"
                    >
                      <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                        <input
                          type="number"
                          min="1"
                          disabled={!canEditRecipes}
                          value={scrapQty}
                          title="Scrap pieces required"
                          onChange={(e) =>
                            updateDwemerScrapConversion(scrap.id, {
                              scrapQty: Math.max(1, Number(e.target.value) || 1),
                              ingotYield
                            })
                          }
                          className="w-12 bg-zinc-900 border border-zinc-700 rounded px-1 py-0.5 text-center font-bold text-zinc-100 tabular-nums"
                        />
                        <span className="text-zinc-500">×</span>
                        <span className="font-semibold text-zinc-100 truncate">{scrap.name}</span>
                        <span className="text-zinc-500 px-0.5">→</span>
                        <input
                          type="number"
                          min="1"
                          disabled={!canEditRecipes}
                          value={ingotYield}
                          title="Dwarven Metal Ingots produced"
                          onChange={(e) =>
                            updateDwemerScrapConversion(scrap.id, {
                              scrapQty,
                              ingotYield: Math.max(1, Number(e.target.value) || 1)
                            })
                          }
                          className="w-12 bg-zinc-900 border border-amber-500/40 rounded px-1 py-0.5 text-center font-bold text-amber-200 tabular-nums"
                        />
                        <span className="text-zinc-400">
                          {ingotYield === 1 ? 'ingot' : 'ingots'}
                        </span>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <span
                          title={`${dwarvenIngotPrice}g × ${ingotYield} / ${scrapQty}`}
                          className="px-2 py-0.5 rounded bg-zinc-900 border border-amber-500/30 text-[11px] font-bold text-amber-300 tabular-nums"
                        >
                          Buy: {scrap.buyPrice}g
                        </span>
                        {canEditRecipes && (
                          <button
                            type="button"
                            onClick={() =>
                              updateDwemerScrapConversion(scrap.id, { scrapQty: 1, ingotYield: 0 })
                            }
                            title="Disable Dwemer ingot conversion for this item"
                            className="text-zinc-500 hover:text-red-400 cursor-pointer px-1"
                          >
                            ×
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* Standard Ore + Fuel Ingot Smelting Formulas */}
        <div className="space-y-3">
          {filteredIngots.length === 0 && !showDwemerSection ? (
            <div className="py-8 text-center">
              <p className="text-xs text-zinc-400">No smelted ingot recipes match your search.</p>
            </div>
          ) : (
            filteredIngots.map((ingotItem) => {
              const unitSmeltCost = (ingotItem.recipe || []).reduce((sum, r) => {
                const m = materialMap[r.materialId];
                return sum + (m ? (Number(m.buyPrice) || 0) * r.qty : 0);
              }, 0);

              return (
                <div
                  key={ingotItem.id}
                  className="p-3.5 rounded-lg bg-zinc-950 border border-zinc-800 space-y-2.5"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-zinc-100">{ingotItem.name}</span>
                    <span className="text-xs font-bold text-amber-300">
                      Smelt Cost: {unitSmeltCost}g
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {(ingotItem.recipe || []).map((req) => (
                      <div
                        key={req.materialId}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-zinc-900 border border-zinc-700 text-xs"
                      >
                        <input
                          type="number"
                          min="1"
                          disabled={!canEditRecipes}
                          value={req.qty}
                          onChange={(e) => {
                            const q = Math.max(1, Number(e.target.value) || 1);
                            updateIngotSmeltRecipe(ingotItem, (rec) =>
                              rec.map((r) =>
                                r.materialId === req.materialId ? { ...r, qty: q } : r
                              )
                            );
                          }}
                          className="w-12 bg-zinc-950 border border-zinc-800 rounded px-1 py-0.5 text-center font-bold text-amber-200"
                        />
                        <span className="text-zinc-200">
                          {materialMap[req.materialId]?.name || req.materialId}
                        </span>
                        {canEditRecipes && (
                          <button
                            type="button"
                            onClick={() =>
                              updateIngotSmeltRecipe(ingotItem, (rec) =>
                                rec.filter((r) => r.materialId !== req.materialId)
                              )
                            }
                            title="Remove ingredient"
                            className="text-zinc-500 hover:text-red-400 cursor-pointer"
                          >
                            ×
                          </button>
                        )}
                      </div>
                    ))}

                    {canEditRecipes && (
                      <select
                        value=""
                        onChange={(e) => {
                          const matId = e.target.value;
                          if (!matId) return;
                          updateIngotSmeltRecipe(ingotItem, (rec) => {
                            if (rec.some((r) => r.materialId === matId)) return rec;
                            return [...rec, { materialId: matId, qty: 1 }];
                          });
                        }}
                        className="px-2.5 py-1 rounded bg-zinc-900 border border-zinc-800 text-xs text-amber-300 focus:outline-none"
                      >
                        <option value="">+ Add ore / fuel...</option>
                        {resolvedMaterials.map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.name} ({m.buyPrice}g)
                          </option>
                        ))}
                      </select>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </Modal>
  );
}
