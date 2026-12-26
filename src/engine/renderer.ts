import {
  FloatingText,
  NpcEntity,
  PlayerState,
  RegionState,
  RemotePlayerState,
  SkillDef,
  TileType,
  VisualEffect,
  WorldState,
} from '../types/game';
import { getAnimatedSpriteCanvas, getPlayerHeroSpriteKey, getSpriteCanvas } from './sprites';
import {
  canFitItemInInventory,
  formatCountdownMmSs,
  getChestRespawnRemainingLabel,
  getResourceChargeStatus,
  hasPassive,
  hasStatus,
} from './gameLogic';
import { ITEM_TEMPLATES, RARITY_CONFIG } from '../data/items';
import { GROUND_LOOT_DESPAWN_MS, isOreNodeKind } from '../data/balanceConfig';
import { getActiveWorldEventDef } from '../data/worldEvents';
import { computeIdleTransform, drawIdleQuirkVfx, selectSpriteAnimPose } from './idleAnim';
import type {
  HazardElement,
  RealtimeDashAfterimage,
  RealtimeHazardZone,
  RealtimeProjectile,
  RealtimeSlashArc,
} from './realtimeEngine';
import {
  ActiveHeroSkillAnim,
  RealtimeSkillEffect,
  computeHeroSkillMotionTransform,
  renderRealtimeSkillEffects,
} from './skillAnimations';

export const TILE_W = 54;
export const TILE_H = 38;
export const WALL_EXTRUDE = 24;

export interface AmbientParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  life: number;
  maxLife: number;
  color: string;
}

export interface CameraFocusTarget {
  tileX: number;
  tileY: number;
  zoom: number;
  highlightNpcId?: string;
}

export interface LevelUpVfxState {
  kind: 'base' | 'job';
  startedAt: number;
}

export interface GatheringAnimState {
  nodeX: number;
  nodeY: number;
  isOre: boolean;
  nodeName: string;
  startedAt: number;
  durationMs: number;
}

export interface EntityWalkAnimState {
  lastX: number;
  lastY: number;
  regionId: string;
  walkCycle: number;
  moveHold: number;
  facing: 'left' | 'right';
  lastStepIndex: number;
}

export interface NpcProximityBubbleState {
  npcId: string;
  regionId: string;
  text: string;
  openedAt: number;
  closingAt: number | null;
}

export interface RenderContextState {
  cameraX: number;
  cameraY: number;
  currentZoom: number;
  cameraFocus: CameraFocusTarget | null;
  levelUpVfx: LevelUpVfxState | null;
  gatheringAnim: GatheringAnimState | null;
  playerVisualX: number | null;
  playerVisualY: number | null;
  playerVisualRegionId: string | null;
  shake: number;
  particles: AmbientParticle[];
  floatingTexts: FloatingText[];
  vfxList: VisualEffect[];
  hoverTile: { x: number; y: number } | null;
  previewPath: { x: number; y: number }[];
  targetingSkill: SkillDef | null;
  targetingThrowable: { templateId: string; range: number; aoeRadius: number; color: string } | null;
  rtProjectiles: RealtimeProjectile[];
  rtSlashArcs: RealtimeSlashArc[];
  rtSkillEffects: RealtimeSkillEffect[];
  activeSkillAnim: ActiveHeroSkillAnim | null;
  remoteSkillAnims: Record<string, ActiveHeroSkillAnim>;
  rtHazardZones: RealtimeHazardZone[];
  rtDashAfterimages: RealtimeDashAfterimage[];
  entityAnimStates: Record<string, EntityWalkAnimState>;
  npcBubbleState: NpcProximityBubbleState | null;
  npcGreetCounters: Record<string, number>;
}

export function createRenderState(): RenderContextState {
  return {
    cameraX: 0,
    cameraY: 0,
    currentZoom: 1,
    cameraFocus: null,
    levelUpVfx: null,
    gatheringAnim: null,
    playerVisualX: null,
    playerVisualY: null,
    playerVisualRegionId: null,
    shake: 0,
    particles: [],
    floatingTexts: [],
    vfxList: [],
    hoverTile: null,
    previewPath: [],
    targetingSkill: null,
    targetingThrowable: null,
    rtProjectiles: [],
    rtSlashArcs: [],
    rtSkillEffects: [],
    activeSkillAnim: null,
    remoteSkillAnims: {},
    rtHazardZones: [],
    rtDashAfterimages: [],
    entityAnimStates: {},
    npcBubbleState: null,
    npcGreetCounters: {},
  };
}

function updateEntityWalkAnim(
  rc: RenderContextState,
  entityKey: string,
  x: number,
  y: number,
  dt: number,
  region: RegionState,
  defaultFacing: 'left' | 'right' = 'right',
  spawnFootDust = true
): { isMoving: boolean; walkCycle: number; facing: 'left' | 'right' } {
  let rec = rc.entityAnimStates[entityKey];
  if (!rec || rec.regionId !== region.id) {
    rec = {
      lastX: x,
      lastY: y,
      regionId: region.id,
      walkCycle: 0,
      moveHold: 0,
      facing: defaultFacing,
      lastStepIndex: 0,
    };
    rc.entityAnimStates[entityKey] = rec;
    return { isMoving: false, walkCycle: 0, facing: rec.facing };
  }

  const dx = x - rec.lastX;
  const dy = y - rec.lastY;
  const dist = Math.hypot(dx, dy);
  rec.lastX = x;
  rec.lastY = y;

  if (dist > 0.0025 && dist < 1.8) {
    rec.walkCycle += dist * 0.46;
    rec.moveHold = 0.095;
    if (Math.abs(dx) > 0.002) {
      rec.facing = dx < 0 ? 'left' : 'right';
    }
    const stepIdx = Math.floor(rec.walkCycle * 2);
    if (spawnFootDust && stepIdx !== rec.lastStepIndex && rc.particles.length < 180) {
      rec.lastStepIndex = stepIdx;
      const tile = region.tiles[Math.floor(y + 0.5)]?.[Math.floor(x + 0.5)];
      const inWater = tile === 'water' || tile === 'swamp_water';
      const footX = x * TILE_W + TILE_W / 2 + (stepIdx % 2 === 0 ? -5 : 5);
      const footY = y * TILE_H + TILE_H - 6;
      for (let i = 0; i < 2; i++) {
        rc.particles.push({
          x: footX + (Math.random() - 0.5) * 6,
          y: footY + (Math.random() - 0.5) * 3,
          vx: -Math.sign(dx || 0) * (10 + Math.random() * 12) + (Math.random() - 0.5) * 14,
          vy: -(12 + Math.random() * 14),
          size: inWater ? 2.6 : 2.3,
          life: 0,
          maxLife: inWater ? 0.34 : 0.28,
          color: inWater
            ? tile === 'swamp_water'
              ? 'rgba(134, 239, 172, 0.72)'
              : 'rgba(186, 230, 253, 0.8)'
            : 'rgba(214, 198, 172, 0.55)',
        });
      }
    }
  } else if (rec.moveHold > 0) {
    rec.moveHold = Math.max(0, rec.moveHold - dt);
    if (rec.moveHold <= 0) {
      rec.walkCycle = 0;
      rec.lastStepIndex = 0;
    }
  }

  return {
    isMoving: rec.moveHold > 0,
    walkCycle: rec.walkCycle,
    facing: rec.facing,
  };
}

function getNpcProximityGreeting(npc: NpcEntity, player: PlayerState, counter: number): string {
  const hpLow = player.hp < player.maxHp * 0.7;
  const partyFull = player.allies.filter((a) => a.kind === 'party_npc').length >= 3;

  if (npc.id === 'adv_alden') {
    const lines = partyFull
      ? [
          'Your squad looks ready for anything! Stay sharp out there.',
          'Back from the meadows? Keeping that shield arm strong?',
        ]
      : [
          'Heading into battle? Need a shield on your frontline?',
          'Got room in your party for a paladin?',
          'Slimes and raiders ahead — want me watching your flank?',
        ];
    return lines[counter % lines.length];
  }
  if (npc.id === 'adv_sera') {
    const lines = partyFull
      ? [
          'Good hunting out there, traveler! Watch the treeline.',
          'Fine bow weather today. Need any scouting tips?',
        ]
      : [
          'Hunting monsters ahead? Want an archer covering your back?',
          'Need keen eyes and sharp arrows on your next run?',
          'Venturing into Shadowed Woods? Shall I tag along?',
        ];
    return lines[counter % lines.length];
  }
  if (npc.id === 'adv_mira') {
    const lines = partyFull
      ? [
          'May dawnlight watch over your party, adventurer!',
          'Feeling weary? Be sure to keep cure potions handy.',
        ]
      : [
          'Wounded in the wilds? Shall I travel with you and heal?',
          'Need dawnlight’s blessing on your next expedition?',
          'Heading into cursed ruins? Want a cleric at your side?',
        ];
    return lines[counter % lines.length];
  }
  if (npc.id === 'adv_corin') {
    const lines = [
      'Braving the coast? Need a quick blade at your side?',
      'Got room in your crew for a sharp-eyed swashbuckler?',
    ];
    return lines[counter % lines.length];
  }

  switch (npc.role) {
    case 'innkeeper': {
      const lines = hpLow
        ? [
            'You look battered! Catch your breath by the warm hearth!',
            'Rough fight out there? Let the village warmth restore your strength!',
          ]
        : [
            'Weary from the road? Warm yourself by the hearth!',
            'Feel free to cook fresh provisions at our inn hearth!',
            'Welcome back to Valdris! The village aura speeds your recovery.',
          ];
      return lines[counter % lines.length];
    }
    case 'guild_master': {
      const lines = [
        'Ready to switch jobs or test your mettle in a Trial?',
        'Seeking a new combat discipline today, adventurer?',
        'Have you trained enough for the next Guild rank?',
      ];
      return lines[counter % lines.length];
    }
    case 'blacksmith': {
      const lines = [
        'Blade feeling dull? Want me to forge or enchant it?',
        'Got spare ore or runestones to temper your gear?',
        'Need stronger steel before diving into a dungeon?',
      ];
      return lines[counter % lines.length];
    }
    case 'merchant': {
      const lines = [
        'Low on potions or antidotes? What can I pack for you?',
        'Stocking up on bread, water, and elixirs for the road?',
        'Need remedies before venturing into poisoned swamps?',
      ];
      return lines[counter % lines.length];
    }
    case 'equip_merchant': {
      const lines = [
        'Need a sharper weapon or a new sub-weapon, friend?',
        'Looking to upgrade your armor set today?',
        'Care to browse fresh blades from my armory stall?',
      ];
      return lines[counter % lines.length];
    }
    case 'mercenary_guild': {
      const lines = [
        'Looking for loyal steel to watch your back out there?',
        'Want to hire or upgrade a mercenary for your party?',
        'Facing a boss solo? Need seasoned backup?',
      ];
      return lines[counter % lines.length];
    }
    case 'tavern_keeper': {
      const lines = [
        'Hungry or parched, friend? Care for a warm roast?',
        'Pull up a stool! Want spiced ale or traveler’s stew?',
        'Heard any wild rumors from the dungeons lately?',
      ];
      return lines[counter % lines.length];
    }
    case 'adventurer': {
      const lines = [
        'Heading out on a hunt? Need another blade in your party?',
        'Good day, traveler! Where are you venturing next?',
      ];
      return lines[counter % lines.length];
    }
    default: {
      const lines = [
        'Well met, traveler! Is there something I can help with?',
        'Good day, adventurer! Care to chat for a moment?',
      ];
      return lines[counter % lines.length];
    }
  }
}

function wrapBubbleText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const words = text.split(' ');
  const lines: string[] = [];
  let cur = '';
  for (const w of words) {
    const test = cur ? `${cur} ${w}` : w;
    if (ctx.measureText(test).width <= maxWidth) {
      cur = test;
    } else {
      if (cur) lines.push(cur);
      cur = w;
    }
  }
  if (cur) lines.push(cur);
  return lines.slice(0, 2);
}

export function screenToWorldPos(
  clientX: number,
  clientY: number,
  rect: DOMRect,
  rc: RenderContextState
): { x: number; y: number } {
  const sx = clientX - rect.left + rc.cameraX;
  const sy = clientY - rect.top + rc.cameraY;
  return {
    x: sx / TILE_W - 0.5,
    y: sy / TILE_H - 0.5,
  };
}

export function screenToTile(
  clientX: number,
  clientY: number,
  rect: DOMRect,
  rc: RenderContextState,
  region: RegionState
): { x: number; y: number } | null {
  const sx = clientX - rect.left + rc.cameraX;
  const sy = clientY - rect.top + rc.cameraY;
  const tx = Math.floor(sx / TILE_W);
  const ty = Math.floor(sy / TILE_H);
  if (tx < 0 || tx >= region.width || ty < 0 || ty >= region.height) return null;
  return { x: tx, y: ty };
}

function getBiomeFloorColors(biome: RegionState['biome']) {
  switch (biome) {
    case 'town':
      return { grassA: '#3f5f32', grassB: '#38562c', dirt: '#8c6f4b', stone: '#68635c' };
    case 'meadow':
      return { grassA: '#436d33', grassB: '#3a612c', dirt: '#8c704a', stone: '#6b6760' };
    case 'coast':
      return { grassA: '#c2a76f', grassB: '#b59961', dirt: '#9e8250', stone: '#7d7a72' };
    case 'forest':
      return { grassA: '#26422c', grassB: '#1f3724', dirt: '#5c4b37', stone: '#4c4b4e' };
    case 'mist':
      return { grassA: '#3a5450', grassB: '#314946', dirt: '#69665e', stone: '#5b6469' };
    case 'canyon':
      return { grassA: '#8b4d33', grassB: '#7a412a', dirt: '#a66542', stone: '#6b483d' };
    case 'ruins':
      return { grassA: '#35373d', grassB: '#2d2f35', dirt: '#494542', stone: '#494b54' };
    case 'swamp':
      return { grassA: '#2f452d', grassB: '#263925', dirt: '#524938', stone: '#464d47' };
    case 'desert':
      return { grassA: '#c9a259', grassB: '#bd964c', dirt: '#ad823e', stone: '#8a7657' };
    case 'snow':
      return { grassA: '#a5becd', grassB: '#97b2c2', dirt: '#768996', stone: '#687a87' };
    case 'volcano':
      return { grassA: '#332927', grassB: '#2a211f', dirt: '#4a352c', stone: '#3c3435' };
  }
}

