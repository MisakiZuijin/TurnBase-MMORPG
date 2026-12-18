import React, { useEffect, useRef, useState } from 'react';
import {
  ActiveModal,
  PlayerState,
  SkillDef,
  WorldState,
} from '../types/game';
import { JOBS } from '../data/jobs';
import { ITEM_TEMPLATES } from '../data/items';
import {
  countItem,
  formatStatusBadge,
  getDerivedStats,
  getEquippedBattleSkills,
  getSkillLevel,
  MAX_EQUIPPED_SKILLS,
  MAX_PLAYER_LEVEL,
  STATUS_LABELS,
} from '../engine/gameLogic';
import { renderMinimap } from '../engine/renderer';
import { getSpriteDataUrl } from '../engine/sprites';
import { KeybindConfig, formatKeyCode } from '../engine/keybinds';
import {
  Backpack,
  BookOpen,
  ChevronDown,
  ChevronUp,
  Coins,
  Compass,
  Droplets,
  Flame,
  Hammer,
  Hourglass,
  Map as MapIcon,
  ScrollText,
  Settings,
  Sparkles,
  User,
  Utensils,
  Volume2,
  VolumeX,
} from 'lucide-react';

interface HUDProps {
  player: PlayerState;
  world: WorldState;
  muted: boolean;
  keybinds: KeybindConfig;
  targetingSkill: SkillDef | null;
  targetingThrowableId: string | null;
  onToggleMute: () => void;
  onSave: () => void;
  onOpenModal: (m: ActiveModal) => void;
  onSelectSkill: (skill: SkillDef) => void;
  onUseQuickSlot: (templateId: string) => void;
  onCancelTarget: () => void;
  onWaitTurn: () => void;
  onRestCampfire: () => void;
}

function getTimeOfDayLabel(hour: number): string {
  if (hour >= 5 && hour < 10) return 'Morning';
  if (hour >= 10 && hour < 16) return 'Noon';
  if (hour >= 16 && hour < 19) return 'Dusk';
  return 'Night';
}

