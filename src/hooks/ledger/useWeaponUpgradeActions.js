import { useCallback } from 'react';

const MAX_UPGRADE_TIERS = 25;

function makeTierId(index) {
  return `tier_${Date.now()}_${index}_${Math.random().toString(36).slice(2, 6)}`;
}

function createEmptyTier(index, customName = '') {
  return {
    id: makeTierId(index),
    name: customName ? String(customName) : `Tier ${index + 1}`,
    materials: [],
    customPrice: 0,
    useCustomPrice: false
  };
}

export function useWeaponUpgradeActions({ setWeaponUpgrades, showToast }) {
  const setWeaponUpgradeTierCount = useCallback(
    (weaponId, rawCount, presetNames = null) => {
      if (!weaponId) return;
      const count = Math.max(0, Math.min(MAX_UPGRADE_TIERS, Math.floor(Number(rawCount) || 0)));

      setWeaponUpgrades((prev) => {
        if (count === 0) {
          if (!prev[weaponId]) return prev;
          const next = { ...prev };
          delete next[weaponId];
          return next;
        }

        const existingTiers = Array.isArray(prev[weaponId]?.tiers) ? prev[weaponId].tiers : [];
        let nextTiers;
        if (count < existingTiers.length) {
          nextTiers = existingTiers.slice(0, count);
        } else if (count > existingTiers.length) {
          nextTiers = [...existingTiers];
          for (let i = existingTiers.length; i < count; i += 1) {
            const suggestedName =
              Array.isArray(presetNames) && presetNames[i] ? presetNames[i] : `Tier ${i + 1}`;
            nextTiers.push(createEmptyTier(i, suggestedName));
          }
        } else {
          return prev;
        }

        return {
          ...prev,
          [weaponId]: { tiers: nextTiers }
        };
      });
    },
    [setWeaponUpgrades]
  );

  const addWeaponUpgradeTier = useCallback(
    (weaponId, customName = '') => {
      if (!weaponId) return;
      setWeaponUpgrades((prev) => {
        const existingTiers = Array.isArray(prev[weaponId]?.tiers) ? prev[weaponId].tiers : [];
        if (existingTiers.length >= MAX_UPGRADE_TIERS) {
          showToast(`Maximum of ${MAX_UPGRADE_TIERS} upgrade tiers reached.`, 'error');
          return prev;
        }
        const nextTier = createEmptyTier(existingTiers.length, customName);
        return {
          ...prev,
          [weaponId]: { tiers: [...existingTiers, nextTier] }
        };
      });
    },
    [setWeaponUpgrades, showToast]
  );

  const removeWeaponUpgradeTier = useCallback(
    (weaponId, tierId) => {
      if (!weaponId || !tierId) return;
      setWeaponUpgrades((prev) => {
        const existingTiers = Array.isArray(prev[weaponId]?.tiers) ? prev[weaponId].tiers : [];
        const nextTiers = existingTiers.filter((t) => t.id !== tierId);
        if (nextTiers.length === 0) {
          const next = { ...prev };
          delete next[weaponId];
          return next;
        }
        return {
          ...prev,
          [weaponId]: { tiers: nextTiers }
        };
      });
    },
    [setWeaponUpgrades]
  );

  const renameWeaponUpgradeTier = useCallback(
    (weaponId, tierId, nextName) => {
      if (!weaponId || !tierId) return;
      setWeaponUpgrades((prev) => {
        const existingTiers = Array.isArray(prev[weaponId]?.tiers) ? prev[weaponId].tiers : [];
        if (existingTiers.length === 0) return prev;
        return {
          ...prev,
          [weaponId]: {
            tiers: existingTiers.map((t) =>
              t.id === tierId ? { ...t, name: String(nextName) } : t
            )
          }
        };
      });
    },
    [setWeaponUpgrades]
  );

  const setWeaponUpgradeTierMaterial = useCallback(
    (weaponId, tierId, materialId, rawQty) => {
      if (!weaponId || !tierId || !materialId) return;
      const qty = Math.max(0, Math.floor(Number(rawQty) || 0));
      setWeaponUpgrades((prev) => {
        const existingTiers = Array.isArray(prev[weaponId]?.tiers) ? prev[weaponId].tiers : [];
        if (existingTiers.length === 0) return prev;
        return {
          ...prev,
          [weaponId]: {
            tiers: existingTiers.map((t) => {
              if (t.id !== tierId) return t;
              const list = Array.isArray(t.materials) ? t.materials : [];
              const exists = list.some((m) => m.materialId === materialId);
              let nextMats;
              if (qty <= 0) {
                nextMats = list.filter((m) => m.materialId !== materialId);
              } else if (exists) {
                nextMats = list.map((m) => (m.materialId === materialId ? { ...m, qty } : m));
              } else {
                nextMats = [...list, { materialId, qty }];
              }
              return { ...t, materials: nextMats };
            })
          }
        };
      });
    },
    [setWeaponUpgrades]
  );

  const stepWeaponUpgradeTierMaterial = useCallback(
    (weaponId, tierId, materialId, delta) => {
      if (!weaponId || !tierId || !materialId) return;
      const step = Math.trunc(Number(delta) || 0);
      if (step === 0) return;
      setWeaponUpgrades((prev) => {
        const existingTiers = Array.isArray(prev[weaponId]?.tiers) ? prev[weaponId].tiers : [];
        if (existingTiers.length === 0) return prev;
        return {
          ...prev,
          [weaponId]: {
            tiers: existingTiers.map((t) => {
              if (t.id !== tierId) return t;
              const list = Array.isArray(t.materials) ? t.materials : [];
              const existing = list.find((m) => m.materialId === materialId);
              let nextMats;
              if (existing) {
                const nextQty = existing.qty + step;
                nextMats =
                  nextQty <= 0
                    ? list.filter((m) => m.materialId !== materialId)
                    : list.map((m) =>
                        m.materialId === materialId ? { ...m, qty: nextQty } : m
                      );
              } else if (step > 0) {
                nextMats = [...list, { materialId, qty: step }];
              } else {
                nextMats = list;
              }
              return { ...t, materials: nextMats };
            })
          }
        };
      });
    },
    [setWeaponUpgrades]
  );

  const swapWeaponUpgradeTierMaterial = useCallback(
    (weaponId, tierId, oldMaterialId, newMaterialId) => {
      if (!weaponId || !tierId || !oldMaterialId || !newMaterialId) return;
      if (oldMaterialId === newMaterialId) return;
      setWeaponUpgrades((prev) => {
        const existingTiers = Array.isArray(prev[weaponId]?.tiers) ? prev[weaponId].tiers : [];
        if (existingTiers.length === 0) return prev;
        return {
          ...prev,
          [weaponId]: {
            tiers: existingTiers.map((t) => {
              if (t.id !== tierId) return t;
              const list = Array.isArray(t.materials) ? t.materials : [];
              const oldItem = list.find((m) => m.materialId === oldMaterialId);
              if (!oldItem) return t;
              const hasNew = list.some((m) => m.materialId === newMaterialId);
              const nextMats = hasNew
                ? list
                    .filter((m) => m.materialId !== oldMaterialId)
                    .map((m) =>
                      m.materialId === newMaterialId
                        ? { ...m, qty: m.qty + oldItem.qty }
                        : m
                    )
                : list.map((m) =>
                    m.materialId === oldMaterialId
                      ? { ...m, materialId: newMaterialId }
                      : m
                  );
              return { ...t, materials: nextMats };
            })
          }
        };
      });
    },
    [setWeaponUpgrades]
  );

  const setWeaponUpgradeTierManualPrice = useCallback(
    (weaponId, tierId, rawPrice) => {
      if (!weaponId || !tierId) return;
      const val = Math.max(0, Math.round(Number(rawPrice) || 0));
      setWeaponUpgrades((prev) => {
        const existingTiers = Array.isArray(prev[weaponId]?.tiers) ? prev[weaponId].tiers : [];
        if (existingTiers.length === 0) return prev;
        return {
          ...prev,
          [weaponId]: {
            tiers: existingTiers.map((t) =>
              t.id === tierId ? { ...t, customPrice: val, useCustomPrice: true } : t
            )
          }
        };
      });
    },
    [setWeaponUpgrades]
  );

  const resetWeaponUpgradeTierAutoPrice = useCallback(
    (weaponId, tierId) => {
      if (!weaponId || !tierId) return;
      setWeaponUpgrades((prev) => {
        const existingTiers = Array.isArray(prev[weaponId]?.tiers) ? prev[weaponId].tiers : [];
        if (existingTiers.length === 0) return prev;
        return {
          ...prev,
          [weaponId]: {
            tiers: existingTiers.map((t) =>
              t.id === tierId ? { ...t, useCustomPrice: false } : t
            )
          }
        };
      });
      showToast('Reset tier price back to auto-calculated margin.');
    },
    [setWeaponUpgrades, showToast]
  );

  const copyWeaponUpgradePlan = useCallback(
    (sourceWeaponId, targetWeaponId, sourceWeaponName = '') => {
      if (!sourceWeaponId || !targetWeaponId || sourceWeaponId === targetWeaponId) return;
      setWeaponUpgrades((prev) => {
        const sourceTiers = Array.isArray(prev[sourceWeaponId]?.tiers)
          ? prev[sourceWeaponId].tiers
          : [];
        if (sourceTiers.length === 0) return prev;
        const clonedTiers = sourceTiers.map((t, idx) => ({
          id: makeTierId(idx),
          name: t.name,
          materials: (t.materials || []).map((m) => ({ ...m })),
          customPrice: t.customPrice || 0,
          useCustomPrice: Boolean(t.useCustomPrice)
        }));
        return {
          ...prev,
          [targetWeaponId]: { tiers: clonedTiers }
        };
      });
      showToast(
        sourceWeaponName
          ? `Copied upgrade tiers from ${sourceWeaponName}.`
          : 'Copied weapon upgrade tiers.'
      );
    },
    [setWeaponUpgrades, showToast]
  );

  const clearWeaponUpgradePlan = useCallback(
    (weaponId, weaponName = '') => {
      if (!weaponId) return;
      setWeaponUpgrades((prev) => {
        if (!prev[weaponId]) return prev;
        const next = { ...prev };
        delete next[weaponId];
        return next;
      });
      showToast(
        weaponName
          ? `Cleared upgrade tiers for ${weaponName}.`
          : 'Cleared weapon upgrade tiers.'
      );
    },
    [setWeaponUpgrades, showToast]
  );

  return {
    setWeaponUpgradeTierCount,
    addWeaponUpgradeTier,
    removeWeaponUpgradeTier,
    renameWeaponUpgradeTier,
    setWeaponUpgradeTierMaterial,
    stepWeaponUpgradeTierMaterial,
    swapWeaponUpgradeTierMaterial,
    setWeaponUpgradeTierManualPrice,
    resetWeaponUpgradeTierAutoPrice,
    copyWeaponUpgradePlan,
    clearWeaponUpgradePlan
  };
}
