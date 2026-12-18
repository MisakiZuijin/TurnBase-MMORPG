import {
  ActiveStatus,
  AllyEntity,
  BattleEncounter,
  BattleLogLine,
  ChestEntity,
  ChestTier,
  CraftingRecipe,
  EquipSlot,
  GameSaveData,
  ItemInstance,
  JobId,
  LifeSkillKey,
  LogEntry,
  MonsterEntity,
  NpcEntity,
  PartyTactic,
  PlayerState,
  Quest,
  RegionId,
  RegionState,
  ResourceNode,
  SkillDef,
  StatKey,
  StatusEffectType,
  VisualEffect,
  WeaponType,
  WorldState,
} from '../types/game';
import { getArmorAffinity, getWeaponAffinity, JOB_LIST, JOBS } from '../data/jobs';
import { createItemInstance, ITEM_TEMPLATES, RARITY_CONFIG, rollRarity } from '../data/items';
import { MONSTER_TEMPLATES } from '../data/monsters';
import { createGuildBoardQuests, createInitialRegions, isTileWalkable, MAP_H, MAP_W, spawnMonsterInstance } from '../data/regions';
import { audio } from './audio';

export const SAVE_STORAGE_KEY = 'kronik_valdris_save_v1';

export interface GameBundle {
  player: PlayerState;
  world: WorldState;
}

export interface FxSink {
  floatText: (x: number, y: number, text: string, color: string, isCrit?: boolean) => void;
  vfx: (x: number, y: number, kind: VisualEffect['kind'], color: string, radius?: number) => void;
  shake: (intensity: number) => void;
}

export interface DerivedStats {
  str: number;
  dex: number;
  int: number;
  vit: number;
  agi: number;
  wis: number;
  luk: number;
  atk: number;
  mag: number;
  def: number;
  critChance: number;
  dodgeChance: number;
  maxHp: number;
  maxMp: number;
  maxStamina: number;
  attackRange: number;
  weaponType?: WeaponType;
  affinityLabel: string;
  affinityStatus: 'optimal' | 'compatible' | 'penalty';
  gearPenalties: string[];
  isHungry: boolean;
  isThirsty: boolean;
}

let logIdCounter = 1;
export function makeLog(turn: number, text: string, category: LogEntry['category']): LogEntry {
  return {
    id: `log_${Date.now().toString(36)}_${logIdCounter++}`,
    turn,
    text,
    category,
  };
}

export function pushLog(world: WorldState, text: string, category: LogEntry['category']) {
  world.actionLog = [makeLog(world.turn, text, category), ...world.actionLog].slice(0, 45);
}

export function pushWorldFeed(world: WorldState, text: string) {
  world.worldFeed = [makeLog(world.turn, text, 'world'), ...world.worldFeed].slice(0, 20);
}

export function hasPassive(player: PlayerState, jobId: JobId): boolean {
  // Active job passive is active once job level >= 2, OR if equipped in cross-class slots
  if (player.activeJob === jobId && player.jobProgress[jobId].level >= 2) return true;
  return player.equippedPassives.includes(jobId);
}

export function getStatusPower(statuses: ActiveStatus[], type: StatusEffectType): number {
  const s = statuses.find((st) => st.type === type);
  return s ? s.power : 0;
}

export function hasStatus(statuses: ActiveStatus[], type: StatusEffectType): boolean {
  return statuses.some((st) => st.type === type);
}

export function applyStatus(statuses: ActiveStatus[], type: StatusEffectType, turns: number, power: number) {
  const existing = statuses.find((s) => s.type === type);
  if (existing) {
    existing.turns = Math.max(existing.turns, turns);
    existing.power = Math.max(existing.power, power);
  } else {
    statuses.push({ type, turns, power });
  }
}

export function getDerivedStats(player: PlayerState): DerivedStats {
  const s = { ...player.stats };

  // Status buffs
  s.str += getStatusPower(player.statuses, 'buff_str');
  s.agi += getStatusPower(player.statuses, 'buff_agi');
  s.int += getStatusPower(player.statuses, 'buff_int');

  const isHungry = player.hunger < 25;
  const isThirsty = player.thirst < 25;

  let equipAtk = 0;
  let equipMag = 0;
  let equipDef = 0;
  let equipCrit = 0;
  let equipHp = 0;
  let equipMp = 0;
  let armorDodgePenalty = 0;
  const gearPenalties: string[] = [];

  (Object.entries(player.equipment) as [EquipSlot, ItemInstance | undefined][]).forEach(([slot, inst]) => {
    if (!inst) return;
    const tpl = ITEM_TEMPLATES[inst.templateId];
    if (!tpl) return;
    let pieceDef = (tpl.def || 0) + inst.bonusDef;

    if (slot !== 'weapon' && tpl.armorClass) {
      const armAff = getArmorAffinity(player.activeJob, tpl.armorClass);
      if (armAff.status === 'penalty') {
        pieceDef = Math.round(pieceDef * armAff.defMultiplier);
        armorDodgePenalty += armAff.dodgePenalty;
        gearPenalties.push(`${inst.name}: ${armAff.label}`);
      }
    }

    equipAtk += (tpl.atk || 0) + inst.bonusAtk;
    equipMag += (tpl.mag || 0) + inst.bonusMag;
    equipDef += pieceDef;
    equipCrit += (tpl.crit || 0) + inst.bonusCrit;
    equipHp += tpl.maxHp || 0;
    equipMp += tpl.maxMp || 0;
    inst.affixes.forEach((af) => {
      equipHp += af.maxHp || 0;
      equipMp += af.maxMp || 0;
    });
  });

  const weaponInst = player.equipment.weapon;
  const weaponTpl = weaponInst ? ITEM_TEMPLATES[weaponInst.templateId] : undefined;
  const weaponType = weaponTpl?.weaponType;
  const affinity = getWeaponAffinity(player.activeJob, weaponType);
  if (affinity.status === 'penalty' && weaponInst) {
    gearPenalties.unshift(`${weaponInst.name}: ${affinity.label}`);
  }
  const masteryLv = weaponType ? player.weaponMastery[weaponType]?.level || 1 : 1;
  const masteryMult = 1 + (masteryLv - 1) * 0.06;

  // Rebalanced Base Level scaling to match 5 Map Level Tiers (Lv 1-20)
  const lv = player.baseLevel;
  let atk = Math.round((6 + lv * 2.1 + s.str * 1.85 + equipAtk) * affinity.multiplier * masteryMult);
  let mag = Math.round(
    (6 + lv * 2.1 + s.int * 1.9 + s.wis * 0.65 + equipMag) *
      (weaponType === 'staff' || weaponType === 'grimoire' || weaponType === 'mace' || weaponType === 'lute'
        ? affinity.multiplier * masteryMult
        : affinity.status === 'penalty'
          ? 0.85
          : 1)
  );
  let def = Math.round(3 + lv * 1.35 + s.vit * 1.1 + equipDef + getStatusPower(player.statuses, 'buff_def'));

  if (hasPassive(player, 'knight')) def += 6;
  if (hasPassive(player, 'blacksmith') && (weaponType === 'hammer' || weaponType === 'axe' || weaponType === 'mace')) {
    atk += 4;
  }
  if (hasPassive(player, 'mage')) mag = Math.round(mag * 1.18);
  if (hasPassive(player, 'berserker') && player.hp < player.maxHp * 0.5) {
    atk = Math.round(atk * 1.25);
  }
  if (hasStatus(player.statuses, 'rage')) {
    atk = Math.round(atk * 1.4);
  }
  if (hasStatus(player.statuses, 'curse')) {
    atk = Math.round(atk * 0.8);
    def = Math.round(def * 0.8);
  }
  if (isHungry) atk = Math.round(atk * 0.85);
  if (isThirsty) mag = Math.round(mag * 0.85);

  let critChance = 6 + s.dex * 0.55 + s.luk * 0.6 + equipCrit + (masteryLv - 1) * 2 - affinity.critPenalty;
  if (hasPassive(player, 'ranger')) critChance += 12;
  critChance = Math.max(2, Math.min(75, Math.round(critChance)));

  const dodgeChance = Math.max(0, Math.min(45, Math.round(4 + s.agi * 0.85 + s.luk * 0.25 - armorDodgePenalty)));

  const maxHp = Math.round(74 + lv * 18 + s.vit * 7 + equipHp + (hasPassive(player, 'berserker') ? 20 : 0));
  const maxMp = Math.round(32 + lv * 6 + s.int * 3 + s.wis * 3.5 + equipMp);
  const maxStamina = Math.round(72 + s.vit * 2 + s.agi * 2);

  let attackRange = weaponTpl?.range || 1;
  if (attackRange > 1 && hasPassive(player, 'ranger')) {
    attackRange += 1;
  }

  return {
    ...s,
    atk,
    mag,
    def,
    critChance,
    dodgeChance,
    maxHp,
    maxMp,
    maxStamina,
    attackRange,
    weaponType,
    affinityLabel: affinity.label,
    affinityStatus: affinity.status,
    gearPenalties,
    isHungry,
    isThirsty,
  };
}

export function revealFog(region: RegionState, px: number, py: number, radius: number) {
  for (let dy = -radius; dy <= radius; dy++) {
    for (let dx = -radius; dx <= radius; dx++) {
      if (dx * dx + dy * dy <= radius * radius + 1) {
        const tx = px + dx;
        const ty = py + dy;
        if (tx >= 0 && tx < region.width && ty >= 0 && ty < region.height) {
          region.explored[ty][tx] = true;
        }
      }
    }
  }
}

export function addItemToInventory(player: PlayerState, inst: ItemInstance) {
  const tpl = ITEM_TEMPLATES[inst.templateId];
  if (tpl?.stackable) {
    const existing = player.inventory.find((i) => i.templateId === inst.templateId);
    if (existing) {
      existing.quantity += inst.quantity;
      return;
    }
  }
  player.inventory.push(inst);
}

export function removeItemByTemplate(player: PlayerState, templateId: string, qty = 1): boolean {
  const idx = player.inventory.findIndex((i) => i.templateId === templateId);
  if (idx === -1) return false;
  if (player.inventory[idx].quantity < qty) return false;
  player.inventory[idx].quantity -= qty;
  if (player.inventory[idx].quantity <= 0) {
    player.inventory.splice(idx, 1);
  }
  return true;
}

export function countItem(player: PlayerState, templateId: string): number {
  return player.inventory
    .filter((i) => i.templateId === templateId)
    .reduce((acc, i) => acc + i.quantity, 0);
}

export function createNewGame(name: string, jobId: JobId): GameBundle {
  const job = JOBS[jobId];
  const regions = createInitialRegions();

  const jobProgress = {} as Record<JobId, { level: number; exp: number; nextExp: number }>;
  JOB_LIST.forEach((j) => {
    jobProgress[j.id] = { level: 1, exp: 0, nextExp: 80 };
  });

  const weaponTypes: WeaponType[] = ['sword', 'axe', 'bow', 'dagger', 'staff', 'mace', 'hammer', 'grimoire', 'lute'];
  const weaponMastery = {} as Record<WeaponType, { level: number; exp: number; nextExp: number }>;
  weaponTypes.forEach((w) => {
    weaponMastery[w] = { level: 1, exp: 0, nextExp: 45 };
  });

  const lifeSkillKeys: LifeSkillKey[] = ['cooking', 'alchemy', 'lockpicking', 'smithing', 'foraging'];
  const lifeSkills = {} as Record<LifeSkillKey, { level: number; exp: number; nextExp: number }>;
  lifeSkillKeys.forEach((k) => {
    lifeSkills[k] = { level: 1, exp: 0, nextExp: 40 };
  });

  const starterWeapon = createItemInstance(job.starterWeaponId, 1, 'common');
  const starterArmorId = job.preferredArmorClasses.includes('light') && !job.preferredArmorClasses.includes('medium')
    ? 'arm_cloth_novice'
    : 'arm_leather';
  const starterArmor = createItemInstance(starterArmorId, 1, 'common');

  const player: PlayerState = {
    name: name.trim() || 'Pengelana',
    x: 13,
    y: 11,
    facing: 'right',
    regionId: 'desa_awal',
    activeJob: jobId,
    baseLevel: 1,
    baseExp: 0,
    baseNextExp: 100,
    statPoints: 2,
    stats: { ...job.baseStats },
    hp: 100,
    maxHp: 100,
    mp: 60,
    maxMp: 60,
    stamina: 100,
    maxStamina: 100,
    hunger: 92,
    thirst: 92,
    gold: 85,
    jobProgress,
    equippedPassives: [],
    weaponMastery,
    lifeSkills,
    equipment: {
      weapon: starterWeapon,
      armor: starterArmor,
    },
    inventory: [
      createItemInstance('pot_hp_small', 3),
      createItemInstance('pot_mp_small', 2),
      createItemInstance('food_bread', 3),
      createItemInstance('drink_water', 3),
      createItemInstance('util_lockpick', 2),
      createItemInstance('key_bronze', 1),
      createItemInstance('util_return_scroll', 1),
    ],
    quickSlots: ['pot_hp_small', 'pot_mp_small', 'food_bread', 'drink_water'],
    cooldowns: {},
    statuses: [],
    allies: [],
    quests: [],
    killsTotal: 0,
    chestsOpened: 0,
    hitFlash: 0,
  };

  const derived = getDerivedStats(player);
  player.maxHp = derived.maxHp;
  player.hp = derived.maxHp;
  player.maxMp = derived.maxMp;
  player.mp = derived.maxMp;
  player.maxStamina = derived.maxStamina;
  player.stamina = derived.maxStamina;

  const world: WorldState = {
    turn: 1,
    day: 1,
    hour: 8,
    minute: 0,
    regions,
    guildBoardQuests: createGuildBoardQuests(),
    worldFeed: [
      makeLog(1, 'Selamat datang di Dunia Valdris! Petualang lain tampak aktif di sekitar alun-alun.', 'world'),
      makeLog(1, 'Rumor Guild: Raja Slime Berbisik terlihat di timur Padang Rumput Berbisik.', 'world'),
      makeLog(1, 'Peringatan: Naga Obsidian Ignis masih menguasai Gua Vulkanik Ignis.', 'world'),
    ],
    actionLog: [
      makeLog(1, `${player.name} memulai perjalanan sebagai ${job.name} di Desa Valdris.`, 'system'),
      makeLog(1, 'Tips: Gunakan WASD/Panah atau klik kotak untuk melangkah. Kunjungi Guild untuk Misi & Rekrut Party!', 'system'),
    ],
  };

  revealFog(world.regions.desa_awal, player.x, player.y, 8);
  return { player, world };
}

