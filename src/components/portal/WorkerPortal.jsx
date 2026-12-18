import React, { useState, useMemo, useEffect, useCallback } from 'react';
import {
  Coins,
  Flame,
  Hammer,
  Lock,
  Package,
  PackagePlus,
  Scroll,
  ScrollText,
  TrendingUp,
  Users
} from 'lucide-react';
import {
  useForgeAuth,
  useForgeLedgerContext,
  useForgeToast
} from '../../context/ForgeContext';
import {
  buildTopNeededSupplies,
  renderParchmentNoticeCanvas,
  copyParchmentCanvasToClipboard
} from '../../utils/parchmentNotice';
import { isRoutineLowStock } from '../../utils/rareMaterials';
import DashboardTab from './dashboard/DashboardTab';
import OrdersTab from './orders/OrdersTab';
import ForgeAdvisorTab from './advisor/ForgeAdvisorTab';
import StockTab from './stock/StockTab';
import PricingTab from './pricing/PricingTab';
import ProfilesTab from './profiles/ProfilesTab';
import SmeltRecipesModal from './stock/SmeltRecipesModal';
import SmeltBatchModal from './stock/SmeltBatchModal';
import ParchmentNoticeModal from './stock/ParchmentNoticeModal';
import RecordSaleModal from './dashboard/RecordSaleModal';
import RecordPurchaseModal from './dashboard/RecordPurchaseModal';

const WORKER_TABS = [
  { id: 'dashboard', label: 'Sales & Ledger', shortLabel: 'Ledger', icon: Coins },
  { id: 'orders', label: 'Customer Orders', shortLabel: 'Orders', icon: Scroll },
  { id: 'advisor', label: 'Smelt Advisor', shortLabel: 'Advisor', icon: TrendingUp },
  { id: 'stock', label: 'Vault & Materials', shortLabel: 'Vault', icon: Package },
  { id: 'pricing', label: 'Armory & Recipes', shortLabel: 'Armory', icon: Hammer },
  { id: 'profiles', label: 'Guild & Admin', shortLabel: 'Guild', icon: Users }
];

const VALID_TAB_IDS = new Set(WORKER_TABS.map((t) => t.id));
const TAB_STORAGE_KEY = 'skyforge_active_portal_tab';

