import React, { useState, useMemo, useRef } from 'react';
import { AlertTriangle, Coins, Plus, Search, Trash2, X, Zap } from 'lucide-react';
import { useForgeLedgerContext, useForgeToast } from '../../../context/ForgeContext';
import { createId } from '../../../utils/formatters';
import { isRoutineLowStock, getSuggestedRestockQty } from '../../../utils/rareMaterials';
import Modal from '../../common/Modal';
import EditableNumberInput from '../../common/EditableNumberInput';

const WORKHORSE_PRIORITY_IDS = [
  'mat_iron_ore',
  'mat_corundum_ore',
  'mat_silver_ore',
  'mat_gold_ore',
  'mat_dwemer_plate',
  'mat_orichalcum_ore',
  'mat_moonstone_ore',
  'mat_quicksilver_ore',
  'mat_malachite_ore',
  'mat_ebony_ore',
  'mat_stalhrim_ore',
  'mat_poor_charcoal',
  'mat_charcoal',
  'mat_briquettes',
  'mat_coke',
  'mat_leather',
  'mat_leather_strips'
];

/**
 * Parses fast keyboard shortcuts like:
 *   "120 iron"  -> { qty: 120, query: "iron" }
 *   "50x charcoal" -> { qty: 50, query: "charcoal" }
 *   "iron 120"  -> { qty: 120, query: "iron" }
 *   "iron"      -> { qty: 1, query: "iron" }
 */
function parseQuickSearch(raw) {
  const trimmed = String(raw || '').trim();
  if (!trimmed) return { qty: 1, query: '', hasExplicitQty: false };

  const leadMatch = trimmed.match(/^(\d+)\s*[x×]?\s+(.+)$/i);
  if (leadMatch) {
    return {
      qty: Math.max(1, parseInt(leadMatch[1], 10) || 1),
      query: leadMatch[2].trim(),
      hasExplicitQty: true
    };
  }

  const trailMatch = trimmed.match(/^(.+?)\s+[x×]?(\d+)$/i);
  if (trailMatch) {
    return {
      qty: Math.max(1, parseInt(trailMatch[2], 10) || 1),
      query: trailMatch[1].trim(),
      hasExplicitQty: true
    };
  }

  return { qty: 1, query: trimmed, hasExplicitQty: false };
}

