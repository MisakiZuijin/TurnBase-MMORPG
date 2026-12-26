import { JobId, MonsterTier, Rarity, SelectablePassiveEffect, Stats } from '../types/game';

/**
 * Centralized Balance & Formula Configuration for Arthelgard of Valdris.
 * All combat, stat, progression, passive, gacha, and economy formulas derive from this single source of truth.
 */

// ============================================================================
// 1. AUDIO & SETTINGS
// ============================================================================
export const AUDIO_BASE_GAIN_BOOST = 1.5; // +50% base gain across BGM and SFX (protected by compressor)

export interface AudioVolumeSettings {
  master: number; // 0..1
  bgm: number;    // 0..1
  sfx: number;    // 0..1
  muted: boolean;
}

export const DEFAULT_AUDIO_SETTINGS: AudioVolumeSettings = {
  master: 0.85,
  bgm: 0.78,
  sfx: 0.88,
  muted: false,
};

// ============================================================================
// 2. PROGRESSION, STAT POINTS & JOB ADVANCEMENT THRESHOLDS
// ============================================================================
export const LEVEL_UP_STAT_POINTS = 2;
export const LEVEL_UP_SKILL_POINTS = 2;
export const STARTER_STAT_POINTS = 5;
export const STARTER_SKILL_POINTS = 2;

export const CROSS_JOB_PASSIVE_MULT = 0.5; // Inherited innate passives from other jobs operate at 50% power

export const TIER_2_UNLOCK_LEVEL = 30;
export const TIER_3_UNLOCK_LEVEL = 50; // Hidden threshold (UI shows "Lv. ??? (Secret)")
export const TIER_3_IS_HIDDEN = true;
export const TIER_3_LOCKED_LABEL = 'Lv. ??? (Secret)';

// Dash & Speed Scaling (Exact User Spec)
export const JOB_MAX_DASH_CHARGES: Record<JobId, 1 | 2> = {
  knight: 1,
  berserker: 1,
  blacksmith: 1,
  mage: 1,
  cleric: 1,
  necromancer: 1,
  rogue: 2,
  ranger: 2,
  ronin: 2,
  bard: 2,
  alchemist: 2,
};

export const DASH_BASE_REGEN_SEC = 5.0; // Base 5.0s regen per 1 Dash charge
export const DASH_SPEED_REDUCTION_PER_10_SPD = 0.1; // Every 10 Speed reduces Dash regen by 0.1s
export const ATK_SPEED_REDUCTION_PER_10_SPD = 0.05; // Every 10 Speed reduces Basic Attack CD by 0.05s

/** Exact Dash regen time: 5.0s base minus 0.1s for every 10 Speed (minimum 1.2s). */
export function calcDashRegenSec(speed: number): number {
  const steps = Math.floor(Math.max(0, speed) / 10);
  return Math.max(1.2, Number((DASH_BASE_REGEN_SEC - steps * DASH_SPEED_REDUCTION_PER_10_SPD).toFixed(2)));
}

/** Exact Basic Attack cooldown reduction: 0.05s faster for every 10 Speed. */
export function calcSpeedAttackReductionSec(speed: number): number {
  const steps = Math.floor(Math.max(0, speed) / 10);
  return Number((steps * ATK_SPEED_REDUCTION_PER_10_SPD).toFixed(3));
}

// Uniform Base Move Speed & Water / Ground Loot Constants
export const BASE_PLAYER_MOVE_SPEED = 4.1;     // Uniform base tiles/sec for all jobs
export const MOVE_SPEED_PCT_PER_4_SPD = 0.01;  // +1% move speed per 4 Speed (modest scaling)
export const WATER_MOVE_SPEED_MULT = 0.65;     // -35% move speed when wading through water
export const GROUND_LOOT_DESPAWN_MS = 60_000;  // Uncollected ground drops despawn after 60s

/** Calculates real-time player movement speed (uniform base across all jobs, +1% per 4 Speed). */
export function calcPlayerMoveSpeed(speed: number, inWater: boolean, isSlowed: boolean): number {
  const speedMult = 1 + Math.floor(Math.max(0, speed) / 4) * MOVE_SPEED_PCT_PER_4_SPD;
  const waterMult = inWater ? WATER_MOVE_SPEED_MULT : 1.0;
  const slowMult = isSlowed ? 0.65 : 1.0;
  return BASE_PLAYER_MOVE_SPEED * speedMult * waterMult * slowMult;
}

/**
 * Consumable potion cooldown (1.0s - 2.5s) scaled by restoration/potency tier.
 * Higher healing / full elixirs carry longer cooldowns to prevent spam.
 */
export function getConsumablePotionCooldownSec(tpl: {
  id?: string;
  category?: string;
  rarity?: Rarity;
  healHp?: number;
  healMp?: number;
  healStamina?: number;
  cureStatus?: unknown[];
  applyBuff?: unknown;
}): number {
  if (tpl.id === 'pot_full_elixir' || (tpl.healHp || 0) >= 999) return 2.5;
  const hp = tpl.healHp || 0;
  const mp = tpl.healMp || 0;
  const stm = tpl.healStamina || 0;
  if (hp >= 300 || mp >= 110 || tpl.rarity === 'epic') return 2.3;
  if (hp >= 150 || (hp >= 100 && !!tpl.applyBuff) || tpl.rarity === 'rare') return 1.9;
  if (hp >= 100 || mp >= 70 || !!tpl.applyBuff) return 1.6;
  if (tpl.cureStatus && tpl.cureStatus.length > 0) return 1.2;
  if (stm >= 50 || hp >= 60 || mp >= 40) return 1.2;
  return 1.0;
}

/**
 * Throwable potion cooldown (4.0s - 5.0s) based on flask damage/rarity.
 */
export function getThrowablePotionCooldownSec(tpl: {
  rarity?: Rarity;
  throwable?: { damage: number; aoeRadius: number };
}): number {
  if (!tpl.throwable) return 4.5;
  if (tpl.rarity === 'epic' || tpl.rarity === 'legendary' || tpl.throwable.damage >= 60) return 5.0;
  if (tpl.throwable.damage >= 42 || tpl.throwable.aoeRadius >= 2) return 4.5;
  return 4.0;
}

// Skill unlock Job Level thresholds (higher curve for mid/late tiers)
export const SKILL_TIER_UNLOCK_JLV: Record<1 | 2 | 3 | 4 | 5, number> = {
  1: 1,
  2: 5,
  3: 9,
  4: 14,
  5: 20,
};

// Base MP increase per skill tree tier (+5 to +10 MP across active skills)
export const SKILL_TIER_MP_SURCHARGE: Record<1 | 2 | 3 | 4 | 5, number> = {
  1: 5,
  2: 6,
  3: 7,
  4: 8,
  5: 10,
};

// Physical skill Stamina consumption & Out-of-Battle MP regeneration
export const PHYSICAL_SKILL_STM_MULT = 1.65;
export const MARTIAL_UTILITY_STM_MULT = 1.35;
export const HYBRID_PHYSICAL_STM_MULT = 1.25;
export const OUT_OF_BATTLE_MP_REGEN_CAP_RATIO = 0.5; // Passive out-of-battle MP regen caps at 50% of Max MP

