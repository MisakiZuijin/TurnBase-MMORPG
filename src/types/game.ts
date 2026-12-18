export type ScreenMode = 'TITLE' | 'CREATE' | 'PLAYING' | 'GAME_OVER';

export type JobId =
  | 'knight'
  | 'berserker'
  | 'ranger'
  | 'rogue'
  | 'mage'
  | 'cleric'
  | 'alchemist'
  | 'necromancer'
  | 'blacksmith'
  | 'bard';

export type WeaponType =
  | 'sword'
  | 'axe'
  | 'bow'
  | 'dagger'
  | 'staff'
  | 'mace'
  | 'hammer'
  | 'grimoire'
  | 'lute';

export type StatKey = 'str' | 'dex' | 'int' | 'vit' | 'agi' | 'wis' | 'luk';

export type LifeSkillKey = 'cooking' | 'alchemy' | 'lockpicking' | 'smithing' | 'foraging';

export type Rarity = 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary';

export type ItemCategory =
  | 'weapon'
  | 'helm'
  | 'armor'
  | 'boots'
  | 'accessory'
  | 'potion'
  | 'food'
  | 'drink'
  | 'key'
  | 'material'
  | 'utility';

export type EquipSlot = 'weapon' | 'helm' | 'armor' | 'boots' | 'accessory';

export type RegionId =
  | 'desa_awal'
  | 'padang_rumput'
  | 'pantai_karang'
  | 'hutan_kegelapan'
  | 'lembah_kabut'
  | 'ngarai_merah'
  | 'rawa_terkutuk'
  | 'dataran_salju'
  | 'gurun_emas'
  | 'hutan_zamrud'
  | 'pegunungan_badai'
  | 'danau_kristal'
  | 'lembah_abu'
  | 'hutan_darah'
  | 'kawah_titan'
  | 'puncak_naga'
  | 'lembah_bayangan'
  | 'dataran_bintang'
  | 'gerbang_kehampaan'
  // Multi-floor dungeons (10F to 50F)
  | 'sarang_goblin'
  | 'reruntuhan_kuno'
  | 'gua_vulkanik'
  | 'gua_kristal'
  | 'benteng_tenggelam'
  | 'menara_naga'
  | 'labirin_abadi';

export type StatusEffectType =
  | 'burn'
  | 'poison'
  | 'freeze'
  | 'bleed'
  | 'stun'
  | 'slow'
  | 'shield'
  | 'stealth'
  | 'rage'
  | 'buff_str'
  | 'buff_def'
  | 'buff_agi'
  | 'buff_int'
  | 'night_vision'
  | 'taunt'
  | 'curse'
  | 'armor_break';

export interface ActiveStatus {
  type: StatusEffectType;
  turns: number;
  power: number;
}

export interface Stats {
  str: number;
  dex: number;
  int: number;
  vit: number;
  agi: number;
  wis: number;
  luk: number;
}

export type SkillTargetType = 'enemy' | 'tile' | 'self' | 'ally';

export type SkillTreeBranch = 'offense' | 'tactical' | 'mastery';

export interface SkillDef {
  id: string;
  jobId: JobId;
  name: string;
  description: string;
  unlockJobLevel: number;
  maxLevel: number;
  treeTier: 1 | 2 | 3 | 4 | 5;
  treeBranch: SkillTreeBranch;
  prerequisiteSkillIds?: string[];
  prerequisiteLevel?: number;
  mpCost: number;
  mpPerLevel: number;
  staminaCost: number;
  cooldown: number;
  range: number;
  aoeRadius: number;
  targetType: SkillTargetType;
  damageMult?: number;
  dmgMultPerLevel?: number;
  damageType?: 'physical' | 'magic' | 'holy' | 'poison' | 'fire' | 'ice' | 'lightning' | 'dark';
  scalingStat?: StatKey;
  scalingRatio?: number;
  healAmount?: number;
  healPerLevel?: number;
  powerPerLevel?: number;
  statusApply?: { type: StatusEffectType; turns: number; power: number; chance: number };
  selfStatus?: { type: StatusEffectType; turns: number; power: number };
  special?:
    | 'knockback'
    | 'backstab'
    | 'summon_skeleton'
    | 'drain'
    | 'purify'
    | 'trap'
    | 'dash_back'
    | 'gold_steal'
    | 'party_buff';
  color: string;
}

