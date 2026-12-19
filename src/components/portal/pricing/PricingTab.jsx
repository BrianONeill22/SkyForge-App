import React, { useState, useEffect } from 'react';
import { Camera, ChevronDown, Flame, Layers, Plus, SlidersHorizontal } from 'lucide-react';
import { useForgeAuth, useForgeLedgerContext } from '../../../context/ForgeContext';
import { ROUND_TO_FIVE_THRESHOLD } from '../../../utils/formatters';
import ActionMenu from '../../common/ActionMenu';
import EditableNumberInput from '../../common/EditableNumberInput';
import CatalogRecipeBoard from './CatalogRecipeBoard';
import NewCatalogItemForm from './NewCatalogItemForm';
import EditCatalogItemModal from './EditCatalogItemModal';
import RecipeScreenshotScanModal from './RecipeScreenshotScanModal';

export default function PricingTab({ onOpenSmeltRecipes, requestedSection = null }) {
  const {
    profitMarginPct,
    setProfitMarginPct,
    lowCostThreshold,
    setLowCostThreshold,
    lowCostFlatProfit,
    setLowCostFlatProfit,
    buyBackRatePct,
    setBuyBackRatePct
  } = useForgeLedgerContext();
  const { canEditRecipes } = useForgeAuth();
  const [editingItem, setEditingItem] = useState(null);
  const [builderMode, setBuilderMode] = useState(null); // null | 'item' | 'set'
  const [scanModalState, setScanModalState] = useState(null); // null | { initialFiles: File[] }
  const [showPricingRules, setShowPricingRules] = useState(false);

  useEffect(() => {
    if (!canEditRecipes || scanModalState) return undefined;
    const handlePricingPaste = (e) => {
      const items = Array.from(e.clipboardData?.items || []);
      const imageFiles = items
        .filter((item) => item.kind === 'file' && item.type.startsWith('image/'))
        .map((item) => item.getAsFile())
        .filter(Boolean);
      if (imageFiles.length > 0) {
        e.preventDefault();
        setScanModalState({ initialFiles: imageFiles });
      }
    };
    window.addEventListener('paste', handlePricingPaste);
    return () => window.removeEventListener('paste', handlePricingPaste);
  }, [canEditRecipes, scanModalState]);

  const toggleBuilder = (mode) => {
    setBuilderMode((prev) => (prev === mode ? null : mode));
  };

  return (
    <div className="space-y-5">
      {/* Unboxed Page Header */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-zinc-50">Armory &amp; Recipes</h1>
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-xs text-zinc-500 mt-0.5 tabular-nums">
            <span>
              Margin <span className="text-zinc-300 font-medium">{profitMarginPct}%</span>
            </span>
            {lowCostFlatProfit > 0 && lowCostThreshold > 0 && (
              <>
                <span className="text-zinc-700">·</span>
                <span>
                  Under {lowCostThreshold}g{' '}
                  <span className="text-zinc-300 font-medium">+{lowCostFlatProfit}g</span>
                </span>
              </>
            )}
            <span className="text-zinc-700">·</span>
            <span>
              Buy-Back <span className="text-zinc-300 font-medium">{buyBackRatePct}%</span>
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowPricingRules((prev) => !prev)}
            aria-expanded={showPricingRules}
            className={`px-2.5 py-1.5 rounded-lg border text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
              showPricingRules
                ? 'bg-amber-500/15 border-amber-500/40 text-amber-200'
                : 'bg-[#141418] border-white/[0.08] text-zinc-300 hover:text-zinc-100 hover:bg-white/[0.06]'
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5 text-amber-400/90" />
            <span>Pricing Rules</span>
            <ChevronDown
              className={`w-3.5 h-3.5 text-zinc-500 transition-transform ${
                showPricingRules ? 'rotate-180' : ''
              }`}
            />
          </button>

          {canEditRecipes ? (
            <>
              <button
                type="button"
                onClick={() => setScanModalState({ initialFiles: [] })}
                title="Scan crafting recipe screenshots (or press Ctrl+V anywhere on this tab)"
                className="px-2.5 py-1.5 rounded-lg bg-[#141418] hover:bg-white/[0.06] border border-white/[0.08] text-zinc-300 hover:text-zinc-100 font-medium text-xs flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <Camera className="w-3.5 h-3.5 text-amber-400/90" />
                <span>Scan Recipes</span>
              </button>
              <ActionMenu
                label={builderMode ? 'Close Builder' : 'Add / Recipes'}
                icon={Plus}
                buttonClassName="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-zinc-950 font-semibold text-xs flex items-center gap-1.5 cursor-pointer transition-colors"
                items={[
                  {
                    id: 'new-item',
                    label: builderMode === 'item' ? 'Close Item Builder' : 'New Catalog Item',
                    description: 'Add a weapon, armor piece, or ware with recipe costing',
                    icon: Plus,
                    active: builderMode === 'item',
                    onClick: () => toggleBuilder('item')
                  },
                  {
                    id: 'new-set',
                    label: builderMode === 'set' ? 'Close Set Builder' : 'New Armor Set / Kit',
                    description: 'Bundle multiple wares into one combined set',
                    icon: Layers,
                    active: builderMode === 'set',
                    onClick: () => toggleBuilder('set')
                  },
                  {
                    id: 'smelt-recipes',
                    label: 'Smelting Recipes',
                    description: 'View or edit ore, fuel & Dwemer scrap pricing formulas',
                    icon: Flame,
                    onClick: onOpenSmeltRecipes
                  }
                ]}
              />
            </>
          ) : (
            <button
              type="button"
              onClick={onOpenSmeltRecipes}
              className="px-3 py-1.5 rounded-lg bg-[#141418] hover:bg-white/[0.06] border border-white/[0.08] text-xs font-medium text-zinc-200 flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <Flame className="w-3.5 h-3.5 text-amber-400" />
              <span>Smelt Recipes</span>
            </button>
          )}
        </div>
      </div>

      {/* Expandable Pricing Rules Drawer */}
      {showPricingRules && (
        <div className="bg-[#0f0f12] border border-white/[0.07] rounded-xl p-4 sm:p-5 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5 items-center">
            {/* 1. Standard Forge Profit Margin */}
            <div>
              <div className="flex items-center justify-between text-xs mb-1.5">
                <span className="font-medium text-zinc-300">Forge Profit Margin</span>
                <div className="relative">
                  <EditableNumberInput
                    min={0}
                    max={500}
                    disabled={!canEditRecipes}
                    value={profitMarginPct}
                    onCommit={(val) => setProfitMarginPct(val)}
                    className="w-16 pl-2 pr-5 py-1 rounded-md bg-[#141418] border border-white/[0.08] focus:border-white/[0.2] text-right text-xs font-semibold text-amber-300 tabular-nums focus:outline-none"
                  />
                  <span className="absolute right-1.5 top-1/2 -translate-y-1/2 text-[10px] text-amber-400/80 pointer-events-none">
                    %
                  </span>
                </div>
              </div>
              <input
                type="range"
                min="0"
                max="200"
                step="5"
                disabled={!canEditRecipes}
                value={Math.min(200, profitMarginPct)}
                onChange={(e) => setProfitMarginPct(Number(e.target.value))}
                className="w-full accent-amber-500 cursor-pointer"
              />
            </div>

            {/* 2. Low-Cost Item Flat Gold Profit */}
            <div>
              <div className="flex items-center justify-between gap-2 text-xs mb-1.5">
                <span className="font-medium text-zinc-300 flex items-center gap-1 flex-wrap">
                  <span>Under</span>
                  <span className="relative inline-block">
                    <EditableNumberInput
                      min={0}
                      max={10000}
                      disabled={!canEditRecipes}
                      value={lowCostThreshold}
                      onCommit={(val) => setLowCostThreshold(val)}
                      title="Items costing less than this amount to craft use the flat gold profit"
                      className="w-12 pl-1 pr-3.5 py-0.5 rounded-md bg-[#141418] border border-white/[0.08] focus:border-white/[0.2] text-right text-[11px] font-semibold text-zinc-200 tabular-nums focus:outline-none"
                    />
                    <span className="absolute right-1 top-1/2 -translate-y-1/2 text-[9px] text-zinc-500 pointer-events-none">
                      g
                    </span>
                  </span>
                  <span>cost</span>
                </span>
                <div className="relative shrink-0">
                  <span className="absolute left-1.5 top-1/2 -translate-y-1/2 text-[10px] text-sky-400/80 pointer-events-none">
                    +
                  </span>
                  <EditableNumberInput
                    min={0}
                    max={10000}
                    disabled={!canEditRecipes}
                    value={lowCostFlatProfit}
                    onCommit={(val) => setLowCostFlatProfit(val)}
                    title="Flat gold profit added to items below the craft cost threshold (0 = use % margin)"
                    className="w-16 pl-4 pr-5 py-1 rounded-md bg-[#141418] border border-white/[0.08] focus:border-white/[0.2] text-right text-xs font-semibold text-sky-300 tabular-nums focus:outline-none"
                  />
                  <span className="absolute right-1.5 top-1/2 -translate-y-1/2 text-[10px] text-sky-400/80 pointer-events-none">
                    g
                  </span>
                </div>
              </div>
              <input
                type="range"
                min="0"
                max="100"
                step="5"
                disabled={!canEditRecipes}
                value={Math.min(100, lowCostFlatProfit)}
                onChange={(e) => setLowCostFlatProfit(Number(e.target.value))}
                className="w-full accent-sky-400 cursor-pointer"
              />
            </div>

            {/* 3. Customer Buy-Back Rate */}
            <div>
              <div className="flex items-center justify-between text-xs mb-1.5">
                <span className="font-medium text-zinc-300">Customer Buy-Back Rate</span>
                <div className="relative">
                  <EditableNumberInput
                    min={0}
                    max={100}
                    disabled={!canEditRecipes}
                    value={buyBackRatePct}
                    onCommit={(val) => setBuyBackRatePct(val)}
                    className="w-16 pl-2 pr-5 py-1 rounded-md bg-[#141418] border border-white/[0.08] focus:border-white/[0.2] text-right text-xs font-semibold text-emerald-300 tabular-nums focus:outline-none"
                  />
                  <span className="absolute right-1.5 top-1/2 -translate-y-1/2 text-[10px] text-emerald-400/80 pointer-events-none">
                    %
                  </span>
                </div>
              </div>
              <input
                type="range"
                min="10"
                max="100"
                step="5"
                disabled={!canEditRecipes}
                value={buyBackRatePct}
                onChange={(e) => setBuyBackRatePct(Number(e.target.value))}
                className="w-full accent-emerald-500 cursor-pointer"
              />
            </div>
          </div>

          <p className="text-[11px] text-zinc-500 pt-3 border-t border-white/[0.06]">
            {lowCostFlatProfit > 0 && lowCostThreshold > 0 ? (
              <>
                Wares under <strong className="text-zinc-300">{lowCostThreshold}g</strong> cost →{' '}
                <strong className="text-sky-300">+{lowCostFlatProfit}g flat</strong> (excludes
                ingots &amp; materials) ·{' '}
                <strong className="text-zinc-300">{lowCostThreshold}g+</strong> →{' '}
                <strong className="text-amber-300">{profitMarginPct}% margin</strong>. Rounds to
                5g at {ROUND_TO_FIVE_THRESHOLD}g+.
              </>
            ) : (
              <>
                Auto prices use{' '}
                <strong className="text-amber-300">{profitMarginPct}% margin</strong> (set flat{' '}
                <strong className="text-sky-300">+g</strong> for wares under {lowCostThreshold}g
                cost). Rounds to 5g at {ROUND_TO_FIVE_THRESHOLD}g+.
              </>
            )}
          </p>
        </div>
      )}

      {builderMode && canEditRecipes && (
        <NewCatalogItemForm initialMode={builderMode} onClose={() => setBuilderMode(null)} />
      )}

      <CatalogRecipeBoard
        onEditItem={setEditingItem}
        onCreateNewSet={() => setBuilderMode('set')}
        requestedSection={requestedSection}
      />

      {editingItem && canEditRecipes && (
        <EditCatalogItemModal item={editingItem} onClose={() => setEditingItem(null)} />
      )}

      {scanModalState && canEditRecipes && (
        <RecipeScreenshotScanModal
          initialFiles={scanModalState.initialFiles}
          onClose={() => setScanModalState(null)}
        />
      )}
    </div>
  );
}
