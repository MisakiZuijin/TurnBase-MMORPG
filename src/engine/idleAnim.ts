import { JobId } from '../types/game';
import type { SpriteAnimPose } from './sprites';

export interface IdleTransform {
  scaleX: number;
  scaleY: number;
  offsetX: number;
  offsetY: number; // positive = down, negative = up (in sprite-height normalized units, multiply by drawH)
  tiltRad: number;
  shadowScaleX: number;
  quirkActive: boolean;
  quirkProgress: number; // 0..1 while active
  quirkKind: string;
}

export type IdleEntityCategory = 'job' | 'monster' | 'npc' | 'ally';

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function getMonsterArchetype(spriteKey: string): 'slime' | 'beast' | 'undead_float' | 'undead_walk' | 'golem' | 'humanoid' | 'dragon' {
  if (spriteKey.includes('slime')) return 'slime';
  if (spriteKey.includes('dragon') || spriteKey.includes('salamander')) return 'dragon';
  if (spriteKey.includes('golem')) return 'golem';
  if (spriteKey.includes('lich') || spriteKey.includes('witch')) return 'undead_float';
  if (spriteKey.includes('skeleton') || spriteKey.includes('ghoul') || spriteKey.includes('cursed_knight')) {
    return 'undead_walk';
  }
  if (spriteKey.includes('wolf') || spriteKey.includes('spider')) return 'beast';
  return 'humanoid';
}

function extractJobId(spriteKey: string): JobId | null {
  if (!spriteKey.startsWith('job_')) return null;
  const raw = spriteKey.slice(4);
  const clean = raw.includes('__') ? raw.split('__')[0] : raw;
  return clean as JobId;
}

/**
 * Computes grounded (bottom-anchored) idle squash/stretch, breathing, weight sway,
 * and periodic unique quirk motions for characters, allies, NPCs, and monsters.
 */
