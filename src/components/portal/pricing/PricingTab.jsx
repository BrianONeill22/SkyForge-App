import React, { useState, useEffect } from 'react';
import { Camera, Flame, Layers, Plus } from 'lucide-react';
import { useForgeAuth, useForgeLedgerContext } from '../../../context/ForgeContext';
import { ROUND_TO_FIVE_THRESHOLD } from '../../../utils/formatters';
import ActionMenu from '../../common/ActionMenu';
import EditableNumberInput from '../../common/EditableNumberInput';
import CatalogRecipeBoard from './CatalogRecipeBoard';
import NewCatalogItemForm from './NewCatalogItemForm';
import EditCatalogItemModal from './EditCatalogItemModal';
import RecipeScreenshotScanModal from './RecipeScreenshotScanModal';

export default function PricingTab({ onOpenSmeltRecipes }) {
  const { profitMarginPct, setProfitMarginPct, buyBackRatePct, setBuyBackRatePct } =
    useForgeLedgerContext();
  const { canEditRecipes } = useForgeAuth();
  const [editingItem, setEditingItem] = useState(null);
  const [builderMode, setBuilderMode] = useState(null); // null | 'item' | 'set'
  const [scanModalState, setScanModalState] = useState(null); // null | { initialFiles: File[] }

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
    <div className="space-y-4">
      <div className="bg-[#18181b] border border-zinc-800/90 rounded-xl p-4 grid grid-cols-1 lg:grid-cols-12 gap-4 items-center">
        <div className="lg:col-span-4">
          <div className="flex items-center justify-between text-xs mb-1.5">
            <span className="font-semibold text-zinc-200">Forge Profit Margin</span>
            <div className="relative">
              <EditableNumberInput
                min={0}
                max={500}
                disabled={!canEditRecipes}
                value={profitMarginPct}
                onCommit={(val) => setProfitMarginPct(val)}
                className="w-16 pl-2 pr-5 py-0.5 rounded bg-zinc-950 border border-amber-500/40 text-right text-xs font-bold text-amber-300 tabular-nums focus:outline-none"
              />
              <span className="absolute right-1.5 top-1/2 -translate-y-1/2 text-[10px] text-amber-400 pointer-events-none">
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

        <div className="lg:col-span-4">
          <div className="flex items-center justify-between text-xs mb-1.5">
            <span className="font-semibold text-zinc-200">Customer Buy-Back Rate</span>
            <div className="relative">
              <EditableNumberInput
                min={0}
                max={100}
                disabled={!canEditRecipes}
                value={buyBackRatePct}
                onCommit={(val) => setBuyBackRatePct(val)}
                className="w-16 pl-2 pr-5 py-0.5 rounded bg-zinc-950 border border-emerald-500/40 text-right text-xs font-bold text-emerald-300 tabular-nums focus:outline-none"
              />
              <span className="absolute right-1.5 top-1/2 -translate-y-1/2 text-[10px] text-emerald-400 pointer-events-none">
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

        <div className="lg:col-span-4 flex flex-wrap items-center justify-end gap-2">
          {canEditRecipes ? (
            <>
              <button
                type="button"
                onClick={() => setScanModalState({ initialFiles: [] })}
                title="Scan crafting recipe screenshots (or press Ctrl+V anywhere on this tab)"
                className="px-3 py-2 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/45 text-amber-200 font-bold text-xs flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <Camera className="w-3.5 h-3.5 text-amber-400" />
                <span>Scan Recipes</span>
              </button>
              <ActionMenu
                label={builderMode ? 'Close Builder' : 'Add / Recipes'}
                icon={Plus}
                buttonClassName="px-3.5 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-zinc-950 font-bold text-xs flex items-center gap-1.5 cursor-pointer transition-colors"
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
                    description: 'View or edit ore & fuel smelting formulas',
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
              className="px-3 py-2 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-xs font-semibold text-zinc-200 flex items-center gap-1 cursor-pointer"
            >
              <Flame className="w-3.5 h-3.5 text-amber-400" />
              <span>Smelt Recipes</span>
            </button>
          )}
        </div>

        <div className="lg:col-span-12 text-[11px] text-zinc-500">
          Auto prices round to the nearest 5g at {ROUND_TO_FIVE_THRESHOLD}g+ (1g below).
        </div>
      </div>

      {builderMode && canEditRecipes && (
        <NewCatalogItemForm initialMode={builderMode} onClose={() => setBuilderMode(null)} />
      )}

      <CatalogRecipeBoard
        onEditItem={setEditingItem}
        onCreateNewSet={() => setBuilderMode('set')}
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
