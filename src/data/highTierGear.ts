import { ItemTemplate } from '../types/game';

/**
 * High-Tier Gear Brackets (Lv. 20, 25, 30, 35, 40, 45, 50)
 * Completes the 5-level equipment progression ladder from Lv. 1 to Lv. 50.
 * Base templates carry 0 intrinsic CR/CD so CR & CD are strictly governed by the unified rarity gacha rules.
 */
export const HIGH_TIER_GEAR_TEMPLATES: Record<string, ItemTemplate> = {
  // ==================== LV. 20 BRACKET (GRADE 4) ====================
  wpn_sword_lv20: {
    id: 'wpn_sword_lv20', name: 'Templar Bastard Sword', category: 'weapon', spriteKey: 'icon_sword',
    description: 'Lv. 20 knightly greatsword tempered for veteran vanguard campaigns.', baseValue: 520,
    stackable: false, rarity: 'common', minLevel: 20, requiredSkillLevel: 4, weaponType: 'sword', range: 1, atk: 32, def: 4,
  },
  wpn_axe_lv20: {
    id: 'wpn_axe_lv20', name: 'Bloodiron Executioner', category: 'weapon', spriteKey: 'icon_axe',
    description: 'Lv. 20 heavy cleaver built to split armored juggernauts.', baseValue: 530,
    stackable: false, rarity: 'common', minLevel: 20, requiredSkillLevel: 4, weaponType: 'axe', range: 1, atk: 36,
  },
  wpn_bow_lv20: {
    id: 'wpn_bow_lv20', name: 'Falconbone Longbow', category: 'weapon', spriteKey: 'icon_bow',
    description: 'Lv. 20 laminated warbow prized by highland sharpshooters.', baseValue: 520,
    stackable: false, rarity: 'common', minLevel: 20, requiredSkillLevel: 4, weaponType: 'bow', range: 5, atk: 33,
  },
  wpn_dagger_lv20: {
    id: 'wpn_dagger_lv20', name: 'Nightsteel Stiletto', category: 'weapon', spriteKey: 'icon_dagger',
    description: 'Lv. 20 shadow-forged blade balanced for rapid lethal thrusts.', baseValue: 515,
    stackable: false, rarity: 'common', minLevel: 20, requiredSkillLevel: 4, weaponType: 'dagger', range: 1, atk: 33,
  },
  wpn_staff_lv20: {
    id: 'wpn_staff_lv20', name: 'Aetherweave Rod', category: 'weapon', spriteKey: 'icon_staff',
    description: 'Lv. 20 runic staff focusing leyline currents into potent spells.', baseValue: 525,
    stackable: false, rarity: 'common', minLevel: 20, requiredSkillLevel: 4, weaponType: 'staff', range: 4, atk: 8, mag: 35, maxMp: 35,
  },
  wpn_mace_lv20: {
    id: 'wpn_mace_lv20', name: 'Cathedral War Mace', category: 'weapon', spriteKey: 'icon_mace',
    description: 'Lv. 20 flanged holy mace amplifying smites and blessings.', baseValue: 520,
    stackable: false, rarity: 'common', minLevel: 20, requiredSkillLevel: 4, weaponType: 'mace', range: 1, atk: 22, mag: 26, def: 3,
  },
  wpn_hammer_lv20: {
    id: 'wpn_hammer_lv20', name: 'Forgeguard Maul', category: 'weapon', spriteKey: 'icon_hammer',
    description: 'Lv. 20 dwarf-riveted warhammer engineered to crush carapace.', baseValue: 530,
    stackable: false, rarity: 'common', minLevel: 20, requiredSkillLevel: 4, weaponType: 'hammer', range: 1, atk: 35, def: 4,
  },
  wpn_grimoire_lv20: {
    id: 'wpn_grimoire_lv20', name: 'Codex of Pale Ash', category: 'weapon', spriteKey: 'icon_grimoire',
    description: 'Lv. 20 grave-bound tome channeling potent hexes and soul drain.', baseValue: 525,
    stackable: false, rarity: 'common', minLevel: 20, requiredSkillLevel: 4, weaponType: 'grimoire', range: 4, atk: 7, mag: 36, maxMp: 30,
  },
  wpn_lute_lv20: {
    id: 'wpn_lute_lv20', name: 'Gilded War Cittern', category: 'weapon', spriteKey: 'icon_lute',
    description: 'Lv. 20 resonant battle lute empowering hymns across the battlefield.', baseValue: 515,
    stackable: false, rarity: 'common', minLevel: 20, requiredSkillLevel: 4, weaponType: 'lute', range: 3, atk: 20, mag: 28, maxMp: 28,
  },
  arm_heavy_lv20: {
    id: 'arm_heavy_lv20', name: 'Templar Cuirass', category: 'armor', spriteKey: 'icon_armor',
    description: 'Lv. 20 heavy steel breastplate built for frontline sieges.', baseValue: 480,
    stackable: false, rarity: 'common', minLevel: 20, requiredSkillLevel: 4, armorClass: 'heavy', def: 26, maxHp: 85,
  },
  arm_med_lv20: {
    id: 'arm_med_lv20', name: 'Wyvern-Hide Brigandine', category: 'armor', spriteKey: 'icon_armor',
    description: 'Lv. 20 supple riveted brigandine for swift skirmishers.', baseValue: 465,
    stackable: false, rarity: 'common', minLevel: 20, requiredSkillLevel: 4, armorClass: 'medium', def: 13, atk: 4, maxHp: 45,
  },
  arm_light_lv20: {
    id: 'arm_light_lv20', name: 'Leyline Vestments', category: 'armor', spriteKey: 'icon_armor',
    description: 'Lv. 20 enchanted mantle humming with arcane reserve.', baseValue: 465,
    stackable: false, rarity: 'common', minLevel: 20, requiredSkillLevel: 4, armorClass: 'light', def: 9, mag: 8, maxMp: 50,
  },

  // ==================== LV. 25 BRACKET (GRADE 5) ====================
  wpn_sword_lv25: {
    id: 'wpn_sword_lv25', name: 'Valdris Knight Greatsword', category: 'weapon', spriteKey: 'icon_sword',
    description: 'Lv. 25 royal steel greatsword carried by captains of the realm.', baseValue: 740,
    stackable: false, rarity: 'common', minLevel: 25, requiredSkillLevel: 5, weaponType: 'sword', range: 1, atk: 40, def: 5,
  },
  wpn_axe_lv25: {
    id: 'wpn_axe_lv25', name: 'Stormcleaver Great-Axe', category: 'weapon', spriteKey: 'icon_axe',
    description: 'Lv. 25 serrated highland waraxe weighted for thunderous blows.', baseValue: 755,
    stackable: false, rarity: 'common', minLevel: 25, requiredSkillLevel: 5, weaponType: 'axe', range: 1, atk: 45,
  },
  wpn_bow_lv25: {
    id: 'wpn_bow_lv25', name: 'Tempest Yew Greatbow', category: 'weapon', spriteKey: 'icon_bow',
    description: 'Lv. 25 storm-cured warbow firing piercing high-velocity arrows.', baseValue: 745,
    stackable: false, rarity: 'common', minLevel: 25, requiredSkillLevel: 5, weaponType: 'bow', range: 5, atk: 42,
  },
  wpn_dagger_lv25: {
    id: 'wpn_dagger_lv25', name: 'Viperfang Dirk', category: 'weapon', spriteKey: 'icon_dagger',
    description: 'Lv. 25 curved assassin blade forged for relentless multi-strikes.', baseValue: 740,
    stackable: false, rarity: 'common', minLevel: 25, requiredSkillLevel: 5, weaponType: 'dagger', range: 1, atk: 42,
  },
  wpn_staff_lv25: {
    id: 'wpn_staff_lv25', name: 'Glacial Prism Staff', category: 'weapon', spriteKey: 'icon_staff',
    description: 'Lv. 25 frost-crystal staff amplifying high-circle incantations.', baseValue: 750,
    stackable: false, rarity: 'common', minLevel: 25, requiredSkillLevel: 5, weaponType: 'staff', range: 4, atk: 10, mag: 44, maxMp: 45,
  },
  wpn_mace_lv25: {
    id: 'wpn_mace_lv25', name: 'Sunwarden Crozier', category: 'weapon', spriteKey: 'icon_mace',
    description: 'Lv. 25 golden battle-mace infused with dawnlight.', baseValue: 745,
    stackable: false, rarity: 'common', minLevel: 25, requiredSkillLevel: 5, weaponType: 'mace', range: 1, atk: 28, mag: 34, def: 4,
  },
  wpn_hammer_lv25: {
    id: 'wpn_hammer_lv25', name: 'Obsidian Anvil Hammer', category: 'weapon', spriteKey: 'icon_hammer',
    description: 'Lv. 25 volcanic forge-maul capable of sundering stone golems.', baseValue: 755,
    stackable: false, rarity: 'common', minLevel: 25, requiredSkillLevel: 5, weaponType: 'hammer', range: 1, atk: 44, def: 5,
  },
  wpn_grimoire_lv25: {
    id: 'wpn_grimoire_lv25', name: 'Grimoire of the Cryptlord', category: 'weapon', spriteKey: 'icon_grimoire',
    description: 'Lv. 25 iron-clasped necromantic ledger brimming with shadow.', baseValue: 750,
    stackable: false, rarity: 'common', minLevel: 25, requiredSkillLevel: 5, weaponType: 'grimoire', range: 4, atk: 9, mag: 45, maxMp: 40,
  },
  wpn_lute_lv25: {
    id: 'wpn_lute_lv25', name: 'Silverstring Bardic Harp', category: 'weapon', spriteKey: 'icon_lute',
    description: 'Lv. 25 silver-fretted war instrument projecting piercing ballads.', baseValue: 740,
    stackable: false, rarity: 'common', minLevel: 25, requiredSkillLevel: 5, weaponType: 'lute', range: 3, atk: 25, mag: 35, maxMp: 38,
  },
  arm_heavy_lv25: {
    id: 'arm_heavy_lv25', name: 'Citadel Full Plate', category: 'armor', spriteKey: 'icon_armor',
    description: 'Lv. 25 articulated fortress plate offering formidable protection.', baseValue: 690,
    stackable: false, rarity: 'common', minLevel: 25, requiredSkillLevel: 5, armorClass: 'heavy', def: 33, maxHp: 118,
  },
  arm_med_lv25: {
    id: 'arm_med_lv25', name: 'Shadowstalker Hauberk', category: 'armor', spriteKey: 'icon_armor',
    description: 'Lv. 25 reinforced scale-leather jerkin tailored for elite scouts.', baseValue: 675,
    stackable: false, rarity: 'common', minLevel: 25, requiredSkillLevel: 5, armorClass: 'medium', def: 17, atk: 6, maxHp: 65,
  },
  arm_light_lv25: {
    id: 'arm_light_lv25', name: 'Starwoven Archmage Robe', category: 'armor', spriteKey: 'icon_armor',
    description: 'Lv. 25 celestially threaded robe amplifying spellcasting potency.', baseValue: 675,
    stackable: false, rarity: 'common', minLevel: 25, requiredSkillLevel: 5, armorClass: 'light', def: 12, mag: 12, maxMp: 70,
  },

  // ==================== LV. 30 BRACKET (GRADE 6) ====================
  wpn_sword_lv30: {
    id: 'wpn_sword_lv30', name: 'Aegis Sovereign Blade', category: 'weapon', spriteKey: 'icon_sword',
    description: 'Lv. 30 mythril-edged broadsword forged for dungeon conquerors.', baseValue: 1040,
    stackable: false, rarity: 'common', minLevel: 30, requiredSkillLevel: 6, weaponType: 'sword', range: 1, atk: 49, def: 6,
  },
  wpn_axe_lv30: {
    id: 'wpn_axe_lv30', name: 'Behemoth Splitter', category: 'weapon', spriteKey: 'icon_axe',
    description: 'Lv. 30 colossal double-axe wrought from titan-vein iron.', baseValue: 1060,
    stackable: false, rarity: 'common', minLevel: 30, requiredSkillLevel: 6, weaponType: 'axe', range: 1, atk: 55,
  },
  wpn_bow_lv30: {
    id: 'wpn_bow_lv30', name: 'Dragonbone Recurve', category: 'weapon', spriteKey: 'icon_bow',
    description: 'Lv. 30 drake-sinew greatbow with blistering draw weight.', baseValue: 1050,
    stackable: false, rarity: 'common', minLevel: 30, requiredSkillLevel: 6, weaponType: 'bow', range: 5, atk: 51,
  },
  wpn_dagger_lv30: {
    id: 'wpn_dagger_lv30', name: 'Eclipse Kris', category: 'weapon', spriteKey: 'icon_dagger',
    description: 'Lv. 30 wave-bladed assassin kris humming with shadow steel.', baseValue: 1045,
    stackable: false, rarity: 'common', minLevel: 30, requiredSkillLevel: 6, weaponType: 'dagger', range: 1, atk: 51,
  },
  wpn_staff_lv30: {
    id: 'wpn_staff_lv30', name: 'Astral Spire Staff', category: 'weapon', spriteKey: 'icon_staff',
    description: 'Lv. 30 starlit scepter bending raw elemental storms.', baseValue: 1055,
    stackable: false, rarity: 'common', minLevel: 30, requiredSkillLevel: 6, weaponType: 'staff', range: 4, atk: 12, mag: 54, maxMp: 60,
  },
  wpn_mace_lv30: {
    id: 'wpn_mace_lv30', name: 'Archon Dawnmace', category: 'weapon', spriteKey: 'icon_mace',
    description: 'Lv. 30 consecrated war-mace radiating purifying aura.', baseValue: 1045,
    stackable: false, rarity: 'common', minLevel: 30, requiredSkillLevel: 6, weaponType: 'mace', range: 1, atk: 34, mag: 42, def: 5,
  },
  wpn_hammer_lv30: {
    id: 'wpn_hammer_lv30', name: 'Titanbreaker Sledge', category: 'weapon', spriteKey: 'icon_hammer',
    description: 'Lv. 30 masterwork battle-hammer forged in magma kilns.', baseValue: 1060,
    stackable: false, rarity: 'common', minLevel: 30, requiredSkillLevel: 6, weaponType: 'hammer', range: 1, atk: 54, def: 6,
  },
  wpn_grimoire_lv30: {
    id: 'wpn_grimoire_lv30', name: 'Tome of Black Suns', category: 'weapon', spriteKey: 'icon_grimoire',
    description: 'Lv. 30 forbidden obsidian folio commanding legions of bone.', baseValue: 1055,
    stackable: false, rarity: 'common', minLevel: 30, requiredSkillLevel: 6, weaponType: 'grimoire', range: 4, atk: 11, mag: 55, maxMp: 55,
  },
  wpn_lute_lv30: {
    id: 'wpn_lute_lv30', name: 'Grand Symphony Lute', category: 'weapon', spriteKey: 'icon_lute',
    description: 'Lv. 30 royal court lute etched with sonic amplification runes.', baseValue: 1040,
    stackable: false, rarity: 'common', minLevel: 30, requiredSkillLevel: 6, weaponType: 'lute', range: 3, atk: 31, mag: 44, maxMp: 50,
  },
  arm_heavy_lv30: {
    id: 'arm_heavy_lv30', name: 'Dreadnought Warplate', category: 'armor', spriteKey: 'icon_armor',
    description: 'Lv. 30 thick mythril-bound plate built to endure dragonfire.', baseValue: 980,
    stackable: false, rarity: 'common', minLevel: 30, requiredSkillLevel: 6, armorClass: 'heavy', def: 41, maxHp: 155,
  },
  arm_med_lv30: {
    id: 'arm_med_lv30', name: 'Stormrider Scale Coat', category: 'armor', spriteKey: 'icon_armor',
    description: 'Lv. 30 agile drake-scale coat balancing mobility and resilience.', baseValue: 960,
    stackable: false, rarity: 'common', minLevel: 30, requiredSkillLevel: 6, armorClass: 'medium', def: 22, atk: 9, maxHp: 90,
  },
  arm_light_lv30: {
    id: 'arm_light_lv30', name: 'Chronomancer Raiment', category: 'armor', spriteKey: 'icon_armor',
    description: 'Lv. 30 silk-of-starlight vestments amplifying arcane output.', baseValue: 960,
    stackable: false, rarity: 'common', minLevel: 30, requiredSkillLevel: 6, armorClass: 'light', def: 15, mag: 16, maxMp: 95,
  },

  // ==================== LV. 35 BRACKET (GRADE 7) ====================
  wpn_sword_lv35: {
    id: 'wpn_sword_lv35', name: 'Valdris Royal Claymore', category: 'weapon', spriteKey: 'icon_sword',
    description: 'Lv. 35 ceremonial yet devastating claymore of the High Guard.', baseValue: 1420,
    stackable: false, rarity: 'common', minLevel: 35, requiredSkillLevel: 7, weaponType: 'sword', range: 1, atk: 59, def: 7,
  },
  wpn_axe_lv35: {
    id: 'wpn_axe_lv35', name: 'Ruinbringer Halberd-Axe', category: 'weapon', spriteKey: 'icon_axe',
    description: 'Lv. 35 savage volcanic-steel axe feared by abyssal warlords.', baseValue: 1445,
    stackable: false, rarity: 'common', minLevel: 35, requiredSkillLevel: 7, weaponType: 'axe', range: 1, atk: 66,
  },
  wpn_bow_lv35: {
    id: 'wpn_bow_lv35', name: 'Starfall Composite Bow', category: 'weapon', spriteKey: 'icon_bow',
    description: 'Lv. 35 meteoric-ribbed greatbow loosing pinpoint barrages.', baseValue: 1435,
    stackable: false, rarity: 'common', minLevel: 35, requiredSkillLevel: 7, weaponType: 'bow', range: 5, atk: 62,
  },
  wpn_dagger_lv35: {
    id: 'wpn_dagger_lv35', name: 'Voidfang Twinblade', category: 'weapon', spriteKey: 'icon_dagger',
    description: 'Lv. 35 shadow-glass dagger honed to slice through wards.', baseValue: 1430,
    stackable: false, rarity: 'common', minLevel: 35, requiredSkillLevel: 7, weaponType: 'dagger', range: 1, atk: 62,
  },
  wpn_staff_lv35: {
    id: 'wpn_staff_lv35', name: 'Celestial Conduit Staff', category: 'weapon', spriteKey: 'icon_staff',
    description: 'Lv. 35 orb-crowned staff channeling cosmic spellcraft.', baseValue: 1440,
    stackable: false, rarity: 'common', minLevel: 35, requiredSkillLevel: 7, weaponType: 'staff', range: 4, atk: 14, mag: 65, maxMp: 80,
  },
  wpn_mace_lv35: {
    id: 'wpn_mace_lv35', name: 'Seraphim Greatmace', category: 'weapon', spriteKey: 'icon_mace',
    description: 'Lv. 35 radiant war-mace shattering undead and heresy alike.', baseValue: 1430,
    stackable: false, rarity: 'common', minLevel: 35, requiredSkillLevel: 7, weaponType: 'mace', range: 1, atk: 42, mag: 51, def: 6,
  },
  wpn_hammer_lv35: {
    id: 'wpn_hammer_lv35', name: 'Worldforger Warmaul', category: 'weapon', spriteKey: 'icon_hammer',
    description: 'Lv. 35 runic mithril maul that leaves shockwaves on impact.', baseValue: 1445,
    stackable: false, rarity: 'common', minLevel: 35, requiredSkillLevel: 7, weaponType: 'hammer', range: 1, atk: 65, def: 7,
  },
  wpn_grimoire_lv35: {
    id: 'wpn_grimoire_lv35', name: 'Necronomicon of Ash', category: 'weapon', spriteKey: 'icon_grimoire',
    description: 'Lv. 35 soul-bound grimoire crackling with abyssal death magic.', baseValue: 1440,
    stackable: false, rarity: 'common', minLevel: 35, requiredSkillLevel: 7, weaponType: 'grimoire', range: 4, atk: 13, mag: 66, maxMp: 75,
  },
  wpn_lute_lv35: {
    id: 'wpn_lute_lv35', name: 'Sovereign Requiem Lute', category: 'weapon', spriteKey: 'icon_lute',
    description: 'Lv. 35 mythic performance instrument whose chords shatter resolve.', baseValue: 1425,
    stackable: false, rarity: 'common', minLevel: 35, requiredSkillLevel: 7, weaponType: 'lute', range: 3, atk: 38, mag: 54, maxMp: 68,
  },
  arm_heavy_lv35: {
    id: 'arm_heavy_lv35', name: 'Dragonscale Bulwark Plate', category: 'armor', spriteKey: 'icon_armor',
    description: 'Lv. 35 forged dragon-plate guarding champions of Valdris.', baseValue: 1360,
    stackable: false, rarity: 'common', minLevel: 35, requiredSkillLevel: 7, armorClass: 'heavy', def: 50, maxHp: 200,
  },
  arm_med_lv35: {
    id: 'arm_med_lv35', name: 'Nightwing Hunter Coat', category: 'armor', spriteKey: 'icon_armor',
    description: 'Lv. 35 shadow-tanned wyrmhide coat for master skirmishers.', baseValue: 1340,
    stackable: false, rarity: 'common', minLevel: 35, requiredSkillLevel: 7, armorClass: 'medium', def: 27, atk: 12, maxHp: 120,
  },
  arm_light_lv35: {
    id: 'arm_light_lv35', name: 'Astral Sovereign Mantle', category: 'armor', spriteKey: 'icon_armor',
    description: 'Lv. 35 star-forged vestments surging with boundless mana.', baseValue: 1340,
    stackable: false, rarity: 'common', minLevel: 35, requiredSkillLevel: 7, armorClass: 'light', def: 19, mag: 21, maxMp: 125,
  },

  // ==================== LV. 40 BRACKET (GRADE 8 - TIER 2 CLASS GEAR) ====================
  wpn_sword_lv40: {
    id: 'wpn_sword_lv40', name: 'Sunforged Paladin Greatsword', category: 'weapon', spriteKey: 'icon_sword',
    description: 'Lv. 40 Tier-2 mastery greatsword blazing with royal sigils.', baseValue: 1950,
    stackable: false, rarity: 'common', minLevel: 40, requiredSkillLevel: 8, weaponType: 'sword', range: 1, atk: 70, def: 9,
  },
  wpn_axe_lv40: {
    id: 'wpn_axe_lv40', name: 'Cataclysm Bloodaxe', category: 'weapon', spriteKey: 'icon_axe',
    description: 'Lv. 40 Tier-2 waraxe wrought for unstoppable juggernauts.', baseValue: 1980,
    stackable: false, rarity: 'common', minLevel: 40, requiredSkillLevel: 8, weaponType: 'axe', range: 1, atk: 78,
  },
  wpn_bow_lv40: {
    id: 'wpn_bow_lv40', name: 'Aetherstorm Longbow', category: 'weapon', spriteKey: 'icon_bow',
    description: 'Lv. 40 Tier-2 warbow firing star-tipped arrows across the horizon.', baseValue: 1965,
    stackable: false, rarity: 'common', minLevel: 40, requiredSkillLevel: 8, weaponType: 'bow', range: 5, atk: 74,
  },
  wpn_dagger_lv40: {
    id: 'wpn_dagger_lv40', name: 'Phantom Monarch Blade', category: 'weapon', spriteKey: 'icon_dagger',
    description: 'Lv. 40 Tier-2 shadow-steel dagger designed for fatal ambushes.', baseValue: 1960,
    stackable: false, rarity: 'common', minLevel: 40, requiredSkillLevel: 8, weaponType: 'dagger', range: 1, atk: 74,
  },
  wpn_staff_lv40: {
    id: 'wpn_staff_lv40', name: 'Archmage Dominion Staff', category: 'weapon', spriteKey: 'icon_staff',
    description: 'Lv. 40 Tier-2 elemental rod crowning masters of the arcane.', baseValue: 1975,
    stackable: false, rarity: 'common', minLevel: 40, requiredSkillLevel: 8, weaponType: 'staff', range: 4, atk: 16, mag: 78, maxMp: 105,
  },
  wpn_mace_lv40: {
    id: 'wpn_mace_lv40', name: 'Valkyrie Sanctum Mace', category: 'weapon', spriteKey: 'icon_mace',
    description: 'Lv. 40 Tier-2 sacred scepter uniting healing grace and wrath.', baseValue: 1965,
    stackable: false, rarity: 'common', minLevel: 40, requiredSkillLevel: 8, weaponType: 'mace', range: 1, atk: 50, mag: 62, def: 8,
  },
  wpn_hammer_lv40: {
    id: 'wpn_hammer_lv40', name: 'Colossus Rune-Hammer', category: 'weapon', spriteKey: 'icon_hammer',
    description: 'Lv. 40 Tier-2 masterwork smithing maul trembling with runic fire.', baseValue: 1980,
    stackable: false, rarity: 'common', minLevel: 40, requiredSkillLevel: 8, weaponType: 'hammer', range: 1, atk: 77, def: 9,
  },
  wpn_grimoire_lv40: {
    id: 'wpn_grimoire_lv40', name: 'Lichking Sovereign Codex', category: 'weapon', spriteKey: 'icon_grimoire',
    description: 'Lv. 40 Tier-2 dread tome echoing with ancient death oaths.', baseValue: 1975,
    stackable: false, rarity: 'common', minLevel: 40, requiredSkillLevel: 8, weaponType: 'grimoire', range: 4, atk: 15, mag: 79, maxMp: 95,
  },
  wpn_lute_lv40: {
    id: 'wpn_lute_lv40', name: 'Celestial Ballad Lute', category: 'weapon', spriteKey: 'icon_lute',
    description: 'Lv. 40 Tier-2 masterwork lute resonant enough to turn tides of war.', baseValue: 1955,
    stackable: false, rarity: 'common', minLevel: 40, requiredSkillLevel: 8, weaponType: 'lute', range: 3, atk: 46, mag: 65, maxMp: 88,
  },
  arm_heavy_lv40: {
    id: 'arm_heavy_lv40', name: 'Valdris Champion Aegis', category: 'armor', spriteKey: 'icon_armor',
    description: 'Lv. 40 Tier-2 bastion plate forged for realm legends.', baseValue: 1860,
    stackable: false, rarity: 'common', minLevel: 40, requiredSkillLevel: 8, armorClass: 'heavy', def: 60, maxHp: 255,
  },
  arm_med_lv40: {
    id: 'arm_med_lv40', name: 'Sovereign Shadow Brigandine', category: 'armor', spriteKey: 'icon_armor',
    description: 'Lv. 40 Tier-2 midnight-scale brigandine for elite predators.', baseValue: 1835,
    stackable: false, rarity: 'common', minLevel: 40, requiredSkillLevel: 8, armorClass: 'medium', def: 33, atk: 15, maxHp: 155,
  },
  arm_light_lv40: {
    id: 'arm_light_lv40', name: 'Empyrean High-Vestments', category: 'armor', spriteKey: 'icon_armor',
    description: 'Lv. 40 Tier-2 celestial robes radiating overwhelming mana.', baseValue: 1835,
    stackable: false, rarity: 'common', minLevel: 40, requiredSkillLevel: 8, armorClass: 'light', def: 24, mag: 27, maxMp: 160,
  },

  // ==================== LV. 45 BRACKET (GRADE 9) ====================
  wpn_sword_lv45: {
    id: 'wpn_sword_lv45', name: 'Dragonsbane Excalibur', category: 'weapon', spriteKey: 'icon_sword',
    description: 'Lv. 45 mythic silver-gold greatsword quenched in drake blood.', baseValue: 2650,
    stackable: false, rarity: 'common', minLevel: 45, requiredSkillLevel: 9, weaponType: 'sword', range: 1, atk: 83, def: 11,
  },
  wpn_axe_lv45: {
    id: 'wpn_axe_lv45', name: 'Worldrend Great-Axe', category: 'weapon', spriteKey: 'icon_axe',
    description: 'Lv. 45 abyss-forged waraxe built to cleave elder titans.', baseValue: 2690,
    stackable: false, rarity: 'common', minLevel: 45, requiredSkillLevel: 9, weaponType: 'axe', range: 1, atk: 92,
  },
  wpn_bow_lv45: {
    id: 'wpn_bow_lv45', name: 'Celestial Phoenix Bow', category: 'weapon', spriteKey: 'icon_bow',
    description: 'Lv. 45 flame-feathered greatbow piercing the thickest armor.', baseValue: 2670,
    stackable: false, rarity: 'common', minLevel: 45, requiredSkillLevel: 9, weaponType: 'bow', range: 5, atk: 87,
  },
  wpn_dagger_lv45: {
    id: 'wpn_dagger_lv45', name: 'Nightfall Sovereign Fang', category: 'weapon', spriteKey: 'icon_dagger',
    description: 'Lv. 45 void-crystal assassin blade forged in eternal dusk.', baseValue: 2665,
    stackable: false, rarity: 'common', minLevel: 45, requiredSkillLevel: 9, weaponType: 'dagger', range: 1, atk: 87,
  },
  wpn_staff_lv45: {
    id: 'wpn_staff_lv45', name: 'Voidstar Grand Staff', category: 'weapon', spriteKey: 'icon_staff',
    description: 'Lv. 45 astral core scepter commanding cataclysmic arcana.', baseValue: 2680,
    stackable: false, rarity: 'common', minLevel: 45, requiredSkillLevel: 9, weaponType: 'staff', range: 4, atk: 19, mag: 92, maxMp: 135,
  },
  wpn_mace_lv45: {
    id: 'wpn_mace_lv45', name: 'Dawnbringer Relic Mace', category: 'weapon', spriteKey: 'icon_mace',
    description: 'Lv. 45 relic battle-mace burning with immortal radiance.', baseValue: 2670,
    stackable: false, rarity: 'common', minLevel: 45, requiredSkillLevel: 9, weaponType: 'mace', range: 1, atk: 60, mag: 74, def: 10,
  },
  wpn_hammer_lv45: {
    id: 'wpn_hammer_lv45', name: 'Starforge Titan Maul', category: 'weapon', spriteKey: 'icon_hammer',
    description: 'Lv. 45 meteor-iron hammer capable of cracking fortress walls.', baseValue: 2690,
    stackable: false, rarity: 'common', minLevel: 45, requiredSkillLevel: 9, weaponType: 'hammer', range: 1, atk: 91, def: 11,
  },
  wpn_grimoire_lv45: {
    id: 'wpn_grimoire_lv45', name: 'Abyssal Eclipse Grimoire', category: 'weapon', spriteKey: 'icon_grimoire',
    description: 'Lv. 45 primeval death-tome sealed with void chains.', baseValue: 2680,
    stackable: false, rarity: 'common', minLevel: 45, requiredSkillLevel: 9, weaponType: 'grimoire', range: 4, atk: 18, mag: 94, maxMp: 125,
  },
  wpn_lute_lv45: {
    id: 'wpn_lute_lv45', name: 'Astral Overture Lute', category: 'weapon', spriteKey: 'icon_lute',
    description: 'Lv. 45 legendary starwood instrument inspiring heroic miracles.', baseValue: 2660,
    stackable: false, rarity: 'common', minLevel: 45, requiredSkillLevel: 9, weaponType: 'lute', range: 3, atk: 55, mag: 77, maxMp: 115,
  },
  arm_heavy_lv45: {
    id: 'arm_heavy_lv45', name: 'Immortal Bastion Plate', category: 'armor', spriteKey: 'icon_armor',
    description: 'Lv. 45 adamantine fortress plate impervious to lesser steel.', baseValue: 2540,
    stackable: false, rarity: 'common', minLevel: 45, requiredSkillLevel: 9, armorClass: 'heavy', def: 70, maxHp: 320,
  },
  arm_med_lv45: {
    id: 'arm_med_lv45', name: 'Voidwalker Scale Raiment', category: 'armor', spriteKey: 'icon_armor',
    description: 'Lv. 45 abyssal dragon-hide vestment for master vanguard scouts.', baseValue: 2510,
    stackable: false, rarity: 'common', minLevel: 45, requiredSkillLevel: 9, armorClass: 'medium', def: 39, atk: 19, maxHp: 195,
  },
  arm_light_lv45: {
    id: 'arm_light_lv45', name: 'Starborne Arch-Vestments', category: 'armor', spriteKey: 'icon_armor',
    description: 'Lv. 45 celestial silk armor pulsing with infinite mana currents.', baseValue: 2510,
    stackable: false, rarity: 'common', minLevel: 45, requiredSkillLevel: 9, armorClass: 'light', def: 29, mag: 34, maxMp: 205,
  },

  // ==================== LV. 50 BRACKET (GRADE 10 - PINNACLE GEAR) ====================
  wpn_sword_lv50: {
    id: 'wpn_sword_lv50', name: 'Valdris Eternal Greatsword', category: 'weapon', spriteKey: 'icon_sword',
    description: 'Lv. 50 Grade-10 pinnacle blade forged to slay Void Sovereigns.', baseValue: 3600,
    stackable: false, rarity: 'common', minLevel: 50, requiredSkillLevel: 10, weaponType: 'sword', range: 1, atk: 98, def: 14,
  },
  wpn_axe_lv50: {
    id: 'wpn_axe_lv50', name: 'Godslayer Titan Axe', category: 'weapon', spriteKey: 'icon_axe',
    description: 'Lv. 50 Grade-10 pinnacle waraxe resonating with seismic fury.', baseValue: 3650,
    stackable: false, rarity: 'common', minLevel: 50, requiredSkillLevel: 10, weaponType: 'axe', range: 1, atk: 108,
  },
  wpn_bow_lv50: {
    id: 'wpn_bow_lv50', name: 'Astraea Zenith Greatbow', category: 'weapon', spriteKey: 'icon_bow',
    description: 'Lv. 50 Grade-10 pinnacle longbow woven from starlight sinew.', baseValue: 3620,
    stackable: false, rarity: 'common', minLevel: 50, requiredSkillLevel: 10, weaponType: 'bow', range: 5, atk: 103,
  },
  wpn_dagger_lv50: {
    id: 'wpn_dagger_lv50', name: 'Oblivion Sovereign Edge', category: 'weapon', spriteKey: 'icon_dagger',
    description: 'Lv. 50 Grade-10 pinnacle shadow-blade of the unseen crown.', baseValue: 3620,
    stackable: false, rarity: 'common', minLevel: 50, requiredSkillLevel: 10, weaponType: 'dagger', range: 1, atk: 103,
  },
  wpn_staff_lv50: {
    id: 'wpn_staff_lv50', name: 'Genesis Astral Scepter', category: 'weapon', spriteKey: 'icon_staff',
    description: 'Lv. 50 Grade-10 pinnacle arcane focus bending reality itself.', baseValue: 3640,
    stackable: false, rarity: 'common', minLevel: 50, requiredSkillLevel: 10, weaponType: 'staff', range: 4, atk: 22, mag: 108, maxMp: 175,
  },
  wpn_mace_lv50: {
    id: 'wpn_mace_lv50', name: 'Sol Invictus Greatmace', category: 'weapon', spriteKey: 'icon_mace',
    description: 'Lv. 50 Grade-10 pinnacle sanctuary mace of golden judgement.', baseValue: 3625,
    stackable: false, rarity: 'common', minLevel: 50, requiredSkillLevel: 10, weaponType: 'mace', range: 1, atk: 72, mag: 88, def: 13,
  },
  wpn_hammer_lv50: {
    id: 'wpn_hammer_lv50', name: 'Aeternum World-Anvil Maul', category: 'weapon', spriteKey: 'icon_hammer',
    description: 'Lv. 50 Grade-10 pinnacle warhammer forged at the heart of a star.', baseValue: 3650,
    stackable: false, rarity: 'common', minLevel: 50, requiredSkillLevel: 10, weaponType: 'hammer', range: 1, atk: 106, def: 14,
  },
  wpn_grimoire_lv50: {
    id: 'wpn_grimoire_lv50', name: 'Codex of Eternal Night', category: 'weapon', spriteKey: 'icon_grimoire',
    description: 'Lv. 50 Grade-10 pinnacle death-grimoire commanding the abyss.', baseValue: 3640,
    stackable: false, rarity: 'common', minLevel: 50, requiredSkillLevel: 10, weaponType: 'grimoire', range: 4, atk: 20, mag: 110, maxMp: 165,
  },
  wpn_lute_lv50: {
    id: 'wpn_lute_lv50', name: 'Harmony of Valdris Lute', category: 'weapon', spriteKey: 'icon_lute',
    description: 'Lv. 50 Grade-10 pinnacle bardic relic sung across realms.', baseValue: 3610,
    stackable: false, rarity: 'common', minLevel: 50, requiredSkillLevel: 10, weaponType: 'lute', range: 3, atk: 66, mag: 92, maxMp: 150,
  },
  arm_heavy_lv50: {
    id: 'arm_heavy_lv50', name: 'Sovereign Aeternum Plate', category: 'armor', spriteKey: 'icon_armor',
    description: 'Lv. 50 Grade-10 pinnacle fortress plate of Valdris legends.', baseValue: 3480,
    stackable: false, rarity: 'common', minLevel: 50, requiredSkillLevel: 10, armorClass: 'heavy', def: 82, maxHp: 400,
  },
  arm_med_lv50: {
    id: 'arm_med_lv50', name: 'Apex Wyrmlord Brigandine', category: 'armor', spriteKey: 'icon_armor',
    description: 'Lv. 50 Grade-10 pinnacle dragonscale armor for peerless strikers.', baseValue: 3440,
    stackable: false, rarity: 'common', minLevel: 50, requiredSkillLevel: 10, armorClass: 'medium', def: 47, atk: 24, maxHp: 245,
  },
  arm_light_lv50: {
    id: 'arm_light_lv50', name: 'Omniscient Astral Regalia', category: 'armor', spriteKey: 'icon_armor',
    description: 'Lv. 50 Grade-10 pinnacle arcane mantle of absolute mastery.', baseValue: 3440,
    stackable: false, rarity: 'common', minLevel: 50, requiredSkillLevel: 10, armorClass: 'light', def: 35, mag: 42, maxMp: 260,
  },
};

