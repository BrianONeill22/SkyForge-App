import React, { useState, useMemo } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Coins,
  Edit3,
  Package,
  PackagePlus,
  Scroll,
  TrendingUp
} from 'lucide-react';
import { useForgeAuth, useForgeLedgerContext } from '../../../context/ForgeContext';
import {
  buildBreakdownChartsData,
  buildSpendingBreakdownData
} from '../../../utils/pricing';
import { buildSalesResourceForecast } from '../../../utils/forecasting';
import {
  isSpecialTierMaterial,
  isRoutineLowStock,
  getSuggestedRestockQty
} from '../../../utils/rareMaterials';
import SearchInput from '../../common/SearchInput';
import ConfirmDeleteButton from '../../common/ConfirmDeleteButton';
import SevenDayChart from './SevenDayChart';
import BreakdownCharts from './BreakdownCharts';
import EditSaleModal from './EditSaleModal';
import EditPurchaseModal from './EditPurchaseModal';

const PAGE_STEP = 12;

function fmtRunwayShort(days) {
  if (!Number.isFinite(days)) return '—';
  if (days <= 0) return 'Out';
  if (days < 1) return '<1d';
  return `${days.toFixed(1)}d`;
}

function fmtCompactGold(val) {
  const num = Number(val) || 0;
  if (Math.abs(num) >= 10000) return `${(num / 1000).toFixed(1)}k g`;
  return `${Math.round(num).toLocaleString()}g`;
}

