import { CraftingRecipe, ItemAffix, ItemInstance, ItemTemplate, Rarity } from '../types/game';
import {
  RARITY_ALL_STAT_BONUS_PCT,
  RARITY_CR_CD_RANGES,
  getGearGradeFromLevel,
  rollGearBonusPct,
  rollRarityCrCd,
  rollUnifiedRarity,
} from './balanceConfig';
import { SUB_WEAPON_SHOP_IDS, SUB_WEAPON_TEMPLATES } from './subWeapons';
import { EXPANDED_WEAPON_SHOP_IDS, EXPANDED_WEAPON_TEMPLATES } from './expandedWeapons';
import {
  HIGH_TIER_EXTRA_ARMOR_IDS,
  HIGH_TIER_GEAR_TEMPLATES,
  HIGH_TIER_SUB_WEAPON_IDS,
} from './highTierGear';
import { JOB_ARMOR_SHOP_IDS, JOB_ARMOR_TEMPLATES } from './jobArmors';
import { BAG_CRAFT_RECIPES, BAG_SHOP_IDS, BAG_TEMPLATES } from './bags';
import { buildGearCraftRecipes, getGearCraftTierSpec } from './gearCraftRecipes';
import { getWeaponCombatProfile } from './jobs';

export const RARITY_CONFIG: Record<Rarity, { label: string; color: string; bg: string; mult: number; allStatPct: number }> = {
  common: { label: 'Common', color: '#cbd5e1', bg: '#334155', mult: 1.0, allStatPct: RARITY_ALL_STAT_BONUS_PCT.common },
  uncommon: { label: 'Uncommon', color: '#4ade80', bg: '#14532d', mult: 1.1, allStatPct: RARITY_ALL_STAT_BONUS_PCT.uncommon },
  rare: { label: 'Rare', color: '#60a5fa', bg: '#1e3a8a', mult: 1.2, allStatPct: RARITY_ALL_STAT_BONUS_PCT.rare },
  epic: { label: 'Epic', color: '#c084fc', bg: '#581c87', mult: 1.3, allStatPct: RARITY_ALL_STAT_BONUS_PCT.epic },
  legendary: { label: 'Legendary', color: '#fbbf24', bg: '#78350f', mult: 1.4, allStatPct: RARITY_ALL_STAT_BONUS_PCT.legendary },
};

