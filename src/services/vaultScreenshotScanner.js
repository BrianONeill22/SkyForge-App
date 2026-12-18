const GEMINI_KEY_STORAGE = 'skyforge_gemini_api_key';
const GEMINI_MODEL_CANDIDATES = [
  'gemini-3.8-flash',
  'gemini-3.5-flash-lite',
  'gemini-2.5-flash'
];
const MAX_IMAGE_DIMENSION = 2048;

function cleanEnvValue(value) {
  if (typeof value !== 'string') return '';
  const trimmed = value.trim();
  if (!trimmed || (trimmed.startsWith('%VITE_') && trimmed.endsWith('%'))) return '';
  return trimmed;
}

export function getEnvGeminiApiKey() {
  if (typeof window !== 'undefined' && typeof window.__SKYFORGE_GEMINI_KEY__ === 'string') {
    const k = cleanEnvValue(window.__SKYFORGE_GEMINI_KEY__);
    if (k) return k;
  }
  if (typeof import.meta !== 'undefined' && import.meta.env?.VITE_GEMINI_API_KEY) {
    const k = cleanEnvValue(import.meta.env.VITE_GEMINI_API_KEY);
    if (k) return k;
  }
  return '';
}

export function getStoredGeminiApiKey() {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return '';
    return (window.localStorage.getItem(GEMINI_KEY_STORAGE) || '').trim();
  } catch {
    return '';
  }
}

export function saveStoredGeminiApiKey(rawKey) {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    const clean = String(rawKey || '').trim();
    if (!clean) {
      window.localStorage.removeItem(GEMINI_KEY_STORAGE);
    } else {
      window.localStorage.setItem(GEMINI_KEY_STORAGE, clean);
    }
  } catch {
    // ignore storage errors
  }
}

export function resolveGeminiApiKey() {
  return getStoredGeminiApiKey() || getEnvGeminiApiKey();
}

/**
 * Loads a File/Blob image, optionally downscales if > 2048px on either side
 * (keeping crisp text readability for game UIs), and returns base64 data + mimeType.
 */
export async function prepareImageForVision(file) {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Could not read screenshot image.'));
      el.src = objectUrl;
    });

    let { naturalWidth: w, naturalHeight: h } = img;
    const scale = Math.min(1, MAX_IMAGE_DIMENSION / Math.max(w, h, 1));
    const targetW = Math.max(1, Math.round(w * scale));
    const targetH = Math.max(1, Math.round(h * scale));

    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(img, 0, 0, targetW, targetH);

    // Keep PNG for small/crisp UI crops under ~1.2M pixels; use high-quality JPEG for large full-screen captures
    const usePng = targetW * targetH <= 1_200_000 && file.type === 'image/png';
    const mimeType = usePng ? 'image/png' : 'image/jpeg';
    const dataUrl = usePng ? canvas.toDataURL('image/png') : canvas.toDataURL('image/jpeg', 0.9);
    const base64 = dataUrl.split(',')[1] || '';

    return {
      mimeType,
      base64,
      width: targetW,
      height: targetH
    };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

function buildVaultScanPrompt(materials, imageCount) {
  const catalogLines = materials
    .map((m) => `- ${m.id} | ${m.name} (${m.category})`)
    .join('\n');

  return [
    'You are reading crafting material inventory counts from one or more game screenshots (such as Skyrim, SkyUI, or RPG storage chests/inventories) for The Skyforge vault.',
    '',
    'KNOWN VAULT MATERIALS (format: materialId | Name (Category)):',
    catalogLines,
    '',
    'INSTRUCTIONS:',
    '1. Carefully read every visible crafting material, ore, ingot, fuel, coal, charcoal, coke, leather, pelt, hide, gem, dwemer scrap, or scale and its integer quantity.',
    '2. Recognize common game quantity formats: "Iron Ore (142)", "142x Iron Ore", "Iron Ore x142", or a separate quantity/count column next to the item name. If a material has no number next to it, its quantity is 1.',
    '3. Ignore weapons, armor, potions, books, keys, gold/septims, and UI headers/totals.',
    imageCount > 1
      ? '4. Multiple screenshots are attached (scrolled pages of the same chest/inventory). If the exact same item with the exact same count appears at the edge of two screenshots due to scroll overlap, output it ONLY ONCE. If two genuinely separate stacks appear within the same view, sum their quantities.'
      : '4. If the same material appears in multiple stacks in the screenshot, sum their quantities into one entry.',
    '5. Match each item to the closest materialId from KNOWN VAULT MATERIALS (account for minor singular/plural or naming differences like "Corundum Ingot" vs "Refined Corundum", "Dwarven Metal Ingot" vs "Dwarven Ingot", "Refined Malachite" vs "Malachite Ingot", "Refined Moonstone" vs "Moonstone Ingot"). Keep distinct Dwemer scrap types separate (e.g. "Small Dwemer Plate Metal", "Large Dwemer Plate Metal", "Bent Dwemer Scrap Metal", "Solid Dwemer Metal", "Large Dwemer Strut", "Large Decorative Dwemer Strut"). If an item is clearly a crafting material not in the list, set materialId to null.',
    '6. Set confidence to "high" if both name and number are crisp and unambiguous, "medium" if slightly blurry or fuzzy-matched, or "low" if uncertain.',
    '',
    'Return ONLY valid JSON matching this exact schema:',
    '{',
    '  "items": [',
    '    {',
    '      "materialId": "mat_iron_ore" or null,',
    '      "detectedName": "exact text read from screenshot",',
    '      "qty": 142,',
    '      "confidence": "high" | "medium" | "low"',
    '    }',
    '  ]',
    '}'
  ].join('\n');
}

