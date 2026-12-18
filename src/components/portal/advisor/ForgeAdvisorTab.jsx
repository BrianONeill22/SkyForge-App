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

  const [activeSection, setActiveSection] = useState('ingots'); // 'ingots' | 'resources'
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
      {/* Calm Summary Header + 3 Priority Cards */}
      <div className="bg-[#16161a] border border-zinc-800/70 rounded-2xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-400 shrink-0">
              <Target className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-serif font-bold text-amber-100 leading-tight">
                Restock &amp; Smelt Advisor
              </h2>
              <p className="text-[11px] text-zinc-500 mt-0.5 tabular-nums">
                {report.totalIngotShortage.toLocaleString()} ingots short •{' '}
                {report.resourcesBelowCutoff.length} vault bins below target
              </p>
            </div>
          </div>

          {onGenerateParchment && report.resourcesBelowCutoff.length > 0 && (
            <button
              type="button"
              onClick={onGenerateParchment}
              className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-zinc-950 font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer transition-colors shrink-0"
            >
              <ScrollText className="w-3.5 h-3.5" />
              <span>Restock Parchment</span>
            </button>
          )}
        </div>

        {/* 3 Calm Summary Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {/* Card 1: Next Priority */}
          <div className="p-4 rounded-xl bg-[#121215] border border-zinc-800/60 flex flex-col justify-between gap-3">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-amber-400/90 flex items-center gap-1">
                  <Flame className="w-3 h-3" />
                  <span>Ready to Smelt</span>
                </span>
                {topSmeltStep && (
                  <span className="px-1.5 py-0.5 rounded-md bg-emerald-500/10 text-[10px] font-semibold text-emerald-300 tabular-nums">
                    +{topSmeltStep.plannedSmeltQty} bars
                  </span>
                )}
              </div>
              {topSmeltStep ? (
                <>
                  <div className="text-sm font-serif font-bold text-zinc-100">
                    {topSmeltStep.name}
                  </div>
                  <p className="text-[11px] text-zinc-400 leading-relaxed tabular-nums">
                    {topSmeltStep.currentStock} / {topSmeltStep.cutoffTarget} in vault •{' '}
                    <span className="text-emerald-300 font-medium">
                      +{topSmeltStep.plannedSmeltQty}
                    </span>{' '}
                    available from current ores
                  </p>
                </>
              ) : (
                <>
                  <div className="text-sm font-serif font-bold text-zinc-300">
                    {report.totalIngotShortage === 0 ? 'All Ingots Stocked' : 'Waiting on Ores'}
                  </div>
                  <p className="text-[11px] text-zinc-500">
                    {report.totalIngotShortage === 0
                      ? 'Every ingot has met its Vault target.'
                      : topBottleneck
                      ? `Need ${topBottleneck.name} to continue.`
                      : 'Restock ores & fuel to resume.'}
                  </p>
                </>
              )}
            </div>

            {!topSmeltStep && topBottleneck && canLogSalesPurchases ? (
              <button
                type="button"
                onClick={() => handleBuyBottleneck(topBottleneck)}
                className="w-full py-1.5 px-3 rounded-lg bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/30 text-emerald-200 font-semibold text-xs flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
              >
                <PackagePlus className="w-3.5 h-3.5 text-emerald-400" />
                <span>Buy {topBottleneck.name}</span>
              </button>
            ) : null}
          </div>

          {/* Card 2: Biggest Ingot Cut-Off Gap */}
          <div className="p-4 rounded-xl bg-[#121215] border border-zinc-800/60 flex flex-col justify-between gap-3">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-sky-400/90 flex items-center gap-1">
                  <Target className="w-3 h-3" />
                  <span>Biggest Ingot Gap</span>
                </span>
                {largestIngotGap && (
                  <span className="text-[10px] font-semibold text-amber-300 tabular-nums">
                    -{largestIngotGap.shortage} short
                  </span>
                )}
              </div>
              {largestIngotGap ? (
                <>
                  <div className="text-sm font-serif font-bold text-zinc-100">
                    {largestIngotGap.name}
                  </div>
                  <p className="text-[11px] text-zinc-400 tabular-nums">
                    {largestIngotGap.currentStock} / {largestIngotGap.cutoffTarget} (
                    {largestIngotGap.fillPct}% full)
                  </p>
                </>
              ) : (
                <>
                  <div className="text-sm font-serif font-bold text-emerald-300">
                    All Targets Met
                  </div>
                  <p className="text-[11px] text-zinc-500">No ingots below target.</p>
                </>
              )}
            </div>

            {largestIngotGap && (
              <div className="space-y-1">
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
                      ? `+${largestIngotGap.plannedSmeltQty} ready`
                      : `Need ${largestIngotGap.bottleneck?.name || 'ore/fuel'}`}
                  </span>
                  <span>Target {largestIngotGap.cutoffTarget}</span>
                </div>
              </div>
            )}
          </div>

          {/* Card 3: Biggest Ore / Fuel Shortage Blocking Ingots */}
          <div className="p-4 rounded-xl bg-[#121215] border border-zinc-800/60 flex flex-col justify-between gap-3">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-rose-400/90 flex items-center gap-1">
                  <AlertTriangle className="w-3 h-3" />
                  <span>Top Bottleneck</span>
                </span>
                {topBottleneck && (
                  <span className="text-[10px] font-medium text-zinc-500 tabular-nums">
                    Have {topBottleneck.have}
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
                    for{' '}
                    <span className="text-zinc-200">
                      {topBottleneck.blocksIngots
                        .slice(0, 2)
                        .map((b) => b.ingotName.replace(/\s+Ingot$/i, ''))
                        .join(' & ')}
                    </span>
                  </p>
                </>
              ) : (
                <>
                  <div className="text-sm font-serif font-bold text-emerald-300">
                    Ores &amp; Fuel Covered
                  </div>
                  <p className="text-[11px] text-zinc-500">
                    Enough raw supplies to cover all ingot targets.
                  </p>
                </>
              )}
            </div>

            {topBottleneck && canLogSalesPurchases ? (
              <button
                type="button"
                onClick={() => handleBuyBottleneck(topBottleneck)}
                className="w-full py-1.5 px-3 rounded-lg bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/30 text-emerald-200 font-semibold text-xs flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
              >
                <PackagePlus className="w-3.5 h-3.5 text-emerald-400" />
                <span>
                  Buy +{topBottleneck.totalShortageForIngots.toLocaleString()} {topBottleneck.name}
                </span>
              </button>
            ) : (
              <div className="text-[11px] text-emerald-400/70">No ore or fuel bottlenecks.</div>
            )}
          </div>
        </div>
      </div>

      {/* Unified Tabbed Queue: Ingot Queue vs Low Vault Resources */}
      <section className="bg-[#16161a] border border-zinc-800/70 rounded-2xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-800/60 pb-3.5">
          <div className="inline-flex p-1 rounded-xl bg-zinc-950/90 border border-zinc-800/80 text-xs">
            <button
              type="button"
              onClick={() => setActiveSection('ingots')}
              className={`px-3 py-1.5 rounded-lg font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                activeSection === 'ingots'
                  ? 'bg-amber-500 text-zinc-950'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <Flame className="w-3.5 h-3.5" />
              <span>Ingot Queue ({report.ingotsByCutoffPriority.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveSection('resources')}
              className={`px-3 py-1.5 rounded-lg font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                activeSection === 'resources'
                  ? 'bg-amber-500 text-zinc-950'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              <span>Low Vault Resources ({report.resourcesBelowCutoff.length})</span>
            </button>
          </div>

          {activeSection === 'ingots' ? (
            <div className="flex flex-wrap items-center gap-1.5 text-xs">
              {[
                { id: 'smelt_plan', label: `Ready (${report.smeltPlan.length})` },
                { id: 'blocked', label: `Need Ore (${report.blockedIngots.length})` },
                { id: 'all_ingots', label: `All (${report.ingotsByCutoffPriority.length})` }
              ].map((pill) => (
                <button
                  key={pill.id}
                  type="button"
                  onClick={() => setIngotView(pill.id)}
                  className={`px-2.5 py-1 rounded-lg font-medium cursor-pointer transition-colors ${
                    ingotView === pill.id
                      ? 'bg-amber-500/15 text-amber-200 border border-amber-500/40'
                      : 'text-zinc-400 border border-transparent hover:text-zinc-200 hover:bg-zinc-900/60'
                  }`}
                >
                  {pill.label}
                </button>
              ))}
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-1.5 text-xs">
              {resourceCategories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setResourceCatFilter(cat)}
                  className={`px-2.5 py-1 rounded-lg font-medium cursor-pointer transition-colors ${
                    resourceCatFilter === cat
                      ? 'bg-amber-500/15 text-amber-200 border border-amber-500/40'
                      : 'text-zinc-400 border border-transparent hover:text-zinc-200 hover:bg-zinc-900/60'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          )}
        </div>

        {activeSection === 'ingots' ? (
          displayedIngots.length === 0 ? (
            <div className="py-10 text-center border border-dashed border-zinc-800/80 rounded-xl space-y-2">
              <CheckCircle2 className="w-6 h-6 text-emerald-400/70 mx-auto" />
              <p className="text-xs font-semibold text-zinc-200">
                {ingotView === 'smelt_plan'
                  ? report.totalIngotShortage === 0
                    ? 'All smeltable ingots have reached their targets.'
                    : 'No ores & fuel currently available for remaining shortages.'
                  : ingotView === 'blocked'
                  ? 'No ingots below target are blocked on ore or fuel.'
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

                return (
                  <div
                    key={ing.id}
                    className={`px-4 py-3.5 rounded-xl border transition-colors space-y-2.5 ${
                      isStepOne
                        ? 'bg-amber-500/[0.04] border-amber-500/35'
                        : 'bg-[#121215] border-zinc-800/60 hover:border-zinc-700/80'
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
          )
        ) : displayedResources.length === 0 ? (
          <div className="py-10 text-center border border-dashed border-zinc-800/80 rounded-xl space-y-2">
            <CheckCircle2 className="w-6 h-6 text-emerald-400/70 mx-auto" />
            <p className="text-xs font-semibold text-zinc-200">
              Every resource in this category is at or above its target.
            </p>
          </div>
        ) : (
          <div className="rounded-xl border border-zinc-800/60 bg-[#121215] overflow-x-auto">
            <div className="min-w-[600px]">
              <div className="grid grid-cols-[minmax(0,1.5fr)_130px_92px_92px_116px] items-center gap-2 px-4 py-2.5 bg-zinc-900/45 border-b border-zinc-800/60 text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
                <span>Resource</span>
                <span>Fill Progress</span>
                <span className="text-right text-amber-300/90">Need to Cap</span>
                <span className="text-center">Target</span>
                <span className="text-right">Action</span>
              </div>

              <div className="divide-y divide-zinc-800/40">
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
                      {canLogSalesPurchases ? (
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
