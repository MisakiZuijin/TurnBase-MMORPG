import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActiveModal,
  ChestEntity,
  JobId,
  LevelUpBannerEvent,
  NpcEntity,
  ResourceNode,
  ScreenMode,
  SkillDef,
  StatusEffectType,
} from './types/game';
import { JOBS } from './data/jobs';
import { ITEM_TEMPLATES } from './data/items';
import {
  isOreNodeKind,
  JOB_MAX_DASH_CHARGES,
  LEVEL_UP_SKILL_POINTS,
  LEVEL_UP_STAT_POINTS,
  MAX_PARTY_TOTAL_MEMBERS,
} from './data/balanceConfig';
import { getActiveWorldEventDef } from './data/worldEvents';
import {
  applyStatus,
  clearSavedGame,
  createNewGame,
  formatCountdownMmSs,
  FxSink,
  GameBundle,
  gatherResource,
  getEquippedActionSlots,
  getGatherStaminaCost,
  getResourceChargeStatus,
  grantExperience,
  hasSavedGame,
  interactNearby,
  isResourceReady,
  loadGame,
  pickupNearbyGroundLoot,
  pushLog,
  pushWorldFeed,
  respawnPlayerInTown,
  saveGame,
  useConsumableItem,
} from './engine/gameLogic';
import {
  castRealtimeSkill,
  createRealtimeState,
  cycleTrainingDummyArmor,
  performRealtimeBasicAttack,
  performRealtimeDash,
  performRealtimeSubWeaponSkill,
  RealtimeState,
  spawnRealtimeGuildTrial,
  throwRealtimePotion,
  tickRealtimeWorld,
  tryTriggerRealtimePortal,
} from './engine/realtimeEngine';
import { isPlayerNameValid, MultiplayerClient, SyncedVisualActionPayload } from './engine/multiplayer';
import { getPlayerHeroSpriteKey } from './engine/sprites';
import {
  getTutorialFlags,
  KeybindConfig,
  loadKeybinds,
  markTutorialSeen,
  resetKeybinds,
  saveKeybinds,
} from './engine/keybinds';
import {
  CameraFocusTarget,
  createRenderState,
  RenderContextState,
  renderHD2DWorld,
  screenToTile,
  screenToWorldPos,
} from './engine/renderer';
import { audio, getRegionBgmTrack } from './engine/audio';
import { TitleScreen } from './components/TitleScreen';
import { HUD } from './components/HUD';
import { GameModals } from './components/GameModals';
import { TutorialOverlay } from './components/TutorialOverlay';
import { TownIntroOverlay } from './components/TownIntroOverlay';
import { MobileControls, MobilePortraitOverlay } from './components/MobileControls';
import { useMobileLandscape } from './hooks/useMobileLandscape';

