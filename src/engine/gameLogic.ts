import {
  ActiveStatus,
  AllyEntity,
  BattleAnimEvent,
  BattleAnimHit,
  BattleEncounter,
  BattleLogLine,
  BattleVfxType,
  ChestEntity,
  ChestTier,
  CraftingRecipe,
  EquipSlot,
  GameSaveData,
  ItemInstance,
  ItemTemplate,
  JobId,
  LifeSkillKey,
  LogEntry,
  MonsterEntity,
  MonsterSkillDef,
  NpcEntity,
  PartyTactic,
  PlayerState,
  Quest,
  RegionId,
  RegionState,
  ResourceNode,
  SelectablePassiveDef,
  SelectablePassiveEffect,
  SkillDef,
  StatKey,
  StatusEffectType,
  VisualEffect,
  WeaponType,
  WorldState,
} from '../types/game';
import { getArmorAffinity, getWeaponAffinity, JOB_LIST, JOBS, STARTER_JOBS } from '../data/jobs';
import { ALL_SELECTABLE_PASSIVES_MAP } from '../data/jobSkills';
import { createItemInstance, ITEM_TEMPLATES, RARITY_CONFIG, rollCraftRarity, rollRarity } from '../data/items';
import { MONSTER_TEMPLATES } from '../data/monsters';
import {
  applyDungeonFloor,
  createInitialRegions,
  isTileWalkable,
  MAP_H,
  MAP_W,
  spawnMonsterInstance,
  TOWN_SPAWN_X,
  TOWN_SPAWN_Y,
} from '../data/regions';
import { audio } from './audio';

export const SAVE_STORAGE_KEY = 'kronik_valdris_save_v1';
export const MAX_EQUIPPED_SKILLS = 6;
export const MAX_EQUIPPED_PASSIVES = 4;
export const MAX_PLAYER_LEVEL = 50;

export function getBaseNextExp(level: number): number {
  const lv = Math.max(1, Math.min(MAX_PLAYER_LEVEL, level));
  return Math.round(100 + (lv - 1) * 60 + Math.pow(lv - 1, 2) * 32);
}

export interface GameBundle {
  player: PlayerState;
  world: WorldState;
}

export interface FxSink {
  floatText: (x: number, y: number, text: string, color: string, isCrit?: boolean) => void;
  vfx: (x: number, y: number, kind: VisualEffect['kind'], color: string, radius?: number) => void;
  shake: (intensity: number) => void;
}

export interface DerivedStats {
  str: number;
  dex: number;
  int: number;
  vit: number;
  agi: number;
  wis: number;
  luk: number;
  atk: number;
  mag: number;
  def: number;
  critChance: number;
  critDamagePct: number;
  dodgeChance: number;
  speed: number;
  lifeStealPct: number;
  mpCostReductionPct: number;
  healPowerPct: number;
  goldFindPct: number;
  expBonusPct: number;
  flatHpRegen: number;
  flatMpRegen: number;
  maxHp: number;
  maxMp: number;
  maxStamina: number;
  attackRange: number;
  weaponType?: WeaponType;
  affinityLabel: string;
  affinityStatus: 'optimal' | 'compatible' | 'penalty';
  gearPenalties: string[];
  isHungry: boolean;
  isThirsty: boolean;
}

let logIdCounter = 1;
export function makeLog(turn: number, text: string, category: LogEntry['category']): LogEntry {
  return {
    id: `log_${Date.now().toString(36)}_${logIdCounter++}`,
    turn,
    text,
    category,
  };
}

export function pushLog(world: WorldState, text: string, category: LogEntry['category']) {
  world.actionLog = [makeLog(world.turn, text, category), ...world.actionLog].slice(0, 45);
}

export function pushWorldFeed(world: WorldState, text: string) {
  world.worldFeed = [makeLog(world.turn, text, 'world'), ...world.worldFeed].slice(0, 20);
}

export function hasPassive(player: PlayerState, jobId: JobId): boolean {
  // Active job signature passive activates once job level >= 5, OR if equipped in cross-class slots
  if (player.activeJob === jobId && player.jobProgress[jobId].level >= 5) return true;
  return player.equippedPassives.includes(jobId);
}

export function getStatusPower(statuses: ActiveStatus[], type: StatusEffectType): number {
  const s = statuses.find((st) => st.type === type);
  return s ? s.power : 0;
}

export function hasStatus(statuses: ActiveStatus[], type: StatusEffectType): boolean {
  return statuses.some((st) => st.type === type);
}

export function applyStatus(statuses: ActiveStatus[], type: StatusEffectType, turns: number, power: number) {
  const existing = statuses.find((s) => s.type === type);
  if (existing) {
    existing.turns = Math.max(existing.turns, turns);
    existing.power = Math.max(existing.power, power);
  } else {
    statuses.push({ type, turns, power });
  }
}

// =========================================================================
// SKILL TREE, SELECTABLE PASSIVES, STAT SCALING & JOB ADVANCEMENT
// =========================================================================

export function getPassiveLevel(player: PlayerState | undefined, passiveId: string): number {
  if (!player) return 0;
  if (!(player.unlockedPassiveIds || []).includes(passiveId)) return 0;
  return Math.max(1, player.passiveLevels?.[passiveId] || 1);
}

export function getScaledPassiveEffects(
  passive: SelectablePassiveDef,
  level: number
): SelectablePassiveEffect {
  const lv = Math.max(1, Math.min(passive.maxLevel || 10, level));
  const maxLv = Math.max(2, passive.maxLevel || 10);
  const out: SelectablePassiveEffect = {};
  const keys = Object.keys(passive.effects) as (keyof SelectablePassiveEffect)[];
  for (const k of keys) {
    const v1 = passive.effects[k];
    if (typeof v1 !== 'number') continue;
    const vMax = passive.maxEffects?.[k] ?? v1;
    out[k] = Math.round(v1 + ((vMax - v1) * (lv - 1)) / (maxLv - 1));
  }
  return out;
}

export function getEquippedPassiveBonuses(player?: PlayerState): Required<SelectablePassiveEffect> {
  const acc: Required<SelectablePassiveEffect> = {
    atkPct: 0,
    magPct: 0,
    defPct: 0,
    maxHpPct: 0,
    maxMpPct: 0,
    critChance: 0,
    critDamagePct: 0,
    dodgeChance: 0,
    mpCostReductionPct: 0,
    healPowerPct: 0,
    lifeStealPct: 0,
    goldFindPct: 0,
    expBonusPct: 0,
    statusBonusPct: 0,
    flatHpRegen: 0,
    flatMpRegen: 0,
  };
  if (!player?.equippedPassiveIds) return acc;
  for (const pid of player.equippedPassiveIds) {
    const p = ALL_SELECTABLE_PASSIVES_MAP[pid];
    if (!p) continue;
    const lv = getPassiveLevel(player, pid);
    if (lv <= 0) continue;
    const ef = getScaledPassiveEffects(p, lv);
    if (ef.atkPct) acc.atkPct += ef.atkPct;
    if (ef.magPct) acc.magPct += ef.magPct;
    if (ef.defPct) acc.defPct += ef.defPct;
    if (ef.maxHpPct) acc.maxHpPct += ef.maxHpPct;
    if (ef.maxMpPct) acc.maxMpPct += ef.maxMpPct;
    if (ef.critChance) acc.critChance += ef.critChance;
    if (ef.critDamagePct) acc.critDamagePct += ef.critDamagePct;
    if (ef.dodgeChance) acc.dodgeChance += ef.dodgeChance;
    if (ef.mpCostReductionPct) acc.mpCostReductionPct += ef.mpCostReductionPct;
    if (ef.healPowerPct) acc.healPowerPct += ef.healPowerPct;
    if (ef.lifeStealPct) acc.lifeStealPct += ef.lifeStealPct;
    if (ef.goldFindPct) acc.goldFindPct += ef.goldFindPct;
    if (ef.expBonusPct) acc.expBonusPct += ef.expBonusPct;
    if (ef.statusBonusPct) acc.statusBonusPct += ef.statusBonusPct;
    if (ef.flatHpRegen) acc.flatHpRegen += ef.flatHpRegen;
    if (ef.flatMpRegen) acc.flatMpRegen += ef.flatMpRegen;
  }
  acc.mpCostReductionPct = Math.min(40, acc.mpCostReductionPct);
  return acc;
}

export function getPassiveSummaryChips(ef: SelectablePassiveEffect): string[] {
  const chips: string[] = [];
  if (ef.atkPct) chips.push(`ATK +${ef.atkPct}%`);
  if (ef.magPct) chips.push(`MAG +${ef.magPct}%`);
  if (ef.defPct) chips.push(`DEF +${ef.defPct}%`);
  if (ef.maxHpPct) chips.push(`Max HP +${ef.maxHpPct}%`);
  if (ef.maxMpPct) chips.push(`Max MP +${ef.maxMpPct}%`);
  if (ef.critChance) chips.push(`Crit +${ef.critChance}%`);
  if (ef.critDamagePct) chips.push(`Crit DMG +${ef.critDamagePct}%`);
  if (ef.dodgeChance) chips.push(`Dodge +${ef.dodgeChance}%`);
  if (ef.mpCostReductionPct) chips.push(`MP Cost -${ef.mpCostReductionPct}%`);
  if (ef.healPowerPct) chips.push(`Healing +${ef.healPowerPct}%`);
  if (ef.lifeStealPct) chips.push(`Lifesteal +${ef.lifeStealPct}%`);
  if (ef.goldFindPct) chips.push(`Gold +${ef.goldFindPct}%`);
  if (ef.expBonusPct) chips.push(`EXP +${ef.expBonusPct}%`);
  if (ef.statusBonusPct) chips.push(`Status Chance +${ef.statusBonusPct}%`);
  if (ef.flatHpRegen) chips.push(`HP Regen +${ef.flatHpRegen}/t`);
  if (ef.flatMpRegen) chips.push(`MP Regen +${ef.flatMpRegen}/t`);
  return chips;
}

export function formatStatusValue(type: StatusEffectType, power: number): string {
  switch (type) {
    case 'buff_str': return `ATK +${power}%`;
    case 'buff_def': return `DEF +${power}%`;
    case 'buff_int': return `MAG +${power}%`;
    case 'buff_agi': return `AGI +${power}% / Dodge +${Math.round(power * 0.55)}%`;
    case 'rage': return `Fury +${power}% ATK / -12% DEF`;
    case 'shield': return `Shield ${power} HP`;
    case 'armor_break': return `Sunder -${power}% DEF`;
    case 'curse': return `Curse -${power}% ATK/MAG`;
    case 'burn': return `Burn -${power} HP/t`;
    case 'poison': return `Poison -${power} HP/t`;
    case 'bleed': return `Bleed -${power} HP/t`;
    case 'stun': return 'Stunned (Skip)';
    case 'freeze': return 'Frozen (Skip)';
    case 'slow': return 'Slow (-15% ATK)';
    case 'stealth': return 'Stealth (Guaranteed Crit)';
    case 'taunt': return 'Taunted';
    case 'night_vision': return 'Night Vision';
  }
}

export function formatStatusBadge(st: ActiveStatus): string {
  switch (st.type) {
    case 'buff_str': return `ATK +${st.power}% (${st.turns}t)`;
    case 'buff_def': return `DEF +${st.power}% (${st.turns}t)`;
    case 'buff_int': return `MAG +${st.power}% (${st.turns}t)`;
    case 'buff_agi': return `Dodge +${Math.round(st.power * 0.55)}% (${st.turns}t)`;
    case 'rage': return `Fury +${st.power}% ATK (${st.turns}t)`;
    case 'shield': return `Shield ${st.power} HP (${st.turns}t)`;
    case 'armor_break': return `DEF -${st.power}% (${st.turns}t)`;
    case 'curse': return `Curse -${st.power}% ATK (${st.turns}t)`;
    case 'burn': return `Burn -${st.power}/t (${st.turns}t)`;
    case 'poison': return `Poison -${st.power}/t (${st.turns}t)`;
    case 'bleed': return `Bleed -${st.power}/t (${st.turns}t)`;
    case 'stun': return `Stunned (${st.turns}t)`;
    case 'freeze': return `Frozen (${st.turns}t)`;
    case 'slow': return `Slow -15% (${st.turns}t)`;
    case 'stealth': return `Stealth (${st.turns}t)`;
    case 'taunt': return `Taunted (${st.turns}t)`;
    case 'night_vision': return `Vision (${st.turns}t)`;
  }
}

export function getSkillLevel(player: PlayerState, skillId: string): number {
  return player.skillLevels?.[skillId] || 0;
}

export interface EffectiveSkillStats {
  level: number;
  mpCost: number;
  staminaCost: number;
  damageMult?: number;
  statFlatBonus: number;
  scalingStat?: StatKey;
  scalingStatValue: number;
  estimatedPower?: number;
  healAmount?: number;
  selfStatus?: { type: StatusEffectType; turns: number; power: number };
  statusApply?: { type: StatusEffectType; turns: number; power: number; chance: number };
  summonBonus: number;
}

export function getEffectiveSkill(skill: SkillDef, level: number, player?: PlayerState): EffectiveSkillStats {
  const rank = Math.max(1, Math.min(skill.maxLevel || 5, level));
  const extra = rank - 1;
  const passives = getEquippedPassiveBonuses(player);
  const derived = player ? getDerivedStats(player) : undefined;
  const scalingStat = skill.scalingStat;
  const scalingStatValue = scalingStat && derived ? derived[scalingStat] : 0;
  const ratio = skill.scalingRatio ?? 0.45;

  const rawMp = skill.mpCost + extra * (skill.mpPerLevel || 2);
  const mpCost = rawMp > 0
    ? Math.max(2, Math.round(rawMp * (1 - passives.mpCostReductionPct / 100)))
    : 0;

  const damageMult = skill.damageMult
    ? Number((skill.damageMult + extra * (skill.dmgMultPerLevel || 0.1)).toFixed(2))
    : undefined;

  const statFlatBonus = damageMult && scalingStatValue > 0
    ? Math.round(scalingStatValue * ratio)
    : 0;

  let estimatedPower: number | undefined;
  if (damageMult && derived) {
    const isPhys = skill.damageType === 'physical';
    const baseOff = isPhys ? derived.atk : derived.mag;
    estimatedPower = Math.max(4, Math.round(baseOff * damageMult + statFlatBonus));
  }

  let healAmount: number | undefined;
  if (skill.healAmount) {
    const baseHeal = skill.healAmount + extra * (skill.healPerLevel || 6);
    const statHeal = scalingStatValue > 0 ? Math.round(scalingStatValue * Math.max(0.55, ratio)) : 0;
    const clericBonus = player && hasPassive(player, 'cleric') ? 1.15 : 1.0;
    const passiveHealMult = 1 + passives.healPowerPct / 100;
    healAmount = Math.round((baseHeal + statHeal) * clericBonus * passiveHealMult);
  }

  let selfStatus: { type: StatusEffectType; turns: number; power: number } | undefined;
  if (skill.selfStatus) {
    const baseP = skill.selfStatus.power + extra * (skill.powerPerLevel || 2);
    let finalP = baseP;
    if (skill.selfStatus.type === 'shield') {
      finalP = Math.round(baseP + scalingStatValue * Math.max(1.4, ratio * 1.4));
    } else if (['buff_str', 'buff_def', 'buff_int', 'buff_agi', 'rage'].includes(skill.selfStatus.type)) {
      const statPctBoost = Math.round(scalingStatValue * ratio * 0.32);
      finalP = Math.min(60, baseP + statPctBoost);
    }
    const extraTurns = skill.selfStatus.type === 'stealth' ? 0 : Math.floor(extra / 4);
    selfStatus = { ...skill.selfStatus, turns: skill.selfStatus.turns + extraTurns, power: finalP };
  }

  let statusApply: { type: StatusEffectType; turns: number; power: number; chance: number } | undefined;
  if (skill.statusApply) {
    const baseP = skill.statusApply.power + extra * (skill.powerPerLevel || 2);
    let finalP = baseP;
    if (skill.statusApply.type === 'armor_break' || skill.statusApply.type === 'curse') {
      finalP = Math.min(45, baseP + Math.round(scalingStatValue * ratio * 0.28));
    } else if (['burn', 'poison', 'bleed'].includes(skill.statusApply.type)) {
      finalP = Math.round(baseP + scalingStatValue * ratio * 0.35);
    }
    const chance = Math.min(0.95, Number((skill.statusApply.chance + passives.statusBonusPct / 100).toFixed(2)));
    statusApply = { ...skill.statusApply, power: finalP, chance };
  }

  return {
    level: rank,
    mpCost,
    staminaCost: skill.staminaCost,
    damageMult,
    statFlatBonus,
    scalingStat,
    scalingStatValue,
    estimatedPower,
    healAmount,
    selfStatus,
    statusApply,
    summonBonus: extra * (skill.powerPerLevel || 5) + Math.round(scalingStatValue * 0.4),
  };
}

export function canUpgradeSkill(
  player: PlayerState,
  skill: SkillDef
): { canUpgrade: boolean; reason?: string; currentLevel: number; nextLevel: number } {
  const currentLevel = getSkillLevel(player, skill.id);
  const maxLv = skill.maxLevel || 5;
  if (currentLevel >= maxLv) {
    return { canUpgrade: false, reason: 'Max Rank', currentLevel, nextLevel: maxLv };
  }
  const jp = player.jobProgress[skill.jobId];
  if ((jp?.level || 1) < skill.unlockJobLevel) {
    return {
      canUpgrade: false,
      reason: `Requires Job Lv. ${skill.unlockJobLevel}`,
      currentLevel,
      nextLevel: currentLevel + 1,
    };
  }
  if (skill.prerequisiteSkillIds && skill.prerequisiteSkillIds.length > 0) {
    const reqLv = skill.prerequisiteLevel || 1;
    const job = JOBS[skill.jobId];
    for (const preId of skill.prerequisiteSkillIds) {
      if (getSkillLevel(player, preId) < reqLv) {
        const preSkill = job.skills.find((s) => s.id === preId);
        return {
          canUpgrade: false,
          reason: `Requires ${preSkill?.name || 'prerequisite'} Lv.${reqLv}`,
          currentLevel,
          nextLevel: currentLevel + 1,
        };
      }
    }
  }
  if ((player.skillPoints || 0) <= 0) {
    return { canUpgrade: false, reason: 'Needs 1 SP', currentLevel, nextLevel: currentLevel + 1 };
  }
  return { canUpgrade: true, currentLevel, nextLevel: currentLevel + 1 };
}

export function ensureJobStarterSkill(player: PlayerState, jobId: JobId) {
  if (!player.skillLevels) player.skillLevels = {};
  if (!player.equippedSkillIds) player.equippedSkillIds = [];
  const job = JOBS[jobId];
  // Unlock Tier 1 Offense + Tier 1 Tactical starter skills so every newly switched job is immediately fun
  const tier1Skills = job.skills.filter((s) => s.treeTier === 1);
  const starterPicks = tier1Skills.length >= 2 ? tier1Skills.slice(0, 2) : job.skills.slice(0, 2);
  starterPicks.forEach((sk) => {
    if (!player.skillLevels[sk.id]) {
      player.skillLevels[sk.id] = 1;
    }
  });
  // Ensure equippedSkillIds holds valid learned skills for this job
  const validJobEquipped = player.equippedSkillIds.filter(
    (id) => job.skills.some((s) => s.id === id) && (player.skillLevels[id] || 0) > 0
  );
  if (validJobEquipped.length === 0) {
    const learnedForJob = job.skills
      .filter((s) => (player.skillLevels[s.id] || 0) > 0)
      .slice(0, MAX_EQUIPPED_SKILLS)
      .map((s) => s.id);
    player.equippedSkillIds = learnedForJob;
  } else {
    player.equippedSkillIds = validJobEquipped.slice(0, MAX_EQUIPPED_SKILLS);
  }
}

export function getEquippedBattleSkills(player: PlayerState): SkillDef[] {
  const job = JOBS[player.activeJob];
  const equippedIds = (player.equippedSkillIds || []).filter(
    (id) => job.skills.some((s) => s.id === id) && (player.skillLevels?.[id] || 0) > 0
  );
  if (equippedIds.length > 0) {
    return equippedIds
      .slice(0, MAX_EQUIPPED_SKILLS)
      .map((id) => job.skills.find((s) => s.id === id)!)
      .filter(Boolean);
  }
  return job.skills.filter((s) => (player.skillLevels?.[s.id] || 0) > 0).slice(0, MAX_EQUIPPED_SKILLS);
}

export function toggleEquipSkill(player: PlayerState, skillId: string): { ok: boolean; msg: string } {
  const job = JOBS[player.activeJob];
  const skill = job.skills.find((s) => s.id === skillId);
  if (!skill || getSkillLevel(player, skillId) <= 0) {
    audio.error();
    return { ok: false, msg: 'Unlock this skill first before equipping it.' };
  }
  if (!player.equippedSkillIds) player.equippedSkillIds = [];
  if (player.equippedSkillIds.includes(skillId)) {
    if (player.equippedSkillIds.length <= 1) {
      audio.error();
      return { ok: false, msg: 'You must keep at least 1 active skill equipped.' };
    }
    player.equippedSkillIds = player.equippedSkillIds.filter((id) => id !== skillId);
    audio.uiClick();
    return { ok: true, msg: `Unequipped ${skill.name}.` };
  }
  if (player.equippedSkillIds.length >= MAX_EQUIPPED_SKILLS) {
    audio.error();
    return { ok: false, msg: `All ${MAX_EQUIPPED_SKILLS} Battle Skill Slots are full! Unequip one first.` };
  }
  player.equippedSkillIds.push(skillId);
  audio.uiClick();
  return { ok: true, msg: `Equipped ${skill.name} to Battle Slot ${player.equippedSkillIds.length}.` };
}

export function upgradeSkill(
  player: PlayerState,
  world: WorldState,
  skill: SkillDef
): { ok: boolean; msg: string } {
  const check = canUpgradeSkill(player, skill);
  if (!check.canUpgrade) {
    audio.error();
    return { ok: false, msg: check.reason || 'Cannot upgrade skill.' };
  }
  player.skillPoints -= 1;
  if (!player.skillLevels) player.skillLevels = {};
  player.skillLevels[skill.id] = check.nextLevel;
  // Auto-equip newly unlocked skill if Battle Loadout has an open slot
  if (check.currentLevel === 0 && skill.jobId === player.activeJob) {
    if (!player.equippedSkillIds) player.equippedSkillIds = [];
    if (!player.equippedSkillIds.includes(skill.id) && player.equippedSkillIds.length < MAX_EQUIPPED_SKILLS) {
      player.equippedSkillIds.push(skill.id);
    }
  }
  audio.levelUp();
  const actionWord = check.currentLevel === 0 ? 'Unlocked' : `Upgraded to Rank ${check.nextLevel}`;
  const msg = `${actionWord}: ${skill.name}!`;
  pushLog(world, `Skill Tree: ${msg}`, 'system');
  return { ok: true, msg };
}

export function canUpgradeSelectablePassive(
  player: PlayerState,
  passive: SelectablePassiveDef
): { ok: boolean; reason?: string; unlocked: boolean; currentLevel: number; nextLevel: number; spCost: number } {
  const currentLevel = getPassiveLevel(player, passive.id);
  const unlocked = currentLevel > 0;
  const maxLv = passive.maxLevel || 10;
  if (currentLevel >= maxLv) {
    return { ok: false, reason: `MAX Lv.${maxLv}`, unlocked: true, currentLevel, nextLevel: maxLv, spCost: 0 };
  }
  const jp = player.jobProgress[passive.jobId];
  if (!unlocked && (jp?.level || 1) < passive.unlockJobLevel) {
    return {
      ok: false,
      reason: `Requires Job Lv. ${passive.unlockJobLevel}`,
      unlocked: false,
      currentLevel: 0,
      nextLevel: 1,
      spCost: passive.spCost,
    };
  }
  const spCost = unlocked ? 1 : passive.spCost;
  if ((player.skillPoints || 0) < spCost) {
    return {
      ok: false,
      reason: `Needs ${spCost} SP`,
      unlocked,
      currentLevel,
      nextLevel: currentLevel + 1,
      spCost,
    };
  }
  return { ok: true, unlocked, currentLevel, nextLevel: currentLevel + 1, spCost };
}

export function canUnlockSelectablePassive(
  player: PlayerState,
  passive: SelectablePassiveDef
): { ok: boolean; reason?: string; unlocked: boolean } {
  const res = canUpgradeSelectablePassive(player, passive);
  return { ok: res.ok, reason: res.reason, unlocked: res.unlocked };
}

export function upgradeSelectablePassive(
  player: PlayerState,
  world: WorldState,
  passive: SelectablePassiveDef
): { ok: boolean; msg: string } {
  const check = canUpgradeSelectablePassive(player, passive);
  if (!check.ok) {
    audio.error();
    return { ok: false, msg: check.reason || 'Cannot upgrade passive.' };
  }
  player.skillPoints -= check.spCost;
  if (!player.unlockedPassiveIds) player.unlockedPassiveIds = [];
  if (!player.passiveLevels) player.passiveLevels = {};
  if (!player.equippedPassiveIds) player.equippedPassiveIds = [];

  if (!check.unlocked) {
    player.unlockedPassiveIds.push(passive.id);
    player.passiveLevels[passive.id] = 1;
    if (player.equippedPassiveIds.length < MAX_EQUIPPED_PASSIVES) {
      player.equippedPassiveIds.push(passive.id);
    }
  } else {
    player.passiveLevels[passive.id] = check.nextLevel;
  }

  const d = getDerivedStats(player);
  player.maxHp = d.maxHp;
  player.maxMp = d.maxMp;
  player.maxStamina = d.maxStamina;
  audio.levelUp();
  const msg = !check.unlocked
    ? `Unlocked Passive: ${passive.name} (Lv.1)!`
    : `Upgraded Passive: ${passive.name} to Lv.${check.nextLevel}!`;
  pushLog(world, `Passives: ${msg}`, 'system');
  return { ok: true, msg };
}

export function unlockSelectablePassive(
  player: PlayerState,
  world: WorldState,
  passive: SelectablePassiveDef
): { ok: boolean; msg: string } {
  return upgradeSelectablePassive(player, world, passive);
}

export function checkGearRequirements(
  player: PlayerState,
  tpl: ItemTemplate
): { ok: boolean; reqBaseLv: number; reqSkillLv: number; skillLabel: string; curSkillLv: number; reason?: string } {
  const reqBaseLv = tpl.minLevel || 1;
  const reqSkillLv = tpl.requiredSkillLevel || 1;
  const isWeapon = tpl.category === 'weapon' && !!tpl.weaponType;
  const skillLabel = isWeapon
    ? `${tpl.weaponType!.toUpperCase()} Mastery`
    : 'Job Lv';
  const curSkillLv = isWeapon
    ? player.weaponMastery[tpl.weaponType!]?.level || 1
    : player.jobProgress[player.activeJob]?.level || 1;

  if (player.baseLevel < reqBaseLv) {
    return {
      ok: false,
      reqBaseLv,
      reqSkillLv,
      skillLabel,
      curSkillLv,
      reason: `Requires Base Lv.${reqBaseLv} (Current: Lv.${player.baseLevel})`,
    };
  }
  if (curSkillLv < reqSkillLv) {
    return {
      ok: false,
      reqBaseLv,
      reqSkillLv,
      skillLabel,
      curSkillLv,
      reason: `Requires ${skillLabel} Lv.${reqSkillLv} (Current: Lv.${curSkillLv})`,
    };
  }
  return { ok: true, reqBaseLv, reqSkillLv, skillLabel, curSkillLv };
}

export function toggleEquipSelectablePassive(player: PlayerState, passiveId: string): { ok: boolean; msg: string } {
  const passive = ALL_SELECTABLE_PASSIVES_MAP[passiveId];
  if (!passive || !(player.unlockedPassiveIds || []).includes(passiveId)) {
    audio.error();
    return { ok: false, msg: 'Unlock this passive first.' };
  }
  if (!player.equippedPassiveIds) player.equippedPassiveIds = [];
  if (player.equippedPassiveIds.includes(passiveId)) {
    player.equippedPassiveIds = player.equippedPassiveIds.filter((id) => id !== passiveId);
    const d = getDerivedStats(player);
    player.maxHp = d.maxHp;
    player.maxMp = d.maxMp;
    player.hp = Math.min(player.hp, player.maxHp);
    player.mp = Math.min(player.mp, player.maxMp);
    audio.uiClick();
    return { ok: true, msg: `Unequipped passive: ${passive.name}.` };
  }
  if (player.equippedPassiveIds.length >= MAX_EQUIPPED_PASSIVES) {
    audio.error();
    return { ok: false, msg: `All ${MAX_EQUIPPED_PASSIVES} Passive Slots are full! Unequip one first.` };
  }
  player.equippedPassiveIds.push(passiveId);
  const d = getDerivedStats(player);
  player.maxHp = d.maxHp;
  player.maxMp = d.maxMp;
  audio.uiClick();
  return { ok: true, msg: `Equipped passive: ${passive.name}!` };
}

export function canUnlockOrSwitchJob(
  player: PlayerState,
  targetJobId: JobId,
  inSafeZone: boolean
): { ok: boolean; isUnlocked: boolean; cost: number; missingReasons: string[] } {
  const job = JOBS[targetJobId];
  const isUnlocked = (player.unlockedJobs || [player.activeJob]).includes(targetJobId);
  const discount = hasPassive(player, 'bard') ? 0.85 : 1.0;
  const cost = Math.round((isUnlocked ? job.switchCost : job.unlockCost) * discount);
  const missingReasons: string[] = [];

  if (player.activeJob === targetJobId) {
    return { ok: false, isUnlocked: true, cost: 0, missingReasons: ['Currently Active'] };
  }
  if (!inSafeZone) {
    missingReasons.push('Visit Valdris Village (Safe Zone)');
  }
  if (!isUnlocked) {
    if (player.baseLevel < job.minBaseLevel) {
      missingReasons.push(`Base Lv. ${job.minBaseLevel}+ (You: Lv.${player.baseLevel})`);
    }
    if (job.requiredJobs && job.requiredJobs.length > 0) {
      for (const req of job.requiredJobs) {
        const curLv = player.jobProgress[req.jobId]?.level || 1;
        if (curLv < req.minLevel) {
          missingReasons.push(`${JOBS[req.jobId].name} JLv.${req.minLevel}+ (Current: JLv.${curLv})`);
        }
      }
    }
  }
  if (player.gold < cost) {
    missingReasons.push(`Needs ${cost} Gold (Have ${player.gold}G)`);
  }

  return {
    ok: missingReasons.length === 0,
    isUnlocked,
    cost,
    missingReasons,
  };
}

export function unlockOrSwitchJob(
  player: PlayerState,
  world: WorldState,
  targetJobId: JobId
): { ok: boolean; msg: string } {
  const region = world.regions[player.regionId];
  const check = canUnlockOrSwitchJob(player, targetJobId, region.isSafeZone);
  if (!check.ok) {
    audio.error();
    return { ok: false, msg: check.missingReasons[0] || 'Cannot change job.' };
  }

  const job = JOBS[targetJobId];
  player.gold -= check.cost;
  if (!player.unlockedJobs) player.unlockedJobs = [player.activeJob];
  const wasLocked = !player.unlockedJobs.includes(targetJobId);
  if (wasLocked) {
    player.unlockedJobs.push(targetJobId);
  }
  player.activeJob = targetJobId;
  player.equippedSkillIds = [];
  ensureJobStarterSkill(player, targetJobId);

  const d = getDerivedStats(player);
  player.maxHp = d.maxHp;
  player.maxMp = d.maxMp;
  player.maxStamina = d.maxStamina;
  player.hp = Math.min(player.hp, player.maxHp);
  player.mp = Math.min(player.mp, player.maxMp);

  audio.levelUp();
  const msg = wasLocked
    ? `Unlocked & switched to ${job.name} (${check.cost} Gold)!`
    : `Switched class to ${job.name} (${check.cost} Gold).`;
  pushLog(world, `Guild: ${msg}`, 'system');
  return { ok: true, msg };
}

export function allocatePlayerStat(player: PlayerState, stat: StatKey): { ok: boolean; gain: number } {
  if (player.statPoints <= 0) {
    audio.error();
    return { ok: false, gain: 0 };
  }
  const gain = 1;
  const prevDerived = getDerivedStats(player);
  player.statPoints -= 1;
  player.stats[stat] += gain;
  const nextDerived = getDerivedStats(player);
  player.maxHp = nextDerived.maxHp;
  player.maxMp = nextDerived.maxMp;
  player.maxStamina = nextDerived.maxStamina;
  player.hp = Math.min(player.maxHp, player.hp + Math.max(0, nextDerived.maxHp - prevDerived.maxHp));
  player.mp = Math.min(player.maxMp, player.mp + Math.max(0, nextDerived.maxMp - prevDerived.maxMp));
  player.stamina = Math.min(player.maxStamina, player.stamina + Math.max(0, nextDerived.maxStamina - prevDerived.maxStamina));
  audio.uiClick();
  return { ok: true, gain };
}

