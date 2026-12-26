import {
  ChestEntity,
  ChestTier,
  MonsterEntity,
  NpcEntity,
  Quest,
  RegionId,
  RegionState,
  ResourceNode,
  TileType,
  TorchProp,
} from '../types/game';
import { MONSTER_TEMPLATES } from './monsters';
import {
  calcBoostedEnemyDef,
  calcBoostedEnemyMaxHp,
  calcMobInnateBaseShield,
  calcScaledEnemyAttack,
  getMobBehavior,
  getResourceMaxChargesByTier,
  isOreNodeKind,
  pickRandomRegionalBush,
  pickRandomRegionalOre,
} from './balanceConfig';

export const MAP_W = 40;
export const MAP_H = 30;
export const TOWN_SPAWN_X = 20;
export const TOWN_SPAWN_Y = 15;

function makeGrid(fill: TileType): TileType[][] {
  return Array.from({ length: MAP_H }, () => Array.from({ length: MAP_W }, () => fill));
}

function makeExplored(initial = false): boolean[][] {
  return Array.from({ length: MAP_H }, () => Array.from({ length: MAP_W }, () => initial));
}

function fillRect(grid: TileType[][], x: number, y: number, w: number, h: number, tile: TileType) {
  for (let yy = y; yy < y + h; yy++) {
    for (let xx = x; xx < x + w; xx++) {
      if (yy >= 0 && yy < MAP_H && xx >= 0 && xx < MAP_W) {
        grid[yy][xx] = tile;
      }
    }
  }
}

function drawBorder(grid: TileType[][], tile: TileType) {
  fillRect(grid, 0, 0, MAP_W, 1, tile);
  fillRect(grid, 0, MAP_H - 1, MAP_W, 1, tile);
  fillRect(grid, 0, 0, 1, MAP_H, tile);
  fillRect(grid, MAP_W - 1, 0, 1, MAP_H, tile);
}

function drawRoom(
  grid: TileType[][],
  x: number,
  y: number,
  w: number,
  h: number,
  wall: TileType,
  floor: TileType,
  doorX: number,
  doorY: number
) {
  fillRect(grid, x, y, w, h, wall);
  fillRect(grid, x + 1, y + 1, w - 2, h - 2, floor);
  if (doorY >= 0 && doorY < MAP_H && doorX >= 0 && doorX < MAP_W) {
    grid[doorY][doorX] = floor;
  }
}

export function isTileWalkable(tile: TileType): boolean {
  return (
    tile === 'grass' ||
    tile === 'dirt' ||
    tile === 'stone_floor' ||
    tile === 'wood_floor' ||
    tile === 'water' ||
    tile === 'swamp_water' ||
    tile === 'bridge' ||
    tile === 'trap_spike' ||
    tile === 'portal'
  );
}

/**
 * Returns true if a tile is a solid physical obstruction (walls, buildings, trees, rocks)
 * that blocks melee attacks, projectiles, and monster line-of-sight.
 * Open liquids (water, swamp_water, lava) do NOT block sight or projectiles.
 */
export function isTileOpaqueWall(tile: TileType): boolean {
  return (
    tile === 'wall_stone' ||
    tile === 'wall_wood' ||
    tile === 'wall_obsidian' ||
    tile === 'tree' ||
    tile === 'tree_dark' ||
    tile === 'rock'
  );
}

/**
 * Populates a non-safe region with randomized per-region Mining Ore Veins
 * (with region-scaled random ore tiers) and wild Herb/Berry/Alchemy Bushes.
 */
export function seedProceduralRegionResources(region: RegionState, forceReset = false): void {
  if (region.isSafeZone) {
    region.proceduralResourcesSeeded = true;
    return;
  }

  region.resources.forEach((r) => {
    if (!r.nodeCategory) {
      r.nodeCategory = isOreNodeKind(r.kind) ? 'ore' : 'bush';
    }
    if (!r.tier) {
      r.tier = Math.max(1, Math.min(5, Math.ceil(region.dangerLevel / 2))) as 1 | 2 | 3 | 4 | 5;
    }
  });

  if (region.proceduralResourcesSeeded && !forceReset) return;
  if (forceReset) {
    region.resources = region.resources.filter((r) => !r.isProcedural);
  }

  const occupied = new Set<string>();
  const mark = (x: number, y: number, pad = 0) => {
    for (let dy = -pad; dy <= pad; dy++) {
      for (let dx = -pad; dx <= pad; dx++) {
        occupied.add(`${x + dx},${y + dy}`);
      }
    }
  };

  region.portals.forEach((p) => mark(p.x, p.y, 2));
  region.npcs.forEach((n) => mark(n.x, n.y, 1));
  region.chests.forEach((c) => mark(c.x, c.y, 1));
  region.torches.forEach((t) => mark(t.x, t.y, 1));
  region.resources.forEach((r) => mark(r.x, r.y, 2));

  const candidates: { x: number; y: number }[] = [];
  for (let y = 3; y < region.height - 3; y++) {
    for (let x = 3; x < region.width - 3; x++) {
      const tile = region.tiles[y]?.[x];
      if (!tile || tile === 'portal' || tile === 'trap_spike' || tile === 'water' || !isTileWalkable(tile)) continue;
      if (occupied.has(`${x},${y}`)) continue;
      candidates.push({ x, y });
    }
  }

  // Fisher-Yates shuffle for genuine per-region / per-floor random placement
  for (let i = candidates.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = candidates[i];
    candidates[i] = candidates[j];
    candidates[j] = tmp;
  }

  const isDungeon = !!region.dungeonMaxFloors;
  const effectiveDanger = isDungeon
    ? Math.max(1, Math.min(10, Math.ceil((region.maxLevel || region.dangerLevel * 5) / 5)))
    : region.dangerLevel;

  const targetOres = isDungeon ? 3 + Math.floor(Math.random() * 3) : 4 + Math.floor(Math.random() * 3);
  const targetBushes = isDungeon ? 2 + Math.floor(Math.random() * 2) : 4 + Math.floor(Math.random() * 3);

  const placedCoords: { x: number; y: number }[] = region.resources.map((r) => ({ x: r.x, y: r.y }));

  const takeSpot = (): { x: number; y: number } | null => {
    for (let i = 0; i < candidates.length; i++) {
      const pt = candidates[i];
      const tooClose = placedCoords.some((p) => Math.abs(p.x - pt.x) + Math.abs(p.y - pt.y) < 4);
      if (tooClose) continue;
      candidates.splice(i, 1);
      placedCoords.push(pt);
      return pt;
    }
    return null;
  };

  let idx = 1;
  for (let i = 0; i < targetOres; i++) {
    const spot = takeSpot();
    if (!spot) break;
    const spec = pickRandomRegionalOre(effectiveDanger, region.biome);
    const maxCharges = getResourceMaxChargesByTier(spec.tier);
    const node: ResourceNode = {
      id: `proc_ore_${region.id}_${region.dungeonFloor || 0}_${idx++}_${Math.random().toString(36).slice(2, 6)}`,
      x: spot.x,
      y: spot.y,
      kind: spec.kind,
      nodeCategory: 'ore',
      tier: spec.tier,
      charges: maxCharges,
      maxCharges,
      name: spec.name,
      itemId: spec.itemId,
      secondaryItemId: spec.secondaryItemId,
      depletedTurns: 0,
      isProcedural: true,
    };
    region.resources.push(node);
  }

  for (let i = 0; i < targetBushes; i++) {
    const spot = takeSpot();
    if (!spot) break;
    const spec = pickRandomRegionalBush(effectiveDanger, region.biome);
    const maxCharges = getResourceMaxChargesByTier(spec.tier);
    const node: ResourceNode = {
      id: `proc_bush_${region.id}_${region.dungeonFloor || 0}_${idx++}_${Math.random().toString(36).slice(2, 6)}`,
      x: spot.x,
      y: spot.y,
      kind: spec.kind,
      nodeCategory: 'bush',
      tier: spec.tier,
      charges: maxCharges,
      maxCharges,
      name: spec.name,
      itemId: spec.itemId,
      secondaryItemId: spec.secondaryItemId,
      depletedTurns: 0,
      isProcedural: true,
    };
    region.resources.push(node);
  }

  region.proceduralResourcesSeeded = true;
}

let mobUid = 1;
export function spawnMonsterInstance(templateId: string, x: number, y: number, overrideLevel?: number): MonsterEntity {
  const tpl = MONSTER_TEMPLATES[templateId];
  const targetLv = overrideLevel ? Math.max(1, Math.min(50, Math.round(overrideLevel))) : tpl.level;
  const lvScale = overrideLevel ? Math.max(0.65, targetLv / Math.max(1, tpl.level)) : 1;
  const hpScale = overrideLevel ? Math.pow(lvScale, 1.12) : 1;
  const scaledMaxHp = calcBoostedEnemyMaxHp(Math.max(18, Math.round(tpl.maxHp * hpScale)), tpl.tier);
  const innateShield = calcMobInnateBaseShield(scaledMaxHp, tpl.tier, targetLv, templateId);
  const behavior = getMobBehavior(templateId, tpl.tier);
  return {
    id: `mob_${templateId}_${mobUid++}_${Math.floor(Math.random() * 999)}`,
    templateId,
    name: tpl.name,
    spriteKey: tpl.spriteKey,
    x,
    y,
    vx: x,
    vy: y,
    level: targetLv,
    tier: tpl.tier,
    ai: tpl.ai,
    hp: scaledMaxHp,
    maxHp: scaledMaxHp,
    shield: innateShield > 0 ? innateShield : undefined,
    maxShield: innateShield > 0 ? innateShield : undefined,
    skillShield: 0,
    maxSkillShield: 0,
    atk: calcScaledEnemyAttack(Math.max(6, Math.round(tpl.atk * lvScale)), targetLv, tpl.tier),
    mag: tpl.mag > 0 ? calcScaledEnemyAttack(Math.max(6, Math.round(tpl.mag * lvScale)), targetLv, tpl.tier) : 0,
    def: calcBoostedEnemyDef(Math.max(1, Math.round(tpl.def * lvScale)), targetLv, tpl.tier),
    agi: Math.max(3, Math.round(tpl.agi * Math.pow(lvScale, 0.7))),
    range: tpl.range,
    isUndead: tpl.isUndead,
    behavior,
    aggroRange: tpl.tier === 'boss' ? 7.5 : tpl.tier === 'elite' ? 6.8 : tpl.range > 1 ? 6.2 : 5.6,
    leashRange: tpl.tier === 'boss' ? 14.0 : tpl.tier === 'elite' ? 12.0 : 999,
    statuses: [],
    alerted: false,
    skillCooldown: 1.5 + Math.random() * 2.5,
    specialSkillCd: 2.0 + Math.random() * 2.6,
    attackCd: 0.35 + Math.random() * 0.45,
    windupTimer: 0,
    shieldRegenAccum: 0,
    dotAccum: 0,
    wanderTimer: 1 + Math.random() * 3,
    wanderDx: 0,
    wanderDy: 0,
    hitFlash: 0,
    homeX: x,
    homeY: y,
  };
}

function makeChest(id: string, x: number, y: number, tier: ChestTier, trapped = false): ChestEntity {
  const difficultyMap: Record<ChestTier, number> = {
    wood: 0,
    bronze: 25,
    silver: 48,
    gold: 68,
    ancient: 86,
  };
  return {
    id,
    x,
    y,
    tier,
    opened: false,
    trapped,
    locked: tier !== 'wood',
    difficulty: difficultyMap[tier],
    lootSeed: Math.floor(Math.random() * 100000),
  };
}

/** Strict invariant: at most 1 Boss and at most 1 Mini-Boss (elite) alive simultaneously on any map. */
export function enforceSingleBossAndMiniBoss(region: RegionState): void {
  let seenBoss = false;
  let seenElite = false;
  region.monsters = region.monsters.filter((m) => {
    if (m.tier === 'boss') {
      if (seenBoss) return false;
      seenBoss = true;
      return true;
    }
    if (m.tier === 'elite') {
      if (seenElite) return false;
      seenElite = true;
      return true;
    }
    return true;
  });
}

function populateRegionMonsters(
  region: RegionState,
  count: number,
  options?: { overrideLevelRange?: [number, number]; excludeElites?: boolean }
) {
  const basePool = options?.excludeElites
    ? region.spawnTable.filter((id) => MONSTER_TEMPLATES[id]?.tier === 'normal')
    : region.spawnTable;
  const fallbackNormalPool = region.spawnTable.filter((id) => MONSTER_TEMPLATES[id]?.tier === 'normal');
  let hasBoss = region.monsters.some((m) => m.tier === 'boss');
  let hasElite = region.monsters.some((m) => m.tier === 'elite');
  let attempts = 0;
  while (region.monsters.length < count && attempts < 500) {
    attempts++;
    const x = 3 + Math.floor(Math.random() * (MAP_W - 6));
    const y = 3 + Math.floor(Math.random() * (MAP_H - 6));
    if (!isTileWalkable(region.tiles[y][x])) continue;
    if (region.tiles[y][x] === 'portal' || region.tiles[y][x] === 'water') continue;
    if (region.portals.some((p) => Math.hypot(p.x - x, p.y - y) < 5)) continue;
    if (region.monsters.some((m) => m.x === x && m.y === y)) continue;
    if (region.chests.some((c) => c.x === x && c.y === y)) continue;
    if (region.torches.some((t) => t.x === x && t.y === y)) continue;
    if (region.npcs.some((n) => Math.hypot(n.x - x, n.y - y) < 4)) continue;
    const filteredPool = basePool.filter((id) => {
      const t = MONSTER_TEMPLATES[id]?.tier;
      if (t === 'boss' && hasBoss) return false;
      if (t === 'elite' && hasElite) return false;
      return true;
    });
    const effectivePool =
      filteredPool.length > 0
        ? filteredPool
        : fallbackNormalPool.length > 0
          ? fallbackNormalPool
          : region.spawnTable;
    const tplId = effectivePool[Math.floor(Math.random() * effectivePool.length)];
    const pickedTier = MONSTER_TEMPLATES[tplId]?.tier;
    if (pickedTier === 'boss' && hasBoss) continue;
    if (pickedTier === 'elite' && hasElite) continue;
    let lvOverride: number | undefined;
    if (options?.overrideLevelRange) {
      const [lo, hi] = options.overrideLevelRange;
      lvOverride = lo + Math.floor(Math.random() * Math.max(1, hi - lo + 1));
    }
    region.monsters.push(spawnMonsterInstance(tplId, x, y, lvOverride));
    if (pickedTier === 'boss') hasBoss = true;
    if (pickedTier === 'elite') hasElite = true;
  }
  enforceSingleBossAndMiniBoss(region);
}

