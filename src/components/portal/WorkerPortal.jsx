import React, { useState, useMemo, useEffect, useCallback } from 'react';
import {
  Anvil,
  Axe,
  Coins,
  Crosshair,
  Flame,
  Hammer,
  Lock,
  Package,
  PackagePlus,
  Pickaxe,
  Scissors,
  Scroll,
  ScrollText,
  Shield,
  TrendingUp,
  Users
} from 'lucide-react';
import {
  useForgeAuth,
  useForgeLedgerContext,
  useForgeToast
} from '../../context/ForgeContext';
import { getHeldCollectionProfessions } from '../../data/professions';
import {
  buildTopNeededSupplies,
  renderParchmentNoticeCanvas,
  copyParchmentCanvasToClipboard
} from '../../utils/parchmentNotice';
import { isRoutineLowStock } from '../../utils/rareMaterials';
import DashboardTab from './dashboard/DashboardTab';
import OrdersTab from './orders/OrdersTab';
import StockTab from './stock/StockTab';
import StatsTab from './StatsTab';
import PricingTab from './pricing/PricingTab';
import ProfilesTab from './profiles/ProfilesTab';
import SmeltRecipesModal from './stock/SmeltRecipesModal';
import SmeltBatchModal from './stock/SmeltBatchModal';
import CollectionDepositModal from './stock/CollectionDepositModal';
import ParchmentNoticeModal from './stock/ParchmentNoticeModal';
import RecordSaleModal from './dashboard/RecordSaleModal';
import RecordPurchaseModal from './dashboard/RecordPurchaseModal';

const COLLECTION_ICON_MAP = {
  Pickaxe,
  Axe,
  Crosshair,
  Anvil,
  Scissors,
  Shield
};

