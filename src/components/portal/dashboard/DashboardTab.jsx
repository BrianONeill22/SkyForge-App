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

  // Simple low-stock + pending orders attention check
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
      if (entry.entryType === 'sale') {
        return (
          (r.itemName || '').toLowerCase().includes(q) ||
          (r.customer || '').toLowerCase().includes(q) ||
          (r.date || '').includes(q)
        );
      }
      return (
        (r.itemName || '').toLowerCase().includes(q) ||
        (r.supplier || '').toLowerCase().includes(q) ||
        (r.kind || '').toLowerCase().includes(q) ||
        (r.date || '').includes(q)
      );
    });
  }, [sales, purchases, ledgerFilter, ledgerHistorySearch]);

  const displayedEntries = isSearching
    ? unifiedEntries
    : unifiedEntries.slice(0, visibleCount);

  return (
    <div className="space-y-4">
      {/* Calm Single-Line Attention Bar */}
      {attention.hasAny && (
        <div
          className={`rounded-2xl px-4 py-3 border flex flex-wrap items-center justify-between gap-3 ${
            attention.outCount > 0
              ? 'bg-red-950/20 border-red-500/25'
              : 'bg-amber-950/20 border-amber-500/25'
          }`}
        >
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs min-w-0">
            <span
              className={`inline-flex items-center gap-1.5 font-semibold shrink-0 ${
                attention.outCount > 0 ? 'text-red-300' : 'text-amber-300'
              }`}
            >
              <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
              <span>Needs Attention</span>
            </span>

            {attention.lowMaterials.length > 0 && (
              <button
                type="button"
                onClick={() => onNavigateTab?.('stock')}
                className="text-zinc-300 hover:text-amber-200 transition-colors cursor-pointer tabular-nums"
              >
                <strong className="text-zinc-100">{attention.lowMaterials.length}</strong>{' '}
                {attention.lowMaterials.length === 1 ? 'material' : 'materials'} low
                {attention.outCount > 0 && (
                  <span className="text-red-300/90"> ({attention.outCount} out)</span>
                )}
              </button>
            )}

            {attention.lowMaterials.length > 0 && attention.pendingOrdersCount > 0 && (
              <span className="text-zinc-700">•</span>
            )}

            {attention.pendingOrdersCount > 0 && (
              <button
                type="button"
                onClick={() => onNavigateTab?.('orders')}
                className="text-sky-300 hover:text-sky-200 inline-flex items-center gap-1 transition-colors cursor-pointer tabular-nums"
              >
                <Scroll className="w-3 h-3" />
                <span>
                  <strong>{attention.pendingOrdersCount}</strong> pending{' '}
                  {attention.pendingOrdersCount === 1 ? 'order' : 'orders'}
                </span>
              </button>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {onGenerateParchment && attention.lowMaterials.length > 0 && (
              <button
                type="button"
                onClick={onGenerateParchment}
                title="Generate & copy Jorrvaskr Restock Parchment showing needed materials"
                className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-zinc-950 font-bold text-xs flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <ScrollText className="w-3.5 h-3.5" />
                <span>Restock Parchment</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => onNavigateTab?.('stock')}
              className="px-2.5 py-1.5 rounded-lg bg-zinc-900/70 hover:bg-zinc-800/80 border border-zinc-800 text-zinc-300 hover:text-zinc-100 font-medium text-xs flex items-center gap-1 cursor-pointer transition-colors"
            >
              <span>Open Vault</span>
              <ArrowRight className="w-3.5 h-3.5 text-amber-400/90" />
            </button>
          </div>
        </div>
      )}

      {/* Calm 4-Card KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="bg-[#16161a] border border-zinc-800/70 rounded-2xl p-4 sm:p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between text-[11px] font-medium text-zinc-400">
            <span>Gross Revenue</span>
            <Coins className="w-3.5 h-3.5 text-amber-400/70" />
          </div>
          <div className="text-xl sm:text-2xl font-serif font-bold text-amber-200 mt-2 tabular-nums">
            {dashboardStats.totalRevenue.toLocaleString()}g
          </div>
          <div className="text-[11px] text-zinc-500 mt-1.5 tabular-nums">
            {sales.length} {sales.length === 1 ? 'sale' : 'sales'} logged
          </div>
        </div>

        <div className="bg-[#16161a] border border-zinc-800/70 rounded-2xl p-4 sm:p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between text-[11px] font-medium text-zinc-400">
            <span>Net Profit</span>
            <TrendingUp className="w-3.5 h-3.5 text-emerald-400/70" />
          </div>
          <div className="flex items-baseline justify-between gap-2 mt-2">
            <span className="text-xl sm:text-2xl font-serif font-bold text-emerald-400 tabular-nums">
              {dashboardStats.totalNetProfit.toLocaleString()}g
            </span>
            {dashboardStats.totalRevenue > 0 && (
              <span className="text-[11px] font-semibold px-1.5 py-0.5 rounded-md bg-emerald-500/10 text-emerald-300 tabular-nums">
                {marginRatio}%
              </span>
            )}
          </div>
          <div className="text-[11px] text-zinc-500 mt-1.5">After craft cost</div>
        </div>

        <div className="bg-[#16161a] border border-zinc-800/70 rounded-2xl p-4 sm:p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between text-[11px] font-medium text-zinc-400">
            <span>Supply Spent</span>
            <PackagePlus className="w-3.5 h-3.5 text-rose-400/70" />
          </div>
          <div className="text-xl sm:text-2xl font-serif font-bold text-rose-300 mt-2 tabular-nums">
            {dashboardStats.totalSpent.toLocaleString()}g
          </div>
          <div className="text-[11px] mt-1.5 tabular-nums">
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

        <div className="bg-[#16161a] border border-zinc-800/70 rounded-2xl p-4 sm:p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between text-[11px] font-medium text-zinc-400">
            <span>Wares Sold</span>
            <Package className="w-3.5 h-3.5 text-zinc-500" />
          </div>
          <div className="text-xl sm:text-2xl font-serif font-bold text-zinc-100 mt-2 tabular-nums">
            {dashboardStats.totalUnitsSold.toLocaleString()}
          </div>
          <div className="text-[11px] text-zinc-500 mt-1.5 tabular-nums">
            Vault value{' '}
            <span className="text-amber-200/90 font-medium">{fmtCompactGold(vaultGoldValue)}</span>
          </div>
        </div>
      </div>

      {/* Unified Transactions | Sales Charts Switcher */}
      <div className="bg-[#16161a] border border-zinc-800/70 rounded-2xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex p-1 rounded-xl bg-zinc-950/90 border border-zinc-800/80 text-xs">
            <button
              type="button"
              onClick={() => setSectionView('ledger')}
              className={`px-3 py-1.5 rounded-lg font-semibold flex items-center gap-1.5 cursor-pointer transition-colors ${
                sectionView === 'ledger'
                  ? 'bg-amber-500 text-zinc-950'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <ListOrdered className="w-3.5 h-3.5" />
              <span>Transactions ({sales.length + purchases.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setSectionView('charts')}
              className={`px-3 py-1.5 rounded-lg font-semibold flex items-center gap-1.5 cursor-pointer transition-colors ${
                sectionView === 'charts'
                  ? 'bg-amber-500 text-zinc-950'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <TrendingUp className="w-3.5 h-3.5" />
              <span>Charts</span>
            </button>
          </div>

          {sectionView === 'ledger' ? (
            <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
              <div className="inline-flex p-0.5 rounded-lg bg-zinc-950 border border-zinc-800 text-xs">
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
                    className={`px-2.5 py-1 rounded font-semibold cursor-pointer transition-colors ${
                      ledgerFilter === tab.id
                        ? 'bg-amber-500/20 text-amber-200'
                        : 'text-zinc-400 hover:text-zinc-200'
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
            <span className="text-xs text-zinc-400 hidden sm:inline">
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
          <div className="py-12 text-center text-xs text-zinc-400 border border-dashed border-zinc-800/80 rounded-xl">
            {isSearching
              ? 'No matching transactions found.'
              : ledgerFilter === 'sales'
              ? 'No sales recorded yet.'
              : ledgerFilter === 'purchases'
              ? 'No supply purchases recorded yet.'
              : 'No sales or purchases recorded yet.'}
          </div>
        ) : (
          <>
            <div className="divide-y divide-zinc-800/40 rounded-xl border border-zinc-800/60 bg-[#121215] overflow-hidden">
              {displayedEntries.map((entry) => {
                const isSale = entry.entryType === 'sale';
                const r = entry.record;
                return (
                  <div
                    key={`${entry.entryType}_${entry.id}`}
                    className="group/tx px-4 py-3 hover:bg-zinc-900/50 flex items-center justify-between gap-3 text-xs transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className={`px-2 py-0.5 rounded-md text-[10px] font-semibold uppercase tracking-wide shrink-0 ${
                          isSale
                            ? 'bg-amber-500/10 text-amber-300'
                            : 'bg-rose-500/10 text-rose-300'
                        }`}
                      >
                        {isSale ? 'Sale' : 'Buy'}
                      </span>
                      <div className="min-w-0">
                        <div className="font-semibold text-zinc-100 truncate text-[13px]">
                          {r.qty}× {r.itemName}
                        </div>
                        <div className="text-[11px] text-zinc-500 truncate mt-0.5">
                          {isSale
                            ? `${r.date} • ${r.customer}`
                            : `${r.date} • ${r.kind} • ${r.supplier}`}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-3 shrink-0">
                      <div className="text-right tabular-nums">
                        {isSale ? (
                          <>
                            <div className="font-semibold text-amber-200 text-[13px]">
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
                            <div className="font-semibold text-rose-300 text-[13px]">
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
                            className="p-1.5 rounded-lg text-zinc-400 hover:text-amber-300 hover:bg-zinc-800/80 cursor-pointer transition-colors"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <ConfirmDeleteButton
                            onConfirm={() => (isSale ? deleteSale(r.id) : deletePurchase(r.id))}
                            title={isSale ? 'Remove Sale' : 'Remove Purchase'}
                            className="p-1.5 rounded-lg text-zinc-500 hover:text-rose-300 hover:bg-rose-950/50 transition-colors cursor-pointer"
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
                className="w-full py-2 rounded-lg bg-zinc-900/80 hover:bg-zinc-800 border border-zinc-800 text-xs font-semibold text-zinc-300 cursor-pointer transition-colors"
              >
                Show more ({unifiedEntries.length - visibleCount} remaining)
              </button>
            )}
          </>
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