// =========================================================================
// 1. VALDRIS VILLAGE (Safe Capital · 40x30)
// =========================================================================
function buildDesaAwal(): RegionState {
  const tiles = makeGrid('grass');
  drawBorder(tiles, 'wall_stone');

  // Grand central plaza & main avenues
  fillRect(tiles, 15, 11, 10, 8, 'stone_floor');
  fillRect(tiles, 19, 1, 2, MAP_H - 2, 'dirt');
  fillRect(tiles, 1, 14, MAP_W - 2, 2, 'dirt');
  // Ring promenade around town
  fillRect(tiles, 5, 9, 30, 1, 'dirt');
  fillRect(tiles, 5, 20, 30, 1, 'dirt');

  // Four main town halls
  drawRoom(tiles, 4, 2, 11, 7, 'wall_wood', 'wood_floor', 9, 8);    // Warm Dawn Inn (NW)
  drawRoom(tiles, 25, 2, 11, 7, 'wall_stone', 'stone_floor', 30, 8); // Adventurers Guild (NE)
  drawRoom(tiles, 4, 21, 11, 7, 'wall_stone', 'stone_floor', 9, 21); // Blacksmith Forge (SW)
  drawRoom(tiles, 25, 21, 11, 7, 'wall_wood', 'wood_floor', 30, 21); // Apothecary & Market (SE)

  // Dedicated Golden Hearth Tavern Pavilion (west of central plaza) & Armory Stall pad
  fillRect(tiles, 9, 10, 5, 3, 'wood_floor');
  tiles[10][9] = 'wall_wood';
  tiles[10][10] = 'wall_wood';
  tiles[10][11] = 'wall_wood';
  tiles[10][12] = 'wall_wood';
  tiles[10][13] = 'wall_wood';
  // Dedicated Armory Stall & Mercenary Post stone extensions
  fillRect(tiles, 22, 10, 4, 2, 'wood_floor');
  fillRect(tiles, 23, 17, 4, 3, 'stone_floor');

  // Scenic pond, orchard trees & stone courtyard accents (placed cleanly away from all NPC posts!)
  fillRect(tiles, 15, 22, 3, 3, 'water');
  fillRect(tiles, 22, 3, 2, 3, 'water');
  const townTrees: [number, number][] = [
    [2, 11], [2, 18], [16, 4], [17, 6], [23, 23], [24, 25], [37, 11], [37, 18], [36, 4], [36, 25],
  ];
  townTrees.forEach(([x, y]) => { tiles[y][x] = 'tree'; });

  // Portals: East -> Whispering Meadows, South -> Shadowed Woods
  tiles[14][MAP_W - 1] = 'portal';
  tiles[15][MAP_W - 1] = 'portal';
  tiles[MAP_H - 1][19] = 'portal';
  tiles[MAP_H - 1][20] = 'portal';

  const npcs: NpcEntity[] = [
    {
      id: 'npc_inn', name: 'Bram the Innkeeper', title: 'Warm Dawn Inn', role: 'innkeeper',
      spriteKey: 'npc_innkeeper', x: 9, y: 5, level: 5, hp: 100, maxHp: 100, atk: 5, def: 5, range: 1,
      dialogue: ['Welcome to the Warm Dawn Inn! Pull up beside our hearth to cook hearty meals and let Valdris Village naturally restore your vigor at 2.5x speed.'],
    },
    {
      id: 'npc_quest_board', name: 'Valdris Quest Board', title: 'Quest Board', role: 'quest_board',
      spriteKey: 'prop_quest_board', x: 18, y: 12, level: 1, hp: 999, maxHp: 999, atk: 0, def: 99, range: 1,
      dialogue: ['Official Valdris Bounty & Contract Board. Contracts automatically scale with your Level and current journey — finish a quest to generate a fresh tailored order!'],
    },
    {
      id: 'npc_guild', name: 'Commander Eldrin', title: 'Adventurers Guild Master', role: 'guild_master',
      spriteKey: 'npc_guild', x: 30, y: 5, level: 20, hp: 300, maxHp: 300, atk: 30, def: 20, range: 1,
      dialogue: ['Welcome to the Valdris Guild Hall! Speak with me here whenever you wish to switch Jobs or undertake official Tier 2 and Tier 3 Advancement Trials.'],
    },
    {
      id: 'npc_smith', name: 'Master Torin', title: 'Valdris Blacksmith', role: 'blacksmith',
      spriteKey: 'npc_blacksmith', x: 9, y: 24, level: 15, hp: 200, maxHp: 200, atk: 24, def: 18, range: 1,
      dialogue: ['Good steel keeps you alive inside deep dungeons. Bring me Runestone Shards, Aether Crystals, or Celestial Soulstones to Enchant your weapons and armor up to +10!'],
    },
    {
      id: 'npc_merch', name: 'Lady Lyra', title: 'Apothecary & Provisions', role: 'merchant',
      spriteKey: 'npc_merchant', x: 30, y: 24, level: 10, hp: 140, maxHp: 140, atk: 10, def: 10, range: 1,
      dialogue: ['Never venture far without spring water, warm bread, antidotes, and spare lockpicks!'],
    },
    {
      id: 'npc_equip_merch', name: 'Merchant Garen', title: 'Armory & Sub-Weapon Outfitter', role: 'equip_merchant',
      spriteKey: 'npc_merchant', x: 23, y: 12, level: 12, hp: 160, maxHp: 160, atk: 14, def: 12, range: 1,
      dialogue: ['Welcome to the Armory Stall! I stock weapons, armor, and all 30 class-specific Sub-Weapons from Lv. 1 up to Lv. 50.'],
    },
    {
      id: 'npc_storage', name: 'Vault Keeper Bram', title: 'Valdris Warehouse & Storage', role: 'storage',
      spriteKey: 'prop_storage', x: 16, y: 12, level: 10, hp: 200, maxHp: 200, atk: 10, def: 20, range: 1,
      dialogue: ['Store your spare gear, dungeon keys, crafting materials, and travel rations safely in the Valdris Vault — free of charge!'],
    },
    {
      id: 'npc_merc_guild', name: 'Captain Vance', title: 'Mercenary Guildmaster', role: 'mercenary_guild',
      spriteKey: 'npc_merc_guild', x: 24, y: 18, level: 25, hp: 320, maxHp: 320, atk: 34, def: 24, range: 1,
      dialogue: ['Need steel at your back? Our mercenaries scale to your Main Level and can be upgraded right here at the Guild!'],
    },
    {
      id: 'npc_tavern', name: 'Barkeep Rowan', title: 'Golden Hearth Tavern Keeper', role: 'tavern_keeper',
      spriteKey: 'npc_tavern', x: 11, y: 11, level: 12, hp: 150, maxHp: 150, atk: 12, def: 12, range: 1,
      dialogue: ['Pull up a stool, traveler! Hearty roasts, spiced ales, and traveler gossip to keep your Hunger and Thirst topped off.'],
    },
    {
      id: 'adv_alden', name: 'Alden', title: 'Wandering Paladin (Lv. 3)', role: 'adventurer', jobId: 'knight',
      spriteKey: 'job_knight', x: 17, y: 13, level: 3, hp: 120, maxHp: 120, atk: 18, def: 14, range: 1,
      recruitCost: 60, roams: true,
      dialogue: ['I just returned from Whispering Meadows. King Slime and coastal corsairs have been raiding travelers!', 'If you need a shield on the frontline, I can join your party.'],
    },
    {
      id: 'adv_sera', name: 'Sera', title: 'Shadow Ranger (Lv. 4)', role: 'adventurer', jobId: 'ranger',
      spriteKey: 'job_ranger', x: 23, y: 17, level: 4, hp: 98, maxHp: 98, atk: 22, def: 9, range: 4,
      recruitCost: 85, roams: true,
      dialogue: ['Woodland Bandits stashed Silver Chests deep inside the Shadowed Woods, and Redscale Raiders hold Crimson Canyon.', 'My bow can cover you from afar if we travel together.'],
    },
    {
      id: 'adv_mira', name: 'Mira', title: 'Traveling Cleric (Lv. 5)', role: 'adventurer', jobId: 'cleric',
      spriteKey: 'job_cleric', x: 18, y: 17, level: 5, hp: 110, maxHp: 110, atk: 19, def: 12, range: 3,
      recruitCost: 100, roams: true,
      dialogue: ['Dark omens rise from the Ancient Ruins and the faraway Sunken Citadel beneath the Sunscorched Dunes. May dawnlight guide you!'],
    },
  ];

  const torches: TorchProp[] = [
    { x: 19, y: 14, kind: 'campfire' },
    { x: 15, y: 11, kind: 'torch' },
    { x: 24, y: 11, kind: 'torch' },
    { x: 15, y: 18, kind: 'torch' },
    { x: 25, y: 18, kind: 'torch' },
    { x: 9, y: 9, kind: 'torch' },
    { x: 30, y: 9, kind: 'torch' },
    { x: 9, y: 12, kind: 'torch' },
    { x: 13, y: 12, kind: 'torch' },
  ];

  return {
    id: 'desa_awal',
    name: 'Valdris Village',
    subtitle: 'Frontier Capital · Safe Zone',
    dangerLevel: 0,
    minLevel: 1,
    maxLevel: 99,
    dangerLabel: 'Safe Zone (Lv. 1+)',
    isSafeZone: true,
    biome: 'town',
    width: MAP_W,
    height: MAP_H,
    tiles,
    explored: makeExplored(true),
    portals: [
      { id: 'p_desa_meadow1', x: MAP_W - 1, y: 14, label: 'To Whispering Meadows', targetRegion: 'padang_rumput', targetX: 2, targetY: 14 },
      { id: 'p_desa_meadow2', x: MAP_W - 1, y: 15, label: 'To Whispering Meadows', targetRegion: 'padang_rumput', targetX: 2, targetY: 15 },
      { id: 'p_desa_forest1', x: 19, y: MAP_H - 1, label: 'To Shadowed Woods', targetRegion: 'hutan_kegelapan', targetX: 19, targetY: 2 },
      { id: 'p_desa_forest2', x: 20, y: MAP_H - 1, label: 'To Shadowed Woods', targetRegion: 'hutan_kegelapan', targetX: 20, targetY: 2 },
    ],
    chests: [
      makeChest('ch_desa_1', 3, 12, 'wood'),
      makeChest('ch_desa_2', 36, 19, 'wood'),
    ],
    resources: [
      { id: 'res_desa_herb1', x: 13, y: 26, kind: 'herb', name: 'Village Herb Patch', itemId: 'mat_herb', depletedTurns: 0 },
      { id: 'res_desa_herb2', x: 3, y: 18, kind: 'herb', name: 'Meadowsweet Bush', itemId: 'mat_herb', depletedTurns: 0 },
    ],
    torches,
    monsters: [
      {
        id: 'mob_training_dummy',
        templateId: 'training_dummy',
        name: 'Training Dummy',
        spriteKey: 'prop_dummy',
        x: 16,
        y: 18,
        vx: 0,
        vy: 0,
        level: 1,
        tier: 'normal',
        ai: 'melee',
        hp: 99999,
        maxHp: 99999,
        atk: 0,
        mag: 0,
        def: 12,
        agi: 0,
        range: 1,
        behavior: 'passive',
        statuses: [],
        alerted: false,
        skillCooldown: 999,
        hitFlash: 0,
        homeX: 16,
        homeY: 18,
        isTrainingDummy: true,
        dummyTierIndex: 1,
        dummyTotalDmg: 0,
        dummyHitCount: 0,
      },
    ],
    npcs,
    traps: [],
    spawnTable: [],
    maxMonsters: 0,
    respawnTimer: 0,
  };
}

// =========================================================================
// 2. WHISPERING MEADOWS (Tier 1 · Lv. 1-4 · 40x30)
// =========================================================================
function buildPadangRumput(): RegionState {
  const tiles = makeGrid('grass');
  drawBorder(tiles, 'tree');

  // Crossroads connecting West (Town), North (Sunbreak Coast), East (Silver Mist), South (Crimson Canyon)
  fillRect(tiles, 1, 14, MAP_W - 2, 2, 'dirt');
  fillRect(tiles, 19, 1, 2, MAP_H - 2, 'dirt');

  // Winding meadow river with two wooden bridges
  fillRect(tiles, 27, 1, 2, MAP_H - 2, 'water');
  fillRect(tiles, 27, 14, 2, 2, 'bridge');
  fillRect(tiles, 27, 6, 2, 2, 'bridge');
  fillRect(tiles, 27, 23, 2, 2, 'bridge');

  // Abandoned watchtower ruin in NE & ranger camp in SW
  drawRoom(tiles, 31, 3, 7, 6, 'wall_stone', 'stone_floor', 31, 6);
  fillRect(tiles, 6, 20, 6, 5, 'dirt');

  const trees: [number, number][] = [
    [5, 4], [6, 4], [7, 5], [11, 3], [12, 5], [14, 8], [8, 10], [5, 11],
    [4, 23], [5, 25], [12, 24], [14, 21], [16, 26], [23, 5], [24, 9],
    [23, 20], [24, 25], [33, 19], [35, 22], [32, 25], [36, 11],
  ];
  trees.forEach(([x, y]) => { tiles[y][x] = 'tree'; });
  tiles[8][34] = 'rock';
  tiles[9][35] = 'rock';
  tiles[22][10] = 'rock';

  // Portals (all 4 cardinal directions)
  tiles[14][0] = 'portal';
  tiles[15][0] = 'portal';
  tiles[0][19] = 'portal';
  tiles[0][20] = 'portal';
  tiles[14][MAP_W - 1] = 'portal';
  tiles[15][MAP_W - 1] = 'portal';
  tiles[MAP_H - 1][19] = 'portal';
  tiles[MAP_H - 1][20] = 'portal';

  const region: RegionState = {
    id: 'padang_rumput',
    name: 'Whispering Meadows',
    subtitle: 'Sunlit Frontier Plains · River Crossing',
    dangerLevel: 1,
    minLevel: 1,
    maxLevel: 4,
    dangerLabel: 'Tier 1 (Lv. 1–4)',
    isSafeZone: false,
    biome: 'meadow',
    width: MAP_W,
    height: MAP_H,
    tiles,
    explored: makeExplored(false),
    portals: [
      { id: 'p_m_desa1', x: 0, y: 14, label: 'Return to Valdris Village', targetRegion: 'desa_awal', targetX: MAP_W - 3, targetY: 14 },
      { id: 'p_m_desa2', x: 0, y: 15, label: 'Return to Valdris Village', targetRegion: 'desa_awal', targetX: MAP_W - 3, targetY: 15 },
      { id: 'p_m_coast1', x: 19, y: 0, label: 'North to Sunbreak Coast', targetRegion: 'pantai_karang', targetX: 19, targetY: MAP_H - 3 },
      { id: 'p_m_coast2', x: 20, y: 0, label: 'North to Sunbreak Coast', targetRegion: 'pantai_karang', targetX: 20, targetY: MAP_H - 3 },
      { id: 'p_m_mist1', x: MAP_W - 1, y: 14, label: 'East to Silver Mist Valley', targetRegion: 'lembah_kabut', targetX: 2, targetY: 14 },
      { id: 'p_m_mist2', x: MAP_W - 1, y: 15, label: 'East to Silver Mist Valley', targetRegion: 'lembah_kabut', targetX: 2, targetY: 15 },
      { id: 'p_m_canyon1', x: 19, y: MAP_H - 1, label: 'South to Crimson Canyon', targetRegion: 'ngarai_merah', targetX: 19, targetY: 2 },
      { id: 'p_m_canyon2', x: 20, y: MAP_H - 1, label: 'South to Crimson Canyon', targetRegion: 'ngarai_merah', targetX: 20, targetY: 2 },
    ],
    chests: [
      makeChest('ch_meadow_1', 6, 6, 'wood'),
      makeChest('ch_meadow_2', 35, 5, 'bronze'),
      makeChest('ch_meadow_3', 34, 24, 'bronze', true),
      makeChest('ch_meadow_4', 9, 25, 'wood'),
    ],
    resources: [
      { id: 'res_m_herb1', x: 10, y: 6, kind: 'herb', name: 'Wild Green Herb', itemId: 'mat_herb', depletedTurns: 0 },
      { id: 'res_m_herb2', x: 23, y: 18, kind: 'herb', name: 'Sunpetal Herb', itemId: 'mat_herb', depletedTurns: 0 },
      { id: 'res_m_herb3', x: 14, y: 25, kind: 'herb', name: 'Clover Patch', itemId: 'mat_herb', depletedTurns: 0 },
      { id: 'res_m_ore1', x: 33, y: 9, kind: 'ore', name: 'Surface Iron Vein', itemId: 'mat_iron_ore', depletedTurns: 0 },
      { id: 'res_m_wood1', x: 6, y: 18, kind: 'berry', name: 'Fallen Oak Timber', itemId: 'mat_wood_plank', depletedTurns: 0 },
      { id: 'res_m_wood2', x: 31, y: 20, kind: 'berry', name: 'Riverbank Birch', itemId: 'mat_wood_plank', depletedTurns: 0 },
    ],
    torches: [
      { x: 18, y: 13, kind: 'campfire' },
      { x: 9, y: 22, kind: 'campfire' },
    ],
    monsters: [spawnMonsterInstance('slime_king', 34, 22)],
    npcs: [],
    traps: [],
    spawnTable: ['slime_green', 'wild_wolf', 'goblin_scout', 'meadow_boar', 'spore_cap'],
    bossTemplateId: 'slime_king',
    maxMonsters: 19,
    respawnTimer: 0,
  };

  populateRegionMonsters(region, 16);
  return region;
}

