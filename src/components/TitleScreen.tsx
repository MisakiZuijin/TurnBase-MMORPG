import React, { useEffect, useMemo, useRef, useState } from 'react';
import { JOB_LIST, JOBS, WEAPON_TYPE_LABELS } from '../data/jobs';
import { JobId, StatKey } from '../types/game';
import { getSpriteDataUrl } from '../engine/sprites';
import { audio } from '../engine/audio';
import { AudioSettingsPanel } from './AudioSettingsPanel';
import {
  isPlayerNameValid,
  pickUniquePlayerName,
  playerNameKey,
  watchOnlinePlayerNames,
} from '../engine/multiplayer';
import { Check, ChevronDown, RefreshCw, Volume2, X } from 'lucide-react';
import valdrisLogo from '../assets/images/valdris_game_logo_1797769474316.jpg';

interface TitleScreenProps {
  mode: 'TITLE' | 'CREATE';
  hasSave: boolean;
  onGoCreate: () => void;
  onBackTitle: () => void;
  onContinue: () => void;
  onStartNew: (name: string, jobId: JobId) => void;
}

const STAT_KEYS: StatKey[] = ['str', 'dex', 'int', 'vit', 'agi', 'wis', 'luk'];

const STARTER_NAME_POOL = [
  'Kaelen',
  'Lyra',
  'Vaelor',
  'Seraphina',
  'Draven',
  'Elara',
  'Thorne',
  'Isolde',
  'Caspian',
  'Sylva',
  'Rowan',
  'Freya',
  'Alaric',
  'Mira',
  'Orin',
  'Nyx',
];

function pickRandomStarterName(takenNames: string[] = []): string {
  const takenSet = new Set(takenNames.map((n) => playerNameKey(n)));
  const free = STARTER_NAME_POOL.filter((n) => !takenSet.has(playerNameKey(n)));
  if (free.length > 0) {
    return free[Math.floor(Math.random() * free.length)];
  }
  const base = STARTER_NAME_POOL[Math.floor(Math.random() * STARTER_NAME_POOL.length)];
  return pickUniquePlayerName(base, takenNames);
}

