import React, { useState, useMemo } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Calendar,
  Coins,
  Edit3,
  ListOrdered,
  Package,
  PackagePlus,
  RotateCcw,
  Scroll,
  ScrollText,
  Trash2,
  TrendingUp,
  Users
} from 'lucide-react';
import { useForgeAuth, useForgeLedgerContext } from '../../../context/ForgeContext';
import { isRoutineLowStock } from '../../../utils/rareMaterials';
import {
  computeDashboardStats,
  buildBreakdownChartsData,
  buildSpendingBreakdownData
} from '../../../utils/pricing';
import { getLocalDateString } from '../../../utils/formatters';
import { isOrderOpen } from '../../../utils/orderUtils';
import SearchInput from '../../common/SearchInput';
import EditSaleModal from './EditSaleModal';
import EditPurchaseModal from './EditPurchaseModal';
import SevenDayChart from './SevenDayChart';
import BreakdownCharts from './BreakdownCharts';

const PAGE_STEP = 15;

const DATE_RANGES = [
  { id: 'all', label: 'All Time' },
  { id: 'today', label: 'Today' },
  { id: '7d', label: '7 Days' },
  { id: '30d', label: '30 Days' },
  { id: 'month', label: 'This Month' }
];

function fmtCompactGold(val) {
  const num = Number(val) || 0;
  if (Math.abs(num) >= 10000) return `${(num / 1000).toFixed(1)}k g`;
  return `${Math.round(num).toLocaleString()}g`;
}

function getRangeCutoffDate(rangeId) {
  if (rangeId === 'today') return getLocalDateString(0);
  if (rangeId === '7d') return getLocalDateString(-6);
  if (rangeId === '30d') return getLocalDateString(-29);
  if (rangeId === 'month') {
    const today = getLocalDateString(0);
    return `${today.slice(0, 7)}-01`;
  }
  return '';
}