const WORKER_TABS = [
  { id: 'dashboard', label: 'Sales & Ledger', shortLabel: 'Ledger', icon: Coins },
  { id: 'orders', label: 'Orders & Deliveries', shortLabel: 'Orders', icon: Scroll },
  { id: 'stock', label: 'Vault & Stock', shortLabel: 'Vault', icon: Package },
  { id: 'stats', label: 'Stats & Trends', shortLabel: 'Stats', icon: TrendingUp },
  { id: 'pricing', label: 'Recipes & Margin', shortLabel: 'Pricing', icon: Hammer },
  { id: 'profiles', label: 'Profiles & Access', shortLabel: 'Guild', icon: Users }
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

export default function WorkerPortal({ onOpenUsersModal, onOpenAdminSidebar }) {
  const {
    workerProfile,
    activeUserRecord,
    canLogSalesPurchases,
    canManageOrders,
    canEditStock,
    canEditRecipes
  } = useForgeAuth();
  const {
    sales,
    enrichedCatalog,
    catalogItems,
    orders,
    supplyRecords,
    resolvedMaterials,
    smeltableVaultIngots,
    managedUsers,
    smithProfiles
  } = useForgeLedgerContext();
  const { showToast } = useForgeToast();

  const [activeTab, setActiveTabState] = useState(getInitialPortalTab);
  const [statsViewRequest, setStatsViewRequest] = useState(null); // { view: 'money' | 'resources', nonce: number }
  const [showSmeltRecipesModal, setShowSmeltRecipesModal] = useState(false);
  const [showRecordSaleModal, setShowRecordSaleModal] = useState(false);
  const [purchaseDraft, setPurchaseDraft] = useState(null); // null | { items?: [], title?, subtitle? }
  const [smeltModalIngotId, setSmeltModalIngotId] = useState(null);
  const [collectionModalOpts, setCollectionModalOpts] = useState(null); // null | { memberKey?, professionId? }
  const [parchmentModalOpts, setParchmentModalOpts] = useState(null);

  // Determine profession-based collection button (personal account first, or guild roster for passcode sessions)
  const collectionQuickAction = useMemo(() => {
    if (!canEditStock) return null;

    if (activeUserRecord) {
      const ownHeld = getHeldCollectionProfessions(activeUserRecord.professions);
      if (ownHeld.length === 0) return null;
      const primary = ownHeld[0];
      return {
        memberKey: `user:${activeUserRecord.id}`,
        icon: COLLECTION_ICON_MAP[primary.icon] || Pickaxe,
        label: ownHeld.length === 1 ? `${primary.name} Haul` : 'Log Haul',
        shortLabel: ownHeld.length === 1 ? primary.name : 'Haul',
        tooltip: ownHeld.map((p) => `${p.name} (${p.collection.shortLabel})`).join(' • ')
      };
    }

    // Passcode session fallback: use first guild member with held collection professions
    const allWithProfs = [
      ...(managedUsers || []).map((u) => ({
        key: `user:${u.id}`,
        held: getHeldCollectionProfessions(u.professions)
      })),
      ...(smithProfiles || []).map((p) => ({
        key: `roster:${p.id}`,
        held: getHeldCollectionProfessions(p.professions)
      }))
    ].filter((m) => m.held.length > 0);

    if (allWithProfs.length === 0) return null;
    const first = allWithProfs[0];
    const primary = first.held[0];
    return {
      memberKey: first.key,
      icon: COLLECTION_ICON_MAP[primary.icon] || Pickaxe,
      label:
        allWithProfs.length === 1 && first.held.length === 1
          ? `${primary.name} Haul`
          : 'Log Haul',
      shortLabel: 'Haul',
      tooltip: first.held.map((p) => `${p.name} (${p.collection.shortLabel})`).join(' • ')
    };
  }, [canEditStock, activeUserRecord, managedUsers, smithProfiles]);

  const handleOpenRestockPurchase = useCallback((items = [], opts = {}) => {
    setPurchaseDraft({
      items: Array.isArray(items) ? items : [],
      title: opts.title,
      subtitle: opts.subtitle
    });
  }, []);

  const handleGenerateParchment = useCallback(
    async (opts = {}) => {
      const sourceMode = opts.sourceMode || 'auto';
      const expandSmeltedToRaw =
        opts.expandSmeltedToRaw !== undefined ? opts.expandSmeltedToRaw : true;
      const horizonDays = opts.horizonDays || 7;
      const lookbackDays = opts.lookbackDays !== undefined ? opts.lookbackDays : 14;

      // Render synchronously during the click gesture and copy immediately to clipboard
      const needed = buildTopNeededSupplies({
        sales,
        enrichedCatalog,
        catalogItems,
        resolvedMaterials,
        orders,
        supplyRecords,
        lookbackDays,
        horizonDays,
        expandSmeltedToRaw,
        sourceMode,
        maxItems: 10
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
      setParchmentModalOpts({
        initialSourceMode: sourceMode,
        initialExpandRaw: expandSmeltedToRaw,
        initialHorizonDays: horizonDays,
        initialLookbackDays: lookbackDays,
        initialCopied: copyRes.ok
      });
    },
    [sales, enrichedCatalog, catalogItems, resolvedMaterials, orders, supplyRecords, showToast]
  );

  const setActiveTab = useCallback((tabId, subView) => {
    if (!VALID_TAB_IDS.has(tabId)) return;
    setActiveTabState(tabId);
    if (tabId === 'stats' && subView) {
      setStatsViewRequest({ view: subView, nonce: Date.now() });
    }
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
    const pendingOrdersCount =
      orders.filter((o) => o.status === 'pending').length +
      supplyRecords.filter((s) => s.status === 'pending').length;
    const lowStockCount = resolvedMaterials.filter((m) => isRoutineLowStock(m)).length;
    return {
      orders: pendingOrdersCount,
      stock: lowStockCount
    };
  }, [orders, supplyRecords, resolvedMaterials]);

  const handleOpenSmeltBatch = useCallback(
    (ingotId) => {
      setSmeltModalIngotId(ingotId || smeltableVaultIngots[0]?.id || 'mat_iron_ingot');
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

          {/* Persistent Quick Actions — clear visual hierarchy */}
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

              <div className={collectionQuickAction ? 'grid grid-cols-2 gap-1.5' : ''}>
                {collectionQuickAction && (() => {
                  const HaulIcon = collectionQuickAction.icon;
                  return (
                    <button
                      type="button"
                      onClick={() =>
                        setCollectionModalOpts({ memberKey: collectionQuickAction.memberKey })
                      }
                      title={`Deposit collected resources to vault: ${collectionQuickAction.tooltip}`}
                      className="py-1.5 px-2 rounded-lg bg-sky-500/15 hover:bg-sky-500/25 border border-sky-500/40 text-sky-200 font-semibold text-[11px] flex items-center justify-center gap-1 cursor-pointer transition-colors"
                    >
                      <HaulIcon className="w-3.5 h-3.5 text-sky-300 shrink-0" />
                      <span className="truncate">{collectionQuickAction.shortLabel}</span>
                    </button>
                  );
                })()}

                <button
                  type="button"
                  onClick={() => handleGenerateParchment()}
                  title="Generate & copy Jorrvaskr Restock Parchment"
                  className={`${
                    collectionQuickAction ? '' : 'w-full'
                  } py-1.5 px-2 rounded-lg bg-zinc-950/70 hover:bg-zinc-900 border border-zinc-800 hover:border-amber-500/35 text-zinc-300 hover:text-amber-200 font-medium text-[11px] flex items-center justify-center gap-1 cursor-pointer transition-colors`}
                >
                  <ScrollText className="w-3.5 h-3.5 text-amber-400/80 shrink-0" />
                  <span className="truncate">Parchment</span>
                </button>
              </div>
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
                        <span>Purchase</span>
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
                  {collectionQuickAction && (() => {
                    const HaulIcon = collectionQuickAction.icon;
                    return (
                      <button
                        type="button"
                        onClick={() =>
                          setCollectionModalOpts({ memberKey: collectionQuickAction.memberKey })
                        }
                        className="flex-1 sm:flex-none py-2 px-3 rounded-lg bg-sky-500/15 hover:bg-sky-500/25 border border-sky-500/40 text-sky-200 font-semibold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <HaulIcon className="w-3.5 h-3.5 text-sky-300" />
                        <span>{collectionQuickAction.shortLabel}</span>
                      </button>
                    );
                  })()}
                  <button
                    type="button"
                    onClick={() => handleGenerateParchment()}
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
              onOpenQuickSale={() => setShowRecordSaleModal(true)}
              onOpenRestockPurchase={handleOpenRestockPurchase}
              onOpenSmeltBatch={handleOpenSmeltBatch}
              onGenerateParchment={handleGenerateParchment}
              onNavigateTab={setActiveTab}
            />
          )}
          {activeTab === 'orders' && <OrdersTab />}
          {activeTab === 'stock' && (
            <StockTab
              onOpenSmeltRecipes={() => setShowSmeltRecipesModal(true)}
              onOpenSmeltBatch={handleOpenSmeltBatch}
              onOpenRestockPurchase={handleOpenRestockPurchase}
              onNavigateTab={setActiveTab}
            />
          )}
          {activeTab === 'stats' && (
            <StatsTab
              requestedSubTab={statsViewRequest}
              onOpenRestockPurchase={handleOpenRestockPurchase}
              onOpenSmeltBatch={handleOpenSmeltBatch}
              onGenerateParchment={handleGenerateParchment}
            />
          )}
          {activeTab === 'pricing' && (
            <PricingTab onOpenSmeltRecipes={() => setShowSmeltRecipesModal(true)} />
          )}
          {activeTab === 'profiles' && (
            <ProfilesTab
              onOpenUsersModal={onOpenUsersModal}
              onOpenAdminSidebar={onOpenAdminSidebar}
              onOpenCollectionHaul={(opts) => setCollectionModalOpts(opts || {})}
            />
          )}
        </div>
      </div>

      {/* Mobile & Tablet Sticky Bottom Tab Bar */}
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
      {smeltModalIngotId && canEditStock && (
        <SmeltBatchModal
          initialIngotId={smeltModalIngotId}
          onClose={() => setSmeltModalIngotId(null)}
        />
      )}
      {collectionModalOpts && canEditStock && (
        <CollectionDepositModal
          initialMemberKey={collectionModalOpts.memberKey}
          initialProfessionId={collectionModalOpts.professionId}
          onClose={() => setCollectionModalOpts(null)}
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