// =========================================================================
// 3. SUNBREAK COAST (NEW! Tier 1-2 · Lv. 3-6 · 40x30)
// =========================================================================
function buildPantaiKarang(): RegionState {
  const tiles = makeGrid('grass');
  drawBorder(tiles, 'rock');

  // Northern ocean shoreline & tidal lagoons
  fillRect(tiles, 1, 1, MAP_W - 2, 5, 'water');
  fillRect(tiles, 8, 6, 7, 3, 'water');
  fillRect(tiles, 25, 6, 8, 3, 'water');

  // Wooden coastal piers jutting into the bay
  fillRect(tiles, 11, 3, 2, 7, 'bridge');
  fillRect(tiles, 28, 3, 2, 7, 'bridge');

  // Sandy coastal trails connecting South (Meadows) & East (Frostlands pass)
  fillRect(tiles, 19, 10, 2, MAP_H - 11, 'dirt');
  fillRect(tiles, 10, 14, MAP_W - 11, 2, 'dirt');
  fillRect(tiles, 4, 10, 32, 2, 'dirt');

  // Smuggler Cove stone shack in SW
  drawRoom(tiles, 4, 20, 8, 6, 'wall_wood', 'wood_floor', 11, 23);

  // Coral rocks & driftwood outcrops
  const rocks: [number, number][] = [
    [4, 8], [5, 14], [7, 17], [15, 19], [16, 23], [24, 19], [25, 22], [32, 20], [34, 24], [35, 10],
  ];
  rocks.forEach(([x, y]) => { tiles[y][x] = 'rock'; });
  tiles[18][29] = 'tree';
  tiles[22][30] = 'tree';

  // Portals: South -> Whispering Meadows, East -> Northern Frostlands, West -> Ironfang Goblin Warren (10F Dungeon)
  fillRect(tiles, 1, 14, 10, 2, 'dirt');
  tiles[14][0] = 'portal';
  tiles[15][0] = 'portal';
  tiles[MAP_H - 1][19] = 'portal';
  tiles[MAP_H - 1][20] = 'portal';
  tiles[14][MAP_W - 1] = 'portal';
  tiles[15][MAP_W - 1] = 'portal';

  const region: RegionState = {
    id: 'pantai_karang',
    name: 'Sunbreak Coast',
    subtitle: 'Golden Sands · Smuggler Piers & Goblin Sea Cave',
    dangerLevel: 2,
    minLevel: 3,
    maxLevel: 6,
    dangerLabel: 'Tier 1–2 (Lv. 3–6)',
    isSafeZone: false,
    biome: 'coast',
    width: MAP_W,
    height: MAP_H,
    tiles,
    explored: makeExplored(false),
    portals: [
      { id: 'p_coast_gob1', x: 0, y: 14, label: 'Enter Ironfang Goblin Warren (Lv. 4–10 · 10F)', targetRegion: 'sarang_goblin', targetX: 19, targetY: 2 },
      { id: 'p_coast_gob2', x: 0, y: 15, label: 'Enter Ironfang Goblin Warren (Lv. 4–10 · 10F)', targetRegion: 'sarang_goblin', targetX: 20, targetY: 2 },
      { id: 'p_coast_m1', x: 19, y: MAP_H - 1, label: 'South to Whispering Meadows', targetRegion: 'padang_rumput', targetX: 19, targetY: 2 },
      { id: 'p_coast_m2', x: 20, y: MAP_H - 1, label: 'South to Whispering Meadows', targetRegion: 'padang_rumput', targetX: 20, targetY: 2 },
      { id: 'p_coast_snow1', x: MAP_W - 1, y: 14, label: 'East to Northern Frostlands', targetRegion: 'dataran_salju', targetX: 2, targetY: 14 },
      { id: 'p_coast_snow2', x: MAP_W - 1, y: 15, label: 'East to Northern Frostlands', targetRegion: 'dataran_salju', targetX: 2, targetY: 15 },
    ],
    chests: [
      makeChest('ch_coast_1', 6, 22, 'bronze'),
      makeChest('ch_coast_2', 11, 3, 'bronze'),
      makeChest('ch_coast_3', 28, 3, 'silver', true),
      makeChest('ch_coast_4', 35, 25, 'silver'),
    ],
    resources: [
      { id: 'res_coast_herb1', x: 16, y: 12, kind: 'herb', name: 'Seabreeze Kelp', itemId: 'mat_herb', depletedTurns: 0 },
      { id: 'res_coast_herb2', x: 31, y: 18, kind: 'herb', name: 'Saltbloom Leaf', itemId: 'mat_herb', depletedTurns: 0 },
      { id: 'res_coast_wood1', x: 14, y: 24, kind: 'berry', name: 'Wild Coastal Berries', itemId: 'food_berry', depletedTurns: 0 },
      { id: 'res_coast_ore1', x: 24, y: 24, kind: 'ore', name: 'Tidal Iron Deposit', itemId: 'mat_iron_ore', depletedTurns: 0 },
      { id: 'res_coast_crys1', x: 34, y: 11, kind: 'obsidian_ore', name: 'Seafoam Aether Crystal', itemId: 'mat_mana_crystal', depletedTurns: 0 },
    ],
    torches: [
      { x: 18, y: 13, kind: 'campfire' },
      { x: 12, y: 23, kind: 'torch' },
      { x: 29, y: 10, kind: 'torch' },
    ],
    monsters: [spawnMonsterInstance('tide_serpent', 31, 22)],
    npcs: [
      {
        id: 'adv_corin', name: 'Corin', title: 'Coastal Swashbuckler (Lv. 5)', role: 'adventurer', jobId: 'rogue',
        spriteKey: 'job_rogue', x: 16, y: 15, level: 5, hp: 112, maxHp: 112, atk: 24, def: 11, range: 1,
        recruitCost: 115, roams: false,
        dialogue: ['Corsairs have claimed the eastern piers, and a Tidecaller Serpent guards the coral cove!', 'Need a quick blade along the coast? Hire me for your party.'],
      },
    ],
    traps: [],
    spawnTable: ['coral_crab', 'coast_corsair', 'reef_jelly', 'harbor_brigand', 'wild_wolf'],
    bossTemplateId: 'tide_serpent',
    maxMonsters: 19,
    respawnTimer: 0,
  };

  populateRegionMonsters(region, 16);
  return region;
}

// =========================================================================
// 4. SHADOWED WOODS (Tier 2 · Lv. 4-7 · 40x30)
// =========================================================================
function buildHutanKegelapan(): RegionState {
  const tiles = makeGrid('grass');
  drawBorder(tiles, 'tree_dark');

  // Forest trails: North (Town), West (Cursed Mire), East (Crimson Canyon), South (Ancient Ruins F1)
  fillRect(tiles, 19, 1, 2, MAP_H - 2, 'dirt');
  fillRect(tiles, 1, 14, MAP_W - 2, 2, 'dirt');

  // Bandit palisade camp in SE clearing & hunter lodge in NW
  drawRoom(tiles, 27, 19, 9, 7, 'wall_wood', 'wood_floor', 27, 22);
  fillRect(tiles, 5, 5, 8, 6, 'dirt');

  // Dense dark canopy clusters
  const groves: [number, number][] = [
    [4, 3], [5, 3], [6, 3], [14, 4], [15, 5], [16, 6], [10, 9], [11, 10],
    [25, 4], [26, 5], [27, 6], [32, 4], [33, 6], [35, 8], [28, 10], [30, 11],
    [4, 19], [5, 20], [6, 22], [11, 20], [12, 22], [14, 24], [8, 25], [24, 24],
    [25, 26], [34, 17], [36, 17],
  ];
  groves.forEach(([x, y]) => { tiles[y][x] = 'tree_dark'; });
  fillRect(tiles, 3, 24, 3, 3, 'water');

  // Portals
  tiles[0][19] = 'portal';
  tiles[0][20] = 'portal';
  tiles[14][0] = 'portal';
  tiles[15][0] = 'portal';
  tiles[14][MAP_W - 1] = 'portal';
  tiles[15][MAP_W - 1] = 'portal';
  tiles[MAP_H - 1][19] = 'portal';
  tiles[MAP_H - 1][20] = 'portal';

  const region: RegionState = {
    id: 'hutan_kegelapan',
    name: 'Shadowed Woods',
    subtitle: 'Bandit Territory & Giant Spider Nests',
    dangerLevel: 2,
    minLevel: 4,
    maxLevel: 7,
    dangerLabel: 'Tier 2 (Lv. 4–7)',
    isSafeZone: false,
    biome: 'forest',
    width: MAP_W,
    height: MAP_H,
    tiles,
    explored: makeExplored(false),
    portals: [
      { id: 'p_f_desa1', x: 19, y: 0, label: 'Return to Valdris Village', targetRegion: 'desa_awal', targetX: 19, targetY: MAP_H - 3 },
      { id: 'p_f_desa2', x: 20, y: 0, label: 'Return to Valdris Village', targetRegion: 'desa_awal', targetX: 20, targetY: MAP_H - 3 },
      { id: 'p_f_swamp1', x: 0, y: 14, label: 'West to Cursed Mire', targetRegion: 'rawa_terkutuk', targetX: MAP_W - 3, targetY: 14 },
      { id: 'p_f_swamp2', x: 0, y: 15, label: 'West to Cursed Mire', targetRegion: 'rawa_terkutuk', targetX: MAP_W - 3, targetY: 15 },
      { id: 'p_f_canyon1', x: MAP_W - 1, y: 14, label: 'East to Crimson Canyon', targetRegion: 'ngarai_merah', targetX: 2, targetY: 14 },
      { id: 'p_f_canyon2', x: MAP_W - 1, y: 15, label: 'East to Crimson Canyon', targetRegion: 'ngarai_merah', targetX: 2, targetY: 15 },
      { id: 'p_f_ruins1', x: 19, y: MAP_H - 1, label: 'Enter Ancient Ruins of Valdris (Lv. 8–16 · 10F)', targetRegion: 'reruntuhan_kuno', targetX: 19, targetY: 2 },
      { id: 'p_f_ruins2', x: 20, y: MAP_H - 1, label: 'Enter Ancient Ruins of Valdris (Lv. 8–16 · 10F)', targetRegion: 'reruntuhan_kuno', targetX: 20, targetY: 2 },
    ],
    chests: [
      makeChest('ch_forest_1', 33, 22, 'silver', true),
      makeChest('ch_forest_2', 6, 6, 'bronze'),
      makeChest('ch_forest_3', 35, 6, 'silver'),
      makeChest('ch_forest_4', 9, 26, 'bronze', true),
    ],
    resources: [
      { id: 'res_f_wood1', x: 12, y: 7, kind: 'berry', name: 'Ancient Ironwood', itemId: 'mat_wood_plank', depletedTurns: 0 },
      { id: 'res_f_wood2', x: 25, y: 11, kind: 'berry', name: 'Shadowbark Log', itemId: 'mat_wood_plank', depletedTurns: 0 },
      { id: 'res_f_herb1', x: 8, y: 18, kind: 'herb', name: 'Shadowleaf Herb', itemId: 'mat_herb', depletedTurns: 0 },
      { id: 'res_f_herb2', x: 23, y: 20, kind: 'herb', name: 'Nightshade Clump', itemId: 'mat_herb', depletedTurns: 0 },
      { id: 'res_f_ore1', x: 31, y: 8, kind: 'ore', name: 'Mossy Iron Outcrop', itemId: 'mat_iron_ore', depletedTurns: 0 },
    ],
    torches: [
      { x: 26, y: 22, kind: 'campfire' },
      { x: 8, y: 8, kind: 'campfire' },
      { x: 18, y: 27, kind: 'torch' },
      { x: 21, y: 27, kind: 'torch' },
    ],
    monsters: [spawnMonsterInstance('bandit_chief', 31, 22)],
    npcs: [],
    traps: [],
    spawnTable: ['forest_bandit', 'bandit_archer', 'giant_spider', 'briar_treant', 'dusk_bat', 'wild_wolf'],
    bossTemplateId: 'bandit_chief',
    maxMonsters: 21,
    respawnTimer: 0,
  };

  populateRegionMonsters(region, 18);
  return region;
}

// =========================================================================
// 5. SILVER MIST VALLEY (Tier 2 · Lv. 5-8 · 40x30)
// =========================================================================
function buildLembahKabut(): RegionState {
  const tiles = makeGrid('grass');
  drawBorder(tiles, 'rock');

  // Valley paths: West (Meadows), North (Frostlands), South (Sunscorched Dunes)
  fillRect(tiles, 1, 14, 28, 2, 'dirt');
  fillRect(tiles, 19, 1, 2, MAP_H - 2, 'dirt');
  fillRect(tiles, 28, 8, 8, 14, 'stone_floor');

  // Misty highland lakes & wooden footbridges
  fillRect(tiles, 7, 5, 7, 5, 'water');
  fillRect(tiles, 9, 5, 2, 5, 'bridge');
  fillRect(tiles, 7, 20, 7, 5, 'water');
  fillRect(tiles, 10, 20, 2, 5, 'bridge');

  // Ancient watch-pillars & rock spires
  const rocks: [number, number][] = [
    [16, 6], [17, 7], [23, 6], [25, 8], [32, 4], [34, 5],
    [15, 22], [16, 24], [24, 21], [26, 23], [34, 24], [36, 25],
  ];
  rocks.forEach(([x, y]) => { tiles[y][x] = 'rock'; });
  tiles[11][31] = 'tree_dark';
  tiles[18][31] = 'tree_dark';

  // Portals: West (Meadows), North (Frostlands), South (Sunscorched Dunes), East (Emerald Canopy Wilds)
  fillRect(tiles, 35, 14, 4, 2, 'dirt');
  tiles[14][0] = 'portal';
  tiles[15][0] = 'portal';
  tiles[0][19] = 'portal';
  tiles[0][20] = 'portal';
  tiles[MAP_H - 1][19] = 'portal';
  tiles[MAP_H - 1][20] = 'portal';
  tiles[14][MAP_W - 1] = 'portal';
  tiles[15][MAP_W - 1] = 'portal';

  const region: RegionState = {
    id: 'lembah_kabut',
    name: 'Silver Mist Valley',
    subtitle: 'Shrouded Highland Pass & Crystal Spires',
    dangerLevel: 2,
    minLevel: 5,
    maxLevel: 8,
    dangerLabel: 'Tier 2 (Lv. 5–8)',
    isSafeZone: false,
    biome: 'mist',
    width: MAP_W,
    height: MAP_H,
    tiles,
    explored: makeExplored(false),
    portals: [
      { id: 'p_mist_m1', x: 0, y: 14, label: 'West to Whispering Meadows', targetRegion: 'padang_rumput', targetX: MAP_W - 3, targetY: 14 },
      { id: 'p_mist_m2', x: 0, y: 15, label: 'West to Whispering Meadows', targetRegion: 'padang_rumput', targetX: MAP_W - 3, targetY: 15 },
      { id: 'p_mist_snow1', x: 19, y: 0, label: 'North to Northern Frostlands', targetRegion: 'dataran_salju', targetX: 19, targetY: MAP_H - 3 },
      { id: 'p_mist_snow2', x: 20, y: 0, label: 'North to Northern Frostlands', targetRegion: 'dataran_salju', targetX: 20, targetY: MAP_H - 3 },
      { id: 'p_mist_desert1', x: 19, y: MAP_H - 1, label: 'South to Sunscorched Dunes', targetRegion: 'gurun_emas', targetX: 19, targetY: 2 },
      { id: 'p_mist_desert2', x: 20, y: MAP_H - 1, label: 'South to Sunscorched Dunes', targetRegion: 'gurun_emas', targetX: 20, targetY: 2 },
      { id: 'p_mist_em1', x: MAP_W - 1, y: 14, label: 'East to Emerald Canopy Wilds', targetRegion: 'hutan_zamrud', targetX: 2, targetY: 14 },
      { id: 'p_mist_em2', x: MAP_W - 1, y: 15, label: 'East to Emerald Canopy Wilds', targetRegion: 'hutan_zamrud', targetX: 2, targetY: 15 },
    ],
    chests: [
      makeChest('ch_mist_1', 33, 14, 'silver'),
      makeChest('ch_mist_2', 5, 7, 'bronze'),
      makeChest('ch_mist_3', 5, 22, 'silver', true),
      makeChest('ch_mist_4', 35, 22, 'gold'),
    ],
    resources: [
      { id: 'res_mist_crys1', x: 32, y: 10, kind: 'obsidian_ore', name: 'Silver Mist Crystal', itemId: 'mat_mana_crystal', depletedTurns: 0 },
      { id: 'res_mist_crys2', x: 32, y: 19, kind: 'obsidian_ore', name: 'Aether Spire Shard', itemId: 'mat_mana_crystal', depletedTurns: 0 },
      { id: 'res_mist_herb1', x: 15, y: 11, kind: 'herb', name: 'Dewdrop Herb', itemId: 'mat_herb', depletedTurns: 0 },
      { id: 'res_mist_honey1', x: 14, y: 18, kind: 'berry', name: 'Highland Wild Hive', itemId: 'mat_honey', depletedTurns: 0 },
      { id: 'res_mist_ore1', x: 24, y: 10, kind: 'ore', name: 'Highland Silver-Iron Vein', itemId: 'mat_iron_ore', depletedTurns: 0 },
    ],
    torches: [
      { x: 18, y: 13, kind: 'campfire' },
      { x: 29, y: 14, kind: 'torch' },
      { x: 29, y: 15, kind: 'torch' },
    ],
    monsters: [
      spawnMonsterInstance('mist_stalker', 24, 12),
      spawnMonsterInstance('mist_wraith', 32, 15),
    ],
    npcs: [],
    traps: [],
    spawnTable: ['mist_stalker', 'mist_wraith', 'mist_wisp', 'dusk_bat', 'bandit_archer'],
    maxMonsters: 19,
    respawnTimer: 0,
  };

  populateRegionMonsters(region, 16);
  return region;
}

