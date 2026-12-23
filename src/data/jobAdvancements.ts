import { JobAdvancementBranch, JobId, SkillDef, StatKey } from '../types/game';
import { TIER_2_UNLOCK_LEVEL, TIER_3_IS_HIDDEN, TIER_3_UNLOCK_LEVEL } from './balanceConfig';

function makeAdvSkill(
  id: string,
  jobId: JobId,
  name: string,
  description: string,
  opts: {
    mpCost: number;
    cd: number;
    dmg?: number;
    type?: SkillDef['damageType'];
    stat: StatKey;
    aoe?: number;
    target?: SkillDef['targetType'];
    heal?: number;
    selfStatus?: SkillDef['selfStatus'];
    secondarySelfStatus?: SkillDef['secondarySelfStatus'];
    statusApply?: SkillDef['statusApply'];
    secondaryStatusApply?: SkillDef['secondaryStatusApply'];
    special?: SkillDef['special'];
    color: string;
    unlockJobLevel?: number;
  }
): SkillDef {
  const isRangedJob = ['ranger', 'mage', 'cleric', 'alchemist', 'necromancer', 'bard'].includes(jobId);
  const normStatus = (st?: SkillDef['statusApply']) =>
    st ? { ...st, chance: st.chance > 1 ? Number((st.chance / 100).toFixed(2)) : st.chance } : undefined;
  return {
    id,
    jobId,
    name,
    description,
    unlockJobLevel: opts.unlockJobLevel ?? 1,
    maxLevel: 10,
    treeTier: 5,
    treeBranch: 'mastery',
    mpCost: opts.mpCost,
    mpPerLevel: 2,
    staminaCost: 5,
    cooldown: opts.cd,
    range: opts.target === 'self' ? 0 : isRangedJob ? 8 : opts.aoe ? 3 : 2,
    aoeRadius: opts.aoe || 0,
    targetType: opts.target || 'enemy',
    damageMult: opts.dmg,
    dmgMultPerLevel: opts.dmg ? 0.08 : undefined,
    damageType: opts.type || 'physical',
    scalingStat: opts.stat,
    scalingRatio: 0.7,
    healAmount: opts.heal,
    healPerLevel: opts.heal ? 8 : undefined,
    powerPerLevel: opts.selfStatus?.type === 'shield' ? 4 : 2,
    selfStatus: opts.selfStatus,
    secondarySelfStatus: opts.secondarySelfStatus,
    statusApply: normStatus(opts.statusApply),
    secondaryStatusApply: normStatus(opts.secondaryStatusApply),
    special: opts.special,
    color: opts.color,
  };
}

/**
 * Tier 2 Job Advancements (Unlock at Lv. 40) — 2 Branches per Base Job (20 total).
 * Advancing automatically refunds 100% of that job's Stat Points and Skill Points.
 */
