import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActiveModal,
  BattleEncounter,
  ChestEntity,
  JobId,
  MonsterEntity,
  NpcEntity,
  ScreenMode,
  SkillDef,
} from './types/game';
import { ITEM_TEMPLATES } from './data/items';
import {
  advanceWorldTurn,
  BattleAction,
  clearSavedGame,
  createBattleEncounter,
  createNewGame,
  executeBattleEnemyPhase,
  executeBattlePlayerPhase,
  findPath,
  FxSink,
  GameBundle,
  hasSavedGame,
  interactNearby,
  loadGame,
  movePlayerStep,
  pushLog,
  respawnPlayerInTown,
  saveGame,
  useConsumableItem,
} from './engine/gameLogic';
import {
  getTutorialFlags,
  KeybindConfig,
  loadKeybinds,
  markTutorialSeen,
  resetKeybinds,
  saveKeybinds,
} from './engine/keybinds';
import {
  createRenderState,
  RenderContextState,
  renderHD2DWorld,
  screenToTile,
} from './engine/renderer';
import { audio, getRegionBgmTrack } from './engine/audio';
import { TitleScreen } from './components/TitleScreen';
import { HUD } from './components/HUD';
import { GameModals } from './components/GameModals';
import { BattleOverlay } from './components/BattleOverlay';
import { TutorialOverlay } from './components/TutorialOverlay';

