export const DWARVEN_INGOT_ID = 'mat_dwarven_ingot';
export const DWEMER_SCRAP_CATEGORY = 'Dwemer Scrap & Gems';

const DWEMER_NAME_RE = /\b(dwemer|dwarven)\b/i;
const INGOT_NAME_RE = /\bingot\b/i;
const NON_DWEMER_SCRAP_NAME_RE =
  /\b(firewood|wood|gem|ruby|sapphire|emerald|diamond|amethyst|garnet|pearl|soul\s*gem)\b/i;

export const DEFAULT_DWEMER_SCRAP_MATERIALS = [
  {
    id: 'mat_dwemer_plate',
    name: 'Small Dwemer Plate Metal',
    category: DWEMER_SCRAP_CATEGORY,
    buyPrice: 0,
    stock: 0,
    lowThreshold: 100,
    dwarvenScrapQty: 1,
    dwarvenIngotYield: 3
  },
  {
    id: 'mat_large_dwemer_plate',
    name: 'Large Dwemer Plate Metal',
    category: DWEMER_SCRAP_CATEGORY,
    buyPrice: 0,
    stock: 0,
    lowThreshold: 50,
    dwarvenScrapQty: 1,
    dwarvenIngotYield: 3
  },
  {
    id: 'mat_bent_dwemer_scrap',
    name: 'Bent Dwemer Scrap Metal',
    category: DWEMER_SCRAP_CATEGORY,
    buyPrice: 0,
    stock: 0,
    lowThreshold: 50,
    dwarvenScrapQty: 1,
    dwarvenIngotYield: 3
  },
  {
    id: 'mat_solid_dwemer_metal',
    name: 'Solid Dwemer Metal',
    category: DWEMER_SCRAP_CATEGORY,
    buyPrice: 0,
    stock: 0,
    lowThreshold: 50,
    dwarvenScrapQty: 1,
    dwarvenIngotYield: 5
  },
  {
    id: 'mat_large_dwemer_strut',
    name: 'Large Dwemer Strut',
    category: DWEMER_SCRAP_CATEGORY,
    buyPrice: 0,
    stock: 0,
    lowThreshold: 50,
    dwarvenScrapQty: 1,
    dwarvenIngotYield: 3
  },
  {
    id: 'mat_large_decorative_dwemer_strut',
    name: 'Large Decorative Dwemer Strut',
    category: DWEMER_SCRAP_CATEGORY,
    buyPrice: 0,
    stock: 0,
    lowThreshold: 50,
    dwarvenScrapQty: 1,
    dwarvenIngotYield: 2
  }
];

export function isDwarvenIngotMaterial(mat) {
  if (!mat) return false;
  if (mat.id === DWARVEN_INGOT_ID) return true;
  const name = String(mat.name || '');
  return DWEMER_NAME_RE.test(name) && INGOT_NAME_RE.test(name);
}

export function isDwemerScrapName(name) {
  const clean = String(name || '');
  return DWEMER_NAME_RE.test(clean) && !INGOT_NAME_RE.test(clean);
}

export function getDefaultDwemerYieldForName(name) {
  const clean = String(name || '').toLowerCase();
  if (!isDwemerScrapName(clean)) return 0;
  if (/\bsolid\s+dwemer\b/.test(clean)) return 5;
  if (/\bdecorative\b.*\bstrut\b/.test(clean)) return 2;
  if (
    /\bbent\s+dwemer\b/.test(clean) ||
    /\bsmall\s+dwemer\s+plate\b/.test(clean) ||
    /\blarge\s+dwemer\s+plate\b/.test(clean) ||
    /\blarge\s+dwemer\s+strut\b/.test(clean)
  ) {
    return 3;
  }
  return 1;
}

/**
 * Returns { scrapQty, ingotYield } if the Vault material converts into Dwarven Metal Ingots,
 * or null if it is not a smeltable Dwemer scrap item.
 */