export default function DashboardTab({ onGenerateParchment, onNavigateTab, onSelectPatron }) {
  const {
    sales,
    purchases,
    catalogItems,
    resolvedMaterials,
    orders,
    patronNotes,
    deleteSale,
    deletePurchase
  } = useForgeLedgerContext();
  const { canLogSalesPurchases } = useForgeAuth();

  const [dateRange, setDateRange] = useState('all'); // 'all' | 'today' | '7d' | '30d' | 'month'
  const [sectionView, setSectionView] = useState('ledger'); // 'ledger' | 'charts' | 'patrons'
  const [pieMetricMode, setPieMetricMode] = useState('revenue');
  const [ledgerFilter, setLedgerFilter] = useState('all'); // 'all' | 'sales' | 'purchases'
  const [ledgerHistorySearch, setLedgerHistorySearch] = useState('');
  const [patronSearch, setPatronSearch] = useState('');
  const [visibleCount, setVisibleCount] = useState(PAGE_STEP);
  const [editingSale, setEditingSale] = useState(null);
  const [editingPurchase, setEditingPurchase] = useState(null);
  const [voidPromptKey, setVoidPromptKey] = useState('');

  const cutoffDate = useMemo(() => getRangeCutoffDate(dateRange), [dateRange]);

  const rangedSales = useMemo(() => {
    if (!cutoffDate) return sales;
    return sales.filter((s) => (s.date || '') >= cutoffDate);
  }, [sales, cutoffDate]);

  const rangedPurchases = useMemo(() => {
    if (!cutoffDate) return purchases;
    return purchases.filter((p) => (p.date || '') >= cutoffDate);
  }, [purchases, cutoffDate]);

  const rangedStats = useMemo(
    () => computeDashboardStats(rangedSales, rangedPurchases),
    [rangedSales, rangedPurchases]
  );

  const vaultGoldValue = useMemo(
    () =>
      resolvedMaterials.reduce(
        (sum, m) => sum + (Number(m.stock) || 0) * (Number(m.buyPrice) || 0),
        0
      ),
    [resolvedMaterials]
  );

  // Low-stock + open orders attention check
  const attention = useMemo(() => {
    const lowMaterials = resolvedMaterials
      .filter((m) => isRoutineLowStock(m))
      .sort((a, b) => (Number(a.stock) || 0) - (Number(b.stock) || 0));

    const outCount = lowMaterials.filter((m) => (Number(m.stock) || 0) <= 0).length;
    const openOrdersCount = orders.filter(isOrderOpen).length;

    return {
      lowMaterials,
      outCount,
      openOrdersCount,
      hasAny: lowMaterials.length > 0 || openOrdersCount > 0
    };
  }, [resolvedMaterials, orders]);

  const marginRatio =
    rangedStats.totalRevenue > 0
      ? Math.round((rangedStats.totalNetProfit / rangedStats.totalRevenue) * 100)
      : 0;

  const netCashFlow = rangedStats.totalRevenue - rangedStats.totalSpent;
  const isSearching = Boolean(ledgerHistorySearch.trim());

  const breakdownChartsData = useMemo(
    () =>
      sectionView === 'charts'
        ? buildBreakdownChartsData(rangedSales, catalogItems, pieMetricMode)
        : null,
    [sectionView, rangedSales, catalogItems, pieMetricMode]
  );

  const spendingChartsData = useMemo(
    () =>
      sectionView === 'charts'
        ? buildSpendingBreakdownData(rangedPurchases, resolvedMaterials)
        : null,
    [sectionView, rangedPurchases, resolvedMaterials]
  );

  const unifiedEntries = useMemo(() => {
    const saleEntries = rangedSales.map((s, idx) => ({
      entryType: 'sale',
      id: s.id,
      date: s.date || '',
      orderIdx: idx,
      record: s
    }));
    const purchaseEntries = rangedPurchases.map((p, idx) => ({
      entryType: 'purchase',
      id: p.id,
      date: p.date || '',
      orderIdx: idx,
      record: p
    }));

    let combined;
    if (ledgerFilter === 'sales') combined = saleEntries;
    else if (ledgerFilter === 'purchases') combined = purchaseEntries;
    else combined = [...saleEntries, ...purchaseEntries];

    combined.sort((a, b) => {
      const dateCmp = b.date.localeCompare(a.date);
      if (dateCmp !== 0) return dateCmp;
      return a.orderIdx - b.orderIdx;
    });

    if (!ledgerHistorySearch.trim()) return combined;
    const q = ledgerHistorySearch.toLowerCase();
    return combined.filter((entry) => {
      const r = entry.record;
      const recordedBy = (r.recordedByName || '').toLowerCase();
      if (entry.entryType === 'sale') {
        return (
          (r.itemName || '').toLowerCase().includes(q) ||
          (r.customer || '').toLowerCase().includes(q) ||
          recordedBy.includes(q) ||
          (r.date || '').includes(q)
        );
      }
      return (
        (r.itemName || '').toLowerCase().includes(q) ||
        (r.supplier || '').toLowerCase().includes(q) ||
        (r.kind || '').toLowerCase().includes(q) ||
        recordedBy.includes(q) ||
        (r.date || '').includes(q)
      );
    });
  }, [rangedSales, rangedPurchases, ledgerFilter, ledgerHistorySearch]);

  const patronDirectory = useMemo(() => {
    const byKey = new Map();
    const ensure = (rawName) => {
      const clean = String(rawName || '').trim();
      if (!clean) return null;
      const key = clean.toLowerCase();
      if (!byKey.has(key)) {
        const saved = patronNotes?.[key] || null;
        byKey.set(key, {
          key,
          name: saved?.name || clean,
          guildTag: saved?.guildTag || '',
          tabBalance: Number(saved?.tabBalance) || 0,
          notes: saved?.notes || '',
          salesCount: 0,
          revenue: 0,
          purchasesCount: 0,
          suppliedGold: 0,
          openOrders: 0,
          lastDate: ''
        });
      }
      return byKey.get(key);
    };

    Object.values(patronNotes || {}).forEach((p) => {
      if (p?.name) ensure(p.name);
    });

    sales.forEach((s) => {
      const entry = ensure(s.customer);
      if (!entry) return;
      entry.salesCount += 1;
      entry.revenue += Number(s.totalRevenue) || 0;
      if ((s.date || '') > entry.lastDate) entry.lastDate = s.date || '';
    });

    purchases.forEach((p) => {
      const entry = ensure(p.supplier);
      if (!entry) return;
      entry.purchasesCount += 1;
      entry.suppliedGold += Number(p.totalCost) || 0;
      if ((p.date || '') > entry.lastDate) entry.lastDate = p.date || '';
    });

    orders.forEach((o) => {
      const entry = ensure(o.customerName);
      if (!entry) return;
      if (isOrderOpen(o)) entry.openOrders += 1;
      if ((o.date || '') > entry.lastDate) entry.lastDate = o.date || '';
    });

    const list = Array.from(byKey.values()).sort(
      (a, b) =>
        b.openOrders - a.openOrders ||
        b.revenue + b.suppliedGold - (a.revenue + a.suppliedGold) ||
        a.name.localeCompare(b.name)
    );

    if (!patronSearch.trim()) return list;
    const q = patronSearch.toLowerCase();
    return list.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.guildTag.toLowerCase().includes(q) ||
        p.notes.toLowerCase().includes(q)
    );
  }, [sales, purchases, orders, patronNotes, patronSearch]);

  const displayedEntries = isSearching
    ? unifiedEntries
    : unifiedEntries.slice(0, visibleCount);

  return (
    <div className="space-y-6">
      {/* Unboxed Page Header + Time Range Picker */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-zinc-50">Overview</h1>
          <p className="text-xs text-zinc-500 mt-0.5">
            Ledger totals, cash flow, transaction history, and patron directory.
          </p>
        </div>

        <div className="inline-flex items-center gap-0.5 p-0.5 rounded-lg bg-[#141418] border border-white/[0.08] text-[11px]">
          <Calendar className="w-3 h-3 text-zinc-500 ml-2 mr-1 hidden sm:inline" />
          {DATE_RANGES.map((r) => (
            <button
              key={r.id}
              type="button"
              onClick={() => {
                setDateRange(r.id);
                setVisibleCount(PAGE_STEP);
              }}
              className={`px-2 py-1 rounded-md font-medium cursor-pointer transition-colors ${
                dateRange === r.id
                  ? 'bg-white/[0.1] text-zinc-100'
                  : 'text-zinc-500 hover:text-zinc-200'
              }`}
            >
              {r.label}
            </button>
          ))}
        </div>
      </div>

      {/* Subtle Single-Line Attention Strip */}
      {attention.hasAny && (
        <div
          className={`rounded-xl px-4 py-2.5 bg-[#0f0f12] border flex flex-wrap items-center justify-between gap-3 ${
            attention.outCount > 0 ? 'border-rose-500/25' : 'border-amber-500/25'
          }`}
        >
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs min-w-0">
            <span
              className={`inline-flex items-center gap-1.5 font-medium shrink-0 ${
                attention.outCount > 0 ? 'text-rose-400' : 'text-amber-400'
              }`}
            >
              <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
              <span>Attention</span>
            </span>

            {attention.lowMaterials.length > 0 && (
              <button
                type="button"
                onClick={() => onNavigateTab?.('stock')}
                className="text-zinc-400 hover:text-zinc-100 transition-colors cursor-pointer tabular-nums"
              >
                <span className="text-zinc-100 font-medium">{attention.lowMaterials.length}</span>{' '}
                {attention.lowMaterials.length === 1 ? 'material' : 'materials'} low
                {attention.outCount > 0 && (
                  <span className="text-rose-400"> ({attention.outCount} out)</span>
                )}
              </button>
            )}

            {attention.lowMaterials.length > 0 && attention.openOrdersCount > 0 && (
              <span className="text-zinc-700">·</span>
            )}

            {attention.openOrdersCount > 0 && (
              <button
                type="button"
                onClick={() => onNavigateTab?.('orders')}
                className="text-zinc-400 hover:text-zinc-100 inline-flex items-center gap-1 transition-colors cursor-pointer tabular-nums"
              >
                <Scroll className="w-3 h-3 text-sky-400" />
                <span>
                  <span className="text-zinc-100 font-medium">{attention.openOrdersCount}</span>{' '}
                  open {attention.openOrdersCount === 1 ? 'order' : 'orders'}
                </span>
              </button>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {onGenerateParchment && attention.lowMaterials.length > 0 && (
              <button
                type="button"
                onClick={onGenerateParchment}
                title="Open Restock Parchment"
                className="px-2.5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-zinc-950 font-semibold text-xs flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <ScrollText className="w-3.5 h-3.5" />
                <span>Restock Parchment</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => onNavigateTab?.('stock')}
              className="px-2.5 py-1.5 rounded-lg bg-[#141418] hover:bg-white/[0.07] border border-white/[0.08] text-zinc-300 hover:text-zinc-100 font-medium text-xs flex items-center gap-1 cursor-pointer transition-colors"
            >
              <span>Vault</span>
              <ArrowRight className="w-3.5 h-3.5 text-zinc-500" />
            </button>
          </div>
        </div>
      )}

      {/* Unified 4-Column Metric Strip */}
      <div className="bg-[#0f0f12] border border-white/[0.07] rounded-xl grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-white/[0.06] overflow-hidden">
        <div className="p-4 sm:p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between text-[11px] font-medium text-zinc-500">
            <span>Gross Revenue</span>
            <Coins className="w-3.5 h-3.5 text-amber-400/70" />
          </div>
          <div className="text-2xl font-semibold tracking-tight text-amber-200 mt-2 tabular-nums">
            {rangedStats.totalRevenue.toLocaleString()}g
          </div>
          <div className="text-[11px] text-zinc-500 mt-1 tabular-nums">
            {rangedSales.length} {rangedSales.length === 1 ? 'sale' : 'sales'} logged
          </div>
        </div>

        <div className="p-4 sm:p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between text-[11px] font-medium text-zinc-500">
            <span>Net Profit</span>
            <TrendingUp className="w-3.5 h-3.5 text-emerald-400/70" />
          </div>
          <div className="flex items-baseline justify-between gap-2 mt-2">
            <span
              className={`text-2xl font-semibold tracking-tight tabular-nums ${
                rangedStats.totalNetProfit >= 0 ? 'text-emerald-400' : 'text-rose-400'
              }`}
            >
              {rangedStats.totalNetProfit >= 0 ? '+' : ''}
              {rangedStats.totalNetProfit.toLocaleString()}g
            </span>
            {rangedStats.totalRevenue > 0 && (
              <span
                title={`Gross Margin = Net Profit (${rangedStats.totalNetProfit.toLocaleString()}g) ÷ Gross Revenue (${rangedStats.totalRevenue.toLocaleString()}g)`}
                className={`text-[11px] font-medium px-1.5 py-0.5 rounded tabular-nums ${
                  marginRatio >= 0
                    ? 'bg-emerald-500/10 text-emerald-400'
                    : 'bg-rose-500/10 text-rose-400'
                }`}
              >
                {marginRatio}% margin
              </span>
            )}
          </div>
          <div
            title="Accrual profit on items sold (Gross Revenue minus recipe Craft Cost of Goods Sold)"
            className="text-[11px] text-zinc-500 mt-1 tabular-nums"
          >
            After{' '}
            {Math.max(
              0,
              Math.round(rangedStats.totalRevenue - rangedStats.totalNetProfit)
            ).toLocaleString()}
            g craft cost
          </div>
        </div>

        <div className="p-4 sm:p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between text-[11px] font-medium text-zinc-500">
            <span>Supply Spent</span>
            <PackagePlus className="w-3.5 h-3.5 text-rose-400/70" />
          </div>
          <div className="text-2xl font-semibold tracking-tight text-rose-300 mt-2 tabular-nums">
            {rangedStats.totalSpent.toLocaleString()}g
          </div>
          <div
            title="Cash Flow = Gross Revenue minus Supply Purchases (can be negative while stocking up bulk ore/ingots)"
            className="text-[11px] mt-1 tabular-nums"
          >
            <span className="text-zinc-500">Cash flow </span>
            <span
              className={
                netCashFlow >= 0
                  ? 'text-emerald-400 font-medium'
                  : 'text-rose-400 font-medium'
              }
            >
              {netCashFlow >= 0 ? '+' : ''}
              {netCashFlow.toLocaleString()}g
            </span>
          </div>
        </div>

        <div className="p-4 sm:p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between text-[11px] font-medium text-zinc-500">
            <span>Wares Sold</span>
            <Package className="w-3.5 h-3.5 text-zinc-500" />
          </div>
          <div className="text-2xl font-semibold tracking-tight text-zinc-100 mt-2 tabular-nums">
            {rangedStats.totalUnitsSold.toLocaleString()}
          </div>
          <div className="text-[11px] text-zinc-500 mt-1 tabular-nums">
            Vault value{' '}
            <span className="text-zinc-300 font-medium">{fmtCompactGold(vaultGoldValue)}</span>
          </div>
        </div>
      </div>

      {/* Section Tabs (Underline Bar) + Controls */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.07]">
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setSectionView('ledger')}
              className={`px-3 py-2.5 text-xs font-medium flex items-center gap-1.5 border-b-2 -mb-px transition-colors cursor-pointer ${
                sectionView === 'ledger'
                  ? 'border-amber-400 text-zinc-50'
                  : 'border-transparent text-zinc-500 hover:text-zinc-200'
              }`}
            >
              <ListOrdered className="w-3.5 h-3.5" />
              <span>Transactions</span>
              <span className="text-[11px] text-zinc-500 tabular-nums">
                {rangedSales.length + rangedPurchases.length}
              </span>
            </button>
            <button
              type="button"
              onClick={() => setSectionView('charts')}
              className={`px-3 py-2.5 text-xs font-medium flex items-center gap-1.5 border-b-2 -mb-px transition-colors cursor-pointer ${
                sectionView === 'charts'
                  ? 'border-amber-400 text-zinc-50'
                  : 'border-transparent text-zinc-500 hover:text-zinc-200'
              }`}
            >
              <TrendingUp className="w-3.5 h-3.5" />
              <span>Charts</span>
            </button>
            <button
              type="button"
              onClick={() => setSectionView('patrons')}
              className={`px-3 py-2.5 text-xs font-medium flex items-center gap-1.5 border-b-2 -mb-px transition-colors cursor-pointer ${
                sectionView === 'patrons'
                  ? 'border-amber-400 text-zinc-50'
                  : 'border-transparent text-zinc-500 hover:text-zinc-200'
              }`}
            >
              <Users className="w-3.5 h-3.5" />
              <span>Patrons &amp; Suppliers</span>
              <span className="text-[11px] text-zinc-500 tabular-nums">
                {patronDirectory.length}
              </span>
            </button>
          </div>

          {sectionView === 'ledger' ? (
            <div className="flex flex-wrap items-center gap-2 pb-2 w-full sm:w-auto">
              <div className="inline-flex p-0.5 rounded-lg bg-[#141418] border border-white/[0.08] text-[11px]">
                {[
                  { id: 'all', label: `All (${rangedSales.length + rangedPurchases.length})` },
                  { id: 'sales', label: `Sales (${rangedSales.length})` },
                  { id: 'purchases', label: `Purchases (${rangedPurchases.length})` }
                ].map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => {
                      setLedgerFilter(tab.id);
                      setVisibleCount(PAGE_STEP);
                    }}
                    className={`px-2.5 py-1 rounded-md font-medium cursor-pointer transition-colors ${
                      ledgerFilter === tab.id
                        ? 'bg-white/[0.09] text-zinc-100'
                        : 'text-zinc-500 hover:text-zinc-200'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              <SearchInput
                value={ledgerHistorySearch}
                onChange={setLedgerHistorySearch}
                placeholder="Search items, buyers, suppliers..."
                className="flex-1 sm:w-64"
              />
            </div>
          ) : sectionView === 'patrons' ? (
            <div className="pb-2 w-full sm:w-64">
              <SearchInput
                value={patronSearch}
                onChange={setPatronSearch}
                placeholder="Search patrons, factions, notes..."
              />
            </div>
          ) : (
            <span className="text-[11px] text-zinc-500 pb-2 hidden sm:inline">
              Daily cash flow, sales mix, spending breakdown &amp; top patrons
            </span>
          )}
        </div>

        {sectionView === 'charts' ? (
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
            <SevenDayChart sales={sales} purchases={purchases} />
            <BreakdownCharts
              metricMode={pieMetricMode}
              onChangeMetricMode={setPieMetricMode}
              data={breakdownChartsData}
              spendingData={spendingChartsData}
            />
          </div>
        ) : sectionView === 'patrons' ? (
          patronDirectory.length === 0 ? (
            <div className="py-12 text-center text-xs text-zinc-500 border border-dashed border-white/[0.08] rounded-xl bg-[#0f0f12]">
              No patrons or suppliers recorded yet.
            </div>
          ) : (
            <div className="bg-[#0f0f12] border border-white/[0.07] rounded-xl overflow-hidden divide-y divide-white/[0.05]">
              {patronDirectory.map((p) => (
                <button
                  key={p.key}
                  type="button"
                  onClick={() => onSelectPatron?.(p.name)}
                  className="w-full text-left px-4 py-3 hover:bg-white/[0.03] flex flex-wrap items-center justify-between gap-3 text-xs transition-colors cursor-pointer"
                >
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-zinc-100 text-[13px]">{p.name}</span>
                      {p.guildTag && (
                        <span className="px-1.5 py-0.5 rounded bg-white/[0.06] text-[10px] font-medium text-zinc-300">
                          {p.guildTag}
                        </span>
                      )}
                      {p.openOrders > 0 && (
                        <span className="px-1.5 py-0.5 rounded bg-sky-500/10 text-[10px] font-medium text-sky-300 tabular-nums">
                          {p.openOrders} open {p.openOrders === 1 ? 'order' : 'orders'}
                        </span>
                      )}
                      {p.tabBalance !== 0 && (
                        <span
                          className={`px-1.5 py-0.5 rounded text-[10px] font-medium tabular-nums ${
                            p.tabBalance > 0
                              ? 'bg-rose-500/10 text-rose-300'
                              : 'bg-emerald-500/10 text-emerald-300'
                          }`}
                        >
                          {p.tabBalance > 0
                            ? `Owes ${p.tabBalance.toLocaleString()}g`
                            : `${Math.abs(p.tabBalance).toLocaleString()}g credit`}
                        </span>
                      )}
                    </div>
                    {p.notes && <div className="text-[11px] text-zinc-500 truncate">{p.notes}</div>}
                  </div>

                  <div className="flex items-center gap-4 shrink-0 tabular-nums">
                    {p.revenue > 0 && (
                      <div className="text-right">
                        <div className="font-medium text-amber-200">
                          {p.revenue.toLocaleString()}g
                        </div>
                        <div className="text-[10px] text-zinc-500">
                          {p.salesCount} {p.salesCount === 1 ? 'sale' : 'sales'}
                        </div>
                      </div>
                    )}
                    {p.suppliedGold > 0 && (
                      <div className="text-right">
                        <div className="font-medium text-emerald-300">
                          {p.suppliedGold.toLocaleString()}g
                        </div>
                        <div className="text-[10px] text-zinc-500">
                          {p.purchasesCount} supplied
                        </div>
                      </div>
                    )}
                    <ArrowRight className="w-3.5 h-3.5 text-zinc-600" />
                  </div>
                </button>
              ))}
            </div>
          )
        ) : unifiedEntries.length === 0 ? (
          <div className="py-12 text-center text-xs text-zinc-500 border border-dashed border-white/[0.08] rounded-xl bg-[#0f0f12]">
            {isSearching
              ? 'No matching transactions found.'
              : ledgerFilter === 'sales'
              ? 'No sales recorded in this range.'
              : ledgerFilter === 'purchases'
              ? 'No supply purchases recorded in this range.'
              : 'No sales or purchases recorded in this range.'}
          </div>
        ) : (
          <div className="space-y-3">
            <div className="bg-[#0f0f12] border border-white/[0.07] rounded-xl overflow-hidden divide-y divide-white/[0.05]">
              {displayedEntries.map((entry) => {
                const isSale = entry.entryType === 'sale';
                const r = entry.record;
                const rowKey = `${entry.entryType}_${entry.id}`;
                const isVoidPromptOpen = voidPromptKey === rowKey;
                const counterpartyName = isSale ? r.customer : r.supplier;

                return (
                  <div
                    key={rowKey}
                    className="group/tx px-4 py-3 hover:bg-white/[0.025] flex flex-wrap items-center justify-between gap-3 text-xs transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className={`px-1.5 py-0.5 rounded text-[10px] font-medium uppercase tracking-wide shrink-0 ${
                          isSale
                            ? 'bg-amber-500/10 text-amber-300'
                            : 'bg-rose-500/10 text-rose-300'
                        }`}
                      >
                        {isSale ? 'Sale' : 'Buy'}
                      </span>
                      <div className="min-w-0">
                        <div className="font-medium text-zinc-100 truncate text-[13px]">
                          {r.qty}× {r.itemName}
                        </div>
                        <div className="text-[11px] text-zinc-500 truncate mt-0.5 flex items-center gap-1 flex-wrap">
                          <span>{r.date}</span>
                          {!isSale && r.kind && (
                            <>
                              <span>·</span>
                              <span>{r.kind}</span>
                            </>
                          )}
                          {counterpartyName && (
                            <>
                              <span>·</span>
                              {onSelectPatron ? (
                                <button
                                  type="button"
                                  onClick={() => onSelectPatron(counterpartyName)}
                                  className="text-zinc-400 hover:text-amber-300 transition-colors cursor-pointer"
                                >
                                  {counterpartyName}
                                </button>
                              ) : (
                                <span>{counterpartyName}</span>
                              )}
                            </>
                          )}
                          {r.recordedByName && (
                            <span className="text-zinc-600">· by {r.recordedByName}</span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-3 shrink-0 ml-auto">
                      <div className="text-right tabular-nums">
                        {isSale ? (
                          <>
                            <div className="font-medium text-amber-200 text-[13px]">
                              +{Number(r.totalRevenue || 0).toLocaleString()}g
                            </div>
                            <div
                              className={`text-[11px] ${
                                Number(r.netProfit || 0) >= 0 ? 'text-emerald-400/90' : 'text-rose-400'
                              }`}
                            >
                              {Number(r.netProfit || 0) >= 0 ? '+' : ''}
                              {Number(r.netProfit || 0).toLocaleString()}g net
                            </div>
                          </>
                        ) : (
                          <>
                            <div className="font-medium text-rose-300 text-[13px]">
                              -{Number(r.totalCost || 0).toLocaleString()}g
                            </div>
                            <div className="text-[11px] text-zinc-500">
                              {Number(r.unitCost || 0).toLocaleString()}g each
                            </div>
                          </>
                        )}
                      </div>

                      {canLogSalesPurchases &&
                        (isVoidPromptOpen ? (
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                if (isSale) deleteSale(r.id, { restoreInventory: true });
                                else deletePurchase(r.id, { revertInventory: true });
                                setVoidPromptKey('');
                              }}
                              title={
                                isSale
                                  ? 'Delete sale and restore deducted stock/materials'
                                  : 'Delete purchase and remove added stock'
                              }
                              className="px-2 py-1 rounded-md bg-amber-500 hover:bg-amber-400 text-zinc-950 font-semibold text-[11px] inline-flex items-center gap-1 cursor-pointer transition-colors"
                            >
                              <RotateCcw className="w-3 h-3" />
                              <span>{isSale ? 'Void + Restore' : 'Void + Revert'}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                if (isSale) deleteSale(r.id, { restoreInventory: false });
                                else deletePurchase(r.id, { revertInventory: false });
                                setVoidPromptKey('');
                              }}
                              className="px-2 py-1 rounded-md bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/35 text-rose-300 font-medium text-[11px] cursor-pointer transition-colors"
                            >
                              Remove Only
                            </button>
                            <button
                              type="button"
                              onClick={() => setVoidPromptKey('')}
                              className="px-1.5 py-1 rounded-md text-zinc-400 hover:text-zinc-200 text-[11px] cursor-pointer"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <div className="flex items-center gap-0.5 opacity-0 group-hover/tx:opacity-100 group-focus-within/tx:opacity-100 transition-opacity">
                            <button
                              type="button"
                              onClick={() =>
                                isSale ? setEditingSale({ ...r }) : setEditingPurchase({ ...r })
                              }
                              title={isSale ? 'Edit Sale' : 'Edit Purchase'}
                              aria-label={isSale ? 'Edit Sale' : 'Edit Purchase'}
                              className="p-1.5 rounded-lg text-zinc-500 hover:text-zinc-100 hover:bg-white/[0.06] cursor-pointer transition-colors"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setVoidPromptKey(rowKey)}
                              title={isSale ? 'Void / Remove Sale' : 'Void / Remove Purchase'}
                              aria-label={isSale ? 'Void / Remove Sale' : 'Void / Remove Purchase'}
                              className="p-1.5 rounded-lg text-zinc-500 hover:text-rose-300 hover:bg-rose-500/10 transition-colors cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ))}
                    </div>
                  </div>
                );
              })}
            </div>

            {!isSearching && unifiedEntries.length > visibleCount && (
              <button
                type="button"
                onClick={() => setVisibleCount((c) => c + PAGE_STEP)}
                className="w-full py-2 rounded-lg bg-[#141418] hover:bg-white/[0.06] border border-white/[0.08] text-xs font-medium text-zinc-300 cursor-pointer transition-colors"
              >
                Show more ({unifiedEntries.length - visibleCount} remaining)
              </button>
            )}
          </div>
        )}
      </div>

      {/* Edit Modals */}
      {editingSale && canLogSalesPurchases && (
        <EditSaleModal sale={editingSale} onClose={() => setEditingSale(null)} />
      )}
      {editingPurchase && canLogSalesPurchases && (
        <EditPurchaseModal purchase={editingPurchase} onClose={() => setEditingPurchase(null)} />
      )}
    </div>
  );
}