export const TIER_2_BRANCHES: JobAdvancementBranch[] = [
  // KNIGHT
  {
    id: 't2_knight_sentinel',
    parentJobId: 'knight',
    tier: 2,
    name: 'Aegis Sentinel',
    title: 'Unbreakable Fortress',
    description: 'Pinnacle bastion specializing in colossal shield barriers, counter-taunts, and unyielding DEF.',
    accentColor: '#38bdf8',
    unlockLevel: TIER_2_UNLOCK_LEVEL,
    statBonuses: { vit: 10, str: 4, wis: 4 },
    passiveBonusText: '+10 VIT • +4 STR • +4 WIS • Unlocks Citadel Aegis, Bastion Judgement & Bulwark Shockwave',
    bonusSkills: [
      makeAdvSkill('sk_t2_fortress_wall', 'knight', 'Citadel Aegis', 'Raises a colossal VIT-scaled Shield barrier and fortifies DEF for 16s.', {
        mpCost: 26, cd: 3, target: 'self', stat: 'vit', color: '#38bdf8',
        selfStatus: { type: 'shield', turns: 4, power: 78 },
        secondarySelfStatus: { type: 'buff_def', turns: 4, power: 26 },
      }),
      makeAdvSkill('sk_t2_bastion_judge', 'knight', 'Bastion Judgement', 'Slams an iron decree across enemies, sundering DEF.', {
        mpCost: 24, cd: 2, dmg: 1.72, type: 'holy', stat: 'vit', aoe: 2, color: '#60a5fa',
        statusApply: { type: 'armor_break', turns: 3, power: 24, chance: 0.9 },
      }),
      makeAdvSkill('sk_t2_bulwark_shockwave', 'knight', 'Bulwark Shockwave', 'Radiates a fortress pulse stunning nearby foes and healing the Sentinel.', {
        mpCost: 28, cd: 3, dmg: 1.65, type: 'physical', stat: 'vit', aoe: 2, heal: 42, color: '#0ea5e9',
        statusApply: { type: 'stun', turns: 1, power: 1, chance: 0.65 },
      }),
    ],
  },
  {
    id: 't2_knight_crusader',
    parentJobId: 'knight',
    tier: 2,
    name: 'Dawn Crusader',
    title: 'Solar Lance of Valdris',
    description: 'Offensive holy vanguard blending consecrated greatsword strikes with radiant self-sustain.',
    accentColor: '#fbbf24',
    unlockLevel: TIER_2_UNLOCK_LEVEL,
    statBonuses: { str: 8, wis: 6, vit: 4 },
    passiveBonusText: '+8 STR • +6 WIS • +4 VIT • Unlocks Solar Reckoning, Radiant Vow & Dawnbreaker Lance',
    bonusSkills: [
      makeAdvSkill('sk_t2_solar_reckon', 'knight', 'Solar Reckoning', 'Calls down radiant steel dealing heavy holy-physical damage and burning foes.', {
        mpCost: 25, cd: 2, dmg: 2.02, type: 'holy', stat: 'str', color: '#fbbf24',
        statusApply: { type: 'burn', turns: 3, power: 18, chance: 0.8 },
      }),
      makeAdvSkill('sk_t2_radiant_vow', 'knight', 'Radiant Vow', 'Restores substantial HP and empowers +16% ATK for 16s.', {
        mpCost: 26, cd: 3, target: 'self', stat: 'wis', heal: 82, color: '#fde047',
        selfStatus: { type: 'buff_str', turns: 4, power: 16 },
      }),
      makeAdvSkill('sk_t2_dawnbreaker_lance', 'knight', 'Dawnbreaker Lance', 'Consecrated spear of light cleaving all foes and draining vitality.', {
        mpCost: 28, cd: 3, dmg: 1.92, type: 'holy', stat: 'str', aoe: 2, special: 'drain', color: '#f59e0b',
      }),
    ],
  },

  // BERSERKER
  {
    id: 't2_berserker_warlord',
    parentJobId: 'berserker',
    tier: 2,
    name: 'Crimson Warlord',
    title: 'Cleave of the Red Steppe',
    description: 'Relentless battlefield conqueror maximizing AoE cleaves, armor shatter, and bleed pressure.',
    accentColor: '#ef4444',
    unlockLevel: TIER_2_UNLOCK_LEVEL,
    statBonuses: { str: 10, vit: 5, agi: 3 },
    passiveBonusText: '+10 STR • +5 VIT • +3 AGI • Unlocks Cataclysm Cleave, Warlord Roar & Earthrender Slam',
    bonusSkills: [
      makeAdvSkill('sk_t2_cataclysm_cleave', 'berserker', 'Cataclysm Cleave', 'Seismic waraxe sweep cleaving all foes with deep bleeding wounds.', {
        mpCost: 26, cd: 2, dmg: 2.12, type: 'physical', stat: 'str', aoe: 2, color: '#ef4444',
        statusApply: { type: 'bleed', turns: 3, power: 22, chance: 0.9 },
      }),
      makeAdvSkill('sk_t2_warlord_roar', 'berserker', 'Warlord Roar', 'Ignites primal Rage (+22% ATK) for 16s.', {
        mpCost: 22, cd: 3, target: 'self', stat: 'str', color: '#f97316',
        selfStatus: { type: 'rage', turns: 4, power: 22 },
      }),
      makeAdvSkill('sk_t2_earthrender_slam', 'berserker', 'Earthrender Slam', 'Shatters the battlefield beneath all enemies with Armor Break & Stun.', {
        mpCost: 29, cd: 3, dmg: 2.0, type: 'physical', stat: 'str', aoe: 2, color: '#dc2626',
        statusApply: { type: 'armor_break', turns: 3, power: 26, chance: 0.9 },
        secondaryStatusApply: { type: 'stun', turns: 1, power: 1, chance: 0.55 },
      }),
    ],
  },
  {
    id: 't2_berserker_bloodreaver',
    parentJobId: 'berserker',
    tier: 2,
    name: 'Bloodreaver',
    title: 'Undying Fang',
    description: 'Ferocious lifesteal bruiser thriving at the edge of death by draining enemy vitality.',
    accentColor: '#be123c',
    unlockLevel: TIER_2_UNLOCK_LEVEL,
    statBonuses: { str: 8, vit: 7, luk: 3 },
    passiveBonusText: '+8 STR • +7 VIT • +3 LUK • Unlocks Sanguine Sever, Blood-Forged Hide & Crimson Cyclone',
    bonusSkills: [
      makeAdvSkill('sk_t2_crimson_drain', 'berserker', 'Sanguine Sever', 'Vicious overhead strike that drains HP back to the Bloodreaver.', {
        mpCost: 24, cd: 2, dmg: 2.22, type: 'physical', stat: 'str', special: 'drain', color: '#be123c',
      }),
      makeAdvSkill('sk_t2_blood_barrier', 'berserker', 'Blood-Forged Hide', 'Hardens battle scars into a durable shield and restores vitality.', {
        mpCost: 24, cd: 3, target: 'self', stat: 'vit', heal: 56, color: '#f43f5e',
        selfStatus: { type: 'shield', turns: 4, power: 72 },
      }),
      makeAdvSkill('sk_t2_crimson_cyclone', 'berserker', 'Crimson Cyclone', 'Whirling lifesteal tempest draining all surrounding foes.', {
        mpCost: 28, cd: 3, dmg: 1.96, type: 'physical', stat: 'str', aoe: 2, special: 'drain', color: '#e11d48',
        statusApply: { type: 'bleed', turns: 3, power: 18, chance: 0.85 },
      }),
    ],
  },

  // RANGER
  {
    id: 't2_ranger_deadeye',
    parentJobId: 'ranger',
    tier: 2,
    name: 'Horizon Deadeye',
    title: 'One Arrow, One Crown',
    description: 'Lethal sniper focusing on single-target critical execution and pinpoint armor piercing.',
    accentColor: '#84cc16',
    unlockLevel: TIER_2_UNLOCK_LEVEL,
    statBonuses: { dex: 10, luk: 5, agi: 3 },
    passiveBonusText: '+10 DEX • +5 LUK • +3 AGI • Unlocks Horizon Snipe, Windrunner Focus & Phantom Piercer',
    bonusSkills: [
      makeAdvSkill('sk_t2_piercing_horizon', 'ranger', 'Horizon Snipe', 'Hyper-velocity arrow dealing immense DEX-scaled damage and shredding DEF.', {
        mpCost: 25, cd: 2, dmg: 2.42, type: 'physical', stat: 'dex', color: '#a3e635',
        statusApply: { type: 'armor_break', turns: 3, power: 28, chance: 0.92 },
      }),
      makeAdvSkill('sk_t2_eagle_focus', 'ranger', 'Windrunner Focus', 'Surges AGI and battle tempo for 16s.', {
        mpCost: 20, cd: 3, target: 'self', stat: 'agi', color: '#4ade80',
        selfStatus: { type: 'buff_agi', turns: 4, power: 20 },
        secondarySelfStatus: { type: 'buff_str', turns: 4, power: 12 },
      }),
      makeAdvSkill('sk_t2_phantom_piercer', 'ranger', 'Phantom Piercer', 'Looses a spectral triple-arrow salvo tearing through all enemies.', {
        mpCost: 28, cd: 3, dmg: 2.0, type: 'physical', stat: 'dex', aoe: 2, color: '#84cc16',
        statusApply: { type: 'bleed', turns: 3, power: 20, chance: 0.85 },
      }),
    ],
  },
  {
    id: 't2_ranger_tempest',
    parentJobId: 'ranger',
    tier: 2,
    name: 'Stormcaller Archer',
    title: 'Arrows of the Squall',
    description: 'Elemental marksman blanketing enemies in lightning volleys and slowing traps.',
    accentColor: '#22d3ee',
    unlockLevel: TIER_2_UNLOCK_LEVEL,
    statBonuses: { dex: 7, agi: 7, int: 4 },
    passiveBonusText: '+7 DEX • +7 AGI • +4 INT • Unlocks Stormfall Barrage, Gale Veil & Thunderhead Shot',
    bonusSkills: [
      makeAdvSkill('sk_t2_stormfall', 'ranger', 'Stormfall Barrage', 'Rains electrified arrows across all foes with high Stun chance.', {
        mpCost: 27, cd: 3, dmg: 1.98, type: 'lightning', stat: 'dex', aoe: 2, color: '#22d3ee',
        statusApply: { type: 'stun', turns: 1, power: 1, chance: 0.6 },
      }),
      makeAdvSkill('sk_t2_gale_step', 'ranger', 'Gale Veil', 'Wraps in wind currents granting Stealth and swift recovery.', {
        mpCost: 22, cd: 3, target: 'self', stat: 'agi', heal: 48, color: '#38bdf8',
        selfStatus: { type: 'stealth', turns: 3, power: 35 },
      }),
      makeAdvSkill('sk_t2_thunderhead_shot', 'ranger', 'Thunderhead Shot', 'Fires a crackling storm-lance that chills and slows all struck foes.', {
        mpCost: 26, cd: 2, dmg: 2.1, type: 'lightning', stat: 'dex', aoe: 2, color: '#06b6d4',
        statusApply: { type: 'slow', turns: 3, power: 24, chance: 0.9 },
      }),
    ],
  },

  // ROGUE
  {
    id: 't2_rogue_nightblade',
    parentJobId: 'rogue',
    tier: 2,
    name: 'Nightblade',
    title: 'Phantom of the Velvet Dagger',
    description: 'Shadow executioner mastering stealth ambushes, blistering Speed, and lethal backstabs.',
    accentColor: '#f43f5e',
    unlockLevel: TIER_2_UNLOCK_LEVEL,
    statBonuses: { agi: 10, dex: 5, luk: 3 },
    passiveBonusText: '+10 AGI • +5 DEX • +3 LUK • Unlocks Eclipse Execution, Umbral Cloak & Phantom Tempest',
    bonusSkills: [
      makeAdvSkill('sk_t2_eclipse_exec', 'rogue', 'Eclipse Execution', 'Blinding twin-dagger ambush dealing colossal backstab burst.', {
        mpCost: 26, cd: 2, dmg: 2.52, type: 'dark', stat: 'agi', special: 'backstab', color: '#f43f5e',
      }),
      makeAdvSkill('sk_t2_umbral_cloak', 'rogue', 'Umbral Cloak', 'Vanishes into deep shadow for 9s while boosting agility.', {
        mpCost: 22, cd: 3, target: 'self', stat: 'agi', color: '#e11d48',
        selfStatus: { type: 'stealth', turns: 3, power: 35 },
        secondarySelfStatus: { type: 'buff_agi', turns: 4, power: 18 },
      }),
      makeAdvSkill('sk_t2_phantom_tempest', 'rogue', 'Phantom Tempest', 'Unleashes a dark flurry slicing all surrounding foes with Armor Break.', {
        mpCost: 28, cd: 3, dmg: 2.02, type: 'dark', stat: 'agi', aoe: 2, color: '#be123c',
        statusApply: { type: 'armor_break', turns: 3, power: 24, chance: 0.85 },
      }),
    ],
  },
  {
    id: 't2_rogue_venomancer',
    parentJobId: 'rogue',
    tier: 2,
    name: 'Venom Stalker',
    title: 'Master of Silent Blight',
    description: 'Toxin specialist shredding enemy resilience with multi-target venom blades and bleeding dots.',
    accentColor: '#10b981',
    unlockLevel: TIER_2_UNLOCK_LEVEL,
    statBonuses: { dex: 8, agi: 6, luk: 4 },
    passiveBonusText: '+8 DEX • +6 AGI • +4 LUK • Unlocks Blight Fan, Corrosive Fang & Viper Detonation',
    bonusSkills: [
      makeAdvSkill('sk_t2_blight_fan', 'rogue', 'Blight Fan of Knives', 'Hurls poisoned daggers at all foes, inflicting heavy Poison.', {
        mpCost: 25, cd: 2, dmg: 1.88, type: 'poison', stat: 'dex', aoe: 2, color: '#10b981',
        statusApply: { type: 'poison', turns: 4, power: 24, chance: 0.92 },
      }),
      makeAdvSkill('sk_t2_corrosive_fang', 'rogue', 'Corrosive Fang', 'Pierces vitals with acid-coated steel, bleeding and sundering DEF.', {
        mpCost: 23, cd: 2, dmg: 2.12, type: 'poison', stat: 'dex', color: '#34d399',
        statusApply: { type: 'armor_break', turns: 3, power: 26, chance: 0.9 },
        secondaryStatusApply: { type: 'bleed', turns: 3, power: 18, chance: 0.88 },
      }),
      makeAdvSkill('sk_t2_viper_detonation', 'rogue', 'Viper Detonation', 'Ruptures venom across all foes while siphoning life back.', {
        mpCost: 27, cd: 3, dmg: 1.94, type: 'poison', stat: 'dex', aoe: 2, special: 'drain', color: '#059669',
        statusApply: { type: 'curse', turns: 3, power: 22, chance: 0.85 },
      }),
    ],
  },

  // MAGE
  {
    id: 't2_mage_archmage',
    parentJobId: 'mage',
    tier: 2,
    name: 'Astral Archmage',
    title: 'Weaver of Starfire',
    description: 'Supreme elemental devastator commanding meteoric AoE spells and impenetrable mana wards.',
    accentColor: '#818cf8',
    unlockLevel: TIER_2_UNLOCK_LEVEL,
    statBonuses: { int: 11, wis: 5, agi: 2 },
    passiveBonusText: '+11 INT • +5 WIS • +2 AGI • Unlocks Astral Meteor, Aether Bastion & Starlight Beam',
    bonusSkills: [
      makeAdvSkill('sk_t2_astral_meteor', 'mage', 'Astral Meteor', 'Summons starfire across all enemies, dealing massive INT magic damage and Burn.', {
        mpCost: 34, cd: 3, dmg: 2.32, type: 'fire', stat: 'int', aoe: 2, color: '#818cf8',
        statusApply: { type: 'burn', turns: 3, power: 24, chance: 0.9 },
      }),
      makeAdvSkill('sk_t2_aether_bastion', 'mage', 'Aether Bastion', 'Weaves a dense INT-scaled arcane barrier absorbing incoming strikes.', {
        mpCost: 28, cd: 3, target: 'self', stat: 'int', color: '#38bdf8',
        selfStatus: { type: 'shield', turns: 4, power: 82 },
        secondarySelfStatus: { type: 'buff_int', turns: 4, power: 14 },
      }),
      makeAdvSkill('sk_t2_starlight_beam', 'mage', 'Starlight Beam', 'Focused cosmic lance obliterating a target and shattering magical defenses.', {
        mpCost: 30, cd: 2, dmg: 2.45, type: 'magic', stat: 'int', color: '#a78bfa',
        statusApply: { type: 'armor_break', turns: 3, power: 25, chance: 0.9 },
      }),
    ],
  },
  {
    id: 't2_mage_cryomancer',
    parentJobId: 'mage',
    tier: 2,
    name: 'Glacial Sovereign',
    title: 'Heart of Eternal Winter',
    description: 'Crowd-control spellcaster freezing battlefields solid while surging arcane intellect.',
    accentColor: '#38bdf8',
    unlockLevel: TIER_2_UNLOCK_LEVEL,
    statBonuses: { int: 9, wis: 7, vit: 2 },
    passiveBonusText: '+9 INT • +7 WIS • +2 VIT • Unlocks Absolute Zero, Arcane Mind Surge & Permafrost Spire',
    bonusSkills: [
      makeAdvSkill('sk_t2_absolute_zero', 'mage', 'Absolute Zero', 'Flash-freezes all enemies for heavy ice damage with high Freeze chance.', {
        mpCost: 32, cd: 3, dmg: 2.08, type: 'ice', stat: 'int', aoe: 2, color: '#38bdf8',
        statusApply: { type: 'freeze', turns: 2, power: 1, chance: 0.7 },
      }),
      makeAdvSkill('sk_t2_frost_surge', 'mage', 'Arcane Mind Surge', 'Elevates spellcraft (+20% Magic ATK) and grants a Frost Shield for 16s.', {
        mpCost: 24, cd: 3, target: 'self', stat: 'int', color: '#60a5fa',
        selfStatus: { type: 'buff_int', turns: 4, power: 20 },
        secondarySelfStatus: { type: 'shield', turns: 4, power: 58 },
      }),
      makeAdvSkill('sk_t2_permafrost_spire', 'mage', 'Permafrost Spire', 'Impales a target with crystalline frost, dealing massive ice damage and Slow.', {
        mpCost: 28, cd: 2, dmg: 2.34, type: 'ice', stat: 'int', color: '#0ea5e9',
        statusApply: { type: 'slow', turns: 3, power: 26, chance: 0.95 },
      }),
    ],
  },

  // CLERIC
  {
    id: 't2_cleric_high_priest',
    parentJobId: 'cleric',
    tier: 2,
    name: 'High Hierophant',
    title: 'Voice of Sanctuary',
    description: 'Master restorative healer sustaining the entire party with huge heals, shields, and cleanses.',
    accentColor: '#fde047',
    unlockLevel: TIER_2_UNLOCK_LEVEL,
    statBonuses: { wis: 10, vit: 5, int: 3 },
    passiveBonusText: '+10 WIS • +5 VIT • +3 INT • Unlocks Grand Benediction, Halo of Sanctuary & Seraphic Nova',
    bonusSkills: [
      makeAdvSkill('sk_t2_grand_benediction', 'cleric', 'Grand Benediction', 'Pours radiant healing across self & party and purifies all afflictions.', {
        mpCost: 30, cd: 2, target: 'self', stat: 'wis', heal: 128, special: 'purify', color: '#fde047',
      }),
      makeAdvSkill('sk_t2_halo_aegis', 'cleric', 'Halo of Sanctuary', 'Envelops the caster in a luminous holy shield and fortifies DEF.', {
        mpCost: 26, cd: 3, target: 'self', stat: 'wis', color: '#facc15',
        selfStatus: { type: 'shield', turns: 4, power: 86 },
        secondarySelfStatus: { type: 'buff_def', turns: 4, power: 26 },
      }),
      makeAdvSkill('sk_t2_seraphic_nova', 'cleric', 'Seraphic Nova', 'Sacred shockwave blasting all enemies while mending the caster.', {
        mpCost: 29, cd: 3, dmg: 1.85, type: 'holy', stat: 'wis', aoe: 2, heal: 56, color: '#fef08a',
      }),
    ],
  },
  {
    id: 't2_cleric_inquisitor',
    parentJobId: 'cleric',
    tier: 2,
    name: 'Dawn Inquisitor',
    title: 'Hammer of Judgement',
    description: 'Battle-priest unleashing searing holy magic that obliterates undead and dark titans.',
    accentColor: '#f59e0b',
    unlockLevel: TIER_2_UNLOCK_LEVEL,
    statBonuses: { wis: 8, int: 6, str: 4 },
    passiveBonusText: '+8 WIS • +6 INT • +4 STR • Unlocks Solar Verdict, Cleansing Smite & Judgment Seal',
    bonusSkills: [
      makeAdvSkill('sk_t2_solar_verdict', 'cleric', 'Solar Verdict', 'Pillar of holy light smiting all foes and weakening their assault.', {
        mpCost: 30, cd: 2, dmg: 2.12, type: 'holy', stat: 'wis', aoe: 2, color: '#f59e0b',
        statusApply: { type: 'curse', turns: 3, power: 24, chance: 0.85 },
      }),
      makeAdvSkill('sk_t2_cleansing_flame', 'cleric', 'Cleansing Smite', 'Focused holy beam dealing high damage while restoring caster HP.', {
        mpCost: 25, cd: 2, dmg: 2.2, type: 'holy', stat: 'wis', special: 'drain', color: '#fbbf24',
      }),
      makeAdvSkill('sk_t2_judgment_seal', 'cleric', 'Judgment Seal', 'Brands all foes with sacred fire that shatters DEF and Burns.', {
        mpCost: 28, cd: 3, dmg: 1.98, type: 'holy', stat: 'wis', aoe: 2, color: '#eab308',
        statusApply: { type: 'armor_break', turns: 3, power: 24, chance: 0.9 },
        secondaryStatusApply: { type: 'burn', turns: 3, power: 18, chance: 0.85 },
      }),
    ],
  },

  // ALCHEMIST
  {
    id: 't2_alchemist_pyromancer',
    parentJobId: 'alchemist',
    tier: 2,
    name: 'Brimstone Savant',
    title: 'Architect of Wildfires',
    description: 'Demolitions alchemist saturating battlefields with volatile firebombs and acid melts.',
    accentColor: '#fb923c',
    unlockLevel: TIER_2_UNLOCK_LEVEL,
    statBonuses: { int: 9, dex: 6, wis: 3 },
    passiveBonusText: '+9 INT • +6 DEX • +3 WIS • Unlocks Dragonfire Salvo, Vitriol Meltdown & Nova Catalyst',
    bonusSkills: [
      makeAdvSkill('sk_t2_dragonfire_salvo', 'alchemist', 'Dragonfire Salvo', 'Blankets all foes in alchemical napalm causing severe Burn.', {
        mpCost: 30, cd: 2, dmg: 2.12, type: 'fire', stat: 'int', aoe: 2, color: '#fb923c',
        statusApply: { type: 'burn', turns: 3, power: 26, chance: 0.92 },
      }),
      makeAdvSkill('sk_t2_acid_meltdown', 'alchemist', 'Vitriol Meltdown', 'Corrosive reagent bomb dissolving enemy armor and poisoning.', {
        mpCost: 26, cd: 2, dmg: 2.02, type: 'poison', stat: 'int', aoe: 2, color: '#34d399',
        statusApply: { type: 'armor_break', turns: 3, power: 30, chance: 0.92 },
        secondaryStatusApply: { type: 'poison', turns: 3, power: 18, chance: 0.88 },
      }),
      makeAdvSkill('sk_t2_nova_catalyst', 'alchemist', 'Nova Catalyst', 'Volatile plasma flask shocking all foes with lightning & Stun.', {
        mpCost: 28, cd: 3, dmg: 2.06, type: 'lightning', stat: 'int', aoe: 2, color: '#facc15',
        statusApply: { type: 'stun', turns: 1, power: 1, chance: 0.55 },
      }),
    ],
  },
  {
    id: 't2_alchemist_apothecary',
    parentJobId: 'alchemist',
    tier: 2,
    name: 'Philosopher Apothecary',
    title: 'Keeper of the Panacea',
    description: 'Transmutation master brewing battle panaceas, shields, and party-wide combat tonics.',
    accentColor: '#34d399',
    unlockLevel: TIER_2_UNLOCK_LEVEL,
    statBonuses: { wis: 9, int: 6, vit: 3 },
    passiveBonusText: '+9 WIS • +6 INT • +3 VIT • Unlocks Philosopher Panacea, Quicksilver Elixir & Alchemical Surge',
    bonusSkills: [
      makeAdvSkill('sk_t2_panacea', 'alchemist', 'Philosopher Panacea', 'Restores huge HP, purifies debuffs, and reinforces DEF.', {
        mpCost: 28, cd: 3, target: 'self', stat: 'wis', heal: 118, special: 'purify', color: '#34d399',
        selfStatus: { type: 'buff_def', turns: 4, power: 28 },
      }),
      makeAdvSkill('sk_t2_quicksilver_mist', 'alchemist', 'Quicksilver Elixir', 'Grants an alchemical shield and surges party tempo.', {
        mpCost: 26, cd: 3, target: 'self', stat: 'int', special: 'party_buff', color: '#2dd4bf',
        selfStatus: { type: 'shield', turns: 4, power: 80 },
        secondarySelfStatus: { type: 'buff_agi', turns: 4, power: 16 },
      }),
      makeAdvSkill('sk_t2_alchemical_surge', 'alchemist', 'Alchemical Surge', 'Unleashes transmuted blight across foes while draining life.', {
        mpCost: 28, cd: 2, dmg: 1.98, type: 'poison', stat: 'int', aoe: 2, special: 'drain', color: '#10b981',
      }),
    ],
  },

  // NECROMANCER
  {
    id: 't2_necromancer_lich',
    parentJobId: 'necromancer',
    tier: 2,
    name: 'Dread Lich',
    title: 'Monarch of Pale Fire',
    description: 'Immortal dark caster draining massive life force and unleashing cataclysmic shadow novas.',
    accentColor: '#a855f7',
    unlockLevel: TIER_2_UNLOCK_LEVEL,
    statBonuses: { int: 11, wis: 5, luk: 2 },
    passiveBonusText: '+11 INT • +5 WIS • +2 LUK • Unlocks Soul Cataclysm, Phylactery Ward & Void Annihilation',
    bonusSkills: [
      makeAdvSkill('sk_t2_soul_cataclysm', 'necromancer', 'Soul Cataclysm', 'Detonates dark energy across all foes while siphoning life.', {
        mpCost: 34, cd: 3, dmg: 2.22, type: 'dark', stat: 'int', aoe: 2, special: 'drain', color: '#a855f7',
      }),
      makeAdvSkill('sk_t2_phylactery_ward', 'necromancer', 'Phylactery Ward', 'Summons an obsidian bone barrier absorbing heavy damage & boosting MAG.', {
        mpCost: 26, cd: 3, target: 'self', stat: 'wis', color: '#c084fc',
        selfStatus: { type: 'shield', turns: 4, power: 82 },
        secondarySelfStatus: { type: 'buff_int', turns: 4, power: 15 },
      }),
      makeAdvSkill('sk_t2_void_annihilation', 'necromancer', 'Void Annihilation', 'Pierces a single foe with abyssal frost, dealing colossal dark damage & Freeze.', {
        mpCost: 30, cd: 2, dmg: 2.38, type: 'dark', stat: 'int', color: '#7e22ce',
        statusApply: { type: 'freeze', turns: 1, power: 1, chance: 0.6 },
      }),
    ],
  },
  {
    id: 't2_necromancer_reaper',
    parentJobId: 'necromancer',
    tier: 2,
    name: 'Ossuary Commander',
    title: 'General of the Silent Legion',
    description: 'Master summoner and hexer raising elite bone champions while crippling enemy offense.',
    accentColor: '#6366f1',
    unlockLevel: TIER_2_UNLOCK_LEVEL,
    statBonuses: { wis: 9, int: 7, vit: 2 },
    passiveBonusText: '+9 WIS • +7 INT • +2 VIT • Unlocks Raise Dread Knight, Abyssal Hex & Bone Tempest',
    bonusSkills: [
      makeAdvSkill('sk_t2_death_knight', 'necromancer', 'Raise Dread Knight', 'Summons a battle-hardened undead warrior to fight at your side.', {
        mpCost: 30, cd: 3, target: 'self', stat: 'wis', special: 'summon_skeleton', color: '#818cf8',
      }),
      makeAdvSkill('sk_t2_abyssal_hex', 'necromancer', 'Abyssal Hex', 'Blankets all foes in crippling Curse and dark agony.', {
        mpCost: 28, cd: 2, dmg: 1.96, type: 'dark', stat: 'int', aoe: 2, color: '#7c3aed',
        statusApply: { type: 'curse', turns: 4, power: 30, chance: 0.92 },
      }),
      makeAdvSkill('sk_t2_bone_tempest', 'necromancer', 'Bone Tempest', 'Commands spectral lances across all foes, shattering armor & bleeding.', {
        mpCost: 29, cd: 3, dmg: 2.04, type: 'dark', stat: 'wis', aoe: 2, color: '#6366f1',
        statusApply: { type: 'armor_break', turns: 3, power: 25, chance: 0.88 },
        secondaryStatusApply: { type: 'bleed', turns: 3, power: 18, chance: 0.85 },
      }),
    ],
  },

  // BLACKSMITH
  {
    id: 't2_blacksmith_runelord',
    parentJobId: 'blacksmith',
    tier: 2,
    name: 'Anvil Runelord',
    title: 'Breaker of Mountain Steel',
    description: 'Armored forge-knight wielding runic shields and seismic armor-crushing blows.',
    accentColor: '#f97316',
    unlockLevel: TIER_2_UNLOCK_LEVEL,
    statBonuses: { vit: 9, str: 7, dex: 2 },
    passiveBonusText: '+9 VIT • +7 STR • +2 DEX • Unlocks Molten Runic Aegis, Seismic Sundering & Runeforge Nova',
    bonusSkills: [
      makeAdvSkill('sk_t2_molten_aegis', 'blacksmith', 'Molten Runic Aegis', 'Forges a glowing armor shield and bolsters DEF for 16s.', {
        mpCost: 26, cd: 3, target: 'self', stat: 'vit', color: '#f97316',
        selfStatus: { type: 'shield', turns: 4, power: 84 },
        secondarySelfStatus: { type: 'buff_def', turns: 4, power: 26 },
      }),
      makeAdvSkill('sk_t2_seismic_sunder', 'blacksmith', 'Seismic Sundering', 'Crushes enemy lines with molten shockwaves that shatter DEF.', {
        mpCost: 26, cd: 2, dmg: 2.08, type: 'fire', stat: 'str', aoe: 2, color: '#fb923c',
        statusApply: { type: 'armor_break', turns: 3, power: 32, chance: 0.95 },
      }),
      makeAdvSkill('sk_t2_runeforge_nova', 'blacksmith', 'Runeforge Nova', 'Detonates superheated forge runes stunning and burning nearby foes.', {
        mpCost: 28, cd: 3, dmg: 1.98, type: 'fire', stat: 'vit', aoe: 2, color: '#f59e0b',
        statusApply: { type: 'burn', turns: 3, power: 22, chance: 0.9 },
        secondaryStatusApply: { type: 'stun', turns: 1, power: 1, chance: 0.5 },
      }),
    ],
  },
  {
    id: 't2_blacksmith_titanforger',
    parentJobId: 'blacksmith',
    tier: 2,
    name: 'Titanforger',
    title: 'Hammer of the Volcano',
    description: 'Offensive smithing colossus unleashing staggering single-target warhammer strikes.',
    accentColor: '#ea580c',
    unlockLevel: TIER_2_UNLOCK_LEVEL,
    statBonuses: { str: 10, dex: 5, vit: 3 },
    passiveBonusText: '+10 STR • +5 DEX • +3 VIT • Unlocks Titan Anvil Drop, Hearthfire Overdrive & Magma Breaker',
    bonusSkills: [
      makeAdvSkill('sk_t2_titan_hammer', 'blacksmith', 'Titan Anvil Drop', 'Catastrophic overhead hammer blow dealing massive damage and Stun.', {
        mpCost: 28, cd: 3, dmg: 2.45, type: 'fire', stat: 'str', color: '#ea580c',
        statusApply: { type: 'stun', turns: 1, power: 1, chance: 0.8 },
      }),
      makeAdvSkill('sk_t2_hearth_temper', 'blacksmith', 'Hearthfire Overdrive', 'Superheats weapons for +20% Physical ATK & a Forge Shield.', {
        mpCost: 22, cd: 3, target: 'self', stat: 'str', color: '#f59e0b',
        selfStatus: { type: 'buff_str', turns: 4, power: 20 },
        secondarySelfStatus: { type: 'shield', turns: 4, power: 54 },
      }),
      makeAdvSkill('sk_t2_magma_breaker', 'blacksmith', 'Magma Breaker', 'Sweeps volcanic steel across all foes with Armor Break & Burn.', {
        mpCost: 28, cd: 2, dmg: 2.1, type: 'fire', stat: 'str', aoe: 2, color: '#dc2626',
        statusApply: { type: 'armor_break', turns: 3, power: 26, chance: 0.9 },
      }),
    ],
  },

  // BARD
  {
    id: 't2_bard_virtuoso',
    parentJobId: 'bard',
    tier: 2,
    name: 'Grand Virtuoso',
    title: 'Conductor of Valdris',
    description: 'Master war-musician inspiring unstoppable party buffs, heals, and sonic crescendos.',
    accentColor: '#f472b6',
    unlockLevel: TIER_2_UNLOCK_LEVEL,
    statBonuses: { wis: 8, luk: 6, agi: 4 },
    passiveBonusText: '+8 WIS • +6 LUK • +4 AGI • Unlocks Symphony of Valor, Aria of Renewal & Resonant Finale',
    bonusSkills: [
      makeAdvSkill('sk_t2_symphony_valor', 'bard', 'Symphony of Valor', 'Rallies the entire party with +19% ATK & renewed courage.', {
        mpCost: 26, cd: 3, target: 'self', stat: 'wis', special: 'party_buff', color: '#f472b6',
        selfStatus: { type: 'buff_str', turns: 4, power: 19 },
        secondarySelfStatus: { type: 'buff_def', turns: 4, power: 18 },
      }),
      makeAdvSkill('sk_t2_aria_renewal', 'bard', 'Aria of Renewal', 'Soothing grand melody healing self and party while cleansing debuffs.', {
        mpCost: 28, cd: 3, target: 'self', stat: 'wis', heal: 108, special: 'purify', color: '#ec4899',
      }),
      makeAdvSkill('sk_t2_resonant_finale', 'bard', 'Resonant Finale', 'Thunderous acoustic wave blasting all enemies with Curse & Stun.', {
        mpCost: 28, cd: 2, dmg: 2.02, type: 'magic', stat: 'wis', aoe: 2, color: '#db2777',
        statusApply: { type: 'curse', turns: 3, power: 24, chance: 0.9 },
        secondaryStatusApply: { type: 'stun', turns: 1, power: 1, chance: 0.45 },
      }),
    ],
  },
  {
    id: 't2_bard_gilded_gambler',
    parentJobId: 'bard',
    tier: 2,
    name: 'Gilded Trickster',
    title: 'Fortune Sovereign',
    description: 'Lucky swashbuckler turning Gold, Speed, and sonic blades into explosive critical bursts.',
    accentColor: '#fbbf24',
    unlockLevel: TIER_2_UNLOCK_LEVEL,
    statBonuses: { luk: 10, agi: 5, dex: 3 },
    passiveBonusText: '+10 LUK • +5 AGI • +3 DEX • Unlocks Sovereign Jackpot, Tempo of Fortune & Royal Flush',
    bonusSkills: [
      makeAdvSkill('sk_t2_jackpot', 'bard', 'Sovereign Jackpot', 'Hurls enchanted gold barrage dealing LUK-scaled AoE damage and stealing coin.', {
        mpCost: 26, cd: 2, dmg: 2.08, type: 'holy', stat: 'luk', aoe: 2, special: 'gold_steal', color: '#fbbf24',
      }),
      makeAdvSkill('sk_t2_golden_finale', 'bard', 'Tempo of Fortune', 'Surges agility and battle poise (+18% AGI & +12% ATK) for 16s.', {
        mpCost: 22, cd: 3, target: 'self', stat: 'luk', color: '#f59e0b',
        selfStatus: { type: 'buff_agi', turns: 4, power: 18 },
        secondarySelfStatus: { type: 'buff_str', turns: 4, power: 12 },
      }),
      makeAdvSkill('sk_t2_royal_flush', 'bard', 'Royal Flush', 'Dazzling lucky strike piercing a single target for immense LUK burst & Gold.', {
        mpCost: 27, cd: 2, dmg: 2.38, type: 'physical', stat: 'luk', special: 'gold_steal', color: '#fde047',
      }),
    ],
  },

  // RONIN
  {
    id: 't2_ronin_kensei',
    parentJobId: 'ronin',
    tier: 2,
    name: 'Kensei',
    title: 'Sovereign of the Unsheathed Blade',
    description: 'Supreme sword saint mastering instant iaido slashes, blossom shockwaves, and unyielding sword focus.',
    accentColor: '#f43f5e',
    unlockLevel: TIER_2_UNLOCK_LEVEL,
    statBonuses: { dex: 10, str: 6, agi: 4 },
    passiveBonusText: '+10 DEX • +6 STR • +4 AGI • Unlocks Sakura Iaijutsu, Void Draw & Mirror Stance',
    bonusSkills: [
      makeAdvSkill('sk_t2_sakura_iaijutsu', 'ronin', 'Sakura Iaijutsu', 'Blinding draw-slash storm cleaving every nearby enemy with lethal Bleed.', {
        mpCost: 26, cd: 2, dmg: 2.18, type: 'physical', stat: 'dex', aoe: 2, color: '#f43f5e',
        statusApply: { type: 'bleed', turns: 3, power: 24, chance: 0.92 },
      }),
      makeAdvSkill('sk_t2_void_draw', 'ronin', 'Void Draw', 'Single-stroke execution cutting through guard and shattering enemy DEF.', {
        mpCost: 25, cd: 2, dmg: 2.48, type: 'physical', stat: 'dex', color: '#fb7185',
        statusApply: { type: 'armor_break', turns: 3, power: 28, chance: 0.92 },
      }),
      makeAdvSkill('sk_t2_mirror_stance', 'ronin', 'Mirror Stance', 'Enters transcendent stillness granting +18% ATK, +16% AGI & a wind barrier.', {
        mpCost: 24, cd: 3, target: 'self', stat: 'agi', color: '#fda4af',
        selfStatus: { type: 'buff_str', turns: 4, power: 18 },
        secondarySelfStatus: { type: 'shield', turns: 4, power: 64 },
      }),
    ],
  },
  {
    id: 't2_ronin_ashina',
    parentJobId: 'ronin',
    tier: 2,
    name: 'Tempest Lancer',
    title: 'Master of Yumi & Yari',
    description: 'Versatile battlefield vanguard weaving long-range spirit arrows, lightning spear thrusts, and gale defenses.',
    accentColor: '#38bdf8',
    unlockLevel: TIER_2_UNLOCK_LEVEL,
    statBonuses: { dex: 8, str: 6, vit: 4, agi: 2 },
    passiveBonusText: '+8 DEX • +6 STR • +4 VIT • +2 AGI • Unlocks Gale Spear Barrage, Kyudo Sky-Piercer & Tessen Gale Ward',
    bonusSkills: [
      makeAdvSkill('sk_t2_gale_spear', 'ronin', 'Gale Spear Barrage', 'Rapid storm-infused polearm strikes piercing foes with lightning & Stun.', {
        mpCost: 26, cd: 2, dmg: 2.12, type: 'lightning', stat: 'str', aoe: 2, color: '#38bdf8',
        statusApply: { type: 'stun', turns: 1, power: 1, chance: 0.58 },
      }),
      makeAdvSkill('sk_t2_sky_piercer', 'ronin', 'Kyudo Sky-Piercer', 'Looses a celestial great-arrow tearing through all foes along the field.', {
        mpCost: 27, cd: 2, dmg: 2.26, type: 'physical', stat: 'dex', aoe: 2, color: '#7dd3fc',
        statusApply: { type: 'armor_break', turns: 3, power: 26, chance: 0.9 },
      }),
      makeAdvSkill('sk_t2_tessen_ward', 'ronin', 'Tessen Gale Ward', 'Whirls wind barriers granting sturdy Shield, +22% DEF & healing breath.', {
        mpCost: 25, cd: 3, target: 'self', stat: 'vit', heal: 64, color: '#0ea5e9',
        selfStatus: { type: 'shield', turns: 4, power: 76 },
        secondarySelfStatus: { type: 'buff_def', turns: 4, power: 22 },
      }),
    ],
  },
];