export function computeIdleTransform(
  category: IdleEntityCategory,
  spriteKey: string,
  time: number,
  seed: number,
  options?: { frozen?: boolean; dead?: boolean; isBoss?: boolean }
): IdleTransform {
  const base: IdleTransform = {
    scaleX: 1,
    scaleY: 1,
    offsetX: 0,
    offsetY: 0,
    tiltRad: 0,
    shadowScaleX: 1,
    quirkActive: false,
    quirkProgress: 0,
    quirkKind: 'none',
  };

  if (options?.dead || options?.frozen) {
    return base;
  }

  const phase = seed * 1.73;

  // 1. JOB CHARACTERS & JOB-BASED ALLIES
  // Feet stay strictly planted on the ground; real pixel-art frames handle breathing, blinking & stepping!
  const jobId = extractJobId(spriteKey);
  if ((category === 'job' || (category === 'ally' && jobId)) && jobId) {
    const sway = Math.sin(time * 1.4 + phase * 0.7);
    let scaleX = 1;
    let scaleY = 1;
    let tiltRad = sway * 0.012;
    let offsetX = 0;
    const offsetY = 0; // Grounded — never float/hover off the ground!

    // Periodic unique job idle flourish every ~5.2s (lasts 1.25s)
    const cycleLen = 5.2 + (seed % 5) * 0.4;
    const quirkDur = 1.25;
    const cycleT = (time + seed * 1.1) % cycleLen;
    const quirkActive = cycleT < quirkDur;
    const qp = quirkActive ? clamp01(cycleT / quirkDur) : 0;

    if (quirkActive) {
      const bell = Math.sin(qp * Math.PI);
      switch (jobId) {
        case 'knight': {
          tiltRad = -bell * 0.025;
          break;
        }
        case 'berserker': {
          tiltRad = Math.sin(qp * Math.PI * 2) * 0.045;
          break;
        }
        case 'ranger': {
          tiltRad = bell * 0.04;
          offsetX = bell * 0.015;
          break;
        }
        case 'rogue': {
          tiltRad = Math.sin(qp * Math.PI * 3) * 0.05;
          offsetX = Math.sin(qp * Math.PI * 2) * 0.025;
          break;
        }
        case 'mage': {
          tiltRad = Math.sin(qp * Math.PI * 2) * 0.02;
          break;
        }
        case 'cleric': {
          tiltRad = bell * 0.03;
          break;
        }
        case 'alchemist': {
          tiltRad = Math.sin(qp * Math.PI * 6) * bell * 0.045;
          break;
        }
        case 'necromancer': {
          tiltRad = -bell * 0.03;
          break;
        }
        case 'blacksmith': {
          tiltRad = Math.sin(qp * Math.PI * 2) * 0.04;
          break;
        }
        case 'bard': {
          tiltRad = Math.sin(qp * Math.PI * 3) * 0.05;
          break;
        }
        case 'ronin': {
          const snap = qp > 0.55 && qp < 0.78 ? Math.sin(((qp - 0.55) / 0.23) * Math.PI) : 0;
          tiltRad = bell * 0.03 - snap * 0.065;
          offsetX = snap * 0.025;
          break;
        }
      }
    }

    return {
      scaleX,
      scaleY,
      offsetX,
      offsetY,
      tiltRad,
      shadowScaleX: 1,
      quirkActive,
      quirkProgress: qp,
      quirkKind: jobId,
    };
  }

  // 2. MONSTERS (Distinct per creature archetype)
  if (category === 'monster') {
    const arch = getMonsterArchetype(spriteKey);
    const cycleLen = (options?.isBoss ? 3.8 : 4.4) + (seed % 7) * 0.3;
    const quirkDur = 1.25;
    const cycleT = (time + seed * 1.47) % cycleLen;
    const quirkActive = cycleT < quirkDur;
    const qp = quirkActive ? clamp01(cycleT / quirkDur) : 0;
    const bell = Math.sin(qp * Math.PI);

    if (arch === 'slime') {
      const wobble = Math.sin(time * 4.4 + phase);
      let scaleX = 1 + wobble * 0.095;
      let scaleY = 1 - wobble * 0.085;
      let offsetY = 0;
      if (quirkActive) {
        // Gelatinous hop!
        const hop = Math.sin(qp * Math.PI);
        offsetY = -hop * 0.2;
        scaleY = 1 + hop * 0.18 - (1 - hop) * 0.08;
        scaleX = 1 - hop * 0.14 + (1 - hop) * 0.08;
      }
      return {
        scaleX,
        scaleY,
        offsetX: Math.sin(time * 2.2 + phase) * 0.02,
        offsetY,
        tiltRad: Math.sin(time * 2.2 + phase) * 0.035,
        shadowScaleX: scaleX * (1 + offsetY * 0.7),
        quirkActive,
        quirkProgress: qp,
        quirkKind: 'slime',
      };
    }

    if (arch === 'undead_float') {
      // Liches & Bog Hags smoothly hover with eerie rhythmic drift
      const hover = Math.sin(time * 2.6 + phase);
      const offsetY = -0.08 + hover * 0.055 - (quirkActive ? bell * 0.06 : 0);
      return {
        scaleX: 1 - hover * 0.02,
        scaleY: 1 + hover * 0.03,
        offsetX: Math.cos(time * 1.7 + phase) * 0.035,
        offsetY,
        tiltRad: Math.sin(time * 1.9 + phase) * 0.05,
        shadowScaleX: 0.88 - hover * 0.06,
        quirkActive,
        quirkProgress: qp,
        quirkKind: 'undead_float',
      };
    }

    if (arch === 'beast') {
      // Wolves & Spiders: fast predatory pant + sudden low crouch feint
      const pant = Math.sin(time * 5.2 + phase);
      let scaleX = 1 + pant * 0.035;
      let scaleY = 1 - pant * 0.04;
      let offsetX = 0;
      let tiltRad = Math.sin(time * 2.1 + phase) * 0.025;
      if (quirkActive) {
        // Snarling crouch-lunge twitch
        const lunge = qp > 0.35 && qp < 0.7 ? Math.sin(((qp - 0.35) / 0.35) * Math.PI) : 0;
        scaleY -= bell * 0.09;
        scaleX += bell * 0.08;
        offsetX = -lunge * 0.08;
        tiltRad = -lunge * 0.11;
      }
      return {
        scaleX,
        scaleY,
        offsetX,
        offsetY: 0,
        tiltRad,
        shadowScaleX: scaleX,
        quirkActive,
        quirkProgress: qp,
        quirkKind: 'beast',
      };
    }

    if (arch === 'golem') {
      // Heavy grounded stone breathing + periodic rumble stomp
      const breath = Math.sin(time * 1.9 + phase);
      const tremble = quirkActive ? Math.sin(qp * Math.PI * 14) * bell * 0.035 : 0;
      return {
        scaleX: 1 - breath * 0.025 + (quirkActive ? bell * 0.04 : 0),
        scaleY: 1 + breath * 0.03 - (quirkActive ? bell * 0.04 : 0),
        offsetX: tremble,
        offsetY: 0,
        tiltRad: Math.sin(time * 1.1 + phase) * 0.018,
        shadowScaleX: 1.03,
        quirkActive,
        quirkProgress: qp,
        quirkKind: 'golem',
      };
    }

    if (arch === 'dragon') {
      // Deep menacing heave + periodic ember roar puff
      const breath = Math.sin(time * 2.5 + phase);
      return {
        scaleX: 1 - breath * 0.035 + (quirkActive ? bell * 0.05 : 0),
        scaleY: 1 + breath * 0.045 + (quirkActive ? bell * 0.07 : 0),
        offsetX: 0,
        offsetY: quirkActive ? -bell * 0.05 : 0,
        tiltRad: Math.sin(time * 1.4 + phase) * 0.03 + (quirkActive ? -bell * 0.07 : 0),
        shadowScaleX: 1.05,
        quirkActive,
        quirkProgress: qp,
        quirkKind: 'dragon',
      };
    }

    if (arch === 'undead_walk') {
      // Skeletons, Ghouls, Cursed Knights: eerie rattle shiver quirk
      const breath = Math.sin(time * 2.7 + phase);
      const rattle = quirkActive ? Math.sin(qp * Math.PI * 12) * bell : 0;
      return {
        scaleX: 1 - breath * 0.025,
        scaleY: 1 + breath * 0.032,
        offsetX: rattle * 0.03,
        offsetY: 0,
        tiltRad: Math.sin(time * 1.5 + phase) * 0.035 + rattle * 0.06,
        shadowScaleX: 1,
        quirkActive,
        quirkProgress: qp,
        quirkKind: 'undead_walk',
      };
    }

    // Humanoid bandits / goblins: combat footwork sway + taunt hop
    const breath = Math.sin(time * 3.6 + phase);
    const hop = quirkActive ? Math.sin(qp * Math.PI * 2) * 0.04 : 0;
    return {
      scaleX: 1 - breath * 0.03,
      scaleY: 1 + breath * 0.038,
      offsetX: Math.sin(time * 1.9 + phase) * 0.025,
      offsetY: -Math.abs(hop),
      tiltRad: Math.sin(time * 2.1 + phase) * 0.04 + (quirkActive ? bell * 0.06 : 0),
      shadowScaleX: 1,
      quirkActive,
      quirkProgress: qp,
      quirkKind: 'humanoid',
    };
  }

  // 3. NPCs & NON-JOB ALLIES (Strictly grounded; pixel-art sprite frames handle breathing, blink & wave!)
  const sway = Math.sin(time * 1.2 + phase);
  return {
    scaleX: 1,
    scaleY: 1,
    offsetX: 0,
    offsetY: 0,
    tiltRad: sway * 0.01,
    shadowScaleX: 1,
    quirkActive: false,
    quirkProgress: 0,
    quirkKind: 'npc',
  };
}

