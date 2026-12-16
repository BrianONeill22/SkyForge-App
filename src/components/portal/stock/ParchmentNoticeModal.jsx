import React, { useState, useMemo, useEffect, useRef } from 'react';
import {
  Check,
  Copy,
  Download,
  FileText,
  Flame,
  Gem,
  PawPrint,
  Pickaxe,
  ScrollText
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
  isRoutineLowStock
} from '../../../utils/rareMaterials';
import Modal from '../../common/Modal';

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
  const { enrichedCatalog, resolvedMaterials } = useForgeLedgerContext();
  const { showToast } = useForgeToast();

  const [variationId, setVariationId] = useState(initialVariationId);
  const [showPrices, setShowPrices] = useState(true);
  const [maxItems, setMaxItems] = useState(10);
  const [workerNote, setWorkerNote] = useState('');
  const [previewUrl, setPreviewUrl] = useState('');
  const [justCopied, setJustCopied] = useState(initialCopied);
  const [justCopiedText, setJustCopiedText] = useState(false);
  const canvasRef = useRef(null);

  const activeVariation = useMemo(() => getParchmentVariation(variationId), [variationId]);

  const variationCounts = useMemo(() => {
    const counts = {};
    const routineLow = resolvedMaterials.filter(
      (m) => isRoutineLowStock(m) && !isCommonSmeltedIngot(m)
    );
    const openBounties = resolvedMaterials.filter((m) => isOpenBountyMaterial(m));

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
  }, [resolvedMaterials]);

  const neededData = useMemo(
    () =>
      buildTopNeededSupplies({
        enrichedCatalog,
        resolvedMaterials,
        maxItems,
        variationId
      }),
    [enrichedCatalog, resolvedMaterials, maxItems, variationId]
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
        {/* Controls */}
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
                  Showing <strong className="text-zinc-200">{neededData.items.length}</strong> of{' '}
                  <strong className="text-zinc-200">{neededData.totalFound}</strong> low-stock{' '}
                  {variationId === 'all' ? 'supplies' : activeVariation.label.toLowerCase()}
                </>
              ) : neededData.openBountyItems.length > 0 ? (
                <>
                  No routine shortages —{' '}
                  <strong className="text-zinc-200">{neededData.openBountyItems.length}</strong>{' '}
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
              {neededData.unpricedCount === 1 ? 'material has' : 'materials have'} a Buy Price of{' '}
              <strong>0g</strong> — set their Buy Price in <strong>Vault</strong> to display your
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
