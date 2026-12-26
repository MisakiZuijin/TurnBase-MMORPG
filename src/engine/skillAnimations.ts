import { SkillDef } from '../types/game';

export type SkillAnimPattern =
  | 'holy_sword_descent'
  | 'shield_bash_shock'
  | 'aegis_dome_fortress'
  | 'war_banner_rally'
  | 'whirlwind_cyclone'
  | 'guillotine_cleave'
  | 'seismic_fissure'
  | 'savage_roar_pulse'
  | 'arrow_rain_barrage'
  | 'sniper_rail_beam'
  | 'shadow_cross_execute'
  | 'shadow_cloak_vanish'
  | 'venom_lotus_cloud'
  | 'meteor_cataclysm'
  | 'inferno_pillar'
  | 'frost_nova_spire'
  | 'thunderstorm_bolts'
  | 'arcane_singularity'
  | 'holy_sanctuary_heal'
  | 'heavenly_wrath_pillars'
  | 'necrotic_reaper_scythe'
  | 'graveyard_ritual'
  | 'sonic_music_notes'
  | 'gilded_coin_burst'
  | 'transcendent_ultimate';

export type HeroSkillMotion =
  | 'lunge'
  | 'overhead'
  | 'spin'
  | 'channel'
  | 'recoil'
  | 'shield_brace'
  | 'vanish'
  | 'flourish';

export interface SkillAnimationSpec {
  pattern: SkillAnimPattern;
  motion: HeroSkillMotion;
  animLockSec: number; // Strictly 0.50s .. 1.00s global skill animation recovery
  durationMs: number;
  anchor: 'caster' | 'target' | 'line' | 'front';
  radiusTiles: number;
  accentColor: string;
  secondaryColor: string;
  variant?: string; // e.g. 'sakura', 'crimson', 'shadow', 'lightning', 'poison', 'fire', 'ice', 'holy', 'starfall', 'hammer'
}

export interface RealtimeSkillEffect {
  id: string;
  pattern: SkillAnimPattern;
  x: number; // origin X (tile coords)
  y: number; // origin Y (tile coords)
  tx: number; // target X (tile coords)
  ty: number; // target Y (tile coords)
  angle: number;
  radiusTiles: number;
  color: string;
  secondaryColor: string;
  variant?: string;
  createdAt: number;
  durationMs: number;
}

export interface ActiveHeroSkillAnim {
  skillId: string;
  skillName: string;
  motion: HeroSkillMotion;
  color: string;
  angle: number;
  startedAt: number;
  durationMs: number;
}

export interface HeroMotionTransform {
  offsetX: number;
  offsetY: number;
  tiltRad: number;
  scaleX: number;
  scaleY: number;
  alphaMult: number;
  glowColor: string | null;
  progress: number;
}

function clampLock(sec: number): number {
  return Math.round(Math.max(0.5, Math.min(1.0, sec)) * 100) / 100;
}

/**
 * Resolves a rich, description-faithful visual animation & 0.50s–1.00s cast-lock duration
 * for EVERY active skill across all 11 base jobs + Tier 2 & Tier 3 advancements.
 */