export function calcEffectiveSkillStaminaCost(
  skill: {
    staminaCost: number;
    damageType?: string;
    scalingStat?: string;
    treeTier?: number;
    aoeRadius?: number;
  },
  rank: number,
): number {
  const baseStm = Math.max(0, skill.staminaCost || 0);
  const tier = Math.max(1, Math.min(5, skill.treeTier || 1));
  const extraRank = Math.max(0, rank - 1);
  const aoeBonus = (skill.aoeRadius || 0) > 0 ? 3 : 0;
  const isPhysicalStat =
    skill.scalingStat === 'str' ||
    skill.scalingStat === 'dex' ||
    skill.scalingStat === 'vit' ||
    skill.scalingStat === 'agi';

  // Balanced physical skill Stamina cost (sustainable with in-combat Stamina regen)
  if (skill.damageType === 'physical') {
    const scaled = Math.max(12, Math.round(baseStm * PHYSICAL_SKILL_STM_MULT));
    return Math.round(scaled + (tier - 1) * 2.5 + aoeBonus + Math.floor(extraRank * 0.7));
  }

  // Non-damaging martial stances / shields / taunts using physical stats
  if (!skill.damageType && isPhysicalStat && baseStm > 0) {
    const scaled = Math.max(8, Math.round(baseStm * MARTIAL_UTILITY_STM_MULT));
    return scaled + (tier - 1) * 1 + Math.floor(extraRank * 0.5);
  }

  // Hybrid physical-weapon skills with elemental/holy/poison damage
  if ((skill.scalingStat === 'str' || skill.scalingStat === 'dex') && baseStm > 0) {
    const scaled = Math.max(8, Math.round(baseStm * HYBRID_PHYSICAL_STM_MULT));
    return scaled + (tier - 1) * 1 + (aoeBonus > 0 ? 2 : 0) + Math.floor(extraRank * 0.4);
  }

  return baseStm;
}

export function calcOutOfBattleMpRegen(
  maxMp: number,
  wis: number,
  hasMagePassive: boolean,
  isSafeZone: boolean,
  regenFactor: number,
): number {
  const pctStep = Math.max(2, Math.round(maxMp * (isSafeZone ? 0.035 : 0.025)));
  const wisBonus = Math.floor(Math.max(0, wis) / 10);
  const mageBonus = hasMagePassive ? 2 : 0;
  return Math.max(1, Math.round((pctStep + wisBonus + mageBonus) * regenFactor));
}

// ============================================================================
// 3. JOB BASE SPEED, SURVIVAL CAPACITIES & CRIT SCALING
// ============================================================================
// Uniform base speed across all jobs (speed diverges via AGI, armor, and passives)
export const JOB_BASE_SPEED: Record<JobId, number> = {
  knight: 18,
  blacksmith: 18,
  berserker: 18,
  cleric: 18,
  necromancer: 18,
  alchemist: 18,
  mage: 18,
  bard: 18,
  ranger: 18,
  ronin: 18,
  rogue: 18,
};

export const BASE_SURVIVAL_CAP = 100;

export const JOB_SURVIVAL_BONUS: Record<JobId, { hunger: number; thirst: number }> = {
  berserker: { hunger: 50, thirst: 50 },
  knight: { hunger: 45, thirst: 45 },
  blacksmith: { hunger: 45, thirst: 40 },
  ranger: { hunger: 40, thirst: 40 },
  ronin: { hunger: 40, thirst: 40 },
  rogue: { hunger: 35, thirst: 35 },
  bard: { hunger: 30, thirst: 35 },
  alchemist: { hunger: 30, thirst: 35 },
  cleric: { hunger: 30, thirst: 30 },
  mage: { hunger: 25, thirst: 30 },
  necromancer: { hunger: 25, thirst: 25 },
};

export function getMaxHungerForJob(jobId: JobId): number {
  return BASE_SURVIVAL_CAP + (JOB_SURVIVAL_BONUS[jobId]?.hunger ?? 30);
}

export function getMaxThirstForJob(jobId: JobId): number {
  return BASE_SURVIVAL_CAP + (JOB_SURVIVAL_BONUS[jobId]?.thirst ?? 30);
}

export const CRIT_FOCUSED_JOBS: ReadonlySet<JobId> = new Set<JobId>(['rogue', 'ranger', 'bard', 'ronin']);

// ============================================================================
// 4. CORE DERIVED STAT FORMULAS (SINGLE SOURCE OF TRUTH)
// ============================================================================
export const SPEED_AGI_DIVISOR = 3;    // +1 Speed per 3 AGI
export const DEF_VIT_DIVISOR = 2;      // +1 DEF per 2 VIT
export const PHYS_DMG_PER_STR = 2;     // +2 Physical DMG per 1 STR
export const MAG_DMG_PER_INT = 3;      // +3 Magic DMG per 1 INT
export const BASE_CRIT_CHANCE = 5;     // 5% base CRIT rate
export const BASE_CRIT_DMG_PCT = 125;  // 125% base CRIT damage
export const GATHER_STAMINA_COST_PCT = 0.075; // 7.5% of maxStamina per Mining / Harvesting action

export function calcSpeedStat(jobId: JobId, agi: number, bonusSpeed = 0): number {
  const base = JOB_BASE_SPEED[jobId] ?? 18;
  return base + Math.floor(Math.max(0, agi) / SPEED_AGI_DIVISOR) + bonusSpeed;
}

export function calcVitDefense(vit: number): number {
  return Math.floor(Math.max(0, vit) / DEF_VIT_DIVISOR);
}

export function calcPhysicalPowerFromStats(str: number, dex: number): number {
  return str * PHYS_DMG_PER_STR + Math.floor(dex * 0.4);
}

export function calcMagicPowerFromStats(intStat: number, wis: number): number {
  return intStat * MAG_DMG_PER_INT + Math.floor(wis * 0.5);
}

/**
 * Base CRIT = 5%, Base CRIT DMG = 125%.
 * - Crit-focused jobs (Assassin, Ranger, Minstrel):
 *   +1% CR per 20 DEX & +1% CR per 15 LUK | +1% CD per 25 DEX & +1% CD per 20 LUK.
 * - Other jobs (+10 points per 1% step):
 *   +1% CR per 30 DEX & +1% CR per 25 LUK | +1% CD per 35 DEX & +1% CD per 30 LUK.
 */
