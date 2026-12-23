import { ItemTemplate, WeaponHandedness, WeaponType } from '../types/game';

/**
 * Expanded 1H & 2H Weapon Ladders (Lv. 1 to Lv. 50 in +5 level steps).
 * Adds 8 new weapon classes so every one of the 10 Jobs has BOTH 1-Handed (pairs with Sub-Weapons)
 * and 2-Handed (higher raw ATK/MAG & extended reach) weapon progressions plus rich cross-job options.
 */

interface WeaponTierBracket {
  lv: number;
  skillLv: number;
  tierName: string;
  mult: number;
  price: number;
}

const WEAPON_BRACKETS: WeaponTierBracket[] = [
  { lv: 1,  skillLv: 1,  tierName: 'Iron',        mult: 1.0,  price: 58 },
  { lv: 5,  skillLv: 2,  tierName: 'Tempered',    mult: 2.2,  price: 138 },
  { lv: 10, skillLv: 3,  tierName: 'Silversteel', mult: 3.5,  price: 250 },
  { lv: 15, skillLv: 4,  tierName: 'Runic',       mult: 4.9,  price: 410 },
  { lv: 20, skillLv: 4,  tierName: 'Templar',     mult: 6.3,  price: 540 },
  { lv: 25, skillLv: 5,  tierName: 'Citadel',     mult: 7.9,  price: 760 },
  { lv: 30, skillLv: 6,  tierName: 'Mithril',     mult: 9.6,  price: 1060 },
  { lv: 35, skillLv: 7,  tierName: 'Dragonscale', mult: 11.5, price: 1450 },
  { lv: 40, skillLv: 8,  tierName: 'Sovereign',   mult: 13.7, price: 1980 },
  { lv: 45, skillLv: 9,  tierName: 'Immortal',    mult: 16.2, price: 2680 },
  { lv: 50, skillLv: 10, tierName: 'Aeternum',    mult: 19.0, price: 3650 },
];

interface NewWeaponFamily {
  type: WeaponType;
  handed: WeaponHandedness;
  spriteKey: string;
  noun: string;
  range: number;
  baseAtk: number;
  baseMag?: number;
  baseDef?: number;
  baseMp?: number;
  roleDesc: string;
}

const NEW_WEAPON_FAMILIES: NewWeaponFamily[] = [
  // === NEW 1-HANDED WEAPONS (Pair with Sub-Weapons!) ===
  {
    type: 'hatchet',
    handed: '1H',
    spriteKey: 'icon_hatchet',
    noun: 'War Hatchet',
    range: 1,
    baseAtk: 5.5,
    roleDesc: '1H brutal hand axe for Berserkers & Runesmiths; leaves off-hand free for Sub-Weapons',
  },
  {
    type: 'hand_crossbow',
    handed: '1H',
    spriteKey: 'icon_hand_crossbow',
    noun: 'Hand Crossbow',
    range: 4,
    baseAtk: 5.2,
    roleDesc: '1H rapid pistol-crossbow for Rangers, Assassins & Alchemists; pairs with Quivers & off-hands',
  },
  {
    type: 'wand',
    handed: '1H',
    spriteKey: 'icon_wand',
    noun: 'Arcane Wand',
    range: 3,
    baseAtk: 2.0,
    baseMag: 5.6,
    baseMp: 6,
    roleDesc: '1H spellcasting wand for Arcanists, Clerics, Alchemists & Necromancers; pairs with Orbs & Shields',
  },
  {
    type: 'rapier',
    handed: '1H',
    spriteKey: 'icon_rapier',
    noun: 'Duelist Rapier',
    range: 1,
    baseAtk: 4.8,
    baseMag: 2.5,
    roleDesc: '1H agile fencing blade for Minstrels, Assassins, Rangers & Paladins; pairs cleanly with off-hands',
  },

  // === NEW 2-HANDED WEAPONS (Higher Raw Power & Reach, Occupies Both Hands!) ===
  {
    type: 'greatsword',
    handed: '2H',
    spriteKey: 'icon_greatsword',
    noun: 'Greatsword',
    range: 1,
    baseAtk: 7.0,
    baseDef: 1.0,
    roleDesc: '2H heavy claymore for Paladins, Berserkers & Runesmiths; wide cleave and crushing strike power',
  },
  {
    type: 'spear',
    handed: '2H',
    spriteKey: 'icon_spear',
    noun: 'War Spear',
    range: 2,
    baseAtk: 6.7,
    baseDef: 0.7,
    roleDesc: '2H long-reach polearm for Ronins, Paladins, Rangers, Berserkers & Assassins; strikes foes from afar',
  },
  {
    type: 'katana',
    handed: '1H',
    spriteKey: 'icon_katana',
    noun: 'Uchigatana',
    range: 1,
    baseAtk: 5.7,
    roleDesc: '1H razor-curved katana for Ronins, Assassins, Minstrels & Berserkers; swift iaido arcs & Daisho sub-weapon pairing',
  },
  {
    type: 'scythe',
    handed: '2H',
    spriteKey: 'icon_scythe',
    noun: 'Soul Scythe',
    range: 2,
    baseAtk: 4.2,
    baseMag: 6.9,
    baseMp: 9,
    roleDesc: '2H reaping war-scythe for Necromancers, Assassins, Berserkers & Alchemists; blends dark magic and wide arcs',
  },
];

export const EXPANDED_WEAPON_TEMPLATES: Record<string, ItemTemplate> = {};
export const EXPANDED_WEAPON_SHOP_IDS: string[] = [];

for (const b of WEAPON_BRACKETS) {
  for (const fam of NEW_WEAPON_FAMILIES) {
    const id = `wpn_${fam.type}_lv${b.lv}`;
    const is2H = fam.handed === '2H';
    const priceMult = is2H ? 1.08 : 0.96;

    EXPANDED_WEAPON_TEMPLATES[id] = {
      id,
      name: `${b.tierName} ${fam.noun}`,
      category: 'weapon',
      spriteKey: fam.spriteKey,
      description: `Lv. ${b.lv} [${fam.handed}] ${fam.roleDesc}.`,
      baseValue: Math.round(b.price * priceMult),
      stackable: false,
      rarity: 'common',
      minLevel: b.lv,
      requiredSkillLevel: b.skillLv,
      weaponType: fam.type,
      handed: fam.handed,
      range: fam.range + (b.lv >= 15 && fam.range >= 3 ? 1 : 0),
      atk: Math.max(2, Math.round(fam.baseAtk * b.mult)),
      mag: fam.baseMag ? Math.round(fam.baseMag * b.mult) : undefined,
      def: fam.baseDef ? Math.max(1, Math.round(fam.baseDef * Math.sqrt(b.mult) * 1.4)) : undefined,
      maxMp: fam.baseMp ? Math.round(fam.baseMp * b.mult * 1.15) : undefined,
    };
    EXPANDED_WEAPON_SHOP_IDS.push(id);
  }
}
