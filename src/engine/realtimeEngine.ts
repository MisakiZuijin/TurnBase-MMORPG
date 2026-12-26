import {
  AllyEntity,
  MonsterEntity,
  PlayerState,
  RegionId,
  RegionState,
  SkillDef,
  WorldState,
} from '../types/game';
import { getWeaponCombatProfile, JOBS } from '../data/jobs';
import { ITEM_TEMPLATES } from '../data/items';
import { applyDungeonFloor, isTileOpaqueWall, isTileWalkable, spawnMonsterInstance } from '../data/regions';
import {
  BOSS_SHIELD_REGEN_INTERVAL_SEC,
  BOSS_SHIELD_REGEN_MAX_RATIO,
  BOSS_SHIELD_REGEN_PCT,
  CAMPFIRE_REGEN_MULT,
  GROUND_LOOT_DESPAWN_MS,
  JOB_MAX_DASH_CHARGES,
  OUT_OF_BATTLE_MP_REGEN_CAP_RATIO,
  OUT_OF_COMBAT_REGEN_DELAY_MS,
  SHIELD_BEARER_MOB_PROFILES,
  WATER_MOVE_SPEED_MULT,
  WORLD_TIME_SCALE,
  calcDashRegenSec,
  calcEnemyDodgeChance,
  calcMobInnateBaseShield,
  calcMobSkillShieldAmount,
  calcPlayerMoveSpeed,
  calcSpeedAttackReductionSec,
  getThrowablePotionCooldownSec,
  rollOverworldBossRespawnDelayMs,
  scaleDotPower,
} from '../data/balanceConfig';
import { MONSTER_TEMPLATES } from '../data/monsters';
import { getActiveWorldEventDef } from '../data/worldEvents';
import {
  FxSink,
  applyStatus,
  countItem,
  formatRealTimeDuration,
  formatStatusValue,
  gainWeaponMastery,
  getAllActiveJobSkills,
  getDerivedStats,
  getEffectiveSkill,
  getEquippedPassiveBonuses,
  getJobAdvancementStatus,
  getSkillBaseOffenseStat,
  getSkillLevel,
  getSkillRealTimeBuffSec,
  getSkillRealTimeCooldownSec,
  getSkillRealTimeDebuffSec,
  handleMonsterDeath,
  hasPassive,
  hasStatus,
  pickupNearbyGroundLoot,
  pushLog,
  pushWorldFeed,
  removeItemByTemplate,
  repositionAlliesNearPlayer,
  revealFog,
  rotateDailyWorldEvent,
  tickChestRegeneration,
  tickResourceRegeneration,
  tryAutoUsePotion,
} from './gameLogic';
import { audio } from './audio';
import {
  ActiveHeroSkillAnim,
  RealtimeSkillEffect,
  resolveSkillAnimationSpec,
} from './skillAnimations';

export type ProjectileVisualStyle =
  | 'orb'
  | 'arrow'
  | 'bolt'
  | 'dagger'
  | 'fireball'
  | 'ice_shard'
  | 'lightning'
  | 'holy_orb'
  | 'dark_orb'
  | 'flask'
  | 'sonic_wave'
  | 'coin'
  | 'spear_bolt'
  | 'crescent_wave'
  | 'venom_spit';

export interface RealtimeProjectile {
  id: string;
  owner: 'player' | 'enemy' | 'ally';
  x: number;
  y: number;
  vx: number;
  vy: number;
  damage: number;
  damageType: 'physical' | 'magic' | 'fire' | 'ice' | 'holy' | 'poison' | 'lightning' | 'dark';
  color: string;
  radius: number;
  aoeRadius?: number;
  life: number;
  maxLife: number;
  isCrit?: boolean;
  visualStyle?: ProjectileVisualStyle;
  pierceLeft?: number;
  hitIds?: string[];
  special?: SkillDef['special'];
  isBasicAttack?: boolean;
  statusApply?: { type: any; turns: number; power: number; chance: number };
  secondaryStatusApply?: { type: any; turns: number; power: number; chance: number };
  sourceMobId?: string;
  sourceName?: string;
  visualOnly?: boolean;
}

export interface RealtimeSlashArc {
  id: string;
  x: number;
  y: number;
  angle: number;
  radius: number;
  color: string;
  createdAt: number;
  durationMs: number;
  fullCircle?: boolean;
  spreadRad?: number;
  lineWidth?: number;
}

export type HazardElement = 'fire' | 'ice' | 'poison' | 'lightning' | 'dark' | 'quake';

export interface RealtimeHazardZone {
  id: string;
  regionId: RegionId;
  kind: 'boss_nova' | 'boss_barrage' | 'boss_charge' | 'elite_barrage' | 'elite_slam';
  shape: 'circle' | 'fan' | 'lane';
  x: number;
  y: number;
  angle: number;
  range: number;
  spreadDeg?: number;
  laneWidth?: number;
  color: string;
  element: HazardElement;
  sourceName: string;
  initialDamage: number;
  tickDamage: number;
  isMagic: boolean;
  statusApply?: { type: 'burn' | 'slow' | 'poison'; turns: number; power: number; chance: number };
  elapsed: number;
  duration: number;
  tickInterval: number;
  nextTickAt: number;
  ticksFired: number;
  createdAt: number;
}

export interface RealtimeDashAfterimage {
  x: number;
  y: number;
  facing: 'left' | 'right';
  createdAt: number;
  durationMs: number;
  color: string;
  spriteKey?: string;
}

export interface RoamWalkerState {
  homeX: number;
  homeY: number;
  targetX: number | null;
  targetY: number | null;
  waitTimer: number;
}

export interface RealtimeState {
  projectiles: RealtimeProjectile[];
  slashArcs: RealtimeSlashArc[];
  skillEffects: RealtimeSkillEffect[];
  activeSkillAnim: ActiveHeroSkillAnim | null;
  hazardZones: RealtimeHazardZone[];
  dashAfterimages: RealtimeDashAfterimage[];
  turnAccum: number;
  regenAccum: number;
  hpRegenAccum: number;
  mpRegenAccum: number;
  stmRegenAccum: number;
  allyRegenAccum: number;
  autoHpPotCd: number;
  autoMpPotCd: number;
  autoCurePotCd: number;
  dashGhostAccum: number;
  dashHitIds: string[];
  hungerAccum: number;
  dotAccum: number;
  respawnAccum: number;
  bossRespawnCheckAccum: number;
  lastTileX: number;
  lastTileY: number;
  hazardCooldown: number;
  npcRoamStates: Record<string, RoamWalkerState>;
  allyTownRoamStates: Record<string, RoamWalkerState>;
}

export interface RealtimeTickResult {
  inCombat: boolean;
  regenActive: boolean;
  campfireBoost: boolean;
  combatCooldownRemainingSec: number;
  playerDied: boolean;
  transitionedRegion: boolean;
  dirtyHud: boolean;
}

export function createRealtimeState(): RealtimeState {
  return {
    projectiles: [],
    slashArcs: [],
    skillEffects: [],
    activeSkillAnim: null,
    hazardZones: [],
    dashAfterimages: [],
    turnAccum: 0,
    regenAccum: 0,
    hpRegenAccum: 0,
    mpRegenAccum: 0,
    stmRegenAccum: 0,
    allyRegenAccum: 0,
    autoHpPotCd: 0,
    autoMpPotCd: 0,
    autoCurePotCd: 0,
    dashGhostAccum: 0,
    dashHitIds: [],
    hungerAccum: 0,
    dotAccum: 0,
    respawnAccum: 0,
    bossRespawnCheckAccum: 0,
    lastTileX: -999,
    lastTileY: -999,
    hazardCooldown: 0,
    npcRoamStates: {},
    allyTownRoamStates: {},
  };
}

/**
 * Raycasts between two world points to verify unobstructed line-of-sight.
 * Solid walls, buildings, rocks, and trees block sight & melee attacks; water/lava do not.
 */
export function hasLineOfSight(
  region: RegionState,
  x1: number,
  y1: number,
  x2: number,
  y2: number
): boolean {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const dist = Math.hypot(dx, dy);
  if (dist <= 0.35) return true;
  const steps = Math.max(2, Math.ceil(dist / 0.28));
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    const sx = x1 + dx * t;
    const sy = y1 + dy * t;
    const tx = Math.floor(sx + 0.5);
    const ty = Math.floor(sy + 0.5);
    if (tx < 0 || tx >= region.width || ty < 0 || ty >= region.height) return false;
    const tile = region.tiles[ty]?.[tx];
    if (!tile || isTileOpaqueWall(tile)) return false;
  }
  return true;
}

/**
 * Applies a monster's innate statusOnHit debuff to the player with amplified threat
 * (stronger DoT damage and 9-14s duration) so Antidotes/Bandages/Elixirs matter!
 */
function applyMobOnHitDebuff(
  mob: MonsterEntity,
  player: PlayerState,
  fx: FxSink,
  world?: WorldState
): void {
  const tpl = MONSTER_TEMPLATES[mob.templateId];
  const st = tpl?.statusOnHit;
  if (!st) return;
  const effectiveChance = Math.min(0.85, Math.max(st.chance, st.chance * 1.25));
  if (Math.random() >= effectiveChance) return;

  const ev = getActiveWorldEventDef(world?.worldEvent?.id);
  const isHardCc = st.type === 'stun' || st.type === 'freeze';
  const durSec = isHardCc
    ? Math.min(2.2, Math.max(1.4, st.turns * 0.9))
    : Math.min(15, Math.max(9.5, st.turns * 2.8));
  const power =
    st.type === 'poison' || st.type === 'burn' || st.type === 'bleed'
      ? Math.max(6, Math.round(((st.power || 4) * 1.55 + mob.level * 0.45) * ev.mobDotPowerMult))
      : st.type === 'curse' || st.type === 'armor_break'
        ? Math.min(35, Math.max(16, Math.round((st.power || 12) * 1.35)))
        : Math.max(18, st.power || 20);

  applyStatus(player.statuses, st.type, durSec, power);
  const displayPower =
    st.type === 'poison' || st.type === 'burn' || st.type === 'bleed'
      ? scaleDotPower(power)
      : power;
  const color =
    st.type === 'poison'
      ? '#4ade80'
      : st.type === 'burn'
        ? '#f97316'
        : st.type === 'bleed'
          ? '#f43f5e'
          : st.type === 'curse'
            ? '#c084fc'
            : '#38bdf8';
  fx.floatText(player.x, player.y - 0.68, formatStatusValue(st.type, displayPower), color);
}

function getMobHazardTheme(mob: MonsterEntity, preferQuake = false): {
  element: HazardElement;
  color: string;
  isMagic: boolean;
  statusApply?: RealtimeHazardZone['statusApply'];
} {
  const tid = mob.templateId;
  if (/fire|magma|cinder|molten|pyre|brimstone|obsidian_dragon|salamander|caldera/i.test(tid)) {
    return {
      element: 'fire',
      color: '#f97316',
      isMagic: true,
      statusApply: { type: 'burn', turns: 11, power: Math.max(7, Math.round(mob.level * 0.9 + 3)), chance: 0.8 },
    };
  }
  if (/frost|snow|glacial|prism|crystal/i.test(tid)) {
    return {
      element: 'ice',
      color: '#38bdf8',
      isMagic: true,
      statusApply: { type: 'slow', turns: 8.5, power: 35, chance: 0.8 },
    };
  }
  if (/swamp|mire|spore|spider|scorpion|myconid|bog|canopy|dread/i.test(tid)) {
    return {
      element: 'poison',
      color: '#4ade80',
      isMagic: true,
      statusApply: { type: 'poison', turns: 13, power: Math.max(7, Math.round(mob.level * 0.85 + 3)), chance: 0.85 },
    };
  }
  if (/storm|thunder|tempest/i.test(tid)) {
    return { element: 'lightning', color: '#facc15', isMagic: true };
  }
  if (/lich|wraith|void|umbral|vampire|necromancer|abyssal|cursed|shadow/i.test(tid)) {
    return { element: 'dark', color: '#c084fc', isMagic: true };
  }
  if (preferQuake || (mob.mag <= 0 && mob.ai !== 'caster')) {
    return {
      element: 'quake',
      color: '#f97316',
      isMagic: false,
      statusApply: { type: 'slow', turns: 7.5, power: 35, chance: 0.72 },
    };
  }
  return { element: 'dark', color: '#f43f5e', isMagic: true };
}