// =========================================================================
// 6. CRIMSON CANYON (NEW! Tier 3 · Lv. 8-11 · 40x30)
// =========================================================================
function buildNgaraiMerah(): RegionState {
  const tiles = makeGrid('grass');
  drawBorder(tiles, 'rock');

  // Canyon roads: North (Meadows), West (Shadowed Woods), East (Sunscorched Dunes)
  fillRect(tiles, 1, 14, MAP_W - 2, 2, 'dirt');
  fillRect(tiles, 19, 1, 2, 22, 'dirt');
  fillRect(tiles, 8, 22, 24, 2, 'dirt');

  // Red-rock mesa plateaus carving canyon corridors
  fillRect(tiles, 6, 4, 9, 7, 'rock');
  fillRect(tiles, 25, 4, 9, 7, 'rock');
  fillRect(tiles, 6, 18, 9, 3, 'rock');
  fillRect(tiles, 25, 18, 9, 3, 'rock');

  // Deep canyon fissure river with bridges
  fillRect(tiles, 13, 24, 14, 3, 'water');
  fillRect(tiles, 19, 24, 2, 3, 'bridge');

  // Raider fortress clearing in SE
  drawRoom(tiles, 28, 23, 8, 5, 'wall_stone', 'stone_floor', 28, 25);

  // Portals: North (Meadows), West (Shadowed Woods), East (Sunscorched Dunes), South (Ashen Wastes)
  fillRect(tiles, 19, 27, 2, 2, 'dirt');
  tiles[0][19] = 'portal';
  tiles[0][20] = 'portal';
  tiles[14][0] = 'portal';
  tiles[15][0] = 'portal';
  tiles[14][MAP_W - 1] = 'portal';
  tiles[15][MAP_W - 1] = 'portal';
  tiles[MAP_H - 1][19] = 'portal';
  tiles[MAP_H - 1][20] = 'portal';

  const region: RegionState = {
    id: 'ngarai_merah',
    name: 'Crimson Canyon',
    subtitle: 'Red-Rock Gorges · Wyvern Roosts & Raider Stronghold',
    dangerLevel: 3,
    minLevel: 8,
    maxLevel: 11,
    dangerLabel: 'Tier 3 (Lv. 8–11)',
    isSafeZone: false,
    biome: 'canyon',
    width: MAP_W,
    height: MAP_H,
    tiles,
    explored: makeExplored(false),
    portals: [
      { id: 'p_can_m1', x: 19, y: 0, label: 'North to Whispering Meadows', targetRegion: 'padang_rumput', targetX: 19, targetY: MAP_H - 3 },
      { id: 'p_can_m2', x: 20, y: 0, label: 'North to Whispering Meadows', targetRegion: 'padang_rumput', targetX: 20, targetY: MAP_H - 3 },
      { id: 'p_can_f1', x: 0, y: 14, label: 'West to Shadowed Woods', targetRegion: 'hutan_kegelapan', targetX: MAP_W - 3, targetY: 14 },
      { id: 'p_can_f2', x: 0, y: 15, label: 'West to Shadowed Woods', targetRegion: 'hutan_kegelapan', targetX: MAP_W - 3, targetY: 15 },
      { id: 'p_can_des1', x: MAP_W - 1, y: 14, label: 'East to Sunscorched Dunes', targetRegion: 'gurun_emas', targetX: 2, targetY: 14 },
      { id: 'p_can_des2', x: MAP_W - 1, y: 15, label: 'East to Sunscorched Dunes', targetRegion: 'gurun_emas', targetX: 2, targetY: 15 },
      { id: 'p_can_ash1', x: 19, y: MAP_H - 1, label: 'South to Ashen Wastes', targetRegion: 'lembah_abu', targetX: 19, targetY: 2 },
      { id: 'p_can_ash2', x: 20, y: MAP_H - 1, label: 'South to Ashen Wastes', targetRegion: 'lembah_abu', targetX: 20, targetY: 2 },
    ],
    chests: [
      makeChest('ch_canyon_1', 33, 25, 'gold', true),
      makeChest('ch_canyon_2', 3, 5, 'silver'),
      makeChest('ch_canyon_3', 36, 5, 'silver', true),
      makeChest('ch_canyon_4', 4, 26, 'gold'),
    ],
    resources: [
      { id: 'res_can_ore1', x: 16, y: 7, kind: 'ore', name: 'Crimson Iron Seam', itemId: 'mat_iron_ore', depletedTurns: 0 },
      { id: 'res_can_ore2', x: 23, y: 7, kind: 'ore', name: 'Redstone Ore Vein', itemId: 'mat_iron_ore', depletedTurns: 0 },
      { id: 'res_can_ore3', x: 10, y: 26, kind: 'ore', name: 'Gorge Ore Deposit', itemId: 'mat_iron_ore', depletedTurns: 0 },
      { id: 'res_can_crys1', x: 36, y: 19, kind: 'obsidian_ore', name: 'Sunfire Quartz', itemId: 'mat_mana_crystal', depletedTurns: 0 },
      { id: 'res_can_herb1', x: 3, y: 21, kind: 'herb', name: 'Canyon Sage', itemId: 'mat_herb', depletedTurns: 0 },
    ],
    torches: [
      { x: 18, y: 13, kind: 'campfire' },
      { x: 27, y: 25, kind: 'torch' },
      { x: 21, y: 23, kind: 'campfire' },
    ],
    monsters: [spawnMonsterInstance('minotaur_chief', 31, 25)],
    npcs: [],
    traps: [],
    spawnTable: ['canyon_raider', 'canyon_wyvern', 'canyon_harpy', 'minotaur_brawler', 'orc_marauder'],
    bossTemplateId: 'minotaur_chief',
    maxMonsters: 21,
    respawnTimer: 0,
  };

  populateRegionMonsters(region, 18);
  return region;
}

// =========================================================================
// DYNAMIC MULTI-FLOOR DUNGEON FLOOR GENERATOR (10F STANDARD · 20F-50F DEEP)
// Boss appears strictly every 10th floor (F10, F20, F30, F40, F50).
// Mini-Boss spawns randomly ONLY on non-boss floors (never on boss floors).
// =========================================================================
export function applyDungeonFloor(
  region: RegionState,
  targetFloor: number
): { isBossFloor: boolean; hasMiniBoss: boolean; bossName?: string; miniBossName?: string } {
  const maxFloors = region.dungeonMaxFloors || 10;
  const floor = Math.max(1, Math.min(maxFloors, targetFloor));
  const isBossFloor = floor % 10 === 0;
  const baseMin = region.dungeonBaseMinLevel ?? region.minLevel;
  const baseMax = region.dungeonBaseMaxLevel ?? region.maxLevel;

  const progress = maxFloors > 1 ? (floor - 1) / (maxFloors - 1) : 1;
  const floorMinLv = Math.min(50, Math.max(1, Math.round(baseMin + (baseMax - baseMin) * progress * 0.92)));
  const floorMaxLv = Math.min(50, Math.max(floorMinLv + 1, Math.round(floorMinLv + 2)));

  const wallTile: TileType = region.biome === 'volcano' || region.dangerLevel >= 6 ? 'wall_obsidian' : 'wall_stone';
  const hazardTile: TileType = region.biome === 'volcano' ? 'lava' : region.biome === 'swamp' ? 'swamp_water' : 'water';
  const tiles = makeGrid('stone_floor');
  drawBorder(tiles, wallTile);

  const torches: TorchProp[] = [];
  const chests: ChestEntity[] = [];
  const resources = [] as RegionState['resources'];
  const cid = `${region.id}_f${floor}`;

  const chestTierForFloor = (bonus = 0): ChestTier => {
    const score = Math.floor(floorMinLv / 9) + bonus;
    if (score >= 4) return 'ancient';
    if (score >= 3) return 'gold';
    if (score >= 2) return 'silver';
    if (score >= 1) return 'bronze';
    return 'wood';
  };

  if (isBossFloor) {
    // Dramatic Boss Sanctum Arena (every 10th floor)
    fillRect(tiles, 2, 2, 9, 26, hazardTile);
    fillRect(tiles, 29, 2, 9, 26, hazardTile);
    fillRect(tiles, 11, 2, 18, 4, 'stone_floor');
    fillRect(tiles, 11, 24, 18, 4, 'stone_floor');
    // Flanking treasure vault islands connected by bridges
    fillRect(tiles, 4, 12, 4, 6, 'stone_floor');
    fillRect(tiles, 8, 14, 3, 2, 'bridge');
    fillRect(tiles, 32, 12, 4, 6, 'stone_floor');
    fillRect(tiles, 29, 14, 3, 2, 'bridge');
    // Grand colonnade pillars
    for (let y = 7; y <= 21; y += 4) {
      tiles[y][14] = wallTile;
      tiles[y][25] = wallTile;
    }
    tiles[10][19] = 'trap_spike';
    tiles[10][20] = 'trap_spike';

    torches.push(
      { x: 15, y: 6, kind: 'torch' }, { x: 24, y: 6, kind: 'torch' },
      { x: 15, y: 18, kind: 'torch' }, { x: 24, y: 18, kind: 'torch' },
      { x: 17, y: 23, kind: 'campfire' }, { x: 22, y: 23, kind: 'campfire' }
    );
    chests.push(
      makeChest(`ch_${cid}_1`, 5, 14, chestTierForFloor(2), true),
      makeChest(`ch_${cid}_2`, 34, 14, chestTierForFloor(2), true),
      makeChest(`ch_${cid}_3`, 19, 25, 'ancient', true)
    );
    resources.push(
      { id: `res_${cid}_1`, x: 13, y: 24, kind: 'obsidian_ore', name: 'Sanctum Mana Crystal', itemId: 'mat_mana_crystal', depletedTurns: 0 },
      { id: `res_${cid}_2`, x: 26, y: 24, kind: 'ore', name: 'Boss Vault Ore Seam', itemId: floorMinLv >= 20 ? 'mat_obsidian' : 'mat_iron_ore', depletedTurns: 0 }
    );
  } else {
    // 5 varied procedural-handcrafted dungeon layouts for non-boss floors
    const variant = (floor - 1) % 5;
    if (variant === 0) {
      drawRoom(tiles, 3, 4, 12, 9, wallTile, 'stone_floor', 14, 8);
      drawRoom(tiles, 25, 4, 12, 9, wallTile, 'stone_floor', 25, 8);
      drawRoom(tiles, 3, 17, 12, 9, wallTile, 'stone_floor', 14, 21);
      drawRoom(tiles, 25, 17, 12, 9, wallTile, 'stone_floor', 25, 21);
      tiles[13][17] = wallTile; tiles[13][22] = wallTile;
      tiles[16][17] = wallTile; tiles[16][22] = wallTile;
      tiles[11][19] = 'trap_spike'; tiles[19][20] = 'trap_spike';
      chests.push(
        makeChest(`ch_${cid}_1`, 6, 8, chestTierForFloor(0), true),
        makeChest(`ch_${cid}_2`, 33, 8, chestTierForFloor(1), true),
        makeChest(`ch_${cid}_3`, 6, 21, chestTierForFloor(0)),
        makeChest(`ch_${cid}_4`, 33, 21, chestTierForFloor(1), true)
      );
    } else if (variant === 1) {
      fillRect(tiles, 12, 8, 16, 14, hazardTile);
      fillRect(tiles, 15, 11, 10, 8, 'stone_floor');
      fillRect(tiles, 19, 8, 2, 14, 'bridge');
      fillRect(tiles, 12, 14, 16, 2, 'bridge');
      drawRoom(tiles, 2, 4, 8, 8, wallTile, 'stone_floor', 9, 8);
      drawRoom(tiles, 30, 4, 8, 8, wallTile, 'stone_floor', 30, 8);
      drawRoom(tiles, 2, 18, 8, 8, wallTile, 'stone_floor', 9, 22);
      drawRoom(tiles, 30, 18, 8, 8, wallTile, 'stone_floor', 30, 22);
      tiles[10][19] = 'trap_spike'; tiles[19][20] = 'trap_spike';
      chests.push(
        makeChest(`ch_${cid}_1`, 5, 7, chestTierForFloor(1), true),
        makeChest(`ch_${cid}_2`, 34, 7, chestTierForFloor(1), true),
        makeChest(`ch_${cid}_3`, 5, 22, chestTierForFloor(0)),
        makeChest(`ch_${cid}_4`, 34, 22, chestTierForFloor(2), true)
      );
    } else if (variant === 2) {
      fillRect(tiles, 3, 5, 13, 8, hazardTile);
      fillRect(tiles, 24, 5, 13, 8, hazardTile);
      fillRect(tiles, 3, 17, 13, 8, hazardTile);
      fillRect(tiles, 24, 17, 13, 8, hazardTile);
      fillRect(tiles, 8, 5, 2, 20, 'bridge');
      fillRect(tiles, 30, 5, 2, 20, 'bridge');
      fillRect(tiles, 3, 14, 34, 2, 'stone_floor');
      tiles[12][19] = 'trap_spike'; tiles[17][20] = 'trap_spike';
      chests.push(
        makeChest(`ch_${cid}_1`, 3, 2, chestTierForFloor(1), true),
        makeChest(`ch_${cid}_2`, 36, 2, chestTierForFloor(1), true),
        makeChest(`ch_${cid}_3`, 3, 27, chestTierForFloor(2), true),
        makeChest(`ch_${cid}_4`, 36, 27, chestTierForFloor(1))
      );
    } else if (variant === 3) {
      fillRect(tiles, 4, 4, 10, 8, hazardTile);
      fillRect(tiles, 26, 4, 10, 8, hazardTile);
      fillRect(tiles, 4, 18, 10, 8, hazardTile);
      fillRect(tiles, 26, 18, 10, 8, hazardTile);
      fillRect(tiles, 8, 4, 2, 22, 'bridge');
      fillRect(tiles, 30, 4, 2, 22, 'bridge');
      drawRoom(tiles, 15, 10, 10, 10, wallTile, 'stone_floor', 19, 10);
      tiles[10][20] = 'stone_floor'; tiles[19][19] = 'stone_floor'; tiles[19][20] = 'stone_floor';
      tiles[8][19] = 'trap_spike'; tiles[21][20] = 'trap_spike';
      chests.push(
        makeChest(`ch_${cid}_1`, 3, 2, chestTierForFloor(1)),
        makeChest(`ch_${cid}_2`, 36, 2, chestTierForFloor(1), true),
        makeChest(`ch_${cid}_3`, 19, 15, chestTierForFloor(2), true),
        makeChest(`ch_${cid}_4`, 36, 27, chestTierForFloor(1), true)
      );
    } else {
      // Pillared labyrinthine hall
      for (let x = 6; x <= 34; x += 7) {
        fillRect(tiles, x, 5, 2, 7, wallTile);
        fillRect(tiles, x, 18, 2, 7, wallTile);
      }
      fillRect(tiles, 17, 13, 6, 4, 'stone_floor');
      tiles[14][11] = 'trap_spike'; tiles[15][28] = 'trap_spike';
      chests.push(
        makeChest(`ch_${cid}_1`, 3, 4, chestTierForFloor(0)),
        makeChest(`ch_${cid}_2`, 36, 4, chestTierForFloor(1), true),
        makeChest(`ch_${cid}_3`, 3, 25, chestTierForFloor(1), true),
        makeChest(`ch_${cid}_4`, 36, 25, chestTierForFloor(2), true)
      );
    }

    torches.push(
      { x: 18, y: 4, kind: 'torch' }, { x: 21, y: 4, kind: 'torch' },
      { x: 17, y: 14, kind: 'campfire' },
      { x: 18, y: 25, kind: 'torch' }, { x: 21, y: 25, kind: 'torch' }
    );
    resources.push(
      { id: `res_${cid}_c1`, x: 17, y: 16, kind: 'obsidian_ore', name: 'Dungeon Aether Crystal', itemId: 'mat_mana_crystal', depletedTurns: 0 },
      { id: `res_${cid}_o1`, x: 22, y: 13, kind: 'ore', name: floorMinLv >= 20 ? 'Deep Obsidian Seam' : 'Dungeon Iron Vein', itemId: floorMinLv >= 20 ? 'mat_obsidian' : 'mat_iron_ore', depletedTurns: 0 },
      { id: `res_${cid}_h1`, x: 22, y: 16, kind: 'swamp_herb', name: 'Cavern Luminous Cap', itemId: 'mat_swamp_shroom', depletedTurns: 0 }
    );
  }

  // Portals: North (Ascend or Exit), South (Descend if floor < maxFloors)
  tiles[0][19] = 'portal';
  tiles[0][20] = 'portal';
  // Ensure entry tiles are clear
  tiles[1][19] = 'stone_floor'; tiles[1][20] = 'stone_floor';
  tiles[2][19] = 'stone_floor'; tiles[2][20] = 'stone_floor';

  const portals = [] as RegionState['portals'];
  if (floor === 1 && region.dungeonExitRegion) {
    const exitX = region.dungeonExitX ?? 19;
    const exitY = region.dungeonExitY ?? 2;
    portals.push(
      { id: `p_${cid}_exit1`, x: 19, y: 0, label: `Exit ${region.dungeonName || region.name}`, targetRegion: region.dungeonExitRegion, targetX: exitX, targetY: exitY },
      { id: `p_${cid}_exit2`, x: 20, y: 0, label: `Exit ${region.dungeonName || region.name}`, targetRegion: region.dungeonExitRegion, targetX: Math.min(MAP_W - 2, exitX + 1), targetY: exitY }
    );
  } else if (floor > 1) {
    portals.push(
      { id: `p_${cid}_up1`, x: 19, y: 0, label: `Ascend to Floor ${floor - 1}`, targetRegion: region.id, targetX: 19, targetY: MAP_H - 3, floorDelta: -1 },
      { id: `p_${cid}_up2`, x: 20, y: 0, label: `Ascend to Floor ${floor - 1}`, targetRegion: region.id, targetX: 20, targetY: MAP_H - 3, floorDelta: -1 }
    );
  }

  if (floor < maxFloors) {
    tiles[MAP_H - 1][19] = 'portal';
    tiles[MAP_H - 1][20] = 'portal';
    tiles[MAP_H - 2][19] = 'stone_floor'; tiles[MAP_H - 2][20] = 'stone_floor';
    tiles[MAP_H - 3][19] = 'stone_floor'; tiles[MAP_H - 3][20] = 'stone_floor';
    const nextIsBoss = (floor + 1) % 10 === 0;
    const downLabel = isBossFloor
      ? `Descend to Floor ${floor + 1} [LOCKED - Defeat Boss]`
      : nextIsBoss
        ? `Descend to Floor ${floor + 1} [BOSS FLOOR!]`
        : `Descend to Floor ${floor + 1} of ${maxFloors}`;
    portals.push(
      { id: `p_${cid}_dn1`, x: 19, y: MAP_H - 1, label: downLabel, targetRegion: region.id, targetX: 19, targetY: 2, floorDelta: 1 },
      { id: `p_${cid}_dn2`, x: 20, y: MAP_H - 1, label: downLabel, targetRegion: region.id, targetX: 20, targetY: 2, floorDelta: 1 }
    );
  }

  const tierTag =
    region.dungeonCategory === 'endgame'
      ? 'Endgame'
      : region.dungeonCategory === 'high'
        ? 'High'
        : region.dungeonCategory === 'intermediate'
          ? 'Mid-Tier'
          : 'Standard';

  region.dungeonFloor = floor;
  region.dungeonHighestFloor = Math.max(region.dungeonHighestFloor || 1, floor);
  region.minLevel = floorMinLv;
  region.maxLevel = floorMaxLv;
  region.name = `${region.dungeonName || region.name} · F${floor}`;
  region.subtitle = isBossFloor
    ? `${tierTag} Dungeon · Floor ${floor}/${maxFloors} · BOSS SANCTUM`
    : `${tierTag} Dungeon · Floor ${floor}/${maxFloors} (Boss every 10F)`;
  region.dangerLabel = isBossFloor
    ? `Dungeon F${floor}/${maxFloors} · BOSS (Lv. ${floorMinLv}–${floorMaxLv})`
    : `Dungeon F${floor}/${maxFloors} (Lv. ${floorMinLv}–${floorMaxLv})`;
  region.tiles = tiles;
  region.explored = makeExplored(false);
  region.portals = portals;
  region.chests = chests;
  region.resources = resources;
  region.torches = torches;
  region.traps = [];
  region.monsters = [];
  seedProceduralRegionResources(region, true);

  let bossName: string | undefined;
  let miniBossName: string | undefined;
  let hasMiniBoss = false;

  if (isBossFloor) {
    // STRICT RULE: Boss appears every 10th floor; NO Mini-Boss can appear on Boss Floors!
    const bossPool = region.dungeonBossPool && region.dungeonBossPool.length > 0
      ? region.dungeonBossPool
      : region.bossTemplateId ? [region.bossTemplateId] : ['cursed_knight_boss'];
    const bossIdx = Math.min(bossPool.length - 1, Math.floor(floor / 10) - 1);
    const bossId = bossPool[bossIdx];
    const bossMob = spawnMonsterInstance(bossId, 19, 18, Math.min(50, floorMaxLv));
    region.monsters.push(bossMob);
    region.bossTemplateId = bossId;
    bossName = bossMob.name;
    // Populate ONLY normal guards (excludeElites: true guarantees zero mini-bosses on boss floor)
    populateRegionMonsters(region, 10, { overrideLevelRange: [floorMinLv, floorMaxLv], excludeElites: true });
  } else {
    // Non-Boss floor: NO Dungeon Boss; random Mini-Boss (45% chance)
    const miniPool = region.dungeonMiniBossPool || [];
    if (miniPool.length > 0 && Math.random() < 0.45) {
      const miniId = miniPool[Math.floor(Math.random() * miniPool.length)];
      const miniMob = spawnMonsterInstance(miniId, 19, 15, Math.min(50, floorMaxLv + 1));
      region.monsters.push(miniMob);
      hasMiniBoss = true;
      miniBossName = miniMob.name;
    }
    populateRegionMonsters(region, 14, { overrideLevelRange: [floorMinLv, floorMaxLv], excludeElites: true });
  }
  enforceSingleBossAndMiniBoss(region);

  return { isBossFloor, hasMiniBoss, bossName, miniBossName };
}

