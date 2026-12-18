import { SMELTED_MAT_TO_CATALOG_ID } from '../data/seedData.js';
import {
  isCommonSmeltedIngot,
  isOpenBountyMaterial,
  isRoutineLowStock,
  getSuggestedRestockQty,
  RARE_MATERIALS_CALLOUT_TITLE,
  RARE_MATERIALS_CALLOUT_TEXT
} from './rareMaterials.js';

export const PARCHMENT_VARIATIONS = [
  {
    id: 'all',
    label: 'All Supplies',
    professionLabel: 'All Professions',
    title: 'THE SKYFORGE — SUPPLY REQUISITION',
    plainTitle: 'THE SKYFORGE - NEEDED SUPPLIES',
    sourceLabel: 'Forge Requisition',
    accentColor: '#7c1e16',
    calloutFill: 'rgba(128, 36, 24, 0.085)',
    calloutBorder: 'rgba(128, 36, 24, 0.48)',
    bountyTitle: 'OPEN BOUNTY — MALACHITE & DWARVEN (BUYING ANY QUANTITY)',
    rareTitle: RARE_MATERIALS_CALLOUT_TITLE,
    rareText: RARE_MATERIALS_CALLOUT_TEXT,
    plainRareLine: 'Rare Finds (Always Wanted): Ebony, Stalhrim & Dragon Scales',
    emptyTitle: 'Routine Forge Supplies Are Currently Covered',
    emptySubtitle: 'See Open Bounties and Treasures of the Circle below for standing offers.',
    emptySummary: 'Routine Skyforge bins are stocked — open bounties & rare finds still welcome.',
    deliveryText:
      'Bring ores, ingots, fuel & pelts up the stone steps behind Jorrvaskr — coin paid at The Skyforge.',
    plainDeliveryText: 'Bring supplies to The Skyforge behind Jorrvaskr - coin paid on delivery.',
    notePlaceholder:
      'Optional word from Jorrvaskr (e.g. Extra coin paid for Iron Ore & Poor Charcoal today!)',
    filename: 'skyforge-restock-parchment.png'
  },
  {
    id: 'ores',
    label: 'Ores',
    professionLabel: 'Miners',
    title: "THE SKYFORGE — MINERS' ORE REQUISITION",
    plainTitle: "THE SKYFORGE - MINERS' ORE REQUISITION",
    sourceLabel: 'Miners & Prospectors',
    accentColor: '#2d3f4e',
    calloutFill: 'rgba(45, 63, 78, 0.09)',
    calloutBorder: 'rgba(45, 63, 78, 0.45)',
    bountyTitle: 'OPEN ORE BOUNTY — MALACHITE (BUYING ANY QUANTITY)',
    rareTitle: 'RARE VEINS — ALWAYS WANTED BY THE CIRCLE',
    rareText:
      'Ebony Ore & Stalhrim crystals are always sought by the Companions — bring word to Jorrvaskr or The Skyforge if you strike a vein!',
    plainRareLine: 'Rare Veins (Always Wanted): Ebony Ore & Stalhrim',
    emptyTitle: 'Routine Ore Bins Are Currently Stocked',
    emptySubtitle:
      'Standing Malachite bounties and rare Ebony/Stalhrim veins are still welcome below.',
    emptySummary:
      'Routine ore bins are stocked — open Malachite bounties & rare veins still welcome.',
    deliveryText:
      'Bring raw ores & rare minerals up the stone steps behind Jorrvaskr — coin paid at The Skyforge.',
    plainDeliveryText: 'Bring ores to The Skyforge behind Jorrvaskr - coin paid on delivery.',
    notePlaceholder:
      'Optional word for miners (e.g. Urgent need for Iron & Corundum Ore — bonus coin on bulk loads!)',
    filename: 'skyforge-ores-parchment.png'
  },
  {
    id: 'fuel',
    label: 'Fuel & Wood',
    professionLabel: 'Colliers & Woodcutters',
    title: 'THE SKYFORGE — FUEL & TIMBER REQUISITION',
    plainTitle: 'THE SKYFORGE - FUEL & TIMBER REQUISITION',
    sourceLabel: 'Colliers & Woodcutters',
    accentColor: '#8a3b12',
    calloutFill: 'rgba(138, 59, 18, 0.085)',
    calloutBorder: 'rgba(138, 59, 18, 0.45)',
    bountyTitle: '',
    rareTitle: '',
    rareText: '',
    plainRareLine: '',
    emptyTitle: 'Forge Fuel & Timber Stores Are Stocked',
    emptySubtitle: 'The Skyforge hearth burns hot — check back after our next smelting run.',
    emptySummary: 'Forge fuel & timber bins are currently stocked.',
    deliveryText:
      'Deliver charcoal, briquettes, coke & firewood up the stone steps behind Jorrvaskr — coin paid at The Skyforge.',
    plainDeliveryText:
      'Bring charcoal, coke & firewood to The Skyforge behind Jorrvaskr - coin paid on delivery.',
    notePlaceholder:
      'Optional word for colliers & woodcutters (e.g. Paying extra coin for Poor Charcoal & Firewood today!)',
    filename: 'skyforge-fuel-parchment.png'
  },
  {
    id: 'leather',
    label: 'Leather & Pelts',
    professionLabel: 'Hunters & Tanners',
    title: 'THE SKYFORGE — LEATHER & PELT REQUISITION',
    plainTitle: 'THE SKYFORGE - LEATHER & PELT REQUISITION',
    sourceLabel: 'Hunters & Tanners',
    accentColor: '#5c3614',
    calloutFill: 'rgba(92, 54, 20, 0.085)',
    calloutBorder: 'rgba(92, 54, 20, 0.45)',
    bountyTitle: '',
    rareTitle: 'RARE TROPHIES — DRAGON SCALES WANTED',
    rareText:
      'Dragon Scales are always prized by the Companions for masterwork armor — bring word to Jorrvaskr or The Skyforge if you claim any!',
    plainRareLine: 'Rare Trophies (Always Wanted): Dragon Scales',
    emptyTitle: 'Tannery & Leather Stores Are Stocked',
    emptySubtitle: 'Routine leather & strips are covered — Dragon Scales are still welcome below.',
    emptySummary: 'Leather & pelt stores are stocked — Dragon Scales still welcome.',
    deliveryText:
      'Bring cured leather, leather strips & pelts up the stone steps behind Jorrvaskr — coin paid at The Skyforge.',
    plainDeliveryText:
      'Bring leather, strips & pelts to The Skyforge behind Jorrvaskr - coin paid on delivery.',
    notePlaceholder:
      'Optional word for hunters & tanners (e.g. Buying cured Leather & Leather Strips in bulk today!)',
    filename: 'skyforge-leather-parchment.png'
  },
  {
    id: 'delvers',
    label: 'Dwemer & Salvage',
    professionLabel: 'Ruin Delvers',
    title: "THE SKYFORGE — RUIN DELVERS' BOUNTY",
    plainTitle: "THE SKYFORGE - RUIN DELVERS' BOUNTY",
    sourceLabel: 'Delvers & Salvagers',
    accentColor: '#6e4c11',
    calloutFill: 'rgba(110, 76, 17, 0.09)',
    calloutBorder: 'rgba(110, 76, 17, 0.45)',
    bountyTitle: 'OPEN SALVAGE BOUNTY — DWARVEN & MALACHITE (ANY QUANTITY)',
    rareTitle: RARE_MATERIALS_CALLOUT_TITLE,
    rareText: RARE_MATERIALS_CALLOUT_TEXT,
    plainRareLine: 'Rare Finds (Always Wanted): Ebony, Stalhrim & Dragon Scales',
    emptyTitle: 'Open Salvage Bounties & Rare Relics Active',
    emptySubtitle:
      'See Dwarven salvage bounties and Treasures of the Circle below for standing payouts.',
    emptySummary: 'Open Dwemer salvage bounties & rare treasures active — bring any quantity.',
    deliveryText:
      'Bring Dwemer plate, gems & ruin salvage up the stone steps behind Jorrvaskr — coin paid at The Skyforge.',
    plainDeliveryText:
      'Bring Dwemer scrap, gems & rare finds to The Skyforge behind Jorrvaskr - coin paid on delivery.',
    notePlaceholder:
      'Optional word for delvers (e.g. Paying top coin for Small Dwemer Plate Metal & Malachite!)',
    filename: 'skyforge-delvers-parchment.png'
  }
];