function normalizeName(str) {
  return String(str || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function fallbackMatchMaterial(detectedName, materials) {
  const norm = normalizeName(detectedName);
  if (!norm) return null;

  const exact = materials.find((m) => normalizeName(m.name) === norm);
  if (exact) return exact;

  // Handle common Skyrim / Skyforge naming aliases
  const stripped = norm.replace(/^(refined|raw|smelted)\s+/, '');
  const aliasMatch = materials.find((m) => {
    const mNorm = normalizeName(m.name);
    const mStripped = mNorm.replace(/^(refined|raw|smelted)\s+/, '');
    return mNorm === stripped || mStripped === stripped;
  });
  if (aliasMatch) return aliasMatch;

  return null;
}

function parseJsonResponseText(rawText) {
  const cleaned = String(rawText || '')
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();

  if (!cleaned) {
    throw new Error('The vision model returned an empty response.');
  }

  try {
    return JSON.parse(cleaned);
  } catch {
    const start = cleaned.indexOf('{');
    const end = cleaned.lastIndexOf('}');
    if (start !== -1 && end > start) {
      return JSON.parse(cleaned.slice(start, end + 1));
    }
    throw new Error('Could not parse structured JSON from vision response.');
  }
}

async function callGeminiVision({ apiKey, model, parts }) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    model
  )}:generateContent?key=${encodeURIComponent(apiKey)}`;

  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ role: 'user', parts }],
      generationConfig: {
        temperature: 0.1,
        responseMimeType: 'application/json'
      }
    })
  });

  if (!res.ok) {
    let errMsg = `Gemini API error (${res.status})`;
    try {
      const errBody = await res.json();
      if (errBody?.error?.message) errMsg = errBody.error.message;
    } catch {
      // ignore body parse failure
    }
    const err = new Error(errMsg);
    err.status = res.status;
    throw err;
  }

  const data = await res.json();
  const text = data?.candidates?.[0]?.content?.parts
    ?.map((p) => p.text || '')
    .join('\n')
    .trim();

  if (!text) {
    const blockReason = data?.promptFeedback?.blockReason;
    throw new Error(
      blockReason
        ? `Scan blocked by safety filter (${blockReason}).`
        : 'No text returned from Gemini Vision.'
    );
  }

  return parseJsonResponseText(text);
}

function isModelUnavailableError(err) {
  if (!err) return false;
  if (err.status === 404 || err.status === 503) return true;
  const msg = String(err.message || '').toLowerCase();
  return (
    msg.includes('no longer available') ||
    msg.includes('not found') ||
    msg.includes('not supported for generatecontent') ||
    msg.includes('deprecated')
  );
}

async function discoverFallbackFlashModel(apiKey, triedModels) {
  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(apiKey)}`
    );
    if (!res.ok) return null;
    const data = await res.json();
    const models = Array.isArray(data?.models) ? data.models : [];
    const tried = new Set(triedModels);
    const eligible = models
      .filter(
        (m) =>
          Array.isArray(m.supportedGenerationMethods) &&
          m.supportedGenerationMethods.includes('generateContent') &&
          typeof m.name === 'string'
      )
      .map((m) => m.name.replace(/^models\//, ''))
      .filter((id) => !tried.has(id) && /gemini/i.test(id) && /flash/i.test(id) && !/image|tts|audio/i.test(id));

    // Prefer highest version number first
    eligible.sort((a, b) => b.localeCompare(a, undefined, { numeric: true }));
    return eligible[0] || null;
  } catch {
    return null;
  }
}

