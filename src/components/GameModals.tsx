import React, { useEffect, useState } from 'react';
import {
  ActiveModal,
  ChestEntity,
  CraftingRecipe,
  EquipSlot,
  JobId,
  LifeSkillKey,
  NpcEntity,
  PartyTactic,
  PlayerState,
  Quest,
  RegionId,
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
  ITEM_TEMPLATES,
  MERCHANT_SHOP_STOCK,
  RARITY_CONFIG,
} from '../data/items';
import {
  addItemToInventory,
  countItem,
  craftRecipe,
  dismissPartyAlly,
  equipItem,
  getDerivedStats,
  getKeyForTier,
  getLockpickChance,
  grantExperience,
  hasPassive,
  openChest,
  pushLog,
  recruitNpcToParty,
  restAtCampfireOrInn,
  setAllyTactic,
} from '../engine/gameLogic';
import { getSpriteDataUrl } from '../engine/sprites';
import { audio } from '../engine/audio';
import { LogOut, RotateCcw, Save, Volume2, VolumeX, X } from 'lucide-react';

interface GameModalsProps {
  activeModal: ActiveModal;
  player: PlayerState;
  world: WorldState;
  activeChest: ChestEntity | null;
  activeNpc: NpcEntity | null;
  muted: boolean;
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

const STAT_META: Record<StatKey, { label: string; desc: string }> = {
  str: { label: 'STR', desc: 'Serangan Fisik' },
  dex: { label: 'DEX', desc: 'Kritis & Lockpick' },
  int: { label: 'INT', desc: 'Sihir & Max MP' },
  vit: { label: 'VIT', desc: 'Max HP & Tahan Lapar' },
  agi: { label: 'AGI', desc: 'Dodge & Stamina' },
  wis: { label: 'WIS', desc: 'Regen MP & Heal' },
  luk: { label: 'LUK', desc: 'Drop, Kritis & Peti' },
};

const LIFE_SKILL_LABELS: Record<LifeSkillKey, string> = {
  cooking: 'Memasak (Cooking)',
  alchemy: 'Meracik (Alchemy)',
  lockpicking: 'Membuka Kunci (Lockpicking)',
  smithing: 'Menempa (Smithing)',
  foraging: 'Mengumpulkan Bahan (Foraging)',
};

const SLOT_LABELS: Record<EquipSlot, string> = {
  weapon: 'Senjata',
  helm: 'Kepala',
  armor: 'Zirah',
  boots: 'Sepatu',
  accessory: 'Aksesori',
};

export const GameModals: React.FC<GameModalsProps> = ({
  activeModal,
  player,
  world,
  activeChest,
  activeNpc,
  muted,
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
  const [craftTab, setCraftTab] = useState<'cooking' | 'alchemy' | 'smithing'>('cooking');
  const [craftNotice, setCraftNotice] = useState<string | null>(null);
  const [equipNotice, setEquipNotice] = useState<string | null>(null);
  const [partyNotice, setPartyNotice] = useState<string | null>(null);
  const [confirmDismissId, setConfirmDismissId] = useState<string | null>(null);
  const [npcNotice, setNpcNotice] = useState<string | null>(null);
  const [chestResult, setChestResult] = useState<string | null>(null);
  const [settingsNotice, setSettingsNotice] = useState<string | null>(null);
  const [confirmExit, setConfirmExit] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);

  useEffect(() => {
    setCraftNotice(null);
    setEquipNotice(null);
    setPartyNotice(null);
    setConfirmDismissId(null);
    setNpcNotice(null);
    setChestResult(null);
    setSettingsNotice(null);
    setConfirmExit(false);
    setConfirmReset(false);
  }, [activeModal, activeChest?.id, activeNpc?.id]);

  if (!activeModal) return null;

  const derived = getDerivedStats(player);
  const activeJob = JOBS[player.activeJob];
  const discountMult = hasPassive(player, 'bard') ? 0.8 : 1.0;

  const allocateStat = (k: StatKey) => {
    if (player.statPoints <= 0) return;
    player.statPoints -= 1;
    player.stats[k] += 1;
    const d = getDerivedStats(player);
    player.maxHp = d.maxHp;
    player.maxMp = d.maxMp;
    player.maxStamina = d.maxStamina;
    audio.uiClick();
    onMutate();
  };

  const switchJob = (targetJob: JobId) => {
    if (targetJob === player.activeJob) return;
    const inTown = world.regions[player.regionId].isSafeZone;
    if (!inTown) {
      pushLog(world, 'Ganti Job hanya dapat dilakukan di Desa Valdris (Guild).', 'system');
      audio.error();
      onMutate();
      return;
    }
    const cost = player.jobProgress[targetJob].level > 1 ? 0 : 40;
    if (player.gold < cost) {
      audio.error();
      pushLog(world, `Butuh ${cost} Gold untuk mendaftar Job baru di Guild.`, 'system');
      onMutate();
      return;
    }
    player.gold -= cost;
    player.activeJob = targetJob;
    // Ensure cross-class passives don't duplicate active job
    player.equippedPassives = player.equippedPassives.filter((p) => p !== targetJob);
    const d = getDerivedStats(player);
    player.maxHp = d.maxHp;
    player.maxMp = d.maxMp;
    player.hp = Math.min(player.hp, player.maxHp);
    player.mp = Math.min(player.mp, player.maxMp);
    audio.levelUp();
    pushLog(world, `Berganti Job aktif menjadi ${JOBS[targetJob].name}!`, 'system');
    onMutate();
  };

  const toggleCrossPassive = (jobId: JobId) => {
    if (player.jobProgress[jobId].level < 2) return;
    if (player.equippedPassives.includes(jobId)) {
      player.equippedPassives = player.equippedPassives.filter((j) => j !== jobId);
    } else {
      if (player.equippedPassives.length >= 3) {
        audio.error();
        return;
      }
      player.equippedPassives.push(jobId);
    }
    audio.uiClick();
    onMutate();
  };

  const acceptQuest = (q: Quest) => {
    if (player.quests.some((pq) => pq.id === q.id)) return;
    player.quests.push({ ...q });
    world.guildBoardQuests = world.guildBoardQuests.filter((gq) => gq.id !== q.id);
    audio.uiClick();
    pushLog(world, `Menerima misi Guild: "${q.title}".`, 'quest');
    onMutate();
  };

  const claimQuest = (q: Quest) => {
    if (!q.completed || q.claimed) return;
    q.claimed = true;
    player.gold += q.rewardGold;
    grantExperience(player, world, q.rewardExp, q.rewardJobExp);
    if (q.rewardItemId) {
      addItemToInventory(player, createItemInstance(q.rewardItemId, 1));
    }
    audio.levelUp();
    pushLog(
      world,
      `Klaim hadiah "${q.title}": +${q.rewardGold} Gold, +${q.rewardExp} EXP${
        q.rewardItemId ? `, +${ITEM_TEMPLATES[q.rewardItemId]?.name}` : ''
      }!`,
      'quest'
    );
    onMutate();
  };

  const buyItem = (templateId: string) => {
    const tpl = ITEM_TEMPLATES[templateId];
    if (!tpl) return;
    const price = Math.max(1, Math.round(tpl.baseValue * discountMult));
    if (player.gold < price) {
      audio.error();
      setNpcNotice(`Gold tidak cukup! Butuh ${price} Gold.`);
      return;
    }
    player.gold -= price;
    addItemToInventory(player, createItemInstance(templateId, 1));
    audio.coin();
    setNpcNotice(`Membeli ${tpl.name} seharga ${price} Gold.`);
    pushLog(world, `Membeli ${tpl.name} (-${price} Gold).`, 'loot');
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
    setNpcNotice(`Menjual ${inst.name} (+${sellPrice} Gold).`);
    onMutate();
  };

  const repairAllGear = () => {
    const cost = Math.round(25 * discountMult);
    if (player.gold < cost) {
      audio.error();
      setNpcNotice(`Gold tidak cukup untuk perbaikan (${cost} Gold).`);
      return;
    }
    player.gold -= cost;
    Object.values(player.equipment).forEach((eq) => {
      if (eq && eq.maxDurability) eq.durability = eq.maxDurability;
    });
    audio.chestOpen();
    setNpcNotice(`Seluruh senjata & zirah diperbaiki hingga 100% (-${cost} Gold).`);
    onMutate();
  };

  const assignQuickSlot = (templateId: string, slotIdx: number) => {
    player.quickSlots[slotIdx] = templateId;
    audio.uiClick();
    onMutate();
  };

  const titles: Record<Exclude<ActiveModal, null>, string> = {
    character: 'Status Karakter, Senjata & Keahlian',
    inventory: 'Ransel & Perlengkapan',
    jobs: 'Sistem Job & Cross-Class Passives',
    crafting: 'Memasak, Alkemia & Menempa',
    quests: 'Misi, Papan Guild & Party',
    worldmap: 'Peta Dunia & Dungeon Valdris',
    chest: 'Peti Harta Karun',
    npc: activeNpc ? `${activeNpc.name} — ${activeNpc.title}` : 'Interaksi NPC',
    campfire: 'Api Unggun Perkemahan',
    settings: 'Pengaturan & Keluar Permainan',
  };

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center p-3 md:p-6 bg-black/72"
      onClick={onClose}
    >
      <div
        className="w-full max-w-4xl max-h-[88vh] bg-[#16120e] border border-[#56422c] rounded-md shadow-2xl flex flex-col overflow-hidden"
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
          {/* === CHARACTER & PROGRESSION === */}
          {activeModal === 'character' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div className="space-y-4">
                <div className="flex items-center gap-4 pb-3 border-b border-[#2e241a]">
                  <img
                    src={getSpriteDataUrl(`job_${player.activeJob}`)}
                    alt={player.name}
                    className="w-14 h-16 pixelated bg-[#1e1812] p-1 rounded border border-[#453524]"
                  />
                  <div>
                    <div className="font-display text-lg font-bold text-[#f7ebd4]">{player.name}</div>
                    <div className="text-xs text-[#d4a24c]">
                      Base Lv. {player.baseLevel} · {activeJob.name} (Job Lv. {player.jobProgress[player.activeJob].level})
                    </div>
                    <div className="text-xs font-mono-num text-[#a8957a] mt-1">
                      Base EXP: {player.baseExp}/{player.baseNextExp} · Job EXP: {player.jobProgress[player.activeJob].exp}/{player.jobProgress[player.activeJob].nextExp}
                    </div>
                  </div>
                </div>

                {/* Stat Allocation */}
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-semibold text-[#c8b392]">Alokasi Statistik Dasar</span>
                    <span className="text-xs font-mono-num font-bold text-amber-300">
                      Poin Tersedia: {player.statPoints}
                    </span>
                  </div>
                  <div className="space-y-1.5">
                    {(Object.keys(STAT_META) as StatKey[]).map((k) => (
                      <div
                        key={k}
                        className="flex items-center justify-between bg-[#1c1611] border border-[#30251a] rounded px-3 py-1.5"
                      >
                        <div>
                          <span className="font-mono-num font-bold text-[#f4e6cc] mr-2">{STAT_META[k].label}</span>
                          <span className="text-xs text-[#9e8c72]">{STAT_META[k].desc}</span>
                        </div>
                        <div className="flex items-center gap-2.5">
                          <span className="font-mono-num font-bold text-[#f7ebd4] w-7 text-right">
                            {player.stats[k]}
                          </span>
                          <button
                            disabled={player.statPoints <= 0}
                            onClick={() => allocateStat(k)}
                            className={`px-2 py-0.5 text-xs font-bold rounded cursor-pointer ${
                              player.statPoints > 0
                                ? 'bg-[#c88d32] hover:bg-[#dba142] text-[#140f0a]'
                                : 'bg-[#2a2118] text-[#6d5d4b] cursor-not-allowed'
                            }`}
                          >
                            +1
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Combat Summary */}
                <div className="grid grid-cols-3 gap-2 pt-2 border-t border-[#2e241a] text-center">
                  <StatBox label="ATK Fisik" value={derived.atk} />
                  <StatBox label="MAG Sihir" value={derived.mag} />
                  <StatBox label="DEF Zirah" value={derived.def} />
                  <StatBox label="Kritis" value={`${derived.critChance}%`} />
                  <StatBox label="Dodge" value={`${derived.dodgeChance}%`} />
                  <StatBox label="Jangkauan" value={`${derived.attackRange} Kotak`} />
                </div>

                {/* Active Gear Penalties */}
                {derived.gearPenalties.length > 0 && (
                  <div className="p-2.5 bg-red-950/40 border border-red-800/60 rounded space-y-1">
                    <div className="text-[11px] font-bold text-red-300">
                      Penalti Perlengkapan Tidak Sesuai Job ({activeJob.name})
                    </div>
                    {derived.gearPenalties.map((p, idx) => (
                      <div key={idx} className="text-[11px] text-red-200/90">
                        · {p}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Right Column: Weapon Mastery & Life Skills */}
              <div className="space-y-5">
                <div>
                  <div className="text-xs font-semibold text-[#c8b392] mb-2">
                    Penguasaan Senjata (Weapon Mastery)
                  </div>
                  <div className="grid grid-cols-1 gap-1.5">
                    {(Object.keys(WEAPON_TYPE_LABELS) as WeaponType[]).map((w) => {
                      const m = player.weaponMastery[w];
                      const pct = Math.round((m.exp / m.nextExp) * 100);
                      return (
                        <div key={w} className="bg-[#1b1510] border border-[#2d2319] rounded px-3 py-1.5">
                          <div className="flex justify-between text-xs mb-1">
                            <span className="text-[#e6d7bd]">{WEAPON_TYPE_LABELS[w]}</span>
                            <span className="font-mono-num text-[#d4a24c]">
                              Lv.{m.level} ({m.exp}/{m.nextExp})
                            </span>
                          </div>
                          <div className="h-1.5 bg-[#2a2118] rounded-sm overflow-hidden">
                            <div className="h-full bg-amber-500" style={{ width: `${pct}%` }} />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <div className="text-xs font-semibold text-[#c8b392] mb-2">
                    Keahlian Hidup &amp; Utilitas (Life Skills)
                  </div>
                  <div className="space-y-1.5">
                    {(Object.keys(LIFE_SKILL_LABELS) as LifeSkillKey[]).map((k) => {
                      const ls = player.lifeSkills[k];
                      const pct = Math.round((ls.exp / ls.nextExp) * 100);
                      return (
                        <div key={k} className="bg-[#1b1510] border border-[#2d2319] rounded px-3 py-1.5">
                          <div className="flex justify-between text-xs mb-1">
                            <span className="text-[#e6d7bd]">{LIFE_SKILL_LABELS[k]}</span>
                            <span className="font-mono-num text-emerald-400">
                              Lv.{ls.level} ({ls.exp}/{ls.nextExp})
                            </span>
                          </div>
                          <div className="h-1.5 bg-[#2a2118] rounded-sm overflow-hidden">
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
                    <span className="font-semibold text-[#c8b392]">Perlengkapan Aktif</span>
                    <span className="text-[11px] text-[#9c8a70]">
                      Zirah Cocok: {activeJob.preferredArmorClasses.map((a) => ARMOR_CLASS_LABELS[a]).join(' / ')}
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
                            {tpl && (
                              <span className="font-mono-num text-[#b8a58a]">Grade Lv.{tpl.minLevel || 1}</span>
                            )}
                          </div>
                          {eq && tpl && rar ? (
                            <>
                              <div className="text-xs font-bold truncate" style={{ color: rar.color }}>
                                {eq.name}
                              </div>
                              <div className="text-[11px] font-mono-num text-[#bfb097]">
                                {(tpl.atk || eq.bonusAtk) ? `ATK+${(tpl.atk || 0) + eq.bonusAtk} ` : ''}
                                {(tpl.mag || eq.bonusMag) ? `MAG+${(tpl.mag || 0) + eq.bonusMag} ` : ''}
                                {(tpl.def || eq.bonusDef) ? `DEF+${(tpl.def || 0) + eq.bonusDef} ` : ''}
                                {(tpl.crit || eq.bonusCrit) ? `CRIT+${(tpl.crit || 0) + eq.bonusCrit}%` : ''}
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
                            <div className="text-xs text-[#6f5e4b]">Kosong</div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Inventory List */}
                <div className="md:col-span-7 space-y-2.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-[#c8b392]">Isi Ransel ({player.inventory.length} Jenis Item)</span>
                    <span className="font-mono-num text-[#fbbf24] font-bold">{player.gold} Gold</span>
                  </div>
                  <div className="space-y-1.5 max-h-[55vh] overflow-y-auto pr-1">
                    {player.inventory.length === 0 && (
                      <div className="text-xs text-[#8a7962] py-8 text-center">Ransel kosong.</div>
                    )}
                    {player.inventory.map((inst) => {
                      const tpl = ITEM_TEMPLATES[inst.templateId];
                      if (!tpl) return null;
                      const rar = RARITY_CONFIG[inst.rarity];
                      const isEquip = ['weapon', 'helm', 'armor', 'boots', 'accessory'].includes(tpl.category);
                      const isUsable = ['potion', 'food', 'drink', 'utility'].includes(tpl.category) && tpl.utilityAction !== 'lockpick';
                      const reqLv = tpl.minLevel || 1;
                      const lvMet = player.baseLevel >= reqLv;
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
                                {inst.quantity > 1 && (
                                  <span className="text-[11px] font-mono-num text-[#f3e6cf]">x{inst.quantity}</span>
                                )}
                                {isEquip && (
                                  <span
                                    className={`text-[10px] font-mono-num font-semibold ${
                                      lvMet ? 'text-[#b6a282]' : 'text-rose-400'
                                    }`}
                                  >
                                    · Grade Lv.{reqLv}
                                  </span>
                                )}
                              </div>
                              <div className="text-[11px] text-[#9e8c72] truncate">{tpl.description}</div>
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
                            {isEquip && (
                              <button
                                disabled={!lvMet}
                                onClick={() => {
                                  const res = equipItem(player, world, inst.uid);
                                  setEquipNotice(res.msg);
                                  onMutate();
                                }}
                                className={`px-2.5 py-1 text-xs font-semibold rounded ${
                                  lvMet
                                    ? 'bg-[#c88d32] hover:bg-[#dba142] text-[#140f0a] cursor-pointer'
                                    : 'bg-[#251d15] text-rose-400/90 border border-rose-900/50 cursor-not-allowed'
                                }`}
                              >
                                {lvMet ? 'Pakai' : `Butuh Lv.${reqLv}`}
                              </button>
                            )}
                            {isUsable && (
                              <>
                                <button
                                  onClick={() => onUseInventoryItem(inst.templateId)}
                                  className="px-2.5 py-1 text-xs font-semibold bg-emerald-700 hover:bg-emerald-600 text-white rounded cursor-pointer"
                                >
                                  {tpl.throwable ? 'Battle' : 'Gunakan'}
                                </button>
                                <button
                                  onClick={() => assignQuickSlot(inst.templateId, 0)}
                                  title="Pasang ke Quick-Slot 5"
                                  className="px-2 py-1 text-[10px] bg-[#2a2118] hover:bg-[#3a2d20] text-[#cbbba0] rounded cursor-pointer"
                                >
                                  Slot 5
                                </button>
                              </>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* === JOBS & CROSS-CLASS PASSIVES === */}
          {activeModal === 'jobs' && (
            <div className="space-y-5">
              {/* Active Job Skills */}
              <div className="p-3.5 bg-[#1b1510] border border-[#3d2f20] rounded">
                <div className="flex items-center justify-between mb-2">
                  <div>
                    <span className="font-display font-bold text-base text-[#f7ebd4]">{activeJob.name}</span>
                    <span className="text-xs text-[#d4a24c] ml-2">
                      Job Lv. {player.jobProgress[player.activeJob].level} · {activeJob.role}
                    </span>
                  </div>
                  <span className="text-xs text-[#9c8a70]">
                    Ganti Job gratis/murah saat berada di Desa Valdris
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {activeJob.skills.map((sk) => {
                    const unlocked = player.jobProgress[player.activeJob].level >= sk.unlockJobLevel;
                    return (
                      <div
                        key={sk.id}
                        className={`p-2.5 rounded border text-xs ${
                          unlocked ? 'bg-[#14100c] border-[#463625]' : 'bg-[#110d0a] border-[#261e16] opacity-60'
                        }`}
                      >
                        <div className="flex justify-between font-bold text-[#f3e6cf]">
                          <span>{sk.name}</span>
                          <span className="font-mono-num text-[11px] text-[#93c5fd]">
                            MP {sk.mpCost} · STM {sk.staminaCost} · CD {sk.cooldown}
                          </span>
                        </div>
                        <div className="text-[#a8957a] mt-1">{sk.description}</div>
                        {!unlocked && (
                          <div className="text-amber-400 mt-1 font-semibold">
                            Terbuka di Job Lv. {sk.unlockJobLevel}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Cross-Class Passive Slots (Max 3) */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-semibold text-[#c8b392]">
                    Slot Pasif Cross-Class ({player.equippedPassives.length}/3 Terpasang)
                  </span>
                  <span className="text-[11px] text-[#9c8a70]">
                    Capai Job Lv. 2 untuk membuka pasif &amp; memasangnya lintas Job
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {JOB_LIST.map((j) => {
                    const unlocked = player.jobProgress[j.id].level >= 2;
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
                            Aktif (Utama)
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
                            {equipped ? 'Lepas' : 'Pasang'}
                          </button>
                        ) : (
                          <span className="text-[11px] font-mono-num text-[#7a6955] whitespace-nowrap">
                            Butuh JLv.2
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Multi-Job Switcher */}
              <div>
                <div className="text-xs font-semibold text-[#c8b392] mb-2">
                  Daftar 10 Job (Ganti Job di Desa Valdris)
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                  {JOB_LIST.map((j) => {
                    const isCurrent = j.id === player.activeJob;
                    const lv = player.jobProgress[j.id].level;
                    return (
                      <button
                        key={j.id}
                        disabled={isCurrent}
                        onClick={() => switchJob(j.id)}
                        className={`flex flex-col items-center p-2.5 rounded border text-center cursor-pointer ${
                          isCurrent
                            ? 'bg-[#2a2016] border-[#d4a24c]'
                            : 'bg-[#1a140f] border-[#30251a] hover:border-[#8e6f45]'
                        }`}
                      >
                        <img src={getSpriteDataUrl(`job_${j.id}`)} alt={j.name} className="w-10 h-11 pixelated mb-1" />
                        <div className="text-xs font-bold text-[#f4e6cc]">{j.name}</div>
                        <div className="text-[10px] font-mono-num text-[#a8957a]">JLv.{lv}</div>
                        <div className="text-[10px] mt-1 text-amber-300 font-semibold">
                          {isCurrent ? 'Aktif' : lv > 1 ? 'Ganti (Gratis)' : 'Daftar (40G)'}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* === CRAFTING / COOKING / ALCHEMY / SMITHING === */}
          {activeModal === 'crafting' && (
            <div className="space-y-4">
              <div className="flex items-center gap-2 border-b border-[#34291d] pb-2">
                {(
                  [
                    ['cooking', `Memasak (Lv.${player.lifeSkills.cooking.level})`],
                    ['alchemy', `Alkemia (Lv.${player.lifeSkills.alchemy.level})`],
                    ['smithing', `Menempa (Lv.${player.lifeSkills.smithing.level})`],
                  ] as const
                ).map(([tab, label]) => (
                  <button
                    key={tab}
                    onClick={() => {
                      setCraftTab(tab);
                      setCraftNotice(null);
                    }}
                    className={`px-3.5 py-1.5 text-xs font-semibold rounded cursor-pointer ${
                      craftTab === tab
                        ? 'bg-[#c88d32] text-[#140f0a]'
                        : 'bg-[#1d1711] text-[#cbbba0] hover:bg-[#2b2219]'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              {craftNotice && (
                <div className="px-3 py-2 bg-[#231b12] border border-[#6b5336] rounded text-xs text-amber-200">
                  {craftNotice}
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                {CRAFTING_RECIPES.filter((r) => r.station === craftTab).map((rec: CraftingRecipe) => {
                  const outTpl = ITEM_TEMPLATES[rec.outputItemId];
                  const hasAll = rec.ingredients.every((ing) => countItem(player, ing.itemId) >= ing.qty);
                  return (
                    <div
                      key={rec.id}
                      className="p-3 bg-[#1b1510] border border-[#34291d] rounded flex flex-col justify-between gap-2"
                    >
                      <div className="flex items-start gap-2.5">
                        <img
                          src={getSpriteDataUrl(outTpl.spriteKey)}
                          alt={rec.name}
                          className="w-8 h-8 pixelated bg-[#120e0b] p-1 rounded border border-[#2d2319]"
                        />
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-[#f4e6cc]">{rec.name}</div>
                          <div className="text-[11px] text-[#9e8c72]">{rec.description}</div>
                        </div>
                      </div>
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
                        disabled={!hasAll}
                        onClick={() => {
                          const res = craftRecipe(player, world, rec);
                          setCraftNotice(res.msg);
                          onMutate();
                        }}
                        className={`w-full py-1.5 text-xs font-bold rounded cursor-pointer ${
                          hasAll
                            ? 'bg-[#c88d32] hover:bg-[#dba142] text-[#140f0a]'
                            : 'bg-[#261e16] text-[#6d5d4b] cursor-not-allowed'
                        }`}
                      >
                        Buat {rec.name}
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
                <div className="text-xs font-semibold text-[#c8b392]">Misi Aktif Anda ({player.quests.length})</div>
                {player.quests.length === 0 && (
                  <div className="text-xs text-[#8a7962] p-4 bg-[#1a140f] border border-[#2d2319] rounded">
                    Belum ada misi aktif. Ambil misi dari Papan Guild di sebelah kanan!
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
                      Lokasi: {q.regionHint} · Hadiah: {q.rewardGold}G, {q.rewardExp} EXP
                    </div>
                    {q.completed && !q.claimed && (
                      <button
                        onClick={() => claimQuest(q)}
                        className="mt-1 px-3 py-1 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold rounded cursor-pointer"
                      >
                        Klaim Hadiah
                      </button>
                    )}
                    {q.claimed && <div className="text-[11px] text-emerald-400 font-semibold">Selesai &amp; Diklaim</div>}
                  </div>
                ))}

                {/* Party Management Section (Tactics + Cancellable Dismissal) */}
                <div className="pt-3 border-t border-[#2e241a] space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-[#c8b392]">
                      Manajemen Party &amp; Summon ({player.allies.length})
                    </span>
                    <span className="text-[10px] text-[#9b886e]">
                      Dapat dibatalkan kapan saja
                    </span>
                  </div>
                  {partyNotice && (
                    <div className="px-2.5 py-1.5 bg-[#221a11] border border-[#6b5336] rounded text-[11px] text-amber-200">
                      {partyNotice}
                    </div>
                  )}
                  {player.allies.length === 0 ? (
                    <div className="text-xs text-[#8a7962]">
                      Bicara dengan NPC Petualang (Alden, Sera, Mira, Doran, Vex) di peta untuk merekrut anggota Party!
                    </div>
                  ) : (
                    player.allies.map((al) => {
                      const tactic = al.tactic || 'aggressive';
                      const isConfirming = confirmDismissId === al.id;
                      return (
                        <div key={al.id} className="p-2.5 bg-[#1b1510] border border-[#34291d] rounded space-y-2">
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2.5">
                              <img src={getSpriteDataUrl(al.spriteKey)} alt={al.name} className="w-8 h-9 pixelated" />
                              <div>
                                <div className="text-xs font-bold text-[#f4e6cc]">{al.name}</div>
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
                                Batalkan Party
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
                                  Ya, Keluarkan
                                </button>
                                <button
                                  onClick={() => setConfirmDismissId(null)}
                                  className="px-2 py-1 text-[11px] bg-[#2a2118] hover:bg-[#3a2d20] text-[#d6c6ac] rounded cursor-pointer"
                                >
                                  Tidak
                                </button>
                              </div>
                            )}
                          </div>

                          {/* Ally Tactic Selector */}
                          <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-[#2b2117] text-[10px]">
                            <span className="text-[#9b886e]">Taktik Tempur:</span>
                            <div className="flex items-center gap-1">
                              {(
                                [
                                  ['aggressive', 'Agresif'],
                                  ['defensive', 'Bertahan'],
                                  ['support', 'Fokus Bantu'],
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
                <div className="text-xs font-semibold text-[#c8b392]">Papan Bounty Guild Valdris</div>
                {world.guildBoardQuests.map((q) => (
                  <div key={q.id} className="p-3 bg-[#1a140f] border border-[#34291d] rounded space-y-1.5">
                    <div className="text-xs font-bold text-[#fbbf24]">{q.title}</div>
                    <p className="text-[11px] text-[#b8a58a]">{q.description}</p>
                    <div className="text-[11px] text-[#9c8a70]">
                      Hadiah: {q.rewardGold}G · {q.rewardExp} EXP
                      {q.rewardItemId ? ` · ${ITEM_TEMPLATES[q.rewardItemId]?.name}` : ''}
                    </div>
                    <button
                      onClick={() => acceptQuest(q)}
                      className="px-3 py-1 bg-[#c88d32] hover:bg-[#dba142] text-[#140f0a] text-xs font-bold rounded cursor-pointer"
                    >
                      Terima Misi
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* === WORLD MAP & MULTI-FLOOR DUNGEONS === */}
          {activeModal === 'worldmap' && (
            <div className="space-y-5">
              <p className="text-xs text-[#a8957a]">
                Dunia Valdris kini memiliki <strong className="text-[#f5e7ce]">6 Wilayah Terbuka</strong> dan <strong className="text-amber-300">2 Dungeon Bertingkat (5 Lantai)</strong> yang dibagi berdasarkan tingkat Level bahaya (Tier 1–5). Base Level Anda saat ini: <strong className="text-amber-300">Lv.{player.baseLevel}</strong>.
              </p>

              {(
                [
                  {
                    heading: 'Wilayah Dunia Terbuka (6 Zona)',
                    ids: ['desa_awal', 'padang_rumput', 'hutan_kegelapan', 'lembah_kabut', 'rawa_terkutuk', 'dataran_salju'] as RegionId[],
                  },
                  {
                    heading: 'Dungeon Bertingkat (Reruntuhan Kuno Lt. 1–3 & Gua Vulkanik Lt. 1–2)',
                    ids: ['reruntuhan_kuno', 'reruntuhan_lt2', 'reruntuhan_lt3', 'gua_vulkanik', 'gua_vulkanik_lt2'] as RegionId[],
                  },
                ]
              ).map((group) => (
                <div key={group.heading} className="space-y-2.5">
                  <div className="text-xs font-bold uppercase tracking-wider text-[#d4a24c]">
                    {group.heading}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    {group.ids.map((rid) => {
                      const r = world.regions[rid];
                      if (!r) return null;
                      const isHere = player.regionId === rid;
                      const totalTiles = r.width * r.height;
                      let exploredCount = 0;
                      r.explored.forEach((row) => row.forEach((v) => { if (v) exploredCount++; }));
                      const pct = Math.round((exploredCount / totalTiles) * 100);
                      const unopenedChests = r.chests.filter((c) => !c.opened).length;
                      const readiness = r.isSafeZone
                        ? { label: 'Zona Aman', cls: 'text-emerald-400' }
                        : player.baseLevel < r.minLevel
                          ? { label: `Terlalu Bahaya (Butuh Lv.${r.minLevel}+)`, cls: 'text-rose-400' }
                          : player.baseLevel <= r.maxLevel
                            ? { label: 'Sesuai Level Anda', cls: 'text-amber-300' }
                            : { label: 'Dapat Dikuasai', cls: 'text-lime-400' };
                      return (
                        <div
                          key={rid}
                          className={`p-3.5 rounded border ${
                            isHere ? 'bg-[#291f14] border-[#fbbf24]' : 'bg-[#1a140f] border-[#34291d]'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <span className="font-display font-bold text-sm text-[#f4e6cc] leading-tight">
                              {r.name}
                            </span>
                            {isHere ? (
                              <span className="text-[10px] font-bold text-amber-300 shrink-0">Lokasi Anda</span>
                            ) : r.dungeonFloor && r.dungeonMaxFloors ? (
                              <span className="text-[10px] font-mono-num font-bold text-[#c9b18c] shrink-0">
                                Lt.{r.dungeonFloor}/{r.dungeonMaxFloors}
                              </span>
                            ) : null}
                          </div>
                          <div className="text-xs text-[#c7b394] mt-0.5">{r.dangerLabel}</div>
                          <div className={`text-[11px] font-semibold mt-0.5 ${readiness.cls}`}>{readiness.label}</div>
                          <div className="mt-2 text-[11px] font-mono-num text-[#cbbba0] space-y-0.5">
                            <div>Terjelajah: {pct}% · Peti tersisa: {unopenedChests}</div>
                            <div>Monster aktif: {r.monsters.length}</div>
                          </div>
                          <div className="mt-2 pt-2 border-t border-[#2d2319] text-[11px] text-sky-300 leading-snug">
                            Terhubung: {[...new Set(r.portals.map((p) => world.regions[p.targetRegion]?.name || p.label))].join(', ')}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* === CHEST / LOCKPICK MODAL === */}
          {activeModal === 'chest' && activeChest && (
            <div className="space-y-4 max-w-lg mx-auto">
              <div className="flex items-center gap-4">
                <img
                  src={getSpriteDataUrl(activeChest.opened ? 'chest_opened' : `chest_${activeChest.tier}`)}
                  alt="Peti"
                  className="w-16 h-16 pixelated bg-[#1e1812] p-2 rounded border border-[#4a3a28]"
                />
                <div>
                  <div className="font-display text-lg font-bold text-[#fbbf24]">
                    Peti {activeChest.tier === 'wood' ? 'Kayu' : activeChest.tier === 'bronze' ? 'Perunggu' : activeChest.tier === 'silver' ? 'Perak' : activeChest.tier === 'gold' ? 'Emas' : 'Dungeon Kuno'}
                  </div>
                  <div className="text-xs text-[#b8a58a]">
                    {activeChest.locked
                      ? `Terkunci (Tingkat Kesulitan ${activeChest.difficulty})${activeChest.trapped ? ' · Waspada Jebakan!' : ''}`
                      : 'Tidak terkunci — dapat langsung dibuka!'}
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
                      Buka Peti Kayu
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
                              Gunakan {keyTpl.name} (Dimiliki: {keyQty}) — 100% Sukses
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
                              Bongkar dengan Kawat Lockpick (Dimiliki: {lpQty}) · Peluang {chance}%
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

          {/* === NPC INTERACTION (INN / GUILD / SMITH / MERCHANT / ADVENTURER) === */}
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
                    "{activeNpc.dialogue[0]}"
                  </p>
                  {hasPassive(player, 'bard') && (
                    <div className="text-[11px] text-amber-300 font-semibold">
                      Pasif Penyair aktif: Diskon 20% berlaku!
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
                        setNpcNotice('Anda tidur nyenyak! HP, MP, Stamina, Lapar & Haus pulih 100%.');
                        onRest(true);
                      } else {
                        setNpcNotice('Gold Anda tidak mencukupi.');
                      }
                    }}
                    className="px-5 py-2.5 bg-[#c88d32] hover:bg-[#dba142] text-[#140f0a] font-bold rounded cursor-pointer"
                  >
                    Menginap &amp; Makan Malam ({Math.round(20 * discountMult)} Gold)
                  </button>
                </div>
              )}

              {/* Guild Master */}
              {activeNpc.role === 'guild_master' && (
                <div className="space-y-3">
                  <div className="text-xs text-[#b8a58a]">
                    Pilih layanan Guild Petualang Valdris di bawah ini:
                  </div>
                  <div className="flex flex-wrap gap-3">
                    <button
                      onClick={() => onSwitchModal('quests')}
                      className="px-4 py-2 bg-[#c88d32] hover:bg-[#dba142] text-[#140f0a] text-xs font-bold rounded cursor-pointer"
                    >
                      Buka Papan Misi &amp; Bounty
                    </button>
                    <button
                      onClick={() => onSwitchModal('jobs')}
                      className="px-4 py-2 bg-[#251d15] hover:bg-[#34291d] border border-[#6b5336] text-[#f4e6cc] text-xs font-bold rounded cursor-pointer"
                    >
                      Ganti Job &amp; Pasif Cross-Class
                    </button>
                  </div>
                </div>
              )}

              {/* Adventurer Recruit (Confirm or Cancel) */}
              {activeNpc.role === 'adventurer' && (
                <div className="space-y-3">
                  <div className="text-xs text-[#cbbba0] font-mono-num">
                    HP: {activeNpc.maxHp} · ATK: {activeNpc.atk} · DEF: {activeNpc.def} · Jangkauan: {activeNpc.range} Kotak
                  </div>
                  <div className="text-[11px] text-[#9c8a70]">
                    Anda dapat mengatur taktik atau membatalkan anggota party kapan saja melalui menu Misi &amp; Party (Q).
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
                      Rekrut {activeNpc.name} ke Party ({Math.round((activeNpc.recruitCost || 60) * discountMult)} Gold)
                    </button>
                    <button
                      onClick={onClose}
                      className="px-4 py-2.5 bg-[#241c14] hover:bg-[#33271c] border border-[#4f3d28] text-[#d6c6ac] font-semibold rounded cursor-pointer"
                    >
                      Batal / Nanti Saja
                    </button>
                  </div>
                </div>
              )}

              {/* Merchant, Equipment Merchant & Blacksmith Shops */}
              {(activeNpc.role === 'merchant' || activeNpc.role === 'blacksmith' || activeNpc.role === 'equip_merchant') && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-xs font-semibold text-[#c8b392]">
                      <span>
                        {activeNpc.role === 'equip_merchant'
                          ? 'Katalog Perlengkapan (Senjata, Zirah & Aksesori)'
                          : 'Dagangan Tersedia'}
                      </span>
                      <span className="font-mono-num text-amber-300">Gold Anda: {player.gold}G</span>
                    </div>
                    {activeNpc.role === 'blacksmith' && (
                      <button
                        onClick={repairAllGear}
                        className="w-full py-2 bg-[#2b2015] hover:bg-[#3a2b1c] border border-amber-600/60 text-amber-200 text-xs font-bold rounded cursor-pointer"
                      >
                        Perbaiki Semua Perlengkapan ({Math.round(25 * discountMult)} Gold)
                      </button>
                    )}
                    <div className="space-y-1.5 max-h-72 overflow-y-auto pr-1">
                      {(activeNpc.role === 'merchant'
                        ? MERCHANT_SHOP_STOCK
                        : activeNpc.role === 'equip_merchant'
                          ? EQUIPMENT_MERCHANT_STOCK
                          : BLACKSMITH_SHOP_STOCK
                      ).map((id) => {
                        const tpl = ITEM_TEMPLATES[id];
                        if (!tpl) return null;
                        const price = Math.max(1, Math.round(tpl.baseValue * discountMult));
                        const isEquip = ['weapon', 'helm', 'armor', 'boots', 'accessory'].includes(tpl.category);
                        const reqLv = tpl.minLevel || 1;
                        const lvMet = player.baseLevel >= reqLv;
                        const wAff = tpl.weaponType ? getWeaponAffinity(player.activeJob, tpl.weaponType) : null;
                        const aAff = !tpl.weaponType && tpl.armorClass ? getArmorAffinity(player.activeJob, tpl.armorClass) : null;
                        return (
                          <div
                            key={id}
                            className="flex items-center justify-between gap-2 p-2 bg-[#1b1510] border border-[#30251a] rounded"
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <img src={getSpriteDataUrl(tpl.spriteKey)} alt={tpl.name} className="w-7 h-7 pixelated shrink-0" />
                              <div className="min-w-0">
                                <div className="flex items-center gap-1.5 flex-wrap">
                                  <span className="text-xs font-bold truncate" style={{ color: RARITY_CONFIG[tpl.rarity].color }}>
                                    {tpl.name}
                                  </span>
                                  {isEquip && (
                                    <span className={`text-[10px] font-mono-num ${lvMet ? 'text-[#b8a58a]' : 'text-rose-400'}`}>
                                      Grade Lv.{reqLv}
                                    </span>
                                  )}
                                </div>
                                <div className="text-[10px] text-[#9c8a70] truncate">{tpl.description}</div>
                                {wAff && (
                                  <div className={`text-[10px] ${wAff.status === 'penalty' ? 'text-rose-400' : 'text-emerald-400'}`}>
                                    {WEAPON_TYPE_LABELS[tpl.weaponType!]} · {wAff.status === 'penalty' ? 'Penalti Job' : 'Cocok'}
                                  </div>
                                )}
                                {aAff && tpl.armorClass && (
                                  <div className={`text-[10px] ${aAff.status === 'penalty' ? 'text-rose-400' : 'text-emerald-400'}`}>
                                    {ARMOR_CLASS_LABELS[tpl.armorClass]} · {aAff.status === 'penalty' ? 'Penalti Job' : 'Cocok'}
                                  </div>
                                )}
                              </div>
                            </div>
                            <button
                              onClick={() => buyItem(id)}
                              className="px-2.5 py-1 bg-[#c88d32] hover:bg-[#dba142] text-[#140f0a] text-xs font-bold rounded cursor-pointer shrink-0 font-mono-num"
                            >
                              {price}G
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Sell Inventory */}
                  <div className="space-y-2">
                    <div className="text-xs font-semibold text-[#c8b392]">Jual Perlengkapan &amp; Barang</div>
                    <div className="space-y-1.5 max-h-72 overflow-y-auto pr-1">
                      {player.inventory.length === 0 && (
                        <div className="text-xs text-[#8a7962] py-6 text-center">Ransel kosong.</div>
                      )}
                      {player.inventory.map((inst) => {
                        const tpl = ITEM_TEMPLATES[inst.templateId];
                        if (!tpl) return null;
                        const sellVal = Math.max(2, Math.round(tpl.baseValue * 0.45));
                        return (
                          <div
                            key={inst.uid}
                            className="flex items-center justify-between gap-2 p-2 bg-[#1a140f] border border-[#2d2319] rounded"
                          >
                            <div className="min-w-0">
                              <div className="text-xs truncate" style={{ color: RARITY_CONFIG[inst.rarity].color }}>
                                {inst.name} {inst.quantity > 1 ? `x${inst.quantity}` : ''}
                              </div>
                              {tpl.minLevel && (
                                <div className="text-[10px] font-mono-num text-[#8f7d64]">
                                  Grade Lv.{tpl.minLevel} · {RARITY_CONFIG[inst.rarity].label}
                                </div>
                              )}
                            </div>
                            <button
                              onClick={() => sellItem(inst.uid)}
                              className="px-2.5 py-1 bg-[#2a2118] hover:bg-[#3c2f21] text-amber-300 text-xs font-mono-num rounded cursor-pointer shrink-0"
                            >
                              Jual +{sellVal}G
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* === CAMPFIRE MODAL === */}
          {activeModal === 'campfire' && (
            <div className="space-y-4 max-w-md mx-auto text-center">
              <img
                src={getSpriteDataUrl('campfire')}
                alt="Api Unggun"
                className="w-16 h-16 pixelated mx-auto"
              />
              <p className="text-xs text-[#cbbba0]">
                Hangatkan diri di dekat Api Unggun untuk memulihkan penuh HP, MP, Stamina, dan membersihkan efek buruk (waktu maju 6 jam, Lapar &amp; Haus berkurang sedikit).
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
                  Istirahat 6 Jam
                </button>
                <button
                  onClick={() => onSwitchModal('crafting')}
                  className="px-4 py-2.5 bg-[#2a2016] hover:bg-[#382b1d] border border-[#6b5336] text-[#f4e6cc] font-semibold text-xs rounded cursor-pointer"
                >
                  Masak Makanan
                </button>
                <button
                  onClick={onClose}
                  className="px-4 py-2.5 bg-[#1e1711] hover:bg-[#2c2219] text-[#cbbba0] text-xs rounded cursor-pointer"
                >
                  Tutup
                </button>
              </div>
            </div>
          )}

          {/* === SETTINGS & EXIT GAME MODAL === */}
          {activeModal === 'settings' && (
            <div className="space-y-5 max-w-xl mx-auto">
              {/* Session Summary */}
              <div className="p-3.5 bg-[#1a140f] border border-[#3a2d1f] rounded flex flex-wrap items-center justify-between gap-2 text-xs">
                <div>
                  <div className="font-display font-bold text-sm text-[#f7ebd4]">
                    {player.name} — {activeJob.name} (Lv.{player.baseLevel})
                  </div>
                  <div className="text-[#a8957a] mt-0.5">
                    Lokasi: {world.regions[player.regionId]?.name} · Hari ke-{world.day} · Giliran {world.turn}
                  </div>
                </div>
                <div className="font-mono-num text-amber-300 font-bold">
                  {player.gold} Gold
                </div>
              </div>

              {settingsNotice && (
                <div className="px-3 py-2 bg-[#231b12] border border-[#6b5336] rounded text-xs text-amber-200">
                  {settingsNotice}
                </div>
              )}

              {/* Audio & Save Controls */}
              <div className="space-y-2.5">
                <div className="text-xs font-bold uppercase tracking-wider text-[#b79f7d]">
                  Audio &amp; Penyimpanan
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <button
                    onClick={() => {
                      onToggleMute();
                      setSettingsNotice(muted ? 'Efek suara diaktifkan kembali.' : 'Efek suara dibisukan.');
                    }}
                    className="flex items-center justify-between px-4 py-3 bg-[#1d1711] hover:bg-[#281f17] border border-[#423324] rounded text-xs text-[#f0e2c8] cursor-pointer"
                  >
                    <span className="flex items-center gap-2 font-semibold">
                      {muted ? <VolumeX className="w-4 h-4 text-rose-400" /> : <Volume2 className="w-4 h-4 text-emerald-400" />}
                      Suara Efek Permainan
                    </span>
                    <span className={`font-mono-num font-bold ${muted ? 'text-rose-400' : 'text-emerald-400'}`}>
                      {muted ? 'BISU' : 'AKTIF'}
                    </span>
                  </button>

                  <button
                    onClick={() => {
                      onSave();
                      setSettingsNotice('Permainan berhasil disimpan ke penyimpanan lokal!');
                    }}
                    className="flex items-center justify-center gap-2 px-4 py-3 bg-[#261d13] hover:bg-[#35281a] border border-[#6b5336] rounded text-xs font-bold text-amber-200 cursor-pointer"
                  >
                    <Save className="w-4 h-4 text-amber-300" />
                    Simpan Permainan Sekarang
                  </button>
                </div>
              </div>

              {/* Exit & Reset Controls */}
              <div className="space-y-2.5 pt-2 border-t border-[#2e241a]">
                <div className="text-xs font-bold uppercase tracking-wider text-[#b79f7d]">
                  Keluar Permainan
                </div>

                {!confirmExit ? (
                  <button
                    onClick={() => {
                      setConfirmReset(false);
                      setConfirmExit(true);
                    }}
                    className="w-full flex items-center justify-center gap-2 py-3 bg-[#2b1f15] hover:bg-[#3a2a1c] border border-[#805e32] text-[#f7ebd4] font-bold text-xs rounded cursor-pointer"
                  >
                    <LogOut className="w-4 h-4 text-amber-400" />
                    Keluar ke Menu Utama
                  </button>
                ) : (
                  <div className="p-3.5 bg-[#221912] border border-[#8c6737] rounded space-y-2.5">
                    <div className="text-xs text-[#f5e7ce] font-semibold">
                      Ingin menyimpan progres sebelum keluar ke Menu Utama?
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <button
                        onClick={() => onExitToTitle(true)}
                        className="flex-1 py-2 px-3 bg-[#c88d32] hover:bg-[#dba142] text-[#140f0a] font-bold text-xs rounded cursor-pointer"
                      >
                        Simpan &amp; Keluar
                      </button>
                      <button
                        onClick={() => onExitToTitle(false)}
                        className="py-2 px-3 bg-[#2c1a17] hover:bg-[#3d231f] border border-rose-900/70 text-rose-300 font-semibold text-xs rounded cursor-pointer"
                      >
                        Keluar Tanpa Simpan
                      </button>
                      <button
                        onClick={() => setConfirmExit(false)}
                        className="py-2 px-3 bg-[#1d1711] hover:bg-[#2a2118] text-[#cbbba0] text-xs rounded cursor-pointer"
                      >
                        Batal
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
                    Hapus Save &amp; Mulai Karakter Baru
                  </button>
                ) : (
                  <div className="p-3.5 bg-[#241413] border border-rose-800/80 rounded space-y-2.5">
                    <div className="text-xs text-rose-200 font-semibold">
                      Peringatan: Data penyimpanan saat ini akan dihapus permanen dan Anda akan memulai dari layar pembuatan karakter. Lanjutkan?
                    </div>
                    <div className="flex gap-2">
                      <button
                        onClick={onStartFreshGame}
                        className="flex-1 py-2 px-3 bg-rose-700 hover:bg-rose-600 text-white font-bold text-xs rounded cursor-pointer"
                      >
                        Ya, Hapus &amp; Buat Baru
                      </button>
                      <button
                        onClick={() => setConfirmReset(false)}
                        className="py-2 px-4 bg-[#1d1711] hover:bg-[#2a2118] text-[#cbbba0] text-xs rounded cursor-pointer"
                      >
                        Batal
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* Controls Reference */}
              <div className="pt-2 border-t border-[#2e241a] text-[11px] text-[#9b886e] grid grid-cols-2 gap-x-4 gap-y-1">
                <div><strong className="text-[#d6c5ab]">WASD / Panah / Klik:</strong> Bergerak</div>
                <div><strong className="text-[#d6c5ab]">Spasi:</strong> Tunggu 1 Giliran</div>
                <div><strong className="text-[#d6c5ab]">C / I / K / B / Q / M:</strong> Buka Panel</div>
                <div><strong className="text-[#d6c5ab]">1–4 (Saat Battle):</strong> Gunakan Skill</div>
                <div><strong className="text-[#d6c5ab]">5–8:</strong> Item Cepat</div>
                <div><strong className="text-[#d6c5ab]">Esc:</strong> Tutup / Pengaturan</div>
              </div>

              <div className="flex justify-end">
                <button
                  onClick={onClose}
                  className="px-5 py-2 bg-[#c88d32] hover:bg-[#dba142] text-[#140f0a] font-bold text-xs rounded cursor-pointer"
                >
                  Lanjutkan Bermain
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