export function resolveSkillAnimationSpec(skill: SkillDef): SkillAnimationSpec {
  const id = skill.id;
  const nameL = skill.name.toLowerCase();
  const descL = skill.description.toLowerCase();
  const text = `${nameL} ${descL}`;
  const color = skill.color || '#38bdf8';
  const tier = skill.treeTier || 1;
  const isAdv3 = id.startsWith('sk_t3_');
  const isAdv2 = id.startsWith('sk_t2_');
  const tierBonus = isAdv3 ? 0.22 : isAdv2 ? 0.14 : (tier - 1) * 0.055;

  // 0) Tier 3 Mythic Ultimates (0.95s - 1.00s grand animation)
  if (isAdv3) {
    return {
      pattern: 'transcendent_ultimate',
      motion: skill.damageType === 'physical' ? 'overhead' : 'channel',
      animLockSec: 0.98,
      durationMs: 1120,
      anchor: 'caster',
      radiusTiles: 4.2,
      accentColor: color,
      secondaryColor: '#fef08a',
      variant: skill.jobId,
    };
  }

  // 1) Meteor / Falling Star / Solar Crucible / Dragonfire Salvo (0.90s - 1.00s)
  if (
    id === 'mg_o5' ||
    id === 'sk_t2_astral_meteor' ||
    id === 'al_o5' ||
    id === 'sk_t2_dragonfire_salvo' ||
    text.includes('meteor') ||
    text.includes('falling star') ||
    text.includes('crucible')
  ) {
    const isAstral = id === 'sk_t2_astral_meteor';
    return {
      pattern: 'meteor_cataclysm',
      motion: 'channel',
      animLockSec: clampLock(0.88 + (tier >= 5 || isAdv2 ? 0.1 : 0)),
      durationMs: 1080,
      anchor: 'target',
      radiusTiles: 3.1,
      accentColor: color,
      secondaryColor: isAstral ? '#e0e7ff' : '#fde047',
      variant: isAstral ? 'astral' : 'fire',
    };
  }

  // 2) Holy Sword / Hammer Descent (Sovereign Judgment, Solar Reckoning, Hammer of Dawn, Dawnbreaker Lance)
  if (
    id === 'kn_o5' ||
    id === 'sk_t2_solar_reckon' ||
    id === 'cl_t4' ||
    id === 'sk_t2_dawnbreaker_lance' ||
    text.includes('sword descent') ||
    text.includes('hammer of dawn')
  ) {
    return {
      pattern: 'holy_sword_descent',
      motion: 'overhead',
      animLockSec: clampLock(0.82 + (id === 'kn_o5' ? 0.14 : 0.06)),
      durationMs: 980,
      anchor: 'target',
      radiusTiles: skill.aoeRadius ? 2.9 : 2.1,
      accentColor: color,
      secondaryColor: '#fef9c3',
      variant: id === 'cl_t4' ? 'hammer' : 'sword',
    };
  }

  // 3) Shield Bash / Concussive Slam / Aegis Cataclysm / Bastion Judgement / Bulwark Shockwave
  if (
    id === 'kn_o2' ||
    id === 'kn_t3' ||
    id === 'kn_t5' ||
    id === 'sk_t2_bastion_judge' ||
    id === 'sk_t2_bulwark_shockwave' ||
    text.includes('shield slam') ||
    text.includes('shield bash') ||
    text.includes('fortress pulse')
  ) {
    const isBig = Boolean(skill.aoeRadius);
    return {
      pattern: 'shield_bash_shock',
      motion: 'shield_brace',
      animLockSec: clampLock(isBig ? 0.84 : 0.62),
      durationMs: isBig ? 900 : 680,
      anchor: isBig ? 'caster' : 'front',
      radiusTiles: isBig ? 3.3 : 2.1,
      accentColor: color,
      secondaryColor: '#e0f2fe',
      variant: isBig ? 'ring' : 'front',
    };
  }

  // 4) Arrow Rain / Starfall / Stormfall / Wildfire / Thorn Snare / Heavenly Volley
  if (
    id === 'rg_o3' ||
    id === 'rg_o5' ||
    id === 'rg_t4' ||
    id === 'rg_t5' ||
    id === 'rn_t5' ||
    id === 'sk_t2_stormfall' ||
    id === 'sk_t2_phantom_piercer' ||
    text.includes('arrow rain') ||
    text.includes('starfall') ||
    text.includes('raining') ||
    text.includes('hail of spirit arrows')
  ) {
    const variant =
      id === 'rg_o5'
        ? 'starfall'
        : id === 'sk_t2_stormfall'
        ? 'lightning'
        : id === 'rg_t4'
        ? 'fire'
        : id === 'rg_t5'
        ? 'poison'
        : 'steel';
    return {
      pattern: 'arrow_rain_barrage',
      motion: 'recoil',
      animLockSec: clampLock(0.76 + (tier >= 5 || isAdv2 ? 0.16 : 0.04)),
      durationMs: 960,
      anchor: 'target',
      radiusTiles: 2.85,
      accentColor: color,
      secondaryColor: variant === 'starfall' ? '#fef08a' : variant === 'lightning' ? '#e0f2fe' : '#f8fafc',
      variant,
    };
  }

  // 5) Whirlwind / Cyclone / Blade Dance / Sakura Tempest / Sakura Iaijutsu / Rampage
  if (
    id === 'bk_o2' ||
    id === 'bk_o5' ||
    id === 'bk_t5' ||
    id === 'rg2_o5' ||
    id === 'rn_o5' ||
    id === 'sk_t2_crimson_cyclone' ||
    id === 'sk_t2_cataclysm_cleave' ||
    id === 'sk_t2_phantom_tempest' ||
    id === 'sk_t2_sakura_iaijutsu' ||
    text.includes('whirlwind') ||
    text.includes('cyclone') ||
    text.includes('blade dance') ||
    text.includes('blossom storm')
  ) {
    const variant =
      skill.jobId === 'ronin'
        ? 'sakura'
        : skill.jobId === 'rogue'
        ? 'shadow'
        : 'crimson';
    return {
      pattern: 'whirlwind_cyclone',
      motion: 'spin',
      animLockSec: clampLock(0.74 + (tier >= 5 || isAdv2 ? 0.18 : 0.04)),
      durationMs: 920,
      anchor: 'caster',
      radiusTiles: tier >= 5 || isAdv2 ? 3.8 : 3.2,
      accentColor: color,
      secondaryColor: variant === 'sakura' ? '#fbcfe8' : variant === 'shadow' ? '#c084fc' : '#fca5a5',
      variant,
    };
  }

  // 6) Seismic Fissure / Earthshaker / Rift / Magma Quake / Worldbreaker / Volcanic Forge / Runeforge Nova
  if (
    id === 'bk_m2' ||
    id === 'bk_m4' ||
    id === 'bs_o5' ||
    id === 'bs_t3' ||
    id === 'bs_t5' ||
    id === 'sk_t2_earthrender_slam' ||
    id === 'sk_t2_seismic_sunder' ||
    id === 'sk_t2_runeforge_nova' ||
    id === 'sk_t2_magma_breaker' ||
    text.includes('seismic') ||
    text.includes('earth') ||
    text.includes('fissure') ||
    text.includes('volcanic') ||
    text.includes('worldbreaker')
  ) {
    const isMagma = skill.damageType === 'fire' || text.includes('magma') || text.includes('volcanic') || text.includes('forge');
    return {
      pattern: 'seismic_fissure',
      motion: 'overhead',
      animLockSec: clampLock(0.8 + (tier >= 5 || isAdv2 ? 0.15 : 0.04)),
      durationMs: 980,
      anchor: skill.aoeRadius ? 'caster' : 'front',
      radiusTiles: skill.aoeRadius ? 3.6 : 2.5,
      accentColor: color,
      secondaryColor: isMagma ? '#fde047' : '#d6d3d1',
      variant: isMagma ? 'magma' : 'earth',
    };
  }

  // 7) Guillotine Drop / Titan Hammer / Colossus Hammer / Brutal Chop / Heavy Overhead Slams
  if (
    id === 'bk_o1' ||
    id === 'bk_o3' ||
    id === 'bk_o4' ||
    id === 'bk_t3' ||
    id === 'bk_m5' ||
    id === 'bs_o1' ||
    id === 'bs_o2' ||
    id === 'bs_o3' ||
    id === 'bs_o4' ||
    id === 'bs_t1' ||
    id === 'sk_t2_titan_hammer' ||
    id === 'sk_t2_crimson_drain' ||
    text.includes('guillotine') ||
    text.includes('anvil') ||
    text.includes('hammer') ||
    text.includes('overhead')
  ) {
    const isHeavy = tier >= 4 || isAdv2;
    return {
      pattern: 'guillotine_cleave',
      motion: 'overhead',
      animLockSec: clampLock(isHeavy ? 0.85 : 0.64 + tierBonus * 0.5),
      durationMs: isHeavy ? 880 : 680,
      anchor: 'front',
      radiusTiles: isHeavy ? 2.8 : 2.2,
      accentColor: color,
      secondaryColor: skill.damageType === 'fire' ? '#fde047' : '#fecaca',
      variant: skill.jobId === 'blacksmith' ? 'hammer' : 'axe',
    };
  }

  // 8) Frost Nova / Absolute Zero / Glacial Spear / Permafrost Spire / Frost Vial / Rime of the Crypt
  if (
    skill.damageType === 'ice' ||
    text.includes('frost') ||
    text.includes('glacial') ||
    text.includes('absolute zero') ||
    text.includes('permafrost') ||
    text.includes('ice ')
  ) {
    const isAoe = Boolean(skill.aoeRadius);
    return {
      pattern: 'frost_nova_spire',
      motion: isAoe ? 'channel' : 'recoil',
      animLockSec: clampLock(isAoe ? 0.78 + (isAdv2 ? 0.12 : 0) : 0.6),
      durationMs: isAoe ? 940 : 720,
      anchor: id === 'mg_t2' ? 'caster' : 'target',
      radiusTiles: isAoe ? 3.2 : 1.9,
      accentColor: color,
      secondaryColor: '#e0f2fe',
      variant: isAoe ? 'nova' : 'spire',
    };
  }

  // 9) Thunderstorm / Chain Lightning / Storm Rune / Shock Flask / Thunderbolt Arrow / Thunderhead
  if (
    skill.damageType === 'lightning' ||
    text.includes('lightning') ||
    text.includes('thunder') ||
    text.includes('voltaic') ||
    text.includes('storm rune')
  ) {
    const isBig = Boolean(skill.aoeRadius);
    return {
      pattern: 'thunderstorm_bolts',
      motion: skill.jobId === 'ranger' || skill.jobId === 'ronin' ? 'recoil' : 'channel',
      animLockSec: clampLock(isBig ? 0.82 + (tier >= 5 ? 0.14 : 0) : 0.64),
      durationMs: isBig ? 960 : 720,
      anchor: 'target',
      radiusTiles: isBig ? 3.1 : 1.9,
      accentColor: color,
      secondaryColor: '#fef9c3',
      variant: isBig ? 'storm' : 'bolt',
    };
  }

  // 10) Inferno Pillar / Fireball / Searing Lance / Alchemical Fire / Brimstone / Cinder Wave
  if (
    skill.damageType === 'fire' ||
    text.includes('inferno') ||
    text.includes('fireball') ||
    text.includes('firebolt') ||
    text.includes('brimstone') ||
    text.includes('cinder')
  ) {
    const isPillar = id === 'mg_o4' || id === 'mg_o2' || Boolean(skill.aoeRadius);
    return {
      pattern: 'inferno_pillar',
      motion: id === 'mg_o3' ? 'lunge' : 'channel',
      animLockSec: clampLock(isPillar ? 0.76 + (tier >= 4 ? 0.1 : 0) : 0.58),
      durationMs: isPillar ? 900 : 680,
      anchor: 'target',
      radiusTiles: isPillar ? 2.6 : 1.7,
      accentColor: color,
      secondaryColor: '#fef08a',
      variant: id === 'mg_o3' ? 'lance' : 'pillar',
    };
  }

  // 11) Venom Cloud / Nightshade Lotus / Acid Mist / Plague Sovereign / Vitriol / Blight / Poison
  if (
    skill.damageType === 'poison' ||
    text.includes('venom') ||
    text.includes('acid') ||
    text.includes('plague') ||
    text.includes('nightshade') ||
    text.includes('blight') ||
    text.includes('vitriol')
  ) {
    const isCloud = Boolean(skill.aoeRadius) || text.includes('cloud') || text.includes('mist') || text.includes('lotus');
    return {
      pattern: 'venom_lotus_cloud',
      motion: skill.jobId === 'rogue' ? 'lunge' : 'flourish',
      animLockSec: clampLock(isCloud ? 0.76 + (tier >= 5 ? 0.12 : 0) : 0.58),
      durationMs: isCloud ? 960 : 700,
      anchor: 'target',
      radiusTiles: isCloud ? 2.8 : 1.7,
      accentColor: color,
      secondaryColor: '#bbf7d0',
      variant: text.includes('lotus') ? 'lotus' : 'cloud',
    };
  }

  // 12) Necromantic Summons / Graveyard Eruption / Bone Spear / Bone Shield / Curses
  if (
    skill.special === 'summon_skeleton' ||
    id === 'nc_t2' ||
    id === 'nc_t3' ||
    id === 'nc_t4' ||
    id === 'nc_t5' ||
    id === 'nc_m1' ||
    id === 'nc_m4' ||
    id === 'nc_m5' ||
    id === 'sk_t2_phylactery_ward' ||
    id === 'sk_t2_abyssal_hex' ||
    id === 'sk_t2_bone_tempest' ||
    text.includes('skeleton') ||
    text.includes('graveyard') ||
    text.includes('bone ') ||
    text.includes('phylactery')
  ) {
    const isSelf = skill.targetType === 'self';
    return {
      pattern: 'graveyard_ritual',
      motion: 'channel',
      animLockSec: clampLock(skill.special === 'summon_skeleton' || tier >= 5 || isAdv2 ? 0.86 : 0.66),
      durationMs: 960,
      anchor: isSelf ? 'caster' : 'target',
      radiusTiles: isSelf ? 2.3 : 2.8,
      accentColor: color,
      secondaryColor: '#e9d5ff',
      variant: skill.special === 'summon_skeleton' ? 'summon' : 'bones',
    };
  }

  // 13) Necrotic Reaper Scythe / Soul Siphon / Death Coil / Abyssal Nova / Blood Drinker / Soul Leech
  if (
    id === 'nc_o1' ||
    id === 'nc_o2' ||
    id === 'nc_o3' ||
    id === 'nc_o4' ||
    id === 'nc_o5' ||
    id === 'bk_m3' ||
    id === 'rg2_m4' ||
    id === 'sk_t2_soul_cataclysm' ||
    id === 'sk_t2_void_annihilation' ||
    skill.special === 'drain'
  ) {
    const isScythe = id === 'nc_o5' || id === 'sk_t2_soul_cataclysm' || Boolean(skill.aoeRadius);
    return {
      pattern: 'necrotic_reaper_scythe',
      motion: isScythe ? 'spin' : 'channel',
      animLockSec: clampLock(isScythe ? 0.84 : 0.62),
      durationMs: isScythe ? 920 : 720,
      anchor: isScythe ? 'front' : 'line',
      radiusTiles: isScythe ? 3.2 : 2.1,
      accentColor: color,
      secondaryColor: skill.jobId === 'berserker' ? '#fda4af' : '#d8b4fe',
      variant: isScythe ? 'scythe' : 'siphon',
    };
  }

  // 14) Heavenly Wrath / Radiant Smite / Solar Flare / Blinding Flash / Holy Brand / Exorcism Seal
  if (
    (skill.damageType === 'holy' && skill.targetType !== 'self') ||
    id === 'kn_o4' ||
    id === 'kn_m3' ||
    text.includes('smite') ||
    text.includes('solar') ||
    text.includes('heavenly wrath') ||
    text.includes('blinding flash')
  ) {
    const isMulti = Boolean(skill.aoeRadius);
    return {
      pattern: 'heavenly_wrath_pillars',
      motion: skill.jobId === 'knight' ? 'lunge' : 'channel',
      animLockSec: clampLock(isMulti ? 0.8 + (tier >= 5 ? 0.14 : 0) : 0.62),
      durationMs: isMulti ? 960 : 740,
      anchor: 'target',
      radiusTiles: isMulti ? 3.0 : 1.9,
      accentColor: color,
      secondaryColor: '#fef9c3',
      variant: isMulti ? 'pillars' : 'smite',
    };
  }

  // 15) Arcane Singularity / Starlight Beam / Arcane Focus / Mind Surge / Aether Infusion
  if (
    id === 'mg_m5' ||
    id === 'sk_t2_starlight_beam' ||
    id === 'mg_m2' ||
    id === 'sk_t2_frost_surge' ||
    id === 'al_m4' ||
    id === 'cl_m3' ||
    text.includes('singularity') ||
    text.includes('starlight beam') ||
    text.includes('arcane focus') ||
    text.includes('aether infusion')
  ) {
    const isBeam = id === 'sk_t2_starlight_beam';
    return {
      pattern: 'arcane_singularity',
      motion: 'channel',
      animLockSec: clampLock(id === 'mg_m5' ? 0.94 : isBeam ? 0.82 : 0.56),
      durationMs: id === 'mg_m5' ? 1050 : 820,
      anchor: skill.targetType === 'self' ? 'caster' : isBeam ? 'line' : 'target',
      radiusTiles: id === 'mg_m5' ? 3.4 : 2.2,
      accentColor: color,
      secondaryColor: '#e0e7ff',
      variant: isBeam ? 'beam' : skill.targetType === 'self' ? 'focus' : 'vortex',
    };
  }

  // 16) Gilded Coin Burst / Jackpot / Royal Flush / Cutpurse Strike / Encore of Legends
  if (
    skill.special === 'gold_steal' ||
    text.includes('gold coin') ||
    text.includes('jackpot') ||
    text.includes('royal flush') ||
    text.includes('encore')
  ) {
    const isBig = Boolean(skill.aoeRadius) || tier >= 4 || isAdv2;
    return {
      pattern: 'gilded_coin_burst',
      motion: 'flourish',
      animLockSec: clampLock(isBig ? 0.76 : 0.56),
      durationMs: isBig ? 900 : 680,
      anchor: 'target',
      radiusTiles: isBig ? 2.8 : 1.8,
      accentColor: '#fbbf24',
      secondaryColor: '#fef08a',
      variant: isBig ? 'jackpot' : 'toss',
    };
  }

  // 17) Bard Musical Notes & Sonic Waves (Songs, Arias, Chords, Crescendos, Shrieks, Requiems)
  if (skill.jobId === 'bard') {
    const isSelf = skill.targetType === 'self';
    const isHeal = Boolean(skill.healAmount);
    return {
      pattern: isHeal ? 'holy_sanctuary_heal' : 'sonic_music_notes',
      motion: 'flourish',
      animLockSec: clampLock(isSelf ? 0.56 + (tier >= 5 ? 0.16 : 0) : 0.64 + (skill.aoeRadius ? 0.14 : 0)),
      durationMs: 880,
      anchor: isSelf ? 'caster' : 'line',
      radiusTiles: skill.aoeRadius ? 3.0 : 2.2,
      accentColor: color,
      secondaryColor: '#fbcfe8',
      variant: isSelf ? 'hymn' : 'discord',
    };
  }

  // 18) Stealth / Vanish / Wind-Step / Mirage / Phantom Draw / Gale Step
  if (
    skill.selfStatus?.type === 'stealth' ||
    id === 'rg_m1' ||
    id === 'rg2_m3' ||
    id === 'rn_m2' ||
    id === 'al_m3' ||
    id === 'sk_t2_eagle_focus' ||
    text.includes('vanish') ||
    text.includes('stealth') ||
    text.includes('mirage') ||
    text.includes('wind-stride')
  ) {
    return {
      pattern: 'shadow_cloak_vanish',
      motion: 'vanish',
      animLockSec: 0.52,
      durationMs: 680,
      anchor: 'caster',
      radiusTiles: 2.0,
      accentColor: color,
      secondaryColor: '#f8fafc',
      variant: skill.jobId === 'rogue' ? 'shadow' : 'wind',
    };
  }

  // 19) Sniper Rail Beam / Piercing Shots / Yari Spear Thrusts / Valiant Thrust / Fan of Knives
  if (
    id === 'rg_o1' ||
    id === 'rg_o2' ||
    id === 'rg_o4' ||
    id === 'rg_t1' ||
    id === 'sk_t2_piercing_horizon' ||
    id === 'kn_o3' ||
    id === 'rn_t1' ||
    id === 'rn_t2' ||
    id === 'rn_t3' ||
    id === 'sk_t2_gale_spear' ||
    id === 'sk_t2_sky_piercer' ||
    id === 'rg2_o3' ||
    id === 'sk_t2_blight_fan' ||
    text.includes('pierc') ||
    text.includes('spear') ||
    text.includes('thrust') ||
    text.includes('sniper') ||
    text.includes('knives')
  ) {
    const isHeavySnipe = id === 'rg_o4' || id === 'sk_t2_piercing_horizon' || id === 'sk_t2_sky_piercer' || id === 'rn_t3';
    return {
      pattern: 'sniper_rail_beam',
      motion: skill.jobId === 'ranger' || id === 'rn_t2' || id === 'sk_t2_sky_piercer' ? 'recoil' : 'lunge',
      animLockSec: clampLock(isHeavySnipe ? 0.76 : 0.56),
      durationMs: isHeavySnipe ? 780 : 600,
      anchor: 'line',
      radiusTiles: isHeavySnipe ? 6.2 : 4.4,
      accentColor: color,
      secondaryColor: '#f8fafc',
      variant: id === 'rg2_o3' || id === 'sk_t2_blight_fan' ? 'fan' : isHeavySnipe ? 'rail' : 'lance',
    };
  }

  // 20) Assassin Cross-Cut / Iaido Draw Slash / Backstab / Void Draw / Eclipse Execute
  if (
    skill.jobId === 'rogue' ||
    (skill.jobId === 'ronin' && skill.targetType !== 'self')
  ) {
    const isFinisher = tier >= 4 || isAdv2 || skill.special === 'backstab';
    return {
      pattern: 'shadow_cross_execute',
      motion: 'lunge',
      animLockSec: clampLock(isFinisher ? 0.72 : 0.54),
      durationMs: isFinisher ? 780 : 600,
      anchor: 'front',
      radiusTiles: skill.aoeRadius ? 2.9 : 2.2,
      accentColor: color,
      secondaryColor: skill.jobId === 'ronin' ? '#ffe4e6' : '#f5d0fe',
      variant: skill.jobId === 'ronin' ? 'iaido' : 'assassin',
    };
  }

  // 21) Shield Barrier Fortress Skills (Iron Bastion, Bulwark, Mana Shield, Runic Aegis, Tessen, etc.)
  if (skill.targetType === 'self' && (skill.selfStatus?.type === 'shield' || skill.secondarySelfStatus?.type === 'shield')) {
    return {
      pattern: 'aegis_dome_fortress',
      motion: 'shield_brace',
      animLockSec: clampLock(0.56 + (tier >= 4 || isAdv2 ? 0.14 : 0)),
      durationMs: 820,
      anchor: 'caster',
      radiusTiles: 2.1,
      accentColor: color,
      secondaryColor: '#e0f2fe',
      variant: skill.healAmount ? 'radiant' : 'runic',
    };
  }

  // 22) Healing & Purify Sanctuary Skills
  if (skill.targetType === 'self' && (skill.healAmount || skill.special === 'purify')) {
    return {
      pattern: 'holy_sanctuary_heal',
      motion: 'channel',
      animLockSec: clampLock(0.56 + (tier >= 5 || isAdv2 ? 0.18 : 0)),
      durationMs: 880,
      anchor: 'caster',
      radiusTiles: skill.special === 'party_buff' ? 2.8 : 2.1,
      accentColor: color,
      secondaryColor: '#dcfce7',
      variant: skill.special === 'purify' ? 'purify' : 'heal',
    };
  }

  // 23) Rage / Roar / Primal Buffs (Berserker Rage, Savage Roar, Iron Skin)
  if (
    id === 'bk_t1' ||
    id === 'bk_t2' ||
    id === 'bk_t4' ||
    id === 'bk_m1' ||
    id === 'sk_t2_warlord_roar' ||
    skill.selfStatus?.type === 'rage'
  ) {
    return {
      pattern: 'savage_roar_pulse',
      motion: 'flourish',
      animLockSec: clampLock(skill.aoeRadius ? 0.72 : 0.56),
      durationMs: 800,
      anchor: 'caster',
      radiusTiles: skill.aoeRadius ? 3.2 : 2.2,
      accentColor: color,
      secondaryColor: '#fed7aa',
      variant: 'rage',
    };
  }

  // 24) Rally / Oath / Taunt / Buff Stances (Vow of Courage, Vanguard Taunt, Temper Steel, Stillwater Focus, Hunter Focus)
  if (skill.targetType === 'self') {
    return {
      pattern: 'war_banner_rally',
      motion: id === 'kn_t2' ? 'shield_brace' : 'flourish',
      animLockSec: clampLock(0.54 + (skill.special === 'party_buff' ? 0.12 : 0)),
      durationMs: 780,
      anchor: 'caster',
      radiusTiles: id === 'kn_t2' ? 3.3 : 2.2,
      accentColor: color,
      secondaryColor: '#fef08a',
      variant: id === 'kn_t2' ? 'taunt' : 'banner',
    };
  }

  // Fallback crisp melee strike (e.g. Guard Slash)
  return {
    pattern: 'guillotine_cleave',
    motion: 'lunge',
    animLockSec: clampLock(0.54 + tierBonus * 0.5),
    durationMs: 620,
    anchor: 'front',
    radiusTiles: 2.1,
    accentColor: color,
    secondaryColor: '#f8fafc',
    variant: 'slash',
  };
}

