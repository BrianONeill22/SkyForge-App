import React, { useState, useMemo, useEffect } from 'react';
import { Edit3, Hammer, Layers, Minus, Plus, RotateCcw, Swords } from 'lucide-react';
import { useForgeAuth, useForgeLedgerContext } from '../../../context/ForgeContext';
import Modal from '../../common/Modal';
import SearchInput from '../../common/SearchInput';
import ConfirmDeleteButton from '../../common/ConfirmDeleteButton';
import EditableNumberInput from '../../common/EditableNumberInput';
import WeaponUpgradesSection from './WeaponUpgradesSection';

export default function CatalogRecipeBoard({
  onEditItem,
  onCreateNewSet,
  requestedSection = null
}) {
  const {
    categories,
    subCategories,
    catalogItems,
    enrichedCatalog,
    materialMap,
    weaponUpgrades,
    addSubTier,
    removeSubTier,
    quickChangeItemSubCategory,
    setCatalogStockDirect,
    craftCatalogItemToStock,
    setCatalogManualPrice,
    resetCatalogAutoPrice,
    deleteCatalogItem
  } = useForgeLedgerContext();
  const { canEditRecipes, canEditStock } = useForgeAuth();

  const [sectionTab, setSectionTab] = useState('all'); // 'all' | 'sets' | 'upgrades'
  const [catFilter, setCatFilter] = useState('All');
  const [subFilter, setSubFilter] = useState('All');
  const [inStockOnly, setInStockOnly] = useState(false);
  const [manualOnly, setManualOnly] = useState(false);
  const [search, setSearch] = useState('');
  const [inlineNewSubCat, setInlineNewSubCat] = useState('');
  const [craftTargetItem, setCraftTargetItem] = useState(null);
  const [craftQty, setCraftQty] = useState(1);

  useEffect(() => {
    if (requestedSection?.section) {
      setSectionTab(requestedSection.section);
    }
  }, [requestedSection]);

  const setsCount = useMemo(
    () => enrichedCatalog.filter((item) => (item.bundleItems || []).length > 0).length,
    [enrichedCatalog]
  );

  const upgradeTiersCount = useMemo(
    () => (Array.isArray(weaponUpgrades?.tiers) ? weaponUpgrades.tiers.length : 0),
    [weaponUpgrades]
  );

  const readyWaresUnits = useMemo(
    () => enrichedCatalog.reduce((s, c) => s + (Number(c.stock) || 0), 0),
    [enrichedCatalog]
  );

  const manualCount = useMemo(
    () => enrichedCatalog.filter((item) => Boolean(item.useCustomPrice)).length,
    [enrichedCatalog]
  );

  const filteredItems = useMemo(() => {
    return enrichedCatalog.filter((item) => {
      const isSet = (item.bundleItems || []).length > 0;
      if (sectionTab === 'sets' && !isSet) return false;
      if (sectionTab === 'all' && catFilter !== 'All' && item.category !== catFilter) return false;
      if (sectionTab === 'all' && subFilter !== 'All' && (item.subCategory || '') !== subFilter) {
        return false;
      }
      if (inStockOnly && (Number(item.stock) || 0) <= 0) return false;
      if (manualOnly && !item.useCustomPrice) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        const matchesName = item.name.toLowerCase().includes(q);
        const matchesTier = (item.subCategory || '').toLowerCase().includes(q);
        if (!matchesName && !matchesTier) return false;
      }
      return true;
    });
  }, [enrichedCatalog, sectionTab, catFilter, subFilter, inStockOnly, manualOnly, search]);

  const handleAddTier = (e) => {
    e.preventDefault();
    if (!canEditRecipes || catFilter === 'All') return;
    if (addSubTier(catFilter, inlineNewSubCat)) {
      setInlineNewSubCat('');
    }
  };

  const handleRemoveTier = (catName, tierName) => {
    if (!canEditRecipes) return;
    removeSubTier(catName, tierName);
    if (subFilter === tierName) setSubFilter('All');
  };

  return (
    <div className="space-y-4">
      {/* Underline Section Tab Bar + Inline Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.07]">
        <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
          <button
            type="button"
            onClick={() => setSectionTab('all')}
            className={`px-3 py-2.5 text-xs font-medium whitespace-nowrap border-b-2 -mb-px cursor-pointer transition-colors ${
              sectionTab === 'all'
                ? 'border-amber-400 text-zinc-50'
                : 'border-transparent text-zinc-500 hover:text-zinc-200'
            }`}
          >
            All Recipes{' '}
            <span className="text-[11px] text-zinc-500 ml-0.5 tabular-nums">
              {enrichedCatalog.length}
            </span>
          </button>
          <button
            type="button"
            onClick={() => setSectionTab('sets')}
            className={`px-3 py-2.5 text-xs font-medium whitespace-nowrap border-b-2 -mb-px flex items-center gap-1.5 cursor-pointer transition-colors ${
              sectionTab === 'sets'
                ? 'border-amber-400 text-zinc-50'
                : 'border-transparent text-zinc-500 hover:text-zinc-200'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>Sets &amp; Kits</span>
            <span className="text-[11px] text-zinc-500 tabular-nums">{setsCount}</span>
          </button>
          <button
            type="button"
            onClick={() => setSectionTab('upgrades')}
            className={`px-3 py-2.5 text-xs font-medium whitespace-nowrap border-b-2 -mb-px flex items-center gap-1.5 cursor-pointer transition-colors ${
              sectionTab === 'upgrades'
                ? 'border-amber-400 text-zinc-50'
                : 'border-transparent text-zinc-500 hover:text-zinc-200'
            }`}
          >
            <Swords className="w-3.5 h-3.5" />
            <span>Upgrades</span>
            {upgradeTiersCount > 0 && (
              <span className="text-[11px] text-zinc-500 tabular-nums">{upgradeTiersCount}</span>
            )}
          </button>
        </div>

        {sectionTab !== 'upgrades' && (
          <div className="flex flex-wrap items-center gap-2 pb-2 w-full sm:w-auto">
            <button
              type="button"
              onClick={() => setInStockOnly((v) => !v)}
              className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-medium cursor-pointer tabular-nums transition-colors ${
                inStockOnly
                  ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                  : 'bg-[#141418] border-white/[0.08] text-zinc-400 hover:text-zinc-200'
              }`}
            >
              In stock ({readyWaresUnits})
            </button>
            {manualCount > 0 && (
              <button
                type="button"
                onClick={() => setManualOnly((v) => !v)}
                className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-medium cursor-pointer tabular-nums transition-colors ${
                  manualOnly
                    ? 'bg-amber-500/15 border-amber-500/40 text-amber-200'
                    : 'bg-[#141418] border-white/[0.08] text-zinc-400 hover:text-zinc-200'
                }`}
              >
                Manual ({manualCount})
              </button>
            )}
            <SearchInput
              value={search}
              onChange={setSearch}
              placeholder={sectionTab === 'sets' ? 'Search sets...' : 'Filter recipes...'}
              className="flex-1 sm:w-52"
            />
          </div>
        )}
      </div>

      {sectionTab === 'upgrades' ? (
        <WeaponUpgradesSection />
      ) : (
        <>
          {/* Category & Tier Filter Strip (for All Recipes section) */}
          {sectionTab === 'all' && (
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center gap-1">
                {['All', ...categories].map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => {
                      setCatFilter(cat);
                      setSubFilter('All');
                    }}
                    className={`px-2.5 py-1 rounded-md text-xs font-medium cursor-pointer transition-colors ${
                      catFilter === cat
                        ? 'bg-white/[0.09] text-zinc-50'
                        : 'text-zinc-500 hover:text-zinc-200 hover:bg-white/[0.04]'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>

              {catFilter !== 'All' && (
                <div className="px-3.5 py-2 rounded-xl bg-[#0f0f12] border border-white/[0.07] flex flex-wrap items-center justify-between gap-2.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[10px] font-medium uppercase tracking-wider text-zinc-500 mr-1">
                      {catFilter} Tiers
                    </span>
                    <button
                      type="button"
                      onClick={() => setSubFilter('All')}
                      className={`px-2 py-0.5 rounded text-xs cursor-pointer transition-colors ${
                        subFilter === 'All'
                          ? 'bg-white/[0.1] text-zinc-100 font-medium'
                          : 'text-zinc-500 hover:text-zinc-200'
                      }`}
                    >
                      All
                    </button>
                    {(subCategories[catFilter] || []).map((tier) => (
                      <span
                        key={tier}
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs transition-colors ${
                          subFilter === tier
                            ? 'bg-amber-500/15 text-amber-200 border border-amber-500/35'
                            : 'bg-[#141418] text-zinc-300 border border-white/[0.07]'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => setSubFilter(tier)}
                          className="cursor-pointer"
                        >
                          {tier}
                        </button>
                        {canEditRecipes && (
                          <button
                            type="button"
                            onClick={() => handleRemoveTier(catFilter, tier)}
                            title={`Remove ${tier} tier`}
                            className="text-zinc-500 hover:text-rose-400 ml-0.5 cursor-pointer"
                          >
                            ×
                          </button>
                        )}
                      </span>
                    ))}
                  </div>

                  {canEditRecipes && (
                    <form onSubmit={handleAddTier} className="flex items-center gap-1.5">
                      <input
                        type="text"
                        value={inlineNewSubCat}
                        onChange={(e) => setInlineNewSubCat(e.target.value)}
                        placeholder="New tier..."
                        className="w-28 px-2 py-1 rounded-md bg-[#141418] border border-white/[0.08] text-xs text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-white/[0.2]"
                      />
                      <button
                        type="submit"
                        className="px-2.5 py-1 rounded-md bg-white/[0.08] hover:bg-white/[0.14] text-zinc-200 font-medium text-xs cursor-pointer transition-colors"
                      >
                        + Tier
                      </button>
                    </form>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Empty State */}
          {filteredItems.length === 0 ? (
            <div className="py-12 text-center space-y-2.5 border border-dashed border-white/[0.08] rounded-xl bg-[#0f0f12]">
              {sectionTab === 'sets' ? (
                <>
                  <Layers className="w-6 h-6 text-zinc-500 mx-auto" />
                  <p className="text-xs font-medium text-zinc-200">
                    {setsCount === 0
                      ? 'No Armor Sets or Kits created yet'
                      : 'No sets match your search.'}
                  </p>
                  <p className="text-[11px] text-zinc-500 max-w-md mx-auto">
                    Bundle multiple weapons, shields, or armor pieces into a single set with
                    automatic combined costing — or set a custom bundle price.
                  </p>
                  {canEditRecipes && setsCount === 0 && (
                    <button
                      type="button"
                      onClick={onCreateNewSet}
                      className="px-3.5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-zinc-950 font-semibold text-xs inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Create First Set</span>
                    </button>
                  )}
                </>
              ) : (
                <p className="text-xs text-zinc-500">No catalog recipes match your filter.</p>
              )}
            </div>
          ) : (
            /* Structured Minimal Catalog Table */
            <div className="bg-[#0f0f12] border border-white/[0.07] rounded-xl overflow-hidden">
              <div className="hidden md:grid grid-cols-12 gap-3 px-4 py-2 bg-white/[0.02] border-b border-white/[0.06] text-[10px] uppercase tracking-wider font-medium text-zinc-500">
                <div className="col-span-6">Item &amp; Recipe</div>
                <div className="col-span-1 text-center">Stock</div>
                <div className="col-span-2 text-right">Cost / Buy-Back</div>
                <div className="col-span-2 text-right">Sell &amp; Margin</div>
                <div className="col-span-1 text-right">Actions</div>
              </div>

              <div className="divide-y divide-white/[0.05]">
                {filteredItems.map((item) => {
                  const isSet = (item.bundleItems || []).length > 0;
                  return (
                    <div
                      key={item.id}
                      className="group/row px-4 py-3 hover:bg-white/[0.025] grid grid-cols-1 md:grid-cols-12 gap-2.5 md:gap-3 items-center transition-colors"
                    >
                      {/* Item Name, Tier, Category & Recipe */}
                      <div className="md:col-span-6 min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          {isSet && (
                            <span className="px-1.5 py-0.5 rounded bg-amber-500/15 text-[9px] font-semibold uppercase tracking-wider text-amber-300">
                              Set
                            </span>
                          )}
                          <span className="text-[13px] font-medium text-zinc-100 truncate">
                            {item.name}
                          </span>
                          {(Number(item.packSize) || 1) > 1 && (
                            <span className="px-1.5 py-0.5 rounded bg-sky-500/10 text-[10px] font-medium text-sky-300 tabular-nums">
                              ×{item.packSize}
                            </span>
                          )}
                          <span className="text-[11px] text-zinc-500">{item.category}</span>
                          {canEditRecipes ? (
                            <select
                              value={item.subCategory || ''}
                              onChange={(e) => quickChangeItemSubCategory(item.id, e.target.value)}
                              title="Change armor/item type"
                              className="px-1.5 py-0.5 rounded bg-[#141418] hover:bg-white/[0.07] border border-white/[0.06] text-[10px] font-medium text-zinc-300 focus:outline-none cursor-pointer transition-colors"
                            >
                              <option value="" className="bg-[#0f0f12] text-zinc-400">
                                No Type
                              </option>
                              {Array.from(
                                new Set([
                                  ...(subCategories[item.category] || []),
                                  ...(item.subCategory ? [item.subCategory] : [])
                                ])
                              ).map((t) => (
                                <option key={t} value={t} className="bg-[#0f0f12] text-zinc-100">
                                  {t}
                                </option>
                              ))}
                            </select>
                          ) : (
                            item.subCategory && (
                              <span className="text-[10px] font-medium text-zinc-400">
                                · {item.subCategory}
                              </span>
                            )
                          )}
                        </div>

                        {isSet ? (
                          <div className="text-[11px] text-zinc-500 leading-relaxed truncate">
                            {[
                              ...item.bundleItems.map((p) => {
                                const child = catalogItems.find((c) => c.id === p.itemId);
                                return `${p.qty}× ${child?.name || p.itemId}`;
                              }),
                              ...(item.recipe || []).map(
                                (r) => `+${r.qty}× ${materialMap[r.materialId]?.name || r.materialId}`
                              )
                            ].join(' · ')}
                          </div>
                        ) : (
                          <div className="text-[11px] text-zinc-500 truncate">
                            {(item.recipe || []).length > 0
                              ? item.recipe
                                  .map(
                                    (r) => `${r.qty}× ${materialMap[r.materialId]?.name || r.materialId}`
                                  )
                                  .join(' + ')
                              : 'No recipe assigned'}
                          </div>
                        )}
                      </div>

                      {/* Mobile meta wrapper / Desktop individual columns */}
                      <div className="md:col-span-1 flex items-center md:justify-center gap-2">
                        <span className="text-[11px] text-zinc-500 md:hidden">Stock</span>
                        {canEditStock ? (
                          <EditableNumberInput
                            allowDelta
                            value={item.stock}
                            min={0}
                            onCommit={(val) => setCatalogStockDirect(item.id, val)}
                            title="Ready in armory — type exact count or +N / -N"
                            className={`w-12 py-1 px-1.5 rounded-md border text-center text-xs font-semibold tabular-nums focus:outline-none transition-colors ${
                              item.stock > 0
                                ? 'bg-emerald-500/10 border-emerald-500/35 text-emerald-300'
                                : 'bg-transparent hover:bg-[#141418] border-white/[0.08] focus:border-white/[0.2] text-zinc-400 focus:text-zinc-100'
                            }`}
                          />
                        ) : (
                          <span className="text-xs text-zinc-400 tabular-nums">{item.stock}</span>
                        )}
                      </div>

                      <div className="md:col-span-2 flex items-center justify-between md:flex-col md:items-end md:justify-center text-xs tabular-nums">
                        <span className="text-[11px] text-zinc-500 md:hidden">Craft Cost</span>
                        <div className="text-right">
                          <div className="text-zinc-300 font-medium">
                            {Math.round(item.materialCost).toLocaleString()}g
                          </div>
                          {item.buyFromCustomerPrice > 0 && (
                            <div className="text-[10px] text-zinc-500">
                              Buy-back {item.buyFromCustomerPrice.toLocaleString()}g
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="md:col-span-2 flex items-center justify-between md:flex-col md:items-end md:justify-center gap-0.5 tabular-nums">
                        <span className="text-[11px] text-zinc-500 md:hidden">Sell &amp; Margin</span>
                        <div className="flex flex-col items-end gap-0.5">
                          {canEditRecipes ? (
                            <div className="flex items-center justify-end gap-1">
                              {item.useCustomPrice ? (
                                <button
                                  type="button"
                                  onClick={() => resetCatalogAutoPrice(item.id)}
                                  title={`Manual price active — click to reset to auto (${item.calculatedPrice}g)`}
                                  className="p-1 rounded text-amber-400 hover:text-zinc-100 hover:bg-white/[0.07] cursor-pointer"
                                >
                                  <RotateCcw className="w-3 h-3" />
                                </button>
                              ) : item.usesFlatLowCostProfit ? (
                                <span
                                  title="Uses the low-cost flat gold profit rule"
                                  className="px-1 py-0.5 rounded bg-sky-500/10 text-[9px] uppercase font-medium text-sky-300"
                                >
                                  Flat
                                </span>
                              ) : (
                                <span className="text-[9px] uppercase font-medium text-zinc-600">
                                  Auto
                                </span>
                              )}
                              <div className="relative">
                                <EditableNumberInput
                                  value={item.sellPrice}
                                  min={0}
                                  onCommit={(val) => setCatalogManualPrice(item.id, val)}
                                  title={
                                    item.useCustomPrice
                                      ? `Manual price (Auto would be ${item.calculatedPrice}g)`
                                      : 'Type to manually adjust sell price'
                                  }
                                  className={`w-18 pl-2 pr-5 py-1 rounded-md text-right text-xs font-semibold focus:outline-none transition-colors ${
                                    item.useCustomPrice
                                      ? 'bg-amber-500/15 border border-amber-500/45 text-amber-200'
                                      : 'bg-[#141418] border border-white/[0.08] focus:border-white/[0.22] text-amber-300'
                                  }`}
                                />
                                <span className="absolute right-1.5 top-1/2 -translate-y-1/2 text-[10px] text-zinc-500 pointer-events-none">
                                  g
                                </span>
                              </div>
                            </div>
                          ) : (
                            <span className="text-amber-200 font-semibold text-xs">
                              {item.sellPrice}g
                            </span>
                          )}
                          {(() => {
                            const netProf = Math.round(item.profitPerUnit || 0);
                            const grossMarginPct =
                              item.sellPrice > 0
                                ? Math.round((netProf / item.sellPrice) * 100)
                                : 0;
                            if (item.sellPrice <= 0 && item.materialCost <= 0) return null;
                            return (
                              <span
                                title={`Profit per unit = Sell (${item.sellPrice}g) − Craft Cost (${Math.round(
                                  item.materialCost
                                )}g) · Gross Margin = Profit ÷ Sell`}
                                className={`text-[10px] font-medium ${
                                  netProf > 0
                                    ? 'text-emerald-400/90'
                                    : netProf < 0
                                    ? 'text-rose-400'
                                    : 'text-zinc-500'
                                }`}
                              >
                                {netProf > 0
                                  ? `+${netProf.toLocaleString()}g · ${grossMarginPct}%`
                                  : netProf < 0
                                  ? `${netProf.toLocaleString()}g · Loss`
                                  : '0g · Break-even'}
                              </span>
                            );
                          })()}
                        </div>
                      </div>

                      <div className="md:col-span-1 flex items-center justify-end gap-0.5">
                        {canEditStock &&
                          Object.keys(item.totalMaterialsMap || {}).length > 0 && (
                            <button
                              type="button"
                              onClick={() => {
                                setCraftTargetItem(item);
                                setCraftQty(1);
                              }}
                              title={`Craft ${item.name} to armory stock (auto-deducts vault materials)`}
                              className="p-1.5 rounded-lg text-zinc-500 hover:text-amber-300 hover:bg-amber-500/10 cursor-pointer transition-colors"
                            >
                              <Hammer className="w-3.5 h-3.5" />
                            </button>
                          )}
                        {canEditRecipes && (
                          <>
                            <button
                              type="button"
                              onClick={() => onEditItem({ ...item })}
                              title="Edit Recipe, Set Pieces & Price"
                              className="p-1.5 rounded-lg text-zinc-500 hover:text-zinc-100 hover:bg-white/[0.06] cursor-pointer transition-colors"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                            <ConfirmDeleteButton
                              onConfirm={() => deleteCatalogItem(item.id)}
                              title={`Delete ${item.name}`}
                              className="p-1.5 rounded-lg text-zinc-600 hover:text-rose-400 hover:bg-rose-500/10 cursor-pointer transition-all opacity-0 group-hover/row:opacity-100 group-focus-within/row:opacity-100"
                            />
                          </>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </>
      )}

      {/* Craft-to-Stock Modal */}
      {craftTargetItem && canEditStock && (() => {
        const liveItem =
          enrichedCatalog.find((c) => c.id === craftTargetItem.id) || craftTargetItem;
        const reqEntries = Object.entries(liveItem.totalMaterialsMap || {}).filter(
          ([, perUnit]) => Number(perUnit) > 0
        );
        let maxCraftable = Infinity;
        const previewRows = reqEntries.map(([matId, perUnit]) => {
          const mat = materialMap[matId];
          const have = Math.max(0, Number(mat?.stock) || 0);
          const per = Math.max(1, Number(perUnit) || 1);
          maxCraftable = Math.min(maxCraftable, Math.floor(have / per));
          const need = per * Math.max(1, Number(craftQty) || 1);
          return {
            materialId: matId,
            name: mat?.name || matId,
            per,
            have,
            need,
            enough: have >= need
          };
        });
        if (!Number.isFinite(maxCraftable)) maxCraftable = 0;
        const parsedCraftQty = Math.max(1, Math.floor(Number(craftQty) || 1));
        const canCraftNow = previewRows.length > 0 && previewRows.every((r) => r.enough);

        return (
          <Modal
            title={`Craft to Stock — ${liveItem.name}`}
            subtitle={`Deducts vault materials and adds directly to armory stock (currently ${liveItem.stock} ready).`}
            maxWidth="max-w-md"
            onClose={() => setCraftTargetItem(null)}
          >
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-3">
                <div className="text-xs text-zinc-400">
                  Max craftable from Vault:{' '}
                  <strong className={maxCraftable > 0 ? 'text-emerald-400' : 'text-rose-400'}>
                    {maxCraftable}
                  </strong>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setCraftQty((q) => Math.max(1, (Number(q) || 1) - 1))}
                    className="p-1.5 rounded-lg bg-[#141418] hover:bg-white/[0.08] border border-white/[0.08] text-zinc-300 cursor-pointer"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <input
                    type="number"
                    min="1"
                    value={craftQty}
                    onChange={(e) => setCraftQty(e.target.value)}
                    className="w-16 py-1.5 px-2 rounded-lg bg-[#141418] border border-white/[0.08] text-center text-xs font-semibold text-zinc-100 tabular-nums focus:outline-none focus:border-white/[0.22]"
                  />
                  <button
                    type="button"
                    onClick={() => setCraftQty((q) => (Number(q) || 1) + 1)}
                    className="p-1.5 rounded-lg bg-[#141418] hover:bg-white/[0.08] border border-white/[0.08] text-zinc-300 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                  {maxCraftable > 1 && (
                    <button
                      type="button"
                      onClick={() => setCraftQty(maxCraftable)}
                      className="px-2 py-1.5 rounded-lg bg-[#141418] hover:bg-white/[0.08] border border-white/[0.08] text-[11px] font-medium text-amber-300 cursor-pointer"
                    >
                      Max ({maxCraftable})
                    </button>
                  )}
                </div>
              </div>

              <div className="rounded-xl bg-[#09090b] border border-white/[0.07] divide-y divide-white/[0.05]">
                {previewRows.map((row) => (
                  <div
                    key={row.materialId}
                    className="px-3 py-2 flex items-center justify-between text-xs tabular-nums"
                  >
                    <span className="text-zinc-300">{row.name}</span>
                    <span className={row.enough ? 'text-emerald-400' : 'text-rose-400 font-medium'}>
                      -{row.need}{' '}
                      <span className="text-zinc-500 font-normal">
                        (have {row.have} → {Math.max(0, row.have - row.need)})
                      </span>
                    </span>
                  </div>
                ))}
              </div>

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setCraftTargetItem(null)}
                  className="px-3 py-2 rounded-lg bg-[#141418] hover:bg-white/[0.07] border border-white/[0.08] text-xs font-medium text-zinc-300 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={!canCraftNow}
                  onClick={() => {
                    if (craftCatalogItemToStock(liveItem.id, parsedCraftQty)) {
                      setCraftTargetItem(null);
                    }
                  }}
                  className="px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:opacity-40 text-zinc-950 font-semibold text-xs inline-flex items-center gap-1.5 cursor-pointer disabled:cursor-not-allowed transition-colors"
                >
                  <Hammer className="w-3.5 h-3.5" />
                  <span>
                    Craft +{parsedCraftQty} to Stock
                  </span>
                </button>
              </div>
            </div>
          </Modal>
        );
      })()}
    </div>
  );
}
