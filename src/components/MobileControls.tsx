import React, { useEffect, useRef, useState } from 'react';
import { PlayerState, SkillDef, WorldState } from '../types/game';
import { ITEM_TEMPLATES } from '../data/items';
import { calcDashRegenSec, isOreNodeKind, JOB_MAX_DASH_CHARGES } from '../data/balanceConfig';
import {
  countItem,
  EquippedActionSlot,
  getAllActiveJobSkills,
  getDerivedStats,
  getEffectiveSkill,
  getEquippedActionSlots,
  getSkillLevel,
  isResourceReady,
} from '../engine/gameLogic';
import { getSubWeaponActiveSkillInfo } from '../engine/realtimeEngine';
import { getSpriteDataUrl } from '../engine/sprites';
import { audio } from '../engine/audio';
import { requestMobileLandscapeFullscreen } from '../hooks/useMobileLandscape';
import {
  ChevronRight,
  ChevronsUpDown,
  FlaskConical,
  Hand,
  Maximize2,
  Pickaxe,
  RotateCw,
  Shield,
  Sprout,
  Swords,
  Wind,
  X,
} from 'lucide-react';

interface MobileControlsProps {
  player: PlayerState;
  world: WorldState;
  onMoveVector: (dx: number, dy: number) => void;
  onBasicAttack: () => void;
  onSubWeaponSkill: () => void;
  onDash: () => void;
  onSelectSkill: (skill: SkillDef) => void;
  onUseQuickSlot: (templateId: string) => void;
  onInteract: () => void;
}

// 4-chamber circular revolver arc around the 74px ATK button, with 3 swipe-scrollable sets (12 total slots)
const REVOLVER_SLOTS_PER_PAGE = 4;
const REVOLVER_TOTAL_PAGES = 3;
const REVOLVER_TOTAL_SLOTS = REVOLVER_SLOTS_PER_PAGE * REVOLVER_TOTAL_PAGES; // 12 slots across 3 scrolls
const ATK_CENTER_X = 39; // px from right edge of combat stage
const ATK_CENTER_Y = 39; // px from bottom edge of combat stage
const REVOLVER_RADIUS = 94; // px from ATK center to each skill chamber center
const REVOLVER_ANGLES_DEG = [2, 32, 62, 92]; // sweeps smoothly from left of ATK up to above ATK
const SKILL_BTN_SIZE = 44;

interface RevolverGestureState {
  pointerId: number;
  startX: number;
  startY: number;
  anchorX: number;
  anchorY: number;
  didDrag: boolean;
  hasSwitched: boolean;
  tappedEntry: EquippedActionSlot | null;
}