function createDungeonRegion(config: {
  id: RegionId;
  dungeonName: string;
  category: 'standard' | 'intermediate' | 'high' | 'endgame';
  maxFloors: number;
  dangerLevel: number;
  baseMinLevel: number;
  baseMaxLevel: number;
  biome: RegionState['biome'];
  exitRegion: RegionId;
  exitX: number;
  exitY: number;
  spawnTable: string[];
  bossPool: string[];
  miniBossPool: string[];
}): RegionState {
  const region: RegionState = {
    id: config.id,
    name: `${config.dungeonName} · F1`,
    subtitle: `Floor 1/${config.maxFloors}`,
    dangerLevel: config.dangerLevel,
    minLevel: config.baseMinLevel,
    maxLevel: Math.min(50, config.baseMinLevel + 2),
    dangerLabel: `Dungeon F1/${config.maxFloors}`,
    isSafeZone: false,
    biome: config.biome,
    dungeonName: config.dungeonName,
    dungeonCategory: config.category,
    dungeonFloor: 1,
    dungeonMaxFloors: config.maxFloors,
    dungeonHighestFloor: 1,
    dungeonBaseMinLevel: config.baseMinLevel,
    dungeonBaseMaxLevel: config.baseMaxLevel,
    dungeonExitRegion: config.exitRegion,
    dungeonExitX: config.exitX,
    dungeonExitY: config.exitY,
    dungeonBossPool: config.bossPool,
    dungeonMiniBossPool: config.miniBossPool,
    width: MAP_W,
    height: MAP_H,
    tiles: makeGrid('stone_floor'),
    explored: makeExplored(false),
    portals: [],
    chests: [],
    resources: [],
    torches: [],
    monsters: [],
    npcs: [],
    traps: [],
    spawnTable: config.spawnTable,
    bossTemplateId: config.bossPool[0],
    maxMonsters: 16,
    respawnTimer: 0,
  };
  applyDungeonFloor(region, 1);
  return region;
}

// =========================================================================
// 7. ANCIENT RUINS OF VALDRIS (Standard Dungeon · 10 Floors · Lv. 8-16)
// =========================================================================
function buildReruntuhanKuno(): RegionState {
  return createDungeonRegion({
    id: 'reruntuhan_kuno',
    dungeonName: 'Ancient Ruins of Valdris',
    category: 'standard',
    maxFloors: 10,
    dangerLevel: 3,
    baseMinLevel: 8,
    baseMaxLevel: 16,
    biome: 'ruins',
    exitRegion: 'hutan_kegelapan',
    exitX: 19,
    exitY: MAP_H - 3,
    spawnTable: ['skeleton_warrior', 'ancient_lich', 'ruin_gargoyle', 'dusk_bat'],
    bossPool: ['cursed_knight_boss'],
    miniBossPool: ['stone_guardian', 'crypt_sentinel', 'tomb_mimic'],
  });
}

// =========================================================================
// 10. CURSED MIRE (Tier 4 · Lv. 11-14 · 40x30)
// =========================================================================
function buildRawaTerkutuk(): RegionState {
  const tiles = makeGrid('grass');
  drawBorder(tiles, 'tree_dark');

  // Expansive murky bog pools connected by rotting timber boardwalks
  fillRect(tiles, 4, 4, 12, 8, 'swamp_water');
  fillRect(tiles, 22, 4, 13, 8, 'swamp_water');
  fillRect(tiles, 4, 18, 12, 8, 'swamp_water');
  fillRect(tiles, 23, 18, 12, 8, 'swamp_water');

  // Elevated dry dirt paths & bridges
  fillRect(tiles, 1, 14, MAP_W - 2, 2, 'dirt');
  fillRect(tiles, 19, 1, 2, MAP_H - 2, 'dirt');
  fillRect(tiles, 9, 4, 2, 10, 'bridge');
  fillRect(tiles, 28, 16, 2, 10, 'bridge');

  // Mire Queen's ritual island in NW bog
  fillRect(tiles, 7, 6, 6, 4, 'dirt');

  const darkTrees: [number, number][] = [
    [16, 5], [17, 9], [22, 13], [14, 18], [16, 23], [22, 22], [35, 12], [4, 16],
  ];
  darkTrees.forEach(([x, y]) => { tiles[y][x] = 'tree_dark'; });

  // Portals: East -> Shadowed Woods, South -> Volcanic Cavern (20F), West -> Ashen Wastes
  tiles[14][0] = 'portal';
  tiles[15][0] = 'portal';
  tiles[14][MAP_W - 1] = 'portal';
  tiles[15][MAP_W - 1] = 'portal';
  tiles[MAP_H - 1][19] = 'portal';
  tiles[MAP_H - 1][20] = 'portal';

  const region: RegionState = {
    id: 'rawa_terkutuk',
    name: 'Cursed Mire',
    subtitle: 'Venomous Bogs & Witch Ritual Grounds',
    dangerLevel: 4,
    minLevel: 11,
    maxLevel: 14,
    dangerLabel: 'Tier 4 (Lv. 11–14)',
    isSafeZone: false,
    biome: 'swamp',
    width: MAP_W,
    height: MAP_H,
    tiles,
    explored: makeExplored(false),
    portals: [
      { id: 'p_sw_ash1', x: 0, y: 14, label: 'West to Ashen Wastes', targetRegion: 'lembah_abu', targetX: MAP_W - 3, targetY: 14 },
      { id: 'p_sw_ash2', x: 0, y: 15, label: 'West to Ashen Wastes', targetRegion: 'lembah_abu', targetX: MAP_W - 3, targetY: 15 },
      { id: 'p_sw_f1', x: MAP_W - 1, y: 14, label: 'East to Shadowed Woods', targetRegion: 'hutan_kegelapan', targetX: 2, targetY: 14 },
      { id: 'p_sw_f2', x: MAP_W - 1, y: 15, label: 'East to Shadowed Woods', targetRegion: 'hutan_kegelapan', targetX: 2, targetY: 15 },
      { id: 'p_sw_volc1', x: 19, y: MAP_H - 1, label: 'Enter Ignis Volcanic Cavern (Lv. 16–26 · 20F)', targetRegion: 'gua_vulkanik', targetX: 19, targetY: 2 },
      { id: 'p_sw_volc2', x: 20, y: MAP_H - 1, label: 'Enter Ignis Volcanic Cavern (Lv. 16–26 · 20F)', targetRegion: 'gua_vulkanik', targetX: 20, targetY: 2 },
    ],
    chests: [
      makeChest('ch_swamp_1', 9, 7, 'gold', true),
      makeChest('ch_swamp_2', 33, 6, 'silver'),
      makeChest('ch_swamp_3', 8, 24, 'gold', true),
      makeChest('ch_swamp_4', 33, 24, 'ancient', true),
    ],
    resources: [
      { id: 'res_sw_sh1', x: 14, y: 11, kind: 'swamp_herb', name: 'Luminous Mire Cap', itemId: 'mat_swamp_shroom', depletedTurns: 0 },
      { id: 'res_sw_sh2', x: 25, y: 11, kind: 'swamp_herb', name: 'Luminous Mire Cap', itemId: 'mat_swamp_shroom', depletedTurns: 0 },
      { id: 'res_sw_sh3', x: 14, y: 22, kind: 'swamp_herb', name: 'Venomcap Cluster', itemId: 'mat_swamp_shroom', depletedTurns: 0 },
      { id: 'res_sw_sh4', x: 26, y: 24, kind: 'swamp_herb', name: 'Glowing Bog Shroom', itemId: 'mat_swamp_shroom', depletedTurns: 0 },
      { id: 'res_sw_herb1', x: 22, y: 17, kind: 'herb', name: 'Mire Antidote Herb', itemId: 'mat_herb', depletedTurns: 0 },
    ],
    torches: [
      { x: 18, y: 13, kind: 'campfire' },
      { x: 18, y: 27, kind: 'torch' },
      { x: 21, y: 27, kind: 'torch' },
    ],
    monsters: [spawnMonsterInstance('mire_queen', 10, 8)],
    npcs: [],
    traps: [],
    spawnTable: ['swamp_ghoul', 'swamp_witch', 'mire_myconid', 'marsh_leech_bat', 'giant_spider'],
    bossTemplateId: 'mire_queen',
    maxMonsters: 21,
    respawnTimer: 0,
  };

  populateRegionMonsters(region, 18);
  return region;
}

