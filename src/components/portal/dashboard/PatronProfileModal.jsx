import React, { useState, useMemo } from 'react';
import { Coins, PackagePlus, Save, Scroll, Tag, User } from 'lucide-react';
import { useForgeAuth, useForgeLedgerContext } from '../../../context/ForgeContext';
import { formatLocalDateTime } from '../../../utils/formatters';
import { isOrderOpen, ORDER_STATUS_META, normalizeOrderStatus } from '../../../utils/orderUtils';
import Modal from '../../common/Modal';

export default function PatronProfileModal({ patronName, onClose }) {
  const { sales, purchases, orders, patronNotes, upsertPatronNote } = useForgeLedgerContext();
  const { canLogSalesPurchases, canManageOrders } = useForgeAuth();

  const cleanName = String(patronName || '').trim();
  const key = cleanName.toLowerCase();
  const savedProfile = patronNotes?.[key] || null;
  const canEdit = canLogSalesPurchases || canManageOrders;

  const [guildTag, setGuildTag] = useState(savedProfile?.guildTag || '');
  const [tabBalance, setTabBalance] = useState(String(savedProfile?.tabBalance ?? 0));
  const [notes, setNotes] = useState(savedProfile?.notes || '');

  const summary = useMemo(() => {
    const matchedSales = sales.filter(
      (s) => String(s.customer || '').trim().toLowerCase() === key
    );
    const matchedPurchases = purchases.filter(
      (p) => String(p.supplier || '').trim().toLowerCase() === key
    );
    const matchedOrders = orders.filter(
      (o) => String(o.customerName || '').trim().toLowerCase() === key
    );

    const totalRevenue = matchedSales.reduce((sum, s) => sum + (Number(s.totalRevenue) || 0), 0);
    const totalProfit = matchedSales.reduce((sum, s) => sum + (Number(s.netProfit) || 0), 0);
    const totalBoughtFrom = matchedPurchases.reduce(
      (sum, p) => sum + (Number(p.totalCost) || 0),
      0
    );
    const openOrders = matchedOrders.filter(isOrderOpen);

    return {
      matchedSales,
      matchedPurchases,
      matchedOrders,
      openOrders,
      totalRevenue,
      totalProfit,
      totalBoughtFrom
    };
  }, [sales, purchases, orders, key]);

  const handleSave = (e) => {
    e.preventDefault();
    if (!canEdit || !cleanName) return;
    upsertPatronNote(cleanName, {
      guildTag,
      tabBalance: Math.round(Number(tabBalance) || 0),
      notes
    });
    onClose();
  };

  const parsedTab = Math.round(Number(tabBalance) || 0);

  return (
    <Modal
      title={cleanName || 'Patron Profile'}
      subtitle="Lifetime ledger history, open commissions, faction tag, and tab balance."
      maxWidth="max-w-xl"
      onClose={onClose}
    >
      <div className="space-y-4">
        {/* Summary Stats */}
        <div className="grid grid-cols-3 gap-2">
          <div className="p-3 rounded-xl bg-[#09090b] border border-white/[0.07]">
            <div className="text-[10px] uppercase tracking-wider text-zinc-500 flex items-center gap-1">
              <Coins className="w-3 h-3 text-amber-400" />
              <span>Bought From Us</span>
            </div>
            <div className="text-base font-semibold text-amber-200 mt-1 tabular-nums">
              {summary.totalRevenue.toLocaleString()}g
            </div>
            <div className="text-[10px] text-zinc-500 tabular-nums">
              {summary.matchedSales.length}{' '}
              {summary.matchedSales.length === 1 ? 'sale' : 'sales'}
            </div>
          </div>

          <div className="p-3 rounded-xl bg-[#09090b] border border-white/[0.07]">
            <div className="text-[10px] uppercase tracking-wider text-zinc-500 flex items-center gap-1">
              <PackagePlus className="w-3 h-3 text-emerald-400" />
              <span>Supplied To Us</span>
            </div>
            <div className="text-base font-semibold text-emerald-300 mt-1 tabular-nums">
              {summary.totalBoughtFrom.toLocaleString()}g
            </div>
            <div className="text-[10px] text-zinc-500 tabular-nums">
              {summary.matchedPurchases.length}{' '}
              {summary.matchedPurchases.length === 1 ? 'delivery' : 'deliveries'}
            </div>
          </div>

          <div className="p-3 rounded-xl bg-[#09090b] border border-white/[0.07]">
            <div className="text-[10px] uppercase tracking-wider text-zinc-500 flex items-center gap-1">
              <Scroll className="w-3 h-3 text-sky-400" />
              <span>Open Orders</span>
            </div>
            <div className="text-base font-semibold text-zinc-100 mt-1 tabular-nums">
              {summary.openOrders.length}
            </div>
            <div className="text-[10px] text-zinc-500 tabular-nums">
              {summary.matchedOrders.length} total commissions
            </div>
          </div>
        </div>

        {/* Editable Patron Details */}
        <form onSubmit={handleSave} className="space-y-3 p-3.5 rounded-xl bg-[#09090b] border border-white/[0.07]">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div>
              <label className="text-[11px] font-medium text-zinc-400 flex items-center gap-1 mb-1">
                <Tag className="w-3 h-3 text-zinc-500" />
                <span>Guild / Faction / Title</span>
              </label>
              <input
                type="text"
                disabled={!canEdit}
                value={guildTag}
                onChange={(e) => setGuildTag(e.target.value)}
                placeholder="e.g. Companions, Whiterun Guard..."
                className="w-full px-2.5 py-1.5 rounded-lg bg-[#141418] border border-white/[0.08] focus:border-white/[0.22] text-xs text-zinc-100 placeholder:text-zinc-600 focus:outline-none disabled:opacity-60"
              />
            </div>

            <div>
              <label className="text-[11px] font-medium text-zinc-400 flex items-center justify-between mb-1">
                <span className="flex items-center gap-1">
                  <User className="w-3 h-3 text-zinc-500" />
                  <span>Tab / IOU Balance (g)</span>
                </span>
                {parsedTab !== 0 && (
                  <span
                    className={`text-[10px] font-medium ${
                      parsedTab > 0 ? 'text-rose-400' : 'text-emerald-400'
                    }`}
                  >
                    {parsedTab > 0 ? `Owes ${parsedTab}g` : `${Math.abs(parsedTab)}g credit`}
                  </span>
                )}
              </label>
              <input
                type="number"
                disabled={!canEdit}
                value={tabBalance}
                onChange={(e) => setTabBalance(e.target.value)}
                title="Positive = patron owes gold (IOU); Negative = store credit"
                className="w-full px-2.5 py-1.5 rounded-lg bg-[#141418] border border-white/[0.08] focus:border-white/[0.22] text-xs text-zinc-100 tabular-nums focus:outline-none disabled:opacity-60"
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-medium text-zinc-400 mb-1">
              Notes &amp; Preferences
            </label>
            <textarea
              rows={2}
              disabled={!canEdit}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Preferred armor tier, discount agreement, delivery drop-off..."
              className="w-full px-2.5 py-1.5 rounded-lg bg-[#141418] border border-white/[0.08] focus:border-white/[0.22] text-xs text-zinc-100 placeholder:text-zinc-600 focus:outline-none resize-none disabled:opacity-60"
            />
          </div>

          {canEdit && (
            <div className="flex justify-end">
              <button
                type="submit"
                className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-zinc-950 font-semibold text-xs inline-flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <Save className="w-3.5 h-3.5" />
                <span>Save Patron Info</span>
              </button>
            </div>
          )}
        </form>

        {/* Open Commissions */}
        {summary.openOrders.length > 0 && (
          <div className="space-y-1.5">
            <h3 className="text-[11px] font-medium uppercase tracking-wider text-zinc-500">
              Active Commissions
            </h3>
            <div className="rounded-xl bg-[#09090b] border border-white/[0.07] divide-y divide-white/[0.05]">
              {summary.openOrders.map((ord) => {
                const st = ORDER_STATUS_META[normalizeOrderStatus(ord.status)];
                const dt = formatLocalDateTime(ord.createdAt, {
                  fallbackDate: ord.date,
                  fallbackId: ord.id
                });
                return (
                  <div
                    key={ord.id}
                    className="px-3 py-2 flex items-center justify-between gap-2 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="font-medium text-zinc-200 truncate">{ord.itemName}</div>
                      <div className="text-[10px] text-zinc-500 tabular-nums">{dt.display}</div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0 tabular-nums">
                      <span
                        className={`px-1.5 py-0.5 rounded border text-[9px] font-medium uppercase ${st.badgeClass}`}
                      >
                        {st.label}
                      </span>
                      <span className="font-semibold text-amber-200">
                        {Number(ord.agreedTotal || 0).toLocaleString()}g
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Recent History */}
        {(summary.matchedSales.length > 0 || summary.matchedPurchases.length > 0) && (
          <div className="space-y-1.5">
            <h3 className="text-[11px] font-medium uppercase tracking-wider text-zinc-500">
              Recent Transactions
            </h3>
            <div className="rounded-xl bg-[#09090b] border border-white/[0.07] divide-y divide-white/[0.05] max-h-48 overflow-y-auto">
              {[
                ...summary.matchedSales.map((s) => ({
                  id: `s_${s.id}`,
                  kind: 'sale',
                  date: s.date || '',
                  label: `${s.qty}× ${s.itemName}`,
                  amount: `+${Number(s.totalRevenue || 0).toLocaleString()}g`
                })),
                ...summary.matchedPurchases.map((p) => ({
                  id: `p_${p.id}`,
                  kind: 'buy',
                  date: p.date || '',
                  label: `${p.qty}× ${p.itemName}`,
                  amount: `-${Number(p.totalCost || 0).toLocaleString()}g`
                }))
              ]
                .sort((a, b) => b.date.localeCompare(a.date))
                .slice(0, 12)
                .map((row) => (
                  <div
                    key={row.id}
                    className="px-3 py-1.5 flex items-center justify-between gap-2 text-xs tabular-nums"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className={`px-1 py-0.5 rounded text-[9px] font-medium uppercase ${
                          row.kind === 'sale'
                            ? 'bg-amber-500/10 text-amber-300'
                            : 'bg-rose-500/10 text-rose-300'
                        }`}
                      >
                        {row.kind === 'sale' ? 'Sale' : 'Buy'}
                      </span>
                      <span className="text-zinc-300 truncate">{row.label}</span>
                      <span className="text-[10px] text-zinc-500 shrink-0">{row.date}</span>
                    </div>
                    <span
                      className={`font-medium shrink-0 ${
                        row.kind === 'sale' ? 'text-amber-200' : 'text-rose-300'
                      }`}
                    >
                      {row.amount}
                    </span>
                  </div>
                ))}
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
}