export const MobileControls: React.FC<MobileControlsProps> = ({
  player,
  world,
  onMoveVector,
  onBasicAttack,
  onSubWeaponSkill,
  onDash,
  onSelectSkill,
  onUseQuickSlot,
  onInteract,
}) => {
  const region = world.regions[player.regionId];
  const derived = getDerivedStats(player);

  // Build up to 12 revolver action slots (3 scrolls x 4 skills):
  // 1) All equipped action slots first, 2) Additional learned active job skills for pages 2-3
  const equippedSlots = getEquippedActionSlots(player);
  const revolverAllSlots: EquippedActionSlot[] = [...equippedSlots];
  const includedSkillIds = new Set(
    equippedSlots.filter((s) => s.kind === 'skill').map((s) => s.skill.id)
  );
  for (const sk of getAllActiveJobSkills(player)) {
    if (revolverAllSlots.length >= REVOLVER_TOTAL_SLOTS) break;
    if ((player.skillLevels?.[sk.id] || 0) > 0 && !includedSkillIds.has(sk.id)) {
      revolverAllSlots.push({ kind: 'skill', skill: sk });
      includedSkillIds.add(sk.id);
    }
  }

  // Revolver cylinder state — 3 scroll pages (0, 1, 2) switched via vertical/arc swipe gesture
  const [revolverPage, setRevolverPage] = useState(0);
  const [dragAngleDeg, setDragAngleDeg] = useState(0);
  const [snapOffsetDeg, setSnapOffsetDeg] = useState(0);
  const [isSwipingRevolver, setIsSwipingRevolver] = useState(false);
  const [revolverFlash, setRevolverFlash] = useState(false);
  const revolverGestureRef = useRef<RevolverGestureState | null>(null);
  const revolverSnapRafRef = useRef<number | null>(null);
  const revolverFlashTimerRef = useRef<number | null>(null);
  const lastWheelTsRef = useRef<number>(0);

  const pageStartIndex = revolverPage * REVOLVER_SLOTS_PER_PAGE;
  const revolverChambers = Array.from({ length: REVOLVER_SLOTS_PER_PAGE }, (_, chamberIdx) => {
    const absoluteIndex = pageStartIndex + chamberIdx;
    return {
      chamberIdx,
      slotNumber: absoluteIndex + 1,
      slot: revolverAllSlots[absoluteIndex] ?? null,
    };
  });

  const triggerRevolverScroll = (direction: 1 | -1) => {
    audio.uiClick();
    setRevolverPage((prev) => (prev + direction + REVOLVER_TOTAL_PAGES) % REVOLVER_TOTAL_PAGES);
    setRevolverFlash(true);

    // Directional entrance glide: swiping TOP -> BOTTOM (direction 1) brings new 4 skills gliding downward from the top;
    // swiping BOTTOM -> TOP (direction -1) brings previous 4 skills gliding upward from the bottom.
    setSnapOffsetDeg(direction === 1 ? 18 : -18);
    if (revolverSnapRafRef.current !== null) {
      window.cancelAnimationFrame(revolverSnapRafRef.current);
    }
    revolverSnapRafRef.current = window.requestAnimationFrame(() => {
      revolverSnapRafRef.current = window.requestAnimationFrame(() => {
        setSnapOffsetDeg(0);
        revolverSnapRafRef.current = null;
      });
    });

    if (revolverFlashTimerRef.current !== null) {
      window.clearTimeout(revolverFlashTimerRef.current);
    }
    revolverFlashTimerRef.current = window.setTimeout(() => {
      setRevolverFlash(false);
      revolverFlashTimerRef.current = null;
    }, 220);
  };

  const activateRevolverSlot = (slot: EquippedActionSlot) => {
    if (slot.kind === 'throwable') {
      const qty = countItem(player, slot.templateId);
      const cd = player.throwableCd || 0;
      if (qty > 0 && cd <= 0.05) {
        onUseQuickSlot(slot.templateId);
      }
      return;
    }
    const sk = slot.skill;
    const skLv = Math.max(1, getSkillLevel(player, sk.id));
    const eff = getEffectiveSkill(sk, skLv, player);
    const cd = player.cooldowns[sk.id] || 0;
    const canAfford = player.mp >= eff.mpCost && player.stamina >= eff.staminaCost;
    if (cd <= 0.05 && canAfford) {
      onSelectSkill(sk);
    }
  };

  const handleRevolverPointerDown = (
    e: React.PointerEvent<Element>,
    tappedEntry: EquippedActionSlot | null
  ) => {
    e.preventDefault();
    e.stopPropagation();
    if (revolverGestureRef.current !== null) return;
    revolverGestureRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      anchorX: e.clientX,
      anchorY: e.clientY,
      didDrag: false,
      hasSwitched: false,
      tappedEntry,
    };
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore
    }
  };

  const handleRevolverPointerMove = (e: React.PointerEvent<Element>) => {
    const g = revolverGestureRef.current;
    if (!g || g.pointerId !== e.pointerId) return;
    e.preventDefault();

    const totalDist = Math.hypot(e.clientX - g.startX, e.clientY - g.startY);
    if (!g.didDrag && totalDist >= 12) {
      g.didDrag = true;
      setIsSwipingRevolver(true);
    }

    if (!g.didDrag) return;

    // Strictly ONE page switch per swipe gesture so a normal 70-100px swipe never double-triggers past 2/3 to 3/3!
    if (g.hasSwitched) return;

    // Swiping TOP -> BOTTOM (dy > 0) advances 1/3 -> 2/3 -> 3/3;
    // Swiping BOTTOM -> TOP (dy < 0) reverses 3/3 -> 2/3 -> 1/3.
    const dx = e.clientX - g.anchorX;
    const dy = e.clientY - g.anchorY;
    const scrollMetric = Math.abs(dy) >= Math.abs(dx) * 0.6 ? dy : dy - dx * 0.4;

    // Smooth visual arc rotation while dragging (downward swipe decreases polar angle -> rolls top-to-bottom)
    const clampedPreview = Math.max(-20, Math.min(20, -scrollMetric * 0.55));
    setDragAngleDeg(clampedPreview);

    // Single-step click threshold: triggers exactly once per swipe gesture
    if (Math.abs(scrollMetric) >= 28) {
      const dir: 1 | -1 = scrollMetric > 0 ? 1 : -1;
      g.hasSwitched = true;
      setDragAngleDeg(0);
      setIsSwipingRevolver(false);
      triggerRevolverScroll(dir);
    }
  };

  const finishRevolverGesture = (e: React.PointerEvent<Element>, cancelled: boolean) => {
    const g = revolverGestureRef.current;
    if (!g || g.pointerId !== e.pointerId) return;
    revolverGestureRef.current = null;
    setIsSwipingRevolver(false);
    setDragAngleDeg(0);

    if (cancelled) return;

    if (g.didDrag) {
      // Allow quick shorter flicks (>= 16px) on release if threshold wasn't crossed yet
      if (!g.hasSwitched) {
        const dx = e.clientX - g.anchorX;
        const dy = e.clientY - g.anchorY;
        const scrollMetric = Math.abs(dy) >= Math.abs(dx) * 0.6 ? dy : dy - dx * 0.4;
        if (Math.abs(scrollMetric) >= 16) {
          triggerRevolverScroll(scrollMetric > 0 ? 1 : -1);
        }
      }
      return;
    }

    // Clean tap with no drag -> cast the tapped skill
    if (g.tappedEntry) {
      activateRevolverSlot(g.tappedEntry);
    }
  };

  const handleRevolverWheel = (e: React.WheelEvent<Element>) => {
    const now = Date.now();
    if (now - lastWheelTsRef.current < 260) return;
    if (Math.abs(e.deltaY) < 4) return;
    lastWheelTsRef.current = now;
    // Scroll DOWN (deltaY > 0) advances 1/3 -> 2/3 -> 3/3; Scroll UP (deltaY < 0) reverses
    triggerRevolverScroll(e.deltaY > 0 ? 1 : -1);
  };

  const subInfo = getSubWeaponActiveSkillInfo(player);
  const offhandTpl = player.equipment.subWeapon
    ? ITEM_TEMPLATES[player.equipment.subWeapon.templateId]
    : null;
  const subCd = player.subWeaponCd || 0;
  const onSubCd = subCd > 0.05;

  const maxDashCharges = JOB_MAX_DASH_CHARGES[player.activeJob] || 2;
  const curDashCharges = player.dashCharges ?? maxDashCharges;
  const dashRegenSec = calcDashRegenSec(derived.speed);
  const dashRegenRem =
    curDashCharges < maxDashCharges
      ? Math.max(0.1, dashRegenSec - (player.dashRegenAccum || 0))
      : 0;

  // Context-aware Interact detection — only pops up prominently when near an NPC, chest, or node
  const isOneTileAway = (x: number, y: number) => Math.hypot(x - player.x, y - player.y) <= 1.85;
  const nearbyNpc = region.npcs.find((n) => isOneTileAway(n.x, n.y));
  const nearbyChest = !nearbyNpc
    ? region.chests.find((c) => !c.opened && isOneTileAway(c.x, c.y))
    : undefined;
  const nearbyRes =
    !nearbyNpc && !nearbyChest
      ? region.resources.find((r) => isResourceReady(r) && isOneTileAway(r.x, r.y))
      : undefined;
  const nearbyResIsOre = nearbyRes ? isOreNodeKind(nearbyRes.kind) : false;
  const hasNearbyInteract = Boolean(nearbyNpc || nearbyChest || nearbyRes);
  const interactLabel = nearbyNpc
    ? 'Talk'
    : nearbyChest
      ? 'Open'
      : nearbyRes
        ? nearbyResIsOre
          ? 'Mine'
          : 'Pick'
        : 'Act';

  // Collapsible Quick Consumables tray (shows primary slot 1-tap + toggle for all 4 slots)
  const [potionsOpen, setPotionsOpen] = useState(false);

  // Pick the first usable quick slot as the primary 1-tap quick potion button
  const primaryQuickId =
    player.quickSlots.find((id) => id && countItem(player, id) > 0) || player.quickSlots[0] || null;
  const primaryQuickTpl = primaryQuickId ? ITEM_TEMPLATES[primaryQuickId] : null;
  const primaryQuickQty = primaryQuickId ? countItem(player, primaryQuickId) : 0;

  // Virtual Analog Thumbstick (pointer-captured multi-touch)
  const joyBaseRef = useRef<HTMLDivElement | null>(null);
  const joyPointerIdRef = useRef<number | null>(null);
  const [knobOffset, setKnobOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [joyActive, setJoyActive] = useState(false);

  // Hold-to-attack timer on primary ATK button
  const atkHoldTimerRef = useRef<number | null>(null);
  const atkCallbackRef = useRef(onBasicAttack);
  atkCallbackRef.current = onBasicAttack;

  useEffect(() => {
    return () => {
      onMoveVector(0, 0);
      if (atkHoldTimerRef.current !== null) {
        window.clearInterval(atkHoldTimerRef.current);
        atkHoldTimerRef.current = null;
      }
      if (revolverSnapRafRef.current !== null) {
        window.cancelAnimationFrame(revolverSnapRafRef.current);
        revolverSnapRafRef.current = null;
      }
      if (revolverFlashTimerRef.current !== null) {
        window.clearTimeout(revolverFlashTimerRef.current);
        revolverFlashTimerRef.current = null;
      }
    };
  }, [onMoveVector]);

  const updateJoystickFromClientPoint = (clientX: number, clientY: number) => {
    const el = joyBaseRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxR = rect.width * 0.37;
    const dx = clientX - cx;
    const dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist < 4) {
      setKnobOffset({ x: 0, y: 0 });
      onMoveVector(0, 0);
      return;
    }
    const clamped = Math.min(dist, maxR);
    const nx = dx / dist;
    const ny = dy / dist;
    setKnobOffset({ x: nx * clamped, y: ny * clamped });

    const mag = clamped / maxR;
    if (mag < 0.13) {
      onMoveVector(0, 0);
    } else {
      onMoveVector(nx * mag, ny * mag);
    }
  };

  const resetJoystick = () => {
    joyPointerIdRef.current = null;
    setJoyActive(false);
    setKnobOffset({ x: 0, y: 0 });
    onMoveVector(0, 0);
  };

  const stopAtkHold = () => {
    if (atkHoldTimerRef.current !== null) {
      window.clearInterval(atkHoldTimerRef.current);
      atkHoldTimerRef.current = null;
    }
  };

  const startAtkHold = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.stopPropagation();
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore
    }
    atkCallbackRef.current();
    stopAtkHold();
    atkHoldTimerRef.current = window.setInterval(() => {
      atkCallbackRef.current();
    }, 190);
  };

  // Precompute subtle SVG revolver arc geometry inside a 176x176 stage
  const stageSize = 176;
  const svgAtkCx = stageSize - ATK_CENTER_X;
  const svgAtkCy = stageSize - ATK_CENTER_Y;
  const polarToSvg = (radius: number, deg: number) => {
    const rad = (deg * Math.PI) / 180;
    return {
      x: svgAtkCx - radius * Math.cos(rad),
      y: svgAtkCy - radius * Math.sin(rad),
    };
  };

  const trackStart = polarToSvg(REVOLVER_RADIUS, REVOLVER_ANGLES_DEG[0] - 4);
  const trackEnd = polarToSvg(REVOLVER_RADIUS, REVOLVER_ANGLES_DEG[3] + 4);

  // Outer-edge 3-scroll visual indicator (top -> bottom = Scroll 1 -> 2 -> 3)
  const indicatorRadius = REVOLVER_RADIUS + 31;
  const indicatorSegments: [number, number][] = [
    [60, 75], // Scroll 1 (top arc segment)
    [41, 56], // Scroll 2 (middle arc segment)
    [22, 37], // Scroll 3 (bottom arc segment)
  ];

  // Visual swipe badge right outside the 3 segments (pure visual/drag hint, NOT a click button)
  const hintRad = (48.5 * Math.PI) / 180;
  const hintRadius = REVOLVER_RADIUS + 46;
  const hintRight = ATK_CENTER_X + hintRadius * Math.cos(hintRad) - 14;
  const hintBottom = ATK_CENTER_Y + hintRadius * Math.sin(hintRad) - 14;

  const visualAngleOffset = dragAngleDeg + snapOffsetDeg;

  return (
    <div className="fixed inset-0 z-10 pointer-events-none select-none">
      {/* === BOTTOM-LEFT: Enlarged Mobile-Legends-Style 360° Joystick + Side-Tucked Quick Potion === */}
      <div
        className="fixed flex items-end gap-2.5 pointer-events-none"
        style={{
          left: 'max(14px, env(safe-area-inset-left))',
          bottom: 'max(12px, env(safe-area-inset-bottom))',
        }}
      >
        {/* Enlarged 114px Translucent Analog Thumbstick */}
        <div
          ref={joyBaseRef}
          onPointerDown={(e) => {
            e.preventDefault();
            e.stopPropagation();
            if (joyPointerIdRef.current !== null) return;
            joyPointerIdRef.current = e.pointerId;
            setJoyActive(true);
            try {
              e.currentTarget.setPointerCapture(e.pointerId);
            } catch {
              // ignore
            }
            updateJoystickFromClientPoint(e.clientX, e.clientY);
          }}
          onPointerMove={(e) => {
            if (joyPointerIdRef.current !== e.pointerId) return;
            e.preventDefault();
            updateJoystickFromClientPoint(e.clientX, e.clientY);
          }}
          onPointerUp={(e) => {
            if (joyPointerIdRef.current !== e.pointerId) return;
            resetJoystick();
          }}
          onPointerCancel={(e) => {
            if (joyPointerIdRef.current !== e.pointerId) return;
            resetJoystick();
          }}
          className={`pointer-events-auto touch-game-surface relative w-[114px] h-[114px] rounded-full border-2 flex items-center justify-center transition-opacity transition-colors ${
            joyActive
              ? 'bg-[#1a140d]/72 border-amber-400/85 opacity-100 shadow-[0_0_22px_rgba(245,158,11,0.24)]'
              : 'bg-[#120e0b]/42 border-[#755b3c]/55 opacity-78'
          }`}
        >
          {/* Subtle inner compass ring & cardinal ticks */}
          <div className="pointer-events-none absolute inset-3.5 rounded-full border border-[#7c6140]/30" />
          <div className="pointer-events-none absolute top-1.5 left-1/2 -translate-x-1/2 w-1 h-1.5 rounded-full bg-[#b89768]/45" />
          <div className="pointer-events-none absolute bottom-1.5 left-1/2 -translate-x-1/2 w-1 h-1.5 rounded-full bg-[#b89768]/45" />
          <div className="pointer-events-none absolute left-1.5 top-1/2 -translate-y-1/2 w-1.5 h-1 rounded-full bg-[#b89768]/45" />
          <div className="pointer-events-none absolute right-1.5 top-1/2 -translate-y-1/2 w-1.5 h-1 rounded-full bg-[#b89768]/45" />

          {/* Sculpted 46px Thumb Knob */}
          <div
            className={`pointer-events-none w-[46px] h-[46px] rounded-full border-2 shadow-lg transition-colors flex items-center justify-center ${
              joyActive
                ? 'bg-gradient-to-b from-[#e3ad53] to-[#8c5d1f] border-[#fef3d6]'
                : 'bg-gradient-to-b from-[#4c3a27]/90 to-[#261c13]/90 border-[#96764f]/80'
            }`}
            style={{
              transform: `translate3d(${knobOffset.x}px, ${knobOffset.y}px, 0)`,
            }}
          >
            <div className="w-4 h-4 rounded-full border border-[#fef3d6]/25 bg-black/15" />
          </div>
        </div>

        {/* Compact Quick-Consumable Dock beside Joystick (1-Tap Primary + Expandable 4-Slot Tray) */}
        <div className="pointer-events-auto flex items-center gap-1.5 mb-1.5">
          {!potionsOpen ? (
            <div className="flex items-center gap-1">
              <button
                type="button"
                disabled={!primaryQuickTpl || primaryQuickQty <= 0}
                onPointerDown={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  if (primaryQuickId && primaryQuickQty > 0) onUseQuickSlot(primaryQuickId);
                }}
                className={`relative w-10 h-10 rounded-full border flex items-center justify-center shadow-md active:scale-95 transition-transform ${
                  !primaryQuickTpl || primaryQuickQty <= 0
                    ? 'bg-[#120e0b]/55 border-[#382b1d]/60 opacity-45'
                    : 'bg-[#1b140e]/82 border-[#755a39] active:border-amber-400'
                }`}
              >
                {primaryQuickTpl ? (
                  <>
                    <img
                      src={getSpriteDataUrl(primaryQuickTpl.spriteKey)}
                      alt={primaryQuickTpl.name}
                      className="w-5 h-5 pixelated"
                    />
                    <span className="absolute -bottom-0.5 right-0.5 font-mono-num text-[9px] font-bold text-amber-200 leading-none drop-shadow">
                      {primaryQuickQty}
                    </span>
                  </>
                ) : (
                  <FlaskConical className="w-4 h-4 text-[#7c6a54]" />
                )}
              </button>
              <button
                type="button"
                onPointerDown={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  setPotionsOpen(true);
                }}
                aria-label="More Quick Items"
                className="w-7 h-7 rounded-full bg-[#120e0b]/70 border border-[#523f2a]/80 text-[#cbbba0] active:border-amber-400 flex items-center justify-center shadow"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-1 bg-[#120e0b]/88 backdrop-blur-xs border border-[#523f2a] rounded-full px-1.5 py-1 shadow-xl">
              {player.quickSlots.slice(0, 4).map((tplId, idx) => {
                const tpl = tplId ? ITEM_TEMPLATES[tplId] : null;
                const qty = tplId ? countItem(player, tplId) : 0;
                const disabled = !tpl || qty <= 0;
                return (
                  <button
                    key={idx}
                    type="button"
                    disabled={disabled}
                    onPointerDown={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      if (!disabled && tplId) {
                        onUseQuickSlot(tplId);
                        setPotionsOpen(false);
                      }
                    }}
                    className={`relative w-9 h-9 rounded-full border flex items-center justify-center active:scale-95 transition-transform ${
                      disabled
                        ? 'bg-[#100c09]/70 border-[#2b2218] opacity-40'
                        : 'bg-[#211811] border-[#6e5435] active:border-amber-400'
                    }`}
                  >
                    {tpl ? (
                      <>
                        <img
                          src={getSpriteDataUrl(tpl.spriteKey)}
                          alt={tpl.name}
                          className="w-5 h-5 pixelated"
                        />
                        <span className="absolute bottom-0 right-0.5 font-mono-num text-[8.5px] font-bold text-amber-200 leading-none drop-shadow">
                          {qty}
                        </span>
                      </>
                    ) : (
                      <span className="font-mono-num text-[9px] text-[#5e4f3d]">{idx + 1}</span>
                    )}
                  </button>
                );
              })}
              <button
                type="button"
                onPointerDown={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  setPotionsOpen(false);
                }}
                aria-label="Collapse Quick Items"
                className="w-7 h-7 rounded-full bg-[#241b13] text-[#c8b392] flex items-center justify-center"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>
      </div>

      {/* === CONTEXTUAL INTERACT PROMPT (Cleanly above the top of the Revolver Arc ONLY when near NPC/Chest/Node) === */}
      {hasNearbyInteract && (
        <div
          className="fixed pointer-events-auto"
          style={{
            right: 'max(14px, env(safe-area-inset-right))',
            bottom: 'max(176px, calc(env(safe-area-inset-bottom) + 168px))',
          }}
        >
          <button
            type="button"
            onPointerDown={(e) => {
              e.preventDefault();
              e.stopPropagation();
              onInteract();
            }}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#2f200e]/92 border border-amber-400 text-amber-100 shadow-[0_4px_18px_rgba(245,158,11,0.35)] active:scale-95 transition-transform"
          >
            {nearbyRes ? (
              nearbyResIsOre ? (
                <Pickaxe className="w-4 h-4 text-amber-300" />
              ) : (
                <Sprout className="w-4 h-4 text-emerald-300" />
              )
            ) : (
              <Hand className="w-4 h-4 text-amber-300" />
            )}
            <span className="text-xs font-bold tracking-wide">{interactLabel}</span>
          </button>
        </div>
      )}

      {/* === SEPARATED DEDICATED DOCK: Sub-Weapon + Dash (Outside Revolver Rotation, Mobile-Legends Battle-Spell Style) === */}
      <div
        className="fixed flex items-center gap-2 pointer-events-auto"
        style={{
          right: 'max(182px, calc(env(safe-area-inset-right) + 170px))',
          bottom: 'max(14px, env(safe-area-inset-bottom))',
        }}
      >
        {/* Dedicated Sub-Weapon Button (Fixed position, never rotates with skill wheel) */}
        {subInfo.available && (
          <button
            type="button"
            onPointerDown={(e) => {
              e.preventDefault();
              e.stopPropagation();
              if (!onSubCd) onSubWeaponSkill();
            }}
            aria-label="Sub-Weapon Skill"
            className={`relative w-[46px] h-[46px] rounded-full border-2 flex flex-col items-center justify-center shadow-lg overflow-hidden active:scale-95 transition-transform ${
              onSubCd
                ? 'bg-[#120e0b]/82 border-[#3d3023] opacity-75'
                : 'bg-[#132233]/88 border-sky-400/85 text-sky-200 shadow-[0_4px_14px_rgba(56,189,248,0.2)]'
            }`}
          >
            {offhandTpl ? (
              <img
                src={getSpriteDataUrl(offhandTpl.spriteKey)}
                alt={offhandTpl.name}
                className="w-5 h-5 pixelated"
              />
            ) : (
              <Shield className="w-4 h-4 text-sky-300" />
            )}
            <span className="font-mono-num text-[7px] font-bold tracking-wider text-sky-200/90 leading-none mt-0.5">
              SUB
            </span>
            {onSubCd && (
              <div className="absolute inset-0 bg-black/75 flex items-center justify-center font-mono-num text-[10px] font-bold text-sky-200">
                {subCd.toFixed(1)}
              </div>
            )}
          </button>
        )}

        {/* Dedicated Dash Button (Fixed position, never rotates with skill wheel) */}
        <button
          type="button"
          onPointerDown={(e) => {
            e.preventDefault();
            e.stopPropagation();
            onDash();
          }}
          aria-label="Dash"
          className={`relative w-[46px] h-[46px] rounded-full border-2 flex flex-col items-center justify-center shadow-lg active:scale-95 transition-transform ${
            curDashCharges > 0
              ? 'bg-[#102533]/88 border-cyan-400/85 text-cyan-200 shadow-[0_4px_14px_rgba(34,211,238,0.2)]'
              : 'bg-[#120e0b]/72 border-[#33271b] text-[#7a6955] opacity-70'
          }`}
        >
          <Wind className="w-4 h-4" />
          <span className="font-mono-num text-[8px] font-bold leading-none mt-0.5">
            {curDashCharges > 0 ? `${curDashCharges}/${maxDashCharges}` : `${dashRegenRem.toFixed(1)}s`}
          </span>
        </button>
      </div>

      {/* === BOTTOM-RIGHT: Swipe-Scrollable 4-Slot Revolver Wheel (3 Scrolls) + Enlarged 74px Forged ATK === */}
      <div
        className="fixed pointer-events-none"
        onWheel={handleRevolverWheel}
        style={{
          right: 'max(12px, env(safe-area-inset-right))',
          bottom: 'max(10px, env(safe-area-inset-bottom))',
          width: `${stageSize}px`,
          height: `${stageSize}px`,
        }}
      >
        {/* Curved Revolver Arc Track + Invisible Curved Swipe Hit-Band (Swipe up/down anywhere on the arc!) */}
        <svg
          width={stageSize}
          height={stageSize}
          viewBox={`0 0 ${stageSize} ${stageSize}`}
          className="pointer-events-none absolute inset-0 overflow-visible"
        >
          {/* Wide curved swipe-only touch surface along the revolver ring (does not touch ATK or map) */}
          <path
            d={`M ${trackStart.x.toFixed(1)} ${trackStart.y.toFixed(1)} A ${REVOLVER_RADIUS} ${REVOLVER_RADIUS} 0 0 1 ${trackEnd.x.toFixed(1)} ${trackEnd.y.toFixed(1)}`}
            fill="none"
            stroke="transparent"
            strokeWidth={56}
            strokeLinecap="round"
            style={{ pointerEvents: 'stroke', touchAction: 'none' }}
            onPointerDown={(e) => handleRevolverPointerDown(e, null)}
            onPointerMove={handleRevolverPointerMove}
            onPointerUp={(e) => finishRevolverGesture(e, false)}
            onPointerCancel={(e) => finishRevolverGesture(e, true)}
          />

          {/* Visible Decorative Revolver Rail */}
          <path
            d={`M ${trackStart.x.toFixed(1)} ${trackStart.y.toFixed(1)} A ${REVOLVER_RADIUS} ${REVOLVER_RADIUS} 0 0 1 ${trackEnd.x.toFixed(1)} ${trackEnd.y.toFixed(1)}`}
            fill="none"
            stroke={
              isSwipingRevolver || revolverFlash
                ? 'rgba(251, 191, 36, 0.85)'
                : 'rgba(212, 162, 76, 0.28)'
            }
            strokeWidth={isSwipingRevolver || revolverFlash ? 2.5 : 1.5}
            strokeDasharray="5 5"
            className="transition-all duration-150"
          />

          {/* Outer 3-Scroll Indicator Segments (Visual indicator for Scroll 1 / 2 / 3) */}
          {indicatorSegments.map(([segStartDeg, segEndDeg], idx) => {
            const p1 = polarToSvg(indicatorRadius, segStartDeg);
            const p2 = polarToSvg(indicatorRadius, segEndDeg);
            const isActive = revolverPage === idx;
            return (
              <path
                key={`scroll_seg_${idx}`}
                d={`M ${p1.x.toFixed(1)} ${p1.y.toFixed(1)} A ${indicatorRadius} ${indicatorRadius} 0 0 1 ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`}
                fill="none"
                stroke={isActive ? '#fbbf24' : 'rgba(184, 151, 104, 0.32)'}
                strokeWidth={isActive ? 3.5 : 2}
                strokeLinecap="round"
                className="transition-all duration-200"
              />
            );
          })}
        </svg>

        {/* Subtle Non-Button Scroll Indicator Badge (Shows current 1/3, 2/3, 3/3 + swipe-up/down cue; also swipeable!) */}
        <div
          onPointerDown={(e) => handleRevolverPointerDown(e, null)}
          onPointerMove={handleRevolverPointerMove}
          onPointerUp={(e) => finishRevolverGesture(e, false)}
          onPointerCancel={(e) => finishRevolverGesture(e, true)}
          style={{
            right: `${hintRight.toFixed(1)}px`,
            bottom: `${hintBottom.toFixed(1)}px`,
            touchAction: 'none',
          }}
          className={`pointer-events-auto absolute w-7 h-7 rounded-full border flex flex-col items-center justify-center transition-colors ${
            isSwipingRevolver || revolverFlash
              ? 'bg-[#2a1d0f]/92 border-amber-400 text-amber-200 shadow-[0_0_12px_rgba(251,191,36,0.35)]'
              : 'bg-[#120e0b]/68 border-[#6e5435]/65 text-[#cbbba0]'
          }`}
        >
          <ChevronsUpDown className="w-3 h-3 text-amber-300 leading-none" />
          <span className="font-mono-num text-[7.5px] font-extrabold leading-none">
            {revolverPage + 1}/{REVOLVER_TOTAL_PAGES}
          </span>
        </div>

        {/* 4 Circular Revolver Skill Chambers (Tap to cast | Swipe up/down to scroll 4 slots across 3 sets) */}
        {revolverChambers.map(({ chamberIdx, slotNumber, slot }) => {
          const effDeg = REVOLVER_ANGLES_DEG[chamberIdx] + visualAngleOffset;
          const rad = (effDeg * Math.PI) / 180;
          const rightPos = ATK_CENTER_X + REVOLVER_RADIUS * Math.cos(rad) - SKILL_BTN_SIZE / 2;
          const bottomPos = ATK_CENTER_Y + REVOLVER_RADIUS * Math.sin(rad) - SKILL_BTN_SIZE / 2;

          // Smooth CSS transition when snapping into place; instant 1:1 follow while dragging
          const motionClass = isSwipingRevolver
            ? ''
            : 'transition-[right,bottom,transform,opacity] duration-200 ease-out';

          if (!slot) {
            return (
              <button
                key={`revolver_chamber_${chamberIdx}`}
                type="button"
                onPointerDown={(e) => handleRevolverPointerDown(e, null)}
                onPointerMove={handleRevolverPointerMove}
                onPointerUp={(e) => finishRevolverGesture(e, false)}
                onPointerCancel={(e) => finishRevolverGesture(e, true)}
                style={{
                  right: `${rightPos.toFixed(1)}px`,
                  bottom: `${bottomPos.toFixed(1)}px`,
                  width: `${SKILL_BTN_SIZE}px`,
                  height: `${SKILL_BTN_SIZE}px`,
                  touchAction: 'none',
                }}
                className={`pointer-events-auto absolute rounded-full border border-dashed border-[#5c462e]/60 bg-[#120e0b]/45 flex flex-col items-center justify-center ${motionClass}`}
              >
                <span className="font-mono-num text-[9px] font-bold text-[#7c6952] leading-none">
                  {slotNumber}
                </span>
              </button>
            );
          }

          if (slot.kind === 'throwable') {
            const tpl = ITEM_TEMPLATES[slot.templateId];
            const qty = countItem(player, slot.templateId);
            const cd = player.throwableCd || 0;
            const disabled = qty <= 0 || cd > 0.05;
            return (
              <button
                key={`revolver_chamber_${chamberIdx}`}
                type="button"
                onPointerDown={(e) => handleRevolverPointerDown(e, slot)}
                onPointerMove={handleRevolverPointerMove}
                onPointerUp={(e) => finishRevolverGesture(e, false)}
                onPointerCancel={(e) => finishRevolverGesture(e, true)}
                style={{
                  right: `${rightPos.toFixed(1)}px`,
                  bottom: `${bottomPos.toFixed(1)}px`,
                  width: `${SKILL_BTN_SIZE}px`,
                  height: `${SKILL_BTN_SIZE}px`,
                  touchAction: 'none',
                }}
                className={`pointer-events-auto absolute rounded-full border-2 flex flex-col items-center justify-center overflow-hidden shadow-md active:scale-95 ${motionClass} ${
                  disabled
                    ? 'bg-[#120e0b]/65 border-[#2e2419] opacity-45'
                    : 'bg-[#152217]/88 border-emerald-400/80'
                }`}
              >
                <span className="absolute top-0.5 font-mono-num text-[7px] font-bold text-emerald-300/75 leading-none">
                  {slotNumber}
                </span>
                {tpl ? (
                  <img src={getSpriteDataUrl(tpl.spriteKey)} alt={tpl.name} className="w-5 h-5 pixelated mt-1" />
                ) : (
                  <FlaskConical className="w-4 h-4 text-emerald-300 mt-1" />
                )}
                <span className="text-[7.5px] font-mono-num font-bold text-emerald-200 leading-none">
                  x{qty}
                </span>
                {cd > 0.05 && (
                  <div className="absolute inset-0 bg-black/75 flex items-center justify-center font-mono-num text-[10px] font-bold text-amber-300">
                    {cd.toFixed(0)}s
                  </div>
                )}
              </button>
            );
          }

          const sk = slot.skill;
          const skLv = Math.max(1, getSkillLevel(player, sk.id));
          const eff = getEffectiveSkill(sk, skLv, player);
          const cd = player.cooldowns[sk.id] || 0;
          const onCd = cd > 0.05;
          const canAfford = player.mp >= eff.mpCost && player.stamina >= eff.staminaCost;
          const disabled = onCd || !canAfford;

          return (
            <button
              key={`revolver_chamber_${chamberIdx}`}
              type="button"
              onPointerDown={(e) => handleRevolverPointerDown(e, slot)}
              onPointerMove={handleRevolverPointerMove}
              onPointerUp={(e) => finishRevolverGesture(e, false)}
              onPointerCancel={(e) => finishRevolverGesture(e, true)}
              style={{
                right: `${rightPos.toFixed(1)}px`,
                bottom: `${bottomPos.toFixed(1)}px`,
                width: `${SKILL_BTN_SIZE}px`,
                height: `${SKILL_BTN_SIZE}px`,
                borderColor: !disabled ? sk.color || '#d4a24c' : undefined,
                touchAction: 'none',
              }}
              className={`pointer-events-auto absolute rounded-full border-2 flex flex-col items-center justify-center px-1 overflow-hidden shadow-[0_4px_12px_rgba(0,0,0,0.65)] active:scale-95 ${motionClass} ${
                disabled
                  ? 'bg-[#120e0b]/70 border-[#33271b] opacity-55'
                  : 'bg-[#1b140e]/88 border-[#6e5435]'
              }`}
            >
              <span className="absolute top-0.5 font-mono-num text-[7px] font-bold text-[#bfa98c]/80 leading-none">
                {slotNumber}
              </span>
              <span className="text-[8.5px] font-bold text-[#f7ebd4] leading-tight text-center truncate max-w-[36px] mt-1">
                {sk.name.split(' ')[0]}
              </span>
              {eff.mpCost > 0 && (
                <span className="font-mono-num text-[7.5px] text-sky-300 leading-none">
                  {eff.mpCost}
                </span>
              )}
              {onCd && (
                <div className="absolute inset-0 bg-black/75 flex items-center justify-center font-mono-num text-[10px] font-bold text-amber-300">
                  {cd >= 10 ? `${Math.ceil(cd)}` : cd.toFixed(1)}
                </div>
              )}
            </button>
          );
        })}

        {/* Enlarged 74px Forged Primary ATK Button (Hold to Auto-Attack) */}
        <button
          type="button"
          onPointerDown={startAtkHold}
          onPointerUp={stopAtkHold}
          onPointerCancel={stopAtkHold}
          onPointerLeave={stopAtkHold}
          style={{
            right: `${ATK_CENTER_X - 37}px`,
            bottom: `${ATK_CENTER_Y - 37}px`,
          }}
          className="pointer-events-auto touch-game-surface absolute w-[74px] h-[74px] rounded-full border-[2.5px] border-[#f7dda0] bg-gradient-to-b from-[#e0a242] via-[#ab6f1f] to-[#59360c] shadow-[0_6px_24px_rgba(0,0,0,0.78),0_0_16px_rgba(245,158,11,0.22)] flex flex-col items-center justify-center active:scale-95 transition-transform"
        >
          <div className="pointer-events-none absolute inset-1 rounded-full border border-[#fef3d6]/30" />
          <Swords className="w-6 h-6 text-[#fef6e4] drop-shadow" />
          <span className="text-[9.5px] font-display font-extrabold tracking-widest text-[#fef6e4] leading-none mt-0.5 drop-shadow">
            ATK
          </span>
        </button>
      </div>
    </div>
  );
};

