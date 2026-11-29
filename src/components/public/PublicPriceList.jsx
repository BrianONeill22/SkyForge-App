import React, { useState, useMemo, useEffect } from 'react';
import { Flame, Layers, Minus, Plus, ShoppingCart, Trash2 } from 'lucide-react';
import { useForgeAuth, useForgeLedgerContext } from '../../context/ForgeContext';
import SearchInput from '../common/SearchInput';
import PriceListCartDrawer from './PriceListCartDrawer';

const SHOW_INGOTS_STORAGE_KEY = 'skyforge_pricelist_show_ingots';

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

export default function PublicPriceList() {
  const { enrichedCatalog, categories, subCategories } = useForgeLedgerContext();
  const { workerProfile, canLogSalesPurchases, canManageOrders } = useForgeAuth();

  const [publicCategory, setPublicCategory] = useState('All');
  const [publicSubCategory, setPublicSubCategory] = useState('All');
  const [publicSearch, setPublicSearch] = useState('');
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

  const baseVisibleCatalog = useMemo(() => {
    if (showIngots) return enrichedCatalog;
    return enrichedCatalog.filter((item) => !isIngotCatalogItem(item));
  }, [enrichedCatalog, showIngots]);

  const setsCount = useMemo(
    () => baseVisibleCatalog.filter((item) => (item.bundleItems || []).length > 0).length,
    [baseVisibleCatalog]
  );

  const visibleCategories = useMemo(() => {
    if (showIngots) return categories;
    return categories.filter((cat) => {
      if (cat !== 'Ingots & Materials') return true;
      return baseVisibleCatalog.some((item) => item.category === cat);
    });
  }, [categories, showIngots, baseVisibleCatalog]);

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
    return Array.from(new Set([...configured, ...fromItems]));
  }, [publicCategory, subCategories, baseVisibleCatalog, showIngots]);

  const filteredPublicItems = useMemo(() => {
    return baseVisibleCatalog.filter((item) => {
      if (publicCategory === 'Sets') {
        if ((item.bundleItems || []).length === 0) return false;
      } else if (publicCategory !== 'All' && item.category !== publicCategory) {
        return false;
      }
      if (publicSubCategory !== 'All' && (item.subCategory || '') !== publicSubCategory) {
        return false;
      }
      if (publicSearch.trim()) {
        const q = publicSearch.toLowerCase();
        const matches =
          item.name.toLowerCase().includes(q) ||
          (item.subCategory || '').toLowerCase().includes(q) ||
          (item.description || '').toLowerCase().includes(q);
        if (!matches) return false;
      }
      return true;
    });
  }, [baseVisibleCatalog, publicCategory, publicSubCategory, publicSearch]);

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

  return (
    <>
      <main
        className={`max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-8 py-5 space-y-4 ${
          cartItems.length > 0 ? 'pb-24' : ''
        }`}
      >
        <div className="bg-gradient-to-r from-[#18181b] via-[#1c1617] to-[#18181b] border border-zinc-800/90 rounded-xl p-4 sm:p-5 space-y-3.5 shadow-lg shadow-black/20">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="space-y-0.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-amber-400">
                  <Flame className="w-3.5 h-3.5" />
                  <span>Skyforge Exchange</span>
                </span>
                <span className="text-zinc-700">•</span>
                <span className="text-xs text-zinc-400">
                  <span className="text-amber-300 font-semibold">We Sell</span> &amp;{' '}
                  <span className="text-emerald-300 font-semibold">We Buy</span> rates
                </span>
              </div>
              <h2 className="text-xl sm:text-2xl font-serif font-bold text-zinc-100">
                Armory Wares &amp; Rates
              </h2>
            </div>

            <div className="flex items-center gap-2 w-full lg:w-auto">
              <SearchInput
                value={publicSearch}
                onChange={setPublicSearch}
                placeholder="Search weapons, armor, ingots..."
                className="flex-1 lg:w-80 shrink-0"
                iconClassName="w-4 h-4 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2"
                inputClassName="w-full pl-9 pr-8 py-2 rounded-lg bg-zinc-950 border border-zinc-800 focus:border-amber-500/60 text-xs text-zinc-100 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowCartDrawer(true)}
                className={`px-3 py-2 rounded-lg border text-xs font-bold flex items-center gap-1.5 shrink-0 transition-colors cursor-pointer ${
                  cartSummary.units > 0
                    ? 'bg-amber-500 hover:bg-amber-400 border-amber-400 text-zinc-950 shadow-sm shadow-amber-500/20'
                    : 'bg-zinc-950 hover:bg-zinc-900 border-zinc-800 text-zinc-300'
                }`}
              >
                <ShoppingCart className="w-3.5 h-3.5" />
                <span>Cart</span>
                {cartSummary.units > 0 && (
                  <span className="px-1.5 py-0.2 rounded-full bg-zinc-950/20 text-[10px] font-bold tabular-nums">
                    {cartSummary.units}
                  </span>
                )}
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-zinc-800/80">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setPublicCategory('All');
                  setPublicSubCategory('All');
                }}
                className={`px-3 py-1 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                  publicCategory === 'All'
                    ? 'bg-amber-500 text-zinc-950'
                    : 'bg-zinc-950/90 text-zinc-300 border border-zinc-800 hover:border-zinc-700'
                }`}
              >
                All
              </button>
              {setsCount > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setPublicCategory('Sets');
                    setPublicSubCategory('All');
                  }}
                  className={`px-3 py-1 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer ${
                    publicCategory === 'Sets'
                      ? 'bg-amber-500 text-zinc-950'
                      : 'bg-zinc-950/90 text-amber-200 border border-amber-500/35 hover:border-amber-500/60'
                  }`}
                >
                  <Layers className="w-3 h-3" />
                  <span>Sets</span>
                  <span
                    className={`text-[10px] tabular-nums ${
                      publicCategory === 'Sets' ? 'text-zinc-950/75' : 'text-amber-300/80'
                    }`}
                  >
                    ({setsCount})
                  </span>
                </button>
              )}
              {visibleCategories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => {
                    setPublicCategory(cat);
                    setPublicSubCategory('All');
                  }}
                  className={`px-3 py-1 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                    publicCategory === cat
                      ? 'bg-amber-500 text-zinc-950'
                      : 'bg-zinc-950/90 text-zinc-300 border border-zinc-800 hover:border-zinc-700'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <label className="inline-flex items-center gap-2 px-2.5 py-1 rounded-lg bg-zinc-950/90 border border-zinc-800 hover:border-amber-500/40 text-xs font-medium text-zinc-200 cursor-pointer select-none transition-colors">
                <input
                  type="checkbox"
                  checked={showIngots}
                  onChange={(e) => setShowIngots(e.target.checked)}
                  className="accent-amber-500 cursor-pointer"
                />
                <span>Show Ingots</span>
              </label>

              <span className="text-xs text-zinc-400 tabular-nums">
                Showing <strong className="text-zinc-200">{filteredPublicItems.length}</strong>{' '}
                {filteredPublicItems.length === 1 ? 'ware' : 'wares'}
              </span>
            </div>
          </div>

          {publicCategory !== 'All' && availablePublicSubTiers.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 mr-1">
                Tier:
              </span>
              {['All', ...availablePublicSubTiers].map((tier) => (
                <button
                  key={tier}
                  type="button"
                  onClick={() => setPublicSubCategory(tier)}
                  className={`px-2.5 py-0.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                    publicSubCategory === tier
                      ? 'bg-amber-500/20 text-amber-200 border border-amber-500/50'
                      : 'bg-zinc-900/90 text-zinc-400 border border-zinc-800 hover:text-zinc-200'
                  }`}
                >
                  {tier === 'All' ? 'All Tiers' : tier}
                </button>
              ))}
            </div>
          )}
        </div>

        {filteredPublicItems.length === 0 ? (
          <div className="bg-[#18181b] border border-zinc-800 rounded-xl p-10 text-center space-y-1.5">
            <p className="text-sm font-serif font-semibold text-zinc-300">
              No wares match your current filter.
            </p>
            <p className="text-xs text-zinc-500">
              Try clearing the search bar or switching categories/tiers above.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5">
            {filteredPublicItems.map((item) => {
              const inCartQty = cartQuantities[item.id] || 0;
              return (
                <div
                  key={item.id}
                  className={`rounded-xl p-4 flex flex-col justify-between gap-3 transition-all ${
                    inCartQty > 0
                      ? 'bg-amber-500/[0.07] border border-amber-500/60 shadow-lg shadow-amber-500/5'
                      : 'bg-[#18181b] border border-zinc-800/90 hover:border-amber-500/40 hover:bg-zinc-900/75'
                  }`}
                >
                  <div className="space-y-2.5">
                    <div className="flex items-start justify-between gap-2.5">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1 mb-1">
                          {(item.bundleItems || []).length > 0 && (
                            <span className="px-1.5 py-0.5 rounded bg-amber-500/20 border border-amber-500/45 text-[10px] font-bold uppercase tracking-wider text-amber-200 inline-flex items-center gap-0.5">
                              <Layers className="w-2.5 h-2.5" />
                              Set
                            </span>
                          )}
                          <span className="px-1.5 py-0.5 rounded bg-zinc-900 border border-zinc-800 text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                            {item.category}
                          </span>
                          {item.subCategory && (
                            <span className="px-1.5 py-0.5 rounded bg-amber-500/10 border border-amber-500/30 text-[10px] font-semibold text-amber-300">
                              {item.subCategory}
                            </span>
                          )}
                        </div>
                        <h3 className="text-[15px] font-serif font-bold text-zinc-100 leading-snug">
                          {item.name}
                        </h3>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0 tabular-nums">
                        <div
                          title="What the Skyforge pays you for this ware"
                          className="px-2 py-1 rounded-lg bg-emerald-950/60 border border-emerald-500/35 text-right"
                        >
                          <div className="text-[10px] uppercase tracking-wide font-bold text-emerald-400">
                            We Buy
                          </div>
                          <div className="text-sm font-bold text-emerald-200 leading-tight">
                            {item.buyFromCustomerPrice}g
                          </div>
                        </div>
                        <div
                          title="Price to purchase this ware from the Skyforge"
                          className="px-2 py-1 rounded-lg bg-amber-950/60 border border-amber-500/40 text-right"
                        >
                          <div className="text-[10px] uppercase tracking-wide font-bold text-amber-400">
                            We Sell
                          </div>
                          <div className="text-sm font-bold text-amber-200 leading-tight">
                            {item.sellPrice}g
                          </div>
                        </div>
                      </div>
                    </div>

                    <p className="text-xs text-zinc-400 leading-relaxed line-clamp-2">
                      {item.description}
                    </p>
                  </div>

                  <div className="pt-2.5 border-t border-zinc-800/80 flex items-center justify-between gap-2 text-xs">
                    <span
                      className={`font-semibold flex items-center gap-1.5 ${
                        item.stock > 0 ? 'text-emerald-400' : 'text-zinc-400'
                      }`}
                    >
                      <span
                        className={`w-1.5 h-1.5 rounded-full ${
                          item.stock > 0 ? 'bg-emerald-400' : 'bg-zinc-600'
                        }`}
                      />
                      {item.stock > 0 ? `${item.stock} Ready` : 'Forged to Order'}
                    </span>

                    {inCartQty > 0 ? (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          aria-label={`Remove one ${item.name}`}
                          onClick={() => handleStepCartQty(item.id, -1)}
                          className="p-1.5 rounded-md bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-zinc-200 cursor-pointer transition-colors"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <span className="px-2.5 py-1 rounded-md bg-amber-500 text-zinc-950 font-bold text-xs tabular-nums">
                          ×{inCartQty}
                        </span>
                        <button
                          type="button"
                          aria-label={`Add one more ${item.name}`}
                          onClick={() => handleStepCartQty(item.id, 1)}
                          className="p-1.5 rounded-md bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-zinc-200 cursor-pointer transition-colors"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleStepCartQty(item.id, 1)}
                        className="px-2.5 py-1.5 rounded-lg bg-amber-500/15 hover:bg-amber-500 hover:text-zinc-950 border border-amber-500/40 text-amber-300 font-semibold text-xs flex items-center gap-1 transition-colors cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Add</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </main>

      {/* Floating Bottom Cart Tally Bar */}
      {cartItems.length > 0 && !showCartDrawer && (
        <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-40 w-[calc(100%-2rem)] max-w-xl">
          <div className="bg-[#18181b]/95 backdrop-blur-md border border-amber-500/50 rounded-2xl px-4 py-3 shadow-2xl shadow-black/60 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="p-2 rounded-xl bg-amber-500/15 border border-amber-500/35 text-amber-300 shrink-0">
                <ShoppingCart className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="text-xs font-bold text-zinc-100 tabular-nums">
                  {cartSummary.units} {cartSummary.units === 1 ? 'item' : 'items'} in cart •{' '}
                  <span className="text-amber-300">
                    {cartSummary.sellTotal.toLocaleString()}g
                  </span>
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
                title="Clear cart"
                className="p-2 rounded-lg bg-zinc-900 hover:bg-red-950/70 border border-zinc-800 text-zinc-400 hover:text-red-300 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setShowCartDrawer(true)}
                className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-zinc-950 font-bold text-xs cursor-pointer transition-colors"
              >
                {canCheckout ? 'Checkout / Add to Order' : 'View Tally'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Slide-over Cart & Checkout Drawer */}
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
