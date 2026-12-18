import React, { useMemo } from 'react';
import { Hammer, Minus, Plus, RotateCcw, Sparkles, Trash2 } from 'lucide-react';
import { useForgeAuth, useForgeLedgerContext } from '../../../context/ForgeContext';
import { resolveWeaponUpgradeTiers } from '../../../utils/pricing';
import EditableNumberInput from '../../common/EditableNumberInput';
import UpgradePresetsBar from '../../common/UpgradePresetsBar';

const SKYRIM_TEMPER_NAMES = ['Fine', 'Superior', 'Exquisite', 'Flawless', 'Epic', 'Legendary'];

export default function WeaponUpgradesSection() {
  const {
    resolvedMaterials,
    materialMap,
    profitMarginPct,
    lowCostThreshold,
    lowCostFlatProfit,
    weaponUpgrades,
    setWeaponUpgradeDefaultMaterial,
    setWeaponUpgradeTierCount,
    applyWeaponUpgradePreset,
    addWeaponUpgradeTier,
    removeWeaponUpgradeTier,
    renameWeaponUpgradeTier,
    setWeaponUpgradeTierQty,
    stepWeaponUpgradeTierQty,
    setWeaponUpgradeTierMaterial,
    setWeaponUpgradeTierManualPrice,
    resetWeaponUpgradeTierAutoPrice,
    resetWeaponUpgradesToDefault,
    saveWeaponUpgradePreset,
    updateWeaponUpgradePreset,
    loadWeaponUpgradePreset,
    renameWeaponUpgradePreset,
    deleteWeaponUpgradePreset
  } = useForgeLedgerContext();
  const { canEditRecipes } = useForgeAuth();

  const tiers = useMemo(
    () => (Array.isArray(weaponUpgrades?.tiers) ? weaponUpgrades.tiers : []),
    [weaponUpgrades]
  );

  const presets = useMemo(
    () => (Array.isArray(weaponUpgrades?.presets) ? weaponUpgrades.presets : []),
    [weaponUpgrades]
  );

  const activePresetId = weaponUpgrades?.activePresetId || '';

  // Resolve the active default material (fallback to first available Vault material)
  const activeMaterialId = useMemo(() => {
    const saved = weaponUpgrades?.defaultMaterialId;
    if (saved && materialMap[saved]) return saved;
    const firstIngot = resolvedMaterials.find(
      (m) => m.category === 'Smelted Ingots' || String(m.id).endsWith('_ingot')
    );
    return firstIngot?.id || resolvedMaterials[0]?.id || '';
  }, [weaponUpgrades, materialMap, resolvedMaterials]);

  const activeMaterial = activeMaterialId ? materialMap[activeMaterialId] || null : null;

  // Group Vault materials by category for <optgroup> selectors
  const materialsByCategory = useMemo(() => {
    const groups = [];
    const byCat = new Map();
    resolvedMaterials.forEach((m) => {
      const cat = m.category || 'Other';
      if (!byCat.has(cat)) {
        const list = [];
        byCat.set(cat, list);
        groups.push({ category: cat, items: list });
      }
      byCat.get(cat).push(m);
    });
    return groups;
  }, [resolvedMaterials]);

  // Quick-pick chips for common bench upgrade materials (ingots + leather)
  const quickPickMaterials = useMemo(() => {
    return resolvedMaterials.filter(
      (m) =>
        m.category === 'Smelted Ingots' ||
        String(m.id).endsWith('_ingot') ||
        m.id === 'mat_leather' ||
        m.id === 'mat_dragon_scales'
    );
  }, [resolvedMaterials]);

  const enrichedTiers = useMemo(
    () =>
      resolveWeaponUpgradeTiers({
        tiers,
        activeMaterialId,
        materialMap,
        profitMarginPct,
        lowCostThreshold,
        lowCostFlatProfit
      }),
    [tiers, activeMaterialId, materialMap, profitMarginPct, lowCostThreshold, lowCostFlatProfit]
  );

  const totals = useMemo(() => {
    const totalUnits = enrichedTiers.reduce((s, t) => s + t.qty, 0);
    const totalCost = enrichedTiers.reduce((s, t) => s + t.materialCost, 0);
    const totalSell = enrichedTiers.reduce((s, t) => s + t.sellPrice, 0);
    return {
      totalUnits,
      totalCost,
      totalSell,
      totalProfit: totalSell - totalCost
    };
  }, [enrichedTiers]);

  return (
    <div className="space-y-4">
      {/* Saved Upgrade Presets Bar */}
      <UpgradePresetsBar
        presets={presets}
        activePresetId={activePresetId}
        currentMaterialId={activeMaterialId}
        currentTiers={tiers}
        materialMap={materialMap}
        canEdit={canEditRecipes}
        onSelectPreset={(preset) => loadWeaponUpgradePreset(preset.id)}
        onSaveNewPreset={(name) =>
          saveWeaponUpgradePreset(name, {
            defaultMaterialId: activeMaterialId,
            tiers
          })
        }
        onUpdatePreset={(presetId) =>
          updateWeaponUpgradePreset(presetId, {
            defaultMaterialId: activeMaterialId,
            tiers
          })
        }
        onRenamePreset={renameWeaponUpgradePreset}
        onDeletePreset={deleteWeaponUpgradePreset}
      />

      {/* Top Bench Configuration & Material Preview Card */}
      <div className="p-4 rounded-xl bg-zinc-950/80 border border-zinc-800/90 space-y-3.5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <div className="p-1.5 rounded-lg bg-amber-500/15 border border-amber-500/35 text-amber-300">
                <Hammer className="w-4 h-4" />
              </div>
              <h3 className="text-base font-serif font-bold text-amber-200">
                Weapon Bench Upgrade Ladder
              </h3>
            </div>
            <p className="text-xs text-zinc-400 max-w-2xl">
              Configure your upgrade tiers and how much material each level takes. Because each
              weapon uses one upgrade material that can vary, switch the bench material below or on
              the public Price List anytime to recalculate prices live.
            </p>
          </div>

          {/* Tier Count Stepper + Presets */}
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800">
              <span className="text-[11px] font-semibold text-zinc-400 mr-0.5">Tiers:</span>
              {canEditRecipes ? (
                <>
                  <button
                    type="button"
                    disabled={tiers.length <= 0}
                    onClick={() => setWeaponUpgradeTierCount(tiers.length - 1)}
                    title="Remove last tier"
                    className="p-1 rounded bg-zinc-950 hover:bg-zinc-800 disabled:opacity-35 border border-zinc-800 text-zinc-300 cursor-pointer disabled:cursor-not-allowed"
                  >
                    <Minus className="w-3 h-3" />
                  </button>
                  <EditableNumberInput
                    value={tiers.length}
                    min={0}
                    max={25}
                    onCommit={(val) => setWeaponUpgradeTierCount(val)}
                    title="Set number of upgrade tiers (0–25)"
                    className="w-11 py-0.5 px-1 rounded bg-zinc-950 border border-amber-500/45 text-center text-xs font-bold text-amber-200 tabular-nums focus:outline-none"
                  />
                  <button
                    type="button"
                    disabled={tiers.length >= 25}
                    onClick={() => addWeaponUpgradeTier()}
                    title="Add another tier"
                    className="p-1 rounded bg-zinc-950 hover:bg-zinc-800 disabled:opacity-35 border border-zinc-800 text-zinc-300 cursor-pointer disabled:cursor-not-allowed"
                  >
                    <Plus className="w-3 h-3" />
                  </button>
                </>
              ) : (
                <span className="text-xs font-bold text-amber-200 tabular-nums">
                  {tiers.length}
                </span>
              )}
            </div>

            {canEditRecipes && (
              <>
                <button
                  type="button"
                  onClick={() => applyWeaponUpgradePreset(SKYRIM_TEMPER_NAMES)}
                  title="Rename / set 6 Skyrim temper tiers (Fine → Legendary)"
                  className="px-2.5 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-[11px] font-semibold text-amber-200/90 cursor-pointer transition-colors"
                >
                  Fine → Legendary
                </button>
                <button
                  type="button"
                  onClick={resetWeaponUpgradesToDefault}
                  title="Reset upgrade tiers back to default starter ladder"
                  className="p-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-400 hover:text-zinc-200 cursor-pointer transition-colors"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
              </>
            )}
          </div>
        </div>

        {/* Bench Material Picker + Quick Chips */}
        <div className="pt-3 border-t border-zinc-800/80 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <label className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                Default Bench Material:
              </label>
              <select
                value={activeMaterialId}
                disabled={!canEditRecipes}
                onChange={(e) => setWeaponUpgradeDefaultMaterial(e.target.value)}
                className="px-2.5 py-1.5 rounded-lg bg-zinc-900 border border-amber-500/40 focus:border-amber-400 text-xs font-semibold text-amber-100 focus:outline-none cursor-pointer disabled:opacity-70"
              >
                {materialsByCategory.map((group) => (
                  <optgroup
                    key={group.category}
                    label={group.category}
                    className="bg-zinc-950 text-zinc-400"
                  >
                    {group.items.map((m) => (
                      <option key={m.id} value={m.id} className="bg-zinc-950 text-zinc-100">
                        {m.name} ({m.buyPrice}g/ea • Vault: {m.stock})
                      </option>
                    ))}
                  </optgroup>
                ))}
              </select>
            </div>

            {activeMaterial && (
              <div className="text-[11px] text-zinc-400 tabular-nums">
                Unit cost:{' '}
                <strong className="text-zinc-200">{activeMaterial.buyPrice}g</strong> • In Vault:{' '}
                <strong className="text-amber-300">{activeMaterial.stock}</strong>
              </div>
            )}
          </div>

          {canEditRecipes && quickPickMaterials.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500 mr-0.5">
                Quick Switch:
              </span>
              {quickPickMaterials.map((m) => {
                const selected = m.id === activeMaterialId;
                const shortName = m.name
                  .replace(/\s+Metal\s+Ingot$/i, '')
                  .replace(/\s+Ingot$/i, '')
                  .replace(/^Refined\s+/i, '');
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setWeaponUpgradeDefaultMaterial(m.id)}
                    className={`px-2 py-0.5 rounded-md text-[11px] font-medium transition-colors cursor-pointer ${
                      selected
                        ? 'bg-amber-500/20 border border-amber-500/55 text-amber-200'
                        : 'bg-zinc-900/80 border border-zinc-800 text-zinc-400 hover:text-zinc-200 hover:border-zinc-700'
                    }`}
                  >
                    {shortName}
                    {m.buyPrice > 0 && (
                      <span className="ml-1 text-[10px] opacity-70 tabular-nums">
                        {m.buyPrice}g
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Totals Summary Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-3 border-t border-zinc-800/80 text-xs tabular-nums">
          <div className="px-3 py-2 rounded-lg bg-zinc-900/70 border border-zinc-800/80">
            <div className="text-[10px] uppercase tracking-wider text-zinc-500">Total Levels</div>
            <div className="font-bold text-zinc-100 mt-0.5">
              {enrichedTiers.length} {enrichedTiers.length === 1 ? 'tier' : 'tiers'}
            </div>
          </div>
          <div className="px-3 py-2 rounded-lg bg-zinc-900/70 border border-zinc-800/80">
            <div className="text-[10px] uppercase tracking-wider text-zinc-500">
              Full Upgrade Mats
            </div>
            <div className="font-bold text-zinc-200 mt-0.5">
              {totals.totalUnits}× units ({totals.totalCost.toLocaleString()}g)
            </div>
          </div>
          <div className="px-3 py-2 rounded-lg bg-zinc-900/70 border border-amber-500/25">
            <div className="text-[10px] uppercase tracking-wider text-amber-400/85">
              Full Upgrade Price
            </div>
            <div className="font-bold text-amber-200 mt-0.5">
              {totals.totalSell.toLocaleString()}g
            </div>
          </div>
          <div className="px-3 py-2 rounded-lg bg-zinc-900/70 border border-zinc-800/80">
            <div className="text-[10px] uppercase tracking-wider text-zinc-500">
              Full Upgrade Profit
            </div>
            <div
              className={`font-bold mt-0.5 ${
                totals.totalProfit >= 0 ? 'text-emerald-400' : 'text-red-400'
              }`}
            >
              {totals.totalProfit >= 0 ? '+' : ''}
              {totals.totalProfit.toLocaleString()}g
            </div>
          </div>
        </div>
      </div>

      {/* Tier List */}
      {enrichedTiers.length === 0 ? (
        <div className="p-8 rounded-xl bg-zinc-950/60 border border-dashed border-zinc-800 text-center space-y-3">
          <Sparkles className="w-7 h-7 text-amber-400/75 mx-auto" />
          <div className="space-y-1">
            <p className="text-xs font-semibold text-zinc-200">No upgrade tiers configured</p>
            <p className="text-[11px] text-zinc-500 max-w-md mx-auto">
              Add tiers below to set the material amount and pricing for each weapon upgrade level.
            </p>
          </div>
          {canEditRecipes && (
            <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => addWeaponUpgradeTier()}
                className="px-3.5 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-zinc-950 font-bold text-xs cursor-pointer transition-colors"
              >
                + Add Tier 1
              </button>
              <button
                type="button"
                onClick={() => setWeaponUpgradeTierCount(4)}
                className="px-3.5 py-2 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-zinc-200 font-semibold text-xs cursor-pointer transition-colors"
              >
                Start with 4 Tiers
              </button>
              <button
                type="button"
                onClick={() => applyWeaponUpgradePreset(SKYRIM_TEMPER_NAMES)}
                className="px-3.5 py-2 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 text-amber-200 font-semibold text-xs cursor-pointer transition-colors"
              >
                6 Tiers (Fine → Legendary)
              </button>
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-2.5">
          {enrichedTiers.map((tier, idx) => (
            <div
              key={tier.id}
              className="p-3.5 rounded-xl bg-zinc-950/80 border border-zinc-800/90 hover:border-zinc-700/90 transition-colors flex flex-wrap items-center justify-between gap-3"
            >
              {/* Left: Tier Badge + Editable Name */}
              <div className="flex items-center gap-2 min-w-[160px] flex-1">
                <span className="px-2 py-0.5 rounded bg-amber-500/20 border border-amber-500/40 text-[10px] font-bold uppercase tracking-wider text-amber-300 shrink-0 tabular-nums">
                  T{idx + 1}
                </span>
                {canEditRecipes ? (
                  <input
                    type="text"
                    value={tier.name}
                    onChange={(e) => renameWeaponUpgradeTier(tier.id, e.target.value)}
                    placeholder={`Tier ${idx + 1}`}
                    className="w-full max-w-[180px] px-2 py-1 rounded bg-zinc-900/70 hover:bg-zinc-900 focus:bg-zinc-900 border border-zinc-800/80 focus:border-amber-500/50 text-xs font-serif font-bold text-zinc-100 focus:outline-none"
                  />
                ) : (
                  <span className="text-xs font-serif font-bold text-zinc-100">{tier.name}</span>
                )}
              </div>

              {/* Center: Single Material Selector + Quantity Stepper */}
              <div className="flex flex-wrap items-center gap-2">
                {canEditRecipes ? (
                  <select
                    value={tier.materialId || ''}
                    onChange={(e) => setWeaponUpgradeTierMaterial(tier.id, e.target.value)}
                    title="Material used for this level (defaults to the active bench material)"
                    className={`max-w-[220px] px-2 py-1 rounded-lg border text-xs font-medium focus:outline-none cursor-pointer ${
                      tier.hasOwnMaterial
                        ? 'bg-sky-500/10 border-sky-500/45 text-sky-200'
                        : 'bg-zinc-900 border-zinc-800 focus:border-amber-500/60 text-zinc-200'
                    }`}
                  >
                    <option value="" className="bg-zinc-950 text-amber-200">
                      Bench Material ({activeMaterial?.name || 'Any'})
                    </option>
                    {materialsByCategory.map((group) => (
                      <optgroup
                        key={group.category}
                        label={group.category}
                        className="bg-zinc-950 text-zinc-400"
                      >
                        {group.items.map((m) => (
                          <option key={m.id} value={m.id} className="bg-zinc-950 text-zinc-100">
                            {m.name} ({m.buyPrice}g)
                          </option>
                        ))}
                      </optgroup>
                    ))}
                  </select>
                ) : (
                  <span className="text-xs text-zinc-300">{tier.materialName}</span>
                )}

                <div className="flex items-center gap-1">
                  {canEditRecipes ? (
                    <>
                      <button
                        type="button"
                        disabled={tier.qty <= 1}
                        onClick={() => stepWeaponUpgradeTierQty(tier.id, -1)}
                        title="Decrease material amount"
                        className="p-1 rounded bg-zinc-900 hover:bg-zinc-800 disabled:opacity-35 border border-zinc-800 text-zinc-300 cursor-pointer disabled:cursor-not-allowed"
                      >
                        <Minus className="w-3 h-3" />
                      </button>
                      <EditableNumberInput
                        value={tier.qty}
                        min={1}
                        max={99999}
                        onCommit={(val) => setWeaponUpgradeTierQty(tier.id, val)}
                        title="Amount of material required for this level"
                        className="w-14 py-0.5 px-1.5 rounded bg-zinc-900 border border-zinc-700 focus:border-amber-500 text-center text-xs font-bold text-amber-200 tabular-nums focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => stepWeaponUpgradeTierQty(tier.id, 1)}
                        title="Increase material amount"
                        className="p-1 rounded bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-300 cursor-pointer"
                      >
                        <Plus className="w-3 h-3" />
                      </button>
                    </>
                  ) : (
                    <span className="px-2 py-0.5 rounded bg-zinc-900 border border-zinc-800 text-xs font-bold text-amber-200 tabular-nums">
                      ×{tier.qty}
                    </span>
                  )}
                </div>
              </div>

              {/* Right: Cost, Auto/Manual Sell Price, Profit, Delete */}
              <div className="flex flex-wrap items-center gap-3 text-[11px] tabular-nums shrink-0 ml-auto">
                <div className="text-zinc-400">
                  Cost: <strong className="text-zinc-200">{tier.materialCost}g</strong>
                </div>

                {canEditRecipes ? (
                  <div className="flex items-center gap-1">
                    {tier.useCustomPrice ? (
                      <button
                        type="button"
                        onClick={() => resetWeaponUpgradeTierAutoPrice(tier.id)}
                        title={`Manual price active — reset to auto (${tier.autoSellPrice}g)`}
                        className="p-0.5 rounded text-amber-400 hover:text-zinc-100 hover:bg-zinc-800 cursor-pointer"
                      >
                        <RotateCcw className="w-3 h-3" />
                      </button>
                    ) : (
                      <span className="text-[9px] uppercase font-bold text-zinc-500">Auto</span>
                    )}
                    <div className="relative">
                      <EditableNumberInput
                        value={tier.sellPrice}
                        min={0}
                        onCommit={(val) => setWeaponUpgradeTierManualPrice(tier.id, val)}
                        title={
                          tier.useCustomPrice
                            ? `Manual price (Auto would be ${tier.autoSellPrice}g)`
                            : 'Type to manually override upgrade price for this tier'
                        }
                        className={`w-16 pl-1.5 pr-4 py-0.5 rounded text-right text-xs font-bold focus:outline-none ${
                          tier.useCustomPrice
                            ? 'bg-amber-500/15 border border-amber-500/60 text-amber-200'
                            : 'bg-zinc-900 border border-zinc-800 focus:border-amber-500/60 text-amber-300'
                        }`}
                      />
                      <span className="absolute right-1.5 top-1/2 -translate-y-1/2 text-[10px] text-zinc-500 pointer-events-none">
                        g
                      </span>
                    </div>
                  </div>
                ) : (
                  <div className="text-amber-300 font-bold">Sell: {tier.sellPrice}g</div>
                )}

                <div
                  className={`text-[10px] font-semibold min-w-[38px] text-right ${
                    tier.profit >= 0 ? 'text-emerald-400' : 'text-red-400'
                  }`}
                >
                  {tier.profit >= 0 ? `+${tier.profit}g` : `${tier.profit}g`}
                </div>

                {canEditRecipes && (
                  <button
                    type="button"
                    onClick={() => removeWeaponUpgradeTier(tier.id)}
                    title={`Remove ${tier.name}`}
                    className="p-1.5 rounded-lg bg-zinc-900 hover:bg-red-950/70 border border-zinc-800 text-zinc-400 hover:text-red-300 cursor-pointer transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          ))}

          {canEditRecipes && tiers.length < 25 && (
            <button
              type="button"
              onClick={() => addWeaponUpgradeTier()}
              className="w-full py-2.5 px-4 rounded-xl border border-dashed border-zinc-700 hover:border-amber-500/50 bg-zinc-950/50 hover:bg-amber-500/10 text-zinc-300 hover:text-amber-200 text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Tier {tiers.length + 1}</span>
            </button>
          )}
        </div>
      )}
    </div>
  );
}
