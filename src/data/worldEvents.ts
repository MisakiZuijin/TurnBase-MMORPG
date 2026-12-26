import { WorldEventId } from '../types/game';

export type WorldEventCategory = 'blessing' | 'hazard' | 'omen' | 'tactical';

export interface WorldEventDef {
  id: WorldEventId;
  name: string;
  shortTag: string;
  category: WorldEventCategory;
  description: string;
  accentColor: string;
  badgeBg: string;
  badgeBorder: string;
  // Rewards
  expMult: number;            // Multiplier for Base EXP & Job EXP (e.g. 1.35 = +35%)
  goldMult: number;           // Multiplier for monster Gold drops
  dropRateFlatBonus: number;  // Added to monster item drop chance (e.g. 0.10 = +10% flat, shown as Drop Rate boost)
  dropRateLabelPct: number;   // Display percentage for Drop Rate bonus
  rarityLuckBonus: number;    // Extra effective LUK for equipment rarity rolls
  gatherBonusChance: number;  // Chance (0..1) for +1 extra gathered herb/ore
  // Player combat & exploration modifiers
  playerDmgMult: number;      // Overall player damage multiplier
  playerMagicDmgMult: number; // Extra multiplier for non-physical/magic damage
  playerUndeadDmgMult: number;// Extra multiplier vs undead monsters
  playerTakenDmgMult: number; // Incoming damage multiplier (<1 = damage reduction)
  playerCritRateDelta: number;// Flat % added/subtracted to player crit rate
  playerCritDmgDelta: number; // Flat % added to player crit damage
  playerDodgeDelta: number;   // Flat % added to player dodge chance
  playerMoveSpeedMult: number;// Movement speed multiplier
  hpRegenMult: number;        // Out-of-combat HP regen multiplier
  mpRegenMult: number;        // MP regen multiplier
  staminaRegenMult: number;   // Stamina regen multiplier
  survivalDrainMult: number;  // Hunger/Thirst decay multiplier
  visionRadiusDelta: number;  // Fog-of-war reveal radius adjustment (tiles)
  // Monster modifiers
  mobDmgMult: number;         // Monster outgoing attack damage multiplier
  mobDefMult: number;         // Monster effective DEF multiplier
  mobMoveSpeedMult: number;   // Monster movement speed multiplier
  mobAggroBonus: number;      // Extra aggro detection tiles
  mobRegenMult: number;       // Boss/Mini-Boss shield/HP regen multiplier
  mobDotPowerMult: number;    // Monster DoT/debuff strength multiplier
  // Concise structured summary lines for the HUD popover
  playerEffects: { text: string; tone: 'buff' | 'nerf' }[];
  monsterEffects: { text: string; tone: 'danger' | 'neutral' }[];
  rewardEffects: string[];
}