// ============================================================================
// PROGRAMMATIC LV. 20–50 HELMS, BOOTS, ACCESSORIES & JOB SUB-WEAPONS (5-LV STEPS)
// Ensures every equipment slot progresses uniformly: 1, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50
// ============================================================================
const HIGH_BRACKETS = [
  { lv: 20, skillLv: 4, tierName: 'Templar',     mult: 1.0,  priceBase: 360 },
  { lv: 25, skillLv: 5, tierName: 'Citadel',     mult: 1.32, priceBase: 520 },
  { lv: 30, skillLv: 6, tierName: 'Mithril',     mult: 1.70, priceBase: 740 },
  { lv: 35, skillLv: 7, tierName: 'Dragonscale', mult: 2.12, priceBase: 1020 },
  { lv: 40, skillLv: 8, tierName: 'Sovereign',   mult: 2.60, priceBase: 1400 },
  { lv: 45, skillLv: 9, tierName: 'Immortal',    mult: 3.15, priceBase: 1900 },
  { lv: 50, skillLv: 10, tierName: 'Aeternum',   mult: 3.80, priceBase: 2600 },
] as const;

export const HIGH_TIER_EXTRA_ARMOR_IDS: string[] = [];
export const HIGH_TIER_SUB_WEAPON_IDS: string[] = [];

