import React, { useState, useMemo, useEffect } from 'react';
import {
  Anvil,
  ArrowUpDown,
  Backpack,
  CheckCircle2,
  ChevronRight,
  Crosshair,
  Flame,
  Hammer,
  Layers,
  LayoutGrid,
  List,
  Minus,
  Package,
  Plus,
  Shield,
  Sparkles,
  Swords,
  Trash2,
  X
} from 'lucide-react';
import { useForgeAuth, useForgeLedgerContext } from '../../context/ForgeContext';
import SearchInput from '../common/SearchInput';
import PriceListCartDrawer from './PriceListCartDrawer';
import PublicUpgradesSection from './PublicUpgradesSection';

const SHOW_INGOTS_STORAGE_KEY = 'skyforge_pricelist_show_ingots';
const VIEW_MODE_STORAGE_KEY = 'skyforge_pricelist_view_mode';

function isIngotCatalogItem(item) {
  if (!item) return false;
  if (item.subCategory === 'Smelted Ingots') return true;
  if (String(item.id || '').endsWith('_ingot')) return true;
  if (
    item.category === 'Ingots & Materials' &&
    /\b(ingot|malachite|moonstone)\b/i.test(item.name || '')
  ) {
    return true;
  }
  return false;
}

const TIER_ACCENTS = {
  iron: {
    dot: 'bg-zinc-400',
    bar: 'from-zinc-400/55',
    glow: 'from-zinc-400/[0.07]',
    badge: 'text-zinc-300 border-zinc-700/75 bg-zinc-800/55'
  },
  hide: {
    dot: 'bg-amber-700',
    bar: 'from-amber-700/65',
    glow: 'from-amber-700/[0.09]',
    badge: 'text-amber-300/90 border-amber-800/70 bg-amber-950/50'
  },
  leather: {
    dot: 'bg-amber-600',
    bar: 'from-amber-600/70',
    glow: 'from-amber-600/[0.09]',
    badge: 'text-amber-200 border-amber-700/65 bg-amber-950/45'
  },
  steel: {
    dot: 'bg-slate-300',
    bar: 'from-slate-300/60',
    glow: 'from-slate-300/[0.08]',
    badge: 'text-slate-200 border-slate-600/65 bg-slate-800/50'
  },
  scaled: {
    dot: 'bg-stone-300',
    bar: 'from-stone-400/60',
    glow: 'from-stone-300/[0.08]',
    badge: 'text-stone-200 border-stone-600/65 bg-stone-800/50'
  },
  dwarven: {
    dot: 'bg-amber-400',
    bar: 'from-amber-400/70',
    glow: 'from-amber-400/[0.09]',
    badge: 'text-amber-200 border-amber-500/40 bg-amber-500/10'
  },
  orichalcum: {
    dot: 'bg-emerald-500',
    bar: 'from-emerald-500/65',
    glow: 'from-emerald-500/[0.09]',
    badge: 'text-emerald-200 border-emerald-500/35 bg-emerald-500/10'
  },
  elven: {
    dot: 'bg-yellow-300',
    bar: 'from-yellow-300/70',
    glow: 'from-yellow-300/[0.09]',
    badge: 'text-yellow-200 border-yellow-500/40 bg-yellow-500/10'
  },
  glass: {
    dot: 'bg-teal-400',
    bar: 'from-teal-400/70',
    glow: 'from-teal-400/[0.09]',
    badge: 'text-teal-200 border-teal-500/40 bg-teal-500/10'
  },
  ebony: {
    dot: 'bg-indigo-400',
    bar: 'from-indigo-400/70',
    glow: 'from-indigo-400/[0.10]',
    badge: 'text-indigo-200 border-indigo-500/40 bg-indigo-500/10'
  },
  daedric: {
    dot: 'bg-rose-500',
    bar: 'from-rose-500/75',
    glow: 'from-rose-500/[0.10]',
    badge: 'text-rose-200 border-rose-500/40 bg-rose-500/10'
  },
  dragonbone: {
    dot: 'bg-orange-300',
    bar: 'from-orange-300/70',
    glow: 'from-orange-300/[0.09]',
    badge: 'text-orange-200 border-orange-400/40 bg-orange-500/10'
  },
  dragonscale: {
    dot: 'bg-orange-300',
    bar: 'from-orange-300/70',
    glow: 'from-orange-300/[0.09]',
    badge: 'text-orange-200 border-orange-400/40 bg-orange-500/10'
  },
  'smelted ingots': {
    dot: 'bg-amber-500',
    bar: 'from-amber-500/70',
    glow: 'from-amber-500/[0.09]',
    badge: 'text-amber-200 border-amber-500/40 bg-amber-500/10'
  },
  'leather & pelts': {
    dot: 'bg-amber-600',
    bar: 'from-amber-600/65',
    glow: 'from-amber-600/[0.09]',
    badge: 'text-amber-200 border-amber-700/60 bg-amber-950/40'
  }
};

const DEFAULT_TIER_ACCENT = {
  dot: 'bg-amber-400/80',
  bar: 'from-amber-500/50',
  glow: 'from-amber-500/[0.07]',
  badge: 'text-amber-200/90 border-amber-500/30 bg-amber-500/10'
};

function getTierAccent(tierName) {
  if (!tierName) return DEFAULT_TIER_ACCENT;
  const key = String(tierName).trim().toLowerCase();
  if (TIER_ACCENTS[key]) return TIER_ACCENTS[key];
  const matched = Object.keys(TIER_ACCENTS).find((k) => key.includes(k));
  return matched ? TIER_ACCENTS[matched] : DEFAULT_TIER_ACCENT;
}

function getCategoryIcon(category) {
  switch (category) {
    case 'All':
      return Sparkles;
    case 'Sets':
      return Layers;
    case 'Upgrades':
      return Anvil;
    case 'Weapons':
      return Swords;
    case 'Armor':
      return Shield;
    case 'Ammo':
      return Crosshair;
    case 'Ingots & Materials':
      return Hammer;
    default:
      return Package;
  }
}

