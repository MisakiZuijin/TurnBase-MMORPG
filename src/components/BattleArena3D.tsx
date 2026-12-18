import React, { useEffect, useRef } from 'react';
import {
  BattleAnimEvent,
  BattleEncounter,
  PlayerState,
  RegionState,
} from '../types/game';
import { getSpriteCanvas } from '../engine/sprites';
import { computeIdleTransform, drawIdleQuirkVfx, IdleTransform } from '../engine/idleAnim';

interface BattleArena3DProps {
  battle: BattleEncounter;
  player: PlayerState;
  region: RegionState;
  selectedEnemyId?: string;
  onSelectEnemy: (enemyId: string) => void;
  onAnimStateChange?: (playing: boolean, bannerText: string | null) => void;
}

interface Vec3 {
  x: number;
  y: number;
  z: number;
}

interface Projected {
  sx: number;
  sy: number;
  scale: number;
}

interface ActorRenderSlot {
  id: string;
  side: 'player' | 'ally' | 'enemy';
  name: string;
  spriteKey: string;
  basePos: Vec3;
  hp: number;
  maxHp: number;
  shield?: number;
  maxShield?: number;
  dead: boolean;
  tier?: 'normal' | 'elite' | 'boss';
  isGuarding?: boolean;
  hasShield?: boolean;
  hasStealth?: boolean;
  hasRage?: boolean;
  isFrozen?: boolean;
  isStunned?: boolean;
  isBurning?: boolean;
  isPoisoned?: boolean;
}

interface FloatingPopup {
  id: string;
  x: number;
  y: number;
  z: number;
  text: string;
  color: string;
  isCrit?: boolean;
  age: number;
  maxAge: number;
}

interface AmbientMote {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  phase: number;
}

interface BiomeVisuals {
  skyTop: string;
  skyMid: string;
  skyBottom: string;
  horizonGlow: string;
  floorA: string;
  floorB: string;
  floorGrid: string;
  rimLight: string;
  silhouette: string;
  particleColor: string;
  particleKind: 'ember' | 'snow' | 'spore' | 'firefly' | 'mist' | 'dust';
}

function getBiomeVisuals(biome: RegionState['biome']): BiomeVisuals {
  switch (biome) {
    case 'volcano':
      return {
        skyTop: '#160707',
        skyMid: '#3a110c',
        skyBottom: '#6e2310',
        horizonGlow: 'rgba(249, 115, 22, 0.35)',
        floorA: '#2a1c19',
        floorB: '#211513',
        floorGrid: 'rgba(249, 115, 22, 0.22)',
        rimLight: '#fb923c',
        silhouette: '#1d0b09',
        particleColor: '#fb923c',
        particleKind: 'ember',
      };
    case 'snow':
      return {
        skyTop: '#0b1629',
        skyMid: '#183252',
        skyBottom: '#355c7d',
        horizonGlow: 'rgba(125, 211, 252, 0.3)',
        floorA: '#5f7791',
        floorB: '#4e657d',
        floorGrid: 'rgba(224, 242, 254, 0.25)',
        rimLight: '#bae6fd',
        silhouette: '#16283f',
        particleColor: '#e0f2fe',
        particleKind: 'snow',
      };
    case 'ruins':
      return {
        skyTop: '#0d0c12',
        skyMid: '#1b1824',
        skyBottom: '#2d2633',
        horizonGlow: 'rgba(217, 155, 67, 0.24)',
        floorA: '#3b3430',
        floorB: '#2f2926',
        floorGrid: 'rgba(212, 162, 76, 0.16)',
        rimLight: '#e3a849',
        silhouette: '#16131c',
        particleColor: '#f5d08a',
        particleKind: 'dust',
      };
    case 'swamp':
      return {
        skyTop: '#091211',
        skyMid: '#152923',
        skyBottom: '#253c2f',
        horizonGlow: 'rgba(74, 222, 128, 0.22)',
        floorA: '#27382b',
        floorB: '#1f2e23',
        floorGrid: 'rgba(74, 222, 128, 0.16)',
        rimLight: '#4ade80',
        silhouette: '#101d17',
        particleColor: '#86efac',
        particleKind: 'spore',
      };
    case 'mist':
      return {
        skyTop: '#121824',
        skyMid: '#243044',
        skyBottom: '#47576e',
        horizonGlow: 'rgba(203, 213, 225, 0.28)',
        floorA: '#404a59',
        floorB: '#343d4b',
        floorGrid: 'rgba(203, 213, 225, 0.18)',
        rimLight: '#cbd5e1',
        silhouette: '#1b2433',
        particleColor: '#e2e8f0',
        particleKind: 'mist',
      };
    case 'coast':
      return {
        skyTop: '#0b2239',
        skyMid: '#184b6e',
        skyBottom: '#3c84a8',
        horizonGlow: 'rgba(125, 211, 252, 0.34)',
        floorA: '#8e7750',
        floorB: '#7a6542',
        floorGrid: 'rgba(253, 230, 138, 0.22)',
        rimLight: '#7dd3fc',
        silhouette: '#153a54',
        particleColor: '#bae6fd',
        particleKind: 'mist',
      };
    case 'canyon':
      return {
        skyTop: '#1d0d0a',
        skyMid: '#4c1f14',
        skyBottom: '#8c3d22',
        horizonGlow: 'rgba(251, 146, 60, 0.3)',
        floorA: '#6c3926',
        floorB: '#592e1e',
        floorGrid: 'rgba(253, 186, 116, 0.2)',
        rimLight: '#fdba74',
        silhouette: '#33140c',
        particleColor: '#fdba74',
        particleKind: 'dust',
      };
    case 'desert':
      return {
        skyTop: '#1e1408',
        skyMid: '#4f3314',
        skyBottom: '#9a6827',
        horizonGlow: 'rgba(251, 191, 36, 0.32)',
        floorA: '#8c6d3c',
        floorB: '#795c31',
        floorGrid: 'rgba(253, 224, 71, 0.22)',
        rimLight: '#fcd34d',
        silhouette: '#3d2810',
        particleColor: '#fde68a',
        particleKind: 'dust',
      };
    case 'forest':
      return {
        skyTop: '#0a1510',
        skyMid: '#142a1e',
        skyBottom: '#25422d',
        horizonGlow: 'rgba(163, 230, 53, 0.2)',
        floorA: '#2d4129',
        floorB: '#253722',
        floorGrid: 'rgba(163, 230, 53, 0.14)',
        rimLight: '#a3e635',
        silhouette: '#0d1b12',
        particleColor: '#bef264',
        particleKind: 'firefly',
      };
    default:
      return {
        skyTop: '#18263b',
        skyMid: '#314b63',
        skyBottom: '#6b6750',
        horizonGlow: 'rgba(251, 191, 36, 0.28)',
        floorA: '#435b34',
        floorB: '#394f2c',
        floorGrid: 'rgba(247, 235, 212, 0.14)',
        rimLight: '#fcd34d',
        silhouette: '#1f2f25',
        particleColor: '#fde68a',
        particleKind: 'firefly',
      };
  }
}

function isBossArtEvent(evt: BattleAnimEvent | undefined): boolean {
  if (!evt || evt.actorSide !== 'enemy') return false;
  return (
    evt.label.includes('BOSS ART') ||
    evt.label.includes('ELITE ART') ||
    evt.isAoe === true
  );
}

function project3D(p: Vec3, width: number, height: number, shakeX = 0, shakeY = 0): Projected {
  const fov = Math.min(width * 0.68, height * 2.15, 600);
  const camDist = 6.2;
  const camHeight = 1.9;
  const horizonY = height * 0.36;
  const depth = Math.max(1.2, camDist + p.z);
  const scale = fov / depth;
  const sx = width * 0.5 + p.x * scale + shakeX;
  const sy = horizonY + (camHeight - p.y) * scale + shakeY;
  return { sx, sy, scale };
}