/**
 * Computes responsive, physical body-motion offsets for the player hero sprite
 * during their 0.50s–1.00s active skill animation.
 */
export function computeHeroSkillMotionTransform(
  anim: ActiveHeroSkillAnim | null,
  now: number,
  facingSign: 1 | -1
): HeroMotionTransform | null {
  if (!anim) return null;
  const elapsed = now - anim.startedAt;
  if (elapsed < 0 || elapsed >= anim.durationMs) return null;
  const t = Math.max(0, Math.min(1, elapsed / Math.max(1, anim.durationMs)));
  const dx = Math.cos(anim.angle);
  const dy = Math.sin(anim.angle);

  if (anim.motion === 'lunge') {
    // Quick snap forward (0..0.28), hold strike (0.28..0.52), smooth recover (0.52..1.0)
    const thrust = t < 0.28 ? Math.sin((t / 0.28) * Math.PI * 0.5) : t < 0.52 ? 1 : Math.cos(((t - 0.52) / 0.48) * Math.PI * 0.5);
    return {
      offsetX: dx * thrust * 10,
      offsetY: dy * thrust * 5,
      tiltRad: thrust * 0.22 * facingSign,
      scaleX: 1 + thrust * 0.12,
      scaleY: 1 - thrust * 0.08,
      alphaMult: 1,
      glowColor: anim.color,
      progress: t,
    };
  }

  if (anim.motion === 'overhead') {
    // Wind-up rise (0..0.34), thunderous slam down (0.34..0.58), heavy recover (0.58..1.0)
    if (t < 0.34) {
      const w = Math.sin((t / 0.34) * Math.PI * 0.5);
      return {
        offsetX: -dx * w * 4,
        offsetY: -w * 11,
        tiltRad: -w * 0.2 * facingSign,
        scaleX: 1 - w * 0.06,
        scaleY: 1 + w * 0.12,
        alphaMult: 1,
        glowColor: anim.color,
        progress: t,
      };
    }
    const slam = t < 0.58 ? Math.sin(((t - 0.34) / 0.24) * Math.PI * 0.5) : Math.cos(((t - 0.58) / 0.42) * Math.PI * 0.5);
    return {
      offsetX: dx * slam * 8,
      offsetY: dy * slam * 4 + slam * 3,
      tiltRad: slam * 0.26 * facingSign,
      scaleX: 1 + slam * 0.16,
      scaleY: 1 - slam * 0.15,
      alphaMult: 1,
      glowColor: anim.color,
      progress: t,
    };
  }

  if (anim.motion === 'spin') {
    // Rapid 2-revolution spinning squash/flip illusion
    const spins = Math.cos(t * Math.PI * 6);
    const lift = Math.sin(t * Math.PI) * 5;
    return {
      offsetX: Math.sin(t * Math.PI * 4) * 3,
      offsetY: -lift,
      tiltRad: Math.sin(t * Math.PI * 6) * 0.16,
      scaleX: Math.sign(spins || 1) * (0.35 + Math.abs(spins) * 0.72),
      scaleY: 1 + Math.sin(t * Math.PI) * 0.08,
      alphaMult: 1,
      glowColor: anim.color,
      progress: t,
    };
  }

  if (anim.motion === 'recoil') {
    // Crisp draw brace (0..0.22) then recoil kickback (0.22..1.0)
    const kick = t < 0.22 ? (t / 0.22) * 0.3 : Math.sin(((1 - t) / 0.78) * Math.PI * 0.5);
    return {
      offsetX: -dx * kick * 7.5,
      offsetY: -dy * kick * 3.5,
      tiltRad: -kick * 0.16 * facingSign,
      scaleX: 1 - kick * 0.06,
      scaleY: 1 + kick * 0.05,
      alphaMult: 1,
      glowColor: anim.color,
      progress: t,
    };
  }

  if (anim.motion === 'shield_brace') {
    const brace = Math.sin(t * Math.PI);
    return {
      offsetX: dx * brace * 5,
      offsetY: dy * brace * 2.5 + brace * 1.5,
      tiltRad: brace * 0.08 * facingSign,
      scaleX: 1 + brace * 0.1,
      scaleY: 1 - brace * 0.07,
      alphaMult: 1,
      glowColor: anim.color,
      progress: t,
    };
  }

  if (anim.motion === 'vanish') {
    const fade = Math.sin(t * Math.PI);
    return {
      offsetX: -facingSign * fade * 5,
      offsetY: -fade * 4,
      tiltRad: -facingSign * fade * 0.12,
      scaleX: 1 - fade * 0.18,
      scaleY: 1 + fade * 0.15,
      alphaMult: Math.max(0.28, 1 - fade * 0.7),
      glowColor: anim.color,
      progress: t,
    };
  }

  // 'channel' or 'flourish'
  const poise = Math.sin(t * Math.PI);
  return {
    offsetX: 0,
    offsetY: -poise * (anim.motion === 'channel' ? 6.5 : 4),
    tiltRad: anim.motion === 'flourish' ? Math.sin(t * Math.PI * 2) * 0.12 : 0,
    scaleX: 1 - poise * 0.04,
    scaleY: 1 + poise * 0.09,
    alphaMult: 1,
    glowColor: anim.color,
    progress: t,
  };
}

