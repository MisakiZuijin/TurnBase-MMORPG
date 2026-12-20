import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BattleEncounter,
  LevelUpBannerEvent,
  PlayerState,
  SkillDef,
  WorldState,
} from '../types/game';
import { JOBS } from '../data/jobs';
import { ITEM_TEMPLATES } from '../data/items';
import { SHIELD_BEARER_MOB_PROFILES } from '../data/balanceConfig';
import {
  BattleAction,
  formatStatusBadge,
  formatStatusValue,
  getBuffSkillLockState,
  getDerivedStats,
  getEffectiveSkill,
  getEquippedBattleSkills,
  getSkillLevel,
  hasStatus,
  MAX_EQUIPPED_SKILLS,
  STATUS_LABELS,
} from '../engine/gameLogic';
import { getSpriteDataUrl } from '../engine/sprites';
import { audio } from '../engine/audio';
import { BattleArena3D } from './BattleArena3D';
import { KeybindConfig, formatKeyCode } from '../engine/keybinds';
import {
  Backpack,
  Crown,
  Flame,
  Footprints,
  Heart,
  HelpCircle,
  Lock,
  Shield,
  Skull,
  Sparkles,
  Swords,
  Trophy,
  Zap,
} from 'lucide-react';

interface BattleOverlayProps {
  battle: BattleEncounter;
  player: PlayerState;
  world: WorldState;
  keybinds: KeybindConfig;
  levelUpBanner?: LevelUpBannerEvent | null;
  tutorialActive?: boolean;
  onShowTutorial?: () => void;
  onSelectEnemy: (enemyId: string) => void;
  onAction: (action: BattleAction) => void;
  onCloseVictory: () => void;
}

