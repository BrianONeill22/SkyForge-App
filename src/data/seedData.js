import { syncAutoArmorSets } from '../utils/armorSets.js';

export const SEED_CATALOG_PACK_VERSION = 'skyrim_base_pack_v7';

export const DEFAULT_CATEGORIES = ['Weapons', 'Armor', 'Ammo', 'Ingots & Materials', 'Unsorted'];

export const DEFAULT_SUBCATEGORIES = {
  Weapons: ['Iron', 'Steel', 'Dwarven', 'Orichalcum', 'Elven', 'Glass', 'Ebony', 'Daedric', 'Dragonbone'],
  Armor: ['Hide', 'Leather', 'Iron', 'Steel', 'Scaled', 'Dwarven', 'Orichalcum', 'Elven', 'Glass', 'Ebony', 'Daedric', 'Dragonscale'],
  Ammo: ['Iron', 'Steel', 'Dwarven', 'Orichalcum', 'Elven', 'Glass', 'Ebony', 'Daedric', 'Dragonbone'],
  'Ingots & Materials': ['Smelted Ingots', 'Leather & Pelts', 'Specialty'],
  Unsorted: ['General']
};

export const INITIAL_MATERIAL_CATEGORIES = [
  'Smelted Ingots',
  'Raw Ore',
  'Fuel',
  'Leather & Pelts',
  'Dwemer Scrap & Gems'
];

export const INITIAL_MATERIALS = [
  { id: 'mat_iron_ingot', name: 'Iron Ingot', category: 'Smelted Ingots', buyPrice: 0, stock: 0, lowThreshold: 100 },
  { id: 'mat_corundum_ingot', name: 'Corundum Ingot', category: 'Smelted Ingots', buyPrice: 0, stock: 0, lowThreshold: 100 },
  { id: 'mat_steel_ingot', name: 'Steel Ingot', category: 'Smelted Ingots', buyPrice: 0, stock: 0, lowThreshold: 100 },
  { id: 'mat_silver_ingot', name: 'Silver Ingot', category: 'Smelted Ingots', buyPrice: 0, stock: 0, lowThreshold: 100 },
  { id: 'mat_gold_ingot', name: 'Gold Ingot', category: 'Smelted Ingots', buyPrice: 0, stock: 0, lowThreshold: 100 },
  { id: 'mat_dwarven_ingot', name: 'Dwarven Metal Ingot', category: 'Smelted Ingots', buyPrice: 0, stock: 0, lowThreshold: 100 },
  { id: 'mat_orichalcum_ingot', name: 'Orichalcum Ingot', category: 'Smelted Ingots', buyPrice: 0, stock: 0, lowThreshold: 60 },
  { id: 'mat_moonstone_ingot', name: 'Refined Moonstone', category: 'Smelted Ingots', buyPrice: 0, stock: 0, lowThreshold: 40 },
  { id: 'mat_quicksilver_ingot', name: 'Quicksilver Ingot', category: 'Smelted Ingots', buyPrice: 0, stock: 0, lowThreshold: 60 },
  { id: 'mat_malachite_ingot', name: 'Refined Malachite', category: 'Smelted Ingots', buyPrice: 0, stock: 0, lowThreshold: 100 },
  { id: 'mat_ebony_ingot', name: 'Ebony Ingot', category: 'Smelted Ingots', buyPrice: 0, stock: 0, lowThreshold: 0 },
  { id: 'mat_stalhrim_ingot', name: 'Stalhrim Ingot', category: 'Smelted Ingots', buyPrice: 0, stock: 0, lowThreshold: 0 },

  { id: 'mat_iron_ore', name: 'Iron Ore', category: 'Raw Ore', buyPrice: 0, stock: 0, lowThreshold: 500 },
  { id: 'mat_corundum_ore', name: 'Corundum Ore', category: 'Raw Ore', buyPrice: 0, stock: 0, lowThreshold: 500 },
  { id: 'mat_silver_ore', name: 'Silver Ore', category: 'Raw Ore', buyPrice: 0, stock: 0, lowThreshold: 200 },
  { id: 'mat_gold_ore', name: 'Gold Ore', category: 'Raw Ore', buyPrice: 0, stock: 0, lowThreshold: 200 },
  { id: 'mat_orichalcum_ore', name: 'Orichalcum Ore', category: 'Raw Ore', buyPrice: 0, stock: 0, lowThreshold: 60 },
  { id: 'mat_moonstone_ore', name: 'Moonstone Ore', category: 'Raw Ore', buyPrice: 0, stock: 0, lowThreshold: 40 },
  { id: 'mat_quicksilver_ore', name: 'Quicksilver Ore', category: 'Raw Ore', buyPrice: 0, stock: 0, lowThreshold: 60 },
  { id: 'mat_malachite_ore', name: 'Malachite Ore', category: 'Raw Ore', buyPrice: 0, stock: 0, lowThreshold: 200 },
  { id: 'mat_ebony_ore', name: 'Ebony Ore', category: 'Raw Ore', buyPrice: 0, stock: 0, lowThreshold: 0 },
  { id: 'mat_stalhrim_ore', name: 'Stalhrim (Glacial Crystal)', category: 'Raw Ore', buyPrice: 0, stock: 0, lowThreshold: 0 },

  { id: 'mat_poor_charcoal', name: 'Poor Charcoal', category: 'Fuel', buyPrice: 0, stock: 0, lowThreshold: 500 },
  { id: 'mat_charcoal', name: 'Charcoal', category: 'Fuel', buyPrice: 0, stock: 0, lowThreshold: 250 },
  { id: 'mat_briquettes', name: 'Charcoal Briquettes', category: 'Fuel', buyPrice: 0, stock: 0, lowThreshold: 200 },
  { id: 'mat_coke', name: 'Coke', category: 'Fuel', buyPrice: 0, stock: 0, lowThreshold: 200 },

  { id: 'mat_leather', name: 'Leather', category: 'Leather & Pelts', buyPrice: 0, stock: 0, lowThreshold: 100 },
  { id: 'mat_leather_strips', name: 'Leather Strips', category: 'Leather & Pelts', buyPrice: 0, stock: 0, lowThreshold: 200 },
  { id: 'mat_dragon_scales', name: 'Dragon Scales', category: 'Leather & Pelts', buyPrice: 0, stock: 0, lowThreshold: 0 },

  { id: 'mat_dwemer_plate', name: 'Small Dwemer Plate Metal', category: 'Dwemer Scrap & Gems', buyPrice: 0, stock: 0, lowThreshold: 100 },
  { id: 'mat_firewood', name: 'Firewood', category: 'Dwemer Scrap & Gems', buyPrice: 0, stock: 0, lowThreshold: 150 }
];

