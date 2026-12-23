import { ArmorClass, JobDef, JobId, WeaponHandedness, WeaponType } from '../types/game';
import {
  INNATE_PASSIVE_EFFECTS,
  JOB_BASE_SPEED,
  JOB_SURVIVAL_BONUS,
  formatPassiveEffects,
} from './balanceConfig';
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
    preferredWeapons: ['sword', 'greatsword'],
    compatibleWeapons: ['sword', 'greatsword', 'mace', 'spear', 'hammer', 'axe', 'rapier'],
    preferredArmorClasses: ['heavy', 'medium'],
    baseStats: { str: 11, dex: 8, int: 7, vit: 12, agi: 8, wis: 9, luk: 8 },
    baseDef: 6,
    baseSpeed: JOB_BASE_SPEED.knight,
    maxHungerBonus: JOB_SURVIVAL_BONUS.knight.hunger,
    maxThirstBonus: JOB_SURVIVAL_BONUS.knight.thirst,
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
      description: formatPassiveEffects(INNATE_PASSIVE_EFFECTS.knight, 1),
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
    preferredWeapons: ['hand_crossbow', 'bow'],
    compatibleWeapons: ['hand_crossbow', 'bow', 'dagger', 'spear', 'rapier', 'katana'],
    preferredArmorClasses: ['medium', 'light'],
    baseStats: { str: 9, dex: 12, int: 7, vit: 9, agi: 12, wis: 8, luk: 9 },
    baseDef: 4,
    baseSpeed: JOB_BASE_SPEED.ranger,
    maxHungerBonus: JOB_SURVIVAL_BONUS.ranger.hunger,
    maxThirstBonus: JOB_SURVIVAL_BONUS.ranger.thirst,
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
      description: formatPassiveEffects(INNATE_PASSIVE_EFFECTS.ranger, 1),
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
    preferredWeapons: ['wand', 'staff'],
    compatibleWeapons: ['wand', 'staff', 'grimoire', 'lute', 'scythe'],
    preferredArmorClasses: ['light'],
    baseStats: { str: 7, dex: 8, int: 13, vit: 8, agi: 9, wis: 12, luk: 8 },
    baseDef: 3,
    baseSpeed: JOB_BASE_SPEED.mage,
    maxHungerBonus: JOB_SURVIVAL_BONUS.mage.hunger,
    maxThirstBonus: JOB_SURVIVAL_BONUS.mage.thirst,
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
      description: formatPassiveEffects(INNATE_PASSIVE_EFFECTS.mage, 1),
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
    preferredWeapons: ['mace', 'staff'],
    compatibleWeapons: ['mace', 'staff', 'wand', 'hammer', 'grimoire', 'lute'],
    preferredArmorClasses: ['medium', 'light'],
    baseStats: { str: 9, dex: 8, int: 10, vit: 10, agi: 8, wis: 13, luk: 9 },
    baseDef: 5,
    baseSpeed: JOB_BASE_SPEED.cleric,
    maxHungerBonus: JOB_SURVIVAL_BONUS.cleric.hunger,
    maxThirstBonus: JOB_SURVIVAL_BONUS.cleric.thirst,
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
      description: formatPassiveEffects(INNATE_PASSIVE_EFFECTS.cleric, 1),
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
    preferredWeapons: ['hatchet', 'axe'],
    compatibleWeapons: ['hatchet', 'axe', 'greatsword', 'hammer', 'sword', 'spear', 'scythe'],
    preferredArmorClasses: ['heavy', 'medium'],
    baseStats: { str: 13, dex: 9, int: 7, vit: 12, agi: 9, wis: 7, luk: 8 },
    baseDef: 5,
    baseSpeed: JOB_BASE_SPEED.berserker,
    maxHungerBonus: JOB_SURVIVAL_BONUS.berserker.hunger,
    maxThirstBonus: JOB_SURVIVAL_BONUS.berserker.thirst,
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
      description: formatPassiveEffects(INNATE_PASSIVE_EFFECTS.berserker, 1),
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
    preferredWeapons: ['dagger', 'katana'],
    compatibleWeapons: ['dagger', 'katana', 'rapier', 'hand_crossbow', 'bow', 'sword', 'scythe'],
    preferredArmorClasses: ['light', 'medium'],
    baseStats: { str: 9, dex: 12, int: 8, vit: 9, agi: 13, wis: 7, luk: 10 },
    baseDef: 4,
    baseSpeed: JOB_BASE_SPEED.rogue,
    maxHungerBonus: JOB_SURVIVAL_BONUS.rogue.hunger,
    maxThirstBonus: JOB_SURVIVAL_BONUS.rogue.thirst,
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
      description: formatPassiveEffects(INNATE_PASSIVE_EFFECTS.rogue, 1),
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
    preferredWeapons: ['rapier', 'lute'],
    compatibleWeapons: ['rapier', 'lute', 'dagger', 'wand', 'hand_crossbow', 'bow', 'katana'],
    preferredArmorClasses: ['light', 'medium'],
    baseStats: { str: 8, dex: 10, int: 9, vit: 9, agi: 10, wis: 11, luk: 12 },
    baseDef: 4,
    baseSpeed: JOB_BASE_SPEED.bard,
    maxHungerBonus: JOB_SURVIVAL_BONUS.bard.hunger,
    maxThirstBonus: JOB_SURVIVAL_BONUS.bard.thirst,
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
      description: formatPassiveEffects(INNATE_PASSIVE_EFFECTS.bard, 1),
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
    preferredWeapons: ['dagger', 'wand', 'staff'],
    compatibleWeapons: ['dagger', 'wand', 'staff', 'hand_crossbow', 'mace', 'grimoire', 'scythe'],
    preferredArmorClasses: ['light', 'medium'],
    baseStats: { str: 8, dex: 10, int: 12, vit: 9, agi: 9, wis: 11, luk: 9 },
    baseDef: 4,
    baseSpeed: JOB_BASE_SPEED.alchemist,
    maxHungerBonus: JOB_SURVIVAL_BONUS.alchemist.hunger,
    maxThirstBonus: JOB_SURVIVAL_BONUS.alchemist.thirst,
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
      description: formatPassiveEffects(INNATE_PASSIVE_EFFECTS.alchemist, 1),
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
    preferredWeapons: ['hatchet', 'hammer'],
    compatibleWeapons: ['hatchet', 'hammer', 'axe', 'mace', 'greatsword', 'sword', 'spear'],
    preferredArmorClasses: ['heavy', 'medium'],
    baseStats: { str: 13, dex: 10, int: 8, vit: 13, agi: 8, wis: 9, luk: 9 },
    baseDef: 6,
    baseSpeed: JOB_BASE_SPEED.blacksmith,
    maxHungerBonus: JOB_SURVIVAL_BONUS.blacksmith.hunger,
    maxThirstBonus: JOB_SURVIVAL_BONUS.blacksmith.thirst,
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
      description: formatPassiveEffects(INNATE_PASSIVE_EFFECTS.blacksmith, 1),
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
    preferredWeapons: ['grimoire', 'scythe'],
    compatibleWeapons: ['grimoire', 'scythe', 'wand', 'staff', 'dagger'],
    preferredArmorClasses: ['light'],
    baseStats: { str: 7, dex: 8, int: 14, vit: 9, agi: 9, wis: 13, luk: 9 },
    baseDef: 3,
    baseSpeed: JOB_BASE_SPEED.necromancer,
    maxHungerBonus: JOB_SURVIVAL_BONUS.necromancer.hunger,
    maxThirstBonus: JOB_SURVIVAL_BONUS.necromancer.thirst,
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
      description: formatPassiveEffects(INNATE_PASSIVE_EFFECTS.necromancer, 1),
      unlockJobLevel: 5,
    },
  },

  ronin: {
    id: 'ronin',
    name: 'Ronin',
    title: 'Masterless Wind Blade',
    role: 'Iaido Duelist, Yumi Archer & Polearm Skirmisher',
    tier: 1,
    minBaseLevel: 1,
    unlockCost: 0,
    switchCost: 80,
    description:
      'Disciplined wandering swordmaster fluent in Katana, One-Handed Sword, War Spear, and Longbow. Pairs main blades with Wakizashi, Tanto, or Iron Tessen for lethal iaido strikes and wind-step mobility.',
    recommendedStats: ['dex', 'str', 'agi', 'luk'],
    statGuide:
      'Focus DEX & LUK for high Crit Rate & Crit DMG, STR for katana/spear raw power, and AGI for Speed & rapid Dash/Attack recovery.',
    statAllocationWeights: { str: 1, dex: 1, int: 1, vit: 1, agi: 1, wis: 1, luk: 1 },
    preferredWeapons: ['katana', 'sword', 'bow', 'spear'],
    compatibleWeapons: ['katana', 'sword', 'bow', 'spear', 'dagger', 'rapier', 'hand_crossbow'],
    preferredArmorClasses: ['medium', 'light'],
    baseStats: { str: 11, dex: 13, int: 7, vit: 10, agi: 13, wis: 8, luk: 11 },
    baseDef: 4,
    baseSpeed: JOB_BASE_SPEED.ronin,
    maxHungerBonus: JOB_SURVIVAL_BONUS.ronin.hunger,
    maxThirstBonus: JOB_SURVIVAL_BONUS.ronin.thirst,
    growth: { dex: 1, str: 1 },
    starterWeaponId: 'wpn_katana_lv1',
    accentColor: '#fb7185',
    branchNames: JOB_BRANCH_NAMES.ronin,
    skills: JOB_ACTIVE_SKILLS.ronin,
    selectablePassives: JOB_SELECTABLE_PASSIVES.ronin,
    passive: {
      id: 'pas_ronin',
      jobId: 'ronin',
      name: 'Way of the Ronin',
      description: formatPassiveEffects(INNATE_PASSIVE_EFFECTS.ronin, 1),
      unlockJobLevel: 5,
    },
  },
};