export function getParchmentVariation(variationId = 'all') {
  return PARCHMENT_VARIATIONS.find((v) => v.id === variationId) || PARCHMENT_VARIATIONS[0];
}

function isFuelOrWoodMaterial(mat) {
  const id = String(mat?.id || '').toLowerCase();
  const cat = String(mat?.category || '').toLowerCase();
  const name = String(mat?.name || '').toLowerCase();
  if (id === 'mat_firewood' || cat === 'fuel') return true;
  if (/\b(fuel|wood|timber)\b/.test(cat)) return true;
  return /\b(firewood|timber|charcoal|briquettes?|coke|coal)\b/.test(name);
}

function isLeatherOrPeltMaterial(mat) {
  const cat = String(mat?.category || '').toLowerCase();
  const name = String(mat?.name || '').toLowerCase();
  if (cat === 'leather & pelts' || /\b(leather|pelt|hide|fur|tann)\b/.test(cat)) return true;
  return /\b(leather|pelt|hide|fur|chitin|scales?)\b/.test(name);
}

function isOreMaterial(mat) {
  const cat = String(mat?.category || '').toLowerCase();
  const name = String(mat?.name || '').toLowerCase();
  if (cat === 'raw ore' || /\b(ore|mineral)\b/.test(cat)) return true;
  return /\bore\b/.test(name);
}

function isDwemerOrSalvageMaterial(mat) {
  if (isFuelOrWoodMaterial(mat)) return false;
  const cat = String(mat?.category || '').toLowerCase();
  const name = String(mat?.name || '').toLowerCase();
  if (cat === 'dwemer scrap & gems' || /\b(dwemer|dwarven|scrap|gem|relic|salvage)\b/.test(cat)) {
    return true;
  }
  return /\b(dwemer|dwarven|gem|soul\s*gem|ruby|sapphire|emerald|diamond|amethyst|garnet)\b/.test(
    name
  );
}

export function matchesParchmentVariationRoutine(mat, variationId = 'all') {
  if (!mat) return false;
  switch (variationId) {
    case 'ores':
      return isOreMaterial(mat);
    case 'fuel':
      return isFuelOrWoodMaterial(mat);
    case 'leather':
      return isLeatherOrPeltMaterial(mat);
    case 'delvers':
      return isDwemerOrSalvageMaterial(mat);
    case 'all':
    default:
      return true;
  }
}

export function matchesParchmentVariationBounty(mat, variationId = 'all') {
  if (!mat) return false;
  const id = String(mat.id || '').toLowerCase();
  const name = String(mat.name || '').toLowerCase();
  switch (variationId) {
    case 'ores':
      return id.includes('malachite') || /\bmalachite\b/.test(name);
    case 'fuel':
    case 'leather':
      return false;
    case 'delvers':
    case 'all':
    default:
      return true;
  }
}

/**
 * Seeded PRNG so aged parchment speckles look rich and consistent without flickering.
 */
