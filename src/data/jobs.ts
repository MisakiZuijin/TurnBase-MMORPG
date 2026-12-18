import { ArmorClass, JobDef, JobId, WeaponType } from '../types/game';
import {
  JOB_ACTIVE_SKILLS,
  JOB_BRANCH_NAMES,
  JOB_SELECTABLE_PASSIVES,
} from './jobSkills';

export const JOBS: Record<JobId, JobDef> = {
  knight: {
    id: 'knight',
    name: 'Paladin',
    title: 'Sworn Vanguard of Valdris',
    role: 'Frontline Tank & Sacred Bruiser',
    tier: 1,
    unlockCost: 350,
    switchCost: 120,
    minBaseLevel: 1,
    description:
      'Armored sentinel wielding sword and oath. Absorbs devastating blows with VIT-scaled shields, weakens foes, and shields allies.',
    recommendedStats: ['vit', 'str', 'wis'],
    statGuide:
      'Prioritize VIT for Max HP & shield scaling, STR for sword damage, and WIS for Mending Light & Oath buffs (1 Stat Point = +1 Stat).',
    statAllocationWeights: { str: 1, dex: 1, int: 1, vit: 1, agi: 1, wis: 1, luk: 1 },
    preferredWeapons: ['sword'],
    compatibleWeapons: ['sword', 'mace', 'hammer'],
    preferredArmorClasses: ['heavy', 'medium'],
    baseStats: { str: 7, dex: 4, int: 3, vit: 8, agi: 4, wis: 5, luk: 4 },
    baseDef: 6,
    growth: { str: 1, vit: 1 },
    starterWeaponId: 'wpn_sword_iron',
    accentColor: '#60a5fa',
    branchNames: JOB_BRANCH_NAMES.knight,
    skills: JOB_ACTIVE_SKILLS.knight,
    selectablePassives: JOB_SELECTABLE_PASSIVES.knight,
    passive: {
      id: 'pas_knight',
      jobId: 'knight',
      name: 'Vanguard Resolve',
      description: '+12% Armor DEF & +20 Max HP.',
      unlockJobLevel: 5,
    },
  },

  ranger: {
    id: 'ranger',
    name: 'Ranger',
    title: 'Marksman of the Deepwood',
    role: 'Precision Archer & Trapper',
    tier: 1,
    unlockCost: 350,
    switchCost: 120,
    minBaseLevel: 1,
    description:
      'Swift hunter commanding bows and elemental arrows. Excels at DEX-scaled critical volleys, snares, and high evasion.',
    recommendedStats: ['dex', 'agi', 'luk'],
    statGuide:
      'Prioritize DEX for bow attack & Crit, AGI for Dodge & wind skills, and LUK for critical finishers (1 Stat Point = +1 Stat).',
    statAllocationWeights: { str: 1, dex: 1, int: 1, vit: 1, agi: 1, wis: 1, luk: 1 },
    preferredWeapons: ['bow'],
    compatibleWeapons: ['bow', 'dagger'],
    preferredArmorClasses: ['medium', 'light'],
    baseStats: { str: 5, dex: 8, int: 3, vit: 5, agi: 8, wis: 4, luk: 5 },
    baseDef: 4,
    growth: { dex: 1, agi: 1 },
    starterWeaponId: 'wpn_bow_hunter',
    accentColor: '#a3e635',
    branchNames: JOB_BRANCH_NAMES.ranger,
    skills: JOB_ACTIVE_SKILLS.ranger,
    selectablePassives: JOB_SELECTABLE_PASSIVES.ranger,
    passive: {
      id: 'pas_ranger',
      jobId: 'ranger',
      name: 'Hawk Sight',
      description: '+8% Crit Rate & +15% Bow Attack Range efficiency.',
      unlockJobLevel: 5,
    },
  },

  mage: {
    id: 'mage',
    name: 'Arcanist',
    title: 'Keeper of the Astral Flame',
    role: 'Elemental Nuker & Crowd Controller',
    tier: 1,
    unlockCost: 350,
    switchCost: 120,
    minBaseLevel: 1,
    description:
      'Scholar of fire, frost, and storm. Unleashes INT-scaled AoE devastation while weaving Mana Shields to stay protected.',
    recommendedStats: ['int', 'wis', 'agi'],
    statGuide:
      'Prioritize INT for spell & Mana Shield scaling, WIS for Max MP & regen, and AGI for evasion (1 Stat Point = +1 Stat).',
    statAllocationWeights: { str: 1, dex: 1, int: 1, vit: 1, agi: 1, wis: 1, luk: 1 },
    preferredWeapons: ['staff'],
    compatibleWeapons: ['staff', 'grimoire'],
    preferredArmorClasses: ['light'],
    baseStats: { str: 3, dex: 4, int: 9, vit: 4, agi: 5, wis: 8, luk: 4 },
    baseDef: 3,
    growth: { int: 1, wis: 1 },
    starterWeaponId: 'wpn_staff_apprentice',
    accentColor: '#818cf8',
    branchNames: JOB_BRANCH_NAMES.mage,
    skills: JOB_ACTIVE_SKILLS.mage,
    selectablePassives: JOB_SELECTABLE_PASSIVES.mage,
    passive: {
      id: 'pas_mage',
      jobId: 'mage',
      name: 'Astral Flow',
      description: '+15 Max MP & +2 MP recovery per turn.',
      unlockJobLevel: 5,
    },
  },

  cleric: {
    id: 'cleric',
    name: 'Cleric',
    title: 'Shepherd of Radiant Grace',
    role: 'Healer, Cleanser & Holy Striker',
    tier: 1,
    unlockCost: 350,
    switchCost: 120,
    minBaseLevel: 1,
    description:
      'Devoted healer channeling WIS-scaled restoration, debuff cleansing, party-wide blessings, and radiant smites against darkness.',
    recommendedStats: ['wis', 'vit', 'int'],
    statGuide:
      'Prioritize WIS for healing, shields & holy smites, VIT for survivability, and INT for Max MP (1 Stat Point = +1 Stat).',
    statAllocationWeights: { str: 1, dex: 1, int: 1, vit: 1, agi: 1, wis: 1, luk: 1 },
    preferredWeapons: ['mace'],
    compatibleWeapons: ['mace', 'staff'],
    preferredArmorClasses: ['medium', 'light'],
    baseStats: { str: 5, dex: 4, int: 6, vit: 6, agi: 4, wis: 9, luk: 5 },
    baseDef: 5,
    growth: { wis: 1, vit: 1 },
    starterWeaponId: 'wpn_mace_oak',
    accentColor: '#fde047',
    branchNames: JOB_BRANCH_NAMES.cleric,
    skills: JOB_ACTIVE_SKILLS.cleric,
    selectablePassives: JOB_SELECTABLE_PASSIVES.cleric,
    passive: {
      id: 'pas_cleric',
      jobId: 'cleric',
      name: 'Sanctuary Blessing',
      description: '+20% Healing & Potion restoration effectiveness.',
      unlockJobLevel: 5,
    },
  },

  // === TIER 2: ADVANCED JOBS (Guild Unlock: Base Lv + Job Prereq + High Gold) ===
  berserker: {
    id: 'berserker',
    name: 'Berserker',
    title: 'Bloodsworn Ravager',
    role: 'Heavy Cleave & Rage Bruiser',
    tier: 2,
    unlockCost: 650,
    switchCost: 140,
    minBaseLevel: 5,
    requiredJobs: [{ jobId: 'knight', minLevel: 3 }],
    description:
      'Ferocious axe-wielder who trades caution for overwhelming STR-scaled cleaves, bleeding arcs, and primal battle rage.',
    recommendedStats: ['str', 'vit', 'agi'],
    statGuide:
      'Invest heavily in STR for axe cleaves and VIT to survive Rage trades & boost Earthshaker (1 Stat Point = +1 Stat).',
    statAllocationWeights: { str: 1, dex: 1, int: 1, vit: 1, agi: 1, wis: 1, luk: 1 },
    preferredWeapons: ['axe'],
    compatibleWeapons: ['axe', 'sword', 'hammer'],
    preferredArmorClasses: ['heavy', 'medium'],
    baseStats: { str: 9, dex: 5, int: 3, vit: 8, agi: 5, wis: 3, luk: 4 },
    baseDef: 5,
    growth: { str: 1, vit: 1 },
    starterWeaponId: 'wpn_axe_iron',
    accentColor: '#ef4444',
    branchNames: JOB_BRANCH_NAMES.berserker,
    skills: JOB_ACTIVE_SKILLS.berserker,
    selectablePassives: JOB_SELECTABLE_PASSIVES.berserker,
    passive: {
      id: 'pas_berserker',
      jobId: 'berserker',
      name: 'Unchained Fury',
      description: '+15% Physical ATK whenever HP is below 60%.',
      unlockJobLevel: 5,
    },
  },

  rogue: {
    id: 'rogue',
    name: 'Assassin',
    title: 'Blade of the Dusk Veil',
    role: 'Stealth Crit & Venom Specialist',
    tier: 2,
    unlockCost: 650,
    switchCost: 140,
    minBaseLevel: 5,
    requiredJobs: [{ jobId: 'ranger', minLevel: 3 }],
    description:
      'Lethal shadow striker mastering AGI-scaled backstabs, lethal poisons, high dodge, and unmatched lockpicking expertise.',
    recommendedStats: ['agi', 'dex', 'luk'],
    statGuide:
      'Focus AGI for Backstab & Dodge, DEX for dagger damage & Crit, and LUK for critical finishers (1 Stat Point = +1 Stat).',
    statAllocationWeights: { str: 1, dex: 1, int: 1, vit: 1, agi: 1, wis: 1, luk: 1 },
    preferredWeapons: ['dagger'],
    compatibleWeapons: ['dagger', 'bow', 'sword'],
    preferredArmorClasses: ['light', 'medium'],
    baseStats: { str: 5, dex: 8, int: 4, vit: 5, agi: 9, wis: 3, luk: 6 },
    baseDef: 4,
    growth: { agi: 1, dex: 1 },
    starterWeaponId: 'wpn_dagger_shadow',
    accentColor: '#f43f5e',
    branchNames: JOB_BRANCH_NAMES.rogue,
    skills: JOB_ACTIVE_SKILLS.rogue,
    selectablePassives: JOB_SELECTABLE_PASSIVES.rogue,
    passive: {
      id: 'pas_rogue',
      jobId: 'rogue',
      name: 'Shadow Fingers',
      description: '+10% Crit Rate & +15% Lockpicking success chance.',
      unlockJobLevel: 5,
    },
  },

  bard: {
    id: 'bard',
    name: 'Minstrel',
    title: 'Gilded Troubadour',
    role: 'Party Buffer, Debuffer & Merchant',
    tier: 2,
    unlockCost: 550,
    switchCost: 140,
    minBaseLevel: 4,
    requiredJobs: [
      { jobId: 'ranger', minLevel: 2 },
      { jobId: 'cleric', minLevel: 2 },
    ],
    description:
      'Charismatic performer empowering allies with hymns, disrupting foes with discordant notes, and enjoying 20% shop discounts.',
    recommendedStats: ['luk', 'wis', 'agi'],
    statGuide:
      'Build LUK for Gilded Toss & sonic crits, WIS for party hymns & heals, and AGI for dodge (1 Stat Point = +1 Stat).',
    statAllocationWeights: { str: 1, dex: 1, int: 1, vit: 1, agi: 1, wis: 1, luk: 1 },
    preferredWeapons: ['lute'],
    compatibleWeapons: ['lute', 'dagger', 'bow'],
    preferredArmorClasses: ['light', 'medium'],
    baseStats: { str: 4, dex: 6, int: 5, vit: 5, agi: 6, wis: 7, luk: 8 },
    baseDef: 4,
    growth: { luk: 1, wis: 1 },
    starterWeaponId: 'wpn_lute_traveler',
    accentColor: '#f472b6',
    branchNames: JOB_BRANCH_NAMES.bard,
    skills: JOB_ACTIVE_SKILLS.bard,
    selectablePassives: JOB_SELECTABLE_PASSIVES.bard,
    passive: {
      id: 'pas_bard',
      jobId: 'bard',
      name: 'Merchant Charm',
      description: '20% Discount at all shops & +20% Gold from battles.',
      unlockJobLevel: 5,
    },
  },

  alchemist: {
    id: 'alchemist',
    name: 'Alchemist',
    title: 'Master of Volatile Tonics',
    role: 'AoE Bomber, Poisoner & Elixir Brewer',
    tier: 2,
    unlockCost: 700,
    switchCost: 140,
    minBaseLevel: 5,
    requiredJobs: [
      { jobId: 'mage', minLevel: 2 },
      { jobId: 'cleric', minLevel: 2 },
    ],
    description:
      'Brilliant concocter hurling INT-scaled fire, frost, and acid bombs while brewing potent WIS-scaled combat elixirs.',
    recommendedStats: ['int', 'wis', 'dex'],
    statGuide:
      'Raise INT for explosive flasks & acid power, WIS for elixir heals, and DEX for accuracy (1 Stat Point = +1 Stat).',
    statAllocationWeights: { str: 1, dex: 1, int: 1, vit: 1, agi: 1, wis: 1, luk: 1 },
    preferredWeapons: ['dagger'],
    compatibleWeapons: ['dagger', 'staff'],
    preferredArmorClasses: ['light', 'medium'],
    baseStats: { str: 4, dex: 6, int: 8, vit: 5, agi: 5, wis: 7, luk: 5 },
    baseDef: 4,
    growth: { int: 1, wis: 1 },
    starterWeaponId: 'wpn_dagger_alch',
    accentColor: '#34d399',
    branchNames: JOB_BRANCH_NAMES.alchemist,
    skills: JOB_ACTIVE_SKILLS.alchemist,
    selectablePassives: JOB_SELECTABLE_PASSIVES.alchemist,
    passive: {
      id: 'pas_alchemist',
      jobId: 'alchemist',
      name: 'Double Potency',
      description: '+30% Potion & Throwable Flask effectiveness.',
      unlockJobLevel: 5,
    },
  },

  // === TIER 3: MASTER PRESTIGE JOBS (High Lv + Dual Class Mastery + 1,200 Gold) ===
  blacksmith: {
    id: 'blacksmith',
    name: 'Runesmith',
    title: 'Grand Artisan of Flame & Anvil',
    role: 'Master Armor Crusher & Runic Tank',
    tier: 3,
    unlockCost: 1200,
    switchCost: 180,
    minBaseLevel: 8,
    requiredJobs: [
      { jobId: 'knight', minLevel: 4 },
      { jobId: 'berserker', minLevel: 3 },
    ],
    description:
      'Legendary battle-artisan forging molten hammer arts and impenetrable runic wards. Crushes boss armor with ease.',
    recommendedStats: ['str', 'vit', 'dex'],
    statGuide:
      'Focus on STR for runehammer strikes, VIT for Runic Aegis shields, and DEX for forging & crits (1 Stat Point = +1 Stat).',
    statAllocationWeights: { str: 1, dex: 1, int: 1, vit: 1, agi: 1, wis: 1, luk: 1 },
    preferredWeapons: ['hammer'],
    compatibleWeapons: ['hammer', 'axe', 'mace'],
    preferredArmorClasses: ['heavy', 'medium'],
    baseStats: { str: 9, dex: 6, int: 4, vit: 9, agi: 4, wis: 5, luk: 5 },
    baseDef: 6,
    growth: { str: 1, vit: 1 },
    starterWeaponId: 'wpn_hammer_forge',
    accentColor: '#fb923c',
    branchNames: JOB_BRANCH_NAMES.blacksmith,
    skills: JOB_ACTIVE_SKILLS.blacksmith,
    selectablePassives: JOB_SELECTABLE_PASSIVES.blacksmith,
    passive: {
      id: 'pas_blacksmith',
      jobId: 'blacksmith',
      name: 'Masterwork Temper',
      description: '+15% Equipment ATK/DEF bonus & superior Smithing quality.',
      unlockJobLevel: 5,
    },
  },

  necromancer: {
    id: 'necromancer',
    name: 'Necromancer',
    title: 'Sovereign of Bone & Ash',
    role: 'Master Summoner, Life Drainer & Hexer',
    tier: 3,
    unlockCost: 1200,
    switchCost: 180,
    minBaseLevel: 8,
    requiredJobs: [
      { jobId: 'mage', minLevel: 4 },
      { jobId: 'alchemist', minLevel: 3 },
    ],
    description:
      'Master of forbidden arts who siphons enemy life force, commands skeletal warriors, and blankets the battlefield in crippling curses.',
    recommendedStats: ['int', 'wis', 'luk'],
    statGuide:
      'Channel INT for dark drain & nova power, WIS for undead summons & Bone Shield, and LUK for crits (1 Stat Point = +1 Stat).',
    statAllocationWeights: { str: 1, dex: 1, int: 1, vit: 1, agi: 1, wis: 1, luk: 1 },
    preferredWeapons: ['grimoire'],
    compatibleWeapons: ['grimoire', 'staff'],
    preferredArmorClasses: ['light'],
    baseStats: { str: 3, dex: 4, int: 10, vit: 5, agi: 5, wis: 9, luk: 5 },
    baseDef: 3,
    growth: { int: 1, wis: 1 },
    starterWeaponId: 'wpn_grimoire_bone',
    accentColor: '#a78bfa',
    branchNames: JOB_BRANCH_NAMES.necromancer,
    skills: JOB_ACTIVE_SKILLS.necromancer,
    selectablePassives: JOB_SELECTABLE_PASSIVES.necromancer,
    passive: {
      id: 'pas_necromancer',
      jobId: 'necromancer',
      name: 'Soul Harvest',
      description: 'Recover +8 HP and +5 MP every time you defeat a monster.',
      unlockJobLevel: 5,
    },
  },
};