export const JOB_LIST: JobDef[] = Object.values(JOBS);
export const STARTER_JOBS: JobDef[] = JOB_LIST.filter((j) => j.tier === 1);

export const WEAPON_TYPE_HANDEDNESS: Record<WeaponType, WeaponHandedness> = {
  sword: '1H',
  greatsword: '2H',
  hatchet: '1H',
  axe: '2H',
  hand_crossbow: '1H',
  bow: '2H',
  dagger: '1H',
  katana: '1H',
  wand: '1H',
  staff: '2H',
  mace: '1H',
  hammer: '2H',
  grimoire: '1H',
  scythe: '2H',
  rapier: '1H',
  lute: '2H',
  spear: '2H',
};

export function getWeaponHandedness(weaponType?: WeaponType, explicit?: WeaponHandedness): WeaponHandedness {
  if (explicit) return explicit;
  if (weaponType && WEAPON_TYPE_HANDEDNESS[weaponType]) return WEAPON_TYPE_HANDEDNESS[weaponType];
  return '1H';
}

export const WEAPON_TYPE_LABELS: Record<WeaponType, string> = {
  sword: 'Sword (1H)',
  greatsword: 'Greatsword (2H)',
  hatchet: 'Hand Axe (1H)',
  axe: 'Battleaxe (2H)',
  hand_crossbow: 'Hand Crossbow (1H)',
  bow: 'Longbow (2H)',
  dagger: 'Dagger (1H)',
  katana: 'Katana (1H)',
  wand: 'Arcane Wand (1H)',
  staff: 'Greatstaff (2H)',
  mace: 'Mace (1H)',
  hammer: 'Warhammer (2H)',
  grimoire: 'Grimoire (1H)',
  scythe: 'Soul Scythe (2H)',
  rapier: 'Rapier (1H)',
  lute: 'Grand Lute (2H)',
  spear: 'War Spear (2H)',
};

