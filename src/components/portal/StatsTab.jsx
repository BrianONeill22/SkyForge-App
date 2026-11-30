import React, { useState, useMemo, useEffect } from 'react';
import { Coins, Flame } from 'lucide-react';
import { useForgeLedgerContext } from '../../context/ForgeContext';
import {
  buildBreakdownChartsData,
  buildSpendingBreakdownData
} from '../../utils/pricing';
import { buildSalesResourceForecast } from '../../utils/forecasting';
import { isSpecialTierMaterial } from '../../utils/rareMaterials';
import SevenDayChart from './dashboard/SevenDayChart';
import BreakdownCharts from './dashboard/BreakdownCharts';
import VaultHealthPanel from './stock/VaultHealthPanel';

export default function StatsTab({
  requestedSubTab,
  onOpenRestockPurchase,
  onOpenSmeltBatch,
  onGenerateParchment
}) {
  const {
    sales,
    purchases,
    catalogItems,
    enrichedCatalog,
    resolvedMaterials,
    orders,
    supplyRecords
  } = useForgeLedgerContext();

  const [subTab, setSubTab] = useState('money'); // 'money' | 'resources'
  const [pieMetricMode, setPieMetricMode] = useState('revenue');

  useEffect(() => {
    if (requestedSubTab?.view === 'money' || requestedSubTab?.view === 'resources') {
      setSubTab(requestedSubTab.view);
    }
  }, [requestedSubTab]);

  const breakdownChartsData = useMemo(
    () => buildBreakdownChartsData(sales, catalogItems, pieMetricMode),
    [sales, catalogItems, pieMetricMode]
  );

  const spendingChartsData = useMemo(
    () => buildSpendingBreakdownData(purchases, resolvedMaterials),
    [purchases, resolvedMaterials]
  );

  const resourceShortfallCount = useMemo(() => {
    if (sales.length === 0 && orders.every((o) => o.status !== 'pending')) return 0;
    const fc = buildSalesResourceForecast({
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
    return fc.resourceForecast.filter(
      (r) =>
        r.shortfall > 0 &&
        !isSpecialTierMaterial(r.material) &&
        !isSpecialTierMaterial(r.matId)
    ).length;
  }, [sales, enrichedCatalog, catalogItems, resolvedMaterials, orders, supplyRecords]);

  return (
    <div className="space-y-4">
      {/* Clean 2-Section Switcher: Money & Sales | Resources & Forecast */}
      <div className="bg-[#18181b] border border-zinc-800/90 rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex p-1 rounded-lg bg-zinc-950 border border-zinc-800 text-xs">
          <button
            type="button"
            onClick={() => setSubTab('money')}
            className={`px-3.5 py-1.5 rounded font-semibold flex items-center gap-1.5 cursor-pointer transition-colors ${
              subTab === 'money'
                ? 'bg-amber-500 text-zinc-950'
                : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <Coins className="w-3.5 h-3.5" />
            <span>Money &amp; Sales</span>
          </button>
          <button
            type="button"
            onClick={() => setSubTab('resources')}
            className={`px-3.5 py-1.5 rounded font-semibold flex items-center gap-1.5 cursor-pointer transition-colors ${
              subTab === 'resources'
                ? 'bg-amber-500 text-zinc-950'
                : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <Flame className="w-3.5 h-3.5" />
            <span>Resources &amp; Forecast</span>
            {resourceShortfallCount > 0 && (
              <span
                className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold tabular-nums ${
                  subTab === 'resources'
                    ? 'bg-zinc-950/20 text-zinc-950'
                    : 'bg-amber-500/20 text-amber-300'
                }`}
              >
                {resourceShortfallCount}
              </span>
            )}
          </button>
        </div>

        <span className="text-xs text-zinc-400 hidden sm:inline">
          {subTab === 'money'
            ? 'Daily cash flow, sales mix, spending breakdown, and top patrons'
            : 'Resource burn runway, restock radar, and vault stock history'}
        </span>
      </div>

      {subTab === 'money' ? (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
          <SevenDayChart sales={sales} purchases={purchases} />
          <BreakdownCharts
            metricMode={pieMetricMode}
            onChangeMetricMode={setPieMetricMode}
            data={breakdownChartsData}
            spendingData={spendingChartsData}
          />
        </div>
      ) : (
        <VaultHealthPanel
          onOpenRestockPurchase={onOpenRestockPurchase}
          onOpenSmeltBatch={onOpenSmeltBatch}
          onGenerateParchment={onGenerateParchment}
        />
      )}
    </div>
  );
}
