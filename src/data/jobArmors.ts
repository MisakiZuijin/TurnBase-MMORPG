import { ArmorClass, ItemTemplate, JobId } from '../types/game';

/**
 * Job-Separated Armor Catalog (Lv. 1, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50)
 * Every one of the 10 Jobs receives its own tailored 3-piece armor sets (Body Armor, Helm, Boots)
 * with distinct stat identities matching that Job's combat role.
 * Compatible jobs receive 100% full armor effects; non-matching jobs still can equip them
 * at -40% armor effects (never reducing base DEF or base Dodge).
 */

interface ArmorBracket {
  lv: number;
  skillLv: number;
  mult: number;
  priceBase: number;
  tierIdx: number;
}

const ARMOR_BRACKETS: ArmorBracket[] = [
  { lv: 1,  skillLv: 1,  mult: 1.00, priceBase: 55,   tierIdx: 0 },
  { lv: 5,  skillLv: 2,  mult: 1.85, priceBase: 140,  tierIdx: 1 },
  { lv: 10, skillLv: 3,  mult: 2.85, priceBase: 270,  tierIdx: 2 },
  { lv: 15, skillLv: 4,  mult: 4.00, priceBase: 440,  tierIdx: 3 },
  { lv: 20, skillLv: 4,  mult: 5.30, priceBase: 640,  tierIdx: 4 },
  { lv: 25, skillLv: 5,  mult: 6.80, priceBase: 880,  tierIdx: 5 },
  { lv: 30, skillLv: 6,  mult: 8.50, priceBase: 1180, tierIdx: 6 },
  { lv: 35, skillLv: 7,  mult: 10.40, priceBase: 1540, tierIdx: 7 },
  { lv: 40, skillLv: 8,  mult: 12.60, priceBase: 1960, tierIdx: 8 },
  { lv: 45, skillLv: 9,  mult: 15.10, priceBase: 2450, tierIdx: 9 },
  { lv: 50, skillLv: 10, mult: 18.00, priceBase: 3050, tierIdx: 10 },
];

interface JobArmorArchetype {
  jobId: JobId;
  jobName: string;
  armorClass: ArmorClass;
  roleSummary: string;
  tierPrefixes: string[];
  bodyNouns: [string, string]; // early/mid, high
  helmNouns: [string, string];
  bootsNouns: [string, string];
  // Base stats at Lv. 1 for Body Armor (Helm uses ~0.58x, Boots ~0.52x)
  baseDef: number;
  baseHp: number;
  baseMp: number;
  baseAtk: number;
  baseMag: number;
}