const CORE_ITEM_TEMPLATES: Record<string, ItemTemplate> = {
  // === WEAPONS (ALL 9 TYPES · LOW TO HIGH TIERS, UNLOCKED BY WEAPON MASTERY LV) ===
  // -- SWORDS (Paladin / Knight) --
  wpn_sword_iron: {
    id: 'wpn_sword_iron', name: 'Valdris Iron Sword', category: 'weapon', spriteKey: 'icon_sword',
    description: 'Balanced steel blade forged for Paladins and frontline warriors.', baseValue: 55, stackable: false,
    rarity: 'common', minLevel: 1, requiredSkillLevel: 1, weaponType: 'sword', range: 1, atk: 5, def: 1, crit: 0, critDmg: 0,
  },
  wpn_sword_steel: {
    id: 'wpn_sword_steel', name: 'Vanguard Steel Broadsword', category: 'weapon', spriteKey: 'icon_sword',
    description: 'Tempered knight broadsword built for skirmishes beyond the meadows.', baseValue: 130, stackable: false,
    rarity: 'uncommon', minLevel: 5, requiredSkillLevel: 2, weaponType: 'sword', range: 1, atk: 12, def: 2, crit: 3, critDmg: 3,
  },
  wpn_sword_silver: {
    id: 'wpn_sword_silver', name: 'Dawnlight Silverblade', category: 'weapon', spriteKey: 'icon_sword',
    description: 'Silver-inlaid blade especially deadly against creatures of darkness.', baseValue: 230, stackable: false,
    rarity: 'rare', minLevel: 10, requiredSkillLevel: 3, weaponType: 'sword', range: 1, atk: 19, def: 3, crit: 6, critDmg: 6,
  },
  wpn_sword_rune: {
    id: 'wpn_sword_rune', name: 'Runeblade Claymore', category: 'weapon', spriteKey: 'icon_sword',
    description: 'Heavy greatsword etched with Valdris runes for high-tier dungeons.', baseValue: 410, stackable: false,
    rarity: 'epic', minLevel: 15, requiredSkillLevel: 4, weaponType: 'sword', range: 1, atk: 27, mag: 6, def: 4, crit: 8, critDmg: 8,
  },
  wpn_sword_dragon: {
    id: 'wpn_sword_dragon', name: 'Ignis Flamebrand', category: 'weapon', spriteKey: 'icon_sword',
    description: 'Legendary blade tempered from volcanic dragon scales.', baseValue: 680, stackable: false,
    rarity: 'legendary', minLevel: 20, requiredSkillLevel: 4, weaponType: 'sword', range: 1, atk: 35, mag: 10, def: 5, crit: 10, critDmg: 10,
  },

  // -- AXES (Berserker) --
  wpn_axe_iron: {
    id: 'wpn_axe_iron', name: 'Iron Battleaxe', category: 'weapon', spriteKey: 'icon_axe',
    description: 'Heavy two-handed war axe built for devastating cleaves.', baseValue: 60, stackable: false,
    rarity: 'common', minLevel: 1, requiredSkillLevel: 1, weaponType: 'axe', range: 1, atk: 6, crit: 1, critDmg: 1,
  },
  wpn_axe_raider: {
    id: 'wpn_axe_raider', name: 'Redscale Raider Cleaver', category: 'weapon', spriteKey: 'icon_axe',
    description: 'Weighted steel cleaver favored by canyon marauders.', baseValue: 140, stackable: false,
    rarity: 'uncommon', minLevel: 5, requiredSkillLevel: 2, weaponType: 'axe', range: 1, atk: 14, crit: 3, critDmg: 3,
  },
  wpn_axe_war: {
    id: 'wpn_axe_war', name: 'Twin-Edge Waraxe', category: 'weapon', spriteKey: 'icon_axe',
    description: 'Double-bitted executioner axe capable of splitting heavy plate.', baseValue: 245, stackable: false,
    rarity: 'rare', minLevel: 10, requiredSkillLevel: 3, weaponType: 'axe', range: 1, atk: 21, crit: 6, critDmg: 6,
  },
  wpn_axe_obsidian: {
    id: 'wpn_axe_obsidian', name: 'Crimson Obsidian Axe', category: 'weapon', spriteKey: 'icon_axe',
    description: 'Razor-edged obsidian cleaver glowing with subterranean heat.', baseValue: 400, stackable: false,
    rarity: 'epic', minLevel: 15, requiredSkillLevel: 4, weaponType: 'axe', range: 1, atk: 29, crit: 8, critDmg: 8,
  },
  wpn_axe_titan: {
    id: 'wpn_axe_titan', name: 'Bloodreaver Great-Axe', category: 'weapon', spriteKey: 'icon_axe',
    description: 'Mythic berserker waraxe forged to fell sovereign beasts.', baseValue: 690, stackable: false,
    rarity: 'legendary', minLevel: 20, requiredSkillLevel: 4, weaponType: 'axe', range: 1, atk: 38, crit: 11, critDmg: 11,
  },

  // -- BOWS (Ranger) --
  wpn_bow_hunter: {
    id: 'wpn_bow_hunter', name: 'Oak Hunter Bow', category: 'weapon', spriteKey: 'icon_bow',
    description: 'Supple recurve bow crafted for accurate long-range volleys.', baseValue: 55, stackable: false,
    rarity: 'common', minLevel: 1, requiredSkillLevel: 1, weaponType: 'bow', range: 4, atk: 5, crit: 2, critDmg: 2,
  },
  wpn_bow_recurve: {
    id: 'wpn_bow_recurve', name: 'Ashwood Recurve Bow', category: 'weapon', spriteKey: 'icon_bow',
    description: 'Laminated horn-and-ash bow with snappy draw power.', baseValue: 135, stackable: false,
    rarity: 'uncommon', minLevel: 5, requiredSkillLevel: 2, weaponType: 'bow', range: 4, atk: 12, crit: 5, critDmg: 5,
  },
  wpn_bow_elven: {
    id: 'wpn_bow_elven', name: 'Windwhisper Longbow', category: 'weapon', spriteKey: 'icon_bow',
    description: 'Featherweight longbow prized by seasoned marksmen.', baseValue: 235, stackable: false,
    rarity: 'rare', minLevel: 10, requiredSkillLevel: 3, weaponType: 'bow', range: 5, atk: 19, crit: 9, critDmg: 9,
  },
  wpn_bow_frost: {
    id: 'wpn_bow_frost', name: 'Frostwind Warbow', category: 'weapon', spriteKey: 'icon_bow',
    description: 'Tundra yew warbow that looses razor-sharp glacial shafts.', baseValue: 395, stackable: false,
    rarity: 'epic', minLevel: 15, requiredSkillLevel: 4, weaponType: 'bow', range: 5, atk: 27, crit: 12, critDmg: 12,
  },
  wpn_bow_sun: {
    id: 'wpn_bow_sun', name: 'Sunstrike Sovereign Bow', category: 'weapon', spriteKey: 'icon_bow',
    description: 'Gilded greatbow blessed with desert sunfire for lethal precision.', baseValue: 675, stackable: false,
    rarity: 'legendary', minLevel: 20, requiredSkillLevel: 4, weaponType: 'bow', range: 5, atk: 35, crit: 15, critDmg: 15,
  },

  // -- DAGGERS (Assassin & Alchemist) --
  wpn_dagger_shadow: {
    id: 'wpn_dagger_shadow', name: 'Shadowfang Dagger', category: 'weapon', spriteKey: 'icon_dagger',
    description: 'Slim stiletto balanced for swift, high-critical strikes.', baseValue: 50, stackable: false,
    rarity: 'common', minLevel: 1, requiredSkillLevel: 1, weaponType: 'dagger', range: 1, atk: 5, crit: 4, critDmg: 4,
  },
  wpn_dagger_alch: {
    id: 'wpn_dagger_alch', name: 'Alchemist Lancet', category: 'weapon', spriteKey: 'icon_dagger',
    description: 'Grooved blade designed to channel corrosive venoms and elixirs.', baseValue: 55, stackable: false,
    rarity: 'common', minLevel: 1, requiredSkillLevel: 1, weaponType: 'dagger', range: 1, atk: 4, mag: 4, crit: 1, critDmg: 1,
  },
  wpn_dagger_corsair: {
    id: 'wpn_dagger_corsair', name: 'Corsair Dirk', category: 'weapon', spriteKey: 'icon_dagger',
    description: 'Curved coastal blade built for rapid counter-thrusts.', baseValue: 130, stackable: false,
    rarity: 'uncommon', minLevel: 5, requiredSkillLevel: 2, weaponType: 'dagger', range: 1, atk: 12, mag: 4, crit: 7, critDmg: 7,
  },
  wpn_dagger_viper: {
    id: 'wpn_dagger_viper', name: 'Mirefang Venomblade', category: 'weapon', spriteKey: 'icon_dagger',
    description: 'Rare dagger lined with venom crystals harvested in the Cursed Mire.', baseValue: 255, stackable: false,
    rarity: 'rare', minLevel: 10, requiredSkillLevel: 3, weaponType: 'dagger', range: 1, atk: 19, mag: 8, crit: 11, critDmg: 11,
  },
  wpn_dagger_phantom: {
    id: 'wpn_dagger_phantom', name: 'Phantom Dusk Kris', category: 'weapon', spriteKey: 'icon_dagger',
    description: 'Wavy shadow-forged kris that slices silently through armor.', baseValue: 410, stackable: false,
    rarity: 'epic', minLevel: 15, requiredSkillLevel: 4, weaponType: 'dagger', range: 1, atk: 27, mag: 11, crit: 14, critDmg: 14,
  },
  wpn_dagger_abyss: {
    id: 'wpn_dagger_abyss', name: 'Abyssal Nightblade', category: 'weapon', spriteKey: 'icon_dagger',
    description: 'Legendary assassin blade pulsing with lethal void energy.', baseValue: 685, stackable: false,
    rarity: 'legendary', minLevel: 20, requiredSkillLevel: 4, weaponType: 'dagger', range: 1, atk: 35, mag: 14, crit: 18, critDmg: 18,
  },

  // -- STAVES (Arcanist / Mage) --
  wpn_staff_apprentice: {
    id: 'wpn_staff_apprentice', name: 'Aether Crystal Staff', category: 'weapon', spriteKey: 'icon_staff',
    description: 'Focuses raw arcane currents for apprentice Arcanists.', baseValue: 60, stackable: false,
    rarity: 'common', minLevel: 1, requiredSkillLevel: 1, weaponType: 'staff', range: 3, atk: 2, mag: 6, crit: 0, critDmg: 0,
  },
  wpn_staff_ember: {
    id: 'wpn_staff_ember', name: 'Emberwood Conduit Staff', category: 'weapon', spriteKey: 'icon_staff',
    description: 'Charred ironwood stave tipped with a warm mana ruby.', baseValue: 138, stackable: false,
    rarity: 'uncommon', minLevel: 5, requiredSkillLevel: 2, weaponType: 'staff', range: 3, atk: 4, mag: 13, maxMp: 10, crit: 2, critDmg: 2,
  },
  wpn_staff_frost: {
    id: 'wpn_staff_frost', name: 'Frostspire Channeler', category: 'weapon', spriteKey: 'icon_staff',
    description: 'Crystalline highland rod amplifying elemental spell precision.', baseValue: 250, stackable: false,
    rarity: 'rare', minLevel: 10, requiredSkillLevel: 3, weaponType: 'staff', range: 4, atk: 5, mag: 21, maxMp: 15, crit: 5, critDmg: 5,
  },
  wpn_staff_arcane: {
    id: 'wpn_staff_arcane', name: 'Starweaver Rod', category: 'weapon', spriteKey: 'icon_staff',
    description: 'Ancient spellcaster relic that amplifies elemental devastation.', baseValue: 415, stackable: false,
    rarity: 'epic', minLevel: 15, requiredSkillLevel: 4, weaponType: 'staff', range: 4, atk: 6, mag: 29, maxMp: 22, crit: 7, critDmg: 7,
  },
  wpn_staff_astral: {
    id: 'wpn_staff_astral', name: 'Astral Sovereign Staff', category: 'weapon', spriteKey: 'icon_staff',
    description: 'Celestial archmage staff radiating boundless arcane brilliance.', baseValue: 690, stackable: false,
    rarity: 'legendary', minLevel: 20, requiredSkillLevel: 4, weaponType: 'staff', range: 4, atk: 8, mag: 38, maxMp: 32, crit: 10, critDmg: 10,
  },

  // -- MACES (Cleric) --
  wpn_mace_oak: {
    id: 'wpn_mace_oak', name: 'Ironwood Holy Mace', category: 'weapon', spriteKey: 'icon_mace',
    description: 'Blessed clerical mace forged to shatter the undead.', baseValue: 55, stackable: false,
    rarity: 'common', minLevel: 1, requiredSkillLevel: 1, weaponType: 'mace', range: 1, atk: 4, mag: 5, crit: 0, critDmg: 0,
  },
  wpn_mace_templar: {
    id: 'wpn_mace_templar', name: 'Templar Flanged Mace', category: 'weapon', spriteKey: 'icon_mace',
    description: 'Silver-chased sanctuary mace balancing melee force and holy magic.', baseValue: 135, stackable: false,
    rarity: 'uncommon', minLevel: 5, requiredSkillLevel: 2, weaponType: 'mace', range: 1, atk: 10, mag: 11, maxMp: 8, crit: 2, critDmg: 2,
  },
  wpn_mace_sun: {
    id: 'wpn_mace_sun', name: 'Sunfire Scepter', category: 'weapon', spriteKey: 'icon_mace',
    description: 'Radiates solar warmth that empowers restorative rites.', baseValue: 245, stackable: false,
    rarity: 'rare', minLevel: 10, requiredSkillLevel: 3, weaponType: 'mace', range: 1, atk: 16, mag: 19, maxMp: 14, crit: 5, critDmg: 5,
  },
  wpn_mace_sanctum: {
    id: 'wpn_mace_sanctum', name: 'Sanctum Dawnmace', category: 'weapon', spriteKey: 'icon_mace',
    description: 'Consecrated war scepter wielded by high cathedral inquisitors.', baseValue: 405, stackable: false,
    rarity: 'epic', minLevel: 15, requiredSkillLevel: 4, weaponType: 'mace', range: 1, atk: 23, mag: 27, maxMp: 22, crit: 7, critDmg: 7,
  },
  wpn_mace_seraph: {
    id: 'wpn_mace_seraph', name: 'Seraphic Radiant Scepter', category: 'weapon', spriteKey: 'icon_mace',
    description: 'Mythic scepter blazing with dawnlight to mend allies and smite evil.', baseValue: 685, stackable: false,
    rarity: 'legendary', minLevel: 20, requiredSkillLevel: 4, weaponType: 'mace', range: 1, atk: 30, mag: 36, maxMp: 30, crit: 9, critDmg: 9,
  },

  // -- HAMMERS (Runesmith / Blacksmith) --
  wpn_hammer_forge: {
    id: 'wpn_hammer_forge', name: 'Heavy Forge Hammer', category: 'weapon', spriteKey: 'icon_hammer',
    description: 'Dense steel warhammer favored by Runesmiths to crush heavy armor.', baseValue: 60, stackable: false,
    rarity: 'common', minLevel: 1, requiredSkillLevel: 1, weaponType: 'hammer', range: 1, atk: 6, def: 1, crit: 0, critDmg: 0,
  },
  wpn_hammer_anvil: {
    id: 'wpn_hammer_anvil', name: 'Anvil Crusher Hammer', category: 'weapon', spriteKey: 'icon_hammer',
    description: 'Balanced iron warhammer tempered over Valdris hearthfires.', baseValue: 140, stackable: false,
    rarity: 'uncommon', minLevel: 5, requiredSkillLevel: 2, weaponType: 'hammer', range: 1, atk: 13, def: 2, crit: 2, critDmg: 2,
  },
  wpn_hammer_rune: {
    id: 'wpn_hammer_rune', name: 'Runeforged Maul', category: 'weapon', spriteKey: 'icon_hammer',
    description: 'Inscribed with gravity runes that send shockwaves on impact.', baseValue: 255, stackable: false,
    rarity: 'rare', minLevel: 10, requiredSkillLevel: 3, weaponType: 'hammer', range: 1, atk: 21, def: 3, crit: 4, critDmg: 4,
  },
  wpn_hammer_titan: {
    id: 'wpn_hammer_titan', name: 'Magma Titan Maul', category: 'weapon', spriteKey: 'icon_hammer',
    description: 'Colossal ember-cored maul capable of shattering stone golems.', baseValue: 420, stackable: false,
    rarity: 'epic', minLevel: 15, requiredSkillLevel: 4, weaponType: 'hammer', range: 1, atk: 30, def: 4, crit: 6, critDmg: 6,
  },
  wpn_hammer_world: {
    id: 'wpn_hammer_world', name: 'Worldbreaker Runemaul', category: 'weapon', spriteKey: 'icon_hammer',
    description: 'Legendary masterwork hammer forged from obsidian core steel.', baseValue: 695, stackable: false,
    rarity: 'legendary', minLevel: 20, requiredSkillLevel: 4, weaponType: 'hammer', range: 1, atk: 38, def: 6, crit: 9, critDmg: 9,
  },

  // -- GRIMOIRES (Necromancer) --
  wpn_grimoire_bone: {
    id: 'wpn_grimoire_bone', name: 'Bonebound Grimoire', category: 'weapon', spriteKey: 'icon_grimoire',
    description: 'Dark codex used to raise skeletal servants and siphon vitality.', baseValue: 65, stackable: false,
    rarity: 'common', minLevel: 1, requiredSkillLevel: 1, weaponType: 'grimoire', range: 3, atk: 2, mag: 6, maxMp: 5, crit: 0, critDmg: 0,
  },
  wpn_grimoire_dusk: {
    id: 'wpn_grimoire_dusk', name: 'Duskshade Lexicon', category: 'weapon', spriteKey: 'icon_grimoire',
    description: 'Shadow-inked tome amplifying dark hexes and soul drains.', baseValue: 140, stackable: false,
    rarity: 'uncommon', minLevel: 5, requiredSkillLevel: 2, weaponType: 'grimoire', range: 3, atk: 4, mag: 13, maxMp: 12, crit: 2, critDmg: 2,
  },
  wpn_grimoire_soul: {
    id: 'wpn_grimoire_soul', name: 'Soulbinder Codex', category: 'weapon', spriteKey: 'icon_grimoire',
    description: 'Bound in silver clasps to tether restless crypt spirits.', baseValue: 255, stackable: false,
    rarity: 'rare', minLevel: 10, requiredSkillLevel: 3, weaponType: 'grimoire', range: 4, atk: 5, mag: 21, maxMp: 18, crit: 5, critDmg: 5,
  },
  wpn_grimoire_abyss: {
    id: 'wpn_grimoire_abyss', name: 'Codex of the Abyss', category: 'weapon', spriteKey: 'icon_grimoire',
    description: 'Forbidden tome recovered from the lowest crypts of the Ancient Ruins.', baseValue: 415, stackable: false,
    rarity: 'epic', minLevel: 15, requiredSkillLevel: 4, weaponType: 'grimoire', range: 4, atk: 6, mag: 29, maxMp: 25, crit: 7, critDmg: 7,
  },
  wpn_grimoire_necro: {
    id: 'wpn_grimoire_necro', name: 'Necronomicon of Malakor', category: 'weapon', spriteKey: 'icon_grimoire',
    description: 'Sovereign grimoire channeling the abyssal dominion of the Sunken Citadel.', baseValue: 690, stackable: false,
    rarity: 'legendary', minLevel: 20, requiredSkillLevel: 4, weaponType: 'grimoire', range: 4, atk: 8, mag: 38, maxMp: 35, crit: 10, critDmg: 10,
  },

  // -- LUTES (Minstrel / Bard) --
  wpn_lute_traveler: {
    id: 'wpn_lute_traveler', name: 'Wayfarer Lute', category: 'weapon', spriteKey: 'icon_lute',
    description: 'Walnut lute strung to weave inspiring hymns and sonic chords.', baseValue: 55, stackable: false,
    rarity: 'common', minLevel: 1, requiredSkillLevel: 1, weaponType: 'lute', range: 3, atk: 4, mag: 5, crit: 2, critDmg: 2,
  },
  wpn_lute_silver: {
    id: 'wpn_lute_silver', name: 'Silverstring Harp-Lute', category: 'weapon', spriteKey: 'icon_lute',
    description: 'Resonant silver-wired lute that sharpens battle melodies.', baseValue: 135, stackable: false,
    rarity: 'uncommon', minLevel: 5, requiredSkillLevel: 2, weaponType: 'lute', range: 3, atk: 8, mag: 12, maxMp: 8, crit: 5, critDmg: 5,
  },
  wpn_lute_royal: {
    id: 'wpn_lute_royal', name: 'Gilded Royal Lute', category: 'weapon', spriteKey: 'icon_lute',
    description: 'Rare gilded instrument that rallies allies and disorients foes.', baseValue: 245, stackable: false,
    rarity: 'rare', minLevel: 10, requiredSkillLevel: 3, weaponType: 'lute', range: 4, atk: 13, mag: 19, maxMp: 14, crit: 8, critDmg: 8,
  },
  wpn_lute_virtuoso: {
    id: 'wpn_lute_virtuoso', name: 'Virtuoso Resonance Lute', category: 'weapon', spriteKey: 'icon_lute',
    description: 'Mastercrafted bardic relic humming with crisp harmonic power.', baseValue: 405, stackable: false,
    rarity: 'epic', minLevel: 15, requiredSkillLevel: 4, weaponType: 'lute', range: 4, atk: 18, mag: 27, maxMp: 20, crit: 11, critDmg: 11,
  },
  wpn_lute_celestial: {
    id: 'wpn_lute_celestial', name: 'Celestial Sovereign Lyre', category: 'weapon', spriteKey: 'icon_lute',
    description: 'Legendary golden lyre whose chords shatter armor and inspire legends.', baseValue: 680, stackable: false,
    rarity: 'legendary', minLevel: 20, requiredSkillLevel: 4, weaponType: 'lute', range: 4, atk: 24, mag: 35, maxMp: 28, crit: 14, critDmg: 14,
  },

  // === BODY ARMOR (LIGHT, MEDIUM, HEAVY · LOW TO HIGH TIERS, UNLOCKED BY JOB LV) ===
  // -- Light Armor (Arcanist, Cleric, Necromancer, Alchemist, Minstrel) --
  arm_cloth_novice: {
    id: 'arm_cloth_novice', name: 'Wayfarer Cloth Robe', category: 'armor', spriteKey: 'icon_armor',
    description: 'Light woven vestment suited for spellcasters and support classes.', baseValue: 45, stackable: false,
    rarity: 'common', minLevel: 1, requiredSkillLevel: 1, armorClass: 'light', def: 2, mag: 1, maxMp: 6,
  },
  arm_cloth_aether: {
    id: 'arm_cloth_aether', name: 'Apprentice Aether Tunic', category: 'armor', spriteKey: 'icon_armor',
    description: 'Silk-lined robe threaded with subtle mana filaments.', baseValue: 125, stackable: false,
    rarity: 'uncommon', minLevel: 5, requiredSkillLevel: 2, armorClass: 'light', def: 5, mag: 5, maxMp: 16,
  },
  arm_robe_mystic: {
    id: 'arm_robe_mystic', name: 'Midnight Aether Robe', category: 'armor', spriteKey: 'icon_armor',
    description: 'Rare enchanted robe that amplifies magic output and Mana reserves.', baseValue: 235, stackable: false,
    rarity: 'rare', minLevel: 10, requiredSkillLevel: 3, armorClass: 'light', def: 8, mag: 10, maxMp: 28, crit: 2, critDmg: 2,
  },
  arm_robe_archmage: {
    id: 'arm_robe_archmage', name: 'Archmage Astral Vestments', category: 'armor', spriteKey: 'icon_armor',
    description: 'Epic woven robes humming with protective arcane wards.', baseValue: 395, stackable: false,
    rarity: 'epic', minLevel: 15, requiredSkillLevel: 4, armorClass: 'light', def: 12, mag: 15, maxHp: 24, maxMp: 40, crit: 4, critDmg: 4,
  },
  arm_robe_celestial: {
    id: 'arm_robe_celestial', name: 'Celestial Sovereign Shroud', category: 'armor', spriteKey: 'icon_armor',
    description: 'Legendary star-woven mantle granting supreme magical mastery.', baseValue: 660, stackable: false,
    rarity: 'legendary', minLevel: 20, requiredSkillLevel: 4, armorClass: 'light', def: 16, mag: 21, maxHp: 40, maxMp: 56, crit: 6, critDmg: 6,
  },

  // -- Medium Armor (Ranger, Assassin, Alchemist, Minstrel) --
  arm_leather: {
    id: 'arm_leather', name: 'Scout Leather Jerkin', category: 'armor', spriteKey: 'icon_armor',
    description: 'Versatile medium armor stitched for meadows and shadowed woods.', baseValue: 55, stackable: false,
    rarity: 'common', minLevel: 1, requiredSkillLevel: 1, armorClass: 'medium', def: 3, maxHp: 8,
  },
  arm_chainmail: {
    id: 'arm_chainmail', name: 'Steel Chainmail', category: 'armor', spriteKey: 'icon_armor',
    description: 'Interlinked steel rings offering dependable protection without slowing agility.', baseValue: 145, stackable: false,
    rarity: 'uncommon', minLevel: 5, requiredSkillLevel: 2, armorClass: 'medium', def: 8, maxHp: 22, crit: 2, critDmg: 2,
  },
  arm_scale_canyon: {
    id: 'arm_scale_canyon', name: 'Canyon Wyvern Scale Coat', category: 'armor', spriteKey: 'icon_armor',
    description: 'Flexible red-scaled coat tailored for nimble fighters in harsh terrain.', baseValue: 255, stackable: false,
    rarity: 'rare', minLevel: 10, requiredSkillLevel: 3, armorClass: 'medium', def: 13, atk: 4, maxHp: 34, crit: 4, critDmg: 4,
  },
  arm_brigandine_shadow: {
    id: 'arm_brigandine_shadow', name: 'Shadowstalker Brigandine', category: 'armor', spriteKey: 'icon_armor',
    description: 'Silent reinforced plates hidden beneath dark midnight leather.', baseValue: 410, stackable: false,
    rarity: 'epic', minLevel: 15, requiredSkillLevel: 4, armorClass: 'medium', def: 17, atk: 7, maxHp: 48, crit: 6, critDmg: 6,
  },
  arm_garb_sovereign: {
    id: 'arm_garb_sovereign', name: 'Sovereign Windstrider Garb', category: 'armor', spriteKey: 'icon_armor',
    description: 'Legendary medium armor crafted for peak agility and lethal strikes.', baseValue: 675, stackable: false,
    rarity: 'legendary', minLevel: 20, requiredSkillLevel: 4, armorClass: 'medium', def: 22, atk: 10, maxHp: 65, crit: 9, critDmg: 9,
  },

  // -- Heavy Armor (Paladin, Berserker, Runesmith) --
  arm_heavy_squire: {
    id: 'arm_heavy_squire', name: 'Squire Iron Hauberk', category: 'armor', spriteKey: 'icon_armor',
    description: 'Starter heavy armor forged for young Paladins, Berserkers, and Runesmiths.', baseValue: 60, stackable: false,
    rarity: 'common', minLevel: 1, requiredSkillLevel: 1, armorClass: 'heavy', def: 4, maxHp: 12,
  },
  arm_iron_guard: {
    id: 'arm_iron_guard', name: 'Iron Guard Breastplate', category: 'armor', spriteKey: 'icon_armor',
    description: 'Sturdy forged steel breastplate built for frontline defense.', baseValue: 150, stackable: false,
    rarity: 'uncommon', minLevel: 5, requiredSkillLevel: 2, armorClass: 'heavy', def: 10, maxHp: 28,
  },
  arm_plate_paladin: {
    id: 'arm_plate_paladin', name: 'Paladin Templar Plate', category: 'armor', spriteKey: 'icon_armor',
    description: 'Fluted battle plate capable of deflecting dungeon guardians.', baseValue: 270, stackable: false,
    rarity: 'rare', minLevel: 10, requiredSkillLevel: 3, armorClass: 'heavy', def: 15, maxHp: 46,
  },
  arm_plate_royal: {
    id: 'arm_plate_royal', name: 'Valdris Royal Plate', category: 'armor', spriteKey: 'icon_armor',
    description: 'Masterwork heavy plate forged for deep dungeons and volcanic caverns.', baseValue: 430, stackable: false,
    rarity: 'epic', minLevel: 15, requiredSkillLevel: 4, armorClass: 'heavy', def: 21, maxHp: 64,
  },
  arm_plate_obsidian: {
    id: 'arm_plate_obsidian', name: 'Obsidian Aegis Armor', category: 'armor', spriteKey: 'icon_armor',
    description: 'Legendary volcanic plate impervious to sovereign blows.', baseValue: 700, stackable: false,
    rarity: 'legendary', minLevel: 20, requiredSkillLevel: 4, armorClass: 'heavy', def: 28, atk: 5, maxHp: 90,
  },

  // === HELMS (LIGHT, MEDIUM, HEAVY · LOW TO HIGH) ===
  helm_cloth_hood: {
    id: 'helm_cloth_hood', name: 'Aether Linen Hood', category: 'helm', spriteKey: 'icon_helm',
    description: 'Light cowl that sharpens arcane concentration.', baseValue: 45, stackable: false,
    rarity: 'common', minLevel: 1, requiredSkillLevel: 1, armorClass: 'light', def: 2, mag: 2, maxMp: 8,
  },
  helm_silk_cowl: {
    id: 'helm_silk_cowl', name: 'Mystic Silk Cowl', category: 'helm', spriteKey: 'icon_helm',
    description: 'Enchanted hood boosting mana flow for mid-early spellcasters.', baseValue: 120, stackable: false,
    rarity: 'uncommon', minLevel: 5, requiredSkillLevel: 2, armorClass: 'light', def: 4, mag: 6, maxMp: 16,
  },
  helm_crown_sage: {
    id: 'helm_crown_sage', name: 'Ancient Sage Circlet', category: 'helm', spriteKey: 'icon_helm',
    description: 'Sapphire-set diadem channeling high-tier arcane wisdom.', baseValue: 250, stackable: false,
    rarity: 'rare', minLevel: 10, requiredSkillLevel: 3, armorClass: 'light', def: 6, mag: 10, maxMp: 24, crit: 3, critDmg: 3,
  },
  helm_astral_crown: {
    id: 'helm_astral_crown', name: 'Astral Sovereign Crown', category: 'helm', spriteKey: 'icon_helm',
    description: 'Radiant spellcaster diadem forged for endgame trials.', baseValue: 470, stackable: false,
    rarity: 'epic', minLevel: 15, requiredSkillLevel: 4, armorClass: 'light', def: 9, mag: 16, maxMp: 36, crit: 5, critDmg: 5,
  },
  helm_leather_cap: {
    id: 'helm_leather_cap', name: 'Scout Leather Cap', category: 'helm', spriteKey: 'icon_helm',
    description: 'Lightweight stitched cap for rangers and scouts.', baseValue: 45, stackable: false,
    rarity: 'common', minLevel: 1, requiredSkillLevel: 1, armorClass: 'medium', def: 2, maxHp: 6, crit: 1, critDmg: 1,
  },
  helm_iron: {
    id: 'helm_iron', name: 'Iron Greathelm', category: 'helm', spriteKey: 'icon_helm',
    description: 'Sturdy iron headgear for medium and frontline classes.', baseValue: 115, stackable: false,
    rarity: 'uncommon', minLevel: 5, requiredSkillLevel: 2, armorClass: 'medium', def: 5, maxHp: 14, crit: 2, critDmg: 2,
  },
  helm_wind_mask: {
    id: 'helm_wind_mask', name: 'Windrunner Hooded Mask', category: 'helm', spriteKey: 'icon_helm',
    description: 'Streamlined scout helm sharpening critical aim.', baseValue: 240, stackable: false,
    rarity: 'rare', minLevel: 10, requiredSkillLevel: 3, armorClass: 'medium', def: 8, atk: 3, maxHp: 22, crit: 5, critDmg: 5,
  },
  helm_wyvern_crest: {
    id: 'helm_wyvern_crest', name: 'Crimson Wyvern Crest', category: 'helm', spriteKey: 'icon_helm',
    description: 'Scale-plated helm granting predator focus and resilience.', baseValue: 465, stackable: false,
    rarity: 'epic', minLevel: 15, requiredSkillLevel: 4, armorClass: 'medium', def: 12, atk: 6, maxHp: 34, crit: 8, critDmg: 8,
  },
  helm_heavy_coif: {
    id: 'helm_heavy_coif', name: 'Squire Iron Coif', category: 'helm', spriteKey: 'icon_helm',
    description: 'Basic heavy iron helmet for frontline recruits.', baseValue: 50, stackable: false,
    rarity: 'common', minLevel: 1, requiredSkillLevel: 1, armorClass: 'heavy', def: 3, maxHp: 10,
  },
  helm_steel_barbute: {
    id: 'helm_steel_barbute', name: 'Steel Vanguard Barbute', category: 'helm', spriteKey: 'icon_helm',
    description: 'Thick steel helm guarding against crushing blows.', baseValue: 125, stackable: false,
    rarity: 'uncommon', minLevel: 5, requiredSkillLevel: 2, armorClass: 'heavy', def: 6, maxHp: 18,
  },
  helm_steel_heavy: {
    id: 'helm_steel_heavy', name: 'Paladin Steel Visor', category: 'helm', spriteKey: 'icon_helm',
    description: 'Reinforced heavy visor built to withstand Boss blows.', baseValue: 255, stackable: false,
    rarity: 'rare', minLevel: 10, requiredSkillLevel: 3, armorClass: 'heavy', def: 10, maxHp: 30,
  },
  helm_obsidian_crown: {
    id: 'helm_obsidian_crown', name: 'Obsidian Greathelm', category: 'helm', spriteKey: 'icon_helm',
    description: 'Volcanic steel warhelm forged for dragonslayers.', baseValue: 485, stackable: false,
    rarity: 'epic', minLevel: 15, requiredSkillLevel: 4, armorClass: 'heavy', def: 15, maxHp: 48,
  },

  // === BOOTS (LIGHT, MEDIUM, HEAVY · LOW TO HIGH) ===
  boots_cloth_slippers: {
    id: 'boots_cloth_slippers', name: 'Aether Cloth Slippers', category: 'boots', spriteKey: 'icon_boots',
    description: 'Soft mana-woven slippers for novice casters.', baseValue: 42, stackable: false,
    rarity: 'common', minLevel: 1, requiredSkillLevel: 1, armorClass: 'light', def: 1, mag: 2, maxMp: 6,
  },
  boots_aether_sandals: {
    id: 'boots_aether_sandals', name: 'Aetherweave Sandals', category: 'boots', spriteKey: 'icon_boots',
    description: 'Enchanted caster boots enhancing magical clarity.', baseValue: 130, stackable: false,
    rarity: 'uncommon', minLevel: 5, requiredSkillLevel: 2, armorClass: 'light', def: 3, mag: 5, maxMp: 14,
  },
  boots_astral_striders: {
    id: 'boots_astral_striders', name: 'Astral Strider Boots', category: 'boots', spriteKey: 'icon_boots',
    description: 'Star-thread boots granting graceful arcane precision.', baseValue: 280, stackable: false,
    rarity: 'rare', minLevel: 10, requiredSkillLevel: 3, armorClass: 'light', def: 6, mag: 9, maxMp: 24, crit: 3, critDmg: 3,
  },
  boots_traveler: {
    id: 'boots_traveler', name: 'Swift Leather Boots', category: 'boots', spriteKey: 'icon_boots',
    description: 'Comfortable travelling boots suited for agile scouts and all novices.', baseValue: 45, stackable: false,
    rarity: 'common', minLevel: 1, requiredSkillLevel: 1, armorClass: 'all', def: 2, crit: 1, critDmg: 1,
  },
  boots_leather: {
    id: 'boots_leather', name: 'Ranger Trail Boots', category: 'boots', spriteKey: 'icon_boots',
    description: 'Reinforced hide boots built for rugged trails and swift strikes.', baseValue: 130, stackable: false,
    rarity: 'uncommon', minLevel: 5, requiredSkillLevel: 2, armorClass: 'medium', def: 4, maxHp: 12, crit: 3, critDmg: 3,
  },
  boots_wind: {
    id: 'boots_wind', name: 'Windstep Boots', category: 'boots', spriteKey: 'icon_boots',
    description: 'Woven with falcon feathers for exceptional footwork and crit.', baseValue: 245, stackable: false,
    rarity: 'rare', minLevel: 10, requiredSkillLevel: 3, armorClass: 'medium', def: 7, maxHp: 18, crit: 6, critDmg: 6,
  },
  boots_dunestalker: {
    id: 'boots_dunestalker', name: 'Dunestalker Warboots', category: 'boots', spriteKey: 'icon_boots',
    description: 'High-tier medium boots forged for desert and citadel expeditions.', baseValue: 450, stackable: false,
    rarity: 'epic', minLevel: 15, requiredSkillLevel: 4, armorClass: 'medium', def: 11, atk: 5, maxHp: 28, crit: 9, critDmg: 9,
  },
  boots_iron_sabatons: {
    id: 'boots_iron_sabatons', name: 'Squire Iron Sabatons', category: 'boots', spriteKey: 'icon_boots',
    description: 'Entry-level armored boots for heavy frontline fighters.', baseValue: 48, stackable: false,
    rarity: 'common', minLevel: 1, requiredSkillLevel: 1, armorClass: 'heavy', def: 3, maxHp: 8,
  },
  boots_steel: {
    id: 'boots_steel', name: 'Tempered Steel Greaves', category: 'boots', spriteKey: 'icon_boots',
    description: 'Iron-plated war boots built for heavy-armor combatants.', baseValue: 160, stackable: false,
    rarity: 'uncommon', minLevel: 5, requiredSkillLevel: 2, armorClass: 'heavy', def: 7, maxHp: 18,
  },
  boots_royal_greaves: {
    id: 'boots_royal_greaves', name: 'Royal Plate Greaves', category: 'boots', spriteKey: 'icon_boots',
    description: 'Heavy knightly greaves tempered for dungeon bosses.', baseValue: 320, stackable: false,
    rarity: 'rare', minLevel: 10, requiredSkillLevel: 3, armorClass: 'heavy', def: 11, maxHp: 32,
  },
  boots_obsidian_greaves: {
    id: 'boots_obsidian_greaves', name: 'Obsidian Titan Greaves', category: 'boots', spriteKey: 'icon_boots',
    description: 'Endgame heavy greaves anchoring the wearer against seismic blows.', baseValue: 520, stackable: false,
    rarity: 'epic', minLevel: 15, requiredSkillLevel: 4, armorClass: 'heavy', def: 16, maxHp: 48,
  },

  // === ACCESSORIES (ALL JOBS · LOW TO HIGH) ===
  acc_shield_buckler: {
    id: 'acc_shield_buckler', name: 'Ironwood Buckler', category: 'accessory', spriteKey: 'icon_ring',
    description: 'Compact defensive buckler for medium and heavy armor classes.', baseValue: 85, stackable: false,
    rarity: 'uncommon', minLevel: 5, requiredSkillLevel: 2, armorClass: 'medium', def: 5, maxHp: 16,
  },
  acc_ring_luck: {
    id: 'acc_ring_luck', name: 'Signet of Fortune', category: 'accessory', spriteKey: 'icon_ring',
    description: 'Boosts critical precision, Crit DMG, and combat power for every Job.', baseValue: 180, stackable: false,
    rarity: 'rare', minLevel: 5, requiredSkillLevel: 2, armorClass: 'all', crit: 5, critDmg: 5, atk: 4, mag: 4,
  },
  acc_ring_keen: {
    id: 'acc_ring_keen', name: 'Crimson Edge Ring', category: 'accessory', spriteKey: 'icon_ring',
    description: 'Razor-ruby band amplifying both Crit Rate and Crit DMG.', baseValue: 310, stackable: false,
    rarity: 'rare', minLevel: 10, requiredSkillLevel: 3, armorClass: 'all', crit: 8, critDmg: 8, atk: 6, mag: 6,
  },
  acc_medallion_sun: {
    id: 'acc_medallion_sun', name: 'Sunstone Sovereign Seal', category: 'accessory', spriteKey: 'icon_ring',
    description: 'Desert relic empowering offensive and defensive prowess.', baseValue: 480, stackable: false,
    rarity: 'epic', minLevel: 15, requiredSkillLevel: 4, armorClass: 'all', atk: 9, mag: 9, def: 6, maxHp: 32, maxMp: 18, crit: 7, critDmg: 7,
  },
  acc_amulet_dragon: {
    id: 'acc_amulet_dragon', name: 'Dragonheart Amulet', category: 'accessory', spriteKey: 'icon_ring',
    description: 'Legendary talisman pulsing with ancient volcanic fire.', baseValue: 640, stackable: false,
    rarity: 'legendary', minLevel: 20, requiredSkillLevel: 4, armorClass: 'all', atk: 12, mag: 12, def: 9, maxHp: 50, maxMp: 24, crit: 9, critDmg: 9,
  },

  // === POTIONS & BUFF ELIXIRS ===
  pot_hp_small: {
    id: 'pot_hp_small', name: 'Minor Healing Potion', category: 'potion', spriteKey: 'icon_potion_red',
    description: 'Instantly restores 75 HP.', baseValue: 20, stackable: true, rarity: 'common', healHp: 75,
  },
  pot_hp_med: {
    id: 'pot_hp_med', name: 'Greater Healing Potion', category: 'potion', spriteKey: 'icon_potion_red',
    description: 'Instantly restores 160 HP.', baseValue: 55, stackable: true, rarity: 'uncommon', healHp: 160,
  },
  pot_hp_large: {
    id: 'pot_hp_large', name: 'Superior Healing Potion', category: 'potion', spriteKey: 'icon_potion_red',
    description: 'Instantly restores 320 HP.', baseValue: 110, stackable: true, rarity: 'rare', healHp: 320,
  },
  pot_mp_small: {
    id: 'pot_mp_small', name: 'Azure Mana Potion', category: 'potion', spriteKey: 'icon_potion_blue',
    description: 'Restores 45 MP for casting skills.', baseValue: 25, stackable: true, rarity: 'common', healMp: 45,
  },
  pot_stamina: {
    id: 'pot_stamina', name: 'Stamina Tonic', category: 'potion', spriteKey: 'icon_potion_green',
    description: 'Restores 60 Stamina and 15 Thirst.', baseValue: 22, stackable: true, rarity: 'common', healStamina: 60, thirstRestore: 15,
  },
  pot_full_elixir: {
    id: 'pot_full_elixir', name: 'Sovereign Elixir', category: 'potion', spriteKey: 'icon_potion_gold',
    description: 'Fully restores HP, MP, and Stamina while cleansing major ailments.', baseValue: 240, stackable: true, rarity: 'epic',
    healHp: 9999, healMp: 9999, healStamina: 9999, cureStatus: ['poison', 'burn', 'bleed', 'curse', 'slow'],
  },
  pot_antidote: {
    id: 'pot_antidote', name: 'Venom Antidote', category: 'potion', spriteKey: 'icon_potion_green',
    description: 'Immediately cures Poison & Curse and heals 30 HP.', baseValue: 24, stackable: true, rarity: 'common',
    cureStatus: ['poison', 'curse'], healHp: 30,
  },
  pot_bandage: {
    id: 'pot_bandage', name: 'Herbal Bandage', category: 'potion', spriteKey: 'icon_potion_red',
    description: 'Stops Bleeding & Burn while restoring 45 HP.', baseValue: 22, stackable: true, rarity: 'common',
    cureStatus: ['bleed', 'burn'], healHp: 45,
  },
  pot_buff_str: {
    id: 'pot_buff_str', name: 'Draught of Might', category: 'potion', spriteKey: 'icon_potion_gold',
    description: 'Grants +12 STR for 48s.', baseValue: 45, stackable: true, rarity: 'uncommon',
    applyBuff: { type: 'buff_str', turns: 8, power: 12 },
  },
  pot_buff_def: {
    id: 'pot_buff_def', name: 'Ironbark Tonic', category: 'potion', spriteKey: 'icon_potion_gold',
    description: 'Grants +14 DEF for 48s.', baseValue: 45, stackable: true, rarity: 'uncommon',
    applyBuff: { type: 'buff_def', turns: 8, power: 14 },
  },
  pot_buff_agi: {
    id: 'pot_buff_agi', name: 'Quicksilver Vial', category: 'potion', spriteKey: 'icon_potion_blue',
    description: 'Grants +12 AGI & Dodge for 48s.', baseValue: 45, stackable: true, rarity: 'uncommon',
    applyBuff: { type: 'buff_agi', turns: 8, power: 12 },
  },
  pot_buff_int: {
    id: 'pot_buff_int', name: 'Aether Focus Brew', category: 'potion', spriteKey: 'icon_potion_purple',
    description: 'Grants +12 INT & Crit for 48s.', baseValue: 48, stackable: true, rarity: 'uncommon',
    applyBuff: { type: 'buff_int', turns: 8, power: 12 },
  },
  pot_night_vision: {
    id: 'pot_night_vision', name: 'Owl-Eye Elixir', category: 'potion', spriteKey: 'icon_potion_purple',
    description: 'Illuminates night darkness and deep dungeons for 1m 30s.', baseValue: 35, stackable: true, rarity: 'uncommon',
    applyBuff: { type: 'night_vision', turns: 25, power: 1 },
  },
  pot_sunleaf_regen: {
    id: 'pot_sunleaf_regen', name: 'Sunleaf Aegis Elixir', category: 'potion', spriteKey: 'icon_potion_green',
    description: 'Distilled from Sunleaf Bushes. Restores 110 HP and grants a protective Barrier (+45 Shield for 40s).',
    baseValue: 68, stackable: true, rarity: 'uncommon',
    healHp: 110, applyBuff: { type: 'shield', turns: 6, power: 45 },
  },
  pot_moonpetal_mana: {
    id: 'pot_moonpetal_mana', name: 'Moonpetal Mana Elixir', category: 'potion', spriteKey: 'icon_potion_blue',
    description: 'Luminous alchemical brew restoring 115 MP and granting +12 INT for 48s.',
    baseValue: 95, stackable: true, rarity: 'rare',
    healMp: 115, applyBuff: { type: 'buff_int', turns: 8, power: 12 },
  },
  pot_bloodbloom_fury: {
    id: 'pot_bloodbloom_fury', name: 'Bloodbloom War Elixir', category: 'potion', spriteKey: 'icon_potion_red',
    description: 'Potent Crimson Bloodbloom tonic restoring 140 HP and granting +18 STR for 1m.',
    baseValue: 165, stackable: true, rarity: 'epic',
    healHp: 140, applyBuff: { type: 'buff_str', turns: 10, power: 18 },
  },

  // === UTILITY & THROWABLE FLASKS ===
  util_smoke_bomb: {
    id: 'util_smoke_bomb', name: 'Smoke Bomb', category: 'utility', spriteKey: 'icon_potion_purple',
    description: 'Clears monster aggro and grants Stealth for 9s.', baseValue: 40, stackable: true, rarity: 'uncommon',
    utilityAction: 'smoke_bomb',
  },
  util_return_scroll: {
    id: 'util_return_scroll', name: 'Scroll of Recall', category: 'utility', spriteKey: 'icon_scroll',
    description: 'Instantly teleports you back to Valdris Village Plaza.', baseValue: 50, stackable: true, rarity: 'uncommon',
    utilityAction: 'return_scroll',
  },
  util_fire_flask: {
    id: 'util_fire_flask', name: 'Volatile Fire Flask', category: 'utility', spriteKey: 'icon_potion_red',
    description: 'Throw at enemies: AoE flame blast that inflicts Burn.', baseValue: 42, stackable: true, rarity: 'uncommon',
    throwable: { range: 4, aoeRadius: 1, damage: 45, damageType: 'fire', status: 'burn' },
  },
  util_poison_flask: {
    id: 'util_poison_flask', name: 'Corrosive Venom Flask', category: 'utility', spriteKey: 'icon_potion_green',
    description: 'Throw at enemies: AoE toxic cloud that inflicts Poison.', baseValue: 42, stackable: true, rarity: 'uncommon',
    throwable: { range: 4, aoeRadius: 1, damage: 34, damageType: 'poison', status: 'poison' },
  },

  // === FOOD & DRINKS (SURVIVAL & CULINARY BUFFS) ===
  food_bread: {
    id: 'food_bread', name: 'Warm Wheat Loaf', category: 'food', spriteKey: 'icon_food',
    description: 'Restores 38 Hunger, 22 HP, and 15 Stamina.', baseValue: 14, stackable: true, rarity: 'common',
    hungerRestore: 38, healHp: 22, healStamina: 15,
  },
  food_berry: {
    id: 'food_berry', name: 'Wild Forest Berries', category: 'food', spriteKey: 'icon_food',
    description: 'Harvested from wild berry bushes. Restores 20 Hunger, 14 Thirst, 12 HP, and 10 Stamina.', baseValue: 10, stackable: true, rarity: 'common',
    hungerRestore: 20, thirstRestore: 14, healHp: 12, healStamina: 10,
  },
  mat_wild_fruit: {
    id: 'mat_wild_fruit', name: 'Golden Orchard Fruit', category: 'food', spriteKey: 'icon_food',
    description: 'Sweet bush-grown fruit. Eat raw (32 Hunger, 24 Thirst, 28 HP) or bake into gourmet tarts and ciders.',
    baseValue: 22, stackable: true, rarity: 'uncommon',
    hungerRestore: 32, thirstRestore: 24, healHp: 28, healStamina: 18,
  },
  food_orchard_tart: {
    id: 'food_orchard_tart', name: 'Golden Orchard Tart', category: 'food', spriteKey: 'icon_food',
    description: 'Baked golden bush-fruit pastry. Restores 64 Hunger, 28 Thirst, 85 HP, 55 MP, and grants +10 DEF (1m 20s).',
    baseValue: 68, stackable: true, rarity: 'rare',
    hungerRestore: 64, thirstRestore: 28, healHp: 85, healMp: 55, applyBuff: { type: 'buff_def', turns: 10, power: 10 },
  },
  food_herb_flatbread: {
    id: 'food_herb_flatbread', name: 'Garlic Herb Flatbread', category: 'food', spriteKey: 'icon_food',
    description: 'Warm seasoned flatbread. Restores 45 Hunger, 45 HP, 25 Stamina, and cures Bleed.', baseValue: 26, stackable: true, rarity: 'common',
    hungerRestore: 45, healHp: 45, healStamina: 25, cureStatus: ['bleed'],
  },
  food_berry_tart: {
    id: 'food_berry_tart', name: 'Honeyed Berry Tart', category: 'food', spriteKey: 'icon_food',
    description: 'Sweet baked pastry. Restores 48 Hunger, 20 Thirst, 35 HP, 40 MP, and grants +6 INT (1m 4s).', baseValue: 36, stackable: true, rarity: 'uncommon',
    hungerRestore: 48, thirstRestore: 20, healHp: 35, healMp: 40, applyBuff: { type: 'buff_int', turns: 8, power: 6 },
  },
  food_roast_meat: {
    id: 'food_roast_meat', name: 'Spiced Roast Meat', category: 'food', spriteKey: 'icon_meat',
    description: 'Restores 62 Hunger, 55 HP, 20 Stamina, and grants +8 STR for 1m 4s.', baseValue: 36, stackable: true, rarity: 'uncommon',
    hungerRestore: 62, healHp: 55, healStamina: 20, applyBuff: { type: 'buff_str', turns: 8, power: 8 },
  },
  food_warm_soup: {
    id: 'food_warm_soup', name: 'Hearty Herb Stew', category: 'food', spriteKey: 'icon_food',
    description: 'Restores 52 Hunger, 32 Thirst, 65 HP, 35 MP, and grants +6 DEF for 1m 4s.', baseValue: 44, stackable: true, rarity: 'uncommon',
    hungerRestore: 52, thirstRestore: 32, healHp: 65, healMp: 35, applyBuff: { type: 'buff_def', turns: 8, power: 6 },
  },
  food_ration: {
    id: 'food_ration', name: 'Adventurer Rations', category: 'food', spriteKey: 'icon_food',
    description: 'Compact travel fare. Restores 72 Hunger, 40 HP, 55 Stamina, and grants +6 AGI (1m 4s).', baseValue: 36, stackable: true, rarity: 'common',
    hungerRestore: 72, healHp: 40, healStamina: 55, applyBuff: { type: 'buff_agi', turns: 8, power: 6 },
  },
  food_grilled_skewers: {
    id: 'food_grilled_skewers', name: "Hunter's Spiced Skewers", category: 'food', spriteKey: 'icon_meat',
    description: 'Flame-seared game skewers. Restores 68 Hunger, 85 HP, 35 Stamina, and grants +11 STR (1m 20s).', baseValue: 64, stackable: true, rarity: 'uncommon',
    hungerRestore: 68, healHp: 85, healStamina: 35, applyBuff: { type: 'buff_str', turns: 10, power: 11 },
  },
  food_mushroom_risotto: {
    id: 'food_mushroom_risotto', name: 'Mire Cap Mushroom Stew', category: 'food', spriteKey: 'icon_food',
    description: 'Restores 65 Hunger, 30 Thirst, 95 HP, 65 MP, cures Poison, and grants +10 INT (1m 20s).', baseValue: 82, stackable: true, rarity: 'rare',
    hungerRestore: 65, thirstRestore: 30, healHp: 95, healMp: 65, cureStatus: ['poison'], applyBuff: { type: 'buff_int', turns: 10, power: 10 },
  },
  food_frost_pie: {
    id: 'food_frost_pie', name: 'Frostberry Meat Pie', category: 'food', spriteKey: 'icon_food',
    description: 'Hearty northern pie. Restores 78 Hunger, 140 HP, 45 Stamina, and grants +14 DEF (1m 20s).', baseValue: 110, stackable: true, rarity: 'rare',
    hungerRestore: 78, healHp: 140, healStamina: 45, applyBuff: { type: 'buff_def', turns: 10, power: 14 },
  },
  food_spiced_feast: {
    id: 'food_spiced_feast', name: 'Caravan Spiced Feast', category: 'food', spriteKey: 'icon_meat',
    description: 'Rich desert platter. Restores 88 Hunger, 35 Thirst, 175 HP, 75 MP, and grants +14 STR (1m 36s).', baseValue: 145, stackable: true, rarity: 'rare',
    hungerRestore: 88, thirstRestore: 35, healHp: 175, healMp: 75, applyBuff: { type: 'buff_str', turns: 12, power: 14 },
  },
  food_crystal_fillet: {
    id: 'food_crystal_fillet', name: 'Aether-Glazed Steak', category: 'food', spriteKey: 'icon_meat',
    description: 'Arcane-infused cut. Restores 90 Hunger, 220 HP, 110 MP, cures Curse/Slow, and grants +16 INT (1m 36s).', baseValue: 195, stackable: true, rarity: 'epic',
    hungerRestore: 90, healHp: 220, healMp: 110, cureStatus: ['curse', 'slow'], applyBuff: { type: 'buff_int', turns: 12, power: 16 },
  },
  food_dragon_roast: {
    id: 'food_dragon_roast', name: 'Dragonfire Royal Banquet', category: 'food', spriteKey: 'icon_meat',
    description: 'Master chef feast. Restores 100 Hunger, 45 Thirst, 340 HP, 150 MP, 80 Stamina, cures Burn/Poison/Bleed, and grants +20 STR (2m).', baseValue: 320, stackable: true, rarity: 'legendary',
    hungerRestore: 100, thirstRestore: 45, healHp: 340, healMp: 150, healStamina: 80, cureStatus: ['burn', 'poison', 'bleed'], applyBuff: { type: 'buff_str', turns: 15, power: 20 },
  },
  drink_water: {
    id: 'drink_water', name: 'Spring Water Flask', category: 'drink', spriteKey: 'icon_drink',
    description: 'Pure and refreshing. Restores 52 Thirst, 25 Stamina, and 15 HP.', baseValue: 12, stackable: true, rarity: 'common',
    thirstRestore: 52, healStamina: 25, healHp: 15,
  },
  drink_herbal_tea: {
    id: 'drink_herbal_tea', name: 'Soothing Verdant Tea', category: 'drink', spriteKey: 'icon_drink',
    description: 'Steeped frontier leaves. Restores 56 Thirst, 35 HP, 42 MP, and cures Poison & Slow.', baseValue: 30, stackable: true, rarity: 'common',
    thirstRestore: 56, healHp: 35, healMp: 42, cureStatus: ['poison', 'slow'],
  },
  drink_berry_juice: {
    id: 'drink_berry_juice', name: 'Fresh Berry Cider', category: 'drink', spriteKey: 'icon_drink',
    description: 'Restores 58 Thirst, 18 Hunger, 40 Stamina, 20 MP, and grants +6 AGI (56s).', baseValue: 28, stackable: true, rarity: 'uncommon',
    thirstRestore: 58, hungerRestore: 18, healStamina: 40, healMp: 20, applyBuff: { type: 'buff_agi', turns: 7, power: 6 },
  },
  drink_frostmint_tea: {
    id: 'drink_frostmint_tea', name: 'Frostmint Herbal Cooler', category: 'drink', spriteKey: 'icon_drink',
    description: 'Steeped from wild Frostmint Bushes. Restores 68 Thirst, 55 Stamina, 48 MP, cures Burn/Slow, and grants +8 AGI (1m 12s).',
    baseValue: 48, stackable: true, rarity: 'uncommon',
    thirstRestore: 68, healStamina: 55, healMp: 48, cureStatus: ['burn', 'slow'], applyBuff: { type: 'buff_agi', turns: 9, power: 8 },
  },
  drink_mead: {
    id: 'drink_mead', name: 'Tavern Honey Mead', category: 'drink', spriteKey: 'icon_drink',
    description: 'Innhouse specialty. Restores 48 Thirst, 30 HP, 35 MP, and grants +9 DEF (1m 4s).', baseValue: 34, stackable: true, rarity: 'uncommon',
    thirstRestore: 48, healHp: 30, healMp: 35, applyBuff: { type: 'buff_def', turns: 8, power: 9 },
  },
  drink_spiced_ale: {
    id: 'drink_spiced_ale', name: 'Ironforge Spiced Ale', category: 'drink', spriteKey: 'icon_drink',
    description: 'Bold dwarven-style brew. Restores 62 Thirst, 60 HP, 45 Stamina, and grants +10 STR (1m 20s).', baseValue: 58, stackable: true, rarity: 'uncommon',
    thirstRestore: 62, healHp: 60, healStamina: 45, applyBuff: { type: 'buff_str', turns: 10, power: 10 },
  },
  drink_mint_cooler: {
    id: 'drink_mint_cooler', name: 'Oasis Lotus Infusion', category: 'drink', spriteKey: 'icon_drink',
    description: 'Crisp cooling tonic. Restores 74 Thirst, 60 Stamina, 55 MP, and grants +10 AGI (1m 20s).', baseValue: 74, stackable: true, rarity: 'rare',
    thirstRestore: 74, healStamina: 60, healMp: 55, applyBuff: { type: 'buff_agi', turns: 10, power: 10 },
  },
  drink_frost_nectar: {
    id: 'drink_frost_nectar', name: 'Glacial Berry Nectar', category: 'drink', spriteKey: 'icon_drink',
    description: 'Chilled northern nectar. Restores 78 Thirst, 115 HP, 95 MP, and grants +13 INT (1m 20s).', baseValue: 112, stackable: true, rarity: 'rare',
    thirstRestore: 78, healHp: 115, healMp: 95, applyBuff: { type: 'buff_int', turns: 10, power: 13 },
  },
  drink_mire_tonic: {
    id: 'drink_mire_tonic', name: 'Luminous Shroom Brew', category: 'drink', spriteKey: 'icon_drink',
    description: 'Fortifying herbal draught. Restores 72 Thirst, 135 HP, 105 MP, cures Poison/Curse, and grants +14 DEF (1m 20s).', baseValue: 138, stackable: true, rarity: 'rare',
    thirstRestore: 72, healHp: 135, healMp: 105, cureStatus: ['poison', 'curse'], applyBuff: { type: 'buff_def', turns: 10, power: 14 },
  },
  drink_sun_wine: {
    id: 'drink_sun_wine', name: 'Sunfire Reserve Wine', category: 'drink', spriteKey: 'icon_drink',
    description: 'Vintage spiced wine. Restores 84 Thirst, 180 HP, 125 MP, and grants +16 STR (1m 36s).', baseValue: 185, stackable: true, rarity: 'epic',
    thirstRestore: 84, healHp: 180, healMp: 125, applyBuff: { type: 'buff_str', turns: 12, power: 16 },
  },
  drink_astral_elixir: {
    id: 'drink_astral_elixir', name: 'Starfall Ambrosia', category: 'drink', spriteKey: 'icon_drink',
    description: 'Celestial nectar. Restores 100 Thirst, 40 Hunger, 280 HP, 220 MP, 100 Stamina, cures ailments, and grants +20 INT (2m).', baseValue: 310, stackable: true, rarity: 'legendary',
    thirstRestore: 100, hungerRestore: 40, healHp: 280, healMp: 220, healStamina: 100, cureStatus: ['poison', 'burn', 'bleed', 'curse', 'slow'], applyBuff: { type: 'buff_int', turns: 15, power: 20 },
  },

  // === KEYS & LOCKPICKS ===
  key_bronze: {
    id: 'key_bronze', name: 'Bronze Key', category: 'key', spriteKey: 'icon_key_bronze',
    description: 'Safely unlocks Bronze Chests without tripping traps.', baseValue: 35, stackable: true, rarity: 'uncommon', keyTier: 'bronze',
  },
  key_silver: {
    id: 'key_silver', name: 'Silver Key', category: 'key', spriteKey: 'icon_key_silver',
    description: 'Unlocks Silver Chests containing rare weapons and gear.', baseValue: 85, stackable: true, rarity: 'rare', keyTier: 'silver',
  },
  key_gold: {
    id: 'key_gold', name: 'Golden Key', category: 'key', spriteKey: 'icon_key_gold',
    description: 'Unlocks high-value Golden Chests.', baseValue: 180, stackable: true, rarity: 'epic', keyTier: 'gold',
  },
  key_ancient: {
    id: 'key_ancient', name: 'Ancient Dungeon Key', category: 'key', spriteKey: 'icon_key_ancient',
    description: 'Relic key dropped by Bosses to open Ancient Vault Chests.', baseValue: 350, stackable: true, rarity: 'legendary', keyTier: 'ancient',
  },
  util_lockpick: {
    id: 'util_lockpick', name: 'Iron Lockpick', category: 'key', spriteKey: 'icon_lockpick',
    description: 'Pick locked chests without a key (scales with DEX & Lockpicking skill).', baseValue: 18, stackable: true, rarity: 'common', utilityAction: 'lockpick',
  },

  // === CRAFTING MATERIALS ===
  mat_raw_meat: {
    id: 'mat_raw_meat', name: 'Raw Game Meat', category: 'material', spriteKey: 'icon_meat',
    description: 'Cook over a campfire to prepare nutritious Spiced Roast Meat.', baseValue: 10, stackable: true, rarity: 'common',
  },
  mat_herb: {
    id: 'mat_herb', name: 'Verdant Herb', category: 'material', spriteKey: 'icon_material',
    description: 'Core ingredient for healing potions, stews, and bandages.', baseValue: 12, stackable: true, rarity: 'common',
  },
  mat_swamp_shroom: {
    id: 'mat_swamp_shroom', name: 'Luminous Mire Cap', category: 'material', spriteKey: 'icon_material',
    description: 'Rare alchemical fungus from the Cursed Mire for potent brews.', baseValue: 32, stackable: true, rarity: 'rare',
  },
  mat_iron_ore: {
    id: 'mat_iron_ore', name: 'Iron Ore', category: 'material', spriteKey: 'icon_material',
    description: 'Raw ore smelted into weapons, armor, and lockpicks.', baseValue: 18, stackable: true, rarity: 'common',
  },
  mat_obsidian: {
    id: 'mat_obsidian', name: 'Obsidian Shard', category: 'material', spriteKey: 'icon_material',
    description: 'Ultra-hard volcanic glass required for forging Epic gear.', baseValue: 65, stackable: true, rarity: 'epic',
  },
  mat_slime_gel: {
    id: 'mat_slime_gel', name: 'Slime Gel', category: 'material', spriteKey: 'icon_material',
    description: 'Viscous catalyst used in potions and volatile alchemical flasks.', baseValue: 10, stackable: true, rarity: 'common',
  },
  mat_bone_shard: {
    id: 'mat_bone_shard', name: 'Ancient Bone Shard', category: 'material', spriteKey: 'icon_material',
    description: 'Crypt remnants infused with lingering dark resonance.', baseValue: 26, stackable: true, rarity: 'uncommon',
  },
  mat_hide: {
    id: 'mat_hide', name: 'Tough Beast Hide', category: 'material', spriteKey: 'icon_material',
    description: 'Thick pelt skinned from wild beasts. Tan into Cured Leather.', baseValue: 14, stackable: true, rarity: 'common',
  },
  mat_wood_plank: {
    id: 'mat_wood_plank', name: 'Seasoned Oak Timber', category: 'material', spriteKey: 'icon_material',
    description: 'Hardwood planks used for weapon hafts, bows, and shields.', baseValue: 12, stackable: true, rarity: 'common',
  },
  mat_mana_crystal: {
    id: 'mat_mana_crystal', name: 'Aether Shard', category: 'material', spriteKey: 'icon_material',
    description: 'Crystallized mana harvested from spectral and arcane foes.', baseValue: 28, stackable: true, rarity: 'uncommon',
  },
  // === REFINED INTERMEDIATE MATERIALS (CRAFTED FIRST) ===
  mat_iron_ingot: {
    id: 'mat_iron_ingot', name: 'Forged Iron Ingot', category: 'material', spriteKey: 'icon_material',
    description: 'Smelted iron bar required for forging iron and steel gear.', baseValue: 44, stackable: true, rarity: 'uncommon',
  },
  mat_steel_ingot: {
    id: 'mat_steel_ingot', name: 'Tempered Steel Ingot', category: 'material', spriteKey: 'icon_material',
    description: 'High-carbon alloy refined for mid- and high-tier armaments.', baseValue: 105, stackable: true, rarity: 'rare',
  },
  mat_cured_leather: {
    id: 'mat_cured_leather', name: 'Cured Leather Strip', category: 'material', spriteKey: 'icon_material',
    description: 'Treated leather straps essential for armor linings and boots.', baseValue: 38, stackable: true, rarity: 'uncommon',
  },
  mat_arcane_essence: {
    id: 'mat_arcane_essence', name: 'Refined Arcane Essence', category: 'material', spriteKey: 'icon_material',
    description: 'Concentrated mana core used in magical gear and superior elixirs.', baseValue: 92, stackable: true, rarity: 'rare',
  },
  mat_obsidian_alloy: {
    id: 'mat_obsidian_alloy', name: 'Molten Obsidian Alloy', category: 'material', spriteKey: 'icon_material',
    description: 'Volcanic composite ingot required to forge masterwork weapons and plate.', baseValue: 195, stackable: true, rarity: 'epic',
  },
  mat_alch_catalyst: {
    id: 'mat_alch_catalyst', name: 'Alchemical Catalyst', category: 'material', spriteKey: 'icon_material',
    description: 'Distilled herbal reagent that stabilizes potions and volatile flasks.', baseValue: 36, stackable: true, rarity: 'uncommon',
  },
  mat_honey: {
    id: 'mat_honey', name: 'Wild Golden Honeycomb', category: 'material', spriteKey: 'icon_food',
    description: 'Sweet golden nectar prized for tarts, meads, and restorative elixirs.', baseValue: 18, stackable: true, rarity: 'common',
  },
  mat_spice: {
    id: 'mat_spice', name: 'Frontier Aromatic Spice', category: 'material', spriteKey: 'icon_material',
    description: 'Rare fragrant spices that amplify culinary dishes and vintage brews.', baseValue: 26, stackable: true, rarity: 'uncommon',
  },
  // === MINED ORES (TIERED REGIONAL VEINS) ===
  mat_copper_ore: {
    id: 'mat_copper_ore', name: 'Copper Ore', category: 'material', spriteKey: 'icon_ore_copper',
    description: 'Tier 1 reddish ore mined from frontier outcrops. Smelt into Copper Ingots or early lockpicks.',
    baseValue: 14, stackable: true, rarity: 'common',
  },
  mat_silver_ore: {
    id: 'mat_silver_ore', name: 'Silver Ore', category: 'material', spriteKey: 'icon_ore_silver',
    description: 'Tier 2 lustrous ore mined in mid-tier wilds and ruins. Smelt into Purified Silver Ingots.',
    baseValue: 34, stackable: true, rarity: 'uncommon',
  },
  mat_gold_ore: {
    id: 'mat_gold_ore', name: 'Gold Ore', category: 'material', spriteKey: 'icon_ore_gold',
    description: 'Tier 3 precious gold-veined stone. Smelt into high-value Gold Bullion or craft royal jewelry.',
    baseValue: 64, stackable: true, rarity: 'rare',
  },
  mat_mithril_ore: {
    id: 'mat_mithril_ore', name: 'Mithril Ore', category: 'material', spriteKey: 'icon_ore_mithril',
    description: 'Tier 4 featherlight azure ore mined in high-danger peaks and caverns. Smelt into Mithril Ingots.',
    baseValue: 115, stackable: true, rarity: 'epic',
  },
  mat_adamantite_ore: {
    id: 'mat_adamantite_ore', name: 'Adamantite Ore', category: 'material', spriteKey: 'icon_ore_adamantite',
    description: 'Tier 5 crimson meteoric ore from endgame zones. Smelt into indestructible Adamantite Warbars.',
    baseValue: 190, stackable: true, rarity: 'legendary',
  },
  // === SMELTED INGOTS FROM MINED ORES ===
  mat_copper_ingot: {
    id: 'mat_copper_ingot', name: 'Forged Copper Ingot', category: 'material', spriteKey: 'icon_ore_copper',
    description: 'Refined copper bar used for early smithing, fittings, and alchemical flasks.',
    baseValue: 34, stackable: true, rarity: 'common',
  },
  mat_silver_ingot: {
    id: 'mat_silver_ingot', name: 'Purified Silver Ingot', category: 'material', spriteKey: 'icon_ore_silver',
    description: 'Gleaming silver bar prized for Dawnlight weapons, warding gear, and rings.',
    baseValue: 82, stackable: true, rarity: 'rare',
  },
  mat_gold_ingot: {
    id: 'mat_gold_ingot', name: 'Gilded Gold Bullion', category: 'material', spriteKey: 'icon_ore_gold',
    description: 'Pure minted bullion that sells for handsome gold at any merchant or crafts royal trinkets.',
    baseValue: 165, stackable: true, rarity: 'rare',
  },
  mat_mithril_ingot: {
    id: 'mat_mithril_ingot', name: 'Refined Mithril Ingot', category: 'material', spriteKey: 'icon_ore_mithril',
    description: 'High-tier arcane-conductive ingot for forging Lv. 30–35 masterwork arms and armor.',
    baseValue: 260, stackable: true, rarity: 'epic',
  },
  mat_adamantite_ingot: {
    id: 'mat_adamantite_ingot', name: 'Adamantite Warbar', category: 'material', spriteKey: 'icon_ore_adamantite',
    description: 'Endgame volcanic-forged bar used to craft legendary warblades and dragonscale plate.',
    baseValue: 420, stackable: true, rarity: 'legendary',
  },
  // === BUSH-HARVESTED HERBS (ALCHEMY & CULINARY) ===
  mat_mint_leaf: {
    id: 'mat_mint_leaf', name: 'Frostmint Leaf', category: 'material', spriteKey: 'icon_herb_mint',
    description: 'Aromatic cooling leaves picked from wild Frostmint Bushes. Brew into refreshing coolers and stamina teas.',
    baseValue: 16, stackable: true, rarity: 'common',
  },
  mat_sunleaf: {
    id: 'mat_sunleaf', name: 'Sunleaf Sprig', category: 'material', spriteKey: 'icon_herb_sun',
    description: 'Radiant golden-green herb harvested from Sunleaf Bushes. Core Alchemist reagent for HP Regen Elixirs.',
    baseValue: 26, stackable: true, rarity: 'uncommon',
  },
  mat_moonpetal: {
    id: 'mat_moonpetal', name: 'Moonpetal Blossom', category: 'material', spriteKey: 'icon_herb_moon',
    description: 'Glowing indigo petals harvested from Moonpetal Bushes. Used by Alchemists for Mana & Focus Elixirs.',
    baseValue: 54, stackable: true, rarity: 'rare',
  },
  mat_bloodbloom: {
    id: 'mat_bloodbloom', name: 'Crimson Bloodbloom', category: 'material', spriteKey: 'icon_herb_blood',
    description: 'Rare scarlet flower picked in perilous wilds. Distilled into War Elixirs and Sovereign Potions.',
    baseValue: 96, stackable: true, rarity: 'epic',
  },
  // === ENCHANTING MATERIALS (RARE MONSTER DROPS) ===
  mat_enchant_shard: {
    id: 'mat_enchant_shard', name: 'Runestone Shard', category: 'material', spriteKey: 'icon_enchant_shard',
    description: 'Rare runic catalyst (Mob 2–4%, Mini-Boss 10–15%, Boss 20–25%). Used at the Blacksmith to enchant gear +1 to +3.',
    baseValue: 48, stackable: true, rarity: 'uncommon',
  },
  mat_enchant_crystal: {
    id: 'mat_enchant_crystal', name: 'Aether Enchant Crystal', category: 'material', spriteKey: 'icon_enchant_crystal',
    description: 'Concentrated enchanting crystal dropped by mid-to-high tier monsters. Used at the Blacksmith to enchant gear +4 to +6.',
    baseValue: 135, stackable: true, rarity: 'rare',
  },
  mat_enchant_soulstone: {
    id: 'mat_enchant_soulstone', name: 'Celestial Soulstone', category: 'material', spriteKey: 'icon_enchant_soulstone',
    description: 'Mythic enchanting core forged from powerful elites and bosses. Used at the Blacksmith to enchant gear +7 to +10.',
    baseValue: 280, stackable: true, rarity: 'epic',
  },
};

