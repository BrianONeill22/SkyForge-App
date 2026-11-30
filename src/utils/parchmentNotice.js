import { buildSalesResourceForecast } from './forecasting.js';
import { SMELTED_MAT_TO_CATALOG_ID } from '../data/seedData.js';
import {
  isCommonSmeltedIngot,
  isOpenBountyMaterial,
  isRoutineLowStock,
  isSpecialTierMaterial,
  getSuggestedRestockQty,
  RARE_MATERIALS_CALLOUT_TITLE,
  RARE_MATERIALS_CALLOUT_TEXT
} from './rareMaterials.js';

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
  sales = [],
  enrichedCatalog = [],
  catalogItems = [],
  resolvedMaterials = [],
  orders = [],
  supplyRecords = [],
  lookbackDays = 14,
  horizonDays = 7,
  expandSmeltedToRaw = true,
  sourceMode = 'auto', // 'auto' | 'forecast' | 'low_stock'
  maxItems = 12
}) {
  const incomingByMatId = {};
  (supplyRecords || []).forEach((rec) => {
    if (rec?.status !== 'pending' || !rec.materialId) return;
    incomingByMatId[rec.materialId] =
      (incomingByMatId[rec.materialId] || 0) + Math.max(0, Number(rec.qty) || 0);
  });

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

  const forecast = buildSalesResourceForecast({
    sales,
    enrichedCatalog,
    catalogItems,
    resolvedMaterials,
    orders,
    supplyRecords,
    lookbackDays,
    horizonDays,
    includePendingOrders: true,
    expandSmeltedToRaw,
    subtractIncomingDeliveries: true
  });

  const forecastShortfalls = forecast.resourceForecast
    .filter(
      (row) =>
        row.shortfall > 0 &&
        !isSpecialTierMaterial(row.material) &&
        !isSpecialTierMaterial(row.matId) &&
        !isCommonSmeltedIngot(row.material) &&
        !isCommonSmeltedIngot(row.matId)
    )
    .map((row) => {
      const unitPrice = resolveMyUnitPrice(row.material, row.unitCost);
      return {
        matId: row.matId,
        name: row.material.name,
        category: row.material.category || '',
        needQty: row.shortfall,
        unitPrice,
        estGold: Math.round(row.shortfall * unitPrice),
        priority: row.urgency === 'critical' ? 'urgent' : 'high'
      };
    });

  const lowStockRows = resolvedMaterials
    .filter((m) => isRoutineLowStock(m) && !isCommonSmeltedIngot(m))
    .map((m) => {
      const stock = Number(m.stock) || 0;
      const incoming = incomingByMatId[m.id] || 0;
      const min = Math.max(1, Number(m.lowThreshold ?? 5));
      const needQty = getSuggestedRestockQty(m, incoming);
      const unitPrice = resolveMyUnitPrice(m);
      return {
        matId: m.id,
        name: m.name,
        category: m.category || '',
        needQty,
        currentStock: stock,
        unitPrice,
        estGold: Math.round(needQty * unitPrice),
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

  // Open-bounty scarce materials (Malachite & Dwarven): always wanted in any quantity
  const openBountyOrder = [
    'mat_malachite_ore',
    'mat_malachite_ingot',
    'mat_dwemer_plate',
    'mat_dwarven_ingot'
  ];
  const openBountyItems = resolvedMaterials
    .filter((m) => isOpenBountyMaterial(m))
    .map((m) => ({
      matId: m.id,
      name: m.name,
      category: m.category || '',
      unitPrice: resolveMyUnitPrice(m)
    }))
    .sort((a, b) => {
      const ia = openBountyOrder.indexOf(a.matId);
      const ib = openBountyOrder.indexOf(b.matId);
      if (ia === -1 && ib === -1) return a.name.localeCompare(b.name);
      if (ia === -1) return 1;
      if (ib === -1) return -1;
      return ia - ib;
    });

  let combined = [];
  let sourceLabel = '';

  if (sourceMode === 'forecast') {
    combined = forecastShortfalls;
    sourceLabel = `${horizonDays}-Day Demand`;
  } else if (sourceMode === 'low_stock') {
    combined = lowStockRows;
    sourceLabel = 'Forge Restock';
  } else {
    const seen = new Set();
    forecastShortfalls.forEach((item) => {
      seen.add(item.matId);
      combined.push(item);
    });
    lowStockRows.forEach((item) => {
      if (!seen.has(item.matId)) {
        seen.add(item.matId);
        combined.push(item);
      }
    });
    sourceLabel = forecastShortfalls.length > 0 ? 'Priority Requisition' : 'Forge Requisition';
  }

  const totalFound = combined.length;
  const sliced = maxItems > 0 ? combined.slice(0, maxItems) : combined;
  const hiddenCount = Math.max(0, totalFound - sliced.length);
  const totalUnits = sliced.reduce((s, r) => s + r.needQty, 0);
  const totalEstGold = sliced.reduce((s, r) => s + r.estGold, 0);

  const unpricedCount =
    sliced.filter((r) => r.unitPrice <= 0).length +
    openBountyItems.filter((r) => r.unitPrice <= 0).length;

  return {
    items: sliced,
    openBountyItems,
    totalFound,
    hiddenCount,
    totalUnits,
    totalEstGold,
    unpricedCount,
    sourceLabel,
    hasForecastShortfalls: forecastShortfalls.length > 0,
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
 * Draws the Companions & Skyforge Wuuthrad crest with Nordic wing flourishes in iron-gall ink.
 */
function drawForgeCrest(ctx, cx, cy, scale = 1) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);

  // Flanking Skyforge hawk-wing flourishes
  ctx.strokeStyle = 'rgba(92, 58, 29, 0.55)';
  ctx.lineWidth = 1.4;
  ctx.lineCap = 'round';
  [-1, 1].forEach((dir) => {
    ctx.beginPath();
    ctx.moveTo(dir * 28, -4);
    ctx.quadraticCurveTo(dir * 52, -16, dir * 74, -8);
    ctx.quadraticCurveTo(dir * 54, -2, dir * 32, 4);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(dir * 30, 5);
    ctx.quadraticCurveTo(dir * 48, 8, dir * 62, 2);
    ctx.stroke();

    ctx.fillStyle = '#7c2419';
    ctx.beginPath();
    ctx.moveTo(dir * 82, -5);
    ctx.lineTo(dir * 86, -2);
    ctx.lineTo(dir * 82, 1);
    ctx.lineTo(dir * 78, -2);
    ctx.closePath();
    ctx.fill();
  });

  // Companions shield-diamond
  ctx.strokeStyle = '#5c3a1d';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(0, -25);
  ctx.lineTo(23, -4);
  ctx.lineTo(17, 15);
  ctx.lineTo(0, 25);
  ctx.lineTo(-17, 15);
  ctx.lineTo(-23, -4);
  ctx.closePath();
  ctx.stroke();

  ctx.strokeStyle = 'rgba(92, 58, 29, 0.42)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, -20);
  ctx.lineTo(18, -3);
  ctx.lineTo(13, 12);
  ctx.lineTo(0, 20);
  ctx.lineTo(-13, 12);
  ctx.lineTo(-18, -3);
  ctx.closePath();
  ctx.stroke();

  // Wuuthrad axe shaft
  ctx.strokeStyle = '#361f0e';
  ctx.lineWidth = 2.6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, -17);
  ctx.lineTo(0, 18);
  ctx.stroke();

  // Twin curved Wuuthrad blades
  ctx.fillStyle = '#4a2b14';
  ctx.beginPath();
  ctx.moveTo(-2, -11);
  ctx.quadraticCurveTo(-15, -14, -14, -1);
  ctx.quadraticCurveTo(-15, 7, -2, 4);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(2, -11);
  ctx.quadraticCurveTo(15, -14, 14, -1);
  ctx.quadraticCurveTo(15, 7, 2, 4);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#8b261d';
  ctx.beginPath();
  ctx.arc(0, -17, 2.4, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

/**
 * Draws a crimson Companions wax seal stamped with Wuuthrad in the bottom-right corner.
 */
function drawWaxSeal(ctx, cx, cy, rand) {
  ctx.save();
  ctx.translate(cx, cy);

  ctx.shadowColor = 'rgba(25, 12, 4, 0.42)';
  ctx.shadowBlur = 8;
  ctx.shadowOffsetX = 2;
  ctx.shadowOffsetY = 3;

  ctx.beginPath();
  const points = 24;
  for (let i = 0; i <= points; i++) {
    const angle = (i / points) * Math.PI * 2;
    const radius = 31 + (rand() - 0.5) * 3.6;
    const px = Math.cos(angle) * radius;
    const py = Math.sin(angle) * radius;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  const waxGrad = ctx.createRadialGradient(-7, -7, 4, 0, 0, 34);
  waxGrad.addColorStop(0, '#b53429');
  waxGrad.addColorStop(0.55, '#8c1f17');
  waxGrad.addColorStop(1, '#5e110c');
  ctx.fillStyle = waxGrad;
  ctx.fill();

  ctx.shadowColor = 'transparent';
  ctx.strokeStyle = 'rgba(245, 200, 140, 0.45)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(0, 0, 22, 0, Math.PI * 2);
  ctx.stroke();

  // Pressed Wuuthrad silhouette
  ctx.strokeStyle = 'rgba(250, 224, 180, 0.85)';
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, -13);
  ctx.lineTo(0, 13);
  ctx.stroke();

  ctx.fillStyle = 'rgba(250, 224, 180, 0.8)';
  ctx.beginPath();
  ctx.moveTo(-1.5, -8);
  ctx.quadraticCurveTo(-11, -10, -10, 0);
  ctx.quadraticCurveTo(-11, 6, -1.5, 4);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(1.5, -8);
  ctx.quadraticCurveTo(11, -10, 10, 0);
  ctx.quadraticCurveTo(11, 6, 1.5, 4);
  ctx.closePath();
  ctx.fill();

  ctx.restore();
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
  sourceLabel = 'Forge Requisition',
  showPrices = true,
  workerNote = ''
}) {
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
  const rareLines = wrapText(mCtx, RARE_MATERIALS_CALLOUT_TEXT, contentWidth - 48);

  const footerTextMaxW = contentWidth - 108; // Guaranteed clearance for wax seal on right
  mCtx.font = 'bold 15px Georgia, "Times New Roman", serif';
  const summaryRaw =
    items.length > 0
      ? `Routine Requisition: ${totalUnits.toLocaleString()} units across ${items.length} ${
          items.length === 1 ? 'supply' : 'supplies'
        }${showPrices && totalEstGold > 0 ? `  •  Est. Coin: ~${fmtGold(totalEstGold)}` : ''}`
      : 'Routine Skyforge bins are stocked — open bounties & rare finds still welcome.';
  const summaryLines = wrapText(mCtx, summaryRaw, footerTextMaxW);

  mCtx.font = 'italic 12.5px Georgia, "Times New Roman", serif';
  const deliveryRaw =
    'Bring ores, ingots, fuel & pelts up the stone steps behind Jorrvaskr — coin paid at The Skyforge.';
  const deliveryLines = wrapText(mCtx, deliveryRaw, footerTextMaxW);

  // Section heights
  const headerHeight = 186;
  const tableHeaderHeight = 32;
  const rowHeight = 46;
  const emptyHeight = 86;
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
  const bountySectionTotal = bountyRows > 0 ? 16 + bountyBoxHeight : 0;

  const noteBoxHeight = noteLines.length > 0 ? 20 + noteLines.length * 18 : 0;
  const noteSectionTotal = noteLines.length > 0 ? 14 + noteBoxHeight : 0;

  const rareBoxHeight = 36 + rareLines.length * 18 + 10;
  const rareSectionTotal = 14 + rareBoxHeight;

  const footerContentHeight = Math.max(
    84,
    summaryLines.length * 20 + 6 + deliveryLines.length * 17 + 22
  );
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

  const seed = items.length * 9187 + openBountyItems.length * 313 + totalUnits * 131 + 42;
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

  // 3. Header — Jorrvaskr & The Companions
  drawForgeCrest(ctx, width / 2, margin + 52, 0.92);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#7c1e16';
  ctx.font = 'bold 11px Georgia, "Times New Roman", serif';
  ctx.fillText('BY ORDER OF JORRVASKR  •  THE COMPANIONS OF WHITERUN', width / 2, margin + 98);

  ctx.fillStyle = '#241409';
  ctx.font = 'bold 28px Georgia, "Times New Roman", serif';
  ctx.fillText('THE SKYFORGE — SUPPLY REQUISITION', width / 2, margin + 129);

  ctx.fillStyle = '#6b4220';
  ctx.font = 'italic 13px Georgia, "Times New Roman", serif';
  ctx.fillText(
    `Posted at the Mead Hall of Jorrvaskr  •  ${sourceLabel}  •  ${formatReadableDate()}`,
    width / 2,
    margin + 151
  );

  // Ornamental divider
  const divY = margin + 170;
  ctx.strokeStyle = 'rgba(84, 52, 24, 0.55)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(contentLeft, divY);
  ctx.lineTo(width / 2 - 14, divY);
  ctx.moveTo(width / 2 + 14, divY);
  ctx.lineTo(contentRight, divY);
  ctx.stroke();

  ctx.fillStyle = '#8c1f17';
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
    ctx.fillStyle = '#3b2412';
    ctx.font = 'bold 17px Georgia, "Times New Roman", serif';
    ctx.textAlign = 'center';
    ctx.fillText('Routine Forge Supplies Are Currently Covered', width / 2, curY + 38);
    ctx.fillStyle = '#6e4927';
    ctx.font = 'italic 13px Georgia, "Times New Roman", serif';
    ctx.fillText(
      'See Open Bounties and Treasures of the Circle below for standing offers.',
      width / 2,
      curY + 62
    );
    curY += emptyHeight;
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

  // 5. Open Bounty Section — Malachite & Dwarven (Any Quantity + Per-Unit Pay)
  if (openBountyItems.length > 0) {
    curY += 16;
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
      '◆  OPEN BOUNTY — MALACHITE & DWARVEN (BUYING ANY QUANTITY)  ◆',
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

  // 7. Treasures of the Circle Callout (Ebony, Stalhrim & Dragon Scales — wrapped cleanly)
  curY += 14;
  ctx.fillStyle = 'rgba(128, 36, 24, 0.085)';
  ctx.strokeStyle = 'rgba(128, 36, 24, 0.48)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.roundRect(contentLeft, curY, contentWidth, rareBoxHeight, 6);
  ctx.fill();
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#7c1e16';
  ctx.font = 'bold 11px Georgia, "Times New Roman", serif';
  ctx.fillText(`✦  ${RARE_MATERIALS_CALLOUT_TITLE}  ✦`, width / 2, curY + 21);

  ctx.fillStyle = '#331d0c';
  ctx.font = 'italic 13px Georgia, "Times New Roman", serif';
  rareLines.forEach((line, i) => {
    ctx.fillText(line, width / 2, curY + 41 + i * 18);
  });
  curY += rareBoxHeight;

  // 8. Footer + Companions Wax Seal (guaranteed non-overlapping clearance!)
  const footerTop = curY + 20;
  ctx.strokeStyle = 'rgba(74, 45, 20, 0.5)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(contentLeft, footerTop);
  ctx.lineTo(contentRight, footerTop);
  ctx.stroke();

  let fY = footerTop + 26;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';

  ctx.fillStyle = '#241409';
  ctx.font = 'bold 15px Georgia, "Times New Roman", serif';
  summaryLines.forEach((line) => {
    ctx.fillText(line, contentLeft + 2, fY);
    fY += 20;
  });

  fY += 4;
  ctx.fillStyle = '#5c3a1d';
  ctx.font = 'italic 12.5px Georgia, "Times New Roman", serif';
  deliveryLines.forEach((line) => {
    ctx.fillText(line, contentLeft + 2, fY);
    fY += 17;
  });

  fY += 6;
  ctx.fillStyle = '#7c1e16';
  ctx.font = 'bold 10.5px Georgia, "Times New Roman", serif';
  ctx.fillText('FOR HONOR & STEEL  •  SEAL OF THE COMPANIONS', contentLeft + 2, fY);

  const sealCenterY = footerTop + Math.max(46, footerContentHeight / 2);
  drawWaxSeal(ctx, contentRight - 38, sealCenterY, rand);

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