export const WORLD_EVENTS: Record<WorldEventId, WorldEventDef> = {
  dense_fog: {
    id: 'dense_fog',
    name: 'Shroud of Dense Fog',
    shortTag: '+20% EXP · +25% Drop',
    category: 'hazard',
    description: 'Thick silver mist blankets Valdris, limiting sightlines while concealing rare treasures and ambushing beasts.',
    accentColor: '#94a3b8',
    badgeBg: 'rgba(30, 41, 59, 0.9)',
    badgeBorder: 'rgba(148, 163, 184, 0.65)',
    expMult: 1.2,
    goldMult: 1.15,
    dropRateFlatBonus: 0.09,
    dropRateLabelPct: 25,
    rarityLuckBonus: 12,
    gatherBonusChance: 0.15,
    playerDmgMult: 1.0,
    playerMagicDmgMult: 1.0,
    playerUndeadDmgMult: 1.0,
    playerTakenDmgMult: 1.0,
    playerCritRateDelta: -3,
    playerCritDmgDelta: 0,
    playerDodgeDelta: 6,
    playerMoveSpeedMult: 1.0,
    hpRegenMult: 1.0,
    mpRegenMult: 1.0,
    staminaRegenMult: 1.0,
    survivalDrainMult: 0.9,
    visionRadiusDelta: -2,
    mobDmgMult: 1.1,
    mobDefMult: 1.0,
    mobMoveSpeedMult: 1.0,
    mobAggroBonus: -0.6,
    mobRegenMult: 1.0,
    mobDotPowerMult: 1.0,
    playerEffects: [
      { text: 'Dodge Chance +6% (Mist Veil)', tone: 'buff' },
      { text: 'Vision Radius -2 tiles', tone: 'nerf' },
      { text: 'Crit Rate -3% (Low Visibility)', tone: 'nerf' },
    ],
    monsterEffects: [
      { text: 'Monster ATK +10% (Ambush)', tone: 'danger' },
      { text: 'Monster Sight slightly reduced', tone: 'neutral' },
    ],
    rewardEffects: ['EXP +20%', 'Drop Rate +25%', 'Gold +15%'],
  },

  monster_frenzy: {
    id: 'monster_frenzy',
    name: 'Monster Frenzy',
    shortTag: '+35% EXP · +25% Gold',
    category: 'hazard',
    description: 'Wild beasts and dungeon foes fly into a savage bloodlust, striking harder and faster — but granting fierce combat spoils.',
    accentColor: '#f87171',
    badgeBg: 'rgba(69, 10, 10, 0.9)',
    badgeBorder: 'rgba(248, 113, 113, 0.72)',
    expMult: 1.35,
    goldMult: 1.25,
    dropRateFlatBonus: 0.06,
    dropRateLabelPct: 15,
    rarityLuckBonus: 8,
    gatherBonusChance: 0,
    playerDmgMult: 1.08,
    playerMagicDmgMult: 1.0,
    playerUndeadDmgMult: 1.0,
    playerTakenDmgMult: 1.0,
    playerCritRateDelta: 3,
    playerCritDmgDelta: 0,
    playerDodgeDelta: 0,
    playerMoveSpeedMult: 1.03,
    hpRegenMult: 1.0,
    mpRegenMult: 1.0,
    staminaRegenMult: 1.1,
    survivalDrainMult: 1.05,
    visionRadiusDelta: 0,
    mobDmgMult: 1.2,
    mobDefMult: 0.95,
    mobMoveSpeedMult: 1.12,
    mobAggroBonus: 1.5,
    mobRegenMult: 1.0,
    mobDotPowerMult: 1.05,
    playerEffects: [
      { text: 'Player DMG +8% & Crit +3% (Adrenaline)', tone: 'buff' },
      { text: 'Stamina Regen +10%', tone: 'buff' },
    ],
    monsterEffects: [
      { text: 'Monster DMG +20%', tone: 'danger' },
      { text: 'Monster Speed +12% & Wider Aggro', tone: 'danger' },
    ],
    rewardEffects: ['EXP +35%', 'Gold +25%', 'Drop Rate +15%'],
  },

  blood_eclipse: {
    id: 'blood_eclipse',
    name: 'Crimson Eclipse',
    shortTag: '+45% EXP · +35% Drop',
    category: 'omen',
    description: 'A rare blood-red eclipse darkens the skies of Valdris. Monsters grow deadlier, yet every victory yields extraordinary EXP and mythic luck.',
    accentColor: '#e11d48',
    badgeBg: 'rgba(56, 8, 28, 0.92)',
    badgeBorder: 'rgba(244, 63, 94, 0.85)',
    expMult: 1.45,
    goldMult: 1.35,
    dropRateFlatBonus: 0.13,
    dropRateLabelPct: 35,
    rarityLuckBonus: 22,
    gatherBonusChance: 0.15,
    playerDmgMult: 1.05,
    playerMagicDmgMult: 1.05,
    playerUndeadDmgMult: 1.0,
    playerTakenDmgMult: 1.0,
    playerCritRateDelta: 2,
    playerCritDmgDelta: 25,
    playerDodgeDelta: 0,
    playerMoveSpeedMult: 1.0,
    hpRegenMult: 0.75,
    mpRegenMult: 0.8,
    staminaRegenMult: 1.0,
    survivalDrainMult: 1.1,
    visionRadiusDelta: -1,
    mobDmgMult: 1.25,
    mobDefMult: 1.05,
    mobMoveSpeedMult: 1.08,
    mobAggroBonus: 1.2,
    mobRegenMult: 1.18,
    mobDotPowerMult: 1.15,
    playerEffects: [
      { text: 'Crit Damage +25% & DMG +5%', tone: 'buff' },
      { text: 'HP/MP Regen -25% & Vision -1', tone: 'nerf' },
    ],
    monsterEffects: [
      { text: 'Monster DMG +25% & Speed +8%', tone: 'danger' },
      { text: 'Boss Shield Regen +18%', tone: 'danger' },
    ],
    rewardEffects: ['EXP +45%', 'Drop Rate +35%', 'Gold +35%', 'High Rarity Luck'],
  },

  fortunes_bounty: {
    id: 'fortunes_bounty',
    name: "Fortune's Bounty",
    shortTag: '+30% Drop · +40% Gold',
    category: 'blessing',
    description: 'Merchant constellations align overhead! Enemies carry richer coin pouches and higher-grade gear drops across every region.',
    accentColor: '#fbbf24',
    badgeBg: 'rgba(69, 39, 9, 0.9)',
    badgeBorder: 'rgba(251, 191, 36, 0.78)',
    expMult: 1.1,
    goldMult: 1.4,
    dropRateFlatBonus: 0.12,
    dropRateLabelPct: 30,
    rarityLuckBonus: 18,
    gatherBonusChance: 0.25,
    playerDmgMult: 1.0,
    playerMagicDmgMult: 1.0,
    playerUndeadDmgMult: 1.0,
    playerTakenDmgMult: 1.0,
    playerCritRateDelta: 2,
    playerCritDmgDelta: 0,
    playerDodgeDelta: 0,
    playerMoveSpeedMult: 1.04,
    hpRegenMult: 1.05,
    mpRegenMult: 1.05,
    staminaRegenMult: 1.05,
    survivalDrainMult: 1.0,
    visionRadiusDelta: 0,
    mobDmgMult: 1.05,
    mobDefMult: 1.08,
    mobMoveSpeedMult: 1.0,
    mobAggroBonus: 0,
    mobRegenMult: 1.0,
    mobDotPowerMult: 1.0,
    playerEffects: [
      { text: 'Equipment Rarity Luck Boosted', tone: 'buff' },
      { text: 'Move Speed +4% & Gather Bonus +25%', tone: 'buff' },
    ],
    monsterEffects: [
      { text: 'Monster DEF +8% & ATK +5%', tone: 'danger' },
    ],
    rewardEffects: ['Drop Rate +30%', 'Gold +40%', 'EXP +10%'],
  },

  astral_surge: {
    id: 'astral_surge',
    name: 'Astral Convergence',
    shortTag: '+30% EXP · +40% MP Regen',
    category: 'blessing',
    description: 'Leylines surge with arcane starlight, accelerating combat mastery and mana flow throughout the realm.',
    accentColor: '#38bdf8',
    badgeBg: 'rgba(12, 34, 62, 0.9)',
    badgeBorder: 'rgba(56, 189, 248, 0.78)',
    expMult: 1.3,
    goldMult: 1.1,
    dropRateFlatBonus: 0.04,
    dropRateLabelPct: 10,
    rarityLuckBonus: 6,
    gatherBonusChance: 0.1,
    playerDmgMult: 1.0,
    playerMagicDmgMult: 1.14,
    playerUndeadDmgMult: 1.0,
    playerTakenDmgMult: 1.0,
    playerCritRateDelta: 0,
    playerCritDmgDelta: 10,
    playerDodgeDelta: 0,
    playerMoveSpeedMult: 1.0,
    hpRegenMult: 1.0,
    mpRegenMult: 1.4,
    staminaRegenMult: 1.15,
    survivalDrainMult: 1.0,
    visionRadiusDelta: 1,
    mobDmgMult: 1.08,
    mobDefMult: 1.0,
    mobMoveSpeedMult: 1.0,
    mobAggroBonus: 0,
    mobRegenMult: 1.05,
    mobDotPowerMult: 1.0,
    playerEffects: [
      { text: 'MP Regen +40% & Magic DMG +14%', tone: 'buff' },
      { text: 'Crit DMG +10% & Vision +1 tile', tone: 'buff' },
    ],
    monsterEffects: [
      { text: 'Monster DMG +8% (Arcane Charge)', tone: 'danger' },
    ],
    rewardEffects: ['Base & Job EXP +30%', 'Drop Rate +10%', 'Gold +10%'],
  },

  gale_winds: {
    id: 'gale_winds',
    name: 'Gale of Valdris',
    shortTag: '+12% Speed · +6% Crit',
    category: 'tactical',
    description: 'Brisk tailwinds sweep the plains and canyons, quickening footsteps, stamina recovery, and critical precision for all combatants.',
    accentColor: '#2dd4bf',
    badgeBg: 'rgba(13, 48, 46, 0.9)',
    badgeBorder: 'rgba(45, 212, 191, 0.75)',
    expMult: 1.18,
    goldMult: 1.15,
    dropRateFlatBonus: 0.05,
    dropRateLabelPct: 12,
    rarityLuckBonus: 5,
    gatherBonusChance: 0.15,
    playerDmgMult: 1.04,
    playerMagicDmgMult: 1.0,
    playerUndeadDmgMult: 1.0,
    playerTakenDmgMult: 1.0,
    playerCritRateDelta: 6,
    playerCritDmgDelta: 0,
    playerDodgeDelta: 4,
    playerMoveSpeedMult: 1.12,
    hpRegenMult: 1.0,
    mpRegenMult: 1.05,
    staminaRegenMult: 1.35,
    survivalDrainMult: 1.0,
    visionRadiusDelta: 0,
    mobDmgMult: 1.1,
    mobDefMult: 0.96,
    mobMoveSpeedMult: 1.1,
    mobAggroBonus: 0.5,
    mobRegenMult: 1.0,
    mobDotPowerMult: 1.0,
    playerEffects: [
      { text: 'Move Speed +12% & Stamina Regen +35%', tone: 'buff' },
      { text: 'Crit Rate +6% & Dodge +4%', tone: 'buff' },
    ],
    monsterEffects: [
      { text: 'Monster Move Speed +10% & ATK +10%', tone: 'danger' },
    ],
    rewardEffects: ['EXP +18%', 'Gold +15%', 'Drop Rate +12%'],
  },

  iron_tempest: {
    id: 'iron_tempest',
    name: 'Iron Tempest',
    shortTag: '+30% EXP · +25% Drop',
    category: 'hazard',
    description: 'Torrential storm rain weighs down every stride and hardens beast hides, yet grants ironclad resolve and rich storm-swept spoils.',
    accentColor: '#60a5fa',
    badgeBg: 'rgba(18, 32, 58, 0.92)',
    badgeBorder: 'rgba(96, 165, 250, 0.75)',
    expMult: 1.3,
    goldMult: 1.2,
    dropRateFlatBonus: 0.09,
    dropRateLabelPct: 25,
    rarityLuckBonus: 12,
    gatherBonusChance: 0.2,
    playerDmgMult: 1.05,
    playerMagicDmgMult: 1.08,
    playerUndeadDmgMult: 1.0,
    playerTakenDmgMult: 0.9,
    playerCritRateDelta: 0,
    playerCritDmgDelta: 0,
    playerDodgeDelta: -2,
    playerMoveSpeedMult: 0.92,
    hpRegenMult: 1.1,
    mpRegenMult: 1.1,
    staminaRegenMult: 0.92,
    survivalDrainMult: 0.85,
    visionRadiusDelta: -1,
    mobDmgMult: 1.14,
    mobDefMult: 1.14,
    mobMoveSpeedMult: 0.95,
    mobAggroBonus: 0,
    mobRegenMult: 1.0,
    mobDotPowerMult: 1.0,
    playerEffects: [
      { text: 'Damage Taken -10% & Magic DMG +8%', tone: 'buff' },
      { text: 'Move Speed -8% & Vision -1', tone: 'nerf' },
    ],
    monsterEffects: [
      { text: 'Monster DEF +14% & ATK +14%', tone: 'danger' },
    ],
    rewardEffects: ['EXP +30%', 'Drop Rate +25%', 'Gold +20%'],
  },

  harvest_blessing: {
    id: 'harvest_blessing',
    name: 'Harvest Moon',
    shortTag: '+35% Regen · +35% Gather',
    category: 'blessing',
    description: 'A gentle emerald moon nourishes the land. Herbs and ore veins brim with extra yield while adventurers recover vitality rapidly.',
    accentColor: '#4ade80',
    badgeBg: 'rgba(10, 46, 26, 0.9)',
    badgeBorder: 'rgba(74, 222, 128, 0.75)',
    expMult: 1.2,
    goldMult: 1.15,
    dropRateFlatBonus: 0.06,
    dropRateLabelPct: 15,
    rarityLuckBonus: 6,
    gatherBonusChance: 0.35,
    playerDmgMult: 1.0,
    playerMagicDmgMult: 1.0,
    playerUndeadDmgMult: 1.0,
    playerTakenDmgMult: 0.96,
    playerCritRateDelta: 0,
    playerCritDmgDelta: 0,
    playerDodgeDelta: 0,
    playerMoveSpeedMult: 1.02,
    hpRegenMult: 1.35,
    mpRegenMult: 1.35,
    staminaRegenMult: 1.3,
    survivalDrainMult: 0.65,
    visionRadiusDelta: 0,
    mobDmgMult: 1.05,
    mobDefMult: 1.0,
    mobMoveSpeedMult: 1.0,
    mobAggroBonus: 0,
    mobRegenMult: 1.05,
    mobDotPowerMult: 0.9,
    playerEffects: [
      { text: 'HP/MP/Stamina Regen +35%', tone: 'buff' },
      { text: 'Hunger & Thirst Drain -35%', tone: 'buff' },
      { text: '+35% Bonus Herb & Ore Yield', tone: 'buff' },
    ],
    monsterEffects: [
      { text: 'Monster ATK +5% (Lively Wilds)', tone: 'neutral' },
    ],
    rewardEffects: ['EXP +20%', 'Drop Rate +15%', 'Gold +15%'],
  },

  cursed_miasma: {
    id: 'cursed_miasma',
    name: 'Cursed Miasma',
    shortTag: '+40% EXP · +30% Drop',
    category: 'hazard',
    description: 'Venomous twilight spores drift from the swamps, dampening natural healing and amplifying curses — rewarded with huge bounties.',
    accentColor: '#a855f7',
    badgeBg: 'rgba(42, 14, 62, 0.92)',
    badgeBorder: 'rgba(168, 85, 247, 0.78)',
    expMult: 1.4,
    goldMult: 1.3,
    dropRateFlatBonus: 0.11,
    dropRateLabelPct: 30,
    rarityLuckBonus: 16,
    gatherBonusChance: 0.2,
    playerDmgMult: 1.12,
    playerMagicDmgMult: 1.0,
    playerUndeadDmgMult: 1.0,
    playerTakenDmgMult: 1.0,
    playerCritRateDelta: 0,
    playerCritDmgDelta: 12,
    playerDodgeDelta: 0,
    playerMoveSpeedMult: 1.0,
    hpRegenMult: 0.7,
    mpRegenMult: 1.0,
    staminaRegenMult: 1.0,
    survivalDrainMult: 1.15,
    visionRadiusDelta: 0,
    mobDmgMult: 1.15,
    mobDefMult: 1.0,
    mobMoveSpeedMult: 1.04,
    mobAggroBonus: 0.6,
    mobRegenMult: 1.0,
    mobDotPowerMult: 1.25,
    playerEffects: [
      { text: 'Player DMG +12% & Crit DMG +12%', tone: 'buff' },
      { text: 'HP Regen -30% (Bring Potions!)', tone: 'nerf' },
    ],
    monsterEffects: [
      { text: 'Monster DMG +15% & DoT Power +25%', tone: 'danger' },
    ],
    rewardEffects: ['EXP +40%', 'Drop Rate +30%', 'Gold +30%'],
  },

  solar_radiance: {
    id: 'solar_radiance',
    name: 'Solar Radiance',
    shortTag: '+10% DMG/DEF · +20% EXP',
    category: 'blessing',
    description: 'Golden dawnlight fortifies heroes against dark forces, empowering every strike and armor plate across Valdris.',
    accentColor: '#facc15',
    badgeBg: 'rgba(66, 44, 8, 0.9)',
    badgeBorder: 'rgba(250, 204, 21, 0.8)',
    expMult: 1.2,
    goldMult: 1.18,
    dropRateFlatBonus: 0.05,
    dropRateLabelPct: 15,
    rarityLuckBonus: 8,
    gatherBonusChance: 0.1,
    playerDmgMult: 1.1,
    playerMagicDmgMult: 1.0,
    playerUndeadDmgMult: 1.2,
    playerTakenDmgMult: 0.9,
    playerCritRateDelta: 2,
    playerCritDmgDelta: 0,
    playerDodgeDelta: 0,
    playerMoveSpeedMult: 1.03,
    hpRegenMult: 1.15,
    mpRegenMult: 1.1,
    staminaRegenMult: 1.1,
    survivalDrainMult: 1.0,
    visionRadiusDelta: 1,
    mobDmgMult: 1.1,
    mobDefMult: 1.0,
    mobMoveSpeedMult: 1.0,
    mobAggroBonus: 0,
    mobRegenMult: 1.0,
    mobDotPowerMult: 0.9,
    playerEffects: [
      { text: 'Player DMG +10% & DMG Taken -10%', tone: 'buff' },
      { text: '+20% Bonus DMG vs Undead', tone: 'buff' },
    ],
    monsterEffects: [
      { text: 'Energized Wild Monsters ATK +10%', tone: 'danger' },
    ],
    rewardEffects: ['EXP +20%', 'Gold +18%', 'Drop Rate +15%'],
  },
};

export const WORLD_EVENT_LIST: WorldEventDef[] = Object.values(WORLD_EVENTS);

export function getActiveWorldEventDef(eventId?: WorldEventId): WorldEventDef {
  if (eventId && WORLD_EVENTS[eventId]) {
    return WORLD_EVENTS[eventId];
  }
  return WORLD_EVENTS.solar_radiance;
}

export function pickRandomWorldEventId(excludeId?: WorldEventId): WorldEventId {
  const pool = WORLD_EVENT_LIST.filter((e) => e.id !== excludeId);
  const picked = pool[Math.floor(Math.random() * pool.length)] || WORLD_EVENT_LIST[0];
  return picked.id;
}