/**
 * Tier 3 Secret Advancements (Hidden Unlock Level: TIER_3_UNLOCK_LEVEL = 75, isHidden: true).
 * 2 mythic branches for every Tier 2 branch (44 total) — complete Skill Tree framework ready for endgame!
 */
const TIER_3_SEEDS: Record<string, [string, string, string, string]> = {
  t2_knight_sentinel: ['Immortal Bulwark', 'Eternal Wall of Valdris', 'Valdris Sovereign', 'Shield of the Crown'],
  t2_knight_crusader: ['Solar Archon', 'Avatar of Dawn', 'Seraphic Templar', 'Herald of Radiant Steel'],
  t2_berserker_warlord: ['Apocalypse Chieftain', 'Breaker of Empires', 'Stormfury Titan', 'Thunder of the Steppe'],
  t2_berserker_bloodreaver: ['Crimson Sovereign', 'Undying Lord of War', 'Abyssal Ravager', 'Fang of Eternal Frenzy'],
  t2_ranger_deadeye: ['Astraea Marksman', 'Star-Piercing Eye', 'Phantom Sovereign', 'Unseen Horizon'],
  t2_ranger_tempest: ['Skybreaker Warden', 'Lord of the Gale', 'Thunderhawk Sage', 'Tempest Incarnate'],
  t2_rogue_nightblade: ['Void Monarch', 'Crown of Shadows', 'Dusk Phantom', 'Whisper of Oblivion'],
  t2_rogue_venomancer: ['Plague Sovereign', 'Alchemical Viper', 'Blight Emperor', 'Venom of the Abyss'],
  t2_mage_archmage: ['Celestial Magus', 'Architect of Stars', 'Chrono Sovereign', 'Master of Infinite Mana'],
  t2_mage_cryomancer: ['Permafrost Monarch', 'Throne of Zero', 'Glacial Archon', 'Shatterer of Time'],
  t2_cleric_high_priest: ['Divine Saint', 'Miracle of Valdris', 'Empyrean Oracle', 'Beacon of Immortality'],
  t2_cleric_inquisitor: ['Judgement Seraph', 'Wrath of the Sun', 'Solar Exorcist', 'Purifier of Realms'],
  t2_alchemist_pyromancer: ['Supernova Savant', 'Crucible of Stars', 'Hellfire Artificer', 'Master of Cataclysm'],
  t2_alchemist_apothecary: ['Immortal Transmuter', 'Bearer of the Stone', 'Aether Elixirist', 'Sovereign of Life'],
  t2_necromancer_lich: ['Eternal Overlich', 'Lord of the Black Sun', 'Void Necromarch', 'Sovereign of Ash'],
  t2_necromancer_reaper: ['Legion Emperor', 'Commander of Ten Thousand', 'Abyssal Harvester', 'Reaper of Crowns'],
  t2_blacksmith_runelord: ['World-Anvil Guardian', 'Living Citadel', 'Mythril Sovereign', 'Keeper of Elder Runes'],
  t2_blacksmith_titanforger: ['Starforge Colossus', 'Hammer of Creation', 'Volcanic Demigod', 'Breaker of Worlds'],
  t2_bard_virtuoso: ['Celestial Maestro', 'Voice of the Cosmos', 'Mythic Chorister', 'Hymn of Eternity'],
  t2_bard_gilded_gambler: ['Emperor of Fate', 'Master of Golden Dice', 'Astral Trickster', 'Legend of Fortune'],
  t2_ronin_kensei: ['Heavenly Sword Saint', 'One Cut Across Eternity', 'Sakura Sovereign', 'Blade of the Crimson Moon'],
  t2_ronin_ashina: ['Dragonstorm Shogun', 'Sovereign of Sky & Yari', 'Tempest Grandmaster', 'Lord of Ten Thousand Winds'],
};