export function calcBaseCritAndCritDmg(
  jobId: JobId,
  dex: number,
  luk: number,
): { critChance: number; critDmgPct: number; dexPerStep: number } {
  const safeDex = Math.max(0, dex);
  const safeLuk = Math.max(0, luk);
  if (CRIT_FOCUSED_JOBS.has(jobId)) {
    const crFromDex = Math.floor(safeDex / 20);
    const crFromLuk = Math.floor(safeLuk / 15);
    const cdFromDex = Math.floor(safeDex / 25);
    const cdFromLuk = Math.floor(safeLuk / 20);
    const critChance = BASE_CRIT_CHANCE + crFromDex + crFromLuk;
    const critDmgPct = BASE_CRIT_DMG_PCT + cdFromDex + cdFromLuk;
    return { critChance, critDmgPct, dexPerStep: 20 };
  }
  const crFromDex = Math.floor(safeDex / 30);
  const crFromLuk = Math.floor(safeLuk / 25);
  const cdFromDex = Math.floor(safeDex / 35);
  const cdFromLuk = Math.floor(safeLuk / 30);
  const critChance = BASE_CRIT_CHANCE + crFromDex + crFromLuk;
  const critDmgPct = BASE_CRIT_DMG_PCT + cdFromDex + cdFromLuk;
  return { critChance, critDmgPct, dexPerStep: 30 };
}

// ============================================================================
// 5. BUFF COOLDOWN & CATEGORY STACKING RULES
// ============================================================================
export const BUFF_POST_EXPIRY_COOLDOWN_MINOR = 1; // 1 turn after minor/utility buff ends
export const BUFF_POST_EXPIRY_COOLDOWN_MAJOR = 2; // 2 turns after major combat buff ends
export const MAX_BUFF_STACK_CAP_PCT = 35;         // Max +35% temporary stat buff cap across stacked sources

// ============================================================================
// 6. COMBAT TUNING: ENEMY ATK/DEF SCALING, SOLO ENCOUNTER BONUS & EXP CURVE
// ============================================================================
export const SOLO_ENCOUNTER_ATK_BONUS_MIN = 3;
export const SOLO_ENCOUNTER_ATK_BONUS_MAX = 4;

// Base EXP vs Job EXP balance:
// Base Level progresses steadily while Job Level requires higher EXP thresholds and receives lower Job EXP income.
export const MONSTER_BASE_EXP_MULT = 0.78;
export const MONSTER_JOB_EXP_MULT = 0.54;
export const QUEST_JOB_EXP_MULT = 0.72;

// Boss & Mini-Boss EXP adjustments: exempt from level-gap EXP penalty + modest fair base EXP boost
export const MINI_BOSS_EXP_BONUS_MULT = 1.22; // +22% base EXP for Mini-Bosses
export const BOSS_EXP_BONUS_MULT = 1.34;      // +34% base EXP for Bosses

// Higher-level monster bonus EXP (+5% per level above player, capped at +25%)
export const HIGHER_LEVEL_EXP_BONUS_PER_LEVEL_PCT = 5;
export const HIGHER_LEVEL_EXP_BONUS_MAX_PCT = 25;

export function calcRequiredBaseExp(level: number): number {
  const lv = Math.max(1, Math.min(100, Math.round(level)));
  return Math.round(150 + (lv - 1) * 100 + Math.pow(lv - 1, 2) * 50);
}

export function calcRequiredJobExp(jobLevel: number): number {
  const lv = Math.max(1, Math.min(100, Math.round(jobLevel)));
  return Math.round(240 + (lv - 1) * 185 + Math.pow(lv - 1, 2) * 85);
}

export function rollSoloEncounterAtkBonus(initialEnemyCount: number): number {
  if (initialEnemyCount !== 1) return 0;
  return (
    SOLO_ENCOUNTER_ATK_BONUS_MIN +
    Math.floor(Math.random() * (SOLO_ENCOUNTER_ATK_BONUS_MAX - SOLO_ENCOUNTER_ATK_BONUS_MIN + 1))
  );
}

/**
 * Monster damage scaling by level & tier (stronger Mini-Bosses & Bosses balanced with higher drop rates):
 * - Normal mobs: +22% base power plus +5..+8 (Lv.1-5) or +13..+22 (Lv.>5)
 * - Mini-Bosses (elite): +42% base power plus +28..+48
 * - Bosses (boss): +52% base power plus +40..+86
 */
export function calcScaledEnemyAttack(basePower: number, level: number, tier: MonsterTier): number {
  if (basePower <= 0) return 0;
  const powerMult = tier === 'boss' ? 1.52 : tier === 'elite' ? 1.42 : 1.22;
  const scaledBase = Math.round(basePower * powerMult);
  let bonus = 0;
  if (tier === 'boss') {
    const t = Math.min(1, Math.max(0, (level - 4) / 46));
    bonus = 40 + Math.round(t * 46); // +40..+86
  } else if (tier === 'elite') {
    const t = Math.min(1, Math.max(0, (level - 5) / 35));
    bonus = 28 + Math.round(t * 20); // +28..+48
  } else if (level > 5) {
    const t = Math.min(1, Math.max(0, (level - 6) / 34));
    bonus = 13 + Math.round(t * 9); // +13..+22
  } else {
    const t = Math.min(1, Math.max(0, (level - 1) / 4));
    bonus = 5 + Math.round(t * 3); // +5..+8
  }
  return scaledBase + bonus;
}

export const ENEMY_EXTRA_BASE_DEF_BONUS = 16;
export const ENEMY_EXTRA_HP_MULT = 1.42;
export const ENEMY_BASE_DODGE_CHANCE = 5; // 5% base enemy dodge rate
export const MINI_BOSS_DROP_RATE_BONUS = 0.06; // +6% flat drop rate boost for Mini-Bosses
export const BOSS_DROP_RATE_BONUS = 0.09;      // +9% flat drop rate boost for Bosses

export function calcEnemyDodgeChance(isHardCC: boolean, attackerIsStealthed = false): number {
  if (isHardCC || attackerIsStealthed) return 0;
  return ENEMY_BASE_DODGE_CHANCE;
}

export function calcBoostedEnemyDef(baseDef: number, level: number, tier: MonsterTier): number {
  // Raised enemy DEF, especially for Mini-Bosses & Bosses
  const pctBoost = tier === 'boss' ? 0.68 : tier === 'elite' ? 0.58 : 0.4;
  const levelFlat =
    level >= 40 ? 14 : level >= 30 ? 11 : level >= 20 ? 9 : level >= 10 ? 7 : level > 5 ? 5 : 4;
  const tierFlat = tier === 'boss' ? 18 : tier === 'elite' ? 11 : 2;
  const extraFlat = 12 + Math.round(Math.min(1, Math.max(0, (level - 1) / 44)) * 7); // +12..+19
  return Math.round(baseDef * (1 + pctBoost)) + levelFlat + tierFlat + extraFlat + ENEMY_EXTRA_BASE_DEF_BONUS;
}

export function calcBoostedEnemyMaxHp(baseMaxHp: number, tier: MonsterTier): number {
  // Slightly buffed HP pools for Mini-Bosses & Bosses to pair with capped 15% base shield regen
  const baseMult = tier === 'boss' ? 2.18 : tier === 'elite' ? 1.94 : 1.28;
  return Math.max(35, Math.round(baseMaxHp * baseMult * ENEMY_EXTRA_HP_MULT));
}

export interface ShieldBearerMobProfile {
  skillId: string;
  skillName: string;
  shieldPct: number;        // Active Skill Shield strength (% of mob maxHp) — CANNOT regenerate
  openingShieldPct?: number; // Starting innate base guard shield upon spawning (% of mob maxHp)
  defBuffPct?: number;      // Optional DEF% boost paired with shield activation
  color: string;
}

