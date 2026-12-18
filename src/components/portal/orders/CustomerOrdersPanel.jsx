import React, { useState, useMemo, useRef } from 'react';
import { Minus, Plus, Search, X } from 'lucide-react';
import { useForgeAuth, useForgeLedgerContext } from '../../../context/ForgeContext';
import { getOrderItems } from '../../../hooks/ledger/useOrderActions';
import SearchInput from '../../common/SearchInput';
import ConfirmDeleteButton from '../../common/ConfirmDeleteButton';

export default function CustomerOrdersPanel() {
  const {
    orders,
    sales,
    enrichedCatalog,
    addOrder,
    stepOrderLineQty,
    removeOrderLine,
    completeOrder,
    deleteOrder
  } = useForgeLedgerContext();
  const { canManageOrders } = useForgeAuth();

  const [showNewForm, setShowNewForm] = useState(false);
  const [visibleCount, setVisibleCount] = useState(10);
  const [ledgerSearch, setLedgerSearch] = useState('');
  const [targetOrderId, setTargetOrderId] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [itemQuery, setItemQuery] = useState('');
  const [selectedItemId, setSelectedItemId] = useState('');
  const [pickerOpen, setPickerOpen] = useState(false);
  const [qty, setQty] = useState(1);
  const [notes, setNotes] = useState('');

  const itemInputRef = useRef(null);

  const pendingOrders = useMemo(
    () => orders.filter((o) => o.status === 'pending'),
    [orders]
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
    return Array.from(names).slice(0, 10);
  }, [orders, sales]);

  const filteredOrders = useMemo(() => {
    if (!ledgerSearch.trim()) return orders;
    const q = ledgerSearch.toLowerCase();
    return orders.filter((ord) => {
      const lines = getOrderItems(ord);
      return (
        (ord.customerName || '').toLowerCase().includes(q) ||
        (ord.notes || '').toLowerCase().includes(q) ||
        lines.some((l) => (l.itemName || '').toLowerCase().includes(q))
      );
    });
  }, [orders, ledgerSearch]);

  const parsedQty = Math.max(1, Number(qty) || 1);
  const liveTotal = selectedItem ? selectedItem.sellPrice * parsedQty : 0;

  const handleSelectItem = (item) => {
    setSelectedItemId(item.id);
    setItemQuery(item.name);
    setPickerOpen(false);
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
    const targetId = selectedItemId || (matchingItems.length === 1 ? matchingItems[0].id : '');
    if (!targetId) return;

    const activeTargetId = pendingOrders.some((o) => o.id === targetOrderId)
      ? targetOrderId
      : '';

    const ok = addOrder({
      targetOrderId: activeTargetId,
      customerName,
      itemId: targetId,
      qty: parsedQty,
      notes
    });
    if (ok) {
      setSelectedItemId('');
      setItemQuery('');
      setQty(1);
      setNotes('');
    }
  };

  return (
    <div className="space-y-5">
      {/* Unboxed Page Header */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="flex items-baseline gap-2">
            <h1 className="text-xl font-semibold tracking-tight text-zinc-50">Orders</h1>
            {pendingOrders.length > 0 && (
              <span className="text-xs font-medium text-amber-400 tabular-nums">
                {pendingOrders.length} pending
              </span>
            )}
          </div>
          <p className="text-xs text-zinc-500 mt-0.5">
            Track single or multi-item custom orders for patrons.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
          <SearchInput
            value={ledgerSearch}
            onChange={setLedgerSearch}
            placeholder="Search orders..."
            className="flex-1 sm:w-56"
          />
          {canManageOrders && (
            <button
              type="button"
              onClick={() => {
                setShowNewForm((prev) => !prev);
                if (showNewForm) setTargetOrderId('');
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

      {/* New / Add-to-Order Form */}
      {canManageOrders && showNewForm && (
        <form
          onSubmit={handleSubmit}
          className={`space-y-3 p-4 rounded-xl bg-[#0f0f12] border transition-colors ${
            targetOrderId ? 'border-sky-500/40' : 'border-white/[0.08]'
          }`}
        >
          {pendingOrders.length > 0 && (
            <div className="flex items-center gap-2">
              <select
                value={targetOrderId}
                onChange={(e) => setTargetOrderId(e.target.value)}
                className="flex-1 px-2.5 py-2 rounded-lg bg-[#141418] border border-white/[0.08] focus:border-white/[0.2] text-xs text-zinc-100 focus:outline-none"
              >
                <option value="">+ New Customer Order</option>
                {pendingOrders.map((ord) => {
                  const totalUnits = getOrderItems(ord).reduce((s, l) => s + l.qty, 0);
                  return (
                    <option key={ord.id} value={ord.id}>
                      Add to {ord.customerName}&apos;s Order ({totalUnits} items · {ord.agreedTotal}
                      g)
                    </option>
                  );
                })}
              </select>
              {targetOrderId && (
                <button
                  type="button"
                  onClick={() => setTargetOrderId('')}
                  className="px-2.5 py-2 rounded-lg bg-[#141418] border border-white/[0.08] text-xs text-zinc-400 hover:text-zinc-200 cursor-pointer"
                >
                  New
                </button>
              )}
            </div>
          )}

          {/* Row 1: Searchable Item Picker + Qty Stepper */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
            <div className="sm:col-span-8 relative">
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

            <div className="sm:col-span-4 flex items-center gap-1">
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
          </div>

          {/* Row 2: Customer + Notes + Submit */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
            {!targetOrderId && (
              <div className="sm:col-span-4">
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
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Notes (optional)"
              className={`${
                targetOrderId ? 'sm:col-span-8' : 'sm:col-span-5'
              } px-3 py-2 rounded-lg bg-[#141418] border border-white/[0.08] focus:border-white/[0.22] text-xs text-zinc-100 placeholder:text-zinc-500 focus:outline-none`}
            />
            <button
              type="submit"
              disabled={!selectedItem && matchingItems.length !== 1}
              className={`${
                targetOrderId ? 'sm:col-span-4' : 'sm:col-span-3'
              } px-3 py-2 rounded-lg font-semibold text-xs transition-colors ${
                selectedItem || matchingItems.length === 1
                  ? targetOrderId
                    ? 'bg-sky-500 hover:bg-sky-400 text-zinc-950 cursor-pointer'
                    : 'bg-amber-500 hover:bg-amber-400 text-zinc-950 cursor-pointer'
                  : 'bg-[#141418] border border-white/[0.08] text-zinc-600 cursor-not-allowed'
              }`}
            >
              {targetOrderId
                ? selectedItem
                  ? `+ Add · ${liveTotal}g`
                  : '+ Add Item'
                : selectedItem
                ? `Add · ${liveTotal}g`
                : 'Add Order'}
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
              return (
                <div
                  key={ord.id}
                  className={`rounded-xl bg-[#0f0f12] border overflow-hidden transition-colors ${
                    isTargeted ? 'border-sky-500/50' : 'border-white/[0.07]'
                  }`}
                >
                  <div className="px-4 py-3 flex flex-wrap items-center justify-between gap-2.5">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-[13px] font-semibold text-zinc-100">
                          {ord.customerName}
                        </span>
                        <span
                          className={`px-1.5 py-0.5 rounded text-[10px] font-medium uppercase tracking-wide ${
                            ord.status === 'completed'
                              ? 'bg-emerald-500/10 text-emerald-400'
                              : 'bg-amber-500/10 text-amber-300'
                          }`}
                        >
                          {ord.status}
                        </span>
                        <span className="text-xs font-semibold text-amber-200 tabular-nums">
                          {Number(ord.agreedTotal || 0).toLocaleString()}g
                        </span>
                      </div>
                      <div className="text-[11px] text-zinc-500 mt-0.5">
                        {ord.date}
                        {ord.notes ? ` · ${ord.notes}` : ''}
                      </div>
                    </div>

                    {canManageOrders && (
                      <div className="flex items-center gap-1.5">
                        {ord.status === 'pending' && (
                          <>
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
                          {canManageOrders && ord.status === 'pending' && (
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
                          <span className="text-[11px] text-zinc-400 min-w-[44px] text-right">
                            {(line.agreedUnitPrice * line.qty).toLocaleString()}g
                          </span>
                          {canManageOrders && ord.status === 'pending' && lines.length > 1 && (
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
              onClick={() => setVisibleCount((c) => c + 10)}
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
