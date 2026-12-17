import React, { useState, useMemo } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowRight,
  ArrowUp,
  Check,
  CheckCircle2,
  Flame,
  Layers,
  PackagePlus,
  ScrollText,
  Target,
  TrendingUp
} from 'lucide-react';
import { useForgeAuth, useForgeLedgerContext } from '../../../context/ForgeContext';
import { buildForgeAdvisorReport } from '../../../utils/forgeAdvisor';
import EditableNumberInput from '../../common/EditableNumberInput';

const TIMEFRAME_OPTIONS = [
  { days: 7, label: '7 Days' },
  { days: 14, label: '14 Days' },
  { days: 30, label: '30 Days' },
  { days: 0, label: 'All Time' }
];

const BUFFER_OPTIONS = [
  { days: 7, label: '7d Buffer' },
  { days: 14, label: '14d Buffer' },
  { days: 30, label: '30d Buffer' }
];

const STATUS_META = {
  urgent_smelt: {
    label: 'Urgent — Order Waiting',
    badgeClass: 'bg-red-500/20 border-red-500/45 text-red-200'
  },
  smelt_now: {
    label: 'Smelt First',
    badgeClass: 'bg-amber-500/20 border-amber-500/45 text-amber-200'
  },
  need_materials: {
    label: 'Need Ore / Fuel',
    badgeClass: 'bg-rose-500/15 border-rose-500/40 text-rose-200'
  },
  idle_smelt: {
    label: 'Ore Available',
    badgeClass: 'bg-emerald-500/15 border-emerald-500/35 text-emerald-200'
  },
  stocked: {
    label: 'Well Stocked',
    badgeClass: 'bg-zinc-800 border-zinc-700 text-zinc-400'
  }
};

