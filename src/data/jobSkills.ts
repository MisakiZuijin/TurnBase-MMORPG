import {
  JobId,
  SelectablePassiveDef,
  SelectablePassiveEffect,
  SkillDef,
  SkillTargetType,
  SkillTreeBranch,
  StatKey,
  StatusEffectType,
} from '../types/game';
import {
  SKILL_TIER_MP_SURCHARGE,
  SKILL_TIER_UNLOCK_JLV,
  formatPassiveEffects,
} from './balanceConfig';

interface SkillSeed {
  id: string;
  name: string;
  desc: string;
  branch: SkillTreeBranch;
  tier: 1 | 2 | 3 | 4 | 5;
  prereq?: string;
  mp: number;
  stm: number;
  cd: number;
  aoe?: number;
  target?: SkillTargetType;
  dmg?: number;
  dmgStep?: number;
  type?: SkillDef['damageType'];
  stat: StatKey;
  stat2?: StatKey;
  ratio: number;
  bonusCrit?: number;
  heal?: number;
  healStep?: number;
  pwrStep?: number;
  status?: { type: StatusEffectType; turns: number; power: number; chance: number };
  status2?: { type: StatusEffectType; turns: number; power: number; chance: number };
  self?: { type: StatusEffectType; turns: number; power: number };
  self2?: { type: StatusEffectType; turns: number; power: number };
  special?: SkillDef['special'];
  color: string;
}

interface PassiveSeed {
  id: string;
  name: string;
  desc: string;
  jlv: number;
  cat: SelectablePassiveDef['category'];
  fx: SelectablePassiveEffect;
}

const PASSIVE_JLV_CURVE = [2, 4, 6, 8, 10, 12, 15, 18];

// Job offensive multiplier tuning: Knight is more conservative on pure offense (stronger DEF/Guard),
// while agile/fragile physical DPS (Rogue, Ranger, Berserker) gain higher offensive skill multipliers.
const JOB_OFFENSE_MULT: Partial<Record<JobId, number>> = {
  knight: 0.92,
  rogue: 1.08,
  ranger: 1.06,
  berserker: 1.06,
  ronin: 1.07,
};

function computeSkillRange(jobId: JobId, s: SkillSeed): number {
  if (s.target === 'self') return 0;
  // Ranged-native jobs fire true projectiles across real distance
  if (jobId === 'ranger') return s.aoe ? 8 : 9;
  if (jobId === 'mage') {
    if (s.id === 'mg_t2') return 3; // Frost Nova radiates from caster
    return s.aoe ? 8 : 9;
  }
  if (jobId === 'alchemist') return 7;
  if (jobId === 'necromancer') {
    if (s.id === 'nc_o5') return 4; // Reaper Scythe wide wave
    return 8;
  }
  if (jobId === 'cleric') return 7;
  if (jobId === 'bard') return 7;
  // Agile / Hybrid ranged throws for Rogue
  if (jobId === 'rogue') {
    if (s.id === 'rg2_o3' || s.id === 'rg2_t3' || s.id === 'rg2_t4' || s.id === 'rg2_t5') return 6;
    if (s.id === 'rg2_o5') return 3; // Blade Dance whirlwind
    return 2;
  }
  // Knight holy wave / brand skills reach farther than basic melee strikes
  if (jobId === 'knight') {
    if (s.id === 'kn_m3') return 6; // Holy Brand bolt
    if (s.id === 'kn_o4' || s.id === 'kn_o5') return 5; // Radiant wave
    if (s.aoe) return 3;
    return 2;
  }
  // Runesmith forge waves & lightning runes
  if (jobId === 'blacksmith') {
    if (s.id === 'bs_t2' || s.id === 'bs_t3' || s.id === 'bs_t4') return 6;
    if (s.aoe) return 3;
    return 2;
  }
  // Ronin hybrid iaido blades, yari thrusts, and yumi bow volleys
  if (jobId === 'ronin') {
    if (s.id === 'rn_t2' || s.id === 'rn_t4' || s.id === 'rn_t5') return 7;
    if (s.id === 'rn_t1' || s.id === 'rn_t3') return 4; // Yari spear thrust / wind lance
    if (s.id === 'rn_o4' || s.id === 'rn_o5') return 4; // Iaido blade wave
    if (s.aoe) return 3;
    return 2;
  }
  // Berserker heavy cleaves & shockwaves
  if (s.aoe) return 3;
  return 2;
}

function buildSkills(jobId: JobId, seeds: SkillSeed[]): SkillDef[] {
  const offenseScale = JOB_OFFENSE_MULT[jobId] ?? 1;
  return seeds.map((s) => {
    const isShield = s.self?.type === 'shield';
    // Shield skills gain +3 to +4 shield power per skill level for balanced durability; regen/heal skills keep steady growth
    const shieldStep = isShield ? Math.max(3, Math.min(4, Math.round(3 + (s.tier - 1) * 0.25))) : undefined;
    const tunedDmg = s.dmg ? Number((s.dmg * offenseScale).toFixed(2)) : undefined;
    const tunedHeal = s.heal ? Math.round(s.heal * 1.25) : undefined;
    const tunedHealStep = s.heal ? Math.max(5, Math.round((s.healStep ?? 7) * 0.85)) : undefined;
    const tunedMp = s.mp + SKILL_TIER_MP_SURCHARGE[s.tier];

    return {
      id: s.id,
      jobId,
      name: s.name,
      description: s.desc,
      unlockJobLevel: s.tier === 1 && s.branch !== 'offense' ? 3 : SKILL_TIER_UNLOCK_JLV[s.tier],
      maxLevel: 10,
      treeTier: s.tier,
      treeBranch: s.branch,
      prerequisiteSkillIds: s.prereq ? [s.prereq] : undefined,
      prerequisiteLevel: s.prereq ? 5 : undefined,
      mpCost: tunedMp,
      mpPerLevel: s.tier >= 4 ? 2 : 1,
      staminaCost: s.stm,
      cooldown: s.cd,
      range: computeSkillRange(jobId, s),
      aoeRadius: s.aoe || 0,
      targetType: s.target || 'enemy',
      damageMult: tunedDmg,
      dmgMultPerLevel: tunedDmg
        ? Number(((s.dmgStep ?? (s.tier >= 4 ? 0.11 : 0.09)) * 0.65 * offenseScale).toFixed(3))
        : undefined,
      damageType: s.type,
      scalingStat: s.stat,
      secondaryScalingStat: s.stat2,
      scalingRatio: s.ratio,
      bonusCritChance: s.bonusCrit,
      healAmount: tunedHeal,
      healPerLevel: tunedHealStep,
      powerPerLevel: shieldStep ?? Math.max(1, Math.round((s.pwrStep ?? 2) * 0.65)),
      statusApply: s.status,
      secondaryStatusApply: s.status2,
      selfStatus: s.self,
      secondarySelfStatus: s.self2,
      special: s.special,
      color: s.color,
    };
  });
}

function nerfPassiveCurve(raw: SelectablePassiveEffect): {
  lv1: SelectablePassiveEffect;
  lv10: SelectablePassiveEffect;
} {
  const lv1: SelectablePassiveEffect = {};
  const lv10: SelectablePassiveEffect = {};
  (Object.keys(raw) as (keyof SelectablePassiveEffect)[]).forEach((key) => {
    const val = raw[key];
    if (!val) return;
    if (key === 'flatHpRegen' || key === 'flatMpRegen') {
      // Enhanced HP/MP regen passive scaling
      lv1[key] = key === 'flatHpRegen' ? 3 : 2;
      lv10[key] = key === 'flatHpRegen' ? Math.max(12, Math.round(val * 1.4)) : Math.max(5, Math.round(val * 1.1));
    } else if (key === 'dodgeChance') {
      lv1[key] = 0.5;
      lv10[key] = Math.max(2.5, Math.round(val * 0.4 * 2) / 2);
    } else if (key === 'critChance') {
      lv1[key] = 1;
      lv10[key] = Math.max(4, Math.round(val * 0.65));
    } else if (key === 'critDamagePct') {
      lv1[key] = Math.max(2, Math.round(val * 0.18));
      lv10[key] = Math.max(8, Math.round(val * 0.72));
    } else {
      lv1[key] = Math.max(1, Math.round(val * 0.2));
      lv10[key] = Math.max((lv1[key] || 1) + 3, Math.round(val * 0.7));
    }
  });
  return { lv1, lv10 };
}

/**
 * Single source of truth: calculates exact effect object of a Selectable Passive at a given level (1..maxLevel).
 */
export function getSelectablePassiveEffectAtLevel(
  passive: SelectablePassiveDef,
  level: number
): SelectablePassiveEffect {
  const clamped = Math.max(1, Math.min(passive.maxLevel || 10, level));
  const t = passive.maxLevel > 1 ? (clamped - 1) / (passive.maxLevel - 1) : 0;
  const out: SelectablePassiveEffect = {};
  (Object.keys(passive.effects) as (keyof SelectablePassiveEffect)[]).forEach((k) => {
    const v1 = passive.effects[k] || 0;
    const vMax = passive.maxEffects[k] ?? v1;
    out[k] = Math.round((v1 + (vMax - v1) * t) * 10) / 10;
  });
  return out;
}

function buildPassives(jobId: JobId, seeds: PassiveSeed[]): SelectablePassiveDef[] {
  return seeds.map((p, idx) => {
    const { lv1, lv10 } = nerfPassiveCurve(p.fx);
    // SINGLE SOURCE OF TRUTH: generate description directly from exact lv1..lv10 math!
    const lv1Text = formatPassiveEffects(lv1, 1);
    const lv10Text = formatPassiveEffects(lv10, 1);
    return {
      id: p.id,
      jobId,
      name: p.name,
      description: `Lv.1: ${lv1Text} (Max Lv.10: ${lv10Text})`,
      unlockJobLevel: PASSIVE_JLV_CURVE[idx] ?? Math.max(2, p.jlv * 2),
      maxLevel: 10,
      spCost: 1,
      category: p.cat,
      effects: lv1,
      maxEffects: lv10,
    };
  });
}

export const JOB_BRANCH_NAMES: Record<JobId, Record<SkillTreeBranch, string>> = {
  knight: { offense: 'Crusader Arts', tactical: 'Aegis Bastion', mastery: 'Sacred Oath' },
  berserker: { offense: 'Blood Cleave', tactical: 'Primal Fury', mastery: 'Titan Breaker' },
  ranger: { offense: 'Longbow Mastery', tactical: 'Wilderness Traps', mastery: 'Windstrider' },
  rogue: { offense: 'Shadowblade', tactical: 'Venom Craft', mastery: 'Phantom Arts' },
  mage: { offense: 'Pyromancy', tactical: 'Cryo & Storm', mastery: 'Arcane Surge' },
  cleric: { offense: 'Sanctuary Heal', tactical: 'Radiant Smite', mastery: 'Divine Blessing' },
  alchemist: { offense: 'Volatile Bombs', tactical: 'Plague Vials', mastery: 'Transmutation' },
  necromancer: { offense: 'Soul Harvest', tactical: 'Bone Legion', mastery: 'Abyssal Curses' },
  blacksmith: { offense: 'Anvil Crush', tactical: 'Molten Forge', mastery: 'Runic Ward' },
  bard: { offense: 'Battle Hymns', tactical: 'Discordant Notes', mastery: 'Gilded Fortune' },
  ronin: { offense: 'Iaido Blade', tactical: 'Yumi & Yari', mastery: 'Kaze Stance' },
};