export function saveGame(bundle: GameBundle): boolean {
  try {
    const payload: GameSaveData = {
      version: 1,
      savedAt: new Date().toISOString(),
      player: bundle.player,
      world: bundle.world,
    };
    localStorage.setItem(SAVE_STORAGE_KEY, JSON.stringify(payload));
    return true;
  } catch {
    return false;
  }
}

export function loadGame(): GameBundle | null {
  try {
    const raw = localStorage.getItem(SAVE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as GameSaveData;
    if (!parsed?.player || !parsed?.world) return null;

    // Migrate regions metadata, portals, dungeon floors & ensure Equipment Merchant exists in older saves
    const freshRegions = createInitialRegions();
    (Object.keys(freshRegions) as RegionId[]).forEach((rid) => {
      const savedReg = parsed.world.regions[rid];
      const freshReg = freshRegions[rid];
      if (!savedReg) {
        parsed.world.regions[rid] = freshReg;
        return;
      }
      savedReg.name = freshReg.name;
      savedReg.subtitle = freshReg.subtitle;
      savedReg.minLevel = freshReg.minLevel;
      savedReg.maxLevel = freshReg.maxLevel;
      savedReg.dangerLevel = freshReg.dangerLevel;
      savedReg.dangerLabel = freshReg.dangerLabel;
      savedReg.dungeonName = freshReg.dungeonName;
      savedReg.dungeonFloor = freshReg.dungeonFloor;
      savedReg.dungeonMaxFloors = freshReg.dungeonMaxFloors;
      savedReg.portals = freshReg.portals;
      savedReg.spawnTable = freshReg.spawnTable;
      // Ensure new portal tiles are carved into older saved tile grids
      freshReg.portals.forEach((p) => {
        if (savedReg.tiles[p.y]?.[p.x] !== undefined) {
          savedReg.tiles[p.y][p.x] = 'portal';
        }
        // Carve walkable tile immediately inward from portal
        const ix = Math.max(1, Math.min(savedReg.width - 2, p.x === 0 ? 1 : p.x === savedReg.width - 1 ? savedReg.width - 2 : p.x));
        const iy = Math.max(1, Math.min(savedReg.height - 2, p.y === 0 ? 1 : p.y === savedReg.height - 1 ? savedReg.height - 2 : p.y));
        if (savedReg.tiles[iy]?.[ix] && !isTileWalkable(savedReg.tiles[iy][ix])) {
          savedReg.tiles[iy][ix] = freshReg.tiles[iy][ix];
        }
      });
    });

    // Guard against invalid saved regionId
    if (!parsed.world.regions[parsed.player.regionId]) {
      parsed.player.regionId = 'desa_awal';
      parsed.player.x = 14;
      parsed.player.y = 11;
    }

    const townNpcs = parsed.world.regions.desa_awal.npcs;
    const freshEquipNpc = freshRegions.desa_awal.npcs.find((n) => n.id === 'npc_equip_merch');
    if (freshEquipNpc && !townNpcs.some((n) => n.id === 'npc_equip_merch')) {
      townNpcs.push(freshEquipNpc);
    }

    parsed.player.allies = (parsed.player.allies || []).map((a) => ({
      ...a,
      tactic: a.tactic || 'aggressive',
    }));

    return { player: parsed.player, world: parsed.world };
  } catch {
    return null;
  }
}

export function hasSavedGame(): boolean {
  try {
    return !!localStorage.getItem(SAVE_STORAGE_KEY);
  } catch {
    return false;
  }
}

export function clearSavedGame(): void {
  try {
    localStorage.removeItem(SAVE_STORAGE_KEY);
  } catch {
    // ignore storage errors
  }
}

// Simple A* pathfinding on the 28x22 grid
export function findPath(
  region: RegionState,
  sx: number,
  sy: number,
  gx: number,
  gy: number,
  allowGoalBlocked = false
): { x: number; y: number }[] {
  if (sx === gx && sy === gy) return [];
  if (gx < 0 || gx >= region.width || gy < 0 || gy >= region.height) return [];
  if (!allowGoalBlocked && !isTileWalkable(region.tiles[gy][gx])) return [];

  const key = (x: number, y: number) => `${x},${y}`;
  const open: { x: number; y: number; g: number; f: number }[] = [
    { x: sx, y: sy, g: 0, f: Math.abs(gx - sx) + Math.abs(gy - sy) },
  ];
  const cameFrom = new Map<string, { x: number; y: number }>();
  const gScore = new Map<string, number>([[key(sx, sy), 0]]);
  const closed = new Set<string>();

  const dirs = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ];

  let iter = 0;
  while (open.length > 0 && iter < 450) {
    iter++;
    open.sort((a, b) => a.f - b.f);
    const cur = open.shift()!;
    const ck = key(cur.x, cur.y);
    if (cur.x === gx && cur.y === gy) {
      const path: { x: number; y: number }[] = [];
      let p: { x: number; y: number } | undefined = { x: gx, y: gy };
      while (p && !(p.x === sx && p.y === sy)) {
        path.unshift(p);
        p = cameFrom.get(key(p.x, p.y));
      }
      return path;
    }
    closed.add(ck);

    for (const [dx, dy] of dirs) {
      const nx = cur.x + dx;
      const ny = cur.y + dy;
      if (nx < 0 || nx >= region.width || ny < 0 || ny >= region.height) continue;
      const nk = key(nx, ny);
      if (closed.has(nk)) continue;

      const isGoal = nx === gx && ny === gy;
      if (!isGoal) {
        if (!isTileWalkable(region.tiles[ny][nx])) continue;
        if (region.monsters.some((m) => m.x === nx && m.y === ny)) continue;
        if (region.npcs.some((n) => n.x === nx && n.y === ny)) continue;
        if (region.chests.some((c) => !c.opened && c.x === nx && c.y === ny)) continue;
      }

      const tg = cur.g + 1;
      if (tg < (gScore.get(nk) ?? Infinity)) {
        cameFrom.set(nk, { x: cur.x, y: cur.y });
        gScore.set(nk, tg);
        const h = Math.abs(gx - nx) + Math.abs(gy - ny);
        open.push({ x: nx, y: ny, g: tg, f: tg + h });
      }
    }
  }
  return [];
}

function gainWeaponMastery(player: PlayerState, world: WorldState, weaponType: WeaponType | undefined, amount: number) {
  if (!weaponType) return;
  const m = player.weaponMastery[weaponType];
  if (!m) return;
  m.exp += amount;
  while (m.exp >= m.nextExp) {
    m.exp -= m.nextExp;
    m.level += 1;
    m.nextExp = Math.round(m.nextExp * 1.45);
    pushLog(world, `Penguasaan Senjata (${weaponType.toUpperCase()}) naik ke Lv. ${m.level}!`, 'system');
  }
}

export function gainLifeSkill(player: PlayerState, world: WorldState, skill: LifeSkillKey, amount: number) {
  const ls = player.lifeSkills[skill];
  ls.exp += amount;
  const labels: Record<LifeSkillKey, string> = {
    cooking: 'Memasak',
    alchemy: 'Meracik',
    lockpicking: 'Lockpicking',
    smithing: 'Menempa',
    foraging: 'Mengumpulkan Bahan',
  };
  while (ls.exp >= ls.nextExp) {
    ls.exp -= ls.nextExp;
    ls.level += 1;
    ls.nextExp = Math.round(ls.nextExp * 1.45);
    pushLog(world, `Keahlian ${labels[skill]} meningkat ke Lv. ${ls.level}!`, 'system');
  }
}

export function grantExperience(player: PlayerState, world: WorldState, baseExp: number, jobExp: number, fx?: FxSink) {
  player.baseExp += baseExp;
  let leveled = false;
  while (player.baseExp >= player.baseNextExp) {
    player.baseExp -= player.baseNextExp;
    player.baseLevel += 1;
    player.baseNextExp = Math.round(player.baseNextExp * 1.38);
    player.statPoints += 3;
    const job = JOBS[player.activeJob];
    (Object.keys(job.growth) as StatKey[]).forEach((k) => {
      player.stats[k] += job.growth[k] || 0;
    });
    const d = getDerivedStats(player);
    player.maxHp = d.maxHp;
    player.maxMp = d.maxMp;
    player.maxStamina = d.maxStamina;
    player.hp = player.maxHp;
    player.mp = player.maxMp;
    player.stamina = player.maxStamina;
    leveled = true;
    pushLog(world, `NAIK LEVEL! Base Level kini Lv. ${player.baseLevel} (+3 Poin Stat bebas).`, 'system');
  }

  const jp = player.jobProgress[player.activeJob];
  jp.exp += jobExp;
  while (jp.exp >= jp.nextExp) {
    jp.exp -= jp.nextExp;
    jp.level += 1;
    jp.nextExp = Math.round(jp.nextExp * 1.45);
    leveled = true;
    const job = JOBS[player.activeJob];
    pushLog(world, `Job ${job.name} naik ke Job Lv. ${jp.level}! Cek panel Job (K) untuk skill/pasif baru.`, 'system');
  }

  if (leveled) {
    audio.levelUp();
    fx?.floatText(player.x, player.y, 'LEVEL UP!', '#facc15', true);
    fx?.vfx(player.x, player.y, 'levelup', '#facc15', 1.5);
  }
}

export function updateQuestProgress(player: PlayerState, world: WorldState, type: Quest['type'], targetId: string, qty = 1) {
  player.quests.forEach((q) => {
    if (q.completed || q.claimed) return;
    if (q.type === type && (q.targetId === targetId || q.targetId === 'any_chest')) {
      q.progress = Math.min(q.required, q.progress + qty);
      if (q.progress >= q.required) {
        q.completed = true;
        pushLog(world, `Misi "${q.title}" selesai! Klaim hadiah di panel Misi (Q) atau Guild.`, 'quest');
        audio.levelUp();
      }
    }
  });
}

function handleMonsterDeath(
  player: PlayerState,
  world: WorldState,
  region: RegionState,
  mob: MonsterEntity,
  fx?: FxSink
): { exp: number; jobExp: number; gold: number; drops: string[] } {
  const tpl = MONSTER_TEMPLATES[mob.templateId];
  region.monsters = region.monsters.filter((m) => m.id !== mob.id);
  player.killsTotal += 1;

  const goldBase = tpl.goldMin + Math.floor(Math.random() * (tpl.goldMax - tpl.goldMin + 1));
  const goldMult = hasPassive(player, 'bard') ? 1.3 : 1.0;
  const goldEarned = Math.round(goldBase * goldMult);
  player.gold += goldEarned;

  pushLog(world, `${mob.name} tumbang! (+${tpl.expReward} EXP, +${tpl.jobExpReward} Job EXP, +${goldEarned} Gold)`, 'combat');
  grantExperience(player, world, tpl.expReward, tpl.jobExpReward, fx);
  updateQuestProgress(player, world, 'hunt', mob.templateId, 1);

  if (hasPassive(player, 'necromancer')) {
    player.hp = Math.min(player.maxHp, player.hp + 12);
    player.mp = Math.min(player.maxMp, player.mp + 6);
    fx?.floatText(player.x, player.y, '+12 HP/+6 MP', '#c084fc');
  }

  // Calibrated Drop & Rarity Rates
  const luckBonus = player.stats.luk * 0.004;
  const drops: string[] = [];
  tpl.drops.forEach((drop) => {
    if (Math.random() < drop.chance + luckBonus) {
      const itemTpl = ITEM_TEMPLATES[drop.itemId];
      if (!itemTpl) return;
      const isEquip = ['weapon', 'helm', 'armor', 'boots', 'accessory'].includes(itemTpl.category);
      const rarity = isEquip
        ? rollRarity(player.stats.luk, itemTpl.rarity, mob.tier)
        : itemTpl.rarity;
      const inst = createItemInstance(drop.itemId, 1, rarity);
      addItemToInventory(player, inst);
      drops.push(`${inst.name} (${RARITY_CONFIG[inst.rarity].label})`);
      pushLog(world, `Jarahan: memperoleh ${inst.name} [${RARITY_CONFIG[inst.rarity].label}]!`, 'loot');
      fx?.floatText(mob.x, mob.y, `+${inst.name}`, RARITY_CONFIG[inst.rarity].color);
    }
  });

  if (mob.tier === 'boss') {
    pushWorldFeed(world, `PENGUMUMAN: ${player.name} berhasil menaklukkan ${mob.name} di ${region.name}!`);
  }

  return { exp: tpl.expReward, jobExp: tpl.jobExpReward, gold: goldEarned, drops };
}

