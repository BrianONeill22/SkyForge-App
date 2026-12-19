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
  computeDashboardStats,
  buildSevenDayChartData
} from '../utils/pricing';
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

  const sevenDayChartData = useMemo(() => buildSevenDayChartData(sales), [sales]);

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
    const needsSeedMerge = data.seedCatalogPackVersion !== SEED_CATALOG_PACK_VERSION;

    if (needsSeedMerge && (Array.isArray(data.catalogItems) || Array.isArray(data.materials))) {
      const merged = mergeMissingSeedPack({
        materials: Array.isArray(data.materials) ? data.materials : INITIAL_MATERIALS,
        catalogItems: Array.isArray(data.catalogItems)
          ? data.catalogItems
          : INITIAL_CATALOG_ITEMS_RAW,
        categories: Array.isArray(data.categories) ? data.categories : DEFAULT_CATEGORIES,
        subCategories:
          data.subCategories && typeof data.subCategories === 'object'
            ? data.subCategories
            : DEFAULT_SUBCATEGORIES,
        currentVersion:
          typeof data.seedCatalogPackVersion === 'string' ? data.seedCatalogPackVersion : '',
        isFreshDefault: !Array.isArray(data.catalogItems)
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
    showToast
  });

  const catalogActions = useCatalogActions({
    setCatalogItems,
    setSubCategories,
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
    setSales,
    setPurchases,
    applySaleInventoryDeductions,
    activeActorRef,
    showToast
  });

  const orderActions = useOrderActions({
    enrichedCatalog,
    setOrders,
    setSales,
    applySaleInventoryDeductions,
    activeActorRef,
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
    ledgerSnapshot,
    resolvedMaterials,
    materialMap,
    dwemerScrapSources,
    smeltableVaultIngots,
    enrichedCatalog,
    dashboardStats,
    sevenDayChartData,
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