function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function fmtGold(val) {
  const num = Math.round(Number(val) || 0);
  if (num >= 10000) return `${(num / 1000).toFixed(1)}k g`;
  return `${num.toLocaleString()}g`;
}

function formatReadableDate() {
  return new Date().toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric'
  });
}

/**
 * Wraps text onto multiple lines within maxWidth using the active canvas font.
 */
function wrapText(ctx, text, maxWidth) {
  const clean = String(text || '').trim();
  if (!clean) return [];
  const words = clean.split(/\s+/);
  const lines = [];
  let current = '';

  words.forEach((word) => {
    const test = current ? `${current} ${word}` : word;
    if (ctx.measureText(test).width <= maxWidth) {
      current = test;
    } else {
      if (current) lines.push(current);
      current = word;
    }
  });
  if (current) lines.push(current);
  return lines;
}

/**
 * Truncates text with ellipsis if it exceeds maxWidth.
 */
function truncateText(ctx, text, maxWidth) {
  const clean = String(text || '');
  if (ctx.measureText(clean).width <= maxWidth) return clean;
  let cut = clean;
  while (cut.length > 1 && ctx.measureText(`${cut}…`).width > maxWidth) {
    cut = cut.slice(0, -1);
  }
  return `${cut}…`;
}

/**
 * Builds a public-safe ranked list of what the Skyforge needs most for suppliers/miners.
 * - Excludes extremely rare materials (Ebony, Stalhrim, Dragon Scales) — shown in the rare callout.
 * - Separates scarce open-bounty materials (Malachite & Dwarven) into `openBountyItems`
 *   with no fixed quantity and per-unit pay rates.
 * - Never exposes internal vault stock counts or target levels.
 */
export function buildTopNeededSupplies({
  enrichedCatalog = [],
  resolvedMaterials = [],
  maxItems = 12,
  variationId = 'all',
  parchmentPriceModes = {}
}) {
  const variation = getParchmentVariation(variationId);
  const priceModes =
    parchmentPriceModes && typeof parchmentPriceModes === 'object' ? parchmentPriceModes : {};

  // Lookup catalog fallback prices in case a material's Vault buyPrice is 0 but its Catalog price was set
  const catalogById = {};
  const catalogByName = {};
  (enrichedCatalog || []).forEach((c) => {
    if (!c) return;
    if (c.id) catalogById[c.id] = c;
    const norm = (c.name || '').trim().toLowerCase();
    if (norm && !catalogByName[norm]) catalogByName[norm] = c;
  });

  const resolveMyUnitPrice = (mat, fallbackCost = 0) => {
    const direct = Math.max(0, Number(mat?.buyPrice ?? fallbackCost) || 0);
    if (direct > 0) return direct;
    const mappedCatId = mat?.id ? SMELTED_MAT_TO_CATALOG_ID[mat.id] : null;
    const catItem =
      (mappedCatId && catalogById[mappedCatId]) ||
      catalogByName[(mat?.name || '').trim().toLowerCase()];
    if (catItem) {
      const catBuy = Math.max(0, Number(catItem.buyFromCustomerPrice) || 0);
      if (catBuy > 0) return catBuy;
      const catSell = Math.max(0, Number(catItem.sellPrice) || 0);
      if (catSell > 0) return catSell;
    }
    return 0;
  };

  const eligibleRoutineMaterials = resolvedMaterials.filter(
    (m) =>
      isRoutineLowStock(m) &&
      !isCommonSmeltedIngot(m) &&
      matchesParchmentVariationRoutine(m, variation.id)
  );

  const lowStockRows = eligibleRoutineMaterials
    .filter((m) => priceModes[m.id] !== 'omit')
    .map((m) => {
      const stock = Number(m.stock) || 0;
      const min = Math.max(1, Number(m.lowThreshold ?? 5));
      const needQty = getSuggestedRestockQty(m, 0);
      const rawUnitPrice = resolveMyUnitPrice(m);
      const askAtForge = priceModes[m.id] === 'ask';
      const unitPrice = askAtForge ? 0 : rawUnitPrice;
      return {
        matId: m.id,
        name: m.name,
        category: m.category || '',
        needQty,
        currentStock: stock,
        rawUnitPrice,
        askAtForge,
        unitPrice,
        estGold: askAtForge ? 0 : Math.round(needQty * rawUnitPrice),
        priority: stock === 0 ? 'urgent' : stock <= Math.ceil(min / 2) ? 'high' : 'normal'
      };
    })
    .filter((r) => r.needQty > 0)
    .sort((a, b) => {
      const rank = { urgent: 0, high: 1, normal: 2 };
      if (rank[a.priority] !== rank[b.priority]) return rank[a.priority] - rank[b.priority];
      if (a.currentStock !== b.currentStock) return a.currentStock - b.currentStock;
      return b.needQty - a.needQty;
    });

  // Open-bounty scarce materials (Malachite & Dwarven): filtered by profession variation
  const openBountyOrder = [
    'mat_dwemer_plate',
    'mat_dwarven_ingot',
    'mat_malachite_ore',
    'mat_malachite_ingot'
  ];
  const defaultBountyOrder = [
    'mat_malachite_ore',
    'mat_malachite_ingot',
    'mat_dwemer_plate',
    'mat_dwarven_ingot'
  ];
  const orderList = variation.id === 'delvers' ? openBountyOrder : defaultBountyOrder;

  const eligibleBountyMaterials = resolvedMaterials.filter(
    (m) => isOpenBountyMaterial(m) && matchesParchmentVariationBounty(m, variation.id)
  );

  const openBountyItems = eligibleBountyMaterials
    .filter((m) => priceModes[m.id] !== 'omit')
    .map((m) => {
      const rawUnitPrice = resolveMyUnitPrice(m);
      const askAtForge = priceModes[m.id] === 'ask';
      return {
        matId: m.id,
        name: m.name,
        category: m.category || '',
        rawUnitPrice,
        askAtForge,
        unitPrice: askAtForge ? 0 : rawUnitPrice
      };
    })
    .sort((a, b) => {
      const ia = orderList.indexOf(a.matId);
      const ib = orderList.indexOf(b.matId);
      if (ia === -1 && ib === -1) return a.name.localeCompare(b.name);
      if (ia === -1) return 1;
      if (ib === -1) return -1;
      return ia - ib;
    });

  const omittedSeen = new Set();
  const omittedItems = [];
  eligibleRoutineMaterials.forEach((m) => {
    if (priceModes[m.id] !== 'omit' || omittedSeen.has(m.id)) return;
    omittedSeen.add(m.id);
    omittedItems.push({
      matId: m.id,
      name: m.name,
      category: m.category || '',
      rawUnitPrice: resolveMyUnitPrice(m),
      kind: 'routine',
      needQty: getSuggestedRestockQty(m, 0)
    });
  });
  eligibleBountyMaterials.forEach((m) => {
    if (priceModes[m.id] !== 'omit' || omittedSeen.has(m.id)) return;
    omittedSeen.add(m.id);
    omittedItems.push({
      matId: m.id,
      name: m.name,
      category: m.category || '',
      rawUnitPrice: resolveMyUnitPrice(m),
      kind: 'bounty',
      needQty: 0
    });
  });

  const combined = lowStockRows;
  const sourceLabel = variation.sourceLabel;

  const totalFound = combined.length;
  const sliced = maxItems > 0 ? combined.slice(0, maxItems) : combined;
  const hiddenCount = Math.max(0, totalFound - sliced.length);
  const totalUnits = sliced.reduce((s, r) => s + r.needQty, 0);
  const totalEstGold = sliced.reduce((s, r) => s + r.estGold, 0);

  const unpricedCount =
    sliced.filter((r) => !r.askAtForge && r.rawUnitPrice <= 0).length +
    openBountyItems.filter((r) => !r.askAtForge && r.rawUnitPrice <= 0).length;
  const askAtForgeCount =
    sliced.filter((r) => r.askAtForge).length +
    openBountyItems.filter((r) => r.askAtForge).length;

  return {
    variationId: variation.id,
    variation,
    items: sliced,
    openBountyItems,
    omittedItems,
    omittedCount: omittedItems.length,
    totalFound,
    hiddenCount,
    totalUnits,
    totalEstGold,
    unpricedCount,
    askAtForgeCount,
    sourceLabel,
    hasLowStock: lowStockRows.length > 0
  };
}