export function performBasicAttack(
  player: PlayerState,
  world: WorldState,
  targetMob: MonsterEntity,
  fx?: FxSink
) {
  const region = world.regions[player.regionId];
  const d = getDerivedStats(player);
  const dist = Math.abs(player.x - targetMob.x) + Math.abs(player.y - targetMob.y);
  if (dist > d.attackRange) {
    pushLog(world, 'Target terlalu jauh untuk serangan dasar.', 'combat');
    return false;
  }

  player.facing = targetMob.x < player.x ? 'left' : 'right';
  const isMagicWeapon = d.weaponType === 'staff' || d.weaponType === 'grimoire' || d.weaponType === 'lute';
  const basePower = isMagicWeapon ? d.mag : d.atk;

  const isStealth = hasStatus(player.statuses, 'stealth');
  const isCrit = isStealth || Math.random() * 100 < d.critChance;
  const critMult = isCrit ? (hasPassive(player, 'rogue') ? 1.85 : 1.65) : 1.0;

  let mobDef = targetMob.def;
  if (hasStatus(targetMob.statuses, 'armor_break')) mobDef = Math.max(0, mobDef - 12);
  if (hasStatus(targetMob.statuses, 'curse')) mobDef = Math.round(mobDef * 0.8);

  const variance = 0.9 + Math.random() * 0.2;
  const dmg = Math.max(3, Math.round((basePower * variance - mobDef * 0.55) * critMult));

  targetMob.hp -= dmg;
  targetMob.hitFlash = 1;
  targetMob.alerted = true;
  if (isStealth) {
    player.statuses = player.statuses.filter((s) => s.type !== 'stealth');
  }

  gainWeaponMastery(player, world, d.weaponType, 6);

  if (isCrit) {
    audio.crit();
    fx?.shake(6);
    fx?.floatText(targetMob.x, targetMob.y, `KRITIS -${dmg}!`, '#facc15', true);
  } else {
    audio.slash();
    fx?.shake(2.5);
    fx?.floatText(targetMob.x, targetMob.y, `-${dmg}`, '#f8fafc');
  }
  fx?.vfx(targetMob.x, targetMob.y, isMagicWeapon ? 'lightning' : 'slash', isMagicWeapon ? '#38bdf8' : '#fef3c7');

  pushLog(world, `Menyerang ${targetMob.name} sebesar ${dmg} damage${isCrit ? ' (Kritis!)' : ''}.`, 'combat');

  if (targetMob.hp <= 0) {
    handleMonsterDeath(player, world, region, targetMob, fx);
  }
  return true;
}

export function performSkill(
  player: PlayerState,
  world: WorldState,
  skill: SkillDef,
  tx: number,
  ty: number,
  fx?: FxSink
): boolean {
  const region = world.regions[player.regionId];
  const d = getDerivedStats(player);

  if ((player.cooldowns[skill.id] || 0) > 0) {
    pushLog(world, `${skill.name} masih dalam cooldown (${player.cooldowns[skill.id]} giliran).`, 'combat');
    audio.error();
    return false;
  }
  if (player.mp < skill.mpCost) {
    pushLog(world, `MP tidak cukup untuk ${skill.name}!`, 'combat');
    audio.error();
    return false;
  }
  if (player.stamina < skill.staminaCost) {
    pushLog(world, `Stamina tidak cukup untuk ${skill.name}!`, 'combat');
    audio.error();
    return false;
  }

  const effRange = skill.range > 1 && hasPassive(player, 'ranger') ? skill.range + 1 : skill.range;
  const dist = Math.abs(player.x - tx) + Math.abs(player.y - ty);
  if (skill.targetType !== 'self' && dist > effRange) {
    pushLog(world, 'Target di luar jangkauan skill.', 'combat');
    audio.error();
    return false;
  }

  // Special tile validations
  if (skill.special === 'summon_skeleton') {
    if (!isTileWalkable(region.tiles[ty][tx]) || region.monsters.some((m) => m.x === tx && m.y === ty)) {
      pushLog(world, 'Pilih kotak kosong yang dapat dipijak untuk memanggil Tengkorak.', 'combat');
      return false;
    }
  }
  if (skill.special === 'dash_back') {
    if (!isTileWalkable(region.tiles[ty][tx]) || region.monsters.some((m) => m.x === tx && m.y === ty)) {
      pushLog(world, 'Pilih kotak kosong untuk Langkah Mundur.', 'combat');
      return false;
    }
  }

  // Pay costs
  player.mp -= skill.mpCost;
  player.stamina -= skill.staminaCost;
  player.cooldowns[skill.id] = skill.cooldown;
  player.facing = tx < player.x ? 'left' : 'right';

  // Self buffs / healing
  if (skill.selfStatus) {
    applyStatus(player.statuses, skill.selfStatus.type, skill.selfStatus.turns, skill.selfStatus.power);
    fx?.floatText(player.x, player.y, `+${skill.name}`, skill.color);
  }
  if (skill.special === 'purify') {
    player.statuses = player.statuses.filter((s) => !['poison', 'burn', 'bleed', 'curse', 'slow'].includes(s.type));
    pushLog(world, `${skill.name} membersihkan seluruh efek buruk!`, 'combat');
  }
  if (skill.healAmount) {
    const healMult = hasPassive(player, 'cleric') ? 1.3 : 1.0;
    const healVal = Math.round((skill.healAmount + d.wis * 1.4) * healMult);
    player.hp = Math.min(player.maxHp, player.hp + healVal);
    fx?.floatText(player.x, player.y, `+${healVal} HP`, '#4ade80');
    fx?.vfx(player.x, player.y, 'heal', '#4ade80', 1.2);
    audio.heal();
    // Also heal allies in range
    player.allies.forEach((al) => {
      al.hp = Math.min(al.maxHp, al.hp + Math.round(healVal * 0.8));
      fx?.floatText(al.x, al.y, `+${Math.round(healVal * 0.8)} HP`, '#4ade80');
    });
  }
  if (skill.special === 'party_buff') {
    player.allies.forEach((al) => {
      applyStatus(al.statuses, skill.selfStatus?.type || 'buff_str', 4, 10);
      fx?.floatText(al.x, al.y, 'BUFF!', '#facc15');
    });
  }

  // Special terrain/summon skills
  if (skill.special === 'trap') {
    region.traps.push({
      id: `trap_${Date.now()}_${Math.random()}`,
      x: tx,
      y: ty,
      damage: Math.round(d.atk * 1.3 + 12),
      owner: 'player',
      triggered: false,
    });
    audio.uiClick();
    fx?.floatText(tx, ty, 'Jebakan Terpasang', '#a3e635');
    pushLog(world, `Memasang ${skill.name} di (${tx}, ${ty}).`, 'combat');
    return true;
  }

  if (skill.special === 'dash_back') {
    player.x = tx;
    player.y = ty;
    audio.step();
    fx?.vfx(tx, ty, 'smoke', '#86efac');
    pushLog(world, `Melompat cepat dengan ${skill.name}!`, 'combat');
    return true;
  }

  if (skill.special === 'summon_skeleton') {
    // Max 2 summoned skeletons at once
    const skeletons = player.allies.filter((a) => a.kind === 'skeleton');
    if (skeletons.length >= 2) {
      player.allies = player.allies.filter((a) => a.id !== skeletons[0].id);
    }
    const skel: AllyEntity = {
      id: `skel_${Date.now()}`,
      name: 'Prajurit Tengkorak',
      spriteKey: 'ally_skeleton',
      kind: 'skeleton',
      x: tx,
      y: ty,
      hp: 65 + player.baseLevel * 12,
      maxHp: 65 + player.baseLevel * 12,
      atk: 14 + Math.round(d.mag * 0.55),
      def: 8 + player.baseLevel,
      range: 1,
      turnsRemaining: 12,
      statuses: [],
      hitFlash: 0,
    };
    player.allies.push(skel);
    audio.magic();
    fx?.vfx(tx, ty, 'dark', '#a855f7', 1.2);
    fx?.floatText(tx, ty, 'Tengkorak Bangkit!', '#4ade80');
    pushLog(world, 'Membangkitkan Prajurit Tengkorak sekutu di medan perang!', 'combat');
    return true;
  }

  // Damage & AoE skills
  const centerX = skill.targetType === 'self' ? player.x : tx;
  const centerY = skill.targetType === 'self' ? player.y : ty;
  const targets = region.monsters.filter((m) => {
    if (skill.aoeRadius === 0) {
      return m.x === centerX && m.y === centerY;
    }
    return Math.abs(m.x - centerX) <= skill.aoeRadius && Math.abs(m.y - centerY) <= skill.aoeRadius;
  });

  if (skill.damageMult || (skill.statusApply && targets.length > 0)) {
    const vfxKind: VisualEffect['kind'] =
      skill.damageType === 'fire'
        ? 'fire'
        : skill.damageType === 'ice'
          ? 'ice'
          : skill.damageType === 'lightning'
            ? 'lightning'
            : skill.damageType === 'poison'
              ? 'poison'
              : skill.damageType === 'dark'
                ? 'dark'
                : 'slash';
    fx?.vfx(centerX, centerY, vfxKind, skill.color, Math.max(1, skill.aoeRadius + 0.6));
    if (skill.damageType === 'physical') audio.slash();
    else audio.magic();

    const isStealth = hasStatus(player.statuses, 'stealth');
    let totalDrained = 0;

    targets.forEach((mob) => {
      if (skill.damageMult) {
        const isPhys = skill.damageType === 'physical';
        const baseStat = isPhys ? d.atk : d.mag;
        let mult = skill.damageMult;
        if (skill.damageType === 'holy' && mob.isUndead) mult *= 2.0;
        if (skill.special === 'backstab' && isStealth) mult *= 2.0;

        const isCrit = isStealth || Math.random() * 100 < d.critChance + 8;
        const critMult = isCrit ? (hasPassive(player, 'rogue') ? 1.85 : 1.6) : 1.0;
        let mobDef = isPhys ? mob.def : Math.round(mob.def * 0.45);
        if (hasStatus(mob.statuses, 'armor_break')) mobDef = Math.max(0, mobDef - 12);

        const dmg = Math.max(5, Math.round((baseStat * mult - mobDef * 0.5) * critMult * (0.92 + Math.random() * 0.16)));
        mob.hp -= dmg;
        mob.hitFlash = 1;
        mob.alerted = true;
        if (skill.special === 'drain') totalDrained += Math.round(dmg * 0.5);
        if (skill.special === 'gold_steal') {
          const stolen = 12 + mob.level * 4;
          player.gold += stolen;
          fx?.floatText(mob.x, mob.y - 0.4, `+${stolen}G`, '#facc15');
        }

        fx?.floatText(mob.x, mob.y, isCrit ? `KRITIS -${dmg}` : `-${dmg}`, isCrit ? '#facc15' : skill.color, isCrit);
        if (isCrit) fx?.shake(5);
      }

      if (skill.statusApply && Math.random() < skill.statusApply.chance) {
        applyStatus(mob.statuses, skill.statusApply.type, skill.statusApply.turns, skill.statusApply.power);
      }

      if (skill.special === 'knockback' && mob.hp > 0) {
        const dx = Math.sign(mob.x - player.x);
        const dy = Math.sign(mob.y - player.y);
        const kx = mob.x + dx;
        const ky = mob.y + dy;
        if (
          kx >= 0 && kx < region.width && ky >= 0 && ky < region.height &&
          isTileWalkable(region.tiles[ky][kx]) &&
          !region.monsters.some((o) => o.x === kx && o.y === ky)
        ) {
          mob.x = kx;
          mob.y = ky;
        }
      }

      if (mob.hp <= 0) {
        handleMonsterDeath(player, world, region, mob, fx);
      }
    });

    if (totalDrained > 0) {
      player.hp = Math.min(player.maxHp, player.hp + totalDrained);
      fx?.floatText(player.x, player.y, `+${totalDrained} HP`, '#c084fc');
    }
    if (isStealth && targets.length > 0) {
      player.statuses = player.statuses.filter((s) => s.type !== 'stealth');
    }
    gainWeaponMastery(player, world, d.weaponType, 8);
    pushLog(world, `Menggunakan ${skill.name} mengenai ${targets.length} musuh.`, 'combat');
  } else {
    audio.magic();
    pushLog(world, `Mengaktifkan ${skill.name}!`, 'combat');
  }

  return true;
}

