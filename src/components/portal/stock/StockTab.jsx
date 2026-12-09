import React, { useState, useMemo, useRef, useEffect } from 'react';
import {
  AlertTriangle,
  Camera,
  Edit3,
  Flame,
  Layers,
  Minus,
  PackagePlus,
  Plus,
  RefreshCw,
  RotateCcw,
  SlidersHorizontal,
  Target,
  X,
  Zap
} from 'lucide-react';
import { useForgeAuth, useForgeLedgerContext } from '../../../context/ForgeContext';
import {
  isRareMaterial,
  isOpenBountyMaterial,
  isRoutineLowStock,
  getSuggestedRestockQty
} from '../../../utils/rareMaterials';
import ActionMenu from '../../common/ActionMenu';
import SearchInput from '../../common/SearchInput';
import ConfirmDeleteButton from '../../common/ConfirmDeleteButton';
import EditableNumberInput from '../../common/EditableNumberInput';
import VaultQuickAdd from './VaultQuickAdd';
import StockThresholdsModal from './StockThresholdsModal';
import VaultScreenshotScanModal from './VaultScreenshotScanModal';
import EditCatalogItemModal from '../pricing/EditCatalogItemModal';

const HIDE_TIP_STORAGE_KEY = 'skyforge_hide_vault_fast_entry_tip';

/**
 * Parses fast vault stock commands separated by commas or semicolons:
 *   "+120 iron, -20 charcoal, =50 leather"
 *   "120 iron"   -> add 120 to best-matching material
 *   "-15 coke"   -> subtract 15
 *   "=200 steel" -> set exact stock to 200
 *   "iron +50"   -> add 50
 */
function parseVaultBatchCommand(rawInput, materials) {
  const trimmed = String(rawInput || '').trim();
  if (!trimmed) return { valid: [], unmatched: [] };

  const segments = trimmed
    .split(/[,;]+/)
    .map((s) => s.trim())
    .filter(Boolean);

  const valid = [];
  const unmatched = [];

  const findBestMaterial = (queryRaw) => {
    const q = queryRaw.trim().toLowerCase();
    if (!q) return null;
    const exact = materials.find((m) => m.name.toLowerCase() === q);
    if (exact) return exact;
    const starts = materials.find((m) => m.name.toLowerCase().startsWith(q));
    if (starts) return starts;
    const includes = materials.find((m) => m.name.toLowerCase().includes(q));
    if (includes) return includes;
    const words = q.split(/\s+/).filter(Boolean);
    if (words.length > 1) {
      return (
        materials.find((m) => words.every((w) => m.name.toLowerCase().includes(w))) || null
      );
    }
    return null;
  };

  segments.forEach((seg) => {
    let mode = 'delta';
    let amount = 0;
    let query = '';

    // Leading number: "+120 iron", "-20 charcoal", "=50 leather", "120 iron"
    const lead = seg.match(/^([+=-])?\s*(\d+)\s*[x×]?\s+(.+)$/i);
    // Trailing number: "iron +120", "iron -20", "iron =50", "iron 120"
    const trail = !lead ? seg.match(/^(.+?)\s+([+=-])?\s*[x×]?(\d+)$/i) : null;

    if (lead) {
      const sign = lead[1] || '+';
      const num = parseInt(lead[2], 10);
      query = lead[3].trim();
      mode = sign === '=' ? 'set' : 'delta';
      amount = sign === '-' ? -num : num;
    } else if (trail) {
      const sign = trail[2] || '+';
      const num = parseInt(trail[3], 10);
      query = trail[1].trim();
      mode = sign === '=' ? 'set' : 'delta';
      amount = sign === '-' ? -num : num;
    } else {
      unmatched.push(seg);
      return;
    }

    const mat = findBestMaterial(query);
    if (!mat || !Number.isFinite(amount)) {
      unmatched.push(seg);
      return;
    }

    const currentStock = Number(mat.stock) || 0;
    const nextStock = mode === 'set' ? Math.max(0, amount) : Math.max(0, currentStock + amount);
    valid.push({
      matId: mat.id,
      name: mat.name,
      mode,
      amount,
      currentStock,
      nextStock
    });
  });

  return { valid, unmatched };
}