// Real-Time Action RPG Core Constants
export const WORLD_TIME_SCALE = 12; // 1 real second = 12 in-game seconds
export const OUT_OF_COMBAT_REGEN_DELAY_MS = 5000; // 5 real seconds out of battle required before HP/MP regen starts
export const CAMPFIRE_REGEN_MULT = 2.5; // 2.5x base hero regen near Campfire or inside Safe Town
export const BOSS_SHIELD_REGEN_PCT = 0.03; // Boss & Mini-Boss base shield regen per tick
export const BOSS_SHIELD_REGEN_MAX_RATIO = 0.15; // Base shield regen is strictly capped at 15% of total maxShield
export const BOSS_SHIELD_REGEN_INTERVAL_SEC = 3.5; // Every 3.5 real seconds
export const MOB_SHIELD_SKILL_MULT = 2.15; // Raised base shield skill strength for all shield-bearing mobs
export const DOT_DAMAGE_SCALE = 0.72; // Global -28% tuning on Poison, Bleed, and Burn DoT ticks for both players & monsters

export function scaleDotPower(rawPower: number): number {
  return Math.max(1, Math.round(rawPower * DOT_DAMAGE_SCALE));
}

// Chest Regeneration (12 in-game hours; random tier for normal chests, fixed tier for dungeon boss chests)
export const CHEST_REGEN_WORLD_HOURS = 12;
export const CHEST_REGEN_WORLD_SECONDS = CHEST_REGEN_WORLD_HOURS * 3600;

// Multiplayer & Mixed NPC Party Cap (up to 3 total members: e.g. 3 Players, 2 Players + 1 NPC, or 1 Player + 2 NPCs)
export const MAX_PARTY_TOTAL_MEMBERS = 3;
export const MAX_PARTY_PLAYERS = 3;

// Overworld (non-dungeon) Boss Random Respawn Window: 3 to 8 real minutes (random, well under 1 hour)
export const OVERWORLD_BOSS_RESPAWN_MIN_MS = 3 * 60 * 1000;
export const OVERWORLD_BOSS_RESPAWN_MAX_MS = 8 * 60 * 1000;

export function rollOverworldBossRespawnDelayMs(): number {
  return (
    OVERWORLD_BOSS_RESPAWN_MIN_MS +
    Math.floor(Math.random() * (OVERWORLD_BOSS_RESPAWN_MAX_MS - OVERWORLD_BOSS_RESPAWN_MIN_MS + 1))
  );
}

// Inventory Bag Capacity & Stack Rules
export const MAX_ITEM_STACK = 30;
export const DEFAULT_STARTER_BAG_ID = 'bag_lv1_pouch';
export const FALLBACK_BAG_SLOTS = 24;

// Passive (Non-Aggressive) monster template IDs: roam peacefully and only fight back when attacked!
export const PASSIVE_MOB_TEMPLATES: ReadonlySet<string> = new Set([
  'slime',
  'boar',
  'coral_crab',
  'sea_turtle',
  'forest_sprite',
  'mist_wisp',
  'swamp_toad',
  'dune_scarab',
  'snow_hare',
  'crystal_beetle',
  'canopy_myconid',
  'ember_sprite',
  'astral_wisp',
  'briar_treant',
]);

export function getMobBehavior(templateId: string, tier: MonsterTier): 'aggressive' | 'passive' {
  if (tier === 'boss' || tier === 'elite') return 'aggressive';
  if (PASSIVE_MOB_TEMPLATES.has(templateId)) return 'passive';
  // Deterministic fallback for calm creatures by naming keyword
  if (/(slime|boar|crab|toad|scarab|beetle|wisp|sprite|myconid|treant|stag|deer|turtle)/i.test(templateId)) {
    return 'passive';
  }
  return 'aggressive';
}

/**
 * Computes raised innate Base Shield for Bosses, Mini-Bosses, and Shield-Bearing Mobs.
 * - Bosses: 68%–85% of maxHp (regenerates 5% of maxShield per tick)
 * - Mini-Bosses (Elite): 50%–64% of maxHp (regenerates 5% of maxShield per tick)
 * - Normal Shield-Bearing Mobs: guaranteed sturdy innate Base Shield (34%–50% of maxHp)
 */
export function calcMobInnateBaseShield(
  maxHp: number,
  tier: MonsterTier,
  level: number,
  templateId: string,
): number {
  const lvScale = Math.min(1, Math.max(0, (level - 1) / 45));
  if (tier === 'boss') {
    const pct = 0.76 + lvScale * 0.19; // 76%..95% of maxHp
    return Math.max(200, Math.round(maxHp * pct));
  }
  if (tier === 'elite') {
    const pct = 0.58 + lvScale * 0.16; // 58%..74% of maxHp
    return Math.max(130, Math.round(maxHp * pct));
  }
  const prof = SHIELD_BEARER_MOB_PROFILES[templateId];
  if (prof) {
    const basePct = Math.max(0.34, (prof.openingShieldPct ?? 0.16) * 2.35);
    return Math.max(55, Math.round(maxHp * Math.min(0.5, basePct + lvScale * 0.08)));
  }
  return 0;
}

export function calcMobSkillShieldAmount(
  maxHp: number,
  tier: MonsterTier,
  baseShieldPct: number,
): number {
  const tierBonus = tier === 'boss' ? 0.26 : tier === 'elite' ? 0.18 : 0.08;
  return Math.max(55, Math.round(maxHp * (baseShieldPct * MOB_SHIELD_SKILL_MULT + tierBonus)));
}

