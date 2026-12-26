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
  | 'bard'
  | 'ronin';

export type WeaponHandedness = '1H' | '2H';

export type WeaponType =
  | 'sword'
  | 'greatsword'
  | 'hatchet'
  | 'axe'
  | 'hand_crossbow'
  | 'bow'
  | 'dagger'
  | 'katana'
  | 'wand'
  | 'staff'
  | 'mace'
  | 'hammer'
  | 'grimoire'
  | 'scythe'
  | 'rapier'
  | 'lute'
  | 'spear';

export type StatKey = 'str' | 'dex' | 'int' | 'vit' | 'agi' | 'wis' | 'luk';

export type LifeSkillKey = 'cooking' | 'alchemy' | 'lockpicking' | 'smithing' | 'foraging' | 'mining';

export type Rarity = 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary';

export type ItemCategory =
  | 'weapon'
  | 'subWeapon'
  | 'helm'
  | 'armor'
  | 'boots'
  | 'accessory'
  | 'potion'
  | 'food'
  | 'drink'
  | 'key'
  | 'material'
  | 'utility'
  | 'bag';

export type EquipSlot = 'weapon' | 'subWeapon' | 'helm' | 'armor' | 'boots' | 'accessory' | 'bag';

export type SubWeaponKind = 'offensive' | 'light_parry' | 'medium_guard' | 'heavy_shield';

export type SubWeaponSpecial =
  | 'bleed'
  | 'armor_shred'
  | 'curse'
  | 'bonus_heal'
  | 'gold_luck'
  | 'mp_spark'
  | 'poison_coat'
  | 'counter_bash'
  | 'crit_focus';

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

export type BuffSource = 'skill' | 'potion' | 'food' | 'partyAura';

export interface ActiveStatus {
  type: StatusEffectType;
  turns: number;
  power: number;
  source?: BuffSource;
  sourceSkillId?: string;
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
  secondaryScalingStat?: StatKey;
  scalingRatio?: number;
  bonusCritChance?: number;
  healAmount?: number;
  healPerLevel?: number;
  powerPerLevel?: number;
  statusApply?: { type: StatusEffectType; turns: number; power: number; chance: number };
  secondaryStatusApply?: { type: StatusEffectType; turns: number; power: number; chance: number };
  selfStatus?: { type: StatusEffectType; turns: number; power: number };
  secondarySelfStatus?: { type: StatusEffectType; turns: number; power: number };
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
  baseSpeed: number;
  maxHungerBonus: number;
  maxThirstBonus: number;
  growth: Partial<Stats>;
  starterWeaponId: string;
  accentColor: string;
  branchNames: Record<SkillTreeBranch, string>;
  skills: SkillDef[];
  passive: PassiveDef;
  selectablePassives: SelectablePassiveDef[];
}

export interface JobAdvancementBranch {
  id: string;
  parentJobId: JobId;
  parentTier2Id?: string;
  tier: 2 | 3;
  name: string;
  title: string;
  description: string;
  accentColor: string;
  unlockLevel: number;
  isHidden?: boolean;
  statBonuses: Partial<Stats>;
  passiveBonusText: string;
  bonusSkills: SkillDef[];
}