export default function App() {
  const mobile = useMobileLandscape();
  const [portraitDismissed, setPortraitDismissed] = useState(false);
  const [screen, setScreen] = useState<ScreenMode>('TITLE');
  const [saveExists, setSaveExists] = useState<boolean>(() => hasSavedGame());
  const [activeModal, setActiveModal] = useState<ActiveModal>(null);
  const [activeChest, setActiveChest] = useState<ChestEntity | null>(null);
  const [activeNpc, setActiveNpc] = useState<NpcEntity | null>(null);
  const [muted, setMuted] = useState<boolean>(() => audio.getSettings().muted);
  const [keybinds, setKeybinds] = useState<KeybindConfig>(() => loadKeybinds());
  const [tutorialMode, setTutorialMode] = useState<'overworld' | 'battle' | null>(null);
  const [townIntroActive, setTownIntroActive] = useState(false);
  const [levelUpBanner, setLevelUpBanner] = useState<LevelUpBannerEvent | null>(null);
  const [isRebindingKey, setIsRebindingKey] = useState(false);
  const [targetingSkill, setTargetingSkill] = useState<SkillDef | null>(null);
  const [targetingThrowableId, setTargetingThrowableId] = useState<string | null>(null);
  const [hudChatOpen, setHudChatOpen] = useState(false);
  const [gatheringAction, setGatheringAction] = useState<{
    node: ResourceNode;
    isOre: boolean;
    startedAt: number;
    durationMs: number;
    progress: number;
    remainingSec: number;
  } | null>(null);
  const [focusedRemotePlayerId, setFocusedRemotePlayerId] = useState<string | null>(null);
  const [, setHudVersion] = useState(0);

  // Core simulation lives in refs so the 60fps real-time loop stays isolated from React renders
  const gameRef = useRef<GameBundle>(createNewGame('Kaelen', 'knight'));
  const renderStateRef = useRef<RenderContextState>(createRenderState());
  const rtStateRef = useRef<RealtimeState>(createRealtimeState());
  const mpRef = useRef<MultiplayerClient | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const heldKeysRef = useRef<Set<string>>(new Set());
  const joystickVecRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const lastTouchDirRef = useRef<{ x: number; y: number }>({ x: 1, y: 0 });
  const mouseWorldRef = useRef<{ x: number; y: number } | null>(null);
  const isMobileTouchRef = useRef<boolean>(mobile.isMobileTouch);
  isMobileTouchRef.current = mobile.isMobileTouch;
  const keybindsRef = useRef<KeybindConfig>(keybinds);
  keybindsRef.current = keybinds;

  const screenRef = useRef<ScreenMode>(screen);
  screenRef.current = screen;
  const activeModalRef = useRef<ActiveModal>(activeModal);
  activeModalRef.current = activeModal;
  const tutorialModeRef = useRef<'overworld' | 'battle' | null>(tutorialMode);
  tutorialModeRef.current = tutorialMode;
  const townIntroRef = useRef<boolean>(townIntroActive);
  townIntroRef.current = townIntroActive;
  const gatheringRef = useRef<typeof gatheringAction>(gatheringAction);
  gatheringRef.current = gatheringAction;
  const levelUpTimerRef = useRef<number | null>(null);
  const lastKnownLevelsRef = useRef<{ jobId: JobId; baseLevel: number; jobLevel: number }>({
    jobId: gameRef.current.player.activeJob,
    baseLevel: gameRef.current.player.baseLevel,
    jobLevel: gameRef.current.player.jobProgress[gameRef.current.player.activeJob]?.level ?? 1,
  });

  useEffect(() => {
    return audio.subscribe((s) => setMuted(s.muted));
  }, []);

  const triggerLevelUpCelebration = useCallback(
    (kind: 'base' | 'job', level: number, label: string, subtitle: string) => {
      renderStateRef.current.levelUpVfx = {
        kind,
        startedAt: performance.now(),
      };
      const banner: LevelUpBannerEvent = {
        id: `lvup_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        kind,
        level,
        label,
        subtitle,
        createdAt: performance.now(),
      };
      setLevelUpBanner(banner);
      if (levelUpTimerRef.current !== null) {
        window.clearTimeout(levelUpTimerRef.current);
      }
      levelUpTimerRef.current = window.setTimeout(() => {
        setLevelUpBanner((curr) => (curr?.id === banner.id ? null : curr));
        levelUpTimerRef.current = null;
      }, 2700);
    },
    []
  );

  useEffect(() => {
    return () => {
      if (levelUpTimerRef.current !== null) {
        window.clearTimeout(levelUpTimerRef.current);
      }
    };
  }, []);

  const syncHud = useCallback(() => {
    const p = gameRef.current.player;
    const curJobLv = p.jobProgress[p.activeJob]?.level ?? 1;
    const prev = lastKnownLevelsRef.current;
    if (prev.jobId === p.activeJob) {
      if (p.baseLevel > prev.baseLevel) {
        triggerLevelUpCelebration(
          'base',
          p.baseLevel,
          'BASE LEVEL UP!',
          `Level ${p.baseLevel} reached · +${LEVEL_UP_STAT_POINTS} Stat Points, +${LEVEL_UP_SKILL_POINTS} Skill Points`
        );
      } else if (curJobLv > prev.jobLevel) {
        triggerLevelUpCelebration(
          'job',
          curJobLv,
          'JOB LEVEL UP!',
          `${JOBS[p.activeJob].name} Job Lv.${curJobLv} mastered`
        );
      }
    }
    lastKnownLevelsRef.current = {
      jobId: p.activeJob,
      baseLevel: p.baseLevel,
      jobLevel: curJobLv,
    };
    setHudVersion((v) => v + 1);
  }, [triggerLevelUpCelebration]);

  const clearHeldMovement = useCallback(() => {
    heldKeysRef.current.clear();
    joystickVecRef.current = { x: 0, y: 0 };
  }, []);

  const handleMobileMoveVector = useCallback((dx: number, dy: number) => {
    joystickVecRef.current = { x: dx, y: dy };
    const mag = Math.hypot(dx, dy);
    if (mag > 0.15) {
      lastTouchDirRef.current = { x: dx / mag, y: dy / mag };
    }
  }, []);

  const fxSink = useCallback((): FxSink => {
    const rc = renderStateRef.current;
    return {
      floatText: (x, y, text, color, isCrit) => {
        rc.floatingTexts.push({
          id: `ft_${Date.now()}_${Math.random()}`,
          x,
          y,
          text,
          color,
          createdAt: performance.now(),
          isCrit,
        });
      },
      vfx: (x, y, kind, color, radius) => {
        rc.vfxList.push({
          id: `vfx_${Date.now()}_${Math.random()}`,
          x,
          y,
          kind,
          color,
          createdAt: performance.now(),
          radius,
        });
      },
      shake: (intensity) => {
        rc.shake = Math.max(rc.shake, intensity);
      },
      onLevelUp: (kind, level, label, subtitle) => {
        const p = gameRef.current.player;
        lastKnownLevelsRef.current = {
          jobId: p.activeJob,
          baseLevel: p.baseLevel,
          jobLevel: p.jobProgress[p.activeJob]?.level ?? 1,
        };
        triggerLevelUpCelebration(kind, level, label, subtitle);
      },
      onPartyCombatAssist: (payload) => {
        mpRef.current?.sendPartyAssist(payload);
      },
      onPartySupport: (payload) => {
        mpRef.current?.sendPartySupport(payload);
      },
    };
  }, [triggerLevelUpCelebration]);

  // Live Multiplayer WebSocket Lifecycle
  useEffect(() => {
    const mp = new MultiplayerClient({
      onStateChanged: () => {
        setHudVersion((v) => v + 1);
      },
      onClockSync: (clock, dayRolled) => {
        const { player, world } = gameRef.current;
        world.day = clock.day;
        world.hour = clock.hour;
        world.minute = clock.minute;
        world.second = clock.second;
        world.worldSeconds = clock.worldSeconds;
        const prevEventId = world.worldEvent?.id;
        world.worldEvent = { id: clock.worldEventId, dayStarted: clock.day };
        if (dayRolled && prevEventId !== clock.worldEventId) {
          const ev = getActiveWorldEventDef(clock.worldEventId);
          const msg = `Day ${clock.day} World Event: ${ev.name} (${ev.shortTag})!`;
          pushWorldFeed(world, msg);
          pushLog(world, msg, 'world');
          fxSink().floatText(player.x, player.y - 0.9, `EVENT: ${ev.name}`, ev.accentColor, true);
        }
        setHudVersion((v) => v + 1);
      },
      onRemoteAction: (act) => {
        const rc = renderStateRef.current;
        const rt = rtStateRef.current;
        const nowMs = performance.now();
        const visuals = act.visuals;
        let playedSynced = false;

        if (visuals) {
          if (Array.isArray(visuals.skillEffects) && visuals.skillEffects.length > 0) {
            playedSynced = true;
            for (const se of visuals.skillEffects) {
              rt.skillEffects.push({
                id: `rse_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
                pattern: se.pattern,
                x: Number(se.x) || act.x,
                y: Number(se.y) || act.y,
                tx: Number(se.tx) || act.tx,
                ty: Number(se.ty) || act.ty,
                angle: Number(se.angle) || 0,
                radiusTiles: Math.max(0.5, Number(se.radiusTiles) || 1.4),
                color: se.color || act.color,
                secondaryColor: se.secondaryColor || '#ffffff',
                variant: se.variant,
                createdAt: nowMs,
                durationMs: Math.max(180, Math.min(2200, Number(se.durationMs) || 680)),
              });
            }
          }

          if (visuals.heroAnim) {
            playedSynced = true;
            rc.remoteSkillAnims[act.playerId] = {
              skillId: visuals.heroAnim.skillId || 'remote_skill',
              skillName: visuals.heroAnim.skillName || act.label || 'Skill',
              motion: visuals.heroAnim.motion || 'flourish',
              color: visuals.heroAnim.color || act.color,
              angle: Number(visuals.heroAnim.angle) || 0,
              startedAt: nowMs,
              durationMs: Math.max(220, Math.min(1800, Number(visuals.heroAnim.durationMs) || 560)),
            };
          }

          if (Array.isArray(visuals.slashArcs) && visuals.slashArcs.length > 0) {
            playedSynced = true;
            for (const sa of visuals.slashArcs) {
              rt.slashArcs.push({
                id: `rsa_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
                x: Number(sa.x) || act.x,
                y: Number(sa.y) || act.y,
                angle: Number(sa.angle) || 0,
                radius: Math.max(0.45, Number(sa.radius) || 1.0),
                color: sa.color || act.color,
                createdAt: nowMs,
                durationMs: Math.max(120, Math.min(900, Number(sa.durationMs) || 210)),
                fullCircle: sa.fullCircle,
                spreadRad: sa.spreadRad,
                lineWidth: sa.lineWidth,
              });
            }
          }

          if (Array.isArray(visuals.projectiles) && visuals.projectiles.length > 0) {
            playedSynced = true;
            for (const pr of visuals.projectiles) {
              rt.projectiles.push({
                id: `rpr_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
                owner: 'player',
                x: Number(pr.x) || act.x,
                y: Number(pr.y) || act.y,
                vx: Number(pr.vx) || 0,
                vy: Number(pr.vy) || 0,
                damage: 0,
                damageType: pr.damageType || 'physical',
                color: pr.color || act.color,
                radius: Math.max(0.18, Number(pr.radius) || 0.34),
                aoeRadius: pr.aoeRadius,
                life: 0,
                maxLife: Math.max(0.12, Math.min(3.0, Number(pr.maxLife) || 0.7)),
                visualStyle: pr.visualStyle,
                pierceLeft: pr.pierceLeft,
                visualOnly: true,
              });
            }
          }

          if (Array.isArray(visuals.dashAfterimages) && visuals.dashAfterimages.length > 0) {
            playedSynced = true;
            for (const da of visuals.dashAfterimages) {
              rt.dashAfterimages.push({
                x: Number(da.x) || act.x,
                y: Number(da.y) || act.y,
                facing: da.facing === 'left' ? 'left' : 'right',
                createdAt: nowMs + Math.max(0, Math.min(280, Number(da.delayMs) || 0)),
                durationMs: Math.max(120, Math.min(600, Number(da.durationMs) || 240)),
                color: da.color || act.color,
                spriteKey: da.spriteKey,
              });
            }
          }

          if (Array.isArray(visuals.vfx) && visuals.vfx.length > 0) {
            playedSynced = true;
            for (const vf of visuals.vfx) {
              rc.vfxList.push({
                id: `rvf_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
                x: Number(vf.x) || act.tx,
                y: Number(vf.y) || act.ty,
                kind: vf.kind || 'slash',
                color: vf.color || act.color,
                createdAt: nowMs,
                radius: vf.radius,
              });
            }
          }
        }

        // Legacy fallback when a peer sends an action without a detailed visuals payload
        if (!playedSynced) {
          const ang = Math.atan2(act.ty - act.y, act.tx - act.x);
          if (act.kind === 'slash' || act.kind === 'sub') {
            rt.slashArcs.push({
              id: `rs_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
              x: act.x,
              y: act.y,
              angle: ang,
              radius: Math.max(0.8, act.radius),
              color: act.color,
              createdAt: nowMs,
              durationMs: 210,
            });
          } else if (act.kind === 'dash') {
            rc.vfxList.push({
              id: `rd_${Date.now()}_${Math.random()}`,
              x: act.x,
              y: act.y,
              kind: 'smoke',
              color: act.color,
              createdAt: nowMs,
              radius: 0.9,
            });
          } else {
            rc.vfxList.push({
              id: `rv_${Date.now()}_${Math.random()}`,
              x: act.tx,
              y: act.ty,
              kind: act.kind === 'heal' ? 'heal' : 'lightning',
              color: act.color,
              createdAt: nowMs,
              radius: Math.max(0.9, act.radius),
            });
          }
        }

        if (act.label) {
          rc.floatingTexts.push({
            id: `rft_${Date.now()}_${Math.random()}`,
            x: act.x,
            y: act.y - 0.55,
            text: act.label,
            color: act.color,
            createdAt: nowMs,
          });
        }

        // Play matching spatial sound effect when the remote player casts nearby
        const localP = gameRef.current.player;
        if (Math.hypot(act.x - localP.x, act.y - localP.y) <= 11.5) {
          if (act.kind === 'heal') audio.heal();
          else if (act.kind === 'skill') audio.magic();
          else if (act.kind === 'slash' || act.kind === 'sub') audio.slash();
        }
      },
      onPartyAssist: (assist) => {
        if (screenRef.current !== 'PLAYING') return;
        const { player, world } = gameRef.current;
        if (player.regionId !== assist.regionId) return;
        const region = world.regions[player.regionId];
        const fx = fxSink();

        // Apply cooperative assist damage to matching nearby local monster
        const matchMob = region.monsters
          .filter((m) => !m.isTrainingDummy && m.hp > 0 && (!assist.templateId || m.templateId === assist.templateId))
          .sort((a, b) => Math.hypot(a.x - assist.x, a.y - assist.y) - Math.hypot(b.x - assist.x, b.y - assist.y))[0];

        if (matchMob && Math.hypot(matchMob.x - assist.x, matchMob.y - assist.y) <= 8.5) {
          if (assist.killed && !matchMob.guildTrial) {
            region.monsters = region.monsters.filter((m) => m.id !== matchMob.id);
            fx.vfx(matchMob.x, matchMob.y, 'smoke', '#34d399', 1.15);
            fx.floatText(matchMob.x, matchMob.y - 0.5, `KO (${assist.fromName.split(' ')[0]})`, '#34d399');
          } else if (assist.damage > 0) {
            const assistDmg = Math.max(1, Math.round(assist.damage * 0.55));
            matchMob.hp = Math.max(1, matchMob.hp - assistDmg);
            matchMob.hitFlash = 0.85;
            matchMob.alerted = true;
            fx.floatText(matchMob.x, matchMob.y - 0.45, `-${assistDmg} (${assist.fromName.split(' ')[0]})`, '#34d399');
          }
        }

        // Shared Party EXP & Gold when teammate defeats a foe in the same region!
        if (assist.killed && (assist.baseExp > 0 || assist.gold > 0)) {
          const partySize = mp.getPartyPlayerCount();
          const synergyMult = 1 + Math.max(0, partySize - 1) * 0.1;
          const sharedBase = Math.max(1, Math.round(assist.baseExp * 0.72 * synergyMult));
          const sharedJob = Math.max(1, Math.round(assist.jobExp * 0.72 * synergyMult));
          const sharedGold = Math.round(assist.gold * 0.55);
          if (sharedGold > 0) player.gold += sharedGold;
          grantExperience(player, world, sharedBase, sharedJob, fx);
          fx.floatText(
            player.x,
            player.y - 0.65,
            `+${sharedBase} EXP${sharedGold > 0 ? ` · +${sharedGold}G` : ''} (Party)`,
            '#6ee7b7'
          );
          pushLog(
            world,
            `Party Assist (${assist.fromName} defeated ${assist.mobName}): +${sharedBase} EXP, +${sharedJob} Job EXP${sharedGold > 0 ? `, +${sharedGold}G` : ''}.`,
            'combat'
          );
          syncHud();
        }
      },
      onPartySupport: (support) => {
        if (screenRef.current !== 'PLAYING') return;
        const { player, world } = gameRef.current;
        const fx = fxSink();
        const shortName = support.fromName.split(' ')[0];
        if (support.healAmount > 0 && player.hp > 0) {
          player.hp = Math.min(player.maxHp, player.hp + support.healAmount);
          fx.vfx(player.x, player.y, 'heal', '#4ade80', 1.15);
          fx.floatText(player.x, player.y - 0.5, `+${support.healAmount} HP (${shortName})`, '#4ade80', true);
          audio.heal();
        }
        if (support.shieldAmount > 0) {
          applyStatus(player.statuses, 'shield', 8, support.shieldAmount, 'skill');
          fx.vfx(player.x, player.y, 'heal', '#38bdf8', 1.1);
          fx.floatText(player.x, player.y - 0.75, `Shield +${support.shieldAmount} (${shortName})`, '#38bdf8');
        }
        if (support.buffType && support.buffTurns > 0 && support.buffPower > 0) {
          applyStatus(player.statuses, support.buffType as StatusEffectType, support.buffTurns, support.buffPower, 'skill');
          fx.floatText(player.x, player.y - 0.9, `${support.skillName} (${shortName})`, '#fde047');
        }
        pushLog(world, `${support.fromName} cast ${support.skillName} on the party!`, 'combat');
        syncHud();
      },
      onNotice: (text) => {
        pushLog(gameRef.current.world, `[Party] ${text}`, 'system');
        setHudVersion((v) => v + 1);
      },
      onNameAssigned: (newName, originalName) => {
        const { player, world } = gameRef.current;
        if (player.name !== newName) {
          player.name = newName;
          saveGame(gameRef.current);
          pushLog(
            world,
            `Name "${originalName}" is already used by another online player. Your name was updated to "${newName}" (you can rename anytime in Character Stats).`,
            'system'
          );
          fxSink().floatText(player.x, player.y - 0.85, `Name: ${newName}`, '#fde047', true);
          syncHud();
        }
      },
    });
    mpRef.current = mp;
    if (screenRef.current === 'PLAYING') {
      const p = gameRef.current.player;
      const sh = p.statuses.find((s) => s.type === 'shield')?.power || 0;
      mp.connect({
        name: p.name,
        jobId: p.activeJob,
        jobTier: JOBS[p.activeJob]?.tier || 1,
        level: p.baseLevel,
        regionId: p.regionId,
        x: p.x,
        y: p.y,
        facing: p.facing,
        hp: Math.round(p.hp),
        maxHp: Math.round(p.maxHp),
        mp: Math.round(p.mp),
        maxMp: Math.round(p.maxMp),
        shield: Math.round(sh),
        isMoving: false,
        npcCount: p.allies.filter((a) => a.kind === 'party_npc').length,
      });
    }
    return () => {
      mp.destroy();
      mpRef.current = null;
    };
  }, [fxSink, syncHud]);

  useEffect(() => {
    const mp = mpRef.current;
    if (!mp) return;
    if (screen === 'PLAYING') {
      const p = gameRef.current.player;
      const sh = p.statuses.find((s) => s.type === 'shield')?.power || 0;
      mp.connect({
        name: p.name,
        jobId: p.activeJob,
        jobTier: JOBS[p.activeJob]?.tier || 1,
        level: p.baseLevel,
        regionId: p.regionId,
        x: p.x,
        y: p.y,
        facing: p.facing,
        hp: Math.round(p.hp),
        maxHp: Math.round(p.maxHp),
        mp: Math.round(p.mp),
        maxMp: Math.round(p.maxMp),
        shield: Math.round(sh),
        isMoving: false,
        npcCount: p.allies.filter((a) => a.kind === 'party_npc').length,
      });
    } else {
      mp.disconnect();
    }
  }, [screen]);

  const clearTargeting = useCallback(() => {
    setTargetingSkill(null);
    setTargetingThrowableId(null);
    renderStateRef.current.targetingSkill = null;
    renderStateRef.current.targetingThrowable = null;
  }, []);

  const getAimPoint = useCallback(() => {
    const { player: p, world: w } = gameRef.current;
    // On desktop with an active mouse cursor, always aim directly at the cursor
    if (!isMobileTouchRef.current && mouseWorldRef.current) {
      return mouseWorldRef.current;
    }

    // On mobile touch (or when no mouse cursor exists), smartly auto-aim at the best nearby foe
    const region = w.regions[p.regionId];
    if (region && region.monsters.length > 0) {
      const dir = lastTouchDirRef.current;
      let bestTarget: { x: number; y: number } | null = null;
      let bestScore = Infinity;
      const maxRange = 8.5;
      for (const m of region.monsters) {
        if (m.hp <= 0) continue;
        const dx = m.x - p.x;
        const dy = m.y - p.y;
        const dist = Math.hypot(dx, dy);
        if (dist > maxRange) continue;
        // Favor closer monsters, with a gentle bias toward the joystick facing direction
        const dot = dist > 0.01 ? (dx / dist) * dir.x + (dy / dist) * dir.y : 1;
        const score = dist - dot * 1.15;
        if (score < bestScore) {
          bestScore = score;
          bestTarget = { x: m.x, y: m.y };
        }
      }
      if (bestTarget) return bestTarget;
    }

    const dir = lastTouchDirRef.current;
    if (Math.hypot(dir.x, dir.y) > 0.1) {
      return { x: p.x + dir.x * 2.5, y: p.y + dir.y * 2.5 };
    }
    return {
      x: p.x + (p.facing === 'left' ? -2 : 2),
      y: p.y,
    };
  }, []);

  // Diffs rtState & renderState around any local action so remote players see the EXACT same
  // 25 skill animations, hero cast body motion, slash arcs, projectiles, dash trails, and VFX!
  const captureAndBroadcastAction = useCallback(
    (
      kind: string,
      color: string,
      tx: number,
      ty: number,
      radius: number,
      label: string,
      runAction: () => boolean,
      extraDashStride = false
    ): boolean => {
      const rt = rtStateRef.current;
      const rc = renderStateRef.current;
      const { player } = gameRef.current;

      const prevSlashLen = rt.slashArcs.length;
      const prevProjLen = rt.projectiles.length;
      const prevSkillFxLen = rt.skillEffects.length;
      const prevDashLen = rt.dashAfterimages.length;
      const prevVfxLen = rc.vfxList.length;
      const prevHeroAnim = rt.activeSkillAnim;
      const originX = player.x;
      const originY = player.y;

      const ok = runAction();
      if (!ok) return false;

      const r2 = (n: number) => Math.round(n * 100) / 100;
      const r3 = (n: number) => Math.round(n * 1000) / 1000;
      const visuals: SyncedVisualActionPayload = {};

      if (rt.skillEffects.length > prevSkillFxLen) {
        visuals.skillEffects = rt.skillEffects.slice(prevSkillFxLen, prevSkillFxLen + 6).map((se) => ({
          pattern: se.pattern,
          x: r2(se.x),
          y: r2(se.y),
          tx: r2(se.tx),
          ty: r2(se.ty),
          angle: r3(se.angle),
          radiusTiles: r2(se.radiusTiles),
          color: se.color,
          secondaryColor: se.secondaryColor,
          ...(se.variant ? { variant: se.variant } : {}),
          durationMs: Math.round(se.durationMs),
        }));
      }

      if (rt.activeSkillAnim && rt.activeSkillAnim !== prevHeroAnim) {
        visuals.heroAnim = {
          skillId: rt.activeSkillAnim.skillId,
          skillName: rt.activeSkillAnim.skillName,
          motion: rt.activeSkillAnim.motion,
          color: rt.activeSkillAnim.color,
          angle: r3(rt.activeSkillAnim.angle),
          durationMs: Math.round(rt.activeSkillAnim.durationMs),
        };
      }

      if (rt.slashArcs.length > prevSlashLen) {
        visuals.slashArcs = rt.slashArcs.slice(prevSlashLen, prevSlashLen + 8).map((sa) => ({
          x: r2(sa.x),
          y: r2(sa.y),
          angle: r3(sa.angle),
          radius: r2(sa.radius),
          color: sa.color,
          durationMs: Math.round(sa.durationMs),
          ...(sa.fullCircle ? { fullCircle: true } : {}),
          ...(sa.spreadRad !== undefined ? { spreadRad: r3(sa.spreadRad) } : {}),
          ...(sa.lineWidth !== undefined ? { lineWidth: r2(sa.lineWidth) } : {}),
        }));
      }

      if (rt.projectiles.length > prevProjLen) {
        visuals.projectiles = rt.projectiles.slice(prevProjLen, prevProjLen + 12).map((pr) => ({
          x: r2(pr.x),
          y: r2(pr.y),
          vx: r2(pr.vx),
          vy: r2(pr.vy),
          color: pr.color,
          damageType: pr.damageType,
          radius: r2(pr.radius),
          ...(pr.aoeRadius !== undefined ? { aoeRadius: r2(pr.aoeRadius) } : {}),
          maxLife: r2(pr.maxLife),
          ...(pr.visualStyle ? { visualStyle: pr.visualStyle } : {}),
          ...(pr.pierceLeft !== undefined ? { pierceLeft: pr.pierceLeft } : {}),
        }));
      }

      const heroSpriteKey = getPlayerHeroSpriteKey(player);
      const dashImgs: NonNullable<SyncedVisualActionPayload['dashAfterimages']> = [];
      if (rt.dashAfterimages.length > prevDashLen) {
        for (const da of rt.dashAfterimages.slice(prevDashLen, prevDashLen + 4)) {
          dashImgs.push({
            x: r2(da.x),
            y: r2(da.y),
            facing: da.facing,
            durationMs: Math.round(da.durationMs),
            color: da.color,
            spriteKey: da.spriteKey || heroSpriteKey,
          });
        }
      }
      const dvx = player.dashVx || 0;
      const dvy = player.dashVy || 0;
      if (extraDashStride && (Math.abs(dvx) > 0.1 || Math.abs(dvy) > 0.1)) {
        const dashCol = dashImgs[0]?.color || color;
        for (let step = 1; step <= 3; step++) {
          const tSec = step * 0.048;
          dashImgs.push({
            x: r2(originX + dvx * tSec),
            y: r2(originY + dvy * tSec),
            facing: player.facing,
            durationMs: 220,
            color: dashCol,
            spriteKey: heroSpriteKey,
            delayMs: Math.round(tSec * 1000),
          });
        }
      }
      if (dashImgs.length > 0) {
        visuals.dashAfterimages = dashImgs;
      }

      if (rc.vfxList.length > prevVfxLen) {
        visuals.vfx = rc.vfxList.slice(prevVfxLen, prevVfxLen + 10).map((vf) => ({
          x: r2(vf.x),
          y: r2(vf.y),
          kind: vf.kind,
          color: vf.color,
          ...(vf.radius !== undefined ? { radius: r2(vf.radius) } : {}),
        }));
      }

      const hasVisuals = Object.keys(visuals).length > 0;
      mpRef.current?.sendAction(
        kind,
        color,
        originX,
        originY,
        tx,
        ty,
        radius,
        label,
        hasVisuals ? visuals : undefined
      );
      return true;
    },
    []
  );

  const handleBasicAttack = useCallback(
    (overrideAim?: { x: number; y: number }) => {
      if (
        screenRef.current !== 'PLAYING' ||
        activeModalRef.current ||
        tutorialModeRef.current ||
        townIntroRef.current ||
        gatheringRef.current
      ) {
        return;
      }
      const { player, world } = gameRef.current;
      const aim = overrideAim || getAimPoint();
      const fired = captureAndBroadcastAction(
        'slash',
        JOBS[player.activeJob]?.accentColor || '#f8fafc',
        aim.x,
        aim.y,
        1.35,
        '',
        () => performRealtimeBasicAttack(player, world, aim.x, aim.y, fxSink(), rtStateRef.current)
      );
      if (fired) {
        syncHud();
      }
    },
    [captureAndBroadcastAction, fxSink, getAimPoint, syncHud]
  );

  const handleSubWeaponSkill = useCallback(
    (overrideAim?: { x: number; y: number }) => {
      if (
        screenRef.current !== 'PLAYING' ||
        activeModalRef.current ||
        tutorialModeRef.current ||
        townIntroRef.current ||
        gatheringRef.current
      ) {
        return;
      }
      const { player, world } = gameRef.current;
      const aim = overrideAim || getAimPoint();
      const fired = captureAndBroadcastAction(
        'sub',
        '#38bdf8',
        aim.x,
        aim.y,
        1.15,
        '',
        () => performRealtimeSubWeaponSkill(player, world, aim.x, aim.y, fxSink(), rtStateRef.current)
      );
      if (fired) {
        syncHud();
      }
    },
    [captureAndBroadcastAction, fxSink, getAimPoint, syncHud]
  );

  const handleDash = useCallback(() => {
    if (
      screenRef.current !== 'PLAYING' ||
      activeModalRef.current ||
      tutorialModeRef.current ||
      townIntroRef.current ||
      gatheringRef.current
    ) {
      return;
    }
    const { player, world } = gameRef.current;
    const ow = keybindsRef.current.overworld;
    const keys = heldKeysRef.current;
    let mx = joystickVecRef.current.x;
    let my = joystickVecRef.current.y;
    if (keys.has(ow.moveUp) || keys.has('ArrowUp')) my -= 1;
    if (keys.has(ow.moveDown) || keys.has('ArrowDown')) my += 1;
    if (keys.has(ow.moveLeft) || keys.has('ArrowLeft')) mx -= 1;
    if (keys.has(ow.moveRight) || keys.has('ArrowRight')) mx += 1;
    const aim = getAimPoint();
    const ok = captureAndBroadcastAction(
      'dash',
      '#7dd3fc',
      aim.x,
      aim.y,
      0.9,
      '',
      () => performRealtimeDash(player, world, { x: mx, y: my }, aim.x, aim.y, fxSink(), rtStateRef.current),
      true
    );
    if (ok) {
      syncHud();
    }
  }, [captureAndBroadcastAction, fxSink, getAimPoint, syncHud]);

  const handleCastSkill = useCallback(
    (skill: SkillDef, overrideAim?: { x: number; y: number }) => {
      if (
        screenRef.current !== 'PLAYING' ||
        activeModalRef.current ||
        tutorialModeRef.current ||
        townIntroRef.current ||
        gatheringRef.current
      ) {
        return;
      }
      const { player, world } = gameRef.current;
      const aim = overrideAim || getAimPoint();
      const targetX = skill.targetType === 'self' ? player.x : aim.x;
      const targetY = skill.targetType === 'self' ? player.y : aim.y;
      const ok = captureAndBroadcastAction(
        skill.healAmount ? 'heal' : 'skill',
        skill.color || '#fde047',
        targetX,
        targetY,
        Math.max(1.1, skill.aoeRadius || 1.3),
        skill.name,
        () => castRealtimeSkill(player, world, skill.id, aim.x, aim.y, fxSink(), rtStateRef.current)
      );
      if (ok) {
        syncHud();
      }
    },
    [captureAndBroadcastAction, fxSink, getAimPoint, syncHud]
  );

  const handleStartGuildTrial = useCallback(
    (tier: 2 | 3) => {
      clearHeldMovement();
      clearTargeting();
      const { player, world } = gameRef.current;
      const res = spawnRealtimeGuildTrial(player, world, tier, fxSink());
      if (!res.ok) {
        audio.error();
        pushLog(world, res.msg, 'system');
        syncHud();
        return;
      }
      setActiveModal(null);
      setActiveChest(null);
      setActiveNpc(null);
      syncHud();
    },
    [clearHeldMovement, clearTargeting, fxSink, syncHud]
  );

  // Silent Auto-Save every 10 seconds while playing
  useEffect(() => {
    if (screen !== 'PLAYING') return;
    const id = window.setInterval(() => {
      if (screenRef.current === 'PLAYING' && gameRef.current.player.hp > 0) {
        saveGame(gameRef.current);
        setSaveExists(true);
      }
    }, 10000);
    return () => window.clearInterval(id);
  }, [screen]);

  // Isolated 60fps Real-Time Simulation & HD-2D Canvas Render Loop
  useEffect(() => {
    let rafId = 0;
    let lastTime = performance.now();
    let hudSyncAccum = 0;
    let pendingHudDirty = false;

    const resize = () => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(window.innerWidth * dpr);
      canvas.height = Math.floor(window.innerHeight * dpr);
      canvas.style.width = `${window.innerWidth}px`;
      canvas.style.height = `${window.innerHeight}px`;
      const ctx = canvas.getContext('2d');
      if (ctx) ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    window.addEventListener('resize', resize);
    window.addEventListener('orientationchange', resize);
    window.visualViewport?.addEventListener('resize', resize);

    const frame = (now: number) => {
      const rawDt = (now - lastTime) / 1000;
      const dt = Math.min(Math.max(rawDt, 0.001), 0.05);
      lastTime = now;

      // LIVE WORLD: Never pause or stop world time when opening any modal/menu!
      const isWorldLive = screenRef.current === 'PLAYING';
      const mp = mpRef.current;
      const onlinePartyPlayers = mp ? mp.getPartyPlayerCount() : 1;
      const maxActivePartyNpcs = Math.max(0, MAX_PARTY_TOTAL_MEMBERS - onlinePartyPlayers);

      if (isWorldLive) {
        const canControlHero =
          !activeModalRef.current &&
          !tutorialModeRef.current &&
          !townIntroRef.current &&
          !gatheringRef.current;
        const ow = keybindsRef.current.overworld;
        const keys = heldKeysRef.current;
        let mx = 0;
        let my = 0;
        if (canControlHero) {
          mx = joystickVecRef.current.x;
          my = joystickVecRef.current.y;
          if (keys.has(ow.moveUp) || keys.has('ArrowUp')) my -= 1;
          if (keys.has(ow.moveDown) || keys.has('ArrowDown')) my += 1;
          if (keys.has(ow.moveLeft) || keys.has('ArrowLeft')) mx -= 1;
          if (keys.has(ow.moveRight) || keys.has('ArrowRight')) mx += 1;
        }

        const tick = tickRealtimeWorld(
          gameRef.current.player,
          gameRef.current.world,
          dt,
          { x: mx, y: my },
          fxSink(),
          rtStateRef.current,
          {
            maxActivePartyNpcs,
            serverClockControlled: !!mp?.connected,
          }
        );

        renderStateRef.current.rtProjectiles = rtStateRef.current.projectiles;
        renderStateRef.current.rtSlashArcs = rtStateRef.current.slashArcs;
        renderStateRef.current.rtSkillEffects = rtStateRef.current.skillEffects;
        renderStateRef.current.activeSkillAnim = rtStateRef.current.activeSkillAnim;
        renderStateRef.current.rtHazardZones = rtStateRef.current.hazardZones;
        renderStateRef.current.rtDashAfterimages = rtStateRef.current.dashAfterimages;

        if (mp) {
          mp.interpolateRemotePlayers(dt);
          const pNow = gameRef.current.player;
          const shieldAmt = pNow.statuses.find((s) => s.type === 'shield')?.power || 0;
          mp.sendLocalState(
            {
              name: pNow.name,
              jobId: pNow.activeJob,
              jobTier: JOBS[pNow.activeJob]?.tier || 1,
              level: pNow.baseLevel,
              regionId: pNow.regionId,
              x: pNow.x,
              y: pNow.y,
              facing: pNow.facing,
              hp: Math.round(pNow.hp),
              maxHp: Math.round(pNow.maxHp),
              mp: Math.round(pNow.mp),
              maxMp: Math.round(pNow.maxMp),
              shield: Math.round(shieldAmt),
              isMoving: mx !== 0 || my !== 0,
              npcCount: pNow.allies.filter((a) => a.kind === 'party_npc').length,
            },
            tick.transitionedRegion
          );
        }

        if (tick.playerDied) {
          clearHeldMovement();
          if (gatheringRef.current) {
            gatheringRef.current = null;
            renderStateRef.current.gatheringAnim = null;
            setGatheringAction(null);
          }
          setActiveModal(null);
          setScreen('GAME_OVER');
        } else {
          const curP = gameRef.current.player;
          const maxDash = JOB_MAX_DASH_CHARGES[curP.activeJob] || 1;
          if (
            tick.dirtyHud ||
            tick.inCombat ||
            curP.statuses.length > 0 ||
            Object.keys(curP.cooldowns).length > 0 ||
            (curP.subWeaponCd || 0) > 0 ||
            (curP.potionCd || 0) > 0 ||
            (curP.throwableCd || 0) > 0 ||
            (curP.dashCharges ?? maxDash) < maxDash
          ) {
            pendingHudDirty = true;
          }
          hudSyncAccum += dt;
          if (pendingHudDirty && hudSyncAccum >= 0.12) {
            hudSyncAccum = 0;
            pendingHudDirty = false;
            syncHud();
          }
        }
      }

      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const isBackdrop = screenRef.current === 'TITLE' || screenRef.current === 'CREATE';
          const curRegionId = gameRef.current.player.regionId;
          const partySet = new Set<string>(mp?.party?.members.map((m) => m.id) || []);
          renderHD2DWorld(
            ctx,
            window.innerWidth,
            window.innerHeight,
            gameRef.current.player,
            gameRef.current.world,
            renderStateRef.current,
            now / 1000,
            dt,
            isBackdrop,
            mp
              ? {
                  remotePlayers: mp.getRemotePlayersInRegion(curRegionId),
                  partyMemberIds: partySet,
                  maxActivePartyNpcs,
                }
              : undefined
          );
        }
      }
      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      window.removeEventListener('orientationchange', resize);
      window.visualViewport?.removeEventListener('resize', resize);
    };
  }, [clearHeldMovement, fxSink, syncHud]);

  const clearGathering = useCallback(() => {
    gatheringRef.current = null;
    renderStateRef.current.gatheringAnim = null;
    setGatheringAction(null);
  }, []);

  const startGathering = useCallback(
    (node: ResourceNode) => {
      if (gatheringRef.current || !isResourceReady(node)) return;
      const { player, world } = gameRef.current;
      const stmCost = getGatherStaminaCost(player);
      if (player.stamina < stmCost) {
        audio.error();
        fxSink().floatText(player.x, player.y - 0.5, `Need ${stmCost} STM (7.5%)`, '#fb923c');
        pushLog(
          world,
          `Not enough Stamina to gather from ${node.name} (requires ${stmCost} STM · 7.5% Max STM).`,
          'survival'
        );
        syncHud();
        return;
      }

      clearHeldMovement();
      clearTargeting();

      if (node.x < player.x) player.facing = 'left';
      else if (node.x > player.x) player.facing = 'right';

      const isOre = node.nodeCategory === 'ore' || isOreNodeKind(node.kind);
      const startedAt = performance.now();
      const durationMs = 3000;
      const action = {
        node,
        isOre,
        startedAt,
        durationMs,
        progress: 0,
        remainingSec: 3.0,
      };
      gatheringRef.current = action;
      renderStateRef.current.gatheringAnim = {
        nodeX: node.x,
        nodeY: node.y,
        isOre,
        nodeName: node.name,
        startedAt,
        durationMs,
      };
      setGatheringAction(action);
      // Audio strikes are fired inside the loop at exact visual impact timestamps (no 0ms desync sound).
      syncHud();
    },
    [clearHeldMovement, clearTargeting, fxSink, syncHud]
  );

  // Unskippable 3-second Mining & Harvesting loop with millisecond-synced impact SFX & VFX
  useEffect(() => {
    if (!gatheringAction) return;
    const { node, isOre, startedAt, durationMs } = gatheringAction;
    // Renderer cycle is 750ms:
    // - Pickaxe strikes rock & sparks erupt at cycle = 0.56 (420ms into each 750ms cycle)
    // - Sickle sweeps across bush at cycle = 0.25 (188ms into each 750ms cycle)
    const impactOffsetMs = isOre ? 420 : 188;
    const strikeTimestamps = [0, 1, 2, 3].map((i) => i * 750 + impactOffsetMs);
    let nextStrikeIdx = 0;
    let lastHudUpdate = 0;

    const timer = window.setInterval(() => {
      if (screenRef.current !== 'PLAYING' || !gatheringRef.current) {
        window.clearInterval(timer);
        return;
      }
      const now = performance.now();
      const elapsed = now - startedAt;

      while (nextStrikeIdx < strikeTimestamps.length && elapsed >= strikeTimestamps[nextStrikeIdx]) {
        nextStrikeIdx++;
        if (isOre) {
          audio.minePick();
          fxSink().shake(2.4);
          fxSink().vfx(node.x, node.y, 'slash', '#fde047', 0.65);
        } else {
          audio.harvestBush();
          fxSink().vfx(node.x, node.y, 'heal', '#4ade80', 0.65);
        }
      }

      if (elapsed >= durationMs) {
        window.clearInterval(timer);
        gatheringRef.current = null;
        renderStateRef.current.gatheringAnim = null;
        setGatheringAction(null);
        const { player, world } = gameRef.current;
        gatherResource(player, world, node, fxSink());
        syncHud();
        return;
      }

      if (now - lastHudUpdate >= 50) {
        lastHudUpdate = now;
        const progress = Math.min(1, elapsed / durationMs);
        const remainingSec = Math.max(0, (durationMs - elapsed) / 1000);
        setGatheringAction((prev) =>
          prev && prev.startedAt === startedAt ? { ...prev, progress, remainingSec } : prev
        );
      }
    }, 16);

    return () => window.clearInterval(timer);
  }, [gatheringAction?.startedAt, fxSink, syncHud]);

  const handleInteractNearby = useCallback(() => {
    if (
      screenRef.current !== 'PLAYING' ||
      activeModalRef.current ||
      townIntroRef.current ||
      gatheringRef.current
    ) {
      return;
    }
    const { player, world } = gameRef.current;
    const res = interactNearby(player, world, fxSink());
    if (res.talkedNpc) {
      clearHeldMovement();
      setActiveNpc(res.talkedNpc);
      setActiveModal('npc');
      syncHud();
      return;
    }
    if (res.openedChest) {
      clearHeldMovement();
      setActiveChest(res.openedChest);
      setActiveModal('chest');
      syncHud();
      return;
    }

    // Check nearby ground loot drops first (picks up or shows Bag Full feedback)
    if (pickupNearbyGroundLoot(player, world, 2.2, fxSink(), false)) {
      syncHud();
      return;
    }

    // Check nearby resource nodes for Mining / Harvesting
    const region = world.regions[player.regionId];
    const nearNodes = region.resources
      .filter((r) => Math.hypot(r.x - player.x, r.y - player.y) <= 1.95)
      .sort((a, b) => {
        const ra = isResourceReady(a) ? 0 : 1;
        const rb = isResourceReady(b) ? 0 : 1;
        if (ra !== rb) return ra - rb;
        return Math.hypot(a.x - player.x, a.y - player.y) - Math.hypot(b.x - player.x, b.y - player.y);
      });

    if (nearNodes.length > 0) {
      const node = nearNodes[0];
      if (isResourceReady(node)) {
        startGathering(node);
        return;
      }
      const st = getResourceChargeStatus(node);
      const label = st.nextChargeSec > 0 ? formatCountdownMmSs(st.nextChargeSec) : '0:30';
      audio.error();
      fxSink().floatText(node.x, node.y - 0.5, `0/${st.maxCharges} · +1 in ${label}`, '#94a3b8');
      pushLog(world, `${node.name} is depleted (0/${st.maxCharges} · +1 charge in ${label}).`, 'survival');
      syncHud();
      return;
    }

    // Cycle live real-time Training Dummy armor DEF when pressing Space beside it
    if (cycleTrainingDummyArmor(player, world, fxSink())) {
      syncHud();
      return;
    }

    // Also allow pressing Space/Interact right beside a portal for instant transition
    const portalRes = tryTriggerRealtimePortal(player, world, fxSink(), rtStateRef.current, 1.85, true);
    if (portalRes.transitioned && portalRes.nextRegion) {
      audio.setBgmTrack(getRegionBgmTrack(portalRes.nextRegion.id, portalRes.nextRegion.biome));
      syncHud();
      return;
    }

    syncHud();
  }, [clearHeldMovement, fxSink, startGathering, syncHud]);

  const handleUseItemTemplate = useCallback(
    (templateId: string) => {
      if (gatheringRef.current) return;
      const tpl = ITEM_TEMPLATES[templateId];
      if (!tpl) return;
      const { player, world } = gameRef.current;
      const aim = getAimPoint();
      const ok = captureAndBroadcastAction(
        tpl.throwable ? 'skill' : 'heal',
        tpl.throwable ? (tpl.throwable.damageType === 'poison' ? '#4ade80' : '#f97316') : '#4ade80',
        tpl.throwable ? aim.x : player.x,
        tpl.throwable ? aim.y : player.y,
        tpl.throwable?.aoeRadius || 1.0,
        tpl.throwable ? tpl.name : '',
        () =>
          tpl.throwable
            ? throwRealtimePotion(player, world, templateId, aim.x, aim.y, fxSink(), rtStateRef.current)
            : useConsumableItem(player, world, templateId, Math.round(aim.x), Math.round(aim.y), fxSink())
      );
      if (ok) syncHud();
    },
    [captureAndBroadcastAction, fxSink, getAimPoint, syncHud]
  );

  useEffect(() => {
    if (activeModal || tutorialMode || townIntroActive || gatheringAction || screen !== 'PLAYING') {
      clearHeldMovement();
    }
  }, [activeModal, clearHeldMovement, gatheringAction, screen, townIntroActive, tutorialMode]);

  // Real-Time Action-RPG Keyboard Controls (Continuous WASD/Arrows + Space/J Attack + 1-6 Skills + F Interact + 7-0 Quick Items)
  useEffect(() => {
    const ow = keybinds.overworld;
    const bt = keybinds.battle;
    const skillCodes = [bt.skill1, bt.skill2, bt.skill3, bt.skill4, bt.skill5, bt.skill6];
    const quickCodes = [ow.quickSlot1, ow.quickSlot2, ow.quickSlot3, ow.quickSlot4];

    const onKeyDown = (e: KeyboardEvent) => {
      if (
        screenRef.current !== 'PLAYING' ||
        tutorialMode ||
        townIntroRef.current ||
        isRebindingKey
      ) {
        return;
      }
      if (gatheringRef.current) {
        if (e.code === 'Escape') {
          e.preventDefault();
          clearGathering();
          fxSink().floatText(gameRef.current.player.x, gameRef.current.player.y - 0.5, 'Cancelled', '#94a3b8');
        }
        return;
      }
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;

      const code = e.code;

      // Continuous movement tracking
      if (
        code === ow.moveUp ||
        code === ow.moveDown ||
        code === ow.moveLeft ||
        code === ow.moveRight ||
        code === 'ArrowUp' ||
        code === 'ArrowDown' ||
        code === 'ArrowLeft' ||
        code === 'ArrowRight'
      ) {
        if (!activeModal) {
          e.preventDefault();
          heldKeysRef.current.add(code);
        }
        return;
      }

      if (e.repeat) return;

      if (code === 'Escape') {
        clearHeldMovement();
        if (targetingSkill || targetingThrowableId) {
          clearTargeting();
        } else if (activeModal) {
          setActiveModal(null);
        } else {
          audio.uiClick();
          setActiveModal('settings');
        }
        return;
      }

      if ((code === 'Enter' || code === 'NumpadEnter') && !activeModal) {
        e.preventDefault();
        clearHeldMovement();
        setHudChatOpen(true);
        return;
      }

      // Panel hotkeys
      if (code === ow.openCharacter) {
        audio.uiClick();
        setActiveModal((m) => (m === 'character' ? null : 'character'));
        return;
      }
      if (code === ow.openInventory) {
        audio.uiClick();
        setActiveModal((m) => (m === 'inventory' ? null : 'inventory'));
        return;
      }
      if (code === ow.openSkills) {
        audio.uiClick();
        setActiveModal((m) => (m === 'jobs' ? null : 'jobs'));
        return;
      }
      if (code === ow.openCrafting) {
        audio.uiClick();
        setActiveModal((m) => (m === 'crafting' ? null : 'crafting'));
        return;
      }
      if (code === ow.openQuests) {
        audio.uiClick();
        setActiveModal((m) => (m === 'quests' ? null : 'quests'));
        return;
      }
      if (code === ow.openWorldMap) {
        audio.uiClick();
        setActiveModal((m) => (m === 'worldmap' ? null : 'worldmap'));
        return;
      }
      if (code === 'KeyP') {
        audio.uiClick();
        setActiveModal((m) => (m === 'party' ? null : 'party'));
        return;
      }

      if (activeModal) return;

      // DASH (ShiftLeft or bound dash key)
      if (code === ow.dash || (ow.dash === 'ShiftLeft' && code === 'ShiftRight')) {
        e.preventDefault();
        handleDash();
        return;
      }

      // SPACE (or bound interact key): EXCLUSIVELY for Interaction (NPC / Chest / Mine / Harvest)
      if (code === 'Space' || code === ow.interact) {
        e.preventDefault();
        handleInteractNearby();
        return;
      }

      // 1-6 Active Skills & Equipped Throwable Flasks
      const skIdx = skillCodes.indexOf(code);
      if (skIdx >= 0) {
        e.preventDefault();
        const actionSlots = getEquippedActionSlots(gameRef.current.player);
        const slot = actionSlots[skIdx];
        if (slot) {
          if (slot.kind === 'skill') handleCastSkill(slot.skill);
          else handleUseItemTemplate(slot.templateId);
        }
        return;
      }

      // Quick-Use Item Slots (7-0)
      const qIdx = quickCodes.indexOf(code);
      if (qIdx >= 0) {
        const tplId = gameRef.current.player.quickSlots[qIdx];
        if (tplId) handleUseItemTemplate(tplId);
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      heldKeysRef.current.delete(e.code);
    };

    const onBlur = () => {
      clearHeldMovement();
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
      clearHeldMovement();
    };
  }, [
    activeModal,
    clearGathering,
    clearHeldMovement,
    clearTargeting,
    handleBasicAttack,
    handleCastSkill,
    handleDash,
    handleInteractNearby,
    handleUseItemTemplate,
    isRebindingKey,
    keybinds,
    startGathering,
    syncHud,
    fxSink,
    targetingSkill,
    targetingThrowableId,
    tutorialMode,
  ]);

  const handleCanvasMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (screen !== 'PLAYING' || activeModal || townIntroActive || gatheringAction) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const { player, world } = gameRef.current;
    const region = world.regions[player.regionId];
    const worldPos = screenToWorldPos(e.clientX, e.clientY, rect, renderStateRef.current);
    mouseWorldRef.current = worldPos;
    renderStateRef.current.hoverTile = screenToTile(e.clientX, e.clientY, rect, renderStateRef.current, region);
    renderStateRef.current.previewPath = [];
  };

  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (e.button !== 0) return;
    if (screen !== 'PLAYING' || activeModal || townIntroActive || gatheringAction) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const worldPos = screenToWorldPos(e.clientX, e.clientY, rect, renderStateRef.current);
    mouseWorldRef.current = worldPos;

    // Clicking directly on a nearby remote player opens the Party & Players modal focused on them!
    const mp = mpRef.current;
    if (mp) {
      const regionPlayers = mp.getRemotePlayersInRegion(gameRef.current.player.regionId);
      const clickedRemote = regionPlayers.find(
        (rp) => Math.hypot(rp.renderX - worldPos.x, rp.renderY - worldPos.y) <= 0.78
      );
      if (clickedRemote) {
        clearHeldMovement();
        audio.uiClick();
        setFocusedRemotePlayerId(clickedRemote.id);
        setActiveModal('party');
        return;
      }
    }

    if (hudChatOpen) {
      setHudChatOpen(false);
      return;
    }

    // On mobile touch, dedicated ARPG combat buttons handle attacks so accidental canvas taps don't misfire
    if (isMobileTouchRef.current) return;

    // Left-Click is EXCLUSIVELY for Basic Attack aimed directly at the cursor! (SPACE handles all interactions)
    handleBasicAttack(worldPos);
  };

  const handleCanvasContextMenu = (e: React.MouseEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    if (screen !== 'PLAYING' || activeModal || townIntroActive || gatheringAction) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const worldPos = screenToWorldPos(e.clientX, e.clientY, rect, renderStateRef.current);
    mouseWorldRef.current = worldPos;
    // Right-Click triggers the equipped Sub-Weapon Active Skill (3.5–5.0s CD; Block remains passive!)
    handleSubWeaponSkill(worldPos);
  };

  const handleTownIntroFocusChange = useCallback((focus: CameraFocusTarget | null) => {
    renderStateRef.current.cameraFocus = focus;
  }, []);

  const handleTownIntroComplete = useCallback(() => {
    renderStateRef.current.cameraFocus = null;
    gameRef.current.player.townIntroSeen = true;
    setTownIntroActive(false);
    saveGame(gameRef.current);
    setSaveExists(true);
    pushLog(
      gameRef.current.world,
      'Valdris Village orientation complete! Visit the Quest Board to accept your first bounty.',
      'system'
    );
    syncHud();
  }, [syncHud]);

  const startNewGame = (name: string, jobId: JobId) => {
    clearHeldMovement();
    clearTargeting();
    clearGathering();
    setLevelUpBanner(null);
    gameRef.current = createNewGame(name, jobId);
    rtStateRef.current = createRealtimeState();
    const p = gameRef.current.player;
    lastKnownLevelsRef.current = {
      jobId: p.activeJob,
      baseLevel: p.baseLevel,
      jobLevel: p.jobProgress[p.activeJob]?.level ?? 1,
    };
    renderStateRef.current = createRenderState();
    saveGame(gameRef.current);
    setSaveExists(true);
    setActiveModal(null);
    setScreen('PLAYING');
    if (!getTutorialFlags().overworldSeen) {
      setTutorialMode('overworld');
      setTownIntroActive(false);
    } else if (p.regionId === 'desa_awal' && !p.townIntroSeen) {
      setTownIntroActive(true);
    } else {
      setTownIntroActive(false);
    }
    syncHud();
  };

  const continueSavedGame = () => {
    const loaded = loadGame();
    if (!loaded) return;
    clearHeldMovement();
    clearTargeting();
    clearGathering();
    setLevelUpBanner(null);
    gameRef.current = loaded;
    rtStateRef.current = createRealtimeState();
    const p = loaded.player;
    lastKnownLevelsRef.current = {
      jobId: p.activeJob,
      baseLevel: p.baseLevel,
      jobLevel: p.jobProgress[p.activeJob]?.level ?? 1,
    };
    renderStateRef.current = createRenderState();
    setActiveModal(null);
    setScreen('PLAYING');
    if (p.regionId === 'desa_awal' && !p.townIntroSeen) {
      setTownIntroActive(true);
    } else {
      setTownIntroActive(false);
    }
    syncHud();
  };

  const handleManualSave = () => {
    const ok = saveGame(gameRef.current);
    setSaveExists(true);
    audio.coin();
    pushLog(
      gameRef.current.world,
      ok ? 'Game saved successfully to local storage.' : 'Failed to save game.',
      'system'
    );
    syncHud();
  };

  const toggleMute = () => {
    audio.toggleMute();
  };

  const { player, world } = gameRef.current;
  const activeRegion = world.regions[player.regionId];
  const alertedBoss = activeRegion?.monsters.some((m) => m.alerted && m.tier === 'boss');
  const alertedElite = activeRegion?.monsters.some((m) => m.alerted && m.tier === 'elite');

  useEffect(() => {
    if (screen === 'GAME_OVER') {
      audio.setBgmTrack(null);
      return;
    }
    if (screen === 'TITLE' || screen === 'CREATE') {
      audio.setBgmTrack('title');
      return;
    }
    if (alertedBoss) {
      audio.setBgmTrack('battle_boss');
    } else if (alertedElite) {
      audio.setBgmTrack('battle_elite');
    } else if (activeRegion) {
      audio.setBgmTrack(getRegionBgmTrack(activeRegion.id, activeRegion.biome));
    }
  }, [screen, alertedBoss, alertedElite, activeRegion?.id, activeRegion?.biome, muted]);

  return (
    <div className="relative w-screen h-[100dvh] overflow-hidden bg-[#0d0b09]">
      {/* Isolated Full-Viewport HD-2D Canvas */}
      <canvas
        ref={canvasRef}
        onMouseMove={handleCanvasMouseMove}
        onMouseLeave={() => {
          renderStateRef.current.hoverTile = null;
          renderStateRef.current.previewPath = [];
        }}
        onClick={handleCanvasClick}
        onContextMenu={handleCanvasContextMenu}
        className="block w-full h-full pixelated cursor-crosshair touch-game-surface"
      />

      {/* Title & Character Creation Overlay */}
      {(screen === 'TITLE' || screen === 'CREATE') && (
        <TitleScreen
          mode={screen}
          hasSave={saveExists}
          onGoCreate={() => setScreen('CREATE')}
          onBackTitle={() => setScreen('TITLE')}
          onContinue={continueSavedGame}
          onStartNew={startNewGame}
        />
      )}

      {/* Active Gameplay HUD */}
      {screen === 'PLAYING' && (
        <>
          <HUD
            player={player}
            world={world}
            muted={muted}
            keybinds={keybinds}
            targetingSkill={targetingSkill}
            targetingThrowableId={targetingThrowableId}
            levelUpBanner={levelUpBanner}
            mpConnected={!!mpRef.current?.connected}
            mpSelfId={mpRef.current?.selfId || null}
            mpOnlineCount={mpRef.current?.getOnlineCount() || 1}
            mpRemotePlayers={mpRef.current?.getRemotePlayersInRegion(player.regionId) || []}
            mpParty={mpRef.current?.party || null}
            mpIncomingInvites={mpRef.current?.incomingInvites || []}
            mpChatMessages={mpRef.current?.chatMessages || []}
            chatInputOpen={hudChatOpen}
            onChatInputOpenChange={setHudChatOpen}
            onSendChat={(channel, text) => {
              mpRef.current?.sendChat(channel, text);
              setHudVersion((v) => v + 1);
            }}
            onRespondPartyInvite={(partyId, accept) => {
              audio.uiClick();
              mpRef.current?.respondInvite(partyId, accept);
            }}
            onToggleMute={toggleMute}
            onSave={handleManualSave}
            onOpenModal={(m) => {
              if (townIntroActive || gatheringRef.current) return;
              clearHeldMovement();
              clearTargeting();
              setHudChatOpen(false);
              audio.uiClick();
              setActiveModal(m);
            }}
            onBasicAttack={() => handleBasicAttack()}
            onSubWeaponSkill={() => handleSubWeaponSkill()}
            onDash={handleDash}
            onSelectSkill={(sk) => handleCastSkill(sk)}
            onUseQuickSlot={handleUseItemTemplate}
            onAssignQuickSlot={(slotIdx, templateId) => {
              const slots = gameRef.current.player.quickSlots;
              if (templateId) {
                const existingIdx = slots.indexOf(templateId);
                if (existingIdx !== -1 && existingIdx !== slotIdx) {
                  slots[existingIdx] = slots[slotIdx] ?? null;
                }
              }
              slots[slotIdx] = templateId;
              audio.uiClick();
              syncHud();
            }}
            onSwapQuickSlots={(fromIdx, toIdx) => {
              if (fromIdx === toIdx) return;
              const slots = gameRef.current.player.quickSlots;
              const tmp = slots[fromIdx] ?? null;
              slots[fromIdx] = slots[toIdx] ?? null;
              slots[toIdx] = tmp;
              audio.uiClick();
              syncHud();
            }}
            onCancelTarget={clearTargeting}
            onWaitTurn={handleInteractNearby}
            isMobileTouch={mobile.isMobileTouch}
          />

          {/* Mobile Landscape ARPG Touch Controls (Virtual Analog Joystick + Right-Thumb Combat Cluster) */}
          {mobile.isMobileTouch &&
            !activeModal &&
            !tutorialMode &&
            !townIntroActive &&
            !gatheringAction &&
            !hudChatOpen && (
              <MobileControls
                player={player}
                world={world}
                onMoveVector={handleMobileMoveVector}
                onBasicAttack={() => handleBasicAttack()}
                onSubWeaponSkill={() => handleSubWeaponSkill()}
                onDash={handleDash}
                onSelectSkill={(sk) => handleCastSkill(sk)}
                onUseQuickSlot={handleUseItemTemplate}
                onInteract={handleInteractNearby}
              />
            )}

          {/* Unskippable 3-Second Mining / Harvesting Progress Cast Bar */}
          {gatheringAction && (
            <div className="fixed inset-x-0 bottom-20 z-30 flex justify-center pointer-events-none px-4">
              <div
                className={`w-full max-w-xs px-3.5 py-2.5 rounded-md border shadow-2xl backdrop-blur-sm ${
                  gatheringAction.isOre
                    ? 'bg-[#17120c]/95 border-amber-500/70'
                    : 'bg-[#0f1711]/95 border-emerald-500/70'
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span
                    className={`font-bold tracking-wide ${
                      gatheringAction.isOre ? 'text-amber-300' : 'text-emerald-300'
                    }`}
                  >
                    {gatheringAction.isOre ? 'Mining' : 'Harvesting'}: {gatheringAction.node.name}
                  </span>
                  <span className="font-mono-num text-[11px] font-bold text-[#f4e6cc] shrink-0">
                    {gatheringAction.remainingSec.toFixed(1)}s
                  </span>
                </div>
                <div className="mt-1.5 h-2 w-full rounded bg-[#271f17] overflow-hidden border border-black/40">
                  <div
                    className={`h-full transition-[width] duration-75 ${
                      gatheringAction.isOre
                        ? 'bg-gradient-to-r from-amber-600 via-amber-400 to-yellow-300'
                        : 'bg-gradient-to-r from-emerald-600 via-emerald-400 to-lime-300'
                    }`}
                    style={{ width: `${Math.round(gatheringAction.progress * 100)}%` }}
                  />
                </div>
                <div className="mt-1 flex items-center justify-between text-[10px] text-[#9e8c72]">
                  <span>
                    {gatheringAction.isOre ? 'Striking ore vein...' : 'Gathering fresh flora...'}
                  </span>
                  <span className="font-mono-num text-[#cbbba0]">
                    {Math.round(gatheringAction.progress * 100)}% · ESC to cancel
                  </span>
                </div>
              </div>
            </div>
          )}

          <GameModals
            activeModal={townIntroActive || gatheringAction ? null : activeModal}
            player={player}
            world={world}
            activeChest={activeChest}
            activeNpc={activeNpc}
            muted={muted}
            keybinds={keybinds}
            mpConnected={!!mpRef.current?.connected}
            mpTransportMode={mpRef.current?.transportMode || 'none'}
            mpSelfId={mpRef.current?.selfId || null}
            mpRemotePlayers={mpRef.current?.getAllRemotePlayers() || []}
            mpParty={mpRef.current?.party || null}
            mpIncomingInvites={mpRef.current?.incomingInvites || []}
            mpChatMessages={mpRef.current?.chatMessages || []}
            focusedRemotePlayerId={focusedRemotePlayerId}
            onCreateParty={() => {
              audio.uiClick();
              mpRef.current?.createParty();
            }}
            onJoinPartyCode={(code) => {
              audio.uiClick();
              mpRef.current?.joinPartyByCode(code);
            }}
            onWarpToPartyMember={(memberId) => {
              const mp = mpRef.current;
              const target = mp?.party?.members.find((m) => m.id === memberId);
              if (!target) return;
              const { player: p, world: w } = gameRef.current;
              if (Date.now() - (p.lastCombatAt || 0) < 5000) {
                audio.error();
                pushLog(w, '[Party] Cannot warp while in active combat! Wait 5s out of combat.', 'system');
                syncHud();
                return;
              }
              const destRegion = w.regions[target.regionId];
              if (!destRegion) {
                audio.error();
                pushLog(w, '[Party] Teammate region is not accessible.', 'system');
                syncHud();
                return;
              }
              p.regionId = target.regionId;
              p.x = Math.max(1.5, Math.min(destRegion.width - 2.5, target.x + 0.8));
              p.y = Math.max(1.5, Math.min(destRegion.height - 2.5, target.y + 0.5));
              const sh = p.statuses.find((s) => s.type === 'shield')?.power || 0;
              mp?.sendLocalState(
                {
                  name: p.name,
                  jobId: p.activeJob,
                  jobTier: JOBS[p.activeJob]?.tier || 1,
                  level: p.baseLevel,
                  regionId: p.regionId,
                  x: p.x,
                  y: p.y,
                  facing: p.facing,
                  hp: Math.round(p.hp),
                  maxHp: Math.round(p.maxHp),
                  mp: Math.round(p.mp),
                  maxMp: Math.round(p.maxMp),
                  shield: Math.round(sh),
                  isMoving: false,
                  npcCount: p.allies.filter((a) => a.kind === 'party_npc').length,
                },
                true
              );
              audio.heal();
              fxSink().vfx(p.x, p.y, 'heal', '#34d399', 1.35);
              pushLog(w, `[Party] Warped to ${target.name} in ${destRegion.name}!`, 'system');
              setActiveModal(null);
              syncHud();
            }}
            onInvitePlayer={(targetId) => {
              audio.uiClick();
              mpRef.current?.invitePlayer(targetId);
            }}
            onRespondPartyInvite={(partyId, accept) => {
              audio.uiClick();
              mpRef.current?.respondInvite(partyId, accept);
            }}
            onLeaveParty={() => {
              audio.uiClick();
              mpRef.current?.leaveParty();
            }}
            onKickPartyMember={(targetId) => {
              audio.uiClick();
              mpRef.current?.kickMember(targetId);
            }}
            onSendChat={(channel, text) => {
              mpRef.current?.sendChat(channel, text);
            }}
            onChangeKeybinds={(next) => {
              saveKeybinds(next);
              setKeybinds(next);
            }}
            onResetKeybinds={() => {
              const def = resetKeybinds();
              setKeybinds(def);
            }}
            onReplayTutorial={(mode) => {
              setTutorialMode(mode);
            }}
            onRebindStateChange={setIsRebindingKey}
            onToggleMute={toggleMute}
            onSave={handleManualSave}
            onExitToTitle={(saveFirst) => {
              if (saveFirst) {
                saveGame(gameRef.current);
                setSaveExists(true);
              }
              clearHeldMovement();
              clearTargeting();
              clearGathering();
              setTownIntroActive(false);
              renderStateRef.current.cameraFocus = null;
              setActiveModal(null);
              setActiveChest(null);
              setActiveNpc(null);
              audio.uiClick();
              setScreen('TITLE');
            }}
            onStartFreshGame={() => {
              clearSavedGame();
              setSaveExists(false);
              clearHeldMovement();
              clearTargeting();
              clearGathering();
              setTownIntroActive(false);
              renderStateRef.current.cameraFocus = null;
              setActiveModal(null);
              setActiveChest(null);
              setActiveNpc(null);
              audio.uiClick();
              setScreen('CREATE');
            }}
            onClose={() => {
              setActiveModal(null);
              setActiveChest(null);
              setActiveNpc(null);
              setFocusedRemotePlayerId(null);
            }}
            onSwitchModal={(m) => {
              audio.uiClick();
              setActiveChest(null);
              setActiveNpc(null);
              setActiveModal(m);
            }}
            onMutate={syncHud}
            onUseInventoryItem={handleUseItemTemplate}
            onTriggerOpenChest={() => {
              syncHud();
            }}
            onRenamePlayer={(rawName) => {
              const check = isPlayerNameValid(rawName);
              if (!check.ok) {
                return { ok: false, msg: check.reason || 'Invalid name.' };
              }
              if (mpRef.current?.isNameTakenByRemote(check.clean)) {
                return {
                  ok: false,
                  msg: `Name "${check.clean}" is already taken by another online player.`,
                };
              }
              const { player, world } = gameRef.current;
              player.name = check.clean;
              saveGame(gameRef.current);
              const sh = player.statuses.find((s) => s.type === 'shield')?.power || 0;
              mpRef.current?.sendLocalState(
                {
                  name: player.name,
                  jobId: player.activeJob,
                  jobTier: JOBS[player.activeJob]?.tier || 1,
                  level: player.baseLevel,
                  regionId: player.regionId,
                  x: player.x,
                  y: player.y,
                  facing: player.facing,
                  hp: Math.round(player.hp),
                  maxHp: Math.round(player.maxHp),
                  mp: Math.round(player.mp),
                  maxMp: Math.round(player.maxMp),
                  shield: Math.round(sh),
                  isMoving: false,
                  npcCount: player.allies.filter((a) => a.kind === 'party_npc').length,
                },
                true
              );
              pushLog(world, `Adventurer name changed to "${player.name}".`, 'system');
              syncHud();
              return { ok: true, msg: `Renamed to ${player.name}!` };
            }}
            onStartGuildTrial={handleStartGuildTrial}
          />

          {tutorialMode && (
            <TutorialOverlay
              mode={tutorialMode}
              keybinds={keybinds}
              onFinish={() => {
                const finishedMode = tutorialMode;
                markTutorialSeen(finishedMode);
                setTutorialMode(null);
                const p = gameRef.current.player;
                if (finishedMode === 'overworld' && p.regionId === 'desa_awal' && !p.townIntroSeen) {
                  setActiveModal(null);
                  setTownIntroActive(true);
                }
              }}
              onOpenSettings={
                tutorialMode === 'overworld' && gameRef.current.player.townIntroSeen
                  ? () => setActiveModal('settings')
                  : undefined
              }
            />
          )}
          {townIntroActive && !tutorialMode && world.regions.desa_awal && (
            <TownIntroOverlay
              townRegion={world.regions.desa_awal}
              onFocusChange={handleTownIntroFocusChange}
              onComplete={handleTownIntroComplete}
            />
          )}
        </>
      )}

      {/* Game Over / Respawn Modal */}
      {screen === 'GAME_OVER' && (
        <div className="fixed inset-0 z-40 flex items-center justify-center p-6 bg-black/82">
          <div className="w-full max-w-md bg-[#16110d] border border-red-900/70 rounded-md p-6 text-center space-y-5 shadow-2xl">
            <h2 className="font-display text-3xl font-extrabold text-red-400">You Have Fallen</h2>
            <p className="text-sm text-[#cfc0a8]">
              {player.name} fell in {world.regions[player.regionId].name} on Day {world.day}.
            </p>
            <div className="grid grid-cols-3 gap-2 py-3 border-y border-[#34281c] text-center">
              <div>
                <div className="text-[10px] text-[#9b896f]">Base Level</div>
                <div className="text-base font-bold font-mono-num text-[#f7ebd4]">Lv.{player.baseLevel}</div>
              </div>
              <div>
                <div className="text-[10px] text-[#9b896f]">Monsters Slain</div>
                <div className="text-base font-bold font-mono-num text-[#f7ebd4]">{player.killsTotal}</div>
              </div>
              <div>
                <div className="text-[10px] text-[#9b896f]">Chests Opened</div>
                <div className="text-base font-bold font-mono-num text-[#f7ebd4]">{player.chestsOpened}</div>
              </div>
            </div>
            <div className="flex flex-col sm:flex-row gap-3 justify-center">
              <button
                onClick={() => {
                  respawnPlayerInTown(gameRef.current.player, gameRef.current.world);
                  rtStateRef.current = createRealtimeState();
                  audio.heal();
                  setScreen('PLAYING');
                  syncHud();
                }}
                className="flex-1 py-2.5 bg-[#c88d32] hover:bg-[#dba142] text-[#140f0a] font-bold text-sm rounded cursor-pointer"
              >
                Revive in Valdris Village
              </button>
              <button
                onClick={() => setScreen('TITLE')}
                className="px-4 py-2.5 bg-[#241c15] hover:bg-[#33271d] text-[#d8c8ae] text-sm rounded cursor-pointer"
              >
                Main Menu
              </button>
            </div>
          </div>
        </div>
      )}
      {/* Mobile Portrait-to-Landscape Orientation Prompt */}
      {mobile.isPortrait && !portraitDismissed && (
        <MobilePortraitOverlay onDismiss={() => setPortraitDismissed(true)} />
      )}
    </div>
  );
}