// Unique armored, guardian, and arcane mobs across zones capable of deploying damage-absorbing Shields
export const SHIELD_BEARER_MOB_PROFILES: Record<string, ShieldBearerMobProfile> = {
  coral_crab: {
    skillId: 'ms_coral_shield',
    skillName: 'Coral Carapace Shield',
    shieldPct: 0.24,
    color: '#38bdf8',
  },
  goblin_shaman: {
    skillId: 'ms_totem_ward',
    skillName: 'Ironfang Totem Ward',
    shieldPct: 0.18,
    color: '#22d3ee',
  },
  skeleton_warrior: {
    skillId: 'ms_bone_aegis',
    skillName: 'Bone Buckler Aegis',
    shieldPct: 0.19,
    defBuffPct: 16,
    color: '#60a5fa',
  },
  stone_guardian: {
    skillId: 'ms_granite_aegis',
    skillName: 'Granite Fortress Shield',
    shieldPct: 0.22,
    openingShieldPct: 0.12,
    defBuffPct: 20,
    color: '#38bdf8',
  },
  crypt_sentinel: {
    skillId: 'ms_tomb_ward',
    skillName: 'Runic Tomb Barrier',
    shieldPct: 0.2,
    openingShieldPct: 0.12,
    color: '#818cf8',
  },
  frost_golem: {
    skillId: 'ms_glacier_barrier',
    skillName: 'Glacier Barrier',
    shieldPct: 0.22,
    openingShieldPct: 0.13,
    defBuffPct: 20,
    color: '#38bdf8',
  },
  magma_golem: {
    skillId: 'ms_obsidian_shell',
    skillName: 'Obsidian Aegis',
    shieldPct: 0.22,
    openingShieldPct: 0.14,
    defBuffPct: 20,
    color: '#fb923c',
  },
  citadel_warden: {
    skillId: 'ms_citadel_barrier',
    skillName: 'Abyssal Bastion Shield',
    shieldPct: 0.23,
    openingShieldPct: 0.14,
    defBuffPct: 22,
    color: '#60a5fa',
  },
  moss_titan: {
    skillId: 'ms_barkstone_shield',
    skillName: 'Barkstone Barrier',
    shieldPct: 0.22,
    openingShieldPct: 0.12,
    color: '#4ade80',
  },
  prism_mage: {
    skillId: 'ms_prism_ward',
    skillName: 'Prismatic Mana Shield',
    shieldPct: 0.2,
    color: '#38bdf8',
  },
  prism_golem: {
    skillId: 'ms_prism_aegis',
    skillName: 'Refracted Crystal Aegis',
    shieldPct: 0.24,
    openingShieldPct: 0.14,
    color: '#22d3ee',
  },
  cinder_knight: {
    skillId: 'ms_ember_aegis',
    skillName: 'Ember Buckler Shield',
    shieldPct: 0.2,
    openingShieldPct: 0.1,
    color: '#fb923c',
  },
  caldera_titan: {
    skillId: 'ms_molten_bulwark',
    skillName: 'Molten Forge Bulwark',
    shieldPct: 0.24,
    openingShieldPct: 0.14,
    color: '#f97316',
  },
  drake_champion: {
    skillId: 'ms_dragonscale_ward',
    skillName: 'Dragonscale Ward',
    shieldPct: 0.22,
    openingShieldPct: 0.13,
    color: '#f59e0b',
  },
  astral_sentinel: {
    skillId: 'ms_starlight_aegis',
    skillName: 'Starlight Aegis',
    shieldPct: 0.21,
    openingShieldPct: 0.11,
    color: '#38bdf8',
  },
  celestial_golem: {
    skillId: 'ms_celestial_barrier',
    skillName: 'Starforged Barrier',
    shieldPct: 0.24,
    openingShieldPct: 0.15,
    color: '#60a5fa',
  },
  void_knight: {
    skillId: 'ms_void_aegis',
    skillName: 'Voidplate Shield',
    shieldPct: 0.22,
    openingShieldPct: 0.12,
    color: '#c084fc',
  },
  void_behemoth: {
    skillId: 'ms_void_bulwark',
    skillName: 'Voidborn Barrier',
    shieldPct: 0.25,
    openingShieldPct: 0.15,
    color: '#a855f7',
  },
  harbor_brigand: {
    skillId: 'ms_brigand_buckler',
    skillName: 'Iron Buckler Brace',
    shieldPct: 0.19,
    defBuffPct: 16,
    color: '#60a5fa',
  },
  briar_treant: {
    skillId: 'ms_briar_bark',
    skillName: 'Bramble Bark Shield',
    shieldPct: 0.2,
    defBuffPct: 18,
    color: '#4ade80',
  },
  mist_wisp: {
    skillId: 'ms_mist_barrier',
    skillName: 'Silver Aether Barrier',
    shieldPct: 0.2,
    color: '#38bdf8',
  },
  ruin_gargoyle: {
    skillId: 'ms_gargoyle_shell',
    skillName: 'Petrified Stone Shell',
    shieldPct: 0.22,
    openingShieldPct: 0.11,
    defBuffPct: 20,
    color: '#94a3b8',
  },
  sand_gargoyle: {
    skillId: 'ms_sunstone_aegis',
    skillName: 'Sunstone Aegis',
    shieldPct: 0.22,
    openingShieldPct: 0.12,
    defBuffPct: 20,
    color: '#f59e0b',
  },
  canopy_myconid: {
    skillId: 'ms_spore_veil',
    skillName: 'Mycelial Spore Veil',
    shieldPct: 0.2,
    color: '#4ade80',
  },
  crystal_gargoyle: {
    skillId: 'ms_prism_carapace',
    skillName: 'Prismatic Wing Aegis',
    shieldPct: 0.23,
    openingShieldPct: 0.13,
    defBuffPct: 22,
    color: '#22d3ee',
  },
  void_mimic: {
    skillId: 'ms_mimic_lid',
    skillName: 'Ironbound Vault Seal',
    shieldPct: 0.24,
    openingShieldPct: 0.12,
    defBuffPct: 22,
    color: '#c084fc',
  },
};

// ============================================================================
// 7. MERCENARY SCALING & ECONOMY
// ============================================================================
export function calcMercenaryLevel(playerMainLevel: number, offset: -1 | 0 | 1): number {
  return Math.max(1, playerMainLevel + offset);
}

export function calcMercenaryRentCost(mercLevel: number): number {
  const lv = Math.max(1, mercLevel);
  return 40 + lv * 25 + Math.floor(Math.pow(lv, 1.35) * 4);
}

export function calcMercenaryUpgradeCost(mercLevel: number, currentUpgradeRank: number): number {
  const lv = Math.max(1, mercLevel);
  return Math.floor((35 + lv * 18) * (1 + currentUpgradeRank * 0.45));
}

// ============================================================================
// 8. GEAR BRACKETS (LV 1-50), UNIFIED RARITY GACHA & CR/CD REGULATION
// ============================================================================
export const GEAR_LEVEL_BRACKETS = [1, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50] as const;

export const RARITY_GACHA_TABLE: { rarity: Rarity; weight: number }[] = [
  { rarity: 'common', weight: 50 },
  { rarity: 'uncommon', weight: 28 },
  { rarity: 'rare', weight: 14 },
  { rarity: 'epic', weight: 6 },
  { rarity: 'legendary', weight: 2 },
];

export const RARITY_ALL_STAT_BONUS_PCT: Record<Rarity, number> = {
  common: 0,
  uncommon: 10,
  rare: 20,
  epic: 30,
  legendary: 40,
};

export const RARITY_CR_CD_RANGES: Record<
  Rarity,
  { crMin: number; crMax: number; cdMin: number; cdMax: number }
> = {
  common: { crMin: 0, crMax: 0, cdMin: 0, cdMax: 0 },
  uncommon: { crMin: 0, crMax: 0, cdMin: 0, cdMax: 0 },
  rare: { crMin: 1, crMax: 2, cdMin: 1, cdMax: 2 },
  epic: { crMin: 1, crMax: 4, cdMin: 2, cdMax: 6 },
  legendary: { crMin: 5, crMax: 9, cdMin: 7, cdMax: 13 },
};

export function getGearGradeFromLevel(minLevel = 1): number {
  const lv = Math.max(1, minLevel);
  return Math.max(1, Math.min(10, Math.ceil(lv / 5)));
}

export function getGearStatRollRange(grade: number): { minPct: number; maxPct: number } {
  const g = Math.max(1, Math.min(10, grade));
  const shift = (g - 1) * 2;
  return {
    minPct: 1 + shift,
    maxPct: 10 + shift,
  };
}

