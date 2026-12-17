import React, { useState, useMemo, useEffect } from 'react';
import {
  Copy,
  Minus,
  Plus,
  RotateCcw,
  Search,
  Sparkles,
  Swords,
  Trash2,
  X
} from 'lucide-react';
import { useForgeAuth, useForgeLedgerContext } from '../../../context/ForgeContext';
import { calculateAutoSellPrice } from '../../../utils/pricing';
import SearchInput from '../../common/SearchInput';
import EditableNumberInput from '../../common/EditableNumberInput';
import ConfirmDeleteButton from '../../common/ConfirmDeleteButton';

const SKYRIM_TEMPER_NAMES = ['Fine', 'Superior', 'Exquisite', 'Flawless', 'Epic', 'Legendary'];

export default function WeaponUpgradesSection() {
  const {
    enrichedCatalog,
    resolvedMaterials,
    materialMap,
    profitMarginPct,
    lowCostThreshold,
    lowCostFlatProfit,
    weaponUpgrades,
    setWeaponUpgradeTierCount,
    addWeaponUpgradeTier,
    removeWeaponUpgradeTier,
    renameWeaponUpgradeTier,
    setWeaponUpgradeTierMaterial,
    stepWeaponUpgradeTierMaterial,
    swapWeaponUpgradeTierMaterial,
    setWeaponUpgradeTierManualPrice,
    resetWeaponUpgradeTierAutoPrice,
    copyWeaponUpgradePlan,
    clearWeaponUpgradePlan
  } = useForgeLedgerContext();
  const { canEditRecipes } = useForgeAuth();

  const [weaponSearch, setWeaponSearch] = useState('');
  const [tierFilter, setTierFilter] = useState('All');
  const [configuredOnly, setConfiguredOnly] = useState(false);
  const [selectedWeaponId, setSelectedWeaponId] = useState('');
  const [openPickerTierId, setOpenPickerTierId] = useState(null);
  const [matSearch, setMatSearch] = useState('');

  // All catalog weapons (exclude bundled armor sets)
  const weapons = useMemo(
    () =>
      enrichedCatalog.filter(
        (item) => item.category === 'Weapons' && (item.bundleItems || []).length === 0
      ),
    [enrichedCatalog]
  );

  // Available weapon material sub-tiers (Iron, Steel, Dwarven, etc.)
  const weaponSubTiers = useMemo(() => {
    const seen = [];
    const set = new Set();
    weapons.forEach((w) => {
      const sub = (w.subCategory || '').trim();
      if (sub && !set.has(sub)) {
        set.add(sub);
        seen.push(sub);
      }
    });
    return seen;
  }, [weapons]);

  const configuredWeapons = useMemo(
    () => weapons.filter((w) => (weaponUpgrades[w.id]?.tiers?.length || 0) > 0),
    [weapons, weaponUpgrades]
  );

  const filteredWeapons = useMemo(() => {
    const q = weaponSearch.trim().toLowerCase();
    return weapons.filter((w) => {
      const hasConfig = (weaponUpgrades[w.id]?.tiers?.length || 0) > 0;
      if (configuredOnly && !hasConfig) return false;
      if (tierFilter !== 'All' && (w.subCategory || '') !== tierFilter) return false;
      if (q) {
        const matchesName = w.name.toLowerCase().includes(q);
        const matchesTier = (w.subCategory || '').toLowerCase().includes(q);
        if (!matchesName && !matchesTier) return false;
      }
      return true;
    });
  }, [weapons, weaponUpgrades, configuredOnly, tierFilter, weaponSearch]);

  // Keep selectedWeaponId valid; default to first configured weapon or first weapon
  useEffect(() => {
    if (selectedWeaponId && weapons.some((w) => w.id === selectedWeaponId)) return;
    const initial = configuredWeapons[0]?.id || weapons[0]?.id || '';
    if (initial) setSelectedWeaponId(initial);
  }, [weapons, configuredWeapons, selectedWeaponId]);

  // Close inline material picker when switching weapons
  useEffect(() => {
    setOpenPickerTierId(null);
    setMatSearch('');
  }, [selectedWeaponId]);

  const selectedWeapon = useMemo(
    () => weapons.find((w) => w.id === selectedWeaponId) || null,
    [weapons, selectedWeaponId]
  );

  // Group Vault materials by category for clean <optgroup> dropdowns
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

  const filteredVaultMaterials = useMemo(() => {
    const q = matSearch.trim().toLowerCase();
    return resolvedMaterials.filter(
      (m) =>
        !q ||
        m.name.toLowerCase().includes(q) ||
        (m.category || '').toLowerCase().includes(q)
    );
  }, [resolvedMaterials, matSearch]);

  const currentTiers = useMemo(() => {
    if (!selectedWeapon) return [];
    return weaponUpgrades[selectedWeapon.id]?.tiers || [];
  }, [selectedWeapon, weaponUpgrades]);

  // Enrich each tier with live Vault material cost, auto sell price, active sell price, and profit
  const enrichedTiers = useMemo(() => {
    return currentTiers.map((tier) => {
      const materialCost = Math.round(
        (tier.materials || []).reduce((sum, req) => {
          const mat = materialMap[req.materialId];
          return sum + (mat ? (Number(mat.buyPrice) || 0) * (Number(req.qty) || 0) : 0);
        }, 0)
      );
      const autoSellPrice = calculateAutoSellPrice(
        materialCost,
        profitMarginPct,
        lowCostThreshold,
        lowCostFlatProfit,
        { category: 'Weapons' }
      );
      const sellPrice = tier.useCustomPrice ? Math.max(0, Number(tier.customPrice) || 0) : autoSellPrice;
      const profit = sellPrice - materialCost;
      return {
        ...tier,
        materialCost,
        autoSellPrice,
        sellPrice,
        profit
      };
    });
  }, [currentTiers, materialMap, profitMarginPct, lowCostThreshold, lowCostFlatProfit]);

  const upgradeTotals = useMemo(() => {
    const totalMatCost = enrichedTiers.reduce((s, t) => s + t.materialCost, 0);
    const totalSellPrice = enrichedTiers.reduce((s, t) => s + t.sellPrice, 0);
    const totalProfit = totalSellPrice - totalMatCost;
    return { totalMatCost, totalSellPrice, totalProfit };
  }, [enrichedTiers]);

  const copySources = useMemo(
    () => configuredWeapons.filter((w) => w.id !== selectedWeapon?.id),
    [configuredWeapons, selectedWeapon]
  );

  if (weapons.length === 0) {
    return (
      <div className="py-12 text-center space-y-2 border border-dashed border-zinc-800 rounded-xl">
        <Swords className="w-7 h-7 text-amber-400/70 mx-auto" />
        <p className="text-xs font-semibold text-zinc-200">No weapons in the catalog yet</p>
        <p className="text-[11px] text-zinc-500">
          Add a weapon under the Weapons category first, then configure its upgrade tiers here.
        </p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
      {/* Left Rail: Weapon Chooser */}
      <div className="lg:col-span-4 bg-zinc-950/70 border border-zinc-800/90 rounded-xl p-3 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-xs font-bold text-zinc-200">
            <Swords className="w-3.5 h-3.5 text-amber-400" />
            <span>Choose Weapon</span>
          </div>
          <label className="flex items-center gap-1.5 text-[11px] text-amber-300 cursor-pointer">
            <input
              type="checkbox"
              checked={configuredOnly}
              onChange={(e) => setConfiguredOnly(e.target.checked)}
              className="accent-amber-500"
            />
            <span>Configured ({configuredWeapons.length})</span>
          </label>
        </div>

        <SearchInput
          value={weaponSearch}
          onChange={setWeaponSearch}
          placeholder="Search weapons..."
          className="w-full"
        />

        {weaponSubTiers.length > 0 && (
          <div className="flex flex-wrap gap-1">
            <button
              type="button"
              onClick={() => setTierFilter('All')}
              className={`px-2 py-0.5 rounded text-[10px] font-semibold cursor-pointer transition-colors ${
                tierFilter === 'All'
                  ? 'bg-amber-500/20 text-amber-200 border border-amber-500/45'
                  : 'bg-zinc-900 text-zinc-400 border border-zinc-800 hover:text-zinc-200'
              }`}
            >
              All ({weapons.length})
            </button>
            {weaponSubTiers.map((sub) => (
              <button
                key={sub}
                type="button"
                onClick={() => setTierFilter(sub)}
                className={`px-2 py-0.5 rounded text-[10px] font-semibold cursor-pointer transition-colors ${
                  tierFilter === sub
                    ? 'bg-amber-500/20 text-amber-200 border border-amber-500/45'
                    : 'bg-zinc-900 text-zinc-400 border border-zinc-800 hover:text-zinc-200'
                }`}
              >
                {sub}
              </button>
            ))}
          </div>
        )}

        <div className="max-h-[520px] overflow-y-auto pr-1 space-y-1">
          {filteredWeapons.length === 0 ? (
            <p className="text-[11px] text-zinc-500 text-center py-6">
              No weapons match your filter.
            </p>
          ) : (
            filteredWeapons.map((weapon) => {
              const tierCount = weaponUpgrades[weapon.id]?.tiers?.length || 0;
              const isSelected = selectedWeapon?.id === weapon.id;
              return (
                <button
                  key={weapon.id}
                  type="button"
                  onClick={() => setSelectedWeaponId(weapon.id)}
                  className={`w-full px-3 py-2 rounded-lg border text-left transition-colors cursor-pointer flex items-center justify-between gap-2 ${
                    isSelected
                      ? 'bg-amber-500/15 border-amber-500/55 text-amber-100'
                      : 'bg-zinc-900/70 border-zinc-800/80 hover:border-zinc-700 text-zinc-200'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="text-xs font-serif font-bold truncate">{weapon.name}</div>
                    <div className="flex items-center gap-1.5 mt-0.5 text-[10px] text-zinc-400 tabular-nums">
                      {weapon.subCategory && (
                        <span className="text-amber-300/80">{weapon.subCategory}</span>
                      )}
                      {weapon.subCategory && <span>•</span>}
                      <span>Base: {weapon.sellPrice}g</span>
                    </div>
                  </div>
                  {tierCount > 0 ? (
                    <span
                      className={`px-1.5 py-0.5 rounded text-[10px] font-bold shrink-0 tabular-nums ${
                        isSelected
                          ? 'bg-amber-500 text-zinc-950'
                          : 'bg-amber-500/15 border border-amber-500/35 text-amber-300'
                      }`}
                    >
                      {tierCount} {tierCount === 1 ? 'tier' : 'tiers'}
                    </span>
                  ) : (
                    <span className="text-[10px] text-zinc-600 shrink-0">—</span>
                  )}
                </button>
              );
            })
          )}
        </div>
      </div>

      {/* Right Main Panel: Selected Weapon Upgrade Tiers */}
      <div className="lg:col-span-8 space-y-3.5">
        {selectedWeapon && (
          <>
            {/* Selected Weapon Header & Editable Tier Count Controls */}
            <div className="p-4 rounded-xl bg-zinc-950/80 border border-zinc-800/90 space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-base font-serif font-bold text-amber-200">
                      {selectedWeapon.name}
                    </h3>
                    {selectedWeapon.subCategory && (
                      <span className="px-2 py-0.5 rounded bg-amber-500/15 border border-amber-500/35 text-[10px] font-semibold text-amber-300">
                        {selectedWeapon.subCategory}
                      </span>
                    )}
                  </div>
                  <div className="text-[11px] text-zinc-400">
                    {(selectedWeapon.recipe || []).length > 0 ? (
                      <>
                        Base recipe:{' '}
                        {selectedWeapon.recipe
                          .map((r) => `${r.qty}× ${materialMap[r.materialId]?.name || r.materialId}`)
                          .join(' + ')}
                      </>
                    ) : (
                      'No base forging recipe assigned'
                    )}
                  </div>
                </div>

                {/* Tier Count Editor + Copy + Clear */}
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800">
                    <span className="text-[11px] font-semibold text-zinc-400 mr-0.5">Tiers:</span>
                    {canEditRecipes ? (
                      <>
                        <button
                          type="button"
                          disabled={currentTiers.length <= 0}
                          onClick={() =>
                            setWeaponUpgradeTierCount(selectedWeapon.id, currentTiers.length - 1)
                          }
                          title="Remove last tier"
                          className="p-1 rounded bg-zinc-950 hover:bg-zinc-800 disabled:opacity-35 border border-zinc-800 text-zinc-300 cursor-pointer disabled:cursor-not-allowed"
                        >
                          <Minus className="w-3 h-3" />
                        </button>
                        <EditableNumberInput
                          value={currentTiers.length}
                          min={0}
                          max={25}
                          onCommit={(val) => setWeaponUpgradeTierCount(selectedWeapon.id, val)}
                          title="Set number of upgrade tiers (0–25)"
                          className="w-11 py-0.5 px-1 rounded bg-zinc-950 border border-amber-500/45 text-center text-xs font-bold text-amber-200 tabular-nums focus:outline-none"
                        />
                        <button
                          type="button"
                          disabled={currentTiers.length >= 25}
                          onClick={() =>
                            setWeaponUpgradeTierCount(selectedWeapon.id, currentTiers.length + 1)
                          }
                          title="Add another tier"
                          className="p-1 rounded bg-zinc-950 hover:bg-zinc-800 disabled:opacity-35 border border-zinc-800 text-zinc-300 cursor-pointer disabled:cursor-not-allowed"
                        >
                          <Plus className="w-3 h-3" />
                        </button>
                      </>
                    ) : (
                      <span className="text-xs font-bold text-amber-200 tabular-nums">
                        {currentTiers.length}
                      </span>
                    )}
                  </div>

                  {canEditRecipes && copySources.length > 0 && (
                    <div className="relative flex items-center">
                      <Copy className="w-3 h-3 text-zinc-400 absolute left-2.5 pointer-events-none" />
                      <select
                        value=""
                        onChange={(e) => {
                          const srcId = e.target.value;
                          if (!srcId) return;
                          const srcWeapon = copySources.find((w) => w.id === srcId);
                          copyWeaponUpgradePlan(srcId, selectedWeapon.id, srcWeapon?.name || '');
                        }}
                        title="Copy upgrade tiers from another configured weapon"
                        className="pl-7 pr-2.5 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-[11px] font-semibold text-zinc-300 focus:outline-none cursor-pointer"
                      >
                        <option value="">Copy from...</option>
                        {copySources.map((src) => (
                          <option key={src.id} value={src.id} className="bg-zinc-950">
                            {src.name} ({weaponUpgrades[src.id]?.tiers?.length || 0} tiers)
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  {canEditRecipes && currentTiers.length > 0 && (
                    <ConfirmDeleteButton
                      onConfirm={() =>
                        clearWeaponUpgradePlan(selectedWeapon.id, selectedWeapon.name)
                      }
                      title={`Clear all upgrade tiers for ${selectedWeapon.name}`}
                      confirmLabel="Clear all?"
                    />
                  )}
                </div>
              </div>

              {/* Totals Strip */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-3 border-t border-zinc-800/80 text-xs tabular-nums">
                <div className="px-3 py-2 rounded-lg bg-zinc-900/70 border border-zinc-800/80">
                  <div className="text-[10px] uppercase tracking-wider text-zinc-500">
                    Base Weapon
                  </div>
                  <div className="font-bold text-zinc-100 mt-0.5">
                    {selectedWeapon.sellPrice}g
                    <span className="ml-1 text-[10px] font-normal text-zinc-500">
                      ({selectedWeapon.materialCost}g cost)
                    </span>
                  </div>
                </div>
                <div className="px-3 py-2 rounded-lg bg-zinc-900/70 border border-zinc-800/80">
                  <div className="text-[10px] uppercase tracking-wider text-zinc-500">
                    All Tiers Cost
                  </div>
                  <div className="font-bold text-zinc-200 mt-0.5">
                    {upgradeTotals.totalMatCost}g
                  </div>
                </div>
                <div className="px-3 py-2 rounded-lg bg-zinc-900/70 border border-zinc-800/80">
                  <div className="text-[10px] uppercase tracking-wider text-zinc-500">
                    All Tiers Sell
                  </div>
                  <div className="font-bold text-amber-300 mt-0.5">
                    {upgradeTotals.totalSellPrice}g
                  </div>
                </div>
                <div className="px-3 py-2 rounded-lg bg-zinc-900/70 border border-amber-500/25">
                  <div className="text-[10px] uppercase tracking-wider text-amber-400/80">
                    Base + Full Upgrade
                  </div>
                  <div className="font-bold text-amber-200 mt-0.5">
                    {selectedWeapon.sellPrice + upgradeTotals.totalSellPrice}g
                  </div>
                </div>
              </div>
            </div>

            {/* Empty State vs Tier Cards */}
            {enrichedTiers.length === 0 ? (
              <div className="p-8 rounded-xl bg-zinc-950/60 border border-dashed border-zinc-800 text-center space-y-3">
                <Sparkles className="w-7 h-7 text-amber-400/75 mx-auto" />
                <div className="space-y-1">
                  <p className="text-xs font-semibold text-zinc-200">
                    No upgrade tiers set for {selectedWeapon.name}
                  </p>
                  <p className="text-[11px] text-zinc-500 max-w-md mx-auto">
                    {canEditRecipes
                      ? 'Pick a starting number of tiers below (or type any count above) to assign Vault materials, quantities, and upgrade prices for each tier.'
                      : 'No upgrade tiers have been configured for this weapon yet.'}
                  </p>
                </div>

                {canEditRecipes && (
                  <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setWeaponUpgradeTierCount(selectedWeapon.id, 3)}
                      className="px-3.5 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-zinc-950 font-bold text-xs cursor-pointer transition-colors"
                    >
                      Start with 3 Tiers
                    </button>
                    <button
                      type="button"
                      onClick={() => setWeaponUpgradeTierCount(selectedWeapon.id, 5)}
                      className="px-3.5 py-2 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-zinc-200 font-semibold text-xs cursor-pointer transition-colors"
                    >
                      5 Tiers
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setWeaponUpgradeTierCount(
                          selectedWeapon.id,
                          SKYRIM_TEMPER_NAMES.length,
                          SKYRIM_TEMPER_NAMES
                        )
                      }
                      className="px-3.5 py-2 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 text-amber-200 font-semibold text-xs cursor-pointer transition-colors"
                    >
                      6 Tiers (Fine → Legendary)
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <div className="space-y-3">
                {enrichedTiers.map((tier, idx) => {
                  const isPickerOpen = openPickerTierId === tier.id;
                  const usedMatIds = new Set((tier.materials || []).map((m) => m.materialId));

                  return (
                    <div
                      key={tier.id}
                      className="p-3.5 rounded-xl bg-zinc-950/80 border border-zinc-800/90 hover:border-zinc-700/90 transition-colors space-y-3"
                    >
                      {/* Tier Header Row */}
                      <div className="flex flex-wrap items-center justify-between gap-2.5 pb-2.5 border-b border-zinc-800/80">
                        <div className="flex items-center gap-2 min-w-0 flex-1">
                          <span className="px-2 py-0.5 rounded bg-amber-500/20 border border-amber-500/40 text-[10px] font-bold uppercase tracking-wider text-amber-300 shrink-0 tabular-nums">
                            T{idx + 1}
                          </span>
                          {canEditRecipes ? (
                            <input
                              type="text"
                              value={tier.name}
                              onChange={(e) =>
                                renameWeaponUpgradeTier(selectedWeapon.id, tier.id, e.target.value)
                              }
                              placeholder={`Tier ${idx + 1}`}
                              className="min-w-[120px] max-w-[220px] px-2 py-1 rounded bg-transparent hover:bg-zinc-900 focus:bg-zinc-900 border border-transparent hover:border-zinc-800 focus:border-amber-500/50 text-xs font-serif font-bold text-zinc-100 focus:outline-none"
                            />
                          ) : (
                            <span className="text-xs font-serif font-bold text-zinc-100">
                              {tier.name}
                            </span>
                          )}
                        </div>

                        {/* Tier Cost, Sell Price Override, Profit & Delete */}
                        <div className="flex flex-wrap items-center gap-3 text-[11px] tabular-nums shrink-0">
                          <div className="text-zinc-400">
                            Cost: <strong className="text-zinc-200">{tier.materialCost}g</strong>
                          </div>

                          {canEditRecipes ? (
                            <div className="flex items-center gap-1">
                              {tier.useCustomPrice ? (
                                <button
                                  type="button"
                                  onClick={() =>
                                    resetWeaponUpgradeTierAutoPrice(selectedWeapon.id, tier.id)
                                  }
                                  title={`Manual price active — reset to auto (${tier.autoSellPrice}g)`}
                                  className="p-0.5 rounded text-amber-400 hover:text-zinc-100 hover:bg-zinc-800 cursor-pointer"
                                >
                                  <RotateCcw className="w-3 h-3" />
                                </button>
                              ) : (
                                <span className="text-[9px] uppercase font-bold text-zinc-500">
                                  Auto
                                </span>
                              )}
                              <div className="relative">
                                <EditableNumberInput
                                  value={tier.sellPrice}
                                  min={0}
                                  onCommit={(val) =>
                                    setWeaponUpgradeTierManualPrice(selectedWeapon.id, tier.id, val)
                                  }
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
                            <div className="text-amber-300 font-bold">
                              Sell: {tier.sellPrice}g
                            </div>
                          )}

                          <div
                            className={`text-[10px] font-semibold ${
                              tier.profit >= 0 ? 'text-emerald-400' : 'text-red-400'
                            }`}
                          >
                            {tier.profit >= 0 ? `+${tier.profit}g` : `${tier.profit}g`}
                          </div>

                          {canEditRecipes && (
                            <button
                              type="button"
                              onClick={() => {
                                if (openPickerTierId === tier.id) setOpenPickerTierId(null);
                                removeWeaponUpgradeTier(selectedWeapon.id, tier.id);
                              }}
                              title={`Remove ${tier.name}`}
                              className="p-1 rounded bg-zinc-900 hover:bg-red-950/70 border border-zinc-800 text-zinc-400 hover:text-red-300 cursor-pointer transition-colors"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>

                      {/* Assigned Vault Materials List */}
                      {(tier.materials || []).length === 0 ? (
                        <div className="flex flex-wrap items-center justify-between gap-2 py-2 px-3 rounded-lg bg-zinc-900/40 border border-dashed border-zinc-800 text-[11px] text-zinc-500">
                          <span>No Vault materials assigned to this tier yet.</span>
                          {canEditRecipes && !isPickerOpen && (
                            <button
                              type="button"
                              onClick={() => {
                                setOpenPickerTierId(tier.id);
                                setMatSearch('');
                              }}
                              className="px-2.5 py-1 rounded-md bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 text-amber-200 font-semibold text-[11px] flex items-center gap-1 cursor-pointer"
                            >
                              <Plus className="w-3 h-3" />
                              <span>Add Material</span>
                            </button>
                          )}
                        </div>
                      ) : (
                        <div className="space-y-1.5">
                          {tier.materials.map((req) => {
                            const mat = materialMap[req.materialId];
                            const unitPrice = Number(mat?.buyPrice) || 0;
                            const lineCost = Math.round(unitPrice * req.qty);
                            const vaultStock = Number(mat?.stock) || 0;

                            return (
                              <div
                                key={req.materialId}
                                className="flex flex-wrap items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-zinc-900/75 border border-zinc-800/90"
                              >
                                <div className="flex flex-wrap items-center gap-2 min-w-0 flex-1">
                                  {canEditRecipes ? (
                                    <select
                                      value={req.materialId}
                                      onChange={(e) =>
                                        swapWeaponUpgradeTierMaterial(
                                          selectedWeapon.id,
                                          tier.id,
                                          req.materialId,
                                          e.target.value
                                        )
                                      }
                                      title="Change Vault material"
                                      className="max-w-[230px] px-2 py-1 rounded bg-zinc-950 border border-zinc-800 focus:border-amber-500/60 text-xs font-medium text-zinc-100 focus:outline-none cursor-pointer"
                                    >
                                      {!mat && (
                                        <option value={req.materialId}>{req.materialId}</option>
                                      )}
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
                                    <span className="text-xs font-medium text-zinc-200">
                                      {mat?.name || req.materialId}
                                    </span>
                                  )}

                                  <span className="text-[11px] text-zinc-500 tabular-nums">
                                    {unitPrice}g/ea →{' '}
                                    <strong className="text-zinc-300">{lineCost}g</strong>
                                  </span>
                                  <span
                                    className={`text-[10px] tabular-nums ${
                                      vaultStock >= req.qty ? 'text-zinc-500' : 'text-amber-400/85'
                                    }`}
                                  >
                                    (Vault: {vaultStock})
                                  </span>
                                </div>

                                {/* Quantity Stepper + Direct Input + Remove */}
                                <div className="flex items-center gap-1 shrink-0">
                                  {canEditRecipes ? (
                                    <>
                                      <button
                                        type="button"
                                        onClick={() =>
                                          stepWeaponUpgradeTierMaterial(
                                            selectedWeapon.id,
                                            tier.id,
                                            req.materialId,
                                            -1
                                          )
                                        }
                                        title="Decrease amount"
                                        className="p-1 rounded bg-zinc-950 hover:bg-zinc-800 border border-zinc-800 text-zinc-300 cursor-pointer"
                                      >
                                        <Minus className="w-3 h-3" />
                                      </button>
                                      <EditableNumberInput
                                        value={req.qty}
                                        min={1}
                                        max={99999}
                                        onCommit={(val) =>
                                          setWeaponUpgradeTierMaterial(
                                            selectedWeapon.id,
                                            tier.id,
                                            req.materialId,
                                            val
                                          )
                                        }
                                        title="Set exact material quantity"
                                        className="w-14 py-0.5 px-1.5 rounded bg-zinc-950 border border-zinc-700 focus:border-amber-500 text-center text-xs font-bold text-amber-200 tabular-nums focus:outline-none"
                                      />
                                      <button
                                        type="button"
                                        onClick={() =>
                                          stepWeaponUpgradeTierMaterial(
                                            selectedWeapon.id,
                                            tier.id,
                                            req.materialId,
                                            1
                                          )
                                        }
                                        title="Increase amount"
                                        className="p-1 rounded bg-zinc-950 hover:bg-zinc-800 border border-zinc-800 text-zinc-300 cursor-pointer"
                                      >
                                        <Plus className="w-3 h-3" />
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() =>
                                          setWeaponUpgradeTierMaterial(
                                            selectedWeapon.id,
                                            tier.id,
                                            req.materialId,
                                            0
                                          )
                                        }
                                        title="Remove material from tier"
                                        className="p-1 ml-0.5 rounded text-zinc-500 hover:text-red-300 hover:bg-red-950/50 cursor-pointer"
                                      >
                                        <X className="w-3.5 h-3.5" />
                                      </button>
                                    </>
                                  ) : (
                                    <span className="px-2 py-0.5 rounded bg-zinc-950 border border-zinc-800 text-xs font-bold text-amber-200 tabular-nums">
                                      ×{req.qty}
                                    </span>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}

                      {/* Add Vault Material Trigger / Inline Searchable Picker */}
                      {canEditRecipes && (
                        <div className="pt-0.5">
                          {(tier.materials || []).length > 0 && (
                            <button
                              type="button"
                              onClick={() => {
                                setOpenPickerTierId(isPickerOpen ? null : tier.id);
                                setMatSearch('');
                              }}
                              className={`px-2.5 py-1 rounded-lg border text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors ${
                                isPickerOpen
                                  ? 'bg-zinc-800 border-zinc-700 text-zinc-200'
                                  : 'bg-zinc-900 hover:bg-zinc-800 border-zinc-800 text-amber-300'
                              }`}
                            >
                              {isPickerOpen ? (
                                <>
                                  <X className="w-3 h-3" />
                                  <span>Close Material Picker</span>
                                </>
                              ) : (
                                <>
                                  <Plus className="w-3 h-3" />
                                  <span>Add Material</span>
                                </>
                              )}
                            </button>
                          )}

                          {isPickerOpen && (
                            <div className="mt-2 p-3 rounded-lg bg-zinc-900/90 border border-amber-500/30 space-y-2">
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-[10px] font-bold uppercase tracking-wider text-amber-300">
                                  Click Vault materials to add (+1 per click)
                                </span>
                                <button
                                  type="button"
                                  onClick={() => setOpenPickerTierId(null)}
                                  className="text-zinc-500 hover:text-zinc-200 cursor-pointer"
                                >
                                  <X className="w-3.5 h-3.5" />
                                </button>
                              </div>

                              <div className="relative">
                                <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
                                <input
                                  type="text"
                                  value={matSearch}
                                  onChange={(e) => setMatSearch(e.target.value)}
                                  placeholder="Search ingots, ore, leather, gems..."
                                  className="w-full pl-8 pr-7 py-1.5 rounded-lg bg-zinc-950 border border-zinc-800 focus:border-amber-500/60 text-xs text-zinc-100 focus:outline-none"
                                />
                                {matSearch && (
                                  <button
                                    type="button"
                                    onClick={() => setMatSearch('')}
                                    className="absolute right-2 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-zinc-300 cursor-pointer"
                                  >
                                    <X className="w-3.5 h-3.5" />
                                  </button>
                                )}
                              </div>

                              <div className="max-h-40 overflow-y-auto pr-1 grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                                {filteredVaultMaterials.length === 0 ? (
                                  <p className="col-span-full text-[11px] text-zinc-500 text-center py-3">
                                    No Vault materials match &ldquo;{matSearch}&rdquo;.
                                  </p>
                                ) : (
                                  filteredVaultMaterials.map((m) => {
                                    const existing = (tier.materials || []).find(
                                      (r) => r.materialId === m.id
                                    );
                                    const isAdded = usedMatIds.has(m.id);
                                    return (
                                      <button
                                        key={m.id}
                                        type="button"
                                        onClick={() =>
                                          stepWeaponUpgradeTierMaterial(
                                            selectedWeapon.id,
                                            tier.id,
                                            m.id,
                                            1
                                          )
                                        }
                                        className={`px-2.5 py-1.5 rounded-lg border text-left text-xs flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                                          isAdded
                                            ? 'bg-amber-500/15 border-amber-500/50 text-amber-100'
                                            : 'bg-zinc-950/80 border-zinc-800 hover:border-zinc-700 text-zinc-200'
                                        }`}
                                      >
                                        <span className="truncate font-medium">{m.name}</span>
                                        <span className="shrink-0 text-[11px] tabular-nums">
                                          {existing ? (
                                            <strong className="text-amber-300">
                                              ×{existing.qty}
                                            </strong>
                                          ) : (
                                            <span className="text-zinc-500">{m.buyPrice}g</span>
                                          )}
                                        </span>
                                      </button>
                                    );
                                  })
                                )}
                              </div>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}

                {canEditRecipes && currentTiers.length < 25 && (
                  <button
                    type="button"
                    onClick={() => addWeaponUpgradeTier(selectedWeapon.id)}
                    className="w-full py-2.5 px-4 rounded-xl border border-dashed border-zinc-700 hover:border-amber-500/50 bg-zinc-950/50 hover:bg-amber-500/10 text-zinc-300 hover:text-amber-200 text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add Tier {currentTiers.length + 1}</span>
                  </button>
                )}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