const INITIAL_CATALOG_BASE_ITEMS = [
  {
    id: 'cat_iron_ingot',
    name: 'Iron Ingot',
    category: 'Ingots & Materials',
    subCategory: 'Smelted Ingots',
    description: 'Smelted from 2x Iron Ore and 1x Poor Charcoal.',
    stock: 0,
    customPrice: 0,
    useCustomPrice: false,
    recipe: [
      { materialId: 'mat_iron_ore', qty: 2 },
      { materialId: 'mat_poor_charcoal', qty: 1 }
    ]
  },
  {
    id: 'cat_corundum_ingot',
    name: 'Corundum Ingot',
    category: 'Ingots & Materials',
    subCategory: 'Smelted Ingots',
    description: 'Smelted from 2x Corundum Ore and 1x Poor Charcoal.',
    stock: 0,
    customPrice: 0,
    useCustomPrice: false,
    recipe: [
      { materialId: 'mat_corundum_ore', qty: 2 },
      { materialId: 'mat_poor_charcoal', qty: 1 }
    ]
  },
  {
    id: 'cat_steel_ingot',
    name: 'Steel Ingot',
    category: 'Ingots & Materials',
    subCategory: 'Smelted Ingots',
    description: 'Smelted from 1x Iron Ore, 1x Corundum Ore, and 1x Poor Charcoal.',
    stock: 0,
    customPrice: 0,
    useCustomPrice: false,
    recipe: [
      { materialId: 'mat_iron_ore', qty: 1 },
      { materialId: 'mat_corundum_ore', qty: 1 },
      { materialId: 'mat_poor_charcoal', qty: 1 }
    ]
  },
  {
    id: 'cat_silver_ingot',
    name: 'Silver Ingot',
    category: 'Ingots & Materials',
    subCategory: 'Smelted Ingots',
    description: 'Smelted from 2x Silver Ore and 1x Charcoal.',
    stock: 0,
    customPrice: 0,
    useCustomPrice: false,
    recipe: [
      { materialId: 'mat_silver_ore', qty: 2 },
      { materialId: 'mat_charcoal', qty: 1 }
    ]
  },
  {
    id: 'cat_gold_ingot',
    name: 'Gold Ingot',
    category: 'Ingots & Materials',
    subCategory: 'Smelted Ingots',
    description: 'Smelted from 2x Gold Ore and 1x Charcoal.',
    stock: 0,
    customPrice: 0,
    useCustomPrice: false,
    recipe: [
      { materialId: 'mat_gold_ore', qty: 2 },
      { materialId: 'mat_charcoal', qty: 1 }
    ]
  },
  {
    id: 'cat_dwarven_ingot',
    name: 'Dwarven Metal Ingot',
    category: 'Ingots & Materials',
    subCategory: 'Smelted Ingots',
    description: 'Smelted from 1x Small Dwemer Plate Metal.',
    stock: 0,
    customPrice: 0,
    useCustomPrice: false,
    recipe: [{ materialId: 'mat_dwemer_plate', qty: 1 }]
  },
  {
    id: 'cat_orichalcum_ingot',
    name: 'Orichalcum Ingot',
    category: 'Ingots & Materials',
    subCategory: 'Smelted Ingots',
    description: 'Smelted from 2x Orichalcum Ore and 1x Charcoal Briquettes.',
    stock: 0,
    customPrice: 0,
    useCustomPrice: false,
    recipe: [
      { materialId: 'mat_orichalcum_ore', qty: 2 },
      { materialId: 'mat_briquettes', qty: 1 }
    ]
  },
  {
    id: 'cat_moonstone_ingot',
    name: 'Refined Moonstone',
    category: 'Ingots & Materials',
    subCategory: 'Smelted Ingots',
    description: 'Smelted from 2x Moonstone Ore and 1x Charcoal Briquettes.',
    stock: 0,
    customPrice: 0,
    useCustomPrice: false,
    recipe: [
      { materialId: 'mat_moonstone_ore', qty: 2 },
      { materialId: 'mat_briquettes', qty: 1 }
    ]
  },
  {
    id: 'cat_quicksilver_ingot',
    name: 'Quicksilver Ingot',
    category: 'Ingots & Materials',
    subCategory: 'Smelted Ingots',
    description: 'Smelted from 2x Quicksilver Ore and 1x Charcoal Briquettes.',
    stock: 0,
    customPrice: 0,
    useCustomPrice: false,
    recipe: [
      { materialId: 'mat_quicksilver_ore', qty: 2 },
      { materialId: 'mat_briquettes', qty: 1 }
    ]
  },
  {
    id: 'cat_malachite_ingot',
    name: 'Refined Malachite (Glass Ingot)',
    category: 'Ingots & Materials',
    subCategory: 'Smelted Ingots',
    description: 'Smelted from 2x Malachite Ore and 1x Coke.',
    stock: 0,
    customPrice: 0,
    useCustomPrice: false,
    recipe: [
      { materialId: 'mat_malachite_ore', qty: 2 },
      { materialId: 'mat_coke', qty: 1 }
    ]
  },
  {
    id: 'cat_ebony_ingot',
    name: 'Ebony Ingot',
    category: 'Ingots & Materials',
    subCategory: 'Smelted Ingots',
    description: 'Smelted from 2x Ebony Ore and 1x Coke.',
    stock: 0,
    customPrice: 0,
    useCustomPrice: false,
    recipe: [
      { materialId: 'mat_ebony_ore', qty: 2 },
      { materialId: 'mat_coke', qty: 1 }
    ]
  },
  {
    id: 'cat_stalhrim_ingot',
    name: 'Stalhrim Ingot',
    category: 'Ingots & Materials',
    subCategory: 'Smelted Ingots',
    description: 'Smelted from 2x Stalhrim (Glacial Crystal) and 1x Coke.',
    stock: 0,
    customPrice: 0,
    useCustomPrice: false,
    recipe: [
      { materialId: 'mat_stalhrim_ore', qty: 2 },
      { materialId: 'mat_coke', qty: 1 }
    ]
  },
  {
    id: 'cat_iron_sword',
    name: 'Iron Sword',
    category: 'Weapons',
    subCategory: 'Iron',
    description: 'Reliable Nord-forged blade balanced for guards and travelers.',
    stock: 0,
    customPrice: 0,
    useCustomPrice: false,
    recipe: [
      { materialId: 'mat_iron_ingot', qty: 2 },
      { materialId: 'mat_leather_strips', qty: 1 }
    ]
  },
  {
    id: 'cat_iron_dagger',
    name: 'Iron Dagger',
    category: 'Weapons',
    subCategory: 'Iron',
    description: 'Light utility blade forged from a single iron bar and leather grip.',
    stock: 0,
    customPrice: 0,
    useCustomPrice: false,
    recipe: [
      { materialId: 'mat_iron_ingot', qty: 1 },
      { materialId: 'mat_leather_strips', qty: 1 }
    ]
  },
  {
    id: 'cat_steel_greatsword',
    name: 'Steel Greatsword',
    category: 'Weapons',
    subCategory: 'Steel',
    description: 'Two-handed broadsword tempered in the Skyforge flames.',
    stock: 0,
    customPrice: 0,
    useCustomPrice: false,
    recipe: [
      { materialId: 'mat_steel_ingot', qty: 4 },
      { materialId: 'mat_iron_ingot', qty: 1 },
      { materialId: 'mat_leather_strips', qty: 3 }
    ]
  },
  {
    id: 'cat_ebony_war_axe',
    name: 'Ebony War Axe',
    category: 'Weapons',
    subCategory: 'Ebony',
    description: 'Heavy volcanic-glass edge prized by veteran Jarl housecarls.',
    stock: 0,
    customPrice: 0,
    useCustomPrice: false,
    recipe: [
      { materialId: 'mat_ebony_ingot', qty: 6 },
      { materialId: 'mat_leather_strips', qty: 2 }
    ]
  },
  {
    id: 'cat_iron_cuirass',
    name: 'Iron Armor',
    category: 'Armor',
    subCategory: 'Iron',
    description: 'Riveted iron breastplate lined with cured hide.',
    stock: 0,
    customPrice: 0,
    useCustomPrice: false,
    recipe: [
      { materialId: 'mat_iron_ingot', qty: 4 },
      { materialId: 'mat_leather', qty: 1 },
      { materialId: 'mat_leather_strips', qty: 3 }
    ]
  },
  {
    id: 'cat_steel_plate_armor',
    name: 'Steel Plate Armor',
    category: 'Armor',
    subCategory: 'Steel',
    description: 'Layered steel and corundum alloy plate offering heavy protection.',
    stock: 0,
    customPrice: 0,
    useCustomPrice: false,
    recipe: [
      { materialId: 'mat_steel_ingot', qty: 4 },
      { materialId: 'mat_corundum_ingot', qty: 1 },
      { materialId: 'mat_leather_strips', qty: 3 }
    ]
  },
  {
    id: 'cat_ebony_shield',
    name: 'Ebony Shield',
    category: 'Armor',
    subCategory: 'Ebony',
    description: 'Masterwork tower shield hammered from pure Skyforge ebony.',
    stock: 0,
    customPrice: 0,
    useCustomPrice: false,
    recipe: [
      { materialId: 'mat_ebony_ingot', qty: 8 },
      { materialId: 'mat_leather_strips', qty: 1 }
    ]
  },

  // --- HIDE (LIGHT ARMOR) ---
  {
    id: 'cat_hide_armor',
    name: 'Hide Armor',
    category: 'Armor',
    subCategory: 'Hide',
    description: 'Rough cured animal-hide cuirass stitched for light wilderness travel.',
    stock: 0,
    customPrice: 0,
    useCustomPrice: false,
    recipe: [
      { materialId: 'mat_leather', qty: 3 },
      { materialId: 'mat_leather_strips', qty: 4 }
    ]
  },
  {
    id: 'cat_hide_boots',
    name: 'Hide Boots',
    category: 'Armor',
    subCategory: 'Hide',
    description: 'Supple stitched hide boots built for quiet footing.',
    stock: 0,
    customPrice: 0,
    useCustomPrice: false,
    recipe: [
      { materialId: 'mat_leather', qty: 1 },
      { materialId: 'mat_leather_strips', qty: 1 }
    ]
  },
  {
    id: 'cat_hide_bracers',
    name: 'Hide Bracers',
    category: 'Armor',
    subCategory: 'Hide',
    description: 'Laced hide forearm guards offering basic light protection.',
    stock: 0,
    customPrice: 0,
    useCustomPrice: false,
    recipe: [
      { materialId: 'mat_leather', qty: 1 },
      { materialId: 'mat_leather_strips', qty: 1 }
    ]
  },
  {
    id: 'cat_hide_helmet',
    name: 'Hide Helmet',
    category: 'Armor',
    subCategory: 'Hide',
    description: 'Layered hide cap reinforced with leather lacing.',
    stock: 0,
    customPrice: 0,
    useCustomPrice: false,
    recipe: [
      { materialId: 'mat_leather', qty: 1 },
      { materialId: 'mat_leather_strips', qty: 2 }
    ]
  },

  // --- LEATHER (LIGHT ARMOR) ---
  {
    id: 'cat_leather_armor',
    name: 'Leather Armor',
    category: 'Armor',
    subCategory: 'Leather',
    description: 'Supple tanned leather cuirass stitched for agile protection.',
    stock: 0,
    customPrice: 0,
    useCustomPrice: false,
    recipe: [
      { materialId: 'mat_leather', qty: 4 },
      { materialId: 'mat_leather_strips', qty: 3 }
    ]
  },
  {
    id: 'cat_leather_boots',
    name: 'Leather Boots',
    category: 'Armor',
    subCategory: 'Leather',
    description: 'Reinforced leather trail boots crafted for quiet, swift travel.',
    stock: 0,
    customPrice: 0,
    useCustomPrice: false,
    recipe: [
      { materialId: 'mat_leather', qty: 2 },
      { materialId: 'mat_leather_strips', qty: 2 }
    ]
  },
  {
    id: 'cat_leather_bracers',
    name: 'Leather Bracers',
    category: 'Armor',
    subCategory: 'Leather',
    description: 'Cured leather forearm guards laced tight for scouts and archers.',
    stock: 0,
    customPrice: 0,
    useCustomPrice: false,
    recipe: [
      { materialId: 'mat_leather', qty: 1 },
      { materialId: 'mat_leather_strips', qty: 2 }
    ]
  },
  {
    id: 'cat_leather_helmet',
    name: 'Leather Helmet',
    category: 'Armor',
    subCategory: 'Leather',
    description: 'Fitted tanned leather helm offering light head defense.',
    stock: 0,
    customPrice: 0,
    useCustomPrice: false,
    recipe: [
      { materialId: 'mat_leather', qty: 2 },
      { materialId: 'mat_leather_strips', qty: 1 }
    ]
  },

  // --- IRON (REMAINING ARMOR & WEAPONS) ---
  {
    id: 'cat_iron_boots',
    name: 'Iron Boots',
    category: 'Armor',
    subCategory: 'Iron',
    description: 'Heavy iron-plated boots strapped with cured leather.',
    stock: 0,
    customPrice: 0,
    useCustomPrice: false,
    recipe: [
      { materialId: 'mat_iron_ingot', qty: 2 },
      { materialId: 'mat_leather_strips', qty: 1 }
    ]
  },
  {
    id: 'cat_iron_gauntlets',
    name: 'Iron Gauntlets',
    category: 'Armor',
    subCategory: 'Iron',
    description: 'Sturdy iron-knuckled gauntlets forged for close combat.',
    stock: 0,
    customPrice: 0,
    useCustomPrice: false,
    recipe: [
      { materialId: 'mat_iron_ingot', qty: 2 },
      { materialId: 'mat_leather_strips', qty: 1 }
    ]
  },
  {
    id: 'cat_iron_helmet',
    name: 'Iron Helmet',
    category: 'Armor',
    subCategory: 'Iron',
    description: 'Classic horned Nord iron helm hammered over an iron crown.',
    stock: 0,
    customPrice: 0,
    useCustomPrice: false,
    recipe: [
      { materialId: 'mat_iron_ingot', qty: 2 },
      { materialId: 'mat_leather_strips', qty: 1 }
    ]
  },
  {
    id: 'cat_iron_shield',
    name: 'Iron Shield',
    category: 'Armor',
    subCategory: 'Iron',
    description: 'Round iron-bound shield with leather arm straps.',
    stock: 0,
    customPrice: 0,
    useCustomPrice: false,
    recipe: [
      { materialId: 'mat_iron_ingot', qty: 3 },
      { materialId: 'mat_leather_strips', qty: 1 }
    ]
  },
  {
    id: 'cat_iron_war_axe',
    name: 'Iron War Axe',
    category: 'Weapons',
    subCategory: 'Iron',
    description: 'Single-handed Nord iron axe balanced for swift cleaving.',
    stock: 0,
    customPrice: 0,
    useCustomPrice: false,
    recipe: [
      { materialId: 'mat_iron_ingot', qty: 2 },
      { materialId: 'mat_leather_strips', qty: 2 }
    ]
  },
  {
    id: 'cat_iron_mace',
    name: 'Iron Mace',
    category: 'Weapons',
    subCategory: 'Iron',
    description: 'Flanged iron bludgeon designed to dent heavy armor.',
    stock: 0,
    customPrice: 0,
    useCustomPrice: false,
    recipe: [
      { materialId: 'mat_iron_ingot', qty: 3 },
      { materialId: 'mat_leather_strips', qty: 2 }
    ]
  },
  {
    id: 'cat_iron_battleaxe',
    name: 'Iron Battleaxe',
    category: 'Weapons',
    subCategory: 'Iron',
    description: 'Heavy two-handed iron battleaxe with a wide chopping head.',
    stock: 0,
    customPrice: 0,
    useCustomPrice: false,
    recipe: [
      { materialId: 'mat_iron_ingot', qty: 4 },
      { materialId: 'mat_leather_strips', qty: 2 }
    ]
  },
  {
    id: 'cat_iron_greatsword',
    name: 'Iron Greatsword',
    category: 'Weapons',
    subCategory: 'Iron',
    description: 'Long two-handed iron claymore with a leather-wrapped grip.',
    stock: 0,
    customPrice: 0,
    useCustomPrice: false,
    recipe: [
      { materialId: 'mat_iron_ingot', qty: 4 },
      { materialId: 'mat_leather_strips', qty: 2 }
    ]
  },
  {
    id: 'cat_iron_warhammer',
    name: 'Iron Warhammer',
    category: 'Weapons',
    subCategory: 'Iron',
    description: 'Massive two-handed iron hammer built for crushing blows.',
    stock: 0,
    customPrice: 0,
    useCustomPrice: false,
    recipe: [
      { materialId: 'mat_iron_ingot', qty: 4 },
      { materialId: 'mat_leather_strips', qty: 3 }
    ]
  },

  // --- STEEL (REMAINING ARMOR & WEAPONS) ---
  {
    id: 'cat_steel_armor',
    name: 'Steel Armor',
    category: 'Armor',
    subCategory: 'Steel',
    description: 'Tempered steel cuirass reinforced with iron fittings.',
    stock: 0,
    customPrice: 0,
    useCustomPrice: false,
    recipe: [
      { materialId: 'mat_steel_ingot', qty: 5 },
      { materialId: 'mat_iron_ingot', qty: 2 },
      { materialId: 'mat_leather_strips', qty: 3 }
    ]
  },
  {
    id: 'cat_steel_boots',
    name: 'Steel Boots',
    category: 'Armor',
    subCategory: 'Steel',
    description: 'Polished steel greaves and boots riveted over iron plates.',
    stock: 0,
    customPrice: 0,
    useCustomPrice: false,
    recipe: [
      { materialId: 'mat_steel_ingot', qty: 1 },
      { materialId: 'mat_iron_ingot', qty: 1 },
      { materialId: 'mat_leather_strips', qty: 1 }
    ]
  },
  {
    id: 'cat_steel_gauntlets',
    name: 'Steel Gauntlets',
    category: 'Armor',
    subCategory: 'Steel',
    description: 'Articulated steel gauntlets lined with leather straps.',
    stock: 0,
    customPrice: 0,
    useCustomPrice: false,
    recipe: [
      { materialId: 'mat_steel_ingot', qty: 1 },
      { materialId: 'mat_iron_ingot', qty: 1 },
      { materialId: 'mat_leather_strips', qty: 1 }
    ]
  },
  {
    id: 'cat_steel_helmet',
    name: 'Steel Helmet',
    category: 'Armor',
    subCategory: 'Steel',
    description: 'Nordic steel helm tempered for battlefield durability.',
    stock: 0,
    customPrice: 0,
    useCustomPrice: false,
    recipe: [
      { materialId: 'mat_steel_ingot', qty: 1 },
      { materialId: 'mat_iron_ingot', qty: 1 },
      { materialId: 'mat_leather_strips', qty: 1 }
    ]
  },
  {
    id: 'cat_steel_shield',
    name: 'Steel Shield',
    category: 'Armor',
    subCategory: 'Steel',
    description: 'Reinforced steel shield built to deflect heavy strikes.',
    stock: 0,
    customPrice: 0,
    useCustomPrice: false,
    recipe: [
      { materialId: 'mat_steel_ingot', qty: 3 },
      { materialId: 'mat_iron_ingot', qty: 1 },
      { materialId: 'mat_leather_strips', qty: 1 }
    ]
  },
  {
    id: 'cat_steel_dagger',
    name: 'Steel Dagger',
    category: 'Weapons',
    subCategory: 'Steel',
    description: 'Keen steel sidearm forged with an iron tang and leather wrap.',
    stock: 0,
    customPrice: 0,
    useCustomPrice: false,
    recipe: [
      { materialId: 'mat_steel_ingot', qty: 1 },
      { materialId: 'mat_iron_ingot', qty: 1 },
      { materialId: 'mat_leather_strips', qty: 1 }
    ]
  },
  {
    id: 'cat_steel_sword',
    name: 'Steel Sword',
    category: 'Weapons',
    subCategory: 'Steel',
    description: 'Finely balanced steel longsword favored by seasoned sellswords.',
    stock: 0,
    customPrice: 0,
    useCustomPrice: false,
    recipe: [
      { materialId: 'mat_steel_ingot', qty: 2 },
      { materialId: 'mat_iron_ingot', qty: 1 },
      { materialId: 'mat_leather_strips', qty: 1 }
    ]
  },
  {
    id: 'cat_steel_war_axe',
    name: 'Steel War Axe',
    category: 'Weapons',
    subCategory: 'Steel',
    description: 'Sharp bearded steel axe honed for fast one-handed strikes.',
    stock: 0,
    customPrice: 0,
    useCustomPrice: false,
    recipe: [
      { materialId: 'mat_steel_ingot', qty: 2 },
      { materialId: 'mat_iron_ingot', qty: 1 },
      { materialId: 'mat_leather_strips', qty: 2 }
    ]
  },
  {
    id: 'cat_steel_mace',
    name: 'Steel Mace',
    category: 'Weapons',
    subCategory: 'Steel',
    description: 'Heavy flanged steel mace engineered to shatter armor.',
    stock: 0,
    customPrice: 0,
    useCustomPrice: false,
    recipe: [
      { materialId: 'mat_steel_ingot', qty: 3 },
      { materialId: 'mat_iron_ingot', qty: 1 },
      { materialId: 'mat_leather_strips', qty: 1 }
    ]
  },
  {
    id: 'cat_steel_battleaxe',
    name: 'Steel Battleaxe',
    category: 'Weapons',
    subCategory: 'Steel',
    description: 'Twin-edged two-handed steel battleaxe.',
    stock: 0,
    customPrice: 0,
    useCustomPrice: false,
    recipe: [
      { materialId: 'mat_steel_ingot', qty: 4 },
      { materialId: 'mat_iron_ingot', qty: 1 },
      { materialId: 'mat_leather_strips', qty: 2 }
    ]
  },
  {
    id: 'cat_steel_warhammer',
    name: 'Steel Warhammer',
    category: 'Weapons',
    subCategory: 'Steel',
    description: 'Colossal steel warhammer with leather-bound haft.',
    stock: 0,
    customPrice: 0,
    useCustomPrice: false,
    recipe: [
      { materialId: 'mat_steel_ingot', qty: 4 },
      { materialId: 'mat_iron_ingot', qty: 1 },
      { materialId: 'mat_leather_strips', qty: 3 }
    ]
  },

  // --- ADVANCED ARMORS (SCALED & REMAINING STEEL PLATE) ---
  {
    id: 'cat_scaled_armor',
    name: 'Scaled Armor',
    category: 'Armor',
    subCategory: 'Scaled',
    description: 'Overlapping steel and corundum scales layered over supple leather.',
    stock: 0,
    customPrice: 0,
    useCustomPrice: false,
    recipe: [
      { materialId: 'mat_steel_ingot', qty: 3 },
      { materialId: 'mat_corundum_ingot', qty: 2 },
      { materialId: 'mat_leather', qty: 2 },
      { materialId: 'mat_leather_strips', qty: 3 }
    ]
  },
  {
    id: 'cat_scaled_boots',
    name: 'Scaled Boots',
    category: 'Armor',
    subCategory: 'Scaled',
    description: 'Flexible light boots armored with overlapping metal scales.',
    stock: 0,
    customPrice: 0,
    useCustomPrice: false,
    recipe: [
      { materialId: 'mat_steel_ingot', qty: 1 },
      { materialId: 'mat_corundum_ingot', qty: 1 },
      { materialId: 'mat_leather', qty: 1 },
      { materialId: 'mat_leather_strips', qty: 2 }
    ]
  },
  {
    id: 'cat_scaled_bracers',
    name: 'Scaled Bracers',
    category: 'Armor',
    subCategory: 'Scaled',
    description: 'Corundum-trimmed scaled bracers offering agile wrist defense.',
    stock: 0,
    customPrice: 0,
    useCustomPrice: false,
    recipe: [
      { materialId: 'mat_steel_ingot', qty: 1 },
      { materialId: 'mat_corundum_ingot', qty: 1 },
      { materialId: 'mat_leather', qty: 1 },
      { materialId: 'mat_leather_strips', qty: 2 }
    ]
  },
  {
    id: 'cat_scaled_helmet',
    name: 'Scaled Helmet',
    category: 'Armor',
    subCategory: 'Scaled',
    description: 'Horned Nord light helm plated in steel and corundum scales.',
    stock: 0,
    customPrice: 0,
    useCustomPrice: false,
    recipe: [
      { materialId: 'mat_steel_ingot', qty: 2 },
      { materialId: 'mat_corundum_ingot', qty: 1 },
      { materialId: 'mat_leather', qty: 1 },
      { materialId: 'mat_leather_strips', qty: 1 }
    ]
  },
  {
    id: 'cat_steel_plate_boots',
    name: 'Steel Plate Boots',
    category: 'Armor',
    subCategory: 'Steel',
    description: 'Heavy articulated steel-and-corundum plate boots.',
    stock: 0,
    customPrice: 0,
    useCustomPrice: false,
    recipe: [
      { materialId: 'mat_steel_ingot', qty: 2 },
      { materialId: 'mat_corundum_ingot', qty: 1 },
      { materialId: 'mat_iron_ingot', qty: 1 },
      { materialId: 'mat_leather_strips', qty: 2 }
    ]
  },
  {
    id: 'cat_steel_plate_gauntlets',
    name: 'Steel Plate Gauntlets',
    category: 'Armor',
    subCategory: 'Steel',
    description: 'Reinforced steel plate gauntlets plated with corundum alloy.',
    stock: 0,
    customPrice: 0,
    useCustomPrice: false,
    recipe: [
      { materialId: 'mat_steel_ingot', qty: 2 },
      { materialId: 'mat_corundum_ingot', qty: 1 },
      { materialId: 'mat_iron_ingot', qty: 1 },
      { materialId: 'mat_leather_strips', qty: 2 }
    ]
  },
  {
    id: 'cat_steel_plate_helmet',
    name: 'Steel Plate Helmet',
    category: 'Armor',
    subCategory: 'Steel',
    description: 'Winged heavy steel plate helmet prized by Nordic champions.',
    stock: 0,
    customPrice: 0,
    useCustomPrice: false,
    recipe: [
      { materialId: 'mat_steel_ingot', qty: 2 },
      { materialId: 'mat_corundum_ingot', qty: 1 },
      { materialId: 'mat_iron_ingot', qty: 1 },
      { materialId: 'mat_leather_strips', qty: 2 }
    ]
  },

  // --- DWARVEN (HEAVY ARMOR & WEAPONS) ---
  {
    id: 'cat_dwarven_armor',
    name: 'Dwarven Armor',
    category: 'Armor',
    subCategory: 'Dwarven',
    description: 'Golden Dwemer alloy breastplate backed by steel and iron.',
    stock: 0,
    customPrice: 0,
    useCustomPrice: false,
    recipe: [
      { materialId: 'mat_dwarven_ingot', qty: 3 },
      { materialId: 'mat_steel_ingot', qty: 1 },
      { materialId: 'mat_iron_ingot', qty: 1 },
      { materialId: 'mat_leather_strips', qty: 3 }
    ]
  },
  {
    id: 'cat_dwarven_boots',
    name: 'Dwarven Boots',
    category: 'Armor',
    subCategory: 'Dwarven',
    description: 'Heavy angular Dwemer metal sabatons.',
    stock: 0,
    customPrice: 0,
    useCustomPrice: false,
    recipe: [
      { materialId: 'mat_dwarven_ingot', qty: 2 },
      { materialId: 'mat_steel_ingot', qty: 1 },
      { materialId: 'mat_iron_ingot', qty: 1 },
      { materialId: 'mat_leather_strips', qty: 2 }
    ]
  },
  {
    id: 'cat_dwarven_gauntlets',
    name: 'Dwarven Gauntlets',
    category: 'Armor',
    subCategory: 'Dwarven',
    description: 'Rigid Dwarven metal gauntlets with steel-lined joints.',
    stock: 0,
    customPrice: 0,
    useCustomPrice: false,
    recipe: [
      { materialId: 'mat_dwarven_ingot', qty: 1 },
      { materialId: 'mat_steel_ingot', qty: 1 },
      { materialId: 'mat_iron_ingot', qty: 1 },
      { materialId: 'mat_leather_strips', qty: 2 }
    ]
  },
  {
    id: 'cat_dwarven_helmet',
    name: 'Dwarven Helmet',
    category: 'Armor',
    subCategory: 'Dwarven',
    description: 'Full-faced Dwemer metal visor sculpted in ancient style.',
    stock: 0,
    customPrice: 0,
    useCustomPrice: false,
    recipe: [
      { materialId: 'mat_dwarven_ingot', qty: 2 },
      { materialId: 'mat_steel_ingot', qty: 1 },
      { materialId: 'mat_iron_ingot', qty: 1 },
      { materialId: 'mat_leather_strips', qty: 2 }
    ]
  },
  {
    id: 'cat_dwarven_shield',
    name: 'Dwarven Shield',
    category: 'Armor',
    subCategory: 'Dwarven',
    description: 'Thick hexagonal Dwemer tower shield.',
    stock: 0,
    customPrice: 0,
    useCustomPrice: false,
    recipe: [
      { materialId: 'mat_dwarven_ingot', qty: 2 },
      { materialId: 'mat_steel_ingot', qty: 1 },
      { materialId: 'mat_iron_ingot', qty: 1 },
      { materialId: 'mat_leather_strips', qty: 1 }
    ]
  },
  {
    id: 'cat_dwarven_dagger',
    name: 'Dwarven Dagger',
    category: 'Weapons',
    subCategory: 'Dwarven',
    description: 'Broad-bladed Dwemer bronze-gold dagger.',
    stock: 0,
    customPrice: 0,
    useCustomPrice: false,
    recipe: [
      { materialId: 'mat_dwarven_ingot', qty: 1 },
      { materialId: 'mat_steel_ingot', qty: 1 },
      { materialId: 'mat_iron_ingot', qty: 1 },
      { materialId: 'mat_leather_strips', qty: 1 }
    ]
  },
  {
    id: 'cat_dwarven_sword',
    name: 'Dwarven Sword',
    category: 'Weapons',
    subCategory: 'Dwarven',
    description: 'Geometric Dwemer alloy sword honed to a lasting edge.',
    stock: 0,
    customPrice: 0,
    useCustomPrice: false,
    recipe: [
      { materialId: 'mat_dwarven_ingot', qty: 1 },
      { materialId: 'mat_steel_ingot', qty: 1 },
      { materialId: 'mat_iron_ingot', qty: 1 },
      { materialId: 'mat_leather_strips', qty: 1 }
    ]
  },
  {
    id: 'cat_dwarven_war_axe',
    name: 'Dwarven War Axe',
    category: 'Weapons',
    subCategory: 'Dwarven',
    description: 'Angular Dwarven metal war axe with steel core.',
    stock: 0,
    customPrice: 0,
    useCustomPrice: false,
    recipe: [
      { materialId: 'mat_dwarven_ingot', qty: 1 },
      { materialId: 'mat_steel_ingot', qty: 1 },
      { materialId: 'mat_iron_ingot', qty: 1 },
      { materialId: 'mat_leather_strips', qty: 2 }
    ]
  },
  {
    id: 'cat_dwarven_mace',
    name: 'Dwarven Mace',
    category: 'Weapons',
    subCategory: 'Dwarven',
    description: 'Dense Dwemer flanged mace built for heavy impact.',
    stock: 0,
    customPrice: 0,
    useCustomPrice: false,
    recipe: [
      { materialId: 'mat_dwarven_ingot', qty: 2 },
      { materialId: 'mat_steel_ingot', qty: 1 },
      { materialId: 'mat_iron_ingot', qty: 1 },
      { materialId: 'mat_leather_strips', qty: 1 }
    ]
  },
  {
    id: 'cat_dwarven_battleaxe',
    name: 'Dwarven Battleaxe',
    category: 'Weapons',
    subCategory: 'Dwarven',
    description: 'Two-handed Dwemer battleaxe reinforced with steel.',
    stock: 0,
    customPrice: 0,
    useCustomPrice: false,
    recipe: [
      { materialId: 'mat_dwarven_ingot', qty: 2 },
      { materialId: 'mat_steel_ingot', qty: 2 },
      { materialId: 'mat_iron_ingot', qty: 1 },
      { materialId: 'mat_leather_strips', qty: 2 }
    ]
  },
  {
    id: 'cat_dwarven_greatsword',
    name: 'Dwarven Greatsword',
    category: 'Weapons',
    subCategory: 'Dwarven',
    description: 'Massive golden Dwemer greatsword balanced on an iron spine.',
    stock: 0,
    customPrice: 0,
    useCustomPrice: false,
    recipe: [
      { materialId: 'mat_dwarven_ingot', qty: 2 },
      { materialId: 'mat_steel_ingot', qty: 2 },
      { materialId: 'mat_iron_ingot', qty: 2 },
      { materialId: 'mat_leather_strips', qty: 3 }
    ]
  },
  {
    id: 'cat_dwarven_warhammer',
    name: 'Dwarven Warhammer',
    category: 'Weapons',
    subCategory: 'Dwarven',
    description: 'Monumental Dwemer warhammer capable of pulverizing plate.',
    stock: 0,
    customPrice: 0,
    useCustomPrice: false,
    recipe: [
      { materialId: 'mat_dwarven_ingot', qty: 2 },
      { materialId: 'mat_steel_ingot', qty: 2 },
      { materialId: 'mat_iron_ingot', qty: 1 },
      { materialId: 'mat_leather_strips', qty: 3 }
    ]
  },
  {
    id: 'cat_dwarven_bow',
    name: 'Dwarven Bow',
    category: 'Weapons',
    subCategory: 'Dwarven',
    description: 'Precision-forged Dwemer metal recurve bow.',
    stock: 0,
    customPrice: 0,
    useCustomPrice: false,
    recipe: [
      { materialId: 'mat_dwarven_ingot', qty: 2 },
      { materialId: 'mat_iron_ingot', qty: 1 }
    ]
  },

  // --- ORCISH (HEAVY ARMOR & WEAPONS) ---
  {
    id: 'cat_orcish_armor',
    name: 'Orcish Armor',
    category: 'Armor',
    subCategory: 'Orichalcum',
    description: 'Layered green-black orichalcum lamellar forged in stronghold tradition.',
    stock: 0,
    customPrice: 0,
    useCustomPrice: false,
    recipe: [
      { materialId: 'mat_orichalcum_ingot', qty: 4 },
      { materialId: 'mat_iron_ingot', qty: 1 },
      { materialId: 'mat_leather_strips', qty: 3 }
    ]
  },
  {
    id: 'cat_orcish_boots',
    name: 'Orcish Boots',
    category: 'Armor',
    subCategory: 'Orichalcum',
    description: 'Spiked orichalcum battle boots built for rugged mountain marches.',
    stock: 0,
    customPrice: 0,
    useCustomPrice: false,
    recipe: [
      { materialId: 'mat_orichalcum_ingot', qty: 3 },
      { materialId: 'mat_iron_ingot', qty: 1 },
      { materialId: 'mat_leather_strips', qty: 2 }
    ]
  },
  {
    id: 'cat_orcish_gauntlets',
    name: 'Orcish Gauntlets',
    category: 'Armor',
    subCategory: 'Orichalcum',
    description: 'Heavy jagged orichalcum gauntlets.',
    stock: 0,
    customPrice: 0,
    useCustomPrice: false,
    recipe: [
      { materialId: 'mat_orichalcum_ingot', qty: 2 },
      { materialId: 'mat_iron_ingot', qty: 1 },
      { materialId: 'mat_leather_strips', qty: 2 }
    ]
  },
  {
    id: 'cat_orcish_helmet',
    name: 'Orcish Helmet',
    category: 'Armor',
    subCategory: 'Orichalcum',
    description: 'Intimidating crested orichalcum war helm.',
    stock: 0,
    customPrice: 0,
    useCustomPrice: false,
    recipe: [
      { materialId: 'mat_orichalcum_ingot', qty: 2 },
      { materialId: 'mat_iron_ingot', qty: 1 },
      { materialId: 'mat_leather_strips', qty: 2 }
    ]
  },
  {
    id: 'cat_orcish_shield',
    name: 'Orcish Shield',
    category: 'Armor',
    subCategory: 'Orichalcum',
    description: 'Thick spiked orichalcum bulwark shield.',
    stock: 0,
    customPrice: 0,
    useCustomPrice: false,
    recipe: [
      { materialId: 'mat_orichalcum_ingot', qty: 3 },
      { materialId: 'mat_iron_ingot', qty: 1 },
      { materialId: 'mat_leather_strips', qty: 1 }
    ]
  },
  {
    id: 'cat_orcish_dagger',
    name: 'Orcish Dagger',
    category: 'Weapons',
    subCategory: 'Orichalcum',
    description: 'Wicked curved orichalcum fighting knife.',
    stock: 0,
    customPrice: 0,
    useCustomPrice: false,
    recipe: [
      { materialId: 'mat_orichalcum_ingot', qty: 1 },
      { materialId: 'mat_iron_ingot', qty: 1 },
      { materialId: 'mat_leather_strips', qty: 1 }
    ]
  },
  {
    id: 'cat_orcish_sword',
    name: 'Orcish Sword',
    category: 'Weapons',
    subCategory: 'Orichalcum',
    description: 'Serrated orichalcum saber forged for brutal cuts.',
    stock: 0,
    customPrice: 0,
    useCustomPrice: false,
    recipe: [
      { materialId: 'mat_orichalcum_ingot', qty: 2 },
      { materialId: 'mat_iron_ingot', qty: 1 },
      { materialId: 'mat_leather_strips', qty: 1 }
    ]
  },
  {
    id: 'cat_orcish_war_axe',
    name: 'Orcish War Axe',
    category: 'Weapons',
    subCategory: 'Orichalcum',
    description: 'Hooked orichalcum war axe with iron haft bands.',
    stock: 0,
    customPrice: 0,
    useCustomPrice: false,
    recipe: [
      { materialId: 'mat_orichalcum_ingot', qty: 2 },
      { materialId: 'mat_iron_ingot', qty: 1 },
      { materialId: 'mat_leather_strips', qty: 2 }
    ]
  },
  {
    id: 'cat_orcish_mace',
    name: 'Orcish Mace',
    category: 'Weapons',
    subCategory: 'Orichalcum',
    description: 'Spiked orichalcum morningstar mace.',
    stock: 0,
    customPrice: 0,
    useCustomPrice: false,
    recipe: [
      { materialId: 'mat_orichalcum_ingot', qty: 3 },
      { materialId: 'mat_iron_ingot', qty: 1 },
      { materialId: 'mat_leather_strips', qty: 1 }
    ]
  },
  {
    id: 'cat_orcish_battleaxe',
    name: 'Orcish Battleaxe',
    category: 'Weapons',
    subCategory: 'Orichalcum',
    description: 'Jagged two-handed orichalcum battleaxe.',
    stock: 0,
    customPrice: 0,
    useCustomPrice: false,
    recipe: [
      { materialId: 'mat_orichalcum_ingot', qty: 4 },
      { materialId: 'mat_iron_ingot', qty: 1 },
      { materialId: 'mat_leather_strips', qty: 2 }
    ]
  },
  {
    id: 'cat_orcish_greatsword',
    name: 'Orcish Greatsword',
    category: 'Weapons',
    subCategory: 'Orichalcum',
    description: 'Broad notched orichalcum greatsword forged by stronghold smiths.',
    stock: 0,
    customPrice: 0,
    useCustomPrice: false,
    recipe: [
      { materialId: 'mat_orichalcum_ingot', qty: 4 },
      { materialId: 'mat_iron_ingot', qty: 2 },
      { materialId: 'mat_leather_strips', qty: 3 }
    ]
  },
  {
    id: 'cat_orcish_warhammer',
    name: 'Orcish Warhammer',
    category: 'Weapons',
    subCategory: 'Orichalcum',
    description: 'Brutal spiked orichalcum warhammer.',
    stock: 0,
    customPrice: 0,
    useCustomPrice: false,
    recipe: [
      { materialId: 'mat_orichalcum_ingot', qty: 4 },
      { materialId: 'mat_iron_ingot', qty: 1 },
      { materialId: 'mat_leather_strips', qty: 3 }
    ]
  },
  {
    id: 'cat_orcish_bow',
    name: 'Orcish Bow',
    category: 'Weapons',
    subCategory: 'Orichalcum',
    description: 'Heavy-draw angular orichalcum war bow.',
    stock: 0,
    customPrice: 0,
    useCustomPrice: false,
    recipe: [
      { materialId: 'mat_orichalcum_ingot', qty: 2 },
      { materialId: 'mat_iron_ingot', qty: 1 }
    ]
  },

  // --- ELVEN (LIGHT ARMOR & WEAPONS) ---
  {
    id: 'cat_elven_armor',
    name: 'Elven Armor',
    category: 'Armor',
    subCategory: 'Elven',
    description: 'Feather-light refined moonstone cuirass fitted over supple leather.',
    stock: 0,
    customPrice: 0,
    useCustomPrice: false,
    recipe: [
      { materialId: 'mat_moonstone_ingot', qty: 4 },
      { materialId: 'mat_iron_ingot', qty: 1 },
      { materialId: 'mat_leather', qty: 1 },
      { materialId: 'mat_leather_strips', qty: 3 }
    ]
  },
  {
    id: 'cat_elven_gilded_armor',
    name: 'Elven Gilded Armor',
    category: 'Armor',
    subCategory: 'Elven',
    description: 'Reinforced moonstone-and-quicksilver ceremonial cuirass with superior protection.',
    stock: 0,
    customPrice: 0,
    useCustomPrice: false,
    recipe: [
      { materialId: 'mat_moonstone_ingot', qty: 4 },
      { materialId: 'mat_quicksilver_ingot', qty: 1 },
      { materialId: 'mat_iron_ingot', qty: 1 },
      { materialId: 'mat_leather_strips', qty: 3 }
    ]
  },
  {
    id: 'cat_elven_boots',
    name: 'Elven Boots',
    category: 'Armor',
    subCategory: 'Elven',
    description: 'Graceful gilded moonstone light boots.',
    stock: 0,
    customPrice: 0,
    useCustomPrice: false,
    recipe: [
      { materialId: 'mat_moonstone_ingot', qty: 2 },
      { materialId: 'mat_iron_ingot', qty: 1 },
      { materialId: 'mat_leather', qty: 1 },
      { materialId: 'mat_leather_strips', qty: 2 }
    ]
  },
  {
    id: 'cat_elven_gauntlets',
    name: 'Elven Gauntlets',
    category: 'Armor',
    subCategory: 'Elven',
    description: 'Slender moonstone-plated light gauntlets.',
    stock: 0,
    customPrice: 0,
    useCustomPrice: false,
    recipe: [
      { materialId: 'mat_moonstone_ingot', qty: 1 },
      { materialId: 'mat_iron_ingot', qty: 1 },
      { materialId: 'mat_leather', qty: 1 },
      { materialId: 'mat_leather_strips', qty: 2 }
    ]
  },
  {
    id: 'cat_elven_helmet',
    name: 'Elven Helmet',
    category: 'Armor',
    subCategory: 'Elven',
    description: 'Swept eagle-crest moonstone helmet.',
    stock: 0,
    customPrice: 0,
    useCustomPrice: false,
    recipe: [
      { materialId: 'mat_moonstone_ingot', qty: 4 },
      { materialId: 'mat_iron_ingot', qty: 1 },
      { materialId: 'mat_leather_strips', qty: 2 }
    ]
  },
  {
    id: 'cat_elven_shield',
    name: 'Elven Shield',
    category: 'Armor',
    subCategory: 'Elven',
    description: 'Ornate feather-winged moonstone light shield.',
    stock: 0,
    customPrice: 0,
    useCustomPrice: false,
    recipe: [
      { materialId: 'mat_moonstone_ingot', qty: 3 },
      { materialId: 'mat_iron_ingot', qty: 1 },
      { materialId: 'mat_leather', qty: 1 },
      { materialId: 'mat_leather_strips', qty: 2 }
    ]
  },
  {
    id: 'cat_elven_dagger',
    name: 'Elven Dagger',
    category: 'Weapons',
    subCategory: 'Elven',
    description: 'Razor-thin gilded moonstone stiletto dagger.',
    stock: 0,
    customPrice: 0,
    useCustomPrice: false,
    recipe: [
      { materialId: 'mat_moonstone_ingot', qty: 1 },
      { materialId: 'mat_iron_ingot', qty: 1 },
      { materialId: 'mat_leather_strips', qty: 1 }
    ]
  },
  {
    id: 'cat_elven_sword',
    name: 'Elven Sword',
    category: 'Weapons',
    subCategory: 'Elven',
    description: 'Swift moonstone-and-quicksilver blade balanced for dueling.',
    stock: 0,
    customPrice: 0,
    useCustomPrice: false,
    recipe: [
      { materialId: 'mat_moonstone_ingot', qty: 1 },
      { materialId: 'mat_quicksilver_ingot', qty: 1 },
      { materialId: 'mat_iron_ingot', qty: 1 },
      { materialId: 'mat_leather_strips', qty: 1 }
    ]
  },
  {
    id: 'cat_elven_war_axe',
    name: 'Elven War Axe',
    category: 'Weapons',
    subCategory: 'Elven',
    description: 'Ornamental gilded Elven crescent war axe.',
    stock: 0,
    customPrice: 0,
    useCustomPrice: false,
    recipe: [
      { materialId: 'mat_moonstone_ingot', qty: 1 },
      { materialId: 'mat_quicksilver_ingot', qty: 1 },
      { materialId: 'mat_iron_ingot', qty: 1 },
      { materialId: 'mat_leather_strips', qty: 2 }
    ]
  },
  {
    id: 'cat_elven_mace',
    name: 'Elven Mace',
    category: 'Weapons',
    subCategory: 'Elven',
    description: 'Gilded moonstone mace with sharpened wing flanges.',
    stock: 0,
    customPrice: 0,
    useCustomPrice: false,
    recipe: [
      { materialId: 'mat_moonstone_ingot', qty: 2 },
      { materialId: 'mat_quicksilver_ingot', qty: 1 },
      { materialId: 'mat_iron_ingot', qty: 1 },
      { materialId: 'mat_leather_strips', qty: 1 }
    ]
  },
  {
    id: 'cat_elven_battleaxe',
    name: 'Elven Battleaxe',
    category: 'Weapons',
    subCategory: 'Elven',
    description: 'Light yet deadly two-handed moonstone battleaxe.',
    stock: 0,
    customPrice: 0,
    useCustomPrice: false,
    recipe: [
      { materialId: 'mat_moonstone_ingot', qty: 2 },
      { materialId: 'mat_quicksilver_ingot', qty: 1 },
      { materialId: 'mat_iron_ingot', qty: 1 },
      { materialId: 'mat_leather_strips', qty: 2 }
    ]
  },
  {
    id: 'cat_elven_greatsword',
    name: 'Elven Greatsword',
    category: 'Weapons',
    subCategory: 'Elven',
    description: 'Long gilded moonstone two-handed sword.',
    stock: 0,
    customPrice: 0,
    useCustomPrice: false,
    recipe: [
      { materialId: 'mat_moonstone_ingot', qty: 2 },
      { materialId: 'mat_quicksilver_ingot', qty: 1 },
      { materialId: 'mat_iron_ingot', qty: 2 },
      { materialId: 'mat_leather_strips', qty: 2 }
    ]
  },
  {
    id: 'cat_elven_warhammer',
    name: 'Elven Warhammer',
    category: 'Weapons',
    subCategory: 'Elven',
    description: 'Sculpted moonstone-and-quicksilver two-handed hammer.',
    stock: 0,
    customPrice: 0,
    useCustomPrice: false,
    recipe: [
      { materialId: 'mat_moonstone_ingot', qty: 2 },
      { materialId: 'mat_quicksilver_ingot', qty: 1 },
      { materialId: 'mat_iron_ingot', qty: 1 },
      { materialId: 'mat_leather_strips', qty: 3 }
    ]
  },
  {
    id: 'cat_elven_bow',
    name: 'Elven Bow',
    category: 'Weapons',
    subCategory: 'Elven',
    description: 'Sleek gilded moonstone bow prized by Elven marksmen.',
    stock: 0,
    customPrice: 0,
    useCustomPrice: false,
    recipe: [
      { materialId: 'mat_moonstone_ingot', qty: 2 },
      { materialId: 'mat_quicksilver_ingot', qty: 1 }
    ]
  },

  // --- GLASS (LIGHT ARMOR & WEAPONS) ---
  {
    id: 'cat_glass_armor',
    name: 'Glass Armor',
    category: 'Armor',
    subCategory: 'Glass',
    description: 'Crystalline green malachite plates set in gilded moonstone trim.',
    stock: 0,
    customPrice: 0,
    useCustomPrice: false,
    recipe: [
      { materialId: 'mat_malachite_ingot', qty: 8 },
      { materialId: 'mat_moonstone_ingot', qty: 4 },
      { materialId: 'mat_leather', qty: 1 },
      { materialId: 'mat_leather_strips', qty: 3 }
    ]
  },
  {
    id: 'cat_glass_boots',
    name: 'Glass Boots',
    category: 'Armor',
    subCategory: 'Glass',
    description: 'Lightweight malachite-armored boots for agile combatants.',
    stock: 0,
    customPrice: 0,
    useCustomPrice: false,
    recipe: [
      { materialId: 'mat_malachite_ingot', qty: 4 },
      { materialId: 'mat_moonstone_ingot', qty: 2 },
      { materialId: 'mat_leather', qty: 1 },
      { materialId: 'mat_leather_strips', qty: 2 }
    ]
  },
  {
    id: 'cat_glass_gauntlets',
    name: 'Glass Gauntlets',
    category: 'Armor',
    subCategory: 'Glass',
    description: 'Faceted refined malachite light gauntlets.',
    stock: 0,
    customPrice: 0,
    useCustomPrice: false,
    recipe: [
      { materialId: 'mat_malachite_ingot', qty: 2 },
      { materialId: 'mat_moonstone_ingot', qty: 2 },
      { materialId: 'mat_leather', qty: 1 },
      { materialId: 'mat_leather_strips', qty: 1 }
    ]
  },
  {
    id: 'cat_glass_helmet',
    name: 'Glass Helmet',
    category: 'Armor',
    subCategory: 'Glass',
    description: 'Crested emerald-malachite helm inlaid with moonstone.',
    stock: 0,
    customPrice: 0,
    useCustomPrice: false,
    recipe: [
      { materialId: 'mat_malachite_ingot', qty: 4 },
      { materialId: 'mat_moonstone_ingot', qty: 2 },
      { materialId: 'mat_leather', qty: 1 },
      { materialId: 'mat_leather_strips', qty: 2 }
    ]
  },
  {
    id: 'cat_glass_shield',
    name: 'Glass Shield',
    category: 'Armor',
    subCategory: 'Glass',
    description: 'Resilient volcanic-malachite light shield.',
    stock: 0,
    customPrice: 0,
    useCustomPrice: false,
    recipe: [
      { materialId: 'mat_malachite_ingot', qty: 8 },
      { materialId: 'mat_moonstone_ingot', qty: 2 },
      { materialId: 'mat_leather_strips', qty: 2 }
    ]
  },
  {
    id: 'cat_glass_dagger',
    name: 'Glass Dagger',
    category: 'Weapons',
    subCategory: 'Glass',
    description: 'Wickedly sharp refined malachite dagger.',
    stock: 0,
    customPrice: 0,
    useCustomPrice: false,
    recipe: [
      { materialId: 'mat_malachite_ingot', qty: 2 },
      { materialId: 'mat_moonstone_ingot', qty: 2 },
      { materialId: 'mat_leather_strips', qty: 1 }
    ]
  },
  {
    id: 'cat_glass_sword',
    name: 'Glass Sword',
    category: 'Weapons',
    subCategory: 'Glass',
    description: 'Gleaming emerald malachite blade with moonstone hilt.',
    stock: 0,
    customPrice: 0,
    useCustomPrice: false,
    recipe: [
      { materialId: 'mat_malachite_ingot', qty: 2 },
      { materialId: 'mat_moonstone_ingot', qty: 2 },
      { materialId: 'mat_leather_strips', qty: 1 }
    ]
  },
  {
    id: 'cat_glass_war_axe',
    name: 'Glass War Axe',
    category: 'Weapons',
    subCategory: 'Glass',
    description: 'Crystalline malachite war axe honed to a surgical edge.',
    stock: 0,
    customPrice: 0,
    useCustomPrice: false,
    recipe: [
      { materialId: 'mat_malachite_ingot', qty: 2 },
      { materialId: 'mat_moonstone_ingot', qty: 2 },
      { materialId: 'mat_leather_strips', qty: 2 }
    ]
  },
  {
    id: 'cat_glass_mace',
    name: 'Glass Mace',
    category: 'Weapons',
    subCategory: 'Glass',
    description: 'Jagged malachite-headed mace mounted in moonstone.',
    stock: 0,
    customPrice: 0,
    useCustomPrice: false,
    recipe: [
      { materialId: 'mat_malachite_ingot', qty: 4 },
      { materialId: 'mat_moonstone_ingot', qty: 2 },
      { materialId: 'mat_leather_strips', qty: 1 }
    ]
  },
  {
    id: 'cat_glass_battleaxe',
    name: 'Glass Battleaxe',
    category: 'Weapons',
    subCategory: 'Glass',
    description: 'Two-handed emerald malachite battleaxe.',
    stock: 0,
    customPrice: 0,
    useCustomPrice: false,
    recipe: [
      { materialId: 'mat_malachite_ingot', qty: 4 },
      { materialId: 'mat_moonstone_ingot', qty: 2 },
      { materialId: 'mat_leather_strips', qty: 2 }
    ]
  },
  {
    id: 'cat_glass_greatsword',
    name: 'Glass Greatsword',
    category: 'Weapons',
    subCategory: 'Glass',
    description: 'Masterwork two-handed refined malachite greatsword.',
    stock: 0,
    customPrice: 0,
    useCustomPrice: false,
    recipe: [
      { materialId: 'mat_malachite_ingot', qty: 4 },
      { materialId: 'mat_moonstone_ingot', qty: 4 },
      { materialId: 'mat_leather_strips', qty: 3 }
    ]
  },
  {
    id: 'cat_glass_warhammer',
    name: 'Glass Warhammer',
    category: 'Weapons',
    subCategory: 'Glass',
    description: 'Heavy faceted malachite warhammer with gilded fittings.',
    stock: 0,
    customPrice: 0,
    useCustomPrice: false,
    recipe: [
      { materialId: 'mat_malachite_ingot', qty: 4 },
      { materialId: 'mat_moonstone_ingot', qty: 2 },
      { materialId: 'mat_leather_strips', qty: 3 }
    ]
  },
  {
    id: 'cat_glass_bow',
    name: 'Glass Bow',
    category: 'Weapons',
    subCategory: 'Glass',
    description: 'High-tension crystalline malachite recurve bow.',
    stock: 0,
    customPrice: 0,
    useCustomPrice: false,
    recipe: [
      { materialId: 'mat_malachite_ingot', qty: 2 },
      { materialId: 'mat_moonstone_ingot', qty: 2 }
    ]
  },

  // --- EBONY (REMAINING HEAVY ARMOR & WEAPONS) ---
  {
    id: 'cat_ebony_armor',
    name: 'Ebony Armor',
    category: 'Armor',
    subCategory: 'Ebony',
    description: 'Jet-black engraved ebony plate crafted for elite warriors.',
    stock: 0,
    customPrice: 0,
    useCustomPrice: false,
    recipe: [
      { materialId: 'mat_ebony_ingot', qty: 10 },
      { materialId: 'mat_leather_strips', qty: 3 }
    ]
  },
  {
    id: 'cat_ebony_boots',
    name: 'Ebony Boots',
    category: 'Armor',
    subCategory: 'Ebony',
    description: 'Heavy silver-filigreed ebony boots.',
    stock: 0,
    customPrice: 0,
    useCustomPrice: false,
    recipe: [
      { materialId: 'mat_ebony_ingot', qty: 6 },
      { materialId: 'mat_leather_strips', qty: 2 }
    ]
  },
  {
    id: 'cat_ebony_gauntlets',
    name: 'Ebony Gauntlets',
    category: 'Armor',
    subCategory: 'Ebony',
    description: 'Articulated volcanic-glass ebony gauntlets.',
    stock: 0,
    customPrice: 0,
    useCustomPrice: false,
    recipe: [
      { materialId: 'mat_ebony_ingot', qty: 4 },
      { materialId: 'mat_leather_strips', qty: 2 }
    ]
  },
  {
    id: 'cat_ebony_helmet',
    name: 'Ebony Helmet',
    category: 'Armor',
    subCategory: 'Ebony',
    description: 'Enclosed dark ebony visor helm etched with filigree.',
    stock: 0,
    customPrice: 0,
    useCustomPrice: false,
    recipe: [
      { materialId: 'mat_ebony_ingot', qty: 6 },
      { materialId: 'mat_leather_strips', qty: 2 }
    ]
  },
  {
    id: 'cat_ebony_dagger',
    name: 'Ebony Dagger',
    category: 'Weapons',
    subCategory: 'Ebony',
    description: 'Sleek obsidian-dark ebony dagger.',
    stock: 0,
    customPrice: 0,
    useCustomPrice: false,
    recipe: [
      { materialId: 'mat_ebony_ingot', qty: 2 },
      { materialId: 'mat_leather_strips', qty: 1 }
    ]
  },
  {
    id: 'cat_ebony_sword',
    name: 'Ebony Sword',
    category: 'Weapons',
    subCategory: 'Ebony',
    description: 'Deadly curved ebony blade of Skyforge mastery.',
    stock: 0,
    customPrice: 0,
    useCustomPrice: false,
    recipe: [
      { materialId: 'mat_ebony_ingot', qty: 4 },
      { materialId: 'mat_leather_strips', qty: 1 }
    ]
  },
  {
    id: 'cat_ebony_mace',
    name: 'Ebony Mace',
    category: 'Weapons',
    subCategory: 'Ebony',
    description: 'Crushing flanged ebony mace.',
    stock: 0,
    customPrice: 0,
    useCustomPrice: false,
    recipe: [
      { materialId: 'mat_ebony_ingot', qty: 6 },
      { materialId: 'mat_leather_strips', qty: 1 }
    ]
  },
  {
    id: 'cat_ebony_battleaxe',
    name: 'Ebony Battleaxe',
    category: 'Weapons',
    subCategory: 'Ebony',
    description: 'Heavy double-bladed ebony battleaxe.',
    stock: 0,
    customPrice: 0,
    useCustomPrice: false,
    recipe: [
      { materialId: 'mat_ebony_ingot', qty: 10 },
      { materialId: 'mat_leather_strips', qty: 2 }
    ]
  },
  {
    id: 'cat_ebony_greatsword',
    name: 'Ebony Greatsword',
    category: 'Weapons',
    subCategory: 'Ebony',
    description: 'Masterwork two-handed ebony greatsword.',
    stock: 0,
    customPrice: 0,
    useCustomPrice: false,
    recipe: [
      { materialId: 'mat_ebony_ingot', qty: 10 },
      { materialId: 'mat_leather_strips', qty: 2 }
    ]
  },
  {
    id: 'cat_ebony_warhammer',
    name: 'Ebony Warhammer',
    category: 'Weapons',
    subCategory: 'Ebony',
    description: 'Monolithic black ebony warhammer.',
    stock: 0,
    customPrice: 0,
    useCustomPrice: false,
    recipe: [
      { materialId: 'mat_ebony_ingot', qty: 10 },
      { materialId: 'mat_leather_strips', qty: 3 }
    ]
  },
  {
    id: 'cat_ebony_bow',
    name: 'Ebony Bow',
    category: 'Weapons',
    subCategory: 'Ebony',
    description: 'Silent matte-black ebony bow of immense draw weight.',
    stock: 0,
    customPrice: 0,
    useCustomPrice: false,
    recipe: [{ materialId: 'mat_ebony_ingot', qty: 6 }]
  },

  // --- DRAGONSCALE (LIGHT ARMOR) ---
  {
    id: 'cat_dragonscale_armor',
    name: 'Dragonscale Armor',
    category: 'Armor',
    subCategory: 'Dragonscale',
    description: 'Pinnacle light armor crafted from interlocking dragon scales and iron.',
    stock: 0,
    customPrice: 0,
    useCustomPrice: false,
    recipe: [
      { materialId: 'mat_dragon_scales', qty: 4 },
      { materialId: 'mat_iron_ingot', qty: 2 },
      { materialId: 'mat_leather', qty: 1 },
      { materialId: 'mat_leather_strips', qty: 3 }
    ]
  },
  {
    id: 'cat_dragonscale_boots',
    name: 'Dragonscale Boots',
    category: 'Armor',
    subCategory: 'Dragonscale',
    description: 'Light dragon-scaled boots riveted with iron reinforcement.',
    stock: 0,
    customPrice: 0,
    useCustomPrice: false,
    recipe: [
      { materialId: 'mat_dragon_scales', qty: 2 },
      { materialId: 'mat_iron_ingot', qty: 1 },
      { materialId: 'mat_leather', qty: 1 },
      { materialId: 'mat_leather_strips', qty: 2 }
    ]
  },
  {
    id: 'cat_dragonscale_gauntlets',
    name: 'Dragonscale Gauntlets',
    category: 'Armor',
    subCategory: 'Dragonscale',
    description: 'Supple leather gauntlets shielded in overlapping dragon scales.',
    stock: 0,
    customPrice: 0,
    useCustomPrice: false,
    recipe: [
      { materialId: 'mat_dragon_scales', qty: 2 },
      { materialId: 'mat_iron_ingot', qty: 1 },
      { materialId: 'mat_leather', qty: 1 },
      { materialId: 'mat_leather_strips', qty: 2 }
    ]
  },
  {
    id: 'cat_dragonscale_helmet',
    name: 'Dragonscale Helmet',
    category: 'Armor',
    subCategory: 'Dragonscale',
    description: 'Fierce horned dragonscale helm forged for legendary heroes.',
    stock: 0,
    customPrice: 0,
    useCustomPrice: false,
    recipe: [
      { materialId: 'mat_dragon_scales', qty: 2 },
      { materialId: 'mat_iron_ingot', qty: 1 },
      { materialId: 'mat_leather', qty: 1 },
      { materialId: 'mat_leather_strips', qty: 2 }
    ]
  },
  {
    id: 'cat_dragonscale_shield',
    name: 'Dragonscale Shield',
    category: 'Armor',
    subCategory: 'Dragonscale',
    description: 'Impenetrable light shield plated in cured dragon scales.',
    stock: 0,
    customPrice: 0,
    useCustomPrice: false,
    recipe: [
      { materialId: 'mat_dragon_scales', qty: 4 },
      { materialId: 'mat_iron_ingot', qty: 2 },
      { materialId: 'mat_leather_strips', qty: 2 }
    ]
  },

  // --- AMMO (ARROWS — 24 PER CRAFT) ---
  {
    id: 'cat_iron_arrow',
    name: 'Iron Arrow',
    category: 'Ammo',
    subCategory: 'Iron',
    description: 'Bundle of 24 iron-tipped arrows fletched at the Skyforge.',
    packSize: 24,
    stock: 0,
    customPrice: 0,
    useCustomPrice: false,
    recipe: [
      { materialId: 'mat_iron_ingot', qty: 1 },
      { materialId: 'mat_firewood', qty: 1 }
    ]
  },
  {
    id: 'cat_steel_arrow',
    name: 'Steel Arrow',
    category: 'Ammo',
    subCategory: 'Steel',
    description: 'Bundle of 24 balanced steel-tipped arrows.',
    packSize: 24,
    stock: 0,
    customPrice: 0,
    useCustomPrice: false,
    recipe: [
      { materialId: 'mat_steel_ingot', qty: 1 },
      { materialId: 'mat_firewood', qty: 1 }
    ]
  },
  {
    id: 'cat_dwarven_arrow',
    name: 'Dwarven Arrow',
    category: 'Ammo',
    subCategory: 'Dwarven',
    description: 'Bundle of 24 heavy Dwemer metal arrows.',
    packSize: 24,
    stock: 0,
    customPrice: 0,
    useCustomPrice: false,
    recipe: [
      { materialId: 'mat_dwarven_ingot', qty: 1 },
      { materialId: 'mat_firewood', qty: 1 }
    ]
  },
  {
    id: 'cat_orcish_arrow',
    name: 'Orcish Arrow',
    category: 'Ammo',
    subCategory: 'Orichalcum',
    description: 'Bundle of 24 jagged orichalcum hunting arrows.',
    packSize: 24,
    stock: 0,
    customPrice: 0,
    useCustomPrice: false,
    recipe: [
      { materialId: 'mat_orichalcum_ingot', qty: 1 },
      { materialId: 'mat_firewood', qty: 1 }
    ]
  },
  {
    id: 'cat_elven_arrow',
    name: 'Elven Arrow',
    category: 'Ammo',
    subCategory: 'Elven',
    description: 'Bundle of 24 lightweight refined moonstone arrows.',
    packSize: 24,
    stock: 0,
    customPrice: 0,
    useCustomPrice: false,
    recipe: [
      { materialId: 'mat_moonstone_ingot', qty: 1 },
      { materialId: 'mat_firewood', qty: 1 }
    ]
  },
  {
    id: 'cat_glass_arrow',
    name: 'Glass Arrow',
    category: 'Ammo',
    subCategory: 'Glass',
    description: 'Bundle of 24 razor-edged malachite glass arrows.',
    packSize: 24,
    stock: 0,
    customPrice: 0,
    useCustomPrice: false,
    recipe: [
      { materialId: 'mat_malachite_ingot', qty: 1 },
      { materialId: 'mat_firewood', qty: 1 }
    ]
  },
  {
    id: 'cat_ebony_arrow',
    name: 'Ebony Arrow',
    category: 'Ammo',
    subCategory: 'Ebony',
    description: 'Bundle of 24 armor-piercing ebony arrows.',
    packSize: 24,
    stock: 0,
    customPrice: 0,
    useCustomPrice: false,
    recipe: [
      { materialId: 'mat_ebony_ingot', qty: 1 },
      { materialId: 'mat_firewood', qty: 1 }
    ]
  }
];

