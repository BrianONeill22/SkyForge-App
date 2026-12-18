import React, { useState, useMemo, useEffect } from 'react';
import {
  Anvil,
  ArrowRight,
  Check,
  Hammer,
  Minus,
  Plus,
  RotateCcw,
  Sparkles,
  Swords,
  Trash2
} from 'lucide-react';
import {
  useForgeAuth,
  useForgeLedgerContext,
  useForgeToast
} from '../../context/ForgeContext';
import {
  resolveWeaponUpgradeTiers,
  summarizeUpgradeSlice,
  guessUpgradeMaterialForWeapon
} from '../../utils/pricing';
import EditableNumberInput from '../common/EditableNumberInput';
import UpgradePresetsBar from '../common/UpgradePresetsBar';

function GoldPrice({ amount, size = 'lg' }) {
  const num = Number(amount || 0);
  if (num <= 0) {
    return (
      <span
        title="Set a material cost in the Vault to calculate price"
        className={`font-medium text-zinc-600 select-none ${
          size === 'lg' ? 'text-base leading-none' : 'text-xs leading-none'
        }`}
      >
        —
      </span>
    );
  }
  const numberSize =
    size === 'lg'
      ? 'text-[19px] font-bold tracking-tight leading-none'
      : size === 'md'
      ? 'text-[15px] font-bold tracking-tight leading-none'
      : 'text-[13px] font-semibold leading-none';
  const unitSize =
    size === 'lg' ? 'text-[11px] font-bold ml-0.5' : 'text-[10.5px] font-semibold ml-0.5';

  return (
    <span className="inline-flex items-baseline tabular-nums">
      <span className={`${numberSize} text-amber-100`}>{num.toLocaleString()}</span>
      <span className={`${unitSize} text-amber-400/80`}>g</span>
    </span>
  );
}