function formatGoldText(amount) {
  return `${Number(amount || 0).toLocaleString()}g`;
}

function GoldAmount({ amount, tone = 'sell', size = 'md' }) {
  const num = Number(amount || 0);
  if (num <= 0) {
    return (
      <span
        title="Price not yet set"
        className={`font-medium text-zinc-600 select-none ${
          size === 'lg' ? 'text-base leading-none' : 'text-xs leading-none'
        }`}
      >
        —
      </span>
    );
  }

  const numberTone =
    tone === 'sell'
      ? 'text-amber-100'
      : 'text-emerald-300/95';
  const unitTone =
    tone === 'sell'
      ? 'text-amber-400/80'
      : 'text-emerald-400/70';

  const numberSize =
    size === 'lg'
      ? 'text-[19px] font-bold tracking-tight leading-none'
      : size === 'md'
      ? 'text-[15px] font-bold tracking-tight leading-none'
      : 'text-[13.5px] font-semibold leading-none';

  const unitSize =
    size === 'lg' ? 'text-[11px] font-bold ml-0.5' : 'text-[10.5px] font-semibold ml-0.5';

  return (
    <span className="inline-flex items-baseline tabular-nums">
      <span className={`${numberSize} ${numberTone}`}>{num.toLocaleString()}</span>
      <span className={`${unitSize} ${unitTone}`}>g</span>
    </span>
  );
}