export interface JobProfileState {
  baseLevel: number;
  baseExp: number;
  baseNextExp: number;
  jobLevel: number;
  jobExp: number;
  jobNextExp: number;
  statAllocation: Stats;
  statPoints: number;
  skillPoints: number;
  skillLevels: Record<string, number>;
  equippedSkillIds: string[];
  unlockedPassiveIds: string[];
  passiveLevels: Record<string, number>;
  equippedPassiveIds: string[];
  tier2BranchId?: string;
  tier3BranchId?: string;
  tier2TrialPassed?: boolean;
  tier3TrialPassed?: boolean;
  initialized: boolean;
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
  selfShieldPct?: number; // Grants an active HP-absorbing Shield (% of mob maxHp)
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
  recommendedJobs?: JobId[]; // Specific Jobs this armor set is tailored for (100% stats; others get -40% armor effects)
  weaponType?: WeaponType;
  handed?: WeaponHandedness; // '1H' (allows Sub-Weapon) or '2H' (higher power/reach, occupies both hands)
  subWeaponKind?: SubWeaponKind;
  allowedJobs?: JobId[];
  guardRate?: number;        // 0% offensive, 7-9% light/parry, 11-14% medium, 18-22% heavy shield
  followUpChance?: number;   // 0..65% chance to trigger a separate follow-up strike after main attack
  followUpMult?: number;     // 0.30..0.60 separate damage formula multiplier
  followUpSpecial?: SubWeaponSpecial;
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
  bagSlots?: number; // Number of inventory slots granted when equipped in the Bag slot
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
  gachaRollPct?: number; // Grade-scaled bonus roll % (Grade 1: 1-10%, +2% per grade)
  rarityAllStatPct?: number; // 0/10/20/30/40% all-stat bonus from rarity
  gearGrade?: number; // 1..10 based on Lv 1..50 bracket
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
  respawnAtWorldSec?: number; // Absolute in-game world seconds when chest regenerates (12 in-game hours)
}

export type ResourceNodeKind =
  | 'berry'
  | 'herb'
  | 'swamp_herb'
  | 'ore'
  | 'obsidian_ore'
  | 'ore_copper'
  | 'ore_iron'
  | 'ore_silver'
  | 'ore_gold'
  | 'ore_mithril'
  | 'ore_adamantite'
  | 'herb_bush'
  | 'berry_bush'
  | 'alch_bush'
  | 'rare_bush';

export interface ResourceNode {
  id: string;
  x: number;
  y: number;
  kind: ResourceNodeKind;
  name: string;
  itemId: string;
  depletedTurns: number;
  nodeCategory?: 'ore' | 'bush';
  tier?: 1 | 2 | 3 | 4 | 5;
  charges?: number;        // Remaining mine/harvest charges currently available (0..maxCharges)
  maxCharges?: number;     // Maximum charges determined by node rarity/tier (2..5)
  nextChargeAt?: number;   // Real-time Unix ms timestamp when +1 charge recovers (30s per charge)
  regenAt?: number;        // Legacy timestamp kept for save compatibility
  regenDurationMs?: number; // Legacy duration kept for save compatibility
  secondaryItemId?: string; // Optional bonus material/berry drop on harvest
  isProcedural?: boolean;  // Random per-region spawn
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
  shield?: number; // Innate Base Shield (Boss/Mini-Boss base shield regenerates 5% of maxShield; opening guard)
  maxShield?: number;
  skillShield?: number; // Active Shield granted by Shield Skills — CANNOT regenerate!
  maxSkillShield?: number;
  atk: number;
  mag: number;
  def: number;
  agi: number;
  range: number;
  isUndead?: boolean;
  behavior?: 'aggressive' | 'passive';
  aggroRange?: number;
  leashRange?: number;
  statuses: ActiveStatus[];
  alerted: boolean;
  skillCooldown: number;
  specialSkillCd?: number;
  attackCd?: number;
  windupTimer?: number;
  lungeTimer?: number;
  lungeVx?: number;
  lungeVy?: number;
  lungeNoHit?: boolean;
  castSkill?: {
    kind: 'boss_nova' | 'boss_barrage' | 'boss_charge' | 'elite_barrage' | 'elite_slam';
    label: string;
    shape: 'circle' | 'fan' | 'lane';
    castRemaining: number;
    castTotal: number;
    angle: number;
    range: number;
    spreadDeg?: number;
    laneWidth?: number;
    projCount?: number;
    color: string;
  };
  reaggroLock?: number;
  shieldRegenAccum?: number;
  dotAccum?: number;
  wanderTimer?: number;
  wanderDx?: number;
  wanderDy?: number;
  returningHome?: boolean;
  isTrainingDummy?: boolean;
  dummyTotalDmg?: number;
  dummyHitCount?: number;
  dummyFirstHitAt?: number;
  dummyLastHitAt?: number;
  dummyTierIndex?: number;
  hitFlash: number;
  homeX: number;
  homeY: number;
  guildTrial?: {
    jobId: JobId;
    tier: 2 | 3;
    examinerName: string;
  };
}