export function rollUnifiedRarity(luckBonus = 0): Rarity {
  // Subtle luck weighting keeps base distribution faithful (50/28/14/6/2)
  const luckShift = Math.min(6, Math.max(0, luckBonus * 0.08));
  const table = [
    { rarity: 'common' as Rarity, weight: Math.max(38, 50 - luckShift) },
    { rarity: 'uncommon' as Rarity, weight: 28 },
    { rarity: 'rare' as Rarity, weight: 14 + luckShift * 0.55 },
    { rarity: 'epic' as Rarity, weight: 6 + luckShift * 0.32 },
    { rarity: 'legendary' as Rarity, weight: 2 + luckShift * 0.13 },
  ];
  const total = table.reduce((acc, e) => acc + e.weight, 0);
  let r = Math.random() * total;
  for (const entry of table) {
    r -= entry.weight;
    if (r <= 0) return entry.rarity;
  }
  return 'common';
}

export function rollRarityCrCd(rarity: Rarity): { bonusCrit: number; bonusCritDmg: number } {
  const range = RARITY_CR_CD_RANGES[rarity];
  if (range.crMax <= 0 && range.cdMax <= 0) {
    return { bonusCrit: 0, bonusCritDmg: 0 };
  }
  const bonusCrit =
    range.crMin + Math.floor(Math.random() * (range.crMax - range.crMin + 1));
  const bonusCritDmg =
    range.cdMin + Math.floor(Math.random() * (range.cdMax - range.cdMin + 1));
  return { bonusCrit, bonusCritDmg };
}

export function rollGearBonusPct(minLevel = 1): { grade: number; rollPct: number } {
  const grade = getGearGradeFromLevel(minLevel);
  const { minPct, maxPct } = getGearStatRollRange(grade);
  const rollPct = minPct + Math.floor(Math.random() * (maxPct - minPct + 1));
  return { grade, rollPct };
}

// ============================================================================
// 9. SINGLE SOURCE OF TRUTH FOR INNATE & SELECTABLE PASSIVES
// ============================================================================
export interface InnatePassiveEffect extends SelectablePassiveEffect {
  flatDef?: number;
  flatMaxHp?: number;
  flatMaxMp?: number;
  flatSpeed?: number;
  potionPowerPct?: number;
  craftBonusPct?: number;
  partyAuraPct?: number;
  lowHpAtkPct?: number; // Berserker bonus ATK when below 50% HP
  undeadBonusPct?: number;
}

/**
 * Exact numerical effects of every Job's Signature / Innate Passive.
 * Used BOTH by getDerivedStats / combat engine AND to auto-generate UI descriptions.
 * When inherited cross-job, every numeric property is multiplied by CROSS_JOB_PASSIVE_MULT (0.5).
 */
export const INNATE_PASSIVE_EFFECTS: Record<JobId, InnatePassiveEffect> = {
  knight: {
    defPct: 12,
    flatMaxHp: 24,
  },
  berserker: {
    atkPct: 8,
    lowHpAtkPct: 24,
  },
  ranger: {
    atkPct: 6,
    dodgeChance: 2.5,
    flatSpeed: 2,
  },
  rogue: {
    atkPct: 8,
    critDamagePct: 16,
    dodgeChance: 3.5,
  },
  mage: {
    magPct: 12,
    mpCostReductionPct: 12,
    flatMaxMp: 18,
  },
  cleric: {
    healPowerPct: 24,
    flatMpRegen: 2,
    defPct: 6,
  },
  alchemist: {
    potionPowerPct: 30,
    statusBonusPct: 14,
    flatMaxMp: 12,
  },
  necromancer: {
    magPct: 10,
    lifeStealPct: 12,
    undeadBonusPct: 16,
  },
  blacksmith: {
    flatDef: 6,
    atkPct: 8,
    craftBonusPct: 20,
  },
  bard: {
    partyAuraPct: 12,
    goldFindPct: 18,
    expBonusPct: 10,
  },
  ronin: {
    atkPct: 10,
    critDamagePct: 12,
    flatSpeed: 3,
  },
};

function fmtVal(val: number): string {
  const rounded = Math.round(val * 10) / 10;
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
}

/**
 * Scales a passive effect object by a multiplier (e.g. 1.0 active job, 0.5 cross-job inherited).
 */
export function scalePassiveEffect<T extends object>(
  fx: T,
  multiplier = 1,
): T {
  const out: Record<string, number> = {};
  for (const [k, v] of Object.entries(fx as Record<string, unknown>)) {
    if (typeof v === 'number' && v !== 0) {
      out[k] = Math.round(v * multiplier * 10) / 10;
    }
  }
  return out as T;
}

/**
 * Generates an exact human-readable English description directly from a passive effect object.
 * Guarantees 100% parity between displayed numbers and actual applied stats.
 */
export function formatPassiveEffects(
  fx: InnatePassiveEffect | SelectablePassiveEffect,
  multiplier = 1,
): string {
  const scaled = scalePassiveEffect(fx as Record<string, number | undefined>, multiplier) as InnatePassiveEffect;
  const parts: string[] = [];

  if (scaled.atkPct) parts.push(`+${fmtVal(scaled.atkPct)}% Phys ATK`);
  if (scaled.magPct) parts.push(`+${fmtVal(scaled.magPct)}% Magic ATK`);
  if (scaled.defPct) parts.push(`+${fmtVal(scaled.defPct)}% DEF`);
  if (scaled.flatDef) parts.push(`+${fmtVal(scaled.flatDef)} DEF`);
  if (scaled.maxHpPct) parts.push(`+${fmtVal(scaled.maxHpPct)}% Max HP`);
  if (scaled.flatMaxHp) parts.push(`+${fmtVal(scaled.flatMaxHp)} Max HP`);
  if (scaled.maxMpPct) parts.push(`+${fmtVal(scaled.maxMpPct)}% Max MP`);
  if (scaled.flatMaxMp) parts.push(`+${fmtVal(scaled.flatMaxMp)} Max MP`);
  if (scaled.flatSpeed) parts.push(`+${fmtVal(scaled.flatSpeed)} Speed`);
  if (scaled.critChance) parts.push(`+${fmtVal(scaled.critChance)}% Crit Rate`);
  if (scaled.critDamagePct) parts.push(`+${fmtVal(scaled.critDamagePct)}% Crit DMG`);
  if (scaled.dodgeChance) parts.push(`+${fmtVal(scaled.dodgeChance)}% Dodge`);
  if (scaled.mpCostReductionPct) parts.push(`-${fmtVal(scaled.mpCostReductionPct)}% MP Cost`);
  if (scaled.healPowerPct) parts.push(`+${fmtVal(scaled.healPowerPct)}% Healing`);
  if (scaled.lifeStealPct) parts.push(`+${fmtVal(scaled.lifeStealPct)}% Life Steal`);
  if (scaled.statusBonusPct) parts.push(`+${fmtVal(scaled.statusBonusPct)}% Status Potency`);
  if (scaled.flatHpRegen) parts.push(`+${fmtVal(scaled.flatHpRegen)} HP Regen/s`);
  if (scaled.flatMpRegen) parts.push(`+${fmtVal(scaled.flatMpRegen)} MP Regen/s`);
  if (scaled.goldFindPct) parts.push(`+${fmtVal(scaled.goldFindPct)}% Gold Find`);
  if (scaled.expBonusPct) parts.push(`+${fmtVal(scaled.expBonusPct)}% EXP Gain`);
  if (scaled.lowHpAtkPct) parts.push(`+${fmtVal(scaled.lowHpAtkPct)}% ATK below 50% HP`);
  if (scaled.potionPowerPct) parts.push(`+${fmtVal(scaled.potionPowerPct)}% Potion Efficacy`);
  if (scaled.craftBonusPct) parts.push(`+${fmtVal(scaled.craftBonusPct)}% Forge Quality`);
  if (scaled.partyAuraPct) parts.push(`+${fmtVal(scaled.partyAuraPct)}% Party Aura`);
  if (scaled.undeadBonusPct) parts.push(`+${fmtVal(scaled.undeadBonusPct)}% Summon Power`);

  return parts.length > 0 ? parts.join(' • ') : 'No active bonus';
}