export const ITEM_TEMPLATES: Record<string, ItemTemplate> = {
  ...CORE_ITEM_TEMPLATES,
  ...EXPANDED_WEAPON_TEMPLATES,
  ...SUB_WEAPON_TEMPLATES,
  ...HIGH_TIER_GEAR_TEMPLATES,
  ...JOB_ARMOR_TEMPLATES,
  ...BAG_TEMPLATES,
};

const CORE_CRAFTING_RECIPES: CraftingRecipe[] = [
  // === REFINING (INTERMEDIATE MATERIALS & ORE SMELTING — BALANCED SKILL & BASE LV GATES) ===
  {
    id: 'rec_copper_ingot', name: 'Forged Copper Ingot', station: 'refining', requiredLifeSkill: 'smithing',
    minSkillLevel: 1, minBaseLevel: 1, outputItemId: 'mat_copper_ingot', outputQty: 1,
    ingredients: [{ itemId: 'mat_copper_ore', qty: 2 }],
    description: 'Smelt mined Copper Ore into a versatile Copper Ingot.',
  },
  {
    id: 'rec_iron_ingot', name: 'Forged Iron Ingot', station: 'refining', requiredLifeSkill: 'smithing',
    minSkillLevel: 1, minBaseLevel: 1, outputItemId: 'mat_iron_ingot', outputQty: 1,
    ingredients: [{ itemId: 'mat_iron_ore', qty: 2 }],
    description: 'Smelt raw Iron Ore into a forge-ready Iron Ingot.',
  },
  {
    id: 'rec_cured_leather', name: 'Cured Leather Strip', station: 'refining', requiredLifeSkill: 'smithing',
    minSkillLevel: 1, minBaseLevel: 1, outputItemId: 'mat_cured_leather', outputQty: 1,
    ingredients: [{ itemId: 'mat_hide', qty: 2 }, { itemId: 'mat_slime_gel', qty: 1 }],
    description: 'Tan beast hides into flexible armor-grade leather.',
  },
  {
    id: 'rec_alch_catalyst', name: 'Alchemical Catalyst (x2)', station: 'refining', requiredLifeSkill: 'alchemy',
    minSkillLevel: 1, minBaseLevel: 1, outputItemId: 'mat_alch_catalyst', outputQty: 2,
    ingredients: [{ itemId: 'mat_herb', qty: 2 }, { itemId: 'mat_slime_gel', qty: 1 }],
    description: 'Distill herbs and slime gel into 2 stable alchemy reagents.',
  },
  {
    id: 'rec_alch_catalyst_sunleaf', name: 'Botanical Catalyst (x3)', station: 'refining', requiredLifeSkill: 'alchemy',
    minSkillLevel: 2, minBaseLevel: 5, outputItemId: 'mat_alch_catalyst', outputQty: 3,
    ingredients: [{ itemId: 'mat_sunleaf', qty: 1 }, { itemId: 'mat_herb', qty: 1 }],
    description: 'Distill bush-harvested Sunleaf and Verdant Herb into 3 Alchemical Catalysts.',
  },
  {
    id: 'rec_silver_ingot', name: 'Purified Silver Ingot', station: 'refining', requiredLifeSkill: 'smithing',
    minSkillLevel: 3, minBaseLevel: 10, outputItemId: 'mat_silver_ingot', outputQty: 1,
    ingredients: [{ itemId: 'mat_silver_ore', qty: 2 }],
    description: 'Purify mined Silver Ore into a gleaming Silver Ingot.',
  },
  {
    id: 'rec_steel_ingot', name: 'Tempered Steel Ingot', station: 'refining', requiredLifeSkill: 'smithing',
    minSkillLevel: 3, minBaseLevel: 10, outputItemId: 'mat_steel_ingot', outputQty: 1,
    ingredients: [{ itemId: 'mat_iron_ingot', qty: 2 }, { itemId: 'mat_bone_shard', qty: 1 }],
    description: 'Refine Iron Ingots with bone ash into hardened Tempered Steel.',
  },
  {
    id: 'rec_arcane_essence', name: 'Refined Arcane Essence', station: 'refining', requiredLifeSkill: 'alchemy',
    minSkillLevel: 3, minBaseLevel: 10, outputItemId: 'mat_arcane_essence', outputQty: 1,
    ingredients: [{ itemId: 'mat_mana_crystal', qty: 2 }, { itemId: 'mat_herb', qty: 1 }],
    description: 'Purify Aether Shards into a potent magical crafting core.',
  },
  {
    id: 'rec_gold_ingot', name: 'Gilded Gold Bullion', station: 'refining', requiredLifeSkill: 'smithing',
    minSkillLevel: 4, minBaseLevel: 15, outputItemId: 'mat_gold_ingot', outputQty: 1,
    ingredients: [{ itemId: 'mat_gold_ore', qty: 2 }],
    description: 'Cast mined Gold Ore into high-value Gilded Gold Bullion.',
  },
  {
    id: 'rec_mithril_ingot', name: 'Refined Mithril Ingot', station: 'refining', requiredLifeSkill: 'smithing',
    minSkillLevel: 5, minBaseLevel: 25, outputItemId: 'mat_mithril_ingot', outputQty: 1,
    ingredients: [{ itemId: 'mat_mithril_ore', qty: 2 }, { itemId: 'mat_silver_ingot', qty: 1 }],
    description: 'Smelt Mithril Ore with Silver to forge a Refined Mithril Ingot.',
  },
  {
    id: 'rec_obsidian_alloy', name: 'Molten Obsidian Alloy', station: 'refining', requiredLifeSkill: 'smithing',
    minSkillLevel: 6, minBaseLevel: 30, outputItemId: 'mat_obsidian_alloy', outputQty: 1,
    ingredients: [{ itemId: 'mat_obsidian', qty: 2 }, { itemId: 'mat_steel_ingot', qty: 1 }],
    description: 'Fuse volcanic obsidian with Tempered Steel for masterwork forging.',
  },
  {
    id: 'rec_adamantite_ingot', name: 'Adamantite Warbar', station: 'refining', requiredLifeSkill: 'smithing',
    minSkillLevel: 8, minBaseLevel: 35, outputItemId: 'mat_adamantite_ingot', outputQty: 1,
    ingredients: [{ itemId: 'mat_adamantite_ore', qty: 2 }, { itemId: 'mat_obsidian_alloy', qty: 1 }],
    description: 'Temper meteoric Adamantite Ore with Obsidian Alloy for endgame forging.',
  },

  // === SMITHING (WEAPONS, ARMOR & ACCESSORIES — RANDOM RARITY ROLL) ===
  {
    id: 'rec_lockpicks', name: 'Iron Lockpicks (x3)', station: 'smithing', requiredLifeSkill: 'smithing',
    minSkillLevel: 1, outputItemId: 'util_lockpick', outputQty: 3,
    ingredients: [{ itemId: 'mat_iron_ore', qty: 1 }],
    description: 'Forge iron ore into 3 durable chest lockpicks.',
  },
  {
    id: 'rec_iron_sword', name: 'Valdris Iron Sword', station: 'smithing', requiredLifeSkill: 'smithing',
    minSkillLevel: 1, craftTier: 1, outputItemId: 'wpn_sword_iron', outputQty: 1,
    ingredients: [{ itemId: 'mat_iron_ingot', qty: 1 }, { itemId: 'mat_wood_plank', qty: 1 }],
    description: 'Balanced sword forged from Iron Ingots. Rolls random rarity.',
  },
  {
    id: 'rec_leather_jerkin', name: 'Scout Leather Jerkin', station: 'smithing', requiredLifeSkill: 'smithing',
    minSkillLevel: 1, craftTier: 1, outputItemId: 'arm_leather', outputQty: 1,
    ingredients: [{ itemId: 'mat_cured_leather', qty: 2 }],
    description: 'Flexible medium armor stitched from Cured Leather. Rolls random rarity.',
  },
  {
    id: 'rec_iron_helm', name: 'Iron Greathelm', station: 'smithing', requiredLifeSkill: 'smithing',
    minSkillLevel: 1, craftTier: 1, outputItemId: 'helm_iron', outputQty: 1,
    ingredients: [{ itemId: 'mat_iron_ingot', qty: 1 }, { itemId: 'mat_cured_leather', qty: 1 }],
    description: 'Sturdy helm lined with cured leather. Rolls random rarity.',
  },
  {
    id: 'rec_iron_buckler', name: 'Ironwood Buckler', station: 'smithing', requiredLifeSkill: 'smithing',
    minSkillLevel: 1, craftTier: 1, outputItemId: 'acc_shield_buckler', outputQty: 1,
    ingredients: [{ itemId: 'mat_iron_ingot', qty: 1 }, { itemId: 'mat_wood_plank', qty: 1 }],
    description: 'Reinforced defensive buckler accessory. Rolls random rarity.',
  },
  {
    id: 'rec_chainmail', name: 'Steel Chainmail', station: 'smithing', requiredLifeSkill: 'smithing',
    minSkillLevel: 2, craftTier: 2, outputItemId: 'arm_chainmail', outputQty: 1,
    ingredients: [{ itemId: 'mat_iron_ingot', qty: 2 }, { itemId: 'mat_cured_leather', qty: 1 }],
    description: 'Interlinked medium armor for woodland and dungeon delves.',
  },
  {
    id: 'rec_elven_bow', name: 'Windwhisper Longbow', station: 'smithing', requiredLifeSkill: 'smithing',
    minSkillLevel: 2, craftTier: 2, outputItemId: 'wpn_bow_elven', outputQty: 1,
    ingredients: [{ itemId: 'mat_wood_plank', qty: 2 }, { itemId: 'mat_cured_leather', qty: 1 }, { itemId: 'mat_mana_crystal', qty: 1 }],
    description: 'Long-range precision bow strung with cured sinew.',
  },
  {
    id: 'rec_silver_sword', name: 'Dawnlight Silverblade', station: 'smithing', requiredLifeSkill: 'smithing',
    minSkillLevel: 2, craftTier: 2, outputItemId: 'wpn_sword_silver', outputQty: 1,
    ingredients: [{ itemId: 'mat_steel_ingot', qty: 1 }, { itemId: 'mat_arcane_essence', qty: 1 }],
    description: 'Tempered steel blade infused with arcane luster.',
  },
  {
    id: 'rec_mystic_robe', name: 'Midnight Aether Robe', station: 'smithing', requiredLifeSkill: 'smithing',
    minSkillLevel: 2, craftTier: 2, outputItemId: 'arm_robe_mystic', outputQty: 1,
    ingredients: [{ itemId: 'mat_arcane_essence', qty: 2 }, { itemId: 'mat_cured_leather', qty: 1 }],
    description: 'Enchanted caster robe boosting MAG and Max MP.',
  },
  {
    id: 'rec_steel_boots', name: 'Tempered Steel Greaves', station: 'smithing', requiredLifeSkill: 'smithing',
    minSkillLevel: 2, craftTier: 2, outputItemId: 'boots_steel', outputQty: 1,
    ingredients: [{ itemId: 'mat_steel_ingot', qty: 1 }, { itemId: 'mat_cured_leather', qty: 1 }],
    description: 'Reinforced war greaves built for frontline protection.',
  },
  {
    id: 'rec_luck_ring', name: 'Signet of Fortune', station: 'smithing', requiredLifeSkill: 'smithing',
    minSkillLevel: 2, craftTier: 2, outputItemId: 'acc_ring_luck', outputQty: 1,
    ingredients: [{ itemId: 'mat_steel_ingot', qty: 1 }, { itemId: 'mat_arcane_essence', qty: 1 }],
    description: 'Etched steel ring that boosts Crit, ATK, and MAG.',
  },
  {
    id: 'rec_viper_dagger', name: 'Mirefang Venomblade', station: 'smithing', requiredLifeSkill: 'smithing',
    minSkillLevel: 3, craftTier: 3, outputItemId: 'wpn_dagger_viper', outputQty: 1,
    ingredients: [{ itemId: 'mat_steel_ingot', qty: 1 }, { itemId: 'mat_swamp_shroom', qty: 2 }, { itemId: 'mat_cured_leather', qty: 1 }],
    description: 'High-crit venomous stiletto forged for swift assassins.',
  },
  {
    id: 'rec_arcane_staff', name: 'Starweaver Rod', station: 'smithing', requiredLifeSkill: 'smithing',
    minSkillLevel: 3, craftTier: 3, outputItemId: 'wpn_staff_arcane', outputQty: 1,
    ingredients: [{ itemId: 'mat_arcane_essence', qty: 2 }, { itemId: 'mat_obsidian_alloy', qty: 1 }],
    description: 'Masterwork arcane rod with high MAG and MP reserves.',
  },
  {
    id: 'rec_obsidian_axe', name: 'Crimson Obsidian Axe', station: 'smithing', requiredLifeSkill: 'smithing',
    minSkillLevel: 3, craftTier: 3, outputItemId: 'wpn_axe_obsidian', outputQty: 1,
    ingredients: [{ itemId: 'mat_obsidian_alloy', qty: 2 }, { itemId: 'mat_wood_plank', qty: 1 }],
    description: 'Heavy volcanic cleaver forged from Molten Obsidian Alloy.',
  },
  {
    id: 'rec_plate_royal', name: 'Valdris Royal Plate', station: 'smithing', requiredLifeSkill: 'smithing',
    minSkillLevel: 3, craftTier: 3, outputItemId: 'arm_plate_royal', outputQty: 1,
    ingredients: [{ itemId: 'mat_obsidian_alloy', qty: 2 }, { itemId: 'mat_cured_leather', qty: 2 }],
    description: 'Pinnacle heavy armor forged for deep dungeons and dragons.',
  },
  {
    id: 'rec_copper_lockpicks', name: 'Copper Lockpicks (x3)', station: 'smithing', requiredLifeSkill: 'smithing',
    minSkillLevel: 1, outputItemId: 'util_lockpick', outputQty: 3,
    ingredients: [{ itemId: 'mat_copper_ore', qty: 1 }],
    description: 'Shape mined Copper Ore into 3 reliable chest lockpicks.',
  },
  {
    id: 'rec_silver_templar_sword', name: 'Templar Bastard Sword (Lv.20)', station: 'smithing', requiredLifeSkill: 'smithing',
    minSkillLevel: 2, craftTier: 2, outputItemId: 'wpn_sword_lv20', outputQty: 1,
    ingredients: [{ itemId: 'mat_silver_ingot', qty: 2 }, { itemId: 'mat_iron_ingot', qty: 1 }],
    description: 'Silver-forged Lv. 20 bastard sword crafted from mined Silver Ore.',
  },
  {
    id: 'rec_mithril_sovereign_blade', name: 'Aegis Sovereign Blade (Lv.30)', station: 'smithing', requiredLifeSkill: 'smithing',
    minSkillLevel: 3, craftTier: 3, outputItemId: 'wpn_sword_lv30', outputQty: 1,
    ingredients: [{ itemId: 'mat_mithril_ingot', qty: 2 }, { itemId: 'mat_gold_ingot', qty: 1 }],
    description: 'High-grade Lv. 30 blade forged from Mithril Ingots and Gold Bullion.',
  },
  {
    id: 'rec_adamantite_dragonplate', name: 'Dragonscale Bulwark Plate (Lv.35)', station: 'smithing', requiredLifeSkill: 'smithing',
    minSkillLevel: 4, craftTier: 3, outputItemId: 'arm_heavy_lv35', outputQty: 1,
    ingredients: [{ itemId: 'mat_adamantite_ingot', qty: 2 }, { itemId: 'mat_mithril_ingot', qty: 1 }],
    description: 'Endgame Lv. 35 plate forged from Adamantite Warbars and Mithril.',
  },

  // === ALCHEMY ===
  {
    id: 'rec_hp_pot', name: 'Greater Healing Potion', station: 'alchemy', requiredLifeSkill: 'alchemy',
    minSkillLevel: 1, outputItemId: 'pot_hp_med', outputQty: 1,
    ingredients: [{ itemId: 'mat_alch_catalyst', qty: 1 }, { itemId: 'mat_herb', qty: 1 }],
    description: 'Brew a restorative flask recovering 160 HP.',
  },
  {
    id: 'rec_mp_pot', name: 'Azure Mana Potion (x2)', station: 'alchemy', requiredLifeSkill: 'alchemy',
    minSkillLevel: 1, outputItemId: 'pot_mp_small', outputQty: 2,
    ingredients: [{ itemId: 'mat_alch_catalyst', qty: 1 }, { itemId: 'food_berry', qty: 1 }],
    description: 'Distill 2 vials of Azure Mana Potion.',
  },
  {
    id: 'rec_antidote', name: 'Venom Antidote (x2)', station: 'alchemy', requiredLifeSkill: 'alchemy',
    minSkillLevel: 1, outputItemId: 'pot_antidote', outputQty: 2,
    ingredients: [{ itemId: 'mat_herb', qty: 2 }],
    description: 'Cures Poison and Curse instantly.',
  },
  {
    id: 'rec_buff_str', name: 'Draught of Might', station: 'alchemy', requiredLifeSkill: 'alchemy',
    minSkillLevel: 2, outputItemId: 'pot_buff_str', outputQty: 1,
    ingredients: [{ itemId: 'mat_alch_catalyst', qty: 1 }, { itemId: 'mat_raw_meat', qty: 1 }],
    description: 'Elixir granting +12 STR for 48s.',
  },
  {
    id: 'rec_fire_flask', name: 'Volatile Fire Flask (x2)', station: 'alchemy', requiredLifeSkill: 'alchemy',
    minSkillLevel: 2, outputItemId: 'util_fire_flask', outputQty: 2,
    ingredients: [{ itemId: 'mat_alch_catalyst', qty: 1 }, { itemId: 'mat_iron_ore', qty: 1 }],
    description: 'Throwable AoE incendiary bomb.',
  },
  {
    id: 'rec_poison_flask', name: 'Corrosive Venom Flask (x2)', station: 'alchemy', requiredLifeSkill: 'alchemy',
    minSkillLevel: 2, outputItemId: 'util_poison_flask', outputQty: 2,
    ingredients: [{ itemId: 'mat_swamp_shroom', qty: 1 }, { itemId: 'mat_alch_catalyst', qty: 1 }],
    description: 'Throwable AoE toxic cloud flask.',
  },
  {
    id: 'rec_hp_large', name: 'Superior Healing Potion', station: 'alchemy', requiredLifeSkill: 'alchemy',
    minSkillLevel: 3, outputItemId: 'pot_hp_large', outputQty: 1,
    ingredients: [{ itemId: 'mat_alch_catalyst', qty: 2 }, { itemId: 'mat_arcane_essence', qty: 1 }],
    description: 'High-grade brew restoring 320 HP.',
  },
  {
    id: 'rec_sunleaf_regen', name: 'Sunleaf Aegis Elixir (x2)', station: 'alchemy', requiredLifeSkill: 'alchemy',
    minSkillLevel: 1, outputItemId: 'pot_sunleaf_regen', outputQty: 2,
    ingredients: [{ itemId: 'mat_sunleaf', qty: 2 }, { itemId: 'mat_herb', qty: 1 }],
    description: 'Brew 2 Aegis Elixirs from Sunleaf Bushes (110 HP + 45 Shield for 40s).',
  },
  {
    id: 'rec_ironbark_tonic', name: 'Ironbark Tonic (x2)', station: 'alchemy', requiredLifeSkill: 'alchemy',
    minSkillLevel: 1, outputItemId: 'pot_buff_def', outputQty: 2,
    ingredients: [{ itemId: 'mat_sunleaf', qty: 1 }, { itemId: 'mat_mint_leaf', qty: 2 }],
    description: 'Distill 2 defensive tonics (+14 DEF for 48s) from wild bush herbs.',
  },
  {
    id: 'rec_quicksilver_vial', name: 'Quicksilver Vial (x2)', station: 'alchemy', requiredLifeSkill: 'alchemy',
    minSkillLevel: 2, outputItemId: 'pot_buff_agi', outputQty: 2,
    ingredients: [{ itemId: 'mat_mint_leaf', qty: 2 }, { itemId: 'mat_alch_catalyst', qty: 1 }],
    description: 'Brew 2 swiftness vials (+12 AGI & Dodge for 48s).',
  },
  {
    id: 'rec_moonpetal_mana', name: 'Moonpetal Mana Elixir (x2)', station: 'alchemy', requiredLifeSkill: 'alchemy',
    minSkillLevel: 2, outputItemId: 'pot_moonpetal_mana', outputQty: 2,
    ingredients: [{ itemId: 'mat_moonpetal', qty: 2 }, { itemId: 'mat_alch_catalyst', qty: 1 }],
    description: 'Distill 2 Moonpetal Elixirs restoring 115 MP and +12 INT (48s).',
  },
  {
    id: 'rec_bloodbloom_fury', name: 'Bloodbloom War Elixir', station: 'alchemy', requiredLifeSkill: 'alchemy',
    minSkillLevel: 3, outputItemId: 'pot_bloodbloom_fury', outputQty: 1,
    ingredients: [{ itemId: 'mat_bloodbloom', qty: 2 }, { itemId: 'mat_sunleaf', qty: 1 }],
    description: 'Master Alchemist brew restoring 140 HP and granting +18 STR (1m).',
  },
  {
    id: 'rec_full_elixir', name: 'Sovereign Elixir', station: 'alchemy', requiredLifeSkill: 'alchemy',
    minSkillLevel: 3, outputItemId: 'pot_full_elixir', outputQty: 1,
    ingredients: [{ itemId: 'mat_swamp_shroom', qty: 2 }, { itemId: 'mat_arcane_essence', qty: 1 }, { itemId: 'mat_alch_catalyst', qty: 1 }],
    description: 'Restores full HP, MP, Stamina, and cures ailments.',
  },

  // === COOKING & BREWING (18 RECIPES: LOW TO ENDGAME) ===
  {
    id: 'rec_herb_flatbread', name: 'Garlic Herb Flatbread (x2)', station: 'cooking', requiredLifeSkill: 'cooking',
    minSkillLevel: 1, requiresCampfireOrTown: true, outputItemId: 'food_herb_flatbread', outputQty: 2,
    ingredients: [{ itemId: 'food_bread', qty: 1 }, { itemId: 'mat_herb', qty: 1 }],
    description: 'Bakes 2 herb flatbreads restoring 45 Hunger, 45 HP, 25 Stamina & curing Bleed.',
  },
  {
    id: 'rec_roast_meat', name: 'Spiced Roast Meat', station: 'cooking', requiredLifeSkill: 'cooking',
    minSkillLevel: 1, requiresCampfireOrTown: true, outputItemId: 'food_roast_meat', outputQty: 1,
    ingredients: [{ itemId: 'mat_raw_meat', qty: 1 }],
    description: 'Restores 62 Hunger, 55 HP, 20 Stamina, and +8 STR (1m 4s).',
  },
  {
    id: 'rec_warm_soup', name: 'Hearty Herb Stew', station: 'cooking', requiredLifeSkill: 'cooking',
    minSkillLevel: 1, requiresCampfireOrTown: true, outputItemId: 'food_warm_soup', outputQty: 1,
    ingredients: [{ itemId: 'mat_raw_meat', qty: 1 }, { itemId: 'mat_herb', qty: 1 }],
    description: 'Restores 52 Hunger, 32 Thirst, 65 HP, 35 MP, and +6 DEF (1m 4s).',
  },
  {
    id: 'rec_berry_tart', name: 'Honeyed Berry Tart', station: 'cooking', requiredLifeSkill: 'cooking',
    minSkillLevel: 1, requiresCampfireOrTown: true, outputItemId: 'food_berry_tart', outputQty: 1,
    ingredients: [{ itemId: 'food_berry', qty: 2 }, { itemId: 'mat_honey', qty: 1 }],
    description: 'Restores 48 Hunger, 20 Thirst, 35 HP, 40 MP, and +6 INT (1m 4s).',
  },
  {
    id: 'rec_herbal_tea', name: 'Soothing Verdant Tea (x2)', station: 'cooking', requiredLifeSkill: 'cooking',
    minSkillLevel: 1, outputItemId: 'drink_herbal_tea', outputQty: 2,
    ingredients: [{ itemId: 'drink_water', qty: 1 }, { itemId: 'mat_herb', qty: 2 }],
    description: 'Brews 2 flasks restoring 56 Thirst, 35 HP, 42 MP & curing Poison/Slow.',
  },
  {
    id: 'rec_berry_juice', name: 'Fresh Berry Cider', station: 'cooking', requiredLifeSkill: 'cooking',
    minSkillLevel: 1, outputItemId: 'drink_berry_juice', outputQty: 1,
    ingredients: [{ itemId: 'food_berry', qty: 2 }],
    description: 'Restores 58 Thirst, 18 Hunger, 40 Stamina, 20 MP, and +6 AGI (56s).',
  },
  {
    id: 'rec_honey_mead', name: 'Tavern Honey Mead (x2)', station: 'cooking', requiredLifeSkill: 'cooking',
    minSkillLevel: 1, outputItemId: 'drink_mead', outputQty: 2,
    ingredients: [{ itemId: 'drink_water', qty: 1 }, { itemId: 'mat_honey', qty: 2 }],
    description: 'Ferments 2 flagons restoring 48 Thirst, 30 HP, 35 MP, and +9 DEF (1m 4s).',
  },
  {
    id: 'rec_ration', name: 'Adventurer Rations (x2)', station: 'cooking', requiredLifeSkill: 'cooking',
    minSkillLevel: 2, requiresCampfireOrTown: true, outputItemId: 'food_ration', outputQty: 2,
    ingredients: [{ itemId: 'mat_raw_meat', qty: 1 }, { itemId: 'food_berry', qty: 2 }],
    description: 'Packs 2 trail rations restoring 72 Hunger, 40 HP, 55 Stamina, and +6 AGI.',
  },
  {
    id: 'rec_grilled_skewers', name: "Hunter's Spiced Skewers", station: 'cooking', requiredLifeSkill: 'cooking',
    minSkillLevel: 2, requiresCampfireOrTown: true, outputItemId: 'food_grilled_skewers', outputQty: 1,
    ingredients: [{ itemId: 'mat_raw_meat', qty: 2 }, { itemId: 'mat_spice', qty: 1 }],
    description: 'Restores 68 Hunger, 85 HP, 35 Stamina, and +11 STR (1m 20s).',
  },
  {
    id: 'rec_mushroom_risotto', name: 'Mire Cap Mushroom Stew', station: 'cooking', requiredLifeSkill: 'cooking',
    minSkillLevel: 2, requiresCampfireOrTown: true, outputItemId: 'food_mushroom_risotto', outputQty: 1,
    ingredients: [{ itemId: 'mat_swamp_shroom', qty: 1 }, { itemId: 'mat_herb', qty: 1 }, { itemId: 'drink_water', qty: 1 }],
    description: 'Restores 65 Hunger, 30 Thirst, 95 HP, 65 MP, cures Poison & +10 INT.',
  },
  {
    id: 'rec_spiced_ale', name: 'Ironforge Spiced Ale', station: 'cooking', requiredLifeSkill: 'cooking',
    minSkillLevel: 2, outputItemId: 'drink_spiced_ale', outputQty: 1,
    ingredients: [{ itemId: 'drink_mead', qty: 1 }, { itemId: 'mat_spice', qty: 1 }],
    description: 'Restores 62 Thirst, 60 HP, 45 Stamina, and +10 STR (1m 20s).',
  },
  {
    id: 'rec_mint_cooler', name: 'Oasis Lotus Infusion', station: 'cooking', requiredLifeSkill: 'cooking',
    minSkillLevel: 2, outputItemId: 'drink_mint_cooler', outputQty: 1,
    ingredients: [{ itemId: 'drink_water', qty: 1 }, { itemId: 'mat_herb', qty: 2 }, { itemId: 'mat_honey', qty: 1 }],
    description: 'Restores 74 Thirst, 60 Stamina, 55 MP, and +10 AGI (1m 20s).',
  },
  {
    id: 'rec_frost_pie', name: 'Frostberry Meat Pie', station: 'cooking', requiredLifeSkill: 'cooking',
    minSkillLevel: 3, requiresCampfireOrTown: true, outputItemId: 'food_frost_pie', outputQty: 1,
    ingredients: [{ itemId: 'mat_raw_meat', qty: 2 }, { itemId: 'food_berry', qty: 2 }, { itemId: 'mat_honey', qty: 1 }],
    description: 'Restores 78 Hunger, 140 HP, 45 Stamina, and +14 DEF (1m 20s).',
  },
  {
    id: 'rec_spiced_feast', name: 'Caravan Spiced Feast', station: 'cooking', requiredLifeSkill: 'cooking',
    minSkillLevel: 3, requiresCampfireOrTown: true, outputItemId: 'food_spiced_feast', outputQty: 1,
    ingredients: [{ itemId: 'mat_raw_meat', qty: 2 }, { itemId: 'mat_spice', qty: 2 }, { itemId: 'mat_herb', qty: 1 }],
    description: 'Restores 88 Hunger, 35 Thirst, 175 HP, 75 MP, and +14 STR (1m 36s).',
  },
  {
    id: 'rec_frost_nectar', name: 'Glacial Berry Nectar', station: 'cooking', requiredLifeSkill: 'cooking',
    minSkillLevel: 3, outputItemId: 'drink_frost_nectar', outputQty: 1,
    ingredients: [{ itemId: 'drink_berry_juice', qty: 1 }, { itemId: 'mat_mana_crystal', qty: 1 }, { itemId: 'mat_honey', qty: 1 }],
    description: 'Restores 78 Thirst, 115 HP, 95 MP, and +13 INT (1m 20s).',
  },
  {
    id: 'rec_mire_tonic', name: 'Luminous Shroom Brew', station: 'cooking', requiredLifeSkill: 'cooking',
    minSkillLevel: 3, outputItemId: 'drink_mire_tonic', outputQty: 1,
    ingredients: [{ itemId: 'mat_swamp_shroom', qty: 2 }, { itemId: 'drink_herbal_tea', qty: 1 }],
    description: 'Restores 72 Thirst, 135 HP, 105 MP, cures Poison/Curse & +14 DEF.',
  },
  {
    id: 'rec_crystal_fillet', name: 'Aether-Glazed Steak', station: 'cooking', requiredLifeSkill: 'cooking',
    minSkillLevel: 4, requiresCampfireOrTown: true, outputItemId: 'food_crystal_fillet', outputQty: 1,
    ingredients: [{ itemId: 'mat_raw_meat', qty: 2 }, { itemId: 'mat_mana_crystal', qty: 2 }, { itemId: 'mat_spice', qty: 1 }],
    description: 'Restores 90 Hunger, 220 HP, 110 MP, cures Curse/Slow & +16 INT (1m 36s).',
  },
  {
    id: 'rec_sun_wine', name: 'Sunfire Reserve Wine', station: 'cooking', requiredLifeSkill: 'cooking',
    minSkillLevel: 4, outputItemId: 'drink_sun_wine', outputQty: 1,
    ingredients: [{ itemId: 'drink_mead', qty: 1 }, { itemId: 'mat_spice', qty: 2 }, { itemId: 'mat_mana_crystal', qty: 1 }],
    description: 'Restores 84 Thirst, 180 HP, 125 MP, and +16 STR (1m 36s).',
  },
  {
    id: 'rec_dragon_roast', name: 'Dragonfire Royal Banquet', station: 'cooking', requiredLifeSkill: 'cooking',
    minSkillLevel: 5, requiresCampfireOrTown: true, outputItemId: 'food_dragon_roast', outputQty: 1,
    ingredients: [{ itemId: 'mat_raw_meat', qty: 3 }, { itemId: 'mat_spice', qty: 2 }, { itemId: 'mat_honey', qty: 2 }, { itemId: 'mat_obsidian', qty: 1 }],
    description: 'Endgame feast: 100 Hunger, 45 Thirst, 340 HP, 150 MP, 80 Stamina, +20 STR.',
  },
  {
    id: 'rec_frostmint_tea', name: 'Frostmint Herbal Cooler (x2)', station: 'cooking', requiredLifeSkill: 'cooking',
    minSkillLevel: 1, outputItemId: 'drink_frostmint_tea', outputQty: 2,
    ingredients: [{ itemId: 'mat_mint_leaf', qty: 2 }, { itemId: 'drink_water', qty: 1 }],
    description: 'Steeps 2 refreshing coolers restoring 68 Thirst, 55 Stamina, 48 MP & +8 AGI.',
  },
  {
    id: 'rec_orchard_tart', name: 'Golden Orchard Tart (x2)', station: 'cooking', requiredLifeSkill: 'cooking',
    minSkillLevel: 2, requiresCampfireOrTown: true, outputItemId: 'food_orchard_tart', outputQty: 2,
    ingredients: [{ itemId: 'mat_wild_fruit', qty: 2 }, { itemId: 'food_berry', qty: 2 }],
    description: 'Bakes 2 hearty fruit tarts restoring 64 Hunger, 28 Thirst, 85 HP, 55 MP & +10 DEF.',
  },
  {
    id: 'rec_astral_elixir', name: 'Starfall Ambrosia', station: 'cooking', requiredLifeSkill: 'cooking',
    minSkillLevel: 7, minBaseLevel: 35, outputItemId: 'drink_astral_elixir', outputQty: 1,
    ingredients: [{ itemId: 'drink_frost_nectar', qty: 1 }, { itemId: 'mat_arcane_essence', qty: 1 }, { itemId: 'mat_honey', qty: 2 }],
    description: 'Endgame nectar: 100 Thirst, 40 Hunger, 280 HP, 220 MP, 100 Stamina, +20 INT.',
  },
];