function normalizeAngleDelta(a: number): number {
  let d = a;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

function isPointInHazardZone(px: number, py: number, z: RealtimeHazardZone): boolean {
  const dx = px - z.x;
  const dy = py - z.y;
  const dist = Math.hypot(dx, dy);
  if (z.shape === 'circle') {
    return dist <= z.range + 0.25;
  }
  if (z.shape === 'fan') {
    if (dist > z.range + 0.25) return false;
    if (dist <= 0.65) return true;
    const spreadRad = ((z.spreadDeg || 60) * Math.PI) / 180;
    const delta = Math.abs(normalizeAngleDelta(Math.atan2(dy, dx) - z.angle));
    return delta <= spreadRad / 2 + 0.06;
  }
  // 'lane'
  const cos = Math.cos(z.angle);
  const sin = Math.sin(z.angle);
  const along = dx * cos + dy * sin;
  const perp = Math.abs(-dx * sin + dy * cos);
  const halfW = z.laneWidth || 1.15;
  return along >= -0.35 && along <= z.range + 0.3 && perp <= halfW + 0.25;
}

export function isPlayerNearCampfireOrTown(player: PlayerState, region: RegionState): boolean {
  if (region.isSafeZone) return true;
  return region.torches.some(
    (t) => t.kind === 'campfire' && Math.hypot(t.x - player.x, t.y - player.y) <= 3.2
  );
}

export function getPlayerRegenState(player: PlayerState, region: RegionState, now = Date.now()) {
  const lastCombat = player.lastCombatAt || 0;
  const elapsed = now - lastCombat;
  const inCombat = lastCombat > 0 && elapsed < OUT_OF_COMBAT_REGEN_DELAY_MS;
  const remainingSec = inCombat ? Math.max(0, (OUT_OF_COMBAT_REGEN_DELAY_MS - elapsed) / 1000) : 0;
  const nearCampfire = isPlayerNearCampfireOrTown(player, region);
  return {
    inCombat,
    regenActive: !inCombat,
    campfireBoost: !inCombat && nearCampfire,
    nearCampfire,
    remainingSec,
  };
}

function isPointWalkable(region: RegionState, cx: number, cy: number, radius = 0.27): boolean {
  const checks = [
    [cx - radius, cy - radius],
    [cx + radius, cy - radius],
    [cx - radius, cy + radius],
    [cx + radius, cy + radius],
  ];
  for (const [x, y] of checks) {
    const tx = Math.floor(x + 0.5);
    const ty = Math.floor(y + 0.5);
    if (tx < 0 || tx >= region.width || ty < 0 || ty >= region.height) return false;
    if (!isTileWalkable(region.tiles[ty][tx])) return false;
  }
  return true;
}

function trySlideMove(
  region: RegionState,
  x: number,
  y: number,
  dx: number,
  dy: number,
  radius = 0.27
): { x: number; y: number; moved: boolean } {
  let nx = x;
  let ny = y;
  let moved = false;

  if (dx !== 0) {
    if (isPointWalkable(region, nx + dx, ny, radius)) {
      nx += dx;
      moved = true;
    }
  }
  if (dy !== 0) {
    if (isPointWalkable(region, nx, ny + dy, radius)) {
      ny += dy;
      moved = true;
    }
  }

  return {
    x: Math.max(0, Math.min(region.width - 1, nx)),
    y: Math.max(0, Math.min(region.height - 1, ny)),
    moved,
  };
}

/**
 * Applies damage to a monster while properly absorbing:
 * 1) Active Skill Shield (`skillShield` — NEVER regenerates)
 * 2) Innate Base Shield (`shield` — Boss/Mini-Boss regenerates 5% of maxShield)
 * 3) HP
 */
export function applyDamageToMonster(
  player: PlayerState,
  world: WorldState,
  region: RegionState,
  mob: MonsterEntity,
  rawDamage: number,
  isCrit: boolean,
  damageType: string,
  fx?: FxSink,
  knockX = 0,
  knockY = 0,
  allowLifeSteal = true
): { totalDealt: number; killed: boolean; dodged: boolean } {
  // Fair Enemy Dodge Check using centralized balance rule (5% base, 0% when Stunned/Frozen or attacker Stealthed)
  const isHardCC = hasStatus(mob.statuses, 'stun') || hasStatus(mob.statuses, 'freeze');
  const attackerStealthed = hasStatus(player.statuses, 'stealth');
  const mobDodgePct = mob.isTrainingDummy ? 0 : calcEnemyDodgeChance(isHardCC, attackerStealthed);
  if (damageType === 'physical' && !isCrit && mobDodgePct > 0 && Math.random() * 100 < mobDodgePct) {
    fx?.floatText(mob.x, mob.y - 0.35, 'DODGE', '#cbd5e1');
    return { totalDealt: 0, killed: false, dodged: true };
  }

  // World Event offense & monster defense modifiers
  const worldEv = getActiveWorldEventDef(world.worldEvent?.id);

  // Balanced Hybrid % + Light Flat DEF mitigation (prevents high-DEF bosses from crushing fast physical hits/sub-weapons to 1 DMG)
  const sunderSt = mob.statuses.find((s) => s.type === 'armor_break');
  const defBuff = mob.statuses.find((s) => s.type === 'buff_def');
  let effDef = Math.round(mob.def * worldEv.mobDefMult);
  if (sunderSt) {
    effDef = Math.round(effDef * Math.max(0.45, 1 - (sunderSt.power || 20) / 100));
  }
  if (defBuff) effDef = Math.round(effDef * (1 + defBuff.power / 100));

  const isPhys = damageType === 'physical';
  let eventScaledRaw = rawDamage * worldEv.playerDmgMult;
  if (!isPhys && worldEv.playerMagicDmgMult !== 1) {
    eventScaledRaw *= worldEv.playerMagicDmgMult;
  }
  if (isCrit && worldEv.playerCritDmgDelta > 0) {
    eventScaledRaw *= 1 + worldEv.playerCritDmgDelta / 100;
  }
  eventScaledRaw = Math.max(1, Math.round(eventScaledRaw));

  const scaledDef = isPhys ? effDef : effDef * 0.72;
  const defPctRed = scaledDef / (scaledDef + 140);
  const flatCut = isPhys ? effDef * 0.14 : effDef * 0.08;
  const minFloor = Math.max(1, Math.round(eventScaledRaw * (isPhys ? 0.14 : 0.18)));
  let dmg = Math.max(minFloor, Math.round(eventScaledRaw * (1 - defPctRed) - flatCut));

  // Holy bonus vs Undead (+35%, matching Radiant Smite & holy skills) + Solar Radiance undead bonus
  if (damageType === 'holy' && mob.isUndead) {
    dmg = Math.round(dmg * 1.35);
  }
  if (mob.isUndead && worldEv.playerUndeadDmgMult !== 1) {
    dmg = Math.round(dmg * worldEv.playerUndeadDmgMult);
  }

  // Wake passive or idle mobs immediately on taking damage (Training Dummy stays rooted)
  if (!mob.isTrainingDummy) {
    mob.alerted = true;
  }
  mob.hitFlash = 1.0;

  let remaining = dmg;
  let absorbedByShield = 0;

  // 1) Absorb with Skill Shield first (cannot regenerate)
  if ((mob.skillShield || 0) > 0 && remaining > 0) {
    const abs = Math.min(mob.skillShield!, remaining);
    mob.skillShield! -= abs;
    remaining -= abs;
    absorbedByShield += abs;
  }

  // 2) Absorb with Innate Base Shield second
  if ((mob.shield || 0) > 0 && remaining > 0) {
    const abs = Math.min(mob.shield!, remaining);
    mob.shield! -= abs;
    remaining -= abs;
    absorbedByShield += abs;
  }

  // 3) Remaining damage hits HP (Training Dummy tracks live DPS and refills HP before dying)
  if (remaining > 0) {
    if (mob.isTrainingDummy) {
      const nowMs = Date.now();
      if (!mob.dummyLastHitAt || nowMs - mob.dummyLastHitAt > 4500) {
        mob.dummyTotalDmg = 0;
        mob.dummyHitCount = 0;
        mob.dummyFirstHitAt = nowMs;
      }
      mob.dummyTotalDmg = (mob.dummyTotalDmg || 0) + remaining;
      mob.dummyHitCount = (mob.dummyHitCount || 0) + 1;
      mob.dummyLastHitAt = nowMs;
      mob.hp = Math.max(1, mob.hp - remaining);
      if (mob.hp < mob.maxHp * 0.25) {
        mob.hp = mob.maxHp;
      }
    } else {
      mob.hp = Math.max(0, mob.hp - remaining);
    }
  }

  // Passive Life Steal (e.g. Berserker / Necromancer selectable passives)
  if (allowLifeSteal && !mob.isTrainingDummy && dmg > 0 && player.hp > 0 && player.hp < player.maxHp) {
    const passives = getEquippedPassiveBonuses(player);
    if (passives.lifeStealPct > 0) {
      const leech = Math.max(1, Math.round((dmg * passives.lifeStealPct) / 100));
      player.hp = Math.min(player.maxHp, player.hp + leech);
      fx?.floatText(player.x, player.y - 0.55, `+${leech} HP`, '#4ade80');
    }
  }

  // Subtle knockback (disabled on bosses & Training Dummy)
  if ((knockX !== 0 || knockY !== 0) && mob.tier !== 'boss' && !mob.isTrainingDummy) {
    const kb = trySlideMove(region, mob.x, mob.y, knockX * 0.25, knockY * 0.25, 0.26);
    mob.x = kb.x;
    mob.y = kb.y;
  }

  if (absorbedByShield > 0 && remaining === 0) {
    fx?.floatText(mob.x, mob.y - 0.35, `-${absorbedByShield} SH`, '#38bdf8', isCrit);
  } else if (absorbedByShield > 0 && remaining > 0) {
    fx?.floatText(mob.x, mob.y - 0.45, `-${remaining} (${absorbedByShield} SH)`, isCrit ? '#facc15' : '#f87171', isCrit);
  } else {
    fx?.floatText(
      mob.x,
      mob.y - 0.35,
      isCrit ? `CRIT ${remaining}!` : `-${remaining}`,
      isCrit ? '#facc15' : damageType === 'physical' ? '#f87171' : '#a78bfa',
      isCrit
    );
  }

  if (!mob.isTrainingDummy && mob.hp <= 0) {
    audio.crit();
    const deathRes = handleMonsterDeath(player, world, region, mob, fx);
    fx?.onPartyCombatAssist?.({
      templateId: mob.templateId,
      mobName: mob.name,
      x: mob.x,
      y: mob.y,
      damage: dmg,
      killed: true,
      baseExp: deathRes.exp,
      jobExp: deathRes.jobExp,
      gold: deathRes.gold,
    });
    return { totalDealt: dmg, killed: true, dodged: false };
  }

  if (!mob.isTrainingDummy && dmg > 0) {
    fx?.onPartyCombatAssist?.({
      templateId: mob.templateId,
      mobName: mob.name,
      x: mob.x,
      y: mob.y,
      damage: dmg,
      killed: false,
      baseExp: 0,
      jobExp: 0,
      gold: 0,
    });
  }

  return { totalDealt: dmg, killed: false, dodged: false };
}

function applyDamageToPlayer(
  player: PlayerState,
  world: WorldState,
  region: RegionState,
  rawDamage: number,
  attackerName: string,
  isMagic: boolean,
  fx?: FxSink,
  canDodge = true
): boolean {
  // Brief invulnerability frames during an active Dash!
  if ((player.dashTimer || 0) > 0) {
    fx?.floatText(player.x, player.y - 0.5, 'DASH!', '#7dd3fc');
    return false;
  }
  const derived = getDerivedStats(player);
  player.lastCombatAt = Date.now();

  const worldEv = getActiveWorldEventDef(world.worldEvent?.id);

  // Dodge check (capped at 35%, +event delta up to 38%; boss/mini-boss telegraphed area skills bypass RNG dodge)
  const dodgeChance = Math.max(
    0,
    Math.min(0.38, (derived.dodgeChance + worldEv.playerDodgeDelta) / 100)
  );
  if (canDodge && !isMagic && Math.random() < dodgeChance) {
    fx?.floatText(player.x, player.y - 0.45, 'DODGE!', '#38bdf8');
    return false;
  }

  // Passive Block System (Sub-Weapon Block Rate reduces incoming damage by 45% on Block!)
  let blockMult = 1.0;
  const blockChance = Math.min(0.75, (derived.subWeaponGuardRate || 0) / 100);
  if (blockChance > 0 && Math.random() < blockChance) {
    audio.guardClang();
    fx?.floatText(player.x, player.y - 0.5, 'BLOCK! (-45%)', '#60a5fa', true);
    blockMult = 0.55; // Blocks 45% of incoming damage
  }

  const scaledIncoming = Math.max(1, Math.round(rawDamage * worldEv.mobDmgMult * worldEv.playerTakenDmgMult));
  const defFactor = isMagic ? 0.42 : 0.68;
  let dmg = Math.max(1, Math.round((scaledIncoming - derived.def * defFactor) * blockMult));

  // Player Shield status absorption
  const shieldSt = player.statuses.find((s) => s.type === 'shield');
  if (shieldSt && shieldSt.power > 0) {
    const abs = Math.min(shieldSt.power, dmg);
    shieldSt.power -= abs;
    dmg -= abs;
    if (shieldSt.power <= 0) {
      player.statuses = player.statuses.filter((s) => s !== shieldSt);
    }
    if (dmg <= 0) {
      fx?.floatText(player.x, player.y - 0.4, `Blocked ${abs}`, '#60a5fa');
      return false;
    }
  }

  player.hp = Math.max(0, player.hp - dmg);
  player.hitFlash = 1.0;
  audio.hit();
  fx?.shake(3.5);
  fx?.floatText(player.x, player.y - 0.4, `-${dmg}`, '#fb7185');

  if (player.hp <= 0) {
    if (tryHaltGuildTrialBeforeDeath(player, world, region, fx)) {
      return false;
    }
    pushLog(world, `You were defeated by ${attackerName}!`, 'combat');
    return true;
  }
  return false;
}

/**
 * Safe Guild Trial protection shared across direct hits AND DoT ticks (poison/burn/bleed).
 * Halts the duel before fatal injury and restores 50% vitals cleanly.
 */
function tryHaltGuildTrialBeforeDeath(
  player: PlayerState,
  world: WorldState,
  region: RegionState,
  fx?: FxSink
): boolean {
  const trialMob = region.monsters.find((m) => m.guildTrial);
  if (!trialMob) return false;
  region.monsters = region.monsters.filter((m) => !m.guildTrial);
  player.hp = Math.max(1, Math.round(player.maxHp * 0.5));
  player.mp = Math.max(1, Math.round(player.maxMp * 0.5));
  player.stamina = Math.max(1, Math.round(player.maxStamina * 0.5));
  player.statuses = player.statuses.filter(
    (s) => s.type !== 'poison' && s.type !== 'burn' && s.type !== 'bleed'
  );
  pushLog(
    world,
    `Guild Trial halted by Commander Eldrin before fatal injury. Regroup and challenge ${trialMob.guildTrial!.examinerName} again!`,
    'system'
  );
  fx?.floatText(player.x, player.y - 0.6, 'Trial Halted!', '#fbbf24', true);
  return true;
}

/**
 * Applies real-time enemy damage to an active Party Ally / Mercenary / Summon.
 * Mercenaries enter a temporary 15s KO recovery state instead of being permanently deleted.
 */
function applyDamageToAlly(
  ally: AllyEntity,
  rawDamage: number,
  isMagic: boolean,
  fx?: FxSink
): boolean {
  if (ally.hp <= 0) return false;
  const defBuff = ally.statuses.find((s) => s.type === 'buff_def');
  const effDef = defBuff ? Math.round(ally.def * (1 + defBuff.power / 100)) : ally.def;
  const tankBonus = ally.jobId === 'knight' ? 0.78 : 1.0;
  const defRed = effDef / (effDef + (isMagic ? 125 : 90));
  let dmg = Math.max(1, Math.round(rawDamage * (1 - defRed) * tankBonus));

  const shieldSt = ally.statuses.find((s) => s.type === 'shield');
  if (shieldSt && shieldSt.power > 0) {
    const abs = Math.min(shieldSt.power, dmg);
    shieldSt.power -= abs;
    dmg -= abs;
    if (shieldSt.power <= 0) {
      ally.statuses = ally.statuses.filter((s) => s !== shieldSt);
    }
    if (dmg <= 0) {
      fx?.floatText(ally.x, ally.y - 0.4, `Blocked ${abs}`, '#60a5fa');
      return false;
    }
  }

  ally.hp = Math.max(0, ally.hp - dmg);
  ally.hitFlash = 1.0;
  fx?.floatText(ally.x, ally.y - 0.4, `-${dmg}`, '#fda4af');
  if (ally.hp <= 0) {
    if (ally.kind === 'skeleton') {
      ally.turnsRemaining = 0;
      fx?.floatText(ally.x, ally.y - 0.65, 'SHATTERED!', '#94a3b8');
    } else {
      ally.reviveTimer = 15.0;
      fx?.floatText(ally.x, ally.y - 0.65, 'DOWNED (15s)', '#fb7185', true);
    }
    return true;
  }
  return false;
}

function triggerSubWeaponFollowUp(
  player: PlayerState,
  world: WorldState,
  region: RegionState,
  mob: MonsterEntity,
  mainDamage: number,
  damageType: 'physical' | 'magic',
  dx: number,
  dy: number,
  fx: FxSink,
  rtState?: RealtimeState
) {
  const derived = getDerivedStats(player);
  const chance = (derived.subWeaponFollowUpChance || 0) / 100;
  const rawMult = derived.subWeaponFollowUpMult || 0;
  if (chance <= 0 || rawMult <= 0 || mob.hp <= 0) return;
  if (Math.random() >= chance) return;

  const mult = Math.min(0.5, Math.max(0.35, rawMult));
  const special = derived.subWeaponSpecial;
  const isCritFollow = special === 'crit_focus' && Math.random() < Math.min(0.85, (derived.critChance + 20) / 100);
  const subDmg = Math.max(
    2,
    Math.round(mainDamage * mult * (isCritFollow ? (derived.critDamagePct || 125) / 100 : 1.0))
  );
  const res = applyDamageToMonster(player, world, region, mob, subDmg, isCritFollow, damageType, fx, dx * 0.35, dy * 0.35);
  if (res.dodged) return;

  const procColor =
    special === 'bleed'
      ? '#f43f5e'
      : special === 'poison_coat'
      ? '#4ade80'
      : special === 'armor_shred'
      ? '#f97316'
      : special === 'curse'
      ? '#c084fc'
      : special === 'mp_spark'
      ? '#38bdf8'
      : special === 'bonus_heal'
      ? '#fde047'
      : special === 'gold_luck'
      ? '#facc15'
      : special === 'crit_focus'
      ? '#fbbf24'
      : '#93c5fd';

  if (rtState) {
    rtState.slashArcs.push({
      id: `subfu_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      x: mob.x,
      y: mob.y,
      angle: Math.atan2(dy, dx),
      radius: 0.72,
      color: procColor,
      createdAt: performance.now(),
      durationMs: 155,
      spreadRad: Math.PI * 0.25,
      lineWidth: 3.2,
    });
  } else {
    fx.vfx(mob.x, mob.y, 'slash', procColor, 0.52);
  }

  // Apply boosted Sub-Weapon tactical special procs!
  if (special === 'bleed' && !res.killed) {
    applyStatus(mob.statuses, 'bleed', 6, Math.max(4, Math.round(subDmg * 0.35)));
  } else if (special === 'poison_coat' && !res.killed) {
    applyStatus(mob.statuses, 'poison', 8, Math.max(4, Math.round(subDmg * 0.32)));
    fx.vfx(mob.x, mob.y, 'poison', '#4ade80', 0.58);
  } else if (special === 'armor_shred' && !res.killed) {
    applyStatus(mob.statuses, 'armor_break', 8, 20);
    fx.vfx(mob.x, mob.y, 'fire', '#f97316', 0.55);
  } else if (special === 'curse' && !res.killed) {
    applyStatus(mob.statuses, 'curse', 8, 18);
    fx.vfx(mob.x, mob.y, 'dark', '#c084fc', 0.58);
  } else if (special === 'counter_bash' && !res.killed && Math.random() < 0.35) {
    applyStatus(mob.statuses, 'stun', 2.2, 1);
    fx.floatText(mob.x, mob.y - 0.65, 'BASH!', '#fbbf24');
  } else if (special === 'mp_spark') {
    const mpGain = Math.max(4, Math.round(player.maxMp * 0.06));
    player.mp = Math.min(player.maxMp, player.mp + mpGain);
    fx.vfx(player.x, player.y, 'heal', '#38bdf8', 0.65);
    fx.floatText(player.x, player.y - 0.6, `+${mpGain} MP`, '#38bdf8');
  } else if (special === 'bonus_heal') {
    const hpGain = Math.max(5, Math.round(player.maxHp * 0.05));
    player.hp = Math.min(player.maxHp, player.hp + hpGain);
    fx.vfx(player.x, player.y, 'heal', '#4ade80', 0.65);
    fx.floatText(player.x, player.y - 0.6, `+${hpGain} HP`, '#4ade80');
  } else if (special === 'gold_luck') {
    const bonusGold = Math.max(3, Math.round(mob.level * 2.5));
    player.gold += bonusGold;
    fx.vfx(mob.x, mob.y, 'heal', '#facc15', 0.52);
    fx.floatText(mob.x, mob.y - 0.65, `+${bonusGold}G`, '#facc15');
  }
}

export function performRealtimeBasicAttack(
  player: PlayerState,
  world: WorldState,
  aimX: number,
  aimY: number,
  fx: FxSink,
  rtState: RealtimeState
): boolean {
  if ((player.attackCd || 0) > 0) return false;
  if (hasStatus(player.statuses, 'stun') || hasStatus(player.statuses, 'freeze')) {
    fx.floatText(player.x, player.y - 0.4, 'Stunned!', '#94a3b8');
    return false;
  }

  const region = world.regions[player.regionId];
  const derived = getDerivedStats(player);
  const weaponInst = player.equipment.weapon;
  const weaponTpl = weaponInst ? ITEM_TEMPLATES[weaponInst.templateId] : undefined;
  const wType = weaponTpl?.weaponType;
  const profile = getWeaponCombatProfile(wType);
  const isRanged = profile.isRanged;

  let dx = aimX - player.x;
  let dy = aimY - player.y;
  const len = Math.hypot(dx, dy);
  if (len < 0.05) {
    dx = player.facing === 'left' ? -1 : 1;
    dy = 0;
  } else {
    dx /= len;
    dy /= len;
  }
  if (dx < -0.1) player.facing = 'left';
  else if (dx > 0.1) player.facing = 'right';

  const angle = Math.atan2(dy, dx);
  // Per-weapon attack cadence + exact Speed scaling: every 10 Speed reduces attack cooldown by 0.05s!
  const spdReduction = calcSpeedAttackReductionSec(derived.speed);
  const heavySlowMult = 1 + (derived.attackSpeedPenaltyPct || 0) / 100;
  const atkCooldown = Math.max(0.18, profile.baseCooldownSec - spdReduction) * heavySlowMult;
  player.attackCd = atkCooldown;
  if (!region.isSafeZone) {
    player.lastCombatAt = Date.now();
  }

  const stealthCrit = hasStatus(player.statuses, 'stealth');
  if (stealthCrit) {
    player.statuses = player.statuses.filter((s) => s.type !== 'stealth');
  }
  const worldEv = getActiveWorldEventDef(world.worldEvent?.id);
  const critChance = stealthCrit ? 1.0 : Math.max(0.01, Math.min(0.95, (derived.critChance + worldEv.playerCritRateDelta) / 100));
  const isCrit = Math.random() < critChance;
  const critMult = (derived.critDamagePct || 125) / 100;
  const isMagicWeapon = wType === 'staff' || wType === 'wand' || wType === 'grimoire' || wType === 'scythe';
  const basePower = isMagicWeapon ? derived.mag : derived.atk;
  const damage = Math.round(basePower * (0.94 + Math.random() * 0.14) * (isCrit ? critMult : 1.0));

  if (isRanged) {
    audio.magic();
    const isPhysRanged = wType === 'bow' || wType === 'hand_crossbow';
    const projSpeed = profile.projSpeed || 13.5;
    const rangerRangeBonus =
      isPhysRanged && derived.attackRange > (weaponTpl?.range || 1) ? 0.45 : 0;
    const maxRangeTiles = profile.reach + rangerRangeBonus;
    const visualStyle: ProjectileVisualStyle =
      wType === 'bow'
        ? 'arrow'
        : wType === 'hand_crossbow'
          ? 'bolt'
          : wType === 'grimoire'
            ? 'dark_orb'
            : wType === 'lute'
              ? 'sonic_wave'
              : 'orb';
    const color =
      wType === 'bow'
        ? '#bef264'
        : wType === 'hand_crossbow'
          ? '#fbbf24'
          : wType === 'grimoire'
            ? '#c084fc'
            : wType === 'lute'
              ? '#f472b6'
              : '#38bdf8';
    rtState.projectiles.push({
      id: `p_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      owner: 'player',
      x: player.x + dx * 0.45,
      y: player.y + dy * 0.45,
      vx: dx * projSpeed,
      vy: dy * projSpeed,
      damage,
      damageType: isPhysRanged ? 'physical' : 'magic',
      color,
      radius: profile.projRadius || 0.4,
      life: 0,
      maxLife: maxRangeTiles / projSpeed,
      isCrit,
      visualStyle,
      isBasicAttack: true,
    });
    gainWeaponMastery(player, world, wType, 2);
    return true;
  }

  // Melee cleave arc — distinct reach, swing width, thickness & duration per weapon type
  audio.slash();
  const reach = profile.reach;
  const spreadRad = ((profile.arcDeg * Math.PI) / 180) / 2;
  rtState.slashArcs.push({
    id: `arc_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    x: player.x,
    y: player.y,
    angle,
    radius: reach * 0.9,
    color: isCrit ? '#facc15' : isMagicWeapon ? '#c084fc' : '#f8fafc',
    createdAt: performance.now(),
    durationMs: profile.slashDurationMs,
    spreadRad,
    lineWidth: profile.slashThickness,
  });

  let hitAny = false;
  const targets = [...region.monsters];
  const dmgKind: 'physical' | 'magic' = isMagicWeapon ? 'magic' : 'physical';
  for (const mob of targets) {
    const mdx = mob.x - player.x;
    const mdy = mob.y - player.y;
    const dist = Math.hypot(mdx, mdy);
    if (dist > reach + (mob.tier === 'boss' ? 0.35 : 0.14)) continue;
    if (!hasLineOfSight(region, player.x, player.y, mob.x, mob.y)) continue;
    const mobAngle = Math.atan2(mdy, mdx);
    let diff = Math.abs(mobAngle - angle);
    if (diff > Math.PI) diff = Math.PI * 2 - diff;
    if (dist <= 0.62 || diff <= spreadRad + 0.1) {
      hitAny = true;
      const res = applyDamageToMonster(player, world, region, mob, damage, isCrit, dmgKind, fx, dx, dy);
      if (!res.killed && !res.dodged) {
        triggerSubWeaponFollowUp(player, world, region, mob, damage, dmgKind, dx, dy, fx, rtState);
      }
    }
  }

  if (hitAny) {
    fx.shake(isCrit ? 3.5 : 1.8);
    gainWeaponMastery(player, world, wType, 4);
  }
  return true;
}

export interface SubWeaponActiveSkillInfo {
  available: boolean;
  name: string;
  cooldownSec: number;
  desc: string;
  color: string;
  special?: string;
  subType?: string;
}

export function getSubWeaponActiveSkillInfo(player: PlayerState): SubWeaponActiveSkillInfo {
  const offhand = player.equipment.subWeapon;
  const tpl = offhand ? ITEM_TEMPLATES[offhand.templateId] : undefined;
  if (!tpl || !tpl.subWeaponKind) {
    return {
      available: false,
      name: 'No Sub-Weapon',
      cooldownSec: 4.0,
      desc: 'Equip a 1H weapon + Sub-Weapon to unlock Right-Click Active Skill.',
      color: '#64748b',
    };
  }
  const sp = tpl.followUpSpecial || 'none';
  const st = tpl.subWeaponKind;
  if (st === 'heavy_shield') {
    return {
      available: true,
      name: 'Aegis Bash',
      cooldownSec: 5.0,
      desc: 'Short-range shield bash (38% ATK) that stuns foes and grants a Shield barrier.',
      color: '#60a5fa',
      special: sp,
      subType: st,
    };
  }
  switch (sp) {
    case 'counter_bash':
      return {
        available: true,
        name: tpl.id.includes('tessen') ? 'Tessen Gale Parry' : 'Iron Riposte',
        cooldownSec: 4.5,
        desc: 'Compact guard strike (40% ATK) that stuns foes and grants Shield + 15% DEF.',
        color: '#38bdf8',
        special: sp,
        subType: st,
      };
    case 'bleed':
      return {
        available: true,
        name: tpl.id.includes('wakizashi') ? 'Wakizashi Cross-Cut' : 'Crimson Slash',
        cooldownSec: 3.8,
        desc: 'Tight offhand cross-slash (48% ATK) with bonus crit chance that inflicts Bleed.',
        color: '#f43f5e',
        special: sp,
        subType: st,
      };
    case 'crit_focus':
      return {
        available: true,
        name: tpl.id.includes('tanto') ? 'Phantom Tanto' : 'Vital Throw',
        cooldownSec: 3.5,
        desc: 'Hurls twin piercing high-crit blades (40% ATK each) in a tight line.',
        color: '#fbbf24',
        special: sp,
        subType: st,
      };
    case 'poison_coat':
      return {
        available: true,
        name: 'Venom Fan',
        cooldownSec: 3.8,
        desc: 'Throws 3 poisoned daggers (36% ATK each) in a compact fan, inflicting Poison.',
        color: '#4ade80',
        special: sp,
        subType: st,
      };
    case 'armor_shred':
      return {
        available: true,
        name: 'Sunder Break',
        cooldownSec: 4.0,
        desc: 'Close offhand strike (50% ATK) that shreds enemy DEF and Boss Shields.',
        color: '#f97316',
        special: sp,
        subType: st,
      };
    case 'mp_spark':
      return {
        available: true,
        name: 'Arcane Surge',
        cooldownSec: 4.2,
        desc: 'Fires a piercing arcane bolt (48% MAG) and immediately restores 10% Max MP.',
        color: '#38bdf8',
        special: sp,
        subType: st,
      };
    case 'bonus_heal':
      return {
        available: true,
        name: 'Sanctified Nova',
        cooldownSec: 4.8,
        desc: 'Compact radiant pulse (40% MAG) that heals you & allies for 12% Max HP.',
        color: '#fde047',
        special: sp,
        subType: st,
      };
    case 'curse':
      return {
        available: true,
        name: 'Hex Grasp',
        cooldownSec: 4.2,
        desc: 'Launches a cursed orb (45% MAG) with compact Curse and Slow splash.',
        color: '#c084fc',
        special: sp,
        subType: st,
      };
    case 'gold_luck':
      return {
        available: true,
        name: 'Gilded Volley',
        cooldownSec: 3.8,
        desc: 'Fires 3 lucky coins (35% ATK each) in a tight spread and pilfers bonus Gold.',
        color: '#facc15',
        special: sp,
        subType: st,
      };
    default:
      return {
        available: true,
        name: 'Offhand Strike',
        cooldownSec: 4.0,
        desc: 'Compact offhand strike dealing 42% ATK bonus damage.',
        color: '#94a3b8',
        special: sp,
        subType: st,
      };
  }
}

export function performRealtimeSubWeaponSkill(
  player: PlayerState,
  world: WorldState,
  aimX: number,
  aimY: number,
  fx: FxSink,
  rtState: RealtimeState
): boolean {
  if (hasStatus(player.statuses, 'stun') || hasStatus(player.statuses, 'freeze')) {
    fx.floatText(player.x, player.y - 0.5, hasStatus(player.statuses, 'freeze') ? 'Frozen!' : 'Stunned!', '#94a3b8');
    return false;
  }
  const info = getSubWeaponActiveSkillInfo(player);
  if (!info.available) {
    fx.floatText(player.x, player.y - 0.65, 'Equip 1H + Sub-Weapon!', '#94a3b8');
    return false;
  }
  if ((player.subWeaponCd || 0) > 0.02) {
    return false;
  }

  const region = world.regions[player.regionId];
  const derived = getDerivedStats(player);
  const cd = info.cooldownSec;
  player.subWeaponCd = cd;
  player.subWeaponMaxCd = cd;
  player.lastCombatAt = Date.now();

  let dx = aimX - player.x;
  let dy = aimY - player.y;
  const len = Math.hypot(dx, dy);
  if (len < 0.05) {
    dx = player.facing === 'left' ? -1 : 1;
    dy = 0;
  } else {
    dx /= len;
    dy /= len;
  }
  if (Math.abs(dx) > 0.05) {
    player.facing = dx >= 0 ? 'right' : 'left';
  }
  const angle = Math.atan2(dy, dx);
  const isMagic = info.special === 'mp_spark' || info.special === 'bonus_heal' || info.special === 'curse';
  const basePower = isMagic ? derived.mag : derived.atk;

  // 1) Ranged projectile sub-weapon skills (35%-48% of normal attack, compact offhand spread & range)
  if (
    info.special === 'crit_focus' ||
    info.special === 'poison_coat' ||
    info.special === 'mp_spark' ||
    info.special === 'curse' ||
    info.special === 'gold_luck'
  ) {
    audio.magic();
    const count = info.special === 'poison_coat' || info.special === 'gold_luck' ? 3 : info.special === 'crit_focus' ? 2 : 1;
    const spreadDeg = count === 3 ? 14 : count === 2 ? 7 : 0;
    const mult =
      info.special === 'mp_spark'
        ? 0.48
        : info.special === 'curse'
        ? 0.45
        : info.special === 'crit_focus'
        ? 0.40
        : info.special === 'poison_coat'
        ? 0.36
        : 0.35;
    const critBonus = info.special === 'crit_focus' ? 25 : 6;
    const critMult = (derived.critDamagePct || 125) / 100;
    const projSpeed = info.special === 'crit_focus' ? 15.6 : 13.8;
    const projMaxLife = info.special === 'mp_spark' || info.special === 'curse' ? 0.38 : 0.34;

    // Immediate visible muzzle/throw glint arc at caster so every ranged sub-weapon cast pops clearly!
    rtState.slashArcs.push({
      id: `subcast_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      x: player.x,
      y: player.y,
      angle,
      spreadRad: Math.PI * 0.22,
      radius: 0.82,
      color: info.color,
      createdAt: performance.now(),
      durationMs: 175,
      lineWidth: 3.5,
    });
    fx.vfx(player.x + dx * 0.38, player.y + dy * 0.38, info.special === 'poison_coat' ? 'poison' : info.special === 'curse' ? 'dark' : 'slash', info.color, 0.52);

    for (let i = 0; i < count; i++) {
      const offsetDeg = count === 1 ? 0 : -spreadDeg / 2 + (spreadDeg / (count - 1)) * i;
      const a = angle + (offsetDeg * Math.PI) / 180;
      const isCrit = Math.random() * 100 < derived.critChance + critBonus;
      const dmg = Math.max(3, Math.round(basePower * mult * (isCrit ? critMult : 1)));
      rtState.projectiles.push({
        id: `sub_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        owner: 'player',
        x: player.x + Math.cos(a) * 0.38,
        y: player.y + Math.sin(a) * 0.38,
        vx: Math.cos(a) * projSpeed,
        vy: Math.sin(a) * projSpeed,
        radius: 0.28,
        damage: dmg,
        isCrit,
        damageType: isMagic ? (info.special === 'curse' ? 'dark' : 'magic') : 'physical',
        color: info.color,
        visualStyle:
          info.special === 'gold_luck'
            ? 'coin'
            : info.special === 'mp_spark'
            ? 'orb'
            : info.special === 'curse'
            ? 'dark_orb'
            : 'dagger',
        life: 0,
        maxLife: projMaxLife,
        pierceLeft: info.special === 'crit_focus' || info.special === 'mp_spark' ? 1 : 0,
        aoeRadius: info.special === 'curse' ? 1.15 : undefined,
        special: info.special === 'gold_luck' ? 'gold_steal' : undefined,
        statusApply:
          info.special === 'poison_coat'
            ? { type: 'poison', turns: 7, power: Math.max(5, Math.round(basePower * 0.16)), chance: 0.85 }
            : info.special === 'curse'
            ? { type: 'curse', turns: 6, power: 20, chance: 0.9 }
            : undefined,
        secondaryStatusApply:
          info.special === 'curse' ? { type: 'slow', turns: 5, power: 22, chance: 0.85 } : undefined,
      });
    }

    if (info.special === 'mp_spark') {
      const mpGain = Math.max(8, Math.round(player.maxMp * 0.1));
      player.mp = Math.min(player.maxMp, player.mp + mpGain);
      rtState.slashArcs.push({
        id: `submp_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
        x: player.x,
        y: player.y,
        angle: 0,
        radius: 0.95,
        color: '#38bdf8',
        createdAt: performance.now(),
        durationMs: 280,
        fullCircle: true,
        lineWidth: 4,
      });
      fx.vfx(player.x, player.y, 'heal', '#38bdf8', 0.9);
      fx.floatText(player.x, player.y - 0.72, `+${mpGain} MP`, '#38bdf8', true);
    } else {
      fx.floatText(player.x, player.y - 0.72, info.name, info.color);
    }
    return true;
  }

  // 2) Radiant Nova Heal Sub-Weapon (Sacred Relics / Talisman — compact 1.75-tile pulse, 40% dmg)
  if (info.special === 'bonus_heal') {
    audio.heal();
    const healAmt = Math.max(12, Math.round(player.maxHp * 0.12));
    player.hp = Math.min(player.maxHp, player.hp + healAmt);
    const novaRadius = 1.75;
    rtState.slashArcs.push({
      id: `subnova_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      x: player.x,
      y: player.y,
      angle: 0,
      radius: novaRadius,
      color: '#fde047',
      createdAt: performance.now(),
      durationMs: 320,
      fullCircle: true,
      lineWidth: 4.5,
    });
    fx.vfx(player.x, player.y, 'heal', '#fde047', 1.2);
    fx.floatText(player.x, player.y - 0.65, `+${healAmt} HP`, '#4ade80', true);
    for (const ally of player.allies || []) {
      if (ally.hp > 0) {
        const aHeal = Math.max(10, Math.round(ally.maxHp * 0.14));
        ally.hp = Math.min(ally.maxHp, ally.hp + aHeal);
        fx.vfx(ally.x, ally.y, 'heal', '#fde047', 0.75);
        fx.floatText(ally.x, ally.y - 0.5, `+${aHeal}`, '#4ade80');
      }
    }
    for (const mob of [...region.monsters]) {
      const dist = Math.hypot(mob.x - player.x, mob.y - player.y);
      if (dist <= novaRadius && hasLineOfSight(region, player.x, player.y, mob.x, mob.y)) {
        const isCrit = Math.random() * 100 < derived.critChance;
        const dmg = Math.max(3, Math.round(basePower * 0.40 * (isCrit ? (derived.critDamagePct || 125) / 100 : 1)));
        applyDamageToMonster(player, world, region, mob, dmg, isCrit, 'holy', fx);
      }
    }
    return true;
  }

  // 3) Melee / Guard / Shield / Wakizashi / Tessen Sub-Weapon Skills (38%-50% of normal attack, compact offhand cone)
  audio.slash();
  const isShieldSkill = info.subType === 'heavy_shield' || info.special === 'counter_bash';
  const reach = isShieldSkill ? 1.42 : 1.55;
  const spreadRad = isShieldSkill ? Math.PI * 0.30 : Math.PI * 0.26;
  const mult =
    info.special === 'armor_shred'
      ? 0.50
      : info.special === 'bleed'
      ? 0.48
      : info.special === 'counter_bash'
      ? 0.40
      : info.subType === 'heavy_shield'
      ? 0.38
      : 0.42;
  const isCrit = Math.random() * 100 < derived.critChance + (info.special === 'bleed' ? 16 : 6);
  const dmg = Math.max(3, Math.round(basePower * mult * (isCrit ? (derived.critDamagePct || 125) / 100 : 1)));

  rtState.slashArcs.push({
    id: `subarc_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
    x: player.x,
    y: player.y,
    angle,
    spreadRad,
    radius: reach,
    color: info.color,
    createdAt: performance.now(),
    durationMs: 220,
    lineWidth: isShieldSkill ? 4.8 : 3.8,
  });

  if (info.special === 'bleed') {
    // Crisp secondary cross-cut glint for Wakizashi / Crimson Slash
    rtState.slashArcs.push({
      id: `subarc2_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      x: player.x + dx * 0.28,
      y: player.y + dy * 0.28,
      angle: angle + 0.18,
      spreadRad: Math.PI * 0.2,
      radius: reach * 0.82,
      color: '#fda4af',
      createdAt: performance.now(),
      durationMs: 185,
      lineWidth: 3.0,
    });
  } else if (info.special === 'armor_shred') {
    fx.vfx(player.x + dx * 0.72, player.y + dy * 0.72, 'fire', '#f97316', 0.78);
  }

  if (isShieldSkill) {
    const shieldAmt = Math.max(12, Math.round(player.maxHp * (info.subType === 'heavy_shield' ? 0.13 : 0.09)));
    applyStatus(player.statuses, 'shield', info.subType === 'heavy_shield' ? 4.5 : 3.5, shieldAmt);
    if (info.special === 'counter_bash') {
      applyStatus(player.statuses, 'buff_def', 4.5, 15);
    }
    // Crisp defensive activation ring around player so shield & DEF buff trigger is unmistakably visible!
    rtState.slashArcs.push({
      id: `subguard_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      x: player.x,
      y: player.y,
      angle: 0,
      radius: 0.92,
      color: info.color,
      createdAt: performance.now(),
      durationMs: 270,
      fullCircle: true,
      lineWidth: 4,
    });
    fx.vfx(player.x, player.y, 'heal', info.color, 0.85);
    fx.floatText(
      player.x,
      player.y - 0.72,
      info.special === 'counter_bash' ? `${info.name}! (+${shieldAmt} Shield · +15% DEF)` : `${info.name}! (+${shieldAmt} Shield)`,
      info.color,
      true
    );
  } else {
    fx.floatText(player.x, player.y - 0.72, info.name, info.color);
  }

  let hitAny = false;
  for (const mob of [...region.monsters]) {
    const mdx = mob.x - player.x;
    const mdy = mob.y - player.y;
    const dist = Math.hypot(mdx, mdy);
    if (dist > reach + (mob.tier === 'boss' ? 0.28 : 0.12)) continue;
    if (!hasLineOfSight(region, player.x, player.y, mob.x, mob.y)) continue;
    const mobAngle = Math.atan2(mdy, mdx);
    let diff = Math.abs(mobAngle - angle);
    if (diff > Math.PI) diff = Math.PI * 2 - diff;
    if (dist <= 0.52 || diff <= spreadRad + 0.06) {
      hitAny = true;
      const res = applyDamageToMonster(player, world, region, mob, dmg, isCrit, 'physical', fx, dx * 1.1, dy * 1.1);
      if (!res.killed && !res.dodged) {
        if (isShieldSkill) {
          applyStatus(mob.statuses, 'stun', info.subType === 'heavy_shield' ? 2.0 : 1.7, 1);
          fx.floatText(mob.x, mob.y - 0.65, 'STUNNED!', '#fbbf24');
        } else if (info.special === 'bleed') {
          applyStatus(mob.statuses, 'bleed', 6.5, Math.max(5, Math.round(basePower * 0.16)));
          fx.floatText(mob.x, mob.y - 0.65, 'BLEED', '#f43f5e');
        } else if (info.special === 'armor_shred') {
          applyStatus(mob.statuses, 'armor_break', 8.0, 25);
          if ((mob.shield || 0) > 0) {
            const extraBreak = Math.min(mob.shield!, Math.max(6, Math.round(basePower * 0.28)));
            mob.shield = Math.max(0, mob.shield! - extraBreak);
          }
          fx.vfx(mob.x, mob.y, 'fire', '#f97316', 0.72);
          fx.floatText(mob.x, mob.y - 0.65, 'ARMOR BREAK!', '#f97316');
        }
      }
    }
  }
  if (hitAny) {
    fx.shake(isShieldSkill ? 3.2 : 2.2);
  }
  return true;
}

/**
 * Throws a throwable potion (Volatile Fire Flask, Corrosive Venom Flask, etc.)
 * as a real-time arcing projectile with 4.0s-5.0s cooldown.
 */
export function throwRealtimePotion(
  player: PlayerState,
  world: WorldState,
  templateId: string,
  aimX: number,
  aimY: number,
  fx: FxSink,
  rtState: RealtimeState
): boolean {
  if (hasStatus(player.statuses, 'stun') || hasStatus(player.statuses, 'freeze')) {
    fx.floatText(player.x, player.y - 0.5, hasStatus(player.statuses, 'freeze') ? 'Frozen!' : 'Stunned!', '#94a3b8');
    return false;
  }
  const tpl = ITEM_TEMPLATES[templateId];
  if (!tpl || !tpl.throwable) return false;
  if (countItem(player, templateId) <= 0) {
    fx.floatText(player.x, player.y - 0.55, `No ${tpl.name}!`, '#94a3b8');
    audio.error();
    return false;
  }
  if ((player.throwableCd || 0) > 0.05) {
    fx.floatText(player.x, player.y - 0.55, `Flask CD ${player.throwableCd!.toFixed(1)}s`, '#fb923c');
    audio.error();
    return false;
  }

  let dx = aimX - player.x;
  let dy = aimY - player.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 0.1) {
    dx = player.facing === 'left' ? -1 : 1;
    dy = 0;
  } else {
    dx /= dist;
    dy /= dist;
  }
  player.facing = dx >= 0 ? 'right' : 'left';

  removeItemByTemplate(player, templateId, 1);
  const cd = getThrowablePotionCooldownSec(tpl);
  player.throwableCd = cd;
  player.throwableMaxCd = cd;
  player.lastCombatAt = Date.now();

  const alchMult = hasPassive(player, 'alchemist') ? 1.35 : 1.0;
  const derived = getDerivedStats(player);
  const dmg = Math.round((tpl.throwable.damage + derived.int * 0.65) * alchMult);
  const color = tpl.throwable.damageType === 'fire' ? '#f97316' : '#4ade80';
  const speed = 13.5;
  const travelDist = Math.max(1.2, Math.min(tpl.throwable.range + 1.5, dist > 0.25 ? dist : tpl.throwable.range));

  rtState.projectiles.push({
    id: `flask_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
    owner: 'player',
    x: player.x + dx * 0.35,
    y: player.y + dy * 0.35,
    vx: dx * speed,
    vy: dy * speed,
    damage: dmg,
    damageType: tpl.throwable.damageType,
    color,
    radius: 0.44,
    aoeRadius: Math.max(1.65, tpl.throwable.aoeRadius + 0.85),
    life: 0,
    maxLife: travelDist / speed,
    visualStyle: 'flask',
    statusApply: {
      type: tpl.throwable.status,
      turns: 9,
      power: Math.max(9, Math.round(dmg * 0.25)),
      chance: 0.95,
    },
    sourceName: tpl.name,
  });

  audio.magic();
  fx.floatText(player.x, player.y - 0.62, tpl.name, color);
  pushLog(world, `Threw ${tpl.name}!`, 'combat');
  return true;
}

function getOffensiveSubWeaponDashVisual(player: PlayerState): {
  isOffensive: boolean;
  color: string;
  special: string;
  label: string;
  isMagic: boolean;
} {
  const offhand = player.equipment.subWeapon;
  const tpl = offhand ? ITEM_TEMPLATES[offhand.templateId] : undefined;
  if (!tpl || tpl.subWeaponKind !== 'offensive') {
    return { isOffensive: false, color: '#38bdf8', special: 'none', label: '', isMagic: false };
  }
  const sp = tpl.followUpSpecial || 'none';
  switch (sp) {
    case 'crit_focus':
      return { isOffensive: true, color: '#fbbf24', special: sp, label: 'Flash Cut!', isMagic: false };
    case 'bleed':
      return { isOffensive: true, color: '#f43f5e', special: sp, label: 'Crimson Dash!', isMagic: false };
    case 'poison_coat':
      return { isOffensive: true, color: '#4ade80', special: sp, label: 'Venom Streak!', isMagic: false };
    case 'armor_shred':
      return { isOffensive: true, color: '#f97316', special: sp, label: 'Breach Rush!', isMagic: false };
    case 'mp_spark':
      return { isOffensive: true, color: '#38bdf8', special: sp, label: 'Arcane Blink!', isMagic: true };
    case 'curse':
      return { isOffensive: true, color: '#c084fc', special: sp, label: 'Shadow Phase!', isMagic: true };
    case 'gold_luck':
      return { isOffensive: true, color: '#facc15', special: sp, label: 'Gilded Dash!', isMagic: false };
    case 'bonus_heal':
      return { isOffensive: true, color: '#fde047', special: sp, label: 'Radiant Dash!', isMagic: true };
    default:
      return { isOffensive: true, color: '#e2e8f0', special: sp, label: 'Offhand Slash!', isMagic: false };
  }
}

export function performRealtimeDash(
  player: PlayerState,
  _world: WorldState,
  moveVec: { x: number; y: number },
  aimX: number,
  aimY: number,
  fx: FxSink,
  rtState: RealtimeState
): boolean {
  if (hasStatus(player.statuses, 'stun') || hasStatus(player.statuses, 'freeze')) {
    fx.floatText(player.x, player.y - 0.5, hasStatus(player.statuses, 'freeze') ? 'Frozen!' : 'Stunned!', '#94a3b8');
    return false;
  }
  const maxDash = JOB_MAX_DASH_CHARGES[player.activeJob] || 1;
  if (typeof player.dashCharges !== 'number') player.dashCharges = maxDash;
  if (player.dashCharges < 1 || (player.dashTimer || 0) > 0.02) {
    return false;
  }

  let dx = moveVec.x;
  let dy = moveVec.y;
  const moveLen = Math.hypot(dx, dy);
  if (moveLen > 0.1) {
    dx /= moveLen;
    dy /= moveLen;
  } else {
    const adx = aimX - player.x;
    const ady = aimY - player.y;
    const alen = Math.hypot(adx, ady);
    if (alen > 0.1) {
      dx = adx / alen;
      dy = ady / alen;
    } else {
      dx = player.facing === 'left' ? -1 : 1;
      dy = 0;
    }
  }

  if (Math.abs(dx) > 0.05) {
    player.facing = dx >= 0 ? 'right' : 'left';
  }

  player.dashCharges = Math.max(0, player.dashCharges - 1);
  player.dashTimer = 0.19;
  player.dashVx = dx * 14.8;
  player.dashVy = dy * 14.8;
  rtState.dashHitIds = [];

  const subDash = getOffensiveSubWeaponDashVisual(player);
  const dashColor = subDash.isOffensive ? subDash.color : '#38bdf8';
  rtState.dashAfterimages.push({
    x: player.x,
    y: player.y,
    facing: player.facing,
    createdAt: performance.now(),
    durationMs: 240,
    color: dashColor,
  });
  fx.vfx(player.x, player.y, subDash.special === 'poison_coat' ? 'poison' : 'smoke', dashColor, 0.9);
  if (subDash.isOffensive) {
    const dashAngle = Math.atan2(dy, dx);
    rtState.slashArcs.push({
      id: `dlaunch_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      x: player.x,
      y: player.y,
      angle: dashAngle,
      radius: 0.88,
      color: dashColor,
      createdAt: performance.now(),
      durationMs: 170,
      spreadRad: subDash.special === 'armor_shred' || subDash.special === 'mp_spark' ? Math.PI * 0.36 : Math.PI * 0.28,
      lineWidth: subDash.special === 'armor_shred' ? 5 : 3.5,
    });
  }
  audio.slash();
  return true;
}