export interface WeaponCombatProfile {
  handed: WeaponHandedness;
  isRanged: boolean;
  reach: number;             // Melee reach (tiles) or Ranged max distance (tiles)
  arcDeg: number;            // Full swing arc width in degrees (melee)
  baseCooldownSec: number;   // Base attack interval in seconds (lower = faster)
  projSpeed?: number;        // Projectile travel speed (ranged only)
  projRadius?: number;       // Projectile hitbox radius (ranged only)
  twoHandPowerPct: number;   // Base ATK/MAG bonus % for 2H weapons (0 for 1H)
  speedModifier: number;     // Flat SPD bonus (+) or penalty (-) in DerivedStats
  slashDurationMs: number;   // Visual slash animation duration
  slashThickness: number;    // Visual slash stroke weight
  tempoLabel: string;        // Human-readable speed tag
}

export const WEAPON_COMBAT_PROFILES: Record<WeaponType, WeaponCombatProfile> = {
  // 1-Handed Weapons: Nimble, fast attack cadence, pairable with Sub-Weapons (-20% melee reach, -25% ranged reach)
  dagger:        { handed: '1H', isRanged: false, reach: 1.18, arcDeg: 68,  baseCooldownSec: 0.31, twoHandPowerPct: 0, speedModifier: 2,  slashDurationMs: 145, slashThickness: 4.5, tempoLabel: 'Very Fast' },
  rapier:        { handed: '1H', isRanged: false, reach: 1.82, arcDeg: 44,  baseCooldownSec: 0.38, twoHandPowerPct: 0, speedModifier: 2,  slashDurationMs: 155, slashThickness: 4.2, tempoLabel: 'Fast' },
  hatchet:       { handed: '1H', isRanged: false, reach: 1.38, arcDeg: 88,  baseCooldownSec: 0.41, twoHandPowerPct: 0, speedModifier: 1,  slashDurationMs: 175, slashThickness: 5.5, tempoLabel: 'Fast' },
  katana:        { handed: '1H', isRanged: false, reach: 1.88, arcDeg: 112, baseCooldownSec: 0.45, twoHandPowerPct: 0, speedModifier: 1,  slashDurationMs: 190, slashThickness: 5.8, tempoLabel: 'Swift' },
  sword:         { handed: '1H', isRanged: false, reach: 1.62, arcDeg: 102, baseCooldownSec: 0.46, twoHandPowerPct: 0, speedModifier: 0,  slashDurationMs: 195, slashThickness: 6.0, tempoLabel: 'Balanced' },
  mace:          { handed: '1H', isRanged: false, reach: 1.54, arcDeg: 92,  baseCooldownSec: 0.50, twoHandPowerPct: 0, speedModifier: 0,  slashDurationMs: 205, slashThickness: 6.4, tempoLabel: 'Steady' },
  hand_crossbow: { handed: '1H', isRanged: true,  reach: 4.9,  arcDeg: 0,   baseCooldownSec: 0.41, projSpeed: 17.2, projRadius: 0.34, twoHandPowerPct: 0, speedModifier: 1, slashDurationMs: 160, slashThickness: 4.5, tempoLabel: 'Fast' },
  wand:          { handed: '1H', isRanged: true,  reach: 5.1,  arcDeg: 0,   baseCooldownSec: 0.44, projSpeed: 14.2, projRadius: 0.40, twoHandPowerPct: 0, speedModifier: 1, slashDurationMs: 170, slashThickness: 5.0, tempoLabel: 'Fast' },
  grimoire:      { handed: '1H', isRanged: true,  reach: 5.3,  arcDeg: 0,   baseCooldownSec: 0.48, projSpeed: 13.4, projRadius: 0.44, twoHandPowerPct: 0, speedModifier: 0, slashDurationMs: 185, slashThickness: 5.0, tempoLabel: 'Balanced' },

  // 2-Handed Weapons: Higher Base ATK/MAG (+22%..+30%), longer/wider reach, NERFED Attack & Move Speed
  spear:         { handed: '2H', isRanged: false, reach: 2.60, arcDeg: 50,  baseCooldownSec: 0.64, twoHandPowerPct: 24, speedModifier: -4, slashDurationMs: 225, slashThickness: 5.4, tempoLabel: 'Deliberate' },
  greatsword:    { handed: '2H', isRanged: false, reach: 2.27, arcDeg: 146, baseCooldownSec: 0.72, twoHandPowerPct: 26, speedModifier: -6, slashDurationMs: 265, slashThickness: 8.2, tempoLabel: 'Slow · Heavy' },
  axe:           { handed: '2H', isRanged: false, reach: 2.14, arcDeg: 154, baseCooldownSec: 0.75, twoHandPowerPct: 28, speedModifier: -6, slashDurationMs: 270, slashThickness: 8.6, tempoLabel: 'Slow · Heavy' },
  hammer:        { handed: '2H', isRanged: false, reach: 2.08, arcDeg: 138, baseCooldownSec: 0.80, twoHandPowerPct: 30, speedModifier: -7, slashDurationMs: 285, slashThickness: 9.2, tempoLabel: 'Very Slow' },
  scythe:        { handed: '2H', isRanged: false, reach: 2.44, arcDeg: 158, baseCooldownSec: 0.74, twoHandPowerPct: 26, speedModifier: -5, slashDurationMs: 265, slashThickness: 7.8, tempoLabel: 'Slow · Wide' },
  bow:           { handed: '2H', isRanged: true,  reach: 6.4,  arcDeg: 0,   baseCooldownSec: 0.64, projSpeed: 16.2, projRadius: 0.38, twoHandPowerPct: 24, speedModifier: -4, slashDurationMs: 210, slashThickness: 5.5, tempoLabel: 'Deliberate' },
  staff:         { handed: '2H', isRanged: true,  reach: 5.9,  arcDeg: 0,   baseCooldownSec: 0.68, projSpeed: 12.8, projRadius: 0.50, twoHandPowerPct: 26, speedModifier: -5, slashDurationMs: 230, slashThickness: 6.5, tempoLabel: 'Slow · Heavy' },
  lute:          { handed: '2H', isRanged: true,  reach: 5.55, arcDeg: 0,   baseCooldownSec: 0.62, projSpeed: 13.0, projRadius: 0.58, twoHandPowerPct: 22, speedModifier: -4, slashDurationMs: 220, slashThickness: 6.0, tempoLabel: 'Deliberate' },
};