const JOB_ARMOR_ARCHETYPES: JobArmorArchetype[] = [
  {
    jobId: 'knight',
    jobName: 'Paladin',
    armorClass: 'heavy',
    roleSummary: 'Fortress DEF, High Max HP & Sacred MP',
    tierPrefixes: [
      'Oathbound', 'Vanguard', 'Templar', 'Bastion', 'Cathedral',
      'Valdris', 'Aegis', 'Crusader', 'Seraphic', 'Sovereign', 'Immortal',
    ],
    bodyNouns: ['Breastplate', 'Full Plate'],
    helmNouns: ['Greathelm', 'Crown Visor'],
    bootsNouns: ['Sabatons', 'Aegis Greaves'],
    baseDef: 5.6,
    baseHp: 18,
    baseMp: 4,
    baseAtk: 0.6,
    baseMag: 0,
  },
  {
    jobId: 'berserker',
    jobName: 'Berserker',
    armorClass: 'heavy',
    roleSummary: 'Heavy Bruiser DEF, High HP & Raw Phys ATK',
    tierPrefixes: [
      'Ironhide', 'Bloodforged', 'Ravager', 'Skullbreaker', 'Warlord',
      'Juggernaut', 'Stormfury', 'Behemoth', 'Titanblood', 'Cataclysm', 'Worldbreaker',
    ],
    bodyNouns: ['Warplate', 'Dreadplate'],
    helmNouns: ['Horned Helm', 'Warlord Visor'],
    bootsNouns: ['Warboots', 'Stomping Greaves'],
    baseDef: 4.8,
    baseHp: 17,
    baseMp: 0,
    baseAtk: 1.9,
    baseMag: 0,
  },
  {
    jobId: 'blacksmith',
    jobName: 'Runesmith',
    armorClass: 'heavy',
    roleSummary: 'Runic Forge DEF, High Max HP & Hammer ATK',
    tierPrefixes: [
      'Anvil', 'Slagiron', 'Forgeguard', 'Emberplate', 'Runeforged',
      'Magma', 'Obsidian', 'Dwarven King', 'Crucible', 'Starsteel', 'Worldsmith',
    ],
    bodyNouns: ['Forgeplate', 'Runic Cuirass'],
    helmNouns: ['Smelter Helm', 'Runic Greathelm'],
    bootsNouns: ['Anvil Greaves', 'Molten Sabatons'],
    baseDef: 5.4,
    baseHp: 16,
    baseMp: 2,
    baseAtk: 1.4,
    baseMag: 0,
  },
  {
    jobId: 'ranger',
    jobName: 'Ranger',
    armorClass: 'medium',
    roleSummary: 'Nimble DEF, Precision Phys ATK & Endurance HP',
    tierPrefixes: [
      'Deepwood', 'Pathfinder', 'Hawkeye', 'Falcon', 'Windrunner',
      'Galewing', 'Sylvan', 'Tempest', 'Dragonhunter', 'Skywarden', 'Apex',
    ],
    bodyNouns: ['Scout Jerkin', 'Brigandine Coat'],
    helmNouns: ['Ranger Hood', 'Hawkeye Mask'],
    bootsNouns: ['Trail Boots', 'Windstriders'],
    baseDef: 3.7,
    baseHp: 11,
    baseMp: 0,
    baseAtk: 1.8,
    baseMag: 0,
  },
  {
    jobId: 'rogue',
    jobName: 'Assassin',
    armorClass: 'medium',
    roleSummary: 'Lethal Phys ATK & Agile Shadow DEF',
    tierPrefixes: [
      'Duskveil', 'Silent', 'Nightblade', 'Venomweave', 'Shadowstep',
      'Phantom', 'Bloodmoon', 'Eclipse', 'Voidstalker', 'Netherblade', 'Umbral',
    ],
    bodyNouns: ['Shadow Leather', 'Nightweave Garb'],
    helmNouns: ['Veil Cowl', 'Phantom Mask'],
    bootsNouns: ['Silent Treads', 'Shadowsteps'],
    baseDef: 3.2,
    baseHp: 9,
    baseMp: 0,
    baseAtk: 2.3,
    baseMag: 0,
  },
  {
    jobId: 'cleric',
    jobName: 'Cleric',
    armorClass: 'medium',
    roleSummary: 'Balanced Sacred DEF, Healing MAG, HP & MP',
    tierPrefixes: [
      'Acolyte', 'Dawnlight', 'Sanctuary', 'Radiant', 'Blessed',
      'High Priest', 'Sunwarden', 'Archangel', 'Celestial', 'Divine', 'Seraphim',
    ],
    bodyNouns: ['Sacred Mail', 'Radiant Vestment'],
    helmNouns: ['Mitre Cowl', 'Halo Circlet'],
    bootsNouns: ['Pilgrim Boots', 'Sanctum Greaves'],
    baseDef: 4.0,
    baseHp: 12,
    baseMp: 8,
    baseAtk: 0,
    baseMag: 1.7,
  },
  {
    jobId: 'bard',
    jobName: 'Minstrel',
    armorClass: 'medium',
    roleSummary: 'Hybrid ATK + MAG, Harmonic MP & Balanced DEF',
    tierPrefixes: [
      'Wayfarer', 'Troubadour', 'Silverstring', 'Gilded', 'Balladeer',
      'Royal Court', 'Harmonic', 'Virtuoso', 'Symphony', 'Maestro', 'Celestial Lyric',
    ],
    bodyNouns: ['Doublet', 'Maestro Coat'],
    helmNouns: ['Plumed Cap', 'Virtuoso Beret'],
    bootsNouns: ['Stage Boots', 'Aria Striders'],
    baseDef: 3.4,
    baseHp: 10,
    baseMp: 7,
    baseAtk: 1.2,
    baseMag: 1.3,
  },
  {
    jobId: 'alchemist',
    jobName: 'Alchemist',
    armorClass: 'light',
    roleSummary: 'Flask-Amplifying MAG, Balanced HP & Deep MP',
    tierPrefixes: [
      'Apothecary', 'Vialweaver', 'Herbalist', 'Volatile', 'Distiller',
      'Athanor', 'Brimstone', 'Elixir Lord', 'Transmuter', 'Philosopher', 'Opus Magnum',
    ],
    bodyNouns: ['Alchemist Coat', 'Athanor Robe'],
    helmNouns: ['Goggled Hood', 'Alchemical Visor'],
    bootsNouns: ['Lab Boots', 'Mercury Treads'],
    baseDef: 3.0,
    baseHp: 10,
    baseMp: 9,
    baseAtk: 0.5,
    baseMag: 1.9,
  },
  {
    jobId: 'mage',
    jobName: 'Arcanist',
    armorClass: 'light',
    roleSummary: 'Peak Spell MAG & Maximum Mana Reserves',
    tierPrefixes: [
      'Apprentice', 'Aether', 'Spellweaver', 'Leyline', 'Archmage',
      'Astral', 'Glacial Star', 'Starcaller', 'Arcane Lord', 'Cosmic', 'Aeternum',
    ],
    bodyNouns: ['Arcane Robe', 'Astral Vestments'],
    helmNouns: ['Wizard Hat', 'Astral Diadem'],
    bootsNouns: ['Aether Slippers', 'Leystep Sandals'],
    baseDef: 2.5,
    baseHp: 6,
    baseMp: 12,
    baseAtk: 0,
    baseMag: 2.4,
  },
  {
    jobId: 'necromancer',
    jobName: 'Necromancer',
    armorClass: 'light',
    roleSummary: 'Dark Spell MAG, Soul-Drain HP & Cursed MP',
    tierPrefixes: [
      'Ashwoven', 'Gravesilk', 'Bonebound', 'Wraith', 'Soulbinder',
      'Cryptlord', 'Dreadshroud', 'Reaper', 'Lichlord', 'Abyssal', 'Sovereign Lich',
    ],
    bodyNouns: ['Shroud', 'Lich Mantle'],
    helmNouns: ['Bone Cowl', 'Crown of Ash'],
    bootsNouns: ['Crypt Treads', 'Wraith Sandals'],
    baseDef: 2.7,
    baseHp: 9,
    baseMp: 10,
    baseAtk: 0,
    baseMag: 2.2,
  },
  {
    jobId: 'ronin',
    jobName: 'Ronin',
    armorClass: 'medium',
    roleSummary: 'Iaido ATK, Agile DEF & Disciplined Stamina Balance',
    tierPrefixes: [
      'Wandering', 'Ashigaru', 'Kaze', 'Crimson', 'Masterless',
      'Tempest', 'Kensei', 'Sakura', 'Shogun', 'Astral Blade', 'Immortal Kensei',
    ],
    bodyNouns: ['Haori Coat', 'Kensei Do-Maru'],
    helmNouns: ['Bamboo Kasa', 'Kabuto Crest'],
    bootsNouns: ['Waraji Sandals', 'Kaze Greaves'],
    baseDef: 3.4,
    baseHp: 13,
    baseMp: 5,
    baseAtk: 1.9,
    baseMag: 0.3,
  },
];