export interface PassiveDef {
  id: string;
  jobId: JobId;
  name: string;
  description: string;
  unlockJobLevel: number;
}

export interface SelectablePassiveEffect {
  atkPct?: number;
  magPct?: number;
  defPct?: number;
  maxHpPct?: number;
  maxMpPct?: number;
  critChance?: number;
  critDamagePct?: number;
  dodgeChance?: number;
  mpCostReductionPct?: number;
  healPowerPct?: number;
  lifeStealPct?: number;
  goldFindPct?: number;
  expBonusPct?: number;
  statusBonusPct?: number;
  flatHpRegen?: number;
  flatMpRegen?: number;
}

export interface SelectablePassiveDef {
  id: string;
  jobId: JobId;
  name: string;
  description: string;
  unlockJobLevel: number;
  maxLevel: number;
  spCost: number;
  category: 'offense' | 'defense' | 'arcane' | 'utility';
  effects: SelectablePassiveEffect; // Lv.1 base values
  maxEffects: SelectablePassiveEffect; // Lv.10 max values
}

export interface JobPrerequisite {
  jobId: JobId;
  minLevel: number;
}

export interface JobDef {
  id: JobId;
  name: string;
  title: string;
  role: string;
  tier: 1 | 2 | 3;
  unlockCost: number;
  switchCost: number;
  minBaseLevel: number;
  requiredJobs?: JobPrerequisite[];
  description: string;
  recommendedStats: StatKey[];
  statGuide: string;
  statAllocationWeights: Record<StatKey, number>;
  preferredWeapons: WeaponType[];
  compatibleWeapons: WeaponType[];
  preferredArmorClasses: ArmorClass[];
  baseStats: Stats;
  baseDef: number;
  growth: Partial<Stats>;
  starterWeaponId: string;
  accentColor: string;
  branchNames: Record<SkillTreeBranch, string>;
  skills: SkillDef[];
  passive: PassiveDef;
  selectablePassives: SelectablePassiveDef[];
}

export interface MonsterSkillDef {
  id: string;
  name: string;
  vfx: BattleVfxType;
  motion: 'lunge' | 'cast' | 'ranged';
  color: string;
  damageMult: number;
  isAoe?: boolean;
  statusApply?: { type: StatusEffectType; turns: number; power: number; chance: number };
  selfBuff?: { type: StatusEffectType; turns: number; power: number };
  drainMp?: number;
  lifestealPct?: number;
}

export interface ItemAffix {
  label: string;
  stat?: StatKey;
  atk?: number;
  mag?: number;
  def?: number;
  crit?: number;
  critDmg?: number;
  maxHp?: number;
  maxMp?: number;
}

export type ArmorClass = 'heavy' | 'medium' | 'light' | 'all';

export interface ItemTemplate {
  id: string;
  name: string;
  category: ItemCategory;
  spriteKey: string;
  description: string;
  baseValue: number;
  stackable: boolean;
  rarity: Rarity;
  minLevel?: number; // Grade Lv required to equip
  requiredSkillLevel?: number; // Weapon Mastery Lv (weapons) or Job Lv (armor) required to unlock/equip
  armorClass?: ArmorClass; // For job armor compatibility/penalty
  weaponType?: WeaponType;
  range?: number;
  atk?: number;
  mag?: number;
  def?: number;
  crit?: number;
  critDmg?: number;
  maxHp?: number;
  maxMp?: number;
  healHp?: number;
  healMp?: number;
  healStamina?: number;
  hungerRestore?: number;
  thirstRestore?: number;
  cureStatus?: StatusEffectType[];
  applyBuff?: { type: StatusEffectType; turns: number; power: number };
  throwable?: {
    range: number;
    aoeRadius: number;
    damage: number;
    damageType: 'fire' | 'poison';
    status: StatusEffectType;
  };
  utilityAction?: 'smoke_bomb' | 'return_scroll' | 'lockpick';
  keyTier?: ChestTier;
}

