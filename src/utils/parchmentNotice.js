import { buildSalesResourceForecast } from './forecasting.js';
import {
  isRareMaterial,
  isRoutineLowStock,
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
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric'
  });
}

/**
 * Builds a ranked list of what the Skyforge needs most for workers/miners.
 * Combines Forecast shortfalls (if sales/pending orders exist) and Low-Stock vault materials.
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
    .filter((row) => row.shortfall > 0 && !isRareMaterial(row.material) && !isRareMaterial(row.matId))
    .map((row) => ({
      matId: row.matId,
      name: row.material.name,
      category: row.material.category || '',
      needQty: row.shortfall,
      currentStock: row.currentStock,
      incomingQty: row.incomingDeliveryQty || 0,
      unitPrice: Number(row.unitCost) || 0,
      estGold: row.estimatedRestockCost || 0,
      priority: row.urgency === 'critical' ? 'urgent' : 'high',
      detail:
        row.daysOfCover < 2 && Number.isFinite(row.daysOfCover)
          ? row.currentStock === 0
            ? 'Out of stock'
            : `${row.daysOfCover.toFixed(1)}d left`
          : row.pendingOrderNeed > 0
          ? `Includes ${row.pendingOrderNeed} for open orders`
          : `Have ${row.currentStock}`
    }));

  const lowStockRows = resolvedMaterials
    .filter((m) => isRoutineLowStock(m))
    .map((m) => {
      const stock = Number(m.stock) || 0;
      const incoming = incomingByMatId[m.id] || 0;
      const min = Math.max(1, Number(m.lowThreshold ?? 5));
      const needQty = getSuggestedRestockQty(m, incoming);
      const unitPrice = Number(m.buyPrice) || 0;
      return {
        matId: m.id,
        name: m.name,
        category: m.category || '',
        needQty,
        currentStock: stock,
        incomingQty: incoming,
        unitPrice,
        estGold: Math.round(needQty * unitPrice),
        priority: stock === 0 ? 'urgent' : stock <= Math.ceil(min / 2) ? 'high' : 'normal',
        detail: stock === 0 ? `Out of stock (Target ${min})` : `Have ${stock} / Target ${min}`
      };
    })
    .filter((r) => r.needQty > 0)
    .sort((a, b) => {
      const rank = { urgent: 0, high: 1, normal: 2 };
      if (rank[a.priority] !== rank[b.priority]) return rank[a.priority] - rank[b.priority];
      if (a.currentStock !== b.currentStock) return a.currentStock - b.currentStock;
      return b.needQty - a.needQty;
    });

  let combined = [];
  let sourceLabel = '';

  if (sourceMode === 'forecast') {
    combined = forecastShortfalls;
    sourceLabel = `${horizonDays}-Day Demand Forecast`;
  } else if (sourceMode === 'low_stock') {
    combined = lowStockRows;
    sourceLabel = 'Low Vault Stock';
  } else {
    // Auto: prioritize Forecast shortfalls first, then append any remaining low-stock vault materials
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
    sourceLabel =
      forecastShortfalls.length > 0
        ? `${horizonDays}-Day Priority & Low Stock`
        : 'Priority Vault Restock';
  }

  const totalFound = combined.length;
  const sliced = maxItems > 0 ? combined.slice(0, maxItems) : combined;
  const hiddenCount = Math.max(0, totalFound - sliced.length);
  const totalUnits = sliced.reduce((s, r) => s + r.needQty, 0);
  const totalEstGold = sliced.reduce((s, r) => s + r.estGold, 0);

  return {
    items: sliced,
    totalFound,
    hiddenCount,
    totalUnits,
    totalEstGold,
    sourceLabel,
    hasForecastShortfalls: forecastShortfalls.length > 0,
    hasLowStock: lowStockRows.length > 0
  };
}

/**
 * Draws an aged parchment polygon with subtle hand-torn deckled edges.
 */