export default function ForgeAdvisorTab({
  onOpenSmeltBatch,
  onOpenBuyDraft,
  onGenerateParchment
}) {
  const {
    sales,
    orders,
    enrichedCatalog,
    resolvedMaterials,
    materialMap,
    smeltableVaultIngots,
    updateMaterialLowThreshold,
    batchUpdateMaterialLowThresholds
  } = useForgeLedgerContext();
  const { canEditStock, canLogSalesPurchases } = useForgeAuth();

  const [timeframeDays, setTimeframeDays] = useState(30);
  const [bufferDays, setBufferDays] = useState(14);
  const [ingotView, setIngotView] = useState('smelt_first'); // 'smelt_first' | 'all_need' | 'blocked'
  const [oreFilter, setOreFilter] = useState('all'); // 'all' | 'ores' | 'fuel'
  const [targetFilter, setTargetFilter] = useState('all'); // 'all' | 'adjust'
  const [targetCatFilter, setTargetCatFilter] = useState('All');

  const report = useMemo(
    () =>
      buildForgeAdvisorReport({
        sales,
        orders,
        enrichedCatalog,
        resolvedMaterials,
        materialMap,
        smeltableVaultIngots,
        timeframeDays,
        bufferDays
      }),
    [
      sales,
      orders,
      enrichedCatalog,
      resolvedMaterials,
      materialMap,
      smeltableVaultIngots,
      timeframeDays,
      bufferDays
    ]
  );

  const displayedIngots = useMemo(() => {
    if (ingotView === 'smelt_first') return report.smeltQueue;
    if (ingotView === 'blocked') return report.blockedIngots;
    return report.ingotsByNeed;
  }, [ingotView, report]);

  const displayedOres = useMemo(() => {
    return report.orePriorities.filter((entry) => {
      if (oreFilter === 'fuel') return entry.category === 'Fuel';
      if (oreFilter === 'ores') return entry.category !== 'Fuel';
      return true;
    });
  }, [report.orePriorities, oreFilter]);

  const resourceTargetCategories = useMemo(() => {
    const seen = new Set();
    const list = ['All'];
    report.resourceStockAdvice.forEach((r) => {
      if (r.category && !seen.has(r.category)) {
        seen.add(r.category);
        list.push(r.category);
      }
    });
    return list;
  }, [report.resourceStockAdvice]);

  const displayedStockAdvice = useMemo(() => {
    return report.resourceStockAdvice.filter((entry) => {
      if (targetFilter === 'adjust' && entry.recommendation !== 'raise' && entry.recommendation !== 'lower') {
        return false;
      }
      if (targetCatFilter !== 'All' && entry.category !== targetCatFilter) {
        return false;
      }
      return true;
    });
  }, [report.resourceStockAdvice, targetFilter, targetCatFilter]);

  const handleApplyAllSuggestedTargets = () => {
    if (!canEditStock || report.adjustableTargets.length === 0) return;
    batchUpdateMaterialLowThresholds(
      report.adjustableTargets.map((r) => ({
        materialId: r.materialId,
        name: r.name,
        target: r.suggestedTarget
      }))
    );
  };

  const handleBuyMissingForIngot = (ing) => {
    if (!onOpenBuyDraft || !ing.missingInputsToCoverShortage?.length) return;
    onOpenBuyDraft({
      title: `Restock Ore & Fuel for ${ing.name}`,
      subtitle: `Covers the remaining shortage for ${ing.name} in your Vault.`,
      items: ing.missingInputsToCoverShortage.map((m) => ({
        materialId: m.materialId,
        qty: m.qty
      }))
    });
  };

  const handleBuySingleResource = (oreEntry) => {
    if (!onOpenBuyDraft || !oreEntry) return;
    const qty = Math.max(1, oreEntry.missingForShortages || oreEntry.targetStock || 20);
    onOpenBuyDraft({
      title: `Restock ${oreEntry.name}`,
      subtitle: `High-demand smelting input used primarily for ${
        oreEntry.primaryTarget?.ingotName || 'your ingots'
      }.`,
      items: [{ materialId: oreEntry.materialId, qty }]
    });
  };

  const { topSmeltPick, topNeededIngot, topBottleneck } = report;

  return (
    <div className="space-y-4">
      {/* Top Header + Timeframe + 3-Card Priority Summary */}
      <div className="bg-[#18181b] border border-zinc-800/90 rounded-xl p-4 space-y-3.5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <div className="p-1.5 rounded-lg bg-amber-500/15 border border-amber-500/35 text-amber-300">
                <TrendingUp className="w-4 h-4" />
              </div>
              <h2 className="text-base font-serif font-bold text-amber-200">
                Smelt &amp; Ingot Priority Advisor
              </h2>
            </div>
            <p className="text-xs text-zinc-400">
              Looks at what you actually sell, how many ingots your sales burn through, and what
              ores &amp; fuel you have in the Vault to tell you which ores to smelt first and which
              ingots to prioritize.
            </p>
          </div>

          <div className="inline-flex p-1 rounded-lg bg-zinc-950 border border-zinc-800 text-xs shrink-0">
            {TIMEFRAME_OPTIONS.map((opt) => (
              <button
                key={opt.days}
                type="button"
                onClick={() => setTimeframeDays(opt.days)}
                className={`px-2.5 py-1 rounded font-semibold cursor-pointer transition-colors ${
                  timeframeDays === opt.days
                    ? 'bg-amber-500 text-zinc-950'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Sales Burn Context Strip */}
        <div className="pt-2.5 border-t border-zinc-800/80 flex flex-wrap items-center justify-between gap-2 text-[11px] text-zinc-400 tabular-nums">
          {report.hasSalesData ? (
            <span>
              Based on <strong className="text-zinc-200">{report.windowSalesCount}</strong> sales (
              <strong className="text-amber-300">
                {report.totalIngotsBurnedInSales.toLocaleString()} ingots
              </strong>{' '}
              consumed over {report.spanDays} {report.spanDays === 1 ? 'day' : 'days'})
              {report.pendingOrdersCount > 0 && (
                <>
                  {' '}
                  + <strong className="text-sky-300">{report.pendingOrdersCount}</strong> pending{' '}
                  {report.pendingOrdersCount === 1 ? 'order' : 'orders'}
                </>
              )}
              .
            </span>
          ) : (
            <span className="text-amber-300/90">
              No sales logged in this timeframe yet — prioritizing by pending orders and your Vault
              stock targets until sales history builds up.
            </span>
          )}

          {onGenerateParchment && report.blockedIngots.length > 0 && (
            <button
              type="button"
              onClick={onGenerateParchment}
              className="px-2.5 py-1 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 hover:border-amber-500/40 text-amber-200 font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <ScrollText className="w-3.5 h-3.5 text-amber-400" />
              <span>Copy Restock Parchment</span>
            </button>
          )}
        </div>

        {/* 3-Card Summary: Smelt First | Most Needed Ingot | Biggest Bottleneck */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-1">
          {/* Card 1: Smelt First */}
          <div className="p-3.5 rounded-xl bg-gradient-to-br from-amber-500/[0.11] via-zinc-950/90 to-zinc-950 border border-amber-500/35 flex flex-col justify-between gap-3">
            <div className="space-y-1">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-bold uppercase tracking-wider text-amber-400 flex items-center gap-1">
                  <Flame className="w-3 h-3" />
                  <span>1. Smelt First</span>
                </span>
                {topSmeltPick && (
                  <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/35 text-[10px] font-bold text-emerald-300 tabular-nums">
                    Can smelt {topSmeltPick.maxSmeltable}
                  </span>
                )}
              </div>
              {topSmeltPick ? (
                <>
                  <div className="text-sm font-serif font-bold text-amber-100">
                    {topSmeltPick.name}
                  </div>
                  <p className="text-[11px] text-zinc-400 leading-relaxed tabular-nums">
                    {topSmeltPick.pendingDeficit > 0 ? (
                      <>
                        <strong className="text-red-300">
                          {topSmeltPick.pendingDeficit} bars needed
                        </strong>{' '}
                        for pending orders.
                      </>
                    ) : topSmeltPick.salesUsed > 0 ? (
                      <>
                        Your sales used{' '}
                        <strong className="text-zinc-200">{topSmeltPick.salesUsed} bars</strong> (
                        {topSmeltPick.usageSharePct}% of burn) • only{' '}
                        <strong className="text-amber-200">{topSmeltPick.currentStock}</strong> in
                        Vault.
                      </>
                    ) : (
                      <>
                        Vault stock{' '}
                        <strong className="text-amber-200">
                          {topSmeltPick.currentStock}/{topSmeltPick.targetStock}
                        </strong>{' '}
                        • ores &amp; fuel ready.
                      </>
                    )}
                  </p>
                </>
              ) : (
                <>
                  <div className="text-sm font-serif font-bold text-zinc-300">
                    No Ores Ready to Smelt
                  </div>
                  <p className="text-[11px] text-zinc-500">
                    {topNeededIngot?.bottleneck
                      ? `Need ${topNeededIngot.bottleneck.name} before smelting ${topNeededIngot.name}.`
                      : 'Add raw ores & fuel to your Vault to start smelting.'}
                  </p>
                </>
              )}
            </div>

            {topSmeltPick && canEditStock ? (
              <button
                type="button"
                onClick={() =>
                  onOpenSmeltBatch?.(
                    topSmeltPick.id,
                    topSmeltPick.recommendedSmeltQty || topSmeltPick.maxSmeltable
                  )
                }
                className="w-full py-1.5 px-3 rounded-lg bg-amber-500 hover:bg-amber-400 text-zinc-950 font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
              >
                <Flame className="w-3.5 h-3.5" />
                <span>
                  Smelt {topSmeltPick.recommendedSmeltQty || topSmeltPick.maxSmeltable}×{' '}
                  {topSmeltPick.name.replace(/\s+Ingot$/i, '')}
                </span>
              </button>
            ) : topNeededIngot?.missingInputsToCoverShortage?.length > 0 && canLogSalesPurchases ? (
              <button
                type="button"
                onClick={() => handleBuyMissingForIngot(topNeededIngot)}
                className="w-full py-1.5 px-3 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/40 text-emerald-200 font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
              >
                <PackagePlus className="w-3.5 h-3.5" />
                <span>Buy Missing Ore / Fuel</span>
              </button>
            ) : null}
          </div>

          {/* Card 2: Highest-Priority Ingot */}
          <div className="p-3.5 rounded-xl bg-zinc-950/90 border border-zinc-800/90 flex flex-col justify-between gap-3">
            <div className="space-y-1">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-bold uppercase tracking-wider text-sky-400 flex items-center gap-1">
                  <Layers className="w-3 h-3" />
                  <span>2. Most Needed Ingot</span>
                </span>
                {topNeededIngot && (
                  <span className="text-[10px] font-bold text-zinc-400 tabular-nums">
                    Vault: {topNeededIngot.currentStock}
                  </span>
                )}
              </div>
              {topNeededIngot ? (
                <>
                  <div className="text-sm font-serif font-bold text-zinc-100">
                    {topNeededIngot.name}
                  </div>
                  <p className="text-[11px] text-zinc-400 leading-relaxed tabular-nums">
                    {topNeededIngot.salesUsed > 0 ? (
                      <>
                        <strong className="text-amber-300">
                          {topNeededIngot.salesUsed} bars used
                        </strong>{' '}
                        ({topNeededIngot.usageSharePct}% of all ingot burn •{' '}
                        {topNeededIngot.dailyBurnRate}/day).
                      </>
                    ) : topNeededIngot.shortage > 0 ? (
                      <>
                        <strong className="text-amber-300">
                          {topNeededIngot.shortage} bars short
                        </strong>{' '}
                        of your {topNeededIngot.desiredStock}-bar target.
                      </>
                    ) : (
                      <>Vault stock is currently covering your targets.</>
                    )}
                  </p>
                </>
              ) : (
                <div className="text-xs text-zinc-500">No smeltable ingots in Vault yet.</div>
              )}
            </div>

            {topNeededIngot && (
              <div className="text-[10px] text-zinc-400 pt-2 border-t border-zinc-800/80 flex items-center justify-between gap-2 tabular-nums">
                <span className="truncate">
                  {topNeededIngot.daysOfStockLeft !== null ? (
                    <>
                      Runway:{' '}
                      <strong
                        className={
                          topNeededIngot.daysOfStockLeft <= 2
                            ? 'text-red-300'
                            : topNeededIngot.daysOfStockLeft <= 7
                            ? 'text-amber-300'
                            : 'text-emerald-300'
                        }
                      >
                        ~{topNeededIngot.daysOfStockLeft} days
                      </strong>
                    </>
                  ) : (
                    <>Target: {topNeededIngot.desiredStock} bars</>
                  )}
                </span>
                {topNeededIngot.shortage > 0 && (
                  <span className="text-amber-300 font-semibold shrink-0">
                    Need +{topNeededIngot.shortage}
                  </span>
                )}
              </div>
            )}
          </div>

          {/* Card 3: Biggest Ore / Fuel Bottleneck */}
          <div className="p-3.5 rounded-xl bg-zinc-950/90 border border-zinc-800/90 flex flex-col justify-between gap-3">
            <div className="space-y-1">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-bold uppercase tracking-wider text-rose-400 flex items-center gap-1">
                  <AlertTriangle className="w-3 h-3" />
                  <span>3. Biggest Bottleneck</span>
                </span>
                {topBottleneck && (
                  <span className="text-[10px] font-bold text-zinc-400 tabular-nums">
                    Have: {topBottleneck.stock}
                  </span>
                )}
              </div>
              {topBottleneck ? (
                <>
                  <div className="text-sm font-serif font-bold text-zinc-100">
                    {topBottleneck.name}
                  </div>
                  <p className="text-[11px] text-zinc-400 leading-relaxed tabular-nums">
                    Short by{' '}
                    <strong className="text-rose-300">
                      {topBottleneck.missingForShortages} units
                    </strong>{' '}
                    — needed most for{' '}
                    <strong className="text-amber-200">
                      {topBottleneck.primaryTarget?.ingotName}
                    </strong>
                    .
                  </p>
                </>
              ) : (
                <>
                  <div className="text-sm font-serif font-bold text-emerald-300">
                    No Bottlenecks
                  </div>
                  <p className="text-[11px] text-zinc-500">
                    Your current Vault ores &amp; fuel cover your active ingot shortages.
                  </p>
                </>
              )}
            </div>

            {topBottleneck && canLogSalesPurchases ? (
              <button
                type="button"
                onClick={() => handleBuySingleResource(topBottleneck)}
                className="w-full py-1.5 px-3 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/40 text-emerald-200 font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
              >
                <PackagePlus className="w-3.5 h-3.5 text-emerald-400" />
                <span>Buy {topBottleneck.name}</span>
              </button>
            ) : (
              <div className="text-[10px] text-emerald-400/80 pt-2 border-t border-zinc-800/80">
                Ready to smelt straight from your Vault.
              </div>
            )}
          </div>
        </div>
      </div>

      {/* SECTION 1: INGOT PRIORITY & SMELT QUEUE */}
      <section className="bg-[#18181b] border border-zinc-800/90 rounded-xl p-4 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-zinc-800 pb-3">
          <div>
            <h3 className="text-sm font-serif font-bold text-amber-200 flex items-center gap-1.5">
              <Flame className="w-4 h-4 text-amber-400" />
              <span>Ingot Priority &amp; Smelt Order</span>
            </h3>
            <p className="text-[11px] text-zinc-400">
              Ranked by how much each ingot is used in your sales, open orders, and Vault shortage.
            </p>
          </div>

          <div className="inline-flex flex-wrap p-1 rounded-lg bg-zinc-950 border border-zinc-800 text-xs">
            <button
              type="button"
              onClick={() => setIngotView('smelt_first')}
              className={`px-3 py-1 rounded font-semibold cursor-pointer ${
                ingotView === 'smelt_first'
                  ? 'bg-amber-500 text-zinc-950'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              Smelt First ({report.smeltQueue.length})
            </button>
            <button
              type="button"
              onClick={() => setIngotView('all_need')}
              className={`px-3 py-1 rounded font-semibold cursor-pointer ${
                ingotView === 'all_need'
                  ? 'bg-amber-500 text-zinc-950'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              All Ingots ({report.ingotsByNeed.length})
            </button>
            <button
              type="button"
              onClick={() => setIngotView('blocked')}
              className={`px-3 py-1 rounded font-semibold cursor-pointer ${
                ingotView === 'blocked'
                  ? 'bg-amber-500 text-zinc-950'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              Need Ore/Fuel ({report.blockedIngots.length})
            </button>
          </div>
        </div>

        {displayedIngots.length === 0 ? (
          <div className="py-8 text-center border border-dashed border-zinc-800 rounded-xl space-y-1.5">
            <CheckCircle2 className="w-6 h-6 text-emerald-400/70 mx-auto" />
            <p className="text-xs font-semibold text-zinc-200">
              {ingotView === 'smelt_first'
                ? 'No ores & fuel currently ready to smelt.'
                : ingotView === 'blocked'
                ? 'No needed ingots are currently blocked on ore or fuel!'
                : 'No smeltable ingots configured.'}
            </p>
            {ingotView === 'smelt_first' && report.blockedIngots.length > 0 && (
              <button
                type="button"
                onClick={() => setIngotView('blocked')}
                className="text-xs text-amber-300 hover:text-amber-200 underline cursor-pointer"
              >
                View {report.blockedIngots.length} needed ingots waiting on ore/fuel →
              </button>
            )}
          </div>
        ) : (
          <div className="space-y-2.5">
            {displayedIngots.map((ing, idx) => {
              const statusMeta = STATUS_META[ing.status] || STATUS_META.stocked;
              const isTopPriority = idx === 0 && ing.maxSmeltable > 0 && ingotView === 'smelt_first';

              return (
                <div
                  key={ing.id}
                  className={`p-3.5 rounded-xl border transition-colors space-y-2.5 ${
                    isTopPriority
                      ? 'bg-amber-500/[0.06] border-amber-500/45'
                      : 'bg-zinc-950/75 border-zinc-800/90 hover:border-zinc-700'
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-2 min-w-0 flex-1">
                      {/* Title Row */}
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-extrabold tabular-nums ${
                            idx === 0
                              ? 'bg-amber-500 text-zinc-950'
                              : idx === 1
                              ? 'bg-amber-500/25 text-amber-200 border border-amber-500/40'
                              : 'bg-zinc-900 text-zinc-400 border border-zinc-800'
                          }`}
                        >
                          #{idx + 1}
                        </span>
                        <span className="text-sm font-serif font-bold text-zinc-100">
                          {ing.name}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-full border text-[10px] font-bold ${statusMeta.badgeClass}`}
                        >
                          {statusMeta.label}
                        </span>
                        {ing.pendingNeed > 0 && (
                          <span className="px-2 py-0.5 rounded-full bg-sky-500/15 border border-sky-500/40 text-[10px] font-bold text-sky-200 tabular-nums">
                            Orders need {ing.pendingNeed}
                          </span>
                        )}
                      </div>

                      {/* Sales Usage & Vault Coverage Bar */}
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px] tabular-nums">
                        <div className="px-2.5 py-1.5 rounded-lg bg-zinc-900/75 border border-zinc-800/80">
                          <div className="text-[9px] uppercase tracking-wider text-zinc-500">
                            Used in Sales
                          </div>
                          <div className="font-bold text-zinc-100 mt-0.5">
                            {ing.salesUsed} bars
                            {ing.usageSharePct > 0 && (
                              <span className="ml-1 text-[10px] font-semibold text-amber-300">
                                ({ing.usageSharePct}%)
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="px-2.5 py-1.5 rounded-lg bg-zinc-900/75 border border-zinc-800/80">
                          <div className="text-[9px] uppercase tracking-wider text-zinc-500">
                            In Vault
                          </div>
                          <div className="font-bold mt-0.5">
                            <span
                              className={
                                ing.currentStock <= 0
                                  ? 'text-red-400'
                                  : ing.shortage > 0
                                  ? 'text-amber-300'
                                  : 'text-emerald-300'
                              }
                            >
                              {ing.currentStock}
                            </span>
                            {ing.desiredStock > 0 && (
                              <span className="text-zinc-500 font-normal">
                                {' '}
                                / {ing.desiredStock}
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="px-2.5 py-1.5 rounded-lg bg-zinc-900/75 border border-zinc-800/80">
                          <div className="text-[9px] uppercase tracking-wider text-zinc-500">
                            Burn Pace
                          </div>
                          <div className="font-bold text-zinc-200 mt-0.5">
                            {ing.dailyBurnRate > 0 ? (
                              <>
                                {ing.dailyBurnRate}/day
                                {ing.daysOfStockLeft !== null && (
                                  <span
                                    className={`ml-1 text-[10px] font-semibold ${
                                      ing.daysOfStockLeft <= 2
                                        ? 'text-red-400'
                                        : ing.daysOfStockLeft <= 7
                                        ? 'text-amber-300'
                                        : 'text-zinc-400'
                                    }`}
                                  >
                                    (~{ing.daysOfStockLeft}d left)
                                  </span>
                                )}
                              </>
                            ) : (
                              <span className="text-zinc-500 font-normal">No burn yet</span>
                            )}
                          </div>
                        </div>

                        <div className="px-2.5 py-1.5 rounded-lg bg-zinc-900/75 border border-zinc-800/80">
                          <div className="text-[9px] uppercase tracking-wider text-zinc-500">
                            Can Smelt Now
                          </div>
                          <div
                            className={`font-bold mt-0.5 ${
                              ing.maxSmeltable > 0 ? 'text-emerald-300' : 'text-zinc-500'
                            }`}
                          >
                            {ing.maxSmeltable > 0 ? `+${ing.maxSmeltable} bars` : '0 (need ore/fuel)'}
                          </div>
                        </div>
                      </div>

                      {/* Ore & Fuel Inputs */}
                      {ing.recipeBreakdown.length > 0 && (
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-[10px] uppercase tracking-wider font-semibold text-zinc-500">
                            Smelt Recipe:
                          </span>
                          {ing.recipeBreakdown.map((rb) => {
                            const hasEnoughForOne = rb.have >= rb.perBar;
                            return (
                              <span
                                key={rb.materialId}
                                className={`px-2 py-0.5 rounded-md border text-[11px] tabular-nums ${
                                  hasEnoughForOne
                                    ? 'bg-zinc-900 border-zinc-800 text-zinc-300'
                                    : 'bg-red-950/50 border-red-500/40 text-red-200'
                                }`}
                              >
                                {rb.perBar}× {rb.name}{' '}
                                <span className="opacity-75">(have {rb.have})</span>
                              </span>
                            );
                          })}
                        </div>
                      )}

                      {/* Shared Ore Priority Advice + Sales Source Breakdown */}
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px]">
                        {ing.prioritizeOverIngots?.length > 0 && ing.maxSmeltable > 0 && (
                          <span className="text-amber-300 font-medium">
                            Prioritize shared{' '}
                            {ing.sharedResources.map((s) => s.materialName).join(' & ')} here before{' '}
                            {ing.prioritizeOverIngots.slice(0, 2).join(', ')}.
                          </span>
                        )}
                        {ing.topItemsDriven.length > 0 && (
                          <span className="text-zinc-400">
                            Used in sales of:{' '}
                            <span className="text-zinc-300">
                              {ing.topItemsDriven
                                .map((d) => `${d.name} (${d.matQty} bars)`)
                                .join(', ')}
                            </span>
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Action Buttons */}
                    <div className="flex flex-wrap items-center gap-2 shrink-0 ml-auto">
                      {ing.maxSmeltable > 0 && canEditStock && (
                        <button
                          type="button"
                          onClick={() =>
                            onOpenSmeltBatch?.(
                              ing.id,
                              ing.recommendedSmeltQty || ing.maxSmeltable
                            )
                          }
                          className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-zinc-950 font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                        >
                          <Flame className="w-3.5 h-3.5" />
                          <span>Smelt {ing.recommendedSmeltQty || ing.maxSmeltable}</span>
                        </button>
                      )}
                      {ing.missingInputsToCoverShortage.length > 0 && canLogSalesPurchases && (
                        <button
                          type="button"
                          onClick={() => handleBuyMissingForIngot(ing)}
                          className="px-2.5 py-1.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/40 text-emerald-200 font-semibold text-xs inline-flex items-center gap-1 cursor-pointer transition-colors"
                        >
                          <PackagePlus className="w-3.5 h-3.5 text-emerald-400" />
                          <span>Buy Missing</span>
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* SECTION 2: RAW ORE & FUEL ALLOCATION GUIDE */}
      <section className="bg-[#18181b] border border-zinc-800/90 rounded-xl p-4 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-zinc-800 pb-3">
          <div>
            <h3 className="text-sm font-serif font-bold text-amber-200 flex items-center gap-1.5">
              <Layers className="w-4 h-4 text-amber-400" />
              <span>Where Your Ores &amp; Fuel Should Go First</span>
            </h3>
            <p className="text-[11px] text-zinc-400">
              Shows which ingot each raw ore or fuel in your Vault should be smelted into first
              based on your sales usage.
            </p>
          </div>

          <div className="inline-flex p-1 rounded-lg bg-zinc-950 border border-zinc-800 text-xs">
            {[
              { id: 'all', label: 'All Inputs' },
              { id: 'ores', label: 'Ores & Scrap' },
              { id: 'fuel', label: 'Fuel' }
            ].map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setOreFilter(opt.id)}
                className={`px-2.5 py-1 rounded font-semibold cursor-pointer ${
                  oreFilter === opt.id
                    ? 'bg-amber-500 text-zinc-950'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {displayedOres.length === 0 ? (
          <div className="py-8 text-center text-xs text-zinc-500 border border-dashed border-zinc-800 rounded-xl">
            No raw ores or fuel with stock or sales burn yet.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2.5">
            {displayedOres.map((ore) => {
              const primary = ore.primaryTarget;
              return (
                <div
                  key={ore.materialId}
                  className="p-3.5 rounded-xl bg-zinc-950/75 border border-zinc-800/90 flex flex-col justify-between gap-2.5"
                >
                  <div className="space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-xs font-serif font-bold text-zinc-100 truncate">
                          {ore.name}
                        </div>
                        <div className="text-[10px] text-zinc-500">{ore.category}</div>
                      </div>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 tabular-nums ${
                          ore.stock > 0
                            ? 'bg-zinc-900 border border-zinc-700 text-amber-200'
                            : 'bg-red-950/60 border border-red-500/40 text-red-300'
                        }`}
                      >
                        {ore.stock} in Vault
                      </span>
                    </div>

                    <div className="text-[11px] text-zinc-400 tabular-nums">
                      Sales burn:{' '}
                      <strong className="text-zinc-200">
                        {ore.salesBurn > 0 ? `${ore.salesBurn} units` : '0 yet'}
                      </strong>
                      {ore.missingForShortages > 0 && (
                        <>
                          {' '}
                          •{' '}
                          <strong className="text-rose-300">
                            short {ore.missingForShortages}
                          </strong>
                        </>
                      )}
                    </div>

                    {primary && (
                      <div className="p-2 rounded-lg bg-zinc-900/80 border border-zinc-800/80 space-y-1 text-[11px]">
                        <div className="flex items-center gap-1.5 text-amber-200 font-semibold">
                          <span className="text-[10px] uppercase tracking-wider text-zinc-500">
                            #1 Use:
                          </span>
                          <ArrowRight className="w-3 h-3 text-amber-400 shrink-0" />
                          <span className="truncate">{primary.ingotName}</span>
                          {primary.maxSmeltable > 0 && (
                            <span className="ml-auto text-[10px] text-emerald-300 tabular-nums shrink-0">
                              +{primary.maxSmeltable} ready
                            </span>
                          )}
                        </div>
                        {ore.secondaryTargets.length > 0 && (
                          <div className="text-[10px] text-zinc-500 truncate">
                            Then:{' '}
                            {ore.secondaryTargets.map((t) => t.ingotName).join(', ')}
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="flex items-center justify-end gap-1.5 pt-1">
                    {primary && primary.maxSmeltable > 0 && canEditStock && (
                      <button
                        type="button"
                        onClick={() =>
                          onOpenSmeltBatch?.(
                            primary.ingotId,
                            primary.recommendedSmeltQty || primary.maxSmeltable
                          )
                        }
                        className="px-2.5 py-1 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 text-amber-200 font-semibold text-[11px] inline-flex items-center gap-1 cursor-pointer transition-colors"
                      >
                        <Flame className="w-3 h-3 text-amber-400" />
                        <span>Smelt {primary.ingotName.replace(/\s+Ingot$/i, '')}</span>
                      </button>
                    )}
                    {ore.missingForShortages > 0 && canLogSalesPurchases && (
                      <button
                        type="button"
                        onClick={() => handleBuySingleResource(ore)}
                        className="px-2.5 py-1 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/40 text-emerald-200 font-semibold text-[11px] inline-flex items-center gap-1 cursor-pointer transition-colors"
                      >
                        <PackagePlus className="w-3 h-3 text-emerald-400" />
                        <span>Buy</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* SECTION 3: DESIRED STOCK TARGET ADVISOR (ALL RESOURCES) */}
      <section className="bg-[#18181b] border border-zinc-800/90 rounded-xl p-4 space-y-3.5">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-zinc-800 pb-3">
          <div className="space-y-1">
            <h3 className="text-sm font-serif font-bold text-amber-200 flex items-center gap-1.5">
              <Target className="w-4 h-4 text-amber-400" />
              <span>Desired Stock Targets — Healthy Buffer per Resource</span>
            </h3>
            <p className="text-[11px] text-zinc-400">
              Compares your current Vault target for every ingot, ore, fuel, and pelt against your
              actual sales burn so you always keep a sensible amount on hand.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <div className="inline-flex p-1 rounded-lg bg-zinc-950 border border-zinc-800 text-[11px]">
              {BUFFER_OPTIONS.map((opt) => (
                <button
                  key={opt.days}
                  type="button"
                  onClick={() => setBufferDays(opt.days)}
                  className={`px-2.5 py-1 rounded font-semibold cursor-pointer transition-colors ${
                    bufferDays === opt.days
                      ? 'bg-amber-500 text-zinc-950'
                      : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            {canEditStock && report.adjustableTargets.length > 0 && (
              <button
                type="button"
                onClick={handleApplyAllSuggestedTargets}
                className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-zinc-950 font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <Check className="w-3.5 h-3.5" />
                <span>Apply All Suggested ({report.adjustableTargets.length})</span>
              </button>
            )}
          </div>
        </div>

        {/* Filter Bar: Needs Adjustment vs All + Category Pills */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {resourceTargetCategories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setTargetCatFilter(cat)}
                className={`px-2.5 py-1 rounded-md text-[11px] font-semibold cursor-pointer transition-colors ${
                  targetCatFilter === cat
                    ? 'bg-amber-500/20 text-amber-200 border border-amber-500/50'
                    : 'bg-zinc-950 text-zinc-400 border border-zinc-800 hover:text-zinc-200'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          <div className="inline-flex p-1 rounded-lg bg-zinc-950 border border-zinc-800 text-[11px]">
            <button
              type="button"
              onClick={() => setTargetFilter('all')}
              className={`px-2.5 py-1 rounded font-semibold cursor-pointer ${
                targetFilter === 'all'
                  ? 'bg-zinc-800 text-amber-200'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              All ({report.resourceStockAdvice.length})
            </button>
            <button
              type="button"
              onClick={() => setTargetFilter('adjust')}
              className={`px-2.5 py-1 rounded font-semibold cursor-pointer ${
                targetFilter === 'adjust'
                  ? 'bg-amber-500 text-zinc-950'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              Needs Adjustment ({report.adjustableTargets.length})
            </button>
          </div>
        </div>

        {displayedStockAdvice.length === 0 ? (
          <div className="py-8 text-center border border-dashed border-zinc-800 rounded-xl space-y-1.5">
            <CheckCircle2 className="w-6 h-6 text-emerald-400/70 mx-auto" />
            <p className="text-xs font-semibold text-zinc-200">
              All resource targets in this view are already well balanced!
            </p>
          </div>
        ) : (
          <div className="rounded-xl border border-zinc-800/90 bg-zinc-950/50 overflow-x-auto">
            <div className="min-w-[680px]">
              <div className="grid grid-cols-[minmax(0,1.5fr)_90px_86px_100px_118px_112px] items-center gap-2 px-3.5 py-2 bg-zinc-900/80 border-b border-zinc-800/90 text-[10px] font-bold uppercase tracking-wider text-zinc-500">
                <span>Resource &amp; Reasoning</span>
                <span className="text-right">Sales Burn</span>
                <span className="text-right">In Vault</span>
                <span className="text-center">Current Goal</span>
                <span className="text-center text-amber-300/90">Suggested Goal</span>
                <span className="text-right">Action</span>
              </div>

              <div className="divide-y divide-zinc-800/60">
                {displayedStockAdvice.map((res) => {
                  const isRaise = res.recommendation === 'raise';
                  const isLower = res.recommendation === 'lower';
                  const canApply =
                    canEditStock && (isRaise || isLower) && res.suggestedTarget !== res.currentTarget;

                  return (
                    <div
                      key={res.materialId}
                      className={`grid grid-cols-[minmax(0,1.5fr)_90px_86px_100px_118px_112px] items-center gap-2 px-3.5 py-2.5 text-xs transition-colors ${
                        isRaise
                          ? 'bg-amber-500/[0.04] hover:bg-amber-500/[0.08]'
                          : 'hover:bg-zinc-900/60'
                      }`}
                    >
                      {/* Resource Name + Status Badge + Reason */}
                      <div className="min-w-0 space-y-0.5 pr-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-semibold text-zinc-100 truncate">{res.name}</span>
                          <span className="px-1.5 py-0.2 rounded bg-zinc-900 border border-zinc-800 text-[9px] text-zinc-400">
                            {res.category}
                          </span>
                          {isRaise && (
                            <span className="px-1.5 py-0.2 rounded bg-amber-500/20 border border-amber-500/45 text-[9px] font-bold text-amber-200 inline-flex items-center gap-0.5">
                              <ArrowUp className="w-2.5 h-2.5" />
                              Raise
                            </span>
                          )}
                          {isLower && (
                            <span className="px-1.5 py-0.2 rounded bg-sky-500/15 border border-sky-500/40 text-[9px] font-bold text-sky-200 inline-flex items-center gap-0.5">
                              <ArrowDown className="w-2.5 h-2.5" />
                              Could Lower
                            </span>
                          )}
                          {res.recommendation === 'rare' && (
                            <span className="px-1.5 py-0.2 rounded bg-violet-500/15 border border-violet-500/35 text-[9px] font-bold text-violet-300">
                              Rare
                            </span>
                          )}
                          {res.recommendation === 'bounty' && (
                            <span className="px-1.5 py-0.2 rounded bg-teal-500/15 border border-teal-500/35 text-[9px] font-bold text-teal-300">
                              Any Qty
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-zinc-400 leading-snug">{res.reason}</p>
                      </div>

                      {/* Sales Burn */}
                      <div className="text-right tabular-nums">
                        <div className="font-semibold text-zinc-200">
                          {res.totalSalesBurn > 0 ? res.totalSalesBurn : '—'}
                        </div>
                        {res.dailyBurn > 0 && (
                          <div className="text-[10px] text-zinc-500">{res.dailyBurn}/day</div>
                        )}
                      </div>

                      {/* In Vault */}
                      <div className="text-right tabular-nums">
                        <div
                          className={`font-bold ${
                            res.stockGapVsSuggested > 0 && !res.isRare
                              ? res.currentStock <= 0
                                ? 'text-red-400'
                                : 'text-amber-300'
                              : 'text-emerald-300'
                          }`}
                        >
                          {res.currentStock}
                        </div>
                        {res.stockRunwayDays !== null && (
                          <div className="text-[10px] text-zinc-500">~{res.stockRunwayDays}d</div>
                        )}
                      </div>

                      {/* Current Goal (Editable) */}
                      <div className="flex flex-col items-center tabular-nums">
                        {canEditStock && !res.isRare ? (
                          <EditableNumberInput
                            value={res.currentTarget}
                            min={0}
                            onCommit={(val) => updateMaterialLowThreshold(res.materialId, val)}
                            title="Edit desired stock target directly"
                            className="w-16 py-0.5 px-1.5 rounded bg-zinc-900 border border-zinc-800 focus:border-amber-500 text-center text-xs font-bold text-zinc-200 focus:outline-none"
                          />
                        ) : (
                          <span className="font-semibold text-zinc-400">{res.currentTarget}</span>
                        )}
                        {res.currentTargetDays !== null && (
                          <span className="text-[9px] text-zinc-500 mt-0.5">
                            ~{res.currentTargetDays}d
                          </span>
                        )}
                      </div>

                      {/* Suggested Goal */}
                      <div className="text-center tabular-nums">
                        {res.isRare ? (
                          <span className="text-[11px] text-violet-300 font-semibold">Any Qty</span>
                        ) : res.isOpenBounty ? (
                          <span className="text-[11px] text-teal-300 font-semibold">Open Bounty</span>
                        ) : (
                          <div className="inline-flex items-center gap-1">
                            <span
                              className={`font-bold ${
                                isRaise
                                  ? 'text-amber-200'
                                  : isLower
                                  ? 'text-sky-200'
                                  : 'text-emerald-300'
                              }`}
                            >
                              {res.suggestedTarget}
                            </span>
                            {res.targetDelta !== 0 && (isRaise || isLower) && (
                              <span
                                className={`text-[10px] font-semibold ${
                                  res.targetDelta > 0 ? 'text-amber-400' : 'text-sky-400'
                                }`}
                              >
                                ({res.targetDelta > 0 ? `+${res.targetDelta}` : res.targetDelta})
                              </span>
                            )}
                          </div>
                        )}
                      </div>

                      {/* Action */}
                      <div className="flex justify-end">
                        {canApply ? (
                          <button
                            type="button"
                            onClick={() =>
                              batchUpdateMaterialLowThresholds([
                                {
                                  materialId: res.materialId,
                                  name: res.name,
                                  target: res.suggestedTarget
                                }
                              ])
                            }
                            className={`px-2.5 py-1 rounded-lg border text-[11px] font-bold cursor-pointer transition-colors tabular-nums ${
                              isRaise
                                ? 'bg-amber-500/20 hover:bg-amber-500/30 border-amber-500/45 text-amber-200'
                                : 'bg-sky-500/15 hover:bg-sky-500/25 border-sky-500/40 text-sky-200'
                            }`}
                          >
                            Set {res.suggestedTarget}
                          </button>
                        ) : (
                          <span className="text-[10px] font-semibold text-emerald-400/80 inline-flex items-center gap-1">
                            <CheckCircle2 className="w-3 h-3" />
                            <span>
                              {res.isRare
                                ? 'Rare'
                                : res.isOpenBounty
                                ? 'Bounty'
                                : 'Good'}
                            </span>
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
