import React, { useEffect, useState } from 'react';
import {
  ActiveModal,
  ChestEntity,
  CraftingRecipe,
  EquipSlot,
  ItemInstance,
  JobId,
  LifeSkillKey,
  NpcEntity,
  PartyTactic,
  PlayerState,
  Quest,
  Rarity,
  RegionId,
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
  ITEM_TEMPLATES,
  MERCHANT_SHOP_STOCK,
  RARITY_CONFIG,
} from '../data/items';
import {
  acceptBoardQuest,
  addItemToInventory,
  allocatePlayerStat,
  canUnlockOrSwitchJob,
  canUnlockSelectablePassive,
  canUpgradeSelectablePassive,
  canUpgradeSkill,
  checkGearRequirements,
  claimCompletedQuest,
  countItem,
  craftRecipe,
  dismissPartyAlly,
  enchantEquipmentItem,
  equipItem,
  formatStatusValue,
  getDerivedStats,
  getEffectiveSkill,
  getEnchantPreview,
  getEquippedBattleSkills,
  getEquippedPassiveBonuses,
  getKeyForTier,
  getLockpickChance,
  getPassiveLevel,
  getPassiveSummaryChips,
  getScaledPassiveEffects,
  getSkillLevel,
  hasPassive,
  MAX_ENCHANT_LEVEL,
  MAX_EQUIPPED_PASSIVES,
  MAX_EQUIPPED_SKILLS,
  MAX_PLAYER_LEVEL,
  openChest,
  pushLog,
  recruitNpcToParty,
  restAtCampfireOrInn,
  setAllyTactic,
  syncQuestBoardForPlayer,
  toggleEquipSelectablePassive,
  toggleEquipSkill,
  unlockOrSwitchJob,
  unlockSelectablePassive,
  upgradeSelectablePassive,
  upgradeSkill,
} from '../engine/gameLogic';
import { getSpriteDataUrl } from '../engine/sprites';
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
import {
  ArrowUpCircle,
  BookOpen,
  Check,
  Keyboard,
  Lock,
  LogOut,
  RotateCcw,
  Save,
  Settings,
  Shield,
  Sparkles,
  Star,
  Swords,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';

interface GameModalsProps {
  activeModal: ActiveModal;
  player: PlayerState;
  world: WorldState;
  activeChest: ChestEntity | null;
  activeNpc: NpcEntity | null;
  muted: boolean;
  keybinds: KeybindConfig;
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
  onRest: (isInn: boolean) => void;
}

const STAT_META: Record<StatKey, { label: string; title: string; desc: string }> = {
  str: { label: 'STR', title: 'Strength', desc: 'Increases Physical ATK and melee weapon skill damage.' },
  dex: { label: 'DEX', title: 'Dexterity', desc: 'Increases Critical Rate, Critical DMG (base 125%), bow/dagger damage, and lockpicking.' },
  int: { label: 'INT', title: 'Intelligence', desc: 'Increases Magic MAG, spell power, and Max MP.' },
  vit: { label: 'VIT', title: 'Vitality', desc: 'Increases Max HP, Armor DEF (+1 DEF per 5 VIT), and physical resilience.' },
  agi: { label: 'AGI', title: 'Agility', desc: 'Increases Dodge chance, Speed (base 10, +1 SPD per 10 AGI for Swift Turn Gauge), Flee rate, and Max Stamina.' },
  wis: { label: 'WIS', title: 'Wisdom', desc: 'Increases MP recovery, healing power, and buff potency.' },
  luk: { label: 'LUK', title: 'Luck', desc: 'Increases Critical Rate, Critical DMG, loot drops, and crafted gear rarity.' },
};

const LIFE_SKILL_LABELS: Record<LifeSkillKey, string> = {
  cooking: 'Cooking',
  alchemy: 'Alchemy',
  lockpicking: 'Lockpicking',
  smithing: 'Smithing',
  foraging: 'Foraging',
};

const SLOT_LABELS: Record<EquipSlot, string> = {
  weapon: 'Weapon',
  helm: 'Helm',
  armor: 'Armor',
  boots: 'Boots',
  accessory: 'Accessory',
};

type ItemFilterTab = 'all' | 'weapons' | 'armor' | 'consumables' | 'materials' | 'utility';

const ITEM_FILTER_TABS: { key: ItemFilterTab; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'weapons', label: 'Weapons' },
  { key: 'armor', label: 'Armor' },
  { key: 'consumables', label: 'Consumables' },
  { key: 'materials', label: 'Materials' },
  { key: 'utility', label: 'Utility' },
];

function getItemFilterBucket(category: string): Exclude<ItemFilterTab, 'all'> {
  if (category === 'weapon') return 'weapons';
  if (category === 'helm' || category === 'armor' || category === 'boots' || category === 'accessory') return 'armor';
  if (category === 'potion' || category === 'food' || category === 'drink') return 'consumables';
  if (category === 'material') return 'materials';
  return 'utility';
}

