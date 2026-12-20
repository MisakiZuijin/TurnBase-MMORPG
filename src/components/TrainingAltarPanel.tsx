import React, { useMemo, useState } from 'react';
import { PlayerState, SkillDef } from '../types/game';
import { JOBS } from '../data/jobs';
import {
  getDerivedStats,
  getEffectiveSkill,
  getEquippedBattleSkills,
  getSkillLevel,
  simulateTrainingDummyStrike,
  TrainingDummyResult,
} from '../engine/gameLogic';
import { audio } from '../engine/audio';
import { Crosshair, RotateCcw, Shield, Sparkles, Swords, Target } from 'lucide-react';

interface TrainingAltarPanelProps {
  player: PlayerState;
}

const DUMMY_DEF_PRESETS = [
  { label: 'Cloth Dummy (0 DEF)', def: 0 },
  { label: 'Bandit Dummy (12 DEF)', def: 12 },
  { label: 'Armored Knight (25 DEF)', def: 25 },
  { label: 'Boss Carapace (40 DEF)', def: 40 },
];

export const TrainingAltarPanel: React.FC<TrainingAltarPanelProps> = ({ player }) => {
  const [dummyDef, setDummyDef] = useState<number>(12);
  const [hits, setHits] = useState<TrainingDummyResult[]>([]);
  const [shakeTick, setShakeTick] = useState(0);

  const derived = getDerivedStats(player);
  const job = JOBS[player.activeJob];
  const equippedSkills = useMemo(() => getEquippedBattleSkills(player), [player]);
  const offensiveSkills = equippedSkills.filter((sk) => (sk.damageMult || 0) > 0);

  const runStrike = (skill?: SkillDef) => {
    const res = simulateTrainingDummyStrike(player, dummyDef, skill);
    if (res.isCrit) audio.crit();
    else if (skill?.damageType === 'magic') audio.magic();
    else audio.slash();
    setShakeTick((t) => t + 1);
    setHits((prev) => [res, ...prev].slice(0, 14));
  };

  const summary = useMemo(() => {
    if (hits.length === 0) {
      return { total: 0, avg: 0, crits: 0, followUps: 0, followUpDmg: 0, peak: 0 };
    }
    let total = 0;
    let crits = 0;
    let followUps = 0;
    let followUpDmg = 0;
    let peak = 0;
    hits.forEach((h) => {
      total += h.totalDmg;
      if (h.isCrit) crits++;
      if (h.followUpTriggered) {
        followUps++;
        followUpDmg += h.followUpDmg;
      }
      if (h.totalDmg > peak) peak = h.totalDmg;
    });
    return {
      total,
      avg: Math.round(total / hits.length),
      crits,
      followUps,
      followUpDmg,
      peak,
    };
  }, [hits]);

  return (
    <div className="space-y-3">
      {/* Top Info Banner */}
      <div className="bg-[#18130e] border border-[#3e3123] rounded p-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="text-xs font-bold text-[#f4e5c8] flex items-center gap-1.5">
            <Target className="w-4 h-4 text-amber-400" />
            Safe Combat Sandbox — Zero HP/MP/Stamina Loss
          </div>
          <p className="text-[11px] text-[#a79579]">
            Test Basic Attacks, equipped Active Skills, and Sub-Weapon Follow-Up strikes against adjustable armor tiers.
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {DUMMY_DEF_PRESETS.map((p) => (
            <button
              key={p.def}
              type="button"
              onClick={() => {
                audio.uiClick();
                setDummyDef(p.def);
              }}
              className={`px-2 py-1 rounded text-[11px] font-semibold border cursor-pointer ${
                dummyDef === p.def
                  ? 'bg-amber-900/60 border-amber-400 text-amber-100'
                  : 'bg-[#211a13] border-[#3d3022] text-[#c7b598] hover:border-[#6a5337]'
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>

      {/* Main Split: Test Controls & Log | Live Formula Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
        {/* Left: Strike Controls + DPS Readout + Log */}
        <div className="lg:col-span-7 space-y-2.5">
          {/* DPS Counters */}
          <div className="grid grid-cols-4 gap-2 text-center">
            <div className="bg-[#16110c] border border-[#362a1d] rounded p-2">
              <div className="text-[10px] text-[#9b896f]">Avg DMG / Hit</div>
              <div className="font-mono-num text-base font-bold text-amber-300">{summary.avg}</div>
            </div>
            <div className="bg-[#16110c] border border-[#362a1d] rounded p-2">
              <div className="text-[10px] text-[#9b896f]">Peak Hit</div>
              <div className="font-mono-num text-base font-bold text-orange-300">{summary.peak}</div>
            </div>
            <div className="bg-[#16110c] border border-[#362a1d] rounded p-2">
              <div className="text-[10px] text-[#9b896f]">Crits</div>
              <div className="font-mono-num text-base font-bold text-rose-300">
                {summary.crits}/{hits.length}
              </div>
            </div>
            <div className="bg-[#16110c] border border-[#362a1d] rounded p-2">
              <div className="text-[10px] text-[#9b896f]">Sub Follow-Ups</div>
              <div className="font-mono-num text-base font-bold text-sky-300">
                {summary.followUps} (+{summary.followUpDmg})
              </div>
            </div>
          </div>

          {/* Attack & Skill Buttons */}
          <div className="bg-[#17120d] border border-[#3a2d20] rounded p-3 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[#e8d7ba] flex items-center gap-1.5">
                <Swords className="w-3.5 h-3.5 text-amber-400" />
                Strike the Training Dummy (DEF {dummyDef})
              </span>
              <button
                type="button"
                onClick={() => setHits([])}
                className="flex items-center gap-1 px-2 py-0.5 rounded bg-[#231b14] hover:bg-[#31261b] border border-[#443424] text-[10px] text-[#c7b598] cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" /> Reset Log
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
              <button
                type="button"
                onClick={() => runStrike()}
                className="px-3 py-2 rounded bg-[#c88d32] hover:bg-[#dba142] text-[#140f0a] font-bold text-xs cursor-pointer text-left"
              >
                <div>Basic Attack</div>
                <div className="text-[10px] font-mono-num opacity-80">
                  {derived.weaponType === 'staff' || derived.weaponType === 'grimoire'
                    ? `MAG ${derived.mag}`
                    : `ATK ${derived.atk}`}
                </div>
              </button>

              {offensiveSkills.map((sk) => {
                const rank = Math.max(1, getSkillLevel(player, sk.id));
                const eff = getEffectiveSkill(sk, rank, player);
                return (
                  <button
                    key={sk.id}
                    type="button"
                    onClick={() => runStrike(sk)}
                    className="px-2.5 py-2 rounded bg-[#221a12] hover:bg-[#2f2318] border border-[#4c3a27] text-left cursor-pointer"
                  >
                    <div className="text-xs font-bold text-[#f3e4c9] truncate">{sk.name}</div>
                    <div className="text-[10px] font-mono-num text-amber-300">
                      Lv.{rank} · {Math.round((eff.damageMult || 1) * 100)}% {sk.damageType === 'magic' ? 'MAG' : 'PHYS'}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Strike Log */}
          <div
            key={shakeTick > 0 ? 'log_active' : 'log_empty'}
            className="bg-[#120e0a] border border-[#32261b] rounded p-2.5 h-44 overflow-y-auto space-y-1.5"
          >
            {hits.length === 0 ? (
              <div className="h-full flex items-center justify-center text-xs text-[#8f7d63]">
                Click Basic Attack or an Active Skill above to test live damage &amp; Sub-Weapon Follow-Ups.
              </div>
            ) : (
              hits.map((h, i) => (
                <div
                  key={`${i}_${h.totalDmg}_${h.actionLabel}`}
                  className="flex flex-wrap items-center justify-between gap-1 text-xs bg-[#19130e] border border-[#2d2318] rounded px-2.5 py-1.5"
                >
                  <div className="flex items-center gap-1.5">
                    <span className="font-semibold text-[#f2e4ca]">{h.actionLabel}</span>
                    {h.isCrit && (
                      <span className="px-1.5 py-0.2 rounded bg-rose-950/80 border border-rose-600/60 text-[10px] font-bold text-rose-200">
                        CRIT
                      </span>
                    )}
                    {h.followUpTriggered && (
                      <span className="px-1.5 py-0.2 rounded bg-sky-950/80 border border-sky-600/60 text-[10px] font-bold text-sky-200">
                        +SUB {h.followUpDmg} ({h.followUpNote})
                      </span>
                    )}
                  </div>
                  <span className="font-mono-num font-bold text-amber-300">
                    {h.totalDmg} Total DMG
                  </span>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Right: Exact Stat Formula Preview */}
        <div className="lg:col-span-5 bg-[#17120d] border border-[#3a2d20] rounded p-3 space-y-2.5">
          <div className="text-xs font-bold text-[#f3e4c9] flex items-center gap-1.5 border-b border-[#2e2318] pb-1.5">
            <Sparkles className="w-3.5 h-3.5 text-amber-400" />
            Live Stat &amp; Formula Breakdown ({job.name})
          </div>

          <div className="space-y-1.5 text-[11px]">
            <div className="flex justify-between">
              <span className="text-[#a99679]">Physical ATK (+2 / 1 STR)</span>
              <span className="font-mono-num font-bold text-[#f6e8cf]">
                {derived.atk} <span className="text-[#8e7c63]">(STR {derived.str})</span>
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#a99679]">Magic Power (+3 / 1 INT)</span>
              <span className="font-mono-num font-bold text-sky-300">
                {derived.mag} <span className="text-[#8e7c63]">(INT {derived.int})</span>
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#a99679]">Defense (+1 / 2 VIT)</span>
              <span className="font-mono-num font-bold text-emerald-300">
                {derived.def} <span className="text-[#8e7c63]">(VIT {derived.vit})</span>
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#a99679]">Turn Speed (Base {job.baseSpeed} + 1 / 2 AGI)</span>
              <span className="font-mono-num font-bold text-cyan-300">
                {derived.speed} <span className="text-[#8e7c63]">(AGI {derived.agi})</span>
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#a99679]">Crit Rate / Crit DMG</span>
              <span className="font-mono-num font-bold text-rose-300">
                {derived.critChance}% / {derived.critDamagePct}%
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#a99679]">Dodge Chance</span>
              <span className="font-mono-num font-bold text-amber-200">{derived.dodgeChance}%</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#a99679]">Survival Caps (Hunger / Thirst)</span>
              <span className="font-mono-num font-bold text-[#e6d5b8]">
                {derived.maxHunger} / {derived.maxThirst}
              </span>
            </div>
          </div>

          {/* Sub-Weapon Inspection Card */}
          <div className="bg-[#120e0a] border border-[#32261a] rounded p-2.5 space-y-1">
            <div className="text-[11px] font-bold text-amber-200 flex items-center gap-1.5">
              <Shield className="w-3.5 h-3.5 text-sky-400" />
              Equipped Sub-Weapon
            </div>
            {derived.subWeaponName ? (
              <div className="text-[11px] space-y-0.5">
                <div className="font-semibold text-[#f4e5c8]">{derived.subWeaponName}</div>
                <div className="font-mono-num text-[#b8a384] flex flex-wrap gap-x-3">
                  <span className="text-sky-300">Block Rate: {derived.subWeaponGuardRate}% (-45% DMG)</span>
                  <span className="text-amber-300">
                    Follow-Up: {derived.subWeaponFollowUpChance}% ({Math.round(derived.subWeaponFollowUpMult * 100)}%)
                  </span>
                </div>
                {derived.subWeaponSpecial && (
                  <div className="text-[10px] text-emerald-300 flex items-center gap-1">
                    <Crosshair className="w-3 h-3" />
                    Special Proc: {derived.subWeaponSpecial.replace(/_/g, ' ').toUpperCase()}
                  </div>
                )}
              </div>
            ) : (
              <div className="text-[11px] text-[#8d7c63]">
                No Sub-Weapon equipped. Visit Merchant Garen to equip a job-specific off-hand!
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