const DEFAULT_UNARMED_PROFILE: WeaponCombatProfile = {
  handed: '1H',
  isRanged: false,
  reach: 1.2,
  arcDeg: 75,
  baseCooldownSec: 0.42,
  twoHandPowerPct: 0,
  speedModifier: 0,
  slashDurationMs: 160,
  slashThickness: 4.8,
  tempoLabel: 'Fast',
};

export function getWeaponCombatProfile(weaponType?: WeaponType): WeaponCombatProfile {
  if (!weaponType) return DEFAULT_UNARMED_PROFILE;
  return WEAPON_COMBAT_PROFILES[weaponType] || DEFAULT_UNARMED_PROFILE;
}

export const ARMOR_CLASS_LABELS: Record<ArmorClass, string> = {
  light: 'Light Armor',
  medium: 'Medium Armor',
  heavy: 'Heavy Armor',
  all: 'Universal',
};

export interface ArmorClassProfile {
  label: string;
  shortEffect: string;
  description: string;
  defBonusPct: number;
  atkSpeedPenaltyPct: number;
  dodgeBonusPct: number;
  speedBonus: number;
  maxMpBonusPct: number;
  mpCostReductionPct: number;
}

export const ARMOR_CLASS_PROFILES: Record<ArmorClass, ArmorClassProfile> = {
  heavy: {
    label: 'Heavy Armor',
    shortEffect: '+5% DEF · -5% to -9% Atk Spd',
    description: 'Heavy Plate: Reinforces total DEF by +5%, trading 5–9% Attack Speed for weight.',
    defBonusPct: 5,
    atkSpeedPenaltyPct: 5,
    dodgeBonusPct: 0,
    speedBonus: 0,
    maxMpBonusPct: 0,
    mpCostReductionPct: 0,
  },
  medium: {
    label: 'Medium Armor',
    shortEffect: '+3% Dodge · +2 SPD',
    description: 'Agile Guard: Balances protection and mobility with +3% Dodge and +2 Speed.',
    defBonusPct: 0,
    atkSpeedPenaltyPct: 0,
    dodgeBonusPct: 3,
    speedBonus: 2,
    maxMpBonusPct: 0,
    mpCostReductionPct: 0,
  },
  light: {
    label: 'Light Armor',
    shortEffect: '+6% Max MP · -5% MP Cost',
    description: 'Arcane Weave: Channels mana flow for +6% Max MP and -5% Skill MP Cost.',
    defBonusPct: 0,
    atkSpeedPenaltyPct: 0,
    dodgeBonusPct: 0,
    speedBonus: 0,
    maxMpBonusPct: 6,
    mpCostReductionPct: 5,
  },
  all: {
    label: 'Universal',
    shortEffect: 'All Jobs',
    description: 'Universal gear usable by any job without class restriction.',
    defBonusPct: 0,
    atkSpeedPenaltyPct: 0,
    dodgeBonusPct: 0,
    speedBonus: 0,
    maxMpBonusPct: 0,
    mpCostReductionPct: 0,
  },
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
  armorClass?: ArmorClass,
  recommendedJobs?: JobId[]
): {
  canEquip: boolean;
  effectMultiplier: number;
  defMultiplier: number;
  defBonusPct: number;
  atkSpeedPenaltyPct: number;
  dodgePenalty: number;
  classTrait: string;
  classDescription: string;
  label: string;
  suitedLabel: string;
  status: 'optimal' | 'penalty';
} {
  const cls: ArmorClass = armorClass || 'all';
  const prof = ARMOR_CLASS_PROFILES[cls];
  const suitedLabel =
    recommendedJobs && recommendedJobs.length > 0
      ? recommendedJobs.map((j) => JOBS[j]?.name || j).join(', ')
      : cls === 'heavy'
        ? 'Paladin, Berserker, Runesmith'
        : cls === 'medium'
          ? 'Paladin, Berserker, Runesmith, Ranger, Assassin, Ronin, Cleric, Minstrel, Alchemist'
          : cls === 'light'
            ? 'Arcanist, Necromancer, Cleric, Alchemist, Minstrel, Ranger, Assassin, Ronin'
            : 'All Jobs';

  const job = JOBS[jobId];
  let canEquip = true;
  if (recommendedJobs && recommendedJobs.length > 0) {
    canEquip = recommendedJobs.includes(jobId);
  } else if (cls !== 'all') {
    canEquip = job.preferredArmorClasses.includes(cls);
  }

  if (!canEquip) {
    return {
      canEquip: false,
      effectMultiplier: 1.0,
      defMultiplier: 1.0,
      defBonusPct: prof.defBonusPct,
      atkSpeedPenaltyPct: prof.atkSpeedPenaltyPct,
      dodgePenalty: 0,
      classTrait: prof.shortEffect,
      classDescription: prof.description,
      label: `Cannot Equip (For: ${suitedLabel})`,
      suitedLabel,
      status: 'penalty',
    };
  }

  return {
    canEquip: true,
    effectMultiplier: 1.0,
    defMultiplier: 1 + prof.defBonusPct / 100,
    defBonusPct: prof.defBonusPct,
    atkSpeedPenaltyPct: prof.atkSpeedPenaltyPct,
    dodgePenalty: 0,
    classTrait: prof.shortEffect,
    classDescription: prof.description,
    label: prof.shortEffect,
    suitedLabel,
    status: 'optimal',
  };
}