export default function App() {
  const [screen, setScreen] = useState<ScreenMode>('TITLE');
  const [saveExists, setSaveExists] = useState<boolean>(() => hasSavedGame());
  const [activeModal, setActiveModal] = useState<ActiveModal>(null);
  const [activeChest, setActiveChest] = useState<ChestEntity | null>(null);
  const [activeNpc, setActiveNpc] = useState<NpcEntity | null>(null);
  const [battle, setBattle] = useState<BattleEncounter | null>(null);
  const [muted, setMuted] = useState(false);
  const [keybinds, setKeybinds] = useState<KeybindConfig>(() => loadKeybinds());
  const [tutorialMode, setTutorialMode] = useState<'overworld' | 'battle' | null>(null);
  const [isRebindingKey, setIsRebindingKey] = useState(false);
  const [targetingSkill, setTargetingSkill] = useState<SkillDef | null>(null);
  const [targetingThrowableId, setTargetingThrowableId] = useState<string | null>(null);
  const [, setHudVersion] = useState(0);

  // Core simulation lives in refs so the 60fps Canvas loop stays completely isolated from React renders
  const gameRef = useRef<GameBundle>(createNewGame('Kaelen', 'knight'));
  const renderStateRef = useRef<RenderContextState>(createRenderState());
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const walkQueueRef = useRef<{ x: number; y: number }[]>([]);
  const walkTimerRef = useRef<number | null>(null);
  const heldDirsRef = useRef<('up' | 'down' | 'left' | 'right')[]>([]);
  const holdTimerRef = useRef<number | null>(null);
  const lastStepTimeRef = useRef<number>(0);
  const screenRef = useRef<ScreenMode>(screen);
  screenRef.current = screen;
  const battleRef = useRef<BattleEncounter | null>(battle);
  battleRef.current = battle;

  const syncHud = useCallback(() => {
    setHudVersion((v) => v + 1);
  }, []);

  const clearHeldMovement = useCallback(() => {
    heldDirsRef.current = [];
    if (holdTimerRef.current !== null) {
      window.clearInterval(holdTimerRef.current);
      holdTimerRef.current = null;
    }
  }, []);

  const stopAutoWalk = useCallback(() => {
    walkQueueRef.current = [];
    if (walkTimerRef.current !== null) {
      window.clearTimeout(walkTimerRef.current);
      walkTimerRef.current = null;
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
    };
  }, []);

  const clearTargeting = useCallback(() => {
    setTargetingSkill(null);
    setTargetingThrowableId(null);
    renderStateRef.current.targetingSkill = null;
    renderStateRef.current.targetingThrowable = null;
  }, []);

  const checkPlayerAlive = useCallback(() => {
    if (gameRef.current.player.hp <= 0) {
      stopAutoWalk();
      setBattle(null);
      setActiveModal(null);
      clearTargeting();
      setScreen('GAME_OVER');
    }
  }, [clearTargeting, stopAutoWalk]);

  const startBattle = useCallback(
    (leadMob: MonsterEntity) => {
      stopAutoWalk();
      clearHeldMovement();
      clearTargeting();
      setActiveModal(null);
      setActiveChest(null);
      setActiveNpc(null);
      const { player, world } = gameRef.current;
      const enc = createBattleEncounter(player, world, leadMob);
      setBattle(enc);
      if (!getTutorialFlags().battleSeen) {
        setTutorialMode('battle');
      }
      syncHud();
    },
    [clearHeldMovement, clearTargeting, stopAutoWalk, syncHud]
  );

  const commitTurnEnd = useCallback(() => {
    const { player, world } = gameRef.current;
    const { triggeredBattleMob } = advanceWorldTurn(player, world, fxSink());
    checkPlayerAlive();
    if (triggeredBattleMob && player.hp > 0) {
      startBattle(triggeredBattleMob);
      return;
    }
    syncHud();
  }, [checkPlayerAlive, fxSink, startBattle, syncHud]);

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

  // Sync targeting state into renderStateRef
  useEffect(() => {
    renderStateRef.current.targetingSkill = targetingSkill;
    if (targetingThrowableId) {
      const tpl = ITEM_TEMPLATES[targetingThrowableId];
      renderStateRef.current.targetingThrowable = tpl?.throwable
        ? {
            templateId: targetingThrowableId,
            range: tpl.throwable.range,
            aoeRadius: tpl.throwable.aoeRadius,
            color: tpl.throwable.damageType === 'fire' ? '#f97316' : '#4ade80',
          }
        : null;
    } else {
      renderStateRef.current.targetingThrowable = null;
    }
  }, [targetingSkill, targetingThrowableId]);

  // Isolated 60fps HD-2D Canvas render loop
  useEffect(() => {
    let rafId = 0;
    let lastTime = performance.now();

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

    const frame = (now: number) => {
      const rawDt = (now - lastTime) / 1000;
      const dt = Math.min(Math.max(rawDt, 0.001), 0.05);
      lastTime = now;

      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const isBackdrop = screenRef.current === 'TITLE' || screenRef.current === 'CREATE';
          renderHD2DWorld(
            ctx,
            window.innerWidth,
            window.innerHeight,
            gameRef.current.player,
            gameRef.current.world,
            renderStateRef.current,
            now / 1000,
            dt,
            isBackdrop
          );
        }
      }
      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, []);

  const handleStep = useCallback(
    (dx: number, dy: number) => {
      if (screenRef.current !== 'PLAYING' || activeModal || battleRef.current) return false;
      const { player, world } = gameRef.current;
      const res = movePlayerStep(player, world, dx, dy, fxSink());
      if (res.battleMob) {
        startBattle(res.battleMob);
        return false;
      }
      if (res.openedChest) {
        stopAutoWalk();
        setActiveChest(res.openedChest);
        setActiveModal('chest');
        syncHud();
        return false;
      }
      if (res.talkedNpc) {
        stopAutoWalk();
        setActiveNpc(res.talkedNpc);
        setActiveModal('npc');
        syncHud();
        return false;
      }
      if (res.acted) {
        commitTurnEnd();
        return true;
      }
      return false;
    },
    [activeModal, commitTurnEnd, fxSink, startBattle, stopAutoWalk, syncHud]
  );

  const handleInteractOrWait = useCallback(() => {
    if (screenRef.current !== 'PLAYING' || activeModal || battleRef.current) return;
    stopAutoWalk();
    const { player, world } = gameRef.current;
    const res = interactNearby(player, world, fxSink());
    if (res.talkedNpc) {
      setActiveNpc(res.talkedNpc);
      setActiveModal('npc');
      syncHud();
      return;
    }
    if (res.openedChest) {
      setActiveChest(res.openedChest);
      setActiveModal('chest');
      syncHud();
      return;
    }
    if (res.acted || res.nothingNearby) {
      commitTurnEnd();
    } else {
      syncHud();
    }
  }, [activeModal, commitTurnEnd, fxSink, stopAutoWalk, syncHud]);

  const handleSelectSkill = useCallback(
    (_skill: SkillDef) => {
      stopAutoWalk();
      audio.error();
      pushLog(
        gameRef.current.world,
        'Combat skills are active during Battle encounters! Collide with a monster on the map to begin battle.',
        'combat'
      );
      syncHud();
    },
    [stopAutoWalk, syncHud]
  );

  const handleUseItemTemplate = useCallback(
    (templateId: string) => {
      stopAutoWalk();
      const tpl = ITEM_TEMPLATES[templateId];
      if (!tpl) return;
      if (tpl.throwable) {
        audio.error();
        pushLog(
          gameRef.current.world,
          `${tpl.name} can only be thrown during a Battle encounter!`,
          'combat'
        );
        syncHud();
        return;
      }
      const { player, world } = gameRef.current;
      const ok = useConsumableItem(player, world, templateId, undefined, undefined, fxSink());
      if (ok) {
        commitTurnEnd();
      } else {
        syncHud();
      }
    },
    [commitTurnEnd, fxSink, stopAutoWalk, syncHud]
  );

  // Phase 1: Execute Player Action immediately; Phase 2 (Allies + Enemies) runs after a crisp 1-second delay
  const handleBattleAction = useCallback(
    (action: BattleAction) => {
      setBattle((prev) => {
        if (!prev || prev.status !== 'active' || prev.phase === 'enemy_pending') return prev;
        const { player, world } = gameRef.current;
        const next = executeBattlePlayerPhase(player, world, prev, action);
        if (next.status === 'fled') {
          saveGame(gameRef.current);
          setSaveExists(true);
          syncHud();
          return null;
        }
        if (next.status === 'victory') {
          saveGame(gameRef.current);
          setSaveExists(true);
        }
        if (next.status === 'defeat') {
          setScreen('GAME_OVER');
          syncHud();
          return null;
        }
        syncHud();
        return next;
      });
    },
    [syncHud]
  );

  // Phase 2: 1-second (1000ms) pause after player attack/skill before allies & enemies retaliate
  useEffect(() => {
    if (!battle || battle.status !== 'active' || battle.phase !== 'enemy_pending') return;
    const timer = window.setTimeout(() => {
      setBattle((prev) => {
        if (!prev || prev.status !== 'active' || prev.phase !== 'enemy_pending') return prev;
        const { player, world } = gameRef.current;
        const next = executeBattleEnemyPhase(player, world, prev);
        if (next.status === 'victory') {
          saveGame(gameRef.current);
          setSaveExists(true);
        }
        if (next.status === 'defeat') {
          setScreen('GAME_OVER');
          syncHud();
          return null;
        }
        syncHud();
        return next;
      });
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [battle?.id, battle?.phase, battle?.turnSeq, syncHud]);

  const handleCloseBattleVictory = useCallback(() => {
    setBattle(null);
    saveGame(gameRef.current);
    setSaveExists(true);
    syncHud();
  }, [syncHud]);

  const handleRestCampfire = useCallback(() => {
    stopAutoWalk();
    const { player, world } = gameRef.current;
    const region = world.regions[player.regionId];
    const nearFire =
      region.isSafeZone ||
      region.torches.some((t) => t.kind === 'campfire' && Math.hypot(t.x - player.x, t.y - player.y) <= 3);
    if (!nearFire) {
      audio.error();
      pushLog(world, 'Move near a Campfire or return to Valdris Village to rest.', 'survival');
      syncHud();
      return;
    }
    audio.uiClick();
    setActiveModal('campfire');
  }, [stopAutoWalk, syncHud]);

  // Clear held movement whenever a modal opens, tutorial shows, or battle begins
  useEffect(() => {
    if (activeModal || battle || tutorialMode || screen !== 'PLAYING') {
      clearHeldMovement();
    }
  }, [activeModal, battle, clearHeldMovement, screen, tutorialMode]);

  // Keyboard Controls (Customizable Overworld Keybinds + Steady 1-tile-at-a-time held movement)
  useEffect(() => {
    const STEP_INTERVAL_MS = 175;
    const ow = keybinds.overworld;
    const boundOverworldCodes = new Set(Object.values(ow));

    const codeToDir = (code: string): 'up' | 'down' | 'left' | 'right' | null => {
      if (code === ow.moveUp || (code === 'ArrowUp' && !boundOverworldCodes.has('ArrowUp'))) return 'up';
      if (code === ow.moveDown || (code === 'ArrowDown' && !boundOverworldCodes.has('ArrowDown'))) return 'down';
      if (code === ow.moveLeft || (code === 'ArrowLeft' && !boundOverworldCodes.has('ArrowLeft'))) return 'left';
      if (code === ow.moveRight || (code === 'ArrowRight' && !boundOverworldCodes.has('ArrowRight'))) return 'right';
      return null;
    };

    const stepDir = (dir: 'up' | 'down' | 'left' | 'right') => {
      const now = performance.now();
      if (now - lastStepTimeRef.current < 155) return;
      lastStepTimeRef.current = now;
      stopAutoWalk();
      clearTargeting();
      if (dir === 'up') handleStep(0, -1);
      else if (dir === 'down') handleStep(0, 1);
      else if (dir === 'left') handleStep(-1, 0);
      else handleStep(1, 0);
    };

    const ensureHoldPump = () => {
      if (holdTimerRef.current !== null) return;
      holdTimerRef.current = window.setInterval(() => {
        if (screenRef.current !== 'PLAYING' || battleRef.current || activeModal || tutorialMode || heldDirsRef.current.length === 0) {
          clearHeldMovement();
          return;
        }
        const activeDir = heldDirsRef.current[heldDirsRef.current.length - 1];
        stepDir(activeDir);
      }, STEP_INTERVAL_MS);
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (screenRef.current !== 'PLAYING' || battleRef.current || tutorialMode || isRebindingKey) return;
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;

      const code = e.code;
      const dir = codeToDir(code);

      if (dir) {
        if (activeModal) return;
        e.preventDefault();
        if (e.repeat) return;
        if (!heldDirsRef.current.includes(dir)) {
          heldDirsRef.current = [...heldDirsRef.current, dir];
        }
        stepDir(dir);
        ensureHoldPump();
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
        stopAutoWalk();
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
      if (code === ow.rest && !activeModal) {
        handleRestCampfire();
        return;
      }

      if (activeModal) return;

      if (code === ow.interact) {
        e.preventDefault();
        handleInteractOrWait();
      } else {
        const quickCodes = [ow.quickSlot1, ow.quickSlot2, ow.quickSlot3, ow.quickSlot4];
        const qIdx = quickCodes.indexOf(code);
        if (qIdx >= 0) {
          const tplId = gameRef.current.player.quickSlots[qIdx];
          if (tplId) handleUseItemTemplate(tplId);
        }
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      const dir = codeToDir(e.code);
      if (!dir) return;
      heldDirsRef.current = heldDirsRef.current.filter((d) => d !== dir);
      if (heldDirsRef.current.length === 0) {
        clearHeldMovement();
      }
    };

    const onBlur = () => {
      stopAutoWalk();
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
    clearHeldMovement,
    clearTargeting,
    commitTurnEnd,
    handleInteractOrWait,
    handleRestCampfire,
    handleStep,
    handleUseItemTemplate,
    isRebindingKey,
    keybinds,
    stopAutoWalk,
    targetingSkill,
    targetingThrowableId,
    tutorialMode,
  ]);

  // Step-by-step A* walk pump
  const pumpWalkQueue = useCallback(() => {
    if (screenRef.current !== 'PLAYING' || battleRef.current || walkQueueRef.current.length === 0) {
      stopAutoWalk();
      return;
    }
    const next = walkQueueRef.current.shift()!;
    const { player } = gameRef.current;
    const dx = next.x - player.x;
    const dy = next.y - player.y;
    if (Math.abs(dx) + Math.abs(dy) !== 1) {
      stopAutoWalk();
      return;
    }
    const prevRegion = player.regionId;
    const moved = handleStep(dx, dy);
    if (!moved || battleRef.current || player.regionId !== prevRegion || player.hp <= 0) {
      stopAutoWalk();
      return;
    }
    if (walkQueueRef.current.length > 0) {
      walkTimerRef.current = window.setTimeout(pumpWalkQueue, 165);
    }
  }, [handleStep, stopAutoWalk]);

  const handleCanvasMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (screen !== 'PLAYING' || activeModal || battle) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const { player, world } = gameRef.current;
    const region = world.regions[player.regionId];
    const tile = screenToTile(e.clientX, e.clientY, rect, renderStateRef.current, region);
    renderStateRef.current.hoverTile = tile;

    if (tile && region.explored[tile.y]?.[tile.x]) {
      renderStateRef.current.previewPath = findPath(region, player.x, player.y, tile.x, tile.y, true).slice(0, 14);
    } else {
      renderStateRef.current.previewPath = [];
    }
  };

  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (screen !== 'PLAYING' || activeModal || battle) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const { player, world } = gameRef.current;
    const region = world.regions[player.regionId];
    const tile = screenToTile(e.clientX, e.clientY, rect, renderStateRef.current, region);
    if (!tile) return;

    stopAutoWalk();

    // 1. Click adjacent Monster -> Trigger Event Pertempuran directly!
    const clickedMob = region.monsters.find((m) => m.x === tile.x && m.y === tile.y);
    const dist = Math.abs(player.x - tile.x) + Math.abs(player.y - tile.y);
    if (clickedMob && dist === 1) {
      startBattle(clickedMob);
      return;
    }

    // 2. Click adjacent NPC, Chest, or tile
    if (dist === 1) {
      handleStep(tile.x - player.x, tile.y - player.y);
      return;
    }

    // 3. Pathfinding walk (walking into a monster collides & starts Battle Event)
    const path = findPath(region, player.x, player.y, tile.x, tile.y, true);
    if (path.length > 0) {
      walkQueueRef.current = path;
      pumpWalkQueue();
    }
  };

  const startNewGame = (name: string, jobId: JobId) => {
    stopAutoWalk();
    clearTargeting();
    setBattle(null);
    gameRef.current = createNewGame(name, jobId);
    renderStateRef.current = createRenderState();
    saveGame(gameRef.current);
    setSaveExists(true);
    setActiveModal(null);
    setScreen('PLAYING');
    if (!getTutorialFlags().overworldSeen) {
      setTutorialMode('overworld');
    }
    syncHud();
  };

  const continueSavedGame = () => {
    const loaded = loadGame();
    if (!loaded) return;
    stopAutoWalk();
    clearTargeting();
    setBattle(null);
    gameRef.current = loaded;
    renderStateRef.current = createRenderState();
    setActiveModal(null);
    setScreen('PLAYING');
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
    const next = !muted;
    audio.setMuted(next);
    setMuted(next);
  };

  const { player, world } = gameRef.current;
  const activeRegion = world.regions[player.regionId];
  const battleTierKey =
    battle && battle.status === 'active'
      ? battle.enemies.some((e) => e.tier === 'boss')
        ? 'boss'
        : battle.enemies.some((e) => e.tier === 'elite')
          ? 'elite'
          : 'normal'
      : null;

  useEffect(() => {
    if (muted) {
      audio.setMuted(true);
      return;
    }
    if (screen === 'GAME_OVER') {
      audio.setBgmTrack(null);
      return;
    }
    if (screen === 'TITLE' || screen === 'CREATE') {
      audio.setBgmTrack('title');
      return;
    }
    if (battleTierKey === 'boss') {
      audio.setBgmTrack('battle_boss');
    } else if (battleTierKey === 'elite') {
      audio.setBgmTrack('battle_elite');
    } else if (battleTierKey === 'normal') {
      audio.setBgmTrack('battle_normal');
    } else if (activeRegion) {
      audio.setBgmTrack(getRegionBgmTrack(activeRegion.id, activeRegion.biome));
    }
  }, [screen, battleTierKey, activeRegion?.id, activeRegion?.biome, muted]);

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-[#0d0b09]">
      {/* Isolated Full-Viewport HD-2D Canvas */}
      <canvas
        ref={canvasRef}
        onMouseMove={handleCanvasMouseMove}
        onMouseLeave={() => {
          renderStateRef.current.hoverTile = null;
          renderStateRef.current.previewPath = [];
        }}
        onClick={handleCanvasClick}
        className="block w-full h-full pixelated cursor-crosshair"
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
            onToggleMute={toggleMute}
            onSave={handleManualSave}
            onOpenModal={(m) => {
              stopAutoWalk();
              clearTargeting();
              audio.uiClick();
              setActiveModal(m);
            }}
            onSelectSkill={handleSelectSkill}
            onUseQuickSlot={handleUseItemTemplate}
            onCancelTarget={clearTargeting}
            onWaitTurn={handleInteractOrWait}
            onRestCampfire={handleRestCampfire}
          />

          <GameModals
            activeModal={activeModal}
            player={player}
            world={world}
            activeChest={activeChest}
            activeNpc={activeNpc}
            muted={muted}
            keybinds={keybinds}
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
              stopAutoWalk();
              clearTargeting();
              setBattle(null);
              setActiveModal(null);
              setActiveChest(null);
              setActiveNpc(null);
              audio.uiClick();
              setScreen('TITLE');
            }}
            onStartFreshGame={() => {
              clearSavedGame();
              setSaveExists(false);
              stopAutoWalk();
              clearTargeting();
              setBattle(null);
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
              commitTurnEnd();
            }}
            onRest={() => {
              syncHud();
            }}
          />
          {battle && (
            <BattleOverlay
              battle={battle}
              player={player}
              world={world}
              keybinds={keybinds}
              tutorialActive={tutorialMode !== null}
              onShowTutorial={() => setTutorialMode('battle')}
              onSelectEnemy={(enemyId) => {
                setBattle((prev) => (prev ? { ...prev, selectedEnemyId: enemyId } : null));
              }}
              onAction={handleBattleAction}
              onCloseVictory={handleCloseBattleVictory}
            />
          )}
          {tutorialMode && (
            <TutorialOverlay
              mode={tutorialMode}
              keybinds={keybinds}
              onFinish={() => {
                markTutorialSeen(tutorialMode);
                setTutorialMode(null);
              }}
              onOpenSettings={
                tutorialMode === 'overworld' && !battle
                  ? () => setActiveModal('settings')
                  : undefined
              }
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
    </div>
  );
}
