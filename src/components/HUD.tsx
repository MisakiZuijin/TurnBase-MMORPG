import React, { useEffect, useRef, useState } from 'react';
import {
  ActiveModal,
  LevelUpBannerEvent,
  MultiplayerChatMessage,
  MultiplayerInvite,
  MultiplayerPartyState,
  PlayerState,
  RemotePlayerState,
  SkillDef,
  WorldState,
} from '../types/game';
import { JOBS } from '../data/jobs';
import { ITEM_TEMPLATES } from '../data/items';
import {
  countItem,
  formatCountdownMmSs,
  formatRealTimeDuration,
  formatStatusBadge,
  getBaseNextExp,
  getChestRespawnRemainingLabel,
  getDerivedStats,
  getEffectiveSkill,
  getEquippedActionSlots,
  getInventoryMaxSlots,
  getResourceChargeStatus,
  getResourceRegenRemainingSec,
  getSkillLevel,
  getSkillRealTimeCooldownSec,
  isResourceReady,
  MAX_EQUIPPED_SKILLS,
  MAX_PLAYER_LEVEL,
  STATUS_LABELS,
} from '../engine/gameLogic';
import { getPlayerRegenState, getSubWeaponActiveSkillInfo } from '../engine/realtimeEngine';
import { resolveSkillAnimationSpec } from '../engine/skillAnimations';
import { calcDashRegenSec, isOreNodeKind, JOB_MAX_DASH_CHARGES, MAX_PARTY_TOTAL_MEMBERS } from '../data/balanceConfig';
import { renderMinimap } from '../engine/renderer';
import { getPlayerHeroSpriteKey, getSpriteDataUrl } from '../engine/sprites';
import { KeybindConfig, formatKeyCode } from '../engine/keybinds';
import { getActiveWorldEventDef } from '../data/worldEvents';
import { requestMobileLandscapeFullscreen } from '../hooks/useMobileLandscape';
import {
  Backpack,
  BookOpen,
  Check,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  CloudFog,
  CloudRain,
  Coins,
  Compass,
  Droplets,
  Flag,
  Flame,
  Hammer,
  Hand,
  HeartPulse,
  HelpCircle,
  Map as MapIcon,
  Maximize2,
  Menu,
  MessageSquare,
  Moon,
  Pickaxe,
  Save,
  ScrollText,
  Send,
  Settings,
  Shield,
  Skull,
  SlidersHorizontal,
  Sparkles,
  Sprout,
  Sun,
  Swords,
  Trash2,
  User,
  Users,
  Utensils,
  Volume2,
  VolumeX,
  Wind,
  X,
} from 'lucide-react';

interface HUDProps {
  player: PlayerState;
  world: WorldState;
  muted: boolean;
  keybinds: KeybindConfig;
  levelUpBanner?: LevelUpBannerEvent | null;
  targetingSkill: SkillDef | null;
  targetingThrowableId: string | null;
  mpConnected?: boolean;
  mpSelfId?: string | null;
  mpOnlineCount?: number;
  mpRemotePlayers?: RemotePlayerState[];
  mpParty?: MultiplayerPartyState | null;
  mpIncomingInvites?: MultiplayerInvite[];
  mpChatMessages?: MultiplayerChatMessage[];
  chatInputOpen?: boolean;
  onChatInputOpenChange?: (open: boolean) => void;
  onSendChat?: (channel: 'region' | 'party', text: string) => void;
  onRespondPartyInvite?: (partyId: string, accept: boolean) => void;
  onToggleMute: () => void;
  onSave: () => void;
  onOpenModal: (m: ActiveModal) => void;
  onBasicAttack: () => void;
  onSubWeaponSkill: () => void;
  onDash: () => void;
  onSelectSkill: (skill: SkillDef) => void;
  onUseQuickSlot: (templateId: string) => void;
  onAssignQuickSlot?: (slotIdx: number, templateId: string | null) => void;
  onSwapQuickSlots?: (fromIdx: number, toIdx: number) => void;
  onCancelTarget: () => void;
  onWaitTurn: () => void;
  isMobileTouch?: boolean;
}

