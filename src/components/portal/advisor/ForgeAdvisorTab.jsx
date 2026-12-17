import React, { useState, useMemo } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Flame,
  Hammer,
  PackagePlus,
  ScrollText,
  Sparkles,
  TrendingUp
} from 'lucide-react';
import { useForgeAuth, useForgeLedgerContext } from '../../../context/ForgeContext';
import { buildForgeAdvisorReport } from '../../../utils/forgeAdvisor';
import SearchInput from '../../common/SearchInput';

const TIMEFRAME_OPTIONS = [
  { days: 7, label: '7 Days' },
  { days: 14, label: '14 Days' },
  { days: 30, label: '30 Days' },
  { days: 0, label: 'All Time' }
];

const STATUS_META = {
  urgent_smelt: {
    label: 'Urgent — Order Waiting',
    badgeClass: 'bg-red-500/20 border-red-500/45 text-red-200'
  },
  smelt_now: {
    label: 'Smelt Now',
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
    forgeItemToStock
  } = useForgeLedgerContext();
  const { canEditStock, canLogSalesPurchases } = useForgeAuth();

  const [timeframeDays, setTimeframeDays] = useState(30);
  const [ingotView, setIngotView] = useState('smelt_first'); // 'smelt_first' | 'all_need' | 'blocked'
  const [craftAvailFilter, setCraftAvailFilter] = useState('with_smelt'); // 'now' | 'with_smelt' | 'all'
  const [craftSort, setCraftSort] = useState('recommended'); // 'recommended' | 'profit' | 'sellers' | 'roi'
  const [craftCatFilter, setCraftCatFilter] = useState('All');
  const [craftSearch, setCraftSearch] = useState('');
  const [showAllCrafts, setShowAllCrafts] = useState(false);

  const report = useMemo(
    () =>
      buildForgeAdvisorReport({
        sales,
        orders,
        enrichedCatalog,
        resolvedMaterials,
        materialMap,
        smeltableVaultIngots,
        timeframeDays
      }),
    [
      sales,
      orders,
      enrichedCatalog,
      resolvedMaterials,
      materialMap,
      smeltableVaultIngots,
      timeframeDays
    ]
  );

  const displayedIngots = useMemo(() => {
    if (ingotView === 'smelt_first') return report.smeltQueue;
    if (ingotView === 'blocked') return report.blockedIngots;
    return report.ingotsByNeed;
  }, [ingotView, report]);

  const craftCategories = useMemo(() => {
    const seen = new Set();
    const list = ['All'];
    report.craftRecommendations.forEach((c) => {
      const key = c.isSet ? 'Sets' : c.category;
      if (key && !seen.has(key)) {
        seen.add(key);
        list.push(key);
      }
    });
    return list;
  }, [report.craftRecommendations]);

  const displayedCrafts = useMemo(() => {
    const q = craftSearch.trim().toLowerCase();
    const filtered = report.craftRecommendations.filter((entry) => {
      if (craftAvailFilter === 'now' && entry.craftableNow <= 0) return false;
      if (craftAvailFilter === 'with_smelt' && entry.craftableWithSmelt <= 0) return false;
      if (craftCatFilter === 'Sets' && !entry.isSet) return false;
      if (craftCatFilter !== 'All' && craftCatFilter !== 'Sets' && entry.category !== craftCatFilter) {
        return false;
      }
      if (q) {
        const matchName = entry.name.toLowerCase().includes(q);
        const matchSub = entry.subCategory.toLowerCase().includes(q);
        const matchMat = entry.recipeLines.some((r) => r.name.toLowerCase().includes(q));
        if (!matchName && !matchSub && !matchMat) return false;
      }
      return true;
    });

    if (craftSort === 'profit') {
      return [...filtered].sort(
        (a, b) =>
          b.profitPerUnit - a.profitPerUnit ||
          b.unitsSold - a.unitsSold ||
          b.craftableWithSmelt - a.craftableWithSmelt
      );
    }
    if (craftSort === 'sellers') {
      return [...filtered].sort(
        (a, b) =>
          b.unitsSold - a.unitsSold ||
          b.salesProfit - a.salesProfit ||
          b.profitPerUnit - a.profitPerUnit
      );
    }
    if (craftSort === 'roi') {
      return [...filtered].sort(
        (a, b) =>
          b.roiPct - a.roiPct ||
          b.profitPerUnit - a.profitPerUnit ||
          b.unitsSold - a.unitsSold
      );
    }
    return filtered;
  }, [report.craftRecommendations, craftAvailFilter, craftCatFilter, craftSearch, craftSort]);

  const visibleCrafts = showAllCrafts ? displayedCrafts : displayedCrafts.slice(0, 12);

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

  const handleBuyMissingForWare = (entry) => {
    if (!onOpenBuyDraft || !entry.missingAfterSmelt?.length) return;
    onOpenBuyDraft({
      title: `Buy Materials for ${entry.name}`,
      subtitle: `Supplies needed to forge 1× ${entry.name}.`,
      items: entry.missingAfterSmelt.map((m) => ({
        materialId: m.materialId,
        qty: m.deficit
      }))
    });
  };

  const { topSmeltPick, topNeededIngot, topCraftPick } = report;

  return (
    <div className="space-y-4">
      {/* Header + Sales Window Switcher */}
      <div className="bg-[#18181b] border border-zinc-800/90 rounded-xl p-4 space-y-3.5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <div className="p-1.5 rounded-lg bg-amber-500/15 border border-amber-500/35 text-amber-300">
                <TrendingUp className="w-4 h-4" />
              </div>
              <h2 className="text-base font-serif font-bold text-amber-200">
                Forge Advisor — Smelt &amp; Craft Priority
              </h2>
            </div>
            <p className="text-xs text-zinc-400">
              Analyzes your Vault ores, ingots, pending orders, and sales history to tell you what
              to smelt first and what is most profitable to forge next.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex p-1 rounded-lg bg-zinc-950 border border-zinc-800 text-xs">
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
        </div>

        {/* Context strip */}
        <div className="pt-2.5 border-t border-zinc-800/80 flex flex-wrap items-center justify-between gap-2 text-[11px] text-zinc-400 tabular-nums">
          {report.hasSalesData ? (
            <span>
              Analyzing{' '}
              <strong className="text-zinc-200">{report.windowSalesCount}</strong> sales (
              <strong className="text-zinc-200">{report.totalWindowUnits}</strong> wares •{' '}
              <strong className="text-amber-300">
                {report.totalWindowRevenue.toLocaleString()}g
              </strong>{' '}
              rev •{' '}
              <strong
                className={
                  report.totalWindowProfit >= 0 ? 'text-emerald-400' : 'text-red-400'
                }
              >
                {report.totalWindowProfit >= 0 ? '+' : ''}
                {report.totalWindowProfit.toLocaleString()}g
              </strong>{' '}
              profit)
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
              No sales logged in this timeframe yet — ranking by pending orders, Vault stock
              targets, and profit per craft until sales history builds up.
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

        {/* 3-Card Hero: Your Best Next Move */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-1">
          {/* Card 1: Top Ore to Smelt First */}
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
                        Used <strong className="text-zinc-200">{topSmeltPick.salesUsed}×</strong> in
                        recent sales • only{' '}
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
                      ? `Blocked on ${topNeededIngot.bottleneck.name} for ${topNeededIngot.name}.`
                      : 'Add raw ores & fuel to your Vault to unlock smelting.'}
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

          {/* Card 2: Most Needed Ingot Overall */}
          <div className="p-3.5 rounded-xl bg-zinc-950/90 border border-zinc-800/90 flex flex-col justify-between gap-3">
            <div className="space-y-1">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-bold uppercase tracking-wider text-sky-400 flex items-center gap-1">
                  <AlertTriangle className="w-3 h-3" />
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
                        <strong className="text-amber-300">{topNeededIngot.salesUsed} bars</strong>{' '}
                        consumed in sales (
                        <strong className="text-emerald-400">
                          +{topNeededIngot.salesProfitDriven.toLocaleString()}g
                        </strong>{' '}
                        profit driven).
                      </>
                    ) : topNeededIngot.shortage > 0 ? (
                      <>
                        <strong className="text-amber-300">
                          {topNeededIngot.shortage} bars short
                        </strong>{' '}
                        of your {topNeededIngot.desiredStock}-bar target.
                      </>
                    ) : (
                      <>Currently covering your active sales &amp; stock targets.</>
                    )}
                  </p>
                </>
              ) : (
                <div className="text-xs text-zinc-500">No smeltable ingots in Vault yet.</div>
              )}
            </div>

            {topNeededIngot?.topItemsDriven?.length > 0 ? (
              <div className="text-[10px] text-zinc-400 pt-2 border-t border-zinc-800/80 truncate">
                Top draw:{' '}
                <strong className="text-zinc-200">
                  {topNeededIngot.topItemsDriven
                    .slice(0, 2)
                    .map((d) => `${d.name} (${d.matQty}×)`)
                    .join(', ')}
                </strong>
              </div>
            ) : topNeededIngot?.bottleneck ? (
              <div className="text-[10px] text-zinc-400 pt-2 border-t border-zinc-800/80 truncate">
                Limiting input:{' '}
                <strong className="text-amber-300">
                  {topNeededIngot.bottleneck.name} ({topNeededIngot.bottleneck.have} in Vault)
                </strong>
              </div>
            ) : null}
          </div>

          {/* Card 3: Best Ware to Craft Next */}
          <div className="p-3.5 rounded-xl bg-gradient-to-br from-emerald-500/[0.09] via-zinc-950/90 to-zinc-950 border border-emerald-500/30 flex flex-col justify-between gap-3">
            <div className="space-y-1">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-400 flex items-center gap-1">
                  <Sparkles className="w-3 h-3" />
                  <span>3. Best Ware to Make</span>
                </span>
                {topCraftPick && (
                  <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/35 text-[10px] font-bold text-emerald-300 tabular-nums">
                    +{topCraftPick.profitPerUnit.toLocaleString()}g / ea
                  </span>
                )}
              </div>
              {topCraftPick ? (
                <>
                  <div className="text-sm font-serif font-bold text-zinc-100 truncate">
                    {topCraftPick.name}
                  </div>
                  <p className="text-[11px] text-zinc-400 leading-relaxed tabular-nums">
                    {topCraftPick.unitsSold > 0 ? (
                      <>
                        <strong className="text-zinc-200">{topCraftPick.unitsSold} sold</strong> •{' '}
                      </>
                    ) : null}
                    <strong className="text-amber-200">{topCraftPick.armoryStock} ready</strong> •{' '}
                    {topCraftPick.craftableNow > 0 ? (
                      <strong className="text-emerald-300">
                        can forge {topCraftPick.craftableNow} now
                      </strong>
                    ) : (
                      <strong className="text-amber-300">
                        can forge {topCraftPick.craftableWithSmelt} after smelting
                      </strong>
                    )}
                    .
                  </p>
                </>
              ) : (
                <>
                  <div className="text-sm font-serif font-bold text-zinc-300">
                    Restock Materials to Craft
                  </div>
                  <p className="text-[11px] text-zinc-500">
                    None of your recipes have enough materials in the Vault yet.
                  </p>
                </>
              )}
            </div>

            {topCraftPick && canEditStock ? (
              topCraftPick.craftableNow > 0 ? (
                <button
                  type="button"
                  onClick={() => forgeItemToStock(topCraftPick.item, 1)}
                  className="w-full py-1.5 px-3 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-500/45 text-emerald-200 font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                >
                  <Hammer className="w-3.5 h-3.5" />
                  <span>Forge 1 to Armory Stock</span>
                </button>
              ) : topCraftPick.smeltNeededForOne[0] ? (
                <button
                  type="button"
                  onClick={() =>
                    onOpenSmeltBatch?.(
                      topCraftPick.smeltNeededForOne[0].ingotId,
                      topCraftPick.smeltNeededForOne[0].bars
                    )
                  }
                  className="w-full py-1.5 px-3 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/45 text-amber-200 font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                >
                  <Flame className="w-3.5 h-3.5" />
                  <span>
                    Smelt {topCraftPick.smeltNeededForOne[0].bars}×{' '}
                    {topCraftPick.smeltNeededForOne[0].ingotName.replace(/\s+Ingot$/i, '')} First
                  </span>
                </button>
              ) : null
            ) : null}
          </div>
        </div>
      </div>

      {/* SECTION 1: ORE SMELTING QUEUE & MOST NEEDED INGOTS */}
      <section className="bg-[#18181b] border border-zinc-800/90 rounded-xl p-4 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-zinc-800 pb-3">
          <div>
            <h3 className="text-sm font-serif font-bold text-amber-200 flex items-center gap-1.5">
              <Flame className="w-4 h-4 text-amber-400" />
              <span>Ore Smelting Queue &amp; Ingot Demand</span>
            </h3>
            <p className="text-[11px] text-zinc-400">
              Ranked by pending orders, sales history ingot burn, and Vault shortages.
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
                    {/* Left: Rank + Name + Status + Stats */}
                    <div className="space-y-1.5 min-w-0 flex-1">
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

                      {/* Key Metrics Row */}
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-zinc-400 tabular-nums">
                        <span>
                          Vault:{' '}
                          <strong
                            className={
                              ing.currentStock <= 0
                                ? 'text-red-400'
                                : ing.shortage > 0
                                ? 'text-amber-300'
                                : 'text-emerald-300'
                            }
                          >
                            {ing.currentStock}
                          </strong>
                          {ing.desiredStock > 0 && (
                            <span className="text-zinc-500"> / {ing.desiredStock} goal</span>
                          )}
                        </span>
                        <span>
                          Used in Sales:{' '}
                          <strong className="text-zinc-200">{ing.salesUsed} bars</strong>
                          {ing.salesProfitDriven > 0 && (
                            <span className="text-emerald-400">
                              {' '}
                              (+{ing.salesProfitDriven.toLocaleString()}g)
                            </span>
                          )}
                        </span>
                        <span>
                          Can Smelt Now:{' '}
                          <strong
                            className={
                              ing.maxSmeltable > 0 ? 'text-emerald-300' : 'text-zinc-500'
                            }
                          >
                            {ing.maxSmeltable > 0 ? `+${ing.maxSmeltable} bars` : '0'}
                          </strong>
                        </span>
                      </div>

                      {/* Ore & Fuel Recipe Chips */}
                      {ing.recipeBreakdown.length > 0 && (
                        <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                          <span className="text-[10px] uppercase tracking-wider font-semibold text-zinc-500">
                            Uses:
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

                      {/* Shared Ore / Fuel Priority Hint + Top Items Driven */}
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px]">
                        {ing.topItemsDriven.length > 0 && (
                          <span className="text-zinc-400">
                            Powers:{' '}
                            <span className="text-zinc-200">
                              {ing.topItemsDriven
                                .map((d) => `${d.name} (${d.matQty}×)`)
                                .join(', ')}
                            </span>
                          </span>
                        )}
                        {ing.sharedResources.length > 0 && ing.maxSmeltable > 0 && idx < 3 && (
                          <span className="text-amber-300/85">
                            Shares{' '}
                            {ing.sharedResources.map((s) => s.materialName).join(' & ')} with{' '}
                            {ing.competingIngots.slice(0, 2).join(', ')}
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Right: Direct Action Buttons */}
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
                          <span>
                            Smelt {ing.recommendedSmeltQty || ing.maxSmeltable}
                          </span>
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

      {/* SECTION 2: MOST BENEFICIAL WARES TO FORGE NEXT */}
      <section className="bg-[#18181b] border border-zinc-800/90 rounded-xl p-4 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-800 pb-3">
          <div>
            <h3 className="text-sm font-serif font-bold text-amber-200 flex items-center gap-1.5">
              <Hammer className="w-4 h-4 text-amber-400" />
              <span>Most Beneficial Wares to Forge Next</span>
            </h3>
            <p className="text-[11px] text-zinc-400">
              Combines your current Vault materials (including raw ores you can smelt) with sales
              history and profit per craft.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex p-1 rounded-lg bg-zinc-950 border border-zinc-800 text-[11px]">
              {[
                { id: 'now', label: 'Craftable Now' },
                { id: 'with_smelt', label: 'Ready + After Smelt' },
                { id: 'all', label: 'All Recipes' }
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    setCraftAvailFilter(opt.id);
                    setShowAllCrafts(false);
                  }}
                  className={`px-2.5 py-1 rounded font-semibold cursor-pointer ${
                    craftAvailFilter === opt.id
                      ? 'bg-amber-500 text-zinc-950'
                      : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Category Pills + Sort + Search */}
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-1.5">
            {craftCategories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => {
                  setCraftCatFilter(cat);
                  setShowAllCrafts(false);
                }}
                className={`px-2.5 py-1 rounded-md text-[11px] font-semibold cursor-pointer transition-colors ${
                  craftCatFilter === cat
                    ? 'bg-amber-500/20 text-amber-200 border border-amber-500/50'
                    : 'bg-zinc-950 text-zinc-400 border border-zinc-800 hover:text-zinc-200'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Rank wares by"
              value={craftSort}
              onChange={(e) => setCraftSort(e.target.value)}
              className="px-2.5 py-1.5 rounded-lg bg-zinc-950 border border-zinc-800 text-xs font-semibold text-zinc-200 focus:outline-none cursor-pointer"
            >
              <option value="recommended">Rank: Best Overall</option>
              <option value="profit">Rank: Most Profit / Craft</option>
              <option value="sellers">Rank: Most Sold</option>
              <option value="roi">Rank: Best ROI %</option>
            </select>

            <SearchInput
              value={craftSearch}
              onChange={setCraftSearch}
              placeholder="Filter wares or ingot..."
              className="w-48"
            />
          </div>
        </div>

        {visibleCrafts.length === 0 ? (
          <div className="py-10 text-center border border-dashed border-zinc-800 rounded-xl space-y-2">
            <Hammer className="w-6 h-6 text-zinc-600 mx-auto" />
            <p className="text-xs font-semibold text-zinc-300">
              No wares match this availability filter right now.
            </p>
            {craftAvailFilter !== 'all' && (
              <button
                type="button"
                onClick={() => setCraftAvailFilter('all')}
                className="text-xs text-amber-300 hover:text-amber-200 underline cursor-pointer"
              >
                Show all catalog recipes to see what materials you need →
              </button>
            )}
          </div>
        ) : (
          <div className="space-y-2.5">
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-2.5">
              {visibleCrafts.map((entry, idx) => (
                <div
                  key={entry.id}
                  className={`p-3.5 rounded-xl border flex flex-col justify-between gap-3 transition-colors ${
                    entry.unfulfilledOrders > 0
                      ? 'bg-sky-500/[0.06] border-sky-500/40'
                      : idx < 2 && entry.craftableWithSmelt > 0
                      ? 'bg-zinc-950/90 border-amber-500/35'
                      : 'bg-zinc-950/75 border-zinc-800/90 hover:border-zinc-700'
                  }`}
                >
                  {/* Top Header */}
                  <div className="space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                        <span className="px-1.5 py-0.5 rounded bg-zinc-900 border border-zinc-800 text-[10px] font-bold text-zinc-400 tabular-nums">
                          #{idx + 1}
                        </span>
                        <span className="text-xs font-serif font-bold text-zinc-100 truncate">
                          {entry.name}
                        </span>
                        {entry.subCategory && (
                          <span className="px-1.5 py-0.5 rounded bg-amber-500/15 border border-amber-500/30 text-[10px] font-semibold text-amber-300">
                            {entry.subCategory}
                          </span>
                        )}
                        {entry.unfulfilledOrders > 0 && (
                          <span className="px-1.5 py-0.5 rounded bg-sky-500/20 border border-sky-500/45 text-[10px] font-bold text-sky-200 tabular-nums">
                            Order: {entry.unfulfilledOrders} needed
                          </span>
                        )}
                      </div>

                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 tabular-nums ${
                          entry.armoryStock > 0
                            ? 'bg-emerald-500/15 border border-emerald-500/35 text-emerald-300'
                            : 'bg-zinc-900 border border-zinc-800 text-zinc-500'
                        }`}
                      >
                        {entry.armoryStock} ready
                      </span>
                    </div>

                    {/* Sales + Profit + Craftability Strip */}
                    <div className="grid grid-cols-3 gap-2 text-[11px] tabular-nums">
                      <div className="px-2.5 py-1.5 rounded-lg bg-zinc-900/80 border border-zinc-800/80">
                        <div className="text-[9px] uppercase tracking-wider text-zinc-500">
                          Sales History
                        </div>
                        <div className="font-bold text-zinc-100 mt-0.5">
                          {entry.unitsSold > 0 ? `${entry.unitsSold} sold` : 'No sales yet'}
                        </div>
                      </div>
                      <div className="px-2.5 py-1.5 rounded-lg bg-zinc-900/80 border border-zinc-800/80">
                        <div className="text-[9px] uppercase tracking-wider text-zinc-500">
                          Profit / Craft
                        </div>
                        <div
                          className={`font-bold mt-0.5 ${
                            entry.profitPerUnit >= 0 ? 'text-emerald-400' : 'text-red-400'
                          }`}
                        >
                          {entry.profitPerUnit >= 0 ? '+' : ''}
                          {entry.profitPerUnit.toLocaleString()}g
                          {entry.roiPct > 0 && (
                            <span className="ml-1 text-[10px] text-zinc-500 font-normal">
                              ({entry.roiPct}%)
                            </span>
                          )}
                        </div>
                      </div>
                      <div className="px-2.5 py-1.5 rounded-lg bg-zinc-900/80 border border-zinc-800/80">
                        <div className="text-[9px] uppercase tracking-wider text-zinc-500">
                          Can Make
                        </div>
                        <div className="font-bold mt-0.5">
                          {entry.craftableNow > 0 ? (
                            <span className="text-emerald-300">
                              {entry.craftableNow} now
                              {entry.craftableWithSmelt > entry.craftableNow && (
                                <span className="text-amber-300 font-normal">
                                  {' '}
                                  ({entry.craftableWithSmelt} w/ smelt)
                                </span>
                              )}
                            </span>
                          ) : entry.craftableWithSmelt > 0 ? (
                            <span className="text-amber-300">
                              {entry.craftableWithSmelt} after smelt
                            </span>
                          ) : (
                            <span className="text-zinc-500">0 (need mats)</span>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Recipe Ingredients with Live Vault Stock */}
                    <div className="flex flex-wrap gap-1.5">
                      {entry.recipeLines.map((rl) => (
                        <span
                          key={rl.materialId}
                          className={`px-2 py-0.5 rounded border text-[10px] tabular-nums ${
                            rl.enoughNow
                              ? 'bg-zinc-900/90 border-zinc-800 text-zinc-300'
                              : entry.craftableWithSmelt > 0
                              ? 'bg-amber-500/10 border-amber-500/35 text-amber-200'
                              : 'bg-red-950/40 border-red-500/35 text-red-200'
                          }`}
                        >
                          {rl.qty}× {rl.name}{' '}
                          <span className="opacity-70">(have {rl.have})</span>
                        </span>
                      ))}
                    </div>

                    {entry.needsSmeltFirst && entry.smeltNeededForOne.length > 0 && (
                      <div className="text-[11px] text-amber-300/90 flex items-center gap-1">
                        <Flame className="w-3 h-3 shrink-0" />
                        <span>
                          Smelt{' '}
                          {entry.smeltNeededForOne
                            .map((s) => `${s.bars}× ${s.ingotName}`)
                            .join(' + ')}{' '}
                          first to forge 1.
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Action Footer */}
                  <div className="pt-2.5 border-t border-zinc-800/80 flex flex-wrap items-center justify-between gap-2 text-[11px] tabular-nums">
                    <span className="text-zinc-500">
                      Sell <strong className="text-amber-200">{entry.sellPrice}g</strong> • Cost{' '}
                      <strong className="text-zinc-300">{entry.materialCost}g</strong>
                    </span>

                    <div className="flex items-center gap-1.5">
                      {entry.craftableNow > 0 && canEditStock && (
                        <button
                          type="button"
                          onClick={() => forgeItemToStock(entry.item, 1)}
                          className="px-2.5 py-1 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/40 text-emerald-200 font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors"
                        >
                          <Hammer className="w-3 h-3" />
                          <span>Forge +1</span>
                        </button>
                      )}
                      {entry.needsSmeltFirst &&
                        canEditStock &&
                        entry.smeltNeededForOne[0] && (
                          <button
                            type="button"
                            onClick={() =>
                              onOpenSmeltBatch?.(
                                entry.smeltNeededForOne[0].ingotId,
                                entry.smeltNeededForOne[0].bars
                              )
                            }
                            className="px-2.5 py-1 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/45 text-amber-200 font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors"
                          >
                            <Flame className="w-3 h-3" />
                            <span>
                              Smelt {entry.smeltNeededForOne[0].bars}×
                            </span>
                            <ArrowRight className="w-3 h-3" />
                          </button>
                        )}
                      {entry.craftableWithSmelt === 0 &&
                        entry.missingAfterSmelt.length > 0 &&
                        canLogSalesPurchases && (
                          <button
                            type="button"
                            onClick={() => handleBuyMissingForWare(entry)}
                            className="px-2.5 py-1 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-zinc-200 font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors"
                          >
                            <PackagePlus className="w-3 h-3 text-emerald-400" />
                            <span>Buy Missing</span>
                          </button>
                        )}
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {displayedCrafts.length > 12 && (
              <button
                type="button"
                onClick={() => setShowAllCrafts((prev) => !prev)}
                className="w-full py-2 rounded-lg bg-zinc-900/80 hover:bg-zinc-800 border border-zinc-800 text-xs font-semibold text-zinc-300 cursor-pointer transition-colors"
              >
                {showAllCrafts
                  ? 'Show top 12 recommendations'
                  : `Show all ${displayedCrafts.length} matching wares`}
              </button>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
