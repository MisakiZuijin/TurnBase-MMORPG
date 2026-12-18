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

export const MAP_W = 28;
export const MAP_H = 22;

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

function drawRoom(grid: TileType[][], x: number, y: number, w: number, h: number, wall: TileType, floor: TileType, doorX: number, doorY: number) {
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
    tile === 'swamp_water' ||
    tile === 'bridge' ||
    tile === 'trap_spike' ||
    tile === 'portal'
  );
}

let mobUid = 1;
export function spawnMonsterInstance(templateId: string, x: number, y: number): MonsterEntity {
  const tpl = MONSTER_TEMPLATES[templateId];
  return {
    id: `mob_${templateId}_${mobUid++}_${Math.floor(Math.random() * 999)}`,
    templateId,
    name: tpl.name,
    spriteKey: tpl.spriteKey,
    x,
    y,
    vx: x,
    vy: y,
    level: tpl.level,
    tier: tpl.tier,
    ai: tpl.ai,
    hp: tpl.maxHp,
    maxHp: tpl.maxHp,
    atk: tpl.atk,
    mag: tpl.mag,
    def: tpl.def,
    agi: tpl.agi,
    range: tpl.range,
    isUndead: tpl.isUndead,
    statuses: [],
    alerted: false,
    skillCooldown: 0,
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

function populateRegionMonsters(region: RegionState, count: number) {
  let attempts = 0;
  while (region.monsters.length < count && attempts < 300) {
    attempts++;
    const x = 3 + Math.floor(Math.random() * (MAP_W - 6));
    const y = 3 + Math.floor(Math.random() * (MAP_H - 6));
    if (!isTileWalkable(region.tiles[y][x])) continue;
    if (region.tiles[y][x] === 'portal') continue;
    if (region.portals.some((p) => Math.hypot(p.x - x, p.y - y) < 4)) continue;
    if (region.monsters.some((m) => m.x === x && m.y === y)) continue;
    if (region.chests.some((c) => c.x === x && c.y === y)) continue;
    if (region.torches.some((t) => t.x === x && t.y === y)) continue;
    const tplId = region.spawnTable[Math.floor(Math.random() * region.spawnTable.length)];
    region.monsters.push(spawnMonsterInstance(tplId, x, y));
  }
}

function buildDesaAwal(): RegionState {
  const tiles = makeGrid('grass');
  // Stone perimeter wall with East & South gates
  fillRect(tiles, 0, 0, MAP_W, 1, 'wall_stone');
  fillRect(tiles, 0, MAP_H - 1, MAP_W, 1, 'wall_stone');
  fillRect(tiles, 0, 0, 1, MAP_H, 'wall_stone');
  fillRect(tiles, MAP_W - 1, 0, 1, MAP_H, 'wall_stone');

  // Cobblestone plaza & roads
  fillRect(tiles, 10, 8, 8, 6, 'stone_floor');
  fillRect(tiles, 13, 1, 2, MAP_H - 2, 'dirt');
  fillRect(tiles, 1, 10, MAP_W - 2, 2, 'dirt');

  // Buildings:
  // 1. Penginapan (Top-Left)
  drawRoom(tiles, 2, 2, 8, 6, 'wall_wood', 'wood_floor', 6, 7);
  // 2. Guild Petualang (Top-Right)
  drawRoom(tiles, 18, 2, 8, 6, 'wall_stone', 'stone_floor', 21, 7);
  // 3. Pandai Besi (Bottom-Left)
  drawRoom(tiles, 2, 14, 8, 6, 'wall_stone', 'stone_floor', 6, 14);
  // 4. Toko Ramuan & Bekal (Bottom-Right)
  drawRoom(tiles, 18, 14, 8, 6, 'wall_wood', 'wood_floor', 21, 14);

  // Decorative trees & pond
  tiles[3][11] = 'tree';
  tiles[4][16] = 'tree';
  tiles[17][11] = 'tree';
  tiles[18][16] = 'tree';
  fillRect(tiles, 11, 15, 2, 2, 'water');

  // Portals
  tiles[10][MAP_W - 1] = 'portal';
  tiles[11][MAP_W - 1] = 'portal';
  tiles[MAP_H - 1][13] = 'portal';
  tiles[MAP_H - 1][14] = 'portal';

  const npcs: NpcEntity[] = [
    {
      id: 'npc_inn', name: 'Bram si Pemilik Penginapan', title: 'Penginapan Fajar Hangat', role: 'innkeeper',
      spriteKey: 'npc_innkeeper', x: 5, y: 4, level: 5, hp: 100, maxHp: 100, atk: 5, def: 5, range: 1,
      dialogue: ['Selamat datang di Penginapan Fajar Hangat! Istirahat sejenak akan memulihkan seluruh tenaga, Lapar, dan Hausmu.'],
    },
    {
      id: 'npc_guild', name: 'Komandan Eldrin', title: 'Kepala Guild Petualang', role: 'guild_master',
      spriteKey: 'npc_guild', x: 21, y: 4, level: 20, hp: 300, maxHp: 300, atk: 30, def: 20, range: 1,
      dialogue: ['Guild Valdris selalu terbuka bagi petualang pemberani. Cek Papan Misi atau pelajari Job baru di sini!'],
    },
    {
      id: 'npc_smith', name: 'Empu Torin', title: 'Pandai Besi Valdris', role: 'blacksmith',
      spriteKey: 'npc_blacksmith', x: 5, y: 17, level: 15, hp: 200, maxHp: 200, atk: 24, def: 18, range: 1,
      dialogue: ['Baja yang baik menyelamatkan nyawa di Reruntuhan Kuno. Mau membeli senjata atau memperbaiki zirahmu?'],
    },
    {
      id: 'npc_merch', name: 'Nyonya Lyra', title: 'Toko Ramuan & Bekal', role: 'merchant',
      spriteKey: 'npc_merchant', x: 21, y: 17, level: 10, hp: 140, maxHp: 140, atk: 10, def: 10, range: 1,
      dialogue: ['Jangan pernah pergi jauh tanpa kantung air, roti, penawar racun, dan kawat lockpick!'],
    },
    {
      id: 'npc_equip_merch', name: 'Saudagar Garen', title: 'Pedagang Perlengkapan', role: 'equip_merchant',
      spriteKey: 'npc_merchant', x: 16, y: 9, level: 12, hp: 160, maxHp: 160, atk: 14, def: 12, range: 1,
      dialogue: ['Selamat datang di Kios Perlengkapan! Aku menjual dan membeli segala jenis senjata, zirah, helm, sepatu, dan aksesori sesuai Grade Level dan Job-mu.'],
    },
    {
      id: 'adv_alden', name: 'Alden', title: 'Ksatria Pengelana (Lv. 3)', role: 'adventurer', jobId: 'knight',
      spriteKey: 'job_knight', x: 11, y: 9, level: 3, hp: 120, maxHp: 120, atk: 18, def: 14, range: 1,
      recruitCost: 60, roams: true,
      dialogue: ['Aku baru saja kembali dari Padang Rumput Berbisik. Raja Slime mulai meresahkan warga!', 'Kalau butuh perisai di garis depan, aku bisa bergabung ke partymu.'],
    },
    {
      id: 'adv_sera', name: 'Sera', title: 'Pemanah Bayangan (Lv. 4)', role: 'adventurer', jobId: 'ranger',
      spriteKey: 'job_ranger', x: 16, y: 12, level: 4, hp: 98, maxHp: 98, atk: 22, def: 9, range: 4,
      recruitCost: 85, roams: true,
      dialogue: ['Bandit Rimba menyembunyikan banyak Peti Perak di kedalaman Hutan Kegelapan.', 'Panahku siap melindungimu dari jarak jauh jika kita satu party.'],
    },
    {
      id: 'adv_mira', name: 'Mira', title: 'Pendeta Keliling (Lv. 5)', role: 'adventurer', jobId: 'cleric',
      spriteKey: 'job_cleric', x: 15, y: 8, level: 5, hp: 110, maxHp: 110, atk: 19, def: 12, range: 3,
      recruitCost: 100, roams: true,
      dialogue: ['Aura kutukan dari Reruntuhan Kuno makin pekat akhir-akhir ini. Semoga cahaya menyertai langkahmu!'],
    },
  ];

  const torches: TorchProp[] = [
    { x: 13, y: 10, kind: 'campfire' },
    { x: 9, y: 8, kind: 'torch' },
    { x: 18, y: 8, kind: 'torch' },
    { x: 9, y: 13, kind: 'torch' },
    { x: 18, y: 13, kind: 'torch' },
  ];

  return {
    id: 'desa_awal',
    name: 'Desa Valdris',
    subtitle: 'Ibu Kota Kecil · Zona Aman',
    dangerLevel: 0,
    minLevel: 1,
    maxLevel: 99,
    dangerLabel: 'Zona Aman (Lv. 1+)',
    isSafeZone: true,
    biome: 'town',
    width: MAP_W,
    height: MAP_H,
    tiles,
    explored: makeExplored(true),
    portals: [
      { id: 'p_desa_meadow', x: MAP_W - 1, y: 10, label: 'Ke Padang Rumput Berbisik', targetRegion: 'padang_rumput', targetX: 2, targetY: 10 },
      { id: 'p_desa_meadow2', x: MAP_W - 1, y: 11, label: 'Ke Padang Rumput Berbisik', targetRegion: 'padang_rumput', targetX: 2, targetY: 11 },
      { id: 'p_desa_forest', x: 13, y: MAP_H - 1, label: 'Ke Hutan Kegelapan', targetRegion: 'hutan_kegelapan', targetX: 13, targetY: 2 },
      { id: 'p_desa_forest2', x: 14, y: MAP_H - 1, label: 'Ke Hutan Kegelapan', targetRegion: 'hutan_kegelapan', targetX: 14, targetY: 2 },
    ],
    chests: [makeChest('ch_desa_1', 3, 12, 'wood')],
    resources: [
      { id: 'res_desa_herb', x: 11, y: 18, kind: 'herb', name: 'Kebun Herbal Desa', itemId: 'mat_herb', depletedTurns: 0 },
    ],
    torches,
    monsters: [],
    npcs,
    traps: [],
    spawnTable: [],
    maxMonsters: 0,
    respawnTimer: 0,
  };
}

function buildPadangRumput(): RegionState {
  const tiles = makeGrid('grass');
  // Outer trees border
  for (let x = 0; x < MAP_W; x++) {
    tiles[0][x] = 'tree';
    tiles[MAP_H - 1][x] = 'tree';
  }
  for (let y = 0; y < MAP_H; y++) {
    tiles[y][0] = 'tree';
    tiles[y][MAP_W - 1] = 'tree';
  }

  // Dirt paths
  fillRect(tiles, 1, 10, MAP_W - 2, 2, 'dirt');
  fillRect(tiles, 13, 10, 2, MAP_H - 11, 'dirt');

  // River with wooden bridge
  fillRect(tiles, 18, 1, 2, MAP_H - 2, 'water');
  fillRect(tiles, 18, 10, 2, 2, 'bridge');
  fillRect(tiles, 18, 4, 2, 1, 'bridge');

  // Scattered trees & rocks
  const trees = [[5, 4], [6, 4], [8, 3], [11, 6], [14, 3], [22, 4], [24, 6], [6, 15], [9, 17], [22, 16], [24, 14]];
  trees.forEach(([x, y]) => { tiles[y][x] = 'tree'; });
  const rocks = [[12, 4], [15, 7], [23, 8], [7, 18]];
  rocks.forEach(([x, y]) => { tiles[y][x] = 'rock'; });

  // Portals
  tiles[10][0] = 'portal';
  tiles[11][0] = 'portal';
  tiles[MAP_H - 1][13] = 'portal';
  tiles[MAP_H - 1][14] = 'portal';
  tiles[10][MAP_W - 1] = 'portal';
  tiles[11][MAP_W - 1] = 'portal';

  const region: RegionState = {
    id: 'padang_rumput',
    name: 'Padang Rumput Berbisik',
    subtitle: 'Tier 1 · Zona Pemula (Lv. 1–3)',
    dangerLevel: 1,
    minLevel: 1,
    maxLevel: 3,
    dangerLabel: 'Tier 1 · Pemula (Lv. 1-3)',
    isSafeZone: false,
    biome: 'meadow',
    width: MAP_W,
    height: MAP_H,
    tiles,
    explored: makeExplored(false),
    portals: [
      { id: 'p_m_desa1', x: 0, y: 10, label: 'Kembali ke Desa Valdris', targetRegion: 'desa_awal', targetX: MAP_W - 3, targetY: 10 },
      { id: 'p_m_desa2', x: 0, y: 11, label: 'Kembali ke Desa Valdris', targetRegion: 'desa_awal', targetX: MAP_W - 3, targetY: 11 },
      { id: 'p_m_forest1', x: 13, y: MAP_H - 1, label: 'Ke Hutan Kegelapan', targetRegion: 'hutan_kegelapan', targetX: 24, targetY: 3 },
      { id: 'p_m_forest2', x: 14, y: MAP_H - 1, label: 'Ke Hutan Kegelapan', targetRegion: 'hutan_kegelapan', targetX: 24, targetY: 4 },
      { id: 'p_m_mist1', x: MAP_W - 1, y: 10, label: 'Ke Lembah Kabut Perak', targetRegion: 'lembah_kabut', targetX: 2, targetY: 10 },
      { id: 'p_m_mist2', x: MAP_W - 1, y: 11, label: 'Ke Lembah Kabut Perak', targetRegion: 'lembah_kabut', targetX: 2, targetY: 11 },
    ],
    chests: [
      makeChest('ch_meadow_1', 4, 3, 'wood'),
      makeChest('ch_meadow_2', 24, 3, 'bronze'),
      makeChest('ch_meadow_3', 24, 18, 'bronze', true),
    ],
    resources: [
      { id: 'res_m_1', x: 5, y: 7, kind: 'berry', name: 'Semak Beri Liar', itemId: 'food_berry', depletedTurns: 0 },
      { id: 'res_m_2', x: 10, y: 5, kind: 'herb', name: 'Rumpun Herbal', itemId: 'mat_herb', depletedTurns: 0 },
      { id: 'res_m_3', x: 22, y: 13, kind: 'berry', name: 'Semak Beri Timur', itemId: 'food_berry', depletedTurns: 0 },
      { id: 'res_m_4', x: 15, y: 6, kind: 'ore', name: 'Batu Bijih Besi', itemId: 'mat_iron_ore', depletedTurns: 0 },
    ],
    torches: [
      { x: 9, y: 12, kind: 'campfire' },
      { x: 17, y: 9, kind: 'torch' },
    ],
    monsters: [spawnMonsterInstance('slime_king', 23, 5)],
    npcs: [
      {
        id: 'adv_doran', name: 'Doran', title: 'Penyihir Muda (Lv. 4)', role: 'adventurer', jobId: 'mage',
        spriteKey: 'job_mage', x: 10, y: 13, level: 4, hp: 90, maxHp: 90, atk: 24, def: 8, range: 4,
        recruitCost: 80, roams: true,
        dialogue: ['Hati-hati di seberang jembatan sungai, Raja Slime sering muncul di sebelah timur laut!'],
      },
    ],
    traps: [],
    spawnTable: ['slime_green', 'slime_green', 'wild_wolf', 'goblin_scout'],
    bossTemplateId: 'slime_king',
    maxMonsters: 9,
    respawnTimer: 0,
  };

  populateRegionMonsters(region, 8);
  return region;
}

function buildHutanKegelapan(): RegionState {
  const tiles = makeGrid('grass');
  for (let x = 0; x < MAP_W; x++) {
    tiles[0][x] = 'tree_dark';
    tiles[MAP_H - 1][x] = 'tree_dark';
  }
  for (let y = 0; y < MAP_H; y++) {
    tiles[y][0] = 'tree_dark';
    tiles[y][MAP_W - 1] = 'tree_dark';
  }

  // Dense dark woods clusters creating winding trails
  fillRect(tiles, 3, 3, 6, 4, 'tree_dark');
  fillRect(tiles, 4, 4, 4, 2, 'dirt'); // secret bandit clearing
  tiles[6][5] = 'dirt';

  fillRect(tiles, 18, 6, 6, 5, 'tree_dark');
  fillRect(tiles, 7, 12, 5, 5, 'tree_dark');
  fillRect(tiles, 16, 15, 7, 4, 'tree_dark');
  fillRect(tiles, 18, 16, 3, 2, 'stone_floor'); // hidden chest alcove
  tiles[15][19] = 'dirt';

  // Winding path
  fillRect(tiles, 13, 1, 2, 10, 'dirt');
  fillRect(tiles, 13, 10, 12, 2, 'dirt');
  fillRect(tiles, 23, 2, 2, 9, 'dirt');
  fillRect(tiles, 13, 11, 2, 10, 'dirt');

  // Portals
  tiles[0][13] = 'portal';
  tiles[0][14] = 'portal';
  tiles[3][MAP_W - 1] = 'portal';
  tiles[4][MAP_W - 1] = 'portal';
  tiles[MAP_H - 1][13] = 'portal';
  tiles[MAP_H - 1][14] = 'portal';

  const region: RegionState = {
    id: 'hutan_kegelapan',
    name: 'Hutan Kegelapan',
    subtitle: 'Tier 2 · Zona Menengah (Lv. 4–7)',
    dangerLevel: 2,
    minLevel: 4,
    maxLevel: 7,
    dangerLabel: 'Tier 2 · Sedang (Lv. 4-7)',
    isSafeZone: false,
    biome: 'forest',
    width: MAP_W,
    height: MAP_H,
    tiles,
    explored: makeExplored(false),
    portals: [
      { id: 'p_f_desa1', x: 13, y: 0, label: 'Kembali ke Desa Valdris', targetRegion: 'desa_awal', targetX: 13, targetY: MAP_H - 3 },
      { id: 'p_f_desa2', x: 14, y: 0, label: 'Kembali ke Desa Valdris', targetRegion: 'desa_awal', targetX: 14, targetY: MAP_H - 3 },
      { id: 'p_f_meadow1', x: MAP_W - 1, y: 3, label: 'Ke Padang Rumput Berbisik', targetRegion: 'padang_rumput', targetX: 13, targetY: MAP_H - 3 },
      { id: 'p_f_meadow2', x: MAP_W - 1, y: 4, label: 'Ke Padang Rumput Berbisik', targetRegion: 'padang_rumput', targetX: 14, targetY: MAP_H - 3 },
      { id: 'p_f_ruins1', x: 13, y: MAP_H - 1, label: 'Masuk Reruntuhan Kuno', targetRegion: 'reruntuhan_kuno', targetX: 13, targetY: 2 },
      { id: 'p_f_ruins2', x: 14, y: MAP_H - 1, label: 'Masuk Reruntuhan Kuno', targetRegion: 'reruntuhan_kuno', targetX: 14, targetY: 2 },
    ],
    chests: [
      makeChest('ch_forest_1', 5, 4, 'bronze', true),
      makeChest('ch_forest_2', 19, 17, 'silver', true),
      makeChest('ch_forest_3', 3, 18, 'silver'),
    ],
    resources: [
      { id: 'res_f_1', x: 10, y: 5, kind: 'herb', name: 'Herbal Rimba', itemId: 'mat_herb', depletedTurns: 0 },
      { id: 'res_f_2', x: 4, y: 10, kind: 'berry', name: 'Beri Gelap', itemId: 'food_berry', depletedTurns: 0 },
      { id: 'res_f_3', x: 25, y: 15, kind: 'ore', name: 'Urat Besi Hutan', itemId: 'mat_iron_ore', depletedTurns: 0 },
    ],
    torches: [
      { x: 12, y: 9, kind: 'campfire' },
      { x: 12, y: 19, kind: 'torch' },
      { x: 15, y: 19, kind: 'torch' },
    ],
    monsters: [spawnMonsterInstance('bandit_chief', 6, 5)],
    npcs: [
      {
        id: 'adv_vex', name: 'Vex', title: 'Pembunuh Bayaran (Lv. 7)', role: 'adventurer', jobId: 'rogue',
        spriteKey: 'job_rogue', x: 11, y: 8, level: 7, hp: 135, maxHp: 135, atk: 30, def: 12, range: 1,
        recruitCost: 130, roams: true,
        dialogue: ['Aku mencium bau Peti Perak di celah pepohonan selatan. Jangan sampai kena jebakan!'],
      },
    ],
    traps: [],
    spawnTable: ['forest_bandit', 'bandit_archer', 'giant_spider'],
    bossTemplateId: 'bandit_chief',
    maxMonsters: 10,
    respawnTimer: 0,
  };

  populateRegionMonsters(region, 9);
  return region;
}

function buildReruntuhanKuno(): RegionState {
  const tiles = makeGrid('wall_stone');
  // Main dungeon halls & chambers
  fillRect(tiles, 11, 1, 6, 6, 'stone_floor'); // Entrance hall
  fillRect(tiles, 3, 3, 8, 5, 'stone_floor'); // West crypt
  fillRect(tiles, 17, 3, 8, 5, 'stone_floor'); // East library
  fillRect(tiles, 12, 7, 4, 7, 'stone_floor'); // Central corridor
  fillRect(tiles, 4, 11, 8, 6, 'stone_floor'); // SW trap room
  fillRect(tiles, 16, 11, 9, 6, 'stone_floor'); // SE treasure vault
  fillRect(tiles, 9, 15, 10, 5, 'stone_floor'); // Boss sanctum

  // Connect corridors cleanly
  fillRect(tiles, 10, 5, 2, 2, 'stone_floor');
  fillRect(tiles, 16, 5, 2, 2, 'stone_floor');
  fillRect(tiles, 11, 13, 2, 2, 'stone_floor');
  fillRect(tiles, 15, 13, 2, 2, 'stone_floor');
  fillRect(tiles, 20, 17, 7, 2, 'stone_floor');

  // Pillars & spike traps
  tiles[13][6] = 'wall_stone';
  tiles[13][9] = 'wall_stone';
  tiles[8][13] = 'trap_spike';
  tiles[9][14] = 'trap_spike';
  tiles[14][7] = 'trap_spike';
  tiles[14][18] = 'trap_spike';

  // Portals: North -> Hutan Kegelapan, South Stairs -> Lantai 2
  tiles[0][13] = 'portal';
  tiles[0][14] = 'portal';
  tiles[MAP_H - 1][13] = 'portal';
  tiles[MAP_H - 1][14] = 'portal';
  tiles[MAP_H - 2][13] = 'stone_floor';
  tiles[MAP_H - 2][14] = 'stone_floor';

  const region: RegionState = {
    id: 'reruntuhan_kuno',
    name: 'Reruntuhan Kuno · Lt. 1',
    subtitle: 'Dungeon Lantai 1/3 · Serambi Makam (Lv. 8–10)',
    dangerLevel: 3,
    minLevel: 8,
    maxLevel: 10,
    dangerLabel: 'Dungeon Lt. 1/3 · Lv. 8-10',
    isSafeZone: false,
    biome: 'ruins',
    dungeonName: 'Reruntuhan Kuno',
    dungeonFloor: 1,
    dungeonMaxFloors: 3,
    width: MAP_W,
    height: MAP_H,
    tiles,
    explored: makeExplored(false),
    portals: [
      { id: 'p_r1_forest1', x: 13, y: 0, label: 'Keluar ke Hutan Kegelapan', targetRegion: 'hutan_kegelapan', targetX: 13, targetY: MAP_H - 3 },
      { id: 'p_r1_forest2', x: 14, y: 0, label: 'Keluar ke Hutan Kegelapan', targetRegion: 'hutan_kegelapan', targetX: 14, targetY: MAP_H - 3 },
      { id: 'p_r1_f2a', x: 13, y: MAP_H - 1, label: 'Tangga Turun ke Lantai 2', targetRegion: 'reruntuhan_lt2', targetX: 13, targetY: 2 },
      { id: 'p_r1_f2b', x: 14, y: MAP_H - 1, label: 'Tangga Turun ke Lantai 2', targetRegion: 'reruntuhan_lt2', targetX: 14, targetY: 2 },
    ],
    chests: [
      makeChest('ch_ruins_1', 4, 4, 'silver', true),
      makeChest('ch_ruins_2', 23, 4, 'silver', true),
      makeChest('ch_ruins_3', 23, 13, 'gold', true),
    ],
    resources: [
      { id: 'res_r_1', x: 5, y: 15, kind: 'ore', name: 'Bijih Besi Kuno', itemId: 'mat_iron_ore', depletedTurns: 0 },
    ],
    torches: [
      { x: 11, y: 2, kind: 'torch' },
      { x: 16, y: 2, kind: 'torch' },
      { x: 12, y: 11, kind: 'campfire' },
      { x: 11, y: 18, kind: 'torch' },
      { x: 16, y: 18, kind: 'torch' },
    ],
    monsters: [],
    npcs: [],
    traps: [],
    spawnTable: ['skeleton_warrior', 'ancient_lich'],
    maxMonsters: 9,
    respawnTimer: 0,
  };

  populateRegionMonsters(region, 8);
  return region;
}

function buildReruntuhanLt2(): RegionState {
  const tiles = makeGrid('wall_stone');
  fillRect(tiles, 11, 1, 6, 5, 'stone_floor'); // Stairs from Floor 1
  fillRect(tiles, 3, 6, 22, 4, 'stone_floor'); // Wide ritual gallery
  fillRect(tiles, 3, 10, 6, 8, 'stone_floor'); // West chamber
  fillRect(tiles, 19, 10, 6, 8, 'stone_floor'); // East chamber
  fillRect(tiles, 9, 14, 10, 6, 'stone_floor'); // Lower altar hall

  // Pillars & traps
  tiles[7][8] = 'wall_stone';
  tiles[7][19] = 'wall_stone';
  tiles[8][13] = 'trap_spike';
  tiles[8][14] = 'trap_spike';
  tiles[13][5] = 'trap_spike';
  tiles[13][22] = 'trap_spike';

  // Stairs Up (Floor 1) & Down (Floor 3)
  tiles[0][13] = 'portal';
  tiles[0][14] = 'portal';
  tiles[MAP_H - 1][13] = 'portal';
  tiles[MAP_H - 1][14] = 'portal';
  tiles[MAP_H - 2][13] = 'stone_floor';
  tiles[MAP_H - 2][14] = 'stone_floor';

  const region: RegionState = {
    id: 'reruntuhan_lt2',
    name: 'Reruntuhan Kuno · Lt. 2',
    subtitle: 'Dungeon Lantai 2/3 · Ruang Ritual (Lv. 10–12)',
    dangerLevel: 3,
    minLevel: 10,
    maxLevel: 12,
    dangerLabel: 'Dungeon Lt. 2/3 · Lv. 10-12',
    isSafeZone: false,
    biome: 'ruins',
    dungeonName: 'Reruntuhan Kuno',
    dungeonFloor: 2,
    dungeonMaxFloors: 3,
    width: MAP_W,
    height: MAP_H,
    tiles,
    explored: makeExplored(false),
    portals: [
      { id: 'p_r2_up1', x: 13, y: 0, label: 'Tangga Naik ke Lantai 1', targetRegion: 'reruntuhan_kuno', targetX: 13, targetY: MAP_H - 3 },
      { id: 'p_r2_up2', x: 14, y: 0, label: 'Tangga Naik ke Lantai 1', targetRegion: 'reruntuhan_kuno', targetX: 14, targetY: MAP_H - 3 },
      { id: 'p_r2_dn1', x: 13, y: MAP_H - 1, label: 'Tangga Turun ke Lantai 3 (Boss)', targetRegion: 'reruntuhan_lt3', targetX: 13, targetY: 2 },
      { id: 'p_r2_dn2', x: 14, y: MAP_H - 1, label: 'Tangga Turun ke Lantai 3 (Boss)', targetRegion: 'reruntuhan_lt3', targetX: 14, targetY: 2 },
    ],
    chests: [
      makeChest('ch_r2_1', 4, 16, 'gold', true),
      makeChest('ch_r2_2', 23, 16, 'gold', true),
    ],
    resources: [
      { id: 'res_r2_1', x: 6, y: 7, kind: 'ore', name: 'Bijih Perak Makam', itemId: 'mat_iron_ore', depletedTurns: 0 },
    ],
    torches: [
      { x: 11, y: 3, kind: 'campfire' },
      { x: 5, y: 11, kind: 'torch' },
      { x: 22, y: 11, kind: 'torch' },
      { x: 11, y: 18, kind: 'crystal' },
      { x: 16, y: 18, kind: 'crystal' },
    ],
    monsters: [spawnMonsterInstance('crypt_sentinel', 14, 16)],
    npcs: [],
    traps: [],
    spawnTable: ['skeleton_warrior', 'ancient_lich', 'stone_guardian', 'crypt_sentinel'],
    maxMonsters: 10,
    respawnTimer: 0,
  };

  populateRegionMonsters(region, 8);
  return region;
}

function buildReruntuhanLt3(): RegionState {
  const tiles = makeGrid('wall_stone');
  fillRect(tiles, 11, 1, 6, 5, 'stone_floor'); // Stairs from Floor 2
  fillRect(tiles, 6, 6, 16, 13, 'stone_floor'); // Grand Boss Sanctum
  fillRect(tiles, 21, 14, 6, 3, 'stone_floor'); // Deep tunnel to Volcanic Cave

  // Sanctum pillars
  tiles[9][9] = 'wall_stone';
  tiles[9][18] = 'wall_stone';
  tiles[15][9] = 'wall_stone';
  tiles[15][18] = 'wall_stone';

  tiles[0][13] = 'portal';
  tiles[0][14] = 'portal';
  tiles[15][MAP_W - 1] = 'portal';
  tiles[16][MAP_W - 1] = 'portal';

  const region: RegionState = {
    id: 'reruntuhan_lt3',
    name: 'Reruntuhan Kuno · Lt. 3',
    subtitle: 'Dungeon Lantai 3/3 · Takhta Aldric (Lv. 12–14)',
    dangerLevel: 4,
    minLevel: 12,
    maxLevel: 14,
    dangerLabel: 'Dungeon Lt. 3/3 (BOSS) · Lv. 12-14',
    isSafeZone: false,
    biome: 'ruins',
    dungeonName: 'Reruntuhan Kuno',
    dungeonFloor: 3,
    dungeonMaxFloors: 3,
    width: MAP_W,
    height: MAP_H,
    tiles,
    explored: makeExplored(false),
    portals: [
      { id: 'p_r3_up1', x: 13, y: 0, label: 'Tangga Naik ke Lantai 2', targetRegion: 'reruntuhan_lt2', targetX: 13, targetY: MAP_H - 3 },
      { id: 'p_r3_up2', x: 14, y: 0, label: 'Tangga Naik ke Lantai 2', targetRegion: 'reruntuhan_lt2', targetX: 14, targetY: MAP_H - 3 },
      { id: 'p_r3_volc1', x: MAP_W - 1, y: 15, label: 'Terowongan ke Gua Vulkanik Lt. 1', targetRegion: 'gua_vulkanik', targetX: 2, targetY: 16 },
      { id: 'p_r3_volc2', x: MAP_W - 1, y: 16, label: 'Terowongan ke Gua Vulkanik Lt. 1', targetRegion: 'gua_vulkanik', targetX: 2, targetY: 17 },
    ],
    chests: [
      makeChest('ch_r3_1', 7, 17, 'gold', true),
      makeChest('ch_r3_2', 13, 18, 'ancient', true),
    ],
    resources: [],
    torches: [
      { x: 12, y: 4, kind: 'campfire' },
      { x: 8, y: 8, kind: 'crystal' },
      { x: 19, y: 8, kind: 'crystal' },
      { x: 8, y: 16, kind: 'torch' },
      { x: 19, y: 16, kind: 'torch' },
    ],
    monsters: [
      spawnMonsterInstance('cursed_knight_boss', 13, 13),
      spawnMonsterInstance('crypt_sentinel', 11, 13),
    ],
    npcs: [],
    traps: [],
    spawnTable: ['ancient_lich', 'stone_guardian', 'crypt_sentinel'],
    bossTemplateId: 'cursed_knight_boss',
    maxMonsters: 8,
    respawnTimer: 0,
  };

  populateRegionMonsters(region, 5);
  return region;
}

function buildLembahKabut(): RegionState {
  const tiles = makeGrid('grass');
  for (let x = 0; x < MAP_W; x++) {
    tiles[0][x] = 'tree_dark';
    tiles[MAP_H - 1][x] = 'tree_dark';
  }
  for (let y = 0; y < MAP_H; y++) {
    tiles[y][0] = 'tree_dark';
    tiles[y][MAP_W - 1] = 'tree_dark';
  }

  // Misty stone paths & lakes
  fillRect(tiles, 1, 10, MAP_W - 2, 2, 'dirt');
  fillRect(tiles, 13, 1, 2, 12, 'dirt');
  fillRect(tiles, 6, 4, 4, 4, 'water');
  fillRect(tiles, 18, 14, 5, 4, 'water');
  const rocks = [[5, 14], [9, 15], [17, 5], [22, 7], [21, 12], [11, 6]];
  rocks.forEach(([x, y]) => { tiles[y][x] = 'rock'; });

  // Portals: West -> Padang Rumput, East -> Rawa Terkutuk, North -> Dataran Salju
  tiles[10][0] = 'portal';
  tiles[11][0] = 'portal';
  tiles[10][MAP_W - 1] = 'portal';
  tiles[11][MAP_W - 1] = 'portal';
  tiles[0][13] = 'portal';
  tiles[0][14] = 'portal';

  const region: RegionState = {
    id: 'lembah_kabut',
    name: 'Lembah Kabut Perak',
    subtitle: 'Tier 2 · Lembah Berkabut (Lv. 5–7)',
    dangerLevel: 2,
    minLevel: 5,
    maxLevel: 7,
    dangerLabel: 'Tier 2 · Sedang (Lv. 5-7)',
    isSafeZone: false,
    biome: 'mist',
    width: MAP_W,
    height: MAP_H,
    tiles,
    explored: makeExplored(false),
    portals: [
      { id: 'p_lk_m1', x: 0, y: 10, label: 'Kembali ke Padang Rumput', targetRegion: 'padang_rumput', targetX: MAP_W - 3, targetY: 10 },
      { id: 'p_lk_m2', x: 0, y: 11, label: 'Kembali ke Padang Rumput', targetRegion: 'padang_rumput', targetX: MAP_W - 3, targetY: 11 },
      { id: 'p_lk_s1', x: MAP_W - 1, y: 10, label: 'Ke Rawa Terkutuk (Lv. 12+)', targetRegion: 'rawa_terkutuk', targetX: 2, targetY: 10 },
      { id: 'p_lk_s2', x: MAP_W - 1, y: 11, label: 'Ke Rawa Terkutuk (Lv. 12+)', targetRegion: 'rawa_terkutuk', targetX: 2, targetY: 11 },
      { id: 'p_lk_sn1', x: 13, y: 0, label: 'Ke Dataran Salju Utara (Lv. 13+)', targetRegion: 'dataran_salju', targetX: 13, targetY: MAP_H - 3 },
      { id: 'p_lk_sn2', x: 14, y: 0, label: 'Ke Dataran Salju Utara (Lv. 13+)', targetRegion: 'dataran_salju', targetX: 14, targetY: MAP_H - 3 },
    ],
    chests: [
      makeChest('ch_mist_1', 4, 17, 'bronze', true),
      makeChest('ch_mist_2', 24, 4, 'silver', true),
    ],
    resources: [
      { id: 'res_lk_1', x: 11, y: 4, kind: 'herb', name: 'Herbal Kabut Perak', itemId: 'mat_herb', depletedTurns: 0 },
      { id: 'res_lk_2', x: 8, y: 17, kind: 'ore', name: 'Batu Bijih Lembah', itemId: 'mat_iron_ore', depletedTurns: 0 },
    ],
    torches: [
      { x: 12, y: 9, kind: 'campfire' },
      { x: 20, y: 9, kind: 'crystal' },
    ],
    monsters: [],
    npcs: [],
    traps: [],
    spawnTable: ['mist_stalker', 'mist_wraith', 'bandit_archer'],
    maxMonsters: 9,
    respawnTimer: 0,
  };

  populateRegionMonsters(region, 8);
  return region;
}

function buildDataranSalju(): RegionState {
  const tiles = makeGrid('grass');
  for (let x = 0; x < MAP_W; x++) {
    tiles[0][x] = 'rock';
    tiles[MAP_H - 1][x] = 'rock';
  }
  for (let y = 0; y < MAP_H; y++) {
    tiles[y][0] = 'rock';
    tiles[y][MAP_W - 1] = 'rock';
  }

  // Frozen paths & icy lakes
  fillRect(tiles, 13, 4, 2, MAP_H - 5, 'stone_floor');
  fillRect(tiles, 6, 10, MAP_W - 7, 2, 'stone_floor');
  fillRect(tiles, 4, 4, 5, 4, 'water');
  fillRect(tiles, 19, 14, 5, 4, 'water');
  const rocks = [[8, 15], [10, 7], [18, 6], [22, 8], [6, 17]];
  rocks.forEach(([x, y]) => { tiles[y][x] = 'rock'; });

  // Portals: South -> Lembah Kabut, East -> Rawa Terkutuk
  tiles[MAP_H - 1][13] = 'portal';
  tiles[MAP_H - 1][14] = 'portal';
  tiles[10][MAP_W - 1] = 'portal';
  tiles[11][MAP_W - 1] = 'portal';

  const region: RegionState = {
    id: 'dataran_salju',
    name: 'Dataran Salju Utara',
    subtitle: 'Tier 4 · Zona Beku Ekstrem (Lv. 13–15)',
    dangerLevel: 4,
    minLevel: 13,
    maxLevel: 15,
    dangerLabel: 'Tier 4 · Sangat Bahaya (Lv. 13-15)',
    isSafeZone: false,
    biome: 'snow',
    width: MAP_W,
    height: MAP_H,
    tiles,
    explored: makeExplored(false),
    portals: [
      { id: 'p_sn_lk1', x: 13, y: MAP_H - 1, label: 'Kembali ke Lembah Kabut', targetRegion: 'lembah_kabut', targetX: 13, targetY: 2 },
      { id: 'p_sn_lk2', x: 14, y: MAP_H - 1, label: 'Kembali ke Lembah Kabut', targetRegion: 'lembah_kabut', targetX: 14, targetY: 2 },
      { id: 'p_sn_sw1', x: MAP_W - 1, y: 10, label: 'Ke Rawa Terkutuk', targetRegion: 'rawa_terkutuk', targetX: 15, targetY: 2 },
      { id: 'p_sn_sw2', x: MAP_W - 1, y: 11, label: 'Ke Rawa Terkutuk', targetRegion: 'rawa_terkutuk', targetX: 16, targetY: 2 },
    ],
    chests: [
      makeChest('ch_snow_1', 4, 15, 'gold', true),
      makeChest('ch_snow_2', 23, 4, 'ancient', true),
    ],
    resources: [
      { id: 'res_sn_1', x: 9, y: 4, kind: 'ore', name: 'Kristal Besi Beku', itemId: 'mat_iron_ore', depletedTurns: 0 },
      { id: 'res_sn_2', x: 20, y: 6, kind: 'herb', name: 'Herbal Salju Langka', itemId: 'mat_herb', depletedTurns: 0 },
    ],
    torches: [
      { x: 12, y: 17, kind: 'campfire' },
      { x: 14, y: 6, kind: 'crystal' },
      { x: 22, y: 5, kind: 'crystal' },
    ],
    monsters: [spawnMonsterInstance('frost_king', 14, 5)],
    npcs: [],
    traps: [],
    spawnTable: ['frost_wraith', 'frost_golem'],
    bossTemplateId: 'frost_king',
    maxMonsters: 9,
    respawnTimer: 0,
  };

  populateRegionMonsters(region, 7);
  return region;
}

function buildRawaTerkutuk(): RegionState {
  const tiles = makeGrid('swamp_water');
  // Outer dark trees
  for (let x = 0; x < MAP_W; x++) {
    tiles[0][x] = 'tree_dark';
    tiles[MAP_H - 1][x] = 'tree_dark';
  }
  for (let y = 0; y < MAP_H; y++) {
    tiles[y][0] = 'tree_dark';
    tiles[y][MAP_W - 1] = 'tree_dark';
  }

  // Dry islands & wooden walkways through poison swamp
  fillRect(tiles, 1, 9, 8, 4, 'dirt');
  fillRect(tiles, 8, 10, 6, 2, 'bridge');
  fillRect(tiles, 13, 6, 6, 9, 'dirt');
  fillRect(tiles, 19, 10, 5, 2, 'bridge');
  fillRect(tiles, 21, 3, 5, 6, 'dirt');
  fillRect(tiles, 14, 15, 4, 6, 'bridge');
  fillRect(tiles, 4, 3, 6, 4, 'dirt');
  fillRect(tiles, 4, 15, 6, 4, 'dirt');

  // Swamp trees
  tiles[5][15] = 'tree_dark';
  tiles[13][17] = 'tree_dark';
  tiles[4][24] = 'tree_dark';

  // Portals (West -> Lembah Kabut, North -> Dataran Salju, South -> Gua Vulkanik Lt. 1)
  tiles[10][0] = 'portal';
  tiles[11][0] = 'portal';
  tiles[0][15] = 'portal';
  tiles[0][16] = 'portal';
  fillRect(tiles, 15, 1, 2, 5, 'bridge');
  tiles[MAP_H - 1][15] = 'portal';
  tiles[MAP_H - 1][16] = 'portal';

  const region: RegionState = {
    id: 'rawa_terkutuk',
    name: 'Rawa Terkutuk',
    subtitle: 'Tier 4 · Zona Beracun (Lv. 12–15)',
    dangerLevel: 4,
    minLevel: 12,
    maxLevel: 15,
    dangerLabel: 'Tier 4 · Sangat Bahaya (Lv. 12-15)',
    isSafeZone: false,
    biome: 'swamp',
    width: MAP_W,
    height: MAP_H,
    tiles,
    explored: makeExplored(false),
    portals: [
      { id: 'p_s_mist1', x: 0, y: 10, label: 'Kembali ke Lembah Kabut', targetRegion: 'lembah_kabut', targetX: MAP_W - 3, targetY: 10 },
      { id: 'p_s_mist2', x: 0, y: 11, label: 'Kembali ke Lembah Kabut', targetRegion: 'lembah_kabut', targetX: MAP_W - 3, targetY: 11 },
      { id: 'p_s_snow1', x: 15, y: 0, label: 'Ke Dataran Salju Utara', targetRegion: 'dataran_salju', targetX: MAP_W - 3, targetY: 10 },
      { id: 'p_s_snow2', x: 16, y: 0, label: 'Ke Dataran Salju Utara', targetRegion: 'dataran_salju', targetX: MAP_W - 3, targetY: 11 },
      { id: 'p_s_volc1', x: 15, y: MAP_H - 1, label: 'Masuk Gua Vulkanik Lt. 1', targetRegion: 'gua_vulkanik', targetX: 15, targetY: 2 },
      { id: 'p_s_volc2', x: 16, y: MAP_H - 1, label: 'Masuk Gua Vulkanik Lt. 1', targetRegion: 'gua_vulkanik', targetX: 16, targetY: 2 },
    ],
    chests: [
      makeChest('ch_swamp_1', 5, 4, 'silver', true),
      makeChest('ch_swamp_2', 5, 17, 'gold', true),
      makeChest('ch_swamp_3', 24, 5, 'ancient', true),
    ],
    resources: [
      { id: 'res_s_1', x: 14, y: 7, kind: 'swamp_herb', name: 'Jamur Bercahaya', itemId: 'mat_swamp_shroom', depletedTurns: 0 },
      { id: 'res_s_2', x: 7, y: 17, kind: 'swamp_herb', name: 'Jamur Rawa Purba', itemId: 'mat_swamp_shroom', depletedTurns: 0 },
      { id: 'res_s_3', x: 22, y: 7, kind: 'swamp_herb', name: 'Jamur Alkemis Langka', itemId: 'mat_swamp_shroom', depletedTurns: 0 },
    ],
    torches: [
      { x: 6, y: 10, kind: 'campfire' },
      { x: 16, y: 10, kind: 'crystal' },
      { x: 22, y: 5, kind: 'crystal' },
    ],
    monsters: [spawnMonsterInstance('mire_queen', 23, 6)],
    npcs: [],
    traps: [],
    spawnTable: ['swamp_ghoul', 'swamp_witch'],
    bossTemplateId: 'mire_queen',
    maxMonsters: 9,
    respawnTimer: 0,
  };

  populateRegionMonsters(region, 8);
  return region;
}

function buildGuaVulkanik(): RegionState {
  const tiles = makeGrid('wall_obsidian');
  fillRect(tiles, 2, 2, 24, 18, 'stone_floor');
  fillRect(tiles, 7, 2, 3, 12, 'lava');
  fillRect(tiles, 18, 8, 3, 12, 'lava');
  fillRect(tiles, 10, 12, 8, 2, 'lava');
  fillRect(tiles, 7, 6, 3, 2, 'bridge');
  fillRect(tiles, 13, 12, 2, 2, 'bridge');
  fillRect(tiles, 18, 16, 3, 2, 'bridge');
  fillRect(tiles, 18, 5, 3, 2, 'stone_floor');

  tiles[4][13] = 'wall_obsidian';
  tiles[4][16] = 'wall_obsidian';
  tiles[16][5] = 'wall_obsidian';
  tiles[11][23] = 'wall_obsidian';

  // Portals: North -> Rawa, West -> Reruntuhan Lt. 3, South -> Gua Vulkanik Lt. 2
  tiles[0][15] = 'portal';
  tiles[0][16] = 'portal';
  tiles[16][0] = 'portal';
  tiles[17][0] = 'portal';
  tiles[MAP_H - 1][22] = 'portal';
  tiles[MAP_H - 1][23] = 'portal';
  tiles[1][15] = 'stone_floor';
  tiles[1][16] = 'stone_floor';
  tiles[16][1] = 'stone_floor';
  tiles[17][1] = 'stone_floor';
  tiles[MAP_H - 2][22] = 'stone_floor';
  tiles[MAP_H - 2][23] = 'stone_floor';

  const region: RegionState = {
    id: 'gua_vulkanik',
    name: 'Gua Vulkanik · Lt. 1',
    subtitle: 'Dungeon Lantai 1/2 · Terowongan Magma (Lv. 16–18)',
    dangerLevel: 5,
    minLevel: 16,
    maxLevel: 18,
    dangerLabel: 'Dungeon Lt. 1/2 · Lv. 16-18',
    isSafeZone: false,
    biome: 'volcano',
    dungeonName: 'Gua Vulkanik Ignis',
    dungeonFloor: 1,
    dungeonMaxFloors: 2,
    width: MAP_W,
    height: MAP_H,
    tiles,
    explored: makeExplored(false),
    portals: [
      { id: 'p_v_swamp1', x: 15, y: 0, label: 'Keluar ke Rawa Terkutuk', targetRegion: 'rawa_terkutuk', targetX: 15, targetY: MAP_H - 3 },
      { id: 'p_v_swamp2', x: 16, y: 0, label: 'Keluar ke Rawa Terkutuk', targetRegion: 'rawa_terkutuk', targetX: 16, targetY: MAP_H - 3 },
      { id: 'p_v_ruins1', x: 0, y: 16, label: 'Ke Reruntuhan Kuno Lt. 3', targetRegion: 'reruntuhan_lt3', targetX: MAP_W - 3, targetY: 15 },
      { id: 'p_v_ruins2', x: 0, y: 17, label: 'Ke Reruntuhan Kuno Lt. 3', targetRegion: 'reruntuhan_lt3', targetX: MAP_W - 3, targetY: 16 },
      { id: 'p_v1_dn1', x: 22, y: MAP_H - 1, label: 'Turun ke Lantai 2 (Kawah Naga)', targetRegion: 'gua_vulkanik_lt2', targetX: 13, targetY: 2 },
      { id: 'p_v1_dn2', x: 23, y: MAP_H - 1, label: 'Turun ke Lantai 2 (Kawah Naga)', targetRegion: 'gua_vulkanik_lt2', targetX: 14, targetY: 2 },
    ],
    chests: [
      makeChest('ch_volc_1', 4, 4, 'gold', true),
      makeChest('ch_volc_2', 24, 4, 'gold', true),
    ],
    resources: [
      { id: 'res_v_1', x: 4, y: 10, kind: 'obsidian_ore', name: 'Kristal Obsidian', itemId: 'mat_obsidian', depletedTurns: 0 },
      { id: 'res_v_2', x: 12, y: 8, kind: 'obsidian_ore', name: 'Bongkahan Obsidian', itemId: 'mat_obsidian', depletedTurns: 0 },
      { id: 'res_v_3', x: 23, y: 10, kind: 'obsidian_ore', name: 'Inti Obsidian', itemId: 'mat_obsidian', depletedTurns: 0 },
    ],
    torches: [
      { x: 4, y: 15, kind: 'campfire' },
      { x: 13, y: 5, kind: 'torch' },
      { x: 22, y: 18, kind: 'torch' },
    ],
    monsters: [],
    npcs: [],
    traps: [],
    spawnTable: ['fire_salamander', 'magma_golem'],
    maxMonsters: 8,
    respawnTimer: 0,
  };

  populateRegionMonsters(region, 7);
  return region;
}

function buildGuaVulkanikLt2(): RegionState {
  const tiles = makeGrid('wall_obsidian');
  fillRect(tiles, 10, 1, 8, 5, 'stone_floor'); // Entrance ledge
  fillRect(tiles, 4, 6, 20, 14, 'lava'); // Volcanic crater lake
  fillRect(tiles, 12, 6, 4, 3, 'bridge'); // Bridge to Boss Island
  fillRect(tiles, 7, 9, 14, 9, 'stone_floor'); // Obsidian Dragon Arena

  tiles[10][9] = 'wall_obsidian';
  tiles[10][18] = 'wall_obsidian';
  tiles[16][9] = 'wall_obsidian';
  tiles[16][18] = 'wall_obsidian';

  tiles[0][13] = 'portal';
  tiles[0][14] = 'portal';

  const region: RegionState = {
    id: 'gua_vulkanik_lt2',
    name: 'Gua Vulkanik · Lt. 2',
    subtitle: 'Dungeon Lantai 2/2 · Kawah Naga Ignis (Lv. 18–20)',
    dangerLevel: 5,
    minLevel: 18,
    maxLevel: 20,
    dangerLabel: 'Dungeon Lt. 2/2 (BOSS) · Lv. 18-20',
    isSafeZone: false,
    biome: 'volcano',
    dungeonName: 'Gua Vulkanik Ignis',
    dungeonFloor: 2,
    dungeonMaxFloors: 2,
    width: MAP_W,
    height: MAP_H,
    tiles,
    explored: makeExplored(false),
    portals: [
      { id: 'p_v2_up1', x: 13, y: 0, label: 'Tangga Naik ke Lantai 1', targetRegion: 'gua_vulkanik', targetX: 22, targetY: MAP_H - 3 },
      { id: 'p_v2_up2', x: 14, y: 0, label: 'Tangga Naik ke Lantai 1', targetRegion: 'gua_vulkanik', targetX: 23, targetY: MAP_H - 3 },
    ],
    chests: [
      makeChest('ch_v2_1', 8, 16, 'ancient', true),
      makeChest('ch_v2_2', 19, 16, 'ancient', true),
    ],
    resources: [
      { id: 'res_v2_1', x: 10, y: 12, kind: 'obsidian_ore', name: 'Inti Api Purba', itemId: 'mat_obsidian', depletedTurns: 0 },
    ],
    torches: [
      { x: 12, y: 3, kind: 'campfire' },
      { x: 10, y: 11, kind: 'torch' },
      { x: 17, y: 11, kind: 'torch' },
      { x: 10, y: 16, kind: 'torch' },
      { x: 17, y: 16, kind: 'torch' },
    ],
    monsters: [
      spawnMonsterInstance('obsidian_dragon', 13, 14),
      spawnMonsterInstance('magma_golem', 15, 13),
    ],
    npcs: [],
    traps: [],
    spawnTable: ['fire_salamander', 'magma_golem'],
    bossTemplateId: 'obsidian_dragon',
    maxMonsters: 6,
    respawnTimer: 0,
  };

  populateRegionMonsters(region, 3);
  return region;
}

export function createInitialRegions(): Record<RegionId, RegionState> {
  return {
    desa_awal: buildDesaAwal(),
    padang_rumput: buildPadangRumput(),
    hutan_kegelapan: buildHutanKegelapan(),
    lembah_kabut: buildLembahKabut(),
    reruntuhan_kuno: buildReruntuhanKuno(),
    reruntuhan_lt2: buildReruntuhanLt2(),
    reruntuhan_lt3: buildReruntuhanLt3(),
    rawa_terkutuk: buildRawaTerkutuk(),
    dataran_salju: buildDataranSalju(),
    gua_vulkanik: buildGuaVulkanik(),
    gua_vulkanik_lt2: buildGuaVulkanikLt2(),
  };
}

export function createGuildBoardQuests(): Quest[] {
  return [
    {
      id: 'q_slime_hunt',
      title: 'Pembersihan Padang Rumput',
      description: 'Kalahkan Slime Padang yang mengganggu jalur dagang di Padang Rumput Berbisik.',
      type: 'hunt',
      targetId: 'slime_green',
      targetName: 'Slime Padang',
      regionHint: 'Padang Rumput Berbisik',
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
      id: 'q_bandit_bounty',
      title: 'Sayembara Bandit Rimba',
      description: 'Tumpas para Bandit Rimba di Hutan Kegelapan untuk menjaga keamanan desa.',
      type: 'hunt',
      targetId: 'forest_bandit',
      targetName: 'Bandit Rimba',
      regionHint: 'Hutan Kegelapan',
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
      id: 'q_treasure_hunter',
      title: 'Pemburu Peti Valdris',
      description: 'Temukan dan buka 3 peti harta karun di wilayah mana pun.',
      type: 'chest',
      targetId: 'any_chest',
      targetName: 'Peti Harta Karun',
      regionHint: 'Semua Zona',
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
      title: 'Pesanan Alkemis Rawa',
      description: 'Kumpulkan 2 Jamur Bercahaya dari Rawa Terkutuk untuk penelitian Guild.',
      type: 'gather',
      targetId: 'mat_swamp_shroom',
      targetName: 'Jamur Bercahaya Rawa',
      regionHint: 'Rawa Terkutuk',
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
      title: 'Legenda Naga Obsidian',
      description: 'Taklukkan Naga Obsidian Ignis di kedalaman Gua Vulkanik Ignis.',
      type: 'hunt',
      targetId: 'obsidian_dragon',
      targetName: 'Naga Obsidian Ignis',
      regionHint: 'Gua Vulkanik Ignis',
      required: 1,
      progress: 0,
      completed: false,
      claimed: false,
      rewardGold: 800,
      rewardExp: 900,
      rewardJobExp: 650,
      rewardItemId: 'key_ancient',
    },
  ];
}