export const INITIAL_CATALOG_ITEMS_RAW = syncAutoArmorSets(INITIAL_CATALOG_BASE_ITEMS).items;

export const SMELTED_MAT_TO_CATALOG_ID = {
  mat_iron_ingot: 'cat_iron_ingot',
  mat_steel_ingot: 'cat_steel_ingot',
  mat_corundum_ingot: 'cat_corundum_ingot',
  mat_silver_ingot: 'cat_silver_ingot',
  mat_quicksilver_ingot: 'cat_quicksilver_ingot',
  mat_dwarven_ingot: 'cat_dwarven_ingot',
  mat_orichalcum_ingot: 'cat_orichalcum_ingot',
  mat_malachite_ingot: 'cat_malachite_ingot',
  mat_stalhrim_ingot: 'cat_stalhrim_ingot',
  mat_ebony_ingot: 'cat_ebony_ingot',
  mat_gold_ingot: 'cat_gold_ingot',
  mat_moonstone_ingot: 'cat_moonstone_ingot'
};

export const DEFAULT_SMELT_RECIPES_BY_ID = {
  mat_iron_ingot: [
    { materialId: 'mat_iron_ore', nameHint: 'iron ore', qty: 2 },
    { materialId: 'mat_poor_charcoal', nameHint: 'poor charcoal', qty: 1 }
  ],
  mat_steel_ingot: [
    { materialId: 'mat_iron_ore', nameHint: 'iron ore', qty: 1 },
    { materialId: 'mat_corundum_ore', nameHint: 'corundum ore', qty: 1 },
    { materialId: 'mat_poor_charcoal', nameHint: 'poor charcoal', qty: 1 }
  ],
  mat_corundum_ingot: [
    { materialId: 'mat_corundum_ore', nameHint: 'corundum ore', qty: 2 },
    { materialId: 'mat_poor_charcoal', nameHint: 'poor charcoal', qty: 1 }
  ],
  mat_silver_ingot: [
    { materialId: 'mat_silver_ore', nameHint: 'silver ore', qty: 2 },
    { materialId: 'mat_charcoal', nameHint: 'charcoal', qty: 1 }
  ],
  mat_quicksilver_ingot: [
    { materialId: 'mat_quicksilver_ore', nameHint: 'quicksilver ore', qty: 2 },
    { materialId: 'mat_briquettes', nameHint: 'charcoal briquettes', qty: 1 }
  ],
  mat_dwarven_ingot: [{ materialId: 'mat_dwemer_plate', nameHint: 'small dwemer plate', qty: 1 }],
  mat_orichalcum_ingot: [
    { materialId: 'mat_orichalcum_ore', nameHint: 'orichalcum ore', qty: 2 },
    { materialId: 'mat_briquettes', nameHint: 'charcoal briquettes', qty: 1 }
  ],
  mat_malachite_ingot: [
    { materialId: 'mat_malachite_ore', nameHint: 'malachite ore', qty: 2 },
    { materialId: 'mat_coke', nameHint: 'coke', qty: 1 }
  ],
  mat_stalhrim_ingot: [
    { materialId: 'mat_stalhrim_ore', nameHint: 'stalhrim', qty: 2 },
    { materialId: 'mat_coke', nameHint: 'coke', qty: 1 }
  ],
  mat_ebony_ingot: [
    { materialId: 'mat_ebony_ore', nameHint: 'ebony ore', qty: 2 },
    { materialId: 'mat_coke', nameHint: 'coke', qty: 1 }
  ],
  mat_gold_ingot: [
    { materialId: 'mat_gold_ore', nameHint: 'gold ore', qty: 2 },
    { materialId: 'mat_charcoal', nameHint: 'charcoal', qty: 1 }
  ],
  mat_moonstone_ingot: [
    { materialId: 'mat_moonstone_ore', nameHint: 'moonstone ore', qty: 2 },
    { materialId: 'mat_briquettes', nameHint: 'charcoal briquettes', qty: 1 }
  ]
};