export const JOB_ARMOR_TEMPLATES: Record<string, ItemTemplate> = {};
export const JOB_ARMOR_SHOP_IDS: string[] = [];

for (const b of ARMOR_BRACKETS) {
  const highIdx = b.lv >= 25 ? 1 : 0;
  for (const arch of JOB_ARMOR_ARCHETYPES) {
    const prefix = arch.tierPrefixes[b.tierIdx] || arch.tierPrefixes[arch.tierPrefixes.length - 1];

    const makePiece = (
      slot: 'armor' | 'helm' | 'boots',
      noun: string,
      statScale: number,
      priceScale: number,
      spriteKey: string
    ) => {
      const id = `${slot === 'armor' ? 'arm' : slot}_job_${arch.jobId}_lv${b.lv}`;
      const def = Math.max(1, Math.round(arch.baseDef * b.mult * statScale));
      const maxHp = arch.baseHp > 0 ? Math.round(arch.baseHp * b.mult * statScale) : 0;
      const maxMp = arch.baseMp > 0 ? Math.round(arch.baseMp * b.mult * statScale) : 0;
      const atk = arch.baseAtk > 0 ? Math.round(arch.baseAtk * b.mult * statScale) : 0;
      const mag = arch.baseMag > 0 ? Math.round(arch.baseMag * b.mult * statScale) : 0;

      const tpl: ItemTemplate = {
        id,
        name: `${prefix} ${noun}`,
        category: slot,
        spriteKey,
        description: `Lv.${b.lv} ${arch.jobName} ${arch.armorClass} set (${arch.roleSummary}).`,
        baseValue: Math.round(b.priceBase * priceScale),
        stackable: false,
        rarity: 'common',
        minLevel: b.lv,
        requiredSkillLevel: b.skillLv,
        armorClass: arch.armorClass,
        recommendedJobs: [arch.jobId],
        def,
        ...(maxHp > 0 ? { maxHp } : {}),
        ...(maxMp > 0 ? { maxMp } : {}),
        ...(atk > 0 ? { atk } : {}),
        ...(mag > 0 ? { mag } : {}),
      };

      JOB_ARMOR_TEMPLATES[id] = tpl;
      JOB_ARMOR_SHOP_IDS.push(id);
    };

    makePiece('armor', arch.bodyNouns[highIdx], 1.0, 1.0, 'icon_armor');
    makePiece('helm', arch.helmNouns[highIdx], 0.58, 0.72, 'icon_helm');
    makePiece('boots', arch.bootsNouns[highIdx], 0.52, 0.68, 'icon_boots');
  }
}

export function getJobArmorIdsForLevel(jobId: JobId, targetLevel: number): string[] {
  const validBrackets = [1, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50];
  let chosen = 1;
  for (const br of validBrackets) {
    if (br <= Math.max(1, targetLevel)) chosen = br;
  }
  return [
    `arm_job_${jobId}_lv${chosen}`,
    `helm_job_${jobId}_lv${chosen}`,
    `boots_job_${jobId}_lv${chosen}`,
  ].filter((id) => !!JOB_ARMOR_TEMPLATES[id]);
}
