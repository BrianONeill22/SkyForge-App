import React, { useState, useMemo, useEffect, useCallback } from 'react';
import {
  Coins,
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
import { isOrderOpen } from '../../utils/orderUtils';
import DashboardTab from './dashboard/DashboardTab';
import CustomerOrdersPanel from './orders/CustomerOrdersPanel';
import ForgeAdvisorTab from './advisor/ForgeAdvisorTab';
import StockTab from './stock/StockTab';
import PricingTab from './pricing/PricingTab';
import ProfilesTab from './profiles/ProfilesTab';
import SmeltRecipesModal from './stock/SmeltRecipesModal';
import ParchmentNoticeModal from './stock/ParchmentNoticeModal';
import RecordSaleModal from './dashboard/RecordSaleModal';
import RecordPurchaseModal from './dashboard/RecordPurchaseModal';
import PatronProfileModal from './dashboard/PatronProfileModal';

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
  const [requestedPricingSection, setRequestedPricingSection] = useState(null);
  const [showSmeltRecipesModal, setShowSmeltRecipesModal] = useState(false);
  const [showRecordSaleModal, setShowRecordSaleModal] = useState(false);
  const [purchaseDraft, setPurchaseDraft] = useState(null);
  const [parchmentModalOpts, setParchmentModalOpts] = useState(null);
  const [selectedPatronName, setSelectedPatronName] = useState('');

  const handleGenerateParchment = useCallback(async () => {
    const needed = buildTopNeededSupplies({
      enrichedCatalog,
      resolvedMaterials,
      orders,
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
  }, [enrichedCatalog, resolvedMaterials, orders, parchmentPriceModes, showToast]);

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
      if (requestedTab.tab === 'pricing' && requestedTab.subSection) {
        setRequestedPricingSection({ section: requestedTab.subSection, nonce: requestedTab.nonce });
      }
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
    const pendingOrdersCount = orders.filter(isOrderOpen).length;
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

  if (!workerProfile) return null;

  const isViewOnly = !canLogSalesPurchases && !canManageOrders && !canEditStock && !canEditRecipes;
  const hasQuickActions = canLogSalesPurchases || canEditStock;

  return (
    <div className="max-w-[1520px] mx-auto px-4 sm:px-6 lg:px-8 py-6 pb-24 lg:pb-10">
      <div className="flex flex-col lg:flex-row items-start gap-8">
        {/* Linear-style Minimal Left Rail */}
        <aside className="hidden lg:flex flex-col gap-6 w-52 shrink-0 sticky top-[76px] pr-4 border-r border-white/[0.06]">
          <nav aria-label="Portal sections" className="space-y-0.5">
            <div className="px-2.5 pb-2 text-[11px] font-medium text-zinc-500">
              Workspace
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
                  className={`relative w-full px-2.5 py-2 rounded-lg text-[13px] font-medium flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                    active
                      ? 'bg-white/[0.07] text-zinc-50'
                      : 'text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.03]'
                  }`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <Icon
                      className={`w-4 h-4 shrink-0 ${
                        active ? 'text-amber-400' : 'text-zinc-500'
                      }`}
                    />
                    <span className="truncate">{tab.label}</span>
                  </span>
                  {badge > 0 && (
                    <span
                      className={`px-1.5 py-0.5 rounded-md text-[10px] font-semibold tabular-nums shrink-0 ${
                        active
                          ? 'bg-amber-500/20 text-amber-300'
                          : 'bg-white/[0.05] text-zinc-400'
                      }`}
                    >
                      {badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Minimal Quick Actions */}
          {hasQuickActions && (
            <div className="pt-4 border-t border-white/[0.06] space-y-1.5">
              <div className="px-2.5 pb-1 text-[11px] font-medium text-zinc-500">
                Actions
              </div>
              {canLogSalesPurchases && (
                <button
                  type="button"
                  onClick={() => setShowRecordSaleModal(true)}
                  className="w-full py-2 px-3 rounded-lg bg-amber-500 hover:bg-amber-400 text-zinc-950 font-semibold text-xs flex items-center justify-center gap-2 cursor-pointer transition-colors"
                >
                  <Coins className="w-3.5 h-3.5" />
                  <span>Quick Sale</span>
                </button>
              )}

              {canLogSalesPurchases && (
                <button
                  type="button"
                  onClick={() => setPurchaseDraft({ items: [] })}
                  className="w-full py-1.5 px-2.5 rounded-lg hover:bg-white/[0.05] text-zinc-300 hover:text-zinc-100 font-medium text-xs flex items-center gap-2 cursor-pointer transition-colors"
                >
                  <PackagePlus className="w-3.5 h-3.5 text-emerald-400/90 shrink-0" />
                  <span>Record Purchase</span>
                </button>
              )}

              <button
                type="button"
                onClick={handleGenerateParchment}
                title="Open Restock Parchment"
                className="w-full py-1.5 px-2.5 rounded-lg hover:bg-white/[0.05] text-zinc-300 hover:text-zinc-100 font-medium text-xs flex items-center gap-2 cursor-pointer transition-colors"
              >
                <ScrollText className="w-3.5 h-3.5 text-amber-400/80 shrink-0" />
                <span>Restock Parchment</span>
              </button>
            </div>
          )}

          {isViewOnly && (
            <div className="px-2.5 py-2 rounded-lg bg-white/[0.04] border border-white/[0.07] text-xs text-zinc-400 flex items-center gap-2">
              <Lock className="w-3.5 h-3.5 shrink-0 text-amber-400/80" />
              <span>View-Only</span>
            </div>
          )}
        </aside>

        {/* Main Workspace Content */}
        <div className="flex-1 min-w-0 w-full space-y-6">
          {/* Mobile / Tablet Quick Action Strip */}
          {(hasQuickActions || isViewOnly) && (
            <div className="flex lg:hidden flex-wrap items-center justify-between gap-2">
              {hasQuickActions ? (
                <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
                  {canLogSalesPurchases && (
                    <>
                      <button
                        type="button"
                        onClick={() => setShowRecordSaleModal(true)}
                        className="flex-1 sm:flex-none py-2 px-3 rounded-lg bg-amber-500 hover:bg-amber-400 text-zinc-950 font-semibold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <Coins className="w-3.5 h-3.5" />
                        <span>Quick Sale</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setPurchaseDraft({ items: [] })}
                        className="flex-1 sm:flex-none py-2 px-3 rounded-lg bg-[#141418] hover:bg-white/[0.08] border border-white/[0.08] text-zinc-200 font-medium text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <PackagePlus className="w-3.5 h-3.5 text-emerald-400" />
                        <span>Buy</span>
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    onClick={handleGenerateParchment}
                    className="flex-1 sm:flex-none py-2 px-3 rounded-lg bg-[#141418] hover:bg-white/[0.08] border border-white/[0.08] text-zinc-200 font-medium text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <ScrollText className="w-3.5 h-3.5 text-amber-400" />
                    <span>Parchment</span>
                  </button>
                </div>
              ) : null}

              {isViewOnly && (
                <span className="px-2.5 py-1 rounded-lg bg-white/[0.04] border border-white/[0.08] text-xs text-zinc-400 font-medium flex items-center gap-1.5">
                  <Lock className="w-3.5 h-3.5 text-amber-400" /> View-Only
                </span>
              )}
            </div>
          )}

          {activeTab === 'dashboard' && (
            <DashboardTab
              onGenerateParchment={handleGenerateParchment}
              onNavigateTab={setActiveTab}
              onSelectPatron={setSelectedPatronName}
            />
          )}
          {activeTab === 'orders' && (
            <CustomerOrdersPanel
              onOpenBuyDraft={setPurchaseDraft}
              onSelectPatron={setSelectedPatronName}
            />
          )}
          {activeTab === 'advisor' && <ForgeAdvisorTab onOpenBuyDraft={setPurchaseDraft} />}
          {activeTab === 'stock' && (
            <StockTab
              onOpenSmeltRecipes={() => setShowSmeltRecipesModal(true)}
              onOpenBuyDraft={setPurchaseDraft}
            />
          )}
          {activeTab === 'pricing' && (
            <PricingTab
              onOpenSmeltRecipes={() => setShowSmeltRecipesModal(true)}
              requestedSection={requestedPricingSection}
            />
          )}
          {activeTab === 'profiles' && (
            <ProfilesTab onOpenResetModal={onOpenResetModal} />
          )}
        </div>
      </div>

      {/* Mobile & Tablet Sticky Bottom Tab Bar */}
      <nav
        aria-label="Mobile portal navigation"
        className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-[#09090b]/95 backdrop-blur-xl border-t border-white/[0.07] px-2 py-1.5"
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
                className={`relative flex flex-col items-center justify-center gap-0.5 py-1.5 px-1 rounded-lg text-[11px] font-medium transition-colors cursor-pointer ${
                  active
                    ? 'bg-white/[0.08] text-zinc-50'
                    : 'text-zinc-500 hover:text-zinc-200'
                }`}
              >
                <div className="relative">
                  <Icon className={`w-4 h-4 ${active ? 'text-amber-400' : ''}`} />
                  {badge > 0 && (
                    <span className="absolute -top-1.5 -right-2.5 min-w-[15px] h-3.5 px-1 rounded-full bg-amber-500 text-zinc-950 text-[9px] font-bold flex items-center justify-center tabular-nums">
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
      {showSmeltRecipesModal && (
        <SmeltRecipesModal onClose={() => setShowSmeltRecipesModal(false)} />
      )}
      {parchmentModalOpts && (
        <ParchmentNoticeModal
          {...parchmentModalOpts}
          onClose={() => setParchmentModalOpts(null)}
        />
      )}
      {selectedPatronName && (
        <PatronProfileModal
          patronName={selectedPatronName}
          onClose={() => setSelectedPatronName('')}
        />
      )}
    </div>
  );
}
