import React, { useState, useMemo, useEffect } from 'react';
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  CheckCircle2,
  Compass,
  Copy,
  Flame,
  Layers,
  MoreHorizontal,
  PackagePlus,
  ScrollText,
  SlidersHorizontal
} from 'lucide-react';
import {
  useForgeAuth,
  useForgeLedgerContext,
  useForgeToast
} from '../../../context/ForgeContext';
import { buildSalesResourceForecast } from '../../../utils/forecasting';
import { getLocalDateString } from '../../../utils/formatters';
import {
  isOpenBountyMaterial,
  isSpecialTierMaterial,
  isRoutineLowStock,
  getSuggestedRestockQty,
  RARE_MATERIALS_CALLOUT_TEXT
} from '../../../utils/rareMaterials';
import ActionMenu from '../../common/ActionMenu';

function fmtRate(val) {
  if (!val || val <= 0) return '0';
  if (val >= 100) return Math.round(val).toLocaleString();
  const rounded = Math.round(val * 10) / 10;
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
}

function fmtGold(val) {
  const num = Number(val) || 0;
  if (Math.abs(num) >= 10000) return `${(num / 1000).toFixed(1)}k g`;
  return `${Math.round(num).toLocaleString()}g`;
}

function fmtRunway(days) {
  if (!Number.isFinite(days)) return '∞';
  if (days <= 0) return 'Out';
  if (days < 1) return '<1d';
  if (days > 99) return '99+d';
  return `${days.toFixed(1)}d`;
}