export type NpcRole =
  | 'innkeeper'
  | 'guild_master'
  | 'blacksmith'
  | 'merchant'
  | 'equip_merchant'
  | 'adventurer'
  | 'quest_board'
  | 'storage'
  | 'training_dummy'
  | 'mercenary_guild'
  | 'tavern_keeper';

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
  level?: number;
  upgradeRank?: number;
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
  attackCd?: number;
  skillCd?: number;
  reviveTimer?: number; // seconds remaining before a KO'd mercenary recovers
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
  initialEnemyCount: number; // Captured at encounter start; === 1 grants Solo Initial Encounter ATK bonus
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
  guildTrial?: {
    jobId: JobId;
    tier: 2 | 3;
    examinerName: string;
  };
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

export interface GroundLootEntity {
  id: string;
  x: number;
  y: number;
  item: ItemInstance;
  droppedAt: number;
  pickupDelayUntil?: number;
  source?: 'mob' | 'chest' | 'player' | 'gather' | 'quest';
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
  groundDrops?: GroundLootEntity[];
  spawnTable: string[];
  bossTemplateId?: string;
  bossRespawnAt?: number; // Unix ms timestamp when a defeated overworld map boss will respawn at a random tile
  maxMonsters: number;
  respawnTimer: number;
  proceduralResourcesSeeded?: boolean;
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
  mainLevel: number;        // Global Main Level (never reset on job switch)
  mainExp: number;
  mainNextExp: number;
  baseLevel: number;        // Active Job's Base Level (stored per job in jobData)
  baseExp: number;
  baseNextExp: number;
  statPoints: number;
  skillPoints: number;
  skillLevels: Record<string, number>;
  equippedSkillIds: string[]; // up to 6 active battle skills equipped from the active job's tree
  unlockedPassiveIds: string[]; // selectable passives unlocked with SP (job-locked)
  passiveLevels: Record<string, number>; // Lv.1..10 level per unlocked selectable passive
  equippedPassiveIds: string[]; // up to 4 active selectable passives equipped
  stats: Stats;
  hp: number;
  maxHp: number;
  mp: number;
  maxMp: number;
  stamina: number;
  maxStamina: number;
  hunger: number;           // 0..maxHunger
  maxHunger: number;
  thirst: number;           // 0..maxThirst
  maxThirst: number;
  gold: number;
  jobProgress: Record<JobId, JobProgress>;
  jobData: Record<JobId, JobProfileState>;
  equippedPassives: JobId[]; // max 3 cross-class innate passives (50% effect when not active job)
  weaponMastery: Record<WeaponType, SkillMastery>;
  lifeSkills: Record<LifeSkillKey, SkillMastery>;
  equipment: Partial<Record<EquipSlot, ItemInstance>>;
  inventory: ItemInstance[];
  storage: ItemInstance[];   // Town Warehouse / Storage vault
  quickSlots: (string | null)[]; // 4 quick consumable item templateIds
  cooldowns: Record<string, number>;
  buffPostCooldowns: Record<string, number>; // Post-expiry buff recast cooldowns (1-2 turns)
  statuses: ActiveStatus[];
  allies: AllyEntity[];
  quests: Quest[];
  killsTotal: number;
  chestsOpened: number;
  hitFlash: number;
  attackCd?: number;
  subWeaponCd?: number;
  subWeaponMaxCd?: number;
  potionCd?: number;
  potionMaxCd?: number;
  throwableCd?: number;
  throwableMaxCd?: number;
  skillAnimLock?: number;
  skillAnimLockMax?: number;
  dashCharges?: number;
  dashRegenAccum?: number;
  dashTimer?: number;
  dashVx?: number;
  dashVy?: number;
  autoPotion?: AutoPotionSettings;
  lastCombatAt?: number; // performance.now() or Date.now() timestamp of last combat hit dealt/received
  portalCooldownUntil?: number;
  townIntroSeen?: boolean;
}