export default function PublicUpgradesSection({
  viewMode = 'cards',
  cartQuantities = {},
  onAddUpgradeToCart,
  onStepCartQty
}) {
  const {
    enrichedCatalog,
    resolvedMaterials,
    materialMap,
    profitMarginPct,
    lowCostThreshold,
    lowCostFlatProfit,
    weaponUpgrades,
    setWeaponUpgradeDefaultMaterial,
    addWeaponUpgradeTier,
    removeWeaponUpgradeTier,
    renameWeaponUpgradeTier,
    setWeaponUpgradeTierQty,
    stepWeaponUpgradeTierQty,
    setWeaponUpgradeTierMaterial,
    setWeaponUpgradeTierManualPrice,
    resetWeaponUpgradeTierAutoPrice,
    saveWeaponUpgradePreset,
    updateWeaponUpgradePreset,
    loadWeaponUpgradePreset,
    renameWeaponUpgradePreset,
    deleteWeaponUpgradePreset
  } = useForgeLedgerContext();
  const { workerProfile, canEditRecipes } = useForgeAuth();
  const { showToast } = useForgeToast();

  const canEdit = Boolean(workerProfile && canEditRecipes);

  const ledgerTiers = useMemo(
    () => (Array.isArray(weaponUpgrades?.tiers) ? weaponUpgrades.tiers : []),
    [weaponUpgrades]
  );

  const presets = useMemo(
    () => (Array.isArray(weaponUpgrades?.presets) ? weaponUpgrades.presets : []),
    [weaponUpgrades]
  );

  const [visitorPresetId, setVisitorPresetId] = useState(
    () => weaponUpgrades?.activePresetId || ''
  );

  const activePresetId = canEdit ? weaponUpgrades?.activePresetId || '' : visitorPresetId;

  const visitorPreset = useMemo(
    () => (!canEdit && visitorPresetId ? presets.find((p) => p.id === visitorPresetId) || null : null),
    [canEdit, visitorPresetId, presets]
  );

  const tiers = visitorPreset ? visitorPreset.tiers : ledgerTiers;

  const defaultMaterialId = useMemo(() => {
    const saved = weaponUpgrades?.defaultMaterialId;
    if (saved && materialMap[saved]) return saved;
    const firstIngot = resolvedMaterials.find(
      (m) => m.category === 'Smelted Ingots' || String(m.id).endsWith('_ingot')
    );
    return firstIngot?.id || resolvedMaterials[0]?.id || '';
  }, [weaponUpgrades, materialMap, resolvedMaterials]);

  const [selectedMaterialId, setSelectedMaterialId] = useState(defaultMaterialId);
  const [weaponLabel, setWeaponLabel] = useState('');
  const [fromLevel, setFromLevel] = useState(0);
  const [toLevel, setToLevel] = useState(() => (tiers.length > 0 ? 1 : 0));

  // Keep selected material valid if materials load/change
  useEffect(() => {
    if (!selectedMaterialId || !materialMap[selectedMaterialId]) {
      if (defaultMaterialId) setSelectedMaterialId(defaultMaterialId);
    }
  }, [selectedMaterialId, materialMap, defaultMaterialId]);

  // Keep From/To levels within bounds when tiers are added or removed
  useEffect(() => {
    if (tiers.length === 0) {
      setFromLevel(0);
      setToLevel(0);
      return;
    }
    setFromLevel((prev) => Math.max(0, Math.min(tiers.length - 1, prev)));
    setToLevel((prev) => {
      const clamped = Math.max(1, Math.min(tiers.length, prev || 1));
      return clamped;
    });
  }, [tiers.length]);

  useEffect(() => {
    if (tiers.length > 0 && toLevel <= fromLevel) {
      setToLevel(Math.min(tiers.length, fromLevel + 1));
    }
  }, [fromLevel, toLevel, tiers.length]);

  const catalogWeapons = useMemo(
    () =>
      enrichedCatalog.filter(
        (item) => item.category === 'Weapons' && (item.bundleItems || []).length === 0
      ),
    [enrichedCatalog]
  );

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

  const quickPickMaterials = useMemo(() => {
    return resolvedMaterials.filter(
      (m) =>
        m.category === 'Smelted Ingots' ||
        String(m.id).endsWith('_ingot') ||
        m.id === 'mat_leather' ||
        m.id === 'mat_dragon_scales'
    );
  }, [resolvedMaterials]);

  const activeMaterial = selectedMaterialId ? materialMap[selectedMaterialId] || null : null;

  const enrichedTiers = useMemo(
    () =>
      resolveWeaponUpgradeTiers({
        tiers,
        activeMaterialId: selectedMaterialId,
        materialMap,
        profitMarginPct,
        lowCostThreshold,
        lowCostFlatProfit
      }),
    [tiers, selectedMaterialId, materialMap, profitMarginPct, lowCostThreshold, lowCostFlatProfit]
  );

  const rangeSummary = useMemo(
    () => summarizeUpgradeSlice(enrichedTiers, fromLevel, toLevel),
    [enrichedTiers, fromLevel, toLevel]
  );

  const handleWeaponInputChange = (val) => {
    setWeaponLabel(val);
    const trimmed = val.trim().toLowerCase();
    if (!trimmed) return;
    const exactWeapon = catalogWeapons.find((w) => w.name.toLowerCase() === trimmed);
    if (exactWeapon) {
      const guessed = guessUpgradeMaterialForWeapon(exactWeapon, resolvedMaterials);
      if (guessed && materialMap[guessed]) {
        setSelectedMaterialId(guessed);
      }
    }
  };

  const makeSingleTierCartId = (tier) => {
    const weaponSlug = weaponLabel.trim().toLowerCase().replace(/[^a-z0-9]+/g, '_') || 'weapon';
    return `upg_tier_${tier.id}_${tier.effectiveMaterialId || 'none'}_q${tier.qty}_${weaponSlug}`;
  };

  const handleAddSingleTier = (tier) => {
    const prefix = weaponLabel.trim() ? `${weaponLabel.trim()} Upgrade` : 'Weapon Upgrade';
    const matNote = tier.material?.name ? ` • ${tier.qty}× ${tier.material.name}` : '';
    const item = {
      id: makeSingleTierCartId(tier),
      name: `${prefix}: ${tier.name}${matNote}`,
      category: 'Upgrades',
      subCategory: tier.material?.name || 'Bench Upgrade',
      sellPrice: tier.sellPrice,
      buyFromCustomerPrice: 0,
      materialCost: tier.materialCost,
      totalMaterialsMap: tier.totalMaterialsMap,
      stock: 0,
      packSize: 1
    };
    onAddUpgradeToCart(item);
  };

  const handleAddRangeUpgrade = () => {
    if (rangeSummary.includedTiers.length === 0) return;
    const fromLabel = fromLevel === 0 ? 'Base' : enrichedTiers[fromLevel - 1]?.name || `Tier ${fromLevel}`;
    const toLabel = enrichedTiers[toLevel - 1]?.name || `Tier ${toLevel}`;
    const prefix = weaponLabel.trim() ? `${weaponLabel.trim()} Upgrade` : 'Weapon Upgrade';
    const matsText = rangeSummary.materialLines.map((m) => `${m.qty}× ${m.name}`).join(', ');
    const weaponSlug = weaponLabel.trim().toLowerCase().replace(/[^a-z0-9]+/g, '_') || 'weapon';
    const matsKey = rangeSummary.materialLines.map((m) => `${m.materialId}_${m.qty}`).join('-');

    const item = {
      id: `upg_range_${fromLevel}_${toLevel}_${matsKey}_${weaponSlug}`,
      name:
        fromLevel + 1 === toLevel
          ? `${prefix}: ${toLabel}${matsText ? ` (${matsText})` : ''}`
          : `${prefix}: ${fromLabel} → ${toLabel}${matsText ? ` (${matsText})` : ''}`,
      category: 'Upgrades',
      subCategory: activeMaterial?.name || 'Bench Upgrade',
      sellPrice: rangeSummary.sellPrice,
      buyFromCustomerPrice: 0,
      materialCost: rangeSummary.materialCost,
      totalMaterialsMap: rangeSummary.totalMaterialsMap,
      stock: 0,
      packSize: 1
    };
    onAddUpgradeToCart(item);
    showToast(`Added ${item.name} to satchel!`);
  };

  const handleSelectPreset = (preset) => {
    if (!preset) return;
    if (canEdit) {
      loadWeaponUpgradePreset(preset.id);
    } else {
      setVisitorPresetId(preset.id);
    }
    if (preset.defaultMaterialId && materialMap[preset.defaultMaterialId]) {
      setSelectedMaterialId(preset.defaultMaterialId);
    }
  };

  const isDifferentFromSavedDefault =
    Boolean(selectedMaterialId) && selectedMaterialId !== weaponUpgrades?.defaultMaterialId;

  return (
    <div className="space-y-5">
      {/* Saved Upgrade Presets Bar (Fast 1-Click Switching) */}
      <UpgradePresetsBar
        presets={presets}
        activePresetId={activePresetId}
        currentMaterialId={selectedMaterialId}
        currentTiers={tiers}
        materialMap={materialMap}
        canEdit={canEdit}
        onSelectPreset={handleSelectPreset}
        onSaveNewPreset={(name) =>
          saveWeaponUpgradePreset(name, {
            defaultMaterialId: selectedMaterialId,
            tiers
          })
        }
        onUpdatePreset={(presetId) =>
          updateWeaponUpgradePreset(presetId, {
            defaultMaterialId: selectedMaterialId,
            tiers
          })
        }
        onRenamePreset={renameWeaponUpgradePreset}
        onDeletePreset={deleteWeaponUpgradePreset}
      />

      {/* Bench Workspace Card */}
      <section className="relative overflow-hidden rounded-2xl border border-amber-500/25 bg-gradient-to-br from-[#191613] via-[#131317] to-[#101014] p-4 sm:p-5 shadow-xl shadow-black/40 space-y-4">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-amber-400/55 to-transparent"
        />

        {/* Header Row */}
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <div className="p-1.5 rounded-lg bg-amber-500/15 border border-amber-500/35 text-amber-300">
                <Anvil className="w-4 h-4" />
              </div>
              <h3 className="font-display text-lg font-bold text-amber-100 tracking-[0.04em]">
                Weapon Upgrade Bench
              </h3>
              <span className="px-2 py-0.5 rounded-full bg-zinc-900 border border-zinc-800 text-[10px] font-semibold text-zinc-400 tabular-nums">
                {enrichedTiers.length} {enrichedTiers.length === 1 ? 'tier' : 'tiers'}
              </span>
            </div>
            <p className="text-xs text-zinc-400 max-w-2xl">
              Bring a weapon to the bench, choose the upgrade material it takes, and view live
              per-level or full upgrade pricing.
            </p>
          </div>

          {canEdit && (
            <button
              type="button"
              disabled={tiers.length >= 25}
              onClick={() => addWeaponUpgradeTier()}
              className="px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-40 text-zinc-950 font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer transition-colors shadow-md shadow-amber-500/20"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Tier</span>
            </button>
          )}
        </div>

        {/* Bench Controls Grid: Weapon (Optional) + Upgrade Material */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 pt-3 border-t border-zinc-800/80">
          {/* Material Selector (Primary) */}
          <div className="lg:col-span-7 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="text-[11px] font-bold uppercase tracking-[0.12em] text-amber-300/90 flex items-center gap-1.5">
                <Hammer className="w-3.5 h-3.5 text-amber-400" />
                <span>Upgrade Material</span>
              </label>
              <div className="flex items-center gap-2 text-[11px] tabular-nums">
                {activeMaterial && (
                  <span className="text-zinc-400">
                    <strong className="text-zinc-200">{activeMaterial.buyPrice}g</strong>/ea
                    {workerProfile && (
                      <>
                        {' '}
                        • Vault:{' '}
                        <strong className="text-amber-300">{activeMaterial.stock}</strong>
                      </>
                    )}
                  </span>
                )}
                {canEdit && isDifferentFromSavedDefault && (
                  <button
                    type="button"
                    onClick={() => {
                      setWeaponUpgradeDefaultMaterial(selectedMaterialId);
                      showToast(`Saved ${activeMaterial?.name || 'material'} as default bench material.`);
                    }}
                    className="px-2 py-0.5 rounded-md bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 text-[10px] font-semibold text-amber-200 inline-flex items-center gap-1 cursor-pointer transition-colors"
                  >
                    <Check className="w-2.5 h-2.5" />
                    <span>Set Default</span>
                  </button>
                )}
              </div>
            </div>

            <select
              aria-label="Select upgrade material"
              value={selectedMaterialId}
              onChange={(e) => setSelectedMaterialId(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-zinc-950/95 border border-amber-500/40 hover:border-amber-400/70 focus:border-amber-400 text-xs font-semibold text-amber-100 focus:outline-none cursor-pointer transition-colors"
            >
              {materialsByCategory.map((group) => (
                <optgroup
                  key={group.category}
                  label={group.category}
                  className="bg-zinc-950 text-zinc-400"
                >
                  {group.items.map((m) => (
                    <option key={m.id} value={m.id} className="bg-zinc-950 text-zinc-100">
                      {m.name} ({m.buyPrice}g/ea{workerProfile ? ` • Vault: ${m.stock}` : ''})
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>

            {/* Quick-Pick Material Chips */}
            {quickPickMaterials.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pt-0.5">
                {quickPickMaterials.map((m) => {
                  const selected = m.id === selectedMaterialId;
                  const shortName = m.name
                    .replace(/\s+Metal\s+Ingot$/i, '')
                    .replace(/\s+Ingot$/i, '')
                    .replace(/^Refined\s+/i, '');
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setSelectedMaterialId(m.id)}
                      className={`px-2 py-1 rounded-lg text-[11px] font-medium transition-all cursor-pointer ${
                        selected
                          ? 'bg-amber-500/20 border border-amber-400/60 text-amber-100 shadow-xs shadow-amber-500/10'
                          : 'bg-zinc-950/80 border border-zinc-800/90 text-zinc-400 hover:text-zinc-200 hover:border-zinc-700'
                      }`}
                    >
                      {shortName}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Optional Weapon Brought to Bench */}
          <div className="lg:col-span-5 space-y-2">
            <label className="text-[11px] font-bold uppercase tracking-[0.12em] text-zinc-400 flex items-center gap-1.5">
              <Swords className="w-3.5 h-3.5 text-zinc-400" />
              <span>Weapon Brought to Bench (Optional)</span>
            </label>
            <input
              type="text"
              list="skyforge-bench-weapons"
              value={weaponLabel}
              onChange={(e) => handleWeaponInputChange(e.target.value)}
              placeholder="e.g. Steel Greatsword, Ebony Bow..."
              className="w-full px-3 py-2 rounded-xl bg-zinc-950/95 border border-zinc-800 hover:border-zinc-700 focus:border-amber-500/60 text-xs text-zinc-100 placeholder:text-zinc-500 focus:outline-none transition-colors"
            />
            <datalist id="skyforge-bench-weapons">
              {catalogWeapons.map((w) => (
                <option key={w.id} value={w.name} />
              ))}
            </datalist>
            <p className="text-[11px] text-zinc-500 leading-relaxed">
              Picking a catalog weapon auto-suggests its ingot, and you can switch the material to
              any Vault resource anytime.
            </p>
          </div>
        </div>

        {/* Multi-Tier Bench Calculator Strip (From Level → To Level) */}
        {enrichedTiers.length > 0 && (
          <div className="p-3.5 rounded-xl bg-zinc-950/85 border border-zinc-800/90 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[10px] font-bold uppercase tracking-[0.14em] text-zinc-500 mr-1">
                Upgrade Path
              </span>
              <select
                aria-label="Starting weapon level"
                value={fromLevel}
                onChange={(e) => setFromLevel(Number(e.target.value))}
                className="px-2.5 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 focus:border-amber-500/60 text-xs font-semibold text-zinc-200 focus:outline-none cursor-pointer"
              >
                <option value={0}>Base (Unupgraded)</option>
                {enrichedTiers.slice(0, -1).map((t, idx) => (
                  <option key={t.id} value={idx + 1}>
                    T{idx + 1}: {t.name}
                  </option>
                ))}
              </select>

              <ArrowRight className="w-3.5 h-3.5 text-amber-400 shrink-0" />

              <select
                aria-label="Target weapon level"
                value={toLevel}
                onChange={(e) => setToLevel(Number(e.target.value))}
                className="px-2.5 py-1.5 rounded-lg bg-zinc-900 border border-amber-500/45 focus:border-amber-400 text-xs font-semibold text-amber-200 focus:outline-none cursor-pointer"
              >
                {enrichedTiers.map((t, idx) => {
                  const lvl = idx + 1;
                  if (lvl <= fromLevel) return null;
                  return (
                    <option key={t.id} value={lvl}>
                      T{lvl}: {t.name}
                    </option>
                  );
                })}
              </select>

              <div className="flex flex-wrap items-center gap-1.5 pl-1">
                {rangeSummary.materialLines.map((line) => (
                  <span
                    key={line.materialId}
                    className="px-2 py-1 rounded-lg bg-zinc-900 border border-zinc-800 text-[11px] font-semibold text-zinc-200 tabular-nums"
                  >
                    <strong className="text-amber-300">{line.qty}×</strong> {line.name}
                  </span>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between lg:justify-end gap-3.5 pt-2.5 lg:pt-0 border-t lg:border-t-0 border-zinc-800/80">
              <div className="text-right">
                <div className="text-[9px] font-bold uppercase tracking-[0.12em] text-amber-400/85 leading-none mb-1">
                  Bench Total ({rangeSummary.includedTiers.length}{' '}
                  {rangeSummary.includedTiers.length === 1 ? 'level' : 'levels'})
                </div>
                <GoldPrice amount={rangeSummary.sellPrice} size="lg" />
              </div>

              <button
                type="button"
                onClick={handleAddRangeUpgrade}
                className="px-4 py-2 rounded-xl bg-gradient-to-b from-amber-400 to-amber-500 hover:from-amber-300 hover:to-amber-400 text-zinc-950 font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer transition-all shadow-md shadow-amber-500/20 shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add to Satchel</span>
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Per-Tier Breakdown */}
      {enrichedTiers.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-zinc-800 bg-[#131317]/85 p-12 text-center space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-zinc-900/90 border border-zinc-800 flex items-center justify-center mx-auto text-amber-500/70">
            <Sparkles className="w-5 h-5" />
          </div>
          <div className="space-y-1">
            <p className="font-display text-base font-bold text-zinc-200 tracking-wide">
              No Upgrade Tiers Configured Yet
            </p>
            <p className="text-xs text-zinc-500">
              {canEdit
                ? 'Add your first upgrade tier below to set how much material each level takes.'
                : 'Upgrade tiers have not been posted by the Skyforge yet.'}
            </p>
          </div>
          {canEdit && (
            <button
              type="button"
              onClick={() => addWeaponUpgradeTier()}
              className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-zinc-950 font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Tier 1</span>
            </button>
          )}
        </div>
      ) : viewMode === 'cards' ? (
        /* BOARD / CARD VIEW */
        <section className="space-y-3.5">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5">
            {enrichedTiers.map((tier, idx) => {
              const cartId = makeSingleTierCartId(tier);
              const inCartQty = cartQuantities[cartId] || 0;

              return (
                <article
                  key={tier.id}
                  className={`group relative overflow-hidden rounded-xl border flex flex-col justify-between transition-all duration-200 ${
                    inCartQty > 0
                      ? 'forge-card-selected border-amber-500/65'
                      : 'forge-card border-zinc-800/90 hover:border-amber-500/40'
                  }`}
                >
                  <div
                    aria-hidden="true"
                    className={`h-[2px] w-full bg-gradient-to-r ${
                      inCartQty > 0
                        ? 'from-amber-400 via-amber-500/80 to-transparent'
                        : 'from-amber-500/55 via-zinc-700/20 to-transparent'
                    }`}
                  />

                  <div className="relative p-4 flex-1 flex flex-col justify-between gap-3.5">
                    {/* Top: Tier Badge + Editable Name + Remove */}
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0 flex-1">
                          <span className="px-2 py-0.5 rounded-md bg-amber-500/20 border border-amber-500/45 text-[10px] font-bold uppercase tracking-wider text-amber-200 shrink-0 tabular-nums">
                            T{idx + 1}
                          </span>
                          {canEdit ? (
                            <input
                              type="text"
                              value={tier.name}
                              onChange={(e) => renameWeaponUpgradeTier(tier.id, e.target.value)}
                              placeholder={`Tier ${idx + 1}`}
                              className="w-full min-w-0 px-1.5 py-0.5 rounded bg-transparent hover:bg-zinc-900 focus:bg-zinc-900 border border-transparent hover:border-zinc-800 focus:border-amber-500/50 text-sm font-semibold text-zinc-100 focus:outline-none"
                            />
                          ) : (
                            <h4 className="text-[15px] font-semibold text-zinc-100 truncate">
                              {tier.name}
                            </h4>
                          )}
                        </div>

                        {canEdit && (
                          <button
                            type="button"
                            onClick={() => removeWeaponUpgradeTier(tier.id)}
                            title={`Remove ${tier.name}`}
                            className="p-1 rounded-lg text-zinc-500 hover:text-red-300 hover:bg-red-950/60 cursor-pointer transition-colors shrink-0"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>

                      {/* Material & Amount Row */}
                      <div className="p-2.5 rounded-lg bg-zinc-950/75 border border-zinc-800/80 space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[10px] uppercase tracking-wider font-semibold text-zinc-500">
                            Material
                          </span>
                          {canEdit ? (
                            <select
                              aria-label={`Material for ${tier.name}`}
                              value={tier.materialId || ''}
                              onChange={(e) =>
                                setWeaponUpgradeTierMaterial(tier.id, e.target.value)
                              }
                              className={`max-w-[165px] px-1.5 py-0.5 rounded border text-[11px] font-medium focus:outline-none cursor-pointer ${
                                tier.hasOwnMaterial
                                  ? 'bg-sky-500/10 border-sky-500/45 text-sky-200'
                                  : 'bg-zinc-900 border-zinc-800 text-zinc-200'
                              }`}
                            >
                              <option value="" className="bg-zinc-950 text-amber-200">
                                Bench ({activeMaterial?.name || 'Any'})
                              </option>
                              {materialsByCategory.map((group) => (
                                <optgroup
                                  key={group.category}
                                  label={group.category}
                                  className="bg-zinc-950 text-zinc-400"
                                >
                                  {group.items.map((m) => (
                                    <option
                                      key={m.id}
                                      value={m.id}
                                      className="bg-zinc-950 text-zinc-100"
                                    >
                                      {m.name} ({m.buyPrice}g)
                                    </option>
                                  ))}
                                </optgroup>
                              ))}
                            </select>
                          ) : (
                            <span className="text-xs font-medium text-zinc-200 truncate">
                              {tier.materialName}
                            </span>
                          )}
                        </div>

                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[10px] uppercase tracking-wider font-semibold text-zinc-500">
                            Amount
                          </span>
                          {canEdit ? (
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                disabled={tier.qty <= 1}
                                onClick={() => stepWeaponUpgradeTierQty(tier.id, -1)}
                                className="p-1 rounded bg-zinc-900 hover:bg-zinc-800 disabled:opacity-35 border border-zinc-800 text-zinc-300 cursor-pointer disabled:cursor-not-allowed"
                              >
                                <Minus className="w-3 h-3" />
                              </button>
                              <EditableNumberInput
                                value={tier.qty}
                                min={1}
                                max={99999}
                                onCommit={(val) => setWeaponUpgradeTierQty(tier.id, val)}
                                title="Set material amount for this level"
                                className="w-12 py-0.5 px-1 rounded bg-zinc-900 border border-zinc-700 focus:border-amber-500 text-center text-xs font-bold text-amber-200 tabular-nums focus:outline-none"
                              />
                              <button
                                type="button"
                                onClick={() => stepWeaponUpgradeTierQty(tier.id, 1)}
                                className="p-1 rounded bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-300 cursor-pointer"
                              >
                                <Plus className="w-3 h-3" />
                              </button>
                            </div>
                          ) : (
                            <span className="text-xs font-bold text-amber-200 tabular-nums">
                              ×{tier.qty}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Footer: Price & Add to Satchel */}
                    <div className="pt-3 border-t border-zinc-800/75 flex items-end justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-1.5 mb-1">
                          <span className="text-[9px] font-bold uppercase tracking-[0.12em] text-amber-400/85 leading-none">
                            Upgrade Price
                          </span>
                          {canEdit && tier.useCustomPrice && (
                            <button
                              type="button"
                              onClick={() => resetWeaponUpgradeTierAutoPrice(tier.id)}
                              title={`Manual price active — reset to auto (${tier.autoSellPrice}g)`}
                              className="text-amber-400 hover:text-zinc-100 cursor-pointer"
                            >
                              <RotateCcw className="w-2.5 h-2.5" />
                            </button>
                          )}
                        </div>
                        {canEdit ? (
                          <div className="flex items-baseline gap-1.5">
                            <div className="relative">
                              <EditableNumberInput
                                value={tier.sellPrice}
                                min={0}
                                onCommit={(val) => setWeaponUpgradeTierManualPrice(tier.id, val)}
                                title={
                                  tier.useCustomPrice
                                    ? `Manual price (Auto: ${tier.autoSellPrice}g)`
                                    : 'Auto-calculated — type to override manually'
                                }
                                className={`w-20 pl-2 pr-5 py-0.5 rounded-lg text-right text-sm font-bold tabular-nums focus:outline-none ${
                                  tier.useCustomPrice
                                    ? 'bg-amber-500/15 border border-amber-500/60 text-amber-200'
                                    : 'bg-zinc-950/90 border border-zinc-800 focus:border-amber-500/60 text-amber-100'
                                }`}
                              />
                              <span className="absolute right-1.5 top-1/2 -translate-y-1/2 text-[10px] text-amber-400/80 pointer-events-none">
                                g
                              </span>
                            </div>
                          </div>
                        ) : (
                          <GoldPrice amount={tier.sellPrice} size="lg" />
                        )}
                        {idx > 0 && (
                          <div className="text-[10px] text-zinc-500 mt-1 tabular-nums">
                            Base → T{idx + 1}: {tier.cumulativeSellPrice.toLocaleString()}g
                          </div>
                        )}
                      </div>

                      {inCartQty > 0 ? (
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => onStepCartQty(cartId, -1)}
                            className="p-1.5 rounded-lg bg-zinc-900/95 hover:bg-zinc-800 border border-zinc-700 text-zinc-200 cursor-pointer"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                          <span className="min-w-[30px] text-center px-1.5 py-1 rounded-lg bg-gradient-to-b from-amber-400 to-amber-500 text-zinc-950 font-extrabold text-xs tabular-nums">
                            ×{inCartQty}
                          </span>
                          <button
                            type="button"
                            onClick={() => onStepCartQty(cartId, 1)}
                            className="p-1.5 rounded-lg bg-zinc-900/95 hover:bg-zinc-800 border border-zinc-700 text-zinc-200 cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleAddSingleTier(tier)}
                          className="px-3 py-1.5 rounded-lg bg-zinc-900/90 hover:bg-amber-500 border border-zinc-700/80 hover:border-amber-400 text-zinc-200 hover:text-zinc-950 font-semibold text-xs inline-flex items-center gap-1 transition-all cursor-pointer shrink-0"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>Add</span>
                        </button>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}

            {canEdit && tiers.length < 25 && (
              <button
                type="button"
                onClick={() => addWeaponUpgradeTier()}
                className="min-h-[168px] rounded-xl border border-dashed border-zinc-700/90 hover:border-amber-500/55 bg-zinc-950/40 hover:bg-amber-500/[0.06] text-zinc-400 hover:text-amber-200 flex flex-col items-center justify-center gap-2 cursor-pointer transition-all"
              >
                <div className="p-2.5 rounded-xl bg-zinc-900/90 border border-zinc-800">
                  <Plus className="w-4 h-4" />
                </div>
                <span className="text-xs font-semibold">Add Tier {tiers.length + 1}</span>
              </button>
            )}
          </div>
        </section>
      ) : (
        /* COMPACT LEDGER TABLE VIEW */
        <section className="space-y-2.5">
          <div className="rounded-xl border border-zinc-800/90 bg-[#131317] overflow-x-auto shadow-lg shadow-black/35">
            <div className="min-w-[540px]">
              <div className="grid grid-cols-[minmax(0,1fr)_minmax(120px,180px)_96px_96px_110px] items-center gap-2 px-4 py-2.5 bg-zinc-950/90 border-b border-zinc-800/90 text-[10px] font-bold uppercase tracking-[0.14em] text-zinc-500">
                <span>Level</span>
                <span>Material</span>
                <span className="text-center">Amount</span>
                <span className="text-right text-amber-400/90">Price</span>
                <span className="text-right">Action</span>
              </div>

              <div className="divide-y divide-zinc-800/55">
              {enrichedTiers.map((tier, idx) => {
                const cartId = makeSingleTierCartId(tier);
                const inCartQty = cartQuantities[cartId] || 0;

                return (
                  <div
                    key={tier.id}
                    className={`relative grid grid-cols-[minmax(0,1fr)_minmax(120px,180px)_96px_96px_110px] items-center gap-2 px-4 py-2.5 transition-colors ${
                      inCartQty > 0 ? 'bg-amber-500/[0.09]' : 'hover:bg-zinc-900/80'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="px-1.5 py-0.5 rounded bg-amber-500/20 border border-amber-500/40 text-[10px] font-bold text-amber-300 shrink-0 tabular-nums">
                        T{idx + 1}
                      </span>
                      {canEdit ? (
                        <input
                          type="text"
                          value={tier.name}
                          onChange={(e) => renameWeaponUpgradeTier(tier.id, e.target.value)}
                          className="w-full min-w-0 px-1.5 py-0.5 rounded bg-transparent hover:bg-zinc-900 focus:bg-zinc-900 border border-transparent focus:border-amber-500/50 text-sm font-medium text-zinc-100 focus:outline-none"
                        />
                      ) : (
                        <span className="text-sm font-medium text-zinc-100 truncate">
                          {tier.name}
                        </span>
                      )}
                    </div>

                    <div className="min-w-0">
                      {canEdit ? (
                        <select
                          value={tier.materialId || ''}
                          onChange={(e) => setWeaponUpgradeTierMaterial(tier.id, e.target.value)}
                          className={`w-full px-1.5 py-1 rounded border text-[11px] font-medium focus:outline-none cursor-pointer ${
                            tier.hasOwnMaterial
                              ? 'bg-sky-500/10 border-sky-500/45 text-sky-200'
                              : 'bg-zinc-950 border-zinc-800 text-zinc-200'
                          }`}
                        >
                          <option value="" className="bg-zinc-950 text-amber-200">
                            Bench ({activeMaterial?.name || 'Any'})
                          </option>
                          {materialsByCategory.map((group) => (
                            <optgroup
                              key={group.category}
                              label={group.category}
                              className="bg-zinc-950 text-zinc-400"
                            >
                              {group.items.map((m) => (
                                <option
                                  key={m.id}
                                  value={m.id}
                                  className="bg-zinc-950 text-zinc-100"
                                >
                                  {m.name} ({m.buyPrice}g)
                                </option>
                              ))}
                            </optgroup>
                          ))}
                        </select>
                      ) : (
                        <span className="text-xs text-zinc-300 truncate block">
                          {tier.materialName}
                        </span>
                      )}
                    </div>

                    <div className="flex items-center justify-center gap-1">
                      {canEdit ? (
                        <>
                          <button
                            type="button"
                            disabled={tier.qty <= 1}
                            onClick={() => stepWeaponUpgradeTierQty(tier.id, -1)}
                            className="p-0.5 rounded bg-zinc-900 hover:bg-zinc-800 disabled:opacity-35 border border-zinc-800 text-zinc-300 cursor-pointer"
                          >
                            <Minus className="w-3 h-3" />
                          </button>
                          <EditableNumberInput
                            value={tier.qty}
                            min={1}
                            max={99999}
                            onCommit={(val) => setWeaponUpgradeTierQty(tier.id, val)}
                            className="w-10 py-0.5 px-1 rounded bg-zinc-950 border border-zinc-800 focus:border-amber-500 text-center text-xs font-bold text-amber-200 tabular-nums focus:outline-none"
                          />
                          <button
                            type="button"
                            onClick={() => stepWeaponUpgradeTierQty(tier.id, 1)}
                            className="p-0.5 rounded bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-300 cursor-pointer"
                          >
                            <Plus className="w-3 h-3" />
                          </button>
                        </>
                      ) : (
                        <span className="text-xs font-bold text-amber-200 tabular-nums">
                          ×{tier.qty}
                        </span>
                      )}
                    </div>

                    <div className="text-right">
                      {canEdit ? (
                        <div className="inline-flex items-center justify-end gap-1">
                          {tier.useCustomPrice && (
                            <button
                              type="button"
                              onClick={() => resetWeaponUpgradeTierAutoPrice(tier.id)}
                              title={`Reset to auto (${tier.autoSellPrice}g)`}
                              className="text-amber-400 hover:text-zinc-100 cursor-pointer"
                            >
                              <RotateCcw className="w-3 h-3" />
                            </button>
                          )}
                          <div className="relative">
                            <EditableNumberInput
                              value={tier.sellPrice}
                              min={0}
                              onCommit={(val) => setWeaponUpgradeTierManualPrice(tier.id, val)}
                              className={`w-16 pl-1.5 pr-4 py-0.5 rounded text-right text-xs font-bold tabular-nums focus:outline-none ${
                                tier.useCustomPrice
                                  ? 'bg-amber-500/15 border border-amber-500/60 text-amber-200'
                                  : 'bg-zinc-950 border border-zinc-800 text-amber-100'
                              }`}
                            />
                            <span className="absolute right-1.5 top-1/2 -translate-y-1/2 text-[9px] text-amber-400/80 pointer-events-none">
                              g
                            </span>
                          </div>
                        </div>
                      ) : (
                        <GoldPrice amount={tier.sellPrice} size="md" />
                      )}
                    </div>

                    <div className="flex items-center justify-end gap-1">
                      {inCartQty > 0 ? (
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => onStepCartQty(cartId, -1)}
                            className="p-1 rounded-md bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-zinc-200 cursor-pointer"
                          >
                            <Minus className="w-3 h-3" />
                          </button>
                          <span className="min-w-[24px] text-center px-1 py-0.5 rounded-md bg-gradient-to-b from-amber-400 to-amber-500 text-zinc-950 font-extrabold text-[11px] tabular-nums">
                            ×{inCartQty}
                          </span>
                          <button
                            type="button"
                            onClick={() => onStepCartQty(cartId, 1)}
                            className="p-1 rounded-md bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-zinc-200 cursor-pointer"
                          >
                            <Plus className="w-3 h-3" />
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleAddSingleTier(tier)}
                          className="px-2.5 py-1 rounded-lg bg-zinc-900 hover:bg-amber-500 border border-zinc-700/90 hover:border-amber-400 text-zinc-200 hover:text-zinc-950 font-semibold text-xs inline-flex items-center gap-1 transition-colors cursor-pointer"
                        >
                          <Plus className="w-3 h-3" />
                          <span>Add</span>
                        </button>
                      )}
                      {canEdit && (
                        <button
                          type="button"
                          onClick={() => removeWeaponUpgradeTier(tier.id)}
                          title={`Remove ${tier.name}`}
                          className="p-1 rounded text-zinc-500 hover:text-red-300 hover:bg-red-950/60 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
              </div>
            </div>
          </div>

          {canEdit && tiers.length < 25 && (
            <button
              type="button"
              onClick={() => addWeaponUpgradeTier()}
              className="w-full py-2.5 px-4 rounded-xl border border-dashed border-zinc-700 hover:border-amber-500/50 bg-zinc-950/50 hover:bg-amber-500/10 text-zinc-300 hover:text-amber-200 text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Tier {tiers.length + 1}</span>
            </button>
          )}
        </section>
      )}
    </div>
  );
}
