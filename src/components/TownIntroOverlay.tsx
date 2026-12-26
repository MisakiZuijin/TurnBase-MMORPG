import React, { useEffect, useMemo, useState } from 'react';
import { RegionState } from '../types/game';
import { CameraFocusTarget } from '../engine/renderer';
import { getSpriteDataUrl } from '../engine/sprites';
import { audio } from '../engine/audio';
import { ArrowRight, Compass, ShieldAlert, Sparkles } from 'lucide-react';

interface TownIntroStop {
  npcId: string;
  roleLabel: string;
  speech: string;
  tip: string;
}

const TOWN_TOUR_STOPS: TownIntroStop[] = [
  {
    npcId: 'npc_quest_board',
    roleLabel: 'Bounty & Quest Board',
    speech:
      'Welcome to Valdris Square, adventurer! Start every expedition at the Quest Board. Dynamic bounties scale automatically with your Main Level and refresh with fresh contracts the moment you claim rewards.',
    tip: 'Open World Map (M) anytime to see exact region routes marked for every active quest.',
  },
  {
    npcId: 'npc_guild',
    roleLabel: 'Adventurers Guild Master',
    speech:
      'I am Commander Eldrin of the Adventurers Guild. Speak with me to unlock new Jobs, switch classes while preserving each Job’s own Base Level and Stat Allocation, and awaken Tier 2 & secret Tier 3 advancements.',
    tip: 'Your Global Main Level never resets when switching Jobs, and inherited passives carry over at 50% power.',
  },
  {
    npcId: 'npc_smith',
    roleLabel: 'Blacksmith Forge, Enchant & Reforge',
    speech:
      'Master Torin at your anvil! I sell level-tiered weapons, enchant your gear using rare Enchant Stones, and Reforge equipment to reroll its Rarity, Grade Roll %, and Crit stats without losing your +Enchant rank.',
    tip: 'Enchant Stones drop from wild mobs (2–4%), Elites (10–15%), and Bosses (20–25%).',
  },
  {
    npcId: 'npc_equip_merch',
    roleLabel: 'Armory & Sub-Weapon Outfitter',
    speech:
      'Merchant Garen here! Need sturdy armor, boots, accessories, or job-specific Sub-Weapons? Off-hand Sub-Weapons grant automatic Follow-Up Strikes or Guard Deflections during battle!',
    tip: 'Every purchase uses the unified Rarity Gacha — even shop gear can roll Rare, Epic, or Legendary.',
  },
  {
    npcId: 'npc_merch',
    roleLabel: 'Apothecary & Field Provisions',
    speech:
      'Greetings, traveler. I am Lady Lyra. Stock up on HP/MP Elixirs, Regeneration Tonics, Antidotes, Lockpicks, Smoke Bombs, and travel rations before heading into the wilds or deep dungeons.',
    tip: 'Potion and Food buffs stack cleanly with Skill buffs under separate buff categories.',
  },
  {
    npcId: 'npc_storage',
    roleLabel: 'Valdris Warehouse & Storage',
    speech:
      'Vault Keeper Bram watches over the Valdris Warehouse. Store spare gear, alternate Job weapons, dungeon keys, Enchant Stones, and extra rations safely here whenever your pack grows heavy.',
    tip: 'Items placed in the Warehouse remain safe across every expedition and Job change.',
  },
  {
    npcId: 'npc_dummy',
    roleLabel: 'Real-Time Training Dummy',
    speech:
      'Before risking your life in dangerous regions, strike the Training Dummy directly in real time! Left-Click for basic attacks, fire skills with keys 1–6, and watch live DPS numbers right above the dummy.',
    tip: 'Press Space beside the Training Dummy to cycle its Armor DEF (0 / 12 / 25 / 40) with zero menu interruption.',
  },
  {
    npcId: 'npc_merc_guild',
    roleLabel: 'Mercenary Guildmaster',
    speech:
      'Captain Vance reporting! Never face elite packs alone. Hire seasoned mercenaries who automatically scale to your current Main Level, fight with their own Job skills, and can have their gear upgraded right here.',
    tip: 'You can adventure with up to 3 total party members (you + 2 mercenaries or allies).',
  },
  {
    npcId: 'npc_tavern',
    roleLabel: 'Golden Hearth Tavern Keeper',
    speech:
      'Pull up a stool at the Golden Hearth! I am Barkeep Rowan. Pick up hearty tavern roasts, spiced stews, and warm ales to keep your Hunger and Thirst topped off with lingering combat buffs.',
    tip: 'Each Job has its own Max Hunger and Max Thirst capacity tailored to its discipline.',
  },
  {
    npcId: 'npc_inn',
    roleLabel: 'Warm Dawn Innkeeper',
    speech:
      'And finally, welcome to Warm Dawn Inn! Standing inside Valdris Village or beside any Campfire restores your HP, MP, and Stamina naturally at 2.5x speed, and you can cook meals anytime. Valdris stands behind you — good luck out there!',
    tip: 'You are now ready to explore Valdris Village and claim your first bounty.',
  },
];

interface TownIntroOverlayProps {
  townRegion: RegionState;
  onFocusChange: (focus: CameraFocusTarget | null) => void;
  onComplete: () => void;
}