export function useConsumableItem(
  player: PlayerState,
  world: WorldState,
  templateId: string,
  targetX?: number,
  targetY?: number,
  fx?: FxSink
): boolean {
  const tpl = ITEM_TEMPLATES[templateId];
  if (!tpl) return false;
  if (countItem(player, templateId) <= 0) {
    pushLog(world, `${tpl.name} habis!`, 'system');
    audio.error();
    return false;
  }

  const region = world.regions[player.regionId];

  // Throwable Flasks
  if (tpl.throwable) {
    if (targetX === undefined || targetY === undefined) return false;
    const dist = Math.abs(player.x - targetX) + Math.abs(player.y - targetY);
    if (dist > tpl.throwable.range) {
      pushLog(world, 'Target lemparan terlalu jauh!', 'combat');
      return false;
    }
    removeItemByTemplate(player, templateId, 1);
    const hitMobs = region.monsters.filter(
      (m) => Math.abs(m.x - targetX) <= tpl.throwable!.aoeRadius && Math.abs(m.y - targetY) <= tpl.throwable!.aoeRadius
    );
    const color = tpl.throwable.damageType === 'fire' ? '#f97316' : '#4ade80';
    fx?.vfx(targetX, targetY, tpl.throwable.damageType, color, 1.5);
    audio.magic();
    hitMobs.forEach((m) => {
      const dmg = Math.round(tpl.throwable!.damage * (hasPassive(player, 'alchemist') ? 1.35 : 1));
      m.hp -= dmg;
      m.hitFlash = 1;
      m.alerted = true;
      applyStatus(m.statuses, tpl.throwable!.status, 4, 11);
      fx?.floatText(m.x, m.y, `-${dmg}`, color);
      if (m.hp <= 0) handleMonsterDeath(player, world, region, m, fx);
    });
    pushLog(world, `Melempar ${tpl.name} mengenai ${hitMobs.length} musuh!`, 'combat');
    return true;
  }

  // Utility items
  if (tpl.utilityAction === 'return_scroll') {
    removeItemByTemplate(player, templateId, 1);
    player.regionId = 'desa_awal';
    player.x = 13;
    player.y = 11;
    repositionAlliesNearPlayer(player, world.regions.desa_awal);
    audio.portal();
    fx?.vfx(player.x, player.y, 'heal', '#38bdf8', 1.4);
    pushLog(world, 'Gulungan Pulang membawa Anda kembali ke Alun-Alun Desa Valdris!', 'system');
    return true;
  }

  if (tpl.utilityAction === 'smoke_bomb') {
    removeItemByTemplate(player, templateId, 1);
    applyStatus(player.statuses, 'stealth', 3, 1);
    region.monsters.forEach((m) => { m.alerted = false; });
    audio.magic();
    fx?.vfx(player.x, player.y, 'smoke', '#94a3b8', 1.6);
    fx?.floatText(player.x, player.y, 'Siluman!', '#cbd5e1');
    pushLog(world, 'Bom Asap meledak! Seluruh musuh kehilangan jejak Anda.', 'combat');
    return true;
  }

  // Potions, Foods, Drinks
  removeItemByTemplate(player, templateId, 1);
  const healMult = hasPassive(player, 'cleric') ? 1.3 : 1.0;
  const buffMult = hasPassive(player, 'alchemist') ? 1.5 : 1.0;

  if (tpl.healHp) {
    const amt = Math.round(tpl.healHp * healMult);
    player.hp = Math.min(player.maxHp, player.hp + amt);
    fx?.floatText(player.x, player.y, `+${amt} HP`, '#4ade80');
  }
  if (tpl.healMp) {
    player.mp = Math.min(player.maxMp, player.mp + tpl.healMp);
    fx?.floatText(player.x, player.y - 0.3, `+${tpl.healMp} MP`, '#60a5fa');
  }
  if (tpl.healStamina) {
    player.stamina = Math.min(player.maxStamina, player.stamina + tpl.healStamina);
  }
  if (tpl.hungerRestore) {
    player.hunger = Math.min(100, player.hunger + tpl.hungerRestore);
    fx?.floatText(player.x, player.y, `+${tpl.hungerRestore} Lapar`, '#fbbf24');
  }
  if (tpl.thirstRestore) {
    player.thirst = Math.min(100, player.thirst + tpl.thirstRestore);
    fx?.floatText(player.x, player.y - 0.3, `+${tpl.thirstRestore} Haus`, '#38bdf8');
  }
  if (tpl.cureStatus) {
    player.statuses = player.statuses.filter((s) => !tpl.cureStatus!.includes(s.type));
  }
  if (tpl.applyBuff) {
    const turns = Math.round(tpl.applyBuff.turns * buffMult);
    applyStatus(player.statuses, tpl.applyBuff.type, turns, tpl.applyBuff.power);
  }

  audio.potion();
  fx?.vfx(player.x, player.y, 'heal', tpl.category === 'food' ? '#fbbf24' : '#4ade80', 0.9);
  pushLog(world, `Menggunakan ${tpl.name}.`, tpl.category === 'food' || tpl.category === 'drink' ? 'survival' : 'system');
  return true;
}

export function getLockpickChance(player: PlayerState, chest: ChestEntity): number {
  const dexBonus = player.stats.dex * 2.2;
  const skillBonus = player.lifeSkills.lockpicking.level * 10;
  const rogueBonus = hasPassive(player, 'rogue') ? 25 : 0;
  const raw = 45 + dexBonus + skillBonus + rogueBonus - chest.difficulty;
  return Math.max(10, Math.min(95, Math.round(raw)));
}

export function getKeyForTier(tier: ChestTier): string | null {
  switch (tier) {
    case 'bronze': return 'key_bronze';
    case 'silver': return 'key_silver';
    case 'gold': return 'key_gold';
    case 'ancient': return 'key_ancient';
    default: return null;
  }
}

function generateChestLoot(player: PlayerState, tier: ChestTier): { gold: number; items: ItemInstance[] } {
  const goldMult = hasPassive(player, 'bard') ? 1.3 : 1.0;
  const ranges: Record<ChestTier, [number, number]> = {
    wood: [15, 35],
    bronze: [45, 90],
    silver: [100, 180],
    gold: [200, 340],
    ancient: [420, 680],
  };
  const [gMin, gMax] = ranges[tier];
  const gold = Math.round((gMin + Math.floor(Math.random() * (gMax - gMin + 1))) * goldMult);

  const pools: Record<ChestTier, string[]> = {
    wood: ['pot_hp_small', 'food_bread', 'drink_water', 'util_lockpick', 'mat_herb', 'boots_traveler'],
    bronze: ['pot_hp_med', 'pot_buff_str', 'arm_chainmail', 'helm_iron', 'acc_shield_buckler', 'key_silver', 'util_fire_flask'],
    silver: ['wpn_sword_silver', 'wpn_bow_elven', 'wpn_mace_sun', 'wpn_lute_royal', 'arm_robe_mystic', 'boots_wind', 'acc_ring_luck', 'pot_hp_large'],
    gold: ['wpn_axe_obsidian', 'wpn_dagger_viper', 'wpn_staff_arcane', 'wpn_grimoire_abyss', 'wpn_hammer_titan', 'arm_plate_royal', 'helm_crown_sage', 'pot_full_elixir'],
    ancient: ['wpn_sword_dragon', 'acc_amulet_dragon', 'arm_plate_royal', 'wpn_staff_arcane', 'pot_full_elixir'],
  };

  const minRarity: Record<ChestTier, 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary'> = {
    wood: 'common',
    bronze: 'uncommon',
    silver: 'rare',
    gold: 'epic',
    ancient: 'legendary',
  };

  const pool = pools[tier];
  const itemCount = tier === 'wood' ? 2 : tier === 'ancient' ? 3 : 2;
  const items: ItemInstance[] = [];

  for (let i = 0; i < itemCount; i++) {
    const id = pool[Math.floor(Math.random() * pool.length)];
    const tpl = ITEM_TEMPLATES[id];
    const isEquip = ['weapon', 'helm', 'armor', 'boots', 'accessory'].includes(tpl.category);
    const rarity = isEquip ? rollRarity(player.stats.luk, minRarity[tier], 'chest') : tpl.rarity;
    items.push(createItemInstance(id, tpl.stackable ? (tier === 'wood' ? 2 : 1) : 1, rarity));
  }

  return { gold, items };
}

export function openChest(
  player: PlayerState,
  world: WorldState,
  chest: ChestEntity,
  method: 'free' | 'key' | 'lockpick',
  fx?: FxSink
): { success: boolean; message: string } {
  if (chest.opened) return { success: false, message: 'Peti ini sudah kosong.' };
  const region = world.regions[player.regionId];

  if (method === 'key') {
    const keyId = getKeyForTier(chest.tier);
    if (!keyId || !removeItemByTemplate(player, keyId, 1)) {
      audio.error();
      return { success: false, message: 'Anda tidak memiliki kunci yang sesuai!' };
    }
  } else if (method === 'lockpick') {
    if (countItem(player, 'util_lockpick') <= 0) {
      audio.error();
      return { success: false, message: 'Anda tidak memiliki Kawat Lockpick!' };
    }
    const chance = getLockpickChance(player, chest);
    const roll = Math.random() * 100;
    if (roll > chance) {
      // Lockpick failed
      removeItemByTemplate(player, 'util_lockpick', 1);
      gainLifeSkill(player, world, 'lockpicking', 8);
      audio.lockFail();
      let msg = 'Kawat Lockpick patah!';
      if (chest.trapped) {
        const trapDmg = 14 + region.dangerLevel * 8;
        player.hp = Math.max(1, player.hp - trapDmg);
        applyStatus(player.statuses, 'poison', 3, 6);
        fx?.floatText(player.x, player.y, `Jebakan -${trapDmg}!`, '#ef4444', true);
        fx?.shake(6);
        msg += ` Jebakan peti terpicu (-${trapDmg} HP & Racun)!`;
      }
      // Alert nearby monsters
      region.monsters.forEach((m) => {
        if (Math.hypot(m.x - chest.x, m.y - chest.y) <= 7) m.alerted = true;
      });
      pushLog(world, msg, 'loot');
      return { success: false, message: msg };
    }
    gainLifeSkill(player, world, 'lockpicking', 22);
  }

  // Open chest!
  chest.opened = true;
  player.chestsOpened += 1;
  const loot = generateChestLoot(player, chest.tier);
  player.gold += loot.gold;
  loot.items.forEach((it) => addItemToInventory(player, it));

  audio.chestOpen();
  fx?.vfx(chest.x, chest.y, 'chest', '#facc15', 1.3);
  fx?.floatText(chest.x, chest.y, `+${loot.gold}G`, '#facc15', true);

  const itemNames = loot.items.map((i) => i.name).join(', ');
  const msg = `Peti terbuka! Mendapat ${loot.gold} Gold dan ${itemNames}.`;
  pushLog(world, msg, 'loot');
  updateQuestProgress(player, world, 'chest', 'any_chest', 1);
  grantExperience(player, world, 15 + chest.difficulty, 10, fx);
  return { success: true, message: msg };
}

export function gatherResource(player: PlayerState, world: WorldState, node: ResourceNode, fx?: FxSink): boolean {
  if (node.depletedTurns > 0) {
    pushLog(world, `${node.name} belum tumbuh kembali (${node.depletedTurns} giliran lagi).`, 'survival');
    return false;
  }
  const bonusQty = Math.random() < player.lifeSkills.foraging.level * 0.12 ? 2 : 1;
  const inst = createItemInstance(node.itemId, bonusQty);
  addItemToInventory(player, inst);
  node.depletedTurns = 22;
  gainLifeSkill(player, world, 'foraging', 15);
  updateQuestProgress(player, world, 'gather', node.itemId, bonusQty);
  audio.coin();
  fx?.floatText(node.x, node.y, `+${bonusQty} ${inst.name}`, '#4ade80');
  pushLog(world, `Mengumpulkan ${bonusQty}x ${inst.name} dari ${node.name}.`, 'loot');
  return true;
}

export function craftRecipe(player: PlayerState, world: WorldState, recipe: CraftingRecipe): { ok: boolean; msg: string } {
  const ls = player.lifeSkills[recipe.requiredLifeSkill];
  if (ls.level < recipe.minSkillLevel) {
    audio.error();
    return { ok: false, msg: `Butuh keahlian Lv. ${recipe.minSkillLevel}.` };
  }
  const region = world.regions[player.regionId];
  if (recipe.requiresCampfireOrTown) {
    const nearFire = region.isSafeZone || region.torches.some((t) => t.kind === 'campfire' && Math.hypot(t.x - player.x, t.y - player.y) <= 3);
    if (!nearFire) {
      audio.error();
      return { ok: false, msg: 'Harus berada di Desa Valdris atau dekat Api Unggun untuk memasak!' };
    }
  }
  for (const ing of recipe.ingredients) {
    if (countItem(player, ing.itemId) < ing.qty) {
      audio.error();
      return { ok: false, msg: `Bahan tidak cukup: ${ITEM_TEMPLATES[ing.itemId]?.name}.` };
    }
  }
  for (const ing of recipe.ingredients) {
    removeItemByTemplate(player, ing.itemId, ing.qty);
  }

  const outTpl = ITEM_TEMPLATES[recipe.outputItemId];
  const isEquip = ['weapon', 'helm', 'armor', 'boots', 'accessory'].includes(outTpl.category);
  const smithBonus = recipe.station === 'smithing' && hasPassive(player, 'blacksmith') ? 16 : 0;
  const rarity = isEquip ? rollRarity(player.stats.luk + ls.level * 4 + smithBonus, outTpl.rarity, 'craft') : outTpl.rarity;

  let qty = recipe.outputQty;
  if (recipe.station === 'alchemy' && hasPassive(player, 'alchemist') && Math.random() < 0.35) {
    qty += 1;
  }

  const created = createItemInstance(recipe.outputItemId, qty, rarity);
  addItemToInventory(player, created);
  gainLifeSkill(player, world, recipe.requiredLifeSkill, 20);
  audio.chestOpen();
  const msg = `Berhasil membuat ${qty}x ${created.name}!`;
  pushLog(world, msg, 'loot');
  return { ok: true, msg };
}

export function repositionAlliesNearPlayer(player: PlayerState, region: RegionState) {
  const offsets = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
    [1, 1],
    [-1, -1],
  ];
  player.allies.forEach((ally, idx) => {
    for (let i = 0; i < offsets.length; i++) {
      const [ox, oy] = offsets[(idx + i) % offsets.length];
      const nx = player.x + ox;
      const ny = player.y + oy;
      if (nx > 0 && nx < region.width - 1 && ny > 0 && ny < region.height - 1 && isTileWalkable(region.tiles[ny][nx])) {
        ally.x = nx;
        ally.y = ny;
        return;
      }
    }
    ally.x = player.x;
    ally.y = player.y;
  });
}

