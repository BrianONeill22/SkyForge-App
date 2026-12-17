import { useCallback } from 'react';
import { cloneDefaultWeaponUpgrades } from '../../utils/sanitizers';

const MAX_UPGRADE_TIERS = 25;

function makeTierId(index) {
  return `upg_tier_${Date.now()}_${index}_${Math.random().toString(36).slice(2, 6)}`;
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
    setWeaponUpgrades(cloneDefaultWeaponUpgrades());
    showToast('Reset weapon upgrade tiers to defaults.');
  }, [setWeaponUpgrades, showToast]);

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
    resetWeaponUpgradesToDefault
  };
}
