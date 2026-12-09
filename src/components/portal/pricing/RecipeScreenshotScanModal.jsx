import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import {
  AlertTriangle,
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
  scanRecipeScreenshots
} from '../../../services/vaultScreenshotScanner';
import { createId } from '../../../utils/formatters';
import Modal from '../../common/Modal';

export default function RecipeScreenshotScanModal({ initialFiles = [], onClose }) {
  const {
    resolvedMaterials,
    materialMap,
    catalogItems,
    batchUpsertScannedRecipes
  } = useForgeLedgerContext();
  const { effectiveAdminUnlocked } = useForgeAuth();
  const { showToast } = useForgeToast();

  const envKeyExists = Boolean(getEnvGeminiApiKey());
  const [savedKey, setSavedKey] = useState(() => getStoredGeminiApiKey());
  const [keyInput, setKeyInput] = useState(() => getStoredGeminiApiKey());
  const [showKeyConfig, setShowKeyConfig] = useState(
    () => Boolean(effectiveAdminUnlocked) && !resolveGeminiApiKey()
  );

  const [images, setImages] = useState([]);
  const [isDragging, setIsDragging] = useState(false);
  const [isScanning, setIsScanning] = useState(false);
  const [scanError, setScanError] = useState('');
  const [scanMeta, setScanMeta] = useState(null);
  const [rows, setRows] = useState([]); // [{ rowId, name, recipe, unmatchedMaterials, confidence, checked, updateExistingId }]

  const fileInputRef = useRef(null);
  const imagesRef = useRef(images);
  imagesRef.current = images;

  const activeApiKey = savedKey || getEnvGeminiApiKey();

  const existingCatalogByLowerName = useMemo(() => {
    const map = {};
    catalogItems.forEach((c) => {
      const k = (c.name || '').trim().toLowerCase();
      if (k && !map[k]) map[k] = c;
    });
    return map;
  }, [catalogItems]);

  const appendImageFiles = useCallback((fileList) => {
    const validFiles = Array.from(fileList || []).filter(
      (f) => f && f.type && f.type.startsWith('image/')
    );
    if (validFiles.length === 0) return;

    const added = validFiles.map((file, idx) => ({
      id: createId(`rshot_${idx}`),
      file,
      previewUrl: URL.createObjectURL(file)
    }));

    setImages((prev) => [...prev, ...added]);
    setScanError('');
  }, []);

  useEffect(() => {
    if (Array.isArray(initialFiles) && initialFiles.length > 0) {
      appendImageFiles(initialFiles);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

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
      setScanError('Paste (Ctrl+V) or upload at least one recipe screenshot first.');
      return;
    }

    setIsScanning(true);
    setScanError('');
    try {
      const result = await scanRecipeScreenshots({
        files: images.map((i) => i.file),
        materials: resolvedMaterials,
        apiKey: activeApiKey
      });

      const nextRows = result.recipes.map((rec, idx) => {
        const existing = existingCatalogByLowerName[rec.name.toLowerCase()];
        return {
          rowId: createId(`rrow_${idx}`),
          name: rec.name,
          recipe: rec.recipe || [],
          unmatchedMaterials: rec.unmatchedMaterials || [],
          confidence: rec.confidence,
          checked: true,
          updateExistingId: existing ? existing.id : ''
        };
      });

      setRows(nextRows);
      setScanMeta({ model: result.model });

      if (nextRows.length === 0) {
        setScanError(
          'No crafting recipes were detected in the screenshot. Make sure both the item name and its required materials are visible.'
        );
      }
    } catch (err) {
      setScanError(err?.message || 'Failed to scan recipe screenshot.');
    } finally {
      setIsScanning(false);
    }
  };

  const handleNameChange = (rowId, nextName) => {
    const existing = existingCatalogByLowerName[nextName.trim().toLowerCase()];
    setRows((prev) =>
      prev.map((r) =>
        r.rowId === rowId
          ? { ...r, name: nextName, updateExistingId: existing ? existing.id : '' }
          : r
      )
    );
  };

  const handleStepMaterial = (rowId, materialId, delta) => {
    setRows((prev) =>
      prev.map((r) => {
        if (r.rowId !== rowId) return r;
        const list = r.recipe || [];
        const existing = list.find((m) => m.materialId === materialId);
        let next;
        if (existing) {
          next = list
            .map((m) => (m.materialId === materialId ? { ...m, qty: m.qty + delta } : m))
            .filter((m) => m.qty > 0);
        } else if (delta > 0) {
          next = [...list, { materialId, qty: delta }];
        } else {
          next = list;
        }
        return { ...r, recipe: next, checked: true };
      })
    );
  };

  const handleRemoveRow = (rowId) => {
    setRows((prev) => prev.filter((r) => r.rowId !== rowId));
  };

  const selectedRows = useMemo(
    () => rows.filter((r) => r.checked && r.name.trim()),
    [rows]
  );

  const handleSaveRecipes = () => {
    if (selectedRows.length === 0) return;
    const ok = batchUpsertScannedRecipes(selectedRows);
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
      title="Scan Recipes from Screenshot"
      subtitle="Reads only item names and required materials — paste (Ctrl+V) or upload screenshots."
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
                <span>Gemini API Key (Shared with Vault Scanner)</span>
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
                : 'Saved only in localStorage on this browser and shared between Vault & Recipe scanning.'}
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

        {/* Paste / Drag & Drop Zone */}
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
                  to paste a recipe screenshot, or drag &amp; drop images here
                </p>
                <p className="text-[11px] text-zinc-500">
                  Only the item name and required materials will be extracted — attach multiple
                  screenshots to batch-add several recipes at once.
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
                    className="relative rounded-lg overflow-hidden border border-zinc-700 bg-zinc-900 w-28 h-20 shrink-0"
                  >
                    <img
                      src={img.previewUrl}
                      alt={`Recipe screenshot ${idx + 1}`}
                      className="w-full h-full object-cover"
                    />
                    <span className="absolute bottom-1 left-1 px-1.5 py-0.5 rounded bg-black/75 text-[9px] font-bold text-zinc-200">
                      #{idx + 1}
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
                  <span>Add More</span>
                </button>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-zinc-800/80">
                <span className="text-[11px] text-zinc-400">
                  {images.length} {images.length === 1 ? 'screenshot' : 'screenshots'} ready • Press{' '}
                  <kbd className="px-1 rounded bg-zinc-900 border border-zinc-700 font-mono text-[10px]">
                    Ctrl+V
                  </kbd>{' '}
                  to paste another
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
                      <span>Reading Recipes...</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>{rows.length > 0 ? 'Re-Scan' : 'Scan Recipes'}</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Error Callout */}
        {scanError && (
          <div className="p-3 rounded-xl bg-red-950/40 border border-red-500/40 text-xs text-red-200 flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
            <span>{scanError}</span>
          </div>
        )}

        {/* Minimal Review List: ONLY Name + Materials Needed */}
        {rows.length > 0 && (
          <div className="rounded-xl border border-zinc-800/90 bg-zinc-950/60 overflow-hidden">
            <div className="px-3.5 py-2.5 bg-zinc-900/80 border-b border-zinc-800 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="text-xs font-serif font-bold text-amber-200">
                  Scanned Recipes ({rows.length})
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
                  onClick={() => setRows((prev) => prev.map((r) => ({ ...r, checked: true })))}
                  className="text-zinc-400 hover:text-amber-200 cursor-pointer"
                >
                  Select all
                </button>
                <span className="text-zinc-700">•</span>
                <button
                  type="button"
                  onClick={() => setRows((prev) => prev.map((r) => ({ ...r, checked: false })))}
                  className="text-zinc-400 hover:text-zinc-200 cursor-pointer"
                >
                  Unselect all
                </button>
              </div>
            </div>

            <div className="divide-y divide-zinc-800/70 max-h-80 overflow-y-auto">
              {rows.map((row) => (
                <div
                  key={row.rowId}
                  className={`p-3 space-y-2 transition-colors ${
                    row.checked ? 'bg-amber-500/[0.03]' : 'opacity-55'
                  }`}
                >
                  {/* Row Header: Checkbox + Editable Recipe Name + Existing Badge + Delete */}
                  <div className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={row.checked}
                      onChange={() =>
                        setRows((prev) =>
                          prev.map((r) =>
                            r.rowId === row.rowId ? { ...r, checked: !r.checked } : r
                          )
                        )
                      }
                      className="accent-amber-500 cursor-pointer shrink-0"
                    />
                    <input
                      type="text"
                      value={row.name}
                      onChange={(e) => handleNameChange(row.rowId, e.target.value)}
                      placeholder="Recipe item name..."
                      className="flex-1 min-w-0 px-2.5 py-1 rounded-lg bg-zinc-900 border border-zinc-800 focus:border-amber-500/60 text-xs font-serif font-bold text-zinc-100 focus:outline-none"
                    />
                    {row.updateExistingId && (
                      <button
                        type="button"
                        onClick={() =>
                          setRows((prev) =>
                            prev.map((r) =>
                              r.rowId === row.rowId ? { ...r, updateExistingId: '' } : r
                            )
                          )
                        }
                        title="Matches an existing catalog item — will update its materials. Click to add as a separate item instead."
                        className="px-2 py-0.5 rounded bg-sky-500/15 border border-sky-500/40 text-[10px] font-semibold text-sky-300 shrink-0 cursor-pointer hover:bg-sky-500/25"
                      >
                        Updates existing
                      </button>
                    )}
                    {row.confidence !== 'high' && (
                      <span
                        className={`px-1.5 py-0.5 rounded text-[9px] font-bold uppercase shrink-0 ${
                          row.confidence === 'low'
                            ? 'bg-red-500/15 border border-red-500/40 text-red-300'
                            : 'bg-amber-500/15 border border-amber-500/40 text-amber-300'
                        }`}
                      >
                        Check
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => handleRemoveRow(row.rowId)}
                      title="Remove recipe"
                      className="p-1 text-zinc-600 hover:text-red-400 cursor-pointer shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {/* Materials Needed Chips + Quick Add Material */}
                  <div className="pl-6 flex flex-wrap items-center gap-1.5">
                    {(row.recipe || []).map((req) => (
                      <span
                        key={req.materialId}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-zinc-900 border border-zinc-700 text-[11px] text-zinc-200"
                      >
                        <button
                          type="button"
                          onClick={() => handleStepMaterial(row.rowId, req.materialId, -1)}
                          className="px-0.5 text-zinc-400 hover:text-red-300 cursor-pointer"
                        >
                          −
                        </button>
                        <span className="font-bold text-amber-300 tabular-nums">{req.qty}×</span>
                        <span>{materialMap[req.materialId]?.name || req.materialId}</span>
                        <button
                          type="button"
                          onClick={() => handleStepMaterial(row.rowId, req.materialId, 1)}
                          className="px-0.5 text-zinc-400 hover:text-amber-200 cursor-pointer"
                        >
                          +
                        </button>
                      </span>
                    ))}

                    <select
                      value=""
                      onChange={(e) => {
                        if (!e.target.value) return;
                        handleStepMaterial(row.rowId, e.target.value, 1);
                      }}
                      className="px-2 py-0.5 rounded-md bg-zinc-900 border border-zinc-800 hover:border-amber-500/40 text-[11px] text-amber-300/90 focus:outline-none cursor-pointer"
                    >
                      <option value="">+ Material</option>
                      {resolvedMaterials.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  {row.unmatchedMaterials?.length > 0 && (
                    <div className="pl-6 text-[10px] text-amber-300/80">
                      Not in Vault:{' '}
                      {row.unmatchedMaterials
                        .map((u) => `${u.qty}× ${u.detectedName}`)
                        .join(', ')}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Footer */}
      <div className="px-4 sm:px-5 py-3.5 border-t border-zinc-800 bg-zinc-950/70 flex flex-wrap items-center justify-between gap-2 shrink-0">
        <span className="text-[11px] text-zinc-400">
          {selectedRows.length > 0
            ? `Ready to save ${selectedRows.length} ${
                selectedRows.length === 1 ? 'recipe' : 'recipes'
              } to your catalog.`
            : 'Paste or upload recipe screenshot(s) and click Scan Recipes.'}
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
            disabled={selectedRows.length === 0}
            onClick={handleSaveRecipes}
            className={`px-4 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors ${
              selectedRows.length > 0
                ? 'bg-emerald-500 hover:bg-emerald-400 text-zinc-950 cursor-pointer shadow-sm shadow-emerald-500/20'
                : 'bg-zinc-800 text-zinc-500 cursor-not-allowed'
            }`}
          >
            <Check className="w-3.5 h-3.5" />
            <span>
              Save Recipes{selectedRows.length > 0 ? ` (${selectedRows.length})` : ''}
            </span>
          </button>
        </div>
      </div>
    </Modal>
  );
}