/**
 * Scans 1+ screenshots with Gemini Vision and returns matched + unmatched items
 * ready for user review before updating the Vault.
 */
export async function scanVaultScreenshots({ files, materials, apiKey }) {
  const cleanKey = String(apiKey || '').trim();
  if (!cleanKey) {
    throw new Error('Enter your Gemini API key first to scan screenshots.');
  }
  if (!Array.isArray(files) || files.length === 0) {
    throw new Error('Attach or paste at least one screenshot first.');
  }

  const preparedImages = await Promise.all(files.map((f) => prepareImageForVision(f)));
  const promptText = buildVaultScanPrompt(materials, preparedImages.length);

  const parts = [
    { text: promptText },
    ...preparedImages.map((img) => ({
      inlineData: {
        mimeType: img.mimeType,
        data: img.base64
      }
    }))
  ];

  let parsed = null;
  let usedModel = GEMINI_MODEL_CANDIDATES[0];
  let lastError = null;
  const tried = [];

  for (const model of GEMINI_MODEL_CANDIDATES) {
    tried.push(model);
    try {
      usedModel = model;
      parsed = await callGeminiVision({ apiKey: cleanKey, model, parts });
      lastError = null;
      break;
    } catch (err) {
      lastError = err;
      if (isModelUnavailableError(err)) {
        continue;
      }
      throw err;
    }
  }

  // Auto-discover latest active Flash model if all preset IDs were deprecated
  if ((lastError || !parsed) && isModelUnavailableError(lastError)) {
    const discovered = await discoverFallbackFlashModel(cleanKey, tried);
    if (discovered) {
      usedModel = discovered;
      parsed = await callGeminiVision({ apiKey: cleanKey, model: discovered, parts });
      lastError = null;
    }
  }

  if (lastError || !parsed) {
    throw lastError || new Error('Failed to scan screenshot.');
  }

  const matById = {};
  materials.forEach((m) => {
    matById[m.id] = m;
  });

  const rawItems = Array.isArray(parsed.items) ? parsed.items : [];
  const matchedById = new Map();
  const unmatched = [];

  rawItems.forEach((entry) => {
    if (!entry || typeof entry !== 'object') return;
    const detectedName = String(entry.detectedName || '').trim();
    const qty = Math.max(0, Math.round(Number(entry.qty) || 0));
    const confidence = ['high', 'medium', 'low'].includes(entry.confidence)
      ? entry.confidence
      : 'medium';

    if (!detectedName && !entry.materialId) return;

    let mat = entry.materialId && matById[entry.materialId] ? matById[entry.materialId] : null;
    if (!mat && detectedName) {
      mat = fallbackMatchMaterial(detectedName, materials);
    }

    if (mat) {
      const existing = matchedById.get(mat.id);
      if (existing) {
        // Keep the higher quantity if duplicates sneak through, or flag medium confidence
        existing.qty = Math.max(existing.qty, qty);
        if (confidence === 'low' || existing.confidence === 'low') {
          existing.confidence = 'low';
        }
      } else {
        matchedById.set(mat.id, {
          matId: mat.id,
          detectedName: detectedName || mat.name,
          qty,
          confidence
        });
      }
    } else if (detectedName) {
      unmatched.push({
        detectedName,
        qty,
        confidence
      });
    }
  });

  return {
    model: usedModel,
    matched: Array.from(matchedById.values()),
    unmatched
  };
}

function buildRecipeScanPrompt(materials, imageCount) {
  const catalogLines = materials
    .map((m) => `- ${m.id} | ${m.name} (${m.category})`)
    .join('\n');

  return [
    'You are extracting crafting recipes from one or more game screenshots (such as a Skyrim forge/anvil crafting menu, table, or recipe list).',
    'Extract ONLY the recipe/item NAME and the REQUIRED MATERIALS (and their integer quantities). Ignore damage, armor rating, weight, gold value, flavor text, perks, or stats.',
    '',
    'KNOWN VAULT MATERIALS (format: materialId | Name (Category)):',
    catalogLines,
    '',
    'INSTRUCTIONS:',
    '1. Identify every crafting recipe shown whose required materials are visible in the screenshot(s).',
    '2. For each recipe, extract ONLY its item name and the list of required crafting materials with their integer quantity.',
    '3. Match each required material to the closest materialId from KNOWN VAULT MATERIALS (account for minor aliases like "Refined Malachite" -> mat_malachite_ingot, "Refined Moonstone" -> mat_moonstone_ingot, "Dwarven Metal Ingot" -> mat_dwarven_ingot, "Leather Strips" -> mat_leather_strips, etc.). If a material is not in KNOWN VAULT MATERIALS, set materialId to null and still include detectedName.',
    imageCount > 1
      ? '4. Multiple screenshots are attached. Combine all distinct recipes across pages and deduplicate if the same recipe appears twice.'
      : '4. If multiple recipes are listed in one screenshot (such as a table or spreadsheet), return all of them.',
    '5. Set confidence to "high" if crisp and unambiguous, "medium" if slightly blurry/fuzzy-matched, or "low" if uncertain.',
    '',
    'Return ONLY valid JSON matching this exact schema:',
    '{',
    '  "recipes": [',
    '    {',
    '      "name": "Steel Greatsword",',
    '      "materials": [',
    '        { "materialId": "mat_steel_ingot", "detectedName": "Steel Ingot", "qty": 3 },',
    '        { "materialId": "mat_iron_ingot", "detectedName": "Iron Ingot", "qty": 2 },',
    '        { "materialId": "mat_leather_strips", "detectedName": "Leather Strips", "qty": 2 }',
    '      ],',
    '      "confidence": "high" | "medium" | "low"',
    '    }',
    '  ]',
    '}'
  ].join('\n');
}

