import React, { useState, useMemo, useRef, useEffect } from 'react';
import {
  AlertTriangle,
  Compass,
  Flame,
  Layers,
  Minus,
  Package,
  PackagePlus,
  Plus,
  RefreshCw,
  SlidersHorizontal,
  X
} from 'lucide-react';
import { useForgeAuth, useForgeLedgerContext } from '../../../context/ForgeContext';
import { buildSalesResourceForecast } from '../../../utils/forecasting';
import {
  isRareMaterial,
  isOpenBountyMaterial,
  isSpecialTierMaterial,
  isRoutineLowStock,
  getSuggestedRestockQty
} from '../../../utils/rareMaterials';
import ActionMenu from '../../common/ActionMenu';
import SearchInput from '../../common/SearchInput';
import ConfirmDeleteButton from '../../common/ConfirmDeleteButton';
import VaultHealthPanel from './VaultHealthPanel';
import VaultQuickAdd from './VaultQuickAdd';

const HIDE_TIP_STORAGE_KEY = 'skyforge_hide_vault_fast_entry_tip';

function fmtRunwayBadge(days) {
  if (!Number.isFinite(days)) return null;
  if (days <= 0) return 'Out';
  if (days < 1) return '<1d';
  return `${days.toFixed(1)}d`;
}

