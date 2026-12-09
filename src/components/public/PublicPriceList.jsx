import React, { useState, useMemo, useEffect } from 'react';
import {
  ArrowUpDown,
  Backpack,
  CheckCircle2,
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
  iron: { dot: 'bg-zinc-400', bar: 'from-zinc-400/50', badge: 'text-zinc-300 border-zinc-700/80 bg-zinc-800/60' },
  hide: { dot: 'bg-amber-700', bar: 'from-amber-700/60', badge: 'text-amber-300/90 border-amber-800/70 bg-amber-950/50' },
  steel: { dot: 'bg-slate-300', bar: 'from-slate-300/55', badge: 'text-slate-200 border-slate-600/70 bg-slate-800/50' },
  scaled: { dot: 'bg-stone-300', bar: 'from-stone-400/55', badge: 'text-stone-200 border-stone-600/70 bg-stone-800/50' },
  dwarven: { dot: 'bg-amber-400', bar: 'from-amber-400/65', badge: 'text-amber-200 border-amber-500/40 bg-amber-500/10' },
  orichalcum: { dot: 'bg-emerald-500', bar: 'from-emerald-500/60', badge: 'text-emerald-200 border-emerald-500/35 bg-emerald-500/10' },
  elven: { dot: 'bg-yellow-300', bar: 'from-yellow-300/65', badge: 'text-yellow-200 border-yellow-500/40 bg-yellow-500/10' },
  glass: { dot: 'bg-teal-400', bar: 'from-teal-400/65', badge: 'text-teal-200 border-teal-500/40 bg-teal-500/10' },
  ebony: { dot: 'bg-indigo-400', bar: 'from-indigo-400/65', badge: 'text-indigo-200 border-indigo-500/40 bg-indigo-500/10' },
  daedric: { dot: 'bg-rose-500', bar: 'from-rose-500/70', badge: 'text-rose-200 border-rose-500/40 bg-rose-500/10' },
  dragonbone: { dot: 'bg-orange-300', bar: 'from-orange-300/65', badge: 'text-orange-200 border-orange-400/40 bg-orange-500/10' },
  dragonscale: { dot: 'bg-orange-300', bar: 'from-orange-300/65', badge: 'text-orange-200 border-orange-400/40 bg-orange-500/10' },
  'smelted ingots': { dot: 'bg-amber-500', bar: 'from-amber-500/65', badge: 'text-amber-200 border-amber-500/40 bg-amber-500/10' },
  'leather & pelts': { dot: 'bg-amber-600', bar: 'from-amber-600/60', badge: 'text-amber-200 border-amber-700/60 bg-amber-950/40' }
};

const DEFAULT_TIER_ACCENT = {
  dot: 'bg-amber-400/80',
  bar: 'from-amber-500/45',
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
    case 'Weapons':
      return Swords;
    case 'Armor':
      return Shield;
    case 'Ingots & Materials':
      return Hammer;
    default:
      return Package;
  }
}

function formatGold(amount) {
  return `${Number(amount || 0).toLocaleString()}g`;
}