export const TIER_3_BRANCHES: JobAdvancementBranch[] = TIER_2_BRANCHES.flatMap((t2) => {
  const pair = TIER_3_SEEDS[t2.id];
  if (!pair) return [];
  const [nameA, titleA, nameB, titleB] = pair;
  const primaryStat = (Object.keys(t2.statBonuses)[0] as StatKey) || 'str';
  return [
    {
      id: `t3_${t2.id}_a`,
      parentJobId: t2.parentJobId,
      parentTier2Id: t2.id,
      tier: 3,
      name: nameA,
      title: titleA,
      description: `Secret pinnacle evolution of ${t2.name}. Unlocks mythic stat transcendence and a signature ultimate art.`,
      accentColor: '#fbbf24',
      unlockLevel: TIER_3_UNLOCK_LEVEL,
      isHidden: TIER_3_IS_HIDDEN,
      statBonuses: { ...t2.statBonuses, [primaryStat]: (t2.statBonuses[primaryStat] || 6) + 8 },
      passiveBonusText: 'Mythic Transcendence • Massive Primary Stat Surge • Unlocks Ultimate Pinnacle Skill',
      bonusSkills: [
        makeAdvSkill(`sk_t3_${t2.id}_a`, t2.parentJobId, `${nameA}'s Verdict`, `Unleashes the pinnacle arcane/martial secret of the ${nameA} across all enemies.`, {
          mpCost: 42, cd: 4, dmg: 2.85, type: primaryStat === 'int' || primaryStat === 'wis' ? 'holy' : 'physical', stat: primaryStat, aoe: 2, color: '#fbbf24',
        }),
      ],
    },
    {
      id: `t3_${t2.id}_b`,
      parentJobId: t2.parentJobId,
      parentTier2Id: t2.id,
      tier: 3,
      name: nameB,
      title: titleB,
      description: `Secret sovereign evolution of ${t2.name}. Grants supreme survivability and a transcendent dominion technique.`,
      accentColor: '#c084fc',
      unlockLevel: TIER_3_UNLOCK_LEVEL,
      isHidden: TIER_3_IS_HIDDEN,
      statBonuses: { ...t2.statBonuses, vit: (t2.statBonuses.vit || 4) + 6, [primaryStat]: (t2.statBonuses[primaryStat] || 6) + 5 },
      passiveBonusText: 'Sovereign Ascension • Supreme Combat Resilience • Unlocks Dominion Ultimate Skill',
      bonusSkills: [
        makeAdvSkill(`sk_t3_${t2.id}_b`, t2.parentJobId, `${nameB}'s Dominion`, `Channels the transcendent dominion of ${nameB}, shattering foes and shielding the user.`, {
          mpCost: 40, cd: 4, dmg: 2.55, type: 'holy', stat: primaryStat, aoe: 2, color: '#c084fc',
          selfStatus: { type: 'shield', turns: 3, power: 45 },
        }),
      ],
    },
  ];
});

export function getTier2BranchesForJob(jobId: JobId): JobAdvancementBranch[] {
  return TIER_2_BRANCHES.filter((b) => b.parentJobId === jobId);
}

export function getTier3BranchesForTier2(tier2Id: string): JobAdvancementBranch[] {
  return TIER_3_BRANCHES.filter((b) => b.parentTier2Id === tier2Id);
}

export function getAdvancementBranchById(branchId?: string): JobAdvancementBranch | undefined {
  if (!branchId) return undefined;
  return (
    TIER_2_BRANCHES.find((b) => b.id === branchId) ||
    TIER_3_BRANCHES.find((b) => b.id === branchId)
  );
}
