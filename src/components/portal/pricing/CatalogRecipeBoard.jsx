import React, { useState, useMemo } from 'react';
import { Edit3, Layers, Plus, RotateCcw, Swords } from 'lucide-react';
import { useForgeAuth, useForgeLedgerContext } from '../../../context/ForgeContext';
import SearchInput from '../../common/SearchInput';
import ConfirmDeleteButton from '../../common/ConfirmDeleteButton';
import EditableNumberInput from '../../common/EditableNumberInput';
import WeaponUpgradesSection from './WeaponUpgradesSection';

export default function CatalogRecipeBoard({ onEditItem, onCreateNewSet }) {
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
    <div className="bg-[#16161a] border border-zinc-800/70 rounded-2xl p-4 sm:p-5 space-y-4">
      {/* Top Section Bar: All Recipes vs Dedicated Sets & Kits vs Weapon Upgrades */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-800/60 pb-3.5">
        <div className="inline-flex flex-wrap p-1 rounded-xl bg-zinc-950/90 border border-zinc-800/80 text-xs">
          <button
            type="button"
            onClick={() => setSectionTab('all')}
            className={`px-3 py-1.5 rounded-lg font-semibold cursor-pointer transition-colors ${
              sectionTab === 'all'
                ? 'bg-amber-500 text-zinc-950'
                : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            All Recipes ({enrichedCatalog.length})
          </button>
          <button
            type="button"
            onClick={() => setSectionTab('sets')}
            className={`px-3 py-1.5 rounded-lg font-semibold flex items-center gap-1.5 cursor-pointer transition-colors ${
              sectionTab === 'sets'
                ? 'bg-amber-500 text-zinc-950'
                : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>Sets &amp; Kits ({setsCount})</span>
          </button>
          <button
            type="button"
            onClick={() => setSectionTab('upgrades')}
            className={`px-3 py-1.5 rounded-lg font-semibold flex items-center gap-1.5 cursor-pointer transition-colors ${
              sectionTab === 'upgrades'
                ? 'bg-amber-500 text-zinc-950'
                : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <Swords className="w-3.5 h-3.5" />
            <span>
              Upgrades
              {upgradeTiersCount > 0 ? ` (${upgradeTiersCount})` : ''}
            </span>
          </button>
        </div>

        {sectionTab !== 'upgrades' && (
          <div className="flex flex-wrap items-center gap-2.5">
            <label className="flex items-center gap-1.5 text-[11px] text-zinc-400 hover:text-emerald-300 cursor-pointer transition-colors">
              <input
                type="checkbox"
                checked={inStockOnly}
                onChange={(e) => setInStockOnly(e.target.checked)}
                className="accent-emerald-500"
              />
              <span>In stock ({readyWaresUnits})</span>
            </label>
            {manualCount > 0 && (
              <label className="flex items-center gap-1.5 text-[11px] text-zinc-400 hover:text-amber-300 cursor-pointer transition-colors">
                <input
                  type="checkbox"
                  checked={manualOnly}
                  onChange={(e) => setManualOnly(e.target.checked)}
                  className="accent-amber-500"
                />
                <span>Manual ({manualCount})</span>
              </label>
            )}
            <SearchInput
              value={search}
              onChange={setSearch}
              placeholder={sectionTab === 'sets' ? 'Search sets...' : 'Filter recipes...'}
              className="w-full sm:w-56"
            />
          </div>
        )}
      </div>

      {sectionTab === 'upgrades' ? (
        <WeaponUpgradesSection />
      ) : (
        <>

      {/* Category & Tier Filter Bar (for All Recipes section) */}
      {sectionTab === 'all' && (
        <>
          <div className="flex flex-wrap items-center gap-1.5">
            {['All', ...categories].map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => {
                  setCatFilter(cat);
                  setSubFilter('All');
                }}
                className={`px-2.5 py-1 rounded-lg text-xs font-medium cursor-pointer transition-colors ${
                  catFilter === cat
                    ? 'bg-amber-500/15 text-amber-200 border border-amber-500/40'
                    : 'text-zinc-400 border border-transparent hover:text-zinc-200 hover:bg-zinc-900/60'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          {catFilter !== 'All' && (
            <div className="px-3 py-2 rounded-xl bg-zinc-950/60 border border-zinc-800/60 flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500 mr-1">
                  {catFilter} Tiers
                </span>
                <button
                  type="button"
                  onClick={() => setSubFilter('All')}
                  className={`px-2 py-0.5 rounded-md text-xs cursor-pointer transition-colors ${
                    subFilter === 'All'
                      ? 'bg-amber-500/15 text-amber-200 border border-amber-500/35'
                      : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  All
                </button>
                {(subCategories[catFilter] || []).map((tier) => (
                  <span
                    key={tier}
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs transition-colors ${
                      subFilter === tier
                        ? 'bg-amber-500/15 text-amber-200 border border-amber-500/35'
                        : 'bg-zinc-900/60 text-zinc-300 border border-zinc-800/60'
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
                        className="text-zinc-500 hover:text-red-400 ml-0.5 cursor-pointer"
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
                    className="w-28 px-2 py-1 rounded-md bg-zinc-900 border border-zinc-800 text-xs text-zinc-100 focus:outline-none focus:border-amber-500/50"
                  />
                  <button
                    type="submit"
                    className="px-2.5 py-1 rounded-md bg-zinc-800 hover:bg-zinc-700 text-amber-200 font-semibold text-xs cursor-pointer transition-colors"
                  >
                    + Tier
                  </button>
                </form>
              )}
            </div>
          )}
        </>
      )}

      {/* Empty State (especially helpful for Sets & Kits) */}
      {filteredItems.length === 0 ? (
        <div className="py-10 text-center space-y-2.5 border border-dashed border-zinc-800 rounded-xl">
          {sectionTab === 'sets' ? (
            <>
              <Layers className="w-7 h-7 text-amber-400/70 mx-auto" />
              <p className="text-xs font-semibold text-zinc-200">
                {setsCount === 0
                  ? 'No Armor Sets or Kits created yet'
                  : 'No sets match your search.'}
              </p>
              <p className="text-[11px] text-zinc-500 max-w-md mx-auto">
                Bundle multiple weapons, shields, or armor pieces into a single Set with automatic
                combined costing — or set a custom manual bundle price.
              </p>
              {canEditRecipes && setsCount === 0 && (
                <button
                  type="button"
                  onClick={onCreateNewSet}
                  className="px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-zinc-950 font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Create Your First Set</span>
                </button>
              )}
            </>
          ) : (
            <p className="text-xs text-zinc-500">No catalog recipes match your filter.</p>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-3">
          {filteredItems.map((item) => {
            const isSet = (item.bundleItems || []).length > 0;
            return (
              <div
                key={item.id}
                className={`group/card px-4 py-3.5 rounded-xl bg-[#121215] border flex flex-wrap items-center justify-between gap-3 transition-colors ${
                  isSet
                    ? 'border-amber-500/25 hover:border-amber-500/45'
                    : 'border-zinc-800/60 hover:border-zinc-700/80'
                }`}
              >
                <div className="space-y-1.5 min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    {isSet && (
                      <span className="px-1.5 py-0.5 rounded bg-amber-500/15 text-[9px] font-bold uppercase tracking-wider text-amber-300">
                        Set
                      </span>
                    )}
                    <span className="text-[13px] font-serif font-bold text-zinc-100">
                      {item.name}
                    </span>
                    {(Number(item.packSize) || 1) > 1 && (
                      <span className="px-1.5 py-0.5 rounded bg-sky-500/10 text-[10px] font-semibold text-sky-300 tabular-nums">
                        ×{item.packSize}
                      </span>
                    )}
                    <span className="text-[11px] text-zinc-500">{item.category}</span>
                    {canEditRecipes ? (
                      <select
                        value={item.subCategory || ''}
                        onChange={(e) => quickChangeItemSubCategory(item.id, e.target.value)}
                        title="Change armor/item type"
                        className="px-1.5 py-0.5 rounded bg-zinc-900/70 hover:bg-zinc-900 border border-transparent hover:border-zinc-700 text-[10px] font-medium text-amber-300/90 focus:outline-none cursor-pointer transition-colors"
                      >
                        <option value="" className="bg-zinc-950 text-zinc-300">
                          No Type
                        </option>
                        {Array.from(
                          new Set([
                            ...(subCategories[item.category] || []),
                            ...(item.subCategory ? [item.subCategory] : [])
                          ])
                        ).map((t) => (
                          <option key={t} value={t} className="bg-zinc-950 text-amber-200">
                            {t}
                          </option>
                        ))}
                      </select>
                    ) : (
                      item.subCategory && (
                        <span className="text-[10px] font-medium text-amber-300/80">
                          • {item.subCategory}
                        </span>
                      )
                    )}
                  </div>

                  {isSet ? (
                    <div className="text-[11px] text-zinc-400 leading-relaxed">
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
                            .map((r) => `${r.qty}× ${materialMap[r.materialId]?.name || r.materialId}`)
                            .join(' + ')
                        : 'No recipe assigned'}
                    </div>
                  )}
                </div>

                {/* Cost + Inline Stock + Inline Manual Price Control + Actions */}
                <div className="flex items-center gap-3 ml-auto shrink-0">
                  {canEditStock && (
                    <div className="text-center text-[10px] tabular-nums">
                      <div className="text-zinc-500 mb-0.5">Stock</div>
                      <EditableNumberInput
                        allowDelta
                        value={item.stock}
                        min={0}
                        onCommit={(val) => setCatalogStockDirect(item.id, val)}
                        title="Ready in armory — type exact count or +N / -N"
                        className={`w-12 py-0.5 px-1 rounded-md border text-center text-xs font-bold focus:outline-none transition-colors ${
                          item.stock > 0
                            ? 'bg-emerald-500/10 border-emerald-500/35 text-emerald-200'
                            : 'bg-transparent hover:bg-zinc-900 border-zinc-800/80 focus:border-amber-500/60 text-zinc-400 focus:text-zinc-100'
                        }`}
                      />
                    </div>
                  )}

                  <div className="text-right text-[11px] tabular-nums">
                    <div className="text-zinc-500">
                      Cost <span className="text-zinc-300 font-medium">{item.materialCost}g</span>
                    </div>
                    {canEditRecipes ? (
                      <div className="flex items-center justify-end gap-1 mt-0.5">
                        {item.useCustomPrice ? (
                          <button
                            type="button"
                            onClick={() => resetCatalogAutoPrice(item.id)}
                            title={`Manual price active — click to reset to auto (${item.calculatedPrice}g)`}
                            className="p-0.5 rounded text-amber-400 hover:text-zinc-100 hover:bg-zinc-800 cursor-pointer"
                          >
                            <RotateCcw className="w-3 h-3" />
                          </button>
                        ) : (
                          <span className="text-[9px] uppercase font-medium text-zinc-500">Auto</span>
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
                            className={`w-16 pl-1.5 pr-4 py-0.5 rounded-md text-right text-xs font-bold focus:outline-none transition-colors ${
                              item.useCustomPrice
                                ? 'bg-amber-500/15 border border-amber-500/50 text-amber-200'
                                : 'bg-zinc-900/70 border border-zinc-800/80 focus:border-amber-500/60 text-amber-300'
                            }`}
                          />
                          <span className="absolute right-1.5 top-1/2 -translate-y-1/2 text-[10px] text-zinc-500 pointer-events-none">
                            g
                          </span>
                        </div>
                      </div>
                    ) : (
                      <div className="text-amber-300 font-bold">{item.sellPrice}g</div>
                    )}
                  </div>

                  {canEditRecipes && (
                    <div className="flex items-center gap-0.5">
                      <button
                        type="button"
                        onClick={() => onEditItem({ ...item })}
                        title="Edit Recipe, Set Pieces & Price"
                        className="p-1.5 rounded-lg text-zinc-500 hover:text-amber-300 hover:bg-zinc-800/80 cursor-pointer transition-colors"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <ConfirmDeleteButton
                        onConfirm={() => deleteCatalogItem(item.id)}
                        title={`Delete ${item.name}`}
                        className="p-1.5 rounded-lg text-zinc-600 hover:text-red-400 hover:bg-red-950/50 cursor-pointer transition-all opacity-0 group-hover/card:opacity-100 group-focus-within/card:opacity-100"
                      />
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
        </>
      )}
    </div>
  );
}