export function getDwemerScrapConversion(mat) {
  if (!mat || isDwarvenIngotMaterial(mat)) return null;

  if (typeof mat.dwarvenIngotYield === 'number' && Number.isFinite(mat.dwarvenIngotYield)) {
    if (mat.dwarvenIngotYield <= 0) return null;
    const scrapQty = Math.max(1, Math.floor(Number(mat.dwarvenScrapQty) || 1));
    const ingotYield = Math.max(1, Math.floor(mat.dwarvenIngotYield));
    return { scrapQty, ingotYield };
  }

  const name = String(mat.name || '');
  if (isDwemerScrapName(name)) {
    return {
      scrapQty: 1,
      ingotYield: getDefaultDwemerYieldForName(name) || 1
    };
  }

  const cat = String(mat.category || '').toLowerCase();
  const inDwemerCategory = cat === DWEMER_SCRAP_CATEGORY.toLowerCase() || /\bdwemer\b/.test(cat);
  if (inDwemerCategory && mat.id !== 'mat_firewood' && !NON_DWEMER_SCRAP_NAME_RE.test(name)) {
    return { scrapQty: 1, ingotYield: 1 };
  }

  return null;
}

export function isDwemerScrapMaterial(mat) {
  return Boolean(getDwemerScrapConversion(mat));
}

export function computeDwemerScrapBuyPrice(dwarvenIngotPrice, conversion) {
  if (!conversion) return 0;
  const ingotPrice = Math.max(0, Number(dwarvenIngotPrice) || 0);
  const scrapQty = Math.max(1, Number(conversion.scrapQty) || 1);
  const ingotYield = Math.max(0, Number(conversion.ingotYield) || 0);
  if (ingotPrice <= 0 || ingotYield <= 0) return 0;
  return Math.round(((ingotPrice * ingotYield) / scrapQty) * 100) / 100;
}

export function formatDwemerConversionLabel(conversion) {
  if (!conversion) return '';
  const scrapQty = Math.max(1, Math.floor(Number(conversion.scrapQty) || 1));
  const ingotYield = Math.max(1, Math.floor(Number(conversion.ingotYield) || 1));
  const unitLabel = ingotYield === 1 ? 'ingot' : 'ingots';
  if (scrapQty === 1) return `→ ${ingotYield} ${unitLabel}`;
  return `${scrapQty} → ${ingotYield} ${unitLabel}`;
}

/**
 * Smartly picks the right Vault material category for newly scanned or purchased items
 * so Dwemer scrap, ores, fuel, pelts, etc. never blindly default to Smelted Ingots.
 */
export function inferDefaultMaterialCategory(name, availableCategories = []) {
  const clean = String(name || '');
  const pick = (preferred) => {
    if (Array.isArray(availableCategories) && availableCategories.includes(preferred)) {
      return preferred;
    }
    return null;
  };

  if (isDwemerScrapName(clean) || /\b(gem|soul\s*gem|ruby|sapphire|emerald|diamond|amethyst|garnet)\b/i.test(clean)) {
    return pick(DWEMER_SCRAP_CATEGORY) || pick('Raw Ore') || availableCategories[0] || DWEMER_SCRAP_CATEGORY;
  }
  if (/\b(ingot|refined\s+(malachite|moonstone))\b/i.test(clean)) {
    return pick('Smelted Ingots') || availableCategories[0] || 'Smelted Ingots';
  }
  if (/\b(charcoal|coal|briquettes?|coke|fuel)\b/i.test(clean)) {
    return pick('Fuel') || pick('Raw Ore') || availableCategories[0] || 'Fuel';
  }
  if (/\b(leather|pelt|hide|scale|chitin|bone)\b/i.test(clean)) {
    return pick('Leather & Pelts') || pick('Raw Ore') || availableCategories[0] || 'Leather & Pelts';
  }
  if (/\b(ore|crystal)\b/i.test(clean)) {
    return pick('Raw Ore') || availableCategories[0] || 'Raw Ore';
  }

  return pick('Raw Ore') || availableCategories[0] || 'Raw Ore';
}
