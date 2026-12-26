import React, { useEffect, useRef, useState } from 'react';
import {
  ActiveModal,
  ChestEntity,
  CraftingRecipe,
  EquipSlot,
  ItemInstance,
  ItemTemplate,
  JobId,
  LifeSkillKey,
  MultiplayerChatMessage,
  MultiplayerInvite,
  MultiplayerPartyState,
  NpcEntity,
  PartyTactic,
  PlayerState,
  Quest,
  Rarity,
  RegionId,
  RemotePlayerState,
  SkillDef,
  SkillTreeBranch,
  StatKey,
  WeaponType,
  WorldState,
} from '../types/game';
import {
  ARMOR_CLASS_LABELS,
  getArmorAffinity,
  getWeaponAffinity,
  getWeaponCombatProfile,
  getWeaponHandedness,
  JOB_LIST,
  JOBS,
  WEAPON_TYPE_LABELS,
} from '../data/jobs';
import {
  BLACKSMITH_SHOP_STOCK,
  CRAFTING_RECIPES,
  createItemInstance,
  EQUIPMENT_MERCHANT_STOCK,
  getCraftRarityRates,
  getEffectiveItemStats,
  getGearGradeFromLevel,
  ITEM_TEMPLATES,
  MERCHANT_SHOP_STOCK,
  RARITY_CONFIG,
} from '../data/items';
import {
  calcMercenaryUpgradeCost,
  formatPassiveEffects,
  INNATE_PASSIVE_EFFECTS,
  RARITY_GACHA_TABLE,
  TIER_2_UNLOCK_LEVEL,
  TIER_3_UNLOCK_LEVEL,
} from '../data/balanceConfig';
import {
  getAdvancementBranchById,
  getTier2BranchesForJob,
  getTier3BranchesForTier2,
} from '../data/jobAdvancements';
import {
  acceptBoardQuest,
  addItemToInventory,
  canFitItemInInventory,
  getInventoryMaxSlots,
  advanceJobTier,
  allocatePlayerStat,
  canUnlockOrSwitchJob,
  canUnlockSelectablePassive,
  canUpgradeSelectablePassive,
  canUpgradeSkill,
  checkGearRequirements,
  claimCompletedQuest,
  countItem,
  craftRecipe,
  depositItemToStorage,
  dismissPartyAlly,
  dropItemFromInventory,
  enchantEquipmentItem,
  equipItem,
  formatRealTimeDuration,
  formatStatusValue,
  getAllActiveJobSkills,
  getDerivedStats,
  getEffectiveSkill,
  getEnchantPreview,
  getEquippedActionSlots,
  getEquippedBattleSkills,
  getEquippedPassiveBonuses,
  getJobAdvancementStatus,
  getKeyForTier,
  getLockpickChance,
  getSkillRealTimeBuffSec,
  getSkillRealTimeCooldownSec,
  getSkillRealTimeDebuffSec,
  getPassiveLevel,
  getPassiveSummaryChips,
  getReforgeCost,
  getScaledMercenaryOffers,
  getScaledPassiveEffects,
  getSkillLevel,
  hasPassive,
  hireScaledMercenary,
  MAX_ENCHANT_LEVEL,
  MAX_EQUIPPED_PASSIVES,
  MAX_EQUIPPED_SKILLS,
  MAX_PLAYER_LEVEL,
  openChest,
  previewJobSwitch,
  pushLog,
  recruitNpcToParty,
  reforgeEquipmentItem,
  setAllyTactic,
  syncQuestBoardForPlayer,
  THROWABLE_SLOT_PREFIX,
  toggleEquipSelectablePassive,
  toggleEquipSkill,
  toggleEquipThrowableToSkillSlot,
  trashItemFromInventory,
  unequipItem,
  unlockOrSwitchJob,
  unlockSelectablePassive,
  upgradeMercenaryGear,
  upgradeSelectablePassive,
  upgradeSkill,
  withdrawItemFromStorage,
} from '../engine/gameLogic';
import { getPlayerHeroSpriteKey, getSpriteDataUrl } from '../engine/sprites';
import { resolveSkillAnimationSpec } from '../engine/skillAnimations';
import { audio } from '../engine/audio';
import {
  BATTLE_ACTION_META,
  BattleActionKey,
  formatKeyCode,
  KeybindConfig,
  OVERWORLD_ACTION_META,
  OverworldAction,
  tryRebindKey,
} from '../engine/keybinds';
import { AudioSettingsPanel } from './AudioSettingsPanel';
import { TrainingAltarPanel } from './TrainingAltarPanel';
import { WorldMapGraph } from './WorldMapGraph';
import {
  AlertTriangle,
  ArrowDownToLine,
  ArrowUpCircle,
  BookOpen,
  Check,
  Copy,
  Keyboard,
  Lock,
  LogOut,
  Navigation,
  RotateCcw,
  Save,
  Search,
  Settings,
  Shield,
  Sparkles,
  Crown,
  Send,
  Star,
  Swords,
  Trash2,
  UserPlus,
  Users,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { MAX_PARTY_TOTAL_MEMBERS } from '../data/balanceConfig';

interface GameModalsProps {
  activeModal: ActiveModal;
  player: PlayerState;
  world: WorldState;
  activeChest: ChestEntity | null;
  activeNpc: NpcEntity | null;
  muted: boolean;
  keybinds: KeybindConfig;
  mpConnected?: boolean;
  mpTransportMode?: 'global' | 'ws' | 'sse' | 'none';
  mpSelfId?: string | null;
  mpRemotePlayers?: RemotePlayerState[];
  mpParty?: MultiplayerPartyState | null;
  mpIncomingInvites?: MultiplayerInvite[];
  mpChatMessages?: MultiplayerChatMessage[];
  focusedRemotePlayerId?: string | null;
  onCreateParty?: () => void;
  onJoinPartyCode?: (code: string) => void;
  onWarpToPartyMember?: (memberId: string) => void;
  onInvitePlayer?: (targetId: string) => void;
  onRespondPartyInvite?: (partyId: string, accept: boolean) => void;
  onLeaveParty?: () => void;
  onKickPartyMember?: (targetId: string) => void;
  onSendChat?: (channel: 'region' | 'party', text: string) => void;
  onChangeKeybinds: (next: KeybindConfig) => void;
  onResetKeybinds: () => void;
  onReplayTutorial: (mode: 'overworld' | 'battle') => void;
  onRebindStateChange?: (active: boolean) => void;
  onToggleMute: () => void;
  onSave: () => void;
  onExitToTitle: (saveFirst: boolean) => void;
  onStartFreshGame: () => void;
  onClose: () => void;
  onSwitchModal: (m: ActiveModal) => void;
  onMutate: () => void;
  onUseInventoryItem: (templateId: string) => void;
  onTriggerOpenChest: (chest: ChestEntity, method: 'free' | 'key' | 'lockpick') => void;
  onRenamePlayer?: (newName: string) => { ok: boolean; msg: string };
  onStartGuildTrial?: (tier: 2 | 3) => void;
}

const STAT_META: Record<StatKey, { label: string; title: string; desc: string }> = {
  str: { label: 'STR', title: 'Strength', desc: 'Grants +2 Physical ATK per 1 STR and boosts physical skill damage.' },
  dex: { label: 'DEX', title: 'Dexterity', desc: 'Crit jobs (Assassin/Ranger/Minstrel/Ronin): +1% CR per 20 DEX & +1% CD per 25 DEX (Other jobs: 30 DEX CR / 35 DEX CD). Also scales bow/katana/dagger precision.' },
  int: { label: 'INT', title: 'Intelligence', desc: 'Grants +3 Magic Power per 1 INT, scaling spells, staves, and Max MP.' },
  vit: { label: 'VIT', title: 'Vitality', desc: 'Grants +1 DEF per 2 VIT, raises Max HP, and adds +2.5 Max Stamina per VIT.' },
  agi: { label: 'AGI', title: 'Agility', desc: 'Grants +1 Speed per 3 AGI (every 4 Speed adds +1% Move Speed; every 10 Speed reduces Attack CD by 0.05s and Dash Regen by 0.1s), Dodge chance, and Max Stamina.' },
  wis: { label: 'WIS', title: 'Wisdom', desc: 'Increases MP recovery, healing power, magic resistance, and buff potency.' },
  luk: { label: 'LUK', title: 'Luck', desc: 'Crit jobs (Assassin/Ranger/Minstrel/Ronin): +1% CR per 15 LUK & +1% CD per 20 LUK (Other jobs: 25 LUK CR / 30 LUK CD). Also boosts loot fortune.' },
};

const LIFE_SKILL_LABELS: Record<LifeSkillKey, string> = {
  cooking: 'Cooking',
  alchemy: 'Alchemy',
  lockpicking: 'Lockpicking',
  smithing: 'Smithing',
  foraging: 'Foraging',
  mining: 'Mining',
};

const SLOT_LABELS: Record<EquipSlot, string> = {
  weapon: 'Weapon',
  subWeapon: 'Sub-Weapon',
  helm: 'Helm',
  armor: 'Armor',
  boots: 'Boots',
  accessory: 'Accessory',
  bag: 'Bag',
};

const TAVERN_MENU_STOCK = [
  'food_roast_meat',
  'food_warm_soup',
  'food_bread',
  'food_berry',
  'food_berry_tart',
  'food_grilled_skewers',
  'drink_mead',
  'drink_spiced_ale',
  'drink_herbal_tea',
  'drink_water',
];

type ItemFilterTab =
  | 'all'
  | 'weapons'
  | 'subWeapons'
  | 'armor'
  | 'helms'
  | 'boots'
  | 'accessories'
  | 'bags'
  | 'consumables'
  | 'materials'
  | 'utility';

type ItemLevelBracket = 'all' | '1-5' | '10-15' | '20-30' | '35-50';
type ItemRarityFilter = 'all' | 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary';
type ItemSortMode = 'default' | 'level_asc' | 'level_desc' | 'price_asc' | 'price_desc' | 'rarity_desc';

const ITEM_FILTER_TABS: { key: ItemFilterTab; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'weapons', label: 'Weapons' },
  { key: 'subWeapons', label: 'Sub-Weapons' },
  { key: 'armor', label: 'Body Armor' },
  { key: 'helms', label: 'Helms' },
  { key: 'boots', label: 'Boots' },
  { key: 'accessories', label: 'Accessories' },
  { key: 'bags', label: 'Bags' },
  { key: 'consumables', label: 'Consumables' },
  { key: 'materials', label: 'Materials' },
  { key: 'utility', label: 'Utility' },
];

const RARITY_SORT_RANK: Record<string, number> = {
  common: 1,
  uncommon: 2,
  rare: 3,
  epic: 4,
  legendary: 5,
};

function getItemFilterBucket(category: string): Exclude<ItemFilterTab, 'all'> {
  if (category === 'weapon') return 'weapons';
  if (category === 'subWeapon') return 'subWeapons';
  if (category === 'armor') return 'armor';
  if (category === 'helm') return 'helms';
  if (category === 'boots') return 'boots';
  if (category === 'accessory') return 'accessories';
  if (category === 'bag') return 'bags';
  if (category === 'potion' || category === 'food' || category === 'drink') return 'consumables';
  if (category === 'material') return 'materials';
  return 'utility';
}

function matchesLevelBracket(minLevel: number | undefined, bracket: ItemLevelBracket): boolean {
  if (bracket === 'all') return true;
  const lv = minLevel ?? 1;
  if (bracket === '1-5') return lv <= 5;
  if (bracket === '10-15') return lv >= 10 && lv <= 15;
  if (bracket === '20-30') return lv >= 20 && lv <= 30;
  return lv >= 35;
}

function isTemplateJobCompatible(jobId: JobId, tpl: ItemTemplate): boolean {
  if (tpl.allowedJobs && tpl.allowedJobs.length > 0 && !tpl.allowedJobs.includes(jobId)) {
    return false;
  }
  if (tpl.weaponType) {
    const aff = getWeaponAffinity(jobId, tpl.weaponType);
    if (aff.status === 'penalty') return false;
  } else if (tpl.recommendedJobs || (tpl.armorClass && tpl.armorClass !== 'all')) {
    const aAff = getArmorAffinity(jobId, tpl.armorClass, tpl.recommendedJobs);
    if (aAff.status === 'penalty') return false;
  }
  return true;
}

function formatSkillStatsSummary(skill: SkillDef, level: number, player: PlayerState): string {
  const eff = getEffectiveSkill(skill, level, player);
  const parts: string[] = [];
  if (eff.mpCost > 0) parts.push(`MP ${eff.mpCost}`);
  if (eff.staminaCost > 0) parts.push(`STM ${eff.staminaCost}`);
  if (parts.length === 0) parts.push('MP 0');
  if (eff.damageMult) {
    const prefix = skill.aoeRadius > 0 ? 'AoE ' : '';
    if (eff.estimatedPower && eff.estimatedPower > 0) {
      parts.push(`${prefix}~${eff.estimatedPower} DMG`);
    } else {
      parts.push(`${prefix}${Math.round(eff.damageMult * 100)}% DMG`);
    }
  }
  if (eff.healAmount) parts.push(`Heal +${eff.healAmount} HP`);
  if (eff.selfStatus) {
    const buffSec = getSkillRealTimeBuffSec(eff.selfStatus.type, eff.selfStatus.turns);
    parts.push(`${formatStatusValue(eff.selfStatus.type, eff.selfStatus.power)} (${formatRealTimeDuration(buffSec)})`);
  }
  if (eff.secondarySelfStatus) {
    const buffSec = getSkillRealTimeBuffSec(eff.secondarySelfStatus.type, eff.secondarySelfStatus.turns);
    parts.push(`${formatStatusValue(eff.secondarySelfStatus.type, eff.secondarySelfStatus.power)} (${formatRealTimeDuration(buffSec)})`);
  }
  if (eff.statusApply) {
    const debuffSec = getSkillRealTimeDebuffSec(eff.statusApply.type, eff.statusApply.turns);
    parts.push(
      `${formatStatusValue(eff.statusApply.type, eff.statusApply.power)} ${Math.round(eff.statusApply.chance * 100)}% (${formatRealTimeDuration(debuffSec)})`
    );
  }
  if (eff.secondaryStatusApply) {
    const debuffSec = getSkillRealTimeDebuffSec(eff.secondaryStatusApply.type, eff.secondaryStatusApply.turns);
    parts.push(
      `${formatStatusValue(eff.secondaryStatusApply.type, eff.secondaryStatusApply.power)} ${Math.round(eff.secondaryStatusApply.chance * 100)}% (${formatRealTimeDuration(debuffSec)})`
    );
  }
  if (skill.bonusCritChance && skill.bonusCritChance > 0) {
    parts.push(`+${skill.bonusCritChance}% Crit`);
  }
  if (skill.special === 'summon_skeleton') {
    parts.push(`Summon +${eff.summonBonus}`);
  }
  return parts.join(' · ');
}