export interface ItemInstance {
  uid: string;
  templateId: string;
  name: string;
  rarity: Rarity;
  quantity: number;
  affixes: ItemAffix[];
  bonusAtk: number;
  bonusMag: number;
  bonusDef: number;
  bonusCrit: number;
  bonusCritDmg?: number;
  bonusMaxHp?: number;
  bonusMaxMp?: number;
  gachaRollPct?: number; // 0..10% random bonus roll from base stats
  enchantLevel?: number; // 0..10 Blacksmith enchantment tier
  durability?: number;
  maxDurability?: number;
}

export type TileType =
  | 'grass'
  | 'dirt'
  | 'stone_floor'
  | 'wood_floor'
  | 'water'
  | 'swamp_water'
  | 'lava'
  | 'wall_stone'
  | 'wall_wood'
  | 'wall_obsidian'
  | 'tree'
  | 'tree_dark'
  | 'rock'
  | 'bridge'
  | 'trap_spike'
  | 'portal';

export type ChestTier = 'wood' | 'bronze' | 'silver' | 'gold' | 'ancient';

export interface ChestEntity {
  id: string;
  x: number;
  y: number;
  tier: ChestTier;
  opened: boolean;
  trapped: boolean;
  locked: boolean;
  difficulty: number;
  lootSeed: number;
  isBossReward?: boolean; // Free keyless chest spawned after defeating a Dungeon Boss
  bossFloorDepth?: number; // Dungeon floor depth boosting rarity drop rates
}

export interface ResourceNode {
  id: string;
  x: number;
  y: number;
  kind: 'berry' | 'herb' | 'swamp_herb' | 'ore' | 'obsidian_ore';
  name: string;
  itemId: string;
  depletedTurns: number;
}

export interface TorchProp {
  x: number;
  y: number;
  kind: 'torch' | 'campfire' | 'crystal';
}

export interface PortalDef {
  id: string;
  x: number;
  y: number;
  label: string;
  targetRegion: RegionId;
  targetX: number;
  targetY: number;
  floorDelta?: number; // +1 to descend a dungeon floor, -1 to ascend
}

export type MonsterTier = 'normal' | 'elite' | 'boss';
export type MonsterAI = 'melee' | 'ranged' | 'caster' | 'boss';

export interface MonsterTemplate {
  id: string;
  name: string;
  spriteKey: string;
  level: number;
  tier: MonsterTier;
  ai: MonsterAI;
  maxHp: number;
  atk: number;
  mag: number;
  def: number;
  agi: number;
  range: number;
  expReward: number;
  jobExpReward: number;
  goldMin: number;
  goldMax: number;
  isUndead?: boolean;
  statusOnHit?: { type: StatusEffectType; chance: number; turns: number; power: number };
  drops: { itemId: string; chance: number }[];
}

export interface MonsterEntity {
  id: string;
  templateId: string;
  name: string;
  spriteKey: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  level: number;
  tier: MonsterTier;
  ai: MonsterAI;
  hp: number;
  maxHp: number;
  shield?: number; // Base Boss Shield (5%–15% of maxHp depending on Boss tier/level)
  maxShield?: number;
  atk: number;
  mag: number;
  def: number;
  agi: number;
  range: number;
  isUndead?: boolean;
  statuses: ActiveStatus[];
  alerted: boolean;
  skillCooldown: number;
  hitFlash: number;
  homeX: number;
  homeY: number;
}

export type NpcRole = 'innkeeper' | 'guild_master' | 'blacksmith' | 'merchant' | 'equip_merchant' | 'adventurer' | 'quest_board';

export type PartyTactic = 'aggressive' | 'defensive' | 'support';

export interface NpcEntity {
  id: string;
  name: string;
  title: string;
  role: NpcRole;
  jobId?: JobId;
  spriteKey: string;
  x: number;
  y: number;
  level: number;
  hp: number;
  maxHp: number;
  atk: number;
  def: number;
  range: number;
  dialogue: string[];
  recruitCost?: number;
  inParty?: boolean;
  roams?: boolean;
}