export const HUD: React.FC<HUDProps> = ({
  player,
  world,
  muted,
  keybinds,
  targetingSkill,
  targetingThrowableId,
  onToggleMute,
  onOpenModal,
  onUseQuickSlot,
  onCancelTarget,
  onWaitTurn,
  onRestCampfire,
}) => {
  const [logTab, setLogTab] = useState<'action' | 'world'>('action');
  const [logExpanded, setLogExpanded] = useState<boolean>(true);
  const minimapRef = useRef<HTMLCanvasElement | null>(null);
  const region = world.regions[player.regionId];
  const job = JOBS[player.activeJob];
  const jobProg = player.jobProgress[player.activeJob];
  const derived = getDerivedStats(player);
  const ow = keybinds.overworld;
  const quickSlotKeyCodes = [ow.quickSlot1, ow.quickSlot2, ow.quickSlot3, ow.quickSlot4];

  useEffect(() => {
    if (minimapRef.current) {
      renderMinimap(minimapRef.current, region, player);
    }
  }, [region, player, world.turn]);

  const timeStr = `${String(world.hour).padStart(2, '0')}:${String(world.minute).padStart(2, '0')}`;
  const isNearCampfire =
    region.isSafeZone ||
    region.torches.some((t) => t.kind === 'campfire' && Math.hypot(t.x - player.x, t.y - player.y) <= 3);

  const isOneTileAway = (x: number, y: number) =>
    Math.max(Math.abs(x - player.x), Math.abs(y - player.y)) <= 1;
  const nearbyNpc = region.npcs.find((n) => isOneTileAway(n.x, n.y));
  const nearbyChest = !nearbyNpc ? region.chests.find((c) => !c.opened && isOneTileAway(c.x, c.y)) : undefined;
  const nearbyRes =
    !nearbyNpc && !nearbyChest
      ? region.resources.find((r) => r.depletedTurns === 0 && isOneTileAway(r.x, r.y))
      : undefined;
  const nearbyInteractLabel = nearbyNpc
    ? 'Talk'
    : nearbyChest
      ? 'Open'
      : nearbyRes
        ? 'Gather'
        : 'Wait';
  const nearbyInteractTitle = nearbyNpc
    ? `Talk to ${nearbyNpc.name} (${formatKeyCode(ow.interact)})`
    : nearbyChest
      ? `Open Chest (${formatKeyCode(ow.interact)})`
      : nearbyRes
        ? `Gather ${nearbyRes.name} (${formatKeyCode(ow.interact)})`
        : `Wait / Interact (${formatKeyCode(ow.interact)})`;
  const hasNearbyInteract = !!(nearbyNpc || nearbyChest || nearbyRes);

  const learnedSkillsCount = job.skills.filter((sk) => getSkillLevel(player, sk.id) > 0).length;
  const equippedSkillsCount = getEquippedBattleSkills(player).length;
  const activeLogList = logTab === 'action' ? world.actionLog : world.worldFeed;
  const latestEntry = activeLogList[0];

  const dangerColor =
    region.dangerLevel === 0
      ? 'text-emerald-400'
      : region.dangerLevel === 1
        ? 'text-lime-300'
        : region.dangerLevel === 2
          ? 'text-amber-300'
          : region.dangerLevel === 3
            ? 'text-orange-400'
            : 'text-red-400';

  return (
    <div className="fixed inset-0 z-10 pointer-events-none flex flex-col justify-between p-2.5 sm:p-3">
      {/* === TOP BAR: Clean, Balanced Location (Left) & Economy/Controls (Right) === */}
      <div className="flex items-start justify-between gap-2">
        {/* Top-Left: Tidy 2-Line Location & Time Anchor */}
        <div className="pointer-events-auto px-3 py-1.5 bg-[#120e0b]/90 backdrop-blur-[2px] border border-[#463625] rounded shadow-md">
          <div className="flex items-center gap-2">
            <span className="font-display font-bold text-sm text-[#f7ebd4] leading-tight whitespace-nowrap">
              {region.name}
            </span>
            {region.dungeonFloor && region.dungeonMaxFloors && (
              <span
                className={`text-[10px] font-mono-num font-bold px-1.5 py-0.5 rounded-sm whitespace-nowrap border ${
                  region.dungeonFloor % 10 === 0
                    ? 'text-rose-200 bg-rose-950/75 border-rose-600/60'
                    : 'text-amber-300 bg-amber-950/60 border-amber-700/40'
                }`}
              >
                F{region.dungeonFloor}/{region.dungeonMaxFloors}
                {region.dungeonFloor % 10 === 0 ? ' · BOSS' : ''}
              </span>
            )}
            <span className={`text-[11px] font-semibold whitespace-nowrap ${dangerColor}`}>
              · {region.dangerLabel}
            </span>
          </div>
          <div className="flex items-center gap-2 text-[11px] font-mono-num text-[#b8a58a] mt-0.5">
            <span>Day {world.day} · {timeStr} ({getTimeOfDayLabel(world.hour)})</span>
            {!region.isSafeZone && player.baseLevel < region.minLevel && (
              <span className="text-rose-400 font-sans font-bold">
                · Danger! Rec. Lv.{region.minLevel}+
              </span>
            )}
          </div>
        </div>

        {/* Top-Center: Targeting Banner (only shown when aiming) */}
        {(targetingSkill || targetingThrowableId) && (
          <div className="pointer-events-auto flex items-center gap-3 px-4 py-1.5 bg-[#23190f]/95 border border-[#d4a24c] rounded text-xs text-[#fef3d6] shadow-lg">
            <span>
              Targeting:{' '}
              <strong>
                {targetingSkill?.name || ITEM_TEMPLATES[targetingThrowableId || '']?.name}
              </strong>{' '}
              — Click a tile in range
            </span>
            <button
              onClick={onCancelTarget}
              className="px-2 py-0.5 bg-[#3c2d1d] hover:bg-[#4e3b26] rounded text-[#f3e6cf] cursor-pointer"
            >
              Cancel (Esc)
            </button>
          </div>
        )}

        {/* Top-Right: Economy + Utility Controls */}
        <div className="pointer-events-auto flex items-center gap-1.5 px-2.5 py-1.5 bg-[#120e0b]/90 backdrop-blur-[2px] border border-[#463625] rounded shadow-md text-xs">
          <div className="flex items-center gap-1.5 pr-1.5 font-mono-num font-bold text-[#fbbf24] whitespace-nowrap">
            <Coins className="w-3.5 h-3.5 text-amber-400" />
            <span>{player.gold}G</span>
          </div>
          <span className="w-px h-4 bg-[#3a2d1f]" />
          <button
            onClick={() => onOpenModal('worldmap')}
            title={`World Map (${formatKeyCode(ow.openWorldMap)})`}
            className="p-1.5 rounded text-[#cbbba0] hover:bg-[#261d15] hover:text-[#fbbf24] transition-colors cursor-pointer"
          >
            <MapIcon className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={onToggleMute}
            title={muted ? 'Unmute Audio' : 'Mute Audio'}
            className="p-1.5 rounded text-[#cbbba0] hover:bg-[#261d15] hover:text-[#fbbf24] transition-colors cursor-pointer"
          >
            {muted ? <VolumeX className="w-3.5 h-3.5 text-rose-400" /> : <Volume2 className="w-3.5 h-3.5" />}
          </button>
          <button
            onClick={() => onOpenModal('settings')}
            title="Settings & Exit Game (Esc)"
            className="flex items-center gap-1.5 pl-2 pr-2.5 py-1 rounded bg-[#231b13] hover:bg-[#31251a] border border-[#4c3a27] text-[#e8d9be] hover:text-[#fbbf24] transition-colors cursor-pointer"
          >
            <Settings className="w-3.5 h-3.5" />
            <span className="hidden sm:inline font-medium">Settings</span>
          </button>
        </div>
      </div>

      {/* === BOTTOM HUD CLUSTER: Hero Card (Left), Focused Dock (Center), Minimap & Collapsible Feed (Right) === */}
      <div className="flex items-end justify-between gap-2.5">
        {/* Bottom-Left: Unified Hero Portrait, Vitals, Survival & Party Card */}
        <div className="pointer-events-auto w-56 sm:w-64 bg-[#120e0b]/92 backdrop-blur-[2px] border border-[#463625] rounded p-2.5 shadow-lg space-y-2">
          {/* Hero Identity Header */}
          <div className="flex items-center gap-2.5 pb-1.5 border-b border-[#2c2117]">
            <button
              onClick={() => onOpenModal('character')}
              title="Open Character Stats (C)"
              className="w-9 h-10 bg-[#1b1510] border border-[#4d3b27] hover:border-[#d4a24c] rounded flex items-center justify-center shrink-0 cursor-pointer"
            >
              <img
                src={getSpriteDataUrl(`job_${player.activeJob}`)}
                alt={player.name}
                className="w-7 h-8 pixelated"
              />
            </button>
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-1">
                <span className="font-display font-bold text-xs text-[#f7ebd4] truncate">{player.name}</span>
                <span className="font-mono-num text-[10px] font-bold text-[#e6d7bd] shrink-0">
                  Lv.{player.baseLevel}{player.baseLevel >= MAX_PLAYER_LEVEL ? ' MAX' : ''}
                </span>
              </div>
              <div className="text-[11px] text-[#d4a24c] font-medium truncate">
                {job.name} <span className="font-mono-num text-[#9e8c72]">(JLv.{jobProg.level})</span>
              </div>
            </div>
          </div>

          {/* Core Vitals */}
          <div className="space-y-1.5">
            <VitalBar label="HP" value={player.hp} max={player.maxHp} color="bg-red-600" textColor="text-red-200" />
            <VitalBar label="MP" value={player.mp} max={player.maxMp} color="bg-blue-600" textColor="text-blue-200" />
            <VitalBar label="STM" value={player.stamina} max={player.maxStamina} color="bg-emerald-600" textColor="text-emerald-200" />
          </div>

          {/* Slim Survival Strip (Hunger & Thirst) */}
          <div className="grid grid-cols-2 gap-2 pt-1 border-t border-[#292017] text-[10px] font-mono-num">
            <div className="flex items-center gap-1.5">
              <Utensils className={`w-3 h-3 shrink-0 ${player.hunger < 25 ? 'text-orange-400' : 'text-amber-400'}`} />
              <div className="flex-1 h-1.5 bg-[#241c14] rounded-sm overflow-hidden">
                <div
                  className={`h-full ${player.hunger < 25 ? 'bg-orange-500' : 'bg-amber-600'}`}
                  style={{ width: `${Math.max(0, Math.min(100, player.hunger))}%` }}
                />
              </div>
              <span className={player.hunger < 25 ? 'text-orange-300 font-bold' : 'text-[#cbbba0]'}>
                {Math.round(player.hunger)}%
              </span>
            </div>

            <div className="flex items-center gap-1.5">
              <Droplets className={`w-3 h-3 shrink-0 ${player.thirst < 25 ? 'text-rose-400' : 'text-sky-400'}`} />
              <div className="flex-1 h-1.5 bg-[#241c14] rounded-sm overflow-hidden">
                <div
                  className={`h-full ${player.thirst < 25 ? 'bg-rose-500' : 'bg-sky-600'}`}
                  style={{ width: `${Math.max(0, Math.min(100, player.thirst))}%` }}
                />
              </div>
              <span className={player.thirst < 25 ? 'text-rose-300 font-bold' : 'text-[#cbbba0]'}>
                {Math.round(player.thirst)}%
              </span>
            </div>
          </div>

          {/* Actionable Alerts & Active Statuses */}
          {(player.statuses.length > 0 ||
            derived.isHungry ||
            derived.isThirsty ||
            player.statPoints > 0 ||
            (player.skillPoints || 0) > 0 ||
            derived.gearPenalties.length > 0) && (
            <div className="pt-1 border-t border-[#292017] flex flex-wrap gap-x-2 gap-y-0.5 text-[10px]">
              {player.statPoints > 0 && (
                <button
                  onClick={() => onOpenModal('character')}
                  className="text-amber-300 underline cursor-pointer font-bold"
                >
                  +{player.statPoints} Stat ({formatKeyCode(ow.openCharacter)})
                </button>
              )}
              {(player.skillPoints || 0) > 0 && (
                <button
                  onClick={() => onOpenModal('jobs')}
                  className="text-sky-300 underline cursor-pointer font-bold"
                >
                  +{player.skillPoints} SP ({formatKeyCode(ow.openSkills)})
                </button>
              )}
              {derived.gearPenalties.length > 0 && (
                <button
                  onClick={() => onOpenModal('inventory')}
                  title={derived.gearPenalties.join(' | ')}
                  className="text-rose-400 underline cursor-pointer font-semibold"
                >
                  Gear Penalty ({derived.gearPenalties.length})
                </button>
              )}
              {derived.isHungry && <span className="text-orange-400 font-semibold">Hungry</span>}
              {derived.isThirsty && <span className="text-sky-400 font-semibold">Thirsty</span>}
              {player.statuses.map((st, idx) => {
                const meta = STATUS_LABELS[st.type];
                return (
                  <span key={`${st.type}_${idx}`} style={{ color: meta.color }} className="font-medium font-mono-num">
                    {formatStatusBadge(st)}
                  </span>
                );
              })}
            </div>
          )}

          {/* Compact Party Strip */}
          {player.allies.length > 0 && (
            <button
              onClick={() => onOpenModal('quests')}
              title="Click to adjust tactics or dismiss party members"
              className="w-full text-left pt-1.5 border-t border-[#292017] space-y-0.5 hover:bg-[#1d1711] rounded-sm px-1 -mx-1 transition-colors cursor-pointer"
            >
              <div className="flex items-center justify-between text-[10px] text-[#9b886e]">
                <span>Party ({player.allies.length})</span>
                <span className="text-[#d4a24c]">Manage (Q)</span>
              </div>
              {player.allies.map((al) => (
                <div key={al.id} className="flex items-center justify-between text-[10px] text-[#d5c6ad]">
                  <span className="truncate">{al.name}</span>
                  <span className="font-mono-num text-sky-300">
                    {al.hp}/{al.maxHp}
                    {al.turnsRemaining !== undefined ? ` (${al.turnsRemaining}t)` : ''}
                  </span>
                </div>
              ))}
            </button>
          )}
        </div>

        {/* Bottom-Center: Compact, Non-Overlapping Menu & Field Action Dock */}
        <div className="pointer-events-auto flex flex-col items-center gap-1.5">
          {/* Primary Menu Bar */}
          <div className="flex items-center gap-0.5 bg-[#120e0b]/92 backdrop-blur-[2px] border border-[#463625] rounded p-1 shadow-lg text-[11px]">
            <PanelBtn
              icon={<User className="w-3.5 h-3.5" />}
              label="Stats"
              hotkey={formatKeyCode(ow.openCharacter)}
              badge={player.statPoints > 0 ? `+${player.statPoints}` : undefined}
              onClick={() => onOpenModal('character')}
            />
            <PanelBtn icon={<Backpack className="w-3.5 h-3.5" />} label="Bag" hotkey={formatKeyCode(ow.openInventory)} onClick={() => onOpenModal('inventory')} />
            <PanelBtn
              icon={<BookOpen className="w-3.5 h-3.5" />}
              label="Skills"
              hotkey={formatKeyCode(ow.openSkills)}
              badge={(player.skillPoints || 0) > 0 ? `${player.skillPoints} SP` : undefined}
              badgeColor="text-sky-300"
              onClick={() => onOpenModal('jobs')}
            />
            <PanelBtn icon={<Hammer className="w-3.5 h-3.5" />} label="Craft" hotkey={formatKeyCode(ow.openCrafting)} onClick={() => onOpenModal('crafting')} />
            <PanelBtn icon={<ScrollText className="w-3.5 h-3.5" />} label="Quests" hotkey={formatKeyCode(ow.openQuests)} onClick={() => onOpenModal('quests')} />
            <PanelBtn icon={<Compass className="w-3.5 h-3.5" />} label="Map" hotkey={formatKeyCode(ow.openWorldMap)} onClick={() => onOpenModal('worldmap')} />
          </div>

          {/* Focused Field Hotbar (Quick Items + Wait + Camp + Skill Tree Shortcut) */}
          <div className="flex items-center gap-1.5 bg-[#120e0b]/94 backdrop-blur-[2px] border border-[#4c3a27] rounded p-1.5 shadow-lg">
            {/* Quick-Use Consumables */}
            <div className="flex items-center gap-1">
              {player.quickSlots.map((tplId, idx) => {
                const tpl = tplId ? ITEM_TEMPLATES[tplId] : null;
                const qty = tplId ? countItem(player, tplId) : 0;
                const keyLbl = formatKeyCode(quickSlotKeyCodes[idx] || `Digit${idx + 5}`);
                return (
                  <button
                    key={idx}
                    disabled={!tpl || qty <= 0}
                    onClick={() => tplId && onUseQuickSlot(tplId)}
                    title={tpl ? `[${keyLbl}] ${tpl.name} — ${tpl.description}` : `[${keyLbl}] Empty Quick-Slot (assign in Bag)`}
                    className={`relative w-11 h-11 rounded border flex flex-col items-center justify-center p-1 transition-colors cursor-pointer ${
                      !tpl || qty <= 0
                        ? 'bg-[#0f0c0a] border-[#282018] opacity-40 cursor-not-allowed'
                        : 'bg-[#1c1611] border-[#4b3b29] hover:border-[#d4a24c] hover:bg-[#281f17]'
                    }`}
                  >
                    <span className="absolute top-0.5 left-1 text-[9px] font-mono-num text-[#9f8d73]">
                      {keyLbl}
                    </span>
                    {tpl && (
                      <>
                        <img
                          src={getSpriteDataUrl(tpl.spriteKey)}
                          alt={tpl.name}
                          className="w-6 h-6 pixelated"
                        />
                        <span className="absolute bottom-0 right-1 text-[10px] font-mono-num font-bold text-[#f7ebd4]">
                          {qty}
                        </span>
                      </>
                    )}
                  </button>
                );
              })}
            </div>

            <div className="w-px h-8 bg-[#3d2f20]" />

            {/* Overworld Actions: Interact (1-Tile) / Wait & Camp */}
            <button
              onClick={onWaitTurn}
              title={nearbyInteractTitle}
              className={`h-11 px-2.5 rounded border flex flex-col items-center justify-center cursor-pointer transition-colors ${
                hasNearbyInteract
                  ? 'border-amber-400 bg-amber-950/60 hover:bg-amber-900/70 text-amber-100 shadow-[0_0_10px_rgba(245,158,11,0.35)]'
                  : 'border-[#4b3b29] bg-[#1c1611] hover:bg-[#2a2118] hover:border-[#d4a24c] text-[#e2d3ba]'
              }`}
            >
              <Hourglass className={`w-3.5 h-3.5 ${hasNearbyInteract ? 'text-amber-300' : 'text-amber-300/80'}`} />
              <span className="text-[9px] mt-0.5 font-medium">{nearbyInteractLabel}</span>
            </button>
            <button
              onClick={onRestCampfire}
              title={isNearCampfire ? `Rest / Cook at Campfire (${formatKeyCode(ow.rest)})` : 'Move near a Campfire or Village to rest'}
              className={`h-11 px-2.5 rounded border flex flex-col items-center justify-center cursor-pointer ${
                isNearCampfire
                  ? 'border-amber-600/80 bg-[#2b1d10] hover:bg-[#3a2715] text-amber-200'
                  : 'border-[#33271b] bg-[#14100c] text-[#7a6955]'
              }`}
            >
              <Flame className="w-3.5 h-3.5 text-orange-400" />
              <span className="text-[9px] mt-0.5 font-medium">Camp</span>
            </button>

            <div className="w-px h-8 bg-[#3d2f20] hidden sm:block" />

            {/* Compact Skill Tree Status Shortcut */}
            <button
              onClick={() => onOpenModal('jobs')}
              title={`Open Skill Tree, Passives & Job Guild (${formatKeyCode(ow.openSkills)}) — ${equippedSkillsCount}/${MAX_EQUIPPED_SKILLS} battle slots equipped (${learnedSkillsCount}/${job.skills.length} skills unlocked)`}
              className="hidden sm:flex flex-col items-start justify-center h-11 px-2.5 rounded border border-[#3d2f20] bg-[#18130e] hover:bg-[#241b13] hover:border-[#d4a24c] text-left cursor-pointer transition-colors"
            >
              <div className="flex items-center gap-1 text-[10px] font-bold text-[#f3e6cf]">
                <Sparkles className="w-3 h-3 text-amber-400" />
                <span>{equippedSkillsCount}/{MAX_EQUIPPED_SKILLS} Skills</span>
              </div>
              <span className="text-[9px] text-[#9b886e]">
                {(player.skillPoints || 0) > 0
                  ? `${player.skillPoints} SP ready (${formatKeyCode(ow.openSkills)})`
                  : `${learnedSkillsCount}/${job.skills.length} Tree (${formatKeyCode(ow.openSkills)})`}
              </span>
            </button>
          </div>
        </div>

        {/* Bottom-Right: Minimap + Collapsible Action Log / World News */}
        <div className="pointer-events-auto hidden md:flex flex-col gap-1.5 w-60">
          {/* Minimap */}
          <div className="bg-[#120e0b]/92 backdrop-blur-[2px] border border-[#463625] rounded p-1.5 shadow-lg">
            <div className="flex items-center justify-between text-[10px] text-[#b4a288] mb-1 px-0.5">
              <span className="font-mono-num">({player.x},{player.y})</span>
              <span className="font-mono-num">Turn {world.turn}</span>
            </div>
            <canvas
              ref={minimapRef}
              width={240}
              height={96}
              className="w-full h-[96px] rounded-sm border border-[#2d2319] pixelated"
            />
          </div>

          {/* Collapsible Action Log / World Feed */}
          <div className="bg-[#120e0b]/92 backdrop-blur-[2px] border border-[#463625] rounded overflow-hidden shadow-lg">
            <div className="flex items-center border-b border-[#30251a] text-[11px]">
              <button
                onClick={() => {
                  setLogTab('action');
                  setLogExpanded(true);
                }}
                className={`flex-1 py-1 font-semibold cursor-pointer ${
                  logTab === 'action' ? 'bg-[#261e16] text-[#f5e7ce]' : 'text-[#9a8870] hover:text-[#d8c8ae]'
                }`}
              >
                Log
              </button>
              <button
                onClick={() => {
                  setLogTab('world');
                  setLogExpanded(true);
                }}
                className={`flex-1 py-1 font-semibold cursor-pointer ${
                  logTab === 'world' ? 'bg-[#261e16] text-[#fbbf24]' : 'text-[#9a8870] hover:text-[#d8c8ae]'
                }`}
              >
                World News
              </button>
              <button
                onClick={() => setLogExpanded((v) => !v)}
                title={logExpanded ? 'Minimize Log' : 'Expand Log'}
                className="px-2 py-1 text-[#9a8870] hover:text-[#f5e7ce] hover:bg-[#231b13] cursor-pointer"
              >
                {logExpanded ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronUp className="w-3.5 h-3.5" />}
              </button>
            </div>

            {logExpanded ? (
              <div className="h-24 overflow-y-auto p-2 space-y-1 text-[11px] leading-snug">
                {activeLogList.slice(0, 14).map((entry) => (
                  <div
                    key={entry.id}
                    className={
                      entry.category === 'combat'
                        ? 'text-rose-200'
                        : entry.category === 'loot'
                          ? 'text-amber-300'
                          : entry.category === 'survival'
                            ? 'text-emerald-300'
                            : entry.category === 'quest'
                              ? 'text-sky-300'
                              : entry.category === 'world'
                                ? 'text-[#f3d48c]'
                                : 'text-[#cfc0a8]'
                    }
                  >
                    <span className="font-mono-num text-[#7c6b54] mr-1">[{entry.turn}]</span>
                    {entry.text}
                  </div>
                ))}
              </div>
            ) : (
              latestEntry && (
                <div
                  onClick={() => setLogExpanded(true)}
                  className="px-2 py-1.5 text-[10px] text-[#cfc0a8] truncate cursor-pointer hover:bg-[#1c1610]"
                  title={latestEntry.text}
                >
                  <span className="font-mono-num text-[#7c6b54] mr-1">[{latestEntry.turn}]</span>
                  {latestEntry.text}
                </div>
              )
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

const VitalBar: React.FC<{
  label: string;
  value: number;
  max: number;
  color: string;
  textColor: string;
}> = ({ label, value, max, color, textColor }) => {
  const pct = Math.max(0, Math.min(100, (value / Math.max(1, max)) * 100));
  return (
    <div className="flex items-center gap-2 text-[10px]">
      <span className="w-6 text-[#bfb097] font-semibold shrink-0">{label}</span>
      <div className="flex-1 h-2 bg-[#251d15] rounded-sm overflow-hidden">
        <div
          className={`h-full ${color} transition-all duration-150`}
          style={{ width: `${pct}%` }}
        />
      </div>
      <span className={`w-12 text-right font-mono-num font-semibold shrink-0 ${textColor}`}>
        {value}/{max}
      </span>
    </div>
  );
};

const PanelBtn: React.FC<{
  icon: React.ReactNode;
  label: string;
  hotkey: string;
  badge?: string;
  badgeColor?: string;
  onClick: () => void;
}> = ({ icon, label, hotkey, badge, badgeColor = 'text-amber-300', onClick }) => (
  <button
    onClick={onClick}
    className="flex items-center gap-1 px-2 py-1 rounded text-[#d8c8ae] hover:bg-[#2a2016] hover:text-[#fbbf24] transition-colors cursor-pointer whitespace-nowrap"
  >
    {icon}
    <span className="hidden sm:inline font-medium">{label}</span>
    {badge ? (
      <span className={`font-mono-num text-[10px] font-bold ${badgeColor}`}>{badge}</span>
    ) : (
      <span className="font-mono-num text-[10px] text-[#8d7b63]">({hotkey})</span>
    )}
  </button>
);