export function getDerivedStats(player: PlayerState): DerivedStats {
  const s = { ...player.stats };
  const passives = getEquippedPassiveBonuses(player);

  // Percentage status buff powers
  const strBuffPct = getStatusPower(player.statuses, 'buff_str');
  const defBuffPct = getStatusPower(player.statuses, 'buff_def');
  const intBuffPct = getStatusPower(player.statuses, 'buff_int');
  const agiBuffPct = getStatusPower(player.statuses, 'buff_agi');
  const ragePct = getStatusPower(player.statuses, 'rage');
  const cursePct = getStatusPower(player.statuses, 'curse');
  const sunderPct = getStatusPower(player.statuses, 'armor_break');

  if (agiBuffPct > 0) {
    s.agi = Math.round(s.agi * (1 + agiBuffPct / 100));
  }

  const isHungry = player.hunger < 25;
  const isThirsty = player.thirst < 25;

  let equipAtk = 0;
  let equipMag = 0;
  let equipDef = 0;
  let equipCrit = 0;
  let equipCritDmg = 0;
  let equipHp = 0;
  let equipMp = 0;
  let armorDodgePenalty = 0;
  const gearPenalties: string[] = [];

  (Object.entries(player.equipment) as [EquipSlot, ItemInstance | undefined][]).forEach(([slot, inst]) => {
    if (!inst) return;
    const tpl = ITEM_TEMPLATES[inst.templateId];
    if (!tpl) return;
    let pieceDef = (tpl.def || 0) + inst.bonusDef;

    if (slot !== 'weapon' && tpl.armorClass) {
      const armAff = getArmorAffinity(player.activeJob, tpl.armorClass);
      if (armAff.status === 'penalty') {
        pieceDef = Math.round(pieceDef * armAff.defMultiplier);
        armorDodgePenalty += armAff.dodgePenalty;
        gearPenalties.push(`${inst.name}: ${armAff.label}`);
      }
    }

    equipAtk += (tpl.atk || 0) + inst.bonusAtk;
    equipMag += (tpl.mag || 0) + inst.bonusMag;
    equipDef += pieceDef;
    equipCrit += (tpl.crit || 0) + inst.bonusCrit;
    equipCritDmg += (tpl.critDmg ?? tpl.crit ?? 0) + (inst.bonusCritDmg ?? inst.bonusCrit ?? 0);
    equipHp += (tpl.maxHp || 0) + (inst.bonusMaxHp || 0);
    equipMp += (tpl.maxMp || 0) + (inst.bonusMaxMp || 0);
    inst.affixes.forEach((af) => {
      equipHp += af.maxHp || 0;
      equipMp += af.maxMp || 0;
    });
  });

  const weaponInst = player.equipment.weapon;
  const weaponTpl = weaponInst ? ITEM_TEMPLATES[weaponInst.templateId] : undefined;
  const weaponType = weaponTpl?.weaponType;
  const affinity = getWeaponAffinity(player.activeJob, weaponType);
  if (affinity.status === 'penalty' && weaponInst) {
    gearPenalties.unshift(`${weaponInst.name}: ${affinity.label}`);
  }
  const masteryLv = weaponType ? player.weaponMastery[weaponType]?.level || 1 : 1;
  const masteryMult = 1 + (masteryLv - 1) * 0.055;

  const lv = player.baseLevel;
  const physOffStat =
    weaponType === 'bow' || weaponType === 'dagger'
      ? Math.max(s.str, s.dex * 0.9)
      : s.str;
  let atk = Math.round((3 + lv * 1.45 + physOffStat * 1.35 + equipAtk) * affinity.multiplier * masteryMult);
  let mag = Math.round(
    (2 + lv * 1.45 + s.int * 1.32 + s.wis * 0.42 + equipMag) *
      (weaponType === 'staff' || weaponType === 'grimoire' || weaponType === 'mace' || weaponType === 'lute'
        ? affinity.multiplier * masteryMult
        : affinity.status === 'penalty'
          ? 0.85
          : 1)
  );
  const jobBaseDef = JOBS[player.activeJob]?.baseDef ?? 3;
  let def = Math.round(4 + jobBaseDef + lv * 0.95 + Math.floor(s.vit / 5) + equipDef);

  // Cross-class signature passives
  if (hasPassive(player, 'knight')) def += 4;
  if (hasPassive(player, 'blacksmith') && (weaponType === 'hammer' || weaponType === 'axe' || weaponType === 'mace')) {
    atk += 3;
  }
  if (hasPassive(player, 'mage')) mag = Math.round(mag * 1.1);
  if (hasPassive(player, 'berserker') && player.hp < player.maxHp * 0.5) {
    atk = Math.round(atk * 1.15);
  }

  // Selectable passive % multipliers
  if (passives.atkPct) atk = Math.round(atk * (1 + passives.atkPct / 100));
  if (passives.magPct) mag = Math.round(mag * (1 + passives.magPct / 100));
  if (passives.defPct) def = Math.round(def * (1 + passives.defPct / 100));

  // Active status % buffs & debuffs
  if (strBuffPct > 0) atk = Math.round(atk * (1 + strBuffPct / 100));
  if (intBuffPct > 0) mag = Math.round(mag * (1 + intBuffPct / 100));
  if (defBuffPct > 0) def = Math.round(def * (1 + defBuffPct / 100));
  if (ragePct > 0) {
    atk = Math.round(atk * (1 + ragePct / 100));
    def = Math.round(def * 0.88);
  }
  if (cursePct > 0) {
    const cFactor = Math.max(0.55, 1 - cursePct / 100);
    atk = Math.round(atk * cFactor);
    mag = Math.round(mag * cFactor);
  }
  if (sunderPct > 0) {
    def = Math.max(0, Math.round(def * Math.max(0.45, 1 - sunderPct / 100)));
  }

  if (isHungry) atk = Math.round(atk * 0.85);
  if (isThirsty) mag = Math.round(mag * 0.85);

  const statCrit = Math.max(0, (s.dex - 6) * 0.55) + Math.max(0, (s.luk - 6) * 0.6);
  let critChance =
    statCrit + equipCrit + (masteryLv - 1) * 1.5 - affinity.critPenalty + passives.critChance;
  if (hasPassive(player, 'ranger')) critChance += 8;
  critChance = Math.max(0, Math.min(65, Math.round(critChance)));

  // Flat base Crit DMG = 125% (+25% over normal hit), scaling from DEX/LUK, Mastery, Gear & Passives at the same rate as Crit Rate
  const critDamagePct = Math.max(
    125,
    Math.round(
      125 +
        statCrit +
        equipCritDmg +
        (masteryLv - 1) * 1.5 +
        (hasPassive(player, 'rogue') ? 10 : 0) +
        passives.critDamagePct
    )
  );

  const statDodge = Math.max(0, (s.agi - 5) * 0.5) + Math.max(0, (s.luk - 7) * 0.2);
  const agiDodgeBonus = agiBuffPct > 0 ? Math.round(agiBuffPct * 0.45) : 0;
  const dodgeChance = Math.max(
    0,
    Math.min(38, Math.round(statDodge - armorDodgePenalty + passives.dodgeChance + agiDodgeBonus))
  );
  // Base Speed = 10, +1 Speed per 10 AGI (modest turn speed scaling for Swift Turn Gauge)
  const speed = 10 + Math.floor(s.agi / 10);

  let maxHp = Math.round(117 + lv * 7 + s.vit * 4.8 + equipHp + (hasPassive(player, 'berserker') ? 10 : 0));
  let maxMp = Math.round(20 + lv * 4 + s.int * 2.2 + s.wis * 2.5 + equipMp);
  if (passives.maxHpPct) maxHp = Math.round(maxHp * (1 + passives.maxHpPct / 100));
  if (passives.maxMpPct) maxMp = Math.round(maxMp * (1 + passives.maxMpPct / 100));
  const maxStamina = Math.round(64 + s.vit * 1.5 + s.agi * 1.5);

  let attackRange = weaponTpl?.range || 1;
  if (attackRange > 1 && hasPassive(player, 'ranger')) {
    attackRange += 1;
  }

  return {
    ...s,
    atk,
    mag,
    def,
    critChance,
    critDamagePct,
    dodgeChance,
    speed,
    lifeStealPct: passives.lifeStealPct,
    mpCostReductionPct: passives.mpCostReductionPct,
    healPowerPct: passives.healPowerPct,
    goldFindPct: passives.goldFindPct,
    expBonusPct: passives.expBonusPct,
    flatHpRegen: passives.flatHpRegen,
    flatMpRegen: passives.flatMpRegen,
    maxHp,
    maxMp,
    maxStamina,
    attackRange,
    weaponType,
    affinityLabel: affinity.label,
    affinityStatus: affinity.status,
    gearPenalties,
    isHungry,
    isThirsty,
  };
}

export function revealFog(region: RegionState, px: number, py: number, radius: number) {
  for (let dy = -radius; dy <= radius; dy++) {
    for (let dx = -radius; dx <= radius; dx++) {
      if (dx * dx + dy * dy <= radius * radius + 1) {
        const tx = px + dx;
        const ty = py + dy;
        if (tx >= 0 && tx < region.width && ty >= 0 && ty < region.height) {
          region.explored[ty][tx] = true;
        }
      }
    }
  }
}

export function addItemToInventory(player: PlayerState, inst: ItemInstance) {
  const tpl = ITEM_TEMPLATES[inst.templateId];
  if (tpl?.stackable) {
    const existing = player.inventory.find((i) => i.templateId === inst.templateId);
    if (existing) {
      existing.quantity += inst.quantity;
      return;
    }
  }
  player.inventory.push(inst);
}

export function removeItemByTemplate(player: PlayerState, templateId: string, qty = 1): boolean {
  const idx = player.inventory.findIndex((i) => i.templateId === templateId);
  if (idx === -1) return false;
  if (player.inventory[idx].quantity < qty) return false;
  player.inventory[idx].quantity -= qty;
  if (player.inventory[idx].quantity <= 0) {
    player.inventory.splice(idx, 1);
  }
  return true;
}

export function countItem(player: PlayerState, templateId: string): number {
  return player.inventory
    .filter((i) => i.templateId === templateId)
    .reduce((acc, i) => acc + i.quantity, 0);
}

export function createNewGame(name: string, jobId: JobId): GameBundle {
  const job = JOBS[jobId];
  const regions = createInitialRegions();

  const jobProgress = {} as Record<JobId, { level: number; exp: number; nextExp: number }>;
  JOB_LIST.forEach((j) => {
    jobProgress[j.id] = { level: 1, exp: 0, nextExp: 80 };
  });

  const weaponTypes: WeaponType[] = ['sword', 'axe', 'bow', 'dagger', 'staff', 'mace', 'hammer', 'grimoire', 'lute'];
  const weaponMastery = {} as Record<WeaponType, { level: number; exp: number; nextExp: number }>;
  weaponTypes.forEach((w) => {
    weaponMastery[w] = { level: 1, exp: 0, nextExp: 45 };
  });

  const lifeSkillKeys: LifeSkillKey[] = ['cooking', 'alchemy', 'lockpicking', 'smithing', 'foraging'];
  const lifeSkills = {} as Record<LifeSkillKey, { level: number; exp: number; nextExp: number }>;
  lifeSkillKeys.forEach((k) => {
    lifeSkills[k] = { level: 1, exp: 0, nextExp: 40 };
  });

  const starterWeapon = createItemInstance(job.starterWeaponId, 1, 'common');
  const starterArmorId =
    job.preferredArmorClasses.includes('heavy')
      ? 'arm_heavy_squire'
      : job.preferredArmorClasses.includes('light') && !job.preferredArmorClasses.includes('medium')
        ? 'arm_cloth_novice'
        : 'arm_leather';
  const starterArmor = createItemInstance(starterArmorId, 1, 'common');

  const starterTier1 = job.skills.filter((s) => s.treeTier === 1).slice(0, 2);
  const initialSkillLevels: Record<string, number> = {};
  starterTier1.forEach((s) => {
    initialSkillLevels[s.id] = 1;
  });

  const player: PlayerState = {
    name: name.trim() || 'Wayfarer',
    x: TOWN_SPAWN_X,
    y: TOWN_SPAWN_Y,
    facing: 'right',
    regionId: 'desa_awal',
    activeJob: jobId,
    unlockedJobs: [jobId],
    baseLevel: 1,
    baseExp: 0,
    baseNextExp: getBaseNextExp(1),
    statPoints: 2,
    skillPoints: 3,
    skillLevels: initialSkillLevels,
    equippedSkillIds: starterTier1.map((s) => s.id),
    unlockedPassiveIds: [],
    passiveLevels: {},
    equippedPassiveIds: [],
    stats: { ...job.baseStats },
    hp: 100,
    maxHp: 100,
    mp: 60,
    maxMp: 60,
    stamina: 100,
    maxStamina: 100,
    hunger: 92,
    thirst: 92,
    gold: 85,
    jobProgress,
    equippedPassives: [],
    weaponMastery,
    lifeSkills,
    equipment: {
      weapon: starterWeapon,
      armor: starterArmor,
    },
    inventory: [
      createItemInstance('pot_hp_small', 3),
      createItemInstance('pot_mp_small', 2),
      createItemInstance('food_bread', 3),
      createItemInstance('drink_water', 3),
      createItemInstance('util_lockpick', 2),
      createItemInstance('key_bronze', 1),
      createItemInstance('util_return_scroll', 1),
    ],
    quickSlots: ['pot_hp_small', 'pot_mp_small', 'food_bread', 'drink_water'],
    cooldowns: {},
    statuses: [],
    allies: [],
    quests: [],
    killsTotal: 0,
    chestsOpened: 0,
    hitFlash: 0,
  };

  const derived = getDerivedStats(player);
  player.maxHp = derived.maxHp;
  player.hp = derived.maxHp;
  player.maxMp = derived.maxMp;
  player.mp = derived.maxMp;
  player.maxStamina = derived.maxStamina;
  player.stamina = derived.maxStamina;

  const world: WorldState = {
    turn: 1,
    day: 1,
    hour: 8,
    minute: 0,
    regions,
    guildBoardQuests: [],
    worldFeed: [
      makeLog(1, 'Welcome to the Realm of Valdris! Visit the Quest Board in the village plaza for your first contracts.', 'world'),
      makeLog(1, 'Guild Rumor: King Slime of the Glade has been spotted in eastern Whispering Meadows.', 'world'),
      makeLog(1, 'Warning: Obsidian Dragon Ignis still slumbers within the Volcanic Cavern Caldera.', 'world'),
    ],
    actionLog: [
      makeLog(1, `${player.name} begins their journey as a ${job.name} in Valdris Village.`, 'system'),
      makeLog(1, 'Tip: Check the Quest Board in the central plaza for level-scaled contracts, or visit Master Torin to Enchant gear!', 'system'),
    ],
  };

  syncQuestBoardForPlayer(player, world);
  revealFog(world.regions.desa_awal, player.x, player.y, 8);
  return { player, world };
}

export function saveGame(bundle: GameBundle): boolean {
  try {
    const payload: GameSaveData = {
      version: 2,
      savedAt: new Date().toISOString(),
      player: bundle.player,
      world: bundle.world,
    };
    localStorage.setItem(SAVE_STORAGE_KEY, JSON.stringify(payload));
    return true;
  } catch {
    return false;
  }
}

export function loadGame(): GameBundle | null {
  try {
    const raw = localStorage.getItem(SAVE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as GameSaveData;
    if (!parsed?.player || !parsed?.world) return null;

    // Migrate legacy static dungeon floor IDs to unified multi-floor dungeons
    const legacyRegionMap: Record<string, { id: RegionId; floor: number }> = {
      reruntuhan_lt2: { id: 'reruntuhan_kuno', floor: 2 },
      reruntuhan_lt3: { id: 'reruntuhan_kuno', floor: 3 },
      gua_vulkanik_lt2: { id: 'gua_vulkanik', floor: 2 },
      benteng_tenggelam_lt2: { id: 'benteng_tenggelam', floor: 2 },
    };
    const rawRid = parsed.player.regionId as string;
    let migratedLegacyFloor: number | null = null;
    if (legacyRegionMap[rawRid]) {
      parsed.player.regionId = legacyRegionMap[rawRid].id;
      migratedLegacyFloor = legacyRegionMap[rawRid].floor;
    }

    // Migrate regions metadata, expanded 40x30 dimensions, dynamic 10-50F dungeons, portals, NPCs & English display strings
    const freshRegions = createInitialRegions();
    let resizedAnyRegion = false;
    (Object.keys(freshRegions) as RegionId[]).forEach((rid) => {
      const savedReg = parsed.world.regions[rid];
      const freshReg = freshRegions[rid];
      if (!savedReg) {
        parsed.world.regions[rid] = freshReg;
        return;
      }
      // Upgrade older smaller maps or old static dungeons into dynamic 10F-50F dungeons
      if (
        savedReg.width !== freshReg.width ||
        savedReg.height !== freshReg.height ||
        (freshReg.dungeonMaxFloors && savedReg.dungeonMaxFloors !== freshReg.dungeonMaxFloors)
      ) {
        const openedChestIds = new Set(savedReg.chests.filter((c) => c.opened).map((c) => c.id));
        freshReg.chests.forEach((c) => {
          if (openedChestIds.has(c.id)) c.opened = true;
        });
        parsed.world.regions[rid] = freshReg;
        resizedAnyRegion = true;
        return;
      }
      savedReg.name = freshReg.name;
      savedReg.subtitle = freshReg.subtitle;
      if (!freshReg.dungeonMaxFloors) {
        savedReg.minLevel = freshReg.minLevel;
        savedReg.maxLevel = freshReg.maxLevel;
        savedReg.dangerLabel = freshReg.dangerLabel;
        savedReg.portals = freshReg.portals;
      } else {
        savedReg.dungeonCategory = freshReg.dungeonCategory;
        savedReg.dungeonBaseMinLevel = freshReg.dungeonBaseMinLevel;
        savedReg.dungeonBaseMaxLevel = freshReg.dungeonBaseMaxLevel;
        savedReg.dungeonExitRegion = freshReg.dungeonExitRegion;
        savedReg.dungeonExitX = freshReg.dungeonExitX;
        savedReg.dungeonExitY = freshReg.dungeonExitY;
        savedReg.dungeonBossPool = freshReg.dungeonBossPool;
        savedReg.dungeonMiniBossPool = freshReg.dungeonMiniBossPool;
        savedReg.dungeonHighestFloor = Math.max(savedReg.dungeonHighestFloor || 1, savedReg.dungeonFloor || 1);
      }
      savedReg.dangerLevel = freshReg.dangerLevel;
      savedReg.dungeonName = freshReg.dungeonName;
      savedReg.dungeonMaxFloors = freshReg.dungeonMaxFloors;
      savedReg.spawnTable = freshReg.spawnTable;
      // Sync monster, NPC, and resource names to English
      savedReg.monsters.forEach((m) => {
        const tpl = MONSTER_TEMPLATES[m.templateId];
        if (tpl) m.name = tpl.name;
      });
      savedReg.npcs.forEach((npc) => {
        const freshNpc = freshReg.npcs.find((fn) => fn.id === npc.id);
        if (freshNpc) {
          npc.name = freshNpc.name;
          npc.title = freshNpc.title;
          npc.dialogue = freshNpc.dialogue;
        }
      });
      savedReg.resources.forEach((res) => {
        const freshRes = freshReg.resources.find((fr) => fr.id === res.id);
        if (freshRes) res.name = freshRes.name;
      });
      if (!freshReg.dungeonMaxFloors) {
        freshReg.portals.forEach((p) => {
          if (savedReg.tiles[p.y]?.[p.x] !== undefined) {
            savedReg.tiles[p.y][p.x] = 'portal';
          }
          const ix = Math.max(1, Math.min(savedReg.width - 2, p.x === 0 ? 1 : p.x === savedReg.width - 1 ? savedReg.width - 2 : p.x));
          const iy = Math.max(1, Math.min(savedReg.height - 2, p.y === 0 ? 1 : p.y === savedReg.height - 1 ? savedReg.height - 2 : p.y));
          if (savedReg.tiles[iy]?.[ix] && !isTileWalkable(savedReg.tiles[iy][ix])) {
            savedReg.tiles[iy][ix] = freshReg.tiles[iy][ix];
          }
        });
      }
    });

    if (migratedLegacyFloor && parsed.world.regions[parsed.player.regionId]?.dungeonMaxFloors) {
      applyDungeonFloor(parsed.world.regions[parsed.player.regionId], migratedLegacyFloor);
      parsed.player.x = 19;
      parsed.player.y = 2;
    }

    if (!Array.isArray(parsed.world.guildBoardQuests)) {
      parsed.world.guildBoardQuests = [];
    }

    if (!parsed.world.regions[parsed.player.regionId]) {
      parsed.player.regionId = 'desa_awal';
      parsed.player.x = TOWN_SPAWN_X;
      parsed.player.y = TOWN_SPAWN_Y;
    } else if (resizedAnyRegion) {
      const curReg = parsed.world.regions[parsed.player.regionId];
      if (parsed.player.regionId === 'desa_awal') {
        parsed.player.x = TOWN_SPAWN_X;
        parsed.player.y = TOWN_SPAWN_Y;
      } else {
        const cx = Math.max(2, Math.min(curReg.width - 3, parsed.player.x));
        const cy = Math.max(2, Math.min(curReg.height - 3, parsed.player.y));
        if (isTileWalkable(curReg.tiles[cy]?.[cx])) {
          parsed.player.x = cx;
          parsed.player.y = cy;
        } else {
          // Place near the first portal entrance if previous tile is no longer walkable
          const firstPortal = curReg.portals[0];
          const safeX = firstPortal
            ? Math.max(2, Math.min(curReg.width - 3, firstPortal.x === 0 ? 2 : firstPortal.x === curReg.width - 1 ? curReg.width - 3 : firstPortal.x))
            : Math.floor(curReg.width / 2);
          const safeY = firstPortal
            ? Math.max(2, Math.min(curReg.height - 3, firstPortal.y === 0 ? 2 : firstPortal.y === curReg.height - 1 ? curReg.height - 3 : firstPortal.y))
            : Math.floor(curReg.height / 2);
          parsed.player.x = safeX;
          parsed.player.y = safeY;
        }
      }
      revealFog(curReg, parsed.player.x, parsed.player.y, 8);
      repositionAlliesNearPlayer(parsed.player, curReg);
    }

    const townNpcs = parsed.world.regions.desa_awal.npcs;
    const freshEquipNpc = freshRegions.desa_awal.npcs.find((n) => n.id === 'npc_equip_merch');
    if (freshEquipNpc && !townNpcs.some((n) => n.id === 'npc_equip_merch')) {
      townNpcs.push(freshEquipNpc);
    }
    const freshQuestBoard = freshRegions.desa_awal.npcs.find((n) => n.id === 'npc_quest_board');
    if (freshQuestBoard && !townNpcs.some((n) => n.id === 'npc_quest_board')) {
      townNpcs.unshift(freshQuestBoard);
    }

    // Ensure Quest Board has level-scaled & status-tailored contracts for the player
    if (!Array.isArray(parsed.world.guildBoardQuests)) {
      parsed.world.guildBoardQuests = [];
    }
    if (!Array.isArray(parsed.player.quests)) {
      parsed.player.quests = [];
    }
    syncQuestBoardForPlayer(parsed.player, parsed.world);

    // Migrate item names to English (preserve enchantLevel cleanly)
    const syncItemName = (inst?: ItemInstance) => {
      if (!inst) return;
      const tpl = ITEM_TEMPLATES[inst.templateId];
      if (!tpl) return;
      const isEquip = ['weapon', 'helm', 'armor', 'boots', 'accessory'].includes(tpl.category);
      if (isEquip && inst.enchantLevel === undefined) inst.enchantLevel = 0;
      inst.name = inst.affixes?.length ? `${tpl.name} [${inst.affixes[0].label}]` : tpl.name;
    };
    (parsed.player.inventory || []).forEach(syncItemName);
    Object.values(parsed.player.equipment || {}).forEach(syncItemName);

    // Migrate Skill Tree, Selectable Passives & Tiered Jobs for older saves
    if (!Array.isArray(parsed.player.unlockedJobs) || parsed.player.unlockedJobs.length === 0) {
      const unlocked = new Set<JobId>([parsed.player.activeJob]);
      STARTER_JOBS.forEach((sj) => {
        if ((parsed.player.jobProgress?.[sj.id]?.level || 1) > 1) unlocked.add(sj.id);
      });
      parsed.player.unlockedJobs = Array.from(unlocked);
    }
    if (typeof parsed.player.skillPoints !== 'number') {
      parsed.player.skillPoints = Math.max(3, (parsed.player.baseLevel || 1) + 2);
    }
    if (!parsed.player.skillLevels || typeof parsed.player.skillLevels !== 'object') {
      parsed.player.skillLevels = {};
    }
    if (!Array.isArray(parsed.player.equippedSkillIds)) {
      parsed.player.equippedSkillIds = [];
    }
    if (!Array.isArray(parsed.player.unlockedPassiveIds)) {
      parsed.player.unlockedPassiveIds = [];
    }
    if (!parsed.player.passiveLevels || typeof parsed.player.passiveLevels !== 'object') {
      parsed.player.passiveLevels = {};
    }
    parsed.player.unlockedPassiveIds.forEach((pid) => {
      if (!parsed.player.passiveLevels[pid] || parsed.player.passiveLevels[pid] < 1) {
        parsed.player.passiveLevels[pid] = 1;
      }
    });
    if (!Array.isArray(parsed.player.equippedPassiveIds)) {
      parsed.player.equippedPassiveIds = [];
    }
    parsed.player.baseLevel = Math.min(MAX_PLAYER_LEVEL, Math.max(1, parsed.player.baseLevel || 1));
    parsed.player.baseNextExp = getBaseNextExp(parsed.player.baseLevel);
    if (parsed.player.baseLevel >= MAX_PLAYER_LEVEL) {
      parsed.player.baseExp = 0;
    }
    ensureJobStarterSkill(parsed.player, parsed.player.activeJob);

    parsed.player.allies = (parsed.player.allies || []).slice(0, 2).map((a) => ({
      ...a,
      tactic: a.tactic || 'aggressive',
      skillCooldowns: a.skillCooldowns || {},
    }));

    return { player: parsed.player, world: parsed.world };
  } catch {
    return null;
  }
}

export function hasSavedGame(): boolean {
  try {
    return !!localStorage.getItem(SAVE_STORAGE_KEY);
  } catch {
    return false;
  }
}

export function clearSavedGame(): void {
  try {
    localStorage.removeItem(SAVE_STORAGE_KEY);
  } catch {
    // ignore storage errors
  }
}

// Simple A* pathfinding on the 28x22 grid
export function findPath(
  region: RegionState,
  sx: number,
  sy: number,
  gx: number,
  gy: number,
  allowGoalBlocked = false
): { x: number; y: number }[] {
  if (sx === gx && sy === gy) return [];
  if (gx < 0 || gx >= region.width || gy < 0 || gy >= region.height) return [];
  if (!allowGoalBlocked && !isTileWalkable(region.tiles[gy][gx])) return [];

  const key = (x: number, y: number) => `${x},${y}`;
  const open: { x: number; y: number; g: number; f: number }[] = [
    { x: sx, y: sy, g: 0, f: Math.abs(gx - sx) + Math.abs(gy - sy) },
  ];
  const cameFrom = new Map<string, { x: number; y: number }>();
  const gScore = new Map<string, number>([[key(sx, sy), 0]]);
  const closed = new Set<string>();

  const dirs = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ];

  let iter = 0;
  while (open.length > 0 && iter < 450) {
    iter++;
    open.sort((a, b) => a.f - b.f);
    const cur = open.shift()!;
    const ck = key(cur.x, cur.y);
    if (cur.x === gx && cur.y === gy) {
      const path: { x: number; y: number }[] = [];
      let p: { x: number; y: number } | undefined = { x: gx, y: gy };
      while (p && !(p.x === sx && p.y === sy)) {
        path.unshift(p);
        p = cameFrom.get(key(p.x, p.y));
      }
      return path;
    }
    closed.add(ck);

    for (const [dx, dy] of dirs) {
      const nx = cur.x + dx;
      const ny = cur.y + dy;
      if (nx < 0 || nx >= region.width || ny < 0 || ny >= region.height) continue;
      const nk = key(nx, ny);
      if (closed.has(nk)) continue;

      const isGoal = nx === gx && ny === gy;
      if (!isGoal) {
        if (!isTileWalkable(region.tiles[ny][nx])) continue;
        if (region.monsters.some((m) => m.x === nx && m.y === ny)) continue;
        if (region.npcs.some((n) => n.x === nx && n.y === ny)) continue;
        if (region.chests.some((c) => !c.opened && c.x === nx && c.y === ny)) continue;
      }

      const tg = cur.g + 1;
      if (tg < (gScore.get(nk) ?? Infinity)) {
        cameFrom.set(nk, { x: cur.x, y: cur.y });
        gScore.set(nk, tg);
        const h = Math.abs(gx - nx) + Math.abs(gy - ny);
        open.push({ x: nx, y: ny, g: tg, f: tg + h });
      }
    }
  }
  return [];
}

function gainWeaponMastery(player: PlayerState, world: WorldState, weaponType: WeaponType | undefined, amount: number) {
  if (!weaponType) return;
  const m = player.weaponMastery[weaponType];
  if (!m) return;
  m.exp += amount;
  while (m.exp >= m.nextExp) {
    m.exp -= m.nextExp;
    m.level += 1;
    m.nextExp = Math.round(m.nextExp * 1.45);
    pushLog(world, `Weapon Mastery (${weaponType.toUpperCase()}) reached Lv. ${m.level}!`, 'system');
  }
}

export function gainLifeSkill(player: PlayerState, world: WorldState, skill: LifeSkillKey, amount: number) {
  const ls = player.lifeSkills[skill];
  ls.exp += amount;
  const labels: Record<LifeSkillKey, string> = {
    cooking: 'Cooking',
    alchemy: 'Alchemy',
    lockpicking: 'Lockpicking',
    smithing: 'Smithing',
    foraging: 'Foraging',
  };
  while (ls.exp >= ls.nextExp) {
    ls.exp -= ls.nextExp;
    ls.level += 1;
    ls.nextExp = Math.round(ls.nextExp * 1.45);
    pushLog(world, `${labels[skill]} skill increased to Lv. ${ls.level}!`, 'system');
  }
}

export function calculateLevelScaledExp(
  rawExp: number,
  playerLevel: number,
  mobLevel: number
): { exp: number; penaltyPct: number } {
  const levelDiff = playerLevel - mobLevel;
  if (levelDiff <= 0) {
    return { exp: Math.max(1, rawExp), penaltyPct: 0 };
  }
  const penaltyPct = Math.min(100, levelDiff * 15);
  const mult = Math.max(0, 1 - levelDiff * 0.15);
  const scaled = Math.max(1, Math.round(rawExp * mult));
  return { exp: scaled, penaltyPct };
}

export function grantExperience(
  player: PlayerState,
  world: WorldState,
  baseExp: number,
  jobExp: number,
  fx?: FxSink,
  skipExpBonus = false
) {
  const passives = getEquippedPassiveBonuses(player);
  const expMult = skipExpBonus ? 1 : 1 + passives.expBonusPct / 100;
  const finalBaseExp = Math.max(1, Math.round(baseExp * expMult));
  const finalJobExp = Math.max(1, Math.round(jobExp * expMult));

  let leveled = false;
  let baseLeveled = false;
  if (player.baseLevel < MAX_PLAYER_LEVEL) {
    player.baseExp += finalBaseExp;
    while (player.baseLevel < MAX_PLAYER_LEVEL && player.baseExp >= player.baseNextExp) {
      player.baseExp -= player.baseNextExp;
      player.baseLevel += 1;
      player.baseNextExp = getBaseNextExp(player.baseLevel);
      // Grant 2 or 3 Stat Points per Base Level Up (alternating +3 on even levels, +2 on odd levels) and +1 Skill Point
      const gainedStatPts = player.baseLevel % 2 === 0 ? 3 : 2;
      player.statPoints += gainedStatPts;
      player.skillPoints = (player.skillPoints || 0) + 1;
      const d = getDerivedStats(player);
      player.maxHp = d.maxHp;
      player.maxMp = d.maxMp;
      player.maxStamina = d.maxStamina;
      player.hp = player.maxHp;
      player.mp = player.maxMp;
      player.stamina = player.maxStamina;
      leveled = true;
      baseLeveled = true;
      pushLog(
        world,
        player.baseLevel >= MAX_PLAYER_LEVEL
          ? `MAX LEVEL REACHED! Base Level is now Lv. ${MAX_PLAYER_LEVEL} (+${gainedStatPts} Stat Points, +1 Skill Point)!`
          : `LEVEL UP! Base Level is now Lv. ${player.baseLevel} (+${gainedStatPts} Stat Points, +1 Skill Point).`,
        'system'
      );
    }
    if (player.baseLevel >= MAX_PLAYER_LEVEL) {
      player.baseExp = 0;
    }
  }

  const jp = player.jobProgress[player.activeJob];
  jp.exp += finalJobExp;
  while (jp.exp >= jp.nextExp) {
    jp.exp -= jp.nextExp;
    jp.level += 1;
    jp.nextExp = Math.round(jp.nextExp * 1.44);
    player.skillPoints = (player.skillPoints || 0) + 1;
    leveled = true;
    const job = JOBS[player.activeJob];
    pushLog(
      world,
      `${job.name} reached Job Lv. ${jp.level}! (+1 Skill Point — open Skills & Jobs (K) to unlock Active & Passive skills!)`,
      'system'
    );
  }

  if (baseLeveled) {
    const refreshed = syncQuestBoardForPlayer(player, world);
    if (refreshed) {
      pushLog(world, `Valdris Quest Board updated with new Lv. ${player.baseLevel} contracts!`, 'quest');
    }
  }

  if (leveled) {
    audio.levelUp();
    fx?.floatText(player.x, player.y, 'LEVEL UP!', '#facc15', true);
    fx?.vfx(player.x, player.y, 'levelup', '#facc15', 1.5);
  }
}