const GENERATED_EXTRA_GEAR: Record<string, ItemTemplate> = {};

for (const b of HIGH_BRACKETS) {
  // --- HELMS (Heavy / Medium / Light) ---
  const helmHeavyId = `helm_heavy_lv${b.lv}`;
  GENERATED_EXTRA_GEAR[helmHeavyId] = {
    id: helmHeavyId,
    name: `${b.tierName} Bastion Greathelm`,
    category: 'helm',
    spriteKey: 'icon_helm',
    description: `Lv. ${b.lv} heavy warhelm reinforcing frontline vitality and defense.`,
    baseValue: Math.round(b.priceBase * 1.04),
    stackable: false,
    rarity: 'common',
    minLevel: b.lv,
    requiredSkillLevel: b.skillLv,
    armorClass: 'heavy',
    def: Math.round(13 * b.mult),
    maxHp: Math.round(48 * b.mult),
  };

  const helmMedId = `helm_med_lv${b.lv}`;
  GENERATED_EXTRA_GEAR[helmMedId] = {
    id: helmMedId,
    name: `${b.tierName} Stalker Visor`,
    category: 'helm',
    spriteKey: 'icon_helm',
    description: `Lv. ${b.lv} nimble medium helm sharpening strikes and survivability.`,
    baseValue: Math.round(b.priceBase * 1.0),
    stackable: false,
    rarity: 'common',
    minLevel: b.lv,
    requiredSkillLevel: b.skillLv,
    armorClass: 'medium',
    def: Math.round(10 * b.mult),
    atk: Math.round(5 * b.mult),
    maxHp: Math.round(32 * b.mult),
  };

  const helmLightId = `helm_light_lv${b.lv}`;
  GENERATED_EXTRA_GEAR[helmLightId] = {
    id: helmLightId,
    name: `${b.tierName} Arcane Diadem`,
    category: 'helm',
    spriteKey: 'icon_helm',
    description: `Lv. ${b.lv} enchanted circlet amplifying spell potency and MP reserves.`,
    baseValue: Math.round(b.priceBase * 1.0),
    stackable: false,
    rarity: 'common',
    minLevel: b.lv,
    requiredSkillLevel: b.skillLv,
    armorClass: 'light',
    def: Math.round(7 * b.mult),
    mag: Math.round(9 * b.mult),
    maxMp: Math.round(34 * b.mult),
  };

  // --- BOOTS (Heavy / Medium / Light) ---
  const bootsHeavyId = `boots_heavy_lv${b.lv}`;
  GENERATED_EXTRA_GEAR[bootsHeavyId] = {
    id: bootsHeavyId,
    name: `${b.tierName} Fortress Greaves`,
    category: 'boots',
    spriteKey: 'icon_boots',
    description: `Lv. ${b.lv} armored heavy greaves anchoring frontline defenders.`,
    baseValue: Math.round(b.priceBase * 1.02),
    stackable: false,
    rarity: 'common',
    minLevel: b.lv,
    requiredSkillLevel: b.skillLv,
    armorClass: 'heavy',
    def: Math.round(12 * b.mult),
    maxHp: Math.round(44 * b.mult),
  };

  const bootsMedId = `boots_med_lv${b.lv}`;
  GENERATED_EXTRA_GEAR[bootsMedId] = {
    id: bootsMedId,
    name: `${b.tierName} Windstride Boots`,
    category: 'boots',
    spriteKey: 'icon_boots',
    description: `Lv. ${b.lv} supple combat boots built for aggressive skirmishers.`,
    baseValue: Math.round(b.priceBase * 0.98),
    stackable: false,
    rarity: 'common',
    minLevel: b.lv,
    requiredSkillLevel: b.skillLv,
    armorClass: 'medium',
    def: Math.round(9 * b.mult),
    atk: Math.round(5 * b.mult),
    maxHp: Math.round(28 * b.mult),
  };

  const bootsLightId = `boots_light_lv${b.lv}`;
  GENERATED_EXTRA_GEAR[bootsLightId] = {
    id: bootsLightId,
    name: `${b.tierName} Leystep Sandals`,
    category: 'boots',
    spriteKey: 'icon_boots',
    description: `Lv. ${b.lv} mana-threaded footwear sustaining long spell volleys.`,
    baseValue: Math.round(b.priceBase * 0.98),
    stackable: false,
    rarity: 'common',
    minLevel: b.lv,
    requiredSkillLevel: b.skillLv,
    armorClass: 'light',
    def: Math.round(6 * b.mult),
    mag: Math.round(8 * b.mult),
    maxMp: Math.round(32 * b.mult),
  };

  // --- ACCESSORIES (Universal Offensive & Bulwark) ---
  const accOffId = `acc_war_signet_lv${b.lv}`;
  GENERATED_EXTRA_GEAR[accOffId] = {
    id: accOffId,
    name: `${b.tierName} War Signet`,
    category: 'accessory',
    spriteKey: 'icon_ring',
    description: `Lv. ${b.lv} universal offensive signet boosting physical & arcane might.`,
    baseValue: Math.round(b.priceBase * 1.1),
    stackable: false,
    rarity: 'common',
    minLevel: b.lv,
    requiredSkillLevel: b.skillLv,
    armorClass: 'all',
    atk: Math.round(9 * b.mult),
    mag: Math.round(9 * b.mult),
    maxMp: Math.round(20 * b.mult),
  };

  const accDefId = `acc_aegis_talisman_lv${b.lv}`;
  GENERATED_EXTRA_GEAR[accDefId] = {
    id: accDefId,
    name: `${b.tierName} Aegis Talisman`,
    category: 'accessory',
    spriteKey: 'icon_ring',
    description: `Lv. ${b.lv} universal defensive talisman fortifying DEF and Max HP.`,
    baseValue: Math.round(b.priceBase * 1.1),
    stackable: false,
    rarity: 'common',
    minLevel: b.lv,
    requiredSkillLevel: b.skillLv,
    armorClass: 'all',
    def: Math.round(10 * b.mult),
    maxHp: Math.round(52 * b.mult),
    atk: Math.round(4 * b.mult),
    mag: Math.round(4 * b.mult),
  };

  HIGH_TIER_EXTRA_ARMOR_IDS.push(
    helmHeavyId,
    helmMedId,
    helmLightId,
    bootsHeavyId,
    bootsMedId,
    bootsLightId,
    accOffId,
    accDefId
  );
}

// High-tier Lv. 10–50 Sub-Weapons for ALL 3 archetypes per Job are now unified in src/data/subWeapons.ts
Object.assign(HIGH_TIER_GEAR_TEMPLATES, GENERATED_EXTRA_GEAR);