export default function RecordPurchaseModal({
  initialItems = [],
  modalTitle,
  modalSubtitle,
  onClose
}) {
  const { resolvedMaterials, enrichedCatalog, purchases, recordPurchaseLines } =
    useForgeLedgerContext();
  const { showToast } = useForgeToast();

  const [filterTab, setFilterTab] = useState('materials');
  const [search, setSearch] = useState('');
  const [lowStockOnly, setLowStockOnly] = useState(false);
  const [supplier, setSupplier] = useState('');
  const [updateUnitCost, setUpdateUnitCost] = useState(true);
  const [cart, setCart] = useState(() => {
    if (!Array.isArray(initialItems) || initialItems.length === 0) return [];
    return initialItems
      .map((entry) => {
        const mat = resolvedMaterials.find((m) => m.id === (entry.matId || entry.materialId));
        if (!mat) return null;
        const qty = Math.max(1, Math.ceil(Number(entry.qty) || 1));
        return {
          lineId: createId('pline'),
          targetType: 'existing',
          kind: 'mat',
          targetId: mat.id,
          itemName: mat.name,
          displayKind: mat.category || 'Resource Vault',
          isAutoSmeltedCost: Boolean(mat.isAutoSmeltedCost),
          isAutoDwemerPrice: Boolean(mat.isAutoDwemerPrice),
          qty,
          exactTotal: null,
          unitCost:
            entry.unitCost !== undefined
              ? Math.max(0, Number(entry.unitCost) || 0)
              : Math.max(0, Number(mat.buyPrice) || 0)
        };
      })
      .filter(Boolean);
  });

  // Brand-new item quick form
  const [newName, setNewName] = useState('');
  const [newDest, setNewDest] = useState('material');
  const [newQty, setNewQty] = useState(1);
  const [newUnitCost, setNewUnitCost] = useState(0);

  const listRef = useRef(null);
  const searchInputRef = useRef(null);

  const parsedSearch = useMemo(() => parseQuickSearch(search), [search]);

  const lowStockMaterials = useMemo(
    () => resolvedMaterials.filter((m) => isRoutineLowStock(m)),
    [resolvedMaterials]
  );

  const recentSuppliers = useMemo(() => {
    const seen = new Set();
    const list = [];
    for (const p of purchases) {
      const name = (p.supplier || '').trim();
      if (!name || name === 'Traveling Merchant' || seen.has(name.toLowerCase())) continue;
      seen.add(name.toLowerCase());
      list.push(name);
      if (list.length >= 6) break;
    }
    return list;
  }, [purchases]);

  const filteredMaterials = useMemo(() => {
    const q = parsedSearch.query.toLowerCase();
    const isCatTab =
      filterTab !== 'materials' && filterTab !== 'wares' && filterTab !== 'new';

    return resolvedMaterials
      .filter((m) => {
        if (isCatTab && m.category !== filterTab) return false;
        if (lowStockOnly && !isRoutineLowStock(m)) return false;
        if (!q) return true;
        return m.name.toLowerCase().includes(q) || m.category.toLowerCase().includes(q);
      })
      .sort((a, b) => {
        if (q) {
          const aStarts = a.name.toLowerCase().startsWith(q) ? 0 : 1;
          const bStarts = b.name.toLowerCase().startsWith(q) ? 0 : 1;
          if (aStarts !== bStarts) return aStarts - bStarts;
        }
        // Keep canonical metal tier progression on Ores & Ingots tabs
        if (!q && (filterTab === 'Smelted Ingots' || filterTab === 'Raw Ore')) {
          return 0;
        }
        const ia = WORKHORSE_PRIORITY_IDS.indexOf(a.id);
        const ib = WORKHORSE_PRIORITY_IDS.indexOf(b.id);
        if (ia !== -1 || ib !== -1) {
          if (ia === -1) return 1;
          if (ib === -1) return -1;
          return ia - ib;
        }
        return a.name.localeCompare(b.name);
      });
  }, [resolvedMaterials, filterTab, lowStockOnly, parsedSearch.query]);

  const filteredWares = useMemo(() => {
    const q = parsedSearch.query.toLowerCase();
    return enrichedCatalog
      .filter(
        (c) =>
          !q ||
          c.name.toLowerCase().includes(q) ||
          c.category.toLowerCase().includes(q) ||
          (c.subCategory || '').toLowerCase().includes(q)
      )
      .sort((a, b) => {
        if (q) {
          const aStarts = a.name.toLowerCase().startsWith(q) ? 0 : 1;
          const bStarts = b.name.toLowerCase().startsWith(q) ? 0 : 1;
          if (aStarts !== bStarts) return aStarts - bStarts;
        }
        return a.name.localeCompare(b.name);
      });
  }, [enrichedCatalog, parsedSearch.query]);

  const instantTopMatch = useMemo(() => {
    if (!parsedSearch.query) return null;
    if (filterTab === 'wares') {
      return filteredWares[0] ? { kind: 'cat', item: filteredWares[0] } : null;
    }
    if (filteredMaterials[0]) return { kind: 'mat', item: filteredMaterials[0] };
    if (filteredWares[0]) return { kind: 'cat', item: filteredWares[0] };
    return null;
  }, [parsedSearch.query, filterTab, filteredMaterials, filteredWares]);

  const crossMatchWares = useMemo(() => {
    if (!parsedSearch.query || filterTab === 'wares' || filterTab === 'new') return [];
    return filteredWares.slice(0, 6);
  }, [parsedSearch.query, filterTab, filteredWares]);

  const cartQtyByKey = useMemo(() => {
    const map = {};
    cart.forEach((l) => {
      if (l.targetType === 'existing') {
        const key = `${l.kind}:${l.targetId}`;
        map[key] = (map[key] || 0) + l.qty;
      }
    });
    return map;
  }, [cart]);

  const getLineTotalCost = (l) =>
    l.exactTotal !== undefined && l.exactTotal !== null
      ? l.exactTotal
      : Math.round((Number(l.qty) || 0) * (Number(l.unitCost) || 0));

  const totals = useMemo(() => {
    return cart.reduce(
      (acc, l) => ({
        units: acc.units + l.qty,
        spent: acc.spent + getLineTotalCost(l)
      }),
      { units: 0, spent: 0 }
    );
  }, [cart]);

  const upsertExistingItem = (kind, item, nextQty, isDelta = false) => {
    setCart((prev) => {
      const existing = prev.find(
        (l) => l.targetType === 'existing' && l.kind === kind && l.targetId === item.id
      );
      const finalQty = isDelta
        ? Math.max(0, (existing?.qty || 0) + nextQty)
        : Math.max(0, Math.floor(Number(nextQty) || 0));

      if (finalQty <= 0) {
        return existing ? prev.filter((l) => l.lineId !== existing.lineId) : prev;
      }

      if (existing) {
        return prev.map((l) =>
          l.lineId === existing.lineId ? { ...l, qty: finalQty, exactTotal: null } : l
        );
      }

      return [
        ...prev,
        {
          lineId: createId('pline'),
          targetType: 'existing',
          kind,
          targetId: item.id,
          itemName: item.name,
          displayKind: item.category || (kind === 'mat' ? 'Resource Vault' : 'Catalog Ware'),
          isAutoSmeltedCost: kind === 'mat' ? Boolean(item.isAutoSmeltedCost) : false,
          isAutoDwemerPrice: kind === 'mat' ? Boolean(item.isAutoDwemerPrice) : false,
          qty: finalQty,
          exactTotal: null,
          unitCost:
            kind === 'mat'
              ? Math.max(0, Number(item.buyPrice) || 0)
              : Math.max(0, Number(item.buyFromCustomerPrice) || 0)
        }
      ];
    });
  };

  const handleFillLowStock = () => {
    const additions = lowStockMaterials
      .map((mat) => ({ mat, qty: getSuggestedRestockQty(mat) }))
      .filter((entry) => entry.qty > 0);
    if (additions.length === 0) return;

    setCart((prev) => {
      const next = [...prev];
      additions.forEach(({ mat, qty }) => {
        const idx = next.findIndex(
          (l) => l.targetType === 'existing' && l.kind === 'mat' && l.targetId === mat.id
        );
        if (idx >= 0) {
          next[idx] = { ...next[idx], qty: Math.max(next[idx].qty, qty), exactTotal: null };
        } else {
          next.push({
            lineId: createId('pline'),
            targetType: 'existing',
            kind: 'mat',
            targetId: mat.id,
            itemName: mat.name,
            displayKind: mat.category || 'Resource Vault',
            isAutoSmeltedCost: Boolean(mat.isAutoSmeltedCost),
            isAutoDwemerPrice: Boolean(mat.isAutoDwemerPrice),
            qty,
            exactTotal: null,
            unitCost: Math.max(0, Number(mat.buyPrice) || 0)
          });
        }
      });
      return next;
    });
  };

  const buildNewItemLine = () => {
    const cleanName = newName.trim();
    if (!cleanName) return null;
    return {
      lineId: createId('pline'),
      targetType: 'new',
      dest: newDest,
      itemName: cleanName,
      displayKind: newDest === 'material' ? 'New Resource' : 'Unsorted (New)',
      qty: Math.max(1, Math.floor(Number(newQty) || 1)),
      unitCost: Math.max(0, Number(newUnitCost) || 0)
    };
  };

  const handleAddNewToCart = () => {
    const line = buildNewItemLine();
    if (!line) {
      showToast('Enter a name for the new item first.', 'error');
      return;
    }
    setCart((prev) => [...prev, line]);
    setNewName('');
    setNewQty(1);
    setNewUnitCost(0);
  };

  const handleSetQtyByLineId = (lineId, rawVal) => {
    const qty = Math.max(1, Math.floor(Number(rawVal) || 1));
    setCart((prev) =>
      prev.map((l) => (l.lineId === lineId ? { ...l, qty, exactTotal: null } : l))
    );
  };

  const handleSetUnitCost = (lineId, rawVal) => {
    const unitCost = Math.max(0, Number(rawVal) || 0);
    setCart((prev) =>
      prev.map((l) => (l.lineId === lineId ? { ...l, unitCost, exactTotal: null } : l))
    );
  };

  const handleSetLineTotalCost = (lineId, rawTotal) => {
    const total = Math.max(0, Math.round(Number(rawTotal) || 0));
    setCart((prev) =>
      prev.map((l) => {
        if (l.lineId !== lineId) return l;
        const unitCost = l.qty > 0 ? Math.round((total / l.qty) * 100) / 100 : 0;
        return { ...l, unitCost, exactTotal: total };
      })
    );
  };

  const completePurchase = () => {
    const draftNew = filterTab === 'new' ? buildNewItemLine() : null;
    const rawLines = draftNew ? [...cart, draftNew] : [...cart];
    if (rawLines.length === 0) {
      showToast('Enter a quantity or type something like "120 iron" and press Enter.', 'error');
      return;
    }
    const lines = rawLines.map((l) => ({
      ...l,
      totalCost: getLineTotalCost(l)
    }));
    const ok = recordPurchaseLines({
      lines,
      supplier,
      updateUnitCost
    });
    if (ok) onClose();
  };

  const handleSearchKeyDown = (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      e.preventDefault();
      e.stopPropagation();
      completePurchase();
      return;
    }
    if (e.key === 'Enter') {
      e.preventDefault();
      e.stopPropagation();
      if (instantTopMatch) {
        upsertExistingItem(instantTopMatch.kind, instantTopMatch.item, parsedSearch.qty, true);
        setSearch('');
        searchInputRef.current?.focus();
      }
    }
  };

  const navigateRowQty = (e, direction) => {
    const container = listRef.current;
    if (!container) return;
    const inputs = Array.from(container.querySelectorAll('input[data-buy-qty="true"]'));
    const idx = inputs.indexOf(e.currentTarget);
    if (idx === -1) return;
    const target = inputs[idx + direction];
    if (target) target.focus();
  };

  const handleFormKeyDown = (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      e.preventDefault();
      completePurchase();
    }
  };

  const renderFastRow = (kind, item) => {
    const key = `${kind}:${item.id}`;
    const inCartQty = cartQtyByKey[key] || 0;
    const isMat = kind === 'mat';
    const isLow = isMat && isRoutineLowStock(item);
    const unitPrice = isMat
      ? Math.max(0, Number(item.buyPrice) || 0)
      : Math.max(0, Number(item.buyFromCustomerPrice) || 0);
    const quickSteps = isMat ? [10, 50] : [1, 5];

    return (
      <div
        key={key}
        className={`px-3 py-2 rounded-lg border flex items-center justify-between gap-2 transition-colors ${
          inCartQty > 0
            ? 'bg-emerald-500/[0.09] border-emerald-500/50'
            : 'bg-zinc-950/70 border-zinc-800/85 hover:border-zinc-700'
        }`}
      >
        <button
          type="button"
          tabIndex={-1}
          onClick={() => upsertExistingItem(kind, item, 1, true)}
          className="min-w-0 flex-1 text-left cursor-pointer group"
        >
          <div className="flex items-center gap-1.5">
            {isLow && <span className="w-1.5 h-1.5 rounded-full bg-amber-400 shrink-0" />}
            <span className="text-xs font-semibold text-zinc-100 group-hover:text-emerald-200 truncate">
              {item.name}
            </span>
          </div>
          <div className="text-[10px] text-zinc-400 flex items-center gap-1.5 mt-0.5 tabular-nums">
            <span className="text-emerald-300 font-semibold">{unitPrice}g/ea</span>
            <span>•</span>
            <span>Stock {item.stock}</span>
          </div>
        </button>

        <div className="flex items-center gap-1 shrink-0">
          {quickSteps.map((step) => (
            <button
              key={step}
              type="button"
              tabIndex={-1}
              onClick={() => upsertExistingItem(kind, item, step, true)}
              className="px-1.5 py-1 rounded bg-zinc-900 hover:bg-emerald-500/20 border border-zinc-800 hover:border-emerald-500/40 text-[10px] font-semibold text-zinc-300 hover:text-emerald-200 cursor-pointer tabular-nums"
            >
              +{step}
            </button>
          ))}
          <EditableNumberInput
            data-buy-qty="true"
            value={inCartQty}
            min={0}
            commitOnChange
            emptyDisplaysBlank
            revertOnEmpty={false}
            placeholder="0"
            onCommit={(val) => upsertExistingItem(kind, item, val, false)}
            onNavigate={navigateRowQty}
            className={`w-14 py-1 px-1.5 rounded border text-center text-xs font-bold tabular-nums focus:outline-none ${
              inCartQty > 0
                ? 'bg-emerald-500/15 border-emerald-500/60 text-emerald-200'
                : 'bg-zinc-900 border-zinc-800 focus:border-emerald-500 text-zinc-100'
            }`}
          />
        </div>
      </div>
    );
  };

  return (
    <Modal
      title={modalTitle || 'Quick Buy from Supplier'}
      subtitle={
        modalSubtitle ||
        'Type quantities directly (or type "120 iron" + Enter) — press Ctrl+Enter to finish.'
      }
      titleClassName="text-emerald-300"
      maxWidthClass="max-w-5xl"
      onClose={onClose}
    >
      <div
        onKeyDown={handleFormKeyDown}
        className="grid grid-cols-1 lg:grid-cols-12 overflow-hidden flex-1 min-h-0"
      >
        {/* LEFT COLUMN: Fast Direct-Entry Picker */}
        <div className="lg:col-span-7 p-4 sm:p-5 border-b lg:border-b-0 lg:border-r border-zinc-800 flex flex-col gap-3 overflow-hidden max-h-[58vh] lg:max-h-[76vh]">
          {/* Smart Command Search Bar */}
          <div className="space-y-1.5">
            <div className="relative">
              <Search className="w-4 h-4 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                ref={searchInputRef}
                type="text"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  if (filterTab === 'new') setFilterTab('materials');
                }}
                onKeyDown={handleSearchKeyDown}
                placeholder='Fast add: type "120 iron", "80 charcoal", or "steel sword" + Enter...'
                autoFocus={cart.length === 0}
                className="w-full pl-9 pr-8 py-2.5 rounded-lg bg-zinc-950 border border-zinc-700 focus:border-emerald-500 text-xs text-zinc-100 focus:outline-none"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-zinc-300 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {instantTopMatch && (
              <div className="px-2.5 py-1.5 rounded-lg bg-emerald-500/10 border border-emerald-500/35 flex items-center justify-between gap-2 text-[11px]">
                <span className="text-emerald-200 flex items-center gap-1.5 truncate">
                  <Zap className="w-3 h-3 text-emerald-400 shrink-0" />
                  <span className="truncate">
                    Press{' '}
                    <kbd className="px-1 rounded bg-zinc-900 border border-zinc-700 font-mono text-[10px]">
                      Enter
                    </kbd>{' '}
                    to add{' '}
                    <strong>
                      {parsedSearch.qty}× {instantTopMatch.item.name}
                    </strong>
                  </span>
                </span>
                <button
                  type="button"
                  onClick={() => {
                    upsertExistingItem(
                      instantTopMatch.kind,
                      instantTopMatch.item,
                      parsedSearch.qty,
                      true
                    );
                    setSearch('');
                    searchInputRef.current?.focus();
                  }}
                  className="px-2 py-0.5 rounded bg-emerald-500 text-zinc-950 font-bold text-[10px] shrink-0 cursor-pointer"
                >
                  + Add
                </button>
              </div>
            )}
          </div>

          {/* Fast Category Filter Pills + Fill Low Stock */}
          <div className="flex flex-wrap items-center justify-between gap-1.5">
            <div className="flex flex-wrap items-center gap-1">
              {[
                { id: 'materials', label: 'All Ores & Parts' },
                { id: 'Raw Ore', label: 'Ores' },
                { id: 'Fuel', label: 'Fuel' },
                { id: 'Leather & Pelts', label: 'Leather' },
                { id: 'Smelted Ingots', label: 'Ingots' },
                { id: 'wares', label: 'Trade-In Wares' },
                { id: 'new', label: '+ New' }
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFilterTab(tab.id)}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-semibold cursor-pointer transition-colors ${
                    filterTab === tab.id
                      ? 'bg-emerald-500 text-zinc-950'
                      : 'bg-zinc-950 border border-zinc-800 text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {filterTab !== 'wares' && filterTab !== 'new' && lowStockMaterials.length > 0 && (
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setLowStockOnly((prev) => !prev)}
                  className={`px-2 py-1 rounded-md border text-[10px] font-semibold flex items-center gap-1 cursor-pointer transition-colors ${
                    lowStockOnly
                      ? 'bg-amber-500/20 border-amber-500/50 text-amber-200'
                      : 'bg-zinc-950 border-zinc-800 text-amber-300 hover:border-amber-500/40'
                  }`}
                >
                  <AlertTriangle className="w-3 h-3" />
                  <span>Low ({lowStockMaterials.length})</span>
                </button>
                <button
                  type="button"
                  onClick={handleFillLowStock}
                  title="Add all low-stock materials to ticket up to their Min target"
                  className="px-2 py-1 rounded-md bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/40 text-[10px] font-bold text-emerald-200 cursor-pointer transition-colors"
                >
                  + Fill Low
                </button>
              </div>
            )}
          </div>

          {/* Direct Quantity Entry List */}
          {filterTab !== 'new' ? (
            <div ref={listRef} className="space-y-1.5 overflow-y-auto pr-1 flex-1 min-h-0">
              {filterTab === 'wares' ? (
                filteredWares.length === 0 ? (
                  <div className="py-10 text-center text-xs text-zinc-500">
                    No catalog wares match &ldquo;{parsedSearch.query}&rdquo;.
                  </div>
                ) : (
                  filteredWares.map((ware) => renderFastRow('cat', ware))
                )
              ) : (
                <>
                  {filteredMaterials.length === 0 && crossMatchWares.length === 0 ? (
                    <div className="py-10 text-center text-xs text-zinc-500">
                      No matching ores, parts, or wares found.
                    </div>
                  ) : (
                    <>
                      {filteredMaterials.map((mat) => renderFastRow('mat', mat))}
                      {crossMatchWares.length > 0 && (
                        <div className="pt-2 space-y-1.5">
                          <div className="text-[10px] font-bold uppercase tracking-wider text-zinc-500 px-1">
                            Matching Trade-In Wares
                          </div>
                          {crossMatchWares.map((ware) => renderFastRow('cat', ware))}
                        </div>
                      )}
                    </>
                  )}
                </>
              )}
            </div>
          ) : (
            <div className="p-4 rounded-xl bg-zinc-950/80 border border-zinc-800 space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] text-zinc-400 mb-1">New Item Name</label>
                  <input
                    type="text"
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    placeholder="e.g. Flawless Ruby"
                    autoFocus
                    className="w-full px-3 py-2 rounded-lg bg-zinc-900 border border-zinc-800 focus:border-emerald-500/60 text-xs text-zinc-100 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-zinc-400 mb-1">Add To</label>
                  <select
                    value={newDest}
                    onChange={(e) => setNewDest(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-zinc-900 border border-zinc-800 text-xs text-zinc-100 focus:outline-none"
                  >
                    <option value="material">Resource Vault</option>
                    <option value="catalog">Catalog (Unsorted)</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-12 gap-2.5 items-end">
                <div className="col-span-4">
                  <label className="block text-[11px] text-zinc-400 mb-1">Qty</label>
                  <EditableNumberInput
                    value={newQty}
                    min={1}
                    commitOnChange
                    onCommit={setNewQty}
                    className="w-full px-3 py-2 rounded-lg bg-zinc-900 border border-zinc-800 text-xs text-zinc-100 focus:outline-none"
                  />
                </div>
                <div className="col-span-4">
                  <label className="block text-[11px] text-zinc-400 mb-1">Unit Cost (g)</label>
                  <EditableNumberInput
                    value={newUnitCost}
                    min={0}
                    integer={false}
                    commitOnChange
                    onCommit={setNewUnitCost}
                    placeholder="0"
                    className="w-full px-3 py-2 rounded-lg bg-zinc-900 border border-zinc-800 text-xs text-zinc-100 focus:outline-none"
                  />
                </div>
                <div className="col-span-4">
                  <button
                    type="button"
                    disabled={!newName.trim()}
                    onClick={handleAddNewToCart}
                    className={`w-full py-2 px-3 rounded-lg font-bold text-xs flex items-center justify-center gap-1 ${
                      newName.trim()
                        ? 'bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-500/50 text-emerald-200 cursor-pointer'
                        : 'bg-zinc-900 border border-zinc-800 text-zinc-600 cursor-not-allowed'
                    }`}
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add</span>
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* RIGHT COLUMN: Live Payout & Ticket */}
        <div className="lg:col-span-5 p-4 sm:p-5 bg-zinc-950/60 flex flex-col justify-between gap-3 overflow-hidden max-h-[42vh] lg:max-h-[76vh]">
          {/* Big Clear Payout Banner */}
          <div className="p-3.5 rounded-xl bg-zinc-900/95 border border-amber-500/35 flex items-center justify-between gap-3 shrink-0">
            <div>
              <div className="text-[10px] uppercase tracking-wider font-bold text-zinc-400 flex items-center gap-1">
                <Coins className="w-3 h-3 text-amber-400" />
                <span>Coin to Pay Seller</span>
              </div>
              <div className="text-[11px] text-zinc-500 tabular-nums mt-0.5">
                {totals.units.toLocaleString()} {totals.units === 1 ? 'unit' : 'units'} across{' '}
                {cart.length} {cart.length === 1 ? 'item' : 'items'}
              </div>
            </div>
            <div className="text-2xl font-serif font-bold text-amber-300 tabular-nums">
              {totals.spent.toLocaleString()}g
            </div>
          </div>

          {/* Seller / Supplier Input */}
          <div className="space-y-1.5 shrink-0">
            <input
              type="text"
              value={supplier}
              onChange={(e) => setSupplier(e.target.value)}
              placeholder="Seller name (optional — defaults to Traveling Merchant)"
              className="w-full px-3 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 focus:border-emerald-500/60 text-xs text-zinc-100 focus:outline-none"
            />
            {recentSuppliers.length > 0 && (
              <div className="flex flex-wrap gap-1">
                {recentSuppliers.map((sup) => (
                  <button
                    key={sup}
                    type="button"
                    onClick={() => setSupplier(sup)}
                    className={`px-2 py-0.5 rounded text-[10px] border cursor-pointer ${
                      supplier === sup
                        ? 'bg-emerald-500/20 border-emerald-500/50 text-emerald-200'
                        : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    {sup}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Compact Ticket Lines */}
          <div className="flex flex-col flex-1 min-h-0 space-y-1.5">
            <div className="flex items-center justify-between text-[10px] uppercase tracking-wider font-bold text-zinc-500">
              <span>Purchase Ticket</span>
              {cart.length > 0 && (
                <button
                  type="button"
                  onClick={() => setCart([])}
                  className="text-zinc-500 hover:text-red-400 normal-case font-medium cursor-pointer"
                >
                  Clear all
                </button>
              )}
            </div>

            {cart.length === 0 ? (
              <div className="flex-1 flex items-center justify-center p-5 rounded-lg border border-dashed border-zinc-800 text-center text-xs text-zinc-500">
                Enter quantities on the left or type e.g. &ldquo;120 iron&rdquo; + Enter.
              </div>
            ) : (
              <div className="space-y-1.5 overflow-y-auto pr-1 flex-1 min-h-0">
                {cart.map((line) => {
                  const lineTotal = getLineTotalCost(line);
                  return (
                    <div
                      key={line.lineId}
                      className="p-2.5 rounded-lg bg-zinc-900/90 border border-zinc-800 space-y-1.5 text-xs"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-zinc-100 truncate">
                          {line.itemName}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setCart((prev) => prev.filter((x) => x.lineId !== line.lineId))
                          }
                          title="Remove"
                          className="p-0.5 text-zinc-500 hover:text-red-400 cursor-pointer shrink-0"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <div className="grid grid-cols-3 gap-1.5 items-center tabular-nums">
                        <div className="flex items-center gap-1">
                          <span className="text-[10px] text-zinc-500">Qty</span>
                          <EditableNumberInput
                            value={line.qty}
                            min={1}
                            commitOnChange
                            onCommit={(val) => handleSetQtyByLineId(line.lineId, val)}
                            className="w-full py-0.5 px-1.5 text-center rounded bg-zinc-950 border border-zinc-800 focus:border-emerald-500/60 text-xs font-bold text-zinc-100 focus:outline-none"
                          />
                        </div>

                        <div className="relative">
                          <EditableNumberInput
                            value={line.unitCost}
                            min={0}
                            integer={false}
                            commitOnChange
                            onCommit={(val) => handleSetUnitCost(line.lineId, val)}
                            title="Price per unit (g)"
                            className="w-full pl-1.5 pr-6 py-0.5 rounded bg-zinc-950 border border-zinc-800 focus:border-emerald-500/60 text-right text-xs font-semibold text-zinc-200 focus:outline-none"
                          />
                          <span className="absolute right-1.5 top-1/2 -translate-y-1/2 text-[9px] text-zinc-500 pointer-events-none">
                            /ea
                          </span>
                        </div>

                        <div className="relative">
                          <EditableNumberInput
                            value={lineTotal}
                            min={0}
                            commitOnChange
                            onCommit={(val) => handleSetLineTotalCost(line.lineId, val)}
                            title="Total gold paid for this item"
                            className="w-full pl-1.5 pr-4 py-0.5 rounded bg-zinc-950 border border-amber-500/30 focus:border-amber-400 text-right text-xs font-bold text-amber-300 focus:outline-none"
                          />
                          <span className="absolute right-1.5 top-1/2 -translate-y-1/2 text-[9px] text-zinc-500 pointer-events-none">
                            g
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Footer Controls */}
          <div className="space-y-2.5 pt-2.5 border-t border-zinc-800 shrink-0">
            <label className="flex items-center gap-1.5 text-[11px] text-zinc-400 cursor-pointer">
              <input
                type="checkbox"
                checked={updateUnitCost}
                onChange={(e) => setUpdateUnitCost(e.target.checked)}
                className="accent-emerald-500"
              />
              <span>Update vault unit buy price when cost changes</span>
            </label>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-3.5 py-2.5 rounded-lg bg-zinc-900 border border-zinc-800 text-xs text-zinc-400 hover:text-zinc-200 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={completePurchase}
                className="flex-1 py-2.5 px-4 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-bold text-xs cursor-pointer transition-colors"
              >
                {cart.length > 0
                  ? `Complete Purchase • -${totals.spent.toLocaleString()}g`
                  : 'Complete Purchase'}
              </button>
            </div>
          </div>
        </div>
      </div>
    </Modal>
  );
}