// Normalize core Smithing gear & higher-tier Alchemy/Cooking unlock gates so progression is balanced across all stations
const NORMALIZED_CORE_RECIPES: CraftingRecipe[] = CORE_CRAFTING_RECIPES.map((rec) => {
  const outTpl = ITEM_TEMPLATES[rec.outputItemId];
  if (rec.station === 'smithing' && outTpl && ['weapon', 'subWeapon', 'armor', 'helm', 'boots', 'accessory'].includes(outTpl.category)) {
    const spec = getGearCraftTierSpec(outTpl.minLevel || 1);
    return {
      ...rec,
      minSkillLevel: spec.minSkillLevel,
      minBaseLevel: spec.minBaseLevel,
      craftTier: spec.craftTier,
    };
  }
  if (rec.station === 'alchemy' || rec.station === 'cooking') {
    if (rec.minBaseLevel !== undefined) return rec;
    const bumpedSkill =
      rec.minSkillLevel >= 5
        ? 7
        : rec.minSkillLevel === 4
          ? 5
          : rec.minSkillLevel === 3
            ? 4
            : rec.minSkillLevel === 2
              ? 2
              : 1;
    const derivedBaseLv =
      bumpedSkill >= 7
        ? 35
        : bumpedSkill >= 5
          ? 25
          : bumpedSkill >= 4
            ? 15
            : bumpedSkill >= 2
              ? 8
              : 1;
    return {
      ...rec,
      minSkillLevel: bumpedSkill,
      minBaseLevel: derivedBaseLv,
    };
  }
  return {
    ...rec,
    minBaseLevel: rec.minBaseLevel ?? 1,
  };
});

