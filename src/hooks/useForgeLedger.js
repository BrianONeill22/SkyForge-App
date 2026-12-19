import { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import {
  SEED_CATALOG_PACK_VERSION,
  DEFAULT_CATEGORIES,
  DEFAULT_SUBCATEGORIES,
  INITIAL_MATERIAL_CATEGORIES,
  INITIAL_MATERIALS,
  INITIAL_CATALOG_ITEMS_RAW
} from '../data/seedData';
import {
  sanitizeCatalogArray,
  sanitizeMaterialsArray,
  sanitizeWeaponUpgrades,
  sanitizeParchmentPriceModes,
  sanitizeManagedUsersArray,
  cloneDefaultWeaponUpgrades,
  mergeMissingSeedPack
} from '../utils/sanitizers';
import { extractArmorPieceInfo, syncAutoArmorSets } from '../utils/armorSets';
import { readLocalLedger, writeLocalLedgerSnapshot } from '../utils/storage';
import {
  findSmeltRecipeForMaterial,
  resolveMaterialsWithSmeltCost,
  enrichCatalogItems,
  computeDashboardStats
} from '../utils/pricing';
import { createId } from '../utils/formatters';
import { useMaterialActions } from './ledger/useMaterialActions';
import { useCatalogActions } from './ledger/useCatalogActions';
import { useTransactionActions } from './ledger/useTransactionActions';
import { useOrderActions } from './ledger/useOrderActions';
import { useAccountActions } from './ledger/useAccountActions';
import { useWeaponUpgradeActions } from './ledger/useWeaponUpgradeActions';

export function useForgeLedger({ showToast, activeActorRef = null }) {
  const initialLocalSeedState = useMemo(() => {
    const storedPackVersion = readLocalLedger('seedCatalogPackVersion', '');
    const storedMaterialsRaw = readLocalLedger('materials', null);
    const storedCatalogRaw = readLocalLedger('catalogItems', null);
    const isFreshDefault = storedCatalogRaw === null;
    const storedMaterials = sanitizeMaterialsArray(storedMaterialsRaw || INITIAL_MATERIALS);
    const storedCatalog = sanitizeCatalogArray(storedCatalogRaw || INITIAL_CATALOG_ITEMS_RAW);
    const storedCategories = readLocalLedger('categories', DEFAULT_CATEGORIES);
    const storedSubCategories = readLocalLedger('subCategories', DEFAULT_SUBCATEGORIES);

    if (storedPackVersion === SEED_CATALOG_PACK_VERSION || isFreshDefault) {
      return {
        materials: storedMaterials,
        catalogItems: storedCatalog,
        categories: storedCategories,
        subCategories: storedSubCategories,
        seedCatalogPackVersion: SEED_CATALOG_PACK_VERSION
      };
    }

    const merged = mergeMissingSeedPack({
      materials: storedMaterials,
      catalogItems: storedCatalog,
      categories: storedCategories,
      subCategories: storedSubCategories,
      currentVersion: storedPackVersion,
      isFreshDefault: false
    });
    return {
      materials: merged.materials,
      catalogItems: merged.catalogItems,
      categories: merged.categories,
      subCategories: merged.subCategories,
      seedCatalogPackVersion: SEED_CATALOG_PACK_VERSION
    };
  }, []);

  const [materials, setMaterials] = useState(initialLocalSeedState.materials);
  const [materialCategories, setMaterialCategories] = useState(() =>
    readLocalLedger('materialCategories', INITIAL_MATERIAL_CATEGORIES)
  );
  const [catalogItems, setCatalogItems] = useState(initialLocalSeedState.catalogItems);
  const [categories, setCategories] = useState(initialLocalSeedState.categories);
  const [subCategories, setSubCategories] = useState(initialLocalSeedState.subCategories);
  const [seedCatalogPackVersion, setSeedCatalogPackVersion] = useState(
    initialLocalSeedState.seedCatalogPackVersion
  );
  const seedPersistTimerRef = useRef(null);
  const [profitMarginPct, setProfitMarginPct] = useState(() =>
    readLocalLedger('profitMarginPct', 0)
  );
  const [lowCostThreshold, setLowCostThreshold] = useState(() =>
    readLocalLedger('lowCostThreshold', 50)
  );
  const [lowCostFlatProfit, setLowCostFlatProfit] = useState(() =>
    readLocalLedger('lowCostFlatProfit', 0)
  );
  const [buyBackRatePct, setBuyBackRatePct] = useState(() =>
    readLocalLedger('buyBackRatePct', 70)
  );
  const [sales, setSales] = useState(() => readLocalLedger('sales', []));
  const [purchases, setPurchases] = useState(() => readLocalLedger('purchases', []));
  const [orders, setOrders] = useState(() => readLocalLedger('orders', []));
  const [managedUsers, setManagedUsers] = useState(() =>
    sanitizeManagedUsersArray(readLocalLedger('managedUsers', []))
  );
  const [weaponUpgrades, setWeaponUpgrades] = useState(() =>
    sanitizeWeaponUpgrades(readLocalLedger('weaponUpgrades', null))
  );
  const [parchmentPriceModes, setParchmentPriceModes] = useState(() =>
    sanitizeParchmentPriceModes(readLocalLedger('parchmentPriceModes', {}))
  );
  const [patronNotes, setPatronNotes] = useState(() => {
    const raw = readLocalLedger('patronNotes', {});
    return raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  });
  const [activityLog, setActivityLog] = useState(() => {
    const raw = readLocalLedger('activityLog', []);
    return Array.isArray(raw) ? raw.slice(0, 250) : [];
  });

  const ledgerSnapshot = useMemo(
    () => ({
      materials,
      materialCategories,
      catalogItems,
      categories,
      subCategories,
      profitMarginPct,
      lowCostThreshold,
      lowCostFlatProfit,
      buyBackRatePct,
      sales,
      purchases,
      orders,
      managedUsers,
      weaponUpgrades,
      parchmentPriceModes,
      patronNotes,
      activityLog,
      seedCatalogPackVersion
    }),
    [
      materials,
      materialCategories,
      catalogItems,
      categories,
      subCategories,
      profitMarginPct,
      lowCostThreshold,
      lowCostFlatProfit,
      buyBackRatePct,
      sales,
      purchases,
      orders,
      managedUsers,
      weaponUpgrades,
      parchmentPriceModes,
      patronNotes,
      activityLog,
      seedCatalogPackVersion
    ]
  );

  useEffect(() => {
    return () => {
      if (seedPersistTimerRef.current) clearTimeout(seedPersistTimerRef.current);
    };
  }, []);

  useEffect(() => {
    writeLocalLedgerSnapshot(ledgerSnapshot);
  }, [ledgerSnapshot]);

  // --- DERIVED DOMAIN DATA ---
  const resolvedMaterials = useMemo(
    () => resolveMaterialsWithSmeltCost(materials, catalogItems),
    [materials, catalogItems]
  );

  const materialMap = useMemo(() => {
    const map = {};
    resolvedMaterials.forEach((m) => {
      map[m.id] = m;
    });
    return map;
  }, [resolvedMaterials]);

  const dwemerScrapSources = useMemo(
    () => resolvedMaterials.filter((m) => m.isDwemerScrap && m.dwemerConversion),
    [resolvedMaterials]
  );

  const smeltableVaultIngots = useMemo(
    () =>
      resolvedMaterials
        .filter(
          (m) =>
            !m.isDwemerScrap &&
            (m.isDwarvenIngot ||
              m.isAutoSmeltedCost ||
              m.category === 'Smelted Ingots' ||
              m.id.endsWith('_ingot'))
        )
        .map((mat) => ({
          ...mat,
          smeltRecipe: mat.isDwarvenIngot
            ? []
            : findSmeltRecipeForMaterial(mat, catalogItems, materials) || [],
          ...(mat.isDwarvenIngot ? { dwemerScrapSources } : {})
        })),
    [resolvedMaterials, catalogItems, materials, dwemerScrapSources]
  );

  const enrichedCatalog = useMemo(
    () =>
      enrichCatalogItems(
        catalogItems,
        materialMap,
        profitMarginPct,
        buyBackRatePct,
        lowCostThreshold,
        lowCostFlatProfit
      ),
    [catalogItems, materialMap, profitMarginPct, buyBackRatePct, lowCostThreshold, lowCostFlatProfit]
  );

  const dashboardStats = useMemo(
    () => computeDashboardStats(sales, purchases),
    [sales, purchases]
  );

  const logActivity = useCallback(
    (type, summary) => {
      const cleanSummary = String(summary || '').trim();
      if (!cleanSummary) return;
      const actor = activeActorRef?.current || null;
      const entry = {
        id: createId('act'),
        timestamp: new Date().toISOString(),
        type: String(type || 'system'),
        summary: cleanSummary,
        actorName: String(actor?.name || '').trim() || 'System',
        ...(actor?.userId ? { actorUserId: String(actor.userId) } : {})
      };
      setActivityLog((prev) => [entry, ...prev].slice(0, 250));
    },
    [activeActorRef]
  );

  const upsertPatronNote = useCallback(
    (rawName, patch = {}) => {
      const displayName = String(rawName || '').trim();
      if (!displayName) return false;
      const key = displayName.toLowerCase();
      setPatronNotes((prev) => {
        const existing = prev[key] || { name: displayName, notes: '', guildTag: '', tabBalance: 0 };
        return {
          ...prev,
          [key]: {
            ...existing,
            name: displayName,
            notes: patch.notes !== undefined ? String(patch.notes || '').trim() : existing.notes,
            guildTag:
              patch.guildTag !== undefined ? String(patch.guildTag || '').trim() : existing.guildTag,
            tabBalance:
              patch.tabBalance !== undefined
                ? Math.round(Number(patch.tabBalance) || 0)
                : Number(existing.tabBalance) || 0,
            updatedAt: new Date().toISOString()
          }
        };
      });
      showToast(`Saved profile for ${displayName}.`);
      return true;
    },
    [showToast]
  );

  const deletePatronNote = useCallback(
    (rawName) => {
      const key = String(rawName || '')
        .trim()
        .toLowerCase();
      if (!key) return;
      setPatronNotes((prev) => {
        if (!prev[key]) return prev;
        const next = { ...prev };
        delete next[key];
        return next;
      });
    },
    []
  );

  const clearActivityLog = useCallback(() => {
    setActivityLog([]);
    showToast('Cleared activity log.');
  }, [showToast]);

  const craftCatalogItemToStock = useCallback(
    (itemId, rawQty = 1) => {
      const qty = Math.max(1, Math.floor(Number(rawQty) || 1));
      const item = enrichedCatalog.find((c) => c.id === itemId);
      if (!item) return false;

      const matMapForItem = item.totalMaterialsMap || {};
      const reqEntries = Object.entries(matMapForItem).filter(([, perUnit]) => Number(perUnit) > 0);
      if (reqEntries.length === 0) {
        showToast(`${item.name} has no recipe materials to craft from.`, 'error');
        return false;
      }

      const shortages = [];
      const deductions = {};
      reqEntries.forEach(([matId, perUnit]) => {
        const need = Math.round(Number(perUnit) * qty);
        const mat = materialMap[matId];
        const have = Number(mat?.stock) || 0;
        if (have < need) {
          shortages.push(`${mat?.name || matId} (need ${need}, have ${have})`);
        } else {
          deductions[matId] = need;
        }
      });

      if (shortages.length > 0) {
        showToast(`Not enough materials in vault: ${shortages.join(', ')}`, 'error');
        return false;
      }

      setMaterials((prev) =>
        prev.map((m) =>
          deductions[m.id]
            ? { ...m, stock: Math.max(0, (Number(m.stock) || 0) - deductions[m.id]) }
            : m
        )
      );
      setCatalogItems((prev) =>
        prev.map((c) =>
          c.id === itemId ? { ...c, stock: (Number(c.stock) || 0) + qty } : c
        )
      );

      logActivity('craft', `Crafted ${qty}× ${item.name} to armory stock`);

      const undoCraft = () => {
        setMaterials((prev) =>
          prev.map((m) =>
            deductions[m.id] ? { ...m, stock: (Number(m.stock) || 0) + deductions[m.id] } : m
          )
        );
        setCatalogItems((prev) =>
          prev.map((c) =>
            c.id === itemId ? { ...c, stock: Math.max(0, (Number(c.stock) || 0) - qty) } : c
          )
        );
        logActivity('undo', `Undid crafting ${qty}× ${item.name} to stock`);
        showToast(`Undid crafting ${qty}× ${item.name} & restored vault materials.`);
      };

      showToast(`Crafted ${qty}× ${item.name} to stock & deducted vault materials!`, 'success', {
        action: { label: 'Undo', onClick: undoCraft }
      });
      return true;
    },
    [enrichedCatalog, materialMap, setMaterials, setCatalogItems, logActivity, showToast]
  );

  // --- SHARED STATE HELPERS ---
  const applySaleInventoryDeductions = useCallback(
    ({ stockDeductions = {}, materialDeductions = {}, newCatalogEntries = [] }) => {
      if (newCatalogEntries.length > 0 || Object.keys(stockDeductions).length > 0) {
        setCatalogItems((prev) => {
          const updated = prev.map((c) =>
            stockDeductions[c.id]
              ? { ...c, stock: Math.max(0, (Number(c.stock) || 0) - stockDeductions[c.id]) }
              : c
          );
          const combined = [...updated, ...newCatalogEntries];
          const newArmorKeys = newCatalogEntries
            .map((entry) => extractArmorPieceInfo(entry)?.key)
            .filter(Boolean);
          if (newArmorKeys.length === 0) return combined;
          return syncAutoArmorSets(combined, { onlyKeys: newArmorKeys }).items;
        });
      }

      const deductedMatIds = Object.keys(materialDeductions);
      if (deductedMatIds.length > 0) {
        setMaterials((prev) =>
          prev.map((m) =>
            materialDeductions[m.id]
              ? { ...m, stock: Math.max(0, (Number(m.stock) || 0) - materialDeductions[m.id]) }
              : m
          )
        );
      }
      return deductedMatIds.length > 0;
    },
    []
  );

  const applyLedgerData = useCallback((data) => {
    if (!data || typeof data !== 'object') return;
    const hasBothSeedArrays =
      Array.isArray(data.catalogItems) && Array.isArray(data.materials);
    const needsSeedMerge =
      hasBothSeedArrays && data.seedCatalogPackVersion !== SEED_CATALOG_PACK_VERSION;

    if (needsSeedMerge) {
      const merged = mergeMissingSeedPack({
        materials: data.materials,
        catalogItems: data.catalogItems,
        categories: Array.isArray(data.categories) ? data.categories : DEFAULT_CATEGORIES,
        subCategories:
          data.subCategories && typeof data.subCategories === 'object'
            ? data.subCategories
            : DEFAULT_SUBCATEGORIES,
        currentVersion:
          typeof data.seedCatalogPackVersion === 'string' ? data.seedCatalogPackVersion : '',
        isFreshDefault: false
      });
      setMaterials(merged.materials);
      setCatalogItems(merged.catalogItems);
      setCategories(merged.categories);
      setSubCategories(merged.subCategories);
      setSeedCatalogPackVersion(
        typeof data.seedCatalogPackVersion === 'string' ? data.seedCatalogPackVersion : ''
      );
      if (seedPersistTimerRef.current) clearTimeout(seedPersistTimerRef.current);
      seedPersistTimerRef.current = setTimeout(() => {
        setSeedCatalogPackVersion(SEED_CATALOG_PACK_VERSION);
      }, 150);
    } else {
      if (Array.isArray(data.materials)) setMaterials(sanitizeMaterialsArray(data.materials));
      if (Array.isArray(data.catalogItems)) setCatalogItems(sanitizeCatalogArray(data.catalogItems));
      if (Array.isArray(data.categories)) setCategories(data.categories);
      if (data.subCategories && typeof data.subCategories === 'object') {
        setSubCategories(data.subCategories);
      }
      if (typeof data.seedCatalogPackVersion === 'string') {
        setSeedCatalogPackVersion(data.seedCatalogPackVersion);
      }
    }

    if (Array.isArray(data.materialCategories)) setMaterialCategories(data.materialCategories);
    if (typeof data.profitMarginPct === 'number') setProfitMarginPct(data.profitMarginPct);
    if (typeof data.lowCostThreshold === 'number') setLowCostThreshold(data.lowCostThreshold);
    if (typeof data.lowCostFlatProfit === 'number') setLowCostFlatProfit(data.lowCostFlatProfit);
    if (typeof data.buyBackRatePct === 'number') setBuyBackRatePct(data.buyBackRatePct);
    if (Array.isArray(data.sales)) setSales(data.sales);
    if (Array.isArray(data.purchases)) setPurchases(data.purchases);
    if (Array.isArray(data.orders)) setOrders(data.orders);
    if (Array.isArray(data.managedUsers)) {
      setManagedUsers(sanitizeManagedUsersArray(data.managedUsers));
    }
    if (data.weaponUpgrades && typeof data.weaponUpgrades === 'object') {
      setWeaponUpgrades(sanitizeWeaponUpgrades(data.weaponUpgrades));
    }
    if (data.parchmentPriceModes && typeof data.parchmentPriceModes === 'object') {
      setParchmentPriceModes(sanitizeParchmentPriceModes(data.parchmentPriceModes));
    }
    if (data.patronNotes && typeof data.patronNotes === 'object' && !Array.isArray(data.patronNotes)) {
      setPatronNotes(data.patronNotes);
    }
    if (Array.isArray(data.activityLog)) {
      setActivityLog(data.activityLog.slice(0, 250));
    }
  }, []);

  const resetForgeToCleanSlate = useCallback(() => {
    setMaterials(INITIAL_MATERIALS);
    setMaterialCategories(INITIAL_MATERIAL_CATEGORIES);
    setCatalogItems(INITIAL_CATALOG_ITEMS_RAW);
    setCategories(DEFAULT_CATEGORIES);
    setSubCategories(DEFAULT_SUBCATEGORIES);
    setSeedCatalogPackVersion(SEED_CATALOG_PACK_VERSION);
    setProfitMarginPct(0);
    setLowCostThreshold(50);
    setLowCostFlatProfit(0);
    setBuyBackRatePct(70);
    setSales([]);
    setPurchases([]);
    setOrders([]);
    setManagedUsers([]);
    setWeaponUpgrades(cloneDefaultWeaponUpgrades());
    setParchmentPriceModes({});
    setPatronNotes({});
    setActivityLog([]);
    showToast('Forge wiped to a clean slate!');
  }, [showToast]);

  // --- COMPOSED DOMAIN ACTION HOOKS ---
  const materialActions = useMaterialActions({
    materials,
    setMaterials,
    materialCategories,
    setMaterialCategories,
    catalogItems,
    setCatalogItems,
    logActivity,
    showToast
  });

  const catalogActions = useCatalogActions({
    setCatalogItems,
    setSubCategories,
    logActivity,
    showToast
  });

  const transactionActions = useTransactionActions({
    materials,
    setMaterials,
    materialCategories,
    catalogItems,
    setCatalogItems,
    categories,
    setCategories,
    sales,
    setSales,
    purchases,
    setPurchases,
    applySaleInventoryDeductions,
    activeActorRef,
    logActivity,
    showToast
  });

  const orderActions = useOrderActions({
    enrichedCatalog,
    setOrders,
    setSales,
    applySaleInventoryDeductions,
    activeActorRef,
    logActivity,
    showToast
  });

  const accountActions = useAccountActions({
    managedUsers,
    setManagedUsers,
    showToast
  });

  const weaponUpgradeActions = useWeaponUpgradeActions({
    setWeaponUpgrades,
    showToast
  });

  const setParchmentMaterialPriceMode = useCallback((materialId, mode) => {
    if (!materialId) return;
    setParchmentPriceModes((prev) => {
      if (mode === 'ask' || mode === 'omit') {
        if (prev[materialId] === mode) return prev;
        return { ...prev, [materialId]: mode };
      }
      if (!prev[materialId]) return prev;
      const next = { ...prev };
      delete next[materialId];
      return next;
    });
  }, []);

  const setBatchParchmentPriceModes = useCallback((materialIds = [], mode = 'gold') => {
    if (!Array.isArray(materialIds) || materialIds.length === 0) return;
    setParchmentPriceModes((prev) => {
      const next = { ...prev };
      materialIds.forEach((id) => {
        if (!id) return;
        if (mode === 'ask' || mode === 'omit') {
          next[id] = mode;
        } else {
          delete next[id];
        }
      });
      return next;
    });
  }, []);

  return {
    materials,
    materialCategories,
    catalogItems,
    categories,
    subCategories,
    profitMarginPct,
    setProfitMarginPct,
    lowCostThreshold,
    setLowCostThreshold,
    lowCostFlatProfit,
    setLowCostFlatProfit,
    buyBackRatePct,
    setBuyBackRatePct,
    sales,
    purchases,
    orders,
    managedUsers,
    weaponUpgrades,
    parchmentPriceModes,
    setParchmentMaterialPriceMode,
    setBatchParchmentPriceModes,
    patronNotes,
    upsertPatronNote,
    deletePatronNote,
    activityLog,
    logActivity,
    clearActivityLog,
    craftCatalogItemToStock,
    ledgerSnapshot,
    resolvedMaterials,
    materialMap,
    dwemerScrapSources,
    smeltableVaultIngots,
    enrichedCatalog,
    dashboardStats,
    applyLedgerData,
    resetForgeToCleanSlate,
    ...materialActions,
    ...catalogActions,
    ...transactionActions,
    ...orderActions,
    ...accountActions,
    ...weaponUpgradeActions
  };
}
