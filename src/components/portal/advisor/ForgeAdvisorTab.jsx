import React, { useState, useMemo } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Flame,
  Layers,
  PackagePlus,
  ScrollText,
  Target
} from 'lucide-react';
import { useForgeAuth, useForgeLedgerContext } from '../../../context/ForgeContext';
import { buildForgeAdvisorReport } from '../../../utils/forgeAdvisor';
import EditableNumberInput from '../../common/EditableNumberInput';

const STATUS_META = {
  fill_complete: {
    label: 'Fills to Cut-Off',
    badgeClass: 'bg-emerald-500/20 border-emerald-500/45 text-emerald-200'
  },
  smelt_now: {
    label: 'Smelt Now',
    badgeClass: 'bg-amber-500/20 border-amber-500/45 text-amber-200'
  },
  need_materials: {
    label: 'Need Ore / Fuel',
    badgeClass: 'bg-rose-500/15 border-rose-500/40 text-rose-200'
  },
  surplus_ore: {
    label: 'At Cut-Off (Extra Ore)',
    badgeClass: 'bg-zinc-800 border-zinc-700 text-zinc-300'
  },
  at_cutoff: {
    label: 'At Cut-Off',
    badgeClass: 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300/80'
  }
};

export default function ForgeAdvisorTab({
  onOpenSmeltBatch,
  onOpenBuyDraft,
  onGenerateParchment
}) {
  const {
    resolvedMaterials,
    materialMap,
    smeltableVaultIngots,
    updateMaterialLowThreshold
  } = useForgeLedgerContext();
  const { canEditStock, canLogSalesPurchases } = useForgeAuth();

  const [ingotView, setIngotView] = useState('smelt_plan'); // 'smelt_plan' | 'all_ingots' | 'blocked'
  const [resourceCatFilter, setResourceCatFilter] = useState('All');

  const report = useMemo(
    () =>
      buildForgeAdvisorReport({
        resolvedMaterials,
        materialMap,
        smeltableVaultIngots
      }),
    [resolvedMaterials, materialMap, smeltableVaultIngots]
  );

  const displayedIngots = useMemo(() => {
    if (ingotView === 'smelt_plan') return report.smeltPlan;
    if (ingotView === 'blocked') return report.blockedIngots;
    return report.ingotsByCutoffPriority;
  }, [ingotView, report]);

  const resourceCategories = useMemo(() => {
    const seen = new Set();
    const list = ['All'];
    report.resourcesBelowCutoff.forEach((r) => {
      if (r.category && !seen.has(r.category)) {
        seen.add(r.category);
        list.push(r.category);
      }
    });
    return list;
  }, [report.resourcesBelowCutoff]);

  const displayedResources = useMemo(() => {
    if (resourceCatFilter === 'All') return report.resourcesBelowCutoff;
    return report.resourcesBelowCutoff.filter((r) => r.category === resourceCatFilter);
  }, [report.resourcesBelowCutoff, resourceCatFilter]);

  const handleBuyMissingForIngot = (ing) => {
    if (!onOpenBuyDraft || !ing.missingInputsToCutoff?.length) return;
    onOpenBuyDraft({
      title: `Fill ${ing.name} to Cut-Off (${ing.cutoffTarget})`,
      subtitle: `Missing ores & fuel needed to finish smelting ${ing.name} up to ${ing.cutoffTarget}.`,
      items: ing.missingInputsToCutoff.map((m) => ({
        materialId: m.materialId,
        qty: m.qty
      }))
    });
  };

  const handleBuyBottleneck = (bn) => {
    if (!onOpenBuyDraft || !bn) return;
    onOpenBuyDraft({
      title: `Restock ${bn.name}`,
      subtitle: `Needed to fill ${bn.blocksIngots.length} ingot ${
        bn.blocksIngots.length === 1 ? 'bin' : 'bins'
      } to cut-off.`,
      items: [{ materialId: bn.materialId, qty: bn.totalShortageForIngots }]
    });
  };

  const handleBuyResource = (res) => {
    if (!onOpenBuyDraft || !res) return;
    onOpenBuyDraft({
      title: `Fill ${res.name} to Cut-Off (${res.cutoffTarget})`,
      subtitle: `Currently ${res.currentStock} / ${res.cutoffTarget} in Vault.`,
      items: [{ materialId: res.materialId, qty: res.shortage }]
    });
  };

  const { topSmeltStep, largestIngotGap, topBottleneck } = report;

  return (
    <div className="space-y-4">
      {/* Header + 3-Card Cut-Off Fill Summary */}
      <div className="bg-[#18181b] border border-zinc-800/90 rounded-xl p-4 space-y-3.5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <div className="p-1.5 rounded-lg bg-amber-500/15 border border-amber-500/35 text-amber-300">
                <Target className="w-4 h-4" />
              </div>
              <h2 className="text-base font-serif font-bold text-amber-200">
                Smelt &amp; Restock Queue — Fill to Cut-Off
              </h2>
            </div>
            <p className="text-xs text-zinc-400">
              Fastest step-by-step order to fill your Vault materials up to their cut-off targets,
              prioritizing the largest shortages first and splitting shared ores &amp; fuel cleanly.
            </p>
          </div>

          {onGenerateParchment && report.resourcesBelowCutoff.length > 0 && (
            <button
              type="button"
              onClick={onGenerateParchment}
              className="px-3 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 hover:border-amber-500/40 text-amber-200 font-semibold text-xs inline-flex items-center gap-1.5 cursor-pointer transition-colors shrink-0"
            >
              <ScrollText className="w-3.5 h-3.5 text-amber-400" />
              <span>Copy Restock Parchment</span>
            </button>
          )}
        </div>

        {/* Totals Strip */}
        <div className="pt-2.5 border-t border-zinc-800/80 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-zinc-400 tabular-nums">
          <span>
            Ingots short of cut-off:{' '}
            <strong className={report.totalIngotShortage > 0 ? 'text-amber-300' : 'text-emerald-300'}>
              {report.totalIngotShortage.toLocaleString()} bars
            </strong>
          </span>
          <span>•</span>
          <span>
            Ready to smelt now:{' '}
            <strong className={report.totalPlannedBars > 0 ? 'text-emerald-300' : 'text-zinc-300'}>
              +{report.totalPlannedBars.toLocaleString()} bars
            </strong>{' '}
            across {report.smeltPlan.length} {report.smeltPlan.length === 1 ? 'step' : 'steps'}
          </span>
          <span>•</span>
          <span>
            All Vault bins below cut-off:{' '}
            <strong className="text-zinc-200">
              {report.resourcesBelowCutoff.length} resources
            </strong>{' '}
            ({report.totalResourceShortageUnits.toLocaleString()} units)
          </span>
        </div>

        {/* 3-Card Summary Strip */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-1">
          {/* Card 1: #1 Smelt Step Right Now */}
          <div className="p-3.5 rounded-xl bg-gradient-to-br from-amber-500/[0.11] via-zinc-950/90 to-zinc-950 border border-amber-500/35 flex flex-col justify-between gap-3">
            <div className="space-y-1">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-bold uppercase tracking-wider text-amber-400 flex items-center gap-1">
                  <Flame className="w-3 h-3" />
                  <span>1. Smelt First</span>
                </span>
                {topSmeltStep && (
                  <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/35 text-[10px] font-bold text-emerald-300 tabular-nums">
                    +{topSmeltStep.plannedSmeltQty} bars
                  </span>
                )}
              </div>
              {topSmeltStep ? (
                <>
                  <div className="text-sm font-serif font-bold text-amber-100">
                    {topSmeltStep.name}
                  </div>
                  <p className="text-[11px] text-zinc-400 leading-relaxed tabular-nums">
                    Short by <strong className="text-amber-200">{topSmeltStep.shortage}</strong> (
                    {topSmeltStep.currentStock} / {topSmeltStep.cutoffTarget}). Smelting{' '}
                    <strong className="text-emerald-300">{topSmeltStep.plannedSmeltQty}</strong>{' '}
                    brings it to{' '}
                    <strong className="text-zinc-200">
                      {topSmeltStep.afterPlanStock}/{topSmeltStep.cutoffTarget}
                    </strong>
                    .
                  </p>
                </>
              ) : (
                <>
                  <div className="text-sm font-serif font-bold text-zinc-300">
                    {report.totalIngotShortage === 0
                      ? 'All Ingots at Cut-Off!'
                      : 'No Ores Ready to Smelt'}
                  </div>
                  <p className="text-[11px] text-zinc-500">
                    {report.totalIngotShortage === 0
                      ? 'Every smeltable ingot has met its Vault cut-off point.'
                      : topBottleneck
                      ? `Need ${topBottleneck.name} to continue filling ingots.`
                      : 'Restock raw ores & fuel to resume smelting.'}
                  </p>
                </>
              )}
            </div>

            {topSmeltStep && canEditStock ? (
              <button
                type="button"
                onClick={() => {
                  if (topSmeltStep.isDwarvenIngot) {
                    const firstInput = topSmeltStep.plannedInputsUsed?.[0];
                    onOpenSmeltBatch?.(topSmeltStep.id, 1, firstInput?.materialId || null);
                  } else {
                    onOpenSmeltBatch?.(topSmeltStep.id, topSmeltStep.plannedSmeltQty);
                  }
                }}
                className="w-full py-1.5 px-3 rounded-lg bg-amber-500 hover:bg-amber-400 text-zinc-950 font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
              >
                <Flame className="w-3.5 h-3.5" />
                <span>
                  Smelt {topSmeltStep.plannedSmeltQty}×{' '}
                  {topSmeltStep.name.replace(/\s+Ingot$/i, '')}
                </span>
              </button>
            ) : topBottleneck && canLogSalesPurchases ? (
              <button
                type="button"
                onClick={() => handleBuyBottleneck(topBottleneck)}
                className="w-full py-1.5 px-3 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/40 text-emerald-200 font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
              >
                <PackagePlus className="w-3.5 h-3.5 text-emerald-400" />
                <span>Buy {topBottleneck.name}</span>
              </button>
            ) : null}
          </div>

          {/* Card 2: Biggest Ingot Cut-Off Gap */}
          <div className="p-3.5 rounded-xl bg-zinc-950/90 border border-zinc-800/90 flex flex-col justify-between gap-3">
            <div className="space-y-1">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-bold uppercase tracking-wider text-sky-400 flex items-center gap-1">
                  <Target className="w-3 h-3" />
                  <span>2. Biggest Ingot Gap</span>
                </span>
                {largestIngotGap && (
                  <span className="text-[10px] font-bold text-amber-300 tabular-nums">
                    -{largestIngotGap.shortage} short
                  </span>
                )}
              </div>
              {largestIngotGap ? (
                <>
                  <div className="text-sm font-serif font-bold text-zinc-100">
                    {largestIngotGap.name}
                  </div>
                  <p className="text-[11px] text-zinc-400 leading-relaxed tabular-nums">
                    Vault has <strong className="text-zinc-200">{largestIngotGap.currentStock}</strong>{' '}
                    of <strong className="text-amber-200">{largestIngotGap.cutoffTarget}</strong>{' '}
                    cut-off ({largestIngotGap.fillPct}% full).
                  </p>
                </>
              ) : (
                <>
                  <div className="text-sm font-serif font-bold text-emerald-300">
                    All Cut-Offs Met
                  </div>
                  <p className="text-[11px] text-zinc-500">
                    No ingots are currently below their Vault target.
                  </p>
                </>
              )}
            </div>

            {largestIngotGap && (
              <div className="space-y-1 pt-1">
                <div className="h-1.5 w-full rounded-full bg-zinc-900 overflow-hidden flex">
                  <div
                    className="h-full bg-emerald-500"
                    style={{ width: `${largestIngotGap.fillPct}%` }}
                  />
                  {largestIngotGap.plannedSmeltQty > 0 && (
                    <div
                      className="h-full bg-amber-400"
                      style={{
                        width: `${Math.max(
                          0,
                          largestIngotGap.afterPlanFillPct - largestIngotGap.fillPct
                        )}%`
                      }}
                    />
                  )}
                </div>
                <div className="flex justify-between text-[10px] text-zinc-500 tabular-nums">
                  <span>
                    {largestIngotGap.plannedSmeltQty > 0
                      ? `+${largestIngotGap.plannedSmeltQty} ready to smelt`
                      : `Need ${largestIngotGap.bottleneck?.name || 'ore/fuel'}`}
                  </span>
                  <span>Cut-off: {largestIngotGap.cutoffTarget}</span>
                </div>
              </div>
            )}
          </div>

          {/* Card 3: Biggest Ore / Fuel Shortage Blocking Ingots */}
          <div className="p-3.5 rounded-xl bg-zinc-950/90 border border-zinc-800/90 flex flex-col justify-between gap-3">
            <div className="space-y-1">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-bold uppercase tracking-wider text-rose-400 flex items-center gap-1">
                  <AlertTriangle className="w-3 h-3" />
                  <span>3. Biggest Ore / Fuel Gap</span>
                </span>
                {topBottleneck && (
                  <span className="text-[10px] font-bold text-zinc-400 tabular-nums">
                    Have: {topBottleneck.have}
                  </span>
                )}
              </div>
              {topBottleneck ? (
                <>
                  <div className="text-sm font-serif font-bold text-zinc-100">
                    {topBottleneck.name}
                  </div>
                  <p className="text-[11px] text-zinc-400 leading-relaxed tabular-nums">
                    Need{' '}
                    <strong className="text-rose-300">
                      +{topBottleneck.totalShortageForIngots.toLocaleString()}
                    </strong>{' '}
                    more to finish filling{' '}
                    <strong className="text-amber-200">
                      {topBottleneck.blocksIngots
                        .slice(0, 2)
                        .map((b) => b.ingotName.replace(/\s+Ingot$/i, ''))
                        .join(' & ')}
                    </strong>
                    .
                  </p>
                </>
              ) : (
                <>
                  <div className="text-sm font-serif font-bold text-emerald-300">
                    Ores &amp; Fuel Covered
                  </div>
                  <p className="text-[11px] text-zinc-500">
                    You have enough raw ore &amp; fuel to fill every ingot to its cut-off!
                  </p>
                </>
              )}
            </div>

            {topBottleneck && canLogSalesPurchases ? (
              <button
                type="button"
                onClick={() => handleBuyBottleneck(topBottleneck)}
                className="w-full py-1.5 px-3 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/40 text-emerald-200 font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
              >
                <PackagePlus className="w-3.5 h-3.5 text-emerald-400" />
                <span>
                  Buy +{topBottleneck.totalShortageForIngots.toLocaleString()} {topBottleneck.name}
                </span>
              </button>
            ) : (
              <div className="text-[10px] text-emerald-400/80 pt-2 border-t border-zinc-800/80">
                No missing ore or fuel holding up your cut-offs.
              </div>
            )}
          </div>
        </div>
      </div>

      {/* SECTION 1: STEP-BY-STEP SMELT QUEUE (LARGEST SHORTAGES FIRST) */}
      <section className="bg-[#18181b] border border-zinc-800/90 rounded-xl p-4 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-zinc-800 pb-3">
          <div>
            <h3 className="text-sm font-serif font-bold text-amber-200 flex items-center gap-1.5">
              <Flame className="w-4 h-4 text-amber-400" />
              <span>Fastest Smelt Order (Largest Cut-Off Gaps First)</span>
            </h3>
            <p className="text-[11px] text-zinc-400">
              Each step accounts for shared ores &amp; fuel used by earlier steps so you can smelt
              straight down the list.
            </p>
          </div>

          <div className="inline-flex flex-wrap p-1 rounded-lg bg-zinc-950 border border-zinc-800 text-xs">
            <button
              type="button"
              onClick={() => setIngotView('smelt_plan')}
              className={`px-3 py-1 rounded font-semibold cursor-pointer ${
                ingotView === 'smelt_plan'
                  ? 'bg-amber-500 text-zinc-950'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              Smelt Plan ({report.smeltPlan.length})
            </button>
            <button
              type="button"
              onClick={() => setIngotView('all_ingots')}
              className={`px-3 py-1 rounded font-semibold cursor-pointer ${
                ingotView === 'all_ingots'
                  ? 'bg-amber-500 text-zinc-950'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              All Ingots ({report.ingotsByCutoffPriority.length})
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
              {ingotView === 'smelt_plan'
                ? report.totalIngotShortage === 0
                  ? 'All smeltable ingots have reached their cut-off targets!'
                  : 'No ores & fuel currently available to smelt remaining shortages.'
                : ingotView === 'blocked'
                ? 'No ingots below cut-off are blocked on ore or fuel!'
                : 'No smeltable ingots configured.'}
            </p>
            {ingotView === 'smelt_plan' && report.blockedIngots.length > 0 && (
              <button
                type="button"
                onClick={() => setIngotView('blocked')}
                className="text-xs text-amber-300 hover:text-amber-200 underline cursor-pointer"
              >
                View {report.blockedIngots.length} ingots waiting on ore/fuel →
              </button>
            )}
          </div>
        ) : (
          <div className="space-y-2.5">
            {displayedIngots.map((ing, idx) => {
              const statusMeta = STATUS_META[ing.status] || STATUS_META.at_cutoff;
              const isStepOne = idx === 0 && ingotView === 'smelt_plan';
              const smeltQtyToOffer =
                ing.plannedSmeltQty > 0 ? ing.plannedSmeltQty : ing.standaloneSmeltToCap || ing.maxSmeltable;

              return (
                <div
                  key={ing.id}
                  className={`p-3.5 rounded-xl border transition-colors space-y-2.5 ${
                    isStepOne
                      ? 'bg-amber-500/[0.06] border-amber-500/45'
                      : 'bg-zinc-950/75 border-zinc-800/90 hover:border-zinc-700'
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-2 min-w-0 flex-1">
                      {/* Title + Status + Shortage */}
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-extrabold tabular-nums ${
                            idx === 0 && ing.shortage > 0
                              ? 'bg-amber-500 text-zinc-950'
                              : idx === 1 && ing.shortage > 0
                              ? 'bg-amber-500/25 text-amber-200 border border-amber-500/40'
                              : 'bg-zinc-900 text-zinc-400 border border-zinc-800'
                          }`}
                        >
                          {ingotView === 'smelt_plan' ? `Step ${idx + 1}` : `#${idx + 1}`}
                        </span>
                        <span className="text-sm font-serif font-bold text-zinc-100">
                          {ing.name}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-full border text-[10px] font-bold ${statusMeta.badgeClass}`}
                        >
                          {statusMeta.label}
                        </span>
                        {ing.shortage > 0 && (
                          <span className="px-2 py-0.5 rounded-full bg-amber-500/15 border border-amber-500/35 text-[10px] font-bold text-amber-200 tabular-nums">
                            Need +{ing.shortage} to cut-off
                          </span>
                        )}
                      </div>

                      {/* Progress Bar: Current (emerald) + Planned Smelt (amber) */}
                      {ing.cutoffTarget > 0 && (
                        <div className="space-y-1 max-w-xl">
                          <div className="h-2 w-full rounded-full bg-zinc-900 border border-zinc-800 overflow-hidden flex">
                            <div
                              className="h-full bg-emerald-500 transition-all"
                              style={{ width: `${ing.fillPct}%` }}
                              title={`Currently in Vault: ${ing.currentStock}`}
                            />
                            {ing.plannedSmeltQty > 0 && (
                              <div
                                className="h-full bg-amber-400 transition-all"
                                style={{
                                  width: `${Math.max(0, ing.afterPlanFillPct - ing.fillPct)}%`
                                }}
                                title={`After smelting ${ing.plannedSmeltQty}: ${ing.afterPlanStock}`}
                              />
                            )}
                          </div>
                          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-zinc-400 tabular-nums">
                            <span>
                              Vault: <strong className="text-zinc-100">{ing.currentStock}</strong>
                              {ing.plannedSmeltQty > 0 && (
                                <>
                                  {' '}
                                  <ArrowRight className="w-3 h-3 inline text-amber-400 mx-0.5" />{' '}
                                  <strong className="text-amber-300">{ing.afterPlanStock}</strong>
                                </>
                              )}{' '}
                              / {ing.cutoffTarget} cut-off ({ing.afterPlanFillPct}%)
                            </span>
                            {ing.remainingAfterPlan > 0 && ing.plannedSmeltQty > 0 && (
                              <span className="text-zinc-500">
                                {ing.remainingAfterPlan} still needed after this step
                              </span>
                            )}
                          </div>
                        </div>
                      )}

                      {/* Ore & Fuel Inputs */}
                      {ing.recipeBreakdown.length > 0 && (
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-[10px] uppercase tracking-wider font-semibold text-zinc-500">
                            {ing.plannedSmeltQty > 0 ? 'Step Uses:' : 'Recipe:'}
                          </span>
                          {ing.plannedSmeltQty > 0 && ing.plannedInputsUsed
                            ? ing.plannedInputsUsed.map((inp) => (
                                <span
                                  key={inp.materialId}
                                  className="px-2 py-0.5 rounded-md bg-zinc-900 border border-zinc-800 text-[11px] text-zinc-200 tabular-nums"
                                >
                                  <strong className="text-amber-300">-{inp.used}</strong> {inp.name}{' '}
                                  <span className="text-zinc-500">({inp.remaining} left)</span>
                                </span>
                              ))
                            : ing.recipeBreakdown.map((rb) => {
                                const hasEnough = rb.have >= rb.perBar;
                                return (
                                  <span
                                    key={rb.materialId}
                                    className={`px-2 py-0.5 rounded-md border text-[11px] tabular-nums ${
                                      hasEnough
                                        ? 'bg-zinc-900 border-zinc-800 text-zinc-300'
                                        : 'bg-red-950/50 border-red-500/40 text-red-200'
                                    }`}
                                  >
                                    {ing.isDwarvenIngot && rb.ingotYield ? (
                                      <>
                                        {rb.scrapQty || 1}× {rb.name} → {rb.ingotYield}{' '}
                                        <span className="opacity-75">(have {rb.have})</span>
                                      </>
                                    ) : (
                                      <>
                                        {rb.perBar}× {rb.name}{' '}
                                        <span className="opacity-75">(have {rb.have})</span>
                                      </>
                                    )}
                                  </span>
                                );
                              })}
                        </div>
                      )}

                      {/* Shared Ore Priority Note */}
                      {ing.prioritizeOverIngots.length > 0 && ing.plannedSmeltQty > 0 && (
                        <div className="text-[11px] text-amber-300/90">
                          Uses shared{' '}
                          {ing.sharedResources.map((s) => s.materialName).join(' & ')} before{' '}
                          {ing.prioritizeOverIngots.slice(0, 2).join(', ')} (larger cut-off gap).
                        </div>
                      )}
                    </div>

                    {/* Right: Inline Cut-Off Editor + Action Buttons */}
                    <div className="flex flex-wrap items-center gap-2 shrink-0 ml-auto">
                      {canEditStock && (
                        <div className="flex items-center gap-1.5 px-2 py-1 rounded-lg bg-zinc-900/90 border border-zinc-800 text-[11px]">
                          <span className="text-zinc-500">Cut-Off:</span>
                          <EditableNumberInput
                            value={ing.cutoffTarget}
                            min={0}
                            onCommit={(val) => updateMaterialLowThreshold(ing.id, val)}
                            title={`Edit Vault cut-off target for ${ing.name}`}
                            className="w-14 py-0.5 px-1 rounded bg-zinc-950 border border-zinc-700 focus:border-amber-500 text-center text-xs font-bold text-amber-200 tabular-nums focus:outline-none"
                          />
                        </div>
                      )}

                      {smeltQtyToOffer > 0 && canEditStock && (
                        <button
                          type="button"
                          onClick={() => {
                            if (ing.isDwarvenIngot) {
                              const firstInput = ing.plannedInputsUsed?.[0];
                              onOpenSmeltBatch?.(ing.id, 1, firstInput?.materialId || null);
                            } else {
                              onOpenSmeltBatch?.(ing.id, smeltQtyToOffer);
                            }
                          }}
                          className={`px-3 py-1.5 rounded-lg font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                            ing.plannedSmeltQty > 0
                              ? 'bg-amber-500 hover:bg-amber-400 text-zinc-950'
                              : 'bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-amber-200'
                          }`}
                        >
                          <Flame className="w-3.5 h-3.5" />
                          <span>Smelt {smeltQtyToOffer}</span>
                        </button>
                      )}

                      {ing.missingInputsToCutoff.length > 0 && canLogSalesPurchases && (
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

      {/* SECTION 2: ALL VAULT RESOURCES BELOW CUT-OFF (LARGEST NUMBERS FIRST) */}
      <section className="bg-[#18181b] border border-zinc-800/90 rounded-xl p-4 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-zinc-800 pb-3">
          <div>
            <h3 className="text-sm font-serif font-bold text-amber-200 flex items-center gap-1.5">
              <Layers className="w-4 h-4 text-amber-400" />
              <span>All Resources Below Cut-Off (Largest Gaps First)</span>
            </h3>
            <p className="text-[11px] text-zinc-400">
              Every Vault resource under its cut-off point, sorted from the biggest quantity gap
              down.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {resourceCategories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setResourceCatFilter(cat)}
                className={`px-2.5 py-1 rounded-md text-[11px] font-semibold cursor-pointer transition-colors ${
                  resourceCatFilter === cat
                    ? 'bg-amber-500/20 text-amber-200 border border-amber-500/50'
                    : 'bg-zinc-950 text-zinc-400 border border-zinc-800 hover:text-zinc-200'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        {displayedResources.length === 0 ? (
          <div className="py-8 text-center border border-dashed border-zinc-800 rounded-xl space-y-1.5">
            <CheckCircle2 className="w-6 h-6 text-emerald-400/70 mx-auto" />
            <p className="text-xs font-semibold text-zinc-200">
              Every resource in this category is at or above its cut-off point!
            </p>
          </div>
        ) : (
          <div className="rounded-xl border border-zinc-800/90 bg-zinc-950/50 overflow-x-auto">
            <div className="min-w-[600px]">
              <div className="grid grid-cols-[minmax(0,1.5fr)_130px_92px_92px_116px] items-center gap-2 px-3.5 py-2 bg-zinc-900/80 border-b border-zinc-800/90 text-[10px] font-bold uppercase tracking-wider text-zinc-500">
                <span>Resource</span>
                <span>Fill Progress</span>
                <span className="text-right text-amber-300/90">Need to Cap</span>
                <span className="text-center">Cut-Off</span>
                <span className="text-right">Action</span>
              </div>

              <div className="divide-y divide-zinc-800/60">
                {displayedResources.map((res, idx) => (
                  <div
                    key={res.materialId}
                    className="grid grid-cols-[minmax(0,1.5fr)_130px_92px_92px_116px] items-center gap-2 px-3.5 py-2.5 text-xs hover:bg-zinc-900/60 transition-colors"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className={`px-1.5 py-0.5 rounded text-[10px] font-bold shrink-0 tabular-nums ${
                          idx < 3
                            ? 'bg-amber-500/20 text-amber-200 border border-amber-500/35'
                            : 'bg-zinc-900 text-zinc-500 border border-zinc-800'
                        }`}
                      >
                        #{idx + 1}
                      </span>
                      <div className="min-w-0">
                        <div className="font-semibold text-zinc-100 truncate">{res.name}</div>
                        <div className="text-[10px] text-zinc-500">{res.category}</div>
                      </div>
                    </div>

                    <div className="space-y-1 tabular-nums">
                      <div className="h-1.5 w-full rounded-full bg-zinc-900 overflow-hidden">
                        <div
                          className={`h-full ${
                            res.fillPct < 25
                              ? 'bg-red-500'
                              : res.fillPct < 60
                              ? 'bg-amber-400'
                              : 'bg-emerald-400'
                          }`}
                          style={{ width: `${res.fillPct}%` }}
                        />
                      </div>
                      <div className="text-[10px] text-zinc-400">
                        <strong className="text-zinc-200">{res.currentStock}</strong> /{' '}
                        {res.cutoffTarget} ({res.fillPct}%)
                      </div>
                    </div>

                    <div className="text-right tabular-nums">
                      <span className="font-bold text-amber-300">
                        +{res.shortage.toLocaleString()}
                      </span>
                    </div>

                    <div className="flex justify-center tabular-nums">
                      {canEditStock ? (
                        <EditableNumberInput
                          value={res.cutoffTarget}
                          min={0}
                          onCommit={(val) => updateMaterialLowThreshold(res.materialId, val)}
                          title={`Edit cut-off for ${res.name}`}
                          className="w-16 py-0.5 px-1.5 rounded bg-zinc-900 border border-zinc-800 focus:border-amber-500 text-center text-xs font-bold text-zinc-200 focus:outline-none"
                        />
                      ) : (
                        <span className="font-semibold text-zinc-400">{res.cutoffTarget}</span>
                      )}
                    </div>

                    <div className="flex justify-end gap-1">
                      {res.isSmeltableIngot && res.maxSmeltable > 0 && canEditStock ? (
                        <button
                          type="button"
                          onClick={() =>
                            onOpenSmeltBatch?.(
                              res.materialId,
                              res.plannedSmeltQty || Math.min(res.maxSmeltable, res.shortage)
                            )
                          }
                          className="px-2.5 py-1 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/45 text-amber-200 font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer transition-colors"
                        >
                          <Flame className="w-3 h-3" />
                          <span>Smelt</span>
                        </button>
                      ) : canLogSalesPurchases ? (
                        <button
                          type="button"
                          onClick={() => handleBuyResource(res)}
                          className="px-2.5 py-1 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/40 text-emerald-200 font-semibold text-[11px] inline-flex items-center gap-1 cursor-pointer transition-colors"
                        >
                          <PackagePlus className="w-3 h-3 text-emerald-400" />
                          <span>Buy</span>
                        </button>
                      ) : null}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