interface MobilePortraitOverlayProps {
  onDismiss: () => void;
}

export const MobilePortraitOverlay: React.FC<MobilePortraitOverlayProps> = ({ onDismiss }) => {
  return (
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-center p-6 bg-[#0d0b09]/96 backdrop-blur-sm text-center">
      <div className="max-w-xs w-full bg-[#17120e] border border-[#5a442a] rounded-xl p-6 shadow-2xl space-y-4">
        <div className="w-16 h-16 mx-auto rounded-2xl bg-[#241b12] border border-[#7c5d37] flex items-center justify-center">
          <RotateCw className="w-8 h-8 text-amber-300 animate-spin" style={{ animationDuration: '5s' }} />
        </div>
        <div className="space-y-1.5">
          <h2 className="font-display text-lg font-bold text-[#f7ebd4]">
            Rotate to Landscape
          </h2>
          <p className="text-xs text-[#cbbba0] leading-relaxed">
            Arthelgard of Valdris is tailored for horizontal play with thumbstick movement and right-hand skill controls.
          </p>
        </div>
        <div className="flex flex-col gap-2 pt-1">
          <button
            type="button"
            onClick={() => {
              void requestMobileLandscapeFullscreen();
            }}
            className="w-full py-2.5 px-4 rounded-lg bg-[#c88d32] hover:bg-[#dba142] text-[#140f0a] font-bold text-xs flex items-center justify-center gap-2 cursor-pointer"
          >
            <Maximize2 className="w-3.5 h-3.5" />
            <span>Enter Fullscreen Landscape</span>
          </button>
          <button
            type="button"
            onClick={onDismiss}
            className="w-full py-2 px-4 rounded-lg bg-[#221a13] hover:bg-[#2f241a] border border-[#4a3926] text-[#c8b392] text-xs font-medium cursor-pointer"
          >
            Continue Anyway
          </button>
        </div>
      </div>
    </div>
  );
};
