import React, { useState } from 'react';
import { Award, Coins, Scale, Users } from 'lucide-react';

function formatMetric(value, metricMode) {
  if (metricMode === 'units') return `${value.toLocaleString()} sold`;
  return `${value.toLocaleString()}g`;
}

function InteractiveDonutView({
  dataset,
  metricMode = 'revenue',
  emptyText = 'Log a sale to view distribution.',
  centerAccent = 'text-amber-200',
  totalLabel = 'Total'
}) {
  const [hoveredLabel, setHoveredLabel] = useState(null);
  const radius = 38;
  const circumference = 2 * Math.PI * radius;

  const activeSlice = dataset.slices.find((s) => s.label === hoveredLabel) || null;

  if (!dataset || dataset.slices.length === 0) {
    return (
      <div className="py-12 text-center text-xs text-zinc-500 border border-dashed border-zinc-800/80 rounded-xl">
        {emptyText}
      </div>
    );
  }

  return (
    <div className="p-3.5 rounded-xl bg-zinc-950/75 border border-zinc-800/80 flex flex-col sm:flex-row items-center gap-5">
      <div className="relative w-40 h-40 shrink-0 flex items-center justify-center">
        <svg viewBox="0 0 100 100" className="w-40 h-40 -rotate-90">
          <circle
            cx="50"
            cy="50"
            r={radius}
            fill="transparent"
            stroke="#27272a"
            strokeWidth="14"
          />
          {dataset.slices.map((slice) => {
            const dashLength = (slice.pct / 100) * circumference;
            const dashOffset = -(slice.startPct / 100) * circumference;
            const isActive = hoveredLabel === slice.label;
            const isDimmed = hoveredLabel !== null && !isActive;

            return (
              <circle
                key={slice.label}
                cx="50"
                cy="50"
                r={radius}
                fill="transparent"
                stroke={slice.color}
                strokeWidth={isActive ? '17' : '14'}
                strokeDasharray={`${dashLength} ${circumference}`}
                strokeDashoffset={dashOffset}
                opacity={isDimmed ? 0.35 : 1}
                onMouseEnter={() => setHoveredLabel(slice.label)}
                onMouseLeave={() => setHoveredLabel(null)}
                className="transition-all duration-150 cursor-pointer"
              />
            );
          })}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none px-4">
          {activeSlice ? (
            <>
              <span className="text-[10px] text-zinc-400 truncate max-w-[92px]">
                {activeSlice.label}
              </span>
              <span className={`text-sm font-bold tabular-nums leading-tight ${centerAccent}`}>
                {metricMode === 'units'
                  ? activeSlice.value.toLocaleString()
                  : `${activeSlice.value.toLocaleString()}g`}
              </span>
              <span className="text-[10px] text-zinc-400 tabular-nums">
                {activeSlice.pct.toFixed(0)}%
              </span>
            </>
          ) : (
            <>
              <span className="text-[9px] uppercase tracking-wider text-zinc-500">{totalLabel}</span>
              <span className="text-sm font-bold text-zinc-100 tabular-nums mt-0.5">
                {metricMode === 'units'
                  ? dataset.grandTotal.toLocaleString()
                  : `${dataset.grandTotal.toLocaleString()}g`}
              </span>
            </>
          )}
        </div>
      </div>

      <div className="flex-1 w-full min-w-0 space-y-1.5 max-h-48 overflow-y-auto pr-1">
        {dataset.slices.map((slice) => {
          const isActive = hoveredLabel === slice.label;
          return (
            <div
              key={slice.label}
              onMouseEnter={() => setHoveredLabel(slice.label)}
              onMouseLeave={() => setHoveredLabel(null)}
              className={`px-2 py-1.5 rounded-lg transition-colors cursor-pointer ${
                isActive ? 'bg-zinc-900' : 'hover:bg-zinc-900/60'
              }`}
            >
              <div className="flex items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    style={{ backgroundColor: slice.color }}
                    className="w-2.5 h-2.5 rounded-xs shrink-0"
                  />
                  <span className="text-zinc-200 font-medium truncate">{slice.label}</span>
                </div>
                <div className="text-right shrink-0 tabular-nums">
                  <span className="font-semibold text-zinc-100">
                    {formatMetric(slice.value, metricMode)}
                  </span>{' '}
                  <span className="text-zinc-500 text-[11px]">({Math.round(slice.pct)}%)</span>
                </div>
              </div>
              <div className="mt-1 h-1.5 rounded-full bg-zinc-900 overflow-hidden">
                <div
                  style={{ width: `${Math.max(3, slice.pct)}%`, backgroundColor: slice.color }}
                  className="h-full rounded-full transition-all"
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default function BreakdownCharts({
  metricMode,
  onChangeMetricMode,
  data,
  spendingData
}) {
  const [viewTab, setViewTab] = useState('sales'); // 'sales' | 'spending' | 'topItems' | 'topBuyers'
  const [salesSliceMode, setSalesSliceMode] = useState('category'); // 'category' | 'tier'
  const [spendSliceMode, setSpendSliceMode] = useState('category'); // 'category' | 'item' | 'suppliers'

  const getRowMetric = (row) => {
    if (metricMode === 'profit') return row.profit;
    if (metricMode === 'units') return row.units;
    return row.revenue;
  };

  const renderLeaderboard = (rows, emptyLabel, isBuyer = false) => {
    if (!rows || rows.length === 0) {
      return (
        <div className="py-12 text-center text-xs text-zinc-500 border border-dashed border-zinc-800/80 rounded-xl">
          {emptyLabel}
        </div>
      );
    }
    const maxMetric = Math.max(1, ...rows.map((r) => Math.abs(getRowMetric(r))));

    return (
      <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
        {rows.map((row, idx) => {
          const val = getRowMetric(row);
          const isNeg = val < 0;
          const pct = Math.max(4, Math.round((Math.abs(val) / maxMetric) * 100));
          const profitSign = row.profit >= 0 ? '+' : '';
          return (
            <div
              key={row.name}
              className="p-2.5 rounded-lg bg-zinc-950/80 border border-zinc-800/80 space-y-1.5"
            >
              <div className="flex items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className={`w-5 h-5 rounded-md flex items-center justify-center text-[10px] font-bold shrink-0 ${
                      idx === 0
                        ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                        : 'bg-zinc-900 text-zinc-400 border border-zinc-800'
                    }`}
                  >
                    #{idx + 1}
                  </span>
                  <div className="min-w-0">
                    <div className="font-semibold text-zinc-100 truncate">{row.name}</div>
                    <div className="text-[10px] text-zinc-500 tabular-nums">
                      {isBuyer
                        ? `${row.orders} ${row.orders === 1 ? 'sale' : 'sales'} • ${row.units} items`
                        : `${row.category} • ${row.units} sold • Profit ${profitSign}${row.profit.toLocaleString()}g`}
                    </div>
                  </div>
                </div>

                <div className="text-right shrink-0 tabular-nums">
                  <div className={`font-bold ${isNeg ? 'text-rose-400' : 'text-amber-300'}`}>
                    {formatMetric(val, metricMode)}
                  </div>
                  {metricMode !== 'revenue' && (
                    <div className="text-[10px] text-zinc-500">
                      Rev {row.revenue.toLocaleString()}g
                    </div>
                  )}
                </div>
              </div>

              <div className="h-1.5 rounded-full bg-zinc-900 overflow-hidden">
                <div
                  style={{ width: `${pct}%` }}
                  className={`h-full rounded-full transition-all ${
                    isNeg
                      ? 'bg-rose-400'
                      : metricMode === 'profit'
                      ? 'bg-emerald-400'
                      : metricMode === 'units'
                      ? 'bg-sky-400'
                      : 'bg-amber-400'
                  }`}
                />
              </div>
            </div>
          );
        })}
      </div>
    );
  };

  const renderSuppliersBoard = () => {
    const rows = spendingData?.topSuppliers || [];
    if (rows.length === 0) {
      return (
        <div className="py-12 text-center text-xs text-zinc-500 border border-dashed border-zinc-800/80 rounded-xl">
          Log supply purchases to see where your gold is going by supplier.
        </div>
      );
    }
    const maxSpent = Math.max(1, ...rows.map((r) => r.spent));

    return (
      <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
        {rows.map((row, idx) => {
          const pct = Math.max(4, Math.round((row.spent / maxSpent) * 100));
          const sharePct =
            spendingData.totalSpent > 0
              ? Math.round((row.spent / spendingData.totalSpent) * 100)
              : 0;
          return (
            <div
              key={row.name}
              className="p-2.5 rounded-lg bg-zinc-950/80 border border-zinc-800/80 space-y-1.5"
            >
              <div className="flex items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className={`w-5 h-5 rounded-md flex items-center justify-center text-[10px] font-bold shrink-0 ${
                      idx === 0
                        ? 'bg-red-500/20 text-red-300 border border-red-500/40'
                        : 'bg-zinc-900 text-zinc-400 border border-zinc-800'
                    }`}
                  >
                    #{idx + 1}
                  </span>
                  <div className="min-w-0">
                    <div className="font-semibold text-zinc-100 truncate">{row.name}</div>
                    <div className="text-[10px] text-zinc-500 tabular-nums">
                      {row.orders} {row.orders === 1 ? 'purchase' : 'purchases'} • {row.units} units
                    </div>
                  </div>
                </div>

                <div className="text-right shrink-0 tabular-nums">
                  <div className="font-bold text-red-300">-{row.spent.toLocaleString()}g</div>
                  <div className="text-[10px] text-zinc-500">{sharePct}% of spend</div>
                </div>
              </div>

              <div className="h-1.5 rounded-full bg-zinc-900 overflow-hidden">
                <div
                  style={{ width: `${pct}%` }}
                  className="h-full rounded-full bg-rose-400 transition-all"
                />
              </div>
            </div>
          );
        })}
      </div>
    );
  };

  return (
    <div className="xl:col-span-6 bg-[#0f0f12] border border-white/[0.07] rounded-xl p-4 sm:p-5 flex flex-col justify-between gap-3">
      {/* Primary View Tabs + Single Compact Dimension Selector */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex p-0.5 rounded-lg bg-[#141418] border border-white/[0.08] text-[11px]">
          <button
            type="button"
            onClick={() => setViewTab('sales')}
            className={`px-2.5 py-1 rounded-md font-medium flex items-center gap-1 cursor-pointer transition-colors ${
              viewTab === 'sales'
                ? 'bg-white/[0.1] text-zinc-100'
                : 'text-zinc-500 hover:text-zinc-200'
            }`}
          >
            <Scale className="w-3 h-3" />
            <span>Sales</span>
          </button>
          <button
            type="button"
            onClick={() => setViewTab('spending')}
            className={`px-2.5 py-1 rounded-md font-medium flex items-center gap-1 cursor-pointer transition-colors ${
              viewTab === 'spending'
                ? 'bg-white/[0.1] text-zinc-100'
                : 'text-zinc-500 hover:text-zinc-200'
            }`}
          >
            <Coins className="w-3 h-3" />
            <span>Spending</span>
          </button>
          <button
            type="button"
            onClick={() => setViewTab('topItems')}
            className={`px-2.5 py-1 rounded font-semibold flex items-center gap-1 cursor-pointer transition-colors ${
              viewTab === 'topItems'
                ? 'bg-amber-500 text-zinc-950'
                : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <Award className="w-3 h-3" />
            <span>Wares</span>
          </button>
          <button
            type="button"
            onClick={() => setViewTab('topBuyers')}
            className={`px-2.5 py-1 rounded font-semibold flex items-center gap-1 cursor-pointer transition-colors ${
              viewTab === 'topBuyers'
                ? 'bg-amber-500 text-zinc-950'
                : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <Users className="w-3 h-3" />
            <span>Patrons</span>
          </button>
        </div>

        {/* Single compact dropdown for the active tab's metric or grouping */}
        {viewTab === 'spending' ? (
          <select
            aria-label="Spending grouping"
            value={spendSliceMode}
            onChange={(e) => setSpendSliceMode(e.target.value)}
            className="px-2.5 py-1 rounded-lg bg-zinc-950 border border-rose-500/35 text-[11px] font-semibold text-rose-200 focus:outline-none focus:border-rose-400 cursor-pointer"
          >
            <option value="category">By Group</option>
            <option value="item">By Item</option>
            <option value="suppliers">By Supplier</option>
          </select>
        ) : (
          <div className="flex items-center gap-1.5">
            {viewTab === 'sales' && (
              <select
                aria-label="Sales slice grouping"
                value={salesSliceMode}
                onChange={(e) => setSalesSliceMode(e.target.value)}
                className="px-2 py-1 rounded-lg bg-zinc-950 border border-zinc-800 text-[11px] font-semibold text-zinc-300 focus:outline-none focus:border-amber-500/50 cursor-pointer"
              >
                <option value="category">Category</option>
                <option value="tier">Material Tier</option>
              </select>
            )}
            <select
              aria-label="Sales metric"
              value={metricMode}
              onChange={(e) => onChangeMetricMode(e.target.value)}
              className="px-2.5 py-1 rounded-lg bg-zinc-950 border border-amber-500/35 text-[11px] font-semibold text-amber-200 focus:outline-none focus:border-amber-400 cursor-pointer"
            >
              <option value="revenue">By Revenue</option>
              <option value="profit">By Profit</option>
              <option value="units">By Units</option>
            </select>
          </div>
        )}
      </div>

      {/* Main Chart Body */}
      {viewTab === 'sales' && (
        <InteractiveDonutView
          dataset={salesSliceMode === 'tier' ? data.bySubType : data.byCategory}
          metricMode={metricMode}
          emptyText="Log a sale to view sales distribution."
          centerAccent="text-amber-200"
          totalLabel={metricMode === 'units' ? 'Sold' : 'Total'}
        />
      )}

      {viewTab === 'spending' &&
        (spendSliceMode === 'suppliers' ? (
          renderSuppliersBoard()
        ) : (
          <InteractiveDonutView
            dataset={spendSliceMode === 'item' ? spendingData?.byItem : spendingData?.byCategory}
            metricMode="revenue"
            emptyText="Log a supply purchase to see where your gold is going."
            centerAccent="text-rose-300"
            totalLabel="Spent"
          />
        ))}

      {viewTab === 'topItems' &&
        renderLeaderboard(data.topItems, 'Log sales to rank your best-selling wares.', false)}

      {viewTab === 'topBuyers' &&
        renderLeaderboard(data.topBuyers, 'Log sales to see your top patrons.', true)}
    </div>
  );
}
