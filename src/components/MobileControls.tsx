import React, { useEffect, useRef, useState } from 'react';
import { PlayerState, SkillDef, WorldState } from '../types/game';
import { ITEM_TEMPLATES } from '../data/items';
import { calcDashRegenSec, isOreNodeKind, JOB_MAX_DASH_CHARGES } from '../data/balanceConfig';
import {
  countItem,
  getDerivedStats,
  getEffectiveSkill,
  getEquippedActionSlots,
  getSkillLevel,
  isResourceReady,
} from '../engine/gameLogic';
import { getSubWeaponActiveSkillInfo } from '../engine/realtimeEngine';
import { getSpriteDataUrl } from '../engine/sprites';
import { requestMobileLandscapeFullscreen } from '../hooks/useMobileLandscape';
import {
  ChevronRight,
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
  const equippedSlots = getEquippedActionSlots(player);
  const activeEquippedSlots = equippedSlots
    .map((slot, idx) => ({ slot, idx }))
    .filter((entry): entry is { slot: NonNullable<typeof entry.slot>; idx: number } => Boolean(entry.slot));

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
    };
  }, [onMoveVector]);

  const updateJoystickFromClientPoint = (clientX: number, clientY: number) => {
    const el = joyBaseRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxR = rect.width * 0.38;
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
    if (mag < 0.14) {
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

  return (
    <div className="fixed inset-0 z-10 pointer-events-none select-none">
      {/* === BOTTOM-LEFT: Low-Profile Translucent Joystick + Side-Tucked 1-Tap Quick Potion === */}
      <div
        className="fixed flex items-end gap-2.5 pointer-events-none"
        style={{
          left: 'max(14px, env(safe-area-inset-left))',
          bottom: 'max(12px, env(safe-area-inset-bottom))',
        }}
      >
        {/* Translucent 360° Touch Joystick (94px — low-profile & brightens on touch) */}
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
          className={`pointer-events-auto touch-game-surface relative w-[94px] h-[94px] rounded-full border-2 flex items-center justify-center transition-opacity transition-colors ${
            joyActive
              ? 'bg-[#1a140d]/70 border-amber-400/80 opacity-100 shadow-[0_0_16px_rgba(245,158,11,0.2)]'
              : 'bg-[#120e0b]/42 border-[#6e563a]/55 opacity-75'
          }`}
        >
          <div className="pointer-events-none absolute inset-3 rounded-full border border-[#6b5336]/25" />
          <div
            className={`pointer-events-none w-10 h-10 rounded-full border-2 shadow-lg transition-colors ${
              joyActive
                ? 'bg-gradient-to-b from-[#d9a24b] to-[#8c5d1f] border-[#fef3d6]'
                : 'bg-gradient-to-b from-[#453524]/90 to-[#261c13]/90 border-[#8c6e49]/80'
            }`}
            style={{
              transform: `translate3d(${knobOffset.x}px, ${knobOffset.y}px, 0)`,
            }}
          />
        </div>

        {/* Compact Quick-Consumable Dock beside Joystick (1-Tap Primary + Expandable 4-Slot Tray) */}
        <div className="pointer-events-auto flex items-center gap-1.5 mb-1">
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

      {/* === CONTEXTUAL INTERACT PROMPT (Appears cleanly above right thumb ONLY when near NPC/Chest/Resource) === */}
      {hasNearbyInteract && (
        <div
          className="fixed pointer-events-auto"
          style={{
            right: 'max(14px, env(safe-area-inset-right))',
            bottom: 'max(132px, calc(env(safe-area-inset-bottom) + 122px))',
          }}
        >
          <button
            type="button"
            onPointerDown={(e) => {
              e.preventDefault();
              e.stopPropagation();
              onInteract();
            }}
            className="flex items-center gap-1.5 px-3 py-2 rounded-full bg-[#2f200e]/92 border border-amber-400 text-amber-100 shadow-[0_4px_18px_rgba(245,158,11,0.35)] active:scale-95 transition-transform"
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

      {/* === BOTTOM-RIGHT: Unboxed Translucent Skill Buttons + Ergonomic ATK / Dash / Sub Arc === */}
      <div
        className="fixed flex items-end gap-2 pointer-events-none"
        style={{
          right: 'max(14px, env(safe-area-inset-right))',
          bottom: 'max(12px, env(safe-area-inset-bottom))',
        }}
      >
        {/* Floating Equipped Skills Only (no heavy box background, no empty filler tiles) */}
        {activeEquippedSlots.length > 0 && (
          <div
            className={`pointer-events-auto grid gap-1.5 mb-0.5 ${
              activeEquippedSlots.length <= 2
                ? 'grid-cols-2'
                : activeEquippedSlots.length <= 4
                  ? 'grid-cols-2'
                  : 'grid-cols-3'
            }`}
          >
            {activeEquippedSlots.map(({ slot, idx }) => {
              if (slot.kind === 'throwable') {
                const tpl = ITEM_TEMPLATES[slot.templateId];
                const qty = countItem(player, slot.templateId);
                const cd = player.throwableCd || 0;
                const disabled = qty <= 0 || cd > 0.05;
                return (
                  <button
                    key={`throw_${slot.templateId}_${idx}`}
                    type="button"
                    onPointerDown={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      if (!disabled) onUseQuickSlot(slot.templateId);
                    }}
                    className={`relative w-10 h-10 rounded-full border flex flex-col items-center justify-center overflow-hidden shadow-md active:scale-95 transition-transform ${
                      disabled
                        ? 'bg-[#120e0b]/60 border-[#2e2419] opacity-45'
                        : 'bg-[#152217]/82 border-emerald-500/75'
                    }`}
                  >
                    {tpl ? (
                      <img src={getSpriteDataUrl(tpl.spriteKey)} alt={tpl.name} className="w-5 h-5 pixelated" />
                    ) : (
                      <FlaskConical className="w-4 h-4 text-emerald-300" />
                    )}
                    <span className="text-[7.5px] font-mono-num font-bold text-emerald-200 leading-none">
                      x{qty}
                    </span>
                    {cd > 0.05 && (
                      <div className="absolute inset-0 bg-black/72 flex items-center justify-center font-mono-num text-[10px] font-bold text-amber-300">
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
                  key={sk.id}
                  type="button"
                  onPointerDown={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    if (!disabled) onSelectSkill(sk);
                  }}
                  className={`relative w-10 h-10 rounded-full border flex flex-col items-center justify-center px-1 overflow-hidden shadow-md active:scale-95 transition-transform ${
                    disabled
                      ? 'bg-[#120e0b]/65 border-[#33271b] opacity-55'
                      : 'bg-[#1b140e]/82 border-[#6e5435]'
                  }`}
                  style={!disabled ? { borderColor: sk.color || '#d4a24c' } : undefined}
                >
                  <span className="text-[8.5px] font-bold text-[#f7ebd4] leading-tight text-center truncate max-w-[34px]">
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
          </div>
        )}

        {/* Primary Right-Thumb Cluster: Dash + Sub-Weapon + Big Forged ATK */}
        <div className="pointer-events-auto relative w-[108px] h-[106px]">
          {/* Dash Button (Left of ATK) */}
          <button
            type="button"
            onPointerDown={(e) => {
              e.preventDefault();
              e.stopPropagation();
              onDash();
            }}
            className={`absolute left-0 bottom-1 w-10 h-10 rounded-full border-2 flex flex-col items-center justify-center shadow-lg active:scale-95 transition-transform ${
              curDashCharges > 0
                ? 'bg-[#11222f]/85 border-cyan-400/80 text-cyan-200'
                : 'bg-[#120e0b]/70 border-[#33271b] text-[#7a6955] opacity-70'
            }`}
          >
            <Wind className="w-3.5 h-3.5" />
            <span className="font-mono-num text-[7.5px] font-bold leading-none mt-0.5">
              {curDashCharges > 0 ? `${curDashCharges}/${maxDashCharges}` : `${dashRegenRem.toFixed(1)}s`}
            </span>
          </button>

          {/* Sub-Weapon Button (Above-Left of ATK — only bright if sub-weapon skill available) */}
          {subInfo.available && (
            <button
              type="button"
              onPointerDown={(e) => {
                e.preventDefault();
                e.stopPropagation();
                if (!onSubCd) onSubWeaponSkill();
              }}
              className={`absolute right-2 top-0 w-10 h-10 rounded-full border-2 flex flex-col items-center justify-center shadow-lg overflow-hidden active:scale-95 transition-transform ${
                onSubCd
                  ? 'bg-[#120e0b]/82 border-[#3d3023] opacity-75'
                  : 'bg-[#152232]/85 border-sky-400/80 text-sky-200'
              }`}
            >
              {offhandTpl ? (
                <img src={getSpriteDataUrl(offhandTpl.spriteKey)} alt={offhandTpl.name} className="w-5 h-5 pixelated" />
              ) : (
                <Shield className="w-4 h-4 text-sky-300" />
              )}
              {onSubCd && (
                <div className="absolute inset-0 bg-black/75 flex items-center justify-center font-mono-num text-[9.5px] font-bold text-sky-200">
                  {subCd.toFixed(1)}
                </div>
              )}
            </button>
          )}

          {/* Primary Forged ATK Button (Hold to Auto-Attack) */}
          <button
            type="button"
            onPointerDown={startAtkHold}
            onPointerUp={stopAtkHold}
            onPointerCancel={stopAtkHold}
            onPointerLeave={stopAtkHold}
            className="touch-game-surface absolute right-0 bottom-0 w-[60px] h-[60px] rounded-full border-2 border-[#f5d78e] bg-gradient-to-b from-[#d99d3e] via-[#a86d1f] to-[#5c390f] shadow-[0_6px_20px_rgba(0,0,0,0.72)] flex flex-col items-center justify-center active:scale-95 transition-transform"
          >
            <Swords className="w-5 h-5 text-[#fef6e4] drop-shadow" />
            <span className="text-[8.5px] font-display font-extrabold tracking-wider text-[#fef6e4] leading-none mt-0.5">
              ATK
            </span>
          </button>
        </div>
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