const EXISTING_SMITHING_OUTPUT_IDS = new Set(
  NORMALIZED_CORE_RECIPES.filter((r) => r.station === 'smithing').map((r) => r.outputItemId)
);

const GENERATED_GEAR_CRAFT_RECIPES = buildGearCraftRecipes(
  ITEM_TEMPLATES,
  EXISTING_SMITHING_OUTPUT_IDS
);

export const CRAFTING_RECIPES: CraftingRecipe[] = [
  ...NORMALIZED_CORE_RECIPES,
  ...BAG_CRAFT_RECIPES,
  ...GENERATED_GEAR_CRAFT_RECIPES,
];

const AFFIX_POOL: ItemAffix[] = [
  { label: 'Keen', atk: 4 },
  { label: 'Fierce', atk: 6 },
  { label: 'Aether', mag: 5, maxMp: 10 },
  { label: 'Stalwart', def: 4, maxHp: 15 },
  { label: 'Resolute', def: 3, atk: 3, maxHp: 10 },
  { label: 'Draconic', atk: 7, mag: 7, def: 3 },
  { label: 'Vampiric', atk: 5, maxHp: 20 },
  { label: 'Arcane', mag: 7, maxMp: 14 },
];

let uidCounter = 1;

function rollGachaStatBonus(baseVal: number | undefined, pct: number): number {
  if (!baseVal || baseVal <= 0 || pct <= 0) return 0;
  const raw = (baseVal * pct) / 100;
  return pct >= 5 ? Math.max(1, Math.round(raw)) : Math.round(raw);
}