function formatSkillStatsSummary(skill: SkillDef, level: number, player: PlayerState): string {
  const eff = getEffectiveSkill(skill, level, player);
  const parts: string[] = [`MP ${eff.mpCost}`];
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
    parts.push(`${formatStatusValue(eff.selfStatus.type, eff.selfStatus.power)} (${eff.selfStatus.turns}t)`);
  }
  if (eff.statusApply) {
    parts.push(
      `${formatStatusValue(eff.statusApply.type, eff.statusApply.power)} ${Math.round(eff.statusApply.chance * 100)}%`
    );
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
  onRest,
}) => {
  const [craftTab, setCraftTab] = useState<'refining' | 'smithing' | 'alchemy' | 'cooking'>('refining');
  const [jobsTab, setJobsTab] = useState<'skills' | 'passives' | 'guild'>('skills');
  const [settingsTab, setSettingsTab] = useState<'general' | 'controls' | 'guide'>('general');
  const [rebinding, setRebinding] = useState<
    { context: 'overworld'; action: OverworldAction } | { context: 'battle'; action: BattleActionKey } | null
  >(null);
  const [rebindError, setRebindError] = useState<string | null>(null);
  const [branchFilter, setBranchFilter] = useState<'all' | SkillTreeBranch>('all');
  const [invCategory, setInvCategory] = useState<ItemFilterTab>('all');
  const [shopBuyCategory, setShopBuyCategory] = useState<ItemFilterTab>('all');
  const [shopSellCategory, setShopSellCategory] = useState<ItemFilterTab>('all');
  const [openStatInfo, setOpenStatInfo] = useState<StatKey | null>(null);
  const [craftNotice, setCraftNotice] = useState<string | null>(null);
  const [lastCraftedItem, setLastCraftedItem] = useState<ItemInstance | null>(null);
  const [equipNotice, setEquipNotice] = useState<string | null>(null);
  const [skillNotice, setSkillNotice] = useState<string | null>(null);
  const [partyNotice, setPartyNotice] = useState<string | null>(null);
  const [confirmDismissId, setConfirmDismissId] = useState<string | null>(null);
  const [npcNotice, setNpcNotice] = useState<string | null>(null);
  const [blacksmithTab, setBlacksmithTab] = useState<'trade' | 'enchant'>('trade');
  const [selectedEnchantUid, setSelectedEnchantUid] = useState<string | null>(null);
  const [chestResult, setChestResult] = useState<string | null>(null);
  const [settingsNotice, setSettingsNotice] = useState<string | null>(null);
  const [confirmExit, setConfirmExit] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);

  useEffect(() => {
    setInvCategory('all');
    setShopBuyCategory('all');
    setShopSellCategory('all');
    setBlacksmithTab('trade');
    setSelectedEnchantUid(null);
    setOpenStatInfo(null);
    setCraftNotice(null);
    setLastCraftedItem(null);
    setEquipNotice(null);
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

  const handleSwitchOrUnlockJob = (targetJob: JobId) => {
    if (targetJob === player.activeJob) return;
    const res = unlockOrSwitchJob(player, world, targetJob);
    setSkillNotice(res.msg);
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
    const isEquip = ['weapon', 'helm', 'armor', 'boots', 'accessory'].includes(tpl.category);
    if (isEquip) {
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
    player.gold -= price;
    const inst = createItemInstance(templateId, 1);
    addItemToInventory(player, inst);
    audio.coin();
    const bonusTag =
      isEquip && inst.gachaRollPct && inst.gachaRollPct > 0 ? ` (+${inst.gachaRollPct}%)` : '';
    setNpcNotice(`Purchased ${inst.name}${bonusTag} for ${price} Gold.`);
    pushLog(world, `Purchased ${inst.name}${bonusTag} (-${price} Gold).`, 'loot');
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

  const assignQuickSlot = (templateId: string, slotIdx: number) => {
    player.quickSlots[slotIdx] = templateId;
    audio.uiClick();
    onMutate();
  };

  const titles: Record<Exclude<ActiveModal, null>, string> = {
    character: 'Character Stats',
    inventory: 'Inventory & Equipment',
    jobs: 'Skills & Job Guild',
    crafting: 'Crafting & Refining',
    quests: 'Quests & Party',
    worldmap: 'World Map',
    chest: 'Treasure Chest',
    npc: activeNpc ? `${activeNpc.name} — ${activeNpc.title}` : 'NPC Interaction',
    campfire: 'Campfire Rest',
    settings: 'Settings',
  };

  // Organize Active Job's 15-Skill Tree (3 Branches × 5 Tiers)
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
              {currentSummary} · CD {sk.cooldown}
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

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center p-3 md:p-6 bg-black/72"
      onClick={onClose}
    >
      <div
        className="w-full max-w-5xl max-h-[90vh] bg-[#16120e] border border-[#56422c] rounded-md shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 bg-[#1e1812] border-b border-[#3a2d1f]">
          <h2 className="font-display text-lg font-bold text-[#f6e8ce]">{titles[activeModal]}</h2>
          <button
            onClick={onClose}
            className="p-1 text-[#b8a58a] hover:text-white rounded hover:bg-[#2f251b] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 overflow-y-auto flex-1 text-sm">
          {/* === CHARACTER & PROGRESSION (Priority Order: Overview & Combat -> Base Stats w/ ! Popups -> Weapon Mastery -> Life Skills) === */}
          {activeModal === 'character' && (
            <div className="space-y-5" onClick={() => setOpenStatInfo(null)}>
              {/* 1. TOP PRIORITY: Hero Overview + Live Combat Stats */}
              <div className="p-3.5 bg-[#1b1510] border border-[#3a2d1f] rounded-md space-y-3.5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3.5">
                    <img
                      src={getSpriteDataUrl(`job_${player.activeJob}`)}
                      alt={player.name}
                      className="w-12 h-14 pixelated bg-[#130f0c] p-1 rounded border border-[#4a3723] shrink-0"
                    />
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-display text-lg font-bold text-[#f7ebd4]">{player.name}</span>
                        <span className="px-2 py-0.5 text-[11px] font-mono-num font-bold rounded bg-[#271e14] border border-[#5a4326] text-amber-300">
                          Lv.{player.baseLevel}/{MAX_PLAYER_LEVEL}{player.baseLevel >= MAX_PLAYER_LEVEL ? ' MAX' : ''}
                        </span>
                      </div>
                      <div className="text-xs text-[#d4a24c] font-semibold">
                        {activeJob.name} · JLv.{player.jobProgress[player.activeJob].level}
                      </div>
                      <div className="text-[11px] font-mono-num text-[#9f8c72] mt-0.5">
                        {player.baseLevel >= MAX_PLAYER_LEVEL
                          ? `EXP MAX (Lv.${MAX_PLAYER_LEVEL})`
                          : `EXP ${player.baseExp}/${player.baseNextExp}`}{' '}
                        · JEXP {player.jobProgress[player.activeJob].exp}/{player.jobProgress[player.activeJob].nextExp}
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
                  <StatBox label="RANGE" value={`${derived.attackRange}T`} />
                </div>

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
                          <span className="font-mono-num font-bold text-sm text-[#f7ebd4] w-7 text-right">
                            {player.stats[k]}
                          </span>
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
                        return player.weaponMastery[b].level - player.weaponMastery[a].level;
                      });
                      return orderedWeapons.map((w) => {
                        const m = player.weaponMastery[w];
                        const pct = Math.round((m.exp / m.nextExp) * 100);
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
                      const ls = player.lifeSkills[k];
                      const pct = Math.round((ls.exp / ls.nextExp) * 100);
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
                  {(['weapon', 'helm', 'armor', 'boots', 'accessory'] as EquipSlot[]).map((slot) => {
                    const eq = player.equipment[slot];
                    const tpl = eq ? ITEM_TEMPLATES[eq.templateId] : null;
                    const rar = eq ? RARITY_CONFIG[eq.rarity] : null;
                    const affinity = slot === 'weapon' && tpl?.weaponType ? getWeaponAffinity(player.activeJob, tpl.weaponType) : null;
                    const armorAff = slot !== 'weapon' && tpl?.armorClass ? getArmorAffinity(player.activeJob, tpl.armorClass) : null;
                    return (
                      <div
                        key={slot}
                        className="flex items-center gap-3 p-2.5 bg-[#1b1510] border border-[#34291d] rounded"
                      >
                        <div className="w-10 h-10 bg-[#120e0b] border border-[#2e241a] rounded flex items-center justify-center shrink-0">
                          {tpl ? (
                            <img src={getSpriteDataUrl(tpl.spriteKey)} alt={tpl.name} className="w-7 h-7 pixelated" />
                          ) : (
                            <span className="text-[10px] text-[#6d5c49]">{SLOT_LABELS[slot]}</span>
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between text-[10px] text-[#8f7d64]">
                            <span>{SLOT_LABELS[slot]}</span>
                            <div className="flex items-center gap-1.5 font-mono-num">
                              {eq && typeof eq.gachaRollPct === 'number' && eq.gachaRollPct > 0 && (
                                <span className="text-amber-300 font-bold">+{eq.gachaRollPct}%</span>
                              )}
                              {tpl && (
                                <span className="text-[#b8a58a]">Lv.{tpl.minLevel || 1}</span>
                              )}
                            </div>
                          </div>
                          {eq && tpl && rar ? (
                            <>
                              <div className="text-xs font-bold truncate flex items-center gap-1" style={{ color: rar.color }}>
                                <span className="truncate">{eq.name}</span>
                                {(eq.enchantLevel || 0) > 0 && (
                                  <span className="text-[10px] font-mono-num text-cyan-300 shrink-0">+{eq.enchantLevel}</span>
                                )}
                              </div>
                              <div className="text-[11px] font-mono-num text-[#bfb097] flex flex-wrap gap-x-2">
                                {(tpl.atk || eq.bonusAtk) ? <span>ATK+{(tpl.atk || 0) + eq.bonusAtk}</span> : null}
                                {(tpl.mag || eq.bonusMag) ? <span>MAG+{(tpl.mag || 0) + eq.bonusMag}</span> : null}
                                {(tpl.def || eq.bonusDef) ? <span>DEF+{(tpl.def || 0) + eq.bonusDef}</span> : null}
                                {(tpl.crit || eq.bonusCrit) ? <span>CRIT+{(tpl.crit || 0) + eq.bonusCrit}%</span> : null}
                                {(tpl.critDmg || eq.bonusCritDmg) ? <span>CDMG+{(tpl.critDmg || 0) + (eq.bonusCritDmg || 0)}%</span> : null}
                                {(tpl.maxHp || eq.bonusMaxHp) ? <span>HP+{(tpl.maxHp || 0) + (eq.bonusMaxHp || 0)}</span> : null}
                                {(tpl.maxMp || eq.bonusMaxMp) ? <span>MP+{(tpl.maxMp || 0) + (eq.bonusMaxMp || 0)}</span> : null}
                              </div>
                              {affinity && (
                                <div
                                  className={`text-[10px] font-semibold mt-0.5 ${
                                    affinity.status === 'optimal'
                                      ? 'text-emerald-400'
                                      : affinity.status === 'penalty'
                                        ? 'text-rose-400'
                                        : 'text-[#bfb097]'
                                  }`}
                                >
                                  {WEAPON_TYPE_LABELS[tpl.weaponType!]} · {affinity.label}
                                </div>
                              )}
                              {armorAff && tpl.armorClass && (
                                <div
                                  className={`text-[10px] font-semibold mt-0.5 ${
                                    armorAff.status === 'penalty' ? 'text-rose-400' : 'text-emerald-400'
                                  }`}
                                >
                                  {ARMOR_CLASS_LABELS[tpl.armorClass]} · {armorAff.label}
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
                </div>

                {/* Inventory List with Category Tabs */}
                <div className="md:col-span-7 space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-[#c8b392]">Backpack ({player.inventory.length} Stacks)</span>
                    <span className="font-mono-num text-[#fbbf24] font-bold">{player.gold} Gold</span>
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

                  <div className="space-y-1.5 max-h-[52vh] overflow-y-auto pr-1">
                    {(() => {
                      const filteredInv = player.inventory.filter((inst) => {
                        if (invCategory === 'all') return true;
                        const t = ITEM_TEMPLATES[inst.templateId];
                        return t ? getItemFilterBucket(t.category) === invCategory : false;
                      });
                      if (filteredInv.length === 0) {
                        return (
                          <div className="text-xs text-[#8a7962] py-8 text-center">
                            {player.inventory.length === 0
                              ? 'Your backpack is empty.'
                              : 'No items in this category.'}
                          </div>
                        );
                      }
                      return filteredInv.map((inst) => {
                        const tpl = ITEM_TEMPLATES[inst.templateId];
                        if (!tpl) return null;
                        const rar = RARITY_CONFIG[inst.rarity];
                        const isEquip = ['weapon', 'helm', 'armor', 'boots', 'accessory'].includes(tpl.category);
                        const isUsable = ['potion', 'food', 'drink', 'utility'].includes(tpl.category) && tpl.utilityAction !== 'lockpick';
                      const reqCheck = isEquip ? checkGearRequirements(player, tpl) : null;
                      const reqBadge = reqCheck
                        ? reqCheck.reqSkillLv > 1
                          ? `${reqCheck.skillLabel} Lv.${reqCheck.reqSkillLv}`
                          : `Lv.${reqCheck.reqBaseLv}`
                        : '';
                      const affinity = tpl.weaponType ? getWeaponAffinity(player.activeJob, tpl.weaponType) : null;
                      const armorAff = !tpl.weaponType && tpl.armorClass ? getArmorAffinity(player.activeJob, tpl.armorClass) : null;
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
                                {inst.quantity > 1 && (
                                  <span className="text-[11px] font-mono-num text-[#f3e6cf]">x{inst.quantity}</span>
                                )}
                                {isEquip && reqCheck && (
                                  <span
                                    className={`text-[10px] font-mono-num font-semibold ${
                                      reqCheck.ok ? 'text-[#b6a282]' : 'text-rose-400'
                                    }`}
                                  >
                                    · {reqBadge}
                                  </span>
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
                              {isEquip ? (
                                <div className="text-[10px] font-mono-num text-[#d1c0a3] flex flex-wrap gap-x-2">
                                  {(tpl.atk || inst.bonusAtk) ? <span>ATK+{(tpl.atk || 0) + inst.bonusAtk}</span> : null}
                                  {(tpl.mag || inst.bonusMag) ? <span>MAG+{(tpl.mag || 0) + inst.bonusMag}</span> : null}
                                  {(tpl.def || inst.bonusDef) ? <span>DEF+{(tpl.def || 0) + inst.bonusDef}</span> : null}
                                  {(tpl.crit || inst.bonusCrit) ? <span>CRIT+{(tpl.crit || 0) + inst.bonusCrit}%</span> : null}
                                  {(tpl.critDmg || inst.bonusCritDmg) ? <span>CDMG+{(tpl.critDmg || 0) + (inst.bonusCritDmg || 0)}%</span> : null}
                                  {(tpl.maxHp || inst.bonusMaxHp) ? <span>HP+{(tpl.maxHp || 0) + (inst.bonusMaxHp || 0)}</span> : null}
                                  {(tpl.maxMp || inst.bonusMaxMp) ? <span>MP+{(tpl.maxMp || 0) + (inst.bonusMaxMp || 0)}</span> : null}
                                </div>
                              ) : (
                                <div className="text-[11px] text-[#9e8c72] truncate">{tpl.description}</div>
                              )}
                              {affinity && (
                                <span
                                  className={`text-[10px] font-medium ${
                                    affinity.status === 'optimal'
                                      ? 'text-emerald-400'
                                      : affinity.status === 'penalty'
                                        ? 'text-rose-400'
                                        : 'text-[#bfb097]'
                                  }`}
                                >
                                  {WEAPON_TYPE_LABELS[tpl.weaponType!]} · {affinity.label}
                                </span>
                              )}
                              {armorAff && tpl.armorClass && (
                                <span
                                  className={`text-[10px] font-medium ${
                                    armorAff.status === 'penalty' ? 'text-rose-400' : 'text-emerald-400'
                                  }`}
                                >
                                  {ARMOR_CLASS_LABELS[tpl.armorClass]} · {armorAff.label}
                                </span>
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
                                className={`px-2.5 py-1 text-xs font-semibold rounded ${
                                  reqCheck.ok
                                    ? 'bg-[#c88d32] hover:bg-[#dba142] text-[#140f0a] cursor-pointer'
                                    : 'bg-[#251d15] text-rose-400/90 border border-rose-900/50 cursor-not-allowed'
                                }`}
                              >
                                {reqCheck.ok ? 'Equip' : `Need ${reqBadge}`}
                              </button>
                            )}
                            {isUsable && (
                              <>
                                <button
                                  onClick={() => onUseInventoryItem(inst.templateId)}
                                  className="px-2.5 py-1 text-xs font-semibold bg-emerald-700 hover:bg-emerald-600 text-white rounded cursor-pointer"
                                >
                                  {tpl.throwable ? 'Battle' : 'Use'}
                                </button>
                                <button
                                  onClick={() => assignQuickSlot(inst.templateId, 0)}
                                  title="Assign to Quick-Slot 5"
                                  className="px-2 py-1 text-[10px] bg-[#2a2118] hover:bg-[#3a2d20] text-[#cbbba0] rounded cursor-pointer"
                                >
                                  Slot 5
                                </button>
                              </>
                            )}
                          </div>
                        </div>
                      );
                    });
                  })()}
                  </div>
                </div>
              </div>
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
                          {activeJob.name} Loadout ({equippedBattleSkills.length}/{MAX_EQUIPPED_SKILLS})
                        </span>
                      </div>
                      <span className="text-[11px] font-mono-num text-[#9c8a70]">
                        Job Lv.{player.jobProgress[player.activeJob].level}
                      </span>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-1.5">
                      {Array.from({ length: MAX_EQUIPPED_SKILLS }).map((_, idx) => {
                        const sk = equippedBattleSkills[idx];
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
                              <p className="text-[11px] text-[#b4a288] mt-1 leading-snug">{p.description}</p>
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

                  {/* Cross-Class Signature Passive Slots (Max 3) */}
                  <div className="pt-3 border-t border-[#32261b]">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-xs font-semibold text-[#c8b392]">
                        Cross-Class Signature Passives ({player.equippedPassives.length}/3)
                      </span>
                      <span className="text-[11px] font-mono-num text-[#9c8a70]">Unlocks at JLv.5</span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {JOB_LIST.map((j) => {
                        const unlocked = player.jobProgress[j.id].level >= 5;
                        const equipped = player.equippedPassives.includes(j.id);
                        const isNativeActive = player.activeJob === j.id && unlocked;
                        return (
                          <div
                            key={j.id}
                            className="flex items-center justify-between gap-2 p-2.5 bg-[#1b1510] border border-[#32261b] rounded text-xs"
                          >
                            <div className="min-w-0">
                              <div className="font-bold text-[#f4e6cc]">
                                {j.passive.name}{' '}
                                <span className="font-normal text-[#9c8a70]">({j.name})</span>
                              </div>
                              <div className="text-[11px] text-[#a8957a]">{j.passive.description}</div>
                            </div>
                            {isNativeActive ? (
                              <span className="text-[11px] font-semibold text-emerald-400 whitespace-nowrap">
                                Active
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
                                {equipped ? 'Unequip' : 'Equip'}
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

              {/* TAB 3: TIERED JOB GUILD & CLASS ADVANCEMENT */}
              {jobsTab === 'guild' && (
                <div className="space-y-4">
                  <div className="px-3 py-2 bg-[#1a140f] border border-[#4a3723] rounded-md flex items-center justify-between gap-2 text-xs">
                    <span className="font-bold text-[#f7ebd4]">Adventurers&apos; Guild Registry</span>
                    <span className={`px-2.5 py-0.5 rounded text-[11px] font-bold border ${inSafeZone ? 'bg-emerald-950/50 border-emerald-700/60 text-emerald-300' : 'bg-rose-950/50 border-rose-800/60 text-rose-300'}`}>
                      {inSafeZone ? 'In Village' : 'Village Required'}
                    </span>
                  </div>

                  {([1, 2, 3] as const).map((tier) => {
                    const tierJobs = JOB_LIST.filter((j) => j.tier === tier);
                    const tierTitle =
                      tier === 1
                        ? 'Tier 1 · Starter Classes (Base Lv.1+)'
                        : tier === 2
                          ? 'Tier 2 · Advanced Classes (Base Lv.4–5 & Prerequisite Job Lv)'
                          : 'Tier 3 · Master Classes (Base Lv.8+ & Dual Mastery Prerequisites)';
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
                            const check = canUnlockOrSwitchJob(player, j.id, inSafeZone);
                            const lv = player.jobProgress[j.id]?.level || 1;
                            const baseLvOk = player.baseLevel >= j.minBaseLevel;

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
                                    src={getSpriteDataUrl(`job_${j.id}`)}
                                    alt={j.name}
                                    className="w-12 h-14 pixelated bg-[#110d0a] p-1 rounded border border-[#3a2d1f] shrink-0"
                                  />
                                  <div className="min-w-0 flex-1">
                                    <div className="flex items-center justify-between gap-2">
                                      <div className="font-bold text-sm text-[#f7ebd4] truncate">{j.name}</div>
                                      <span className="text-[11px] font-mono-num font-bold text-amber-300 shrink-0">
                                        JLv.{lv}
                                      </span>
                                    </div>
                                    <div className="text-[11px] text-[#d4a24c]">{j.role}</div>
                                    <p className="text-[11px] text-[#a8957a] mt-0.5 leading-snug">{j.description}</p>
                                  </div>
                                </div>

                                {/* Requirements Checklist */}
                                {!check.isUnlocked && (
                                  <div className="bg-[#110d0a] border border-[#2b2117] rounded px-2.5 py-1.5 space-y-1 text-[11px]">
                                    <div className="flex items-center justify-between">
                                      <span className="text-[#9e8c72]">Base Level:</span>
                                      <span className={`font-mono-num font-bold flex items-center gap-1 ${baseLvOk ? 'text-emerald-400' : 'text-rose-400'}`}>
                                        {baseLvOk ? <Check className="w-3 h-3" /> : <Lock className="w-3 h-3" />}
                                        Lv.{j.minBaseLevel}+ (You: Lv.{player.baseLevel})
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

                                <div className="flex items-center justify-between gap-2">
                                  <div className="text-[10px] text-[#9c8a70]">
                                    Best Stats: <span className="text-amber-200 font-semibold">{j.recommendedStats.map((s) => s.toUpperCase()).join(' · ')}</span>
                                  </div>
                                  {isCurrent ? (
                                    <span className="px-3 py-1 rounded text-xs font-bold bg-amber-900/50 border border-amber-600/60 text-amber-200">
                                      Active Class
                                    </span>
                                  ) : (
                                    <button
                                      disabled={!check.ok}
                                      onClick={() => handleSwitchOrUnlockJob(j.id)}
                                      className={`px-3 py-1.5 rounded text-xs font-bold whitespace-nowrap ${
                                        check.ok
                                          ? 'bg-[#c88d32] hover:bg-[#dba142] text-[#140f0a] cursor-pointer'
                                          : 'bg-[#221a12] text-[#7a6955] border border-[#3a2c1e] cursor-not-allowed'
                                      }`}
                                    >
                                      {check.isUnlocked
                                        ? `Switch (${check.cost}G)`
                                        : `Unlock Class (${check.cost}G)`}
                                    </button>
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
                {craftTab === 'smithing' && (
                  <span className="text-[11px] font-mono-num text-amber-300">
                    LUK {player.stats.luk} · Smithing Lv.{player.lifeSkills.smithing.level}
                  </span>
                )}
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

              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                {CRAFTING_RECIPES.filter((r) => r.station === craftTab).map((rec: CraftingRecipe) => {
                  const outTpl = ITEM_TEMPLATES[rec.outputItemId];
                  const isEquip = ['weapon', 'helm', 'armor', 'boots', 'accessory'].includes(outTpl.category);
                  const ls = player.lifeSkills[rec.requiredLifeSkill];
                  const skillMet = ls.level >= rec.minSkillLevel;
                  const hasAll = rec.ingredients.every((ing) => countItem(player, ing.itemId) >= ing.qty);
                  const canCraft = skillMet && hasAll;
                  const smithBonus = rec.station === 'smithing' && hasPassive(player, 'blacksmith') ? 15 : 0;
                  const rates = isEquip
                    ? getCraftRarityRates(player.stats.luk + ls.level * 4 + smithBonus, rec.craftTier || 1)
                    : null;
                  const rarityOrder: Rarity[] = ['common', 'uncommon', 'rare', 'epic', 'legendary'];

                  return (
                    <div
                      key={rec.id}
                      className="p-3 bg-[#1b1510] border border-[#34291d] rounded flex flex-col justify-between gap-2"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-start gap-2.5 min-w-0">
                          <img
                            src={getSpriteDataUrl(outTpl.spriteKey)}
                            alt={rec.name}
                            className="w-8 h-8 pixelated bg-[#120e0b] p-1 rounded border border-[#2d2319] shrink-0"
                          />
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-[#f4e6cc] truncate">{rec.name}</div>
                            <div className="text-[11px] text-[#9e8c72] leading-snug">{rec.description}</div>
                          </div>
                        </div>
                        <span
                          className={`text-[10px] font-mono-num font-bold px-1.5 py-0.5 rounded shrink-0 border ${
                            skillMet
                              ? 'bg-[#241c14] border-[#4f3d28] text-[#d6c5ab]'
                              : 'bg-rose-950/50 border-rose-800/60 text-rose-300'
                          }`}
                        >
                          {LIFE_SKILL_LABELS[rec.requiredLifeSkill]} Lv.{rec.minSkillLevel}
                        </span>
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
                          <span className="text-amber-300/90 ml-auto">+1-10%</span>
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
                        {!skillMet
                          ? `Need ${LIFE_SKILL_LABELS[rec.requiredLifeSkill]} Lv.${rec.minSkillLevel}`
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

          {/* === WORLD MAP & COMPACT UNIFIED DUNGEON DIRECTORY === */}
          {activeModal === 'worldmap' && (
            <div className="space-y-4">
              {/* SINGLE COMPACT UNIFIED DUNGEON PANEL */}
              {(() => {
                const dungeonIds: RegionId[] = [
                  'sarang_goblin',
                  'reruntuhan_kuno',
                  'gua_vulkanik',
                  'gua_kristal',
                  'benteng_tenggelam',
                  'menara_naga',
                  'labirin_abadi',
                ];
                return (
                  <div className="bg-[#18130e] border border-[#5a4326] rounded-md overflow-hidden">
                    <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2 bg-[#221911] border-b border-[#3d2f20]">
                      <span className="text-xs font-bold uppercase tracking-wider text-amber-300">
                        Multi-Floor Dungeons (All 7 Gates · Lv. 4–50)
                      </span>
                      <span className="text-[10px] text-[#bda98c]">
                        Boss every 10F · Defeat Boss to unlock next floor &amp; free Victory Chest
                      </span>
                    </div>
                    <div className="divide-y divide-[#2a2117]">
                      {dungeonIds.map((rid) => {
                        const r = world.regions[rid];
                        if (!r) return null;
                        const isHere = player.regionId === rid;
                        const minLv = r.dungeonBaseMinLevel || r.minLevel;
                        const maxLv = r.dungeonBaseMaxLevel || r.maxLevel;
                        const gateName =
                          r.dungeonExitRegion && world.regions[r.dungeonExitRegion]
                            ? world.regions[r.dungeonExitRegion].name
                            : 'Overworld';
                        const readinessCls =
                          player.baseLevel < minLv
                            ? 'text-rose-400'
                            : player.baseLevel <= maxLv
                              ? 'text-amber-300'
                              : 'text-lime-400';
                        return (
                          <div
                            key={rid}
                            className={`flex flex-wrap items-center justify-between gap-x-3 gap-y-1 px-3.5 py-2 text-xs ${
                              isHere ? 'bg-[#2c2114]' : 'hover:bg-[#1e1711]'
                            }`}
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <span className="font-display font-bold text-[#f7ebd4] truncate">
                                {r.dungeonName || r.name}
                              </span>
                              {isHere && (
                                <span className="text-[10px] font-bold text-amber-300 px-1.5 py-0.5 rounded bg-amber-950/70 border border-amber-600/50">
                                  Inside F{r.dungeonFloor || 1}
                                </span>
                              )}
                            </div>
                            <div className="flex items-center gap-3 text-[11px] font-mono-num shrink-0">
                              <span className={`font-bold ${readinessCls}`}>
                                Lv. {minLv}–{maxLv}
                              </span>
                              <span className="text-[#d4c2a3]">
                                {r.dungeonMaxFloors || 10}F (Best F{r.dungeonHighestFloor || 1})
                              </span>
                              <span className="text-sky-300 font-sans hidden sm:inline">
                                Gate: {gateName}
                              </span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })()}

              {/* OPEN-WORLD REGIONS */}
              <div className="space-y-2.5">
                <div className="text-xs font-bold uppercase tracking-wider text-[#d4a24c]">
                  Open-World Regions (19 Zones · Lv. 1–50)
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                  {(
                    [
                      'desa_awal',
                      'padang_rumput',
                      'pantai_karang',
                      'hutan_kegelapan',
                      'lembah_kabut',
                      'ngarai_merah',
                      'rawa_terkutuk',
                      'dataran_salju',
                      'gurun_emas',
                      'hutan_zamrud',
                      'pegunungan_badai',
                      'danau_kristal',
                      'lembah_abu',
                      'hutan_darah',
                      'kawah_titan',
                      'puncak_naga',
                      'lembah_bayangan',
                      'dataran_bintang',
                      'gerbang_kehampaan',
                    ] as RegionId[]
                  ).map((rid) => {
                    const r = world.regions[rid];
                    if (!r) return null;
                    const isHere = player.regionId === rid;
                    const totalTiles = r.width * r.height;
                    let exploredCount = 0;
                    r.explored.forEach((row) => row.forEach((v) => { if (v) exploredCount++; }));
                    const pct = Math.round((exploredCount / totalTiles) * 100);
                    const unopenedChests = r.chests.filter((c) => !c.opened).length;
                    const readiness = r.isSafeZone
                      ? { label: 'Safe Zone', cls: 'text-emerald-400' }
                      : player.baseLevel < r.minLevel
                        ? { label: `High Danger (Rec. Lv.${r.minLevel}+)`, cls: 'text-rose-400' }
                        : player.baseLevel <= r.maxLevel
                          ? { label: 'Matches Your Level', cls: 'text-amber-300' }
                          : { label: 'Manageable', cls: 'text-lime-400' };
                    return (
                      <div
                        key={rid}
                        className={`p-3 rounded border ${
                          isHere ? 'bg-[#291f14] border-[#fbbf24]' : 'bg-[#1a140f] border-[#34291d]'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <span className="font-display font-bold text-sm text-[#f4e6cc] leading-tight">
                            {r.name}
                          </span>
                          {isHere && (
                            <span className="text-[10px] font-bold text-amber-300 shrink-0">You Are Here</span>
                          )}
                        </div>
                        <div className="text-xs text-[#c7b394] mt-0.5">{r.dangerLabel}</div>
                        <div className={`text-[11px] font-semibold mt-0.5 ${readiness.cls}`}>{readiness.label}</div>
                        <div className="mt-1.5 text-[11px] font-mono-num text-[#cbbba0]">
                          Explored: {pct}% · Chests: {unopenedChests} · Foes: {r.monsters.length}
                        </div>
                        <div className="mt-1.5 pt-1.5 border-t border-[#2d2319] text-[10px] text-sky-300 leading-snug">
                          Routes:{' '}
                          {[
                            ...new Set(
                              r.portals
                                .filter((p) => !p.floorDelta)
                                .map((p) => {
                                  const target = world.regions[p.targetRegion];
                                  if (target?.dungeonMaxFloors) {
                                    return `${target.dungeonName || target.name} (Lv.${target.dungeonBaseMinLevel}–${target.dungeonBaseMaxLevel})`;
                                  }
                                  return target?.name || p.label;
                                })
                            ),
                          ].join(', ')}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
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

              {/* Innkeeper */}
              {activeNpc.role === 'innkeeper' && (
                <div className="space-y-3">
                  <button
                    onClick={() => {
                      const ok = restAtCampfireOrInn(player, world, true);
                      if (ok) {
                        setNpcNotice('You slept soundly! HP, MP, Stamina, Hunger & Thirst restored to 100%.');
                        onRest(true);
                      } else {
                        setNpcNotice('Not enough Gold to stay at the inn.');
                      }
                    }}
                    className="px-5 py-2.5 bg-[#c88d32] hover:bg-[#dba142] text-[#140f0a] font-bold rounded cursor-pointer"
                  >
                    Rest &amp; Hot Meal ({Math.round(20 * discountMult)} Gold)
                  </button>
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

              {/* Guild Master */}
              {activeNpc.role === 'guild_master' && (
                <div className="space-y-3">
                  <div className="text-xs text-[#b8a58a]">
                    Select a Valdris Adventurer&apos;s Guild training service below (visit the <span className="text-amber-300 font-semibold">Quest Board</span> in the central plaza for dynamic bounties):
                  </div>
                  <div className="flex flex-wrap gap-3">
                    <button
                      onClick={() => onSwitchModal('jobs')}
                      className="px-4 py-2 bg-[#c88d32] hover:bg-[#dba142] text-[#140f0a] text-xs font-bold rounded cursor-pointer"
                    >
                      Skill Tree, Switch Job &amp; Passives
                    </button>
                  </div>
                </div>
              )}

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
                        const res = recruitNpcToParty(player, world, activeNpc);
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

              {/* Blacksmith Mode Tabs: Trade vs Enchant Gear */}
              {activeNpc.role === 'blacksmith' && (
                <div className="flex items-center gap-2 border-b border-[#33271b] pb-2">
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
                </div>
              )}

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
                  if (tpl && ['weapon', 'helm', 'armor', 'boots', 'accessory'].includes(tpl.category)) {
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

              {/* Merchant, Equipment Merchant & Blacksmith Shops with Category Filtering */}
              {(activeNpc.role === 'merchant' || activeNpc.role === 'equip_merchant' || (activeNpc.role === 'blacksmith' && blacksmithTab === 'trade')) && (() => {
                const rawStock =
                  activeNpc.role === 'merchant'
                    ? MERCHANT_SHOP_STOCK
                    : activeNpc.role === 'equip_merchant'
                      ? EQUIPMENT_MERCHANT_STOCK
                      : BLACKSMITH_SHOP_STOCK;

                const availableBuyTabs = ITEM_FILTER_TABS.filter((tab) => {
                  if (tab.key === 'all') return true;
                  return rawStock.some((id) => {
                    const t = ITEM_TEMPLATES[id];
                    return t ? getItemFilterBucket(t.category) === tab.key : false;
                  });
                });

                const filteredStock = rawStock.filter((id) => {
                  if (shopBuyCategory === 'all') return true;
                  const t = ITEM_TEMPLATES[id];
                  return t ? getItemFilterBucket(t.category) === shopBuyCategory : false;
                });

                const filteredSell = player.inventory.filter((inst) => {
                  if (shopSellCategory === 'all') return true;
                  const t = ITEM_TEMPLATES[inst.templateId];
                  return t ? getItemFilterBucket(t.category) === shopSellCategory : false;
                });

                return (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {/* Buy Catalog */}
                    <div className="space-y-2">
                      <div className="flex items-center justify-between text-xs font-semibold text-[#c8b392]">
                        <span>
                          {activeNpc.role === 'equip_merchant'
                            ? 'Equipment Catalog'
                            : 'Available Wares'}
                        </span>
                        <span className="font-mono-num text-amber-300">Your Gold: {player.gold}G</span>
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
                        {filteredStock.map((id) => {
                          const tpl = ITEM_TEMPLATES[id];
                          if (!tpl) return null;
                          const price = Math.max(1, Math.round(tpl.baseValue * discountMult));
                          const isEquip = ['weapon', 'helm', 'armor', 'boots', 'accessory'].includes(tpl.category);
                          const reqCheck = isEquip ? checkGearRequirements(player, tpl) : null;
                          const reqOk = !reqCheck || reqCheck.ok;
                          const reqBadge = reqCheck
                            ? reqCheck.reqSkillLv > 1
                              ? `${reqCheck.skillLabel} Lv.${reqCheck.reqSkillLv}`
                              : `Lv.${reqCheck.reqBaseLv}`
                            : '';
                          const wAff = tpl.weaponType ? getWeaponAffinity(player.activeJob, tpl.weaponType) : null;
                          const aAff = !tpl.weaponType && tpl.armorClass ? getArmorAffinity(player.activeJob, tpl.armorClass) : null;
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
                                    {isEquip && reqCheck && (
                                      <span className={`text-[10px] font-mono-num ${reqOk ? 'text-[#b8a58a]' : 'text-rose-400'}`}>
                                        {reqBadge}
                                      </span>
                                    )}
                                  </div>
                                  {isEquip ? (
                                    <div className="text-[10px] font-mono-num text-[#c7b599] flex flex-wrap gap-x-1.5">
                                      {tpl.atk ? <span>ATK+{tpl.atk}</span> : null}
                                      {tpl.mag ? <span>MAG+{tpl.mag}</span> : null}
                                      {tpl.def ? <span>DEF+{tpl.def}</span> : null}
                                      {tpl.crit ? <span>CRIT+{tpl.crit}%</span> : null}
                                      {tpl.critDmg ? <span>CDMG+{tpl.critDmg}%</span> : null}
                                      {tpl.maxHp ? <span>HP+{tpl.maxHp}</span> : null}
                                      {tpl.maxMp ? <span>MP+{tpl.maxMp}</span> : null}
                                      <span className="text-amber-300/90">+1-10%</span>
                                    </div>
                                  ) : (
                                    <div className="text-[10px] text-[#9c8a70] truncate">{tpl.description}</div>
                                  )}
                                  {wAff && (
                                    <div className={`text-[10px] ${wAff.status === 'penalty' ? 'text-rose-400' : 'text-emerald-400'}`}>
                                      {WEAPON_TYPE_LABELS[tpl.weaponType!]} · {wAff.status === 'penalty' ? 'Job Penalty' : 'Compatible'}
                                    </div>
                                  )}
                                  {aAff && tpl.armorClass && (
                                    <div className={`text-[10px] ${aAff.status === 'penalty' ? 'text-rose-400' : 'text-emerald-400'}`}>
                                      {ARMOR_CLASS_LABELS[tpl.armorClass]} · {aAff.status === 'penalty' ? 'Job Penalty' : 'Compatible'}
                                    </div>
                                  )}
                                </div>
                              </div>
                              <button
                                disabled={!reqOk}
                                title={reqCheck?.reason || `Buy for ${price} Gold`}
                                onClick={() => buyItem(id)}
                                className={`px-2.5 py-1 text-xs font-bold rounded shrink-0 font-mono-num ${
                                  reqOk
                                    ? 'bg-[#c88d32] hover:bg-[#dba142] text-[#140f0a] cursor-pointer'
                                    : 'bg-[#251d15] text-rose-400/90 border border-rose-900/50 cursor-not-allowed'
                                }`}
                              >
                                {reqOk ? `${price}G` : 'Locked'}
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    {/* Sell Inventory with Category Filter Bar */}
                    <div className="space-y-2">
                      <div className="text-xs font-semibold text-[#c8b392]">Sell Equipment &amp; Items</div>

                      <div className="flex flex-wrap gap-1 pb-1 border-b border-[#2e2318]">
                        {ITEM_FILTER_TABS.map((tab) => {
                          const cnt =
                            tab.key === 'all'
                              ? player.inventory.length
                              : player.inventory.filter((inst) => {
                                  const t = ITEM_TEMPLATES[inst.templateId];
                                  return t ? getItemFilterBucket(t.category) === tab.key : false;
                                }).length;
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
                              : 'No sellable items in this category.'}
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
                                    {tpl.minLevel ? `Grade Lv.${tpl.minLevel} · ` : ''}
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

          {/* === CAMPFIRE MODAL === */}
          {activeModal === 'campfire' && (
            <div className="space-y-4 max-w-md mx-auto text-center">
              <img
                src={getSpriteDataUrl('campfire')}
                alt="Campfire"
                className="w-16 h-16 pixelated mx-auto"
              />
              <p className="text-xs text-[#cbbba0]">
                Rest beside the campfire to fully restore HP, MP, and Stamina and clear status ailments (advances time by 6 hours; slightly reduces Hunger &amp; Thirst).
              </p>
              <div className="flex flex-wrap justify-center gap-3">
                <button
                  onClick={() => {
                    restAtCampfireOrInn(player, world, false);
                    onRest(false);
                    onClose();
                  }}
                  className="px-5 py-2.5 bg-[#c88d32] hover:bg-[#dba142] text-[#140f0a] font-bold text-xs rounded cursor-pointer"
                >
                  Rest 6 Hours
                </button>
                <button
                  onClick={() => onSwitchModal('crafting')}
                  className="px-4 py-2.5 bg-[#2a2016] hover:bg-[#382b1d] border border-[#6b5336] text-[#f4e6cc] font-semibold text-xs rounded cursor-pointer"
                >
                  Cook Food
                </button>
                <button
                  onClick={onClose}
                  className="px-4 py-2.5 bg-[#1e1711] hover:bg-[#2c2219] text-[#cbbba0] text-xs rounded cursor-pointer"
                >
                  Close
                </button>
              </div>
            </div>
          )}

          {/* === SETTINGS, CONTROLS & FULL GUIDE MODAL === */}
          {activeModal === 'settings' && (
            <div className="space-y-4 max-w-2xl mx-auto">
              {/* Settings Tabs */}
              <div className="flex items-center gap-1.5 border-b border-[#34281b] pb-2">
                <button
                  onClick={() => {
                    audio.uiClick();
                    setSettingsTab('general');
                    setRebinding(null);
                    setRebindError(null);
                  }}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-bold cursor-pointer transition ${
                    settingsTab === 'general'
                      ? 'bg-[#c88d32] text-[#140f0a]'
                      : 'bg-[#1c1610] text-[#cbbba0] hover:bg-[#2a2016]'
                  }`}
                >
                  <Settings className="w-3.5 h-3.5" />
                  General
                </button>
                <button
                  onClick={() => {
                    audio.uiClick();
                    setSettingsTab('controls');
                    setRebinding(null);
                    setRebindError(null);
                  }}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-bold cursor-pointer transition ${
                    settingsTab === 'controls'
                      ? 'bg-[#c88d32] text-[#140f0a]'
                      : 'bg-[#1c1610] text-[#cbbba0] hover:bg-[#2a2016]'
                  }`}
                >
                  <Keyboard className="w-3.5 h-3.5" />
                  Controls
                </button>
                <button
                  onClick={() => {
                    audio.uiClick();
                    setSettingsTab('guide');
                    setRebinding(null);
                    setRebindError(null);
                  }}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-bold cursor-pointer transition ${
                    settingsTab === 'guide'
                      ? 'bg-[#c88d32] text-[#140f0a]'
                      : 'bg-[#1c1610] text-[#cbbba0] hover:bg-[#2a2016]'
                  }`}
                >
                  <BookOpen className="w-3.5 h-3.5" />
                  Guide &amp; Tutorial
                </button>
              </div>

              {settingsNotice && (
                <div className="px-3 py-2 bg-[#231b12] border border-[#6b5336] rounded text-xs text-amber-200">
                  {settingsNotice}
                </div>
              )}

              {/* TAB 1: GENERAL */}
              {settingsTab === 'general' && (
                <div className="space-y-4">
                  <div className="p-3.5 bg-[#1a140f] border border-[#3a2d1f] rounded flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div>
                      <div className="font-display font-bold text-sm text-[#f7ebd4]">
                        {player.name} — {activeJob.name} (Lv.{player.baseLevel})
                      </div>
                      <div className="text-[#a8957a] mt-0.5">
                        Location: {world.regions[player.regionId]?.name} · Day {world.day} · Turn {world.turn}
                      </div>
                    </div>
                    <div className="font-mono-num text-amber-300 font-bold">{player.gold} Gold</div>
                  </div>

                  <div className="space-y-2.5">
                    <div className="text-xs font-bold uppercase tracking-wider text-[#b79f7d]">
                      Audio &amp; Save Data (Auto-saves every 10s &amp; after battles)
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <button
                        onClick={() => {
                          onToggleMute();
                          setSettingsNotice(muted ? 'Sound effects enabled.' : 'Sound effects muted.');
                        }}
                        className="flex items-center justify-between px-4 py-3 bg-[#1d1711] hover:bg-[#281f17] border border-[#423324] rounded text-xs text-[#f0e2c8] cursor-pointer"
                      >
                        <span className="flex items-center gap-2 font-semibold">
                          {muted ? <VolumeX className="w-4 h-4 text-rose-400" /> : <Volume2 className="w-4 h-4 text-emerald-400" />}
                          Game Sound Effects
                        </span>
                        <span className={`font-mono-num font-bold ${muted ? 'text-rose-400' : 'text-emerald-400'}`}>
                          {muted ? 'MUTED' : 'ON'}
                        </span>
                      </button>

                      <button
                        onClick={() => {
                          onSave();
                          setSettingsNotice('Game progress saved to local storage!');
                        }}
                        className="flex items-center justify-center gap-2 px-4 py-3 bg-[#261d13] hover:bg-[#35281a] border border-[#6b5336] rounded text-xs font-bold text-amber-200 cursor-pointer"
                      >
                        <Save className="w-4 h-4 text-amber-300" />
                        Save Game Now
                      </button>
                    </div>
                  </div>

                  <div className="space-y-2.5 pt-2 border-t border-[#2e241a]">
                    <div className="text-xs font-bold uppercase tracking-wider text-[#b79f7d]">Exit Game</div>
                    {!confirmExit ? (
                      <button
                        onClick={() => {
                          setConfirmReset(false);
                          setConfirmExit(true);
                        }}
                        className="w-full flex items-center justify-center gap-2 py-3 bg-[#2b1f15] hover:bg-[#3a2a1c] border border-[#805e32] text-[#f7ebd4] font-bold text-xs rounded cursor-pointer"
                      >
                        <LogOut className="w-4 h-4 text-amber-400" />
                        Exit to Main Menu
                      </button>
                    ) : (
                      <div className="p-3.5 bg-[#221912] border border-[#8c6737] rounded space-y-2.5">
                        <div className="text-xs text-[#f5e7ce] font-semibold">
                          Save your progress before returning to the Main Menu?
                        </div>
                        <div className="flex flex-wrap gap-2">
                          <button
                            onClick={() => onExitToTitle(true)}
                            className="flex-1 py-2 px-3 bg-[#c88d32] hover:bg-[#dba142] text-[#140f0a] font-bold text-xs rounded cursor-pointer"
                          >
                            Save &amp; Exit
                          </button>
                          <button
                            onClick={() => onExitToTitle(false)}
                            className="py-2 px-3 bg-[#2c1a17] hover:bg-[#3d231f] border border-rose-900/70 text-rose-300 font-semibold text-xs rounded cursor-pointer"
                          >
                            Exit Without Saving
                          </button>
                          <button
                            onClick={() => setConfirmExit(false)}
                            className="py-2 px-3 bg-[#1d1711] hover:bg-[#2a2118] text-[#cbbba0] text-xs rounded cursor-pointer"
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    )}

                    {!confirmReset ? (
                      <button
                        onClick={() => {
                          setConfirmExit(false);
                          setConfirmReset(true);
                        }}
                        className="w-full flex items-center justify-center gap-2 py-2.5 bg-[#1d1312] hover:bg-[#2b1917] border border-rose-950 text-rose-300/90 font-semibold text-xs rounded cursor-pointer"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        Delete Save &amp; Start New Character
                      </button>
                    ) : (
                      <div className="p-3.5 bg-[#241413] border border-rose-800/80 rounded space-y-2.5">
                        <div className="text-xs text-rose-200 font-semibold">
                          Warning: Your saved game will be permanently deleted and you will return to Character Creation. Continue?
                        </div>
                        <div className="flex gap-2">
                          <button
                            onClick={onStartFreshGame}
                            className="flex-1 py-2 px-3 bg-rose-700 hover:bg-rose-600 text-white font-bold text-xs rounded cursor-pointer"
                          >
                            Yes, Delete &amp; Restart
                          </button>
                          <button
                            onClick={() => setConfirmReset(false)}
                            className="py-2 px-4 bg-[#1d1711] hover:bg-[#2a2118] text-[#cbbba0] text-xs rounded cursor-pointer"
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* TAB 2: CUSTOM KEYBIND CONTROLS */}
              {settingsTab === 'controls' && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 bg-[#1a140f] border border-[#3a2d1f] rounded text-[11px] text-[#cbbba0]">
                    <span>
                      Click any button to rebind. Duplicate keys are blocked within the same mode, while{' '}
                      <strong className="text-amber-300">Overworld and Battle keys may share the same key</strong> for comfort.
                    </span>
                    <button
                      onClick={() => {
                        onResetKeybinds();
                        setRebinding(null);
                        setRebindError(null);
                        setSettingsNotice('Controls reset to default layout.');
                      }}
                      className="px-2.5 py-1 rounded bg-[#2a2016] hover:bg-[#3a2b1c] border border-[#5a4326] text-amber-200 font-semibold cursor-pointer shrink-0"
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
                        Walk step-by-step across 19 open-world zones (Lv. 1–50). Glowing rings mark harvestable ores, herbs, timber, and wild food. Keep Hunger &amp; Thirst above 25% to prevent ATK/MAG penalties, and rest at Campfires or Inns.
                      </p>
                    </div>
                    <div className="p-3 rounded bg-[#18130e] border border-[#32261a] space-y-1">
                      <div className="font-bold text-rose-300">2. Combat &amp; Boss Shields</div>
                      <p className="text-[11px] text-[#c4b299] leading-relaxed">
                        Your action executes first, followed by a 1-second delay before allies and enemies strike. Guard reduces damage by 35%, clears Stun/Freeze, and restores +10 STM &amp; +5 MP. Bosses start with a cyan Boss Shield (5%–15% Max HP) that must be broken before damaging their HP.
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
                          <span className="text-amber-300 font-semibold">Piercing Strikes:</span> Ignores 25%–45% + flat DEF (higher on Elites &amp; Bosses). Only <span className="text-cyan-300 font-semibold">50%</span> is blocked by Player Shield — the remaining <span className="text-rose-300 font-semibold">50% pierces straight to HP</span>. Guard (-35% DMG) still reduces total damage.
                        </p>
                        <p>
                          <span className="text-rose-300 font-semibold">Boss &amp; Elite Arts:</span> Signature heavy or AoE attacks (Boss every 2nd round, Elite every 3rd) that <span className="text-rose-200 font-semibold">cannot be dodged</span>. Watch the round count and Guard or heal beforehand.
                        </p>
                        <p>
                          <span className="text-sky-300 font-semibold">Stun, Freeze &amp; Debuffs:</span> Stun/Freeze skip your turn — <span className="text-sky-200 font-semibold">Guard</span> blocks incoming Stun/Freeze and clears them. Watch for Armor Break (-DEF), Curse (-ATK/MAG), and Bleed/Poison/Burn damage over time.
                        </p>
                        <p>
                          <span className="text-purple-300 font-semibold">MP Drain, Lifesteal &amp; Buffs:</span> Casters, Undead, and Bosses can drain MP, leech HP from hits, or cast ATK/DEF self-buffs. Carry potions and eliminate casters early.
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              <div className="flex justify-end pt-1">
                <button
                  onClick={onClose}
                  className="px-5 py-2 bg-[#c88d32] hover:bg-[#dba142] text-[#140f0a] font-bold text-xs rounded cursor-pointer"
                >
                  Resume
                </button>
              </div>
            </div>
          )}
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