export default function PublicPriceList() {
  const { enrichedCatalog, categories, subCategories, weaponUpgrades } = useForgeLedgerContext();
  const { workerProfile, canLogSalesPurchases, canManageOrders } = useForgeAuth();

  const [publicCategory, setPublicCategory] = useState('All');
  const [publicSubCategory, setPublicSubCategory] = useState('All');
  const [publicSearch, setPublicSearch] = useState('');
  const [readyOnly, setReadyOnly] = useState(false);
  const [sortBy, setSortBy] = useState('default');
  const [viewMode, setViewMode] = useState(() => {
    try {
      const saved = window.localStorage.getItem(VIEW_MODE_STORAGE_KEY);
      return saved === 'ledger' ? 'ledger' : 'cards';
    } catch {
      return 'cards';
    }
  });
  const [showIngots, setShowIngots] = useState(() => {
    try {
      const saved = window.localStorage.getItem(SHOW_INGOTS_STORAGE_KEY);
      return saved === null ? true : saved === 'true';
    } catch {
      return true;
    }
  });
  const [cartQuantities, setCartQuantities] = useState({});
  const [virtualCartItems, setVirtualCartItems] = useState({});
  const [showCartDrawer, setShowCartDrawer] = useState(false);

  const canCheckout = Boolean(workerProfile && (canLogSalesPurchases || canManageOrders));
  const upgradeTiersCount = Array.isArray(weaponUpgrades?.tiers) ? weaponUpgrades.tiers.length : 0;

  useEffect(() => {
    try {
      window.localStorage.setItem(SHOW_INGOTS_STORAGE_KEY, String(showIngots));
    } catch {
      // ignore storage errors
    }
  }, [showIngots]);

  useEffect(() => {
    try {
      window.localStorage.setItem(VIEW_MODE_STORAGE_KEY, viewMode);
    } catch {
      // ignore storage errors
    }
  }, [viewMode]);

  const baseVisibleCatalog = useMemo(() => {
    if (showIngots) return enrichedCatalog;
    return enrichedCatalog.filter((item) => !isIngotCatalogItem(item));
  }, [enrichedCatalog, showIngots]);

  const setsCount = useMemo(
    () => baseVisibleCatalog.filter((item) => (item.bundleItems || []).length > 0).length,
    [baseVisibleCatalog]
  );

  const readyTotalCount = useMemo(
    () => baseVisibleCatalog.filter((item) => (item.stock || 0) > 0).length,
    [baseVisibleCatalog]
  );

  const visibleCategories = useMemo(() => {
    return categories.filter((cat) =>
      baseVisibleCatalog.some((item) => item.category === cat)
    );
  }, [categories, baseVisibleCatalog]);

  const categoryCounts = useMemo(() => {
    const counts = { All: baseVisibleCatalog.length, Sets: setsCount };
    for (const item of baseVisibleCatalog) {
      counts[item.category] = (counts[item.category] || 0) + 1;
    }
    return counts;
  }, [baseVisibleCatalog, setsCount]);

  useEffect(() => {
    if (
      publicCategory !== 'All' &&
      publicCategory !== 'Sets' &&
      publicCategory !== 'Upgrades' &&
      !visibleCategories.includes(publicCategory)
    ) {
      setPublicCategory('All');
      setPublicSubCategory('All');
    } else if (publicCategory === 'Sets' && setsCount === 0) {
      setPublicCategory('All');
      setPublicSubCategory('All');
    }
  }, [publicCategory, visibleCategories, setsCount]);

  const availablePublicSubTiers = useMemo(() => {
    if (publicCategory === 'All' || publicCategory === 'Upgrades') return [];
    if (publicCategory === 'Sets') {
      const fromSets = baseVisibleCatalog
        .filter((i) => (i.bundleItems || []).length > 0 && i.subCategory)
        .map((i) => i.subCategory);
      const armorOrder = subCategories.Armor || [];
      const unique = Array.from(new Set(fromSets));
      return unique.sort((a, b) => {
        const ia = armorOrder.indexOf(a);
        const ib = armorOrder.indexOf(b);
        if (ia === -1 && ib === -1) return a.localeCompare(b);
        if (ia === -1) return 1;
        if (ib === -1) return -1;
        return ia - ib;
      });
    }
    const configured = (subCategories[publicCategory] || []).filter(
      (tier) => showIngots || tier !== 'Smelted Ingots'
    );
    const fromItems = baseVisibleCatalog
      .filter((i) => i.category === publicCategory && i.subCategory)
      .map((i) => i.subCategory);
    const presentSet = new Set(fromItems);
    const ordered = configured.filter((t) => presentSet.has(t));
    for (const t of fromItems) {
      if (!ordered.includes(t)) ordered.push(t);
    }
    return ordered;
  }, [publicCategory, subCategories, baseVisibleCatalog, showIngots]);

  const filteredPublicItems = useMemo(() => {
    const filtered = baseVisibleCatalog.filter((item) => {
      if (publicCategory === 'Sets') {
        if ((item.bundleItems || []).length === 0) return false;
      } else if (publicCategory !== 'All' && item.category !== publicCategory) {
        return false;
      }
      if (publicSubCategory !== 'All' && (item.subCategory || '') !== publicSubCategory) {
        return false;
      }
      if (readyOnly && (item.stock || 0) <= 0) {
        return false;
      }
      if (publicSearch.trim()) {
        const q = publicSearch.toLowerCase();
        const matches =
          item.name.toLowerCase().includes(q) ||
          (item.subCategory || '').toLowerCase().includes(q) ||
          (item.category || '').toLowerCase().includes(q);
        if (!matches) return false;
      }
      return true;
    });

    if (sortBy === 'price_asc') {
      return [...filtered].sort((a, b) => a.sellPrice - b.sellPrice || a.name.localeCompare(b.name));
    }
    if (sortBy === 'price_desc') {
      return [...filtered].sort((a, b) => b.sellPrice - a.sellPrice || a.name.localeCompare(b.name));
    }
    if (sortBy === 'name_asc') {
      return [...filtered].sort((a, b) => a.name.localeCompare(b.name));
    }
    return filtered;
  }, [baseVisibleCatalog, publicCategory, publicSubCategory, readyOnly, publicSearch, sortBy]);

  const groupedSections = useMemo(() => {
    const isFlatMode = Boolean(publicSearch.trim()) || sortBy !== 'default';
    if (isFlatMode) {
      return [
        {
          id: 'flat_results',
          title: null,
          categoryKey: null,
          accentKey: null,
          hideCategoryBadge: false,
          hideTierBadge: false,
          items: filteredPublicItems
        }
      ];
    }

    if (publicCategory === 'All') {
      const buckets = new Map();
      for (const cat of visibleCategories) {
        buckets.set(cat, []);
      }
      for (const item of filteredPublicItems) {
        const key = item.category || 'Unsorted';
        if (!buckets.has(key)) buckets.set(key, []);
        buckets.get(key).push(item);
      }

      return Array.from(buckets.entries())
        .filter(([, items]) => items.length > 0)
        .map(([cat, items]) => ({
          id: `cat_${cat}`,
          title: cat,
          categoryKey: cat,
          accentKey: cat === 'Ingots & Materials' ? 'smelted ingots' : null,
          categoryIcon: getCategoryIcon(cat),
          hideCategoryBadge: true,
          hideTierBadge: false,
          items
        }));
    }

    if (publicSubCategory !== 'All') {
      return [
        {
          id: `tier_${publicSubCategory}`,
          title: publicSubCategory,
          categoryKey: null,
          accentKey: publicSubCategory,
          hideCategoryBadge: true,
          hideTierBadge: true,
          items: filteredPublicItems
        }
      ];
    }

    const buckets = new Map();
    for (const tier of availablePublicSubTiers) {
      buckets.set(tier, []);
    }
    for (const item of filteredPublicItems) {
      const key = item.subCategory || 'Other';
      if (!buckets.has(key)) buckets.set(key, []);
      buckets.get(key).push(item);
    }

    const nonEmptyBuckets = Array.from(buckets.entries()).filter(([, items]) => items.length > 0);
    const maxItemsInAnyTier = nonEmptyBuckets.reduce(
      (max, [, items]) => Math.max(max, items.length),
      0
    );

    // If each tier only has a single ware (e.g. 1 arrow per metal tier), keep them in one sleek grid
    if (nonEmptyBuckets.length > 1 && maxItemsInAnyTier <= 1) {
      return [
        {
          id: `cat_compact_${publicCategory}`,
          title: publicCategory,
          categoryKey: null,
          accentKey: null,
          categoryIcon: getCategoryIcon(publicCategory),
          hideCategoryBadge: true,
          hideTierBadge: false,
          items: nonEmptyBuckets.flatMap(([, items]) => items)
        }
      ];
    }

    return nonEmptyBuckets.map(([tier, items]) => ({
      id: `tier_${tier}`,
      title: tier,
      categoryKey: null,
      accentKey: tier,
      hideCategoryBadge: true,
      hideTierBadge: true,
      items
    }));
  }, [
    filteredPublicItems,
    publicCategory,
    publicSubCategory,
    publicSearch,
    sortBy,
    visibleCategories,
    availablePublicSubTiers
  ]);

  const cartItems = useMemo(() => {
    return Object.entries(cartQuantities)
      .filter(([, qty]) => qty > 0)
      .map(([itemId, qty]) => {
        const item =
          enrichedCatalog.find((c) => c.id === itemId) || virtualCartItems[itemId];
        return item ? { item, qty } : null;
      })
      .filter(Boolean);
  }, [cartQuantities, enrichedCatalog, virtualCartItems]);

  const cartSummary = useMemo(() => {
    return cartItems.reduce(
      (acc, { item, qty }) => ({
        units: acc.units + qty,
        sellTotal: acc.sellTotal + item.sellPrice * qty
      }),
      { units: 0, sellTotal: 0 }
    );
  }, [cartItems]);

  const handleAddVirtualCartItem = (virtualItem) => {
    if (!virtualItem?.id) return;
    setVirtualCartItems((prev) => ({ ...prev, [virtualItem.id]: virtualItem }));
    setCartQuantities((prev) => ({
      ...prev,
      [virtualItem.id]: (prev[virtualItem.id] || 0) + 1
    }));
  };

  const handleStepCartQty = (itemId, delta) => {
    let removed = false;
    setCartQuantities((prev) => {
      const next = (prev[itemId] || 0) + delta;
      if (next <= 0) {
        removed = true;
        const { [itemId]: _removed, ...rest } = prev;
        return rest;
      }
      return { ...prev, [itemId]: next };
    });
    if (removed) {
      setVirtualCartItems((prev) => {
        if (!prev[itemId]) return prev;
        const { [itemId]: _removed, ...rest } = prev;
        return rest;
      });
    }
  };

  const handleSetCartQty = (itemId, rawVal) => {
    const qty = Math.max(1, Math.floor(Number(rawVal) || 1));
    setCartQuantities((prev) => ({ ...prev, [itemId]: qty }));
  };

  const handleRemoveCartItem = (itemId) => {
    setCartQuantities((prev) => {
      const { [itemId]: _removed, ...rest } = prev;
      return rest;
    });
    setVirtualCartItems((prev) => {
      if (!prev[itemId]) return prev;
      const { [itemId]: _removed, ...rest } = prev;
      return rest;
    });
  };

  const handleClearCart = () => {
    setCartQuantities({});
    setVirtualCartItems({});
  };

  const hasActiveFilters =
    publicCategory !== 'All' ||
    publicSubCategory !== 'All' ||
    readyOnly ||
    Boolean(publicSearch.trim()) ||
    sortBy !== 'default';

  const handleResetFilters = () => {
    setPublicCategory('All');
    setPublicSubCategory('All');
    setReadyOnly(false);
    setPublicSearch('');
    setSortBy('default');
  };

  const categoryTabs = useMemo(() => {
    const tabs = [{ key: 'All', label: 'All Wares', count: categoryCounts.All || 0 }];
    if (setsCount > 0) {
      tabs.push({ key: 'Sets', label: 'Sets', count: setsCount, isAccent: true });
    }
    for (const cat of visibleCategories) {
      tabs.push({ key: cat, label: cat, count: categoryCounts[cat] || 0 });
    }
    tabs.push({
      key: 'Upgrades',
      label: 'Upgrades',
      count: upgradeTiersCount,
      isAccent: true
    });
    return tabs;
  }, [visibleCategories, setsCount, categoryCounts, upgradeTiersCount]);

  return (
    <>
      <main
        className={`max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-8 pt-5 sm:pt-6 space-y-5 ${
          cartItems.length > 0 ? 'pb-28' : 'pb-14'
        }`}
      >
        {/* Refined Minimal Exchange Header */}
        <section className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-2 border-b border-zinc-800/60">
          <div className="space-y-1">
            <div className="text-[11px] font-medium uppercase tracking-[0.16em] text-amber-400/80">
              Whiterun Armory &amp; Exchange
            </div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-[0.03em] text-amber-50 leading-tight">
              Armory Price List
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs tabular-nums">
            <span className="inline-flex items-center gap-1.5 text-zinc-300">
              <span className="w-2 h-2 rounded-full bg-amber-400" />
              <span>We Sell</span>
            </span>
            <span className="inline-flex items-center gap-1.5 text-zinc-300">
              <span className="w-2 h-2 rounded-full bg-emerald-400" />
              <span>We Buy</span>
            </span>
            <span className="text-zinc-700 hidden sm:inline">•</span>
            <span className="text-zinc-400">
              {publicCategory === 'Upgrades' ? (
                <>
                  <strong className="text-zinc-200">{upgradeTiersCount}</strong> upgrade{' '}
                  {upgradeTiersCount === 1 ? 'tier' : 'tiers'}
                </>
              ) : (
                <>
                  <strong className="text-zinc-200">{filteredPublicItems.length}</strong>{' '}
                  {filteredPublicItems.length === 1 ? 'ware' : 'wares'}
                  {readyTotalCount > 0 && (
                    <span className="text-emerald-300/90 ml-2">
                      ({readyTotalCount} ready)
                    </span>
                  )}
                </>
              )}
            </span>
          </div>
        </section>

        {/* Clean Sticky Command Bar */}
        <section className="sticky top-[62px] z-20 rounded-2xl border border-zinc-800/70 bg-[#121216]/95 backdrop-blur-xl shadow-lg shadow-black/35">
          <div className="p-3 sm:p-3.5 space-y-2.5">
            {/* Row 1: Category Tabs + Search + Satchel */}
            <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-2.5">
              <div className="flex flex-wrap items-center gap-1">
                {categoryTabs.map((tab) => {
                  const Icon = getCategoryIcon(tab.key);
                  const active = publicCategory === tab.key;
                  return (
                    <button
                      key={tab.key}
                      type="button"
                      onClick={() => {
                        setPublicCategory(tab.key);
                        setPublicSubCategory('All');
                      }}
                      className={`px-3 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer ${
                        active
                          ? 'bg-amber-500 text-zinc-950 font-semibold'
                          : tab.isAccent
                          ? 'text-amber-300/90 hover:text-amber-200 hover:bg-amber-500/10'
                          : 'text-zinc-400 hover:text-zinc-100 hover:bg-zinc-900/70'
                      }`}
                    >
                      <Icon
                        className={`w-3.5 h-3.5 ${
                          active ? 'text-zinc-950' : tab.isAccent ? 'text-amber-400/90' : 'text-zinc-500'
                        }`}
                      />
                      <span>{tab.label}</span>
                      <span
                        className={`text-[10px] tabular-nums ${
                          active ? 'text-zinc-950/75 font-bold' : 'text-zinc-500'
                        }`}
                      >
                        {tab.count}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center gap-2 w-full xl:w-auto">
                <SearchInput
                  value={publicSearch}
                  onChange={(val) => {
                    setPublicSearch(val);
                    if (val.trim() && publicCategory === 'Upgrades') {
                      setPublicCategory('All');
                    }
                  }}
                  placeholder="Search wares..."
                  className="flex-1 xl:w-64 2xl:w-72 shrink-0"
                  iconClassName="w-4 h-4 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2"
                  inputClassName="w-full pl-9 pr-8 py-1.5 rounded-lg bg-zinc-950/90 border border-zinc-800/80 hover:border-zinc-700 focus:border-amber-500/60 text-xs text-zinc-100 placeholder:text-zinc-500 focus:outline-none transition-colors"
                />

                <button
                  type="button"
                  onClick={() => setShowCartDrawer(true)}
                  className={`px-3 py-1.5 rounded-lg border text-xs font-semibold flex items-center gap-1.5 shrink-0 transition-colors cursor-pointer ${
                    cartSummary.units > 0
                      ? 'bg-amber-500 hover:bg-amber-400 border-amber-400 text-zinc-950 font-bold'
                      : 'bg-zinc-900/70 hover:bg-zinc-800/80 border-zinc-800 text-zinc-200'
                  }`}
                >
                  <Backpack className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Satchel</span>
                  {cartSummary.units > 0 && (
                    <span className="px-1.5 py-0.2 rounded bg-zinc-950/20 text-[11px] font-bold tabular-nums">
                      {cartSummary.units}
                    </span>
                  )}
                </button>
              </div>
            </div>

            {/* Row 2: Tier Pills (when applicable) + Quiet Utility Controls */}
            <div className="pt-2.5 border-t border-zinc-800/50 flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1">
                {publicCategory !== 'All' && availablePublicSubTiers.length > 1 ? (
                  <>
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500 mr-1">
                      Tier
                    </span>
                    {['All', ...availablePublicSubTiers].map((tier) => {
                      const active = publicSubCategory === tier;
                      const accent = tier === 'All' ? null : getTierAccent(tier);
                      return (
                        <button
                          key={tier}
                          type="button"
                          onClick={() => setPublicSubCategory(tier)}
                          className={`px-2 py-1 rounded-md text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                            active
                              ? 'bg-amber-500/15 text-amber-200 border border-amber-500/40'
                              : 'text-zinc-400 border border-transparent hover:text-zinc-200 hover:bg-zinc-900/60'
                          }`}
                        >
                          {accent && <span className={`w-1.5 h-1.5 rounded-full ${accent.dot}`} />}
                          <span>{tier === 'All' ? 'All' : tier}</span>
                        </button>
                      );
                    })}
                  </>
                ) : publicCategory === 'Upgrades' ? (
                  <span className="text-[11px] text-zinc-500">
                    Choose an upgrade material below to see live bench tier prices.
                  </span>
                ) : null}
              </div>

              {/* Right Utility Controls */}
              <div className="flex flex-wrap items-center gap-1.5 ml-auto">
                {publicCategory !== 'Upgrades' && readyTotalCount > 0 && (
                  <button
                    type="button"
                    onClick={() => setReadyOnly((prev) => !prev)}
                    className={`px-2.5 py-1 rounded-lg border text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                      readyOnly
                        ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                        : 'border-transparent text-zinc-400 hover:text-zinc-200 hover:bg-zinc-900/60'
                    }`}
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Ready</span>
                  </button>
                )}

                {publicCategory !== 'Upgrades' && (
                  <button
                    type="button"
                    role="switch"
                    aria-checked={showIngots}
                    onClick={() => setShowIngots((prev) => !prev)}
                    className={`px-2.5 py-1 rounded-lg border text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                      showIngots
                        ? 'bg-amber-500/10 border-amber-500/30 text-amber-200'
                        : 'border-transparent text-zinc-400 hover:text-zinc-200 hover:bg-zinc-900/60'
                    }`}
                  >
                    <span
                      className={`w-1.5 h-1.5 rounded-full transition-colors ${
                        showIngots ? 'bg-amber-400' : 'bg-zinc-600'
                      }`}
                    />
                    <span>Ingots</span>
                  </button>
                )}

                {publicCategory !== 'Upgrades' && (
                  <div className="relative inline-flex items-center">
                    <ArrowUpDown className="w-3 h-3 text-zinc-500 absolute left-2.5 pointer-events-none" />
                    <select
                      aria-label="Sort wares"
                      value={sortBy}
                      onChange={(e) => setSortBy(e.target.value)}
                      className="pl-7 pr-5 py-1 rounded-lg bg-zinc-900/70 border border-zinc-800/80 hover:border-zinc-700 focus:border-amber-500/50 text-xs font-medium text-zinc-300 focus:outline-none cursor-pointer"
                    >
                      <option value="default">Tier Order</option>
                      <option value="price_asc">Price: Low → High</option>
                      <option value="price_desc">Price: High → Low</option>
                      <option value="name_asc">Name: A → Z</option>
                    </select>
                  </div>
                )}

                {/* Board / Ledger View Switcher */}
                <div
                  role="group"
                  aria-label="Price list layout"
                  className="inline-flex items-center p-0.5 rounded-lg bg-zinc-950/90 border border-zinc-800/80"
                >
                  <button
                    type="button"
                    onClick={() => setViewMode('cards')}
                    title="Card Board View"
                    className={`px-2 py-1 rounded-md text-xs font-medium inline-flex items-center gap-1 transition-colors cursor-pointer ${
                      viewMode === 'cards'
                        ? 'bg-zinc-800 text-amber-200'
                        : 'text-zinc-500 hover:text-zinc-300'
                    }`}
                  >
                    <LayoutGrid className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">Board</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode('ledger')}
                    title="Compact Price Sheet View"
                    className={`px-2 py-1 rounded-md text-xs font-medium inline-flex items-center gap-1 transition-colors cursor-pointer ${
                      viewMode === 'ledger'
                        ? 'bg-zinc-800 text-amber-200'
                        : 'text-zinc-500 hover:text-zinc-300'
                    }`}
                  >
                    <List className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">Ledger</span>
                  </button>
                </div>

                {hasActiveFilters && (
                  <button
                    type="button"
                    onClick={handleResetFilters}
                    title="Reset all filters"
                    className="px-2 py-1 rounded-lg text-xs font-medium text-zinc-400 hover:text-amber-200 hover:bg-zinc-900 inline-flex items-center gap-1 transition-colors cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                    <span>Reset</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* Upgrades Bench Section OR Catalog Wares */}
        {publicCategory === 'Upgrades' ? (
          <PublicUpgradesSection
            viewMode={viewMode}
            cartQuantities={cartQuantities}
            onAddUpgradeToCart={handleAddVirtualCartItem}
            onStepCartQty={handleStepCartQty}
          />
        ) : filteredPublicItems.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-zinc-800 bg-[#131317]/85 p-12 text-center space-y-3">
            <div className="w-12 h-12 rounded-2xl bg-zinc-900/90 border border-zinc-800 flex items-center justify-center mx-auto text-amber-500/70">
              <Flame className="w-5 h-5" />
            </div>
            <div className="space-y-1">
              <p className="font-display text-base font-bold text-zinc-200 tracking-wide">
                No Wares Found
              </p>
              <p className="text-xs text-zinc-500">
                Try clearing the search bar or switching categories above.
              </p>
            </div>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="px-4 py-1.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 text-xs font-semibold text-amber-200 cursor-pointer transition-colors"
              >
                Reset filters
              </button>
            )}
          </div>
        ) : (
          <div className="space-y-8">
            {groupedSections.map((section) => {
              const SectionIcon = section.categoryIcon;
              const sectionAccent = section.accentKey ? getTierAccent(section.accentKey) : null;
              const pricedValues = section.items
                .map((i) => i.sellPrice)
                .filter((p) => Number(p) > 0);
              const hasPricedRange = pricedValues.length > 0;
              const minPrice = hasPricedRange ? Math.min(...pricedValues) : 0;
              const maxPrice = hasPricedRange ? Math.max(...pricedValues) : 0;

              return (
                <section key={section.id} className="space-y-3.5">
                  {/* Clean Editorial Section Header */}
                  {section.title && (
                    <div className="flex items-center justify-between gap-3 pb-2 border-b border-zinc-800/50">
                      <div className="flex items-center gap-2.5 min-w-0">
                        {SectionIcon ? (
                          <SectionIcon className="w-4 h-4 text-amber-400/80 shrink-0" />
                        ) : (
                          <span
                            className={`w-2 h-2 rounded-full shrink-0 ${
                              sectionAccent?.dot || 'bg-amber-400'
                            }`}
                          />
                        )}
                        <h3 className="font-display text-base font-bold text-amber-100/95 tracking-[0.04em] truncate">
                          {section.title}
                        </h3>
                        <span className="text-xs font-medium text-zinc-500 tabular-nums shrink-0">
                          {section.items.length}
                        </span>
                      </div>

                      <div className="flex items-center gap-3 shrink-0">
                        {hasPricedRange && (
                          <span className="text-[11px] font-medium text-zinc-500 tabular-nums">
                            {minPrice === maxPrice
                              ? formatGoldText(minPrice)
                              : `${formatGoldText(minPrice)} – ${formatGoldText(maxPrice)}`}
                          </span>
                        )}
                        {section.categoryKey && publicCategory === 'All' && (
                          <button
                            type="button"
                            onClick={() => {
                              setPublicCategory(section.categoryKey);
                              setPublicSubCategory('All');
                            }}
                            className="inline-flex items-center gap-0.5 text-[11px] font-medium text-amber-300/80 hover:text-amber-200 transition-colors cursor-pointer"
                          >
                            <span>Filter</span>
                            <ChevronRight className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  )}

                  {/* CARD BOARD VIEW */}
                  {viewMode === 'cards' ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                      {section.items.map((item) => {
                        const inCartQty = cartQuantities[item.id] || 0;
                        const isSet = (item.bundleItems || []).length > 0;
                        const isAmmo = item.category === 'Ammo';
                        const packSize = Math.max(1, Math.floor(Number(item.packSize) || 1));
                        const hasBundleTag = isAmmo || packSize > 1;
                        const tierAccent = getTierAccent(item.subCategory);
                        const showTierTag = !section.hideTierBadge && Boolean(item.subCategory);
                        const showCatTag =
                          !section.hideCategoryBadge && Boolean(item.category) && !isAmmo;
                        const hasTopBadges = isSet || hasBundleTag || showTierTag || showCatTag;

                        return (
                          <article
                            key={item.id}
                            className={`group relative overflow-hidden rounded-xl border flex flex-col justify-between transition-colors ${
                              inCartQty > 0
                                ? 'bg-amber-500/[0.06] border-amber-500/50'
                                : 'bg-[#151519] border-zinc-800/70 hover:border-zinc-700'
                            }`}
                          >
                            {/* Subtle tier hairline along top edge */}
                            <div
                              aria-hidden="true"
                              className={`h-[2px] w-full bg-gradient-to-r ${
                                inCartQty > 0
                                  ? 'from-amber-400 via-amber-500/70 to-transparent'
                                  : `${tierAccent.bar} via-transparent to-transparent opacity-70`
                              }`}
                            />

                            <div className="p-4 flex-1 flex flex-col justify-between gap-4">
                              {/* Meta & Title */}
                              <div className="space-y-1.5">
                                {(hasTopBadges || item.stock > 0) && (
                                  <div className="flex items-center justify-between gap-2 text-[11px]">
                                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 min-w-0 text-zinc-400">
                                      {isSet && (
                                        <span className="font-semibold uppercase tracking-wider text-[10px] text-amber-300">
                                          Set
                                        </span>
                                      )}
                                      {hasBundleTag && (
                                        <span className="font-semibold text-[10px] text-sky-300 tabular-nums">
                                          {isAmmo && packSize > 1
                                            ? `Ammo ×${packSize}`
                                            : isAmmo
                                            ? 'Ammo'
                                            : `×${packSize} Pack`}
                                        </span>
                                      )}
                                      {showTierTag && (
                                        <span className="inline-flex items-center gap-1.5 font-medium text-zinc-300">
                                          <span className={`w-1.5 h-1.5 rounded-full ${tierAccent.dot}`} />
                                          {item.subCategory}
                                        </span>
                                      )}
                                      {showCatTag && (
                                        <span className="text-zinc-500">{item.category}</span>
                                      )}
                                    </div>

                                    {item.stock > 0 && (
                                      <span className="shrink-0 inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-300 tabular-nums">
                                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                                        {item.stock} ready
                                      </span>
                                    )}
                                  </div>
                                )}

                                <h4 className="text-[15px] font-semibold text-zinc-100 leading-snug tracking-[-0.01em] group-hover:text-amber-50 transition-colors">
                                  {item.name}
                                </h4>
                              </div>

                              {/* Price & Action Footer */}
                              <div className="pt-3 border-t border-zinc-800/50 flex items-end justify-between gap-2">
                                <div className="flex items-end gap-4">
                                  <div title="Price to purchase this ware from the Skyforge">
                                    <div className="text-[10px] font-medium text-zinc-500 leading-none mb-1.5">
                                      {packSize > 1 ? `Sell / ${packSize}` : 'Sell'}
                                    </div>
                                    <GoldAmount amount={item.sellPrice} tone="sell" size="lg" />
                                  </div>

                                  <div title="What the Skyforge pays you for this ware">
                                    <div className="text-[10px] font-medium text-zinc-500 leading-none mb-1.5">
                                      {packSize > 1 ? `Buy / ${packSize}` : 'Buy'}
                                    </div>
                                    <GoldAmount
                                      amount={item.buyFromCustomerPrice}
                                      tone="buy"
                                      size="sm"
                                    />
                                  </div>
                                </div>

                                {inCartQty > 0 ? (
                                  <div className="flex items-center gap-1 shrink-0">
                                    <button
                                      type="button"
                                      aria-label={`Remove one ${item.name}`}
                                      onClick={() => handleStepCartQty(item.id, -1)}
                                      className="p-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-300 cursor-pointer transition-colors"
                                    >
                                      <Minus className="w-3.5 h-3.5" />
                                    </button>
                                    <span className="min-w-[28px] text-center px-1.5 py-1 rounded-lg bg-amber-500 text-zinc-950 font-bold text-xs tabular-nums">
                                      ×{inCartQty}
                                    </span>
                                    <button
                                      type="button"
                                      aria-label={`Add one more ${item.name}`}
                                      onClick={() => handleStepCartQty(item.id, 1)}
                                      className="p-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-300 cursor-pointer transition-colors"
                                    >
                                      <Plus className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => handleStepCartQty(item.id, 1)}
                                    className="px-2.5 py-1.5 rounded-lg bg-zinc-900/80 hover:bg-amber-500 border border-zinc-800 hover:border-amber-400 text-zinc-300 hover:text-zinc-950 font-medium text-xs inline-flex items-center gap-1 transition-colors cursor-pointer shrink-0"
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
                    </div>
                  ) : (
                    /* COMPACT LEDGER TABLE VIEW */
                    <div className="rounded-xl border border-zinc-800/60 bg-[#141418] overflow-hidden">
                      <div className="grid grid-cols-[minmax(0,1fr)_88px_82px_92px] sm:grid-cols-[minmax(0,1fr)_115px_110px_116px] items-center gap-2 px-4 py-2.5 bg-zinc-900/45 border-b border-zinc-800/60 text-[10px] font-semibold uppercase tracking-[0.12em] text-zinc-500">
                        <span>Ware</span>
                        <span className="text-right text-amber-400/90">We Sell</span>
                        <span className="text-right text-emerald-400/80">We Buy</span>
                        <span className="text-right">Satchel</span>
                      </div>

                      <div className="divide-y divide-zinc-800/40">
                        {section.items.map((item) => {
                          const inCartQty = cartQuantities[item.id] || 0;
                          const isSet = (item.bundleItems || []).length > 0;
                          const isAmmo = item.category === 'Ammo';
                          const packSize = Math.max(1, Math.floor(Number(item.packSize) || 1));
                          const hasBundleTag = isAmmo || packSize > 1;
                          const tierAccent = getTierAccent(item.subCategory);
                          const showTierTag = !section.hideTierBadge && Boolean(item.subCategory);
                          const showCatTag =
                            !section.hideCategoryBadge && Boolean(item.category) && !isAmmo;

                          return (
                            <div
                              key={item.id}
                              className={`relative grid grid-cols-[minmax(0,1fr)_88px_82px_92px] sm:grid-cols-[minmax(0,1fr)_115px_110px_116px] items-center gap-2 px-4 py-2.5 transition-colors ${
                                inCartQty > 0
                                  ? 'bg-amber-500/[0.09]'
                                  : 'hover:bg-zinc-900/80'
                              }`}
                            >
                              {inCartQty > 0 && (
                                <span
                                  aria-hidden="true"
                                  className="absolute inset-y-0 left-0 w-0.5 bg-amber-400"
                                />
                              )}

                              <div className="min-w-0 flex flex-wrap items-center gap-x-2 gap-y-1">
                                <span className="text-sm font-medium text-zinc-100 truncate">
                                  {item.name}
                                </span>
                                {isSet && (
                                  <span className="px-1.5 py-0.2 rounded bg-amber-500/20 border border-amber-500/40 text-[10px] font-bold uppercase tracking-wider text-amber-200 inline-flex items-center gap-0.5">
                                    <Layers className="w-2.5 h-2.5" />
                                    Set
                                  </span>
                                )}
                                {hasBundleTag && (
                                  <span className="px-1.5 py-0.2 rounded bg-sky-500/15 border border-sky-400/40 text-[10px] font-bold uppercase tracking-wider text-sky-200 inline-flex items-center gap-1 tabular-nums">
                                    {isAmmo && <Crosshair className="w-2.5 h-2.5 text-sky-300" />}
                                    {isAmmo && packSize > 1
                                      ? `Ammo ×${packSize}`
                                      : isAmmo
                                      ? 'Ammo'
                                      : `×${packSize} Pack`}
                                  </span>
                                )}
                                {showTierTag && (
                                  <span
                                    className={`px-1.5 py-0.2 rounded border text-[10px] font-medium inline-flex items-center gap-1 ${tierAccent.badge}`}
                                  >
                                    <span className={`w-1.5 h-1.5 rounded-full ${tierAccent.dot}`} />
                                    {item.subCategory}
                                  </span>
                                )}
                                {showCatTag && (
                                  <span className="hidden md:inline px-1.5 py-0.2 rounded bg-zinc-900 border border-zinc-800 text-[10px] text-zinc-400">
                                    {item.category}
                                  </span>
                                )}
                                {item.stock > 0 && (
                                  <span className="inline-flex items-center gap-1 px-1.5 py-0.2 rounded-full bg-emerald-500/14 border border-emerald-500/35 text-[10px] font-semibold text-emerald-300 tabular-nums">
                                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                                    {item.stock} Ready
                                  </span>
                                )}
                              </div>

                              <div className="text-right">
                                <GoldAmount amount={item.sellPrice} tone="sell" size="md" />
                              </div>

                              <div className="text-right">
                                <GoldAmount
                                  amount={item.buyFromCustomerPrice}
                                  tone="buy"
                                  size="sm"
                                />
                              </div>

                              <div className="flex justify-end">
                                {inCartQty > 0 ? (
                                  <div className="flex items-center gap-1">
                                    <button
                                      type="button"
                                      aria-label={`Remove one ${item.name}`}
                                      onClick={() => handleStepCartQty(item.id, -1)}
                                      className="p-1 rounded-md bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-zinc-200 cursor-pointer"
                                    >
                                      <Minus className="w-3 h-3" />
                                    </button>
                                    <span className="min-w-[26px] text-center px-1 py-0.5 rounded-md bg-gradient-to-b from-amber-400 to-amber-500 text-zinc-950 font-extrabold text-[11px] tabular-nums">
                                      ×{inCartQty}
                                    </span>
                                    <button
                                      type="button"
                                      aria-label={`Add one more ${item.name}`}
                                      onClick={() => handleStepCartQty(item.id, 1)}
                                      className="p-1 rounded-md bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-zinc-200 cursor-pointer"
                                    >
                                      <Plus className="w-3 h-3" />
                                    </button>
                                  </div>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => handleStepCartQty(item.id, 1)}
                                    className="px-2.5 py-1 rounded-lg bg-zinc-900 hover:bg-amber-500 border border-zinc-700/90 hover:border-amber-400 text-zinc-200 hover:text-zinc-950 font-semibold text-xs inline-flex items-center gap-1 transition-colors cursor-pointer"
                                  >
                                    <Plus className="w-3 h-3" />
                                    <span>Add</span>
                                  </button>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </section>
              );
            })}

            {/* Bench Upgrades Callout in All Wares View */}
            {publicCategory === 'All' && !publicSearch.trim() && !readyOnly && (
              <section className="rounded-2xl border border-amber-500/25 bg-gradient-to-r from-[#191512] via-[#141418] to-[#131317] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3.5 shadow-lg shadow-black/35">
                <div className="flex items-start gap-3">
                  <div className="p-2.5 rounded-xl bg-amber-500/15 border border-amber-500/35 text-amber-300 shrink-0">
                    <Anvil className="w-5 h-5" />
                  </div>
                  <div className="space-y-0.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-display text-base font-bold text-amber-100 tracking-[0.04em]">
                        Weapon Bench Upgrades
                      </h3>
                      <span className="px-2 py-0.5 rounded-full bg-zinc-900 border border-zinc-800 text-[10px] font-semibold text-amber-300 tabular-nums">
                        {upgradeTiersCount} {upgradeTiersCount === 1 ? 'tier' : 'tiers'}
                      </span>
                    </div>
                    <p className="text-xs text-zinc-400">
                      Bringing a weapon to the bench? Pick its upgrade material to see live tier
                      costs and add upgrades to your satchel.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setPublicCategory('Upgrades');
                    setPublicSubCategory('All');
                  }}
                  className="px-4 py-2 rounded-xl bg-gradient-to-b from-amber-400 to-amber-500 hover:from-amber-300 hover:to-amber-400 text-zinc-950 font-bold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer transition-all shadow-md shadow-amber-500/20 shrink-0"
                >
                  <span>Open Upgrade Bench</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </section>
            )}
          </div>
        )}
      </main>

      {/* Floating Bottom Satchel Tally Bar */}
      {cartItems.length > 0 && !showCartDrawer && (
        <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-40 w-[calc(100%-2rem)] max-w-xl">
          <div className="bg-[#151418]/95 backdrop-blur-xl border border-amber-500/50 rounded-2xl px-4 py-3 shadow-2xl shadow-black/75 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="p-2 rounded-xl bg-amber-500/15 border border-amber-500/35 text-amber-300 shrink-0">
                <Backpack className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="text-xs font-bold text-zinc-100 tabular-nums">
                  {cartSummary.units} {cartSummary.units === 1 ? 'ware' : 'wares'} in satchel{' '}
                  <span className="text-zinc-600">•</span>{' '}
                  <span className="text-amber-300">{formatGoldText(cartSummary.sellTotal)}</span>
                </div>
                <div className="text-[11px] text-zinc-400 truncate">
                  {cartItems.map(({ item, qty }) => `${qty}× ${item.name}`).join(', ')}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={handleClearCart}
                title="Clear satchel"
                className="p-2 rounded-xl bg-zinc-900 hover:bg-red-950/70 border border-zinc-800 text-zinc-400 hover:text-red-300 cursor-pointer transition-colors"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setShowCartDrawer(true)}
                className="px-4 py-2 rounded-xl bg-gradient-to-b from-amber-400 to-amber-500 hover:from-amber-300 hover:to-amber-400 text-zinc-950 font-bold text-xs cursor-pointer transition-all shadow-md shadow-amber-500/20"
              >
                {canCheckout ? 'Checkout / Order' : 'View Tally'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Slide-over Satchel & Checkout Drawer */}
      {showCartDrawer && (
        <PriceListCartDrawer
          cartItems={cartItems}
          onStepQty={handleStepCartQty}
          onSetQty={handleSetCartQty}
          onRemoveItem={handleRemoveCartItem}
          onClearCart={handleClearCart}
          onClose={() => setShowCartDrawer(false)}
        />
      )}
    </>
  );
}