/**
 * Returns effective display & combat stats of an ItemInstance, enforcing strict CR/CD regulation:
 * - Common & Uncommon items ALWAYS have 0% CR and 0% CD.
 * - Rare / Epic / Legendary items use their independent gacha-rolled CR & CD.
 */
export function getEffectiveItemStats(inst: ItemInstance): {
  atk: number;
  mag: number;
  def: number;
  crit: number;
  critDmg: number;
  maxHp: number;
  maxMp: number;
  guardRate: number;
  followUpChance: number;
} {
  const tpl = ITEM_TEMPLATES[inst.templateId];
  if (!tpl) {
    return { atk: 0, mag: 0, def: 0, crit: 0, critDmg: 0, maxHp: 0, maxMp: 0, guardRate: 0, followUpChance: 0 };
  }
  const allowsCrit = inst.rarity === 'rare' || inst.rarity === 'epic' || inst.rarity === 'legendary';
  let affixHp = 0;
  let affixMp = 0;
  inst.affixes.forEach((af) => {
    affixHp += af.maxHp || 0;
    affixMp += af.maxMp || 0;
  });

  const weaponProfile = tpl.category === 'weapon' ? getWeaponCombatProfile(tpl.weaponType) : null;
  const twoHandMult =
    weaponProfile && weaponProfile.twoHandPowerPct > 0
      ? 1 + weaponProfile.twoHandPowerPct / 100
      : 1;
  const baseAtk = tpl.atk ? Math.round(tpl.atk * twoHandMult) : 0;
  const baseMag = tpl.mag ? Math.round(tpl.mag * twoHandMult) : 0;

  const rarityCaps = RARITY_CR_CD_RANGES[inst.rarity];
  return {
    atk: baseAtk + inst.bonusAtk,
    mag: baseMag + inst.bonusMag,
    def: (tpl.def || 0) + inst.bonusDef,
    crit: allowsCrit ? Math.min(rarityCaps.crMax, Math.max(0, inst.bonusCrit || 0)) : 0,
    critDmg: allowsCrit ? Math.min(rarityCaps.cdMax, Math.max(0, inst.bonusCritDmg ?? 0)) : 0,
    maxHp: (tpl.maxHp || 0) + (inst.bonusMaxHp || 0) + affixHp,
    maxMp: (tpl.maxMp || 0) + (inst.bonusMaxMp || 0) + affixMp,
    guardRate: tpl.guardRate || 0,
    followUpChance: tpl.followUpChance || 0,
  };
}

