import React, { useState, useMemo, useRef } from 'react';
import { Coins, Layers, RotateCcw, Search, Trash2, X, Zap } from 'lucide-react';
import { useForgeLedgerContext, useForgeToast } from '../../../context/ForgeContext';
import { createId } from '../../../utils/formatters';
import { distributeTotalAcrossLines } from '../../../utils/pricing';
import Modal from '../../common/Modal';
import EditableNumberInput from '../../common/EditableNumberInput';
import CustomSaleItemBuilder from './CustomSaleItemBuilder';

/**
 * Parses fast keyboard shortcuts like:
 *   "3 steel sword"  -> { qty: 3, query: "steel sword" }
 *   "steel sword 3"  -> { qty: 3, query: "steel sword" }
 *   "5x iron dagger" -> { qty: 5, query: "iron dagger" }
 */
function parseQuickSearch(raw) {
  const trimmed = String(raw || '').trim();
  if (!trimmed) return { qty: 1, query: '' };

  const leadMatch = trimmed.match(/^(\d+)\s*[x×]?\s+(.+)$/i);
  if (leadMatch) {
    return {
      qty: Math.max(1, parseInt(leadMatch[1], 10) || 1),
      query: leadMatch[2].trim()
    };
  }

  const trailMatch = trimmed.match(/^(.+?)\s+[x×]?(\d+)$/i);
  if (trailMatch) {
    return {
      qty: Math.max(1, parseInt(trailMatch[2], 10) || 1),
      query: trailMatch[1].trim()
    };
  }

  return { qty: 1, query: trimmed };
}