export function createEmptyStatAllocation(): Stats {
  return { str: 0, dex: 0, int: 0, vit: 0, agi: 0, wis: 0, luk: 0 };
}

// ============================================================================
// 12. MINING ORE TIERS, HERB/BERRY BUSHES & REAL-TIME REGENERATION (MINUTES)
// ============================================================================
export interface RegionalNodeSpec {
  kind:
    | 'ore_copper'
    | 'ore_iron'
    | 'ore_silver'
    | 'ore_gold'
    | 'ore_mithril'
    | 'obsidian_ore'
    | 'ore_adamantite'
    | 'herb_bush'
    | 'berry_bush'
    | 'alch_bush'
    | 'rare_bush';
  nodeCategory: 'ore' | 'bush';
  tier: 1 | 2 | 3 | 4 | 5;
  name: string;
  itemId: string;
  secondaryItemId?: string;
  minDanger: number;
  maxDanger: number;
  weight: number;
  preferredBiomes?: string[];
}

export const REGIONAL_ORE_POOL: RegionalNodeSpec[] = [
  {
    kind: 'ore_copper',
    nodeCategory: 'ore',
    tier: 1,
    name: 'Copper Ore Vein',
    itemId: 'mat_copper_ore',
    minDanger: 1,
    maxDanger: 4,
    weight: 44,
  },
  {
    kind: 'ore_iron',
    nodeCategory: 'ore',
    tier: 1,
    name: 'Iron Ore Vein',
    itemId: 'mat_iron_ore',
    minDanger: 1,
    maxDanger: 6,
    weight: 42,
  },
  {
    kind: 'ore_silver',
    nodeCategory: 'ore',
    tier: 2,
    name: 'Silver Ore Vein',
    itemId: 'mat_silver_ore',
    secondaryItemId: 'mat_iron_ore',
    minDanger: 2,
    maxDanger: 8,
    weight: 32,
  },
  {
    kind: 'ore_gold',
    nodeCategory: 'ore',
    tier: 3,
    name: 'Gilded Gold Vein',
    itemId: 'mat_gold_ore',
    secondaryItemId: 'mat_silver_ore',
    minDanger: 4,
    maxDanger: 10,
    weight: 24,
  },
  {
    kind: 'ore_mithril',
    nodeCategory: 'ore',
    tier: 4,
    name: 'Mithril Crystal Vein',
    itemId: 'mat_mithril_ore',
    secondaryItemId: 'mat_mana_crystal',
    minDanger: 6,
    maxDanger: 10,
    weight: 22,
    preferredBiomes: ['snow', 'ruins', 'cave'],
  },
  {
    kind: 'obsidian_ore',
    nodeCategory: 'ore',
    tier: 5,
    name: 'Volcanic Obsidian Vein',
    itemId: 'mat_obsidian',
    secondaryItemId: 'mat_mithril_ore',
    minDanger: 7,
    maxDanger: 10,
    weight: 20,
    preferredBiomes: ['volcanic', 'cave', 'desert'],
  },
  {
    kind: 'ore_adamantite',
    nodeCategory: 'ore',
    tier: 5,
    name: 'Adamantite Meteor Vein',
    itemId: 'mat_adamantite_ore',
    secondaryItemId: 'mat_obsidian',
    minDanger: 8,
    maxDanger: 10,
    weight: 16,
  },
];

export const REGIONAL_BUSH_POOL: RegionalNodeSpec[] = [
  {
    kind: 'herb_bush',
    nodeCategory: 'bush',
    tier: 1,
    name: 'Verdant Herb Bush',
    itemId: 'mat_herb',
    secondaryItemId: 'food_berry',
    minDanger: 1,
    maxDanger: 6,
    weight: 42,
    preferredBiomes: ['meadow', 'forest'],
  },
  {
    kind: 'berry_bush',
    nodeCategory: 'bush',
    tier: 1,
    name: 'Wild Forest Berry Bush',
    itemId: 'food_berry',
    secondaryItemId: 'mat_herb',
    minDanger: 1,
    maxDanger: 7,
    weight: 40,
    preferredBiomes: ['meadow', 'forest', 'snow'],
  },
  {
    kind: 'herb_bush',
    nodeCategory: 'bush',
    tier: 2,
    name: 'Frostmint Bush',
    itemId: 'mat_mint_leaf',
    secondaryItemId: 'food_berry',
    minDanger: 1,
    maxDanger: 8,
    weight: 30,
    preferredBiomes: ['meadow', 'snow', 'forest'],
  },
  {
    kind: 'alch_bush',
    nodeCategory: 'bush',
    tier: 2,
    name: 'Sunleaf Alchemy Bush',
    itemId: 'mat_sunleaf',
    secondaryItemId: 'mat_herb',
    minDanger: 2,
    maxDanger: 9,
    weight: 30,
    preferredBiomes: ['meadow', 'desert', 'forest'],
  },
  {
    kind: 'berry_bush',
    nodeCategory: 'bush',
    tier: 3,
    name: 'Golden Orchard Shrub',
    itemId: 'mat_wild_fruit',
    secondaryItemId: 'food_berry',
    minDanger: 3,
    maxDanger: 9,
    weight: 26,
    preferredBiomes: ['forest', 'desert', 'meadow'],
  },
  {
    kind: 'alch_bush',
    nodeCategory: 'bush',
    tier: 3,
    name: 'Luminous Mire Bush',
    itemId: 'mat_swamp_shroom',
    secondaryItemId: 'mat_herb',
    minDanger: 3,
    maxDanger: 9,
    weight: 24,
    preferredBiomes: ['swamp', 'cave', 'forest'],
  },
  {
    kind: 'rare_bush',
    nodeCategory: 'bush',
    tier: 4,
    name: 'Moonpetal Blossom Bush',
    itemId: 'mat_moonpetal',
    secondaryItemId: 'mat_mint_leaf',
    minDanger: 5,
    maxDanger: 10,
    weight: 22,
    preferredBiomes: ['snow', 'ruins', 'forest', 'swamp'],
  },
  {
    kind: 'berry_bush',
    nodeCategory: 'bush',
    tier: 4,
    name: 'Aromatic Spice Shrub',
    itemId: 'mat_spice',
    secondaryItemId: 'mat_wild_fruit',
    minDanger: 5,
    maxDanger: 10,
    weight: 22,
    preferredBiomes: ['desert', 'volcanic', 'ruins'],
  },
  {
    kind: 'rare_bush',
    nodeCategory: 'bush',
    tier: 5,
    name: 'Crimson Bloodbloom Bush',
    itemId: 'mat_bloodbloom',
    secondaryItemId: 'mat_moonpetal',
    minDanger: 7,
    maxDanger: 10,
    weight: 18,
    preferredBiomes: ['volcanic', 'ruins', 'cave', 'swamp'],
  },
];