// =========================================================================
// 11. NORTHERN FROSTLANDS (Tier 4 · Lv. 13-15 · 40x30)
// =========================================================================
function buildDataranSalju(): RegionState {
  const tiles = makeGrid('grass');
  drawBorder(tiles, 'rock');

  // Frozen roads: West (Sunbreak Coast), South (Silver Mist Valley)
  fillRect(tiles, 1, 14, 24, 2, 'dirt');
  fillRect(tiles, 19, 10, 2, MAP_H - 11, 'dirt');

  // Glacial crevasse rivers & ice bridges
  fillRect(tiles, 10, 4, 18, 4, 'water');
  fillRect(tiles, 19, 4, 2, 4, 'bridge');
  fillRect(tiles, 28, 12, 5, 12, 'water');
  fillRect(tiles, 28, 17, 5, 2, 'bridge');

  // Boreas Ice Citadel courtyard in NE
  fillRect(tiles, 29, 3, 8, 7, 'stone_floor');
  tiles[3][29] = 'wall_stone';
  tiles[3][36] = 'wall_stone';
  tiles[9][29] = 'wall_stone';
  tiles[9][36] = 'wall_stone';

  const boulders: [number, number][] = [
    [5, 6], [6, 8], [14, 11], [15, 19], [8, 22], [10, 24], [24, 20], [25, 24], [35, 22],
  ];
  boulders.forEach(([x, y]) => { tiles[y][x] = 'rock'; });

  // Portals: West (Coast), South (Silver Mist), East (Stormpeak Highlands)
  fillRect(tiles, 33, 14, 6, 2, 'dirt');
  tiles[14][0] = 'portal';
  tiles[15][0] = 'portal';
  tiles[MAP_H - 1][19] = 'portal';
  tiles[MAP_H - 1][20] = 'portal';
  tiles[14][MAP_W - 1] = 'portal';
  tiles[15][MAP_W - 1] = 'portal';

  const region: RegionState = {
    id: 'dataran_salju',
    name: 'Northern Frostlands',
    subtitle: 'Frozen Tundra & Citadel of Frost King Boreas',
    dangerLevel: 4,
    minLevel: 13,
    maxLevel: 16,
    dangerLabel: 'Tier 4 · BOSS (Lv. 13–16)',
    isSafeZone: false,
    biome: 'snow',
    width: MAP_W,
    height: MAP_H,
    tiles,
    explored: makeExplored(false),
    portals: [
      { id: 'p_snow_coast1', x: 0, y: 14, label: 'West to Sunbreak Coast', targetRegion: 'pantai_karang', targetX: MAP_W - 3, targetY: 14 },
      { id: 'p_snow_coast2', x: 0, y: 15, label: 'West to Sunbreak Coast', targetRegion: 'pantai_karang', targetX: MAP_W - 3, targetY: 15 },
      { id: 'p_snow_mist1', x: 19, y: MAP_H - 1, label: 'South to Silver Mist Valley', targetRegion: 'lembah_kabut', targetX: 19, targetY: 2 },
      { id: 'p_snow_mist2', x: 20, y: MAP_H - 1, label: 'South to Silver Mist Valley', targetRegion: 'lembah_kabut', targetX: 20, targetY: 2 },
      { id: 'p_snow_storm1', x: MAP_W - 1, y: 14, label: 'East to Stormpeak Highlands', targetRegion: 'pegunungan_badai', targetX: 2, targetY: 14 },
      { id: 'p_snow_storm2', x: MAP_W - 1, y: 15, label: 'East to Stormpeak Highlands', targetRegion: 'pegunungan_badai', targetX: 2, targetY: 15 },
    ],
    chests: [
      makeChest('ch_snow_1', 33, 5, 'ancient', true),
      makeChest('ch_snow_2', 5, 24, 'gold'),
      makeChest('ch_snow_3', 36, 18, 'gold', true),
      makeChest('ch_snow_4', 4, 4, 'silver'),
    ],
    resources: [
      { id: 'res_snow_crys1', x: 24, y: 10, kind: 'obsidian_ore', name: 'Permafrost Mana Crystal', itemId: 'mat_mana_crystal', depletedTurns: 0 },
      { id: 'res_snow_crys2', x: 35, y: 14, kind: 'obsidian_ore', name: 'Glacial Aether Shard', itemId: 'mat_mana_crystal', depletedTurns: 0 },
      { id: 'res_snow_ore1', x: 12, y: 20, kind: 'ore', name: 'Frost-Iron Vein', itemId: 'mat_iron_ore', depletedTurns: 0 },
      { id: 'res_snow_ore2', x: 26, y: 25, kind: 'ore', name: 'Tundra Steel Seam', itemId: 'mat_iron_ore', depletedTurns: 0 },
    ],
    torches: [
      { x: 18, y: 14, kind: 'campfire' },
      { x: 30, y: 6, kind: 'torch' },
      { x: 35, y: 6, kind: 'torch' },
    ],
    monsters: [
      spawnMonsterInstance('frost_king', 33, 6),
      spawnMonsterInstance('frost_golem', 24, 16),
    ],
    npcs: [],
    traps: [],
    spawnTable: ['frost_wraith', 'frost_wisp', 'snow_harpy', 'frost_golem'],
    bossTemplateId: 'frost_king',
    maxMonsters: 20,
    respawnTimer: 0,
  };

  populateRegionMonsters(region, 17);
  return region;
}

// =========================================================================
// 12. SUNSCORCHED DUNES (NEW! Tier 4-5 · Lv. 14-17 · 40x30)
// =========================================================================
function buildGurunEmas(): RegionState {
  const tiles = makeGrid('grass');
  drawBorder(tiles, 'rock');

  // Caravan roads: North (Silver Mist), West (Crimson Canyon), South (Sunken Citadel F1)
  fillRect(tiles, 1, 14, MAP_W - 2, 2, 'dirt');
  fillRect(tiles, 19, 1, 2, MAP_H - 2, 'dirt');

  // Desert Oasis in NW with palm trees & clear water
  fillRect(tiles, 6, 5, 7, 5, 'water');
  tiles[4][7] = 'tree';
  tiles[4][11] = 'tree';
  tiles[10][8] = 'tree';
  tiles[10][12] = 'tree';

  // Sandstone Obelisk Ruins in East housing Pharaoh Sentinel Khepri
  fillRect(tiles, 27, 17, 10, 9, 'stone_floor');
  tiles[17][27] = 'wall_stone';
  tiles[17][36] = 'wall_stone';
  tiles[25][27] = 'wall_stone';
  tiles[25][36] = 'wall_stone';
  tiles[20][30] = 'wall_stone';
  tiles[20][33] = 'wall_stone';

  // Buried sandstone outcrops
  const dunes: [number, number][] = [
    [25, 5], [26, 6], [32, 6], [33, 8], [35, 11],
    [5, 20], [6, 22], [11, 23], [13, 25], [24, 24],
  ];
  dunes.forEach(([x, y]) => { tiles[y][x] = 'rock'; });

  // Portals: North (Silver Mist), West (Crimson Canyon), South (Sunken Citadel 30F), East (Azure Crystal Basin)
  tiles[0][19] = 'portal';
  tiles[0][20] = 'portal';
  tiles[14][0] = 'portal';
  tiles[15][0] = 'portal';
  tiles[MAP_H - 1][19] = 'portal';
  tiles[MAP_H - 1][20] = 'portal';
  tiles[14][MAP_W - 1] = 'portal';
  tiles[15][MAP_W - 1] = 'portal';

  const region: RegionState = {
    id: 'gurun_emas',
    name: 'Sunscorched Dunes',
    subtitle: 'Golden Sands · Oasis & Pharaoh Obelisks',
    dangerLevel: 4,
    minLevel: 15,
    maxLevel: 18,
    dangerLabel: 'Tier 4–5 · BOSS (Lv. 15–18)',
    isSafeZone: false,
    biome: 'desert',
    width: MAP_W,
    height: MAP_H,
    tiles,
    explored: makeExplored(false),
    portals: [
      { id: 'p_des_mist1', x: 19, y: 0, label: 'North to Silver Mist Valley', targetRegion: 'lembah_kabut', targetX: 19, targetY: MAP_H - 3 },
      { id: 'p_des_mist2', x: 20, y: 0, label: 'North to Silver Mist Valley', targetRegion: 'lembah_kabut', targetX: 20, targetY: MAP_H - 3 },
      { id: 'p_des_can1', x: 0, y: 14, label: 'West to Crimson Canyon', targetRegion: 'ngarai_merah', targetX: MAP_W - 3, targetY: 14 },
      { id: 'p_des_can2', x: 0, y: 15, label: 'West to Crimson Canyon', targetRegion: 'ngarai_merah', targetX: MAP_W - 3, targetY: 15 },
      { id: 'p_des_cit1', x: 19, y: MAP_H - 1, label: 'Enter Sunken Citadel of Malakor (Lv. 20–36 · 30F)', targetRegion: 'benteng_tenggelam', targetX: 19, targetY: 2 },
      { id: 'p_des_cit2', x: 20, y: MAP_H - 1, label: 'Enter Sunken Citadel of Malakor (Lv. 20–36 · 30F)', targetRegion: 'benteng_tenggelam', targetX: 20, targetY: 2 },
      { id: 'p_des_crys1', x: MAP_W - 1, y: 14, label: 'East to Azure Crystal Basin', targetRegion: 'danau_kristal', targetX: 2, targetY: 14 },
      { id: 'p_des_crys2', x: MAP_W - 1, y: 15, label: 'East to Azure Crystal Basin', targetRegion: 'danau_kristal', targetX: 2, targetY: 15 },
    ],
    chests: [
      makeChest('ch_des_1', 31, 22, 'ancient', true),
      makeChest('ch_des_2', 5, 4, 'gold'),
      makeChest('ch_des_3', 35, 5, 'gold', true),
      makeChest('ch_des_4', 8, 25, 'silver'),
    ],
    resources: [
      { id: 'res_des_crys1', x: 29, y: 7, kind: 'obsidian_ore', name: 'Sunburst Aether Crystal', itemId: 'mat_mana_crystal', depletedTurns: 0 },
      { id: 'res_des_crys2', x: 34, y: 19, kind: 'obsidian_ore', name: 'Solar Obelisk Shard', itemId: 'mat_mana_crystal', depletedTurns: 0 },
      { id: 'res_des_ore1', x: 8, y: 18, kind: 'ore', name: 'Gilded Desert Ore', itemId: 'mat_iron_ore', depletedTurns: 0 },
      { id: 'res_des_herb1', x: 14, y: 7, kind: 'herb', name: 'Oasis Lotus Leaf', itemId: 'mat_herb', depletedTurns: 0 },
    ],
    torches: [
      { x: 18, y: 13, kind: 'campfire' },
      { x: 28, y: 18, kind: 'torch' },
      { x: 35, y: 18, kind: 'torch' },
      { x: 18, y: 27, kind: 'torch' },
      { x: 21, y: 27, kind: 'torch' },
    ],
    monsters: [spawnMonsterInstance('pharaoh_sentinel', 31, 21)],
    npcs: [],
    traps: [],
    spawnTable: ['dune_scorpion', 'sand_revenant', 'sand_gargoyle', 'dune_wyvern', 'canyon_wyvern'],
    bossTemplateId: 'pharaoh_sentinel',
    maxMonsters: 21,
    respawnTimer: 0,
  };

  populateRegionMonsters(region, 18);
  return region;
}

// =========================================================================
// 10 NEW OPEN-WORLD REGIONS (Lv. 17 -> Lv. 50)
// =========================================================================
function buildOpenWorldRegion(cfg: {
  id: RegionId;
  name: string;
  subtitle: string;
  dangerLevel: number;
  minLevel: number;
  maxLevel: number;
  biome: RegionState['biome'];
  borderTile: TileType;
  featureTile: TileType;
  decorTile: TileType;
  portals: { dir: 'N' | 'S' | 'W' | 'E'; label: string; targetRegion: RegionId; targetX: number; targetY: number }[];
  spawnTable: string[];
  bossId: string;
  eliteId?: string;
  chestTiers: [ChestTier, ChestTier, ChestTier, ChestTier];
  resources: { name: string; kind: RegionState['resources'][0]['kind']; itemId: string; x: number; y: number }[];
  style: 0 | 1 | 2 | 3;
}): RegionState {
  const tiles = makeGrid(cfg.biome === 'ruins' ? 'stone_floor' : 'grass');
  drawBorder(tiles, cfg.borderTile);
  fillRect(tiles, 1, 14, MAP_W - 2, 2, 'dirt');
  fillRect(tiles, 19, 1, 2, MAP_H - 2, 'dirt');

  if (cfg.style === 0) {
    // Twin lakes with bridges + stronghold in SE
    fillRect(tiles, 6, 4, 9, 6, cfg.featureTile);
    fillRect(tiles, 9, 4, 2, 6, 'bridge');
    fillRect(tiles, 25, 4, 9, 6, cfg.featureTile);
    fillRect(tiles, 29, 4, 2, 6, 'bridge');
    drawRoom(tiles, 26, 19, 10, 7, 'wall_stone', 'stone_floor', 26, 22);
    fillRect(tiles, 5, 19, 9, 6, 'stone_floor');
  } else if (cfg.style === 1) {
    // Highland plateau mesas & central bridge river
    fillRect(tiles, 6, 4, 8, 6, cfg.decorTile);
    fillRect(tiles, 26, 4, 8, 6, cfg.decorTile);
    fillRect(tiles, 5, 20, 9, 5, cfg.featureTile);
    fillRect(tiles, 9, 20, 2, 5, 'bridge');
    fillRect(tiles, 26, 19, 9, 6, 'stone_floor');
    tiles[19][26] = 'wall_obsidian'; tiles[19][34] = 'wall_obsidian';
    tiles[24][26] = 'wall_obsidian'; tiles[24][34] = 'wall_obsidian';
  } else if (cfg.style === 2) {
    // River/lava chasm running N-S with 3 crossings + sanctum
    fillRect(tiles, 12, 2, 3, MAP_H - 4, cfg.featureTile);
    fillRect(tiles, 12, 6, 3, 2, 'bridge');
    fillRect(tiles, 12, 14, 3, 2, 'bridge');
    fillRect(tiles, 12, 22, 3, 2, 'bridge');
    fillRect(tiles, 26, 18, 10, 8, 'stone_floor');
    tiles[18][26] = 'wall_stone'; tiles[18][35] = 'wall_stone';
    tiles[25][26] = 'wall_stone'; tiles[25][35] = 'wall_stone';
  } else {
    // Ancient starfall/void fortress with central courtyard
    fillRect(tiles, 4, 4, 10, 7, cfg.featureTile);
    fillRect(tiles, 26, 19, 10, 7, cfg.featureTile);
    fillRect(tiles, 8, 4, 2, 7, 'bridge');
    fillRect(tiles, 30, 19, 2, 7, 'bridge');
    drawRoom(tiles, 25, 4, 10, 8, 'wall_obsidian', 'stone_floor', 25, 8);
    fillRect(tiles, 5, 19, 10, 7, 'stone_floor');
  }

  // Scatter scenic decor safely away from crossroads
  const spots: [number, number][] = [
    [4, 11], [16, 5], [23, 5], [35, 11], [16, 24], [23, 24], [4, 17], [36, 17],
  ];
  spots.forEach(([x, y]) => {
    if (tiles[y][x] === 'grass' || tiles[y][x] === 'stone_floor') tiles[y][x] = cfg.decorTile;
  });

  const portals: RegionState['portals'] = [];
  cfg.portals.forEach((p, idx) => {
    if (p.dir === 'N') {
      tiles[0][19] = 'portal'; tiles[0][20] = 'portal';
      portals.push(
        { id: `p_${cfg.id}_${idx}a`, x: 19, y: 0, label: p.label, targetRegion: p.targetRegion, targetX: p.targetX, targetY: p.targetY },
        { id: `p_${cfg.id}_${idx}b`, x: 20, y: 0, label: p.label, targetRegion: p.targetRegion, targetX: Math.min(MAP_W - 2, p.targetX + 1), targetY: p.targetY }
      );
    } else if (p.dir === 'S') {
      tiles[MAP_H - 1][19] = 'portal'; tiles[MAP_H - 1][20] = 'portal';
      portals.push(
        { id: `p_${cfg.id}_${idx}a`, x: 19, y: MAP_H - 1, label: p.label, targetRegion: p.targetRegion, targetX: p.targetX, targetY: p.targetY },
        { id: `p_${cfg.id}_${idx}b`, x: 20, y: MAP_H - 1, label: p.label, targetRegion: p.targetRegion, targetX: Math.min(MAP_W - 2, p.targetX + 1), targetY: p.targetY }
      );
    } else if (p.dir === 'W') {
      tiles[14][0] = 'portal'; tiles[15][0] = 'portal';
      portals.push(
        { id: `p_${cfg.id}_${idx}a`, x: 0, y: 14, label: p.label, targetRegion: p.targetRegion, targetX: p.targetX, targetY: p.targetY },
        { id: `p_${cfg.id}_${idx}b`, x: 0, y: 15, label: p.label, targetRegion: p.targetRegion, targetX: p.targetX, targetY: Math.min(MAP_H - 2, p.targetY + 1) }
      );
    } else {
      tiles[14][MAP_W - 1] = 'portal'; tiles[15][MAP_W - 1] = 'portal';
      portals.push(
        { id: `p_${cfg.id}_${idx}a`, x: MAP_W - 1, y: 14, label: p.label, targetRegion: p.targetRegion, targetX: p.targetX, targetY: p.targetY },
        { id: `p_${cfg.id}_${idx}b`, x: MAP_W - 1, y: 15, label: p.label, targetRegion: p.targetRegion, targetX: p.targetX, targetY: Math.min(MAP_H - 2, p.targetY + 1) }
      );
    }
  });

  const bossCoords = cfg.style === 3 ? [30, 8] : [31, 22];
  const monsters: MonsterEntity[] = [spawnMonsterInstance(cfg.bossId, bossCoords[0], bossCoords[1])];
  if (cfg.eliteId) {
    monsters.push(spawnMonsterInstance(cfg.eliteId, 9, 22));
  }

  const region: RegionState = {
    id: cfg.id,
    name: cfg.name,
    subtitle: cfg.subtitle,
    dangerLevel: cfg.dangerLevel,
    minLevel: cfg.minLevel,
    maxLevel: cfg.maxLevel,
    dangerLabel: `Tier ${cfg.dangerLevel} · BOSS (Lv. ${cfg.minLevel}–${cfg.maxLevel})`,
    isSafeZone: false,
    biome: cfg.biome,
    width: MAP_W,
    height: MAP_H,
    tiles,
    explored: makeExplored(false),
    portals,
    chests: [
      makeChest(`ch_${cfg.id}_1`, 33, cfg.style === 3 ? 6 : 22, cfg.chestTiers[0], true),
      makeChest(`ch_${cfg.id}_2`, 6, 22, cfg.chestTiers[1]),
      makeChest(`ch_${cfg.id}_3`, 35, 3, cfg.chestTiers[2], true),
      makeChest(`ch_${cfg.id}_4`, 4, 26, cfg.chestTiers[3], true),
    ],
    resources: cfg.resources.map((r, i) => ({
      id: `res_${cfg.id}_${i}`,
      x: r.x,
      y: r.y,
      kind: r.kind,
      name: r.name,
      itemId: r.itemId,
      depletedTurns: 0,
    })),
    torches: [
      { x: 18, y: 13, kind: 'campfire' },
      { x: 28, y: 18, kind: 'torch' },
      { x: 22, y: 23, kind: 'campfire' },
    ],
    monsters,
    npcs: [],
    traps: [],
    spawnTable: cfg.spawnTable,
    bossTemplateId: cfg.bossId,
    maxMonsters: 22,
    respawnTimer: 0,
  };

  populateRegionMonsters(region, 18);
  return region;
}