interface DynamicHuntEntry {
  targetId: string;
  regionHint: string;
  minLv: number;
  maxLv: number;
  tier: 'normal' | 'elite' | 'boss';
}

const DYNAMIC_HUNT_POOL: DynamicHuntEntry[] = [
  { targetId: 'slime_green', regionHint: 'Whispering Meadows', minLv: 1, maxLv: 4, tier: 'normal' },
  { targetId: 'wild_wolf', regionHint: 'Whispering Meadows', minLv: 1, maxLv: 5, tier: 'normal' },
  { targetId: 'goblin_scout', regionHint: 'Whispering Meadows / Ironfang Warren', minLv: 2, maxLv: 6, tier: 'normal' },
  { targetId: 'coral_crab', regionHint: 'Sunbreak Coast', minLv: 3, maxLv: 7, tier: 'normal' },
  { targetId: 'coast_corsair', regionHint: 'Sunbreak Coast', minLv: 3, maxLv: 8, tier: 'normal' },
  { targetId: 'slime_king', regionHint: 'Whispering Meadows (East)', minLv: 3, maxLv: 7, tier: 'boss' },
  { targetId: 'forest_bandit', regionHint: 'Shadowed Woods', minLv: 4, maxLv: 8, tier: 'normal' },
  { targetId: 'bandit_archer', regionHint: 'Shadowed Woods', minLv: 4, maxLv: 9, tier: 'normal' },
  { targetId: 'mist_stalker', regionHint: 'Silver Mist Valley', minLv: 5, maxLv: 9, tier: 'normal' },
  { targetId: 'giant_spider', regionHint: 'Shadowed Woods', minLv: 5, maxLv: 10, tier: 'normal' },
  { targetId: 'tide_serpent', regionHint: 'Sunbreak Coast', minLv: 5, maxLv: 10, tier: 'elite' },
  { targetId: 'bandit_chief', regionHint: 'Shadowed Woods', minLv: 6, maxLv: 11, tier: 'elite' },
  { targetId: 'canyon_raider', regionHint: 'Crimson Canyon', minLv: 7, maxLv: 12, tier: 'normal' },
  { targetId: 'skeleton_warrior', regionHint: 'Ancient Ruins of Valdris', minLv: 7, maxLv: 13, tier: 'normal' },
  { targetId: 'goblin_warlord', regionHint: 'Ironfang Goblin Warren (F10)', minLv: 8, maxLv: 13, tier: 'boss' },
  { targetId: 'canyon_wyvern', regionHint: 'Crimson Canyon', minLv: 9, maxLv: 14, tier: 'normal' },
  { targetId: 'minotaur_chief', regionHint: 'Crimson Canyon', minLv: 10, maxLv: 15, tier: 'elite' },
  { targetId: 'cursed_knight_boss', regionHint: 'Ancient Ruins of Valdris (F10)', minLv: 10, maxLv: 16, tier: 'boss' },
  { targetId: 'swamp_ghoul', regionHint: 'Cursed Mire', minLv: 11, maxLv: 16, tier: 'normal' },
  { targetId: 'swamp_witch', regionHint: 'Cursed Mire', minLv: 12, maxLv: 17, tier: 'normal' },
  { targetId: 'frost_wraith', regionHint: 'Northern Frostlands', minLv: 12, maxLv: 18, tier: 'normal' },
  { targetId: 'dune_scorpion', regionHint: 'Sunscorched Dunes', minLv: 13, maxLv: 19, tier: 'normal' },
  { targetId: 'frost_king', regionHint: 'Northern Frostlands', minLv: 14, maxLv: 20, tier: 'boss' },
  { targetId: 'mire_queen', regionHint: 'Cursed Mire', minLv: 14, maxLv: 20, tier: 'boss' },
  { targetId: 'fire_salamander', regionHint: 'Ignis Volcanic Cavern', minLv: 15, maxLv: 21, tier: 'normal' },
  { targetId: 'sand_revenant', regionHint: 'Sunscorched Dunes', minLv: 15, maxLv: 22, tier: 'normal' },
  { targetId: 'pharaoh_sentinel', regionHint: 'Sunscorched Dunes', minLv: 16, maxLv: 23, tier: 'boss' },
  { targetId: 'thorn_boar', regionHint: 'Emerald Canopy Wilds', minLv: 17, maxLv: 24, tier: 'normal' },
  { targetId: 'canopy_druid', regionHint: 'Emerald Canopy Wilds', minLv: 18, maxLv: 25, tier: 'normal' },
  { targetId: 'obsidian_dragon', regionHint: 'Ignis Volcanic Cavern (F10)', minLv: 18, maxLv: 26, tier: 'boss' },
  { targetId: 'storm_harpy', regionHint: 'Stormpeak Highlands', minLv: 20, maxLv: 27, tier: 'normal' },
  { targetId: 'tempest_wolf', regionHint: 'Stormpeak Highlands', minLv: 22, maxLv: 29, tier: 'normal' },
  { targetId: 'emerald_warden_boss', regionHint: 'Emerald Canopy Wilds', minLv: 20, maxLv: 28, tier: 'boss' },
  { targetId: 'crystal_stalker', regionHint: 'Prism Caverns', minLv: 24, maxLv: 31, tier: 'normal' },
  { targetId: 'thunder_lord_boss', regionHint: 'Stormpeak Highlands', minLv: 24, maxLv: 32, tier: 'boss' },
  { targetId: 'ash_stalker', regionHint: 'Ashen Badlands', minLv: 27, maxLv: 35, tier: 'normal' },
  { targetId: 'cinder_knight', regionHint: 'Ashen Badlands', minLv: 29, maxLv: 37, tier: 'normal' },
  { targetId: 'crystal_leviathan_boss', regionHint: 'Prism Caverns (F10)', minLv: 30, maxLv: 38, tier: 'boss' },
  { targetId: 'blood_reaper', regionHint: 'Crimson Bloodwoods', minLv: 31, maxLv: 39, tier: 'normal' },
  { targetId: 'molten_stalker', regionHint: 'Titan Caldera', minLv: 34, maxLv: 42, tier: 'normal' },
  { targetId: 'sanguine_count_boss', regionHint: 'Crimson Bloodwoods', minLv: 35, maxLv: 43, tier: 'boss' },
  { targetId: 'sky_wyrmling', regionHint: 'Dragonspine Spire', minLv: 36, maxLv: 45, tier: 'normal' },
  { targetId: 'umbral_assassin', regionHint: 'Umbral Rift', minLv: 38, maxLv: 46, tier: 'normal' },
  { targetId: 'astral_sentinel', regionHint: 'Astral Sanctum', minLv: 40, maxLv: 48, tier: 'normal' },
  { targetId: 'obsidian_wyrm_boss', regionHint: 'Dragonspine Spire (F10)', minLv: 41, maxLv: 50, tier: 'boss' },
  { targetId: 'void_knight', regionHint: 'Eternal Abyssal Labyrinth', minLv: 44, maxLv: 50, tier: 'normal' },
  { targetId: 'void_behemoth', regionHint: 'Eternal Abyssal Labyrinth', minLv: 46, maxLv: 50, tier: 'elite' },
  { targetId: 'eternal_sovereign_boss', regionHint: 'Eternal Abyssal Labyrinth', minLv: 47, maxLv: 50, tier: 'boss' },
];

const DYNAMIC_GATHER_POOL: { itemId: string; name: string; regionHint: string; minLv: number; maxLv: number }[] = [
  { itemId: 'mat_herb', name: 'Wild Green Herb', regionHint: 'Valdris Village / Whispering Meadows', minLv: 1, maxLv: 10 },
  { itemId: 'mat_wood_plank', name: 'Seasoned Timber', regionHint: 'Whispering Meadows / Shadowed Woods', minLv: 1, maxLv: 14 },
  { itemId: 'mat_iron_ore', name: 'Raw Iron Ore', regionHint: 'Whispering Meadows / Sunbreak Coast / Shadowed Woods', minLv: 2, maxLv: 18 },
  { itemId: 'mat_swamp_shroom', name: 'Luminous Mire Cap', regionHint: 'Cursed Mire', minLv: 10, maxLv: 28 },
  { itemId: 'mat_mana_crystal', name: 'Aether Crystal', regionHint: 'Silver Mist Valley / Northern Frostlands / Prism Caverns', minLv: 6, maxLv: 50 },
  { itemId: 'mat_obsidian', name: 'Volcanic Obsidian', regionHint: 'Crimson Canyon / Ignis Volcanic Cavern / Titan Caldera', minLv: 14, maxLv: 50 },
];

let dynamicQuestCounter = 1;

function pickEnchantStoneForLevel(lv: number): string {
  if (lv >= 22) return 'mat_enchant_soulstone';
  if (lv >= 10) return 'mat_enchant_crystal';
  return 'mat_enchant_shard';
}

function generateDynamicQuestForPlayer(
  player: PlayerState,
  excludeTargetKeys: Set<string>,
  preferredKind?: 'hunt' | 'boss_hunt' | 'gather' | 'chest'
): Quest {
  const lv = Math.max(1, player.baseLevel);
  const jobName = JOBS[player.activeJob]?.name || 'Adventurer';
  const uid = `dq_${lv}_${Date.now().toString(36)}_${dynamicQuestCounter++}`;

  // Analyze player's current condition to tailor quest type & reward
  const lowGold = player.gold < 90 + lv * 20;
  const hpPotionCount = countItem(player, 'pot_hp_small') + countItem(player, 'pot_hp_med') + countItem(player, 'pot_hp_large');
  const lowPotions = hpPotionCount <= 1;
  const hasUnenchantedGear = Object.values(player.equipment).some((eq) => eq && (eq.enchantLevel || 0) < 3);

  const rewardGoldBase = Math.round(65 + lv * 28 + (lowGold ? 35 : 0));
  const rewardExpBase = Math.round(70 + lv * 34 + lv * lv * 1.4);
  const rewardJobExpBase = Math.round(rewardExpBase * 0.78);

  const defaultSupplyReward =
    lowPotions
      ? lv >= 16
        ? 'pot_hp_large'
        : lv >= 7
          ? 'pot_hp_med'
          : 'pot_hp_small'
      : hasUnenchantedGear && Math.random() < 0.55
        ? pickEnchantStoneForLevel(lv)
        : lv >= 20
          ? 'key_gold'
          : lv >= 9
            ? 'key_silver'
            : 'key_bronze';

  // 1. Boss / Elite Bounty (recommended for Lv. 3+)
  if (preferredKind === 'boss_hunt' && lv >= 3) {
    const elitePool = DYNAMIC_HUNT_POOL.filter(
      (h) =>
        (h.tier === 'boss' || h.tier === 'elite') &&
        lv >= h.minLv - 1 &&
        lv <= h.maxLv + 3 &&
        !excludeTargetKeys.has(`hunt:${h.targetId}`)
    );
    const chosen =
      elitePool.length > 0
        ? elitePool[Math.floor(Math.random() * elitePool.length)]
        : DYNAMIC_HUNT_POOL.filter((h) => h.tier === 'boss' || h.tier === 'elite').sort(
            (a, b) => Math.abs((a.minLv + a.maxLv) / 2 - lv) - Math.abs((b.minLv + b.maxLv) / 2 - lv)
          )[0];

    if (chosen) {
      const mobTpl = MONSTER_TEMPLATES[chosen.targetId];
      const mobName = mobTpl?.name || chosen.targetId;
      const isBoss = chosen.tier === 'boss';
      return {
        id: uid,
        title: isBoss ? `Boss Bounty: ${mobName}` : `Elite Hunt: ${mobName}`,
        description: `Tailored for Lv.${lv} ${jobName}: defeat ${mobName} in ${chosen.regionHint} to claim a high bounty and enchanting catalyst.`,
        type: 'hunt',
        targetId: chosen.targetId,
        targetName: mobName,
        regionHint: chosen.regionHint,
        required: isBoss ? 1 : 2,
        progress: 0,
        completed: false,
        claimed: false,
        rewardGold: Math.round(rewardGoldBase * (isBoss ? 1.85 : 1.45)),
        rewardExp: Math.round(rewardExpBase * (isBoss ? 1.9 : 1.45)),
        rewardJobExp: Math.round(rewardJobExpBase * (isBoss ? 1.8 : 1.4)),
        rewardItemId: pickEnchantStoneForLevel(lv),
        recommendedLevel: chosen.minLv,
        maxLevel: chosen.maxLv,
        categoryTag: isBoss ? 'Boss Bounty' : 'Elite Bounty',
      };
    }
  }

  // 2. Gather Material / Provision Order
  if (preferredKind === 'gather') {
    const gPool = DYNAMIC_GATHER_POOL.filter(
      (g) => lv >= g.minLv && lv <= g.maxLv && !excludeTargetKeys.has(`gather:${g.itemId}`)
    );
    const chosen = gPool.length > 0 ? gPool[Math.floor(Math.random() * gPool.length)] : DYNAMIC_GATHER_POOL[0];
    const reqQty = lv >= 12 ? 3 : 2;
    return {
      id: uid,
      title: lowPotions ? `Apothecary Supply: ${chosen.name}` : `Guild Order: ${chosen.name}`,
      description: `Gather ${reqQty} ${chosen.name} from glowing nodes in ${chosen.regionHint} to restock the Valdris Guild.`,
      type: 'gather',
      targetId: chosen.itemId,
      targetName: chosen.name,
      regionHint: chosen.regionHint,
      required: reqQty,
      progress: 0,
      completed: false,
      claimed: false,
      rewardGold: Math.round(rewardGoldBase * 0.95),
      rewardExp: Math.round(rewardExpBase * 0.85),
      rewardJobExp: Math.round(rewardJobExpBase * 0.85),
      rewardItemId: lowPotions ? (lv >= 15 ? 'pot_hp_large' : lv >= 6 ? 'pot_hp_med' : 'pot_hp_small') : defaultSupplyReward,
      recommendedLevel: chosen.minLv,
      maxLevel: Math.max(lv + 6, chosen.maxLv),
      categoryTag: lowPotions ? 'Survival Supply' : 'Resource Order',
    };
  }

  // 3. Treasure Chest Expedition
  if (preferredKind === 'chest' && !excludeTargetKeys.has('chest:any_chest')) {
    const reqChests = lv >= 15 ? 3 : 2;
    return {
      id: uid,
      title: lowGold ? `Emergency Treasury Run (Lv.${lv})` : `Relic Expedition (Lv.${lv})`,
      description: `Discover and open ${reqChests} treasure chests across the realm or dungeons. Ideal for earning extra Gold and gear upgrades.`,
      type: 'chest',
      targetId: 'any_chest',
      targetName: 'Treasure Chest',
      regionHint: 'Any Region or Dungeon',
      required: reqChests,
      progress: 0,
      completed: false,
      claimed: false,
      rewardGold: Math.round(rewardGoldBase * 1.25),
      rewardExp: Math.round(rewardExpBase * 0.95),
      rewardJobExp: Math.round(rewardJobExpBase * 0.95),
      rewardItemId: lowGold ? 'util_lockpick' : defaultSupplyReward,
      recommendedLevel: lv,
      maxLevel: lv + 6,
      categoryTag: lowGold ? 'Gold Relief' : 'Expedition',
    };
  }

  // 4. Standard Level-Matched Monster Hunt (default)
  const normalPool = DYNAMIC_HUNT_POOL.filter(
    (h) =>
      h.tier === 'normal' &&
      lv >= h.minLv - 1 &&
      lv <= h.maxLv + 2 &&
      !excludeTargetKeys.has(`hunt:${h.targetId}`)
  );
  const fallbackPool = DYNAMIC_HUNT_POOL.filter(
    (h) => h.tier === 'normal' && !excludeTargetKeys.has(`hunt:${h.targetId}`)
  ).sort((a, b) => Math.abs((a.minLv + a.maxLv) / 2 - lv) - Math.abs((b.minLv + b.maxLv) / 2 - lv));

  const chosen =
    normalPool.length > 0
      ? normalPool[Math.floor(Math.random() * normalPool.length)]
      : fallbackPool[0] || DYNAMIC_HUNT_POOL[0];
  const mobTpl = MONSTER_TEMPLATES[chosen.targetId];
  const mobName = mobTpl?.name || chosen.targetId;
  const reqCount = lv <= 3 ? 3 : lv <= 12 ? 4 : 5;

  return {
    id: uid,
    title: `Hunt: ${mobName} (Lv.${chosen.minLv}–${chosen.maxLv})`,
    description: `Matched to your Lv.${lv} ${jobName}: defeat ${reqCount} ${mobName} patrolling ${chosen.regionHint}.`,
    type: 'hunt',
    targetId: chosen.targetId,
    targetName: mobName,
    regionHint: chosen.regionHint,
    required: reqCount,
    progress: 0,
    completed: false,
    claimed: false,
    rewardGold: rewardGoldBase,
    rewardExp: rewardExpBase,
    rewardJobExp: rewardJobExpBase,
    rewardItemId: defaultSupplyReward,
    recommendedLevel: chosen.minLv,
    maxLevel: chosen.maxLv,
    categoryTag: 'Level Hunt',
  };
}

export function syncQuestBoardForPlayer(player: PlayerState, world: WorldState): boolean {
  const TARGET_BOARD_SIZE = 4;
  const lv = Math.max(1, player.baseLevel);
  const prevIds = (world.guildBoardQuests || []).map((q) => q.id).join(',');

  // Drop stale quests that are too far below or way too high above current player level
  const kept = (world.guildBoardQuests || []).filter((q) => {
    if (player.quests.some((pq) => pq.id === q.id)) return false;
    const minLv = q.recommendedLevel ?? 1;
    const maxLv = q.maxLevel ?? minLv + 5;
    return lv >= minLv - 2 && lv <= maxLv + 2;
  });

  const usedTargets = new Set<string>();
  [...player.quests.filter((q) => !q.claimed), ...kept].forEach((q) => {
    usedTargets.add(`${q.type}:${q.targetId}`);
  });

  // Ensure a balanced mix tailored to the player's current level & status
  const desiredSlots: ('hunt' | 'boss_hunt' | 'gather' | 'chest')[] =
    lv >= 3
      ? ['hunt', 'boss_hunt', 'gather', 'chest']
      : ['hunt', 'hunt', 'gather', 'chest'];

  let slotCursor = 0;
  while (kept.length < TARGET_BOARD_SIZE && slotCursor < 10) {
    const desiredKind = desiredSlots[kept.length % desiredSlots.length];
    const q = generateDynamicQuestForPlayer(player, usedTargets, desiredKind);
    usedTargets.add(`${q.type}:${q.targetId}`);
    kept.push(q);
    slotCursor += 1;
  }

  world.guildBoardQuests = kept.slice(0, TARGET_BOARD_SIZE);
  const nextIds = world.guildBoardQuests.map((q) => q.id).join(',');
  return prevIds !== nextIds;
}

export function acceptBoardQuest(player: PlayerState, world: WorldState, questId: string): boolean {
  const q = world.guildBoardQuests.find((gq) => gq.id === questId);
  if (!q) return false;
  if (player.quests.some((pq) => pq.id === q.id)) return false;
  player.quests.push({ ...q });
  world.guildBoardQuests = world.guildBoardQuests.filter((gq) => gq.id !== q.id);
  audio.uiClick();
  pushLog(world, `Accepted Quest Board contract: "${q.title}".`, 'quest');
  return true;
}

export function claimCompletedQuest(player: PlayerState, world: WorldState, questId: string): Quest | null {
  const q = player.quests.find((pq) => pq.id === questId);
  if (!q || !q.completed || q.claimed) return null;
  q.claimed = true;
  player.gold += q.rewardGold;
  grantExperience(player, world, q.rewardExp, q.rewardJobExp);
  if (q.rewardItemId) {
    addItemToInventory(player, createItemInstance(q.rewardItemId, 1));
  }
  // Remove claimed quest from active list so active quests stay clean & immediately generate a fresh replacement on the Town Quest Board
  player.quests = player.quests.filter((pq) => pq.id !== q.id);
  syncQuestBoardForPlayer(player, world);
  audio.levelUp();
  pushLog(
    world,
    `Claimed "${q.title}": +${q.rewardGold}G, +${q.rewardExp} EXP${
      q.rewardItemId ? `, +${ITEM_TEMPLATES[q.rewardItemId]?.name}` : ''
    }! A fresh contract has been posted on the Valdris Quest Board.`,
    'quest'
  );
  return q;
}

export const MAX_ENCHANT_LEVEL = 10;

export interface EnchantPreview {
  canEnchant: boolean;
  currentLevel: number;
  nextLevel: number;
  materialId: string;
  materialName: string;
  materialQty: number;
  goldCost: number;
  successRate: number;
  gainAtk: number;
  gainMag: number;
  gainDef: number;
  gainCrit: number;
  gainCritDmg: number;
  gainMaxHp: number;
  gainMaxMp: number;
}

export function getEnchantPreview(inst: ItemInstance, discountMult = 1): EnchantPreview | null {
  const tpl = ITEM_TEMPLATES[inst.templateId];
  if (!tpl) return null;
  const isEquip = ['weapon', 'helm', 'armor', 'boots', 'accessory'].includes(tpl.category);
  if (!isEquip) return null;

  const currentLevel = inst.enchantLevel || 0;
  const nextLevel = currentLevel + 1;
  const canEnchant = currentLevel < MAX_ENCHANT_LEVEL;

  const materialId =
    nextLevel <= 3
      ? 'mat_enchant_shard'
      : nextLevel <= 6
        ? 'mat_enchant_crystal'
        : 'mat_enchant_soulstone';
  const materialQty =
    nextLevel === 3 || nextLevel === 5 || nextLevel === 6 || nextLevel === 8 || nextLevel === 9
      ? 2
      : nextLevel === 10
        ? 3
        : 1;
  const materialName = ITEM_TEMPLATES[materialId]?.name || 'Runestone Shard';

  const tierFactor = Math.max(1, Math.min(6, Math.ceil((tpl.minLevel || 1) / 8)));
  const rawGold = 35 + nextLevel * 32 + tierFactor * 18;
  const goldCost = Math.max(15, Math.round(rawGold * discountMult));

  const successRate =
    nextLevel <= 3 ? 100 : nextLevel <= 5 ? 85 : nextLevel <= 7 ? 70 : nextLevel <= 9 ? 60 : 50;

  let gainAtk = 0;
  let gainMag = 0;
  let gainDef = 0;
  let gainCrit = 0;
  let gainCritDmg = 0;
  let gainMaxHp = 0;
  let gainMaxMp = 0;

  if (tpl.category === 'weapon') {
    if ((tpl.atk || 0) >= (tpl.mag || 0)) {
      gainAtk = Math.max(2, Math.round(2 + tierFactor * 0.9 + (nextLevel >= 6 ? 1 : 0)));
      if ((tpl.mag || 0) > 0) gainMag = Math.max(1, Math.round(1 + tierFactor * 0.5));
    } else {
      gainMag = Math.max(2, Math.round(2 + tierFactor * 0.9 + (nextLevel >= 6 ? 1 : 0)));
      if ((tpl.atk || 0) > 0) gainAtk = Math.max(1, Math.round(1 + tierFactor * 0.5));
    }
    if (nextLevel % 2 === 1) gainCrit = 1;
    gainCritDmg = nextLevel >= 5 ? 3 : 2;
  } else if (tpl.category === 'armor' || tpl.category === 'helm' || tpl.category === 'boots') {
    const slotScale = tpl.category === 'armor' ? 1.25 : 1.0;
    gainDef = Math.max(1, Math.round((1.5 + tierFactor * 0.5) * slotScale));
    gainMaxHp = Math.max(8, Math.round((8 + tierFactor * 4) * slotScale));
    if ((tpl.maxMp || 0) > 0) gainMaxMp = 5;
  } else if (tpl.category === 'accessory') {
    if ((tpl.atk || 0) > 0) gainAtk = Math.max(1, Math.round(1 + tierFactor * 0.5));
    if ((tpl.mag || 0) > 0) gainMag = Math.max(1, Math.round(1 + tierFactor * 0.5));
    if ((tpl.def || 0) > 0) gainDef = Math.max(1, Math.round(1 + tierFactor * 0.4));
    if ((tpl.crit || 0) > 0 || gainAtk === 0 && gainMag === 0) gainCrit = 1;
    if ((tpl.maxHp || 0) > 0 || gainDef > 0) gainMaxHp = 10;
    if ((tpl.maxMp || 0) > 0 || gainMag > 0) gainMaxMp = 6;
  }

  return {
    canEnchant,
    currentLevel,
    nextLevel,
    materialId,
    materialName,
    materialQty,
    goldCost,
    successRate,
    gainAtk,
    gainMag,
    gainDef,
    gainCrit,
    gainCritDmg,
    gainMaxHp,
    gainMaxMp,
  };
}

export function enchantEquipmentItem(
  player: PlayerState,
  world: WorldState,
  itemUid: string,
  discountMult = 1
): { ok: boolean; success?: boolean; msg: string } {
  const equippedEntry = (Object.values(player.equipment) as (ItemInstance | undefined)[]).find(
    (e) => e?.uid === itemUid
  );
  const bagEntry = player.inventory.find((i) => i.uid === itemUid);
  const inst = equippedEntry || bagEntry;
  if (!inst) return { ok: false, msg: 'Selected equipment not found.' };

  const preview = getEnchantPreview(inst, discountMult);
  if (!preview) return { ok: false, msg: 'This item cannot be enchanted.' };
  if (!preview.canEnchant) {
    return { ok: false, msg: `${inst.name} is already at maximum enchantment (+${MAX_ENCHANT_LEVEL})!` };
  }

  if (player.gold < preview.goldCost) {
    audio.error();
    return { ok: false, msg: `Not enough Gold! Requires ${preview.goldCost}G.` };
  }
  const ownedMats = countItem(player, preview.materialId);
  if (ownedMats < preview.materialQty) {
    audio.error();
    return {
      ok: false,
      msg: `Missing ${preview.materialName}! Need ${preview.materialQty} (you have ${ownedMats}).`,
    };
  }

  player.gold -= preview.goldCost;
  removeItemByTemplate(player, preview.materialId, preview.materialQty);

  const succeeded = Math.random() * 100 < preview.successRate;
  if (!succeeded) {
    audio.error();
    const msg = `Enchant failed (${preview.successRate}% chance)! ${inst.name} remains safely at +${preview.currentLevel} (materials & ${preview.goldCost}G consumed).`;
    pushLog(world, msg, 'system');
    return { ok: true, success: false, msg };
  }

  inst.enchantLevel = preview.nextLevel;
  inst.bonusAtk += preview.gainAtk;
  inst.bonusMag += preview.gainMag;
  inst.bonusDef += preview.gainDef;
  inst.bonusCrit += preview.gainCrit;
  inst.bonusCritDmg = (inst.bonusCritDmg || 0) + preview.gainCritDmg;
  inst.bonusMaxHp = (inst.bonusMaxHp || 0) + preview.gainMaxHp;
  inst.bonusMaxMp = (inst.bonusMaxMp || 0) + preview.gainMaxMp;

  const d = getDerivedStats(player);
  player.maxHp = d.maxHp;
  player.maxMp = d.maxMp;
  player.maxStamina = d.maxStamina;
  player.hp = Math.min(player.maxHp, player.hp + preview.gainMaxHp);
  player.mp = Math.min(player.maxMp, player.mp + preview.gainMaxMp);

  audio.levelUp();
  const gains: string[] = [];
  if (preview.gainAtk) gains.push(`+${preview.gainAtk} ATK`);
  if (preview.gainMag) gains.push(`+${preview.gainMag} MAG`);
  if (preview.gainDef) gains.push(`+${preview.gainDef} DEF`);
  if (preview.gainCrit) gains.push(`+${preview.gainCrit}% CRIT`);
  if (preview.gainCritDmg) gains.push(`+${preview.gainCritDmg}% CDMG`);
  if (preview.gainMaxHp) gains.push(`+${preview.gainMaxHp} HP`);
  if (preview.gainMaxMp) gains.push(`+${preview.gainMaxMp} MP`);

  const msg = `ENCHANT SUCCESS! ${inst.name} is now +${preview.nextLevel} (${gains.join(', ')})!`;
  pushLog(world, msg, 'loot');
  return { ok: true, success: true, msg };
}

export function updateQuestProgress(player: PlayerState, world: WorldState, type: Quest['type'], targetId: string, qty = 1) {
  player.quests.forEach((q) => {
    if (q.completed || q.claimed) return;
    if (q.type === type && (q.targetId === targetId || q.targetId === 'any_chest')) {
      q.progress = Math.min(q.required, q.progress + qty);
      if (q.progress >= q.required) {
        q.completed = true;
        pushLog(world, `Quest "${q.title}" completed! Claim your reward at the Valdris Quest Board or Quests panel (Q).`, 'quest');
        audio.levelUp();
      }
    }
  });
}