export const BattleOverlay: React.FC<BattleOverlayProps> = ({
  battle,
  player,
  world,
  keybinds,
  levelUpBanner,
  tutorialActive,
  onShowTutorial,
  onSelectEnemy,
  onAction,
  onCloseVictory,
}) => {
  const [showItems, setShowItems] = useState(false);
  const [isAnimating, setIsAnimating] = useState(false);
  const [animBanner, setAnimBanner] = useState<string | null>(null);
  const [showBossIntro, setShowBossIntro] = useState(false);
  const logEndRef = useRef<HTMLDivElement | null>(null);

  const region = world.regions[battle.regionId];
  const job = JOBS[player.activeJob];
  const derived = getDerivedStats(player);
  const equippedSkills = getEquippedBattleSkills(player);
  const playerHardCC =
    hasStatus(player.statuses, 'stun') || hasStatus(player.statuses, 'freeze');

  const aliveEnemies = battle.enemies.filter((e) => e.hp > 0);
  const selectedEnemy =
    aliveEnemies.find((e) => e.id === battle.selectedEnemyId) || aliveEnemies[0];

  // Detect highest-threat Boss or Elite for special entrance cinematic & framing
  const bossLead = useMemo(() => {
    const boss = battle.enemies.find((e) => e.tier === 'boss');
    if (boss) return boss;
    return battle.enemies.find((e) => e.tier === 'elite') || null;
  }, [battle.enemies]);

  const isBossBattle = bossLead?.tier === 'boss';
  const isEliteBattle = bossLead?.tier === 'elite';

  // Trigger dramatic Boss / Elite Entrance Cinematic when entering battle
  useEffect(() => {
    if (bossLead) {
      setShowBossIntro(true);
      audio.crit();
      const timer = window.setTimeout(() => {
        setShowBossIntro(false);
      }, 1900);
      return () => window.clearTimeout(timer);
    }
    setShowBossIntro(false);
  }, [battle.id, bossLead]);

  const combatItems = useMemo(() => {
    return player.inventory.filter((inst) => {
      const tpl = ITEM_TEMPLATES[inst.templateId];
      if (!tpl) return false;
      return (
        tpl.category === 'potion' ||
        !!tpl.throwable ||
        tpl.utilityAction === 'smoke_bomb' ||
        (tpl.category === 'food' && (tpl.healHp || 0) > 0)
      );
    });
  }, [player.inventory]);

  useEffect(() => {
    logEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [battle.log.length]);

  const handleAnimStateChange = useCallback((playing: boolean, banner: string | null) => {
    setIsAnimating(playing);
    setAnimBanner(banner);
  }, []);

  const isEnemyPending = battle.phase === 'enemy_pending';
  const controlsLocked = isAnimating || showBossIntro || isEnemyPending || !!tutorialActive;
  const btKeys = keybinds.battle;
  const skillKeyCodes = [
    btKeys.skill1,
    btKeys.skill2,
    btKeys.skill3,
    btKeys.skill4,
    btKeys.skill5,
    btKeys.skill6,
  ];

  const triggerAction = useCallback(
    (act: BattleAction) => {
      if (controlsLocked || battle.status !== 'active') return;
      setShowItems(false);
      onAction(act);
    },
    [battle.status, controlsLocked, onAction]
  );

  // Battle Keyboard Shortcuts (Customizable via Settings -> Controls)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (tutorialActive) return;
      if (showBossIntro && (e.key === ' ' || e.key === 'Enter' || e.key === 'Escape')) {
        e.preventDefault();
        setShowBossIntro(false);
        return;
      }
      if (battle.status === 'victory') {
        if (!isAnimating && (e.key === 'Enter' || e.key === ' ')) {
          e.preventDefault();
          onCloseVictory();
        }
        return;
      }
      if (battle.status !== 'active' || controlsLocked) return;

      const code = e.code;
      const skillSlotIdx = skillKeyCodes.indexOf(code);
      if (skillSlotIdx >= 0) {
        const sk = equippedSkills[skillSlotIdx];
        if (sk && getSkillLevel(player, sk.id) > 0) {
          e.preventDefault();
          triggerAction({ type: 'skill', skill: sk, targetId: selectedEnemy?.id });
        }
        return;
      }
      if (code === btKeys.attack) {
        e.preventDefault();
        if (selectedEnemy) {
          triggerAction({ type: 'attack', targetId: selectedEnemy.id });
        }
      } else if (code === btKeys.guard) {
        e.preventDefault();
        triggerAction({ type: 'guard' });
      } else if (code === btKeys.items) {
        e.preventDefault();
        setShowItems((v) => !v);
      } else if (code === btKeys.flee) {
        e.preventDefault();
        triggerAction({ type: 'flee' });
      } else if (code === btKeys.cycleTarget && aliveEnemies.length > 1) {
        e.preventDefault();
        const curIdx = aliveEnemies.findIndex((en) => en.id === selectedEnemy?.id);
        const nextEn = aliveEnemies[(curIdx + 1) % aliveEnemies.length];
        if (nextEn) onSelectEnemy(nextEn.id);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    aliveEnemies,
    battle.status,
    btKeys,
    controlsLocked,
    equippedSkills,
    isAnimating,
    onCloseVictory,
    onSelectEnemy,
    player,
    selectedEnemy,
    showBossIntro,
    skillKeyCodes,
    triggerAction,
    tutorialActive,
  ]);

  const castSkill = (sk: SkillDef) => {
    triggerAction({ type: 'skill', skill: sk, targetId: selectedEnemy?.id });
  };

  const frameBorder = isBossBattle
    ? 'border-red-700/85 shadow-[0_0_38px_rgba(185,28,28,0.35)]'
    : isEliteBattle
      ? 'border-amber-600/85 shadow-[0_0_30px_rgba(217,119,6,0.28)]'
      : 'border-[#523f2a]';

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-2 sm:p-3 bg-[#080605]/92">
      {/* ZERO-SCROLL VIEWPORT-LOCKED BATTLE WINDOW */}
      <div
        className={`w-full max-w-5xl h-[94vh] max-h-[760px] flex flex-col bg-[#14100c] border ${frameBorder} rounded-md overflow-hidden`}
      >
        {/* ZONE 1: COMPACT BATTLE HEADER (~38px) */}
        <div
          className={`shrink-0 flex items-center justify-between gap-2 px-3.5 py-2 border-b ${
            isBossBattle
              ? 'bg-gradient-to-r from-[#2b0f10] via-[#1c130f] to-[#261010] border-red-900/70'
              : isEliteBattle
                ? 'bg-gradient-to-r from-[#271b0d] via-[#1b150f] to-[#24190d] border-amber-800/60'
                : 'bg-[#1b150f] border-[#3d2f20]'
          }`}
        >
          <div className="flex items-center gap-2 min-w-0">
            {isBossBattle ? (
              <Crown className="w-4 h-4 text-red-400 shrink-0" />
            ) : isEliteBattle ? (
              <Flame className="w-4 h-4 text-amber-400 shrink-0" />
            ) : (
              <Swords className="w-4 h-4 text-[#e3a849] shrink-0" />
            )}
            <span
              className={`font-display text-sm font-bold whitespace-nowrap ${
                isBossBattle ? 'text-red-300' : isEliteBattle ? 'text-amber-300' : 'text-[#f7ebd4]'
              }`}
            >
              {isBossBattle ? 'BOSS ENCOUNTER' : isEliteBattle ? 'ELITE BATTLE' : 'BATTLE'}
            </span>
            <span className="text-xs text-[#a99476] truncate">
              · {region.name} ({region.dangerLabel})
            </span>
          </div>

          <div className="flex items-center gap-3 text-xs font-mono-num text-[#d7c4a5] shrink-0">
            {animBanner ? (
              <span className="font-sans font-bold text-[#fbbf24] truncate max-w-[240px]">
                {animBanner}
              </span>
            ) : isEnemyPending ? (
              <span className="font-sans font-bold text-rose-300 animate-pulse">
                Enemy Responding...
              </span>
            ) : null}
            <span className="font-bold">Round #{battle.round}</span>
            <span
              className="text-[11px] text-cyan-300 font-semibold hidden sm:inline"
              title={`Speed ${derived.speed} (Job Base ${job.baseSpeed} + 1 per 2 AGI + gear). Gains +${derived.speed} Swift Gauge per turn — at 100 grants a free bonus Swift Turn!`}
            >
              SPD {derived.speed} · Swift {battle.swiftGauge || 0}/100
            </span>
            {derived.gearPenalties.length > 0 && (
              <span className="text-red-400 font-semibold hidden sm:inline">Gear Penalty</span>
            )}
            {onShowTutorial && (
              <button
                onClick={onShowTutorial}
                title="Battle Guide & Controls"
                className="p-1 rounded bg-[#271e15] hover:bg-[#382b1e] border border-[#4e3b26] text-amber-300 cursor-pointer"
              >
                <HelpCircle className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* ZONE 2: FLEXIBLE SEMI-3D BATTLE STAGE (Fills remaining space cleanly) */}
        <div className="relative flex-1 min-h-[175px] border-b border-[#3a2d1f] overflow-hidden">
          <BattleArena3D
            battle={battle}
            player={player}
            region={region}
            selectedEnemyId={selectedEnemy?.id}
            onSelectEnemy={onSelectEnemy}
            onAnimStateChange={handleAnimStateChange}
          />

          {/* BOSS / ELITE DRAMATIC ENTRANCE CINEMATIC OVERLAY */}
          {showBossIntro && bossLead && (
            <div
              onClick={() => setShowBossIntro(false)}
              className="absolute inset-0 z-20 flex flex-col items-center justify-center overflow-hidden cursor-pointer bg-black/80 backdrop-blur-[2px]"
            >
              {/* Sweeping diagonal crimson/gold banner slash */}
              <div
                className={`animate-boss-slash absolute inset-x-[-15%] h-28 border-y-2 ${
                  isBossBattle
                    ? 'bg-gradient-to-r from-red-950/90 via-red-800/85 to-red-950/90 border-red-400/80'
                    : 'bg-gradient-to-r from-amber-950/90 via-amber-700/80 to-amber-950/90 border-amber-300/80'
                }`}
              />

              {/* Pulsing Energy Halo behind Boss Sprite */}
              <div
                className={`animate-boss-aura absolute w-44 h-44 rounded-full blur-2xl ${
                  isBossBattle ? 'bg-red-600/55' : 'bg-amber-500/45'
                }`}
              />

              {/* Boss Sprite Zoom Reveal + Title */}
              <div className="relative z-10 flex flex-col items-center text-center px-4">
                <div
                  className={`text-[11px] font-mono-num font-bold uppercase tracking-[0.28em] mb-1 ${
                    isBossBattle ? 'text-red-200' : 'text-amber-200'
                  }`}
                >
                  {isBossBattle ? '⚠ Ancient Threat Awakens ⚠' : '⚔ Elite Challenger Appears ⚔'}
                </div>

                <img
                  src={getSpriteDataUrl(bossLead.spriteKey)}
                  alt={bossLead.name}
                  className="animate-boss-zoom w-24 h-24 sm:w-28 sm:h-28 pixelated drop-shadow-[0_0_22px_rgba(255,100,80,0.75)]"
                />

                <h3
                  className={`animate-boss-banner font-display text-2xl sm:text-3xl font-extrabold uppercase drop-shadow-[0_3px_12px_rgba(0,0,0,0.95)] mt-1 ${
                    isBossBattle ? 'text-red-100' : 'text-amber-100'
                  }`}
                >
                  {bossLead.name}
                </h3>

                <div className="text-xs font-mono-num text-[#f4e4c7]/90 mt-0.5">
                  {isBossBattle ? 'BOSS' : 'ELITE'} · Lv.{bossLead.level} · HP {bossLead.maxHp}
                  {bossLead.maxShield ? ` · SHIELD ${bossLead.maxShield}` : ''} · Click or press Space to skip
                </div>
              </div>
            </div>
          )}
          {/* LEVEL-UP CELEBRATORY FLOATING BANNER IN BATTLE */}
          {levelUpBanner && (
            <div className="pointer-events-none absolute top-4 left-1/2 -translate-x-1/2 z-30 flex flex-col items-center animate-bounce">
              <div
                className={`px-6 py-2 rounded border-2 shadow-2xl backdrop-blur-sm ${
                  levelUpBanner.kind === 'job'
                    ? 'bg-sky-950/90 border-cyan-300 text-cyan-100 shadow-cyan-500/40'
                    : 'bg-amber-950/90 border-amber-300 text-amber-100 shadow-amber-500/40'
                }`}
              >
                <div className="font-display text-lg font-extrabold tracking-wider text-center">
                  {levelUpBanner.label}
                </div>
                <div className="text-[11px] font-mono-num text-center opacity-90">
                  {levelUpBanner.subtitle}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* ZONE 3: COMPACT VITALS & ENEMY TARGET ROW (~74px, zero scroll) */}
        <div className="shrink-0 grid grid-cols-1 md:grid-cols-12 gap-2 px-3 py-2 bg-[#17120d] border-b border-[#2e2318]">
          {/* Player & Party Compact Vitals */}
          <div className="md:col-span-5 flex flex-col justify-center gap-1 bg-[#120e0a] border border-[#34271b] rounded px-2.5 py-1.5">
            <div className="flex items-center justify-between gap-2 text-[11px]">
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="font-display font-bold text-[#f7ebd4] truncate">{player.name}</span>
                <span className="text-[10px] font-mono-num text-[#d4a24c] shrink-0">
                  Lv.{player.baseLevel} {job.name}
                </span>
              </div>
              <span className="text-[10px] font-mono-num text-[#9f8c70] shrink-0">
                ATK {derived.atk} · MAG {derived.mag} · DEF {derived.def}
                {derived.subWeaponGuardRate > 0 ? ` · BLK ${derived.subWeaponGuardRate}%` : ''}
                {derived.subWeaponFollowUpChance > 0 ? ` · SUB ${derived.subWeaponFollowUpChance}%` : ''}
              </span>
            </div>

            {/* 3 Slim Inline Vital Bars */}
            <div className="grid grid-cols-3 gap-2 text-[10px] font-mono-num">
              <div className="space-y-0.5">
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-0.5 text-red-300"><Heart className="w-2.5 h-2.5" />HP</span>
                  <span className="text-[#f4e7ce]">{Math.round(player.hp)}/{player.maxHp}</span>
                </div>
                <div className="h-1.5 bg-[#231b14] rounded-sm overflow-hidden">
                  <div
                    className="h-full bg-red-600 transition-all duration-200"
                    style={{ width: `${Math.max(0, Math.min(100, (player.hp / player.maxHp) * 100))}%` }}
                  />
                </div>
              </div>

              <div className="space-y-0.5">
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-0.5 text-blue-300"><Sparkles className="w-2.5 h-2.5" />MP</span>
                  <span className="text-[#f4e7ce]">{Math.round(player.mp)}/{player.maxMp}</span>
                </div>
                <div className="h-1.5 bg-[#231b14] rounded-sm overflow-hidden">
                  <div
                    className="h-full bg-blue-500 transition-all duration-200"
                    style={{ width: `${Math.max(0, Math.min(100, (player.mp / player.maxMp) * 100))}%` }}
                  />
                </div>
              </div>

              <div className="space-y-0.5">
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-0.5 text-emerald-300"><Zap className="w-2.5 h-2.5" />STM</span>
                  <span className="text-[#f4e7ce]">{Math.round(player.stamina)}/{player.maxStamina}</span>
                </div>
                <div className="h-1.5 bg-[#231b14] rounded-sm overflow-hidden">
                  <div
                    className="h-full bg-emerald-500 transition-all duration-200"
                    style={{ width: `${Math.max(0, Math.min(100, (player.stamina / player.maxStamina) * 100))}%` }}
                  />
                </div>
              </div>
            </div>

            {/* Active Statuses or Party Strip (Single ultra-compact line) */}
            {(player.statuses.length > 0 || player.allies.length > 0) && (
              <div className="flex items-center gap-2 text-[10px] truncate pt-0.5 border-t border-[#241c14]">
                {player.statuses.map((st) => {
                  const info = STATUS_LABELS[st.type];
                  return (
                    <span
                      key={st.type}
                      className="font-semibold font-mono-num shrink-0"
                      style={{ color: info.color }}
                      title={formatStatusBadge(st)}
                    >
                      {formatStatusBadge(st)}
                    </span>
                  );
                })}
                {player.allies.map((al) => (
                  <span key={al.id} className="text-sky-300 font-mono-num shrink-0">
                    {al.name.split(' ')[0]} {Math.max(0, Math.round(al.hp))}/{al.maxHp}
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* Horizontal Enemy Target Cards (All 1–3 enemies visible in 1 single row!) */}
          <div className="md:col-span-7 grid grid-cols-1 sm:grid-cols-3 gap-1.5">
            {battle.enemies.map((mob) => {
              const isDead = mob.hp <= 0;
              const isSelected = selectedEnemy?.id === mob.id && !isDead;
              const tierLabel = mob.tier === 'boss' ? 'BOSS' : mob.tier === 'elite' ? 'ELITE' : 'MOB';
              const tierColor =
                mob.tier === 'boss' ? 'text-red-400' : mob.tier === 'elite' ? 'text-amber-300' : 'text-[#a8957a]';

              return (
                <button
                  key={mob.id}
                  disabled={isDead}
                  onClick={() => onSelectEnemy(mob.id)}
                  className={`flex flex-col justify-center text-left px-2.5 py-1.5 rounded border transition-colors ${
                    isDead
                      ? 'bg-[#110d0a] border-[#261d15] opacity-40 cursor-default'
                      : isSelected
                        ? 'bg-[#281c14] border-[#e3a849] cursor-pointer'
                        : 'bg-[#14100c] border-[#34271b] hover:border-[#6e5538] cursor-pointer'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1.5">
                    <div className="flex items-center gap-1.5 min-w-0">
                      {isDead ? (
                        <Skull className="w-3.5 h-3.5 text-[#6e5c48] shrink-0" />
                      ) : (
                        <img
                          src={getSpriteDataUrl(mob.spriteKey)}
                          alt={mob.name}
                          className="w-5 h-5 pixelated shrink-0"
                        />
                      )}
                      <span className="text-[11px] font-bold text-[#f7ebd4] truncate">{mob.name}</span>
                      {!isDead && SHIELD_BEARER_MOB_PROFILES[mob.templateId] && (
                        <span
                          className="shrink-0 text-cyan-300"
                          title={`Shield Bearer — Can activate ${SHIELD_BEARER_MOB_PROFILES[mob.templateId].skillName}`}
                        >
                          <Shield className="w-3 h-3" />
                        </span>
                      )}
                    </div>
                    <span className={`text-[9px] font-mono-num font-bold shrink-0 ${tierColor}`}>
                      {tierLabel} Lv.{mob.level}
                    </span>
                  </div>

                  {!isDead && (
                    <>
                      {mob.maxShield && (mob.shield || 0) > 0 && (
                        <div className="flex items-center gap-1.5 mt-1">
                          <div className="flex-1 h-1.5 bg-[#09131d] rounded-sm overflow-hidden border border-cyan-500/40">
                            <div
                              className="h-full bg-cyan-400 transition-all duration-200"
                              style={{ width: `${Math.max(0, ((mob.shield || 0) / Math.max(1, mob.maxShield)) * 100)}%` }}
                            />
                          </div>
                          <span className="text-[9px] font-mono-num text-cyan-300 font-bold tabular-nums shrink-0">
                            SHD {Math.round(mob.shield || 0)}
                          </span>
                        </div>
                      )}
                      <div className="flex items-center gap-1.5 mt-1">
                        <div className="flex-1 h-1.5 bg-[#0e0b09] rounded-sm overflow-hidden">
                          <div
                            className={
                              mob.tier === 'boss'
                                ? 'h-full bg-red-500 transition-all duration-200'
                                : mob.tier === 'elite'
                                  ? 'h-full bg-amber-500 transition-all duration-200'
                                  : 'h-full bg-orange-500 transition-all duration-200'
                            }
                            style={{ width: `${Math.max(0, (mob.hp / mob.maxHp) * 100)}%` }}
                          />
                        </div>
                        <span className="text-[10px] font-mono-num text-[#f2e4ca] tabular-nums shrink-0">
                          {Math.max(0, Math.round(mob.hp))}/{mob.maxHp}
                        </span>
                      </div>
                      {mob.statuses.length > 0 && (
                        <div className="flex gap-1.5 mt-0.5 text-[9px] truncate">
                          {mob.statuses.slice(0, 3).map((st) => {
                            const info = STATUS_LABELS[st.type];
                            return (
                              <span
                                key={st.type}
                                className="font-semibold font-mono-num"
                                style={{ color: info.color }}
                                title={formatStatusBadge(st)}
                              >
                                {formatStatusBadge(st)}
                              </span>
                            );
                          })}
                        </div>
                      )}
                    </>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* ZONE 4: COMPACT COMMAND DECK + AUTO-SCROLLING BATTLE LOG (~195px, ZERO PAGE SCROLL) */}
        <div className="shrink-0 grid grid-cols-1 lg:grid-cols-12 gap-2.5 p-2.5 bg-[#14100c]">
          {/* Left: Commands / Skills / Items OR Victory Panel */}
          <div className="lg:col-span-8 flex flex-col justify-between gap-2">
            {battle.status === 'victory' ? (
              <div className="h-[178px] bg-[#1b150e] border border-[#c88d32] rounded p-4 flex flex-col sm:flex-row items-center justify-between gap-4">
                <div className="flex items-start gap-3">
                  <Trophy className="w-8 h-8 text-[#f2c15a] shrink-0 mt-0.5" />
                  <div>
                    <h3 className="font-display text-lg font-bold text-[#f7ebd4]">
                      Victory!
                    </h3>
                    <div className="text-xs font-mono-num text-[#d8c4a4] mt-1">
                      +{battle.victorySummary?.exp || 0} Base EXP · +{battle.victorySummary?.jobExp || 0} Job EXP · +{battle.victorySummary?.gold || 0} Gold
                    </div>
                    {battle.victorySummary && battle.victorySummary.drops.length > 0 && (
                      <div className="text-xs text-amber-300 mt-1 line-clamp-2">
                        Loot obtained: {battle.victorySummary.drops.join(', ')}
                      </div>
                    )}
                  </div>
                </div>
                <button
                  disabled={isAnimating}
                  onClick={onCloseVictory}
                  className="px-5 py-2.5 bg-[#c88d32] hover:bg-[#dba142] disabled:opacity-50 text-[#140f0a] font-bold text-sm rounded cursor-pointer shrink-0 whitespace-nowrap"
                >
                  Continue Exploring (Enter)
                </button>
              </div>
            ) : (
              <>
                {/* Primary Action Row (4 Compact Buttons with Live Custom Hotkeys) */}
                <div className="grid grid-cols-4 gap-1.5">
                  <button
                    disabled={controlsLocked || !selectedEnemy}
                    onClick={() => selectedEnemy && triggerAction({ type: 'attack', targetId: selectedEnemy.id })}
                    className="flex items-center justify-center gap-1.5 py-2 px-2 bg-[#c88d32] hover:bg-[#dba142] disabled:opacity-50 text-[#140f0a] font-bold text-xs rounded cursor-pointer whitespace-nowrap"
                  >
                    <Swords className="w-3.5 h-3.5 shrink-0" />
                    <span>Attack</span>
                    <span className="text-[9px] font-mono opacity-80">[{formatKeyCode(btKeys.attack)}]</span>
                  </button>
                  <button
                    disabled={controlsLocked}
                    onClick={() => triggerAction({ type: 'guard' })}
                    title={
                      playerHardCC
                        ? 'Break free from Stun/Freeze immediately, reduce incoming damage by 25%, recover +10 STM & +5 MP'
                        : 'Reduce incoming damage by 25%, recover +10 STM & +5 MP'
                    }
                    className={`flex items-center justify-center gap-1.5 py-2 px-2 disabled:opacity-50 border font-semibold text-xs rounded cursor-pointer whitespace-nowrap ${
                      playerHardCC
                        ? 'bg-amber-950/70 hover:bg-amber-900/70 border-amber-400 text-amber-200 animate-pulse'
                        : 'bg-[#241c14] hover:bg-[#31261b] border-[#4f3d28] text-[#ecdcc1]'
                    }`}
                  >
                    <Shield className={`w-3.5 h-3.5 shrink-0 ${playerHardCC ? 'text-amber-300' : 'text-sky-400'}`} />
                    <span>{playerHardCC ? 'Clear CC' : 'Guard'}</span>
                    <span className="text-[9px] font-mono text-amber-300/80">[{formatKeyCode(btKeys.guard)}]</span>
                  </button>
                  <button
                    disabled={controlsLocked}
                    onClick={() => setShowItems((v) => !v)}
                    className={`flex items-center justify-center gap-1.5 py-2 px-2 border font-semibold text-xs rounded cursor-pointer whitespace-nowrap disabled:opacity-50 ${
                      showItems
                        ? 'bg-[#35281b] border-[#c88d32] text-[#f7ebd4]'
                        : 'bg-[#241c14] hover:bg-[#31261b] border-[#4f3d28] text-[#ecdcc1]'
                    }`}
                  >
                    <Backpack className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    <span>{showItems ? 'Skills' : `Items (${combatItems.length})`}</span>
                    <span className="text-[9px] font-mono text-amber-300/80">[{formatKeyCode(btKeys.items)}]</span>
                  </button>
                  <button
                    disabled={controlsLocked}
                    onClick={() => triggerAction({ type: 'flee' })}
                    className="flex items-center justify-center gap-1.5 py-2 px-2 bg-[#231814] hover:bg-[#34211b] disabled:opacity-50 border border-[#56332a] text-[#f0c7bd] font-semibold text-xs rounded cursor-pointer whitespace-nowrap"
                  >
                    <Footprints className="w-3.5 h-3.5 text-orange-400 shrink-0" />
                    <span>Flee</span>
                    <span className="text-[9px] font-mono text-orange-300/80">[{formatKeyCode(btKeys.flee)}]</span>
                  </button>
                </div>

                {/* Fixed-Height 2x2 Skill Grid OR Combat Item Drawer (Never expands height!) */}
                {showItems ? (
                  <div className="h-[132px] bg-[#18130e] border border-[#463522] rounded p-2 overflow-y-auto">
                    {combatItems.length === 0 ? (
                      <div className="h-full flex items-center justify-center text-xs text-[#9b886d]">
                        No combat potions, throwables, or smoke bombs in your backpack.
                      </div>
                    ) : (
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                        {combatItems.map((inst) => {
                          const tpl = ITEM_TEMPLATES[inst.templateId];
                          return (
                            <button
                              key={inst.uid}
                              disabled={controlsLocked}
                              onClick={() =>
                                triggerAction({
                                  type: 'item',
                                  templateId: inst.templateId,
                                  targetId: selectedEnemy?.id,
                                })
                              }
                              className="p-2 bg-[#211912] hover:bg-[#2c2117] border border-[#3f3021] rounded text-left cursor-pointer disabled:opacity-50"
                            >
                              <div className="flex justify-between items-center text-[11px] font-semibold text-[#f3e4c9]">
                                <span className="truncate">{tpl.name}</span>
                                <span className="font-mono-num text-[#c8a263] ml-1">x{inst.quantity}</span>
                              </div>
                              <div className="text-[10px] text-[#9f8b6f] truncate mt-0.5">
                                {tpl.throwable
                                  ? `Throw ${tpl.throwable.damage} DMG`
                                  : tpl.utilityAction === 'smoke_bomb'
                                    ? '100% Safe Escape'
                                    : tpl.description}
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5 h-[132px]">
                    {Array.from({ length: MAX_EQUIPPED_SKILLS }, (_, idx) => {
                      const sk = equippedSkills[idx];
                      if (!sk) {
                        return (
                          <div
                            key={`empty_slot_${idx}`}
                            className="px-2 py-1.5 rounded border border-dashed border-[#2f251a] bg-[#130f0b]/80 flex flex-col justify-center opacity-60"
                            title="Open Skill Tree (K) after battle to equip up to 6 active skills"
                          >
                            <div className="flex items-center justify-between text-[11px] text-[#7a6952] font-semibold">
                              <span>[{formatKeyCode(skillKeyCodes[idx])}] Empty Slot</span>
                              <Lock className="w-3 h-3 shrink-0" />
                            </div>
                            <div className="text-[9px] text-[#665743] truncate mt-0.5">
                              Equip skills in Tree
                            </div>
                          </div>
                        );
                      }

                      const rank = Math.max(1, getSkillLevel(player, sk.id));
                      const eff = getEffectiveSkill(sk, rank, player);
                      const cd = player.cooldowns[sk.id] || 0;
                      const buffLock = getBuffSkillLockState(player, sk);
                      const notEnoughRes = player.mp < eff.mpCost || player.stamina < eff.staminaCost;
                      const disabled = controlsLocked || cd > 0 || buffLock.locked || notEnoughRes;

                      const previewParts: string[] = [];
                      if (eff.damageMult && (eff.estimatedPower || 0) > 0) {
                        previewParts.push(`${sk.aoeRadius > 0 ? 'AoE ' : ''}~${eff.estimatedPower} DMG`);
                      } else if (eff.damageMult) {
                        previewParts.push(`${sk.aoeRadius > 0 ? 'AoE ' : ''}${Math.round(eff.damageMult * 100)}% DMG`);
                      }
                      if (eff.healAmount) {
                        previewParts.push(`Heal +${eff.healAmount}`);
                      }
                      if (eff.selfStatus) {
                        previewParts.push(formatStatusValue(eff.selfStatus.type, eff.selfStatus.power));
                      }
                      if (eff.statusApply) {
                        previewParts.push(formatStatusValue(eff.statusApply.type, eff.statusApply.power));
                      }
                      if (sk.special === 'summon_skeleton') {
                        previewParts.push('Summon Ally');
                      }
                      if (sk.special === 'purify') {
                        previewParts.push('Purify');
                      }

                      const buffBadge =
                        buffLock.reason === 'active'
                          ? `Active ${buffLock.turnsLeft}t`
                          : `Buff CD ${buffLock.turnsLeft}t`;
                      const buffReasonText =
                        buffLock.reason === 'active'
                          ? `Buff already active (${buffLock.turnsLeft}t left)`
                          : `Buff recovery cooldown (${buffLock.turnsLeft}t left)`;
                      const previewText =
                        buffLock.locked
                          ? buffReasonText
                          : previewParts.length > 0
                            ? previewParts.slice(0, 2).join(' · ')
                            : sk.description;
                      const scalingHint = sk.scalingStat
                        ? ` · Scales w/ ${sk.scalingStat.toUpperCase()} +${eff.statFlatBonus}`
                        : '';

                      return (
                        <button
                          key={sk.id}
                          disabled={disabled}
                          onClick={() => castSkill(sk)}
                          title={`${sk.name} (Lv.${rank}/${sk.maxLevel}${scalingHint}) — ${sk.description}`}
                          className={`px-2 py-1.5 rounded border text-left transition-colors flex flex-col justify-center ${
                            disabled
                              ? 'bg-[#17120e] border-[#2d2318] opacity-50 cursor-not-allowed'
                              : 'bg-[#201812] hover:bg-[#2c2117] border-[#4f3c26] hover:border-[#d59c3f] cursor-pointer'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-1">
                            <span className="text-[11px] font-bold text-[#f6e8cf] truncate flex items-center gap-1">
                              <span
                                className="w-2 h-2 rounded-sm shrink-0"
                                style={{ backgroundColor: sk.color }}
                              />
                              [{formatKeyCode(skillKeyCodes[idx])}] {sk.name}
                            </span>
                            {buffLock.locked ? (
                              <span className="text-[9px] text-cyan-300 font-mono-num font-bold shrink-0">
                                {buffBadge}
                              </span>
                            ) : cd > 0 ? (
                              <span className="text-[10px] text-amber-400 font-mono-num font-bold shrink-0">
                                CD {cd}
                              </span>
                            ) : (
                              <span className="text-[9px] font-mono-num text-[#b8a384] shrink-0">
                                <span className="text-amber-300 font-semibold mr-1">Lv.{rank}</span>
                                {eff.mpCost > 0 ? `${eff.mpCost}M` : ''}
                                {eff.mpCost > 0 && eff.staminaCost > 0 ? '/' : ''}
                                {eff.staminaCost > 0 ? `${eff.staminaCost}S` : ''}
                              </span>
                            )}
                          </div>
                          <div className="text-[10px] font-mono-num text-[#d8be94] truncate mt-0.5">
                            {previewText}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </>
            )}
          </div>

          {/* Right: Compact Fixed-Height Auto-Scrolling Battle Log */}
          <div className="lg:col-span-4 h-[178px] flex flex-col bg-[#100c09] border border-[#34271b] rounded overflow-hidden">
            <div className="shrink-0 flex items-center justify-between px-2.5 py-1 bg-[#18130e] border-b border-[#2b2117] text-[10px] font-semibold text-[#b8a384]">
              <span>Battle Log</span>
              <span className="truncate max-w-[160px] text-[#d4a24c]">
                {isEnemyPending
                  ? 'Enemy Turn (1s)...'
                  : controlsLocked
                    ? 'Acting...'
                    : `Target: ${selectedEnemy?.name || '—'} [${formatKeyCode(btKeys.cycleTarget)}]`}
              </span>
            </div>
            <div className="flex-1 overflow-y-auto p-2 space-y-1 text-[11px] leading-snug">
              {battle.log.map((line) => (
                <div
                  key={line.id}
                  className={
                    line.tone === 'player'
                      ? 'text-[#f3deb6]'
                      : line.tone === 'enemy'
                        ? 'text-red-300'
                        : line.tone === 'ally'
                          ? 'text-sky-300'
                          : line.tone === 'loot'
                            ? 'text-amber-300 font-semibold'
                            : 'text-[#a38f73]'
                  }
                >
                  {line.text}
                </div>
              ))}
              <div ref={logEndRef} />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
