import { MonsterTemplate } from '../types/game';

// Balanced strictly by Map Level Tier:
// Tier 1: Whispering Meadows (Lv 1-3, Mini-Boss Lv 4)
// Tier 2: Shadowed Woods & Silver Mist Valley (Lv 4-7, Elite Boss Lv 7)
// Tier 3: Ancient Ruins F1-F3 (Lv 8-14, Boss Lv 11)
// Tier 4: Cursed Mire & Northern Frostlands (Lv 12-15, Boss Lv 15)
// Tier 5: Ignis Volcanic Cavern F1-F2 (Lv 16-20, Zone Boss Lv 20)

export const MONSTER_TEMPLATES: Record<string, MonsterTemplate> = {
  // === TIER 1: Whispering Meadows (Lv 1-3) ===
  slime_green: {
    id: 'slime_green', name: 'Meadow Slime', spriteKey: 'mob_slime', level: 1, tier: 'normal', ai: 'melee',
    maxHp: 38, atk: 12, mag: 0, def: 2, agi: 4, range: 1, expReward: 26, jobExpReward: 18, goldMin: 6, goldMax: 12,
    drops: [
      { itemId: 'mat_slime_gel', chance: 0.45 },
      { itemId: 'pot_hp_small', chance: 0.12 },
      { itemId: 'boots_traveler', chance: 0.05 },
    ],
  },
  wild_wolf: {
    id: 'wild_wolf', name: 'Wild Timber Wolf', spriteKey: 'mob_wolf', level: 2, tier: 'normal', ai: 'melee',
    maxHp: 54, atk: 17, mag: 0, def: 4, agi: 8, range: 1, expReward: 38, jobExpReward: 26, goldMin: 9, goldMax: 16,
    statusOnHit: { type: 'bleed', chance: 0.24, turns: 2, power: 5 },
    drops: [
      { itemId: 'mat_raw_meat', chance: 0.55 },
      { itemId: 'mat_hide', chance: 0.58 },
      { itemId: 'arm_leather', chance: 0.06 },
      { itemId: 'util_lockpick', chance: 0.1 },
    ],
  },
  goblin_scout: {
    id: 'goblin_scout', name: 'Goblin Scout', spriteKey: 'mob_goblin', level: 3, tier: 'normal', ai: 'melee',
    maxHp: 68, atk: 20, mag: 0, def: 5, agi: 9, range: 1, expReward: 50, jobExpReward: 35, goldMin: 14, goldMax: 24,
    drops: [
      { itemId: 'mat_wood_plank', chance: 0.45 },
      { itemId: 'mat_iron_ore', chance: 0.28 },
      { itemId: 'food_bread', chance: 0.18 },
      { itemId: 'key_bronze', chance: 0.1 },
      { itemId: 'helm_iron', chance: 0.07 },
      { itemId: 'util_lockpick', chance: 0.16 },
    ],
  },
  slime_king: {
    id: 'slime_king', name: 'King Slime of the Glade', spriteKey: 'mob_slime_king', level: 4, tier: 'boss', ai: 'boss',
    maxHp: 165, atk: 25, mag: 18, def: 7, agi: 7, range: 2, expReward: 160, jobExpReward: 120, goldMin: 75, goldMax: 115,
    statusOnHit: { type: 'slow', chance: 0.4, turns: 2, power: 1 },
    drops: [
      { itemId: 'mat_mana_crystal', chance: 0.75 },
      { itemId: 'key_silver', chance: 0.65 },
      { itemId: 'acc_ring_luck', chance: 0.22 },
      { itemId: 'pot_hp_med', chance: 0.6 },
    ],
  },

  // === TIER 2: Shadowed Woods (Lv 4-7) ===
  forest_bandit: {
    id: 'forest_bandit', name: 'Woodland Bandit', spriteKey: 'mob_bandit', level: 4, tier: 'normal', ai: 'melee',
    maxHp: 94, atk: 25, mag: 0, def: 8, agi: 10, range: 1, expReward: 72, jobExpReward: 52, goldMin: 22, goldMax: 38,
    drops: [
      { itemId: 'mat_hide', chance: 0.36 },
      { itemId: 'mat_iron_ore', chance: 0.32 },
      { itemId: 'util_lockpick', chance: 0.22 },
      { itemId: 'key_bronze', chance: 0.14 },
      { itemId: 'arm_iron_guard', chance: 0.06 },
      { itemId: 'food_ration', chance: 0.14 },
    ],
  },
  bandit_archer: {
    id: 'bandit_archer', name: 'Bandit Marksman', spriteKey: 'mob_bandit_archer', level: 5, tier: 'normal', ai: 'ranged',
    maxHp: 88, atk: 29, mag: 0, def: 7, agi: 12, range: 4, expReward: 86, jobExpReward: 64, goldMin: 26, goldMax: 44,
    drops: [
      { itemId: 'mat_wood_plank', chance: 0.5 },
      { itemId: 'wpn_bow_elven', chance: 0.05 },
      { itemId: 'pot_hp_med', chance: 0.18 },
      { itemId: 'key_bronze', chance: 0.12 },
    ],
  },
  giant_spider: {
    id: 'giant_spider', name: 'Shadow Weaver Spider', spriteKey: 'mob_spider', level: 6, tier: 'normal', ai: 'melee',
    maxHp: 120, atk: 31, mag: 15, def: 10, agi: 13, range: 1, expReward: 98, jobExpReward: 72, goldMin: 24, goldMax: 42,
    statusOnHit: { type: 'poison', chance: 0.4, turns: 3, power: 8 },
    drops: [
      { itemId: 'mat_hide', chance: 0.48 },
      { itemId: 'pot_antidote', chance: 0.24 },
      { itemId: 'mat_herb', chance: 0.35 },
      { itemId: 'arm_chainmail', chance: 0.06 },
    ],
  },
  bandit_chief: {
    id: 'bandit_chief', name: 'Bandit Chief Varg', spriteKey: 'mob_bandit', level: 7, tier: 'elite', ai: 'boss',
    maxHp: 265, atk: 42, mag: 0, def: 14, agi: 14, range: 2, expReward: 240, jobExpReward: 180, goldMin: 120, goldMax: 180,
    statusOnHit: { type: 'bleed', chance: 0.4, turns: 3, power: 9 },
    drops: [
      { itemId: 'key_silver', chance: 0.7 },
      { itemId: 'key_gold', chance: 0.18 },
      { itemId: 'wpn_sword_silver', chance: 0.16 },
      { itemId: 'boots_steel', chance: 0.18 },
    ],
  },

  // === TIER 3: Ancient Ruins (Lv 8-11) ===
  skeleton_warrior: {
    id: 'skeleton_warrior', name: 'Skeleton Footman', spriteKey: 'mob_skeleton', level: 8, tier: 'normal', ai: 'melee',
    maxHp: 170, atk: 43, mag: 0, def: 15, agi: 11, range: 1, expReward: 135, jobExpReward: 100, goldMin: 36, goldMax: 60,
    isUndead: true,
    drops: [
      { itemId: 'mat_bone_shard', chance: 0.45 },
      { itemId: 'key_silver', chance: 0.11 },
      { itemId: 'helm_steel_heavy', chance: 0.05 },
    ],
  },
  ancient_lich: {
    id: 'ancient_lich', name: 'Ancient Crypt Lich', spriteKey: 'mob_lich', level: 9, tier: 'normal', ai: 'caster',
    maxHp: 156, atk: 20, mag: 50, def: 13, agi: 12, range: 4, expReward: 165, jobExpReward: 125, goldMin: 48, goldMax: 80,
    isUndead: true,
    statusOnHit: { type: 'curse', chance: 0.35, turns: 3, power: 11 },
    drops: [
      { itemId: 'mat_mana_crystal', chance: 0.55 },
      { itemId: 'pot_mp_small', chance: 0.35 },
      { itemId: 'arm_robe_mystic', chance: 0.06 },
      { itemId: 'mat_bone_shard', chance: 0.48 },
    ],
  },
  stone_guardian: {
    id: 'stone_guardian', name: 'Ancient Stone Guardian', spriteKey: 'mob_golem', level: 10, tier: 'elite', ai: 'melee',
    maxHp: 275, atk: 54, mag: 0, def: 24, agi: 7, range: 1, expReward: 210, jobExpReward: 155, goldMin: 60, goldMax: 105,
    statusOnHit: { type: 'stun', chance: 0.22, turns: 1, power: 1 },
    drops: [
      { itemId: 'mat_iron_ore', chance: 0.55 },
      { itemId: 'boots_wind', chance: 0.1 },
      { itemId: 'key_silver', chance: 0.22 },
    ],
  },
  cursed_knight_boss: {
    id: 'cursed_knight_boss', name: 'Cursed Knight Aldric', spriteKey: 'mob_cursed_knight', level: 11, tier: 'boss', ai: 'boss',
    maxHp: 480, atk: 64, mag: 36, def: 23, agi: 13, range: 2, expReward: 460, jobExpReward: 340, goldMin: 210, goldMax: 310,
    isUndead: true,
    statusOnHit: { type: 'curse', chance: 0.4, turns: 3, power: 12 },
    drops: [
      { itemId: 'key_ancient', chance: 0.9 },
      { itemId: 'arm_plate_royal', chance: 0.18 },
      { itemId: 'wpn_staff_arcane', chance: 0.15 },
    ],
  },

  // === TIER 4: Cursed Mire (Lv 12-15) ===
  swamp_ghoul: {
    id: 'swamp_ghoul', name: 'Mire Ghoul', spriteKey: 'mob_ghoul', level: 12, tier: 'normal', ai: 'melee',
    maxHp: 265, atk: 60, mag: 20, def: 20, agi: 13, range: 1, expReward: 225, jobExpReward: 165, goldMin: 55, goldMax: 92,
    isUndead: true,
    statusOnHit: { type: 'poison', chance: 0.45, turns: 3, power: 13 },
    drops: [
      { itemId: 'mat_swamp_shroom', chance: 0.38 },
      { itemId: 'pot_antidote', chance: 0.22 },
      { itemId: 'wpn_dagger_viper', chance: 0.04 },
    ],
  },
  swamp_witch: {
    id: 'swamp_witch', name: 'Bog Hag', spriteKey: 'mob_swamp_witch', level: 13, tier: 'normal', ai: 'caster',
    maxHp: 248, atk: 24, mag: 68, def: 18, agi: 14, range: 4, expReward: 270, jobExpReward: 200, goldMin: 70, goldMax: 115,
    statusOnHit: { type: 'poison', chance: 0.5, turns: 4, power: 15 },
    drops: [
      { itemId: 'mat_swamp_shroom', chance: 0.5 },
      { itemId: 'mat_mana_crystal', chance: 0.5 },
      { itemId: 'wpn_grimoire_abyss', chance: 0.06 },
      { itemId: 'key_gold', chance: 0.14 },
    ],
  },
  mire_queen: {
    id: 'mire_queen', name: 'Mire Queen Morveth', spriteKey: 'mob_swamp_witch', level: 15, tier: 'boss', ai: 'boss',
    maxHp: 640, atk: 54, mag: 80, def: 25, agi: 15, range: 4, expReward: 620, jobExpReward: 460, goldMin: 300, goldMax: 440,
    statusOnHit: { type: 'poison', chance: 0.6, turns: 4, power: 18 },
    drops: [
      { itemId: 'key_ancient', chance: 0.85 },
      { itemId: 'pot_full_elixir', chance: 0.5 },
      { itemId: 'helm_crown_sage', chance: 0.28 },
    ],
  },

  // === TIER 5: Ignis Volcanic Cavern (Lv 16-20) ===
  fire_salamander: {
    id: 'fire_salamander', name: 'Ember Salamander', spriteKey: 'mob_salamander', level: 16, tier: 'normal', ai: 'ranged',
    maxHp: 360, atk: 75, mag: 66, def: 26, agi: 16, range: 3, expReward: 340, jobExpReward: 250, goldMin: 95, goldMax: 150,
    statusOnHit: { type: 'burn', chance: 0.5, turns: 3, power: 18 },
    drops: [
      { itemId: 'mat_obsidian', chance: 0.34 },
      { itemId: 'util_fire_flask', chance: 0.25 },
      { itemId: 'wpn_axe_obsidian', chance: 0.05 },
    ],
  },
  magma_golem: {
    id: 'magma_golem', name: 'Magma Colossus', spriteKey: 'mob_magma_golem', level: 18, tier: 'elite', ai: 'melee',
    maxHp: 540, atk: 92, mag: 42, def: 36, agi: 10, range: 1, expReward: 480, jobExpReward: 355, goldMin: 150, goldMax: 240,
    statusOnHit: { type: 'burn', chance: 0.45, turns: 3, power: 20 },
    drops: [
      { itemId: 'mat_obsidian', chance: 0.6 },
      { itemId: 'wpn_hammer_titan', chance: 0.1 },
      { itemId: 'key_gold', chance: 0.25 },
    ],
  },
  obsidian_dragon: {
    id: 'obsidian_dragon', name: 'Obsidian Dragon Ignis', spriteKey: 'mob_dragon_boss', level: 20, tier: 'boss', ai: 'boss',
    maxHp: 1020, atk: 110, mag: 98, def: 40, agi: 18, range: 4, expReward: 1200, jobExpReward: 880, goldMin: 600, goldMax: 900,
    statusOnHit: { type: 'burn', chance: 0.65, turns: 4, power: 22 },
    drops: [
      { itemId: 'key_ancient', chance: 1.0 },
      { itemId: 'wpn_sword_dragon', chance: 0.32 },
      { itemId: 'acc_amulet_dragon', chance: 0.32 },
      { itemId: 'pot_full_elixir', chance: 0.85 },
    ],
  },

  // === SILVER MIST VALLEY (Tier 2: Lv 5-7) ===
  mist_stalker: {
    id: 'mist_stalker', name: 'Silver Mist Stalker', spriteKey: 'mob_wolf', level: 5, tier: 'normal', ai: 'melee',
    maxHp: 100, atk: 27, mag: 0, def: 8, agi: 14, range: 1, expReward: 82, jobExpReward: 60, goldMin: 20, goldMax: 36,
    statusOnHit: { type: 'bleed', chance: 0.3, turns: 3, power: 7 },
    drops: [
      { itemId: 'mat_raw_meat', chance: 0.5 },
      { itemId: 'mat_hide', chance: 0.62 },
      { itemId: 'boots_steel', chance: 0.05 },
      { itemId: 'pot_hp_med', chance: 0.16 },
    ],
  },
  mist_wraith: {
    id: 'mist_wraith', name: 'Mist Wraith', spriteKey: 'mob_lich', level: 6, tier: 'normal', ai: 'caster',
    maxHp: 110, atk: 15, mag: 33, def: 9, agi: 12, range: 3, expReward: 102, jobExpReward: 78, goldMin: 28, goldMax: 48,
    isUndead: true,
    statusOnHit: { type: 'slow', chance: 0.38, turns: 2, power: 1 },
    drops: [
      { itemId: 'mat_mana_crystal', chance: 0.58 },
      { itemId: 'pot_mp_small', chance: 0.28 },
      { itemId: 'arm_robe_mystic', chance: 0.04 },
      { itemId: 'key_silver', chance: 0.1 },
    ],
  },

  // === ANCIENT RUINS F2 (Tier 3+: Lv 10-12) ===
  crypt_sentinel: {
    id: 'crypt_sentinel', name: 'Crypt Sentinel', spriteKey: 'mob_cursed_knight', level: 11, tier: 'elite', ai: 'melee',
    maxHp: 295, atk: 57, mag: 24, def: 23, agi: 12, range: 1, expReward: 245, jobExpReward: 180, goldMin: 72, goldMax: 120,
    isUndead: true,
    statusOnHit: { type: 'curse', chance: 0.35, turns: 3, power: 12 },
    drops: [
      { itemId: 'mat_bone_shard', chance: 0.55 },
      { itemId: 'key_gold', chance: 0.16 },
      { itemId: 'wpn_sword_silver', chance: 0.08 },
    ],
  },

  // === NORTHERN FROSTLANDS (Tier 4: Lv 13-15) ===
  frost_wraith: {
    id: 'frost_wraith', name: 'Glacial Wraith', spriteKey: 'mob_lich', level: 13, tier: 'normal', ai: 'caster',
    maxHp: 255, atk: 28, mag: 68, def: 19, agi: 14, range: 4, expReward: 275, jobExpReward: 205, goldMin: 70, goldMax: 118,
    isUndead: true,
    statusOnHit: { type: 'freeze', chance: 0.25, turns: 1, power: 1 },
    drops: [
      { itemId: 'mat_mana_crystal', chance: 0.65 },
      { itemId: 'pot_mp_small', chance: 0.32 },
      { itemId: 'helm_crown_sage', chance: 0.05 },
      { itemId: 'key_gold', chance: 0.12 },
    ],
  },
  frost_golem: {
    id: 'frost_golem', name: 'Permafrost Golem', spriteKey: 'mob_golem', level: 14, tier: 'elite', ai: 'melee',
    maxHp: 385, atk: 70, mag: 32, def: 30, agi: 9, range: 1, expReward: 340, jobExpReward: 250, goldMin: 95, goldMax: 155,
    statusOnHit: { type: 'slow', chance: 0.45, turns: 3, power: 1 },
    drops: [
      { itemId: 'mat_iron_ore', chance: 0.6 },
      { itemId: 'arm_plate_royal', chance: 0.07 },
      { itemId: 'pot_hp_large', chance: 0.25 },
    ],
  },
  frost_king: {
    id: 'frost_king', name: 'Frost King Boreas', spriteKey: 'mob_cursed_knight', level: 15, tier: 'boss', ai: 'boss',
    maxHp: 670, atk: 78, mag: 68, def: 28, agi: 15, range: 3, expReward: 650, jobExpReward: 480, goldMin: 320, goldMax: 460,
    statusOnHit: { type: 'freeze', chance: 0.35, turns: 1, power: 1 },
    drops: [
      { itemId: 'key_ancient', chance: 0.85 },
      { itemId: 'wpn_hammer_titan', chance: 0.22 },
      { itemId: 'pot_full_elixir', chance: 0.55 },
    ],
  },

  // === SUNBREAK COAST (Tier 1-2: Lv 3-6) ===
  coral_crab: {
    id: 'coral_crab', name: 'Reefback Crab', spriteKey: 'mob_crab', level: 3, tier: 'normal', ai: 'melee',
    maxHp: 74, atk: 20, mag: 0, def: 10, agi: 8, range: 1, expReward: 54, jobExpReward: 40, goldMin: 12, goldMax: 24,
    statusOnHit: { type: 'bleed', chance: 0.22, turns: 2, power: 4 },
    drops: [
      { itemId: 'mat_raw_meat', chance: 0.55 },
      { itemId: 'mat_herb', chance: 0.32 },
      { itemId: 'boots_leather', chance: 0.05 },
      { itemId: 'pot_hp_small', chance: 0.16 },
    ],
  },
  coast_corsair: {
    id: 'coast_corsair', name: 'Sunbreak Corsair', spriteKey: 'mob_bandit', level: 4, tier: 'normal', ai: 'melee',
    maxHp: 88, atk: 24, mag: 0, def: 8, agi: 11, range: 1, expReward: 68, jobExpReward: 52, goldMin: 20, goldMax: 36,
    drops: [
      { itemId: 'mat_hide', chance: 0.48 },
      { itemId: 'key_bronze', chance: 0.14 },
      { itemId: 'wpn_sword_iron', chance: 0.06 },
      { itemId: 'pot_hp_small', chance: 0.2 },
    ],
  },
  tide_serpent: {
    id: 'tide_serpent', name: 'Tidecaller Serpent', spriteKey: 'mob_salamander', level: 6, tier: 'elite', ai: 'ranged',
    maxHp: 178, atk: 32, mag: 34, def: 12, agi: 13, range: 3, expReward: 138, jobExpReward: 104, goldMin: 44, goldMax: 74,
    statusOnHit: { type: 'slow', chance: 0.35, turns: 2, power: 1 },
    drops: [
      { itemId: 'mat_mana_crystal', chance: 0.65 },
      { itemId: 'key_silver', chance: 0.25 },
      { itemId: 'wpn_bow_elven', chance: 0.07 },
      { itemId: 'pot_hp_med', chance: 0.32 },
    ],
  },

  // === CRIMSON CANYON (Tier 3: Lv 8-11) ===
  canyon_raider: {
    id: 'canyon_raider', name: 'Redscale Raider', spriteKey: 'mob_bandit', level: 8, tier: 'normal', ai: 'melee',
    maxHp: 158, atk: 42, mag: 0, def: 14, agi: 12, range: 1, expReward: 152, jobExpReward: 112, goldMin: 42, goldMax: 72,
    statusOnHit: { type: 'bleed', chance: 0.32, turns: 3, power: 9 },
    drops: [
      { itemId: 'mat_iron_ore', chance: 0.52 },
      { itemId: 'mat_hide', chance: 0.55 },
      { itemId: 'arm_chainmail', chance: 0.05 },
      { itemId: 'pot_hp_med', chance: 0.2 },
    ],
  },
  canyon_wyvern: {
    id: 'canyon_wyvern', name: 'Canyon Wyvern', spriteKey: 'mob_wyvern', level: 10, tier: 'normal', ai: 'ranged',
    maxHp: 196, atk: 46, mag: 44, def: 16, agi: 14, range: 3, expReward: 196, jobExpReward: 145, goldMin: 56, goldMax: 92,
    statusOnHit: { type: 'burn', chance: 0.35, turns: 3, power: 12 },
    drops: [
      { itemId: 'mat_hide', chance: 0.62 },
      { itemId: 'mat_mana_crystal', chance: 0.5 },
      { itemId: 'key_silver', chance: 0.14 },
      { itemId: 'wpn_axe_obsidian', chance: 0.04 },
    ],
  },
  minotaur_chief: {
    id: 'minotaur_chief', name: 'Ironhorn Warlord', spriteKey: 'mob_minotaur', level: 11, tier: 'elite', ai: 'melee',
    maxHp: 320, atk: 62, mag: 18, def: 24, agi: 10, range: 1, expReward: 270, jobExpReward: 198, goldMin: 86, goldMax: 140,
    statusOnHit: { type: 'stun', chance: 0.25, turns: 1, power: 1 },
    drops: [
      { itemId: 'key_gold', chance: 0.28 },
      { itemId: 'mat_iron_ore', chance: 0.72 },
      { itemId: 'wpn_hammer_titan', chance: 0.07 },
      { itemId: 'pot_hp_large', chance: 0.3 },
    ],
  },

  // === SUNSCORCHED DUNES & SUNKEN CITADEL (Tier 4-5+: Lv 14-22) ===
  dune_scorpion: {
    id: 'dune_scorpion', name: 'Dune Stalker Scorpion', spriteKey: 'mob_scorpion', level: 14, tier: 'normal', ai: 'melee',
    maxHp: 280, atk: 66, mag: 16, def: 22, agi: 15, range: 1, expReward: 315, jobExpReward: 230, goldMin: 84, goldMax: 138,
    statusOnHit: { type: 'poison', chance: 0.45, turns: 3, power: 16 },
    drops: [
      { itemId: 'mat_swamp_shroom', chance: 0.65 },
      { itemId: 'mat_hide', chance: 0.55 },
      { itemId: 'wpn_dagger_viper', chance: 0.05 },
      { itemId: 'pot_hp_large', chance: 0.22 },
    ],
  },
  sand_revenant: {
    id: 'sand_revenant', name: 'Sunbleached Revenant', spriteKey: 'mob_ghoul', level: 16, tier: 'normal', ai: 'melee',
    maxHp: 340, atk: 76, mag: 32, def: 25, agi: 14, range: 1, expReward: 385, jobExpReward: 280, goldMin: 104, goldMax: 168,
    isUndead: true,
    statusOnHit: { type: 'curse', chance: 0.4, turns: 3, power: 20 },
    drops: [
      { itemId: 'mat_bone_shard', chance: 0.68 },
      { itemId: 'key_gold', chance: 0.16 },
      { itemId: 'wpn_grimoire_abyss', chance: 0.05 },
      { itemId: 'pot_mp_small', chance: 0.3 },
    ],
  },
  pharaoh_sentinel: {
    id: 'pharaoh_sentinel', name: 'Pharaoh Sentinel Khepri', spriteKey: 'mob_cursed_knight', level: 17, tier: 'boss', ai: 'boss',
    maxHp: 780, atk: 90, mag: 76, def: 32, agi: 15, range: 3, expReward: 790, jobExpReward: 580, goldMin: 380, goldMax: 560,
    isUndead: true,
    statusOnHit: { type: 'burn', chance: 0.45, turns: 3, power: 18 },
    drops: [
      { itemId: 'key_ancient', chance: 0.9 },
      { itemId: 'arm_plate_royal', chance: 0.26 },
      { itemId: 'wpn_mace_sun', chance: 0.24 },
      { itemId: 'pot_full_elixir', chance: 0.7 },
    ],
  },
  citadel_warden: {
    id: 'citadel_warden', name: 'Sunken Citadel Warden', spriteKey: 'mob_golem', level: 18, tier: 'elite', ai: 'melee',
    maxHp: 495, atk: 92, mag: 46, def: 36, agi: 13, range: 1, expReward: 510, jobExpReward: 375, goldMin: 145, goldMax: 225,
    statusOnHit: { type: 'armor_break', chance: 0.45, turns: 3, power: 24 },
    drops: [
      { itemId: 'key_gold', chance: 0.32 },
      { itemId: 'mat_iron_ore', chance: 0.72 },
      { itemId: 'wpn_hammer_titan', chance: 0.12 },
      { itemId: 'pot_hp_large', chance: 0.35 },
    ],
  },
  abyssal_sovereign: {
    id: 'abyssal_sovereign', name: 'Abyssal Sovereign Malakor', spriteKey: 'mob_dragon_boss', level: 22, tier: 'boss', ai: 'boss',
    maxHp: 1240, atk: 124, mag: 112, def: 44, agi: 19, range: 4, expReward: 1520, jobExpReward: 1120, goldMin: 780, goldMax: 1150,
    isUndead: true,
    statusOnHit: { type: 'curse', chance: 0.6, turns: 3, power: 26 },
    drops: [
      { itemId: 'key_ancient', chance: 1.0 },
      { itemId: 'wpn_sword_dragon', chance: 0.36 },
      { itemId: 'acc_amulet_dragon', chance: 0.36 },
      { itemId: 'pot_full_elixir', chance: 0.95 },
    ],
  },

  // === IRONFANG GOBLIN WARREN (Standard Dungeon 10F: Lv 4-10) ===
  goblin_shaman: {
    id: 'goblin_shaman', name: 'Ironfang Shaman', spriteKey: 'mob_goblin', level: 5, tier: 'normal', ai: 'caster',
    maxHp: 96, atk: 18, mag: 32, def: 7, agi: 11, range: 3, expReward: 90, jobExpReward: 68, goldMin: 24, goldMax: 42,
    statusOnHit: { type: 'burn', chance: 0.32, turns: 2, power: 7 },
    drops: [
      { itemId: 'mat_herb', chance: 0.45 },
      { itemId: 'mat_mana_crystal', chance: 0.35 },
      { itemId: 'pot_mp_small', chance: 0.25 },
      { itemId: 'key_bronze', chance: 0.14 },
    ],
  },
  goblin_bruiser: {
    id: 'goblin_bruiser', name: 'Ironfang Bruiser', spriteKey: 'mob_goblin', level: 7, tier: 'elite', ai: 'melee',
    maxHp: 215, atk: 39, mag: 0, def: 13, agi: 11, range: 1, expReward: 195, jobExpReward: 145, goldMin: 68, goldMax: 110,
    statusOnHit: { type: 'stun', chance: 0.24, turns: 1, power: 1 },
    drops: [
      { itemId: 'mat_iron_ore', chance: 0.65 },
      { itemId: 'key_silver', chance: 0.32 },
      { itemId: 'wpn_axe_raider', chance: 0.12 },
      { itemId: 'pot_hp_med', chance: 0.38 },
    ],
  },
  goblin_warlord: {
    id: 'goblin_warlord', name: 'Goblin Warlord Grimgor', spriteKey: 'mob_bandit', level: 10, tier: 'boss', ai: 'boss',
    maxHp: 440, atk: 58, mag: 24, def: 21, agi: 14, range: 2, expReward: 420, jobExpReward: 310, goldMin: 190, goldMax: 290,
    statusOnHit: { type: 'armor_break', chance: 0.4, turns: 3, power: 14 },
    drops: [
      { itemId: 'key_gold', chance: 0.85 },
      { itemId: 'wpn_axe_war', chance: 0.24 },
      { itemId: 'arm_iron_guard', chance: 0.22 },
      { itemId: 'pot_hp_large', chance: 0.65 },
    ],
  },

  // === EMERALD CANOPY WILDS (Lv 17-22) ===
  thorn_boar: {
    id: 'thorn_boar', name: 'Thornback Direboar', spriteKey: 'mob_boar', level: 18, tier: 'normal', ai: 'melee',
    maxHp: 430, atk: 88, mag: 0, def: 30, agi: 15, range: 1, expReward: 460, jobExpReward: 335, goldMin: 120, goldMax: 190,
    statusOnHit: { type: 'bleed', chance: 0.42, turns: 3, power: 19 },
    drops: [
      { itemId: 'mat_raw_meat', chance: 0.72 },
      { itemId: 'mat_hide', chance: 0.65 },
      { itemId: 'mat_honey', chance: 0.42 },
      { itemId: 'pot_hp_large', chance: 0.22 },
    ],
  },
  canopy_druid: {
    id: 'canopy_druid', name: 'Wild Canopy Druid', spriteKey: 'mob_swamp_witch', level: 19, tier: 'normal', ai: 'caster',
    maxHp: 395, atk: 36, mag: 96, def: 26, agi: 16, range: 4, expReward: 510, jobExpReward: 375, goldMin: 135, goldMax: 210,
    statusOnHit: { type: 'poison', chance: 0.48, turns: 3, power: 22 },
    drops: [
      { itemId: 'mat_herb', chance: 0.75 },
      { itemId: 'mat_spice', chance: 0.45 },
      { itemId: 'mat_mana_crystal', chance: 0.55 },
      { itemId: 'wpn_staff_arcane', chance: 0.05 },
    ],
  },
  moss_titan: {
    id: 'moss_titan', name: 'Elder Moss Titan', spriteKey: 'mob_treant', level: 21, tier: 'elite', ai: 'melee',
    maxHp: 680, atk: 108, mag: 42, def: 44, agi: 11, range: 1, expReward: 690, jobExpReward: 505, goldMin: 210, goldMax: 320,
    statusOnHit: { type: 'stun', chance: 0.28, turns: 1, power: 1 },
    drops: [
      { itemId: 'mat_wood_plank', chance: 0.8 },
      { itemId: 'key_gold', chance: 0.35 },
      { itemId: 'arm_plate_royal', chance: 0.1 },
      { itemId: 'pot_full_elixir', chance: 0.25 },
    ],
  },
  emerald_warden_boss: {
    id: 'emerald_warden_boss', name: 'Archdruid Sylvanus', spriteKey: 'mob_swamp_witch', level: 22, tier: 'boss', ai: 'boss',
    maxHp: 1320, atk: 96, mag: 126, def: 44, agi: 18, range: 4, expReward: 1580, jobExpReward: 1140, goldMin: 740, goldMax: 1080,
    statusOnHit: { type: 'poison', chance: 0.6, turns: 4, power: 26 },
    drops: [
      { itemId: 'key_ancient', chance: 0.95 },
      { itemId: 'wpn_bow_frost', chance: 0.28 },
      { itemId: 'arm_robe_archmage', chance: 0.24 },
      { itemId: 'pot_full_elixir', chance: 0.85 },
    ],
  },

  // === STORMPEAK HIGHLANDS (Lv 20-26) ===
  storm_harpy: {
    id: 'storm_harpy', name: 'Thunderclaw Harpy', spriteKey: 'mob_harpy', level: 21, tier: 'normal', ai: 'ranged',
    maxHp: 495, atk: 106, mag: 78, def: 32, agi: 21, range: 4, expReward: 610, jobExpReward: 445, goldMin: 155, goldMax: 245,
    statusOnHit: { type: 'slow', chance: 0.38, turns: 2, power: 1 },
    drops: [
      { itemId: 'mat_hide', chance: 0.62 },
      { itemId: 'mat_mana_crystal', chance: 0.55 },
      { itemId: 'mat_spice', chance: 0.38 },
      { itemId: 'boots_wind', chance: 0.08 },
    ],
  },
  tempest_wolf: {
    id: 'tempest_wolf', name: 'Tempest Frostwolf', spriteKey: 'mob_wolf', level: 23, tier: 'normal', ai: 'melee',
    maxHp: 580, atk: 118, mag: 54, def: 36, agi: 22, range: 1, expReward: 710, jobExpReward: 515, goldMin: 180, goldMax: 280,
    statusOnHit: { type: 'freeze', chance: 0.25, turns: 1, power: 1 },
    drops: [
      { itemId: 'mat_raw_meat', chance: 0.72 },
      { itemId: 'mat_hide', chance: 0.68 },
      { itemId: 'key_gold', chance: 0.18 },
      { itemId: 'pot_hp_large', chance: 0.3 },
    ],
  },
  storm_giant: {
    id: 'storm_giant', name: 'Stormpeak Giant', spriteKey: 'mob_golem', level: 25, tier: 'elite', ai: 'melee',
    maxHp: 940, atk: 138, mag: 68, def: 52, agi: 14, range: 2, expReward: 1020, jobExpReward: 740, goldMin: 290, goldMax: 440,
    statusOnHit: { type: 'stun', chance: 0.3, turns: 1, power: 1 },
    drops: [
      { itemId: 'mat_iron_ore', chance: 0.8 },
      { itemId: 'mat_obsidian', chance: 0.42 },
      { itemId: 'key_gold', chance: 0.4 },
      { itemId: 'wpn_hammer_titan', chance: 0.14 },
    ],
  },
  thunder_lord_boss: {
    id: 'thunder_lord_boss', name: 'Stormlord Voltaris', spriteKey: 'mob_cursed_knight', level: 26, tier: 'boss', ai: 'boss',
    maxHp: 1780, atk: 152, mag: 144, def: 56, agi: 22, range: 4, expReward: 2250, jobExpReward: 1620, goldMin: 980, goldMax: 1450,
    statusOnHit: { type: 'armor_break', chance: 0.5, turns: 3, power: 30 },
    drops: [
      { itemId: 'key_ancient', chance: 1.0 },
      { itemId: 'wpn_sword_rune', chance: 0.3 },
      { itemId: 'acc_medallion_sun', chance: 0.28 },
      { itemId: 'pot_full_elixir', chance: 0.9 },
    ],
  },

  // === AZURE CRYSTAL BASIN & PRISMATIC CRYSTAL DEPTHS (Lv 24-34) ===
  crystal_stalker: {
    id: 'crystal_stalker', name: 'Prism Stalker', spriteKey: 'mob_spider', level: 25, tier: 'normal', ai: 'melee',
    maxHp: 680, atk: 130, mag: 82, def: 44, agi: 20, range: 1, expReward: 860, jobExpReward: 625, goldMin: 220, goldMax: 340,
    statusOnHit: { type: 'bleed', chance: 0.42, turns: 3, power: 28 },
    drops: [
      { itemId: 'mat_mana_crystal', chance: 0.8 },
      { itemId: 'mat_honey', chance: 0.35 },
      { itemId: 'pot_mp_small', chance: 0.35 },
      { itemId: 'key_gold', chance: 0.18 },
    ],
  },
  prism_mage: {
    id: 'prism_mage', name: 'Crystal Arcanist', spriteKey: 'mob_lich', level: 27, tier: 'normal', ai: 'caster',
    maxHp: 640, atk: 54, mag: 150, def: 40, agi: 21, range: 4, expReward: 980, jobExpReward: 710, goldMin: 250, goldMax: 390,
    statusOnHit: { type: 'freeze', chance: 0.28, turns: 1, power: 1 },
    drops: [
      { itemId: 'mat_mana_crystal', chance: 0.85 },
      { itemId: 'mat_arcane_essence', chance: 0.22 },
      { itemId: 'wpn_staff_astral', chance: 0.05 },
    ],
  },
  prism_golem: {
    id: 'prism_golem', name: 'Prismatic Colossus', spriteKey: 'mob_magma_golem', level: 29, tier: 'elite', ai: 'melee',
    maxHp: 1220, atk: 162, mag: 118, def: 64, agi: 15, range: 2, expReward: 1380, jobExpReward: 990, goldMin: 380, goldMax: 580,
    statusOnHit: { type: 'armor_break', chance: 0.42, turns: 3, power: 34 },
    drops: [
      { itemId: 'mat_mana_crystal', chance: 0.9 },
      { itemId: 'mat_obsidian', chance: 0.55 },
      { itemId: 'key_ancient', chance: 0.28 },
      { itemId: 'arm_robe_celestial', chance: 0.08 },
    ],
  },
  crystal_leviathan_boss: {
    id: 'crystal_leviathan_boss', name: 'Crystal Archon Aetheria', spriteKey: 'mob_dragon_boss', level: 32, tier: 'boss', ai: 'boss',
    maxHp: 2550, atk: 186, mag: 196, def: 72, agi: 24, range: 4, expReward: 3400, jobExpReward: 2450, goldMin: 1450, goldMax: 2100,
    statusOnHit: { type: 'freeze', chance: 0.4, turns: 1, power: 1 },
    drops: [
      { itemId: 'key_ancient', chance: 1.0 },
      { itemId: 'wpn_staff_astral', chance: 0.34 },
      { itemId: 'wpn_lute_celestial', chance: 0.28 },
      { itemId: 'pot_full_elixir', chance: 1.0 },
    ],
  },

  // === ASHEN WASTES (Lv 28-34) ===
  ash_stalker: {
    id: 'ash_stalker', name: 'Ashen Hound', spriteKey: 'mob_ghoul', level: 29, tier: 'normal', ai: 'melee',
    maxHp: 820, atk: 156, mag: 62, def: 50, agi: 22, range: 1, expReward: 1140, jobExpReward: 825, goldMin: 280, goldMax: 440,
    isUndead: true,
    statusOnHit: { type: 'burn', chance: 0.46, turns: 3, power: 34 },
    drops: [
      { itemId: 'mat_bone_shard', chance: 0.72 },
      { itemId: 'mat_obsidian', chance: 0.45 },
      { itemId: 'mat_spice', chance: 0.45 },
    ],
  },
  cinder_knight: {
    id: 'cinder_knight', name: 'Cinderblade Knight', spriteKey: 'mob_cursed_knight', level: 31, tier: 'normal', ai: 'melee',
    maxHp: 960, atk: 174, mag: 88, def: 62, agi: 20, range: 1, expReward: 1340, jobExpReward: 970, goldMin: 330, goldMax: 520,
    isUndead: true,
    statusOnHit: { type: 'armor_break', chance: 0.45, turns: 3, power: 36 },
    drops: [
      { itemId: 'mat_obsidian', chance: 0.55 },
      { itemId: 'mat_steel_ingot', chance: 0.28 },
      { itemId: 'key_gold', chance: 0.25 },
    ],
  },
  brimstone_drake: {
    id: 'brimstone_drake', name: 'Brimstone Drake', spriteKey: 'mob_salamander', level: 33, tier: 'elite', ai: 'ranged',
    maxHp: 1540, atk: 194, mag: 168, def: 68, agi: 22, range: 4, expReward: 1880, jobExpReward: 1350, goldMin: 490, goldMax: 740,
    statusOnHit: { type: 'burn', chance: 0.55, turns: 4, power: 40 },
    drops: [
      { itemId: 'mat_obsidian', chance: 0.85 },
      { itemId: 'key_ancient', chance: 0.35 },
      { itemId: 'wpn_axe_titan', chance: 0.1 },
    ],
  },
  cinder_overlord_boss: {
    id: 'cinder_overlord_boss', name: 'Cinder Overlord Kael', spriteKey: 'mob_cursed_knight', level: 34, tier: 'boss', ai: 'boss',
    maxHp: 2950, atk: 214, mag: 184, def: 78, agi: 23, range: 3, expReward: 3950, jobExpReward: 2840, goldMin: 1700, goldMax: 2450,
    isUndead: true,
    statusOnHit: { type: 'burn', chance: 0.65, turns: 4, power: 44 },
    drops: [
      { itemId: 'key_ancient', chance: 1.0 },
      { itemId: 'arm_plate_obsidian', chance: 0.28 },
      { itemId: 'wpn_hammer_world', chance: 0.24 },
      { itemId: 'pot_full_elixir', chance: 1.0 },
    ],
  },

  // === CRIMSON BLOODWOOD (Lv 32-38) ===
  blood_reaper: {
    id: 'blood_reaper', name: 'Crimson Reaper', spriteKey: 'mob_skeleton', level: 33, tier: 'normal', ai: 'melee',
    maxHp: 1020, atk: 192, mag: 90, def: 58, agi: 25, range: 1, expReward: 1520, jobExpReward: 1100, goldMin: 370, goldMax: 580,
    isUndead: true,
    statusOnHit: { type: 'bleed', chance: 0.52, turns: 3, power: 42 },
    drops: [
      { itemId: 'mat_bone_shard', chance: 0.78 },
      { itemId: 'mat_swamp_shroom', chance: 0.6 },
      { itemId: 'wpn_dagger_abyss', chance: 0.05 },
    ],
  },
  crimson_vampire: {
    id: 'crimson_vampire', name: 'Bloodwood Noble', spriteKey: 'mob_vampire', level: 35, tier: 'normal', ai: 'caster',
    maxHp: 1120, atk: 144, mag: 214, def: 62, agi: 26, range: 4, expReward: 1760, jobExpReward: 1270, goldMin: 430, goldMax: 660,
    isUndead: true,
    statusOnHit: { type: 'curse', chance: 0.5, turns: 3, power: 46 },
    drops: [
      { itemId: 'mat_mana_crystal', chance: 0.8 },
      { itemId: 'mat_honey', chance: 0.45 },
      { itemId: 'wpn_grimoire_necro', chance: 0.06 },
    ],
  },
  dread_treant: {
    id: 'dread_treant', name: 'Dread Bloodtreant', spriteKey: 'mob_treant', level: 37, tier: 'elite', ai: 'melee',
    maxHp: 1980, atk: 226, mag: 138, def: 82, agi: 16, range: 2, expReward: 2450, jobExpReward: 1760, goldMin: 640, goldMax: 960,
    statusOnHit: { type: 'poison', chance: 0.55, turns: 4, power: 48 },
    drops: [
      { itemId: 'mat_wood_plank', chance: 0.9 },
      { itemId: 'mat_swamp_shroom', chance: 0.75 },
      { itemId: 'key_ancient', chance: 0.42 },
    ],
  },
  sanguine_count_boss: {
    id: 'sanguine_count_boss', name: 'Sanguine Count Vladis', spriteKey: 'mob_vampire', level: 38, tier: 'boss', ai: 'boss',
    maxHp: 3720, atk: 238, mag: 256, def: 86, agi: 28, range: 4, expReward: 5100, jobExpReward: 3650, goldMin: 2200, goldMax: 3150,
    isUndead: true,
    statusOnHit: { type: 'curse', chance: 0.65, turns: 4, power: 54 },
    drops: [
      { itemId: 'key_ancient', chance: 1.0 },
      { itemId: 'wpn_dagger_abyss', chance: 0.32 },
      { itemId: 'arm_garb_sovereign', chance: 0.28 },
      { itemId: 'pot_full_elixir', chance: 1.0 },
    ],
  },

  // === TITAN'S CALDERA (Lv 34-40) ===
  molten_stalker: {
    id: 'molten_stalker', name: 'Molten Hellhound', spriteKey: 'mob_salamander', level: 35, tier: 'normal', ai: 'ranged',
    maxHp: 1180, atk: 208, mag: 166, def: 66, agi: 24, range: 3, expReward: 1820, jobExpReward: 1310, goldMin: 440, goldMax: 680,
    statusOnHit: { type: 'burn', chance: 0.52, turns: 3, power: 46 },
    drops: [
      { itemId: 'mat_obsidian', chance: 0.72 },
      { itemId: 'mat_raw_meat', chance: 0.65 },
      { itemId: 'mat_spice', chance: 0.55 },
    ],
  },
  pyre_warlock: {
    id: 'pyre_warlock', name: 'Caldera Pyromancer', spriteKey: 'mob_swamp_witch', level: 37, tier: 'normal', ai: 'caster',
    maxHp: 1260, atk: 96, mag: 232, def: 64, agi: 23, range: 4, expReward: 2080, jobExpReward: 1500, goldMin: 500, goldMax: 760,
    statusOnHit: { type: 'burn', chance: 0.58, turns: 4, power: 52 },
    drops: [
      { itemId: 'mat_obsidian', chance: 0.78 },
      { itemId: 'mat_arcane_essence', chance: 0.35 },
      { itemId: 'pot_hp_large', chance: 0.45 },
    ],
  },
  caldera_titan: {
    id: 'caldera_titan', name: 'Titan Forgemaster', spriteKey: 'mob_magma_golem', level: 39, tier: 'elite', ai: 'melee',
    maxHp: 2280, atk: 252, mag: 156, def: 94, agi: 17, range: 2, expReward: 2880, jobExpReward: 2070, goldMin: 740, goldMax: 1120,
    statusOnHit: { type: 'stun', chance: 0.32, turns: 1, power: 1 },
    drops: [
      { itemId: 'mat_obsidian_alloy', chance: 0.35 },
      { itemId: 'key_ancient', chance: 0.48 },
      { itemId: 'wpn_hammer_world', chance: 0.14 },
    ],
  },
  forge_colossus_boss: {
    id: 'forge_colossus_boss', name: 'Ignis Titan Hephaestos', spriteKey: 'mob_magma_golem', level: 40, tier: 'boss', ai: 'boss',
    maxHp: 4250, atk: 278, mag: 224, def: 102, agi: 21, range: 3, expReward: 5900, jobExpReward: 4250, goldMin: 2600, goldMax: 3700,
    statusOnHit: { type: 'armor_break', chance: 0.6, turns: 4, power: 58 },
    drops: [
      { itemId: 'key_ancient', chance: 1.0 },
      { itemId: 'wpn_axe_titan', chance: 0.34 },
      { itemId: 'arm_plate_obsidian', chance: 0.32 },
      { itemId: 'pot_full_elixir', chance: 1.0 },
    ],
  },

  // === DRAGONSPINE SUMMIT & OBSIDIAN SPIRE 40F (Lv 36-44) ===
  sky_wyrmling: {
    id: 'sky_wyrmling', name: 'Obsidian Wyrmling', spriteKey: 'mob_salamander', level: 37, tier: 'normal', ai: 'ranged',
    maxHp: 1360, atk: 222, mag: 194, def: 72, agi: 26, range: 4, expReward: 2160, jobExpReward: 1560, goldMin: 520, goldMax: 800,
    statusOnHit: { type: 'burn', chance: 0.55, turns: 3, power: 52 },
    drops: [
      { itemId: 'mat_obsidian', chance: 0.78 },
      { itemId: 'mat_hide', chance: 0.75 },
      { itemId: 'mat_raw_meat', chance: 0.68 },
    ],
  },
  elder_wyvern: {
    id: 'elder_wyvern', name: 'Dragonspine Elder Wyvern', spriteKey: 'mob_wyvern', level: 39, tier: 'normal', ai: 'ranged',
    maxHp: 1580, atk: 244, mag: 216, def: 78, agi: 27, range: 4, expReward: 2520, jobExpReward: 1820, goldMin: 610, goldMax: 940,
    statusOnHit: { type: 'bleed', chance: 0.52, turns: 3, power: 56 },
    drops: [
      { itemId: 'mat_obsidian', chance: 0.85 },
      { itemId: 'mat_mana_crystal', chance: 0.8 },
      { itemId: 'wpn_bow_sun', chance: 0.08 },
    ],
  },
  drake_champion: {
    id: 'drake_champion', name: 'Dragonscale Champion', spriteKey: 'mob_cursed_knight', level: 41, tier: 'elite', ai: 'melee',
    maxHp: 2620, atk: 274, mag: 198, def: 98, agi: 25, range: 2, expReward: 3400, jobExpReward: 2450, goldMin: 860, goldMax: 1300,
    statusOnHit: { type: 'armor_break', chance: 0.5, turns: 3, power: 60 },
    drops: [
      { itemId: 'mat_obsidian_alloy', chance: 0.45 },
      { itemId: 'key_ancient', chance: 0.52 },
      { itemId: 'wpn_sword_dragon', chance: 0.16 },
    ],
  },
  obsidian_wyrm_boss: {
    id: 'obsidian_wyrm_boss', name: 'Crimson Elder Wyrm Drakonis', spriteKey: 'mob_dragon_boss', level: 44, tier: 'boss', ai: 'boss',
    maxHp: 5350, atk: 320, mag: 298, def: 114, agi: 29, range: 4, expReward: 7800, jobExpReward: 5600, goldMin: 3400, goldMax: 4900,
    statusOnHit: { type: 'burn', chance: 0.7, turns: 4, power: 68 },
    drops: [
      { itemId: 'key_ancient', chance: 1.0 },
      { itemId: 'wpn_sword_dragon', chance: 0.4 },
      { itemId: 'acc_amulet_dragon', chance: 0.4 },
      { itemId: 'pot_full_elixir', chance: 1.0 },
    ],
  },

  // === UMBRAL RIFTLANDS (Lv 38-44) ===
  umbral_assassin: {
    id: 'umbral_assassin', name: 'Umbral Shadowblade', spriteKey: 'mob_bandit', level: 39, tier: 'normal', ai: 'melee',
    maxHp: 1460, atk: 258, mag: 112, def: 72, agi: 31, range: 1, expReward: 2560, jobExpReward: 1850, goldMin: 620, goldMax: 960,
    statusOnHit: { type: 'bleed', chance: 0.58, turns: 4, power: 58 },
    drops: [
      { itemId: 'mat_bone_shard', chance: 0.8 },
      { itemId: 'mat_mana_crystal', chance: 0.75 },
      { itemId: 'wpn_dagger_abyss', chance: 0.08 },
    ],
  },
  rift_necromancer: {
    id: 'rift_necromancer', name: 'Rift Necromancer', spriteKey: 'mob_lich', level: 41, tier: 'normal', ai: 'caster',
    maxHp: 1580, atk: 120, mag: 280, def: 76, agi: 26, range: 4, expReward: 2940, jobExpReward: 2120, goldMin: 710, goldMax: 1090,
    isUndead: true,
    statusOnHit: { type: 'curse', chance: 0.58, turns: 4, power: 62 },
    drops: [
      { itemId: 'mat_arcane_essence', chance: 0.48 },
      { itemId: 'mat_bone_shard', chance: 0.85 },
      { itemId: 'wpn_grimoire_necro', chance: 0.1 },
    ],
  },
  shadow_executioner: {
    id: 'shadow_executioner', name: 'Umbral Executioner', spriteKey: 'mob_cursed_knight', level: 43, tier: 'elite', ai: 'melee',
    maxHp: 2940, atk: 304, mag: 205, def: 102, agi: 28, range: 2, expReward: 3950, jobExpReward: 2850, goldMin: 980, goldMax: 1480,
    isUndead: true,
    statusOnHit: { type: 'curse', chance: 0.55, turns: 4, power: 66 },
    drops: [
      { itemId: 'key_ancient', chance: 0.58 },
      { itemId: 'arm_garb_sovereign', chance: 0.14 },
      { itemId: 'pot_full_elixir', chance: 0.5 },
    ],
  },
  umbral_archon_boss: {
    id: 'umbral_archon_boss', name: 'Umbral Archon Nyx', spriteKey: 'mob_lich', level: 44, tier: 'boss', ai: 'boss',
    maxHp: 5600, atk: 298, mag: 336, def: 108, agi: 31, range: 4, expReward: 8200, jobExpReward: 5900, goldMin: 3600, goldMax: 5200,
    isUndead: true,
    statusOnHit: { type: 'curse', chance: 0.72, turns: 4, power: 72 },
    drops: [
      { itemId: 'key_ancient', chance: 1.0 },
      { itemId: 'wpn_grimoire_necro', chance: 0.36 },
      { itemId: 'wpn_mace_seraph', chance: 0.3 },
      { itemId: 'pot_full_elixir', chance: 1.0 },
    ],
  },

  // === STARFALL PLATEAU (Lv 40-46) ===
  astral_sentinel: {
    id: 'astral_sentinel', name: 'Astral Blade Sentinel', spriteKey: 'mob_cursed_knight', level: 41, tier: 'normal', ai: 'melee',
    maxHp: 1740, atk: 274, mag: 182, def: 88, agi: 27, range: 1, expReward: 3040, jobExpReward: 2200, goldMin: 740, goldMax: 1140,
    statusOnHit: { type: 'armor_break', chance: 0.48, turns: 3, power: 62 },
    drops: [
      { itemId: 'mat_mana_crystal', chance: 0.9 },
      { itemId: 'mat_arcane_essence', chance: 0.45 },
      { itemId: 'wpn_mace_seraph', chance: 0.08 },
    ],
  },
  starfall_caster: {
    id: 'starfall_caster', name: 'Starfall Oracle', spriteKey: 'mob_swamp_witch', level: 43, tier: 'normal', ai: 'caster',
    maxHp: 1840, atk: 136, mag: 308, def: 84, agi: 28, range: 4, expReward: 3480, jobExpReward: 2510, goldMin: 840, goldMax: 1280,
    statusOnHit: { type: 'freeze', chance: 0.35, turns: 1, power: 1 },
    drops: [
      { itemId: 'mat_arcane_essence', chance: 0.55 },
      { itemId: 'mat_spice', chance: 0.65 },
      { itemId: 'arm_robe_celestial', chance: 0.1 },
    ],
  },
  celestial_golem: {
    id: 'celestial_golem', name: 'Starforged Colossus', spriteKey: 'mob_golem', level: 45, tier: 'elite', ai: 'melee',
    maxHp: 3380, atk: 330, mag: 244, def: 118, agi: 22, range: 2, expReward: 4650, jobExpReward: 3350, goldMin: 1150, goldMax: 1740,
    statusOnHit: { type: 'stun', chance: 0.34, turns: 1, power: 1 },
    drops: [
      { itemId: 'mat_obsidian_alloy', chance: 0.6 },
      { itemId: 'key_ancient', chance: 0.65 },
      { itemId: 'arm_plate_obsidian', chance: 0.16 },
    ],
  },
  star_emperor_boss: {
    id: 'star_emperor_boss', name: 'Astral Sovereign Aurelius', spriteKey: 'mob_dragon_boss', level: 46, tier: 'boss', ai: 'boss',
    maxHp: 6450, atk: 348, mag: 364, def: 122, agi: 32, range: 4, expReward: 9800, jobExpReward: 7050, goldMin: 4300, goldMax: 6200,
    statusOnHit: { type: 'burn', chance: 0.7, turns: 4, power: 78 },
    drops: [
      { itemId: 'key_ancient', chance: 1.0 },
      { itemId: 'wpn_staff_astral', chance: 0.4 },
      { itemId: 'wpn_bow_sun', chance: 0.36 },
      { itemId: 'pot_full_elixir', chance: 1.0 },
    ],
  },

  // === THRESHOLD OF THE VOID & ABYSSAL LABYRINTH 50F (Lv 44-50) ===
  void_knight: {
    id: 'void_knight', name: 'Abyssal Void Knight', spriteKey: 'mob_cursed_knight', level: 45, tier: 'normal', ai: 'melee',
    maxHp: 2240, atk: 332, mag: 224, def: 108, agi: 29, range: 1, expReward: 4200, jobExpReward: 3020, goldMin: 1020, goldMax: 1560,
    isUndead: true,
    statusOnHit: { type: 'armor_break', chance: 0.55, turns: 4, power: 74 },
    drops: [
      { itemId: 'mat_obsidian_alloy', chance: 0.52 },
      { itemId: 'key_ancient', chance: 0.32 },
      { itemId: 'wpn_sword_dragon', chance: 0.1 },
    ],
  },
  chaos_archmage: {
    id: 'chaos_archmage', name: 'Void Chaos Archmage', spriteKey: 'mob_lich', level: 47, tier: 'normal', ai: 'caster',
    maxHp: 2380, atk: 176, mag: 368, def: 104, agi: 31, range: 4, expReward: 4850, jobExpReward: 3500, goldMin: 1180, goldMax: 1800,
    isUndead: true,
    statusOnHit: { type: 'curse', chance: 0.65, turns: 4, power: 82 },
    drops: [
      { itemId: 'mat_arcane_essence', chance: 0.72 },
      { itemId: 'key_ancient', chance: 0.36 },
      { itemId: 'arm_robe_celestial', chance: 0.14 },
    ],
  },
  void_behemoth: {
    id: 'void_behemoth', name: 'Voidborn Behemoth', spriteKey: 'mob_magma_golem', level: 48, tier: 'elite', ai: 'melee',
    maxHp: 4280, atk: 388, mag: 294, def: 132, agi: 25, range: 2, expReward: 6200, jobExpReward: 4460, goldMin: 1520, goldMax: 2280,
    statusOnHit: { type: 'stun', chance: 0.38, turns: 1, power: 1 },
    drops: [
      { itemId: 'mat_obsidian_alloy', chance: 0.8 },
      { itemId: 'key_ancient', chance: 0.8 },
      { itemId: 'acc_amulet_dragon', chance: 0.24 },
      { itemId: 'pot_full_elixir', chance: 0.75 },
    ],
  },
  eternal_sovereign_boss: {
    id: 'eternal_sovereign_boss', name: 'Eternal Void Sovereign Xaroth', spriteKey: 'mob_dragon_boss', level: 50, tier: 'boss', ai: 'boss',
    maxHp: 8800, atk: 435, mag: 425, def: 148, agi: 35, range: 4, expReward: 15000, jobExpReward: 10800, goldMin: 6500, goldMax: 9500,
    isUndead: true,
    statusOnHit: { type: 'curse', chance: 0.78, turns: 4, power: 95 },
    drops: [
      { itemId: 'key_ancient', chance: 1.0 },
      { itemId: 'wpn_sword_dragon', chance: 0.5 },
      { itemId: 'acc_amulet_dragon', chance: 0.5 },
      { itemId: 'arm_plate_obsidian', chance: 0.45 },
      { itemId: 'pot_full_elixir', chance: 1.0 },
    ],
  },

  // === EXPANDED DIVERSE WILDLIFE, MONSTERS & DUNGEON DENIZENS (24 NEW SPECIES) ===
  meadow_boar: {
    id: 'meadow_boar', name: 'Bristleback Boar', spriteKey: 'mob_boar', level: 2, tier: 'normal', ai: 'melee',
    maxHp: 62, atk: 18, mag: 0, def: 6, agi: 7, range: 1, expReward: 42, jobExpReward: 29, goldMin: 10, goldMax: 18,
    statusOnHit: { type: 'bleed', chance: 0.25, turns: 2, power: 5 },
    drops: [
      { itemId: 'mat_raw_meat', chance: 0.65 },
      { itemId: 'mat_hide', chance: 0.55 },
      { itemId: 'food_bread', chance: 0.16 },
    ],
  },
  spore_cap: {
    id: 'spore_cap', name: 'Meadow Sporeling', spriteKey: 'mob_mushroom', level: 3, tier: 'normal', ai: 'caster',
    maxHp: 58, atk: 12, mag: 21, def: 5, agi: 6, range: 3, expReward: 48, jobExpReward: 34, goldMin: 12, goldMax: 22,
    statusOnHit: { type: 'poison', chance: 0.35, turns: 2, power: 5 },
    drops: [
      { itemId: 'mat_herb', chance: 0.55 },
      { itemId: 'mat_swamp_shroom', chance: 0.32 },
      { itemId: 'pot_antidote', chance: 0.18 },
    ],
  },
  reef_jelly: {
    id: 'reef_jelly', name: 'Tideglow Wisp', spriteKey: 'mob_wisp', level: 4, tier: 'normal', ai: 'caster',
    maxHp: 78, atk: 14, mag: 27, def: 7, agi: 10, range: 3, expReward: 68, jobExpReward: 50, goldMin: 18, goldMax: 32,
    statusOnHit: { type: 'slow', chance: 0.34, turns: 2, power: 1 },
    drops: [
      { itemId: 'mat_mana_crystal', chance: 0.42 },
      { itemId: 'pot_mp_small', chance: 0.22 },
      { itemId: 'mat_slime_gel', chance: 0.4 },
    ],
  },
  harbor_brigand: {
    id: 'harbor_brigand', name: 'Saltwater Halberdier', spriteKey: 'mob_orc', level: 5, tier: 'normal', ai: 'melee',
    maxHp: 112, atk: 29, mag: 0, def: 11, agi: 8, range: 1, expReward: 84, jobExpReward: 62, goldMin: 24, goldMax: 42,
    drops: [
      { itemId: 'mat_iron_ore', chance: 0.42 },
      { itemId: 'key_bronze', chance: 0.14 },
      { itemId: 'pot_hp_med', chance: 0.18 },
    ],
  },
  briar_treant: {
    id: 'briar_treant', name: 'Bramble Sapling', spriteKey: 'mob_treant', level: 5, tier: 'normal', ai: 'melee',
    maxHp: 118, atk: 27, mag: 14, def: 12, agi: 7, range: 1, expReward: 88, jobExpReward: 65, goldMin: 22, goldMax: 38,
    statusOnHit: { type: 'slow', chance: 0.32, turns: 2, power: 1 },
    drops: [
      { itemId: 'mat_wood_plank', chance: 0.6 },
      { itemId: 'mat_herb', chance: 0.5 },
      { itemId: 'pot_hp_med', chance: 0.16 },
    ],
  },
  dusk_bat: {
    id: 'dusk_bat', name: 'Twilight Fangbat', spriteKey: 'mob_bat', level: 6, tier: 'normal', ai: 'melee',
    maxHp: 102, atk: 32, mag: 12, def: 8, agi: 15, range: 1, expReward: 94, jobExpReward: 70, goldMin: 24, goldMax: 40,
    statusOnHit: { type: 'bleed', chance: 0.36, turns: 2, power: 7 },
    drops: [
      { itemId: 'mat_hide', chance: 0.5 },
      { itemId: 'util_lockpick', chance: 0.16 },
      { itemId: 'pot_hp_small', chance: 0.25 },
    ],
  },
  mist_wisp: {
    id: 'mist_wisp', name: 'Silverlight Wisp', spriteKey: 'mob_wisp', level: 6, tier: 'normal', ai: 'caster',
    maxHp: 104, atk: 16, mag: 35, def: 10, agi: 14, range: 3, expReward: 105, jobExpReward: 78, goldMin: 28, goldMax: 48,
    statusOnHit: { type: 'curse', chance: 0.32, turns: 2, power: 10 },
    drops: [
      { itemId: 'mat_mana_crystal', chance: 0.6 },
      { itemId: 'pot_mp_small', chance: 0.3 },
      { itemId: 'key_silver', chance: 0.1 },
    ],
  },
  goblin_sapper: {
    id: 'goblin_sapper', name: 'Ironfang Bombsapper', spriteKey: 'mob_goblin', level: 6, tier: 'normal', ai: 'ranged',
    maxHp: 106, atk: 32, mag: 24, def: 9, agi: 13, range: 3, expReward: 102, jobExpReward: 76, goldMin: 28, goldMax: 48,
    statusOnHit: { type: 'burn', chance: 0.38, turns: 3, power: 8 },
    drops: [
      { itemId: 'util_fire_flask', chance: 0.24 },
      { itemId: 'mat_iron_ore', chance: 0.42 },
      { itemId: 'key_bronze', chance: 0.16 },
    ],
  },
  orc_marauder: {
    id: 'orc_marauder', name: 'Ironfang Orc Brute', spriteKey: 'mob_orc', level: 7, tier: 'normal', ai: 'melee',
    maxHp: 148, atk: 38, mag: 0, def: 14, agi: 9, range: 1, expReward: 122, jobExpReward: 92, goldMin: 34, goldMax: 58,
    statusOnHit: { type: 'armor_break', chance: 0.34, turns: 3, power: 14 },
    drops: [
      { itemId: 'mat_iron_ore', chance: 0.52 },
      { itemId: 'mat_raw_meat', chance: 0.45 },
      { itemId: 'key_silver', chance: 0.12 },
    ],
  },
  canyon_harpy: {
    id: 'canyon_harpy', name: 'Redrock Harpy', spriteKey: 'mob_harpy', level: 9, tier: 'normal', ai: 'ranged',
    maxHp: 168, atk: 48, mag: 18, def: 13, agi: 16, range: 3, expReward: 158, jobExpReward: 118, goldMin: 42, goldMax: 70,
    statusOnHit: { type: 'bleed', chance: 0.4, turns: 3, power: 10 },
    drops: [
      { itemId: 'mat_hide', chance: 0.5 },
      { itemId: 'pot_hp_med', chance: 0.24 },
      { itemId: 'key_silver', chance: 0.14 },
    ],
  },
  minotaur_brawler: {
    id: 'minotaur_brawler', name: 'Canyon Minotaur', spriteKey: 'mob_minotaur', level: 10, tier: 'normal', ai: 'melee',
    maxHp: 228, atk: 55, mag: 0, def: 19, agi: 10, range: 1, expReward: 185, jobExpReward: 138, goldMin: 52, goldMax: 86,
    statusOnHit: { type: 'stun', chance: 0.24, turns: 1, power: 1 },
    drops: [
      { itemId: 'mat_raw_meat', chance: 0.58 },
      { itemId: 'mat_iron_ore', chance: 0.5 },
      { itemId: 'key_silver', chance: 0.16 },
    ],
  },
  ruin_gargoyle: {
    id: 'ruin_gargoyle', name: 'Obsidian Gargoyle', spriteKey: 'mob_gargoyle', level: 9, tier: 'normal', ai: 'melee',
    maxHp: 196, atk: 46, mag: 22, def: 21, agi: 11, range: 1, expReward: 168, jobExpReward: 126, goldMin: 46, goldMax: 76,
    drops: [
      { itemId: 'mat_iron_ore', chance: 0.52 },
      { itemId: 'mat_mana_crystal', chance: 0.45 },
      { itemId: 'key_silver', chance: 0.14 },
    ],
  },
  tomb_mimic: {
    id: 'tomb_mimic', name: 'Gilded Vault Mimic', spriteKey: 'mob_mimic', level: 10, tier: 'elite', ai: 'melee',
    maxHp: 285, atk: 56, mag: 24, def: 22, agi: 13, range: 1, expReward: 240, jobExpReward: 180, goldMin: 140, goldMax: 240,
    statusOnHit: { type: 'armor_break', chance: 0.4, turns: 3, power: 16 },
    drops: [
      { itemId: 'key_gold', chance: 0.45 },
      { itemId: 'key_silver', chance: 0.7 },
      { itemId: 'pot_hp_med', chance: 0.5 },
    ],
  },
  mire_myconid: {
    id: 'mire_myconid', name: 'Venomcap Myconid', spriteKey: 'mob_mushroom', level: 13, tier: 'normal', ai: 'caster',
    maxHp: 252, atk: 34, mag: 66, def: 20, agi: 11, range: 3, expReward: 262, jobExpReward: 194, goldMin: 66, goldMax: 108,
    statusOnHit: { type: 'poison', chance: 0.52, turns: 3, power: 15 },
    drops: [
      { itemId: 'mat_swamp_shroom', chance: 0.65 },
      { itemId: 'pot_antidote', chance: 0.3 },
      { itemId: 'mat_herb', chance: 0.5 },
    ],
  },
  marsh_leech_bat: {
    id: 'marsh_leech_bat', name: 'Bloodmire Fangbat', spriteKey: 'mob_bat', level: 14, tier: 'normal', ai: 'melee',
    maxHp: 268, atk: 68, mag: 24, def: 19, agi: 17, range: 1, expReward: 284, jobExpReward: 210, goldMin: 72, goldMax: 118,
    statusOnHit: { type: 'bleed', chance: 0.46, turns: 3, power: 15 },
    drops: [
      { itemId: 'mat_hide', chance: 0.52 },
      { itemId: 'mat_swamp_shroom', chance: 0.4 },
      { itemId: 'key_gold', chance: 0.14 },
    ],
  },
  frost_wisp: {
    id: 'frost_wisp', name: 'Rimeheart Wisp', spriteKey: 'mob_wisp', level: 13, tier: 'normal', ai: 'caster',
    maxHp: 242, atk: 24, mag: 70, def: 18, agi: 16, range: 4, expReward: 272, jobExpReward: 202, goldMin: 68, goldMax: 114,
    statusOnHit: { type: 'freeze', chance: 0.28, turns: 1, power: 1 },
    drops: [
      { itemId: 'mat_mana_crystal', chance: 0.68 },
      { itemId: 'pot_mp_small', chance: 0.34 },
      { itemId: 'key_silver', chance: 0.22 },
    ],
  },
  snow_harpy: {
    id: 'snow_harpy', name: 'Glacier Shrieker', spriteKey: 'mob_harpy', level: 14, tier: 'normal', ai: 'ranged',
    maxHp: 266, atk: 70, mag: 34, def: 20, agi: 18, range: 3, expReward: 295, jobExpReward: 218, goldMin: 76, goldMax: 124,
    statusOnHit: { type: 'slow', chance: 0.42, turns: 2, power: 1 },
    drops: [
      { itemId: 'mat_hide', chance: 0.55 },
      { itemId: 'mat_mana_crystal', chance: 0.45 },
      { itemId: 'key_gold', chance: 0.16 },
    ],
  },
  sand_gargoyle: {
    id: 'sand_gargoyle', name: 'Sunstone Gargoyle', spriteKey: 'mob_gargoyle', level: 15, tier: 'normal', ai: 'melee',
    maxHp: 340, atk: 72, mag: 30, def: 30, agi: 12, range: 1, expReward: 325, jobExpReward: 240, goldMin: 86, goldMax: 140,
    drops: [
      { itemId: 'mat_iron_ore', chance: 0.58 },
      { itemId: 'mat_obsidian', chance: 0.28 },
      { itemId: 'key_gold', chance: 0.18 },
    ],
  },
  dune_wyvern: {
    id: 'dune_wyvern', name: 'Sandstorm Wyvern', spriteKey: 'mob_wyvern', level: 16, tier: 'normal', ai: 'ranged',
    maxHp: 356, atk: 78, mag: 58, def: 26, agi: 17, range: 3, expReward: 355, jobExpReward: 262, goldMin: 98, goldMax: 156,
    statusOnHit: { type: 'burn', chance: 0.45, turns: 3, power: 17 },
    drops: [
      { itemId: 'mat_hide', chance: 0.58 },
      { itemId: 'mat_mana_crystal', chance: 0.52 },
      { itemId: 'key_gold', chance: 0.2 },
    ],
  },
  canopy_myconid: {
    id: 'canopy_myconid', name: 'Elder Glowcap', spriteKey: 'mob_mushroom', level: 20, tier: 'normal', ai: 'caster',
    maxHp: 465, atk: 54, mag: 104, def: 35, agi: 14, range: 3, expReward: 510, jobExpReward: 375, goldMin: 135, goldMax: 215,
    statusOnHit: { type: 'poison', chance: 0.5, turns: 3, power: 22 },
    drops: [
      { itemId: 'mat_swamp_shroom', chance: 0.65 },
      { itemId: 'mat_herb', chance: 0.65 },
      { itemId: 'mat_mana_crystal', chance: 0.55 },
    ],
  },
  storm_wisp: {
    id: 'storm_wisp', name: 'Fulminating Tempest Wisp', spriteKey: 'mob_wisp', level: 22, tier: 'normal', ai: 'caster',
    maxHp: 530, atk: 48, mag: 122, def: 36, agi: 21, range: 4, expReward: 610, jobExpReward: 445, goldMin: 165, goldMax: 255,
    statusOnHit: { type: 'stun', chance: 0.26, turns: 1, power: 1 },
    drops: [
      { itemId: 'mat_mana_crystal', chance: 0.72 },
      { itemId: 'mat_arcane_essence', chance: 0.24 },
      { itemId: 'key_gold', chance: 0.24 },
    ],
  },
  crystal_gargoyle: {
    id: 'crystal_gargoyle', name: 'Prismwing Gargoyle', spriteKey: 'mob_gargoyle', level: 26, tier: 'normal', ai: 'melee',
    maxHp: 780, atk: 144, mag: 88, def: 54, agi: 18, range: 1, expReward: 880, jobExpReward: 640, goldMin: 240, goldMax: 370,
    drops: [
      { itemId: 'mat_mana_crystal', chance: 0.78 },
      { itemId: 'mat_arcane_essence', chance: 0.3 },
      { itemId: 'key_gold', chance: 0.3 },
    ],
  },
  blood_bat: {
    id: 'blood_bat', name: 'Nosferatu Nightwing', spriteKey: 'mob_bat', level: 34, tier: 'normal', ai: 'melee',
    maxHp: 1180, atk: 212, mag: 120, def: 62, agi: 26, range: 1, expReward: 1840, jobExpReward: 1330, goldMin: 450, goldMax: 700,
    isUndead: true,
    statusOnHit: { type: 'bleed', chance: 0.54, turns: 3, power: 42 },
    drops: [
      { itemId: 'mat_hide', chance: 0.65 },
      { itemId: 'mat_arcane_essence', chance: 0.36 },
      { itemId: 'key_ancient', chance: 0.22 },
    ],
  },
  void_mimic: {
    id: 'void_mimic', name: 'Abyssal Relic Mimic', spriteKey: 'mob_mimic', level: 46, tier: 'normal', ai: 'melee',
    maxHp: 2350, atk: 342, mag: 248, def: 112, agi: 26, range: 1, expReward: 4600, jobExpReward: 3320, goldMin: 1450, goldMax: 2200,
    statusOnHit: { type: 'curse', chance: 0.58, turns: 4, power: 76 },
    drops: [
      { itemId: 'key_ancient', chance: 0.48 },
      { itemId: 'mat_obsidian_alloy', chance: 0.6 },
      { itemId: 'pot_full_elixir', chance: 0.42 },
    ],
  },
};