interface SkillDeliveryProfile {
  mode: 'projectile' | 'self_aoe' | 'melee';
  visualStyle?: ProjectileVisualStyle;
  count?: number;
  spreadDeg?: number;
  speed?: number;
  rangeTiles?: number;
  radius?: number;
  aoeRadius?: number;
  pierce?: number;
  meleeReach?: number;
  meleeSpread?: number;
}

function resolveSkillDeliveryProfile(skill: SkillDef): SkillDeliveryProfile {
  const id = skill.id;
  const dt = skill.damageType || 'physical';

  // Self-centered 360° AoE shockwaves & whirlwinds (including Tier 2/3 melee AoE ultimates)
  if (
    id === 'bk_o2' ||
    id === 'bk_o5' ||
    id === 'bk_t2' ||
    id === 'bk_t5' ||
    id === 'bk_m4' ||
    id === 'kn_t5' ||
    id === 'mg_t2' ||
    id === 'rg2_o5' ||
    id === 'bs_o3' ||
    id === 'bs_o5' ||
    id === 'bs_t5' ||
    id === 'nc_o4' ||
    id === 'sk_t2_bastion_judge' ||
    id === 'sk_t2_cataclysm_cleave' ||
    id === 'sk_t2_seismic_sunder' ||
    id === 'sk_t3_empyrean_verdict' ||
    id === 'sk_t3_ragnarok_cleave' ||
    id === 'sk_t3_phantom_requiem' ||
    id === 'sk_t3_worldforge_cataclysm'
  ) {
    return {
      mode: 'self_aoe',
      meleeReach:
        id.startsWith('sk_t3_') || id === 'bk_o5' || id === 'bs_o5' || id === 'nc_o4'
          ? 4.0
          : 3.3,
    };
  }

  // RANGER: All offensive skills fire real arrow projectiles (single piercing, twin volley, or multi-arrow spread!)
  if (skill.jobId === 'ranger') {
    if (id === 'rg_o2') {
      return { mode: 'projectile', visualStyle: 'arrow', count: 2, spreadDeg: 8, speed: 16.5, rangeTiles: 8.2, radius: 0.36 };
    }
    if (id === 'rg_o3' || id === 'sk_t2_tempest_barrage') {
      return { mode: 'projectile', visualStyle: 'arrow', count: 5, spreadDeg: 34, speed: 16.0, rangeTiles: 8.0, radius: 0.38, aoeRadius: 1.5 };
    }
    if (id === 'rg_o5' || id === 'sk_t3_starfall_barrage') {
      return { mode: 'projectile', visualStyle: 'arrow', count: 7, spreadDeg: 48, speed: 17.2, rangeTiles: 8.8, radius: 0.42, aoeRadius: 1.7 };
    }
    if (id === 'rg_t4' || id === 'rg_t5') {
      return {
        mode: 'projectile',
        visualStyle: 'arrow',
        count: 3,
        spreadDeg: 22,
        speed: 15.4,
        rangeTiles: 8.0,
        radius: 0.42,
        aoeRadius: 2.2,
      };
    }
    if (id === 'rg_o4' || id === 'rg_m4' || id === 'sk_t2_piercing_horizon') {
      return {
        mode: 'projectile',
        visualStyle: id === 'rg_m4' ? 'lightning' : 'arrow',
        count: 1,
        speed: 19.2,
        rangeTiles: 9.2,
        radius: 0.44,
        pierce: 2,
      };
    }
    return {
      mode: 'projectile',
      visualStyle: dt === 'ice' ? 'ice_shard' : 'arrow',
      count: 1,
      speed: 16.5,
      rangeTiles: 8.4,
      radius: 0.38,
      pierce: id === 'rg_o1' ? 1 : 0,
    };
  }

  // MAGE: Elemental fireballs, piercing lances, ice spears, lightning storms, arcane singularities
  if (skill.jobId === 'mage') {
    if (id === 'mg_o3' || id === 'mg_t4') {
      return {
        mode: 'projectile',
        visualStyle: id === 'mg_t4' ? 'ice_shard' : 'spear_bolt',
        count: 1,
        speed: 17.5,
        rangeTiles: 8.6,
        radius: 0.48,
        pierce: 2,
      };
    }
    if (id === 'mg_t3' || id === 'mg_t5' || id === 'sk_t2_astral_storm') {
      return {
        mode: 'projectile',
        visualStyle: 'lightning',
        count: id === 'mg_t5' || id === 'sk_t2_astral_storm' ? 5 : 3,
        spreadDeg: id === 'mg_t5' || id === 'sk_t2_astral_storm' ? 42 : 24,
        speed: 17.8,
        rangeTiles: 8.2,
        radius: 0.46,
        aoeRadius: 1.8,
      };
    }
    if (id === 'mg_o5' || id === 'mg_m5' || id === 'sk_t2_glacial_nova' || id === 'sk_t3_supernova_collapse') {
      return {
        mode: 'projectile',
        visualStyle: id === 'mg_o5' ? 'fireball' : id === 'sk_t2_glacial_nova' ? 'ice_shard' : 'dark_orb',
        count: 1,
        speed: 12.8,
        rangeTiles: 8.0,
        radius: 0.72,
        aoeRadius: id === 'sk_t3_supernova_collapse' ? 3.5 : 3.0,
      };
    }
    return {
      mode: 'projectile',
      visualStyle: dt === 'fire' ? 'fireball' : dt === 'ice' ? 'ice_shard' : 'orb',
      count: 1,
      speed: 13.8,
      rangeTiles: 7.9,
      radius: skill.aoeRadius ? 0.58 : 0.45,
      aoeRadius: skill.aoeRadius ? 2.4 : undefined,
    };
  }

  // ALCHEMIST: Lobbed volatile vials & multi-flask barrages
  if (skill.jobId === 'alchemist') {
    const multi =
      id === 'al_t4' ||
      id === 'al_o5' ||
      id === 'al_t5' ||
      id === 'sk_t2_acid_meltdown' ||
      id === 'sk_t3_philosopher_cataclysm';
    return {
      mode: 'projectile',
      visualStyle: 'flask',
      count: id === 'sk_t3_philosopher_cataclysm' ? 5 : multi ? 3 : 1,
      spreadDeg: id === 'sk_t3_philosopher_cataclysm' ? 38 : multi ? 24 : 0,
      speed: 12.8,
      rangeTiles: 7.2,
      radius: 0.48,
      aoeRadius: skill.aoeRadius ? 2.55 : 1.6,
    };
  }

  // NECROMANCER: Dark orbs, piercing bone spears, spectral scythe crescent waves
  if (skill.jobId === 'necromancer') {
    if (id === 'nc_t3') {
      return { mode: 'projectile', visualStyle: 'spear_bolt', count: 1, speed: 16.5, rangeTiles: 8.2, radius: 0.44, pierce: 2 };
    }
    if (id === 'nc_o5' || id === 'sk_t2_soul_reap') {
      return { mode: 'projectile', visualStyle: 'crescent_wave', count: 1, speed: 13.4, rangeTiles: 6.4, radius: 0.85, pierce: 4 };
    }
    if (id === 'nc_t5' || id === 'nc_m5' || id === 'sk_t3_eclipse_domination') {
      return {
        mode: 'projectile',
        visualStyle: 'dark_orb',
        count: id === 'sk_t3_eclipse_domination' ? 5 : 3,
        spreadDeg: id === 'sk_t3_eclipse_domination' ? 40 : 28,
        speed: 13.4,
        rangeTiles: 7.8,
        radius: 0.54,
        aoeRadius: 2.35,
      };
    }
    return {
      mode: 'projectile',
      visualStyle: dt === 'ice' ? 'ice_shard' : dt === 'poison' ? 'venom_spit' : 'dark_orb',
      count: 1,
      speed: 13.8,
      rangeTiles: 7.6,
      radius: 0.48,
    };
  }

  // CLERIC: Sacred holy bolts & multi-pillar solar barrages
  if (skill.jobId === 'cleric') {
    const isMulti =
      id === 'cl_t3' ||
      id === 'cl_t5' ||
      id === 'sk_t2_seraph_judgment' ||
      id === 'sk_t3_divine_apocalypse';
    return {
      mode: 'projectile',
      visualStyle: 'holy_orb',
      count: id === 'sk_t3_divine_apocalypse' ? 5 : isMulti ? 3 : 1,
      spreadDeg: id === 'sk_t3_divine_apocalypse' ? 38 : isMulti ? 26 : 0,
      speed: 14.5,
      rangeTiles: 7.6,
      radius: 0.52,
      aoeRadius: skill.aoeRadius ? 2.45 : undefined,
    };
  }

  // BARD: Expanding sonic waves & tossed golden coins!
  if (skill.jobId === 'bard') {
    if (id === 'bd_m1' || id === 'bd_m4' || id === 'bd_m5') {
      return {
        mode: 'projectile',
        visualStyle: 'coin',
        count: id === 'bd_m5' ? 5 : id === 'bd_m4' ? 3 : 1,
        spreadDeg: id === 'bd_m5' ? 36 : 18,
        speed: 15.2,
        rangeTiles: 7.2,
        radius: 0.4,
        aoeRadius: skill.aoeRadius ? 1.8 : undefined,
      };
    }
    return {
      mode: 'projectile',
      visualStyle: 'sonic_wave',
      count: id === 'sk_t3_symphony_of_fate' ? 5 : skill.aoeRadius ? 3 : 1,
      spreadDeg: id === 'sk_t3_symphony_of_fate' ? 42 : skill.aoeRadius ? 28 : 0,
      speed: 14.0,
      rangeTiles: 7.5,
      radius: 0.55,
      pierce: skill.aoeRadius ? 2 : 0,
    };
  }

  // ROGUE: Fan of Knives (5 daggers!) & thrown toxin vials/darts vs crisp close-quarters strikes
  if (skill.jobId === 'rogue') {
    if (id === 'rg2_o3' || id === 'sk_t2_blight_fan') {
      return { mode: 'projectile', visualStyle: 'dagger', count: 5, spreadDeg: 40, speed: 16.0, rangeTiles: 7.6, radius: 0.38 };
    }
    if (id === 'rg2_t3' || id === 'rg2_t4' || id === 'rg2_t5') {
      return {
        mode: 'projectile',
        visualStyle: id === 'rg2_t3' ? 'dagger' : 'flask',
        count: id === 'rg2_t5' ? 3 : 1,
        spreadDeg: id === 'rg2_t5' ? 24 : 0,
        speed: 14.5,
        rangeTiles: 7.0,
        radius: 0.42,
        aoeRadius: skill.aoeRadius ? 2.2 : undefined,
      };
    }
    return { mode: 'melee', meleeReach: 2.45, meleeSpread: Math.PI * 0.48 };
  }

  // KNIGHT: Holy Brand bolt & Radiant crescent wave vs heavy sword/shield slams
  if (skill.jobId === 'knight') {
    if (id === 'kn_m3') {
      return { mode: 'projectile', visualStyle: 'holy_orb', count: 1, speed: 14.5, rangeTiles: 7.5, radius: 0.48 };
    }
    if (id === 'kn_o4' || id === 'kn_o5' || id === 'sk_t2_dawnbreaker_lance') {
      return {
        mode: 'projectile',
        visualStyle: 'crescent_wave',
        count: id === 'kn_o5' ? 3 : 1,
        spreadDeg: id === 'kn_o5' ? 26 : 0,
        speed: 13.2,
        rangeTiles: 6.4,
        radius: 0.78,
        pierce: 3,
      };
    }
    return { mode: 'melee', meleeReach: 2.55, meleeSpread: Math.PI * 0.54 };
  }

  // RONIN: Iaido crescent waves, Yari spear thrusts, and Yumi bow volleys
  if (skill.jobId === 'ronin') {
    if (id === 'rn_t2' || id === 'rn_t4' || id === 'rn_t5' || id === 'sk_t2_sky_piercer') {
      const multi = id === 'rn_t5' || id === 'sk_t2_sky_piercer';
      return {
        mode: 'projectile',
        visualStyle: id === 'rn_t4' ? 'lightning' : 'arrow',
        count: multi ? 4 : 1,
        spreadDeg: multi ? 28 : 0,
        speed: 17.2,
        rangeTiles: 8.6,
        radius: 0.42,
        pierce: id === 'sk_t2_sky_piercer' ? 3 : id === 'rn_t2' ? 1 : 0,
        aoeRadius: id === 'rn_t4' ? 2.1 : undefined,
      };
    }
    if (id === 'rn_t1' || id === 'rn_t3' || id === 'sk_t2_gale_spear') {
      return {
        mode: 'projectile',
        visualStyle: 'spear_bolt',
        count: id === 'sk_t2_gale_spear' ? 3 : 1,
        spreadDeg: id === 'sk_t2_gale_spear' ? 22 : 0,
        speed: 16.5,
        rangeTiles: 5.6,
        radius: 0.48,
        pierce: 2,
      };
    }
    if (id === 'rn_o4' || id === 'rn_o5' || id === 'sk_t2_sakura_iaijutsu') {
      return {
        mode: 'projectile',
        visualStyle: 'crescent_wave',
        count: id === 'rn_o5' || id === 'sk_t2_sakura_iaijutsu' ? 3 : 1,
        spreadDeg: id === 'rn_o5' || id === 'sk_t2_sakura_iaijutsu' ? 30 : 0,
        speed: 15.2,
        rangeTiles: 6.2,
        radius: 0.76,
        pierce: 3,
      };
    }
    return { mode: 'melee', meleeReach: 2.7, meleeSpread: Math.PI * 0.56 };
  }

  // BLACKSMITH: Cinder Wave / Magma Quake / Storm Rune projectiles vs hammer slams
  if (skill.jobId === 'blacksmith') {
    if (id === 'bs_t2' || id === 'bs_t4') {
      return {
        mode: 'projectile',
        visualStyle: id === 'bs_t4' ? 'lightning' : 'fireball',
        count: 3,
        spreadDeg: 28,
        speed: 14.2,
        rangeTiles: 7.5,
        radius: 0.48,
        aoeRadius: 1.6,
      };
    }
    if (id === 'bs_t3') {
      return { mode: 'projectile', visualStyle: 'fireball', count: 1, speed: 13.5, rangeTiles: 7.2, radius: 0.56, aoeRadius: 2.1 };
    }
    return { mode: 'melee', meleeReach: 2.65, meleeSpread: Math.PI * 0.56 };
  }

  // Default Melee (Berserker heavy strikes, etc.)
  return { mode: 'melee', meleeReach: 2.75, meleeSpread: Math.PI * 0.58 };
}

