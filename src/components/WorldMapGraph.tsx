import React, { useEffect, useMemo, useRef, useState } from 'react';
import { PlayerState, Quest, RegionId, RegionState, WorldState } from '../types/game';
import { audio } from '../engine/audio';
import { isOreNodeKind } from '../data/balanceConfig';
import {
  Compass,
  Crosshair,
  Crown,
  Flag,
  Lock,
  MapPin,
  Navigation,
  Pickaxe,
  ScrollText,
  Shield,
  Sprout,
} from 'lucide-react';

interface WorldMapGraphProps {
  player: PlayerState;
  world: WorldState;
  onFastTravel?: (regionId: RegionId) => void;
}

interface NodeCoord {
  x: number;
  y: number;
}

type MapFilterMode = 'all' | 'fields' | 'dungeons' | 'quests';

const TIER_COLUMNS: { x: number; title: string; subtitle: string }[] = [
  { x: 115, title: 'SANCTUARY', subtitle: 'Safe Hub' },
  { x: 325, title: 'FRONTIER I', subtitle: 'Lv. 1–7' },
  { x: 545, title: 'FRONTIER II', subtitle: 'Lv. 5–15' },
  { x: 765, title: 'MID-WILDS', subtitle: 'Lv. 11–24' },
  { x: 985, title: 'HIGHLANDS', subtitle: 'Lv. 18–30' },
  { x: 1205, title: 'DEEP REALMS', subtitle: 'Lv. 26–38' },
  { x: 1425, title: 'CITADEL FRONT', subtitle: 'Lv. 34–46' },
  { x: 1645, title: 'ENDGAME', subtitle: 'Lv. 40–50' },
];

const COL_W = 220;
const CANVAS_W = 1770;
const CANVAS_H = 610;
const NODE_W = 152;
const NODE_H = 54;

// Cleanly spaced progression tree coordinates (Left = Safe Hub -> Right = Lv. 50 Endgame)
const NODE_LAYOUT: Record<RegionId, NodeCoord> = {
  // Col 0: Hub
  desa_awal: { x: 115, y: 315 },

  // Col 1: Frontier I
  padang_rumput: { x: 325, y: 215 },
  hutan_kegelapan: { x: 325, y: 415 },

  // Col 2: Frontier II & Early Dungeons
  pantai_karang: { x: 545, y: 105 },
  lembah_kabut: { x: 545, y: 210 },
  ngarai_merah: { x: 545, y: 315 },
  rawa_terkutuk: { x: 545, y: 420 },
  reruntuhan_kuno: { x: 545, y: 525 },

  // Col 3: Mid-Wilds & Dungeons
  sarang_goblin: { x: 765, y: 105 },
  dataran_salju: { x: 765, y: 210 },
  gurun_emas: { x: 765, y: 315 },
  hutan_zamrud: { x: 765, y: 420 },
  gua_vulkanik: { x: 765, y: 525 },

  // Col 4: Highlands
  pegunungan_badai: { x: 985, y: 150 },
  danau_kristal: { x: 985, y: 265 },
  lembah_abu: { x: 985, y: 380 },
  hutan_darah: { x: 985, y: 495 },

  // Col 5: Deep Realms & Dungeons
  gua_kristal: { x: 1205, y: 150 },
  benteng_tenggelam: { x: 1205, y: 265 },
  kawah_titan: { x: 1205, y: 380 },
  puncak_naga: { x: 1205, y: 495 },

  // Col 6: Citadel Front
  lembah_bayangan: { x: 1425, y: 205 },
  dataran_bintang: { x: 1425, y: 330 },
  menara_naga: { x: 1425, y: 465 },

  // Col 7: Endgame
  gerbang_kehampaan: { x: 1645, y: 255 },
  labirin_abadi: { x: 1645, y: 410 },
};

function isRegionVisited(region: RegionState): boolean {
  if (region.id === 'desa_awal') return true;
  for (let y = 0; y < region.explored.length; y++) {
    const row = region.explored[y];
    for (let x = 0; x < row.length; x++) {
      if (row[x]) return true;
    }
  }
  return false;
}

