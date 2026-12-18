import React, { useState, useMemo, useRef, useEffect } from 'react';
import {
  AlertTriangle,
  ArrowUpDown,
  Camera,
  Flame,
  GripVertical,
  Minus,
  Package,
  Plus,
  RefreshCw,
  RotateCcw,
  ScrollText,
  SlidersHorizontal,
  X,
  Zap
} from 'lucide-react';
import { useForgeAuth, useForgeLedgerContext } from '../../../context/ForgeContext';
import {
  isRareMaterial,
  isOpenBountyMaterial,
  isRoutineLowStock
} from '../../../utils/rareMaterials';
import { formatDwemerConversionLabel } from '../../../utils/dwemerScrap';
import ActionMenu from '../../common/ActionMenu';
import SearchInput from '../../common/SearchInput';
import ConfirmDeleteButton from '../../common/ConfirmDeleteButton';
import EditableNumberInput from '../../common/EditableNumberInput';
import VaultQuickAdd from './VaultQuickAdd';
import VaultScreenshotScanModal from './VaultScreenshotScanModal';

const VAULT_DND_MIME = 'application/x-skyforge-vault-material';
const INTERACTIVE_ELEMENT_SELECTOR =
  'input, button, select, textarea, a, [contenteditable="true"]';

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

    const lead = seg.match(/^([+=-])?\s*(\d+)\s*[x×]?\s+(.+)$/i);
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
  onGenerateParchment
}) {
  const {
    materialCategories,
    resolvedMaterials,
    recalculateIngotCosts,
    updateMaterialBuyPrice,
    updateMaterialLowThreshold,
    resetMaterialThresholdsToDefaults,
    adjustMaterialStock,
    setMaterialStockDirect,
    batchUpdateMaterialStock,
    reorderMaterial,
    resetMaterialOrder,
    deleteMaterial
  } = useForgeLedgerContext();
  const { canEditStock, effectiveAdminUnlocked } = useForgeAuth();
  const canDragVaultItems = Boolean(effectiveAdminUnlocked);

  const [materialCatFilter, setMaterialCatFilter] = useState('All');
  const [lowStockOnly, setLowStockOnly] = useState(false);
  const [search, setSearch] = useState('');
  const [quickCmd, setQuickCmd] = useState('');
  const [showQuickCmd, setShowQuickCmd] = useState(false);
  const [showAddPanel, setShowAddPanel] = useState(false);
  const [scanModalState, setScanModalState] = useState(null); // null | { initialFiles: File[] }
  const [draggingMatId, setDraggingMatId] = useState(null);
  const [dropTarget, setDropTarget] = useState(null);

  const tableContainerRef = useRef(null);
  const draggingMatIdRef = useRef(null);

  const clearDragState = () => {
    draggingMatIdRef.current = null;
    setDraggingMatId(null);
    setDropTarget(null);
  };

  useEffect(() => {
    if (!canDragVaultItems && draggingMatIdRef.current) {
      clearDragState();
    }
  }, [canDragVaultItems]);

  const isVaultDragEvent = (e) => {
    if (draggingMatIdRef.current) return true;
    const types = Array.from(e.dataTransfer?.types || []);
    return types.includes(VAULT_DND_MIME);
  };

  const getDraggedMatId = (e) =>
    draggingMatIdRef.current || e.dataTransfer?.getData(VAULT_DND_MIME) || '';

  const handleRowMouseDownCapture = (e) => {
    if (!canDragVaultItems) return;
    const interactive = e.target?.closest?.(INTERACTIVE_ELEMENT_SELECTOR);
    e.currentTarget.draggable = !interactive;
  };

  const handleRowMouseUpCapture = (e) => {
    if (!canDragVaultItems) return;
    e.currentTarget.draggable = true;
  };

  const handleRowDragStart = (e, mat) => {
    if (!canDragVaultItems) {
      e.preventDefault();
      return;
    }
    if (e.target?.closest?.(INTERACTIVE_ELEMENT_SELECTOR)) {
      e.preventDefault();
      return;
    }
    draggingMatIdRef.current = mat.id;
    setDraggingMatId(mat.id);
    setDropTarget(null);
    if (e.dataTransfer) {
      e.dataTransfer.effectAllowed = 'move';
      e.dataTransfer.setData(VAULT_DND_MIME, mat.id);
      e.dataTransfer.setData('text/plain', mat.name);
    }
  };

  const handleRowDragEnd = (e) => {
    if (canDragVaultItems && e.currentTarget) {
      e.currentTarget.draggable = true;
    }
    clearDragState();
  };

  const handleRowDragOver = (e, cat, targetMat) => {
    if (!canDragVaultItems || !isVaultDragEvent(e)) return;
    e.preventDefault();
    e.stopPropagation();
    if (e.dataTransfer) e.dataTransfer.dropEffect = 'move';
    const activeId = draggingMatIdRef.current;
    if (activeId && activeId === targetMat.id) {
      if (dropTarget) setDropTarget(null);
      return;
    }
    const rect = e.currentTarget.getBoundingClientRect();
    const position = e.clientY < rect.top + rect.height / 2 ? 'before' : 'after';
    setDropTarget((prev) =>
      prev &&
      prev.category === cat &&
      prev.targetId === targetMat.id &&
      prev.position === position &&
      !prev.viaPill
        ? prev
        : { category: cat, targetId: targetMat.id, position }
    );
  };

  const handleRowDrop = (e, cat, targetMat) => {
    if (!canDragVaultItems || !isVaultDragEvent(e)) return;
    e.preventDefault();
    e.stopPropagation();
    const sourceId = getDraggedMatId(e);
    if (sourceId && sourceId !== targetMat.id) {
      const rect = e.currentTarget.getBoundingClientRect();
      const position = e.clientY < rect.top + rect.height / 2 ? 'before' : 'after';
      reorderMaterial({
        sourceId,
        targetId: targetMat.id,
        targetCategory: cat,
        position
      });
    }
    clearDragState();
  };

  const handleGroupHeaderDragOver = (e, cat) => {
    if (!canDragVaultItems || !isVaultDragEvent(e)) return;
    e.preventDefault();
    e.stopPropagation();
    if (e.dataTransfer) e.dataTransfer.dropEffect = 'move';
    setDropTarget((prev) =>
      prev &&
      prev.category === cat &&
      prev.targetId === null &&
      prev.position === 'start' &&
      !prev.viaPill
        ? prev
        : { category: cat, targetId: null, position: 'start' }
    );
  };

  const handleGroupHeaderDrop = (e, cat) => {
    if (!canDragVaultItems || !isVaultDragEvent(e)) return;
    e.preventDefault();
    e.stopPropagation();
    const sourceId = getDraggedMatId(e);
    if (sourceId) {
      reorderMaterial({
        sourceId,
        targetId: null,
        targetCategory: cat,
        position: 'start'
      });
    }
    clearDragState();
  };

  const handleGroupEndDragOver = (e, cat) => {
    if (!canDragVaultItems || !isVaultDragEvent(e)) return;
    e.preventDefault();
    if (e.dataTransfer) e.dataTransfer.dropEffect = 'move';
    setDropTarget((prev) =>
      prev &&
      prev.category === cat &&
      prev.targetId === null &&
      prev.position === 'end' &&
      !prev.viaPill
        ? prev
        : { category: cat, targetId: null, position: 'end' }
    );
  };

  const handleGroupEndDrop = (e, cat) => {
    if (!canDragVaultItems || !isVaultDragEvent(e)) return;
    e.preventDefault();
    const sourceId = getDraggedMatId(e);
    if (sourceId) {
      reorderMaterial({
        sourceId,
        targetId: null,
        targetCategory: cat,
        position: 'end'
      });
    }
    clearDragState();
  };

  const handleCategoryPillDragOver = (e, cat) => {
    if (!canDragVaultItems || !isVaultDragEvent(e)) return;
    e.preventDefault();
    if (e.dataTransfer) e.dataTransfer.dropEffect = 'move';
    setDropTarget((prev) =>
      prev && prev.category === cat && prev.viaPill
        ? prev
        : { category: cat, targetId: null, position: 'end', viaPill: true }
    );
  };

  const handleCategoryPillDragLeave = (e, cat) => {
    if (!canDragVaultItems) return;
    if (!e.currentTarget.contains(e.relatedTarget)) {
      setDropTarget((prev) => (prev && prev.category === cat && prev.viaPill ? null : prev));
    }
  };

  const handleCategoryPillDrop = (e, cat) => {
    if (!canDragVaultItems || !isVaultDragEvent(e)) return;
    e.preventDefault();
    const sourceId = getDraggedMatId(e);
    if (sourceId) {
      reorderMaterial({
        sourceId,
        targetId: null,
        targetCategory: cat,
        position: 'end'
      });
    }
    clearDragState();
  };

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

  const dwarvenIngotMat = useMemo(
    () => resolvedMaterials.find((m) => m.isDwarvenIngot) || null,
    [resolvedMaterials]
  );
  const dwarvenIngotPrice = Number(dwarvenIngotMat?.buyPrice) || 0;

  const vaultSummary = useMemo(() => {
    const totalMatUnits = resolvedMaterials.reduce((s, m) => s + (Number(m.stock) || 0), 0);
    const lowCount = resolvedMaterials.filter((m) => isRoutineLowStock(m)).length;
    return { totalMatUnits, lowCount };
  }, [resolvedMaterials]);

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

  const hasCustomMaterialOrder = useMemo(
    () =>
      resolvedMaterials.some(
        (m) => typeof m.sortOrder === 'number' && Number.isFinite(m.sortOrder)
      ),
    [resolvedMaterials]
  );

  const visibleMaterialGroups = useMemo(() => {
    const q = search.trim().toLowerCase();
    const showEmptyGroupsForDrop =
      canDragVaultItems && Boolean(draggingMatId) && materialCatFilter === 'All' && !lowStockOnly && !q;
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
      .filter((g) => g.items.length > 0 || showEmptyGroupsForDrop);
  }, [
    orderedMaterialCategories,
    materialCatFilter,
    resolvedMaterials,
    lowStockOnly,
    search,
    canDragVaultItems,
    draggingMatId
  ]);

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
    <div className="space-y-4">
      {showAddPanel && canEditStock && (
        <VaultQuickAdd onClose={() => setShowAddPanel(false)} />
      )}

      {/* Clean Vault Materials Sheet */}
      <div
        ref={tableContainerRef}
        className="bg-[#16161a] border border-zinc-800/70 rounded-2xl p-4 sm:p-5 space-y-4"
      >
        {/* Top Bar: Title + Streamlined Actions + Search */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-400 shrink-0">
              <Package className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-serif font-bold text-amber-100 leading-tight">
                Vault Materials{' '}
                <span className="text-xs font-sans font-medium text-zinc-500 tabular-nums">
                  ({resolvedMaterials.length})
                </span>
              </h2>
              <p className="text-[11px] text-zinc-500 mt-0.5">
                {vaultSummary.totalMatUnits.toLocaleString()} units in stock
                {canDragVaultItems && (
                  <span className="text-zinc-400"> • Drag rows to reorder or move groups</span>
                )}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 flex-1 sm:flex-initial justify-end">
            <SearchInput
              value={search}
              onChange={setSearch}
              placeholder="Search materials..."
              className="w-full sm:w-52"
            />

            <button
              type="button"
              onClick={() => setLowStockOnly((prev) => !prev)}
              title="Filter to routine low-stock materials"
              className={`px-2.5 py-1.5 rounded-lg border text-xs flex items-center gap-1.5 cursor-pointer tabular-nums transition-colors ${
                lowStockOnly
                  ? 'bg-amber-500/15 border-amber-500/50 text-amber-200 font-semibold'
                  : 'bg-zinc-900/70 border-zinc-800/80 text-zinc-300 hover:text-amber-200 hover:border-zinc-700'
              }`}
            >
              <AlertTriangle className="w-3.5 h-3.5 text-amber-400/90" />
              <span>{vaultSummary.lowCount} low</span>
            </button>

            {canEditStock && (
              <>
                <button
                  type="button"
                  onClick={() => setShowQuickCmd((prev) => !prev)}
                  title="Batch-update stock via quick command (e.g. +120 iron ore, -30 charcoal)"
                  className={`px-2.5 py-1.5 rounded-lg border text-xs font-medium flex items-center gap-1.5 cursor-pointer transition-colors ${
                    showQuickCmd
                      ? 'bg-amber-500/15 border-amber-500/50 text-amber-200'
                      : 'bg-zinc-900/70 border-zinc-800/80 text-zinc-300 hover:text-zinc-100 hover:border-zinc-700'
                  }`}
                >
                  <Zap className="w-3.5 h-3.5 text-amber-400/90" />
                  <span className="hidden md:inline">Quick Cmd</span>
                </button>

                <button
                  type="button"
                  onClick={() => setScanModalState({ initialFiles: [] })}
                  title="Upload or paste (Ctrl+V) a screenshot of your materials to update Vault stock"
                  className="px-2.5 py-1.5 rounded-lg bg-zinc-900/70 hover:bg-zinc-800/80 border border-zinc-800/80 hover:border-zinc-700 text-zinc-200 text-xs font-medium flex items-center gap-1.5 cursor-pointer transition-colors"
                >
                  <Camera className="w-3.5 h-3.5 text-amber-400/90" />
                  <span className="hidden md:inline">Scan</span>
                </button>
              </>
            )}

            {vaultSummary.lowCount > 0 && onGenerateParchment && (
              <button
                type="button"
                onClick={onGenerateParchment}
                title="Generate & copy a Jorrvaskr Restock Parchment listing all needed materials"
                className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-zinc-950 text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <ScrollText className="w-3.5 h-3.5" />
                <span>Parchment ({vaultSummary.lowCount})</span>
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
                    description: 'View or edit ore, fuel & Dwemer scrap pricing formulas',
                    icon: Flame,
                    onClick: onOpenSmeltRecipes
                  },
                  {
                    id: 'reset-targets',
                    label: 'Reset Stock Targets',
                    description: 'Restore default low-stock target levels for all materials',
                    icon: RotateCcw,
                    onClick: resetMaterialThresholdsToDefaults
                  },
                  ...(canDragVaultItems && hasCustomMaterialOrder
                    ? [
                        {
                          id: 'reset-order',
                          label: 'Reset Item Order',
                          description: 'Restore default metal-tier ordering within each group',
                          icon: ArrowUpDown,
                          onClick: resetMaterialOrder
                        }
                      ]
                    : [])
                ]}
              />
            )}
          </div>
        </div>

        {/* Collapsible Fast Batch Stock Command Bar */}
        {canEditStock && showQuickCmd && (
          <form
            onSubmit={handleApplyQuickCmd}
            className="p-3 rounded-xl bg-zinc-950/70 border border-zinc-800/70 space-y-2"
          >
            <div className="flex items-center gap-2">
              <div className="relative flex-1">
                <Zap className="w-3.5 h-3.5 text-amber-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  autoFocus
                  value={quickCmd}
                  onChange={(e) => setQuickCmd(e.target.value)}
                  placeholder='e.g. "+120 iron ore, -30 poor charcoal, =200 steel ingot" + Enter'
                  className="w-full pl-8 pr-8 py-1.5 rounded-lg bg-zinc-900/90 border border-zinc-800 focus:border-amber-500/60 text-xs text-zinc-100 focus:outline-none"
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
                className={`px-3 py-1.5 rounded-lg text-xs font-bold shrink-0 transition-colors ${
                  parsedQuickCmd.valid.length > 0
                    ? 'bg-amber-500 hover:bg-amber-400 text-zinc-950 cursor-pointer'
                    : 'bg-zinc-900 border border-zinc-800 text-zinc-600 cursor-not-allowed'
                }`}
              >
                Apply{parsedQuickCmd.valid.length > 0 ? ` (${parsedQuickCmd.valid.length})` : ''}
              </button>
              <button
                type="button"
                onClick={() => {
                  setQuickCmd('');
                  setShowQuickCmd(false);
                }}
                title="Close Quick Command"
                className="p-1.5 rounded-lg text-zinc-500 hover:text-zinc-200 hover:bg-zinc-900 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            {quickCmd.trim() && (
              <div className="flex flex-wrap items-center gap-1.5 text-[11px] tabular-nums">
                {parsedQuickCmd.valid.map((u, idx) => (
                  <span
                    key={`${u.matId}_${idx}`}
                    className="px-2 py-0.5 rounded-md bg-emerald-500/10 border border-emerald-500/30 text-emerald-200 font-medium"
                  >
                    {u.name}: {u.currentStock} →{' '}
                    <strong className="text-emerald-100">{u.nextStock}</strong>{' '}
                    <span className="opacity-70">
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
                    className="px-2 py-0.5 rounded-md bg-zinc-900 border border-zinc-800 text-zinc-400"
                  >
                    No match for &ldquo;{seg}&rdquo;
                  </span>
                ))}
              </div>
            )}
          </form>
        )}

        {/* Quiet Category Filter Strip */}
        <div className="flex flex-wrap items-center gap-1.5 pb-3 border-b border-zinc-800/60">
          <button
            type="button"
            onClick={() => setMaterialCatFilter('All')}
            className={`px-2.5 py-1 rounded-lg text-xs font-medium cursor-pointer transition-colors ${
              materialCatFilter === 'All'
                ? 'bg-amber-500/15 text-amber-200 border border-amber-500/40'
                : 'text-zinc-400 border border-transparent hover:text-zinc-200 hover:bg-zinc-900/60'
            }`}
          >
            All <span className="opacity-60 tabular-nums">{resolvedMaterials.length}</span>
          </button>
          {orderedMaterialCategories.map((cat) => {
            const isPillDropActive =
              canDragVaultItems && dropTarget?.category === cat && dropTarget?.viaPill;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setMaterialCatFilter(cat)}
                onDragOver={canDragVaultItems ? (e) => handleCategoryPillDragOver(e, cat) : undefined}
                onDragLeave={
                  canDragVaultItems ? (e) => handleCategoryPillDragLeave(e, cat) : undefined
                }
                onDrop={canDragVaultItems ? (e) => handleCategoryPillDrop(e, cat) : undefined}
                title={
                  canDragVaultItems && draggingMatId
                    ? `Drop here to move item into ${cat}`
                    : undefined
                }
                className={`px-2.5 py-1 rounded-lg text-xs font-medium cursor-pointer transition-all ${
                  isPillDropActive
                    ? 'bg-amber-500/30 text-amber-100 border border-amber-400 ring-2 ring-amber-400/60 scale-[1.03]'
                    : materialCatFilter === cat
                    ? 'bg-amber-500/15 text-amber-200 border border-amber-500/40'
                    : canDragVaultItems && draggingMatId
                    ? 'bg-zinc-900/70 text-zinc-300 border border-dashed border-amber-500/40 hover:border-amber-400'
                    : 'text-zinc-400 border border-transparent hover:text-zinc-200 hover:bg-zinc-900/60'
                }`}
              >
                {cat}{' '}
                <span className="opacity-55 tabular-nums">{categoryCounts[cat] || 0}</span>
              </button>
            );
          })}
        </div>

        {/* MATERIALS SPREADSHEET VIEW */}
        {visibleMaterialGroups.length === 0 ? (
          <div className="py-10 text-center text-xs text-zinc-500 border border-dashed border-zinc-800 rounded-xl">
            No vault materials match your current filter.
          </div>
        ) : (
          <div className="space-y-4">
            {visibleMaterialGroups.map(({ cat, items }) => {
              const groupUnits = items.reduce((s, m) => s + (Number(m.stock) || 0), 0);
              const isGroupDropHighlight =
                canDragVaultItems && dropTarget?.category === cat && !dropTarget?.viaPill;
              const isHeaderDropActive =
                isGroupDropHighlight &&
                dropTarget?.targetId === null &&
                dropTarget?.position === 'start';
              const isGroupEndDropActive =
                isGroupDropHighlight &&
                dropTarget?.targetId === null &&
                dropTarget?.position === 'end';

              return (
                <div
                  key={cat}
                  data-vault-group={cat}
                  onDragOver={canDragVaultItems ? (e) => handleGroupEndDragOver(e, cat) : undefined}
                  onDrop={canDragVaultItems ? (e) => handleGroupEndDrop(e, cat) : undefined}
                  onDragLeave={
                    canDragVaultItems
                      ? (e) => {
                          if (!e.currentTarget.contains(e.relatedTarget)) {
                            setDropTarget((prev) =>
                              prev && prev.category === cat && !prev.viaPill ? null : prev
                            );
                          }
                        }
                      : undefined
                  }
                  className={`rounded-xl border overflow-hidden transition-colors ${
                    isGroupDropHighlight
                      ? 'border-amber-500/60 bg-amber-500/[0.03]'
                      : 'border-zinc-800/60 bg-[#121215]'
                  }`}
                >
                  <div
                    onDragOver={
                      canDragVaultItems ? (e) => handleGroupHeaderDragOver(e, cat) : undefined
                    }
                    onDrop={canDragVaultItems ? (e) => handleGroupHeaderDrop(e, cat) : undefined}
                    className={`relative px-4 py-2.5 border-b border-zinc-800/60 grid grid-cols-12 gap-2 items-center text-[10px] uppercase tracking-wider font-semibold text-zinc-500 transition-colors ${
                      isHeaderDropActive ? 'bg-amber-500/15' : 'bg-zinc-900/45'
                    }`}
                  >
                    {isHeaderDropActive && (
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-x-2 -bottom-px h-0.5 bg-amber-400 rounded-full shadow-[0_0_8px_rgba(251,191,36,0.85)] z-10"
                      />
                    )}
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

                  <div className="relative divide-y divide-zinc-800/40">
                    {items.length === 0 ? (
                      <div className="px-3.5 py-4 text-center text-xs text-amber-200/80 bg-amber-500/[0.04]">
                        Drop here to move into <strong className="text-amber-200">{cat}</strong>
                      </div>
                    ) : (
                      items.map((mat) => {
                        const isRare = isRareMaterial(mat);
                        const isOpenBounty = !isRare && isOpenBountyMaterial(mat);
                        const isLow = isRoutineLowStock(mat);
                        const isDragging = canDragVaultItems && draggingMatId === mat.id;
                        const showDropBefore =
                          isGroupDropHighlight &&
                          dropTarget?.targetId === mat.id &&
                          dropTarget?.position === 'before';
                        const showDropAfter =
                          isGroupDropHighlight &&
                          dropTarget?.targetId === mat.id &&
                          dropTarget?.position === 'after';

                        return (
                          <div
                            key={mat.id}
                            data-vault-row-id={mat.id}
                            draggable={canDragVaultItems}
                            onMouseDownCapture={
                              canDragVaultItems ? handleRowMouseDownCapture : undefined
                            }
                            onMouseUpCapture={
                              canDragVaultItems ? handleRowMouseUpCapture : undefined
                            }
                            onDragStart={
                              canDragVaultItems ? (e) => handleRowDragStart(e, mat) : undefined
                            }
                            onDragEnd={canDragVaultItems ? handleRowDragEnd : undefined}
                            onDragOver={
                              canDragVaultItems ? (e) => handleRowDragOver(e, cat, mat) : undefined
                            }
                            onDrop={
                              canDragVaultItems ? (e) => handleRowDrop(e, cat, mat) : undefined
                            }
                            className={`relative group/row px-4 py-2.5 grid grid-cols-12 gap-2 items-center transition-colors ${
                              isDragging
                                ? 'opacity-40 bg-amber-500/5'
                                : 'hover:bg-zinc-900/50'
                            }`}
                          >
                            {showDropBefore && (
                              <div
                                aria-hidden="true"
                                className="pointer-events-none absolute inset-x-2 -top-px h-0.5 bg-amber-400 rounded-full shadow-[0_0_8px_rgba(251,191,36,0.85)] z-10"
                              />
                            )}
                            {showDropAfter && (
                              <div
                                aria-hidden="true"
                                className="pointer-events-none absolute inset-x-2 -bottom-px h-0.5 bg-amber-400 rounded-full shadow-[0_0_8px_rgba(251,191,36,0.85)] z-10"
                              />
                            )}

                            {/* Name + Drag Handle (Admin) + Status + Badges */}
                            <div className="col-span-4 flex items-center gap-2 min-w-0">
                              {canDragVaultItems && (
                                <span
                                  title="Drag to reorder or move to another group"
                                  aria-label={`Drag ${mat.name}`}
                                  className="-ml-1 p-0.5 rounded text-zinc-600 group-hover/row:text-amber-400/90 cursor-grab active:cursor-grabbing shrink-0 transition-colors"
                                >
                                  <GripVertical className="w-3.5 h-3.5" />
                                </span>
                              )}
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
                                  className="px-1.5 py-0.5 rounded bg-violet-500/10 text-[9px] font-semibold uppercase tracking-wider text-violet-300/90 shrink-0"
                                >
                                  Rare
                                </span>
                              )}
                              {isOpenBounty && (
                                <span
                                  title="Open bounty — always buying any quantity at unit pay rate"
                                  className="px-1.5 py-0.5 rounded bg-teal-500/10 text-[9px] font-semibold uppercase tracking-wider text-teal-300/90 shrink-0"
                                >
                                  Any Qty
                                </span>
                              )}
                              {mat.isDwemerScrap && mat.dwemerConversion && (
                                <button
                                  type="button"
                                  tabIndex={-1}
                                  onClick={() => onOpenSmeltRecipes?.()}
                                  title={`Converts into Dwarven Metal Ingots (${
                                    mat.dwemerConversion.scrapQty
                                  }x → ${mat.dwemerConversion.ingotYield}x). Click to edit ratio in Smelting Recipes.`}
                                  className="px-1.5 py-0.5 rounded bg-amber-500/10 hover:bg-amber-500/20 text-[10px] font-medium text-amber-300/90 cursor-pointer shrink-0 tabular-nums transition-colors"
                                >
                                  {formatDwemerConversionLabel(mat.dwemerConversion)}
                                </button>
                              )}
                            </div>

                            {/* Buy Price Column */}
                            <div className="col-span-2 flex justify-end">
                              {mat.isAutoSmeltedCost ? (
                                <span
                                  title="Auto-calculated from ore & fuel prices"
                                  className="px-2 py-1 rounded-md text-amber-200/90 font-semibold text-xs tabular-nums"
                                >
                                  {mat.buyPrice}g{' '}
                                  <span className="text-[9px] font-medium uppercase text-zinc-500 hidden xl:inline">
                                    Auto
                                  </span>
                                </span>
                              ) : mat.isAutoDwemerPrice && mat.dwemerConversion ? (
                                <span
                                  title={`Auto-calculated from Dwarven Metal Ingot (${dwarvenIngotPrice}g × ${mat.dwemerConversion.ingotYield}/${mat.dwemerConversion.scrapQty}) — edit ratio in Smelting Recipes`}
                                  className="px-2 py-1 rounded-md text-amber-200/90 font-semibold text-xs tabular-nums"
                                >
                                  {mat.buyPrice}g{' '}
                                  <span className="text-[9px] font-medium uppercase text-zinc-500 hidden xl:inline">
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
                                    title={
                                      mat.isDwarvenIngot
                                        ? 'Base price for Dwarven Metal Ingot — Dwemer scrap buy prices auto-calculate from this'
                                        : undefined
                                    }
                                    onCommit={(val) => updateMaterialBuyPrice(mat.id, val)}
                                    onNavigate={(e, dir) => navigateColumn(e, 'price', dir)}
                                    className="w-full pl-2 pr-5 py-1 rounded-md bg-transparent hover:bg-zinc-900/80 border border-transparent hover:border-zinc-800 focus:border-amber-500/60 focus:bg-zinc-950 text-zinc-100 font-semibold text-xs text-right tabular-nums focus:outline-none transition-colors"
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
                                  className="w-14 py-1 px-1.5 rounded-md bg-transparent hover:bg-zinc-900/80 border border-transparent hover:border-zinc-800 focus:border-amber-500/60 focus:bg-zinc-950 text-center text-xs font-medium text-zinc-400 focus:text-zinc-100 tabular-nums focus:outline-none transition-colors"
                                />
                              ) : (
                                <span className="text-xs text-zinc-400 tabular-nums">
                                  {mat.lowThreshold ?? 5}
                                </span>
                              )}
                            </div>

                            {/* Vault Stock Column (core - [qty] + always visible; bulk steppers & delete reveal on row hover) */}
                            <div className="col-span-5 flex items-center justify-end gap-1">
                              {canEditStock && (
                                <>
                                  <button
                                    type="button"
                                    tabIndex={-1}
                                    onClick={() => adjustMaterialStock(mat.id, -10)}
                                    title="Subtract 10"
                                    className="hidden md:inline-flex px-1.5 py-1 rounded-md bg-zinc-900/90 hover:bg-zinc-800 border border-zinc-800/80 text-[10px] font-semibold text-zinc-400 hover:text-red-300 cursor-pointer tabular-nums opacity-0 group-hover/row:opacity-100 group-focus-within/row:opacity-100 transition-opacity"
                                  >
                                    -10
                                  </button>
                                  <button
                                    type="button"
                                    tabIndex={-1}
                                    onClick={() => adjustMaterialStock(mat.id, -1)}
                                    className="p-1.5 rounded-md text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800/80 cursor-pointer transition-colors"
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
                                title="Type exact stock or +N / -N to adjust (Enter or ↑/↓ to step rows)"
                                className={`w-16 py-1 px-2 rounded-md border text-center text-xs font-bold tabular-nums focus:outline-none transition-colors ${
                                  isLow
                                    ? 'bg-amber-500/10 border-amber-500/35 focus:border-amber-400 text-amber-200'
                                    : 'bg-zinc-900/70 border-zinc-800/80 focus:border-amber-500/60 focus:bg-zinc-950 text-zinc-100'
                                }`}
                              />
                              {canEditStock && (
                                <>
                                  <button
                                    type="button"
                                    tabIndex={-1}
                                    onClick={() => adjustMaterialStock(mat.id, 1)}
                                    className="p-1.5 rounded-md text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800/80 cursor-pointer transition-colors"
                                  >
                                    <Plus className="w-3 h-3" />
                                  </button>
                                  <button
                                    type="button"
                                    tabIndex={-1}
                                    onClick={() => adjustMaterialStock(mat.id, 10)}
                                    title="Add 10"
                                    className="hidden sm:inline-flex px-1.5 py-1 rounded-md bg-zinc-900/90 hover:bg-zinc-800 border border-zinc-800/80 text-[10px] font-semibold text-zinc-400 hover:text-amber-200 cursor-pointer tabular-nums opacity-0 group-hover/row:opacity-100 group-focus-within/row:opacity-100 transition-opacity"
                                  >
                                    +10
                                  </button>
                                  <button
                                    type="button"
                                    tabIndex={-1}
                                    onClick={() => adjustMaterialStock(mat.id, 50)}
                                    title="Add 50"
                                    className="hidden xl:inline-flex px-1.5 py-1 rounded-md bg-zinc-900/90 hover:bg-zinc-800 border border-zinc-800/80 text-[10px] font-semibold text-zinc-400 hover:text-emerald-300 cursor-pointer tabular-nums opacity-0 group-hover/row:opacity-100 group-focus-within/row:opacity-100 transition-opacity"
                                  >
                                    +50
                                  </button>
                                  <ConfirmDeleteButton
                                    tabIndex={-1}
                                    onConfirm={() => deleteMaterial(mat.id)}
                                    title={`Remove ${mat.name}`}
                                    className="p-1.5 rounded-md text-zinc-500 hover:text-red-400 hover:bg-red-950/50 ml-0.5 transition-all cursor-pointer opacity-0 group-hover/row:opacity-100 group-focus-within/row:opacity-100"
                                  />
                                </>
                              )}
                            </div>
                          </div>
                        );
                      })
                    )}
                    {isGroupEndDropActive && items.length > 0 && (
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-x-2 bottom-0 h-0.5 bg-amber-400 rounded-full shadow-[0_0_8px_rgba(251,191,36,0.85)] z-10"
                      />
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {scanModalState && canEditStock && (
        <VaultScreenshotScanModal
          initialFiles={scanModalState.initialFiles}
          onClose={() => setScanModalState(null)}
        />
      )}
    </div>
  );
}