export const TitleScreen: React.FC<TitleScreenProps> = ({
  mode,
  hasSave,
  onGoCreate,
  onBackTitle,
  onContinue,
  onStartNew,
}) => {
  const [heroName, setHeroName] = useState(() => pickRandomStarterName());
  const [hasEditedName, setHasEditedName] = useState(false);
  const [onlineNames, setOnlineNames] = useState<string[]>([]);
  const [selectedJob, setSelectedJob] = useState<JobId>('knight');
  const [showAudioSettings, setShowAudioSettings] = useState(false);
  const titleScrollRef = useRef<HTMLDivElement | null>(null);
  const [showScrollHint, setShowScrollHint] = useState(false);

  useEffect(() => {
    if (mode !== 'TITLE') {
      setShowScrollHint(false);
      return;
    }
    const el = titleScrollRef.current;
    if (!el) return;

    const updateHint = () => {
      const canScrollDown =
        el.scrollHeight > el.clientHeight + 8 &&
        el.scrollTop + el.clientHeight < el.scrollHeight - 14;
      setShowScrollHint(canScrollDown);
    };

    updateHint();
    const rafId = window.requestAnimationFrame(updateHint);
    const timerId = window.setTimeout(updateHint, 250);

    el.addEventListener('scroll', updateHint, { passive: true });
    window.addEventListener('resize', updateHint);
    window.addEventListener('orientationchange', updateHint);
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(updateHint) : null;
    ro?.observe(el);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(timerId);
      el.removeEventListener('scroll', updateHint);
      window.removeEventListener('resize', updateHint);
      window.removeEventListener('orientationchange', updateHint);
      ro?.disconnect();
    };
  }, [mode, hasSave]);

  useEffect(() => {
    if (mode !== 'CREATE') return;
    const stop = watchOnlinePlayerNames((names) => {
      setOnlineNames(names);
    });
    return stop;
  }, [mode]);

  const takenNameSet = useMemo(
    () => new Set(onlineNames.map((n) => playerNameKey(n)).filter(Boolean)),
    [onlineNames]
  );

  // If the auto-generated default happens to collide with someone already online, auto-pick a free one
  useEffect(() => {
    if (mode !== 'CREATE' || hasEditedName) return;
    if (takenNameSet.has(playerNameKey(heroName))) {
      setHeroName(pickRandomStarterName(onlineNames));
    }
  }, [mode, hasEditedName, heroName, onlineNames, takenNameSet]);

  const nameValidation = useMemo(() => isPlayerNameValid(heroName), [heroName]);
  const isNameTaken = nameValidation.ok && takenNameSet.has(playerNameKey(nameValidation.clean));
  const canStartAdventure = nameValidation.ok && !isNameTaken;

  const activeJobDef = JOBS[selectedJob];

  const spriteUrls = useMemo(() => {
    const map: Record<string, string> = {};
    JOB_LIST.forEach((j) => {
      map[j.id] = getSpriteDataUrl(`job_${j.id}`);
    });
    return map;
  }, []);

  if (mode === 'TITLE') {
    return (
      <div
        ref={titleScrollRef}
        className="fixed inset-0 z-20 flex flex-col items-center justify-between gap-3 px-4 sm:px-6 py-4 sm:py-6 md:py-12 overflow-y-auto touch-scroll bg-gradient-to-b from-[#0d0b09]/70 via-[#0d0b09]/45 to-[#0d0b09]/88"
      >
        <div className="text-[10px] sm:text-xs tracking-[0.2em] text-[#c8b392] uppercase text-center shrink-0">
          Open-World Real-Time Survival · HD-2D Medieval Action RPG
        </div>

        <div className="flex flex-col items-center text-center max-w-2xl my-auto">
          {/* Bespoke Valdris Crest Emblem */}
          <div className="mb-2 sm:mb-3 md:mb-4 relative flex items-center justify-center">
            <div className="absolute inset-0 rounded-2xl bg-amber-500/20 blur-xl scale-110 pointer-events-none" />
            <div className="relative w-14 h-14 sm:w-20 sm:h-20 md:w-28 md:h-28 rounded-xl md:rounded-2xl p-0.5 sm:p-1 bg-gradient-to-b from-[#f5d78e] via-[#a3722b] to-[#3f2b14] shadow-[0_8px_28px_rgba(0,0,0,0.85)]">
              <img
                src={valdrisLogo}
                alt="Arthelgard of Valdris Emblem"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover rounded-lg md:rounded-xl bg-[#0d0b09]"
              />
            </div>
          </div>

          <h1 className="font-display text-2xl sm:text-4xl md:text-6xl font-extrabold tracking-wider text-[#f7ebd4] drop-shadow-[0_4px_18px_rgba(0,0,0,0.85)]">
            ARTHELGARD OF VALDRIS
          </h1>
          <p className="mt-1.5 sm:mt-2.5 md:mt-3 text-xs sm:text-sm md:text-base text-[#d5c5ab] max-w-lg leading-snug md:leading-relaxed">
            Explore open regions and 50-floor dungeons in real time, master eleven distinct Jobs with 1H &amp; 2H weapons and Sub-Weapons, craft supplies, gather resources, and conquer ancient bosses.
          </p>

          <div className="mt-4 sm:mt-6 md:mt-8 flex flex-wrap items-center justify-center gap-2.5 sm:gap-3 md:gap-4">
            <button
              onClick={() => {
                audio.uiClick();
                onGoCreate();
              }}
              className="px-5 sm:px-7 py-2 sm:py-3 bg-[#c88d32] hover:bg-[#dba142] text-[#140f0a] font-bold text-xs sm:text-sm tracking-wide rounded border border-[#f5d78e]/60 transition-transform active:scale-[0.98] cursor-pointer whitespace-nowrap"
            >
              Start New Adventure
            </button>
            {hasSave && (
              <button
                onClick={() => {
                  audio.uiClick();
                  onContinue();
                }}
                className="px-4 sm:px-6 py-2 sm:py-3 bg-[#1d1712] hover:bg-[#2a2119] text-[#f3e6cf] font-semibold text-xs sm:text-sm tracking-wide rounded border border-[#6b5336] transition-colors cursor-pointer whitespace-nowrap"
              >
                Continue Journey
              </button>
            )}
            <button
              onClick={() => {
                audio.uiClick();
                setShowAudioSettings(true);
              }}
              className="px-4 sm:px-5 py-2 sm:py-3 bg-[#17120e] hover:bg-[#261d15] text-[#e5d4b6] font-semibold text-xs sm:text-sm tracking-wide rounded border border-[#523f2b] transition-colors cursor-pointer whitespace-nowrap flex items-center gap-1.5 sm:gap-2"
            >
              <Volume2 className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-amber-300" />
              <span>Settings</span>
            </button>
          </div>
        </div>

        <div className="text-[10px] sm:text-xs text-[#b8a58a] text-center font-mono-num shrink-0 pb-2">
          Desktop: WASD + Mouse + 1–6 · Mobile Landscape: Virtual Joystick + Right-Thumb Combat &amp; Smart Auto-Aim
        </div>

        {/* Animated Scroll-Down Hint when the Title Screen overflows on shorter mobile viewports */}
        {!showAudioSettings && (
          <div
            aria-hidden={!showScrollHint}
            className={`pointer-events-none fixed inset-x-0 bottom-0 z-20 h-16 bg-gradient-to-t from-[#0d0b09]/95 via-[#0d0b09]/55 to-transparent flex items-end justify-center pb-2 transition-opacity duration-300 ${
              showScrollHint ? 'opacity-100' : 'opacity-0'
            }`}
          >
            <button
              type="button"
              tabIndex={showScrollHint ? 0 : -1}
              onClick={() => {
                const el = titleScrollRef.current;
                if (el) {
                  el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
                }
              }}
              className={`${
                showScrollHint ? 'pointer-events-auto' : 'pointer-events-none'
              } flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#1a140e]/92 border border-amber-400/55 text-[#f7ebd4] text-[10px] font-semibold tracking-wide shadow-[0_4px_16px_rgba(0,0,0,0.8)] active:scale-95 transition-transform cursor-pointer`}
            >
              <span>Scroll down</span>
              <ChevronDown className="w-3.5 h-3.5 text-amber-300 animate-bounce" />
            </button>
          </div>
        )}

        {/* Main Menu Audio Settings Modal */}
        {showAudioSettings && (
          <div
            onClick={() => setShowAudioSettings(false)}
            className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-black/75 backdrop-blur-[2px]"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md bg-[#16110d] border border-[#523e29] rounded-md shadow-2xl overflow-hidden"
            >
              <div className="flex items-center justify-between px-4 py-3 bg-[#1f1710] border-b border-[#3c2f21]">
                <h3 className="font-display text-base font-bold text-[#f7ebd4]">
                  Main Menu Settings
                </h3>
                <button
                  onClick={() => {
                    audio.uiClick();
                    setShowAudioSettings(false);
                  }}
                  className="p-1 rounded hover:bg-[#2d2218] text-[#c8b392] hover:text-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="p-4">
                <AudioSettingsPanel />
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // CREATE CHARACTER SCREEN
  return (
    <div className="fixed inset-0 z-20 flex items-center justify-center p-2 sm:p-4 md:p-6 bg-[#0d0b09]/82 overflow-y-auto touch-scroll">
      <div className="w-full max-w-5xl bg-[#16120e] border border-[#4a3a28] rounded-md shadow-2xl overflow-hidden flex flex-col max-h-[96dvh]">
        {/* Header */}
        <div className="flex items-center justify-between gap-2 px-4 md:px-6 py-2.5 md:py-4 border-b border-[#34291d] bg-[#1c1611] shrink-0">
          <div className="min-w-0">
            <h2 className="font-display text-base sm:text-xl font-bold text-[#f4e6cc] truncate">Valdris Adventurer Registration</h2>
            <p className="text-[11px] sm:text-xs text-[#a8957a] mt-0.5 truncate">
              Choose 1 of 5 Starter Jobs (11 total) · Multi-Job switching, Skill Trees &amp; Tier 2/3 evolutions unlock at the Guild
            </p>
          </div>
          <button
            onClick={() => {
              audio.uiClick();
              onBackTitle();
            }}
            className="px-3 py-1.5 text-xs font-medium text-[#cbbba0] hover:text-white border border-[#4a3a28] rounded hover:bg-[#2a2118] cursor-pointer whitespace-nowrap shrink-0"
          >
            Back
          </button>
        </div>

        {/* Content */}
        <div className="grid grid-cols-1 md:grid-cols-12 flex-1 overflow-y-auto touch-scroll">
          {/* Left: Name + 10 Job Grid */}
          <div className="md:col-span-7 p-3.5 md:p-5 border-b md:border-b-0 md:border-r border-[#34291d] flex flex-col gap-3.5 md:gap-4">
            <div>
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <label className="text-xs font-semibold text-[#c8b392]">
                  Adventurer Name (Unique Online)
                </label>
                {nameValidation.ok && !isNameTaken ? (
                  <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-300">
                    <Check className="w-3 h-3" />
                    Available
                  </span>
                ) : isNameTaken ? (
                  <span className="text-[10px] font-semibold text-rose-400">
                    Already taken online
                  </span>
                ) : (
                  <span className="text-[10px] font-semibold text-amber-300">
                    {nameValidation.reason}
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  maxLength={18}
                  value={heroName}
                  onChange={(e) => {
                    setHasEditedName(true);
                    setHeroName(e.target.value);
                  }}
                  placeholder="Enter unique adventurer name..."
                  className={`flex-1 px-3.5 py-2 bg-[#0f0c09] border rounded text-sm text-[#f4e6cc] focus:outline-none ${
                    isNameTaken
                      ? 'border-rose-500/80 focus:border-rose-400'
                      : !nameValidation.ok
                        ? 'border-amber-600/70 focus:border-amber-400'
                        : 'border-[#4a3a28] focus:border-[#d4a24c]'
                  }`}
                />
                <button
                  type="button"
                  onClick={() => {
                    audio.uiClick();
                    setHasEditedName(true);
                    setHeroName(pickRandomStarterName(onlineNames));
                  }}
                  title="Pick a random available name"
                  className="px-3 py-2 rounded bg-[#1d1711] hover:bg-[#2a2016] border border-[#4a3a28] text-xs font-semibold text-[#d4c2a3] hover:text-amber-200 flex items-center gap-1.5 cursor-pointer shrink-0"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Random</span>
                </button>
              </div>
              {isNameTaken && (
                <p className="text-[11px] text-rose-300 mt-1">
                  Another online player is already using &ldquo;{nameValidation.clean}&rdquo;. Please choose a different name.
                </p>
              )}
            </div>

            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-semibold text-[#c8b392]">
                  Tier 1 · Starter Classes (Selectable)
                </span>
                <span className="text-[10px] text-emerald-300 font-semibold">
                  15 Active Skills + 8 Passives each
                </span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {JOB_LIST.filter((j) => j.tier === 1).map((job) => {
                  const active = job.id === selectedJob;
                  return (
                    <button
                      key={job.id}
                      onClick={() => {
                        audio.uiClick();
                        setSelectedJob(job.id);
                      }}
                      className={`flex items-center gap-3 p-2.5 rounded border text-left transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#2a2016] border-[#d4a24c] text-[#fef3d6]'
                          : 'bg-[#120e0b] border-[#2e241a] text-[#bfb097] hover:bg-[#1c1610] hover:border-[#4a3a28]'
                      }`}
                    >
                      <img
                        src={spriteUrls[job.id]}
                        alt={job.name}
                        className="w-10 h-11 pixelated shrink-0"
                      />
                      <div className="min-w-0">
                        <div className="text-sm font-bold truncate">{job.name}</div>
                        <div className="text-[11px] text-[#9c8a70] truncate">{job.role}</div>
                      </div>
                    </button>
                  );
                })}
              </div>

              <div className="mt-4">
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-xs font-semibold text-[#b8a58a]">
                    Tier 2 &amp; Tier 3 · Unlockable at Valdris Guild
                  </span>
                  <span className="text-[10px] text-[#8e7c64]">
                    Requires Base Lv, Prerequisite Job Lv &amp; Gold
                  </span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                  {JOB_LIST.filter((j) => j.tier > 1).map((job) => {
                    const reqText = job.requiredJobs
                      ?.map((r) => `${JOBS[r.jobId].name} JLv.${r.minLevel}`)
                      .join(' + ');
                    return (
                      <div
                        key={job.id}
                        className="flex items-center gap-2 p-2 rounded border border-[#2a2017] bg-[#100c09]/90 opacity-85"
                      >
                        <img
                          src={spriteUrls[job.id]}
                          alt={job.name}
                          className="w-8 h-9 pixelated shrink-0 opacity-80"
                        />
                        <div className="min-w-0">
                          <div className="flex items-center gap-1">
                            <span className="text-xs font-bold text-[#e2d3ba] truncate">{job.name}</span>
                            <span
                              className={`text-[9px] font-bold px-1 rounded ${
                                job.tier === 3
                                  ? 'bg-amber-950/70 text-amber-300'
                                  : 'bg-sky-950/70 text-sky-300'
                              }`}
                            >
                              T{job.tier}
                            </span>
                          </div>
                          <div className="text-[9px] text-[#9c8a70] truncate">
                            Lv.{job.minBaseLevel}+ · {job.unlockCost}G
                          </div>
                          {reqText && (
                            <div className="text-[9px] text-[#7f6e58] truncate">{reqText}</div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>

          {/* Right: Selected Job Preview */}
          <div className="md:col-span-5 p-3.5 md:p-5 bg-[#120e0b] flex flex-col justify-between gap-3.5 md:gap-4">
            <div className="space-y-3.5">
              <div className="flex items-center gap-4 pb-3.5 border-b border-[#2e241a]">
                <div className="w-20 h-22 bg-[#1c1610] border border-[#4a3a28] rounded flex items-center justify-center shrink-0">
                  <img
                    src={spriteUrls[activeJobDef.id]}
                    alt={activeJobDef.name}
                    className="w-16 h-18 pixelated animate-float-slow"
                  />
                </div>
                <div>
                  <div className="text-xs text-[#d4a24c] font-semibold">{activeJobDef.role}</div>
                  <h3 className="font-display text-2xl font-bold text-[#f7ebd4]">{activeJobDef.name}</h3>
                  <div className="text-xs text-[#a8957a] mt-0.5">
                    Preferred Weapons: {activeJobDef.preferredWeapons.map((w) => WEAPON_TYPE_LABELS[w]).join(', ')}
                  </div>
                </div>
              </div>

              <p className="text-xs text-[#cfc0a8] leading-relaxed">{activeJobDef.description}</p>

              {/* Starting Base Stats Preview */}
              <div>
                <div className="flex items-center justify-between text-xs mb-1.5">
                  <span className="font-semibold text-[#c8b392]">Starting Base Stats (1 Pt = +1 Stat)</span>
                  <span className="text-[10px] text-amber-300 font-semibold">
                    Best: {activeJobDef.recommendedStats.map((s) => s.toUpperCase()).join(' · ')}
                  </span>
                </div>
                <div className="grid grid-cols-7 gap-1.5 text-center">
                  {STAT_KEYS.map((st) => {
                    const isBest = activeJobDef.recommendedStats.includes(st);
                    return (
                      <div
                        key={st}
                        className={`rounded py-1.5 border ${
                          isBest
                            ? 'bg-[#251c12] border-[#967036]'
                            : 'bg-[#1b1510] border-[#31261b]'
                        }`}
                      >
                        <div className="text-[10px] text-[#9b896f] uppercase">{st}</div>
                        <div className="text-sm font-bold font-mono-num text-[#f3e6cf]">
                          {activeJobDef.baseStats[st]}
                        </div>
                        <div
                          className={`text-[9px] font-bold ${
                            isBest ? 'text-amber-300' : 'text-[#6c5c48]'
                          }`}
                        >
                          {isBest ? 'KEY' : '—'}
                        </div>
                      </div>
                    );
                  })}
                </div>
                <p className="text-[11px] text-[#b4a083] mt-1.5 leading-snug bg-[#18130e] border border-[#2d2318] rounded px-2.5 py-1.5">
                  {activeJobDef.statGuide}
                </p>
              </div>

              {/* Starter Skill Branches & Signature Passive */}
              <div>
                <div className="text-xs font-semibold text-[#c8b392] mb-1.5">
                  3 Skill Tree Branches (15 Active · 8 Passives)
                </div>
                <div className="space-y-1.5">
                  <div className="flex flex-wrap gap-1.5 text-[10px]">
                    <span className="px-2 py-0.5 rounded bg-rose-950/50 border border-rose-800/50 text-rose-200 font-semibold">
                      {activeJobDef.branchNames.offense}
                    </span>
                    <span className="px-2 py-0.5 rounded bg-sky-950/50 border border-sky-800/50 text-sky-200 font-semibold">
                      {activeJobDef.branchNames.tactical}
                    </span>
                    <span className="px-2 py-0.5 rounded bg-amber-950/50 border border-amber-800/50 text-amber-200 font-semibold">
                      {activeJobDef.branchNames.mastery}
                    </span>
                  </div>
                  {activeJobDef.skills.filter((s) => s.treeTier === 1).slice(0, 2).map((sk) => (
                    <div key={sk.id} className="text-xs bg-[#19140f] border border-[#2d2319] rounded px-2.5 py-1.5">
                      <span className="font-semibold text-[#f3e6cf]">{sk.name}</span>
                      <span className="text-[#8e7c64]"> · {sk.description}</span>
                    </div>
                  ))}
                  <div className="text-xs bg-[#1f1810] border border-[#523d23] rounded px-2.5 py-1.5">
                    <span className="font-semibold text-[#fbbf24]">Signature: {activeJobDef.passive.name}</span>
                    <span className="text-[#b8a58a]"> · {activeJobDef.passive.description}</span>
                  </div>
                </div>
              </div>
            </div>

            <div className="pt-3 border-t border-[#2e241a]">
              <div className="text-[11px] text-[#9c8a70] mb-3">
                Starter Kit: Class Weapon · Armor · Bread &amp; Water · 30x HP &amp; MP Potions · 2 Lockpicks · 1 Bronze Key · 5 Free Stat Points · 2 Skill Points
              </div>
              <button
                disabled={!canStartAdventure}
                onClick={() => {
                  if (!canStartAdventure) {
                    audio.error();
                    return;
                  }
                  audio.levelUp();
                  onStartNew(nameValidation.clean, selectedJob);
                }}
                className={`w-full py-3 font-bold text-sm tracking-wide rounded border transition-transform ${
                  canStartAdventure
                    ? 'bg-[#c88d32] hover:bg-[#dba142] text-[#140f0a] border-[#f5d78e]/60 active:scale-[0.99] cursor-pointer'
                    : 'bg-[#2a2117] text-[#8a7962] border-[#443524] cursor-not-allowed'
                }`}
              >
                {isNameTaken
                  ? 'Name Already In Use — Choose Another'
                  : !nameValidation.ok
                    ? 'Enter a Valid Adventurer Name'
                    : `Enter Valdris Village as ${activeJobDef.name}`}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
