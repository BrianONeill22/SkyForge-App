import { useCallback } from 'react';
import { cloneDefaultWeaponUpgrades } from '../../utils/sanitizers';

const MAX_UPGRADE_TIERS = 25;
const MAX_UPGRADE_PRESETS = 50;

function makeTierId(index) {
  return `upg_tier_${Date.now()}_${index}_${Math.random().toString(36).slice(2, 6)}`;
}

function makePresetId() {
  return `upg_preset_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
}

function cloneTiersForSnapshot(tiers = []) {
  return (Array.isArray(tiers) ? tiers : []).map((t, idx) => ({
    id: makeTierId(idx),
    name: String(t.name || `Tier ${idx + 1}`),
    qty: Math.max(1, Math.floor(Number(t.qty) || 1)),
    materialId: String(t.materialId || ''),
    customPrice: Math.max(0, Math.round(Number(t.customPrice) || 0)),
    useCustomPrice: Boolean(t.useCustomPrice)
  }));
}

function createTier(index, { name = '', qty = null } = {}) {
  return {
    id: makeTierId(index),
    name: name ? String(name) : `Tier ${index + 1}`,
    qty: Math.max(1, Math.floor(Number(qty ?? index + 1) || 1)),
    materialId: '',
    customPrice: 0,
    useCustomPrice: false
  };
}

export function useWeaponUpgradeActions({ setWeaponUpgrades, showToast }) {
  const setWeaponUpgradeDefaultMaterial = useCallback(
    (materialId) => {
      if (!materialId) return;
      setWeaponUpgrades((prev) => ({
        ...prev,
        defaultMaterialId: String(materialId)
      }));
    },
    [setWeaponUpgrades]
  );

  const setWeaponUpgradeTierCount = useCallback(
    (rawCount, presetNames = null) => {
      const count = Math.max(0, Math.min(MAX_UPGRADE_TIERS, Math.floor(Number(rawCount) || 0)));
      setWeaponUpgrades((prev) => {
        const existingTiers = Array.isArray(prev?.tiers) ? prev.tiers : [];
        let nextTiers;

        if (count < existingTiers.length) {
          nextTiers = existingTiers.slice(0, count);
        } else if (count > existingTiers.length) {
          nextTiers = [...existingTiers];
          for (let i = existingTiers.length; i < count; i += 1) {
            const prevQty = nextTiers[i - 1]?.qty || 0;
            const suggestedName =
              Array.isArray(presetNames) && presetNames[i] ? presetNames[i] : `Tier ${i + 1}`;
            nextTiers.push(createTier(i, { name: suggestedName, qty: Math.max(1, prevQty + 1) }));
          }
        } else if (Array.isArray(presetNames)) {
          nextTiers = existingTiers.map((t, i) => ({
            ...t,
            name: presetNames[i] || t.name
          }));
        } else {
          return prev;
        }

        return {
          ...prev,
          tiers: nextTiers
        };
      });
    },
    [setWeaponUpgrades]
  );

  const applyWeaponUpgradePreset = useCallback(
    (presetNames) => {
      if (!Array.isArray(presetNames) || presetNames.length === 0) return;
      setWeaponUpgrades((prev) => {
        const existing = Array.isArray(prev?.tiers) ? prev.tiers : [];
        const nextTiers = presetNames.slice(0, MAX_UPGRADE_TIERS).map((name, idx) => {
          const cur = existing[idx];
          if (cur) {
            return { ...cur, name };
          }
          return createTier(idx, { name, qty: idx + 1 });
        });
        return {
          ...prev,
          tiers: nextTiers
        };
      });
    },
    [setWeaponUpgrades]
  );

  const addWeaponUpgradeTier = useCallback(
    (customName = '') => {
      setWeaponUpgrades((prev) => {
        const existingTiers = Array.isArray(prev?.tiers) ? prev.tiers : [];
        if (existingTiers.length >= MAX_UPGRADE_TIERS) {
          showToast(`Maximum of ${MAX_UPGRADE_TIERS} upgrade tiers reached.`, 'error');
          return prev;
        }
        const prevQty = existingTiers[existingTiers.length - 1]?.qty || 0;
        const nextTier = createTier(existingTiers.length, {
          name: customName,
          qty: Math.max(1, prevQty + 1)
        });
        return {
          ...prev,
          tiers: [...existingTiers, nextTier]
        };
      });
    },
    [setWeaponUpgrades, showToast]
  );

  const removeWeaponUpgradeTier = useCallback(
    (tierId) => {
      if (!tierId) return;
      setWeaponUpgrades((prev) => {
        const existingTiers = Array.isArray(prev?.tiers) ? prev.tiers : [];
        return {
          ...prev,
          tiers: existingTiers.filter((t) => t.id !== tierId)
        };
      });
    },
    [setWeaponUpgrades]
  );

  const renameWeaponUpgradeTier = useCallback(
    (tierId, nextName) => {
      if (!tierId) return;
      setWeaponUpgrades((prev) => {
        const existingTiers = Array.isArray(prev?.tiers) ? prev.tiers : [];
        return {
          ...prev,
          tiers: existingTiers.map((t) => (t.id === tierId ? { ...t, name: String(nextName) } : t))
        };
      });
    },
    [setWeaponUpgrades]
  );

  const setWeaponUpgradeTierQty = useCallback(
    (tierId, rawQty) => {
      if (!tierId) return;
      const qty = Math.max(1, Math.min(99999, Math.floor(Number(rawQty) || 1)));
      setWeaponUpgrades((prev) => {
        const existingTiers = Array.isArray(prev?.tiers) ? prev.tiers : [];
        return {
          ...prev,
          tiers: existingTiers.map((t) => (t.id === tierId ? { ...t, qty } : t))
        };
      });
    },
    [setWeaponUpgrades]
  );

  const stepWeaponUpgradeTierQty = useCallback(
    (tierId, delta) => {
      if (!tierId) return;
      const step = Math.trunc(Number(delta) || 0);
      if (step === 0) return;
      setWeaponUpgrades((prev) => {
        const existingTiers = Array.isArray(prev?.tiers) ? prev.tiers : [];
        return {
          ...prev,
          tiers: existingTiers.map((t) => {
            if (t.id !== tierId) return t;
            const nextQty = Math.max(1, Math.min(99999, (Number(t.qty) || 1) + step));
            return { ...t, qty: nextQty };
          })
        };
      });
    },
    [setWeaponUpgrades]
  );

  const setWeaponUpgradeTierMaterial = useCallback(
    (tierId, materialId) => {
      if (!tierId) return;
      const cleanId = String(materialId || '').trim();
      setWeaponUpgrades((prev) => {
        const existingTiers = Array.isArray(prev?.tiers) ? prev.tiers : [];
        return {
          ...prev,
          tiers: existingTiers.map((t) =>
            t.id === tierId ? { ...t, materialId: cleanId } : t
          )
        };
      });
    },
    [setWeaponUpgrades]
  );

  const setWeaponUpgradeTierManualPrice = useCallback(
    (tierId, rawPrice) => {
      if (!tierId) return;
      const val = Math.max(0, Math.round(Number(rawPrice) || 0));
      setWeaponUpgrades((prev) => {
        const existingTiers = Array.isArray(prev?.tiers) ? prev.tiers : [];
        return {
          ...prev,
          tiers: existingTiers.map((t) =>
            t.id === tierId ? { ...t, customPrice: val, useCustomPrice: true } : t
          )
        };
      });
    },
    [setWeaponUpgrades]
  );

  const resetWeaponUpgradeTierAutoPrice = useCallback(
    (tierId) => {
      if (!tierId) return;
      setWeaponUpgrades((prev) => {
        const existingTiers = Array.isArray(prev?.tiers) ? prev.tiers : [];
        return {
          ...prev,
          tiers: existingTiers.map((t) =>
            t.id === tierId ? { ...t, useCustomPrice: false } : t
          )
        };
      });
      showToast('Reset tier price back to auto-calculated margin.');
    },
    [setWeaponUpgrades, showToast]
  );

  const resetWeaponUpgradesToDefault = useCallback(() => {
    setWeaponUpgrades((prev) => ({
      ...cloneDefaultWeaponUpgrades(),
      presets: Array.isArray(prev?.presets) ? prev.presets : []
    }));
    showToast('Reset active upgrade tiers to defaults (saved presets kept).');
  }, [setWeaponUpgrades, showToast]);

  const saveWeaponUpgradePreset = useCallback(
    (rawName, options = {}) => {
      const name = String(rawName || '').trim();
      if (!name) {
        showToast('Enter a name for this upgrade preset first.', 'error');
        return null;
      }

      let createdId = null;
      let hitLimit = false;

      setWeaponUpgrades((prev) => {
        const existingPresets = Array.isArray(prev?.presets) ? prev.presets : [];
        if (existingPresets.length >= MAX_UPGRADE_PRESETS) {
          hitLimit = true;
          return prev;
        }
        const presetId = makePresetId();
        createdId = presetId;
        const materialId =
          typeof options.defaultMaterialId === 'string' && options.defaultMaterialId.trim()
            ? options.defaultMaterialId.trim()
            : prev?.defaultMaterialId || 'mat_iron_ingot';
        const sourceTiers = Array.isArray(options.tiers)
          ? options.tiers
          : Array.isArray(prev?.tiers)
          ? prev.tiers
          : [];

        const newPreset = {
          id: presetId,
          name,
          defaultMaterialId: materialId,
          tiers: cloneTiersForSnapshot(sourceTiers)
        };

        return {
          ...prev,
          defaultMaterialId: materialId,
          activePresetId: presetId,
          presets: [...existingPresets, newPreset]
        };
      });

      if (hitLimit) {
        showToast(`Maximum of ${MAX_UPGRADE_PRESETS} upgrade presets reached.`, 'error');
        return null;
      }

      showToast(`Saved upgrade preset "${name}"!`);
      return createdId;
    },
    [setWeaponUpgrades, showToast]
  );

  const updateWeaponUpgradePreset = useCallback(
    (presetId, options = {}) => {
      if (!presetId) return false;
      let updatedName = '';
      setWeaponUpgrades((prev) => {
        const existingPresets = Array.isArray(prev?.presets) ? prev.presets : [];
        const target = existingPresets.find((p) => p.id === presetId);
        if (!target) return prev;
        updatedName =
          typeof options.name === 'string' && options.name.trim()
            ? options.name.trim()
            : target.name;
        const materialId =
          typeof options.defaultMaterialId === 'string' && options.defaultMaterialId.trim()
            ? options.defaultMaterialId.trim()
            : prev?.defaultMaterialId || target.defaultMaterialId;
        const sourceTiers = Array.isArray(options.tiers)
          ? options.tiers
          : Array.isArray(prev?.tiers)
          ? prev.tiers
          : target.tiers;

        return {
          ...prev,
          defaultMaterialId: materialId,
          activePresetId: presetId,
          presets: existingPresets.map((p) =>
            p.id === presetId
              ? {
                  ...p,
                  name: updatedName,
                  defaultMaterialId: materialId,
                  tiers: cloneTiersForSnapshot(sourceTiers)
                }
              : p
          )
        };
      });
      if (updatedName) {
        showToast(`Updated preset "${updatedName}"!`);
      }
      return true;
    },
    [setWeaponUpgrades, showToast]
  );

  const loadWeaponUpgradePreset = useCallback(
    (presetId) => {
      if (!presetId) return null;
      let loadedPreset = null;
      setWeaponUpgrades((prev) => {
        const existingPresets = Array.isArray(prev?.presets) ? prev.presets : [];
        const match = existingPresets.find((p) => p.id === presetId);
        if (!match) return prev;
        loadedPreset = match;
        return {
          ...prev,
          defaultMaterialId: match.defaultMaterialId || prev?.defaultMaterialId || 'mat_iron_ingot',
          activePresetId: match.id,
          tiers: cloneTiersForSnapshot(match.tiers)
        };
      });
      return loadedPreset;
    },
    [setWeaponUpgrades]
  );

  const renameWeaponUpgradePreset = useCallback(
    (presetId, rawName) => {
      const nextName = String(rawName || '').trim();
      if (!presetId || !nextName) return false;
      let changed = false;
      setWeaponUpgrades((prev) => {
        const existingPresets = Array.isArray(prev?.presets) ? prev.presets : [];
        const target = existingPresets.find((p) => p.id === presetId);
        if (!target || target.name === nextName) return prev;
        changed = true;
        return {
          ...prev,
          presets: existingPresets.map((p) =>
            p.id === presetId ? { ...p, name: nextName } : p
          )
        };
      });
      if (changed) {
        showToast(`Renamed preset to "${nextName}".`);
      }
      return changed;
    },
    [setWeaponUpgrades, showToast]
  );

  const deleteWeaponUpgradePreset = useCallback(
    (presetId) => {
      if (!presetId) return;
      let deletedName = '';
      setWeaponUpgrades((prev) => {
        const existingPresets = Array.isArray(prev?.presets) ? prev.presets : [];
        const target = existingPresets.find((p) => p.id === presetId);
        if (!target) return prev;
        deletedName = target.name;
        return {
          ...prev,
          activePresetId: prev?.activePresetId === presetId ? '' : prev?.activePresetId || '',
          presets: existingPresets.filter((p) => p.id !== presetId)
        };
      });
      if (deletedName) {
        showToast(`Removed upgrade preset "${deletedName}".`);
      }
    },
    [setWeaponUpgrades, showToast]
  );

  return {
    setWeaponUpgradeDefaultMaterial,
    setWeaponUpgradeTierCount,
    applyWeaponUpgradePreset,
    addWeaponUpgradeTier,
    removeWeaponUpgradeTier,
    renameWeaponUpgradeTier,
    setWeaponUpgradeTierQty,
    stepWeaponUpgradeTierQty,
    setWeaponUpgradeTierMaterial,
    setWeaponUpgradeTierManualPrice,
    resetWeaponUpgradeTierAutoPrice,
    resetWeaponUpgradesToDefault,
    saveWeaponUpgradePreset,
    updateWeaponUpgradePreset,
    loadWeaponUpgradePreset,
    renameWeaponUpgradePreset,
    deleteWeaponUpgradePreset
  };
}