export default function DashboardTab({ onOpenRestockPurchase, onNavigateTab }) {
  const {
    sales,
    purchases,
    catalogItems,
    enrichedCatalog,
    resolvedMaterials,
    orders,
    supplyRecords,
    dashboardStats,
    deleteSale,
    deletePurchase
  } = useForgeLedgerContext();
  const { canLogSalesPurchases } = useForgeAuth();

  const [pieMetricMode, setPieMetricMode] = useState('revenue');
  const [ledgerFilter, setLedgerFilter] = useState('all'); // 'all' | 'sales' | 'purchases'
  const [ledgerHistorySearch, setLedgerHistorySearch] = useState('');
  const [visibleCount, setVisibleCount] = useState(PAGE_STEP);
  const [editingSale, setEditingSale] = useState(null);
  const [editingPurchase, setEditingPurchase] = useState(null);

  const breakdownChartsData = useMemo(
    () => buildBreakdownChartsData(sales, catalogItems, pieMetricMode),
    [sales, catalogItems, pieMetricMode]
  );

  const spendingChartsData = useMemo(
    () => buildSpendingBreakdownData(purchases, resolvedMaterials),
    [purchases, resolvedMaterials]
  );

  const vaultGoldValue = useMemo(
    () =>
      resolvedMaterials.reduce(
        (sum, m) => sum + (Number(m.stock) || 0) * (Number(m.buyPrice) || 0),
        0
      ),
    [resolvedMaterials]
  );

  // Lightweight 7-day attention check (surfaces urgent shortages & pending orders without clutter)
  const attention = useMemo(() => {
    const forecast = buildSalesResourceForecast({
      sales,
      enrichedCatalog,
      catalogItems,
      resolvedMaterials,
      orders,
      supplyRecords,
      lookbackDays: 14,
      horizonDays: 7,
      includePendingOrders: true,
      subtractIncomingDeliveries: true
    });

    const shortfalls = forecast.resourceForecast.filter(
      (r) => r.shortfall > 0 && !isSpecialTierMaterial(r.material) && !isSpecialTierMaterial(r.matId)
    );
    const criticalCount = shortfalls.filter((r) => r.urgency === 'critical').length;

    const lowStockFallback =
      shortfalls.length === 0
        ? resolvedMaterials
            .filter((m) => isRoutineLowStock(m))
            .sort((a, b) => (Number(a.stock) || 0) - (Number(b.stock) || 0))
        : [];

    const pendingOrdersCount = orders.filter((o) => o.status === 'pending').length;
    const totalRestockCost = shortfalls.reduce((s, r) => s + (r.estimatedRestockCost || 0), 0);

    return {
      shortfalls,
      criticalCount,
      lowStockFallback,
      pendingOrdersCount,
      totalRestockCost,
      hasAny:
        shortfalls.length > 0 || lowStockFallback.length > 0 || pendingOrdersCount > 0
    };
  }, [sales, enrichedCatalog, catalogItems, resolvedMaterials, orders, supplyRecords]);

  const handleQuickRestockAttention = () => {
    if (!onOpenRestockPurchase) return;
    if (attention.shortfalls.length > 0) {
      onOpenRestockPurchase(
        attention.shortfalls.map((r) => ({ matId: r.matId, qty: r.shortfall })),
        {
          title: `Restock ${attention.shortfalls.length} 7-Day Shortfalls`,
          subtitle: 'Pre-filled from your current sales pace & pending orders.'
        }
      );
      return;
    }
    if (attention.lowStockFallback.length > 0) {
      const items = attention.lowStockFallback
        .map((m) => ({ matId: m.id, qty: getSuggestedRestockQty(m) }))
        .filter((i) => i.qty > 0);
      if (items.length === 0) return;
      onOpenRestockPurchase(items, {
        title: `Restock ${items.length} Low-Stock Materials`,
        subtitle: 'Pre-filled to top up low materials to their Min target.'
      });
    }
  };

  const marginRatio =
    dashboardStats.totalRevenue > 0
      ? Math.round((dashboardStats.totalNetProfit / dashboardStats.totalRevenue) * 100)
      : 0;

  const netCashFlow = dashboardStats.totalRevenue - dashboardStats.totalSpent;
  const isSearching = Boolean(ledgerHistorySearch.trim());

  // Unified chronological ledger combining sales & purchases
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
      {/* Compact "Needs Attention" Strip — only renders when resources or orders need action */}
      {attention.hasAny && (
        <div
          className={`rounded-xl px-4 py-3 border flex flex-wrap items-center justify-between gap-3 ${
            attention.criticalCount > 0
              ? 'bg-red-950/30 border-red-500/40'
              : 'bg-amber-950/25 border-amber-500/35'
          }`}
        >
          <div className="flex flex-wrap items-center gap-2 min-w-0">
            <span
              className={`inline-flex items-center gap-1.5 text-xs font-bold shrink-0 ${
                attention.criticalCount > 0 ? 'text-red-300' : 'text-amber-300'
              }`}
            >
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>
                {attention.criticalCount > 0 ? 'Running Low Soon:' : 'Needs Attention:'}
              </span>
            </span>

            {attention.shortfalls.length > 0 ? (
              <div className="flex flex-wrap items-center gap-1.5">
                {attention.shortfalls.slice(0, 3).map((row) => (
                  <button
                    key={row.matId}
                    type="button"
                    onClick={() => onNavigateTab?.('stock', 'health')}
                    className={`px-2 py-0.5 rounded-md text-[11px] font-semibold border tabular-nums cursor-pointer transition-colors ${
                      row.urgency === 'critical'
                        ? 'bg-red-500/15 border-red-500/40 text-red-200 hover:bg-red-500/25'
                        : 'bg-amber-500/15 border-amber-500/40 text-amber-200 hover:bg-amber-500/25'
                    }`}
                  >
                    {row.material.name}{' '}
                    <span className="opacity-80">• {fmtRunwayShort(row.daysOfCover)}</span>
                  </button>
                ))}
                {attention.shortfalls.length > 3 && (
                  <button
                    type="button"
                    onClick={() => onNavigateTab?.('stock', 'health')}
                    className="px-2 py-0.5 rounded-md text-[11px] font-semibold bg-zinc-900/90 border border-zinc-700 text-zinc-300 hover:text-amber-200 cursor-pointer"
                  >
                    +{attention.shortfalls.length - 3} more
                  </button>
                )}
              </div>
            ) : attention.lowStockFallback.length > 0 ? (
              <div className="flex flex-wrap items-center gap-1.5">
                {attention.lowStockFallback.slice(0, 3).map((mat) => (
                  <button
                    key={mat.id}
                    type="button"
                    onClick={() => onNavigateTab?.('stock', 'health')}
                    className="px-2 py-0.5 rounded-md text-[11px] font-semibold bg-amber-500/15 border border-amber-500/40 text-amber-200 hover:bg-amber-500/25 tabular-nums cursor-pointer transition-colors"
                  >
                    {mat.name} <span className="opacity-80">• {mat.stock} left</span>
                  </button>
                ))}
                {attention.lowStockFallback.length > 3 && (
                  <button
                    type="button"
                    onClick={() => onNavigateTab?.('stock', 'health')}
                    className="px-2 py-0.5 rounded-md text-[11px] font-semibold bg-zinc-900/90 border border-zinc-700 text-zinc-300 hover:text-amber-200 cursor-pointer"
                  >
                    +{attention.lowStockFallback.length - 3} low
                  </button>
                )}
              </div>
            ) : null}

            {attention.pendingOrdersCount > 0 && (
              <button
                type="button"
                onClick={() => onNavigateTab?.('orders')}
                className="px-2 py-0.5 rounded-md text-[11px] font-semibold bg-sky-500/15 border border-sky-500/35 text-sky-200 hover:bg-sky-500/25 flex items-center gap-1 cursor-pointer transition-colors"
              >
                <Scroll className="w-3 h-3" />
                <span>
                  {attention.pendingOrdersCount} pending{' '}
                  {attention.pendingOrdersCount === 1 ? 'order' : 'orders'}
                </span>
              </button>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {canLogSalesPurchases &&
              onOpenRestockPurchase &&
              (attention.shortfalls.length > 0 || attention.lowStockFallback.length > 0) && (
                <button
                  type="button"
                  onClick={handleQuickRestockAttention}
                  className="px-2.5 py-1 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-bold text-xs flex items-center gap-1 cursor-pointer transition-colors"
                >
                  <PackagePlus className="w-3.5 h-3.5" />
                  <span>
                    Restock{' '}
                    {attention.shortfalls.length > 0 && attention.totalRestockCost > 0
                      ? `(~${fmtCompactGold(attention.totalRestockCost)})`
                      : `(${attention.shortfalls.length || attention.lowStockFallback.length})`}
                  </span>
                </button>
              )}
            <button
              type="button"
              onClick={() => onNavigateTab?.('stock', 'health')}
              className="px-2.5 py-1 rounded-lg bg-zinc-900/90 hover:bg-zinc-800 border border-zinc-700 text-zinc-200 font-semibold text-xs flex items-center gap-1 cursor-pointer transition-colors"
            >
              <span>Runway &amp; Forecast</span>
              <ArrowRight className="w-3.5 h-3.5 text-amber-400" />
            </button>
          </div>
        </div>
      )}

      {/* Clean 4-Card KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-[#18181b] border border-zinc-800/90 rounded-xl p-4 flex flex-col justify-between">
          <div className="flex items-center justify-between text-xs text-zinc-400">
            <span>Gross Revenue</span>
            <Coins className="w-4 h-4 text-amber-400/80" />
          </div>
          <div className="text-xl sm:text-2xl font-serif font-bold text-amber-300 mt-1.5 tabular-nums">
            {dashboardStats.totalRevenue.toLocaleString()}g
          </div>
          <div className="text-[11px] text-zinc-500 mt-1 tabular-nums">
            {sales.length} {sales.length === 1 ? 'sale' : 'sales'} logged
          </div>
        </div>

        <div className="bg-[#18181b] border border-zinc-800/90 rounded-xl p-4 flex flex-col justify-between">
          <div className="flex items-center justify-between text-xs text-zinc-400">
            <span>Net Profit</span>
            <TrendingUp className="w-4 h-4 text-emerald-400/80" />
          </div>
          <div className="flex items-baseline justify-between gap-2 mt-1.5">
            <span className="text-xl sm:text-2xl font-serif font-bold text-emerald-400 tabular-nums">
              {dashboardStats.totalNetProfit.toLocaleString()}g
            </span>
            {dashboardStats.totalRevenue > 0 && (
              <span className="text-[11px] font-semibold px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-300 tabular-nums">
                {marginRatio}%
              </span>
            )}
          </div>
          <div className="text-[11px] text-zinc-500 mt-1">After material craft cost</div>
        </div>

        <div className="bg-[#18181b] border border-zinc-800/90 rounded-xl p-4 flex flex-col justify-between">
          <div className="flex items-center justify-between text-xs text-zinc-400">
            <span>Supply Spent</span>
            <PackagePlus className="w-4 h-4 text-red-400/80" />
          </div>
          <div className="text-xl sm:text-2xl font-serif font-bold text-red-300 mt-1.5 tabular-nums">
            {dashboardStats.totalSpent.toLocaleString()}g
          </div>
          <div className="text-[11px] mt-1 tabular-nums">
            <span className="text-zinc-500">Net cash: </span>
            <span
              className={
                netCashFlow >= 0
                  ? 'text-emerald-400 font-semibold'
                  : 'text-red-400 font-semibold'
              }
            >
              {netCashFlow >= 0 ? '+' : ''}
              {netCashFlow.toLocaleString()}g
            </span>
          </div>
        </div>

        <div className="bg-[#18181b] border border-zinc-800/90 rounded-xl p-4 flex flex-col justify-between">
          <div className="flex items-center justify-between text-xs text-zinc-400">
            <span>Wares Sold</span>
            <Package className="w-4 h-4 text-zinc-400" />
          </div>
          <div className="text-xl sm:text-2xl font-serif font-bold text-zinc-100 mt-1.5 tabular-nums">
            {dashboardStats.totalUnitsSold.toLocaleString()}
          </div>
          <div className="text-[11px] text-zinc-500 mt-1 tabular-nums">
            Vault stock value:{' '}
            <span className="text-amber-200 font-semibold">{fmtCompactGold(vaultGoldValue)}</span>
          </div>
        </div>
      </div>

      {/* Money Flow & Breakdown Charts */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        <SevenDayChart sales={sales} purchases={purchases} />
        <BreakdownCharts
          metricMode={pieMetricMode}
          onChangeMetricMode={setPieMetricMode}
          data={breakdownChartsData}
          spendingData={spendingChartsData}
        />
      </div>

      {/* Unified Sales & Purchases Ledger */}
      <div className="bg-[#18181b] border border-zinc-800/90 rounded-xl p-4 sm:p-5 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <div>
              <h3 className="text-base font-serif font-bold text-zinc-100">
                Transaction Ledger
              </h3>
              <p className="text-xs text-zinc-400">
                Unified log of gold coming in from sales and going out to supplies.
              </p>
            </div>
          </div>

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
                      ? 'bg-amber-500 text-zinc-950'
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
        </div>

        {unifiedEntries.length === 0 ? (
          <div className="py-10 text-center text-xs text-zinc-400 border border-dashed border-zinc-800/80 rounded-xl">
            {isSearching
              ? 'No matching transactions found.'
              : ledgerFilter === 'sales'
              ? 'No sales recorded yet.'
              : ledgerFilter === 'purchases'
              ? 'No supply purchases recorded yet.'
              : 'No sales or purchases recorded yet.'}
          </div>
        ) : (
          <div className="divide-y divide-zinc-800/70 rounded-xl border border-zinc-800/80 bg-zinc-950/50 overflow-hidden">
            {displayedEntries.map((entry) => {
              const isSale = entry.entryType === 'sale';
              const r = entry.record;
              return (
                <div
                  key={`${entry.entryType}_${entry.id}`}
                  className="px-3.5 py-2.5 hover:bg-zinc-900/70 flex items-center justify-between gap-3 text-xs transition-colors"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className={`px-1.5 py-0.5 rounded text-[10px] font-bold uppercase tracking-wide shrink-0 ${
                        isSale
                          ? 'bg-amber-500/15 text-amber-300 border border-amber-500/30'
                          : 'bg-rose-500/15 text-rose-300 border border-rose-500/30'
                      }`}
                    >
                      {isSale ? 'Sale' : 'Buy'}
                    </span>
                    <div className="min-w-0">
                      <div className="font-semibold text-zinc-100 truncate text-[13px]">
                        {r.qty}× {r.itemName}
                      </div>
                      <div className="text-[11px] text-zinc-400 truncate">
                        {isSale
                          ? `${r.date} • ${r.customer}`
                          : `${r.date} • ${r.kind} • ${r.supplier}`}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2.5 shrink-0">
                    <div className="text-right tabular-nums">
                      {isSale ? (
                        <>
                          <div className="font-bold text-amber-300 text-[13px]">
                            +{Number(r.totalRevenue || 0).toLocaleString()}g
                          </div>
                          <div className="text-[11px] text-emerald-400">
                            +{Number(r.netProfit || 0).toLocaleString()}g net
                          </div>
                        </>
                      ) : (
                        <>
                          <div className="font-bold text-rose-300 text-[13px]">
                            -{Number(r.totalCost || 0).toLocaleString()}g
                          </div>
                          <div className="text-[11px] text-zinc-500">
                            {Number(r.unitCost || 0).toLocaleString()}g each
                          </div>
                        </>
                      )}
                    </div>

                    {canLogSalesPurchases && (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() =>
                            isSale ? setEditingSale({ ...r }) : setEditingPurchase({ ...r })
                          }
                          title={isSale ? 'Edit Sale' : 'Edit Purchase'}
                          aria-label={isSale ? 'Edit Sale' : 'Edit Purchase'}
                          className="p-1.5 rounded-lg bg-zinc-950 hover:bg-zinc-800 border border-zinc-800 text-zinc-400 hover:text-amber-300 cursor-pointer"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <ConfirmDeleteButton
                          onConfirm={() => (isSale ? deleteSale(r.id) : deletePurchase(r.id))}
                          title={isSale ? 'Remove Sale' : 'Remove Purchase'}
                          className="p-1.5 rounded-lg bg-zinc-950 hover:bg-red-950/70 border border-zinc-800 text-zinc-400 hover:text-red-300 transition-colors cursor-pointer"
                        />
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {!isSearching && unifiedEntries.length > visibleCount && (
          <button
            type="button"
            onClick={() => setVisibleCount((c) => c + PAGE_STEP)}
            className="w-full py-2 rounded-lg bg-zinc-900/80 hover:bg-zinc-800 border border-zinc-800 text-xs font-semibold text-zinc-300 cursor-pointer transition-colors"
          >
            Show more ({unifiedEntries.length - visibleCount} remaining)
          </button>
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
