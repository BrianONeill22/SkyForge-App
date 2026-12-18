import React, { useState, useMemo, useEffect, useRef } from 'react';
import {
  Check,
  Coins,
  Copy,
  Download,
  Eye,
  EyeOff,
  FileText,
  Flame,
  Gem,
  MessageSquare,
  PawPrint,
  Pickaxe,
  ScrollText,
  SlidersHorizontal
} from 'lucide-react';
import { useForgeLedgerContext, useForgeToast } from '../../../context/ForgeContext';
import {
  PARCHMENT_VARIATIONS,
  getParchmentVariation,
  matchesParchmentVariationRoutine,
  matchesParchmentVariationBounty,
  buildTopNeededSupplies,
  buildParchmentInGameText,
  renderParchmentNoticeCanvas,
  copyParchmentCanvasToClipboard,
  copyTextToClipboard,
  downloadParchmentCanvas
} from '../../../utils/parchmentNotice';
import {
  isCommonSmeltedIngot,
  isOpenBountyMaterial,
  isRareMaterial,
  isRoutineLowStock
} from '../../../utils/rareMaterials';
import Modal from '../../common/Modal';
import SearchInput from '../../common/SearchInput';

const VARIATION_ICONS = {
  all: ScrollText,
  ores: Pickaxe,
  fuel: Flame,
  leather: PawPrint,
  delvers: Gem
};