function drawGroundTile(
  ctx: CanvasRenderingContext2D,
  tile: TileType,
  tx: number,
  ty: number,
  px: number,
  py: number,
  time: number,
  biome: RegionState['biome']
) {
  const colors = getBiomeFloorColors(biome);
  const hash = ((tx * 73856093) ^ (ty * 19349663)) & 255;

  if (tile === 'grass' || tile === 'tree' || tile === 'tree_dark' || tile === 'rock') {
    ctx.fillStyle = (tx + ty) % 2 === 0 ? colors.grassA : colors.grassB;
    ctx.fillRect(px, py, TILE_W + 0.5, TILE_H + 0.5);
    // Subtle pixel grass blades
    if (hash % 3 === 0) {
      ctx.fillStyle = 'rgba(255,255,255,0.06)';
      ctx.fillRect(px + (hash % 36) + 6, py + (hash % 20) + 6, 4, 2);
      ctx.fillRect(px + (hash % 30) + 12, py + (hash % 18) + 12, 3, 2);
    }
  } else if (tile === 'dirt') {
    ctx.fillStyle = colors.dirt;
    ctx.fillRect(px, py, TILE_W + 0.5, TILE_H + 0.5);
    ctx.fillStyle = 'rgba(0,0,0,0.08)';
    if (hash % 2 === 0) ctx.fillRect(px + 10 + (hash % 24), py + 8 + (hash % 16), 6, 3);
  } else if (tile === 'stone_floor') {
    ctx.fillStyle = colors.stone;
    ctx.fillRect(px, py, TILE_W + 0.5, TILE_H + 0.5);
    ctx.strokeStyle = 'rgba(0,0,0,0.22)';
    ctx.lineWidth = 1;
    ctx.strokeRect(px + 0.5, py + 0.5, TILE_W - 1, TILE_H - 1);
    ctx.fillStyle = 'rgba(255,255,255,0.05)';
    ctx.fillRect(px + 2, py + 2, TILE_W - 4, 3);
  } else if (tile === 'wood_floor' || tile === 'bridge') {
    ctx.fillStyle = tile === 'bridge' ? '#7c532e' : '#6d4c2f';
    ctx.fillRect(px, py, TILE_W + 0.5, TILE_H + 0.5);
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    for (let y = 0; y < TILE_H; y += 9) {
      ctx.fillRect(px, py + y, TILE_W, 1.5);
    }
    if (tile === 'bridge') {
      ctx.fillStyle = '#4a2e16';
      ctx.fillRect(px, py, TILE_W, 3);
      ctx.fillRect(px, py + TILE_H - 3, TILE_W, 3);
    }
  } else if (tile === 'water') {
    const wave = Math.sin(time * 2.4 + tx * 0.8 + ty * 0.5) * 0.5 + 0.5;
    ctx.fillStyle = '#1e4e6e';
    ctx.fillRect(px, py, TILE_W + 0.5, TILE_H + 0.5);
    ctx.fillStyle = `rgba(125, 211, 252, ${0.14 + wave * 0.14})`;
    ctx.fillRect(px + 8 + wave * 8, py + 10, 18, 3);
    ctx.fillRect(px + 22 - wave * 6, py + 24, 14, 2);
  } else if (tile === 'swamp_water') {
    const bubble = Math.sin(time * 1.9 + tx * 1.1 + ty * 0.7) * 0.5 + 0.5;
    ctx.fillStyle = '#253d28';
    ctx.fillRect(px, py, TILE_W + 0.5, TILE_H + 0.5);
    ctx.fillStyle = `rgba(132, 204, 22, ${0.12 + bubble * 0.18})`;
    ctx.fillRect(px + 10, py + 12, 16, 3);
    if (hash % 5 === 0) {
      ctx.beginPath();
      ctx.arc(px + 28, py + 20, 2 + bubble * 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (tile === 'lava') {
    const glow = Math.sin(time * 3.1 + tx * 0.9 + ty * 0.6) * 0.5 + 0.5;
    ctx.fillStyle = '#991b1b';
    ctx.fillRect(px, py, TILE_W + 0.5, TILE_H + 0.5);
    ctx.fillStyle = `rgba(251, 146, 60, ${0.45 + glow * 0.45})`;
    ctx.fillRect(px + 6, py + 8, TILE_W - 12, TILE_H - 16);
    ctx.fillStyle = `rgba(254, 240, 138, ${0.3 + glow * 0.4})`;
    ctx.fillRect(px + 14 + glow * 6, py + 14, 14, 6);
  } else if (tile === 'trap_spike') {
    ctx.fillStyle = colors.stone;
    ctx.fillRect(px, py, TILE_W + 0.5, TILE_H + 0.5);
    ctx.fillStyle = '#1f2937';
    for (let i = 0; i < 3; i++) {
      ctx.fillRect(px + 10 + i * 14, py + 12, 6, 6);
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(px + 12 + i * 14, py + 9, 2, 5);
      ctx.fillStyle = '#1f2937';
    }
  } else if (tile === 'portal') {
    ctx.fillStyle = '#1e1b4b';
    ctx.fillRect(px, py, TILE_W + 0.5, TILE_H + 0.5);
    const pulse = Math.sin(time * 3.6) * 0.5 + 0.5;
    const grad = ctx.createRadialGradient(
      px + TILE_W / 2,
      py + TILE_H / 2,
      3,
      px + TILE_W / 2,
      py + TILE_H / 2,
      TILE_W * 0.48
    );
    grad.addColorStop(0, `rgba(125, 211, 252, ${0.75 + pulse * 0.2})`);
    grad.addColorStop(0.5, `rgba(99, 102, 241, ${0.45 + pulse * 0.25})`);
    grad.addColorStop(1, 'rgba(30, 27, 75, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(px, py, TILE_W, TILE_H);
  } else {
    // Wall base tile shadow
    ctx.fillStyle = '#1c1917';
    ctx.fillRect(px, py, TILE_W + 0.5, TILE_H + 0.5);
  }

  // Subtle tactical grid edge
  ctx.strokeStyle = 'rgba(0,0,0,0.09)';
  ctx.lineWidth = 1;
  ctx.strokeRect(px, py, TILE_W, TILE_H);
}

function drawWallBlock(ctx: CanvasRenderingContext2D, tile: TileType, px: number, py: number) {
  const topY = py - WALL_EXTRUDE;
  let topColor = '#57534e';
  let frontColor = '#3f3a36';
  let trimColor = '#78716c';

  if (tile === 'wall_wood') {
    topColor = '#784824';
    frontColor = '#522e15';
    trimColor = '#9a6033';
  } else if (tile === 'wall_obsidian') {
    topColor = '#27272a';
    frontColor = '#141417';
    trimColor = '#52525b';
  }

  // Soft cast shadow south of wall
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.fillRect(px, py + TILE_H, TILE_W, 8);

  // Front vertical extruded face (2.5D depth!)
  ctx.fillStyle = frontColor;
  ctx.fillRect(px, py + TILE_H - WALL_EXTRUDE, TILE_W + 0.5, WALL_EXTRUDE + 0.5);
  // Brick/plank mortar detail on front face
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.fillRect(px, py + TILE_H - WALL_EXTRUDE + 8, TILE_W, 1.5);
  ctx.fillRect(px, py + TILE_H - WALL_EXTRUDE + 16, TILE_W, 1.5);
  ctx.fillRect(px + TILE_W * 0.5, py + TILE_H - WALL_EXTRUDE, 1.5, 8);
  ctx.fillRect(px + TILE_W * 0.25, py + TILE_H - WALL_EXTRUDE + 8, 1.5, 8);

  // Roof / Top plane
  ctx.fillStyle = topColor;
  ctx.fillRect(px, topY, TILE_W + 0.5, TILE_H + 0.5);
  ctx.fillStyle = trimColor;
  ctx.fillRect(px, topY, TILE_W + 0.5, 3);
  ctx.fillStyle = 'rgba(0,0,0,0.24)';
  ctx.fillRect(px, topY + TILE_H - 2, TILE_W + 0.5, 2);
}

function getLightingParams(hour: number, biome: RegionState['biome'], hasNightVision: boolean) {
  if (biome === 'ruins') {
    return {
      overlay: hasNightVision ? 'rgba(20, 32, 48, 0.22)' : 'rgba(10, 12, 22, 0.58)',
      lightStrength: 0.9,
      shadowSkew: 0.2,
    };
  }
  if (biome === 'volcano') {
    return {
      overlay: hasNightVision ? 'rgba(35, 16, 12, 0.2)' : 'rgba(32, 10, 8, 0.42)',
      lightStrength: 0.95,
      shadowSkew: 0.15,
    };
  }
  if (biome === 'swamp') {
    return {
      overlay: hasNightVision ? 'rgba(18, 34, 24, 0.18)' : 'rgba(14, 26, 20, 0.44)',
      lightStrength: 0.75,
      shadowSkew: 0.2,
    };
  }

  // Outdoor day-night cycle
  if (hour >= 10 && hour < 16) {
    return { overlay: 'rgba(255, 245, 220, 0.04)', lightStrength: 0.25, shadowSkew: 0.25 };
  }
  if (hour >= 6 && hour < 10) {
    return { overlay: 'rgba(251, 191, 36, 0.09)', lightStrength: 0.4, shadowSkew: -0.45 };
  }
  if (hour >= 16 && hour < 19) {
    return { overlay: 'rgba(234, 88, 12, 0.19)', lightStrength: 0.65, shadowSkew: 0.55 };
  }
  // Night (19..05)
  const darkness = biome === 'town' ? 0.34 : hasNightVision ? 0.22 : 0.56;
  return { overlay: `rgba(11, 15, 36, ${darkness})`, lightStrength: 0.95, shadowSkew: 0.1 };
}

export interface MultiplayerRenderView {
  remotePlayers: RemotePlayerState[];
  partyMemberIds: Set<string>;
  maxActivePartyNpcs: number;
}

export function renderHD2DWorld(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  player: PlayerState,
  world: WorldState,
  rc: RenderContextState,
  time: number,
  dt: number,
  isTitleBackdrop = false,
  multiplayerView?: MultiplayerRenderView
) {
  const region = world.regions[player.regionId];
  ctx.imageSmoothingEnabled = false;

  // Smooth tile-to-tile player interpolation (no blinking/snapping between steps)
  if (
    rc.playerVisualX === null ||
    rc.playerVisualY === null ||
    rc.playerVisualRegionId !== player.regionId ||
    Math.hypot(player.x - rc.playerVisualX, player.y - rc.playerVisualY) > 2.2
  ) {
    rc.playerVisualX = player.x;
    rc.playerVisualY = player.y;
    rc.playerVisualRegionId = player.regionId;
  } else {
    const moveT = 1 - Math.exp(-26 * dt);
    rc.playerVisualX += (player.x - rc.playerVisualX) * moveT;
    rc.playerVisualY += (player.y - rc.playerVisualY) * moveT;
    if (Math.hypot(player.x - rc.playerVisualX, player.y - rc.playerVisualY) < 0.008) {
      rc.playerVisualX = player.x;
      rc.playerVisualY = player.y;
    }
  }
  const pVisX = rc.playerVisualX;
  const pVisY = rc.playerVisualY;
  const stepDistRemaining = Math.hypot(player.x - pVisX, player.y - pVisY);

  // Smooth camera tracking & optional Town NPC Showcase cinematic zoom
  const focus = !isTitleBackdrop ? rc.cameraFocus : null;
  const targetZoom = focus ? focus.zoom : 1;
  rc.currentZoom += (targetZoom - rc.currentZoom) * Math.min(1, dt * 6);
  if (Math.abs(rc.currentZoom - targetZoom) < 0.002) rc.currentZoom = targetZoom;

  const focusX = focus ? focus.tileX + 0.5 : isTitleBackdrop ? 20.0 : pVisX + 0.5;
  const focusY = focus ? focus.tileY + 0.5 : isTitleBackdrop ? 15.0 : pVisY + 0.5;
  const targetCamX = focusX * TILE_W - width / 2 + (isTitleBackdrop ? Math.sin(time * 0.25) * 110 : 0);
  const targetCamY = focusY * TILE_H - height / 2 + (isTitleBackdrop ? Math.cos(time * 0.2) * 45 : 0);
  const maxCamX = Math.max(0, region.width * TILE_W - width);
  const maxCamY = Math.max(0, region.height * TILE_H - height);
  const clampedX = focus
    ? targetCamX
    : region.width * TILE_W > width
      ? Math.max(-40, Math.min(maxCamX + 40, targetCamX))
      : (region.width * TILE_W - width) / 2;
  const clampedY = focus
    ? targetCamY
    : region.height * TILE_H > height
      ? Math.max(-40, Math.min(maxCamY + 40, targetCamY))
      : (region.height * TILE_H - height) / 2;

  const camLerp = focus ? Math.min(1, dt * 5.5) : Math.min(1, dt * 10);
  rc.cameraX += (clampedX - rc.cameraX) * camLerp;
  rc.cameraY += (clampedY - rc.cameraY) * camLerp;

  if (rc.shake > 0.1) {
    rc.shake *= Math.pow(0.001, dt);
  } else {
    rc.shake = 0;
  }
  const shakeX = rc.shake ? (Math.random() - 0.5) * rc.shake * 2 : 0;
  const shakeY = rc.shake ? (Math.random() - 0.5) * rc.shake * 2 : 0;

  // Clear deep background
  ctx.fillStyle = '#0d0b09';
  ctx.fillRect(0, 0, width, height);

  ctx.save();
  if (Math.abs(rc.currentZoom - 1) > 0.005) {
    ctx.translate(width / 2, height / 2);
    ctx.scale(rc.currentZoom, rc.currentZoom);
    ctx.translate(-width / 2, -height / 2);
  }
  ctx.translate(-Math.round(rc.cameraX + shakeX), -Math.round(rc.cameraY + shakeY));

  const viewHalfW = width / (2 * Math.max(0.5, rc.currentZoom));
  const viewHalfH = height / (2 * Math.max(0.5, rc.currentZoom));
  const camCenterX = rc.cameraX + width / 2;
  const camCenterY = rc.cameraY + height / 2;
  const startX = Math.max(0, Math.floor((camCenterX - viewHalfW) / TILE_W) - 2);
  const endX = Math.min(region.width - 1, Math.ceil((camCenterX + viewHalfW) / TILE_W) + 2);
  const startY = Math.max(0, Math.floor((camCenterY - viewHalfH) / TILE_H) - 2);
  const endY = Math.min(region.height - 1, Math.ceil((camCenterY + viewHalfH) / TILE_H) + 3);

  // 1. Ground Pass
  for (let ty = startY; ty <= endY; ty++) {
    for (let tx = startX; tx <= endX; tx++) {
      if (!isTitleBackdrop && !region.explored[ty][tx]) continue;
      drawGroundTile(ctx, region.tiles[ty][tx], tx, ty, tx * TILE_W, ty * TILE_H, time, region.biome);
    }
  }

  // Player-placed traps on floor
  region.traps.forEach((tr) => {
    if (tr.triggered) return;
    const px = tr.x * TILE_W;
    const py = tr.y * TILE_H;
    ctx.strokeStyle = '#a3e635';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(px + TILE_W / 2, py + TILE_H / 2, 11, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = 'rgba(163, 230, 53, 0.25)';
    ctx.fill();
  });

  // 2. Tactical Overlays (Skill Range / Throwable Range / Path Preview / Hover)
  if (!isTitleBackdrop) {
    const activeRange = rc.targetingSkill
      ? rc.targetingSkill.range > 1 && hasPassive(player, 'ranger')
        ? rc.targetingSkill.range + 1
        : rc.targetingSkill.range
      : rc.targetingThrowable
        ? rc.targetingThrowable.range
        : 0;

    if (activeRange > 0) {
      const col = rc.targetingSkill?.color || rc.targetingThrowable?.color || '#38bdf8';
      for (let ty = startY; ty <= endY; ty++) {
        for (let tx = startX; tx <= endX; tx++) {
          const dist = Math.abs(tx - player.x) + Math.abs(ty - player.y);
          if (dist <= activeRange && dist > 0) {
            ctx.fillStyle = `${col}33`;
            ctx.fillRect(tx * TILE_W + 2, ty * TILE_H + 2, TILE_W - 4, TILE_H - 4);
            ctx.strokeStyle = `${col}99`;
            ctx.lineWidth = 1;
            ctx.strokeRect(tx * TILE_W + 2.5, ty * TILE_H + 2.5, TILE_W - 5, TILE_H - 5);
          }
        }
      }
      // AoE preview around hovered tile
      const aoe = rc.targetingSkill?.aoeRadius ?? rc.targetingThrowable?.aoeRadius ?? 0;
      if (rc.hoverTile && Math.abs(rc.hoverTile.x - player.x) + Math.abs(rc.hoverTile.y - player.y) <= activeRange) {
        for (let dy = -aoe; dy <= aoe; dy++) {
          for (let dx = -aoe; dx <= aoe; dx++) {
            const ax = rc.hoverTile.x + dx;
            const ay = rc.hoverTile.y + dy;
            if (ax >= 0 && ax < region.width && ay >= 0 && ay < region.height) {
              ctx.fillStyle = 'rgba(250, 204, 21, 0.34)';
              ctx.fillRect(ax * TILE_W + 1, ay * TILE_H + 1, TILE_W - 2, TILE_H - 2);
            }
          }
        }
      }
    } else if (rc.previewPath.length > 0) {
      rc.previewPath.forEach((step, idx) => {
        ctx.fillStyle = idx === rc.previewPath.length - 1 ? 'rgba(251, 191, 36, 0.45)' : 'rgba(251, 191, 36, 0.22)';
        ctx.beginPath();
        ctx.arc(step.x * TILE_W + TILE_W / 2, step.y * TILE_H + TILE_H / 2, idx === rc.previewPath.length - 1 ? 7 : 4, 0, Math.PI * 2);
        ctx.fill();
      });
    }

    if (rc.hoverTile && region.explored[rc.hoverTile.y]?.[rc.hoverTile.x]) {
      ctx.strokeStyle = 'rgba(251, 191, 36, 0.75)';
      ctx.lineWidth = 2;
      ctx.strokeRect(rc.hoverTile.x * TILE_W + 1, rc.hoverTile.y * TILE_H + 1, TILE_W - 2, TILE_H - 2);
    }
  }

  // 3. Y-Sorted Billboard Entities & Extruded Walls
  type DrawItem = { sortY: number; draw: () => void };
  const queue: DrawItem[] = [];
  const lightInfo = getLightingParams(world.hour, region.biome, hasStatus(player.statuses, 'night_vision'));

  // Walls, Trees & Rocks
  for (let ty = startY; ty <= endY; ty++) {
    for (let tx = startX; tx <= endX; tx++) {
      if (!isTitleBackdrop && !region.explored[ty][tx]) continue;
      const tile = region.tiles[ty][tx];
      const px = tx * TILE_W;
      const py = ty * TILE_H;
      if (tile === 'wall_stone' || tile === 'wall_wood' || tile === 'wall_obsidian') {
        queue.push({
          sortY: ty + 0.45,
          draw: () => drawWallBlock(ctx, tile, px, py),
        });
      } else if (tile === 'tree' || tile === 'tree_dark') {
        const key = tile === 'tree' ? 'tree_meadow' : 'tree_dark';
        queue.push({
          sortY: ty + 0.55,
          draw: () => {
            const sp = getSpriteCanvas(key);
            // Dynamic ground shadow
            ctx.fillStyle = 'rgba(0,0,0,0.34)';
            ctx.beginPath();
            ctx.ellipse(px + TILE_W / 2 + lightInfo.shadowSkew * 10, py + TILE_H - 6, 20, 8, 0, 0, Math.PI * 2);
            ctx.fill();
            const sway = Math.sin(time * 1.4 + tx * 0.7 + ty) * 1.5;
            ctx.drawImage(sp, px + (TILE_W - 60) / 2 + sway, py + TILE_H - 64, 60, 62);
          },
        });
      } else if (tile === 'rock') {
        queue.push({
          sortY: ty + 0.5,
          draw: () => {
            ctx.fillStyle = 'rgba(0,0,0,0.28)';
            ctx.beginPath();
            ctx.ellipse(px + TILE_W / 2, py + TILE_H - 7, 17, 7, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#57534e';
            ctx.fillRect(px + 11, py + 8, 32, 22);
            ctx.fillStyle = '#78716c';
            ctx.fillRect(px + 14, py + 4, 24, 12);
          },
        });
      }
    }
  }

  // Torches & Campfires
  region.torches.forEach((t) => {
    if (!isTitleBackdrop && !region.explored[t.y]?.[t.x]) return;
    queue.push({
      sortY: t.y + 0.5,
      draw: () => {
        const px = t.x * TILE_W;
        const py = t.y * TILE_H;
        const sp = getSpriteCanvas(t.kind === 'campfire' ? 'campfire' : 'torch');
        const flicker = Math.sin(time * 11 + t.x) * 1.5;
        ctx.drawImage(sp, px + 7, py + TILE_H - 42 + flicker * 0.5, 40, 38);
      },
    });
  });

  // Resource Nodes (Ore Veins, Herb/Berry Bushes & Multi-Charge 30s Recovery Markers)
  const renderNow = Date.now();
  region.resources.forEach((r) => {
    if (!isTitleBackdrop && !region.explored[r.y]?.[r.x]) return;
    const chargeStatus = getResourceChargeStatus(r, renderNow);
    const ready = chargeStatus.charges > 0;
    const isOre = r.nodeCategory === 'ore' || isOreNodeKind(r.kind);
    const isNearOrHover =
      !isTitleBackdrop &&
      (Math.abs(player.x - r.x) + Math.abs(player.y - r.y) <= 4 ||
        (rc.hoverTile?.x === r.x && rc.hoverTile?.y === r.y));

    if (!ready) {
      const remSec = chargeStatus.nextChargeSec;
      queue.push({
        sortY: r.y + 0.51,
        draw: () => {
          const cx = r.x * TILE_W + TILE_W / 2;
          const sp = getSpriteCanvas(isOre ? 'res_ore_depleted' : 'res_bush_depleted');
          ctx.save();
          ctx.globalAlpha = 0.68;
          ctx.drawImage(sp, r.x * TILE_W + 9, r.y * TILE_H + 3, 36, 32);
          ctx.globalAlpha = 1;
          if (isNearOrHover && remSec > 0) {
            const label = `0/${chargeStatus.maxCharges} · ${formatCountdownMmSs(remSec)}`;
            ctx.font = 'bold 9px "JetBrains Mono", monospace';
            const tw = ctx.measureText(label).width + 10;
            const bx = cx - tw / 2;
            const by = r.y * TILE_H - 9;
            ctx.fillStyle = 'rgba(15, 11, 8, 0.88)';
            ctx.strokeStyle = isOre ? 'rgba(251, 191, 36, 0.55)' : 'rgba(74, 222, 128, 0.55)';
            ctx.lineWidth = 1;
            ctx.fillRect(bx, by, tw, 13);
            ctx.strokeRect(bx, by, tw, 13);
            ctx.fillStyle = isOre ? '#fde68a' : '#bbf7d0';
            ctx.textAlign = 'center';
            ctx.fillText(label, cx, by + 9.5);
          }
          ctx.restore();
        },
      });
      return;
    }

    const key =
      r.kind === 'ore_copper'
        ? 'res_ore_copper'
        : r.kind === 'ore_iron'
          ? 'res_ore_iron'
          : r.kind === 'ore_silver'
            ? 'res_ore_silver'
            : r.kind === 'ore_gold'
              ? 'res_ore_gold'
              : r.kind === 'ore_mithril'
                ? 'res_ore_mithril'
                : r.kind === 'ore_adamantite'
                  ? 'res_ore_adamantite'
                  : r.kind === 'obsidian_ore'
                    ? 'res_obsidian'
                    : r.kind === 'ore'
                      ? 'res_ore'
                      : r.kind === 'herb_bush'
                        ? 'res_herb_bush'
                        : r.kind === 'berry_bush'
                          ? 'res_berry_bush'
                          : r.kind === 'alch_bush'
                            ? 'res_alch_bush'
                            : r.kind === 'rare_bush'
                              ? 'res_rare_bush'
                              : r.kind === 'berry'
                                ? 'res_berry'
                                : r.kind === 'herb'
                                  ? 'res_herb'
                                  : 'res_swamp_herb';

    const ringColors =
      r.kind === 'ore_copper'
        ? { stroke: '#d97706', fill: 'rgba(217, 119, 6, 0.22)', glow: '#fdba74' }
        : r.kind === 'ore_iron' || r.kind === 'ore'
          ? { stroke: '#cbd5e1', fill: 'rgba(203, 213, 225, 0.22)', glow: '#f1f5f9' }
          : r.kind === 'ore_silver'
            ? { stroke: '#93c5fd', fill: 'rgba(147, 197, 253, 0.22)', glow: '#dbeafe' }
            : r.kind === 'ore_gold'
              ? { stroke: '#facc15', fill: 'rgba(250, 204, 21, 0.26)', glow: '#fef08a' }
              : r.kind === 'ore_mithril'
                ? { stroke: '#22d3ee', fill: 'rgba(34, 211, 238, 0.24)', glow: '#a5f3fc' }
                : r.kind === 'obsidian_ore'
                  ? { stroke: '#a855f7', fill: 'rgba(168, 85, 247, 0.24)', glow: '#e9d5ff' }
                  : r.kind === 'ore_adamantite'
                    ? { stroke: '#f43f5e', fill: 'rgba(244, 63, 94, 0.26)', glow: '#fda4af' }
                    : r.kind === 'herb_bush' || r.kind === 'herb'
                      ? { stroke: '#4ade80', fill: 'rgba(74, 222, 128, 0.22)', glow: '#86efac' }
                      : r.kind === 'berry_bush' || r.kind === 'berry'
                        ? { stroke: '#fb923c', fill: 'rgba(251, 146, 60, 0.22)', glow: '#fed7aa' }
                        : r.kind === 'alch_bush'
                          ? { stroke: '#38bdf8', fill: 'rgba(56, 189, 248, 0.24)', glow: '#bae6fd' }
                          : r.kind === 'rare_bush'
                            ? { stroke: '#e879f9', fill: 'rgba(232, 121, 249, 0.26)', glow: '#f5d0fe' }
                            : { stroke: '#a3e635', fill: 'rgba(163, 230, 53, 0.22)', glow: '#d9f99d' };

    queue.push({
      sortY: r.y + 0.52,
      draw: () => {
        const cx = r.x * TILE_W + TILE_W / 2;
        const cy = r.y * TILE_H + TILE_H - 9;
        const phase = time * 3.2 + r.x * 0.7 + r.y * 1.1;
        const pulse = 0.5 + 0.5 * Math.sin(phase);
        const ripple = (time * 0.85 + (r.x * 0.23 + r.y * 0.31)) % 1;

        ctx.save();
        // Expanding soft ripple ring
        ctx.strokeStyle = ringColors.stroke;
        ctx.globalAlpha = (1 - ripple) * 0.65;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.ellipse(cx, cy, 12 + ripple * 11, 5 + ripple * 5, 0, 0, Math.PI * 2);
        ctx.stroke();

        // Steady glowing ground marker circle directly beneath material
        ctx.globalAlpha = 0.72 + pulse * 0.28;
        ctx.fillStyle = ringColors.fill;
        ctx.beginPath();
        ctx.ellipse(cx, cy, 14 + pulse * 1.6, 6.2 + pulse * 0.8, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = ringColors.stroke;
        ctx.lineWidth = 1.8;
        ctx.stroke();

        // Gentle bobbing material sprite above the ring
        const bobY = Math.sin(phase) * (isOre ? 0.6 : 1.4);
        const sp = getSpriteCanvas(key);
        ctx.globalAlpha = 1;
        ctx.drawImage(sp, r.x * TILE_W + 9, r.y * TILE_H + 1 + bobY, 36, 32);

        // Two subtle rising sparkle motes
        ctx.fillStyle = ringColors.glow;
        for (let i = 0; i < 2; i++) {
          const mp = (time * 0.9 + i * 0.5 + r.x * 0.19) % 1;
          const mx = cx + Math.sin(phase + i * 3.1) * 9;
          const my = cy - 4 - mp * 20;
          ctx.globalAlpha = Math.sin(mp * Math.PI) * 0.85;
          ctx.fillRect(mx - 1, my - 1, 2.2, 2.2);
        }

        // Charge pips & live count badge when nearby/hovered or partially harvested
        if (!isTitleBackdrop && (isNearOrHover || chargeStatus.isRecovering)) {
          ctx.globalAlpha = 1;
          const pipW = 5;
          const pipGap = 2;
          const totalW = chargeStatus.maxCharges * pipW + (chargeStatus.maxCharges - 1) * pipGap;
          const startX = cx - totalW / 2;
          const pipY = r.y * TILE_H + TILE_H - 4;
          for (let i = 0; i < chargeStatus.maxCharges; i++) {
            ctx.fillStyle = i < chargeStatus.charges ? ringColors.stroke : 'rgba(20, 15, 11, 0.85)';
            ctx.fillRect(startX + i * (pipW + pipGap), pipY, pipW, 3);
          }

          if (isNearOrHover) {
            const label =
              chargeStatus.isRecovering && chargeStatus.nextChargeSec > 0
                ? `${chargeStatus.charges}/${chargeStatus.maxCharges} · +1 in ${formatCountdownMmSs(chargeStatus.nextChargeSec)}`
                : `${chargeStatus.charges}/${chargeStatus.maxCharges}`;
            ctx.font = 'bold 9px "JetBrains Mono", monospace';
            const tw = ctx.measureText(label).width + 8;
            const bx = cx - tw / 2;
            const by = r.y * TILE_H - 9;
            ctx.fillStyle = 'rgba(15, 11, 8, 0.86)';
            ctx.strokeStyle = ringColors.stroke;
            ctx.lineWidth = 1;
            ctx.fillRect(bx, by, tw, 13);
            ctx.strokeRect(bx, by, tw, 13);
            ctx.fillStyle = isOre ? '#fde68a' : '#bbf7d0';
            ctx.textAlign = 'center';
            ctx.fillText(label, cx, by + 9.5);
          }
        }
        ctx.restore();
      },
    });
  });

  // Scattered Ground Loot Drops (overflow from full bag or player-dropped items)
  if (!isTitleBackdrop && region.groundDrops && region.groundDrops.length > 0) {
    region.groundDrops.forEach((drop, dIdx) => {
      const dtx = Math.max(0, Math.min(region.width - 1, Math.floor(drop.x + 0.5)));
      const dty = Math.max(0, Math.min(region.height - 1, Math.floor(drop.y + 0.5)));
      if (!region.explored[dty]?.[dtx]) return;
      const tpl = ITEM_TEMPLATES[drop.item.templateId];
      if (!tpl) return;
      const rarityInfo = RARITY_CONFIG[drop.item.rarity] || RARITY_CONFIG.common;
      const rColor = rarityInfo.color;
      const hasBeam = drop.item.rarity === 'rare' || drop.item.rarity === 'epic' || drop.item.rarity === 'legendary';
      const distToPlayer = Math.hypot(drop.x - player.x, drop.y - player.y);
      const isHovered =
        rc.hoverTile !== null && Math.hypot(drop.x - rc.hoverTile.x, drop.y - rc.hoverTile.y) <= 1.05;
      const showLabel = distToPlayer <= 3.1 || isHovered;
      const canPickNow = canFitItemInInventory(player, drop.item.templateId, 1);

      queue.push({
        sortY: drop.y + 0.58,
        draw: () => {
          const cx = drop.x * TILE_W + TILE_W / 2;
          const groundY = drop.y * TILE_H + TILE_H - 9;
          const phase = time * 3.8 + dIdx * 1.3 + drop.x * 0.9;
          const pulse = 0.5 + 0.5 * Math.sin(phase);
          const bobY = Math.sin(phase) * 2.2;

          ctx.save();
          // Vertical rarity light beam for Rare / Epic / Legendary ground loot
          if (hasBeam) {
            const beamH = drop.item.rarity === 'legendary' ? 68 : drop.item.rarity === 'epic' ? 54 : 42;
            const beamW = drop.item.rarity === 'legendary' ? 14 : 10;
            const beamGrad = ctx.createLinearGradient(cx, groundY - beamH, cx, groundY);
            beamGrad.addColorStop(0, 'rgba(0,0,0,0)');
            beamGrad.addColorStop(1, rColor);
            ctx.globalAlpha = 0.24 + pulse * 0.16;
            ctx.fillStyle = beamGrad;
            ctx.fillRect(cx - beamW / 2, groundY - beamH, beamW, beamH);
          }

          // Ground shadow + glowing rarity ring
          ctx.globalAlpha = 0.4;
          ctx.fillStyle = '#000000';
          ctx.beginPath();
          ctx.ellipse(cx, groundY + 1, 11, 4.5, 0, 0, Math.PI * 2);
          ctx.fill();

          ctx.globalAlpha = 0.55 + pulse * 0.35;
          ctx.strokeStyle = rColor;
          ctx.lineWidth = hasBeam ? 2.0 : 1.5;
          ctx.beginPath();
          ctx.ellipse(cx, groundY, 12 + pulse * 1.5, 5.2 + pulse * 0.6, 0, 0, Math.PI * 2);
          ctx.stroke();

          // Bobbing item sprite (blinks subtly during final 10s before 60s despawn)
          const remMs = Math.max(0, GROUND_LOOT_DESPAWN_MS - (Date.now() - (drop.droppedAt || Date.now())));
          const expiringSoon = remMs <= 10_000;
          const blinkAlpha = expiringSoon ? 0.35 + 0.65 * Math.abs(Math.sin(time * 9.5)) : 1;
          ctx.globalAlpha = blinkAlpha;
          const sp = getSpriteCanvas(tpl.spriteKey);
          ctx.drawImage(sp, cx - 13, groundY - 25 + bobY, 26, 26);

          // Stack quantity badge
          if (drop.item.quantity > 1) {
            ctx.font = 'bold 9px "JetBrains Mono", monospace';
            ctx.textAlign = 'right';
            ctx.fillStyle = 'rgba(13, 11, 9, 0.88)';
            ctx.fillRect(cx + 2, groundY - 10 + bobY, 15, 10);
            ctx.fillStyle = '#fde68a';
            ctx.fillText(`x${drop.item.quantity}`, cx + 16, groundY - 2 + bobY);
          }

          // Final 10s despawn timer badge
          if (expiringSoon) {
            ctx.globalAlpha = 0.95;
            const remSec = Math.max(1, Math.ceil(remMs / 1000));
            ctx.font = 'bold 8.5px "JetBrains Mono", monospace';
            ctx.textAlign = 'center';
            ctx.fillStyle = 'rgba(13, 11, 9, 0.85)';
            ctx.fillRect(cx - 11, groundY - 36 + bobY * 0.5, 22, 10);
            ctx.fillStyle = remSec <= 4 ? '#f87171' : '#fbbf24';
            ctx.fillText(`${remSec}s`, cx, groundY - 28.5 + bobY * 0.5);
          }

          // Clean item name tag when nearby or hovered
          if (showLabel) {
            ctx.globalAlpha = 1;
            const qtySuffix = drop.item.quantity > 1 ? ` x${drop.item.quantity}` : '';
            const hint =
              distToPlayer <= 2.2
                ? canPickNow
                  ? ' [Space]'
                  : ' [Bag Full]'
                : '';
            const label = `${drop.item.name}${qtySuffix}${hint}`;
            ctx.font = '700 9.5px "Plus Jakarta Sans", sans-serif';
            ctx.textAlign = 'center';
            const tw = ctx.measureText(label).width + 10;
            const bx = cx - tw / 2;
            const by = groundY - (expiringSoon ? 48 : 39) + bobY * 0.5;
            ctx.fillStyle = 'rgba(13, 11, 9, 0.88)';
            ctx.fillRect(bx, by, tw, 14);
            ctx.strokeStyle = distToPlayer <= 2.2 && !canPickNow ? '#f87171' : rColor;
            ctx.lineWidth = 1;
            ctx.strokeRect(bx, by, tw, 14);
            ctx.fillStyle = distToPlayer <= 2.2 && !canPickNow ? '#fca5a5' : rColor;
            ctx.fillText(label, cx, by + 10.5);
          }
          ctx.restore();
        },
      });
    });
  }

  // Chests
  region.chests.forEach((c) => {
    if (!isTitleBackdrop && !region.explored[c.y]?.[c.x]) return;
    queue.push({
      sortY: c.y + 0.56,
      draw: () => {
        const px = c.x * TILE_W;
        const py = c.y * TILE_H;
        ctx.fillStyle = 'rgba(0,0,0,0.34)';
        ctx.beginPath();
        ctx.ellipse(px + TILE_W / 2, py + TILE_H - 6, 16, 6, 0, 0, Math.PI * 2);
        ctx.fill();
        const key = c.opened ? 'chest_opened' : `chest_${c.tier}`;
        const sp = getSpriteCanvas(key);
        ctx.drawImage(sp, px + 7, py + TILE_H - 42, 40, 40);
        if (!c.opened && c.locked) {
          ctx.fillStyle = '#fbbf24';
          ctx.font = 'bold 10px "JetBrains Mono", monospace';
          ctx.textAlign = 'center';
          ctx.fillText(c.tier === 'ancient' ? 'ANCIENT' : 'LOCKED', px + TILE_W / 2, py - 4);
        } else if (c.opened && !isTitleBackdrop && Math.hypot(c.x - pVisX, c.y - pVisY) <= 3.8) {
          const remLabel = getChestRespawnRemainingLabel(c, world);
          if (remLabel) {
            const tag = c.isBossReward ? `BOSS ${remLabel}` : `⏳ ${remLabel}`;
            ctx.font = '700 8.5px "JetBrains Mono", monospace';
            ctx.textAlign = 'center';
            const tw = ctx.measureText(tag).width + 8;
            ctx.fillStyle = 'rgba(12, 10, 8, 0.84)';
            ctx.fillRect(px + TILE_W / 2 - tw / 2, py - 15, tw, 13);
            ctx.fillStyle = c.isBossReward ? '#fde047' : '#cbd5e1';
            ctx.fillText(tag, px + TILE_W / 2, py - 5.5);
          }
        }
      },
    });
  });

  // Update Town NPC Proximity Speech Bubble State (auto-triggers when approaching, no Space needed!)
  const bubbleNow = performance.now();
  let activeProximityNpcId: string | null = null;
  if (!isTitleBackdrop && !focus) {
    const livingNpcs = region.npcs.filter(
      (n) =>
        n.role !== 'quest_board' &&
        n.role !== 'storage' &&
        n.role !== 'training_dummy'
    );
    let bestNpc: NpcEntity | null = null;
    let bestDist = Infinity;
    for (const n of livingNpcs) {
      const d = Math.hypot(n.x - pVisX, n.y - pVisY);
      if (d < bestDist) {
        bestDist = d;
        bestNpc = n;
      }
    }

    const curBubble = rc.npcBubbleState;
    if (bestNpc && bestDist <= 2.75) {
      const shouldSwitch =
        !curBubble ||
        curBubble.regionId !== region.id ||
        curBubble.closingAt !== null ||
        (curBubble.npcId !== bestNpc.id && bestDist < 2.2);
      if (shouldSwitch) {
        const prevCount = rc.npcGreetCounters[bestNpc.id] || 0;
        rc.npcGreetCounters[bestNpc.id] = prevCount + 1;
        rc.npcBubbleState = {
          npcId: bestNpc.id,
          regionId: region.id,
          text: getNpcProximityGreeting(bestNpc, player, prevCount),
          openedAt: bubbleNow,
          closingAt: null,
        };
      }
      activeProximityNpcId = rc.npcBubbleState?.npcId || null;
    } else if (curBubble) {
      const curTarget = livingNpcs.find((n) => n.id === curBubble.npcId);
      const curDist = curTarget ? Math.hypot(curTarget.x - pVisX, curTarget.y - pVisY) : 99;
      if (curBubble.regionId !== region.id || !curTarget || curDist > 3.35) {
        if (curBubble.closingAt === null) {
          curBubble.closingAt = bubbleNow;
        } else if (bubbleNow - curBubble.closingAt > 240) {
          rc.npcBubbleState = null;
        }
      } else if (curBubble.closingAt === null) {
        activeProximityNpcId = curBubble.npcId;
      }
    }
  } else {
    rc.npcBubbleState = null;
  }

  // NPCs (Grounded multi-frame idle breathing, blinking, friendly wave & real walking animation!)
  region.npcs.forEach((npc, npcIdx) => {
    const isHighlighted = !isTitleBackdrop && rc.cameraFocus?.highlightNpcId === npc.id;
    const ntx = Math.max(0, Math.min(region.width - 1, Math.floor(npc.x + 0.5)));
    const nty = Math.max(0, Math.min(region.height - 1, Math.floor(npc.y + 0.5)));
    if (!isTitleBackdrop && !isHighlighted && !region.explored[nty]?.[ntx]) return;
    const isProp =
      npc.role === 'quest_board' ||
      npc.role === 'storage' ||
      npc.role === 'training_dummy';
    const npcAnim = isProp
      ? { isMoving: false, walkCycle: 0, facing: 'right' as const }
      : updateEntityWalkAnim(rc, `npc_${npc.id}`, npc.x, npc.y, dt, region, npcIdx % 2 === 0 ? 'right' : 'left', true);

    queue.push({
      sortY: npc.y + 0.65,
      draw: () => {
        const px = npc.x * TILE_W;
        const py = npc.y * TILE_H;
        const cx = px + TILE_W / 2;
        const footY = py + TILE_H - 5;
        const distToPlayer = Math.hypot(npc.x - pVisX, npc.y - pVisY);
        const isGreetingPlayer =
          !isProp &&
          !isTitleBackdrop &&
          rc.npcBubbleState?.npcId === npc.id &&
          rc.npcBubbleState.closingAt === null;
        const waveActive = isGreetingPlayer && bubbleNow - (rc.npcBubbleState?.openedAt || 0) < 1100;

        // Turn politely toward the player when they approach!
        let facingSign: 1 | -1 = npcAnim.facing === 'left' ? -1 : 1;
        if (!isProp && !isTitleBackdrop && !npcAnim.isMoving && distToPlayer <= 3.1) {
          facingSign = pVisX < npc.x ? -1 : 1;
        }

        const idle = isProp
          ? { offsetX: 0, offsetY: 0, tiltRad: 0, scaleX: 1, scaleY: 1, shadowScaleX: 1 }
          : computeIdleTransform('npc', npc.spriteKey, time, npcIdx * 7 + 13);

        // Golden spotlight beam & pulsing ring during Town NPC Showcase cutscene
        if (isHighlighted) {
          const pulse = 0.5 + 0.5 * Math.sin(time * 5.2);
          ctx.save();
          const beam = ctx.createLinearGradient(cx, footY - 120, cx, footY + 10);
          beam.addColorStop(0, 'rgba(251, 191, 36, 0)');
          beam.addColorStop(0.55, `rgba(251, 191, 36, ${0.18 + pulse * 0.1})`);
          beam.addColorStop(1, `rgba(253, 224, 71, ${0.34 + pulse * 0.14})`);
          ctx.fillStyle = beam;
          ctx.beginPath();
          ctx.moveTo(cx - 26, footY - 120);
          ctx.lineTo(cx + 26, footY - 120);
          ctx.lineTo(cx + 34, footY + 4);
          ctx.lineTo(cx - 34, footY + 4);
          ctx.closePath();
          ctx.fill();

          ctx.strokeStyle = `rgba(253, 224, 71, ${0.7 + pulse * 0.3})`;
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.ellipse(cx, footY, 22 + pulse * 4, 9 + pulse * 2, 0, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }

        const npcPose = isProp
          ? 'idle0'
          : selectSpriteAnimPose(npcAnim.isMoving, npcAnim.walkCycle, time, npcIdx * 7 + 13, {
              greetingWave: waveActive,
            });
        const stepShadowMult =
          npcPose === 'walk2' || npcPose === 'walk4' ? 0.92 : npcPose === 'walk1' || npcPose === 'walk3' ? 1.05 : 1;

        ctx.fillStyle = 'rgba(0,0,0,0.36)';
        ctx.beginPath();
        ctx.ellipse(cx, footY, (isProp ? 18 : 14) * idle.shadowScaleX * stepShadowMult, 6, 0, 0, Math.PI * 2);
        ctx.fill();

        const sp = isProp ? getSpriteCanvas(npc.spriteKey) : getAnimatedSpriteCanvas(npc.spriteKey, npcPose);
        const w = isProp ? 44 : 40;
        const h = 44;
        ctx.save();
        if (isHighlighted) {
          ctx.filter = 'brightness(1.22)';
        }
        ctx.translate(cx + idle.offsetX * w, footY + idle.offsetY * h);
        ctx.rotate(npcAnim.isMoving ? 0 : idle.tiltRad);
        ctx.scale((isProp ? 1 : facingSign) * idle.scaleX, idle.scaleY);
        ctx.drawImage(sp, -w / 2, -h, w, h);
        ctx.restore();

        // Hide the small static name pill while the full interactive speech bubble is displayed for this NPC
        if (activeProximityNpcId === npc.id) return;

        // Clean label above NPC / Facility
        ctx.font = '600 10px "Plus Jakarta Sans", sans-serif';
        ctx.textAlign = 'center';
        const hasClaimableQuest = npc.role === 'quest_board' && player.quests.some((q) => q.completed && !q.claimed);
        const tag =
          npc.role === 'quest_board'
            ? hasClaimableQuest
              ? 'Quest Board [!]'
              : 'Quest Board'
            : npc.role === 'storage'
              ? 'Warehouse'
              : npc.role === 'training_dummy'
                ? 'Training Altar'
                : npc.role === 'mercenary_guild'
                  ? 'Mercenary Guild'
                  : npc.role === 'tavern_keeper'
                    ? 'Tavern'
                    : npc.role === 'adventurer'
                      ? `${npc.name} [Party]`
                      : npc.title.split(' ')[0];
        ctx.fillStyle = isHighlighted
          ? 'rgba(120, 53, 15, 0.94)'
          : hasClaimableQuest
            ? 'rgba(6, 78, 59, 0.92)'
            : 'rgba(13, 11, 9, 0.78)';
        const tw = ctx.measureText(tag).width + 10;
        ctx.fillRect(cx - tw / 2, py - 24, tw, 15);
        ctx.fillStyle = isHighlighted
          ? '#fef08a'
          : hasClaimableQuest
            ? '#4ade80'
            : npc.role === 'quest_board'
              ? '#fde047'
              : npc.role === 'adventurer' || npc.role === 'mercenary_guild'
                ? '#38bdf8'
                : '#fbbf24';
        ctx.fillText(tag, cx, py - 13);
      },
    });
  });

  // Party Allies & Summoned Skeletons (True multi-frame walk cycle, facing & grounded idle!)
  if (!isTitleBackdrop) {
    const maxNpcSlots = multiplayerView?.maxActivePartyNpcs ?? 2;
    let drawnNpcSlots = 0;
    const visibleAllies = player.allies.filter((a) => {
      if (a.kind !== 'party_npc') return true;
      if (drawnNpcSlots < maxNpcSlots) {
        drawnNpcSlots += 1;
        return true;
      }
      return false;
    });
    visibleAllies.forEach((al, alIdx) => {
      if (al.hitFlash > 0) al.hitFlash = Math.max(0, al.hitFlash - dt * 5);
      const isDowned = al.hp <= 0;
      const alAnim = updateEntityWalkAnim(rc, `ally_${al.id}`, al.x, al.y, dt, region, player.facing, !isDowned);
      queue.push({
        sortY: al.y + 0.68,
        draw: () => {
          const px = al.x * TILE_W;
          const py = al.y * TILE_H;
          const cx = px + TILE_W / 2;
          const footY = py + TILE_H - 5;
          const idle = computeIdleTransform('ally', al.spriteKey, time, alIdx * 13 + 19, { dead: isDowned });
          const alPose = selectSpriteAnimPose(alAnim.isMoving && !isDowned, alAnim.walkCycle, time, alIdx * 13 + 19, {
            dead: isDowned,
          });
          const alFacingSign: 1 | -1 = alAnim.facing === 'left' ? -1 : 1;
          const stepShadowMult =
            alPose === 'walk2' || alPose === 'walk4' ? 0.92 : alPose === 'walk1' || alPose === 'walk3' ? 1.05 : 1;

          ctx.fillStyle = isDowned ? 'rgba(244, 63, 94, 0.25)' : 'rgba(56, 189, 248, 0.25)';
          ctx.beginPath();
          ctx.ellipse(cx, footY, 15 * idle.shadowScaleX * stepShadowMult, 6.5, 0, 0, Math.PI * 2);
          ctx.fill();

          const sp = getAnimatedSpriteCanvas(al.spriteKey, alPose);
          const w = 40;
          const h = 44;
          const drawCx = cx + (isDowned || alAnim.isMoving ? 0 : idle.offsetX * w);
          const drawFootY = footY + (isDowned ? 4 : idle.offsetY * h);
          ctx.save();
          if (isDowned) ctx.globalAlpha = 0.45;
          if (al.hitFlash > 0.1) ctx.filter = 'brightness(2.2)';
          ctx.translate(drawCx, drawFootY);
          ctx.rotate(isDowned ? -0.45 : alAnim.isMoving ? 0 : idle.tiltRad * alFacingSign);
          ctx.scale(alFacingSign * idle.scaleX, idle.scaleY);
          ctx.drawImage(sp, -w / 2, -h, w, h);
          ctx.restore();
          if (!isDowned && !alAnim.isMoving) {
            drawIdleQuirkVfx(ctx, idle, drawCx, drawFootY, w, h, alFacingSign);
          }

          // Mini HP bar or KO recovery badge (+ subtle town name badge when strolling in safe zone)
          if (isDowned) {
            ctx.font = '800 9px "Plus Jakarta Sans", sans-serif';
            ctx.textAlign = 'center';
            ctx.fillStyle = '#fda4af';
            ctx.fillText(`KO ${Math.ceil(al.reviveTimer || 0)}s`, cx, py - 8);
          } else {
            if (region.isSafeZone && al.kind === 'party_npc') {
              ctx.font = '600 9.5px "Plus Jakarta Sans", sans-serif';
              ctx.textAlign = 'center';
              const shortName = al.name.split(' ')[0];
              const nw = ctx.measureText(shortName).width + 8;
              ctx.fillStyle = 'rgba(12, 24, 38, 0.78)';
              ctx.fillRect(cx - nw / 2, py - 28, nw, 13);
              ctx.fillStyle = '#7dd3fc';
              ctx.fillText(shortName, cx, py - 18.5);
            }
            const pct = Math.max(0, al.hp / al.maxHp);
            ctx.fillStyle = '#09090b';
            ctx.fillRect(px + 9, py - 14, 36, 4);
            ctx.fillStyle = pct < 0.35 ? '#fb7185' : '#38bdf8';
            ctx.fillRect(px + 9, py - 14, 36 * pct, 4);
          }
        },
      });
    });

    // Live Multiplayer Remote Players in the same region!
    const remoteList = multiplayerView?.remotePlayers || [];
    const partySet = multiplayerView?.partyMemberIds;
    remoteList.forEach((rp, rpIdx) => {
      if (rp.regionId !== region.id) return;
      const isMate = !!partySet?.has(rp.id);
      const isDowned = rp.hp <= 0;
      const rpAnim = updateEntityWalkAnim(
        rc,
        `remote_${rp.id}`,
        rp.renderX,
        rp.renderY,
        dt,
        region,
        rp.facing,
        !isDowned
      );
      const rpSpriteKey =
        rp.jobTier >= 3
          ? `job_${rp.jobId}__t3_fbbf24`
          : rp.jobTier === 2
          ? `job_${rp.jobId}__t2_f59e0b`
          : `job_${rp.jobId}`;
      queue.push({
        sortY: rp.renderY + 0.72,
        draw: () => {
          const px = rp.renderX * TILE_W;
          const py = rp.renderY * TILE_H;
          const cx = px + TILE_W / 2;
          const footY = py + TILE_H - 5;
          const moving = (rpAnim.isMoving || rp.isMoving) && !isDowned;
          const idle = computeIdleTransform('job', rpSpriteKey, time, rpIdx * 23 + 41, { dead: isDowned });
          const pose = selectSpriteAnimPose(moving, rpAnim.walkCycle, time, rpIdx * 23 + 41, { dead: isDowned });
          const faceSign: 1 | -1 = (rpAnim.isMoving ? rpAnim.facing : rp.facing) === 'left' ? -1 : 1;
          const stepShadowMult =
            pose === 'walk2' || pose === 'walk4' ? 0.92 : pose === 'walk1' || pose === 'walk3' ? 1.06 : 1;

          // Distinct ground aura ring (emerald for human party teammate, sky-blue for nearby adventurer)
          ctx.fillStyle = isMate ? 'rgba(16, 185, 129, 0.28)' : 'rgba(56, 189, 248, 0.22)';
          ctx.beginPath();
          ctx.ellipse(cx, footY, 17 * stepShadowMult, 7, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = isMate ? 'rgba(52, 211, 153, 0.85)' : 'rgba(125, 211, 252, 0.65)';
          ctx.lineWidth = isMate ? 1.6 : 1.1;
          ctx.stroke();

          const sp = getAnimatedSpriteCanvas(rpSpriteKey, pose);
          const w = 44;
          const h = 48;

          // Synchronized Remote Skill Cast Body Motion & Cast Ring (exact same motions as local player!)
          const nowMs = performance.now();
          let rSkillAnim: ActiveHeroSkillAnim | null = rc.remoteSkillAnims[rp.id] || null;
          if (rSkillAnim && nowMs - rSkillAnim.startedAt >= rSkillAnim.durationMs) {
            delete rc.remoteSkillAnims[rp.id];
            rSkillAnim = null;
          }
          const rSkillMotion = !isDowned
            ? computeHeroSkillMotionTransform(rSkillAnim, nowMs, faceSign)
            : null;
          const drawCx = cx + (rSkillMotion?.offsetX || 0);
          const drawFootY = footY + (isDowned ? 4 : 0) + (rSkillMotion?.offsetY || 0);

          if (rSkillMotion?.glowColor) {
            ctx.save();
            ctx.globalAlpha = 0.55 * (1 - rSkillMotion.progress * 0.5);
            ctx.strokeStyle = rSkillMotion.glowColor;
            ctx.lineWidth = 2.2;
            ctx.beginPath();
            ctx.ellipse(
              cx,
              footY,
              20 + rSkillMotion.progress * 6,
              8.5 + rSkillMotion.progress * 2.5,
              0,
              0,
              Math.PI * 2
            );
            ctx.stroke();
            ctx.restore();
          }

          ctx.save();
          if (isDowned) ctx.globalAlpha = 0.45;
          else if (rSkillMotion && rSkillMotion.alphaMult < 0.99) ctx.globalAlpha = rSkillMotion.alphaMult;
          ctx.translate(drawCx, drawFootY);
          ctx.rotate(
            (isDowned ? -0.45 : moving ? 0 : idle.tiltRad * faceSign) + (rSkillMotion?.tiltRad || 0)
          );
          ctx.scale(
            faceSign * idle.scaleX * (rSkillMotion?.scaleX ?? 1),
            idle.scaleY * (rSkillMotion?.scaleY ?? 1)
          );
          ctx.drawImage(sp, -w / 2, -h, w, h);
          ctx.restore();
          if (!isDowned && !moving && !rSkillMotion) {
            drawIdleQuirkVfx(ctx, idle, drawCx, drawFootY, w, h, faceSign);
          }

          // Active Shield Barrier Dome & Orbiting Guard Glints on remote player when shielded
          if (!isDowned && rp.shield > 0) {
            const shPulse = 0.72 + 0.25 * Math.sin(time * 5.2 + rpIdx);
            const shY = py + TILE_H - 24;
            ctx.save();
            ctx.fillStyle = `rgba(96, 165, 250, ${0.14 * shPulse})`;
            ctx.beginPath();
            ctx.arc(cx, shY, 22, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = `rgba(125, 211, 252, ${0.88 * shPulse})`;
            ctx.lineWidth = 2.4;
            ctx.beginPath();
            ctx.arc(cx, shY, 22, 0, Math.PI * 2);
            ctx.stroke();
            for (let si = 0; si < 3; si++) {
              const sa = time * 2.8 + (si * Math.PI * 2) / 3;
              const sx = cx + Math.cos(sa) * 22;
              const sy = shY + Math.sin(sa) * 22;
              ctx.fillStyle = '#e0f2fe';
              ctx.beginPath();
              ctx.arc(sx, sy, 2.3, 0, Math.PI * 2);
              ctx.fill();
            }
            ctx.restore();
          }

          // Overhead Nameplate + HP/Shield Bar
          const label = isMate ? `★ ${rp.name} · Lv.${rp.level}` : `${rp.name} · Lv.${rp.level}`;
          ctx.font = '700 9.5px "Plus Jakarta Sans", sans-serif';
          ctx.textAlign = 'center';
          const tw = ctx.measureText(label).width + 10;
          ctx.fillStyle = isMate ? 'rgba(6, 42, 32, 0.88)' : 'rgba(12, 24, 38, 0.84)';
          ctx.fillRect(cx - tw / 2, py - 31, tw, 14);
          ctx.strokeStyle = isMate ? 'rgba(52, 211, 153, 0.75)' : 'rgba(56, 189, 248, 0.5)';
          ctx.lineWidth = 1;
          ctx.strokeRect(cx - tw / 2, py - 31, tw, 14);
          ctx.fillStyle = isMate ? '#6ee7b7' : '#bae6fd';
          ctx.fillText(label, cx, py - 21);

          // HP bar + Shield overlay
          const barW = 40;
          const bx = cx - barW / 2;
          const by = py - 14;
          const hpPct = Math.max(0, Math.min(1, rp.hp / Math.max(1, rp.maxHp)));
          ctx.fillStyle = '#09090b';
          ctx.fillRect(bx, by, barW, 4.5);
          ctx.fillStyle = isMate ? (hpPct < 0.35 ? '#fb7185' : '#34d399') : '#38bdf8';
          ctx.fillRect(bx, by, barW * hpPct, 4.5);
          if (rp.shield > 0) {
            const shPct = Math.min(1, rp.shield / Math.max(1, rp.maxHp));
            ctx.fillStyle = '#7dd3fc';
            ctx.fillRect(bx, by - 2, barW * shPct, 2);
          }
        },
      });
    });
  }

  // Monsters (Float-Coordinate Safe + Passive/Aggressive Badges + Innate/Skill Shield Bars + Attack Windup Telegraph)
  region.monsters.forEach((mob, mobIdx) => {
    const mtx = Math.max(0, Math.min(region.width - 1, Math.floor(mob.x + 0.5)));
    const mty = Math.max(0, Math.min(region.height - 1, Math.floor(mob.y + 0.5)));
    if (!isTitleBackdrop && !region.explored[mty]?.[mtx]) return;
    if (mob.hitFlash > 0) mob.hitFlash = Math.max(0, mob.hitFlash - dt * 5);
    queue.push({
      sortY: mob.y + 0.7,
      draw: () => {
        const px = mob.x * TILE_W;
        const py = mob.y * TILE_H;
        const cx = px + TILE_W / 2;
        const footY = py + TILE_H - 5;
        const scale = mob.tier === 'boss' ? 1.32 : mob.tier === 'elite' ? 1.12 : 1.0;
        const isFrozen = hasStatus(mob.statuses, 'freeze');
        const isWindingUp = (mob.windupTimer || 0) > 0;
        const idle = computeIdleTransform(
          'monster',
          mob.spriteKey,
          time,
          mobIdx * 11 + mob.level * 5 + 3,
          { frozen: isFrozen, isBoss: mob.tier === 'boss' }
        );

        // Ground ring: Attack Wind-up telegraph > Boss/Elite Aura > Alerted Combat Ring
        if (isWindingUp) {
          ctx.strokeStyle = 'rgba(248, 113, 113, 0.95)';
          ctx.fillStyle = 'rgba(239, 68, 68, 0.25)';
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.ellipse(cx, footY, 22 * scale, 10 * scale, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        } else if (mob.tier === 'boss' || mob.tier === 'elite') {
          ctx.strokeStyle = mob.tier === 'boss' ? '#ef4444' : '#c084fc';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.ellipse(cx, footY, 19 * scale, 8 * scale, 0, 0, Math.PI * 2);
          ctx.stroke();
        } else if (mob.alerted) {
          ctx.strokeStyle = 'rgba(239, 68, 68, 0.75)';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.ellipse(cx, footY, 16, 6.5, 0, 0, Math.PI * 2);
          ctx.stroke();
        }

        ctx.fillStyle = 'rgba(0,0,0,0.38)';
        ctx.beginPath();
        ctx.ellipse(cx, footY, 15 * scale * idle.shadowScaleX, 6 * scale, 0, 0, Math.PI * 2);
        ctx.fill();

        const mobAnim = mob.isTrainingDummy
          ? { isMoving: false, walkCycle: 0, facing: 'left' as const }
          : updateEntityWalkAnim(rc, `mob_${mob.id}`, mob.x, mob.y, dt, region, 'left', false);
        const mobPose = mob.isTrainingDummy
          ? 'idle0'
          : selectSpriteAnimPose(mobAnim.isMoving && !isFrozen, mobAnim.walkCycle, time, mobIdx * 11 + mob.level * 5 + 3, {
              frozen: isFrozen,
            });
        const mobFacingSign: 1 | -1 = mobAnim.facing === 'left' ? -1 : 1;

        const sp = mob.isTrainingDummy
          ? getSpriteCanvas(mob.spriteKey)
          : getAnimatedSpriteCanvas(mob.spriteKey, mobPose);
        const w = 42 * scale;
        const h = 44 * scale;

        if (mob.isTrainingDummy) {
          // Real-Time Training Dummy (static wooden post with impact wobble & live DPS HUD!)
          const wobble = mob.hitFlash > 0.05 ? Math.sin(mob.hitFlash * Math.PI * 5) * 0.16 * mob.hitFlash : 0;
          ctx.fillStyle = 'rgba(251, 191, 36, 0.22)';
          ctx.beginPath();
          ctx.ellipse(cx, footY, 20, 8.5, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = 'rgba(251, 191, 36, 0.72)';
          ctx.lineWidth = 1.6;
          ctx.stroke();

          ctx.save();
          if (mob.hitFlash > 0.1) ctx.filter = 'brightness(2.1)';
          ctx.translate(cx, footY);
          ctx.rotate(wobble);
          ctx.drawImage(sp, -w / 2, -h, w, h);
          ctx.restore();

          const nowMs = Date.now();
          const activeDps = mob.dummyLastHitAt && nowMs - mob.dummyLastHitAt <= 4500 && (mob.dummyTotalDmg || 0) > 0;
          ctx.textAlign = 'center';
          ctx.font = '700 10px "Plus Jakarta Sans", sans-serif';
          ctx.fillStyle = '#fde68a';
          ctx.fillText(`Training Dummy · DEF ${mob.def}`, cx, py - 14);

          if (activeDps) {
            const elapsedSec = Math.max(1.0, (nowMs - (mob.dummyFirstHitAt || nowMs)) / 1000);
            const dps = Math.round((mob.dummyTotalDmg || 0) / elapsedSec);
            ctx.font = '700 9.5px "JetBrains Mono", monospace';
            ctx.fillStyle = '#4ade80';
            ctx.fillText(`DPS ${dps} · Total ${mob.dummyTotalDmg}`, cx, py - 26);
          } else {
            ctx.font = '600 9px "Plus Jakarta Sans", sans-serif';
            ctx.fillStyle = '#cbd5e1';
            ctx.fillText('[Click / 1-6] Attack · [Space] DEF', cx, py - 26);
          }
          return;
        }

        const drawCx = cx + (mobAnim.isMoving ? 0 : idle.offsetX * w);
        const drawFootY = footY + idle.offsetY * h;

        ctx.save();
        if (mob.hitFlash > 0.1) {
          ctx.filter = 'brightness(2.5)';
        } else if (isWindingUp) {
          ctx.filter = 'brightness(1.35) saturate(1.4)';
        }
        ctx.translate(drawCx, drawFootY);
        ctx.rotate(mobAnim.isMoving ? 0 : idle.tiltRad);
        ctx.scale(mobFacingSign * idle.scaleX, idle.scaleY);
        ctx.drawImage(sp, -w / 2, -h, w, h);
        ctx.restore();

        if (!mobAnim.isMoving) {
          drawIdleQuirkVfx(ctx, idle, drawCx, drawFootY, w, h, mobFacingSign);
        }

        // Active Shield Aura ring around mob when shielded
        const baseSh = mob.shield || 0;
        const skSh = mob.skillShield || 0;
        const totalSh = baseSh + skSh;
        if (totalSh > 0) {
          ctx.strokeStyle = skSh > 0 ? 'rgba(125, 211, 252, 0.85)' : 'rgba(56, 189, 248, 0.65)';
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.arc(cx, footY - h * 0.46, 20 * scale, 0, Math.PI * 2);
          ctx.stroke();
        }

        // HP bar + Stacked Shield Bar + Behavior/Tier Label
        const pct = Math.max(0, mob.hp / mob.maxHp);
        const barW = mob.tier === 'boss' ? 54 : 40;
        const bx = cx - barW / 2;
        const by = py - (mob.tier === 'boss' ? 24 : 14);
        ctx.fillStyle = 'rgba(9, 9, 11, 0.88)';
        ctx.fillRect(bx - 1, by - 1, barW + 2, 7);
        ctx.fillStyle = mob.tier === 'boss' ? '#f59e0b' : mob.tier === 'elite' ? '#c084fc' : '#ef4444';
        ctx.fillRect(bx, by, barW * pct, 5);

        let topLabelY = by - 4;
        if (totalSh > 0) {
          const maxTotalSh = Math.max(totalSh, (mob.maxShield || 0) + (mob.maxSkillShield || 0), 1);
          const shY = by - 6;
          ctx.fillStyle = 'rgba(9, 9, 11, 0.88)';
          ctx.fillRect(bx - 1, shY - 1, barW + 2, 5);
          const basePct = Math.min(1, baseSh / maxTotalSh);
          const skPct = Math.min(1 - basePct, skSh / maxTotalSh);
          if (baseSh > 0) {
            ctx.fillStyle = '#0284c7'; // Innate regenerating Base Shield
            ctx.fillRect(bx, shY, barW * basePct, 3);
          }
          if (skSh > 0) {
            ctx.fillStyle = '#7dd3fc'; // Non-regenerating Skill Shield
            ctx.fillRect(bx + barW * basePct, shY, barW * skPct, 3);
          }
          topLabelY = shY - 4;
        }

        ctx.font = '700 9.5px "Plus Jakarta Sans", sans-serif';
        ctx.textAlign = 'center';
        if (mob.tier === 'boss' || mob.tier === 'elite') {
          ctx.fillStyle = mob.tier === 'boss' ? '#fbbf24' : '#e879f9';
          const shNote = totalSh > 0 ? ` · SH ${totalSh}` : '';
          ctx.fillText(
            `${mob.tier === 'boss' ? 'BOSS' : 'MINI-BOSS'} Lv.${mob.level}${shNote}`,
            cx,
            topLabelY
          );
        } else {
          ctx.fillStyle = mob.alerted ? '#f87171' : '#e4e4e7';
          ctx.fillText(`Lv.${mob.level}${totalSh > 0 ? ' · SH' : ''}`, cx, topLabelY);
        }

        // Boss / Mini-Boss Casting Progress Bar (2–3s skill channel indicator)
        if (mob.castSkill && mob.castSkill.castTotal > 0) {
          const cs = mob.castSkill;
          const prog = Math.max(0, Math.min(1, 1 - cs.castRemaining / cs.castTotal));
          const cbW = 74;
          const cbX = cx - cbW / 2;
          const cbY = topLabelY - 19;
          ctx.fillStyle = 'rgba(15, 6, 8, 0.92)';
          ctx.fillRect(cbX - 1, cbY - 1, cbW + 2, 8);
          ctx.fillStyle = cs.color;
          ctx.fillRect(cbX, cbY, cbW * prog, 6);
          ctx.strokeStyle = '#fde68a';
          ctx.lineWidth = 1;
          ctx.strokeRect(cbX - 0.5, cbY - 0.5, cbW + 1, 7);
          ctx.font = '800 9px "Plus Jakarta Sans", sans-serif';
          ctx.fillStyle = '#fef08a';
          ctx.fillText(`${cs.label} ${Math.max(0, cs.castRemaining).toFixed(1)}s`, cx, cbY - 3);
        }
      },
    });
  });

  // Dash Afterimages (crisp fading stride silhouettes behind local & remote players during Dash!)
  if (!isTitleBackdrop && rc.rtDashAfterimages && rc.rtDashAfterimages.length > 0) {
    const heroSp = getAnimatedSpriteCanvas(getPlayerHeroSpriteKey(player), 'walk1');
    const nowMs = performance.now();
    for (const img of rc.rtDashAfterimages) {
      if (nowMs < img.createdAt) continue;
      const rem = 1 - Math.max(0, nowMs - img.createdAt) / Math.max(1, img.durationMs);
      if (rem <= 0) continue;
      const alpha = Math.max(0, Math.min(1, rem)) * 0.45;
      const imgSp = img.spriteKey ? getAnimatedSpriteCanvas(img.spriteKey, 'walk1') : heroSp;
      queue.push({
        sortY: img.y + 0.65,
        draw: () => {
          const ax = img.x * TILE_W + TILE_W / 2;
          const ay = img.y * TILE_H + TILE_H - 5;
          const fSign = img.facing === 'left' ? -1 : 1;
          ctx.save();
          ctx.globalAlpha = alpha;
          ctx.filter = 'brightness(1.5) saturate(1.4)';
          ctx.translate(ax, ay);
          ctx.scale(fSign, 1);
          ctx.drawImage(imgSp, -21, -46, 42, 46);
          ctx.restore();
        },
      });
    }
  }

  // Player Billboard (True 4-Frame Pixel Walk Cycle + Grounded Breathing/Blink Idle + Tier 2/3 Evolution!)
  if (!isTitleBackdrop) {
    if (player.hitFlash > 0) player.hitFlash = Math.max(0, player.hitFlash - dt * 5);
    const heroSpriteKey = getPlayerHeroSpriteKey(player);
    const curJd = player.jobData?.[player.activeJob];
    const activeTier = curJd?.tier3BranchId ? 3 : curJd?.tier2BranchId ? 2 : 1;
    const isDashingNow = (player.dashTimer || 0) > 0.01;
    const playerAnim = updateEntityWalkAnim(rc, 'player', pVisX, pVisY, dt, region, player.facing, !isDashingNow);
    const isPlayerWalking = (playerAnim.isMoving || stepDistRemaining > 0.03) && !rc.gatheringAnim && !isDashingNow;

    queue.push({
      sortY: pVisY + 0.72,
      draw: () => {
        const px = pVisX * TILE_W;
        const py = pVisY * TILE_H;
        const cx = px + TILE_W / 2;
        const footY = py + TILE_H - 5;
        const isStealth = hasStatus(player.statuses, 'stealth');
        const hasShield = hasStatus(player.statuses, 'shield');
        const isFrozen = hasStatus(player.statuses, 'freeze');
        const isDashing = (player.dashTimer || 0) > 0.01;
        const facingSign: 1 | -1 = player.facing === 'left' ? -1 : 1;
        const idle = computeIdleTransform('job', heroSpriteKey, time, 7, { frozen: isFrozen });
        const playerPose = isDashing
          ? 'walk1'
          : selectSpriteAnimPose(isPlayerWalking && !isFrozen, playerAnim.walkCycle, time, 7, { frozen: isFrozen });
        const stepShadowMult =
          playerPose === 'walk2' || playerPose === 'walk4' ? 0.92 : playerPose === 'walk1' || playerPose === 'walk3' ? 1.06 : 1;

        // Player tactical ring (enhanced prestige aura for Tier 2 & Tier 3 jobs!)
        ctx.strokeStyle = isDashing
          ? 'rgba(56, 189, 248, 0.95)'
          : activeTier >= 3
          ? 'rgba(254, 240, 138, 0.92)'
          : activeTier === 2
          ? 'rgba(251, 146, 60, 0.85)'
          : 'rgba(251, 191, 36, 0.7)';
        ctx.lineWidth = activeTier >= 2 ? 2 : 1.5;
        ctx.beginPath();
        ctx.ellipse(cx, footY, activeTier >= 2 ? 18 : 16, activeTier >= 2 ? 8 : 7, 0, 0, Math.PI * 2);
        ctx.stroke();

        if (activeTier >= 2) {
          const auraPulse = 0.25 + 0.18 * Math.sin(time * 4.2);
          ctx.strokeStyle =
            activeTier >= 3
              ? `rgba(253, 224, 71, ${auraPulse + 0.25})`
              : `rgba(251, 191, 36, ${auraPulse + 0.15})`;
          ctx.lineWidth = 1.2;
          ctx.setLineDash([4, 3]);
          ctx.beginPath();
          ctx.ellipse(cx, footY, 22, 9.5, 0, 0, Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);
        }

        ctx.fillStyle = 'rgba(0,0,0,0.4)';
        ctx.beginPath();
        ctx.ellipse(cx + lightInfo.shadowSkew * 6, footY, 14 * idle.shadowScaleX * stepShadowMult, 6, 0, 0, Math.PI * 2);
        ctx.fill();

        const sp = getAnimatedSpriteCanvas(heroSpriteKey, playerPose);
        const w = 42;
        const h = 46;

        // Dedicated Mining / Harvesting body lunge & rhythmic strike tilt
        let gatherOffsetX = 0;
        let gatherOffsetY = 0;
        let gatherTilt = 0;
        let gatherScaleX = 1;
        let gatherScaleY = 1;
        if (rc.gatheringAnim) {
          const gElapsed = Math.max(0, performance.now() - rc.gatheringAnim.startedAt);
          const cycle = (gElapsed % 750) / 750; // 4 strikes across 3.0 seconds
          const dirX = Math.sign(rc.gatheringAnim.nodeX - pVisX) || facingSign;
          const dirY = Math.sign(rc.gatheringAnim.nodeY - pVisY);
          if (rc.gatheringAnim.isOre) {
            // Wind-up back (0..0.45), snappy downward pickaxe strike (0.45..0.68), recover (0.68..1.0)
            const swingWave =
              cycle < 0.45
                ? -Math.sin((cycle / 0.45) * Math.PI * 0.5) * 0.55
                : cycle < 0.68
                  ? Math.sin(((cycle - 0.45) / 0.23) * Math.PI * 0.5)
                  : Math.cos(((cycle - 0.68) / 0.32) * Math.PI * 0.5);
            gatherOffsetX = dirX * swingWave * 7.5;
            gatherOffsetY = dirY * swingWave * 4 - (cycle < 0.45 ? (cycle / 0.45) * 3 : 0);
            gatherTilt = swingWave * 0.22 * (dirX >= 0 ? 1 : -1);
            gatherScaleX = 1 + Math.max(0, swingWave) * 0.06;
            gatherScaleY = 1 - Math.max(0, swingWave) * 0.05;
          } else {
            // Gentle crouching sickle/foraging sweep toward the bush
            const sweep = Math.sin(cycle * Math.PI * 2);
            const crouch = 0.5 + 0.5 * Math.sin(cycle * Math.PI);
            gatherOffsetX = dirX * (4 + sweep * 3.5);
            gatherOffsetY = dirY * 2.5 + crouch * 2.2;
            gatherTilt = (0.1 + sweep * 0.14) * (dirX >= 0 ? 1 : -1);
            gatherScaleX = 1 + crouch * 0.04;
            gatherScaleY = 1 - crouch * 0.06;
          }
        }

        // Hero Active Skill Cast Motion (0.5s – 1.0s tailored lunge / slam / spin / channel / recoil)
        const skillMotion = !rc.gatheringAnim
          ? computeHeroSkillMotionTransform(rc.activeSkillAnim, performance.now(), facingSign)
          : null;

        // Strictly grounded feet (no floating walkHop!), plus gathering & active skill motion
        const drawCx =
          cx +
          (isPlayerWalking ? 0 : idle.offsetX * w * facingSign) +
          gatherOffsetX +
          (skillMotion?.offsetX || 0);
        const drawFootY =
          footY +
          (isPlayerWalking ? 0 : idle.offsetY * h) +
          gatherOffsetY +
          (skillMotion?.offsetY || 0);

        if (skillMotion?.glowColor) {
          ctx.save();
          ctx.globalAlpha = 0.55 * (1 - skillMotion.progress * 0.5);
          ctx.strokeStyle = skillMotion.glowColor;
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.ellipse(cx, footY, 20 + skillMotion.progress * 6, 8.5 + skillMotion.progress * 2.5, 0, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }

        ctx.save();
        if (isStealth) ctx.globalAlpha = 0.45;
        else if (skillMotion && skillMotion.alphaMult < 0.99) ctx.globalAlpha = skillMotion.alphaMult;
        if (player.hitFlash > 0.1) ctx.filter = 'brightness(2.2)';

        // Rogue shadow-flicker afterimage during unique dagger-spin quirk (idle only)
        if (!isPlayerWalking && idle.quirkActive && player.activeJob === 'rogue' && !rc.gatheringAnim) {
          ctx.save();
          ctx.globalAlpha = 0.25 * Math.sin(idle.quirkProgress * Math.PI);
          ctx.translate(drawCx - facingSign * 7, drawFootY);
          ctx.scale(facingSign * idle.scaleX, idle.scaleY);
          ctx.drawImage(sp, -w / 2, -h, w, h);
          ctx.restore();
        }

        ctx.translate(drawCx, drawFootY);
        ctx.rotate((isPlayerWalking ? 0 : idle.tiltRad * facingSign) + gatherTilt + (skillMotion?.tiltRad || 0));
        ctx.scale(
          facingSign * idle.scaleX * gatherScaleX * (skillMotion?.scaleX ?? 1),
          idle.scaleY * gatherScaleY * (skillMotion?.scaleY ?? 1)
        );
        ctx.drawImage(sp, -w / 2, -h, w, h);
        ctx.restore();

        // Slim skill animation completion bar right beneath feet while finishing 0.5-1.0s skill animation
        if (skillMotion && rc.activeSkillAnim) {
          const barW = 34;
          const barX = cx - barW / 2;
          const barY = footY + 8;
          ctx.save();
          ctx.fillStyle = 'rgba(10, 8, 6, 0.85)';
          ctx.fillRect(barX, barY, barW, 3.5);
          ctx.fillStyle = rc.activeSkillAnim.color;
          ctx.fillRect(barX, barY, barW * (1 - skillMotion.progress), 3.5);
          ctx.strokeStyle = 'rgba(255,255,255,0.35)';
          ctx.lineWidth = 0.75;
          ctx.strokeRect(barX - 0.5, barY - 0.5, barW + 1, 4.5);
          ctx.restore();
        }

        if (!rc.gatheringAnim && !isPlayerWalking && !isDashing && !skillMotion) {
          drawIdleQuirkVfx(ctx, idle, drawCx, drawFootY, w, h, facingSign);
        }

        // Active Shield Barrier Dome & Orbiting Guard Glints (Aegis Bash / Iron Riposte / Shield skills)
        if (hasShield) {
          const shPulse = 0.72 + 0.25 * Math.sin(time * 5.2);
          const shY = py + TILE_H - 24;
          ctx.save();
          ctx.fillStyle = `rgba(96, 165, 250, ${0.14 * shPulse})`;
          ctx.beginPath();
          ctx.arc(cx, shY, 22, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = `rgba(125, 211, 252, ${0.88 * shPulse})`;
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          ctx.arc(cx, shY, 22, 0, Math.PI * 2);
          ctx.stroke();
          // Orbiting shield crest sparks
          for (let si = 0; si < 3; si++) {
            const sa = time * 2.8 + (si * Math.PI * 2) / 3;
            const sx = cx + Math.cos(sa) * 22;
            const sy = shY + Math.sin(sa) * 22;
            ctx.fillStyle = '#e0f2fe';
            ctx.beginPath();
            ctx.arc(sx, sy, 2.3, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();
        }

        // Active Defense Buff Aura (Iron Riposte / Tessen Gale Parry / Guard Buffs)
        if (hasStatus(player.statuses, 'buff_def')) {
          const defY = py + TILE_H - 22;
          const rot = time * 2.4;
          ctx.save();
          ctx.strokeStyle = 'rgba(56, 189, 248, 0.92)';
          ctx.lineWidth = 2.6;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.arc(cx, defY, 18.5, rot - 0.55, rot + 0.55);
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(cx, defY, 18.5, rot + Math.PI - 0.55, rot + Math.PI + 0.55);
          ctx.stroke();
          ctx.restore();
        }

        // Active Offensive / Magic / Agility Buff Rising Aura Sparks
        const hasOffBuff = hasStatus(player.statuses, 'buff_str') || hasStatus(player.statuses, 'rage') || hasStatus(player.statuses, 'taunt');
        const hasMagBuff = hasStatus(player.statuses, 'buff_int');
        const hasAgiBuff = hasStatus(player.statuses, 'buff_agi');
        if (hasOffBuff || hasMagBuff || hasAgiBuff) {
          const auraColor = hasOffBuff
            ? 'rgba(251, 146, 60, 0.85)'
            : hasMagBuff
            ? 'rgba(192, 132, 252, 0.85)'
            : 'rgba(74, 222, 128, 0.85)';
          ctx.save();
          ctx.strokeStyle = auraColor;
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.ellipse(cx, footY, 19.5, 8.5, 0, 0, Math.PI * 2);
          ctx.stroke();
          ctx.fillStyle = auraColor;
          for (let bi = 0; bi < 4; bi++) {
            const prog = (time * 1.35 + bi * 0.25) % 1;
            const ang = bi * 1.57 + time * 1.8;
            const bx = cx + Math.cos(ang) * 14;
            const by = footY - 4 - prog * 34;
            ctx.globalAlpha = Math.sin(prog * Math.PI) * 0.9;
            ctx.fillRect(bx - 1.5, by - 1.5, 3, 3);
          }
          ctx.restore();
        }

        // Active DoT Danger Ring (Poison / Burn / Bleed) so player stays alert to use Cure potions!
        const hasPoison = hasStatus(player.statuses, 'poison');
        const hasBurn = hasStatus(player.statuses, 'burn');
        const hasBleed = hasStatus(player.statuses, 'bleed');
        if (hasPoison || hasBurn || hasBleed) {
          const dotPulse = 0.55 + 0.45 * Math.sin(time * 8.5);
          const dotCol = hasPoison
            ? `rgba(74, 222, 128, ${dotPulse})`
            : hasBleed
            ? `rgba(244, 63, 94, ${dotPulse})`
            : `rgba(251, 146, 60, ${dotPulse})`;
          ctx.save();
          ctx.strokeStyle = dotCol;
          ctx.lineWidth = 2.2;
          ctx.setLineDash([4, 3]);
          ctx.beginPath();
          ctx.ellipse(cx, footY, 21, 9.5, 0, 0, Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.restore();
        }
      },
    });
  }

  // 3a. Ground-Layer Boss & Mini-Boss Danger Telegraphs (drawn cleanly beneath entities!)
  if (!isTitleBackdrop) {
    region.monsters.forEach((mob) => {
      if (!mob.castSkill || mob.castSkill.castTotal <= 0) return;
      const cs = mob.castSkill;
      const prog = Math.max(0, Math.min(1, 1 - cs.castRemaining / cs.castTotal));
      const pulse = 0.55 + 0.45 * Math.sin(time * 9.0);
      const originX = (mob.x + 0.5) * TILE_W;
      const originY = (mob.y + 0.5) * TILE_H;

      ctx.save();
      ctx.translate(originX, originY);
      ctx.scale(TILE_W, TILE_H); // Exact tile-coordinate space so visual lanes match physics collision 1:1

      if (cs.shape === 'lane') {
        const halfW = cs.laneWidth || 1.1;
        ctx.rotate(cs.angle);
        // Base danger lane corridor
        ctx.fillStyle = 'rgba(239, 68, 68, 0.22)';
        ctx.fillRect(0, -halfW, cs.range, halfW * 2);
        // Advancing charge fill showing cast progress (0% -> 100%)
        ctx.fillStyle = `rgba(249, 115, 22, ${0.26 + prog * 0.28})`;
        ctx.fillRect(0, -halfW, cs.range * prog, halfW * 2);
        // Outer dashed warning border
        ctx.strokeStyle = `rgba(254, 202, 202, ${0.65 + pulse * 0.3})`;
        ctx.lineWidth = 2.4 / TILE_W;
        ctx.setLineDash([0.24, 0.14]);
        ctx.strokeRect(0, -halfW, cs.range, halfW * 2);
        ctx.setLineDash([]);
        // Directional chevron arrows along the charge lane
        ctx.strokeStyle = `rgba(254, 240, 138, ${0.55 + pulse * 0.4})`;
        ctx.lineWidth = 2.2 / TILE_W;
        for (let d = 1.0; d < cs.range - 0.5; d += 1.35) {
          ctx.beginPath();
          ctx.moveTo(d - 0.35, -halfW * 0.48);
          ctx.lineTo(d + 0.18, 0);
          ctx.lineTo(d - 0.35, halfW * 0.48);
          ctx.stroke();
        }
      } else if (cs.shape === 'fan') {
        const spreadRad = ((cs.spreadDeg || 60) * Math.PI) / 180;
        const startA = cs.angle - spreadRad / 2;
        const endA = cs.angle + spreadRad / 2;
        // Outer danger cone
        ctx.fillStyle = 'rgba(239, 68, 68, 0.16)';
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.arc(0, 0, cs.range, startA, endA);
        ctx.closePath();
        ctx.fill();
        // Expanding inner cast fill wedge
        ctx.fillStyle = `rgba(251, 146, 60, ${0.22 + prog * 0.25})`;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.arc(0, 0, cs.range * prog, startA, endA);
        ctx.closePath();
        ctx.fill();
        // Outer cone border
        ctx.strokeStyle = `rgba(253, 186, 116, ${0.62 + pulse * 0.32})`;
        ctx.lineWidth = 2.2 / TILE_W;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.arc(0, 0, cs.range, startA, endA);
        ctx.closePath();
        ctx.stroke();
        // Individual projectile trajectory warning lanes
        const count = cs.projCount || 5;
        ctx.strokeStyle = `rgba(254, 240, 138, ${0.45 + prog * 0.45})`;
        ctx.lineWidth = 1.6 / TILE_W;
        ctx.setLineDash([0.26, 0.18]);
        for (let i = 0; i < count; i++) {
          const rayA = count === 1 ? cs.angle : startA + (spreadRad * i) / (count - 1);
          ctx.beginPath();
          ctx.moveTo(Math.cos(rayA) * 0.4, Math.sin(rayA) * 0.4);
          ctx.lineTo(Math.cos(rayA) * cs.range, Math.sin(rayA) * cs.range);
          ctx.stroke();
        }
        ctx.setLineDash([]);
      } else {
        // Circle AoE / Radial Nova telegraph
        ctx.fillStyle = 'rgba(239, 68, 68, 0.17)';
        ctx.beginPath();
        ctx.arc(0, 0, cs.range, 0, Math.PI * 2);
        ctx.fill();
        // Expanding charge-up circle matching cast progress
        ctx.fillStyle = `rgba(244, 63, 94, ${0.22 + prog * 0.28})`;
        ctx.beginPath();
        ctx.arc(0, 0, cs.range * prog, 0, Math.PI * 2);
        ctx.fill();
        // Pulsing outer danger ring
        ctx.strokeStyle = `rgba(253, 164, 175, ${0.7 + pulse * 0.28})`;
        ctx.lineWidth = 2.6 / TILE_W;
        ctx.setLineDash([0.3, 0.16]);
        ctx.beginPath();
        ctx.arc(0, 0, cs.range, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        // Radial projectile spokes for Boss Cataclysm Nova
        if (cs.projCount && cs.projCount > 1) {
          ctx.strokeStyle = `rgba(254, 240, 138, ${0.45 + prog * 0.45})`;
          ctx.lineWidth = 1.6 / TILE_W;
          ctx.setLineDash([0.24, 0.18]);
          for (let i = 0; i < cs.projCount; i++) {
            const spokeA = cs.angle + (Math.PI * 2 * i) / cs.projCount;
            ctx.beginPath();
            ctx.moveTo(0, 0);
            ctx.lineTo(Math.cos(spokeA) * cs.range, Math.sin(spokeA) * cs.range);
            ctx.stroke();
          }
          ctx.setLineDash([]);
        }
      }

      ctx.restore();
    });

    // 3a-ii. Ground-Layer Active Boss & Mini-Boss Area Skill Eruptions (vivid animated effect filling exact hit area!)
    if (rc.rtHazardZones.length > 0) {
      const HAZARD_PALETTE: Record<HazardElement, { core: string; mid: string; outer: string; rgb: string }> = {
        fire: { core: '#fef08a', mid: '#f97316', outer: '#dc2626', rgb: '249, 115, 22' },
        ice: { core: '#f0f9ff', mid: '#38bdf8', outer: '#0284c7', rgb: '56, 189, 248' },
        lightning: { core: '#fefce8', mid: '#facc15', outer: '#a855f7', rgb: '250, 204, 21' },
        poison: { core: '#dcfce7', mid: '#4ade80', outer: '#15803d', rgb: '74, 222, 128' },
        dark: { core: '#f5d0fe', mid: '#c084fc', outer: '#7e22ce', rgb: '192, 132, 252' },
        quake: { core: '#fef3c7', mid: '#fb923c', outer: '#b91c1c', rgb: '251, 146, 60' },
      };

      rc.rtHazardZones.forEach((z) => {
        if (z.regionId !== region.id) return;
        const p = Math.max(0, Math.min(1, z.elapsed / Math.max(0.01, z.duration)));
        const fadeOut = p > 0.78 ? Math.max(0, 1 - (p - 0.78) / 0.22) : 1;
        const flashIn = p < 0.16 ? 1 - p / 0.16 : 0;
        const pal = HAZARD_PALETTE[z.element] || HAZARD_PALETTE.fire;
        const tickPulse = 0.5 + 0.5 * Math.sin((z.elapsed / Math.max(0.15, z.tickInterval)) * Math.PI * 2);
        const originX = (z.x + 0.5) * TILE_W;
        const originY = (z.y + 0.5) * TILE_H;

        ctx.save();
        ctx.translate(originX, originY);
        ctx.scale(TILE_W, TILE_H);
        ctx.globalAlpha = fadeOut;

        if (z.shape === 'circle') {
          // Glowing ground scorch / arcane eruption fill
          const grad = ctx.createRadialGradient(0, 0, 0.1, 0, 0, z.range);
          grad.addColorStop(0, `rgba(${pal.rgb}, ${0.52 + flashIn * 0.3})`);
          grad.addColorStop(0.55, `rgba(${pal.rgb}, ${0.28 + tickPulse * 0.14})`);
          grad.addColorStop(1, `rgba(${pal.rgb}, 0.06)`);
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(0, 0, z.range, 0, Math.PI * 2);
          ctx.fill();

          // 3 Continuous expanding shockwave rings from center -> outer edge
          for (let r = 0; r < 3; r++) {
            const waveP = (p * 2.6 + r / 3) % 1;
            const ringR = Math.max(0.2, waveP * z.range);
            ctx.strokeStyle = r === 0 ? pal.core : pal.mid;
            ctx.globalAlpha = fadeOut * (1 - waveP) * 0.92;
            ctx.lineWidth = (4.5 - waveP * 2.5) / TILE_W;
            ctx.beginPath();
            ctx.arc(0, 0, ringR, 0, Math.PI * 2);
            ctx.stroke();
          }

          // Rotating radial energy fissures / arcane spokes
          ctx.globalAlpha = fadeOut * (0.55 + tickPulse * 0.35);
          ctx.strokeStyle = pal.core;
          ctx.lineWidth = 2.0 / TILE_W;
          const spokes = z.kind === 'boss_nova' ? 10 : 8;
          const rotOffset = z.elapsed * (z.element === 'quake' ? 0.35 : 1.15);
          for (let s = 0; s < spokes; s++) {
            const sa = z.angle + rotOffset + (Math.PI * 2 * s) / spokes;
            const midR = z.range * 0.52;
            const bend = Math.sin(z.elapsed * 12 + s * 1.9) * 0.16;
            ctx.beginPath();
            ctx.moveTo(Math.cos(sa) * 0.25, Math.sin(sa) * 0.25);
            ctx.lineTo(Math.cos(sa + bend) * midR, Math.sin(sa + bend) * midR);
            ctx.lineTo(Math.cos(sa) * z.range * 0.96, Math.sin(sa) * z.range * 0.96);
            ctx.stroke();
          }

          // Crisp glowing perimeter ring matching exact hit boundary
          ctx.globalAlpha = fadeOut * (0.8 + tickPulse * 0.2);
          ctx.strokeStyle = pal.mid;
          ctx.lineWidth = 3.2 / TILE_W;
          ctx.beginPath();
          ctx.arc(0, 0, z.range, 0, Math.PI * 2);
          ctx.stroke();
        } else if (z.shape === 'fan') {
          const spreadRad = ((z.spreadDeg || 60) * Math.PI) / 180;
          const startA = z.angle - spreadRad / 2;
          const endA = z.angle + spreadRad / 2;

          // Radiant energy cone wash
          const grad = ctx.createRadialGradient(0, 0, 0.2, 0, 0, z.range);
          grad.addColorStop(0, `rgba(${pal.rgb}, ${0.55 + flashIn * 0.28})`);
          grad.addColorStop(0.65, `rgba(${pal.rgb}, ${0.26 + tickPulse * 0.14})`);
          grad.addColorStop(1, `rgba(${pal.rgb}, 0.08)`);
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.arc(0, 0, z.range, startA, endA);
          ctx.closePath();
          ctx.fill();

          // Continuous surging shockwave arcs rushing down the fan
          for (let w = 0; w < 4; w++) {
            const waveP = (p * 3.4 + w / 4) % 1;
            const r = Math.max(0.35, waveP * z.range);
            ctx.strokeStyle = w % 2 === 0 ? pal.core : pal.mid;
            ctx.globalAlpha = fadeOut * (1 - waveP * 0.75) * 0.95;
            ctx.lineWidth = (4.2 - waveP * 2.0) / TILE_W;
            ctx.beginPath();
            ctx.arc(0, 0, r, startA + 0.02, endA - 0.02);
            ctx.stroke();
          }

          // Blazing energy rays sweeping from origin to outer edge
          const rayCount = z.kind === 'boss_barrage' ? 7 : 5;
          for (let i = 0; i < rayCount; i++) {
            const rayA = startA + (spreadRad * i) / (rayCount - 1);
            const boltP = (p * 4.2 + i * 0.17) % 1;
            const headR = Math.min(z.range, (boltP * 1.15) * z.range);
            const tailR = Math.max(0.25, headR - 2.3);
            ctx.strokeStyle = pal.mid;
            ctx.globalAlpha = fadeOut * 0.85;
            ctx.lineWidth = 3.2 / TILE_W;
            ctx.beginPath();
            ctx.moveTo(Math.cos(rayA) * tailR, Math.sin(rayA) * tailR);
            ctx.lineTo(Math.cos(rayA) * headR, Math.sin(rayA) * headR);
            ctx.stroke();

            ctx.strokeStyle = pal.core;
            ctx.lineWidth = 1.6 / TILE_W;
            ctx.beginPath();
            ctx.moveTo(Math.cos(rayA) * Math.max(tailR, headR - 1.2), Math.sin(rayA) * Math.max(tailR, headR - 1.2));
            ctx.lineTo(Math.cos(rayA) * headR, Math.sin(rayA) * headR);
            ctx.stroke();
          }

          // Glowing cone border beams
          ctx.globalAlpha = fadeOut * (0.78 + tickPulse * 0.22);
          ctx.strokeStyle = pal.mid;
          ctx.lineWidth = 2.8 / TILE_W;
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.arc(0, 0, z.range, startA, endA);
          ctx.closePath();
          ctx.stroke();
        } else {
          // 'lane' — blazing charge corridor & seismic shockwaves
          const halfW = z.laneWidth || 1.15;
          ctx.rotate(z.angle);

          const grad = ctx.createLinearGradient(0, 0, z.range, 0);
          grad.addColorStop(0, `rgba(${pal.rgb}, ${0.46 + flashIn * 0.32})`);
          grad.addColorStop(0.55, `rgba(${pal.rgb}, ${0.34 + tickPulse * 0.16})`);
          grad.addColorStop(1, `rgba(${pal.rgb}, ${0.52 + tickPulse * 0.2})`);
          ctx.fillStyle = grad;
          ctx.fillRect(0, -halfW, z.range, halfW * 2);

          // Fast-surging directional shockwave chevrons tearing down the lane
          for (let c = 0; c < 4; c++) {
            const waveP = (p * 3.6 + c / 4) % 1;
            const cxPos = waveP * z.range;
            ctx.strokeStyle = c % 2 === 0 ? pal.core : pal.mid;
            ctx.globalAlpha = fadeOut * (1 - Math.abs(waveP - 0.5) * 1.1) * 0.95;
            ctx.lineWidth = 3.8 / TILE_W;
            ctx.beginPath();
            ctx.moveTo(Math.max(0, cxPos - 0.65), -halfW * 0.85);
            ctx.lineTo(Math.min(z.range, cxPos + 0.3), 0);
            ctx.lineTo(Math.max(0, cxPos - 0.65), halfW * 0.85);
            ctx.stroke();
          }

          // Cracked blazing rails on both edges of the corridor
          ctx.globalAlpha = fadeOut * (0.82 + tickPulse * 0.18);
          ctx.strokeStyle = pal.core;
          ctx.lineWidth = 2.6 / TILE_W;
          ctx.strokeRect(0, -halfW, z.range, halfW * 2);

          // Impact burst flare at the end of the lane
          const endBurst = ctx.createRadialGradient(z.range, 0, 0.05, z.range, 0, halfW * 1.25);
          endBurst.addColorStop(0, `rgba(255, 255, 255, ${0.55 * fadeOut})`);
          endBurst.addColorStop(0.45, `rgba(${pal.rgb}, ${0.42 * fadeOut})`);
          endBurst.addColorStop(1, `rgba(${pal.rgb}, 0)`);
          ctx.fillStyle = endBurst;
          ctx.beginPath();
          ctx.arc(z.range, 0, halfW * 1.25, 0, Math.PI * 2);
          ctx.fill();
        }

        ctx.restore();
      });
    }
  }

  // Sort by Y depth and execute!
  queue.sort((a, b) => a.sortY - b.sortY);
  queue.forEach((item) => item.draw());

  // 3b-0. Foreground / Air-Layer Boss Area Skill Particles, Pillars & Energy Sparks
  if (!isTitleBackdrop && rc.rtHazardZones.length > 0) {
    const AIR_PALETTE: Record<HazardElement, { core: string; mid: string }> = {
      fire: { core: '#fef08a', mid: '#f97316' },
      ice: { core: '#ffffff', mid: '#38bdf8' },
      lightning: { core: '#ffffff', mid: '#facc15' },
      poison: { core: '#ecfccb', mid: '#4ade80' },
      dark: { core: '#fae8ff', mid: '#c084fc' },
      quake: { core: '#fef3c7', mid: '#fb923c' },
    };

    rc.rtHazardZones.forEach((z) => {
      if (z.regionId !== region.id) return;
      const p = Math.max(0, Math.min(1, z.elapsed / Math.max(0.01, z.duration)));
      const fadeOut = p > 0.78 ? Math.max(0, 1 - (p - 0.78) / 0.22) : 1;
      const pal = AIR_PALETTE[z.element] || AIR_PALETTE.fire;

      let seed = 0;
      for (let i = 0; i < z.id.length; i++) seed = (seed * 31 + z.id.charCodeAt(i)) & 0xffff;
      const rand = (n: number) => {
        const v = Math.sin(seed * 12.9898 + n * 78.233) * 43758.5453;
        return v - Math.floor(v);
      };

      const count = z.shape === 'circle' ? (z.kind === 'boss_nova' ? 18 : 12) : z.shape === 'fan' ? 16 : 12;
      ctx.save();
      for (let i = 0; i < count; i++) {
        let tx = z.x;
        let ty = z.y;
        const cycle = (p * 2.8 + rand(i * 3 + 1)) % 1;
        if (z.shape === 'circle') {
          const ang = rand(i * 3 + 2) * Math.PI * 2 + z.elapsed * 0.6;
          const dist = Math.sqrt(rand(i * 3 + 3)) * z.range * 0.94;
          tx = z.x + Math.cos(ang) * dist;
          ty = z.y + Math.sin(ang) * dist;
        } else if (z.shape === 'fan') {
          const spreadRad = ((z.spreadDeg || 60) * Math.PI) / 180;
          const ang = z.angle + (rand(i * 3 + 2) - 0.5) * spreadRad * 0.95;
          const dist = Math.max(0.5, cycle * z.range);
          tx = z.x + Math.cos(ang) * dist;
          ty = z.y + Math.sin(ang) * dist;
        } else {
          const halfW = (z.laneWidth || 1.15) * 0.88;
          const along = cycle * z.range;
          const perp = (rand(i * 3 + 2) - 0.5) * 2 * halfW;
          tx = z.x + Math.cos(z.angle) * along - Math.sin(z.angle) * perp;
          ty = z.y + Math.sin(z.angle) * along + Math.cos(z.angle) * perp;
        }

        const sx = (tx + 0.5) * TILE_W;
        const sy = (ty + 0.5) * TILE_H;
        const lifeAlpha = fadeOut * Math.sin(cycle * Math.PI);
        if (lifeAlpha <= 0.04) continue;

        ctx.globalAlpha = lifeAlpha;
        if (z.element === 'lightning') {
          // Vertical jagged lightning bolt striking down into the area
          ctx.strokeStyle = pal.mid;
          ctx.lineWidth = 3.2;
          ctx.beginPath();
          ctx.moveTo(sx + (rand(i * 5) - 0.5) * 14, sy - 54);
          ctx.lineTo(sx - 6, sy - 32);
          ctx.lineTo(sx + 7, sy - 16);
          ctx.lineTo(sx, sy);
          ctx.stroke();
          ctx.strokeStyle = pal.core;
          ctx.lineWidth = 1.4;
          ctx.stroke();
        } else if (z.element === 'ice') {
          // Rising crystalline ice spire
          const h = 14 + Math.sin(cycle * Math.PI) * 22;
          ctx.fillStyle = pal.mid;
          ctx.beginPath();
          ctx.moveTo(sx, sy - h);
          ctx.lineTo(sx + 6, sy - 2);
          ctx.lineTo(sx, sy + 3);
          ctx.lineTo(sx - 6, sy - 2);
          ctx.closePath();
          ctx.fill();
          ctx.strokeStyle = pal.core;
          ctx.lineWidth = 1.2;
          ctx.stroke();
        } else if (z.element === 'quake') {
          // Erupting magma / jagged rock spike
          const h = 12 + Math.sin(cycle * Math.PI) * 20;
          ctx.fillStyle = '#57534e';
          ctx.strokeStyle = pal.mid;
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.moveTo(sx, sy - h);
          ctx.lineTo(sx + 7, sy + 2);
          ctx.lineTo(sx - 7, sy + 2);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        } else {
          // Rising elemental flame / poison bubble / abyssal pillar + bright core spark
          const rise = cycle * 34;
          const r = (1 - cycle * 0.55) * 6.5;
          ctx.fillStyle = pal.mid;
          ctx.beginPath();
          ctx.ellipse(sx, sy - rise, r * 0.9, r * 1.45, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = pal.core;
          ctx.beginPath();
          ctx.arc(sx, sy - rise + 1.5, r * 0.48, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
    });
  }

  // 3b. Real-Time Melee Slash Arcs, Shockwaves & Bespoke Flying Projectiles
  const now = performance.now();
  if (!isTitleBackdrop && rc.rtSlashArcs.length > 0) {
    rc.rtSlashArcs.forEach((arc) => {
      const t = Math.max(0, Math.min(1, (now - arc.createdAt) / Math.max(1, arc.durationMs)));
      const acx = arc.x * TILE_W + TILE_W / 2;
      const acy = arc.y * TILE_H + TILE_H / 2 - 10;
      const rPx = Math.max(1, arc.radius * TILE_W * (arc.fullCircle ? 0.45 + t * 0.62 : 0.72 + t * 0.34));
      const rPy = Math.max(1, arc.fullCircle ? arc.radius * TILE_H * (0.45 + t * 0.62) : rPx * 0.78);
      ctx.save();
      ctx.globalAlpha = Math.max(0, 1 - t);
      ctx.strokeStyle = arc.color;
      const baseStrokeW = arc.lineWidth ?? (arc.fullCircle ? 7 : 6.5);
      ctx.lineWidth = Math.max(1.8, baseStrokeW * (1 - t));
      ctx.lineCap = 'round';
      if (arc.fullCircle) {
        ctx.fillStyle = arc.color;
        ctx.globalAlpha = Math.max(0, (1 - t) * 0.16);
        ctx.beginPath();
        ctx.ellipse(acx, acy + 8, rPx, rPy, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = Math.max(0, 1 - t);
        ctx.beginPath();
        ctx.ellipse(acx, acy + 8, rPx, rPy, 0, 0, Math.PI * 2);
        ctx.stroke();
      } else {
        const halfSpread = arc.spreadRad ?? Math.PI * 0.48;
        ctx.beginPath();
        ctx.arc(acx, acy, rPx, arc.angle - halfSpread, arc.angle + halfSpread);
        ctx.stroke();
        // Secondary crisp inner blade glint
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = Math.max(1, Math.min(3.0, baseStrokeW * 0.36) * (1 - t));
        ctx.beginPath();
        ctx.arc(acx, acy, rPx * 0.9, arc.angle - halfSpread * 0.78, arc.angle + halfSpread * 0.78);
        ctx.stroke();
      }
      ctx.restore();
    });
  }

  if (!isTitleBackdrop && rc.rtProjectiles.length > 0) {
    rc.rtProjectiles.forEach((proj) => {
      const pcx = proj.x * TILE_W + TILE_W / 2;
      const pcy = proj.y * TILE_H + TILE_H / 2 - 12;
      const ang = Math.atan2(proj.vy * TILE_H, proj.vx * TILE_W);
      const style = proj.visualStyle || 'orb';
      const sz = Math.max(0.75, Math.min(1.8, (proj.radius || 0.4) * 2.1));

      ctx.save();
      ctx.translate(pcx, pcy);

      if (style === 'arrow' || style === 'bolt' || style === 'spear_bolt') {
        ctx.rotate(ang);
        const len = style === 'spear_bolt' ? 24 * sz : style === 'bolt' ? 14 * sz : 19 * sz;
        // Speed trail
        ctx.strokeStyle = proj.color;
        ctx.globalAlpha = 0.45;
        ctx.lineWidth = style === 'spear_bolt' ? 4 : 2.5;
        ctx.beginPath();
        ctx.moveTo(-len * 1.45, 0);
        ctx.lineTo(0, 0);
        ctx.stroke();
        // Shaft
        ctx.globalAlpha = 1;
        ctx.strokeStyle = style === 'spear_bolt' ? '#e9d5ff' : '#d6b384';
        ctx.lineWidth = style === 'spear_bolt' ? 3 : 2.2;
        ctx.beginPath();
        ctx.moveTo(-len * 0.7, 0);
        ctx.lineTo(len * 0.55, 0);
        ctx.stroke();
        // Broadhead tip
        ctx.fillStyle = proj.color;
        ctx.beginPath();
        ctx.moveTo(len * 0.8, 0);
        ctx.lineTo(len * 0.25, -4.2 * sz);
        ctx.lineTo(len * 0.38, 0);
        ctx.lineTo(len * 0.25, 4.2 * sz);
        ctx.closePath();
        ctx.fill();
        // Feather fletching
        if (style === 'arrow') {
          ctx.strokeStyle = '#f8fafc';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(-len * 0.55, 0);
          ctx.lineTo(-len * 0.85, -3.5);
          ctx.moveTo(-len * 0.55, 0);
          ctx.lineTo(-len * 0.85, 3.5);
          ctx.stroke();
        }
      } else if (style === 'dagger') {
        // Luminous streak trail so fast thrown daggers/tantos are unmistakably visible
        ctx.save();
        ctx.rotate(ang);
        ctx.strokeStyle = proj.color;
        ctx.globalAlpha = 0.65;
        ctx.lineWidth = 3.2;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(-18 * sz, 0);
        ctx.lineTo(0, 0);
        ctx.stroke();
        ctx.restore();

        ctx.rotate(ang + proj.life * 20);
        ctx.fillStyle = '#f8fafc';
        ctx.strokeStyle = proj.color;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(11 * sz, 0);
        ctx.lineTo(-2 * sz, -4 * sz);
        ctx.lineTo(-7 * sz, 0);
        ctx.lineTo(-2 * sz, 4 * sz);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else if (style === 'crescent_wave' || style === 'sonic_wave') {
        ctx.rotate(ang);
        ctx.strokeStyle = proj.color;
        ctx.lineWidth = style === 'crescent_wave' ? 4.5 : 3.2;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(-4, 0, (style === 'crescent_wave' ? 16 : 12) * sz, -Math.PI * 0.42, Math.PI * 0.42);
        ctx.stroke();
        ctx.strokeStyle = '#ffffff';
        ctx.globalAlpha = 0.8;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(-2, 0, (style === 'crescent_wave' ? 12 : 8.5) * sz, -Math.PI * 0.34, Math.PI * 0.34);
        ctx.stroke();
      } else if (style === 'ice_shard') {
        ctx.rotate(ang);
        ctx.fillStyle = '#e0f2fe';
        ctx.strokeStyle = proj.color;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(13 * sz, 0);
        ctx.lineTo(0, -5 * sz);
        ctx.lineTo(-10 * sz, 0);
        ctx.lineTo(0, 5 * sz);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else if (style === 'lightning') {
        ctx.rotate(ang);
        ctx.strokeStyle = proj.color;
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.moveTo(-16 * sz, 0);
        ctx.lineTo(-7 * sz, -4.5);
        ctx.lineTo(1 * sz, 4.5);
        ctx.lineTo(11 * sz, -2);
        ctx.lineTo(16 * sz, 0);
        ctx.stroke();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      } else if (style === 'flask') {
        ctx.rotate(proj.life * 11);
        ctx.fillStyle = proj.color;
        ctx.beginPath();
        ctx.arc(0, 1, 6 * sz, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#f8fafc';
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.fillStyle = '#fde68a';
        ctx.fillRect(-2.2, -8 * sz, 4.4, 3.5);
      } else if (style === 'coin') {
        // Golden sparkle wake trail for Gilded Volley coins
        ctx.save();
        ctx.rotate(ang);
        ctx.strokeStyle = '#facc15';
        ctx.globalAlpha = 0.62;
        ctx.lineWidth = 2.8;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(-15 * sz, 0);
        ctx.lineTo(0, 0);
        ctx.stroke();
        ctx.restore();

        ctx.rotate(proj.life * 16);
        ctx.fillStyle = '#fde047';
        ctx.strokeStyle = '#b45309';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.ellipse(0, 0, 6.2 * sz, 4.4 * sz, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else if (style === 'fireball' || style === 'dark_orb' || style === 'holy_orb' || style === 'venom_spit') {
        ctx.rotate(ang);
        const r = (style === 'fireball' ? 7.2 : 5.6) * sz;
        // Glowing outer comet tail
        ctx.fillStyle = proj.color;
        ctx.globalAlpha = 0.42;
        ctx.beginPath();
        ctx.moveTo(-r * 2.6, 0);
        ctx.lineTo(0, -r * 1.15);
        ctx.lineTo(r * 0.7, 0);
        ctx.lineTo(0, r * 1.15);
        ctx.closePath();
        ctx.fill();
        // Core sphere
        ctx.globalAlpha = 1;
        ctx.fillStyle = style === 'dark_orb' ? '#1e1b4b' : '#ffffff';
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.82, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = proj.color;
        ctx.lineWidth = 2.8;
        ctx.stroke();
      } else {
        // Default glowing arcane orb
        ctx.rotate(ang);
        ctx.strokeStyle = proj.color;
        ctx.globalAlpha = 0.6;
        ctx.lineWidth = 4;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(-16 * sz, 0);
        ctx.lineTo(0, 0);
        ctx.stroke();

        ctx.globalAlpha = 1;
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(0, 0, 4.6 * sz, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = proj.color;
        ctx.lineWidth = 2.4;
        ctx.stroke();
      }
      ctx.restore();
    });
  }

  // 3c. Bespoke Description-Matched Skill Animations (Meteors, Sword Descents, Cyclones, Lightning, Notes, Seals)
  if (!isTitleBackdrop && rc.rtSkillEffects && rc.rtSkillEffects.length > 0) {
    renderRealtimeSkillEffects(ctx, rc.rtSkillEffects, now, TILE_W, TILE_H);
  }

  // 4. Fog of War Unexplored Mask
  if (!isTitleBackdrop) {
    ctx.fillStyle = '#0d0b09';
    for (let ty = startY; ty <= endY; ty++) {
      for (let tx = startX; tx <= endX; tx++) {
        if (!region.explored[ty][tx]) {
          ctx.fillRect(tx * TILE_W, ty * TILE_H - WALL_EXTRUDE, TILE_W + 1, TILE_H + WALL_EXTRUDE + 1);
        }
      }
    }
  }

  // 4b. High-Contrast Map Portal Plaques (Clustered per Gate so each exit displays strictly ONE centered plaque)
  const portalClusters: {
    targetRegion: string;
    floorDelta: number;
    xs: number[];
    ys: number[];
    portal: RegionState['portals'][number];
  }[] = [];

  region.portals.forEach((p) => {
    if (!isTitleBackdrop && !region.explored[p.y]?.[p.x]) return;
    const fDelta = p.floorDelta || 0;
    const existing = portalClusters.find(
      (c) =>
        c.targetRegion === p.targetRegion &&
        c.floorDelta === fDelta &&
        c.xs.some((cx, idx) => Math.hypot(cx - p.x, c.ys[idx] - p.y) <= 6)
    );
    if (existing) {
      existing.xs.push(p.x);
      existing.ys.push(p.y);
    } else {
      portalClusters.push({
        targetRegion: p.targetRegion,
        floorDelta: fDelta,
        xs: [p.x],
        ys: [p.y],
        portal: p,
      });
    }
  });

  portalClusters.forEach(({ xs, ys, portal }) => {
    const avgX = xs.reduce((a, b) => a + b, 0) / xs.length;
    const avgY = ys.reduce((a, b) => a + b, 0) / ys.length;
    const destReg = world.regions[portal.targetRegion];

    // Direction arrow & inward offset so bottom/edge gates are NEVER obscured by bottom HUD bars
    const isBottomEdge = avgY >= region.height - 3;
    const isTopEdge = avgY <= 2;
    const isLeftEdge = avgX <= 2;
    const isRightEdge = avgX >= region.width - 3;

    const arrow = isTopEdge ? '↑' : isBottomEdge ? '↓' : isLeftEdge ? '←' : isRightEdge ? '→' : '◆';
    const px = avgX * TILE_W + TILE_W / 2 + (isLeftEdge ? 42 : isRightEdge ? -42 : 0);
    const py = avgY * TILE_H + (isBottomEdge ? -34 : isTopEdge ? 46 : -14);

    let titleLine = portal.label;
    let levelBadge = '';
    let badgeColor = '#7dd3fc';
    if (portal.floorDelta && destReg?.dungeonMaxFloors) {
      const targetFloor = Math.max(1, Math.min(destReg.dungeonMaxFloors, (region.dungeonFloor || 1) + portal.floorDelta));
      titleLine = `${arrow} ${portal.floorDelta > 0 ? 'Descend' : 'Ascend'} F${targetFloor}`;
      levelBadge = `Lv.${destReg.minLevel}–${destReg.maxLevel}`;
      badgeColor = targetFloor % 10 === 0 ? '#fda4af' : '#fcd34d';
    } else if (destReg) {
      titleLine = `${arrow} ${destReg.name}`;
      if (destReg.isSafeZone) {
        levelBadge = 'SAFE TOWN';
        badgeColor = '#4ade80';
      } else {
        levelBadge = `Lv.${destReg.minLevel}–${destReg.maxLevel}`;
        badgeColor =
          player.baseLevel < destReg.minLevel
            ? '#fb7185'
            : destReg.dangerLevel >= 3
              ? '#fb923c'
              : '#fde047';
      }
    }

    ctx.save();
    ctx.font = '700 11px "Plus Jakarta Sans", sans-serif';
    const titleW = ctx.measureText(titleLine).width;
    ctx.font = '700 10px "JetBrains Mono", monospace';
    const badgeW = levelBadge ? ctx.measureText(levelBadge).width : 0;
    const boxW = Math.max(titleW, badgeW) + 20;
    const boxH = levelBadge ? 32 : 20;
    const bx = px - boxW / 2;
    const by = py - boxH / 2;

    // Dark parchment/obsidian plaque with luminous border
    ctx.fillStyle = 'rgba(11, 14, 24, 0.92)';
    ctx.strokeStyle = badgeColor;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(bx, by, boxW, boxH, 5);
    ctx.fill();
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.font = '700 11px "Plus Jakarta Sans", sans-serif';
    ctx.fillStyle = '#f8fafc';
    ctx.fillText(titleLine, px, by + 13);

    if (levelBadge) {
      ctx.font = '700 10px "JetBrains Mono", monospace';
      ctx.fillStyle = badgeColor;
      ctx.fillText(levelBadge, px, by + 26);
    }
    ctx.restore();
  });

  // 5. Visual Effects (Skills, Slashes, Explosions)
  rc.vfxList = rc.vfxList.filter((v) => now - v.createdAt < 460);
  rc.vfxList.forEach((v) => {
    const t = (now - v.createdAt) / 460;
    const cx = v.x * TILE_W + TILE_W / 2;
    const cy = v.y * TILE_H + TILE_H / 2 - 10;
    const rad = (v.radius || 1) * TILE_W * (0.4 + t * 0.75);
    ctx.save();
    ctx.globalAlpha = 1 - t;
    if (v.kind === 'slash') {
      ctx.strokeStyle = v.color;
      ctx.lineWidth = 4 * (1 - t);
      ctx.beginPath();
      ctx.arc(cx, cy, 18 + t * 14, -Math.PI * 0.75, Math.PI * 0.25);
      ctx.stroke();
    } else {
      const grad = ctx.createRadialGradient(cx, cy, 2, cx, cy, rad);
      grad.addColorStop(0, '#ffffff');
      grad.addColorStop(0.35, v.color);
      grad.addColorStop(1, 'transparent');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(cx, cy, rad, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  });

  // 5b. Level-Up Rising Light Pillar & Ascending Sparkle Particles (Gold = Base Lv, Cyan = Job Lv)
  if (!isTitleBackdrop && rc.levelUpVfx) {
    const elapsed = (now - rc.levelUpVfx.startedAt) / 1000;
    const duration = 2.4;
    if (elapsed >= duration) {
      rc.levelUpVfx = null;
    } else {
      const t = elapsed / duration;
      const fade = t < 0.15 ? t / 0.15 : t > 0.72 ? (1 - t) / 0.28 : 1;
      const isJob = rc.levelUpVfx.kind === 'job';
      const primaryRgb = isJob ? '56, 189, 248' : '251, 191, 36';
      const coreRgb = isJob ? '224, 242, 254' : '254, 249, 195';
      const px = pVisX * TILE_W + TILE_W / 2;
      const footY = pVisY * TILE_H + TILE_H - 5;

      ctx.save();
      ctx.globalCompositeOperation = 'lighter';

      // Vertical ascending light pillar
      const pillarW = 36 + Math.sin(t * Math.PI) * 16;
      const pillarH = 165;
      const pillarGrad = ctx.createLinearGradient(px, footY + 6, px, footY - pillarH);
      pillarGrad.addColorStop(0, `rgba(${primaryRgb}, ${0.58 * fade})`);
      pillarGrad.addColorStop(0.45, `rgba(${coreRgb}, ${0.32 * fade})`);
      pillarGrad.addColorStop(1, `rgba(${primaryRgb}, 0)`);
      ctx.fillStyle = pillarGrad;
      ctx.fillRect(px - pillarW / 2, footY - pillarH, pillarW, pillarH + 6);

      // Expanding radiant floor ring
      const ringR = 14 + t * 34;
      ctx.strokeStyle = `rgba(${coreRgb}, ${0.85 * fade})`;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.ellipse(px, footY, ringR, ringR * 0.42, 0, 0, Math.PI * 2);
      ctx.stroke();

      // 14 rising crystalline sparkle motes
      for (let i = 0; i < 14; i++) {
        const seed = i * 1.73;
        const pProg = (t * 1.45 + (i % 5) * 0.16) % 1;
        const angle = seed + elapsed * 2.6;
        const rad = 10 + (i % 3) * 8;
        const sx = px + Math.cos(angle) * rad;
        const sy = footY - 4 - pProg * 125;
        const sa = Math.sin(pProg * Math.PI) * fade;
        ctx.fillStyle = i % 2 === 0 ? `rgba(${coreRgb}, ${sa})` : `rgba(${primaryRgb}, ${sa})`;
        ctx.fillRect(sx - 2, sy - 2, 4, 4);
      }

      // Soft initial flash halo around hero sprite
      if (t < 0.35) {
        const flashA = (1 - t / 0.35) * 0.55;
        const flashG = ctx.createRadialGradient(px, footY - 22, 4, px, footY - 22, 46);
        flashG.addColorStop(0, `rgba(${coreRgb}, ${flashA})`);
        flashG.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = flashG;
        ctx.beginPath();
        ctx.arc(px, footY - 22, 46, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  // 5c. Dedicated 3-Second Unskippable Mining & Harvesting World Animation
  if (!isTitleBackdrop && rc.gatheringAnim) {
    const ga = rc.gatheringAnim;
    const elapsed = Math.max(0, performance.now() - ga.startedAt);
    const prog = Math.min(1, elapsed / Math.max(1, ga.durationMs));
    const remSec = Math.max(0, (ga.durationMs - elapsed) / 1000);
    const cycle = (elapsed % 750) / 750;
    const strikeIdx = Math.floor(elapsed / 750);

    const ncx = ga.nodeX * TILE_W + TILE_W / 2;
    const ncy = ga.nodeY * TILE_H + TILE_H / 2;
    const swingDir: 1 | -1 = ga.nodeX < pVisX ? -1 : 1;

    ctx.save();

    // Active glowing work ring around the node
    const ringPulse = 0.65 + 0.35 * Math.sin(elapsed * 0.015);
    ctx.strokeStyle = ga.isOre
      ? `rgba(251, 191, 36, ${0.55 + ringPulse * 0.35})`
      : `rgba(74, 222, 128, ${0.55 + ringPulse * 0.35})`;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.ellipse(ncx, ncy + 10, 21 + ringPulse * 3, 9 + ringPulse * 1.4, 0, 0, Math.PI * 2);
    ctx.stroke();

    if (ga.isOre) {
      // Animated swinging Pickaxe over the ore vein
      const swingAngle =
        cycle < 0.45
          ? -1.25 - (cycle / 0.45) * 0.45
          : cycle < 0.66
            ? -1.7 + ((cycle - 0.45) / 0.21) * 2.25
            : 0.55 - ((cycle - 0.66) / 0.34) * 1.8;

      ctx.save();
      ctx.translate(ncx - swingDir * 14, ncy - 6);
      ctx.scale(swingDir, 1);
      ctx.rotate(swingAngle);

      // Wooden handle
      ctx.strokeStyle = '#92400e';
      ctx.lineWidth = 3.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(0, 6);
      ctx.lineTo(0, -18);
      ctx.stroke();

      // Curved forged steel pickaxe head
      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(-11, -14);
      ctx.quadraticCurveTo(0, -21, 12, -13);
      ctx.stroke();

      // Highlight tip
      ctx.fillStyle = '#fde68a';
      ctx.fillRect(10, -15, 3.5, 3.5);
      ctx.restore();

      // Burst of mineral sparks on impact (cycle 0.58..0.95)
      if (cycle >= 0.56) {
        const sparkT = Math.min(1, (cycle - 0.56) / 0.38);
        const fade = Math.max(0, 1 - sparkT);
        // Impact flash halo
        if (sparkT < 0.4) {
          ctx.fillStyle = `rgba(254, 240, 138, ${(1 - sparkT / 0.4) * 0.7})`;
          ctx.beginPath();
          ctx.arc(ncx, ncy - 2, 6 + sparkT * 14, 0, Math.PI * 2);
          ctx.fill();
        }
        // Flying hot sparks
        for (let i = 0; i < 8; i++) {
          const ang = -Math.PI * 0.92 + (i / 7) * Math.PI * 0.84 + ((strikeIdx * 0.37 + i) % 0.3);
          const dist = 5 + sparkT * (18 + (i % 3) * 8);
          const sx = ncx + Math.cos(ang) * dist;
          const sy = ncy - 2 + Math.sin(ang) * dist + sparkT * sparkT * 11;
          ctx.fillStyle = i % 2 === 0 ? `rgba(253, 224, 71, ${fade})` : `rgba(251, 146, 60, ${fade})`;
          ctx.fillRect(sx - 1.8, sy - 1.8, 3.6, 3.6);
        }
      }
    } else {
      // Animated Harvesting Sickle sweeping across the bush
      const sweepAngle = -0.9 + Math.sin(cycle * Math.PI * 2) * 0.85;
      ctx.save();
      ctx.translate(ncx - swingDir * 10, ncy - 2);
      ctx.scale(swingDir, 1);
      ctx.rotate(sweepAngle);

      // Handle
      ctx.strokeStyle = '#78350f';
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(0, 5);
      ctx.lineTo(0, -7);
      ctx.stroke();

      // Curved silver sickle blade
      ctx.strokeStyle = '#ecfdf5';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(6, -10, 9, Math.PI * 0.75, Math.PI * 1.95);
      ctx.stroke();
      ctx.restore();

      // Rising rustled leaves & botanical pollen particles
      for (let i = 0; i < 7; i++) {
        const lt = (cycle + i * 0.14) % 1;
        const leafAlpha = Math.sin(lt * Math.PI) * 0.9;
        const lx = ncx + Math.sin(elapsed * 0.006 + i * 1.9) * (10 + (i % 3) * 5);
        const ly = ncy + 4 - lt * 26;
        ctx.fillStyle =
          i % 3 === 0
            ? `rgba(74, 222, 128, ${leafAlpha})`
            : i % 3 === 1
              ? `rgba(163, 230, 53, ${leafAlpha})`
              : `rgba(253, 224, 71, ${leafAlpha})`;
        ctx.save();
        ctx.translate(lx, ly);
        ctx.rotate(lt * 3.5 + i);
        ctx.fillRect(-2.5, -1.4, 5, 2.8);
        ctx.restore();
      }
    }

    // Crisp World-Space Progress Bar above the Node
    const barW = 74;
    const barH = 19;
    const bx = ncx - barW / 2;
    const by = ncy - 40;
    ctx.fillStyle = 'rgba(13, 10, 8, 0.92)';
    ctx.strokeStyle = ga.isOre ? 'rgba(251, 191, 36, 0.8)' : 'rgba(74, 222, 128, 0.8)';
    ctx.lineWidth = 1.2;
    ctx.fillRect(bx, by, barW, barH);
    ctx.strokeRect(bx, by, barW, barH);

    // Label + countdown
    ctx.font = '700 8.5px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = ga.isOre ? '#fde68a' : '#bbf7d0';
    ctx.fillText(
      `${ga.isOre ? 'MINING' : 'HARVEST'} ${remSec.toFixed(1)}s`,
      ncx,
      by + 9.5
    );

    // Fill track
    ctx.fillStyle = 'rgba(38, 30, 22, 0.95)';
    ctx.fillRect(bx + 4, by + 12.5, barW - 8, 4);
    ctx.fillStyle = ga.isOre ? '#f59e0b' : '#22c55e';
    ctx.fillRect(bx + 4, by + 12.5, (barW - 8) * prog, 4);

    ctx.restore();
  }

  // 6. Ambient Particles (Embers, Leaves, Mist, Spores)
  if (rc.particles.length < 40 && Math.random() < 0.35) {
    const pColor =
      region.biome === 'volcano'
        ? '#fb923c'
        : region.biome === 'swamp'
          ? '#a3e635'
          : region.biome === 'snow'
            ? '#e0f2fe'
            : region.biome === 'coast'
              ? '#bae6fd'
              : region.biome === 'canyon'
                ? '#fdba74'
                : region.biome === 'desert'
                  ? '#fcd34d'
                  : region.biome === 'mist'
                    ? '#cbd5e1'
                    : region.biome === 'forest'
                      ? '#86efac'
                      : region.biome === 'ruins'
                        ? '#94a3b8'
                        : '#fde68a';
    rc.particles.push({
      x: rc.cameraX + Math.random() * width,
      y: rc.cameraY + Math.random() * height,
      vx: (Math.random() - 0.5) * 14,
      vy: region.biome === 'volcano' ? -18 - Math.random() * 14 : 6 + Math.random() * 10,
      size: 2 + Math.random() * 2.5,
      life: 0,
      maxLife: 2.2 + Math.random() * 2.5,
      color: pColor,
    });
  }
  rc.particles = rc.particles.filter((p) => p.life < p.maxLife);
  rc.particles.forEach((p) => {
    p.life += dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    const alpha = Math.sin((p.life / p.maxLife) * Math.PI) * 0.65;
    ctx.fillStyle = p.color;
    ctx.globalAlpha = alpha;
    ctx.fillRect(p.x, p.y, p.size, p.size);
  });
  ctx.globalAlpha = 1;

  // 7. Dynamic Light Pools (Torches, Campfires, Portals, Player Lantern)
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const drawGlow = (gx: number, gy: number, radius: number, r: number, g: number, b: number, strength: number) => {
    const grad = ctx.createRadialGradient(gx, gy, 4, gx, gy, radius);
    grad.addColorStop(0, `rgba(${r},${g},${b},${strength})`);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(gx, gy, radius, 0, Math.PI * 2);
    ctx.fill();
  };

  region.torches.forEach((t) => {
    const pulse = Math.sin(time * 7 + t.x * 3) * 8;
    const cx = t.x * TILE_W + TILE_W / 2;
    const cy = t.y * TILE_H + TILE_H / 2 - 12;
    if (t.kind === 'crystal') {
      drawGlow(cx, cy, 115 + pulse, 56, 189, 248, 0.25 * lightInfo.lightStrength);
    } else {
      drawGlow(cx, cy, (t.kind === 'campfire' ? 160 : 120) + pulse, 251, 146, 60, 0.3 * lightInfo.lightStrength);
    }
  });

  if (!isTitleBackdrop) {
    drawGlow(
      player.x * TILE_W + TILE_W / 2,
      player.y * TILE_H + TILE_H / 2 - 10,
      145,
      253,
      224,
      160,
      0.22 * lightInfo.lightStrength
    );
  }
  ctx.restore();

  // 7b. Interactive Town NPC Proximity Speech Bubble (Animated Typewriter Greeting!)
  if (!isTitleBackdrop && !focus && rc.npcBubbleState && rc.npcBubbleState.regionId === region.id) {
    const bState = rc.npcBubbleState;
    const targetNpc = region.npcs.find((n) => n.id === bState.npcId);
    if (targetNpc) {
      const openElapsed = Math.max(0, bubbleNow - bState.openedAt);
      const openT = Math.min(1, openElapsed / 180);
      // Crisp spring pop-in (overshoots slightly to 1.04 then settles to 1.0)
      const popScale =
        openT < 0.7
          ? (openT / 0.7) * 1.04
          : 1.04 - ((openT - 0.7) / 0.3) * 0.04;
      const closeAlpha =
        bState.closingAt !== null
          ? Math.max(0, 1 - (bubbleNow - bState.closingAt) / 220)
          : Math.min(1, openT * 1.25);

      if (closeAlpha > 0.02) {
        const charsVisible = Math.min(bState.text.length, Math.floor((openElapsed / 1000) * 38) + 1);
        const typedText = bState.text.slice(0, charsVisible);
        const isTyping = charsVisible < bState.text.length;
        const cursorBlink = isTyping && Math.floor(bubbleNow / 240) % 2 === 0 ? '▌' : '';

        ctx.save();
        ctx.font = '600 10.5px "Plus Jakarta Sans", sans-serif';
        const fullLines = wrapBubbleText(ctx, bState.text, 194);
        const visibleLines = wrapBubbleText(ctx, typedText + cursorBlink, 194);
        const maxLineW = Math.max(
          ctx.measureText(targetNpc.name).width + 18,
          ...fullLines.map((l) => ctx.measureText(l).width),
          126
        );
        const boxW = Math.min(218, Math.max(146, maxLineW + 22));
        const lineH = 14;
        const boxH = 22 + fullLines.length * lineH + (isTyping ? 6 : 14);

        const anchorX = targetNpc.x * TILE_W + TILE_W / 2;
        const floatBob = Math.sin(time * 3.1) * 1.5;
        const tailTipY = targetNpc.y * TILE_H - 18 + floatBob;
        const boxLeft = -boxW / 2;
        const boxTop = -boxH - 8;

        ctx.globalAlpha = closeAlpha;
        ctx.translate(anchorX, tailTipY);
        ctx.scale(popScale, popScale);

        // Soft drop shadow
        ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
        ctx.beginPath();
        ctx.roundRect(boxLeft + 2, boxTop + 3, boxW, boxH, 7);
        ctx.fill();

        // Dark warm RPG speech parchment box + golden trim
        ctx.fillStyle = 'rgba(17, 14, 11, 0.94)';
        ctx.strokeStyle = targetNpc.role === 'adventurer' ? 'rgba(56, 189, 248, 0.92)' : 'rgba(251, 191, 36, 0.92)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.roundRect(boxLeft, boxTop, boxW, boxH, 7);
        ctx.fill();
        ctx.stroke();

        // Downward speech pointer triangle
        ctx.fillStyle = 'rgba(17, 14, 11, 0.94)';
        ctx.beginPath();
        ctx.moveTo(-6, boxTop + boxH - 1);
        ctx.lineTo(6, boxTop + boxH - 1);
        ctx.lineTo(0, 0);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = targetNpc.role === 'adventurer' ? 'rgba(56, 189, 248, 0.92)' : 'rgba(251, 191, 36, 0.92)';
        ctx.beginPath();
        ctx.moveTo(-6, boxTop + boxH);
        ctx.lineTo(0, 0);
        ctx.lineTo(6, boxTop + boxH);
        ctx.stroke();

        // NPC Name Header
        ctx.textAlign = 'left';
        ctx.font = '800 9.5px "Plus Jakarta Sans", sans-serif';
        ctx.fillStyle = targetNpc.role === 'adventurer' ? '#7dd3fc' : '#fbbf24';
        ctx.fillText(targetNpc.name, boxLeft + 10, boxTop + 14);

        // Animated typed question text
        ctx.font = '500 10.5px "Plus Jakarta Sans", sans-serif';
        ctx.fillStyle = '#f5f0e6';
        visibleLines.forEach((ln, idx) => {
          ctx.fillText(ln, boxLeft + 10, boxTop + 29 + idx * lineH);
        });

        // Subtle interactive Space hint once typing completes
        if (!isTyping) {
          ctx.textAlign = 'right';
          ctx.font = '700 8.5px "JetBrains Mono", monospace';
          ctx.fillStyle = 'rgba(253, 224, 71, 0.82)';
          ctx.fillText('[Space] Talk', boxLeft + boxW - 9, boxTop + boxH - 6);
        }

        ctx.restore();
      }
    }
  }

  // 8. Floating Combat & Loot Numbers
  rc.floatingTexts = rc.floatingTexts.filter((f) => now - f.createdAt < 1100);
  rc.floatingTexts.forEach((f) => {
    const t = (now - f.createdAt) / 1100;
    const fx = f.x * TILE_W + TILE_W / 2;
    const fy = f.y * TILE_H - 18 - t * 34;
    ctx.save();
    ctx.globalAlpha = Math.max(0, 1 - t * t);
    ctx.font = f.isCrit ? '800 15px "JetBrains Mono", monospace' : '700 12px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#09090b';
    ctx.fillText(f.text, fx + 1, fy + 1);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, fx, fy);
    ctx.restore();
  });

  ctx.restore();

  // 9. Screen-Space HD-2D Day-Night Color Grading + Daily World Event Atmosphere + Vignette
  ctx.fillStyle = lightInfo.overlay;
  ctx.fillRect(0, 0, width, height);

  if (!isTitleBackdrop && world.worldEvent?.id) {
    const activeEv = getActiveWorldEventDef(world.worldEvent.id);
    ctx.save();
    switch (activeEv.id) {
      case 'dense_fog': {
        ctx.fillStyle = 'rgba(186, 200, 214, 0.14)';
        ctx.fillRect(0, 0, width, height);
        for (let i = 0; i < 4; i++) {
          const bandY = ((i * 0.27 + 0.12) * height) + Math.sin(time * 0.35 + i * 1.9) * 26;
          const driftX = ((time * (16 + i * 5) + i * 340) % (width + 420)) - 210;
          const fogGrad = ctx.createRadialGradient(driftX, bandY, 30, driftX, bandY, 260 + i * 35);
          fogGrad.addColorStop(0, 'rgba(210, 224, 236, 0.16)');
          fogGrad.addColorStop(1, 'rgba(210, 224, 236, 0)');
          ctx.fillStyle = fogGrad;
          ctx.fillRect(0, 0, width, height);
        }
        const fogVig = ctx.createRadialGradient(
          width / 2,
          height / 2,
          Math.min(width, height) * 0.24,
          width / 2,
          height / 2,
          Math.max(width, height) * 0.68
        );
        fogVig.addColorStop(0, 'rgba(148, 163, 184, 0)');
        fogVig.addColorStop(1, 'rgba(148, 163, 184, 0.28)');
        ctx.fillStyle = fogVig;
        ctx.fillRect(0, 0, width, height);
        break;
      }
      case 'blood_eclipse': {
        ctx.fillStyle = 'rgba(72, 10, 28, 0.22)';
        ctx.fillRect(0, 0, width, height);
        const ecX = width * 0.82;
        const ecY = height * 0.18;
        const ecGlow = ctx.createRadialGradient(ecX, ecY, 12, ecX, ecY, 125);
        ecGlow.addColorStop(0, 'rgba(244, 63, 94, 0.24)');
        ecGlow.addColorStop(0.5, 'rgba(159, 18, 57, 0.1)');
        ecGlow.addColorStop(1, 'rgba(159, 18, 57, 0)');
        ctx.fillStyle = ecGlow;
        ctx.fillRect(0, 0, width, height);
        // Drifting crimson ash motes
        ctx.fillStyle = 'rgba(251, 113, 133, 0.42)';
        for (let i = 0; i < 16; i++) {
          const ax = ((i * 197 + time * (14 + (i % 4) * 5)) % (width + 40)) - 20;
          const ay = height - ((i * 131 + time * (20 + (i % 3) * 8)) % (height + 40)) + 20;
          ctx.fillRect(ax, ay, 2.5, 2.5);
        }
        break;
      }
      case 'monster_frenzy': {
        const pulse = 0.08 + Math.sin(time * 2.6) * 0.035;
        const edgeGrad = ctx.createRadialGradient(
          width / 2,
          height / 2,
          Math.min(width, height) * 0.34,
          width / 2,
          height / 2,
          Math.max(width, height) * 0.72
        );
        edgeGrad.addColorStop(0, 'rgba(220, 38, 38, 0)');
        edgeGrad.addColorStop(1, `rgba(220, 38, 38, ${pulse.toFixed(3)})`);
        ctx.fillStyle = edgeGrad;
        ctx.fillRect(0, 0, width, height);
        ctx.fillStyle = 'rgba(251, 146, 60, 0.4)';
        for (let i = 0; i < 12; i++) {
          const ex = ((i * 211 + Math.sin(time + i) * 28) % width + width) % width;
          const ey = height - ((i * 97 + time * (32 + (i % 4) * 9)) % (height + 20));
          ctx.fillRect(ex, ey, 2.2, 2.2);
        }
        break;
      }
      case 'iron_tempest': {
        ctx.fillStyle = 'rgba(20, 36, 66, 0.14)';
        ctx.fillRect(0, 0, width, height);
        // Crisp diagonal rain streaks
        ctx.strokeStyle = 'rgba(186, 224, 255, 0.28)';
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        for (let i = 0; i < 42; i++) {
          const rx = ((i * 173 + time * 190) % (width + 120)) - 60;
          const ry = ((i * 109 + time * 520) % (height + 80)) - 40;
          ctx.moveTo(rx, ry);
          ctx.lineTo(rx - 9, ry + 22);
        }
        ctx.stroke();
        // Rare soft distant lightning flash
        const flashCycle = time % 11.5;
        if (flashCycle < 0.16) {
          const fa = Math.sin((flashCycle / 0.16) * Math.PI) * 0.12;
          ctx.fillStyle = `rgba(224, 242, 254, ${fa.toFixed(3)})`;
          ctx.fillRect(0, 0, width, height);
        }
        break;
      }
      case 'gale_winds': {
        ctx.strokeStyle = 'rgba(153, 246, 228, 0.22)';
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        for (let i = 0; i < 14; i++) {
          const wx = ((i * 241 + time * (260 + (i % 3) * 65)) % (width + 240)) - 120;
          const wy = ((i * 89) % height) + Math.sin(time * 2.2 + i) * 14;
          const len = 36 + (i % 4) * 14;
          ctx.moveTo(wx, wy);
          ctx.lineTo(wx + len, wy - 5);
        }
        ctx.stroke();
        break;
      }
      case 'fortunes_bounty': {
        const sunGrad = ctx.createRadialGradient(width * 0.85, 0, 20, width * 0.85, 0, width * 0.55);
        sunGrad.addColorStop(0, 'rgba(251, 191, 36, 0.11)');
        sunGrad.addColorStop(1, 'rgba(251, 191, 36, 0)');
        ctx.fillStyle = sunGrad;
        ctx.fillRect(0, 0, width, height);
        for (let i = 0; i < 14; i++) {
          const gx = ((i * 193 + time * 10) % width);
          const gy = ((i * 127 + time * 14) % height);
          const a = 0.25 + 0.35 * Math.abs(Math.sin(time * 2.4 + i * 1.3));
          ctx.fillStyle = `rgba(253, 224, 71, ${a.toFixed(3)})`;
          ctx.fillRect(gx, gy, 2.5, 2.5);
        }
        break;
      }
      case 'astral_surge': {
        const astGrad = ctx.createLinearGradient(0, 0, width, height);
        astGrad.addColorStop(0, 'rgba(56, 189, 248, 0.08)');
        astGrad.addColorStop(0.5, 'rgba(99, 102, 241, 0.05)');
        astGrad.addColorStop(1, 'rgba(56, 189, 248, 0.08)');
        ctx.fillStyle = astGrad;
        ctx.fillRect(0, 0, width, height);
        for (let i = 0; i < 16; i++) {
          const sx = ((i * 227 + Math.sin(time * 0.9 + i) * 18) % width + width) % width;
          const sy = height - ((i * 113 + time * (16 + (i % 3) * 6)) % (height + 20));
          const a = 0.25 + 0.4 * Math.abs(Math.sin(time * 3 + i));
          ctx.fillStyle = i % 2 === 0 ? `rgba(125, 211, 252, ${a.toFixed(3)})` : `rgba(165, 180, 252, ${a.toFixed(3)})`;
          ctx.fillRect(sx, sy, 2.4, 2.4);
        }
        break;
      }
      case 'harvest_blessing': {
        const harGrad = ctx.createRadialGradient(width * 0.5, height * 0.2, 20, width * 0.5, height * 0.2, width * 0.65);
        harGrad.addColorStop(0, 'rgba(74, 222, 128, 0.08)');
        harGrad.addColorStop(1, 'rgba(74, 222, 128, 0)');
        ctx.fillStyle = harGrad;
        ctx.fillRect(0, 0, width, height);
        for (let i = 0; i < 14; i++) {
          const hx = ((i * 181 + Math.sin(time * 1.1 + i * 2) * 24) % width + width) % width;
          const hy = height - ((i * 139 + time * (12 + (i % 3) * 5)) % (height + 20));
          const a = 0.28 + 0.35 * Math.abs(Math.sin(time * 2.2 + i));
          ctx.fillStyle = i % 2 === 0 ? `rgba(134, 239, 172, ${a.toFixed(3)})` : `rgba(253, 224, 71, ${a.toFixed(3)})`;
          ctx.fillRect(hx, hy, 2.5, 2.5);
        }
        break;
      }
      case 'cursed_miasma': {
        const miaGrad = ctx.createRadialGradient(
          width / 2,
          height / 2,
          Math.min(width, height) * 0.28,
          width / 2,
          height / 2,
          Math.max(width, height) * 0.72
        );
        miaGrad.addColorStop(0, 'rgba(88, 28, 135, 0)');
        miaGrad.addColorStop(1, 'rgba(88, 28, 135, 0.22)');
        ctx.fillStyle = miaGrad;
        ctx.fillRect(0, 0, width, height);
        for (let i = 0; i < 15; i++) {
          const mx = ((i * 211 + Math.cos(time * 0.8 + i) * 32) % width + width) % width;
          const my = height - ((i * 101 + time * (13 + (i % 4) * 4)) % (height + 20));
          ctx.fillStyle = i % 2 === 0 ? 'rgba(192, 132, 252, 0.36)' : 'rgba(134, 239, 172, 0.3)';
          ctx.fillRect(mx, my, 2.6, 2.6);
        }
        break;
      }
      case 'solar_radiance': {
        const rayGrad = ctx.createLinearGradient(0, 0, width * 0.55, height * 0.55);
        rayGrad.addColorStop(0, 'rgba(253, 224, 71, 0.11)');
        rayGrad.addColorStop(1, 'rgba(253, 224, 71, 0)');
        ctx.fillStyle = rayGrad;
        ctx.fillRect(0, 0, width, height);
        break;
      }
    }
    ctx.restore();
  }

  // Subtle HD-2D depth-of-field top & bottom atmospheric gradient
  const topVig = ctx.createLinearGradient(0, 0, 0, height * 0.14);
  topVig.addColorStop(0, 'rgba(10, 8, 6, 0.55)');
  topVig.addColorStop(1, 'rgba(10, 8, 6, 0)');
  ctx.fillStyle = topVig;
  ctx.fillRect(0, 0, width, height * 0.14);

  const botVig = ctx.createLinearGradient(0, height * 0.85, 0, height);
  botVig.addColorStop(0, 'rgba(10, 8, 6, 0)');
  botVig.addColorStop(1, 'rgba(10, 8, 6, 0.52)');
  ctx.fillStyle = botVig;
  ctx.fillRect(0, height * 0.85, width, height * 0.15);
}

export function renderMinimap(
  canvas: HTMLCanvasElement,
  region: RegionState,
  player: PlayerState,
  remotePlayers?: RemotePlayerState[],
  partyMemberIds?: Set<string>
) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const cellW = canvas.width / region.width;
  const cellH = canvas.height / region.height;

  ctx.fillStyle = '#0c0a08';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Biome-aware base walkable floor tone for better map readability
  const baseFloor =
    region.biome === 'snow'
      ? '#475569'
      : region.biome === 'desert'
        ? '#785a28'
        : region.biome === 'volcano'
          ? '#442620'
          : region.biome === 'swamp'
            ? '#2f4520'
            : region.biome === 'ruins'
              ? '#3f3f46'
              : region.biome === 'town'
                ? '#4c4032'
                : '#2d471e';

  for (let y = 0; y < region.height; y++) {
    for (let x = 0; x < region.width; x++) {
      if (!region.explored[y][x]) continue;
      const t = region.tiles[y][x];
      if (t === 'wall_stone' || t === 'wall_wood' || t === 'wall_obsidian' || t === 'rock') {
        ctx.fillStyle = '#635c55';
      } else if (t === 'tree' || t === 'tree_dark') {
        ctx.fillStyle = '#143d22';
      } else if (t === 'water') {
        ctx.fillStyle = '#0369a1';
      } else if (t === 'swamp_water') {
        ctx.fillStyle = '#3f6212';
      } else if (t === 'lava') {
        ctx.fillStyle = '#dc2626';
      } else if (t === 'portal') {
        ctx.fillStyle = '#c084fc';
      } else if (t === 'dirt' || t === 'bridge' || t === 'stone_floor') {
        ctx.fillStyle = '#8b6f47';
      } else {
        ctx.fillStyle = baseFloor;
      }
      ctx.fillRect(x * cellW, y * cellH, Math.ceil(cellW), Math.ceil(cellH));
    }
  }

  // Portals / Gates (crisp highlighted markers)
  region.portals.forEach((p) => {
    if (!region.explored[p.y]?.[p.x]) return;
    ctx.fillStyle = '#c084fc';
    ctx.fillRect(p.x * cellW - 1, p.y * cellH - 1, Math.max(4, cellW + 2), Math.max(4, cellH + 2));
  });

  // Ready Resource Nodes (Ores & Herb/Berry Bushes)
  const nowMs = Date.now();
  region.resources.forEach((res) => {
    if (!region.explored[res.y]?.[res.x]) return;
    const ready = res.depletedTurns <= 0 && (!res.regenAt || nowMs >= res.regenAt);
    if (!ready) return;
    ctx.fillStyle = res.nodeCategory === 'ore' || res.kind.startsWith('ore') || res.kind === 'obsidian_ore'
      ? '#f59e0b'
      : '#34d399';
    ctx.fillRect(res.x * cellW, res.y * cellH, Math.max(2.5, cellW), Math.max(2.5, cellH));
  });

  // Chests
  region.chests.forEach((c) => {
    if (c.opened || !region.explored[c.y]?.[c.x]) return;
    ctx.fillStyle = '#facc15';
    ctx.fillRect(c.x * cellW, c.y * cellH, Math.max(3.5, cellW), Math.max(3.5, cellH));
  });

  // NPCs
  region.npcs.forEach((n) => {
    if (!region.explored[n.y]?.[n.x]) return;
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(n.x * cellW - 0.5, n.y * cellH - 0.5, Math.max(4, cellW + 1), Math.max(4, cellH + 1));
  });

  // Monsters (float-safe minimap exploration check)
  region.monsters.forEach((m) => {
    const mx = Math.max(0, Math.min(region.width - 1, Math.floor(m.x + 0.5)));
    const my = Math.max(0, Math.min(region.height - 1, Math.floor(m.y + 0.5)));
    if (!region.explored[my]?.[mx]) return;
    ctx.fillStyle = m.isTrainingDummy
      ? '#fbbf24'
      : m.tier === 'boss'
        ? '#f97316'
        : m.tier === 'elite'
          ? '#fb7185'
          : '#ef4444';
    const sz = m.tier === 'boss' ? Math.max(4.5, cellW + 1.5) : Math.max(3, cellW);
    ctx.fillRect(m.x * cellW, m.y * cellH, sz, sz);
  });

  // Live Remote Players in the same region (bright emerald for party, sky-cyan for open-world adventurers)
  if (remotePlayers && remotePlayers.length > 0) {
    remotePlayers.forEach((rp) => {
      if (rp.regionId !== region.id) return;
      const isMate = !!partyMemberIds?.has(rp.id);
      const rpx = rp.renderX * cellW + cellW / 2;
      const rpy = rp.renderY * cellH + cellH / 2;
      ctx.fillStyle = '#09090b';
      ctx.beginPath();
      ctx.arc(rpx, rpy, Math.max(3.8, cellW * 0.72), 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = isMate ? '#34d399' : '#38bdf8';
      ctx.beginPath();
      ctx.arc(rpx, rpy, Math.max(2.5, cellW * 0.48), 0, Math.PI * 2);
      ctx.fill();
    });
  }

  // High-contrast Player Marker
  const px = player.x * cellW + cellW / 2;
  const py = player.y * cellH + cellH / 2;
  ctx.fillStyle = '#09090b';
  ctx.beginPath();
  ctx.arc(px, py, Math.max(4, cellW * 0.75), 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(px, py, Math.max(2.6, cellW * 0.5), 0, Math.PI * 2);
  ctx.fill();
}