function resolveQuestRegion(quest: Quest, world: WorldState): RegionId {
  if (quest.completed && !quest.claimed) return 'desa_awal';
  const regions = Object.values(world.regions);
  if (quest.regionHint) {
    if (world.regions[quest.regionHint as RegionId]) {
      return quest.regionHint as RegionId;
    }
    const hintLower = quest.regionHint.toLowerCase();
    const byHint = regions.find(
      (r) =>
        r.name.toLowerCase().includes(hintLower) ||
        hintLower.includes(r.name.split('·')[0].trim().toLowerCase())
    );
    if (byHint) return byHint.id;
  }
  if (quest.type === 'hunt') {
    const exact = regions.find(
      (r) =>
        r.monsters.some((m) => m.templateId === quest.targetId) ||
        r.bossTemplateId === quest.targetId
    );
    if (exact) return exact.id;
  }
  if (quest.type === 'gather') {
    const resMatch = regions.find((r) => r.resources.some((res) => res.itemId === quest.targetId));
    if (resMatch) return resMatch.id;
  }
  const text = `${quest.title} ${quest.description}`.toLowerCase();
  const byName = regions.find((r) => text.includes(r.name.split('·')[0].trim().toLowerCase()));
  return byName ? byName.id : 'padang_rumput';
}

function buildCurvePath(p1: NodeCoord, p2: NodeCoord): string {
  const halfW = NODE_W / 2 + 4;
  const halfH = NODE_H / 2 + 4;

  // Same column vertical link -> gentle right-side arc
  if (Math.abs(p1.x - p2.x) < 10) {
    const goingDown = p2.y > p1.y;
    const x1 = p1.x + halfW - 12;
    const y1 = p1.y + (goingDown ? halfH - 10 : -(halfH - 10));
    const x2 = p2.x + halfW - 12;
    const y2 = p2.y + (goingDown ? -(halfH - 10) : halfH - 10);
    const bulgeX = Math.max(x1, x2) + 34;
    return `M ${x1} ${y1} C ${bulgeX} ${y1}, ${bulgeX} ${y2}, ${x2} ${y2}`;
  }

  // Forward left-to-right horizontal Bezier
  const x1 = p1.x + halfW;
  const y1 = p1.y;
  const x2 = p2.x - halfW;
  const y2 = p2.y;
  const midX = (x1 + x2) / 2;
  return `M ${x1} ${y1} C ${midX} ${y1}, ${midX} ${y2}, ${x2} ${y2}`;
}