/**
 * Draws an aged parchment polygon with subtle hand-torn deckled edges.
 */
function traceDeckledRect(ctx, x, y, w, h, rand, jitter = 3.0) {
  const step = 18;
  ctx.beginPath();
  ctx.moveTo(x, y);
  for (let px = x + step; px < x + w; px += step) {
    ctx.lineTo(px, y + (rand() - 0.5) * jitter);
  }
  ctx.lineTo(x + w, y);
  for (let py = y + step; py < y + h; py += step) {
    ctx.lineTo(x + w + (rand() - 0.5) * jitter, py);
  }
  ctx.lineTo(x + w, y + h);
  for (let px = x + w - step; px > x; px -= step) {
    ctx.lineTo(px, y + h + (rand() - 0.5) * jitter);
  }
  ctx.lineTo(x, y + h);
  for (let py = y + h - step; py > y; py -= step) {
    ctx.lineTo(x + (rand() - 0.5) * jitter, py);
  }
  ctx.closePath();
}

/**
 * Renders the Jorrvaskr & Skyforge Supply Requisition onto a high-DPI HTMLCanvasElement.
 * Uses dynamic text wrapping and measured section heights so text never overflows or collides.
 */
export function renderParchmentNoticeCanvas({
  items = [],
  openBountyItems = [],
  hiddenCount = 0,
  totalUnits = 0,
  totalEstGold = 0,
  sourceLabel,
  variationId = 'all',
  showPrices = true,
  workerNote = ''
}) {
  const variation = getParchmentVariation(variationId);
  const resolvedSourceLabel = sourceLabel || variation.sourceLabel;
  const accentColor = variation.accentColor || '#7c1e16';
  const showRareCallout = Boolean(variation.rareTitle && variation.rareText);
  const skipEmptyRoutineBox =
    items.length === 0 && variation.id === 'delvers' && openBountyItems.length > 0;

  const width = 860;
  const margin = 24;
  const contentLeft = margin + 52;
  const contentRight = width - margin - 52;
  const contentWidth = contentRight - contentLeft;

  // Measure wrapped text blocks first so canvas height is exact
  const measureCanvas = document.createElement('canvas');
  const mCtx = measureCanvas.getContext('2d');

  const trimmedNote = String(workerNote || '').trim();
  mCtx.font = 'italic bold 13px Georgia, "Times New Roman", serif';
  const noteLines = trimmedNote ? wrapText(mCtx, `“${trimmedNote}”`, contentWidth - 44) : [];

  mCtx.font = 'italic 13px Georgia, "Times New Roman", serif';
  const rareLines = showRareCallout ? wrapText(mCtx, variation.rareText, contentWidth - 48) : [];

  const footerTextMaxW = contentWidth - 16;
  mCtx.font = 'bold 15px Georgia, "Times New Roman", serif';
  const summaryRaw =
    items.length > 0
      ? `${variation.id === 'all' ? 'Routine Requisition' : `${variation.label} Requisition`}: ${totalUnits.toLocaleString()} units across ${items.length} ${
          items.length === 1 ? 'supply' : 'supplies'
        }${showPrices && totalEstGold > 0 ? `  •  Est. Coin: ~${fmtGold(totalEstGold)}` : ''}`
      : variation.emptySummary;
  const summaryLines = wrapText(mCtx, summaryRaw, footerTextMaxW);

  mCtx.font = 'italic 12.5px Georgia, "Times New Roman", serif';
  const deliveryLines = wrapText(mCtx, variation.deliveryText, footerTextMaxW);

  // Section heights
  const headerHeight = 138;
  const tableHeaderHeight = 32;
  const rowHeight = 46;
  const emptyHeight = skipEmptyRoutineBox ? 0 : 86;
  const hiddenRowHeight = hiddenCount > 0 ? 28 : 0;

  const mainBodyHeight =
    items.length > 0
      ? tableHeaderHeight + items.length * rowHeight + hiddenRowHeight
      : emptyHeight;

  const bountyRows = openBountyItems.length > 0 ? Math.ceil(openBountyItems.length / 2) : 0;
  const bountyCardH = 44;
  const bountyGap = 8;
  const bountyBoxHeight =
    bountyRows > 0 ? 48 + bountyRows * bountyCardH + (bountyRows - 1) * bountyGap + 14 : 0;
  const bountyTopGap = skipEmptyRoutineBox ? 4 : 16;
  const bountySectionTotal = bountyRows > 0 ? bountyTopGap + bountyBoxHeight : 0;

  const noteBoxHeight = noteLines.length > 0 ? 20 + noteLines.length * 18 : 0;
  const noteSectionTotal = noteLines.length > 0 ? 14 + noteBoxHeight : 0;

  const rareBoxHeight = showRareCallout ? 36 + rareLines.length * 18 + 10 : 0;
  const rareSectionTotal = showRareCallout ? 14 + rareBoxHeight : 0;

  const footerContentHeight = 26 + summaryLines.length * 20 + 4 + deliveryLines.length * 17 + 8;
  const footerTotal = 20 + footerContentHeight + 18;

  const height =
    margin * 2 +
    headerHeight +
    mainBodyHeight +
    bountySectionTotal +
    noteSectionTotal +
    rareSectionTotal +
    footerTotal;

  const dpr = 2;
  const canvas = document.createElement('canvas');
  canvas.width = width * dpr;
  canvas.height = height * dpr;
  const ctx = canvas.getContext('2d');
  ctx.scale(dpr, dpr);

  const variationSeedOffset = PARCHMENT_VARIATIONS.findIndex((v) => v.id === variation.id) * 733;
  const seed =
    items.length * 9187 +
    openBountyItems.length * 313 +
    totalUnits * 131 +
    variationSeedOffset +
    42;
  const rand = mulberry32(seed);

  // 1. Dark weathered timber backdrop
  ctx.fillStyle = '#14100d';
  ctx.fillRect(0, 0, width, height);

  // Parchment base with drop shadow
  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.65)';
  ctx.shadowBlur = 22;
  ctx.shadowOffsetY = 6;
  traceDeckledRect(ctx, margin, margin, width - margin * 2, height - margin * 2, rand, 3.2);
  const bgGrad = ctx.createRadialGradient(
    width * 0.48,
    height * 0.35,
    40,
    width * 0.5,
    height * 0.5,
    Math.max(width, height) * 0.72
  );
  bgGrad.addColorStop(0, '#f6e8c7');
  bgGrad.addColorStop(0.55, '#ead4a4');
  bgGrad.addColorStop(0.88, '#d5b67e');
  bgGrad.addColorStop(1, '#bb955b');
  ctx.fillStyle = bgGrad;
  ctx.fill();
  ctx.restore();

  // Clip textures inside deckled paper
  ctx.save();
  traceDeckledRect(
    ctx,
    margin,
    margin,
    width - margin * 2,
    height - margin * 2,
    mulberry32(seed),
    3.2
  );
  ctx.clip();

  // Tea-stain / age patches
  for (let i = 0; i < 16; i++) {
    const sx = margin + rand() * (width - margin * 2);
    const sy = margin + rand() * (height - margin * 2);
    const sr = 45 + rand() * 115;
    const stain = ctx.createRadialGradient(sx, sy, 5, sx, sy, sr);
    stain.addColorStop(0, `rgba(122, 78, 32, ${(0.03 + rand() * 0.04).toFixed(3)})`);
    stain.addColorStop(1, 'rgba(122, 78, 32, 0)');
    ctx.fillStyle = stain;
    ctx.beginPath();
    ctx.arc(sx, sy, sr, 0, Math.PI * 2);
    ctx.fill();
  }

  // Fine paper grain
  for (let i = 0; i < 900; i++) {
    const gx = margin + rand() * (width - margin * 2);
    const gy = margin + rand() * (height - margin * 2);
    const alpha = 0.025 + rand() * 0.055;
    ctx.fillStyle =
      rand() > 0.35 ? `rgba(74, 46, 20, ${alpha})` : `rgba(255, 248, 228, ${alpha})`;
    ctx.fillRect(gx, gy, 1 + rand() * 1.8, 1 + rand() * 1.2);
  }

  // Burnt edge vignette
  const edgeGrad = ctx.createRadialGradient(
    width / 2,
    height / 2,
    Math.min(width, height) * 0.32,
    width / 2,
    height / 2,
    Math.max(width, height) * 0.66
  );
  edgeGrad.addColorStop(0, 'rgba(70, 40, 12, 0)');
  edgeGrad.addColorStop(1, 'rgba(66, 36, 10, 0.26)');
  ctx.fillStyle = edgeGrad;
  ctx.fillRect(margin, margin, width - margin * 2, height - margin * 2);

  // 2. Ornate Double Ink Frame
  const inset1 = margin + 16;
  const inset2 = margin + 22;
  ctx.strokeStyle = 'rgba(74, 45, 20, 0.72)';
  ctx.lineWidth = 2;
  ctx.strokeRect(inset1, inset1, width - inset1 * 2, height - inset1 * 2);

  ctx.strokeStyle = 'rgba(74, 45, 20, 0.42)';
  ctx.lineWidth = 1;
  ctx.strokeRect(inset2, inset2, width - inset2 * 2, height - inset2 * 2);

  const corners = [
    [inset1, inset1],
    [width - inset1, inset1],
    [inset1, height - inset1],
    [width - inset1, height - inset1]
  ];
  ctx.fillStyle = '#5c3a1d';
  corners.forEach(([cx, cy]) => {
    ctx.beginPath();
    ctx.moveTo(cx, cy - 5);
    ctx.lineTo(cx + 5, cy);
    ctx.lineTo(cx, cy + 5);
    ctx.lineTo(cx - 5, cy);
    ctx.closePath();
    ctx.fill();
  });

  // 3. Header
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = accentColor;
  ctx.font = 'bold 11px Georgia, "Times New Roman", serif';
  ctx.fillText('JORRVASKR  •  THE SKYFORGE OF WHITERUN', width / 2, margin + 50);

  ctx.fillStyle = '#241409';
  const titleText = variation.title;
  const titleFontSize = titleText.length > 36 ? 25 : 28;
  ctx.font = `bold ${titleFontSize}px Georgia, "Times New Roman", serif`;
  ctx.fillText(titleText, width / 2, margin + 81);

  ctx.fillStyle = '#6b4220';
  ctx.font = 'italic 13px Georgia, "Times New Roman", serif';
  ctx.fillText(
    `Posted at the Mead Hall of Jorrvaskr  •  ${resolvedSourceLabel}  •  ${formatReadableDate()}`,
    width / 2,
    margin + 103
  );

  // Ornamental divider
  const divY = margin + 122;
  ctx.strokeStyle = 'rgba(84, 52, 24, 0.55)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(contentLeft, divY);
  ctx.lineTo(width / 2 - 14, divY);
  ctx.moveTo(width / 2 + 14, divY);
  ctx.lineTo(contentRight, divY);
  ctx.stroke();

  ctx.fillStyle = accentColor;
  ctx.beginPath();
  ctx.moveTo(width / 2, divY - 5);
  ctx.lineTo(width / 2 + 6, divY);
  ctx.lineTo(width / 2, divY + 5);
  ctx.lineTo(width / 2 - 6, divY);
  ctx.closePath();
  ctx.fill();

  // 4. Priority Supplies Table (public-safe — no internal vault stock or targets)
  let curY = margin + headerHeight;

  if (items.length === 0) {
    if (!skipEmptyRoutineBox) {
      ctx.fillStyle = '#3b2412';
      ctx.font = 'bold 17px Georgia, "Times New Roman", serif';
      ctx.textAlign = 'center';
      ctx.fillText(variation.emptyTitle, width / 2, curY + 38);
      ctx.fillStyle = '#6e4927';
      ctx.font = 'italic 13px Georgia, "Times New Roman", serif';
      ctx.fillText(variation.emptySubtitle, width / 2, curY + 62);
      curY += emptyHeight;
    }
  } else {
    const colNeedX = showPrices ? contentRight - 224 : contentRight - 12;
    const colEachX = contentRight - 114;
    const colGoldX = contentRight - 8;
    const maxNameW = (showPrices ? colNeedX - 88 : colNeedX - 88) - (contentLeft + 84);

    ctx.fillStyle = '#694322';
    ctx.font = 'bold 10.5px Georgia, "Times New Roman", serif';
    ctx.textAlign = 'left';
    ctx.fillText('PRIORITY & RESOURCE', contentLeft + 6, curY + 18);
    ctx.textAlign = 'right';
    ctx.fillText('QTY NEEDED', colNeedX, curY + 18);
    if (showPrices) {
      ctx.fillText('PAY / EACH', colEachX, curY + 18);
      ctx.fillText('EST. TOTAL', colGoldX, curY + 18);
    }

    ctx.strokeStyle = 'rgba(74, 45, 20, 0.48)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(contentLeft, curY + 27);
    ctx.lineTo(contentRight, curY + 27);
    ctx.stroke();

    curY += tableHeaderHeight;

    items.forEach((item, idx) => {
      const rowTop = curY;
      const rowMid = rowTop + rowHeight / 2;
      const isUrgent = item.priority === 'urgent';
      const isHigh = item.priority === 'high';

      if (isUrgent) {
        ctx.fillStyle = 'rgba(155, 34, 24, 0.075)';
        ctx.fillRect(contentLeft, rowTop + 2, contentWidth, rowHeight - 4);
      } else if (idx % 2 === 1) {
        ctx.fillStyle = 'rgba(92, 58, 29, 0.045)';
        ctx.fillRect(contentLeft, rowTop + 2, contentWidth, rowHeight - 4);
      }

      // Priority stamp
      const badgeText = isUrgent ? 'URGENT' : isHigh ? 'HIGH' : 'NEEDED';
      const badgeW = 64;
      const badgeH = 20;
      const badgeX = contentLeft + 6;
      const badgeY = rowMid - badgeH / 2;

      ctx.strokeStyle = isUrgent ? '#8c1f17' : isHigh ? '#9a5414' : '#6c4d2e';
      ctx.fillStyle = isUrgent
        ? 'rgba(140, 31, 23, 0.13)'
        : isHigh
        ? 'rgba(154, 84, 20, 0.12)'
        : 'rgba(108, 77, 46, 0.1)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.roundRect(badgeX, badgeY, badgeW, badgeH, 4);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = isUrgent ? '#8c1f17' : isHigh ? '#87450c' : '#573b1f';
      ctx.font = 'bold 9.5px Georgia, "Times New Roman", serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(badgeText, badgeX + badgeW / 2, rowMid + 0.5);

      // Material name & category only (no internal stock or targets!)
      const textX = badgeX + badgeW + 14;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';
      ctx.fillStyle = '#211308';
      ctx.font = 'bold 16px Georgia, "Times New Roman", serif';
      ctx.fillText(truncateText(ctx, item.name, maxNameW), textX, rowTop + 21);

      if (item.category) {
        ctx.fillStyle = '#6c4928';
        ctx.font = 'italic 11.5px Georgia, "Times New Roman", serif';
        ctx.fillText(item.category, textX, rowTop + 37);
      }

      // Quantity Needed
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = isUrgent ? '#8c1f17' : '#2b180a';
      ctx.font = 'bold 18px Georgia, "Times New Roman", serif';
      ctx.fillText(`+${item.needQty.toLocaleString()}`, colNeedX, rowMid);

      // Dedicated Pay / Each + Est. Total columns using the user's configured prices
      if (showPrices) {
        if (item.unitPrice > 0) {
          ctx.fillStyle = '#5c2d0c';
          ctx.font = 'bold 15px Georgia, "Times New Roman", serif';
          ctx.fillText(`${item.unitPrice.toLocaleString()}g / ea`, colEachX, rowMid);

          ctx.fillStyle = '#2b180a';
          ctx.font = 'bold 14.5px Georgia, "Times New Roman", serif';
          ctx.fillText(`~${fmtGold(item.estGold)}`, colGoldX, rowMid);
        } else {
          ctx.fillStyle = '#7a5937';
          ctx.font = 'italic 12px Georgia, "Times New Roman", serif';
          ctx.fillText('Ask at Forge', colEachX, rowMid);
          ctx.fillText('—', colGoldX, rowMid);
        }
      }

      ctx.strokeStyle = 'rgba(84, 52, 24, 0.2)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(contentLeft, rowTop + rowHeight);
      ctx.lineTo(contentRight, rowTop + rowHeight);
      ctx.stroke();

      curY += rowHeight;
    });

    if (hiddenCount > 0) {
      ctx.textBaseline = 'alphabetic';
      ctx.fillStyle = '#6e4724';
      ctx.font = 'italic 12px Georgia, "Times New Roman", serif';
      ctx.textAlign = 'center';
      ctx.fillText(
        `+ ${hiddenCount} additional routine ${
          hiddenCount === 1 ? 'supply' : 'supplies'
        } also accepted at The Skyforge`,
        width / 2,
        curY + 19
      );
      curY += hiddenRowHeight;
    }
  }

  // 5. Open Bounty Section — Profession-filtered (Any Quantity + Per-Unit Pay)
  if (openBountyItems.length > 0) {
    curY += bountyTopGap;
    const boxTop = curY;

    ctx.fillStyle = 'rgba(82, 54, 24, 0.075)';
    ctx.strokeStyle = 'rgba(92, 58, 29, 0.45)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.roundRect(contentLeft, boxTop, contentWidth, bountyBoxHeight, 6);
    ctx.fill();
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = '#5c3211';
    ctx.font = 'bold 11px Georgia, "Times New Roman", serif';
    ctx.fillText(
      `◆  ${variation.bountyTitle || 'OPEN BOUNTY (BUYING ANY QUANTITY)'}  ◆`,
      width / 2,
      boxTop + 20
    );

    ctx.fillStyle = '#6e4a28';
    ctx.font = 'italic 11.5px Georgia, "Times New Roman", serif';
    ctx.fillText(
      'No set limit — bring as much as you can gather. Coin paid per piece at The Skyforge.',
      width / 2,
      boxTop + 37
    );

    const gridPadX = 14;
    const colGap = 10;
    const cardW = (contentWidth - gridPadX * 2 - colGap) / 2;
    const gridStartY = boxTop + 48;

    openBountyItems.forEach((bItem, i) => {
      const col = i % 2;
      const row = Math.floor(i / 2);
      const cardX = contentLeft + gridPadX + col * (cardW + colGap);
      const cardY = gridStartY + row * (bountyCardH + bountyGap);

      ctx.fillStyle = 'rgba(246, 232, 199, 0.55)';
      ctx.strokeStyle = 'rgba(92, 58, 29, 0.3)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(cardX, cardY, cardW, bountyCardH, 4);
      ctx.fill();
      ctx.stroke();

      // Left: Item name + category
      const rightColW = showPrices ? 112 : 68;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';
      ctx.fillStyle = '#241409';
      ctx.font = 'bold 13.5px Georgia, "Times New Roman", serif';
      ctx.fillText(
        truncateText(ctx, bItem.name, cardW - rightColW - 18),
        cardX + 10,
        cardY + 19
      );

      ctx.fillStyle = '#734e2a';
      ctx.font = 'italic 10.5px Georgia, "Times New Roman", serif';
      ctx.fillText(bItem.category, cardX + 10, cardY + 34);

      // Right: Any Qty + Per-unit pay from user's configured prices
      ctx.textAlign = 'right';
      if (showPrices) {
        ctx.fillStyle = bItem.unitPrice > 0 ? '#7c1e16' : '#7a5937';
        ctx.font =
          bItem.unitPrice > 0
            ? 'bold 13.5px Georgia, "Times New Roman", serif'
            : 'italic 12px Georgia, "Times New Roman", serif';
        ctx.fillText(
          bItem.unitPrice > 0 ? `${bItem.unitPrice.toLocaleString()}g / ea` : 'Ask at Forge',
          cardX + cardW - 10,
          cardY + 19
        );
        ctx.fillStyle = '#5c3a1d';
        ctx.font = 'bold 10px Georgia, "Times New Roman", serif';
        ctx.fillText('ANY QTY', cardX + cardW - 10, cardY + 34);
      } else {
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#7c1e16';
        ctx.font = 'bold 12px Georgia, "Times New Roman", serif';
        ctx.fillText('ANY QTY', cardX + cardW - 10, cardY + bountyCardH / 2);
      }
    });

    curY += bountyBoxHeight;
  }

  // 6. Optional Note from Jorrvaskr (wrapped cleanly)
  if (noteLines.length > 0) {
    curY += 14;
    ctx.fillStyle = 'rgba(74, 45, 20, 0.08)';
    ctx.strokeStyle = 'rgba(74, 45, 20, 0.35)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(contentLeft, curY, contentWidth, noteBoxHeight, 6);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#331d0c';
    ctx.font = 'italic bold 13px Georgia, "Times New Roman", serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    noteLines.forEach((line, i) => {
      ctx.fillText(line, width / 2, curY + 20 + i * 18);
    });
    curY += noteBoxHeight;
  }

  // 7. Rare Materials Callout (only shown for variations that include rare finds)
  if (showRareCallout) {
    curY += 14;
    ctx.fillStyle = variation.calloutFill || 'rgba(128, 36, 24, 0.085)';
    ctx.strokeStyle = variation.calloutBorder || 'rgba(128, 36, 24, 0.48)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.roundRect(contentLeft, curY, contentWidth, rareBoxHeight, 6);
    ctx.fill();
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = accentColor;
    ctx.font = 'bold 11px Georgia, "Times New Roman", serif';
    ctx.fillText(`✦  ${variation.rareTitle}  ✦`, width / 2, curY + 21);

    ctx.fillStyle = '#331d0c';
    ctx.font = 'italic 13px Georgia, "Times New Roman", serif';
    rareLines.forEach((line, i) => {
      ctx.fillText(line, width / 2, curY + 41 + i * 18);
    });
    curY += rareBoxHeight;
  }

  // 8. Footer
  const footerTop = curY + 20;
  ctx.strokeStyle = 'rgba(74, 45, 20, 0.5)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(contentLeft, footerTop);
  ctx.lineTo(contentRight, footerTop);
  ctx.stroke();

  let fY = footerTop + 26;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';

  ctx.fillStyle = '#241409';
  ctx.font = 'bold 15px Georgia, "Times New Roman", serif';
  summaryLines.forEach((line) => {
    ctx.fillText(line, width / 2, fY);
    fY += 20;
  });

  fY += 4;
  ctx.fillStyle = '#5c3a1d';
  ctx.font = 'italic 12.5px Georgia, "Times New Roman", serif';
  deliveryLines.forEach((line) => {
    ctx.fillText(line, width / 2, fY);
    fY += 17;
  });

  ctx.restore();
  return canvas;
}