function getInitialPortalTab() {
  try {
    const hashTab = window.location.hash.replace(/^#\/?/, '').trim();
    if (VALID_TAB_IDS.has(hashTab)) return hashTab;
    const saved = window.sessionStorage.getItem(TAB_STORAGE_KEY);
    if (saved && VALID_TAB_IDS.has(saved)) return saved;
  } catch {
    // ignore storage/hash read errors
  }
  return 'dashboard';
}

export default function WorkerPortal({ requestedTab, onOpenResetModal }) {
  const {
    workerProfile,
    canLogSalesPurchases,
    canManageOrders,
    canEditStock,
    canEditRecipes
  } = useForgeAuth();
  const {
    enrichedCatalog,
    orders,
    resolvedMaterials,
    materialMap,
    smeltableVaultIngots,
    parchmentPriceModes
  } = useForgeLedgerContext();
  const { showToast } = useForgeToast();

  const [activeTab, setActiveTabState] = useState(getInitialPortalTab);
  const [showSmeltRecipesModal, setShowSmeltRecipesModal] = useState(false);
  const [showRecordSaleModal, setShowRecordSaleModal] = useState(false);
  const [purchaseDraft, setPurchaseDraft] = useState(null);
  const [smeltModalState, setSmeltModalState] = useState(null); // null | { ingotId, qty }
  const [parchmentModalOpts, setParchmentModalOpts] = useState(null);

  const handleGenerateParchment = useCallback(async () => {
    const needed = buildTopNeededSupplies({
      enrichedCatalog,
      resolvedMaterials,
      maxItems: 10,
      parchmentPriceModes
    });
    const canvas = renderParchmentNoticeCanvas({
      items: needed.items,
      openBountyItems: needed.openBountyItems,
      hiddenCount: needed.hiddenCount,
      totalUnits: needed.totalUnits,
      totalEstGold: needed.totalEstGold,
      sourceLabel: needed.sourceLabel,
      showPrices: true
    });
    const copyRes = await copyParchmentCanvasToClipboard(canvas);
    if (copyRes.ok) {
      showToast('Parchment notice copied to clipboard! Paste anywhere with Ctrl+V.');
    }
    setParchmentModalOpts({ initialCopied: copyRes.ok });
  }, [enrichedCatalog, resolvedMaterials, parchmentPriceModes, showToast]);

  const setActiveTab = useCallback((tabId) => {
    if (!VALID_TAB_IDS.has(tabId)) return;
    setActiveTabState(tabId);
    try {
      window.sessionStorage.setItem(TAB_STORAGE_KEY, tabId);
      if (window.location.hash !== `#${tabId}`) {
        window.history.replaceState(null, '', `#${tabId}`);
      }
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    if (requestedTab?.tab && VALID_TAB_IDS.has(requestedTab.tab)) {
      setActiveTab(requestedTab.tab);
    }
  }, [requestedTab, setActiveTab]);

  useEffect(() => {
    const onHashChange = () => {
      const hashTab = window.location.hash.replace(/^#\/?/, '').trim();
      if (VALID_TAB_IDS.has(hashTab)) {
        setActiveTabState(hashTab);
      }
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const tabBadges = useMemo(() => {
    const pendingOrdersCount = orders.filter((o) => o.status === 'pending').length;
    const lowStockCount = resolvedMaterials.filter((m) => isRoutineLowStock(m)).length;
    const readyToSmeltCount = smeltableVaultIngots.filter((ing) => {
      const target = Number(ing.lowThreshold) || 0;
      if (!(target > 0 && (Number(ing.stock) || 0) < target)) return false;
      if (ing.isDwarvenIngot && Array.isArray(ing.dwemerScrapSources)) {
        return ing.dwemerScrapSources.some(
          (src) =>
            (Number(materialMap[src.id]?.stock ?? src.stock) || 0) >=
            Math.max(1, Number(src.dwemerConversion?.scrapQty) || 1)
        );
      }
      const reqs = ing.smeltRecipe || [];
      if (reqs.length === 0) return false;
      return reqs.every((r) => (Number(materialMap[r.materialId]?.stock) || 0) >= r.qty);
    }).length;
    return {
      orders: pendingOrdersCount,
      advisor: readyToSmeltCount,
      stock: lowStockCount
    };
  }, [orders, resolvedMaterials, smeltableVaultIngots, materialMap]);

  const handleOpenSmeltBatch = useCallback(
    (ingotId, qty = 1, scrapId = null) => {
      setSmeltModalState({
        ingotId: ingotId || smeltableVaultIngots[0]?.id || 'mat_iron_ingot',
        qty: Math.max(1, Math.floor(Number(qty) || 1)),
        scrapId: scrapId || null
      });
    },
    [smeltableVaultIngots]
  );

  if (!workerProfile) return null;

  const isViewOnly = !canLogSalesPurchases && !canManageOrders && !canEditStock && !canEditRecipes;
  const hasQuickActions = canLogSalesPurchases || canEditStock;

  return (
    <div className="max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-8 py-4 pb-24 lg:pb-8">
      <div className="flex flex-col lg:flex-row items-start gap-5">
        {/* Desktop Left Navigation Rail */}
        <aside className="hidden lg:flex flex-col gap-4 w-56 shrink-0 sticky top-[72px]">
          <nav
            aria-label="Portal sections"
            className="bg-[#141418] border border-zinc-800/90 rounded-xl p-2 space-y-1 shadow-lg shadow-black/20"
          >
            <div className="px-2.5 pt-1 pb-1.5 text-[11px] font-bold uppercase tracking-wider text-zinc-500">
              Forge Workspace
            </div>
            {WORKER_TABS.map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              const badge = tabBadges[tab.id];
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`w-full px-3 py-2.5 rounded-lg text-xs font-semibold flex items-center justify-between gap-2 transition-all cursor-pointer ${
                    active
                      ? 'bg-amber-500 text-zinc-950 shadow-sm shadow-amber-500/20'
                      : 'text-zinc-300 hover:text-zinc-100 hover:bg-zinc-900/90'
                  }`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <Icon className="w-4 h-4 shrink-0" />
                    <span className="truncate">{tab.label}</span>
                  </span>
                  {badge > 0 && (
                    <span
                      className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold tabular-nums shrink-0 ${
                        active
                          ? 'bg-zinc-950/20 text-zinc-950'
                          : tab.id === 'orders'
                          ? 'bg-amber-500/20 text-amber-300'
                          : 'bg-zinc-800 text-zinc-300'
                      }`}
                    >
                      {badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Persistent Quick Actions */}
          {hasQuickActions && (
            <div className="bg-[#141418] border border-zinc-800/90 rounded-xl p-2.5 space-y-2 shadow-lg shadow-black/20">
              <div className="px-1 text-[11px] font-bold uppercase tracking-wider text-zinc-500">
                Quick Actions
              </div>
              {canLogSalesPurchases && (
                <button
                  type="button"
                  onClick={() => setShowRecordSaleModal(true)}
                  className="w-full py-2.5 px-3 rounded-lg bg-amber-500 hover:bg-amber-400 text-zinc-950 font-bold text-xs flex items-center justify-center gap-2 cursor-pointer transition-colors shadow-sm shadow-amber-500/20"
                >
                  <Coins className="w-4 h-4" />
                  <span>Quick Sale</span>
                </button>
              )}

              {(canLogSalesPurchases || canEditStock) && (
                <div className="grid grid-cols-2 gap-1.5">
                  {canLogSalesPurchases && (
                    <button
                      type="button"
                      onClick={() => setPurchaseDraft({ items: [] })}
                      className={`${
                        canEditStock ? '' : 'col-span-2'
                      } py-2 px-2 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/35 text-emerald-200 font-semibold text-xs flex items-center justify-center gap-1.5 cursor-pointer transition-colors`}
                    >
                      <PackagePlus className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                      <span>Buy</span>
                    </button>
                  )}
                  {canEditStock && (
                    <button
                      type="button"
                      onClick={() => handleOpenSmeltBatch()}
                      className={`${
                        canLogSalesPurchases ? '' : 'col-span-2'
                      } py-2 px-2 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-700/80 text-amber-200 font-semibold text-xs flex items-center justify-center gap-1.5 cursor-pointer transition-colors`}
                    >
                      <Flame className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                      <span>Smelt</span>
                    </button>
                  )}
                </div>
              )}

              <button
                type="button"
                onClick={handleGenerateParchment}
                title="Generate & copy Jorrvaskr Restock Parchment"
                className="w-full py-1.5 px-2 rounded-lg bg-zinc-950/70 hover:bg-zinc-900 border border-zinc-800 hover:border-amber-500/35 text-zinc-300 hover:text-amber-200 font-medium text-[11px] flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
              >
                <ScrollText className="w-3.5 h-3.5 text-amber-400/80 shrink-0" />
                <span>Restock Parchment</span>
              </button>
            </div>
          )}

          {isViewOnly && (
            <div className="px-3 py-2.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs text-amber-300 font-semibold flex items-center gap-2">
              <Lock className="w-3.5 h-3.5 shrink-0" />
              <span>View-Only Mode</span>
            </div>
          )}
        </aside>

        {/* Main Workspace Content */}
        <div className="flex-1 min-w-0 w-full space-y-4">
          {/* Mobile / Tablet Quick Action Strip */}
          {(hasQuickActions || isViewOnly) && (
            <div className="flex lg:hidden flex-wrap items-center justify-between gap-2 bg-[#141418] border border-zinc-800/90 rounded-xl p-2.5">
              {hasQuickActions ? (
                <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
                  {canLogSalesPurchases && (
                    <>
                      <button
                        type="button"
                        onClick={() => setShowRecordSaleModal(true)}
                        className="flex-1 sm:flex-none py-2 px-3 rounded-lg bg-amber-500 hover:bg-amber-400 text-zinc-950 font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <Coins className="w-3.5 h-3.5" />
                        <span>Quick Sale</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setPurchaseDraft({ items: [] })}
                        className="flex-1 sm:flex-none py-2 px-3 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/40 text-emerald-200 font-semibold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <PackagePlus className="w-3.5 h-3.5 text-emerald-400" />
                        <span>Buy</span>
                      </button>
                    </>
                  )}
                  {canEditStock && (
                    <button
                      type="button"
                      onClick={() => handleOpenSmeltBatch()}
                      className="flex-1 sm:flex-none py-2 px-3 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-amber-200 font-semibold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Flame className="w-3.5 h-3.5 text-amber-400" />
                      <span>Smelt</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleGenerateParchment}
                    className="flex-1 sm:flex-none py-2 px-3 rounded-lg bg-amber-950/60 hover:bg-amber-900/60 border border-amber-500/35 text-amber-200 font-semibold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <ScrollText className="w-3.5 h-3.5 text-amber-400" />
                    <span>Parchment</span>
                  </button>
                </div>
              ) : null}

              {isViewOnly && (
                <span className="px-2.5 py-1 rounded-lg bg-amber-500/10 border border-amber-500/30 text-xs text-amber-300 font-semibold flex items-center gap-1.5">
                  <Lock className="w-3.5 h-3.5" /> View-Only Mode
                </span>
              )}
            </div>
          )}

          {activeTab === 'dashboard' && (
            <DashboardTab
              onGenerateParchment={handleGenerateParchment}
              onNavigateTab={setActiveTab}
            />
          )}
          {activeTab === 'orders' && <OrdersTab />}
          {activeTab === 'advisor' && (
            <ForgeAdvisorTab
              onOpenSmeltBatch={handleOpenSmeltBatch}
              onOpenBuyDraft={setPurchaseDraft}
              onGenerateParchment={handleGenerateParchment}
            />
          )}
          {activeTab === 'stock' && (
            <StockTab
              onOpenSmeltRecipes={() => setShowSmeltRecipesModal(true)}
              onOpenSmeltBatch={handleOpenSmeltBatch}
              onGenerateParchment={handleGenerateParchment}
            />
          )}
          {activeTab === 'pricing' && (
            <PricingTab onOpenSmeltRecipes={() => setShowSmeltRecipesModal(true)} />
          )}
          {activeTab === 'profiles' && (
            <ProfilesTab onOpenResetModal={onOpenResetModal} />
          )}
        </div>
      </div>

      {/* Mobile & Tablet Sticky Bottom Tab Bar (6 crisp tabs) */}
      <nav
        aria-label="Mobile portal navigation"
        className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-[#111114]/95 backdrop-blur-md border-t border-zinc-800/90 px-2 py-1.5 shadow-2xl shadow-black/60"
      >
        <div className="grid grid-cols-6 gap-1 max-w-2xl mx-auto">
          {WORKER_TABS.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            const badge = tabBadges[tab.id];
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`relative flex flex-col items-center justify-center gap-0.5 py-1.5 px-1 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer ${
                  active
                    ? 'bg-amber-500/15 text-amber-300'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                <div className="relative">
                  <Icon className="w-4 h-4" />
                  {badge > 0 && (
                    <span className="absolute -top-1.5 -right-2.5 min-w-[16px] h-4 px-1 rounded-full bg-amber-500 text-zinc-950 text-[9px] font-bold flex items-center justify-center tabular-nums">
                      {badge > 99 ? '99+' : badge}
                    </span>
                  )}
                </div>
                <span className="truncate max-w-full">{tab.shortLabel}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Portal-Wide Modals */}
      {showRecordSaleModal && canLogSalesPurchases && (
        <RecordSaleModal onClose={() => setShowRecordSaleModal(false)} />
      )}
      {purchaseDraft && canLogSalesPurchases && (
        <RecordPurchaseModal
          initialItems={purchaseDraft.items}
          modalTitle={purchaseDraft.title}
          modalSubtitle={purchaseDraft.subtitle}
          onClose={() => setPurchaseDraft(null)}
        />
      )}
      {smeltModalState && canEditStock && (
        <SmeltBatchModal
          initialIngotId={smeltModalState.ingotId}
          initialQty={smeltModalState.qty}
          initialScrapId={smeltModalState.scrapId}
          onClose={() => setSmeltModalState(null)}
        />
      )}
      {showSmeltRecipesModal && (
        <SmeltRecipesModal onClose={() => setShowSmeltRecipesModal(false)} />
      )}
      {parchmentModalOpts && (
        <ParchmentNoticeModal
          {...parchmentModalOpts}
          onClose={() => setParchmentModalOpts(null)}
        />
      )}
    </div>
  );
}