/**
 * Renders all 25 bespoke, description-matched real-time Canvas skill animations.
 */
export function renderRealtimeSkillEffects(
  ctx: CanvasRenderingContext2D,
  effects: RealtimeSkillEffect[],
  now: number,
  TILE_W: number,
  TILE_H: number
) {
  for (const fx of effects) {
    const t = Math.max(0, Math.min(1, (now - fx.createdAt) / Math.max(1, fx.durationMs)));
    if (t >= 1) continue;

    const ox = fx.x * TILE_W + TILE_W / 2;
    const oy = fx.y * TILE_H + TILE_H / 2 - 8;
    const tx = fx.tx * TILE_W + TILE_W / 2;
    const ty = fx.ty * TILE_H + TILE_H / 2 - 8;
    const radPx = Math.max(24, fx.radiusTiles * TILE_W);
    const fadeOut = t < 0.72 ? 1 : (1 - t) / 0.28;
    const fadeIn = t < 0.12 ? t / 0.12 : 1;

    ctx.save();

    switch (fx.pattern) {
      case 'meteor_cataclysm': {
        // Phase 1 (0..0.46): Target rune on floor + flaming meteor plunging diagonally from upper sky
        // Phase 2 (0.46..1.0): Colossal fiery/astral shockwave, crater glow, rising embers
        const impactT = 0.44;
        const rGround = radPx * 0.88;

        // Ground target sigil
        ctx.save();
        ctx.translate(tx, ty + 10);
        ctx.globalAlpha = fadeOut * 0.85;
        ctx.strokeStyle = fx.color;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.ellipse(0, 0, rGround, rGround * 0.48, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([7, 5]);
        ctx.strokeStyle = fx.secondaryColor;
        ctx.beginPath();
        ctx.ellipse(0, 0, rGround * 0.68, rGround * 0.34, t * 2, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();

        if (t < impactT) {
          const ft = t / impactT;
          const ease = ft * ft;
          const mx = tx - (1 - ease) * 145;
          const my = ty - (1 - ease) * 230;
          const mRad = 18 + ease * 10;

          // Blazing comet tail
          const grad = ctx.createLinearGradient(mx - 65, my - 105, mx, my);
          grad.addColorStop(0, 'transparent');
          grad.addColorStop(0.5, fx.color);
          grad.addColorStop(1, fx.secondaryColor);
          ctx.strokeStyle = grad;
          ctx.lineWidth = mRad * 1.45;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(mx - 68, my - 110);
          ctx.lineTo(mx, my);
          ctx.stroke();

          // Meteor molten core
          ctx.fillStyle = fx.variant === 'astral' ? '#312e81' : '#451a03';
          ctx.strokeStyle = fx.secondaryColor;
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(mx, my, mRad, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = '#ffffff';
          ctx.globalAlpha = 0.85;
          ctx.beginPath();
          ctx.arc(mx + 3, my + 3, mRad * 0.45, 0, Math.PI * 2);
          ctx.fill();
        } else {
          const bt = (t - impactT) / (1 - impactT);
          const boomR = Math.max(6, rGround * (0.35 + bt * 0.9));
          const radGrad = ctx.createRadialGradient(tx, ty + 6, 4, tx, ty + 6, boomR);
          radGrad.addColorStop(0, '#ffffff');
          radGrad.addColorStop(0.28, fx.secondaryColor);
          radGrad.addColorStop(0.65, fx.color);
          radGrad.addColorStop(1, 'transparent');
          ctx.globalAlpha = Math.max(0, (1 - bt) * 0.92);
          ctx.fillStyle = radGrad;
          ctx.beginPath();
          ctx.ellipse(tx, ty + 6, boomR, boomR * 0.58, 0, 0, Math.PI * 2);
          ctx.fill();

          // Shockwave ring + rising fiery sparks
          ctx.strokeStyle = fx.secondaryColor;
          ctx.lineWidth = Math.max(1.5, 6 * (1 - bt));
          ctx.beginPath();
          ctx.ellipse(tx, ty + 8, boomR * 1.08, boomR * 0.52, 0, 0, Math.PI * 2);
          ctx.stroke();

          for (let i = 0; i < 12; i++) {
            const ang = (i / 12) * Math.PI * 2 + bt * 0.6;
            const d = boomR * (0.25 + bt * 0.85);
            const ex = tx + Math.cos(ang) * d;
            const ey = ty + Math.sin(ang) * d * 0.48 - bt * (34 + (i % 4) * 14);
            ctx.fillStyle = i % 2 === 0 ? '#fef08a' : fx.color;
            ctx.beginPath();
            ctx.arc(ex, ey, Math.max(1.2, 4 * (1 - bt)), 0, Math.PI * 2);
            ctx.fill();
          }
        }
        break;
      }

      case 'holy_sword_descent': {
        const dropT = Math.min(1, t / 0.36);
        const impactT = Math.max(0, (t - 0.32) / 0.68);
        const swordY = ty - (1 - dropT * dropT) * 165;

        // Vertical sky beam
        ctx.globalAlpha = fadeOut * 0.45;
        const beamW = 34 * (1 - impactT * 0.45);
        const beamGrad = ctx.createLinearGradient(tx - beamW, ty, tx + beamW, ty);
        beamGrad.addColorStop(0, 'transparent');
        beamGrad.addColorStop(0.5, fx.secondaryColor);
        beamGrad.addColorStop(1, 'transparent');
        ctx.fillStyle = beamGrad;
        ctx.fillRect(tx - beamW, ty - 230, beamW * 2, 245);

        // Giant luminous golden sword / hammer silhouette
        ctx.save();
        ctx.translate(tx, swordY);
        ctx.globalAlpha = fadeOut;
        if (fx.variant === 'hammer') {
          ctx.fillStyle = fx.color;
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 2;
          ctx.fillRect(-4, -74, 8, 56);
          ctx.fillRect(-24, -22, 48, 22);
          ctx.strokeRect(-24, -22, 48, 22);
        } else {
          // Blade
          ctx.fillStyle = '#ffffff';
          ctx.strokeStyle = fx.color;
          ctx.lineWidth = 2.6;
          ctx.beginPath();
          ctx.moveTo(0, 14);
          ctx.lineTo(-10, -52);
          ctx.lineTo(0, -68);
          ctx.lineTo(10, -52);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          // Crossguard & hilt
          ctx.fillStyle = fx.color;
          ctx.fillRect(-24, -62, 48, 7);
          ctx.fillRect(-4, -84, 8, 24);
        }
        ctx.restore();

        // Ground radiant cross + shockwave ring upon impact
        if (impactT > 0) {
          const r = radPx * (0.3 + impactT * 0.72);
          ctx.globalAlpha = Math.max(0, 1 - impactT);
          ctx.strokeStyle = fx.color;
          ctx.lineWidth = Math.max(1.5, 5.5 * (1 - impactT));
          ctx.beginPath();
          ctx.ellipse(tx, ty + 10, r, r * 0.48, 0, 0, Math.PI * 2);
          ctx.stroke();
          // Radiant 4-point cross flare
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = Math.max(1, 3.5 * (1 - impactT));
          ctx.beginPath();
          ctx.moveTo(tx - r * 0.9, ty + 10);
          ctx.lineTo(tx + r * 0.9, ty + 10);
          ctx.moveTo(tx, ty + 10 - r * 0.45);
          ctx.lineTo(tx, ty + 10 + r * 0.45);
          ctx.stroke();
        }
        break;
      }

      case 'shield_bash_shock': {
        const isRing = fx.variant === 'ring';
        const px = isRing ? ox : ox + Math.cos(fx.angle) * (18 + t * 34);
        const py = isRing ? oy : oy + Math.sin(fx.angle) * (14 + t * 24);

        // Projected luminous kite shield crest
        ctx.save();
        ctx.translate(px, py);
        if (!isRing) ctx.rotate(fx.angle);
        ctx.globalAlpha = fadeOut * 0.92;
        ctx.fillStyle = fx.color;
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(14, 0);
        ctx.quadraticCurveTo(8, -18, -10, -14);
        ctx.lineTo(-10, 14);
        ctx.quadraticCurveTo(8, 18, 14, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();

        // Heavy concentric impact shockwaves
        for (let i = 0; i < 3; i++) {
          const rt = Math.max(0, Math.min(1, t * 1.25 - i * 0.14));
          if (rt <= 0) continue;
          const r = Math.max(8, radPx * (0.24 + rt * 0.78));
          ctx.globalAlpha = Math.max(0, (1 - rt) * 0.85);
          ctx.strokeStyle = i === 0 ? '#ffffff' : fx.color;
          ctx.lineWidth = Math.max(1.5, (5.5 - i * 1.3) * (1 - rt));
          ctx.beginPath();
          if (isRing) {
            ctx.ellipse(ox, oy + 8, r, r * 0.5, 0, 0, Math.PI * 2);
          } else {
            ctx.arc(ox, oy, r * 0.85, fx.angle - 0.72, fx.angle + 0.72);
          }
          ctx.stroke();
        }
        break;
      }

      case 'aegis_dome_fortress': {
        // Expanding sacred/hexagonal barrier dome + 4 orbiting shield plates
        const r = 24 + Math.sin(Math.min(1, t * 1.4) * Math.PI * 0.5) * 18;
        ctx.globalAlpha = fadeOut * fadeIn * 0.24;
        ctx.fillStyle = fx.color;
        ctx.beginPath();
        ctx.arc(ox, oy - 4, r, 0, Math.PI * 2);
        ctx.fill();

        // Outer glowing ring + hexagon rune frame
        ctx.globalAlpha = fadeOut * 0.92;
        ctx.strokeStyle = fx.secondaryColor;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        for (let i = 0; i < 6; i++) {
          const a = t * 1.8 + (i * Math.PI) / 3;
          const hx = ox + Math.cos(a) * r;
          const hy = oy - 4 + Math.sin(a) * r * 0.88;
          if (i === 0) ctx.moveTo(hx, hy);
          else ctx.lineTo(hx, hy);
        }
        ctx.closePath();
        ctx.stroke();

        // 4 Orbiting translucent shield shards
        for (let i = 0; i < 4; i++) {
          const a = t * 5.2 + (i * Math.PI) / 2;
          const sx = ox + Math.cos(a) * (r + 5);
          const sy = oy - 2 + Math.sin(a) * (r * 0.45);
          ctx.fillStyle = i % 2 === 0 ? '#ffffff' : fx.color;
          ctx.beginPath();
          ctx.moveTo(sx, sy - 7);
          ctx.lineTo(sx + 5, sy);
          ctx.lineTo(sx, sy + 7);
          ctx.lineTo(sx - 5, sy);
          ctx.closePath();
          ctx.fill();
        }

        // Expanding floor ring
        ctx.strokeStyle = fx.color;
        ctx.lineWidth = 2.5 * fadeOut;
        ctx.beginPath();
        ctx.ellipse(ox, oy + 12, r * (1 + t * 0.55), r * 0.48 * (1 + t * 0.55), 0, 0, Math.PI * 2);
        ctx.stroke();
        break;
      }

      case 'war_banner_rally': {
        // Radiant war banner / rally crest + expanding aura rings + rising ▲ buff chevrons
        const drop = Math.min(1, t / 0.25);
        const by = oy - (1 - drop) * 44;

        // Expanding floor rally wave
        for (let i = 0; i < 2; i++) {
          const rt = Math.max(0, Math.min(1, t * 1.2 - i * 0.18));
          const r = radPx * (0.2 + rt * 0.85);
          ctx.globalAlpha = Math.max(0, (1 - rt) * 0.85);
          ctx.strokeStyle = i === 0 ? fx.color : fx.secondaryColor;
          ctx.lineWidth = Math.max(1.5, 4.5 * (1 - rt));
          ctx.beginPath();
          ctx.ellipse(ox, oy + 10, r, r * 0.48, 0, 0, Math.PI * 2);
          ctx.stroke();
        }

        // Ethereal banner staff behind/beside caster
        ctx.globalAlpha = fadeOut * 0.9;
        ctx.strokeStyle = '#fef3c7';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(ox + 16, by + 10);
        ctx.lineTo(ox + 16, by - 44);
        ctx.stroke();

        // Pennant cloth waving
        const wave = Math.sin(t * 16) * 4;
        ctx.fillStyle = fx.color;
        ctx.beginPath();
        ctx.moveTo(ox + 16, by - 42);
        ctx.lineTo(ox + 40, by - 36 + wave);
        ctx.lineTo(ox + 34, by - 26 + wave * 0.6);
        ctx.lineTo(ox + 40, by - 18 + wave);
        ctx.lineTo(ox + 16, by - 20);
        ctx.closePath();
        ctx.fill();

        // Rising power chevrons (▲)
        ctx.strokeStyle = fx.secondaryColor;
        ctx.lineWidth = 2.2;
        for (let i = 0; i < 5; i++) {
          const cx = ox + (i - 2) * 13;
          const cy = oy + 6 - t * 48 - (i % 2) * 10;
          ctx.globalAlpha = fadeOut * 0.9;
          ctx.beginPath();
          ctx.moveTo(cx - 4, cy + 3);
          ctx.lineTo(cx, cy - 3);
          ctx.lineTo(cx + 4, cy + 3);
          ctx.stroke();
        }
        break;
      }

      case 'whirlwind_cyclone': {
        // Multi-ring spinning blade ribbons & swirling wind cyclone + sakura petals / crimson sparks
        const baseR = radPx * (0.48 + Math.sin(Math.min(1, t * 1.25) * Math.PI * 0.5) * 0.52);
        ctx.globalAlpha = fadeOut * 0.22;
        ctx.fillStyle = fx.color;
        ctx.beginPath();
        ctx.ellipse(ox, oy + 6, baseR, baseR * 0.52, 0, 0, Math.PI * 2);
        ctx.fill();

        // 3 Layered rotating blade ribbons
        for (let ring = 0; ring < 3; ring++) {
          const rot = t * (14 + ring * 4) + ring * 2.1;
          const r = baseR * (0.58 + ring * 0.22);
          ctx.globalAlpha = fadeOut * (0.95 - ring * 0.18);
          ctx.strokeStyle = ring === 1 ? '#ffffff' : fx.color;
          ctx.lineWidth = Math.max(1.8, (6.5 - ring * 1.6) * fadeOut);
          ctx.lineCap = 'round';
          ctx.save();
          ctx.translate(ox, oy + 4 - ring * 5);
          ctx.scale(1, 0.54);
          ctx.beginPath();
          ctx.arc(0, 0, r, rot, rot + Math.PI * 1.15);
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(0, 0, r * 0.86, rot + Math.PI, rot + Math.PI * 1.9);
          ctx.stroke();
          ctx.restore();
        }

        // Orbiting petals (Sakura) or razor sparks (Crimson/Shadow)
        const count = fx.variant === 'sakura' ? 16 : 10;
        for (let i = 0; i < count; i++) {
          const a = t * 9.5 + (i / count) * Math.PI * 2;
          const dist = baseR * (0.35 + ((i % 4) / 4) * 0.65);
          const px = ox + Math.cos(a) * dist;
          const py = oy + 4 + Math.sin(a) * dist * 0.5 - t * (12 + (i % 3) * 8);
          ctx.save();
          ctx.translate(px, py);
          ctx.rotate(a + t * 8);
          ctx.globalAlpha = fadeOut * 0.92;
          ctx.fillStyle = i % 2 === 0 ? fx.secondaryColor : fx.color;
          if (fx.variant === 'sakura') {
            ctx.beginPath();
            ctx.ellipse(0, 0, 4.5, 2.3, 0, 0, Math.PI * 2);
            ctx.fill();
          } else {
            ctx.beginPath();
            ctx.moveTo(6, 0);
            ctx.lineTo(-3, -2.2);
            ctx.lineTo(-3, 2.2);
            ctx.closePath();
            ctx.fill();
          }
          ctx.restore();
        }
        break;
      }

      case 'guillotine_cleave': {
        // Dramatic overhead arc-drop slash/hammer trail + ground fracture lines
        const hitX = ox + Math.cos(fx.angle) * Math.min(radPx * 0.72, 68);
        const hitY = oy + Math.sin(fx.angle) * Math.min(radPx * 0.52, 46);
        const swingT = Math.min(1, t / 0.38);
        const afterT = Math.max(0, (t - 0.32) / 0.68);

        // Overhead arc blade/hammer sweep
        ctx.save();
        ctx.translate(hitX, hitY);
        ctx.globalAlpha = fadeOut;
        const arcR = 46;
        const startA = -Math.PI * 0.85;
        const endA = startA + swingT * Math.PI * 1.1;
        ctx.strokeStyle = fx.color;
        ctx.lineWidth = Math.max(2, 11 * fadeOut);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(-10, -8, arcR, startA, endA);
        ctx.stroke();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = Math.max(1, 3.8 * fadeOut);
        ctx.beginPath();
        ctx.arc(-10, -8, arcR * 0.9, Math.max(startA, endA - 0.9), endA);
        ctx.stroke();
        ctx.restore();

        // Ground impact fracture rays & impact burst
        if (afterT > 0) {
          ctx.globalAlpha = Math.max(0, 1 - afterT);
          ctx.strokeStyle = fx.secondaryColor;
          ctx.lineWidth = Math.max(1.5, 4 * (1 - afterT));
          ctx.beginPath();
          ctx.ellipse(hitX, hitY + 10, 14 + afterT * 42, (14 + afterT * 42) * 0.48, 0, 0, Math.PI * 2);
          ctx.stroke();

          ctx.strokeStyle = fx.color;
          ctx.lineWidth = 2.4;
          for (let i = 0; i < 6; i++) {
            const a = (i / 6) * Math.PI * 2 + 0.3;
            const len = 12 + afterT * 36;
            ctx.beginPath();
            ctx.moveTo(hitX, hitY + 10);
            ctx.lineTo(hitX + Math.cos(a) * len, hitY + 10 + Math.sin(a) * len * 0.52);
            ctx.stroke();
          }
        }
        break;
      }

      case 'seismic_fissure': {
        // Jagged tectonic fissures cracking outward + magma/rock eruption plumes
        const cx = fx.x === fx.tx && fx.y === fx.ty ? ox : tx;
        const cy = fx.x === fx.tx && fx.y === fx.ty ? oy + 10 : ty + 10;
        const reach = radPx * Math.min(1, t * 1.85);
        const rays = 8;

        // Ground glow beneath fissures
        ctx.globalAlpha = fadeOut * 0.25;
        ctx.fillStyle = fx.color;
        ctx.beginPath();
        ctx.ellipse(cx, cy, reach, reach * 0.5, 0, 0, Math.PI * 2);
        ctx.fill();

        for (let i = 0; i < rays; i++) {
          const baseA = (i / rays) * Math.PI * 2 + 0.2;
          ctx.globalAlpha = fadeOut * 0.95;
          ctx.strokeStyle = fx.variant === 'magma' ? '#450a0a' : '#292524';
          ctx.lineWidth = 6 * fadeOut;
          ctx.beginPath();
          ctx.moveTo(cx, cy);
          const pts: [number, number][] = [];
          for (let s = 1; s <= 4; s++) {
            const frac = s / 4;
            const jig = (s % 2 === 0 ? 1 : -1) * 0.16;
            const px = cx + Math.cos(baseA + jig) * reach * frac;
            const py = cy + Math.sin(baseA + jig) * reach * frac * 0.52;
            pts.push([px, py]);
            ctx.lineTo(px, py);
          }
          ctx.stroke();

          // Glowing inner lava/amber crack line
          ctx.strokeStyle = fx.variant === 'magma' ? fx.secondaryColor : fx.color;
          ctx.lineWidth = 2.4 * fadeOut;
          ctx.stroke();

          // Erupting debris/rock shard along the crack
          const rockPt = pts[2] || [cx, cy];
          const hop = Math.sin(t * Math.PI) * (20 + (i % 3) * 10);
          ctx.fillStyle = fx.variant === 'magma' ? fx.color : '#a8a29e';
          ctx.fillRect(rockPt[0] - 3.5, rockPt[1] - hop - 3.5, 7, 7);
        }
        break;
      }

      case 'savage_roar_pulse': {
        // Multi-layered crimson/orange sonic warcry shockwaves + rising fury flames
        for (let i = 0; i < 4; i++) {
          const rt = Math.max(0, Math.min(1, t * 1.3 - i * 0.14));
          if (rt <= 0) continue;
          const r = radPx * (0.2 + rt * 0.85);
          ctx.globalAlpha = Math.max(0, (1 - rt) * 0.88);
          ctx.strokeStyle = i % 2 === 0 ? fx.color : fx.secondaryColor;
          ctx.lineWidth = Math.max(1.6, (6 - i) * (1 - rt));
          ctx.beginPath();
          ctx.ellipse(ox, oy + 6, r, r * 0.52, 0, 0, Math.PI * 2);
          ctx.stroke();
        }
        // Rising rage flame tongues around caster
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * Math.PI * 2 + t * 2;
          const fxX = ox + Math.cos(a) * 20;
          const fxY = oy + 8 + Math.sin(a) * 9 - t * 38;
          ctx.globalAlpha = fadeOut * 0.88;
          ctx.fillStyle = i % 2 === 0 ? fx.color : '#fde047';
          ctx.beginPath();
          ctx.moveTo(fxX, fxY - 12);
          ctx.lineTo(fxX + 5, fxY + 4);
          ctx.lineTo(fxX - 5, fxY + 4);
          ctx.closePath();
          ctx.fill();
        }
        break;
      }

      case 'arrow_rain_barrage': {
        // Sky-darkening shower of 16 angled falling arrows/starlight spears into the target zone!
        const zoneR = radPx * 0.88;
        ctx.globalAlpha = fadeOut * 0.2;
        ctx.fillStyle = fx.color;
        ctx.beginPath();
        ctx.ellipse(tx, ty + 10, zoneR, zoneR * 0.48, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = fadeOut * 0.65;
        ctx.strokeStyle = fx.color;
        ctx.lineWidth = 1.8;
        ctx.setLineDash([5, 4]);
        ctx.beginPath();
        ctx.ellipse(tx, ty + 10, zoneR, zoneR * 0.48, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);

        const arrowCount = 16;
        for (let i = 0; i < arrowCount; i++) {
          const stagger = (i % 5) * 0.1;
          const lt = (t - stagger) / 0.52;
          if (lt < 0 || lt > 1.25) continue;
          const seedAng = i * 2.39996; // Golden angle distribution inside circle
          const seedR = Math.sqrt((i + 0.5) / arrowCount) * zoneR * 0.86;
          const landX = tx + Math.cos(seedAng) * seedR;
          const landY = ty + 10 + Math.sin(seedAng) * seedR * 0.48;

          if (lt <= 0.72) {
            const p = lt / 0.72;
            const curX = landX - (1 - p) * 58;
            const curY = landY - (1 - p) * 168;
            ctx.globalAlpha = Math.min(1, p * 2.5);
            ctx.strokeStyle = fx.color;
            ctx.lineWidth = fx.variant === 'starfall' ? 3 : 2.2;
            ctx.beginPath();
            ctx.moveTo(curX - 10, curY - 28);
            ctx.lineTo(curX, curY);
            ctx.stroke();
            ctx.fillStyle = fx.secondaryColor;
            ctx.beginPath();
            ctx.arc(curX, curY, fx.variant === 'starfall' ? 3.5 : 2.2, 0, Math.PI * 2);
            ctx.fill();
          } else {
            const imp = (lt - 0.72) / 0.53;
            ctx.globalAlpha = Math.max(0, 1 - imp);
            ctx.strokeStyle = fx.variant === 'fire' ? '#fb923c' : fx.variant === 'poison' ? '#4ade80' : fx.secondaryColor;
            ctx.lineWidth = 1.8;
            ctx.beginPath();
            ctx.ellipse(landX, landY, 5 + imp * 14, (5 + imp * 14) * 0.48, 0, 0, Math.PI * 2);
            ctx.stroke();
            // Planted arrow shaft vibrating briefly
            ctx.strokeStyle = '#e2e8f0';
            ctx.lineWidth = 1.6;
            ctx.beginPath();
            ctx.moveTo(landX, landY);
            ctx.lineTo(landX - 6, landY - 16);
            ctx.stroke();
          }
        }
        break;
      }

      case 'sniper_rail_beam': {
        // Supersonic wind-tunnel piercing lance / rail beam with concentric sonic-boom rings!
        const lenPx = Math.min(radPx, Math.max(120, Math.hypot(tx - ox, ty - oy) + 48));
        const endX = ox + Math.cos(fx.angle) * lenPx;
        const endY = oy + Math.sin(fx.angle) * lenPx;

        if (fx.variant === 'fan') {
          // Fan of 5 luminous knife/blade streak beams
          for (let i = -2; i <= 2; i++) {
            const a = fx.angle + i * 0.16;
            const ex = ox + Math.cos(a) * lenPx * 0.85;
            const ey = oy + Math.sin(a) * lenPx * 0.85;
            ctx.globalAlpha = fadeOut * 0.85;
            ctx.strokeStyle = i === 0 ? '#ffffff' : fx.color;
            ctx.lineWidth = Math.max(1.2, 3.2 * fadeOut);
            ctx.beginPath();
            ctx.moveTo(ox, oy);
            ctx.lineTo(ex, ey);
            ctx.stroke();
          }
        } else {
          // Outer luminous wind tunnel
          ctx.globalAlpha = fadeOut * 0.45;
          ctx.strokeStyle = fx.color;
          ctx.lineWidth = Math.max(2, (fx.variant === 'rail' ? 14 : 9) * fadeOut);
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(ox, oy);
          ctx.lineTo(endX, endY);
          ctx.stroke();

          // White supersonic core line
          ctx.globalAlpha = fadeOut * 0.96;
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = Math.max(1.2, 3.6 * fadeOut);
          ctx.beginPath();
          ctx.moveTo(ox, oy);
          ctx.lineTo(endX, endY);
          ctx.stroke();

          // 3 Expanding sonic-boom rings perpendicular to flight line
          for (let i = 1; i <= 3; i++) {
            const frac = i * 0.26;
            const rx = ox + Math.cos(fx.angle) * lenPx * frac;
            const ry = oy + Math.sin(fx.angle) * lenPx * frac;
            ctx.save();
            ctx.translate(rx, ry);
            ctx.rotate(fx.angle);
            ctx.globalAlpha = fadeOut * 0.82;
            ctx.strokeStyle = fx.secondaryColor;
            ctx.lineWidth = 2;
            const ringR = 8 + t * (16 + i * 4);
            ctx.beginPath();
            ctx.ellipse(0, 0, ringR * 0.34, ringR, 0, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
          }
        }
        break;
      }

      case 'shadow_cross_execute': {
        // Razor-sharp X-shaped / Iaido flash cuts with lingering luminous slash streaks!
        const cx = ox + Math.cos(fx.angle) * Math.min(54, radPx * 0.55);
        const cy = oy + Math.sin(fx.angle) * Math.min(38, radPx * 0.42);
        const slashLen = Math.max(36, radPx * 0.62);
        const drawProgress = Math.min(1, t / 0.25);

        const cuts = fx.variant === 'iaido' ? [-0.35, 0.35, 0] : [-0.72, 0.72];
        cuts.forEach((offA, idx) => {
          const a = fx.angle + offA;
          const x1 = cx - Math.cos(a) * slashLen * 0.7;
          const y1 = cy - Math.sin(a) * slashLen * 0.5;
          const x2 = x1 + Math.cos(a) * slashLen * 1.4 * drawProgress;
          const y2 = y1 + Math.sin(a) * slashLen * 1.0 * drawProgress;

          ctx.globalAlpha = fadeOut * 0.95;
          ctx.strokeStyle = fx.color;
          ctx.lineWidth = Math.max(1.8, (idx === 0 ? 7.5 : 6) * fadeOut);
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(x1, y1);
          ctx.lineTo(x2, y2);
          ctx.stroke();

          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = Math.max(1, 2.5 * fadeOut);
          ctx.beginPath();
          ctx.moveTo(x1, y1);
          ctx.lineTo(x2, y2);
          ctx.stroke();
        });

        // Crimson/violet flash star at intersection
        const starR = 14 + t * 20;
        ctx.globalAlpha = fadeOut * 0.9;
        ctx.fillStyle = fx.secondaryColor;
        ctx.beginPath();
        ctx.moveTo(cx - starR, cy);
        ctx.lineTo(cx, cy - 4);
        ctx.lineTo(cx + starR, cy);
        ctx.lineTo(cx, cy + 4);
        ctx.closePath();
        ctx.fill();
        break;
      }

      case 'shadow_cloak_vanish': {
        // Swirling mist/smoke wisps & dissolving silhouette ring
        const puffCount = 10;
        for (let i = 0; i < puffCount; i++) {
          const a = (i / puffCount) * Math.PI * 2 + t * 4.5;
          const d = 10 + t * 34;
          const px = ox + Math.cos(a) * d;
          const py = oy + Math.sin(a) * d * 0.55 - t * 18;
          ctx.globalAlpha = fadeOut * 0.52;
          ctx.fillStyle = i % 2 === 0 ? fx.color : '#1e1b4b';
          ctx.beginPath();
          ctx.arc(px, py, 10 + (1 - t) * 7, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = fadeOut * 0.85;
        ctx.strokeStyle = fx.secondaryColor;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(ox, oy + 8, 16 + t * 28, (16 + t * 28) * 0.45, 0, 0, Math.PI * 2);
        ctx.stroke();
        break;
      }

      case 'venom_lotus_cloud': {
        // Unfurling toxic lotus petals + bubbling acid vapor cloud
        const r = radPx * (0.38 + Math.min(1, t * 1.4) * 0.6);
        ctx.globalAlpha = fadeOut * 0.28;
        ctx.fillStyle = fx.color;
        ctx.beginPath();
        ctx.ellipse(tx, ty + 8, r, r * 0.52, 0, 0, Math.PI * 2);
        ctx.fill();

        // Lotus petals or acid rings
        const petals = 8;
        for (let i = 0; i < petals; i++) {
          const a = (i / petals) * Math.PI * 2 + t * 1.4;
          const px = tx + Math.cos(a) * r * 0.52;
          const py = ty + 8 + Math.sin(a) * r * 0.28;
          ctx.save();
          ctx.translate(px, py);
          ctx.rotate(a);
          ctx.globalAlpha = fadeOut * 0.65;
          ctx.fillStyle = i % 2 === 0 ? fx.color : '#15803d';
          ctx.strokeStyle = fx.secondaryColor;
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.ellipse(0, 0, r * 0.34, r * 0.14, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        }

        // Rising toxic bubbles
        for (let i = 0; i < 10; i++) {
          const a = i * 2.1;
          const dist = ((i * 19) % 100) / 100 * r * 0.72;
          const bx = tx + Math.cos(a) * dist;
          const by = ty + 8 + Math.sin(a) * dist * 0.45 - t * (28 + (i % 3) * 14);
          const br = 3 + (i % 3) * 2.2;
          ctx.globalAlpha = fadeOut * 0.85;
          ctx.strokeStyle = fx.secondaryColor;
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.arc(bx, by, br, 0, Math.PI * 2);
          ctx.stroke();
        }
        break;
      }

      case 'inferno_pillar': {
        // Roaring spiral column of layered fire erupting upward from a fiery floor glyph
        const baseR = radPx * 0.65;
        const pillarH = 115 * Math.sin(Math.min(1, t * 1.4) * Math.PI * 0.5);

        // Floor fire glyph
        ctx.globalAlpha = fadeOut * 0.8;
        ctx.strokeStyle = fx.color;
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.ellipse(tx, ty + 10, baseR, baseR * 0.48, 0, 0, Math.PI * 2);
        ctx.stroke();

        // Outer flame pillar
        const colW = baseR * 0.56 * (0.75 + 0.25 * Math.sin(t * 24));
        const pGrad = ctx.createLinearGradient(tx, ty + 10, tx, ty - pillarH);
        pGrad.addColorStop(0, fx.secondaryColor);
        pGrad.addColorStop(0.45, fx.color);
        pGrad.addColorStop(1, 'transparent');
        ctx.globalAlpha = fadeOut * 0.85;
        ctx.fillStyle = pGrad;
        ctx.beginPath();
        ctx.moveTo(tx - colW, ty + 10);
        ctx.quadraticCurveTo(tx - colW * 0.7, ty - pillarH * 0.55, tx, ty - pillarH);
        ctx.quadraticCurveTo(tx + colW * 0.7, ty - pillarH * 0.55, tx + colW, ty + 10);
        ctx.closePath();
        ctx.fill();

        // Inner white-hot flame core
        ctx.globalAlpha = fadeOut * 0.9;
        ctx.fillStyle = '#fef9c3';
        ctx.beginPath();
        ctx.moveTo(tx - colW * 0.42, ty + 10);
        ctx.quadraticCurveTo(tx, ty - pillarH * 0.75, tx + colW * 0.42, ty + 10);
        ctx.closePath();
        ctx.fill();

        // Spiral embers rising around pillar
        for (let i = 0; i < 10; i++) {
          const a = t * 10 + i * 0.9;
          const ex = tx + Math.cos(a) * colW * 1.1;
          const ey = ty + 8 - ((t * 1.3 + i * 0.1) % 1) * pillarH * 1.1;
          ctx.fillStyle = i % 2 === 0 ? '#fef08a' : fx.color;
          ctx.beginPath();
          ctx.arc(ex, ey, 3 * fadeOut, 0, Math.PI * 2);
          ctx.fill();
        }
        break;
      }

      case 'frost_nova_spire': {
        // 6-pointed crystalline snowflake rune + sharp erupting jagged ice spires!
        const cx = fx.x === fx.tx && fx.y === fx.ty ? ox : tx;
        const cy = fx.x === fx.tx && fx.y === fx.ty ? oy + 8 : ty + 8;
        const r = radPx * Math.min(1, 0.35 + t * 0.85);

        // Ice floor sheen
        ctx.globalAlpha = fadeOut * 0.26;
        ctx.fillStyle = '#7dd3fc';
        ctx.beginPath();
        ctx.ellipse(cx, cy, r, r * 0.5, 0, 0, Math.PI * 2);
        ctx.fill();

        // 6-point snowflake geometry
        ctx.globalAlpha = fadeOut * 0.92;
        ctx.strokeStyle = '#e0f2fe';
        ctx.lineWidth = 2.2;
        for (let i = 0; i < 6; i++) {
          const a = (i * Math.PI) / 3 + t * 0.35;
          const x2 = cx + Math.cos(a) * r;
          const y2 = cy + Math.sin(a) * r * 0.5;
          ctx.beginPath();
          ctx.moveTo(cx, cy);
          ctx.lineTo(x2, y2);
          ctx.stroke();
        }

        // Erupting jagged ice crystals
        const spireCount = fx.variant === 'nova' ? 7 : 3;
        const grow = Math.min(1, t / 0.25);
        for (let i = 0; i < spireCount; i++) {
          const a = (i / spireCount) * Math.PI * 2;
          const dist = i === 0 ? 0 : r * 0.55;
          const sx = cx + Math.cos(a) * dist;
          const sy = cy + Math.sin(a) * dist * 0.48;
          const sh = (i === 0 ? 46 : 30) * grow;
          ctx.globalAlpha = fadeOut * 0.92;
          ctx.fillStyle = '#bae6fd';
          ctx.strokeStyle = '#0284c7';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(sx - 7, sy + 2);
          ctx.lineTo(sx, sy - sh);
          ctx.lineTo(sx + 7, sy + 2);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        }
        break;
      }

      case 'thunderstorm_bolts': {
        // Jagged branching lightning bolts crashing down from above + electric ground arcs!
        const boltCount = fx.variant === 'storm' ? 4 : 1;
        const zoneR = radPx * 0.72;
        for (let b = 0; b < boltCount; b++) {
          const stagger = b * 0.12;
          const bt = (t - stagger) / 0.55;
          if (bt < 0 || bt > 1) continue;
          const bAng = b * 2.1 + 0.4;
          const bx = b === 0 ? tx : tx + Math.cos(bAng) * zoneR * 0.65;
          const by = b === 0 ? ty + 8 : ty + 8 + Math.sin(bAng) * zoneR * 0.34;
          const boltAlpha = bt < 0.25 ? 1 : (1 - bt) / 0.75;

          // Jagged sky-to-ground bolt
          ctx.globalAlpha = boltAlpha;
          ctx.strokeStyle = fx.color;
          ctx.lineWidth = 5.5;
          ctx.lineJoin = 'round';
          ctx.beginPath();
          let curX = bx + ((b % 2 === 0 ? 1 : -1) * 14);
          let curY = by - 185;
          ctx.moveTo(curX, curY);
          for (let seg = 1; seg <= 6; seg++) {
            const frac = seg / 6;
            const jitter = seg === 6 ? 0 : Math.sin(seg * 13 + b * 7 + Math.floor(now / 45)) * 18;
            curX = bx + jitter;
            curY = by - 185 * (1 - frac);
            ctx.lineTo(curX, curY);
          }
          ctx.stroke();

          // White electric core
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 2.2;
          ctx.stroke();

          // Electric ground flash ring
          ctx.strokeStyle = fx.secondaryColor;
          ctx.lineWidth = 2.4 * boltAlpha;
          ctx.beginPath();
          ctx.ellipse(bx, by, 10 + bt * 38, (10 + bt * 38) * 0.46, 0, 0, Math.PI * 2);
          ctx.stroke();
        }
        break;
      }

      case 'arcane_singularity': {
        if (fx.variant === 'beam') {
          // Focused cosmic Starlight Beam from caster to target
          const lenPx = Math.max(150, Math.hypot(tx - ox, ty - oy) + 60);
          const ex = ox + Math.cos(fx.angle) * lenPx;
          const ey = oy + Math.sin(fx.angle) * lenPx;
          const w = 18 * Math.sin(t * Math.PI);
          ctx.globalAlpha = fadeOut * 0.72;
          ctx.strokeStyle = fx.color;
          ctx.lineWidth = Math.max(2, w * 1.6);
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(ox, oy);
          ctx.lineTo(ex, ey);
          ctx.stroke();
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = Math.max(1.5, w * 0.58);
          ctx.stroke();
        } else {
          // Gravity vortex pulling stars inward, then cosmic rune supernova!
          const cx = fx.variant === 'focus' ? ox : tx;
          const cy = fx.variant === 'focus' ? oy : ty;
          const pullPhase = t < 0.55;
          const r = pullPhase ? radPx * (0.85 - (t / 0.55) * 0.55) : radPx * (0.3 + ((t - 0.55) / 0.45) * 0.8);

          // Dark singularity core
          ctx.globalAlpha = fadeOut * 0.82;
          ctx.fillStyle = '#0f0728';
          ctx.strokeStyle = fx.color;
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(cx, cy, Math.max(6, 16 * (pullPhase ? 1 : 1 - (t - 0.55) / 0.45)), 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();

          // Orbiting cosmic star motes spiraling in/out
          for (let i = 0; i < 12; i++) {
            const a = (i / 12) * Math.PI * 2 + t * 8;
            const px = cx + Math.cos(a) * r;
            const py = cy + Math.sin(a) * r * 0.55;
            ctx.fillStyle = i % 2 === 0 ? '#ffffff' : fx.color;
            ctx.beginPath();
            ctx.arc(px, py, 3.2 * fadeOut, 0, Math.PI * 2);
            ctx.fill();
          }

          ctx.strokeStyle = fx.secondaryColor;
          ctx.lineWidth = 2.2 * fadeOut;
          ctx.beginPath();
          ctx.ellipse(cx, cy, Math.max(6, r), Math.max(4, r * 0.52), t * 2, 0, Math.PI * 2);
          ctx.stroke();
        }
        break;
      }

      case 'holy_sanctuary_heal': {
        // Sacred magic circle beneath hero + ascending light ribbons + floating sparkling '+' motes!
        const r = Math.max(30, radPx * 0.56);
        ctx.globalAlpha = fadeOut * 0.85;
        ctx.strokeStyle = fx.color;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.ellipse(ox, oy + 12, r, r * 0.48, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.ellipse(ox, oy + 12, r * 0.74, r * 0.36, 0, 0, Math.PI * 2);
        ctx.stroke();

        // Soft vertical sanctuary glow column
        const hGrad = ctx.createLinearGradient(ox, oy + 12, ox, oy - 68);
        hGrad.addColorStop(0, fx.color);
        hGrad.addColorStop(1, 'transparent');
        ctx.globalAlpha = fadeOut * 0.32;
        ctx.fillStyle = hGrad;
        ctx.fillRect(ox - r * 0.6, oy - 68, r * 1.2, 80);

        // Ascending '+' sparkles
        ctx.globalAlpha = fadeOut * 0.95;
        ctx.strokeStyle = fx.secondaryColor;
        ctx.lineWidth = 2.2;
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * Math.PI * 2 + t * 2.4;
          const sx = ox + Math.cos(a) * r * 0.72;
          const sy = oy + 8 + Math.sin(a) * r * 0.3 - t * (48 + (i % 3) * 14);
          ctx.beginPath();
          ctx.moveTo(sx - 4, sy);
          ctx.lineTo(sx + 4, sy);
          ctx.moveTo(sx, sy - 4);
          ctx.lineTo(sx, sy + 4);
          ctx.stroke();
        }
        break;
      }

      case 'heavenly_wrath_pillars': {
        // Brilliant vertical shafts of heavenly sunbeams descending + ornate golden halo seal!
        const count = fx.variant === 'pillars' ? 3 : 1;
        for (let i = 0; i < count; i++) {
          const offX = count === 1 ? 0 : (i - 1) * 44;
          const offY = count === 1 ? 0 : i === 1 ? -14 : 10;
          const px = tx + offX;
          const py = ty + 8 + offY;
          const beamW = (count === 1 ? 26 : 20) * (1 - t * 0.35);

          const grad = ctx.createLinearGradient(px - beamW, py, px + beamW, py);
          grad.addColorStop(0, 'transparent');
          grad.addColorStop(0.5, fx.color);
          grad.addColorStop(1, 'transparent');
          ctx.globalAlpha = fadeOut * 0.78;
          ctx.fillStyle = grad;
          ctx.fillRect(px - beamW, py - 210, beamW * 2, 214);

          ctx.globalAlpha = fadeOut * 0.9;
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(px - beamW * 0.28, py - 210, beamW * 0.56, 214);

          ctx.strokeStyle = fx.secondaryColor;
          ctx.lineWidth = 2.2 * fadeOut;
          ctx.beginPath();
          ctx.ellipse(px, py, beamW * 1.4 + t * 18, (beamW * 1.4 + t * 18) * 0.45, 0, 0, Math.PI * 2);
          ctx.stroke();
        }
        break;
      }

      case 'necrotic_reaper_scythe': {
        // Colossal sweeping spectral scythe crescent + returning soul wisps to hero!
        const reach = Math.max(46, radPx * 0.85);
        const sweepStart = fx.angle - 1.15;
        const sweepEnd = fx.angle - 1.15 + Math.min(1, t / 0.45) * 2.3;

        ctx.globalAlpha = fadeOut * 0.92;
        ctx.strokeStyle = fx.color;
        ctx.lineWidth = Math.max(2, 12 * fadeOut);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(ox, oy, reach, sweepStart, sweepEnd);
        ctx.stroke();

        ctx.strokeStyle = fx.secondaryColor;
        ctx.lineWidth = Math.max(1, 3.5 * fadeOut);
        ctx.beginPath();
        ctx.arc(ox, oy, reach * 0.86, sweepStart, sweepEnd);
        ctx.stroke();

        // Spiraling soul-drain wisps curving from target back to caster!
        for (let i = 0; i < 6; i++) {
          const wt = Math.max(0, Math.min(1, t * 1.25 - i * 0.06));
          const sx = tx + (ox - tx) * wt + Math.sin(wt * Math.PI * 2 + i) * 18;
          const sy = ty + (oy - ty) * wt - Math.sin(wt * Math.PI) * 22;
          ctx.globalAlpha = (1 - Math.abs(wt - 0.5) * 1.6) * 0.95;
          ctx.fillStyle = i % 2 === 0 ? fx.secondaryColor : fx.color;
          ctx.beginPath();
          ctx.arc(sx, sy, 4.2, 0, Math.PI * 2);
          ctx.fill();
        }
        break;
      }

      case 'graveyard_ritual': {
        // Dark necromantic 5-point ritual circle + rising bone spikes/claws from the earth
        const cx = fx.x === fx.tx && fx.y === fx.ty ? ox : tx;
        const cy = fx.x === fx.tx && fx.y === fx.ty ? oy + 10 : ty + 10;
        const r = Math.max(36, radPx * 0.72);

        ctx.globalAlpha = fadeOut * 0.28;
        ctx.fillStyle = '#3b0764';
        ctx.beginPath();
        ctx.ellipse(cx, cy, r, r * 0.5, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.globalAlpha = fadeOut * 0.9;
        ctx.strokeStyle = fx.color;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.ellipse(cx, cy, r, r * 0.5, 0, 0, Math.PI * 2);
        ctx.stroke();

        // 5-point necromantic star
        ctx.beginPath();
        for (let i = 0; i <= 5; i++) {
          const idx = (i * 2) % 5;
          const a = (idx / 5) * Math.PI * 2 - Math.PI / 2 + t * 0.6;
          const px = cx + Math.cos(a) * r * 0.92;
          const py = cy + Math.sin(a) * r * 0.46;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.stroke();

        // Rising pale bone spires / skeletal claws
        const rise = Math.sin(Math.min(1, t * 1.35) * Math.PI);
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * Math.PI * 2;
          const bx = cx + Math.cos(a) * r * 0.62;
          const by = cy + Math.sin(a) * r * 0.31;
          const bh = 28 * rise;
          ctx.fillStyle = '#f5f3ff';
          ctx.strokeStyle = '#6b21a8';
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.moveTo(bx - 4, by);
          ctx.lineTo(bx + (i % 2 === 0 ? 3 : -3), by - bh);
          ctx.lineTo(bx + 4, by);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        }
        break;
      }

      case 'sonic_music_notes': {
        // Expanding musical sound-wave rings + dancing animated musical notes (♪ ♫)
        const cx = fx.variant === 'hymn' ? ox : tx;
        const cy = fx.variant === 'hymn' ? oy : ty;
        for (let i = 0; i < 3; i++) {
          const rt = Math.max(0, Math.min(1, t * 1.25 - i * 0.16));
          if (rt <= 0) continue;
          const r = radPx * (0.22 + rt * 0.78);
          ctx.globalAlpha = Math.max(0, (1 - rt) * 0.85);
          ctx.strokeStyle = i % 2 === 0 ? fx.color : fx.secondaryColor;
          ctx.lineWidth = Math.max(1.5, 3.8 * (1 - rt));
          ctx.beginPath();
          ctx.ellipse(cx, cy + 6, r, r * 0.5, 0, 0, Math.PI * 2);
          ctx.stroke();
        }

        // Animated musical notes (♪ ♫) floating outward
        ctx.font = 'bold 16px "Plus Jakarta Sans", sans-serif';
        ctx.textAlign = 'center';
        const notes = ['♪', '♫', '♩', '♬'];
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * Math.PI * 2 + t * 2.2;
          const d = 18 + t * radPx * 0.72;
          const nx = cx + Math.cos(a) * d;
          const ny = cy + Math.sin(a) * d * 0.45 - Math.sin(t * Math.PI) * 26 - (i % 3) * 6;
          ctx.globalAlpha = fadeOut * 0.95;
          ctx.fillStyle = i % 2 === 0 ? fx.color : '#fef08a';
          ctx.fillText(notes[i % notes.length], nx, ny);
        }
        break;
      }

      case 'gilded_coin_burst': {
        // Sparkling fountain of spinning golden coins + jackpot star flare!
        const coinCount = fx.variant === 'jackpot' ? 14 : 7;
        for (let i = 0; i < coinCount; i++) {
          const a = (i / coinCount) * Math.PI * 2 + 0.3;
          const dist = t * (fx.variant === 'jackpot' ? radPx * 0.82 : 44);
          const cx = tx + Math.cos(a) * dist;
          const cy = ty + Math.sin(a) * dist * 0.48 - Math.sin(t * Math.PI) * (34 + (i % 4) * 10);
          const spinW = 2 + Math.abs(Math.cos(t * 16 + i)) * 4.5;
          ctx.globalAlpha = fadeOut;
          ctx.fillStyle = '#fde047';
          ctx.strokeStyle = '#b45309';
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.ellipse(cx, cy, spinW, 5.2, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
        // Starlight burst
        ctx.globalAlpha = fadeOut * 0.85;
        ctx.strokeStyle = '#fef08a';
        ctx.lineWidth = 2.4 * fadeOut;
        ctx.beginPath();
        ctx.ellipse(tx, ty + 8, 12 + t * radPx * 0.65, (12 + t * radPx * 0.65) * 0.48, 0, 0, Math.PI * 2);
        ctx.stroke();
        break;
      }

      case 'transcendent_ultimate': {
        // Grand Mythic Tier-3 multi-ring magic dominion seal + descending pillars + corona!
        const r = radPx * (0.35 + Math.min(1, t * 1.3) * 0.68);
        ctx.globalAlpha = fadeOut * 0.24;
        ctx.fillStyle = fx.color;
        ctx.beginPath();
        ctx.ellipse(ox, oy + 10, r, r * 0.5, 0, 0, Math.PI * 2);
        ctx.fill();

        // Double counter-rotating mythic seals
        ctx.globalAlpha = fadeOut * 0.95;
        ctx.strokeStyle = fx.color;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.ellipse(ox, oy + 10, r, r * 0.5, 0, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = '#fef08a';
        ctx.lineWidth = 2;
        ctx.beginPath();
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * Math.PI * 2 + t * 2.5;
          const x1 = ox + Math.cos(a) * r * 0.92;
          const y1 = oy + 10 + Math.sin(a) * r * 0.46;
          if (i === 0) ctx.moveTo(x1, y1);
          else ctx.lineTo(x1, y1);
        }
        ctx.closePath();
        ctx.stroke();

        // 6 Descending celestial pillars around the perimeter
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * Math.PI * 2 + t * 1.2;
          const px = ox + Math.cos(a) * r * 0.76;
          const py = oy + 10 + Math.sin(a) * r * 0.38;
          const bw = 12 * fadeOut;
          ctx.globalAlpha = fadeOut * 0.65;
          ctx.fillStyle = i % 2 === 0 ? fx.color : '#fef08a';
          ctx.fillRect(px - bw / 2, py - 170, bw, 170);
        }
        break;
      }
    }

    ctx.restore();
  }
}