export function movePlayerStep(
  player: PlayerState,
  world: WorldState,
  dx: number,
  dy: number,
  fx?: FxSink
): { acted: boolean; openedChest?: ChestEntity; talkedNpc?: NpcEntity; battleMob?: MonsterEntity } {
  const region = world.regions[player.regionId];
  const nx = player.x + dx;
  const ny = player.y + dy;

  if (dx < 0) player.facing = 'left';
  if (dx > 0) player.facing = 'right';

  if (nx < 0 || nx >= region.width || ny < 0 || ny >= region.height) return { acted: false };

  // Check monster collision -> Trigger Event Pertempuran!
  const mob = region.monsters.find((m) => m.x === nx && m.y === ny);
  if (mob) {
    audio.slash();
    return { acted: false, battleMob: mob };
  }

  // Check NPC bump -> interact!
  const npc = region.npcs.find((n) => n.x === nx && n.y === ny);
  if (npc) {
    audio.uiClick();
    return { acted: false, talkedNpc: npc };
  }

  // Check unopened chest -> interact!
  const chest = region.chests.find((c) => !c.opened && c.x === nx && c.y === ny);
  if (chest) {
    audio.uiClick();
    return { acted: false, openedChest: chest };
  }

  // Check resource node -> gather!
  const res = region.resources.find((r) => r.x === nx && r.y === ny);
  if (res && res.depletedTurns === 0) {
    const ok = gatherResource(player, world, res, fx);
    return { acted: ok };
  }

  // Check portal
  const portal = region.portals.find((p) => p.x === nx && p.y === ny);
  if (portal) {
    player.regionId = portal.targetRegion;
    player.x = portal.targetX;
    player.y = portal.targetY;
    const nextRegion = world.regions[portal.targetRegion];
    repositionAlliesNearPlayer(player, nextRegion);
    revealFog(nextRegion, player.x, player.y, hasStatus(player.statuses, 'night_vision') ? 8 : 6);
    audio.portal();
    pushLog(world, `Memasuki wilayah ${nextRegion.name} (${nextRegion.dangerLabel}).`, 'system');
    if (!nextRegion.isSafeZone && player.baseLevel < nextRegion.minLevel) {
      pushLog(
        world,
        `PERINGATAN BAHAYA: ${nextRegion.name} direkomendasikan untuk Lv. ${nextRegion.minLevel}–${nextRegion.maxLevel} (Level Anda Lv. ${player.baseLevel})!`,
        'combat'
      );
    }
    return { acted: true };
  }

  if (!isTileWalkable(region.tiles[ny][nx])) {
    return { acted: false };
  }

  // Move player
  player.x = nx;
  player.y = ny;
  audio.step();

  // Hazard tiles
  const tile = region.tiles[ny][nx];
  if (tile === 'swamp_water' && !hasStatus(player.statuses, 'poison') && Math.random() < 0.35) {
    applyStatus(player.statuses, 'poison', 3, 6);
    fx?.floatText(player.x, player.y, 'Keracunan Rawa!', '#4ade80');
    pushLog(world, 'Air Rawa Terkutuk meracuni kaki Anda! Gunakan jembatan atau Penawar Racun.', 'survival');
  } else if (tile === 'trap_spike') {
    const trapDmg = 15 + region.dangerLevel * 5;
    player.hp = Math.max(1, player.hp - trapDmg);
    applyStatus(player.statuses, 'bleed', 2, 6);
    fx?.floatText(player.x, player.y, `Duri -${trapDmg}!`, '#ef4444', true);
    fx?.shake(5);
    audio.hit();
    pushLog(world, `Menginjak jebakan duri kuno (-${trapDmg} HP & Pendarahan)!`, 'combat');
  }

  const vision = hasStatus(player.statuses, 'night_vision')
    ? 9
    : world.hour >= 20 || world.hour < 5
      ? 5
      : 7;
  revealFog(region, player.x, player.y, vision);
  return { acted: true };
}

const WORLD_EVENTS = [
  'Petualang Lyran baru saja membuka Peti Emas di Reruntuhan Kuno!',
  'Pedagang keliling tiba di Desa Valdris membawa persediaan Kunci Perak.',
  'Sera dan kelompoknya menaklukkan kawanan Bandit Rimba di Hutan Kegelapan.',
  'Gemuruh terdengar dari Gua Vulkanik Ignis — Naga Obsidian sedang terjaga!',
  'Kabut beracun menebal di Rawa Terkutuk; Jamur Bercahaya tumbuh subur.',
  'Alden mengajak petualang baru berlatih di alun-alun Desa Valdris.',
  'Bounty baru tersedia di Papan Misi Guild Valdris.',
];

// Advance 1 full overworld turn: cooldowns, survival, status ticks, allies follow, enemy patrol/chase -> collision triggers Battle Event
export function advanceWorldTurn(
  player: PlayerState,
  world: WorldState,
  fx?: FxSink
): { triggeredBattleMob?: MonsterEntity } {
  world.turn += 1;
  world.minute += 12;
  if (world.minute >= 60) {
    world.minute -= 60;
    world.hour += 1;
    if (world.hour >= 24) {
      world.hour = 0;
      world.day += 1;
      pushWorldFeed(world, `Hari ke-${world.day} fajar menyingsing di Kerajaan Valdris.`);
    }
  }

  const region = world.regions[player.regionId];
  const d = getDerivedStats(player);

  // Sync caps
  player.maxHp = d.maxHp;
  player.maxMp = d.maxMp;
  player.maxStamina = d.maxStamina;
  player.hp = Math.min(player.hp, player.maxHp);
  player.mp = Math.min(player.mp, player.maxMp);
  player.stamina = Math.min(player.stamina, player.maxStamina);

  // Cooldowns tick
  Object.keys(player.cooldowns).forEach((k) => {
    if (player.cooldowns[k] > 0) player.cooldowns[k] -= 1;
  });

  // Natural regeneration (slowed when hungry/thirsty)
  const regenFactor = d.isHungry || d.isThirsty ? 0.3 : 1.0;
  if (region.isSafeZone) {
    player.hp = Math.min(player.maxHp, player.hp + Math.round(6 * regenFactor));
    player.mp = Math.min(player.maxMp, player.mp + Math.round(6 * regenFactor));
    player.stamina = Math.min(player.maxStamina, player.stamina + 8);
  } else {
    player.stamina = Math.min(player.maxStamina, player.stamina + Math.round(4 * regenFactor));
    const mpRegen = (hasPassive(player, 'mage') ? 3 : 1) + Math.floor(d.wis / 10);
    player.mp = Math.min(player.maxMp, player.mp + Math.round(mpRegen * regenFactor));
  }

  // Hunger & Thirst gradual decay (mitigated by VIT)
  const vitSave = Math.min(0.45, player.stats.vit * 0.02);
  if (world.turn % 2 === 0 && !region.isSafeZone) {
    player.hunger = Math.max(0, Number((player.hunger - 0.85 * (1 - vitSave)).toFixed(1)));
    player.thirst = Math.max(0, Number((player.thirst - 1.05 * (1 - vitSave)).toFixed(1)));
  } else if (world.turn % 5 === 0 && region.isSafeZone) {
    player.hunger = Math.max(0, Number((player.hunger - 0.5).toFixed(1)));
    player.thirst = Math.max(0, Number((player.thirst - 0.6).toFixed(1)));
  }

  if (player.hunger <= 0 || player.thirst <= 0) {
    const starveDmg = (player.hunger <= 0 ? 4 : 0) + (player.thirst <= 0 ? 5 : 0);
    player.hp = Math.max(0, player.hp - starveDmg);
    fx?.floatText(player.x, player.y, `-${starveDmg} Kelaparan/Haus`, '#f97316');
    if (world.turn % 3 === 0) {
      pushLog(world, 'Anda kehabisan makan/minum! Segera makan atau minum dari ransel (I) / Quick-Slot!', 'survival');
    }
  }

  // Player status ticks
  player.statuses.forEach((st) => {
    if (st.type === 'burn' || st.type === 'poison' || st.type === 'bleed') {
      player.hp = Math.max(0, player.hp - st.power);
      const col = st.type === 'burn' ? '#f97316' : st.type === 'poison' ? '#4ade80' : '#ef4444';
      fx?.floatText(player.x, player.y, `-${st.power}`, col);
    }
    st.turns -= 1;
  });
  player.statuses = player.statuses.filter((s) => s.turns > 0);

  // Resource nodes respawn
  region.resources.forEach((r) => {
    if (r.depletedTurns > 0) r.depletedTurns -= 1;
  });

  // Allies follow player on overworld (combat happens inside Battle Event)
  player.allies = player.allies.filter((ally) => {
    if (ally.turnsRemaining !== undefined) {
      ally.turnsRemaining -= 1;
      if (ally.turnsRemaining <= 0) {
        pushLog(world, `${ally.name} kembali menjadi abu.`, 'combat');
        return false;
      }
    }
    return ally.hp > 0;
  });

  player.allies.forEach((ally) => {
    ally.statuses.forEach((s) => { s.turns -= 1; });
    ally.statuses = ally.statuses.filter((s) => s.turns > 0);

    // Cleric companion gently heals injured player during exploration
    if (ally.jobId === 'cleric' && player.hp < player.maxHp * 0.7 && Math.random() < 0.45) {
      const heal = 22 + player.baseLevel * 3;
      player.hp = Math.min(player.maxHp, player.hp + heal);
      fx?.floatText(player.x, player.y, `+${heal} HP (${ally.name})`, '#fde047');
      fx?.vfx(player.x, player.y, 'heal', '#fde047');
    }

    const distP = Math.abs(ally.x - player.x) + Math.abs(ally.y - player.y);
    if (distP > 2) {
      const path = findPath(region, ally.x, ally.y, player.x, player.y, true);
      if (path.length > 1) {
        const step = path[0];
        if (
          !region.monsters.some((m) => m.x === step.x && m.y === step.y) &&
          !player.allies.some((o) => o.id !== ally.id && o.x === step.x && o.y === step.y)
        ) {
          ally.x = step.x;
          ally.y = step.y;
        }
      }
    }
  });

  // Enemy overworld patrol & pursuit: colliding / catching up triggers Event Pertempuran!
  const playerStealthed = hasStatus(player.statuses, 'stealth');
  let triggeredBattleMob: MonsterEntity | undefined;
  const mobsCopy = [...region.monsters];

  for (const mob of mobsCopy) {
    if (mob.hp <= 0) continue;

    // Status DoT tick on overworld
    mob.statuses.forEach((st) => {
      if (st.type === 'burn' || st.type === 'poison' || st.type === 'bleed') {
        mob.hp -= st.power;
        const col = st.type === 'burn' ? '#f97316' : st.type === 'poison' ? '#4ade80' : '#ef4444';
        fx?.floatText(mob.x, mob.y, `-${st.power}`, col);
      }
      st.turns -= 1;
    });
    const isFrozenOrStunned = hasStatus(mob.statuses, 'freeze') || hasStatus(mob.statuses, 'stun');
    const isSlowed = hasStatus(mob.statuses, 'slow');
    mob.statuses = mob.statuses.filter((s) => s.turns > 0);

    if (mob.hp <= 0) {
      handleMonsterDeath(player, world, region, mob, fx);
      continue;
    }

    if (isFrozenOrStunned) continue;
    if (isSlowed && world.turn % 2 === 0) continue;

    const distToPlayer = Math.abs(mob.x - player.x) + Math.abs(mob.y - player.y);
    if (!playerStealthed && distToPlayer <= 5) mob.alerted = true;
    if (distToPlayer > 10) mob.alerted = false;

    // Already adjacent & alerted -> Collision triggers Battle Event!
    if (!playerStealthed && mob.alerted && distToPlayer <= 1) {
      triggeredBattleMob = mob;
      break;
    }

    if (!mob.alerted) {
      if (Math.random() < 0.25) {
        const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
        const [wx, wy] = dirs[Math.floor(Math.random() * 4)];
        const nx = mob.x + wx;
        const ny = mob.y + wy;
        if (
          nx > 1 && nx < region.width - 2 && ny > 1 && ny < region.height - 2 &&
          isTileWalkable(region.tiles[ny][nx]) &&
          region.tiles[ny][nx] !== 'portal' &&
          !region.monsters.some((o) => o.x === nx && o.y === ny) &&
          !(nx === player.x && ny === player.y)
        ) {
          mob.x = nx;
          mob.y = ny;
        }
      }
      continue;
    }

    if (playerStealthed) continue;

    // Move 1 step toward player
    const path = findPath(region, mob.x, mob.y, player.x, player.y, true);
    if (path.length > 0) {
      const step = path[0];
      if (step.x === player.x && step.y === player.y) {
        // Collided directly into player!
        triggeredBattleMob = mob;
        break;
      }
      if (
        !region.monsters.some((o) => o.x === step.x && o.y === step.y) &&
        !player.allies.some((a) => a.x === step.x && a.y === step.y)
      ) {
        mob.x = step.x;
        mob.y = step.y;

        // Check if stepping brought mob into immediate collision with player
        const newDist = Math.abs(mob.x - player.x) + Math.abs(mob.y - player.y);
        if (newDist <= 1) {
          triggeredBattleMob = mob;
          break;
        }
      }
    }
  }
  region.traps = region.traps.filter((t) => !t.triggered);

  // Roaming Adventurer NPCs
  region.npcs.forEach((npc) => {
    if (!npc.roams || Math.random() > 0.3) return;
    const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    const [dx, dy] = dirs[Math.floor(Math.random() * 4)];
    const nx = npc.x + dx;
    const ny = npc.y + dy;
    if (
      nx > 2 && nx < region.width - 3 && ny > 2 && ny < region.height - 3 &&
      isTileWalkable(region.tiles[ny][nx]) &&
      region.tiles[ny][nx] !== 'portal' &&
      !(nx === player.x && ny === player.y) &&
      !region.npcs.some((o) => o.x === nx && o.y === ny) &&
      !region.monsters.some((m) => m.x === nx && m.y === ny)
    ) {
      npc.x = nx;
      npc.y = ny;
    }
  });

  // Periodic monster respawn in wild zones
  if (!region.isSafeZone) {
    region.respawnTimer += 1;
    if (region.respawnTimer >= 14 && region.monsters.length < region.maxMonsters && region.spawnTable.length > 0) {
      region.respawnTimer = 0;
      for (let tries = 0; tries < 20; tries++) {
        const rx = 3 + Math.floor(Math.random() * (MAP_W - 6));
        const ry = 3 + Math.floor(Math.random() * (MAP_H - 6));
        if (
          isTileWalkable(region.tiles[ry][rx]) &&
          region.tiles[ry][rx] !== 'portal' &&
          Math.hypot(rx - player.x, ry - player.y) > 7 &&
          !region.monsters.some((m) => m.x === rx && m.y === ry)
        ) {
          const tplId = region.spawnTable[Math.floor(Math.random() * region.spawnTable.length)];
          region.monsters.push(spawnMonsterInstance(tplId, rx, ry));
          break;
        }
      }
    }
  }

  // MMO-Lite living world feed event every ~18 turns
  if (world.turn % 18 === 0) {
    const ev = WORLD_EVENTS[Math.floor(Math.random() * WORLD_EVENTS.length)];
    pushWorldFeed(world, ev);
  }

  return { triggeredBattleMob };
}

