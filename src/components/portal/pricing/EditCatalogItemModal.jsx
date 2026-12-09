import React, { useState, useMemo, useEffect } from 'react';
import { Hammer, Layers, Minus, Plus, RotateCcw, Search, X } from 'lucide-react';
import { useForgeLedgerContext } from '../../../context/ForgeContext';
import { roundToNearestFive } from '../../../utils/formatters';
import { calculateAutoSellPrice } from '../../../utils/pricing';
import EditableNumberInput from '../../common/EditableNumberInput';

export default function EditCatalogItemModal({ item, onClose }) {
  const {
    categories,
    subCategories,
    enrichedCatalog,
    resolvedMaterials,
    materialMap,
    profitMarginPct,
    lowCostThreshold,
    lowCostFlatProfit,
    buyBackRatePct,
    updateCatalogItem
  } = useForgeLedgerContext();

  const [draft, setDraft] = useState({
    ...item,
    recipe: Array.isArray(item.recipe) ? item.recipe.map((r) => ({ ...r })) : [],
    bundleItems: Array.isArray(item.bundleItems) ? item.bundleItems.map((p) => ({ ...p })) : []
  });
  const [matSearch, setMatSearch] = useState('');
  const [setSearch, setSetSearch] = useState('');
  const [showBundlePicker, setShowBundlePicker] = useState(
    () => (item.bundleItems || []).length > 0
  );

  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [onClose]);

  const filteredMaterials = useMemo(() => {
    const q = matSearch.trim().toLowerCase();
    return resolvedMaterials.filter(
      (m) => !q || m.name.toLowerCase().includes(q) || m.category.toLowerCase().includes(q)
    );
  }, [resolvedMaterials, matSearch]);

  const filteredPieces = useMemo(() => {
    const q = setSearch.trim().toLowerCase();
    return enrichedCatalog.filter(
      (c) =>
        c.id !== draft.id &&
        (!q ||
          c.name.toLowerCase().includes(q) ||
          c.category.toLowerCase().includes(q) ||
          (c.subCategory || '').toLowerCase().includes(q))
    );
  }, [enrichedCatalog, draft.id, setSearch]);

  const livePricing = useMemo(() => {
    const matsCost = (draft.recipe || []).reduce((sum, r) => {
      const m = materialMap[r.materialId];
      return sum + (m ? (Number(m.buyPrice) || 0) * (Number(r.qty) || 0) : 0);
    }, 0);
    const piecesCost = (draft.bundleItems || []).reduce((sum, p) => {
      const c = enrichedCatalog.find((x) => x.id === p.itemId);
      return sum + (c ? (Number(c.materialCost) || 0) * (Number(p.qty) || 0) : 0);
    }, 0);
    const materialCost = Math.round(matsCost + piecesCost);
    const autoPrice = calculateAutoSellPrice(
      materialCost,
      profitMarginPct,
      lowCostThreshold,
      lowCostFlatProfit,
      draft
    );
    const sellPrice = draft.useCustomPrice ? Math.max(0, Number(draft.customPrice) || 0) : autoPrice;
    const buyBack = roundToNearestFive(materialCost * ((Number(buyBackRatePct) || 0) / 100));
    return { materialCost, autoPrice, sellPrice, buyBack };
  }, [
    draft,
    materialMap,
    enrichedCatalog,
    profitMarginPct,
    lowCostThreshold,
    lowCostFlatProfit,
    buyBackRatePct
  ]);

  const stepMaterial = (matId, delta) => {
    setDraft((prev) => {
      const list = prev.recipe || [];
      const existing = list.find((r) => r.materialId === matId);
      let next;
      if (existing) {
        next = list
          .map((r) => (r.materialId === matId ? { ...r, qty: r.qty + delta } : r))
          .filter((r) => r.qty > 0);
      } else if (delta > 0) {
        next = [...list, { materialId: matId, qty: delta }];
      } else {
        next = list;
      }
      return { ...prev, recipe: next };
    });
  };

  const stepPiece = (itemId, delta) => {
    setDraft((prev) => {
      const list = prev.bundleItems || [];
      const existing = list.find((p) => p.itemId === itemId);
      let next;
      if (existing) {
        next = list
          .map((p) => (p.itemId === itemId ? { ...p, qty: p.qty + delta } : p))
          .filter((p) => p.qty > 0);
      } else if (delta > 0) {
        next = [...list, { itemId, qty: delta }];
      } else {
        next = list;
      }
      return { ...prev, bundleItems: next };
    });
  };

  const handleSave = (e) => {
    e?.preventDefault();
    updateCatalogItem(draft);
    onClose();
  };

  const handleKeyDown = (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      e.preventDefault();
      handleSave();
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex justify-end bg-black/70 backdrop-blur-xs"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <form
        onSubmit={handleSave}
        onKeyDown={handleKeyDown}
        className="w-full max-w-xl bg-[#141417] border-l border-zinc-800 h-full flex flex-col shadow-2xl"
      >
        {/* Drawer Header */}
        <div className="px-5 py-4 border-b border-zinc-800 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="p-2 rounded-lg bg-amber-500/15 border border-amber-500/35 text-amber-300 shrink-0">
              {(draft.bundleItems || []).length > 0 ? (
                <Layers className="w-4 h-4" />
              ) : (
                <Hammer className="w-4 h-4" />
              )}
            </div>
            <div className="min-w-0">
              <h3 className="text-base font-serif font-bold text-amber-200 truncate">
                Edit {draft.name || 'Ware'}
              </h3>
              <p className="text-[11px] text-zinc-400">
                Update details, stock, pricing &amp; recipe in one place — Ctrl+Enter to save.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg bg-zinc-900 text-zinc-400 hover:text-zinc-200 cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Live Pricing & Stock Strip */}
        <div className="px-5 py-3 bg-zinc-950/80 border-b border-zinc-800/90 grid grid-cols-4 gap-2 text-xs tabular-nums shrink-0">
          <div>
            <div className="text-[10px] uppercase tracking-wider text-zinc-500">Craft Cost</div>
            <div className="font-bold text-zinc-200 text-sm mt-0.5">{livePricing.materialCost}g</div>
          </div>
          <div>
            <div className="text-[10px] uppercase tracking-wider text-zinc-500">Sell Price</div>
            <div className="font-bold text-amber-300 text-sm mt-0.5">
              {livePricing.sellPrice}g
              {draft.useCustomPrice && (
                <span className="ml-1 text-[9px] uppercase text-amber-400/80">Manual</span>
              )}
            </div>
          </div>
          <div>
            <div className="text-[10px] uppercase tracking-wider text-zinc-500">We Buy</div>
            <div className="font-bold text-emerald-300 text-sm mt-0.5">{livePricing.buyBack}g</div>
          </div>
          <div>
            <div className="text-[10px] uppercase tracking-wider text-zinc-500">Armory Stock</div>
            <div className="flex items-center gap-1 mt-0.5">
              <button
                type="button"
                onClick={() =>
                  setDraft((p) => ({ ...p, stock: Math.max(0, (Number(p.stock) || 0) - 1) }))
                }
                className="p-0.5 rounded bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-300 cursor-pointer"
              >
                <Minus className="w-3 h-3" />
              </button>
              <EditableNumberInput
                allowDelta
                value={draft.stock ?? 0}
                min={0}
                onCommit={(val) => setDraft((p) => ({ ...p, stock: val }))}
                className="w-12 py-0.5 px-1 rounded bg-zinc-900 border border-zinc-700 focus:border-amber-500 text-center text-xs font-bold text-zinc-100 focus:outline-none"
              />
              <button
                type="button"
                onClick={() =>
                  setDraft((p) => ({ ...p, stock: (Number(p.stock) || 0) + 1 }))
                }
                className="p-0.5 rounded bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-300 cursor-pointer"
              >
                <Plus className="w-3 h-3" />
              </button>
            </div>
          </div>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4 text-xs">
          {/* Core Details */}
          <div className="space-y-2.5">
            <div>
              <label className="block text-[11px] font-semibold text-zinc-400 mb-1">Item Name</label>
              <input
                type="text"
                value={draft.name}
                onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-zinc-950 border border-zinc-800 focus:border-amber-500/60 text-zinc-100 focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              <div>
                <label className="block text-[11px] font-semibold text-zinc-400 mb-1">
                  Category
                </label>
                <select
                  value={draft.category}
                  onChange={(e) => {
                    const nextCat = e.target.value;
                    const availableTiers = subCategories[nextCat] || [];
                    const currentPack = Math.max(1, Math.floor(Number(draft.packSize) || 1));
                    setDraft({
                      ...draft,
                      category: nextCat,
                      subCategory: availableTiers.includes(draft.subCategory)
                        ? draft.subCategory
                        : '',
                      packSize: nextCat === 'Ammo' && currentPack === 1 ? 24 : currentPack
                    });
                  }}
                  className="w-full px-3 py-2 rounded-lg bg-zinc-950 border border-zinc-800 text-zinc-100 focus:outline-none"
                >
                  {categories.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-zinc-400 mb-1">
                  Sub-Type / Tier
                </label>
                <input
                  type="text"
                  list="skyforge-edit-subtiers"
                  value={draft.subCategory || ''}
                  onChange={(e) => setDraft({ ...draft, subCategory: e.target.value })}
                  placeholder="Pick or type tier..."
                  className="w-full px-3 py-2 rounded-lg bg-zinc-950 border border-zinc-800 focus:border-amber-500/60 text-zinc-100 focus:outline-none"
                />
                <datalist id="skyforge-edit-subtiers">
                  {(subCategories[draft.category] || []).map((t) => (
                    <option key={t} value={t} />
                  ))}
                </datalist>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-zinc-400 mb-1">
                  Bundle / Per Craft
                </label>
                <EditableNumberInput
                  value={Math.max(1, Math.floor(Number(draft.packSize) || 1))}
                  min={1}
                  onCommit={(val) => setDraft((p) => ({ ...p, packSize: Math.max(1, val) }))}
                  className="w-full px-3 py-2 rounded-lg bg-zinc-950 border border-zinc-800 focus:border-sky-500/60 text-sky-300 font-bold focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-zinc-400 mb-1">
                Description
              </label>
              <input
                type="text"
                value={draft.description || ''}
                onChange={(e) => setDraft({ ...draft, description: e.target.value })}
                placeholder="Short description shown on the public price list..."
                className="w-full px-3 py-2 rounded-lg bg-zinc-950 border border-zinc-800 focus:border-amber-500/60 text-zinc-100 focus:outline-none"
              />
            </div>
          </div>

          {/* Pricing Override */}
          <div className="p-3.5 rounded-xl bg-zinc-950/85 border border-zinc-800 flex flex-wrap items-center justify-between gap-2.5">
            <div>
              <div className="font-semibold text-zinc-200">Sell Price Override</div>
              <div className="text-[11px] text-zinc-500">
                Auto ({profitMarginPct}% margin):{' '}
                <strong className="text-zinc-300">{livePricing.autoPrice}g</strong>
              </div>
            </div>

            <div className="flex items-center gap-2">
              {draft.useCustomPrice && (
                <button
                  type="button"
                  onClick={() => setDraft((p) => ({ ...p, useCustomPrice: false }))}
                  className="px-2 py-1 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-[11px] text-zinc-300 flex items-center gap-1 cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3 text-amber-400" />
                  <span>Use Auto</span>
                </button>
              )}
              <div className="relative w-24">
                <EditableNumberInput
                  value={draft.useCustomPrice ? draft.customPrice : livePricing.autoPrice}
                  min={0}
                  onCommit={(val) =>
                    setDraft((p) => ({ ...p, useCustomPrice: true, customPrice: val }))
                  }
                  className={`w-full pl-2.5 pr-6 py-1.5 rounded-lg border text-right text-xs font-bold tabular-nums focus:outline-none ${
                    draft.useCustomPrice
                      ? 'bg-amber-500/15 border-amber-500/60 text-amber-200'
                      : 'bg-zinc-900 border-zinc-800 focus:border-amber-500 text-amber-300'
                  }`}
                />
                <span className="absolute right-2 top-1/2 -translate-y-1/2 text-[10px] text-zinc-500 pointer-events-none">
                  g
                </span>
              </div>
            </div>
          </div>

          {/* Searchable Click-to-Add Raw Materials & Ingots */}
          <div className="p-3.5 rounded-xl bg-zinc-950/85 border border-zinc-800 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-300">
                Forging Recipe (Click to add)
              </span>
              {(draft.recipe || []).length > 0 && (
                <span className="text-[11px] text-zinc-400 tabular-nums">
                  {draft.recipe.reduce((s, r) => s + r.qty, 0)} materials
                </span>
              )}
            </div>

            {(draft.recipe || []).length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {draft.recipe.map((r) => (
                  <span
                    key={r.materialId}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-zinc-900 border border-amber-500/35 text-[11px] text-zinc-100"
                  >
                    <button
                      type="button"
                      onClick={() => stepMaterial(r.materialId, -1)}
                      className="px-1 text-zinc-400 hover:text-red-300 cursor-pointer"
                    >
                      −
                    </button>
                    <span className="font-bold text-amber-300 tabular-nums">{r.qty}×</span>
                    <span>{materialMap[r.materialId]?.name || r.materialId}</span>
                    <button
                      type="button"
                      onClick={() => stepMaterial(r.materialId, 1)}
                      className="px-1 text-zinc-400 hover:text-amber-200 cursor-pointer"
                    >
                      +
                    </button>
                  </span>
                ))}
              </div>
            )}

            <div className="relative">
              <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={matSearch}
                onChange={(e) => setMatSearch(e.target.value)}
                placeholder="Search ingots, ores, leather..."
                className="w-full pl-8 pr-7 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 focus:border-amber-500/60 text-xs text-zinc-100 focus:outline-none"
              />
              {matSearch && (
                <button
                  type="button"
                  onClick={() => setMatSearch('')}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-zinc-300 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <div className="max-h-40 overflow-y-auto pr-1 grid grid-cols-1 sm:grid-cols-2 gap-1.5">
              {filteredMaterials.map((m) => {
                const added = (draft.recipe || []).find((r) => r.materialId === m.id);
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => stepMaterial(m.id, 1)}
                    className={`px-2.5 py-1.5 rounded-lg border text-left text-xs flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                      added
                        ? 'bg-amber-500/15 border-amber-500/50 text-amber-100'
                        : 'bg-zinc-900/75 border-zinc-800 hover:border-zinc-700 text-zinc-200'
                    }`}
                  >
                    <span className="truncate font-medium">{m.name}</span>
                    <span className="shrink-0 text-[11px] tabular-nums">
                      {added ? (
                        <strong className="text-amber-300">×{added.qty}</strong>
                      ) : (
                        <span className="text-zinc-500">{m.buyPrice}g</span>
                      )}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Optional Bundled Set Pieces */}
          <div className="p-3.5 rounded-xl bg-zinc-950/85 border border-amber-500/25 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-amber-300 flex items-center gap-1.5">
                <Layers className="w-3.5 h-3.5" />
                <span>Bundled Set Pieces ({(draft.bundleItems || []).length})</span>
              </span>
              <button
                type="button"
                onClick={() => setShowBundlePicker((prev) => !prev)}
                className="text-[11px] font-semibold text-zinc-400 hover:text-amber-200 cursor-pointer"
              >
                {showBundlePicker ? 'Hide picker' : '+ Add set pieces'}
              </button>
            </div>

            {(draft.bundleItems || []).length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {draft.bundleItems.map((p) => {
                  const pieceObj = enrichedCatalog.find((c) => c.id === p.itemId);
                  return (
                    <span
                      key={p.itemId}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-amber-950/60 border border-amber-500/40 text-[11px] text-amber-100"
                    >
                      <button
                        type="button"
                        onClick={() => stepPiece(p.itemId, -1)}
                        className="px-1 text-amber-300/70 hover:text-red-300 cursor-pointer"
                      >
                        −
                      </button>
                      <span className="font-bold tabular-nums">{p.qty}×</span>
                      <span>{pieceObj?.name || p.itemId}</span>
                      <button
                        type="button"
                        onClick={() => stepPiece(p.itemId, 1)}
                        className="px-1 text-amber-300/70 hover:text-amber-100 cursor-pointer"
                      >
                        +
                      </button>
                    </span>
                  );
                })}
              </div>
            )}

            {showBundlePicker && (
              <>
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={setSearch}
                    onChange={(e) => setSetSearch(e.target.value)}
                    placeholder="Search armor, shields, weapons to bundle..."
                    className="w-full pl-8 pr-7 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 focus:border-amber-500/60 text-xs text-zinc-100 focus:outline-none"
                  />
                  {setSearch && (
                    <button
                      type="button"
                      onClick={() => setSetSearch('')}
                      className="absolute right-2 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-zinc-300 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                <div className="max-h-36 overflow-y-auto pr-1 grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                  {filteredPieces.map((c) => {
                    const added = (draft.bundleItems || []).find((p) => p.itemId === c.id);
                    return (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => stepPiece(c.id, 1)}
                        className={`px-2.5 py-1.5 rounded-lg border text-left text-xs flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                          added
                            ? 'bg-amber-500/15 border-amber-500/50 text-amber-100'
                            : 'bg-zinc-900/75 border-zinc-800 hover:border-zinc-700 text-zinc-200'
                        }`}
                      >
                        <span className="truncate font-medium">{c.name}</span>
                        <span className="shrink-0 text-[11px] tabular-nums">
                          {added ? (
                            <strong className="text-amber-300">×{added.qty}</strong>
                          ) : (
                            <span className="text-zinc-500">{c.materialCost}g</span>
                          )}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 border-t border-zinc-800 bg-zinc-950/70 flex items-center justify-end gap-2 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-xs text-zinc-400 hover:text-zinc-200 cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="px-5 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-zinc-950 font-bold text-xs cursor-pointer shadow-sm shadow-amber-500/20"
          >
            Save Changes
          </button>
        </div>
      </form>
    </div>
  );
}