export function createItemInstance(
  templateId: string,
  quantity = 1,
  overrideRarity?: Rarity
): ItemInstance {
  const tpl = ITEM_TEMPLATES[templateId];
  if (!tpl) {
    throw new Error(`Unknown item template: ${templateId}`);
  }
  const isEquip = ['weapon', 'subWeapon', 'helm', 'armor', 'boots', 'accessory'].includes(tpl.category);
  const rarity: Rarity = overrideRarity || (isEquip ? rollUnifiedRarity(0) : tpl.rarity);

  const affixes: ItemAffix[] = [];
  let bonusAtk = 0;
  let bonusMag = 0;
  let bonusDef = 0;
  let bonusCrit = 0;
  let bonusCritDmg = 0;
  let bonusMaxHp = 0;
  let bonusMaxMp = 0;
  let gachaRollPct: number | undefined;
  let rarityAllStatPct: number | undefined;
  let gearGrade: number | undefined;

  if (isEquip) {
    // 1. Grade-scaled random stat roll: Grade 1 (Lv 1-5) = 1-10%, +2% min & max per Grade up to Grade 10 (19-28%)
    const roll = rollGearBonusPct(tpl.minLevel || 1);
    gearGrade = roll.grade;
    gachaRollPct = roll.rollPct;

    // 2. Rarity All-Stat bonus starting at Uncommon: 0% / +10% / +20% / +30% / +40%
    rarityAllStatPct = RARITY_ALL_STAT_BONUS_PCT[rarity];
    const totalPct = gachaRollPct + rarityAllStatPct;

    bonusAtk += rollGachaStatBonus(tpl.atk, totalPct);
    bonusMag += rollGachaStatBonus(tpl.mag, totalPct);
    bonusDef += rollGachaStatBonus(tpl.def, totalPct);
    bonusMaxHp += rollGachaStatBonus(tpl.maxHp, totalPct);
    bonusMaxMp += rollGachaStatBonus(tpl.maxMp, totalPct);

    // 3. Strictly independent CR / CD Gacha Rolls by Rarity
    // Common & Uncommon = strictly 0% CR and 0% CD
    // Rare = 1-5% CR, 1-5% CD | Epic = 6-10% CR, 6-12% CD | Legendary = 11-18% CR, 13-25% CD
    const crCd = rollRarityCrCd(rarity);
    bonusCrit = crCd.bonusCrit;
    bonusCritDmg = crCd.bonusCritDmg;

    // 4. Non-crit flavor affixes for Uncommon+
    const affixCount =
      rarity === 'legendary' ? 2 : rarity === 'epic' ? 2 : rarity === 'rare' || rarity === 'uncommon' ? 1 : 0;

    for (let i = 0; i < affixCount; i++) {
      const af = AFFIX_POOL[Math.floor(Math.random() * AFFIX_POOL.length)];
      if (!affixes.some((a) => a.label === af.label)) {
        affixes.push(af);
        bonusAtk += af.atk || 0;
        bonusMag += af.mag || 0;
        bonusDef += af.def || 0;
      }
    }
  }

  const displayName =
    affixes.length > 0 && isEquip ? `${tpl.name} [${affixes[0].label}]` : tpl.name;

  return {
    uid: `itm_${Date.now().toString(36)}_${uidCounter++}_${Math.floor(Math.random() * 999)}`,
    templateId,
    name: displayName,
    rarity,
    quantity,
    affixes,
    bonusAtk,
    bonusMag,
    bonusDef,
    bonusCrit,
    bonusCritDmg: isEquip ? bonusCritDmg : undefined,
    bonusMaxHp: isEquip ? bonusMaxHp : undefined,
    bonusMaxMp: isEquip ? bonusMaxMp : undefined,
    gachaRollPct,
    rarityAllStatPct,
    gearGrade,
    enchantLevel: isEquip ? 0 : undefined,
  };
}