export const TownIntroOverlay: React.FC<TownIntroOverlayProps> = ({
  townRegion,
  onFocusChange,
  onComplete,
}) => {
  const stops = useMemo(() => {
    return TOWN_TOUR_STOPS.map((stop) => {
      const npc = townRegion.npcs.find((n) => n.id === stop.npcId);
      if (npc) return { ...stop, npc };
      if (stop.npcId === 'npc_dummy') {
        const dummy = townRegion.monsters.find((m) => m.isTrainingDummy);
        if (dummy) {
          return {
            ...stop,
            npc: {
              id: dummy.id,
              name: dummy.name,
              title: 'Real-Time Combat Dummy',
              role: 'training_dummy' as const,
              spriteKey: dummy.spriteKey,
              x: dummy.x,
              y: dummy.y,
              level: 1,
              hp: dummy.hp,
              maxHp: dummy.maxHp,
              atk: 0,
              def: dummy.def,
              range: 1,
              dialogue: [],
            },
          };
        }
      }
      return null;
    }).filter((x): x is TownIntroStop & { npc: NonNullable<RegionState['npcs'][number]> } => !!x);
  }, [townRegion.npcs, townRegion.monsters]);

  const [stepIdx, setStepIdx] = useState(0);
  const current = stops[stepIdx];

  // Drive smooth camera zoom-in & golden NPC spotlight on every step
  useEffect(() => {
    if (!current) {
      onFocusChange(null);
      onComplete();
      return;
    }
    onFocusChange({
      tileX: current.npc.x,
      tileY: current.npc.y,
      zoom: 1.85,
      highlightNpcId: current.npc.id,
    });
  }, [current, onFocusChange, onComplete]);

  // Strictly block Escape / movement / menu shortcuts while unskippable intro is active
  useEffect(() => {
    const blockKeys = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();
    };
    window.addEventListener('keydown', blockKeys, true);
    return () => window.removeEventListener('keydown', blockKeys, true);
  }, []);

  if (!current) return null;

  const isLast = stepIdx >= stops.length - 1;

  const handleNext = () => {
    audio.uiClick();
    if (isLast) {
      onFocusChange(null);
      onComplete();
    } else {
      setStepIdx((i) => i + 1);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col justify-between pointer-events-auto"
      onClick={(e) => {
        // Block clicking outside to dismiss — strictly unskippable
        e.stopPropagation();
      }}
    >
      {/* Top Cinematic Letterbox Bar (No Skip Button!) */}
      <div className="bg-gradient-to-b from-[#090705]/95 via-[#090705]/70 to-transparent px-4 py-3 flex items-center justify-between border-b border-amber-500/20">
        <div className="flex items-center gap-2.5">
          <Compass className="w-4 h-4 text-amber-400 animate-spin" style={{ animationDuration: '9s' }} />
          <div>
            <div className="font-display text-xs sm:text-sm font-bold tracking-wider text-amber-200 uppercase">
              Valdris Village Orientation
            </div>
            <div className="text-[11px] text-[#b8a382]">
              Meeting the Townsfolk &amp; Essential Facilities
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 text-[11px] font-mono-num">
          <span className="flex items-center gap-1 px-2.5 py-1 rounded bg-amber-950/70 border border-amber-700/60 text-amber-200">
            <ShieldAlert className="w-3 h-3 text-amber-400" />
            Required Tour · {stepIdx + 1} / {stops.length}
          </span>
        </div>
      </div>

      {/* Bottom RPG Dialogue Box */}
      <div className="bg-gradient-to-t from-[#090705] via-[#090705]/85 to-transparent pt-8 pb-5 px-3 sm:px-6 flex justify-center">
        <div className="w-full max-w-3xl bg-[#16110c]/98 border-2 border-[#c8923a] rounded-md shadow-[0_12px_48px_rgba(0,0,0,0.92)] overflow-hidden">
          <div className="px-4 py-2 bg-gradient-to-r from-[#281d12] via-[#1f160e] to-[#17110b] border-b border-[#4a3723] flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="font-display text-base font-bold text-[#fbecc9] truncate">
                {current.npc.name}
              </span>
              <span className="text-[11px] font-semibold text-amber-300 bg-amber-950/70 border border-amber-700/50 px-2 py-0.5 rounded shrink-0">
                {current.roleLabel}
              </span>
            </div>
            {/* Progress Dots */}
            <div className="hidden sm:flex items-center gap-1">
              {stops.map((st, idx) => (
                <span
                  key={st.npcId}
                  className={`h-1.5 rounded-full transition-all ${
                    idx === stepIdx
                      ? 'w-5 bg-amber-400'
                      : idx < stepIdx
                        ? 'w-2 bg-amber-700'
                        : 'w-1.5 bg-[#3b2e21]'
                  }`}
                />
              ))}
            </div>
          </div>

          <div className="p-4 flex flex-col sm:flex-row items-start sm:items-center gap-4">
            {/* Highlighted NPC Portrait Frame */}
            <div className="w-20 h-20 rounded bg-[#0e0b08] border-2 border-amber-500/60 shadow-[0_0_20px_rgba(245,158,11,0.22)] flex items-center justify-center shrink-0">
              <img
                src={getSpriteDataUrl(current.npc.spriteKey)}
                alt={current.npc.name}
                className="w-16 h-16 pixelated"
              />
            </div>

            {/* Speech & Tip */}
            <div className="flex-1 space-y-2 min-w-0">
              <p className="text-sm text-[#f4e6ca] leading-relaxed">{current.speech}</p>
              <div className="flex items-center gap-1.5 text-xs text-amber-300/90 bg-[#211810] border border-[#3f2f1f] rounded px-2.5 py-1.5">
                <Sparkles className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                <span>{current.tip}</span>
              </div>
            </div>

            {/* Only Next / Finish button — Zero Skip! */}
            <button
              type="button"
              onClick={handleNext}
              className="w-full sm:w-auto px-5 py-3 rounded bg-[#c88d32] hover:bg-[#dca245] text-[#140f0a] font-bold text-sm flex items-center justify-center gap-1.5 cursor-pointer shrink-0 shadow-lg transition-colors"
            >
              <span>{isLast ? 'Begin Adventure' : 'Next'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