function traceDeckledRect(ctx, x, y, w, h, rand, jitter = 3.2) {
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
 * Draws the Companions & Skyforge Wuuthrad crest with Nordic wing flourishes in iron-gall ink at (cx, cy).
 */
function drawForgeCrest(ctx, cx, cy, scale = 1) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);

  // Subtle flanking Skyforge hawk-wing / shield flourishes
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

    // Small Nordic diamond accent on each wing
    ctx.fillStyle = '#7c2419';
    ctx.beginPath();
    ctx.moveTo(dir * 82, -5);
    ctx.lineTo(dir * 86, -2);
    ctx.lineTo(dir * 82, 1);
    ctx.lineTo(dir * 78, -2);
    ctx.closePath();
    ctx.fill();
  });

  // Outer heraldic Companions shield-diamond
  ctx.strokeStyle = '#5c3a1d';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(0, -26);
  ctx.lineTo(24, -4);
  ctx.lineTo(18, 16);
  ctx.lineTo(0, 26);
  ctx.lineTo(-18, 16);
  ctx.lineTo(-24, -4);
  ctx.closePath();
  ctx.stroke();

  // Inner shield bevel
  ctx.strokeStyle = 'rgba(92, 58, 29, 0.42)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, -21);
  ctx.lineTo(19, -3);
  ctx.lineTo(14, 13);
  ctx.lineTo(0, 21);
  ctx.lineTo(-14, 13);
  ctx.lineTo(-19, -3);
  ctx.closePath();
  ctx.stroke();

  // Wuuthrad axe shaft
  ctx.strokeStyle = '#361f0e';
  ctx.lineWidth = 2.6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, -18);
  ctx.lineTo(0, 19);
  ctx.stroke();

  // Twin curved Wuuthrad axe blades
  ctx.fillStyle = '#4a2b14';
  ctx.beginPath();
  ctx.moveTo(-2, -12);
  ctx.quadraticCurveTo(-16, -15, -15, -1);
  ctx.quadraticCurveTo(-16, 8, -2, 5);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(2, -12);
  ctx.quadraticCurveTo(16, -15, 15, -1);
  ctx.quadraticCurveTo(16, 8, 2, 5);
  ctx.closePath();
  ctx.fill();

  // Crimson pommel jewel
  ctx.fillStyle = '#8b261d';
  ctx.beginPath();
  ctx.arc(0, -18, 2.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

/**
 * Draws a crimson Companions wax seal stamped with Wuuthrad in the bottom-right corner.
 */
function drawWaxSeal(ctx, cx, cy, rand) {
  ctx.save();
  ctx.translate(cx, cy);

  // Subtle drop shadow
  ctx.shadowColor = 'rgba(25, 12, 4, 0.42)';
  ctx.shadowBlur = 8;
  ctx.shadowOffsetX = 2;
  ctx.shadowOffsetY = 3;

  // Irregular wax blob outline
  ctx.beginPath();
  const points = 24;
  for (let i = 0; i <= points; i++) {
    const angle = (i / points) * Math.PI * 2;
    const radius = 31 + (rand() - 0.5) * 3.8;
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

  // Inner pressed ring
  ctx.shadowColor = 'transparent';
  ctx.strokeStyle = 'rgba(245, 200, 140, 0.45)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(0, 0, 22, 0, Math.PI * 2);
  ctx.stroke();

  // Pressed Wuuthrad battleaxe silhouette inside the wax seal
  ctx.strokeStyle = 'rgba(250, 224, 180, 0.82)';
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, -13);
  ctx.lineTo(0, 13);
  ctx.stroke();

  ctx.fillStyle = 'rgba(250, 224, 180, 0.78)';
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
 * Renders the Skyforge Priority Requisition Notice onto a high-DPI HTMLCanvasElement.
 */
export function renderParchmentNoticeCanvas({
  items = [],
  hiddenCount = 0,
  totalUnits = 0,
  totalEstGold = 0,
  sourceLabel = 'Priority Vault Restock',
  showPrices = true,
  workerNote = ''
}) {
  const width = 820;
  const margin = 24;
  const headerHeight = 196;
  const tableHeaderHeight = 36;
  const rowHeight = 52;
  const emptyHeight = 120;
  const noteHeight = workerNote.trim() ? 48 : 0;
  const rareCalloutHeight = 72;
  const hiddenRowHeight = hiddenCount > 0 ? 30 : 0;
  const footerHeight = 118;

  const bodyHeight =
    items.length > 0
      ? tableHeaderHeight + items.length * rowHeight + hiddenRowHeight
      : emptyHeight;
  const height =
    margin * 2 + headerHeight + bodyHeight + noteHeight + rareCalloutHeight + footerHeight;

  const dpr = 2;
  const canvas = document.createElement('canvas');
  canvas.width = width * dpr;
  canvas.height = height * dpr;
  const ctx = canvas.getContext('2d');
  ctx.scale(dpr, dpr);

  const rand = mulberry32(items.length * 9187 + totalUnits * 131 + 42);

  // 1. Dark weathered timber backdrop around deckled paper edges
  ctx.fillStyle = '#14100d';
  ctx.fillRect(0, 0, width, height);

  // Soft shadow behind parchment
  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.65)';
  ctx.shadowBlur = 22;
  ctx.shadowOffsetY = 6;
  traceDeckledRect(ctx, margin, margin, width - margin * 2, height - margin * 2, rand, 3.6);
  const bgGrad = ctx.createRadialGradient(
    width * 0.48,
    height * 0.35,
    40,
    width * 0.5,
    height * 0.5,
    Math.max(width, height) * 0.72
  );
  bgGrad.addColorStop(0, '#f5e7c4');
  bgGrad.addColorStop(0.55, '#e8d1a0');
  bgGrad.addColorStop(0.88, '#d4b47c');
  bgGrad.addColorStop(1, '#ba945a');
  ctx.fillStyle = bgGrad;
  ctx.fill();
  ctx.restore();

  // Clip all aging textures inside the parchment shape
  ctx.save();
  traceDeckledRect(ctx, margin, margin, width - margin * 2, height - margin * 2, mulberry32(items.length * 9187 + totalUnits * 131 + 42), 3.6);
  ctx.clip();

  // Subtle tea-stain / age patches
  for (let i = 0; i < 16; i++) {
    const sx = margin + rand() * (width - margin * 2);
    const sy = margin + rand() * (height - margin * 2);
    const sr = 45 + rand() * 110;
    const stain = ctx.createRadialGradient(sx, sy, 5, sx, sy, sr);
    stain.addColorStop(0, `rgba(122, 78, 32, ${(0.03 + rand() * 0.045).toFixed(3)})`);
    stain.addColorStop(1, 'rgba(122, 78, 32, 0)');
    ctx.fillStyle = stain;
    ctx.beginPath();
    ctx.arc(sx, sy, sr, 0, Math.PI * 2);
    ctx.fill();
  }

  // Fine organic paper grain & ink speckles
  for (let i = 0; i < 900; i++) {
    const gx = margin + rand() * (width - margin * 2);
    const gy = margin + rand() * (height - margin * 2);
    const alpha = 0.025 + rand() * 0.06;
    ctx.fillStyle = rand() > 0.35 ? `rgba(74, 46, 20, ${alpha})` : `rgba(255, 248, 228, ${alpha})`;
    ctx.fillRect(gx, gy, 1 + rand() * 1.8, 1 + rand() * 1.2);
  }

  // Darkened burnt parchment edge vignette
  const edgeGrad = ctx.createRadialGradient(
    width / 2,
    height / 2,
    Math.min(width, height) * 0.3,
    width / 2,
    height / 2,
    Math.max(width, height) * 0.65
  );
  edgeGrad.addColorStop(0, 'rgba(70, 40, 12, 0)');
  edgeGrad.addColorStop(1, 'rgba(66, 36, 10, 0.28)');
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

  // Corner diamonds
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

  // 3. Header Section — Jorrvaskr & The Companions
  const contentLeft = margin + 48;
  const contentRight = width - margin - 48;
  const contentWidth = contentRight - contentLeft;

  drawForgeCrest(ctx, width / 2, margin + 54, 0.94);

  ctx.fillStyle = '#7c1e16';
  ctx.font = 'bold 11px Georgia, "Times New Roman", serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText('BY ORDER OF JORRVASKR  •  THE COMPANIONS OF WHITERUN', width / 2, margin + 102);

  ctx.fillStyle = '#241409';
  ctx.font = 'bold 27px Georgia, "Times New Roman", serif';
  ctx.fillText('THE SKYFORGE — SUPPLY REQUISITION', width / 2, margin + 132);

  ctx.fillStyle = '#6b4220';
  ctx.font = 'italic 13.5px Georgia, "Times New Roman", serif';
  ctx.fillText(
    `Posted at the Mead Hall of Jorrvaskr  •  ${sourceLabel}  •  ${formatReadableDate()}`,
    width / 2,
    margin + 155
  );

  // Ornamental Nordic divider
  const divY = margin + 175;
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

  // 4. Priority Table Body
  let curY = margin + headerHeight;

  if (items.length === 0) {
    ctx.fillStyle = '#3b2412';
    ctx.font = 'bold 18px Georgia, "Times New Roman", serif';
    ctx.textAlign = 'center';
    ctx.fillText('Vault Supplies Are Currently Covered!', width / 2, curY + 52);
    ctx.fillStyle = '#6e4927';
    ctx.font = 'italic 14px Georgia, "Times New Roman", serif';
    ctx.fillText('No urgent restock shortages at this time.', width / 2, curY + 80);
    curY += emptyHeight;
  } else {
    // Column headers
    const colNeedX = showPrices ? contentRight - 138 : contentRight - 10;
    const colGoldX = contentRight - 10;

    ctx.fillStyle = '#694322';
    ctx.font = 'bold 11px Georgia, "Times New Roman", serif';
    ctx.textAlign = 'left';
    ctx.fillText('PRIORITY & RESOURCE', contentLeft + 6, curY + 20);
    ctx.textAlign = 'right';
    ctx.fillText('NEEDED', colNeedX, curY + 20);
    if (showPrices) {
      ctx.fillText('EST. PAY', colGoldX, curY + 20);
    }

    ctx.strokeStyle = 'rgba(74, 45, 20, 0.45)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(contentLeft, curY + 30);
    ctx.lineTo(contentRight, curY + 30);
    ctx.stroke();

    curY += tableHeaderHeight;

    items.forEach((item, idx) => {
      const rowTop = curY;
      const isUrgent = item.priority === 'urgent';
      const isHigh = item.priority === 'high';

      // Subtle highlight band on urgent or alternating rows
      if (isUrgent) {
        ctx.fillStyle = 'rgba(155, 34, 24, 0.08)';
        ctx.fillRect(contentLeft, rowTop + 2, contentWidth, rowHeight - 4);
      } else if (idx % 2 === 1) {
        ctx.fillStyle = 'rgba(92, 58, 29, 0.045)';
        ctx.fillRect(contentLeft, rowTop + 2, contentWidth, rowHeight - 4);
      }

      // Priority stamp pill
      const badgeText = isUrgent ? 'URGENT' : isHigh ? 'HIGH' : 'LOW';
      const badgeW = 64;
      const badgeH = 20;
      const badgeX = contentLeft + 6;
      const badgeY = rowTop + 16;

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
      ctx.font = 'bold 10px Georgia, "Times New Roman", serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(badgeText, badgeX + badgeW / 2, badgeY + badgeH / 2 + 0.5);

      // Material name & stock detail
      const textX = badgeX + badgeW + 14;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';
      ctx.fillStyle = '#211308';
      ctx.font = 'bold 17px Georgia, "Times New Roman", serif';
      ctx.fillText(item.name, textX, rowTop + 25);

      const subParts = [item.detail];
      if (item.incomingQty > 0) subParts.push(`+${item.incomingQty} on the way`);
      if (item.category) subParts.unshift(item.category);
      ctx.fillStyle = '#6c4928';
      ctx.font = '12px Georgia, "Times New Roman", serif';
      ctx.fillText(subParts.join('  •  '), textX, rowTop + 42);

      // Needed Quantity (big, bold, scannable)
      ctx.textAlign = 'right';
      ctx.fillStyle = isUrgent ? '#8c1f17' : '#2b180a';
      ctx.font = 'bold 21px Georgia, "Times New Roman", serif';
      ctx.fillText(`+${item.needQty.toLocaleString()}`, colNeedX, rowTop + 32);

      // Price / payout
      if (showPrices) {
        if (item.estGold > 0) {
          ctx.fillStyle = '#382210';
          ctx.font = 'bold 15px Georgia, "Times New Roman", serif';
          ctx.fillText(`~${fmtGold(item.estGold)}`, colGoldX, rowTop + 25);
          ctx.fillStyle = '#734e2a';
          ctx.font = '11px Georgia, "Times New Roman", serif';
          ctx.fillText(`${item.unitPrice}g each`, colGoldX, rowTop + 41);
        } else {
          ctx.fillStyle = '#7a5937';
          ctx.font = 'italic 12px Georgia, "Times New Roman", serif';
          ctx.fillText('Market rate', colGoldX, rowTop + 31);
        }
      }

      // Row divider
      ctx.strokeStyle = 'rgba(84, 52, 24, 0.2)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(contentLeft, rowTop + rowHeight);
      ctx.lineTo(contentRight, rowTop + rowHeight);
      ctx.stroke();

      curY += rowHeight;
    });

    if (hiddenCount > 0) {
      ctx.fillStyle = '#6e4724';
      ctx.font = 'italic 12px Georgia, "Times New Roman", serif';
      ctx.textAlign = 'center';
      ctx.fillText(
        `+ ${hiddenCount} additional lower-priority ${
          hiddenCount === 1 ? 'material' : 'materials'
        } in the Skyforge ledger`,
        width / 2,
        curY + 20
      );
      curY += hiddenRowHeight;
    }
  }

  // Optional Forge Master Note
  if (workerNote.trim()) {
    curY += 10;
    ctx.fillStyle = 'rgba(74, 45, 20, 0.08)';
    ctx.strokeStyle = 'rgba(74, 45, 20, 0.35)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(contentLeft, curY, contentWidth, 34, 6);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#331d0c';
    ctx.font = 'italic bold 13px Georgia, "Times New Roman", serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`“${workerNote.trim()}”`, width / 2, curY + 17);
    ctx.textBaseline = 'alphabetic';
    curY += noteHeight - 10;
  }

  // Permanent Rare Materials Callout (Ebony, Stalhrim & Dragon Scales)
  curY += 12;
  const rareBoxH = 56;
  ctx.fillStyle = 'rgba(116, 44, 24, 0.08)';
  ctx.strokeStyle = 'rgba(128, 36, 24, 0.48)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.roundRect(contentLeft, curY, contentWidth, rareBoxH, 6);
  ctx.fill();
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#7c1e16';
  ctx.font = 'bold 11px Georgia, "Times New Roman", serif';
  ctx.fillText(`✦  ${RARE_MATERIALS_CALLOUT_TITLE}  ✦`, width / 2, curY + 20);

  ctx.fillStyle = '#331d0c';
  ctx.font = 'italic 12.5px Georgia, "Times New Roman", serif';
  ctx.fillText(RARE_MATERIALS_CALLOUT_TEXT, width / 2, curY + 41);
  curY += rareCalloutHeight - 12;

  // 5. Footer + Companions Wax Seal
  const footerTop = curY + 18;
  ctx.strokeStyle = 'rgba(74, 45, 20, 0.5)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(contentLeft, footerTop);
  ctx.lineTo(contentRight, footerTop);
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.fillStyle = '#241409';
  ctx.font = 'bold 15.5px Georgia, "Times New Roman", serif';
  const summaryLine =
    items.length > 0
      ? `Total Requisition: ${totalUnits.toLocaleString()} units across ${items.length} ${
          items.length === 1 ? 'supply' : 'supplies'
        }${showPrices && totalEstGold > 0 ? `   •   Est. Coin: ~${fmtGold(totalEstGold)}` : ''}`
      : 'All Jorrvaskr & Skyforge bins stocked and ready for battle.';
  ctx.fillText(summaryLine, contentLeft + 4, footerTop + 31);

  ctx.fillStyle = '#5c3a1d';
  ctx.font = 'italic 12.5px Georgia, "Times New Roman", serif';
  ctx.fillText(
    'Bring ores, ingots, fuel & pelts up the stone steps behind Jorrvaskr — coin paid at The Skyforge.',
    contentLeft + 4,
    footerTop + 54
  );

  ctx.fillStyle = '#7c1e16';
  ctx.font = 'bold 11px Georgia, "Times New Roman", serif';
  ctx.fillText(
    'FOR HONOR & STEEL  •  SEAL OF THE COMPANIONS',
    contentLeft + 4,
    footerTop + 75
  );

  drawWaxSeal(ctx, contentRight - 36, footerTop + 46, rand);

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
 * Uses a Promise<Blob> inside ClipboardItem so user activation is preserved across async toBlob.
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