function handleMonsterDeath(
  player: PlayerState,
  world: WorldState,
  region: RegionState,
  mob: MonsterEntity,
  fx?: FxSink
): { exp: number; jobExp: number; gold: number; drops: string[] } {
  const tpl = MONSTER_TEMPLATES[mob.templateId];
  region.monsters = region.monsters.filter((m) => m.id !== mob.id);
  player.killsTotal += 1;

  const passives = getEquippedPassiveBonuses(player);
  const goldBase = tpl.goldMin + Math.floor(Math.random() * (tpl.goldMax - tpl.goldMin + 1));
  const goldMult = (hasPassive(player, 'bard') ? 1.25 : 1.0) + passives.goldFindPct / 100;
  const goldEarned = Math.round(goldBase * goldMult);
  player.gold += goldEarned;

  const scaledBase = calculateLevelScaledExp(tpl.expReward, player.baseLevel, mob.level);
  const scaledJob = calculateLevelScaledExp(tpl.jobExpReward, player.baseLevel, mob.level);
  const penaltyNote = scaledBase.penaltyPct > 0 ? ` [-${scaledBase.penaltyPct}% lv gap]` : '';

  pushLog(
    world,
    `${mob.name} defeated! (+${scaledBase.exp} EXP, +${scaledJob.exp} Job EXP${penaltyNote}, +${goldEarned} Gold)`,
    'combat'
  );
  grantExperience(player, world, scaledBase.exp, scaledJob.exp, fx, scaledBase.penaltyPct >= 100);
  updateQuestProgress(player, world, 'hunt', mob.templateId, 1);

  if (hasPassive(player, 'necromancer')) {
    player.hp = Math.min(player.maxHp, player.hp + 9);
    player.mp = Math.min(player.maxMp, player.mp + 4);
    fx?.floatText(player.x, player.y, '+9 HP/+4 MP', '#c084fc');
  }

  const luckBonus = player.stats.luk * 0.004;
  const drops: string[] = [];
  tpl.drops.forEach((drop) => {
    if (Math.random() < drop.chance + luckBonus) {
      const itemTpl = ITEM_TEMPLATES[drop.itemId];
      if (!itemTpl) return;
      const isEquip = ['weapon', 'helm', 'armor', 'boots', 'accessory'].includes(itemTpl.category);
      const rarity = isEquip
        ? rollRarity(player.stats.luk, itemTpl.rarity, mob.tier)
        : itemTpl.rarity;
      const inst = createItemInstance(drop.itemId, 1, rarity);
      addItemToInventory(player, inst);
      drops.push(`${inst.name} (${RARITY_CONFIG[inst.rarity].label})`);
      pushLog(world, `Loot: obtained ${inst.name} [${RARITY_CONFIG[inst.rarity].label}]!`, 'loot');
      fx?.floatText(mob.x, mob.y, `+${inst.name}`, RARITY_CONFIG[inst.rarity].color);
    }
  });

  // Rare Enchanting Material Drop:
  // Normal Mob: 2%–4%, Mini-Boss (Elite): 10%–15%, Boss: 20%–25%
  const enchantDropChance =
    mob.tier === 'boss'
      ? 0.2 + Math.min(1, Math.max(0, mob.level - 4) / 40) * 0.05
      : mob.tier === 'elite'
        ? 0.1 + Math.min(1, Math.max(0, mob.level - 4) / 36) * 0.05
        : 0.02 + Math.min(1, Math.max(0, mob.level - 1) / 35) * 0.02;

  if (Math.random() < enchantDropChance) {
    let matId: string;
    if (mob.level >= 22) {
      const highChance = mob.tier === 'normal' ? 0.25 : 0.5;
      matId = Math.random() < highChance ? 'mat_enchant_soulstone' : 'mat_enchant_crystal';
    } else if (mob.level >= 10) {
      const midChance = mob.tier === 'normal' ? 0.55 : 0.7;
      matId = Math.random() < midChance ? 'mat_enchant_crystal' : 'mat_enchant_shard';
    } else {
      const bonusMid = mob.tier !== 'normal' && Math.random() < 0.2;
      matId = bonusMid ? 'mat_enchant_crystal' : 'mat_enchant_shard';
    }
    const matInst = createItemInstance(matId, 1);
    addItemToInventory(player, matInst);
    drops.push(`${matInst.name} [Enchant Material]`);
    pushLog(world, `RARE DROP: obtained ${matInst.name} for Blacksmith Enchanting!`, 'loot');
    fx?.floatText(mob.x, mob.y - 0.35, `+${matInst.name}`, '#38bdf8', true);
  }

  if (mob.tier === 'boss') {
    pushWorldFeed(world, `ANNOUNCEMENT: ${player.name} has vanquished ${mob.name} in ${region.name}!`);

    // Dungeon Boss Floor completion: spawn a free keyless Boss Reward Chest & unlock stairs to next floor
    if (region.dungeonMaxFloors && (region.dungeonFloor || 0) % 10 === 0) {
      const floor = region.dungeonFloor || 10;
      const rewardTier: ChestTier =
        floor >= 40 ? 'ancient' : floor >= 30 ? 'gold' : floor >= 20 ? 'silver' : 'bronze';
      const candidates: [number, number][] = [
        [mob.x, mob.y],
        [19, 17],
        [20, 17],
        [19, 15],
        [20, 15],
        [player.x, Math.max(2, player.y - 1)],
      ];
      let cx = 19;
      let cy = 17;
      for (const [tx, ty] of candidates) {
        if (
          tx > 1 && tx < region.width - 2 && ty > 1 && ty < region.height - 2 &&
          isTileWalkable(region.tiles[ty][tx]) &&
          !region.chests.some((c) => c.x === tx && c.y === ty) &&
          !region.portals.some((p) => p.x === tx && p.y === ty)
        ) {
          cx = tx;
          cy = ty;
          break;
        }
      }
      region.chests.push({
        id: `ch_boss_${region.id}_f${floor}_${Date.now().toString(36)}`,
        x: cx,
        y: cy,
        tier: rewardTier,
        locked: false,
        trapped: false,
        opened: false,
        difficulty: 0,
        lootSeed: Math.floor(Math.random() * 1_000_000) + floor * 997,
        isBossReward: true,
        bossFloorDepth: floor,
      });

      const hasNextFloor = floor < region.dungeonMaxFloors;
      region.portals.forEach((p) => {
        if (p.floorDelta && p.floorDelta > 0) {
          p.label = `Descend to Floor ${floor + 1} [UNLOCKED]`;
        }
      });

      pushLog(
        world,
        hasNextFloor
          ? `BOSS FLOOR CLEARED! A keyless Boss Victory Chest appeared in the sanctum, and the stairs to Floor ${floor + 1} are now UNLOCKED!`
          : `FINAL DUNGEON BOSS VANQUISHED! A keyless Boss Victory Chest appeared in the sanctum!`,
        'loot'
      );
      fx?.floatText(cx, cy, 'Boss Chest Appeared!', '#facc15', true);
    }
  }

  return { exp: scaledBase.exp, jobExp: scaledJob.exp, gold: goldEarned, drops };
}

export function performBasicAttack(
  player: PlayerState,
  world: WorldState,
  targetMob: MonsterEntity,
  fx?: FxSink
) {
  const region = world.regions[player.regionId];
  const d = getDerivedStats(player);
  const dist = Math.abs(player.x - targetMob.x) + Math.abs(player.y - targetMob.y);
  if (dist > d.attackRange) {
    pushLog(world, 'Target is out of basic attack range.', 'combat');
    return false;
  }

  player.facing = targetMob.x < player.x ? 'left' : 'right';
  const isMagicWeapon = d.weaponType === 'staff' || d.weaponType === 'grimoire' || d.weaponType === 'lute';
  const basePower = isMagicWeapon ? d.mag : d.atk;

  const isStealth = hasStatus(player.statuses, 'stealth');
  const isCrit = isStealth || Math.random() * 100 < d.critChance;
  const critMult = isCrit ? (hasPassive(player, 'rogue') ? 1.85 : 1.65) : 1.0;

  let mobDef = targetMob.def;
  if (hasStatus(targetMob.statuses, 'armor_break')) mobDef = Math.max(0, mobDef - 12);
  if (hasStatus(targetMob.statuses, 'curse')) mobDef = Math.round(mobDef * 0.8);

  const variance = 0.9 + Math.random() * 0.2;
  const dmg = Math.max(3, Math.round((basePower * variance - mobDef * 0.55) * critMult));

  targetMob.hp -= dmg;
  targetMob.hitFlash = 1;
  targetMob.alerted = true;
  if (isStealth) {
    player.statuses = player.statuses.filter((s) => s.type !== 'stealth');
  }

  gainWeaponMastery(player, world, d.weaponType, 6);

  if (isCrit) {
    audio.crit();
    fx?.shake(6);
    fx?.floatText(targetMob.x, targetMob.y, `CRIT -${dmg}!`, '#facc15', true);
  } else {
    audio.slash();
    fx?.shake(2.5);
    fx?.floatText(targetMob.x, targetMob.y, `-${dmg}`, '#f8fafc');
  }
  fx?.vfx(targetMob.x, targetMob.y, isMagicWeapon ? 'lightning' : 'slash', isMagicWeapon ? '#38bdf8' : '#fef3c7');

  pushLog(world, `Struck ${targetMob.name} for ${dmg} damage${isCrit ? ' (Critical!)' : ''}.`, 'combat');

  if (targetMob.hp <= 0) {
    handleMonsterDeath(player, world, region, targetMob, fx);
  }
  return true;
}

export function performSkill(
  player: PlayerState,
  world: WorldState,
  skill: SkillDef,
  tx: number,
  ty: number,
  fx?: FxSink
): boolean {
  const region = world.regions[player.regionId];
  const d = getDerivedStats(player);
  const rank = getSkillLevel(player, skill.id);
  if (rank <= 0) {
    pushLog(world, `${skill.name} is not unlocked yet. Learn it in the Skill Tree (K)!`, 'combat');
    audio.error();
    return false;
  }
  const eff = getEffectiveSkill(skill, rank, player);

  if ((player.cooldowns[skill.id] || 0) > 0) {
    pushLog(world, `${skill.name} is on cooldown (${player.cooldowns[skill.id]} turns left).`, 'combat');
    audio.error();
    return false;
  }
  if (player.mp < eff.mpCost) {
    pushLog(world, `Not enough MP for ${skill.name}!`, 'combat');
    audio.error();
    return false;
  }
  if (player.stamina < eff.staminaCost) {
    pushLog(world, `Not enough Stamina for ${skill.name}!`, 'combat');
    audio.error();
    return false;
  }

  const effRange = skill.range > 1 && hasPassive(player, 'ranger') ? skill.range + 1 : skill.range;
  const dist = Math.abs(player.x - tx) + Math.abs(player.y - ty);
  if (skill.targetType !== 'self' && dist > effRange) {
    pushLog(world, 'Target is outside skill range.', 'combat');
    audio.error();
    return false;
  }

  if (skill.special === 'summon_skeleton') {
    if (!isTileWalkable(region.tiles[ty][tx]) || region.monsters.some((m) => m.x === tx && m.y === ty)) {
      pushLog(world, 'Choose an open walkable tile to raise a Skeleton.', 'combat');
      return false;
    }
  }
  if (skill.special === 'dash_back') {
    if (!isTileWalkable(region.tiles[ty][tx]) || region.monsters.some((m) => m.x === tx && m.y === ty)) {
      pushLog(world, 'Choose an open tile to reposition.', 'combat');
      return false;
    }
  }

  player.mp -= eff.mpCost;
  player.stamina -= eff.staminaCost;
  player.cooldowns[skill.id] = skill.cooldown;
  player.facing = tx < player.x ? 'left' : 'right';

  if (eff.selfStatus) {
    applyStatus(player.statuses, eff.selfStatus.type, eff.selfStatus.turns, eff.selfStatus.power);
    fx?.floatText(player.x, player.y, `+${skill.name}`, skill.color);
  }
  if (skill.special === 'purify') {
    player.statuses = player.statuses.filter((s) => !['poison', 'burn', 'bleed', 'curse', 'slow'].includes(s.type));
    pushLog(world, `${skill.name} cleansed all negative ailments!`, 'combat');
  }
  if (eff.healAmount) {
    const healMult = hasPassive(player, 'cleric') ? 1.3 : 1.0;
    const healVal = Math.round((eff.healAmount + d.wis * 1.4) * healMult);
    player.hp = Math.min(player.maxHp, player.hp + healVal);
    fx?.floatText(player.x, player.y, `+${healVal} HP`, '#4ade80');
    fx?.vfx(player.x, player.y, 'heal', '#4ade80', 1.2);
    audio.heal();
    player.allies.forEach((al) => {
      al.hp = Math.min(al.maxHp, al.hp + Math.round(healVal * 0.8));
      fx?.floatText(al.x, al.y, `+${Math.round(healVal * 0.8)} HP`, '#4ade80');
    });
  }
  if (skill.special === 'party_buff') {
    player.allies.forEach((al) => {
      applyStatus(al.statuses, eff.selfStatus?.type || 'buff_str', 4, eff.selfStatus?.power || 8);
      fx?.floatText(al.x, al.y, 'BUFF!', '#facc15');
    });
  }

  if (skill.special === 'trap') {
    region.traps.push({
      id: `trap_${Date.now()}_${Math.random()}`,
      x: tx,
      y: ty,
      damage: Math.round(d.atk * 1.3 + 12),
      owner: 'player',
      triggered: false,
    });
    audio.uiClick();
    fx?.floatText(tx, ty, 'Snare Placed', '#a3e635');
    pushLog(world, `Placed ${skill.name} at (${tx}, ${ty}).`, 'combat');
    return true;
  }

  if (skill.special === 'dash_back') {
    player.x = tx;
    player.y = ty;
    audio.step();
    fx?.vfx(tx, ty, 'smoke', '#86efac');
    pushLog(world, `Repositioned swiftly with ${skill.name}!`, 'combat');
    return true;
  }

  if (skill.special === 'summon_skeleton') {
    const skeletons = player.allies.filter((a) => a.kind === 'skeleton');
    if (player.allies.length >= 2) {
      if (skeletons.length > 0) {
        player.allies = player.allies.filter((a) => a.id !== skeletons[0].id);
      } else {
        audio.error();
        pushLog(world, 'Party is full (max 3 members including you). Dismiss a companion to summon.', 'system');
        return false;
      }
    }
    const skel: AllyEntity = {
      id: `skel_${Date.now()}`,
      name: 'Skeletal Warrior',
      spriteKey: 'ally_skeleton',
      kind: 'skeleton',
      x: tx,
      y: ty,
      hp: 65 + player.baseLevel * 12 + eff.summonBonus * 2,
      maxHp: 65 + player.baseLevel * 12 + eff.summonBonus * 2,
      atk: 14 + Math.round(d.mag * 0.55) + Math.round(eff.summonBonus * 0.6),
      def: 8 + player.baseLevel + Math.round(eff.summonBonus * 0.3),
      range: 1,
      turnsRemaining: 12,
      statuses: [],
      skillCooldowns: {},
      hitFlash: 0,
    };
    player.allies.push(skel);
    audio.magic();
    fx?.vfx(tx, ty, 'dark', '#a855f7', 1.2);
    fx?.floatText(tx, ty, 'Skeleton Raised!', '#4ade80');
    pushLog(world, 'Raised a Skeletal Warrior ally onto the battlefield!', 'combat');
    return true;
  }

  const centerX = skill.targetType === 'self' ? player.x : tx;
  const centerY = skill.targetType === 'self' ? player.y : ty;
  const targets = region.monsters.filter((m) => {
    if (skill.aoeRadius === 0) {
      return m.x === centerX && m.y === centerY;
    }
    return Math.abs(m.x - centerX) <= skill.aoeRadius && Math.abs(m.y - centerY) <= skill.aoeRadius;
  });

  if (eff.damageMult || (eff.statusApply && targets.length > 0)) {
    const vfxKind: VisualEffect['kind'] =
      skill.damageType === 'fire'
        ? 'fire'
        : skill.damageType === 'ice'
          ? 'ice'
          : skill.damageType === 'lightning'
            ? 'lightning'
            : skill.damageType === 'poison'
              ? 'poison'
              : skill.damageType === 'dark'
                ? 'dark'
                : 'slash';
    fx?.vfx(centerX, centerY, vfxKind, skill.color, Math.max(1, skill.aoeRadius + 0.6));
    if (skill.damageType === 'physical') audio.slash();
    else audio.magic();

    const isStealth = hasStatus(player.statuses, 'stealth');
    let totalDrained = 0;

    targets.forEach((mob) => {
      if (eff.damageMult) {
        const isPhys = skill.damageType === 'physical';
        const baseStat = isPhys ? d.atk : d.mag;
        let mult = eff.damageMult;
        if (skill.damageType === 'holy' && mob.isUndead) mult *= 1.5;
        if (skill.special === 'backstab' && isStealth) mult *= 1.65;

        const isCrit = isStealth || Math.random() * 100 < d.critChance + 8;
        const critMult = isCrit ? (hasPassive(player, 'rogue') ? 1.85 : 1.6) : 1.0;
        let mobDef = isPhys ? mob.def : Math.round(mob.def * 0.45);
        if (hasStatus(mob.statuses, 'armor_break')) mobDef = Math.max(0, mobDef - 12);

        const dmg = Math.max(5, Math.round((baseStat * mult - mobDef * 0.5) * critMult * (0.92 + Math.random() * 0.16)));
        mob.hp -= dmg;
        mob.hitFlash = 1;
        mob.alerted = true;
        if (skill.special === 'drain') totalDrained += Math.round(dmg * 0.45);
        if (skill.special === 'gold_steal') {
          const stolen = 12 + mob.level * 4 + (eff.level - 1) * 4;
          player.gold += stolen;
          fx?.floatText(mob.x, mob.y - 0.4, `+${stolen}G`, '#facc15');
        }

        fx?.floatText(mob.x, mob.y, isCrit ? `CRIT -${dmg}` : `-${dmg}`, isCrit ? '#facc15' : skill.color, isCrit);
        if (isCrit) fx?.shake(5);
      }

      if (eff.statusApply && Math.random() < eff.statusApply.chance) {
        applyStatus(mob.statuses, eff.statusApply.type, eff.statusApply.turns, eff.statusApply.power);
      }

      if (mob.hp <= 0) {
        handleMonsterDeath(player, world, region, mob, fx);
      }
    });

    if (totalDrained > 0) {
      player.hp = Math.min(player.maxHp, player.hp + totalDrained);
      fx?.floatText(player.x, player.y, `+${totalDrained} HP`, '#c084fc');
    }
    if (isStealth && targets.length > 0) {
      player.statuses = player.statuses.filter((s) => s.type !== 'stealth');
    }
    gainWeaponMastery(player, world, d.weaponType, 8);
    pushLog(world, `Cast ${skill.name} Lv.${eff.level}, hitting ${targets.length} target(s).`, 'combat');
  } else {
    audio.magic();
    pushLog(world, `Activated ${skill.name} Lv.${eff.level}!`, 'combat');
  }

  return true;
}

export function useConsumableItem(
  player: PlayerState,
  world: WorldState,
  templateId: string,
  targetX?: number,
  targetY?: number,
  fx?: FxSink
): boolean {
  const tpl = ITEM_TEMPLATES[templateId];
  if (!tpl) return false;
  if (countItem(player, templateId) <= 0) {
    pushLog(world, `Out of ${tpl.name}!`, 'system');
    audio.error();
    return false;
  }

  const region = world.regions[player.regionId];

  if (tpl.throwable) {
    if (targetX === undefined || targetY === undefined) return false;
    const dist = Math.abs(player.x - targetX) + Math.abs(player.y - targetY);
    if (dist > tpl.throwable.range) {
      pushLog(world, 'Throw target is too far away!', 'combat');
      return false;
    }
    removeItemByTemplate(player, templateId, 1);
    const hitMobs = region.monsters.filter(
      (m) => Math.abs(m.x - targetX) <= tpl.throwable!.aoeRadius && Math.abs(m.y - targetY) <= tpl.throwable!.aoeRadius
    );
    const color = tpl.throwable.damageType === 'fire' ? '#f97316' : '#4ade80';
    fx?.vfx(targetX, targetY, tpl.throwable.damageType, color, 1.5);
    audio.magic();
    hitMobs.forEach((m) => {
      const dmg = Math.round(tpl.throwable!.damage * (hasPassive(player, 'alchemist') ? 1.35 : 1));
      m.hp -= dmg;
      m.hitFlash = 1;
      m.alerted = true;
      applyStatus(m.statuses, tpl.throwable!.status, 4, 11);
      fx?.floatText(m.x, m.y, `-${dmg}`, color);
      if (m.hp <= 0) handleMonsterDeath(player, world, region, m, fx);
    });
    pushLog(world, `Threw ${tpl.name}, hitting ${hitMobs.length} enemy(s)!`, 'combat');
    return true;
  }

  if (tpl.utilityAction === 'return_scroll') {
    removeItemByTemplate(player, templateId, 1);
    player.regionId = 'desa_awal';
    player.x = TOWN_SPAWN_X;
    player.y = TOWN_SPAWN_Y;
    repositionAlliesNearPlayer(player, world.regions.desa_awal);
    audio.portal();
    fx?.vfx(player.x, player.y, 'heal', '#38bdf8', 1.4);
    pushLog(world, 'Scroll of Recall teleported you back to Valdris Village Plaza!', 'system');
    return true;
  }

  if (tpl.utilityAction === 'smoke_bomb') {
    removeItemByTemplate(player, templateId, 1);
    applyStatus(player.statuses, 'stealth', 3, 1);
    region.monsters.forEach((m) => { m.alerted = false; });
    audio.magic();
    fx?.vfx(player.x, player.y, 'smoke', '#94a3b8', 1.6);
    fx?.floatText(player.x, player.y, 'Stealth!', '#cbd5e1');
    pushLog(world, 'Smoke Bomb detonated! All nearby monsters lost sight of you.', 'combat');
    return true;
  }

  removeItemByTemplate(player, templateId, 1);
  const healMult = hasPassive(player, 'cleric') ? 1.2 : 1.0;
  const buffMult = hasPassive(player, 'alchemist') ? 1.25 : 1.0;

  if (tpl.healHp) {
    const amt = Math.round(tpl.healHp * healMult);
    player.hp = Math.min(player.maxHp, player.hp + amt);
    fx?.floatText(player.x, player.y, `+${amt} HP`, '#4ade80');
  }
  if (tpl.healMp) {
    player.mp = Math.min(player.maxMp, player.mp + tpl.healMp);
    fx?.floatText(player.x, player.y - 0.3, `+${tpl.healMp} MP`, '#60a5fa');
  }
  if (tpl.healStamina) {
    player.stamina = Math.min(player.maxStamina, player.stamina + tpl.healStamina);
  }
  if (tpl.hungerRestore) {
    player.hunger = Math.min(100, player.hunger + tpl.hungerRestore);
    fx?.floatText(player.x, player.y, `+${tpl.hungerRestore} Hunger`, '#fbbf24');
  }
  if (tpl.thirstRestore) {
    player.thirst = Math.min(100, player.thirst + tpl.thirstRestore);
    fx?.floatText(player.x, player.y - 0.3, `+${tpl.thirstRestore} Thirst`, '#38bdf8');
  }
  if (tpl.cureStatus) {
    player.statuses = player.statuses.filter((s) => !tpl.cureStatus!.includes(s.type));
  }
  if (tpl.applyBuff) {
    const turns = Math.round(tpl.applyBuff.turns * buffMult);
    applyStatus(player.statuses, tpl.applyBuff.type, turns, tpl.applyBuff.power);
  }

  audio.potion();
  fx?.vfx(player.x, player.y, 'heal', tpl.category === 'food' ? '#fbbf24' : '#4ade80', 0.9);
  pushLog(world, `Used ${tpl.name}.`, tpl.category === 'food' || tpl.category === 'drink' ? 'survival' : 'system');
  return true;
}

export function getLockpickChance(player: PlayerState, chest: ChestEntity): number {
  const dexBonus = player.stats.dex * 2.2;
  const skillBonus = player.lifeSkills.lockpicking.level * 10;
  const rogueBonus = hasPassive(player, 'rogue') ? 25 : 0;
  const raw = 45 + dexBonus + skillBonus + rogueBonus - chest.difficulty;
  return Math.max(10, Math.min(95, Math.round(raw)));
}

export function getKeyForTier(tier: ChestTier): string | null {
  switch (tier) {
    case 'bronze': return 'key_bronze';
    case 'silver': return 'key_silver';
    case 'gold': return 'key_gold';
    case 'ancient': return 'key_ancient';
    default: return null;
  }
}

function rollDepthScaledBossRarity(
  luk: number,
  floorDepth: number
): 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary' {
  // Deeper dungeon floors gradually raise the rarity drop rates (+step every 10 floors)
  const depthStep = Math.max(1, Math.min(5, Math.floor(floorDepth / 10)));
  const lukBonus = Math.min(18, luk * 0.45);
  const legRate = Math.min(34, 3 + (depthStep - 1) * 5.5 + lukBonus * 0.35);
  const epicRate = Math.min(40, 12 + (depthStep - 1) * 6 + lukBonus * 0.5);
  const rareRate = Math.min(42, 28 + (depthStep - 1) * 4 + lukBonus * 0.4);
  const uncRate = 32;
  const roll = Math.random() * 100;
  if (roll < legRate) return 'legendary';
  if (roll < legRate + epicRate) return 'epic';
  if (roll < legRate + epicRate + rareRate) return 'rare';
  if (roll < legRate + epicRate + rareRate + uncRate) return 'uncommon';
  return 'common';
}

function generateChestLoot(player: PlayerState, chest: ChestEntity): { gold: number; items: ItemInstance[] } {
  const tier = chest.tier;
  const goldMult = hasPassive(player, 'bard') ? 1.3 : 1.0;

  if (chest.isBossReward) {
    const depth = chest.bossFloorDepth || 10;
    const depthStep = Math.max(1, Math.min(5, Math.floor(depth / 10)));
    const goldBase = 110 + depth * 18 + Math.floor(Math.random() * (60 + depth * 6));
    const gold = Math.round(goldBase * goldMult);

    const bossEquipPools: Record<number, string[]> = {
      1: ['wpn_sword_silver', 'wpn_bow_elven', 'wpn_mace_sun', 'wpn_lute_royal', 'arm_chainmail', 'helm_iron', 'boots_wind', 'acc_ring_luck'],
      2: ['wpn_sword_silver', 'wpn_bow_elven', 'wpn_mace_sun', 'wpn_axe_obsidian', 'wpn_dagger_viper', 'arm_robe_mystic', 'boots_wind', 'acc_ring_luck'],
      3: ['wpn_axe_obsidian', 'wpn_dagger_viper', 'wpn_staff_arcane', 'wpn_grimoire_abyss', 'wpn_hammer_titan', 'arm_plate_royal', 'helm_crown_sage'],
      4: ['wpn_staff_arcane', 'wpn_grimoire_abyss', 'wpn_hammer_titan', 'wpn_sword_dragon', 'arm_plate_royal', 'helm_crown_sage', 'acc_amulet_dragon'],
      5: ['wpn_sword_dragon', 'acc_amulet_dragon', 'arm_plate_royal', 'helm_crown_sage', 'wpn_staff_arcane', 'wpn_hammer_titan', 'wpn_grimoire_abyss'],
    };
    const supplyPool =
      depthStep >= 4
        ? ['pot_full_elixir', 'pot_hp_large', 'pot_mp_large', 'mat_obsidian', 'mat_mana_crystal']
        : depthStep >= 2
          ? ['pot_hp_large', 'pot_mp_med', 'pot_buff_str', 'mat_mana_crystal', 'food_roast']
          : ['pot_hp_med', 'pot_mp_small', 'food_roast', 'mat_iron_ore', 'util_fire_flask'];

    const eqPool = bossEquipPools[depthStep] || bossEquipPools[1];
    const items: ItemInstance[] = [];
    const equipCount = depthStep >= 3 ? 2 : 1;
    for (let i = 0; i < equipCount; i++) {
      const id = eqPool[Math.floor(Math.random() * eqPool.length)];
      const tpl = ITEM_TEMPLATES[id];
      if (!tpl) continue;
      const rarity = rollDepthScaledBossRarity(player.stats.luk, depth);
      items.push(createItemInstance(id, 1, rarity));
    }
    const supId = supplyPool[Math.floor(Math.random() * supplyPool.length)];
    const supTpl = ITEM_TEMPLATES[supId];
    if (supTpl) {
      items.push(createItemInstance(supId, supTpl.stackable ? 2 : 1, supTpl.rarity));
    }
    return { gold, items };
  }

  const ranges: Record<ChestTier, [number, number]> = {
    wood: [15, 35],
    bronze: [45, 90],
    silver: [100, 180],
    gold: [200, 340],
    ancient: [420, 680],
  };
  const [gMin, gMax] = ranges[tier];
  const gold = Math.round((gMin + Math.floor(Math.random() * (gMax - gMin + 1))) * goldMult);

  const pools: Record<ChestTier, string[]> = {
    wood: ['pot_hp_small', 'food_bread', 'drink_water', 'util_lockpick', 'mat_herb', 'boots_traveler'],
    bronze: ['pot_hp_med', 'pot_buff_str', 'arm_chainmail', 'helm_iron', 'acc_shield_buckler', 'key_silver', 'util_fire_flask'],
    silver: ['wpn_sword_silver', 'wpn_bow_elven', 'wpn_mace_sun', 'wpn_lute_royal', 'arm_robe_mystic', 'boots_wind', 'acc_ring_luck', 'pot_hp_large'],
    gold: ['wpn_axe_obsidian', 'wpn_dagger_viper', 'wpn_staff_arcane', 'wpn_grimoire_abyss', 'wpn_hammer_titan', 'arm_plate_royal', 'helm_crown_sage', 'pot_full_elixir'],
    ancient: ['wpn_sword_dragon', 'acc_amulet_dragon', 'arm_plate_royal', 'wpn_staff_arcane', 'pot_full_elixir'],
  };

  const minRarity: Record<ChestTier, 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary'> = {
    wood: 'common',
    bronze: 'uncommon',
    silver: 'rare',
    gold: 'epic',
    ancient: 'legendary',
  };

  const pool = pools[tier];
  const itemCount = tier === 'wood' ? 2 : tier === 'ancient' ? 3 : 2;
  const items: ItemInstance[] = [];

  for (let i = 0; i < itemCount; i++) {
    const id = pool[Math.floor(Math.random() * pool.length)];
    const tpl = ITEM_TEMPLATES[id];
    const isEquip = ['weapon', 'helm', 'armor', 'boots', 'accessory'].includes(tpl.category);
    const rarity = isEquip ? rollRarity(player.stats.luk, minRarity[tier], 'chest') : tpl.rarity;
    items.push(createItemInstance(id, tpl.stackable ? (tier === 'wood' ? 2 : 1) : 1, rarity));
  }

  return { gold, items };
}

export function openChest(
  player: PlayerState,
  world: WorldState,
  chest: ChestEntity,
  method: 'free' | 'key' | 'lockpick',
  fx?: FxSink
): { success: boolean; message: string } {
  if (chest.opened) return { success: false, message: 'This chest is already empty.' };
  const region = world.regions[player.regionId];

  if (method === 'key') {
    const keyId = getKeyForTier(chest.tier);
    if (!keyId || !removeItemByTemplate(player, keyId, 1)) {
      audio.error();
      return { success: false, message: 'You do not have the matching key!' };
    }
  } else if (method === 'lockpick') {
    if (countItem(player, 'util_lockpick') <= 0) {
      audio.error();
      return { success: false, message: 'You do not have any Iron Lockpicks!' };
    }
    const chance = getLockpickChance(player, chest);
    const roll = Math.random() * 100;
    if (roll > chance) {
      removeItemByTemplate(player, 'util_lockpick', 1);
      gainLifeSkill(player, world, 'lockpicking', 8);
      audio.lockFail();
      let msg = 'Lockpick snapped!';
      if (chest.trapped) {
        const trapDmg = 14 + region.dangerLevel * 8;
        player.hp = Math.max(1, player.hp - trapDmg);
        applyStatus(player.statuses, 'poison', 3, 6);
        fx?.floatText(player.x, player.y, `Trap -${trapDmg}!`, '#ef4444', true);
        fx?.shake(6);
        msg += ` Chest trap sprung (-${trapDmg} HP & Poison)!`;
      }
      region.monsters.forEach((m) => {
        if (Math.hypot(m.x - chest.x, m.y - chest.y) <= 7) m.alerted = true;
      });
      pushLog(world, msg, 'loot');
      return { success: false, message: msg };
    }
    gainLifeSkill(player, world, 'lockpicking', 22);
  }

  chest.opened = true;
  player.chestsOpened += 1;
  const loot = generateChestLoot(player, chest);
  player.gold += loot.gold;
  loot.items.forEach((it) => addItemToInventory(player, it));

  audio.chestOpen();
  fx?.vfx(chest.x, chest.y, 'chest', '#facc15', 1.3);
  fx?.floatText(chest.x, chest.y, `+${loot.gold}G`, '#facc15', true);

  const itemNames = loot.items.map((i) => `${i.name} [${RARITY_CONFIG[i.rarity].label}]`).join(', ');
  const prefix = chest.isBossReward
    ? `Boss Victory Chest (Floor ${chest.bossFloorDepth || 10}) claimed!`
    : 'Chest unlocked!';
  const msg = `${prefix} Found ${loot.gold} Gold and ${itemNames}.`;
  pushLog(world, msg, 'loot');
  updateQuestProgress(player, world, 'chest', 'any_chest', 1);
  grantExperience(player, world, 15 + chest.difficulty, 10, fx);
  return { success: true, message: msg };
}

export function gatherResource(player: PlayerState, world: WorldState, node: ResourceNode, fx?: FxSink): boolean {
  if (node.depletedTurns > 0) {
    pushLog(world, `${node.name} has not regrown yet (${node.depletedTurns} turns remaining).`, 'survival');
    return false;
  }
  const bonusQty = Math.random() < player.lifeSkills.foraging.level * 0.12 ? 2 : 1;
  const inst = createItemInstance(node.itemId, bonusQty);
  addItemToInventory(player, inst);
  node.depletedTurns = 22;
  gainLifeSkill(player, world, 'foraging', 15);
  updateQuestProgress(player, world, 'gather', node.itemId, bonusQty);
  audio.coin();
  fx?.floatText(node.x, node.y, `+${bonusQty} ${inst.name}`, '#4ade80');
  pushLog(world, `Gathered ${bonusQty}x ${inst.name} from ${node.name}.`, 'loot');
  return true;
}

