import React, { useEffect, useRef, useState } from 'react';
import {
  ActiveModal,
  PlayerState,
  SkillDef,
  WorldState,
} from '../types/game';
import { JOBS } from '../data/jobs';
import { ITEM_TEMPLATES } from '../data/items';
import { countItem, getDerivedStats, STATUS_LABELS } from '../engine/gameLogic';
import { renderMinimap } from '../engine/renderer';
import { getSpriteDataUrl } from '../engine/sprites';
import {
  Backpack,
  BookOpen,
  Compass,
  Flame,
  Hammer,
  Hourglass,
  Map as MapIcon,
  Save,
  ScrollText,
  Settings,
  User,
  Volume2,
  VolumeX,
} from 'lucide-react';

interface HUDProps {
  player: PlayerState;
  world: WorldState;
  muted: boolean;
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
  if (hour >= 5 && hour < 10) return 'Pagi';
  if (hour >= 10 && hour < 16) return 'Siang';
  if (hour >= 16 && hour < 19) return 'Senja';
  return 'Malam';
}

export const HUD: React.FC<HUDProps> = ({
  player,
  world,
  muted,
  targetingSkill,
  targetingThrowableId,
  onToggleMute,
  onSave,
  onOpenModal,
  onSelectSkill,
  onUseQuickSlot,
  onCancelTarget,
  onWaitTurn,
  onRestCampfire,
}) => {
  const [logTab, setLogTab] = useState<'action' | 'world'>('action');
  const minimapRef = useRef<HTMLCanvasElement | null>(null);
  const region = world.regions[player.regionId];
  const job = JOBS[player.activeJob];
  const jobProg = player.jobProgress[player.activeJob];
  const derived = getDerivedStats(player);

  useEffect(() => {
    if (minimapRef.current) {
      renderMinimap(minimapRef.current, region, player);
    }
  }, [region, player, world.turn]);

  const timeStr = `${String(world.hour).padStart(2, '0')}:${String(world.minute).padStart(2, '0')}`;
  const isNearCampfire =
    region.isSafeZone ||
    region.torches.some((t) => t.kind === 'campfire' && Math.hypot(t.x - player.x, t.y - player.y) <= 3);

  return (
    <div className="fixed inset-0 z-10 pointer-events-none flex flex-col justify-between p-2.5 md:p-3">
      {/* TOP BAR */}
      <div className="flex items-start justify-between gap-2">
        {/* Left: Region & Danger + World Clock */}
        <div className="pointer-events-auto flex flex-wrap items-center gap-x-3 gap-y-1 px-3.5 py-2 bg-[#14100c]/92 border border-[#463625] rounded text-xs">
          <span className="font-display font-bold text-sm text-[#f5e7ce] whitespace-nowrap">
            {region.name}
          </span>
          {region.dungeonFloor && region.dungeonMaxFloors && (
            <>
              <span className="text-[#6d5840]" aria-hidden="true">·</span>
              <span className="font-mono-num font-bold text-amber-300 whitespace-nowrap">
                Dungeon Lt.{region.dungeonFloor}/{region.dungeonMaxFloors}
              </span>
            </>
          )}
          <span className="text-[#6d5840]" aria-hidden="true">·</span>
          <span
            className={`font-medium whitespace-nowrap ${
              region.dangerLevel === 0
                ? 'text-emerald-400'
                : region.dangerLevel === 1
                  ? 'text-lime-300'
                  : region.dangerLevel === 2
                    ? 'text-amber-300'
                    : region.dangerLevel === 3
                      ? 'text-orange-400'
                      : 'text-red-400'
            }`}
          >
            {region.dangerLabel}
          </span>
          {!region.isSafeZone && player.baseLevel < region.minLevel && (
            <>
              <span className="text-[#6d5840]" aria-hidden="true">·</span>
              <span className="text-red-400 font-bold whitespace-nowrap">
                Bahaya! Rekomendasi Lv.{region.minLevel}+
              </span>
            </>
          )}
          <span className="text-[#6d5840]" aria-hidden="true">·</span>
          <span className="font-mono-num text-[#d8c8ae] whitespace-nowrap">
            Hari {world.day} · {timeStr} ({getTimeOfDayLabel(world.hour)})
          </span>
        </div>

        {/* Center: Targeting Banner (only when aiming a skill/flask) */}
        {(targetingSkill || targetingThrowableId) && (
          <div className="pointer-events-auto flex items-center gap-3 px-4 py-1.5 bg-[#23190f]/95 border border-[#d4a24c] rounded text-xs text-[#fef3d6]">
            <span>
              Memilih target:{' '}
              <strong>
                {targetingSkill?.name || ITEM_TEMPLATES[targetingThrowableId || '']?.name}
              </strong>{' '}
              — Klik kotak dalam jangkauan
            </span>
            <button
              onClick={onCancelTarget}
              className="px-2 py-0.5 bg-[#3c2d1d] hover:bg-[#4e3b26] rounded text-[#f3e6cf] cursor-pointer"
            >
              Batal (Esc)
            </button>
          </div>
        )}

        {/* Right: Level/Job, Gold & Utility Controls */}
        <div className="pointer-events-auto flex items-center gap-2.5 px-3 py-1.5 bg-[#14100c]/92 border border-[#463625] rounded text-xs">
          <div className="hidden sm:flex items-center gap-2 text-[#e6d7bd] whitespace-nowrap">
            <span className="font-semibold text-[#f7ebd4]">{player.name}</span>
            <span className="text-[#6d5840]">·</span>
            <span className="font-mono-num">Lv.{player.baseLevel}</span>
            <span className="text-[#d4a24c] font-semibold">
              {job.name} (JLv.{jobProg.level})
            </span>
          </div>
          <span className="hidden sm:inline text-[#6d5840]">·</span>
          <span className="font-mono-num font-bold text-[#fbbf24] whitespace-nowrap">
            {player.gold} Gold
          </span>
          <span className="text-[#6d5840]">|</span>
          <button
            onClick={onSave}
            title="Simpan Permainan"
            className="p-1 text-[#cbbba0] hover:text-[#fbbf24] transition-colors cursor-pointer"
          >
            <Save className="w-4 h-4" />
          </button>
          <button
            onClick={() => onOpenModal('worldmap')}
            title="Peta Dunia (M)"
            className="p-1 text-[#cbbba0] hover:text-[#fbbf24] transition-colors cursor-pointer"
          >
            <MapIcon className="w-4 h-4" />
          </button>
          <button
            onClick={onToggleMute}
            title={muted ? 'Nyalakan Suara' : 'Bisukan Suara'}
            className="p-1 text-[#cbbba0] hover:text-[#fbbf24] transition-colors cursor-pointer"
          >
            {muted ? <VolumeX className="w-4 h-4 text-red-400" /> : <Volume2 className="w-4 h-4" />}
          </button>
          <button
            onClick={() => onOpenModal('settings')}
            title="Pengaturan & Keluar Permainan (Esc)"
            className="flex items-center gap-1 pl-1.5 pr-2 py-0.5 rounded bg-[#231b13] hover:bg-[#31251a] border border-[#4c3a27] text-[#e8d9be] hover:text-[#fbbf24] transition-colors cursor-pointer"
          >
            <Settings className="w-3.5 h-3.5" />
            <span className="hidden md:inline font-medium">Pengaturan</span>
          </button>
        </div>
      </div>

      {/* BOTTOM CLUSTER */}
      <div className="flex items-end justify-between gap-2.5">
        {/* Bottom-Left: Vitals & Survival Bars + Party */}
        <div className="pointer-events-auto w-56 sm:w-64 bg-[#14100c]/92 border border-[#463625] rounded p-2.5 space-y-1.5">
          {/* HP / MP / Stamina */}
          <VitalBar label="HP" value={player.hp} max={player.maxHp} color="bg-red-600" textColor="text-red-200" />
          <VitalBar label="MP" value={player.mp} max={player.maxMp} color="bg-blue-600" textColor="text-blue-200" />
          <VitalBar label="STM" value={player.stamina} max={player.maxStamina} color="bg-emerald-600" textColor="text-emerald-200" />

          {/* Hunger & Thirst compact row */}
          <div className="grid grid-cols-2 gap-1.5 pt-0.5">
            <VitalBar
              label="Lapar"
              value={Math.round(player.hunger)}
              max={100}
              color={player.hunger < 25 ? 'bg-orange-500' : 'bg-amber-600'}
              textColor={player.hunger < 25 ? 'text-orange-300' : 'text-amber-200'}
              compact
            />
            <VitalBar
              label="Haus"
              value={Math.round(player.thirst)}
              max={100}
              color={player.thirst < 25 ? 'bg-rose-500' : 'bg-sky-600'}
              textColor={player.thirst < 25 ? 'text-rose-300' : 'text-sky-200'}
              compact
            />
          </div>

          {/* Active Statuses or Warnings */}
          {(player.statuses.length > 0 || derived.isHungry || derived.isThirsty || player.statPoints > 0 || derived.gearPenalties.length > 0) && (
            <div className="pt-1 border-t border-[#2d2319] flex flex-wrap gap-x-2 gap-y-0.5 text-[11px]">
              {derived.isHungry && <span className="text-orange-400 font-semibold">Lapar (-ATK)</span>}
              {derived.isThirsty && <span className="text-sky-400 font-semibold">Haus (-MAG)</span>}
              {derived.gearPenalties.length > 0 && (
                <button
                  onClick={() => onOpenModal('inventory')}
                  title={derived.gearPenalties.join(' | ')}
                  className="text-rose-400 underline cursor-pointer font-semibold"
                >
                  Penalti Gear ({derived.gearPenalties.length})
                </button>
              )}
              {player.statuses.map((st, idx) => {
                const meta = STATUS_LABELS[st.type];
                return (
                  <span key={`${st.type}_${idx}`} style={{ color: meta.color }} className="font-medium font-mono-num">
                    {meta.name}({st.turns})
                  </span>
                );
              })}
              {player.statPoints > 0 && (
                <button
                  onClick={() => onOpenModal('character')}
                  className="text-amber-300 underline cursor-pointer font-semibold"
                >
                  +{player.statPoints} Stat (C)
                </button>
              )}
            </div>
          )}

          {/* Party Allies (Click to manage or cancel party) */}
          {player.allies.length > 0 && (
            <button
              onClick={() => onOpenModal('quests')}
              title="Klik untuk atur taktik atau batalkan anggota Party"
              className="w-full text-left pt-1 border-t border-[#2d2319] space-y-1 hover:bg-[#1d1711] rounded-sm px-1 -mx-1 transition-colors cursor-pointer"
            >
              <div className="flex items-center justify-between text-[10px] text-[#9b886e]">
                <span>Party Aktif</span>
                <span className="text-[#d4a24c]">Atur (Q)</span>
              </div>
              {player.allies.map((al) => (
                <div key={al.id} className="flex items-center justify-between text-[11px] text-[#d5c6ad]">
                  <span className="truncate">{al.name}</span>
                  <span className="font-mono-num text-sky-300">
                    {al.hp}/{al.maxHp} HP
                    {al.turnsRemaining !== undefined ? ` (${al.turnsRemaining}t)` : ''}
                  </span>
                </div>
              ))}
            </button>
          )}
        </div>

        {/* Bottom-Center: Hotbar (Skills 1-4, Quick Items 5-8, Wait/Rest, Panel Drawers) */}
        <div className="pointer-events-auto flex flex-col items-center gap-1.5">
          {/* Quick Panel Menu Row */}
          <div className="flex items-center gap-1 bg-[#14100c]/92 border border-[#463625] rounded px-2 py-1 text-[11px]">
            <PanelBtn icon={<User className="w-3.5 h-3.5" />} label="Karakter" hotkey="C" onClick={() => onOpenModal('character')} />
            <PanelBtn icon={<Backpack className="w-3.5 h-3.5" />} label="Ransel" hotkey="I" onClick={() => onOpenModal('inventory')} />
            <PanelBtn icon={<BookOpen className="w-3.5 h-3.5" />} label="Job" hotkey="K" onClick={() => onOpenModal('jobs')} />
            <PanelBtn icon={<Hammer className="w-3.5 h-3.5" />} label="Racik" hotkey="B" onClick={() => onOpenModal('crafting')} />
            <PanelBtn icon={<ScrollText className="w-3.5 h-3.5" />} label="Misi" hotkey="Q" onClick={() => onOpenModal('quests')} />
            <PanelBtn icon={<Compass className="w-3.5 h-3.5" />} label="Peta" hotkey="M" onClick={() => onOpenModal('worldmap')} />
          </div>

          {/* 1-8 Action Bar + Wait & Campfire */}
          <div className="flex items-center gap-1 bg-[#14100c]/94 border border-[#4c3a27] rounded p-1.5">
            {job.skills.map((sk, idx) => {
              const unlocked = jobProg.level >= sk.unlockJobLevel;
              const cd = player.cooldowns[sk.id] || 0;
              return (
                <button
                  key={sk.id}
                  onClick={() => onSelectSkill(sk)}
                  title={`${sk.name} — Aktif saat Event Pertempuran (tabrak monster untuk memulai battle)`}
                  className={`relative w-12 h-12 rounded border flex flex-col items-center justify-center p-1 transition-colors cursor-pointer ${
                    !unlocked
                      ? 'bg-[#0f0c0a] border-[#282018] opacity-40'
                      : 'bg-[#17120e] border-[#382c1f] opacity-70 hover:opacity-95 hover:border-[#785e3d]'
                  }`}
                >
                  <span className="absolute top-0.5 left-1 text-[9px] font-mono-num text-[#9f8d73]">
                    {idx + 1}
                  </span>
                  <div
                    className="w-2.5 h-2.5 rounded-sm mb-0.5"
                    style={{ backgroundColor: unlocked ? sk.color : '#52525b' }}
                  />
                  <span className="text-[9px] leading-tight text-[#d8c8ae] truncate w-full text-center font-medium">
                    {sk.name.split(' ')[0]}
                  </span>
                  {unlocked ? (
                    <span className="text-[7px] uppercase tracking-tight text-[#b49668]">Battle</span>
                  ) : (
                    <span className="text-[8px] font-mono-num text-[#9c8a70]">
                      JLv.{sk.unlockJobLevel}
                    </span>
                  )}
                  {cd > 0 && (
                    <span className="absolute inset-0 bg-black/70 flex items-center justify-center text-sm font-mono-num font-bold text-amber-300 rounded">
                      {cd}
                    </span>
                  )}
                </button>
              );
            })}

            <div className="w-px h-9 bg-[#3d2f20] mx-0.5" />

            {/* 5-8 Quick Consumables */}
            {player.quickSlots.map((tplId, idx) => {
              const tpl = tplId ? ITEM_TEMPLATES[tplId] : null;
              const qty = tplId ? countItem(player, tplId) : 0;
              return (
                <button
                  key={idx}
                  disabled={!tpl || qty <= 0}
                  onClick={() => tplId && onUseQuickSlot(tplId)}
                  title={tpl ? `${tpl.name} — ${tpl.description}` : 'Slot Kosong (atur di Ransel)'}
                  className={`relative w-12 h-12 rounded border flex flex-col items-center justify-center p-1 transition-colors cursor-pointer ${
                    !tpl || qty <= 0
                      ? 'bg-[#0f0c0a] border-[#282018] opacity-45 cursor-not-allowed'
                      : 'bg-[#1c1611] border-[#4b3b29] hover:border-[#d4a24c] hover:bg-[#281f17]'
                  }`}
                >
                  <span className="absolute top-0.5 left-1 text-[9px] font-mono-num text-[#9f8d73]">
                    {idx + 5}
                  </span>
                  {tpl && (
                    <>
                      <img
                        src={getSpriteDataUrl(tpl.spriteKey)}
                        alt={tpl.name}
                        className="w-6 h-6 pixelated"
                      />
                      <span className="absolute bottom-0.5 right-1 text-[10px] font-mono-num font-bold text-[#f7ebd4]">
                        {qty}
                      </span>
                    </>
                  )}
                </button>
              );
            })}

            <div className="w-px h-9 bg-[#3d2f20] mx-0.5" />

            {/* Wait & Rest Buttons */}
            <button
              onClick={onWaitTurn}
              title="Tunggu 1 Giliran (Spasi)"
              className="h-12 px-2.5 rounded border border-[#4b3b29] bg-[#1c1611] hover:bg-[#2a2118] hover:border-[#d4a24c] flex flex-col items-center justify-center text-[#e2d3ba] cursor-pointer"
            >
              <Hourglass className="w-4 h-4 text-amber-300" />
              <span className="text-[9px] mt-0.5">Tunggu</span>
            </button>
            <button
              onClick={onRestCampfire}
              title={isNearCampfire ? 'Istirahat / Masak di Api Unggun (R)' : 'Harus di Desa atau dekat Api Unggun'}
              className={`h-12 px-2.5 rounded border flex flex-col items-center justify-center cursor-pointer ${
                isNearCampfire
                  ? 'border-amber-600/80 bg-[#2b1d10] hover:bg-[#3a2715] text-amber-200'
                  : 'border-[#33271b] bg-[#14100c] text-[#7a6955]'
              }`}
            >
              <Flame className="w-4 h-4 text-orange-400" />
              <span className="text-[9px] mt-0.5">Api (R)</span>
            </button>
          </div>
        </div>

        {/* Bottom-Right: Minimap + Log / MMO World Feed */}
        <div className="pointer-events-auto hidden md:flex flex-col gap-1.5 w-64">
          {/* Minimap */}
          <div className="bg-[#14100c]/92 border border-[#463625] rounded p-1.5">
            <div className="flex items-center justify-between text-[10px] text-[#b4a288] mb-1 px-0.5">
              <span>Minimap · ({player.x},{player.y})</span>
              <span className="font-mono-num">Giliran {world.turn}</span>
            </div>
            <canvas
              ref={minimapRef}
              width={240}
              height={104}
              className="w-full h-[104px] rounded-sm border border-[#2d2319] pixelated"
            />
          </div>

          {/* Action Log / World Feed */}
          <div className="bg-[#14100c]/92 border border-[#463625] rounded overflow-hidden">
            <div className="flex border-b border-[#30251a] text-[11px]">
              <button
                onClick={() => setLogTab('action')}
                className={`flex-1 py-1 font-semibold cursor-pointer ${
                  logTab === 'action' ? 'bg-[#261e16] text-[#f5e7ce]' : 'text-[#9a8870] hover:text-[#d8c8ae]'
                }`}
              >
                Log Aksi
              </button>
              <button
                onClick={() => setLogTab('world')}
                className={`flex-1 py-1 font-semibold cursor-pointer ${
                  logTab === 'world' ? 'bg-[#261e16] text-[#fbbf24]' : 'text-[#9a8870] hover:text-[#d8c8ae]'
                }`}
              >
                Berita Dunia
              </button>
            </div>
            <div className="h-28 overflow-y-auto p-2 space-y-1 text-[11px] leading-snug">
              {(logTab === 'action' ? world.actionLog : world.worldFeed).slice(0, 14).map((entry) => (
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
  compact?: boolean;
}> = ({ label, value, max, color, textColor, compact }) => {
  const pct = Math.max(0, Math.min(100, (value / Math.max(1, max)) * 100));
  return (
    <div>
      <div className="flex justify-between text-[10px] mb-0.5">
        <span className="text-[#bfb097] font-medium">{label}</span>
        <span className={`font-mono-num font-semibold ${textColor}`}>
          {value}/{max}
        </span>
      </div>
      <div className={`w-full ${compact ? 'h-1.5' : 'h-2'} bg-[#251d15] rounded-sm overflow-hidden`}>
        <div
          className={`h-full ${color} transition-all duration-150`}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
};

const PanelBtn: React.FC<{
  icon: React.ReactNode;
  label: string;
  hotkey: string;
  onClick: () => void;
}> = ({ icon, label, hotkey, onClick }) => (
  <button
    onClick={onClick}
    className="flex items-center gap-1 px-2 py-1 rounded text-[#d8c8ae] hover:bg-[#2a2016] hover:text-[#fbbf24] transition-colors cursor-pointer whitespace-nowrap"
  >
    {icon}
    <span className="hidden sm:inline">{label}</span>
    <span className="font-mono-num text-[10px] text-[#8d7b63]">({hotkey})</span>
  </button>
);