export interface AllyEntity {
  id: string;
  sourceNpcId?: string;
  name: string;
  spriteKey: string;
  kind: 'party_npc' | 'skeleton';
  jobId?: JobId;
  tactic?: PartyTactic;
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  atk: number;
  def: number;
  range: number;
  turnsRemaining?: number; // for summons
  statuses: ActiveStatus[];
  skillCooldowns?: Record<string, number>;
  hitFlash: number;
}

export interface BattleLogLine {
  id: string;
  text: string;
  tone: 'player' | 'enemy' | 'ally' | 'loot' | 'system';
}

export type BattleVfxType =
  | 'slash'
  | 'cleave'
  | 'impact'
  | 'arrow'
  | 'fire'
  | 'ice'
  | 'lightning'
  | 'poison'
  | 'holy'
  | 'dark'
  | 'drain'
  | 'shield'
  | 'guard'
  | 'heal'
  | 'buff'
  | 'flee';

export interface BattleAnimHit {
  targetId: string; // 'player', ally.id, or enemy.id
  amount?: number;
  isCrit?: boolean;
  isHeal?: boolean;
  isMiss?: boolean;
  isBlock?: boolean;
  statusText?: string;
  color?: string;
}

export interface BattleAnimEvent {
  id: string;
  actorSide: 'player' | 'ally' | 'enemy' | 'system';
  actorId: string;
  actorName: string;
  label: string;
  motion: 'lunge' | 'cast' | 'ranged' | 'guard' | 'heal' | 'dot' | 'skip';
  vfx: BattleVfxType;
  color: string;
  isAoe?: boolean;
  hits: BattleAnimHit[];
}

export interface BattleEncounter {
  id: string;
  regionId: RegionId;
  enemies: MonsterEntity[];
  selectedEnemyId: string;
  round: number;
  isGuarding: boolean;
  log: BattleLogLine[];
  lastTurnEvents?: BattleAnimEvent[];
  turnSeq?: number;
  phase?: 'player_turn' | 'enemy_pending';
  pendingPlayerWasHardCC?: boolean;
  pendingEnemyQueue?: string[];
  pendingAllyDefensiveCover?: boolean;
  swiftGauge?: number; // 0..100 fills by +SPD per turn for a bonus Swift Turn
  status: 'active' | 'victory' | 'fled' | 'defeat';
  victorySummary?: {
    exp: number;
    jobExp: number;
    gold: number;
    drops: string[];
  };
}

export interface GroundTrap {
  id: string;
  x: number;
  y: number;
  damage: number;
  owner: 'player' | 'dungeon';
  triggered: boolean;
}

export interface RegionState {
  id: RegionId;
  name: string;
  subtitle: string;
  dangerLevel: number;
  minLevel: number;
  maxLevel: number;
  dangerLabel: string;
  isSafeZone: boolean;
  biome: 'town' | 'meadow' | 'coast' | 'forest' | 'mist' | 'canyon' | 'ruins' | 'swamp' | 'desert' | 'snow' | 'volcano';
  dungeonName?: string;
  dungeonCategory?: 'standard' | 'intermediate' | 'high' | 'endgame';
  dungeonFloor?: number;
  dungeonMaxFloors?: number;
  dungeonHighestFloor?: number;
  dungeonBaseMinLevel?: number;
  dungeonBaseMaxLevel?: number;
  dungeonExitRegion?: RegionId;
  dungeonExitX?: number;
  dungeonExitY?: number;
  dungeonBossPool?: string[];
  dungeonMiniBossPool?: string[];
  width: number;
  height: number;
  tiles: TileType[][];
  explored: boolean[][];
  portals: PortalDef[];
  chests: ChestEntity[];
  resources: ResourceNode[];
  torches: TorchProp[];
  monsters: MonsterEntity[];
  npcs: NpcEntity[];
  traps: GroundTrap[];
  spawnTable: string[];
  bossTemplateId?: string;
  maxMonsters: number;
  respawnTimer: number;
}