// =========================================================================
// REMAINING 6 MULTI-FLOOR DUNGEONS (10F, 20F, 20F, 30F, 40F, 50F)
// =========================================================================
function buildSarangGoblin(): RegionState {
  return createDungeonRegion({
    id: 'sarang_goblin',
    dungeonName: 'Ironfang Goblin Warren',
    category: 'standard',
    maxFloors: 10,
    dangerLevel: 2,
    baseMinLevel: 4,
    baseMaxLevel: 10,
    biome: 'ruins',
    exitRegion: 'pantai_karang',
    exitX: 2,
    exitY: 14,
    spawnTable: ['goblin_scout', 'goblin_shaman', 'goblin_sapper', 'orc_marauder', 'dusk_bat'],
    bossPool: ['goblin_warlord'],
    miniBossPool: ['goblin_bruiser', 'bandit_chief'],
  });
}

function buildGuaVulkanik(): RegionState {
  return createDungeonRegion({
    id: 'gua_vulkanik',
    dungeonName: 'Ignis Volcanic Cavern',
    category: 'intermediate',
    maxFloors: 20,
    dangerLevel: 5,
    baseMinLevel: 16,
    baseMaxLevel: 26,
    biome: 'volcano',
    exitRegion: 'rawa_terkutuk',
    exitX: 19,
    exitY: MAP_H - 3,
    spawnTable: ['fire_salamander', 'ash_stalker', 'sand_gargoyle', 'dune_wyvern'],
    bossPool: ['obsidian_dragon', 'forge_colossus_boss'],
    miniBossPool: ['magma_golem', 'brimstone_drake'],
  });
}

function buildGuaKristal(): RegionState {
  return createDungeonRegion({
    id: 'gua_kristal',
    dungeonName: 'Prismatic Crystal Depths',
    category: 'intermediate',
    maxFloors: 20,
    dangerLevel: 6,
    baseMinLevel: 24,
    baseMaxLevel: 34,
    biome: 'ruins',
    exitRegion: 'danau_kristal',
    exitX: 19,
    exitY: MAP_H - 3,
    spawnTable: ['crystal_stalker', 'prism_mage', 'crystal_gargoyle', 'storm_wisp'],
    bossPool: ['pharaoh_sentinel', 'crystal_leviathan_boss'],
    miniBossPool: ['prism_golem', 'storm_giant'],
  });
}

function buildBentengTenggelam(): RegionState {
  return createDungeonRegion({
    id: 'benteng_tenggelam',
    dungeonName: 'Sunken Citadel of Malakor',
    category: 'high',
    maxFloors: 30,
    dangerLevel: 6,
    baseMinLevel: 20,
    baseMaxLevel: 36,
    biome: 'ruins',
    exitRegion: 'gurun_emas',
    exitX: 19,
    exitY: MAP_H - 3,
    spawnTable: ['sand_revenant', 'cinder_knight', 'blood_reaper', 'ruin_gargoyle', 'blood_bat'],
    bossPool: ['abyssal_sovereign', 'cinder_overlord_boss', 'sanguine_count_boss'],
    miniBossPool: ['citadel_warden', 'dread_treant'],
  });
}

function buildMenaraNaga(): RegionState {
  return createDungeonRegion({
    id: 'menara_naga',
    dungeonName: 'Dragonspire Obsidian Spire',
    category: 'high',
    maxFloors: 40,
    dangerLevel: 8,
    baseMinLevel: 30,
    baseMaxLevel: 44,
    biome: 'volcano',
    exitRegion: 'puncak_naga',
    exitX: MAP_W - 3,
    exitY: 14,
    spawnTable: ['sky_wyrmling', 'elder_wyvern', 'pyre_warlock', 'cinder_knight', 'crystal_gargoyle'],
    bossPool: ['obsidian_dragon', 'forge_colossus_boss', 'obsidian_wyrm_boss', 'umbral_archon_boss'],
    miniBossPool: ['caldera_titan', 'drake_champion', 'shadow_executioner'],
  });
}

function buildLabirinAbadi(): RegionState {
  return createDungeonRegion({
    id: 'labirin_abadi',
    dungeonName: 'Abyssal Labyrinth of Eternity',
    category: 'endgame',
    maxFloors: 50,
    dangerLevel: 10,
    baseMinLevel: 36,
    baseMaxLevel: 50,
    biome: 'ruins',
    exitRegion: 'gerbang_kehampaan',
    exitX: 19,
    exitY: MAP_H - 3,
    spawnTable: ['astral_sentinel', 'starfall_caster', 'void_knight', 'chaos_archmage', 'void_mimic', 'blood_bat'],
    bossPool: ['sanguine_count_boss', 'obsidian_wyrm_boss', 'umbral_archon_boss', 'star_emperor_boss', 'eternal_sovereign_boss'],
    miniBossPool: ['drake_champion', 'shadow_executioner', 'celestial_golem', 'void_behemoth'],
  });
}

export function createInitialRegions(): Record<RegionId, RegionState> {
  const allRegions: Record<RegionId, RegionState> = {
    desa_awal: buildDesaAwal(),
    padang_rumput: buildPadangRumput(),
    pantai_karang: buildPantaiKarang(),
    hutan_kegelapan: buildHutanKegelapan(),
    lembah_kabut: buildLembahKabut(),
    ngarai_merah: buildNgaraiMerah(),
    rawa_terkutuk: buildRawaTerkutuk(),
    dataran_salju: buildDataranSalju(),
    gurun_emas: buildGurunEmas(),

    // 10 NEW Open-World Regions (Lv. 17 -> Lv. 50)
    hutan_zamrud: buildOpenWorldRegion({
      id: 'hutan_zamrud', name: 'Emerald Canopy Wilds', subtitle: 'Ancient Timberland · Wild Hives & Druid Glades',
      dangerLevel: 5, minLevel: 17, maxLevel: 22, biome: 'forest',
      borderTile: 'tree_dark', featureTile: 'water', decorTile: 'tree', style: 0,
      portals: [
        { dir: 'W', label: 'West to Silver Mist Valley', targetRegion: 'lembah_kabut', targetX: MAP_W - 3, targetY: 14 },
        { dir: 'N', label: 'North to Stormpeak Highlands', targetRegion: 'pegunungan_badai', targetX: 19, targetY: MAP_H - 3 },
        { dir: 'S', label: 'South to Azure Crystal Basin', targetRegion: 'danau_kristal', targetX: 19, targetY: 2 },
        { dir: 'E', label: 'East to Crimson Bloodwood', targetRegion: 'hutan_darah', targetX: 2, targetY: 14 },
      ],
      spawnTable: ['thorn_boar', 'canopy_druid', 'canopy_myconid', 'briar_treant'], bossId: 'emerald_warden_boss', eliteId: 'moss_titan',
      chestTiers: ['gold', 'silver', 'gold', 'ancient'],
      resources: [
        { name: 'Emerald Wild Hive', kind: 'berry', itemId: 'mat_honey', x: 14, y: 11 },
        { name: 'Canopy Spice Bush', kind: 'herb', itemId: 'mat_spice', x: 24, y: 12 },
        { name: 'Giant Canopy Herb', kind: 'herb', itemId: 'mat_herb', x: 16, y: 20 },
        { name: 'Ancient Ironwood', kind: 'berry', itemId: 'mat_wood_plank', x: 23, y: 21 },
      ],
    }),
    pegunungan_badai: buildOpenWorldRegion({
      id: 'pegunungan_badai', name: 'Stormpeak Highlands', subtitle: 'Thunder-Swept Ridges & Storm Giant Crags',
      dangerLevel: 6, minLevel: 20, maxLevel: 26, biome: 'snow',
      borderTile: 'rock', featureTile: 'water', decorTile: 'rock', style: 1,
      portals: [
        { dir: 'W', label: 'West to Northern Frostlands', targetRegion: 'dataran_salju', targetX: MAP_W - 3, targetY: 14 },
        { dir: 'S', label: 'South to Emerald Canopy Wilds', targetRegion: 'hutan_zamrud', targetX: 19, targetY: 2 },
        { dir: 'E', label: 'East to Dragonspine Summit', targetRegion: 'puncak_naga', targetX: 2, targetY: 14 },
      ],
      spawnTable: ['storm_harpy', 'tempest_wolf', 'storm_wisp', 'snow_harpy'], bossId: 'thunder_lord_boss', eliteId: 'storm_giant',
      chestTiers: ['ancient', 'gold', 'gold', 'silver'],
      resources: [
        { name: 'Storm-Charged Crystal', kind: 'obsidian_ore', itemId: 'mat_mana_crystal', x: 23, y: 11 },
        { name: 'Alpine Iron Seam', kind: 'ore', itemId: 'mat_iron_ore', x: 16, y: 11 },
        { name: 'Frostberry Shrub', kind: 'berry', itemId: 'food_berry', x: 16, y: 21 },
        { name: 'Highland Spice Root', kind: 'herb', itemId: 'mat_spice', x: 24, y: 20 },
      ],
    }),
    danau_kristal: buildOpenWorldRegion({
      id: 'danau_kristal', name: 'Azure Crystal Basin', subtitle: 'Glittering Lagoons & Prismatic Caverns',
      dangerLevel: 6, minLevel: 24, maxLevel: 29, biome: 'coast',
      borderTile: 'rock', featureTile: 'water', decorTile: 'rock', style: 2,
      portals: [
        { dir: 'W', label: 'West to Sunscorched Dunes', targetRegion: 'gurun_emas', targetX: MAP_W - 3, targetY: 14 },
        { dir: 'N', label: 'North to Emerald Canopy Wilds', targetRegion: 'hutan_zamrud', targetX: 19, targetY: MAP_H - 3 },
        { dir: 'E', label: 'East to Starfall Plateau', targetRegion: 'dataran_bintang', targetX: 2, targetY: 14 },
        { dir: 'S', label: 'Enter Prismatic Crystal Depths (Lv. 24–34 · 20F)', targetRegion: 'gua_kristal', targetX: 19, targetY: 2 },
      ],
      spawnTable: ['crystal_stalker', 'prism_mage', 'crystal_gargoyle', 'storm_wisp'], bossId: 'crystal_leviathan_boss', eliteId: 'prism_golem',
      chestTiers: ['ancient', 'gold', 'gold', 'ancient'],
      resources: [
        { name: 'Azure Prism Cluster', kind: 'obsidian_ore', itemId: 'mat_mana_crystal', x: 22, y: 10 },
        { name: 'Basin Aether Crystal', kind: 'obsidian_ore', itemId: 'mat_mana_crystal', x: 24, y: 19 },
        { name: 'Shoreline Wild Hive', kind: 'berry', itemId: 'mat_honey', x: 8, y: 18 },
        { name: 'Crystal-Laced Ore', kind: 'ore', itemId: 'mat_obsidian', x: 17, y: 23 },
      ],
    }),
    lembah_abu: buildOpenWorldRegion({
      id: 'lembah_abu', name: 'Ashen Wastes', subtitle: 'Scorched Badlands · Cinder Knights & Brimstone Drakes',
      dangerLevel: 7, minLevel: 28, maxLevel: 34, biome: 'canyon',
      borderTile: 'rock', featureTile: 'lava', decorTile: 'rock', style: 1,
      portals: [
        { dir: 'N', label: 'North to Crimson Canyon', targetRegion: 'ngarai_merah', targetX: 19, targetY: MAP_H - 3 },
        { dir: 'E', label: 'East to Cursed Mire', targetRegion: 'rawa_terkutuk', targetX: 2, targetY: 14 },
        { dir: 'S', label: "South to Titan's Caldera", targetRegion: 'kawah_titan', targetX: 19, targetY: 2 },
      ],
      spawnTable: ['ash_stalker', 'cinder_knight', 'dune_wyvern', 'sand_gargoyle'], bossId: 'cinder_overlord_boss', eliteId: 'brimstone_drake',
      chestTiers: ['ancient', 'gold', 'ancient', 'gold'],
      resources: [
        { name: 'Charred Obsidian Vein', kind: 'ore', itemId: 'mat_obsidian', x: 16, y: 11 },
        { name: 'Ember Spice Shrub', kind: 'herb', itemId: 'mat_spice', x: 24, y: 11 },
        { name: 'Ashen Bone Deposit', kind: 'obsidian_ore', itemId: 'mat_bone_shard', x: 16, y: 20 },
        { name: 'Cinder Crystal Shard', kind: 'obsidian_ore', itemId: 'mat_mana_crystal', x: 23, y: 21 },
      ],
    }),
    hutan_darah: buildOpenWorldRegion({
      id: 'hutan_darah', name: 'Crimson Bloodwood', subtitle: 'Scarlet Canopy · Vampire Estates & Dread Treants',
      dangerLevel: 7, minLevel: 32, maxLevel: 38, biome: 'swamp',
      borderTile: 'tree_dark', featureTile: 'swamp_water', decorTile: 'tree_dark', style: 0,
      portals: [
        { dir: 'W', label: 'West to Emerald Canopy Wilds', targetRegion: 'hutan_zamrud', targetX: MAP_W - 3, targetY: 14 },
        { dir: 'N', label: 'North to Dragonspine Summit', targetRegion: 'puncak_naga', targetX: 19, targetY: MAP_H - 3 },
        { dir: 'S', label: 'South to Starfall Plateau', targetRegion: 'dataran_bintang', targetX: 19, targetY: 2 },
        { dir: 'E', label: 'East to Umbral Riftlands', targetRegion: 'lembah_bayangan', targetX: 2, targetY: 14 },
      ],
      spawnTable: ['blood_reaper', 'crimson_vampire', 'blood_bat', 'marsh_leech_bat'], bossId: 'sanguine_count_boss', eliteId: 'dread_treant',
      chestTiers: ['ancient', 'ancient', 'gold', 'ancient'],
      resources: [
        { name: 'Bloodcap Shroom', kind: 'swamp_herb', itemId: 'mat_swamp_shroom', x: 16, y: 11 },
        { name: 'Crimson Honey Nest', kind: 'berry', itemId: 'mat_honey', x: 23, y: 12 },
        { name: 'Darkwood Timber', kind: 'berry', itemId: 'mat_wood_plank', x: 15, y: 21 },
        { name: 'Sanguine Crystal', kind: 'obsidian_ore', itemId: 'mat_mana_crystal', x: 24, y: 20 },
      ],
    }),
    kawah_titan: buildOpenWorldRegion({
      id: 'kawah_titan', name: "Titan's Caldera", subtitle: 'Molten Forge Basin of Titan Hephaestos',
      dangerLevel: 8, minLevel: 34, maxLevel: 40, biome: 'volcano',
      borderTile: 'wall_obsidian', featureTile: 'lava', decorTile: 'rock', style: 2,
      portals: [
        { dir: 'N', label: 'North to Ashen Wastes', targetRegion: 'lembah_abu', targetX: 19, targetY: MAP_H - 3 },
        { dir: 'E', label: 'East to Starfall Plateau', targetRegion: 'dataran_bintang', targetX: 19, targetY: MAP_H - 3 },
      ],
      spawnTable: ['molten_stalker', 'pyre_warlock', 'cinder_knight', 'fire_salamander'], bossId: 'forge_colossus_boss', eliteId: 'caldera_titan',
      chestTiers: ['ancient', 'ancient', 'gold', 'ancient'],
      resources: [
        { name: 'Titan Obsidian Seam', kind: 'ore', itemId: 'mat_obsidian', x: 22, y: 11 },
        { name: 'Pyre Spice Cluster', kind: 'herb', itemId: 'mat_spice', x: 17, y: 20 },
        { name: 'Magma Core Crystal', kind: 'obsidian_ore', itemId: 'mat_mana_crystal', x: 24, y: 22 },
      ],
    }),
    puncak_naga: buildOpenWorldRegion({
      id: 'puncak_naga', name: 'Dragonspine Summit', subtitle: 'Volcanic Dragon Roosts & Gateway to the 40F Spire',
      dangerLevel: 8, minLevel: 36, maxLevel: 42, biome: 'volcano',
      borderTile: 'wall_obsidian', featureTile: 'lava', decorTile: 'rock', style: 1,
      portals: [
        { dir: 'W', label: 'West to Stormpeak Highlands', targetRegion: 'pegunungan_badai', targetX: MAP_W - 3, targetY: 14 },
        { dir: 'S', label: 'South to Crimson Bloodwood', targetRegion: 'hutan_darah', targetX: 19, targetY: 2 },
        { dir: 'E', label: 'Enter Dragonspire Obsidian Spire (Lv. 30–44 · 40F)', targetRegion: 'menara_naga', targetX: 19, targetY: 2 },
      ],
      spawnTable: ['sky_wyrmling', 'elder_wyvern', 'dune_wyvern', 'storm_harpy'], bossId: 'obsidian_wyrm_boss', eliteId: 'drake_champion',
      chestTiers: ['ancient', 'ancient', 'ancient', 'gold'],
      resources: [
        { name: 'Dragonscale Obsidian', kind: 'ore', itemId: 'mat_obsidian', x: 16, y: 11 },
        { name: 'Wyrmfire Crystal', kind: 'obsidian_ore', itemId: 'mat_mana_crystal', x: 24, y: 11 },
        { name: 'Summit Pepper Spice', kind: 'herb', itemId: 'mat_spice', x: 16, y: 22 },
      ],
    }),
    lembah_bayangan: buildOpenWorldRegion({
      id: 'lembah_bayangan', name: 'Umbral Riftlands', subtitle: 'Twilight Chasms · Necromancer Citadels',
      dangerLevel: 9, minLevel: 38, maxLevel: 44, biome: 'mist',
      borderTile: 'wall_obsidian', featureTile: 'swamp_water', decorTile: 'tree_dark', style: 3,
      portals: [
        { dir: 'W', label: 'West to Crimson Bloodwood', targetRegion: 'hutan_darah', targetX: MAP_W - 3, targetY: 14 },
        { dir: 'S', label: 'South to Threshold of the Void', targetRegion: 'gerbang_kehampaan', targetX: 19, targetY: 2 },
      ],
      spawnTable: ['umbral_assassin', 'rift_necromancer', 'blood_bat', 'crimson_vampire'], bossId: 'umbral_archon_boss', eliteId: 'shadow_executioner',
      chestTiers: ['ancient', 'ancient', 'ancient', 'gold'],
      resources: [
        { name: 'Umbral Soul Crystal', kind: 'obsidian_ore', itemId: 'mat_mana_crystal', x: 16, y: 11 },
        { name: 'Rift Bone Pillar', kind: 'ore', itemId: 'mat_bone_shard', x: 23, y: 16 },
        { name: 'Nightshade Mire Cap', kind: 'swamp_herb', itemId: 'mat_swamp_shroom', x: 15, y: 22 },
      ],
    }),
    dataran_bintang: buildOpenWorldRegion({
      id: 'dataran_bintang', name: 'Starfall Plateau', subtitle: 'Meteor-Scarred Astral Plains & Starforged Guardians',
      dangerLevel: 9, minLevel: 40, maxLevel: 46, biome: 'mist',
      borderTile: 'rock', featureTile: 'water', decorTile: 'rock', style: 0,
      portals: [
        { dir: 'W', label: 'West to Azure Crystal Basin', targetRegion: 'danau_kristal', targetX: MAP_W - 3, targetY: 14 },
        { dir: 'N', label: 'North to Crimson Bloodwood', targetRegion: 'hutan_darah', targetX: 19, targetY: MAP_H - 3 },
        { dir: 'S', label: "South to Titan's Caldera", targetRegion: 'kawah_titan', targetX: MAP_W - 3, targetY: 14 },
        { dir: 'E', label: 'East to Threshold of the Void', targetRegion: 'gerbang_kehampaan', targetX: 2, targetY: 14 },
      ],
      spawnTable: ['astral_sentinel', 'starfall_caster', 'crystal_gargoyle', 'storm_wisp'], bossId: 'star_emperor_boss', eliteId: 'celestial_golem',
      chestTiers: ['ancient', 'ancient', 'ancient', 'ancient'],
      resources: [
        { name: 'Starfall Aether Node', kind: 'obsidian_ore', itemId: 'mat_mana_crystal', x: 16, y: 11 },
        { name: 'Meteor Obsidian Chunk', kind: 'ore', itemId: 'mat_obsidian', x: 24, y: 11 },
        { name: 'Celestial Wild Honey', kind: 'berry', itemId: 'mat_honey', x: 16, y: 21 },
        { name: 'Starbloom Spice', kind: 'herb', itemId: 'mat_spice', x: 23, y: 21 },
      ],
    }),
    gerbang_kehampaan: buildOpenWorldRegion({
      id: 'gerbang_kehampaan', name: 'Threshold of the Void', subtitle: 'Endgame Frontier (Lv. 44–50) · Gate to the 50F Labyrinth',
      dangerLevel: 10, minLevel: 44, maxLevel: 50, biome: 'ruins',
      borderTile: 'wall_obsidian', featureTile: 'lava', decorTile: 'wall_obsidian', style: 3,
      portals: [
        { dir: 'W', label: 'West to Starfall Plateau', targetRegion: 'dataran_bintang', targetX: MAP_W - 3, targetY: 14 },
        { dir: 'N', label: 'North to Umbral Riftlands', targetRegion: 'lembah_bayangan', targetX: 19, targetY: MAP_H - 3 },
        { dir: 'S', label: 'Enter Abyssal Labyrinth of Eternity (Lv. 36–50 · 50F)', targetRegion: 'labirin_abadi', targetX: 19, targetY: 2 },
      ],
      spawnTable: ['void_knight', 'chaos_archmage', 'void_mimic', 'astral_sentinel'], bossId: 'eternal_sovereign_boss', eliteId: 'void_behemoth',
      chestTiers: ['ancient', 'ancient', 'ancient', 'ancient'],
      resources: [
        { name: 'Void-Tempered Obsidian', kind: 'ore', itemId: 'mat_obsidian', x: 16, y: 11 },
        { name: 'Eternal Aether Crystal', kind: 'obsidian_ore', itemId: 'mat_mana_crystal', x: 23, y: 16 },
        { name: 'Abyssal Spice Pod', kind: 'herb', itemId: 'mat_spice', x: 16, y: 22 },
      ],
    }),

    // 7 Multi-Floor Dungeons (10F, 10F, 20F, 20F, 30F, 40F, 50F)
    sarang_goblin: buildSarangGoblin(),
    reruntuhan_kuno: buildReruntuhanKuno(),
    gua_vulkanik: buildGuaVulkanik(),
    gua_kristal: buildGuaKristal(),
    benteng_tenggelam: buildBentengTenggelam(),
    menara_naga: buildMenaraNaga(),
    labirin_abadi: buildLabirinAbadi(),
  };

  Object.values(allRegions).forEach((reg) => {
    seedProceduralRegionResources(reg, false);
  });

  // Guarantee every NPC across all regions stands on a clean, tree-free dedicated post
  for (const reg of Object.values(allRegions)) {
    ensureDedicatedNpcPosts(reg);
  }

  return allRegions;
}

