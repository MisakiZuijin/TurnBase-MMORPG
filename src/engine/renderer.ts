import {
  FloatingText,
  PlayerState,
  RegionState,
  SkillDef,
  TileType,
  VisualEffect,
  WorldState,
} from '../types/game';
import { getSpriteCanvas } from './sprites';
import { hasPassive, hasStatus } from './gameLogic';
import { computeIdleTransform, drawIdleQuirkVfx } from './idleAnim';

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

export interface RenderContextState {
  cameraX: number;
  cameraY: number;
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
}

export function createRenderState(): RenderContextState {
  return {
    cameraX: 0,
    cameraY: 0,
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

export function renderHD2DWorld(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  player: PlayerState,
  world: WorldState,
  rc: RenderContextState,
  time: number,
  dt: number,
  isTitleBackdrop = false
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
    const moveT = 1 - Math.exp(-16 * dt);
    rc.playerVisualX += (player.x - rc.playerVisualX) * moveT;
    rc.playerVisualY += (player.y - rc.playerVisualY) * moveT;
    if (Math.hypot(player.x - rc.playerVisualX, player.y - rc.playerVisualY) < 0.015) {
      rc.playerVisualX = player.x;
      rc.playerVisualY = player.y;
    }
  }
  const pVisX = rc.playerVisualX;
  const pVisY = rc.playerVisualY;
  const stepDistRemaining = Math.hypot(player.x - pVisX, player.y - pVisY);

  // Smooth camera tracking
  const targetCamX = (isTitleBackdrop ? 20.0 : pVisX + 0.5) * TILE_W - width / 2 + (isTitleBackdrop ? Math.sin(time * 0.25) * 110 : 0);
  const targetCamY = (isTitleBackdrop ? 15.0 : pVisY + 0.5) * TILE_H - height / 2 + (isTitleBackdrop ? Math.cos(time * 0.2) * 45 : 0);
  const maxCamX = Math.max(0, region.width * TILE_W - width);
  const maxCamY = Math.max(0, region.height * TILE_H - height);
  const clampedX = region.width * TILE_W > width ? Math.max(-40, Math.min(maxCamX + 40, targetCamX)) : (region.width * TILE_W - width) / 2;
  const clampedY = region.height * TILE_H > height ? Math.max(-40, Math.min(maxCamY + 40, targetCamY)) : (region.height * TILE_H - height) / 2;

  rc.cameraX += (clampedX - rc.cameraX) * Math.min(1, dt * 10);
  rc.cameraY += (clampedY - rc.cameraY) * Math.min(1, dt * 10);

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
  ctx.translate(-Math.round(rc.cameraX + shakeX), -Math.round(rc.cameraY + shakeY));

  const startX = Math.max(0, Math.floor(rc.cameraX / TILE_W) - 1);
  const endX = Math.min(region.width - 1, Math.ceil((rc.cameraX + width) / TILE_W) + 1);
  const startY = Math.max(0, Math.floor(rc.cameraY / TILE_H) - 1);
  const endY = Math.min(region.height - 1, Math.ceil((rc.cameraY + height) / TILE_H) + 2);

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

  // Resource Nodes (with animated pulsing ground ring marker so players recognize road materials)
  region.resources.forEach((r) => {
    if (r.depletedTurns > 0) return;
    if (!isTitleBackdrop && !region.explored[r.y]?.[r.x]) return;
    const key =
      r.kind === 'berry'
        ? 'res_berry'
        : r.kind === 'herb'
          ? 'res_herb'
          : r.kind === 'swamp_herb'
            ? 'res_swamp_herb'
            : r.kind === 'obsidian_ore'
              ? 'res_obsidian'
              : 'res_ore';
    const ringColors =
      r.kind === 'herb'
        ? { stroke: '#4ade80', fill: 'rgba(74, 222, 128, 0.22)', glow: '#86efac' }
        : r.kind === 'swamp_herb'
          ? { stroke: '#a3e635', fill: 'rgba(163, 230, 53, 0.22)', glow: '#d9f99d' }
          : r.kind === 'obsidian_ore'
            ? { stroke: '#38bdf8', fill: 'rgba(56, 189, 248, 0.22)', glow: '#bae6fd' }
            : r.kind === 'ore'
              ? { stroke: '#fbbf24', fill: 'rgba(251, 191, 36, 0.22)', glow: '#fde68a' }
              : { stroke: '#fb923c', fill: 'rgba(251, 146, 60, 0.22)', glow: '#fed7aa' };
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
        const bobY = Math.sin(phase) * 1.4;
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
        ctx.restore();
      },
    });
  });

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
        }
      },
    });
  });

  // NPCs
  region.npcs.forEach((npc, npcIdx) => {
    if (!isTitleBackdrop && !region.explored[npc.y]?.[npc.x]) return;
    queue.push({
      sortY: npc.y + 0.65,
      draw: () => {
        const px = npc.x * TILE_W;
        const py = npc.y * TILE_H;
        const cx = px + TILE_W / 2;
        const footY = py + TILE_H - 5;
        const isBoard = npc.role === 'quest_board';
        const idle = isBoard
          ? { offsetX: 0, offsetY: 0, tiltRad: 0, scaleX: 1, scaleY: 1, shadowScaleX: 1 }
          : computeIdleTransform('npc', npc.spriteKey, time, npcIdx * 7 + npc.x * 3 + npc.y);

        ctx.fillStyle = 'rgba(0,0,0,0.36)';
        ctx.beginPath();
        ctx.ellipse(cx, footY, (isBoard ? 18 : 14) * idle.shadowScaleX, 6, 0, 0, Math.PI * 2);
        ctx.fill();

        const sp = getSpriteCanvas(npc.spriteKey);
        const w = isBoard ? 44 : 40;
        const h = isBoard ? 44 : 44;
        ctx.save();
        ctx.translate(cx + idle.offsetX * w, footY + idle.offsetY * h);
        ctx.rotate(idle.tiltRad);
        ctx.scale(idle.scaleX, idle.scaleY);
        ctx.drawImage(sp, -w / 2, -h, w, h);
        ctx.restore();

        // Clean label above NPC / Quest Board
        ctx.font = '600 10px "Plus Jakarta Sans", sans-serif';
        ctx.textAlign = 'center';
        const hasClaimableQuest = isBoard && player.quests.some((q) => q.completed && !q.claimed);
        const tag = isBoard
          ? hasClaimableQuest
            ? 'Quest Board [!]'
            : 'Quest Board'
          : npc.role === 'adventurer'
            ? `${npc.name} [Party]`
            : npc.title.split(' ')[0];
        ctx.fillStyle = hasClaimableQuest ? 'rgba(6, 78, 59, 0.92)' : 'rgba(13, 11, 9, 0.78)';
        const tw = ctx.measureText(tag).width + 10;
        ctx.fillRect(cx - tw / 2, py - 24, tw, 15);
        ctx.fillStyle = hasClaimableQuest
          ? '#4ade80'
          : isBoard
            ? '#fde047'
            : npc.role === 'adventurer'
              ? '#38bdf8'
              : '#fbbf24';
        ctx.fillText(tag, cx, py - 13);
      },
    });
  });

  // Party Allies & Summoned Skeletons
  if (!isTitleBackdrop) {
    player.allies.forEach((al, alIdx) => {
      queue.push({
        sortY: al.y + 0.68,
        draw: () => {
          const px = al.x * TILE_W;
          const py = al.y * TILE_H;
          const cx = px + TILE_W / 2;
          const footY = py + TILE_H - 5;
          const idle = computeIdleTransform('ally', al.spriteKey, time, alIdx * 13 + 19);

          ctx.fillStyle = 'rgba(56, 189, 248, 0.25)';
          ctx.beginPath();
          ctx.ellipse(cx, footY, 16 * idle.shadowScaleX, 7, 0, 0, Math.PI * 2);
          ctx.fill();

          const sp = getSpriteCanvas(al.spriteKey);
          const w = 40;
          const h = 44;
          const drawCx = cx + idle.offsetX * w;
          const drawFootY = footY + idle.offsetY * h;
          ctx.save();
          ctx.translate(drawCx, drawFootY);
          ctx.rotate(idle.tiltRad);
          ctx.scale(idle.scaleX, idle.scaleY);
          ctx.drawImage(sp, -w / 2, -h, w, h);
          ctx.restore();
          drawIdleQuirkVfx(ctx, idle, drawCx, drawFootY, w, h, 1);

          // Mini HP bar
          const pct = Math.max(0, al.hp / al.maxHp);
          ctx.fillStyle = '#09090b';
          ctx.fillRect(px + 9, py - 14, 36, 4);
          ctx.fillStyle = '#38bdf8';
          ctx.fillRect(px + 9, py - 14, 36 * pct, 4);
        },
      });
    });
  }

  // Monsters
  region.monsters.forEach((mob, mobIdx) => {
    if (!isTitleBackdrop && !region.explored[mob.y]?.[mob.x]) return;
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
        const idle = computeIdleTransform(
          'monster',
          mob.spriteKey,
          time,
          mobIdx * 11 + mob.level * 5 + 3,
          { frozen: isFrozen, isBoss: mob.tier === 'boss' }
        );

        // Elite/Boss glowing aura ring on ground
        if (mob.tier === 'boss' || mob.tier === 'elite') {
          ctx.strokeStyle = mob.tier === 'boss' ? '#ef4444' : '#c084fc';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.ellipse(cx, footY, 19 * scale, 8 * scale, 0, 0, Math.PI * 2);
          ctx.stroke();
        }

        ctx.fillStyle = 'rgba(0,0,0,0.38)';
        ctx.beginPath();
        ctx.ellipse(cx, footY, 15 * scale * idle.shadowScaleX, 6 * scale, 0, 0, Math.PI * 2);
        ctx.fill();

        const sp = getSpriteCanvas(mob.spriteKey);
        const w = 42 * scale;
        const h = 44 * scale;
        const drawCx = cx + idle.offsetX * w;
        const drawFootY = footY + idle.offsetY * h;

        ctx.save();
        if (mob.hitFlash > 0.1) {
          ctx.filter = 'brightness(2.5)';
        }
        ctx.translate(drawCx, drawFootY);
        ctx.rotate(idle.tiltRad);
        ctx.scale(idle.scaleX, idle.scaleY);
        ctx.drawImage(sp, -w / 2, -h, w, h);
        ctx.restore();

        drawIdleQuirkVfx(ctx, idle, drawCx, drawFootY, w, h, 1);

        // HP bar + level
        const pct = Math.max(0, mob.hp / mob.maxHp);
        const barW = mob.tier === 'boss' ? 50 : 38;
        const bx = cx - barW / 2;
        const by = py - (mob.tier === 'boss' ? 24 : 14);
        ctx.fillStyle = 'rgba(9, 9, 11, 0.85)';
        ctx.fillRect(bx - 1, by - 1, barW + 2, 7);
        ctx.fillStyle = mob.tier === 'boss' ? '#f59e0b' : mob.tier === 'elite' ? '#c084fc' : '#ef4444';
        ctx.fillRect(bx, by, barW * pct, 5);

        if (mob.tier === 'boss' || mob.tier === 'elite') {
          ctx.font = '700 10px "Plus Jakarta Sans", sans-serif';
          ctx.textAlign = 'center';
          ctx.fillStyle = mob.tier === 'boss' ? '#fbbf24' : '#e879f9';
          ctx.fillText(mob.tier === 'boss' ? `BOSS Lv.${mob.level}` : `ELITE Lv.${mob.level}`, cx, by - 4);
        }
      },
    });
  });

  // Player Billboard (Grounded Breathing + Smooth Step Glide + Unique Per-Job Idle!)
  if (!isTitleBackdrop) {
    if (player.hitFlash > 0) player.hitFlash = Math.max(0, player.hitFlash - dt * 5);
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
        const facingSign: 1 | -1 = player.facing === 'left' ? -1 : 1;
        const idle = computeIdleTransform('job', `job_${player.activeJob}`, time, 7, { frozen: isFrozen });
        const walkHop = stepDistRemaining > 0.02 ? Math.sin(Math.min(1, stepDistRemaining) * Math.PI) * -4.5 : 0;

        // Player tactical ring
        ctx.strokeStyle = 'rgba(251, 191, 36, 0.7)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.ellipse(cx, footY, 16, 7, 0, 0, Math.PI * 2);
        ctx.stroke();

        ctx.fillStyle = 'rgba(0,0,0,0.4)';
        ctx.beginPath();
        ctx.ellipse(cx + lightInfo.shadowSkew * 6, footY, 14 * idle.shadowScaleX, 6, 0, 0, Math.PI * 2);
        ctx.fill();

        const sp = getSpriteCanvas(`job_${player.activeJob}`);
        const w = 42;
        const h = 46;
        const drawCx = cx + idle.offsetX * w * facingSign;
        const drawFootY = footY + idle.offsetY * h + walkHop;

        ctx.save();
        if (isStealth) ctx.globalAlpha = 0.45;
        if (player.hitFlash > 0.1) ctx.filter = 'brightness(2.2)';

        // Rogue shadow-flicker afterimage during unique dagger-spin quirk
        if (idle.quirkActive && player.activeJob === 'rogue') {
          ctx.save();
          ctx.globalAlpha = 0.25 * Math.sin(idle.quirkProgress * Math.PI);
          ctx.translate(drawCx - facingSign * 7, drawFootY);
          ctx.scale(facingSign * idle.scaleX, idle.scaleY);
          ctx.drawImage(sp, -w / 2, -h, w, h);
          ctx.restore();
        }

        ctx.translate(drawCx, drawFootY);
        ctx.rotate(idle.tiltRad * facingSign);
        ctx.scale(facingSign * idle.scaleX, idle.scaleY);
        ctx.drawImage(sp, -w / 2, -h, w, h);
        ctx.restore();

        drawIdleQuirkVfx(ctx, idle, drawCx, drawFootY, w, h, facingSign);

        if (hasShield) {
          ctx.strokeStyle = 'rgba(96, 165, 250, 0.85)';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(cx, py + TILE_H - 24, 21, 0, Math.PI * 2);
          ctx.stroke();
        }
      },
    });
  }

  // Sort by Y depth and execute!
  queue.sort((a, b) => a.sortY - b.sortY);
  queue.forEach((item) => item.draw());

  // Portal labels
  region.portals.forEach((p, idx) => {
    if (idx % 2 === 1) return; // avoid duplicate label on 2-tile wide gates
    if (!isTitleBackdrop && !region.explored[p.y]?.[p.x]) return;
    const px = p.x * TILE_W + TILE_W / 2;
    const py = p.y * TILE_H - 8;
    ctx.font = '600 10px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    const w = ctx.measureText(p.label).width + 12;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.82)';
    ctx.fillRect(px - w / 2, py - 11, w, 15);
    ctx.fillStyle = '#7dd3fc';
    ctx.fillText(p.label, px, py);
  });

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

  // 5. Visual Effects (Skills, Slashes, Explosions)
  const now = performance.now();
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

  // 9. Screen-Space HD-2D Day-Night Color Grading + Tilt-Shift Vignette
  ctx.fillStyle = lightInfo.overlay;
  ctx.fillRect(0, 0, width, height);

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
  player: PlayerState
) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const cellW = canvas.width / region.width;
  const cellH = canvas.height / region.height;

  ctx.fillStyle = '#0d0b09';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  for (let y = 0; y < region.height; y++) {
    for (let x = 0; x < region.width; x++) {
      if (!region.explored[y][x]) continue;
      const t = region.tiles[y][x];
      if (t === 'wall_stone' || t === 'wall_wood' || t === 'wall_obsidian' || t === 'rock') ctx.fillStyle = '#57534e';
      else if (t === 'tree' || t === 'tree_dark') ctx.fillStyle = '#14532d';
      else if (t === 'water') ctx.fillStyle = '#0284c7';
      else if (t === 'swamp_water') ctx.fillStyle = '#3f6212';
      else if (t === 'lava') ctx.fillStyle = '#dc2626';
      else if (t === 'portal') ctx.fillStyle = '#38bdf8';
      else if (t === 'dirt' || t === 'bridge') ctx.fillStyle = '#a16207';
      else ctx.fillStyle = '#365314';
      ctx.fillRect(x * cellW, y * cellH, Math.ceil(cellW), Math.ceil(cellH));
    }
  }

  // Chests
  region.chests.forEach((c) => {
    if (c.opened || !region.explored[c.y]?.[c.x]) return;
    ctx.fillStyle = '#facc15';
    ctx.fillRect(c.x * cellW, c.y * cellH, Math.max(3, cellW), Math.max(3, cellH));
  });

  // NPCs
  region.npcs.forEach((n) => {
    if (!region.explored[n.y]?.[n.x]) return;
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(n.x * cellW, n.y * cellH, Math.max(3, cellW), Math.max(3, cellH));
  });

  // Monsters
  region.monsters.forEach((m) => {
    if (!region.explored[m.y]?.[m.x]) return;
    ctx.fillStyle = m.tier === 'boss' ? '#f59e0b' : '#ef4444';
    ctx.fillRect(m.x * cellW, m.y * cellH, Math.max(3, cellW), Math.max(3, cellH));
  });

  // Player marker
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(player.x * cellW - 1, player.y * cellH - 1, Math.max(4, cellW + 2), Math.max(4, cellH + 2));
}