export function equipItem(player: PlayerState, world: WorldState, uid: string): { ok: boolean; msg: string } {
  const idx = player.inventory.findIndex((i) => i.uid === uid);
  if (idx === -1) return { ok: false, msg: 'Item tidak ditemukan di ransel.' };
  const inst = player.inventory[idx];
  const tpl = ITEM_TEMPLATES[inst.templateId];
  if (!tpl) return { ok: false, msg: 'Template item tidak valid.' };
  const slotMap: Partial<Record<string, EquipSlot>> = {
    weapon: 'weapon',
    helm: 'helm',
    armor: 'armor',
    boots: 'boots',
    accessory: 'accessory',
  };
  const slot = slotMap[tpl.category];
  if (!slot) return { ok: false, msg: 'Item ini tidak bisa dipakai sebagai perlengkapan.' };

  // Strict Grade Level check
  const reqLv = tpl.minLevel || 1;
  if (player.baseLevel < reqLv) {
    audio.error();
    const msg = `Grade Level tidak cukup! ${inst.name} membutuhkan Base Lv. ${reqLv} (Level Anda: Lv. ${player.baseLevel}).`;
    pushLog(world, msg, 'system');
    return { ok: false, msg };
  }

  player.inventory.splice(idx, 1);
  const previous = player.equipment[slot];
  if (previous) player.inventory.push(previous);
  player.equipment[slot] = inst;

  const d = getDerivedStats(player);
  player.maxHp = d.maxHp;
  player.maxMp = d.maxMp;
  player.maxStamina = d.maxStamina;
  player.hp = Math.min(player.hp, player.maxHp);
  player.mp = Math.min(player.mp, player.maxMp);

  // Check mismatch penalty warning
  let penaltyWarn = '';
  if (slot === 'weapon') {
    const aff = getWeaponAffinity(player.activeJob, tpl.weaponType);
    if (aff.status === 'penalty') {
      penaltyWarn = ` (PERINGATAN: ${aff.label})`;
    }
  } else if (tpl.armorClass && tpl.armorClass !== 'all') {
    const aff = getArmorAffinity(player.activeJob, tpl.armorClass);
    if (aff.status === 'penalty') {
      penaltyWarn = ` (PERINGATAN: ${aff.label})`;
    }
  }

  audio.uiClick();
  const msg = `Memakai ${inst.name}${penaltyWarn}.`;
  pushLog(world, msg, 'system');
  return { ok: true, msg };
}

export function restAtCampfireOrInn(player: PlayerState, world: WorldState, isInn: boolean): boolean {
  if (isInn) {
    const cost = hasPassive(player, 'bard') ? 16 : 20;
    if (player.gold < cost) {
      audio.error();
      pushLog(world, `Gold tidak cukup untuk menginap (butuh ${cost} Gold).`, 'system');
      return false;
    }
    player.gold -= cost;
    player.hunger = 100;
    player.thirst = 100;
  } else {
    player.hunger = Math.max(0, player.hunger - 8);
    player.thirst = Math.max(0, player.thirst - 8);
  }
  const d = getDerivedStats(player);
  player.maxHp = d.maxHp;
  player.maxMp = d.maxMp;
  player.maxStamina = d.maxStamina;
  player.hp = player.maxHp;
  player.mp = player.maxMp;
  player.stamina = player.maxStamina;
  player.statuses = player.statuses.filter((s) => !['poison', 'burn', 'bleed', 'curse', 'slow'].includes(s.type));
  player.allies.forEach((a) => { a.hp = a.maxHp; });

  world.hour = (world.hour + 6) % 24;
  if (world.hour < 6) world.day += 1;
  audio.campfire();
  pushLog(world, isInn ? 'Beristirahat pulas di Penginapan Fajar Hangat. HP, MP, Lapar & Haus penuh!' : 'Beristirahat hangat di Api Unggun. HP, MP & Stamina pulih penuh!', 'survival');
  return true;
}

export function recruitNpcToParty(player: PlayerState, world: WorldState, npc: NpcEntity): { ok: boolean; msg: string } {
  const partyNpcs = player.allies.filter((a) => a.kind === 'party_npc');
  if (partyNpcs.length >= 2) {
    audio.error();
    return { ok: false, msg: 'Party sudah penuh (maksimal 2 petualang sekutu).' };
  }
  const cost = Math.round((npc.recruitCost || 60) * (hasPassive(player, 'bard') ? 0.8 : 1));
  if (player.gold < cost) {
    audio.error();
    return { ok: false, msg: `Gold tidak cukup (butuh ${cost} Gold).` };
  }
  player.gold -= cost;
  const region = world.regions[player.regionId];
  region.npcs = region.npcs.filter((n) => n.id !== npc.id);

  player.allies.push({
    id: `ally_${npc.id}`,
    sourceNpcId: npc.id,
    name: npc.name,
    spriteKey: npc.spriteKey,
    kind: 'party_npc',
    jobId: npc.jobId,
    tactic: 'aggressive',
    x: npc.x,
    y: npc.y,
    hp: npc.maxHp,
    maxHp: npc.maxHp,
    atk: npc.atk,
    def: npc.def,
    range: npc.range,
    statuses: [],
    hitFlash: 0,
  });

  audio.levelUp();
  pushLog(world, `${npc.name} bergabung ke dalam Party Anda!`, 'system');
  pushWorldFeed(world, `${npc.name} resmi bergabung dengan party ${player.name}.`);
  return { ok: true, msg: `${npc.name} kini bertarung bersama Anda!` };
}

export function setAllyTactic(player: PlayerState, allyId: string, tactic: PartyTactic) {
  const ally = player.allies.find((a) => a.id === allyId);
  if (ally) {
    ally.tactic = tactic;
    audio.uiClick();
  }
}

export function dismissPartyAlly(player: PlayerState, world: WorldState, allyId: string): { ok: boolean; msg: string } {
  const idx = player.allies.findIndex((a) => a.id === allyId);
  if (idx === -1) return { ok: false, msg: 'Anggota party tidak ditemukan.' };
  const ally = player.allies[idx];
  player.allies.splice(idx, 1);

  if (ally.kind === 'party_npc') {
    const freshTownNpcs = createInitialRegions().desa_awal.npcs;
    const orig = freshTownNpcs.find(
      (n) => (ally.sourceNpcId && n.id === ally.sourceNpcId) || n.name === ally.name
    );
    const townNpcs = world.regions.desa_awal.npcs;
    if (orig && !townNpcs.some((n) => n.id === orig.id)) {
      townNpcs.push({ ...orig });
    }
    audio.uiClick();
    const msg = `${ally.name} dibatalkan dari Party dan kembali ke Alun-Alun Desa Valdris.`;
    pushLog(world, msg, 'system');
    pushWorldFeed(world, `${ally.name} berpisah secara baik-baik dari party ${player.name}.`);
    return { ok: true, msg };
  }

  audio.uiClick();
  const msg = `${ally.name} dibubarkan.`;
  pushLog(world, msg, 'system');
  return { ok: true, msg };
}

// =========================================================================
// COLLISION-TRIGGERED TURN-BASED BATTLE EVENT ENGINE
// =========================================================================

let battleLogSeq = 1;
function makeBattleLog(text: string, tone: BattleLogLine['tone']): BattleLogLine {
  return { id: `bl_${Date.now().toString(36)}_${battleLogSeq++}`, text, tone };
}

export type BattleAction =
  | { type: 'attack'; targetId: string }
  | { type: 'skill'; skill: SkillDef; targetId?: string }
  | { type: 'item'; templateId: string; targetId?: string }
  | { type: 'guard' }
  | { type: 'flee' };

export function createBattleEncounter(
  player: PlayerState,
  world: WorldState,
  leadMob: MonsterEntity
): BattleEncounter {
  const region = world.regions[player.regionId];
  const enemies: MonsterEntity[] = [leadMob];

  // Determine multi-mob group size (2–3 enemies in most battles, Bosses bring escorts)
  const isDeepDungeon = (region.dungeonFloor || 0) >= 2;
  let desiredCount = 2;
  if (leadMob.tier === 'boss') {
    desiredCount = region.dangerLevel >= 4 || isDeepDungeon ? 3 : 2;
  } else if (region.dangerLevel <= 1) {
    desiredCount = Math.random() < 0.65 ? 2 : 1;
  } else if (region.dangerLevel <= 3 && !isDeepDungeon) {
    desiredCount = Math.random() < 0.45 ? 3 : 2;
  } else {
    desiredCount = Math.random() < 0.62 ? 3 : 2;
  }

  // 1. Pull nearby alive monsters on the map within 4 tiles (closest first)
  const nearbyMapMobs = region.monsters
    .filter(
      (m) =>
        m.id !== leadMob.id &&
        m.hp > 0 &&
        m.tier !== 'boss' &&
        Math.abs(m.x - leadMob.x) + Math.abs(m.y - leadMob.y) <= 4
    )
    .sort(
      (a, b) =>
        Math.abs(a.x - leadMob.x) +
        Math.abs(a.y - leadMob.y) -
        (Math.abs(b.x - leadMob.x) + Math.abs(b.y - leadMob.y))
    );

  for (const mob of nearbyMapMobs) {
    if (enemies.length >= desiredCount) break;
    enemies.push(mob);
  }

  // 2. Spawn pack reinforcements / boss escorts if fewer than desiredCount
  const escortPool = region.spawnTable.filter((tplId) => MONSTER_TEMPLATES[tplId]?.tier !== 'boss');
  const fallbackPool = escortPool.length > 0 ? escortPool : region.spawnTable;
  while (enemies.length < desiredCount && fallbackPool.length > 0) {
    const pickTpl = fallbackPool[Math.floor(Math.random() * fallbackPool.length)];
    const extra = spawnMonsterInstance(pickTpl, leadMob.x, leadMob.y);
    extra.id = `${extra.id}_pack`;
    // Slightly soften reinforcement HP so multi-mob battles stay brisk and tactical
    extra.maxHp = Math.max(18, Math.round(extra.maxHp * 0.85));
    extra.hp = extra.maxHp;
    region.monsters.push(extra);
    enemies.push(extra);
  }

  const enemyNames = enemies.map((e) => `${e.name} (Lv.${e.level})`).join(', ');
  const intro =
    leadMob.tier === 'boss'
      ? `BOSS & PENGAWAL MUNCUL (${enemies.length} Musuh)! ${enemyNames} menghadang jalan Anda!`
      : enemies.length > 1
        ? `Pertempuran Grup (${enemies.length} Musuh)! ${enemyNames} mengepung Anda!`
        : `Event Pertempuran dimulai melawan ${enemyNames}!`;

  pushLog(world, intro, 'combat');

  return {
    id: `bat_${Date.now().toString(36)}`,
    regionId: player.regionId,
    enemies,
    selectedEnemyId: leadMob.id,
    round: 1,
    isGuarding: false,
    log: [
      makeBattleLog(intro, 'system'),
      makeBattleLog(
        enemies.length > 1
          ? 'Klik kartu musuh untuk berganti target, atau gunakan Skill AoE (1–4) untuk menghantam seluruh musuh sekaligus!'
          : 'Pilih Serang Dasar, Skill Job (1–4), Item Tempur, Bertahan, atau Kabur.',
        'system'
      ),
    ],
    status: 'active',
  };
}