/**
 * Selects the pixel-art sprite pose for an entity based on real movement cadence or idle rhythm.
 */
export function selectSpriteAnimPose(
  isMoving: boolean,
  walkCycle: number,
  time: number,
  seed: number,
  options?: { frozen?: boolean; dead?: boolean; greetingWave?: boolean }
): SpriteAnimPose {
  if (options?.dead || options?.frozen) return 'idle0';
  if (isMoving) {
    const idx = ((Math.floor(walkCycle * 4) % 4) + 4) % 4;
    if (idx === 0) return 'walk1';
    if (idx === 1) return 'walk2';
    if (idx === 2) return 'walk3';
    return 'walk4';
  }
  if (options?.greetingWave) {
    // Alternate friendly wave & upright stance so the NPC's arm visibly waves!
    return Math.floor(time * 3.4 + seed) % 2 === 0 ? 'idle_wave' : 'idle0';
  }
  // Natural periodic blink (~0.17s every ~3.4–4.8s)
  const blinkCycle = 3.4 + (Math.abs(seed) % 5) * 0.35;
  const blinkPhase = (time + Math.abs(seed) * 0.91) % blinkCycle;
  if (blinkPhase < 0.17) {
    return 'idle_blink';
  }
  // Grounded 2-beat pixel breathing (head/shoulders/weapon dip 1px down while boots stay planted)
  const breathCycle = 1.25 + (Math.abs(seed) % 3) * 0.15;
  const breathPhase = (time + Math.abs(seed) * 0.53) % breathCycle;
  return breathPhase < breathCycle * 0.48 ? 'idle1' : 'idle0';
}