export default function StockTab({
  onOpenSmeltRecipes,
  onOpenSmeltBatch,
  onOpenRestockPurchase
}) {
  const {
    materialCategories,
    categories,
    resolvedMaterials,
    smeltableVaultIngots,
    enrichedCatalog,
    recalculateIngotCosts,
    updateMaterialBuyPrice,
    updateMaterialLowThreshold,
    adjustMaterialStock,
    setMaterialStockDirect,
    batchUpdateMaterialStock,
    deleteMaterial,
    adjustCatalogStock,
    setCatalogStockDirect,
    setCatalogManualPrice,
    resetCatalogAutoPrice
  } = useForgeLedgerContext();
  const { canEditStock, canEditRecipes, canLogSalesPurchases } = useForgeAuth();

  const [stockSubTab, setStockSubTab] = useState('materials');
  const [materialCatFilter, setMaterialCatFilter] = useState('All');
  const [finishedCatFilter, setFinishedCatFilter] = useState('All');
  const [lowStockOnly, setLowStockOnly] = useState(false);
  const [inStockWaresOnly, setInStockWaresOnly] = useState(false);
  const [search, setSearch] = useState('');
  const [quickCmd, setQuickCmd] = useState('');
  const [showAddPanel, setShowAddPanel] = useState(false);
  const [showThresholdsModal, setShowThresholdsModal] = useState(false);
  const [scanModalState, setScanModalState] = useState(null); // null | { initialFiles: File[] }
  const [editingWare, setEditingWare] = useState(null);
  const [hideFastEntryTip, setHideFastEntryTip] = useState(() => {
    try {
      return window.localStorage.getItem(HIDE_TIP_STORAGE_KEY) === 'true';
    } catch {
      return false;
    }
  });

  const tableContainerRef = useRef(null);

  // Allow pasting a screenshot (Win+Shift+S -> Ctrl+V) directly on the Vault page to open the scanner
  useEffect(() => {
    if (!canEditStock || scanModalState) return undefined;
    const handleVaultPaste = (e) => {
      const items = Array.from(e.clipboardData?.items || []);
      const imageFiles = items
        .filter((item) => item.kind === 'file' && item.type.startsWith('image/'))
        .map((item) => item.getAsFile())
        .filter(Boolean);
      if (imageFiles.length > 0) {
        e.preventDefault();
        setScanModalState({ initialFiles: imageFiles });
      }
    };
    window.addEventListener('paste', handleVaultPaste);
    return () => window.removeEventListener('paste', handleVaultPaste);
  }, [canEditStock, scanModalState]);

  const dismissFastEntryTip = () => {
    setHideFastEntryTip(true);
    try {
      window.localStorage.setItem(HIDE_TIP_STORAGE_KEY, 'true');
    } catch {
      // ignore storage errors
    }
  };

  const parsedQuickCmd = useMemo(
    () => parseVaultBatchCommand(quickCmd, resolvedMaterials),
    [quickCmd, resolvedMaterials]
  );

  const handleApplyQuickCmd = (e) => {
    e.preventDefault();
    if (!canEditStock || parsedQuickCmd.valid.length === 0) return;
    if (batchUpdateMaterialStock(parsedQuickCmd.valid)) {
      setQuickCmd('');
    }
  };

  const handleRestockLowStock = () => {
    if (!onOpenRestockPurchase) return;
    const lowItems = resolvedMaterials
      .filter((m) => isRoutineLowStock(m))
      .map((m) => ({ matId: m.id, qty: getSuggestedRestockQty(m) }))
      .filter((item) => item.qty > 0);
    if (lowItems.length === 0) return;
    onOpenRestockPurchase(lowItems, {
      title: `Restock ${lowItems.length} Low-Stock Materials`,
      subtitle: 'Pre-filled to top up every low material to its Min target (adjust any qty).'
    });
  };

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

  const navigateColumn = (e, colName, direction) => {
    const container = tableContainerRef.current;
    if (!container) return;
    const inputs = Array.from(container.querySelectorAll(`input[data-vault-col="${colName}"]`));
    const currentIdx = inputs.indexOf(e.currentTarget);
    if (currentIdx === -1) return;
    const target = inputs[currentIdx + direction];
    if (target) {
      target.focus();
    }
  };

  return (
    <div className="space-y-3.5">
      {showAddPanel && canEditStock && (
        <VaultQuickAdd onClose={() => setShowAddPanel(false)} />
      )}

      {/* Single Clean Fast-Entry Inventory Sheet */}
      <div
        ref={tableContainerRef}
        className="bg-[#18181b] border border-zinc-800/90 rounded-xl p-4 space-y-3.5"
      >
        {/* Unified Top Bar: Materials/Wares Toggle + Actions + Search */}
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="inline-flex p-1 rounded-lg bg-zinc-950 border border-zinc-800 text-xs">
            <button
              type="button"
              onClick={() => setStockSubTab('materials')}
              className={`px-3 py-1.5 rounded font-semibold cursor-pointer ${
                stockSubTab === 'materials'
                  ? 'bg-amber-500 text-zinc-950'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              Materials ({resolvedMaterials.length})
            </button>
            <button
              type="button"
              onClick={() => setStockSubTab('finished')}
              className={`px-3 py-1.5 rounded font-semibold cursor-pointer ${
                stockSubTab === 'finished'
                  ? 'bg-amber-500 text-zinc-950'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              Finished Wares ({enrichedCatalog.length})
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2 flex-1 sm:flex-initial justify-end">
            {stockSubTab === 'materials' && (
              <button
                type="button"
                onClick={() => setLowStockOnly((prev) => !prev)}
                title="Filter to routine low-stock materials"
                className={`px-2.5 py-1.5 rounded-lg border text-xs flex items-center gap-1.5 cursor-pointer tabular-nums transition-colors ${
                  lowStockOnly
                    ? 'bg-amber-500/20 border-amber-500/60 text-amber-200 font-semibold'
                    : 'bg-zinc-950 border-zinc-800 text-amber-300 hover:border-amber-500/40'
                }`}
              >
                <AlertTriangle className="w-3.5 h-3.5" />
                <span>
                  <strong>{vaultSummary.lowCount}</strong> low
                </span>
              </button>
            )}

            {canEditStock && stockSubTab === 'materials' && (
              <button
                type="button"
                onClick={() => setScanModalState({ initialFiles: [] })}
                title="Upload or paste (Ctrl+V) a screenshot of your materials to update Vault stock"
                className="px-3 py-1.5 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/45 text-amber-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <Camera className="w-3.5 h-3.5 text-amber-400" />
                <span>Scan Screenshot</span>
              </button>
            )}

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
                    id: 'edit-thresholds',
                    label: 'Bulk Stock Targets',
                    description: 'Preset buttons & defaults for low-stock targets',
                    icon: Target,
                    onClick: () => setShowThresholdsModal(true)
                  },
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

            <SearchInput
              value={search}
              onChange={setSearch}
              placeholder={
                stockSubTab === 'materials'
                  ? 'Filter ores, ingots, fuel...'
                  : 'Filter finished wares...'
              }
              className="w-full sm:w-52"
            />
          </div>
        </div>

        {/* Fast Batch Stock Command Bar (Materials) */}
        {stockSubTab === 'materials' && canEditStock && (
          <form onSubmit={handleApplyQuickCmd} className="space-y-1.5">
            <div className="flex items-center gap-2">
              <div className="relative flex-1">
                <Zap className="w-3.5 h-3.5 text-amber-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={quickCmd}
                  onChange={(e) => setQuickCmd(e.target.value)}
                  placeholder='Quick stock update: e.g. "+120 iron ore, -30 poor charcoal, =200 steel ingot" + Enter'
                  className="w-full pl-8 pr-8 py-2 rounded-lg bg-zinc-950 border border-zinc-800 focus:border-amber-500/60 text-xs text-zinc-100 focus:outline-none"
                />
                {quickCmd && (
                  <button
                    type="button"
                    onClick={() => setQuickCmd('')}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-zinc-300 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
              <button
                type="submit"
                disabled={parsedQuickCmd.valid.length === 0}
                className={`px-3.5 py-2 rounded-lg text-xs font-bold shrink-0 transition-colors ${
                  parsedQuickCmd.valid.length > 0
                    ? 'bg-amber-500 hover:bg-amber-400 text-zinc-950 cursor-pointer'
                    : 'bg-zinc-900 border border-zinc-800 text-zinc-600 cursor-not-allowed'
                }`}
              >
                Apply{parsedQuickCmd.valid.length > 0 ? ` (${parsedQuickCmd.valid.length})` : ''}
              </button>
            </div>

            {quickCmd.trim() && (
              <div className="flex flex-wrap items-center gap-1.5 text-[11px] tabular-nums">
                {parsedQuickCmd.valid.map((u, idx) => (
                  <span
                    key={`${u.matId}_${idx}`}
                    className="px-2 py-0.5 rounded-md bg-emerald-500/15 border border-emerald-500/35 text-emerald-200 font-medium"
                  >
                    {u.name}: {u.currentStock} →{' '}
                    <strong className="text-emerald-100">{u.nextStock}</strong>{' '}
                    <span className="opacity-75">
                      (
                      {u.mode === 'set'
                        ? `set ${u.amount}`
                        : `${u.amount >= 0 ? '+' : ''}${u.amount}`}
                      )
                    </span>
                  </span>
                ))}
                {parsedQuickCmd.unmatched.map((seg, idx) => (
                  <span
                    key={`un_${idx}`}
                    className="px-2 py-0.5 rounded-md bg-zinc-900 border border-zinc-700 text-zinc-400"
                  >
                    No match for &ldquo;{seg}&rdquo;
                  </span>
                ))}
              </div>
            )}
          </form>
        )}

        {/* Category Pills + Totals */}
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
                    <span className="opacity-60 tabular-nums">({categoryCounts[cat] || 0})</span>
                  </button>
                ))}
              </div>
              <span className="text-[11px] text-zinc-500 tabular-nums">
                <strong className="text-zinc-200">
                  {vaultSummary.totalMatUnits.toLocaleString()}
                </strong>{' '}
                total units
              </span>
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
                <span>In stock only ({vaultSummary.readyWaresUnits} ready)</span>
              </label>
            </>
          )}
        </div>

        {/* Dismissible Fast-Entry Hint */}
        {canEditStock && !hideFastEntryTip && (
          <div className="px-3 py-1.5 rounded-lg bg-zinc-950/70 border border-zinc-800/70 text-[11px] text-zinc-400 flex items-center justify-between gap-2">
            <span>
              <strong className="text-amber-300">Fast Entry:</strong> Type exact numbers, relative{' '}
              <code className="text-amber-200">+50</code> /{' '}
              <code className="text-amber-200">-15</code> deltas, or press{' '}
              <kbd className="px-1.5 py-0.5 rounded bg-zinc-900 border border-zinc-700 text-[10px] text-zinc-200 font-mono">
                Ctrl+V
              </kbd>{' '}
              anywhere here to scan an inventory screenshot. Use{' '}
              <kbd className="px-1.5 py-0.5 rounded bg-zinc-900 border border-zinc-700 text-[10px] text-zinc-200 font-mono">
                Enter
              </kbd>{' '}
              /{' '}
              <kbd className="px-1.5 py-0.5 rounded bg-zinc-900 border border-zinc-700 text-[10px] text-zinc-200 font-mono">
                ↑ ↓
              </kbd>{' '}
              to step rows.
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
                        className="col-span-1 text-center"
                        title="Low-stock alert threshold — click any box to edit directly"
                      >
                        Target
                      </div>
                      <div className="col-span-5 text-right pr-7">Vault Stock</div>
                    </div>

                    <div className="divide-y divide-zinc-800/60">
                      {items.map((mat) => {
                        const isRare = isRareMaterial(mat);
                        const isOpenBounty = !isRare && isOpenBountyMaterial(mat);
                        const isLow = isRoutineLowStock(mat);
                        const isSmeltable = smeltableIdSet.has(mat.id);

                        return (
                          <div
                            key={mat.id}
                            className="px-3.5 py-2 grid grid-cols-12 gap-2 items-center hover:bg-zinc-900/60 transition-colors"
                          >
                            {/* Name + Status + Badges + Smelt Shortcut */}
                            <div className="col-span-4 flex items-center gap-2 min-w-0">
                              <span
                                title={
                                  isRare
                                    ? 'Extremely rare — always wanted, excluded from routine restock lists'
                                    : isOpenBounty
                                    ? 'Open bounty — buying any quantity available'
                                    : isLow
                                    ? `Low stock (< ${mat.lowThreshold ?? 5})`
                                    : 'Stock level healthy'
                                }
                                className={`w-2 h-2 rounded-full shrink-0 ${
                                  isRare
                                    ? 'bg-violet-400'
                                    : isOpenBounty
                                    ? 'bg-teal-400'
                                    : isLow
                                    ? (Number(mat.stock) || 0) <= 0
                                      ? 'bg-red-400'
                                      : 'bg-amber-400'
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
                                  <EditableNumberInput
                                    data-vault-col="price"
                                    value={mat.buyPrice}
                                    integer={false}
                                    min={0}
                                    onCommit={(val) => updateMaterialBuyPrice(mat.id, val)}
                                    onNavigate={(e, dir) => navigateColumn(e, 'price', dir)}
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

                            {/* Target Column */}
                            <div className="col-span-1 flex justify-center">
                              {canEditStock ? (
                                <EditableNumberInput
                                  data-vault-col="low-threshold"
                                  value={mat.lowThreshold ?? 5}
                                  min={0}
                                  onCommit={(val) => updateMaterialLowThreshold(mat.id, val)}
                                  onNavigate={(e, dir) => navigateColumn(e, 'low-threshold', dir)}
                                  title="Low-stock alert target"
                                  className="w-14 py-1 px-1.5 rounded-md bg-zinc-900/80 border border-zinc-800 focus:border-amber-500 focus:bg-zinc-950 text-center text-xs font-medium text-zinc-300 tabular-nums focus:outline-none transition-colors"
                                />
                              ) : (
                                <span className="text-xs text-zinc-400 tabular-nums">
                                  {mat.lowThreshold ?? 5}
                                </span>
                              )}
                            </div>

                            {/* Vault Stock Column (with +/- delta math + fast steppers) */}
                            <div className="col-span-5 flex items-center justify-end gap-1">
                              {canEditStock && (
                                <>
                                  <button
                                    type="button"
                                    tabIndex={-1}
                                    onClick={() => adjustMaterialStock(mat.id, -10)}
                                    title="Subtract 10"
                                    className="hidden md:inline-flex px-1.5 py-1 rounded-md bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-[10px] font-semibold text-zinc-400 hover:text-red-300 cursor-pointer tabular-nums"
                                  >
                                    -10
                                  </button>
                                  <button
                                    type="button"
                                    tabIndex={-1}
                                    onClick={() => adjustMaterialStock(mat.id, -1)}
                                    className="p-1.5 rounded-md bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-300 cursor-pointer"
                                  >
                                    <Minus className="w-3 h-3" />
                                  </button>
                                </>
                              )}
                              <EditableNumberInput
                                data-vault-col="mat-stock"
                                disabled={!canEditStock}
                                allowDelta
                                value={mat.stock}
                                min={0}
                                onCommit={(val) => setMaterialStockDirect(mat.id, val)}
                                onNavigate={(e, dir) => navigateColumn(e, 'mat-stock', dir)}
                                title="Type exact stock or +N / -N to adjust"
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
                                    className="hidden sm:inline-flex px-1.5 py-1 rounded-md bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-[10px] font-semibold text-zinc-400 hover:text-amber-200 cursor-pointer tabular-nums"
                                  >
                                    +10
                                  </button>
                                  <button
                                    type="button"
                                    tabIndex={-1}
                                    onClick={() => adjustMaterialStock(mat.id, 50)}
                                    title="Add 50"
                                    className="hidden xl:inline-flex px-1.5 py-1 rounded-md bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-[10px] font-semibold text-zinc-400 hover:text-emerald-300 cursor-pointer tabular-nums"
                                  >
                                    +50
                                  </button>
                                  <ConfirmDeleteButton
                                    tabIndex={-1}
                                    onConfirm={() => deleteMaterial(mat.id)}
                                    title={`Remove ${mat.name}`}
                                    className="p-1.5 rounded-md text-zinc-500 hover:text-red-400 hover:bg-red-950/50 ml-1 transition-colors cursor-pointer"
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
          /* FINISHED WARES UNIFIED FAST-EDIT SHEET (Inline Price + Stock + Recipe Drawer) */
          <div className="rounded-xl border border-zinc-800/90 bg-zinc-950/40 overflow-hidden">
            <div className="px-3.5 py-2 bg-zinc-900/70 border-b border-zinc-800/90 grid grid-cols-12 gap-2 items-center text-[10px] uppercase tracking-wider font-bold text-zinc-400">
              <div className="col-span-5">Finished Ware</div>
              <div className="col-span-3 text-right pr-1">Sell Price</div>
              <div className="col-span-4 text-right pr-2">Ready in Armory</div>
            </div>

            <div className="divide-y divide-zinc-800/60">
              {filteredFinishedWares.map((item) => (
                <div
                  key={item.id}
                  className="px-3.5 py-2 grid grid-cols-12 gap-2 items-center hover:bg-zinc-900/60 transition-colors"
                >
                  <div className="col-span-5 min-w-0">
                    <div className="text-xs font-semibold text-zinc-100 truncate">
                      {item.name}
                    </div>
                    <div className="text-[10px] text-zinc-500">
                      {item.category}
                      {item.subCategory ? ` • ${item.subCategory}` : ''}
                      {' • '}Cost {item.materialCost}g
                    </div>
                  </div>

                  {/* Inline Sell Price Edit */}
                  <div className="col-span-3 flex items-center justify-end gap-1">
                    {canEditRecipes ? (
                      <>
                        {item.useCustomPrice ? (
                          <button
                            type="button"
                            tabIndex={-1}
                            onClick={() => resetCatalogAutoPrice(item.id)}
                            title={`Manual price — click to reset to auto (${item.calculatedPrice}g)`}
                            className="p-1 rounded text-amber-400 hover:text-zinc-100 hover:bg-zinc-800 cursor-pointer"
                          >
                            <RotateCcw className="w-3 h-3" />
                          </button>
                        ) : (
                          <span className="text-[9px] uppercase font-bold text-zinc-500 hidden sm:inline">
                            Auto
                          </span>
                        )}
                        <div className="relative w-20">
                          <EditableNumberInput
                            data-vault-col="ware-price"
                            value={item.sellPrice}
                            min={0}
                            onCommit={(val) => setCatalogManualPrice(item.id, val)}
                            onNavigate={(e, dir) => navigateColumn(e, 'ware-price', dir)}
                            title={
                              item.useCustomPrice
                                ? `Manual sell price (Auto: ${item.calculatedPrice}g)`
                                : 'Type to set manual sell price'
                            }
                            className={`w-full pl-2 pr-5 py-1 rounded-md border text-right text-xs font-bold tabular-nums focus:outline-none transition-colors ${
                              item.useCustomPrice
                                ? 'bg-amber-500/15 border-amber-500/60 text-amber-200'
                                : 'bg-zinc-900 border-zinc-800 focus:border-amber-500 text-amber-300'
                            }`}
                          />
                          <span className="absolute right-2 top-1/2 -translate-y-1/2 text-[10px] text-zinc-500 pointer-events-none">
                            g
                          </span>
                        </div>
                      </>
                    ) : (
                      <span className="text-xs font-bold text-amber-300 tabular-nums">
                        {item.sellPrice}g
                      </span>
                    )}
                  </div>

                  {/* Ready Stock + Edit Drawer Trigger */}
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
                    <EditableNumberInput
                      data-vault-col="ware-stock"
                      disabled={!canEditStock}
                      allowDelta
                      value={item.stock}
                      min={0}
                      onCommit={(val) => setCatalogStockDirect(item.id, val)}
                      onNavigate={(e, dir) => navigateColumn(e, 'ware-stock', dir)}
                      title="Type exact stock or +N / -N to adjust"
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
                          className="hidden sm:inline-flex px-1.5 py-1 rounded-md bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-[10px] font-semibold text-zinc-400 hover:text-emerald-300 cursor-pointer tabular-nums"
                        >
                          +5
                        </button>
                      </>
                    )}
                    {canEditRecipes && (
                      <button
                        type="button"
                        tabIndex={-1}
                        onClick={() => setEditingWare({ ...item })}
                        title="Edit recipe, price & details"
                        className="p-1.5 rounded-md bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-400 hover:text-amber-300 ml-1 cursor-pointer transition-colors"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {showThresholdsModal && canEditStock && (
        <StockThresholdsModal onClose={() => setShowThresholdsModal(false)} />
      )}

      {scanModalState && canEditStock && (
        <VaultScreenshotScanModal
          initialFiles={scanModalState.initialFiles}
          onClose={() => setScanModalState(null)}
        />
      )}

      {editingWare && canEditRecipes && (
        <EditCatalogItemModal item={editingWare} onClose={() => setEditingWare(null)} />
      )}
    </div>
  );
}