export interface AutoPotionSettings {
  hpEnabled: boolean;
  hpThresholdPct: number; // 15..85%
  mpEnabled: boolean;
  mpThresholdPct: number; // 15..85%
  cureEnabled?: boolean;  // Automatically use antidote/cure potions against active debuffs
}

export interface LevelUpBannerEvent {
  id: string;
  kind: 'base' | 'job';
  level: number;
  label: string;
  subtitle: string;
  createdAt: number;
}

export interface LogEntry {
  id: string;
  turn: number;
  text: string;
  category: 'combat' | 'loot' | 'survival' | 'world' | 'system' | 'quest';
}

export type WorldEventId =
  | 'dense_fog'
  | 'monster_frenzy'
  | 'blood_eclipse'
  | 'fortunes_bounty'
  | 'astral_surge'
  | 'gale_winds'
  | 'iron_tempest'
  | 'harvest_blessing'
  | 'cursed_miasma'
  | 'solar_radiance';

export interface ActiveWorldEvent {
  id: WorldEventId;
  dayStarted: number;
}

export interface WorldState {
  turn: number;
  day: number;
  hour: number; // 0..23
  minute: number; // 0..59
  second?: number; // 0..59 (advances at 6 in-game seconds per 1 real second)
  worldSeconds?: number;
  worldEvent?: ActiveWorldEvent;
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
  | 'party'
  | 'chest'
  | 'npc'
  | 'campfire'
  | 'settings';

export interface RemotePlayerState {
  id: string;
  name: string;
  jobId: JobId;
  jobTier: 1 | 2 | 3;
  level: number;
  regionId: RegionId;
  x: number;
  y: number;
  renderX: number;
  renderY: number;
  facing: 'left' | 'right';
  hp: number;
  maxHp: number;
  mp: number;
  maxMp: number;
  shield: number;
  isMoving: boolean;
  partyId: string | null;
  npcCount: number;
  lastUpdateAt: number;
}

export interface MultiplayerPartyMember {
  id: string;
  name: string;
  jobId: JobId;
  jobTier: 1 | 2 | 3;
  level: number;
  regionId: RegionId;
  hp: number;
  maxHp: number;
  mp: number;
  maxMp: number;
  shield: number;
  x: number;
  y: number;
  isLeader: boolean;
}

export interface MultiplayerPartyState {
  id: string;
  code?: string;
  leaderId: string;
  members: MultiplayerPartyMember[];
}

export interface MultiplayerInvite {
  partyId: string;
  fromId: string;
  fromName: string;
  fromJobId: JobId;
  fromLevel: number;
  memberCount: number;
  expiresAt: number;
}

export interface MultiplayerChatMessage {
  id: string;
  channel: 'region' | 'party' | 'system';
  senderId: string;
  senderName: string;
  senderJobId?: JobId;
  regionId?: RegionId;
  text: string;
  timestamp: number;
}

export interface CraftingRecipe {
  id: string;
  name: string;
  station: 'refining' | 'cooking' | 'alchemy' | 'smithing';
  requiredLifeSkill: LifeSkillKey;
  minSkillLevel: number;
  minBaseLevel?: number;
  requiresCampfireOrTown?: boolean;
  craftTier?: 1 | 2 | 3;
  outputItemId: string;
  outputQty: number;
  ingredients: { itemId: string; qty: number }[];
  description: string;
}