export function craftRecipe(
  player: PlayerState,
  world: WorldState,
  recipe: CraftingRecipe
): { ok: boolean; msg: string; createdItem?: ItemInstance } {
  const ls = player.lifeSkills[recipe.requiredLifeSkill];
  if (ls.level < recipe.minSkillLevel) {
    audio.error();
    return { ok: false, msg: `Requires ${recipe.requiredLifeSkill} Lv. ${recipe.minSkillLevel}.` };
  }
  const region = world.regions[player.regionId];
  if (recipe.requiresCampfireOrTown) {
    const nearFire = region.isSafeZone || region.torches.some((t) => t.kind === 'campfire' && Math.hypot(t.x - player.x, t.y - player.y) <= 3);
    if (!nearFire) {
      audio.error();
      return { ok: false, msg: 'Requires Valdris Village or a nearby Campfire.' };
    }
  }
  for (const ing of recipe.ingredients) {
    if (countItem(player, ing.itemId) < ing.qty) {
      audio.error();
      return { ok: false, msg: `Missing ${ITEM_TEMPLATES[ing.itemId]?.name}.` };
    }
  }
  for (const ing of recipe.ingredients) {
    removeItemByTemplate(player, ing.itemId, ing.qty);
  }

  const outTpl = ITEM_TEMPLATES[recipe.outputItemId];
  const isEquip = ['weapon', 'helm', 'armor', 'boots', 'accessory'].includes(outTpl.category);
  const smithBonus = recipe.station === 'smithing' && hasPassive(player, 'blacksmith') ? 15 : 0;
  const craftBonusScore = player.stats.luk + ls.level * 4 + smithBonus;
  const rarity = isEquip
    ? rollCraftRarity(craftBonusScore, recipe.craftTier || 1)
    : outTpl.rarity;

  let qty = recipe.outputQty;
  if ((recipe.station === 'alchemy' || recipe.station === 'refining') && hasPassive(player, 'alchemist') && Math.random() < 0.3) {
    qty += 1;
  }

  const created = createItemInstance(recipe.outputItemId, qty, rarity);
  addItemToInventory(player, created);
  gainLifeSkill(player, world, recipe.requiredLifeSkill, recipe.station === 'refining' ? 14 : 22);
  audio.chestOpen();
  const rarityTag = isEquip ? ` (${RARITY_CONFIG[created.rarity].label})` : '';
  const msg = `Crafted ${qty}x ${created.name}${rarityTag}!`;
  pushLog(world, msg, 'loot');
  return { ok: true, msg, createdItem: created };
}

export function repositionAlliesNearPlayer(player: PlayerState, region: RegionState) {
  const offsets = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
    [1, 1],
    [-1, -1],
  ];
  player.allies.forEach((ally, idx) => {
    for (let i = 0; i < offsets.length; i++) {
      const [ox, oy] = offsets[(idx + i) % offsets.length];
      const nx = player.x + ox;
      const ny = player.y + oy;
      if (nx > 0 && nx < region.width - 1 && ny > 0 && ny < region.height - 1 && isTileWalkable(region.tiles[ny][nx])) {
        ally.x = nx;
        ally.y = ny;
        return;
      }
    }
    ally.x = player.x;
    ally.y = player.y;
  });
}

export function interactNearby(
  player: PlayerState,
  world: WorldState,
  fx?: FxSink
): { acted: boolean; openedChest?: ChestEntity; talkedNpc?: NpcEntity; nothingNearby?: boolean } {
  const region = world.regions[player.regionId];
  const facingDx = player.facing === 'left' ? -1 : 1;

  const isWithinOneTile = (x: number, y: number) =>
    Math.max(Math.abs(x - player.x), Math.abs(y - player.y)) <= 1;

  const scoreTarget = (x: number, y: number) => {
    const dx = x - player.x;
    const dy = y - player.y;
    if (dx === facingDx && dy === 0) return 0; // directly in front
    const manhattan = Math.abs(dx) + Math.abs(dy);
    if (manhattan === 1) return 1; // 4 cardinal neighbors
    return 2; // 4 diagonal neighbors (still 1 tile around player)
  };

  // 1. Nearby NPC within 1 tile around player
  const nearbyNpcs = region.npcs
    .filter((n) => isWithinOneTile(n.x, n.y))
    .sort((a, b) => scoreTarget(a.x, a.y) - scoreTarget(b.x, b.y));
  if (nearbyNpcs.length > 0) {
    const npc = nearbyNpcs[0];
    if (npc.x < player.x) player.facing = 'left';
    else if (npc.x > player.x) player.facing = 'right';
    audio.uiClick();
    return { acted: false, talkedNpc: npc };
  }

  // 2. Nearby unopened Chest within 1 tile around player
  const nearbyChests = region.chests
    .filter((c) => !c.opened && isWithinOneTile(c.x, c.y))
    .sort((a, b) => scoreTarget(a.x, a.y) - scoreTarget(b.x, b.y));
  if (nearbyChests.length > 0) {
    const chest = nearbyChests[0];
    if (chest.x < player.x) player.facing = 'left';
    else if (chest.x > player.x) player.facing = 'right';
    audio.uiClick();
    return { acted: false, openedChest: chest };
  }

  // 3. Nearby active Resource Node within 1 tile around player
  const nearbyResources = region.resources
    .filter((r) => r.depletedTurns === 0 && isWithinOneTile(r.x, r.y))
    .sort((a, b) => scoreTarget(a.x, a.y) - scoreTarget(b.x, b.y));
  if (nearbyResources.length > 0) {
    const res = nearbyResources[0];
    if (res.x < player.x) player.facing = 'left';
    else if (res.x > player.x) player.facing = 'right';
    const ok = gatherResource(player, world, res, fx);
    return { acted: ok };
  }

  return { acted: false, nothingNearby: true };
}

export function movePlayerStep(
  player: PlayerState,
  world: WorldState,
  dx: number,
  dy: number,
  fx?: FxSink
): { acted: boolean; openedChest?: ChestEntity; talkedNpc?: NpcEntity; battleMob?: MonsterEntity } {
  const region = world.regions[player.regionId];
  const nx = player.x + dx;
  const ny = player.y + dy;

  if (dx < 0) player.facing = 'left';
  if (dx > 0) player.facing = 'right';

  if (nx < 0 || nx >= region.width || ny < 0 || ny >= region.height) return { acted: false };

  // Check monster collision -> Trigger Event Pertempuran!
  const mob = region.monsters.find((m) => m.x === nx && m.y === ny);
  if (mob) {
    audio.slash();
    return { acted: false, battleMob: mob };
  }

  // Check NPC bump -> interact!
  const npc = region.npcs.find((n) => n.x === nx && n.y === ny);
  if (npc) {
    audio.uiClick();
    return { acted: false, talkedNpc: npc };
  }

  // Check unopened chest -> interact!
  const chest = region.chests.find((c) => !c.opened && c.x === nx && c.y === ny);
  if (chest) {
    audio.uiClick();
    return { acted: false, openedChest: chest };
  }

  // Check resource node -> gather!
  const res = region.resources.find((r) => r.x === nx && r.y === ny);
  if (res && res.depletedTurns === 0) {
    const ok = gatherResource(player, world, res, fx);
    return { acted: ok };
  }

  // Check portal (supports open-world transitions AND dynamic 10F-50F dungeon floor transitions)
  const portal = region.portals.find((p) => p.x === nx && p.y === ny);
  if (portal) {
    // STRICT RULE: On Dungeon Boss Floors (every 10F), descending is blocked until the Floor Boss is defeated!
    if (
      portal.floorDelta &&
      portal.floorDelta > 0 &&
      region.dungeonMaxFloors &&
      (region.dungeonFloor || 0) % 10 === 0
    ) {
      const livingBoss = region.monsters.find((m) => m.tier === 'boss' && m.hp > 0);
      if (livingBoss) {
        audio.error();
        fx?.floatText(player.x, player.y, 'Defeat Boss First!', '#f43f5e', true);
        pushLog(
          world,
          `The stairs to Floor ${(region.dungeonFloor || 10) + 1} are sealed! Defeat ${livingBoss.name} first.`,
          'combat'
        );
        return { acted: false };
      }
    }

    const nextRegion = world.regions[portal.targetRegion];
    let floorInfo: { isBossFloor: boolean; hasMiniBoss: boolean; bossName?: string; miniBossName?: string } | null = null;
    if (portal.floorDelta && nextRegion.dungeonMaxFloors) {
      const nextFloor = Math.max(1, Math.min(nextRegion.dungeonMaxFloors, (region.dungeonFloor || 1) + portal.floorDelta));
      floorInfo = applyDungeonFloor(nextRegion, nextFloor);
    } else if (nextRegion.dungeonMaxFloors && portal.targetRegion !== player.regionId) {
      // Entering a dungeon from the overworld starts cleanly on Floor 1
      floorInfo = applyDungeonFloor(nextRegion, 1);
    }
    player.regionId = portal.targetRegion;
    player.x = portal.targetX;
    player.y = portal.targetY;
    repositionAlliesNearPlayer(player, nextRegion);
    revealFog(nextRegion, player.x, player.y, hasStatus(player.statuses, 'night_vision') ? 8 : 6);
    audio.portal();
    pushLog(world, `Entered ${nextRegion.name} (${nextRegion.dangerLabel}).`, 'system');
    if (floorInfo?.isBossFloor && floorInfo.bossName) {
      pushLog(
        world,
        `BOSS FLOOR (F${nextRegion.dungeonFloor})! ${floorInfo.bossName} awaits in the Sanctum ahead!`,
        'combat'
      );
      fx?.floatText(player.x, player.y, `BOSS FLOOR F${nextRegion.dungeonFloor}!`, '#f43f5e', true);
    } else if (floorInfo?.hasMiniBoss && floorInfo.miniBossName) {
      pushLog(
        world,
        `MINI-BOSS ALERT: A roaming ${floorInfo.miniBossName} lurks on Floor ${nextRegion.dungeonFloor}!`,
        'combat'
      );
      fx?.floatText(player.x, player.y, 'Mini-Boss Lurks Here!', '#fbbf24', true);
    }
    if (!nextRegion.isSafeZone && player.baseLevel < nextRegion.minLevel) {
      pushLog(
        world,
        `DANGER WARNING: ${nextRegion.name} is recommended for Lv. ${nextRegion.minLevel}–${nextRegion.maxLevel} (Your Level: Lv. ${player.baseLevel})!`,
        'combat'
      );
    }
    return { acted: true };
  }

  if (!isTileWalkable(region.tiles[ny][nx])) {
    return { acted: false };
  }

  // Move player
  player.x = nx;
  player.y = ny;
  audio.step();

  // Hazard tiles
  const tile = region.tiles[ny][nx];
  if (tile === 'swamp_water' && !hasStatus(player.statuses, 'poison') && Math.random() < 0.35) {
    applyStatus(player.statuses, 'poison', 3, 6);
    fx?.floatText(player.x, player.y, 'Mire Poison!', '#4ade80');
    pushLog(world, 'Toxic bog water poisoned you! Stick to wooden bridges or drink an Antidote.', 'survival');
  } else if (tile === 'trap_spike') {
    const trapDmg = 15 + region.dangerLevel * 5;
    player.hp = Math.max(1, player.hp - trapDmg);
    applyStatus(player.statuses, 'bleed', 2, 6);
    fx?.floatText(player.x, player.y, `Spikes -${trapDmg}!`, '#ef4444', true);
    fx?.shake(5);
    audio.hit();
    pushLog(world, `Stepped on ancient floor spikes (-${trapDmg} HP & Bleed)!`, 'combat');
  }

  const vision = hasStatus(player.statuses, 'night_vision')
    ? 9
    : world.hour >= 20 || world.hour < 5
      ? 5
      : 7;
  revealFog(region, player.x, player.y, vision);
  return { acted: true };
}

const WORLD_EVENTS = [
  'Adventurer Lyran just unlocked a Golden Chest deep inside the Ancient Ruins!',
  'A traveling caravan arrived in Valdris Village with fresh Silver Keys.',
  'Sera and her company cleared a Woodland Bandit camp in Shadowed Woods.',
  'A tremor echoed from Ignis Volcanic Cavern — the Obsidian Dragon stirs!',
  'Toxic mist thickens across the Cursed Mire; Luminous Mire Caps are blooming.',
  'Alden is sparring with recruits at the Valdris Village plaza.',
  'New hunting bounties have been posted on the Valdris Guild Board.',
];

// Advance 1 full overworld turn
export function advanceWorldTurn(
  player: PlayerState,
  world: WorldState,
  fx?: FxSink
): { triggeredBattleMob?: MonsterEntity } {
  world.turn += 1;
  world.minute += 12;
  if (world.minute >= 60) {
    world.minute -= 60;
    world.hour += 1;
    if (world.hour >= 24) {
      world.hour = 0;
      world.day += 1;
      pushWorldFeed(world, `Day ${world.day} dawns across the Realm of Valdris.`);
    }
  }

  const region = world.regions[player.regionId];
  const d = getDerivedStats(player);

  // Sync caps
  player.maxHp = d.maxHp;
  player.maxMp = d.maxMp;
  player.maxStamina = d.maxStamina;
  player.hp = Math.min(player.hp, player.maxHp);
  player.mp = Math.min(player.mp, player.maxMp);
  player.stamina = Math.min(player.stamina, player.maxStamina);

  // Cooldowns tick
  Object.keys(player.cooldowns).forEach((k) => {
    if (player.cooldowns[k] > 0) player.cooldowns[k] -= 1;
  });

  // Natural regeneration (slowed when hungry/thirsty)
  const regenFactor = d.isHungry || d.isThirsty ? 0.3 : 1.0;
  if (region.isSafeZone) {
    player.hp = Math.min(player.maxHp, player.hp + Math.round(6 * regenFactor));
    player.mp = Math.min(player.maxMp, player.mp + Math.round(6 * regenFactor));
    player.stamina = Math.min(player.maxStamina, player.stamina + 8);
  } else {
    player.stamina = Math.min(player.maxStamina, player.stamina + Math.round(4 * regenFactor));
    const mpRegen = (hasPassive(player, 'mage') ? 3 : 1) + Math.floor(d.wis / 10);
    player.mp = Math.min(player.maxMp, player.mp + Math.round(mpRegen * regenFactor));
  }

  // Hunger & Thirst gradual decay (mitigated by VIT)
  const vitSave = Math.min(0.45, player.stats.vit * 0.02);
  if (world.turn % 2 === 0 && !region.isSafeZone) {
    player.hunger = Math.max(0, Number((player.hunger - 0.85 * (1 - vitSave)).toFixed(1)));
    player.thirst = Math.max(0, Number((player.thirst - 1.05 * (1 - vitSave)).toFixed(1)));
  } else if (world.turn % 5 === 0 && region.isSafeZone) {
    player.hunger = Math.max(0, Number((player.hunger - 0.5).toFixed(1)));
    player.thirst = Math.max(0, Number((player.thirst - 0.6).toFixed(1)));
  }

  if (player.hunger <= 0 || player.thirst <= 0) {
    const starveDmg = (player.hunger <= 0 ? 4 : 0) + (player.thirst <= 0 ? 5 : 0);
    player.hp = Math.max(0, player.hp - starveDmg);
    fx?.floatText(player.x, player.y, `-${starveDmg} Starving/Thirsty`, '#f97316');
    if (world.turn % 3 === 0) {
      pushLog(world, 'You are starving or dehydrated! Eat or drink from your Inventory (I) or Quick-Slots!', 'survival');
    }
  }

  // Player status ticks
  player.statuses.forEach((st) => {
    if (st.type === 'burn' || st.type === 'poison' || st.type === 'bleed') {
      player.hp = Math.max(0, player.hp - st.power);
      const col = st.type === 'burn' ? '#f97316' : st.type === 'poison' ? '#4ade80' : '#ef4444';
      fx?.floatText(player.x, player.y, `-${st.power}`, col);
    }
    st.turns -= 1;
  });
  player.statuses = player.statuses.filter((s) => s.turns > 0);

  // Resource nodes respawn
  region.resources.forEach((r) => {
    if (r.depletedTurns > 0) r.depletedTurns -= 1;
  });

  // Allies follow player on overworld
  player.allies = player.allies.filter((ally) => {
    if (ally.turnsRemaining !== undefined) {
      ally.turnsRemaining -= 1;
      if (ally.turnsRemaining <= 0) {
        pushLog(world, `${ally.name} crumbled back into ash.`, 'combat');
        return false;
      }
    }
    return ally.hp > 0;
  });

  player.allies.forEach((ally) => {
    ally.statuses.forEach((s) => { s.turns -= 1; });
    ally.statuses = ally.statuses.filter((s) => s.turns > 0);

    // Cleric companion gently heals injured player during exploration
    if (ally.jobId === 'cleric' && player.hp < player.maxHp * 0.7 && Math.random() < 0.45) {
      const heal = 22 + player.baseLevel * 3;
      player.hp = Math.min(player.maxHp, player.hp + heal);
      fx?.floatText(player.x, player.y, `+${heal} HP (${ally.name})`, '#fde047');
      fx?.vfx(player.x, player.y, 'heal', '#fde047');
    }

    const distP = Math.abs(ally.x - player.x) + Math.abs(ally.y - player.y);
    if (distP > 2) {
      const path = findPath(region, ally.x, ally.y, player.x, player.y, true);
      if (path.length > 1) {
        const step = path[0];
        if (
          !region.monsters.some((m) => m.x === step.x && m.y === step.y) &&
          !player.allies.some((o) => o.id !== ally.id && o.x === step.x && o.y === step.y)
        ) {
          ally.x = step.x;
          ally.y = step.y;
        }
      }
    }
  });

  // Enemy overworld patrol & pursuit: colliding / catching up triggers Event Pertempuran!
  const playerStealthed = hasStatus(player.statuses, 'stealth');
  let triggeredBattleMob: MonsterEntity | undefined;
  const mobsCopy = [...region.monsters];

  for (const mob of mobsCopy) {
    if (mob.hp <= 0) continue;

    // Status DoT tick on overworld
    mob.statuses.forEach((st) => {
      if (st.type === 'burn' || st.type === 'poison' || st.type === 'bleed') {
        mob.hp -= st.power;
        const col = st.type === 'burn' ? '#f97316' : st.type === 'poison' ? '#4ade80' : '#ef4444';
        fx?.floatText(mob.x, mob.y, `-${st.power}`, col);
      }
      st.turns -= 1;
    });
    const isFrozenOrStunned = hasStatus(mob.statuses, 'freeze') || hasStatus(mob.statuses, 'stun');
    const isSlowed = hasStatus(mob.statuses, 'slow');
    mob.statuses = mob.statuses.filter((s) => s.turns > 0);

    if (mob.hp <= 0) {
      handleMonsterDeath(player, world, region, mob, fx);
      continue;
    }

    if (isFrozenOrStunned) continue;
    if (isSlowed && world.turn % 2 === 0) continue;

    const distToPlayer = Math.abs(mob.x - player.x) + Math.abs(mob.y - player.y);
    if (!playerStealthed && distToPlayer <= 5) mob.alerted = true;
    if (distToPlayer > 10) mob.alerted = false;

    // Already adjacent & alerted -> Collision triggers Battle Event!
    if (!playerStealthed && mob.alerted && distToPlayer <= 1) {
      triggeredBattleMob = mob;
      break;
    }

    if (!mob.alerted) {
      if (Math.random() < 0.25) {
        const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
        const [wx, wy] = dirs[Math.floor(Math.random() * 4)];
        const nx = mob.x + wx;
        const ny = mob.y + wy;
        if (
          nx > 1 && nx < region.width - 2 && ny > 1 && ny < region.height - 2 &&
          isTileWalkable(region.tiles[ny][nx]) &&
          region.tiles[ny][nx] !== 'portal' &&
          !region.monsters.some((o) => o.x === nx && o.y === ny) &&
          !(nx === player.x && ny === player.y)
        ) {
          mob.x = nx;
          mob.y = ny;
        }
      }
      continue;
    }

    if (playerStealthed) continue;

    // Move 1 step toward player
    const path = findPath(region, mob.x, mob.y, player.x, player.y, true);
    if (path.length > 0) {
      const step = path[0];
      if (step.x === player.x && step.y === player.y) {
        // Collided directly into player!
        triggeredBattleMob = mob;
        break;
      }
      if (
        !region.monsters.some((o) => o.x === step.x && o.y === step.y) &&
        !player.allies.some((a) => a.x === step.x && a.y === step.y)
      ) {
        mob.x = step.x;
        mob.y = step.y;

        // Check if stepping brought mob into immediate collision with player
        const newDist = Math.abs(mob.x - player.x) + Math.abs(mob.y - player.y);
        if (newDist <= 1) {
          triggeredBattleMob = mob;
          break;
        }
      }
    }
  }
  region.traps = region.traps.filter((t) => !t.triggered);

  // Roaming Adventurer NPCs
  region.npcs.forEach((npc) => {
    if (!npc.roams || Math.random() > 0.3) return;
    const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    const [dx, dy] = dirs[Math.floor(Math.random() * 4)];
    const nx = npc.x + dx;
    const ny = npc.y + dy;
    if (
      nx > 2 && nx < region.width - 3 && ny > 2 && ny < region.height - 3 &&
      isTileWalkable(region.tiles[ny][nx]) &&
      region.tiles[ny][nx] !== 'portal' &&
      !(nx === player.x && ny === player.y) &&
      !region.npcs.some((o) => o.x === nx && o.y === ny) &&
      !region.monsters.some((m) => m.x === nx && m.y === ny)
    ) {
      npc.x = nx;
      npc.y = ny;
    }
  });

  // Periodic monster respawn in wild zones
  if (!region.isSafeZone) {
    region.respawnTimer += 1;
    if (region.respawnTimer >= 14 && region.monsters.length < region.maxMonsters && region.spawnTable.length > 0) {
      region.respawnTimer = 0;
      for (let tries = 0; tries < 20; tries++) {
        const rx = 3 + Math.floor(Math.random() * (MAP_W - 6));
        const ry = 3 + Math.floor(Math.random() * (MAP_H - 6));
        if (
          isTileWalkable(region.tiles[ry][rx]) &&
          region.tiles[ry][rx] !== 'portal' &&
          Math.hypot(rx - player.x, ry - player.y) > 7 &&
          !region.monsters.some((m) => m.x === rx && m.y === ry)
        ) {
          const isBossFloor = !!region.dungeonMaxFloors && (region.dungeonFloor || 0) % 10 === 0;
          const pool = isBossFloor
            ? region.spawnTable.filter((id) => MONSTER_TEMPLATES[id]?.tier === 'normal')
            : region.spawnTable;
          const usePool = pool.length > 0 ? pool : region.spawnTable;
          const tplId = usePool[Math.floor(Math.random() * usePool.length)];
          const lvOverride = region.dungeonMaxFloors
            ? region.minLevel + Math.floor(Math.random() * Math.max(1, region.maxLevel - region.minLevel + 1))
            : undefined;
          region.monsters.push(spawnMonsterInstance(tplId, rx, ry, lvOverride));
          break;
        }
      }
    }
  }

  // MMO-Lite living world feed event every ~18 turns
  if (world.turn % 18 === 0) {
    const ev = WORLD_EVENTS[Math.floor(Math.random() * WORLD_EVENTS.length)];
    pushWorldFeed(world, ev);
  }

  return { triggeredBattleMob };
}

export function equipItem(player: PlayerState, world: WorldState, uid: string): { ok: boolean; msg: string } {
  const idx = player.inventory.findIndex((i) => i.uid === uid);
  if (idx === -1) return { ok: false, msg: 'Item not found in inventory.' };
  const inst = player.inventory[idx];
  const tpl = ITEM_TEMPLATES[inst.templateId];
  if (!tpl) return { ok: false, msg: 'Invalid item template.' };
  const slotMap: Partial<Record<string, EquipSlot>> = {
    weapon: 'weapon',
    helm: 'helm',
    armor: 'armor',
    boots: 'boots',
    accessory: 'accessory',
  };
  const slot = slotMap[tpl.category];
  if (!slot) return { ok: false, msg: 'This item cannot be equipped.' };

  const req = checkGearRequirements(player, tpl);
  if (!req.ok) {
    audio.error();
    const msg = `Cannot equip ${inst.name}: ${req.reason}.`;
    pushLog(world, msg, 'system');
    return { ok: false, msg };
  }

  player.inventory.splice(idx, 1);
  const previous = player.equipment[slot];
  if (previous) player.inventory.push(previous);
  player.equipment[slot] = inst;

  const d = getDerivedStats(player);
  player.maxHp = d.maxHp;
  player.maxMp = d.maxMp;
  player.maxStamina = d.maxStamina;
  player.hp = Math.min(player.hp, player.maxHp);
  player.mp = Math.min(player.mp, player.maxMp);

  let penaltyWarn = '';
  if (slot === 'weapon') {
    const aff = getWeaponAffinity(player.activeJob, tpl.weaponType);
    if (aff.status === 'penalty') {
      penaltyWarn = ` (WARNING: ${aff.label})`;
    }
  } else if (tpl.armorClass && tpl.armorClass !== 'all') {
    const aff = getArmorAffinity(player.activeJob, tpl.armorClass);
    if (aff.status === 'penalty') {
      penaltyWarn = ` (WARNING: ${aff.label})`;
    }
  }

  audio.uiClick();
  const msg = `Equipped ${inst.name}${penaltyWarn}.`;
  pushLog(world, msg, 'system');
  return { ok: true, msg };
}

export function restAtCampfireOrInn(player: PlayerState, world: WorldState, isInn: boolean): boolean {
  if (isInn) {
    const cost = hasPassive(player, 'bard') ? 16 : 20;
    if (player.gold < cost) {
      audio.error();
      pushLog(world, `Not enough Gold to rest at the inn (requires ${cost} Gold).`, 'system');
      return false;
    }
    player.gold -= cost;
    player.hunger = 100;
    player.thirst = 100;
  } else {
    player.hunger = Math.max(0, player.hunger - 8);
    player.thirst = Math.max(0, player.thirst - 8);
  }
  const d = getDerivedStats(player);
  player.maxHp = d.maxHp;
  player.maxMp = d.maxMp;
  player.maxStamina = d.maxStamina;
  player.hp = player.maxHp;
  player.mp = player.maxMp;
  player.stamina = player.maxStamina;
  player.statuses = player.statuses.filter((s) => !['poison', 'burn', 'bleed', 'curse', 'slow'].includes(s.type));
  player.allies.forEach((a) => { a.hp = a.maxHp; });

  world.hour = (world.hour + 6) % 24;
  if (world.hour < 6) world.day += 1;
  audio.campfire();
  pushLog(
    world,
    isInn
      ? 'Rested soundly at the Warm Dawn Inn. HP, MP, Hunger & Thirst fully restored!'
      : 'Rested by the warm Campfire. HP, MP & Stamina fully restored!',
    'survival'
  );
  return true;
}

export function recruitNpcToParty(player: PlayerState, world: WorldState, npc: NpcEntity): { ok: boolean; msg: string } {
  if (player.allies.length >= 2) {
    audio.error();
    return { ok: false, msg: 'Your party is full (max 3 total members including you).' };
  }
  const cost = Math.round((npc.recruitCost || 60) * (hasPassive(player, 'bard') ? 0.8 : 1));
  if (player.gold < cost) {
    audio.error();
    return { ok: false, msg: `Not enough Gold (requires ${cost} Gold).` };
  }
  player.gold -= cost;
  const region = world.regions[player.regionId];
  region.npcs = region.npcs.filter((n) => n.id !== npc.id);

  player.allies.push({
    id: `ally_${npc.id}`,
    sourceNpcId: npc.id,
    name: npc.name,
    spriteKey: npc.spriteKey,
    kind: 'party_npc',
    jobId: npc.jobId,
    tactic: 'aggressive',
    x: npc.x,
    y: npc.y,
    hp: npc.maxHp,
    maxHp: npc.maxHp,
    atk: npc.atk,
    def: npc.def,
    range: npc.range,
    statuses: [],
    skillCooldowns: {},
    hitFlash: 0,
  });

  audio.levelUp();
  pushLog(world, `${npc.name} joined your Party! (${player.allies.length + 1}/3)`, 'system');
  pushWorldFeed(world, `${npc.name} officially joined ${player.name}'s party.`);
  return { ok: true, msg: `${npc.name} now fights by your side! (${player.allies.length + 1}/3 Party)` };
}

export function setAllyTactic(player: PlayerState, allyId: string, tactic: PartyTactic) {
  const ally = player.allies.find((a) => a.id === allyId);
  if (ally) {
    ally.tactic = tactic;
    audio.uiClick();
  }
}

export function dismissPartyAlly(player: PlayerState, world: WorldState, allyId: string): { ok: boolean; msg: string } {
  const idx = player.allies.findIndex((a) => a.id === allyId);
  if (idx === -1) return { ok: false, msg: 'Party member not found.' };
  const ally = player.allies[idx];
  player.allies.splice(idx, 1);

  if (ally.kind === 'party_npc') {
    const freshTownNpcs = createInitialRegions().desa_awal.npcs;
    const orig = freshTownNpcs.find(
      (n) => (ally.sourceNpcId && n.id === ally.sourceNpcId) || n.name === ally.name
    );
    const townNpcs = world.regions.desa_awal.npcs;
    if (orig && !townNpcs.some((n) => n.id === orig.id)) {
      townNpcs.push({ ...orig });
    }
    audio.uiClick();
    const msg = `${ally.name} left your Party and returned to Valdris Village Plaza.`;
    pushLog(world, msg, 'system');
    pushWorldFeed(world, `${ally.name} parted ways amicably with ${player.name}.`);
    return { ok: true, msg };
  }

  audio.uiClick();
  const msg = `${ally.name} was dismissed.`;
  pushLog(world, msg, 'system');
  return { ok: true, msg };
}

// =========================================================================
// COLLISION-TRIGGERED TURN-BASED BATTLE EVENT ENGINE
// =========================================================================

let battleLogSeq = 1;
function makeBattleLog(text: string, tone: BattleLogLine['tone']): BattleLogLine {
  return { id: `bl_${Date.now().toString(36)}_${battleLogSeq++}`, text, tone };
}

export type BattleAction =
  | { type: 'attack'; targetId: string }
  | { type: 'skill'; skill: SkillDef; targetId?: string }
  | { type: 'item'; templateId: string; targetId?: string }
  | { type: 'guard' }
  | { type: 'flee' };

export function createBattleEncounter(
  player: PlayerState,
  world: WorldState,
  leadMob: MonsterEntity
): BattleEncounter {
  const region = world.regions[player.regionId];
  const enemies: MonsterEntity[] = [leadMob];

  const isDeepDungeon = (region.dungeonFloor || 0) >= 2;
  let desiredCount = 1;
  if (region.dangerLevel <= 1 && !isDeepDungeon) {
    // Starting wild zone (Tier 1, Lv. 1–4): strictly 1 enemy so new players aren't overwhelmed
    desiredCount = 1;
  } else if (region.dangerLevel === 2 && !isDeepDungeon) {
    // Second-tier zones (Shadowed Woods, Sunbreak Coast, Silver Mist Valley, Goblin Warren F1): max 2 enemies
    desiredCount = leadMob.tier === 'boss' ? 2 : Math.random() < 0.55 ? 2 : 1;
  } else if (leadMob.tier === 'boss') {
    // Tier 3+ / deeper dungeon Bosses: 2–3 enemies
    desiredCount = region.dangerLevel >= 4 || isDeepDungeon ? 3 : 2;
  } else if (region.dangerLevel === 3 && !isDeepDungeon) {
    // Tier 3 zones (Crimson Canyon & Ruins F1): 1–3 enemies (max 3)
    const r = Math.random();
    desiredCount = r < 0.35 ? 3 : r < 0.8 ? 2 : 1;
  } else {
    // Tier 4+ & deeper dungeon floors: 2–3 enemies (max 3)
    desiredCount = Math.random() < 0.62 ? 3 : 2;
  }

  const nearbyMapMobs = region.monsters
    .filter(
      (m) =>
        m.id !== leadMob.id &&
        m.hp > 0 &&
        m.tier !== 'boss' &&
        Math.abs(m.x - leadMob.x) + Math.abs(m.y - leadMob.y) <= 4
    )
    .sort(
      (a, b) =>
        Math.abs(a.x - leadMob.x) +
        Math.abs(a.y - leadMob.y) -
        (Math.abs(b.x - leadMob.x) + Math.abs(b.y - leadMob.y))
    );

  for (const mob of nearbyMapMobs) {
    if (enemies.length >= desiredCount) break;
    enemies.push(mob);
  }

  const isBossFloor = !!region.dungeonMaxFloors && (region.dungeonFloor || 0) % 10 === 0;
  const escortPool = region.spawnTable.filter((tplId) => {
    const tier = MONSTER_TEMPLATES[tplId]?.tier;
    if (tier === 'boss') return false;
    if (isBossFloor && tier === 'elite') return false;
    return true;
  });
  const fallbackPool = escortPool.length > 0 ? escortPool : region.spawnTable;
  while (enemies.length < desiredCount && fallbackPool.length > 0) {
    const pickTpl = fallbackPool[Math.floor(Math.random() * fallbackPool.length)];
    const lvOverride = region.dungeonMaxFloors
      ? region.minLevel + Math.floor(Math.random() * Math.max(1, region.maxLevel - region.minLevel + 1))
      : undefined;
    const extra = spawnMonsterInstance(pickTpl, leadMob.x, leadMob.y, lvOverride);
    extra.id = `${extra.id}_pack`;
    extra.maxHp = Math.max(18, Math.round(extra.maxHp * 0.85));
    extra.hp = extra.maxHp;
    region.monsters.push(extra);
    enemies.push(extra);
  }

  // Boss Base Shield: scales 5% (low-level bosses) to 15% (high/endgame bosses) of Max HP, strictly never exceeding Max HP
  enemies.forEach((e) => {
    if (e.tier === 'boss' && e.maxShield === undefined) {
      const lvRatio = Math.max(0, Math.min(1, (e.level - 4) / 42));
      const shieldPct = 0.05 + lvRatio * 0.1; // 5% to 15%
      const maxShield = Math.min(e.maxHp, Math.max(6, Math.round(e.maxHp * shieldPct)));
      e.maxShield = maxShield;
      e.shield = maxShield;
    }
  });

  const enemyNames = enemies.map((e) => `${e.name} (Lv.${e.level})`).join(', ');
  const bossWithShield = enemies.find((e) => e.tier === 'boss' && (e.shield || 0) > 0);
  const intro =
    leadMob.tier === 'boss'
      ? `BOSS ENCOUNTER (${enemies.length} Foes)! ${enemyNames} block your path!`
      : leadMob.tier === 'elite'
        ? `ELITE ENCOUNTER (${enemies.length} Foes)! ${enemyNames} challenge you!`
        : enemies.length > 1
          ? `Pack Battle (${enemies.length} Foes)! ${enemyNames} surround you!`
          : `Battle started against ${enemyNames}!`;

  pushLog(world, intro, 'combat');

  const initLog: BattleLogLine[] = [makeBattleLog(intro, 'system')];
  if (bossWithShield && bossWithShield.maxShield) {
    const pct = Math.round((bossWithShield.maxShield / Math.max(1, bossWithShield.maxHp)) * 100);
    initLog.push(
      makeBattleLog(
        `${bossWithShield.name} enters battle protected by a ${bossWithShield.maxShield} HP Boss Shield (${pct}% Max HP)!`,
        'enemy'
      )
    );
  }
  initLog.push(
    makeBattleLog(
      enemies.length > 1
        ? 'Click any enemy in the arena to switch target, or cast equipped Skills (1–6)!'
        : 'Choose Attack, equipped Skills (1–6), Battle Items, Guard, or Flee.',
      'system'
    )
  );

  return {
    id: `bat_${Date.now().toString(36)}`,
    regionId: player.regionId,
    enemies,
    selectedEnemyId: leadMob.id,
    round: 1,
    isGuarding: false,
    phase: 'player_turn',
    pendingPlayerWasHardCC: false,
    log: initLog,
    status: 'active',
  };
}