export default function VaultHealthPanel({
  onOpenRestockPurchase,
  onOpenSmeltBatch,
  onGenerateParchment
}) {
  const {
    materials,
    materialCategories,
    resolvedMaterials,
    smeltableVaultIngots,
    materialMap,
    materialTrendHistory,
    enrichedCatalog,
    catalogItems,
    sales,
    orders,
    supplyRecords,
    recordStockSnapshot,
    addBulkSupplyRecords
  } = useForgeLedgerContext();
  const { canLogSalesPurchases, canManageOrders, canEditStock } = useForgeAuth();
  const { showToast } = useForgeToast();

  // Forecast controls (essentials visible; advanced tucked in Tune drawer)
  const [horizonDays, setHorizonDays] = useState(7); // 3 | 7 | 14 | 30
  const [expandSmeltedToRaw, setExpandSmeltedToRaw] = useState(false);
  const [showTuneDrawer, setShowTuneDrawer] = useState(false);
  const [lookbackDays, setLookbackDays] = useState(14); // 7 | 14 | 30 | 0 (All)
  const [averageBasis, setAverageBasis] = useState('span'); // 'span' | 'active'
  const [safetyBufferPct, setSafetyBufferPct] = useState(0); // 0 | 15 | 25
  const [includePendingOrders, setIncludePendingOrders] = useState(true);
  const [subtractIncomingDeliveries, setSubtractIncomingDeliveries] = useState(true);
  const [runwayFilter, setRunwayFilter] = useState('all'); // 'all' | 'shortfall'

  // Trend chart state
  const [scope, setScope] = useState('ALL'); // 'ALL' | 'CAT:<cat>' | 'MAT:<id>'
  const [metric, setMetric] = useState('units'); // 'units' | 'value'
  const [rangeLimit, setRangeLimit] = useState(14); // 7 | 14 | 30
  const [insightTab, setInsightTab] = useState('groups'); // 'groups' | 'movers'
  const [hoveredIdx, setHoveredIdx] = useState(null);

  useEffect(() => {
    if (scope.startsWith('MAT:')) {
      const id = scope.slice(4);
      if (!resolvedMaterials.some((m) => m.id === id)) setScope('ALL');
    } else if (scope.startsWith('CAT:')) {
      const cat = scope.slice(4);
      if (!materialCategories.includes(cat)) setScope('ALL');
    }
  }, [scope, resolvedMaterials, materialCategories]);

  const maxSmeltableByMatId = useMemo(() => {
    const map = {};
    (smeltableVaultIngots || []).forEach((ing) => {
      const reqs = ing.smeltRecipe || [];
      if (reqs.length === 0) {
        map[ing.id] = 0;
        return;
      }
      const possible = reqs.reduce((minBars, req) => {
        const avail = Number(materialMap[req.materialId]?.stock) || 0;
        return Math.min(minBars, req.qty > 0 ? Math.floor(avail / req.qty) : 0);
      }, Infinity);
      map[ing.id] = Number.isFinite(possible) ? possible : 0;
    });
    return map;
  }, [smeltableVaultIngots, materialMap]);

  const forecast = useMemo(
    () =>
      buildSalesResourceForecast({
        sales,
        enrichedCatalog,
        catalogItems,
        resolvedMaterials,
        orders,
        supplyRecords,
        lookbackDays,
        horizonDays,
        averageBasis,
        safetyBufferPct,
        expandSmeltedToRaw,
        includePendingOrders,
        subtractIncomingDeliveries
      }),
    [
      sales,
      enrichedCatalog,
      catalogItems,
      resolvedMaterials,
      orders,
      supplyRecords,
      lookbackDays,
      horizonDays,
      averageBasis,
      safetyBufferPct,
      expandSmeltedToRaw,
      includePendingOrders,
      subtractIncomingDeliveries
    ]
  );

  const { summary, resourceForecast } = forecast;

  const routineResourceForecast = useMemo(
    () =>
      resourceForecast.filter(
        (r) => !isSpecialTierMaterial(r.material) && !isSpecialTierMaterial(r.matId)
      ),
    [resourceForecast]
  );

  const shortfallItems = useMemo(
    () => routineResourceForecast.filter((r) => r.shortfall > 0),
    [routineResourceForecast]
  );

  const routineShortfallTotals = useMemo(() => {
    const units = shortfallItems.reduce((s, r) => s + r.shortfall, 0);
    const estCost = shortfallItems.reduce((s, r) => s + (r.estimatedRestockCost || 0), 0);
    const bottleneck =
      routineResourceForecast
        .filter((r) => r.avgPerDay > 0)
        .sort((a, b) => a.daysOfCover - b.daysOfCover)[0] || null;
    return { count: shortfallItems.length, units, estCost, bottleneck };
  }, [shortfallItems, routineResourceForecast]);

  // Sort runway meter rows by shortest days-of-cover first so most urgent is always on top
  const runwayRows = useMemo(() => {
    const base =
      runwayFilter === 'shortfall'
        ? shortfallItems
        : routineResourceForecast;
    return [...base].sort((a, b) => {
      const rank = { critical: 0, short: 1, ok: 2 };
      if (rank[a.urgency] !== rank[b.urgency]) return rank[a.urgency] - rank[b.urgency];
      if (a.daysOfCover !== b.daysOfCover) return a.daysOfCover - b.daysOfCover;
      return b.shortfall - a.shortfall;
    });
  }, [routineResourceForecast, shortfallItems, runwayFilter]);

  // Fallback threshold health when no sales have been logged yet (ignores rare & open-bounty materials)
  const thresholdHealthRows = useMemo(() => {
    return resolvedMaterials
      .filter((m) => !isSpecialTierMaterial(m) && Number(m.lowThreshold ?? 5) > 0)
      .map((m) => {
        const stock = Number(m.stock) || 0;
        const threshold = Math.max(1, Number(m.lowThreshold ?? 5));
        const ratio = stock / threshold;
        const deficit = getSuggestedRestockQty(m);
        return { mat: m, stock, threshold, ratio, deficit, isLow: stock < threshold };
      })
      .sort((a, b) => a.ratio - b.ratio || a.stock - b.stock)
      .slice(0, 12);
  }, [resolvedMaterials]);

  const vaultTotals = useMemo(() => {
    const units = resolvedMaterials.reduce((s, m) => s + (Number(m.stock) || 0), 0);
    const goldValue = resolvedMaterials.reduce(
      (s, m) => s + (Number(m.stock) || 0) * (Number(m.buyPrice) || 0),
      0
    );
    const lowCount = resolvedMaterials.filter((m) => isRoutineLowStock(m)).length;
    return { units, goldValue, lowCount };
  }, [resolvedMaterials]);

  const hasCustomTuning =
    expandSmeltedToRaw ||
    lookbackDays !== 14 ||
    averageBasis !== 'span' ||
    safetyBufferPct !== 0 ||
    !includePendingOrders ||
    !subtractIncomingDeliveries;

  const handleBuyAllShortfalls = () => {
    if (!onOpenRestockPurchase || shortfallItems.length === 0) return;
    onOpenRestockPurchase(
      shortfallItems.map((r) => ({ matId: r.matId, qty: r.shortfall })),
      {
        title: `Restock ${horizonDays}-Day Shortfalls`,
        subtitle: `Pre-filled with ${shortfallItems.length} resource${
          shortfallItems.length === 1 ? '' : 's'
        } needed for the next ${horizonDays} days.`
      }
    );
  };

  const handleOrderAllDeliveries = () => {
    if (shortfallItems.length === 0) return;
    addBulkSupplyRecords(
      shortfallItems.map((r) => ({
        materialId: r.matId,
        qty: r.shortfall,
        totalCost: r.estimatedRestockCost
      })),
      { supplierName: 'Restock Caravan', status: 'pending' }
    );
  };

  const handleCopyRestockList = async () => {
    const targets = shortfallItems;
    const lookbackLabel = lookbackDays === 0 ? 'All history' : `${lookbackDays}D`;
    const modeLabel = expandSmeltedToRaw ? 'Raw Ore & Fuel' : 'Direct Parts';

    const lines = [
      `The Skyforge — ${horizonDays}-Day Resource Forecast (${lookbackLabel} pace • ${modeLabel})`,
      `Avg Pace: ${fmtRate(summary.avgUnitsPerDay)} wares/day (${fmtGold(summary.avgRevenuePerDay)}/day)`
    ];

    if (targets.length === 0) {
      lines.push('Vault is fully stocked for the predicted demand!');
    } else {
      lines.push('');
      lines.push('Needed to Restock:');
      targets.forEach((r) => {
        const costPart = r.estimatedRestockCost > 0 ? `, ~${fmtGold(r.estimatedRestockCost)}` : '';
        lines.push(
          `• ${r.material.name}: need ${r.totalRequired} (in vault ${r.currentStock} → get ${r.shortfall}${costPart})`
        );
      });
      if (routineShortfallTotals.estCost > 0) {
        lines.push('');
        lines.push(`Estimated Restock Total: ~${fmtGold(routineShortfallTotals.estCost)}`);
      }
    }

    const openBountyList = resolvedMaterials.filter((m) => isOpenBountyMaterial(m));
    if (openBountyList.length > 0) {
      lines.push('');
      lines.push('Open Bounty (Buying Any Quantity):');
      openBountyList.forEach((m) => {
        const pay = Number(m.buyPrice) > 0 ? `${m.buyPrice}g/ea` : 'Ask at Forge';
        lines.push(`• ${m.name}: Any qty (${pay})`);
      });
    }

    lines.push('');
    lines.push(`Note — Rare Materials: ${RARE_MATERIALS_CALLOUT_TEXT}`);

    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      showToast('Copied restock list to clipboard!');
    } catch {
      showToast('Could not access clipboard.', 'error');
    }
  };

  // --- Trend Chart Data ---
  const scopedMaterials = useMemo(() => {
    if (scope === 'ALL') return resolvedMaterials;
    if (scope.startsWith('CAT:')) {
      const cat = scope.slice(4);
      return resolvedMaterials.filter((m) => m.category === cat);
    }
    if (scope.startsWith('MAT:')) {
      const id = scope.slice(4);
      return resolvedMaterials.filter((m) => m.id === id);
    }
    return resolvedMaterials;
  }, [scope, resolvedMaterials]);

  const selectedSingleMat = scope.startsWith('MAT:') ? scopedMaterials[0] || null : null;

  const points = useMemo(() => {
    const computeSnapshotMetrics = (byMat) => {
      let units = 0;
      let goldValue = 0;
      scopedMaterials.forEach((m) => {
        const st = Number(byMat?.[m.id]) || 0;
        units += st;
        goldValue += st * (Number(m.buyPrice) || 0);
      });
      return { units, goldValue };
    };

    const list = materialTrendHistory.map((snap) => {
      const { units, goldValue } = computeSnapshotMetrics(snap.byMaterial || {});
      return {
        date: snap.date,
        units,
        goldValue,
        value: metric === 'value' ? goldValue : units
      };
    });

    const todayStr = getLocalDateString(0);
    const liveUnits = scopedMaterials.reduce((s, m) => s + (Number(m.stock) || 0), 0);
    const liveGold = scopedMaterials.reduce(
      (s, m) => s + (Number(m.stock) || 0) * (Number(m.buyPrice) || 0),
      0
    );
    const livePoint = {
      date: todayStr,
      units: liveUnits,
      goldValue: liveGold,
      value: metric === 'value' ? liveGold : liveUnits
    };

    if (list.length === 0 || list[list.length - 1].date !== todayStr) {
      list.push(livePoint);
    } else {
      list[list.length - 1] = livePoint;
    }

    if (rangeLimit > 0 && list.length > rangeLimit) {
      return list.slice(-rangeLimit);
    }
    return list;
  }, [materialTrendHistory, scopedMaterials, metric, rangeLimit]);

  const trendStats = useMemo(() => {
    const first = points[0] || { value: 0 };
    const last = points[points.length - 1] || { value: 0 };
    const diff = last.value - first.value;
    const pctChange = first.value > 0 ? Math.round((diff / first.value) * 100) : 0;
    const peak = Math.max(0, ...points.map((p) => p.value));
    const avg = Math.round(points.reduce((s, p) => s + p.value, 0) / Math.max(1, points.length));
    return { diff, pctChange, peak, avg };
  }, [points]);

  const categoryBreakdown = useMemo(() => {
    const totalAllUnits = Math.max(
      1,
      resolvedMaterials.reduce((s, m) => s + (Number(m.stock) || 0), 0)
    );
    const totalAllGold = Math.max(
      1,
      resolvedMaterials.reduce(
        (s, m) => s + (Number(m.stock) || 0) * (Number(m.buyPrice) || 0),
        0
      )
    );

    return materialCategories
      .map((cat) => {
        const items = resolvedMaterials.filter((m) => m.category === cat);
        const units = items.reduce((s, m) => s + (Number(m.stock) || 0), 0);
        const goldValue = items.reduce(
          (s, m) => s + (Number(m.stock) || 0) * (Number(m.buyPrice) || 0),
          0
        );
        const lowCount = items.filter((m) => isRoutineLowStock(m)).length;
        const sharePct =
          metric === 'value'
            ? Math.round((goldValue / totalAllGold) * 100)
            : Math.round((units / totalAllUnits) * 100);
        return { cat, units, goldValue, lowCount, count: items.length, sharePct };
      })
      .filter((c) => c.count > 0)
      .sort((a, b) => (metric === 'value' ? b.goldValue - a.goldValue : b.units - a.units));
  }, [materialCategories, resolvedMaterials, metric]);

  const movers = useMemo(() => {
    const windowSnaps =
      rangeLimit > 0 && materialTrendHistory.length > rangeLimit
        ? materialTrendHistory.slice(-rangeLimit)
        : materialTrendHistory;
    const baseline = windowSnaps[0]?.byMaterial || {};

    const deltas = scopedMaterials
      .map((m) => {
        const current = Number(m.stock) || 0;
        const start = Number(baseline[m.id] ?? current);
        const delta = current - start;
        return { mat: m, delta };
      })
      .filter((d) => d.delta !== 0);

    const drained = [...deltas]
      .filter((d) => d.delta < 0)
      .sort((a, b) => a.delta - b.delta)
      .slice(0, 5);
    const gained = [...deltas]
      .filter((d) => d.delta > 0)
      .sort((a, b) => b.delta - a.delta)
      .slice(0, 5);

    return { drained, gained, hasAny: drained.length > 0 || gained.length > 0 };
  }, [materialTrendHistory, rangeLimit, scopedMaterials]);

  // SVG Geometry
  const lowThresholdVal =
    selectedSingleMat && metric === 'units'
      ? Number(selectedSingleMat.lowThreshold ?? 5)
      : null;

  const yMax = Math.max(10, trendStats.peak, lowThresholdVal || 0);
  const w = 640;
  const h = 152;
  const padLeft = 42;
  const padRight = 16;
  const padTop = 18;
  const padBottom = 24;
  const plotW = w - padLeft - padRight;
  const plotH = h - padTop - padBottom;

  const coords = points.map((p, idx) => {
    const x =
      points.length === 1
        ? padLeft + plotW / 2
        : padLeft + (idx / (points.length - 1)) * plotW;
    const y = padTop + plotH - (p.value / yMax) * plotH;
    const prevVal = idx > 0 ? points[idx - 1].value : p.value;
    return { ...p, x, y, delta: p.value - prevVal };
  });

  const linePoints = coords.map((c) => `${c.x},${c.y}`).join(' ');
  const areaPath =
    coords.length > 1
      ? `M ${coords[0].x},${padTop + plotH} L ${coords.map((c) => `${c.x},${c.y}`).join(' L ')} L ${
          coords[coords.length - 1].x
        },${padTop + plotH} Z`
      : '';

  const avgY =
    coords.length > 1 ? padTop + plotH - (trendStats.avg / yMax) * plotH : null;
  const thresholdY =
    lowThresholdVal !== null ? padTop + plotH - (lowThresholdVal / yMax) * plotH : null;

  const strokeColor =
    trendStats.diff < 0 ? '#f87171' : trendStats.diff > 0 ? '#34d399' : '#fbbf24';
  const hoveredPt = hoveredIdx !== null ? coords[hoveredIdx] : null;
  const yTicks = [yMax, Math.round(yMax / 2), 0];

  const scopeLabel =
    scope === 'ALL'
      ? 'All Vault Resources'
      : scope.startsWith('CAT:')
      ? `${scope.slice(4)} (Group)`
      : materialMap[scope.slice(4)]?.name || 'Material';

  return (
    <div className="space-y-4">
      {/* Unified 4-Card Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 tabular-nums">
        <div className="bg-[#18181b] border border-zinc-800/90 rounded-xl p-3.5">
          <div className="text-[11px] text-zinc-400">Vault Gold Value</div>
          <div className="text-lg sm:text-xl font-serif font-bold text-amber-300 mt-1">
            {fmtGold(vaultTotals.goldValue)}
          </div>
          <div className="text-[11px] text-zinc-500 mt-0.5">
            {vaultTotals.units.toLocaleString()} units across {resolvedMaterials.length} items
          </div>
        </div>

        <div className="bg-[#18181b] border border-zinc-800/90 rounded-xl p-3.5">
          <div className="text-[11px] text-zinc-400">Tightest Runway</div>
          {routineShortfallTotals.bottleneck ? (
            <>
              <div className="text-lg sm:text-xl font-serif font-bold text-zinc-100 mt-1 truncate">
                {routineShortfallTotals.bottleneck.material.name}
              </div>
              <div
                className={`text-[11px] font-semibold mt-0.5 ${
                  routineShortfallTotals.bottleneck.daysOfCover < 2
                    ? 'text-red-400'
                    : routineShortfallTotals.bottleneck.daysOfCover < horizonDays
                    ? 'text-amber-300'
                    : 'text-emerald-400'
                }`}
              >
                {fmtRunway(routineShortfallTotals.bottleneck.daysOfCover)} cover (
                {routineShortfallTotals.bottleneck.currentStock} in vault)
              </div>
            </>
          ) : (
            <>
              <div className="text-lg sm:text-xl font-serif font-bold text-zinc-200 mt-1">
                {vaultTotals.lowCount} low
              </div>
              <div className="text-[11px] text-zinc-500 mt-0.5">
                Log sales to track burn runway
              </div>
            </>
          )}
        </div>

        <div className="bg-[#18181b] border border-zinc-800/90 rounded-xl p-3.5">
          <div className="text-[11px] text-zinc-400">{horizonDays}-Day Restock Need</div>
          <div
            className={`text-lg sm:text-xl font-serif font-bold mt-1 ${
              routineShortfallTotals.count > 0 ? 'text-amber-300' : 'text-emerald-400'
            }`}
          >
            {routineShortfallTotals.count > 0
              ? `${routineShortfallTotals.count} resources`
              : 'All Covered'}
          </div>
          <div className="text-[11px] text-zinc-500 mt-0.5">
            {routineShortfallTotals.count > 0
              ? `Est. ~${fmtGold(routineShortfallTotals.estCost)} (${routineShortfallTotals.units} units)`
              : `Vault covers next ${horizonDays} days`}
          </div>
        </div>

        <div className="bg-[#18181b] border border-zinc-800/90 rounded-xl p-3.5">
          <div className="text-[11px] text-zinc-400">Daily Forge Pace</div>
          <div className="text-lg sm:text-xl font-serif font-bold text-zinc-100 mt-1">
            {fmtRate(summary.avgUnitsPerDay)} wares/d
          </div>
          <div className="text-[11px] text-emerald-400/90 mt-0.5">
            {summary.totalSalesEntries > 0
              ? `${fmtGold(summary.avgRevenuePerDay)}/day rev`
              : 'No recent sales yet'}
          </div>
        </div>
      </div>

      {/* Section 1: Visual Runway & Restock Radar ("When to Worry") */}
      <div className="bg-[#18181b] border border-zinc-800/90 rounded-xl p-4 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div>
            <h3 className="text-sm font-serif font-bold text-zinc-100">
              Resource Runway &amp; Restock Radar
            </h3>
            <p className="text-[11px] text-zinc-400">
              {routineResourceForecast.length > 0
                ? 'Sorted by shortest days of cover first (rare Ebony, Stalhrim & Dragon Scales excluded). Click any resource to inspect its trend.'
                : 'Showing threshold health (excluding rare Ebony, Stalhrim & Dragon Scales) until sales establish a burn rate.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {/* Horizon Pill */}
            <div className="inline-flex p-0.5 rounded-lg bg-zinc-950 border border-zinc-800 text-[11px]">
              {[3, 7, 14, 30].map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setHorizonDays(d)}
                  className={`px-2 py-1 rounded font-semibold cursor-pointer transition-colors ${
                    horizonDays === d
                      ? 'bg-amber-500 text-zinc-950'
                      : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  {d}D
                </button>
              ))}
            </div>

            {/* Primary Bulk Buy Action */}
            {shortfallItems.length > 0 && canLogSalesPurchases && onOpenRestockPurchase && (
              <button
                type="button"
                onClick={handleBuyAllShortfalls}
                className="px-2.5 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-bold text-[11px] flex items-center gap-1 cursor-pointer transition-colors"
              >
                <PackagePlus className="w-3 h-3" />
                <span>Buy All ({shortfallItems.length})</span>
              </button>
            )}

            {/* Consolidated Actions Menu (Deliveries, Copy List, Parchment) */}
            {(shortfallItems.length > 0 || routineResourceForecast.length > 0) && (
              <ActionMenu
                label="Actions"
                icon={MoreHorizontal}
                items={[
                  shortfallItems.length > 0 && canManageOrders
                    ? {
                        id: 'order-deliveries',
                        label: `Order Caravan Deliveries (${shortfallItems.length})`,
                        description: 'Add pending delivery entries for all shortfalls',
                        icon: Compass,
                        iconClassName: 'text-sky-400',
                        onClick: handleOrderAllDeliveries
                      }
                    : null,
                  routineResourceForecast.length > 0
                    ? {
                        id: 'copy-list',
                        label: 'Copy Text Restock List',
                        description: 'Copy needed quantities & gold estimates to clipboard',
                        icon: Copy,
                        onClick: handleCopyRestockList
                      }
                    : null,
                  routineResourceForecast.length > 0 && onGenerateParchment
                    ? {
                        id: 'share-parchment',
                        label: 'Generate Forecast Parchment',
                        description: 'Create & copy a shareable parchment image',
                        icon: ScrollText,
                        onClick: () =>
                          onGenerateParchment({
                            sourceMode: 'forecast',
                            expandSmeltedToRaw,
                            horizonDays,
                            lookbackDays
                          })
                      }
                    : null
                ]}
              />
            )}

            {/* Tune Forecast Popover Toggle */}
            <button
              type="button"
              onClick={() => setShowTuneDrawer((prev) => !prev)}
              className={`px-2.5 py-1.5 rounded-lg border text-xs font-semibold flex items-center gap-1 cursor-pointer transition-colors ${
                showTuneDrawer || hasCustomTuning
                  ? 'bg-amber-500/15 border-amber-500/45 text-amber-200'
                  : 'bg-zinc-900 hover:bg-zinc-800 border-zinc-800 text-zinc-300'
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>Tune</span>
            </button>
          </div>
        </div>

        {/* Collapsible Advanced Tuning Strip */}
        {showTuneDrawer && (
          <div className="p-3 rounded-xl bg-zinc-950/85 border border-zinc-800 flex flex-wrap items-center gap-3 text-[11px]">
            <div className="flex items-center gap-1.5">
              <span className="text-zinc-500">Materials:</span>
              <div className="inline-flex p-0.5 rounded-md bg-zinc-900 border border-zinc-800">
                <button
                  type="button"
                  onClick={() => setExpandSmeltedToRaw(false)}
                  className={`px-2 py-0.5 rounded font-semibold cursor-pointer ${
                    !expandSmeltedToRaw
                      ? 'bg-amber-500 text-zinc-950'
                      : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  Direct Parts
                </button>
                <button
                  type="button"
                  onClick={() => setExpandSmeltedToRaw(true)}
                  className={`px-2 py-0.5 rounded font-semibold flex items-center gap-1 cursor-pointer ${
                    expandSmeltedToRaw
                      ? 'bg-amber-500 text-zinc-950'
                      : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  <Flame className="w-3 h-3" />
                  <span>Raw Ore &amp; Fuel</span>
                </button>
              </div>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="text-zinc-500">Sales History:</span>
              <div className="inline-flex p-0.5 rounded-md bg-zinc-900 border border-zinc-800">
                {[
                  { val: 7, label: '7D' },
                  { val: 14, label: '14D' },
                  { val: 30, label: '30D' },
                  { val: 0, label: 'All' }
                ].map((opt) => (
                  <button
                    key={opt.val}
                    type="button"
                    onClick={() => setLookbackDays(opt.val)}
                    className={`px-2 py-0.5 rounded font-semibold cursor-pointer ${
                      lookbackDays === opt.val
                        ? 'bg-zinc-800 text-amber-200'
                        : 'text-zinc-500 hover:text-zinc-200'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              <span className="text-zinc-500">Average By:</span>
              <div className="inline-flex p-0.5 rounded-md bg-zinc-900 border border-zinc-800">
                <button
                  type="button"
                  onClick={() => setAverageBasis('span')}
                  className={`px-2 py-0.5 rounded font-semibold cursor-pointer ${
                    averageBasis === 'span'
                      ? 'bg-amber-500 text-zinc-950'
                      : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  Calendar Days
                </button>
                <button
                  type="button"
                  onClick={() => setAverageBasis('active')}
                  className={`px-2 py-0.5 rounded font-semibold cursor-pointer ${
                    averageBasis === 'active'
                      ? 'bg-amber-500 text-zinc-950'
                      : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  Active Sale Days
                </button>
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              <span className="text-zinc-500">Safety Buffer:</span>
              <div className="inline-flex p-0.5 rounded-md bg-zinc-900 border border-zinc-800">
                {[0, 15, 25].map((pct) => (
                  <button
                    key={pct}
                    type="button"
                    onClick={() => setSafetyBufferPct(pct)}
                    className={`px-2 py-0.5 rounded font-semibold cursor-pointer ${
                      safetyBufferPct === pct
                        ? 'bg-zinc-800 text-amber-200'
                        : 'text-zinc-500 hover:text-zinc-200'
                    }`}
                  >
                    {pct === 0 ? 'None' : `+${pct}%`}
                  </button>
                ))}
              </div>
            </div>

            <label className="flex items-center gap-1.5 text-zinc-300 cursor-pointer">
              <input
                type="checkbox"
                checked={includePendingOrders}
                onChange={(e) => setIncludePendingOrders(e.target.checked)}
                className="accent-emerald-500"
              />
              <span>Include pending orders ({summary.pendingOrdersCount})</span>
            </label>

            <label className="flex items-center gap-1.5 text-zinc-300 cursor-pointer">
              <input
                type="checkbox"
                checked={subtractIncomingDeliveries}
                onChange={(e) => setSubtractIncomingDeliveries(e.target.checked)}
                className="accent-sky-500"
              />
              <span>Count incoming deliveries ({summary.pendingDeliveriesCount})</span>
            </label>
          </div>
        )}

        {/* Runway Filter Row (only when sales forecast data exists) */}
        {routineResourceForecast.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
            <div className="inline-flex p-0.5 rounded-lg bg-zinc-950 border border-zinc-800">
              <button
                type="button"
                onClick={() => setRunwayFilter('all')}
                className={`px-2.5 py-1 rounded font-semibold cursor-pointer ${
                  runwayFilter === 'all'
                    ? 'bg-zinc-800 text-amber-200'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                All Tracked ({routineResourceForecast.length})
              </button>
              <button
                type="button"
                onClick={() => setRunwayFilter('shortfall')}
                className={`px-2.5 py-1 rounded font-semibold cursor-pointer ${
                  runwayFilter === 'shortfall'
                    ? 'bg-amber-500/20 text-amber-200 border border-amber-500/40'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                Needs Restock ({routineShortfallTotals.count})
              </button>
            </div>

            <div className="flex items-center gap-3 text-[10px] text-zinc-500">
              <span className="flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-red-400" /> Critical (&lt;2d)
              </span>
              <span className="flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-amber-400" /> Short (&lt;{horizonDays}d)
              </span>
              <span className="flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-emerald-400" /> Covered
              </span>
            </div>
          </div>
        )}

        {/* Runway Meter List */}
        {routineResourceForecast.length > 0 ? (
          runwayRows.length === 0 ? (
            <div className="py-8 text-center text-xs text-zinc-400 border border-dashed border-zinc-800 rounded-xl flex flex-col items-center gap-1.5">
              <CheckCircle2 className="w-5 h-5 text-emerald-400" />
              <span>Vault is fully covered for the next {horizonDays} days!</span>
            </div>
          ) : (
            <div className="space-y-2 max-h-96 overflow-y-auto pr-1">
              {runwayRows.map((row) => {
                const isCritical = row.urgency === 'critical';
                const isShort = row.urgency === 'short';
                const effectiveStock =
                  row.currentStock +
                  (subtractIncomingDeliveries ? row.incomingDeliveryQty : 0);
                const coverPct =
                  row.totalRequired > 0
                    ? Math.min(100, Math.round((effectiveStock / row.totalRequired) * 100))
                    : 100;
                const isSelectedInTrend = scope === `MAT:${row.matId}`;

                return (
                  <div
                    key={row.matId}
                    className={`p-3 rounded-xl border transition-colors ${
                      isSelectedInTrend
                        ? 'bg-amber-500/[0.08] border-amber-500/50'
                        : isCritical
                        ? 'bg-red-950/20 border-red-500/30 hover:border-red-500/50'
                        : isShort
                        ? 'bg-amber-950/15 border-amber-500/25 hover:border-amber-500/45'
                        : 'bg-zinc-950/70 border-zinc-800/80 hover:border-zinc-700'
                    }`}
                  >
                    <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
                      {/* Left: Material + Top Drivers */}
                      <div className="md:col-span-4 min-w-0">
                        <button
                          type="button"
                          onClick={() =>
                            setScope(isSelectedInTrend ? 'ALL' : `MAT:${row.matId}`)
                          }
                          title="Click to plot this material in the trend chart below"
                          className="flex items-center gap-1.5 text-left group cursor-pointer max-w-full"
                        >
                          {isCritical ? (
                            <AlertTriangle className="w-3.5 h-3.5 text-red-400 shrink-0" />
                          ) : isShort ? (
                            <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                          ) : (
                            <span className="w-2 h-2 rounded-full bg-emerald-400 shrink-0 ml-0.5 mr-1" />
                          )}
                          <span className="text-xs font-bold text-zinc-100 group-hover:text-amber-200 truncate">
                            {row.material.name}
                          </span>
                        </button>
                        {row.topDrivers.length > 0 && (
                          <div className="text-[10px] text-zinc-500 truncate mt-0.5">
                            Used by:{' '}
                            {row.topDrivers.map((d) => `${d.name} (${d.pct}%)`).join(' • ')}
                          </div>
                        )}
                      </div>

                      {/* Middle: Visual Coverage / Runway Bar */}
                      <div className="md:col-span-4 space-y-1 tabular-nums">
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="text-zinc-400">
                            <strong className="text-zinc-200">{row.currentStock}</strong> in vault
                            {row.incomingDeliveryQty > 0 && (
                              <span className="text-sky-400 font-semibold">
                                {' '}
                                +{row.incomingDeliveryQty} in
                              </span>
                            )}{' '}
                            <span className="text-zinc-600">/</span> {row.totalRequired} needed
                          </span>
                          <span
                            className={`font-bold ${
                              isCritical
                                ? 'text-red-400'
                                : isShort
                                ? 'text-amber-300'
                                : 'text-emerald-400'
                            }`}
                          >
                            {fmtRunway(row.daysOfCover)}
                          </span>
                        </div>

                        <div className="h-2 rounded-full bg-zinc-900 overflow-hidden border border-zinc-800/80">
                          <div
                            style={{ width: `${Math.max(effectiveStock > 0 ? 4 : 0, coverPct)}%` }}
                            className={`h-full rounded-full transition-all ${
                              isCritical
                                ? 'bg-red-400'
                                : isShort
                                ? 'bg-amber-400'
                                : 'bg-emerald-400'
                            }`}
                          />
                        </div>

                        <div className="flex items-center justify-between text-[10px] text-zinc-500">
                          <span>Burn: {fmtRate(row.avgPerDay)}/day</span>
                          {row.pendingOrderNeed > 0 && (
                            <span className="text-emerald-400">
                              +{row.pendingOrderNeed} from orders
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Right: Action & Cost */}
                      <div className="md:col-span-4 flex items-center md:justify-end gap-1.5 flex-wrap tabular-nums">
                        {row.shortfall > 0 ? (
                          <>
                            <div className="text-right mr-1">
                              <span
                                className={`inline-block px-2 py-0.5 rounded text-[11px] font-bold ${
                                  isCritical
                                    ? 'bg-red-500/20 text-red-300 border border-red-500/40'
                                    : 'bg-amber-500/20 text-amber-200 border border-amber-500/40'
                                }`}
                              >
                                Get +{row.shortfall}
                              </span>
                              {row.estimatedRestockCost > 0 && (
                                <div className="text-[10px] text-zinc-400 mt-0.5">
                                  ~{fmtGold(row.estimatedRestockCost)}
                                </div>
                              )}
                            </div>

                            {canEditStock &&
                              onOpenSmeltBatch &&
                              (maxSmeltableByMatId[row.matId] || 0) > 0 && (
                                <button
                                  type="button"
                                  onClick={() => onOpenSmeltBatch(row.matId)}
                                  title={`Smelt up to ${maxSmeltableByMatId[row.matId]} from vault ore`}
                                  className="px-2 py-1 rounded-lg bg-amber-500/15 hover:bg-amber-500/30 border border-amber-500/40 text-[11px] font-semibold text-amber-300 cursor-pointer"
                                >
                                  Smelt
                                </button>
                              )}

                            {canLogSalesPurchases && onOpenRestockPurchase && (
                              <button
                                type="button"
                                onClick={() =>
                                  onOpenRestockPurchase(
                                    [{ matId: row.matId, qty: row.shortfall }],
                                    {
                                      title: `Restock ${row.material.name}`,
                                      subtitle: `Pre-filled with ${row.shortfall} units needed for the next ${horizonDays} days.`
                                    }
                                  )
                                }
                                className="px-2.5 py-1 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/30 border border-emerald-500/40 text-[11px] font-semibold text-emerald-300 cursor-pointer"
                              >
                                + Buy
                              </button>
                            )}
                          </>
                        ) : (
                          <span className="px-2 py-0.5 rounded-md bg-emerald-500/10 border border-emerald-500/30 text-[11px] font-semibold text-emerald-300">
                            Covered ({horizonDays}D)
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )
        ) : (
          /* Fallback Threshold Health Meter when no sales exist yet */
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
            {thresholdHealthRows.map(({ mat, stock, threshold, ratio, deficit, isLow }) => {
              const fillPct = Math.min(100, Math.round(ratio * 100));
              return (
                <div
                  key={mat.id}
                  className="p-2.5 rounded-xl bg-zinc-950/75 border border-zinc-800/80 flex items-center justify-between gap-3"
                >
                  <div className="flex-1 min-w-0 space-y-1">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <button
                        type="button"
                        onClick={() => setScope(`MAT:${mat.id}`)}
                        className="font-semibold text-zinc-100 hover:text-amber-200 truncate flex items-center gap-1.5 cursor-pointer"
                      >
                        {isLow && <AlertTriangle className="w-3 h-3 text-amber-400 shrink-0" />}
                        <span className="truncate">{mat.name}</span>
                      </button>
                      <span className="tabular-nums shrink-0 text-[11px]">
                        <strong className={isLow ? 'text-amber-300' : 'text-emerald-300'}>
                          {stock}
                        </strong>
                        <span className="text-zinc-500"> / min {threshold}</span>
                      </span>
                    </div>
                    <div className="h-1.5 rounded-full bg-zinc-900 overflow-hidden">
                      <div
                        style={{ width: `${Math.max(stock > 0 ? 4 : 0, fillPct)}%` }}
                        className={`h-full rounded-full ${
                          isLow ? 'bg-amber-400' : 'bg-emerald-400'
                        }`}
                      />
                    </div>
                  </div>

                  {isLow && canLogSalesPurchases && onOpenRestockPurchase && (
                    <button
                      type="button"
                      onClick={() =>
                        onOpenRestockPurchase([{ matId: mat.id, qty: Math.max(1, deficit) }], {
                          title: `Restock ${mat.name}`,
                          subtitle: `Top up ${mat.name} above its minimum threshold.`
                        })
                      }
                      className="px-2 py-1 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/30 border border-emerald-500/40 text-[11px] font-semibold text-emerald-300 shrink-0 cursor-pointer"
                    >
                      + Buy
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Section 2: Vault Stock & Value Trend + Group Breakdown / Movers */}
      <div className="bg-[#18181b] border border-zinc-800/90 rounded-xl p-4 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-sm font-serif font-bold text-zinc-100">
              Vault Stock &amp; Value Trend
            </h3>
            <span
              className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tabular-nums flex items-center gap-0.5 ${
                trendStats.diff < 0
                  ? 'bg-red-500/15 text-red-300 border border-red-500/40'
                  : trendStats.diff > 0
                  ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/40'
                  : 'bg-zinc-800 text-zinc-400'
              }`}
            >
              {trendStats.diff < 0 ? (
                <>
                  <ArrowDownRight className="w-3 h-3" />
                  {metric === 'value'
                    ? `-${fmtGold(Math.abs(trendStats.diff))}`
                    : Math.round(trendStats.diff).toLocaleString()}
                </>
              ) : trendStats.diff > 0 ? (
                <>
                  <ArrowUpRight className="w-3 h-3" />+
                  {metric === 'value'
                    ? fmtGold(trendStats.diff)
                    : Math.round(trendStats.diff).toLocaleString()}
                </>
              ) : (
                'Steady'
              )}
              {trendStats.pctChange !== 0
                ? ` (${trendStats.pctChange > 0 ? '+' : ''}${trendStats.pctChange}%)`
                : ''}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <select
              value={scope}
              onChange={(e) => {
                setScope(e.target.value);
                setHoveredIdx(null);
              }}
              className="px-2.5 py-1 rounded-lg bg-zinc-950 border border-zinc-800 text-xs text-zinc-200 focus:outline-none focus:border-amber-500/60"
            >
              <option value="ALL">All Vault Resources</option>
              <optgroup label="By Resource Group">
                {materialCategories.map((cat) => (
                  <option key={`CAT:${cat}`} value={`CAT:${cat}`}>
                    Group: {cat}
                  </option>
                ))}
              </optgroup>
              <optgroup label="Single Resource">
                {resolvedMaterials.map((m) => (
                  <option key={`MAT:${m.id}`} value={`MAT:${m.id}`}>
                    {m.name} ({m.stock})
                  </option>
                ))}
              </optgroup>
            </select>

            <div className="inline-flex p-0.5 rounded-lg bg-zinc-950 border border-zinc-800 text-[11px]">
              <button
                type="button"
                onClick={() => setMetric('units')}
                className={`px-2 py-0.5 rounded font-semibold cursor-pointer ${
                  metric === 'units'
                    ? 'bg-amber-500 text-zinc-950'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                Units
              </button>
              <button
                type="button"
                onClick={() => setMetric('value')}
                className={`px-2 py-0.5 rounded font-semibold cursor-pointer ${
                  metric === 'value'
                    ? 'bg-amber-500 text-zinc-950'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                Value (g)
              </button>
            </div>

            <div className="inline-flex p-0.5 rounded-lg bg-zinc-950 border border-zinc-800 text-[11px]">
              {[7, 14, 30].map((val) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => setRangeLimit(val)}
                  className={`px-2 py-0.5 rounded font-semibold cursor-pointer ${
                    rangeLimit === val
                      ? 'bg-zinc-800 text-amber-200'
                      : 'text-zinc-500 hover:text-zinc-200'
                  }`}
                >
                  {val}D
                </button>
              ))}
            </div>

            {canEditStock && (
              <button
                type="button"
                onClick={() => {
                  recordStockSnapshot(materials);
                  showToast('Logged today’s resource snapshot!');
                }}
                className="px-2.5 py-1 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-xs font-semibold text-amber-200 cursor-pointer"
              >
                Snapshot
              </button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-12 gap-3.5">
          {/* Left: Area Chart */}
          <div className="xl:col-span-7 bg-zinc-950/80 border border-zinc-800/80 rounded-xl p-3 flex flex-col justify-between gap-2">
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] tabular-nums min-h-[22px]">
              {hoveredPt ? (
                <>
                  <span className="font-semibold text-zinc-200">{hoveredPt.date}</span>
                  <div className="flex items-center gap-3">
                    <span className="font-bold text-zinc-100">{hoveredPt.units} units</span>
                    <span className="font-bold text-amber-300">
                      {fmtGold(hoveredPt.goldValue)}
                    </span>
                    {hoveredIdx > 0 && (
                      <span
                        className={
                          hoveredPt.delta < 0
                            ? 'text-red-400 font-semibold'
                            : hoveredPt.delta > 0
                            ? 'text-emerald-400 font-semibold'
                            : 'text-zinc-500'
                        }
                      >
                        {hoveredPt.delta > 0
                          ? `+${Math.round(hoveredPt.delta).toLocaleString()}`
                          : Math.round(hoveredPt.delta).toLocaleString()}
                        {metric === 'value' ? 'g' : ''} vs prior
                      </span>
                    )}
                  </div>
                </>
              ) : (
                <>
                  <span className="font-semibold text-zinc-300 truncate">{scopeLabel}</span>
                  <span className="text-zinc-500">
                    {points.length === 1
                      ? 'Snapshots log automatically as stock changes'
                      : `${points.length} daily snapshots • Hover points to inspect`}
                  </span>
                </>
              )}
            </div>

            <svg
              viewBox={`0 0 ${w} ${h}`}
              className="w-full h-36 overflow-visible"
              onMouseLeave={() => setHoveredIdx(null)}
            >
              <defs>
                <linearGradient id="skyforgeHealthTrendFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={strokeColor} stopOpacity="0.28" />
                  <stop offset="100%" stopColor={strokeColor} stopOpacity="0.02" />
                </linearGradient>
              </defs>

              {yTicks.map((tick) => {
                const y = padTop + plotH - (tick / yMax) * plotH;
                return (
                  <g key={tick}>
                    <line
                      x1={padLeft}
                      y1={y}
                      x2={w - padRight}
                      y2={y}
                      stroke="#27272a"
                      strokeDasharray="3 3"
                    />
                    <text
                      x={padLeft - 6}
                      y={y + 3}
                      textAnchor="end"
                      fill="#71717a"
                      fontSize="9"
                    >
                      {metric === 'value' && tick >= 1000
                        ? `${(tick / 1000).toFixed(1)}k`
                        : tick}
                    </text>
                  </g>
                );
              })}

              {avgY !== null && (
                <line
                  x1={padLeft}
                  y1={avgY}
                  x2={w - padRight}
                  y2={avgY}
                  stroke="#71717a"
                  strokeOpacity="0.45"
                  strokeWidth="1"
                  strokeDasharray="2 4"
                />
              )}

              {thresholdY !== null && (
                <g>
                  <line
                    x1={padLeft}
                    y1={thresholdY}
                    x2={w - padRight}
                    y2={thresholdY}
                    stroke="#f59e0b"
                    strokeOpacity="0.65"
                    strokeWidth="1.2"
                    strokeDasharray="5 4"
                  />
                  <text
                    x={w - padRight}
                    y={thresholdY - 4}
                    textAnchor="end"
                    fill="#fbbf24"
                    fontSize="8.5"
                    fontWeight="bold"
                  >
                    Low Alert ({lowThresholdVal})
                  </text>
                </g>
              )}

              {areaPath && <path d={areaPath} fill="url(#skyforgeHealthTrendFill)" />}
              {coords.length > 1 && (
                <polyline
                  fill="none"
                  stroke={strokeColor}
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  points={linePoints}
                />
              )}

              {coords.map((pt, idx) => {
                const isHovered = hoveredIdx === idx;
                const showDateLabel =
                  coords.length <= 10 ||
                  idx === 0 ||
                  idx === coords.length - 1 ||
                  idx % Math.ceil(coords.length / 7) === 0;

                return (
                  <g
                    key={pt.date}
                    onMouseEnter={() => setHoveredIdx(idx)}
                    className="cursor-pointer"
                  >
                    {isHovered && (
                      <line
                        x1={pt.x}
                        y1={padTop}
                        x2={pt.x}
                        y2={padTop + plotH}
                        stroke="#52525b"
                        strokeDasharray="2 2"
                      />
                    )}
                    <circle
                      cx={pt.x}
                      cy={pt.y}
                      r={isHovered ? 6 : 4}
                      fill={strokeColor}
                      stroke="#18181b"
                      strokeWidth="2"
                    />
                    <circle cx={pt.x} cy={pt.y} r="14" fill="transparent" />
                    {(isHovered || coords.length <= 7) && (
                      <text
                        x={pt.x}
                        y={pt.y - 9}
                        textAnchor="middle"
                        fill="#f4f4f5"
                        fontSize="9.5"
                        fontWeight="bold"
                      >
                        {metric === 'value'
                          ? fmtGold(pt.value)
                          : Math.round(pt.value).toLocaleString()}
                      </text>
                    )}
                    {showDateLabel && (
                      <text
                        x={pt.x}
                        y={h - 5}
                        textAnchor="middle"
                        fill={isHovered ? '#fbbf24' : '#71717a'}
                        fontSize="9"
                      >
                        {pt.date.slice(5)}
                      </text>
                    )}
                  </g>
                );
              })}
            </svg>
          </div>

          {/* Right: Resource Groups & Movers */}
          <div className="xl:col-span-5 bg-zinc-950/80 border border-zinc-800/80 rounded-xl p-3 flex flex-col gap-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="inline-flex p-0.5 rounded-lg bg-zinc-900 border border-zinc-800 text-[11px]">
                <button
                  type="button"
                  onClick={() => setInsightTab('groups')}
                  className={`px-2.5 py-0.5 rounded font-semibold cursor-pointer ${
                    insightTab === 'groups'
                      ? 'bg-amber-500/20 text-amber-200 border border-amber-500/40'
                      : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  By Group
                </button>
                <button
                  type="button"
                  onClick={() => setInsightTab('movers')}
                  className={`px-2.5 py-0.5 rounded font-semibold cursor-pointer ${
                    insightTab === 'movers'
                      ? 'bg-amber-500/20 text-amber-200 border border-amber-500/40'
                      : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  Top Movers
                </button>
              </div>
              {scope !== 'ALL' && (
                <button
                  type="button"
                  onClick={() => setScope('ALL')}
                  className="text-[10px] text-amber-300 hover:text-amber-200 cursor-pointer"
                >
                  Reset to All
                </button>
              )}
            </div>

            {insightTab === 'groups' ? (
              <div className="space-y-1.5 max-h-44 overflow-y-auto pr-1">
                {categoryBreakdown.map((row) => {
                  const isSelectedGroup = scope === `CAT:${row.cat}`;
                  return (
                    <button
                      key={row.cat}
                      type="button"
                      onClick={() => setScope(isSelectedGroup ? 'ALL' : `CAT:${row.cat}`)}
                      className={`w-full p-2 rounded-lg border text-left space-y-1 transition-colors cursor-pointer ${
                        isSelectedGroup
                          ? 'bg-amber-500/10 border-amber-500/50'
                          : 'bg-zinc-900/70 hover:bg-zinc-900 border-zinc-800/80'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 text-[11px]">
                        <span className="font-semibold text-zinc-200 flex items-center gap-1.5 truncate">
                          <Layers className="w-3 h-3 text-amber-400/80 shrink-0" />
                          <span className="truncate">{row.cat}</span>
                          {row.lowCount > 0 && (
                            <span className="px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-300 text-[9px] font-bold">
                              {row.lowCount} low
                            </span>
                          )}
                        </span>
                        <span className="text-zinc-300 font-semibold shrink-0 tabular-nums">
                          {metric === 'value'
                            ? fmtGold(row.goldValue)
                            : `${row.units.toLocaleString()} units`}
                        </span>
                      </div>
                      <div className="h-1.5 rounded-full bg-zinc-950 overflow-hidden">
                        <div
                          style={{ width: `${Math.max(row.units > 0 ? 4 : 0, row.sharePct)}%` }}
                          className="h-full rounded-full bg-amber-400/90"
                        />
                      </div>
                    </button>
                  );
                })}
              </div>
            ) : !movers.hasAny ? (
              <div className="py-8 text-center text-xs text-zinc-500 border border-dashed border-zinc-800 rounded-lg">
                No stock changes recorded across snapshots yet. Smelt, sell, or adjust stock to
                track biggest drains &amp; restocks.
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-44 overflow-y-auto pr-1">
                <div className="space-y-1">
                  <div className="text-[10px] uppercase tracking-wider font-bold text-red-400">
                    Most Drained
                  </div>
                  {movers.drained.length === 0 ? (
                    <p className="text-[11px] text-zinc-500">None depleted</p>
                  ) : (
                    movers.drained.map((m) => (
                      <button
                        key={m.mat.id}
                        type="button"
                        onClick={() => setScope(`MAT:${m.mat.id}`)}
                        className="w-full px-2 py-1 rounded bg-zinc-900/80 hover:bg-zinc-900 border border-zinc-800/80 flex items-center justify-between gap-1 text-[11px] cursor-pointer"
                      >
                        <span className="text-zinc-200 truncate">{m.mat.name}</span>
                        <span className="font-bold text-red-400 tabular-nums shrink-0">
                          {m.delta}
                        </span>
                      </button>
                    ))
                  )}
                </div>
                <div className="space-y-1">
                  <div className="text-[10px] uppercase tracking-wider font-bold text-emerald-400">
                    Most Restocked
                  </div>
                  {movers.gained.length === 0 ? (
                    <p className="text-[11px] text-zinc-500">None added</p>
                  ) : (
                    movers.gained.map((m) => (
                      <button
                        key={m.mat.id}
                        type="button"
                        onClick={() => setScope(`MAT:${m.mat.id}`)}
                        className="w-full px-2 py-1 rounded bg-zinc-900/80 hover:bg-zinc-900 border border-zinc-800/80 flex items-center justify-between gap-1 text-[11px] cursor-pointer"
                      >
                        <span className="text-zinc-200 truncate">{m.mat.name}</span>
                        <span className="font-bold text-emerald-400 tabular-nums shrink-0">
                          +{m.delta}
                        </span>
                      </button>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
