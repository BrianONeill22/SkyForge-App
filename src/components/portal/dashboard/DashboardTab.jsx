import React, { useState, useMemo } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Coins,
  Edit3,
  ListOrdered,
  Package,
  PackagePlus,
  Scroll,
  ScrollText,
  TrendingUp
} from 'lucide-react';
import { useForgeAuth, useForgeLedgerContext } from '../../../context/ForgeContext';
import { isRoutineLowStock } from '../../../utils/rareMaterials';
import {
  buildBreakdownChartsData,
  buildSpendingBreakdownData
} from '../../../utils/pricing';
import SearchInput from '../../common/SearchInput';
import ConfirmDeleteButton from '../../common/ConfirmDeleteButton';
import EditSaleModal from './EditSaleModal';
import EditPurchaseModal from './EditPurchaseModal';
import SevenDayChart from './SevenDayChart';
import BreakdownCharts from './BreakdownCharts';

const PAGE_STEP = 15;

function fmtCompactGold(val) {
  const num = Number(val) || 0;
  if (Math.abs(num) >= 10000) return `${(num / 1000).toFixed(1)}k g`;
  return `${Math.round(num).toLocaleString()}g`;
}

export default function DashboardTab({ onGenerateParchment, onNavigateTab }) {
  const {
    sales,
    purchases,
    catalogItems,
    resolvedMaterials,
    orders,
    dashboardStats,
    deleteSale,
    deletePurchase
  } = useForgeLedgerContext();
  const { canLogSalesPurchases } = useForgeAuth();

  const [sectionView, setSectionView] = useState('ledger'); // 'ledger' | 'charts'
  const [pieMetricMode, setPieMetricMode] = useState('revenue');
  const [ledgerFilter, setLedgerFilter] = useState('all'); // 'all' | 'sales' | 'purchases'
  const [ledgerHistorySearch, setLedgerHistorySearch] = useState('');
  const [visibleCount, setVisibleCount] = useState(PAGE_STEP);
  const [editingSale, setEditingSale] = useState(null);
  const [editingPurchase, setEditingPurchase] = useState(null);

  const vaultGoldValue = useMemo(
    () =>
      resolvedMaterials.reduce(
        (sum, m) => sum + (Number(m.stock) || 0) * (Number(m.buyPrice) || 0),
        0
      ),
    [resolvedMaterials]
  );

  // Low-stock + pending orders attention check
  const attention = useMemo(() => {
    const lowMaterials = resolvedMaterials
      .filter((m) => isRoutineLowStock(m))
      .sort((a, b) => (Number(a.stock) || 0) - (Number(b.stock) || 0));

    const outCount = lowMaterials.filter((m) => (Number(m.stock) || 0) <= 0).length;
    const pendingOrdersCount = orders.filter((o) => o.status === 'pending').length;

    return {
      lowMaterials,
      outCount,
      pendingOrdersCount,
      hasAny: lowMaterials.length > 0 || pendingOrdersCount > 0
    };
  }, [resolvedMaterials, orders]);

  const marginRatio =
    dashboardStats.totalRevenue > 0
      ? Math.round((dashboardStats.totalNetProfit / dashboardStats.totalRevenue) * 100)
      : 0;

  const netCashFlow = dashboardStats.totalRevenue - dashboardStats.totalSpent;
  const isSearching = Boolean(ledgerHistorySearch.trim());

  const breakdownChartsData = useMemo(
    () =>
      sectionView === 'charts'
        ? buildBreakdownChartsData(sales, catalogItems, pieMetricMode)
        : null,
    [sectionView, sales, catalogItems, pieMetricMode]
  );

  const spendingChartsData = useMemo(
    () =>
      sectionView === 'charts'
        ? buildSpendingBreakdownData(purchases, resolvedMaterials)
        : null,
    [sectionView, purchases, resolvedMaterials]
  );

  const unifiedEntries = useMemo(() => {
    const saleEntries = sales.map((s, idx) => ({
      entryType: 'sale',
      id: s.id,
      date: s.date || '',
      orderIdx: idx,
      record: s
    }));
    const purchaseEntries = purchases.map((p, idx) => ({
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
  }, [sales, purchases, ledgerFilter, ledgerHistorySearch]);

  const displayedEntries = isSearching
    ? unifiedEntries
    : unifiedEntries.slice(0, visibleCount);

  return (
    <div className="space-y-6">
      {/* Unboxed Page Header */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-zinc-50">Overview</h1>
          <p className="text-xs text-zinc-500 mt-0.5">
            Ledger totals, cash flow, and transaction history.
          </p>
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

            {attention.lowMaterials.length > 0 && attention.pendingOrdersCount > 0 && (
              <span className="text-zinc-700">·</span>
            )}

            {attention.pendingOrdersCount > 0 && (
              <button
                type="button"
                onClick={() => onNavigateTab?.('orders')}
                className="text-zinc-400 hover:text-zinc-100 inline-flex items-center gap-1 transition-colors cursor-pointer tabular-nums"
              >
                <Scroll className="w-3 h-3 text-sky-400" />
                <span>
                  <span className="text-zinc-100 font-medium">{attention.pendingOrdersCount}</span>{' '}
                  pending {attention.pendingOrdersCount === 1 ? 'order' : 'orders'}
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
            {dashboardStats.totalRevenue.toLocaleString()}g
          </div>
          <div className="text-[11px] text-zinc-500 mt-1 tabular-nums">
            {sales.length} {sales.length === 1 ? 'sale' : 'sales'} logged
          </div>
        </div>

        <div className="p-4 sm:p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between text-[11px] font-medium text-zinc-500">
            <span>Net Profit</span>
            <TrendingUp className="w-3.5 h-3.5 text-emerald-400/70" />
          </div>
          <div className="flex items-baseline justify-between gap-2 mt-2">
            <span className="text-2xl font-semibold tracking-tight text-emerald-400 tabular-nums">
              {dashboardStats.totalNetProfit.toLocaleString()}g
            </span>
            {dashboardStats.totalRevenue > 0 && (
              <span className="text-[11px] font-medium px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-400 tabular-nums">
                {marginRatio}%
              </span>
            )}
          </div>
          <div className="text-[11px] text-zinc-500 mt-1">After craft cost</div>
        </div>

        <div className="p-4 sm:p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between text-[11px] font-medium text-zinc-500">
            <span>Supply Spent</span>
            <PackagePlus className="w-3.5 h-3.5 text-rose-400/70" />
          </div>
          <div className="text-2xl font-semibold tracking-tight text-rose-300 mt-2 tabular-nums">
            {dashboardStats.totalSpent.toLocaleString()}g
          </div>
          <div className="text-[11px] mt-1 tabular-nums">
            <span className="text-zinc-500">Net cash </span>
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
            {dashboardStats.totalUnitsSold.toLocaleString()}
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
                {sales.length + purchases.length}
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
          </div>

          {sectionView === 'ledger' ? (
            <div className="flex flex-wrap items-center gap-2 pb-2 w-full sm:w-auto">
              <div className="inline-flex p-0.5 rounded-lg bg-[#141418] border border-white/[0.08] text-[11px]">
                {[
                  { id: 'all', label: `All (${sales.length + purchases.length})` },
                  { id: 'sales', label: `Sales (${sales.length})` },
                  { id: 'purchases', label: `Purchases (${purchases.length})` }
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
        ) : unifiedEntries.length === 0 ? (
          <div className="py-12 text-center text-xs text-zinc-500 border border-dashed border-white/[0.08] rounded-xl bg-[#0f0f12]">
            {isSearching
              ? 'No matching transactions found.'
              : ledgerFilter === 'sales'
              ? 'No sales recorded yet.'
              : ledgerFilter === 'purchases'
              ? 'No supply purchases recorded yet.'
              : 'No sales or purchases recorded yet.'}
          </div>
        ) : (
          <div className="space-y-3">
            <div className="bg-[#0f0f12] border border-white/[0.07] rounded-xl overflow-hidden divide-y divide-white/[0.05]">
              {displayedEntries.map((entry) => {
                const isSale = entry.entryType === 'sale';
                const r = entry.record;
                return (
                  <div
                    key={`${entry.entryType}_${entry.id}`}
                    className="group/tx px-4 py-3 hover:bg-white/[0.025] flex items-center justify-between gap-3 text-xs transition-colors"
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
                        <div className="text-[11px] text-zinc-500 truncate mt-0.5">
                          {isSale
                            ? `${r.date} · ${r.customer}`
                            : `${r.date} · ${r.kind} · ${r.supplier}`}
                          {r.recordedByName && (
                            <span className="text-zinc-600"> · by {r.recordedByName}</span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-3 shrink-0">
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

                      {canLogSalesPurchases && (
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
                          <ConfirmDeleteButton
                            onConfirm={() => (isSale ? deleteSale(r.id) : deletePurchase(r.id))}
                            title={isSale ? 'Remove Sale' : 'Remove Purchase'}
                            className="p-1.5 rounded-lg text-zinc-500 hover:text-rose-300 hover:bg-rose-500/10 transition-colors cursor-pointer"
                          />
                        </div>
                      )}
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