export default function StockTab({
  requestedView,
  onOpenSmeltRecipes,
  onOpenSmeltBatch,
  onOpenRestockPurchase,
  onGenerateParchment
}) {
  const {
    materialCategories,
    categories,
    resolvedMaterials,
    smeltableVaultIngots,
    enrichedCatalog,
    catalogItems,
    sales,
    orders,
    supplyRecords,
    recalculateIngotCosts,
    updateMaterialBuyPrice,
    updateMaterialLowThreshold,
    adjustMaterialStock,
    setMaterialStockDirect,
    deleteMaterial,
    adjustCatalogStock,
    setCatalogStockDirect
  } = useForgeLedgerContext();
  const { canEditStock, canLogSalesPurchases } = useForgeAuth();

  const [vaultView, setVaultView] = useState('inventory'); // 'inventory' | 'health'
  const [stockSubTab, setStockSubTab] = useState('materials');
  const [materialCatFilter, setMaterialCatFilter] = useState('All');
  const [finishedCatFilter, setFinishedCatFilter] = useState('All');
  const [lowStockOnly, setLowStockOnly] = useState(false);
  const [inStockWaresOnly, setInStockWaresOnly] = useState(false);
  const [search, setSearch] = useState('');
  const [showAddPanel, setShowAddPanel] = useState(false);
  const [hideFastEntryTip, setHideFastEntryTip] = useState(() => {
    try {
      return window.localStorage.getItem(HIDE_TIP_STORAGE_KEY) === 'true';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    if (requestedView?.view === 'health' || requestedView?.view === 'inventory') {
      setVaultView(requestedView.view);
    }
  }, [requestedView]);

  const dismissFastEntryTip = () => {
    setHideFastEntryTip(true);
    try {
      window.localStorage.setItem(HIDE_TIP_STORAGE_KEY, 'true');
    } catch {
      // ignore storage errors
    }
  };

  const incomingByMatId = useMemo(() => {
    const map = {};
    (supplyRecords || []).forEach((rec) => {
      if (rec?.status !== 'pending' || !rec.materialId) return;
      map[rec.materialId] = (map[rec.materialId] || 0) + Math.max(0, Number(rec.qty) || 0);
    });
    return map;
  }, [supplyRecords]);

  // Lightweight 7-day forecast for Health tab badge & inline runway pills
  const forecastMeta = useMemo(() => {
    if (sales.length === 0 && orders.every((o) => o.status !== 'pending')) {
      return { shortfallCount: 0, criticalCount: 0, runwayByMatId: {} };
    }
    const res = buildSalesResourceForecast({
      sales,
      enrichedCatalog,
      catalogItems,
      resolvedMaterials,
      orders,
      supplyRecords,
      lookbackDays: 14,
      horizonDays: 7,
      includePendingOrders: true,
      subtractIncomingDeliveries: true
    });
    const runwayByMatId = {};
    let criticalCount = 0;
    let routineShortfallCount = 0;
    res.resourceForecast.forEach((row) => {
      if (isSpecialTierMaterial(row.material) || isSpecialTierMaterial(row.matId)) return;
      if (row.shortfall > 0) routineShortfallCount += 1;
      if (row.urgency === 'critical') criticalCount += 1;
      if (row.shortfall > 0 || (Number.isFinite(row.daysOfCover) && row.daysOfCover < 7)) {
        runwayByMatId[row.matId] = {
          daysOfCover: row.daysOfCover,
          urgency: row.urgency,
          shortfall: row.shortfall
        };
      }
    });
    return {
      shortfallCount: routineShortfallCount,
      criticalCount,
      runwayByMatId
    };
  }, [sales, enrichedCatalog, catalogItems, resolvedMaterials, orders, supplyRecords]);

  const handleRestockLowStock = () => {
    if (!onOpenRestockPurchase) return;
    const lowItems = resolvedMaterials
      .filter((m) => isRoutineLowStock(m))
      .map((m) => {
        const incoming = incomingByMatId[m.id] || 0;
        const suggestedQty = getSuggestedRestockQty(m, incoming);
        return { matId: m.id, qty: suggestedQty };
      })
      .filter((item) => item.qty > 0);
    if (lowItems.length === 0) return;
    onOpenRestockPurchase(lowItems, {
      title: `Restock ${lowItems.length} Low-Stock Materials`,
      subtitle: 'Pre-filled to top up every low material to its Min target (adjust any qty).'
    });
  };

  const tableContainerRef = useRef(null);

  const smeltableIdSet = useMemo(
    () => new Set(smeltableVaultIngots.map((m) => m.id)),
    [smeltableVaultIngots]
  );

  const vaultSummary = useMemo(() => {
    const totalMatUnits = resolvedMaterials.reduce((s, m) => s + (Number(m.stock) || 0), 0);
    const lowCount = resolvedMaterials.filter((m) => isRoutineLowStock(m)).length;
    const readyWaresUnits = enrichedCatalog.reduce((s, c) => s + (Number(c.stock) || 0), 0);
    return { totalMatUnits, lowCount, readyWaresUnits };
  }, [resolvedMaterials, enrichedCatalog]);

  const categoryCounts = useMemo(() => {
    const counts = {};
    resolvedMaterials.forEach((m) => {
      counts[m.category] = (counts[m.category] || 0) + 1;
    });
    return counts;
  }, [resolvedMaterials]);

  const orderedMaterialCategories = useMemo(() => {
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

  const visibleMaterialGroups = useMemo(() => {
    const q = search.trim().toLowerCase();
    return orderedMaterialCategories
      .filter((cat) => materialCatFilter === 'All' || cat === materialCatFilter)
      .map((cat) => {
        const items = resolvedMaterials.filter((m) => {
          if (m.category !== cat) return false;
          if (lowStockOnly && !isRoutineLowStock(m)) return false;
          if (q && !m.name.toLowerCase().includes(q)) return false;
          return true;
        });
        return { cat, items };
      })
      .filter((g) => g.items.length > 0);
  }, [orderedMaterialCategories, materialCatFilter, resolvedMaterials, lowStockOnly, search]);

  const finishedSetsCount = useMemo(
    () => enrichedCatalog.filter((item) => (item.bundleItems || []).length > 0).length,
    [enrichedCatalog]
  );

  const filteredFinishedWares = useMemo(() => {
    const q = search.trim().toLowerCase();
    return enrichedCatalog.filter((item) => {
      if (finishedCatFilter === 'Sets') {
        if ((item.bundleItems || []).length === 0) return false;
      } else if (finishedCatFilter !== 'All' && item.category !== finishedCatFilter) {
        return false;
      }
      if (inStockWaresOnly && (Number(item.stock) || 0) <= 0) return false;
      if (
        q &&
        !item.name.toLowerCase().includes(q) &&
        !(item.subCategory || '').toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [enrichedCatalog, finishedCatFilter, inStockWaresOnly, search]);

  const handleCellKeyDown = (e, colName) => {
    if (e.key !== 'Enter' && e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    e.preventDefault();
    const container = tableContainerRef.current;
    if (!container) return;
    const inputs = Array.from(container.querySelectorAll(`input[data-vault-col="${colName}"]`));
    const currentIdx = inputs.indexOf(e.currentTarget);
    if (currentIdx === -1) return;
    const nextIdx = e.key === 'ArrowUp' ? currentIdx - 1 : currentIdx + 1;
    const target = inputs[nextIdx];
    if (target) {
      target.focus();
      target.select();
    }
  };

  const handleSelectOnFocus = (e) => {
    e.target.select();
  };

  return (
    <div className="space-y-3.5">
      {/* Clean 2-View Vault Header Bar */}
      <div className="bg-[#18181b] border border-zinc-800/90 rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        {/* Primary Segmented Switch: Inventory Sheet vs Health & Forecast */}
        <div className="inline-flex p-1 rounded-lg bg-zinc-950 border border-zinc-800 text-xs">
          <button
            type="button"
            onClick={() => setVaultView('inventory')}
            className={`px-3.5 py-1.5 rounded font-semibold flex items-center gap-1.5 cursor-pointer transition-colors ${
              vaultView === 'inventory'
                ? 'bg-amber-500 text-zinc-950'
                : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <Package className="w-3.5 h-3.5" />
            <span>Inventory Sheet</span>
          </button>
          <button
            type="button"
            onClick={() => setVaultView('health')}
            className={`px-3.5 py-1.5 rounded font-semibold flex items-center gap-1.5 cursor-pointer transition-colors ${
              vaultView === 'health'
                ? 'bg-amber-500 text-zinc-950'
                : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <Flame className="w-3.5 h-3.5" />
            <span>Health &amp; Forecast</span>
            {forecastMeta.shortfallCount > 0 && (
              <span
                className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold tabular-nums ${
                  vaultView === 'health'
                    ? 'bg-zinc-950/20 text-zinc-950'
                    : forecastMeta.criticalCount > 0
                    ? 'bg-red-500/20 text-red-300'
                    : 'bg-amber-500/20 text-amber-300'
                }`}
              >
                {forecastMeta.shortfallCount}
              </span>
            )}
          </button>
        </div>

        {/* Contextual Actions (only for Inventory view — Health view has its own clean controls) */}
        {vaultView === 'inventory' ? (
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1.5 text-xs tabular-nums">
              <button
                type="button"
                onClick={() => {
                  setStockSubTab('materials');
                  setLowStockOnly((prev) => !prev);
                }}
                title="Toggle Low Stock filter"
                className={`px-2.5 py-1 rounded-lg border flex items-center gap-1.5 cursor-pointer transition-colors ${
                  lowStockOnly && stockSubTab === 'materials'
                    ? 'bg-amber-500/20 border-amber-500/60 text-amber-200 font-semibold'
                    : 'bg-zinc-950 border-zinc-800 text-amber-300 hover:border-amber-500/40'
                }`}
              >
                <AlertTriangle className="w-3.5 h-3.5" />
                <span>
                  <strong>{vaultSummary.lowCount}</strong> low
                </span>
              </button>
              <span className="hidden sm:inline-block px-2.5 py-1 rounded-lg bg-zinc-950 border border-zinc-800 text-zinc-400">
                <strong className="text-zinc-100">
                  {vaultSummary.totalMatUnits.toLocaleString()}
                </strong>{' '}
                mat • <strong className="text-emerald-300">{vaultSummary.readyWaresUnits}</strong>{' '}
                ready
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {canLogSalesPurchases && vaultSummary.lowCount > 0 && onOpenRestockPurchase && (
                <button
                  type="button"
                  onClick={handleRestockLowStock}
                  title="Open Quick Purchase pre-filled with all low-stock materials"
                  className="px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-zinc-950 text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors"
                >
                  <PackagePlus className="w-3.5 h-3.5" />
                  <span>Restock Low ({vaultSummary.lowCount})</span>
                </button>
              )}
              {canEditStock && (
                <ActionMenu
                  label="Manage"
                  icon={SlidersHorizontal}
                  items={[
                    {
                      id: 'add-resource',
                      label: showAddPanel ? 'Hide Add Resource' : 'Add New Resource',
                      description: 'Add a custom ore, ingot, pelt, or fuel to the vault',
                      icon: Plus,
                      active: showAddPanel,
                      onClick: () => setShowAddPanel((prev) => !prev)
                    },
                    {
                      id: 'sync-costs',
                      label: 'Sync Ingot Costs',
                      description: 'Recalculate smelted ingot costs from ore & fuel prices',
                      icon: RefreshCw,
                      onClick: recalculateIngotCosts
                    },
                    {
                      id: 'smelt-recipes',
                      label: 'Smelting Recipes',
                      description: 'View or edit ore & fuel smelting formulas',
                      icon: Flame,
                      onClick: onOpenSmeltRecipes
                    }
                  ]}
                />
              )}
            </div>
          </div>
        ) : (
          <div className="text-xs text-zinc-400">
            Resource burn rate, runway alerts, and vault stock history
          </div>
        )}
      </div>

      {/* VIEW 2: UNIFIED HEALTH & FORECAST */}
      {vaultView === 'health' ? (
        <VaultHealthPanel
          onOpenRestockPurchase={onOpenRestockPurchase}
          onOpenSmeltBatch={onOpenSmeltBatch}
          onGenerateParchment={onGenerateParchment}
        />
      ) : (
        /* VIEW 1: CLEAN FAST-ENTRY INVENTORY SHEET */
        <>
          {showAddPanel && canEditStock && (
            <VaultQuickAdd onClose={() => setShowAddPanel(false)} />
          )}

          <div
            ref={tableContainerRef}
            className="bg-[#18181b] border border-zinc-800/90 rounded-xl p-4 space-y-3.5"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="inline-flex p-1 rounded-lg bg-zinc-950 border border-zinc-800 text-xs">
                <button
                  type="button"
                  onClick={() => setStockSubTab('materials')}
                  className={`px-3.5 py-1.5 rounded font-semibold cursor-pointer ${
                    stockSubTab === 'materials'
                      ? 'bg-amber-500 text-zinc-950'
                      : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  Ores, Ingots &amp; Fuel ({resolvedMaterials.length})
                </button>
                <button
                  type="button"
                  onClick={() => setStockSubTab('finished')}
                  className={`px-3.5 py-1.5 rounded font-semibold cursor-pointer ${
                    stockSubTab === 'finished'
                      ? 'bg-amber-500 text-zinc-950'
                      : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  Finished Wares ({enrichedCatalog.length})
                </button>
              </div>

              <SearchInput
                value={search}
                onChange={setSearch}
                placeholder={
                  stockSubTab === 'materials'
                    ? 'Search ores, ingots, fuel...'
                    : 'Search finished wares...'
                }
                className="w-full sm:w-72"
              />
            </div>

            {/* Category Pills */}
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-zinc-800">
              {stockSubTab === 'materials' ? (
                <>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setMaterialCatFilter('All')}
                      className={`px-2.5 py-1 rounded-md text-[11px] font-semibold cursor-pointer transition-colors ${
                        materialCatFilter === 'All'
                          ? 'bg-amber-500/20 text-amber-200 border border-amber-500/50'
                          : 'bg-zinc-950 text-zinc-400 border border-zinc-800 hover:text-zinc-200'
                      }`}
                    >
                      All ({resolvedMaterials.length})
                    </button>
                    {orderedMaterialCategories.map((cat) => (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setMaterialCatFilter(cat)}
                        className={`px-2.5 py-1 rounded-md text-[11px] font-semibold cursor-pointer transition-colors ${
                          materialCatFilter === cat
                            ? 'bg-amber-500/20 text-amber-200 border border-amber-500/50'
                            : 'bg-zinc-950 text-zinc-400 border border-zinc-800 hover:text-zinc-200'
                        }`}
                      >
                        {cat}{' '}
                        <span className="opacity-60 tabular-nums">
                          ({categoryCounts[cat] || 0})
                        </span>
                      </button>
                    ))}
                  </div>
                  <label className="flex items-center gap-1.5 text-[11px] text-zinc-400 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={lowStockOnly}
                      onChange={(e) => setLowStockOnly(e.target.checked)}
                      className="accent-amber-500"
                    />
                    <span>Low stock only</span>
                  </label>
                </>
              ) : (
                <>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setFinishedCatFilter('All')}
                      className={`px-2.5 py-1 rounded-md text-[11px] font-semibold cursor-pointer transition-colors ${
                        finishedCatFilter === 'All'
                          ? 'bg-amber-500/20 text-amber-200 border border-amber-500/50'
                          : 'bg-zinc-950 text-zinc-400 border border-zinc-800 hover:text-zinc-200'
                      }`}
                    >
                      All
                    </button>
                    {finishedSetsCount > 0 && (
                      <button
                        type="button"
                        onClick={() => setFinishedCatFilter('Sets')}
                        className={`px-2.5 py-1 rounded-md text-[11px] font-semibold flex items-center gap-1 cursor-pointer transition-colors ${
                          finishedCatFilter === 'Sets'
                            ? 'bg-amber-500/20 text-amber-200 border border-amber-500/50'
                            : 'bg-zinc-950 text-amber-300/90 border border-amber-500/30 hover:border-amber-500/50'
                        }`}
                      >
                        <Layers className="w-3 h-3" />
                        <span>Sets ({finishedSetsCount})</span>
                      </button>
                    )}
                    {categories.map((cat) => (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setFinishedCatFilter(cat)}
                        className={`px-2.5 py-1 rounded-md text-[11px] font-semibold cursor-pointer transition-colors ${
                          finishedCatFilter === cat
                            ? 'bg-amber-500/20 text-amber-200 border border-amber-500/50'
                            : 'bg-zinc-950 text-zinc-400 border border-zinc-800 hover:text-zinc-200'
                        }`}
                      >
                        {cat}
                      </button>
                    ))}
                  </div>
                  <label className="flex items-center gap-1.5 text-[11px] text-zinc-400 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={inStockWaresOnly}
                      onChange={(e) => setInStockWaresOnly(e.target.checked)}
                      className="accent-emerald-500"
                    />
                    <span>In stock only</span>
                  </label>
                </>
              )}
            </div>

            {/* Dismissible Fast-Entry Hint */}
            {canEditStock && !hideFastEntryTip && (
              <div className="px-3 py-1.5 rounded-lg bg-zinc-950/70 border border-zinc-800/70 text-[11px] text-zinc-400 flex items-center justify-between gap-2">
                <span>
                  <strong className="text-amber-300">Fast Entry:</strong> Click any price or stock
                  box to replace it — press{' '}
                  <kbd className="px-1.5 py-0.5 rounded bg-zinc-900 border border-zinc-700 text-[10px] text-zinc-200 font-mono">
                    Enter
                  </kbd>{' '}
                  or{' '}
                  <kbd className="px-1.5 py-0.5 rounded bg-zinc-900 border border-zinc-700 text-[10px] text-zinc-200 font-mono">
                    ↑ / ↓
                  </kbd>{' '}
                  to move down the column.
                </span>
                <button
                  type="button"
                  onClick={dismissFastEntryTip}
                  title="Dismiss tip"
                  aria-label="Dismiss tip"
                  className="p-0.5 text-zinc-500 hover:text-zinc-200 cursor-pointer shrink-0"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {/* MATERIALS SPREADSHEET VIEW */}
            {stockSubTab === 'materials' ? (
              visibleMaterialGroups.length === 0 ? (
                <div className="py-10 text-center text-xs text-zinc-500 border border-dashed border-zinc-800 rounded-xl">
                  No vault materials match your current filter.
                </div>
              ) : (
                <div className="space-y-4">
                  {visibleMaterialGroups.map(({ cat, items }) => {
                    const groupUnits = items.reduce((s, m) => s + (Number(m.stock) || 0), 0);
                    return (
                      <div
                        key={cat}
                        className="rounded-xl border border-zinc-800/90 bg-zinc-950/40 overflow-hidden"
                      >
                        <div className="px-3.5 py-2 bg-zinc-900/70 border-b border-zinc-800/90 grid grid-cols-12 gap-2 items-center text-[10px] uppercase tracking-wider font-bold text-zinc-400">
                          <div className="col-span-4 flex items-center gap-2">
                            <span className="text-amber-200">{cat}</span>
                            <span className="text-zinc-500 font-normal normal-case tabular-nums">
                              ({groupUnits} units)
                            </span>
                          </div>
                          <div className="col-span-2 text-right pr-1">
                            {cat === 'Smelted Ingots' ? 'Smelt Cost' : 'Buy Price'}
                          </div>
                          <div
                            className="col-span-2 text-center"
                            title="Low-stock alert threshold (highlights amber when stock ≤ Min)"
                          >
                            Min
                          </div>
                          <div className="col-span-4 text-right pr-7">Vault Stock</div>
                        </div>

                        <div className="divide-y divide-zinc-800/60">
                          {items.map((mat) => {
                            const isRare = isRareMaterial(mat);
                            const isOpenBounty = !isRare && isOpenBountyMaterial(mat);
                            const isLow = isRoutineLowStock(mat);
                            const isSmeltable = smeltableIdSet.has(mat.id);
                            const incomingQty = incomingByMatId[mat.id] || 0;
                            const runwayInfo = forecastMeta.runwayByMatId[mat.id] || null;
                            const runwayBadge = runwayInfo
                              ? fmtRunwayBadge(runwayInfo.daysOfCover)
                              : null;

                            return (
                              <div
                                key={mat.id}
                                className="px-3.5 py-2 grid grid-cols-12 gap-2 items-center hover:bg-zinc-900/60 transition-colors"
                              >
                                {/* Name + Status + Rare/Open-Buy/Runway Pill + Incoming + Smelt Shortcut */}
                                <div className="col-span-4 flex items-center gap-2 min-w-0">
                                  <span
                                    title={
                                      isRare
                                        ? 'Extremely rare — always wanted, excluded from routine restock lists'
                                        : isOpenBounty
                                        ? 'Open bounty — buying any quantity available (no fixed restock amount)'
                                        : isLow
                                        ? `Low stock (< ${mat.lowThreshold ?? 5})`
                                        : 'Stock level healthy'
                                    }
                                    className={`w-2 h-2 rounded-full shrink-0 ${
                                      isRare
                                        ? 'bg-violet-400'
                                        : isOpenBounty
                                        ? 'bg-teal-400'
                                        : runwayInfo?.urgency === 'critical'
                                        ? 'bg-red-400'
                                        : isLow
                                        ? 'bg-amber-400'
                                        : 'bg-emerald-400'
                                    }`}
                                  />
                                  <span className="text-xs font-semibold text-zinc-100 truncate">
                                    {mat.name}
                                  </span>
                                  {isRare && (
                                    <span
                                      title="Extremely rare — always wanted, excluded from routine restock lists"
                                      className="px-1.5 py-0.5 rounded bg-violet-500/15 border border-violet-500/35 text-[9px] font-bold uppercase tracking-wider text-violet-300 shrink-0"
                                    >
                                      Rare
                                    </span>
                                  )}
                                  {isOpenBounty && (
                                    <span
                                      title="Open bounty — always buying any quantity at unit pay rate"
                                      className="px-1.5 py-0.5 rounded bg-teal-500/15 border border-teal-500/35 text-[9px] font-bold uppercase tracking-wider text-teal-300 shrink-0"
                                    >
                                      Any Qty
                                    </span>
                                  )}
                                  {runwayBadge && (
                                    <button
                                      type="button"
                                      tabIndex={-1}
                                      onClick={() => setVaultView('health')}
                                      title={`Estimated ${runwayBadge} of runway at current sales pace — click to open Health & Forecast`}
                                      className={`px-1.5 py-0.5 rounded text-[10px] font-bold shrink-0 tabular-nums cursor-pointer transition-colors ${
                                        runwayInfo.urgency === 'critical'
                                          ? 'bg-red-500/15 border border-red-500/40 text-red-300 hover:bg-red-500/25'
                                          : 'bg-amber-500/15 border border-amber-500/35 text-amber-300 hover:bg-amber-500/25'
                                      }`}
                                    >
                                      {runwayBadge}
                                    </button>
                                  )}
                                  {incomingQty > 0 && (
                                    <span
                                      title={`${incomingQty} units pending in Material Deliveries`}
                                      className="px-1.5 py-0.5 rounded bg-sky-500/15 border border-sky-500/35 text-[10px] font-semibold text-sky-300 hidden md:inline-flex items-center gap-0.5 shrink-0 tabular-nums"
                                    >
                                      <Compass className="w-2.5 h-2.5" />+{incomingQty}
                                    </span>
                                  )}
                                  {isSmeltable && canEditStock && (
                                    <button
                                      type="button"
                                      tabIndex={-1}
                                      onClick={() => onOpenSmeltBatch?.(mat.id)}
                                      title={`Smelt ${mat.name}`}
                                      className="px-1.5 py-0.5 rounded bg-amber-500/15 hover:bg-amber-500/30 border border-amber-500/35 text-[10px] font-semibold text-amber-300 flex items-center gap-0.5 cursor-pointer shrink-0"
                                    >
                                      <Flame className="w-2.5 h-2.5" />
                                      <span className="hidden sm:inline">Smelt</span>
                                    </button>
                                  )}
                                </div>

                                {/* Buy Price Column */}
                                <div className="col-span-2 flex justify-end">
                                  {mat.isAutoSmeltedCost ? (
                                    <span
                                      title="Auto-calculated from ore & fuel prices"
                                      className="px-2 py-1 rounded-md bg-zinc-900/90 border border-amber-500/30 text-amber-300 font-bold text-xs tabular-nums"
                                    >
                                      {mat.buyPrice}g{' '}
                                      <span className="text-[9px] font-semibold uppercase text-zinc-500 hidden xl:inline">
                                        Auto
                                      </span>
                                    </span>
                                  ) : canEditStock ? (
                                    <div className="relative w-20">
                                      <input
                                        type="number"
                                        min="0"
                                        data-vault-col="price"
                                        value={mat.buyPrice}
                                        onFocus={handleSelectOnFocus}
                                        onKeyDown={(e) => handleCellKeyDown(e, 'price')}
                                        onChange={(e) =>
                                          updateMaterialBuyPrice(mat.id, e.target.value)
                                        }
                                        className="w-full pl-2 pr-5 py-1 rounded-md bg-zinc-900 border border-zinc-800 focus:border-amber-500 focus:bg-zinc-950 text-zinc-100 font-semibold text-xs text-right tabular-nums focus:outline-none transition-colors"
                                      />
                                      <span className="absolute right-2 top-1/2 -translate-y-1/2 text-[10px] text-zinc-500 pointer-events-none">
                                        g
                                      </span>
                                    </div>
                                  ) : (
                                    <span className="text-xs font-semibold text-zinc-200 tabular-nums">
                                      {mat.buyPrice}g
                                    </span>
                                  )}
                                </div>

                                {/* Min Low-Stock Threshold Column */}
                                <div className="col-span-2 flex justify-center">
                                  {canEditStock ? (
                                    <input
                                      type="number"
                                      min="0"
                                      data-vault-col="low-threshold"
                                      value={mat.lowThreshold ?? 5}
                                      onFocus={handleSelectOnFocus}
                                      onKeyDown={(e) => handleCellKeyDown(e, 'low-threshold')}
                                      onChange={(e) =>
                                        updateMaterialLowThreshold(mat.id, e.target.value)
                                      }
                                      title="Low-stock alert threshold"
                                      className="w-14 py-1 px-1.5 rounded-md bg-zinc-900/80 border border-zinc-800 focus:border-amber-500 focus:bg-zinc-950 text-center text-xs font-medium text-zinc-300 tabular-nums focus:outline-none transition-colors"
                                    />
                                  ) : (
                                    <span className="text-xs text-zinc-400 tabular-nums">
                                      {mat.lowThreshold ?? 5}
                                    </span>
                                  )}
                                </div>

                                {/* Vault Stock Column */}
                                <div className="col-span-4 flex items-center justify-end gap-1">
                                  {canEditStock && (
                                    <button
                                      type="button"
                                      tabIndex={-1}
                                      onClick={() => adjustMaterialStock(mat.id, -1)}
                                      className="p-1.5 rounded-md bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-300 cursor-pointer"
                                    >
                                      <Minus className="w-3 h-3" />
                                    </button>
                                  )}
                                  <input
                                    type="number"
                                    min="0"
                                    data-vault-col="mat-stock"
                                    disabled={!canEditStock}
                                    value={mat.stock}
                                    onFocus={handleSelectOnFocus}
                                    onKeyDown={(e) => handleCellKeyDown(e, 'mat-stock')}
                                    onChange={(e) => setMaterialStockDirect(mat.id, e.target.value)}
                                    className={`w-16 py-1 px-2 rounded-md border text-center text-xs font-bold tabular-nums focus:outline-none transition-colors ${
                                      isLow
                                        ? 'bg-amber-500/10 border-amber-500/40 focus:border-amber-400 text-amber-200'
                                        : 'bg-zinc-900 border-zinc-800 focus:border-amber-500 focus:bg-zinc-950 text-zinc-100'
                                    }`}
                                  />
                                  {canEditStock && (
                                    <>
                                      <button
                                        type="button"
                                        tabIndex={-1}
                                        onClick={() => adjustMaterialStock(mat.id, 1)}
                                        className="p-1.5 rounded-md bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-300 cursor-pointer"
                                      >
                                        <Plus className="w-3 h-3" />
                                      </button>
                                      <button
                                        type="button"
                                        tabIndex={-1}
                                        onClick={() => adjustMaterialStock(mat.id, 10)}
                                        title="Add 10"
                                        className="hidden sm:inline-flex px-1.5 py-1 rounded-md bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-[10px] font-semibold text-zinc-400 hover:text-amber-200 cursor-pointer"
                                      >
                                        +10
                                      </button>
                                      <ConfirmDeleteButton
                                        tabIndex={-1}
                                        onConfirm={() => deleteMaterial(mat.id)}
                                        title={`Remove ${mat.name}`}
                                        className="p-1.5 rounded-md text-zinc-500 hover:text-red-400 hover:bg-red-950/50 ml-1.5 transition-colors cursor-pointer"
                                      />
                                    </>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )
            ) : filteredFinishedWares.length === 0 ? (
              <div className="py-10 text-center text-xs text-zinc-500 border border-dashed border-zinc-800 rounded-xl">
                No finished wares match your current filter.
              </div>
            ) : (
              /* FINISHED WARES SPREADSHEET VIEW */
              <div className="rounded-xl border border-zinc-800/90 bg-zinc-950/40 overflow-hidden">
                <div className="px-3.5 py-2 bg-zinc-900/70 border-b border-zinc-800/90 grid grid-cols-12 gap-2 items-center text-[10px] uppercase tracking-wider font-bold text-zinc-400">
                  <div className="col-span-6">Finished Ware</div>
                  <div className="col-span-2 text-right">Sell Price</div>
                  <div className="col-span-4 text-right pr-2">Ready in Armory</div>
                </div>

                <div className="divide-y divide-zinc-800/60">
                  {filteredFinishedWares.map((item) => (
                    <div
                      key={item.id}
                      className="px-3.5 py-2 grid grid-cols-12 gap-2 items-center hover:bg-zinc-900/60 transition-colors"
                    >
                      <div className="col-span-6 min-w-0">
                        <div className="text-xs font-semibold text-zinc-100 truncate">
                          {item.name}
                        </div>
                        <div className="text-[10px] text-zinc-500">
                          {item.category}
                          {item.subCategory ? ` • ${item.subCategory}` : ''}
                        </div>
                      </div>

                      <div className="col-span-2 text-right text-xs font-bold text-amber-300 tabular-nums">
                        {item.sellPrice}g
                      </div>

                      <div className="col-span-4 flex items-center justify-end gap-1">
                        {canEditStock && (
                          <button
                            type="button"
                            tabIndex={-1}
                            onClick={() => adjustCatalogStock(item.id, -1)}
                            className="p-1.5 rounded-md bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-300 cursor-pointer"
                          >
                            <Minus className="w-3 h-3" />
                          </button>
                        )}
                        <input
                          type="number"
                          min="0"
                          data-vault-col="ware-stock"
                          disabled={!canEditStock}
                          value={item.stock}
                          onFocus={handleSelectOnFocus}
                          onKeyDown={(e) => handleCellKeyDown(e, 'ware-stock')}
                          onChange={(e) => setCatalogStockDirect(item.id, e.target.value)}
                          className={`w-16 py-1 px-2 rounded-md border text-center text-xs font-bold tabular-nums focus:outline-none transition-colors ${
                            item.stock > 0
                              ? 'bg-emerald-500/10 border-emerald-500/40 focus:border-emerald-400 text-emerald-200'
                              : 'bg-zinc-900 border-zinc-800 focus:border-amber-500 focus:bg-zinc-950 text-zinc-100'
                          }`}
                        />
                        {canEditStock && (
                          <>
                            <button
                              type="button"
                              tabIndex={-1}
                              onClick={() => adjustCatalogStock(item.id, 1)}
                              className="p-1.5 rounded-md bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-300 cursor-pointer"
                            >
                              <Plus className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              tabIndex={-1}
                              onClick={() => adjustCatalogStock(item.id, 5)}
                              title="Add 5"
                              className="hidden sm:inline-flex px-1.5 py-1 rounded-md bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-[10px] font-semibold text-zinc-400 hover:text-emerald-200 cursor-pointer"
                            >
                              +5
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