export const JOB_ACTIVE_SKILLS: Record<JobId, SkillDef[]> = {
  // ========================== 1. PALADIN (15 SKILLS) ==========================
  knight: buildSkills('knight', [
    // Offense Branch (5)
    { id: 'kn_o1', branch: 'offense', tier: 1, name: 'Guard Slash', desc: 'Disciplined strike scaling with STR that bolsters DEF.', mp: 5, stm: 4, cd: 1, dmg: 0.96, type: 'physical', stat: 'str', ratio: 0.75, self: { type: 'buff_def', turns: 4, power: 10 }, color: '#60a5fa' },
    { id: 'kn_o2', branch: 'offense', tier: 2, prereq: 'kn_o1', name: 'Shield Bash', desc: 'Heavy shield slam scaling with VIT with Stun chance.', mp: 7, stm: 5, cd: 2, dmg: 0.94, type: 'physical', stat: 'vit', ratio: 0.85, status: { type: 'stun', turns: 1, power: 1, chance: 0.45 }, special: 'knockback', color: '#93c5fd' },
    { id: 'kn_o3', branch: 'offense', tier: 3, prereq: 'kn_o2', name: 'Valiant Thrust', desc: 'Piercing lunge scaling with STR that cracks enemy armor.', mp: 9, stm: 6, cd: 2, dmg: 1.12, type: 'physical', stat: 'str', ratio: 0.95, status: { type: 'armor_break', turns: 3, power: 14, chance: 0.7 }, color: '#38bdf8' },
    { id: 'kn_o4', branch: 'offense', tier: 4, prereq: 'kn_o3', name: 'Radiant Cleave', desc: 'Sweeping holy arc hitting all foes, scaling with STR.', mp: 13, stm: 7, cd: 3, aoe: 2, dmg: 1.04, type: 'holy', stat: 'str', ratio: 0.9, color: '#fde047' },
    { id: 'kn_o5', branch: 'offense', tier: 5, prereq: 'kn_o4', name: 'Sovereign Judgment', desc: 'Ultimate radiant sword descent on all foes, scaling with STR & VIT.', mp: 18, stm: 9, cd: 4, aoe: 2, dmg: 1.34, type: 'holy', stat: 'str', stat2: 'vit', ratio: 1.2, status: { type: 'armor_break', turns: 3, power: 20, chance: 0.8 }, color: '#facc15' },
    // Tactical Branch (5)
    { id: 'kn_t1', branch: 'tactical', tier: 1, name: 'Iron Bastion', desc: 'Raise a sturdy barrier absorbing HP scaled by VIT (+48 base).', mp: 6, stm: 4, cd: 2, target: 'self', stat: 'vit', ratio: 0.95, self: { type: 'shield', turns: 6, power: 48 }, pwrStep: 8, color: '#38bdf8' },
    { id: 'kn_t2', branch: 'tactical', tier: 2, prereq: 'kn_t1', name: 'Vanguard Taunt', desc: 'Draw enemy focus and boost DEF% scaled by VIT.', mp: 6, stm: 3, cd: 2, target: 'self', stat: 'vit', ratio: 0.45, self: { type: 'buff_def', turns: 5, power: 18 }, pwrStep: 3, color: '#0ea5e9' },
    { id: 'kn_t3', branch: 'tactical', tier: 3, prereq: 'kn_t2', name: 'Concussive Slam', desc: 'Crush a foe to weaken their attack (Curse -ATK%).', mp: 9, stm: 5, cd: 3, dmg: 0.98, type: 'physical', stat: 'vit', ratio: 0.85, status: { type: 'curse', turns: 3, power: 15, chance: 0.75 }, color: '#0284c7' },
    { id: 'kn_t4', branch: 'tactical', tier: 4, prereq: 'kn_t3', name: 'Bulwark Stance', desc: 'Fortress aura granting heavy Shield scaled by VIT (+64 base).', mp: 12, stm: 5, cd: 4, target: 'self', stat: 'vit', ratio: 1.15, self: { type: 'shield', turns: 6, power: 64 }, pwrStep: 10, color: '#7dd3fc' },
    { id: 'kn_t5', branch: 'tactical', tier: 5, prereq: 'kn_t4', name: 'Aegis Cataclysm', desc: 'Shockwave slamming all enemies with Stun + self Shield.', mp: 16, stm: 8, cd: 4, aoe: 2, dmg: 1.18, type: 'physical', stat: 'vit', ratio: 1.0, status: { type: 'stun', turns: 1, power: 1, chance: 0.5 }, self: { type: 'shield', turns: 5, power: 56 }, pwrStep: 9, color: '#3b82f6' },
    // Mastery Branch (5)
    { id: 'kn_m1', branch: 'mastery', tier: 1, name: 'Vow of Courage', desc: 'Inspiring oath boosting +9% ATK for 25s (scales with WIS).', mp: 6, stm: 2, cd: 3, target: 'self', stat: 'wis', ratio: 0.4, self: { type: 'buff_str', turns: 5, power: 9 }, pwrStep: 1, color: '#fbbf24' },
    { id: 'kn_m2', branch: 'mastery', tier: 2, prereq: 'kn_m1', name: 'Mending Light', desc: 'Self-heal scaling with WIS that cleanses Poison & Burn.', mp: 8, stm: 2, cd: 3, target: 'self', stat: 'wis', ratio: 1.15, heal: 20, healStep: 6, special: 'purify', color: '#4ade80' },
    { id: 'kn_m3', branch: 'mastery', tier: 3, prereq: 'kn_m2', name: 'Holy Brand', desc: 'Scorch a foe with holy fire that inflicts Burn.', mp: 10, stm: 4, cd: 2, dmg: 1.08, type: 'holy', stat: 'wis', ratio: 0.95, status: { type: 'burn', turns: 3, power: 7, chance: 0.8 }, color: '#fcd34d' },
    { id: 'kn_m4', branch: 'mastery', tier: 4, prereq: 'kn_m3', name: 'Banner of Valdris', desc: 'Rally allies & self with heal + +11% ATK buff (scales with WIS).', mp: 14, stm: 3, cd: 4, target: 'self', stat: 'wis', ratio: 0.8, heal: 18, self: { type: 'buff_str', turns: 5, power: 11 }, pwrStep: 1, special: 'party_buff', color: '#f59e0b' },
    { id: 'kn_m5', branch: 'mastery', tier: 5, prereq: 'kn_m4', name: 'Immortal Dawn', desc: 'Restore high HP scaled by WIS & raise a Holy Shield (+70 base).', mp: 18, stm: 4, cd: 5, target: 'self', stat: 'wis', ratio: 1.2, heal: 34, healStep: 9, self: { type: 'shield', turns: 6, power: 70 }, pwrStep: 10, color: '#fef08a' },
  ]),

  // ========================== 2. BERSERKER (15 SKILLS) ==========================
  berserker: buildSkills('berserker', [
    { id: 'bk_o1', branch: 'offense', tier: 1, name: 'Brutal Chop', desc: 'Ferocious axe strike scaling heavily with STR.', mp: 5, stm: 5, cd: 1, dmg: 1.06, type: 'physical', stat: 'str', ratio: 0.9, color: '#f87171' },
    { id: 'bk_o2', branch: 'offense', tier: 2, prereq: 'bk_o1', name: 'Whirlwind Cleave', desc: 'Spinning axe sweep hitting every enemy, scaling with STR.', mp: 9, stm: 7, cd: 2, aoe: 2, dmg: 0.92, type: 'physical', stat: 'str', ratio: 0.85, color: '#ef4444' },
    { id: 'bk_o3', branch: 'offense', tier: 3, prereq: 'bk_o2', name: 'Rending Arc', desc: 'Jagged strike inflicting heavy Bleed scaled by STR.', mp: 10, stm: 6, cd: 2, dmg: 1.14, type: 'physical', stat: 'str', ratio: 0.95, status: { type: 'bleed', turns: 3, power: 9, chance: 0.85 }, color: '#dc2626' },
    { id: 'bk_o4', branch: 'offense', tier: 4, prereq: 'bk_o3', name: 'Guillotine Drop', desc: 'Crushing overhead execution scaling steeply with STR.', mp: 14, stm: 8, cd: 3, dmg: 1.38, type: 'physical', stat: 'str', ratio: 1.25, color: '#b91c1c' },
    { id: 'bk_o5', branch: 'offense', tier: 5, prereq: 'bk_o4', name: 'Crimson Tempest', desc: 'Apocalyptic whirlwind tearing all foes with Bleed.', mp: 19, stm: 10, cd: 4, aoe: 2, dmg: 1.36, type: 'physical', stat: 'str', ratio: 1.3, status: { type: 'bleed', turns: 3, power: 12, chance: 0.85 }, color: '#991b1b' },
    { id: 'bk_t1', branch: 'tactical', tier: 1, name: 'Bloodlust Rage', desc: 'Enter Rage: +15% ATK (scales with STR), -12% DEF for 25s.', mp: 6, stm: 4, cd: 3, target: 'self', stat: 'str', ratio: 0.45, self: { type: 'rage', turns: 5, power: 15 }, pwrStep: 2, color: '#fb923c' },
    { id: 'bk_t2', branch: 'tactical', tier: 2, prereq: 'bk_t1', name: 'Savage Roar', desc: 'Terrifying roar weakening all foes (-16% ATK Curse).', mp: 8, stm: 4, cd: 3, aoe: 2, dmg: 0.72, type: 'physical', stat: 'vit', ratio: 0.65, status: { type: 'curse', turns: 3, power: 16, chance: 0.8 }, color: '#f97316' },
    { id: 'bk_t3', branch: 'tactical', tier: 3, prereq: 'bk_t2', name: 'Shatter Guard', desc: 'Smash through armor, applying -20% DEF Armor Break.', mp: 10, stm: 6, cd: 2, dmg: 1.08, type: 'physical', stat: 'str', ratio: 0.9, status: { type: 'armor_break', turns: 3, power: 20, chance: 0.85 }, color: '#ea580c' },
    { id: 'bk_t4', branch: 'tactical', tier: 4, prereq: 'bk_t3', name: 'Frenzy Surge', desc: 'Surge of battle adrenaline: +11% ATK & heal HP via VIT.', mp: 12, stm: 4, cd: 4, target: 'self', stat: 'vit', ratio: 0.85, heal: 22, self: { type: 'buff_str', turns: 5, power: 11 }, pwrStep: 1, color: '#fb7185' },
    { id: 'bk_t5', branch: 'tactical', tier: 5, prereq: 'bk_t4', name: 'Warlord Rampage', desc: 'Unstoppable multi-target rampage that triggers Rage (+18% ATK).', mp: 18, stm: 9, cd: 4, aoe: 2, dmg: 1.28, type: 'physical', stat: 'str', ratio: 1.2, self: { type: 'rage', turns: 5, power: 18 }, pwrStep: 2, color: '#e11d48' },
    { id: 'bk_m1', branch: 'mastery', tier: 1, name: 'Iron Skin', desc: 'Harden muscle to raise DEF% scaled by VIT for 25s.', mp: 6, stm: 4, cd: 3, target: 'self', stat: 'vit', ratio: 0.45, self: { type: 'buff_def', turns: 5, power: 16 }, pwrStep: 3, color: '#d97706' },
    { id: 'bk_m2', branch: 'mastery', tier: 2, prereq: 'bk_m1', name: 'Earthshaker', desc: 'Slam the ground beneath a foe with Stun chance.', mp: 9, stm: 6, cd: 3, dmg: 1.08, type: 'physical', stat: 'vit', ratio: 0.95, status: { type: 'stun', turns: 1, power: 1, chance: 0.45 }, color: '#b45309' },
    { id: 'bk_m3', branch: 'mastery', tier: 3, prereq: 'bk_m2', name: 'Blood Drinker', desc: 'Vicious slash draining 45% of damage dealt back as HP.', mp: 11, stm: 6, cd: 3, dmg: 1.08, type: 'physical', stat: 'str', ratio: 0.95, special: 'drain', color: '#be123c' },
    { id: 'bk_m4', branch: 'mastery', tier: 4, prereq: 'bk_m3', name: 'Seismic Rift', desc: 'Split the earth under all enemies, scaling with STR & VIT.', mp: 15, stm: 8, cd: 3, aoe: 2, dmg: 1.18, type: 'physical', stat: 'vit', stat2: 'str', ratio: 1.1, status: { type: 'slow', turns: 2, power: 18, chance: 0.75 }, color: '#f59e0b' },
    { id: 'bk_m5', branch: 'mastery', tier: 5, prereq: 'bk_m4', name: 'Titan Cataclysm', desc: 'World-shaking strike crushing a foe with Stun & Armor Break.', mp: 20, stm: 10, cd: 4, dmg: 1.52, type: 'physical', stat: 'str', ratio: 1.4, status: { type: 'armor_break', turns: 3, power: 24, chance: 0.9 }, status2: { type: 'stun', turns: 1, power: 1, chance: 0.5 }, color: '#f97316' },
  ]),

  // ========================== 3. RANGER (15 SKILLS) ==========================
  ranger: buildSkills('ranger', [
    { id: 'rg_o1', branch: 'offense', tier: 1, name: 'Piercing Arrow', desc: 'Focused longbow shot scaling cleanly with DEX.', mp: 5, stm: 4, cd: 1, dmg: 1.02, type: 'physical', stat: 'dex', ratio: 0.85, color: '#a3e635' },
    { id: 'rg_o2', branch: 'offense', tier: 2, prereq: 'rg_o1', name: 'Twin Volley', desc: 'Fire two swift arrows inflicting Bleed, scaled by DEX.', mp: 8, stm: 5, cd: 2, dmg: 1.12, type: 'physical', stat: 'dex', ratio: 0.95, status: { type: 'bleed', turns: 3, power: 7, chance: 0.65 }, color: '#84cc16' },
    { id: 'rg_o3', branch: 'offense', tier: 3, prereq: 'rg_o2', name: 'Arrow Rain', desc: 'Shower all enemies with arrows, scaling with DEX.', mp: 11, stm: 6, cd: 3, aoe: 2, dmg: 0.98, type: 'physical', stat: 'dex', ratio: 0.9, color: '#65a30d' },
    { id: 'rg_o4', branch: 'offense', tier: 4, prereq: 'rg_o3', name: 'Heartseeker Shot', desc: 'Sniper arrow with high burst damage & Armor Break.', mp: 14, stm: 7, cd: 3, dmg: 1.36, type: 'physical', stat: 'dex', ratio: 1.2, status: { type: 'armor_break', turns: 3, power: 18, chance: 0.75 }, color: '#4ade80' },
    { id: 'rg_o5', branch: 'offense', tier: 5, prereq: 'rg_o4', name: 'Starfall Barrage', desc: 'Celestial volley raining down on all foes, scaled by DEX.', mp: 18, stm: 9, cd: 4, aoe: 2, dmg: 1.32, type: 'physical', stat: 'dex', ratio: 1.25, status: { type: 'bleed', turns: 3, power: 10, chance: 0.8 }, color: '#bef264' },
    { id: 'rg_t1', branch: 'tactical', tier: 1, name: 'Snare Shot', desc: 'Barbed arrow slowing the enemy and cutting mobility.', mp: 5, stm: 4, cd: 2, dmg: 0.9, type: 'physical', stat: 'dex', ratio: 0.75, status: { type: 'slow', turns: 3, power: 15, chance: 0.85 }, color: '#34d399' },
    { id: 'rg_t2', branch: 'tactical', tier: 2, prereq: 'rg_t1', name: 'Briar Venom', desc: 'Coat arrows in forest toxin inflicting Poison scaled by DEX.', mp: 8, stm: 4, cd: 2, dmg: 0.96, type: 'poison', stat: 'dex', ratio: 0.85, status: { type: 'poison', turns: 3, power: 8, chance: 0.85 }, color: '#22c55e' },
    { id: 'rg_t3', branch: 'tactical', tier: 3, prereq: 'rg_t2', name: 'Frostbite Arrow', desc: 'Chilled shaft with Freeze chance, scaling with DEX.', mp: 10, stm: 5, cd: 3, dmg: 1.06, type: 'ice', stat: 'dex', ratio: 0.9, status: { type: 'freeze', turns: 1, power: 1, chance: 0.45 }, color: '#38bdf8' },
    { id: 'rg_t4', branch: 'tactical', tier: 4, prereq: 'rg_t3', name: 'Wildfire Arrow', desc: 'Ignited volley scorching all enemies with Burn.', mp: 13, stm: 6, cd: 3, aoe: 2, dmg: 1.02, type: 'fire', stat: 'dex', ratio: 0.95, status: { type: 'burn', turns: 3, power: 8, chance: 0.75 }, color: '#fb923c' },
    { id: 'rg_t5', branch: 'tactical', tier: 5, prereq: 'rg_t4', name: 'Thorn Snare Storm', desc: 'AoE toxic & slowing barrage locking down the field.', mp: 17, stm: 8, cd: 4, aoe: 2, dmg: 1.22, type: 'poison', stat: 'dex', ratio: 1.15, status: { type: 'poison', turns: 4, power: 11, chance: 0.85 }, status2: { type: 'slow', turns: 3, power: 22, chance: 0.85 }, color: '#10b981' },
    { id: 'rg_m1', branch: 'mastery', tier: 1, name: 'Gale Step', desc: 'Boost AGI & light Dodge% for 25s (scales with AGI).', mp: 5, stm: 3, cd: 3, target: 'self', stat: 'agi', ratio: 0.4, self: { type: 'buff_agi', turns: 5, power: 10 }, pwrStep: 2, color: '#2dd4bf' },
    { id: 'rg_m2', branch: 'mastery', tier: 2, prereq: 'rg_m1', name: 'Hunter Focus', desc: 'Sharpen aim for +10% ATK (scales with DEX) for 25s.', mp: 7, stm: 3, cd: 3, target: 'self', stat: 'dex', ratio: 0.4, self: { type: 'buff_str', turns: 5, power: 10 }, pwrStep: 1, color: '#14b8a6' },
    { id: 'rg_m3', branch: 'mastery', tier: 3, prereq: 'rg_m2', name: 'Herbal Poultice', desc: 'Field dressing healing HP (scales with WIS) & curing ailments.', mp: 8, stm: 3, cd: 3, target: 'self', stat: 'wis', ratio: 1.0, heal: 22, healStep: 6, special: 'purify', color: '#4ade80' },
    { id: 'rg_m4', branch: 'mastery', tier: 4, prereq: 'rg_m3', name: 'Tempest Shot', desc: 'Wind-charged bolt scaling with AGI with Stun chance.', mp: 12, stm: 6, cd: 3, dmg: 1.22, type: 'lightning', stat: 'agi', ratio: 1.05, status: { type: 'stun', turns: 1, power: 1, chance: 0.4 }, color: '#7dd3fc' },
    { id: 'rg_m5', branch: 'mastery', tier: 5, prereq: 'rg_m4', name: 'Phantom Gale', desc: 'Become wind itself: Stealth + agile surge.', mp: 15, stm: 5, cd: 4, target: 'self', stat: 'agi', ratio: 0.45, self: { type: 'stealth', turns: 3, power: 35 }, self2: { type: 'buff_agi', turns: 5, power: 18 }, color: '#5eead4' },
  ]),

  // ========================== 4. ASSASSIN (15 SKILLS) ==========================
  rogue: buildSkills('rogue', [
    { id: 'rg2_o1', branch: 'offense', tier: 1, name: 'Backstab', desc: 'Lethal dagger thrust scaling with AGI & DEX (+35% from Stealth).', mp: 5, stm: 4, cd: 1, dmg: 1.08, type: 'physical', stat: 'agi', stat2: 'dex', ratio: 0.9, special: 'backstab', color: '#f43f5e' },
    { id: 'rg2_o2', branch: 'offense', tier: 2, prereq: 'rg2_o1', name: 'Artery Slash', desc: 'Swift twin cut causing deep Bleed scaled by DEX.', mp: 8, stm: 5, cd: 2, dmg: 1.1, type: 'physical', stat: 'dex', ratio: 0.95, status: { type: 'bleed', turns: 3, power: 9, chance: 0.85 }, color: '#e11d48' },
    { id: 'rg2_o3', branch: 'offense', tier: 3, prereq: 'rg2_o2', name: 'Fan of Knives', desc: 'Hurl razor daggers across all foes, scaling with AGI.', mp: 11, stm: 6, cd: 3, aoe: 2, dmg: 0.96, type: 'physical', stat: 'agi', ratio: 0.9, color: '#fb7185' },
    { id: 'rg2_o4', branch: 'offense', tier: 4, prereq: 'rg2_o3', name: 'Shadow Execute', desc: 'Devastating assassin finisher scaling steeply with AGI.', mp: 15, stm: 7, cd: 3, dmg: 1.4, type: 'dark', stat: 'agi', ratio: 1.25, special: 'backstab', color: '#be123c' },
    { id: 'rg2_o5', branch: 'offense', tier: 5, prereq: 'rg2_o4', name: 'Blade Dance', desc: 'Phantom flurry striking every enemy with Bleed & Armor Break.', mp: 19, stm: 9, cd: 4, aoe: 2, dmg: 1.34, type: 'physical', stat: 'agi', ratio: 1.3, status: { type: 'bleed', turns: 3, power: 11, chance: 0.85 }, status2: { type: 'armor_break', turns: 3, power: 18, chance: 0.8 }, color: '#9f1239' },
    { id: 'rg2_t1', branch: 'tactical', tier: 1, name: 'Venom Fang', desc: 'Envenomed dagger stab inflicting Poison scaled by DEX.', mp: 6, stm: 4, cd: 2, dmg: 0.92, type: 'poison', stat: 'dex', ratio: 0.8, status: { type: 'poison', turns: 3, power: 8, chance: 0.9 }, color: '#22c55e' },
    { id: 'rg2_t2', branch: 'tactical', tier: 2, prereq: 'rg2_t1', name: 'Nerve Strike', desc: 'Precise strike paralyzing nerves (Stun chance) via DEX.', mp: 8, stm: 5, cd: 3, dmg: 0.96, type: 'physical', stat: 'dex', ratio: 0.85, status: { type: 'stun', turns: 1, power: 1, chance: 0.5 }, color: '#86efac' },
    { id: 'rg2_t3', branch: 'tactical', tier: 3, prereq: 'rg2_t2', name: 'Crippling Toxin', desc: 'Weakening poison applying Curse (-18% ATK) scaled by DEX.', mp: 10, stm: 5, cd: 3, dmg: 1.02, type: 'poison', stat: 'dex', ratio: 0.9, status: { type: 'curse', turns: 3, power: 18, chance: 0.85 }, color: '#16a34a' },
    { id: 'rg2_t4', branch: 'tactical', tier: 4, prereq: 'rg2_t3', name: 'Venom Cloud', desc: 'Detonate poison mist across all enemies, scaled by DEX.', mp: 13, stm: 6, cd: 3, aoe: 2, dmg: 1.0, type: 'poison', stat: 'dex', ratio: 0.95, status: { type: 'poison', turns: 4, power: 10, chance: 0.85 }, color: '#4ade80' },
    { id: 'rg2_t5', branch: 'tactical', tier: 5, prereq: 'rg2_t4', name: 'Nightshade Lotus', desc: 'Deadly toxin detonation shredding Armor & poisoning all foes.', mp: 18, stm: 8, cd: 4, aoe: 2, dmg: 1.24, type: 'poison', stat: 'dex', ratio: 1.15, status: { type: 'armor_break', turns: 3, power: 22, chance: 0.85 }, status2: { type: 'poison', turns: 4, power: 11, chance: 0.85 }, color: '#15803d' },
    { id: 'rg2_m1', branch: 'mastery', tier: 1, name: 'Shadow Cloak', desc: 'Vanish into Stealth (+35% Crit & untargetable for 9s).', mp: 7, stm: 3, cd: 3, target: 'self', stat: 'agi', ratio: 0.5, self: { type: 'stealth', turns: 3, power: 35 }, color: '#a855f7' },
    { id: 'rg2_m2', branch: 'mastery', tier: 2, prereq: 'rg2_m1', name: 'Cutpurse Strike', desc: 'Slash an enemy while pilfering Gold (scales with LUK).', mp: 6, stm: 4, cd: 2, dmg: 0.96, type: 'physical', stat: 'luk', ratio: 0.85, special: 'gold_steal', color: '#fbbf24' },
    { id: 'rg2_m3', branch: 'mastery', tier: 3, prereq: 'rg2_m2', name: 'Mirage Evasion', desc: 'Heighten reflexes for +12% AGI & light Dodge% scaled by AGI.', mp: 8, stm: 3, cd: 3, target: 'self', stat: 'agi', ratio: 0.4, self: { type: 'buff_agi', turns: 5, power: 12 }, pwrStep: 2, color: '#c084fc' },
    { id: 'rg2_m4', branch: 'mastery', tier: 4, prereq: 'rg2_m3', name: 'Soul Leech', desc: 'Dark blade cut stealing 45% of damage dealt as HP.', mp: 12, stm: 5, cd: 3, dmg: 1.14, type: 'dark', stat: 'agi', ratio: 1.0, special: 'drain', color: '#9333ea' },
    { id: 'rg2_m5', branch: 'mastery', tier: 5, prereq: 'rg2_m4', name: 'Eclipse Severance', desc: 'Instant dark-blade slash with high Crit scaling from AGI & LUK.', mp: 17, stm: 8, cd: 4, dmg: 1.48, type: 'dark', stat: 'luk', stat2: 'agi', ratio: 1.35, bonusCrit: 25, special: 'backstab', color: '#7e22ce' },
  ]),

  // ========================== 5. ARCANIST (15 SKILLS) ==========================
  mage: buildSkills('mage', [
    { id: 'mg_o1', branch: 'offense', tier: 1, name: 'Firebolt', desc: 'Ignite a foe with a focused flame bolt scaling with INT.', mp: 6, stm: 2, cd: 1, dmg: 1.04, type: 'fire', stat: 'int', ratio: 0.9, status: { type: 'burn', turns: 2, power: 6, chance: 0.45 }, color: '#f97316' },
    { id: 'mg_o2', branch: 'offense', tier: 2, prereq: 'mg_o1', name: 'Fireball', desc: 'Explosive sphere scorching all enemies with Burn (INT).', mp: 11, stm: 3, cd: 2, aoe: 2, dmg: 1.02, type: 'fire', stat: 'int', ratio: 0.95, status: { type: 'burn', turns: 3, power: 7, chance: 0.65 }, color: '#fb923c' },
    { id: 'mg_o3', branch: 'offense', tier: 3, prereq: 'mg_o2', name: 'Searing Lance', desc: 'Concentrated beam of plasma melting enemy armor (INT).', mp: 12, stm: 3, cd: 2, dmg: 1.24, type: 'fire', stat: 'int', ratio: 1.1, status: { type: 'armor_break', turns: 3, power: 16, chance: 0.7 }, color: '#ea580c' },
    { id: 'mg_o4', branch: 'offense', tier: 4, prereq: 'mg_o3', name: 'Inferno Pillar', desc: 'Erupting pillar of fire incinerating all foes with Burn.', mp: 16, stm: 4, cd: 3, aoe: 2, dmg: 1.22, type: 'fire', stat: 'int', ratio: 1.15, status: { type: 'burn', turns: 3, power: 10, chance: 0.8 }, color: '#ef4444' },
    { id: 'mg_o5', branch: 'offense', tier: 5, prereq: 'mg_o4', name: 'Meteor Cataclysm', desc: 'Summon a falling star crushing every enemy (scales steeply with INT).', mp: 22, stm: 5, cd: 4, aoe: 2, dmg: 1.46, type: 'fire', stat: 'int', ratio: 1.4, status: { type: 'burn', turns: 3, power: 13, chance: 0.9 }, color: '#dc2626' },
    { id: 'mg_t1', branch: 'tactical', tier: 1, name: 'Ice Shard', desc: 'Razor frost bolt scaling with INT that Slows the foe.', mp: 6, stm: 2, cd: 1, dmg: 0.98, type: 'ice', stat: 'int', ratio: 0.85, status: { type: 'slow', turns: 2, power: 15, chance: 0.75 }, color: '#38bdf8' },
    { id: 'mg_t2', branch: 'tactical', tier: 2, prereq: 'mg_t1', name: 'Frost Nova', desc: 'Glacial ring freezing all foes in ice (INT scaling).', mp: 11, stm: 3, cd: 3, aoe: 2, dmg: 0.92, type: 'ice', stat: 'int', ratio: 0.85, status: { type: 'freeze', turns: 1, power: 1, chance: 0.42 }, color: '#7dd3fc' },
    { id: 'mg_t3', branch: 'tactical', tier: 3, prereq: 'mg_t2', name: 'Chain Lightning', desc: 'Arcing thunderbolt across all enemies with Stun chance.', mp: 13, stm: 3, cd: 3, aoe: 2, dmg: 1.08, type: 'lightning', stat: 'int', ratio: 1.0, status: { type: 'stun', turns: 1, power: 1, chance: 0.35 }, color: '#facc15' },
    { id: 'mg_t4', branch: 'tactical', tier: 4, prereq: 'mg_t3', name: 'Glacial Spear', desc: 'Massive ice lance piercing one target with high Freeze chance.', mp: 15, stm: 4, cd: 3, dmg: 1.32, type: 'ice', stat: 'int', ratio: 1.2, status: { type: 'freeze', turns: 1, power: 1, chance: 0.6 }, color: '#0ea5e9' },
    { id: 'mg_t5', branch: 'tactical', tier: 5, prereq: 'mg_t4', name: 'Thunderstorm', desc: 'Call down relentless lightning bolts across the whole battlefield.', mp: 21, stm: 5, cd: 4, aoe: 2, dmg: 1.4, type: 'lightning', stat: 'int', ratio: 1.35, status: { type: 'stun', turns: 1, power: 1, chance: 0.45 }, color: '#fde047' },
    { id: 'mg_m1', branch: 'mastery', tier: 1, name: 'Mana Shield', desc: 'Conjure an arcane barrier scaled by INT (+46 base HP).', mp: 7, stm: 1, cd: 3, target: 'self', stat: 'int', ratio: 0.95, self: { type: 'shield', turns: 6, power: 46 }, pwrStep: 8, color: '#60a5fa' },
    { id: 'mg_m2', branch: 'mastery', tier: 2, prereq: 'mg_m1', name: 'Arcane Focus', desc: 'Empower spellcraft for +11% MAG (scales with INT) for 25s.', mp: 8, stm: 1, cd: 3, target: 'self', stat: 'int', ratio: 0.45, self: { type: 'buff_int', turns: 5, power: 11 }, pwrStep: 1, color: '#818cf8' },
    { id: 'mg_m3', branch: 'mastery', tier: 3, prereq: 'mg_m2', name: 'Astral Siphon', desc: 'Strike with pure magic while draining 45% damage as HP.', mp: 11, stm: 2, cd: 3, dmg: 1.06, type: 'magic', stat: 'wis', ratio: 0.95, special: 'drain', color: '#a78bfa' },
    { id: 'mg_m4', branch: 'mastery', tier: 4, prereq: 'mg_m3', name: 'Spellweave Ward', desc: 'Arcane Shield scaled by WIS & INT (+65 base HP).', mp: 14, stm: 2, cd: 4, target: 'self', stat: 'wis', ratio: 1.15, self: { type: 'shield', turns: 6, power: 65 }, pwrStep: 10, color: '#6366f1' },
    { id: 'mg_m5', branch: 'mastery', tier: 5, prereq: 'mg_m4', name: 'Arcane Singularity', desc: 'Collapse space upon all foes, inflicting Curse & pure magic damage.', mp: 22, stm: 4, cd: 4, aoe: 2, dmg: 1.42, type: 'magic', stat: 'int', ratio: 1.38, status: { type: 'curse', turns: 3, power: 22, chance: 0.85 }, color: '#c084fc' },
  ]),

  // ========================== 6. CLERIC (15 SKILLS) ==========================
  cleric: buildSkills('cleric', [
    { id: 'cl_o1', branch: 'offense', tier: 1, name: 'Holy Mend', desc: 'Restore HP to self & allies scaling strongly with WIS.', mp: 7, stm: 1, cd: 1, target: 'self', stat: 'wis', ratio: 1.3, heal: 24, healStep: 8, special: 'party_buff', color: '#4ade80' },
    { id: 'cl_o2', branch: 'offense', tier: 2, prereq: 'cl_o1', name: 'Purify Grace', desc: 'Heal HP scaled by WIS & cleanse Poison, Burn, Bleed, Curse.', mp: 9, stm: 1, cd: 2, target: 'self', stat: 'wis', ratio: 1.15, heal: 22, healStep: 7, special: 'purify', color: '#86efac' },
    { id: 'cl_o3', branch: 'offense', tier: 3, prereq: 'cl_o2', name: 'Sanctuary Hymn', desc: 'Party-wide healing wave + +15% DEF buff (scales with WIS).', mp: 13, stm: 2, cd: 3, target: 'self', stat: 'wis', ratio: 1.35, heal: 28, healStep: 8, self: { type: 'buff_def', turns: 5, power: 15 }, special: 'party_buff', color: '#34d399' },
    { id: 'cl_o4', branch: 'offense', tier: 4, prereq: 'cl_o3', name: 'Seraphic Barrier', desc: 'Heal and wrap yourself in a radiant Shield scaled by WIS (+65 base).', mp: 15, stm: 2, cd: 4, target: 'self', stat: 'wis', ratio: 1.15, heal: 24, self: { type: 'shield', turns: 6, power: 65 }, pwrStep: 10, color: '#a7f3d0' },
    { id: 'cl_o5', branch: 'offense', tier: 5, prereq: 'cl_o4', name: 'Miracle of Valdris', desc: 'Massive restorative burst for you & party, cleansing all debuffs.', mp: 20, stm: 3, cd: 5, target: 'self', stat: 'wis', ratio: 1.85, heal: 48, healStep: 11, special: 'purify', color: '#fef08a' },
    { id: 'cl_t1', branch: 'tactical', tier: 1, name: 'Radiant Smite', desc: 'Call down sacred light scaling with WIS (+35% vs Undead).', mp: 6, stm: 2, cd: 1, dmg: 1.0, type: 'holy', stat: 'wis', ratio: 0.9, color: '#fde047' },
    { id: 'cl_t2', branch: 'tactical', tier: 2, prereq: 'cl_t1', name: 'Blinding Flash', desc: 'Sacred flash searing a foe with Stun chance (WIS).', mp: 9, stm: 2, cd: 3, dmg: 0.96, type: 'holy', stat: 'wis', ratio: 0.85, status: { type: 'stun', turns: 1, power: 1, chance: 0.45 }, color: '#fef9c3' },
    { id: 'cl_t3', branch: 'tactical', tier: 3, prereq: 'cl_t2', name: 'Solar Flare', desc: 'Radiant burst hitting all enemies and inflicting Burn.', mp: 12, stm: 3, cd: 3, aoe: 2, dmg: 1.04, type: 'holy', stat: 'wis', ratio: 0.95, status: { type: 'burn', turns: 3, power: 7, chance: 0.7 }, color: '#facc15' },
    { id: 'cl_t4', branch: 'tactical', tier: 4, prereq: 'cl_t3', name: 'Hammer of Dawn', desc: 'Crushing holy strike shattering enemy defense (-20% DEF).', mp: 15, stm: 4, cd: 3, dmg: 1.28, type: 'holy', stat: 'wis', ratio: 1.15, status: { type: 'armor_break', turns: 3, power: 20, chance: 0.8 }, color: '#eab308' },
    { id: 'cl_t5', branch: 'tactical', tier: 5, prereq: 'cl_t4', name: 'Heavenly Wrath', desc: 'Pillars of judgment striking every foe (scales heavily with WIS).', mp: 20, stm: 5, cd: 4, aoe: 2, dmg: 1.38, type: 'holy', stat: 'wis', ratio: 1.35, status: { type: 'burn', turns: 3, power: 10, chance: 0.85 }, color: '#fbbf24' },
    { id: 'cl_m1', branch: 'mastery', tier: 1, name: 'Divine Shield', desc: 'Blessing that raises DEF% for 25s (scales with WIS).', mp: 6, stm: 1, cd: 3, target: 'self', stat: 'wis', ratio: 0.5, self: { type: 'buff_def', turns: 5, power: 18 }, pwrStep: 3, color: '#93c5fd' },
    { id: 'cl_m2', branch: 'mastery', tier: 2, prereq: 'cl_m1', name: 'Blessing of Valor', desc: 'Grant +11% ATK & rally party (scales with WIS).', mp: 8, stm: 1, cd: 3, target: 'self', stat: 'wis', ratio: 0.4, self: { type: 'buff_str', turns: 5, power: 11 }, pwrStep: 1, special: 'party_buff', color: '#60a5fa' },
    { id: 'cl_m3', branch: 'mastery', tier: 3, prereq: 'cl_m2', name: 'Enlightenment', desc: 'Empower spellcraft for +12% MAG (scales with WIS).', mp: 9, stm: 1, cd: 3, target: 'self', stat: 'wis', ratio: 0.45, self: { type: 'buff_int', turns: 5, power: 12 }, pwrStep: 1, color: '#818cf8' },
    { id: 'cl_m4', branch: 'mastery', tier: 4, prereq: 'cl_m3', name: 'Exorcism Seal', desc: 'Bind an enemy with holy Curse (-20% ATK) & holy damage.', mp: 12, stm: 2, cd: 3, dmg: 1.12, type: 'holy', stat: 'wis', ratio: 1.0, status: { type: 'curse', turns: 3, power: 20, chance: 0.85 }, color: '#fcd34d' },
    { id: 'cl_m5', branch: 'mastery', tier: 5, prereq: 'cl_m4', name: 'Aegis of Light', desc: 'Grand blessing granting Shield (+74 base) + healing to party.', mp: 19, stm: 3, cd: 5, target: 'self', stat: 'wis', ratio: 1.2, heal: 30, self: { type: 'shield', turns: 6, power: 74 }, pwrStep: 11, special: 'party_buff', color: '#fef3c7' },
  ]),

  // ========================== 7. ALCHEMIST (15 SKILLS) ==========================
  alchemist: buildSkills('alchemist', [
    { id: 'al_o1', branch: 'offense', tier: 1, name: 'Alchemical Fire', desc: 'Hurl an incendiary flask hitting all foes with Burn (INT).', mp: 7, stm: 4, cd: 2, aoe: 2, dmg: 0.9, type: 'fire', stat: 'int', ratio: 0.85, status: { type: 'burn', turns: 3, power: 7, chance: 0.75 }, color: '#fb923c' },
    { id: 'al_o2', branch: 'offense', tier: 2, prereq: 'al_o1', name: 'Brimstone Bomb', desc: 'Focused blast scaling with INT that cracks enemy armor.', mp: 9, stm: 4, cd: 2, dmg: 1.12, type: 'fire', stat: 'int', ratio: 0.95, status: { type: 'armor_break', turns: 3, power: 16, chance: 0.75 }, color: '#f97316' },
    { id: 'al_o3', branch: 'offense', tier: 3, prereq: 'al_o2', name: 'Frost Vial', desc: 'Liquid nitrogen flask chilling all enemies with Freeze chance.', mp: 12, stm: 5, cd: 3, aoe: 2, dmg: 0.96, type: 'ice', stat: 'int', ratio: 0.9, status: { type: 'freeze', turns: 1, power: 1, chance: 0.4 }, color: '#38bdf8' },
    { id: 'al_o4', branch: 'offense', tier: 4, prereq: 'al_o3', name: 'Shock Flask', desc: 'Voltaic grenade shocking a foe with Stun & high INT damage.', mp: 14, stm: 5, cd: 3, dmg: 1.28, type: 'lightning', stat: 'int', ratio: 1.15, status: { type: 'stun', turns: 1, power: 1, chance: 0.5 }, color: '#facc15' },
    { id: 'al_o5', branch: 'offense', tier: 5, prereq: 'al_o4', name: 'Solar Crucible', desc: 'Cataclysmic alchemical explosion burning every enemy.', mp: 19, stm: 7, cd: 4, aoe: 2, dmg: 1.38, type: 'fire', stat: 'int', ratio: 1.32, status: { type: 'burn', turns: 3, power: 12, chance: 0.9 }, color: '#ef4444' },
    { id: 'al_t1', branch: 'tactical', tier: 1, name: 'Venom Vial', desc: 'Shatter a toxic flask inflicting Poison (scales with INT).', mp: 6, stm: 3, cd: 1, dmg: 0.9, type: 'poison', stat: 'int', ratio: 0.8, status: { type: 'poison', turns: 3, power: 8, chance: 0.9 }, color: '#4ade80' },
    { id: 'al_t2', branch: 'tactical', tier: 2, prereq: 'al_t1', name: 'Acid Mist', desc: 'Corrosive cloud melting all enemies (-18% DEF Armor Break).', mp: 10, stm: 4, cd: 3, aoe: 2, dmg: 0.88, type: 'poison', stat: 'int', ratio: 0.85, status: { type: 'armor_break', turns: 3, power: 18, chance: 0.85 }, color: '#a3e635' },
    { id: 'al_t3', branch: 'tactical', tier: 3, prereq: 'al_t2', name: 'Blight Concoction', desc: 'Crippling fumes inflicting Curse (-18% ATK) & Poison.', mp: 11, stm: 4, cd: 3, dmg: 1.06, type: 'poison', stat: 'int', ratio: 0.95, status: { type: 'curse', turns: 3, power: 18, chance: 0.85 }, status2: { type: 'poison', turns: 3, power: 9, chance: 0.85 }, color: '#22c55e' },
    { id: 'al_t4', branch: 'tactical', tier: 4, prereq: 'al_t3', name: 'Vitriol Barrage', desc: 'Acidic canister shower hitting all enemies with heavy corrosion.', mp: 15, stm: 6, cd: 3, aoe: 2, dmg: 1.18, type: 'poison', stat: 'int', ratio: 1.1, status: { type: 'armor_break', turns: 3, power: 22, chance: 0.85 }, color: '#84cc16' },
    { id: 'al_t5', branch: 'tactical', tier: 5, prereq: 'al_t4', name: 'Plague Sovereign', desc: 'Ultimate toxic detonation poisoning every enemy severely.', mp: 19, stm: 7, cd: 4, aoe: 2, dmg: 1.32, type: 'poison', stat: 'int', ratio: 1.25, status: { type: 'poison', turns: 4, power: 13, chance: 0.95 }, color: '#16a34a' },
    { id: 'al_m1', branch: 'mastery', tier: 1, name: 'Combat Elixir', desc: 'Drink an instant tonic healing HP (WIS) & boosting +9% ATK.', mp: 7, stm: 2, cd: 3, target: 'self', stat: 'wis', ratio: 0.9, heal: 22, healStep: 6, self: { type: 'buff_str', turns: 5, power: 9 }, pwrStep: 1, color: '#34d399' },
    { id: 'al_m2', branch: 'mastery', tier: 2, prereq: 'al_m1', name: 'Panacea Tonic', desc: 'Cleanse all debuffs and heal HP scaled by WIS.', mp: 9, stm: 2, cd: 3, target: 'self', stat: 'wis', ratio: 1.2, heal: 24, healStep: 7, special: 'purify', color: '#2dd4bf' },
    { id: 'al_m3', branch: 'mastery', tier: 3, prereq: 'al_m2', name: 'Quicksilver Brew', desc: 'Alchemical stimulant granting +12% AGI & light Dodge% scaled by DEX.', mp: 9, stm: 2, cd: 3, target: 'self', stat: 'dex', ratio: 0.4, self: { type: 'buff_agi', turns: 5, power: 12 }, pwrStep: 2, color: '#38bdf8' },
    { id: 'al_m4', branch: 'mastery', tier: 4, prereq: 'al_m3', name: 'Aether Infusion', desc: 'Surge of arcane vapor granting +13% MAG scaled by INT.', mp: 11, stm: 2, cd: 3, target: 'self', stat: 'int', ratio: 0.45, self: { type: 'buff_int', turns: 5, power: 13 }, pwrStep: 1, color: '#a855f7' },
    { id: 'al_m5', branch: 'mastery', tier: 5, prereq: 'al_m4', name: 'Philosopher Elixir', desc: 'Masterwork draught restoring high HP + Shield (+68 base, WIS).', mp: 18, stm: 3, cd: 5, target: 'self', stat: 'wis', ratio: 1.15, heal: 40, healStep: 10, self: { type: 'shield', turns: 6, power: 68 }, pwrStep: 10, color: '#fbbf24' },
  ]),

  // ========================== 8. NECROMANCER (15 SKILLS) ==========================
  necromancer: buildSkills('necromancer', [
    { id: 'nc_o1', branch: 'offense', tier: 1, name: 'Soul Siphon', desc: 'Drain dark essence scaled by INT, healing 45% of damage dealt.', mp: 7, stm: 2, cd: 1, dmg: 0.98, type: 'dark', stat: 'int', ratio: 0.85, special: 'drain', color: '#9333ea' },
    { id: 'nc_o2', branch: 'offense', tier: 2, prereq: 'nc_o1', name: 'Shadow Bolt', desc: 'Piercing bolt of abyssal magic scaling with INT.', mp: 8, stm: 2, cd: 1, dmg: 1.12, type: 'dark', stat: 'int', ratio: 0.95, color: '#a855f7' },
    { id: 'nc_o3', branch: 'offense', tier: 3, prereq: 'nc_o2', name: 'Death Coil', desc: 'Corrupting wave striking a foe & draining life (INT).', mp: 12, stm: 3, cd: 2, dmg: 1.2, type: 'dark', stat: 'int', ratio: 1.05, special: 'drain', color: '#7e22ce' },
    { id: 'nc_o4', branch: 'offense', tier: 4, prereq: 'nc_o3', name: 'Abyssal Nova', desc: 'Detonate necrotic energy over every foe, spreading Curse.', mp: 16, stm: 4, cd: 3, aoe: 2, dmg: 1.2, type: 'dark', stat: 'int', ratio: 1.15, status: { type: 'curse', turns: 3, power: 18, chance: 0.75 }, color: '#6b21a8' },
    { id: 'nc_o5', branch: 'offense', tier: 5, prereq: 'nc_o4', name: 'Reaper Scythe', desc: 'Colossal spectral scythe cleaving all enemies & draining life.', mp: 22, stm: 5, cd: 4, aoe: 2, dmg: 1.4, type: 'dark', stat: 'int', ratio: 1.35, special: 'drain', color: '#581c87' },
    { id: 'nc_t1', branch: 'tactical', tier: 1, name: 'Raise Skeleton', desc: 'Summon a Skeletal Warrior (power scales with WIS & Rank).', mp: 12, stm: 4, cd: 4, target: 'self', stat: 'wis', ratio: 0.9, pwrStep: 6, special: 'summon_skeleton', color: '#c4b5fd' },
    { id: 'nc_t2', branch: 'tactical', tier: 2, prereq: 'nc_t1', name: 'Bone Shield', desc: 'Orbiting bone ward absorbing HP scaled by WIS (+52 base).', mp: 8, stm: 2, cd: 3, target: 'self', stat: 'wis', ratio: 1.0, self: { type: 'shield', turns: 6, power: 52 }, pwrStep: 9, color: '#d8b4fe' },
    { id: 'nc_t3', branch: 'tactical', tier: 3, prereq: 'nc_t2', name: 'Bone Spear', desc: 'Impale a foe with jagged bone, inflicting Bleed & Armor Break.', mp: 11, stm: 3, cd: 2, dmg: 1.18, type: 'dark', stat: 'int', ratio: 1.05, status: { type: 'armor_break', turns: 3, power: 18, chance: 0.75 }, status2: { type: 'bleed', turns: 3, power: 9, chance: 0.8 }, color: '#e9d5ff' },
    { id: 'nc_t4', branch: 'tactical', tier: 4, prereq: 'nc_t3', name: 'Undead Command', desc: 'Empower undead & party with +12% ATK, +11% MAG & heal (WIS).', mp: 13, stm: 3, cd: 4, target: 'self', stat: 'wis', ratio: 0.75, heal: 20, self: { type: 'buff_str', turns: 5, power: 12 }, self2: { type: 'buff_int', turns: 5, power: 11 }, pwrStep: 1, special: 'party_buff', color: '#a78bfa' },
    { id: 'nc_t5', branch: 'tactical', tier: 5, prereq: 'nc_t4', name: 'Graveyard Eruption', desc: 'Skeletal hands erupt beneath every foe, dealing dark damage & Slow.', mp: 19, stm: 5, cd: 4, aoe: 2, dmg: 1.32, type: 'dark', stat: 'wis', ratio: 1.25, status: { type: 'slow', turns: 3, power: 20, chance: 0.85 }, color: '#8b5cf6' },
    { id: 'nc_m1', branch: 'mastery', tier: 1, name: 'Withering Curse', desc: 'Hex a foe with Curse (-16% ATK & MAG) for 12s.', mp: 7, stm: 2, cd: 2, dmg: 0.84, type: 'dark', stat: 'int', ratio: 0.75, status: { type: 'curse', turns: 4, power: 16, chance: 0.9 }, color: '#c084fc' },
    { id: 'nc_m2', branch: 'mastery', tier: 2, prereq: 'nc_m1', name: 'Plague Hex', desc: 'Rotting hex inflicting severe Poison scaled by INT.', mp: 9, stm: 2, cd: 2, dmg: 0.92, type: 'poison', stat: 'int', ratio: 0.85, status: { type: 'poison', turns: 4, power: 9, chance: 0.9 }, color: '#4ade80' },
    { id: 'nc_m3', branch: 'mastery', tier: 3, prereq: 'nc_m2', name: 'Rime of the Crypt', desc: 'Deathly chill striking a foe with Freeze chance (INT).', mp: 11, stm: 3, cd: 3, dmg: 1.08, type: 'ice', stat: 'int', ratio: 0.95, status: { type: 'freeze', turns: 1, power: 1, chance: 0.5 }, color: '#38bdf8' },
    { id: 'nc_m4', branch: 'mastery', tier: 4, prereq: 'nc_m3', name: 'Dark Pact', desc: 'Channel forbidden lore for +14% MAG (scales with INT).', mp: 11, stm: 2, cd: 3, target: 'self', stat: 'int', ratio: 0.45, self: { type: 'buff_int', turns: 5, power: 14 }, pwrStep: 2, color: '#9333ea' },
    { id: 'nc_m5', branch: 'mastery', tier: 5, prereq: 'nc_m4', name: 'Lich Dominion', desc: 'All-consuming curse storm draining foes & granting Bone Shield.', mp: 21, stm: 5, cd: 4, aoe: 2, dmg: 1.36, type: 'dark', stat: 'int', ratio: 1.15, status: { type: 'curse', turns: 3, power: 24, chance: 0.9 }, self: { type: 'shield', turns: 5, power: 58 }, pwrStep: 9, special: 'drain', color: '#4c1d95' },
  ]),

  // ========================== 9. RUNESMITH (15 SKILLS) ==========================
  blacksmith: buildSkills('blacksmith', [
    { id: 'bs_o1', branch: 'offense', tier: 1, name: 'Armor Crush', desc: 'Warhammer smash shattering armor (-18% DEF) scaled by STR.', mp: 6, stm: 5, cd: 1, dmg: 1.0, type: 'physical', stat: 'str', ratio: 0.85, status: { type: 'armor_break', turns: 3, power: 18, chance: 0.85 }, color: '#fb923c' },
    { id: 'bs_o2', branch: 'offense', tier: 2, prereq: 'bs_o1', name: 'Anvil Slam', desc: 'Bone-rattling hammer blow with Stun chance (STR).', mp: 8, stm: 6, cd: 2, dmg: 1.1, type: 'physical', stat: 'str', ratio: 0.95, status: { type: 'stun', turns: 1, power: 1, chance: 0.45 }, color: '#f97316' },
    { id: 'bs_o3', branch: 'offense', tier: 3, prereq: 'bs_o2', name: 'Sundering Blow', desc: 'Heavy cleave hitting all enemies and cracking armor.', mp: 12, stm: 7, cd: 3, aoe: 2, dmg: 1.04, type: 'physical', stat: 'str', ratio: 0.95, status: { type: 'armor_break', turns: 3, power: 20, chance: 0.75 }, color: '#ea580c' },
    { id: 'bs_o4', branch: 'offense', tier: 4, prereq: 'bs_o3', name: 'Colossus Hammer', desc: 'Earth-shattering single blow scaling steeply with STR.', mp: 15, stm: 8, cd: 3, dmg: 1.38, type: 'physical', stat: 'str', ratio: 1.25, color: '#c2410c' },
    { id: 'bs_o5', branch: 'offense', tier: 5, prereq: 'bs_o4', name: 'Worldbreaker', desc: 'Mythic runehammer smash crushing all enemies with Stun.', mp: 20, stm: 10, cd: 4, aoe: 2, dmg: 1.36, type: 'physical', stat: 'str', ratio: 1.3, status: { type: 'stun', turns: 1, power: 1, chance: 0.45 }, color: '#9a3412' },
    { id: 'bs_t1', branch: 'tactical', tier: 1, name: 'Molten Strike', desc: 'Superheated hammer blow scorching the foe with Burn.', mp: 7, stm: 5, cd: 2, dmg: 1.04, type: 'fire', stat: 'str', ratio: 0.85, status: { type: 'burn', turns: 3, power: 8, chance: 0.8 }, color: '#ef4444' },
    { id: 'bs_t2', branch: 'tactical', tier: 2, prereq: 'bs_t1', name: 'Cinder Wave', desc: 'Blast molten sparks across every enemy with Burn.', mp: 11, stm: 6, cd: 3, aoe: 2, dmg: 0.96, type: 'fire', stat: 'str', ratio: 0.9, status: { type: 'burn', turns: 3, power: 8, chance: 0.75 }, color: '#f87171' },
    { id: 'bs_t3', branch: 'tactical', tier: 3, prereq: 'bs_t2', name: 'Magma Quake', desc: 'Slam magma fissures under a foe, dealing fire damage & Slow.', mp: 12, stm: 6, cd: 3, dmg: 1.2, type: 'fire', stat: 'vit', ratio: 1.05, status: { type: 'slow', turns: 3, power: 18, chance: 0.8 }, color: '#dc2626' },
    { id: 'bs_t4', branch: 'tactical', tier: 4, prereq: 'bs_t3', name: 'Storm Rune', desc: 'Discharge a lightning rune across all foes (STR/INT).', mp: 15, stm: 6, cd: 3, aoe: 2, dmg: 1.16, type: 'lightning', stat: 'str', stat2: 'int', ratio: 1.05, status: { type: 'stun', turns: 1, power: 1, chance: 0.35 }, color: '#facc15' },
    { id: 'bs_t5', branch: 'tactical', tier: 5, prereq: 'bs_t4', name: 'Volcanic Forge', desc: 'Unleash primordial forgefire across all foes with heavy Burn.', mp: 20, stm: 9, cd: 4, aoe: 2, dmg: 1.38, type: 'fire', stat: 'str', ratio: 1.32, status: { type: 'burn', turns: 3, power: 13, chance: 0.9 }, color: '#b91c1c' },
    { id: 'bs_m1', branch: 'mastery', tier: 1, name: 'Temper Steel', desc: 'Inscribe battle runes for +11% ATK (scales with STR).', mp: 6, stm: 3, cd: 3, target: 'self', stat: 'str', ratio: 0.4, self: { type: 'buff_str', turns: 5, power: 11 }, pwrStep: 1, color: '#fbbf24' },
    { id: 'bs_m2', branch: 'mastery', tier: 2, prereq: 'bs_m1', name: 'Iron Plate Rune', desc: 'Harden armor for +22% DEF (scales with VIT) for 25s.', mp: 7, stm: 3, cd: 3, target: 'self', stat: 'vit', ratio: 0.55, self: { type: 'buff_def', turns: 5, power: 22 }, pwrStep: 3, color: '#94a3b8' },
    { id: 'bs_m3', branch: 'mastery', tier: 3, prereq: 'bs_m2', name: 'Runic Aegis', desc: 'Activate a forge barrier absorbing HP scaled by VIT (+58 base).', mp: 10, stm: 3, cd: 3, target: 'self', stat: 'vit', ratio: 1.05, self: { type: 'shield', turns: 6, power: 58 }, pwrStep: 9, color: '#60a5fa' },
    { id: 'bs_m4', branch: 'mastery', tier: 4, prereq: 'bs_m3', name: 'Artisan Rally', desc: 'Reinforce party gear: heal HP + +18% DEF (VIT).', mp: 14, stm: 4, cd: 4, target: 'self', stat: 'vit', ratio: 1.0, heal: 22, self: { type: 'buff_def', turns: 5, power: 18 }, special: 'party_buff', color: '#f59e0b' },
    { id: 'bs_m5', branch: 'mastery', tier: 5, prereq: 'bs_m4', name: 'Titan Forge Ward', desc: 'Master rune granting sturdy Shield scaled by VIT (+75 base).', mp: 18, stm: 5, cd: 5, target: 'self', stat: 'vit', ratio: 1.2, self: { type: 'shield', turns: 6, power: 75 }, pwrStep: 11, color: '#fde047' },
  ]),

  // ========================== 10. MINSTREL (15 SKILLS) ==========================
  bard: buildSkills('bard', [
    { id: 'bd_o1', branch: 'offense', tier: 1, name: 'War Ballad', desc: 'Inspiring song granting +11% ATK to self & party (WIS/LUK).', mp: 6, stm: 2, cd: 3, target: 'self', stat: 'wis', stat2: 'luk', ratio: 0.4, self: { type: 'buff_str', turns: 5, power: 11 }, pwrStep: 1, special: 'party_buff', color: '#f472b6' },
    { id: 'bd_o2', branch: 'offense', tier: 2, prereq: 'bd_o1', name: 'Soothing Aria', desc: 'Melodic recovery restoring HP to self & party (WIS).', mp: 8, stm: 2, cd: 2, target: 'self', stat: 'wis', ratio: 1.2, heal: 22, healStep: 7, special: 'party_buff', color: '#4ade80' },
    { id: 'bd_o3', branch: 'offense', tier: 3, prereq: 'bd_o2', name: 'Ballad of Celerity', desc: 'Quickstep tempo raising AGI & light Dodge% for 25s (AGI).', mp: 9, stm: 2, cd: 3, target: 'self', stat: 'agi', ratio: 0.4, self: { type: 'buff_agi', turns: 5, power: 12 }, pwrStep: 2, special: 'party_buff', color: '#38bdf8' },
    { id: 'bd_o4', branch: 'offense', tier: 4, prereq: 'bd_o3', name: 'Anthem of Iron', desc: 'Heroic chorus granting +22% DEF & cleansing debuffs.', mp: 12, stm: 2, cd: 3, target: 'self', stat: 'wis', ratio: 0.55, heal: 18, self: { type: 'buff_def', turns: 5, power: 22 }, special: 'purify', color: '#60a5fa' },
    { id: 'bd_o5', branch: 'offense', tier: 5, prereq: 'bd_o4', name: 'Grand Symphony', desc: 'Masterwork finale healing party heavily & raising a Shield (+68 base).', mp: 18, stm: 3, cd: 5, target: 'self', stat: 'wis', ratio: 1.15, heal: 34, healStep: 9, self: { type: 'shield', turns: 6, power: 68 }, pwrStep: 10, special: 'party_buff', color: '#f9a8d4' },
    { id: 'bd_t1', branch: 'tactical', tier: 1, name: 'Discordant Chord', desc: 'Sonic blast damaging a foe & inflicting Curse (-16% ATK).', mp: 6, stm: 3, cd: 2, dmg: 0.94, type: 'magic', stat: 'luk', ratio: 0.85, status: { type: 'curse', turns: 3, power: 16, chance: 0.85 }, color: '#c084fc' },
    { id: 'bd_t2', branch: 'tactical', tier: 2, prereq: 'bd_t1', name: 'Lullaby Note', desc: 'Mesmerizing tune slowing the enemy and disrupting tempo.', mp: 8, stm: 3, cd: 2, dmg: 0.9, type: 'magic', stat: 'wis', ratio: 0.8, status: { type: 'slow', turns: 3, power: 18, chance: 0.85 }, color: '#a78bfa' },
    { id: 'bd_t3', branch: 'tactical', tier: 3, prereq: 'bd_t2', name: 'Shattering Crescendo', desc: 'Resonant wave hitting all foes & cracking armor (-18% DEF).', mp: 12, stm: 4, cd: 3, aoe: 2, dmg: 1.0, type: 'magic', stat: 'luk', ratio: 0.95, status: { type: 'armor_break', turns: 3, power: 18, chance: 0.8 }, color: '#ec4899' },
    { id: 'bd_t4', branch: 'tactical', tier: 4, prereq: 'bd_t3', name: 'Deafening Shriek', desc: 'Piercing acoustic burst across all foes with Stun chance.', mp: 14, stm: 5, cd: 3, aoe: 2, dmg: 1.08, type: 'lightning', stat: 'luk', ratio: 1.0, status: { type: 'stun', turns: 1, power: 1, chance: 0.4 }, color: '#f43f5e' },
    { id: 'bd_t5', branch: 'tactical', tier: 5, prereq: 'bd_t4', name: 'Requiem of Ruin', desc: 'Haunting finale dealing heavy AoE magic damage & Curse.', mp: 19, stm: 5, cd: 4, aoe: 2, dmg: 1.34, type: 'dark', stat: 'luk', ratio: 1.25, status: { type: 'curse', turns: 3, power: 22, chance: 0.9 }, color: '#be185d' },
    { id: 'bd_m1', branch: 'mastery', tier: 1, name: 'Gilded Toss', desc: 'Fling weighted gold coins for crisp damage + steal Gold (LUK).', mp: 5, stm: 3, cd: 1, dmg: 0.98, type: 'physical', stat: 'luk', ratio: 0.9, special: 'gold_steal', color: '#fbbf24' },
    { id: 'bd_m2', branch: 'mastery', tier: 2, prereq: 'bd_m1', name: 'Fortune Aria', desc: 'Lucky hymn boosting +12% MAG (scales with LUK).', mp: 8, stm: 2, cd: 3, target: 'self', stat: 'luk', ratio: 0.45, self: { type: 'buff_int', turns: 5, power: 12 }, pwrStep: 1, color: '#fcd34d' },
    { id: 'bd_m3', branch: 'mastery', tier: 3, prereq: 'bd_m2', name: 'Siren Drain', desc: 'Enchanting chord siphoning 45% of damage dealt as HP.', mp: 11, stm: 3, cd: 3, dmg: 1.08, type: 'magic', stat: 'luk', ratio: 0.95, special: 'drain', color: '#e879f9' },
    { id: 'bd_m4', branch: 'mastery', tier: 4, prereq: 'bd_m3', name: 'Golden Jackpot', desc: 'High-stakes lucky strike scaling steeply with LUK + Gold steal.', mp: 14, stm: 5, cd: 3, dmg: 1.34, type: 'physical', stat: 'luk', ratio: 1.25, special: 'gold_steal', color: '#f59e0b' },
    { id: 'bd_m5', branch: 'mastery', tier: 5, prereq: 'bd_m4', name: 'Encore of Legends', desc: 'Dazzling starlight performance blasting all foes with LUK.', mp: 19, stm: 6, cd: 4, aoe: 2, dmg: 1.36, type: 'holy', stat: 'luk', ratio: 1.3, special: 'gold_steal', color: '#fde047' },
  ]),

  // ========================== 11. RONIN (15 SKILLS) ==========================
  ronin: buildSkills('ronin', [
    // Iaido Blade (Offense)
    { id: 'rn_o1', branch: 'offense', tier: 1, name: 'Iai Flash', desc: 'Lightning-fast katana unsheathe slash scaling with DEX & STR.', mp: 5, stm: 4, cd: 1, dmg: 1.06, type: 'physical', stat: 'dex', stat2: 'str', ratio: 0.9, bonusCrit: 10, color: '#fb7185' },
    { id: 'rn_o2', branch: 'offense', tier: 2, prereq: 'rn_o1', name: 'Crimson Draw', desc: 'Twin cross-cut inflicting deep Bleed scaled by DEX.', mp: 8, stm: 5, cd: 2, dmg: 1.14, type: 'physical', stat: 'dex', ratio: 0.96, status: { type: 'bleed', turns: 3, power: 10, chance: 0.85 }, color: '#f43f5e' },
    { id: 'rn_o3', branch: 'offense', tier: 3, prereq: 'rn_o2', name: 'Crescent Sweep', desc: 'Wide moon-arc katana wave cleaving nearby foes.', mp: 11, stm: 6, cd: 2, aoe: 2, dmg: 1.02, type: 'physical', stat: 'str', stat2: 'dex', ratio: 0.94, color: '#fda4af' },
    { id: 'rn_o4', branch: 'offense', tier: 4, prereq: 'rn_o3', name: 'Gale Severance', desc: 'Compressed wind-blade slash piercing armor (-20% DEF).', mp: 14, stm: 7, cd: 3, dmg: 1.36, type: 'physical', stat: 'dex', ratio: 1.22, status: { type: 'armor_break', turns: 3, power: 20, chance: 0.85 }, color: '#e11d48' },
    { id: 'rn_o5', branch: 'offense', tier: 5, prereq: 'rn_o4', name: 'Sakura Tempest', desc: 'Whirling blossom storm slicing all foes with Bleed & high Crit.', mp: 19, stm: 9, cd: 4, aoe: 2, dmg: 1.42, type: 'physical', stat: 'dex', stat2: 'agi', ratio: 1.32, bonusCrit: 18, status: { type: 'bleed', turns: 3, power: 12, chance: 0.9 }, color: '#f472b6' },
    // Yumi & Yari (Tactical)
    { id: 'rn_t1', branch: 'tactical', tier: 1, name: 'Yari Thrust', desc: 'Long-reach spear lunge that pierces guard & Slows the foe.', mp: 6, stm: 4, cd: 2, dmg: 1.0, type: 'physical', stat: 'str', ratio: 0.86, status: { type: 'slow', turns: 3, power: 16, chance: 0.8 }, color: '#38bdf8' },
    { id: 'rn_t2', branch: 'tactical', tier: 2, prereq: 'rn_t1', name: 'Kyudo Piercer', desc: 'Disciplined war-bow arrow flying far with sharp DEX precision.', mp: 8, stm: 4, cd: 2, dmg: 1.12, type: 'physical', stat: 'dex', ratio: 0.95, bonusCrit: 12, color: '#7dd3fc' },
    { id: 'rn_t3', branch: 'tactical', tier: 3, prereq: 'rn_t2', name: 'Dragonfang Spear', desc: 'Vaulting spear strike shattering armor (-22% DEF) & Stun chance.', mp: 11, stm: 6, cd: 3, dmg: 1.18, type: 'physical', stat: 'str', stat2: 'dex', ratio: 1.02, status: { type: 'armor_break', turns: 3, power: 22, chance: 0.8 }, status2: { type: 'stun', turns: 1, power: 1, chance: 0.4 }, color: '#0ea5e9' },
    { id: 'rn_t4', branch: 'tactical', tier: 4, prereq: 'rn_t3', name: 'Thunderbolt Arrow', desc: 'Storm-charged yumi shaft bursting across foes with lightning.', mp: 14, stm: 6, cd: 3, aoe: 2, dmg: 1.14, type: 'lightning', stat: 'dex', ratio: 1.05, status: { type: 'stun', turns: 1, power: 1, chance: 0.42 }, color: '#facc15' },
    { id: 'rn_t5', branch: 'tactical', tier: 5, prereq: 'rn_t4', name: 'Heavenly Volley', desc: 'Unleashes a hail of spirit arrows & wind lances across all foes.', mp: 18, stm: 8, cd: 4, aoe: 2, dmg: 1.36, type: 'physical', stat: 'dex', stat2: 'str', ratio: 1.28, status: { type: 'armor_break', turns: 3, power: 22, chance: 0.85 }, color: '#bae6fd' },
    // Kaze Stance (Mastery)
    { id: 'rn_m1', branch: 'mastery', tier: 1, name: 'Stillwater Focus', desc: 'Calm battle breath granting +11% ATK for 25s (scales with DEX).', mp: 6, stm: 2, cd: 3, target: 'self', stat: 'dex', ratio: 0.4, self: { type: 'buff_str', turns: 5, power: 11 }, pwrStep: 1, color: '#fbbf24' },
    { id: 'rn_m2', branch: 'mastery', tier: 2, prereq: 'rn_m1', name: 'Kaze Footwork', desc: 'Wind-stride stance raising AGI & movement rhythm (scales with AGI).', mp: 7, stm: 3, cd: 3, target: 'self', stat: 'agi', ratio: 0.4, self: { type: 'buff_agi', turns: 5, power: 12 }, pwrStep: 2, color: '#2dd4bf' },
    { id: 'rn_m3', branch: 'mastery', tier: 3, prereq: 'rn_m2', name: 'Iron Will Breath', desc: 'Center mind & body to restore HP (WIS/VIT) and cleanse ailments.', mp: 9, stm: 2, cd: 3, target: 'self', stat: 'wis', ratio: 1.05, heal: 24, healStep: 7, special: 'purify', color: '#4ade80' },
    { id: 'rn_m4', branch: 'mastery', tier: 4, prereq: 'rn_m3', name: 'Tessen Deflection', desc: 'Protective wind-ward raising a VIT/DEX Shield (+56 base) & DEF.', mp: 12, stm: 3, cd: 4, target: 'self', stat: 'vit', ratio: 1.0, self: { type: 'shield', turns: 5, power: 56 }, self2: { type: 'buff_def', turns: 5, power: 16 }, pwrStep: 9, color: '#94a3b8' },
    { id: 'rn_m5', branch: 'mastery', tier: 5, prereq: 'rn_m4', name: 'Phantom Draw', desc: 'Step through mist into Stealth + decisive blade focus.', mp: 16, stm: 5, cd: 4, target: 'self', stat: 'agi', ratio: 0.45, self: { type: 'stealth', turns: 3, power: 35 }, self2: { type: 'buff_str', turns: 5, power: 14 }, color: '#f43f5e' },
  ]),
};