function ensureDedicatedNpcPosts(region: RegionState): void {
  if (!region.npcs || region.npcs.length === 0) return;
  const h = region.height;
  const w = region.width;

  for (const npc of region.npcs) {
    const nx = Math.round(npc.x);
    const ny = Math.round(npc.y);

    // Clear all trees & rocks around every NPC (including 2 tiles south where tall canopies overlap sprites!)
    for (let dy = -1; dy <= 2; dy++) {
      for (let dx = -2; dx <= 2; dx++) {
        const tx = nx + dx;
        const ty = ny + dy;
        if (tx <= 0 || tx >= w - 1 || ty <= 0 || ty >= h - 1) continue;
        const t = region.tiles[ty]?.[tx];
        if (t === 'tree' || t === 'tree_dark' || t === 'rock') {
          region.tiles[ty][tx] = region.biome === 'coast' ? 'dirt' : 'grass';
        }
      }
    }

    // Give stationary outdoor NPCs a dedicated wooden or stone post floor pad + warm lantern
    if (!npc.roams && nx > 1 && nx < w - 2 && ny > 1 && ny < h - 2) {
      const centerTile = region.tiles[ny]?.[nx];
      if (centerTile !== 'wood_floor' && centerTile !== 'stone_floor') {
        const postTile: TileType =
          npc.role === 'tavern_keeper' || npc.role === 'adventurer' || region.biome === 'coast'
            ? 'wood_floor'
            : 'stone_floor';
        for (let dy = -1; dy <= 1; dy++) {
          for (let dx = -1; dx <= 1; dx++) {
            const tx = nx + dx;
            const ty = ny + dy;
            const cur = region.tiles[ty]?.[tx];
            if (cur === 'grass' || cur === 'dirt') {
              region.tiles[ty][tx] = postTile;
            }
          }
        }
      }
      const hasNearbyLight = region.torches.some((t) => Math.hypot(t.x - nx, t.y - ny) <= 2.6);
      if (!hasNearbyLight) {
        const lx = Math.max(1, Math.min(w - 2, nx - 1));
        const ly = Math.max(1, Math.min(h - 2, ny - 1));
        region.torches.push({ x: lx, y: ly, kind: 'torch' });
      }
    }
  }
}

export function createGuildBoardQuests(): Quest[] {
  return [
    {
      id: 'q_slime_hunt',
      title: 'Clearing the Meadows',
      description: 'Defeat Meadow Slimes disrupting trade wagons along Whispering Meadows.',
      type: 'hunt',
      targetId: 'slime_green',
      targetName: 'Meadow Slime',
      regionHint: 'Whispering Meadows',
      required: 4,
      progress: 0,
      completed: false,
      claimed: false,
      rewardGold: 85,
      rewardExp: 90,
      rewardJobExp: 70,
      rewardItemId: 'key_bronze',
    },
    {
      id: 'q_coast_corsairs',
      title: 'Raiders of Sunbreak Coast',
      description: 'Drive back Sunbreak Corsairs plundering the northern wooden piers.',
      type: 'hunt',
      targetId: 'coast_corsair',
      targetName: 'Sunbreak Corsair',
      regionHint: 'Sunbreak Coast',
      required: 4,
      progress: 0,
      completed: false,
      claimed: false,
      rewardGold: 135,
      rewardExp: 145,
      rewardJobExp: 110,
      rewardItemId: 'key_bronze',
    },
    {
      id: 'q_goblin_warlord',
      title: 'Tenth Floor of Ironfang',
      description: 'Reach Floor 10 of Ironfang Goblin Warren and defeat Goblin Warlord Grimgor.',
      type: 'hunt',
      targetId: 'goblin_warlord',
      targetName: 'Goblin Warlord Grimgor',
      regionHint: 'Ironfang Goblin Warren (F10)',
      required: 1,
      progress: 0,
      completed: false,
      claimed: false,
      rewardGold: 320,
      rewardExp: 360,
      rewardJobExp: 260,
      rewardItemId: 'key_silver',
    },
    {
      id: 'q_bandit_bounty',
      title: 'Woodland Bandit Bounty',
      description: 'Track down Woodland Bandits prowling the Shadowed Woods to keep roads safe.',
      type: 'hunt',
      targetId: 'forest_bandit',
      targetName: 'Woodland Bandit',
      regionHint: 'Shadowed Woods',
      required: 4,
      progress: 0,
      completed: false,
      claimed: false,
      rewardGold: 165,
      rewardExp: 190,
      rewardJobExp: 140,
      rewardItemId: 'key_silver',
    },
    {
      id: 'q_canyon_wyverns',
      title: 'Wings Over Crimson Canyon',
      description: 'Hunt Canyon Wyverns nesting above the red-rock gorges of Crimson Canyon.',
      type: 'hunt',
      targetId: 'canyon_wyvern',
      targetName: 'Canyon Wyvern',
      regionHint: 'Crimson Canyon',
      required: 3,
      progress: 0,
      completed: false,
      claimed: false,
      rewardGold: 260,
      rewardExp: 290,
      rewardJobExp: 220,
      rewardItemId: 'key_silver',
    },
    {
      id: 'q_treasure_hunter',
      title: 'Relic Seeker of Valdris',
      description: 'Discover and unlock 3 treasure chests anywhere in the realm.',
      type: 'chest',
      targetId: 'any_chest',
      targetName: 'Treasure Chest',
      regionHint: 'Any Region',
      required: 3,
      progress: 0,
      completed: false,
      claimed: false,
      rewardGold: 140,
      rewardExp: 130,
      rewardJobExp: 100,
      rewardItemId: 'util_lockpick',
    },
    {
      id: 'q_swamp_shroom',
      title: 'Alchemist Mire Order',
      description: 'Gather 2 Luminous Mire Caps from the Cursed Mire for Guild research.',
      type: 'gather',
      targetId: 'mat_swamp_shroom',
      targetName: 'Luminous Mire Cap',
      regionHint: 'Cursed Mire',
      required: 2,
      progress: 0,
      completed: false,
      claimed: false,
      rewardGold: 220,
      rewardExp: 240,
      rewardJobExp: 180,
      rewardItemId: 'key_gold',
    },
    {
      id: 'q_dragon_slayer',
      title: 'Legend of the Obsidian Dragon',
      description: 'Slay the Obsidian Dragon Ignis on Floor 10 of Ignis Volcanic Cavern.',
      type: 'hunt',
      targetId: 'obsidian_dragon',
      targetName: 'Obsidian Dragon Ignis',
      regionHint: 'Ignis Volcanic Cavern (F10)',
      required: 1,
      progress: 0,
      completed: false,
      claimed: false,
      rewardGold: 950,
      rewardExp: 1100,
      rewardJobExp: 800,
      rewardItemId: 'key_ancient',
    },
    {
      id: 'q_storm_lord',
      title: 'Tempest of Stormpeak',
      description: 'Defeat Stormlord Voltaris atop the lightning-swept Stormpeak Highlands.',
      type: 'hunt',
      targetId: 'thunder_lord_boss',
      targetName: 'Stormlord Voltaris',
      regionHint: 'Stormpeak Highlands',
      required: 1,
      progress: 0,
      completed: false,
      claimed: false,
      rewardGold: 1650,
      rewardExp: 2400,
      rewardJobExp: 1700,
      rewardItemId: 'key_ancient',
    },
    {
      id: 'q_crystal_archon',
      title: 'Heart of the Crystal Depths',
      description: 'Vanquish Crystal Archon Aetheria in Azure Crystal Basin or Prismatic Crystal Depths F20.',
      type: 'hunt',
      targetId: 'crystal_leviathan_boss',
      targetName: 'Crystal Archon Aetheria',
      regionHint: 'Azure Crystal Basin / Crystal Depths F20',
      required: 1,
      progress: 0,
      completed: false,
      claimed: false,
      rewardGold: 2600,
      rewardExp: 4200,
      rewardJobExp: 3000,
      rewardItemId: 'food_dragon_roast',
    },
    {
      id: 'q_elder_wyrm',
      title: 'Sovereign of Dragonspine',
      description: 'Slay Crimson Elder Wyrm Drakonis at Dragonspine Summit or Obsidian Spire F30.',
      type: 'hunt',
      targetId: 'obsidian_wyrm_boss',
      targetName: 'Crimson Elder Wyrm Drakonis',
      regionHint: 'Dragonspine Summit / Obsidian Spire F30',
      required: 1,
      progress: 0,
      completed: false,
      claimed: false,
      rewardGold: 4800,
      rewardExp: 8500,
      rewardJobExp: 6200,
      rewardItemId: 'drink_astral_elixir',
    },
    {
      id: 'q_eternal_sovereign',
      title: 'Apex of the Fifty Floors (Lv. 50)',
      description: 'Conquer Eternal Void Sovereign Xaroth at Threshold of the Void or Floor 50 of Abyssal Labyrinth.',
      type: 'hunt',
      targetId: 'eternal_sovereign_boss',
      targetName: 'Eternal Void Sovereign Xaroth',
      regionHint: 'Threshold of the Void / Abyssal Labyrinth F50',
      required: 1,
      progress: 0,
      completed: false,
      claimed: false,
      rewardGold: 10000,
      rewardExp: 18000,
      rewardJobExp: 12000,
      rewardItemId: 'key_ancient',
    },
  ];
}