export default function ParchmentNoticeModal({
  initialCopied = false,
  initialVariationId = 'all',
  onClose
}) {
  const {
    enrichedCatalog,
    resolvedMaterials,
    parchmentPriceModes,
    setParchmentMaterialPriceMode,
    setBatchParchmentPriceModes
  } = useForgeLedgerContext();
  const { showToast } = useForgeToast();

  const [activeTab, setActiveTab] = useState('preview'); // 'preview' | 'configure'
  const [variationId, setVariationId] = useState(initialVariationId);
  const [showPrices, setShowPrices] = useState(true);
  const [maxItems, setMaxItems] = useState(10);
  const [workerNote, setWorkerNote] = useState('');
  const [configScope, setConfigScope] = useState('notice'); // 'notice' | 'all'
  const [configSearch, setConfigSearch] = useState('');
  const [previewUrl, setPreviewUrl] = useState('');
  const [justCopied, setJustCopied] = useState(initialCopied);
  const [justCopiedText, setJustCopiedText] = useState(false);
  const canvasRef = useRef(null);

  const activeVariation = useMemo(() => getParchmentVariation(variationId), [variationId]);

  const variationCounts = useMemo(() => {
    const counts = {};
    const routineLow = resolvedMaterials.filter(
      (m) =>
        isRoutineLowStock(m) &&
        !isCommonSmeltedIngot(m) &&
        parchmentPriceModes?.[m.id] !== 'omit'
    );
    const openBounties = resolvedMaterials.filter(
      (m) => isOpenBountyMaterial(m) && parchmentPriceModes?.[m.id] !== 'omit'
    );

    PARCHMENT_VARIATIONS.forEach((v) => {
      const routineCount = routineLow.filter((m) =>
        matchesParchmentVariationRoutine(m, v.id)
      ).length;
      const bountyCount = openBounties.filter((m) =>
        matchesParchmentVariationBounty(m, v.id)
      ).length;
      counts[v.id] = { routineCount, bountyCount };
    });
    return counts;
  }, [resolvedMaterials, parchmentPriceModes]);

  const neededData = useMemo(
    () =>
      buildTopNeededSupplies({
        enrichedCatalog,
        resolvedMaterials,
        maxItems,
        variationId,
        parchmentPriceModes
      }),
    [enrichedCatalog, resolvedMaterials, maxItems, variationId, parchmentPriceModes]
  );

  // Resources eligible for the current notice (routine + open bounties + omitted items from this variation)
  const currentNoticeResources = useMemo(() => {
    const seen = new Set();
    const list = [];
    neededData.items.forEach((item) => {
      if (seen.has(item.matId)) return;
      seen.add(item.matId);
      list.push({
        id: item.matId,
        name: item.name,
        category: item.category,
        vaultPrice: item.rawUnitPrice,
        kind: 'routine',
        needQty: item.needQty,
        onNotice: true
      });
    });
    neededData.openBountyItems.forEach((b) => {
      if (seen.has(b.matId)) return;
      seen.add(b.matId);
      list.push({
        id: b.matId,
        name: b.name,
        category: b.category,
        vaultPrice: b.rawUnitPrice,
        kind: 'bounty',
        needQty: 0,
        onNotice: true
      });
    });
    (neededData.omittedItems || []).forEach((om) => {
      if (seen.has(om.matId)) return;
      seen.add(om.matId);
      list.push({
        id: om.matId,
        name: om.name,
        category: om.category,
        vaultPrice: om.rawUnitPrice,
        kind: om.kind,
        needQty: om.needQty || 0,
        onNotice: false
      });
    });
    return list;
  }, [neededData]);

  // All eligible parchment resources in Vault (so users can pre-configure any resource)
  const allConfigurableResources = useMemo(() => {
    const onNoticeIds = new Set(
      currentNoticeResources.filter((r) => r.onNotice).map((r) => r.id)
    );
    return resolvedMaterials
      .filter((m) => !isRareMaterial(m) && !isCommonSmeltedIngot(m))
      .map((m) => ({
        id: m.id,
        name: m.name,
        category: m.category || 'Other',
        vaultPrice: Math.max(0, Number(m.buyPrice) || 0),
        kind: isOpenBountyMaterial(m) ? 'bounty' : 'routine',
        onNotice: onNoticeIds.has(m.id)
      }));
  }, [resolvedMaterials, currentNoticeResources]);

  const configurableList = useMemo(() => {
    const base =
      configScope === 'notice' && currentNoticeResources.length > 0
        ? currentNoticeResources
        : allConfigurableResources;
    const q = configSearch.trim().toLowerCase();
    if (!q) return base;
    return base.filter(
      (r) =>
        r.name.toLowerCase().includes(q) || (r.category || '').toLowerCase().includes(q)
    );
  }, [configScope, currentNoticeResources, allConfigurableResources, configSearch]);

  const totalAskCount = useMemo(
    () => Object.values(parchmentPriceModes || {}).filter((v) => v === 'ask').length,
    [parchmentPriceModes]
  );

  const totalOmitCount = useMemo(
    () => Object.values(parchmentPriceModes || {}).filter((v) => v === 'omit').length,
    [parchmentPriceModes]
  );

  useEffect(() => {
    const canvas = renderParchmentNoticeCanvas({
      items: neededData.items,
      openBountyItems: neededData.openBountyItems,
      hiddenCount: neededData.hiddenCount,
      totalUnits: neededData.totalUnits,
      totalEstGold: neededData.totalEstGold,
      sourceLabel: neededData.sourceLabel,
      variationId,
      showPrices,
      workerNote
    });
    canvasRef.current = canvas;
    setPreviewUrl(canvas.toDataURL('image/png'));
  }, [neededData, variationId, showPrices, workerNote]);

  const handleSelectVariation = (nextId) => {
    setVariationId(nextId);
    setJustCopied(false);
    setJustCopiedText(false);
  };

  const handleToggleResourceMode = (matId, mode) => {
    setParchmentMaterialPriceMode(matId, mode);
    setJustCopied(false);
    setJustCopiedText(false);
  };

  const handleBulkMode = (mode) => {
    const ids = configurableList.map((r) => r.id);
    if (ids.length === 0) return;
    setBatchParchmentPriceModes(ids, mode);
    setJustCopied(false);
    setJustCopiedText(false);
    showToast(
      mode === 'omit'
        ? `Omitted ${ids.length} resources from the restock parchment.`
        : mode === 'ask'
        ? `Set ${ids.length} resources to "Ask at Forge".`
        : `Set ${ids.length} resources to show gold prices.`
    );
  };

  const handleCopyImage = async () => {
    if (!canvasRef.current) return;
    const res = await copyParchmentCanvasToClipboard(canvasRef.current);
    if (res.ok) {
      setJustCopied(true);
      showToast(`${activeVariation.label} parchment copied to clipboard! Paste with Ctrl+V.`);
      setTimeout(() => setJustCopied(false), 2500);
    } else {
      showToast(
        'Your browser blocked image clipboard copy — use Download PNG or right-click the image.',
        'error'
      );
    }
  };

  const handleCopyText = async () => {
    const plainText = buildParchmentInGameText({
      items: neededData.items,
      openBountyItems: neededData.openBountyItems,
      hiddenCount: neededData.hiddenCount,
      variationId,
      showPrices,
      workerNote
    });
    const res = await copyTextToClipboard(plainText);
    if (res.ok) {
      setJustCopiedText(true);
      showToast(`Copied ${activeVariation.label.toLowerCase()} in-game text! Paste with Ctrl+V.`);
      setTimeout(() => setJustCopiedText(false), 2500);
    } else {
      showToast('Could not access clipboard.', 'error');
    }
  };

  const handleDownload = async () => {
    if (!canvasRef.current) return;
    try {
      await downloadParchmentCanvas(canvasRef.current, activeVariation.filename);
      showToast(`Downloaded ${activeVariation.filename}!`);
    } catch {
      showToast('Could not download parchment image.', 'error');
    }
  };

  return (
    <Modal
      title="Skyforge Supply Notice"
      subtitle="Choose a profession variation — paste into Discord or in-game notice boards."
      icon={<ScrollText className="w-4 h-4 text-amber-400" />}
      maxWidthClass="max-w-3xl"
      onClose={onClose}
    >
      <div className="p-4 sm:p-5 overflow-y-auto space-y-4">
        {/* Top Modal Tab Bar: Preview vs Configure */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex p-1 rounded-lg bg-zinc-950 border border-zinc-800 text-xs">
            <button
              type="button"
              onClick={() => setActiveTab('preview')}
              className={`px-3 py-1.5 rounded font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                activeTab === 'preview'
                  ? 'bg-amber-500 text-zinc-950'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <Eye className="w-3.5 h-3.5" />
              <span>Preview</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('configure')}
              className={`px-3 py-1.5 rounded font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                activeTab === 'configure'
                  ? 'bg-amber-500 text-zinc-950'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>Configure</span>
              {totalAskCount > 0 && (
                <span
                  className={`px-1.5 py-0.2 rounded-full text-[10px] font-bold tabular-nums ${
                    activeTab === 'configure'
                      ? 'bg-zinc-950/20 text-zinc-950'
                      : 'bg-sky-500/20 text-sky-300'
                  }`}
                >
                  {totalAskCount} Ask
                </span>
              )}
              {totalOmitCount > 0 && (
                <span
                  className={`px-1.5 py-0.2 rounded-full text-[10px] font-bold tabular-nums ${
                    activeTab === 'configure'
                      ? 'bg-zinc-950/20 text-zinc-950'
                      : 'bg-rose-500/20 text-rose-300'
                  }`}
                >
                  {totalOmitCount} Omitted
                </span>
              )}
            </button>
          </div>

          {activeTab === 'preview' && (
            <div className="flex flex-wrap items-center gap-3">
              {neededData.omittedCount > 0 && (
                <button
                  type="button"
                  onClick={() => setActiveTab('configure')}
                  className="text-[11px] text-rose-300 hover:text-rose-200 underline underline-offset-2 cursor-pointer inline-flex items-center gap-1"
                >
                  <EyeOff className="w-3 h-3" />
                  <span>
                    {neededData.omittedCount}{' '}
                    {neededData.omittedCount === 1 ? 'item' : 'items'} omitted
                  </span>
                </button>
              )}
              {neededData.askAtForgeCount > 0 && (
                <button
                  type="button"
                  onClick={() => setActiveTab('configure')}
                  className="text-[11px] text-sky-300 hover:text-sky-200 underline underline-offset-2 cursor-pointer"
                >
                  {neededData.askAtForgeCount}{' '}
                  {neededData.askAtForgeCount === 1 ? 'resource' : 'resources'} set to &ldquo;Ask at
                  Forge&rdquo;
                </button>
              )}
            </div>
          )}
        </div>

        {activeTab === 'preview' ? (
          <>
            {/* Preview Controls */}
            <div className="p-3 rounded-xl bg-zinc-950/85 border border-zinc-800 space-y-3 text-xs">
              {/* Profession Variation Switcher */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[10px] uppercase tracking-wider font-bold text-zinc-500">
                  <span>Profession Notice</span>
                  <span className="normal-case font-medium text-zinc-400">
                    {activeVariation.professionLabel}
                  </span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {PARCHMENT_VARIATIONS.map((variant) => {
                    const Icon = VARIATION_ICONS[variant.id] || ScrollText;
                    const active = variationId === variant.id;
                    const stats = variationCounts[variant.id] || { routineCount: 0, bountyCount: 0 };
                    const badgeText =
                      stats.routineCount > 0
                        ? String(stats.routineCount)
                        : stats.bountyCount > 0
                        ? `${stats.bountyCount}b`
                        : '0';

                    return (
                      <button
                        key={variant.id}
                        type="button"
                        onClick={() => handleSelectVariation(variant.id)}
                        title={`${variant.label} — ${variant.professionLabel}`}
                        className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                          active
                            ? 'bg-amber-500 text-zinc-950 border-amber-400 shadow-sm shadow-amber-500/20'
                            : 'bg-zinc-900/80 text-zinc-300 border-zinc-800 hover:border-zinc-700 hover:text-zinc-100'
                        }`}
                      >
                        <Icon
                          className={`w-3.5 h-3.5 ${active ? 'text-zinc-950' : 'text-amber-400/90'}`}
                        />
                        <span>{variant.label}</span>
                        <span
                          className={`px-1.5 py-0.2 rounded-full text-[10px] tabular-nums ${
                            active
                              ? 'bg-zinc-950/20 text-zinc-950 font-bold'
                              : stats.routineCount > 0 || stats.bountyCount > 0
                              ? 'bg-zinc-800 text-amber-300'
                              : 'bg-zinc-950 text-zinc-500'
                          }`}
                        >
                          {badgeText}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-zinc-800/80">
                <span className="text-[11px] text-zinc-400">
                  {neededData.totalFound > 0 ? (
                    <>
                      Showing <strong className="text-zinc-200">{neededData.items.length}</strong>{' '}
                      of <strong className="text-zinc-200">{neededData.totalFound}</strong>{' '}
                      low-stock{' '}
                      {variationId === 'all' ? 'supplies' : activeVariation.label.toLowerCase()}
                    </>
                  ) : neededData.openBountyItems.length > 0 ? (
                    <>
                      No routine shortages —{' '}
                      <strong className="text-zinc-200">
                        {neededData.openBountyItems.length}
                      </strong>{' '}
                      open {neededData.openBountyItems.length === 1 ? 'bounty' : 'bounties'} active
                    </>
                  ) : (
                    <>All {activeVariation.label.toLowerCase()} bins are currently stocked</>
                  )}
                </span>

                <div className="flex flex-wrap items-center gap-2.5">
                  <select
                    value={maxItems}
                    onChange={(e) => {
                      setMaxItems(Number(e.target.value));
                      setJustCopied(false);
                    }}
                    className="px-2 py-1 rounded-md bg-zinc-900 border border-zinc-800 text-[11px] font-semibold text-zinc-200 focus:outline-none cursor-pointer"
                  >
                    <option value={6}>Top 6</option>
                    <option value={10}>Top 10</option>
                    <option value={15}>Top 15</option>
                    <option value={0}>Show All ({neededData.totalFound})</option>
                  </select>

                  <label className="inline-flex items-center gap-1.5 text-[11px] text-zinc-300 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={showPrices}
                      onChange={(e) => {
                        setShowPrices(e.target.checked);
                        setJustCopied(false);
                      }}
                      className="accent-amber-500 cursor-pointer"
                    />
                    <span>Show Payouts</span>
                  </label>
                </div>
              </div>

              <input
                type="text"
                value={workerNote}
                onChange={(e) => {
                  setWorkerNote(e.target.value);
                  setJustCopied(false);
                }}
                placeholder={activeVariation.notePlaceholder}
                className="w-full px-3 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 focus:border-amber-500/60 text-xs text-zinc-100 focus:outline-none"
              />

              {showPrices && neededData.unpricedCount > 0 && (
                <div className="px-2.5 py-1.5 rounded-lg bg-amber-500/10 border border-amber-500/30 text-[11px] text-amber-200/90">
                  {neededData.unpricedCount}{' '}
                  {neededData.unpricedCount === 1 ? 'material has' : 'materials have'} a Buy Price
                  of <strong>0g</strong> — set their Buy Price in <strong>Vault</strong> to display
                  exact coin payouts instead of &ldquo;Ask at Forge&rdquo;.
                </div>
              )}
            </div>

            {/* Live Parchment Image Preview */}
            <div className="rounded-xl bg-[#0e0c0a] border border-zinc-800 p-2 sm:p-3 flex justify-center">
              {previewUrl ? (
                <img
                  src={previewUrl}
                  alt="Skyforge Most Needed Supplies Parchment"
                  className="w-full max-w-[660px] h-auto rounded-lg shadow-2xl"
                />
              ) : (
                <div className="py-16 text-xs text-zinc-500">Generating parchment...</div>
              )}
            </div>
          </>
        ) : (
          /* CONFIGURE TAB: Per-Resource Gold Price vs "Ask at Forge" vs Omit */
          <div className="p-3.5 rounded-xl bg-zinc-950/85 border border-zinc-800 space-y-3 text-xs">
            <div className="space-y-1">
              <h4 className="text-xs font-serif font-bold text-amber-200">
                Per-Resource Parchment Display &amp; Visibility
              </h4>
              <p className="text-[11px] text-zinc-400">
                Choose whether each resource displays its gold payout,{' '}
                <strong className="text-zinc-200">&ldquo;Ask at Forge&rdquo;</strong>, or is{' '}
                <strong className="text-rose-300">omitted</strong> from the parchment image and
                copied in-game text. Changes save automatically.
              </p>
            </div>

            {!showPrices && (
              <div className="px-3 py-2 rounded-lg bg-amber-500/10 border border-amber-500/35 flex flex-wrap items-center justify-between gap-2 text-[11px] text-amber-200">
                <span>
                  <strong>Show Payouts</strong> is currently turned off — turn it on to show prices
                  or &ldquo;Ask at Forge&rdquo; on the parchment.
                </span>
                <button
                  type="button"
                  onClick={() => setShowPrices(true)}
                  className="px-2.5 py-1 rounded bg-amber-500 hover:bg-amber-400 text-zinc-950 font-bold text-[11px] cursor-pointer"
                >
                  Enable Payouts
                </button>
              </div>
            )}

            {/* Scope Switch + Search + Bulk Actions */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <div className="inline-flex p-1 rounded-lg bg-zinc-900 border border-zinc-800 text-[11px]">
                <button
                  type="button"
                  onClick={() => setConfigScope('notice')}
                  className={`px-2.5 py-1 rounded font-semibold cursor-pointer ${
                    configScope === 'notice'
                      ? 'bg-amber-500 text-zinc-950'
                      : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  On This Notice ({currentNoticeResources.length})
                </button>
                <button
                  type="button"
                  onClick={() => setConfigScope('all')}
                  className={`px-2.5 py-1 rounded font-semibold cursor-pointer ${
                    configScope === 'all'
                      ? 'bg-amber-500 text-zinc-950'
                      : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  All Resources ({allConfigurableResources.length})
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => handleBulkMode('gold')}
                  className="px-2.5 py-1 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-[11px] font-semibold text-amber-300 cursor-pointer transition-colors"
                >
                  All Gold Price
                </button>
                <button
                  type="button"
                  onClick={() => handleBulkMode('ask')}
                  className="px-2.5 py-1 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-[11px] font-semibold text-sky-300 cursor-pointer transition-colors"
                >
                  All Ask at Forge
                </button>
                <button
                  type="button"
                  onClick={() => handleBulkMode('omit')}
                  className="px-2.5 py-1 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-[11px] font-semibold text-rose-300 cursor-pointer transition-colors"
                >
                  Omit All
                </button>
              </div>
            </div>

            <SearchInput
              value={configSearch}
              onChange={setConfigSearch}
              placeholder="Filter resources..."
              className="w-full"
            />

            {/* Per-Resource Rows */}
            {configurableList.length === 0 ? (
              <div className="py-8 text-center text-xs text-zinc-500 border border-dashed border-zinc-800 rounded-lg">
                No matching resources found.
              </div>
            ) : (
              <div className="max-h-[380px] overflow-y-auto pr-1 divide-y divide-zinc-800/70 rounded-lg border border-zinc-800 bg-zinc-900/40">
                {configurableList.map((res) => {
                  const mode = parchmentPriceModes?.[res.id] || 'gold';
                  const isAsk = mode === 'ask';
                  const isOmit = mode === 'omit';
                  return (
                    <div
                      key={res.id}
                      className={`px-3 py-2.5 flex flex-wrap items-center justify-between gap-2 transition-colors ${
                        isOmit
                          ? 'bg-zinc-950/60 hover:bg-zinc-900/60'
                          : 'hover:bg-zinc-900/80'
                      }`}
                    >
                      <div className={`min-w-0 flex-1 ${isOmit ? 'opacity-60' : ''}`}>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className={`font-semibold truncate ${
                              isOmit ? 'text-zinc-400 line-through' : 'text-zinc-100'
                            }`}
                          >
                            {res.name}
                          </span>
                          <span className="px-1.5 py-0.2 rounded bg-zinc-950 border border-zinc-800 text-[10px] text-zinc-400">
                            {res.category}
                          </span>
                          {res.kind === 'bounty' && (
                            <span className="px-1.5 py-0.2 rounded bg-teal-500/15 border border-teal-500/35 text-[9px] font-bold uppercase text-teal-300">
                              Open Bounty
                            </span>
                          )}
                          {isOmit ? (
                            <span className="px-1.5 py-0.2 rounded bg-rose-500/15 border border-rose-500/35 text-[9px] font-bold uppercase text-rose-300">
                              Omitted
                            </span>
                          ) : (
                            configScope === 'all' &&
                            res.onNotice && (
                              <span className="px-1.5 py-0.2 rounded bg-amber-500/15 border border-amber-500/35 text-[9px] font-bold uppercase text-amber-300">
                                On Notice
                              </span>
                            )
                          )}
                        </div>
                        <div className="text-[11px] text-zinc-500 mt-0.5 tabular-nums">
                          {isOmit ? (
                            <span className="text-rose-300/80">
                              Hidden from restock parchment image &amp; copied text
                            </span>
                          ) : res.vaultPrice > 0 ? (
                            <>
                              Vault Buy Price:{' '}
                              <strong className="text-zinc-300">
                                {res.vaultPrice.toLocaleString()}g / ea
                              </strong>
                            </>
                          ) : (
                            <span className="text-amber-300/80">
                              Vault Buy Price is 0g (will show Ask at Forge until priced)
                            </span>
                          )}
                        </div>
                      </div>

                      {/* 3-Way Toggle: Gold Price vs Ask at Forge vs Omit */}
                      <div className="inline-flex p-0.5 rounded-lg bg-zinc-950 border border-zinc-800 shrink-0 text-[11px]">
                        <button
                          type="button"
                          onClick={() => handleToggleResourceMode(res.id, 'gold')}
                          className={`px-2.5 py-1 rounded-md font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors ${
                            !isAsk && !isOmit
                              ? 'bg-amber-500 text-zinc-950 shadow-xs'
                              : 'text-zinc-400 hover:text-zinc-200'
                          }`}
                        >
                          <Coins className="w-3 h-3" />
                          <span>
                            {res.vaultPrice > 0
                              ? `${res.vaultPrice.toLocaleString()}g`
                              : 'Gold Price'}
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleToggleResourceMode(res.id, 'ask')}
                          className={`px-2.5 py-1 rounded-md font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors ${
                            isAsk
                              ? 'bg-sky-500 text-zinc-950 shadow-xs'
                              : 'text-zinc-400 hover:text-zinc-200'
                          }`}
                        >
                          <MessageSquare className="w-3 h-3" />
                          <span>Ask at Forge</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleToggleResourceMode(res.id, 'omit')}
                          title="Exclude this item from the restock parchment"
                          className={`px-2.5 py-1 rounded-md font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors ${
                            isOmit
                              ? 'bg-rose-500 text-zinc-950 shadow-xs'
                              : 'text-zinc-400 hover:text-rose-300'
                          }`}
                        >
                          <EyeOff className="w-3 h-3" />
                          <span>Omit</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Footer Actions */}
      <div className="p-4 sm:p-5 border-t border-zinc-800 flex flex-wrap items-center justify-between gap-2 bg-zinc-950/60">
        <span className="text-[11px] text-zinc-400">
          {justCopiedText
            ? 'In-game text copied — ready to paste (Ctrl+V) into game chat!'
            : justCopied
            ? 'Parchment image copied — ready to paste (Ctrl+V) into Discord!'
            : 'Copy text for in-game posting, or copy/download the parchment PNG.'}
        </span>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleCopyText}
            className={`px-3.5 py-2 rounded-lg border text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors ${
              justCopiedText
                ? 'bg-emerald-500 border-emerald-400 text-zinc-950 font-bold'
                : 'bg-zinc-900 hover:bg-zinc-800 border-zinc-700 text-zinc-200'
            }`}
          >
            {justCopiedText ? (
              <>
                <Check className="w-3.5 h-3.5" />
                <span>Copied Text!</span>
              </>
            ) : (
              <>
                <FileText className="w-3.5 h-3.5 text-amber-400" />
                <span>Copy Text (In-Game)</span>
              </>
            )}
          </button>
          <button
            type="button"
            onClick={handleDownload}
            className="px-3.5 py-2 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-xs font-semibold text-zinc-200 flex items-center gap-1.5 cursor-pointer transition-colors"
          >
            <Download className="w-3.5 h-3.5 text-amber-400" />
            <span>Download PNG</span>
          </button>
          <button
            type="button"
            onClick={handleCopyImage}
            className={`px-4 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors ${
              justCopied
                ? 'bg-emerald-500 hover:bg-emerald-400 text-zinc-950'
                : 'bg-amber-500 hover:bg-amber-400 text-zinc-950 shadow-sm shadow-amber-500/20'
            }`}
          >
            {justCopied ? (
              <>
                <Check className="w-3.5 h-3.5" />
                <span>Copied Image!</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" />
                <span>Copy Parchment</span>
              </>
            )}
          </button>
        </div>
      </div>
    </Modal>
  );
}
