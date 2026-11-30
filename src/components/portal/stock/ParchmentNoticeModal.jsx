import React, { useState, useMemo, useEffect, useRef } from 'react';
import { Check, Copy, Download, Flame, ScrollText } from 'lucide-react';
import { useForgeLedgerContext, useForgeToast } from '../../../context/ForgeContext';
import {
  buildTopNeededSupplies,
  renderParchmentNoticeCanvas,
  copyParchmentCanvasToClipboard,
  downloadParchmentCanvas
} from '../../../utils/parchmentNotice';
import Modal from '../../common/Modal';

export default function ParchmentNoticeModal({
  initialSourceMode = 'auto',
  initialExpandRaw = true,
  initialHorizonDays = 7,
  initialLookbackDays = 14,
  initialCopied = false,
  onClose
}) {
  const { sales, enrichedCatalog, catalogItems, resolvedMaterials, orders, supplyRecords } =
    useForgeLedgerContext();
  const { showToast } = useForgeToast();

  const [sourceMode, setSourceMode] = useState(initialSourceMode); // 'auto' | 'forecast' | 'low_stock'
  const [expandSmeltedToRaw, setExpandSmeltedToRaw] = useState(initialExpandRaw);
  const [showPrices, setShowPrices] = useState(true);
  const [maxItems, setMaxItems] = useState(10);
  const [workerNote, setWorkerNote] = useState('');
  const [previewUrl, setPreviewUrl] = useState('');
  const [justCopied, setJustCopied] = useState(initialCopied);
  const canvasRef = useRef(null);

  const neededData = useMemo(
    () =>
      buildTopNeededSupplies({
        sales,
        enrichedCatalog,
        catalogItems,
        resolvedMaterials,
        orders,
        supplyRecords,
        lookbackDays: initialLookbackDays,
        horizonDays: initialHorizonDays,
        expandSmeltedToRaw,
        sourceMode,
        maxItems
      }),
    [
      sales,
      enrichedCatalog,
      catalogItems,
      resolvedMaterials,
      orders,
      supplyRecords,
      initialLookbackDays,
      initialHorizonDays,
      expandSmeltedToRaw,
      sourceMode,
      maxItems
    ]
  );

  useEffect(() => {
    const canvas = renderParchmentNoticeCanvas({
      items: neededData.items,
      openBountyItems: neededData.openBountyItems,
      hiddenCount: neededData.hiddenCount,
      totalUnits: neededData.totalUnits,
      totalEstGold: neededData.totalEstGold,
      sourceLabel: neededData.sourceLabel,
      showPrices,
      workerNote
    });
    canvasRef.current = canvas;
    setPreviewUrl(canvas.toDataURL('image/png'));
  }, [neededData, showPrices, workerNote]);

  const handleCopyImage = async () => {
    if (!canvasRef.current) return;
    const res = await copyParchmentCanvasToClipboard(canvasRef.current);
    if (res.ok) {
      setJustCopied(true);
      showToast('Parchment image copied to clipboard! Paste anywhere with Ctrl+V.');
      setTimeout(() => setJustCopied(false), 2500);
    } else {
      showToast(
        'Your browser blocked image clipboard copy — use Download PNG or right-click the image.',
        'error'
      );
    }
  };

  const handleDownload = async () => {
    if (!canvasRef.current) return;
    try {
      await downloadParchmentCanvas(canvasRef.current);
      showToast('Downloaded Skyforge parchment notice (.png)!');
    } catch {
      showToast('Could not download parchment image.', 'error');
    }
  };

  return (
    <Modal
      title="Jorrvaskr Forge Requisition"
      subtitle="Companions parchment notice of what The Skyforge needs most — paste into Discord or tavern boards."
      icon={<ScrollText className="w-4 h-4 text-amber-400" />}
      maxWidthClass="max-w-3xl"
      onClose={onClose}
    >
      <div className="p-4 sm:p-5 overflow-y-auto space-y-4">
        {/* Controls */}
        <div className="p-3 rounded-xl bg-zinc-950/85 border border-zinc-800 space-y-2.5 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex p-0.5 rounded-lg bg-zinc-900 border border-zinc-800 text-[11px]">
              {[
                { id: 'auto', label: 'Top Priority' },
                { id: 'forecast', label: 'Forecast Only' },
                { id: 'low_stock', label: 'Low Vault Stock' }
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    setSourceMode(opt.id);
                    setJustCopied(false);
                  }}
                  className={`px-2.5 py-1 rounded font-semibold cursor-pointer transition-colors ${
                    sourceMode === opt.id
                      ? 'bg-amber-500 text-zinc-950'
                      : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {sourceMode !== 'low_stock' && (
                <button
                  type="button"
                  onClick={() => {
                    setExpandSmeltedToRaw((prev) => !prev);
                    setJustCopied(false);
                  }}
                  className={`px-2 py-1 rounded-md border text-[11px] font-semibold flex items-center gap-1 cursor-pointer transition-colors ${
                    expandSmeltedToRaw
                      ? 'bg-amber-500/20 border-amber-500/50 text-amber-200'
                      : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  <Flame className="w-3 h-3" />
                  <span>{expandSmeltedToRaw ? 'Raw Ore & Fuel' : 'Ingots & Parts'}</span>
                </button>
              )}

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
            placeholder="Optional word from Jorrvaskr (e.g. Extra coin paid for Iron Ore & Poor Charcoal today!)"
            className="w-full px-3 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 focus:border-amber-500/60 text-xs text-zinc-100 focus:outline-none"
          />

          {showPrices && neededData.unpricedCount > 0 && (
            <div className="px-2.5 py-1.5 rounded-lg bg-amber-500/10 border border-amber-500/30 text-[11px] text-amber-200/90">
              {neededData.unpricedCount}{' '}
              {neededData.unpricedCount === 1 ? 'material has' : 'materials have'} a Buy Price of{' '}
              <strong>0g</strong> — set their Buy Price in <strong>Vault → Inventory Sheet</strong>{' '}
              to display your exact coin payouts instead of &ldquo;Ask at Forge&rdquo;.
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
          {justCopied
            ? 'Copied to clipboard — ready to paste (Ctrl+V) into Discord or chat!'
            : 'Click Copy Image to paste straight into Discord, or download as PNG.'}
        </span>

        <div className="flex items-center gap-2">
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
                <span>Copy Parchment to Clipboard</span>
              </>
            )}
          </button>
        </div>
      </div>
    </Modal>
  );
}