function mapSkillVfx(skill: SkillDef): { motion: BattleAnimEvent['motion']; vfx: BattleVfxType } {
  if (skill.special === 'drain') return { motion: 'cast', vfx: 'drain' };
  if (skill.special === 'purify' || (skill.healAmount && !skill.damageMult)) return { motion: 'heal', vfx: 'heal' };
  if (skill.selfStatus?.type === 'shield' && !skill.damageMult) return { motion: 'guard', vfx: 'shield' };
  if (skill.targetType === 'self' && !skill.damageMult) return { motion: 'cast', vfx: 'buff' };
  if (skill.special === 'trap') return { motion: 'ranged', vfx: 'impact' };
  if (skill.special === 'dash_back' || (skill.jobId === 'ranger' && skill.damageType === 'physical')) {
    return { motion: 'ranged', vfx: 'arrow' };
  }
  if (skill.damageType === 'fire') return { motion: 'cast', vfx: 'fire' };
  if (skill.damageType === 'ice') return { motion: 'cast', vfx: 'ice' };
  if (skill.damageType === 'lightning') return { motion: 'cast', vfx: 'lightning' };
  if (skill.damageType === 'poison') return { motion: skill.aoeRadius > 0 ? 'ranged' : 'lunge', vfx: 'poison' };
  if (skill.damageType === 'holy') return { motion: 'cast', vfx: 'holy' };
  if (skill.damageType === 'dark' || skill.damageType === 'magic') return { motion: 'cast', vfx: 'dark' };
  if (skill.aoeRadius > 0) return { motion: 'lunge', vfx: 'cleave' };
  if (skill.statusApply?.type === 'stun' || skill.statusApply?.type === 'armor_break') {
    return { motion: 'lunge', vfx: 'impact' };
  }
  return { motion: 'lunge', vfx: 'slash' };
}

// Disruptive tactical skills used by normal, elite, and boss monsters
const MONSTER_TACTICAL_SKILLS: Record<string, MonsterSkillDef[]> = {
  slime_green: [
    { id: 'ms_acid_spit', name: 'Corrosive Gel', vfx: 'poison', motion: 'ranged', color: '#4ade80', damageMult: 0.92, statusApply: { type: 'armor_break', turns: 2, power: 16, chance: 0.72 } },
    { id: 'ms_slime_goo', name: 'Sticky Glop', vfx: 'poison', motion: 'ranged', color: '#a3e635', damageMult: 0.85, statusApply: { type: 'slow', turns: 2, power: 1, chance: 0.7 } },
  ],
  wild_wolf: [
    { id: 'ms_hamstring', name: 'Hamstring Bite', vfx: 'slash', motion: 'lunge', color: '#ef4444', damageMult: 1.08, statusApply: { type: 'bleed', turns: 2, power: 5, chance: 0.75 } },
    { id: 'ms_pack_howl', name: 'Pack Howl', vfx: 'buff', motion: 'cast', color: '#f97316', damageMult: 0, selfBuff: { type: 'buff_str', turns: 3, power: 20 } },
  ],
  goblin_scout: [
    { id: 'ms_pocket_sand', name: 'Blinding Sand', vfx: 'impact', motion: 'ranged', color: '#eab308', damageMult: 0.85, statusApply: { type: 'curse', turns: 2, power: 16, chance: 0.75 } },
    { id: 'ms_shiv_break', name: 'Dirty Shiv', vfx: 'slash', motion: 'lunge', color: '#fb923c', damageMult: 1.05, statusApply: { type: 'armor_break', turns: 2, power: 18, chance: 0.72 } },
  ],
  slime_king: [
    { id: 'ms_king_quake', name: 'BOSS ART · Royal Quake Slam', vfx: 'impact', motion: 'lunge', color: '#22c55e', damageMult: 1.24, isAoe: true, statusApply: { type: 'stun', turns: 1, power: 1, chance: 0.4 } },
    { id: 'ms_king_acid', name: 'Acidic Deluge', vfx: 'poison', motion: 'cast', color: '#4ade80', damageMult: 1.05, statusApply: { type: 'armor_break', turns: 3, power: 22, chance: 0.8 }, drainMp: 6 },
  ],
  forest_bandit: [
    { id: 'ms_bandit_sunder', name: 'Rending Cleave', vfx: 'slash', motion: 'lunge', color: '#fb923c', damageMult: 1.12, statusApply: { type: 'armor_break', turns: 3, power: 20, chance: 0.72 } },
    { id: 'ms_bandit_stun', name: 'Pommel Smash', vfx: 'impact', motion: 'lunge', color: '#facc15', damageMult: 0.95, statusApply: { type: 'stun', turns: 1, power: 1, chance: 0.35 } },
  ],
  bandit_archer: [
    { id: 'ms_cripple_shot', name: 'Crippling Arrow', vfx: 'arrow', motion: 'ranged', color: '#f59e0b', damageMult: 1.08, statusApply: { type: 'slow', turns: 2, power: 1, chance: 0.72 } },
    { id: 'ms_venom_arrow', name: 'Barbed Poison Bolt', vfx: 'poison', motion: 'ranged', color: '#4ade80', damageMult: 1.0, statusApply: { type: 'poison', turns: 3, power: 7, chance: 0.75 } },
  ],
  giant_spider: [
    { id: 'ms_web_snare', name: 'Web Snare', vfx: 'impact', motion: 'ranged', color: '#cbd5e1', damageMult: 0.85, statusApply: { type: 'stun', turns: 1, power: 1, chance: 0.38 } },
    { id: 'ms_neurotoxin', name: 'Paralytic Fang', vfx: 'poison', motion: 'lunge', color: '#4ade80', damageMult: 1.08, statusApply: { type: 'poison', turns: 3, power: 9, chance: 0.8 } },
  ],
  bandit_chief: [
    { id: 'ms_chief_crush', name: 'ELITE ART · Warlord Execution', vfx: 'cleave', motion: 'lunge', color: '#f59e0b', damageMult: 1.24, isAoe: true, statusApply: { type: 'armor_break', turns: 3, power: 24, chance: 0.8 } },
    { id: 'ms_chief_rally', name: 'Raider Warcry', vfx: 'buff', motion: 'cast', color: '#ef4444', damageMult: 0, selfBuff: { type: 'buff_str', turns: 3, power: 24 } },
  ],
  mist_stalker: [
    { id: 'ms_mist_lunge', name: 'Mist Ambush', vfx: 'slash', motion: 'lunge', color: '#38bdf8', damageMult: 1.12, statusApply: { type: 'bleed', turns: 3, power: 8, chance: 0.75 } },
    { id: 'ms_mist_evade', name: 'Silver Shroud', vfx: 'buff', motion: 'cast', color: '#94a3b8', damageMult: 0, selfBuff: { type: 'buff_def', turns: 3, power: 22 } },
  ],
  mist_wraith: [
    { id: 'ms_mana_sap', name: 'Mana Syphon', vfx: 'drain', motion: 'cast', color: '#818cf8', damageMult: 0.96, drainMp: 10, lifestealPct: 30 },
    { id: 'ms_wraith_hex', name: 'Chilling Hex', vfx: 'dark', motion: 'cast', color: '#a855f7', damageMult: 0.98, statusApply: { type: 'curse', turns: 3, power: 20, chance: 0.78 } },
  ],
  skeleton_warrior: [
    { id: 'ms_bone_bash', name: 'Bone Shield Bash', vfx: 'impact', motion: 'lunge', color: '#facc15', damageMult: 1.05, statusApply: { type: 'stun', turns: 1, power: 1, chance: 0.35 } },
    { id: 'ms_bone_guard', name: 'Rattling Bulwark', vfx: 'buff', motion: 'cast', color: '#60a5fa', damageMult: 0, selfBuff: { type: 'buff_def', turns: 3, power: 24 } },
  ],
  ancient_lich: [
    { id: 'ms_lich_drain', name: 'Soul & Mana Leech', vfx: 'drain', motion: 'cast', color: '#c084fc', damageMult: 1.04, drainMp: 12, lifestealPct: 35 },
    { id: 'ms_lich_curse', name: 'Withering Curse', vfx: 'dark', motion: 'cast', color: '#a855f7', damageMult: 1.0, statusApply: { type: 'curse', turns: 3, power: 22, chance: 0.82 } },
  ],
  stone_guardian: [
    { id: 'ms_golem_slam', name: 'ELITE ART · Seismic Crush', vfx: 'impact', motion: 'lunge', color: '#f59e0b', damageMult: 1.2, isAoe: true, statusApply: { type: 'stun', turns: 1, power: 1, chance: 0.4 } },
    { id: 'ms_stone_shell', name: 'Granite Fortress', vfx: 'buff', motion: 'cast', color: '#94a3b8', damageMult: 0, selfBuff: { type: 'buff_def', turns: 3, power: 28 } },
  ],
  crypt_sentinel: [
    { id: 'ms_crypt_sunder', name: 'ELITE ART · Tomb Cleaver', vfx: 'dark', motion: 'lunge', color: '#a855f7', damageMult: 1.22, statusApply: { type: 'armor_break', turns: 3, power: 24, chance: 0.8 } },
    { id: 'ms_crypt_hex', name: 'Dread Seal', vfx: 'dark', motion: 'cast', color: '#c084fc', damageMult: 0.96, statusApply: { type: 'curse', turns: 3, power: 22, chance: 0.78 }, drainMp: 10 },
  ],
  cursed_knight_boss: [
    { id: 'ms_aldric_exec', name: 'BOSS ART · Sovereign Execution', vfx: 'dark', motion: 'lunge', color: '#a855f7', damageMult: 1.26, isAoe: true, statusApply: { type: 'curse', turns: 3, power: 24, chance: 0.85 }, drainMp: 12 },
    { id: 'ms_aldric_sunder', name: 'Abyssal Sunder', vfx: 'cleave', motion: 'lunge', color: '#ef4444', damageMult: 1.15, statusApply: { type: 'armor_break', turns: 3, power: 25, chance: 0.8 } },
  ],
  swamp_ghoul: [
    { id: 'ms_plague_bite', name: 'Plague Rending', vfx: 'poison', motion: 'lunge', color: '#4ade80', damageMult: 1.1, statusApply: { type: 'poison', turns: 3, power: 13, chance: 0.8 }, lifestealPct: 25 },
    { id: 'ms_rot_claw', name: 'Rotting Claws', vfx: 'slash', motion: 'lunge', color: '#a3e635', damageMult: 1.05, statusApply: { type: 'armor_break', turns: 3, power: 20, chance: 0.75 } },
  ],
  swamp_witch: [
    { id: 'ms_bog_hex', name: 'Hex of Frailty', vfx: 'dark', motion: 'cast', color: '#a855f7', damageMult: 1.04, statusApply: { type: 'curse', turns: 3, power: 24, chance: 0.82 }, drainMp: 12 },
    { id: 'ms_mire_toxin', name: 'Toxic Boil', vfx: 'poison', motion: 'cast', color: '#4ade80', damageMult: 1.08, statusApply: { type: 'poison', turns: 3, power: 15, chance: 0.82 } },
  ],
  mire_queen: [
    { id: 'ms_queen_miasma', name: 'BOSS ART · Abyssal Miasma', vfx: 'poison', motion: 'cast', color: '#4ade80', damageMult: 1.25, isAoe: true, statusApply: { type: 'poison', turns: 3, power: 16, chance: 0.88 }, drainMp: 14 },
    { id: 'ms_queen_drain', name: 'Siphon Swamp Essence', vfx: 'drain', motion: 'cast', color: '#c084fc', damageMult: 1.12, statusApply: { type: 'curse', turns: 3, power: 24, chance: 0.82 }, lifestealPct: 35 },
  ],
  frost_wraith: [
    { id: 'ms_frost_nova', name: 'Glacial Snap', vfx: 'ice', motion: 'cast', color: '#38bdf8', damageMult: 1.05, statusApply: { type: 'freeze', turns: 1, power: 1, chance: 0.36 } },
    { id: 'ms_frost_drain', name: 'Rime Syphon', vfx: 'drain', motion: 'cast', color: '#60a5fa', damageMult: 1.0, drainMp: 14, statusApply: { type: 'slow', turns: 2, power: 1, chance: 0.75 } },
  ],
  frost_golem: [
    { id: 'ms_perma_crush', name: 'ELITE ART · Permafrost Slam', vfx: 'ice', motion: 'lunge', color: '#38bdf8', damageMult: 1.22, isAoe: true, statusApply: { type: 'freeze', turns: 1, power: 1, chance: 0.38 } },
    { id: 'ms_ice_armor', name: 'Glacier Shell', vfx: 'buff', motion: 'cast', color: '#60a5fa', damageMult: 0, selfBuff: { type: 'buff_def', turns: 3, power: 30 } },
  ],
  frost_king: [
    { id: 'ms_boreas_ruin', name: 'BOSS ART · Glacial Ruin', vfx: 'ice', motion: 'cast', color: '#38bdf8', damageMult: 1.26, isAoe: true, statusApply: { type: 'freeze', turns: 1, power: 1, chance: 0.42 }, drainMp: 14 },
    { id: 'ms_boreas_sunder', name: 'Winter Cleave', vfx: 'cleave', motion: 'lunge', color: '#60a5fa', damageMult: 1.16, statusApply: { type: 'armor_break', turns: 3, power: 25, chance: 0.82 } },
  ],
  fire_salamander: [
    { id: 'ms_napalm', name: 'Scorching Napalm', vfx: 'fire', motion: 'ranged', color: '#f97316', damageMult: 1.1, statusApply: { type: 'burn', turns: 3, power: 16, chance: 0.8 } },
    { id: 'ms_melt_armor', name: 'Melt Armor', vfx: 'fire', motion: 'ranged', color: '#ef4444', damageMult: 1.04, statusApply: { type: 'armor_break', turns: 3, power: 24, chance: 0.78 } },
  ],
  magma_golem: [
    { id: 'ms_magma_quake', name: 'ELITE ART · Eruption Slam', vfx: 'fire', motion: 'lunge', color: '#f97316', damageMult: 1.24, isAoe: true, statusApply: { type: 'stun', turns: 1, power: 1, chance: 0.4 } },
    { id: 'ms_molten_hide', name: 'Obsidian Carapace', vfx: 'buff', motion: 'cast', color: '#fb923c', damageMult: 0, selfBuff: { type: 'buff_def', turns: 3, power: 30 } },
  ],
  obsidian_dragon: [
    { id: 'ms_ignis_breath', name: 'BOSS ART · Cataclysm Breath', vfx: 'fire', motion: 'cast', color: '#f97316', damageMult: 1.3, isAoe: true, statusApply: { type: 'burn', turns: 3, power: 20, chance: 0.88 }, drainMp: 16 },
    { id: 'ms_ignis_crush', name: 'BOSS ART · Dragon Tail Sunder', vfx: 'impact', motion: 'lunge', color: '#ef4444', damageMult: 1.2, statusApply: { type: 'armor_break', turns: 3, power: 28, chance: 0.85 } },
  ],
  coral_crab: [
    { id: 'ms_coral_clamp', name: 'Pincer Clamp', vfx: 'slash', motion: 'lunge', color: '#fb7185', damageMult: 1.05, statusApply: { type: 'bleed', turns: 2, power: 5, chance: 0.7 } },
    { id: 'ms_shell_guard', name: 'Reef Carapace', vfx: 'buff', motion: 'cast', color: '#38bdf8', damageMult: 0, selfBuff: { type: 'buff_def', turns: 3, power: 22 } },
  ],
  coast_corsair: [
    { id: 'ms_cutlass_slash', name: 'Corsair Flurry', vfx: 'slash', motion: 'lunge', color: '#f59e0b', damageMult: 1.1, statusApply: { type: 'armor_break', turns: 2, power: 18, chance: 0.72 } },
    { id: 'ms_salt_toss', name: 'Sea-Salt Blind', vfx: 'impact', motion: 'ranged', color: '#bae6fd', damageMult: 0.88, statusApply: { type: 'curse', turns: 2, power: 16, chance: 0.72 } },
  ],
  tide_serpent: [
    { id: 'ms_tidal_surge', name: 'ELITE ART · Tidal Surge', vfx: 'ice', motion: 'cast', color: '#38bdf8', damageMult: 1.2, isAoe: true, statusApply: { type: 'slow', turns: 2, power: 1, chance: 0.78 } },
    { id: 'ms_undertow', name: 'Crushing Undertow', vfx: 'drain', motion: 'cast', color: '#60a5fa', damageMult: 1.04, drainMp: 8, statusApply: { type: 'armor_break', turns: 3, power: 20, chance: 0.75 } },
  ],
  canyon_raider: [
    { id: 'ms_raider_cleave', name: 'Redscale Cleave', vfx: 'cleave', motion: 'lunge', color: '#f97316', damageMult: 1.14, statusApply: { type: 'bleed', turns: 3, power: 10, chance: 0.75 } },
    { id: 'ms_canyon_bash', name: 'Sandstone Smash', vfx: 'impact', motion: 'lunge', color: '#fb923c', damageMult: 1.02, statusApply: { type: 'armor_break', turns: 3, power: 22, chance: 0.74 } },
  ],
  canyon_wyvern: [
    { id: 'ms_wyvern_flame', name: 'Scorching Swoop', vfx: 'fire', motion: 'ranged', color: '#f97316', damageMult: 1.12, statusApply: { type: 'burn', turns: 3, power: 13, chance: 0.78 } },
    { id: 'ms_gale_wing', name: 'Canyon Gale', vfx: 'impact', motion: 'cast', color: '#fdba74', damageMult: 1.0, isAoe: true, statusApply: { type: 'slow', turns: 2, power: 1, chance: 0.7 } },
  ],
  minotaur_chief: [
    { id: 'ms_ironhorn_charge', name: 'ELITE ART · Ironhorn Gore', vfx: 'cleave', motion: 'lunge', color: '#ef4444', damageMult: 1.24, isAoe: true, statusApply: { type: 'stun', turns: 1, power: 1, chance: 0.38 } },
    { id: 'ms_warlord_roar', name: 'Canyon Warcry', vfx: 'buff', motion: 'cast', color: '#f59e0b', damageMult: 0, selfBuff: { type: 'buff_str', turns: 3, power: 26 } },
  ],
  dune_scorpion: [
    { id: 'ms_desert_sting', name: 'Venom Tail Strike', vfx: 'poison', motion: 'lunge', color: '#4ade80', damageMult: 1.12, statusApply: { type: 'poison', turns: 3, power: 16, chance: 0.82 } },
    { id: 'ms_sand_burrow', name: 'Chitin Guard', vfx: 'buff', motion: 'cast', color: '#fcd34d', damageMult: 0, selfBuff: { type: 'buff_def', turns: 3, power: 26 } },
  ],
  sand_revenant: [
    { id: 'ms_dune_curse', name: 'Curse of the Dunes', vfx: 'dark', motion: 'cast', color: '#a855f7', damageMult: 1.08, statusApply: { type: 'curse', turns: 3, power: 22, chance: 0.8 }, drainMp: 12 },
    { id: 'ms_sand_reap', name: 'Desiccating Slash', vfx: 'drain', motion: 'lunge', color: '#fbbf24', damageMult: 1.12, lifestealPct: 30 },
  ],
  pharaoh_sentinel: [
    { id: 'ms_solar_decree', name: 'BOSS ART · Solar Judgment', vfx: 'fire', motion: 'cast', color: '#fbbf24', damageMult: 1.28, isAoe: true, statusApply: { type: 'burn', turns: 3, power: 19, chance: 0.85 }, drainMp: 14 },
    { id: 'ms_khepri_seal', name: 'Pharaoh Hex', vfx: 'dark', motion: 'cast', color: '#a855f7', damageMult: 1.14, statusApply: { type: 'curse', turns: 3, power: 25, chance: 0.82 } },
  ],
  citadel_warden: [
    { id: 'ms_warden_crush', name: 'ELITE ART · Abyssal Hammer', vfx: 'impact', motion: 'lunge', color: '#c084fc', damageMult: 1.24, isAoe: true, statusApply: { type: 'armor_break', turns: 3, power: 26, chance: 0.82 } },
    { id: 'ms_citadel_aegis', name: 'Obsidian Bulwark', vfx: 'buff', motion: 'cast', color: '#60a5fa', damageMult: 0, selfBuff: { type: 'buff_def', turns: 3, power: 32 } },
  ],
  abyssal_sovereign: [
    { id: 'ms_malakor_oblivion', name: 'BOSS ART · Abyssal Oblivion', vfx: 'dark', motion: 'cast', color: '#c084fc', damageMult: 1.32, isAoe: true, statusApply: { type: 'curse', turns: 3, power: 28, chance: 0.9 }, drainMp: 18 },
    { id: 'ms_malakor_reap', name: 'BOSS ART · Sovereign Soul Reap', vfx: 'drain', motion: 'lunge', color: '#ef4444', damageMult: 1.24, statusApply: { type: 'armor_break', turns: 3, power: 28, chance: 0.85 }, lifestealPct: 28 },
  ],
};

function pickMonsterTacticalSkill(mob: MonsterEntity, round: number): MonsterSkillDef | null {
  const pool = MONSTER_TACTICAL_SKILLS[mob.templateId];
  if (!pool || pool.length === 0) return null;

  if (mob.tier === 'boss') {
    if (round % 2 === 0) return pool[0];
    if (round % 3 === 1 && pool.length > 1) return pool[1];
    return null;
  }
  if (mob.tier === 'elite') {
    if (round % 3 === 0) return pool[0];
    if (round >= 2 && Math.random() < 0.35 && pool.length > 1) return pool[1];
    return null;
  }
  // Normal monsters weave disruptive skills ~34% of turns (starting round 1 or 2)
  if (mob.skillCooldown > 0) {
    mob.skillCooldown -= 1;
    return null;
  }
  const chance = round === 1 ? 0.25 : 0.38;
  if (Math.random() < chance) {
    mob.skillCooldown = 2;
    return pool[Math.floor(Math.random() * pool.length)];
  }
  return null;
}

function getEffectiveMobDef(mob: MonsterEntity, isMagic: boolean): number {
  let def = isMagic ? Math.round(mob.def * 0.52) : mob.def;
  const buffDefPct = getStatusPower(mob.statuses, 'buff_def');
  const sunderPct = getStatusPower(mob.statuses, 'armor_break');
  if (buffDefPct > 0) def = Math.round(def * (1 + buffDefPct / 100));
  if (sunderPct > 0) def = Math.max(0, Math.round(def * Math.max(0.45, 1 - sunderPct / 100)));
  return def;
}

function tryApplyMobStatus(
  mob: MonsterEntity,
  type: StatusEffectType,
  turns: number,
  power: number,
  baseChance: number
): { applied: boolean; reason?: 'immune' | 'resist' } {
  const isHardCC = type === 'stun' || type === 'freeze';
  if (isHardCC && (hasStatus(mob.statuses, 'stun') || hasStatus(mob.statuses, 'freeze'))) {
    return { applied: false, reason: 'immune' };
  }

  let effectiveChance = baseChance;
  if (mob.tier === 'boss') {
    effectiveChance *= isHardCC ? 0.45 : 0.72;
  } else if (mob.tier === 'elite') {
    effectiveChance *= isHardCC ? 0.7 : 0.86;
  }

  if (Math.random() < effectiveChance) {
    const adjTurns = mob.tier === 'boss' && !isHardCC ? Math.max(1, Math.min(turns, 2)) : turns;
    applyStatus(mob.statuses, type, adjTurns, power);
    return { applied: true };
  }
  return { applied: false, reason: 'resist' };
}

function applyDamageToMob(
  mob: MonsterEntity,
  rawDmg: number
): { shieldAbsorbed: number; hpDmg: number; shieldBroken: boolean; totalDmg: number } {
  const dmg = Math.max(0, Math.round(rawDmg));
  let shieldAbsorbed = 0;
  let hpDmg = dmg;
  let shieldBroken = false;

  if (mob.shield && mob.shield > 0 && dmg > 0) {
    shieldAbsorbed = Math.min(mob.shield, dmg);
    mob.shield = Math.max(0, mob.shield - shieldAbsorbed);
    hpDmg = Math.max(0, dmg - shieldAbsorbed);
    if (mob.shield === 0) shieldBroken = true;
  }

  if (hpDmg > 0) {
    mob.hp = Math.max(0, mob.hp - hpDmg);
  }
  mob.hitFlash = 1;
  return { shieldAbsorbed, hpDmg, shieldBroken, totalDmg: dmg };
}

