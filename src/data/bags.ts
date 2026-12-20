import { CraftingRecipe, ItemTemplate } from '../types/game';
import { getGearCraftTierSpec } from './gearCraftRecipes';

/**
 * Tiered Equipable Bag Catalog (Lv. 1 Starter Pouch -> Lv. 5, 10, 15, 20, 25, 30, 35, 40, 45, 50)
 * Each Bag expands total inventory slot capacity. Stackable items cap at 30 per slot and spill into new slots.
 */

interface BagSpec {
  id: string;
  name: string;
  minLevel: number;
  bagSlots: number;
  baseValue: number;
  rarity: ItemTemplate['rarity'];
  description: string;
}

const BAG_SPECS: BagSpec[] = [
  {
    id: 'bag_lv1_pouch',
    name: "Traveler's Cloth Pouch",
    minLevel: 1,
    bagSlots: 24,
    baseValue: 40,
    rarity: 'common',
    description: 'Starter adventurer pouch with 24 inventory slots. Stackable items hold up to 30 per slot.',
  },
  {
    id: 'bag_lv5_satchel',
    name: 'Apprentice Leather Satchel',
    minLevel: 5,
    bagSlots: 32,
    baseValue: 140,
    rarity: 'common',
    description: 'Stitched cured-leather satchel expanding inventory capacity to 32 slots.',
  },
  {
    id: 'bag_lv10_pack',
    name: "Scout's Reinforced Pack",
    minLevel: 10,
    bagSlots: 40,
    baseValue: 310,
    rarity: 'uncommon',
    description: 'Riveted expedition pack with side straps expanding inventory capacity to 40 slots.',
  },
  {
    id: 'bag_lv15_knapsack',
    name: "Ranger's Ironbound Knapsack",
    minLevel: 15,
    bagSlots: 48,
    baseValue: 540,
    rarity: 'uncommon',
    description: 'Iron-clasped frontier knapsack providing 48 organized inventory slots.',
  },
  {
    id: 'bag_lv20_duffel',
    name: "Merchant's Guild Duffel",
    minLevel: 20,
    bagSlots: 56,
    baseValue: 860,
    rarity: 'rare',
    description: 'Spacious caravan guild duffel crafted with silver buckles for 56 inventory slots.',
  },
  {
    id: 'bag_lv25_warpack',
    name: 'Vanguard War-Pack',
    minLevel: 25,
    bagSlots: 64,
    baseValue: 1280,
    rarity: 'rare',
    description: 'Heavy campaign war-pack engineered to haul 64 slots of gear and spoils.',
  },
  {
    id: 'bag_lv30_haversack',
    name: 'Mithril-Clasped Haversack',
    minLevel: 30,
    bagSlots: 72,
    baseValue: 1850,
    rarity: 'rare',
    description: 'Featherweight mithril-framed haversack granting 72 inventory slots.',
  },
  {
    id: 'bag_lv35_dimensional',
    name: 'Arcane Weave Dimensional Pack',
    minLevel: 35,
    bagSlots: 80,
    baseValue: 2600,
    rarity: 'epic',
    description: 'Moonpetal-stitched arcane pack folding inner space for 80 inventory slots.',
  },
  {
    id: 'bag_lv40_trunk',
    name: 'Dragonhide Expedition Trunk',
    minLevel: 40,
    bagSlots: 90,
    baseValue: 3550,
    rarity: 'epic',
    description: 'Obsidian-strapped dragonhide pack built for endgame delves with 90 inventory slots.',
  },
  {
    id: 'bag_lv45_starlight',
    name: 'Starlight Spatial Satchel',
    minLevel: 45,
    bagSlots: 100,
    baseValue: 4700,
    rarity: 'epic',
    description: 'Astral-thread spatial satchel effortlessly storing 100 inventory slots.',
  },
  {
    id: 'bag_lv50_sovereign',
    name: 'Sovereign Vault-Bag',
    minLevel: 50,
    bagSlots: 120,
    baseValue: 6400,
    rarity: 'legendary',
    description: 'Pinnacle royal dimensional vault-bag granting a massive 120 inventory slots.',
  },
];

export const BAG_TEMPLATES: Record<string, ItemTemplate> = {};
export const BAG_SHOP_IDS: string[] = [];
export const BAG_CRAFT_RECIPES: CraftingRecipe[] = [];

for (const spec of BAG_SPECS) {
  BAG_TEMPLATES[spec.id] = {
    id: spec.id,
    name: spec.name,
    category: 'bag',
    spriteKey: 'icon_bag',
    description: spec.description,
    baseValue: spec.baseValue,
    stackable: false,
    rarity: spec.rarity,
    minLevel: spec.minLevel,
    bagSlots: spec.bagSlots,
  };
  BAG_SHOP_IDS.push(spec.id);

  if (spec.minLevel >= 5) {
    const tier = getGearCraftTierSpec(spec.minLevel);
    BAG_CRAFT_RECIPES.push({
      id: `rec_craft_${spec.id}`,
      name: `${spec.name} (${spec.bagSlots} Slots)`,
      station: 'smithing',
      requiredLifeSkill: 'smithing',
      minSkillLevel: tier.minSkillLevel,
      minBaseLevel: tier.minBaseLevel,
      craftTier: tier.craftTier,
      outputItemId: spec.id,
      outputQty: 1,
      ingredients: [
        { itemId: 'mat_cured_leather', qty: Math.max(2, tier.qtyBase + 1) },
        { itemId: tier.primaryMetal, qty: Math.max(1, tier.qtyBase) },
        ...(spec.minLevel >= 20 ? [{ itemId: tier.clothReagent, qty: Math.max(1, tier.qtyBase) }] : []),
      ],
      description: `Lv.${spec.minLevel} Bag expanding inventory capacity to ${spec.bagSlots} slots.`,
    });
  }
}