export function castRealtimeSkill(
  player: PlayerState,
  world: WorldState,
  skillId: string,
  aimX: number,
  aimY: number,
  fx: FxSink,
  rtState: RealtimeState
): boolean {
  if (hasStatus(player.statuses, 'stun') || hasStatus(player.statuses, 'freeze')) {
    fx.floatText(player.x, player.y - 0.5, hasStatus(player.statuses, 'freeze') ? 'Frozen!' : 'Stunned!', '#94a3b8');
    return false;
  }
  // Global Skill Animation Lock (0.5s – 1.0s): previous skill animation must finish before casting next skill
  const animLockRem = player.skillAnimLock || 0;
  if (animLockRem > 0.03) {
    return false;
  }
  // Search all active job skills including Tier 2 & Tier 3 advancement skills!
  const activeSkills = getAllActiveJobSkills(player);
  const skill: SkillDef | undefined = activeSkills.find((s) => s.id === skillId);
  if (!skill) return false;

  const lv = getSkillLevel(player, skill.id);
  if (lv <= 0) {
    audio.error();
    pushLog(world, `${skill.name} is not unlocked yet.`, 'system');
    return false;
  }

  const cdRem = player.cooldowns[skill.id] || 0;
  if (cdRem > 0.05) {
    audio.error();
    fx.floatText(player.x, player.y - 0.5, `CD ${cdRem.toFixed(1)}s`, '#94a3b8');
    return false;
  }

  const eff = getEffectiveSkill(skill, lv, player);
  if (player.mp < eff.mpCost) {
    audio.error();
    fx.floatText(player.x, player.y - 0.5, 'Not enough MP!', '#60a5fa');
    return false;
  }
  if (player.stamina < eff.staminaCost) {
    audio.error();
    fx.floatText(player.x, player.y - 0.5, 'Not enough STM!', '#34d399');
    return false;
  }

  player.mp -= eff.mpCost;
  player.stamina -= eff.staminaCost;
  // Real-time skill cooldown (seconds, unified with Skill Modal display)
  const rtCooldownSec = getSkillRealTimeCooldownSec(skill);
  player.cooldowns[skill.id] = rtCooldownSec;

  const region = world.regions[player.regionId];
  const derived = getDerivedStats(player);

  let dx = aimX - player.x;
  let dy = aimY - player.y;
  const len = Math.hypot(dx, dy);
  if (len < 0.05) {
    dx = player.facing === 'left' ? -1 : 1;
    dy = 0;
  } else {
    dx /= len;
    dy /= len;
  }
  if (dx < -0.1) player.facing = 'left';
  else if (dx > 0.1) player.facing = 'right';

  // Resolve tailored description-matched animation & 0.50s–1.00s animation lock!
  const animSpec = resolveSkillAnimationSpec(skill);
  const castNow = performance.now();
  const castAngle = Math.atan2(dy, dx);
  player.skillAnimLock = animSpec.animLockSec;
  player.skillAnimLockMax = animSpec.animLockSec;
  rtState.activeSkillAnim = {
    skillId: skill.id,
    skillName: skill.name,
    motion: animSpec.motion,
    color: animSpec.accentColor,
    angle: castAngle,
    startedAt: castNow,
    durationMs: Math.round(animSpec.animLockSec * 1000),
  };

  // Compute bespoke visual anchor (caster, front melee point, or clamped ranged target)
  const maxAnimRange = Math.max(2.6, Math.min(8.5, skill.range > 0 ? skill.range : 3.2));
  let effTx = player.x;
  let effTy = player.y;
  if (animSpec.anchor === 'front') {
    effTx = player.x + dx * Math.min(2.1, maxAnimRange * 0.75);
    effTy = player.y + dy * Math.min(2.1, maxAnimRange * 0.75);
  } else if (animSpec.anchor === 'target' || animSpec.anchor === 'line') {
    const clampedDist = Math.min(maxAnimRange, Math.max(1.5, len));
    effTx = player.x + dx * clampedDist;
    effTy = player.y + dy * clampedDist;
    // Gently snap onto a living enemy near the cursor within range so sky-falls & beams hit dead-center!
    const nearMob = region.monsters
      .filter((m) => m.hp > 0 && Math.hypot(m.x - effTx, m.y - effTy) <= 2.1 && Math.hypot(m.x - player.x, m.y - player.y) <= maxAnimRange + 0.8)
      .sort((a, b) => Math.hypot(a.x - effTx, a.y - effTy) - Math.hypot(b.x - effTx, b.y - effTy))[0];
    if (nearMob) {
      effTx = nearMob.x;
      effTy = nearMob.y;
    }
  }

  rtState.skillEffects.push({
    id: `skfx_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    pattern: animSpec.pattern,
    x: player.x,
    y: player.y,
    tx: effTx,
    ty: effTy,
    angle: castAngle,
    radiusTiles: animSpec.radiusTiles,
    color: animSpec.accentColor,
    secondaryColor: animSpec.secondaryColor,
    variant: animSpec.variant,
    createdAt: castNow,
    durationMs: animSpec.durationMs,
  });

  const isPartySupport =
    skill.special === 'party_buff' ||
    skill.id === 'cl_o5' ||
    skill.id === 'sk_t2_grand_benediction' ||
    skill.id === 'sk_t2_aria_renewal';

  // Helper to apply primary & secondary self-buff / shield using exact base values matching skill description (recasting resets cleanly!)
  const applySkillSelfBuff = () => {
    const buffs = [eff.selfStatus, eff.secondarySelfStatus].filter(Boolean) as Array<{
      type: any;
      turns: number;
      power: number;
    }>;
    if (buffs.length === 0) return;
    buffs.forEach((b, idx) => {
      const durSec = getSkillRealTimeBuffSec(b.type, b.turns);
      const power = b.power;
      applyStatus(player.statuses, b.type, durSec, power, 'skill', skill.id);
      if (isPartySupport && player.allies.length > 0) {
        player.allies.forEach((ally) => {
          applyStatus(ally.statuses, b.type, durSec, power, 'partyAura', skill.id);
        });
      }
      fx.floatText(
        player.x,
        player.y - 0.65 - idx * 0.32,
        `${formatStatusValue(b.type, power)} (${formatRealTimeDuration(durSec)})`,
        skill.color || '#fde047',
        idx === 0
      );
    });
  };

  // 1) Self-Buff / Heal / Purify / Taunt / Summon skills
  if (skill.targetType === 'self') {
    if (eff.healAmount && eff.healAmount > 0) {
      const heal = eff.healAmount;
      player.hp = Math.min(player.maxHp, player.hp + heal);
      if (isPartySupport) {
        player.allies.forEach((a) => {
          a.hp = Math.min(a.maxHp, a.hp + heal);
          fx.floatText(a.x, a.y - 0.45, `+${heal} HP`, '#4ade80');
        });
        fx.onPartySupport?.({ healAmount: heal, skillName: skill.name });
      }
      audio.heal();
      fx.vfx(player.x, player.y, 'heal', '#4ade80', 1.4);
      fx.floatText(player.x, player.y - 0.45, `+${heal} HP`, '#4ade80', true);
    }
    if (skill.special === 'purify') {
      const isDebuff = (t: string) =>
        t === 'poison' || t === 'burn' || t === 'bleed' || t === 'curse' || t === 'slow' || t === 'armor_break';
      player.statuses = player.statuses.filter((s) => !isDebuff(s.type));
      player.allies.forEach((a) => {
        a.statuses = a.statuses.filter((s) => !isDebuff(s.type));
      });
      fx.floatText(player.x, player.y - 0.85, 'PURIFIED!', '#86efac', true);
    }
    if (eff.selfStatus || eff.secondarySelfStatus) {
      applySkillSelfBuff();
      if (isPartySupport && eff.selfStatus) {
        fx.onPartySupport?.({
          shieldAmount: eff.selfStatus.type === 'shield' ? eff.selfStatus.power : 0,
          buffType: eff.selfStatus.type !== 'shield' ? eff.selfStatus.type : undefined,
          buffPower: eff.selfStatus.power,
          buffTurns: getSkillRealTimeBuffSec(eff.selfStatus.type, eff.selfStatus.turns),
          skillName: skill.name,
        });
      }
      audio.magic();
      fx.vfx(player.x, player.y, 'lightning', skill.color || '#38bdf8', 1.3);
    }
    if (skill.id === 'kn_t2') {
      // Vanguard Taunt: actually pull aggro of nearby enemies within 7.5 tiles
      const tauntRadius = 7.5;
      let tauntedCount = 0;
      rtState.slashArcs.push({
        id: `taunt_${Date.now()}`,
        x: player.x,
        y: player.y,
        angle: 0,
        radius: 3.4,
        color: '#f59e0b',
        createdAt: performance.now(),
        durationMs: 320,
        fullCircle: true,
      });
      for (const mob of region.monsters) {
        if (
          !mob.isTrainingDummy &&
          Math.hypot(mob.x - player.x, mob.y - player.y) <= tauntRadius &&
          hasLineOfSight(region, player.x, player.y, mob.x, mob.y)
        ) {
          mob.alerted = true;
          applyStatus(mob.statuses, 'taunt', 4, 1);
          fx.floatText(mob.x, mob.y - 0.65, 'TAUNTED!', '#fbbf24');
          tauntedCount++;
        }
      }
      if (tauntedCount > 0) {
        fx.floatText(player.x, player.y - 1.0, `Taunted ${tauntedCount}!`, '#f59e0b', true);
      }
    }
    if (skill.special === 'summon_skeleton') {
      const countToSummon = skill.id === 'sk_t2_dread_legion' ? 2 : 1;
      const maxSkeletons = skill.id === 'sk_t2_dread_legion' ? 3 : 2;
      const summonHp = Math.round(90 + player.baseLevel * 12 + eff.summonBonus * 14);
      const summonAtk = Math.round(14 + derived.mag * 0.55 + eff.summonBonus * 3);
      for (let i = 0; i < countToSummon; i++) {
        const offsetAngle = Math.atan2(dy, dx) + (i === 0 ? 0 : 0.7);
        const ally: AllyEntity = {
          id: `summon_${Date.now()}_${i}_${Math.random().toString(36).slice(2, 5)}`,
          name: skill.id === 'sk_t2_dread_legion' ? 'Dread Skeleton' : 'Risen Skeleton',
          spriteKey: 'ally_skeleton',
          kind: 'skeleton',
          x: Math.max(1, Math.min(region.width - 2, player.x + Math.cos(offsetAngle))),
          y: Math.max(1, Math.min(region.height - 2, player.y + Math.sin(offsetAngle))),
          hp: summonHp,
          maxHp: summonHp,
          atk: summonAtk,
          def: Math.max(6, Math.round(derived.def * 0.55)),
          range: 1,
          turnsRemaining: 60,
          statuses: [],
          attackCd: 0.4,
          hitFlash: 0,
        };
        const summons = player.allies.filter((a) => a.kind === 'skeleton');
        if (summons.length >= maxSkeletons) {
          const oldest = summons[0];
          player.allies = player.allies.filter((a) => a.id !== oldest.id);
        }
        player.allies.push(ally);
        fx.vfx(ally.x, ally.y, 'dark', '#c084fc', 1.4);
        fx.floatText(ally.x, ally.y - 0.5, `Summoned ${ally.name}!`, '#c084fc', true);
      }
      audio.magic();
    }
    pushLog(world, `Used ${skill.name}!`, 'combat');
    return true;
  }

  // 2) Offensive Skills (Tailored Projectile / Multi-Volley / 360° Shockwave / Precision Melee)
  if (!region.isSafeZone) {
    player.lastCombatAt = Date.now();
  }
  if (eff.selfStatus || eff.secondarySelfStatus) applySkillSelfBuff();

  const stealthActive = hasStatus(player.statuses, 'stealth');
  if (stealthActive) {
    player.statuses = player.statuses.filter((s) => s.type !== 'stealth');
  }
  const baseStat = getSkillBaseOffenseStat(skill, derived);
  const mult = (eff.damageMult || 1.35) * (stealthActive && skill.special === 'backstab' ? 1.35 : 1.0);
  const bonusCrit = skill.bonusCritChance || 0;
  const isCrit = stealthActive
    ? true
    : Math.random() < Math.max(0.01, Math.min(0.95, (derived.critChance + bonusCrit + getActiveWorldEventDef(world.worldEvent?.id).playerCritRateDelta) / 100));
  const critMult = (derived.critDamagePct || 125) / 100;
  const rawDamage = Math.round((baseStat * mult + eff.statFlatBonus) * (isCrit ? critMult : 1.0));
  const statusApply = eff.statusApply
    ? {
        ...eff.statusApply,
        turns: getSkillRealTimeDebuffSec(eff.statusApply.type, eff.statusApply.turns),
      }
    : undefined;
  const secondaryStatusApply = eff.secondaryStatusApply
    ? {
        ...eff.secondaryStatusApply,
        turns: getSkillRealTimeDebuffSec(eff.secondaryStatusApply.type, eff.secondaryStatusApply.turns),
      }
    : undefined;

  const profile = resolveSkillDeliveryProfile(skill);
  const baseAngle = Math.atan2(dy, dx);

  if (profile.mode === 'projectile') {
    audio.magic();
    const count = profile.count || 1;
    const spreadRad = ((profile.spreadDeg || 0) * Math.PI) / 180;
    const speed = profile.speed || 14.0;
    const rangeTiles = profile.rangeTiles || Math.max(7.5, skill.range + 1.5);
    // Multi-projectile volleys keep strong total burst without trivializing bosses
    const perProjDmg = count > 1 ? Math.max(2, Math.round(rawDamage * (count === 2 ? 0.68 : count === 3 ? 0.58 : 0.48))) : rawDamage;

    for (let i = 0; i < count; i++) {
      const offset = count === 1 ? 0 : -spreadRad / 2 + (spreadRad * i) / (count - 1);
      const a = baseAngle + offset;
      const vx = Math.cos(a) * speed;
      const vy = Math.sin(a) * speed;
      rtState.projectiles.push({
        id: `sk_${Date.now()}_${i}_${Math.random().toString(36).slice(2, 5)}`,
        owner: 'player',
        x: player.x + Math.cos(a) * 0.45,
        y: player.y + Math.sin(a) * 0.45,
        vx,
        vy,
        damage: perProjDmg,
        damageType: skill.damageType || 'magic',
        color: skill.color || '#38bdf8',
        radius: profile.radius || 0.46,
        aoeRadius: profile.aoeRadius,
        life: 0,
        maxLife: rangeTiles / speed,
        isCrit,
        visualStyle: profile.visualStyle || 'orb',
        pierceLeft: profile.pierce || 0,
        hitIds: [],
        special: skill.special,
        statusApply,
        secondaryStatusApply,
      });
    }
  } else if (profile.mode === 'self_aoe') {
    audio.slash();
    const rad = profile.meleeReach || 3.3;
    rtState.slashArcs.push({
      id: `sring_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      x: player.x,
      y: player.y,
      angle: 0,
      radius: rad,
      color: skill.color || '#f97316',
      createdAt: performance.now(),
      durationMs: 320,
      fullCircle: true,
    });
    fx.vfx(player.x, player.y, skill.damageType === 'ice' ? 'ice' : 'fire', skill.color || '#f97316', rad * 0.72);
    fx.shake(4.5);
    const targets = [...region.monsters];
    for (const mob of targets) {
      const mdx = mob.x - player.x;
      const mdy = mob.y - player.y;
      const dist = Math.hypot(mdx, mdy);
      if (dist > rad + (mob.tier === 'boss' ? 0.4 : 0.15)) continue;
      if (!hasLineOfSight(region, player.x, player.y, mob.x, mob.y)) continue;
      const nLen = Math.max(0.05, dist);
      const res = applyDamageToMonster(
        player,
        world,
        region,
        mob,
        rawDamage,
        isCrit,
        skill.damageType || 'physical',
        fx,
        (mdx / nLen) * 1.1,
        (mdy / nLen) * 1.1
      );
      if (skill.special === 'drain' && res.totalDealt > 0) {
        const healAmt = Math.max(3, Math.round(res.totalDealt * 0.35));
        player.hp = Math.min(player.maxHp, player.hp + healAmt);
        fx.floatText(player.x, player.y - 0.55, `+${healAmt} HP`, '#4ade80');
      }
      if (skill.special === 'gold_steal' && res.totalDealt > 0) {
        const stolen = Math.max(4, Math.round(mob.level * 3 + derived.luk * 0.5));
        player.gold += stolen;
        fx.floatText(mob.x, mob.y - 0.65, `+${stolen}G`, '#facc15');
      }
      if (!res.killed && statusApply && Math.random() < statusApply.chance) {
        applyStatus(mob.statuses, statusApply.type, statusApply.turns, statusApply.power);
        fx.floatText(mob.x, mob.y - 0.65, formatStatusValue(statusApply.type, statusApply.power), '#fbbf24');
      }
      if (!res.killed && secondaryStatusApply && Math.random() < secondaryStatusApply.chance) {
        applyStatus(mob.statuses, secondaryStatusApply.type, secondaryStatusApply.turns, secondaryStatusApply.power);
        fx.floatText(mob.x, mob.y - 0.92, formatStatusValue(secondaryStatusApply.type, secondaryStatusApply.power), '#f97316');
      }
    }
  } else {
    // Precision / Heavy melee skill cleave
    audio.slash();
    const reach = profile.meleeReach || 2.6;
    const spread = profile.meleeSpread || Math.PI * 0.54;
    rtState.slashArcs.push({
      id: `sarc_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      x: player.x,
      y: player.y,
      angle: baseAngle,
      radius: reach * 0.9,
      color: skill.color || '#f97316',
      createdAt: performance.now(),
      durationMs: 260,
      spreadRad: spread,
    });
    fx.vfx(player.x + dx * 1.0, player.y + dy * 1.0, 'fire', skill.color || '#f97316', 1.05);
    fx.shake(4);
    const targets = [...region.monsters];
    for (const mob of targets) {
      const mdx = mob.x - player.x;
      const mdy = mob.y - player.y;
      const dist = Math.hypot(mdx, mdy);
      if (dist > reach + (mob.tier === 'boss' ? 0.35 : 0.15)) continue;
      if (!hasLineOfSight(region, player.x, player.y, mob.x, mob.y)) continue;
      const mobAngle = Math.atan2(mdy, mdx);
      let diff = Math.abs(mobAngle - baseAngle);
      if (diff > Math.PI) diff = Math.PI * 2 - diff;
      if (dist <= 1.05 || diff <= spread + 0.15) {
        const knockMult = skill.special === 'knockback' ? 2.2 : 1.25;
        const res = applyDamageToMonster(
          player,
          world,
          region,
          mob,
          rawDamage,
          isCrit,
          skill.damageType || 'physical',
          fx,
          dx * knockMult,
          dy * knockMult
        );
        if (skill.special === 'drain' && res.totalDealt > 0) {
          const healAmt = Math.max(3, Math.round(res.totalDealt * 0.45));
          player.hp = Math.min(player.maxHp, player.hp + healAmt);
          fx.floatText(player.x, player.y - 0.55, `+${healAmt} HP`, '#4ade80');
        }
        if (skill.special === 'gold_steal' && res.totalDealt > 0) {
          const stolen = Math.max(4, Math.round(mob.level * 3 + derived.luk * 0.5));
          player.gold += stolen;
          fx.floatText(mob.x, mob.y - 0.65, `+${stolen}G`, '#facc15');
        }
        if (!res.killed && statusApply && Math.random() < statusApply.chance) {
          applyStatus(mob.statuses, statusApply.type, statusApply.turns, statusApply.power);
          fx.floatText(mob.x, mob.y - 0.65, formatStatusValue(statusApply.type, statusApply.power), '#fbbf24');
        }
        if (!res.killed && secondaryStatusApply && Math.random() < secondaryStatusApply.chance) {
          applyStatus(mob.statuses, secondaryStatusApply.type, secondaryStatusApply.turns, secondaryStatusApply.power);
          fx.floatText(mob.x, mob.y - 0.92, formatStatusValue(secondaryStatusApply.type, secondaryStatusApply.power), '#f97316');
        }
      }
    }
  }

  pushLog(world, `Cast ${skill.name}!`, 'combat');
  return true;
}

export function spawnRealtimeGuildTrial(
  player: PlayerState,
  world: WorldState,
  tier: 2 | 3,
  fx?: FxSink
): { ok: boolean; msg: string } {
  const status = getJobAdvancementStatus(player, tier);
  if (!status.canStartTrial) {
    return { ok: false, msg: status.missingReasons[0] || `Cannot start Tier ${tier} Trial right now.` };
  }
  const req = status.spec;

  const region = world.regions[player.regionId];
  // Remove any previous trial examiner
  region.monsters = region.monsters.filter((m) => !m.guildTrial);

  const lv = req.trialExaminerLevel;
  const maxHp = tier === 2 ? 840 + lv * 20 : 1780 + lv * 28;
  const atk = tier === 2 ? 48 + Math.round(lv * 1.35) : 78 + Math.round(lv * 1.6);
  const def = tier === 2 ? 28 + Math.round(lv * 0.72) : 46 + Math.round(lv * 0.88);
  const baseShield = calcMobInnateBaseShield(maxHp, 'boss', lv, tier === 2 ? 'guild_trial_t2' : 'guild_trial_t3');

  // Spawn examiner ~3 tiles away from player on a walkable tile
  let sx = Math.min(region.width - 3, Math.max(2, Math.round(player.x) + 3));
  let sy = Math.min(region.height - 3, Math.max(2, Math.round(player.y)));
  if (!isTileWalkable(region.tiles[sy]?.[sx])) {
    sx = Math.max(2, Math.round(player.x) - 3);
  }
  if (!isTileWalkable(region.tiles[sy]?.[sx])) {
    sx = Math.round(player.x);
    sy = Math.min(region.height - 3, Math.round(player.y) + 2);
  }

  const examiner: MonsterEntity = {
    id: `guild_trial_${tier}_${Date.now()}`,
    templateId: tier === 2 ? 'guild_trial_t2' : 'guild_trial_t3',
    name: `${req.trialExaminerName} (Tier ${tier} Exam)`,
    spriteKey: req.trialExaminerSprite,
    x: sx,
    y: sy,
    vx: 0,
    vy: 0,
    level: lv,
    tier: 'boss',
    ai: 'boss',
    hp: maxHp,
    maxHp,
    shield: baseShield,
    maxShield: baseShield,
    skillShield: 0,
    maxSkillShield: 0,
    atk,
    mag: Math.round(atk * 0.7),
    def,
    agi: tier === 2 ? 22 : 30,
    range: 1,
    behavior: 'aggressive',
    aggroRange: 10,
    leashRange: 14,
    statuses: [],
    alerted: true,
    skillCooldown: 3.5,
    attackCd: 1.0,
    windupTimer: 0,
    shieldRegenAccum: 0,
    dotAccum: 0,
    hitFlash: 0,
    homeX: sx,
    homeY: sy,
    guildTrial: {
      jobId: player.activeJob,
      tier,
      examinerName: req.trialExaminerName,
    },
  };

  region.monsters.push(examiner);
  audio.levelUp();
  fx?.vfx(sx, sy, 'levelup', '#facc15', 1.8);
  fx?.floatText(sx, sy - 0.6, `TIER ${tier} EXAMINER!`, '#facc15', true);
  pushLog(
    world,
    `GUILD TRIAL BEGINS! Defeat ${req.trialExaminerName} right here in real-time combat! (Safe rules: falling will not cause Game Over.)`,
    'combat'
  );
  return { ok: true, msg: `${req.trialExaminerName} has stepped forward to test you!` };
}

export function tryTriggerRealtimePortal(
  player: PlayerState,
  world: WorldState,
  fx: FxSink,
  rtState: RealtimeState,
  triggerRadius = 1.05,
  ignoreCooldown = false
): { transitioned: boolean; nextRegion?: RegionState } {
  const now = Date.now();
  if (!ignoreCooldown && (player.portalCooldownUntil || 0) > now) {
    return { transitioned: false };
  }
  const region = world.regions[player.regionId];
  const rpx = Math.round(player.x);
  const rpy = Math.round(player.y);

  const portal = region.portals
    .filter(
      (p) =>
        (p.x === rpx && p.y === rpy) ||
        Math.hypot(p.x - player.x, p.y - player.y) <= triggerRadius
    )
    .sort(
      (a, b) =>
        Math.hypot(a.x - player.x, a.y - player.y) - Math.hypot(b.x - player.x, b.y - player.y)
    )[0];

  if (!portal) return { transitioned: false };

  // Dungeon 10F Boss Gate check
  if (
    portal.floorDelta &&
    portal.floorDelta > 0 &&
    region.dungeonMaxFloors &&
    (region.dungeonFloor || 0) % 10 === 0
  ) {
    const livingBoss = region.monsters.find((m) => m.tier === 'boss' && m.hp > 0);
    if (livingBoss) {
      audio.error();
      fx.floatText(player.x, player.y - 0.5, 'Defeat Boss First!', '#f43f5e', true);
      pushLog(
        world,
        `The stairs to Floor ${(region.dungeonFloor || 10) + 1} are sealed! Defeat ${livingBoss.name} first.`,
        'combat'
      );
      player.portalCooldownUntil = now + 1400;
      return { transitioned: false };
    }
  }

  const nextRegion = world.regions[portal.targetRegion];
  if (!nextRegion) return { transitioned: false };

  let floorInfo: { isBossFloor: boolean; hasMiniBoss: boolean; bossName?: string; miniBossName?: string } | null = null;
  if (portal.floorDelta && nextRegion.dungeonMaxFloors) {
    const nextFloor = Math.max(1, Math.min(nextRegion.dungeonMaxFloors, (region.dungeonFloor || 1) + portal.floorDelta));
    floorInfo = applyDungeonFloor(nextRegion, nextFloor);
  } else if (nextRegion.dungeonMaxFloors && portal.targetRegion !== player.regionId) {
    floorInfo = applyDungeonFloor(nextRegion, 1);
  }

  // Reset aggro & active casts on both departed and entered maps so distant mobs never pre-chase on entry
  for (const m of region.monsters) {
    if (!m.guildTrial) {
      m.alerted = false;
      m.returningHome = false;
      m.windupTimer = 0;
      m.lungeTimer = 0;
      m.castSkill = undefined;
      m.reaggroLock = 0;
    }
  }
  for (const m of nextRegion.monsters) {
    if (!m.guildTrial) {
      m.alerted = false;
      m.returningHome = false;
      m.windupTimer = 0;
      m.lungeTimer = 0;
      m.castSkill = undefined;
      m.reaggroLock = 0;
    }
  }

  player.regionId = portal.targetRegion;
  player.x = portal.targetX;
  player.y = portal.targetY;
  player.portalCooldownUntil = now + 650;
  rtState.projectiles = [];
  rtState.slashArcs = [];
  rtState.skillEffects = [];
  rtState.activeSkillAnim = null;
  rtState.hazardZones = [];
  rtState.lastTileX = -999;
  rtState.lastTileY = -999;
  repositionAlliesNearPlayer(player, nextRegion);
  revealFog(nextRegion, player.x, player.y, hasStatus(player.statuses, 'night_vision') ? 8 : 6);
  audio.portal();
  pushLog(world, `Entered ${nextRegion.name} (${nextRegion.dangerLabel}).`, 'system');
  if (floorInfo?.isBossFloor && floorInfo.bossName) {
    pushLog(world, `BOSS FLOOR (F${nextRegion.dungeonFloor})! ${floorInfo.bossName} awaits ahead!`, 'combat');
    fx.floatText(player.x, player.y - 0.5, `BOSS FLOOR F${nextRegion.dungeonFloor}!`, '#f43f5e', true);
  } else if (floorInfo?.hasMiniBoss && floorInfo.miniBossName) {
    pushLog(world, `MINI-BOSS ALERT: ${floorInfo.miniBossName} lurks on Floor ${nextRegion.dungeonFloor}!`, 'combat');
  }
  return { transitioned: true, nextRegion };
}

const TRAINING_DUMMY_TIERS = [
  { label: 'Cloth Dummy', def: 0 },
  { label: 'Bandit Dummy', def: 12 },
  { label: 'Armored Knight', def: 25 },
  { label: 'Boss Carapace', def: 40 },
];

export function cycleTrainingDummyArmor(
  player: PlayerState,
  world: WorldState,
  fx: FxSink
): boolean {
  const region = world.regions[player.regionId];
  const dummy = region.monsters.find(
    (m) => m.isTrainingDummy && Math.hypot(m.x - player.x, m.y - player.y) <= 2.35
  );
  if (!dummy) return false;
  const nextIdx = ((dummy.dummyTierIndex ?? 1) + 1) % TRAINING_DUMMY_TIERS.length;
  const spec = TRAINING_DUMMY_TIERS[nextIdx];
  dummy.dummyTierIndex = nextIdx;
  dummy.def = spec.def;
  dummy.hp = dummy.maxHp;
  dummy.statuses = [];
  dummy.dummyTotalDmg = 0;
  dummy.dummyHitCount = 0;
  dummy.dummyFirstHitAt = undefined;
  dummy.dummyLastHitAt = undefined;
  audio.uiClick();
  fx.vfx(dummy.x, dummy.y, 'lightning', '#fbbf24', 1.1);
  fx.floatText(dummy.x, dummy.y - 0.75, `${spec.label} (${spec.def} DEF)`, '#fde047', true);
  pushLog(world, `Training Dummy set to ${spec.label} (DEF ${spec.def}). Attack directly with Left-Click or Skills 1–6!`, 'system');
  return true;
}

export function tickRealtimeWorld(
  player: PlayerState,
  world: WorldState,
  dt: number,
  moveVec: { x: number; y: number },
  fx: FxSink,
  rtState: RealtimeState,
  options?: { maxActivePartyNpcs?: number; serverClockControlled?: boolean }
): RealtimeTickResult {
  const now = Date.now();
  let dirtyHud = false;
  let playerDied = false;
  let transitionedRegion = false;

  // 1) Advance Real-Time World Clock: 1 real second = WORLD_TIME_SCALE in-game seconds
  const prevSec = Math.floor(world.worldSeconds || 0);
  const nextWorldSeconds = (world.worldSeconds ?? ((world.hour * 60 + world.minute) * 60)) + dt * WORLD_TIME_SCALE;
  world.worldSeconds = nextWorldSeconds;
  const totalGameSec = Math.floor(nextWorldSeconds);
  const secInDay = totalGameSec % 86400;
  const newHour = Math.floor(secInDay / 3600);
  const newMinute = Math.floor((secInDay % 3600) / 60);
  const newSecond = secInDay % 60;
  if (newHour < world.hour && world.hour === 23 && !options?.serverClockControlled) {
    world.day += 1;
    rotateDailyWorldEvent(world, player, fx);
    dirtyHud = true;
  }
  const worldEvent = getActiveWorldEventDef(world.worldEvent?.id);
  if (newSecond !== world.second || newMinute !== world.minute || newHour !== world.hour) {
    world.hour = newHour;
    world.minute = newMinute;
    world.second = newSecond;
    if (Math.floor(nextWorldSeconds / 6) !== Math.floor(prevSec / 6)) {
      dirtyHud = true;
    }
  }

  // Smoothly advance world.turn counter every ~2 real seconds for logs/history & resource/chest regen
  rtState.turnAccum += dt;
  if (rtState.turnAccum >= 2.0) {
    rtState.turnAccum -= 2.0;
    world.turn += 1;
    if (tickResourceRegeneration(world, now)) {
      dirtyHud = true;
    }
    if (tickChestRegeneration(world, player.regionId, fx)) {
      dirtyHud = true;
    }
  }

  // 2) Tick Player Cooldowns, Sub-Weapon CD, Dash Charge Regen & Real-Time Buff/Debuff Timers
  if ((player.attackCd || 0) > 0) {
    player.attackCd = Math.max(0, (player.attackCd || 0) - dt);
  }
  if ((player.subWeaponCd || 0) > 0) {
    const prevSub = player.subWeaponCd || 0;
    player.subWeaponCd = Math.max(0, prevSub - dt);
    if (Math.ceil(prevSub * 2) !== Math.ceil(player.subWeaponCd * 2) || player.subWeaponCd === 0) {
      dirtyHud = true;
    }
  }
  if ((player.potionCd || 0) > 0) {
    const prevPot = player.potionCd || 0;
    player.potionCd = Math.max(0, prevPot - dt);
    if (Math.ceil(prevPot * 4) !== Math.ceil(player.potionCd * 4) || player.potionCd === 0) {
      dirtyHud = true;
    }
  }
  if ((player.throwableCd || 0) > 0) {
    const prevThrow = player.throwableCd || 0;
    player.throwableCd = Math.max(0, prevThrow - dt);
    if (Math.ceil(prevThrow * 2) !== Math.ceil(player.throwableCd * 2) || player.throwableCd === 0) {
      dirtyHud = true;
    }
  }
  if ((player.skillAnimLock || 0) > 0) {
    const prevLock = player.skillAnimLock || 0;
    player.skillAnimLock = Math.max(0, prevLock - dt);
    if (Math.ceil(prevLock * 10) !== Math.ceil(player.skillAnimLock * 10) || player.skillAnimLock === 0) {
      dirtyHud = true;
    }
  }
  for (const skId of Object.keys(player.cooldowns)) {
    if (player.cooldowns[skId] > 0) {
      player.cooldowns[skId] = Math.max(0, player.cooldowns[skId] - dt);
      if (player.cooldowns[skId] === 0) {
        delete player.cooldowns[skId];
        dirtyHud = true;
      }
    }
  }

  rtState.dotAccum += dt;
  const triggerDot = rtState.dotAccum >= 1.5;
  if (triggerDot) rtState.dotAccum -= 1.5;

  const region = world.regions[player.regionId];
  const prevStatusCount = player.statuses.length;
  for (const st of player.statuses) {
    st.turns = Math.max(0, st.turns - dt);
    if (triggerDot && (st.type === 'burn' || st.type === 'poison' || st.type === 'bleed')) {
      const dotDmg = Math.max(1, st.power);
      player.hp = Math.max(0, player.hp - dotDmg);
      player.lastCombatAt = now;
      const dotColor = st.type === 'poison' ? '#4ade80' : st.type === 'bleed' ? '#f43f5e' : '#fb923c';
      fx.floatText(player.x, player.y - 0.35, `-${dotDmg} ${st.type.toUpperCase()}`, dotColor);
      if (player.hp <= 0) {
        if (!tryHaltGuildTrialBeforeDeath(player, world, region, fx)) {
          playerDied = true;
        }
      }
      dirtyHud = true;
    }
  }
  player.statuses = player.statuses.filter((s) => s.turns > 0.05);
  if (player.statuses.length !== prevStatusCount) dirtyHud = true;

  const derived = getDerivedStats(player);

  // Sync maxHP/maxMP/maxStamina smoothly with active buffs
  if (player.maxHp !== derived.maxHp || player.maxMp !== derived.maxMp || player.maxStamina !== derived.maxStamina) {
    player.maxHp = derived.maxHp;
    player.maxMp = derived.maxMp;
    player.maxStamina = derived.maxStamina;
    player.hp = Math.min(player.hp, player.maxHp);
    player.mp = Math.min(player.mp, player.maxMp);
    player.stamina = Math.min(player.stamina, player.maxStamina);
    dirtyHud = true;
  }

  // 2b) Tick Dash Charge Regen (5.0s base minus 0.1s per 10 Speed)
  const maxDashCharges = JOB_MAX_DASH_CHARGES[player.activeJob] ?? 1;
  if (typeof player.dashCharges !== 'number') {
    player.dashCharges = maxDashCharges;
  } else if (player.dashCharges > maxDashCharges) {
    player.dashCharges = maxDashCharges;
  }
  if (player.dashCharges < maxDashCharges) {
    const dashRegenSec = calcDashRegenSec(derived.speed);
    const prevBucket = Math.floor((player.dashRegenAccum || 0) * 5);
    player.dashRegenAccum = (player.dashRegenAccum || 0) + dt;
    if (player.dashRegenAccum >= dashRegenSec) {
      player.dashRegenAccum -= dashRegenSec;
      player.dashCharges = Math.min(maxDashCharges, player.dashCharges + 1);
      if (player.dashCharges >= maxDashCharges) player.dashRegenAccum = 0;
      dirtyHud = true;
    } else if (Math.floor(player.dashRegenAccum * 5) !== prevBucket) {
      dirtyHud = true;
    }
  } else {
    player.dashRegenAccum = 0;
  }

  // 3) Free Continuous Movement + Active Dash Burst (No Grid Lock!)
  const isRooted = hasStatus(player.statuses, 'stun') || hasStatus(player.statuses, 'freeze');
  let isMoving = false;
  if ((player.dashTimer || 0) > 0) {
    player.dashTimer = Math.max(0, (player.dashTimer || 0) - dt);
    const dvx = player.dashVx || 0;
    const dvy = player.dashVy || 0;
    const res = trySlideMove(region, player.x, player.y, dvx * dt, dvy * dt, 0.24);
    player.x = res.x;
    player.y = res.y;
    isMoving = res.moved;

    const subDash = getOffensiveSubWeaponDashVisual(player);
    rtState.dashGhostAccum += dt;
    if (rtState.dashGhostAccum >= 0.042) {
      rtState.dashGhostAccum = 0;
      rtState.dashAfterimages.push({
        x: player.x,
        y: player.y,
        facing: player.facing,
        createdAt: performance.now(),
        durationMs: 240,
        color: subDash.isOffensive ? subDash.color : JOBS[player.activeJob]?.accentColor || '#38bdf8',
      });
    }

    // Offensive Sub-Weapon Dash Collision Damage (38%-46% of normal attack, tight sub-weapon collision radius)
    if (subDash.isOffensive) {
      const dashAngle = Math.atan2(dvy, dvx);
      const baseOff = subDash.isMagic ? Math.max(derived.mag, derived.atk * 0.85) : derived.atk;
      const mult =
        subDash.special === 'crit_focus'
          ? 0.46
          : subDash.special === 'armor_shred'
          ? 0.44
          : subDash.special === 'bleed'
          ? 0.42
          : 0.38;
      const dashCrit = Math.random() * 100 < derived.critChance + (subDash.special === 'crit_focus' ? 18 : 0);
      const rawDashDmg = Math.max(3, Math.round(baseOff * mult * (dashCrit ? derived.critDamagePct / 100 : 1)));
      for (const mob of [...region.monsters]) {
        if (rtState.dashHitIds.includes(mob.id)) continue;
        const dMob = Math.hypot(mob.x - player.x, mob.y - player.y);
        if (dMob > 0.85 + (mob.tier === 'boss' ? 0.25 : 0.06)) continue;
        if (!hasLineOfSight(region, player.x, player.y, mob.x, mob.y)) continue;
        rtState.dashHitIds.push(mob.id);

        const dmgKind =
          subDash.special === 'poison_coat'
            ? 'poison'
            : subDash.special === 'curse'
              ? 'dark'
              : subDash.special === 'bonus_heal'
                ? 'holy'
                : subDash.isMagic
                  ? 'magic'
                  : 'physical';
        const hitRes = applyDamageToMonster(
          player,
          world,
          region,
          mob,
          rawDashDmg,
          dashCrit,
          dmgKind,
          fx,
          Math.cos(dashAngle) * 0.75,
          Math.sin(dashAngle) * 0.75
        );
        audio.slash();
        // Distinct per-sub-weapon collision animation & minor utility proc
        if (subDash.special === 'crit_focus') {
          rtState.slashArcs.push({
            id: `dhit1_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
            x: mob.x,
            y: mob.y,
            angle: dashAngle + 0.55,
            radius: 0.82,
            color: '#fbbf24',
            createdAt: performance.now(),
            durationMs: 185,
            spreadRad: Math.PI * 0.26,
            lineWidth: 4,
          });
          rtState.slashArcs.push({
            id: `dhit2_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
            x: mob.x,
            y: mob.y,
            angle: dashAngle - 0.55,
            radius: 0.82,
            color: '#fef08a',
            createdAt: performance.now(),
            durationMs: 185,
            spreadRad: Math.PI * 0.26,
            lineWidth: 3.2,
          });
        } else if (subDash.special === 'poison_coat') {
          fx.vfx(mob.x, mob.y, 'poison', '#4ade80', 0.85);
          if (!hitRes.killed && !hitRes.dodged) {
            applyStatus(mob.statuses, 'poison', 6, Math.max(5, Math.round(rawDashDmg * 0.3)));
          }
        } else if (subDash.special === 'bleed') {
          rtState.slashArcs.push({
            id: `dbleed_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
            x: mob.x,
            y: mob.y,
            angle: dashAngle,
            radius: 0.9,
            color: '#f43f5e',
            createdAt: performance.now(),
            durationMs: 200,
            spreadRad: Math.PI * 0.34,
            lineWidth: 4.5,
          });
          if (!hitRes.killed && !hitRes.dodged) {
            applyStatus(mob.statuses, 'bleed', 5.5, Math.max(5, Math.round(rawDashDmg * 0.3)));
          }
        } else if (subDash.special === 'armor_shred') {
          rtState.slashArcs.push({
            id: `dshred_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
            x: mob.x,
            y: mob.y,
            angle: 0,
            radius: 0.85,
            color: '#f97316',
            createdAt: performance.now(),
            durationMs: 200,
            fullCircle: true,
          });
          fx.vfx(mob.x, mob.y, 'fire', '#f97316', 0.8);
          if (!hitRes.killed && !hitRes.dodged) {
            applyStatus(mob.statuses, 'armor_break', 5, 16);
          }
        } else if (subDash.special === 'mp_spark') {
          rtState.slashArcs.push({
            id: `dmp_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
            x: mob.x,
            y: mob.y,
            angle: 0,
            radius: 0.85,
            color: '#38bdf8',
            createdAt: performance.now(),
            durationMs: 200,
            fullCircle: true,
          });
          const mpGain = Math.max(3, Math.round(player.maxMp * 0.04));
          player.mp = Math.min(player.maxMp, player.mp + mpGain);
          fx.vfx(player.x, player.y, 'heal', '#38bdf8', 0.68);
          fx.floatText(player.x, player.y - 0.65, `+${mpGain} MP`, '#38bdf8');
        } else if (subDash.special === 'curse') {
          fx.vfx(mob.x, mob.y, 'dark', '#c084fc', 0.88);
          if (!hitRes.killed && !hitRes.dodged) {
            applyStatus(mob.statuses, 'curse', 5, 14);
          }
        } else if (subDash.special === 'gold_luck') {
          fx.vfx(mob.x, mob.y, 'heal', '#facc15', 0.75);
          const bonusG = Math.max(2, Math.round(mob.level * 1.4));
          player.gold += bonusG;
          fx.floatText(mob.x, mob.y - 0.72, `+${bonusG}G`, '#facc15');
        } else if (subDash.special === 'bonus_heal') {
          rtState.slashArcs.push({
            id: `dheal_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
            x: mob.x,
            y: mob.y,
            angle: 0,
            radius: 0.85,
            color: '#fde047',
            createdAt: performance.now(),
            durationMs: 200,
            fullCircle: true,
          });
          const hpGain = Math.max(4, Math.round(player.maxHp * 0.04));
          player.hp = Math.min(player.maxHp, player.hp + hpGain);
          fx.vfx(player.x, player.y, 'heal', '#fde047', 0.68);
          fx.floatText(player.x, player.y - 0.65, `+${hpGain} HP`, '#4ade80');
        } else {
          rtState.slashArcs.push({
            id: `doff_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
            x: mob.x,
            y: mob.y,
            angle: dashAngle,
            radius: 0.82,
            color: subDash.color,
            createdAt: performance.now(),
            durationMs: 180,
            spreadRad: Math.PI * 0.3,
            lineWidth: 4,
          });
        }
        fx.floatText(mob.x, mob.y - 0.52, subDash.label, subDash.color);
        dirtyHud = true;
      }
    }

    if (player.dashTimer <= 0) {
      player.dashVx = 0;
      player.dashVy = 0;
      rtState.dashHitIds = [];
    }
  } else if (!isRooted && (moveVec.x !== 0 || moveVec.y !== 0)) {
    const mag = Math.hypot(moveVec.x, moveVec.y);
    const nx = moveVec.x / mag;
    const ny = moveVec.y / mag;
    const curMoveTile = region.tiles[Math.floor(player.y + 0.5)]?.[Math.floor(player.x + 0.5)];
    const inWater = curMoveTile === 'water' || curMoveTile === 'swamp_water';
    const moveSpeed =
      calcPlayerMoveSpeed(derived.speed, inWater, hasStatus(player.statuses, 'slow')) *
      worldEvent.playerMoveSpeedMult;
    const res = trySlideMove(region, player.x, player.y, nx * moveSpeed * dt, ny * moveSpeed * dt, 0.27);
    player.x = res.x;
    player.y = res.y;
    isMoving = res.moved;
    if (nx < -0.1) player.facing = 'left';
    else if (nx > 0.1) player.facing = 'right';
  }
  const nowAfterimage = performance.now();
  if (rtState.dashAfterimages.length > 0) {
    rtState.dashAfterimages = rtState.dashAfterimages.filter(
      (g) => nowAfterimage - g.createdAt < g.durationMs
    );
  }

  // Fog reveal on tile change (respects World Event vision radius modifier!)
  const curTileX = Math.floor(player.x + 0.5);
  const curTileY = Math.floor(player.y + 0.5);
  if (curTileX !== rtState.lastTileX || curTileY !== rtState.lastTileY) {
    rtState.lastTileX = curTileX;
    rtState.lastTileY = curTileY;
    const baseVision = hasStatus(player.statuses, 'night_vision') ? 8 : 6;
    const effectiveVision = Math.max(3, baseVision + worldEvent.visionRadiusDelta);
    revealFog(region, curTileX, curTileY, effectiveVision);
    dirtyHud = true;
  }

  // Hazard tiles
  if (rtState.hazardCooldown > 0) rtState.hazardCooldown -= dt;
  const stoodTile = region.tiles[curTileY]?.[curTileX];
  if (rtState.hazardCooldown <= 0) {
    if (stoodTile === 'swamp_water' && !hasStatus(player.statuses, 'poison')) {
      const mirePower = Math.max(6, Math.round(player.maxHp * 0.026));
      applyStatus(player.statuses, 'poison', 12, mirePower);
      fx.floatText(player.x, player.y - 0.4, `Mire Poison (-${scaleDotPower(mirePower)}/1.5s)!`, '#4ade80');
      rtState.hazardCooldown = 3.0;
    } else if (stoodTile === 'trap_spike') {
      const trapDmg = Math.max(5, Math.round(player.maxHp * 0.06));
      player.hp = Math.max(1, player.hp - trapDmg);
      player.lastCombatAt = now;
      fx.floatText(player.x, player.y - 0.4, `-${trapDmg} Spike!`, '#f87171');
      audio.hit();
      rtState.hazardCooldown = 1.6;
      dirtyHud = true;
    }
  }

  // Responsive portal check (steps cleanly onto edge portals + generous 1.05 tile trigger radius)
  const portalRes = tryTriggerRealtimePortal(player, world, fx, rtState, 1.05, false);
  if (portalRes.transitioned && portalRes.nextRegion) {
    return {
      inCombat: false,
      regenActive: true,
      campfireBoost: portalRes.nextRegion.isSafeZone,
      combatCooldownRemainingSec: 0,
      playerDied: false,
      transitionedRegion: true,
      dirtyHud: true,
    };
  }

  // 3b) Despawn uncollected ground loot after 60 seconds, then auto-pickup nearby drops
  if (region.groundDrops && region.groundDrops.length > 0) {
    const beforeDropCount = region.groundDrops.length;
    region.groundDrops = region.groundDrops.filter(
      (d) => now - (d.droppedAt || now) < GROUND_LOOT_DESPAWN_MS
    );
    if (region.groundDrops.length !== beforeDropCount) {
      dirtyHud = true;
    }
    if (region.groundDrops.length > 0 && pickupNearbyGroundLoot(player, world, 1.05, fx, true)) {
      dirtyHud = true;
    }
  }

  // 4) Real-Time Hunger & Thirst Drain (paused in safe towns; faster during exploration & combat)
  if (!region.isSafeZone) {
    rtState.hungerAccum += dt;
    if (rtState.hungerAccum >= 2.0) {
      rtState.hungerAccum -= 2.0;
      const moveFactor = isMoving ? 1.0 : 0.48;
      const combatExertion = now - (player.lastCombatAt || 0) < 5000 ? 1.35 : 1.0;
      const drainMult = worldEvent.survivalDrainMult;
      player.hunger = Math.max(0, player.hunger - 0.56 * moveFactor * combatExertion * drainMult);
      player.thirst = Math.max(0, player.thirst - 0.72 * moveFactor * combatExertion * drainMult);
      dirtyHud = true;
    }
  }

  // 5) Smooth 1-Point-at-a-Time Regeneration (Speed scales dynamically with Regen/sec + World Event!)
  //    - HP & MP wait 5s out of battle (2.5x near Campfire or Safe Town)
  //    - Stamina ALWAYS regenerates even during battle (74% rate in combat, 100% out of combat, 2.5x campfire/town)
  const regenStatus = getPlayerRegenState(player, region, now);
  const survivalPenalty = derived.isHungry || derived.isThirsty ? 0.35 : 1.0;
  const passives = getEquippedPassiveBonuses(player);
  const safeOrCampMult = regenStatus.campfireBoost ? CAMPFIRE_REGEN_MULT : 1.0;

  let regenChanged = false;
  // Stamina ticks +1 smoothly even inside battle (improved combat recovery for physical rotations)
  if (player.stamina < player.maxStamina) {
    const baseStmPerSec = Math.max(3.4, player.maxStamina * 0.056);
    const combatStmMult = regenStatus.inCombat ? 0.74 : 1.0;
    const stmRatePerSec = baseStmPerSec * safeOrCampMult * survivalPenalty * combatStmMult * worldEvent.staminaRegenMult;
    rtState.stmRegenAccum += stmRatePerSec * dt;
    while (rtState.stmRegenAccum >= 1.0 && player.stamina < player.maxStamina) {
      rtState.stmRegenAccum -= 1.0;
      player.stamina = Math.min(player.maxStamina, player.stamina + 1);
      regenChanged = true;
    }
  } else {
    rtState.stmRegenAccum = 0;
  }

  // HP & MP tick +1 smoothly when out of combat (or in safe zone)
  if (regenStatus.regenActive) {
    if (player.hp < player.maxHp) {
      const baseHpPerSec = Math.max(1.4, player.maxHp * 0.017) + (passives.flatHpRegen || 0) * 0.45;
      const hpRatePerSec = baseHpPerSec * safeOrCampMult * survivalPenalty * worldEvent.hpRegenMult;
      rtState.hpRegenAccum += hpRatePerSec * dt;
      while (rtState.hpRegenAccum >= 1.0 && player.hp < player.maxHp) {
        rtState.hpRegenAccum -= 1.0;
        player.hp = Math.min(player.maxHp, player.hp + 1);
        regenChanged = true;
      }
    } else {
      rtState.hpRegenAccum = 0;
    }

    const mpCap = regenStatus.campfireBoost
      ? player.maxMp
      : Math.max(player.mp, Math.round(player.maxMp * OUT_OF_BATTLE_MP_REGEN_CAP_RATIO));
    if (player.mp < mpCap) {
      const baseMpPerSec = Math.max(1.2, player.maxMp * 0.026) + (passives.flatMpRegen || 0) * 0.45;
      const mpRatePerSec = baseMpPerSec * safeOrCampMult * survivalPenalty * worldEvent.mpRegenMult;
      rtState.mpRegenAccum += mpRatePerSec * dt;
      while (rtState.mpRegenAccum >= 1.0 && player.mp < mpCap) {
        rtState.mpRegenAccum -= 1.0;
        player.mp = Math.min(mpCap, player.mp + 1);
        regenChanged = true;
      }
    } else {
      rtState.mpRegenAccum = 0;
    }
  } else {
    rtState.hpRegenAccum = 0;
    rtState.mpRegenAccum = 0;
  }
  if (regenChanged) dirtyHud = true;

  // 5b) Auto-Potion Survival System (HP% / MP% / Auto-Cleanse — never locks out on global potionCd!)
  if (rtState.autoHpPotCd > 0) rtState.autoHpPotCd = Math.max(0, rtState.autoHpPotCd - dt);
  if (rtState.autoMpPotCd > 0) rtState.autoMpPotCd = Math.max(0, rtState.autoMpPotCd - dt);
  if (rtState.autoCurePotCd > 0) rtState.autoCurePotCd = Math.max(0, rtState.autoCurePotCd - dt);
  if (player.hp > 0 && player.autoPotion && (player.potionCd || 0) <= 0.05) {
    const hpPct = (player.hp / Math.max(1, player.maxHp)) * 100;
    const mpPct = (player.mp / Math.max(1, player.maxMp)) * 100;
    const hasCurableDebuff = player.statuses.some(
      (s) =>
        s.type === 'poison' ||
        s.type === 'burn' ||
        s.type === 'bleed' ||
        s.type === 'curse' ||
        s.type === 'slow' ||
        s.type === 'armor_break'
    );

    let usedAutoPot = false;
    if (player.autoPotion.hpEnabled && rtState.autoHpPotCd <= 0 && hpPct <= player.autoPotion.hpThresholdPct) {
      if (tryAutoUsePotion(player, world, 'hp', fx)) {
        rtState.autoHpPotCd = 0.25;
        fx.floatText(player.x, player.y - 0.85, 'AUTO HP', '#4ade80');
        dirtyHud = true;
        usedAutoPot = true;
      } else {
        rtState.autoHpPotCd = 2.5; // No HP potions left in bag
      }
    }
    if (
      !usedAutoPot &&
      player.autoPotion.cureEnabled !== false &&
      rtState.autoCurePotCd <= 0 &&
      hasCurableDebuff
    ) {
      if (tryAutoUsePotion(player, world, 'cure', fx)) {
        rtState.autoCurePotCd = 0.35;
        fx.floatText(player.x, player.y - 0.85, 'AUTO CURE', '#86efac');
        dirtyHud = true;
        usedAutoPot = true;
      } else {
        rtState.autoCurePotCd = 2.5; // No matching cure potion in bag
      }
    }
    if (
      !usedAutoPot &&
      player.autoPotion.mpEnabled &&
      rtState.autoMpPotCd <= 0 &&
      mpPct <= player.autoPotion.mpThresholdPct
    ) {
      if (tryAutoUsePotion(player, world, 'mp', fx)) {
        rtState.autoMpPotCd = 0.25;
        fx.floatText(player.x, player.y - 0.85, 'AUTO MP', '#60a5fa');
        dirtyHud = true;
      } else {
        rtState.autoMpPotCd = 2.5; // No MP potions left in bag
      }
    }
  }

  // 6) Update Real-Time Projectiles
  const detonateFlaskAoe = (proj: RealtimeProjectile) => {
    const aoeRad = proj.aoeRadius || 1.8;
    fx.vfx(
      proj.x,
      proj.y,
      proj.damageType === 'poison' ? 'poison' : 'fire',
      proj.color,
      aoeRad * 0.78
    );
    const splashTargets = region.monsters.filter(
      (m) => Math.hypot(m.x - proj.x, m.y - proj.y) <= aoeRad && hasLineOfSight(region, proj.x, proj.y, m.x, m.y)
    );
    for (const t of splashTargets) {
      const res = applyDamageToMonster(player, world, region, t, proj.damage, !!proj.isCrit, proj.damageType, fx);
      if (!res.killed && proj.statusApply && Math.random() < proj.statusApply.chance) {
        applyStatus(t.statuses, proj.statusApply.type, proj.statusApply.turns, proj.statusApply.power);
        fx.floatText(t.x, t.y - 0.65, formatStatusValue(proj.statusApply.type, proj.statusApply.power), proj.color);
      }
    }
    if (splashTargets.length > 0) dirtyHud = true;
  };

  const aliveProjectiles: RealtimeProjectile[] = [];
  for (const proj of rtState.projectiles) {
    proj.life += dt;
    if (proj.life >= proj.maxLife) {
      if (proj.visualOnly) {
        if (proj.visualStyle === 'flask' || proj.aoeRadius) {
          fx.vfx(
            proj.x,
            proj.y,
            proj.damageType === 'poison' ? 'poison' : proj.damageType === 'ice' ? 'ice' : proj.damageType === 'dark' ? 'dark' : 'fire',
            proj.color,
            Math.max(0.65, (proj.aoeRadius || 1.1) * 0.72)
          );
        }
        continue;
      }
      if (proj.owner === 'player' && proj.visualStyle === 'flask' && proj.aoeRadius) {
        detonateFlaskAoe(proj);
      }
      continue;
    }
    proj.x += proj.vx * dt;
    proj.y += proj.vy * dt;

    const tx = Math.floor(proj.x + 0.5);
    const ty = Math.floor(proj.y + 0.5);
    if (tx < 0 || tx >= region.width || ty < 0 || ty >= region.height || isTileOpaqueWall(region.tiles[ty][tx])) {
      if (proj.visualOnly) {
        fx.vfx(
          proj.x,
          proj.y,
          proj.damageType === 'poison' ? 'poison' : proj.damageType === 'ice' ? 'ice' : proj.damageType === 'dark' ? 'dark' : 'fire',
          proj.color,
          proj.visualStyle === 'flask' || proj.aoeRadius ? Math.max(0.65, (proj.aoeRadius || 1.1) * 0.72) : 0.45
        );
        continue;
      }
      if (proj.owner === 'player' && proj.visualStyle === 'flask' && proj.aoeRadius) {
        detonateFlaskAoe(proj);
      } else {
        fx.vfx(proj.x, proj.y, 'fire', proj.color, 0.45);
      }
      continue;
    }

    if (proj.visualOnly) {
      const hitMob = region.monsters.find(
        (m) => Math.hypot(m.x - proj.x, m.y - proj.y) <= proj.radius + (m.tier === 'boss' ? 0.58 : 0.4)
      );
      if (hitMob) {
        fx.vfx(
          proj.x,
          proj.y,
          proj.damageType === 'poison' ? 'poison' : proj.damageType === 'ice' ? 'ice' : proj.damageType === 'dark' ? 'dark' : 'fire',
          proj.color,
          proj.aoeRadius ? proj.aoeRadius * 0.68 : 0.62
        );
        continue;
      }
      aliveProjectiles.push(proj);
      continue;
    }

    if (proj.owner === 'player' || proj.owner === 'ally') {
      const hitMob = region.monsters.find(
        (m) =>
          (!proj.hitIds || !proj.hitIds.includes(m.id)) &&
          Math.hypot(m.x - proj.x, m.y - proj.y) <= proj.radius + (m.tier === 'boss' ? 0.58 : 0.4)
      );
      if (hitMob) {
        fx.vfx(
          proj.x,
          proj.y,
          proj.damageType === 'ice' ? 'ice' : proj.damageType === 'dark' ? 'dark' : 'fire',
          proj.color,
          proj.aoeRadius ? proj.aoeRadius * 0.68 : 0.68
        );
        const splashTargets = proj.aoeRadius
          ? region.monsters.filter((m) => Math.hypot(m.x - proj.x, m.y - proj.y) <= proj.aoeRadius!)
          : [hitMob];
        for (const t of splashTargets) {
          const res = applyDamageToMonster(player, world, region, t, proj.damage, !!proj.isCrit, proj.damageType, fx);
          if (proj.special === 'drain' && res.totalDealt > 0) {
            const healAmt = Math.max(3, Math.round(res.totalDealt * 0.42));
            player.hp = Math.min(player.maxHp, player.hp + healAmt);
            fx.floatText(player.x, player.y - 0.55, `+${healAmt} HP`, '#4ade80');
          }
          if (proj.special === 'gold_steal' && res.totalDealt > 0) {
            const stolen = Math.max(3, Math.round(t.level * 2.5 + derived.luk * 0.4));
            player.gold += stolen;
            fx.floatText(t.x, t.y - 0.6, `+${stolen}G`, '#facc15');
          }
          if (!res.killed && proj.statusApply && Math.random() < proj.statusApply.chance) {
            applyStatus(t.statuses, proj.statusApply.type, proj.statusApply.turns, proj.statusApply.power);
            fx.floatText(t.x, t.y - 0.65, formatStatusValue(proj.statusApply.type, proj.statusApply.power), '#fbbf24');
          }
          if (!res.killed && proj.secondaryStatusApply && Math.random() < proj.secondaryStatusApply.chance) {
            applyStatus(t.statuses, proj.secondaryStatusApply.type, proj.secondaryStatusApply.turns, proj.secondaryStatusApply.power);
            fx.floatText(t.x, t.y - 0.92, formatStatusValue(proj.secondaryStatusApply.type, proj.secondaryStatusApply.power), '#f97316');
          }
          // Ranged player basic attacks also trigger Sub-Weapon follow-ups & special procs!
          if (proj.owner === 'player' && proj.isBasicAttack && !proj.aoeRadius && !res.killed && !res.dodged) {
            const pLen = Math.hypot(proj.vx, proj.vy) || 1;
            triggerSubWeaponFollowUp(
              player,
              world,
              region,
              t,
              proj.damage,
              proj.damageType === 'physical' ? 'physical' : 'magic',
              proj.vx / pLen,
              proj.vy / pLen,
              fx,
              rtState
            );
          }
        }
        dirtyHud = true;
        if ((proj.pierceLeft || 0) > 0 && !proj.aoeRadius) {
          proj.pierceLeft! -= 1;
          proj.hitIds = [...(proj.hitIds || []), hitMob.id];
          aliveProjectiles.push(proj);
        }
        continue;
      }
    } else if (proj.owner === 'enemy') {
      if (Math.hypot(player.x - proj.x, player.y - proj.y) <= proj.radius + 0.36) {
        fx.vfx(proj.x, proj.y, proj.damageType === 'fire' ? 'fire' : proj.damageType === 'ice' ? 'ice' : 'dark', proj.color, 0.68);
        const died = applyDamageToPlayer(
          player,
          world,
          region,
          proj.damage,
          proj.sourceName || 'Enemy Attack',
          proj.damageType !== 'physical',
          fx
        );
        if (!died && proj.statusApply && Math.random() < proj.statusApply.chance) {
          applyStatus(player.statuses, proj.statusApply.type, proj.statusApply.turns, proj.statusApply.power);
          fx.floatText(player.x, player.y - 0.65, formatStatusValue(proj.statusApply.type, proj.statusApply.power), proj.color);
        }
        dirtyHud = true;
        if (died) playerDied = true;
        continue;
      }
      // Enemy projectiles can also strike active Party Allies blocking the line of fire!
      const hitAlly = player.allies.find(
        (al) => al.hp > 0 && Math.hypot(al.x - proj.x, al.y - proj.y) <= proj.radius + 0.34
      );
      if (hitAlly) {
        fx.vfx(proj.x, proj.y, proj.damageType === 'fire' ? 'fire' : proj.damageType === 'ice' ? 'ice' : 'dark', proj.color, 0.58);
        applyDamageToAlly(hitAlly, Math.round(proj.damage * 0.78), proj.damageType !== 'physical', fx);
        dirtyHud = true;
        continue;
      }
    }

    aliveProjectiles.push(proj);
  }
  rtState.projectiles = aliveProjectiles;

  // 7) Update Slash Arcs & Bespoke Skill Animation Effects
  const perfNow = performance.now();
  rtState.slashArcs = rtState.slashArcs.filter((a) => perfNow - a.createdAt < a.durationMs);
  rtState.skillEffects = rtState.skillEffects.filter((e) => perfNow - e.createdAt < e.durationMs);
  if (rtState.activeSkillAnim && perfNow - rtState.activeSkillAnim.startedAt >= rtState.activeSkillAnim.durationMs) {
    rtState.activeSkillAnim = null;
  }

  // 7b) Update Active Boss & Mini-Boss Area Hazard Zones (constant reliable area damage to player & allies!)
  if (rtState.hazardZones.length > 0) {
    const aliveZones: RealtimeHazardZone[] = [];
    for (const z of rtState.hazardZones) {
      if (z.regionId !== player.regionId) continue;
      z.elapsed += dt;
      while (z.elapsed >= z.nextTickAt && z.nextTickAt <= z.duration + 0.001) {
        z.ticksFired += 1;
        z.nextTickAt += z.tickInterval;
        const hitDmg = z.ticksFired === 1 ? z.initialDamage : z.tickDamage;
        if (player.hp > 0 && isPointInHazardZone(player.x, player.y, z)) {
          const died = applyDamageToPlayer(
            player,
            world,
            region,
            hitDmg,
            z.sourceName,
            z.isMagic,
            fx,
            false // Area skills always consistently hit anyone standing in the danger zone!
          );
          if (!died && z.ticksFired === 1 && z.statusApply && Math.random() < z.statusApply.chance) {
            applyStatus(player.statuses, z.statusApply.type, z.statusApply.turns, z.statusApply.power);
            fx.floatText(player.x, player.y - 0.68, formatStatusValue(z.statusApply.type, z.statusApply.power), z.color);
          }
          dirtyHud = true;
          if (died) playerDied = true;
        }
        for (const al of player.allies) {
          if (al.hp > 0 && isPointInHazardZone(al.x, al.y, z)) {
            applyDamageToAlly(al, Math.round(hitDmg * 0.65), z.isMagic, fx);
            dirtyHud = true;
          }
        }
      }
      if (z.elapsed < z.duration) {
        aliveZones.push(z);
      }
    }
    rtState.hazardZones = aliveZones;
  }

  // 8) Update Monsters (Passive vs Aggressive AI, Boss 5% Base Shield Regen, Non-Regen Skill Shield, Real-Time Attacks)
  const playerStealthed = hasStatus(player.statuses, 'stealth');
  const mobsSnapshot = [...region.monsters];
  for (const mob of mobsSnapshot) {
    if (!region.monsters.includes(mob) || mob.hp <= 0) continue;

    // Tick mob statuses & DoTs
    mob.dotAccum = (mob.dotAccum || 0) + dt;
    const mobDotTick = mob.dotAccum >= 1.5;
    if (mobDotTick) mob.dotAccum -= 1.5;

    for (const st of mob.statuses) {
      st.turns = Math.max(0, st.turns - dt);
      if (mobDotTick && (st.type === 'burn' || st.type === 'poison' || st.type === 'bleed')) {
        const res = applyDamageToMonster(player, world, region, mob, Math.max(1, st.power), false, st.type, fx, 0, 0, false);
        if (res.killed) break;
      }
    }
    if (mob.hp <= 0 && !mob.isTrainingDummy) continue;
    mob.statuses = mob.statuses.filter((s) => s.turns > 0.05);

    // Live Training Dummy: stays rooted, never fights back, resets HP & DPS meter after 4.5s idle
    if (mob.isTrainingDummy) {
      mob.alerted = false;
      if (mob.dummyLastHitAt && now - mob.dummyLastHitAt > 4500) {
        mob.hp = mob.maxHp;
        mob.dummyTotalDmg = 0;
        mob.dummyHitCount = 0;
        mob.dummyFirstHitAt = undefined;
        mob.dummyLastHitAt = undefined;
      }
      continue;
    }

    const curseSt = mob.statuses.find((s) => s.type === 'curse');
    const curseDmgMult = curseSt ? Math.max(0.55, 1 - (curseSt.power || 18) / 100) : 1.0;
    const slowSt = mob.statuses.find((s) => s.type === 'slow');
    const mobTile = region.tiles[Math.floor(mob.y + 0.5)]?.[Math.floor(mob.x + 0.5)];
    const mobWaterMult = mobTile === 'water' || mobTile === 'swamp_water' ? WATER_MOVE_SPEED_MULT : 1.0;
    const slowMoveMult = (slowSt ? 0.65 : 1.0) * mobWaterMult * worldEvent.mobMoveSpeedMult;
    const slowCdMult = slowSt ? 1.35 : 1.0;

    // Boss & Mini-Boss Innate Base Shield Regeneration (capped at 15% of maxShield)
    // IMPORTANT: ONLY innate `mob.shield` regenerates. `mob.skillShield` NEVER regenerates!
    if ((mob.tier === 'boss' || mob.tier === 'elite') && (mob.maxShield || 0) > 0) {
      const shieldRegenCap = Math.max(1, Math.round(mob.maxShield! * BOSS_SHIELD_REGEN_MAX_RATIO));
      if ((mob.shield || 0) < shieldRegenCap) {
        const shieldPtsPerSec =
          Math.max(0.8, (mob.maxShield! * BOSS_SHIELD_REGEN_PCT) / BOSS_SHIELD_REGEN_INTERVAL_SEC) *
          worldEvent.mobRegenMult;
        mob.shieldRegenAccum = (mob.shieldRegenAccum || 0) + shieldPtsPerSec * dt;
        while (mob.shieldRegenAccum >= 1.0 && (mob.shield || 0) < shieldRegenCap) {
          mob.shieldRegenAccum -= 1.0;
          mob.shield = Math.min(shieldRegenCap, (mob.shield || 0) + 1);
        }
      } else {
        mob.shieldRegenAccum = 0;
      }
    }

    // CC check
    if (hasStatus(mob.statuses, 'stun') || hasStatus(mob.statuses, 'freeze')) {
      mob.windupTimer = 0;
      continue;
    }

    if (mob.skillCooldown > 0) mob.skillCooldown = Math.max(0, mob.skillCooldown - dt);
    if ((mob.specialSkillCd || 0) > 0) mob.specialSkillCd = Math.max(0, (mob.specialSkillCd || 0) - dt);
    if ((mob.attackCd || 0) > 0) mob.attackCd = Math.max(0, (mob.attackCd || 0) - dt);
    if ((mob.reaggroLock || 0) > 0) mob.reaggroLock = Math.max(0, (mob.reaggroLock || 0) - dt);

    const distToPlayer = Math.hypot(player.x - mob.x, player.y - mob.y);
    const distFromHome = Math.hypot(mob.x - mob.homeX, mob.y - mob.homeY);
    const isAggressive = (mob.behavior || 'aggressive') === 'aggressive' || mob.tier !== 'normal';
    const isRangedMob = mob.range > 1 || mob.ai === 'ranged' || mob.ai === 'caster';
    const isBossOrElite = mob.tier === 'boss' || mob.tier === 'elite';
    // Distinct trigger ranges: NO mob chases unless player enters its detection range AND has unobstructed Line of Sight!
    const baseAggroRange =
      mob.tier === 'boss' ? 7.5 : mob.tier === 'elite' ? 6.8 : isRangedMob ? 6.2 : 5.6;
    const aggroRange = Math.max(3.6, baseAggroRange + worldEvent.mobAggroBonus);
    const chaseBreakDist = mob.tier === 'boss' ? 12.5 : 10.5;
    const arenaLeash = mob.tier === 'boss' ? 14.0 : 12.0;
    const canSeePlayer = distToPlayer <= 14.0 && hasLineOfSight(region, mob.x, mob.y, player.x, player.y);

    // Aggro detection: blocked by walls/buildings (cannot detect player on the other side of a wall)
    const canReaggro = !isBossOrElite || ((mob.reaggroLock || 0) <= 0 && distFromHome <= arenaLeash - 2.0);
    if (!mob.alerted && isAggressive && !playerStealthed && canReaggro && distToPlayer <= aggroRange && canSeePlayer) {
      mob.alerted = true;
      mob.returningHome = false;
    }

    // Disengage rules:
    // - Boss & Mini-Boss: strictly bounded chase & arena range (cannot chase 1 full map; reaggroLock prevents boundary jitter)
    // - Normal mobs: once triggered inside aggroRange, chase across the entire 1 map (only disengaging on Stealth)
    if (mob.alerted && !mob.guildTrial) {
      if (isBossOrElite && (playerStealthed || distToPlayer > chaseBreakDist || distFromHome > arenaLeash)) {
        mob.alerted = false;
        mob.returningHome = distFromHome > 1.8;
        mob.windupTimer = 0;
        mob.lungeTimer = 0;
        mob.castSkill = undefined;
        mob.reaggroLock = playerStealthed ? 1.6 : 2.6;
      } else if (!isBossOrElite && playerStealthed) {
        mob.alerted = false;
        mob.returningHome = false;
        mob.homeX = mob.x;
        mob.homeY = mob.y;
        mob.windupTimer = 0;
        mob.lungeTimer = 0;
        mob.castSkill = undefined;
      }
    }

    if (!mob.alerted) {
      // Smooth hysteresis patrol around home point (eliminates rapid left-right boundary glitching!)
      if (distFromHome > 3.2) {
        mob.returningHome = true;
      } else if (distFromHome <= 1.2) {
        mob.returningHome = false;
      }

      if (mob.returningHome && distFromHome > 0.25) {
        const hx = (mob.homeX - mob.x) / distFromHome;
        const hy = (mob.homeY - mob.y) / distFromHome;
        const returnSpd = 3.6 * slowMoveMult;
        const step = trySlideMove(region, mob.x, mob.y, hx * returnSpd * dt, hy * returnSpd * dt, 0.25);
        mob.x = step.x;
        mob.y = step.y;
        if (!step.moved) {
          mob.returningHome = false;
          mob.wanderDx = 0;
          mob.wanderDy = 0;
          mob.wanderTimer = 1.2 + Math.random() * 1.4;
        }
      } else {
        mob.wanderTimer = (mob.wanderTimer || 0) - dt;
        if (mob.wanderTimer <= 0) {
          mob.wanderTimer = 1.8 + Math.random() * 2.4;
          if (Math.random() < 0.48) {
            mob.wanderDx = 0;
            mob.wanderDy = 0;
          } else if (distFromHome > 1.7) {
            // Gently bias direction back toward home so mob doesn't bump the boundary
            const toHomeAngle = Math.atan2(mob.homeY - mob.y, mob.homeX - mob.x);
            const jitter = (Math.random() - 0.5) * 1.1;
            mob.wanderDx = Math.cos(toHomeAngle + jitter);
            mob.wanderDy = Math.sin(toHomeAngle + jitter);
          } else {
            const a = Math.random() * Math.PI * 2;
            mob.wanderDx = Math.cos(a);
            mob.wanderDy = Math.sin(a);
          }
        }
        if (mob.wanderDx || mob.wanderDy) {
          const wanderSpd = 1.87 * slowMoveMult;
          const step = trySlideMove(region, mob.x, mob.y, (mob.wanderDx || 0) * wanderSpd * dt, (mob.wanderDy || 0) * wanderSpd * dt, 0.25);
          mob.x = step.x;
          mob.y = step.y;
          if (!step.moved) {
            // Stop cleanly instead of vibrating against walls/trees
            mob.wanderDx = 0;
            mob.wanderDy = 0;
            mob.wanderTimer = 0.9 + Math.random() * 1.3;
          }
        }
      }
      continue;
    }

    // Active Lunge / Charge Dash motion for melee predators & charging bosses
    if ((mob.lungeTimer || 0) > 0) {
      mob.lungeTimer! -= dt;
      const step = trySlideMove(region, mob.x, mob.y, (mob.lungeVx || 0) * slowMoveMult * dt, (mob.lungeVy || 0) * slowMoveMult * dt, 0.25);
      mob.x = step.x;
      mob.y = step.y;
      if (mob.lungeTimer! <= 0) {
        mob.lungeNoHit = false;
      }
      if (!mob.lungeNoHit && Math.hypot(player.x - mob.x, player.y - mob.y) <= 1.55 && hasLineOfSight(region, mob.x, mob.y, player.x, player.y)) {
        mob.lungeTimer = 0;
        const lungeDmg = Math.max(1, Math.round(mob.atk * 1.24 * curseDmgMult));
        const died = applyDamageToPlayer(player, world, region, lungeDmg, `${mob.name} Lunge`, false, fx);
        if (!died) applyMobOnHitDebuff(mob, player, fx, world);
        rtState.slashArcs.push({
          id: `mlunge_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
          x: mob.x,
          y: mob.y,
          angle: Math.atan2(player.y - mob.y, player.x - mob.x),
          radius: 1.75,
          color: '#f87171',
          createdAt: performance.now(),
          durationMs: 220,
        });
        dirtyHud = true;
        if (died) playerDied = true;
      }
      continue;
    }

    // Helper for spawning enemy projectile fans & radial rings
    const fireMobProjectilePattern = (
      count: number,
      spreadDeg: number,
      speed: number,
      dmgMult: number,
      radial360 = false,
      styleOverride?: ProjectileVisualStyle,
      colorOverride?: string,
      angleOverride?: number
    ) => {
      const baseAngle = angleOverride !== undefined ? angleOverride : Math.atan2(player.y - mob.y, player.x - mob.x);
      const isMagicMob = mob.mag > 0 || mob.ai === 'caster';
      const tid = mob.templateId;
      const damageType: RealtimeProjectile['damageType'] =
        /fire|magma|cinder|molten|pyre|brimstone|obsidian_dragon|salamander|caldera/i.test(tid)
          ? 'fire'
          : /frost|snow|glacial|prism|crystal/i.test(tid)
            ? 'ice'
            : /swamp|mire|spore|spider|scorpion|myconid|bog|canopy|dread/i.test(tid)
              ? 'poison'
              : /storm|thunder|tempest/i.test(tid)
                ? 'lightning'
                : /lich|wraith|void|umbral|vampire|necromancer|abyssal|cursed|shadow/i.test(tid)
                  ? 'dark'
                  : isMagicMob
                    ? 'magic'
                    : 'physical';
      const visualStyle: ProjectileVisualStyle =
        styleOverride ||
        (damageType === 'fire'
          ? 'fireball'
          : damageType === 'ice'
            ? 'ice_shard'
            : damageType === 'poison'
              ? 'venom_spit'
              : damageType === 'lightning'
                ? 'lightning'
                : damageType === 'dark'
                  ? 'dark_orb'
                  : !isMagicMob
                    ? 'arrow'
                    : 'orb');
      const color =
        colorOverride ||
        (damageType === 'fire'
          ? '#fb923c'
          : damageType === 'ice'
            ? '#38bdf8'
            : damageType === 'poison'
              ? '#4ade80'
              : damageType === 'lightning'
                ? '#facc15'
                : damageType === 'dark'
                  ? '#c084fc'
                  : !isMagicMob
                    ? '#f59e0b'
                    : '#e879f9');
      const rawBase = isMagicMob ? Math.max(mob.mag, mob.atk * 0.85) : mob.atk;
      const dmg = Math.max(2, Math.round(rawBase * dmgMult * curseDmgMult * (0.94 + Math.random() * 0.14)));
      const spreadRad = (spreadDeg * Math.PI) / 180;
      const rangeDist = mob.tier === 'boss' ? 11.5 : mob.tier === 'elite' ? 9.8 : 8.5;

      const tplOnHit = MONSTER_TEMPLATES[mob.templateId]?.statusOnHit;
      const projStatusApply: RealtimeProjectile['statusApply'] = tplOnHit
        ? {
            type: tplOnHit.type,
            turns:
              tplOnHit.type === 'stun' || tplOnHit.type === 'freeze'
                ? Math.min(2.0, Math.max(1.3, tplOnHit.turns * 0.85))
                : Math.min(14, Math.max(9.5, tplOnHit.turns * 2.6)),
            power:
              tplOnHit.type === 'poison' || tplOnHit.type === 'burn' || tplOnHit.type === 'bleed'
                ? Math.max(6, Math.round((tplOnHit.power || 4) * 1.55 + mob.level * 0.42))
                : Math.max(18, Math.round((tplOnHit.power || 14) * 1.3)),
            chance: Math.min(0.75, Math.max(0.32, tplOnHit.chance * 1.15)),
          }
        : damageType === 'poison'
          ? { type: 'poison', turns: 12, power: Math.max(6, Math.round(mob.level * 0.85 + 3)), chance: 0.45 }
          : damageType === 'fire'
            ? { type: 'burn', turns: 10, power: Math.max(6, Math.round(mob.level * 0.8 + 3)), chance: 0.4 }
            : damageType === 'ice'
              ? { type: 'slow', turns: 7.5, power: 35, chance: 0.45 }
              : damageType === 'dark'
                ? { type: 'curse', turns: 10, power: 20, chance: 0.35 }
                : undefined;

      for (let i = 0; i < count; i++) {
        const a = radial360
          ? baseAngle + (Math.PI * 2 * i) / count
          : count === 1
            ? baseAngle
            : baseAngle - spreadRad / 2 + (spreadRad * i) / (count - 1);
        rtState.projectiles.push({
          id: `ep_${Date.now()}_${i}_${Math.random().toString(36).slice(2, 5)}`,
          owner: 'enemy',
          x: mob.x + Math.cos(a) * 0.42,
          y: mob.y + Math.sin(a) * 0.42,
          vx: Math.cos(a) * speed,
          vy: Math.sin(a) * speed,
          damage: dmg,
          damageType,
          color,
          radius: mob.tier === 'boss' ? 0.42 : 0.35,
          life: 0,
          maxLife: rangeDist / speed,
          visualStyle,
          statusApply: projStatusApply,
          sourceMobId: mob.id,
          sourceName: mob.name,
        });
      }
    };

    // ALERTED COMBAT AI
    // 1) Shield Skill cast for Shield-Bearing Mobs & Bosses/Elites -> grants NON-REGENERATING `skillShield`!
    const shieldProfile = SHIELD_BEARER_MOB_PROFILES[mob.templateId];
    if (
      !mob.castSkill &&
      mob.skillCooldown <= 0 &&
      (mob.skillShield || 0) <= 0 &&
      (shieldProfile || mob.tier === 'boss' || mob.tier === 'elite') &&
      (mob.hp < mob.maxHp * 0.88 || distToPlayer <= 5.5)
    ) {
      const basePct = shieldProfile?.shieldPct ?? (mob.tier === 'boss' ? 0.25 : 0.2);
      const gain = calcMobSkillShieldAmount(mob.maxHp, mob.tier, basePct);
      mob.skillShield = gain;
      mob.maxSkillShield = gain;
      mob.skillCooldown = mob.tier === 'boss' ? 10.5 : 13.0;
      if (shieldProfile?.defBuffPct) {
        applyStatus(mob.statuses, 'buff_def', 12, shieldProfile.defBuffPct);
      }
      audio.magic();
      fx.vfx(mob.x, mob.y, 'ice', shieldProfile?.color || '#38bdf8', 1.3);
      fx.floatText(mob.x, mob.y - 0.68, `${shieldProfile?.skillName || 'Aegis Barrier'} +${gain}`, '#7dd3fc', true);
      continue;
    }

    // Attack speed multipliers: Ranged mobs +15% faster, Melee mobs +25% faster
    const mobAtkSpeedMult = isRangedMob ? 1.15 : 1.25;

    // Active Boss / Mini-Boss Skill Casting (2.0–2.6s channel -> unleashes Constant Active Area Zone + VFX!)
    if (mob.castSkill) {
      mob.castSkill.castRemaining -= dt;
      if (mob.castSkill.castRemaining > 0) {
        continue; // Boss stands channeling while the ground warning zone fills up
      }
      const cs = mob.castSkill;
      mob.castSkill = undefined;
      const isMagicMob = mob.mag > 0 || mob.ai === 'caster';
      const rawOffense = isMagicMob ? Math.max(mob.mag, mob.atk * 0.9) : mob.atk;
      const theme = getMobHazardTheme(mob, cs.kind === 'boss_charge' || cs.kind === 'elite_slam');

      const spawnAreaZone = (
        initialMult: number,
        tickMult: number,
        duration: number,
        tickInterval: number,
        labelText: string,
        forcePhysical = false
      ) => {
        const initDmg = Math.max(2, Math.round(rawOffense * initialMult * curseDmgMult));
        const tickDmg = Math.max(2, Math.round(rawOffense * tickMult * curseDmgMult));
        const zone: RealtimeHazardZone = {
          id: `hz_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          regionId: player.regionId,
          kind: cs.kind,
          shape: cs.shape,
          x: mob.x,
          y: mob.y,
          angle: cs.angle,
          range: cs.range,
          spreadDeg: cs.spreadDeg,
          laneWidth: cs.laneWidth,
          color: cs.color || theme.color,
          element: theme.element,
          sourceName: `${mob.name} ${labelText}`,
          initialDamage: initDmg,
          tickDamage: tickDmg,
          isMagic: forcePhysical ? false : theme.isMagic,
          statusApply: theme.statusApply,
          elapsed: 0,
          duration,
          tickInterval,
          nextTickAt: 0,
          ticksFired: 0,
          createdAt: performance.now(),
        };
        // Trigger immediate Frame-0 impact cleanly so detonation hits right on cue
        zone.ticksFired = 1;
        zone.nextTickAt = tickInterval;
        if (player.hp > 0 && isPointInHazardZone(player.x, player.y, zone)) {
          const died = applyDamageToPlayer(
            player,
            world,
            region,
            zone.initialDamage,
            zone.sourceName,
            zone.isMagic,
            fx,
            false
          );
          if (!died && zone.statusApply && Math.random() < zone.statusApply.chance) {
            applyStatus(player.statuses, zone.statusApply.type, zone.statusApply.turns, zone.statusApply.power);
            fx.floatText(player.x, player.y - 0.68, formatStatusValue(zone.statusApply.type, zone.statusApply.power), zone.color);
          }
          dirtyHud = true;
          if (died) playerDied = true;
        }
        rtState.hazardZones.push(zone);
      };

      if (cs.kind === 'boss_nova') {
        spawnAreaZone(1.24, 0.68, 1.55, 0.5, 'Cataclysm Nova');
        audio.magic();
        fx.shake(7);
        fx.vfx(mob.x, mob.y, theme.element === 'ice' ? 'ice' : theme.element === 'fire' ? 'fire' : theme.element === 'lightning' ? 'lightning' : theme.element === 'poison' ? 'poison' : 'dark', cs.color, 2.2);
        fx.floatText(mob.x, mob.y - 0.82, 'CATACLYSM NOVA!', '#fda4af', true);
        mob.specialSkillCd = 5.6 / mobAtkSpeedMult;
        mob.attackCd = Math.max(mob.attackCd || 0, (1.05 / mobAtkSpeedMult) * slowCdMult);
      } else if (cs.kind === 'boss_barrage') {
        spawnAreaZone(1.18, 0.65, 1.55, 0.5, 'Barrage Volley');
        audio.magic();
        fx.shake(5.5);
        fx.vfx(mob.x, mob.y, theme.element === 'ice' ? 'ice' : theme.element === 'lightning' ? 'lightning' : theme.element === 'poison' ? 'poison' : 'fire', cs.color, 1.65);
        fx.floatText(mob.x, mob.y - 0.82, 'BARRAGE VOLLEY!', '#fbbf24', true);
        mob.specialSkillCd = 4.9 / mobAtkSpeedMult;
        mob.attackCd = Math.max(mob.attackCd || 0, (1.0 / mobAtkSpeedMult) * slowCdMult);
      } else if (cs.kind === 'boss_charge') {
        spawnAreaZone(1.28, 0.66, 1.4, 0.45, 'Titan Charge', true);
        mob.lungeTimer = 0.42;
        mob.lungeVx = Math.cos(cs.angle) * 13.8;
        mob.lungeVy = Math.sin(cs.angle) * 13.8;
        mob.lungeNoHit = true; // Lane hazard zone handles exact, reliable damage along the corridor
        audio.slash();
        fx.shake(6.5);
        fx.vfx(mob.x, mob.y, 'fire', cs.color, 1.55);
        fx.floatText(mob.x, mob.y - 0.78, 'TITAN CHARGE!', '#f97316', true);
        mob.specialSkillCd = 5.6 / mobAtkSpeedMult;
        mob.attackCd = Math.max(mob.attackCd || 0, (1.05 / mobAtkSpeedMult) * slowCdMult);
      } else if (cs.kind === 'elite_barrage') {
        spawnAreaZone(1.16, 0.62, 1.4, 0.48, 'Elite Barrage');
        audio.magic();
        fx.shake(4.5);
        fx.vfx(mob.x, mob.y, theme.element === 'ice' ? 'ice' : theme.element === 'poison' ? 'poison' : 'fire', cs.color, 1.45);
        fx.floatText(mob.x, mob.y - 0.75, 'ELITE BARRAGE!', '#e879f9', true);
        mob.specialSkillCd = 5.4 / mobAtkSpeedMult;
        mob.attackCd = Math.max(mob.attackCd || 0, (0.95 / mobAtkSpeedMult) * slowCdMult);
      } else if (cs.kind === 'elite_slam') {
        spawnAreaZone(1.22, 0.62, 1.35, 0.45, 'Quake Slam', true);
        audio.slash();
        fx.shake(5.0);
        fx.vfx(mob.x, mob.y, 'fire', cs.color, 1.75);
        fx.floatText(mob.x, mob.y - 0.75, 'QUAKE SLAM!', '#fb923c', true);
        mob.specialSkillCd = 6.0 / mobAtkSpeedMult;
        mob.attackCd = (1.0 / mobAtkSpeedMult) * slowCdMult;
      }
      continue;
    }

    // 2) Type-Specific Active Mob Skills (Boss & Mini-Boss enter 2–3s Telegraphed Casting!)
    if ((mob.specialSkillCd || 0) <= 0 && (mob.windupTimer || 0) <= 0) {
      if (mob.tier === 'boss' && distToPlayer <= 8.5) {
        const lockedAngle = Math.atan2(player.y - mob.y, player.x - mob.x);
        const roll = Math.random();
        const theme = getMobHazardTheme(mob, false);
        if (isRangedMob || roll < 0.65) {
          if (roll < 0.48) {
            const novaCount = mob.level >= 20 ? 12 : 10;
            mob.castSkill = {
              kind: 'boss_nova',
              label: 'CATACLYSM NOVA',
              shape: 'circle',
              castRemaining: 2.6,
              castTotal: 2.6,
              angle: lockedAngle,
              range: 6.0,
              projCount: novaCount,
              color: theme.color,
            };
            fx.floatText(mob.x, mob.y - 0.8, 'CASTING: CATACLYSM NOVA!', '#fda4af', true);
          } else {
            mob.castSkill = {
              kind: 'boss_barrage',
              label: 'BARRAGE VOLLEY',
              shape: 'fan',
              castRemaining: 2.2,
              castTotal: 2.2,
              angle: lockedAngle,
              range: 10.5,
              spreadDeg: 68,
              projCount: 7,
              color: theme.color,
            };
            fx.floatText(mob.x, mob.y - 0.8, 'CASTING: BARRAGE VOLLEY!', '#fbbf24', true);
          }
          audio.magic();
          continue;
        } else {
          mob.castSkill = {
            kind: 'boss_charge',
            label: 'TITAN CHARGE',
            shape: 'lane',
            castRemaining: 2.4,
            castTotal: 2.4,
            angle: lockedAngle,
            range: 5.8,
            laneWidth: 1.15,
            color: '#f97316',
          };
          audio.magic();
          fx.floatText(mob.x, mob.y - 0.8, 'CASTING: TITAN CHARGE!', '#fb923c', true);
          continue;
        }
      } else if (mob.tier === 'elite' && distToPlayer <= 7.5) {
        const lockedAngle = Math.atan2(player.y - mob.y, player.x - mob.x);
        const theme = getMobHazardTheme(mob, !isRangedMob);
        if (isRangedMob) {
          mob.castSkill = {
            kind: 'elite_barrage',
            label: 'ELITE BARRAGE',
            shape: 'fan',
            castRemaining: 2.0,
            castTotal: 2.0,
            angle: lockedAngle,
            range: 9.2,
            spreadDeg: 52,
            projCount: 5,
            color: theme.color,
          };
          audio.magic();
          fx.floatText(mob.x, mob.y - 0.74, 'CASTING: ELITE BARRAGE!', '#e879f9', true);
          continue;
        } else if (distToPlayer <= 3.2) {
          mob.castSkill = {
            kind: 'elite_slam',
            label: 'QUAKE SLAM',
            shape: 'circle',
            castRemaining: 2.0,
            castTotal: 2.0,
            angle: lockedAngle,
            range: 3.2,
            color: '#f97316',
          };
          audio.magic();
          fx.floatText(mob.x, mob.y - 0.74, 'CASTING: QUAKE SLAM!', '#fb923c', true);
          continue;
        }
      } else if (isRangedMob && distToPlayer <= 7.0) {
        // Normal Ranged / Caster Mob Skill: 3-way (or 4-way at higher level) Spread Volley!
        const volleyCount = mob.level >= 14 ? 4 : 3;
        fireMobProjectilePattern(volleyCount, 34, 11.8, 0.78, false);
        audio.magic();
        fx.floatText(mob.x, mob.y - 0.65, mob.ai === 'caster' ? 'ARCANE BURST!' : 'MULTI-SHOT!', '#fde047');
        mob.specialSkillCd = 6.2 / mobAtkSpeedMult;
        mob.attackCd = Math.max(mob.attackCd || 0, (0.85 / mobAtkSpeedMult) * slowCdMult);
        continue;
      } else if (!isRangedMob && distToPlayer > 2.05 && distToPlayer <= 4.8) {
        // Normal Melee Mob Skill: Type-matched Predator Lunge / Shield Charge / Brutal Leap!
        const ang = Math.atan2(player.y - mob.y, player.x - mob.x);
        const isFastBeast = /wolf|boar|spider|scorpion|stalker|assassin|bat|reaper|ghoul/i.test(mob.templateId);
        mob.lungeTimer = isFastBeast ? 0.28 : 0.24;
        mob.lungeVx = Math.cos(ang) * (isFastBeast ? 7.2 : 6.2);
        mob.lungeVy = Math.sin(ang) * (isFastBeast ? 7.2 : 6.2);
        fx.floatText(mob.x, mob.y - 0.65, isFastBeast ? 'POUNCE!' : shieldProfile ? 'SHIELD RUSH!' : 'DASH STRIKE!', '#fca5a5');
        mob.specialSkillCd = (isFastBeast ? 5.8 : 6.8) / mobAtkSpeedMult;
        continue;
      }
    }

    const attackRange = isRangedMob
      ? Math.max(5.0, mob.range + 1.8)
      : mob.tier === 'boss'
        ? 2.35
        : mob.tier === 'elite'
          ? 2.15
          : 1.95;

    const baseWindup = (mob.tier === 'boss' ? 0.25 : mob.tier === 'elite' ? 0.28 : 0.3) / mobAtkSpeedMult;

    // Telegraphed attack wind-up (Ranged +15% faster, Melee +25% faster!)
    if ((mob.windupTimer || 0) > 0) {
      mob.windupTimer! -= dt;
      if (mob.windupTimer! <= 0) {
        mob.windupTimer = 0;
        const agiCdBonus = Math.min(0.28, (mob.agi || 8) * 0.008);
        const rawBaseCd = Math.max(
          0.56,
          (mob.tier === 'boss' ? 0.82 : mob.tier === 'elite' ? 0.94 : 1.08) - agiCdBonus
        );
        mob.attackCd = (rawBaseCd / mobAtkSpeedMult) * slowCdMult;

        // Pick between Player & nearby engaged Party Allies (Knight tanks hold extra aggro priority unless Player taunted!)
        const isTauntedByPlayer = hasStatus(mob.statuses, 'taunt');
        const engagedAllyTarget = !isTauntedByPlayer
          ? player.allies
              .filter((al) => al.hp > 0 && Math.hypot(al.x - mob.x, al.y - mob.y) <= attackRange + 0.85 && hasLineOfSight(region, mob.x, mob.y, al.x, al.y))
              .sort((a, b) => {
                const scoreA = Math.hypot(a.x - mob.x, a.y - mob.y) - (a.jobId === 'knight' ? 1.4 : 0);
                const scoreB = Math.hypot(b.x - mob.x, b.y - mob.y) - (b.jobId === 'knight' ? 1.4 : 0);
                return scoreA - scoreB;
              })[0]
          : undefined;
        const preferAllyHit =
          engagedAllyTarget &&
          (Math.hypot(engagedAllyTarget.x - mob.x, engagedAllyTarget.y - mob.y) - (engagedAllyTarget.jobId === 'knight' ? 1.3 : 0) <
            distToPlayer ||
            distToPlayer > attackRange + 0.72);

        if (isRangedMob) {
          // Ranged mobs fire fast MULTI-PROJECTILE shots (Normal: 2-3, Mini-Boss: 4, Boss: 5!)
          const projCount =
            mob.tier === 'boss'
              ? 5
              : mob.tier === 'elite'
                ? 4
                : mob.level >= 10
                  ? 3
                  : 2;
          const spreadDeg = mob.tier === 'boss' ? 42 : mob.tier === 'elite' ? 32 : projCount === 3 ? 22 : 12;
          const projSpeed = mob.tier === 'boss' ? 12.8 : mob.tier === 'elite' ? 12.0 : 11.2;
          // Boss & Mini-Boss basic attacks reduced by ~12–13%
          const perShotMult = mob.tier === 'boss' ? 0.68 : mob.tier === 'elite' ? 0.7 : 0.86;
          fireMobProjectilePattern(projCount, spreadDeg, projSpeed, perShotMult, false);
        } else if (preferAllyHit && engagedAllyTarget) {
          const basicTierMult = mob.tier === 'boss' ? 0.87 : mob.tier === 'elite' ? 0.88 : 1.0;
          const dmg = Math.max(1, Math.round(mob.atk * basicTierMult * curseDmgMult * (0.95 + Math.random() * 0.16)));
          rtState.slashArcs.push({
            id: `mhit_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
            x: mob.x,
            y: mob.y,
            angle: Math.atan2(engagedAllyTarget.y - mob.y, engagedAllyTarget.x - mob.x),
            radius: attackRange * 0.9,
            color: mob.tier === 'boss' ? '#f59e0b' : '#f87171',
            createdAt: performance.now(),
            durationMs: 180,
          });
          applyDamageToAlly(engagedAllyTarget, dmg, false, fx);
          dirtyHud = true;
        } else if (distToPlayer <= attackRange + 0.72 && hasLineOfSight(region, mob.x, mob.y, player.x, player.y)) {
          const basicTierMult = mob.tier === 'boss' ? 0.87 : mob.tier === 'elite' ? 0.88 : 1.0;
          const dmg = Math.max(1, Math.round(mob.atk * basicTierMult * curseDmgMult * (0.95 + Math.random() * 0.16)));
          rtState.slashArcs.push({
            id: `mhit_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
            x: mob.x,
            y: mob.y,
            angle: Math.atan2(player.y - mob.y, player.x - mob.x),
            radius: attackRange * 0.9,
            color: mob.tier === 'boss' ? '#f59e0b' : '#f87171',
            createdAt: performance.now(),
            durationMs: 180,
          });
          const died = applyDamageToPlayer(player, world, region, dmg, mob.name, false, fx);
          if (!died) applyMobOnHitDebuff(mob, player, fx, world);
          dirtyHud = true;
          if (died) playerDied = true;
        }
      }
      continue;
    }

    // Also allow melee mobs to wind up immediately if an engaged tank/melee ally is right in front of them!
    const blockingAlly =
      !isRangedMob && !hasStatus(mob.statuses, 'taunt')
        ? player.allies.find(
            (al) =>
              al.hp > 0 &&
              Math.hypot(al.x - mob.x, al.y - mob.y) <= attackRange * 0.92 &&
              hasLineOfSight(region, mob.x, mob.y, al.x, al.y)
          )
        : undefined;

    // Tactical spacing & chase (+20% extra mob walk speed; clean deadzone prevents corner/kiting jitter)
    const kiteMinDist = isRangedMob ? (mob.tier === 'boss' ? 3.4 : 3.2) : 0;
    if (isRangedMob && distToPlayer < kiteMinDist - 0.15 && canSeePlayer) {
      const kiteSpeed =
        ((mob.tier === 'boss' ? 3.23 : 2.77) + Math.min(0.48, (mob.agi || 8) * 0.015)) * slowMoveMult;
      const awayX = (mob.x - player.x) / Math.max(0.01, distToPlayer);
      const awayY = (mob.y - player.y) / Math.max(0.01, distToPlayer);
      const step = trySlideMove(region, mob.x, mob.y, awayX * kiteSpeed * dt, awayY * kiteSpeed * dt, 0.25);
      if (step.moved) {
        mob.x = step.x;
        mob.y = step.y;
      }
      if ((mob.attackCd || 0) <= 0 && canSeePlayer) {
        mob.windupTimer = baseWindup;
      }
    } else if (blockingAlly && (mob.attackCd || 0) <= 0) {
      mob.windupTimer = baseWindup;
    } else if (distToPlayer > attackRange * 0.88 || !canSeePlayer) {
      const baseMove = isRangedMob
        ? mob.tier === 'boss'
          ? 3.53
          : 3.07
        : mob.tier === 'boss'
          ? 4.73
          : mob.tier === 'elite'
            ? 4.43
            : 4.13;
      const chaseSpeed = (baseMove + Math.min(0.97, (mob.agi || 8) * 0.024)) * slowMoveMult;
      const mdx = (player.x - mob.x) / Math.max(0.01, distToPlayer);
      const mdy = (player.y - mob.y) / Math.max(0.01, distToPlayer);
      let step = trySlideMove(region, mob.x, mob.y, mdx * chaseSpeed * dt, mdy * chaseSpeed * dt, 0.25);
      if (!step.moved) {
        // Deterministic perpendicular detour around 1-tile obstacles during full-map chase (no left-right oscillation)
        let idHash = 0;
        for (let ci = 0; ci < mob.id.length; ci++) idHash += mob.id.charCodeAt(ci);
        const sideSign = idHash % 2 === 0 ? 1 : -1;
        const detourSpd = chaseSpeed * 0.85 * dt;
        const primary = trySlideMove(region, mob.x, mob.y, -mdy * sideSign * detourSpd, mdx * sideSign * detourSpd, 0.25);
        if (primary.moved) {
          step = primary;
        } else {
          const fallback = trySlideMove(region, mob.x, mob.y, mdy * sideSign * detourSpd, -mdx * sideSign * detourSpd, 0.25);
          if (fallback.moved) step = fallback;
        }
      }
      mob.x = step.x;
      mob.y = step.y;
    } else if ((mob.attackCd || 0) <= 0 && canSeePlayer) {
      // Snappier telegraphed attack wind-up (only when line of sight is unobstructed)
      mob.windupTimer = baseWindup;
    }
  }

  // 9) Update Party Allies & Summons in Real-Time (Anti-Clump Formation + Role Combat Skills!)
  // When in a multiplayer party, up to (3 - onlinePartyPlayers) hired NPCs actively deploy; extras stay safely on standby.
  const maxActiveNpcs = options?.maxActivePartyNpcs ?? 2;
  let activeNpcSlotsUsed = 0;
  const partyList = player.allies.filter((a) => {
    if (a.kind !== 'party_npc') return true;
    if (activeNpcSlotsUsed < maxActiveNpcs) {
      activeNpcSlotsUsed += 1;
      return true;
    }
    return false;
  });
  for (let allyIdx = 0; allyIdx < partyList.length; allyIdx++) {
    const ally = partyList[allyIdx];
    if (ally.turnsRemaining !== undefined) {
      ally.turnsRemaining -= dt;
      if (ally.turnsRemaining <= 0) {
        player.allies = player.allies.filter((a) => a.id !== ally.id);
        dirtyHud = true;
        continue;
      }
    }
    for (const st of ally.statuses) {
      st.turns = Math.max(0, st.turns - dt);
    }
    ally.statuses = ally.statuses.filter((s) => s.turns > 0.05);

    if ((ally.attackCd || 0) > 0) ally.attackCd = Math.max(0, (ally.attackCd || 0) - dt);
    if ((ally.skillCd || 0) > 0) ally.skillCd = Math.max(0, (ally.skillCd || 0) - dt);

    // Downed mercenary recovery timer (revives at 45% HP after 15s or immediately once out of combat!)
    if (ally.hp <= 0) {
      if (regenStatus.regenActive) {
        ally.reviveTimer = 0;
        ally.hp = Math.max(1, Math.round(ally.maxHp * 0.45));
        fx.vfx(ally.x, ally.y, 'heal', '#4ade80', 0.85);
        fx.floatText(ally.x, ally.y - 0.55, `${ally.name.split(' ')[0]} Recovered!`, '#4ade80');
        dirtyHud = true;
      } else {
        ally.reviveTimer = Math.max(0, (ally.reviveTimer ?? 15) - dt);
        if (ally.reviveTimer <= 0) {
          ally.hp = Math.max(1, Math.round(ally.maxHp * 0.45));
          fx.vfx(ally.x, ally.y, 'heal', '#4ade80', 0.85);
          fx.floatText(ally.x, ally.y - 0.55, `${ally.name.split(' ')[0]} Revived!`, '#4ade80');
          dirtyHud = true;
        } else {
          continue;
        }
      }
    }

    // Smooth 1-by-1 out-of-combat ally HP regen
    if (regenStatus.regenActive && ally.hp < ally.maxHp) {
      const allyRate = Math.max(1.5, ally.maxHp * 0.025) * safeOrCampMult;
      rtState.allyRegenAccum += allyRate * dt;
      while (rtState.allyRegenAccum >= 1.0 && ally.hp < ally.maxHp) {
        rtState.allyRegenAccum -= 1.0;
        ally.hp = Math.min(ally.maxHp, ally.hp + 1);
      }
    }

    const isRangedAlly = ally.jobId === 'ranger' || ally.jobId === 'mage' || ally.jobId === 'cleric' || ally.range >= 3;
    const isHealerAlly = ally.jobId === 'cleric';

    // Cleric support healing (heals Player or injured/downed Ally when HP < 78%)
    if (isHealerAlly && (ally.skillCd || 0) <= 0) {
      const playerHurt = player.hp > 0 && player.hp < player.maxHp * 0.78;
      const injuredAlly = player.allies.find((a) => a.id !== ally.id && a.hp < a.maxHp * 0.72);
      if (playerHurt || injuredAlly) {
        ally.skillCd = 4.8;
        const healAmt = Math.max(18, Math.round(ally.atk * 1.15 + player.maxHp * 0.14));
        if (playerHurt) {
          player.hp = Math.min(player.maxHp, player.hp + healAmt);
          fx.vfx(player.x, player.y, 'heal', '#4ade80', 0.9);
          fx.floatText(player.x, player.y - 0.55, `+${healAmt} (${ally.name.split(' ')[0]})`, '#4ade80');
        }
        if (injuredAlly) {
          const wasDown = injuredAlly.hp <= 0;
          const aHeal = Math.round(healAmt * 0.85);
          injuredAlly.hp = Math.min(injuredAlly.maxHp, Math.max(0, injuredAlly.hp) + aHeal);
          if (wasDown) injuredAlly.reviveTimer = 0;
          fx.vfx(injuredAlly.x, injuredAlly.y, 'heal', '#4ade80', 0.75);
          fx.floatText(injuredAlly.x, injuredAlly.y - 0.5, wasDown ? `REVIVED +${aHeal}` : `+${aHeal}`, '#4ade80');
        }
        audio.heal();
        dirtyHud = true;
      }
    }

    // Knight defensive shield aura when player drops below 65% HP
    if (ally.jobId === 'knight' && (ally.skillCd || 0) <= 0 && player.hp > 0 && player.hp < player.maxHp * 0.65 && !hasStatus(player.statuses, 'shield')) {
      ally.skillCd = 7.5;
      const shAmt = Math.max(28, Math.round(ally.def * 1.8 + ally.level! * 2.5));
      applyStatus(player.statuses, 'shield', 6, shAmt);
      fx.vfx(player.x, player.y, 'heal', '#38bdf8', 0.95);
      fx.floatText(player.x, player.y - 0.6, `Vanguard Shield +${shAmt}`, '#38bdf8');
      dirtyHud = true;
    }

    // Find nearest alerted monster (or monster within 6.5 tiles when player is in combat)
    const targetMob = region.monsters
      .filter((m) => !m.isTrainingDummy && (m.alerted || (regenStatus.inCombat && Math.hypot(m.x - player.x, m.y - player.y) <= 6.5)))
      .filter((m) => Math.hypot(m.x - player.x, m.y - player.y) <= 8.5)
      .sort((a, b) => Math.hypot(a.x - ally.x, a.y - ally.y) - Math.hypot(b.x - ally.x, b.y - ally.y))[0];

    // Soft separation vector so party members NEVER clump on each other or on top of the player!
    let sepX = 0;
    let sepY = 0;
    const dToPlayer = Math.hypot(ally.x - player.x, ally.y - player.y);
    if (dToPlayer < 1.25) {
      const push = (1.25 - dToPlayer) * 3.4;
      const angle = dToPlayer > 0.01 ? Math.atan2(ally.y - player.y, ally.x - player.x) : (allyIdx === 0 ? 2.4 : -0.7);
      sepX += Math.cos(angle) * push;
      sepY += Math.sin(angle) * push;
    }
    for (let j = 0; j < partyList.length; j++) {
      if (j === allyIdx) continue;
      const other = partyList[j];
      const dd = Math.hypot(ally.x - other.x, ally.y - other.y);
      if (dd < 1.55) {
        const push = (1.55 - dd) * 4.2;
        const angle = dd > 0.01 ? Math.atan2(ally.y - other.y, ally.x - other.x) : (allyIdx < j ? -1.57 : 1.57);
        sepX += Math.cos(angle) * push;
        sepY += Math.sin(angle) * push;
      }
    }

    let desiredVx = sepX;
    let desiredVy = sepY;

    if (targetMob) {
      const d = Math.hypot(targetMob.x - ally.x, targetMob.y - ally.y);
      const allyHasLos = hasLineOfSight(region, ally.x, ally.y, targetMob.x, targetMob.y);
      const preferredRange = isRangedAlly ? Math.max(4.4, ally.range) : 1.45;
      const strBuff = ally.statuses.find((s) => s.type === 'buff_str');
      const atkMult = strBuff ? 1 + strBuff.power / 100 : 1.0;

      if (isRangedAlly && d < 2.2 && allyHasLos) {
        // Ranged allies kite gently backward instead of hugging monsters
        const awayX = (ally.x - targetMob.x) / Math.max(0.01, d);
        const awayY = (ally.y - targetMob.y) / Math.max(0.01, d);
        desiredVx += awayX * 3.1;
        desiredVy += awayY * 3.1;
      } else if (d > preferredRange || !allyHasLos) {
        // Approach target with slight flank offset per ally index so melee allies surround rather than stack!
        const flankAngle = Math.atan2(targetMob.y - ally.y, targetMob.x - ally.x) + (allyIdx % 2 === 0 ? 0.32 : -0.32);
        const chaseSpd = isRangedAlly ? 3.8 : 4.35;
        desiredVx += Math.cos(flankAngle) * chaseSpd;
        desiredVy += Math.sin(flankAngle) * chaseSpd;
      }

      if (d <= preferredRange + 0.45 && allyHasLos && (ally.attackCd || 0) <= 0) {
        if (isRangedAlly) {
          ally.attackCd = ally.jobId === 'ranger' ? 1.05 : 1.25;
          const aimA = Math.atan2(targetMob.y - ally.y, targetMob.x - ally.x);
          const isSkillShot = (ally.skillCd || 0) <= 0 && !isHealerAlly;
          if (isSkillShot) ally.skillCd = 4.6;
          const isCrit = ally.jobId === 'ranger' && Math.random() < 0.28;
          const rawDmg = Math.round(ally.atk * (isSkillShot ? 1.48 : 1.08) * atkMult * (isCrit ? 1.45 : 1.0));
          const pStyle: ProjectileVisualStyle =
            ally.jobId === 'ranger' ? 'arrow' : ally.jobId === 'mage' ? (isSkillShot ? 'fireball' : 'ice_shard') : 'holy_orb';
          const pColor =
            ally.jobId === 'ranger' ? '#a3e635' : ally.jobId === 'mage' ? (isSkillShot ? '#f97316' : '#38bdf8') : '#fde047';
          const pSpeed = ally.jobId === 'ranger' ? 16.0 : 13.5;
          rtState.projectiles.push({
            id: `ally_p_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
            owner: 'ally',
            x: ally.x + Math.cos(aimA) * 0.35,
            y: ally.y + Math.sin(aimA) * 0.35,
            vx: Math.cos(aimA) * pSpeed,
            vy: Math.sin(aimA) * pSpeed,
            damage: rawDmg,
            damageType: ally.jobId === 'mage' ? (isSkillShot ? 'fire' : 'ice') : ally.jobId === 'cleric' ? 'holy' : 'physical',
            color: pColor,
            radius: isSkillShot ? 0.5 : 0.38,
            aoeRadius: isSkillShot && ally.jobId === 'mage' ? 2.1 : undefined,
            life: 0,
            maxLife: 0.65,
            isCrit,
            visualStyle: pStyle,
            statusApply: isSkillShot
              ? ally.jobId === 'mage'
                ? { type: 'burn', turns: 4, power: Math.max(4, Math.round(ally.atk * 0.2)), chance: 0.8 }
                : { type: 'bleed', turns: 4, power: Math.max(4, Math.round(ally.atk * 0.18)), chance: 0.75 }
              : undefined,
            sourceName: ally.name,
          });
        } else {
          // Melee allies (Knight, Berserker, Ronin, Skeleton) deal impactful strikes + periodic role skill!
          ally.attackCd = ally.jobId === 'ronin' ? 0.92 : 1.08;
          const useRoleSkill = (ally.skillCd || 0) <= 0;
          if (useRoleSkill) ally.skillCd = 4.6;
          const isCrit = (ally.jobId === 'ronin' || ally.jobId === 'berserker') && Math.random() < (ally.jobId === 'ronin' ? 0.34 : 0.22);
          const dmg = Math.round(ally.atk * (useRoleSkill ? 1.52 : 1.12) * atkMult * (isCrit ? 1.48 : 1.0));
          const aimA = Math.atan2(targetMob.y - ally.y, targetMob.x - ally.x);
          rtState.slashArcs.push({
            id: `ally_arc_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
            x: ally.x,
            y: ally.y,
            angle: aimA,
            radius: useRoleSkill ? 2.0 : 1.45,
            color: ally.jobId === 'ronin' ? '#fb7185' : ally.jobId === 'berserker' ? '#ef4444' : '#60a5fa',
            createdAt: performance.now(),
            durationMs: 185,
            spreadRad: useRoleSkill ? Math.PI * 0.65 : Math.PI * 0.42,
            lineWidth: useRoleSkill ? 6 : 4,
          });
          const res = applyDamageToMonster(
            player,
            world,
            region,
            targetMob,
            dmg,
            isCrit,
            'physical',
            fx,
            Math.cos(aimA) * 0.5,
            Math.sin(aimA) * 0.5,
            false
          );
          if (useRoleSkill && !res.killed) {
            if (ally.jobId === 'knight') {
              applyStatus(targetMob.statuses, 'armor_break', 4, 18);
              fx.floatText(targetMob.x, targetMob.y - 0.7, 'Armor Break!', '#38bdf8');
            } else if (ally.jobId === 'berserker' || ally.jobId === 'ronin') {
              applyStatus(targetMob.statuses, 'bleed', 4, Math.max(5, Math.round(ally.atk * 0.22)));
              fx.floatText(targetMob.x, targetMob.y - 0.7, ally.jobId === 'ronin' ? 'Iaido Bleed!' : 'Cleave Bleed!', '#f43f5e');
            }
          }
          dirtyHud = true;
        }
      }
    } else if (region.isSafeZone && ally.kind === 'party_npc') {
      // Casual random town strolling for hired party mercenaries when inside a safe town!
      let roam = rtState.allyTownRoamStates[ally.id];
      if (!roam || Math.hypot(roam.homeX - ally.x, roam.homeY - ally.y) > 12) {
        roam = {
          homeX: ally.x,
          homeY: ally.y,
          targetX: null,
          targetY: null,
          waitTimer: 0.6 + ((allyIdx * 1.1) % 2.4),
        };
        rtState.allyTownRoamStates[ally.id] = roam;
      }

      const dPlayerHome = Math.hypot(player.x - roam.homeX, player.y - roam.homeY);
      if (dPlayerHome > 9.5) {
        // Gently shift strolling neighborhood closer when player walks across town
        roam.homeX = player.x + (allyIdx % 2 === 0 ? -2.2 : 2.2);
        roam.homeY = player.y + (allyIdx === 0 ? 1.5 : -1.5);
        roam.targetX = roam.homeX;
        roam.targetY = roam.homeY;
        roam.waitTimer = 0;
      }

      if (roam.targetX !== null && roam.targetY !== null) {
        const dxT = roam.targetX - ally.x;
        const dyT = roam.targetY - ally.y;
        const dT = Math.hypot(dxT, dyT);
        if (dT < 0.28) {
          roam.targetX = null;
          roam.targetY = null;
          roam.waitTimer = 2.0 + Math.random() * 3.4;
        } else {
          const strollSpd = dT > 6.5 ? 3.2 : 1.75;
          desiredVx += (dxT / dT) * strollSpd;
          desiredVy += (dyT / dT) * strollSpd;
        }
      } else {
        roam.waitTimer -= dt;
        if (roam.waitTimer <= 0) {
          let picked = false;
          for (let tries = 0; tries < 14; tries++) {
            const ang = Math.random() * Math.PI * 2;
            const rad = 1.6 + Math.random() * 4.4;
            const cx = Math.max(2, Math.min(region.width - 3, Math.round(roam.homeX + Math.cos(ang) * rad)));
            const cy = Math.max(2, Math.min(region.height - 3, Math.round(roam.homeY + Math.sin(ang) * rad)));
            const tile = region.tiles[cy]?.[cx];
            if (
              tile &&
              isTileWalkable(tile) &&
              tile !== 'water' &&
              tile !== 'swamp_water' &&
              tile !== 'portal' &&
              hasLineOfSight(region, ally.x, ally.y, cx, cy) &&
              !region.npcs.some((n) => Math.hypot(n.x - cx, n.y - cy) < 1.1)
            ) {
              roam.targetX = cx + (Math.random() - 0.5) * 0.25;
              roam.targetY = cy + (Math.random() - 0.5) * 0.25;
              picked = true;
              break;
            }
          }
          if (!picked) roam.waitTimer = 1.6;
        }
      }
    } else {
      if (rtState.allyTownRoamStates[ally.id]) {
        delete rtState.allyTownRoamStates[ally.id];
      }
      // Distinct follow formation slots around player (left-flank vs right-flank, ranged slightly behind)
      const faceDir = player.facing === 'left' ? -1 : 1;
      const slotOffsetX = (allyIdx === 0 ? -1.45 : 1.45) - (isRangedAlly ? faceDir * 0.9 : 0);
      const slotOffsetY = allyIdx === 0 ? 1.15 : -1.05;
      const anchorX = player.x + slotOffsetX;
      const anchorY = player.y + slotOffsetY;
      const dAnchor = Math.hypot(anchorX - ally.x, anchorY - ally.y);
      if (dAnchor > 8.5) {
        // Snap cleanly if far behind (e.g., after long Dash)
        ally.x = player.x + (allyIdx === 0 ? -1.4 : 1.4);
        ally.y = player.y + (allyIdx === 0 ? 0.9 : -0.9);
      } else if (dAnchor > 0.45) {
        const followSpd = Math.min(4.9, 3.2 + dAnchor * 0.6);
        desiredVx += ((anchorX - ally.x) / dAnchor) * followSpd;
        desiredVy += ((anchorY - ally.y) / dAnchor) * followSpd;
      }
    }

    const vMag = Math.hypot(desiredVx, desiredVy);
    if (vMag > 0.15) {
      const allyTile = region.tiles[Math.floor(ally.y + 0.5)]?.[Math.floor(ally.x + 0.5)];
      const allyWaterMult = allyTile === 'water' || allyTile === 'swamp_water' ? WATER_MOVE_SPEED_MULT : 1.0;
      const clampedSpd = Math.min(5.1, vMag) * allyWaterMult;
      const step = trySlideMove(
        region,
        ally.x,
        ally.y,
        (desiredVx / vMag) * clampedSpd * dt,
        (desiredVy / vMag) * clampedSpd * dt,
        0.22
      );
      ally.x = step.x;
      ally.y = step.y;
      if (!step.moved && region.isSafeZone && rtState.allyTownRoamStates[ally.id]) {
        rtState.allyTownRoamStates[ally.id].targetX = null;
        rtState.allyTownRoamStates[ally.id].targetY = null;
        rtState.allyTownRoamStates[ally.id].waitTimer = 1.4;
      }
    }
  }

  // 9b) Real-Time Town / Spawn Wandering for Recruitable Party NPCs (Alden, Sera, Mira, Corin, etc.)
  for (let nIdx = 0; nIdx < region.npcs.length; nIdx++) {
    const npc = region.npcs[nIdx];
    if (!npc.roams && npc.role !== 'adventurer') continue;
    const roamKey = `${region.id}:${npc.id}`;
    let st = rtState.npcRoamStates[roamKey];
    if (!st) {
      st = {
        homeX: npc.x,
        homeY: npc.y,
        targetX: null,
        targetY: null,
        waitTimer: 0.7 + ((nIdx * 1.37) % 2.6),
      };
      rtState.npcRoamStates[roamKey] = st;
    }

    // Pause politely whenever player walks near so the NPC turns & greets instead of walking away!
    const distToPlayer = Math.hypot(player.x - npc.x, player.y - npc.y);
    if (distToPlayer < 2.65) {
      st.targetX = null;
      st.targetY = null;
      st.waitTimer = Math.max(st.waitTimer, 1.5);
      continue;
    }

    if (st.targetX !== null && st.targetY !== null) {
      const dx = st.targetX - npc.x;
      const dy = st.targetY - npc.y;
      const dist = Math.hypot(dx, dy);
      if (dist < 0.22) {
        st.targetX = null;
        st.targetY = null;
        st.waitTimer = 2.4 + Math.random() * 3.8;
      } else {
        const strollSpd = 1.48;
        const step = trySlideMove(
          region,
          npc.x,
          npc.y,
          (dx / dist) * strollSpd * dt,
          (dy / dist) * strollSpd * dt,
          0.24
        );
        const destTile = region.tiles[Math.floor(step.y + 0.5)]?.[Math.floor(step.x + 0.5)];
        const blockedByWater = destTile === 'water' || destTile === 'swamp_water' || destTile === 'portal';
        if (!step.moved || blockedByWater) {
          st.targetX = null;
          st.targetY = null;
          st.waitTimer = 1.6 + Math.random() * 2.0;
        } else {
          npc.x = step.x;
          npc.y = step.y;
        }
      }
    } else {
      st.waitTimer -= dt;
      if (st.waitTimer <= 0) {
        const roamRadius = region.isSafeZone ? 6.0 : 3.6;
        let picked = false;
        for (let tries = 0; tries < 14; tries++) {
          const ang = Math.random() * Math.PI * 2;
          const rad = 1.5 + Math.random() * (roamRadius - 1.5);
          const tx = Math.max(2, Math.min(region.width - 3, Math.round(st.homeX + Math.cos(ang) * rad)));
          const ty = Math.max(2, Math.min(region.height - 3, Math.round(st.homeY + Math.sin(ang) * rad)));
          const tile = region.tiles[ty]?.[tx];
          if (
            tile &&
            isTileWalkable(tile) &&
            tile !== 'water' &&
            tile !== 'swamp_water' &&
            tile !== 'portal' &&
            tile !== 'trap_spike' &&
            hasLineOfSight(region, npc.x, npc.y, tx, ty) &&
            !region.npcs.some((other) => other.id !== npc.id && Math.hypot(other.x - tx, other.y - ty) < 1.35) &&
            !region.torches.some((t) => Math.hypot(t.x - tx, t.y - ty) < 1.1)
          ) {
            st.targetX = tx + (Math.random() - 0.5) * 0.2;
            st.targetY = ty + (Math.random() - 0.5) * 0.2;
            picked = true;
            break;
          }
        }
        if (!picked) st.waitTimer = 1.8;
      }
    }
  }

  // 10) Periodic wilderness monster respawn (STRICT max 1 Boss & max 1 Mini-Boss per map!)
  if (!region.isSafeZone && region.spawnTable.length > 0 && region.monsters.length < region.maxMonsters) {
    rtState.respawnAccum += dt;
    if (rtState.respawnAccum >= 5.5) {
      rtState.respawnAccum = 0;
      const hasBoss = region.monsters.some((m) => m.tier === 'boss');
      const hasElite = region.monsters.some((m) => m.tier === 'elite');
      const isBossFloor = !!region.dungeonMaxFloors && (region.dungeonFloor || 0) % 10 === 0;
      const allowedPool = region.spawnTable.filter((id) => {
        const tier = MONSTER_TEMPLATES[id]?.tier;
        if (isBossFloor && tier !== 'normal') return false;
        if (tier === 'boss' && hasBoss) return false;
        if (tier === 'elite' && hasElite) return false;
        return true;
      });
      const normalOnly = region.spawnTable.filter((id) => MONSTER_TEMPLATES[id]?.tier === 'normal');
      const finalPool = allowedPool.length > 0 ? allowedPool : normalOnly;
      if (finalPool.length > 0) {
        for (let tries = 0; tries < 14; tries++) {
          const rx = 2 + Math.floor(Math.random() * (region.width - 4));
          const ry = 2 + Math.floor(Math.random() * (region.height - 4));
          const rTile = region.tiles[ry]?.[rx];
          if (
            rTile &&
            isTileWalkable(rTile) &&
            rTile !== 'water' &&
            rTile !== 'swamp_water' &&
            rTile !== 'portal' &&
            Math.hypot(rx - player.x, ry - player.y) >= 8.0 &&
            !region.portals.some((p) => Math.hypot(p.x - rx, p.y - ry) <= 3)
          ) {
            const pick = finalPool[Math.floor(Math.random() * finalPool.length)];
            const pickedTier = MONSTER_TEMPLATES[pick]?.tier;
            if ((pickedTier === 'boss' && hasBoss) || (pickedTier === 'elite' && hasElite)) break;
            region.monsters.push(spawnMonsterInstance(pick, rx, ry));
            break;
          }
        }
      }
    }
  }

  // 10b) Overworld (non-dungeon) Boss Random-Time & Random-Location Respawn
  rtState.bossRespawnCheckAccum += dt;
  if (rtState.bossRespawnCheckAccum >= 2.0) {
    rtState.bossRespawnCheckAccum = 0;
    for (const r of Object.values(world.regions)) {
      if (r.isSafeZone || r.dungeonMaxFloors || !r.bossTemplateId) continue;
      const hasLivingBoss = r.monsters.some((m) => m.tier === 'boss');
      if (hasLivingBoss) {
        if (r.bossRespawnAt) r.bossRespawnAt = undefined;
        continue;
      }
      if (!r.bossRespawnAt) {
        r.bossRespawnAt = now + rollOverworldBossRespawnDelayMs();
        continue;
      }
      if (now >= r.bossRespawnAt) {
        const isActiveRegion = r.id === player.regionId;
        let spawned = false;
        for (let tries = 0; tries < 80; tries++) {
          const rx = 3 + Math.floor(Math.random() * Math.max(1, r.width - 6));
          const ry = 3 + Math.floor(Math.random() * Math.max(1, r.height - 6));
          const tile = r.tiles[ry]?.[rx];
          if (!tile || !isTileWalkable(tile) || tile === 'water' || tile === 'swamp_water' || tile === 'portal') continue;
          if (isActiveRegion && Math.hypot(rx - player.x, ry - player.y) < 7.5) continue;
          if (r.portals.some((p) => Math.hypot(p.x - rx, p.y - ry) < 5)) continue;
          if (r.npcs.some((n) => Math.hypot(n.x - rx, n.y - ry) < 4)) continue;
          if (r.chests.some((c) => Math.hypot(c.x - rx, c.y - ry) < 2)) continue;
          if (r.torches.some((t) => Math.hypot(t.x - rx, t.y - ry) < 2.5)) continue;
          if (r.monsters.some((m) => Math.hypot(m.x - rx, m.y - ry) < 2)) continue;

          const boss = spawnMonsterInstance(r.bossTemplateId, rx, ry);
          r.monsters.push(boss);
          r.bossRespawnAt = undefined;
          spawned = true;
          pushWorldFeed(world, `WORLD BOSS: ${boss.name} has re-emerged in ${r.name}!`);
          if (isActiveRegion) {
            pushLog(world, `A chilling tremor shakes ${r.name} — ${boss.name} has respawned nearby!`, 'world');
            fx.shake(4);
            fx.floatText(player.x, player.y - 0.85, `${boss.name} Respawned!`, '#fbbf24', true);
            dirtyHud = true;
          }
          break;
        }
        // If all 80 attempts failed (e.g. crowded), retry next 2s tick
        if (!spawned) {
          r.bossRespawnAt = now + 2000;
        }
      }
    }
  }

  return {
    inCombat: regenStatus.inCombat,
    regenActive: regenStatus.regenActive,
    campfireBoost: regenStatus.campfireBoost,
    combatCooldownRemainingSec: regenStatus.remainingSec,
    playerDied,
    transitionedRegion,
    dirtyHud,
  };
}
