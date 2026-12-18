import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BattleEncounter,
  PlayerState,
  SkillDef,
  WorldState,
} from '../types/game';
import { JOBS } from '../data/jobs';
import { ITEM_TEMPLATES } from '../data/items';
import { BattleAction, getDerivedStats, STATUS_LABELS } from '../engine/gameLogic';
import { getSpriteDataUrl } from '../engine/sprites';
import {
  Backpack,
  Flame,
  Footprints,
  Heart,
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
  onSelectEnemy: (enemyId: string) => void;
  onAction: (action: BattleAction) => void;
  onCloseVictory: () => void;
}

export const BattleOverlay: React.FC<BattleOverlayProps> = ({
  battle,
  player,
  world,
  onSelectEnemy,
  onAction,
  onCloseVictory,
}) => {
  const [showItems, setShowItems] = useState(false);
  const logEndRef = useRef<HTMLDivElement | null>(null);

  const region = world.regions[battle.regionId];
  const job = JOBS[player.activeJob];
  const jobProg = player.jobProgress[player.activeJob];
  const derived = getDerivedStats(player);

  const aliveEnemies = battle.enemies.filter((e) => e.hp > 0);
  const selectedEnemy =
    aliveEnemies.find((e) => e.id === battle.selectedEnemyId) || aliveEnemies[0];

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

  // Keyboard shortcuts strictly inside Battle Event: 1-4 skills, Space/Enter basic attack
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (battle.status === 'victory') {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onCloseVictory();
        }
        return;
      }
      if (battle.status !== 'active') return;
      const k = e.key.toLowerCase();
      if (['1', '2', '3', '4'].includes(k)) {
        const idx = Number(k) - 1;
        const sk = job.skills[idx];
        if (sk && jobProg.level >= sk.unlockJobLevel) {
          e.preventDefault();
          onAction({ type: 'skill', skill: sk, targetId: selectedEnemy?.id });
        }
      } else if (k === ' ') {
        e.preventDefault();
        if (selectedEnemy) {
          onAction({ type: 'attack', targetId: selectedEnemy.id });
        }
      } else if (k === 'g') {
        e.preventDefault();
        onAction({ type: 'guard' });
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [battle.status, job.skills, jobProg.level, onAction, onCloseVictory, selectedEnemy]);

  const castSkill = (sk: SkillDef) => {
    setShowItems(false);
    onAction({ type: 'skill', skill: sk, targetId: selectedEnemy?.id });
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-3 sm:p-5 bg-[#0a0806]/92">
      <div className="w-full max-w-5xl max-h-[94vh] flex flex-col bg-[#14100c] border border-[#523f2a] rounded-md shadow-2xl overflow-hidden">
        {/* Top Battle Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 bg-[#1b150f] border-b border-[#3d2f20]">
          <div className="flex items-center gap-2.5">
            <Swords className="w-4 h-4 text-[#e3a849]" />
            <span className="font-display text-base sm:text-lg font-bold text-[#f7ebd4]">
              Event Pertempuran
            </span>
            <span className="text-xs text-[#a99476]">
              · {region.name} ({region.dangerLabel})
            </span>
          </div>
          <div className="flex items-center gap-3 text-xs font-mono-num text-[#d7c4a5]">
            <span>Ronde #{battle.round}</span>
            {derived.gearPenalties.length > 0 && (
              <span className="text-red-400 font-semibold">
                Penalti Perlengkapan Aktif
              </span>
            )}
          </div>
        </div>

        {/* Main Combat Arena */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* LEFT SIDE: Player & Party */}
            <div className="bg-[#18130e] border border-[#3a2d1f] rounded p-3.5 space-y-3">
              <div className="text-[11px] font-bold uppercase tracking-wider text-[#b79f7d]">
                Pihak Anda & Party
              </div>

              {/* Player Card */}
              <div className="p-3 bg-[#1f1812] border border-[#533f28] rounded space-y-2.5">
                <div className="flex items-center gap-3">
                  <div className="w-14 h-14 bg-[#120e0b] border border-[#443423] rounded flex items-center justify-center shrink-0">
                    <img
                      src={getSpriteDataUrl(`job_${player.activeJob}`)}
                      alt={player.name}
                      className="w-12 h-12 pixelated"
                    />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-display text-base font-bold text-[#f7ebd4] truncate">
                        {player.name}
                      </span>
                      <span className="text-xs font-mono-num text-[#e3a849]">
                        Lv.{player.baseLevel} · {job.name} (JLv.{jobProg.level})
                      </span>
                    </div>
                    <div className="text-[11px] text-[#a99476] font-mono-num mt-0.5">
                      ATK {derived.atk} / MAG {derived.mag} / DEF {derived.def} / CRIT {derived.critChance}%
                    </div>
                  </div>
                </div>

                {/* Vitals Bars */}
                <div className="space-y-1.5">
                  <div className="flex items-center gap-2 text-[11px] font-mono-num">
                    <Heart className="w-3.5 h-3.5 text-red-400 shrink-0" />
                    <span className="w-7 text-[#d5c3a8]">HP</span>
                    <div className="flex-1 h-2 bg-[#0e0b09] rounded-sm overflow-hidden">
                      <div
                        className="h-full bg-red-600 transition-all"
                        style={{ width: `${Math.max(0, Math.min(100, (player.hp / player.maxHp) * 100))}%` }}
                      />
                    </div>
                    <span className="w-16 text-right text-[#f4e7ce]">
                      {Math.round(player.hp)}/{player.maxHp}
                    </span>
                  </div>

                  <div className="flex items-center gap-2 text-[11px] font-mono-num">
                    <Sparkles className="w-3.5 h-3.5 text-blue-400 shrink-0" />
                    <span className="w-7 text-[#d5c3a8]">MP</span>
                    <div className="flex-1 h-2 bg-[#0e0b09] rounded-sm overflow-hidden">
                      <div
                        className="h-full bg-blue-500 transition-all"
                        style={{ width: `${Math.max(0, Math.min(100, (player.mp / player.maxMp) * 100))}%` }}
                      />
                    </div>
                    <span className="w-16 text-right text-[#f4e7ce]">
                      {Math.round(player.mp)}/{player.maxMp}
                    </span>
                  </div>

                  <div className="flex items-center gap-2 text-[11px] font-mono-num">
                    <Zap className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    <span className="w-7 text-[#d5c3a8]">STM</span>
                    <div className="flex-1 h-2 bg-[#0e0b09] rounded-sm overflow-hidden">
                      <div
                        className="h-full bg-emerald-500 transition-all"
                        style={{ width: `${Math.max(0, Math.min(100, (player.stamina / player.maxStamina) * 100))}%` }}
                      />
                    </div>
                    <span className="w-16 text-right text-[#f4e7ce]">
                      {Math.round(player.stamina)}/{player.maxStamina}
                    </span>
                  </div>
                </div>

                {/* Active Player Statuses */}
                {player.statuses.length > 0 && (
                  <div className="flex flex-wrap gap-2 pt-1 border-t border-[#322619] text-[11px]">
                    {player.statuses.map((st) => {
                      const info = STATUS_LABELS[st.type];
                      return (
                        <span key={st.type} className="font-semibold" style={{ color: info.color }}>
                          {info.name} ({st.turns}g)
                        </span>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Party Allies */}
              {player.allies.length > 0 && (
                <div className="space-y-1.5">
                  <div className="text-[10px] uppercase tracking-wider text-[#9a866b]">
                    Sekutu Party ({player.allies.length})
                  </div>
                  {player.allies.map((ally) => {
                    const tacticLabel =
                      ally.tactic === 'defensive'
                        ? 'Bertahan'
                        : ally.tactic === 'support'
                          ? 'Bantu'
                          : 'Agresif';
                    return (
                      <div
                        key={ally.id}
                        className="flex items-center gap-2.5 px-2.5 py-2 bg-[#14100c] border border-[#2f2419] rounded"
                      >
                        <img
                          src={getSpriteDataUrl(ally.spriteKey)}
                          alt={ally.name}
                          className="w-8 h-8 pixelated shrink-0"
                        />
                        <div className="flex-1 min-w-0">
                          <div className="flex justify-between text-xs">
                            <span className="font-semibold text-[#e9d8bc] truncate">{ally.name}</span>
                            <span className="text-[10px] text-[#c8a263]">{tacticLabel}</span>
                          </div>
                          <div className="flex items-center gap-2 mt-1">
                            <div className="flex-1 h-1.5 bg-[#0c0907] rounded-sm overflow-hidden">
                              <div
                                className="h-full bg-emerald-500"
                                style={{ width: `${Math.max(0, (ally.hp / ally.maxHp) * 100)}%` }}
                              />
                            </div>
                            <span className="text-[10px] font-mono-num text-[#b8a58a]">
                              {Math.max(0, Math.round(ally.hp))}/{ally.maxHp}
                            </span>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* RIGHT SIDE: Enemies */}
            <div className="bg-[#18130e] border border-[#3a2d1f] rounded p-3.5 space-y-3">
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-bold uppercase tracking-wider text-red-400">
                  Musuh ({aliveEnemies.length} Aktif)
                </span>
                <span className="text-[#9e8a6f]">Klik musuh untuk memilih target</span>
              </div>

              <div className="space-y-2.5">
                {battle.enemies.map((mob) => {
                  const isDead = mob.hp <= 0;
                  const isSelected = selectedEnemy?.id === mob.id && !isDead;
                  const tierLabel =
                    mob.tier === 'boss' ? 'BOSS' : mob.tier === 'elite' ? 'ELITE' : 'NORMAL';
                  const tierColor =
                    mob.tier === 'boss'
                      ? 'text-red-400'
                      : mob.tier === 'elite'
                        ? 'text-amber-300'
                        : 'text-[#a8957a]';
                  const aiLabel =
                    mob.ai === 'caster'
                      ? 'Sihir'
                      : mob.ai === 'ranged'
                        ? 'Jarak Jauh'
                        : mob.ai === 'boss'
                          ? 'Boss Wilayah'
                          : 'Jarak Dekat';

                  return (
                    <button
                      key={mob.id}
                      disabled={isDead}
                      onClick={() => onSelectEnemy(mob.id)}
                      className={`w-full text-left p-3 rounded border transition-colors ${
                        isDead
                          ? 'bg-[#120e0b] border-[#261d15] opacity-45 cursor-default'
                          : isSelected
                            ? 'bg-[#261a14] border-[#e3a849] cursor-pointer'
                            : 'bg-[#1b150f] border-[#382b1e] hover:border-[#6e5538] cursor-pointer'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-14 h-14 bg-[#120e0b] border border-[#3c2d1f] rounded flex items-center justify-center shrink-0">
                          {isDead ? (
                            <Skull className="w-6 h-6 text-[#6e5c48]" />
                          ) : (
                            <img
                              src={getSpriteDataUrl(mob.spriteKey)}
                              alt={mob.name}
                              className="w-12 h-12 pixelated"
                            />
                          )}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-display text-sm sm:text-base font-bold text-[#f7ebd4] truncate">
                              {mob.name}
                            </span>
                            <span className={`text-[10px] font-bold ${tierColor}`}>
                              {tierLabel} · Lv.{mob.level}
                            </span>
                          </div>
                          <div className="text-[11px] text-[#a59174] font-mono-num mt-0.5">
                            {isDead
                              ? 'Tumbang'
                              : `ATK ${mob.ai === 'caster' ? mob.mag : mob.atk} / DEF ${mob.def} · Tipe: ${aiLabel}`}
                          </div>
                          {!isDead && (
                            <div className="flex items-center gap-2 mt-2">
                              <div className="flex-1 h-2 bg-[#0e0b09] rounded-sm overflow-hidden">
                                <div
                                  className={mob.tier === 'boss' ? 'h-full bg-red-500 transition-all' : 'h-full bg-orange-500 transition-all'}
                                  style={{ width: `${Math.max(0, (mob.hp / mob.maxHp) * 100)}%` }}
                                />
                              </div>
                              <span className="text-[11px] font-mono-num text-[#f2e4ca] w-16 text-right">
                                {Math.max(0, Math.round(mob.hp))}/{mob.maxHp}
                              </span>
                            </div>
                          )}
                          {!isDead && mob.statuses.length > 0 && (
                            <div className="flex flex-wrap gap-2 mt-1.5 text-[10px]">
                              {mob.statuses.map((st) => {
                                const info = STATUS_LABELS[st.type];
                                return (
                                  <span key={st.type} className="font-semibold" style={{ color: info.color }}>
                                    {info.name} ({st.turns}g)
                                  </span>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Battle Combat Log */}
          <div className="bg-[#110d0a] border border-[#34271b] rounded p-3 h-32 overflow-y-auto space-y-1 text-xs">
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

          {/* VICTORY PANEL OR ACTION DECK */}
          {battle.status === 'victory' ? (
            <div className="bg-[#1b150e] border border-[#c88d32] rounded p-4 flex flex-col sm:flex-row items-center justify-between gap-4">
              <div className="flex items-start gap-3">
                <Trophy className="w-7 h-7 text-[#f2c15a] shrink-0 mt-0.5" />
                <div>
                  <h3 className="font-display text-lg font-bold text-[#f7ebd4]">
                    Pertempuran Dimenangkan!
                  </h3>
                  <div className="text-xs font-mono-num text-[#d8c4a4] mt-1">
                    +{battle.victorySummary?.exp || 0} Base EXP · +{battle.victorySummary?.jobExp || 0} Job EXP · +{battle.victorySummary?.gold || 0} Gold
                  </div>
                  {battle.victorySummary && battle.victorySummary.drops.length > 0 && (
                    <div className="text-xs text-amber-300 mt-1">
                      Loot diperoleh: {battle.victorySummary.drops.join(', ')}
                    </div>
                  )}
                </div>
              </div>
              <button
                onClick={onCloseVictory}
                className="px-5 py-2.5 bg-[#c88d32] hover:bg-[#dba142] text-[#140f0a] font-bold text-sm rounded cursor-pointer shrink-0"
              >
                Lanjutkan Eksplorasi (Enter)
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              {/* Expandable Combat Items Strip */}
              {showItems && (
                <div className="bg-[#19130e] border border-[#493724] rounded p-3 space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-[#e8d5b5]">
                      Item Tempur (Ramuan, Flask Lempar, Bom Asap)
                    </span>
                    <button
                      onClick={() => setShowItems(false)}
                      className="text-[#a89477] hover:text-[#f4e5cb] cursor-pointer"
                    >
                      Tutup
                    </button>
                  </div>
                  {combatItems.length === 0 ? (
                    <div className="text-xs text-[#9b886d]">
                      Tidak ada ramuan atau bom tempur di ransel.
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
                      {combatItems.map((inst) => {
                        const tpl = ITEM_TEMPLATES[inst.templateId];
                        return (
                          <button
                            key={inst.uid}
                            onClick={() => {
                              setShowItems(false);
                              onAction({
                                type: 'item',
                                templateId: inst.templateId,
                                targetId: selectedEnemy?.id,
                              });
                            }}
                            className="p-2 bg-[#211912] hover:bg-[#2c2117] border border-[#3f3021] rounded text-left cursor-pointer"
                          >
                            <div className="flex justify-between items-center text-xs font-semibold text-[#f3e4c9]">
                              <span className="truncate">{tpl.name}</span>
                              <span className="font-mono-num text-[#c8a263] ml-1">x{inst.quantity}</span>
                            </div>
                            <div className="text-[10px] text-[#9f8b6f] truncate mt-0.5">
                              {tpl.throwable
                                ? `Lempar ${tpl.throwable.damage} DMG`
                                : tpl.utilityAction === 'smoke_bomb'
                                  ? 'Kabur 100% Aman'
                                  : tpl.description}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* Primary Action Buttons */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                <button
                  onClick={() => selectedEnemy && onAction({ type: 'attack', targetId: selectedEnemy.id })}
                  className="flex items-center justify-center gap-2 py-2.5 px-3 bg-[#c88d32] hover:bg-[#dba142] text-[#140f0a] font-bold text-xs sm:text-sm rounded cursor-pointer"
                >
                  <Swords className="w-4 h-4" />
                  <span>Serang Dasar</span>
                </button>
                <button
                  onClick={() => onAction({ type: 'guard' })}
                  className="flex items-center justify-center gap-2 py-2.5 px-3 bg-[#241c14] hover:bg-[#31261b] border border-[#4f3d28] text-[#ecdcc1] font-semibold text-xs sm:text-sm rounded cursor-pointer"
                >
                  <Shield className="w-4 h-4 text-sky-400" />
                  <span>Bertahan (G)</span>
                </button>
                <button
                  onClick={() => setShowItems((v) => !v)}
                  className={`flex items-center justify-center gap-2 py-2.5 px-3 border font-semibold text-xs sm:text-sm rounded cursor-pointer ${
                    showItems
                      ? 'bg-[#35281b] border-[#c88d32] text-[#f7ebd4]'
                      : 'bg-[#241c14] hover:bg-[#31261b] border-[#4f3d28] text-[#ecdcc1]'
                  }`}
                >
                  <Backpack className="w-4 h-4 text-emerald-400" />
                  <span>Item Tempur ({combatItems.length})</span>
                </button>
                <button
                  onClick={() => onAction({ type: 'flee' })}
                  className="flex items-center justify-center gap-2 py-2.5 px-3 bg-[#231814] hover:bg-[#34211b] border border-[#56332a] text-[#f0c7bd] font-semibold text-xs sm:text-sm rounded cursor-pointer"
                >
                  <Footprints className="w-4 h-4 text-orange-400" />
                  <span>Kabur</span>
                </button>
              </div>

              {/* 4 Job Skills Grid (Active ONLY inside Battle Event) */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[11px] text-[#b49d7d]">
                  <span className="font-semibold uppercase tracking-wider flex items-center gap-1.5">
                    <Flame className="w-3.5 h-3.5 text-[#e3a849]" />
                    Skill {job.name} (Tekan 1–4)
                  </span>
                  <span>Target: {selectedEnemy?.name || '-'}</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
                  {job.skills.map((sk, idx) => {
                    const locked = jobProg.level < sk.unlockJobLevel;
                    const cd = player.cooldowns[sk.id] || 0;
                    const notEnoughRes = player.mp < sk.mpCost || player.stamina < sk.staminaCost;
                    const disabled = locked || cd > 0 || notEnoughRes;
                    return (
                      <button
                        key={sk.id}
                        disabled={disabled}
                        onClick={() => castSkill(sk)}
                        className={`p-2.5 rounded border text-left transition-colors ${
                          disabled
                            ? 'bg-[#17120e] border-[#2d2318] opacity-55 cursor-not-allowed'
                            : 'bg-[#201812] hover:bg-[#2c2117] border-[#4f3c26] hover:border-[#d59c3f] cursor-pointer'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-xs font-bold text-[#f6e8cf] truncate">
                            [{idx + 1}] {sk.name}
                          </span>
                          {locked ? (
                            <span className="text-[10px] text-red-400 shrink-0">JLv.{sk.unlockJobLevel}</span>
                          ) : cd > 0 ? (
                            <span className="text-[10px] text-amber-400 font-mono-num shrink-0">CD {cd}</span>
                          ) : (
                            <span className="text-[10px] font-mono-num text-[#b8a384] shrink-0">
                              {sk.mpCost > 0 ? `${sk.mpCost}MP` : ''}
                              {sk.mpCost > 0 && sk.staminaCost > 0 ? '/' : ''}
                              {sk.staminaCost > 0 ? `${sk.staminaCost}ST` : ''}
                            </span>
                          )}
                        </div>
                        <div className="text-[10px] text-[#a79377] mt-1 line-clamp-2">
                          {sk.aoeRadius > 0 ? '[Semua Musuh] ' : ''}
                          {sk.description}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
