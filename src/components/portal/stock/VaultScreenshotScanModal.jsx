import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Camera,
  Check,
  ClipboardPaste,
  ExternalLink,
  KeyRound,
  Loader2,
  Plus,
  Sparkles,
  Trash2,
  Upload,
  X
} from 'lucide-react';
import { useForgeAuth, useForgeLedgerContext, useForgeToast } from '../../../context/ForgeContext';
import {
  getEnvGeminiApiKey,
  getStoredGeminiApiKey,
  saveStoredGeminiApiKey,
  resolveGeminiApiKey,
  scanVaultScreenshots
} from '../../../services/vaultScreenshotScanner';
import { createId } from '../../../utils/formatters';
import { inferDefaultMaterialCategory } from '../../../utils/dwemerScrap';
import Modal from '../../common/Modal';
import EditableNumberInput from '../../common/EditableNumberInput';

export default function VaultScreenshotScanModal({ initialFiles = [], onClose }) {
  const {
    resolvedMaterials,
    materialCategories,
    batchUpdateMaterialStock,
    addMaterial
  } = useForgeLedgerContext();
  const { effectiveAdminUnlocked } = useForgeAuth();
  const { showToast } = useForgeToast();

  const envKeyExists = Boolean(getEnvGeminiApiKey());
  const [savedKey, setSavedKey] = useState(() => getStoredGeminiApiKey());
  const [keyInput, setKeyInput] = useState(() => getStoredGeminiApiKey());
  const [showKeyConfig, setShowKeyConfig] = useState(
    () => Boolean(effectiveAdminUnlocked) && !resolveGeminiApiKey()
  );

  const [images, setImages] = useState([]); // [{ id, file, previewUrl, name }]
  const [applyMode, setApplyMode] = useState('set'); // 'set' | 'delta'
  const [isDragging, setIsDragging] = useState(false);
  const [isScanning, setIsScanning] = useState(false);
  const [scanError, setScanError] = useState('');
  const [scanMeta, setScanMeta] = useState(null); // { model, scannedImageCount }
  const [reviewRows, setReviewRows] = useState([]); // [{ rowId, matId, detectedName, qty, confidence, checked }]
  const [unmatchedRows, setUnmatchedRows] = useState([]); // [{ rowId, detectedName, qty, confidence }]

  const fileInputRef = useRef(null);
  const imagesRef = useRef(images);
  imagesRef.current = images;

  const activeApiKey = savedKey || getEnvGeminiApiKey();

  const materialById = useMemo(() => {
    const map = {};
    resolvedMaterials.forEach((m) => {
      map[m.id] = m;
    });
    return map;
  }, [resolvedMaterials]);

  const appendImageFiles = useCallback((fileList) => {
    const validFiles = Array.from(fileList || []).filter(
      (f) => f && f.type && f.type.startsWith('image/')
    );
    if (validFiles.length === 0) return;

    const added = validFiles.map((file, idx) => ({
      id: createId(`shot_${idx}`),
      file,
      previewUrl: URL.createObjectURL(file),
      name: file.name || `Screenshot ${new Date().toLocaleTimeString()}`
    }));

    setImages((prev) => [...prev, ...added]);
    setScanError('');
  }, []);

  // Load any initial files passed from Vault-level Ctrl+V paste
  useEffect(() => {
    if (Array.isArray(initialFiles) && initialFiles.length > 0) {
      appendImageFiles(initialFiles);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Revoke object URLs on unmount
  useEffect(() => {
    return () => {
      imagesRef.current.forEach((img) => {
        try {
          URL.revokeObjectURL(img.previewUrl);
        } catch {
          // ignore
        }
      });
    };
  }, []);

  // Global Ctrl+V clipboard image paste while modal is open
  useEffect(() => {
    const handlePaste = (e) => {
      const items = Array.from(e.clipboardData?.items || []);
      const imageFiles = items
        .filter((item) => item.kind === 'file' && item.type.startsWith('image/'))
        .map((item) => item.getAsFile())
        .filter(Boolean);

      if (imageFiles.length > 0) {
        e.preventDefault();
        appendImageFiles(imageFiles);
        showToast(
          `Pasted ${imageFiles.length} ${imageFiles.length === 1 ? 'screenshot' : 'screenshots'}!`
        );
      }
    };

    window.addEventListener('paste', handlePaste);
    return () => window.removeEventListener('paste', handlePaste);
  }, [appendImageFiles, showToast]);

  const handleRemoveImage = (imgId) => {
    setImages((prev) => {
      const target = prev.find((i) => i.id === imgId);
      if (target) {
        try {
          URL.revokeObjectURL(target.previewUrl);
        } catch {
          // ignore
        }
      }
      return prev.filter((i) => i.id !== imgId);
    });
  };

  const handleSaveApiKey = (e) => {
    e.preventDefault();
    if (!effectiveAdminUnlocked) return;
    const clean = keyInput.trim();
    saveStoredGeminiApiKey(clean);
    setSavedKey(clean);
    setScanError('');
    if (clean) {
      setShowKeyConfig(false);
      showToast('Gemini API key saved on this device.');
    } else {
      showToast('Cleared saved Gemini API key.');
    }
  };

  const handleRunScan = async () => {
    if (!activeApiKey) {
      if (effectiveAdminUnlocked) {
        setShowKeyConfig(true);
        setScanError('Add your Gemini API key above before scanning.');
      } else {
        setScanError('Screenshot scanning is not configured yet — ask a Master Admin to set the Gemini API key.');
      }
      return;
    }
    if (images.length === 0) {
      setScanError('Paste (Ctrl+V) or upload at least one screenshot first.');
      return;
    }

    setIsScanning(true);
    setScanError('');
    try {
      const result = await scanVaultScreenshots({
        files: images.map((i) => i.file),
        materials: resolvedMaterials,
        apiKey: activeApiKey
      });

      const nextReview = result.matched.map((item, idx) => {
        const mat = materialById[item.matId];
        const currentStock = Number(mat?.stock) || 0;
        const changesValue = applyMode === 'delta' ? item.qty > 0 : item.qty !== currentStock;
        return {
          rowId: createId(`scan_${idx}`),
          matId: item.matId,
          detectedName: item.detectedName,
          qty: item.qty,
          confidence: item.confidence,
          checked: changesValue
        };
      });

      const nextUnmatched = result.unmatched.map((item, idx) => ({
        rowId: createId(`unm_${idx}`),
        detectedName: item.detectedName,
        qty: item.qty,
        confidence: item.confidence
      }));

      setReviewRows(nextReview);
      setUnmatchedRows(nextUnmatched);
      setScanMeta({ model: result.model, scannedImageCount: images.length });

      if (nextReview.length === 0 && nextUnmatched.length === 0) {
        setScanError(
          'No crafting materials were detected in the screenshot. Try a clearer crop of your inventory list.'
        );
      }
    } catch (err) {
      setScanError(err?.message || 'Failed to scan screenshot.');
    } finally {
      setIsScanning(false);
    }
  };

  const handleToggleRow = (rowId) => {
    setReviewRows((prev) =>
      prev.map((r) => (r.rowId === rowId ? { ...r, checked: !r.checked } : r))
    );
  };

  const handleUpdateRowQty = (rowId, nextQty) => {
    setReviewRows((prev) =>
      prev.map((r) => (r.rowId === rowId ? { ...r, qty: nextQty, checked: true } : r))
    );
  };

  const handleReassignRowMat = (rowId, nextMatId) => {
    setReviewRows((prev) =>
      prev.map((r) => (r.rowId === rowId ? { ...r, matId: nextMatId, checked: true } : r))
    );
  };

  const handleRemoveReviewRow = (rowId) => {
    setReviewRows((prev) => prev.filter((r) => r.rowId !== rowId));
  };

  const handleMapUnmatched = (unmRow, targetMatId) => {
    if (!targetMatId) return;
    setUnmatchedRows((prev) => prev.filter((u) => u.rowId !== unmRow.rowId));
    setReviewRows((prev) => {
      const existing = prev.find((r) => r.matId === targetMatId);
      if (existing) {
        return prev.map((r) =>
          r.matId === targetMatId ? { ...r, qty: unmRow.qty, checked: true } : r
        );
      }
      return [
        ...prev,
        {
          rowId: createId('mapped'),
          matId: targetMatId,
          detectedName: unmRow.detectedName,
          qty: unmRow.qty,
          confidence: unmRow.confidence,
          checked: true
        }
      ];
    });
  };

  const handleAddUnmatchedToVault = (unmRow) => {
    const ok = addMaterial({
      name: unmRow.detectedName,
      category: inferDefaultMaterialCategory(unmRow.detectedName, materialCategories),
      buyPrice: 0,
      stock: unmRow.qty
    });
    if (ok) {
      setUnmatchedRows((prev) => prev.filter((u) => u.rowId !== unmRow.rowId));
    }
  };

  const selectedUpdates = useMemo(() => {
    return reviewRows
      .filter((r) => r.checked && r.matId && materialById[r.matId])
      .map((r) => {
        const mat = materialById[r.matId];
        return {
          matId: mat.id,
          name: mat.name,
          mode: applyMode,
          amount: Math.max(0, Math.floor(Number(r.qty) || 0))
        };
      });
  }, [reviewRows, materialById, applyMode]);

  const handleApplyToVault = () => {
    if (selectedUpdates.length === 0) return;
    const ok = batchUpdateMaterialStock(selectedUpdates);
    if (ok) onClose();
  };

  const headerRight = effectiveAdminUnlocked ? (
    <button
      type="button"
      onClick={() => setShowKeyConfig((prev) => !prev)}
      className={`px-2.5 py-1 rounded-lg border text-[11px] font-semibold flex items-center gap-1.5 cursor-pointer transition-colors ${
        activeApiKey
          ? 'bg-zinc-900 hover:bg-zinc-800 border-zinc-700 text-emerald-300'
          : 'bg-amber-500/15 border-amber-500/50 text-amber-200'
      }`}
    >
      <KeyRound className="w-3 h-3" />
      <span>{activeApiKey ? (savedKey ? 'API Key Saved' : 'Env Key Ready') : 'Set API Key'}</span>
    </button>
  ) : null;

  return (
    <Modal
      title="Scan Screenshot to Vault"
      subtitle="Paste (Ctrl+V) or upload inventory screenshots — review detected counts before applying."
      icon={<Camera className="w-4 h-4 text-amber-400" />}
      maxWidthClass="max-w-3xl"
      headerRight={headerRight}
      onClose={onClose}
    >
      <div className="p-4 sm:p-5 overflow-y-auto space-y-4 flex-1 text-xs">
        {/* Gemini API Key Configuration Strip (Admins Only) */}
        {effectiveAdminUnlocked && showKeyConfig && (
          <form
            onSubmit={handleSaveApiKey}
            className="p-3.5 rounded-xl bg-zinc-950/90 border border-amber-500/35 space-y-2.5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="font-semibold text-amber-200 flex items-center gap-1.5">
                <KeyRound className="w-3.5 h-3.5 text-amber-400" />
                <span>Gemini API Key (Stored Only in Your Browser)</span>
              </div>
              <a
                href="https://aistudio.google.com/apikey"
                target="_blank"
                rel="noopener noreferrer"
                className="text-[11px] text-amber-300 hover:text-amber-200 underline inline-flex items-center gap-1"
              >
                <span>Get a free Gemini key</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
            <p className="text-[11px] text-zinc-400">
              {envKeyExists
                ? 'A deployment key (VITE_GEMINI_API_KEY) is already configured. You can optionally override it locally below.'
                : 'Your key is saved only in localStorage on this browser and sent directly to Google Gemini to read your screenshots.'}
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="password"
                value={keyInput}
                onChange={(e) => setKeyInput(e.target.value)}
                placeholder="Paste AIza... Gemini API key"
                className="flex-1 min-w-[200px] px-3 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 focus:border-amber-500/60 text-xs text-zinc-100 focus:outline-none font-mono"
              />
              <button
                type="submit"
                className="px-3.5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-zinc-950 font-bold text-xs cursor-pointer"
              >
                Save Key
              </button>
              {savedKey && (
                <button
                  type="button"
                  onClick={() => {
                    saveStoredGeminiApiKey('');
                    setSavedKey('');
                    setKeyInput('');
                    showToast('Cleared saved Gemini API key.');
                  }}
                  className="px-2.5 py-1.5 rounded-lg bg-zinc-900 hover:bg-red-950/70 border border-zinc-800 text-zinc-400 hover:text-red-300 text-xs cursor-pointer"
                >
                  Clear
                </button>
              )}
            </div>
          </form>
        )}

        {/* Mode Toggle + Upload / Paste Dropzone */}
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex p-0.5 rounded-lg bg-zinc-950 border border-zinc-800 text-[11px]">
              <button
                type="button"
                onClick={() => setApplyMode('set')}
                className={`px-3 py-1 rounded font-semibold cursor-pointer transition-colors ${
                  applyMode === 'set'
                    ? 'bg-amber-500 text-zinc-950'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                Set Exact Stock
              </button>
              <button
                type="button"
                onClick={() => setApplyMode('delta')}
                className={`px-3 py-1 rounded font-semibold cursor-pointer transition-colors ${
                  applyMode === 'delta'
                    ? 'bg-emerald-500 text-zinc-950'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                Add to Stock (+)
              </button>
            </div>

            <span className="text-[11px] text-zinc-400">
              {applyMode === 'set'
                ? 'Replaces Vault stock with the counts read from your chest.'
                : 'Adds scanned counts onto your current Vault stock (great for hauls).'}
            </span>
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            multiple
            onChange={(e) => {
              appendImageFiles(e.target.files);
              e.target.value = '';
            }}
            className="hidden"
          />

          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsDragging(false);
              appendImageFiles(e.dataTransfer?.files);
            }}
            className={`rounded-xl border-2 border-dashed p-4 transition-colors ${
              isDragging
                ? 'border-amber-400 bg-amber-500/10'
                : 'border-zinc-800 bg-zinc-950/60 hover:border-zinc-700'
            }`}
          >
            {images.length === 0 ? (
              <div className="py-5 text-center space-y-2.5">
                <div className="inline-flex items-center justify-center w-10 h-10 rounded-xl bg-amber-500/15 border border-amber-500/35 text-amber-300">
                  <ClipboardPaste className="w-5 h-5" />
                </div>
                <div className="space-y-0.5">
                  <p className="text-xs font-semibold text-zinc-100">
                    Press{' '}
                    <kbd className="px-1.5 py-0.5 rounded bg-zinc-900 border border-zinc-700 font-mono text-[11px] text-amber-200">
                      Ctrl+V
                    </kbd>{' '}
                    to paste a screenshot, or drag &amp; drop images here
                  </p>
                  <p className="text-[11px] text-zinc-500">
                    Tip: You can attach multiple scrolled pages of your chest at once — overlapping
                    rows are automatically deduplicated.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="px-3.5 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-xs font-semibold text-zinc-200 inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5 text-amber-400" />
                  <span>Choose Screenshot Files</span>
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center gap-2.5">
                  {images.map((img, idx) => (
                    <div
                      key={img.id}
                      className="relative group rounded-lg overflow-hidden border border-zinc-700 bg-zinc-900 w-28 h-20 shrink-0"
                    >
                      <img
                        src={img.previewUrl}
                        alt={`Screenshot ${idx + 1}`}
                        className="w-full h-full object-cover"
                      />
                      <span className="absolute bottom-1 left-1 px-1.5 py-0.5 rounded bg-black/75 text-[9px] font-bold text-zinc-200">
                        Page {idx + 1}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleRemoveImage(img.id)}
                        title="Remove screenshot"
                        className="absolute top-1 right-1 p-0.5 rounded bg-black/80 text-zinc-300 hover:text-red-300 cursor-pointer"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  ))}

                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="w-28 h-20 rounded-lg border border-dashed border-zinc-700 hover:border-amber-500/50 bg-zinc-900/60 hover:bg-zinc-900 text-zinc-400 hover:text-amber-200 flex flex-col items-center justify-center gap-1 text-[11px] font-semibold cursor-pointer transition-colors"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Add Page</span>
                  </button>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-zinc-800/80">
                  <span className="text-[11px] text-zinc-400">
                    {images.length} {images.length === 1 ? 'screenshot' : 'screenshots'} attached •
                    Press <kbd className="px-1 rounded bg-zinc-900 border border-zinc-700 font-mono text-[10px]">Ctrl+V</kbd> to add another page
                  </span>

                  <button
                    type="button"
                    disabled={isScanning}
                    onClick={handleRunScan}
                    className={`px-4 py-2 rounded-lg font-bold text-xs flex items-center gap-1.5 transition-colors ${
                      isScanning
                        ? 'bg-amber-500/60 text-zinc-950 cursor-wait'
                        : 'bg-amber-500 hover:bg-amber-400 text-zinc-950 cursor-pointer shadow-sm shadow-amber-500/20'
                    }`}
                  >
                    {isScanning ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        <span>Reading Materials...</span>
                      </>
                    ) : (
                      <>
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>
                          {reviewRows.length > 0 ? 'Re-Scan Screenshots' : 'Scan Screenshots'}
                        </span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Error Callout */}
        {scanError && (
          <div className="p-3 rounded-xl bg-red-950/40 border border-red-500/40 text-xs text-red-200 flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
            <span>{scanError}</span>
          </div>
        )}

        {/* Review & Confirm Detected Diff Table */}
        {reviewRows.length > 0 && (
          <div className="rounded-xl border border-zinc-800/90 bg-zinc-950/60 overflow-hidden">
            <div className="px-3.5 py-2.5 bg-zinc-900/80 border-b border-zinc-800 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="text-xs font-serif font-bold text-amber-200">
                  Detected Vault Materials ({reviewRows.length})
                </span>
                {scanMeta?.model && (
                  <span className="px-1.5 py-0.5 rounded bg-zinc-950 border border-zinc-800 text-[10px] text-zinc-500">
                    {scanMeta.model}
                  </span>
                )}
              </div>

              <div className="flex items-center gap-2 text-[11px]">
                <button
                  type="button"
                  onClick={() =>
                    setReviewRows((prev) => prev.map((r) => ({ ...r, checked: true })))
                  }
                  className="text-zinc-400 hover:text-amber-200 cursor-pointer"
                >
                  Select all
                </button>
                <span className="text-zinc-700">•</span>
                <button
                  type="button"
                  onClick={() =>
                    setReviewRows((prev) => prev.map((r) => ({ ...r, checked: false })))
                  }
                  className="text-zinc-400 hover:text-zinc-200 cursor-pointer"
                >
                  Unselect all
                </button>
              </div>
            </div>

            <div className="divide-y divide-zinc-800/70 max-h-72 overflow-y-auto">
              {reviewRows.map((row) => {
                const mat = materialById[row.matId];
                const curStock = Number(mat?.stock) || 0;
                const scannedQty = Math.max(0, Math.floor(Number(row.qty) || 0));
                const nextStock = applyMode === 'delta' ? curStock + scannedQty : scannedQty;
                const diff = nextStock - curStock;
                const nameDiffers =
                  mat &&
                  row.detectedName &&
                  row.detectedName.toLowerCase() !== mat.name.toLowerCase();

                return (
                  <div
                    key={row.rowId}
                    className={`px-3.5 py-2 flex flex-wrap items-center justify-between gap-2 transition-colors ${
                      row.checked ? 'bg-amber-500/[0.04]' : 'opacity-60'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0 flex-1">
                      <input
                        type="checkbox"
                        checked={row.checked}
                        onChange={() => handleToggleRow(row.rowId)}
                        className="accent-amber-500 cursor-pointer shrink-0"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <select
                            value={row.matId}
                            onChange={(e) => handleReassignRowMat(row.rowId, e.target.value)}
                            className="bg-zinc-900 border border-zinc-800 hover:border-zinc-700 rounded px-2 py-0.5 text-xs font-semibold text-zinc-100 focus:outline-none focus:border-amber-500/60 max-w-[210px]"
                          >
                            {resolvedMaterials.map((m) => (
                              <option key={m.id} value={m.id}>
                                {m.name}
                              </option>
                            ))}
                          </select>
                          {row.confidence !== 'high' && (
                            <span
                              title="Double-check this read against your screenshot"
                              className={`px-1.5 py-0.5 rounded text-[9px] font-bold uppercase ${
                                row.confidence === 'low'
                                  ? 'bg-red-500/15 border border-red-500/40 text-red-300'
                                  : 'bg-amber-500/15 border border-amber-500/40 text-amber-300'
                              }`}
                            >
                              {row.confidence === 'low' ? 'Check' : 'Verify'}
                            </span>
                          )}
                        </div>
                        {nameDiffers && (
                          <div className="text-[10px] text-zinc-500 mt-0.5 truncate">
                            Read as: &ldquo;{row.detectedName}&rdquo;
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0 tabular-nums">
                      <div className="flex items-center gap-1">
                        <span className="text-[10px] text-zinc-500">
                          {applyMode === 'delta' ? 'Add' : 'Qty'}
                        </span>
                        <EditableNumberInput
                          value={scannedQty}
                          min={0}
                          commitOnChange
                          onCommit={(val) => handleUpdateRowQty(row.rowId, val)}
                          className="w-16 py-1 px-1.5 rounded bg-zinc-900 border border-zinc-700 focus:border-amber-500 text-center text-xs font-bold text-amber-200 focus:outline-none"
                        />
                      </div>

                      <div className="min-w-[110px] text-right text-[11px] flex items-center justify-end gap-1">
                        <span className="text-zinc-500">{curStock}</span>
                        <ArrowRight className="w-3 h-3 text-zinc-600" />
                        <span className="font-bold text-zinc-100">{nextStock}</span>
                        <span
                          className={`text-[10px] font-semibold ${
                            diff > 0
                              ? 'text-emerald-400'
                              : diff < 0
                              ? 'text-rose-400'
                              : 'text-zinc-600'
                          }`}
                        >
                          ({diff > 0 ? `+${diff}` : diff === 0 ? 'same' : diff})
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleRemoveReviewRow(row.rowId)}
                        title="Ignore row"
                        className="p-1 text-zinc-600 hover:text-red-400 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Unmatched Items Detected in Screenshot */}
        {unmatchedRows.length > 0 && (
          <div className="rounded-xl border border-zinc-800/80 bg-zinc-950/50 p-3.5 space-y-2">
            <div className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
              Unmatched Items Read ({unmatchedRows.length}) — Map or Ignore
            </div>
            <div className="space-y-1.5">
              {unmatchedRows.map((u) => (
                <div
                  key={u.rowId}
                  className="flex flex-wrap items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-zinc-900/70 border border-zinc-800/80 text-xs"
                >
                  <span className="text-zinc-200 font-medium">
                    <strong className="text-amber-300 tabular-nums">{u.qty}×</strong>{' '}
                    {u.detectedName}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <select
                      value=""
                      onChange={(e) => handleMapUnmatched(u, e.target.value)}
                      className="px-2 py-1 rounded bg-zinc-950 border border-zinc-700 text-[11px] text-zinc-300 focus:outline-none"
                    >
                      <option value="">Map to Vault item...</option>
                      {resolvedMaterials.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.name}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() => handleAddUnmatchedToVault(u)}
                      className="px-2 py-1 rounded bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/40 text-emerald-200 text-[11px] font-semibold cursor-pointer"
                    >
                      + New Resource
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setUnmatchedRows((prev) => prev.filter((x) => x.rowId !== u.rowId))
                      }
                      title="Dismiss"
                      className="p-1 text-zinc-500 hover:text-zinc-200 cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Modal Footer */}
      <div className="px-4 sm:px-5 py-3.5 border-t border-zinc-800 bg-zinc-950/70 flex flex-wrap items-center justify-between gap-2 shrink-0">
        <span className="text-[11px] text-zinc-400">
          {selectedUpdates.length > 0
            ? `Ready to ${applyMode === 'delta' ? 'add to' : 'update'} ${selectedUpdates.length} ${
                selectedUpdates.length === 1 ? 'material' : 'materials'
              } in Vault.`
            : 'Attach a screenshot and click Scan Screenshots to preview Vault changes.'}
        </span>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-2 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-xs text-zinc-400 hover:text-zinc-200 cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={selectedUpdates.length === 0}
            onClick={handleApplyToVault}
            className={`px-4 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors ${
              selectedUpdates.length > 0
                ? 'bg-emerald-500 hover:bg-emerald-400 text-zinc-950 cursor-pointer shadow-sm shadow-emerald-500/20'
                : 'bg-zinc-800 text-zinc-500 cursor-not-allowed'
            }`}
          >
            <Check className="w-3.5 h-3.5" />
            <span>
              Apply to Vault{selectedUpdates.length > 0 ? ` (${selectedUpdates.length})` : ''}
            </span>
          </button>
        </div>
      </div>
    </Modal>
  );
}