type LogViewMode = 'closed' | 'compact' | 'expanded';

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
  levelUpBanner,
  targetingSkill,
  targetingThrowableId,
  mpConnected = false,
  mpSelfId = null,
  mpOnlineCount = 1,
  mpRemotePlayers = [],
  mpParty = null,
  mpIncomingInvites = [],
  mpChatMessages = [],
  chatInputOpen = false,
  onChatInputOpenChange,
  onSendChat,
  onRespondPartyInvite,
  onToggleMute,
  onSave,
  onOpenModal,
  onBasicAttack,
  onSubWeaponSkill,
  onDash,
  onSelectSkill,
  onUseQuickSlot,
  onAssignQuickSlot,
  onSwapQuickSlots,
  onCancelTarget,
  onWaitTurn,
  isMobileTouch = false,
}) => {
  const [menuOpen, setMenuOpen] = useState<boolean>(false);
  const [minimapOpen, setMinimapOpen] = useState<boolean>(() => !isMobileTouch);
  const [logTab, setLogTab] = useState<'action' | 'world'>('action');
  const [logMode, setLogMode] = useState<LogViewMode>(() => (isMobileTouch ? 'closed' : 'compact'));
  const [chatFilter, setChatFilter] = useState<'all' | 'region' | 'party'>('all');
  const [chatSendChannel, setChatSendChannel] = useState<'region' | 'party'>('region');
  const [chatDraft, setChatDraft] = useState<string>('');
  const [chatCollapsed, setChatCollapsed] = useState<boolean>(() => isMobileTouch);
  const chatInputRef = useRef<HTMLInputElement | null>(null);
  const chatScrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (isMobileTouch) {
      setMinimapOpen(false);
      setLogMode('closed');
      setChatCollapsed(true);
    }
  }, [isMobileTouch]);
  const [quickEditMode, setQuickEditMode] = useState<boolean>(false);
  const [pickerSlotIdx, setPickerSlotIdx] = useState<number | null>(null);
  const [dragSlotIdx, setDragSlotIdx] = useState<number | null>(null);
  const [worldEventOpen, setWorldEventOpen] = useState<boolean>(false);
  const [controlsHelpOpen, setControlsHelpOpen] = useState<boolean>(false);
  const [hoveredHotbar, setHoveredHotbar] = useState<
    | { kind: 'basic' }
    | { kind: 'sub' }
    | { kind: 'skill'; skill: SkillDef; keyLbl: string }
    | { kind: 'throwable'; templateId: string; keyLbl: string }
    | null
  >(null);
  const minimapRef = useRef<HTMLCanvasElement | null>(null);

  const activeWorldEvent = getActiveWorldEventDef(world.worldEvent?.id);
  const secLeftToday = Math.max(
    0,
    86400 - (world.hour * 3600 + world.minute * 60 + (world.second || 0))
  );
  const eventResetH = Math.floor(secLeftToday / 3600);
  const eventResetM = Math.floor((secLeftToday % 3600) / 60);
  const eventResetLabel =
    eventResetH > 0
      ? `${eventResetH}h ${String(eventResetM).padStart(2, '0')}m`
      : `${Math.max(1, eventResetM)}m`;

  const renderWorldEventIcon = (className = 'w-3 h-3 shrink-0') => {
    switch (activeWorldEvent.id) {
      case 'dense_fog':
        return <CloudFog className={className} style={{ color: activeWorldEvent.accentColor }} />;
      case 'monster_frenzy':
        return <Flame className={className} style={{ color: activeWorldEvent.accentColor }} />;
      case 'blood_eclipse':
        return <Moon className={className} style={{ color: activeWorldEvent.accentColor }} />;
      case 'fortunes_bounty':
        return <Coins className={className} style={{ color: activeWorldEvent.accentColor }} />;
      case 'astral_surge':
        return <Sparkles className={className} style={{ color: activeWorldEvent.accentColor }} />;
      case 'gale_winds':
        return <Wind className={className} style={{ color: activeWorldEvent.accentColor }} />;
      case 'iron_tempest':
        return <CloudRain className={className} style={{ color: activeWorldEvent.accentColor }} />;
      case 'harvest_blessing':
        return <Sprout className={className} style={{ color: activeWorldEvent.accentColor }} />;
      case 'cursed_miasma':
        return <Skull className={className} style={{ color: activeWorldEvent.accentColor }} />;
      case 'solar_radiance':
      default:
        return <Sun className={className} style={{ color: activeWorldEvent.accentColor }} />;
    }
  };

  const region = world.regions[player.regionId];
  const job = JOBS[player.activeJob];
  const jobProg = player.jobProgress[player.activeJob] || { level: 1, exp: 0, nextExp: 80 };
  const derived = getDerivedStats(player);
  const ow = keybinds.overworld;
  const bt = keybinds.battle;
  const quickSlotKeyCodes = [ow.quickSlot1, ow.quickSlot2, ow.quickSlot3, ow.quickSlot4];
  const skillKeyCodes = [bt.skill1, bt.skill2, bt.skill3, bt.skill4, bt.skill5, bt.skill6];

  useEffect(() => {
    if (minimapOpen && minimapRef.current) {
      const partyIds = new Set<string>(mpParty?.members.map((m) => m.id) || []);
      renderMinimap(minimapRef.current, region, player, mpRemotePlayers, partyIds);
    }
  }, [region, player, player.x, player.y, world.turn, minimapOpen, mpRemotePlayers, mpParty]);

  // Focus & expand HUD chat box automatically whenever Enter is pressed
  useEffect(() => {
    if (chatInputOpen) {
      setChatCollapsed(false);
      window.requestAnimationFrame(() => {
        chatInputRef.current?.focus();
      });
    }
  }, [chatInputOpen]);

  // Auto-scroll live HUD chat feed to newest message
  useEffect(() => {
    if (chatScrollRef.current) {
      chatScrollRef.current.scrollTop = chatScrollRef.current.scrollHeight;
    }
  }, [mpChatMessages.length, chatFilter, chatCollapsed]);

  const visibleChatMessages = mpChatMessages.filter((m) => {
    if (chatFilter === 'all') return true;
    if (chatFilter === 'party') return m.channel === 'party' || m.channel === 'system';
    return m.channel === 'region' || m.channel === 'system';
  });

  const handleSubmitHudChat = (e: React.FormEvent) => {
    e.preventDefault();
    let text = chatDraft.trim();
    if (!text) {
      chatInputRef.current?.blur();
      onChatInputOpenChange?.(false);
      return;
    }
    let targetChannel: 'region' | 'party' = chatSendChannel;
    if (text.toLowerCase().startsWith('/p ')) {
      targetChannel = 'party';
      text = text.slice(3).trim();
    } else if (text.toLowerCase().startsWith('/g ')) {
      targetChannel = 'region';
      text = text.slice(3).trim();
    }
    if (text) {
      onSendChat?.(targetChannel, text);
    }
    setChatDraft('');
    chatInputRef.current?.blur();
    onChatInputOpenChange?.(false);
  };

  const timeStr = `${String(world.hour).padStart(2, '0')}:${String(world.minute).padStart(2, '0')}:${String(world.second || 0).padStart(2, '0')}`;
  const regenState = getPlayerRegenState(player, region);

  const isOneTileAway = (x: number, y: number) =>
    Math.hypot(x - player.x, y - player.y) <= 1.75;
  const nearbyNpc = region.npcs.find((n) => isOneTileAway(n.x, n.y));
  const nearbyChest = !nearbyNpc ? region.chests.find((c) => !c.opened && isOneTileAway(c.x, c.y)) : undefined;
  const nearbyOpenedChest =
    !nearbyNpc && !nearbyChest
      ? region.chests.find((c) => c.opened && isOneTileAway(c.x, c.y))
      : undefined;
  const nearbyRes =
    !nearbyNpc && !nearbyChest
      ? region.resources.find((r) => isResourceReady(r) && isOneTileAway(r.x, r.y))
      : undefined;
  const nearbyDepletedRes =
    !nearbyNpc && !nearbyChest && !nearbyRes
      ? region.resources.find((r) => !isResourceReady(r) && isOneTileAway(r.x, r.y))
      : undefined;
  const nearbyResIsOre = nearbyRes ? nearbyRes.nodeCategory === 'ore' || isOreNodeKind(nearbyRes.kind) : false;
  const nearbyResCharges = nearbyRes ? getResourceChargeStatus(nearbyRes) : null;
  const nearbyDepletedCharges = nearbyDepletedRes ? getResourceChargeStatus(nearbyDepletedRes) : null;

  const nearbyInteractLabel = nearbyNpc
    ? 'Talk'
    : nearbyChest
      ? 'Open'
      : nearbyRes && nearbyResCharges
        ? `SPC ${nearbyResCharges.charges}/${nearbyResCharges.maxCharges}`
        : nearbyDepletedRes
          ? formatCountdownMmSs(getResourceRegenRemainingSec(nearbyDepletedRes))
          : 'Act';

  const nearbyInteractTitle = nearbyNpc
    ? `Press SPACE to talk to ${nearbyNpc.name}`
    : nearbyChest
      ? `Press SPACE to open Chest`
      : nearbyRes && nearbyResCharges
        ? `Press SPACE to ${nearbyResIsOre ? 'Mine' : 'Harvest'} ${nearbyRes.name} (-7.5% STM · ${nearbyResCharges.charges}/${nearbyResCharges.maxCharges}${
            nearbyResCharges.isRecovering && nearbyResCharges.nextChargeSec > 0
              ? ` · +1 in ${formatCountdownMmSs(nearbyResCharges.nextChargeSec)}`
              : ''
          })`
        : nearbyDepletedRes && nearbyDepletedCharges
          ? `${nearbyDepletedRes.name} depleted (0/${nearbyDepletedCharges.maxCharges} · +1 charge in ${formatCountdownMmSs(
              nearbyDepletedCharges.nextChargeSec
            )})`
          : `Press SPACE to Interact (Talk to NPC, Open Chest, Mine or Harvest)`;

  const hasNearbyInteract = !!(nearbyNpc || nearbyChest || nearbyRes);

  const activeQuests = player.quests.filter((q) => !q.claimed);
  const claimableQuests = activeQuests.filter((q) => q.completed);
  const trackedQuest = claimableQuests[0] || activeQuests[0] || null;

  const learnedSkillsCount = job.skills.filter((sk) => getSkillLevel(player, sk.id) > 0).length;
  const equippedActionSlots = getEquippedActionSlots(player);
  const equippedSkillsCount = equippedActionSlots.length;
  const bagMaxSlots = getInventoryMaxSlots(player);
  const bagUsedSlots = player.inventory.length;
  const activeLogList = logTab === 'action' ? world.actionLog : world.worldFeed;
  const latestEntry = activeLogList[0];

  const nextBaseExp = Math.max(1, getBaseNextExp(player.baseLevel));
  const baseExpPct =
    player.baseLevel >= MAX_PLAYER_LEVEL
      ? 100
      : Math.max(0, Math.min(100, (player.baseExp / nextBaseExp) * 100));

  const nextJobExp = Math.max(1, jobProg.nextExp || 80);
  const jobExpPct = Math.max(0, Math.min(100, (jobProg.exp / nextJobExp) * 100));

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

  const maxH = derived.maxHunger || player.maxHunger || 100;
  const maxT = derived.maxThirst || player.maxThirst || 100;
  const hPct = Math.max(0, Math.min(100, (player.hunger / maxH) * 100));
  const tPct = Math.max(0, Math.min(100, (player.thirst / maxT) * 100));

  const menuAlertCount =
    (player.statPoints > 0 ? 1 : 0) +
    ((player.skillPoints || 0) > 0 ? 1 : 0) +
    (claimableQuests.length > 0 ? 1 : 0);

  const handleMenuNav = (modal: ActiveModal) => {
    setMenuOpen(false);
    onOpenModal(modal);
  };

  return (
    <div className="fixed inset-0 z-20 pointer-events-none select-none">
      {/* === LEFT RAIL: Ultra-Slim Hero Vitals on Mobile | Full Vitals + Menu + Quick Rail on Desktop === */}
      <div
        className={`fixed top-2 flex flex-col items-start gap-1 ${
          isMobileTouch ? 'max-w-[164px]' : 'left-2 gap-1.5 max-w-[234px]'
        }`}
        style={isMobileTouch ? { left: 'max(0.5rem, env(safe-area-inset-left))' } : undefined}
      >
        {isMobileTouch ? (
          /* Mobile Landscape Ultra-Slim Hero Vitals Strip (~44px tall) */
          <div className="pointer-events-auto w-[156px] bg-[#120e0b]/84 backdrop-blur-[2px] border border-[#4a3927]/85 rounded-lg px-1.5 py-1 shadow-lg">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => onOpenModal('character')}
                aria-label="Open Character Stats"
                className="relative w-8 h-8 bg-[#1b1510] border border-[#5a452d] active:border-[#d4a24c] rounded flex items-center justify-center shrink-0"
              >
                <img
                  src={getSpriteDataUrl(getPlayerHeroSpriteKey(player))}
                  alt={player.name}
                  className="w-6 h-7 pixelated"
                />
                {player.statPoints > 0 && (
                  <span className="absolute -top-1 -right-1 w-3.5 h-3.5 rounded-full bg-amber-500 text-[#120d08] font-mono-num text-[8px] font-extrabold flex items-center justify-center">
                    +
                  </span>
                )}
              </button>
              <div className="min-w-0 flex-1 space-y-0.5">
                <div className="flex items-center justify-between gap-1 leading-none">
                  <span className="font-display font-bold text-[10.5px] text-[#f7ebd4] truncate">
                    {player.name}
                  </span>
                  <span className="font-mono-num text-[9px] font-bold text-amber-300 shrink-0">
                    Lv.{player.baseLevel}
                  </span>
                </div>
                {/* HP bar with crisp inline reading */}
                <div className="relative h-2.5 bg-[#251d15] rounded-sm overflow-hidden">
                  <div
                    className="h-full bg-red-600 transition-all duration-150"
                    style={{ width: `${Math.max(0, Math.min(100, (player.hp / Math.max(1, player.maxHp)) * 100))}%` }}
                  />
                  <span className="absolute inset-0 flex items-center justify-center font-mono-num text-[8px] font-bold text-white drop-shadow">
                    {player.hp}/{player.maxHp}
                  </span>
                </div>
                {/* MP + ST split slim bars */}
                <div className="grid grid-cols-2 gap-1">
                  <div
                    className="h-1.5 bg-[#251d15] rounded-sm overflow-hidden"
                    title={`MP: ${Math.round(player.mp)} / ${player.maxMp}`}
                  >
                    <div
                      className="h-full bg-blue-600 transition-all duration-150"
                      style={{ width: `${Math.max(0, Math.min(100, (player.mp / Math.max(1, player.maxMp)) * 100))}%` }}
                    />
                  </div>
                  <div
                    className="h-1.5 bg-[#251d15] rounded-sm overflow-hidden"
                    title={`STM: ${Math.round(player.stamina)} / ${player.maxStamina}`}
                  >
                    <div
                      className="h-full bg-emerald-500 transition-all duration-150"
                      style={{ width: `${Math.max(0, Math.min(100, (player.stamina / Math.max(1, player.maxStamina)) * 100))}%` }}
                    />
                  </div>
                </div>
                {/* Hunger + Thirst split slim bars (same compact style as MP & STM) */}
                <div className="grid grid-cols-2 gap-1">
                  <div
                    className="h-1.5 bg-[#251d15] rounded-sm overflow-hidden"
                    title={`Hunger: ${Math.round(player.hunger)} / ${maxH}`}
                  >
                    <div
                      className={`h-full transition-all duration-150 ${
                        hPct < 25 ? 'bg-orange-500 animate-pulse' : 'bg-amber-500'
                      }`}
                      style={{ width: `${hPct}%` }}
                    />
                  </div>
                  <div
                    className="h-1.5 bg-[#251d15] rounded-sm overflow-hidden"
                    title={`Thirst: ${Math.round(player.thirst)} / ${maxT}`}
                  >
                    <div
                      className={`h-full transition-all duration-150 ${
                        tPct < 25 ? 'bg-rose-500 animate-pulse' : 'bg-cyan-400'
                      }`}
                      style={{ width: `${tPct}%` }}
                    />
                  </div>
                </div>
              </div>
            </div>
            {/* Conditional compact DoT alert line (poison / burn / bleed) */}
            {player.statuses.some((s) => s.type === 'poison' || s.type === 'burn' || s.type === 'bleed') && (
              <div className="mt-1 pt-0.5 border-t border-[#292017] flex items-center gap-1.5 text-[8.5px] font-semibold leading-none">
                {player.statuses
                  .filter((s) => s.type === 'poison' || s.type === 'burn' || s.type === 'bleed')
                  .slice(0, 3)
                  .map((st, idx) => (
                    <span key={`${st.type}_${idx}`} className="text-rose-400 uppercase font-mono-num">
                      !{st.type}
                    </span>
                  ))}
              </div>
            )}
          </div>
        ) : (
        /* Desktop 1. Legible Hero Vitals Card */
        <div className="pointer-events-auto w-[222px] bg-[#120e0b]/92 backdrop-blur-[2px] border border-[#4a3927] rounded-md px-2.5 py-2 shadow-lg space-y-1.5">
          {/* Single-row clean identity */}
          <div className="flex items-center gap-2">
            <button
              onClick={() => onOpenModal('character')}
              title={`Character Stats (${formatKeyCode(ow.openCharacter)})`}
              className="w-8 h-9 bg-[#1b1510] border border-[#523f2a] hover:border-[#d4a24c] rounded flex items-center justify-center shrink-0 cursor-pointer transition-colors"
            >
              <img
                src={getSpriteDataUrl(getPlayerHeroSpriteKey(player))}
                alt={player.name}
                className="w-6 h-7 pixelated"
              />
            </button>
            <div className="min-w-0 flex-1 leading-tight">
              <div className="flex items-center justify-between gap-1">
                <span className="font-display font-bold text-xs text-[#f7ebd4] truncate">
                  {player.name}
                </span>
                <span
                  title="Global Main Level (never resets when switching Jobs)"
                  className="font-mono-num text-[10px] font-bold text-amber-300 shrink-0"
                >
                  MLv.{player.mainLevel || player.baseLevel}
                </span>
              </div>
              <div className="text-[10.5px] text-[#d4a24c] truncate mt-0.5">
                {job.name}{' '}
                <span className="font-mono-num text-[#a69378]">
                  Lv.{player.baseLevel} · J{jobProg.level}
                </span>
              </div>
            </div>
          </div>

          {/* Crisp HP / MP / STM bars */}
          <div className="space-y-1 pt-1 border-t border-[#2c2218]">
            <SlimVitalBar label="HP" value={player.hp} max={player.maxHp} color="bg-red-600" textColor="text-red-200" />
            {(() => {
              const activeDots = player.statuses.filter(
                (s) => s.type === 'poison' || s.type === 'burn' || s.type === 'bleed'
              );
              if (activeDots.length === 0) return null;
              const totalDot = activeDots.reduce((sum, s) => sum + Math.max(2, s.power), 0);
              const label = activeDots.map((s) => s.type.toUpperCase()).join(' + ');
              return (
                <div className="flex items-center justify-between px-1.5 py-0.5 rounded bg-rose-950/85 border border-rose-500/70 text-[9.5px] font-mono-num text-rose-200">
                  <span className="font-bold truncate">! {label}</span>
                  <span className="font-bold text-rose-300 shrink-0">-{totalDot}/1.5s</span>
                </div>
              );
            })()}
            <SlimVitalBar label="MP" value={player.mp} max={player.maxMp} color="bg-blue-600" textColor="text-blue-200" />
            <SlimVitalBar label="ST" value={player.stamina} max={player.maxStamina} color="bg-emerald-600" textColor="text-emerald-200" />
          </div>

          {/* Compact single-line Hunger & Thirst + Live Regen Status */}
          <div className="grid grid-cols-2 gap-2 pt-1 border-t border-[#2c2218] text-[9.5px] font-mono-num">
            <div className="flex items-center gap-1" title={`Hunger: ${Math.round(player.hunger)} / ${maxH}`}>
              <Utensils className={`w-2.5 h-2.5 shrink-0 ${hPct < 25 ? 'text-orange-400' : 'text-amber-400'}`} />
              <div className="flex-1 h-1 bg-[#241c14] rounded-sm overflow-hidden">
                <div
                  className={`h-full ${hPct < 25 ? 'bg-orange-500' : 'bg-amber-600'}`}
                  style={{ width: `${hPct}%` }}
                />
              </div>
              <span className={hPct < 25 ? 'text-orange-300 font-bold' : 'text-[#cbbba0]'}>
                {Math.round(player.hunger)}
              </span>
            </div>

            <div className="flex items-center gap-1" title={`Thirst: ${Math.round(player.thirst)} / ${maxT}`}>
              <Droplets className={`w-2.5 h-2.5 shrink-0 ${tPct < 25 ? 'text-rose-400' : 'text-sky-400'}`} />
              <div className="flex-1 h-1 bg-[#241c14] rounded-sm overflow-hidden">
                <div
                  className={`h-full ${tPct < 25 ? 'bg-rose-500' : 'bg-sky-600'}`}
                  style={{ width: `${tPct}%` }}
                />
              </div>
              <span className={tPct < 25 ? 'text-rose-300 font-bold' : 'text-[#cbbba0]'}>
                {Math.round(player.thirst)}
              </span>
            </div>
          </div>

          {/* Live Out-of-Combat Regen / Campfire 2.5x + Auto-Potion Indicator (Desktop full view) */}
          {true && (
            <div className="flex items-center justify-between gap-1 pt-0.5 border-t border-[#292017] text-[9px] font-mono-num">
              <span className="flex items-center gap-1 truncate">
                <HeartPulse
                  className={`w-2.5 h-2.5 shrink-0 ${
                    regenState.inCombat
                      ? 'text-rose-400'
                      : regenState.campfireBoost
                        ? 'text-amber-300'
                        : 'text-emerald-400'
                  }`}
                />
                {regenState.inCombat ? (
                  <span className="text-rose-300 truncate">
                    Combat · {regenState.remainingSec.toFixed(1)}s
                  </span>
                ) : regenState.campfireBoost ? (
                  <span className="text-amber-300 font-bold truncate">Campfire 2.5x</span>
                ) : (
                  <span className="text-emerald-300 truncate">Regen Active</span>
                )}
              </span>
              <button
                onClick={() => onOpenModal('settings')}
                title={`Auto-Potion Settings (HP: ${player.autoPotion?.hpEnabled ? `${player.autoPotion.hpThresholdPct}%` : 'OFF'} · MP: ${player.autoPotion?.mpEnabled ? `${player.autoPotion.mpThresholdPct}%` : 'OFF'} · Cure: ${player.autoPotion?.cureEnabled !== false ? 'ON' : 'OFF'})`}
                className={`px-1 py-px rounded border text-[8px] font-bold shrink-0 cursor-pointer transition-colors ${
                  player.autoPotion?.hpEnabled || player.autoPotion?.mpEnabled || player.autoPotion?.cureEnabled !== false
                    ? 'border-emerald-600/60 bg-emerald-950/50 text-emerald-300 hover:border-emerald-400'
                    : 'border-[#33271b] bg-[#16110c] text-[#7c6b54] hover:text-[#cbbba0]'
                }`}
              >
                {player.autoPotion?.hpEnabled || player.autoPotion?.mpEnabled || player.autoPotion?.cureEnabled !== false ? 'AUTO POT' : 'POT OFF'}
              </button>
            </div>
          )}

          {/* Non-clickable Shift Dash Charge Indicator (Desktop only; Mobile shows charges directly on Dash button) */}
          {!isMobileTouch && (() => {
            const maxDash = JOB_MAX_DASH_CHARGES[player.activeJob] || 1;
            const charges = player.dashCharges ?? maxDash;
            const dashRegenSec = calcDashRegenSec(derived.speed);
            const dashRem = charges < maxDash ? Math.max(0.1, dashRegenSec - (player.dashRegenAccum || 0)) : 0;
            const dashKeyLbl = formatKeyCode(ow.dash || 'ShiftLeft');
            return (
              <div
                className="flex items-center justify-between gap-1 pt-0.5 border-t border-[#292017] text-[9px] font-mono-num"
                title={`Press [${dashKeyLbl}] to Dash (${charges}/${maxDash} · Regen ${dashRegenSec.toFixed(1)}s/charge)`}
              >
                <span className="flex items-center gap-1 text-cyan-300/90">
                  <Wind className="w-2.5 h-2.5 shrink-0" />
                  <span>Dash [{dashKeyLbl}]</span>
                </span>
                <span className="flex items-center gap-1">
                  {Array.from({ length: maxDash }).map((_, i) => (
                    <span
                      key={i}
                      className={`w-2.5 h-1.5 rounded-sm ${i < charges ? 'bg-cyan-300' : 'bg-[#2a231c]'}`}
                    />
                  ))}
                  {dashRem > 0 && (
                    <span className="text-[8.5px] text-cyan-200/85 ml-0.5">{dashRem.toFixed(1)}s</span>
                  )}
                </span>
              </div>
            );
          })()}

          {/* Compact inline alerts & statuses (only shown when active) */}
          {(player.statuses.length > 0 ||
            derived.isHungry ||
            derived.isThirsty ||
            player.statPoints > 0 ||
            (player.skillPoints || 0) > 0 ||
            derived.gearPenalties.length > 0) && (
            <div className="pt-0.5 border-t border-[#292017] flex flex-wrap gap-x-1.5 gap-y-0.5 text-[9px]">
              {player.statPoints > 0 && (
                <button
                  onClick={() => onOpenModal('character')}
                  className="text-amber-300 hover:underline cursor-pointer font-bold"
                >
                  +{player.statPoints} Stat
                </button>
              )}
              {(player.skillPoints || 0) > 0 && (
                <button
                  onClick={() => onOpenModal('jobs')}
                  className="text-sky-300 hover:underline cursor-pointer font-bold"
                >
                  +{player.skillPoints} SP
                </button>
              )}
              {derived.gearPenalties.length > 0 && (
                <button
                  onClick={() => onOpenModal('inventory')}
                  title={derived.gearPenalties.join(' | ')}
                  className="text-rose-400 hover:underline cursor-pointer font-semibold"
                >
                  Penalty ({derived.gearPenalties.length})
                </button>
              )}
              {derived.isHungry && <span className="text-orange-400 font-semibold">Hungry</span>}
              {derived.isThirsty && <span className="text-sky-400 font-semibold">Thirsty</span>}
              {player.statuses.map((st, idx) => {
                const meta = STATUS_LABELS[st.type];
                return (
                  <span key={`${st.type}_${idx}`} style={{ color: meta.color }} className="font-mono-num font-medium">
                    {formatStatusBadge(st)}
                  </span>
                );
              })}
            </div>
          )}

          {/* Unified Mixed Party Strip (Online Human Players + Hired NPCs up to 3 total) */}
          {(() => {
            const humanMates = (mpParty?.members || []).filter((m) => m.id !== mpSelfId);
            const onlinePlayerCount = Math.max(1, mpParty?.members.length || 1);
            const maxActiveNpcSlots = Math.max(0, MAX_PARTY_TOTAL_MEMBERS - onlinePlayerCount);
            let npcSlotIdx = 0;
            if (humanMates.length === 0 && player.allies.length === 0) return null;
            return (
              <button
                onClick={() => onOpenModal('party')}
                title="Open Party & Online Players (P) — Mix up to 3 Players & NPCs"
                className="w-full text-left pt-0.5 border-t border-[#292017] space-y-0.5 hover:bg-[#1d1711] rounded-sm transition-colors cursor-pointer"
              >
                {humanMates.map((m) => (
                  <div key={m.id} className="flex items-center justify-between text-[9px] text-emerald-200 gap-1">
                    <span className="truncate font-semibold">
                      ★ {m.name}
                      {m.regionId !== player.regionId && (
                        <span className="text-[#8e7c64] font-normal"> · Away</span>
                      )}
                    </span>
                    <span className={`font-mono-num shrink-0 ${m.hp <= 0 ? 'text-rose-400 font-bold' : 'text-emerald-300'}`}>
                      {m.hp <= 0 ? 'KO' : `${m.hp}/${m.maxHp}`}
                    </span>
                  </div>
                ))}
                {player.allies.map((al) => {
                  const isStandby =
                    al.kind === 'party_npc' && npcSlotIdx++ >= maxActiveNpcSlots;
                  return (
                    <div
                      key={al.id}
                      className={`flex items-center justify-between text-[9px] ${
                        isStandby ? 'text-[#7c6c56] opacity-70' : 'text-[#d5c6ad]'
                      }`}
                    >
                      <span className={`truncate ${al.hp <= 0 ? 'text-rose-300/75 line-through' : ''}`}>
                        {al.name}
                      </span>
                      <span
                        className={`font-mono-num shrink-0 ${
                          isStandby
                            ? 'text-[#8e7c64]'
                            : al.hp <= 0
                              ? 'text-rose-400 font-bold'
                              : 'text-sky-300'
                        }`}
                      >
                        {isStandby
                          ? 'Standby'
                          : al.hp <= 0
                            ? `KO ${Math.ceil(al.reviveTimer || 0)}s`
                            : `${al.hp}/${al.maxHp}${al.turnsRemaining !== undefined ? `·${Math.ceil(al.turnsRemaining)}s` : ''}`}
                      </span>
                    </div>
                  );
                })}
              </button>
            );
          })()}
        </div>
        )}

        {/* 2. Collapsible Left-Corner Hero Menu (Desktop only; Mobile consolidates all menus & tools into Top-Right Hub) */}
        {!isMobileTouch && (
        <div className="pointer-events-auto relative">
          <button
            onClick={() => setMenuOpen((v) => !v)}
            title={menuOpen ? 'Hide Menu' : 'Show Hero Menu (Hero, Bag, Skills, Craft, Quests, Map)'}
            className={`flex items-center gap-1.5 px-2.5 py-1 rounded border text-[11px] font-semibold shadow-md transition-colors cursor-pointer whitespace-nowrap ${
              menuOpen
                ? 'bg-[#281e14]/95 border-[#d4a24c] text-[#fbbf24]'
                : 'bg-[#120e0b]/88 border-[#463625] text-[#e5d5b7] hover:border-[#d4a24c] hover:text-[#fbbf24]'
            }`}
          >
            {menuOpen ? <X className="w-3.5 h-3.5" /> : <Menu className="w-3.5 h-3.5" />}
            <span>Menu</span>
            {!menuOpen && menuAlertCount > 0 && (
              <span className="font-mono-num text-[9px] px-1 py-px rounded bg-amber-500/25 text-amber-300 border border-amber-500/40">
                {menuAlertCount}
              </span>
            )}
            <ChevronRight
              className={`w-3 h-3 text-[#9e8c72] transition-transform duration-150 ${
                menuOpen ? 'rotate-180 text-[#fbbf24]' : ''
              }`}
            />
          </button>

          {/* Expanded Menu Drawer (pops out neatly to the right so vertical quick items stay put) */}
          {menuOpen && (
            <div className="absolute left-full top-0 ml-1.5 w-44 bg-[#120e0b]/95 backdrop-blur-[2px] border border-[#59442d] rounded p-1 shadow-xl space-y-0.5 z-20">
              <MenuDrawerBtn
                icon={<User className="w-3.5 h-3.5" />}
                label="Hero"
                hotkey={formatKeyCode(ow.openCharacter)}
                badge={player.statPoints > 0 ? `+${player.statPoints}` : undefined}
                onClick={() => handleMenuNav('character')}
              />
              <MenuDrawerBtn
                icon={<Backpack className="w-3.5 h-3.5" />}
                label="Bag"
                hotkey={formatKeyCode(ow.openInventory)}
                badge={`${bagUsedSlots}/${bagMaxSlots}`}
                badgeColor={bagUsedSlots >= bagMaxSlots ? 'text-rose-400' : 'text-emerald-300'}
                onClick={() => handleMenuNav('inventory')}
              />
              <MenuDrawerBtn
                icon={<BookOpen className="w-3.5 h-3.5" />}
                label="Skills"
                hotkey={formatKeyCode(ow.openSkills)}
                badge={
                  (player.skillPoints || 0) > 0
                    ? `${player.skillPoints} SP`
                    : `${equippedSkillsCount}/${MAX_EQUIPPED_SKILLS}`
                }
                badgeColor={(player.skillPoints || 0) > 0 ? 'text-sky-300' : 'text-[#9e8c72]'}
                title={`Skills & Passives (${learnedSkillsCount}/${job.skills.length} unlocked)`}
                onClick={() => handleMenuNav('jobs')}
              />
              <MenuDrawerBtn
                icon={<Hammer className="w-3.5 h-3.5" />}
                label="Craft"
                hotkey={formatKeyCode(ow.openCrafting)}
                onClick={() => handleMenuNav('crafting')}
              />
              <MenuDrawerBtn
                icon={<ScrollText className="w-3.5 h-3.5" />}
                label="Quests"
                hotkey={formatKeyCode(ow.openQuests)}
                badge={
                  claimableQuests.length > 0
                    ? `${claimableQuests.length}!`
                    : activeQuests.length > 0
                      ? String(activeQuests.length)
                      : undefined
                }
                badgeColor={claimableQuests.length > 0 ? 'text-emerald-300' : 'text-amber-300'}
                onClick={() => handleMenuNav('quests')}
              />
              <MenuDrawerBtn
                icon={<Users className="w-3.5 h-3.5" />}
                label="Party & Players"
                hotkey="P"
                badge={
                  mpIncomingInvites.length > 0
                    ? `${mpIncomingInvites.length}!`
                    : mpOnlineCount > 1
                      ? `${mpOnlineCount} on`
                      : undefined
                }
                badgeColor={mpIncomingInvites.length > 0 ? 'text-amber-300' : 'text-emerald-300'}
                onClick={() => handleMenuNav('party')}
              />
              <MenuDrawerBtn
                icon={<Compass className="w-3.5 h-3.5" />}
                label="World Map"
                hotkey={formatKeyCode(ow.openWorldMap)}
                onClick={() => handleMenuNav('worldmap')}
              />
            </div>
          )}
        </div>
        )}

        {/* 3. Vertical Quick-Use Items + Context Actions (Desktop Left Side; Mobile uses bottom-left/right thumb clusters) */}
        {!isMobileTouch && (
        <div className="relative pointer-events-auto flex flex-col items-center gap-1 bg-[#120e0b]/86 backdrop-blur-[2px] border border-[#463625] rounded p-1 shadow-md">
          {player.quickSlots.map((tplId, idx) => {
            const tpl = tplId ? ITEM_TEMPLATES[tplId] : null;
            const qty = tplId ? countItem(player, tplId) : 0;
            const keyLbl = formatKeyCode(quickSlotKeyCodes[idx] || `Digit${idx + 5}`);
            const isPicking = pickerSlotIdx === idx;
            const isDragTarget = dragSlotIdx !== null && dragSlotIdx !== idx;
            return (
              <button
                key={idx}
                draggable={Boolean(onSwapQuickSlots)}
                onDragStart={(e) => {
                  setDragSlotIdx(idx);
                  e.dataTransfer.effectAllowed = 'move';
                }}
                onDragOver={(e) => {
                  if (dragSlotIdx !== null && dragSlotIdx !== idx) e.preventDefault();
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  if (dragSlotIdx !== null && dragSlotIdx !== idx) {
                    onSwapQuickSlots?.(dragSlotIdx, idx);
                  }
                  setDragSlotIdx(null);
                }}
                onDragEnd={() => setDragSlotIdx(null)}
                onContextMenu={(e) => {
                  e.preventDefault();
                  setPickerSlotIdx((prev) => (prev === idx ? null : idx));
                }}
                onClick={() => {
                  if (quickEditMode || !tpl || qty <= 0) {
                    setPickerSlotIdx((prev) => (prev === idx ? null : idx));
                    return;
                  }
                  if (tplId) onUseQuickSlot(tplId);
                }}
                title={
                  tpl
                    ? `[${keyLbl}] ${tpl.name} (${qty}) — Left-click: Use · Right-click or Drag: Edit/Move Slot`
                    : `[${keyLbl}] Empty Quick-Slot — Click to place any consumable`
                }
                className={`relative w-9 h-9 rounded border flex items-center justify-center transition-colors cursor-pointer ${
                  isPicking
                    ? 'bg-[#2c2114] border-amber-400 ring-1 ring-amber-400/50'
                    : isDragTarget
                      ? 'bg-[#1c1611] border-amber-500/70 border-dashed'
                      : quickEditMode
                        ? 'bg-[#221a12] border-amber-600/70 hover:border-amber-400'
                        : !tpl || qty <= 0
                          ? 'bg-[#0f0c0a] border-[#2e241b] opacity-65 hover:opacity-100 hover:border-[#8a6c45]'
                          : 'bg-[#1c1611] border-[#4b3b29] hover:border-[#d4a24c] hover:bg-[#281f17]'
                }`}
              >
                <span className="absolute top-0 left-0.5 text-[8px] font-mono-num text-[#9f8d73] leading-none pt-0.5">
                  {keyLbl}
                </span>
                {tpl ? (
                  <>
                    <img
                      src={getSpriteDataUrl(tpl.spriteKey)}
                      alt={tpl.name}
                      className={`w-5 h-5 pixelated ${qty <= 0 ? 'opacity-40 grayscale' : ''}`}
                    />
                    <span
                      className={`absolute bottom-0 right-0.5 text-[9px] font-mono-num font-bold leading-none pb-0.5 ${
                        qty <= 0 ? 'text-rose-400' : 'text-[#f7ebd4]'
                      }`}
                    >
                      {qty}
                    </span>
                    {(() => {
                      const itemCd = tpl.throwable
                        ? player.throwableCd || 0
                        : tpl.category === 'potion'
                          ? player.potionCd || 0
                          : 0;
                      if (itemCd <= 0.05) return null;
                      return (
                        <div className="absolute inset-0 bg-black/72 rounded flex items-center justify-center font-mono-num text-[9.5px] font-bold text-amber-300">
                          {itemCd.toFixed(1)}s
                        </div>
                      );
                    })()}
                  </>
                ) : (
                  <span className="text-[11px] font-bold text-[#6e5d49]">+</span>
                )}
              </button>
            );
          })}

          {/* Toggle Quick-Slot Edit Mode */}
          {onAssignQuickSlot && (
            <button
              onClick={() => {
                setQuickEditMode((v) => {
                  const next = !v;
                  if (!next) setPickerSlotIdx(null);
                  return next;
                });
              }}
              title="Arrange or assign Consumables to any sidebar slot (or right-click / drag slots)"
              className={`w-9 py-0.5 rounded border flex items-center justify-center cursor-pointer transition-colors ${
                quickEditMode || pickerSlotIdx !== null
                  ? 'border-amber-500 bg-amber-950/75 text-amber-200'
                  : 'border-[#33271b] bg-[#14100c] hover:border-[#6e573b] text-[#9e8b70]'
              }`}
            >
              <SlidersHorizontal className="w-3 h-3" />
            </button>
          )}

          {/* Quick-Slot Picker Popover (choose any consumable for this exact slot, swap order, or clear) */}
          {pickerSlotIdx !== null && onAssignQuickSlot && (() => {
            const slotIdx = pickerSlotIdx;
            const currentTplId = player.quickSlots[slotIdx] ?? null;
            const keyLbl = formatKeyCode(quickSlotKeyCodes[slotIdx] || `Digit${slotIdx + 5}`);
            const seen = new Set<string>();
            const usableItems = player.inventory.filter((inst) => {
              if (seen.has(inst.templateId)) return false;
              const t = ITEM_TEMPLATES[inst.templateId];
              if (!t) return false;
              const ok =
                t.category === 'potion' ||
                t.category === 'food' ||
                t.category === 'drink' ||
                t.category === 'utility';
              if (ok) seen.add(inst.templateId);
              return ok;
            });
            return (
              <div className="absolute left-full top-0 ml-1.5 z-40 w-56 bg-[#14100c]/96 backdrop-blur-sm border border-[#5a452d] rounded-md shadow-2xl p-2 text-left">
                <div className="flex items-center justify-between gap-1 pb-1.5 mb-1.5 border-b border-[#34281b]">
                  <span className="text-[11px] font-bold text-[#f4e4c7]">
                    Slot [{keyLbl}]
                  </span>
                  <div className="flex items-center gap-0.5">
                    {onSwapQuickSlots && slotIdx > 0 && (
                      <button
                        onClick={() => {
                          onSwapQuickSlots(slotIdx, slotIdx - 1);
                          setPickerSlotIdx(slotIdx - 1);
                        }}
                        title="Move Up"
                        className="p-0.5 rounded bg-[#221a12] hover:bg-[#33271b] text-[#cbb89a] cursor-pointer"
                      >
                        <ChevronUp className="w-3 h-3" />
                      </button>
                    )}
                    {onSwapQuickSlots && slotIdx < player.quickSlots.length - 1 && (
                      <button
                        onClick={() => {
                          onSwapQuickSlots(slotIdx, slotIdx + 1);
                          setPickerSlotIdx(slotIdx + 1);
                        }}
                        title="Move Down"
                        className="p-0.5 rounded bg-[#221a12] hover:bg-[#33271b] text-[#cbb89a] cursor-pointer"
                      >
                        <ChevronDown className="w-3 h-3" />
                      </button>
                    )}
                    {currentTplId && (
                      <button
                        onClick={() => {
                          onAssignQuickSlot(slotIdx, null);
                          setPickerSlotIdx(null);
                        }}
                        title="Clear this slot"
                        className="p-0.5 rounded bg-rose-950/60 hover:bg-rose-900/70 text-rose-300 cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    )}
                    <button
                      onClick={() => setPickerSlotIdx(null)}
                      title="Close"
                      className="p-0.5 rounded hover:bg-[#2a2016] text-[#9c896d] cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                </div>
                <div className="max-h-48 overflow-y-auto space-y-1 pr-0.5">
                  {usableItems.length === 0 ? (
                    <div className="text-[10px] text-[#8d7b63] py-3 text-center">
                      No consumables in your bag.
                    </div>
                  ) : (
                    usableItems.map((inst) => {
                      const t = ITEM_TEMPLATES[inst.templateId];
                      if (!t) return null;
                      const qty = countItem(player, inst.templateId);
                      const assignedIdx = player.quickSlots.indexOf(inst.templateId);
                      const isHere = assignedIdx === slotIdx;
                      return (
                        <button
                          key={inst.templateId}
                          onClick={() => {
                            onAssignQuickSlot(slotIdx, inst.templateId);
                            setPickerSlotIdx(null);
                          }}
                          className={`w-full flex items-center gap-2 px-1.5 py-1 rounded border text-left transition-colors cursor-pointer ${
                            isHere
                              ? 'bg-amber-950/50 border-amber-600/70 text-amber-100'
                              : 'bg-[#1b1510] border-[#2e241a] hover:border-[#b98a42] text-[#e6d7bc]'
                          }`}
                        >
                          <img
                            src={getSpriteDataUrl(t.spriteKey)}
                            alt={t.name}
                            className="w-5 h-5 pixelated shrink-0"
                          />
                          <div className="min-w-0 flex-1">
                            <div className="text-[11px] font-semibold truncate">{t.name}</div>
                            <div className="text-[9px] text-[#9b896f] font-mono-num">
                              x{qty}
                              {assignedIdx >= 0
                                ? ` · In [${formatKeyCode(quickSlotKeyCodes[assignedIdx] || `Digit${assignedIdx + 5}`)}]`
                                : ''}
                            </div>
                          </div>
                        </button>
                      );
                    })
                  )}
                </div>
                <div className="mt-1.5 pt-1 border-t border-[#2c2217] text-[9px] text-[#8b7a63]">
                  Tip: Drag slots to reorder, or right-click any slot.
                </div>
              </div>
            );
          })()}

          <div className="w-6 h-px bg-[#382b1d] my-0.5" />

          {/* Context-Aware Interact (Talk / Open Chest / Mine / Harvest) */}
          <button
            onClick={onWaitTurn}
            title={nearbyInteractTitle}
            className={`w-9 py-1 rounded border flex flex-col items-center justify-center cursor-pointer transition-colors ${
              hasNearbyInteract
                ? 'border-amber-400 bg-amber-950/80 hover:bg-amber-900/85 text-amber-100 shadow-[0_0_10px_rgba(245,158,11,0.3)]'
                : 'border-[#4b3b29] bg-[#1c1611] hover:bg-[#2a2118] hover:border-[#d4a24c] text-[#e2d3ba]'
            }`}
          >
            {nearbyRes ? (
              nearbyResIsOre ? (
                <Pickaxe className="w-3.5 h-3.5 text-amber-300" />
              ) : (
                <Sprout className="w-3.5 h-3.5 text-emerald-300" />
              )
            ) : (
              <Hand className={`w-3.5 h-3.5 ${hasNearbyInteract ? 'text-amber-300' : 'text-amber-300/75'}`} />
            )}
            <span className="text-[8px] font-bold leading-none mt-0.5 truncate max-w-[32px]">
              {nearbyInteractLabel}
            </span>
          </button>
        </div>
        )}
      </div>

      {/* === TOP-CENTER: Slim Region Header / Level-Up Banner / Targeting Prompt === */}
      <div
        className={`fixed top-2 left-1/2 -translate-x-1/2 flex flex-col items-center w-full px-1 ${
          isMobileTouch ? 'max-w-[min(320px,calc(100vw-360px))]' : 'max-w-[min(420px,calc(100vw-460px))]'
        }`}
      >
        {levelUpBanner ? (
          <div className="pointer-events-none flex flex-col items-center animate-bounce">
            <div
              className={`px-5 py-1.5 rounded border-2 shadow-2xl backdrop-blur-sm ${
                levelUpBanner.kind === 'job'
                  ? 'bg-sky-950/92 border-cyan-300 text-cyan-100 shadow-cyan-500/40'
                  : 'bg-amber-950/92 border-amber-300 text-amber-100 shadow-amber-500/40'
              }`}
            >
              <div className="font-display text-sm sm:text-base font-extrabold tracking-wider text-center">
                {levelUpBanner.label}
              </div>
              <div className="text-[10px] font-mono-num text-center opacity-90">
                {levelUpBanner.subtitle}
              </div>
            </div>
          </div>
        ) : targetingSkill || targetingThrowableId ? (
          <div className="pointer-events-auto flex items-center gap-2.5 px-3 py-1 bg-[#23190f]/95 border border-[#d4a24c] rounded text-xs text-[#fef3d6] shadow-lg">
            <span>
              Targeting:{' '}
              <strong>
                {targetingSkill?.name || ITEM_TEMPLATES[targetingThrowableId || '']?.name}
              </strong>{' '}
              — Click a tile
            </span>
            <button
              onClick={onCancelTarget}
              className="px-2 py-0.5 bg-[#3c2d1d] hover:bg-[#4e3b26] rounded text-[#f3e6cf] cursor-pointer whitespace-nowrap"
            >
              Cancel (Esc)
            </button>
          </div>
        ) : isMobileTouch ? (
          /* Mobile Landscape: Ultra-Slim Single-Line Region + Clock + World Event Pill */
          <button
            type="button"
            onClick={() => setWorldEventOpen((v) => !v)}
            className="pointer-events-auto flex items-center justify-center gap-1.5 px-2.5 py-1 bg-[#120e0b]/80 backdrop-blur-[2px] border border-[#463625]/85 rounded-full shadow-md text-[10px] leading-none max-w-full"
          >
            <span className="font-display font-bold text-[#f7ebd4] truncate">{region.name}</span>
            {region.dungeonFloor && region.dungeonMaxFloors && (
              <span className="font-mono-num font-bold text-amber-300 shrink-0">
                F{region.dungeonFloor}
              </span>
            )}
            <span className="text-[#8e7c64]">·</span>
            <span className="font-mono-num text-[#cbbba0] shrink-0">{timeStr}</span>
            <span className="text-[#8e7c64]">·</span>
            {renderWorldEventIcon('w-3 h-3 shrink-0')}
          </button>
        ) : (
          <div className="pointer-events-auto bg-[#120e0b]/84 backdrop-blur-[2px] border border-[#463625] rounded px-3 py-1 shadow-md text-center">
            <div className="flex items-center justify-center gap-1.5 flex-wrap text-[11px] leading-tight">
              <span className="font-display font-bold text-xs text-[#f7ebd4]">
                {region.name}
              </span>
              {region.dungeonFloor && region.dungeonMaxFloors && (
                <span
                  className={`text-[10px] font-mono-num font-bold ${
                    region.dungeonFloor % 10 === 0 ? 'text-rose-300' : 'text-amber-300'
                  }`}
                >
                  · F{region.dungeonFloor}/{region.dungeonMaxFloors}
                  {region.dungeonFloor % 10 === 0 ? ' BOSS' : ''}
                </span>
              )}
              <span className={`text-[10px] font-semibold ${dangerColor}`}>
                · {region.dangerLabel}
              </span>
              <span className="text-[10px] font-mono-num text-[#b8a58a]">
                · {timeStr} ({getTimeOfDayLabel(world.hour)})
              </span>
              {!region.isSafeZone && player.baseLevel < region.minLevel && (
                <span className="text-[10px] text-rose-400 font-bold">
                  · Rec. Lv.{region.minLevel}+
                </span>
              )}
            </div>

            {/* Daily World Event Strip (clickable for full breakdown) */}
            <button
              onClick={() => setWorldEventOpen((v) => !v)}
              title="View Daily World Event Effects (resets at Midnight)"
              className="mt-1 pt-0.5 border-t border-[#2c2117] w-full flex items-center justify-center gap-1.5 text-[10px] hover:brightness-125 transition-all cursor-pointer"
            >
              {renderWorldEventIcon('w-3 h-3 shrink-0')}
              <span
                className="font-bold tracking-tight truncate"
                style={{ color: activeWorldEvent.accentColor }}
              >
                {activeWorldEvent.name}
              </span>
              <span className="text-[#c8b99e] font-mono-num hidden sm:inline truncate">
                · {activeWorldEvent.shortTag}
              </span>
              <span className="text-[#8e7c64] font-mono-num shrink-0">
                ({eventResetLabel})
              </span>
              {worldEventOpen ? (
                <ChevronUp className="w-3 h-3 text-[#9f8d74] shrink-0" />
              ) : (
                <ChevronDown className="w-3 h-3 text-[#9f8d74] shrink-0" />
              )}
            </button>

            {trackedQuest && (
              <button
                onClick={() => onOpenModal('quests')}
                title="Open Quest Journal (Q)"
                className="mt-0.5 pt-0.5 border-t border-[#2c2117] w-full flex items-center justify-center gap-1 text-[10px] hover:text-amber-200 transition-colors cursor-pointer"
              >
                <Flag
                  className={`w-2.5 h-2.5 shrink-0 ${
                    trackedQuest.completed ? 'text-emerald-400' : 'text-amber-400'
                  }`}
                />
                <span
                  className={`truncate font-semibold ${
                    trackedQuest.completed ? 'text-emerald-300' : 'text-[#e5d5b7]'
                  }`}
                >
                  {trackedQuest.completed ? 'Turn In: ' : ''}
                  {trackedQuest.title}
                </span>
                <span className="font-mono-num text-amber-300 shrink-0">
                  ({trackedQuest.progress}/{trackedQuest.required})
                </span>
                {activeQuests.length > 1 && (
                  <span className="font-mono-num text-[#8e7c64] shrink-0">
                    +{activeQuests.length - 1}
                  </span>
                )}
              </button>
            )}
          </div>
        )}

        {/* World Event Detail Popover */}
        {!targetingSkill && !targetingThrowableId && worldEventOpen && (
          <div
            className="pointer-events-auto mt-1.5 w-[316px] max-w-[92vw] bg-[#120e0b]/96 backdrop-blur-sm rounded-lg p-2.5 shadow-2xl text-left border"
            style={{ borderColor: activeWorldEvent.badgeBorder }}
          >
            <div className="flex items-start justify-between gap-2 pb-1.5 border-b border-[#2e2318]">
              <div className="flex items-center gap-1.5 min-w-0">
                {renderWorldEventIcon('w-4 h-4 shrink-0')}
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span
                      className="font-display font-bold text-xs"
                      style={{ color: activeWorldEvent.accentColor }}
                    >
                      {activeWorldEvent.name}
                    </span>
                    <span
                      className={`text-[8.5px] font-mono-num uppercase font-bold px-1.5 py-0.5 rounded ${
                        activeWorldEvent.category === 'blessing'
                          ? 'bg-emerald-950/90 text-emerald-300 border border-emerald-700/60'
                          : activeWorldEvent.category === 'omen'
                            ? 'bg-rose-950/90 text-rose-300 border border-rose-700/70'
                            : activeWorldEvent.category === 'hazard'
                              ? 'bg-amber-950/90 text-amber-300 border border-amber-700/60'
                              : 'bg-sky-950/90 text-sky-300 border border-sky-700/60'
                      }`}
                    >
                      {activeWorldEvent.category}
                    </span>
                  </div>
                </div>
              </div>
              <button
                onClick={() => setWorldEventOpen(false)}
                className="p-0.5 rounded text-[#9f8d74] hover:text-[#f7ebd4] hover:bg-[#261d15] cursor-pointer"
                title="Close"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            <p className="mt-1.5 text-[10.5px] leading-snug text-[#cbbba0]">
              {activeWorldEvent.description}
            </p>

            <div className="mt-2 grid grid-cols-1 gap-1.5 text-[10px]">
              <div className="bg-[#1b1510]/90 border border-[#32261a] rounded p-1.5">
                <div className="text-[9px] uppercase tracking-wider font-bold text-[#9f8d74] mb-0.5">
                  Player Effects
                </div>
                <div className="space-y-0.5">
                  {activeWorldEvent.playerEffects.map((eff, idx) => (
                    <div
                      key={idx}
                      className={`flex items-center gap-1.5 font-medium ${
                        eff.tone === 'buff' ? 'text-emerald-300' : 'text-rose-300'
                      }`}
                    >
                      <span className="font-mono-num font-bold">
                        {eff.tone === 'buff' ? '▲' : '▼'}
                      </span>
                      <span>{eff.text}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="bg-[#1b1510]/90 border border-[#32261a] rounded p-1.5">
                <div className="text-[9px] uppercase tracking-wider font-bold text-[#9f8d74] mb-0.5">
                  Monster & World Shifts
                </div>
                <div className="space-y-0.5">
                  {activeWorldEvent.monsterEffects.map((eff, idx) => (
                    <div
                      key={idx}
                      className={`flex items-center gap-1.5 font-medium ${
                        eff.tone === 'danger' ? 'text-amber-300' : 'text-slate-300'
                      }`}
                    >
                      <span className="font-mono-num font-bold">•</span>
                      <span>{eff.text}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="bg-[#1e170e]/95 border border-amber-700/40 rounded p-1.5">
                <div className="text-[9px] uppercase tracking-wider font-bold text-amber-300/90 mb-1">
                  World Rewards
                </div>
                <div className="flex flex-wrap gap-1">
                  {activeWorldEvent.rewardEffects.map((rw, idx) => (
                    <span
                      key={idx}
                      className="px-1.5 py-0.5 rounded bg-amber-950/75 border border-amber-600/45 text-amber-200 font-mono-num font-semibold text-[9.5px]"
                    >
                      {rw}
                    </span>
                  ))}
                </div>
              </div>
            </div>

            <div className="mt-2 pt-1.5 border-t border-[#2c2117] flex items-center justify-between text-[9.5px] font-mono-num text-[#9f8d74]">
              <span>Active World Event</span>
              <span className="text-amber-300/90">
                Resets in {eventResetLabel}
              </span>
            </div>
          </div>
        )}

        {/* Incoming Multiplayer Party Invite Banner */}
        {mpIncomingInvites.length > 0 && (
          <div className="pointer-events-auto mt-1.5 w-[300px] max-w-[92vw] bg-[#0e1b16]/95 border border-emerald-500/70 rounded-lg px-2.5 py-2 shadow-xl text-left">
            {mpIncomingInvites.slice(0, 1).map((inv) => (
              <div key={inv.partyId} className="space-y-1.5">
                <div className="flex items-center justify-between gap-2 text-[10.5px]">
                  <span className="font-bold text-emerald-300 flex items-center gap-1">
                    <Users className="w-3.5 h-3.5" />
                    Party Invite
                  </span>
                  <span className="font-mono-num text-[9.5px] text-emerald-200/80">
                    {inv.memberCount}/{MAX_PARTY_TOTAL_MEMBERS} Players
                  </span>
                </div>
                <div className="text-[10.5px] text-[#f3e6cf]">
                  <strong>{inv.fromName}</strong> (Lv.{inv.fromLevel} {JOBS[inv.fromJobId]?.name || inv.fromJobId}) invited you to join their party!
                </div>
                <div className="flex items-center gap-1.5 pt-0.5">
                  <button
                    onClick={() => onRespondPartyInvite?.(inv.partyId, true)}
                    className="flex-1 py-1 px-2 rounded bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-[10px] flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <Check className="w-3 h-3" /> Accept
                  </button>
                  <button
                    onClick={() => onRespondPartyInvite?.(inv.partyId, false)}
                    className="px-2.5 py-1 rounded bg-[#2a1f16] hover:bg-[#3a2a1e] border border-[#54402b] text-[#d6c5ab] font-semibold text-[10px] cursor-pointer"
                  >
                    Decline
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* === RIGHT RAIL: Unified 3-Button Hub on Mobile | Full Tools + Minimap + Log + Chat on Desktop === */}
      <div
        className={`fixed top-2 flex flex-col items-end ${isMobileTouch ? 'gap-1.5' : 'right-2 gap-1.5'}`}
        style={isMobileTouch ? { right: 'max(0.5rem, env(safe-area-inset-right))' } : undefined}
      >
        {isMobileTouch ? (
          <>
            {/* Mobile Landscape: Clean 3-Button Top-Right Cluster (Chat, Map, Unified Hub) */}
            <div className="pointer-events-auto flex items-center gap-1 bg-[#120e0b]/84 backdrop-blur-[2px] border border-[#463625]/85 rounded-lg p-1 shadow-lg">
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  if (chatInputOpen) {
                    onChatInputOpenChange?.(false);
                    setChatCollapsed(true);
                  } else {
                    setMinimapOpen(false);
                    setChatCollapsed(false);
                    onChatInputOpenChange?.(true);
                  }
                }}
                aria-label="Toggle Global & Party Chat"
                className={`w-8 h-8 rounded-md flex items-center justify-center transition-colors ${
                  chatInputOpen || !chatCollapsed
                    ? 'bg-[#172636] text-sky-300 border border-sky-500/60'
                    : 'text-[#d5c5ab] active:bg-[#261d15]'
                }`}
              >
                <MessageSquare className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  setMinimapOpen((v) => !v);
                }}
                aria-label="Toggle Minimap"
                className={`w-8 h-8 rounded-md flex items-center justify-center transition-colors ${
                  minimapOpen
                    ? 'bg-[#2a1f13] text-amber-300 border border-amber-500/60'
                    : 'text-[#d5c5ab] active:bg-[#261d15]'
                }`}
              >
                <MapIcon className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setMinimapOpen(false);
                  if (chatInputOpen) {
                    onChatInputOpenChange?.(false);
                    setChatCollapsed(true);
                  }
                  setMenuOpen((v) => !v);
                }}
                aria-label="Open Unified Game Hub"
                className={`relative h-8 px-2.5 rounded-md flex items-center gap-1.5 text-[11px] font-semibold transition-colors ${
                  menuOpen
                    ? 'bg-[#2e2214] text-amber-300 border border-amber-400/75'
                    : 'bg-[#201811] text-[#f3e5cc] border border-[#4e3b27]'
                }`}
              >
                {menuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
                <span>Hub</span>
                {!menuOpen && (menuAlertCount > 0 || mpIncomingInvites.length > 0) && (
                  <span className="font-mono-num text-[9px] px-1 rounded-full bg-amber-500 text-[#120d08] font-extrabold leading-tight">
                    {menuAlertCount + mpIncomingInvites.length}
                  </span>
                )}
              </button>
            </div>

            {/* Unified Mobile Quick Hub Drawer — compact 4x2 landscape panel so it stays cleanly above bottom-right combat controls */}
            {menuOpen && (
              <div className="pointer-events-auto w-[328px] max-w-[92vw] max-h-[calc(100dvh-138px)] overflow-y-auto touch-scroll bg-[#130f0b]/96 backdrop-blur-sm border border-[#5c462e] rounded-lg p-1.5 shadow-2xl space-y-1.5 z-30">
                {/* Summary Strip: Gold + Hunger/Thirst */}
                <div className="flex items-center justify-between gap-2 px-2 py-0.5 rounded bg-[#1b150f] border border-[#302419] text-[10px] font-mono-num">
                  <span className="flex items-center gap-1 font-bold text-amber-300">
                    <Coins className="w-3 h-3 text-amber-400" />
                    {player.gold}G
                  </span>
                  <span className="flex items-center gap-2.5 text-[#cbbba0]">
                    <span className={hPct < 25 ? 'text-orange-400 font-bold' : ''}>
                      Food {Math.round(player.hunger)}
                    </span>
                    <span className={tPct < 25 ? 'text-sky-400 font-bold' : ''}>
                      Water {Math.round(player.thirst)}
                    </span>
                  </span>
                </div>

                {/* Compact 4x2 Landscape Menu Grid */}
                <div className="grid grid-cols-4 gap-1">
                  <MobileHubTile
                    icon={<User className="w-3.5 h-3.5 text-amber-300" />}
                    label="Hero"
                    badge={player.statPoints > 0 ? `+${player.statPoints}` : undefined}
                    onClick={() => handleMenuNav('character')}
                  />
                  <MobileHubTile
                    icon={<Backpack className="w-3.5 h-3.5 text-emerald-300" />}
                    label="Bag"
                    badge={`${bagUsedSlots}/${bagMaxSlots}`}
                    onClick={() => handleMenuNav('inventory')}
                  />
                  <MobileHubTile
                    icon={<BookOpen className="w-3.5 h-3.5 text-sky-300" />}
                    label="Skills"
                    badge={(player.skillPoints || 0) > 0 ? `${player.skillPoints} SP` : undefined}
                    onClick={() => handleMenuNav('jobs')}
                  />
                  <MobileHubTile
                    icon={<Hammer className="w-3.5 h-3.5 text-orange-300" />}
                    label="Craft"
                    onClick={() => handleMenuNav('crafting')}
                  />
                  <MobileHubTile
                    icon={<ScrollText className="w-3.5 h-3.5 text-amber-200" />}
                    label="Quests"
                    badge={
                      claimableQuests.length > 0
                        ? `${claimableQuests.length}!`
                        : activeQuests.length > 0
                          ? String(activeQuests.length)
                          : undefined
                    }
                    onClick={() => handleMenuNav('quests')}
                  />
                  <MobileHubTile
                    icon={<Users className="w-3.5 h-3.5 text-emerald-300" />}
                    label="Party"
                    badge={
                      mpIncomingInvites.length > 0
                        ? `${mpIncomingInvites.length}!`
                        : mpParty && mpParty.members.length > 1
                          ? `${mpParty.members.length}/${MAX_PARTY_TOTAL_MEMBERS}`
                          : `${mpOnlineCount} on`
                    }
                    onClick={() => handleMenuNav('party')}
                  />
                  <MobileHubTile
                    icon={<Compass className="w-3.5 h-3.5 text-purple-300" />}
                    label="World"
                    onClick={() => handleMenuNav('worldmap')}
                  />
                  <MobileHubTile
                    icon={<Settings className="w-3.5 h-3.5 text-[#d8c8ae]" />}
                    label="Settings"
                    onClick={() => handleMenuNav('settings')}
                  />
                </div>

                {/* Consolidated Utilities Row: Save, Sound, Fullscreen */}
                <div className="grid grid-cols-3 gap-1 pt-1 border-t border-[#2d2217]">
                  <button
                    type="button"
                    onClick={() => {
                      onSave();
                      setMenuOpen(false);
                    }}
                    className="flex items-center justify-center gap-1 py-1 rounded bg-[#1d1610] active:bg-[#2a2016] border border-[#3d2f20] text-[10px] font-semibold text-emerald-300"
                  >
                    <Save className="w-3 h-3" />
                    <span>Save</span>
                  </button>
                  <button
                    type="button"
                    onClick={onToggleMute}
                    className="flex items-center justify-center gap-1 py-1 rounded bg-[#1d1610] active:bg-[#2a2016] border border-[#3d2f20] text-[10px] font-semibold text-[#e5d5b7]"
                  >
                    {muted ? <VolumeX className="w-3 h-3 text-rose-400" /> : <Volume2 className="w-3 h-3 text-amber-300" />}
                    <span>{muted ? 'Muted' : 'Audio'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      void requestMobileLandscapeFullscreen();
                      setMenuOpen(false);
                    }}
                    className="flex items-center justify-center gap-1 py-1 rounded bg-[#1d1610] active:bg-[#2a2016] border border-[#3d2f20] text-[10px] font-semibold text-amber-200"
                  >
                    <Maximize2 className="w-3 h-3" />
                    <span>Full</span>
                  </button>
                </div>
              </div>
            )}
          </>
        ) : (
        /* Desktop Consolidated Gold, Utility & Panel Toggles */
        <div className="pointer-events-auto flex items-center gap-1 px-2 py-1 bg-[#120e0b]/90 backdrop-blur-[2px] border border-[#463625] rounded shadow-md text-[11px]">
          <div className="flex items-center gap-1 pr-1 font-mono-num font-bold text-[#fbbf24] whitespace-nowrap">
            <Coins className="w-3.5 h-3.5 text-amber-400" />
            <span>{player.gold}G</span>
          </div>
          <span className="w-px h-3.5 bg-[#3a2d1f]" />
          <button
            onClick={() => onOpenModal('party')}
            title={`Party & Online Players (P) — ${mpConnected ? `${mpOnlineCount} online` : 'Connecting...'}`}
            className={`flex items-center gap-1 px-1.5 py-0.5 rounded font-mono-num text-[10px] font-bold transition-colors cursor-pointer ${
              mpIncomingInvites.length > 0
                ? 'bg-amber-500/25 text-amber-300 border border-amber-500/60 animate-pulse'
                : mpParty && mpParty.members.length > 1
                  ? 'bg-emerald-950/80 text-emerald-300 border border-emerald-600/50 hover:bg-emerald-900/70'
                  : 'text-[#cbbba0] hover:bg-[#261d15] hover:text-sky-300'
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            <span>
              {mpParty && mpParty.members.length > 1
                ? `${mpParty.members.length}/${MAX_PARTY_TOTAL_MEMBERS}`
                : mpOnlineCount}
            </span>
          </button>
          <span className="w-px h-3.5 bg-[#3a2d1f]" />
          <button
            onClick={onSave}
            title="Quick Save Progress"
            className="p-1 rounded text-[#cbbba0] hover:bg-[#261d15] hover:text-emerald-300 transition-colors cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={onToggleMute}
            title={muted ? 'Unmute Audio' : 'Mute Audio'}
            className="p-1 rounded text-[#cbbba0] hover:bg-[#261d15] hover:text-[#fbbf24] transition-colors cursor-pointer"
          >
            {muted ? <VolumeX className="w-3.5 h-3.5 text-rose-400" /> : <Volume2 className="w-3.5 h-3.5" />}
          </button>
          <button
            onClick={() => setMinimapOpen((v) => !v)}
            title={minimapOpen ? 'Hide Minimap' : 'Show Minimap'}
            className={`hidden md:flex p-1 rounded transition-colors cursor-pointer ${
              minimapOpen
                ? 'text-amber-300 bg-[#231b13] hover:bg-[#31251a]'
                : 'text-[#9e8c72] hover:bg-[#261d15] hover:text-[#e5d5b7]'
            }`}
          >
            <MapIcon className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => setLogMode((m) => (m === 'closed' ? 'expanded' : 'closed'))}
            title={logMode === 'closed' ? 'Open Action Log' : 'Close Action Log'}
            className={`hidden md:flex p-1 rounded transition-colors cursor-pointer ${
              logMode !== 'closed'
                ? 'text-amber-300 bg-[#231b13] hover:bg-[#31251a]'
                : 'text-[#9e8c72] hover:bg-[#261d15] hover:text-[#e5d5b7]'
            }`}
          >
            <ScrollText className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => setControlsHelpOpen((v) => !v)}
            title="Quick Controls & Tips"
            className={`p-1 rounded transition-colors cursor-pointer ${
              controlsHelpOpen
                ? 'text-amber-300 bg-[#231b13] hover:bg-[#31251a]'
                : 'text-[#cbbba0] hover:bg-[#261d15] hover:text-amber-300'
            }`}
          >
            <HelpCircle className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => onOpenModal('settings')}
            title="Settings & Audio (Esc)"
            className="flex items-center gap-1 pl-1.5 pr-2 py-0.5 rounded bg-[#231b13] hover:bg-[#31251a] border border-[#4c3a27] text-[#e8d9be] hover:text-[#fbbf24] transition-colors cursor-pointer whitespace-nowrap"
          >
            <Settings className="w-3 h-3" />
            <span className="hidden sm:inline font-medium text-[10px]">Settings</span>
          </button>
        </div>
        )}

        {/* Instant Quick Controls & Tips Popover */}
        {controlsHelpOpen && (
          <div className="pointer-events-auto w-60 bg-[#130f0c]/96 backdrop-blur-sm border border-[#5a452d] rounded-md p-2.5 shadow-2xl text-[10.5px] text-[#e5d5b7] space-y-2">
            <div className="flex items-center justify-between border-b border-[#2e2318] pb-1">
              <span className="font-display font-bold text-xs text-amber-300">Quick Controls</span>
              <button
                onClick={() => setControlsHelpOpen(false)}
                className="p-0.5 text-[#9e8c72] hover:text-white cursor-pointer"
                aria-label="Close Controls Guide"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-x-2 gap-y-1 font-mono-num text-[10px]">
              <span className="text-[#a89578]">Move</span>
              <span className="text-right text-[#f7ebd4] font-semibold">WASD / Arrows</span>
              <span className="text-[#a89578]">Attack / Sub</span>
              <span className="text-right text-[#f7ebd4] font-semibold">LMB / RMB</span>
              <span className="text-[#a89578]">Skills 1–6</span>
              <span className="text-right text-[#f7ebd4] font-semibold">Keys 1–6</span>
              <span className="text-[#a89578]">Dash</span>
              <span className="text-right text-cyan-300 font-semibold">{formatKeyCode(ow.dash || 'ShiftLeft')}</span>
              <span className="text-[#a89578]">Interact</span>
              <span className="text-right text-amber-300 font-semibold">{formatKeyCode(ow.interact)}</span>
              <span className="text-[#a89578]">Global / Party Chat</span>
              <span className="text-right text-sky-300 font-semibold">ENTER</span>
              <span className="text-[#a89578]">Party &amp; Roster</span>
              <span className="text-right text-emerald-300 font-semibold">P (or Click Player)</span>
              <span className="text-[#a89578]">Menus</span>
              <span className="text-right text-[#f7ebd4] font-semibold">C · I · J · K · Q · M</span>
            </div>
            <div className="pt-1 border-t border-[#2e2318] text-[9.5px] text-[#b4a288] leading-snug">
              Live World: menus do not pause time. Hover any hotbar skill to inspect damage, cooldown, and cast time.
            </div>
          </div>
        )}

        {/* Compact Collapsible Minimap */}
        {minimapOpen && (
          <div
            className={`pointer-events-auto ${
              isMobileTouch ? 'block w-40' : 'hidden md:block w-52'
            } bg-[#120e0b]/88 backdrop-blur-[2px] border border-[#463625] rounded p-1.5 shadow-md`}
          >
            <div className="flex items-center justify-between text-[9px] text-[#b4a288] mb-1 px-0.5">
              <span className="font-mono-num">
                ({Math.floor(player.x)},{Math.floor(player.y)}) · 12x
              </span>
              <button
                onClick={() => onOpenModal('worldmap')}
                title={`Open World Map (${formatKeyCode(ow.openWorldMap)})`}
                className="flex items-center gap-1 text-amber-300 hover:text-amber-200 font-semibold cursor-pointer"
              >
                <Compass className="w-2.5 h-2.5" />
                <span>World{!isMobileTouch ? ` (${formatKeyCode(ow.openWorldMap)})` : ''}</span>
              </button>
            </div>
            <div
              onClick={() => onOpenModal('worldmap')}
              title="Click to open World Map"
              className="cursor-pointer group"
            >
              <canvas
                ref={minimapRef}
                width={240}
                height={84}
                className={`w-full ${isMobileTouch ? 'h-[58px]' : 'h-[80px]'} rounded-sm border border-[#2d2319] group-hover:border-[#d4a24c] transition-colors pixelated`}
              />
            </div>
            <div className="flex items-center justify-between text-[8px] text-[#8f7d64] mt-1 px-0.5">
              <span className="flex items-center gap-0.5"><span className="w-1.5 h-1.5 rounded-full bg-white inline-block" />You</span>
              <span className="flex items-center gap-0.5"><span className="w-1.5 h-1.5 rounded-full bg-sky-400 inline-block" />NPC</span>
              <span className="flex items-center gap-0.5"><span className="w-1.5 h-1.5 rounded-full bg-emerald-400 inline-block" />Res</span>
              <span className="flex items-center gap-0.5"><span className="w-1.5 h-1.5 rounded-full bg-purple-400 inline-block" />Gate</span>
              <span className="flex items-center gap-0.5"><span className="w-1.5 h-1.5 rounded-full bg-red-500 inline-block" />Foe</span>
            </div>
          </div>
        )}

        {/* Merged & Minimizable Action Log / World News (Desktop) */}
        {!isMobileTouch && (
        <div className="pointer-events-auto hidden md:flex justify-end">
          {logMode === 'closed' ? (
            <button
              onClick={() => setLogMode('expanded')}
              title="Open Action Log & World News"
              className="flex items-center gap-1.5 px-2 py-1 bg-[#120e0b]/88 hover:bg-[#1f1812] border border-[#463625] hover:border-[#d4a24c] rounded text-[10px] font-semibold text-[#cfc0a8] hover:text-[#fbbf24] shadow-md transition-colors cursor-pointer whitespace-nowrap"
            >
              <ScrollText className="w-3 h-3 text-amber-400" />
              <span>Log</span>
            </button>
          ) : (
            <div className="w-52 bg-[#120e0b]/88 backdrop-blur-[2px] border border-[#463625] rounded overflow-hidden shadow-md">
              <div className="flex items-center border-b border-[#30251a] text-[10px]">
                <button
                  onClick={() => {
                    setLogTab('action');
                    setLogMode('expanded');
                  }}
                  className={`flex-1 py-1 font-semibold cursor-pointer transition-colors ${
                    logTab === 'action' ? 'bg-[#261e16] text-[#f5e7ce]' : 'text-[#9a8870] hover:text-[#d8c8ae]'
                  }`}
                >
                  Action
                </button>
                <button
                  onClick={() => {
                    setLogTab('world');
                    setLogMode('expanded');
                  }}
                  className={`flex-1 py-1 font-semibold cursor-pointer transition-colors ${
                    logTab === 'world' ? 'bg-[#261e16] text-[#fbbf24]' : 'text-[#9a8870] hover:text-[#d8c8ae]'
                  }`}
                >
                  World
                </button>
                <button
                  onClick={() => setLogMode((m) => (m === 'expanded' ? 'compact' : 'expanded'))}
                  title={logMode === 'expanded' ? 'Compact Preview' : 'Expand Log'}
                  className="px-1.5 py-1 text-[#9a8870] hover:text-[#f5e7ce] hover:bg-[#231b13] cursor-pointer"
                >
                  {logMode === 'expanded' ? (
                    <ChevronUp className="w-3 h-3" />
                  ) : (
                    <ChevronDown className="w-3 h-3" />
                  )}
                </button>
                <button
                  onClick={() => setLogMode('closed')}
                  title="Minimize Log to Small Button"
                  className="px-1.5 py-1 text-[#9a8870] hover:text-rose-300 hover:bg-[#231b13] cursor-pointer border-l border-[#30251a]"
                >
                  <X className="w-3 h-3" />
                </button>
              </div>

              {logMode === 'expanded' ? (
                <div className="h-28 overflow-y-auto p-1.5 space-y-1 text-[10px] leading-snug">
                  {activeLogList.slice(0, 16).map((entry) => (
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
                    onClick={() => setLogMode('expanded')}
                    className="px-2 py-1 text-[10px] text-[#cfc0a8] truncate cursor-pointer hover:bg-[#1c1610]"
                    title={`${latestEntry.text} (Click to expand)`}
                  >
                    <span className="font-mono-num text-[#7c6b54] mr-1">[{latestEntry.turn}]</span>
                    {latestEntry.text}
                  </div>
                )
              )}
            </div>
          )}
        </div>
        )}

        {/* Live Global & Party Chat Panel (Directly Underneath Action / World Log — Press Enter to Chat) */}
        <div
          className={`pointer-events-auto justify-end ${
            chatInputOpen || (!chatCollapsed && isMobileTouch)
              ? 'flex'
              : isMobileTouch
                ? 'hidden'
                : 'hidden md:flex'
          }`}
        >
          {chatCollapsed && !chatInputOpen ? (
            <button
              onClick={() => setChatCollapsed(false)}
              title="Open Global & Party Chat (or press Enter)"
              className="flex items-center gap-1.5 px-2 py-1 bg-[#120e0b]/88 hover:bg-[#1f1812] border border-[#463625] hover:border-sky-400/80 rounded text-[10px] font-semibold text-[#cfc0a8] hover:text-sky-200 shadow-md transition-colors cursor-pointer whitespace-nowrap"
            >
              <MessageSquare className="w-3 h-3 text-sky-400" />
              <span>Chat</span>
              {mpChatMessages.length > 0 && (
                <span className="font-mono-num text-[9px] text-amber-300">({mpChatMessages.length})</span>
              )}
            </button>
          ) : (
            <div
              className={`${
                isMobileTouch ? 'w-56' : 'w-52'
              } bg-[#120e0b]/92 backdrop-blur-[2px] border rounded overflow-hidden shadow-md transition-colors ${
                chatInputOpen
                  ? chatSendChannel === 'party'
                    ? 'border-emerald-400/85 shadow-emerald-950/60'
                    : 'border-sky-400/85 shadow-sky-950/60'
                  : 'border-[#463625]'
              }`}
            >
              {/* Chat Header Tabs */}
              <div className="flex items-center border-b border-[#30251a] text-[10px]">
                <button
                  type="button"
                  onClick={() => setChatFilter('all')}
                  className={`flex-1 py-1 font-semibold cursor-pointer transition-colors ${
                    chatFilter === 'all' ? 'bg-[#261e16] text-[#f5e7ce]' : 'text-[#9a8870] hover:text-[#d8c8ae]'
                  }`}
                >
                  All
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setChatFilter('region');
                    setChatSendChannel('region');
                  }}
                  className={`flex-1 py-1 font-semibold cursor-pointer transition-colors ${
                    chatFilter === 'region' ? 'bg-[#172330] text-sky-300' : 'text-[#9a8870] hover:text-sky-200'
                  }`}
                >
                  Global
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setChatFilter('party');
                    setChatSendChannel('party');
                  }}
                  className={`flex-1 py-1 font-semibold cursor-pointer transition-colors ${
                    chatFilter === 'party' ? 'bg-[#10261e] text-emerald-300' : 'text-[#9a8870] hover:text-emerald-200'
                  }`}
                >
                  Party
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setChatCollapsed(true);
                    onChatInputOpenChange?.(false);
                  }}
                  title="Minimize Chat"
                  className="px-1.5 py-1 text-[#9a8870] hover:text-rose-300 hover:bg-[#231b13] cursor-pointer border-l border-[#30251a]"
                >
                  <X className="w-3 h-3" />
                </button>
              </div>

              {/* Chat Message Feed */}
              <div
                ref={chatScrollRef}
                className={`${isMobileTouch ? 'h-20' : 'h-28'} overflow-y-auto touch-scroll p-1.5 space-y-1 text-[10px] leading-snug`}
              >
                {visibleChatMessages.length === 0 ? (
                  <div className="text-[#8a7962] italic text-[9.5px] px-0.5 pt-0.5">
                    {isMobileTouch
                      ? 'Tap Global or Party below to switch channel...'
                      : (
                        <>
                          Press <span className="font-mono-num text-amber-300 font-semibold">Enter</span> to chat in Global{mpParty ? ' or Party' : ''}...
                        </>
                      )}
                  </div>
                ) : (
                  visibleChatMessages.slice(-40).map((m) => (
                    <div key={m.id} className="break-words">
                      <span
                        className={`font-bold mr-1 ${
                          m.channel === 'party'
                            ? 'text-emerald-400'
                            : m.channel === 'system'
                              ? 'text-amber-400'
                              : 'text-sky-400'
                        }`}
                      >
                        [{m.channel === 'party' ? 'Party' : m.channel === 'system' ? 'Sys' : 'Global'}]
                      </span>
                      <span
                        className={`font-semibold ${
                          m.channel === 'party'
                            ? 'text-emerald-200'
                            : m.channel === 'system'
                              ? 'text-amber-200'
                              : 'text-[#f4e6cc]'
                        }`}
                      >
                        {m.senderName}:
                      </span>{' '}
                      <span className="text-[#dcd0bb]">{m.text}</span>
                    </div>
                  ))
                )}
              </div>

              {/* Chat Input Bar (Activated via Enter or Click) */}
              {chatInputOpen ? (
                <form
                  onSubmit={handleSubmitHudChat}
                  className="flex items-center gap-1 p-1 border-t border-[#30251a] bg-[#0e0b08]"
                >
                  <button
                    type="button"
                    onClick={() => {
                      setChatSendChannel((c) => (c === 'region' ? 'party' : 'region'));
                      chatInputRef.current?.focus();
                    }}
                    title="Click or press Tab to switch Global / Party"
                    className={`px-1.5 py-0.5 rounded text-[9px] font-bold shrink-0 cursor-pointer transition-colors ${
                      chatSendChannel === 'party'
                        ? 'bg-emerald-700 hover:bg-emerald-600 text-emerald-50'
                        : 'bg-sky-800 hover:bg-sky-700 text-sky-100'
                    }`}
                  >
                    {chatSendChannel === 'party' ? 'Party' : 'Global'}
                  </button>
                  <input
                    ref={chatInputRef}
                    type="text"
                    value={chatDraft}
                    onChange={(e) => setChatDraft(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Escape') {
                        e.preventDefault();
                        e.stopPropagation();
                        chatInputRef.current?.blur();
                        onChatInputOpenChange?.(false);
                      } else if (e.key === 'Tab') {
                        e.preventDefault();
                        e.stopPropagation();
                        setChatSendChannel((c) => (c === 'region' ? 'party' : 'region'));
                      }
                    }}
                    maxLength={160}
                    placeholder={
                      chatSendChannel === 'party'
                        ? mpParty
                          ? 'Chat party...'
                          : 'Party chat (join party P)...'
                        : 'Chat global...'
                    }
                    className="min-w-0 flex-1 bg-transparent text-[10.5px] text-[#f7ebd4] placeholder-[#7c6b54] focus:outline-none"
                  />
                  <button
                    type="submit"
                    title="Send Message (Enter)"
                    className="p-1 rounded bg-[#c88d32] hover:bg-[#dba142] text-[#140f0a] cursor-pointer shrink-0"
                  >
                    <Send className="w-2.5 h-2.5" />
                  </button>
                </form>
              ) : (
                <button
                  type="button"
                  onClick={() => onChatInputOpenChange?.(true)}
                  className="w-full flex items-center justify-between px-2 py-1 border-t border-[#30251a] bg-[#16110d] hover:bg-[#221a13] text-[9.5px] text-[#9a8870] hover:text-[#e8d8bc] cursor-pointer transition-colors"
                >
                  <span className="truncate">Press Enter to chat...</span>
                  <span className="font-mono-num text-[8.5px] px-1 rounded bg-[#261e16] border border-[#463625] text-amber-300 shrink-0">
                    ENTER
                  </span>
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {/* === ERGONOMIC REAL-TIME SKILL BAR + CONTEXT INTERACT PROMPT + INSTANT HOVER CARD (Desktop) === */}
      {!isMobileTouch && (
      <div className="fixed bottom-9 sm:bottom-8 left-1/2 -translate-x-1/2 flex flex-col items-center gap-1.5 pointer-events-none z-10">
        {/* Instant Rich Hover Card for Skills, Sub-Weapon & Throwables */}
        {hoveredHotbar && (
          <div className="pointer-events-none w-[290px] max-w-[92vw] bg-[#130f0c]/96 backdrop-blur-sm border border-[#614a30] rounded-md px-3 py-2 shadow-2xl text-left">
            {hoveredHotbar.kind === 'basic' && (
              <div className="space-y-0.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-display font-bold text-amber-200">Basic Attack</span>
                  <span className="font-mono-num text-[10px] text-[#a89578]">LMB</span>
                </div>
                <p className="text-[11px] text-[#cbbba0] leading-snug">
                  Strike or shoot toward your cursor using your equipped weapon. Can trigger offensive sub-weapon follow-ups.
                </p>
              </div>
            )}
            {hoveredHotbar.kind === 'sub' && (() => {
              const subInfo = getSubWeaponActiveSkillInfo(player);
              const blockPct = derived.subWeaponGuardRate || 0;
              return (
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-xs gap-2">
                    <span className="font-display font-bold text-sky-200 truncate">
                      {subInfo.available ? subInfo.name : 'Sub-Weapon Skill'}
                    </span>
                    <span className="font-mono-num text-[10px] text-sky-300 shrink-0">
                      RMB{subInfo.available ? ` · CD ${subInfo.cooldownSec.toFixed(1)}s` : ''}
                    </span>
                  </div>
                  <p className="text-[11px] text-[#cbbba0] leading-snug">{subInfo.desc}</p>
                  {blockPct > 0 && (
                    <div className="text-[10px] font-mono-num text-emerald-300">
                      Passive Guard: {blockPct}% block chance (-45% incoming DMG)
                    </div>
                  )}
                </div>
              );
            })()}
            {hoveredHotbar.kind === 'throwable' && (() => {
              const tpl = ITEM_TEMPLATES[hoveredHotbar.templateId];
              if (!tpl) return null;
              const qty = countItem(player, hoveredHotbar.templateId);
              return (
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-xs gap-2">
                    <span className="font-display font-bold text-emerald-200 truncate">{tpl.name}</span>
                    <span className="font-mono-num text-[10px] text-emerald-300 shrink-0">
                      [{hoveredHotbar.keyLbl}] · x{qty}
                    </span>
                  </div>
                  <p className="text-[11px] text-[#cbbba0] leading-snug">{tpl.description}</p>
                  <div className="text-[10px] font-mono-num text-amber-300/90">
                    Throwable Flask · 4–5s Cooldown
                  </div>
                </div>
              );
            })()}
            {hoveredHotbar.kind === 'skill' && (() => {
              const sk = hoveredHotbar.skill;
              const skLv = Math.max(1, getSkillLevel(player, sk.id));
              const eff = getEffectiveSkill(sk, skLv, player);
              const cdSec = getSkillRealTimeCooldownSec(sk);
              const animSpec = resolveSkillAnimationSpec(sk);
              return (
                <div className="space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-display font-bold text-xs text-[#f7ebd4] truncate">
                      {sk.name} <span className="font-mono-num text-[10px] text-amber-300">Lv.{skLv}</span>
                    </span>
                    <span className="font-mono-num text-[10px] text-[#b4a288] shrink-0">
                      [{hoveredHotbar.keyLbl}]
                    </span>
                  </div>
                  <div className="flex items-center flex-wrap gap-x-2 gap-y-0.5 text-[10px] font-mono-num text-[#d8c8ae]">
                    {eff.mpCost > 0 && <span className="text-sky-300">{eff.mpCost} MP</span>}
                    {eff.staminaCost > 0 && <span className="text-emerald-300">{eff.staminaCost} STM</span>}
                    <span className="text-amber-300">CD {formatRealTimeDuration(cdSec)}</span>
                    <span className="text-cyan-300">Anim {animSpec.animLockSec.toFixed(2)}s</span>
                    {eff.estimatedPower && eff.estimatedPower > 0 && (
                      <span className="text-rose-300">~{eff.estimatedPower} DMG</span>
                    )}
                    {eff.healAmount && eff.healAmount > 0 && (
                      <span className="text-emerald-300">+{eff.healAmount} HP</span>
                    )}
                  </div>
                  <p className="text-[11px] text-[#cbbba0] leading-snug">{sk.description}</p>
                </div>
              );
            })()}
          </div>
        )}

        {/* Context-Aware Floating Interact Prompt (only when near an object & not hovering skill) */}
        {!hoveredHotbar && (hasNearbyInteract || nearbyOpenedChest || nearbyDepletedRes) && (
          <div className="pointer-events-auto flex items-center gap-1.5">
            {hasNearbyInteract && (
              <button
                onClick={onWaitTurn}
                className="flex items-center gap-1.5 px-3 py-1 rounded bg-[#1b140d]/94 hover:bg-[#2a1f14] border border-amber-400/80 text-xs text-[#fef3d6] shadow-lg cursor-pointer transition-colors"
              >
                <span className="px-1.5 py-0.5 rounded bg-amber-400/20 border border-amber-400/50 font-mono-num text-[10px] font-bold text-amber-200">
                  {formatKeyCode(ow.interact)}
                </span>
                <span className="font-semibold">
                  {nearbyNpc
                    ? `Talk to ${nearbyNpc.name}`
                    : nearbyChest
                      ? `Open ${nearbyChest.tier.charAt(0).toUpperCase() + nearbyChest.tier.slice(1)} Chest`
                      : nearbyRes
                        ? `${nearbyResIsOre ? 'Mine' : 'Harvest'} ${nearbyRes.name}`
                        : 'Interact'}
                </span>
                {nearbyRes && nearbyResCharges && (
                  <span className="font-mono-num text-[10px] text-amber-300">
                    ({nearbyResCharges.charges}/{nearbyResCharges.maxCharges})
                  </span>
                )}
              </button>
            )}
            {!hasNearbyInteract && nearbyOpenedChest && (
              <div className="px-2.5 py-1 rounded bg-[#14100c]/90 border border-[#4a3926] text-[10.5px] font-mono-num text-[#cbbba0] shadow">
                Opened Chest · Respawns in {getChestRespawnRemainingLabel(nearbyOpenedChest, world) || '12h'}
              </div>
            )}
            {!hasNearbyInteract && !nearbyOpenedChest && nearbyDepletedRes && nearbyDepletedCharges && (
              <div className="px-2.5 py-1 rounded bg-[#14100c]/90 border border-[#4a3926] text-[10.5px] font-mono-num text-[#cbbba0] shadow">
                {nearbyDepletedRes.name} regrowing · +1 in {formatCountdownMmSs(nearbyDepletedCharges.nextChargeSec)}
              </div>
            )}
          </div>
        )}

        <div className="pointer-events-auto flex items-center gap-1.5 px-2 py-1.5 bg-[#120e0b]/92 backdrop-blur-[2px] border border-[#4f3d2a] rounded-md shadow-xl">
          {/* Basic Attack Button */}
          <button
            onClick={onBasicAttack}
            onMouseEnter={() => setHoveredHotbar({ kind: 'basic' })}
            onMouseLeave={() => setHoveredHotbar(null)}
            className="relative w-11 h-11 sm:w-12 rounded border border-amber-500/65 bg-[#241a10] hover:bg-[#332516] hover:border-amber-300 flex flex-col items-center justify-center cursor-pointer transition-colors shrink-0"
          >
            <span className="absolute top-0.5 left-1 text-[8px] font-mono-num text-amber-300/90 leading-none">
              LMB
            </span>
            <Swords className="w-4 h-4 text-amber-300 mt-1.5" />
            <span className="text-[8px] font-bold text-[#f3e6cf] leading-none mt-0.5">ATK</span>
          </button>

          {/* Right-Click Sub-Weapon Active Skill */}
          {(() => {
            const subInfo = getSubWeaponActiveSkillInfo(player);
            const offhandTpl = player.equipment.subWeapon ? ITEM_TEMPLATES[player.equipment.subWeapon.templateId] : null;
            const subCd = player.subWeaponCd || 0;
            const onSubCd = subCd > 0.05;
            return (
              <button
                onClick={onSubWeaponSkill}
                onMouseEnter={() => setHoveredHotbar({ kind: 'sub' })}
                onMouseLeave={() => setHoveredHotbar(null)}
                className={`relative w-12 h-11 sm:w-[54px] rounded border flex flex-col items-center justify-center px-0.5 cursor-pointer transition-colors overflow-hidden shrink-0 ${
                  !subInfo.available
                    ? 'bg-[#100c09] border-[#2d2319] opacity-55'
                    : onSubCd
                    ? 'bg-[#120e0b] border-[#33271b] opacity-80'
                    : 'bg-[#181f28] border-sky-500/65 hover:border-sky-300 hover:bg-[#222d3a]'
                }`}
              >
                <span className="absolute top-0.5 left-1 text-[8px] font-mono-num text-sky-300/90 leading-none">
                  RMB
                </span>
                {offhandTpl ? (
                  <img
                    src={getSpriteDataUrl(offhandTpl.spriteKey)}
                    alt={offhandTpl.name}
                    className="w-4 h-4 pixelated mt-1.5"
                  />
                ) : (
                  <Shield className="w-4 h-4 text-slate-500 mt-1.5" />
                )}
                <span className="text-[8px] font-bold text-[#dbeafe] leading-none truncate max-w-[46px] mt-0.5">
                  {subInfo.available ? subInfo.name.split(' ')[0] : 'SUB'}
                </span>
                {onSubCd && (
                  <div className="absolute inset-0 bg-black/75 flex items-center justify-center font-mono-num text-[10.5px] font-bold text-sky-300">
                    {subCd.toFixed(1)}s
                  </div>
                )}
              </button>
            );
          })()}

          <div className="w-px h-7 bg-[#3a2d1f] mx-0.5" />

          {/* 1-6 Equipped Real-Time Skills & Throwable Potions */}
          {Array.from({ length: MAX_EQUIPPED_SKILLS }).map((_, idx) => {
            const slot = equippedActionSlots[idx];
            const keyLbl = formatKeyCode(skillKeyCodes[idx] || `Digit${idx + 1}`);
            if (!slot) {
              return (
                <button
                  key={idx}
                  onClick={() => onOpenModal('jobs')}
                  title={`Slot ${keyLbl}: Empty — Click to equip a Skill or Throwable`}
                  className="relative w-12 h-11 sm:w-[54px] rounded border border-dashed border-[#34281d] bg-[#0f0c0a]/85 hover:border-[#785c3d] flex flex-col items-center justify-center cursor-pointer opacity-60 hover:opacity-95 transition-opacity"
                >
                  <span className="absolute top-0.5 left-1 text-[8px] font-mono-num text-[#8d7b63] leading-none">
                    {keyLbl}
                  </span>
                  <span className="text-[10px] text-[#6d5c48] mt-1">+</span>
                </button>
              );
            }
            if (slot.kind === 'throwable') {
              const qty = countItem(player, slot.templateId);
              const tCd = player.throwableCd || 0;
              const onCd = tCd > 0.05;
              const disabled = onCd || qty <= 0;
              return (
                <button
                  key={`item:${slot.templateId}`}
                  onClick={() => onUseQuickSlot(slot.templateId)}
                  onMouseEnter={() => setHoveredHotbar({ kind: 'throwable', templateId: slot.templateId, keyLbl })}
                  onMouseLeave={() => setHoveredHotbar(null)}
                  className={`relative w-12 h-11 sm:w-[54px] rounded border flex flex-col items-center justify-center px-0.5 transition-colors cursor-pointer overflow-hidden ${
                    disabled
                      ? 'bg-[#120e0b] border-[#2e241b] opacity-65'
                      : 'bg-[#1b1712] border-emerald-600/65 hover:border-emerald-300 hover:bg-[#262016]'
                  }`}
                >
                  <span className="absolute top-0 left-0 right-0 h-0.5 bg-emerald-400/80" />
                  <span className="absolute top-1 left-1 text-[8px] font-mono-num text-emerald-300/90 leading-none">
                    {keyLbl}
                  </span>
                  <img
                    src={getSpriteDataUrl(slot.template.spriteKey)}
                    alt={slot.template.name}
                    className={`w-4 h-4 pixelated mt-1.5 ${qty <= 0 ? 'opacity-40 grayscale' : ''}`}
                  />
                  <span className={`text-[8px] font-mono-num font-bold leading-none mt-0.5 ${qty <= 0 ? 'text-rose-400' : 'text-emerald-200'}`}>
                    x{qty}
                  </span>
                  {onCd && (
                    <div className="absolute inset-0 bg-black/75 flex items-center justify-center font-mono-num text-[10.5px] font-bold text-orange-300">
                      {tCd.toFixed(1)}s
                    </div>
                  )}
                </button>
              );
            }
            const sk = slot.skill;
            const skLv = getSkillLevel(player, sk.id);
            const eff = getEffectiveSkill(sk, Math.max(1, skLv), player);
            const cd = player.cooldowns[sk.id] || 0;
            const onCd = cd > 0.05;
            const animLock = player.skillAnimLock || 0;
            const animLockMax = Math.max(0.5, player.skillAnimLockMax || 0.7);
            const onAnimLock = !onCd && animLock > 0.03;
            const animLockPct = Math.max(0, Math.min(100, (animLock / animLockMax) * 100));
            const lowRes = player.mp < eff.mpCost || player.stamina < eff.staminaCost;
            const disabled = onCd || onAnimLock || lowRes;
            return (
              <button
                key={sk.id}
                onClick={() => onSelectSkill(sk)}
                onMouseEnter={() => setHoveredHotbar({ kind: 'skill', skill: sk, keyLbl })}
                onMouseLeave={() => setHoveredHotbar(null)}
                className={`relative w-12 h-11 sm:w-[54px] rounded border flex flex-col items-center justify-center px-1 transition-colors cursor-pointer overflow-hidden ${
                  disabled
                    ? 'bg-[#120e0b] border-[#2e241b] opacity-75'
                    : 'bg-[#1d1712] border-[#523f2a] hover:border-[#d4a24c] hover:bg-[#2a2016]'
                }`}
              >
                <span
                  className="absolute top-0 left-0 right-0 h-[3px]"
                  style={{ backgroundColor: sk.color || '#38bdf8' }}
                />
                <span className="absolute top-1 left-1 text-[8px] font-mono-num text-[#b5a284] leading-none">
                  {keyLbl}
                </span>
                <span className="text-[8.5px] font-bold text-[#f7ebd4] leading-tight truncate max-w-[46px] mt-2">
                  {sk.name.split(' ')[0]}
                </span>
                <span className={`text-[7.5px] font-mono-num leading-none mt-0.5 ${lowRes ? 'text-rose-400 font-bold' : 'text-[#9eb0c4]'}`}>
                  {eff.mpCost > 0 ? `${eff.mpCost}M` : `${eff.staminaCost}S`}
                </span>
                {onCd && (
                  <div className="absolute inset-0 bg-black/75 flex items-center justify-center font-mono-num text-[10.5px] font-bold text-amber-300">
                    {cd.toFixed(1)}s
                  </div>
                )}
                {onAnimLock && (
                  <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                    <div
                      className="absolute bottom-0 left-0 right-0 bg-sky-950/75 border-t border-sky-300/75 transition-[height] duration-75"
                      style={{ height: `${animLockPct}%` }}
                    />
                    <span className="relative z-10 font-mono-num text-[9.5px] font-bold text-sky-200 drop-shadow">
                      {animLock.toFixed(1)}s
                    </span>
                  </div>
                )}
              </button>
            );
          })}
        </div>
      </div>
      )}

      {/* === VERY BOTTOM EDGE: Dedicated Dual EXP Strip (Razor-thin on Mobile Landscape, Full labeled bar on Desktop) === */}
      {isMobileTouch ? (
        <div className="fixed bottom-0 left-0 right-0 pointer-events-none flex gap-0.5 bg-[#0b0806]/90 px-0.5 py-0.5">
          <div className="flex-1 h-1 bg-[#251d15] rounded-sm overflow-hidden">
            <div className="h-full bg-amber-400 transition-all duration-150" style={{ width: `${baseExpPct}%` }} />
          </div>
          <div className="flex-1 h-1 bg-[#251d15] rounded-sm overflow-hidden">
            <div className="h-full bg-sky-400 transition-all duration-150" style={{ width: `${jobExpPct}%` }} />
          </div>
        </div>
      ) : (
        <div className="fixed bottom-1 left-2 right-2 pointer-events-auto">
          <div className="bg-[#120e0b]/88 backdrop-blur-[2px] border border-[#463625] rounded px-2.5 py-1 shadow-md grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1">
            {/* Base EXP Bar */}
            <div
              className="flex items-center gap-2 text-[10px]"
              title={`Base EXP: ${player.baseExp} / ${nextBaseExp} (Base Lv.${player.baseLevel})`}
            >
              <span className="font-mono-num font-bold text-amber-300 whitespace-nowrap shrink-0">
                BASE Lv.{player.baseLevel}
                {player.baseLevel >= MAX_PLAYER_LEVEL ? ' MAX' : ''}
              </span>
              <div className="flex-1 h-1.5 bg-[#251d15] rounded-sm overflow-hidden">
                <div
                  className="h-full bg-amber-400 transition-all duration-150"
                  style={{ width: `${baseExpPct}%` }}
                />
              </div>
              <span className="font-mono-num text-[#d8c8ae] whitespace-nowrap shrink-0">
                {player.baseLevel >= MAX_PLAYER_LEVEL
                  ? 'MAX'
                  : `${player.baseExp}/${nextBaseExp} (${Math.floor(baseExpPct)}%)`}
              </span>
            </div>

            {/* Job EXP Bar */}
            <div
              className="flex items-center gap-2 text-[10px]"
              title={`Job EXP (${job.name}): ${jobProg.exp} / ${nextJobExp} (Job Lv.${jobProg.level})`}
            >
              <span className="font-mono-num font-bold text-sky-300 whitespace-nowrap shrink-0">
                JOB {job.name} JLv.{jobProg.level}
              </span>
              <div className="flex-1 h-1.5 bg-[#251d15] rounded-sm overflow-hidden">
                <div
                  className="h-full bg-sky-400 transition-all duration-150"
                  style={{ width: `${jobExpPct}%` }}
                />
              </div>
              <span className="font-mono-num text-[#cbe5f7] whitespace-nowrap shrink-0">
                {jobProg.exp}/{nextJobExp} ({Math.floor(jobExpPct)}%)
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

const SlimVitalBar: React.FC<{
  label: string;
  value: number;
  max: number;
  color: string;
  textColor: string;
}> = ({ label, value, max, color, textColor }) => {
  const pct = Math.max(0, Math.min(100, (value / Math.max(1, max)) * 100));
  return (
    <div className="flex items-center gap-1.5 text-[9.5px] leading-tight">
      <span className="w-5 text-[#c7b69b] font-semibold shrink-0">{label}</span>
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

const MenuDrawerBtn: React.FC<{
  icon: React.ReactNode;
  label: string;
  hotkey: string;
  badge?: string;
  badgeColor?: string;
  title?: string;
  onClick: () => void;
}> = ({ icon, label, hotkey, badge, badgeColor = 'text-amber-300', title, onClick }) => (
  <button
    onClick={onClick}
    title={title || `${label} (${hotkey})`}
    className="w-full flex items-center justify-between gap-2 px-2 py-1.5 rounded text-[11px] text-[#d8c8ae] hover:bg-[#2a2016] hover:text-[#fbbf24] transition-colors cursor-pointer whitespace-nowrap"
  >
    <span className="flex items-center gap-2">
      {icon}
      <span className="font-medium">{label}</span>
    </span>
    <span className="flex items-center gap-1.5">
      {badge && <span className={`font-mono-num text-[10px] font-bold ${badgeColor}`}>{badge}</span>}
      <span className="font-mono-num text-[9px] text-[#8d7b63]">({hotkey})</span>
    </span>
  </button>
);

const MobileHubTile: React.FC<{
  icon: React.ReactNode;
  label: string;
  badge?: string;
  onClick: () => void;
}> = ({ icon, label, badge, onClick }) => (
  <button
    type="button"
    onClick={onClick}
    className="relative flex flex-col items-center justify-center gap-0.5 px-1 py-1.5 rounded-md bg-[#1b150f] active:bg-[#2a2016] border border-[#3a2c1e] text-[#efe2ca] text-[10px] font-semibold transition-colors whitespace-nowrap"
  >
    <span className="shrink-0">{icon}</span>
    <span className="truncate max-w-full leading-tight">{label}</span>
    {badge && (
      <span className="absolute top-0.5 right-0.5 px-1 rounded bg-[#2a1f13]/95 border border-amber-500/40 font-mono-num text-[8px] font-bold text-amber-300 leading-tight">
        {badge}
      </span>
    )}
  </button>
);