/**
 * Scans 1+ screenshots for crafting recipes (ONLY item name + required materials).
 */
export async function scanRecipeScreenshots({ files, materials, apiKey }) {
  const cleanKey = String(apiKey || '').trim();
  if (!cleanKey) {
    throw new Error('Enter your Gemini API key first to scan recipe screenshots.');
  }
  if (!Array.isArray(files) || files.length === 0) {
    throw new Error('Attach or paste at least one screenshot first.');
  }

  const preparedImages = await Promise.all(files.map((f) => prepareImageForVision(f)));
  const promptText = buildRecipeScanPrompt(materials, preparedImages.length);

  const parts = [
    { text: promptText },
    ...preparedImages.map((img) => ({
      inlineData: {
        mimeType: img.mimeType,
        data: img.base64
      }
    }))
  ];

  let parsed = null;
  let usedModel = GEMINI_MODEL_CANDIDATES[0];
  let lastError = null;
  const tried = [];

  for (const model of GEMINI_MODEL_CANDIDATES) {
    tried.push(model);
    try {
      usedModel = model;
      parsed = await callGeminiVision({ apiKey: cleanKey, model, parts });
      lastError = null;
      break;
    } catch (err) {
      lastError = err;
      if (isModelUnavailableError(err)) {
        continue;
      }
      throw err;
    }
  }

  if ((lastError || !parsed) && isModelUnavailableError(lastError)) {
    const discovered = await discoverFallbackFlashModel(cleanKey, tried);
    if (discovered) {
      usedModel = discovered;
      parsed = await callGeminiVision({ apiKey: cleanKey, model: discovered, parts });
      lastError = null;
    }
  }

  if (lastError || !parsed) {
    throw lastError || new Error('Failed to scan recipe screenshot.');
  }

  const matById = {};
  materials.forEach((m) => {
    matById[m.id] = m;
  });

  const rawRecipes = Array.isArray(parsed.recipes) ? parsed.recipes : [];
  const deduped = new Map();

  rawRecipes.forEach((entry) => {
    if (!entry || typeof entry !== 'object') return;
    const name = String(entry.name || '').trim();
    if (!name) return;

    const confidence = ['high', 'medium', 'low'].includes(entry.confidence)
      ? entry.confidence
      : 'medium';

    const rawMats = Array.isArray(entry.materials) ? entry.materials : [];
    const mergedMatched = new Map();
    const unmatchedMats = [];

    rawMats.forEach((req) => {
      if (!req || typeof req !== 'object') return;
      const detectedName = String(req.detectedName || '').trim();
      const qty = Math.max(1, Math.round(Number(req.qty) || 1));

      let mat = req.materialId && matById[req.materialId] ? matById[req.materialId] : null;
      if (!mat && detectedName) {
        mat = fallbackMatchMaterial(detectedName, materials);
      }

      if (mat) {
        mergedMatched.set(mat.id, (mergedMatched.get(mat.id) || 0) + qty);
      } else if (detectedName) {
        unmatchedMats.push({ detectedName, qty });
      }
    });

    const recipeList = Array.from(mergedMatched.entries()).map(([materialId, qty]) => ({
      materialId,
      qty
    }));

    const key = name.toLowerCase();
    if (!deduped.has(key) || recipeList.length > (deduped.get(key).recipe?.length || 0)) {
      deduped.set(key, {
        name,
        recipe: recipeList,
        unmatchedMaterials: unmatchedMats,
        confidence
      });
    }
  });

  return {
    model: usedModel,
    recipes: Array.from(deduped.values())
  };
}
