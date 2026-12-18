import { MonsterTemplate } from '../types/game';

// Rebalanced strictly by Map Level Tier:
// Tier 1: Padang Rumput (Lv 1-3, Mini-Boss Lv 4)
// Tier 2: Hutan Kegelapan (Lv 4-6, Elite Boss Lv 7)
// Tier 3: Reruntuhan Kuno (Lv 8-10, Boss Lv 11)
// Tier 4: Rawa Terkutuk (Lv 12-14, Boss Lv 15)
// Tier 5: Gua Vulkanik (Lv 16-18, Zone Boss Lv 20)

export const MONSTER_TEMPLATES: Record<string, MonsterTemplate> = {
  // === TIER 1: Padang Rumput Berbisik (Lv 1-3) ===
  slime_green: {
    id: 'slime_green', name: 'Slime Padang', spriteKey: 'mob_slime', level: 1, tier: 'normal', ai: 'melee',
    maxHp: 34, atk: 7, mag: 0, def: 2, agi: 4, range: 1, expReward: 26, jobExpReward: 18, goldMin: 6, goldMax: 12,
    drops: [
      { itemId: 'mat_slime_gel', chance: 0.45 },
      { itemId: 'pot_hp_small', chance: 0.12 },
      { itemId: 'boots_traveler', chance: 0.05 },
    ],
  },
  wild_wolf: {
    id: 'wild_wolf', name: 'Serigala Liar', spriteKey: 'mob_wolf', level: 2, tier: 'normal', ai: 'melee',
    maxHp: 48, atk: 11, mag: 0, def: 4, agi: 8, range: 1, expReward: 38, jobExpReward: 26, goldMin: 9, goldMax: 16,
    statusOnHit: { type: 'bleed', chance: 0.2, turns: 2, power: 4 },
    drops: [
      { itemId: 'mat_raw_meat', chance: 0.55 },
      { itemId: 'arm_leather', chance: 0.06 },
      { itemId: 'util_lockpick', chance: 0.1 },
    ],
  },
  goblin_scout: {
    id: 'goblin_scout', name: 'Goblin Pengintai', spriteKey: 'mob_goblin', level: 3, tier: 'normal', ai: 'melee',
    maxHp: 62, atk: 14, mag: 0, def: 5, agi: 9, range: 1, expReward: 50, jobExpReward: 35, goldMin: 14, goldMax: 24,
    drops: [
      { itemId: 'food_bread', chance: 0.18 },
      { itemId: 'key_bronze', chance: 0.1 },
      { itemId: 'helm_iron', chance: 0.07 },
      { itemId: 'util_lockpick', chance: 0.16 },
    ],
  },
  slime_king: {
    id: 'slime_king', name: 'Raja Slime Berbisik', spriteKey: 'mob_slime_king', level: 4, tier: 'boss', ai: 'boss',
    maxHp: 155, atk: 18, mag: 12, def: 7, agi: 7, range: 2, expReward: 160, jobExpReward: 120, goldMin: 75, goldMax: 115,
    statusOnHit: { type: 'slow', chance: 0.4, turns: 2, power: 1 },
    drops: [
      { itemId: 'key_silver', chance: 0.65 },
      { itemId: 'acc_ring_luck', chance: 0.22 },
      { itemId: 'pot_hp_med', chance: 0.6 },
    ],
  },

  // === TIER 2: Hutan Kegelapan (Lv 4-7) ===
  forest_bandit: {
    id: 'forest_bandit', name: 'Bandit Rimba', spriteKey: 'mob_bandit', level: 4, tier: 'normal', ai: 'melee',
    maxHp: 90, atk: 19, mag: 0, def: 8, agi: 10, range: 1, expReward: 72, jobExpReward: 52, goldMin: 22, goldMax: 38,
    drops: [
      { itemId: 'util_lockpick', chance: 0.22 },
      { itemId: 'key_bronze', chance: 0.14 },
      { itemId: 'arm_iron_guard', chance: 0.06 },
      { itemId: 'food_ration', chance: 0.14 },
    ],
  },
  bandit_archer: {
    id: 'bandit_archer', name: 'Pemanah Bandit', spriteKey: 'mob_bandit_archer', level: 5, tier: 'normal', ai: 'ranged',
    maxHp: 84, atk: 23, mag: 0, def: 7, agi: 12, range: 4, expReward: 86, jobExpReward: 64, goldMin: 26, goldMax: 44,
    drops: [
      { itemId: 'wpn_bow_elven', chance: 0.05 },
      { itemId: 'pot_hp_med', chance: 0.18 },
      { itemId: 'key_bronze', chance: 0.12 },
    ],
  },
  giant_spider: {
    id: 'giant_spider', name: 'Laba-laba Bayangan', spriteKey: 'mob_spider', level: 6, tier: 'normal', ai: 'melee',
    maxHp: 116, atk: 24, mag: 12, def: 10, agi: 13, range: 1, expReward: 98, jobExpReward: 72, goldMin: 24, goldMax: 42,
    statusOnHit: { type: 'poison', chance: 0.4, turns: 3, power: 7 },
    drops: [
      { itemId: 'pot_antidote', chance: 0.24 },
      { itemId: 'mat_herb', chance: 0.35 },
      { itemId: 'arm_chainmail', chance: 0.06 },
    ],
  },
  bandit_chief: {
    id: 'bandit_chief', name: 'Pemimpin Bandit Varg', spriteKey: 'mob_bandit', level: 7, tier: 'elite', ai: 'boss',
    maxHp: 255, atk: 32, mag: 0, def: 14, agi: 14, range: 2, expReward: 240, jobExpReward: 180, goldMin: 120, goldMax: 180,
    statusOnHit: { type: 'bleed', chance: 0.4, turns: 3, power: 9 },
    drops: [
      { itemId: 'key_silver', chance: 0.7 },
      { itemId: 'key_gold', chance: 0.18 },
      { itemId: 'wpn_sword_silver', chance: 0.16 },
      { itemId: 'boots_steel', chance: 0.18 },
    ],
  },

  // === TIER 3: Reruntuhan Kuno (Lv 8-11) ===
  skeleton_warrior: {
    id: 'skeleton_warrior', name: 'Tengkorak Prajurit', spriteKey: 'mob_skeleton', level: 8, tier: 'normal', ai: 'melee',
    maxHp: 165, atk: 33, mag: 0, def: 15, agi: 11, range: 1, expReward: 135, jobExpReward: 100, goldMin: 36, goldMax: 60,
    isUndead: true,
    drops: [
      { itemId: 'mat_bone_shard', chance: 0.45 },
      { itemId: 'key_silver', chance: 0.11 },
      { itemId: 'helm_steel_heavy', chance: 0.05 },
    ],
  },
  ancient_lich: {
    id: 'ancient_lich', name: 'Penyihir Kuno', spriteKey: 'mob_lich', level: 9, tier: 'normal', ai: 'caster',
    maxHp: 150, atk: 16, mag: 40, def: 13, agi: 12, range: 4, expReward: 165, jobExpReward: 125, goldMin: 48, goldMax: 80,
    isUndead: true,
    statusOnHit: { type: 'curse', chance: 0.35, turns: 3, power: 9 },
    drops: [
      { itemId: 'pot_mp_small', chance: 0.35 },
      { itemId: 'arm_robe_mystic', chance: 0.06 },
      { itemId: 'mat_bone_shard', chance: 0.48 },
    ],
  },
  stone_guardian: {
    id: 'stone_guardian', name: 'Penjaga Batu Kuno', spriteKey: 'mob_golem', level: 10, tier: 'elite', ai: 'melee',
    maxHp: 265, atk: 42, mag: 0, def: 24, agi: 7, range: 1, expReward: 210, jobExpReward: 155, goldMin: 60, goldMax: 105,
    statusOnHit: { type: 'stun', chance: 0.22, turns: 1, power: 1 },
    drops: [
      { itemId: 'mat_iron_ore', chance: 0.55 },
      { itemId: 'boots_wind', chance: 0.1 },
      { itemId: 'key_silver', chance: 0.22 },
    ],
  },
  cursed_knight_boss: {
    id: 'cursed_knight_boss', name: 'Ksatria Terkutuk Aldric', spriteKey: 'mob_cursed_knight', level: 11, tier: 'boss', ai: 'boss',
    maxHp: 460, atk: 50, mag: 28, def: 23, agi: 13, range: 2, expReward: 460, jobExpReward: 340, goldMin: 210, goldMax: 310,
    isUndead: true,
    statusOnHit: { type: 'curse', chance: 0.4, turns: 3, power: 12 },
    drops: [
      { itemId: 'key_ancient', chance: 0.9 },
      { itemId: 'arm_plate_royal', chance: 0.18 },
      { itemId: 'wpn_staff_arcane', chance: 0.15 },
    ],
  },

  // === TIER 4: Rawa Terkutuk (Lv 12-15) ===
  swamp_ghoul: {
    id: 'swamp_ghoul', name: 'Ghoul Lumpur', spriteKey: 'mob_ghoul', level: 12, tier: 'normal', ai: 'melee',
    maxHp: 255, atk: 48, mag: 16, def: 20, agi: 13, range: 1, expReward: 225, jobExpReward: 165, goldMin: 55, goldMax: 92,
    isUndead: true,
    statusOnHit: { type: 'poison', chance: 0.45, turns: 3, power: 12 },
    drops: [
      { itemId: 'mat_swamp_shroom', chance: 0.38 },
      { itemId: 'pot_antidote', chance: 0.22 },
      { itemId: 'wpn_dagger_viper', chance: 0.04 },
    ],
  },
  swamp_witch: {
    id: 'swamp_witch', name: 'Penyihir Rawa', spriteKey: 'mob_swamp_witch', level: 13, tier: 'normal', ai: 'caster',
    maxHp: 240, atk: 20, mag: 54, def: 18, agi: 14, range: 4, expReward: 270, jobExpReward: 200, goldMin: 70, goldMax: 115,
    statusOnHit: { type: 'poison', chance: 0.5, turns: 4, power: 14 },
    drops: [
      { itemId: 'mat_swamp_shroom', chance: 0.5 },
      { itemId: 'wpn_grimoire_abyss', chance: 0.06 },
      { itemId: 'key_gold', chance: 0.14 },
    ],
  },
  mire_queen: {
    id: 'mire_queen', name: 'Ratu Lumpur Morveth', spriteKey: 'mob_swamp_witch', level: 15, tier: 'boss', ai: 'boss',
    maxHp: 620, atk: 42, mag: 64, def: 25, agi: 15, range: 4, expReward: 620, jobExpReward: 460, goldMin: 300, goldMax: 440,
    statusOnHit: { type: 'poison', chance: 0.6, turns: 4, power: 16 },
    drops: [
      { itemId: 'key_ancient', chance: 0.85 },
      { itemId: 'pot_full_elixir', chance: 0.5 },
      { itemId: 'helm_crown_sage', chance: 0.28 },
    ],
  },

  // === TIER 5: Gua Vulkanik Ignis (Lv 16-20) ===
  fire_salamander: {
    id: 'fire_salamander', name: 'Salamander Api', spriteKey: 'mob_salamander', level: 16, tier: 'normal', ai: 'ranged',
    maxHp: 350, atk: 60, mag: 52, def: 26, agi: 16, range: 3, expReward: 340, jobExpReward: 250, goldMin: 95, goldMax: 150,
    statusOnHit: { type: 'burn', chance: 0.5, turns: 3, power: 16 },
    drops: [
      { itemId: 'mat_obsidian', chance: 0.34 },
      { itemId: 'util_fire_flask', chance: 0.25 },
      { itemId: 'wpn_axe_obsidian', chance: 0.05 },
    ],
  },
  magma_golem: {
    id: 'magma_golem', name: 'Golem Magma', spriteKey: 'mob_magma_golem', level: 18, tier: 'elite', ai: 'melee',
    maxHp: 520, atk: 74, mag: 32, def: 36, agi: 10, range: 1, expReward: 480, jobExpReward: 355, goldMin: 150, goldMax: 240,
    statusOnHit: { type: 'burn', chance: 0.45, turns: 3, power: 18 },
    drops: [
      { itemId: 'mat_obsidian', chance: 0.6 },
      { itemId: 'wpn_hammer_titan', chance: 0.1 },
      { itemId: 'key_gold', chance: 0.25 },
    ],
  },
  obsidian_dragon: {
    id: 'obsidian_dragon', name: 'Naga Obsidian Ignis', spriteKey: 'mob_dragon_boss', level: 20, tier: 'boss', ai: 'boss',
    maxHp: 980, atk: 88, mag: 78, def: 40, agi: 18, range: 4, expReward: 1200, jobExpReward: 880, goldMin: 600, goldMax: 900,
    statusOnHit: { type: 'burn', chance: 0.65, turns: 4, power: 22 },
    drops: [
      { itemId: 'key_ancient', chance: 1.0 },
      { itemId: 'wpn_sword_dragon', chance: 0.32 },
      { itemId: 'acc_amulet_dragon', chance: 0.32 },
      { itemId: 'pot_full_elixir', chance: 0.85 },
    ],
  },

  // === LEMBAH KABUT PERAK (Tier 2: Lv 5-7) ===
  mist_stalker: {
    id: 'mist_stalker', name: 'Serigala Kabut', spriteKey: 'mob_wolf', level: 5, tier: 'normal', ai: 'melee',
    maxHp: 96, atk: 21, mag: 0, def: 8, agi: 14, range: 1, expReward: 82, jobExpReward: 60, goldMin: 20, goldMax: 36,
    statusOnHit: { type: 'bleed', chance: 0.3, turns: 3, power: 6 },
    drops: [
      { itemId: 'mat_raw_meat', chance: 0.5 },
      { itemId: 'boots_steel', chance: 0.05 },
      { itemId: 'pot_hp_med', chance: 0.16 },
    ],
  },
  mist_wraith: {
    id: 'mist_wraith', name: 'Roh Kabut Perak', spriteKey: 'mob_lich', level: 6, tier: 'normal', ai: 'caster',
    maxHp: 105, atk: 12, mag: 26, def: 9, agi: 12, range: 3, expReward: 102, jobExpReward: 78, goldMin: 28, goldMax: 48,
    isUndead: true,
    statusOnHit: { type: 'slow', chance: 0.38, turns: 2, power: 1 },
    drops: [
      { itemId: 'pot_mp_small', chance: 0.28 },
      { itemId: 'arm_robe_mystic', chance: 0.04 },
      { itemId: 'key_silver', chance: 0.1 },
    ],
  },

  // === RERUNTUHAN KUNO LT. 2 (Tier 3+: Lv 10-12) ===
  crypt_sentinel: {
    id: 'crypt_sentinel', name: 'Pengawal Makam Kuno', spriteKey: 'mob_cursed_knight', level: 11, tier: 'elite', ai: 'melee',
    maxHp: 285, atk: 45, mag: 18, def: 23, agi: 12, range: 1, expReward: 245, jobExpReward: 180, goldMin: 72, goldMax: 120,
    isUndead: true,
    statusOnHit: { type: 'curse', chance: 0.35, turns: 3, power: 10 },
    drops: [
      { itemId: 'mat_bone_shard', chance: 0.55 },
      { itemId: 'key_gold', chance: 0.16 },
      { itemId: 'wpn_sword_silver', chance: 0.08 },
    ],
  },

  // === DATARAN SALJU UTARA (Tier 4: Lv 13-15) ===
  frost_wraith: {
    id: 'frost_wraith', name: 'Hantu Es Utara', spriteKey: 'mob_lich', level: 13, tier: 'normal', ai: 'caster',
    maxHp: 245, atk: 22, mag: 55, def: 19, agi: 14, range: 4, expReward: 275, jobExpReward: 205, goldMin: 70, goldMax: 118,
    isUndead: true,
    statusOnHit: { type: 'freeze', chance: 0.25, turns: 1, power: 1 },
    drops: [
      { itemId: 'pot_mp_small', chance: 0.32 },
      { itemId: 'helm_crown_sage', chance: 0.05 },
      { itemId: 'key_gold', chance: 0.12 },
    ],
  },
  frost_golem: {
    id: 'frost_golem', name: 'Golem Salju Purba', spriteKey: 'mob_golem', level: 14, tier: 'elite', ai: 'melee',
    maxHp: 370, atk: 56, mag: 24, def: 30, agi: 9, range: 1, expReward: 340, jobExpReward: 250, goldMin: 95, goldMax: 155,
    statusOnHit: { type: 'slow', chance: 0.45, turns: 3, power: 1 },
    drops: [
      { itemId: 'mat_iron_ore', chance: 0.6 },
      { itemId: 'arm_plate_royal', chance: 0.07 },
      { itemId: 'pot_hp_large', chance: 0.25 },
    ],
  },
  frost_king: {
    id: 'frost_king', name: 'Raja Salju Boreas', spriteKey: 'mob_cursed_knight', level: 15, tier: 'boss', ai: 'boss',
    maxHp: 650, atk: 62, mag: 54, def: 28, agi: 15, range: 3, expReward: 650, jobExpReward: 480, goldMin: 320, goldMax: 460,
    statusOnHit: { type: 'freeze', chance: 0.35, turns: 1, power: 1 },
    drops: [
      { itemId: 'key_ancient', chance: 0.85 },
      { itemId: 'wpn_hammer_titan', chance: 0.22 },
      { itemId: 'pot_full_elixir', chance: 0.55 },
    ],
  },
};
