import React, { useState, useMemo } from 'react';
import { RotateCcw, Target } from 'lucide-react';
import { useForgeLedgerContext } from '../../../context/ForgeContext';
import { isOpenBountyMaterial, isRareMaterial } from '../../../utils/rareMaterials';
import Modal from '../../common/Modal';
import SearchInput from '../../common/SearchInput';

const QUICK_PRESETS = [0, 40, 60, 100, 200, 500];

export default function StockThresholdsModal({ onClose }) {
  const {
    materialCategories,
    resolvedMaterials,
    updateMaterialLowThreshold,
    resetMaterialThresholdsToDefaults
  } = useForgeLedgerContext();

  const [search, setSearch] = useState('');

  const orderedCategories = useMemo(() => {
    const priority = ['Raw Ore', 'Fuel', 'Leather & Pelts', 'Dwemer Scrap & Gems', 'Smelted Ingots'];
    return [...materialCategories].sort((a, b) => {
      const ia = priority.indexOf(a);
      const ib = priority.indexOf(b);
      if (ia === -1 && ib === -1) return 0;
      if (ia === -1) return 1;
      if (ib === -1) return -1;
      return ia - ib;
    });
  }, [materialCategories]);

  const groups = useMemo(() => {
    const q = search.trim().toLowerCase();
    return orderedCategories
      .map((cat) => ({
        cat,
        items: resolvedMaterials.filter(
          (m) => m.category === cat && (!q || m.name.toLowerCase().includes(q))
        )
      }))
      .filter((g) => g.items.length > 0);
  }, [orderedCategories, resolvedMaterials, search]);

  return (
    <Modal
      title="Stock Thresholds & Restock Targets"
      subtitle="Set the stock level you want to keep on hand for each resource. Set to 0 to disable low-stock alerts."
      icon={<Target className="w-4 h-4 text-amber-400" />}
      maxWidthClass="max-w-3xl"
      onClose={onClose}
    >
      <div className="px-4 sm:px-5 py-3 bg-zinc-950/75 border-b border-zinc-800/80 flex flex-wrap items-center justify-between gap-2.5">
        <SearchInput
          value={search}
          onChange={setSearch}
          placeholder="Search ores, ingots, fuel..."
          className="flex-1 min-w-[200px]"
        />
        <button
          type="button"
          onClick={resetMaterialThresholdsToDefaults}
          className="px-3 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-xs font-semibold text-zinc-200 flex items-center gap-1.5 cursor-pointer transition-colors"
        >
          <RotateCcw className="w-3.5 h-3.5 text-amber-400" />
          <span>Reset Defaults</span>
        </button>
      </div>

      <div className="p-4 sm:p-5 overflow-y-auto space-y-4 flex-1">
        {groups.length === 0 ? (
          <div className="py-10 text-center text-xs text-zinc-500 border border-dashed border-zinc-800 rounded-xl">
            No materials match your search.
          </div>
        ) : (
          groups.map(({ cat, items }) => (
            <div
              key={cat}
              className="rounded-xl border border-zinc-800/90 bg-zinc-950/50 overflow-hidden"
            >
              <div className="px-3.5 py-2 bg-zinc-900/75 border-b border-zinc-800/80 flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-amber-200">
                <span>{cat}</span>
                <span className="text-zinc-500 font-normal normal-case">
                  Click a preset or type any target
                </span>
              </div>

              <div className="divide-y divide-zinc-800/60">
                {items.map((mat) => {
                  const isRare = isRareMaterial(mat);
                  const isOpenBounty = !isRare && isOpenBountyMaterial(mat);
                  const curVal = Number(mat.lowThreshold ?? 0);

                  return (
                    <div
                      key={mat.id}
                      className="px-3.5 py-2 flex flex-wrap items-center justify-between gap-2 hover:bg-zinc-900/50 transition-colors"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="text-xs font-semibold text-zinc-100 truncate">
                          {mat.name}
                        </span>
                        {isRare && (
                          <span className="px-1.5 py-0.5 rounded bg-violet-500/15 border border-violet-500/35 text-[9px] font-bold uppercase text-violet-300 shrink-0">
                            Rare
                          </span>
                        )}
                        {isOpenBounty && (
                          <span className="px-1.5 py-0.5 rounded bg-teal-500/15 border border-teal-500/35 text-[9px] font-bold uppercase text-teal-300 shrink-0">
                            Any Qty
                          </span>
                        )}
                        <span className="text-[10px] text-zinc-500 tabular-nums shrink-0">
                          (Stock: {mat.stock})
                        </span>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <div className="hidden sm:flex items-center gap-1 mr-1">
                          {QUICK_PRESETS.map((preset) => (
                            <button
                              key={preset}
                              type="button"
                              onClick={() => updateMaterialLowThreshold(mat.id, preset)}
                              className={`px-1.5 py-0.5 rounded text-[10px] font-semibold tabular-nums cursor-pointer transition-colors ${
                                curVal === preset
                                  ? 'bg-amber-500 text-zinc-950'
                                  : 'bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-400 hover:text-zinc-200'
                              }`}
                            >
                              {preset}
                            </button>
                          ))}
                        </div>

                        <input
                          type="number"
                          min="0"
                          value={curVal}
                          onFocus={(e) => e.target.select()}
                          onChange={(e) => updateMaterialLowThreshold(mat.id, e.target.value)}
                          className="w-16 py-1 px-2 rounded-md bg-zinc-900 border border-zinc-700 focus:border-amber-500 focus:bg-zinc-950 text-center text-xs font-bold text-amber-200 tabular-nums focus:outline-none"
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ))
        )}
      </div>

      <div className="px-4 sm:px-5 py-3 border-t border-zinc-800 bg-zinc-950/70 flex items-center justify-between gap-2">
        <span className="text-[11px] text-zinc-400">
          Changes save automatically and immediately update low-stock alerts &amp; parchment
          quantities.
        </span>
        <button
          type="button"
          onClick={onClose}
          className="px-4 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-zinc-950 font-bold text-xs cursor-pointer"
        >
          Done
        </button>
      </div>
    </Modal>
  );
}