export function executeBattlePlayerPhase(
  player: PlayerState,
  world: WorldState,
  battle: BattleEncounter,
  action: BattleAction
): BattleEncounter {
  if (battle.status !== 'active' || battle.phase === 'enemy_pending') return battle;

  const region = world.regions[battle.regionId];
  const d = getDerivedStats(player);
  const newLog = [...battle.log];
  const turnEvents: BattleAnimEvent[] = [];
  let evtIdx = 1;
  const pushEvent = (evt: Omit<BattleAnimEvent, 'id'>) => {
    turnEvents.push({ ...evt, id: `bevt_${Date.now().toString(36)}_${evtIdx++}` });
  };
  const addLine = (text: string, tone: BattleLogLine['tone']) => {
    newLog.push(makeBattleLog(text, tone));
  };

  let aliveEnemies = battle.enemies.filter((e) => e.hp > 0);
  if (aliveEnemies.length === 0) {
    return { ...battle, status: 'victory', phase: 'player_turn', log: newLog.slice(-40) };
  }

  const selectedTarget =
    aliveEnemies.find((e) => e.id === (action.type === 'attack' || action.type === 'skill' || action.type === 'item' ? action.targetId : battle.selectedEnemyId)) ||
    aliveEnemies.find((e) => e.id === battle.selectedEnemyId) ||
    aliveEnemies[0];

  const totalVictory = {
    exp: battle.victorySummary?.exp || 0,
    jobExp: battle.victorySummary?.jobExp || 0,
    gold: battle.victorySummary?.gold || 0,
    drops: [...(battle.victorySummary?.drops || [])],
  };

  const processDeaths = () => {
    battle.enemies.forEach((mob) => {
      if (mob.hp <= 0 && region.monsters.some((rm) => rm.id === mob.id)) {
        const reward = handleMonsterDeath(player, world, region, mob);
        totalVictory.exp += reward.exp;
        totalVictory.jobExp += reward.jobExp;
        totalVictory.gold += reward.gold;
        totalVictory.drops.push(...reward.drops);
        addLine(`${mob.name} defeated! (+${reward.exp} EXP, +${reward.gold}G)`, 'loot');
        if (reward.drops.length > 0) {
          addLine(`Loot dropped: ${reward.drops.join(', ')}`, 'loot');
        }
      }
    });
    aliveEnemies = battle.enemies.filter((e) => e.hp > 0);
  };

  let isGuarding = false;
  const playerWasHardCC = hasStatus(player.statuses, 'stun') || hasStatus(player.statuses, 'freeze');

  // === 1. PLAYER ACTION PHASE ===
  if (playerWasHardCC && (action.type === 'attack' || action.type === 'skill')) {
    const ccName = hasStatus(player.statuses, 'freeze') ? 'Frozen' : 'Stunned';
    player.statuses = player.statuses.filter((s) => s.type !== 'stun' && s.type !== 'freeze');
    player.stamina = Math.min(player.maxStamina, player.stamina + 6);
    audio.error();
    addLine(`You are ${ccName} and lose your offensive action! (Recovered +6 STM)`, 'enemy');
    pushEvent({
      actorSide: 'player',
      actorId: 'player',
      actorName: player.name,
      label: `${ccName}!`,
      motion: 'skip',
      vfx: ccName === 'Frozen' ? 'ice' : 'impact',
      color: ccName === 'Frozen' ? '#38bdf8' : '#facc15',
      hits: [{ targetId: 'player', statusText: `${ccName} (Recovering)`, color: '#facc15' }],
    });
  } else if (action.type === 'attack') {
    const isStealth = hasStatus(player.statuses, 'stealth');
    const isCrit = isStealth || Math.random() * 100 < d.critChance;
    const critMult = isCrit ? d.critDamagePct / 100 : 1.0;
    const isMagicWeapon = d.weaponType === 'staff' || d.weaponType === 'grimoire';
    const isRangedWeapon = d.weaponType === 'bow' || d.weaponType === 'lute';
    const baseOffense = isMagicWeapon ? d.mag : d.atk;
    const mobDef = getEffectiveMobDef(selectedTarget, isMagicWeapon);

    let dmg = Math.max(4, Math.round((baseOffense - mobDef * 0.5) * critMult * (0.92 + Math.random() * 0.16)));
    if (isStealth) {
      dmg = Math.round(dmg * 1.24);
      player.statuses = player.statuses.filter((s) => s.type !== 'stealth');
    }

    const res = applyDamageToMob(selectedTarget, dmg);
    audio.slash();
    gainWeaponMastery(player, world, d.weaponType, 7);

    const shieldNote = res.shieldBroken
      ? 'SHIELD BROKEN!'
      : res.shieldAbsorbed > 0
        ? `Shield -${res.shieldAbsorbed}`
        : undefined;
    const hits: BattleAnimHit[] = [
      { targetId: selectedTarget.id, amount: dmg, isCrit, statusText: shieldNote, color: res.shieldBroken ? '#38bdf8' : undefined },
    ];
    if (d.lifeStealPct > 0 && res.hpDmg > 0) {
      const leech = Math.max(1, Math.round((res.hpDmg * d.lifeStealPct) / 100));
      player.hp = Math.min(player.maxHp, player.hp + leech);
      hits.push({ targetId: 'player', amount: leech, isHeal: true, color: '#c084fc' });
    }

    const shieldLog =
      res.shieldAbsorbed > 0
        ? res.shieldBroken
          ? ` (SHIELD BROKEN! ${res.hpDmg > 0 ? `-${res.hpDmg} HP` : '0 HP'})`
          : ` (absorbed by Boss Shield)`
        : '';
    addLine(
      `${player.name} strikes ${selectedTarget.name}${isCrit ? ` (CRIT ${d.critDamagePct}%!)` : ''} for ${dmg} damage${shieldLog}!`,
      'player'
    );
    pushEvent({
      actorSide: 'player',
      actorId: 'player',
      actorName: player.name,
      label: isMagicWeapon ? 'Arcane Bolt' : isRangedWeapon ? 'Quick Shot' : 'Basic Strike',
      motion: isMagicWeapon ? 'cast' : isRangedWeapon ? 'ranged' : 'lunge',
      vfx: isMagicWeapon ? 'dark' : isRangedWeapon ? 'arrow' : 'slash',
      color: isMagicWeapon ? '#60a5fa' : isRangedWeapon ? '#4ade80' : '#f59e0b',
      hits,
    });
    processDeaths();
  } else if (action.type === 'guard') {
    isGuarding = true;
    player.statuses = player.statuses.filter((s) => s.type !== 'stun' && s.type !== 'freeze');
    player.stamina = Math.min(player.maxStamina, player.stamina + 10);
    player.mp = Math.min(player.maxMp, player.mp + 5);
    audio.uiClick();
    addLine(`${player.name} braces in Guard stance (Incoming DMG -35%, clears Stun/Freeze, +10 STM, +5 MP).`, 'player');
    pushEvent({
      actorSide: 'player',
      actorId: 'player',
      actorName: player.name,
      label: 'Guard (-35% DMG)',
      motion: 'guard',
      vfx: 'guard',
      color: '#38bdf8',
      hits: [{ targetId: 'player', statusText: 'Guard -35%', color: '#38bdf8' }],
    });
  } else if (action.type === 'flee') {
    const lead = aliveEnemies[0];
    const hasBoss = aliveEnemies.some((e) => e.tier === 'boss');
    const stealthBonus = hasStatus(player.statuses, 'stealth') ? 30 : 0;
    const fleeChance = Math.max(
      25,
      Math.min(90, Math.round(52 + (d.agi - lead.agi) * 2.2 + stealthBonus - (hasBoss ? 22 : 0)))
    );
    if (Math.random() * 100 <= fleeChance) {
      audio.step();
      region.monsters = region.monsters.filter((m) => !m.id.endsWith('_pack'));
      aliveEnemies.forEach((m) => {
        if (m.id.endsWith('_pack')) return;
        m.alerted = false;
        const dx = Math.sign(m.x - player.x) || 1;
        const dy = Math.sign(m.y - player.y);
        const nx = m.x + dx;
        const ny = m.y + dy;
        if (
          nx > 1 && nx < region.width - 2 && ny > 1 && ny < region.height - 2 &&
          isTileWalkable(region.tiles[ny][nx]) &&
          !region.monsters.some((o) => o.id !== m.id && o.x === nx && o.y === ny)
        ) {
          m.x = nx;
          m.y = ny;
        }
      });
      pushLog(world, 'Escaped safely from battle!', 'combat');
      return {
        ...battle,
        status: 'fled',
        phase: 'player_turn',
        log: [...newLog, makeBattleLog('Escaped safely from battle!', 'system')].slice(-40),
      };
    } else {
      audio.error();
      addLine(`Escape failed! (${fleeChance}% chance) Enemies blocked your retreat!`, 'enemy');
      pushEvent({
        actorSide: 'player',
        actorId: 'player',
        actorName: player.name,
        label: 'Flee Failed!',
        motion: 'skip',
        vfx: 'flee',
        color: '#fb923c',
        hits: [{ targetId: 'player', statusText: 'Blocked!', color: '#fb923c' }],
      });
    }
  } else if (action.type === 'skill') {
    const skill = action.skill;
    const skillRank = getSkillLevel(player, skill.id);
    const cd = player.cooldowns[skill.id] || 0;
    if (skillRank <= 0) {
      audio.error();
      addLine(`${skill.name} is not unlocked yet. Learn it in the Skill Tree!`, 'system');
      return { ...battle, log: newLog.slice(-40) };
    }
    const eff = getEffectiveSkill(skill, skillRank, player);
    if (cd > 0) {
      audio.error();
      addLine(`${skill.name} is on cooldown (${cd} turn${cd > 1 ? 's' : ''}).`, 'system');
      return { ...battle, log: newLog.slice(-40) };
    }
    if (player.mp < eff.mpCost) {
      audio.error();
      addLine(`Not enough MP for ${skill.name} Lv.${eff.level} (requires ${eff.mpCost} MP).`, 'system');
      return { ...battle, log: newLog.slice(-40) };
    }
    if (player.stamina < eff.staminaCost) {
      audio.error();
      addLine(`Not enough Stamina for ${skill.name} (requires ${eff.staminaCost} STM).`, 'system');
      return { ...battle, log: newLog.slice(-40) };
    }

    player.mp -= eff.mpCost;
    player.stamina -= eff.staminaCost;
    if (skill.cooldown > 0) player.cooldowns[skill.id] = skill.cooldown + 1;

    const { motion, vfx } = mapSkillVfx(skill);
    const skillHits: BattleAnimHit[] = [];

    if (eff.selfStatus) {
      const dur = Math.max(
        eff.selfStatus.turns,
        Math.round(eff.selfStatus.turns * (hasPassive(player, 'alchemist') ? 1.25 : 1))
      );
      applyStatus(player.statuses, eff.selfStatus.type, dur, eff.selfStatus.power);
      const valText = formatStatusValue(eff.selfStatus.type, eff.selfStatus.power);
      addLine(`${player.name} activates ${skill.name} Lv.${eff.level} (${valText}, ${dur}t)!`, 'player');
      skillHits.push({ targetId: 'player', statusText: valText, color: skill.color });
    }

    if (skill.special === 'purify') {
      player.statuses = player.statuses.filter(
        (s) => !['poison', 'burn', 'bleed', 'curse', 'slow', 'armor_break', 'stun', 'freeze'].includes(s.type)
      );
      player.allies.forEach((al) => {
        al.statuses = al.statuses.filter(
          (s) => !['poison', 'burn', 'bleed', 'curse', 'slow', 'armor_break', 'stun', 'freeze'].includes(s.type)
        );
      });
      audio.heal();
      addLine(`${skill.name} cleansed all negative debuffs from your party!`, 'player');
      skillHits.push({ targetId: 'player', statusText: 'Purified!', color: '#f8fafc' });
    }

    if (eff.healAmount) {
      const healVal = eff.healAmount;
      player.hp = Math.min(player.maxHp, player.hp + healVal);
      audio.heal();
      const statNote = eff.scalingStat ? ` [${eff.scalingStat.toUpperCase()}-scaled]` : '';
      addLine(`${skill.name} Lv.${eff.level} restores +${healVal} HP${statNote}.`, 'player');
      skillHits.push({ targetId: 'player', amount: healVal, isHeal: true, color: '#4ade80' });
      player.allies.forEach((al) => {
        const ah = Math.round(healVal * 0.72);
        al.hp = Math.min(al.maxHp, al.hp + ah);
        addLine(`${al.name} also recovers +${ah} HP.`, 'ally');
        skillHits.push({ targetId: al.id, amount: ah, isHeal: true, color: '#4ade80' });
      });
    }

    if (skill.special === 'party_buff') {
      const buffType = eff.selfStatus?.type || 'buff_str';
      const buffPow = eff.selfStatus?.power || 16;
      const buffDur = eff.selfStatus?.turns || 3;
      const valText = formatStatusValue(buffType, buffPow);
      player.allies.forEach((al) => {
        applyStatus(al.statuses, buffType, buffDur, buffPow);
        skillHits.push({ targetId: al.id, statusText: valText, color: skill.color });
      });
      if (player.allies.length > 0) {
        addLine(`Party allies receive ${skill.name}: ${valText} (${buffDur}t)!`, 'ally');
      }
    }

    if (skill.special === 'trap') {
      const trapMult = eff.damageMult || 0.96;
      const mobDef = getEffectiveMobDef(selectedTarget, true);
      const dmg = Math.max(8, Math.round(d.atk * trapMult + eff.statFlatBonus - mobDef * 0.42));
      const res = applyDamageToMob(selectedTarget, dmg);
      const stType = eff.statusApply?.type || 'bleed';
      const stPow = eff.statusApply?.power || 6;
      const stRes = tryApplyMobStatus(selectedTarget, stType, eff.statusApply?.turns || 3, stPow, eff.statusApply?.chance || 0.75);
      const slowRes = stType !== 'slow' ? tryApplyMobStatus(selectedTarget, 'slow', 2, 1, 0.55) : { applied: false };
      const tags = [
        res.shieldBroken ? 'SHIELD BROKEN' : res.shieldAbsorbed > 0 ? `Shield -${res.shieldAbsorbed}` : '',
        stRes.applied ? formatStatusValue(stType, stPow) : '',
        slowRes.applied ? 'Slow' : '',
      ].filter(Boolean).join(' & ');
      audio.hit();
      addLine(`${skill.name} Lv.${eff.level} snares ${selectedTarget.name} for ${dmg} DMG${tags ? ` (${tags})` : ''}!`, 'player');
      skillHits.push({ targetId: selectedTarget.id, amount: dmg, statusText: tags || undefined, color: skill.color });
      processDeaths();
    } else if (skill.special === 'dash_back') {
      const dashMult = eff.damageMult || 0.98;
      const mobDef = getEffectiveMobDef(selectedTarget, true);
      const quickDmg = Math.max(6, Math.round(d.atk * dashMult + eff.statFlatBonus - mobDef * 0.42));
      const res = applyDamageToMob(selectedTarget, quickDmg);
      audio.step();
      const sTag = res.shieldBroken ? 'SHIELD BROKEN!' : res.shieldAbsorbed > 0 ? `Shield -${res.shieldAbsorbed}` : undefined;
      addLine(`${skill.name} Lv.${eff.level} strikes ${selectedTarget.name} for ${quickDmg} damage${sTag ? ` (${sTag})` : ''}!`, 'player');
      skillHits.push({ targetId: selectedTarget.id, amount: quickDmg, statusText: sTag, color: skill.color });
      processDeaths();
    } else if (skill.special === 'summon_skeleton') {
      const skeletons = player.allies.filter((a) => a.kind === 'skeleton');
      if (player.allies.length >= 2) {
        if (skeletons.length > 0) {
          player.allies = player.allies.filter((a) => a.id !== skeletons[0].id);
        } else {
          audio.error();
          addLine('Party is full (max 3 total members including you)! Could not summon Undead Ally.', 'system');
          skillHits.push({ targetId: 'player', statusText: 'Party Full (3/3)', color: '#fb923c' });
          pushEvent({
            actorSide: 'player',
            actorId: 'player',
            actorName: player.name,
            label: skill.name,
            motion: 'cast',
            vfx: 'dark',
            color: skill.color,
            hits: skillHits,
          });
          return {
            ...battle,
            lastTurnEvents: turnEvents,
            turnSeq: (battle.turnSeq || 0) + 1,
            log: newLog.slice(-40),
          };
        }
      }
      const newSkelId = `skel_${Date.now()}`;
      const skelHp = 54 + player.baseLevel * 10 + eff.summonBonus * 2;
      const skelAtk = 11 + Math.round(d.mag * 0.42) + Math.round(eff.summonBonus * 0.65);
      player.allies.push({
        id: newSkelId,
        name: eff.level >= 4 ? 'Ancient Bone Knight' : 'Skeletal Warrior',
        spriteKey: 'ally_skeleton',
        kind: 'skeleton',
        tactic: 'aggressive',
        x: player.x,
        y: player.y,
        hp: skelHp,
        maxHp: skelHp,
        atk: skelAtk,
        def: 6 + Math.floor(player.baseLevel * 0.8) + Math.round(eff.summonBonus * 0.3),
        range: 1,
        turnsRemaining: 8 + Math.floor(eff.level / 2),
        statuses: [],
        skillCooldowns: {},
        hitFlash: 0,
      });
      audio.magic();
      addLine(`Raised a Rank ${eff.level} Undead Ally (HP ${skelHp}, ATK ${skelAtk})!`, 'ally');
      skillHits.push({ targetId: 'player', statusText: 'Undead Raised!', color: '#4ade80' });
    } else if (eff.damageMult || (eff.statusApply && skill.targetType !== 'self') || (skill.targetType === 'self' && eff.statusApply)) {
      const targets = skill.aoeRadius > 0 ? aliveEnemies : [selectedTarget];
      if (skill.damageType === 'physical') audio.slash();
      else audio.magic();

      const isStealth = hasStatus(player.statuses, 'stealth');
      let totalDrained = 0;

      targets.forEach((mob) => {
        const hitRec: BattleAnimHit = { targetId: mob.id, color: skill.color };

        if (eff.damageMult) {
          const isPhys = skill.damageType === 'physical';
          const baseStat = isPhys ? d.atk : d.mag;
          let mult = eff.damageMult;
          if (skill.damageType === 'holy' && mob.isUndead) mult *= 1.45;
          if (skill.special === 'backstab' && isStealth) mult *= 1.45;

          const extraCrit = skill.special === 'backstab' || skill.jobId === 'rogue' || skill.jobId === 'ranger' ? 5 : 0;
          const isCrit = isStealth || Math.random() * 100 < d.critChance + extraCrit;
          const critMult = isCrit ? d.critDamagePct / 100 : 1.0;
          const mobDef = getEffectiveMobDef(mob, !isPhys);

          const rawAttack = baseStat * mult + eff.statFlatBonus;
          const dmg = Math.max(
            5,
            Math.round((rawAttack - mobDef * 0.5) * critMult * (0.93 + Math.random() * 0.14))
          );
          const res = applyDamageToMob(mob, dmg);
          hitRec.amount = dmg;
          hitRec.isCrit = isCrit;
          if (res.shieldBroken) hitRec.statusText = 'SHIELD BROKEN!';
          else if (res.shieldAbsorbed > 0) hitRec.statusText = `Shield -${res.shieldAbsorbed}`;

          if (skill.special === 'drain' && res.hpDmg > 0) totalDrained += Math.round(res.hpDmg * 0.38);
          if (d.lifeStealPct > 0 && res.hpDmg > 0) totalDrained += Math.max(1, Math.round((res.hpDmg * d.lifeStealPct) / 100));
          if (skill.special === 'gold_steal') {
            const stolen = 12 + mob.level * 3 + (eff.level - 1) * 4 + Math.round(d.luk * 0.5);
            player.gold += stolen;
            addLine(`Pilfered +${stolen} Gold from ${mob.name}!`, 'loot');
            hitRec.statusText = hitRec.statusText ? `${hitRec.statusText} · +${stolen}G` : `+${stolen}G`;
          }
          const scaleNote = eff.statFlatBonus > 0 && eff.scalingStat ? ` (+${eff.statFlatBonus} ${eff.scalingStat.toUpperCase()})` : '';
          const shieldLog = res.shieldBroken ? ' [SHIELD BROKEN!]' : res.shieldAbsorbed > 0 ? ' [Boss Shield]' : '';
          addLine(
            `${skill.name} Lv.${eff.level} hits ${mob.name}${isCrit ? ' (CRIT!)' : ''} for ${dmg} DMG${scaleNote}${shieldLog}!`,
            'player'
          );
        }

        if (eff.statusApply && mob.hp > 0) {
          const res = tryApplyMobStatus(
            mob,
            eff.statusApply.type,
            eff.statusApply.turns,
            eff.statusApply.power,
            eff.statusApply.chance
          );
          if (res.applied) {
            const valText = formatStatusValue(eff.statusApply.type, eff.statusApply.power);
            addLine(`${mob.name} afflicted with ${valText} (${eff.statusApply.turns}t)!`, 'player');
            hitRec.statusText = hitRec.statusText ? `${hitRec.statusText} · ${valText}` : valText;
          } else if (res.reason === 'immune') {
            addLine(`${mob.name} resisted consecutive crowd control!`, 'system');
            if (!hitRec.statusText) hitRec.statusText = 'CC Immune';
          } else if (!eff.damageMult) {
            addLine(`${mob.name} resisted ${STATUS_LABELS[eff.statusApply.type].name}.`, 'system');
            hitRec.statusText = 'Resisted';
          }
        }

        skillHits.push(hitRec);
      });

      if (totalDrained > 0) {
        player.hp = Math.min(player.maxHp, player.hp + totalDrained);
        addLine(`Siphoned +${totalDrained} HP!`, 'player');
        skillHits.push({ targetId: 'player', amount: totalDrained, isHeal: true, color: '#c084fc' });
      }
      if (isStealth && targets.length > 0 && eff.damageMult) {
        player.statuses = player.statuses.filter((s) => s.type !== 'stealth');
      }
      gainWeaponMastery(player, world, d.weaponType, 8);
      processDeaths();
    }

    pushEvent({
      actorSide: 'player',
      actorId: 'player',
      actorName: player.name,
      label: `${skill.name} Lv.${eff.level}`,
      motion,
      vfx,
      color: skill.color,
      isAoe: skill.aoeRadius > 0 && !!eff.damageMult,
      hits: skillHits,
    });
  } else if (action.type === 'item') {
    const tpl = ITEM_TEMPLATES[action.templateId];
    if (!tpl || countItem(player, action.templateId) <= 0) {
      audio.error();
      addLine('Item unavailable!', 'system');
      return { ...battle, log: newLog.slice(-40) };
    }

    if (tpl.utilityAction === 'smoke_bomb') {
      removeItemByTemplate(player, action.templateId, 1);
      audio.magic();
      region.monsters = region.monsters.filter((m) => !m.id.endsWith('_pack'));
      aliveEnemies.forEach((m) => { m.alerted = false; });
      pushLog(world, 'Threw a Smoke Bomb and escaped cleanly from battle!', 'combat');
      return {
        ...battle,
        status: 'fled',
        phase: 'player_turn',
        log: [...newLog, makeBattleLog('Smoke Bomb detonated! Guaranteed 100% safe escape!', 'system')].slice(-40),
      };
    }

    if (tpl.throwable) {
      removeItemByTemplate(player, action.templateId, 1);
      audio.magic();
      const targets = tpl.throwable.aoeRadius > 0 ? aliveEnemies : [selectedTarget];
      const baseDmg = Math.round(tpl.throwable.damage * (hasPassive(player, 'alchemist') ? 1.2 : 1));
      const itemHits: BattleAnimHit[] = [];
      targets.forEach((m) => {
        const res = applyDamageToMob(m, baseDmg);
        const stRes = tryApplyMobStatus(m, tpl.throwable!.status, 3, 7, 0.75);
        const stVal = stRes.applied ? formatStatusValue(tpl.throwable!.status, 7) : '';
        const shVal = res.shieldBroken ? 'SHIELD BROKEN' : res.shieldAbsorbed > 0 ? `Shield -${res.shieldAbsorbed}` : '';
        const combined = [shVal, stVal].filter(Boolean).join(' · ');
        addLine(`${tpl.name} blasts ${m.name} (-${baseDmg} DMG${combined ? ` · ${combined}` : ''})!`, 'player');
        itemHits.push({ targetId: m.id, amount: baseDmg, statusText: combined || undefined });
      });
      pushEvent({
        actorSide: 'player',
        actorId: 'player',
        actorName: player.name,
        label: tpl.name,
        motion: 'ranged',
        vfx: tpl.throwable.damageType === 'fire' ? 'fire' : 'poison',
        color: tpl.throwable.damageType === 'fire' ? '#f97316' : '#4ade80',
        isAoe: tpl.throwable.aoeRadius > 0,
        hits: itemHits,
      });
      processDeaths();
    } else {
      const prevHp = player.hp;
      const ok = useConsumableItem(player, world, action.templateId);
      if (ok) {
        const gainedHp = Math.max(0, Math.round(player.hp - prevHp));
        const buffNote = tpl.applyBuff ? ` (${formatStatusValue(tpl.applyBuff.type, tpl.applyBuff.power)})` : '';
        addLine(`${player.name} used ${tpl.name}${buffNote}.`, 'player');
        pushEvent({
          actorSide: 'player',
          actorId: 'player',
          actorName: player.name,
          label: tpl.name,
          motion: 'heal',
          vfx: 'heal',
          color: '#34d399',
          hits: [{ targetId: 'player', amount: gainedHp || undefined, isHeal: gainedHp > 0, statusText: gainedHp > 0 ? undefined : (buffNote || tpl.name), color: '#34d399' }],
        });
      } else {
        return { ...battle, log: newLog.slice(-40) };
      }
    }
  }

  if (aliveEnemies.length === 0) {
    audio.levelUp();
    return {
      ...battle,
      isGuarding: false,
      phase: 'player_turn',
      pendingPlayerWasHardCC: false,
      status: 'victory',
      victorySummary: totalVictory,
      lastTurnEvents: turnEvents,
      turnSeq: (battle.turnSeq || 0) + 1,
      log: [...newLog, makeBattleLog('VICTORY! All enemies have been vanquished!', 'loot')].slice(-40),
    };
  }

  const nextSelected = aliveEnemies.some((e) => e.id === selectedTarget.id)
    ? selectedTarget.id
    : aliveEnemies[0].id;

  // Per-Turn Speed System: Base 10 SPD (+1 SPD per 10 AGI) fills Swift Gauge toward 100 for an immediate bonus Swift Turn!
  let nextSwiftGauge = (battle.swiftGauge || 0) + d.speed;
  if (!playerWasHardCC && nextSwiftGauge >= 100) {
    nextSwiftGauge -= 100;
    addLine(
      `SWIFT TURN! Your Speed (${d.speed} SPD) grants an immediate bonus action before enemies respond!`,
      'player'
    );
    return {
      ...battle,
      selectedEnemyId: nextSelected,
      isGuarding,
      phase: 'player_turn',
      pendingPlayerWasHardCC: false,
      pendingEnemyQueue: undefined,
      pendingAllyDefensiveCover: undefined,
      swiftGauge: nextSwiftGauge,
      victorySummary: totalVictory,
      lastTurnEvents: turnEvents,
      turnSeq: (battle.turnSeq || 0) + 1,
      log: newLog.slice(-40),
    };
  }

  return {
    ...battle,
    selectedEnemyId: nextSelected,
    isGuarding,
    phase: 'enemy_pending',
    pendingPlayerWasHardCC: playerWasHardCC,
    pendingEnemyQueue: undefined,
    pendingAllyDefensiveCover: undefined,
    swiftGauge: nextSwiftGauge,
    victorySummary: totalVictory,
    lastTurnEvents: turnEvents,
    turnSeq: (battle.turnSeq || 0) + 1,
    log: newLog.slice(-40),
  };
}

