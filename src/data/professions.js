export const MAX_PROFESSION_RANK = 5;

export const COMBAT_SKILLS = [
  {
    id: 'one_handed',
    name: 'One Handed',
    maxRank: MAX_PROFESSION_RANK,
    icon: 'Sword',
    description: 'Mastery of swords, war axes, maces, and daggers wielded in a single hand.'
  },
  {
    id: 'two_handed',
    name: 'Two Handed',
    maxRank: MAX_PROFESSION_RANK,
    icon: 'Swords',
    description: 'Heavy greatswords, battleaxes, and warhammers swung with crushing force.'
  },
  {
    id: 'bowman',
    name: 'Bowman',
    maxRank: MAX_PROFESSION_RANK,
    icon: 'Target',
    description: 'Precision marksmanship with hunting bows, longbows, and crossbows.'
  },
  {
    id: 'brawler',
    name: 'Brawler',
    maxRank: MAX_PROFESSION_RANK,
    icon: 'BicepsFlexed',
    description: 'Unarmed hand-to-hand combat, iron gauntlets, and tavern brawling prowess.'
  }
];

export const PROFESSIONS = [
  {
    id: 'warrior',
    name: 'Warrior',
    maxRank: MAX_PROFESSION_RANK,
    icon: 'Shield',
    description: 'Frontline combatant trained in heavy shields, battlefield tactics, and endurance.'
  },
  {
    id: 'miner',
    name: 'Miner',
    maxRank: MAX_PROFESSION_RANK,
    icon: 'Pickaxe',
    description: 'Extracts raw ores, rare veins, and fuel seams from Skyrim’s mines and caverns.'
  },
  {
    id: 'blacksmith',
    name: 'Blacksmith',
    maxRank: MAX_PROFESSION_RANK,
    icon: 'Anvil',
    description: 'Smelts ingots and forges weapons, armor, and Skyforge steel at the anvil.'
  },
  {
    id: 'chef',
    name: 'Chef',
    maxRank: MAX_PROFESSION_RANK,
    icon: 'CookingPot',
    description: 'Prepares hearty Nordic stews, roasts, and mead-hall rations for the Companions.'
  },
  {
    id: 'harvester',
    name: 'Harvester',
    maxRank: MAX_PROFESSION_RANK,
    icon: 'Leaf',
    description: 'Gathers wild flora, crops, herbs, and natural ingredients across the holds.'
  },
  {
    id: 'alchemist',
    name: 'Alchemist',
    maxRank: MAX_PROFESSION_RANK,
    icon: 'FlaskConical',
    description: 'Brews restorative potions, elixirs, fortifying draughts, and venoms.'
  },
  {
    id: 'woodcutter',
    name: 'Woodcutter',
    maxRank: MAX_PROFESSION_RANK,
    icon: 'Axe',
    description: 'Fells timber, splits firewood, and supplies charcoal and lumber for the forge.'
  },
  {
    id: 'tailor',
    name: 'Tailor',
    maxRank: MAX_PROFESSION_RANK,
    icon: 'Scissors',
    description: 'Crafts fine garments, padded linings, leather goods, and cloaks.'
  },
  {
    id: 'hunter',
    name: 'Hunter',
    maxRank: MAX_PROFESSION_RANK,
    icon: 'Crosshair',
    description: 'Tracks wild game for pelts, hides, leather, meat, and rare beast trophies.'
  },
  {
    id: 'enchanter',
    name: 'Enchanter',
    maxRank: MAX_PROFESSION_RANK,
    icon: 'Sparkles',
    description: 'Imbues weapons, armor, and jewelry with arcane wards and elemental power.'
  }
];

export const COMBAT_SKILL_BY_ID = Object.fromEntries(COMBAT_SKILLS.map((s) => [s.id, s]));
export const PROFESSION_BY_ID = Object.fromEntries(PROFESSIONS.map((p) => [p.id, p]));

/**
 * Maps gathering/crafting professions to the vault materials they collect and deposit.
 */
export const PROFESSION_COLLECTION_MAP = {
  miner: {
    shortLabel: 'Ores & Ingots',
    categories: ['Raw Ore', 'Smelted Ingots'],
    extraIds: ['mat_dwemer_plate']
  },
  woodcutter: {
    shortLabel: 'Fuel & Firewood',
    categories: ['Fuel'],
    extraIds: ['mat_firewood']
  },
  hunter: {
    shortLabel: 'Leather & Pelts',
    categories: ['Leather & Pelts'],
    extraIds: []
  },
  blacksmith: {
    shortLabel: 'Ingots & Scrap',
    categories: ['Smelted Ingots'],
    extraIds: ['mat_dwemer_plate']
  },
  tailor: {
    shortLabel: 'Leather & Strips',
    categories: [],
    extraIds: ['mat_leather', 'mat_leather_strips']
  },
  warrior: {
    shortLabel: 'Battle Spoils',
    categories: [],
    extraIds: ['mat_dwemer_plate', 'mat_dragon_scales']
  }
};

export const COLLECTION_PROFESSION_IDS = Object.keys(PROFESSION_COLLECTION_MAP);

export function getHeldCollectionProfessions(rawProfessions) {
  const { held } = normalizeMemberProfessions(rawProfessions);
  return Object.entries(held)
    .filter(([id]) => Boolean(PROFESSION_COLLECTION_MAP[id]))
    .map(([id, rank]) => ({
      ...PROFESSION_BY_ID[id],
      rank,
      collection: PROFESSION_COLLECTION_MAP[id]
    }));
}

export function getMaterialsForProfessions(professionIds = [], resolvedMaterials = []) {
  const activeIds = (professionIds || []).filter((id) => Boolean(PROFESSION_COLLECTION_MAP[id]));
  if (activeIds.length === 0) return [];

  const allowedCats = new Set();
  const allowedIds = new Set();
  activeIds.forEach((id) => {
    const rule = PROFESSION_COLLECTION_MAP[id];
    (rule.categories || []).forEach((c) => allowedCats.add(c));
    (rule.extraIds || []).forEach((mId) => allowedIds.add(mId));
  });

  const catPriority = ['Raw Ore', 'Fuel', 'Leather & Pelts', 'Dwemer Scrap & Gems', 'Smelted Ingots'];

  return resolvedMaterials
    .filter((m) => allowedCats.has(m.category) || allowedIds.has(m.id))
    .sort((a, b) => {
      const ia = catPriority.indexOf(a.category);
      const ib = catPriority.indexOf(b.category);
      if (ia !== ib) {
        if (ia === -1) return 1;
        if (ib === -1) return -1;
        return ia - ib;
      }
      return a.name.localeCompare(b.name);
    });
}

export function normalizeMemberProfessions(raw) {
  const held = {};
  const combat = {};
  if (raw && typeof raw === 'object') {
    if (raw.held && typeof raw.held === 'object') {
      Object.entries(raw.held).forEach(([id, rank]) => {
        if (!PROFESSION_BY_ID[id]) return;
        const r = Math.min(MAX_PROFESSION_RANK, Math.max(1, Math.floor(Number(rank) || 1)));
        held[id] = r;
      });
    }
    if (raw.combat && typeof raw.combat === 'object') {
      Object.entries(raw.combat).forEach(([id, rank]) => {
        if (!COMBAT_SKILL_BY_ID[id]) return;
        const r = Math.min(MAX_PROFESSION_RANK, Math.max(1, Math.floor(Number(rank) || 1)));
        combat[id] = r;
      });
    }
  }
  return { held, combat };
}
