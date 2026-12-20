import React, { useState, useMemo, useRef } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Coins,
  Minus,
  PackageCheck,
  PackagePlus,
  Plus,
  Search,
  UserCheck,
  X
} from 'lucide-react';
import { useForgeAuth, useForgeLedgerContext } from '../../../context/ForgeContext';
import { getOrderItems } from '../../../hooks/ledger/useOrderActions';
import { formatLocalDateTime } from '../../../utils/formatters';
import {
  ORDER_STATUS_META,
  OPEN_ORDER_STATUSES,
  normalizeOrderStatus,
  isOrderOpen,
  computeOpenOrdersMaterialDemand
} from '../../../utils/orderUtils';
import SearchInput from '../../common/SearchInput';
import ConfirmDeleteButton from '../../common/ConfirmDeleteButton';
import EditableNumberInput from '../../common/EditableNumberInput';

export default function CustomerOrdersPanel({ onOpenBuyDraft, onSelectPatron }) {
  const {
    orders,
    sales,
    enrichedCatalog,
    materialMap,
    managedUsers,
    addItemsToOrder,
    stepOrderLineQty,
    updateOrderLinePrice,
    removeOrderLine,
    updateOrderStatus,
    assignOrderSmith,
    updateOrderDeposit,
    completeOrder,
    deleteOrder
  } = useForgeLedgerContext();
  const { workerProfile, activeUserRecord, canManageOrders, canLogSalesPurchases } = useForgeAuth();

  const [showNewForm, setShowNewForm] = useState(false);
  const [statusFilter, setStatusFilter] = useState('all'); // 'all' | 'open' | 'pending' | 'in_progress' | 'ready' | 'completed'
  const [visibleCount, setVisibleCount] = useState(12);
  const [ledgerSearch, setLedgerSearch] = useState('');
  const [targetOrderId, setTargetOrderId] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [entryMode, setEntryMode] = useState('catalog'); // 'catalog' | 'custom'
  const [itemQuery, setItemQuery] = useState('');
  const [selectedItemId, setSelectedItemId] = useState('');
  const [customItemName, setCustomItemName] = useState('');
  const [customUnitPrice, setCustomUnitPrice] = useState('');
  const [pickerOpen, setPickerOpen] = useState(false);
  const [qty, setQty] = useState(1);
  const [draftLines, setDraftLines] = useState([]);
  const [depositPaid, setDepositPaid] = useState('');
  const [notes, setNotes] = useState('');

  const itemInputRef = useRef(null);

  const openOrders = useMemo(() => orders.filter(isOrderOpen), [orders]);

  const statusCounts = useMemo(() => {
    const counts = {
      all: orders.length,
      open: 0,
      pending: 0,
      in_progress: 0,
      ready: 0,
      completed: 0
    };
    orders.forEach((o) => {
      const st = normalizeOrderStatus(o.status);
      counts[st] = (counts[st] || 0) + 1;
      if (st !== 'completed') counts.open += 1;
    });
    return counts;
  }, [orders]);

  const ordersDemand = useMemo(
    () => computeOpenOrdersMaterialDemand({ orders, enrichedCatalog, materialMap }),
    [orders, enrichedCatalog, materialMap]
  );

  const selectedItem = useMemo(
    () => enrichedCatalog.find((i) => i.id === selectedItemId) || null,
    [enrichedCatalog, selectedItemId]
  );

  const matchingItems = useMemo(() => {
    const q = itemQuery.trim().toLowerCase();
    return enrichedCatalog
      .filter(
        (item) =>
          !q ||
          item.name.toLowerCase().includes(q) ||
          item.category.toLowerCase().includes(q) ||
          (item.subCategory || '').toLowerCase().includes(q)
      )
      .slice(0, 12);
  }, [enrichedCatalog, itemQuery]);

  const recentPatrons = useMemo(() => {
    const names = new Set();
    [...orders, ...sales].forEach((entry) => {
      const n = (entry.customerName || entry.customer || '').trim();
      if (
        n &&
        n !== 'Walk-in Traveler' &&
        n !== 'Whiterun Patron' &&
        n !== 'Skyforge Patron'
      ) {
        names.add(n);
      }
    });
    return Array.from(names).slice(0, 12);
  }, [orders, sales]);

  const smithOptions = useMemo(() => {
    const list = [];
    const seen = new Set();
    (managedUsers || []).forEach((u) => {
      if (!u?.displayName) return;
      const key = u.displayName.toLowerCase();
      if (seen.has(key)) return;
      seen.add(key);
      list.push({ userId: u.id, name: u.displayName });
    });
    const myName = activeUserRecord?.displayName || workerProfile?.name || '';
    if (myName && !seen.has(myName.toLowerCase())) {
      list.unshift({ userId: activeUserRecord?.id || workerProfile?.userId || '', name: myName });
    }
    return list;
  }, [managedUsers, activeUserRecord, workerProfile]);

  const myActorName = activeUserRecord?.displayName || workerProfile?.name || '';
  const myActorUserId = activeUserRecord?.id || workerProfile?.userId || '';

  const filteredOrders = useMemo(() => {
    return orders.filter((ord) => {
      const st = normalizeOrderStatus(ord.status);
      if (statusFilter === 'open' && st === 'completed') return false;
      if (statusFilter !== 'all' && statusFilter !== 'open' && st !== statusFilter) return false;

      if (!ledgerSearch.trim()) return true;
      const q = ledgerSearch.toLowerCase();
      const lines = getOrderItems(ord);
      const createdFmt = formatLocalDateTime(ord.createdAt, {
        fallbackDate: ord.date,
        fallbackId: ord.id
      });
      return (
        (ord.customerName || '').toLowerCase().includes(q) ||
        (ord.notes || '').toLowerCase().includes(q) ||
        (ord.assignedToName || '').toLowerCase().includes(q) ||
        (ord.date || '').toLowerCase().includes(q) ||
        createdFmt.display.toLowerCase().includes(q) ||
        lines.some((l) => (l.itemName || '').toLowerCase().includes(q))
      );
    });
  }, [orders, statusFilter, ledgerSearch]);

  const parsedQty = Math.max(1, Number(qty) || 1);

  const buildCurrentInputLine = () => {
    if (entryMode === 'custom') {
      const cleanName = customItemName.trim();
      if (!cleanName) return null;
      return {
        itemName: cleanName,
        qty: parsedQty,
        agreedUnitPrice: Math.max(0, Number(customUnitPrice) || 0),
        category: 'Custom'
      };
    }
    const targetItem =
      selectedItem || (matchingItems.length === 1 && itemQuery.trim() ? matchingItems[0] : null);
    if (!targetItem) return null;
    const overridePrice =
      customUnitPrice !== '' && Number.isFinite(Number(customUnitPrice))
        ? Math.max(0, Number(customUnitPrice))
        : targetItem.sellPrice;
    return {
      itemId: targetItem.id,
      item: targetItem,
      itemName: targetItem.name,
      qty: parsedQty,
      agreedUnitPrice: overridePrice
    };
  };

  const currentInputLine = buildCurrentInputLine();
  const stagedPreviewTotal =
    draftLines.reduce((sum, l) => sum + (Number(l.agreedUnitPrice) || 0) * l.qty, 0) +
    (currentInputLine ? (Number(currentInputLine.agreedUnitPrice) || 0) * currentInputLine.qty : 0);

  const handleSelectItem = (item) => {
    setSelectedItemId(item.id);
    setItemQuery(item.name);
    setCustomUnitPrice('');
    setPickerOpen(false);
  };

  const handleStageLine = () => {
    const nextLine = buildCurrentInputLine();
    if (!nextLine) return;
    setDraftLines((prev) => [...prev, { ...nextLine, _draftKey: `${Date.now()}_${Math.random()}` }]);
    setSelectedItemId('');
    setItemQuery('');
    setCustomItemName('');
    setCustomUnitPrice('');
    setQty(1);
    setTimeout(() => itemInputRef.current?.focus(), 20);
  };

  const handleTargetExistingOrder = (ord) => {
    setTargetOrderId(ord.id);
    setCustomerName(ord.customerName);
    setShowNewForm(true);
    setTimeout(() => {
      itemInputRef.current?.focus();
      setPickerOpen(true);
    }, 30);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!canManageOrders) return;

    const linesToSubmit = [...draftLines];
    if (currentInputLine) {
      linesToSubmit.push(currentInputLine);
    }
    if (linesToSubmit.length === 0) return;

    const activeTargetId = openOrders.some((o) => o.id === targetOrderId) ? targetOrderId : '';

    const ok = addItemsToOrder({
      targetOrderId: activeTargetId,
      customerName,
      items: linesToSubmit,
      notes,
      depositPaid: Number(depositPaid) || 0
    });
    if (ok) {
      setDraftLines([]);
      setSelectedItemId('');
      setItemQuery('');
      setCustomItemName('');
      setCustomUnitPrice('');
      setQty(1);
      setDepositPaid('');
      setNotes('');
    }
  };

  const handleBuyMissingForOrder = (ord, readiness) => {
    if (!onOpenBuyDraft || !readiness?.missingRows?.length) return;
    onOpenBuyDraft({
      title: `Materials for ${ord.customerName}'s Order`,
      subtitle: `Shortfall needed to forge open items in ${ord.customerName}'s commission.`,
      items: readiness.missingRows.map((m) => ({
        materialId: m.materialId,
        qty: m.missing
      }))
    });
  };

  return (
    <div className="space-y-5">
      {/* Unboxed Page Header */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="flex items-baseline gap-2">
            <h1 className="text-xl font-semibold tracking-tight text-zinc-50">Orders</h1>
            {openOrders.length > 0 && (
              <span className="text-xs font-medium text-amber-400 tabular-nums">
                {openOrders.length} open
              </span>
            )}
          </div>
          <p className="text-xs text-zinc-500 mt-0.5">
            Track commissions, smith claims, deposits, and live vault craftability.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
          <SearchInput
            value={ledgerSearch}
            onChange={setLedgerSearch}
            placeholder="Search patron, smith, item..."
            className="flex-1 sm:w-56"
          />
          {canManageOrders && (
            <button
              type="button"
              onClick={() => {
                setShowNewForm((prev) => !prev);
                if (showNewForm) {
                  setTargetOrderId('');
                  setDraftLines([]);
                }
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors shrink-0 ${
                showNewForm
                  ? 'bg-[#141418] border border-white/[0.08] text-zinc-200 hover:bg-white/[0.06]'
                  : 'bg-amber-500 hover:bg-amber-400 text-zinc-950'
              }`}
            >
              {showNewForm ? <X className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
              <span>{showNewForm ? 'Close' : 'New Order'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Status Filter Pills */}
      <div className="flex flex-wrap items-center gap-1 border-b border-white/[0.07] pb-2 text-xs">
        {[
          { id: 'all', label: `All (${statusCounts.all})` },
          { id: 'open', label: `Open (${statusCounts.open})` },
          { id: 'pending', label: `Pending (${statusCounts.pending})` },
          { id: 'in_progress', label: `Forging (${statusCounts.in_progress})` },
          { id: 'ready', label: `Ready (${statusCounts.ready})` },
          { id: 'completed', label: `Completed (${statusCounts.completed})` }
        ].map((pill) => (
          <button
            key={pill.id}
            type="button"
            onClick={() => {
              setStatusFilter(pill.id);
              setVisibleCount(12);
            }}
            className={`px-2.5 py-1 rounded-md font-medium cursor-pointer transition-colors tabular-nums ${
              statusFilter === pill.id
                ? 'bg-white/[0.09] text-zinc-100'
                : 'text-zinc-500 hover:text-zinc-200 hover:bg-white/[0.04]'
            }`}
          >
            {pill.label}
          </button>
        ))}
      </div>

      {/* New / Add-to-Order Form (Multi-Item + Custom Line + Price Override + Deposit) */}
      {canManageOrders && showNewForm && (
        <form
          onSubmit={handleSubmit}
          className={`space-y-3 p-4 rounded-xl bg-[#0f0f12] border transition-colors ${
            targetOrderId ? 'border-sky-500/40' : 'border-white/[0.08]'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex p-0.5 rounded-lg bg-[#141418] border border-white/[0.08] text-[11px]">
              <button
                type="button"
                onClick={() => setEntryMode('catalog')}
                className={`px-2.5 py-1 rounded-md font-medium cursor-pointer transition-colors ${
                  entryMode === 'catalog'
                    ? 'bg-white/[0.09] text-zinc-100'
                    : 'text-zinc-500 hover:text-zinc-200'
                }`}
              >
                Catalog Item
              </button>
              <button
                type="button"
                onClick={() => setEntryMode('custom')}
                className={`px-2.5 py-1 rounded-md font-medium cursor-pointer transition-colors ${
                  entryMode === 'custom'
                    ? 'bg-white/[0.09] text-zinc-100'
                    : 'text-zinc-500 hover:text-zinc-200'
                }`}
              >
                Custom / Upgrade
              </button>
            </div>

            {openOrders.length > 0 && (
              <div className="flex items-center gap-1.5 flex-1 min-w-[200px] max-w-md">
                <select
                  value={targetOrderId}
                  onChange={(e) => setTargetOrderId(e.target.value)}
                  className="flex-1 px-2.5 py-1.5 rounded-lg bg-[#141418] border border-white/[0.08] focus:border-white/[0.2] text-xs text-zinc-100 focus:outline-none"
                >
                  <option value="">+ New Customer Order</option>
                  {openOrders.map((ord) => {
                    const totalUnits = getOrderItems(ord).reduce((s, l) => s + l.qty, 0);
                    return (
                      <option key={ord.id} value={ord.id}>
                        Add to {ord.customerName}&apos;s Order ({totalUnits} items ·{' '}
                        {ord.agreedTotal}g)
                      </option>
                    );
                  })}
                </select>
                {targetOrderId && (
                  <button
                    type="button"
                    onClick={() => setTargetOrderId('')}
                    className="px-2 py-1.5 rounded-lg bg-[#141418] border border-white/[0.08] text-xs text-zinc-400 hover:text-zinc-200 cursor-pointer"
                  >
                    New
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Row 1: Item Picker or Custom Input + Unit Price + Qty + Stage Button */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
            {entryMode === 'catalog' ? (
              <div className="sm:col-span-5 relative">
                <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  ref={itemInputRef}
                  type="text"
                  value={itemQuery}
                  onFocus={() => setPickerOpen(true)}
                  onBlur={() => setTimeout(() => setPickerOpen(false), 150)}
                  onChange={(e) => {
                    setItemQuery(e.target.value);
                    setSelectedItemId('');
                    setPickerOpen(true);
                  }}
                  placeholder={
                    targetOrderId
                      ? 'Pick item to add to selected order...'
                      : 'Type & pick item (e.g. Steel Greatsword)...'
                  }
                  className={`w-full pl-8 pr-7 py-2 rounded-lg bg-[#141418] border text-xs text-zinc-100 placeholder:text-zinc-500 focus:outline-none transition-colors ${
                    selectedItem
                      ? 'border-amber-500/45'
                      : 'border-white/[0.08] focus:border-white/[0.22]'
                  }`}
                />
                {itemQuery && (
                  <button
                    type="button"
                    onClick={() => {
                      setItemQuery('');
                      setSelectedItemId('');
                    }}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-zinc-300 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}

                {pickerOpen && (
                  <div className="absolute z-20 left-0 right-0 mt-1 max-h-52 overflow-y-auto rounded-xl bg-[#141418] border border-white/[0.1] shadow-2xl divide-y divide-white/[0.05]">
                    {matchingItems.length === 0 ? (
                      <div className="px-3 py-2.5 text-xs text-zinc-500">No matching wares.</div>
                    ) : (
                      matchingItems.map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          onMouseDown={(e) => {
                            e.preventDefault();
                            handleSelectItem(item);
                          }}
                          className="w-full px-3 py-2 text-left text-xs hover:bg-white/[0.06] flex items-center justify-between gap-2 cursor-pointer transition-colors"
                        >
                          <div className="min-w-0">
                            <span className="font-medium text-zinc-100">{item.name}</span>
                            {item.subCategory && (
                              <span className="ml-1.5 text-[10px] text-zinc-400">
                                {item.subCategory}
                              </span>
                            )}
                          </div>
                          <div className="shrink-0 flex items-center gap-2 text-[11px] tabular-nums">
                            <span className={item.stock > 0 ? 'text-emerald-400' : 'text-zinc-500'}>
                              {item.stock > 0 ? `${item.stock} ready` : 'To order'}
                            </span>
                            <span className="font-semibold text-amber-200">{item.sellPrice}g</span>
                          </div>
                        </button>
                      ))
                    )}
                  </div>
                )}
              </div>
            ) : (
              <div className="sm:col-span-5">
                <input
                  ref={itemInputRef}
                  type="text"
                  value={customItemName}
                  onChange={(e) => setCustomItemName(e.target.value)}
                  placeholder="Custom item or temper service (e.g. Legendary Temper)..."
                  className="w-full px-3 py-2 rounded-lg bg-[#141418] border border-white/[0.08] focus:border-white/[0.22] text-xs text-zinc-100 placeholder:text-zinc-500 focus:outline-none"
                />
              </div>
            )}

            {/* Unit Price Override */}
            <div className="sm:col-span-2 relative">
              <input
                type="number"
                min="0"
                step="1"
                value={customUnitPrice}
                onChange={(e) => setCustomUnitPrice(e.target.value)}
                placeholder={
                  selectedItem ? `${selectedItem.sellPrice}g ea` : 'Price (g)'
                }
                title="Agreed unit price in gold (leave blank for catalog price)"
                className="w-full pl-2.5 pr-6 py-2 rounded-lg bg-[#141418] border border-white/[0.08] focus:border-white/[0.22] text-xs text-zinc-100 placeholder:text-zinc-500 tabular-nums focus:outline-none"
              />
              <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[10px] text-zinc-500 pointer-events-none">
                g
              </span>
            </div>

            {/* Qty Stepper */}
            <div className="sm:col-span-3 flex items-center gap-1">
              <button
                type="button"
                onClick={() => setQty((q) => Math.max(1, (Number(q) || 1) - 1))}
                className="p-2 rounded-lg bg-[#141418] hover:bg-white/[0.07] border border-white/[0.08] text-zinc-300 cursor-pointer transition-colors"
              >
                <Minus className="w-3.5 h-3.5" />
              </button>
              <input
                type="number"
                min="1"
                value={qty}
                onChange={(e) => setQty(e.target.value)}
                className="w-full py-2 px-2 rounded-lg bg-[#141418] border border-white/[0.08] text-center text-xs font-semibold text-zinc-100 tabular-nums focus:outline-none focus:border-white/[0.22]"
              />
              <button
                type="button"
                onClick={() => setQty((q) => (Number(q) || 1) + 1)}
                className="p-2 rounded-lg bg-[#141418] hover:bg-white/[0.07] border border-white/[0.08] text-zinc-300 cursor-pointer transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Add to Multi-Item Draft List */}
            <div className="sm:col-span-2">
              <button
                type="button"
                disabled={!currentInputLine}
                onClick={handleStageLine}
                title="Add this item to the order list and pick another"
                className="w-full h-full py-2 px-2.5 rounded-lg bg-[#141418] hover:bg-white/[0.08] disabled:opacity-40 border border-white/[0.09] text-zinc-200 font-medium text-xs cursor-pointer disabled:cursor-not-allowed transition-colors"
              >
                + Queue
              </button>
            </div>
          </div>

          {/* Staged Multi-Item Lines Preview */}
          {draftLines.length > 0 && (
            <div className="rounded-lg bg-[#09090b] border border-white/[0.06] divide-y divide-white/[0.05]">
              {draftLines.map((line) => (
                <div
                  key={line._draftKey}
                  className="px-3 py-1.5 flex items-center justify-between gap-2 text-xs"
                >
                  <span className="text-zinc-200 truncate">
                    <strong className="tabular-nums">{line.qty}×</strong> {line.itemName}
                  </span>
                  <div className="flex items-center gap-2 shrink-0 tabular-nums">
                    <span className="text-amber-200 font-medium">
                      {Math.round(line.agreedUnitPrice * line.qty).toLocaleString()}g
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setDraftLines((prev) => prev.filter((l) => l._draftKey !== line._draftKey))
                      }
                      className="text-zinc-500 hover:text-rose-400 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Row 2: Customer + Deposit + Notes + Submit */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
            {!targetOrderId && (
              <div className="sm:col-span-3">
                <input
                  type="text"
                  list="skyforge-recent-patrons"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="Customer (optional)"
                  className="w-full px-3 py-2 rounded-lg bg-[#141418] border border-white/[0.08] focus:border-white/[0.22] text-xs text-zinc-100 placeholder:text-zinc-500 focus:outline-none"
                />
                <datalist id="skyforge-recent-patrons">
                  {recentPatrons.map((p) => (
                    <option key={p} value={p} />
                  ))}
                </datalist>
              </div>
            )}
            <div className="sm:col-span-2 relative">
              <input
                type="number"
                min="0"
                value={depositPaid}
                onChange={(e) => setDepositPaid(e.target.value)}
                placeholder="Deposit (g)"
                title="Upfront deposit paid by patron"
                className="w-full pl-2.5 pr-6 py-2 rounded-lg bg-[#141418] border border-white/[0.08] focus:border-white/[0.22] text-xs text-zinc-100 placeholder:text-zinc-500 tabular-nums focus:outline-none"
              />
              <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[10px] text-zinc-500 pointer-events-none">
                g
              </span>
            </div>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Notes (optional)"
              className={`${
                targetOrderId ? 'sm:col-span-6' : 'sm:col-span-4'
              } px-3 py-2 rounded-lg bg-[#141418] border border-white/[0.08] focus:border-white/[0.22] text-xs text-zinc-100 placeholder:text-zinc-500 focus:outline-none`}
            />
            <button
              type="submit"
              disabled={draftLines.length === 0 && !currentInputLine}
              className={`${
                targetOrderId ? 'sm:col-span-4' : 'sm:col-span-3'
              } px-3 py-2 rounded-lg font-semibold text-xs transition-colors ${
                draftLines.length > 0 || currentInputLine
                  ? targetOrderId
                    ? 'bg-sky-500 hover:bg-sky-400 text-zinc-950 cursor-pointer'
                    : 'bg-amber-500 hover:bg-amber-400 text-zinc-950 cursor-pointer'
                  : 'bg-[#141418] border border-white/[0.08] text-zinc-600 cursor-not-allowed'
              }`}
            >
              {targetOrderId
                ? stagedPreviewTotal > 0
                  ? `+ Add · ${stagedPreviewTotal.toLocaleString()}g`
                  : '+ Add Items'
                : stagedPreviewTotal > 0
                ? `Create · ${stagedPreviewTotal.toLocaleString()}g`
                : 'Create Order'}
            </button>
          </div>
        </form>
      )}

      {/* Orders List */}
      {filteredOrders.length === 0 ? (
        <div className="py-12 text-center text-xs text-zinc-500 border border-dashed border-white/[0.08] rounded-xl bg-[#0f0f12]">
          No matching customer orders found.
        </div>
      ) : (
        <div className="space-y-3">
          {(ledgerSearch.trim() ? filteredOrders : filteredOrders.slice(0, visibleCount)).map(
            (ord) => {
              const lines = getOrderItems(ord);
              const isTargeted = targetOrderId === ord.id;
              const normStatus = normalizeOrderStatus(ord.status);
              const isOpen = normStatus !== 'completed';
              const statusMeta = ORDER_STATUS_META[normStatus] || ORDER_STATUS_META.pending;
              const readiness = isOpen ? ordersDemand.byOrderId[ord.id] || null : null;
              const agreedTotal = Math.round(Number(ord.agreedTotal) || 0);
              const deposit = Math.max(0, Math.round(Number(ord.depositPaid) || 0));
              const balanceDue = Math.max(0, agreedTotal - deposit);

              const createdFmt = formatLocalDateTime(ord.createdAt, {
                fallbackDate: ord.date,
                fallbackId: ord.id
              });
              const completedFmt =
                normStatus === 'completed' && ord.completedAt
                  ? formatLocalDateTime(ord.completedAt)
                  : null;

              return (
                <div
                  key={ord.id}
                  className={`rounded-xl bg-[#0f0f12] border overflow-hidden transition-colors ${
                    isTargeted ? 'border-sky-500/50' : 'border-white/[0.07]'
                  }`}
                >
                  <div className="px-4 py-3 flex flex-wrap items-start justify-between gap-2.5">
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        {onSelectPatron ? (
                          <button
                            type="button"
                            onClick={() => onSelectPatron(ord.customerName)}
                            title="View patron history & notes"
                            className="text-[13px] font-semibold text-zinc-100 hover:text-amber-300 transition-colors cursor-pointer"
                          >
                            {ord.customerName}
                          </button>
                        ) : (
                          <span className="text-[13px] font-semibold text-zinc-100">
                            {ord.customerName}
                          </span>
                        )}

                        <span
                          className={`px-1.5 py-0.5 rounded border text-[10px] font-medium uppercase tracking-wide ${statusMeta.badgeClass}`}
                        >
                          {statusMeta.label}
                        </span>

                        <span className="text-xs font-semibold text-amber-200 tabular-nums">
                          {agreedTotal.toLocaleString()}g
                        </span>

                        {deposit > 0 && (
                          <span className="text-[11px] text-emerald-400/90 tabular-nums">
                            ({deposit.toLocaleString()}g paid · {balanceDue.toLocaleString()}g due)
                          </span>
                        )}

                        {ord.assignedToName && (
                          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-white/[0.05] text-[10px] font-medium text-zinc-300">
                            <UserCheck className="w-3 h-3 text-amber-400/80" />
                            <span>{ord.assignedToName}</span>
                          </span>
                        )}
                      </div>

                      <div className="text-[11px] text-zinc-500 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 tabular-nums">
                        {createdFmt.display && (
                          <span
                            title={createdFmt.fullTooltip}
                            className="inline-flex items-center gap-1"
                          >
                            <Clock className="w-3 h-3 text-zinc-600 shrink-0" />
                            <span>{createdFmt.dateLabel}</span>
                            {createdFmt.timeLabel && (
                              <span className="text-zinc-400">{createdFmt.timeLabel}</span>
                            )}
                          </span>
                        )}
                        {completedFmt?.timeLabel && (
                          <>
                            <span className="text-zinc-700">·</span>
                            <span
                              title={`Completed ${completedFmt.fullTooltip}`}
                              className="text-emerald-400/80"
                            >
                              Completed{' '}
                              {completedFmt.dateLabel === createdFmt.dateLabel
                                ? completedFmt.timeLabel
                                : `${completedFmt.dateLabel} ${completedFmt.timeLabel}`}
                            </span>
                          </>
                        )}
                        {ord.notes && (
                          <>
                            <span className="text-zinc-700">·</span>
                            <span>{ord.notes}</span>
                          </>
                        )}
                      </div>
                    </div>

                    {canManageOrders && (
                      <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                        {isOpen && (
                          <>
                            {/* Status Selector */}
                            <select
                              value={normStatus}
                              onChange={(e) => updateOrderStatus(ord.id, e.target.value)}
                              aria-label="Order status"
                              className="px-2 py-1.5 rounded-lg bg-[#141418] border border-white/[0.08] text-[11px] font-medium text-zinc-200 focus:outline-none cursor-pointer"
                            >
                              {OPEN_ORDER_STATUSES.map((stKey) => (
                                <option key={stKey} value={stKey} className="bg-[#0f0f12]">
                                  {ORDER_STATUS_META[stKey].label}
                                </option>
                              ))}
                            </select>

                            {/* Claim / Assign Smith */}
                            {!ord.assignedToName && myActorName ? (
                              <button
                                type="button"
                                onClick={() =>
                                  assignOrderSmith(ord.id, {
                                    userId: myActorUserId,
                                    name: myActorName
                                  })
                                }
                                title="Claim this commission so other smiths know you're forging it"
                                className="px-2.5 py-1.5 rounded-lg bg-[#141418] hover:bg-white/[0.07] border border-white/[0.08] text-zinc-300 hover:text-amber-200 text-[11px] font-medium flex items-center gap-1 cursor-pointer transition-colors"
                              >
                                <UserCheck className="w-3 h-3" />
                                <span>Claim</span>
                              </button>
                            ) : (
                              <select
                                value={ord.assignedToName || ''}
                                onChange={(e) => {
                                  const nextName = e.target.value;
                                  const matched = smithOptions.find((s) => s.name === nextName);
                                  assignOrderSmith(ord.id, {
                                    userId: matched?.userId || '',
                                    name: nextName
                                  });
                                }}
                                aria-label="Assigned smith"
                                className="px-2 py-1.5 rounded-lg bg-[#141418] border border-white/[0.08] text-[11px] font-medium text-zinc-300 focus:outline-none cursor-pointer max-w-[125px]"
                              >
                                <option value="" className="bg-[#0f0f12]">
                                  Unassigned
                                </option>
                                {smithOptions.map((s) => (
                                  <option key={s.name} value={s.name} className="bg-[#0f0f12]">
                                    {s.name}
                                  </option>
                                ))}
                                {ord.assignedToName &&
                                  !smithOptions.some((s) => s.name === ord.assignedToName) && (
                                    <option value={ord.assignedToName} className="bg-[#0f0f12]">
                                      {ord.assignedToName}
                                    </option>
                                  )}
                              </select>
                            )}

                            {/* Inline Deposit Editor */}
                            <div
                              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[#141418] border border-white/[0.08] text-[11px]"
                              title="Deposit paid (gold)"
                            >
                              <Coins className="w-3 h-3 text-emerald-400/80 shrink-0" />
                              <EditableNumberInput
                                value={deposit}
                                min={0}
                                onCommit={(val) => updateOrderDeposit(ord.id, val)}
                                className="w-12 bg-transparent text-right text-[11px] font-medium text-zinc-200 tabular-nums focus:outline-none"
                              />
                              <span className="text-[10px] text-zinc-500">dep</span>
                            </div>

                            <button
                              type="button"
                              onClick={() => handleTargetExistingOrder(ord)}
                              title="Add another item to this order"
                              className="px-2.5 py-1.5 rounded-lg bg-[#141418] hover:bg-white/[0.07] border border-white/[0.08] text-zinc-300 hover:text-zinc-100 text-[11px] font-medium flex items-center gap-1 cursor-pointer transition-colors"
                            >
                              <Plus className="w-3 h-3" />
                              <span>Item</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => completeOrder(ord)}
                              className="px-2.5 py-1.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/35 text-emerald-300 text-[11px] font-medium cursor-pointer transition-colors"
                            >
                              Complete
                            </button>
                          </>
                        )}
                        <ConfirmDeleteButton
                          onConfirm={() => {
                            if (targetOrderId === ord.id) setTargetOrderId('');
                            deleteOrder(ord.id);
                          }}
                          title="Delete Order"
                          className="p-1.5 rounded-lg text-zinc-500 hover:text-rose-400 hover:bg-rose-500/10 cursor-pointer transition-colors"
                        />
                      </div>
                    )}
                  </div>

                  {/* Live Material Craftability Strip for Open Orders */}
                  {isOpen && readiness && (
                    <div
                      className={`px-4 py-2 border-t border-white/[0.06] flex flex-wrap items-center justify-between gap-2 text-[11px] ${
                        readiness.readiness === 'missing_materials'
                          ? 'bg-rose-500/[0.04]'
                          : readiness.readiness === 'in_stock'
                          ? 'bg-emerald-500/[0.04]'
                          : 'bg-white/[0.01]'
                      }`}
                    >
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 min-w-0">
                        {readiness.readiness === 'in_stock' ? (
                          <span className="inline-flex items-center gap-1 text-emerald-400 font-medium">
                            <PackageCheck className="w-3.5 h-3.5" />
                            <span>Ready in Armory Stock</span>
                          </span>
                        ) : readiness.readiness === 'ready_to_forge' ? (
                          <>
                            <span className="inline-flex items-center gap-1 text-emerald-400 font-medium shrink-0">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>Ready to Forge</span>
                            </span>
                            {readiness.materialRows.length > 0 && (
                              <span className="text-zinc-500 truncate tabular-nums">
                                Uses{' '}
                                {readiness.materialRows
                                  .slice(0, 4)
                                  .map((m) => `${m.required}× ${m.name}`)
                                  .join(', ')}
                                {readiness.materialRows.length > 4
                                  ? ` +${readiness.materialRows.length - 4} more`
                                  : ''}
                              </span>
                            )}
                          </>
                        ) : (
                          <>
                            <span className="inline-flex items-center gap-1 text-rose-400 font-medium shrink-0">
                              <AlertTriangle className="w-3.5 h-3.5" />
                              <span>Missing Vault Mats:</span>
                            </span>
                            <div className="flex flex-wrap items-center gap-1 tabular-nums">
                              {readiness.missingRows.map((m) => (
                                <span
                                  key={m.materialId}
                                  className="px-1.5 py-0.5 rounded bg-rose-500/10 border border-rose-500/25 text-rose-300 text-[10px] font-medium"
                                >
                                  -{m.missing} {m.name} (
                                  {m.isContested
                                    ? `${m.have} left after earlier orders / ${m.required}`
                                    : `have ${m.have}/${m.required}`}
                                  )
                                </span>
                              ))}
                            </div>
                          </>
                        )}
                      </div>

                      {readiness.missingRows.length > 0 &&
                        canLogSalesPurchases &&
                        onOpenBuyDraft && (
                          <button
                            type="button"
                            onClick={() => handleBuyMissingForOrder(ord, readiness)}
                            className="px-2 py-1 rounded-md bg-[#141418] hover:bg-white/[0.08] border border-white/[0.09] text-zinc-200 font-medium text-[11px] inline-flex items-center gap-1 cursor-pointer shrink-0 transition-colors"
                          >
                            <PackagePlus className="w-3 h-3 text-emerald-400" />
                            <span>Buy Missing</span>
                          </button>
                        )}
                    </div>
                  )}

                  {/* Line Items inside Order */}
                  <div className="divide-y divide-white/[0.05] border-t border-white/[0.06] bg-white/[0.015]">
                    {lines.map((line) => (
                      <div
                        key={`${ord.id}_${line.itemId}_${line.itemName}`}
                        className="px-4 py-2 flex items-center justify-between gap-2 text-xs"
                      >
                        <span className="text-zinc-300 truncate">
                          <span className="font-semibold text-zinc-100 tabular-nums">
                            {line.qty}×
                          </span>{' '}
                          {line.itemName}
                        </span>
                        <div className="flex items-center gap-2 shrink-0 tabular-nums">
                          {canManageOrders && isOpen && (
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => stepOrderLineQty(ord.id, line.itemId, -1)}
                                disabled={line.qty <= 1 && lines.length <= 1}
                                title="Decrease quantity"
                                className="p-1 rounded bg-[#141418] hover:bg-white/[0.08] border border-white/[0.08] text-zinc-400 hover:text-zinc-100 disabled:opacity-40 cursor-pointer transition-colors"
                              >
                                <Minus className="w-3 h-3" />
                              </button>
                              <button
                                type="button"
                                onClick={() => stepOrderLineQty(ord.id, line.itemId, 1)}
                                title="Increase quantity"
                                className="p-1 rounded bg-[#141418] hover:bg-white/[0.08] border border-white/[0.08] text-zinc-400 hover:text-zinc-100 cursor-pointer transition-colors"
                              >
                                <Plus className="w-3 h-3" />
                              </button>
                            </div>
                          )}
                          {canManageOrders && isOpen ? (
                            <div className="flex items-center gap-1">
                              <EditableNumberInput
                                value={line.agreedUnitPrice}
                                min={0}
                                integer={false}
                                onCommit={(val) => updateOrderLinePrice(ord.id, line.itemId, val)}
                                title="Edit agreed unit price (g)"
                                className="w-14 py-0.5 px-1.5 rounded bg-transparent hover:bg-[#141418] border border-transparent hover:border-white/[0.08] focus:border-white/[0.2] text-right text-[11px] text-zinc-300 focus:outline-none"
                              />
                              <span className="text-[10px] text-zinc-500">
                                g/ea ({Math.round(line.agreedUnitPrice * line.qty).toLocaleString()}g)
                              </span>
                            </div>
                          ) : (
                            <span className="text-[11px] text-zinc-400 min-w-[44px] text-right">
                              {Math.round(line.agreedUnitPrice * line.qty).toLocaleString()}g
                            </span>
                          )}
                          {canManageOrders && isOpen && lines.length > 1 && (
                            <button
                              type="button"
                              onClick={() => removeOrderLine(ord.id, line.itemId)}
                              title="Remove item from order"
                              className="text-zinc-500 hover:text-rose-400 cursor-pointer transition-colors"
                            >
                              <X className="w-3 h-3" />
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              );
            }
          )}

          {!ledgerSearch.trim() && filteredOrders.length > visibleCount && (
            <button
              type="button"
              onClick={() => setVisibleCount((c) => c + 12)}
              className="w-full py-2 rounded-lg bg-[#141418] hover:bg-white/[0.06] border border-white/[0.08] text-xs font-medium text-zinc-300 cursor-pointer transition-colors"
            >
              Show more orders ({filteredOrders.length - visibleCount} remaining)
            </button>
          )}
        </div>
      )}
    </div>
  );
}