// =========================================================================
// 8 SELECTABLE PASSIVE SKILLS PER JOB (80 PASSIVES TOTAL)
// Unlockable with SP, players equip up to 4 active Passives simultaneously!
// =========================================================================

export const JOB_SELECTABLE_PASSIVES: Record<JobId, SelectablePassiveDef[]> = {
  knight: buildPassives('knight', [
    { id: 'p_kn_1', name: 'Steel Bulwark', desc: '+14% Armor DEF', jlv: 1, cat: 'defense', fx: { defPct: 14 } },
    { id: 'p_kn_2', name: 'Templar Vigor', desc: '+16% Max HP', jlv: 1, cat: 'defense', fx: { maxHpPct: 16 } },
    { id: 'p_kn_3', name: 'Sword Discipline', desc: '+10% Physical ATK', jlv: 2, cat: 'offense', fx: { atkPct: 10 } },
    { id: 'p_kn_4', name: 'Oathkeeper Grace', desc: '+15% Healing Power & +3 HP regen/s', jlv: 2, cat: 'arcane', fx: { healPowerPct: 15, flatHpRegen: 3 } },
    { id: 'p_kn_5', name: 'Righteous Focus', desc: '-15% Skill MP Cost', jlv: 3, cat: 'arcane', fx: { mpCostReductionPct: 15 } },
    { id: 'p_kn_6', name: 'Crusader Precision', desc: '+8% Crit Rate & +15% Crit Damage', jlv: 3, cat: 'offense', fx: { critChance: 8, critDamagePct: 15 } },
    { id: 'p_kn_7', name: 'Unbreakable Bastion', desc: '+18% DEF & +12% Max HP', jlv: 4, cat: 'defense', fx: { defPct: 18, maxHpPct: 12 } },
    { id: 'p_kn_8', name: 'Sovereign Aura', desc: '+12% ATK, +12% DEF & +10% EXP Gain', jlv: 5, cat: 'utility', fx: { atkPct: 12, defPct: 12, expBonusPct: 10 } },
  ]),
  berserker: buildPassives('berserker', [
    { id: 'p_bk_1', name: 'Brutal Might', desc: '+14% Physical ATK', jlv: 1, cat: 'offense', fx: { atkPct: 14 } },
    { id: 'p_bk_2', name: 'Giant Blood', desc: '+18% Max HP', jlv: 1, cat: 'defense', fx: { maxHpPct: 18 } },
    { id: 'p_bk_3', name: 'Savage Execution', desc: '+25% Crit Damage', jlv: 2, cat: 'offense', fx: { critDamagePct: 25 } },
    { id: 'p_bk_4', name: 'Crimson Thirst', desc: '+10% Lifesteal on attacks & skills', jlv: 2, cat: 'defense', fx: { lifeStealPct: 10 } },
    { id: 'p_bk_5', name: 'Relentless Fury', desc: '+10% Crit Rate', jlv: 3, cat: 'offense', fx: { critChance: 10 } },
    { id: 'p_bk_6', name: 'Thick Hide', desc: '+15% Armor DEF & +4 HP regen/s', jlv: 3, cat: 'defense', fx: { defPct: 15, flatHpRegen: 4 } },
    { id: 'p_bk_7', name: 'Warlord Surge', desc: '+18% Physical ATK & -10% MP Cost', jlv: 4, cat: 'offense', fx: { atkPct: 18, mpCostReductionPct: 10 } },
    { id: 'p_bk_8', name: 'Apex Predator', desc: '+14% ATK, +10% Lifesteal & +15% Gold Find', jlv: 5, cat: 'utility', fx: { atkPct: 14, lifeStealPct: 10, goldFindPct: 15 } },
  ]),
  ranger: buildPassives('ranger', [
    { id: 'p_rg_1', name: 'Eagle Eye', desc: '+10% Crit Rate', jlv: 1, cat: 'offense', fx: { critChance: 10 } },
    { id: 'p_rg_2', name: 'Fleetfoot', desc: '+8% Dodge Chance', jlv: 1, cat: 'defense', fx: { dodgeChance: 8 } },
    { id: 'p_rg_3', name: 'Drawstring Mastery', desc: '+12% Physical ATK', jlv: 2, cat: 'offense', fx: { atkPct: 12 } },
    { id: 'p_rg_4', name: 'Sharpshooter Edge', desc: '+22% Crit Damage', jlv: 2, cat: 'offense', fx: { critDamagePct: 22 } },
    { id: 'p_rg_5', name: 'Wilderness Lore', desc: '+15% EXP Gain & +15% Gold Find', jlv: 3, cat: 'utility', fx: { expBonusPct: 15, goldFindPct: 15 } },
    { id: 'p_rg_6', name: 'Natural Flow', desc: '-15% Skill MP Cost & +2 MP regen/s', jlv: 3, cat: 'arcane', fx: { mpCostReductionPct: 15, flatMpRegen: 2 } },
    { id: 'p_rg_7', name: 'Windrunner Instinct', desc: '+10% Dodge & +12% Physical ATK', jlv: 4, cat: 'defense', fx: { dodgeChance: 10, atkPct: 12 } },
    { id: 'p_rg_8', name: 'Deadeye Sovereign', desc: '+12% Crit Rate & +25% Crit Damage', jlv: 5, cat: 'offense', fx: { critChance: 12, critDamagePct: 25 } },
  ]),
  rogue: buildPassives('rogue', [
    { id: 'p_as_1', name: 'Lethal Precision', desc: '+12% Crit Rate', jlv: 1, cat: 'offense', fx: { critChance: 12 } },
    { id: 'p_as_2', name: 'Shadow Reflex', desc: '+10% Dodge Chance', jlv: 1, cat: 'defense', fx: { dodgeChance: 10 } },
    { id: 'p_as_3', name: 'Heartbreaker', desc: '+28% Crit Damage', jlv: 2, cat: 'offense', fx: { critDamagePct: 28 } },
    { id: 'p_as_4', name: 'Toxin Mastery', desc: '+25% Status DoT & Debuff Power', jlv: 2, cat: 'arcane', fx: { statusBonusPct: 25 } },
    { id: 'p_as_5', name: 'Night Stalker', desc: '+12% Physical ATK & +8% Lifesteal', jlv: 3, cat: 'offense', fx: { atkPct: 12, lifeStealPct: 8 } },
    { id: 'p_as_6', name: 'Guild Cutpurse', desc: '+25% Gold Find & +10% EXP Gain', jlv: 3, cat: 'utility', fx: { goldFindPct: 25, expBonusPct: 10 } },
    { id: 'p_as_7', name: 'Silent Efficiency', desc: '-18% Skill MP Cost & +8% Dodge', jlv: 4, cat: 'arcane', fx: { mpCostReductionPct: 18, dodgeChance: 8 } },
    { id: 'p_as_8', name: 'Phantom Executioner', desc: '+14% ATK, +10% Crit & +20% Crit Damage', jlv: 5, cat: 'offense', fx: { atkPct: 14, critChance: 10, critDamagePct: 20 } },
  ]),
  mage: buildPassives('mage', [
    { id: 'p_mg_1', name: 'Arcane Attunement', desc: '+14% Magic MAG', jlv: 1, cat: 'arcane', fx: { magPct: 14 } },
    { id: 'p_mg_2', name: 'Mana Reservoir', desc: '+20% Max MP', jlv: 1, cat: 'arcane', fx: { maxMpPct: 20 } },
    { id: 'p_mg_3', name: 'Spell Economy', desc: '-18% Skill MP Cost', jlv: 2, cat: 'arcane', fx: { mpCostReductionPct: 18 } },
    { id: 'p_mg_4', name: 'Elemental Surge', desc: '+10% Crit Rate & +20% Status DoT Power', jlv: 2, cat: 'offense', fx: { critChance: 10, statusBonusPct: 20 } },
    { id: 'p_mg_5', name: 'Aether Wellspring', desc: '+4 MP regen/s', jlv: 3, cat: 'arcane', fx: { flatMpRegen: 4 } },
    { id: 'p_mg_6', name: 'Astral Barrier', desc: '+15% Armor DEF & +12% Max HP', jlv: 3, cat: 'defense', fx: { defPct: 15, maxHpPct: 12 } },
    { id: 'p_mg_7', name: 'Archmage Mastery', desc: '+20% Magic MAG & +20% Crit Damage', jlv: 4, cat: 'arcane', fx: { magPct: 20, critDamagePct: 20 } },
    { id: 'p_mg_8', name: 'Omniscient Mind', desc: '+16% MAG, +20% Max MP & -15% MP Cost', jlv: 5, cat: 'arcane', fx: { magPct: 16, maxMpPct: 20, mpCostReductionPct: 15 } },
  ]),
  cleric: buildPassives('cleric', [
    { id: 'p_cl_1', name: 'Blessed Hands', desc: '+22% Healing Power', jlv: 1, cat: 'arcane', fx: { healPowerPct: 22 } },
    { id: 'p_cl_2', name: 'Sacred Vessel', desc: '+18% Max MP & +2 MP regen/s', jlv: 1, cat: 'arcane', fx: { maxMpPct: 18, flatMpRegen: 2 } },
    { id: 'p_cl_3', name: 'Sanctified Ward', desc: '+15% Armor DEF & +12% Max HP', jlv: 2, cat: 'defense', fx: { defPct: 15, maxHpPct: 12 } },
    { id: 'p_cl_4', name: 'Radiant Zealot', desc: '+14% Magic MAG', jlv: 2, cat: 'offense', fx: { magPct: 14 } },
    { id: 'p_cl_5', name: 'Merciful Flow', desc: '-18% Skill MP Cost', jlv: 3, cat: 'arcane', fx: { mpCostReductionPct: 18 } },
    { id: 'p_cl_6', name: 'Living Sanctuary', desc: '+5 HP regen/s & +15% Heal Power', jlv: 3, cat: 'defense', fx: { flatHpRegen: 5, healPowerPct: 15 } },
    { id: 'p_cl_7', name: 'High Priestess Grace', desc: '+18% MAG, +20% Heal Power', jlv: 4, cat: 'arcane', fx: { magPct: 18, healPowerPct: 20 } },
    { id: 'p_cl_8', name: 'Divine Covenant', desc: '+15% Max HP, +15% DEF & +15% EXP Gain', jlv: 5, cat: 'utility', fx: { maxHpPct: 15, defPct: 15, expBonusPct: 15 } },
  ]),
  alchemist: buildPassives('alchemist', [
    { id: 'p_al_1', name: 'Volatile Catalyst', desc: '+14% Magic MAG', jlv: 1, cat: 'arcane', fx: { magPct: 14 } },
    { id: 'p_al_2', name: 'Concentrated Formula', desc: '+25% Status DoT & Debuff Power', jlv: 1, cat: 'arcane', fx: { statusBonusPct: 25 } },
    { id: 'p_al_3', name: 'Apothecary Touch', desc: '+20% Healing Power', jlv: 2, cat: 'defense', fx: { healPowerPct: 20 } },
    { id: 'p_al_4', name: 'Distillation Mastery', desc: '-18% Skill MP Cost & +15% Max MP', jlv: 2, cat: 'arcane', fx: { mpCostReductionPct: 18, maxMpPct: 15 } },
    { id: 'p_al_5', name: 'Gilded Transmute', desc: '+25% Gold Find & +12% EXP Gain', jlv: 3, cat: 'utility', fx: { goldFindPct: 25, expBonusPct: 12 } },
    { id: 'p_al_6', name: 'Adaptive Serum', desc: '+14% Max HP & +4 HP regen/s', jlv: 3, cat: 'defense', fx: { maxHpPct: 14, flatHpRegen: 4 } },
    { id: 'p_al_7', name: 'Grand Bombadier', desc: '+18% MAG & +10% Crit Rate', jlv: 4, cat: 'offense', fx: { magPct: 18, critChance: 10 } },
    { id: 'p_al_8', name: 'Magnum Opus', desc: '+15% MAG, +25% Status Power & +3 MP regen/s', jlv: 5, cat: 'arcane', fx: { magPct: 15, statusBonusPct: 25, flatMpRegen: 3 } },
  ]),
  necromancer: buildPassives('necromancer', [
    { id: 'p_nc_1', name: 'Grim Arcana', desc: '+15% Magic MAG', jlv: 1, cat: 'arcane', fx: { magPct: 15 } },
    { id: 'p_nc_2', name: 'Vampiric Aura', desc: '+12% Lifesteal on all attacks & spells', jlv: 1, cat: 'defense', fx: { lifeStealPct: 12 } },
    { id: 'p_nc_3', name: 'Abyssal Reserve', desc: '+22% Max MP & +3 MP regen/s', jlv: 2, cat: 'arcane', fx: { maxMpPct: 22, flatMpRegen: 3 } },
    { id: 'p_nc_4', name: 'Blighted Hexes', desc: '+28% Curse, Poison & DoT Power', jlv: 2, cat: 'arcane', fx: { statusBonusPct: 28 } },
    { id: 'p_nc_5', name: 'Ossuary Armor', desc: '+16% Armor DEF & +12% Max HP', jlv: 3, cat: 'defense', fx: { defPct: 16, maxHpPct: 12 } },
    { id: 'p_nc_6', name: 'Soul Economy', desc: '-20% Skill MP Cost', jlv: 3, cat: 'arcane', fx: { mpCostReductionPct: 20 } },
    { id: 'p_nc_7', name: 'Deathlord Dominion', desc: '+20% MAG & +10% Crit Rate', jlv: 4, cat: 'offense', fx: { magPct: 20, critChance: 10 } },
    { id: 'p_nc_8', name: 'Eternal Lich', desc: '+16% MAG, +12% Lifesteal & +18% Max HP', jlv: 5, cat: 'arcane', fx: { magPct: 16, lifeStealPct: 12, maxHpPct: 18 } },
  ]),
  blacksmith: buildPassives('blacksmith', [
    { id: 'p_bs_1', name: 'Hammer Strength', desc: '+14% Physical ATK', jlv: 1, cat: 'offense', fx: { atkPct: 14 } },
    { id: 'p_bs_2', name: 'Masterwork Plate', desc: '+18% Armor DEF', jlv: 1, cat: 'defense', fx: { defPct: 18 } },
    { id: 'p_bs_3', name: 'Forge Stamina', desc: '+18% Max HP & +4 HP regen/s', jlv: 2, cat: 'defense', fx: { maxHpPct: 18, flatHpRegen: 4 } },
    { id: 'p_bs_4', name: 'Molten Edge', desc: '+20% Crit Damage & +20% Burn Power', jlv: 2, cat: 'offense', fx: { critDamagePct: 20, statusBonusPct: 20 } },
    { id: 'p_bs_5', name: 'Runic Efficiency', desc: '-16% Skill MP Cost & +15% Max MP', jlv: 3, cat: 'arcane', fx: { mpCostReductionPct: 16, maxMpPct: 15 } },
    { id: 'p_bs_6', name: 'Guild Appraiser', desc: '+25% Gold Find & +12% EXP Gain', jlv: 3, cat: 'utility', fx: { goldFindPct: 25, expBonusPct: 12 } },
    { id: 'p_bs_7', name: 'Obsidian Tempering', desc: '+16% ATK & +16% DEF', jlv: 4, cat: 'defense', fx: { atkPct: 16, defPct: 16 } },
    { id: 'p_bs_8', name: 'Mythic Forgemaster', desc: '+18% ATK, +18% DEF & +10% Crit Rate', jlv: 5, cat: 'offense', fx: { atkPct: 18, defPct: 18, critChance: 10 } },
  ]),
  bard: buildPassives('bard', [
    { id: 'p_bd_1', name: 'Golden Fortune', desc: '+30% Gold Find from battles & loot', jlv: 1, cat: 'utility', fx: { goldFindPct: 30 } },
    { id: 'p_bd_2', name: 'Virtuoso Grace', desc: '+10% Dodge & +8% Crit Rate', jlv: 1, cat: 'defense', fx: { dodgeChance: 10, critChance: 8 } },
    { id: 'p_bd_3', name: 'Inspiring Melody', desc: '+20% Healing Power & +3 MP regen/s', jlv: 2, cat: 'arcane', fx: { healPowerPct: 20, flatMpRegen: 3 } },
    { id: 'p_bd_4', name: 'Harmonic Resonance', desc: '+14% Magic MAG & -15% MP Cost', jlv: 2, cat: 'arcane', fx: { magPct: 14, mpCostReductionPct: 15 } },
    { id: 'p_bd_5', name: 'Ballad of Wisdom', desc: '+20% EXP Gain', jlv: 3, cat: 'utility', fx: { expBonusPct: 20 } },
    { id: 'p_bd_6', name: 'Silver Tongue', desc: '+12% Physical ATK & +12% Magic MAG', jlv: 3, cat: 'offense', fx: { atkPct: 12, magPct: 12 } },
    { id: 'p_bd_7', name: 'Encore Tempo', desc: '+10% Dodge, +10% Crit & +20% Crit Damage', jlv: 4, cat: 'offense', fx: { dodgeChance: 10, critChance: 10, critDamagePct: 20 } },
    { id: 'p_bd_8', name: 'Legend of Valdris', desc: '+15% All Offenses, +25% Gold & +15% EXP', jlv: 5, cat: 'utility', fx: { atkPct: 15, magPct: 15, goldFindPct: 25, expBonusPct: 15 } },
  ]),
  ronin: buildPassives('ronin', [
    { id: 'p_rn_1', name: 'Keen Iaido Edge', desc: '+12% Physical ATK', jlv: 1, cat: 'offense', fx: { atkPct: 12 } },
    { id: 'p_rn_2', name: 'Razor Precision', desc: '+10% Crit Rate', jlv: 1, cat: 'offense', fx: { critChance: 10 } },
    { id: 'p_rn_3', name: 'Windstep Poise', desc: '+8% Dodge & +6% Crit Rate', jlv: 2, cat: 'defense', fx: { dodgeChance: 8, critChance: 6 } },
    { id: 'p_rn_4', name: 'Lethal Unsheathe', desc: '+24% Crit Damage', jlv: 2, cat: 'offense', fx: { critDamagePct: 24 } },
    { id: 'p_rn_5', name: 'Wandering Endurance', desc: '+14% Max HP & +3 HP regen/s', jlv: 3, cat: 'defense', fx: { maxHpPct: 14, flatHpRegen: 3 } },
    { id: 'p_rn_6', name: 'Calm Spirit', desc: '-16% Skill MP Cost & +2 MP regen/s', jlv: 3, cat: 'arcane', fx: { mpCostReductionPct: 16, flatMpRegen: 2 } },
    { id: 'p_rn_7', name: 'Daisho Mastery', desc: '+14% Physical ATK & +8% Lifesteal', jlv: 4, cat: 'offense', fx: { atkPct: 14, lifeStealPct: 8 } },
    { id: 'p_rn_8', name: 'Sovereign Kensei', desc: '+15% ATK, +10% Crit Rate & +20% Crit Damage', jlv: 5, cat: 'offense', fx: { atkPct: 15, critChance: 10, critDamagePct: 20 } },
  ]),
};

export const ALL_SELECTABLE_PASSIVES_MAP: Record<string, SelectablePassiveDef> = {};
Object.values(JOB_SELECTABLE_PASSIVES).forEach((list) => {
  list.forEach((p) => {
    ALL_SELECTABLE_PASSIVES_MAP[p.id] = p;
  });
});

export const ALL_ACTIVE_SKILLS_MAP: Record<string, SkillDef> = {};
Object.values(JOB_ACTIVE_SKILLS).forEach((list) => {
  list.forEach((s) => {
    ALL_ACTIVE_SKILLS_MAP[s.id] = s;
  });
});