export function executeBattleAction(
  player: PlayerState,
  world: WorldState,
  battle: BattleEncounter,
  action: BattleAction
): BattleEncounter {
  if (battle.status !== 'active') return battle;

  const region = world.regions[battle.regionId];
  const d = getDerivedStats(player);
  const newLog = [...battle.log];
  const addLine = (text: string, tone: BattleLogLine['tone']) => {
    newLog.push(makeBattleLog(text, tone));
  };

  let aliveEnemies = battle.enemies.filter((e) => e.hp > 0);
  if (aliveEnemies.length === 0) {
    return { ...battle, status: 'victory', log: newLog.slice(-40) };
  }

  let selectedTarget =
    aliveEnemies.find((e) => e.id === (action.type === 'attack' || action.type === 'skill' || action.type === 'item' ? action.targetId : battle.selectedEnemyId)) ||
    aliveEnemies.find((e) => e.id === battle.selectedEnemyId) ||
    aliveEnemies[0];

  const totalVictory = {
    exp: battle.victorySummary?.exp || 0,
    jobExp: battle.victorySummary?.jobExp || 0,
    gold: battle.victorySummary?.gold || 0,
    drops: [...(battle.victorySummary?.drops || [])],
  };

  const processDeaths = () => {
    battle.enemies.forEach((mob) => {
      if (mob.hp <= 0 && region.monsters.some((rm) => rm.id === mob.id)) {
        const reward = handleMonsterDeath(player, world, region, mob);
        totalVictory.exp += reward.exp;
        totalVictory.jobExp += reward.jobExp;
        totalVictory.gold += reward.gold;
        totalVictory.drops.push(...reward.drops);
        addLine(`${mob.name} tumbang! (+${reward.exp} EXP, +${reward.gold}G)`, 'loot');
        if (reward.drops.length > 0) {
          addLine(`Loot jatuh: ${reward.drops.join(', ')}`, 'loot');
        }
      }
    });
    aliveEnemies = battle.enemies.filter((e) => e.hp > 0);
  };

  let isGuarding = false;

  // === 1. PLAYER ACTION PHASE ===
  if (action.type === 'attack') {
    const isStealth = hasStatus(player.statuses, 'stealth');
    const isCrit = isStealth || Math.random() * 100 < d.critChance;
    const critMult = isCrit ? (hasPassive(player, 'rogue') ? 1.9 : 1.65) : 1.0;
    const isMagicWeapon = d.weaponType === 'staff' || d.weaponType === 'grimoire';
    const baseOffense = isMagicWeapon ? d.mag : d.atk;

    let mobDef = isMagicWeapon ? Math.round(selectedTarget.def * 0.45) : selectedTarget.def;
    if (hasStatus(selectedTarget.statuses, 'armor_break')) mobDef = Math.max(0, mobDef - 12);

    let dmg = Math.max(4, Math.round((baseOffense - mobDef * 0.52) * critMult * (0.92 + Math.random() * 0.16)));
    if (isStealth) {
      dmg = Math.round(dmg * 1.4);
      player.statuses = player.statuses.filter((s) => s.type !== 'stealth');
    }

    selectedTarget.hp = Math.max(0, selectedTarget.hp - dmg);
    selectedTarget.hitFlash = 1;
    audio.slash();
    gainWeaponMastery(player, world, d.weaponType, 7);
    addLine(
      `${player.name} menyerang ${selectedTarget.name}${isCrit ? ' (KRITIS!)' : ''} sebesar ${dmg} damage!`,
      'player'
    );
    processDeaths();
  } else if (action.type === 'guard') {
    isGuarding = true;
    player.stamina = Math.min(player.maxStamina, player.stamina + 14);
    player.mp = Math.min(player.maxMp, player.mp + 6);
    audio.uiClick();
    addLine(`${player.name} mengambil kuda-kuda Bertahan (Damage diterima -45%, +14 STM, +6 MP).`, 'player');
  } else if (action.type === 'flee') {
    const lead = aliveEnemies[0];
    const hasBoss = aliveEnemies.some((e) => e.tier === 'boss');
    const stealthBonus = hasStatus(player.statuses, 'stealth') ? 35 : 0;
    const fleeChance = Math.max(
      25,
      Math.min(94, Math.round(54 + (d.agi - lead.agi) * 2.4 + stealthBonus - (hasBoss ? 20 : 0)))
    );
    if (Math.random() * 100 <= fleeChance) {
      audio.step();
      // Remove spawned temporary pack reinforcements on flee so map doesn't get cluttered
      region.monsters = region.monsters.filter((m) => !m.id.endsWith('_pack'));
      // Calm remaining map enemies and nudge them 1 tile back if possible
      aliveEnemies.forEach((m) => {
        if (m.id.endsWith('_pack')) return;
        m.alerted = false;
        const dx = Math.sign(m.x - player.x) || 1;
        const dy = Math.sign(m.y - player.y);
        const nx = m.x + dx;
        const ny = m.y + dy;
        if (
          nx > 1 && nx < region.width - 2 && ny > 1 && ny < region.height - 2 &&
          isTileWalkable(region.tiles[ny][nx]) &&
          !region.monsters.some((o) => o.id !== m.id && o.x === nx && o.y === ny)
        ) {
          m.x = nx;
          m.y = ny;
        }
      });
      pushLog(world, 'Anda berhasil melarikan diri dari pertempuran!', 'combat');
      return {
        ...battle,
        status: 'fled',
        log: [...newLog, makeBattleLog('Berhasil kabur dari pertempuran!', 'system')].slice(-40),
      };
    } else {
      audio.error();
      addLine(`Gagal kabur! (Peluang ${fleeChance}%) Musuh menutup jalan mundur!`, 'enemy');
    }
  } else if (action.type === 'skill') {
    const skill = action.skill;
    const jobProg = player.jobProgress[player.activeJob];
    const cd = player.cooldowns[skill.id] || 0;
    if (jobProg.level < skill.unlockJobLevel) {
      audio.error();
      addLine(`${skill.name} terkunci (Butuh Job Lv. ${skill.unlockJobLevel}).`, 'system');
      return { ...battle, log: newLog.slice(-40) };
    }
    if (cd > 0) {
      audio.error();
      addLine(`${skill.name} masih Cooldown (${cd} giliran).`, 'system');
      return { ...battle, log: newLog.slice(-40) };
    }
    if (player.mp < skill.mpCost) {
      audio.error();
      addLine(`MP tidak cukup untuk ${skill.name} (butuh ${skill.mpCost} MP).`, 'system');
      return { ...battle, log: newLog.slice(-40) };
    }
    if (player.stamina < skill.staminaCost) {
      audio.error();
      addLine(`Stamina tidak cukup untuk ${skill.name} (butuh ${skill.staminaCost} STM).`, 'system');
      return { ...battle, log: newLog.slice(-40) };
    }

    player.mp -= skill.mpCost;
    player.stamina -= skill.staminaCost;
    if (skill.cooldown > 0) player.cooldowns[skill.id] = skill.cooldown + 1;

    // Self status
    if (skill.selfStatus) {
      const dur = Math.round(skill.selfStatus.turns * (hasPassive(player, 'alchemist') ? 1.4 : 1));
      applyStatus(player.statuses, skill.selfStatus.type, dur, skill.selfStatus.power);
      addLine(`${player.name} mengaktifkan ${skill.name} (${STATUS_LABELS[skill.selfStatus.type].name})!`, 'player');
    }

    // Purify
    if (skill.special === 'purify') {
      player.statuses = player.statuses.filter((s) => !['poison', 'burn', 'bleed', 'curse', 'slow'].includes(s.type));
      player.allies.forEach((al) => {
        al.statuses = al.statuses.filter((s) => !['poison', 'burn', 'bleed', 'curse', 'slow'].includes(s.type));
      });
      audio.heal();
      addLine(`${skill.name} membersihkan seluruh racun dan kutukan party!`, 'player');
    }

    // Heal
    if (skill.healAmount) {
      const clericMult = hasPassive(player, 'cleric') ? 1.3 : 1.0;
      const healVal = Math.round((skill.healAmount + d.wis * 1.9 + d.mag * 0.45) * clericMult);
      player.hp = Math.min(player.maxHp, player.hp + healVal);
      audio.heal();
      addLine(`${skill.name} memulihkan +${healVal} HP Anda.`, 'player');
      player.allies.forEach((al) => {
        const ah = Math.round(healVal * 0.8);
        al.hp = Math.min(al.maxHp, al.hp + ah);
        addLine(`${al.name} ikut pulih +${ah} HP.`, 'ally');
      });
    }

    // Party Buff
    if (skill.special === 'party_buff') {
      player.allies.forEach((al) => {
        applyStatus(al.statuses, skill.selfStatus?.type || 'buff_str', 4, 10);
      });
      if (player.allies.length > 0) {
        addLine(`Seluruh anggota party mendapat aura ${skill.name}!`, 'ally');
      }
    }

    // Special: Trap inside battle -> instant ambush spike damage + bleed
    if (skill.special === 'trap') {
      const dmg = Math.max(10, Math.round(d.atk * 1.35 + 10 - selectedTarget.def * 0.35));
      selectedTarget.hp = Math.max(0, selectedTarget.hp - dmg);
      applyStatus(selectedTarget.statuses, 'bleed', 3, 10);
      applyStatus(selectedTarget.statuses, 'slow', 2, 1);
      audio.hit();
      addLine(`${skill.name} menjepit ${selectedTarget.name} sebesar ${dmg} damage (+Berdarah & Lambat)!`, 'player');
      processDeaths();
    } else if (skill.special === 'dash_back') {
      applyStatus(player.statuses, 'buff_agi', 3, 14);
      const quickDmg = Math.max(6, Math.round(d.atk * 0.9 - selectedTarget.def * 0.4));
      selectedTarget.hp = Math.max(0, selectedTarget.hp - quickDmg);
      audio.step();
      addLine(`${skill.name}! Menghindar lincah (AGI+) sambil melepas tembakan balik ${quickDmg} damage ke ${selectedTarget.name}!`, 'player');
      processDeaths();
    } else if (skill.special === 'summon_skeleton') {
      const skeletons = player.allies.filter((a) => a.kind === 'skeleton');
      if (skeletons.length >= 2) {
        player.allies = player.allies.filter((a) => a.id !== skeletons[0].id);
      }
      player.allies.push({
        id: `skel_${Date.now()}`,
        name: 'Prajurit Tengkorak',
        spriteKey: 'ally_skeleton',
        kind: 'skeleton',
        tactic: 'aggressive',
        x: player.x,
        y: player.y,
        hp: 70 + player.baseLevel * 12,
        maxHp: 70 + player.baseLevel * 12,
        atk: 15 + Math.round(d.mag * 0.55),
        def: 8 + player.baseLevel,
        range: 1,
        turnsRemaining: 12,
        statuses: [],
        hitFlash: 0,
      });
      audio.magic();
      addLine('Prajurit Tengkorak bangkit dari kegelapan untuk bertarung di sisi Anda!', 'ally');
    } else if (skill.damageMult || (skill.statusApply && skill.targetType !== 'self')) {
      const targets = skill.aoeRadius > 0 ? aliveEnemies : [selectedTarget];
      if (skill.damageType === 'physical') audio.slash();
      else audio.magic();

      const isStealth = hasStatus(player.statuses, 'stealth');
      let totalDrained = 0;

      targets.forEach((mob) => {
        if (skill.damageMult) {
          const isPhys = skill.damageType === 'physical';
          const baseStat = isPhys ? d.atk : d.mag;
          let mult = skill.damageMult;
          if (skill.damageType === 'holy' && mob.isUndead) mult *= 2.0;
          if (skill.special === 'backstab' && isStealth) mult *= 2.0;

          const isCrit = isStealth || Math.random() * 100 < d.critChance + 8;
          const critMult = isCrit ? (hasPassive(player, 'rogue') ? 1.85 : 1.6) : 1.0;
          let mobDef = isPhys ? mob.def : Math.round(mob.def * 0.45);
          if (hasStatus(mob.statuses, 'armor_break')) mobDef = Math.max(0, mobDef - 12);

          const dmg = Math.max(
            6,
            Math.round((baseStat * mult - mobDef * 0.48) * critMult * (0.92 + Math.random() * 0.16))
          );
          mob.hp = Math.max(0, mob.hp - dmg);
          mob.hitFlash = 1;
          if (skill.special === 'drain') totalDrained += Math.round(dmg * 0.5);
          if (skill.special === 'gold_steal') {
            const stolen = 12 + mob.level * 4;
            player.gold += stolen;
            addLine(`Merampas +${stolen} Gold dari ${mob.name}!`, 'loot');
          }
          addLine(
            `${skill.name} menghantam ${mob.name}${isCrit ? ' (KRITIS!)' : ''} sebesar ${dmg} damage!`,
            'player'
          );
        }

        if (skill.statusApply && mob.hp > 0 && Math.random() < skill.statusApply.chance) {
          applyStatus(mob.statuses, skill.statusApply.type, skill.statusApply.turns, skill.statusApply.power);
          addLine(`${mob.name} terkena efek ${STATUS_LABELS[skill.statusApply.type].name}!`, 'player');
        }

        if (skill.special === 'knockback' && mob.hp > 0) {
          applyStatus(mob.statuses, 'stun', 1, 1);
          addLine(`${mob.name} terhempas dan Pingsan 1 giliran!`, 'player');
        }
      });

      if (totalDrained > 0) {
        player.hp = Math.min(player.maxHp, player.hp + totalDrained);
        addLine(`Menyerap +${totalDrained} HP dari energi musuh!`, 'player');
      }
      if (isStealth && targets.length > 0) {
        player.statuses = player.statuses.filter((s) => s.type !== 'stealth');
      }
      gainWeaponMastery(player, world, d.weaponType, 9);
      processDeaths();
    }
  } else if (action.type === 'item') {
    const tpl = ITEM_TEMPLATES[action.templateId];
    if (!tpl || countItem(player, action.templateId) <= 0) {
      audio.error();
      addLine('Item tidak tersedia!', 'system');
      return { ...battle, log: newLog.slice(-40) };
    }

    if (tpl.utilityAction === 'smoke_bomb') {
      removeItemByTemplate(player, action.templateId, 1);
      audio.magic();
      aliveEnemies.forEach((m) => { m.alerted = false; });
      pushLog(world, 'Melempar Bom Asap dan meloloskan diri dari pertempuran!', 'combat');
      return {
        ...battle,
        status: 'fled',
        log: [...newLog, makeBattleLog('Bom Asap meledak! Anda berhasil kabur 100% aman!', 'system')].slice(-40),
      };
    }

    if (tpl.throwable) {
      removeItemByTemplate(player, action.templateId, 1);
      audio.magic();
      const targets = tpl.throwable.aoeRadius > 0 ? aliveEnemies : [selectedTarget];
      const baseDmg = Math.round(tpl.throwable.damage * (hasPassive(player, 'alchemist') ? 1.35 : 1));
      targets.forEach((m) => {
        m.hp = Math.max(0, m.hp - baseDmg);
        applyStatus(m.statuses, tpl.throwable!.status, 4, 11);
        addLine(`${tpl.name} menghantam ${m.name} (-${baseDmg} HP & ${STATUS_LABELS[tpl.throwable!.status].name})!`, 'player');
      });
      processDeaths();
    } else {
      // Potions, bandages, food
      const ok = useConsumableItem(player, world, action.templateId);
      if (ok) {
        addLine(`${player.name} menggunakan ${tpl.name}.`, 'player');
      } else {
        return { ...battle, log: newLog.slice(-40) };
      }
    }
  }

  // Check victory after player action
  if (aliveEnemies.length === 0) {
    audio.levelUp();
    return {
      ...battle,
      isGuarding: false,
      status: 'victory',
      victorySummary: totalVictory,
      log: [...newLog, makeBattleLog('KEMENANGAN! Seluruh musuh berhasil ditaklukkan!', 'loot')].slice(-40),
    };
  }

  // === 2. ALLY / PARTY PHASE ===
  let allyDefensiveCover = false;
  player.allies = player.allies.filter((a) => {
    if (a.turnsRemaining !== undefined) {
      a.turnsRemaining -= 1;
      if (a.turnsRemaining <= 0) {
        addLine(`${a.name} kembali menjadi abu.`, 'ally');
        return false;
      }
    }
    return a.hp > 0;
  });

  for (const ally of player.allies) {
    if (aliveEnemies.length === 0) break;
    const tactic = ally.tactic || 'aggressive';

    if (tactic === 'defensive') {
      allyDefensiveCover = true;
    }

    // Support / Cleric heals injured player
    if ((ally.jobId === 'cleric' || tactic === 'support') && player.hp < player.maxHp * 0.72) {
      const heal = (ally.jobId === 'cleric' ? 28 : 16) + player.baseLevel * 3;
      player.hp = Math.min(player.maxHp, player.hp + heal);
      audio.heal();
      addLine(`${ally.name} menyembuhkan Anda sebesar +${heal} HP!`, 'ally');
      if (ally.jobId === 'cleric') continue;
    }

    const tgt = aliveEnemies.find((e) => e.id === selectedTarget.id) || aliveEnemies[0];
    const buffAtk = getStatusPower(ally.statuses, 'buff_str');
    const mult = tactic === 'aggressive' ? 1.15 : tactic === 'defensive' ? 0.8 : 0.9;
    const dmg = Math.max(4, Math.round((ally.atk + buffAtk) * mult - tgt.def * 0.45 + (Math.random() * 5 - 2)));
    tgt.hp = Math.max(0, tgt.hp - dmg);
    addLine(
      `${ally.name} [${tactic === 'aggressive' ? 'Agresif' : tactic === 'defensive' ? 'Bertahan' : 'Bantu'}] menyerang ${tgt.name} (-${dmg} HP)!`,
      'ally'
    );
    processDeaths();
  }

  if (aliveEnemies.length === 0) {
    audio.levelUp();
    return {
      ...battle,
      isGuarding: false,
      status: 'victory',
      victorySummary: totalVictory,
      log: [...newLog, makeBattleLog('KEMENANGAN! Party Anda menaklukkan seluruh musuh!', 'loot')].slice(-40),
    };
  }

  // === 3. ENEMY TURN PHASE ===
  const playerStealthed = hasStatus(player.statuses, 'stealth');
  for (const mob of [...aliveEnemies]) {
    if (mob.hp <= 0) continue;

    // Enemy DoTs
    mob.statuses.forEach((st) => {
      if (st.type === 'burn' || st.type === 'poison' || st.type === 'bleed') {
        mob.hp = Math.max(0, mob.hp - st.power);
        addLine(`${mob.name} menerima -${st.power} damage dari ${STATUS_LABELS[st.type].name}.`, 'player');
      }
      st.turns -= 1;
    });
    const isStunned = hasStatus(mob.statuses, 'freeze') || hasStatus(mob.statuses, 'stun');
    const isSlowed = hasStatus(mob.statuses, 'slow');
    mob.statuses = mob.statuses.filter((s) => s.turns > 0);

    if (mob.hp <= 0) {
      processDeaths();
      continue;
    }
    if (isStunned) {
      addLine(`${mob.name} tidak bisa bergerak (Beku/Pingsan)!`, 'system');
      continue;
    }
    if (isSlowed && battle.round % 2 === 0) {
      addLine(`${mob.name} melambat dan melewatkan serangan giliran ini.`, 'system');
      continue;
    }

    const tpl = MONSTER_TEMPLATES[mob.templateId];
    const rawOff = mob.ai === 'caster' ? mob.mag : mob.atk;
    const cursedMult = hasStatus(mob.statuses, 'curse') ? 0.78 : 1.0;

    // Pick target: player (unless stealthed or ally tanks ~28% of hits)
    const aliveAllies = player.allies.filter((a) => a.hp > 0);
    const hitAlly =
      !hasStatus(mob.statuses, 'taunt') &&
      aliveAllies.length > 0 &&
      (playerStealthed || Math.random() < (allyDefensiveCover ? 0.45 : 0.25));

    if (hitAlly) {
      const al = aliveAllies[Math.floor(Math.random() * aliveAllies.length)];
      const alMult = al.tactic === 'defensive' ? 0.7 : 1.0;
      const dmg = Math.max(2, Math.round((rawOff * cursedMult - al.def * 0.5) * alMult));
      al.hp = Math.max(0, al.hp - dmg);
      addLine(`${mob.name} menyerang ${al.name} sebesar ${dmg} damage!`, 'enemy');
      if (al.hp <= 0) {
        addLine(`${al.name} tumbang dalam pertempuran!`, 'enemy');
      }
    } else if (!playerStealthed) {
      if (Math.random() * 100 < d.dodgeChance) {
        addLine(`Anda berhasil MENGHINDAR dari serangan ${mob.name}!`, 'player');
        continue;
      }

      let dmg = Math.max(2, Math.round(rawOff * cursedMult - d.def * 0.54 + (Math.random() * 4 - 2)));
      if (isGuarding) dmg = Math.max(1, Math.round(dmg * 0.55));
      if (allyDefensiveCover) dmg = Math.max(1, Math.round(dmg * 0.8));
      if (hasPassive(player, 'knight') && mob.ai !== 'caster') {
        dmg = Math.max(1, Math.round(dmg * 0.85));
      }

      // Shield absorb
      const shieldSt = player.statuses.find((s) => s.type === 'shield');
      if (shieldSt && shieldSt.power > 0) {
        const absorbed = Math.min(shieldSt.power, dmg);
        shieldSt.power -= absorbed;
        dmg -= absorbed;
        if (shieldSt.power <= 0) {
          player.statuses = player.statuses.filter((s) => s.type !== 'shield');
        }
      }

      if (dmg > 0) {
        player.hp = Math.max(0, player.hp - dmg);
        audio.hit();
        addLine(`${mob.name} menyerang Anda sebesar ${dmg} damage!`, 'enemy');
      } else {
        addLine(`Perisai Anda menahan seluruh serangan ${mob.name}!`, 'player');
      }

      if (tpl?.statusOnHit && Math.random() < tpl.statusOnHit.chance) {
        applyStatus(player.statuses, tpl.statusOnHit.type, tpl.statusOnHit.turns, tpl.statusOnHit.power);
        addLine(`Anda terkena status ${STATUS_LABELS[tpl.statusOnHit.type].name}!`, 'enemy');
      }
    } else {
      addLine(`${mob.name} kebingungan mencari keberadaan Anda (Siluman)!`, 'system');
    }
  }

  // Remove dead allies (if party NPC fell in battle, return them injured to Desa Valdris)
  const fallenNpcs = player.allies.filter((a) => a.hp <= 0 && a.kind === 'party_npc');
  fallenNpcs.forEach((fn) => {
    const freshTownNpcs = createInitialRegions().desa_awal.npcs;
    const orig = freshTownNpcs.find((n) => (fn.sourceNpcId && n.id === fn.sourceNpcId) || n.name === fn.name);
    if (orig && !world.regions.desa_awal.npcs.some((n) => n.id === orig.id)) {
      world.regions.desa_awal.npcs.push({ ...orig });
    }
  });
  player.allies = player.allies.filter((a) => a.hp > 0);

  // === 4. END-OF-ROUND TICKS ===
  // Cooldowns & natural MP/Stamina regen
  Object.keys(player.cooldowns).forEach((k) => {
    if (player.cooldowns[k] > 0) player.cooldowns[k] -= 1;
  });
  player.stamina = Math.min(player.maxStamina, player.stamina + 6);
  const mpRegen = (hasPassive(player, 'mage') ? 3 : 1) + Math.floor(d.wis / 10);
  player.mp = Math.min(player.maxMp, player.mp + mpRegen);

  // Player status ticks
  player.statuses.forEach((st) => {
    if (st.type === 'burn' || st.type === 'poison' || st.type === 'bleed') {
      player.hp = Math.max(0, player.hp - st.power);
      addLine(`Anda menerima -${st.power} HP dari ${STATUS_LABELS[st.type].name}.`, 'enemy');
    }
    st.turns -= 1;
  });
  player.statuses = player.statuses.filter((s) => s.turns > 0);
  player.allies.forEach((a) => {
    a.statuses.forEach((s) => { s.turns -= 1; });
    a.statuses = a.statuses.filter((s) => s.turns > 0);
  });

  // World clock advances gently per battle round
  world.turn += 1;
  world.minute += 6;
  if (world.minute >= 60) {
    world.minute -= 60;
    world.hour = (world.hour + 1) % 24;
  }

  // Final status check
  if (player.hp <= 0) {
    return {
      ...battle,
      round: battle.round + 1,
      isGuarding: false,
      status: 'defeat',
      log: [...newLog, makeBattleLog('Anda tumbang dalam pertempuran...', 'enemy')].slice(-40),
    };
  }

  if (aliveEnemies.length === 0) {
    audio.levelUp();
    return {
      ...battle,
      round: battle.round + 1,
      isGuarding: false,
      status: 'victory',
      victorySummary: totalVictory,
      log: [...newLog, makeBattleLog('KEMENANGAN! Seluruh musuh telah dikalahkan!', 'loot')].slice(-40),
    };
  }

  const nextSelected = aliveEnemies.some((e) => e.id === selectedTarget.id)
    ? selectedTarget.id
    : aliveEnemies[0].id;

  return {
    ...battle,
    selectedEnemyId: nextSelected,
    round: battle.round + 1,
    isGuarding,
    victorySummary: totalVictory,
    log: newLog.slice(-40),
  };
}