/**
 * Unified Rarity Gacha Rates (50% Common, 28% Uncommon, 14% Rare, 6% Epic, 2% Legendary)
 * Applied identically across Crafting, Shop Purchases, Reforging, and Monster Drops.
 */
export function getCraftRarityRates(
  _bonusScore = 0,
  _craftTier: 1 | 2 | 3 = 1
): Record<Rarity, number> {
  return {
    common: 50,
    uncommon: 28,
    rare: 14,
    epic: 6,
    legendary: 2,
  };
}

export function rollCraftRarity(bonusScore = 0, _craftTier: 1 | 2 | 3 = 1): Rarity {
  return rollUnifiedRarity(bonusScore * 0.25);
}

export function rollRarity(
  luckBonus = 0,
  minTier: Rarity = 'common',
  _source: 'normal' | 'elite' | 'boss' | 'chest' | 'craft' | 'shop' = 'normal'
): Rarity {
  const order: Rarity[] = ['common', 'uncommon', 'rare', 'epic', 'legendary'];
  const picked = rollUnifiedRarity(luckBonus);
  return order.indexOf(picked) < order.indexOf(minTier) ? minTier : picked;
}

export { getGearGradeFromLevel };

export const MERCHANT_SHOP_STOCK: string[] = [
  'pot_hp_small',
  'pot_hp_med',
  'pot_mp_small',
  'pot_stamina',
  'pot_antidote',
  'pot_bandage',
  'pot_buff_str',
  'pot_buff_def',
  'pot_buff_agi',
  'pot_buff_int',
  'pot_night_vision',
  'util_smoke_bomb',
  'util_return_scroll',
  'util_fire_flask',
  'util_poison_flask',
  'food_bread',
  'food_herb_flatbread',
  'food_berry_tart',
  'food_ration',
  'food_roast_meat',
  'food_warm_soup',
  'food_grilled_skewers',
  'drink_water',
  'drink_herbal_tea',
  'drink_berry_juice',
  'drink_mead',
  'drink_spiced_ale',
  'util_lockpick',
  'key_bronze',
  'key_silver',
  'mat_honey',
  'mat_spice',
  'mat_wood_plank',
  'mat_iron_ore',
  // Tiered Adventure Bags (Lv. 1–50)
  ...BAG_SHOP_IDS,
];

export const BLACKSMITH_SHOP_STOCK: string[] = [
  // Lv. 1–16 Core Weapons (Grades 1–4)
  'wpn_sword_iron', 'wpn_axe_iron', 'wpn_bow_hunter', 'wpn_dagger_shadow', 'wpn_dagger_alch',
  'wpn_staff_apprentice', 'wpn_mace_oak', 'wpn_hammer_forge', 'wpn_grimoire_bone', 'wpn_lute_traveler',
  'wpn_sword_steel', 'wpn_axe_raider', 'wpn_bow_recurve', 'wpn_dagger_corsair',
  'wpn_staff_ember', 'wpn_mace_templar', 'wpn_hammer_anvil', 'wpn_grimoire_dusk', 'wpn_lute_silver',
  'wpn_sword_silver', 'wpn_axe_war', 'wpn_bow_elven', 'wpn_dagger_viper',
  'wpn_staff_frost', 'wpn_mace_sun', 'wpn_hammer_rune', 'wpn_grimoire_soul', 'wpn_lute_royal',
  'wpn_sword_rune', 'wpn_axe_obsidian', 'wpn_bow_frost', 'wpn_dagger_phantom',
  'wpn_staff_arcane', 'wpn_mace_sanctum', 'wpn_hammer_titan', 'wpn_grimoire_abyss', 'wpn_lute_virtuoso',
  'wpn_sword_dragon', 'wpn_axe_titan', 'wpn_bow_sun', 'wpn_dagger_abyss',
  'wpn_staff_astral', 'wpn_mace_seraph', 'wpn_hammer_world', 'wpn_grimoire_necro', 'wpn_lute_celestial',
  // Lv. 20–50 High-Tier Brackets (Grades 4–10)
  'wpn_sword_lv20', 'wpn_axe_lv20', 'wpn_bow_lv20', 'wpn_dagger_lv20', 'wpn_staff_lv20', 'wpn_mace_lv20', 'wpn_hammer_lv20', 'wpn_grimoire_lv20', 'wpn_lute_lv20',
  'wpn_sword_lv25', 'wpn_axe_lv25', 'wpn_bow_lv25', 'wpn_dagger_lv25', 'wpn_staff_lv25', 'wpn_mace_lv25', 'wpn_hammer_lv25', 'wpn_grimoire_lv25', 'wpn_lute_lv25',
  'wpn_sword_lv30', 'wpn_axe_lv30', 'wpn_bow_lv30', 'wpn_dagger_lv30', 'wpn_staff_lv30', 'wpn_mace_lv30', 'wpn_hammer_lv30', 'wpn_grimoire_lv30', 'wpn_lute_lv30',
  'wpn_sword_lv35', 'wpn_axe_lv35', 'wpn_bow_lv35', 'wpn_dagger_lv35', 'wpn_staff_lv35', 'wpn_mace_lv35', 'wpn_hammer_lv35', 'wpn_grimoire_lv35', 'wpn_lute_lv35',
  'wpn_sword_lv40', 'wpn_axe_lv40', 'wpn_bow_lv40', 'wpn_dagger_lv40', 'wpn_staff_lv40', 'wpn_mace_lv40', 'wpn_hammer_lv40', 'wpn_grimoire_lv40', 'wpn_lute_lv40',
  'wpn_sword_lv45', 'wpn_axe_lv45', 'wpn_bow_lv45', 'wpn_dagger_lv45', 'wpn_staff_lv45', 'wpn_mace_lv45', 'wpn_hammer_lv45', 'wpn_grimoire_lv45', 'wpn_lute_lv45',
  'wpn_sword_lv50', 'wpn_axe_lv50', 'wpn_bow_lv50', 'wpn_dagger_lv50', 'wpn_staff_lv50', 'wpn_mace_lv50', 'wpn_hammer_lv50', 'wpn_grimoire_lv50', 'wpn_lute_lv50',
  // Expanded 1H & 2H Weapon Lines (Greatswords, Spears, Katanas, Hand Crossbows, Wands, Scythes, Hatchets, Rapiers · Lv. 1–50)
  ...EXPANDED_WEAPON_SHOP_IDS,
];

export const EQUIPMENT_MERCHANT_STOCK: string[] = [
  // All 3 Sub-Weapon Archetypes per Job across Lv. 5–50 (+5 Lv steps)
  ...SUB_WEAPON_SHOP_IDS,
  // Lv. 1–16 Core Armor & Accessories
  'arm_cloth_novice', 'arm_leather', 'arm_heavy_squire',
  'helm_cloth_hood', 'helm_leather_cap', 'helm_heavy_coif',
  'boots_cloth_slippers', 'boots_traveler', 'boots_iron_sabatons',
  'acc_shield_buckler',
  'arm_cloth_aether', 'arm_chainmail', 'arm_iron_guard',
  'helm_silk_cowl', 'helm_iron', 'helm_steel_barbute',
  'boots_aether_sandals', 'boots_leather', 'boots_steel',
  'acc_ring_luck',
  'arm_robe_mystic', 'arm_scale_canyon', 'arm_plate_paladin',
  'helm_crown_sage', 'helm_wind_mask', 'helm_steel_heavy',
  'boots_astral_striders', 'boots_wind', 'boots_royal_greaves',
  'acc_ring_keen',
  'arm_robe_archmage', 'arm_brigandine_shadow', 'arm_plate_royal',
  'helm_astral_crown', 'helm_wyvern_crest', 'helm_obsidian_crown',
  'boots_dunestalker', 'boots_obsidian_greaves',
  'acc_medallion_sun',
  'arm_robe_celestial', 'arm_garb_sovereign', 'arm_plate_obsidian',
  'acc_amulet_dragon',
  // Lv. 20–50 High-Tier Body Armor Brackets
  'arm_heavy_lv20', 'arm_med_lv20', 'arm_light_lv20',
  'arm_heavy_lv25', 'arm_med_lv25', 'arm_light_lv25',
  'arm_heavy_lv30', 'arm_med_lv30', 'arm_light_lv30',
  'arm_heavy_lv35', 'arm_med_lv35', 'arm_light_lv35',
  'arm_heavy_lv40', 'arm_med_lv40', 'arm_light_lv40',
  'arm_heavy_lv45', 'arm_med_lv45', 'arm_light_lv45',
  'arm_heavy_lv50', 'arm_med_lv50', 'arm_light_lv50',
  // Lv. 20–50 High-Tier Helms, Boots & Accessories (5-level steps)
  ...HIGH_TIER_EXTRA_ARMOR_IDS,
  // Job-Tailored Armor Sets (Body Armor, Helms, Boots for all 10 Jobs, Lv. 1–50)
  ...JOB_ARMOR_SHOP_IDS,
  // Lv. 20–50 High-Tier Job Sub-Weapons (5-level steps)
  ...HIGH_TIER_SUB_WEAPON_IDS,
  // Tiered Adventure Bags (Lv. 1–50)
  ...BAG_SHOP_IDS,
];