export default function PublicPriceList() {
  const { enrichedCatalog, categories, subCategories } = useForgeLedgerContext();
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
  const [showCartDrawer, setShowCartDrawer] = useState(false);

  const canCheckout = Boolean(workerProfile && (canLogSalesPurchases || canManageOrders));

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
    if (publicCategory === 'All') return [];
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

  // Group wares by tier (within a category) or by category (in All) when using default order without search
  const groupedSections = useMemo(() => {
    const isFlatMode = Boolean(publicSearch.trim()) || sortBy !== 'default';
    if (isFlatMode) {
      return [
        {
          id: 'flat_results',
          title: null,
          subtitle: null,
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
          subtitle: null,
          accentKey: cat === 'Ingots & Materials' ? 'smelted ingots' : null,
          categoryIcon: getCategoryIcon(cat),
          hideCategoryBadge: true,
          hideTierBadge: false,
          items
        }));
    }

    // Specific category or Sets: group by subCategory in canonical tier order
    if (publicSubCategory !== 'All') {
      return [
        {
          id: `tier_${publicSubCategory}`,
          title: publicSubCategory,
          subtitle: publicCategory === 'Sets' ? 'Complete Armor Sets' : publicCategory,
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

    return Array.from(buckets.entries())
      .filter(([, items]) => items.length > 0)
      .map(([tier, items]) => ({
        id: `tier_${tier}`,
        title: tier,
        subtitle: publicCategory === 'Sets' ? 'Armor Sets' : publicCategory,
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
        const item = enrichedCatalog.find((c) => c.id === itemId);
        return item ? { item, qty } : null;
      })
      .filter(Boolean);
  }, [cartQuantities, enrichedCatalog]);

  const cartSummary = useMemo(() => {
    return cartItems.reduce(
      (acc, { item, qty }) => ({
        units: acc.units + qty,
        sellTotal: acc.sellTotal + item.sellPrice * qty
      }),
      { units: 0, sellTotal: 0 }
    );
  }, [cartItems]);

  const handleStepCartQty = (itemId, delta) => {
    setCartQuantities((prev) => {
      const next = (prev[itemId] || 0) + delta;
      if (next <= 0) {
        const { [itemId]: _removed, ...rest } = prev;
        return rest;
      }
      return { ...prev, [itemId]: next };
    });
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
  };

  const handleClearCart = () => setCartQuantities({});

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
      tabs.push({ key: 'Sets', label: 'Sets', count: setsCount, isSets: true });
    }
    for (const cat of visibleCategories) {
      tabs.push({ key: cat, label: cat, count: categoryCounts[cat] || 0 });
    }
    return tabs;
  }, [visibleCategories, setsCount, categoryCounts]);

  return (
    <>
      <main
        className={`max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-6 space-y-5 ${
          cartItems.length > 0 ? 'pb-28' : 'pb-12'
        }`}
      >
        {/* Forge Exchange Masthead & Command Bar */}
        <section className="relative overflow-hidden rounded-2xl border border-zinc-800/90 bg-gradient-to-br from-[#191614] via-[#141417] to-[#111114] shadow-xl shadow-black/35">
          {/* Subtle warm hearth highlight along top edge */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-amber-500/50 to-transparent"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-24 left-1/4 w-96 h-48 rounded-full bg-amber-500/[0.06] blur-3xl"
          />

          <div className="relative p-4 sm:p-5 lg:p-6 space-y-4">
            {/* Top Row: Title + Rate Legend + Search & Satchel */}
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-amber-500/12 border border-amber-500/30 text-[10px] font-bold uppercase tracking-widest text-amber-300">
                    <Flame className="w-3 h-3 text-amber-400" />
                    <span>Skyforge Exchange</span>
                  </span>
                  <span className="inline-flex items-center gap-1.5 text-[11px] text-zinc-400">
                    <span className="inline-flex items-center gap-1">
                      <span className="w-1.5 h-1.5 rounded-full bg-amber-400" />
                      <span className="text-amber-200 font-medium">We Sell</span>
                    </span>
                    <span className="text-zinc-700">/</span>
                    <span className="inline-flex items-center gap-1">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                      <span className="text-emerald-300 font-medium">We Buy</span>
                    </span>
                  </span>
                </div>
                <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                  <h2 className="text-2xl sm:text-[26px] font-serif font-bold tracking-tight text-zinc-50 leading-tight">
                    Armory Price List
                  </h2>
                  <span className="text-xs text-zinc-400 tabular-nums">
                    <strong className="text-zinc-200">{filteredPublicItems.length}</strong>{' '}
                    {filteredPublicItems.length === 1 ? 'ware' : 'wares'}
                    {readyTotalCount > 0 && (
                      <>
                        {' '}
                        <span className="text-zinc-700">•</span>{' '}
                        <span className="text-emerald-400 font-medium">
                          {readyTotalCount} ready now
                        </span>
                      </>
                    )}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-2 w-full lg:w-auto">
                <SearchInput
                  value={publicSearch}
                  onChange={setPublicSearch}
                  placeholder="Search sword, ebony, armor, ingot..."
                  className="flex-1 lg:w-80 xl:w-96 shrink-0"
                  iconClassName="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2"
                  inputClassName="w-full pl-10 pr-9 py-2.5 rounded-xl bg-zinc-950/90 border border-zinc-800 hover:border-zinc-700 focus:border-amber-500/60 text-xs text-zinc-100 placeholder:text-zinc-500 focus:outline-none transition-colors"
                />

                <button
                  type="button"
                  onClick={() => setShowCartDrawer(true)}
                  className={`px-3.5 py-2.5 rounded-xl border text-xs font-bold flex items-center gap-2 shrink-0 transition-all cursor-pointer ${
                    cartSummary.units > 0
                      ? 'bg-amber-500 hover:bg-amber-400 border-amber-400 text-zinc-950 shadow-md shadow-amber-500/20'
                      : 'bg-zinc-950/90 hover:bg-zinc-900 border-zinc-800 hover:border-zinc-700 text-zinc-200'
                  }`}
                >
                  <Backpack className="w-4 h-4" />
                  <span className="hidden sm:inline">Satchel</span>
                  {cartSummary.units > 0 && (
                    <span className="px-1.5 py-0.5 rounded-md bg-zinc-950/20 text-[11px] font-extrabold tabular-nums">
                      {cartSummary.units}
                    </span>
                  )}
                </button>
              </div>
            </div>

            {/* Category Navigation & Utility Controls */}
            <div className="pt-3.5 border-t border-zinc-800/80 flex flex-col xl:flex-row xl:items-center justify-between gap-3">
              {/* Category Pills */}
              <div className="flex flex-wrap items-center gap-1.5">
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
                      className={`px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer ${
                        active
                          ? 'bg-amber-500 text-zinc-950 shadow-sm shadow-amber-500/20'
                          : tab.isSets
                          ? 'bg-zinc-950/80 text-amber-200 border border-amber-500/30 hover:border-amber-500/60 hover:bg-amber-500/10'
                          : 'bg-zinc-950/80 text-zinc-300 border border-zinc-800/90 hover:border-zinc-700 hover:text-zinc-100'
                      }`}
                    >
                      <Icon className={`w-3.5 h-3.5 ${active ? 'text-zinc-950' : tab.isSets ? 'text-amber-400' : 'text-zinc-500'}`} />
                      <span>{tab.label}</span>
                      <span
                        className={`text-[10px] tabular-nums px-1.5 py-0.2 rounded-full ${
                          active
                            ? 'bg-zinc-950/20 text-zinc-950 font-bold'
                            : 'bg-zinc-900 text-zinc-500'
                        }`}
                      >
                        {tab.count}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Right Utility Controls: Ready Filter, Ingots Toggle, Sort, View Mode */}
              <div className="flex flex-wrap items-center gap-2">
                {readyTotalCount > 0 && (
                  <button
                    type="button"
                    onClick={() => setReadyOnly((prev) => !prev)}
                    className={`px-2.5 py-1.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                      readyOnly
                        ? 'bg-emerald-500/15 border-emerald-500/50 text-emerald-300'
                        : 'bg-zinc-950/80 border-zinc-800 text-zinc-400 hover:text-zinc-200 hover:border-zinc-700'
                    }`}
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Ready Only</span>
                  </button>
                )}

                <button
                  type="button"
                  role="switch"
                  aria-checked={showIngots}
                  onClick={() => setShowIngots((prev) => !prev)}
                  className={`px-2.5 py-1.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer ${
                    showIngots
                      ? 'bg-amber-500/10 border-amber-500/35 text-amber-200'
                      : 'bg-zinc-950/80 border-zinc-800 text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  <span
                    className={`w-2 h-2 rounded-full transition-colors ${
                      showIngots ? 'bg-amber-400' : 'bg-zinc-600'
                    }`}
                  />
                  <span>Ingots</span>
                </button>

                <div className="relative inline-flex items-center">
                  <ArrowUpDown className="w-3.5 h-3.5 text-zinc-500 absolute left-2.5 pointer-events-none" />
                  <select
                    aria-label="Sort wares"
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value)}
                    className="pl-7 pr-7 py-1.5 rounded-xl bg-zinc-950/80 border border-zinc-800 hover:border-zinc-700 focus:border-amber-500/50 text-xs font-medium text-zinc-300 focus:outline-none cursor-pointer"
                  >
                    <option value="default">Tier Order</option>
                    <option value="price_asc">Price: Low → High</option>
                    <option value="price_desc">Price: High → Low</option>
                    <option value="name_asc">Name: A → Z</option>
                  </select>
                </div>

                {/* Board / Ledger View Switcher */}
                <div
                  role="group"
                  aria-label="Price list layout"
                  className="inline-flex items-center p-0.5 rounded-xl bg-zinc-950/90 border border-zinc-800"
                >
                  <button
                    type="button"
                    onClick={() => setViewMode('cards')}
                    title="Card Board View"
                    className={`px-2.5 py-1 rounded-lg text-xs font-semibold inline-flex items-center gap-1 transition-colors cursor-pointer ${
                      viewMode === 'cards'
                        ? 'bg-zinc-800 text-amber-200 shadow-xs'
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
                    className={`px-2.5 py-1 rounded-lg text-xs font-semibold inline-flex items-center gap-1 transition-colors cursor-pointer ${
                      viewMode === 'ledger'
                        ? 'bg-zinc-800 text-amber-200 shadow-xs'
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
                    className="px-2 py-1.5 rounded-xl text-xs font-medium text-zinc-400 hover:text-amber-300 inline-flex items-center gap-1 transition-colors cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                    <span>Reset</span>
                  </button>
                )}
              </div>
            </div>

            {/* Sub-Tier Filter Strip */}
            {publicCategory !== 'All' && availablePublicSubTiers.length > 1 && (
              <div className="pt-1 flex flex-wrap items-center gap-1.5">
                <span className="text-[10px] font-bold uppercase tracking-widest text-zinc-500 mr-1">
                  Material Tier
                </span>
                {['All', ...availablePublicSubTiers].map((tier) => {
                  const active = publicSubCategory === tier;
                  const accent = tier === 'All' ? null : getTierAccent(tier);
                  return (
                    <button
                      key={tier}
                      type="button"
                      onClick={() => setPublicSubCategory(tier)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 transition-all cursor-pointer ${
                        active
                          ? 'bg-amber-500/20 text-amber-200 border border-amber-500/50'
                          : 'bg-zinc-900/75 text-zinc-400 border border-zinc-800/80 hover:text-zinc-200 hover:border-zinc-700'
                      }`}
                    >
                      {accent && <span className={`w-1.5 h-1.5 rounded-full ${accent.dot}`} />}
                      <span>{tier === 'All' ? 'All Tiers' : tier}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </section>

        {/* Empty State */}
        {filteredPublicItems.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-zinc-800 bg-[#141417]/80 p-12 text-center space-y-3">
            <div className="w-11 h-11 rounded-2xl bg-zinc-900 border border-zinc-800 flex items-center justify-center mx-auto text-zinc-500">
              <Flame className="w-5 h-5" />
            </div>
            <div className="space-y-1">
              <p className="text-base font-serif font-semibold text-zinc-200">
                No wares match your filter
              </p>
              <p className="text-xs text-zinc-500">
                Try clearing the search bar or switching categories above.
              </p>
            </div>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="px-3.5 py-1.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 text-xs font-semibold text-amber-200 cursor-pointer transition-colors"
              >
                Reset filters
              </button>
            )}
          </div>
        ) : (
          <div className="space-y-7">
            {groupedSections.map((section) => {
              const SectionIcon = section.categoryIcon;
              const sectionAccent = section.accentKey ? getTierAccent(section.accentKey) : null;
              const pricedValues = section.items
                .map((i) => i.sellPrice)
                .filter((p) => Number(p) > 0);
              const rangeSource =
                pricedValues.length > 0 ? pricedValues : section.items.map((i) => i.sellPrice);
              const minPrice = Math.min(...rangeSource);
              const maxPrice = Math.max(...rangeSource);

              return (
                <section key={section.id} className="space-y-3">
                  {/* Section Divider Header */}
                  {section.title && (
                    <div className="flex items-center justify-between gap-3 px-0.5">
                      <div className="flex items-center gap-2.5 min-w-0">
                        {SectionIcon ? (
                          <div className="p-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-amber-400">
                            <SectionIcon className="w-3.5 h-3.5" />
                          </div>
                        ) : (
                          <span
                            className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                              sectionAccent?.dot || 'bg-amber-400'
                            }`}
                          />
                        )}
                        <h3 className="text-base font-serif font-bold text-zinc-100 tracking-wide truncate">
                          {section.title}
                        </h3>
                        <span className="text-[11px] font-medium text-zinc-500 tabular-nums shrink-0">
                          {section.items.length} {section.items.length === 1 ? 'ware' : 'wares'}
                        </span>
                      </div>

                      <div className="hidden sm:block flex-1 h-px bg-gradient-to-r from-zinc-800/90 via-zinc-800/40 to-transparent" />

                      <span className="text-[11px] text-zinc-400 tabular-nums shrink-0">
                        {minPrice === maxPrice
                          ? formatGold(minPrice)
                          : `${formatGold(minPrice)} – ${formatGold(maxPrice)}`}
                      </span>
                    </div>
                  )}

                  {/* CARD BOARD VIEW */}
                  {viewMode === 'cards' ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
                      {section.items.map((item) => {
                        const inCartQty = cartQuantities[item.id] || 0;
                        const isSet = (item.bundleItems || []).length > 0;
                        const tierAccent = getTierAccent(item.subCategory);
                        const showTierTag = !section.hideTierBadge && Boolean(item.subCategory);
                        const showCatTag = !section.hideCategoryBadge && Boolean(item.category);
                        const hasTopBadges = isSet || showTierTag || showCatTag;

                        return (
                          <article
                            key={item.id}
                            className={`group relative overflow-hidden rounded-xl border flex flex-col justify-between transition-all ${
                              inCartQty > 0
                                ? 'bg-amber-500/[0.08] border-amber-500/60 shadow-lg shadow-amber-500/10'
                                : 'bg-[#16161a] border-zinc-800/90 hover:border-amber-500/45 hover:bg-[#1a191e]'
                            }`}
                          >
                            {/* Subtle tier hairline along top edge */}
                            <div
                              aria-hidden="true"
                              className={`h-[2px] w-full bg-gradient-to-r ${
                                inCartQty > 0
                                  ? 'from-amber-400 via-amber-500/80 to-transparent'
                                  : `${tierAccent.bar} via-zinc-700/20 to-transparent`
                              }`}
                            />

                            <div className="p-3.5 sm:p-4 flex-1 flex flex-col justify-between gap-3.5">
                              {/* Meta & Title */}
                              <div className="space-y-2">
                                {hasTopBadges && (
                                  <div className="flex items-center justify-between gap-2 min-h-[20px]">
                                    <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                                      {isSet && (
                                        <span className="px-1.5 py-0.5 rounded-md bg-amber-500/20 border border-amber-500/45 text-[10px] font-bold uppercase tracking-wider text-amber-200 inline-flex items-center gap-1">
                                          <Layers className="w-2.5 h-2.5" />
                                          Set
                                        </span>
                                      )}
                                      {showTierTag && (
                                        <span
                                          className={`px-1.5 py-0.5 rounded-md border text-[10px] font-semibold inline-flex items-center gap-1 ${tierAccent.badge}`}
                                        >
                                          <span className={`w-1.5 h-1.5 rounded-full ${tierAccent.dot}`} />
                                          {item.subCategory}
                                        </span>
                                      )}
                                      {showCatTag && (
                                        <span className="px-1.5 py-0.5 rounded-md bg-zinc-900 border border-zinc-800 text-[10px] font-medium text-zinc-400">
                                          {item.category}
                                        </span>
                                      )}
                                    </div>

                                    {item.stock > 0 && (
                                      <span className="shrink-0 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/12 border border-emerald-500/35 text-[10px] font-bold text-emerald-300 tabular-nums">
                                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                                        {item.stock} Ready
                                      </span>
                                    )}
                                  </div>
                                )}

                                <div className="flex items-start justify-between gap-2">
                                  <h4 className="text-[15px] font-serif font-bold text-zinc-100 leading-snug group-hover:text-amber-100 transition-colors">
                                    {item.name}
                                  </h4>
                                  {!hasTopBadges && item.stock > 0 && (
                                    <span className="shrink-0 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/12 border border-emerald-500/35 text-[10px] font-bold text-emerald-300 tabular-nums">
                                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                                      {item.stock} Ready
                                    </span>
                                  )}
                                </div>
                              </div>

                              {/* Price & Action Footer */}
                              <div className="pt-3 border-t border-zinc-800/80 flex items-end justify-between gap-2">
                                <div className="flex items-end gap-3.5 tabular-nums">
                                  <div title="Price to purchase this ware from the Skyforge">
                                    <div className="text-[9px] font-bold uppercase tracking-wider text-amber-400/90 leading-none mb-1">
                                      We Sell
                                    </div>
                                    <div className="text-lg font-bold text-amber-200 leading-none">
                                      {formatGold(item.sellPrice)}
                                    </div>
                                  </div>

                                  <div className="h-6 w-px bg-zinc-800" />

                                  <div title="What the Skyforge pays you for this ware">
                                    <div className="text-[9px] font-bold uppercase tracking-wider text-emerald-400/80 leading-none mb-1">
                                      We Buy
                                    </div>
                                    <div className="text-sm font-semibold text-emerald-300/95 leading-none">
                                      {formatGold(item.buyFromCustomerPrice)}
                                    </div>
                                  </div>
                                </div>

                                {inCartQty > 0 ? (
                                  <div className="flex items-center gap-1 shrink-0">
                                    <button
                                      type="button"
                                      aria-label={`Remove one ${item.name}`}
                                      onClick={() => handleStepCartQty(item.id, -1)}
                                      className="p-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-zinc-200 cursor-pointer transition-colors"
                                    >
                                      <Minus className="w-3.5 h-3.5" />
                                    </button>
                                    <span className="min-w-[30px] text-center px-1.5 py-1 rounded-lg bg-amber-500 text-zinc-950 font-extrabold text-xs tabular-nums">
                                      ×{inCartQty}
                                    </span>
                                    <button
                                      type="button"
                                      aria-label={`Add one more ${item.name}`}
                                      onClick={() => handleStepCartQty(item.id, 1)}
                                      className="p-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-zinc-200 cursor-pointer transition-colors"
                                    >
                                      <Plus className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => handleStepCartQty(item.id, 1)}
                                    className="px-3 py-1.5 rounded-lg bg-zinc-900/90 hover:bg-amber-500 border border-zinc-700/90 hover:border-amber-400 text-zinc-200 hover:text-zinc-950 font-semibold text-xs inline-flex items-center gap-1 transition-all cursor-pointer shrink-0"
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
                    <div className="rounded-xl border border-zinc-800/90 bg-[#141417] overflow-hidden shadow-md shadow-black/20">
                      <div className="grid grid-cols-[minmax(0,1fr)_88px_82px_92px] sm:grid-cols-[minmax(0,1fr)_115px_110px_116px] items-center gap-2 px-3.5 sm:px-4 py-2 bg-zinc-950/80 border-b border-zinc-800/90 text-[10px] font-bold uppercase tracking-wider text-zinc-500">
                        <span>Ware</span>
                        <span className="text-right text-amber-400/90">We Sell</span>
                        <span className="text-right text-emerald-400/80">We Buy</span>
                        <span className="text-right">Satchel</span>
                      </div>

                      <div className="divide-y divide-zinc-800/60">
                        {section.items.map((item) => {
                          const inCartQty = cartQuantities[item.id] || 0;
                          const isSet = (item.bundleItems || []).length > 0;
                          const tierAccent = getTierAccent(item.subCategory);
                          const showTierTag = !section.hideTierBadge && Boolean(item.subCategory);
                          const showCatTag = !section.hideCategoryBadge && Boolean(item.category);

                          return (
                            <div
                              key={item.id}
                              className={`grid grid-cols-[minmax(0,1fr)_88px_82px_92px] sm:grid-cols-[minmax(0,1fr)_115px_110px_116px] items-center gap-2 px-3.5 sm:px-4 py-2.5 transition-colors ${
                                inCartQty > 0
                                  ? 'bg-amber-500/[0.08]'
                                  : 'hover:bg-zinc-900/75'
                              }`}
                            >
                              <div className="min-w-0 flex flex-wrap items-center gap-x-2 gap-y-1">
                                <span className="text-sm font-serif font-semibold text-zinc-100 truncate">
                                  {item.name}
                                </span>
                                {isSet && (
                                  <span className="px-1.5 py-0.2 rounded bg-amber-500/20 border border-amber-500/40 text-[10px] font-bold uppercase tracking-wider text-amber-200 inline-flex items-center gap-0.5">
                                    <Layers className="w-2.5 h-2.5" />
                                    Set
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
                                  <span className="inline-flex items-center gap-1 px-1.5 py-0.2 rounded-full bg-emerald-500/12 border border-emerald-500/35 text-[10px] font-semibold text-emerald-300 tabular-nums">
                                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                                    {item.stock} Ready
                                  </span>
                                )}
                              </div>

                              <div className="text-right text-sm sm:text-[15px] font-bold text-amber-200 tabular-nums">
                                {formatGold(item.sellPrice)}
                              </div>

                              <div className="text-right text-xs sm:text-sm font-semibold text-emerald-300/90 tabular-nums">
                                {formatGold(item.buyFromCustomerPrice)}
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
                                    <span className="min-w-[26px] text-center px-1 py-0.5 rounded-md bg-amber-500 text-zinc-950 font-extrabold text-[11px] tabular-nums">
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
          </div>
        )}
      </main>

      {/* Floating Bottom Satchel Tally Bar */}
      {cartItems.length > 0 && !showCartDrawer && (
        <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-40 w-[calc(100%-2rem)] max-w-xl">
          <div className="bg-[#161518]/95 backdrop-blur-md border border-amber-500/50 rounded-2xl px-4 py-3 shadow-2xl shadow-black/70 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="p-2 rounded-xl bg-amber-500/15 border border-amber-500/35 text-amber-300 shrink-0">
                <Backpack className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="text-xs font-bold text-zinc-100 tabular-nums">
                  {cartSummary.units} {cartSummary.units === 1 ? 'ware' : 'wares'} in satchel{' '}
                  <span className="text-zinc-600">•</span>{' '}
                  <span className="text-amber-300">{formatGold(cartSummary.sellTotal)}</span>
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
                className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-zinc-950 font-bold text-xs cursor-pointer transition-colors shadow-sm shadow-amber-500/20"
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