export const GameModals: React.FC<GameModalsProps> = ({
  activeModal,
  player,
  world,
  activeChest,
  activeNpc,
  muted,
  keybinds,
  mpConnected = false,
  mpTransportMode = 'none',
  mpSelfId = null,
  mpRemotePlayers = [],
  mpParty = null,
  mpIncomingInvites = [],
  mpChatMessages = [],
  focusedRemotePlayerId = null,
  onCreateParty,
  onJoinPartyCode,
  onWarpToPartyMember,
  onInvitePlayer,
  onRespondPartyInvite,
  onLeaveParty,
  onKickPartyMember,
  onSendChat,
  onChangeKeybinds,
  onResetKeybinds,
  onReplayTutorial,
  onRebindStateChange,
  onToggleMute,
  onSave,
  onExitToTitle,
  onStartFreshGame,
  onClose,
  onSwitchModal,
  onMutate,
  onUseInventoryItem,
  onTriggerOpenChest,
  onRenamePlayer,
  onStartGuildTrial,
}) => {
  const [craftTab, setCraftTab] = useState<'refining' | 'smithing' | 'alchemy' | 'cooking'>('refining');
  const [jobsTab, setJobsTab] = useState<'skills' | 'passives' | 'guild'>('skills');
  const [settingsTab, setSettingsTab] = useState<'gameplay' | 'audio' | 'controls' | 'guide' | 'system'>('gameplay');
  const [chatChannel, setChatChannel] = useState<'region' | 'party'>('region');
  const [chatDraft, setChatDraft] = useState('');
  const [partyCodeDraft, setPartyCodeDraft] = useState('');
  const [copiedInvite, setCopiedInvite] = useState<'code' | 'link' | null>(null);
  const [renamingHero, setRenamingHero] = useState(false);
  const [renameDraft, setRenameDraft] = useState('');
  const [renameMsg, setRenameMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [rebinding, setRebinding] = useState<
    { context: 'overworld'; action: OverworldAction } | { context: 'battle'; action: BattleActionKey } | null
  >(null);
  const [rebindError, setRebindError] = useState<string | null>(null);
  const [branchFilter, setBranchFilter] = useState<'all' | SkillTreeBranch>('all');
  const [invCategory, setInvCategory] = useState<ItemFilterTab>('all');
  const [invSearch, setInvSearch] = useState('');
  const [invLevel, setInvLevel] = useState<ItemLevelBracket>('all');
  const [invRarity, setInvRarity] = useState<ItemRarityFilter>('all');
  const [invJobFilter, setInvJobFilter] = useState<'all' | 'mine' | JobId>('all');
  const [invSort, setInvSort] = useState<ItemSortMode>('default');

  const [shopBuyCategory, setShopBuyCategory] = useState<ItemFilterTab>('all');
  const [shopBuySearch, setShopBuySearch] = useState('');
  const [shopBuyLevel, setShopBuyLevel] = useState<ItemLevelBracket>('all');
  const [shopBuyJobFilter, setShopBuyJobFilter] = useState<'all' | 'mine' | JobId>('all');
  const [shopBuyEquipableOnly, setShopBuyEquipableOnly] = useState(false);
  const [shopBuySort, setShopBuySort] = useState<ItemSortMode>('level_asc');

  const [shopSellCategory, setShopSellCategory] = useState<ItemFilterTab>('all');
  const [shopSellSearch, setShopSellSearch] = useState('');
  const [shopSellRarity, setShopSellRarity] = useState<ItemRarityFilter>('all');
  const [shopSellSort, setShopSellSort] = useState<ItemSortMode>('default');

  const [openStatInfo, setOpenStatInfo] = useState<StatKey | null>(null);
  const [craftNotice, setCraftNotice] = useState<string | null>(null);
  const [lastCraftedItem, setLastCraftedItem] = useState<ItemInstance | null>(null);
  const [craftSearch, setCraftSearch] = useState('');
  const [craftGearCategory, setCraftGearCategory] = useState<
    'all' | 'weapon' | 'subWeapon' | 'armor' | 'helm' | 'boots' | 'accessory' | 'utility'
  >('all');
  const [craftLevelFilter, setCraftLevelFilter] = useState<string>('all');
  const [craftJobFilter, setCraftJobFilter] = useState<'all' | 'mine' | JobId>('mine');
  const [craftUnlockedOnly, setCraftUnlockedOnly] = useState(false);
  const [equipNotice, setEquipNotice] = useState<string | null>(null);
  const [skillNotice, setSkillNotice] = useState<string | null>(null);
  const [partyNotice, setPartyNotice] = useState<string | null>(null);
  const [confirmDismissId, setConfirmDismissId] = useState<string | null>(null);
  const [npcNotice, setNpcNotice] = useState<string | null>(null);
  const [blacksmithTab, setBlacksmithTab] = useState<'trade' | 'enchant' | 'reforge'>('trade');
  const [guildTab, setGuildTab] = useState<'switch' | 'tier2' | 'tier3'>('switch');
  const [selectedEnchantUid, setSelectedEnchantUid] = useState<string | null>(null);
  const [selectedReforgeUid, setSelectedReforgeUid] = useState<string | null>(null);
  const [previewSwitchJobId, setPreviewSwitchJobId] = useState<JobId | null>(null);
  const [guildPreviewJobId, setGuildPreviewJobId] = useState<JobId | null>(null);
  const [storageFilter, setStorageFilter] = useState<ItemFilterTab>('all');
  const [chestResult, setChestResult] = useState<string | null>(null);
  const [settingsNotice, setSettingsNotice] = useState<string | null>(null);
  const [confirmExit, setConfirmExit] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [trashConfirmItem, setTrashConfirmItem] = useState<ItemInstance | null>(null);

  useEffect(() => {
    setInvCategory('all');
    setInvSearch('');
    setInvLevel('all');
    setInvRarity('all');
    setInvJobFilter('all');
    setInvSort('default');
    setShopBuyCategory('all');
    setShopBuySearch('');
    setShopBuyLevel('all');
    setShopBuyJobFilter('all');
    setShopBuyEquipableOnly(false);
    setShopBuySort('level_asc');
    setShopSellCategory('all');
    setShopSellSearch('');
    setShopSellRarity('all');
    setShopSellSort('default');
    setStorageFilter('all');
    setBlacksmithTab('trade');
    setGuildTab('switch');
    setSelectedEnchantUid(null);
    setSelectedReforgeUid(null);
    setPreviewSwitchJobId(null);
    setGuildPreviewJobId(null);
    setOpenStatInfo(null);
    setCraftNotice(null);
    setLastCraftedItem(null);
    setCraftSearch('');
    setCraftGearCategory('all');
    setCraftLevelFilter('all');
    setCraftJobFilter('mine');
    setCraftUnlockedOnly(false);
    setEquipNotice(null);
    setTrashConfirmItem(null);
    setSkillNotice(null);
    setPartyNotice(null);
    setConfirmDismissId(null);
    setNpcNotice(null);
    setChestResult(null);
    setSettingsNotice(null);
    setConfirmExit(false);
    setConfirmReset(false);
    setRebinding(null);
    setRebindError(null);
  }, [activeModal, activeChest?.id, activeNpc?.id]);

  useEffect(() => {
    onRebindStateChange?.(rebinding !== null);
  }, [rebinding, onRebindStateChange]);

  useEffect(() => {
    if (!rebinding) return;
    const handleCapture = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();
      if (e.code === 'Escape') {
        setRebinding(null);
        setRebindError(null);
        return;
      }
      if (['ShiftLeft', 'ShiftRight', 'ControlLeft', 'ControlRight', 'AltLeft', 'AltRight', 'MetaLeft', 'MetaRight'].includes(e.code)) {
        return;
      }
      const res = tryRebindKey(keybinds, rebinding.context, rebinding.action, e.code);
      if (res.ok && res.config) {
        audio.uiClick();
        onChangeKeybinds(res.config);
        setRebinding(null);
        setRebindError(null);
        setSettingsNotice(`Updated control to [${formatKeyCode(e.code)}].`);
      } else {
        audio.error();
        setRebindError(res.error || 'That key cannot be assigned.');
      }
    };
    window.addEventListener('keydown', handleCapture, true);
    return () => window.removeEventListener('keydown', handleCapture, true);
  }, [rebinding, keybinds, onChangeKeybinds]);

  const chatListRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (activeModal === 'party' && chatListRef.current) {
      chatListRef.current.scrollTop = chatListRef.current.scrollHeight;
    }
  }, [activeModal, chatChannel, mpChatMessages.length]);

  if (!activeModal) return null;

  const derived = getDerivedStats(player);
  const activeJob = JOBS[player.activeJob];
  const discountMult = hasPassive(player, 'bard') ? 0.8 : 1.0;

  const handleAllocateStat = (k: StatKey) => {
    const res = allocatePlayerStat(player, k);
    if (res.ok) onMutate();
  };

  const handleUpgradeSkill = (sk: SkillDef) => {
    const res = upgradeSkill(player, world, sk);
    setSkillNotice(res.msg);
    onMutate();
  };

  const handleToggleEquipSkill = (skillId: string) => {
    const res = toggleEquipSkill(player, skillId);
    setSkillNotice(res.msg);
    onMutate();
  };

  const handleSwitchOrUnlockJob = (targetJob: JobId, viaGuildMaster = false) => {
    if (targetJob === player.activeJob) return;
    const res = unlockOrSwitchJob(player, world, targetJob, viaGuildMaster);
    if (viaGuildMaster) setNpcNotice(res.msg);
    else setSkillNotice(res.msg);
    if (res.ok) {
      player.equippedPassives = player.equippedPassives.filter((p) => p !== targetJob);
    }
    onMutate();
  };

  const toggleCrossPassive = (jobId: JobId) => {
    if (player.jobProgress[jobId].level < 5) return;
    if (player.equippedPassives.includes(jobId)) {
      player.equippedPassives = player.equippedPassives.filter((j) => j !== jobId);
    } else {
      if (player.equippedPassives.length >= 3) {
        audio.error();
        setSkillNotice('All 3 Cross-Class Passive slots are full.');
        return;
      }
      player.equippedPassives.push(jobId);
    }
    audio.uiClick();
    onMutate();
  };

  const acceptQuest = (q: Quest) => {
    if (acceptBoardQuest(player, world, q.id)) {
      setNpcNotice(`Accepted contract: "${q.title}".`);
      onMutate();
    }
  };

  const claimQuest = (q: Quest) => {
    const claimed = claimCompletedQuest(player, world, q.id);
    if (claimed) {
      setNpcNotice(`Claimed "${claimed.title}"! A new Lv.${player.baseLevel} contract has been posted on the Quest Board.`);
      onMutate();
    }
  };

  const buyItem = (templateId: string) => {
    const tpl = ITEM_TEMPLATES[templateId];
    if (!tpl) return;
    const isEquip = ['weapon', 'subWeapon', 'helm', 'armor', 'boots', 'accessory'].includes(tpl.category);
    const isBag = tpl.category === 'bag';
    if (isEquip || isBag) {
      const req = checkGearRequirements(player, tpl);
      if (!req.ok) {
        audio.error();
        setNpcNotice(`Locked: ${req.reason}.`);
        return;
      }
    }
    const price = Math.max(1, Math.round(tpl.baseValue * discountMult));
    if (player.gold < price) {
      audio.error();
      setNpcNotice(`Not enough Gold! Requires ${price} Gold.`);
      return;
    }
    if (!canFitItemInInventory(player, templateId, 1)) {
      audio.error();
      const maxSlots = getInventoryMaxSlots(player);
      setNpcNotice(`Bag full (${player.inventory.length}/${maxSlots} slots)! Equip a larger Bag or store items first.`);
      return;
    }
    player.gold -= price;
    // Equipment uses unified Rarity Gacha (50/28/14/6/2%) + grade-scaled bonus roll automatically
    const inst = createItemInstance(templateId, 1);
    addItemToInventory(player, inst, world);
    audio.coin();
    const rarLabel = isEquip ? ` [${RARITY_CONFIG[inst.rarity].label}]` : '';
    const bonusTag =
      isEquip && inst.gachaRollPct && inst.gachaRollPct > 0 ? ` (+${inst.gachaRollPct}% Roll)` : '';
    setNpcNotice(`Purchased ${inst.name}${rarLabel}${bonusTag} for ${price} Gold.`);
    pushLog(world, `Purchased ${inst.name}${rarLabel}${bonusTag} (-${price} Gold).`, 'loot');
    onMutate();
  };

  const sellItem = (uid: string) => {
    const idx = player.inventory.findIndex((i) => i.uid === uid);
    if (idx === -1) return;
    const inst = player.inventory[idx];
    const tpl = ITEM_TEMPLATES[inst.templateId];
    if (!tpl) return;
    const sellPrice = Math.max(2, Math.round(tpl.baseValue * 0.45));
    player.gold += sellPrice;
    inst.quantity -= 1;
    if (inst.quantity <= 0) player.inventory.splice(idx, 1);
    audio.coin();
    setNpcNotice(`Sold ${inst.name} (+${sellPrice} Gold).`);
    onMutate();
  };

  const assignQuickSlot = (templateId: string | null, slotIdx: number) => {
    if (templateId) {
      // Clicking the slot that already holds this item removes it cleanly
      if (player.quickSlots[slotIdx] === templateId) {
        player.quickSlots[slotIdx] = null;
      } else {
        const prevIdx = player.quickSlots.indexOf(templateId);
        if (prevIdx !== -1 && prevIdx !== slotIdx) {
          player.quickSlots[prevIdx] = player.quickSlots[slotIdx] ?? null;
        }
        player.quickSlots[slotIdx] = templateId;
      }
    } else {
      player.quickSlots[slotIdx] = null;
    }
    audio.uiClick();
    onMutate();
  };

  const swapQuickSlots = (fromIdx: number, toIdx: number) => {
    if (fromIdx === toIdx || toIdx < 0 || toIdx >= player.quickSlots.length) return;
    const tmp = player.quickSlots[fromIdx] ?? null;
    player.quickSlots[fromIdx] = player.quickSlots[toIdx] ?? null;
    player.quickSlots[toIdx] = tmp;
    audio.uiClick();
    onMutate();
  };

  const quickSlotLabels = [
    formatKeyCode(keybinds.overworld.quickSlot1 || 'Digit5'),
    formatKeyCode(keybinds.overworld.quickSlot2 || 'Digit6'),
    formatKeyCode(keybinds.overworld.quickSlot3 || 'Digit7'),
    formatKeyCode(keybinds.overworld.quickSlot4 || 'Digit8'),
  ];

  const titles: Record<Exclude<ActiveModal, null>, string> = {
    character: 'Character Stats',
    inventory: 'Inventory & Equipment',
    jobs: 'Skills & Job Guild',
    crafting: 'Crafting & Refining',
    quests: 'Quests & Party',
    worldmap: 'World Map',
    party: 'Party & Online Players',
    chest: 'Treasure Chest',
    npc: activeNpc ? `${activeNpc.name} — ${activeNpc.title}` : 'NPC Interaction',
    settings: 'Settings',
  };
  const onlinePartyPlayerCount = Math.max(1, mpParty?.members.length || 1);
  const isInLiveCombat = Date.now() - (player.lastCombatAt || 0) < 5000;

  // Organize Active Job's 15-Skill Tree (3 Branches × 5 Tiers)
  const equippedActionSlots = getEquippedActionSlots(player);
  const equippedBattleSkills = getEquippedBattleSkills(player);
  const equippedSkillSet = new Set(equippedBattleSkills.map((s) => s.id));
  const activePassiveBonuses = getEquippedPassiveBonuses(player);
  const activePassiveSummaryChips = getPassiveSummaryChips(activePassiveBonuses);
  const inSafeZone = world.regions[player.regionId].isSafeZone;

  const branches: SkillTreeBranch[] = ['offense', 'tactical', 'mastery'];

  const renderSkillNode = (sk: SkillDef) => {
    const rank = getSkillLevel(player, sk.id);
    const check = canUpgradeSkill(player, sk);
    const isLearned = rank > 0;
    const isMax = rank >= (sk.maxLevel || 10);
    const isEquipped = equippedSkillSet.has(sk.id);
    const equipSlotNum = isEquipped ? equippedBattleSkills.findIndex((s) => s.id === sk.id) + 1 : -1;
    const currentSummary = formatSkillStatsSummary(sk, isLearned ? rank : 1, player);
    const nextSummary = !isMax && isLearned ? formatSkillStatsSummary(sk, rank + 1, player) : null;

    return (
      <div
        key={sk.id}
        className={`rounded-md border p-2.5 transition-colors flex flex-col justify-between gap-1.5 ${
          isEquipped
            ? 'bg-[#21180f] border-[#d4a24c] shadow-[0_0_12px_rgba(212,162,76,0.12)]'
            : isLearned
              ? 'bg-[#1a140f] border-[#5f472b]'
              : check.canUpgrade
                ? 'bg-[#16120d] border-sky-700/70'
                : 'bg-[#120e0b] border-[#292017] opacity-75'
        }`}
      >
        <div>
          <div className="flex items-start justify-between gap-1.5">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span
                  className="w-2 h-2 rounded-sm shrink-0"
                  style={{ backgroundColor: isLearned ? sk.color : '#52525b' }}
                />
                <span className="text-[10px] font-mono-num font-semibold text-[#9f8a6e]">
                  T{sk.treeTier} · JLv.{sk.unlockJobLevel}
                </span>
                {sk.scalingStat && (
                  <span className="text-[9px] font-mono-num font-bold px-1 py-0.2 rounded bg-[#251d14] text-amber-300 border border-[#4a3723]">
                    {sk.scalingStat.toUpperCase()}
                  </span>
                )}
                {sk.aoeRadius > 0 && (
                  <span className="text-[9px] font-bold px-1 rounded bg-orange-950/60 text-orange-300 border border-orange-800/50">
                    AoE
                  </span>
                )}
              </div>
              <div className="font-bold text-xs text-[#f7ebd4] mt-0.5 leading-tight">{sk.name}</div>
            </div>
            <span
              className={`px-1.5 py-0.5 rounded text-[10px] font-mono-num font-bold shrink-0 ${
                isMax
                  ? 'bg-amber-900/50 text-amber-300 border border-amber-600/50'
                  : isLearned
                    ? 'bg-[#2a2016] text-amber-200 border border-[#5a4429]'
                    : 'bg-[#1d1712] text-[#8a7962] border border-[#32271b]'
              }`}
            >
              {isLearned ? `Lv.${rank}/${sk.maxLevel}` : 'Locked'}
            </span>
          </div>

          <p className="text-[10px] text-[#b4a288] mt-1 leading-snug">{sk.description}</p>

          <div className="mt-1.5 pt-1 border-t border-[#2b2117] space-y-0.5 text-[10px] font-mono-num">
            <div className="text-[#e7d8be] leading-snug">
              <span className="text-[#8e7c64]">{isLearned ? 'Now: ' : 'Lv.1: '}</span>
              {currentSummary} · CD {formatRealTimeDuration(getSkillRealTimeCooldownSec(sk))} · Anim{' '}
              {resolveSkillAnimationSpec(sk).animLockSec.toFixed(2)}s
            </div>
            {nextSummary && (
              <div className="text-sky-300 leading-snug">
                <span className="text-sky-400/80">Lv.{rank + 1}: </span>
                {nextSummary}
              </div>
            )}
          </div>
        </div>

        <div className="pt-1 flex items-center gap-1.5">
          {isLearned && (
            <button
              onClick={() => handleToggleEquipSkill(sk.id)}
              className={`px-2 py-1 text-[10px] font-bold rounded cursor-pointer whitespace-nowrap border ${
                isEquipped
                  ? 'bg-emerald-900/60 hover:bg-emerald-800/70 border-emerald-500/60 text-emerald-200'
                  : 'bg-[#241c14] hover:bg-[#33271c] border-[#523f2a] text-[#e6d6bc]'
              }`}
            >
              {isEquipped ? `Slot ${equipSlotNum} ✓` : 'Equip'}
            </button>
          )}
          {isMax ? (
            <span className="text-[10px] font-bold text-amber-300 flex items-center gap-1 ml-auto">
              <Sparkles className="w-3 h-3" /> Max
            </span>
          ) : check.canUpgrade ? (
            <button
              onClick={() => handleUpgradeSkill(sk)}
              className="flex-1 py-1 px-2 bg-[#c88d32] hover:bg-[#dba142] text-[#140f0a] font-bold text-[10px] rounded flex items-center justify-center gap-1 cursor-pointer whitespace-nowrap"
            >
              <ArrowUpCircle className="w-3 h-3" />
              {isLearned ? `Lv.${rank + 1} (1 SP)` : 'Unlock (1 SP)'}
            </button>
          ) : (
            <span className="text-[10px] text-[#9b886e] flex items-center gap-1 truncate ml-auto">
              <Lock className="w-2.5 h-2.5 text-[#8a775f] shrink-0" />
              <span className="truncate">{check.reason}</span>
            </span>
          )}
        </div>
      </div>
    );
  };

  const hubModalIds: Exclude<ActiveModal, null>[] = [
    'character',
    'inventory',
    'jobs',
    'crafting',
    'quests',
    'party',
    'worldmap',
  ];
  const isHubModal = hubModalIds.includes(activeModal);
  const maxBagSlots = getInventoryMaxSlots(player);
  const claimableQuestsCount = player.quests.filter((q) => q.completed && !q.claimed).length;
  const headerHpPct = Math.max(0, Math.min(100, (player.hp / Math.max(1, derived.maxHp)) * 100));
  const hubNavItems: {
    id: Exclude<ActiveModal, null>;
    label: string;
    hotkey: string;
    badge?: string;
    badgeTone?: string;
  }[] = [
    {
      id: 'character',
      label: 'Hero',
      hotkey: formatKeyCode(keybinds.overworld.openCharacter),
      badge: player.statPoints > 0 ? `+${player.statPoints}` : undefined,
      badgeTone: 'text-amber-300',
    },
    {
      id: 'inventory',
      label: 'Bag',
      hotkey: formatKeyCode(keybinds.overworld.openInventory),
      badge: `${player.inventory.length}/${maxBagSlots}`,
      badgeTone: player.inventory.length >= maxBagSlots ? 'text-rose-300' : 'text-[#a9987e]',
    },
    {
      id: 'jobs',
      label: 'Skills',
      hotkey: formatKeyCode(keybinds.overworld.openSkills),
      badge: player.skillPoints > 0 ? `+${player.skillPoints} SP` : undefined,
      badgeTone: 'text-sky-300',
    },
    {
      id: 'crafting',
      label: 'Craft',
      hotkey: formatKeyCode(keybinds.overworld.openCrafting),
    },
    {
      id: 'quests',
      label: 'Quests',
      hotkey: formatKeyCode(keybinds.overworld.openQuests),
      badge: claimableQuestsCount > 0 ? `${claimableQuestsCount} ready` : undefined,
      badgeTone: 'text-emerald-300',
    },
    {
      id: 'party',
      label: 'Party',
      hotkey: 'P',
      badge:
        mpIncomingInvites.length > 0
          ? `${mpIncomingInvites.length} inv`
          : mpRemotePlayers.length > 0
            ? `${mpRemotePlayers.length} on`
            : undefined,
      badgeTone: mpIncomingInvites.length > 0 ? 'text-amber-300' : 'text-emerald-300',
    },
    {
      id: 'worldmap',
      label: 'Map',
      hotkey: formatKeyCode(keybinds.overworld.openWorldMap),
    },
  ];

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center p-1.5 sm:p-3 md:p-5 bg-black/55 backdrop-blur-[1px]"
      onClick={onClose}
    >
      <div
        className="w-full max-w-5xl max-h-[96dvh] md:max-h-[90vh] bg-[#16120e] border border-[#5a452e] rounded-md shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header with Live Mini Vitals & Gold */}
        <div
          className={`flex items-center justify-between gap-2 sm:gap-3 px-3 sm:px-5 py-2 sm:py-3 border-b transition-colors shrink-0 ${
            isInLiveCombat
              ? 'bg-[#2a1212] border-rose-700/80'
              : 'bg-[#1e1812] border-[#3a2d1f]'
          }`}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <h2 className="font-display text-base sm:text-lg font-bold text-[#f6e8ce] truncate">
              {titles[activeModal]}
            </h2>
            {isInLiveCombat ? (
              <span className="px-2 py-0.5 rounded bg-rose-600/30 border border-rose-500/70 text-[10px] font-mono-num font-bold text-rose-200 whitespace-nowrap shrink-0">
                IN COMBAT · ESC
              </span>
            ) : (
              <span className="hidden md:inline-block px-2 py-0.5 rounded bg-[#14100c] border border-[#3a2d1f] text-[9.5px] font-mono-num text-emerald-300/85 whitespace-nowrap shrink-0">
                LIVE WORLD
              </span>
            )}
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {/* Compact Live Vitals & Gold so player tracks health/mana/gold while world runs live */}
            <div className="hidden sm:flex items-center gap-2.5 px-2.5 py-1 rounded bg-[#130f0b] border border-[#34281b] text-[10.5px] font-mono-num">
              <div className="flex items-center gap-1.5">
                <span className="text-[#9e8c72] font-bold">HP</span>
                <div className="w-16 h-1.5 bg-[#291b18] rounded-sm overflow-hidden">
                  <div
                    className={`h-full transition-all ${
                      headerHpPct <= 30 ? 'bg-rose-500' : 'bg-[#c9423a]'
                    }`}
                    style={{ width: `${headerHpPct}%` }}
                  />
                </div>
                <span className={headerHpPct <= 30 ? 'text-rose-300 font-bold' : 'text-[#f3e6cf]'}>
                  {player.hp}/{derived.maxHp}
                </span>
              </div>
              <span className="text-[#4a3a27]">|</span>
              <span className="text-sky-300">
                MP {player.mp}/{derived.maxMp}
              </span>
              <span className="text-[#4a3a27]">|</span>
              <span className="text-amber-300 font-bold">{player.gold.toLocaleString()}G</span>
            </div>

            <button
              onClick={onClose}
              aria-label="Close panel"
              title="Close (Esc)"
              className="flex items-center gap-1 px-2 py-1 text-xs text-[#cbb89d] hover:text-white rounded bg-[#261e16] hover:bg-[#34291e] border border-[#463625] cursor-pointer whitespace-nowrap"
            >
              <span className="hidden sm:inline text-[10px] font-mono-num text-[#9e8c72]">ESC</span>
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* One-Click Hub Cross-Navigation Bar */}
        {isHubModal && (
          <div className="flex items-center gap-1 px-3 sm:px-5 bg-[#15110d] border-b border-[#32261a] overflow-x-auto no-scrollbar">
            {hubNavItems.map((tab) => {
              const active = activeModal === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => {
                    if (active) return;
                    audio.uiClick();
                    onSwitchModal(tab.id);
                  }}
                  className={`relative flex items-center gap-1.5 px-2.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer border-b-2 ${
                    active
                      ? 'text-[#f7ebd4] border-amber-400 bg-[#201912]'
                      : 'text-[#a6957c] hover:text-[#efe2ca] border-transparent hover:bg-[#1c1610]'
                  }`}
                >
                  <span>{tab.label}</span>
                  <span className="text-[9.5px] font-mono-num text-[#7e6d57]">
                    {tab.hotkey}
                  </span>
                  {tab.badge && (
                    <span className={`text-[9.5px] font-mono-num font-bold ${tab.badgeTone || 'text-amber-300'}`}>
                      {tab.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        )}

        {/* Body */}
        <div className="p-3 sm:p-5 overflow-y-auto touch-scroll flex-1 text-sm">
          {/* === CHARACTER & PROGRESSION (Priority Order: Overview & Combat -> Base Stats w/ ! Popups -> Weapon Mastery -> Life Skills) === */}
          {activeModal === 'character' && (
            <div className="space-y-5" onClick={() => setOpenStatInfo(null)}>
              {/* 1. TOP PRIORITY: Hero Overview + Live Combat Stats */}
              <div className="p-3.5 bg-[#1b1510] border border-[#3a2d1f] rounded-md space-y-3.5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3.5">
                    <img
                      src={getSpriteDataUrl(getPlayerHeroSpriteKey(player))}
                      alt={player.name}
                      className="w-12 h-14 pixelated bg-[#130f0c] p-1 rounded border border-[#4a3723] shrink-0"
                    />
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        {renamingHero && onRenamePlayer ? (
                          <form
                            onSubmit={(e) => {
                              e.preventDefault();
                              const res = onRenamePlayer(renameDraft);
                              if (res.ok) {
                                audio.uiClick();
                                setRenamingHero(false);
                                setRenameMsg({ ok: true, text: res.msg });
                              } else {
                                audio.error();
                                setRenameMsg({ ok: false, text: res.msg });
                              }
                            }}
                            className="flex items-center gap-1.5 flex-wrap"
                          >
                            <input
                              type="text"
                              maxLength={18}
                              value={renameDraft}
                              onChange={(e) => {
                                setRenameDraft(e.target.value);
                                setRenameMsg(null);
                              }}
                              autoFocus
                              placeholder="Unique name..."
                              className="px-2 py-0.5 bg-[#0f0c09] border border-[#6b5336] rounded text-sm text-[#f7ebd4] w-40 focus:outline-none focus:border-amber-400"
                            />
                            <button
                              type="submit"
                              className="px-2 py-0.5 rounded bg-[#c88d32] hover:bg-[#dba142] text-[#140f0a] text-[11px] font-bold cursor-pointer"
                            >
                              Save
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setRenamingHero(false);
                                setRenameMsg(null);
                              }}
                              className="px-2 py-0.5 rounded bg-[#251c14] hover:bg-[#33271b] text-[#cbbba0] text-[11px] cursor-pointer"
                            >
                              Cancel
                            </button>
                          </form>
                        ) : (
                          <>
                            <span className="font-display text-lg font-bold text-[#f7ebd4]">{player.name}</span>
                            {onRenamePlayer && (
                              <button
                                onClick={() => {
                                  audio.uiClick();
                                  setRenameDraft(player.name);
                                  setRenameMsg(null);
                                  setRenamingHero(true);
                                }}
                                className="px-1.5 py-0.5 text-[10px] font-semibold rounded bg-[#241c13] hover:bg-[#33271a] border border-[#4a3926] text-[#c8b392] hover:text-amber-200 cursor-pointer"
                              >
                                Rename
                              </button>
                            )}
                          </>
                        )}
                        <span className="px-2 py-0.5 text-[11px] font-mono-num font-bold rounded bg-[#271e14] border border-[#5a4326] text-amber-300">
                          Main Lv.{player.mainLevel || player.baseLevel}
                        </span>
                        <span className="px-2 py-0.5 text-[11px] font-mono-num font-bold rounded bg-[#1d1812] border border-[#443524] text-[#e6d5b8]">
                          Job Base Lv.{player.baseLevel}/{MAX_PLAYER_LEVEL}
                        </span>
                      </div>
                      {renameMsg && (
                        <div className={`text-[11px] mt-0.5 ${renameMsg.ok ? 'text-emerald-300' : 'text-rose-400'}`}>
                          {renameMsg.text}
                        </div>
                      )}
                      <div className="text-xs text-[#d4a24c] font-semibold">
                        {activeJob.name} · JLv.{player.jobProgress[player.activeJob].level}
                        {(() => {
                          const jp = player.jobData?.[player.activeJob];
                          const t3 = getAdvancementBranchById(jp?.tier3BranchId);
                          const t2 = getAdvancementBranchById(jp?.tier2BranchId);
                          const adv = t3 || t2;
                          return adv ? <span className="text-cyan-300 ml-1.5">· [{adv.name}]</span> : null;
                        })()}
                      </div>
                      <div className="text-[11px] font-mono-num text-[#9f8c72] mt-0.5">
                        {player.baseLevel >= MAX_PLAYER_LEVEL
                          ? `EXP MAX (Lv.${MAX_PLAYER_LEVEL})`
                          : `EXP ${player.baseExp}/${player.baseNextExp}`}{' '}
                        · JEXP {player.jobProgress[player.activeJob].exp}/{player.jobProgress[player.activeJob].nextExp}
                        {' '}· Hunger {Math.round(player.hunger)}/{derived.maxHunger} · Thirst {Math.round(player.thirst)}/{derived.maxThirst}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 text-[11px]">
                    <Star className="w-3.5 h-3.5 fill-amber-300 text-amber-300 shrink-0" />
                    <span className="text-[#9e8c72]">Best Stats:</span>
                    <span className="font-mono-num font-bold text-amber-200">
                      {activeJob.recommendedStats.map((s) => s.toUpperCase()).join(' · ')}
                    </span>
                  </div>
                </div>

                {/* Core Combat Stats Strip */}
                <div className="grid grid-cols-5 sm:grid-cols-10 gap-1.5 text-center">
                  <StatBox label="HP" value={`${player.hp}/${player.maxHp}`} />
                  <StatBox label="MP" value={`${player.mp}/${player.maxMp}`} />
                  <StatBox label="ATK" value={derived.atk} />
                  <StatBox label="MAG" value={derived.mag} />
                  <StatBox label="DEF" value={derived.def} />
                  <StatBox label="CRIT" value={`${derived.critChance}%`} />
                  <StatBox label="CDMG" value={`${derived.critDamagePct}%`} />
                  <StatBox label="DODGE" value={`${derived.dodgeChance}%`} />
                  <StatBox label="SPD" value={derived.speed} />
                  <StatBox
                    label={derived.subWeaponGuardRate > 0 ? 'BLOCK' : 'SUB'}
                    value={
                      derived.subWeaponGuardRate > 0
                        ? `${derived.subWeaponGuardRate}%`
                        : derived.subWeaponFollowUpChance > 0
                          ? `${derived.subWeaponFollowUpChance}%`
                          : `${derived.attackRange}T`
                    }
                  />
                </div>

                {/* Active Armor Class Traits (Heavy / Medium / Light) */}
                {derived.armorTraits.length > 0 && (
                  <div className="px-3 py-1.5 bg-sky-950/40 border border-sky-700/50 rounded space-y-0.5 text-[11px]">
                    <div className="font-bold text-sky-300">Active Armor Traits</div>
                    {derived.armorTraits.map((tr, idx) => (
                      <div key={idx} className="font-mono-num text-sky-200">
                        · {tr}
                      </div>
                    ))}
                  </div>
                )}

                {/* Active Gear Penalties (only shown when present) */}
                {derived.gearPenalties.length > 0 && (
                  <div className="px-3 py-2 bg-red-950/45 border border-red-800/60 rounded space-y-0.5">
                    <div className="text-[11px] font-bold text-red-300">Equipment Penalty</div>
                    {derived.gearPenalties.map((p, idx) => (
                      <div key={idx} className="text-[11px] text-red-200/90">
                        · {p}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* 2. BASE STAT ALLOCATION WITH (!) INFO POPUPS */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-[#d4a24c]">
                    Base Attributes
                  </span>
                  <span className="text-xs font-mono-num font-bold text-amber-300">
                    Stat Points: {player.statPoints}
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
                  {(Object.keys(STAT_META) as StatKey[]).map((k) => {
                    const isRec = activeJob.recommendedStats.includes(k);
                    const infoOpen = openStatInfo === k;
                    return (
                      <div
                        key={k}
                        className={`relative flex items-center justify-between rounded px-3 py-2 border ${
                          isRec
                            ? 'bg-[#221a11] border-[#6b502d]'
                            : 'bg-[#1a140f] border-[#30251a]'
                        }`}
                      >
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span className="font-mono-num font-bold text-sm text-[#f7ebd4]">
                            {STAT_META[k].label}
                          </span>
                          <button
                            type="button"
                            aria-label={`Info for ${STAT_META[k].title}`}
                            onClick={(e) => {
                              e.stopPropagation();
                              audio.uiClick();
                              setOpenStatInfo((prev) => (prev === k ? null : k));
                            }}
                            className={`w-4 h-4 rounded-full text-[10px] font-extrabold leading-none flex items-center justify-center border transition-colors cursor-pointer shrink-0 ${
                              infoOpen
                                ? 'bg-amber-400 text-[#140f0a] border-amber-200'
                                : 'bg-[#2b2117] text-amber-300 border-[#5f472b] hover:bg-[#3c2d1e]'
                            }`}
                          >
                            !
                          </button>
                          {isRec && (
                            <span className="text-[9px] font-bold text-amber-300" title="Recommended for active Job">
                              ★
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          {(() => {
                            const tempDelta = derived[k] - player.stats[k];
                            return (
                              <span
                                className="font-mono-num font-bold text-sm text-[#f7ebd4] text-right"
                                title={
                                  tempDelta > 0
                                    ? `Base ${player.stats[k]} + ${tempDelta} Temporary Buff`
                                    : `Base ${player.stats[k]}`
                                }
                              >
                                {derived[k]}
                                {tempDelta > 0 && (
                                  <span className="text-[10px] text-emerald-400 ml-0.5">+{tempDelta}</span>
                                )}
                              </span>
                            );
                          })()}
                          <button
                            disabled={player.statPoints <= 0}
                            onClick={() => handleAllocateStat(k)}
                            className={`px-2 py-0.5 text-xs font-mono-num font-bold rounded ${
                              player.statPoints > 0
                                ? 'bg-[#c88d32] hover:bg-[#dba142] text-[#140f0a] cursor-pointer'
                                : 'bg-[#2a2118] text-[#6d5d4b] cursor-not-allowed'
                            }`}
                          >
                            +1
                          </button>
                        </div>

                        {/* Floating (!) Info Popover */}
                        {infoOpen && (
                          <div
                            onClick={(e) => e.stopPropagation()}
                            className="absolute left-0 bottom-full mb-1.5 z-20 w-56 p-2.5 rounded-md bg-[#120e0b] border border-[#c88d32] shadow-xl text-left"
                          >
                            <div className="flex items-center justify-between gap-2 mb-1">
                              <span className="text-xs font-bold text-amber-300">
                                {STAT_META[k].label} · {STAT_META[k].title}
                              </span>
                              <button
                                onClick={() => setOpenStatInfo(null)}
                                className="text-[#9e8c72] hover:text-white text-xs cursor-pointer"
                              >
                                ×
                              </button>
                            </div>
                            <p className="text-[11px] text-[#e6d7bd] leading-snug">{STAT_META[k].desc}</p>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* 3. SECONDARY PROGRESSION: Weapon Mastery -> Life Skills */}
              <div className="grid grid-cols-1 md:grid-cols-12 gap-4 pt-2 border-t border-[#2e241a]">
                <div className="md:col-span-7 space-y-2">
                  <div className="text-xs font-bold uppercase tracking-wider text-[#c8b392]">
                    Weapon Mastery
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {(() => {
                      const equippedWpnType = player.equipment.weapon
                        ? ITEM_TEMPLATES[player.equipment.weapon.templateId]?.weaponType
                        : null;
                      const orderedWeapons = (Object.keys(WEAPON_TYPE_LABELS) as WeaponType[]).sort((a, b) => {
                        if (a === equippedWpnType) return -1;
                        if (b === equippedWpnType) return 1;
                        return (player.weaponMastery[b]?.level || 1) - (player.weaponMastery[a]?.level || 1);
                      });
                      return orderedWeapons.map((w) => {
                        const m = player.weaponMastery[w] || { level: 1, exp: 0, nextExp: 45 };
                        const pct = Math.round((m.exp / Math.max(1, m.nextExp)) * 100);
                        const isActiveWpn = w === equippedWpnType;
                        return (
                          <div
                            key={w}
                            className={`rounded px-2.5 py-1.5 border ${
                              isActiveWpn
                                ? 'bg-[#221a11] border-[#6b502d]'
                                : 'bg-[#1a140f] border-[#2d2319]'
                            }`}
                          >
                            <div className="flex justify-between text-[11px] mb-1">
                              <span className={isActiveWpn ? 'text-amber-200 font-bold' : 'text-[#e6d7bd]'}>
                                {WEAPON_TYPE_LABELS[w]}
                              </span>
                              <span className="font-mono-num text-[#d4a24c]">
                                Lv.{m.level}
                              </span>
                            </div>
                            <div className="h-1 bg-[#2a2118] rounded-sm overflow-hidden">
                              <div className="h-full bg-amber-500" style={{ width: `${pct}%` }} />
                            </div>
                          </div>
                        );
                      });
                    })()}
                  </div>
                </div>

                <div className="md:col-span-5 space-y-2">
                  <div className="text-xs font-bold uppercase tracking-wider text-[#c8b392]">
                    Life Skills
                  </div>
                  <div className="space-y-1.5">
                    {(Object.keys(LIFE_SKILL_LABELS) as LifeSkillKey[]).map((k) => {
                      const ls = player.lifeSkills[k] || { level: 1, exp: 0, nextExp: 50 };
                      const pct = Math.round((ls.exp / Math.max(1, ls.nextExp)) * 100);
                      return (
                        <div key={k} className="bg-[#1a140f] border border-[#2d2319] rounded px-2.5 py-1.5">
                          <div className="flex justify-between text-[11px] mb-1">
                            <span className="text-[#e6d7bd]">{LIFE_SKILL_LABELS[k]}</span>
                            <span className="font-mono-num text-emerald-400">
                              Lv.{ls.level} ({ls.exp}/{ls.nextExp})
                            </span>
                          </div>
                          <div className="h-1 bg-[#2a2118] rounded-sm overflow-hidden">
                            <div className="h-full bg-emerald-500" style={{ width: `${pct}%` }} />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* === INVENTORY & EQUIPMENT === */}
          {activeModal === 'inventory' && (
            <div className="space-y-3">
              {equipNotice && (
                <div className="px-3 py-2 bg-[#231a12] border border-[#705535] rounded text-xs text-amber-200">
                  {equipNotice}
                </div>
              )}
              <div className="grid grid-cols-1 md:grid-cols-12 gap-5">
                {/* Equipment Column */}
                <div className="md:col-span-5 space-y-2.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-[#c8b392]">Equipped Gear</span>
                    <span className="text-[11px] text-[#9c8a70]">
                      Armor: {activeJob.preferredArmorClasses.map((a) => ARMOR_CLASS_LABELS[a]).join(' / ')}
                    </span>
                  </div>
                  {(['weapon', 'subWeapon', 'helm', 'armor', 'boots', 'accessory', 'bag'] as EquipSlot[]).map((slot) => {
                    const eq = player.equipment[slot];
                    const tpl = eq ? ITEM_TEMPLATES[eq.templateId] : null;
                    const rar = eq ? RARITY_CONFIG[eq.rarity] : null;
                    const effStats = eq ? getEffectiveItemStats(eq) : null;
                    const affinity = slot === 'weapon' && tpl?.weaponType ? getWeaponAffinity(player.activeJob, tpl.weaponType) : null;
                    const armorAff = slot !== 'weapon' && slot !== 'subWeapon' && slot !== 'bag' && (tpl?.armorClass || tpl?.recommendedJobs) ? getArmorAffinity(player.activeJob, tpl.armorClass, tpl.recommendedJobs) : null;
                    return (
                      <div
                        key={slot}
                        className="flex items-center gap-3 p-2.5 bg-[#1b1510] border border-[#34291d] rounded"
                      >
                        <div className="w-10 h-10 bg-[#120e0b] border border-[#2e241a] rounded flex items-center justify-center shrink-0">
                          {tpl ? (
                            <img src={getSpriteDataUrl(tpl.spriteKey)} alt={tpl.name} className="w-7 h-7 pixelated" />
                          ) : (
                            <span className="text-[9px] text-[#6d5c49] text-center leading-tight">{SLOT_LABELS[slot]}</span>
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between text-[10px] text-[#8f7d64]">
                            <span>{SLOT_LABELS[slot]}</span>
                            <div className="flex items-center gap-1.5 font-mono-num">
                              {eq && eq.gearGrade && (
                                <span className="text-[#a99679]">G{eq.gearGrade}</span>
                              )}
                              {eq && typeof eq.gachaRollPct === 'number' && eq.gachaRollPct > 0 && (
                                <span className="text-amber-300 font-bold">+{eq.gachaRollPct}%</span>
                              )}
                              {tpl && (
                                <span className="text-[#b8a58a]">Lv.{tpl.minLevel || 1}</span>
                              )}
                              {eq && (
                                <button
                                  onClick={() => {
                                    const res = unequipItem(player, world, slot);
                                    setEquipNotice(res.msg);
                                    onMutate();
                                  }}
                                  title={`Unequip ${eq.name}`}
                                  className="ml-1 px-1.5 py-0.5 text-[10px] font-sans font-semibold bg-[#281e16] hover:bg-rose-950/80 border border-[#4b3826] hover:border-rose-700/70 text-[#d8c4a6] hover:text-rose-200 rounded transition-colors cursor-pointer"
                                >
                                  Unequip
                                </button>
                              )}
                            </div>
                          </div>
                          {eq && tpl && rar && effStats ? (
                            <>
                              <div className="text-xs font-bold truncate flex items-center gap-1" style={{ color: rar.color }}>
                                <span className="truncate">{eq.name}</span>
                                {(eq.enchantLevel || 0) > 0 && (
                                  <span className="text-[10px] font-mono-num text-cyan-300 shrink-0">+{eq.enchantLevel}</span>
                                )}
                              </div>
                              <div className="text-[11px] font-mono-num text-[#bfb097] flex flex-wrap gap-x-2">
                                {effStats.atk > 0 ? <span>ATK+{effStats.atk}</span> : null}
                                {effStats.mag > 0 ? <span>MAG+{effStats.mag}</span> : null}
                                {effStats.def > 0 ? <span>DEF+{effStats.def}</span> : null}
                                {effStats.crit > 0 ? <span className="text-rose-300">CRIT+{effStats.crit}%</span> : null}
                                {effStats.critDmg > 0 ? <span className="text-orange-300">CDMG+{effStats.critDmg}%</span> : null}
                                {effStats.maxHp > 0 ? <span>HP+{effStats.maxHp}</span> : null}
                                {effStats.maxMp > 0 ? <span>MP+{effStats.maxMp}</span> : null}
                                {tpl.guardRate ? <span className="text-sky-300">BLK {tpl.guardRate}%</span> : null}
                                {tpl.followUpChance ? <span className="text-amber-300">F-UP {tpl.followUpChance}%</span> : null}
                                {tpl.bagSlots ? <span className="text-emerald-300 font-bold">Capacity: {tpl.bagSlots} Slots (30/stack)</span> : null}
                              </div>
                              {affinity && tpl.weaponType && (() => {
                                const wp = getWeaponCombatProfile(tpl.weaponType);
                                return (
                                  <>
                                    <div
                                      className={`text-[10px] font-semibold mt-0.5 ${
                                        affinity.status === 'optimal'
                                          ? 'text-emerald-400'
                                          : affinity.status === 'penalty'
                                            ? 'text-rose-400'
                                            : 'text-[#bfb097]'
                                      }`}
                                    >
                                      {WEAPON_TYPE_LABELS[tpl.weaponType]} · {affinity.label}
                                    </div>
                                    <div className="text-[10px] font-mono-num text-[#a8977e] flex flex-wrap gap-x-2">
                                      <span>{wp.isRanged ? `Range ${wp.reach.toFixed(1)}` : `Reach ${wp.reach.toFixed(2)} · Arc ${wp.arcDeg}°`}</span>
                                      <span>{wp.baseCooldownSec.toFixed(2)}s ({wp.tempoLabel})</span>
                                      {wp.speedModifier !== 0 && (
                                        <span className={wp.speedModifier > 0 ? 'text-emerald-300' : 'text-amber-300'}>
                                          {wp.speedModifier > 0 ? `+${wp.speedModifier}` : wp.speedModifier} SPD
                                        </span>
                                      )}
                                    </div>
                                  </>
                                );
                              })()}
                              {armorAff && tpl.armorClass && (
                                <div className="text-[10px] mt-0.5 space-y-0.5">
                                  <div className={`font-semibold ${armorAff.canEquip ? 'text-sky-300' : 'text-rose-400'}`}>
                                    {ARMOR_CLASS_LABELS[tpl.armorClass]} · {armorAff.classTrait}
                                    {!armorAff.canEquip ? ` · ${armorAff.label}` : ''}
                                  </div>
                                  <div className="text-[#9e8c72]">{armorAff.classDescription}</div>
                                </div>
                              )}
                              {slot === 'subWeapon' && tpl.followUpSpecial && (
                                <div className="text-[10px] text-emerald-300 font-semibold mt-0.5">
                                  Special: {tpl.followUpSpecial.replace(/_/g, ' ').toUpperCase()}
                                </div>
                              )}
                            </>
                          ) : (
                            <div className="text-xs text-[#6f5e4b]">Empty</div>
                          )}
                        </div>
                      </div>
                    );
                  })}

                  {/* Quick-Use Consumable Sidebar Organizer */}
                  <div className="pt-2 border-t border-[#2f251b]">
                    <div className="flex items-center justify-between text-[11px] mb-1.5">
                      <span className="font-semibold text-[#c8b392]">Consumable Sidebar Slots</span>
                      <span className="text-[10px] text-[#8f7d64]">Assign any slot below</span>
                    </div>
                    <div className="grid grid-cols-4 gap-1.5">
                      {player.quickSlots.map((qTplId, qIdx) => {
                        const qTpl = qTplId ? ITEM_TEMPLATES[qTplId] : null;
                        const qQty = qTplId ? countItem(player, qTplId) : 0;
                        return (
                          <div
                            key={qIdx}
                            className="p-1.5 bg-[#15110d] border border-[#34291d] rounded flex flex-col items-center gap-1"
                          >
                            <div className="w-full flex items-center justify-between text-[9px] font-mono-num text-[#9e8b70]">
                              <span className="font-bold text-amber-300/90">[{quickSlotLabels[qIdx]}]</span>
                              {qTpl && (
                                <button
                                  onClick={() => assignQuickSlot(null, qIdx)}
                                  title="Clear slot"
                                  className="text-rose-400 hover:text-rose-200 cursor-pointer leading-none"
                                >
                                  ×
                                </button>
                              )}
                            </div>
                            <div className="w-8 h-8 rounded bg-[#100d0a] border border-[#2a2016] flex items-center justify-center relative">
                              {qTpl ? (
                                <>
                                  <img src={getSpriteDataUrl(qTpl.spriteKey)} alt={qTpl.name} className="w-5 h-5 pixelated" />
                                  <span className="absolute bottom-0 right-0.5 text-[8px] font-mono-num font-bold text-[#f5e7ce]">
                                    {qQty}
                                  </span>
                                </>
                              ) : (
                                <span className="text-[10px] text-[#5c4c3b]">—</span>
                              )}
                            </div>
                            <div className="w-full flex items-center justify-center gap-1 text-[9px]">
                              <button
                                disabled={qIdx === 0}
                                onClick={() => swapQuickSlots(qIdx, qIdx - 1)}
                                title="Move left"
                                className="px-1 rounded bg-[#231b13] hover:bg-[#34281c] disabled:opacity-30 text-[#cbb89a] cursor-pointer disabled:cursor-default"
                              >
                                ‹
                              </button>
                              <button
                                disabled={qIdx === player.quickSlots.length - 1}
                                onClick={() => swapQuickSlots(qIdx, qIdx + 1)}
                                title="Move right"
                                className="px-1 rounded bg-[#231b13] hover:bg-[#34281c] disabled:opacity-30 text-[#cbb89a] cursor-pointer disabled:cursor-default"
                              >
                                ›
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* Inventory List with Search, Category, Level, Rarity, Job & Sort Filters */}
                <div className="md:col-span-7 space-y-2">
                  {(() => {
                    const usedSlots = player.inventory.length;
                    const maxSlots = getInventoryMaxSlots(player);
                    const slotPct = Math.min(100, Math.round((usedSlots / Math.max(1, maxSlots)) * 100));
                    const isNearFull = slotPct >= 85;
                    const isFull = usedSlots >= maxSlots;
                    return (
                      <div className="space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-semibold text-[#c8b392] flex items-center gap-2">
                            <span>
                              Backpack Slots:{' '}
                              <span
                                className={`font-mono-num font-bold ${
                                  isFull ? 'text-rose-400' : isNearFull ? 'text-amber-300' : 'text-emerald-300'
                                }`}
                              >
                                {usedSlots}/{maxSlots}
                              </span>
                            </span>
                            <span className="text-[10px] text-[#8f7d64] font-normal">Max 30 / stack</span>
                          </span>
                          <span className="font-mono-num text-[#fbbf24] font-bold">{player.gold} Gold</span>
                        </div>
                        <div className="w-full h-1.5 bg-[#201811] rounded-sm overflow-hidden border border-[#34291d]">
                          <div
                            className={`h-full transition-all ${
                              isFull ? 'bg-rose-500' : isNearFull ? 'bg-amber-400' : 'bg-emerald-500'
                            }`}
                            style={{ width: `${slotPct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })()}

                  {/* Search + Level + Rarity + My Job + Sort Toolbar */}
                  <div className="flex flex-wrap items-center gap-1.5 bg-[#15100c] border border-[#2e2318] rounded p-1.5">
                    <div className="relative flex-1 min-w-[130px]">
                      <Search className="w-3 h-3 text-[#8a7962] absolute left-2 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="text"
                        value={invSearch}
                        onChange={(e) => setInvSearch(e.target.value)}
                        placeholder="Search items..."
                        className="w-full pl-6 pr-2 py-1 text-[11px] bg-[#1e1711] border border-[#362a1e] rounded text-[#f3e6cf] placeholder-[#7a6955] focus:outline-none focus:border-[#d4a24c]"
                      />
                    </div>
                    <select
                      value={invLevel}
                      onChange={(e) => setInvLevel(e.target.value as ItemLevelBracket)}
                      title="Filter by Level Bracket"
                      className="px-1.5 py-1 text-[11px] bg-[#1e1711] border border-[#362a1e] rounded text-[#e2d3ba] cursor-pointer focus:outline-none focus:border-[#d4a24c]"
                    >
                      <option value="all">All Lv</option>
                      <option value="1-5">Lv.1–5</option>
                      <option value="10-15">Lv.10–15</option>
                      <option value="20-30">Lv.20–30</option>
                      <option value="35-50">Lv.35–50</option>
                    </select>
                    <select
                      value={invRarity}
                      onChange={(e) => setInvRarity(e.target.value as ItemRarityFilter)}
                      title="Filter by Rarity"
                      className="px-1.5 py-1 text-[11px] bg-[#1e1711] border border-[#362a1e] rounded text-[#e2d3ba] cursor-pointer focus:outline-none focus:border-[#d4a24c]"
                    >
                      <option value="all">All Rarity</option>
                      <option value="common">Common</option>
                      <option value="uncommon">Uncommon</option>
                      <option value="rare">Rare</option>
                      <option value="epic">Epic</option>
                      <option value="legendary">Legendary</option>
                    </select>
                    <select
                      value={invSort}
                      onChange={(e) => setInvSort(e.target.value as ItemSortMode)}
                      title="Sort Items"
                      className="px-1.5 py-1 text-[11px] bg-[#1e1711] border border-[#362a1e] rounded text-[#e2d3ba] cursor-pointer focus:outline-none focus:border-[#d4a24c]"
                    >
                      <option value="default">Sort: Default</option>
                      <option value="level_desc">Level ↓</option>
                      <option value="level_asc">Level ↑</option>
                      <option value="rarity_desc">Rarity ↓</option>
                      <option value="price_desc">Value ↓</option>
                    </select>
                    <select
                      value={invJobFilter}
                      onChange={(e) => {
                        audio.uiClick();
                        setInvJobFilter(e.target.value as 'all' | 'mine' | JobId);
                      }}
                      title="Filter Gear by Job"
                      className={`px-1.5 py-1 text-[11px] rounded border cursor-pointer focus:outline-none focus:border-[#d4a24c] ${
                        invJobFilter !== 'all'
                          ? 'bg-emerald-950/70 border-emerald-500/70 text-emerald-100'
                          : 'bg-[#1e1711] border-[#362a1e] text-[#e2d3ba]'
                      }`}
                    >
                      <option value="all">All Jobs</option>
                      <option value="mine">My Job ({activeJob.name})</option>
                      {JOB_LIST.map((j) => (
                        <option key={j.id} value={j.id}>
                          For: {j.name}
                        </option>
                      ))}
                    </select>
                    {(invSearch || invLevel !== 'all' || invRarity !== 'all' || invJobFilter !== 'all' || invCategory !== 'all' || invSort !== 'default') && (
                      <button
                        type="button"
                        onClick={() => {
                          setInvCategory('all');
                          setInvSearch('');
                          setInvLevel('all');
                          setInvRarity('all');
                          setInvJobFilter('all');
                          setInvSort('default');
                        }}
                        className="px-2 py-1 text-[10px] text-amber-300 hover:text-amber-200 cursor-pointer"
                      >
                        Reset
                      </button>
                    )}
                  </div>

                  {/* Category Filter Bar */}
                  <div className="flex flex-wrap gap-1 pb-1 border-b border-[#2e2318]">
                    {ITEM_FILTER_TABS.map((tab) => {
                      const count =
                        tab.key === 'all'
                          ? player.inventory.length
                          : player.inventory.filter((inst) => {
                              const t = ITEM_TEMPLATES[inst.templateId];
                              return t ? getItemFilterBucket(t.category) === tab.key : false;
                            }).length;
                      if (tab.key !== 'all' && count === 0 && invCategory !== tab.key) return null;
                      const active = invCategory === tab.key;
                      return (
                        <button
                          key={tab.key}
                          onClick={() => {
                            audio.uiClick();
                            setInvCategory(tab.key);
                          }}
                          className={`px-2 py-1 text-[11px] font-semibold rounded border transition-colors cursor-pointer whitespace-nowrap ${
                            active
                              ? 'bg-[#c88d32] border-[#e6b35a] text-[#140f0a]'
                              : 'bg-[#1a140f] border-[#31261b] text-[#bfb097] hover:bg-[#261d15] hover:text-[#f4e6cc]'
                          }`}
                        >
                          {tab.label}{' '}
                          <span className={`font-mono-num text-[10px] ${active ? 'text-[#2b1f0d]' : 'text-[#8e7c64]'}`}>
                            ({count})
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  <div className="space-y-1.5 max-h-[48vh] overflow-y-auto pr-1">
                    {(() => {
                      const q = invSearch.trim().toLowerCase();
                      const filteredInv = player.inventory
                        .filter((inst) => {
                          const t = ITEM_TEMPLATES[inst.templateId];
                          if (!t) return false;
                          if (invCategory !== 'all' && getItemFilterBucket(t.category) !== invCategory) return false;
                          if (invRarity !== 'all' && inst.rarity !== invRarity) return false;
                          if (invLevel !== 'all') {
                            const isEq = ['weapon', 'subWeapon', 'helm', 'armor', 'boots', 'accessory'].includes(t.category);
                            if (!isEq || !matchesLevelBracket(t.minLevel, invLevel)) return false;
                          }
                          if (invJobFilter !== 'all') {
                            const targetJob = invJobFilter === 'mine' ? player.activeJob : invJobFilter;
                            if (!isTemplateJobCompatible(targetJob, t)) return false;
                          }
                          if (q && !inst.name.toLowerCase().includes(q) && !t.description.toLowerCase().includes(q)) return false;
                          return true;
                        })
                        .sort((a, b) => {
                          if (invSort === 'default') return 0;
                          const ta = ITEM_TEMPLATES[a.templateId];
                          const tb = ITEM_TEMPLATES[b.templateId];
                          if (!ta || !tb) return 0;
                          if (invSort === 'level_asc') return (ta.minLevel || 0) - (tb.minLevel || 0);
                          if (invSort === 'level_desc') return (tb.minLevel || 0) - (ta.minLevel || 0);
                          if (invSort === 'price_desc') return tb.baseValue - ta.baseValue;
                          if (invSort === 'price_asc') return ta.baseValue - tb.baseValue;
                          if (invSort === 'rarity_desc') return (RARITY_SORT_RANK[b.rarity] || 0) - (RARITY_SORT_RANK[a.rarity] || 0);
                          return 0;
                        });
                      if (filteredInv.length === 0) {
                        return (
                          <div className="text-xs text-[#8a7962] py-8 text-center">
                            {player.inventory.length === 0
                              ? 'Your backpack is empty.'
                              : 'No items match your active filters.'}
                          </div>
                        );
                      }
                      return filteredInv.map((inst) => {
                        const tpl = ITEM_TEMPLATES[inst.templateId];
                        if (!tpl) return null;
                        const rar = RARITY_CONFIG[inst.rarity];
                        const isEquip = ['weapon', 'subWeapon', 'helm', 'armor', 'boots', 'accessory', 'bag'].includes(tpl.category);
                        const effStats = isEquip ? getEffectiveItemStats(inst) : null;
                        const isUsable = ['potion', 'food', 'drink', 'utility'].includes(tpl.category) && tpl.utilityAction !== 'lockpick';
                      const reqCheck = isEquip ? checkGearRequirements(player, tpl) : null;
                      const affinity = tpl.weaponType ? getWeaponAffinity(player.activeJob, tpl.weaponType) : null;
                      const armorAff = !tpl.weaponType && tpl.category !== 'bag' && (tpl.armorClass || tpl.recommendedJobs) ? getArmorAffinity(player.activeJob, tpl.armorClass, tpl.recommendedJobs) : null;
                      return (
                        <div
                          key={inst.uid}
                          className="flex items-center justify-between gap-3 p-2.5 bg-[#1b1510] border border-[#31261b] rounded"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <img
                              src={getSpriteDataUrl(tpl.spriteKey)}
                              alt={inst.name}
                              className="w-8 h-8 pixelated bg-[#120e0b] p-1 rounded border border-[#2c2218] shrink-0"
                            />
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span className="text-xs font-bold truncate" style={{ color: rar.color }}>
                                  {inst.name}
                                </span>
                                {(inst.enchantLevel || 0) > 0 && (
                                  <span className="text-[10px] font-mono-num font-bold text-cyan-300">
                                    +{inst.enchantLevel}
                                  </span>
                                )}
                                {tpl.category === 'weapon' && tpl.weaponType && (
                                  <span
                                    className={`text-[9px] font-mono-num font-bold px-1 py-0.5 rounded border ${
                                      getWeaponHandedness(tpl.weaponType, tpl.handed) === '2H'
                                        ? 'bg-amber-950/60 border-amber-700/60 text-amber-300'
                                        : 'bg-sky-950/60 border-sky-700/60 text-sky-300'
                                    }`}
                                  >
                                    {getWeaponHandedness(tpl.weaponType, tpl.handed)}
                                  </span>
                                )}
                                {tpl.bagSlots && (
                                  <span className="text-[10px] font-mono-num font-bold text-emerald-300">
                                    · {tpl.bagSlots} Slots
                                  </span>
                                )}
                                {tpl.stackable && (
                                  <span
                                    className={`text-[10px] font-mono-num ${
                                      inst.quantity >= 30 ? 'text-amber-300 font-bold' : 'text-[#f3e6cf]'
                                    }`}
                                  >
                                    {inst.quantity}/30
                                  </span>
                                )}
                                {!tpl.stackable && inst.quantity > 1 && (
                                  <span className="text-[11px] font-mono-num text-[#f3e6cf]">x{inst.quantity}</span>
                                )}
                                {isEquip && reqCheck && (
                                  <span className="text-[10px] font-mono-num font-semibold flex items-center gap-1">
                                    <span className={reqCheck.baseLvOk ? 'text-[#b6a282]' : 'text-rose-400'}>
                                      · Base Lv.{reqCheck.reqBaseLv}
                                    </span>
                                    {reqCheck.reqSkillLv > 1 && (
                                      <span className={reqCheck.skillLvOk ? 'text-[#b6a282]' : 'text-rose-400'}>
                                        · {reqCheck.skillLabel === 'JLv' ? `JLv.${reqCheck.reqSkillLv}` : `${reqCheck.skillLabel}${reqCheck.reqSkillLv}`}
                                      </span>
                                    )}
                                  </span>
                                )}
                                {isEquip && inst.gearGrade && (
                                  <span className="text-[10px] font-mono-num text-[#9f8d72]">· G{inst.gearGrade}</span>
                                )}
                                {isEquip && typeof inst.gachaRollPct === 'number' && inst.gachaRollPct > 0 && (
                                  <span
                                    className={`text-[10px] font-mono-num font-bold ${
                                      inst.gachaRollPct >= 7
                                        ? 'text-amber-300'
                                        : 'text-emerald-300'
                                    }`}
                                  >
                                    · +{inst.gachaRollPct}%
                                  </span>
                                )}
                              </div>
                              {isEquip && effStats ? (
                                <div className="text-[10px] font-mono-num text-[#d1c0a3] flex flex-wrap gap-x-2">
                                  {effStats.atk > 0 ? <span>ATK+{effStats.atk}</span> : null}
                                  {effStats.mag > 0 ? <span>MAG+{effStats.mag}</span> : null}
                                  {effStats.def > 0 ? <span>DEF+{effStats.def}</span> : null}
                                  {effStats.crit > 0 ? <span className="text-rose-300">CRIT+{effStats.crit}%</span> : null}
                                  {effStats.critDmg > 0 ? <span className="text-orange-300">CDMG+{effStats.critDmg}%</span> : null}
                                  {effStats.maxHp > 0 ? <span>HP+{effStats.maxHp}</span> : null}
                                  {effStats.maxMp > 0 ? <span>MP+{effStats.maxMp}</span> : null}
                                  {tpl.guardRate ? <span className="text-sky-300">BLK {tpl.guardRate}%</span> : null}
                                  {tpl.followUpChance ? <span className="text-amber-300">F-UP {tpl.followUpChance}%</span> : null}
                                </div>
                              ) : (
                                <div className="text-[11px] text-[#9e8c72] truncate">{tpl.description}</div>
                              )}
                              {affinity && tpl.weaponType && (() => {
                                const wp = getWeaponCombatProfile(tpl.weaponType);
                                return (
                                  <div className="flex flex-wrap items-center gap-x-2 text-[10px]">
                                    <span
                                      className={`font-medium ${
                                        affinity.status === 'optimal'
                                          ? 'text-emerald-400'
                                          : affinity.status === 'penalty'
                                            ? 'text-rose-400'
                                            : 'text-[#bfb097]'
                                      }`}
                                    >
                                      {WEAPON_TYPE_LABELS[tpl.weaponType]} · {affinity.label}
                                    </span>
                                    <span className="font-mono-num text-[#a8977e]">
                                      {wp.isRanged ? `Rng ${wp.reach.toFixed(1)}` : `Rch ${wp.reach.toFixed(1)} · ${wp.arcDeg}°`} · {wp.baseCooldownSec.toFixed(2)}s
                                      {wp.speedModifier !== 0 ? ` · ${wp.speedModifier > 0 ? `+${wp.speedModifier}` : wp.speedModifier} SPD` : ''}
                                    </span>
                                  </div>
                                );
                              })()}
                              {armorAff && tpl.armorClass && (
                                <div className="text-[10px] space-y-0.5">
                                  <div className={`font-medium ${armorAff.canEquip ? 'text-sky-300' : 'text-rose-400'}`}>
                                    {ARMOR_CLASS_LABELS[tpl.armorClass]} · {armorAff.classTrait}
                                    {!armorAff.canEquip ? ` · Locked (${armorAff.suitedLabel})` : ''}
                                  </div>
                                  <div className="text-[#9e8c72]">{armorAff.classDescription}</div>
                                </div>
                              )}
                            </div>
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0">
                            {isEquip && reqCheck && (
                              <button
                                disabled={!reqCheck.ok}
                                title={reqCheck.reason || 'Equip item'}
                                onClick={() => {
                                  const res = equipItem(player, world, inst.uid);
                                  setEquipNotice(res.msg);
                                  onMutate();
                                }}
                                className={`px-2.5 py-1 text-xs font-semibold rounded whitespace-nowrap ${
                                  reqCheck.ok
                                    ? 'bg-[#c88d32] hover:bg-[#dba142] text-[#140f0a] cursor-pointer'
                                    : 'bg-[#251d15] text-rose-400/90 border border-rose-900/50 cursor-not-allowed'
                                }`}
                              >
                                {reqCheck.ok ? 'Equip' : `Need ${reqCheck.missingLabel}`}
                              </button>
                            )}
                            {isUsable && (
                              <div className="flex items-center gap-1">
                                <button
                                  onClick={() => onUseInventoryItem(inst.templateId)}
                                  className="px-2 py-1 text-xs font-semibold bg-emerald-700 hover:bg-emerald-600 text-white rounded cursor-pointer"
                                >
                                  {tpl.throwable ? 'Throw' : 'Use'}
                                </button>
                                {tpl.throwable && (() => {
                                  const inSkillBar = (player.equippedSkillIds || []).includes(
                                    `${THROWABLE_SLOT_PREFIX}${inst.templateId}`
                                  );
                                  return (
                                    <button
                                      onClick={() => {
                                        const res = toggleEquipThrowableToSkillSlot(player, inst.templateId);
                                        setEquipNotice(res.msg);
                                        onMutate();
                                      }}
                                      title="Equip this throwable potion directly into Skill Bar Slots 1–6"
                                      className={`px-2 py-1 text-[11px] font-semibold rounded border cursor-pointer whitespace-nowrap ${
                                        inSkillBar
                                          ? 'bg-amber-600 border-amber-400 text-[#140f0a] hover:bg-amber-500'
                                          : 'bg-[#1c1610] border-emerald-700/70 text-emerald-300 hover:border-emerald-400'
                                      }`}
                                    >
                                      {inSkillBar ? 'In Skill Bar ✓' : 'Skill Slot'}
                                    </button>
                                  );
                                })()}
                                <div className="flex items-center gap-0.5 bg-[#15110d] border border-[#34281c] rounded p-0.5" title="Choose sidebar quick-slot">
                                  {quickSlotLabels.map((lbl, sIdx) => {
                                    const isAssignedHere = player.quickSlots[sIdx] === inst.templateId;
                                    return (
                                      <button
                                        key={sIdx}
                                        onClick={() => assignQuickSlot(inst.templateId, sIdx)}
                                        title={
                                          isAssignedHere
                                            ? `Remove from Sidebar Slot [${lbl}]`
                                            : `Place in Sidebar Slot [${lbl}]`
                                        }
                                        className={`min-w-[20px] px-1 py-0.5 text-[10px] font-mono-num font-bold rounded transition-colors cursor-pointer ${
                                          isAssignedHere
                                            ? 'bg-amber-600 text-[#140f0a] hover:bg-amber-500'
                                            : 'bg-[#241c14] hover:bg-[#382b1e] text-[#bfb097]'
                                        }`}
                                      >
                                        {lbl}
                                      </button>
                                    );
                                  })}
                                </div>
                              </div>
                            )}
                            <button
                              title="Drop onto the ground nearby (can be picked back up)"
                              onClick={() => {
                                const res = dropItemFromInventory(player, world, inst.uid);
                                setEquipNotice(res.msg);
                                onMutate();
                              }}
                              className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold bg-[#241c14] hover:bg-[#36291c] text-[#d6c6ac] border border-[#4a3927] rounded cursor-pointer"
                            >
                              <ArrowDownToLine className="w-3 h-3 text-amber-300" />
                              Drop
                            </button>
                            <button
                              title="Permanently trash & destroy this item"
                              onClick={() => {
                                audio.uiClick();
                                setTrashConfirmItem(inst);
                              }}
                              className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold bg-rose-950/60 hover:bg-rose-900/80 text-rose-300 border border-rose-800/70 rounded cursor-pointer"
                            >
                              <Trash2 className="w-3 h-3" />
                              Trash
                            </button>
                          </div>
                        </div>
                      );
                    });
                  })()}
                  </div>
                </div>
              </div>

              {/* Dedicated Trash Permanent-Destruction Warning Modal */}
              {trashConfirmItem && (() => {
                const trashTpl = ITEM_TEMPLATES[trashConfirmItem.templateId];
                const trashRarity = RARITY_CONFIG[trashConfirmItem.rarity] || RARITY_CONFIG.common;
                return (
                  <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-xs p-4">
                    <div className="w-full max-w-md bg-[#18120d] border border-rose-700/80 rounded-lg shadow-2xl p-4 space-y-3.5">
                      <div className="flex items-start gap-2.5">
                        <div className="p-2 rounded bg-rose-950/80 border border-rose-800/70 shrink-0">
                          <AlertTriangle className="w-5 h-5 text-rose-400" />
                        </div>
                        <div className="min-w-0">
                          <h4 className="text-sm font-bold text-rose-300">Permanently Trash Item?</h4>
                          <p className="text-xs text-[#cbbba0] mt-1 leading-relaxed">
                            Trashing will <span className="text-rose-300 font-semibold">permanently destroy</span> this item and it cannot be recovered. If you might want it back later, choose <span className="text-amber-300 font-semibold">Drop</span> instead so it stays on the ground.
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2.5 p-2.5 rounded bg-[#120e0a] border border-[#3a2c1e]">
                        {trashTpl && (
                          <img
                            src={getSpriteDataUrl(trashTpl.spriteKey)}
                            alt={trashConfirmItem.name}
                            className="w-8 h-8 object-contain shrink-0"
                            style={{ imageRendering: 'pixelated' }}
                          />
                        )}
                        <div className="min-w-0">
                          <div className="text-xs font-bold truncate" style={{ color: trashRarity.color }}>
                            {trashConfirmItem.name}
                            {(trashConfirmItem.enchantLevel || 0) > 0 ? ` +${trashConfirmItem.enchantLevel}` : ''}
                            {trashConfirmItem.quantity > 1 ? ` ×${trashConfirmItem.quantity}` : ''}
                          </div>
                          <div className="text-[11px] text-[#9e8c72]">
                            {trashRarity.label}
                            {trashTpl?.minLevel ? ` · Lv.${trashTpl.minLevel}` : ''}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center justify-end gap-2 pt-1">
                        <button
                          onClick={() => {
                            audio.uiClick();
                            setTrashConfirmItem(null);
                          }}
                          className="px-3 py-1.5 text-xs font-semibold rounded bg-[#261d15] hover:bg-[#35281c] text-[#e6d7bc] border border-[#4a3927] cursor-pointer"
                        >
                          Cancel
                        </button>
                        <button
                          onClick={() => {
                            const res = trashItemFromInventory(player, world, trashConfirmItem.uid);
                            setEquipNotice(res.msg);
                            setTrashConfirmItem(null);
                            onMutate();
                          }}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded bg-rose-700 hover:bg-rose-600 text-white cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          Destroy Permanently
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })()}
            </div>
          )}

          {/* === SKILL TREE (15), SELECTABLE PASSIVES (8) & TIERED JOB GUILD === */}
          {activeModal === 'jobs' && (
            <div className="space-y-4">
              {/* Top Sub-Tab Header + Live SP / Gold Counters */}
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-[#34291d]">
                <div className="flex items-center gap-1.5 flex-wrap">
                  {(
                    [
                      ['skills', `Active Skill Tree (${activeJob.skills.filter((s) => getSkillLevel(player, s.id) > 0).length}/15)`],
                      ['passives', `Passive Skills (${(player.equippedPassiveIds || []).length}/${MAX_EQUIPPED_PASSIVES})`],
                      ['guild', `Job Guild (${(player.unlockedJobs || [player.activeJob]).length}/10)`],
                    ] as const
                  ).map(([tabKey, label]) => (
                    <button
                      key={tabKey}
                      onClick={() => {
                        audio.uiClick();
                        setJobsTab(tabKey);
                        setSkillNotice(null);
                      }}
                      className={`px-3.5 py-1.5 text-xs font-bold rounded border transition-colors cursor-pointer whitespace-nowrap ${
                        jobsTab === tabKey
                          ? 'bg-[#c88d32] border-[#f0c068] text-[#140f0a]'
                          : 'bg-[#1c1610] border-[#3a2c1e] text-[#d6c6ac] hover:bg-[#2a2016]'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                <div className="flex items-center gap-2 text-xs font-mono-num">
                  <span className="px-2.5 py-1 bg-[#221a12] border border-[#6e5230] rounded font-bold text-sky-300">
                    SP: {player.skillPoints || 0}
                  </span>
                  <span className="px-2.5 py-1 bg-[#221a12] border border-[#6e5230] rounded font-bold text-amber-300">
                    {player.gold} Gold
                  </span>
                </div>
              </div>

              {skillNotice && (
                <div className="px-3 py-2 bg-[#231b12] border border-[#785a35] rounded text-xs text-amber-200">
                  {skillNotice}
                </div>
              )}

              {/* TAB 1: 15-SKILL BRANCHING TREE & 6-SLOT BATTLE LOADOUT */}
              {jobsTab === 'skills' && (
                <div className="space-y-3.5">
                  {/* Active Battle Loadout Bar (6 Slots) */}
                  <div className="p-3 bg-[#1a140f] border border-[#4a3723] rounded-md space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Swords className="w-4 h-4 text-amber-300" />
                        <span className="text-xs font-bold text-[#f7ebd4]">
                          {activeJob.name} Loadout ({equippedActionSlots.length}/{MAX_EQUIPPED_SKILLS})
                        </span>
                      </div>
                      <span className="text-[11px] font-mono-num text-[#9c8a70]">
                        Job Lv.{player.jobProgress[player.activeJob].level}
                      </span>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-1.5">
                      {Array.from({ length: MAX_EQUIPPED_SKILLS }).map((_, idx) => {
                        const slot = equippedActionSlots[idx];
                        if (slot?.kind === 'throwable') {
                          const qty = countItem(player, slot.templateId);
                          return (
                            <div
                              key={idx}
                              className="rounded border px-2 py-1.5 flex flex-col justify-between min-h-[54px] bg-[#192218] border-emerald-700/70"
                            >
                              <div className="flex items-center justify-between gap-1">
                                <span className="text-[9px] font-mono-num font-bold text-emerald-300">[{idx + 1}]</span>
                                <button
                                  onClick={() => {
                                    const res = toggleEquipThrowableToSkillSlot(player, slot.templateId);
                                    setSkillNotice(res.msg);
                                    onMutate();
                                  }}
                                  title="Remove Throwable Flask from Skill Slot"
                                  className="text-[9px] text-[#9e8c72] hover:text-rose-300 cursor-pointer"
                                >
                                  ×
                                </button>
                              </div>
                              <div className="text-[11px] font-bold text-emerald-200 truncate">
                                {slot.template.name}
                              </div>
                              <div className="text-[9px] font-mono-num text-emerald-300/90">
                                Flask · x{qty}
                              </div>
                            </div>
                          );
                        }
                        const sk = slot?.kind === 'skill' ? slot.skill : undefined;
                        const rank = sk ? getSkillLevel(player, sk.id) : 0;
                        const eff = sk ? getEffectiveSkill(sk, rank, player) : null;
                        return (
                          <div
                            key={idx}
                            className={`rounded border px-2 py-1.5 flex flex-col justify-between min-h-[54px] ${
                              sk
                                ? 'bg-[#221910] border-[#745632]'
                                : 'bg-[#120e0b] border-dashed border-[#34291d]'
                            }`}
                          >
                            {sk && eff ? (
                              <>
                                <div className="flex items-center justify-between gap-1">
                                  <span className="text-[9px] font-mono-num font-bold text-amber-300">[{idx + 1}]</span>
                                  <button
                                    onClick={() => handleToggleEquipSkill(sk.id)}
                                    title="Remove from Battle Slot"
                                    className="text-[9px] text-[#9e8c72] hover:text-rose-300 cursor-pointer"
                                  >
                                    ×
                                  </button>
                                </div>
                                <div className="text-[11px] font-bold text-[#f7ebd4] truncate">{sk.name}</div>
                                <div className="text-[9px] font-mono-num text-sky-300">
                                  Lv.{rank} · {eff.mpCost} MP
                                </div>
                              </>
                            ) : (
                              <div className="flex-1 flex items-center justify-center text-[10px] text-[#6d5d4b]">
                                Slot {idx + 1}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Branch Filter Controls */}
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <button
                      onClick={() => setBranchFilter('all')}
                      className={`px-2.5 py-1 text-[11px] font-semibold rounded border cursor-pointer ${
                        branchFilter === 'all'
                          ? 'bg-[#2c2116] border-[#d4a24c] text-amber-200'
                          : 'bg-[#17120d] border-[#31261b] text-[#a8957a]'
                      }`}
                    >
                      All Branches (15)
                    </button>
                    {branches.map((b) => (
                      <button
                        key={b}
                        onClick={() => setBranchFilter(b)}
                        className={`px-2.5 py-1 text-[11px] font-semibold rounded border cursor-pointer ${
                          branchFilter === b
                            ? 'bg-[#2c2116] border-[#d4a24c] text-amber-200'
                            : 'bg-[#17120d] border-[#31261b] text-[#a8957a]'
                        }`}
                      >
                        {activeJob.branchNames[b]} (5)
                      </button>
                    ))}
                  </div>

                  {/* 3-Branch × 5-Tier Skill Tree Columns */}
                  <div className={`grid gap-3 ${branchFilter === 'all' ? 'grid-cols-1 md:grid-cols-3' : 'grid-cols-1 max-w-xl mx-auto'}`}>
                    {(branchFilter === 'all' ? branches : [branchFilter]).map((branch) => {
                      const branchSkills = activeJob.skills
                        .filter((s) => s.treeBranch === branch)
                        .sort((a, b) => a.treeTier - b.treeTier);
                      const branchHeaderColor =
                        branch === 'offense'
                          ? 'text-rose-300 border-rose-900/50 bg-rose-950/25'
                          : branch === 'tactical'
                            ? 'text-sky-300 border-sky-900/50 bg-sky-950/25'
                            : 'text-amber-300 border-amber-900/50 bg-amber-950/25';

                      return (
                        <div key={branch} className="space-y-2">
                          <div className={`px-2.5 py-1.5 rounded border text-xs font-bold flex items-center justify-between ${branchHeaderColor}`}>
                            <span>{activeJob.branchNames[branch]}</span>
                            <span className="text-[10px] font-mono-num opacity-80">Tier 1 → 5</span>
                          </div>
                          <div className="space-y-1.5">
                            {branchSkills.map((sk, idx) => (
                              <React.Fragment key={sk.id}>
                                {renderSkillNode(sk)}
                                {idx < branchSkills.length - 1 && (
                                  <div className="flex justify-center" aria-hidden="true">
                                    <div className="w-0.5 h-2.5 bg-[#5a4326]" />
                                  </div>
                                )}
                              </React.Fragment>
                            ))}
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Unlocked Tier 2 & Secret Tier 3 Advancement Skills */}
                  {(() => {
                    const allSkills = getAllActiveJobSkills(player);
                    const baseIds = new Set(activeJob.skills.map((s) => s.id));
                    const advSkills = allSkills.filter((s) => !baseIds.has(s.id));
                    if (advSkills.length === 0) return null;
                    return (
                      <div className="pt-3 border-t border-[#3b2d1f] space-y-2">
                        <div className="text-xs font-bold uppercase tracking-wider text-cyan-300 flex items-center gap-1.5">
                          <Sparkles className="w-3.5 h-3.5" />
                          Awakened Advancement Skills ({advSkills.length})
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                          {advSkills.map((sk) => (
                            <React.Fragment key={sk.id}>{renderSkillNode(sk)}</React.Fragment>
                          ))}
                        </div>
                      </div>
                    );
                  })()}
                </div>
              )}

              {/* TAB 2: 8 SELECTABLE JOB PASSIVES (4 SLOTS) + CROSS-CLASS SIGNATURE PASSIVES */}
              {jobsTab === 'passives' && (
                <div className="space-y-4">
                  {/* Active Selectable Passive Summary */}
                  <div className="p-3 bg-[#1a140f] border border-[#4a3723] rounded-md space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-bold text-[#f7ebd4] flex items-center gap-1.5">
                        <Shield className="w-4 h-4 text-emerald-400" />
                        Equipped Passives ({(player.equippedPassiveIds || []).length}/{MAX_EQUIPPED_PASSIVES})
                      </span>
                    </div>
                    {activePassiveSummaryChips.length > 0 ? (
                      <div className="flex flex-wrap gap-1.5">
                        {activePassiveSummaryChips.map((chip, i) => (
                          <span
                            key={i}
                            className="px-2 py-0.5 text-[11px] font-mono-num font-bold rounded bg-emerald-950/60 border border-emerald-700/50 text-emerald-200"
                          >
                            {chip}
                          </span>
                        ))}
                      </div>
                    ) : (
                      <div className="text-[11px] text-[#8a7962]">No passives equipped.</div>
                    )}
                  </div>

                  {/* Active Job's 8 Selectable Passives */}
                  <div>
                    <div className="text-xs font-semibold text-[#c8b392] mb-2">
                      {activeJob.name} Selectable Passives (8 Available · Job Lv.{player.jobProgress[player.activeJob].level})
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {activeJob.selectablePassives.map((p) => {
                        const curLv = getPassiveLevel(player, p.id);
                        const unlocked = curLv > 0;
                        const maxLv = p.maxLevel || 10;
                        const isMax = curLv >= maxLv;
                        const equipped = (player.equippedPassiveIds || []).includes(p.id);
                        const unlockCheck = canUnlockSelectablePassive(player, p);
                        const upgradeCheck = canUpgradeSelectablePassive(player, p);
                        const scaledEffects = getScaledPassiveEffects(p, Math.max(1, curLv));
                        const chips = getPassiveSummaryChips(scaledEffects);
                        const nextChips = unlocked && !isMax ? getPassiveSummaryChips(getScaledPassiveEffects(p, curLv + 1)) : [];
                        const catBadge =
                          p.category === 'offense'
                            ? 'text-rose-300 bg-rose-950/50 border-rose-800/50'
                            : p.category === 'defense'
                              ? 'text-sky-300 bg-sky-950/50 border-sky-800/50'
                              : p.category === 'arcane'
                                ? 'text-purple-300 bg-purple-950/50 border-purple-800/50'
                                : 'text-amber-300 bg-amber-950/50 border-amber-800/50';
                        return (
                          <div
                            key={p.id}
                            className={`p-3 rounded-md border flex flex-col justify-between gap-2 ${
                              equipped
                                ? 'bg-[#201910] border-emerald-500/70'
                                : unlocked
                                  ? 'bg-[#1a140f] border-[#523f2a]'
                                  : 'bg-[#120e0b] border-[#2b2218]'
                            }`}
                          >
                            <div>
                              <div className="flex items-center justify-between gap-2">
                                <div className="font-bold text-xs text-[#f7ebd4]">{p.name}</div>
                                <div className="flex items-center gap-1.5 shrink-0">
                                  <span className={`text-[9px] uppercase font-bold px-1.5 py-0.5 rounded border ${catBadge}`}>
                                    {p.category}
                                  </span>
                                  <span
                                    className={`text-[10px] font-mono-num font-bold px-1.5 py-0.5 rounded border ${
                                      isMax
                                        ? 'bg-amber-900/50 text-amber-300 border-amber-600/60'
                                        : unlocked
                                          ? 'bg-[#2a2016] text-amber-200 border-[#5a4429]'
                                          : 'bg-[#1d1712] text-[#9f8a6e] border-[#32271b]'
                                    }`}
                                  >
                                    {unlocked ? `Lv.${curLv}/${maxLv}` : `JLv.${p.unlockJobLevel}`}
                                  </span>
                                </div>
                              </div>
                              {chips.length > 0 ? (
                                <div className="flex flex-wrap gap-1 mt-1.5">
                                  {chips.map((c, idx) => (
                                    <span
                                      key={idx}
                                      className="px-1.5 py-0.5 text-[10px] font-mono-num font-semibold rounded bg-[#251d14] text-amber-200 border border-[#4a3723]"
                                    >
                                      {c}
                                    </span>
                                  ))}
                                </div>
                              ) : (
                                <p className="text-[11px] text-[#b4a288] mt-1 leading-snug">
                                  {p.description}
                                </p>
                              )}
                              {nextChips.length > 0 && (
                                <div className="mt-1 text-[10px] font-mono-num text-sky-300">
                                  Lv.{curLv + 1}: {nextChips.join(' · ')}
                                </div>
                              )}
                            </div>

                            <div className="pt-1.5 border-t border-[#292017] flex items-center justify-between gap-1.5 flex-wrap">
                              {unlocked ? (
                                <>
                                  <button
                                    onClick={() => {
                                      const res = toggleEquipSelectablePassive(player, p.id);
                                      setSkillNotice(res.msg);
                                      onMutate();
                                    }}
                                    className={`px-2.5 py-1 rounded text-xs font-bold cursor-pointer ${
                                      equipped
                                        ? 'bg-emerald-700 hover:bg-emerald-600 text-white'
                                        : 'bg-[#2a2118] hover:bg-[#3a2d20] text-[#f4e6cc] border border-[#5a4429]'
                                    }`}
                                  >
                                    {equipped ? 'Equipped ✓' : 'Equip'}
                                  </button>
                                  {isMax ? (
                                    <span className="text-[11px] font-bold text-amber-300 flex items-center gap-1">
                                      <Sparkles className="w-3 h-3" /> MAX Lv.{maxLv}
                                    </span>
                                  ) : upgradeCheck.ok ? (
                                    <button
                                      onClick={() => {
                                        const res = upgradeSelectablePassive(player, world, p);
                                        setSkillNotice(res.msg);
                                        onMutate();
                                      }}
                                      className="px-2.5 py-1 rounded text-xs font-bold bg-sky-700 hover:bg-sky-600 text-white cursor-pointer flex items-center gap-1"
                                    >
                                      <ArrowUpCircle className="w-3.5 h-3.5" /> Lv.{curLv + 1} (1 SP)
                                    </button>
                                  ) : (
                                    <span className="text-[10px] text-[#8a7962] flex items-center gap-1">
                                      <Lock className="w-3 h-3" /> {upgradeCheck.reason}
                                    </span>
                                  )}
                                </>
                              ) : unlockCheck.ok ? (
                                <button
                                  onClick={() => {
                                    const res = unlockSelectablePassive(player, world, p);
                                    setSkillNotice(res.msg);
                                    onMutate();
                                  }}
                                  className="ml-auto px-3 py-1 rounded text-xs font-bold bg-[#c88d32] hover:bg-[#dba142] text-[#140f0a] cursor-pointer"
                                >
                                  Unlock Lv.1 ({p.spCost} SP)
                                </button>
                              ) : (
                                <span className="ml-auto text-[11px] text-[#8a7962] flex items-center gap-1">
                                  <Lock className="w-3 h-3" /> {unlockCheck.reason}
                                </span>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Cross-Class Signature Passive Slots (Max 3 · Strict 50% Cross-Job Nerf) */}
                  <div className="pt-3 border-t border-[#32261b]">
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                      <span className="text-xs font-semibold text-[#c8b392]">
                        Inherited Signature Passives ({player.equippedPassives.length}/3)
                      </span>
                      <span className="text-[11px] font-mono-num text-amber-300/90">
                        Selectable passives are Job-locked · Inherited cross-job passives grant 50% effect
                      </span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {JOB_LIST.map((j) => {
                        const unlocked = player.jobProgress[j.id].level >= 5;
                        const equipped = player.equippedPassives.includes(j.id);
                        const isNativeActive = player.activeJob === j.id && unlocked;
                        const innateEffect = INNATE_PASSIVE_EFFECTS[j.id];
                        const liveDesc = innateEffect
                          ? formatPassiveEffects(innateEffect, isNativeActive ? 1 : 0.5)
                          : j.passive.description;
                        return (
                          <div
                            key={j.id}
                            className="flex items-center justify-between gap-2 p-2.5 bg-[#1b1510] border border-[#32261b] rounded text-xs"
                          >
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span className="font-bold text-[#f4e6cc]">
                                  {j.passive.name}{' '}
                                  <span className="font-normal text-[#9c8a70]">({j.name})</span>
                                </span>
                                {!isNativeActive && (
                                  <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-amber-950/75 border border-amber-700/60 text-amber-300">
                                    [Inherited - 50% Effect]
                                  </span>
                                )}
                              </div>
                              <div className="text-[11px] text-[#a8957a] mt-0.5">{liveDesc}</div>
                            </div>
                            {isNativeActive ? (
                              <span className="text-[11px] font-semibold text-emerald-400 whitespace-nowrap">
                                Active (100%)
                              </span>
                            ) : unlocked ? (
                              <button
                                onClick={() => toggleCrossPassive(j.id)}
                                className={`px-2.5 py-1 rounded text-xs font-semibold cursor-pointer whitespace-nowrap ${
                                  equipped
                                    ? 'bg-amber-600 text-[#140f0a]'
                                    : 'bg-[#2a2118] text-[#e2d3ba] hover:bg-[#3a2d20]'
                                }`}
                              >
                                {equipped ? 'Unequip' : 'Equip (50%)'}
                              </button>
                            ) : (
                              <span className="text-[11px] font-mono-num text-[#7a6955] whitespace-nowrap">
                                Need JLv.5
                              </span>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 3: JOB REGISTRY CODEX (Preview Only — Switching & Trials Exclusively at Commander Eldrin) */}
              {jobsTab === 'guild' && (
                <div className="space-y-4">
                  {/* Guild Master Exclusive Notice Banner */}
                  <div className="px-3.5 py-3 bg-amber-950/35 border border-amber-600/60 rounded-md flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="space-y-0.5">
                      <div className="font-bold text-amber-200 flex items-center gap-1.5">
                        <Lock className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                        Adventurers&apos; Guild Codex · Main Lv.{player.mainLevel || player.baseLevel} (Never Resets)
                      </div>
                      <div className="text-[11px] text-[#d5c3a5]">
                        To <span className="text-amber-200 font-semibold">Switch Jobs</span> or undertake{' '}
                        <span className="text-cyan-300 font-semibold">Tier 2 / Tier 3 Advancement Trials</span> (combat exam, promotion fee &amp; materials), speak directly with{' '}
                        <span className="text-amber-300 font-bold">Commander Eldrin</span> at the Adventurers&apos; Guild in the{' '}
                        <span className="text-amber-200 font-semibold">top-right of Valdris Village</span>.
                      </div>
                    </div>
                    <span className="px-2.5 py-1 rounded text-[11px] font-bold border bg-[#1b140d] border-amber-700/60 text-amber-300 shrink-0">
                      NPC Required · Top-Right Village
                    </span>
                  </div>

                  {/* TIER 2 (Lv. 40) & SECRET TIER 3 (Lv. ???) ADVANCEMENT CODEX PREVIEW */}
                  {(() => {
                    const jp = player.jobData?.[player.activeJob];
                    const t2Options = getTier2BranchesForJob(player.activeJob);
                    const chosenT2 = getAdvancementBranchById(jp?.tier2BranchId);
                    const chosenT3 = getAdvancementBranchById(jp?.tier3BranchId);
                    const t3Options = chosenT2 ? getTier3BranchesForTier2(chosenT2.id) : [];
                    const t2Status = getJobAdvancementStatus(player, 2);
                    const t3Status = getJobAdvancementStatus(player, 3);

                    return (
                      <div className="p-3.5 bg-[#171210] border border-cyan-900/60 rounded-md space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <div className="text-xs font-bold uppercase tracking-wider text-cyan-300 flex items-center gap-1.5">
                              <Sparkles className="w-3.5 h-3.5" />
                              {activeJob.name} Job Advancement Preview · Tier 2 (Lv.{TIER_2_UNLOCK_LEVEL}) &amp; Secret Tier 3 (Lv. ???)
                            </div>
                            <p className="text-[11px] text-[#a7957a] mt-0.5">
                              Advancing requires passing Commander Eldrin&apos;s Trial Exam, paying the Guild Promotion Fee, and supplying job materials. Awakening refunds 100% of Stat &amp; Skill Points.
                            </p>
                          </div>
                          {chosenT3 ? (
                            <span className="px-2.5 py-1 rounded bg-amber-950/70 border border-amber-500/70 text-[11px] font-bold text-amber-200">
                              Ascended: {chosenT3.name}
                            </span>
                          ) : chosenT2 ? (
                            <span className="px-2.5 py-1 rounded bg-cyan-950/70 border border-cyan-500/70 text-[11px] font-bold text-cyan-200">
                              Tier 2: {chosenT2.name}
                            </span>
                          ) : null}
                        </div>

                        {/* Compact Tier 2 Requirement Overview */}
                        {!chosenT2 && (
                          <div className="px-3 py-2 bg-[#120e0b] border border-[#33271b] rounded flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px]">
                            <span className={t2Status.levelOk ? 'text-emerald-400 font-semibold' : 'text-rose-300'}>
                              {t2Status.levelOk ? '✓' : '•'} Base Lv.{TIER_2_UNLOCK_LEVEL} (Now {player.baseLevel})
                            </span>
                            <span className={t2Status.trialPassed ? 'text-emerald-400 font-semibold' : 'text-amber-300'}>
                              {t2Status.trialPassed ? '✓ Exam Passed' : `• Exam: ${t2Status.spec.trialExaminerName}`}
                            </span>
                            <span className={t2Status.goldOk ? 'text-emerald-400 font-semibold' : 'text-[#cbbba0]'}>
                              {t2Status.goldOk ? '✓' : '•'} Fee: {t2Status.goldCost}G
                            </span>
                            <span className={t2Status.allItemsOk ? 'text-emerald-400 font-semibold' : 'text-[#cbbba0]'}>
                              {t2Status.allItemsOk ? '✓ Materials Ready' : `• Materials: ${t2Status.items.map((it) => `${it.owned}/${it.required} ${it.name}`).join(', ')}`}
                            </span>
                          </div>
                        )}

                        {/* Tier 2 Branches */}
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                          {t2Options.map((br) => {
                            const isPicked = chosenT2?.id === br.id;
                            return (
                              <div
                                key={br.id}
                                className={`p-2.5 rounded border space-y-1.5 ${
                                  isPicked
                                    ? 'bg-cyan-950/35 border-cyan-400/80'
                                    : 'bg-[#120e0b] border-[#33271b]'
                                }`}
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <div>
                                    <div className="text-xs font-bold text-[#f7ebd4]">{br.name}</div>
                                    <div className="text-[10px] text-cyan-300">{br.title}</div>
                                  </div>
                                  <span className="text-[10px] font-mono-num text-amber-300">
                                    Tier 2 · Lv.{TIER_2_UNLOCK_LEVEL}
                                  </span>
                                </div>
                                <p className="text-[11px] text-[#b4a288] leading-snug">{br.description}</p>
                                <div className="text-[10px] text-emerald-300">
                                  Skills: {br.bonusSkills.map((s) => s.name).join(' · ')}
                                </div>
                                <div className="pt-1 flex justify-end">
                                  {isPicked ? (
                                    <span className="text-[10px] font-bold text-cyan-300">Active Tier 2 Discipline ✓</span>
                                  ) : !chosenT2 ? (
                                    <span className="px-2.5 py-1 rounded text-[10px] font-semibold bg-[#1c150f] text-amber-300/90 border border-[#423221]">
                                      Speak with Commander Eldrin (Top-Right Village)
                                    </span>
                                  ) : (
                                    <span className="text-[10px] text-[#7c6a53]">Alternate Path</span>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                        </div>

                        {/* Secret Tier 3 Branches Preview */}
                        <div className="pt-2 border-t border-[#2b2219] space-y-2">
                          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                            <span className="font-bold text-amber-300">
                              Secret Tier 3 Ascension — Unlock Requirement: Lv. ??? (Secret) · Exam + {t3Status.goldCost}G + Relic Materials
                            </span>
                            {!chosenT2 && (
                              <span className="text-[#96836a]">Choose a Tier 2 branch at Commander Eldrin to reveal hidden evolutions</span>
                            )}
                          </div>
                          {chosenT2 && (
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                              {t3Options.map((br) => {
                                const isPicked = chosenT3?.id === br.id;
                                return (
                                  <div
                                    key={br.id}
                                    className={`p-2.5 rounded border space-y-1.5 ${
                                      isPicked
                                        ? 'bg-amber-950/40 border-amber-400/80'
                                        : 'bg-[#120e0b] border-[#3a2c1e]'
                                    }`}
                                  >
                                    <div className="flex items-center justify-between gap-2">
                                      <div>
                                        <div className="text-xs font-bold text-amber-100">{br.name}</div>
                                        <div className="text-[10px] text-amber-300">{br.title}</div>
                                      </div>
                                      <span className="text-[10px] font-mono-num text-purple-300 font-bold">
                                        Lv. ??? (Secret)
                                      </span>
                                    </div>
                                    <p className="text-[11px] text-[#b4a288] leading-snug">{br.description}</p>
                                    <div className="text-[10px] text-amber-200">
                                      Secret Skills: {br.bonusSkills.map((s) => s.name).join(' · ')}
                                    </div>
                                    <div className="pt-1 flex justify-end">
                                      {isPicked ? (
                                        <span className="text-[10px] font-bold text-amber-300">Ascended Tier 3 ✓</span>
                                      ) : !chosenT3 ? (
                                        <span className="px-2.5 py-1 rounded text-[10px] font-semibold bg-[#1c150f] text-amber-300/90 border border-[#423221]">
                                          Speak with Commander Eldrin (Top-Right Village)
                                        </span>
                                      ) : (
                                        <span className="text-[10px] text-[#7c6a53]">Alternate Path</span>
                                      )}
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })()}

                  {/* SIDE-BY-SIDE BEFORE vs AFTER JOB SWITCH STAT COMPARISON (READ-ONLY PREVIEW) */}
                  {previewSwitchJobId && previewSwitchJobId !== player.activeJob && (() => {
                    const prev = previewJobSwitch(player, previewSwitchJobId);
                    const targetJobDef = JOBS[previewSwitchJobId];
                    const rows: [string, number, number][] = [
                      ['Max HP', prev.before.maxHp, prev.after.maxHp],
                      ['Max MP', prev.before.maxMp, prev.after.maxMp],
                      ['ATK', prev.before.atk, prev.after.atk],
                      ['MAG', prev.before.mag, prev.after.mag],
                      ['DEF', prev.before.def, prev.after.def],
                      ['SPD', prev.before.speed, prev.after.speed],
                      ['CRIT %', prev.before.critChance, prev.after.critChance],
                      ['DODGE %', prev.before.dodgeChance, prev.after.dodgeChance],
                      ['Max Hunger', prev.before.maxHunger, prev.after.maxHunger],
                      ['Max Thirst', prev.before.maxThirst, prev.after.maxThirst],
                    ];
                    return (
                      <div className="p-3.5 bg-[#1b150e] border-2 border-amber-500/75 rounded-md space-y-2.5">
                        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#3a2d1f] pb-2">
                          <div>
                            <div className="text-xs font-bold text-amber-200">
                              Job Switch Preview: {activeJob.name} → {targetJobDef.name}
                            </div>
                            <div className="text-[11px] text-[#b4a288] font-mono-num">
                              Main Lv.{prev.mainLevel} (kept) · {targetJobDef.name} Saved Base Lv.{prev.targetBaseLevel} · JLv.{prev.targetJobLevel}
                              {prev.isNewProfile ? ' · New Job Bonus: +5 Stat Pts & +2 SP!' : ''}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => setPreviewSwitchJobId(null)}
                            className="text-xs text-[#9c8a70] hover:text-white cursor-pointer"
                          >
                            Close Preview ×
                          </button>
                        </div>

                        <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5 text-[11px] font-mono-num">
                          {rows.map(([label, b, a]) => {
                            const diff = a - b;
                            return (
                              <div key={label} className="bg-[#120e0a] border border-[#2f2419] rounded px-2 py-1.5">
                                <div className="text-[10px] text-[#9b896f]">{label}</div>
                                <div className="font-bold text-[#f3e5c9]">
                                  {b} →{' '}
                                  <span
                                    className={
                                      diff > 0
                                        ? 'text-emerald-400'
                                        : diff < 0
                                          ? 'text-rose-400'
                                          : 'text-[#e2d3ba]'
                                    }
                                  >
                                    {a}
                                  </span>
                                </div>
                              </div>
                            );
                          })}
                        </div>

                        <div className="flex items-center justify-end gap-2">
                          <span className="px-3 py-1.5 rounded text-[11px] font-semibold bg-[#221a12] text-amber-300 border border-[#4a3723]">
                            Visit Commander Eldrin (Top-Right of Valdris Village) to Switch
                          </span>
                        </div>
                      </div>
                    );
                  })()}

                  {([1, 2, 3] as const).map((tier) => {
                    const tierJobs = JOB_LIST.filter((j) => j.tier === tier);
                    const tierTitle =
                      tier === 1
                        ? 'Tier 1 · Starter Classes (Main Lv.1+)'
                        : tier === 2
                          ? 'Tier 2 · Advanced Classes (Main Lv.4–5 & Prerequisite Job Lv)'
                          : 'Tier 3 · Master Classes (Main Lv.8+ & Dual Mastery Prerequisites)';
                    const tierAccent =
                      tier === 1 ? 'text-emerald-300' : tier === 2 ? 'text-sky-300' : 'text-amber-300';

                    return (
                      <div key={tier} className="space-y-2">
                        <div className={`text-xs font-bold uppercase tracking-wider ${tierAccent}`}>
                          {tierTitle}
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                          {tierJobs.map((j) => {
                            const isCurrent = j.id === player.activeJob;
                            const check = canUnlockOrSwitchJob(player, j.id, false);
                            const lv = player.jobProgress[j.id]?.level || 1;
                            const savedBaseLv = player.jobData?.[j.id]?.initialized
                              ? player.jobData[j.id].baseLevel
                              : 1;
                            const mainLv = player.mainLevel || player.baseLevel;
                            const baseLvOk = mainLv >= j.minBaseLevel;

                            return (
                              <div
                                key={j.id}
                                className={`p-3 rounded-md border flex flex-col justify-between gap-2.5 ${
                                  isCurrent
                                    ? 'bg-[#281f15] border-[#d4a24c]'
                                    : check.isUnlocked
                                      ? 'bg-[#1a140f] border-[#4e3b25]'
                                      : 'bg-[#130f0c] border-[#2e2318]'
                                }`}
                              >
                                <div className="flex items-start gap-3">
                                  <img
                                    src={getSpriteDataUrl(getPlayerHeroSpriteKey({ activeJob: j.id, jobData: player.jobData }))}
                                    alt={j.name}
                                    className="w-12 h-14 pixelated bg-[#110d0a] p-1 rounded border border-[#3a2d1f] shrink-0"
                                  />
                                  <div className="min-w-0 flex-1">
                                    <div className="flex items-center justify-between gap-2">
                                      <div className="font-bold text-sm text-[#f7ebd4] truncate">{j.name}</div>
                                      <span className="text-[10px] font-mono-num font-bold text-amber-300 shrink-0">
                                        Base Lv.{isCurrent ? player.baseLevel : savedBaseLv} · JLv.{lv}
                                      </span>
                                    </div>
                                    <div className="text-[11px] text-[#d4a24c]">
                                      {j.role} · Base SPD {j.baseSpeed}
                                    </div>
                                    <p className="text-[11px] text-[#a8957a] mt-0.5 leading-snug">{j.description}</p>
                                  </div>
                                </div>

                                {/* Requirements Checklist */}
                                {!check.isUnlocked && (
                                  <div className="bg-[#110d0a] border border-[#2b2117] rounded px-2.5 py-1.5 space-y-1 text-[11px]">
                                    <div className="flex items-center justify-between">
                                      <span className="text-[#9e8c72]">Main Level:</span>
                                      <span className={`font-mono-num font-bold flex items-center gap-1 ${baseLvOk ? 'text-emerald-400' : 'text-rose-400'}`}>
                                        {baseLvOk ? <Check className="w-3 h-3" /> : <Lock className="w-3 h-3" />}
                                        Main Lv.{j.minBaseLevel}+ (You: Lv.{mainLv})
                                      </span>
                                    </div>
                                    {j.requiredJobs && j.requiredJobs.map((req) => {
                                      const curReqLv = player.jobProgress[req.jobId]?.level || 1;
                                      const reqOk = curReqLv >= req.minLevel;
                                      return (
                                        <div key={req.jobId} className="flex items-center justify-between">
                                          <span className="text-[#9e8c72]">Requires {JOBS[req.jobId].name}:</span>
                                          <span className={`font-mono-num font-bold flex items-center gap-1 ${reqOk ? 'text-emerald-400' : 'text-rose-400'}`}>
                                            {reqOk ? <Check className="w-3 h-3" /> : <Lock className="w-3 h-3" />}
                                            JLv.{req.minLevel}+ (Now: JLv.{curReqLv})
                                          </span>
                                        </div>
                                      );
                                    })}
                                    <div className="flex items-center justify-between">
                                      <span className="text-[#9e8c72]">Guild Registration Fee:</span>
                                      <span className={`font-mono-num font-bold ${player.gold >= check.cost ? 'text-amber-300' : 'text-rose-400'}`}>
                                        {check.cost} Gold
                                      </span>
                                    </div>
                                  </div>
                                )}

                                <div className="flex items-center justify-between gap-2 flex-wrap">
                                  <div className="text-[10px] text-[#9c8a70]">
                                    Best: <span className="text-amber-200 font-semibold">{j.recommendedStats.map((s) => s.toUpperCase()).join(' · ')}</span>
                                  </div>
                                  {isCurrent ? (
                                    <span className="px-3 py-1 rounded text-xs font-bold bg-amber-900/50 border border-amber-600/60 text-amber-200">
                                      Active Class
                                    </span>
                                  ) : (
                                    <div className="flex items-center gap-1.5">
                                      <button
                                        type="button"
                                        onClick={() => {
                                          audio.uiClick();
                                          setPreviewSwitchJobId(j.id);
                                        }}
                                        className="px-2.5 py-1.5 rounded text-[11px] font-semibold bg-[#241c14] hover:bg-[#32271b] border border-[#4f3d28] text-sky-200 cursor-pointer"
                                      >
                                        Compare
                                      </button>
                                      <span className="px-2.5 py-1.5 rounded text-[10px] font-semibold bg-[#1c150f] text-[#a7957a] border border-[#3a2c1e]">
                                        At Guild Master ({check.cost}G)
                                      </span>
                                    </div>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* === CRAFTING: REFINING, SMITHING (RANDOM RARITY), ALCHEMY & COOKING === */}
          {activeModal === 'crafting' && (
            <div className="space-y-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#34291d] pb-2.5">
                <div className="flex flex-wrap items-center gap-1.5">
                  {(
                    [
                      ['refining', 'Refine Materials'],
                      ['smithing', `Smithing (Lv.${player.lifeSkills.smithing.level})`],
                      ['alchemy', `Alchemy (Lv.${player.lifeSkills.alchemy.level})`],
                      ['cooking', `Cooking (Lv.${player.lifeSkills.cooking.level})`],
                    ] as const
                  ).map(([tab, label]) => (
                    <button
                      key={tab}
                      onClick={() => {
                        audio.uiClick();
                        setCraftTab(tab);
                        setCraftNotice(null);
                        setLastCraftedItem(null);
                      }}
                      className={`px-3 py-1.5 text-xs font-bold rounded border cursor-pointer transition-colors ${
                        craftTab === tab
                          ? 'bg-[#c88d32] border-[#f0c068] text-[#140f0a]'
                          : 'bg-[#1d1711] border-[#34291d] text-[#cbbba0] hover:bg-[#2b2219]'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                {craftTab === 'smithing' ? (
                  <span className="text-[11px] font-mono-num text-amber-300">
                    Base Lv.{player.baseLevel} · Smithing Lv.{player.lifeSkills.smithing.level} · LUK {player.stats.luk}
                  </span>
                ) : (
                  <span className="text-[11px] font-mono-num text-[#cbbba0]">
                    Base Lv.{player.baseLevel} · {craftTab === 'alchemy' ? `Alchemy Lv.${player.lifeSkills.alchemy.level}` : craftTab === 'cooking' ? `Cooking Lv.${player.lifeSkills.cooking.level}` : `Smithing Lv.${player.lifeSkills.smithing.level} / Alchemy Lv.${player.lifeSkills.alchemy.level}`}
                  </span>
                )}
              </div>

              {/* Crafting Filter Bar */}
              <div className="p-2.5 bg-[#16110d] border border-[#2f2419] rounded space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="text"
                    value={craftSearch}
                    onChange={(e) => setCraftSearch(e.target.value)}
                    placeholder={
                      craftTab === 'smithing'
                        ? 'Search weapon, armor, sub-weapon...'
                        : 'Search recipe or ingredient...'
                    }
                    className="flex-1 min-w-[160px] px-2.5 py-1 text-xs bg-[#100c09] border border-[#3a2d1f] rounded text-[#f4e6cc] placeholder-[#6d5d4b] focus:outline-none focus:border-amber-500/70"
                  />
                  {craftTab === 'smithing' && (
                    <>
                      <select
                        value={craftGearCategory}
                        onChange={(e) =>
                          setCraftGearCategory(
                            e.target.value as
                              | 'all'
                              | 'weapon'
                              | 'subWeapon'
                              | 'armor'
                              | 'helm'
                              | 'boots'
                              | 'accessory'
                              | 'utility'
                          )
                        }
                        className="px-2 py-1 text-xs bg-[#100c09] border border-[#3a2d1f] rounded text-[#e8d9be] cursor-pointer"
                      >
                        <option value="all">All Gear</option>
                        <option value="weapon">Weapons</option>
                        <option value="subWeapon">Sub-Weapons</option>
                        <option value="armor">Body Armor</option>
                        <option value="helm">Helms</option>
                        <option value="boots">Boots</option>
                        <option value="accessory">Accessories</option>
                        <option value="utility">Tools</option>
                      </select>
                      <select
                        value={craftLevelFilter}
                        onChange={(e) => setCraftLevelFilter(e.target.value)}
                        className="px-2 py-1 text-xs bg-[#100c09] border border-[#3a2d1f] rounded text-[#e8d9be] cursor-pointer font-mono-num"
                      >
                        <option value="all">All Levels</option>
                        {[1, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50].map((lv) => (
                          <option key={lv} value={String(lv)}>
                            Lv. {lv}
                          </option>
                        ))}
                      </select>
                      <select
                        value={craftJobFilter}
                        onChange={(e) => setCraftJobFilter(e.target.value as 'all' | 'mine' | JobId)}
                        className="px-2 py-1 text-xs bg-[#100c09] border border-[#3a2d1f] rounded text-[#e8d9be] cursor-pointer"
                      >
                        <option value="mine">My Job ({JOBS[player.activeJob].name})</option>
                        <option value="all">All Jobs</option>
                        {JOB_LIST.map((j) => (
                          <option key={j.id} value={j.id}>
                            {j.name}
                          </option>
                        ))}
                      </select>
                    </>
                  )}
                  <label className="flex items-center gap-1.5 text-[11px] text-[#cbbba0] cursor-pointer select-none px-1.5">
                    <input
                      type="checkbox"
                      checked={craftUnlockedOnly}
                      onChange={(e) => setCraftUnlockedOnly(e.target.checked)}
                      className="accent-amber-500 cursor-pointer"
                    />
                    Unlocked Only
                  </label>
                </div>
              </div>

              {craftNotice && (
                <div className="px-3 py-2 bg-[#231b12] border border-[#6b5336] rounded text-xs flex flex-wrap items-center justify-between gap-2">
                  <span className="text-amber-200 font-semibold">{craftNotice}</span>
                  {lastCraftedItem && (
                    <span
                      className="px-2 py-0.5 rounded font-mono-num text-[11px] font-bold border"
                      style={{
                        color: RARITY_CONFIG[lastCraftedItem.rarity].color,
                        borderColor: RARITY_CONFIG[lastCraftedItem.rarity].color,
                        backgroundColor: `${RARITY_CONFIG[lastCraftedItem.rarity].bg}88`,
                      }}
                    >
                      {RARITY_CONFIG[lastCraftedItem.rarity].label}
                      {typeof lastCraftedItem.gachaRollPct === 'number' && lastCraftedItem.gachaRollPct > 0
                        ? ` · +${lastCraftedItem.gachaRollPct}%`
                        : ''}
                      {lastCraftedItem.bonusAtk ? ` · +${lastCraftedItem.bonusAtk} ATK` : ''}
                      {lastCraftedItem.bonusMag ? ` · +${lastCraftedItem.bonusMag} MAG` : ''}
                      {lastCraftedItem.bonusDef ? ` · +${lastCraftedItem.bonusDef} DEF` : ''}
                      {lastCraftedItem.bonusCrit ? ` · +${lastCraftedItem.bonusCrit}% CRIT` : ''}
                      {lastCraftedItem.bonusCritDmg ? ` · +${lastCraftedItem.bonusCritDmg}% CDMG` : ''}
                    </span>
                  )}
                </div>
              )}

              {(() => {
                const q = craftSearch.trim().toLowerCase();
                const targetJobId =
                  craftJobFilter === 'mine' ? player.activeJob : craftJobFilter === 'all' ? null : craftJobFilter;

                const filteredRecipes = CRAFTING_RECIPES.filter((r) => {
                  if (r.station !== craftTab) return false;
                  const outTpl = ITEM_TEMPLATES[r.outputItemId];
                  if (!outTpl) return false;
                  const ls = player.lifeSkills[r.requiredLifeSkill];
                  const minBase = r.minBaseLevel || 1;
                  if (craftUnlockedOnly && (ls.level < r.minSkillLevel || player.baseLevel < minBase)) {
                    return false;
                  }
                  if (craftTab === 'smithing') {
                    if (craftGearCategory !== 'all') {
                      if (craftGearCategory === 'utility') {
                        if (['weapon', 'subWeapon', 'armor', 'helm', 'boots', 'accessory'].includes(outTpl.category)) {
                          return false;
                        }
                      } else if (outTpl.category !== craftGearCategory) {
                        return false;
                      }
                    }
                    if (craftLevelFilter !== 'all') {
                      const wantedLv = Number(craftLevelFilter);
                      if ((r.minBaseLevel || 1) !== wantedLv) return false;
                    }
                    if (targetJobId && ['weapon', 'subWeapon', 'armor', 'helm', 'boots'].includes(outTpl.category)) {
                      if (!isTemplateJobCompatible(targetJobId, outTpl)) return false;
                    }
                  }
                  if (q) {
                    const ingNames = r.ingredients
                      .map((ing) => ITEM_TEMPLATES[ing.itemId]?.name || '')
                      .join(' ')
                      .toLowerCase();
                    if (
                      !r.name.toLowerCase().includes(q) &&
                      !r.description.toLowerCase().includes(q) &&
                      !ingNames.includes(q)
                    ) {
                      return false;
                    }
                  }
                  return true;
                });

                return (
                  <>
                    <div className="flex items-center justify-between text-[11px] text-[#9e8c72] px-0.5">
                      <span>
                        Showing <strong className="text-[#f4e6cc] font-mono-num">{filteredRecipes.length}</strong> recipes
                        {craftTab === 'smithing' && targetJobId ? ` compatible with ${JOBS[targetJobId].name}` : ''}
                      </span>
                      {craftTab === 'smithing' && (craftGearCategory !== 'all' || craftLevelFilter !== 'all' || craftJobFilter !== 'all' || craftSearch || craftUnlockedOnly) && (
                        <button
                          onClick={() => {
                            setCraftSearch('');
                            setCraftGearCategory('all');
                            setCraftLevelFilter('all');
                            setCraftJobFilter('all');
                            setCraftUnlockedOnly(false);
                          }}
                          className="text-amber-400 hover:text-amber-300 underline cursor-pointer"
                        >
                          Show All Recipes
                        </button>
                      )}
                    </div>

                    {filteredRecipes.length === 0 ? (
                      <div className="p-6 text-center text-xs text-[#9e8c72] bg-[#16110d] border border-[#2f2419] rounded">
                        No crafting recipes match the current filter. Try switching Level, Job, or unchecking Unlocked Only.
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 max-h-[54vh] overflow-y-auto pr-1">
                        {filteredRecipes.map((rec: CraftingRecipe) => {
                          const outTpl = ITEM_TEMPLATES[rec.outputItemId];
                          const isEquip = ['weapon', 'subWeapon', 'helm', 'armor', 'boots', 'accessory'].includes(
                            outTpl.category
                          );
                          const ls = player.lifeSkills[rec.requiredLifeSkill];
                          const skillMet = ls.level >= rec.minSkillLevel;
                          const minBaseLv = rec.minBaseLevel || 1;
                          const baseLvMet = player.baseLevel >= minBaseLv;
                          const hasAll = rec.ingredients.every((ing) => countItem(player, ing.itemId) >= ing.qty);
                          const canCraft = skillMet && baseLvMet && hasAll;
                          const smithBonus = rec.station === 'smithing' && hasPassive(player, 'blacksmith') ? 15 : 0;
                          const rates = isEquip
                            ? getCraftRarityRates(player.stats.luk + ls.level * 4 + smithBonus, rec.craftTier || 1)
                            : null;
                          const rarityOrder: Rarity[] = ['common', 'uncommon', 'rare', 'epic', 'legendary'];
                          const jobBadge =
                            outTpl.allowedJobs?.length === 1
                              ? JOBS[outTpl.allowedJobs[0]]?.name
                              : outTpl.recommendedJobs?.length === 1
                                ? JOBS[outTpl.recommendedJobs[0]]?.name
                                : null;

                          return (
                            <div
                              key={rec.id}
                              className={`p-3 bg-[#1b1510] border rounded flex flex-col justify-between gap-2 ${
                                canCraft ? 'border-[#5a452d]' : 'border-[#34291d]'
                              }`}
                            >
                              <div className="flex items-start justify-between gap-2">
                                <div className="flex items-start gap-2.5 min-w-0">
                                  <img
                                    src={getSpriteDataUrl(outTpl.spriteKey)}
                                    alt={rec.name}
                                    className="w-8 h-8 pixelated bg-[#120e0b] p-1 rounded border border-[#2d2319] shrink-0"
                                  />
                                  <div className="min-w-0">
                                    <div className="flex items-center gap-1.5 flex-wrap">
                                      <span className="text-xs font-bold text-[#f4e6cc] truncate">{rec.name}</span>
                                      {jobBadge && (
                                        <span className="text-[9px] font-semibold px-1.5 py-0.2 rounded bg-sky-950/60 border border-sky-700/50 text-sky-300">
                                          {jobBadge}
                                        </span>
                                      )}
                                    </div>
                                    <div className="text-[11px] text-[#9e8c72] leading-snug">{rec.description}</div>
                                  </div>
                                </div>
                                <div className="flex flex-col items-end gap-1 shrink-0">
                                  <span
                                    className={`text-[10px] font-mono-num font-bold px-1.5 py-0.5 rounded border ${
                                      skillMet
                                        ? 'bg-[#241c14] border-[#4f3d28] text-[#d6c5ab]'
                                        : 'bg-rose-950/50 border-rose-800/60 text-rose-300'
                                    }`}
                                  >
                                    {LIFE_SKILL_LABELS[rec.requiredLifeSkill]} Lv.{rec.minSkillLevel}
                                  </span>
                                  {minBaseLv > 1 && (
                                    <span
                                      className={`text-[10px] font-mono-num font-bold px-1.5 py-0.5 rounded border ${
                                        baseLvMet
                                          ? 'bg-emerald-950/40 border-emerald-700/50 text-emerald-300'
                                          : 'bg-rose-950/50 border-rose-800/60 text-rose-300'
                                      }`}
                                    >
                                      Base Lv.{minBaseLv}
                                    </span>
                                  )}
                                </div>
                              </div>

                              {/* Transparent Random Gear Rarity Rates */}
                              {rates && (
                                <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-mono-num bg-[#130f0c] border border-[#2b2117] rounded px-2 py-1">
                                  <span className="text-[#8e7c64]">Rate:</span>
                                  {rarityOrder.map((rk) => (
                                    <span key={rk} style={{ color: RARITY_CONFIG[rk].color }}>
                                      {RARITY_CONFIG[rk].label.slice(0, 1)} {rates[rk]}%
                                    </span>
                                  ))}
                                  <span className="text-amber-300/90 ml-auto">G{getGearGradeFromLevel(outTpl.minLevel || 1)}</span>
                                </div>
                              )}

                              <div className="flex flex-wrap gap-x-3 gap-y-1 text-[11px] pt-1 border-t border-[#2b2117]">
                                {rec.ingredients.map((ing) => {
                                  const owned = countItem(player, ing.itemId);
                                  return (
                                    <span
                                      key={ing.itemId}
                                      className={owned >= ing.qty ? 'text-emerald-300' : 'text-rose-400'}
                                    >
                                      {ITEM_TEMPLATES[ing.itemId]?.name}: {owned}/{ing.qty}
                                    </span>
                                  );
                                })}
                              </div>

                              <button
                                disabled={!canCraft}
                                onClick={() => {
                                  const res = craftRecipe(player, world, rec);
                                  setCraftNotice(res.msg);
                                  setLastCraftedItem(res.createdItem || null);
                                  onMutate();
                                }}
                                className={`w-full py-1.5 text-xs font-bold rounded ${
                                  canCraft
                                    ? 'bg-[#c88d32] hover:bg-[#dba142] text-[#140f0a] cursor-pointer'
                                    : 'bg-[#261e16] text-[#6d5d4b] cursor-not-allowed'
                                }`}
                              >
                                {!baseLvMet
                                  ? `Need Base Lv.${minBaseLv}`
                                  : !skillMet
                                    ? `Need ${LIFE_SKILL_LABELS[rec.requiredLifeSkill]} Lv.${rec.minSkillLevel}`
                                    : !hasAll
                                      ? 'Missing Materials'
                                      : craftTab === 'refining'
                                        ? `Refine ${rec.name}`
                                        : isEquip
                                          ? `Forge ${rec.name}`
                                          : `Craft ${rec.name}`}
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </>
                );
              })()}
            </div>
          )}

          {/* === QUESTS, GUILD BOARD & PARTY === */}
          {activeModal === 'quests' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div className="space-y-3">
                <div className="text-xs font-semibold text-[#c8b392]">Active Quests ({player.quests.length})</div>
                {player.quests.length === 0 && (
                  <div className="text-xs text-[#8a7962] p-4 bg-[#1a140f] border border-[#2d2319] rounded">
                    No active quests yet. Accept bounties from the Guild Board on the right!
                  </div>
                )}
                {player.quests.map((q) => (
                  <div key={q.id} className="p-3 bg-[#1b1510] border border-[#3a2d1f] rounded space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-[#f4e6cc]">{q.title}</span>
                      <span className="font-mono-num text-xs text-amber-300">
                        {q.progress}/{q.required}
                      </span>
                    </div>
                    <p className="text-[11px] text-[#a8957a]">{q.description}</p>
                    <div className="text-[11px] text-[#8f7d64]">
                      Location: {q.regionHint} · Reward: {q.rewardGold}G, {q.rewardExp} EXP
                    </div>
                    {q.completed && !q.claimed && (
                      <button
                        onClick={() => claimQuest(q)}
                        className="mt-1 px-3 py-1 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold rounded cursor-pointer"
                      >
                        Claim Reward
                      </button>
                    )}
                    {q.claimed && <div className="text-[11px] text-emerald-400 font-semibold">Completed &amp; Claimed</div>}
                  </div>
                ))}

                {/* Party Management Section */}
                <div className="pt-3 border-t border-[#2e241a] space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-[#c8b392]">
                      Party &amp; Summons ({1 + player.allies.length}/3 Total)
                    </span>
                    <span className="text-[10px] text-[#9b886e]">
                      Max 2 companions + You
                    </span>
                  </div>
                  {partyNotice && (
                    <div className="px-2.5 py-1.5 bg-[#221a11] border border-[#6b5336] rounded text-[11px] text-amber-200">
                      {partyNotice}
                    </div>
                  )}
                  {player.allies.length === 0 ? (
                    <div className="text-xs text-[#8a7962]">
                      Speak with Adventurer NPCs (Alden, Sera, Mira, Corin, Vex) across the world to recruit up to 2 allies who cast their own Job Skills in battle!
                    </div>
                  ) : (
                    player.allies.map((al) => {
                      const tactic = al.tactic || 'aggressive';
                      const isConfirming = confirmDismissId === al.id;
                      const alJobName = al.jobId ? JOBS[al.jobId]?.name : 'Summon';
                      return (
                        <div key={al.id} className="p-2.5 bg-[#1b1510] border border-[#34291d] rounded space-y-2">
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2.5">
                              <img src={getSpriteDataUrl(al.spriteKey)} alt={al.name} className="w-8 h-9 pixelated" />
                              <div>
                                <div className="text-xs font-bold text-[#f4e6cc]">
                                  {al.name}{' '}
                                  <span className="text-[10px] font-normal text-amber-300">({alJobName})</span>
                                </div>
                                <div className="text-[11px] font-mono-num text-sky-300">
                                  HP {al.hp}/{al.maxHp} · ATK {al.atk} · DEF {al.def}
                                </div>
                              </div>
                            </div>
                            {!isConfirming ? (
                              <button
                                onClick={() => setConfirmDismissId(al.id)}
                                className="px-2 py-1 text-[11px] bg-[#2a1a17] hover:bg-[#3c221d] border border-rose-900/60 text-rose-300 rounded cursor-pointer"
                              >
                                Dismiss
                              </button>
                            ) : (
                              <div className="flex items-center gap-1.5">
                                <button
                                  onClick={() => {
                                    const res = dismissPartyAlly(player, world, al.id);
                                    setPartyNotice(res.msg);
                                    setConfirmDismissId(null);
                                    onMutate();
                                  }}
                                  className="px-2 py-1 text-[11px] bg-rose-700 hover:bg-rose-600 text-white font-bold rounded cursor-pointer"
                                >
                                  Confirm
                                </button>
                                <button
                                  onClick={() => setConfirmDismissId(null)}
                                  className="px-2 py-1 text-[11px] bg-[#2a2118] hover:bg-[#3a2d20] text-[#d6c6ac] rounded cursor-pointer"
                                >
                                  Cancel
                                </button>
                              </div>
                            )}
                          </div>

                          {/* Ally Tactic Selector */}
                          <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-[#2b2117] text-[10px]">
                            <span className="text-[#9b886e]">Combat Tactic &amp; Skill AI:</span>
                            <div className="flex items-center gap-1">
                              {(
                                [
                                  ['aggressive', 'Aggressive'],
                                  ['defensive', 'Defensive'],
                                  ['support', 'Support'],
                                ] as [PartyTactic, string][]
                              ).map(([tk, label]) => (
                                <button
                                  key={tk}
                                  onClick={() => {
                                    setAllyTactic(player, al.id, tk);
                                    onMutate();
                                  }}
                                  className={`px-2 py-0.5 rounded cursor-pointer ${
                                    tactic === tk
                                      ? 'bg-[#c88d32] text-[#140f0a] font-bold'
                                      : 'bg-[#261e16] text-[#bfb097] hover:bg-[#34291d]'
                                  }`}
                                >
                                  {label}
                                </button>
                              ))}
                            </div>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>

              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <div className="text-xs font-semibold text-[#c8b392]">Valdris Town Quest Board</div>
                  <span className="text-[10px] font-mono-num text-amber-300">Scaled to Lv.{player.baseLevel}</span>
                </div>
                {player.regionId !== 'desa_awal' && (
                  <div className="p-2.5 rounded bg-amber-950/35 border border-amber-700/50 text-[11px] text-amber-200/90">
                    Visit the <span className="font-bold text-amber-300">Quest Board</span> in Valdris Village Central Plaza to accept new contracts. Current board preview:
                  </div>
                )}
                {world.guildBoardQuests.map((q) => (
                  <div key={q.id} className="p-3 bg-[#1a140f] border border-[#34291d] rounded space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-[#fbbf24]">{q.title}</span>
                      {q.categoryTag && (
                        <span className="text-[10px] font-semibold text-sky-300 shrink-0">{q.categoryTag}</span>
                      )}
                    </div>
                    <p className="text-[11px] text-[#b8a58a]">{q.description}</p>
                    <div className="text-[11px] text-[#9c8a70]">
                      Location: {q.regionHint} · Reward: {q.rewardGold}G · {q.rewardExp} EXP
                      {q.rewardItemId ? ` · ${ITEM_TEMPLATES[q.rewardItemId]?.name}` : ''}
                    </div>
                    {player.regionId === 'desa_awal' && (
                      <button
                        onClick={() => acceptQuest(q)}
                        className="px-3 py-1 bg-[#c88d32] hover:bg-[#dba142] text-[#140f0a] text-xs font-bold rounded cursor-pointer"
                      >
                        Accept Contract
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* === SKILL-TREE NODE GRAPH WORLD MAP === */}
          {activeModal === 'worldmap' && (
            <WorldMapGraph
              player={player}
              world={world}
              onFastTravel={(targetId) => {
                const target = world.regions[targetId];
                if (!target) return;
                target.monsters.forEach((m) => {
                  if (!m.guildTrial) {
                    m.alerted = false;
                    m.returningHome = false;
                    m.windupTimer = 0;
                    m.lungeTimer = 0;
                    m.castSkill = undefined;
                    m.reaggroLock = 0;
                  }
                });
                player.regionId = targetId;
                player.x = Math.floor(target.width / 2);
                player.y = Math.floor(target.height / 2);
                player.allies.forEach((a) => {
                  a.x = player.x;
                  a.y = player.y;
                });
                audio.portal();
                pushLog(world, `Fast-traveled to ${target.name}.`, 'system');
                onMutate();
                onClose();
              }}
            />
          )}

          {/* === CHEST / LOCKPICK MODAL === */}
          {activeModal === 'chest' && activeChest && (
            <div className="space-y-4 max-w-lg mx-auto">
              <div className="flex items-center gap-4">
                <img
                  src={getSpriteDataUrl(activeChest.opened ? 'chest_opened' : `chest_${activeChest.tier}`)}
                  alt="Chest"
                  className="w-16 h-16 pixelated bg-[#1e1812] p-2 rounded border border-[#4a3a28]"
                />
                <div>
                  <div className="font-display text-lg font-bold text-[#fbbf24]">
                    {activeChest.isBossReward
                      ? `Boss Victory Chest · Floor ${activeChest.bossFloorDepth || 10}`
                      : activeChest.tier === 'wood'
                        ? 'Wooden Chest'
                        : activeChest.tier === 'bronze'
                          ? 'Bronze Chest'
                          : activeChest.tier === 'silver'
                            ? 'Silver Chest'
                            : activeChest.tier === 'gold'
                              ? 'Golden Chest'
                              : 'Ancient Dungeon Chest'}
                  </div>
                  <div className="text-xs text-[#b8a58a]">
                    {activeChest.isBossReward
                      ? 'Keyless Boss Sanctum Reward — deeper floors grant higher rarity rates!'
                      : activeChest.locked
                        ? `Locked (Difficulty ${activeChest.difficulty})${activeChest.trapped ? ' · Warning: Trapped!' : ''}`
                        : 'Unlocked — ready to open!'}
                  </div>
                </div>
              </div>

              {chestResult && (
                <div className="p-3 bg-[#221a11] border border-[#6b5336] rounded text-xs text-amber-200">
                  {chestResult}
                </div>
              )}

              {!activeChest.opened && (
                <div className="space-y-2">
                  {!activeChest.locked ? (
                    <button
                      onClick={() => {
                        const res = openChest(player, world, activeChest, 'free');
                        setChestResult(res.message);
                        onTriggerOpenChest(activeChest, 'free');
                      }}
                      className="w-full py-2.5 bg-[#c88d32] hover:bg-[#dba142] text-[#140f0a] font-bold rounded cursor-pointer"
                    >
                      {activeChest.isBossReward ? 'Claim Boss Victory Chest (No Key Needed)' : 'Open Chest (Free)'}
                    </button>
                  ) : (
                    <>
                      {(() => {
                        const keyId = getKeyForTier(activeChest.tier)!;
                        const keyTpl = ITEM_TEMPLATES[keyId];
                        const keyQty = countItem(player, keyId);
                        const lpQty = countItem(player, 'util_lockpick');
                        const chance = getLockpickChance(player, activeChest);
                        return (
                          <>
                            <button
                              disabled={keyQty <= 0}
                              onClick={() => {
                                const res = openChest(player, world, activeChest, 'key');
                                setChestResult(res.message);
                                onTriggerOpenChest(activeChest, 'key');
                              }}
                              className={`w-full py-2.5 font-bold rounded cursor-pointer ${
                                keyQty > 0
                                  ? 'bg-[#c88d32] hover:bg-[#dba142] text-[#140f0a]'
                                  : 'bg-[#241c14] text-[#756450] cursor-not-allowed'
                              }`}
                            >
                              Use {keyTpl.name} (Owned: {keyQty}) — 100% Success
                            </button>

                            <button
                              disabled={lpQty <= 0}
                              onClick={() => {
                                const res = openChest(player, world, activeChest, 'lockpick');
                                setChestResult(res.message);
                                onTriggerOpenChest(activeChest, 'lockpick');
                              }}
                              className={`w-full py-2.5 font-bold rounded border cursor-pointer ${
                                lpQty > 0
                                  ? 'bg-[#1f1924] hover:bg-[#2d2336] border-purple-500/60 text-purple-200'
                                  : 'bg-[#1a1511] border-[#2e241a] text-[#6d5d4b] cursor-not-allowed'
                              }`}
                            >
                              Pick Lock with Lockpick (Owned: {lpQty}) · {chance}% Chance
                            </button>
                          </>
                        );
                      })()}
                    </>
                  )}
                </div>
              )}
            </div>
          )}

          {/* === NPC INTERACTION === */}
          {activeModal === 'npc' && activeNpc && (
            <div className="space-y-4">
              <div className="flex items-start gap-4 pb-3 border-b border-[#30251a]">
                <img
                  src={getSpriteDataUrl(activeNpc.spriteKey)}
                  alt={activeNpc.name}
                  className="w-14 h-16 pixelated bg-[#1c1610] p-1 rounded border border-[#4a3a28]"
                />
                <div className="space-y-1">
                  <div className="font-display font-bold text-base text-[#f7ebd4]">{activeNpc.name}</div>
                  <p className="text-xs text-[#d5c5ab] leading-relaxed">
                    &ldquo;{activeNpc.dialogue[0]}&rdquo;
                  </p>
                  {hasPassive(player, 'bard') && (
                    <div className="text-[11px] text-amber-300 font-semibold">
                      Minstrel Passive active: 20% Merchant Discount applied!
                    </div>
                  )}
                </div>
              </div>

              {npcNotice && (
                <div className="p-2.5 bg-[#221a11] border border-[#6b5336] rounded text-xs text-amber-200">
                  {npcNotice}
                </div>
              )}

              {/* Innkeeper (No time-skipping rest; hearth cooking & passive village recovery info) */}
              {activeNpc.role === 'innkeeper' && (
                <div className="space-y-3">
                  <div className="p-3 bg-[#1d1610] border border-[#5a4326] rounded text-xs text-[#d6c5ab] leading-relaxed">
                    Stay warm inside Valdris Village or beside any Campfire to naturally recover HP, MP, and Stamina at <span className="text-amber-300 font-semibold">2.5x speed</span> while the world clock keeps flowing in real time.
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      onClick={() => onSwitchModal('crafting')}
                      className="px-4 py-2 bg-[#c88d32] hover:bg-[#dba142] text-[#140f0a] font-bold text-xs rounded cursor-pointer"
                    >
                      Cook Meals at Hearth
                    </button>
                  </div>
                </div>
              )}

              {/* Valdris Town Quest Board */}
              {activeNpc.role === 'quest_board' && (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded bg-[#1d1610] border border-[#5a4326] text-[11px]">
                    <span className="text-amber-200">
                      Tailored for <span className="font-bold text-amber-300">Lv.{player.baseLevel} {activeJob.name}</span> · Auto-updates on Level Up &amp; Quest Completion
                    </span>
                    <button
                      onClick={() => {
                        syncQuestBoardForPlayer(player, world);
                        audio.uiClick();
                        setNpcNotice(`Quest Board synchronized to Lv.${player.baseLevel} contracts.`);
                        onMutate();
                      }}
                      className="px-2.5 py-1 rounded bg-[#2a2016] hover:bg-[#3a2b1c] border border-[#6b5336] text-amber-200 font-semibold cursor-pointer"
                    >
                      Refresh Board
                    </button>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {/* Active Contracts */}
                    <div className="space-y-2">
                      <div className="text-xs font-semibold text-[#c8b392]">
                        Your Active Contracts ({player.quests.length})
                      </div>
                      <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                        {player.quests.length === 0 && (
                          <div className="p-4 rounded bg-[#1a140f] border border-[#2d2319] text-xs text-[#8a7962]">
                            No active contracts. Pick a quest from the board on the right!
                          </div>
                        )}
                        {player.quests.map((q) => (
                          <div key={q.id} className="p-3 bg-[#1b1510] border border-[#3a2d1f] rounded space-y-1.5">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-bold text-[#f4e6cc]">{q.title}</span>
                              <span className="font-mono-num text-xs text-amber-300 shrink-0">
                                {q.progress}/{q.required}
                              </span>
                            </div>
                            <p className="text-[11px] text-[#a8957a]">{q.description}</p>
                            <div className="text-[10px] text-[#8f7d64]">
                              Location: {q.regionHint} · Reward: {q.rewardGold}G, {q.rewardExp} EXP
                              {q.rewardItemId ? `, ${ITEM_TEMPLATES[q.rewardItemId]?.name}` : ''}
                            </div>
                            {q.completed && !q.claimed && (
                              <button
                                onClick={() => claimQuest(q)}
                                className="mt-1 px-3 py-1 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold rounded cursor-pointer"
                              >
                                Claim Reward &amp; Post New Contract
                              </button>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Posted Contracts */}
                    <div className="space-y-2">
                      <div className="text-xs font-semibold text-[#c8b392]">
                        Available Contracts ({world.guildBoardQuests.length})
                      </div>
                      <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                        {world.guildBoardQuests.length === 0 && (
                          <div className="p-4 rounded bg-[#1a140f] border border-[#2d2319] text-xs text-[#8a7962]">
                            All posted contracts accepted! Complete &amp; claim one to generate fresh contracts.
                          </div>
                        )}
                        {world.guildBoardQuests.map((q) => (
                          <div key={q.id} className="p-3 bg-[#1a140f] border border-[#34291d] rounded space-y-1.5">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-bold text-[#fbbf24]">{q.title}</span>
                              {q.categoryTag && (
                                <span className="text-[10px] font-semibold text-sky-300 shrink-0">{q.categoryTag}</span>
                              )}
                            </div>
                            <p className="text-[11px] text-[#b8a58a]">{q.description}</p>
                            <div className="text-[10px] text-[#9c8a70]">
                              Location: {q.regionHint} · Reward: {q.rewardGold}G · {q.rewardExp} EXP
                              {q.rewardItemId ? ` · ${ITEM_TEMPLATES[q.rewardItemId]?.name}` : ''}
                            </div>
                            <button
                              onClick={() => acceptQuest(q)}
                              className="px-3 py-1 bg-[#c88d32] hover:bg-[#dba142] text-[#140f0a] text-xs font-bold rounded cursor-pointer"
                            >
                              Accept Contract
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Guild Master (Commander Eldrin — Exclusive Job Switch & Tier 2 / Tier 3 Trials) */}
              {activeNpc.role === 'guild_master' && (() => {
                const jp = player.jobData?.[player.activeJob];
                const chosenT2 = getAdvancementBranchById(jp?.tier2BranchId);
                const chosenT3 = getAdvancementBranchById(jp?.tier3BranchId);
                const t2Options = getTier2BranchesForJob(player.activeJob);
                const t3Options = chosenT2 ? getTier3BranchesForTier2(chosenT2.id) : [];
                const t2Status = getJobAdvancementStatus(player, 2);
                const t3Status = getJobAdvancementStatus(player, 3);

                return (
                  <div className="space-y-3.5">
                    {/* Guild Hall Tabs */}
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#34281c] pb-2.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          onClick={() => {
                            audio.uiClick();
                            setGuildTab('switch');
                          }}
                          className={`px-3 py-1.5 text-xs font-bold rounded cursor-pointer transition ${
                            guildTab === 'switch'
                              ? 'bg-[#c88d32] text-[#140f0a]'
                              : 'bg-[#1c150f] text-[#cbb89b] hover:bg-[#2a2016] border border-[#3a2d1f]'
                          }`}
                        >
                          Switch &amp; Unlock Jobs
                        </button>
                        <button
                          onClick={() => {
                            audio.uiClick();
                            setGuildTab('tier2');
                          }}
                          className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded cursor-pointer transition ${
                            guildTab === 'tier2'
                              ? 'bg-cyan-400 text-stone-950'
                              : 'bg-[#1c150f] text-cyan-200 hover:bg-[#261d14] border border-cyan-800/60'
                          }`}
                        >
                          <Swords className="w-3.5 h-3.5" />
                          Tier 2 Exam &amp; Evolution
                        </button>
                        <button
                          onClick={() => {
                            audio.uiClick();
                            setGuildTab('tier3');
                          }}
                          className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded cursor-pointer transition ${
                            guildTab === 'tier3'
                              ? 'bg-amber-400 text-stone-950'
                              : 'bg-[#1c150f] text-amber-200 hover:bg-[#261d14] border border-amber-700/60'
                          }`}
                        >
                          <Sparkles className="w-3.5 h-3.5" />
                          Tier 3 Secret Ascension
                        </button>
                      </div>
                      <button
                        onClick={() => onSwitchModal('jobs')}
                        className="px-3 py-1.5 bg-[#241c14] hover:bg-[#33271b] border border-[#523f2a] text-[#e8d7bb] text-xs font-semibold rounded cursor-pointer"
                      >
                        Skill Tree &amp; Passives
                      </button>
                    </div>

                    {/* TAB 1: SWITCH & UNLOCK JOBS */}
                    {guildTab === 'switch' && (
                      <div className="space-y-3">
                        <div className="px-3 py-2 bg-[#1a140f] border border-[#4a3723] rounded flex flex-wrap items-center justify-between gap-2 text-xs">
                          <div>
                            <div className="font-bold text-[#f7ebd4]">
                              Official Guild Registry · Main Lv.{player.mainLevel || player.baseLevel} · Gold: {player.gold}G
                            </div>
                            <div className="text-[11px] text-[#a9967a]">
                              Each Job preserves its own independent Base Level, Stat Allocation &amp; Skill Points.
                            </div>
                          </div>
                          <span className="px-2.5 py-0.5 rounded text-[11px] font-bold bg-emerald-950/60 border border-emerald-700/60 text-emerald-300">
                            Guild Master Verified
                          </span>
                        </div>

                        {guildPreviewJobId && guildPreviewJobId !== player.activeJob && (() => {
                          const prev = previewJobSwitch(player, guildPreviewJobId);
                          const targetJobDef = JOBS[guildPreviewJobId];
                          const check = canUnlockOrSwitchJob(player, guildPreviewJobId, true);
                          const rows: [string, number, number][] = [
                            ['Max HP', prev.before.maxHp, prev.after.maxHp],
                            ['Max MP', prev.before.maxMp, prev.after.maxMp],
                            ['ATK', prev.before.atk, prev.after.atk],
                            ['MAG', prev.before.mag, prev.after.mag],
                            ['DEF', prev.before.def, prev.after.def],
                            ['SPD', prev.before.speed, prev.after.speed],
                            ['CRIT %', prev.before.critChance, prev.after.critChance],
                            ['DODGE %', prev.before.dodgeChance, prev.after.dodgeChance],
                            ['Max Hunger', prev.before.maxHunger, prev.after.maxHunger],
                            ['Max Thirst', prev.before.maxThirst, prev.after.maxThirst],
                          ];
                          return (
                            <div className="p-3 bg-[#1b150e] border-2 border-amber-500/75 rounded-md space-y-2">
                              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#3a2d1f] pb-1.5">
                                <div>
                                  <div className="text-xs font-bold text-amber-200">
                                    Before vs After: {activeJob.name} → {targetJobDef.name}
                                  </div>
                                  <div className="text-[11px] text-[#b4a288] font-mono-num">
                                    Main Lv.{prev.mainLevel} · Target Saved Base Lv.{prev.targetBaseLevel} · JLv.{prev.targetJobLevel}
                                    {prev.isNewProfile ? ' · New Job Bonus: +5 Stat Pts & +2 SP!' : ''}
                                  </div>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => setGuildPreviewJobId(null)}
                                  className="text-xs text-[#9c8a70] hover:text-white cursor-pointer"
                                >
                                  Close ×
                                </button>
                              </div>
                              <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5 text-[11px] font-mono-num">
                                {rows.map(([label, b, a]) => {
                                  const diff = a - b;
                                  return (
                                    <div key={label} className="bg-[#120e0a] border border-[#2f2419] rounded px-2 py-1">
                                      <div className="text-[10px] text-[#9b896f]">{label}</div>
                                      <div className="font-bold text-[#f3e5c9]">
                                        {b} →{' '}
                                        <span className={diff > 0 ? 'text-emerald-400' : diff < 0 ? 'text-rose-400' : 'text-[#e2d3ba]'}>
                                          {a}
                                        </span>
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>
                              <div className="flex items-center justify-end gap-2">
                                <button
                                  disabled={!check.ok}
                                  onClick={() => {
                                    handleSwitchOrUnlockJob(guildPreviewJobId, true);
                                    setGuildPreviewJobId(null);
                                  }}
                                  className={`px-4 py-1.5 rounded text-xs font-bold ${
                                    check.ok
                                      ? 'bg-[#c88d32] hover:bg-[#dba142] text-[#140f0a] cursor-pointer'
                                      : 'bg-[#221a12] text-[#7a6955] border border-[#3a2c1e] cursor-not-allowed'
                                  }`}
                                >
                                  {check.isUnlocked
                                    ? `Confirm Switch to ${targetJobDef.name} (${check.cost}G)`
                                    : `Unlock & Switch to ${targetJobDef.name} (${check.cost}G)`}
                                </button>
                              </div>
                            </div>
                          );
                        })()}

                        <div className="space-y-3 max-h-[50vh] overflow-y-auto pr-1">
                          {([1, 2, 3] as const).map((tier) => {
                            const tierJobs = JOB_LIST.filter((j) => j.tier === tier);
                            const tierTitle =
                              tier === 1
                                ? 'Tier 1 · Starter Classes'
                                : tier === 2
                                  ? 'Tier 2 · Advanced Classes'
                                  : 'Tier 3 · Master Classes';
                            const tierAccent =
                              tier === 1 ? 'text-emerald-300' : tier === 2 ? 'text-sky-300' : 'text-amber-300';
                            return (
                              <div key={tier} className="space-y-2">
                                <div className={`text-xs font-bold uppercase tracking-wider ${tierAccent}`}>
                                  {tierTitle}
                                </div>
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                                  {tierJobs.map((j) => {
                                    const isCurrent = j.id === player.activeJob;
                                    const check = canUnlockOrSwitchJob(player, j.id, true);
                                    const lv = player.jobProgress[j.id]?.level || 1;
                                    const savedBaseLv = player.jobData?.[j.id]?.initialized
                                      ? player.jobData[j.id].baseLevel
                                      : 1;
                                    const mainLv = player.mainLevel || player.baseLevel;
                                    const baseLvOk = mainLv >= j.minBaseLevel;

                                    return (
                                      <div
                                        key={j.id}
                                        className={`p-2.5 rounded-md border flex flex-col justify-between gap-2 ${
                                          isCurrent
                                            ? 'bg-[#281f15] border-[#d4a24c]'
                                            : check.isUnlocked
                                              ? 'bg-[#1a140f] border-[#4e3b25]'
                                              : 'bg-[#130f0c] border-[#2e2318]'
                                        }`}
                                      >
                                        <div className="flex items-start gap-2.5">
                                          <img
                                            src={getSpriteDataUrl(getPlayerHeroSpriteKey({ activeJob: j.id, jobData: player.jobData }))}
                                            alt={j.name}
                                            className="w-11 h-12 pixelated bg-[#110d0a] p-1 rounded border border-[#3a2d1f] shrink-0"
                                          />
                                          <div className="min-w-0 flex-1">
                                            <div className="flex items-center justify-between gap-1.5">
                                              <div className="font-bold text-xs text-[#f7ebd4] truncate">{j.name}</div>
                                              <span className="text-[10px] font-mono-num font-bold text-amber-300 shrink-0">
                                                Base Lv.{isCurrent ? player.baseLevel : savedBaseLv} · JLv.{lv}
                                              </span>
                                            </div>
                                            <div className="text-[10px] text-[#d4a24c]">
                                              {j.role} · Base SPD {j.baseSpeed}
                                            </div>
                                            <p className="text-[10px] text-[#a8957a] mt-0.5 leading-snug">{j.description}</p>
                                          </div>
                                        </div>

                                        {!check.isUnlocked && (
                                          <div className="bg-[#110d0a] border border-[#2b2117] rounded px-2 py-1 space-y-0.5 text-[10px]">
                                            <div className="flex items-center justify-between">
                                              <span className="text-[#9e8c72]">Main Lv.{j.minBaseLevel}+:</span>
                                              <span className={baseLvOk ? 'text-emerald-400 font-bold' : 'text-rose-400 font-bold'}>
                                                {baseLvOk ? 'Ready' : `You: Lv.${mainLv}`}
                                              </span>
                                            </div>
                                            {j.requiredJobs?.map((req) => {
                                              const curReqLv = player.jobProgress[req.jobId]?.level || 1;
                                              const reqOk = curReqLv >= req.minLevel;
                                              return (
                                                <div key={req.jobId} className="flex items-center justify-between">
                                                  <span className="text-[#9e8c72]">{JOBS[req.jobId].name} JLv.{req.minLevel}+:</span>
                                                  <span className={reqOk ? 'text-emerald-400 font-bold' : 'text-rose-400 font-bold'}>
                                                    Now JLv.{curReqLv}
                                                  </span>
                                                </div>
                                              );
                                            })}
                                          </div>
                                        )}

                                        <div className="flex items-center justify-between gap-1.5">
                                          <span className="text-[10px] text-[#9c8a70]">
                                            {j.recommendedStats.map((s) => s.toUpperCase()).join(' · ')}
                                          </span>
                                          {isCurrent ? (
                                            <span className="px-2.5 py-1 rounded text-[11px] font-bold bg-amber-900/50 border border-amber-600/60 text-amber-200">
                                              Active
                                            </span>
                                          ) : (
                                            <div className="flex items-center gap-1.5">
                                              <button
                                                type="button"
                                                onClick={() => {
                                                  audio.uiClick();
                                                  setGuildPreviewJobId(j.id);
                                                }}
                                                className="px-2 py-1 rounded text-[10px] font-semibold bg-[#241c14] hover:bg-[#32271b] border border-[#4f3d28] text-sky-200 cursor-pointer"
                                              >
                                                Compare
                                              </button>
                                              <button
                                                disabled={!check.ok}
                                                onClick={() => handleSwitchOrUnlockJob(j.id, true)}
                                                className={`px-2.5 py-1 rounded text-[11px] font-bold whitespace-nowrap ${
                                                  check.ok
                                                    ? 'bg-[#c88d32] hover:bg-[#dba142] text-[#140f0a] cursor-pointer'
                                                    : 'bg-[#221a12] text-[#7a6955] border border-[#3a2c1e] cursor-not-allowed'
                                                }`}
                                              >
                                                {check.isUnlocked ? `Switch (${check.cost}G)` : `Unlock (${check.cost}G)`}
                                              </button>
                                            </div>
                                          )}
                                        </div>
                                      </div>
                                    );
                                  })}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {/* TAB 2: TIER 2 PROMOTION EXAM & EVOLUTION */}
                    {guildTab === 'tier2' && (
                      <div className="space-y-3">
                        <div className="p-3.5 bg-[#151210] border border-cyan-800/70 rounded-md space-y-3">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div>
                              <div className="text-xs font-bold uppercase tracking-wider text-cyan-300">
                                {activeJob.name} — Tier 2 Promotion Exam &amp; Specialization
                              </div>
                              <p className="text-[11px] text-[#b4a288] mt-0.5">
                                Complete all 4 Guild requirements below to evolve. Awakening unlocks signature Tier 2 skills and refunds 100% of Stat &amp; Skill Points.
                              </p>
                            </div>
                            {chosenT2 && (
                              <span className="px-2.5 py-1 rounded bg-cyan-950/70 border border-cyan-500/70 text-[11px] font-bold text-cyan-200">
                                Awakened: {chosenT2.name} ✓
                              </span>
                            )}
                          </div>

                          {/* 4-Part Checklist */}
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                            <div className="p-2.5 bg-[#110d0a] border border-[#30251a] rounded flex items-center justify-between">
                              <span className="text-[#b8a58a]">1. Job Base Level</span>
                              <span className={`font-mono-num font-bold ${t2Status.levelOk ? 'text-emerald-400' : 'text-rose-400'}`}>
                                {t2Status.levelOk ? '✓ ' : ''}Lv.{player.baseLevel} / {TIER_2_UNLOCK_LEVEL}
                              </span>
                            </div>

                            <div className="p-2.5 bg-[#110d0a] border border-[#30251a] rounded flex items-center justify-between gap-2">
                              <div>
                                <div className="text-[#b8a58a]">2. Promotion Exam Duel</div>
                                <div className="text-[10px] text-[#8f7d64]">{t2Status.spec.trialExaminerName} (Safe Duel)</div>
                              </div>
                              {t2Status.trialPassed ? (
                                <span className="px-2 py-0.5 rounded bg-emerald-950/60 border border-emerald-600/60 text-emerald-300 font-bold text-[11px]">
                                  PASSED ✓
                                </span>
                              ) : (
                                <button
                                  disabled={!t2Status.canStartTrial || !onStartGuildTrial}
                                  onClick={() => onStartGuildTrial?.(2)}
                                  className={`px-2.5 py-1 rounded text-[11px] font-bold ${
                                    t2Status.canStartTrial && onStartGuildTrial
                                      ? 'bg-cyan-500 hover:bg-cyan-400 text-stone-950 cursor-pointer'
                                      : 'bg-[#221a12] text-[#7a6955] border border-[#3a2c1e] cursor-not-allowed'
                                  }`}
                                >
                                  Challenge Examiner
                                </button>
                              )}
                            </div>

                            <div className="p-2.5 bg-[#110d0a] border border-[#30251a] rounded flex items-center justify-between">
                              <span className="text-[#b8a58a]">3. Promotion Fee</span>
                              <span className={`font-mono-num font-bold ${t2Status.goldOk ? 'text-amber-300' : 'text-rose-400'}`}>
                                {t2Status.goldOk ? '✓ ' : ''}{t2Status.goldCost}G (You: {player.gold}G)
                              </span>
                            </div>

                            <div className="p-2.5 bg-[#110d0a] border border-[#30251a] rounded space-y-1">
                              <div className="text-[#b8a58a] text-[11px]">4. Required Materials</div>
                              <div className="flex flex-wrap gap-1.5">
                                {t2Status.items.map((it) => {
                                  const tpl = ITEM_TEMPLATES[it.itemId];
                                  return (
                                    <span
                                      key={it.itemId}
                                      className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-mono-num border ${
                                        it.ok
                                          ? 'bg-emerald-950/40 border-emerald-700/60 text-emerald-300'
                                          : 'bg-rose-950/35 border-rose-800/60 text-rose-300'
                                      }`}
                                    >
                                      {tpl && (
                                        <img src={getSpriteDataUrl(tpl.spriteKey)} alt={it.name} className="w-3.5 h-3.5 pixelated" />
                                      )}
                                      {it.name} {it.owned}/{it.required}
                                    </span>
                                  );
                                })}
                              </div>
                            </div>
                          </div>

                          {/* Tier 2 Branch Choices */}
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                            {t2Options.map((br) => {
                              const isPicked = chosenT2?.id === br.id;
                              return (
                                <div
                                  key={br.id}
                                  className={`p-3 rounded border space-y-2 ${
                                    isPicked ? 'bg-cyan-950/35 border-cyan-400/80' : 'bg-[#120e0b] border-[#33271b]'
                                  }`}
                                >
                                  <div className="flex items-center justify-between gap-2">
                                    <div>
                                      <div className="text-xs font-bold text-[#f7ebd4]">{br.name}</div>
                                      <div className="text-[10px] text-cyan-300">{br.title}</div>
                                    </div>
                                    <span className="text-[10px] font-mono-num text-amber-300">Tier 2</span>
                                  </div>
                                  <p className="text-[11px] text-[#b4a288] leading-snug">{br.description}</p>
                                  <div className="text-[10px] text-emerald-300">
                                    Skills: {br.bonusSkills.map((s) => s.name).join(' · ')}
                                  </div>
                                  <div className="pt-1 flex justify-end">
                                    {isPicked ? (
                                      <span className="text-[11px] font-bold text-cyan-300">Active Tier 2 Discipline ✓</span>
                                    ) : !chosenT2 ? (
                                      <button
                                        disabled={!t2Status.canAdvance}
                                        onClick={() => {
                                          const res = advanceJobTier(player, world, 2, br.id, true);
                                          setNpcNotice(res.msg);
                                          onMutate();
                                        }}
                                        className={`px-3 py-1.5 rounded text-xs font-bold ${
                                          t2Status.canAdvance
                                            ? 'bg-cyan-400 hover:bg-cyan-300 text-stone-950 cursor-pointer'
                                            : 'bg-[#221a12] text-[#7a6955] border border-[#3a2c1e] cursor-not-allowed'
                                        }`}
                                      >
                                        {t2Status.canAdvance
                                          ? `Pay ${t2Status.goldCost}G & Evolve to ${br.name}`
                                          : 'Requirements Incomplete'}
                                      </button>
                                    ) : (
                                      <span className="text-[10px] text-[#7c6a53]">Alternate Path</span>
                                    )}
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      </div>
                    )}

                    {/* TAB 3: SECRET TIER 3 ASCENSION EXAM & EVOLUTION */}
                    {guildTab === 'tier3' && (
                      <div className="space-y-3">
                        <div className="p-3.5 bg-[#17120e] border border-amber-700/70 rounded-md space-y-3">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div>
                              <div className="text-xs font-bold uppercase tracking-wider text-amber-300">
                                {activeJob.name} — Secret Tier 3 Grand Ascension (Lv. ???)
                              </div>
                              <p className="text-[11px] text-[#b4a288] mt-0.5">
                                Only masters who have awakened Tier 2, reached the hidden threshold, defeated the Grand Sovereign Arbiter, and brought rare forged relics may ascend.
                              </p>
                            </div>
                            {chosenT3 && (
                              <span className="px-2.5 py-1 rounded bg-amber-950/70 border border-amber-500/70 text-[11px] font-bold text-amber-200">
                                Ascended: {chosenT3.name} ✓
                              </span>
                            )}
                          </div>

                          {/* 4-Part Secret Checklist */}
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                            <div className="p-2.5 bg-[#110d0a] border border-[#30251a] rounded flex items-center justify-between">
                              <span className="text-[#b8a58a]">1. Tier 2 &amp; Secret Mastery</span>
                              <span className={`font-mono-num font-bold ${chosenT2 && t3Status.levelOk ? 'text-emerald-400' : 'text-purple-300'}`}>
                                {!chosenT2 ? 'Needs Tier 2' : t3Status.levelOk ? '✓ Threshold Met' : 'Lv. ??? (Secret)'}
                              </span>
                            </div>

                            <div className="p-2.5 bg-[#110d0a] border border-[#30251a] rounded flex items-center justify-between gap-2">
                              <div>
                                <div className="text-[#b8a58a]">2. Grand Ascension Trial</div>
                                <div className="text-[10px] text-[#8f7d64]">{t3Status.spec.trialExaminerName} (Safe Duel)</div>
                              </div>
                              {t3Status.trialPassed ? (
                                <span className="px-2 py-0.5 rounded bg-emerald-950/60 border border-emerald-600/60 text-emerald-300 font-bold text-[11px]">
                                  PASSED ✓
                                </span>
                              ) : (
                                <button
                                  disabled={!t3Status.canStartTrial || !onStartGuildTrial}
                                  onClick={() => onStartGuildTrial?.(3)}
                                  className={`px-2.5 py-1 rounded text-[11px] font-bold ${
                                    t3Status.canStartTrial && onStartGuildTrial
                                      ? 'bg-amber-400 hover:bg-amber-300 text-stone-950 cursor-pointer'
                                      : 'bg-[#221a12] text-[#7a6955] border border-[#3a2c1e] cursor-not-allowed'
                                  }`}
                                >
                                  Challenge Arbiter
                                </button>
                              )}
                            </div>

                            <div className="p-2.5 bg-[#110d0a] border border-[#30251a] rounded flex items-center justify-between">
                              <span className="text-[#b8a58a]">3. Ascension Fee</span>
                              <span className={`font-mono-num font-bold ${t3Status.goldOk ? 'text-amber-300' : 'text-rose-400'}`}>
                                {t3Status.goldOk ? '✓ ' : ''}{t3Status.goldCost}G (You: {player.gold}G)
                              </span>
                            </div>

                            <div className="p-2.5 bg-[#110d0a] border border-[#30251a] rounded space-y-1">
                              <div className="text-[#b8a58a] text-[11px]">4. Required Ascension Relics</div>
                              <div className="flex flex-wrap gap-1.5">
                                {t3Status.items.map((it) => {
                                  const tpl = ITEM_TEMPLATES[it.itemId];
                                  return (
                                    <span
                                      key={it.itemId}
                                      className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-mono-num border ${
                                        it.ok
                                          ? 'bg-emerald-950/40 border-emerald-700/60 text-emerald-300'
                                          : 'bg-rose-950/35 border-rose-800/60 text-rose-300'
                                      }`}
                                    >
                                      {tpl && (
                                        <img src={getSpriteDataUrl(tpl.spriteKey)} alt={it.name} className="w-3.5 h-3.5 pixelated" />
                                      )}
                                      {it.name} {it.owned}/{it.required}
                                    </span>
                                  );
                                })}
                              </div>
                            </div>
                          </div>

                          {/* Tier 3 Branch Choices */}
                          {!chosenT2 ? (
                            <div className="text-xs text-[#9c8a70] text-center py-4 bg-[#120e0b] border border-[#2c2219] rounded">
                              Awaken a Tier 2 Specialization first to unveil its Secret Tier 3 Ascension paths.
                            </div>
                          ) : (
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                              {t3Options.map((br) => {
                                const isPicked = chosenT3?.id === br.id;
                                return (
                                  <div
                                    key={br.id}
                                    className={`p-3 rounded border space-y-2 ${
                                      isPicked ? 'bg-amber-950/40 border-amber-400/80' : 'bg-[#120e0b] border-[#3a2c1e]'
                                    }`}
                                  >
                                    <div className="flex items-center justify-between gap-2">
                                      <div>
                                        <div className="text-xs font-bold text-amber-100">{br.name}</div>
                                        <div className="text-[10px] text-amber-300">{br.title}</div>
                                      </div>
                                      <span className="text-[10px] font-mono-num text-purple-300 font-bold">Lv. ???</span>
                                    </div>
                                    <p className="text-[11px] text-[#b4a288] leading-snug">{br.description}</p>
                                    <div className="text-[10px] text-amber-200">
                                      Secret Skills: {br.bonusSkills.map((s) => s.name).join(' · ')}
                                    </div>
                                    <div className="pt-1 flex justify-end">
                                      {isPicked ? (
                                        <span className="text-[11px] font-bold text-amber-300">Ascended Tier 3 ✓</span>
                                      ) : !chosenT3 ? (
                                        <button
                                          disabled={!t3Status.canAdvance}
                                          onClick={() => {
                                            const res = advanceJobTier(player, world, 3, br.id, true);
                                            setNpcNotice(res.msg);
                                            onMutate();
                                          }}
                                          className={`px-3 py-1.5 rounded text-xs font-bold ${
                                            t3Status.canAdvance
                                              ? 'bg-amber-400 hover:bg-amber-300 text-stone-950 cursor-pointer'
                                              : 'bg-[#221a12] text-[#7a6955] border border-[#3a2c1e] cursor-not-allowed'
                                          }`}
                                        >
                                          {t3Status.canAdvance
                                            ? `Pay ${t3Status.goldCost}G & Ascend to ${br.name}`
                                            : 'Requirements Incomplete'}
                                        </button>
                                      ) : (
                                        <span className="text-[10px] text-[#7c6a53]">Alternate Path</span>
                                      )}
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })()}

              {/* Adventurer Recruit */}
              {activeNpc.role === 'adventurer' && (
                <div className="space-y-3">
                  <div className="text-xs text-[#cbbba0] font-mono-num">
                    HP: {activeNpc.maxHp} · ATK: {activeNpc.atk} · DEF: {activeNpc.def} · Range: {activeNpc.range} Tile{activeNpc.range > 1 ? 's' : ''}
                    {activeNpc.jobId ? ` · Job: ${JOBS[activeNpc.jobId]?.name}` : ''}
                  </div>
                  <div className="text-[11px] text-[#9c8a70]">
                    Party limit: max 3 total (You + 2 allies). Companions cast their own Job Skills in battle and can be configured anytime in Quests &amp; Party (Q).
                  </div>
                  <div className="flex flex-wrap gap-2.5">
                    <button
                      onClick={() => {
                        const res = recruitNpcToParty(player, world, activeNpc, onlinePartyPlayerCount);
                        setNpcNotice(res.msg);
                        onMutate();
                        if (res.ok) setTimeout(onClose, 700);
                      }}
                      className="px-5 py-2.5 bg-[#c88d32] hover:bg-[#dba142] text-[#140f0a] font-bold rounded cursor-pointer"
                    >
                      Recruit {activeNpc.name} ({Math.round((activeNpc.recruitCost || 60) * discountMult)} Gold)
                    </button>
                    <button
                      onClick={onClose}
                      className="px-4 py-2.5 bg-[#241c14] hover:bg-[#33271c] border border-[#4f3d28] text-[#d6c6ac] font-semibold rounded cursor-pointer"
                    >
                      Maybe Later
                    </button>
                  </div>
                </div>
              )}

              {/* Blacksmith Mode Tabs: Trade vs Enchant vs Reforge */}
              {activeNpc.role === 'blacksmith' && (
                <div className="flex flex-wrap items-center gap-2 border-b border-[#33271b] pb-2">
                  <button
                    onClick={() => {
                      audio.uiClick();
                      setBlacksmithTab('trade');
                    }}
                    className={`px-3.5 py-1.5 text-xs font-bold rounded cursor-pointer transition ${
                      blacksmithTab === 'trade'
                        ? 'bg-[#c88d32] text-[#140f0a]'
                        : 'bg-[#1c150f] text-[#cbb89b] hover:bg-[#2a2016] border border-[#3a2d1f]'
                    }`}
                  >
                    Forge &amp; Trade
                  </button>
                  <button
                    onClick={() => {
                      audio.uiClick();
                      setBlacksmithTab('enchant');
                    }}
                    className={`flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-bold rounded cursor-pointer transition ${
                      blacksmithTab === 'enchant'
                        ? 'bg-cyan-500 text-stone-950'
                        : 'bg-[#1c150f] text-cyan-200 hover:bg-[#261d14] border border-cyan-800/60'
                    }`}
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    Enchant Gear (+1–+{MAX_ENCHANT_LEVEL})
                  </button>
                  <button
                    onClick={() => {
                      audio.uiClick();
                      setBlacksmithTab('reforge');
                    }}
                    className={`flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-bold rounded cursor-pointer transition ${
                      blacksmithTab === 'reforge'
                        ? 'bg-amber-400 text-stone-950'
                        : 'bg-[#1c150f] text-amber-200 hover:bg-[#261d14] border border-amber-700/60'
                    }`}
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Reforge Rarity &amp; Rolls
                  </button>
                </div>
              )}

              {/* Blacksmith Reforge Rarity & Stat Gacha Panel */}
              {activeNpc.role === 'blacksmith' && blacksmithTab === 'reforge' && (() => {
                const equipEntries: { inst: ItemInstance; equipped: boolean; slotLabel?: string }[] = [];
                (Object.entries(player.equipment) as [EquipSlot, ItemInstance | undefined][]).forEach(
                  ([slot, eq]) => {
                    if (eq) equipEntries.push({ inst: eq, equipped: true, slotLabel: SLOT_LABELS[slot] });
                  }
                );
                player.inventory.forEach((inst) => {
                  const tpl = ITEM_TEMPLATES[inst.templateId];
                  if (tpl && ['weapon', 'subWeapon', 'helm', 'armor', 'boots', 'accessory'].includes(tpl.category)) {
                    equipEntries.push({ inst, equipped: false });
                  }
                });
                const selectedEntry =
                  equipEntries.find((e) => e.inst.uid === selectedReforgeUid) || equipEntries[0] || null;
                const reforgeCost = selectedEntry ? getReforgeCost(selectedEntry.inst, discountMult) : 0;
                const eff = selectedEntry ? getEffectiveItemStats(selectedEntry.inst) : null;

                return (
                  <div className="space-y-3">
                    <div className="p-2.5 rounded bg-[#16120e] border border-amber-900/50 text-[11px] flex flex-wrap items-center justify-between gap-2">
                      <span className="text-amber-200 font-semibold">
                        Unified Rarity Gacha Odds:{' '}
                        {RARITY_GACHA_TABLE.map(
                          (entry) => `${RARITY_CONFIG[entry.rarity].label} ${entry.weight}%`
                        ).join(' · ')}
                      </span>
                      <span className="text-[10px] text-emerald-300">Preserves +Enchant Level!</span>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="space-y-1.5 max-h-64 overflow-y-auto pr-1">
                        {equipEntries.map(({ inst, equipped, slotLabel }) => {
                          const tpl = ITEM_TEMPLATES[inst.templateId];
                          if (!tpl) return null;
                          const isSel = selectedEntry?.inst.uid === inst.uid;
                          return (
                            <button
                              key={inst.uid}
                              onClick={() => {
                                audio.uiClick();
                                setSelectedReforgeUid(inst.uid);
                              }}
                              className={`w-full flex items-center justify-between gap-2 p-2 rounded border text-left cursor-pointer ${
                                isSel
                                  ? 'bg-[#251d14] border-amber-400/80'
                                  : 'bg-[#18120d] border-[#30251a] hover:bg-[#221a12]'
                              }`}
                            >
                              <div className="flex items-center gap-2 min-w-0">
                                <img src={getSpriteDataUrl(tpl.spriteKey)} alt={inst.name} className="w-7 h-7 pixelated shrink-0" />
                                <div className="min-w-0">
                                  <div className="text-xs font-bold truncate" style={{ color: RARITY_CONFIG[inst.rarity].color }}>
                                    {inst.name} {(inst.enchantLevel || 0) > 0 ? `+${inst.enchantLevel}` : ''}
                                  </div>
                                  <div className="text-[10px] text-[#9b896f]">
                                    {equipped ? `Equipped (${slotLabel})` : 'In Backpack'} · {RARITY_CONFIG[inst.rarity].label} · +{inst.gachaRollPct || 0}% Roll
                                  </div>
                                </div>
                              </div>
                              <span className="text-[10px] font-mono-num text-amber-300 shrink-0">
                                G{inst.gearGrade || 1}
                              </span>
                            </button>
                          );
                        })}
                      </div>

                      <div className="p-3.5 rounded bg-[#18120e] border border-[#3d3022] space-y-3">
                        {!selectedEntry || !eff ? (
                          <div className="text-xs text-[#8a7962] py-10 text-center">
                            Select any piece of gear to reroll its Rarity, Grade Roll %, and Crit stats.
                          </div>
                        ) : (
                          <>
                            <div className="border-b border-[#2e2318] pb-2">
                              <div className="text-sm font-bold" style={{ color: RARITY_CONFIG[selectedEntry.inst.rarity].color }}>
                                {selectedEntry.inst.name} ({RARITY_CONFIG[selectedEntry.inst.rarity].label})
                              </div>
                              <div className="text-[11px] font-mono-num text-[#c7b599] mt-1 flex flex-wrap gap-x-2">
                                <span>Grade {selectedEntry.inst.gearGrade || 1}</span>
                                <span>· Roll +{selectedEntry.inst.gachaRollPct || 0}%</span>
                                <span>· Rarity All-Stat +{selectedEntry.inst.rarityAllStatPct || 0}%</span>
                              </div>
                            </div>

                            <div className="text-xs font-mono-num text-[#e6d5b8] flex flex-wrap gap-2 bg-[#120e0a] p-2.5 rounded border border-[#2a2016]">
                              {eff.atk > 0 && <span>ATK +{eff.atk}</span>}
                              {eff.mag > 0 && <span>MAG +{eff.mag}</span>}
                              {eff.def > 0 && <span>DEF +{eff.def}</span>}
                              <span>CRIT +{eff.crit}%</span>
                              <span>CDMG +{eff.critDmg}%</span>
                              {eff.maxHp > 0 && <span>HP +{eff.maxHp}</span>}
                              {eff.maxMp > 0 && <span>MP +{eff.maxMp}</span>}
                            </div>

                            <div className="text-[10px] text-[#a7957a] leading-snug">
                              Rare+ gear rolls bonus Crit Rate &amp; Crit DMG (Common/Uncommon always have 0% CR/CD). Your existing +{selectedEntry.inst.enchantLevel || 0} Enchant level is safely preserved!
                            </div>

                            <button
                              disabled={player.gold < reforgeCost}
                              onClick={() => {
                                const res = reforgeEquipmentItem(player, world, selectedEntry.inst.uid);
                                setNpcNotice(res.msg);
                                onMutate();
                              }}
                              className={`w-full py-2.5 rounded text-xs font-bold ${
                                player.gold >= reforgeCost
                                  ? 'bg-amber-400 hover:bg-amber-300 text-stone-950 cursor-pointer'
                                  : 'bg-[#261e16] text-[#7c6d58] border border-[#382b1e] cursor-not-allowed'
                              }`}
                            >
                              Reforge Gear ({reforgeCost} Gold · You have {player.gold}G)
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })()}

              {/* NEW TOWN FACILITY 1: VALDRIS WAREHOUSE / STORAGE */}
              {activeNpc.role === 'storage' && (() => {
                const storageItems = player.storage || [];
                const filterFn = (inst: ItemInstance) => {
                  if (storageFilter === 'all') return true;
                  const t = ITEM_TEMPLATES[inst.templateId];
                  return t ? getItemFilterBucket(t.category) === storageFilter : false;
                };
                const bagList = player.inventory.filter(filterFn);
                const vaultList = storageItems.filter(filterFn);

                return (
                  <div className="space-y-3">
                    <div className="flex flex-wrap gap-1 border-b border-[#2e2318] pb-2">
                      {ITEM_FILTER_TABS.map((t) => (
                        <button
                          key={t.key}
                          onClick={() => {
                            audio.uiClick();
                            setStorageFilter(t.key);
                          }}
                          className={`px-2 py-0.5 text-[10px] font-semibold rounded border cursor-pointer ${
                            storageFilter === t.key
                              ? 'bg-[#c88d32] border-[#e6b35a] text-[#140f0a]'
                              : 'bg-[#1a140f] border-[#31261b] text-[#bfb097]'
                          }`}
                        >
                          {t.label}
                        </button>
                      ))}
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {/* Backpack -> Deposit */}
                      <div className="space-y-1.5">
                        <div className="text-xs font-bold text-[#c8b392]">Your Backpack ({bagList.length})</div>
                        <div className="space-y-1.5 max-h-72 overflow-y-auto pr-1">
                          {bagList.length === 0 ? (
                            <div className="text-xs text-[#8a7962] py-8 text-center">No matching items in Backpack.</div>
                          ) : (
                            bagList.map((inst) => {
                              const tpl = ITEM_TEMPLATES[inst.templateId];
                              if (!tpl) return null;
                              return (
                                <div key={inst.uid} className="flex items-center justify-between gap-2 p-2 bg-[#1a140f] border border-[#2f2419] rounded">
                                  <div className="flex items-center gap-2 min-w-0">
                                    <img src={getSpriteDataUrl(tpl.spriteKey)} alt={inst.name} className="w-6 h-6 pixelated shrink-0" />
                                    <div className="min-w-0">
                                      <div className="text-xs font-bold truncate" style={{ color: RARITY_CONFIG[inst.rarity].color }}>
                                        {inst.name} {inst.quantity > 1 ? `x${inst.quantity}` : ''}
                                      </div>
                                      <div className="text-[10px] text-[#9b896f]">{RARITY_CONFIG[inst.rarity].label}</div>
                                    </div>
                                  </div>
                                  <button
                                    onClick={() => {
                                      const res = depositItemToStorage(player, world, inst.uid);
                                      setNpcNotice(res.msg);
                                      onMutate();
                                    }}
                                    className="px-2.5 py-1 rounded bg-[#2a2118] hover:bg-[#3a2d20] text-amber-200 text-[11px] font-bold cursor-pointer shrink-0"
                                  >
                                    Deposit →
                                  </button>
                                </div>
                              );
                            })
                          )}
                        </div>
                      </div>

                      {/* Warehouse -> Withdraw */}
                      <div className="space-y-1.5">
                        <div className="text-xs font-bold text-sky-300">Valdris Warehouse ({vaultList.length})</div>
                        <div className="space-y-1.5 max-h-72 overflow-y-auto pr-1">
                          {vaultList.length === 0 ? (
                            <div className="text-xs text-[#8a7962] py-8 text-center">Warehouse vault is empty.</div>
                          ) : (
                            vaultList.map((inst) => {
                              const tpl = ITEM_TEMPLATES[inst.templateId];
                              if (!tpl) return null;
                              return (
                                <div key={inst.uid} className="flex items-center justify-between gap-2 p-2 bg-[#161310] border border-[#352b20] rounded">
                                  <div className="flex items-center gap-2 min-w-0">
                                    <img src={getSpriteDataUrl(tpl.spriteKey)} alt={inst.name} className="w-6 h-6 pixelated shrink-0" />
                                    <div className="min-w-0">
                                      <div className="text-xs font-bold truncate" style={{ color: RARITY_CONFIG[inst.rarity].color }}>
                                        {inst.name} {inst.quantity > 1 ? `x${inst.quantity}` : ''}
                                      </div>
                                      <div className="text-[10px] text-[#9b896f]">{RARITY_CONFIG[inst.rarity].label}</div>
                                    </div>
                                  </div>
                                  <button
                                    onClick={() => {
                                      const res = withdrawItemFromStorage(player, world, inst.uid);
                                      setNpcNotice(res.msg);
                                      onMutate();
                                    }}
                                    className="px-2.5 py-1 rounded bg-sky-800/70 hover:bg-sky-700 text-sky-100 text-[11px] font-bold cursor-pointer shrink-0"
                                  >
                                    ← Withdraw
                                  </button>
                                </div>
                              );
                            })
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })()}

              {/* NEW TOWN FACILITY 2: TRAINING ALTAR / COMBAT DUMMY */}
              {activeNpc.role === 'training_dummy' && <TrainingAltarPanel player={player} />}

              {/* NEW TOWN FACILITY 3: SCALED MERCENARY GUILD */}
              {activeNpc.role === 'mercenary_guild' && (() => {
                const offers = getScaledMercenaryOffers(player);
                const hiredMercs = player.allies.filter((a) => a.kind === 'party_npc');
                const mainLv = player.mainLevel || player.baseLevel || 1;
                return (
                  <div className="space-y-4">
                    <div className="p-2.5 rounded bg-[#17120d] border border-[#3d3022] flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="text-[#e6d5b8]">
                        Mercenaries dynamically scale to your <strong className="text-amber-300">Main Lv.{mainLv}</strong> (Lv.{Math.max(1, mainLv - 1)}–{mainLv + 1}) · Party: <strong className="text-sky-300">{1 + player.allies.length}/3</strong>
                      </span>
                      <span className="font-mono-num text-amber-300 font-bold">Your Gold: {player.gold}G</span>
                    </div>

                    {/* Active Party Mercenary Gear Upgrades */}
                    {hiredMercs.length > 0 && (
                      <div className="space-y-2">
                        <div className="text-xs font-bold uppercase tracking-wider text-sky-300">
                          Upgrade Active Party Mercenaries
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                          {hiredMercs.map((ally) => {
                            const rank = ally.upgradeRank || 0;
                            const targetLv = Math.max(ally.level || 1, mainLv);
                            const upgCost = Math.round(calcMercenaryUpgradeCost(targetLv, rank) * discountMult);
                            return (
                              <div key={ally.id} className="p-3 bg-[#191410] border border-sky-900/60 rounded flex items-center justify-between gap-3">
                                <div className="flex items-center gap-2.5 min-w-0">
                                  <img src={getSpriteDataUrl(ally.spriteKey)} alt={ally.name} className="w-9 h-10 pixelated shrink-0" />
                                  <div className="min-w-0">
                                    <div className="text-xs font-bold text-[#f7ebd4] truncate">
                                      {ally.name} <span className="text-cyan-300 font-mono-num">+{rank}</span>
                                    </div>
                                    <div className="text-[10px] font-mono-num text-[#bfb097]">
                                      Lv.{ally.level || 1} · HP {ally.maxHp} · ATK {ally.atk} · DEF {ally.def}
                                    </div>
                                  </div>
                                </div>
                                <button
                                  disabled={rank >= 10 || player.gold < upgCost}
                                  onClick={() => {
                                    const res = upgradeMercenaryGear(player, world, ally.id);
                                    setNpcNotice(res.msg);
                                    onMutate();
                                  }}
                                  className={`px-3 py-1.5 rounded text-[11px] font-bold shrink-0 ${
                                    rank < 10 && player.gold >= upgCost
                                      ? 'bg-sky-500 hover:bg-sky-400 text-stone-950 cursor-pointer'
                                      : 'bg-[#221a12] text-[#7a6955] border border-[#3a2c1e] cursor-not-allowed'
                                  }`}
                                >
                                  {rank >= 10 ? 'MAX +10' : `Upgrade (${upgCost}G)`}
                                </button>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {/* Available Mercenaries to Hire (with Stat Comparison vs Player) */}
                    <div className="space-y-2">
                      <div className="text-xs font-bold uppercase tracking-wider text-amber-300">
                        Available Adventurers for Hire
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                        {offers.map((offer) => {
                          const alreadyHired = player.allies.some((a) => a.sourceNpcId === offer.id);
                          const partyFull = player.allies.length >= 2;
                          const canAfford = player.gold >= offer.rentCost;
                          return (
                            <div key={offer.id} className="p-3 bg-[#1a140f] border border-[#3a2d1f] rounded space-y-2">
                              <div className="flex items-start gap-2.5">
                                <img src={getSpriteDataUrl(offer.spriteKey)} alt={offer.name} className="w-10 h-11 pixelated bg-[#110d0a] p-1 rounded border border-[#33271b] shrink-0" />
                                <div className="min-w-0 flex-1">
                                  <div className="flex items-center justify-between gap-2">
                                    <span className="text-xs font-bold text-[#f7ebd4] truncate">{offer.name}</span>
                                    <span className="text-[10px] font-mono-num font-bold text-amber-300 shrink-0">
                                      Lv.{offer.level} {JOBS[offer.jobId].name}
                                    </span>
                                  </div>
                                  <div className="text-[10px] text-[#a7957a]">{offer.roleDesc}</div>
                                  <div className="text-[10px] font-mono-num text-[#d8c6a8] mt-1 flex flex-wrap gap-x-2.5">
                                    <span>HP {offer.maxHp} <span className="text-[#8e7c63]">(You {player.maxHp})</span></span>
                                    <span>ATK {offer.atk} <span className="text-[#8e7c63]">(You {Math.max(derived.atk, derived.mag)})</span></span>
                                    <span>DEF {offer.def} <span className="text-[#8e7c63]">(You {derived.def})</span></span>
                                  </div>
                                </div>
                              </div>
                              <div className="flex items-center justify-between pt-1.5 border-t border-[#2b2117]">
                                <span className="text-[11px] font-mono-num font-bold text-amber-300">
                                  Contract: {offer.rentCost} Gold
                                </span>
                                {alreadyHired ? (
                                  <span className="text-[11px] font-bold text-emerald-400">In Party ✓</span>
                                ) : (
                                  <button
                                    disabled={partyFull || !canAfford}
                                    onClick={() => {
                                      const res = hireScaledMercenary(player, world, offer, onlinePartyPlayerCount);
                                      setNpcNotice(res.msg);
                                      onMutate();
                                    }}
                                    className={`px-3 py-1 rounded text-xs font-bold ${
                                      !partyFull && canAfford
                                        ? 'bg-[#c88d32] hover:bg-[#dba142] text-[#140f0a] cursor-pointer'
                                        : 'bg-[#221a12] text-[#7a6955] border border-[#3a2c1e] cursor-not-allowed'
                                    }`}
                                  >
                                    {partyFull ? 'Party Full (3/3)' : `Hire (${offer.rentCost}G)`}
                                  </button>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                );
              })()}

              {/* Blacksmith Enchanting Forge Panel */}
              {activeNpc.role === 'blacksmith' && blacksmithTab === 'enchant' && (() => {
                const equipEntries: { inst: ItemInstance; equipped: boolean; slotLabel?: string }[] = [];
                (Object.entries(player.equipment) as [EquipSlot, ItemInstance | undefined][]).forEach(
                  ([slot, eq]) => {
                    if (eq) equipEntries.push({ inst: eq, equipped: true, slotLabel: SLOT_LABELS[slot] });
                  }
                );
                player.inventory.forEach((inst) => {
                  const tpl = ITEM_TEMPLATES[inst.templateId];
                  if (tpl && ['weapon', 'subWeapon', 'helm', 'armor', 'boots', 'accessory'].includes(tpl.category)) {
                    equipEntries.push({ inst, equipped: false });
                  }
                });

                const selectedEntry =
                  equipEntries.find((e) => e.inst.uid === selectedEnchantUid) || equipEntries[0] || null;
                const preview = selectedEntry ? getEnchantPreview(selectedEntry.inst, discountMult) : null;
                const ownedMatCount = preview ? countItem(player, preview.materialId) : 0;

                const shardCount = countItem(player, 'mat_enchant_shard');
                const crystalCount = countItem(player, 'mat_enchant_crystal');
                const soulstoneCount = countItem(player, 'mat_enchant_soulstone');

                return (
                  <div className="space-y-3">
                    {/* Owned Enchanting Stones & Drop Rate Guide */}
                    <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded bg-[#16120e] border border-cyan-900/50 text-[11px]">
                      <div className="flex flex-wrap items-center gap-3">
                        <span className="flex items-center gap-1 text-sky-300 font-mono-num">
                          <img src={getSpriteDataUrl('icon_enchant_shard')} alt="Shard" className="w-4 h-4 pixelated" />
                          Runestone Shard: <b>{shardCount}</b>
                        </span>
                        <span className="flex items-center gap-1 text-purple-300 font-mono-num">
                          <img src={getSpriteDataUrl('icon_enchant_crystal')} alt="Crystal" className="w-4 h-4 pixelated" />
                          Aether Crystal: <b>{crystalCount}</b>
                        </span>
                        <span className="flex items-center gap-1 text-amber-300 font-mono-num">
                          <img src={getSpriteDataUrl('icon_enchant_soulstone')} alt="Soulstone" className="w-4 h-4 pixelated" />
                          Celestial Soulstone: <b>{soulstoneCount}</b>
                        </span>
                      </div>
                      <span className="text-[10px] text-[#a7957b]">
                        Drop Rate: Mob 2–4% · Mini-Boss 10–15% · Boss 20–25%
                      </span>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {/* Equipment Selector */}
                      <div className="space-y-1.5">
                        <div className="text-xs font-semibold text-[#c8b392]">
                          Select Equipment ({equipEntries.length})
                        </div>
                        <div className="space-y-1.5 max-h-64 overflow-y-auto pr-1">
                          {equipEntries.length === 0 && (
                            <div className="p-4 rounded bg-[#1a140f] border border-[#2d2319] text-xs text-[#8a7962]">
                              No weapons, armor, or accessories available to enchant.
                            </div>
                          )}
                          {equipEntries.map(({ inst, equipped, slotLabel }) => {
                            const tpl = ITEM_TEMPLATES[inst.templateId];
                            if (!tpl) return null;
                            const isSel = selectedEntry?.inst.uid === inst.uid;
                            const enchLv = inst.enchantLevel || 0;
                            return (
                              <button
                                key={inst.uid}
                                onClick={() => {
                                  audio.uiClick();
                                  setSelectedEnchantUid(inst.uid);
                                }}
                                className={`w-full flex items-center justify-between gap-2 p-2 rounded border text-left cursor-pointer transition ${
                                  isSel
                                    ? 'bg-[#251d14] border-cyan-400/80'
                                    : 'bg-[#18120d] border-[#30251a] hover:bg-[#221a12]'
                                }`}
                              >
                                <div className="flex items-center gap-2 min-w-0">
                                  <img src={getSpriteDataUrl(tpl.spriteKey)} alt={inst.name} className="w-7 h-7 pixelated shrink-0" />
                                  <div className="min-w-0">
                                    <div className="flex items-center gap-1.5">
                                      <span className="text-xs font-bold truncate" style={{ color: RARITY_CONFIG[inst.rarity].color }}>
                                        {inst.name}
                                      </span>
                                      {enchLv > 0 && (
                                        <span className="text-[10px] font-mono-num font-bold text-cyan-300">+{enchLv}</span>
                                      )}
                                    </div>
                                    <div className="text-[10px] text-[#9b896f]">
                                      {equipped ? `Equipped (${slotLabel})` : 'In Backpack'}
                                    </div>
                                  </div>
                                </div>
                                <span className="text-[10px] font-mono-num text-cyan-300 shrink-0">
                                  +{enchLv}/{MAX_ENCHANT_LEVEL}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      {/* Enchanting Anvil Preview */}
                      <div className="p-3.5 rounded bg-[#18120e] border border-[#3d3022] space-y-3">
                        {!selectedEntry || !preview ? (
                          <div className="text-xs text-[#8a7962] py-10 text-center">
                            Choose a piece of equipment on the left to inspect its enchantment bonuses.
                          </div>
                        ) : (
                          <>
                            <div className="flex items-center justify-between gap-2 border-b border-[#2e2318] pb-2">
                              <div>
                                <div className="text-sm font-bold text-[#f7ebd4]">
                                  {selectedEntry.inst.name}{' '}
                                  <span className="font-mono-num text-cyan-300">
                                    +{preview.currentLevel}
                                    {preview.canEnchant ? ` → +${preview.nextLevel}` : ' (MAX)'}
                                  </span>
                                </div>
                                <div className="text-[10px] text-[#9b896f]">
                                  Safe Enchant: failed attempts never break or downgrade your gear.
                                </div>
                              </div>
                              <span className="font-mono-num text-xs text-amber-300 shrink-0">
                                Gold: {player.gold}G
                              </span>
                            </div>

                            {preview.canEnchant ? (
                              <>
                                <div className="space-y-1 text-xs">
                                  <div className="text-[11px] font-semibold text-cyan-300">Next Level Stat Gains:</div>
                                  <div className="flex flex-wrap gap-2 font-mono-num text-[11px] text-emerald-300">
                                    {preview.gainAtk > 0 && <span>+{preview.gainAtk} ATK</span>}
                                    {preview.gainMag > 0 && <span>+{preview.gainMag} MAG</span>}
                                    {preview.gainDef > 0 && <span>+{preview.gainDef} DEF</span>}
                                    {preview.gainCrit > 0 && <span>+{preview.gainCrit}% CRIT</span>}
                                    {preview.gainCritDmg > 0 && <span>+{preview.gainCritDmg}% CDMG</span>}
                                    {preview.gainMaxHp > 0 && <span>+{preview.gainMaxHp} Max HP</span>}
                                    {preview.gainMaxMp > 0 && <span>+{preview.gainMaxMp} Max MP</span>}
                                  </div>
                                </div>

                                <div className="space-y-1.5 text-xs bg-[#120e0a] p-2.5 rounded border border-[#2a2016]">
                                  <div className="flex items-center justify-between">
                                    <span className="text-[#b8a58a]">Material Required</span>
                                    <span className={`font-mono-num font-bold ${ownedMatCount >= preview.materialQty ? 'text-cyan-300' : 'text-rose-400'}`}>
                                      {preview.materialName} ({ownedMatCount}/{preview.materialQty})
                                    </span>
                                  </div>
                                  <div className="flex items-center justify-between">
                                    <span className="text-[#b8a58a]">Forge Fee</span>
                                    <span className={`font-mono-num font-bold ${player.gold >= preview.goldCost ? 'text-amber-300' : 'text-rose-400'}`}>
                                      {preview.goldCost} Gold
                                    </span>
                                  </div>
                                  <div className="flex items-center justify-between">
                                    <span className="text-[#b8a58a]">Success Rate</span>
                                    <span className="font-mono-num font-bold text-emerald-300">
                                      {preview.successRate}%
                                    </span>
                                  </div>
                                </div>

                                <button
                                  onClick={() => {
                                    const res = enchantEquipmentItem(player, world, selectedEntry.inst.uid, discountMult);
                                    setNpcNotice(res.msg);
                                    onMutate();
                                  }}
                                  disabled={ownedMatCount < preview.materialQty || player.gold < preview.goldCost}
                                  className={`w-full py-2 rounded text-xs font-bold transition ${
                                    ownedMatCount >= preview.materialQty && player.gold >= preview.goldCost
                                      ? 'bg-cyan-500 hover:bg-cyan-400 text-stone-950 cursor-pointer'
                                      : 'bg-[#261e16] text-[#7c6d58] border border-[#382b1e] cursor-not-allowed'
                                  }`}
                                >
                                  Enchant to +{preview.nextLevel} ({preview.successRate}%)
                                </button>
                              </>
                            ) : (
                              <div className="p-3 rounded bg-emerald-950/35 border border-emerald-700/50 text-xs text-emerald-300 font-semibold text-center">
                                Maximum Enchantment (+{MAX_ENCHANT_LEVEL}) Reached!
                              </div>
                            )}
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })()}

              {/* Merchant, Equipment Merchant, Tavern Keeper & Blacksmith Shops with Category Filtering */}
              {(activeNpc.role === 'merchant' ||
                activeNpc.role === 'equip_merchant' ||
                activeNpc.role === 'tavern_keeper' ||
                (activeNpc.role === 'blacksmith' && blacksmithTab === 'trade')) && (() => {
                const rawStock =
                  activeNpc.role === 'merchant'
                    ? MERCHANT_SHOP_STOCK
                    : activeNpc.role === 'equip_merchant'
                      ? EQUIPMENT_MERCHANT_STOCK
                      : activeNpc.role === 'tavern_keeper'
                        ? TAVERN_MENU_STOCK
                        : BLACKSMITH_SHOP_STOCK;

                const availableBuyTabs = ITEM_FILTER_TABS.filter((tab) => {
                  if (tab.key === 'all') return true;
                  return rawStock.some((id) => {
                    const t = ITEM_TEMPLATES[id];
                    return t ? getItemFilterBucket(t.category) === tab.key : false;
                  });
                });

                const hasEquipInStock = rawStock.some((id) => {
                  const t = ITEM_TEMPLATES[id];
                  return t ? ['weapon', 'subWeapon', 'helm', 'armor', 'boots', 'accessory'].includes(t.category) : false;
                });

                const buyQ = shopBuySearch.trim().toLowerCase();
                const filteredStock = rawStock
                  .filter((id) => {
                    const t = ITEM_TEMPLATES[id];
                    if (!t) return false;
                    if (shopBuyCategory !== 'all' && getItemFilterBucket(t.category) !== shopBuyCategory) return false;
                    if (hasEquipInStock && shopBuyLevel !== 'all' && !matchesLevelBracket(t.minLevel, shopBuyLevel)) return false;
                    if (hasEquipInStock && shopBuyJobFilter !== 'all') {
                      const targetJob = shopBuyJobFilter === 'mine' ? player.activeJob : shopBuyJobFilter;
                      if (!isTemplateJobCompatible(targetJob, t)) return false;
                    }
                    if (hasEquipInStock && shopBuyEquipableOnly) {
                      const isEq = ['weapon', 'subWeapon', 'helm', 'armor', 'boots', 'accessory'].includes(t.category);
                      if (isEq && !checkGearRequirements(player, t).ok) return false;
                    }
                    if (buyQ && !t.name.toLowerCase().includes(buyQ) && !t.description.toLowerCase().includes(buyQ)) return false;
                    return true;
                  })
                  .sort((aId, bId) => {
                    if (shopBuySort === 'default') return 0;
                    const ta = ITEM_TEMPLATES[aId];
                    const tb = ITEM_TEMPLATES[bId];
                    if (!ta || !tb) return 0;
                    if (shopBuySort === 'level_asc') return (ta.minLevel || 0) - (tb.minLevel || 0) || ta.baseValue - tb.baseValue;
                    if (shopBuySort === 'level_desc') return (tb.minLevel || 0) - (ta.minLevel || 0) || tb.baseValue - ta.baseValue;
                    if (shopBuySort === 'price_asc') return ta.baseValue - tb.baseValue;
                    if (shopBuySort === 'price_desc') return tb.baseValue - ta.baseValue;
                    return 0;
                  });

                const sellQ = shopSellSearch.trim().toLowerCase();
                const filteredSell = player.inventory
                  .filter((inst) => {
                    const t = ITEM_TEMPLATES[inst.templateId];
                    if (!t) return false;
                    if (shopSellCategory !== 'all' && getItemFilterBucket(t.category) !== shopSellCategory) return false;
                    if (shopSellRarity !== 'all' && inst.rarity !== shopSellRarity) return false;
                    if (sellQ && !inst.name.toLowerCase().includes(sellQ) && !t.description.toLowerCase().includes(sellQ)) return false;
                    return true;
                  })
                  .sort((a, b) => {
                    if (shopSellSort === 'default') return 0;
                    const ta = ITEM_TEMPLATES[a.templateId];
                    const tb = ITEM_TEMPLATES[b.templateId];
                    if (!ta || !tb) return 0;
                    if (shopSellSort === 'price_desc') return tb.baseValue - ta.baseValue;
                    if (shopSellSort === 'price_asc') return ta.baseValue - tb.baseValue;
                    if (shopSellSort === 'level_desc') return (tb.minLevel || 0) - (ta.minLevel || 0);
                    if (shopSellSort === 'rarity_desc') return (RARITY_SORT_RANK[b.rarity] || 0) - (RARITY_SORT_RANK[a.rarity] || 0);
                    return 0;
                  });

                return (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {/* Buy Catalog */}
                    <div className="space-y-2">
                      <div className="flex items-center justify-between text-xs font-semibold text-[#c8b392]">
                        <span>
                          {activeNpc.role === 'equip_merchant'
                            ? 'Armory & Sub-Weapons (Lv. 1–50)'
                            : activeNpc.role === 'tavern_keeper'
                              ? 'Golden Hearth Food & Ale Menu'
                              : activeNpc.role === 'blacksmith'
                                ? 'Blacksmith Weapons (Lv. 1–50)'
                                : 'Available Wares'}
                        </span>
                        <span className="font-mono-num text-amber-300">Gold: {player.gold}G</span>
                      </div>

                      {/* Buy Search + Level + Job + Equipable + Sort Bar */}
                      <div className="flex flex-wrap items-center gap-1.5 bg-[#15100c] border border-[#2e2318] rounded p-1.5">
                        <div className="relative flex-1 min-w-[115px]">
                          <Search className="w-3 h-3 text-[#8a7962] absolute left-2 top-1/2 -translate-y-1/2 pointer-events-none" />
                          <input
                            type="text"
                            value={shopBuySearch}
                            onChange={(e) => setShopBuySearch(e.target.value)}
                            placeholder="Search shop..."
                            className="w-full pl-6 pr-2 py-1 text-[11px] bg-[#1e1711] border border-[#362a1e] rounded text-[#f3e6cf] placeholder-[#7a6955] focus:outline-none focus:border-[#d4a24c]"
                          />
                        </div>
                        {hasEquipInStock && (
                          <select
                            value={shopBuyLevel}
                            onChange={(e) => setShopBuyLevel(e.target.value as ItemLevelBracket)}
                            title="Filter by Level Tier"
                            className="px-1.5 py-1 text-[10px] bg-[#1e1711] border border-[#362a1e] rounded text-[#e2d3ba] cursor-pointer focus:outline-none focus:border-[#d4a24c]"
                          >
                            <option value="all">All Lv</option>
                            <option value="1-5">Lv.1–5</option>
                            <option value="10-15">Lv.10–15</option>
                            <option value="20-30">Lv.20–30</option>
                            <option value="35-50">Lv.35–50</option>
                          </select>
                        )}
                        <select
                          value={shopBuySort}
                          onChange={(e) => setShopBuySort(e.target.value as ItemSortMode)}
                          title="Sort Wares"
                          className="px-1.5 py-1 text-[10px] bg-[#1e1711] border border-[#362a1e] rounded text-[#e2d3ba] cursor-pointer focus:outline-none focus:border-[#d4a24c]"
                        >
                          <option value="level_asc">Lv ↑</option>
                          <option value="level_desc">Lv ↓</option>
                          <option value="price_asc">Price ↑</option>
                          <option value="price_desc">Price ↓</option>
                        </select>
                        {hasEquipInStock && (
                          <>
                            <select
                              value={shopBuyJobFilter}
                              onChange={(e) => {
                                audio.uiClick();
                                setShopBuyJobFilter(e.target.value as 'all' | 'mine' | JobId);
                              }}
                              title="Filter Shop Gear by Job"
                              className={`px-1.5 py-1 text-[10px] rounded border cursor-pointer focus:outline-none focus:border-[#d4a24c] ${
                                shopBuyJobFilter !== 'all'
                                  ? 'bg-emerald-950/70 border-emerald-500/70 text-emerald-100'
                                  : 'bg-[#1e1711] border-[#362a1e] text-[#e2d3ba]'
                              }`}
                            >
                              <option value="all">All Jobs</option>
                              <option value="mine">My Job ({activeJob.name})</option>
                              {JOB_LIST.map((j) => (
                                <option key={j.id} value={j.id}>
                                  For: {j.name}
                                </option>
                              ))}
                            </select>
                            <button
                              type="button"
                              onClick={() => {
                                audio.uiClick();
                                setShopBuyEquipableOnly((v) => !v);
                              }}
                              className={`px-2 py-1 text-[10px] font-semibold rounded border cursor-pointer whitespace-nowrap ${
                                shopBuyEquipableOnly
                                  ? 'bg-sky-900/70 border-sky-400 text-sky-100'
                                  : 'bg-[#1e1711] border-[#362a1e] text-[#bfb097] hover:border-[#6e5538]'
                              }`}
                            >
                              Usable Now
                            </button>
                          </>
                        )}
                      </div>

                      {/* Buy Category Filter Bar */}
                      <div className="flex flex-wrap gap-1 pb-1 border-b border-[#2e2318]">
                        {availableBuyTabs.map((tab) => {
                          const cnt =
                            tab.key === 'all'
                              ? rawStock.length
                              : rawStock.filter((id) => {
                                  const t = ITEM_TEMPLATES[id];
                                  return t ? getItemFilterBucket(t.category) === tab.key : false;
                                }).length;
                          const active = shopBuyCategory === tab.key;
                          return (
                            <button
                              key={tab.key}
                              onClick={() => {
                                audio.uiClick();
                                setShopBuyCategory(tab.key);
                              }}
                              className={`px-2 py-0.5 text-[10px] font-semibold rounded border cursor-pointer transition-colors ${
                                active
                                  ? 'bg-[#c88d32] border-[#e6b35a] text-[#140f0a]'
                                  : 'bg-[#1a140f] border-[#31261b] text-[#bfb097] hover:bg-[#261d15]'
                              }`}
                            >
                              {tab.label} ({cnt})
                            </button>
                          );
                        })}
                      </div>

                      <div className="space-y-1.5 max-h-72 overflow-y-auto pr-1">
                        {filteredStock.length === 0 && (
                          <div className="text-xs text-[#8a7962] py-8 text-center">
                            No wares match your current filters.
                          </div>
                        )}
                        {filteredStock.map((id) => {
                          const tpl = ITEM_TEMPLATES[id];
                          if (!tpl) return null;
                          const price = Math.max(1, Math.round(tpl.baseValue * discountMult));
                          const isEquip = ['weapon', 'subWeapon', 'helm', 'armor', 'boots', 'accessory'].includes(tpl.category);
                          const isBag = tpl.category === 'bag';
                          const reqCheck = isEquip || isBag ? checkGearRequirements(player, tpl) : null;
                          const reqOk = !reqCheck || reqCheck.ok;
                          const wAff = tpl.weaponType ? getWeaponAffinity(player.activeJob, tpl.weaponType) : null;
                          const wProf = tpl.category === 'weapon' && tpl.weaponType ? getWeaponCombatProfile(tpl.weaponType) : null;
                          const twoHandMult = wProf && wProf.twoHandPowerPct > 0 ? 1 + wProf.twoHandPowerPct / 100 : 1;
                          const shopAtk = tpl.atk ? Math.round(tpl.atk * twoHandMult) : 0;
                          const shopMag = tpl.mag ? Math.round(tpl.mag * twoHandMult) : 0;
                          const aAff = !tpl.weaponType && !isBag && (tpl.armorClass || tpl.recommendedJobs) ? getArmorAffinity(player.activeJob, tpl.armorClass, tpl.recommendedJobs) : null;
                          return (
                            <div
                              key={id}
                              className={`flex items-center justify-between gap-2 p-2 rounded border ${
                                reqOk
                                  ? 'bg-[#1b1510] border-[#30251a]'
                                  : 'bg-[#140f0c] border-[#292017] opacity-80'
                              }`}
                            >
                              <div className="flex items-center gap-2 min-w-0">
                                <img src={getSpriteDataUrl(tpl.spriteKey)} alt={tpl.name} className="w-7 h-7 pixelated shrink-0" />
                                <div className="min-w-0">
                                  <div className="flex items-center gap-1.5 flex-wrap">
                                    <span className="text-xs font-bold truncate" style={{ color: RARITY_CONFIG[tpl.rarity].color }}>
                                      {tpl.name}
                                    </span>
                                    {tpl.category === 'weapon' && tpl.weaponType && (
                                      <span
                                        className={`text-[9px] font-mono-num font-bold px-1 rounded border ${
                                          getWeaponHandedness(tpl.weaponType, tpl.handed) === '2H'
                                            ? 'bg-amber-950/60 border-amber-700/60 text-amber-300'
                                            : 'bg-sky-950/60 border-sky-700/60 text-sky-300'
                                        }`}
                                      >
                                        {getWeaponHandedness(tpl.weaponType, tpl.handed)}
                                      </span>
                                    )}
                                    {isBag && tpl.bagSlots && (
                                      <span className="text-[10px] font-mono-num font-bold px-1.5 py-0.5 rounded bg-emerald-950/70 border border-emerald-700/60 text-emerald-300">
                                        {tpl.bagSlots} Slots
                                      </span>
                                    )}
                                    {(isEquip || isBag) && reqCheck && (
                                      <span className="text-[10px] font-mono-num flex items-center gap-1">
                                        <span className={reqCheck.baseLvOk ? 'text-[#b8a58a]' : 'text-rose-400 font-semibold'}>
                                          Base Lv.{reqCheck.reqBaseLv}
                                        </span>
                                        {reqCheck.reqSkillLv > 1 && (
                                          <span className={reqCheck.skillLvOk ? 'text-[#b8a58a]' : 'text-rose-400 font-semibold'}>
                                            · {reqCheck.skillLabel === 'JLv' ? `JLv.${reqCheck.reqSkillLv}` : `${reqCheck.skillLabel}${reqCheck.reqSkillLv}`}
                                          </span>
                                        )}
                                      </span>
                                    )}
                                  </div>
                                  {isEquip ? (
                                    <div className="text-[10px] font-mono-num text-[#c7b599] flex flex-wrap gap-x-1.5">
                                      {shopAtk > 0 ? <span>ATK+{shopAtk}</span> : null}
                                      {shopMag > 0 ? <span>MAG+{shopMag}</span> : null}
                                      {tpl.def ? <span>DEF+{tpl.def}</span> : null}
                                      {tpl.maxHp ? <span>HP+{tpl.maxHp}</span> : null}
                                      {tpl.maxMp ? <span>MP+{tpl.maxMp}</span> : null}
                                      {tpl.guardRate ? <span className="text-sky-300">BLK {tpl.guardRate}%</span> : null}
                                      {tpl.followUpChance ? <span className="text-amber-300">F-UP {tpl.followUpChance}%</span> : null}
                                      {wProf && (
                                        <span className="text-[#a8977e]">
                                          · {wProf.isRanged ? `Rng ${wProf.reach.toFixed(1)}` : `Rch ${wProf.reach.toFixed(1)} · ${wProf.arcDeg}°`} · {wProf.baseCooldownSec.toFixed(2)}s
                                          {wProf.speedModifier !== 0 ? ` · ${wProf.speedModifier > 0 ? `+${wProf.speedModifier}` : wProf.speedModifier} SPD` : ''}
                                        </span>
                                      )}
                                      <span className="text-amber-300/90">Gacha Roll</span>
                                    </div>
                                  ) : isBag ? (
                                    <div className="text-[10px] font-mono-num text-emerald-300/90 flex flex-wrap gap-x-1.5">
                                      <span>Capacity: {tpl.bagSlots} Slots</span>
                                      <span className="text-[#9c8a70]">· Max 30/stack</span>
                                      <span className={reqOk ? 'text-[#b8a58a]' : 'text-rose-400 font-semibold'}>
                                        · {reqOk ? 'Unlocked' : `Requires Base Lv.${reqCheck?.reqBaseLv}`}
                                      </span>
                                    </div>
                                  ) : (
                                    <div className="text-[10px] text-[#9c8a70] truncate">{tpl.description}</div>
                                  )}
                                  {tpl.category === 'subWeapon' && tpl.allowedJobs && (
                                    <div className="text-[10px] text-cyan-300">
                                      Sub-Weapon · {tpl.allowedJobs.map((jId) => JOBS[jId]?.name).join('/')}
                                      {tpl.followUpSpecial ? ` · ${tpl.followUpSpecial.replace(/_/g, ' ').toUpperCase()}` : ''}
                                    </div>
                                  )}
                                  {wAff && (
                                    <div className={`text-[10px] ${wAff.status === 'penalty' ? 'text-rose-400' : 'text-emerald-400'}`}>
                                      {WEAPON_TYPE_LABELS[tpl.weaponType!]} · {wAff.status === 'penalty' ? 'Job Penalty' : 'Compatible'}
                                      {wProf && wProf.twoHandPowerPct > 0 ? ` · 2H +${wProf.twoHandPowerPct}% Base Power` : ''}
                                    </div>
                                  )}
                                  {aAff && tpl.armorClass && (
                                    <div className="text-[10px] space-y-0.5">
                                      <div className={aAff.canEquip ? 'text-sky-300' : 'text-rose-400 font-semibold'}>
                                        {ARMOR_CLASS_LABELS[tpl.armorClass]} · {aAff.classTrait}
                                        {aAff.canEquip ? ' · Compatible' : ` · Locked (For: ${aAff.suitedLabel})`}
                                      </div>
                                      <div className="text-[#9c8a70]">{aAff.classDescription}</div>
                                    </div>
                                  )}
                                </div>
                              </div>
                              <button
                                disabled={!reqOk}
                                title={reqCheck?.reason || `Buy for ${price} Gold`}
                                onClick={() => buyItem(id)}
                                className={`px-2.5 py-1 text-xs font-bold rounded shrink-0 font-mono-num whitespace-nowrap flex items-center gap-1 ${
                                  reqOk
                                    ? 'bg-[#c88d32] hover:bg-[#dba142] text-[#140f0a] cursor-pointer'
                                    : 'bg-[#251d15] text-rose-400/90 border border-rose-900/50 cursor-not-allowed'
                                }`}
                              >
                                {!reqOk && <Lock className="w-3 h-3 shrink-0" />}
                                {reqOk ? `${price}G` : `Need ${reqCheck?.missingLabel || 'Lv'}`}
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    {/* Sell Inventory with Search, Category, Rarity & Sort Filter Bar */}
                    <div className="space-y-2">
                      <div className="flex items-center justify-between text-xs font-semibold text-[#c8b392]">
                        <span>Sell Equipment &amp; Items</span>
                        <span className="font-mono-num text-[11px] text-[#9b896f]">{filteredSell.length}/{player.inventory.length} shown</span>
                      </div>

                      {/* Sell Search + Rarity + Sort Bar */}
                      <div className="flex flex-wrap items-center gap-1.5 bg-[#15100c] border border-[#2e2318] rounded p-1.5">
                        <div className="relative flex-1 min-w-[115px]">
                          <Search className="w-3 h-3 text-[#8a7962] absolute left-2 top-1/2 -translate-y-1/2 pointer-events-none" />
                          <input
                            type="text"
                            value={shopSellSearch}
                            onChange={(e) => setShopSellSearch(e.target.value)}
                            placeholder="Search bag..."
                            className="w-full pl-6 pr-2 py-1 text-[11px] bg-[#1e1711] border border-[#362a1e] rounded text-[#f3e6cf] placeholder-[#7a6955] focus:outline-none focus:border-[#d4a24c]"
                          />
                        </div>
                        <select
                          value={shopSellRarity}
                          onChange={(e) => setShopSellRarity(e.target.value as ItemRarityFilter)}
                          title="Filter Sellable Rarity"
                          className="px-1.5 py-1 text-[10px] bg-[#1e1711] border border-[#362a1e] rounded text-[#e2d3ba] cursor-pointer focus:outline-none focus:border-[#d4a24c]"
                        >
                          <option value="all">All Rarity</option>
                          <option value="common">Common</option>
                          <option value="uncommon">Uncommon</option>
                          <option value="rare">Rare</option>
                          <option value="epic">Epic</option>
                          <option value="legendary">Legendary</option>
                        </select>
                        <select
                          value={shopSellSort}
                          onChange={(e) => setShopSellSort(e.target.value as ItemSortMode)}
                          title="Sort Bag"
                          className="px-1.5 py-1 text-[10px] bg-[#1e1711] border border-[#362a1e] rounded text-[#e2d3ba] cursor-pointer focus:outline-none focus:border-[#d4a24c]"
                        >
                          <option value="default">Sort: Bag</option>
                          <option value="price_desc">Price ↓</option>
                          <option value="price_asc">Price ↑</option>
                          <option value="rarity_desc">Rarity ↓</option>
                          <option value="level_desc">Lv ↓</option>
                        </select>
                      </div>

                      <div className="flex flex-wrap gap-1 pb-1 border-b border-[#2e2318]">
                        {ITEM_FILTER_TABS.map((tab) => {
                          const cnt =
                            tab.key === 'all'
                              ? player.inventory.length
                              : player.inventory.filter((inst) => {
                                  const t = ITEM_TEMPLATES[inst.templateId];
                                  return t ? getItemFilterBucket(t.category) === tab.key : false;
                                }).length;
                          if (tab.key !== 'all' && cnt === 0 && shopSellCategory !== tab.key) return null;
                          const active = shopSellCategory === tab.key;
                          return (
                            <button
                              key={tab.key}
                              onClick={() => {
                                audio.uiClick();
                                setShopSellCategory(tab.key);
                              }}
                              className={`px-2 py-0.5 text-[10px] font-semibold rounded border cursor-pointer transition-colors ${
                                active
                                  ? 'bg-[#c88d32] border-[#e6b35a] text-[#140f0a]'
                                  : 'bg-[#1a140f] border-[#31261b] text-[#bfb097] hover:bg-[#261d15]'
                              }`}
                            >
                              {tab.label} ({cnt})
                            </button>
                          );
                        })}
                      </div>

                      <div className="space-y-1.5 max-h-72 overflow-y-auto pr-1">
                        {filteredSell.length === 0 && (
                          <div className="text-xs text-[#8a7962] py-6 text-center">
                            {player.inventory.length === 0
                              ? 'Backpack is empty.'
                              : 'No sellable items match your active filters.'}
                          </div>
                        )}
                        {filteredSell.map((inst) => {
                          const tpl = ITEM_TEMPLATES[inst.templateId];
                          if (!tpl) return null;
                          const sellVal = Math.max(2, Math.round(tpl.baseValue * 0.45));
                          return (
                            <div
                              key={inst.uid}
                              className="flex items-center justify-between gap-2 p-2 bg-[#1a140f] border border-[#2d2319] rounded"
                            >
                              <div className="flex items-center gap-2 min-w-0">
                                <img src={getSpriteDataUrl(tpl.spriteKey)} alt={inst.name} className="w-6 h-6 pixelated shrink-0" />
                                <div className="min-w-0">
                                  <div className="text-xs truncate" style={{ color: RARITY_CONFIG[inst.rarity].color }}>
                                    {inst.name} {inst.quantity > 1 ? `x${inst.quantity}` : ''}
                                  </div>
                                  <div className="text-[10px] font-mono-num text-[#8f7d64]">
                                    {tpl.minLevel ? `Lv.${tpl.minLevel} · ` : ''}
                                    {RARITY_CONFIG[inst.rarity].label}
                                  </div>
                                </div>
                              </div>
                              <button
                                onClick={() => sellItem(inst.uid)}
                                className="px-2.5 py-1 bg-[#2a2118] hover:bg-[#3c2f21] text-amber-300 text-xs font-mono-num rounded cursor-pointer shrink-0"
                              >
                                Sell +{sellVal}G
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                );
              })()}
            </div>
          )}

          {/* === SETTINGS, CONTROLS & FULL GUIDE MODAL === */}
          {activeModal === 'settings' && (
            <div className="max-w-4xl mx-auto flex flex-col md:flex-row gap-3.5">
              {/* Structured Navigation Sidebar (Horizontal scrollable strip on narrow screens, vertical sidebar on md+) */}
              <nav className="md:w-44 shrink-0 flex md:flex-col gap-1.5 overflow-x-auto md:overflow-visible pb-2 md:pb-0 md:pr-3 border-b md:border-b-0 md:border-r border-[#33271a]">
                {(
                  [
                    { id: 'gameplay', label: 'Gameplay', icon: <Shield className="w-3.5 h-3.5 shrink-0" /> },
                    {
                      id: 'audio',
                      label: muted ? 'Audio (Muted)' : 'Audio',
                      icon: muted ? (
                        <VolumeX className="w-3.5 h-3.5 shrink-0 text-rose-400" />
                      ) : (
                        <Volume2 className="w-3.5 h-3.5 shrink-0" />
                      ),
                    },
                    { id: 'controls', label: 'Controls', icon: <Keyboard className="w-3.5 h-3.5 shrink-0" /> },
                    { id: 'guide', label: 'Guide', icon: <BookOpen className="w-3.5 h-3.5 shrink-0" /> },
                    { id: 'system', label: 'Save & Exit', icon: <Save className="w-3.5 h-3.5 shrink-0" /> },
                  ] as const
                ).map((tab) => {
                  const active = settingsTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => {
                        audio.uiClick();
                        setSettingsTab(tab.id);
                        setRebinding(null);
                        setRebindError(null);
                      }}
                      className={`flex items-center gap-2 px-3 py-2 rounded-md text-xs font-bold cursor-pointer transition-colors whitespace-nowrap text-left border ${
                        active
                          ? 'bg-[#c88d32] text-[#140f0a] border-[#f2d085]/70 shadow-sm'
                          : 'bg-[#1a140f] text-[#cbbba0] border-[#2e2318] hover:bg-[#261d15] hover:text-[#f7ebd4]'
                      }`}
                    >
                      {tab.icon}
                      <span>{tab.label}</span>
                    </button>
                  );
                })}
              </nav>

              {/* Main Content Column */}
              <div className="flex-1 min-w-0 space-y-3.5">
                {settingsNotice && (
                  <div className="flex items-center justify-between gap-2 px-3 py-2 bg-[#231b12] border border-[#6b5336] rounded-md text-xs text-amber-200">
                    <span>{settingsNotice}</span>
                    <button
                      type="button"
                      onClick={() => setSettingsNotice(null)}
                      className="text-[#b8a58a] hover:text-white cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}

                {/* SECTION 1: GAMEPLAY & AUTO-POTION */}
                {settingsTab === 'gameplay' && (
                  <div className="space-y-3.5">
                    {/* Hero Profile Banner (No Day / Turn clutter) */}
                    <div className="p-3 bg-[#17120d] border border-[#3a2d1f] rounded-lg flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-10 h-10 rounded-md bg-[#201811] border border-[#56422b] flex items-center justify-center shrink-0">
                          <img
                            src={getSpriteDataUrl(getPlayerHeroSpriteKey(player))}
                            alt={player.name}
                            className="w-7 h-8 pixelated"
                          />
                        </div>
                        <div className="min-w-0">
                          <div className="font-display font-bold text-sm text-[#f7ebd4] truncate">
                            {player.name}{' '}
                            <span className="font-sans text-xs font-semibold text-amber-300">
                              · {activeJob.name} Lv.{player.baseLevel}
                            </span>
                          </div>
                          <div className="text-[11px] text-[#a8957a] truncate mt-0.5">
                            Current Region: <span className="text-[#e6d7bd] font-medium">{world.regions[player.regionId]?.name}</span>
                          </div>
                        </div>
                      </div>
                      <div className="px-2.5 py-1 rounded bg-[#211810] border border-[#4a3722] font-mono-num text-xs text-amber-300 font-bold shrink-0">
                        {player.gold} Gold
                      </div>
                    </div>

                    {/* Auto-Potion Survival System */}
                    {(() => {
                      const ap = player.autoPotion || {
                        hpEnabled: true,
                        hpThresholdPct: 45,
                        mpEnabled: true,
                        mpThresholdPct: 35,
                        cureEnabled: true,
                      };
                      const cureOn = ap.cureEnabled !== false;
                      const updateAutoPot = (patch: Partial<typeof ap>) => {
                        player.autoPotion = { ...ap, ...patch };
                        onMutate();
                      };
                      return (
                        <div className="p-3.5 bg-[#17120d] border border-[#3a2d1f] rounded-lg space-y-3">
                          <div className="pb-2 border-b border-[#2c2218]">
                            <h4 className="font-display text-sm font-bold text-[#f7ebd4]">
                              Auto-Potion Survival
                            </h4>
                            <p className="text-[11px] text-[#9f8c72]">
                              Automatically drinks HP, MP, or Cure potions from your bag during combat.
                            </p>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                            {/* HP Auto-Potion Card */}
                            <div className="p-3 bg-[#120e0a] border border-[#2f2419] rounded-md space-y-2.5">
                              <div className="flex items-center justify-between gap-2 text-xs">
                                <span className="font-bold text-rose-300">Auto HP Potion</span>
                                <button
                                  type="button"
                                  onClick={() => {
                                    audio.uiClick();
                                    updateAutoPot({ hpEnabled: !ap.hpEnabled });
                                  }}
                                  className={`px-2.5 py-0.5 rounded text-[10.5px] font-bold cursor-pointer border transition-colors ${
                                    ap.hpEnabled
                                      ? 'bg-emerald-950/75 border-emerald-500/70 text-emerald-200'
                                      : 'bg-[#201912] border-[#423324] text-[#9e8c72]'
                                  }`}
                                >
                                  {ap.hpEnabled ? 'ON' : 'OFF'}
                                </button>
                              </div>
                              <div className="space-y-1">
                                <div className="flex items-center justify-between text-[11px]">
                                  <span className="text-[#9b896f]">Trigger threshold</span>
                                  <span className="font-mono-num font-bold text-rose-200">
                                    &le; {ap.hpThresholdPct}% HP
                                  </span>
                                </div>
                                <input
                                  type="range"
                                  min={15}
                                  max={85}
                                  step={5}
                                  disabled={!ap.hpEnabled}
                                  value={ap.hpThresholdPct}
                                  onChange={(e) => updateAutoPot({ hpThresholdPct: Number(e.target.value) })}
                                  className="w-full h-1.5 bg-[#2c2219] rounded-lg accent-rose-500 cursor-pointer disabled:opacity-35"
                                />
                              </div>
                            </div>

                            {/* MP Auto-Potion Card */}
                            <div className="p-3 bg-[#120e0a] border border-[#2f2419] rounded-md space-y-2.5">
                              <div className="flex items-center justify-between gap-2 text-xs">
                                <span className="font-bold text-sky-300">Auto MP Potion</span>
                                <button
                                  type="button"
                                  onClick={() => {
                                    audio.uiClick();
                                    updateAutoPot({ mpEnabled: !ap.mpEnabled });
                                  }}
                                  className={`px-2.5 py-0.5 rounded text-[10.5px] font-bold cursor-pointer border transition-colors ${
                                    ap.mpEnabled
                                      ? 'bg-emerald-950/75 border-emerald-500/70 text-emerald-200'
                                      : 'bg-[#201912] border-[#423324] text-[#9e8c72]'
                                  }`}
                                >
                                  {ap.mpEnabled ? 'ON' : 'OFF'}
                                </button>
                              </div>
                              <div className="space-y-1">
                                <div className="flex items-center justify-between text-[11px]">
                                  <span className="text-[#9b896f]">Trigger threshold</span>
                                  <span className="font-mono-num font-bold text-sky-200">
                                    &le; {ap.mpThresholdPct}% MP
                                  </span>
                                </div>
                                <input
                                  type="range"
                                  min={15}
                                  max={85}
                                  step={5}
                                  disabled={!ap.mpEnabled}
                                  value={ap.mpThresholdPct}
                                  onChange={(e) => updateAutoPot({ mpThresholdPct: Number(e.target.value) })}
                                  className="w-full h-1.5 bg-[#2c2219] rounded-lg accent-sky-500 cursor-pointer disabled:opacity-35"
                                />
                              </div>
                            </div>
                          </div>

                          {/* Auto-Cleanse / Debuff Cure Row */}
                          <div className="p-3 bg-[#120e0a] border border-[#2f2419] rounded-md flex items-center justify-between gap-3">
                            <div className="min-w-0">
                              <div className="text-xs font-bold text-emerald-300">
                                Auto Debuff Cure (Antidote / Salve)
                              </div>
                              <div className="text-[11px] text-[#9f8c72] mt-0.5">
                                Automatically cures Poison, Burn, Bleed, Curse, or Slow if you carry matching potions.
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                audio.uiClick();
                                updateAutoPot({ cureEnabled: !cureOn });
                              }}
                              className={`px-3 py-1 rounded text-[11px] font-bold cursor-pointer border transition-colors shrink-0 ${
                                cureOn
                                  ? 'bg-emerald-950/75 border-emerald-500/70 text-emerald-200'
                                  : 'bg-[#201912] border-[#423324] text-[#9e8c72]'
                              }`}
                            >
                              {cureOn ? 'ON' : 'OFF'}
                            </button>
                          </div>
                        </div>
                      );
                    })()}
                  </div>
                )}

                {/* SECTION 2: AUDIO MIXER */}
                {settingsTab === 'audio' && (
                  <div className="space-y-3">
                    <AudioSettingsPanel />
                  </div>
                )}

                {/* SECTION 3: CONTROLS & KEYBINDS */}
                {settingsTab === 'controls' && (
                  <div className="space-y-3.5">
                    <div className="flex flex-wrap items-center justify-between gap-2 p-3 bg-[#17120d] border border-[#3a2d1f] rounded-lg text-[11px] text-[#cbbba0]">
                      <div className="space-y-0.5">
                        <div>
                          <strong className="text-amber-300">Desktop:</strong> Left-Click attacks ·{' '}
                          <strong className="text-emerald-300">SPACE</strong> interacts · Click any key below to rebind.
                        </div>
                        <div className="text-[#9f8c72]">
                          <strong className="text-[#e6d7bd]">Mobile Landscape:</strong> Left Joystick &amp; Potions · Right ATK, 4-Skill Revolver (swipe up/down across 3 sets), Dash &amp; Sub-Weapon.
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          onResetKeybinds();
                          setRebinding(null);
                          setRebindError(null);
                          setSettingsNotice('Controls reset to default layout.');
                        }}
                        className="px-3 py-1.5 rounded-md bg-[#2a2016] hover:bg-[#3a2b1c] border border-[#5a4326] text-amber-200 font-semibold cursor-pointer shrink-0"
                      >
                        Reset Defaults
                      </button>
                    </div>

                  {rebindError && (
                    <div className="px-3 py-2 bg-rose-950/60 border border-rose-700/70 rounded text-xs text-rose-200 font-semibold">
                      {rebindError}
                    </div>
                  )}

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {/* Overworld Controls */}
                    <div className="space-y-1.5">
                      <div className="text-xs font-bold uppercase tracking-wider text-amber-300 pb-1 border-b border-[#34271b]">
                        Overworld Controls
                      </div>
                      <div className="space-y-1 max-h-72 overflow-y-auto pr-1">
                        {OVERWORLD_ACTION_META.map((item) => {
                          const isListening = rebinding?.context === 'overworld' && rebinding.action === item.action;
                          const code = keybinds.overworld[item.action];
                          return (
                            <div
                              key={item.action}
                              className="flex items-center justify-between gap-2 px-2.5 py-1.5 bg-[#19130e] border border-[#2f2419] rounded text-xs"
                            >
                              <span className="text-[#e6d7bd] truncate">{item.label}</span>
                              <button
                                onClick={() => {
                                  setRebindError(null);
                                  setRebinding(isListening ? null : { context: 'overworld', action: item.action });
                                }}
                                className={`min-w-[82px] px-2 py-1 rounded font-mono-num text-[11px] font-bold border cursor-pointer transition ${
                                  isListening
                                    ? 'bg-amber-500 text-stone-950 border-amber-300 animate-pulse'
                                    : 'bg-[#261d14] hover:bg-[#36291c] text-amber-200 border-[#5a4326]'
                                }`}
                              >
                                {isListening ? 'Press Key...' : formatKeyCode(code)}
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    {/* Battle Controls */}
                    <div className="space-y-1.5">
                      <div className="text-xs font-bold uppercase tracking-wider text-rose-300 pb-1 border-b border-[#34271b]">
                        Battle Controls
                      </div>
                      <div className="space-y-1 max-h-72 overflow-y-auto pr-1">
                        {BATTLE_ACTION_META.map((item) => {
                          const isListening = rebinding?.context === 'battle' && rebinding.action === item.action;
                          const code = keybinds.battle[item.action];
                          return (
                            <div
                              key={item.action}
                              className="flex items-center justify-between gap-2 px-2.5 py-1.5 bg-[#19130e] border border-[#2f2419] rounded text-xs"
                            >
                              <span className="text-[#e6d7bd] truncate">{item.label}</span>
                              <button
                                onClick={() => {
                                  setRebindError(null);
                                  setRebinding(isListening ? null : { context: 'battle', action: item.action });
                                }}
                                className={`min-w-[82px] px-2 py-1 rounded font-mono-num text-[11px] font-bold border cursor-pointer transition ${
                                  isListening
                                    ? 'bg-amber-500 text-stone-950 border-amber-300 animate-pulse'
                                    : 'bg-[#261d14] hover:bg-[#36291c] text-amber-200 border-[#5a4326]'
                                }`}
                              >
                                {isListening ? 'Press Key...' : formatKeyCode(code)}
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 3: COMPLETE GUIDE & TUTORIAL REPLAY */}
              {settingsTab === 'guide' && (
                <div className="space-y-3.5 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2 p-3 bg-[#1d1610] border border-[#5a4326] rounded">
                    <div>
                      <div className="font-bold text-amber-200">Interactive Tutorials</div>
                      <div className="text-[11px] text-[#b4a186]">
                        Replay the guided first-time popups whenever you want a quick refresher.
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => {
                          onClose();
                          onReplayTutorial('overworld');
                        }}
                        className="px-3 py-1.5 rounded bg-[#2a2016] hover:bg-[#3a2b1c] border border-[#6b5336] text-amber-200 font-semibold cursor-pointer"
                      >
                        Overworld Guide
                      </button>
                      <button
                        onClick={() => {
                          onClose();
                          onReplayTutorial('battle');
                        }}
                        className="px-3 py-1.5 rounded bg-[#2a1919] hover:bg-[#3d2323] border border-rose-800/70 text-rose-200 font-semibold cursor-pointer"
                      >
                        Battle Guide
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-72 overflow-y-auto pr-1">
                    <div className="p-3 rounded bg-[#18130e] border border-[#32261a] space-y-1">
                      <div className="font-bold text-amber-300">1. Exploration &amp; Survival</div>
                      <p className="text-[11px] text-[#c4b299] leading-relaxed">
                        Walk step-by-step across 19 open-world zones (Lv. 1–50). Glowing rings mark harvestable ores, herbs, timber, and wild food. Keep Hunger &amp; Thirst above 25% to prevent ATK/MAG penalties, and recover naturally near Campfires or inside Valdris Village (2.5x regen).
                      </p>
                    </div>
                    <div className="p-3 rounded bg-[#18130e] border border-[#32261a] space-y-1">
                      <div className="font-bold text-rose-300">2. Real-Time Combat &amp; Block System</div>
                      <p className="text-[11px] text-[#c4b299] leading-relaxed">
                        Left-click to attack and press skill hotkeys in real time. Sub-weapons with <span className="text-sky-300 font-semibold">Block Rate</span> passively trigger a <span className="text-sky-200 font-semibold">Block (-45% DMG)</span> when hit. Bosses and Mini-Bosses carry regenerating cyan Base Shields that must be broken to damage their HP.
                      </p>
                    </div>
                    <div className="p-3 rounded bg-[#18130e] border border-[#32261a] space-y-1">
                      <div className="font-bold text-sky-300">3. Multi-Floor Dungeons</div>
                      <p className="text-[11px] text-[#c4b299] leading-relaxed">
                        7 dungeons span 10F to 50F. Every 10th floor houses a Floor Boss (mini-bosses roam randomly on non-boss floors). Stairs down stay locked until the Floor Boss falls — defeating it unlocks the stairs and spawns a free keyless Boss Victory Chest whose rarity improves on deeper floors.
                      </p>
                    </div>
                    <div className="p-3 rounded bg-[#18130e] border border-[#32261a] space-y-1">
                      <div className="font-bold text-emerald-300">4. Jobs, Skills &amp; Crafting</div>
                      <p className="text-[11px] text-[#c4b299] leading-relaxed">
                        Each Level Up grants Stat Points &amp; 1 Skill Point (up to Lv. 50). Active &amp; Passive skills scale up to Lv. 10 (unlocking the next tier requires Lv. 5 in the prior node). Craft gear, potions, and hearty meals in Crafting; forged equipment rolls bonus rarity &amp; +1-10% bonus stats.
                      </p>
                    </div>
                    <div className="sm:col-span-2 p-3 rounded bg-[#1f1212] border border-rose-900/70 space-y-1.5">
                      <div className="font-bold text-rose-300">5. Dangerous Enemy Attacks &amp; Counterplay</div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-3 gap-y-1 text-[11px] text-[#d6c2b0] leading-relaxed">
                        <p>
                          <span className="text-amber-300 font-semibold">Block &amp; Shield Mitigation:</span> Equip shields or defensive sub-weapons for <span className="text-sky-300 font-semibold">Block Rate</span> — every successful Block cuts incoming damage by <span className="text-sky-200 font-semibold">45%</span> before your active Shield absorbs the rest.
                        </p>
                        <p>
                          <span className="text-rose-300 font-semibold">Boss &amp; Elite Barrages:</span> Bosses and Elites unleash multi-projectile volleys, radial novas, and heavy charge slams. Strafe out of projectile fans and keep potions ready.
                        </p>
                        <p>
                          <span className="text-sky-300 font-semibold">Stun, Freeze &amp; Debuffs:</span> Watch for Armor Break (-DEF), Curse (-ATK/MAG), Slow, and Bleed/Poison/Burn damage over time. Keep Antidotes and healing potions slotted on your quickbar.
                        </p>
                        <p>
                          <span className="text-purple-300 font-semibold">MP Drain, Lifesteal &amp; Buffs:</span> Casters, Undead, and Bosses can drain MP, leech HP from hits, or cast ATK/DEF self-buffs. Carry potions and eliminate casters early.
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              )}

                {/* SECTION 5: SAVE, SESSION & DANGER ZONE */}
                {settingsTab === 'system' && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {/* Save & Session Card */}
                    <div className="p-3.5 bg-[#17120d] border border-[#3a2d1f] rounded-lg flex flex-col justify-between gap-3">
                      <div className="space-y-2.5">
                        <div className="pb-2 border-b border-[#2c2218]">
                          <h4 className="font-display text-sm font-bold text-[#f7ebd4]">
                            Save &amp; Session
                          </h4>
                          <p className="text-[11px] text-[#9f8c72]">
                            Progress auto-saves every 10 seconds and after battles.
                          </p>
                        </div>

                        <button
                          type="button"
                          onClick={() => {
                            onSave();
                            setSettingsNotice('Game progress saved!');
                          }}
                          className="w-full flex items-center justify-center gap-2 px-4 py-2.5 bg-[#261d13] hover:bg-[#35281a] border border-[#6b5336] rounded-md text-xs font-bold text-amber-200 cursor-pointer transition-colors"
                        >
                          <Save className="w-4 h-4 text-amber-300" />
                          Save Game Now
                        </button>
                      </div>

                      <div className="pt-2 border-t border-[#2c2218]">
                        {!confirmExit ? (
                          <button
                            type="button"
                            onClick={() => {
                              setConfirmReset(false);
                              setConfirmExit(true);
                            }}
                            className="w-full flex items-center justify-center gap-2 py-2.5 bg-[#2b1f15] hover:bg-[#3a2a1c] border border-[#805e32] text-[#f7ebd4] font-bold text-xs rounded-md cursor-pointer transition-colors"
                          >
                            <LogOut className="w-4 h-4 text-amber-400" />
                            Exit to Main Menu
                          </button>
                        ) : (
                          <div className="p-3 bg-[#221912] border border-[#8c6737] rounded-md space-y-2.5">
                            <div className="text-xs text-[#f5e7ce] font-semibold">
                              Save before returning to the Main Menu?
                            </div>
                            <div className="flex flex-wrap gap-1.5">
                              <button
                                type="button"
                                onClick={() => onExitToTitle(true)}
                                className="flex-1 py-1.5 px-2.5 bg-[#c88d32] hover:bg-[#dba142] text-[#140f0a] font-bold text-xs rounded cursor-pointer"
                              >
                                Save &amp; Exit
                              </button>
                              <button
                                type="button"
                                onClick={() => onExitToTitle(false)}
                                className="py-1.5 px-2.5 bg-[#2c1a17] hover:bg-[#3d231f] border border-rose-900/70 text-rose-300 font-semibold text-xs rounded cursor-pointer"
                              >
                                Don&apos;t Save
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmExit(false)}
                                className="py-1.5 px-2.5 bg-[#1d1711] hover:bg-[#2a2118] text-[#cbbba0] text-xs rounded cursor-pointer"
                              >
                                Cancel
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Danger Zone Card */}
                    <div className="p-3.5 bg-[#1a1110] border border-rose-950/80 rounded-lg flex flex-col justify-between gap-3">
                      <div className="space-y-1.5">
                        <div className="pb-2 border-b border-rose-950/60 flex items-center gap-1.5">
                          <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
                          <h4 className="font-display text-sm font-bold text-rose-200">
                            Danger Zone
                          </h4>
                        </div>
                        <p className="text-[11px] text-[#bfa19b] leading-relaxed">
                          Permanently erase your local save file and start fresh from Character Creation. This action cannot be undone.
                        </p>
                      </div>

                      <div>
                        {!confirmReset ? (
                          <button
                            type="button"
                            onClick={() => {
                              setConfirmExit(false);
                              setConfirmReset(true);
                            }}
                            className="w-full flex items-center justify-center gap-2 py-2.5 bg-[#261413] hover:bg-[#361b19] border border-rose-800/70 text-rose-200 font-semibold text-xs rounded-md cursor-pointer transition-colors"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                            Delete Save &amp; New Character
                          </button>
                        ) : (
                          <div className="p-3 bg-[#241211] border border-rose-700/80 rounded-md space-y-2.5">
                            <div className="text-xs text-rose-200 font-semibold">
                              Permanently delete your save and restart?
                            </div>
                            <div className="flex gap-2">
                              <button
                                type="button"
                                onClick={onStartFreshGame}
                                className="flex-1 py-1.5 px-3 bg-rose-700 hover:bg-rose-600 text-white font-bold text-xs rounded cursor-pointer"
                              >
                                Yes, Delete
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmReset(false)}
                                className="py-1.5 px-3 bg-[#1d1711] hover:bg-[#2a2118] text-[#cbbba0] text-xs rounded cursor-pointer"
                              >
                                Cancel
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                )}

                <div className="flex justify-end pt-1 border-t border-[#2c2218]">
                  <button
                    type="button"
                    onClick={onClose}
                    className="px-5 py-2 bg-[#c88d32] hover:bg-[#dba142] text-[#140f0a] font-bold text-xs rounded-md cursor-pointer transition-colors"
                  >
                    Resume Game
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* === MULTIPLAYER PARTY & ONLINE PLAYERS === */}
          {activeModal === 'party' && (() => {
            const hiredNpcs = player.allies.filter((a) => a.kind === 'party_npc');
            const partyMembers = mpParty?.members || [];
            const isLeader = !mpParty || mpParty.leaderId === mpSelfId;
            const humanCount = Math.max(1, partyMembers.length);
            const maxActiveNpcSlots = Math.max(0, MAX_PARTY_TOTAL_MEMBERS - humanCount);
            const activeNpcCount = Math.min(hiredNpcs.length, maxActiveNpcSlots);
            const totalActiveSquad = Math.min(MAX_PARTY_TOTAL_MEMBERS, humanCount + activeNpcCount);

            const sortedOnline = [...mpRemotePlayers].sort((a, b) => {
              if (a.id === focusedRemotePlayerId) return -1;
              if (b.id === focusedRemotePlayerId) return 1;
              const aSame = a.regionId === player.regionId ? 0 : 1;
              const bSame = b.regionId === player.regionId ? 0 : 1;
              if (aSame !== bSame) return aSame - bSame;
              return b.level - a.level;
            });

            const filteredChat = mpChatMessages.filter(
              (m) => m.channel === 'system' || m.channel === chatChannel
            );

            const handleSubmitChat = (e: React.FormEvent) => {
              e.preventDefault();
              if (!chatDraft.trim()) return;
              onSendChat?.(chatChannel, chatDraft.trim());
              setChatDraft('');
            };

            return (
              <div className="space-y-4">
                {/* Summary Banner */}
                <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded bg-[#1b1510] border border-[#3a2d1f] text-xs">
                  <div className="space-y-0.5">
                    <div className="font-bold text-[#f7ebd4] flex items-center gap-2">
                      <Users className="w-4 h-4 text-emerald-400" />
                      <span>
                        Active Squad: {totalActiveSquad}/{MAX_PARTY_TOTAL_MEMBERS} Members
                      </span>
                      <span className="font-mono-num text-[10px] px-1.5 py-0.5 rounded bg-[#271f17] text-emerald-300 border border-emerald-700/40">
                        {humanCount} Player{humanCount > 1 ? 's' : ''} + {activeNpcCount} NPC{activeNpcCount !== 1 ? 's' : ''}
                      </span>
                    </div>
                    <p className="text-[11px] text-[#b8a58a]">
                      Party up with up to {MAX_PARTY_TOTAL_MEMBERS} players or mix freely with hired NPC mercenaries. Party members in the same map share cooperative combat damage, heals, buffs, EXP (+10% synergy), and Gold.
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span
                      className={`px-2 py-1 rounded text-[10px] font-mono-num font-bold border whitespace-nowrap ${
                        mpConnected
                          ? 'bg-emerald-950/70 text-emerald-300 border-emerald-700/60'
                          : 'bg-amber-950/70 text-amber-300 border-amber-700/60'
                      }`}
                    >
                      {mpConnected
                        ? `${mpRemotePlayers.length + 1} Online · ${
                            mpTransportMode === 'global'
                              ? 'GLOBAL'
                              : mpTransportMode === 'sse'
                                ? 'HTTP'
                                : 'WS'
                          }`
                        : 'Connecting...'}
                    </span>
                    {mpParty && (
                      <button
                        onClick={() => onLeaveParty?.()}
                        className="px-2.5 py-1 rounded bg-rose-950/80 hover:bg-rose-900/80 border border-rose-700/60 text-rose-200 text-[11px] font-bold cursor-pointer whitespace-nowrap"
                      >
                        Leave Party
                      </button>
                    )}
                  </div>
                </div>

                {/* Quick Party Code & Direct Join Bar */}
                <div className="p-3 rounded bg-[#18130e] border border-[#3a2d1f] flex flex-wrap items-center justify-between gap-2.5 text-xs">
                  {mpParty?.code ? (
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[11px] text-[#b8a58a]">Party Code:</span>
                      <span className="px-2.5 py-1 rounded bg-[#120e0b] border border-amber-500/60 font-mono-num font-bold tracking-widest text-amber-300 text-xs select-all">
                        {mpParty.code}
                      </span>
                      <button
                        onClick={() => {
                          try {
                            navigator.clipboard?.writeText(mpParty.code || '');
                            setCopiedInvite('code');
                            window.setTimeout(() => setCopiedInvite(null), 1800);
                          } catch {
                            // ignore clipboard error
                          }
                        }}
                        className="px-2.5 py-1 rounded bg-[#271e15] hover:bg-[#36291c] border border-[#56412a] text-[#f3e6cf] text-[11px] font-semibold flex items-center gap-1 cursor-pointer whitespace-nowrap"
                      >
                        {copiedInvite === 'code' ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                        {copiedInvite === 'code' ? 'Copied' : 'Copy Code'}
                      </button>
                      <button
                        onClick={() => {
                          try {
                            const url = new URL(window.location.href);
                            url.searchParams.set('join', mpParty.code || '');
                            navigator.clipboard?.writeText(url.toString());
                            setCopiedInvite('link');
                            window.setTimeout(() => setCopiedInvite(null), 1800);
                          } catch {
                            // ignore clipboard error
                          }
                        }}
                        className="px-2.5 py-1 rounded bg-emerald-950/70 hover:bg-emerald-900/70 border border-emerald-700/60 text-emerald-200 text-[11px] font-semibold flex items-center gap-1 cursor-pointer whitespace-nowrap"
                      >
                        {copiedInvite === 'link' ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                        {copiedInvite === 'link' ? 'Link Copied' : 'Copy Invite Link'}
                      </button>
                    </div>
                  ) : (
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        disabled={!mpConnected}
                        onClick={() => onCreateParty?.()}
                        className="px-3 py-1.5 rounded bg-[#c88d32] hover:bg-[#dba142] disabled:opacity-45 text-[#140f0a] font-bold text-[11px] cursor-pointer whitespace-nowrap"
                      >
                        Create Party &amp; Code
                      </button>
                      <span className="text-[11px] text-[#9e8c72]">
                        Share your code or link so friends can join instantly.
                      </span>
                    </div>
                  )}

                  {!mpParty && (
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        if (!partyCodeDraft.trim()) return;
                        onJoinPartyCode?.(partyCodeDraft.trim());
                        setPartyCodeDraft('');
                      }}
                      className="flex items-center gap-1.5"
                    >
                      <input
                        type="text"
                        value={partyCodeDraft}
                        onChange={(e) => setPartyCodeDraft(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8))}
                        placeholder="Enter Party Code"
                        className="w-32 px-2.5 py-1 rounded bg-[#110d0a] border border-[#463625] focus:border-amber-500 focus:outline-none text-xs font-mono-num tracking-wider text-[#f7ebd4] placeholder-[#7d6c56]"
                      />
                      <button
                        type="submit"
                        disabled={!mpConnected || partyCodeDraft.trim().length < 4}
                        className="px-3 py-1 rounded bg-emerald-600 hover:bg-emerald-500 disabled:opacity-45 text-white font-bold text-[11px] cursor-pointer whitespace-nowrap"
                      >
                        Join Code
                      </button>
                    </form>
                  )}
                </div>

                {/* Pending Invites */}
                {mpIncomingInvites.length > 0 && (
                  <div className="p-3 rounded bg-emerald-950/35 border border-emerald-600/60 space-y-2">
                    <div className="text-xs font-bold text-emerald-300">Incoming Party Invites</div>
                    <div className="space-y-1.5">
                      {mpIncomingInvites.map((inv) => (
                        <div
                          key={inv.partyId}
                          className="flex flex-wrap items-center justify-between gap-2 p-2 rounded bg-[#14110e] border border-emerald-700/40 text-xs"
                        >
                          <div>
                            <span className="font-bold text-[#f7ebd4]">{inv.fromName}</span>{' '}
                            <span className="text-[#b8a58a]">
                              (Lv.{inv.fromLevel} {JOBS[inv.fromJobId]?.name || inv.fromJobId} · {inv.memberCount}/{MAX_PARTY_TOTAL_MEMBERS} Players)
                            </span>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <button
                              onClick={() => onRespondPartyInvite?.(inv.partyId, true)}
                              className="px-3 py-1 rounded bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-[11px] cursor-pointer"
                            >
                              Accept
                            </button>
                            <button
                              onClick={() => onRespondPartyInvite?.(inv.partyId, false)}
                              className="px-2.5 py-1 rounded bg-[#2a1f16] hover:bg-[#3a2a1e] text-[#cbbba0] text-[11px] cursor-pointer"
                            >
                              Decline
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  {/* Left Column: Current Mixed Party (Players + Hired NPCs) */}
                  <div className="space-y-3">
                    <div className="p-3 rounded bg-[#1a140f] border border-[#3a2d1f] space-y-2">
                      <div className="flex items-center justify-between">
                        <h3 className="text-xs font-bold uppercase tracking-wider text-emerald-300">
                          Human Party ({humanCount}/{MAX_PARTY_TOTAL_MEMBERS})
                        </h3>
                        <span className="text-[10px] text-[#9e8c72]">Click any player on map to invite</span>
                      </div>

                      {partyMembers.length <= 1 ? (
                        <div className="p-2.5 rounded bg-[#130f0b] border border-[#2a2017] text-xs text-[#b8a58a]">
                          <div className="font-semibold text-[#f3e6cf]">
                            {player.name} (Lv.{player.baseLevel} {JOBS[player.activeJob].name}) — {mpParty ? 'Waiting for teammates...' : 'Solo'}
                          </div>
                          <div className="text-[11px] mt-0.5">
                            Share your Party Code above, invite online players on the right, or mix with hired NPCs below.
                          </div>
                        </div>
                      ) : (
                        <div className="space-y-1.5">
                          {partyMembers.map((m) => {
                            const isMe = m.id === mpSelfId;
                            const regName = world.regions[m.regionId]?.name || m.regionId;
                            const hpPct = Math.max(0, Math.min(100, Math.round((m.hp / Math.max(1, m.maxHp)) * 100)));
                            return (
                              <div
                                key={m.id}
                                className="p-2 rounded bg-[#130f0b] border border-emerald-800/50 space-y-1"
                              >
                                <div className="flex items-center justify-between gap-2 text-xs">
                                  <div className="flex items-center gap-1.5 min-w-0">
                                    {m.isLeader && <Crown className="w-3.5 h-3.5 text-amber-400 shrink-0" />}
                                    <span className="font-bold text-[#f7ebd4] truncate">
                                      {m.name} {isMe ? '(You)' : ''}
                                    </span>
                                    <span className="text-[10px] font-mono-num text-emerald-300 shrink-0">
                                      Lv.{m.level} {JOBS[m.jobId]?.name || m.jobId}
                                    </span>
                                  </div>
                                  <div className="flex items-center gap-1.5 shrink-0">
                                    <span
                                      className={`text-[10px] px-1.5 py-0.5 rounded ${
                                        m.regionId === player.regionId
                                          ? 'bg-emerald-950/80 text-emerald-300'
                                          : 'bg-[#261d15] text-[#9e8c72]'
                                      }`}
                                    >
                                      {regName}
                                    </span>
                                    {!isMe && (
                                      <button
                                        onClick={() => onWarpToPartyMember?.(m.id)}
                                        title={`Teleport directly to ${m.name} in ${regName}`}
                                        className="px-1.5 py-0.5 rounded bg-sky-900/75 hover:bg-sky-800 text-sky-200 border border-sky-700/60 text-[10px] font-semibold flex items-center gap-1 cursor-pointer whitespace-nowrap"
                                      >
                                        <Navigation className="w-2.5 h-2.5" />
                                        Warp
                                      </button>
                                    )}
                                    {isLeader && !isMe && (
                                      <button
                                        onClick={() => onKickPartyMember?.(m.id)}
                                        className="px-1.5 py-0.5 rounded bg-rose-950/70 hover:bg-rose-900 text-rose-300 text-[10px] cursor-pointer"
                                      >
                                        Kick
                                      </button>
                                    )}
                                  </div>
                                </div>
                                <div className="flex items-center gap-2 text-[10px] font-mono-num text-[#cbbba0]">
                                  <div className="flex-1 h-1.5 bg-[#251d15] rounded overflow-hidden">
                                    <div
                                      className="h-full bg-emerald-400"
                                      style={{ width: `${hpPct}%` }}
                                    />
                                  </div>
                                  <span>
                                    {m.hp}/{m.maxHp} HP
                                  </span>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>

                    {/* Hired NPC Companions (Mixable with Human Players!) */}
                    <div className="p-3 rounded bg-[#1a140f] border border-[#3a2d1f] space-y-2">
                      <div className="flex items-center justify-between">
                        <h3 className="text-xs font-bold uppercase tracking-wider text-sky-300">
                          Hired NPC Companions ({activeNpcCount} Active · {Math.max(0, hiredNpcs.length - activeNpcCount)} Standby)
                        </h3>
                        <span className="text-[10px] text-[#9e8c72]">
                          Slots open for NPC: {maxActiveNpcSlots}
                        </span>
                      </div>
                      {hiredNpcs.length === 0 ? (
                        <div className="text-[11px] text-[#9e8c72] p-2 rounded bg-[#130f0b] border border-[#2a2017]">
                          No hired NPC mercenaries yet. Visit the Mercenary Guild or Tavern in Valdris Village to hire NPCs to fill remaining squad slots.
                        </div>
                      ) : (
                        <div className="space-y-1.5">
                          {hiredNpcs.map((al, idx) => {
                            const standby = idx >= maxActiveNpcSlots;
                            return (
                              <div
                                key={al.id}
                                className={`p-2 rounded border flex flex-wrap items-center justify-between gap-2 text-xs ${
                                  standby
                                    ? 'bg-[#120e0b] border-[#2c2218] opacity-75'
                                    : 'bg-[#130f0b] border-sky-800/50'
                                }`}
                              >
                                <div className="min-w-0">
                                  <div className="font-bold text-[#f7ebd4] flex items-center gap-1.5">
                                    <span>{al.name}</span>
                                    <span className="text-[10px] font-mono-num text-sky-300">
                                      Lv.{al.level || 1} {al.jobId ? JOBS[al.jobId]?.name : 'Ally'}
                                    </span>
                                    {standby && (
                                      <span className="text-[9px] px-1.5 py-0.5 rounded bg-[#271f17] text-amber-300">
                                        Standby (3/3 Full)
                                      </span>
                                    )}
                                  </div>
                                  <div className="text-[10px] font-mono-num text-[#b8a58a]">
                                    HP {al.hp}/{al.maxHp} · ATK {al.atk} · DEF {al.def}
                                  </div>
                                </div>
                                <div className="flex items-center gap-1">
                                  {(['aggressive', 'defensive', 'support'] as PartyTactic[]).map((tac) => (
                                    <button
                                      key={tac}
                                      onClick={() => {
                                        al.tactic = tac;
                                        audio.uiClick();
                                        onMutate();
                                      }}
                                      className={`px-1.5 py-0.5 rounded text-[9.5px] uppercase font-bold cursor-pointer ${
                                        (al.tactic || 'aggressive') === tac
                                          ? 'bg-sky-600/80 text-white'
                                          : 'bg-[#241b13] text-[#9e8c72] hover:text-[#f3e6cf]'
                                      }`}
                                    >
                                      {tac.slice(0, 3)}
                                    </button>
                                  ))}
                                  <button
                                    onClick={() => {
                                      player.allies = player.allies.filter((a) => a.id !== al.id);
                                      pushLog(world, `Dismissed ${al.name} from your squad.`, 'system');
                                      audio.uiClick();
                                      onMutate();
                                    }}
                                    className="px-1.5 py-0.5 rounded bg-rose-950/70 hover:bg-rose-900 text-rose-300 text-[10px] cursor-pointer"
                                  >
                                    Dismiss
                                  </button>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Right Column: Online Players Directory + Live Chat */}
                  <div className="space-y-3">
                    <div className="p-3 rounded bg-[#1a140f] border border-[#3a2d1f] space-y-2">
                      <h3 className="text-xs font-bold uppercase tracking-wider text-amber-300">
                        Online Adventurers ({mpRemotePlayers.length})
                      </h3>
                      {sortedOnline.length === 0 ? (
                        <div className="p-2.5 rounded bg-[#130f0b] border border-[#2a2017] text-[11px] text-[#b8a58a]">
                          No other players online right now. Share your game link (or open another browser tab) to meet players live in Valdris!
                        </div>
                      ) : (
                        <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
                          {sortedOnline.map((rp) => {
                            const sameMap = rp.regionId === player.regionId;
                            const inMyParty = !!mpParty?.members.some((m) => m.id === rp.id);
                            const partyFull = humanCount >= MAX_PARTY_TOTAL_MEMBERS;
                            const regName = world.regions[rp.regionId]?.name || rp.regionId;
                            const isFocused = rp.id === focusedRemotePlayerId;
                            return (
                              <div
                                key={rp.id}
                                className={`p-2 rounded border flex items-center justify-between gap-2 text-xs ${
                                  isFocused
                                    ? 'bg-[#221a11] border-amber-500/80'
                                    : sameMap
                                      ? 'bg-[#131715] border-emerald-900/50'
                                      : 'bg-[#130f0b] border-[#2a2017]'
                                }`}
                              >
                                <div className="min-w-0">
                                  <div className="font-bold text-[#f7ebd4] flex items-center gap-1.5 truncate">
                                    <span>{rp.name}</span>
                                    <span className="text-[10px] font-mono-num text-amber-300">
                                      Lv.{rp.level} {JOBS[rp.jobId]?.name || rp.jobId}
                                    </span>
                                  </div>
                                  <div className="text-[10px] text-[#9e8c72] flex items-center gap-1.5">
                                    <span className={sameMap ? 'text-emerald-300 font-semibold' : ''}>
                                      {sameMap ? `Nearby · ${regName}` : regName}
                                    </span>
                                    {rp.npcCount > 0 && <span>· {rp.npcCount} NPC</span>}
                                  </div>
                                </div>
                                {inMyParty ? (
                                  <span className="px-2 py-1 rounded bg-emerald-950/70 text-emerald-300 text-[10px] font-bold shrink-0">
                                    In Party
                                  </span>
                                ) : rp.partyId ? (
                                  <span className="px-2 py-1 rounded bg-[#251d15] text-[#9e8c72] text-[10px] shrink-0">
                                    Busy
                                  </span>
                                ) : (
                                  <button
                                    disabled={partyFull || !isLeader}
                                    onClick={() => onInvitePlayer?.(rp.id)}
                                    className="px-2.5 py-1 rounded bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 disabled:cursor-not-allowed text-white font-bold text-[10.5px] flex items-center gap-1 cursor-pointer shrink-0"
                                  >
                                    <UserPlus className="w-3 h-3" />
                                    {partyFull ? 'Full' : 'Invite'}
                                  </button>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>

                    {/* Live Region & Party Chat */}
                    <div className="p-3 rounded bg-[#1a140f] border border-[#3a2d1f] space-y-2">
                      <div className="flex items-center justify-between">
                        <h3 className="text-xs font-bold uppercase tracking-wider text-[#f3e6cf]">
                          Live Chat
                        </h3>
                        <div className="flex items-center gap-1 text-[10px]">
                          <button
                            onClick={() => setChatChannel('region')}
                            className={`px-2 py-0.5 rounded font-bold cursor-pointer ${
                              chatChannel === 'region'
                                ? 'bg-amber-600/80 text-[#140f0a]'
                                : 'bg-[#261d15] text-[#b8a58a]'
                            }`}
                          >
                            Global
                          </button>
                          <button
                            onClick={() => setChatChannel('party')}
                            className={`px-2 py-0.5 rounded font-bold cursor-pointer ${
                              chatChannel === 'party'
                                ? 'bg-emerald-600 text-white'
                                : 'bg-[#261d15] text-[#b8a58a]'
                            }`}
                          >
                            Party
                          </button>
                        </div>
                      </div>
                      <div
                        ref={chatListRef}
                        className="h-36 overflow-y-auto rounded bg-[#110d0a] border border-[#2a2017] p-2 space-y-1 text-[11px]"
                      >
                        {filteredChat.length === 0 ? (
                          <div className="text-[#8e7c64] italic text-[10.5px]">
                            No messages yet in {chatChannel === 'party' ? 'party' : 'global'} chat. Say hello!
                          </div>
                        ) : (
                          filteredChat.map((m) => (
                            <div key={m.id} className="leading-snug break-words">
                              <span
                                className={`font-bold ${
                                  m.channel === 'system'
                                    ? 'text-amber-400'
                                    : m.channel === 'party'
                                      ? 'text-emerald-300'
                                      : 'text-sky-300'
                                }`}
                              >
                                {m.senderName}:
                              </span>{' '}
                              <span className="text-[#ebe0cb]">{m.text}</span>
                            </div>
                          ))
                        )}
                      </div>
                      <form onSubmit={handleSubmitChat} className="flex items-center gap-1.5">
                        <input
                          type="text"
                          value={chatDraft}
                          onChange={(e) => setChatDraft(e.target.value)}
                          maxLength={160}
                          placeholder={
                            chatChannel === 'party'
                              ? 'Message party members...'
                              : 'Message all online players...'
                          }
                          className="flex-1 px-2.5 py-1.5 rounded bg-[#110d0a] border border-[#463625] focus:border-amber-500 focus:outline-none text-xs text-[#f7ebd4] placeholder-[#7d6c56]"
                        />
                        <button
                          type="submit"
                          className="px-3 py-1.5 rounded bg-[#c88d32] hover:bg-[#dba142] text-[#140f0a] font-bold text-xs flex items-center gap-1 cursor-pointer"
                        >
                          <Send className="w-3.5 h-3.5" />
                        </button>
                      </form>
                    </div>
                  </div>
                </div>
              </div>
            );
          })()}
        </div>
      </div>
    </div>
  );
};

const StatBox: React.FC<{ label: string; value: string | number }> = ({ label, value }) => (
  <div className="bg-[#1b1510] border border-[#2f251b] rounded py-2">
    <div className="text-[10px] text-[#9b896f]">{label}</div>
    <div className="text-sm font-bold font-mono-num text-[#f7ebd4]">{value}</div>
  </div>
);