// Multi-charge harvesting & mining configuration:
// Each ore vein or herb/berry bush holds 2 to 5 charges based on rarity/tier,
// recovering +1 charge every 30 seconds in real time.
export const RESOURCE_CHARGE_REGEN_MS = 30_000; // 30 seconds per +1 recovered charge

export const RESOURCE_MAX_CHARGES_BY_TIER: Record<1 | 2 | 3 | 4 | 5, number> = {
  1: 5, // Common: 5x charges
  2: 4, // Uncommon: 4x charges
  3: 3, // Rare: 3x charges
  4: 2, // Epic: 2x charges
  5: 2, // Legendary: 2x charges
};

export const RESOURCE_MAX_CHARGES_BY_RARITY: Record<Rarity, number> = {
  common: 5,
  uncommon: 4,
  rare: 3,
  epic: 2,
  legendary: 2,
};

export function getResourceMaxChargesByTier(tier?: 1 | 2 | 3 | 4 | 5, rarity?: Rarity): number {
  if (tier && RESOURCE_MAX_CHARGES_BY_TIER[tier]) {
    return RESOURCE_MAX_CHARGES_BY_TIER[tier];
  }
  if (rarity && RESOURCE_MAX_CHARGES_BY_RARITY[rarity]) {
    return RESOURCE_MAX_CHARGES_BY_RARITY[rarity];
  }
  return 5;
}

export function getResourceRegenDurationMs(
  _tier: 1 | 2 | 3 | 4 | 5 = 1,
  _category: 'ore' | 'bush' = 'bush',
): number {
  return RESOURCE_CHARGE_REGEN_MS;
}

export function isOreNodeKind(kind: string): boolean {
  return kind === 'ore' || kind === 'obsidian_ore' || kind.startsWith('ore_');
}

function pickWeightedSpec(
  pool: RegionalNodeSpec[],
  dangerLevel: number,
  biome: string,
  rng: () => number,
): RegionalNodeSpec {
  const clampedDanger = Math.max(1, Math.min(10, dangerLevel));
  let candidates = pool.filter((s) => clampedDanger >= s.minDanger && clampedDanger <= s.maxDanger);
  if (candidates.length === 0) {
    candidates = pool.filter((s) => s.tier === (clampedDanger >= 7 ? 5 : clampedDanger >= 4 ? 3 : 1));
  }
  if (candidates.length === 0) candidates = pool;

  const weighted = candidates.map((s) => {
    const biomeMult = s.preferredBiomes?.includes(biome) ? 1.45 : 1.0;
    // Slightly favor higher tiers that match the zone's danger level
    const tierAffinity = Math.max(0.65, 1.25 - Math.abs(s.tier * 2 - clampedDanger) * 0.08);
    return { spec: s, w: s.weight * biomeMult * tierAffinity };
  });

  const total = weighted.reduce((sum, x) => sum + x.w, 0);
  let roll = rng() * total;
  for (const entry of weighted) {
    roll -= entry.w;
    if (roll <= 0) return entry.spec;
  }
  return weighted[weighted.length - 1].spec;
}

export function pickRandomRegionalOre(
  dangerLevel: number,
  biome: string,
  rng: () => number = Math.random,
): RegionalNodeSpec {
  return pickWeightedSpec(REGIONAL_ORE_POOL, dangerLevel, biome, rng);
}

export function pickRandomRegionalBush(
  dangerLevel: number,
  biome: string,
  rng: () => number = Math.random,
): RegionalNodeSpec {
  return pickWeightedSpec(REGIONAL_BUSH_POOL, dangerLevel, biome, rng);
}

// ============================================================================
// 13. GUILD MASTER EXCLUSIVE JOB SWITCH & TIER 2 / TIER 3 ADVANCEMENT TRIALS
// ============================================================================
export interface JobAdvancementRequirementSpec {
  tier: 2 | 3;
  goldCost: number;
  trialExaminerName: string;
  trialExaminerTitle: string;
  trialExaminerLevel: number;
  trialExaminerSprite: string;
  requiredItems: { itemId: string; qty: number }[];
}

export const TIER_2_PROMOTION_GOLD_COST = 1200;
export const TIER_3_ASCENSION_GOLD_COST = 3500;

export function getJobAdvancementRequirements(
  jobId: JobId,
  tier: 2 | 3,
): JobAdvancementRequirementSpec {
  if (tier === 2) {
    const martialJobs: JobId[] = ['knight', 'berserker', 'blacksmith'];
    const agileJobs: JobId[] = ['rogue', 'ranger', 'bard', 'ronin'];
    const requiredItems = martialJobs.includes(jobId)
      ? [
          { itemId: 'mat_silver_ingot', qty: 3 },
          { itemId: 'mat_iron_ingot', qty: 3 },
          { itemId: 'mat_enchant_crystal', qty: 2 },
        ]
      : agileJobs.includes(jobId)
        ? [
            { itemId: 'mat_silver_ingot', qty: 2 },
            { itemId: 'mat_sunleaf', qty: 3 },
            { itemId: 'mat_enchant_crystal', qty: 2 },
          ]
        : [
            { itemId: 'mat_arcane_essence', qty: 2 },
            { itemId: 'mat_sunleaf', qty: 3 },
            { itemId: 'mat_enchant_crystal', qty: 2 },
          ];

    return {
      tier: 2,
      goldCost: TIER_2_PROMOTION_GOLD_COST,
      trialExaminerName: 'Guild Warden Halric',
      trialExaminerTitle: 'Tier 2 Promotion Examiner',
      trialExaminerLevel: 28,
      trialExaminerSprite: 'mob_dark_knight',
      requiredItems,
    };
  }

  return {
    tier: 3,
    goldCost: TIER_3_ASCENSION_GOLD_COST,
    trialExaminerName: 'Grand Sovereign Arbiter',
    trialExaminerTitle: 'Secret Tier 3 Ascension Examiner',
    trialExaminerLevel: 48,
    trialExaminerSprite: 'boss_dragon',
    requiredItems: [
      { itemId: 'mat_adamantite_ingot', qty: 2 },
      { itemId: 'mat_bloodbloom', qty: 2 },
      { itemId: 'mat_enchant_soulstone', qty: 2 },
      { itemId: 'mat_gold_ingot', qty: 1 },
    ],
  };
}