export const JOB_LIST: JobDef[] = Object.values(JOBS);
export const STARTER_JOBS: JobDef[] = JOB_LIST.filter((j) => j.tier === 1);

export const WEAPON_TYPE_LABELS: Record<WeaponType, string> = {
  sword: 'Sword',
  axe: 'Axe',
  bow: 'Bow',
  dagger: 'Dagger',
  staff: 'Staff',
  mace: 'Mace',
  hammer: 'Warhammer',
  grimoire: 'Grimoire',
  lute: 'Lute',
};

export const ARMOR_CLASS_LABELS: Record<ArmorClass, string> = {
  light: 'Light Armor',
  medium: 'Medium Armor',
  heavy: 'Heavy Armor',
  all: 'Universal',
};

export function getWeaponAffinity(
  jobId: JobId,
  weaponType?: WeaponType
): { multiplier: number; critPenalty: number; label: string; status: 'optimal' | 'compatible' | 'penalty' } {
  if (!weaponType) {
    return { multiplier: 1, critPenalty: 0, label: 'Unarmed', status: 'compatible' };
  }
  const job = JOBS[jobId];
  if (job.preferredWeapons.includes(weaponType)) {
    return { multiplier: 1.1, critPenalty: 0, label: 'Optimal (+10% DMG)', status: 'optimal' };
  }
  if (job.compatibleWeapons.includes(weaponType)) {
    return { multiplier: 1.0, critPenalty: 0, label: 'Compatible (100%)', status: 'compatible' };
  }
  return {
    multiplier: 0.72,
    critPenalty: 10,
    label: 'Mismatch Penalty (-28% DMG, -10% Crit)',
    status: 'penalty',
  };
}

export function getArmorAffinity(
  jobId: JobId,
  armorClass?: ArmorClass
): { defMultiplier: number; dodgePenalty: number; label: string; status: 'optimal' | 'penalty' } {
  if (!armorClass || armorClass === 'all') {
    return { defMultiplier: 1.0, dodgePenalty: 0, label: 'Compatible', status: 'optimal' };
  }
  const job = JOBS[jobId];
  if (job.preferredArmorClasses.includes(armorClass)) {
    return { defMultiplier: 1.0, dodgePenalty: 0, label: 'Compatible', status: 'optimal' };
  }
  return {
    defMultiplier: 0.7,
    dodgePenalty: 12,
    label: 'Armor Mismatch (-30% DEF, -12% Dodge)',
    status: 'penalty',
  };
}