function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - Math.max(0, Math.min(1, t)), 3);
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export const BattleArena3D: React.FC<BattleArena3DProps> = ({
  battle,
  player,
  region,
  selectedEnemyId,
  onSelectEnemy,
  onAnimStateChange,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const propsRef = useRef({ battle, player, region, selectedEnemyId, onAnimStateChange });
  propsRef.current = { battle, player, region, selectedEnemyId, onAnimStateChange };

  const enemyHitboxesRef = useRef<{ id: string; x: number; y: number; w: number; h: number }[]>([]);
  const hoveredEnemyIdRef = useRef<string | null>(null);

  const animQueueRef = useRef<BattleAnimEvent[]>([]);
  const activeAnimRef = useRef<{ event: BattleAnimEvent; elapsed: number; duration: number; hitTriggered: boolean } | null>(null);
  const lastTurnSeqRef = useRef<number>(battle.turnSeq || 0);
  const popupsRef = useRef<FloatingPopup[]>([]);
  const shakeRef = useRef<number>(0);
  const motesRef = useRef<AmbientMote[]>([]);
  const entranceAgeRef = useRef<number>(0);
  const entranceLandedRef = useRef<boolean>(false);

  // Enqueue new turn events whenever battle.turnSeq increments
  useEffect(() => {
    const seq = battle.turnSeq || 0;
    if (seq > lastTurnSeqRef.current && battle.lastTurnEvents && battle.lastTurnEvents.length > 0) {
      lastTurnSeqRef.current = seq;
      animQueueRef.current.push(...battle.lastTurnEvents);
    }
  }, [battle.turnSeq, battle.lastTurnEvents]);

  // Reset queue & trigger Boss/Elite entrance slam on brand-new encounter
  useEffect(() => {
    lastTurnSeqRef.current = battle.turnSeq || 0;
    animQueueRef.current = [];
    activeAnimRef.current = null;
    popupsRef.current = [];
    shakeRef.current = 0;
    entranceAgeRef.current = 0;
    entranceLandedRef.current = false;
    propsRef.current.onAnimStateChange?.(false, null);
  }, [battle.id]);

  const getSlots = (): ActorRenderSlot[] => {
    const { battle: b, player: p } = propsRef.current;
    const slots: ActorRenderSlot[] = [];

    slots.push({
      id: 'player',
      side: 'player',
      name: p.name,
      spriteKey: `job_${p.activeJob}`,
      basePos: { x: -2.05, y: 0, z: 0.25 },
      hp: p.hp,
      maxHp: p.maxHp,
      dead: p.hp <= 0,
      isGuarding: b.isGuarding,
      hasShield: p.statuses.some((s) => s.type === 'shield'),
      hasStealth: p.statuses.some((s) => s.type === 'stealth'),
      hasRage: p.statuses.some((s) => s.type === 'rage'),
      isBurning: p.statuses.some((s) => s.type === 'burn'),
      isPoisoned: p.statuses.some((s) => s.type === 'poison'),
    });

    const allyOffsets: Vec3[] = [
      { x: -3.05, y: 0, z: 1.05 },
      { x: -2.95, y: 0, z: -0.55 },
      { x: -3.7, y: 0, z: 0.3 },
    ];
    p.allies.slice(0, 3).forEach((al, idx) => {
      slots.push({
        id: al.id,
        side: 'ally',
        name: al.name,
        spriteKey: al.spriteKey,
        basePos: allyOffsets[idx] || { x: -3.3, y: 0, z: 0.4 * idx },
        hp: al.hp,
        maxHp: al.maxHp,
        dead: al.hp <= 0,
      });
    });

    const count = b.enemies.length;
    const enemyFormations: Record<number, Vec3[]> = {
      1: [{ x: 2.15, y: 0, z: 0.3 }],
      2: [
        { x: 1.95, y: 0, z: -0.35 },
        { x: 2.75, y: 0, z: 0.95 },
      ],
      3: [
        { x: 1.85, y: 0, z: 0.15 },
        { x: 2.85, y: 0, z: 1.15 },
        { x: 2.65, y: 0, z: -0.75 },
      ],
    };
    const positions = enemyFormations[Math.min(3, Math.max(1, count))] || enemyFormations[3];
    b.enemies.forEach((mob, idx) => {
      slots.push({
        id: mob.id,
        side: 'enemy',
        name: mob.name,
        spriteKey: mob.spriteKey,
        basePos: positions[idx] || { x: 2.3 + idx * 0.4, y: 0, z: (idx - 1) * 0.7 },
        hp: mob.hp,
        maxHp: mob.maxHp,
        shield: mob.shield,
        maxShield: mob.maxShield,
        hasShield: (mob.shield || 0) > 0,
        dead: mob.hp <= 0,
        tier: mob.tier,
        isFrozen: mob.statuses.some((s) => s.type === 'freeze'),
        isStunned: mob.statuses.some((s) => s.type === 'stun'),
        isBurning: mob.statuses.some((s) => s.type === 'burn'),
        isPoisoned: mob.statuses.some((s) => s.type === 'poison'),
      });
    });

    return slots;
  };

  useEffect(() => {
    if (motesRef.current.length === 0) {
      for (let i = 0; i < 34; i++) {
        motesRef.current.push({
          x: (Math.random() - 0.5) * 10,
          y: Math.random() * 3.4,
          z: -1.4 + Math.random() * 5.2,
          vx: (Math.random() - 0.5) * 0.35,
          vy: 0.18 + Math.random() * 0.35,
          size: 1.5 + Math.random() * 2.4,
          alpha: 0.25 + Math.random() * 0.65,
          phase: Math.random() * Math.PI * 2,
        });
      }
    }

    let rafId = 0;
    let lastNow = performance.now();
    let prevPlayingState = false;
    let prevBanner: string | null = null;

    const resizeCanvas = () => {
      const container = containerRef.current;
      const canvas = canvasRef.current;
      if (!container || !canvas) return;
      const rect = container.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(320, Math.floor(rect.width * dpr));
      canvas.height = Math.max(170, Math.floor(rect.height * dpr));
      const ctx = canvas.getContext('2d');
      if (ctx) ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resizeCanvas();
    const ro = new ResizeObserver(resizeCanvas);
    if (containerRef.current) ro.observe(containerRef.current);

    const frame = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastNow) / 1000));
      lastNow = now;
      const tSec = now / 1000;
      entranceAgeRef.current += dt;

      const canvas = canvasRef.current;
      const container = containerRef.current;
      if (!canvas || !container) {
        rafId = requestAnimationFrame(frame);
        return;
      }
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        rafId = requestAnimationFrame(frame);
        return;
      }

      const W = container.clientWidth || 800;
      const H = container.clientHeight || 260;
      const { region: reg, selectedEnemyId: selId } = propsRef.current;
      const visuals = getBiomeVisuals(reg.biome);
      const slots = getSlots();
      const slotMap = new Map<string, ActorRenderSlot>();
      slots.forEach((s) => slotMap.set(s.id, s));

      const hasBossOrElite = slots.some((s) => !s.dead && (s.tier === 'boss' || s.tier === 'elite'));
      if (hasBossOrElite && !entranceLandedRef.current && entranceAgeRef.current >= 0.42) {
        entranceLandedRef.current = true;
        shakeRef.current = Math.max(shakeRef.current, 8);
      }

      // --- Advance Sequential Turn Animation Queue ---
      if (!activeAnimRef.current && animQueueRef.current.length > 0) {
        const nextEvt = animQueueRef.current.shift()!;
        const isBossArt = isBossArtEvent(nextEvt);
        const dur =
          nextEvt.motion === 'dot' || nextEvt.motion === 'skip'
            ? 0.34
            : isBossArt
              ? 0.85
              : nextEvt.actorSide === 'player'
                ? 0.56
                : 0.44;
        activeAnimRef.current = { event: nextEvt, elapsed: 0, duration: dur, hitTriggered: false };
      }

      const active = activeAnimRef.current;
      const activeIsBossArt = isBossArtEvent(active?.event);

      if (active) {
        active.elapsed += dt;
        const progress = Math.min(1, active.elapsed / active.duration);

        if (!active.hitTriggered && progress >= 0.42) {
          active.hitTriggered = true;
          const evt = active.event;
          let maxShake = activeIsBossArt ? 13 : 0;

          evt.hits.forEach((h, hIdx) => {
            const targetSlot = slotMap.get(h.targetId);
            const pos = targetSlot ? targetSlot.basePos : { x: evt.actorSide === 'player' ? 2.1 : -2.0, y: 0, z: 0.2 };
            const yBase = 1.35 + hIdx * 0.12;
            if (h.amount !== undefined && h.amount > 0) {
              popupsRef.current.push({
                id: `pop_${now}_${Math.random()}`,
                x: pos.x + (Math.random() - 0.5) * 0.35,
                y: yBase,
                z: pos.z,
                text: h.isHeal ? `+${h.amount} HP` : h.isCrit ? `CRIT! -${h.amount}` : `-${h.amount}`,
                color: h.isHeal ? '#4ade80' : h.isCrit ? '#fde047' : h.targetId === 'player' ? '#f87171' : '#fff7ed',
                isCrit: h.isCrit,
                age: 0,
                maxAge: 0.95,
              });
              if (!h.isHeal) {
                maxShake = Math.max(maxShake, h.isCrit ? 9 : evt.isAoe ? 8 : 4.5);
              }
            }
            if (h.statusText) {
              popupsRef.current.push({
                id: `pop_st_${now}_${Math.random()}`,
                x: pos.x + (Math.random() - 0.5) * 0.3,
                y: yBase + 0.34,
                z: pos.z,
                text: h.statusText,
                color: h.color || '#fcd34d',
                age: 0,
                maxAge: 1.0,
              });
            }
          });
          if (maxShake > 0) shakeRef.current = Math.max(shakeRef.current, maxShake);
        }

        if (active.elapsed >= active.duration) {
          activeAnimRef.current = null;
        }
      }

      const isPlayingNow = !!activeAnimRef.current || animQueueRef.current.length > 0;
      const curBanner = activeAnimRef.current
        ? `${activeAnimRef.current.event.actorName} — ${activeAnimRef.current.event.label}`
        : null;
      if (isPlayingNow !== prevPlayingState || curBanner !== prevBanner) {
        prevPlayingState = isPlayingNow;
        prevBanner = curBanner;
        propsRef.current.onAnimStateChange?.(isPlayingNow, curBanner);
      }

      shakeRef.current = Math.max(0, shakeRef.current - dt * 26);
      const sxShake = shakeRef.current > 0.2 ? (Math.random() - 0.5) * shakeRef.current * 2 : 0;
      const syShake = shakeRef.current > 0.2 ? (Math.random() - 0.5) * shakeRef.current * 1.4 : 0;

      popupsRef.current.forEach((p) => {
        p.age += dt;
        p.y += dt * 0.85;
      });
      popupsRef.current = popupsRef.current.filter((p) => p.age < p.maxAge);

      // ========================
      // 1. RENDER SKY & HORIZON
      // ========================
      const skyGrad = ctx.createLinearGradient(0, 0, 0, H * 0.55);
      skyGrad.addColorStop(0, visuals.skyTop);
      skyGrad.addColorStop(0.55, visuals.skyMid);
      skyGrad.addColorStop(1, visuals.skyBottom);
      ctx.fillStyle = skyGrad;
      ctx.fillRect(0, 0, W, H);

      const horizonY = H * 0.36;
      const glowGrad = ctx.createRadialGradient(W * 0.5, horizonY + 10, 12, W * 0.5, horizonY + 10, W * 0.52);
      glowGrad.addColorStop(0, visuals.horizonGlow);
      glowGrad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = glowGrad;
      ctx.fillRect(0, 0, W, H * 0.65);

      // Distant Biome Silhouettes
      ctx.fillStyle = visuals.silhouette;
      ctx.beginPath();
      ctx.moveTo(0, horizonY + 4);
      if (reg.biome === 'ruins' || reg.biome === 'volcano') {
        for (let i = 0; i <= 8; i++) {
          const px = (W / 8) * i;
          const archH = reg.biome === 'volcano' ? 34 + Math.sin(i * 1.9) * 24 : i % 2 === 0 ? 52 : 22;
          ctx.lineTo(px, horizonY - archH);
          ctx.lineTo(px + W / 16, horizonY - archH * 0.72);
        }
      } else if (reg.biome === 'forest' || reg.biome === 'swamp') {
        for (let i = 0; i <= 24; i++) {
          const px = (W / 24) * i;
          const treeH = 20 + ((i * 37) % 30);
          ctx.lineTo(px, horizonY - treeH);
          ctx.lineTo(px + W / 48, horizonY - 8);
        }
      } else if (reg.biome === 'canyon' || reg.biome === 'desert') {
        for (let i = 0; i < 6; i++) {
          const px = (W / 6) * i;
          const mesaH = reg.biome === 'canyon' ? 32 + (i % 2) * 20 : 28 + (i % 3) * 16;
          if (reg.biome === 'canyon') {
            ctx.lineTo(px + W * 0.02, horizonY - mesaH);
            ctx.lineTo(px + W * 0.13, horizonY - mesaH);
            ctx.lineTo(px + W * 0.16, horizonY - 8);
          } else {
            ctx.lineTo(px + W * 0.08, horizonY - mesaH);
            ctx.lineTo(px + W * 0.16, horizonY - 4);
          }
        }
      } else {
        const peaks = [0.05, 0.18, 0.33, 0.5, 0.67, 0.84, 1.0];
        const heights = [24, 54, 30, 48, 62, 38, 22];
        peaks.forEach((pk, idx) => {
          ctx.lineTo(W * pk, horizonY - heights[idx]);
        });
      }
      ctx.lineTo(W, horizonY + 12);
      ctx.lineTo(0, horizonY + 12);
      ctx.closePath();
      ctx.fill();

      // =======================================
      // 2. RENDER SEMI-3D PERSPECTIVE FLOOR GRID
      // =======================================
      const cols = 10;
      const rows = 5;
      const xMin = -5.4;
      const xMax = 5.4;
      const zMin = -1.6;
      const zMax = 3.2;
      const dxTile = (xMax - xMin) / cols;
      const dzTile = (zMax - zMin) / rows;

      ctx.fillStyle = visuals.floorB;
      ctx.fillRect(0, horizonY, W, H - horizonY);

      for (let rz = rows - 1; rz >= 0; rz--) {
        const z0 = zMin + rz * dzTile;
        const z1 = z0 + dzTile;
        for (let cx = 0; cx < cols; cx++) {
          const x0 = xMin + cx * dxTile;
          const x1 = x0 + dxTile;

          const p00 = project3D({ x: x0, y: 0, z: z0 }, W, H, sxShake, syShake);
          const p10 = project3D({ x: x1, y: 0, z: z0 }, W, H, sxShake, syShake);
          const p11 = project3D({ x: x1, y: 0, z: z1 }, W, H, sxShake, syShake);
          const p01 = project3D({ x: x0, y: 0, z: z1 }, W, H, sxShake, syShake);

          ctx.beginPath();
          ctx.moveTo(p00.sx, p00.sy);
          ctx.lineTo(p10.sx, p10.sy);
          ctx.lineTo(p11.sx, p11.sy);
          ctx.lineTo(p01.sx, p01.sy);
          ctx.closePath();

          ctx.fillStyle = (cx + rz) % 2 === 0 ? visuals.floorA : visuals.floorB;
          ctx.fill();
          ctx.strokeStyle = visuals.floorGrid;
          ctx.lineWidth = 1;
          ctx.stroke();
        }
      }

      const fogGrad = ctx.createLinearGradient(0, horizonY - 8, 0, horizonY + H * 0.24);
      fogGrad.addColorStop(0, visuals.skyBottom);
      fogGrad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = fogGrad;
      ctx.fillRect(0, horizonY - 8, W, H * 0.26);

      const arenaSpot = ctx.createRadialGradient(W * 0.5, H * 0.67, 20, W * 0.5, H * 0.67, W * 0.44);
      arenaSpot.addColorStop(0, 'rgba(255, 240, 205, 0.08)');
      arenaSpot.addColorStop(1, 'rgba(0, 0, 0, 0.34)');
      ctx.fillStyle = arenaSpot;
      ctx.fillRect(0, horizonY, W, H - horizonY);

      // Dramatic dark crimson/gold stage dimming during BOSS ART / ELITE ART
      const activeEvt = activeAnimRef.current?.event;
      const animP = activeAnimRef.current
        ? Math.min(1, activeAnimRef.current.elapsed / activeAnimRef.current.duration)
        : 0;

      if (activeEvt && activeIsBossArt) {
        const intensity = Math.sin(animP * Math.PI);
        ctx.save();
        ctx.fillStyle = activeEvt.label.includes('BOSS')
          ? `rgba(45, 4, 8, ${intensity * 0.48})`
          : `rgba(42, 26, 6, ${intensity * 0.38})`;
        ctx.fillRect(0, 0, W, H);
        ctx.restore();
      }

      // =======================================
      // 3. COMPUTE ANIMATED 3D ACTOR TRANSFORMS
      // =======================================
      const actorWorldPos = new Map<string, Vec3>();
      const actorHitFlash = new Map<string, number>();
      const actorIdleMap = new Map<string, IdleTransform>();

      slots.forEach((slot, slotIdx) => {
        let wx = slot.basePos.x;
        let wy = slot.basePos.y;
        let wz = slot.basePos.z;
        let flash = 0;

        // Boss / Elite dramatic entrance drop-in (first 0.45s of encounter)
        if ((slot.tier === 'boss' || slot.tier === 'elite') && !slot.dead && entranceAgeRef.current < 0.45) {
          const dropT = Math.min(1, entranceAgeRef.current / 0.45);
          wy += (1 - easeOutCubic(dropT)) * 2.4;
        }

        const isActingNow = activeEvt?.actorId === slot.id;
        const idleCat = slot.side === 'player' ? 'job' : slot.side === 'ally' ? 'ally' : 'monster';
        const idleTf = computeIdleTransform(idleCat, slot.spriteKey, tSec, slotIdx * 13 + 7, {
          dead: slot.dead || isActingNow,
          frozen: slot.isFrozen || slot.isStunned,
          isBoss: slot.tier === 'boss',
        });
        actorIdleMap.set(slot.id, idleTf);

        if (activeEvt) {
          if (activeEvt.actorId === slot.id) {
            const firstTarget = activeEvt.hits[0] ? slotMap.get(activeEvt.hits[0].targetId) : undefined;
            const destX = firstTarget
              ? firstTarget.basePos.x + (slot.side === 'enemy' ? 0.95 : -0.95)
              : slot.side === 'enemy'
                ? -1.0
                : 1.0;
            const destZ = firstTarget ? firstTarget.basePos.z : 0.2;

            if (activeIsBossArt) {
              // Boss/Elite rises menacingly during windup, then surges forward with shockwave!
              if (animP < 0.42) {
                const charge = easeOutCubic(animP / 0.42);
                wy += charge * 0.65;
                wx += Math.sin(tSec * 50) * 0.05;
              } else {
                const slam = (animP - 0.42) / 0.58;
                wy += (1 - easeOutCubic(slam)) * 0.55;
                wx = lerp(slot.basePos.x - 0.65, slot.basePos.x, easeOutCubic(slam));
              }
            } else if (activeEvt.motion === 'lunge') {
              const k = animP < 0.42 ? easeOutCubic(animP / 0.42) : 1 - easeOutCubic((animP - 0.42) / 0.58);
              wx = lerp(slot.basePos.x, destX, k);
              wz = lerp(slot.basePos.z, destZ, k);
              wy += Math.sin(k * Math.PI) * 0.36;
            } else if (activeEvt.motion === 'cast' || activeEvt.motion === 'heal') {
              wy += Math.sin(animP * Math.PI) * 0.24;
            } else if (activeEvt.motion === 'ranged') {
              const recoil = animP < 0.35 ? -easeOutCubic(animP / 0.35) * 0.22 : -(1 - (animP - 0.35) / 0.65) * 0.22;
              wx += slot.side === 'enemy' ? -recoil : recoil;
            } else if (activeEvt.motion === 'guard') {
              const step = Math.sin(animP * Math.PI) * 0.2;
              wx += slot.side === 'enemy' ? -step : step;
            }
          }

          const hitInfo = activeEvt.hits.find((h) => h.targetId === slot.id);
          if (hitInfo && animP >= 0.38 && animP <= 0.85) {
            const hPhase = (animP - 0.38) / 0.47;
            if (hitInfo.isMiss) {
              wz += Math.sin(hPhase * Math.PI) * 0.55;
              wy += Math.sin(hPhase * Math.PI) * 0.22;
            } else if (hitInfo.amount && !hitInfo.isHeal) {
              const knock = Math.sin(hPhase * Math.PI) * (hitInfo.isCrit || activeIsBossArt ? 0.5 : 0.26);
              wx += slot.side === 'enemy' ? knock : -knock;
              flash = Math.max(0, 1 - hPhase * 1.4);
            }
          }
        }

        actorWorldPos.set(slot.id, { x: wx, y: wy, z: wz });
        actorHitFlash.set(slot.id, flash);
      });

      // =======================================
      // 4. DEPTH-SORT & DRAW GROUND RINGS + SPRITES
      // =======================================
      const sortedSlots = [...slots].sort((a, b) => {
        const za = actorWorldPos.get(a.id)?.z ?? a.basePos.z;
        const zb = actorWorldPos.get(b.id)?.z ?? b.basePos.z;
        return zb - za;
      });

      const newHitboxes: { id: string; x: number; y: number; w: number; h: number }[] = [];

      sortedSlots.forEach((slot) => {
        const pos = actorWorldPos.get(slot.id) || slot.basePos;
        const groundP = project3D({ x: pos.x, y: 0, z: pos.z }, W, H, sxShake, syShake);
        const actorP = project3D(pos, W, H, sxShake, syShake);
        const sizeBoost = slot.tier === 'boss' ? 1.4 : slot.tier === 'elite' ? 1.18 : 1.0;
        const sprSize = Math.round(actorP.scale * 1.05 * sizeBoost);

        // PERSISTENT BOSS / ELITE MENACING FLOOR AURA & RISING RUNES
        if (slot.side === 'enemy' && !slot.dead && (slot.tier === 'boss' || slot.tier === 'elite')) {
          const isBoss = slot.tier === 'boss';
          const auraPulse = 0.92 + Math.sin(tSec * (isBoss ? 4.2 : 3.2)) * 0.1;
          ctx.save();
          ctx.translate(groundP.sx, groundP.sy);

          // Glowing base disc
          const auraGrad = ctx.createRadialGradient(0, 0, 4, 0, 0, sprSize * 0.72 * auraPulse);
          auraGrad.addColorStop(0, isBoss ? 'rgba(239, 68, 68, 0.42)' : 'rgba(245, 158, 11, 0.34)');
          auraGrad.addColorStop(0.65, isBoss ? 'rgba(153, 27, 27, 0.18)' : 'rgba(180, 83, 9, 0.14)');
          auraGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
          ctx.fillStyle = auraGrad;
          ctx.beginPath();
          ctx.ellipse(0, 0, sprSize * 0.78 * auraPulse, sprSize * 0.27 * auraPulse, 0, 0, Math.PI * 2);
          ctx.fill();

          // Rotating arcane threat ring
          ctx.strokeStyle = isBoss ? 'rgba(248, 113, 113, 0.75)' : 'rgba(251, 191, 36, 0.7)';
          ctx.lineWidth = isBoss ? 2.2 : 1.7;
          ctx.setLineDash(isBoss ? [9, 5] : [6, 5]);
          ctx.lineDashOffset = tSec * (isBoss ? 28 : 18);
          ctx.beginPath();
          ctx.ellipse(0, 0, sprSize * 0.66 * auraPulse, sprSize * 0.22 * auraPulse, 0, 0, Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);

          // Entrance landing shockwave ring for Boss/Elite
          if (entranceAgeRef.current >= 0.42 && entranceAgeRef.current < 1.15) {
            const sp = (entranceAgeRef.current - 0.42) / 0.73;
            ctx.strokeStyle = isBoss ? `rgba(252, 165, 165, ${1 - sp})` : `rgba(253, 224, 71, ${1 - sp})`;
            ctx.lineWidth = (1 - sp) * 4 + 1;
            ctx.beginPath();
            ctx.ellipse(0, 0, sprSize * (0.5 + sp * 1.4), sprSize * (0.18 + sp * 0.45), 0, 0, Math.PI * 2);
            ctx.stroke();
          }
          ctx.restore();

          // Rising aura embers around Boss/Elite body
          ctx.save();
          const emberCount = isBoss ? 8 : 5;
          for (let i = 0; i < emberCount; i++) {
            const cycle = (tSec * (isBoss ? 0.95 : 0.72) + i / emberCount) % 1;
            const ang = i * 2.1 + tSec * 1.6;
            const ex = actorP.sx + Math.cos(ang) * sprSize * (0.36 + (1 - cycle) * 0.14);
            const ey = groundP.sy - cycle * sprSize * 1.25;
            ctx.globalAlpha = Math.sin(cycle * Math.PI) * 0.85;
            ctx.fillStyle = isBoss ? (i % 2 === 0 ? '#f87171' : '#fb923c') : '#fde047';
            ctx.fillRect(ex - 2, ey - 2, isBoss ? 4 : 3, isBoss ? 4 : 3);
          }
          ctx.restore();
        }

        // Selected enemy glowing 3D target reticle on the floor
        if (slot.side === 'enemy' && !slot.dead) {
          const isSel = slot.id === selId;
          const isHov = slot.id === hoveredEnemyIdRef.current;
          if (isSel || isHov) {
            ctx.save();
            ctx.translate(groundP.sx, groundP.sy);
            const rx = sprSize * 0.56;
            const ry = sprSize * 0.2;
            ctx.strokeStyle = isSel ? '#fbbf24' : 'rgba(251, 191, 36, 0.55)';
            ctx.lineWidth = isSel ? 2.5 : 1.5;
            ctx.setLineDash([6, 4]);
            ctx.lineDashOffset = -tSec * 22;
            ctx.beginPath();
            ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
            ctx.stroke();
            ctx.setLineDash([]);
            if (isSel) {
              ctx.fillStyle = 'rgba(251, 191, 36, 0.14)';
              ctx.fill();
            }
            ctx.restore();
          }
        }

        // Boss Art Windup Converging Energy Beams
        if (activeEvt && activeIsBossArt && activeEvt.actorId === slot.id && animP < 0.45) {
          const cp = animP / 0.45;
          const isBoss = activeEvt.label.includes('BOSS');
          ctx.save();
          ctx.strokeStyle = isBoss ? '#f87171' : '#fcd34d';
          ctx.lineWidth = 2.5;
          ctx.globalAlpha = Math.sin(cp * Math.PI) * 0.9;
          for (let i = 0; i < 8; i++) {
            const ang = (i / 8) * Math.PI * 2 + tSec * 4;
            const outerR = sprSize * (1.4 - cp * 0.9);
            const innerR = sprSize * 0.25;
            const cy = actorP.sy - sprSize * 0.5;
            ctx.beginPath();
            ctx.moveTo(actorP.sx + Math.cos(ang) * outerR, cy + Math.sin(ang) * outerR * 0.65);
            ctx.lineTo(actorP.sx + Math.cos(ang) * innerR, cy + Math.sin(ang) * innerR * 0.65);
            ctx.stroke();
          }
          ctx.restore();
        }

        // Magic casting rune circle on floor during cast/heal/buff
        if (activeEvt && activeEvt.actorId === slot.id && (activeEvt.motion === 'cast' || activeEvt.motion === 'heal')) {
          ctx.save();
          ctx.translate(groundP.sx, groundP.sy);
          const pulse = 0.8 + Math.sin(animP * Math.PI) * 0.35;
          ctx.strokeStyle = activeEvt.color;
          ctx.globalAlpha = Math.sin(animP * Math.PI) * 0.85;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.ellipse(0, 0, sprSize * 0.62 * pulse, sprSize * 0.22 * pulse, 0, 0, Math.PI * 2);
          ctx.stroke();
          ctx.beginPath();
          ctx.ellipse(0, 0, sprSize * 0.42 * pulse, sprSize * 0.14 * pulse, 0, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }

        const idle = actorIdleMap.get(slot.id);
        const shadowIdleScale = idle ? idle.shadowScaleX : 1;

        // Soft elliptical ground shadow
        ctx.save();
        const shadowScale = Math.max(0.45, 1 - pos.y * 0.25);
        ctx.fillStyle = slot.dead ? 'rgba(0,0,0,0.22)' : 'rgba(0,0,0,0.48)';
        ctx.beginPath();
        ctx.ellipse(
          groundP.sx,
          groundP.sy,
          sprSize * 0.42 * shadowScale * shadowIdleScale,
          sprSize * 0.14 * shadowScale,
          0,
          0,
          Math.PI * 2
        );
        ctx.fill();
        ctx.restore();

        // Draw crisp pixel-art billboard sprite (Feet-anchored grounded breathing + unique quirks!)
        const sprCanvas = getSpriteCanvas(slot.spriteKey);
        const drawW = sprSize;
        const drawH = Math.round((sprCanvas.height / Math.max(1, sprCanvas.width)) * drawW);
        const facingSign: 1 | -1 = slot.side === 'enemy' ? -1 : 1;
        const pivotX = actorP.sx + (idle ? idle.offsetX * drawW * facingSign : 0);
        const pivotY = actorP.sy + 4 + (idle ? idle.offsetY * drawH : 0);
        const drawX = pivotX - drawW * 0.5;
        const drawY = pivotY - drawH;

        ctx.save();
        ctx.imageSmoothingEnabled = false;
        if (slot.dead) {
          ctx.globalAlpha = 0.25;
        } else if (slot.hasStealth) {
          ctx.globalAlpha = 0.45;
        }

        // Assassin shadow-flicker afterimage during unique idle quirk
        if (idle?.quirkActive && slot.spriteKey === 'job_rogue' && !slot.dead) {
          ctx.save();
          ctx.globalAlpha = 0.26 * Math.sin(idle.quirkProgress * Math.PI);
          ctx.translate(pivotX - facingSign * 8, pivotY);
          ctx.scale(facingSign * idle.scaleX, idle.scaleY);
          ctx.drawImage(sprCanvas, -drawW * 0.5, -drawH, drawW, drawH);
          ctx.restore();
        }

        ctx.translate(pivotX, pivotY);
        if (idle) {
          ctx.rotate(idle.tiltRad * facingSign);
          ctx.scale(facingSign * idle.scaleX, idle.scaleY);
        } else {
          ctx.scale(facingSign, 1);
        }
        ctx.drawImage(sprCanvas, -drawW * 0.5, -drawH, drawW, drawH);

        const flash = actorHitFlash.get(slot.id) || 0;
        if (flash > 0.05 && !slot.dead) {
          ctx.globalCompositeOperation = 'lighter';
          ctx.fillStyle = `rgba(255, 255, 255, ${flash * 0.65})`;
          ctx.fillRect(-drawW * 0.5, -drawH, drawW, drawH);
        }
        ctx.restore();

        if (idle && !slot.dead) {
          drawIdleQuirkVfx(ctx, idle, pivotX, pivotY, drawW, drawH, facingSign);
        }

        // Status visual overlays
        if (!slot.dead) {
          if (slot.hasShield || slot.isGuarding) {
            ctx.save();
            ctx.strokeStyle = slot.hasShield ? 'rgba(96, 165, 250, 0.72)' : 'rgba(56, 189, 248, 0.55)';
            ctx.fillStyle = slot.hasShield ? 'rgba(96, 165, 250, 0.14)' : 'rgba(56, 189, 248, 0.08)';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.ellipse(actorP.sx, actorP.sy - drawH * 0.48, drawW * 0.58, drawH * 0.58, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
            ctx.restore();
          }
          if (slot.isFrozen) {
            ctx.save();
            ctx.fillStyle = 'rgba(56, 189, 248, 0.28)';
            ctx.strokeStyle = 'rgba(186, 230, 253, 0.75)';
            ctx.lineWidth = 1.5;
            ctx.fillRect(drawX + 4, drawY + 4, drawW - 8, drawH - 8);
            ctx.strokeRect(drawX + 4, drawY + 4, drawW - 8, drawH - 8);
            ctx.restore();
          }
          if (slot.hasRage) {
            ctx.save();
            ctx.strokeStyle = 'rgba(239, 68, 68, 0.55)';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(actorP.sx, actorP.sy - drawH * 0.5, drawW * 0.52 + Math.sin(tSec * 8) * 3, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
          }
        }

        // Overhead compact HP Bar, Boss Shield Bar & Nameplate
        if (!slot.dead) {
          const barW = Math.max(52, Math.min(88, drawW * 0.92));
          const barH = slot.tier === 'boss' ? 6 : 5;
          const bx = Math.round(actorP.sx - barW * 0.5);
          const by = Math.round(drawY - 12);
          const hasBossShield = !!(slot.maxShield && slot.shield && slot.shield > 0);
          const titleY = hasBossShield ? by - 11 : by - 5;

          const displayTitle =
            slot.tier === 'boss'
              ? `★ ${slot.name}`
              : slot.tier === 'elite'
                ? `◆ ${slot.name}`
                : slot.name;

          ctx.font = slot.tier === 'boss' ? 'bold 11px sans-serif' : '600 10px sans-serif';
          ctx.textAlign = 'center';
          ctx.fillStyle = 'rgba(10, 8, 6, 0.88)';
          ctx.fillText(displayTitle, actorP.sx + 1, titleY + 1);
          ctx.fillStyle =
            slot.side === 'player'
              ? '#fef3d6'
              : slot.side === 'ally'
                ? '#7dd3fc'
                : slot.tier === 'boss'
                  ? '#fca5a5'
                  : slot.id === selId
                    ? '#fbbf24'
                    : '#f1dfc0';
          ctx.fillText(displayTitle, actorP.sx, titleY);

          if (hasBossShield && slot.maxShield && slot.shield) {
            const shY = by - 6;
            const shPct = Math.max(0, Math.min(1, slot.shield / Math.max(1, slot.maxShield)));
            ctx.fillStyle = 'rgba(8, 16, 26, 0.9)';
            ctx.fillRect(bx - 1, shY - 1, barW + 2, 5);
            ctx.fillStyle = '#38bdf8';
            ctx.fillRect(bx, shY, Math.round(barW * shPct), 3);
          }

          ctx.fillStyle = 'rgba(10, 8, 6, 0.85)';
          ctx.fillRect(bx - 1, by - 1, barW + 2, barH + 2);

          const pct = Math.max(0, Math.min(1, slot.hp / Math.max(1, slot.maxHp)));
          ctx.fillStyle =
            slot.side === 'player'
              ? '#22c55e'
              : slot.side === 'ally'
                ? '#38bdf8'
                : slot.tier === 'boss'
                  ? '#ef4444'
                  : slot.tier === 'elite'
                    ? '#f59e0b'
                    : '#f97316';
          ctx.fillRect(bx, by, Math.round(barW * pct), barH);
        }

        if (slot.side === 'enemy' && !slot.dead) {
          newHitboxes.push({
            id: slot.id,
            x: drawX - 10,
            y: drawY - 22,
            w: drawW + 20,
            h: drawH + 30,
          });
        }
      });

      enemyHitboxesRef.current = newHitboxes;

      // =======================================
      // 5. RENDER PER-ATTACK / PER-SKILL / BOSS ART VFX
      // =======================================
      if (activeEvt) {
        const actorPos = actorWorldPos.get(activeEvt.actorId) || { x: -2, y: 0, z: 0.2 };
        const actorScreen = project3D({ x: actorPos.x, y: actorPos.y + 0.65, z: actorPos.z }, W, H, sxShake, syShake);
        const hitTargets = activeEvt.hits
          .map((h) => ({ hit: h, slot: slotMap.get(h.targetId) }))
          .filter((entry) => !!entry.slot);

        // Massive Boss Art / Elite Art Arena Shockwave & Cut-in Banner!
        if (activeIsBossArt) {
          const isBoss = activeEvt.label.includes('BOSS');
          if (animP >= 0.4) {
            const sp = (animP - 0.4) / 0.6;
            const origin = project3D({ x: actorPos.x, y: 0, z: actorPos.z }, W, H, sxShake, syShake);
            ctx.save();
            ctx.strokeStyle = isBoss ? '#ef4444' : '#fbbf24';
            ctx.lineWidth = (1 - sp) * 8 + 1.5;
            ctx.globalAlpha = (1 - sp) * 0.9;
            ctx.beginPath();
            ctx.ellipse(origin.sx, origin.sy, sp * W * 0.85, sp * H * 0.35, 0, 0, Math.PI * 2);
            ctx.stroke();

            // Inner white flash ring
            ctx.strokeStyle = '#fef3c7';
            ctx.lineWidth = (1 - sp) * 3 + 1;
            ctx.beginPath();
            ctx.ellipse(origin.sx, origin.sy, sp * W * 0.65, sp * H * 0.25, 0, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
          }

          // Dramatic in-stage Boss Art Cut-in Callout Band
          ctx.save();
          const bandAlpha = animP < 0.15 ? animP / 0.15 : animP > 0.8 ? (1 - animP) / 0.2 : 1;
          ctx.globalAlpha = bandAlpha * 0.94;
          const bandY = 18;
          const bandGrad = ctx.createLinearGradient(0, bandY, W, bandY);
          bandGrad.addColorStop(0, 'rgba(0,0,0,0)');
          bandGrad.addColorStop(0.25, isBoss ? 'rgba(153, 27, 27, 0.88)' : 'rgba(146, 64, 14, 0.88)');
          bandGrad.addColorStop(0.75, isBoss ? 'rgba(153, 27, 27, 0.88)' : 'rgba(146, 64, 14, 0.88)');
          bandGrad.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = bandGrad;
          ctx.fillRect(0, bandY, W, 28);

          ctx.strokeStyle = isBoss ? '#fca5a5' : '#fde047';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(W * 0.15, bandY);
          ctx.lineTo(W * 0.85, bandY);
          ctx.moveTo(W * 0.15, bandY + 28);
          ctx.lineTo(W * 0.85, bandY + 28);
          ctx.stroke();

          ctx.font = '800 13px Cinzel, serif';
          ctx.textAlign = 'center';
          ctx.fillStyle = '#fef9c3';
          ctx.fillText(`⚡ ${activeEvt.actorName.toUpperCase()} — ${activeEvt.label} ⚡`, W * 0.5, bandY + 19);
          ctx.restore();
        }

        const drawVfxOnPoint = (tx: number, ty: number, scale: number, vfx: BattleAnimEvent['vfx'], color: string) => {
          ctx.save();
          if (vfx === 'slash' || vfx === 'cleave') {
            if (animP >= 0.28 && animP <= 0.85) {
              const p = (animP - 0.28) / 0.57;
              const r = scale * (vfx === 'cleave' ? 1.15 : 0.68);
              ctx.strokeStyle = color;
              ctx.lineWidth = (1 - p) * (vfx === 'cleave' ? 9 : 6) + 1.5;
              ctx.lineCap = 'round';
              ctx.globalAlpha = Math.sin(p * Math.PI);
              ctx.beginPath();
              ctx.arc(tx, ty, r, -Math.PI * 0.78 + p * 0.5, Math.PI * 0.32 + p * 0.45);
              ctx.stroke();
              ctx.strokeStyle = '#ffffff';
              ctx.lineWidth = (1 - p) * 3 + 1;
              ctx.beginPath();
              ctx.moveTo(tx - r * 0.75, ty - r * 0.65);
              ctx.lineTo(tx + r * 0.75 * Math.min(1, p * 2.2), ty + r * 0.65 * Math.min(1, p * 2.2));
              ctx.stroke();
            }
          } else if (vfx === 'impact') {
            if (animP >= 0.35) {
              const p = (animP - 0.35) / 0.65;
              ctx.strokeStyle = color;
              ctx.lineWidth = (1 - p) * 5 + 1;
              ctx.globalAlpha = 1 - p;
              ctx.beginPath();
              ctx.ellipse(tx, ty + scale * 0.35, scale * (0.3 + p * 1.1), scale * (0.12 + p * 0.36), 0, 0, Math.PI * 2);
              ctx.stroke();
              for (let i = 0; i < 8; i++) {
                const ang = (i / 8) * Math.PI * 2 + 0.3;
                const dist = p * scale * 0.9;
                ctx.fillStyle = i % 2 === 0 ? color : '#fef3c7';
                ctx.fillRect(tx + Math.cos(ang) * dist, ty + Math.sin(ang) * dist * 0.6 - p * 18, 4, 4);
              }
            }
          } else if (vfx === 'fire') {
            if (animP < 0.42) {
              const p = animP / 0.42;
              const px = lerp(actorScreen.sx, tx, p);
              const py = lerp(actorScreen.sy, ty, p) - Math.sin(p * Math.PI) * 52;
              const grad = ctx.createRadialGradient(px, py, 2, px, py, 22);
              grad.addColorStop(0, '#fef9c3');
              grad.addColorStop(0.45, '#f97316');
              grad.addColorStop(1, 'rgba(239, 68, 68, 0)');
              ctx.fillStyle = grad;
              ctx.beginPath();
              ctx.arc(px, py, 22, 0, Math.PI * 2);
              ctx.fill();
            } else {
              const p = (animP - 0.42) / 0.58;
              const rad = scale * (0.35 + p * 0.95);
              ctx.globalAlpha = 1 - p;
              const grad = ctx.createRadialGradient(tx, ty, 4, tx, ty, rad);
              grad.addColorStop(0, '#fef08a');
              grad.addColorStop(0.5, '#f97316');
              grad.addColorStop(1, 'rgba(185, 28, 28, 0)');
              ctx.fillStyle = grad;
              ctx.beginPath();
              ctx.arc(tx, ty, rad, 0, Math.PI * 2);
              ctx.fill();
              for (let i = 0; i < 10; i++) {
                const a = (i / 10) * Math.PI * 2 + p * 1.4;
                ctx.fillStyle = i % 2 === 0 ? '#fde047' : '#fb923c';
                ctx.fillRect(tx + Math.cos(a) * rad * 0.85, ty + Math.sin(a) * rad * 0.6 - p * 24, 4, 4);
              }
            }
          } else if (vfx === 'ice') {
            if (animP >= 0.25) {
              const p = (animP - 0.25) / 0.75;
              const rise = Math.sin(Math.min(1, p * 1.4) * Math.PI * 0.5);
              ctx.globalAlpha = p > 0.7 ? (1 - p) / 0.3 : 0.9;
              [-24, 0, 24].forEach((ox, idx) => {
                const sh = (idx === 1 ? 56 : 38) * rise;
                ctx.fillStyle = idx === 1 ? '#bae6fd' : '#38bdf8';
                ctx.beginPath();
                ctx.moveTo(tx + ox - 9, ty + 26);
                ctx.lineTo(tx + ox, ty + 26 - sh);
                ctx.lineTo(tx + ox + 9, ty + 26);
                ctx.closePath();
                ctx.fill();
                ctx.strokeStyle = '#ffffff';
                ctx.lineWidth = 1;
                ctx.stroke();
              });
            }
          } else if (vfx === 'lightning') {
            if (animP >= 0.28 && animP <= 0.82) {
              const p = (animP - 0.28) / 0.54;
              ctx.globalAlpha = 1 - p * 0.85;
              ctx.strokeStyle = '#fef08a';
              ctx.lineWidth = 5 * (1 - p * 0.5);
              ctx.beginPath();
              ctx.moveTo(tx + (Math.random() - 0.5) * 16, 0);
              const segs = 7;
              for (let s = 1; s < segs; s++) {
                const ySeg = (ty / segs) * s;
                const xSeg = tx + Math.sin(s * 2.7 + tSec * 40) * 18;
                ctx.lineTo(xSeg, ySeg);
              }
              ctx.lineTo(tx, ty + 14);
              ctx.stroke();
              ctx.strokeStyle = '#ffffff';
              ctx.lineWidth = 2;
              ctx.stroke();
              ctx.strokeStyle = '#facc15';
              ctx.lineWidth = 2.5;
              ctx.beginPath();
              ctx.ellipse(tx, ty + 22, 34 * (0.5 + p), 12 * (0.5 + p), 0, 0, Math.PI * 2);
              ctx.stroke();
            }
          } else if (vfx === 'arrow') {
            if (activeEvt.isAoe) {
              const p = animP;
              ctx.strokeStyle = '#d9f99d';
              ctx.lineWidth = 2.2;
              ctx.globalAlpha = Math.sin(p * Math.PI);
              for (let i = 0; i < 6; i++) {
                const drop = (p * 1.5 + i * 0.16) % 1;
                const ax = tx + (i - 2.5) * 16 - (1 - drop) * 40;
                const ay = ty - 110 + drop * 130;
                ctx.beginPath();
                ctx.moveTo(ax - 12, ay - 22);
                ctx.lineTo(ax, ay);
                ctx.stroke();
              }
            } else if (animP <= 0.55) {
              const p = Math.min(1, animP / 0.45);
              const px = lerp(actorScreen.sx, tx, p);
              const py = lerp(actorScreen.sy, ty, p) - Math.sin(p * Math.PI) * 18;
              const angle = Math.atan2(ty - actorScreen.sy, tx - actorScreen.sx);
              ctx.translate(px, py);
              ctx.rotate(angle);
              ctx.strokeStyle = '#bef264';
              ctx.lineWidth = 3;
              ctx.beginPath();
              ctx.moveTo(-22, 0);
              ctx.lineTo(10, 0);
              ctx.stroke();
              ctx.fillStyle = '#ffffff';
              ctx.beginPath();
              ctx.moveTo(14, 0);
              ctx.lineTo(5, -4);
              ctx.lineTo(5, 4);
              ctx.closePath();
              ctx.fill();
            }
          } else if (vfx === 'poison') {
            if (animP < 0.4) {
              const p = animP / 0.4;
              const px = lerp(actorScreen.sx, tx, p);
              const py = lerp(actorScreen.sy, ty, p) - Math.sin(p * Math.PI) * 60;
              ctx.fillStyle = '#4ade80';
              ctx.beginPath();
              ctx.arc(px, py, 7, 0, Math.PI * 2);
              ctx.fill();
            } else {
              const p = (animP - 0.4) / 0.6;
              ctx.globalAlpha = (1 - p) * 0.85;
              for (let i = 0; i < 7; i++) {
                const a = (i / 7) * Math.PI * 2 + p * 2.2;
                const dist = p * 36;
                ctx.fillStyle = i % 2 === 0 ? '#22c55e' : '#a855f7';
                ctx.beginPath();
                ctx.arc(tx + Math.cos(a) * dist, ty + Math.sin(a) * dist * 0.5 - p * 14, 11 * (1 - p * 0.4), 0, Math.PI * 2);
                ctx.fill();
              }
            }
          } else if (vfx === 'holy') {
            const p = animP;
            ctx.globalAlpha = Math.sin(p * Math.PI) * 0.85;
            const beamW = 34 * (1 - p * 0.3);
            const grad = ctx.createLinearGradient(tx - beamW, 0, tx + beamW, 0);
            grad.addColorStop(0, 'rgba(254, 240, 138, 0)');
            grad.addColorStop(0.5, 'rgba(254, 249, 195, 0.95)');
            grad.addColorStop(1, 'rgba(254, 240, 138, 0)');
            ctx.fillStyle = grad;
            ctx.fillRect(tx - beamW, 0, beamW * 2, ty + 28);
            ctx.strokeStyle = '#fde047';
            ctx.lineWidth = 2.5;
            ctx.beginPath();
            ctx.ellipse(tx, ty + 24, 34 * (0.4 + p * 0.7), 12 * (0.4 + p * 0.7), 0, 0, Math.PI * 2);
            ctx.stroke();
          } else if (vfx === 'dark' || vfx === 'drain') {
            const p = animP;
            ctx.globalAlpha = Math.sin(p * Math.PI) * 0.9;
            ctx.strokeStyle = '#a855f7';
            ctx.lineWidth = 3;
            for (let i = 0; i < 3; i++) {
              ctx.beginPath();
              ctx.arc(tx, ty, 14 + i * 10 * (1 - p * 0.4), p * 5 + i * 2, p * 5 + i * 2 + 2.4);
              ctx.stroke();
            }
            if (vfx === 'drain' && p > 0.35) {
              const rp = (p - 0.35) / 0.65;
              for (let k = 0; k < 3; k++) {
                const sub = Math.max(0, Math.min(1, rp * 1.2 - k * 0.14));
                const ox = lerp(tx, actorScreen.sx, sub);
                const oy = lerp(ty, actorScreen.sy, sub) - Math.sin(sub * Math.PI) * (34 + k * 14);
                ctx.fillStyle = '#e879f9';
                ctx.beginPath();
                ctx.arc(ox, oy, 5.5, 0, Math.PI * 2);
                ctx.fill();
              }
            }
          } else if (vfx === 'heal' || vfx === 'buff') {
            const p = animP;
            ctx.globalAlpha = Math.sin(p * Math.PI) * 0.9;
            ctx.strokeStyle = vfx === 'heal' ? '#4ade80' : color;
            ctx.lineWidth = 2.5;
            for (let r = 0; r < 2; r++) {
              const ry = ty + 24 - ((p * 62 + r * 26) % 62);
              ctx.beginPath();
              ctx.ellipse(tx, ry, 28, 9, 0, 0, Math.PI * 2);
              ctx.stroke();
            }
            for (let i = 0; i < 6; i++) {
              const a = (i / 6) * Math.PI * 2 + p * 3;
              ctx.fillStyle = vfx === 'heal' ? '#bbf7d0' : '#fef08a';
              ctx.fillRect(tx + Math.cos(a) * 24, ty + 20 - p * 56 - (i % 3) * 8, 3.5, 3.5);
            }
          } else if (vfx === 'guard' || vfx === 'shield') {
            const p = animP;
            ctx.globalAlpha = Math.sin(p * Math.PI) * 0.9;
            ctx.strokeStyle = '#38bdf8';
            ctx.fillStyle = 'rgba(56, 189, 248, 0.22)';
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.arc(tx + 12, ty, 38 * (0.85 + Math.sin(p * Math.PI) * 0.2), -Math.PI * 0.45, Math.PI * 0.45);
            ctx.stroke();
            ctx.beginPath();
            ctx.ellipse(tx, ty, 34, 42, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
          }
          ctx.restore();
        };

        if (hitTargets.length > 0) {
          hitTargets.forEach(({ slot }) => {
            if (!slot) return;
            const tp = actorWorldPos.get(slot.id) || slot.basePos;
            const proj = project3D({ x: tp.x, y: tp.y + 0.65, z: tp.z }, W, H, sxShake, syShake);
            drawVfxOnPoint(proj.sx, proj.sy, proj.scale, activeEvt.vfx, activeEvt.color);
          });
        } else {
          drawVfxOnPoint(actorScreen.sx, actorScreen.sy, actorScreen.scale, activeEvt.vfx, activeEvt.color);
        }
      }

      // =======================================
      // 6. AMBIENT BIOME PARTICLES
      // =======================================
      motesRef.current.forEach((m) => {
        if (visuals.particleKind === 'snow') {
          m.y -= m.vy * dt * 1.15;
          m.x += Math.sin(tSec * 1.4 + m.phase) * dt * 0.4;
          if (m.y < 0) {
            m.y = 3.4;
            m.x = (Math.random() - 0.5) * 10;
          }
        } else if (visuals.particleKind === 'ember' || visuals.particleKind === 'spore') {
          m.y += m.vy * dt * 1.25;
          m.x += Math.sin(tSec * 2 + m.phase) * dt * 0.35;
          if (m.y > 3.5) {
            m.y = 0.05;
            m.x = (Math.random() - 0.5) * 9.5;
          }
        } else {
          m.x += m.vx * dt;
          m.y += Math.sin(tSec * 1.3 + m.phase) * dt * 0.16;
          if (m.x < -5.2) m.x = 5.2;
          if (m.x > 5.2) m.x = -5.2;
        }
        const mp = project3D({ x: m.x, y: m.y, z: m.z }, W, H, sxShake, syShake);
        ctx.save();
        ctx.globalAlpha = m.alpha * (0.65 + Math.sin(tSec * 2.5 + m.phase) * 0.35);
        ctx.fillStyle = visuals.particleColor;
        if (visuals.particleKind === 'mist') {
          ctx.fillRect(mp.sx - m.size * 5, mp.sy, m.size * 10, 2);
        } else {
          ctx.beginPath();
          ctx.arc(mp.sx, mp.sy, m.size * (mp.scale / 95), 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      });

      // =======================================
      // 7. FLOATING 3D COMBAT POPUPS
      // =======================================
      popupsRef.current.forEach((pop) => {
        const pp = project3D({ x: pop.x, y: pop.y, z: pop.z }, W, H, sxShake, syShake);
        const alpha = pop.age > pop.maxAge * 0.65 ? 1 - (pop.age - pop.maxAge * 0.65) / (pop.maxAge * 0.35) : 1;
        ctx.save();
        ctx.globalAlpha = Math.max(0, alpha);
        ctx.font = pop.isCrit ? '900 17px sans-serif' : '800 14px sans-serif';
        ctx.textAlign = 'center';
        ctx.lineWidth = 3.5;
        ctx.strokeStyle = 'rgba(10, 8, 6, 0.92)';
        ctx.strokeText(pop.text, pp.sx, pp.sy);
        ctx.fillStyle = pop.color;
        ctx.fillText(pop.text, pp.sx, pp.sy);
        ctx.restore();
      });

      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, []);

  const findEnemyAtPoint = (clientX: number, clientY: number): string | null => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    const x = clientX - rect.left;
    const y = clientY - rect.top;
    for (let i = enemyHitboxesRef.current.length - 1; i >= 0; i--) {
      const box = enemyHitboxesRef.current[i];
      if (x >= box.x && x <= box.x + box.w && y >= box.y && y <= box.y + box.h) {
        return box.id;
      }
    }
    return null;
  };

  return (
    <div
      ref={containerRef}
      className="relative w-full h-full min-h-[175px] overflow-hidden bg-[#0e0b09] select-none"
    >
      <canvas
        ref={canvasRef}
        onMouseMove={(e) => {
          const hit = findEnemyAtPoint(e.clientX, e.clientY);
          hoveredEnemyIdRef.current = hit;
          if (canvasRef.current) {
            canvasRef.current.style.cursor = hit ? 'pointer' : 'default';
          }
        }}
        onMouseLeave={() => {
          hoveredEnemyIdRef.current = null;
        }}
        onClick={(e) => {
          const hit = findEnemyAtPoint(e.clientX, e.clientY);
          if (hit) onSelectEnemy(hit);
        }}
        className="block w-full h-full pixelated"
      />
      <div className="pointer-events-none absolute bottom-1.5 left-3 text-[10px] text-[#e9d8bc]/80 font-medium drop-shadow">
        Click an enemy directly in the 3D arena to switch target
      </div>
    </div>
  );
};