export function executeBattleEnemyPhase(
  player: PlayerState,
  world: WorldState,
  battle: BattleEncounter
): BattleEncounter {
  if (battle.status !== 'active' || battle.phase !== 'enemy_pending') return battle;

  const region = world.regions[battle.regionId];
  const newLog = [...battle.log];
  const turnEvents: BattleAnimEvent[] = [];
  let evtIdx = 1;
  const pushEvent = (evt: Omit<BattleAnimEvent, 'id'>) => {
    turnEvents.push({ ...evt, id: `bevt_${Date.now().toString(36)}_${evtIdx++}` });
  };
  const addLine = (text: string, tone: BattleLogLine['tone']) => {
    newLog.push(makeBattleLog(text, tone));
  };

  let aliveEnemies = battle.enemies.filter((e) => e.hp > 0);
  if (aliveEnemies.length === 0) {
    return { ...battle, status: 'victory', phase: 'player_turn', log: newLog.slice(-40) };
  }

  const selectedTarget =
    aliveEnemies.find((e) => e.id === battle.selectedEnemyId) || aliveEnemies[0];

  const totalVictory = {
    exp: battle.victorySummary?.exp || 0,
    jobExp: battle.victorySummary?.jobExp || 0,
    gold: battle.victorySummary?.gold || 0,
    drops: [...(battle.victorySummary?.drops || [])],
  };

  const processDeaths = () => {
    battle.enemies.forEach((mob) => {
      if (mob.hp <= 0 && region.monsters.some((rm) => rm.id === mob.id)) {
        const reward = handleMonsterDeath(player, world, region, mob);
        totalVictory.exp += reward.exp;
        totalVictory.jobExp += reward.jobExp;
        totalVictory.gold += reward.gold;
        totalVictory.drops.push(...reward.drops);
        addLine(`${mob.name} defeated! (+${reward.exp} EXP, +${reward.gold}G)`, 'loot');
        if (reward.drops.length > 0) {
          addLine(`Loot dropped: ${reward.drops.join(', ')}`, 'loot');
        }
      }
    });
    aliveEnemies = battle.enemies.filter((e) => e.hp > 0);
  };

  const isGuarding = !!battle.isGuarding;
  const playerWasHardCC = !!battle.pendingPlayerWasHardCC;
  const isFirstEnemyPhaseStep = battle.pendingEnemyQueue === undefined;

  // === 2. ALLY / PARTY PHASE (runs once at the start of the enemy phase) ===
  let allyDefensiveCover = !!battle.pendingAllyDefensiveCover;
  let enemyQueue: string[];

  if (isFirstEnemyPhaseStep) {
    allyDefensiveCover = false;
    player.allies = player.allies.filter((a) => {
      if (a.turnsRemaining !== undefined) {
        a.turnsRemaining -= 1;
        if (a.turnsRemaining <= 0) {
          addLine(`${a.name} crumbled back into ash.`, 'ally');
          return false;
        }
      }
      return a.hp > 0;
    });

    for (const ally of player.allies) {
      if (aliveEnemies.length === 0) break;
      const tactic = ally.tactic || 'aggressive';

      // Tick ally cooldowns & statuses
      if (!ally.skillCooldowns) ally.skillCooldowns = {};
      Object.keys(ally.skillCooldowns).forEach((k) => {
        ally.skillCooldowns![k] = Math.max(0, (ally.skillCooldowns![k] || 0) - 1);
        if (ally.skillCooldowns![k] <= 0) delete ally.skillCooldowns![k];
      });
      ally.statuses.forEach((st) => {
        st.turns -= 1;
      });
      ally.statuses = ally.statuses.filter((st) => st.turns > 0);

      if (tactic === 'defensive') {
        allyDefensiveCover = true;
      }

      const allyAtkPct = getStatusPower(ally.statuses, 'buff_str') + getStatusPower(ally.statuses, 'rage');
      const allyAtk = Math.round(ally.atk * (1 + allyAtkPct / 100));
      const tacticMult = tactic === 'aggressive' ? 1.08 : tactic === 'defensive' ? 0.85 : 0.94;

      // Party Job Skill AI: Party members with a Job can cast their own Job Skills!
      let usedJobSkill = false;
      if (ally.jobId && JOBS[ally.jobId]) {
        const maxTreeTier = player.baseLevel >= 22 ? 4 : player.baseLevel >= 12 ? 3 : 2;
        const jobSkills = JOBS[ally.jobId].skills.filter(
          (s) =>
            s.special !== 'summon_skeleton' &&
            s.special !== 'trap' &&
            s.special !== 'dash_back' &&
            s.treeTier <= maxTreeTier &&
            !(ally.skillCooldowns?.[s.id] && ally.skillCooldowns[s.id] > 0)
        );

        if (jobSkills.length > 0) {
          // Find most injured party member (player or any alive ally)
          const partyMembers: { id: string; name: string; hp: number; maxHp: number; isPlayer: boolean; ref?: AllyEntity }[] = [
            { id: 'player', name: player.name, hp: player.hp, maxHp: player.maxHp, isPlayer: true },
            ...player.allies
              .filter((a) => a.hp > 0)
              .map((a) => ({ id: a.id, name: a.name, hp: a.hp, maxHp: a.maxHp, isPlayer: false, ref: a })),
          ];
          partyMembers.sort((a, b) => a.hp / Math.max(1, a.maxHp) - b.hp / Math.max(1, b.maxHp));
          const lowestMember = partyMembers[0];
          const lowestHpRatio = lowestMember ? lowestMember.hp / Math.max(1, lowestMember.maxHp) : 1;

          const healSkills = jobSkills.filter((s) => (s.healAmount || 0) > 0 || s.special === 'purify');
          const buffSkills = jobSkills.filter(
            (s) =>
              s.special === 'party_buff' ||
              (s.selfStatus && !s.damageMult && s.selfStatus.type !== 'stealth')
          );
          const aoeDamageSkills = jobSkills.filter((s) => (s.damageMult || 0) > 0 && s.aoeRadius > 0);
          const singleDamageSkills = jobSkills.filter((s) => (s.damageMult || 0) > 0 && s.aoeRadius === 0);
          const debuffSkills = jobSkills.filter((s) => !s.damageMult && s.statusApply && s.targetType !== 'self');

          let chosenSkill: SkillDef | undefined;

          // 1) Emergency / Support Healing priority
          if (healSkills.length > 0 && lowestHpRatio < (tactic === 'support' || ally.jobId === 'cleric' ? 0.82 : 0.6)) {
            chosenSkill = healSkills[healSkills.length - 1];
          }
          // 2) Tactic-driven Buff / Shield / Defensive utility
          else if (
            buffSkills.length > 0 &&
            ((tactic === 'defensive' && Math.random() < 0.65) ||
              (tactic === 'support' && Math.random() < 0.6) ||
              (tactic === 'aggressive' && Math.random() < 0.25))
          ) {
            chosenSkill = buffSkills[Math.floor(Math.random() * buffSkills.length)];
          }
          // 3) Offensive or Debuff Job Skill (~72% chance when off cooldown)
          else if (Math.random() < 0.75) {
            if (aliveEnemies.length >= 2 && aoeDamageSkills.length > 0 && Math.random() < 0.72) {
              chosenSkill = aoeDamageSkills[Math.floor(Math.random() * aoeDamageSkills.length)];
            } else if (singleDamageSkills.length > 0) {
              chosenSkill = singleDamageSkills[Math.floor(Math.random() * singleDamageSkills.length)];
            } else if (aoeDamageSkills.length > 0) {
              chosenSkill = aoeDamageSkills[Math.floor(Math.random() * aoeDamageSkills.length)];
            } else if (debuffSkills.length > 0) {
              chosenSkill = debuffSkills[Math.floor(Math.random() * debuffSkills.length)];
            }
          }

          if (chosenSkill) {
            usedJobSkill = true;
            ally.skillCooldowns[chosenSkill.id] = Math.max(2, chosenSkill.cooldown + 1);
            const { motion, vfx } = mapSkillVfx(chosenSkill);
            const skillHits: BattleAnimHit[] = [];

            // A) Ally Healing / Purify Skill
            if ((chosenSkill.healAmount || 0) > 0 || chosenSkill.special === 'purify') {
              const healVal = Math.max(
                14,
                Math.round((chosenSkill.healAmount || 20) + ally.atk * 0.45 + player.baseLevel * 2)
              );
              const target = lowestMember || { id: 'player', name: player.name, isPlayer: true };
              if (target.isPlayer) {
                player.hp = Math.min(player.maxHp, player.hp + healVal);
                if (chosenSkill.special === 'purify') {
                  player.statuses = player.statuses.filter(
                    (s) => !['poison', 'burn', 'bleed', 'slow', 'curse', 'armor_break'].includes(s.type)
                  );
                }
              } else if (target.ref) {
                target.ref.hp = Math.min(target.ref.maxHp, target.ref.hp + healVal);
              }
              audio.heal();
              addLine(
                `${ally.name} casts ${chosenSkill.name} on ${target.isPlayer ? 'you' : target.name} (+${healVal} HP)!`,
                'ally'
              );
              skillHits.push({
                targetId: target.id,
                amount: healVal,
                isHeal: true,
                statusText: chosenSkill.special === 'purify' ? 'Purified!' : undefined,
                color: '#4ade80',
              });
              pushEvent({
                actorSide: 'ally',
                actorId: ally.id,
                actorName: ally.name,
                label: chosenSkill.name,
                motion: 'heal',
                vfx: 'heal',
                color: chosenSkill.color,
                hits: skillHits,
              });
            }
            // B) Ally Party Buff / Self Shield / Buff Skill (non-damaging)
            else if (chosenSkill.special === 'party_buff' || (chosenSkill.selfStatus && !chosenSkill.damageMult)) {
              const stSpec = chosenSkill.selfStatus || { type: 'buff_str' as StatusEffectType, turns: 3, power: 15 };
              const dur = Math.max(2, stSpec.turns);
              const pow = stSpec.type === 'shield' ? Math.max(stSpec.power, Math.round(ally.maxHp * 0.3)) : stSpec.power;
              const valText = formatStatusValue(stSpec.type, pow);

              if (chosenSkill.special === 'party_buff' || stSpec.type === 'shield' || stSpec.type === 'buff_def' || stSpec.type === 'buff_str' || stSpec.type === 'buff_agi') {
                applyStatus(player.statuses, stSpec.type, dur, pow);
                skillHits.push({ targetId: 'player', statusText: valText, color: chosenSkill.color });
                player.allies.forEach((al) => {
                  if (al.hp > 0) {
                    applyStatus(al.statuses, stSpec.type, dur, pow);
                    skillHits.push({ targetId: al.id, statusText: valText, color: chosenSkill.color });
                  }
                });
                audio.magic();
                addLine(`${ally.name} casts ${chosenSkill.name}! Party gains ${valText} (${dur}t).`, 'ally');
              } else {
                applyStatus(ally.statuses, stSpec.type, dur, pow);
                skillHits.push({ targetId: ally.id, statusText: valText, color: chosenSkill.color });
                audio.magic();
                addLine(`${ally.name} activates ${chosenSkill.name} (${valText}, ${dur}t)!`, 'ally');
              }

              pushEvent({
                actorSide: 'ally',
                actorId: ally.id,
                actorName: ally.name,
                label: chosenSkill.name,
                motion: 'cast',
                vfx: stSpec.type === 'shield' ? 'shield' : 'buff',
                color: chosenSkill.color,
                isAoe: skillHits.length > 1,
                hits: skillHits,
              });
            }
            // C) Ally Offensive / AoE / Debuff Job Skill
            else {
              const primaryTgt = aliveEnemies.find((e) => e.id === selectedTarget.id) || aliveEnemies[0];
              const targets = chosenSkill.aoeRadius > 0 ? aliveEnemies : [primaryTgt];
              if (chosenSkill.damageType === 'physical') audio.slash();
              else audio.magic();

              if (chosenSkill.selfStatus) {
                const dur = Math.max(2, chosenSkill.selfStatus.turns);
                applyStatus(ally.statuses, chosenSkill.selfStatus.type, dur, chosenSkill.selfStatus.power);
              }

              let totalAllyDrain = 0;
              targets.forEach((mob) => {
                const hitRec: BattleAnimHit = { targetId: mob.id, color: chosenSkill!.color };
                if (chosenSkill!.damageMult) {
                  let mult = chosenSkill!.damageMult * tacticMult * 0.92;
                  if (chosenSkill!.damageType === 'holy' && mob.isUndead) mult *= 1.35;
                  const tgtDef = getEffectiveMobDef(mob, chosenSkill!.damageType === 'physical');
                  const defFactor = chosenSkill!.damageType === 'physical' ? 0.45 : 0.25;
                  let dmg = Math.max(5, Math.round(allyAtk * mult - tgtDef * defFactor + (Math.random() * 5 - 2)));
                  const isCrit = Math.random() < 0.14;
                  if (isCrit) dmg = Math.round(dmg * 1.45);
                  const res = applyDamageToMob(mob, dmg);
                  hitRec.amount = dmg;
                  hitRec.isCrit = isCrit;
                  if (res.shieldBroken) hitRec.statusText = 'SHIELD BROKEN!';
                  else if (res.shieldAbsorbed > 0) hitRec.statusText = `Shield -${res.shieldAbsorbed}`;

                  if (chosenSkill!.special === 'drain') {
                    totalAllyDrain += Math.max(4, Math.round(dmg * 0.35));
                  }
                  const shNote = res.shieldBroken ? ' · SHIELD BROKEN!' : res.shieldAbsorbed > 0 ? ` · Shield -${res.shieldAbsorbed}` : '';
                  addLine(
                    `${ally.name} casts ${chosenSkill!.name} on ${mob.name} (-${dmg} DMG${isCrit ? ' CRIT!' : ''}${shNote})!`,
                    'ally'
                  );
                }

                if (chosenSkill!.statusApply && mob.hp > 0) {
                  const resSt = tryApplyMobStatus(
                    mob,
                    chosenSkill!.statusApply.type,
                    chosenSkill!.statusApply.turns,
                    chosenSkill!.statusApply.power,
                    chosenSkill!.statusApply.chance
                  );
                  if (resSt.applied) {
                    const stTxt = formatStatusValue(chosenSkill!.statusApply.type, chosenSkill!.statusApply.power);
                    hitRec.statusText = hitRec.statusText ? `${hitRec.statusText} · ${stTxt}` : stTxt;
                    addLine(`${mob.name} afflicted with ${stTxt}!`, 'ally');
                  }
                }
                skillHits.push(hitRec);
              });

              if (totalAllyDrain > 0) {
                ally.hp = Math.min(ally.maxHp, ally.hp + totalAllyDrain);
                skillHits.push({ targetId: ally.id, amount: totalAllyDrain, isHeal: true, color: '#4ade80' });
              }

              pushEvent({
                actorSide: 'ally',
                actorId: ally.id,
                actorName: ally.name,
                label: chosenSkill.name,
                motion,
                vfx,
                color: chosenSkill.color,
                isAoe: chosenSkill.aoeRadius > 0 && targets.length > 1,
                hits: skillHits,
              });
              processDeaths();
            }
          }
        }
      }

      if (usedJobSkill) continue;

      // Fallback basic Support heal if non-job ally or heal skill on cooldown
      if ((ally.jobId === 'cleric' || tactic === 'support') && player.hp < player.maxHp * 0.65) {
        const heal = (ally.jobId === 'cleric' ? 22 : 13) + player.baseLevel * 2;
        player.hp = Math.min(player.maxHp, player.hp + heal);
        audio.heal();
        addLine(`${ally.name} mends your wounds for +${heal} HP!`, 'ally');
        pushEvent({
          actorSide: 'ally',
          actorId: ally.id,
          actorName: ally.name,
          label: 'Party Mend',
          motion: 'heal',
          vfx: 'heal',
          color: '#fde047',
          hits: [{ targetId: 'player', amount: heal, isHeal: true, color: '#4ade80' }],
        });
        if (ally.jobId === 'cleric') continue;
      }

      const tgt = aliveEnemies.find((e) => e.id === selectedTarget.id) || aliveEnemies[0];
      const tgtDef = getEffectiveMobDef(tgt, false);
      const mult = tactic === 'aggressive' ? 1.1 : tactic === 'defensive' ? 0.78 : 0.88;
      const dmg = Math.max(4, Math.round(allyAtk * mult - tgtDef * 0.48 + (Math.random() * 5 - 2)));
      const res = applyDamageToMob(tgt, dmg);
      const shNote = res.shieldBroken ? 'SHIELD BROKEN!' : res.shieldAbsorbed > 0 ? `Shield -${res.shieldAbsorbed}` : undefined;
      addLine(
        `${ally.name} [${tactic === 'aggressive' ? 'Aggressive' : tactic === 'defensive' ? 'Defensive' : 'Support'}] strikes ${tgt.name} (-${dmg} DMG${shNote ? ` · ${shNote}` : ''})!`,
        'ally'
      );
      pushEvent({
        actorSide: 'ally',
        actorId: ally.id,
        actorName: ally.name,
        label: ally.range > 1 ? 'Ally Volley' : 'Ally Strike',
        motion: ally.range > 1 ? 'ranged' : 'lunge',
        vfx: ally.range > 1 ? 'arrow' : 'slash',
        color: '#38bdf8',
        hits: [{ targetId: tgt.id, amount: dmg, statusText: shNote }],
      });
      processDeaths();
    }

    if (aliveEnemies.length === 0) {
      audio.levelUp();
      return {
        ...battle,
        isGuarding: false,
        phase: 'player_turn',
        pendingPlayerWasHardCC: false,
        pendingEnemyQueue: undefined,
        pendingAllyDefensiveCover: undefined,
        status: 'victory',
        victorySummary: totalVictory,
        lastTurnEvents: turnEvents,
        turnSeq: (battle.turnSeq || 0) + 1,
        log: [...newLog, makeBattleLog('VICTORY! Your party defeated all enemies!', 'loot')].slice(-40),
      };
    }

    enemyQueue = aliveEnemies.map((e) => e.id);

    // If allies performed actions, let ally animations resolve first before Enemy #1 strikes 1s later
    if (turnEvents.length > 0) {
      return {
        ...battle,
        phase: 'enemy_pending',
        pendingEnemyQueue: enemyQueue,
        pendingAllyDefensiveCover: allyDefensiveCover,
        victorySummary: totalVictory,
        lastTurnEvents: turnEvents,
        turnSeq: (battle.turnSeq || 0) + 1,
        log: newLog.slice(-40),
      };
    }
  } else {
    enemyQueue = [...(battle.pendingEnemyQueue || [])];
  }

  // Re-evaluate player derived stats after player's own buff skills this turn!
  const liveD = getDerivedStats(player);

  // === 3. ENEMY TURN PHASE (1 ENEMY PER 1-SECOND STEP SO DAMAGE RESOLVES SEQUENTIALLY) ===
  const playerStealthed = hasStatus(player.statuses, 'stealth');
  let actingMob: MonsterEntity | undefined;
  while (enemyQueue.length > 0 && !actingMob) {
    const nextId = enemyQueue.shift()!;
    const found = battle.enemies.find((e) => e.id === nextId && e.hp > 0);
    if (found) actingMob = found;
  }

  for (const mob of actingMob ? [actingMob] : []) {
    if (mob.hp <= 0) continue;

    let dotTotal = 0;
    const dotNames: string[] = [];
    mob.statuses.forEach((st) => {
      if (st.type === 'burn' || st.type === 'poison' || st.type === 'bleed') {
        const cap = mob.tier === 'boss' ? Math.max(5, Math.round(mob.maxHp * 0.08)) : Math.max(6, Math.round(mob.maxHp * 0.14));
        const tickDmg = Math.min(st.power, cap);
        mob.hp = Math.max(0, mob.hp - tickDmg);
        dotTotal += tickDmg;
        dotNames.push(STATUS_LABELS[st.type].name);
        addLine(`${mob.name} suffers -${tickDmg} HP from ${STATUS_LABELS[st.type].name}.`, 'player');
      }
      st.turns -= 1;
    });
    if (dotTotal > 0) {
      pushEvent({
        actorSide: 'enemy',
        actorId: mob.id,
        actorName: mob.name,
        label: dotNames.join('/'),
        motion: 'dot',
        vfx: 'poison',
        color: '#fb923c',
        hits: [{ targetId: mob.id, amount: dotTotal, statusText: dotNames[0], color: '#fb923c' }],
      });
    }

    const isStunned = hasStatus(mob.statuses, 'freeze') || hasStatus(mob.statuses, 'stun');
    const isSlowed = hasStatus(mob.statuses, 'slow');
    mob.statuses = mob.statuses.filter((s) => s.turns > 0);

    if (mob.hp <= 0) {
      processDeaths();
      continue;
    }
    if (isStunned) {
      addLine(`${mob.name} is immobilized (Frozen/Stunned)!`, 'system');
      pushEvent({
        actorSide: 'enemy',
        actorId: mob.id,
        actorName: mob.name,
        label: 'Stunned!',
        motion: 'skip',
        vfx: 'ice',
        color: '#38bdf8',
        hits: [{ targetId: mob.id, statusText: 'Frozen/Stunned', color: '#38bdf8' }],
      });
      continue;
    }
    if (isSlowed && Math.random() < 0.28) {
      addLine(`${mob.name} staggers from Slow and misses its turn!`, 'system');
      pushEvent({
        actorSide: 'enemy',
        actorId: mob.id,
        actorName: mob.name,
        label: 'Slowed',
        motion: 'skip',
        vfx: 'impact',
        color: '#94a3b8',
        hits: [{ targetId: mob.id, statusText: 'Slowed', color: '#94a3b8' }],
      });
      continue;
    }

    const tpl = MONSTER_TEMPLATES[mob.templateId];
    const mobSkill = pickMonsterTacticalSkill(mob, battle.round);

    if (mobSkill && mobSkill.selfBuff && mobSkill.damageMult === 0) {
      applyStatus(mob.statuses, mobSkill.selfBuff.type, mobSkill.selfBuff.turns, mobSkill.selfBuff.power);
      const valText = formatStatusValue(mobSkill.selfBuff.type, mobSkill.selfBuff.power);
      addLine(`${mob.name} uses ${mobSkill.name}! (${valText}, ${mobSkill.selfBuff.turns}t)`, 'enemy');
      pushEvent({
        actorSide: 'enemy',
        actorId: mob.id,
        actorName: mob.name,
        label: mobSkill.name,
        motion: 'cast',
        vfx: 'buff',
        color: mobSkill.color,
        hits: [{ targetId: mob.id, statusText: valText, color: mobSkill.color }],
      });
      continue;
    }

    const mobAtkBuffPct = getStatusPower(mob.statuses, 'buff_str');
    const mobCursePct = getStatusPower(mob.statuses, 'curse');
    const baseMobOff = mob.ai === 'caster' ? mob.mag : mob.atk;
    const rawOff =
      baseMobOff *
      (1 + mobAtkBuffPct / 100) *
      Math.max(0.55, 1 - mobCursePct / 100) *
      (isSlowed ? 0.85 : 1.0) *
      (mobSkill ? mobSkill.damageMult : 1.0);

    const isSignature = !!mobSkill && (mob.tier === 'boss' || mob.tier === 'elite');
    const actionLabel = mobSkill
      ? mobSkill.name
      : mob.ai === 'caster'
        ? 'Enemy Spell'
        : mob.tier === 'boss'
          ? 'Boss Strike'
          : 'Enemy Strike';
    const mobMotion: BattleAnimEvent['motion'] = mobSkill
      ? mobSkill.motion
      : mob.ai === 'caster'
        ? 'cast'
        : mob.ai === 'ranged'
          ? 'ranged'
          : 'lunge';
    const mobVfx: BattleVfxType = mobSkill
      ? mobSkill.vfx
      : mob.ai === 'caster'
        ? 'dark'
        : mob.ai === 'ranged'
          ? 'arrow'
          : mob.tier === 'boss'
            ? 'impact'
            : 'slash';
    const mobColor = mobSkill
      ? mobSkill.color
      : mob.ai === 'caster'
        ? '#c084fc'
        : mob.tier === 'boss'
          ? '#ef4444'
          : '#fb7185';

    const aliveAllies = player.allies.filter((a) => a.hp > 0);
    const isEnemyAoe = !!mobSkill?.isAoe && aliveAllies.length > 0;

    // Random targeting across all alive party members (Player + Allies) when not taunted & not AoE
    let chosenAllyTarget: AllyEntity | null = null;
    if (!isEnemyAoe && !hasStatus(mob.statuses, 'taunt') && aliveAllies.length > 0) {
      const pool: { ally: AllyEntity | null; weight: number }[] = [];
      if (!playerStealthed) {
        pool.push({ ally: null, weight: 1.0 });
      }
      aliveAllies.forEach((al) => {
        pool.push({ ally: al, weight: al.tactic === 'defensive' ? 1.35 : 1.0 });
      });
      const totalWeight = pool.reduce((s, p) => s + p.weight, 0);
      let roll = Math.random() * totalWeight;
      for (const entry of pool) {
        roll -= entry.weight;
        if (roll <= 0) {
          chosenAllyTarget = entry.ally;
          break;
        }
      }
    }

    const applyAllyIncomingHit = (al: AllyEntity, dmgScale = 1.0): BattleAnimHit => {
      const alDefBuff = getStatusPower(al.statuses, 'buff_def');
      const alEffDef = Math.round(al.def * (1 + alDefBuff / 100));
      const alMult = (al.tactic === 'defensive' ? 0.8 : 1.0) * dmgScale;
      let dmg = Math.max(2, Math.round((rawOff - alEffDef * 0.5) * alMult + (Math.random() * 3 - 1)));
      let blockedAll = false;
      const alShield = al.statuses.find((s) => s.type === 'shield');
      if (alShield && alShield.power > 0) {
        const absorbed = Math.min(alShield.power, dmg);
        alShield.power -= absorbed;
        dmg -= absorbed;
        if (dmg <= 0) blockedAll = true;
        if (alShield.power <= 0) {
          al.statuses = al.statuses.filter((s) => s.type !== 'shield');
        }
      }
      if (dmg > 0) {
        al.hp = Math.max(0, al.hp - dmg);
        addLine(`${mob.name} uses ${actionLabel} on ${al.name} for ${dmg} damage!`, 'enemy');
        if (al.hp <= 0) {
          addLine(`${al.name} fell in battle!`, 'enemy');
        }
      } else {
        addLine(`${al.name}'s Shield absorbed ${mob.name}'s ${actionLabel}!`, 'ally');
      }
      return {
        targetId: al.id,
        amount: dmg > 0 ? dmg : undefined,
        isBlock: blockedAll,
        statusText: blockedAll ? 'BLOCKED!' : undefined,
        color: blockedAll ? '#60a5fa' : '#f87171',
      };
    };

    if (chosenAllyTarget) {
      const al = chosenAllyTarget;
      audio.hit();
      const alHit = applyAllyIncomingHit(al, 1.0);
      const evtHits: BattleAnimHit[] = [alHit];
      if (mobSkill?.lifestealPct && (alHit.amount || 0) > 0) {
        const mHeal = Math.max(3, Math.round(((alHit.amount || 0) * mobSkill.lifestealPct) / 100));
        mob.hp = Math.min(mob.maxHp, mob.hp + mHeal);
        addLine(`${mob.name} leeched +${mHeal} HP!`, 'enemy');
        evtHits.push({ targetId: mob.id, amount: mHeal, isHeal: true, color: '#c084fc' });
      }
      pushEvent({
        actorSide: 'enemy',
        actorId: mob.id,
        actorName: mob.name,
        label: actionLabel,
        motion: mobMotion,
        vfx: mobVfx,
        color: mobColor,
        hits: evtHits,
      });
    } else if (!playerStealthed) {
      if (!isSignature && Math.random() * 100 < liveD.dodgeChance) {
        addLine(`You DODGED ${mob.name}'s ${actionLabel}!`, 'player');
        pushEvent({
          actorSide: 'enemy',
          actorId: mob.id,
          actorName: mob.name,
          label: 'Missed!',
          motion: mobMotion,
          vfx: mobVfx,
          color: mobColor,
          hits: [{ targetId: 'player', isMiss: true, statusText: 'DODGE!', color: '#4ade80' }],
        });
        continue;
      }

      const shieldSt = player.statuses.find((s) => s.type === 'shield');
      const hasActiveShield = !!(shieldSt && shieldSt.power > 0);

      const basePierceChance =
        mob.tier === 'boss' ? 0.48 : mob.tier === 'elite' ? 0.38 : 0.10;
      const archetypePierceBonus =
        mob.tier === 'normal'
          ? (mobSkill ? 0.05 : 0) +
            (mob.ai === 'ranged' || mob.ai === 'caster' || tpl?.isUndead ? 0.03 : 0)
          : (mobSkill ? 0.12 : 0) +
            (mob.ai === 'ranged' || mob.ai === 'caster' || tpl?.isUndead ? 0.06 : 0);
      const isArmorPierce =
        (liveD.def > 0 || hasActiveShield) &&
        Math.random() < Math.min(0.75, basePierceChance + archetypePierceBonus);

      let piercePct = 0;
      let pierceFlat = 0;
      let totalDefIgnored = 0;
      let effectiveDef = liveD.def;
      if (isArmorPierce) {
        piercePct = mob.tier === 'boss' ? 45 : mob.tier === 'elite' ? 35 : 25;
        pierceFlat = mob.tier === 'boss' ? 7 : mob.tier === 'elite' ? 5 : 3;
        totalDefIgnored = Math.min(liveD.def, Math.round(liveD.def * (piercePct / 100)) + pierceFlat);
        effectiveDef = Math.max(0, liveD.def - totalDefIgnored);
      }

      let dmg = Math.max(3, Math.round(rawOff - effectiveDef * 0.46 + (Math.random() * 4 - 2)));
      if (isGuarding) dmg = Math.max(2, Math.round(dmg * 0.65));
      if (allyDefensiveCover) dmg = Math.max(2, Math.round(dmg * 0.88));
      if (hasPassive(player, 'knight') && mob.ai !== 'caster') {
        dmg = Math.max(2, Math.round(dmg * 0.9));
      }

      let blockedAll = false;
      let pierceShieldAbsorbed = 0;
      let piercedThroughShield = false;
      if (hasActiveShield && shieldSt) {
        if (isArmorPierce) {
          // Piercing strikes: 50% absorbed by Shield, remaining 50% pierces straight through to HP
          const shieldablePortion = Math.floor(dmg * 0.5);
          pierceShieldAbsorbed = Math.min(shieldSt.power, shieldablePortion);
          shieldSt.power -= pierceShieldAbsorbed;
          dmg -= pierceShieldAbsorbed;
          piercedThroughShield = true;
          if (shieldSt.power <= 0) {
            player.statuses = player.statuses.filter((s) => s.type !== 'shield');
          }
        } else {
          const absorbed = Math.min(shieldSt.power, dmg);
          shieldSt.power -= absorbed;
          dmg -= absorbed;
          if (dmg <= 0) blockedAll = true;
          if (shieldSt.power <= 0) {
            player.statuses = player.statuses.filter((s) => s.type !== 'shield');
          }
        }
      }

      const evtHits: BattleAnimHit[] = [];
      const extraTags: string[] = [];

      if (piercedThroughShield) {
        const shNote = pierceShieldAbsorbed > 0 ? `Shield -${pierceShieldAbsorbed}` : 'Shield Broken';
        extraTags.push(`PIERCE 50% (${shNote})`);
      } else if (isArmorPierce && totalDefIgnored > 0) {
        extraTags.push(`PIERCE -${totalDefIgnored} DEF`);
      }

      if (dmg > 0) {
        player.hp = Math.max(0, player.hp - dmg);
        audio.hit();
        if (piercedThroughShield) {
          const defNote =
            totalDefIgnored > 0 ? `, -${totalDefIgnored} DEF` : '';
          addLine(
            `${mob.name} lands a PIERCING ${actionLabel} (50% blocked by Shield -${pierceShieldAbsorbed}${defNote}) for ${dmg} HP damage!`,
            'enemy'
          );
        } else if (isArmorPierce && totalDefIgnored > 0) {
          addLine(
            `${mob.name} lands a PIERCING ${actionLabel} (ignores ${piercePct}% + ${pierceFlat} DEF = -${totalDefIgnored} DEF) for ${dmg} damage!`,
            'enemy'
          );
        } else {
          addLine(`${mob.name} uses ${actionLabel} for ${dmg} damage!`, 'enemy');
        }
        if (mobSkill?.lifestealPct) {
          const mHeal = Math.max(3, Math.round((dmg * mobSkill.lifestealPct) / 100));
          mob.hp = Math.min(mob.maxHp, mob.hp + mHeal);
          addLine(`${mob.name} leeched +${mHeal} HP!`, 'enemy');
          evtHits.push({ targetId: mob.id, amount: mHeal, isHeal: true, color: '#c084fc' });
        }
      } else {
        const rem = player.statuses.find((s) => s.type === 'shield')?.power || 0;
        addLine(
          `Your Shield absorbed ${mob.name}'s ${actionLabel}!${rem > 0 ? ` (${rem} Shield left)` : ' (Shield broke!)'}`,
          'player'
        );
      }

      if (mobSkill?.drainMp && player.mp > 0) {
        const drained = Math.min(player.mp, mobSkill.drainMp);
        player.mp = Math.max(0, player.mp - drained);
        extraTags.push(`-${drained} MP`);
        addLine(`${mob.name}'s ${mobSkill.name} drained -${drained} MP!`, 'enemy');
      }

      const statusSpec = mobSkill?.statusApply || tpl?.statusOnHit;
      if (statusSpec) {
        const isHardCC = statusSpec.type === 'stun' || statusSpec.type === 'freeze';
        const canApplyCC = !isHardCC || (!playerWasHardCC && !isGuarding && !hasStatus(player.statuses, 'stun') && !hasStatus(player.statuses, 'freeze'));
        const chance = mobSkill?.statusApply ? statusSpec.chance : statusSpec.chance * 0.72;
        if (canApplyCC && Math.random() < chance) {
          const pTurns = isHardCC ? 1 : Math.min(3, statusSpec.turns);
          applyStatus(player.statuses, statusSpec.type, pTurns, statusSpec.power);
          const valText = formatStatusValue(statusSpec.type, statusSpec.power);
          extraTags.push(valText);
          addLine(`Afflicted with ${valText} (${pTurns}t)!`, 'enemy');
        }
      }

      evtHits.unshift({
        targetId: 'player',
        amount: dmg > 0 ? dmg : undefined,
        isBlock: blockedAll || isGuarding,
        statusText: blockedAll
          ? 'BLOCKED!'
          : extraTags.length > 0
            ? extraTags.join(' · ')
            : isGuarding
              ? 'Guard -35%'
              : undefined,
        color: blockedAll ? '#60a5fa' : '#f87171',
      });

      if (isEnemyAoe) {
        aliveAllies.forEach((al) => {
          evtHits.push(applyAllyIncomingHit(al, 0.85));
        });
      }

      pushEvent({
        actorSide: 'enemy',
        actorId: mob.id,
        actorName: mob.name,
        label: actionLabel,
        motion: mobMotion,
        vfx: mobVfx,
        color: mobColor,
        isAoe: !!mobSkill?.isAoe,
        hits: evtHits,
      });
    } else if (isEnemyAoe) {
      // Player is stealthed, but AoE still hits alive allies
      audio.hit();
      const evtHits: BattleAnimHit[] = [
        { targetId: 'player', isMiss: true, statusText: 'Stealth', color: '#818cf8' },
      ];
      aliveAllies.forEach((al) => {
        evtHits.push(applyAllyIncomingHit(al, 0.85));
      });
      pushEvent({
        actorSide: 'enemy',
        actorId: mob.id,
        actorName: mob.name,
        label: actionLabel,
        motion: mobMotion,
        vfx: mobVfx,
        color: mobColor,
        isAoe: true,
        hits: evtHits,
      });
    } else {
      addLine(`${mob.name} lost track of you in Stealth!`, 'system');
      pushEvent({
        actorSide: 'enemy',
        actorId: mob.id,
        actorName: mob.name,
        label: 'Lost Target',
        motion: 'skip',
        vfx: 'flee',
        color: '#818cf8',
        hits: [{ targetId: 'player', isMiss: true, statusText: 'Stealth', color: '#818cf8' }],
      });
    }
  }

  const fallenNpcs = player.allies.filter((a) => a.hp <= 0 && a.kind === 'party_npc');
  fallenNpcs.forEach((fn) => {
    const freshTownNpcs = createInitialRegions().desa_awal.npcs;
    const orig = freshTownNpcs.find((n) => (fn.sourceNpcId && n.id === fn.sourceNpcId) || n.name === fn.name);
    if (orig && !world.regions.desa_awal.npcs.some((n) => n.id === orig.id)) {
      world.regions.desa_awal.npcs.push({ ...orig });
    }
  });
  player.allies = player.allies.filter((a) => a.hp > 0);

  if (player.hp <= 0) {
    return {
      ...battle,
      round: battle.round + 1,
      isGuarding: false,
      phase: 'player_turn',
      pendingPlayerWasHardCC: false,
      pendingEnemyQueue: undefined,
      pendingAllyDefensiveCover: undefined,
      status: 'defeat',
      lastTurnEvents: turnEvents,
      turnSeq: (battle.turnSeq || 0) + 1,
      log: [...newLog, makeBattleLog('You fell in battle...', 'enemy')].slice(-40),
    };
  }

  const remainingQueue = enemyQueue.filter((id) =>
    battle.enemies.some((e) => e.id === id && e.hp > 0)
  );
  if (remainingQueue.length > 0 && aliveEnemies.length > 0) {
    return {
      ...battle,
      phase: 'enemy_pending',
      pendingEnemyQueue: remainingQueue,
      pendingAllyDefensiveCover: allyDefensiveCover,
      victorySummary: totalVictory,
      lastTurnEvents: turnEvents,
      turnSeq: (battle.turnSeq || 0) + 1,
      log: newLog.slice(-40),
    };
  }

  // === 4. END-OF-ROUND TICKS & PASSIVE REGEN ===
  Object.keys(player.cooldowns).forEach((k) => {
    if (player.cooldowns[k] > 0) player.cooldowns[k] -= 1;
  });
  player.stamina = Math.min(player.maxStamina, player.stamina + 6);
  const mpRegen = (hasPassive(player, 'mage') ? 2 : 1) + Math.floor(liveD.wis / 14) + liveD.flatMpRegen;
  player.mp = Math.min(player.maxMp, player.mp + mpRegen);
  if (liveD.flatHpRegen > 0 && player.hp > 0 && player.hp < player.maxHp) {
    player.hp = Math.min(player.maxHp, player.hp + liveD.flatHpRegen);
  }

  player.statuses.forEach((st) => {
    if (st.type === 'burn' || st.type === 'poison' || st.type === 'bleed') {
      const tickDmg = Math.min(st.power, Math.max(4, Math.round(player.maxHp * 0.1)));
      player.hp = Math.max(0, player.hp - tickDmg);
      addLine(`You take -${tickDmg} HP from ${STATUS_LABELS[st.type].name}.`, 'enemy');
    }
    st.turns -= 1;
  });
  player.statuses = player.statuses.filter((s) => s.turns > 0);
  player.allies.forEach((a) => {
    a.statuses.forEach((s) => { s.turns -= 1; });
    a.statuses = a.statuses.filter((s) => s.turns > 0);
  });

  world.turn += 1;
  world.minute += 6;
  if (world.minute >= 60) {
    world.minute -= 60;
    world.hour = (world.hour + 1) % 24;
  }

  if (player.hp <= 0) {
    return {
      ...battle,
      round: battle.round + 1,
      isGuarding: false,
      phase: 'player_turn',
      pendingPlayerWasHardCC: false,
      pendingEnemyQueue: undefined,
      pendingAllyDefensiveCover: undefined,
      status: 'defeat',
      lastTurnEvents: turnEvents,
      turnSeq: (battle.turnSeq || 0) + 1,
      log: [...newLog, makeBattleLog('You fell in battle...', 'enemy')].slice(-40),
    };
  }

  if (aliveEnemies.length === 0) {
    audio.levelUp();
    return {
      ...battle,
      round: battle.round + 1,
      isGuarding: false,
      phase: 'player_turn',
      pendingPlayerWasHardCC: false,
      pendingEnemyQueue: undefined,
      pendingAllyDefensiveCover: undefined,
      status: 'victory',
      victorySummary: totalVictory,
      lastTurnEvents: turnEvents,
      turnSeq: (battle.turnSeq || 0) + 1,
      log: [...newLog, makeBattleLog('VICTORY! All enemies have been defeated!', 'loot')].slice(-40),
    };
  }

  const nextSelected = aliveEnemies.some((e) => e.id === selectedTarget.id)
    ? selectedTarget.id
    : aliveEnemies[0].id;

  return {
    ...battle,
    selectedEnemyId: nextSelected,
    round: battle.round + 1,
    isGuarding: false,
    phase: 'player_turn',
    pendingPlayerWasHardCC: false,
    pendingEnemyQueue: undefined,
    pendingAllyDefensiveCover: undefined,
    victorySummary: totalVictory,
    lastTurnEvents: turnEvents,
    turnSeq: (battle.turnSeq || 0) + 1,
    log: newLog.slice(-40),
  };
}

export function executeBattleAction(
  player: PlayerState,
  world: WorldState,
  battle: BattleEncounter,
  action: BattleAction
): BattleEncounter {
  let state = executeBattlePlayerPhase(player, world, battle, action);
  let guard = 0;
  while (state.status === 'active' && state.phase === 'enemy_pending' && guard < 12) {
    state = executeBattleEnemyPhase(player, world, state);
    guard += 1;
  }
  return state;
}

export function respawnPlayerInTown(player: PlayerState, world: WorldState) {
  const lostGold = Math.round(player.gold * 0.12);
  player.gold = Math.max(0, player.gold - lostGold);
  player.regionId = 'desa_awal';
  player.x = TOWN_SPAWN_X;
  player.y = TOWN_SPAWN_Y;
  const d = getDerivedStats(player);
  player.hp = Math.round(d.maxHp * 0.8);
  player.mp = Math.round(d.maxMp * 0.8);
  player.stamina = d.maxStamina;
  player.hunger = Math.max(60, player.hunger);
  player.thirst = Math.max(60, player.thirst);
  player.statuses = [];
  repositionAlliesNearPlayer(player, world.regions.desa_awal);
  pushLog(world, `Rescued back to Valdris Village (paid ${lostGold} Gold in recovery fees).`, 'system');
}

export const STATUS_LABELS: Record<StatusEffectType, { name: string; color: string; isDebuff: boolean }> = {
  burn: { name: 'Burn', color: '#f97316', isDebuff: true },
  poison: { name: 'Poison', color: '#4ade80', isDebuff: true },
  freeze: { name: 'Frozen', color: '#38bdf8', isDebuff: true },
  bleed: { name: 'Bleed', color: '#ef4444', isDebuff: true },
  stun: { name: 'Stunned', color: '#facc15', isDebuff: true },
  slow: { name: 'Slow', color: '#94a3b8', isDebuff: true },
  curse: { name: 'Curse (-ATK/MAG%)', color: '#a855f7', isDebuff: true },
  armor_break: { name: 'Sunder (-DEF%)', color: '#fb923c', isDebuff: true },
  taunt: { name: 'Taunted', color: '#eab308', isDebuff: true },
  shield: { name: 'Shield (HP)', color: '#60a5fa', isDebuff: false },
  stealth: { name: 'Stealth', color: '#818cf8', isDebuff: false },
  rage: { name: 'Fury (+ATK%)', color: '#ef4444', isDebuff: false },
  buff_str: { name: 'ATK +%', color: '#f87171', isDebuff: false },
  buff_def: { name: 'DEF +%', color: '#60a5fa', isDebuff: false },
  buff_agi: { name: 'AGI/Dodge +%', color: '#4ade80', isDebuff: false },
  buff_int: { name: 'MAG +%', color: '#c084fc', isDebuff: false },
  night_vision: { name: 'Night Vision', color: '#fde047', isDebuff: false },
};