/**
 * Draws crisp, lightweight pixel-art VFX around an entity during its unique idle quirk
 * (e.g. Paladin shield glint, Mage orbiting runes, Bard musical notes, Alchemist bubbles, Slime bubble pop).
 * Coordinates: (cx, bottomY) is the ground-center anchor of the sprite.
 */
export function drawIdleQuirkVfx(
  ctx: CanvasRenderingContext2D,
  transform: IdleTransform,
  cx: number,
  bottomY: number,
  drawW: number,
  drawH: number,
  facingSign: 1 | -1 = 1
) {
  if (!transform.quirkActive) return;
  const p = transform.quirkProgress;
  const bell = Math.sin(p * Math.PI);
  const kind = transform.quirkKind;

  ctx.save();

  switch (kind) {
    case 'knight': {
      // Sweeping golden oath glint & rising holy star
      const sweepY = bottomY - drawH * (0.2 + p * 0.65);
      ctx.strokeStyle = `rgba(254, 240, 138, ${bell * 0.9})`;
      ctx.lineWidth = Math.max(1.5, drawW * 0.05);
      ctx.beginPath();
      ctx.moveTo(cx - drawW * 0.28, sweepY + drawH * 0.08);
      ctx.lineTo(cx + drawW * 0.28, sweepY - drawH * 0.08);
      ctx.stroke();
      // 4-point gleam star on shield side
      const sx = cx + facingSign * drawW * 0.24;
      const sy = bottomY - drawH * 0.48;
      const r = drawW * 0.14 * bell;
      ctx.fillStyle = `rgba(255, 251, 235, ${bell})`;
      ctx.fillRect(sx - r, sy - 1, r * 2, 2);
      ctx.fillRect(sx - 1, sy - r, 2, r * 2);
      break;
    }

    case 'berserker': {
      // Rising crimson fury steam puffs + ground stomp dust
      for (let i = 0; i < 3; i++) {
        const localP = clamp01((p * 1.4 - i * 0.18));
        if (localP <= 0 || localP >= 1) continue;
        const a = Math.sin(localP * Math.PI) * 0.85;
        const px = cx + (i - 1) * drawW * 0.22 + Math.sin(localP * 6 + i) * 3;
        const py = bottomY - drawH * (0.55 + localP * 0.55);
        ctx.fillStyle = i === 1 ? `rgba(251, 146, 60, ${a})` : `rgba(239, 68, 68, ${a})`;
        const sz = Math.max(2, drawW * 0.08 * (1 - localP * 0.35));
        ctx.fillRect(px - sz / 2, py - sz / 2, sz, sz);
      }
      if (p > 0.38 && p < 0.78) {
        const dp = (p - 0.38) / 0.4;
        ctx.fillStyle = `rgba(214, 194, 162, ${(1 - dp) * 0.65})`;
        ctx.fillRect(cx - drawW * (0.2 + dp * 0.35), bottomY - 4 - dp * 5, 4, 3);
        ctx.fillRect(cx + drawW * (0.2 + dp * 0.35) - 4, bottomY - 4 - dp * 5, 4, 3);
      }
      break;
    }

    case 'ranger': {
      // Swirling wind leaves + keen eye sparkle
      for (let i = 0; i < 2; i++) {
        const ang = p * Math.PI * 2.4 + i * Math.PI;
        const lx = cx + Math.cos(ang) * drawW * 0.45;
        const ly = bottomY - drawH * (0.35 + p * 0.35) + Math.sin(ang) * drawH * 0.12;
        ctx.fillStyle = `rgba(163, 230, 53, ${bell * 0.9})`;
        ctx.fillRect(lx - 2, ly - 1.5, 4, 3);
      }
      const ex = cx + facingSign * drawW * 0.1;
      const ey = bottomY - drawH * 0.74;
      const r = drawW * 0.13 * bell;
      ctx.fillStyle = `rgba(217, 249, 157, ${bell})`;
      ctx.fillRect(ex - r, ey - 1, r * 2, 2);
      ctx.fillRect(ex - 1, ey - r, 2, r * 2);
      break;
    }

    case 'rogue': {
      // Sharp spinning steel dagger sparks & faint shadow streak
      ctx.strokeStyle = `rgba(244, 63, 94, ${bell * 0.75})`;
      ctx.lineWidth = Math.max(1.5, drawW * 0.04);
      const sx = cx + facingSign * drawW * 0.28;
      const sy = bottomY - drawH * 0.42;
      const r = drawW * 0.18;
      ctx.beginPath();
      ctx.arc(sx, sy, r, p * Math.PI * 4, p * Math.PI * 4 + Math.PI * 1.1);
      ctx.stroke();
      ctx.fillStyle = `rgba(255, 255, 255, ${bell})`;
      ctx.fillRect(sx + Math.cos(p * 14) * r - 1.5, sy + Math.sin(p * 14) * r - 1.5, 3, 3);
      break;
    }

    case 'mage': {
      // 2 Orbiting glowing arcane sparks/runes
      for (let i = 0; i < 2; i++) {
        const ang = p * Math.PI * 3.2 + i * Math.PI;
        const rx = cx + Math.cos(ang) * drawW * 0.48;
        const ry = bottomY - drawH * 0.52 + Math.sin(ang) * drawH * 0.14;
        ctx.fillStyle = i === 0 ? `rgba(129, 140, 248, ${bell * 0.95})` : `rgba(56, 189, 248, ${bell * 0.95})`;
        const sz = Math.max(3, drawW * 0.09);
        ctx.fillRect(rx - sz / 2, ry - sz / 2, sz, sz);
        ctx.fillStyle = `rgba(255, 255, 255, ${bell * 0.85})`;
        ctx.fillRect(rx - 1, ry - 1, 2, 2);
      }
      break;
    }

    case 'cleric': {
      // Radiant golden prayer halo & ascending motes
      ctx.strokeStyle = `rgba(253, 224, 71, ${bell * 0.85})`;
      ctx.lineWidth = Math.max(1.5, drawW * 0.04);
      ctx.beginPath();
      ctx.ellipse(cx, bottomY - drawH * 0.96, drawW * 0.24 * (0.7 + bell * 0.3), drawH * 0.06, 0, 0, Math.PI * 2);
      ctx.stroke();
      for (let i = 0; i < 3; i++) {
        const my = bottomY - drawH * (0.25 + ((p + i * 0.28) % 1) * 0.7);
        const mx = cx + (i - 1) * drawW * 0.22;
        ctx.fillStyle = `rgba(254, 249, 195, ${bell * 0.9})`;
        ctx.fillRect(mx - 1.5, my - 1.5, 3, 3);
      }
      break;
    }

    case 'alchemist': {
      // Rising bubbly emerald alchemy droplets
      for (let i = 0; i < 4; i++) {
        const lp = clamp01(p * 1.4 - i * 0.14);
        if (lp <= 0 || lp >= 1) continue;
        const bx = cx + facingSign * drawW * 0.18 + Math.sin(lp * 7 + i * 2) * drawW * 0.12;
        const by = bottomY - drawH * (0.48 + lp * 0.58);
        const br = Math.max(1.8, drawW * 0.055 * (1 - lp * 0.3));
        ctx.strokeStyle = `rgba(52, 211, 153, ${Math.sin(lp * Math.PI) * 0.95})`;
        ctx.fillStyle = `rgba(167, 243, 208, ${Math.sin(lp * Math.PI) * 0.45})`;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(bx, by, br, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      break;
    }

    case 'necromancer': {
      // Two eerie violet-teal soul wisps spiraling upward
      for (let i = 0; i < 2; i++) {
        const ang = p * Math.PI * 3 + i * Math.PI;
        const wx = cx + Math.cos(ang) * drawW * 0.42;
        const wy = bottomY - drawH * (0.22 + p * 0.68) + Math.sin(ang) * 4;
        const sz = Math.max(3, drawW * 0.095);
        ctx.fillStyle = i === 0 ? `rgba(167, 139, 250, ${bell * 0.9})` : `rgba(45, 212, 191, ${bell * 0.85})`;
        ctx.beginPath();
        ctx.arc(wx, wy, sz * 0.55, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }

    case 'blacksmith': {
      // Forging ember sparks popping from hammer
      if (p > 0.35) {
        const sp = (p - 0.35) / 0.65;
        const ox = cx + facingSign * drawW * 0.25;
        const oy = bottomY - drawH * 0.38;
        for (let i = 0; i < 5; i++) {
          const ang = -Math.PI * 0.85 + (i / 4) * Math.PI * 0.7;
          const dist = sp * drawW * 0.55;
          const sx = ox + Math.cos(ang) * dist;
          const sy = oy + Math.sin(ang) * dist + sp * sp * drawH * 0.25;
          ctx.fillStyle = i % 2 === 0 ? `rgba(251, 146, 60, ${1 - sp})` : `rgba(254, 240, 138, ${1 - sp})`;
          ctx.fillRect(sx - 1.5, sy - 1.5, 3, 3);
        }
      }
      break;
    }

    case 'bard': {
      // Floating crisp musical notes (♪, ♫) drifting upward
      ctx.font = `bold ${Math.max(10, Math.round(drawW * 0.28))}px sans-serif`;
      ctx.textAlign = 'center';
      const notes = ['♪', '♫', '♪'];
      for (let i = 0; i < 3; i++) {
        const lp = clamp01(p * 1.45 - i * 0.2);
        if (lp <= 0 || lp >= 1) continue;
        const nx = cx + (i - 1) * drawW * 0.26 + Math.sin(lp * 5 + i) * 4;
        const ny = bottomY - drawH * (0.68 + lp * 0.52);
        ctx.fillStyle = i === 1 ? `rgba(253, 224, 71, ${Math.sin(lp * Math.PI)})` : `rgba(244, 114, 182, ${Math.sin(lp * Math.PI)})`;
        ctx.fillText(notes[i], nx, ny);
      }
      break;
    }

    case 'ronin': {
      // Drifting crimson sakura petals + sharp horizontal iaido blade flash
      for (let i = 0; i < 3; i++) {
        const lp = clamp01(p * 1.45 - i * 0.16);
        if (lp <= 0 || lp >= 1) continue;
        const px = cx - facingSign * drawW * 0.3 + lp * facingSign * drawW * 0.72 + Math.sin(lp * 7 + i) * 3;
        const py = bottomY - drawH * (0.78 - lp * 0.45) + Math.cos(lp * 5 + i) * 2;
        ctx.fillStyle = i === 1 ? `rgba(253, 164, 175, ${Math.sin(lp * Math.PI)})` : `rgba(244, 63, 94, ${Math.sin(lp * Math.PI)})`;
        ctx.fillRect(px - 2, py - 1.5, 4, 3);
      }
      if (p > 0.5 && p < 0.84) {
        const gp = Math.sin(((p - 0.5) / 0.34) * Math.PI);
        const gx = cx + facingSign * drawW * 0.24;
        const gy = bottomY - drawH * 0.44;
        ctx.strokeStyle = `rgba(255, 255, 255, ${gp * 0.95})`;
        ctx.lineWidth = Math.max(1.5, drawW * 0.045);
        ctx.beginPath();
        ctx.moveTo(gx - drawW * 0.24, gy + 2);
        ctx.lineTo(gx + drawW * 0.24, gy - 2);
        ctx.stroke();
      }
      break;
    }

    case 'slime': {
      // Little translucent slime droplet popping overhead during hop
      const bx = cx + drawW * 0.14;
      const by = bottomY - drawH * (0.72 + p * 0.32);
      ctx.strokeStyle = `rgba(190, 242, 100, ${bell * 0.9})`;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(bx, by, Math.max(2, drawW * 0.065), 0, Math.PI * 2);
      ctx.stroke();
      break;
    }

    case 'dragon': {
      // Fiery nostril ember breath puff
      for (let i = 0; i < 4; i++) {
        const lp = clamp01(p * 1.35 - i * 0.12);
        if (lp <= 0 || lp >= 1) continue;
        const fx = cx + facingSign * drawW * (0.25 + lp * 0.38);
        const fy = bottomY - drawH * (0.58 + lp * 0.25) + (i - 1.5) * 3;
        ctx.fillStyle = i % 2 === 0 ? `rgba(249, 115, 22, ${Math.sin(lp * Math.PI)})` : `rgba(253, 224, 71, ${Math.sin(lp * Math.PI)})`;
        ctx.fillRect(fx - 2, fy - 2, 4, 4);
      }
      break;
    }

    case 'undead_float':
    case 'undead_walk': {
      // Eerie rising ghostly mote
      const wx = cx + Math.sin(p * 7) * drawW * 0.25;
      const wy = bottomY - drawH * (0.3 + p * 0.65);
      ctx.fillStyle = `rgba(167, 139, 250, ${bell * 0.8})`;
      ctx.fillRect(wx - 2, wy - 2, 4, 4);
      break;
    }

    case 'golem': {
      // Pebble dust shaken loose at base
      ctx.fillStyle = `rgba(168, 162, 158, ${bell * 0.75})`;
      ctx.fillRect(cx - drawW * (0.28 + p * 0.18), bottomY - 4 - p * 4, 3, 3);
      ctx.fillRect(cx + drawW * (0.24 + p * 0.18), bottomY - 3 - p * 5, 3, 3);
      break;
    }

    case 'beast': {
      // Keen fang/eye predator glint
      const ex = cx + facingSign * drawW * 0.22;
      const ey = bottomY - drawH * 0.56;
      const r = drawW * 0.12 * bell;
      ctx.fillStyle = `rgba(254, 240, 138, ${bell})`;
      ctx.fillRect(ex - r, ey - 1, r * 2, 2);
      ctx.fillRect(ex - 1, ey - r, 2, r * 2);
      break;
    }
  }

  ctx.restore();
}
