import React, { useState, useMemo } from 'react';
import { Bookmark, Check, Pencil, Plus, Save, X } from 'lucide-react';

function shortMatLabel(name = '') {
  return String(name || '')
    .replace(/\s+Metal\s+Ingot$/i, '')
    .replace(/\s+Ingot$/i, '')
    .replace(/^Refined\s+/i, '')
    .trim();
}

function isPresetModified(activePreset, currentMaterialId, currentTiers) {
  if (!activePreset) return false;
  if ((activePreset.defaultMaterialId || '') !== (currentMaterialId || '')) return true;
  const pt = Array.isArray(activePreset.tiers) ? activePreset.tiers : [];
  const ct = Array.isArray(currentTiers) ? currentTiers : [];
  if (pt.length !== ct.length) return true;
  return ct.some(
    (t, i) =>
      String(t.name || '') !== String(pt[i].name || '') ||
      Number(t.qty || 1) !== Number(pt[i].qty || 1) ||
      String(t.materialId || '') !== String(pt[i].materialId || '') ||
      Boolean(t.useCustomPrice) !== Boolean(pt[i].useCustomPrice) ||
      (Boolean(t.useCustomPrice) && Number(t.customPrice || 0) !== Number(pt[i].customPrice || 0))
  );
}

export default function UpgradePresetsBar({
  presets = [],
  activePresetId = '',
  currentMaterialId = '',
  currentTiers = [],
  materialMap = {},
  canEdit = false,
  onSelectPreset,
  onSaveNewPreset,
  onUpdatePreset,
  onRenamePreset,
  onDeletePreset
}) {
  const [showSaveForm, setShowSaveForm] = useState(false);
  const [presetName, setPresetName] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState('');
  const [renamingId, setRenamingId] = useState('');
  const [renameDraft, setRenameDraft] = useState('');

  const activePreset = useMemo(
    () => presets.find((p) => p.id === activePresetId) || null,
    [presets, activePresetId]
  );

  const hasChanges = useMemo(
    () => isPresetModified(activePreset, currentMaterialId, currentTiers),
    [activePreset, currentMaterialId, currentTiers]
  );

  const activeMatShort = shortMatLabel(materialMap[currentMaterialId]?.name || '');

  // If viewer can't edit and no presets exist yet, hide the bar cleanly
  if (!canEdit && presets.length === 0) return null;

  const handleSubmitSave = (e) => {
    e.preventDefault();
    const trimmed = presetName.trim();
    if (!trimmed) return;
    const saved = onSaveNewPreset?.(trimmed);
    if (saved) {
      setPresetName('');
      setShowSaveForm(false);
    }
  };

  return (
    <div className="p-3 rounded-xl bg-zinc-950/85 border border-zinc-800/90 space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.12em] text-amber-300/90">
          <Bookmark className="w-3.5 h-3.5 text-amber-400" />
          <span>
            Saved Upgrade Presets
            {presets.length > 0 ? ` (${presets.length})` : ''}
          </span>
        </div>

        {canEdit && (
          <div className="flex flex-wrap items-center gap-1.5">
            {activePreset && hasChanges && (
              <button
                type="button"
                onClick={() => onUpdatePreset?.(activePreset.id)}
                title={`Save current material & tiers back into "${activePreset.name}"`}
                className="px-2.5 py-1 rounded-lg bg-amber-500 hover:bg-amber-400 text-zinc-950 font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer transition-colors"
              >
                <Save className="w-3 h-3" />
                <span>Update &ldquo;{activePreset.name}&rdquo;</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                setShowSaveForm((prev) => !prev);
                setConfirmDeleteId('');
                if (!showSaveForm && !presetName && activeMatShort) {
                  setPresetName(`${activeMatShort} Weapons`);
                }
              }}
              className={`px-2.5 py-1 rounded-lg border text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors ${
                showSaveForm
                  ? 'bg-zinc-800 border-zinc-700 text-zinc-200'
                  : 'bg-amber-500/15 hover:bg-amber-500/25 border-amber-500/40 text-amber-200'
              }`}
            >
              {showSaveForm ? (
                <>
                  <X className="w-3 h-3" />
                  <span>Cancel</span>
                </>
              ) : (
                <>
                  <Plus className="w-3 h-3" />
                  <span>Save Preset</span>
                </>
              )}
            </button>
          </div>
        )}
      </div>

      {/* Inline Save-as-Preset Form */}
      {canEdit && showSaveForm && (
        <form
          onSubmit={handleSubmitSave}
          className="flex flex-wrap items-center gap-2 pt-2 border-t border-zinc-800/80"
        >
          <input
            type="text"
            autoFocus
            value={presetName}
            onChange={(e) => setPresetName(e.target.value)}
            placeholder="Preset name (e.g. Steel Weapons, Ebony Heavy, Bows)..."
            className="flex-1 min-w-[180px] px-3 py-1.5 rounded-lg bg-zinc-900 border border-amber-500/45 focus:border-amber-400 text-xs text-zinc-100 placeholder:text-zinc-500 focus:outline-none"
          />
          <button
            type="submit"
            disabled={!presetName.trim()}
            className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:opacity-40 text-zinc-950 font-bold text-xs inline-flex items-center gap-1 cursor-pointer disabled:cursor-not-allowed transition-colors"
          >
            <Check className="w-3.5 h-3.5" />
            <span>Save ({currentTiers.length} {currentTiers.length === 1 ? 'tier' : 'tiers'})</span>
          </button>
        </form>
      )}

      {/* Preset Quick-Switch Pills */}
      {presets.length === 0 ? (
        <p className="text-[11px] text-zinc-500">
          No presets saved yet — configure a material &amp; tier amounts, then click{' '}
          <strong className="text-zinc-300">Save Preset</strong> so you can switch weapon upgrade
          setups in 1 click.
        </p>
      ) : (
        <div className="flex flex-wrap items-center gap-1.5">
          {presets.map((preset) => {
            const isActive = preset.id === activePresetId;
            const matShort = shortMatLabel(materialMap[preset.defaultMaterialId]?.name || '');
            const tierCount = Array.isArray(preset.tiers) ? preset.tiers.length : 0;
            const isConfirmingDelete = confirmDeleteId === preset.id;
            const isRenaming = renamingId === preset.id;

            if (canEdit && isRenaming) {
              return (
                <form
                  key={preset.id}
                  onSubmit={(e) => {
                    e.preventDefault();
                    const trimmed = renameDraft.trim();
                    if (trimmed) {
                      onRenamePreset?.(preset.id, trimmed);
                    }
                    setRenamingId('');
                    setRenameDraft('');
                  }}
                  className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-lg border border-amber-400/70 bg-zinc-900"
                >
                  <input
                    type="text"
                    autoFocus
                    value={renameDraft}
                    onChange={(e) => setRenameDraft(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Escape') {
                        setRenamingId('');
                        setRenameDraft('');
                      }
                    }}
                    aria-label="Rename preset"
                    className="w-32 px-1.5 py-0.5 rounded bg-zinc-950 border border-zinc-800 focus:border-amber-500 text-xs font-semibold text-amber-100 focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={!renameDraft.trim()}
                    title="Save new name"
                    className="p-1 rounded bg-amber-500 hover:bg-amber-400 disabled:opacity-40 text-zinc-950 cursor-pointer"
                  >
                    <Check className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setRenamingId('');
                      setRenameDraft('');
                    }}
                    title="Cancel rename"
                    className="p-1 rounded text-zinc-400 hover:text-zinc-200 cursor-pointer"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </form>
              );
            }

            return (
              <div
                key={preset.id}
                className={`inline-flex items-center rounded-lg border transition-all ${
                  isActive
                    ? 'bg-amber-500/20 border-amber-400/70 text-amber-100 shadow-xs shadow-amber-500/15'
                    : 'bg-zinc-900/80 border-zinc-800 hover:border-zinc-700 text-zinc-300'
                }`}
              >
                <button
                  type="button"
                  onClick={() => {
                    setConfirmDeleteId('');
                    setRenamingId('');
                    onSelectPreset?.(preset);
                  }}
                  title={`Switch to ${preset.name}${matShort ? ` (${matShort}, ${tierCount} tiers)` : ''}`}
                  className="px-2.5 py-1 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <span>{preset.name}</span>
                  <span
                    className={`text-[10px] font-medium tabular-nums ${
                      isActive ? 'text-amber-300/90' : 'text-zinc-500'
                    }`}
                  >
                    {matShort ? `${matShort} • ` : ''}
                    {tierCount}T
                  </span>
                </button>

                {canEdit &&
                  (isConfirmingDelete ? (
                    <button
                      type="button"
                      onClick={() => {
                        setConfirmDeleteId('');
                        onDeletePreset?.(preset.id);
                      }}
                      onBlur={() => setConfirmDeleteId('')}
                      className="px-1.5 py-1 border-l border-red-500/40 bg-red-950/80 hover:bg-red-900/90 text-[10px] font-bold text-red-200 rounded-r-lg cursor-pointer"
                    >
                      Remove?
                    </button>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          setConfirmDeleteId('');
                          setShowSaveForm(false);
                          setRenamingId(preset.id);
                          setRenameDraft(preset.name);
                        }}
                        title={`Rename preset "${preset.name}"`}
                        className={`px-1 py-1 cursor-pointer transition-colors ${
                          isActive
                            ? 'text-amber-300/75 hover:text-amber-100'
                            : 'text-zinc-500 hover:text-amber-300'
                        }`}
                      >
                        <Pencil className="w-2.5 h-2.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(preset.id)}
                        title={`Delete preset "${preset.name}"`}
                        className={`pr-2 pl-0.5 py-1 cursor-pointer transition-colors ${
                          isActive
                            ? 'text-amber-300/70 hover:text-red-300'
                            : 'text-zinc-500 hover:text-red-300'
                        }`}
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </>
                  ))}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