export interface Quest {
  id: string;
  title: string;
  description: string;
  type: 'hunt' | 'chest' | 'gather';
  targetId: string; // monster templateId, 'any_chest', or itemId
  targetName: string;
  regionHint: string;
  required: number;
  progress: number;
  completed: boolean;
  claimed: boolean;
  rewardGold: number;
  rewardExp: number;
  rewardJobExp: number;
  rewardItemId?: string;
  recommendedLevel?: number;
  maxLevel?: number;
  categoryTag?: string;
}

export interface JobProgress {
  level: number;
  exp: number;
  nextExp: number;
}

export interface SkillMastery {
  level: number;
  exp: number;
  nextExp: number;
}

export interface PlayerState {
  name: string;
  x: number;
  y: number;
  facing: 'left' | 'right';
  regionId: RegionId;
  activeJob: JobId;
  unlockedJobs: JobId[];
  baseLevel: number;
  baseExp: number;
  baseNextExp: number;
  statPoints: number;
  skillPoints: number;
  skillLevels: Record<string, number>;
  equippedSkillIds: string[]; // up to 6 active battle skills equipped from the 15-skill tree
  unlockedPassiveIds: string[]; // selectable passives unlocked with SP
  passiveLevels: Record<string, number>; // Lv.1..10 level per unlocked selectable passive
  equippedPassiveIds: string[]; // up to 4 active selectable passives equipped
  stats: Stats;
  hp: number;
  maxHp: number;
  mp: number;
  maxMp: number;
  stamina: number;
  maxStamina: number;
  hunger: number; // 0-100
  thirst: number; // 0-100
  gold: number;
  jobProgress: Record<JobId, JobProgress>;
  equippedPassives: JobId[]; // max 3 cross-class signature passives
  weaponMastery: Record<WeaponType, SkillMastery>;
  lifeSkills: Record<LifeSkillKey, SkillMastery>;
  equipment: Partial<Record<EquipSlot, ItemInstance>>;
  inventory: ItemInstance[];
  quickSlots: (string | null)[]; // 4 quick consumable item templateIds
  cooldowns: Record<string, number>;
  statuses: ActiveStatus[];
  allies: AllyEntity[];
  quests: Quest[];
  killsTotal: number;
  chestsOpened: number;
  hitFlash: number;
}

export interface LogEntry {
  id: string;
  turn: number;
  text: string;
  category: 'combat' | 'loot' | 'survival' | 'world' | 'system' | 'quest';
}

export interface WorldState {
  turn: number;
  day: number;
  hour: number; // 0..23
  minute: number; // 0..59
  regions: Record<RegionId, RegionState>;
  guildBoardQuests: Quest[];
  worldFeed: LogEntry[];
  actionLog: LogEntry[];
}

export interface FloatingText {
  id: string;
  x: number;
  y: number;
  text: string;
  color: string;
  createdAt: number;
  isCrit?: boolean;
}

export interface VisualEffect {
  id: string;
  x: number;
  y: number;
  kind: 'slash' | 'fire' | 'ice' | 'lightning' | 'heal' | 'poison' | 'dark' | 'chest' | 'levelup' | 'smoke';
  color: string;
  createdAt: number;
  radius?: number;
}

export interface GameSaveData {
  version: number;
  savedAt: string;
  player: PlayerState;
  world: WorldState;
}

export type ActiveModal =
  | null
  | 'character'
  | 'inventory'
  | 'jobs'
  | 'crafting'
  | 'quests'
  | 'worldmap'
  | 'chest'
  | 'npc'
  | 'campfire'
  | 'settings';

export interface CraftingRecipe {
  id: string;
  name: string;
  station: 'refining' | 'cooking' | 'alchemy' | 'smithing';
  requiredLifeSkill: LifeSkillKey;
  minSkillLevel: number;
  requiresCampfireOrTown?: boolean;
  craftTier?: 1 | 2 | 3;
  outputItemId: string;
  outputQty: number;
  ingredients: { itemId: string; qty: number }[];
  description: string;
}