export function canvasToPngBlob(canvas) {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('Could not export parchment image.'));
    }, 'image/png');
  });
}

/**
 * Copies a rendered parchment canvas to the system clipboard as a PNG image.
 */
export async function copyParchmentCanvasToClipboard(canvas) {
  if (
    typeof navigator === 'undefined' ||
    !navigator.clipboard ||
    typeof navigator.clipboard.write !== 'function' ||
    typeof window.ClipboardItem === 'undefined'
  ) {
    return { ok: false, reason: 'unsupported' };
  }

  try {
    const blobPromise = canvasToPngBlob(canvas);
    await navigator.clipboard.write([new window.ClipboardItem({ 'image/png': blobPromise })]);
    return { ok: true };
  } catch (err) {
    return { ok: false, reason: err?.message || 'clipboard_denied' };
  }
}

export async function downloadParchmentCanvas(canvas, filename = 'skyforge-restock-parchment.png') {
  const blob = await canvasToPngBlob(canvas);
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * Formats a clean, plain-ASCII text version of the Skyforge restock notice
 * suitable for pasting directly into in-game chat or notice boards.
 */
export function buildParchmentInGameText({
  items = [],
  openBountyItems = [],
  hiddenCount = 0,
  variationId = 'all',
  showPrices = true,
  workerNote = ''
}) {
  const variation = getParchmentVariation(variationId);
  const lines = [variation.plainTitle];

  if (items.length === 0) {
    if (variation.id !== 'delvers' || openBountyItems.length === 0) {
      lines.push(variation.emptySummary);
    }
  } else {
    items.forEach((item) => {
      const pricePart = showPrices
        ? item.unitPrice > 0
          ? ` (${item.unitPrice}g/ea)`
          : ' (Ask at Forge)'
        : '';
      lines.push(`- ${item.name}: x${item.needQty}${pricePart}`);
    });
    if (hiddenCount > 0) {
      lines.push(`+ ${hiddenCount} more routine supplies also accepted.`);
    }
  }

  if (openBountyItems.length > 0) {
    const bountyList = openBountyItems
      .map((b) => {
        if (!showPrices) return b.name;
        return b.unitPrice > 0 ? `${b.name} (${b.unitPrice}g/ea)` : `${b.name} (Ask at Forge)`;
      })
      .join(', ');
    lines.push(`Open Bounty (Any Qty): ${bountyList}`);
  }

  if (variation.plainRareLine) {
    lines.push(variation.plainRareLine);
  }

  const trimmedNote = String(workerNote || '').trim();
  if (trimmedNote) {
    lines.push(`Note: ${trimmedNote}`);
  }

  lines.push(variation.plainDeliveryText);
  return lines.join('\n');
}

export async function copyTextToClipboard(text) {
  try {
    if (navigator?.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return { ok: true };
    }
  } catch {
    // fall through to textarea fallback
  }

  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(ta);
    return { ok };
  } catch {
    return { ok: false };
  }
}
