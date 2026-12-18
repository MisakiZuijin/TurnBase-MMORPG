import React, { useState } from 'react';
import {
  BookOpen,
  Compass,
  Shield,
  Sword,
  Sparkles,
  Backpack,
  Wind,
  Crosshair,
  Settings,
  ChevronRight,
  ChevronLeft,
  Check,
  X,
  AlertTriangle,
  Flame,
  Skull,
  Zap,
} from 'lucide-react';
import { KeybindConfig, formatKeyCode } from '../engine/keybinds';

interface TutorialOverlayProps {
  mode: 'overworld' | 'battle';
  keybinds: KeybindConfig;
  onFinish: () => void;
  onOpenSettings?: () => void;
}

const KeyBadge: React.FC<{ code: string }> = ({ code }) => (
  <span className="inline-flex items-center justify-center min-w-[24px] px-1.5 py-0.5 rounded bg-amber-950/80 border border-amber-500/50 text-amber-200 font-mono text-[10px] font-bold shadow-inner">
    {formatKeyCode(code)}
  </span>
);

export const TutorialOverlay: React.FC<TutorialOverlayProps> = ({
  mode,
  keybinds,
  onFinish,
  onOpenSettings,
}) => {
  const [step, setStep] = useState(0);
  const ow = keybinds.overworld;
  const bt = keybinds.battle;

  const totalSteps = 3;

  return (
    <div className="fixed inset-0 z-[75] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
      <div className="w-full max-w-2xl rounded-2xl bg-gradient-to-b from-stone-900 via-stone-950 to-black border-2 border-amber-600/50 shadow-[0_0_50px_rgba(0,0,0,0.85)] overflow-hidden text-stone-100">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 bg-gradient-to-r from-amber-950/70 via-stone-900 to-stone-950 border-b border-amber-700/40">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-amber-500/15 border border-amber-500/40 flex items-center justify-center text-amber-300">
              {mode === 'overworld' ? <Compass className="w-4 h-4" /> : <Sword className="w-4 h-4" />}
            </div>
            <div>
              <h2 className="text-sm sm:text-base font-bold text-amber-200 tracking-wide">
                {mode === 'overworld' ? 'Adventurer Primer — First Steps in Valdris' : 'Combat Briefing — Battle Controls'}
              </h2>
              <p className="text-[11px] text-stone-400">
                First-time guide · Revisit anytime in Settings → Guide &amp; Tutorial
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-[11px] font-mono text-amber-300/90 bg-stone-900/90 border border-stone-700 px-2 py-0.5 rounded">
              {step + 1} / {totalSteps}
            </span>
            <button
              onClick={onFinish}
              className="p-1.5 rounded-lg bg-stone-800/80 hover:bg-stone-700 text-stone-300 hover:text-white transition"
              title="Skip Tutorial"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="p-5 space-y-3.5 max-h-[68vh] overflow-y-auto">
          {mode === 'overworld' && step === 0 && (
            <>
              <div className="text-xs text-stone-300 leading-relaxed">
                Welcome to <span className="text-amber-300 font-semibold">Arthelgard of Valdris</span>! Explore towns, wildlands, and multi-floor dungeons while growing stronger across 10 playable jobs.
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div className="p-3 rounded-xl bg-stone-900/80 border border-stone-700/70 space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-amber-200">Movement</span>
                    <div className="flex items-center gap-1">
                      <KeyBadge code={ow.moveUp} />
                      <KeyBadge code={ow.moveLeft} />
                      <KeyBadge code={ow.moveDown} />
                      <KeyBadge code={ow.moveRight} />
                    </div>
                  </div>
                  <p className="text-[11px] text-stone-400 leading-relaxed">
                    Hold or tap to step steadily tile-by-tile (Arrow keys also work). Walk into a creature to start a turn-based battle.
                  </p>
                </div>

                <div className="p-3 rounded-xl bg-stone-900/80 border border-stone-700/70 space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-amber-200">Interact &amp; Gather</span>
                    <KeyBadge code={ow.interact} />
                  </div>
                  <p className="text-[11px] text-stone-400 leading-relaxed">
                    Press within 1 tile around you to talk to villagers, shops, Guild Masters, open chests, or gather glowing resource nodes (otherwise passes 1 turn).
                  </p>
                </div>

                <div className="p-3 rounded-xl bg-stone-900/80 border border-stone-700/70 space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-emerald-300">Rest / Camp</span>
                    <KeyBadge code={ow.rest} />
                  </div>
                  <p className="text-[11px] text-stone-400 leading-relaxed">
                    Recover HP, MP, and Stamina when no monsters are nearby. Safe villages restore vitals even faster.
                  </p>
                </div>

                <div className="p-3 rounded-xl bg-stone-900/80 border border-stone-700/70 space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-sky-300">Quick Consumables</span>
                    <div className="flex items-center gap-1">
                      <KeyBadge code={ow.quickSlot1} />
                      <KeyBadge code={ow.quickSlot2} />
                      <KeyBadge code={ow.quickSlot3} />
                      <KeyBadge code={ow.quickSlot4} />
                    </div>
                  </div>
                  <p className="text-[11px] text-stone-400 leading-relaxed">
                    Drink potions or eat rations instantly to keep HP, MP, Hunger, and Thirst topped up on the road.
                  </p>
                </div>
              </div>
            </>
          )}

          {mode === 'overworld' && step === 1 && (
            <>
              <div className="text-xs text-stone-300 leading-relaxed">
                Venture beyond Valdris Village to hunt stronger foes, craft higher-tier gear, and conquer multi-floor dungeons.
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div className="p-3 rounded-xl bg-stone-900/80 border border-stone-700/70 space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-amber-200">World Map &amp; Dungeons</span>
                    <KeyBadge code={ow.openWorldMap} />
                  </div>
                  <p className="text-[11px] text-stone-400 leading-relaxed">
                    Check region danger levels and the compact Dungeon Directory (10F to 50F). Entry gates show recommended levels clearly.
                  </p>
                </div>

                <div className="p-3 rounded-xl bg-stone-900/80 border border-rose-800/50 space-y-1">
                  <span className="text-xs font-bold text-rose-300">Dungeon Boss Floors</span>
                  <p className="text-[11px] text-stone-400 leading-relaxed">
                    A Boss guards every 10th floor. Stairs to the next floor stay sealed until the Boss falls — defeating it unlocks the stairs and spawns a <span className="text-amber-300 font-semibold">free keyless Boss Victory Chest</span>!
                  </p>
                </div>

                <div className="p-3 rounded-xl bg-stone-900/80 border border-stone-700/70 space-y-1">
                  <span className="text-xs font-bold text-emerald-300">Survival &amp; Auto-Save</span>
                  <p className="text-[11px] text-stone-400 leading-relaxed">
                    Keep Hunger &amp; Thirst above 25% to avoid ATK/MAG penalties. Progress auto-saves automatically every 10 seconds and after every battle.
                  </p>
                </div>

                <div className="p-3 rounded-xl bg-stone-900/80 border border-stone-700/70 space-y-1">
                  <span className="text-xs font-bold text-purple-300">Crafting &amp; Guild Quests</span>
                  <p className="text-[11px] text-stone-400 leading-relaxed">
                    Gather ores, herbs, and hides to craft gear (<KeyBadge code={ow.openCrafting} />) with bonus rarity rolls, and track Guild bounties (<KeyBadge code={ow.openQuests} />).
                  </p>
                </div>
              </div>
            </>
          )}

          {mode === 'overworld' && step === 2 && (
            <>
              <div className="text-xs text-stone-300 leading-relaxed">
                Manage your build anytime using the HUD shortcuts below, or remap your keys in Settings.
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                <div className="p-2.5 rounded-xl bg-stone-900/80 border border-stone-700/70">
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-xs font-bold text-amber-200">Character</span>
                    <KeyBadge code={ow.openCharacter} />
                  </div>
                  <p className="text-[10px] text-stone-400">Spend stat points, change Jobs, check Mastery &amp; Life Skills.</p>
                </div>
                <div className="p-2.5 rounded-xl bg-stone-900/80 border border-stone-700/70">
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-xs font-bold text-amber-200">Inventory</span>
                    <KeyBadge code={ow.openInventory} />
                  </div>
                  <p className="text-[10px] text-stone-400">Equip weapons &amp; armor, use consumables, filter by category.</p>
                </div>
                <div className="p-2.5 rounded-xl bg-stone-900/80 border border-stone-700/70">
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-xs font-bold text-amber-200">Skill Tree</span>
                    <KeyBadge code={ow.openSkills} />
                  </div>
                  <p className="text-[10px] text-stone-400">Learn &amp; equip up to 6 Active Skills and 4 Passive Skills.</p>
                </div>
                <div className="p-2.5 rounded-xl bg-stone-900/80 border border-stone-700/70">
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-xs font-bold text-amber-200">Crafting</span>
                    <KeyBadge code={ow.openCrafting} />
                  </div>
                  <p className="text-[10px] text-stone-400">Forge weapons, armor, potions, and hearty cooked meals.</p>
                </div>
                <div className="p-2.5 rounded-xl bg-stone-900/80 border border-stone-700/70">
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-xs font-bold text-amber-200">Quests</span>
                    <KeyBadge code={ow.openQuests} />
                  </div>
                  <p className="text-[10px] text-stone-400">View active Guild contracts and claim rewards in town.</p>
                </div>
                <div className="p-2.5 rounded-xl bg-stone-900/80 border border-amber-700/50">
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-xs font-bold text-amber-300">Settings</span>
                    <span className="px-1.5 py-0.5 rounded bg-stone-800 border border-stone-600 font-mono text-[10px] text-stone-200">Esc</span>
                  </div>
                  <p className="text-[10px] text-stone-400">Customize controls, audio, or read the complete manual.</p>
                </div>
              </div>
              {onOpenSettings && (
                <div className="flex items-center justify-between px-3 py-2 rounded-xl bg-amber-950/30 border border-amber-700/40 text-[11px] text-amber-200/90">
                  <span className="flex items-center gap-1.5">
                    <Settings className="w-3.5 h-3.5 text-amber-400" />
                    Want to customize your keyboard controls right away?
                  </span>
                  <button
                    onClick={() => {
                      onFinish();
                      onOpenSettings();
                    }}
                    className="px-2.5 py-1 rounded-lg bg-amber-600 hover:bg-amber-500 text-stone-950 font-bold text-[11px] transition"
                  >
                    Open Settings
                  </button>
                </div>
              )}
            </>
          )}

          {mode === 'battle' && step === 0 && (
            <>
              <div className="text-xs text-stone-300 leading-relaxed">
                This is your first battle! Every action button at the bottom of the screen can be clicked or triggered with its shortcut key:
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div className="p-3 rounded-xl bg-amber-950/30 border border-amber-600/40 flex items-start gap-2.5">
                  <Sword className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                  <div className="space-y-0.5 flex-1">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-amber-200">Attack</span>
                      <KeyBadge code={bt.attack} />
                    </div>
                    <p className="text-[11px] text-stone-400">
                      Basic weapon strike against your selected target. Free of MP/STM cost and builds Weapon Mastery.
                    </p>
                  </div>
                </div>

                <div className="p-3 rounded-xl bg-purple-950/30 border border-purple-600/40 flex items-start gap-2.5">
                  <Sparkles className="w-4 h-4 text-purple-300 shrink-0 mt-0.5" />
                  <div className="space-y-0.5 flex-1">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-purple-200">Equipped Skills</span>
                      <div className="flex items-center gap-0.5">
                        <KeyBadge code={bt.skill1} />
                        <span className="text-[10px] text-stone-500">–</span>
                        <KeyBadge code={bt.skill6} />
                      </div>
                    </div>
                    <p className="text-[11px] text-stone-400">
                      Cast up to 6 equipped active skills for AoE damage, heals, shields, or buffs. Watch MP &amp; cooldowns.
                    </p>
                  </div>
                </div>

                <div className="p-3 rounded-xl bg-sky-950/30 border border-sky-600/40 flex items-start gap-2.5">
                  <Shield className="w-4 h-4 text-sky-300 shrink-0 mt-0.5" />
                  <div className="space-y-0.5 flex-1">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-sky-200">Guard</span>
                      <KeyBadge code={bt.guard} />
                    </div>
                    <p className="text-[11px] text-stone-400">
                      Reduces incoming enemy damage by <span className="text-sky-300 font-semibold">35%</span>, clears Stun/Freeze, and restores +10 STM &amp; +5 MP.
                    </p>
                  </div>
                </div>

                <div className="p-3 rounded-xl bg-emerald-950/30 border border-emerald-600/40 flex items-start gap-2.5">
                  <Backpack className="w-4 h-4 text-emerald-300 shrink-0 mt-0.5" />
                  <div className="space-y-0.5 flex-1">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-emerald-200">Battle Items</span>
                      <KeyBadge code={bt.items} />
                    </div>
                    <p className="text-[11px] text-stone-400">
                      Open your pouch to drink HP/MP potions, apply buffs, throw Fire/Poison Flasks, or drop a Smoke Bomb.
                    </p>
                  </div>
                </div>

                <div className="sm:col-span-2 p-2.5 rounded-xl bg-stone-900/80 border border-stone-700/70 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Wind className="w-4 h-4 text-stone-300 shrink-0" />
                    <span className="text-[11px] text-stone-300">
                      <span className="font-bold text-stone-100">Flee</span> — Attempt to retreat if outmatched (AGI boosts success; Bosses are harder to escape).
                    </span>
                  </div>
                  <KeyBadge code={bt.flee} />
                </div>
              </div>
            </>
          )}

          {mode === 'battle' && step === 1 && (
            <>
              <div className="text-xs text-stone-300 leading-relaxed flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
                <span>
                  Beware of <span className="text-rose-300 font-semibold">dangerous enemy attacks</span>! Reading enemy threats lets you Guard, heal, or break targets before lethal hits land.
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div className="p-3 rounded-xl bg-rose-950/35 border border-rose-600/50 flex items-start gap-2.5">
                  <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                  <div className="space-y-1 flex-1">
                    <span className="text-xs font-bold text-rose-200">Piercing Strikes (PIERCE)</span>
                    <p className="text-[11px] text-stone-300 leading-relaxed">
                      Ignores <span className="text-amber-300 font-semibold">25%–45% + flat DEF</span> (stronger on Elites &amp; Bosses). Against a Player Shield, only <span className="text-cyan-300 font-semibold">50%</span> is absorbed by Shield — the remaining <span className="text-rose-300 font-semibold">50% pierces directly to HP</span>! Guard (-35% DMG) still reduces total damage.
                    </p>
                  </div>
                </div>

                <div className="p-3 rounded-xl bg-amber-950/35 border border-amber-600/50 flex items-start gap-2.5">
                  <Skull className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                  <div className="space-y-1 flex-1">
                    <span className="text-xs font-bold text-amber-200">Boss Arts &amp; Elite Arts</span>
                    <p className="text-[11px] text-stone-300 leading-relaxed">
                      Bosses unleash signature <span className="text-rose-300 font-semibold">BOSS ARTS</span> every 2nd round and Elites strike with <span className="text-amber-300 font-semibold">ELITE ARTS</span> every 3rd round. These heavy/AoE strikes <span className="text-rose-200 font-semibold">cannot be dodged</span> — Guard or heal before those rounds!
                    </p>
                  </div>
                </div>

                <div className="p-3 rounded-xl bg-sky-950/30 border border-sky-600/45 flex items-start gap-2.5">
                  <Flame className="w-4 h-4 text-orange-400 shrink-0 mt-0.5" />
                  <div className="space-y-1 flex-1">
                    <span className="text-xs font-bold text-sky-200">Stun, Freeze &amp; Debuffs</span>
                    <p className="text-[11px] text-stone-300 leading-relaxed">
                      <span className="text-sky-300 font-semibold">Stun/Freeze</span> skip your turn — press <span className="text-sky-200 font-semibold">Guard</span> to block &amp; clear them. Watch out for <span className="text-amber-300 font-semibold">Armor Break</span> (-DEF), <span className="text-purple-300 font-semibold">Curse</span> (-ATK/MAG), and <span className="text-orange-300 font-semibold">Bleed / Poison / Burn</span> damage over time.
                    </p>
                  </div>
                </div>

                <div className="p-3 rounded-xl bg-purple-950/30 border border-purple-600/45 flex items-start gap-2.5">
                  <Zap className="w-4 h-4 text-purple-300 shrink-0 mt-0.5" />
                  <div className="space-y-1 flex-1">
                    <span className="text-xs font-bold text-purple-200">MP Drain, Lifesteal &amp; Buffs</span>
                    <p className="text-[11px] text-stone-300 leading-relaxed">
                      Casters, Undead, and high-tier Bosses can <span className="text-purple-300 font-semibold">drain your MP</span>, <span className="text-rose-300 font-semibold">leech HP</span> from hits, or buff their own ATK/DEF. Carry potions and focus dangerous casters down early.
                    </p>
                  </div>
                </div>
              </div>
            </>
          )}

          {mode === 'battle' && step === 2 && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div className="p-3 rounded-xl bg-stone-900/80 border border-stone-700/70 space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-amber-200 flex items-center gap-1.5">
                      <Crosshair className="w-3.5 h-3.5 text-amber-400" />
                      Target Selection
                    </span>
                    <KeyBadge code={bt.cycleTarget} />
                  </div>
                  <p className="text-[11px] text-stone-400 leading-relaxed">
                    Click any enemy directly in the battle arena, click their enemy card, or press your Switch Target key to pick who you attack.
                  </p>
                </div>

                <div className="p-3 rounded-xl bg-cyan-950/30 border border-cyan-600/40 space-y-1.5">
                  <span className="text-xs font-bold text-cyan-200 flex items-center gap-1.5">
                    <Shield className="w-3.5 h-3.5 text-cyan-300" />
                    Boss Base Shield &amp; Player Shield
                  </span>
                  <p className="text-[11px] text-stone-400 leading-relaxed">
                    Bosses begin combat with a cyan <span className="text-cyan-300 font-semibold">Boss Shield</span> (5%–15% of Max HP). Break their shield to damage their HP! Cast Shield skills to block non-piercing hits (and 50% of Piercing strikes).
                  </p>
                </div>

                <div className="sm:col-span-2 p-3 rounded-xl bg-stone-900/80 border border-amber-700/40 space-y-1">
                  <span className="text-xs font-bold text-amber-200 flex items-center gap-1.5">
                    <BookOpen className="w-3.5 h-3.5 text-amber-400" />
                    Turn Flow &amp; Custom Controls
                  </span>
                  <p className="text-[11px] text-stone-300 leading-relaxed">
                    Your attack or skill resolves first, followed by a 1-second pause before allies and enemies counterattack so you can clearly read every strike. You can rebind Battle and Overworld keys separately in <span className="text-amber-300 font-semibold">Settings → Controls</span>!
                  </p>
                </div>
              </div>
            </>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between px-5 py-3 bg-stone-950/90 border-t border-stone-800">
          <button
            onClick={onFinish}
            className="text-xs text-stone-400 hover:text-stone-200 transition"
          >
            Skip Guide
          </button>

          <div className="flex items-center gap-2">
            {step > 0 && (
              <button
                onClick={() => setStep((s) => Math.max(0, s - 1))}
                className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-stone-800 hover:bg-stone-700 text-stone-200 text-xs font-semibold transition"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                Back
              </button>
            )}
            {step < totalSteps - 1 ? (
              <button
                onClick={() => setStep((s) => Math.min(totalSteps - 1, s + 1))}
                className="flex items-center gap-1 px-4 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-500 text-stone-950 text-xs font-bold transition shadow"
              >
                Next
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            ) : (
              <button
                onClick={onFinish}
                className="flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-stone-950 text-xs font-bold transition shadow"
              >
                <Check className="w-3.5 h-3.5" />
                {mode === 'overworld' ? 'Begin Adventure' : 'Enter Battle'}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