export function respawnPlayerInTown(player: PlayerState, world: WorldState) {
  const lostGold = Math.round(player.gold * 0.12);
  player.gold = Math.max(0, player.gold - lostGold);
  player.regionId = 'desa_awal';
  player.x = 13;
  player.y = 11;
  const d = getDerivedStats(player);
  player.hp = Math.round(d.maxHp * 0.8);
  player.mp = Math.round(d.maxMp * 0.8);
  player.stamina = d.maxStamina;
  player.hunger = Math.max(60, player.hunger);
  player.thirst = Math.max(60, player.thirst);
  player.statuses = [];
  repositionAlliesNearPlayer(player, world.regions.desa_awal);
  pushLog(world, `Anda diselamatkan kembali ke Desa Valdris (kehilangan ${lostGold} Gold biaya perawatan).`, 'system');
}

export const STATUS_LABELS: Record<StatusEffectType, { name: string; color: string; isDebuff: boolean }> = {
  burn: { name: 'Terbakar', color: '#f97316', isDebuff: true },
  poison: { name: 'Racun', color: '#4ade80', isDebuff: true },
  freeze: { name: 'Beku', color: '#38bdf8', isDebuff: true },
  bleed: { name: 'Berdarah', color: '#ef4444', isDebuff: true },
  stun: { name: 'Pingsan', color: '#facc15', isDebuff: true },
  slow: { name: 'Lambat', color: '#94a3b8', isDebuff: true },
  curse: { name: 'Kutukan', color: '#a855f7', isDebuff: true },
  armor_break: { name: 'Zirah Retak', color: '#fb923c', isDebuff: true },
  taunt: { name: 'Terpancing', color: '#eab308', isDebuff: true },
  shield: { name: 'Perisai', color: '#60a5fa', isDebuff: false },
  stealth: { name: 'Siluman', color: '#818cf8', isDebuff: false },
  rage: { name: 'Amukan', color: '#ef4444', isDebuff: false },
  buff_str: { name: 'STR+', color: '#f87171', isDebuff: false },
  buff_def: { name: 'DEF+', color: '#60a5fa', isDebuff: false },
  buff_agi: { name: 'AGI+', color: '#4ade80', isDebuff: false },
  buff_int: { name: 'INT+', color: '#c084fc', isDebuff: false },
  night_vision: { name: 'Mata Malam', color: '#fde047', isDebuff: false },
};