export default function RecordSaleModal({ onClose }) {
  const { enrichedCatalog, categories, sales, recordSaleLines } = useForgeLedgerContext();
  const { showToast } = useForgeToast();

  const [mode, setMode] = useState('catalog');
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [customer, setCustomer] = useState('');
  const [deductStock, setDeductStock] = useState(true);
  const [deductMaterials, setDeductMaterials] = useState(true);
  const [cart, setCart] = useState([]);

  const customDraftGetterRef = useRef(null);
  const searchInputRef = useRef(null);
  const listRef = useRef(null);

  const parsedSearch = useMemo(() => parseQuickSearch(search), [search]);

  const recentBuyers = useMemo(() => {
    const seen = new Set();
    const list = [];
    for (const s of sales) {
      const name = (s.customer || '').trim();
      if (!name || name === 'Walk-in Traveler' || seen.has(name.toLowerCase())) continue;
      seen.add(name.toLowerCase());
      list.push(name);
      if (list.length >= 5) break;
    }
    return list;
  }, [sales]);

  const setsCount = useMemo(
    () => enrichedCatalog.filter((item) => (item.bundleItems || []).length > 0).length,
    [enrichedCatalog]
  );

  const filteredCatalog = useMemo(() => {
    const q = parsedSearch.query.toLowerCase();
    return enrichedCatalog
      .filter((item) => {
        if (categoryFilter === 'Sets') {
          if ((item.bundleItems || []).length === 0) return false;
        } else if (categoryFilter !== 'All' && item.category !== categoryFilter) {
          return false;
        }
        if (!q) return true;
        return (
          item.name.toLowerCase().includes(q) ||
          item.category.toLowerCase().includes(q) ||
          (item.subCategory || '').toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        if (q) {
          const aStarts = a.name.toLowerCase().startsWith(q) ? 0 : 1;
          const bStarts = b.name.toLowerCase().startsWith(q) ? 0 : 1;
          if (aStarts !== bStarts) return aStarts - bStarts;
        }
        // In-stock ready items float up when browsing
        if (!q && (a.stock > 0) !== (b.stock > 0)) {
          return a.stock > 0 ? -1 : 1;
        }
        return a.name.localeCompare(b.name);
      });
  }, [enrichedCatalog, categoryFilter, parsedSearch.query]);

  const instantTopMatch = parsedSearch.query && filteredCatalog.length > 0 ? filteredCatalog[0] : null;

  const cartQtyByItemId = useMemo(() => {
    const map = {};
    cart.forEach((line) => {
      if (line.mode === 'existing' && line.itemId) {
        map[line.itemId] = (map[line.itemId] || 0) + line.qty;
      }
    });
    return map;
  }, [cart]);

  const getLineTotal = (l) =>
    l.exactTotal !== undefined && l.exactTotal !== null
      ? l.exactTotal
      : Math.round((Number(l.unitSell) || 0) * (Number(l.qty) || 0));

  const totals = useMemo(() => {
    return cart.reduce(
      (acc, l) => {
        const rev = getLineTotal(l);
        const prof = Math.round(rev - l.unitCost * l.qty);
        const baseUnit =
          l.catalogUnitSell !== undefined ? l.catalogUnitSell : l.unitSell;
        const baseRev = Math.round(baseUnit * l.qty);
        return {
          units: acc.units + l.qty,
          revenue: acc.revenue + rev,
          catalogRevenue: acc.catalogRevenue + baseRev,
          profit: acc.profit + prof,
          hasAlteredPrices: acc.hasAlteredPrices || rev !== baseRev
        };
      },
      { units: 0, revenue: 0, catalogRevenue: 0, profit: 0, hasAlteredPrices: false }
    );
  }, [cart]);

  const upsertCatalogItem = (item, nextQty, isDelta = false) => {
    setCart((prev) => {
      const existing = prev.find((l) => l.mode === 'existing' && l.itemId === item.id);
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
          lineId: createId('sline'),
          mode: 'existing',
          itemId: item.id,
          itemName: item.name,
          category: item.category,
          subCategory: item.subCategory || '',
          qty: finalQty,
          unitSell: item.sellPrice,
          catalogUnitSell: item.sellPrice,
          exactTotal: null,
          unitCost: item.materialCost,
          totalMaterialsMap: item.totalMaterialsMap || {}
        }
      ];
    });
  };

  const handleSetLineQty = (lineId, qty) => {
    const clean = Math.max(1, Math.floor(Number(qty) || 1));
    setCart((prev) =>
      prev.map((l) => (l.lineId === lineId ? { ...l, qty: clean, exactTotal: null } : l))
    );
  };

  const handleSetLineUnitSell = (lineId, unitSell) => {
    const clean = Math.max(0, Number(unitSell) || 0);
    setCart((prev) =>
      prev.map((l) => (l.lineId === lineId ? { ...l, unitSell: clean, exactTotal: null } : l))
    );
  };

  const handleSetLineTotalSell = (lineId, rawTotal) => {
    const total = Math.max(0, Math.round(Number(rawTotal) || 0));
    setCart((prev) =>
      prev.map((l) => {
        if (l.lineId !== lineId) return l;
        const unitSell = l.qty > 0 ? Math.round((total / l.qty) * 100) / 100 : 0;
        return { ...l, unitSell, exactTotal: total };
      })
    );
  };

  const handleSetGrandTotal = (rawTargetTotal) => {
    setCart((prev) => {
      if (prev.length === 0) return prev;
      const allocated = distributeTotalAcrossLines(
        prev.map((l) => {
          const cur = getLineTotal(l);
          const base =
            l.catalogUnitSell !== undefined
              ? Math.round(l.catalogUnitSell * l.qty)
              : cur;
          return { qty: l.qty, weight: cur > 0 ? cur : base };
        }),
        rawTargetTotal
      );
      return prev.map((l, idx) => {
        const total = allocated[idx];
        const unitSell = l.qty > 0 ? Math.round((total / l.qty) * 100) / 100 : 0;
        return { ...l, unitSell, exactTotal: total };
      });
    });
  };

  const handleResetTicketPrices = () => {
    setCart((prev) =>
      prev.map((l) =>
        l.catalogUnitSell !== undefined
          ? { ...l, unitSell: l.catalogUnitSell, exactTotal: null }
          : { ...l, exactTotal: null }
      )
    );
  };

  const completeSale = () => {
    const customDraft = mode === 'custom' ? customDraftGetterRef.current?.() : null;
    const rawLines = customDraft ? [...cart, customDraft] : [...cart];
    if (rawLines.length === 0) {
      showToast('Enter a quantity or type e.g. "3 steel sword" + Enter.', 'error');
      return;
    }
    const lines = rawLines.map((l) => ({
      ...l,
      totalRevenue: getLineTotal(l)
    }));
    const ok = recordSaleLines({
      lines,
      customer,
      deductStock,
      deductMaterials
    });
    if (ok) onClose();
  };

  const handleSearchKeyDown = (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      e.preventDefault();
      e.stopPropagation();
      completeSale();
      return;
    }
    if (e.key === 'Enter' && instantTopMatch) {
      e.preventDefault();
      e.stopPropagation();
      upsertCatalogItem(instantTopMatch, parsedSearch.qty, true);
      setSearch('');
      searchInputRef.current?.focus();
    }
  };

  const navigateRowQty = (e, direction) => {
    const container = listRef.current;
    if (!container) return;
    const inputs = Array.from(container.querySelectorAll('input[data-sale-qty="true"]'));
    const idx = inputs.indexOf(e.currentTarget);
    if (idx === -1) return;
    const target = inputs[idx + direction];
    if (target) target.focus();
  };

  const handleFormKeyDown = (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      e.preventDefault();
      completeSale();
    }
  };

  return (
    <Modal
      title="Quick Sale"
      subtitle='Type quantities directly (or "3 steel sword" + Enter) — Ctrl+Enter to complete.'
      maxWidthClass="max-w-5xl"
      onClose={onClose}
    >
      <div
        onKeyDown={handleFormKeyDown}
        className="grid grid-cols-1 lg:grid-cols-12 overflow-hidden flex-1 min-h-0"
      >
        {/* LEFT COLUMN: Fast Direct-Entry Ware Picker */}
        <div className="lg:col-span-7 p-4 sm:p-5 border-b lg:border-b-0 lg:border-r border-zinc-800 flex flex-col gap-3 overflow-hidden max-h-[56vh] lg:max-h-[76vh]">
          <div className="flex items-center justify-between gap-2">
            <div className="inline-flex p-0.5 rounded-lg bg-zinc-950 border border-zinc-800 text-xs">
              <button
                type="button"
                onClick={() => setMode('catalog')}
                className={`px-3 py-1 rounded font-semibold cursor-pointer ${
                  mode === 'catalog'
                    ? 'bg-amber-500 text-zinc-950'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                Catalog Wares
              </button>
              <button
                type="button"
                onClick={() => setMode('custom')}
                className={`px-3 py-1 rounded font-semibold cursor-pointer ${
                  mode === 'custom'
                    ? 'bg-amber-500 text-zinc-950'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                + Custom Item
              </button>
            </div>
            {mode === 'catalog' && (
              <span className="text-[11px] text-zinc-500 hidden sm:inline">
                Click to +1 • Type qty • Enter adds match
              </span>
            )}
          </div>

          {mode === 'catalog' ? (
            <>
              <div className="space-y-1.5">
                <div className="relative">
                  <Search className="w-4 h-4 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    ref={searchInputRef}
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    onKeyDown={handleSearchKeyDown}
                    placeholder='Fast add: type "3 steel sword", "2 glass armor", or "iron ingot 20" + Enter...'
                    autoFocus
                    className="w-full pl-9 pr-8 py-2.5 rounded-lg bg-zinc-950 border border-zinc-700 focus:border-amber-500 text-xs text-zinc-100 focus:outline-none"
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
                  <div className="px-2.5 py-1.5 rounded-lg bg-amber-500/10 border border-amber-500/35 flex items-center justify-between gap-2 text-[11px]">
                    <span className="text-amber-200 flex items-center gap-1.5 truncate">
                      <Zap className="w-3 h-3 text-amber-400 shrink-0" />
                      <span className="truncate">
                        Press{' '}
                        <kbd className="px-1 rounded bg-zinc-900 border border-zinc-700 font-mono text-[10px]">
                          Enter
                        </kbd>{' '}
                        to add{' '}
                        <strong>
                          {parsedSearch.qty}× {instantTopMatch.name}
                        </strong>{' '}
                        ({(instantTopMatch.sellPrice * parsedSearch.qty).toLocaleString()}g)
                      </span>
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        upsertCatalogItem(instantTopMatch, parsedSearch.qty, true);
                        setSearch('');
                        searchInputRef.current?.focus();
                      }}
                      className="px-2 py-0.5 rounded bg-amber-500 text-zinc-950 font-bold text-[10px] shrink-0 cursor-pointer"
                    >
                      + Add
                    </button>
                  </div>
                )}
              </div>

              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => setCategoryFilter('All')}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-semibold cursor-pointer transition-colors ${
                    categoryFilter === 'All'
                      ? 'bg-amber-500/20 text-amber-200 border border-amber-500/50'
                      : 'bg-zinc-950 text-zinc-400 border border-zinc-800 hover:text-zinc-200'
                  }`}
                >
                  All
                </button>
                {setsCount > 0 && (
                  <button
                    type="button"
                    onClick={() => setCategoryFilter('Sets')}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-semibold flex items-center gap-1 cursor-pointer transition-colors ${
                      categoryFilter === 'Sets'
                        ? 'bg-amber-500/20 text-amber-200 border border-amber-500/50'
                        : 'bg-zinc-950 text-amber-300/90 border border-amber-500/30 hover:border-amber-500/50'
                    }`}
                  >
                    <Layers className="w-3 h-3" />
                    <span>Sets ({setsCount})</span>
                  </button>
                )}
                {categories.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategoryFilter(cat)}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-semibold cursor-pointer transition-colors ${
                      categoryFilter === cat
                        ? 'bg-amber-500/20 text-amber-200 border border-amber-500/50'
                        : 'bg-zinc-950 text-zinc-400 border border-zinc-800 hover:text-zinc-200'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>

              {filteredCatalog.length === 0 ? (
                <div className="py-10 text-center text-xs text-zinc-500">
                  No catalog wares match &ldquo;{parsedSearch.query}&rdquo;.
                </div>
              ) : (
                <div ref={listRef} className="space-y-1.5 overflow-y-auto pr-1 flex-1 min-h-0">
                  {filteredCatalog.map((item) => {
                    const inCartQty = cartQtyByItemId[item.id] || 0;
                    const isIngot = item.category === 'Ingots & Materials';
                    const quickSteps = isIngot ? [5, 10] : [1, 5];

                    return (
                      <div
                        key={item.id}
                        className={`px-3 py-2 rounded-lg border flex items-center justify-between gap-2 transition-colors ${
                          inCartQty > 0
                            ? 'bg-amber-500/[0.09] border-amber-500/50'
                            : 'bg-zinc-950/70 border-zinc-800/85 hover:border-zinc-700'
                        }`}
                      >
                        <button
                          type="button"
                          tabIndex={-1}
                          onClick={() => upsertCatalogItem(item, 1, true)}
                          className="min-w-0 flex-1 text-left cursor-pointer group"
                        >
                          <div className="text-xs font-semibold text-zinc-100 group-hover:text-amber-200 truncate">
                            {item.name}
                          </div>
                          <div className="text-[10px] text-zinc-400 flex items-center gap-1.5 mt-0.5 tabular-nums">
                            <span className="text-amber-300 font-semibold">{item.sellPrice}g</span>
                            {item.subCategory && (
                              <>
                                <span>•</span>
                                <span className="text-zinc-400">{item.subCategory}</span>
                              </>
                            )}
                            <span>•</span>
                            <span
                              className={item.stock > 0 ? 'text-emerald-400' : 'text-zinc-500'}
                            >
                              {item.stock > 0 ? `${item.stock} ready` : 'To order'}
                            </span>
                          </div>
                        </button>

                        <div className="flex items-center gap-1 shrink-0">
                          {quickSteps.map((step) => (
                            <button
                              key={step}
                              type="button"
                              tabIndex={-1}
                              onClick={() => upsertCatalogItem(item, step, true)}
                              className="px-1.5 py-1 rounded bg-zinc-900 hover:bg-amber-500/20 border border-zinc-800 hover:border-amber-500/40 text-[10px] font-semibold text-zinc-300 hover:text-amber-200 cursor-pointer tabular-nums"
                            >
                              +{step}
                            </button>
                          ))}
                          <EditableNumberInput
                            data-sale-qty="true"
                            value={inCartQty}
                            min={0}
                            commitOnChange
                            emptyDisplaysBlank
                            revertOnEmpty={false}
                            placeholder="0"
                            onCommit={(val) => upsertCatalogItem(item, val, false)}
                            onNavigate={navigateRowQty}
                            className={`w-14 py-1 px-1.5 rounded border text-center text-xs font-bold tabular-nums focus:outline-none ${
                              inCartQty > 0
                                ? 'bg-amber-500/15 border-amber-500/60 text-amber-200'
                                : 'bg-zinc-900 border-zinc-800 focus:border-amber-500 text-zinc-100'
                            }`}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          ) : (
            <div className="overflow-y-auto pr-1 flex-1 min-h-0">
              <CustomSaleItemBuilder
                onAddCustomLine={(line) => setCart((prev) => [...prev, line])}
                onDraftChange={(getter) => {
                  customDraftGetterRef.current = getter;
                }}
              />
            </div>
          )}
        </div>

        {/* RIGHT COLUMN: Live Sale Ticket */}
        <div className="lg:col-span-5 p-4 sm:p-5 bg-zinc-950/60 flex flex-col justify-between gap-3 overflow-hidden max-h-[44vh] lg:max-h-[76vh]">
          {/* Big Clear Revenue & Profit Banner (Directly Editable Total!) */}
          <div className="p-3.5 rounded-xl bg-zinc-900/95 border border-amber-500/35 flex items-center justify-between gap-3 shrink-0 tabular-nums">
            <div className="min-w-0">
              <div className="text-[10px] uppercase tracking-wider font-bold text-zinc-400 flex items-center gap-1.5">
                <Coins className="w-3 h-3 text-amber-400 shrink-0" />
                <span>Total Sale</span>
                {totals.hasAlteredPrices && (
                  <button
                    type="button"
                    onClick={handleResetTicketPrices}
                    title="Reset sale prices back to catalog rates"
                    className="px-1.5 py-0.5 rounded bg-zinc-800 hover:bg-zinc-700 text-[9px] font-semibold text-amber-300 normal-case inline-flex items-center gap-0.5 cursor-pointer"
                  >
                    <RotateCcw className="w-2.5 h-2.5" />
                    <span>Reset</span>
                  </button>
                )}
              </div>
              <div
                className={`text-[11px] font-semibold mt-0.5 ${
                  totals.profit >= 0 ? 'text-emerald-400' : 'text-red-400'
                }`}
              >
                {totals.profit >= 0 ? '+' : ''}
                {totals.profit.toLocaleString()}g net profit
              </div>
            </div>

            {cart.length > 0 ? (
              <div className="flex flex-col items-end shrink-0">
                <div className="relative">
                  <EditableNumberInput
                    value={totals.revenue}
                    min={0}
                    commitOnChange
                    onCommit={handleSetGrandTotal}
                    title="Click to type a custom total price for this entire sale"
                    className={`w-28 pl-2 pr-5 py-1 rounded-lg border text-right text-xl font-serif font-bold focus:outline-none ${
                      totals.hasAlteredPrices
                        ? 'bg-amber-500/15 border-amber-500/60 text-amber-200'
                        : 'bg-zinc-950 border-amber-500/35 focus:border-amber-400 text-amber-300'
                    }`}
                  />
                  <span className="absolute right-2 top-1/2 -translate-y-1/2 text-xs font-bold text-amber-400/80 pointer-events-none">
                    g
                  </span>
                </div>
                {totals.hasAlteredPrices && (
                  <span className="text-[10px] text-zinc-500 line-through mt-0.5">
                    Catalog: {totals.catalogRevenue.toLocaleString()}g
                  </span>
                )}
              </div>
            ) : (
              <div className="text-2xl font-serif font-bold text-amber-300">
                +{totals.revenue.toLocaleString()}g
              </div>
            )}
          </div>

          {/* Buyer Name + Quick Recent Buyer Pills */}
          <div className="space-y-1.5 shrink-0">
            <input
              type="text"
              value={customer}
              onChange={(e) => setCustomer(e.target.value)}
              placeholder="Buyer name (optional — defaults to Walk-in Traveler)"
              className="w-full px-3 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 focus:border-amber-500/60 text-xs text-zinc-100 focus:outline-none"
            />
            {recentBuyers.length > 0 && (
              <div className="flex flex-wrap gap-1">
                {recentBuyers.map((buyer) => (
                  <button
                    key={buyer}
                    type="button"
                    onClick={() => setCustomer(buyer)}
                    className={`px-2 py-0.5 rounded text-[10px] border cursor-pointer transition-colors ${
                      customer === buyer
                        ? 'bg-amber-500/20 border-amber-500/50 text-amber-200'
                        : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    {buyer}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Ticket Lines (Editable Qty, Unit Price & Line Total!) */}
          <div className="flex flex-col flex-1 min-h-0 space-y-1.5">
            <div className="flex items-center justify-between text-[10px] uppercase tracking-wider font-bold text-zinc-500">
              <span>
                Sale Ticket ({totals.units} {totals.units === 1 ? 'item' : 'items'})
              </span>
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
                Enter quantities on the left or type e.g. &ldquo;3 steel sword&rdquo; + Enter.
              </div>
            ) : (
              <div className="space-y-1.5 overflow-y-auto pr-1 flex-1 min-h-0">
                {cart.map((line) => {
                  const lineTotal = getLineTotal(line);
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
                            onCommit={(val) => handleSetLineQty(line.lineId, val)}
                            className="w-full py-0.5 px-1.5 text-center rounded bg-zinc-950 border border-zinc-800 focus:border-amber-500/60 text-xs font-bold text-zinc-100 focus:outline-none"
                          />
                        </div>

                        <div className="relative">
                          <EditableNumberInput
                            value={line.unitSell}
                            min={0}
                            integer={false}
                            commitOnChange
                            onCommit={(val) => handleSetLineUnitSell(line.lineId, val)}
                            title="Unit sell price (g)"
                            className="w-full pl-1.5 pr-6 py-0.5 rounded bg-zinc-950 border border-zinc-800 focus:border-amber-500/60 text-right text-xs font-semibold text-zinc-200 focus:outline-none"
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
                            onCommit={(val) => handleSetLineTotalSell(line.lineId, val)}
                            title="Total gold for this line (adjust for custom deal/discount)"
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

          {/* Footer: Toggles + Submit */}
          <div className="space-y-2.5 pt-2.5 border-t border-zinc-800 shrink-0">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px]">
              <label className="flex items-center gap-1.5 text-zinc-400 cursor-pointer">
                <input
                  type="checkbox"
                  checked={deductStock}
                  onChange={(e) => setDeductStock(e.target.checked)}
                  className="accent-amber-500"
                />
                <span>Use armory stock first</span>
              </label>
              <label className="flex items-center gap-1.5 text-emerald-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={deductMaterials}
                  onChange={(e) => setDeductMaterials(e.target.checked)}
                  className="accent-emerald-500"
                />
                <span>Deduct materials</span>
              </label>
            </div>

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
                onClick={completeSale}
                className="flex-1 py-2.5 px-4 rounded-lg bg-amber-500 hover:bg-amber-400 text-zinc-950 font-bold text-xs cursor-pointer transition-colors"
              >
                {cart.length > 0
                  ? `Complete Sale • +${totals.revenue.toLocaleString()}g`
                  : 'Complete Sale'}
              </button>
            </div>
          </div>
        </div>
      </div>
    </Modal>
  );
}