export const WorldMapGraph: React.FC<WorldMapGraphProps> = ({
  player,
  world,
  onFastTravel,
}) => {
  const [selectedRegionId, setSelectedRegionId] = useState<RegionId>(player.regionId);
  const [hoveredRegionId, setHoveredRegionId] = useState<RegionId | null>(null);
  const [filterMode, setFilterMode] = useState<MapFilterMode>('all');
  const scrollRef = useRef<HTMLDivElement | null>(null);

  const allRegions = useMemo(() => Object.values(world.regions), [world.regions]);

  const visitedSet = useMemo(() => {
    const set = new Set<RegionId>();
    allRegions.forEach((r) => {
      if (isRegionVisited(r)) set.add(r.id);
    });
    set.add(player.regionId);
    return set;
  }, [allRegions, player.regionId]);

  const edges = useMemo(() => {
    const seen = new Set<string>();
    const list: { from: RegionId; to: RegionId; isDungeonLink: boolean }[] = [];
    allRegions.forEach((r) => {
      const fromPos = NODE_LAYOUT[r.id];
      if (!fromPos) return;
      r.portals.forEach((p) => {
        if (!p.targetRegion || p.targetRegion === r.id) return;
        const toPos = NODE_LAYOUT[p.targetRegion];
        if (!toPos) return;
        const key = [r.id, p.targetRegion].sort().join('__');
        if (seen.has(key)) return;
        seen.add(key);
        const target = world.regions[p.targetRegion];
        const forward =
          fromPos.x < toPos.x || (fromPos.x === toPos.x && fromPos.y <= toPos.y);
        list.push({
          from: forward ? r.id : p.targetRegion,
          to: forward ? p.targetRegion : r.id,
          isDungeonLink: !!(r.dungeonMaxFloors || target?.dungeonMaxFloors),
        });
      });
    });
    return list;
  }, [allRegions, world.regions]);

  const questMappings = useMemo(() => {
    const activeQuests = player.quests.filter((q) => !q.claimed);
    const byRegion: Partial<Record<RegionId, Quest[]>> = {};
    const list = activeQuests.map((q) => {
      const targetRegionId = resolveQuestRegion(q, world);
      if (!byRegion[targetRegionId]) byRegion[targetRegionId] = [];
      byRegion[targetRegionId]!.push(q);
      return { quest: q, targetRegionId };
    });
    return { list, byRegion };
  }, [player.quests, world]);

  const scrollToRegion = (regId: RegionId) => {
    const el = scrollRef.current;
    const coord = NODE_LAYOUT[regId];
    if (!el || !coord) return;
    const targetScrollLeft = Math.max(0, coord.x - el.clientWidth / 2);
    el.scrollTo({ left: targetScrollLeft, behavior: 'smooth' });
  };

  useEffect(() => {
    const el = scrollRef.current;
    const coord = NODE_LAYOUT[player.regionId];
    if (el && coord) {
      el.scrollLeft = Math.max(0, coord.x - el.clientWidth / 2);
    }
  }, [player.regionId]);

  const selectedRegion = world.regions[selectedRegionId] || world.regions[player.regionId];
  const selectedVisited = visitedSet.has(selectedRegion.id);
  const selectedQuests = questMappings.byRegion[selectedRegion.id] || [];
  const focusId = hoveredRegionId || selectedRegionId;

  const connectedRegions = useMemo(() => {
    const ids = new Set<RegionId>();
    selectedRegion.portals.forEach((p) => {
      if (p.targetRegion && p.targetRegion !== selectedRegion.id) ids.add(p.targetRegion);
    });
    return Array.from(ids)
      .map((id) => world.regions[id])
      .filter((r): r is RegionState => !!r);
  }, [selectedRegion, world.regions]);

  const selectedResourcesSummary = useMemo(() => {
    let ores = 0;
    let bushes = 0;
    selectedRegion.resources.forEach((res) => {
      if (res.nodeCategory === 'ore' || isOreNodeKind(res.kind)) ores += 1;
      else bushes += 1;
    });
    return { ores, bushes };
  }, [selectedRegion.resources]);

  const matchesFilter = (reg: RegionState): boolean => {
    if (filterMode === 'all') return true;
    if (filterMode === 'dungeons') return !!reg.dungeonMaxFloors;
    if (filterMode === 'fields') return !reg.dungeonMaxFloors;
    return (questMappings.byRegion[reg.id]?.length || 0) > 0;
  };

  return (
    <div className="space-y-2.5">
      {/* Top Toolbar: Filter Tabs + Legend + Center-On-Me + Active Quest Routes */}
      <div className="bg-[#18130e] border border-[#3e3021] rounded p-2.5 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1">
            {(
              [
                ['all', `All (${allRegions.length})`],
                ['fields', 'Town & Fields'],
                ['dungeons', 'Dungeons'],
                ['quests', `Quest Targets (${Object.keys(questMappings.byRegion).length})`],
              ] as [MapFilterMode, string][]
            ).map(([mode, label]) => (
              <button
                key={mode}
                type="button"
                onClick={() => {
                  audio.uiClick();
                  setFilterMode(mode);
                }}
                className={`px-2.5 py-1 text-[11px] font-semibold rounded border cursor-pointer transition-colors ${
                  filterMode === mode
                    ? 'bg-[#c88d32] border-[#e6b35a] text-[#140f0a]'
                    : 'bg-[#1f1812] border-[#382b1e] text-[#c7b69a] hover:bg-[#2a2016]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-3 text-[10px] text-[#b4a185]">
            <span className="flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-amber-400 inline-block" /> You
            </span>
            <span className="flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-emerald-400 inline-block" /> Quest
            </span>
            <span className="flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-purple-400 inline-block" /> Dungeon
            </span>
            <span className="flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-[#4a3e31] inline-block" /> Undiscovered
            </span>
            <button
              type="button"
              onClick={() => {
                audio.uiClick();
                setSelectedRegionId(player.regionId);
                scrollToRegion(player.regionId);
              }}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#241b12] hover:bg-[#312518] border border-[#54402b] text-amber-300 font-semibold cursor-pointer"
            >
              <Crosshair className="w-3 h-3" /> Center on Me
            </button>
          </div>
        </div>

        {/* Active Quest Jump Chips */}
        {questMappings.list.length > 0 && (
          <div className="pt-1.5 border-t border-[#2b2117] flex flex-wrap items-center gap-1.5">
            <span className="text-[10px] font-bold text-amber-200 flex items-center gap-1 mr-1">
              <ScrollText className="w-3 h-3 text-amber-400" />
              Active Routes:
            </span>
            {questMappings.list.map(({ quest, targetRegionId }) => {
              const targetReg = world.regions[targetRegionId];
              return (
                <button
                  key={quest.id}
                  type="button"
                  onClick={() => {
                    audio.uiClick();
                    setSelectedRegionId(targetRegionId);
                    scrollToRegion(targetRegionId);
                  }}
                  className={`flex items-center gap-1.5 px-2 py-0.5 rounded border text-[10px] font-semibold cursor-pointer transition-colors ${
                    quest.completed
                      ? 'bg-emerald-950/70 border-emerald-500/70 text-emerald-200 hover:bg-emerald-900/70'
                      : 'bg-[#221911] border-amber-700/60 text-[#f5e5c8] hover:border-amber-400'
                  }`}
                >
                  <Flag className="w-2.5 h-2.5 text-emerald-400 shrink-0" />
                  <span className="truncate max-w-[140px]">{quest.title}</span>
                  <span className="text-amber-400">→</span>
                  <span className="text-sky-300">
                    {targetReg?.name.split('·')[0].trim() || targetRegionId}
                  </span>
                  <span className="font-mono-num opacity-80">
                    ({quest.progress}/{quest.required})
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Scrollable Curved Skill-Tree World Atlas */}
      <div
        ref={scrollRef}
        className="bg-[#0e0b08] border border-[#3c2f20] rounded overflow-x-auto overflow-y-hidden relative"
      >
        <div
          className="relative"
          style={{ width: `${CANVAS_W}px`, height: `${CANVAS_H}px` }}
        >
          {/* Tier Band Columns & Header Strip */}
          {TIER_COLUMNS.map((col, idx) => (
            <div
              key={col.title}
              style={{
                left: `${idx * COL_W}px`,
                width: `${COL_W}px`,
                height: `${CANVAS_H}px`,
              }}
              className={`absolute top-0 border-r border-[#241c14] pointer-events-none ${
                idx % 2 === 0 ? 'bg-[#120e0a]/60' : 'bg-[#0c0907]/40'
              }`}
            >
              <div className="px-3 py-2 border-b border-[#251d15] bg-[#16110c]/85 text-center">
                <div className="text-[10px] font-display font-bold tracking-widest text-[#d4a24c]">
                  {col.title}
                </div>
                <div className="text-[10px] font-mono-num text-[#8f7d64]">{col.subtitle}</div>
              </div>
            </div>
          ))}

          {/* Curved Bezier Directed Connections */}
          <svg
            width={CANVAS_W}
            height={CANVAS_H}
            className="absolute inset-0 pointer-events-none"
          >
            <defs>
              <marker id="wm-arrow-normal" markerWidth="7" markerHeight="7" refX="6" refY="3.5" orient="auto">
                <path d="M0,1 L6,3.5 L0,6 Z" fill="#6e5a42" />
              </marker>
              <marker id="wm-arrow-visited" markerWidth="7" markerHeight="7" refX="6" refY="3.5" orient="auto">
                <path d="M0,1 L6,3.5 L0,6 Z" fill="#d49b3d" />
              </marker>
              <marker id="wm-arrow-focus" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto">
                <path d="M0,1 L7,4 L0,7 Z" fill="#fbbf24" />
              </marker>
              <marker id="wm-arrow-dungeon" markerWidth="7" markerHeight="7" refX="6" refY="3.5" orient="auto">
                <path d="M0,1 L6,3.5 L0,6 Z" fill="#c084fc" />
              </marker>
            </defs>

            {edges.map((e) => {
              const p1 = NODE_LAYOUT[e.from];
              const p2 = NODE_LAYOUT[e.to];
              const bothVisited = visitedSet.has(e.from) && visitedSet.has(e.to);
              const touchesFocus = e.from === focusId || e.to === focusId;

              const stroke = touchesFocus
                ? '#fbbf24'
                : e.isDungeonLink
                  ? '#9333ea'
                  : bothVisited
                    ? '#c68e38'
                    : '#4b3d2d';

              const marker = touchesFocus
                ? 'url(#wm-arrow-focus)'
                : e.isDungeonLink
                  ? 'url(#wm-arrow-dungeon)'
                  : bothVisited
                    ? 'url(#wm-arrow-visited)'
                    : 'url(#wm-arrow-normal)';

              return (
                <path
                  key={`${e.from}_${e.to}`}
                  d={buildCurvePath(p1, p2)}
                  fill="none"
                  stroke={stroke}
                  strokeWidth={touchesFocus ? 2.8 : bothVisited ? 2 : 1.4}
                  strokeDasharray={bothVisited || touchesFocus ? undefined : '5 4'}
                  markerEnd={marker}
                  opacity={touchesFocus ? 1 : bothVisited ? 0.85 : 0.45}
                />
              );
            })}
          </svg>

          {/* Interactive Region Node Cards */}
          {allRegions.map((reg) => {
            const pos = NODE_LAYOUT[reg.id];
            if (!pos) return null;
            const isHere = player.regionId === reg.id;
            const isVisited = visitedSet.has(reg.id);
            const isSelected = selectedRegionId === reg.id;
            const isDungeon = !!reg.dungeonMaxFloors;
            const regQuests = questMappings.byRegion[reg.id] || [];
            const isTooHigh =
              !reg.isSafeZone && (player.mainLevel || player.baseLevel) + 3 < reg.minLevel;
            const filterMatch = matchesFilter(reg);

            const borderStyle = isHere
              ? 'border-amber-400 bg-[#2b1f12] shadow-[0_0_16px_rgba(251,191,36,0.45)]'
              : isSelected
                ? 'border-sky-400 bg-[#1a222d] shadow-[0_0_12px_rgba(56,189,248,0.35)]'
                : isDungeon
                  ? isVisited
                    ? 'border-purple-500/80 bg-[#21142a]'
                    : 'border-purple-900/60 bg-[#16101b]/90'
                  : isVisited
                    ? 'border-[#6f5536] bg-[#1c1610]'
                    : 'border-[#33291e] bg-[#14100d]/90';

            const shortName = reg.name.split('·')[0].trim();

            return (
              <button
                key={reg.id}
                type="button"
                onClick={() => {
                  audio.uiClick();
                  setSelectedRegionId(reg.id);
                }}
                onMouseEnter={() => setHoveredRegionId(reg.id)}
                onMouseLeave={() => setHoveredRegionId(null)}
                style={{
                  left: `${pos.x}px`,
                  top: `${pos.y}px`,
                  width: `${NODE_W}px`,
                  height: `${NODE_H}px`,
                  transform: 'translate(-50%, -50%)',
                }}
                className={`absolute px-2.5 py-1.5 rounded border text-left transition-all hover:scale-[1.03] cursor-pointer flex flex-col justify-between ${borderStyle} ${
                  !filterMatch ? 'opacity-25' : !isVisited && !isSelected && !isHere ? 'opacity-75' : 'opacity-100'
                }`}
              >
                {isHere && (
                  <span className="absolute -top-2.5 -left-1.5 px-1.5 py-0.5 rounded-sm bg-amber-400 text-[#120d08] text-[9px] font-extrabold flex items-center gap-0.5 shadow">
                    <MapPin className="w-2.5 h-2.5" /> YOU
                  </span>
                )}

                {regQuests.length > 0 && (
                  <span
                    title={regQuests.map((q) => q.title).join(', ')}
                    className="absolute -top-2.5 -right-1.5 px-1.5 py-0.5 rounded-sm bg-emerald-500 text-[#07180d] text-[9px] font-extrabold flex items-center gap-0.5 shadow"
                  >
                    <Flag className="w-2.5 h-2.5" /> Q{regQuests.length}
                  </span>
                )}

                <div className="flex items-center justify-between gap-1">
                  <span className="text-[11px] font-bold text-[#f6e8cf] truncate">
                    {shortName}
                  </span>
                  {!isVisited ? (
                    <Lock className="w-3 h-3 text-[#7c6a52] shrink-0" />
                  ) : isDungeon ? (
                    <Crown className="w-3 h-3 text-purple-300 shrink-0" />
                  ) : reg.isSafeZone ? (
                    <Shield className="w-3 h-3 text-emerald-400 shrink-0" />
                  ) : null}
                </div>

                <div className="flex items-center justify-between text-[10px] font-mono-num">
                  <span className={isTooHigh ? 'text-rose-400 font-bold' : 'text-[#c2ae8f]'}>
                    {reg.isSafeZone ? 'Safe Hub' : `Lv.${reg.minLevel}–${reg.maxLevel}`}
                  </span>
                  <span
                    className={
                      reg.isSafeZone
                        ? 'text-emerald-400 font-semibold'
                        : isDungeon
                          ? 'text-purple-300 font-semibold'
                          : reg.dangerLevel >= 7
                            ? 'text-rose-400'
                            : reg.dangerLevel >= 4
                              ? 'text-orange-300'
                              : 'text-amber-300'
                    }
                  >
                    {reg.isSafeZone
                      ? 'TOWN'
                      : isDungeon
                        ? `${reg.dungeonMaxFloors}F`
                        : `Tier ${reg.dangerLevel}`}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Selected Region Detail & Fast Travel Footer */}
      <div className="bg-[#18130e] border border-[#3e3021] rounded p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-1 min-w-0">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <Compass className="w-4 h-4 text-amber-400 shrink-0" />
            <span className="font-display text-sm font-bold text-[#f7ebd4]">
              {selectedRegion.name}
            </span>
            <span className="font-mono-num text-amber-300 font-semibold">
              · {selectedRegion.dangerLabel}
            </span>
            <span
              className={`font-semibold ${
                selectedVisited ? 'text-emerald-400' : 'text-[#8e7d65]'
              }`}
            >
              · {selectedVisited ? 'Explored' : 'Undiscovered'}
            </span>
          </div>
          <p className="text-xs text-[#b5a387]">{selectedRegion.subtitle}</p>
          <div className="text-[11px] text-[#9b896f] flex flex-wrap items-center gap-x-3 gap-y-1">
            {!selectedRegion.isSafeZone && (
              <span className="inline-flex items-center gap-2 font-mono-num text-[#cdb999]">
                <span className="inline-flex items-center gap-1">
                  <Pickaxe className="w-3 h-3 text-amber-400" />
                  {selectedResourcesSummary.ores} Ore Veins
                </span>
                <span className="inline-flex items-center gap-1">
                  <Sprout className="w-3 h-3 text-emerald-400" />
                  {selectedResourcesSummary.bushes} Herb Bushes
                </span>
              </span>
            )}
            <span className="flex flex-wrap items-center gap-1">
              <span>Paths:</span>
              {connectedRegions.length === 0 ? (
                <span className="text-[#8a7962]">None</span>
              ) : (
                connectedRegions.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => {
                      audio.uiClick();
                      setSelectedRegionId(c.id);
                      scrollToRegion(c.id);
                    }}
                    className="px-1.5 py-0.5 rounded bg-[#231b13] hover:bg-[#312519] border border-[#3e3021] text-[#e8d9be] text-[10px] cursor-pointer"
                  >
                    {c.name.split('·')[0].trim()}
                  </button>
                ))
              )}
            </span>
            {selectedQuests.length > 0 && (
              <span className="text-emerald-300 font-semibold">
                Quests: {selectedQuests.map((q) => q.title).join(' · ')}
              </span>
            )}
          </div>
        </div>

        {onFastTravel && (
          <div className="shrink-0">
            {selectedRegion.id === player.regionId ? (
              <span className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded bg-[#241b13] border border-[#4a3825] text-xs font-semibold text-amber-200">
                <MapPin className="w-3.5 h-3.5" /> Current Location
              </span>
            ) : selectedVisited ? (
              <button
                type="button"
                onClick={() => onFastTravel(selectedRegion.id)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded bg-[#c88d32] hover:bg-[#dba142] text-[#140f0a] font-bold text-xs cursor-pointer"
              >
                <Navigation className="w-3.5 h-3.5" />
                Fast Travel Here
              </button>
            ) : (
              <span className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded bg-[#15110d] border border-[#30261b] text-xs text-[#8f7d64]">
                <Lock className="w-3.5 h-3.5" /> Discover on foot to unlock travel
              </span>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
