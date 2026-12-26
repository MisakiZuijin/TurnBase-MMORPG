// Procedural pixel-art matrix sprite engine using Offscreen / HTMLCanvasElement
// Zero external URLs; crisp pixelated rendering for characters, monsters, chests, props, and icons.

import { PlayerState } from '../types/game';
import { getAdvancementBranchById } from '../data/jobAdvancements';

export type Palette = Record<string, string>;

const spriteCache = new Map<string, HTMLCanvasElement>();
const dataUrlCache = new Map<string, string>();

function buildPixelCanvas(grid: string[], palette: Palette, scale = 1): HTMLCanvasElement {
  const height = grid.length;
  const width = grid[0]?.length || 16;
  const canvas = document.createElement('canvas');
  canvas.width = width * scale;
  canvas.height = height * scale;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;
  ctx.imageSmoothingEnabled = false;

  for (let y = 0; y < height; y++) {
    const row = grid[y];
    for (let x = 0; x < row.length; x++) {
      const ch = row[x];
      if (ch === '.' || ch === ' ') continue;
      const color = palette[ch];
      if (!color) continue;
      ctx.fillStyle = color;
      ctx.fillRect(x * scale, y * scale, scale, scale);
    }
  }
  return canvas;
}

export type SpriteAnimPose =
  | 'idle0'
  | 'idle1'
  | 'idle_blink'
  | 'idle_wave'
  | 'walk1'
  | 'walk2'
  | 'walk3'
  | 'walk4';

type HumanoidHatStyle =
  | 'helm'
  | 'hood'
  | 'wizard'
  | 'crown'
  | 'bandana'
  | 'hair'
  | 'mitre'
  | 'feather'
  | 'kasa';

type HumanoidWeaponStyle =
  | 'sword'
  | 'axe'
  | 'bow'
  | 'dagger'
  | 'staff'
  | 'mace'
  | 'flask'
  | 'grimoire'
  | 'hammer'
  | 'lute'
  | 'katana'
  | 'none';

// 16x18 Humanoid pixel-art chassis customized by job / NPC with true multi-frame walk & idle poses
function createHumanoidGrid(
  hatStyle: HumanoidHatStyle,
  weaponStyle: HumanoidWeaponStyle,
  pose: SpriteAnimPose = 'idle0'
): string[] {
  const base: string[][] = Array.from({ length: 18 }, () => Array(16).fill('.'));
  const set = (x: number, y: number, ch: string) => {
    if (y >= 0 && y < base.length && x >= 0 && x < 16) base[y][x] = ch;
  };
  const stampRows = (startY: number, rows: string[]) => {
    for (let r = 0; r < rows.length; r++) {
      const y = startY + r;
      if (y < 0 || y >= base.length) continue;
      const line = rows[r];
      for (let x = 0; x < line.length && x < 16; x++) {
        if (line[x] !== '.') base[y][x] = line[x];
      }
    }
  };

  // Vertical upper-body shift:
  // - idle1: breathes DOWN 1px while feet remain planted
  // - walk2 / walk4: passing stride rises UP 1px
  // - walk1 / walk3 / idle0 / idle_blink / idle_wave: grounded neutral height
  const bodyDy =
    pose === 'idle1' ? 1 : pose === 'walk2' || pose === 'walk4' ? -1 : 0;

  // 1) Upper body (Head + Torso + Arms) with pose-driven arm swing / blink / greeting wave
  const faceRow = pose === 'idle_blink' ? '....HSSSSSH.....' : '....HSEESEH.....';
  const upperRows = [
    '.....HHHHHH.....', // y=1 + bodyDy
    '....HHHHHHHH....', // y=2 + bodyDy
    '....HHSSSSHH....', // y=3 + bodyDy
    faceRow,            // y=4 + bodyDy
    '.....SSSSSS.....', // y=5 + bodyDy
    '....CCCCCCCC....', // y=6 + bodyDy
    '...CCAABBACC....', // y=7 + bodyDy
    '...CCABBBACC....', // y=8 + bodyDy
    '...SSABBBASS....', // y=9 + bodyDy
    '...SSABBBASS....', // y=10 + bodyDy
    '.....BBBBBB.....', // y=11 + bodyDy
  ];

  if (pose === 'walk1') {
    // Left leg forward -> Left arm swings back (tucked), Right arm swings forward
    upperRows[6] = '....CAABBACCC...';
    upperRows[7] = '....CABBBACCC...';
    upperRows[8] = '....SABBBASSS...';
    upperRows[9] = '.....ABBBASS....';
  } else if (pose === 'walk3') {
    // Right leg forward -> Left arm swings forward, Right arm swings back (tucked)
    upperRows[6] = '..CCCAABBAC.....';
    upperRows[7] = '..CCCABBBAC.....';
    upperRows[8] = '..SSSABBBAS.....';
    upperRows[9] = '...SSABBBA......';
  } else if (pose === 'idle_wave') {
    // Friendly greeting wave: left hand raised up beside head!
    upperRows[4] = '..SS.SSSSSS.....';
    upperRows[5] = '..CC.CCCCCCCC...';
    upperRows[6] = '...CCAABBACC....';
    upperRows[7] = '....CABBBACC....';
    upperRows[8] = '.....ABBBASS....';
    upperRows[9] = '.....ABBBASS....';
  }

  stampRows(1 + bodyDy, upperRows);

  // 2) Legs & Boots — grounded on row 15 with real alternating strides!
  if (pose === 'walk1') {
    // Contact Left: Left foot planted forward, Right heel kicking up behind
    stampRows(12, [
      '....DDD..DDD....',
      '...DD......DD...',
      '..LL........LLL.',
      '..LLL...........',
    ]);
  } else if (pose === 'walk2') {
    // Passing A: Left foot supporting beneath body, Right foot bent & lifted passing through
    stampRows(11, [
      '.....DDDDDD.....',
      '.....DD.DD......',
      '.....DD..LL.....',
      '.....LL..LL.....',
      '....LLL.........',
    ]);
  } else if (pose === 'walk3') {
    // Contact Right: Right foot planted forward, Left heel kicking up behind
    stampRows(12, [
      '....DDD..DDD....',
      '...DD......DD...',
      '.LLL........LL..',
      '...........LLL..',
    ]);
  } else if (pose === 'walk4') {
    // Passing B: Right foot supporting beneath body, Left foot bent & lifted passing through
    stampRows(11, [
      '.....DDDDDD.....',
      '......DD.DD.....',
      '.....LL..DD.....',
      '.....LL..LL.....',
      '.........LLL....',
    ]);
  } else if (pose === 'idle1') {
    // Grounded exhale: knees flex slightly wider while boots stay planted at row 15
    stampRows(13, [
      '....DDD..DDD....',
      '.....LL..LL.....',
      '....LLL..LLL....',
    ]);
  } else {
    // Neutral grounded stance (idle0 / idle_blink / idle_wave)
    stampRows(12, [
      '.....DD..DD.....',
      '.....DD..DD.....',
      '.....LL..LL.....',
      '....LLL..LLL....',
    ]);
  }

  // 3) Hat overlays (move smoothly with head via bodyDy)
  const setH = (x: number, y: number, ch: string) => {
    const ty = y + bodyDy;
    if (ty >= 0 && ty < base.length && x >= 0 && x < 16) base[ty][x] = ch;
  };

  if (hatStyle === 'wizard') {
    setH(7, 0, 'H'); setH(8, 0, 'H');
    setH(6, 1, 'H'); setH(7, 1, 'H'); setH(8, 1, 'H'); setH(9, 1, 'H');
    setH(3, 2, 'H'); setH(12, 2, 'H');
  } else if (hatStyle === 'helm') {
    for (let x = 5; x <= 10; x++) setH(x, 1, 'M');
    for (let x = 4; x <= 11; x++) setH(x, 2, 'M');
    setH(7, 0, 'G'); setH(8, 0, 'G');
    setH(5, 3, 'M'); setH(10, 3, 'M');
  } else if (hatStyle === 'hood') {
    for (let x = 4; x <= 11; x++) setH(x, 1, 'C');
    setH(3, 2, 'C'); setH(12, 2, 'C');
    setH(3, 3, 'C'); setH(12, 3, 'C');
    setH(4, 4, 'C'); setH(11, 4, 'C');
  } else if (hatStyle === 'mitre') {
    setH(7, 0, 'G'); setH(8, 0, 'G');
    setH(6, 1, 'H'); setH(7, 1, 'G'); setH(8, 1, 'G'); setH(9, 1, 'H');
  } else if (hatStyle === 'feather') {
    setH(11, 0, 'G'); setH(12, 0, 'G'); setH(11, 1, 'G');
    for (let x = 4; x <= 11; x++) setH(x, 2, 'H');
  } else if (hatStyle === 'bandana') {
    for (let x = 4; x <= 11; x++) setH(x, 2, 'G');
    setH(12, 2, 'G'); setH(13, 3, 'G');
  } else if (hatStyle === 'crown') {
    setH(5, 0, 'G'); setH(7, 0, 'G'); setH(8, 0, 'G'); setH(10, 0, 'G');
    for (let x = 5; x <= 10; x++) setH(x, 1, 'G');
  } else if (hatStyle === 'kasa') {
    // Iconic wide conical Ronin bamboo kasa hat
    setH(7, 0, 'H'); setH(8, 0, 'H');
    for (let x = 4; x <= 11; x++) setH(x, 1, 'H');
    for (let x = 2; x <= 13; x++) setH(x, 2, 'H');
    setH(1, 3, 'H'); setH(2, 3, 'H'); setH(13, 3, 'H'); setH(14, 3, 'H');
    setH(6, 2, 'G'); setH(7, 2, 'G'); setH(8, 2, 'G'); setH(9, 2, 'G');
  }

  // 4) Weapon & Offhand overlays (swing naturally with arms during walk & idle!)
  const rDx = pose === 'walk1' ? 1 : pose === 'walk3' ? -1 : 0;
  const rDy = bodyDy + (pose === 'walk1' ? -1 : pose === 'walk3' ? 1 : 0);
  const lDx = pose === 'walk3' ? -1 : pose === 'walk1' ? 1 : 0;
  const lDy = bodyDy + (pose === 'walk3' ? -1 : pose === 'walk1' ? 1 : 0);

  const setR = (x: number, y: number, ch: string) => set(x + rDx, y + rDy, ch);
  const setL = (x: number, y: number, ch: string) => {
    if (pose === 'idle_wave') return; // Keep waving left hand unobstructed!
    set(x + lDx, y + lDy, ch);
  };

  if (weaponStyle === 'sword') {
    // Sword right + shield left
    setR(13, 3, 'W'); setR(13, 4, 'W'); setR(13, 5, 'W'); setR(13, 6, 'W'); setR(13, 7, 'W');
    setR(12, 8, 'G'); setR(13, 8, 'G'); setR(14, 8, 'G'); setR(13, 9, 'L');
    // Shield
    setL(1, 7, 'M'); setL(2, 7, 'M'); setL(1, 8, 'M'); setL(2, 8, 'G'); setL(1, 9, 'M'); setL(2, 9, 'M'); setL(2, 10, 'M');
  } else if (weaponStyle === 'axe') {
    for (let y = 3; y <= 10; y++) setR(13, y, 'L');
    setR(11, 3, 'W'); setR(12, 3, 'W'); setR(14, 3, 'W');
    setR(11, 4, 'W'); setR(12, 4, 'W'); setR(14, 4, 'W'); setR(15, 4, 'W');
    setR(12, 5, 'W'); setR(14, 5, 'W');
  } else if (weaponStyle === 'bow') {
    setR(13, 3, 'L'); setR(14, 4, 'L'); setR(14, 5, 'L'); setR(14, 6, 'L');
    setR(14, 7, 'L'); setR(14, 8, 'L'); setR(13, 9, 'L');
    setR(12, 4, 'W'); setR(12, 5, 'W'); setR(12, 6, 'W'); setR(12, 7, 'W'); setR(12, 8, 'W');
  } else if (weaponStyle === 'dagger') {
    setR(13, 6, 'W'); setR(13, 7, 'W'); setR(13, 8, 'W'); setR(13, 9, 'G');
    setL(2, 7, 'W'); setL(2, 8, 'W'); setL(2, 9, 'G');
  } else if (weaponStyle === 'staff') {
    for (let y = 3; y <= 12; y++) setR(13, y, 'L');
    setR(12, 2, 'G'); setR(13, 1, 'G'); setR(14, 2, 'G'); setR(13, 2, 'W');
  } else if (weaponStyle === 'mace') {
    for (let y = 6; y <= 10; y++) setR(13, y, 'L');
    setR(12, 4, 'G'); setR(13, 4, 'G'); setR(14, 4, 'G');
    setR(12, 5, 'W'); setR(13, 5, 'G'); setR(14, 5, 'W');
  } else if (weaponStyle === 'flask') {
    setR(13, 7, 'W'); setR(12, 8, 'G'); setR(13, 8, 'G'); setR(14, 8, 'G');
    setR(12, 9, 'G'); setR(13, 9, 'W'); setR(14, 9, 'G');
    setL(2, 8, 'W'); setL(2, 9, 'L');
  } else if (weaponStyle === 'grimoire') {
    setR(12, 6, 'G'); setR(13, 6, 'G'); setR(14, 6, 'G');
    setR(12, 7, 'G'); setR(13, 7, 'W'); setR(14, 7, 'G');
    setR(12, 8, 'G'); setR(13, 8, 'G'); setR(14, 8, 'G');
    for (let y = 4; y <= 11; y++) setL(2, y, 'L');
    setL(2, 3, 'W');
  } else if (weaponStyle === 'hammer') {
    for (let y = 5; y <= 11; y++) setR(13, y, 'L');
    setR(11, 3, 'M'); setR(12, 3, 'M'); setR(13, 3, 'M'); setR(14, 3, 'M'); setR(15, 3, 'M');
    setR(11, 4, 'W'); setR(12, 4, 'M'); setR(13, 4, 'M'); setR(14, 4, 'M'); setR(15, 4, 'W');
  } else if (weaponStyle === 'lute') {
    setR(13, 4, 'L'); setR(13, 5, 'L'); setR(13, 6, 'L');
    setR(12, 7, 'G'); setR(13, 7, 'G'); setR(14, 7, 'G');
    setR(12, 8, 'G'); setR(13, 8, 'W'); setR(14, 8, 'G');
    setR(12, 9, 'G'); setR(13, 9, 'G'); setR(14, 9, 'G');
  } else if (weaponStyle === 'katana') {
    // Curved long katana on right + shorter wakizashi at left hip
    setR(14, 2, 'W'); setR(14, 3, 'W'); setR(13, 4, 'W'); setR(13, 5, 'W'); setR(13, 6, 'W'); setR(12, 7, 'W');
    setR(12, 8, 'G'); setR(13, 8, 'G'); setR(12, 9, 'L');
    setL(2, 7, 'W'); setL(2, 8, 'W'); setL(3, 9, 'G'); setL(3, 10, 'L');
  }

  return base.map((r) => r.join(''));
}

function createSkeletonGrid(pose: SpriteAnimPose = 'idle0'): string[] {
  const dy = pose === 'idle1' ? 1 : pose === 'walk2' || pose === 'walk4' ? -1 : 0;
  const base: string[][] = Array.from({ length: 16 }, () => Array(16).fill('.'));
  const stamp = (startY: number, rows: string[]) => {
    for (let r = 0; r < rows.length; r++) {
      const y = startY + r;
      if (y < 0 || y >= base.length) continue;
      for (let x = 0; x < rows[r].length && x < 16; x++) {
        if (rows[r][x] !== '.') base[y][x] = rows[r][x];
      }
    }
  };

  const upper = [
    '.....WWWWWW.....',
    '....WWWWWWWW....',
    pose === 'idle_blink' ? '....WWWWWWWW....' : '....WDDWWDDW....',
    '....WWWWWWWW....',
    '.....W.WW.W.....',
    '....WWWWW.......',
    pose === 'walk1' ? '....W.WWWW...S..' : pose === 'walk3' ? '..WW..WWWW.S....' : '...WW.WWWW..S...',
    pose === 'walk1' ? '......WWWW...S..' : pose === 'walk3' ? '..W...WWWW.S....' : '...W..WWWW..S...',
    pose === 'walk1' ? '.....WWWWWW..S..' : pose === 'walk3' ? '.....WWWWWWG....' : '.....WWWWWW.S...',
    pose === 'walk1' ? '......W..W...G..' : '......W..W..G...',
  ];
  stamp(1 + dy, upper);

  if (pose === 'walk1') {
    stamp(11, [
      '....WW...WW.....',
      '...W.......W....',
      '..WW........WW..',
      '..WW............',
    ]);
  } else if (pose === 'walk2') {
    stamp(11, [
      '.....WW.WW......',
      '.....W...W......',
      '.....W...WW.....',
      '....WW..........',
    ]);
  } else if (pose === 'walk3') {
    stamp(11, [
      '....WW...WW.....',
      '...W.......W....',
      '.WW........WW...',
      '..........WW....',
    ]);
  } else if (pose === 'walk4') {
    stamp(11, [
      '.....WW.WW......',
      '.....W...W......',
      '....WW...W......',
      '.........WW.....',
    ]);
  } else {
    stamp(11, [
      '.....WW..WW.....',
      '.....W....W.....',
      '.....W....W.....',
      '....WW....WW....',
    ]);
  }
  return base.map((r) => r.join(''));
}

const HUMANOID_ANIM_META: Record<string, { hat: HumanoidHatStyle; weapon: HumanoidWeaponStyle }> = {
  job_knight: { hat: 'helm', weapon: 'sword' },
  job_berserker: { hat: 'bandana', weapon: 'axe' },
  job_ranger: { hat: 'hood', weapon: 'bow' },
  job_rogue: { hat: 'hood', weapon: 'dagger' },
  job_mage: { hat: 'wizard', weapon: 'staff' },
  job_cleric: { hat: 'mitre', weapon: 'mace' },
  job_alchemist: { hat: 'hair', weapon: 'flask' },
  job_necromancer: { hat: 'hood', weapon: 'grimoire' },
  job_blacksmith: { hat: 'bandana', weapon: 'hammer' },
  job_bard: { hat: 'feather', weapon: 'lute' },
  job_ronin: { hat: 'kasa', weapon: 'katana' },
  npc_innkeeper: { hat: 'hair', weapon: 'none' },
  npc_guild: { hat: 'crown', weapon: 'sword' },
  npc_merchant: { hat: 'feather', weapon: 'none' },
  npc_blacksmith: { hat: 'bandana', weapon: 'hammer' },
  npc_merc_guild: { hat: 'helm', weapon: 'axe' },
  npc_tavern: { hat: 'bandana', weapon: 'none' },
  mob_bandit: { hat: 'bandana', weapon: 'sword' },
  mob_bandit_archer: { hat: 'hood', weapon: 'bow' },
  mob_lich: { hat: 'wizard', weapon: 'staff' },
  mob_cursed_knight: { hat: 'helm', weapon: 'axe' },
  mob_swamp_witch: { hat: 'wizard', weapon: 'staff' },
  mob_vampire: { hat: 'wizard', weapon: 'sword' },
};

const JOB_SPRITE_DEFS: Record<string, { grid: string[]; palette: Palette }> = {
  job_knight: {
    grid: createHumanoidGrid('helm', 'sword'),
    palette: { H: '#94a3b8', M: '#cbd5e1', S: '#f1c6a0', E: '#1e293b', C: '#1d4ed8', A: '#94a3b8', B: '#475569', D: '#334155', L: '#451a03', G: '#eab308', W: '#f8fafc' },
  },
  job_berserker: {
    grid: createHumanoidGrid('bandana', 'axe'),
    palette: { H: '#7c2d12', M: '#b91c1c', S: '#e8b48a', E: '#1c1917', C: '#991b1b', A: '#7f1d1d', B: '#451a03', D: '#292524', L: '#78350f', G: '#dc2626', W: '#e2e8f0' },
  },
  job_ranger: {
    grid: createHumanoidGrid('hood', 'bow'),
    palette: { H: '#15803d', M: '#166534', S: '#f0c49a', E: '#1e293b', C: '#166534', A: '#15803d', B: '#3f6212', D: '#365314', L: '#713f12', G: '#a3e635', W: '#f1f5f9' },
  },
  job_rogue: {
    grid: createHumanoidGrid('hood', 'dagger'),
    palette: { H: '#1e1b4b', M: '#312e81', S: '#e9c09d', E: '#f43f5e', C: '#1e1b4b', A: '#312e81', B: '#0f172a', D: '#1e293b', L: '#0f172a', G: '#c084fc', W: '#e2e8f0' },
  },
  job_mage: {
    grid: createHumanoidGrid('wizard', 'staff'),
    palette: { H: '#3b0764', M: '#6b21a8', S: '#f5cfa8', E: '#0f172a', C: '#581c87', A: '#7e22ce', B: '#3b0764', D: '#2e1065', L: '#78350f', G: '#38bdf8', W: '#e0f2fe' },
  },
  job_cleric: {
    grid: createHumanoidGrid('mitre', 'mace'),
    palette: { H: '#f8fafc', M: '#e2e8f0', S: '#f2c8a2', E: '#1e293b', C: '#f1f5f9', A: '#cbd5e1', B: '#94a3b8', D: '#64748b', L: '#78350f', G: '#facc15', W: '#fef08a' },
  },
  job_alchemist: {
    grid: createHumanoidGrid('hair', 'flask'),
    palette: { H: '#0f766e', M: '#14b8a6', S: '#f1c7a1', E: '#0f172a', C: '#115e59', A: '#0d9488', B: '#3f3f46', D: '#27272a', L: '#573b22', G: '#4ade80', W: '#bbf7d0' },
  },
  job_necromancer: {
    grid: createHumanoidGrid('hood', 'grimoire'),
    palette: { H: '#09090b', M: '#27272a', S: '#d4d4d8', E: '#a855f7', C: '#18181b', A: '#3f3f46', B: '#09090b', D: '#18181b', L: '#27272a', G: '#9333ea', W: '#4ade80' },
  },
  job_blacksmith: {
    grid: createHumanoidGrid('bandana', 'hammer'),
    palette: { H: '#44403c', M: '#78716c', S: '#d99e73', E: '#1c1917', C: '#7c2d12', A: '#57534e', B: '#292524', D: '#1c1917', L: '#5c2d0e', G: '#f97316', W: '#e7e5e4' },
  },
  job_bard: {
    grid: createHumanoidGrid('feather', 'lute'),
    palette: { H: '#be123c', M: '#e11d48', S: '#f5cca6', E: '#1e293b', C: '#9f1239', A: '#e11d48', B: '#881337', D: '#4c0519', L: '#78350f', G: '#fbbf24', W: '#fef3c7' },
  },
  job_ronin: {
    grid: createHumanoidGrid('kasa', 'katana'),
    palette: { H: '#d6b478', M: '#334155', S: '#f1c6a0', E: '#0f172a', C: '#1e293b', A: '#9f1239', B: '#0f172a', D: '#1e1b4b', L: '#451a03', G: '#f43f5e', W: '#f8fafc' },
  },
  npc_innkeeper: {
    grid: createHumanoidGrid('hair', 'none'),
    palette: { H: '#78350f', M: '#92400e', S: '#f3c9a4', E: '#1c1917', C: '#b45309', A: '#fef3c7', B: '#78350f', D: '#451a03', L: '#292524', G: '#f59e0b', W: '#fffbeb' },
  },
  npc_guild: {
    grid: createHumanoidGrid('crown', 'sword'),
    palette: { H: '#d97706', M: '#f59e0b', S: '#edc098', E: '#1c1917', C: '#7c2d12', A: '#b45309', B: '#451a03', D: '#292524', L: '#451a03', G: '#facc15', W: '#f8fafc' },
  },
  npc_merchant: {
    grid: createHumanoidGrid('feather', 'none'),
    palette: { H: '#047857', M: '#059669', S: '#f0c49a', E: '#1c1917', C: '#065f46', A: '#d97706', B: '#064e3b', D: '#1f2937', L: '#451a03', G: '#fbbf24', W: '#fef3c7' },
  },
  npc_blacksmith: {
    grid: createHumanoidGrid('bandana', 'hammer'),
    palette: { H: '#292524', M: '#78716c', S: '#d49a6a', E: '#1c1917', C: '#57534e', A: '#44403c', B: '#292524', D: '#1c1917', L: '#451a03', G: '#fb923c', W: '#e7e5e4' },
  },
  prop_quest_board: {
    grid: [
      '................',
      '..RRRRRRRRRRRR..',
      '.RGGGGGGGGGGGGR.',
      '..BBBBBBBBBBBB..',
      '..BWWWWBWWWWWB..',
      '..BWDDWBBWDDWB..',
      '..BWWWWBWWWRWB..',
      '..BBBBBWWWWBBB..',
      '..BWWWBWDDWWWB..',
      '..BWRWBWWWWWWB..',
      '..BBBBBBBBBBBB..',
      '...BB......BB...',
      '...BB......BB...',
      '...BB......BB...',
      '..DDD......DDD..',
      '................',
    ],
    palette: {
      R: '#b91c1c',
      G: '#f59e0b',
      B: '#78350f',
      W: '#fef3c7',
      D: '#92400e',
    },
  },
  prop_storage: {
    grid: [
      '................',
      '...MMMMMMMMMM...',
      '..MGGGGGGGGGGM..',
      '..MBBBBBBBBBBM..',
      '..MBWBBBBBBWBM..',
      '..MBBBBBBBBBBM..',
      '..MMMMMMMMMMMM..',
      '..MBBBBGGMBBBM..',
      '..MBBBBGGMBBBM..',
      '..MBBBBBBBBBBM..',
      '..MBBBBBBBBBBM..',
      '..MMMMMMMMMMMM..',
      '..DD........DD..',
      '..DD........DD..',
      '................',
      '................',
    ],
    palette: { M: '#475569', G: '#f59e0b', B: '#78350f', W: '#d97706', D: '#1e293b' },
  },
  prop_dummy: {
    grid: [
      '................',
      '......YYYY......',
      '.....YYYYYY.....',
      '.....YDYYDY.....',
      '......YYYY......',
      '..BBBBBBBBBBBB..',
      '..B..YYYYYY..B..',
      '.....YRRYYR.....',
      '.....YYYYYY.....',
      '......BBBB......',
      '......BBBB......',
      '......BBBB......',
      '......BBBB......',
      '....BBBBBBBB....',
      '...DDDDDDDDDD...',
      '................',
    ],
    palette: { Y: '#e2b870', D: '#92400e', B: '#78350f', R: '#dc2626' },
  },
  npc_merc_guild: {
    grid: createHumanoidGrid('helm', 'axe'),
    palette: { H: '#334155', M: '#64748b', S: '#e5b98e', E: '#0f172a', C: '#991b1b', A: '#475569', B: '#1e293b', D: '#0f172a', L: '#78350f', G: '#f59e0b', W: '#e2e8f0' },
  },
  npc_tavern: {
    grid: createHumanoidGrid('bandana', 'none'),
    palette: { H: '#92400e', M: '#b45309', S: '#f3c9a4', E: '#1c1917', C: '#d97706', A: '#78350f', B: '#451a03', D: '#292524', L: '#451a03', G: '#fbbf24', W: '#fef3c7' },
  },
  ally_skeleton: {
    grid: [
      '................',
      '.....WWWWWW.....',
      '....WWWWWWWW....',
      '....WDDWWDDW....',
      '....WWWWWWWW....',
      '.....W.WW.W.....',
      '....WWWWW.......',
      '...WW.WWWW..S...',
      '...W..WWWW..S...',
      '.....WWWWWW.S...',
      '......W..W..G...',
      '.....WW..WW.....',
      '.....W....W.....',
      '.....W....W.....',
      '....WW....WW....',
      '................',
    ],
    palette: { W: '#e2e8f0', D: '#3b0764', S: '#cbd5e1', G: '#a855f7' },
  },
};

const MONSTER_SPRITE_DEFS: Record<string, { grid: string[]; palette: Palette }> = {
  mob_slime: {
    grid: [
      '................',
      '................',
      '................',
      '................',
      '.....GGGGGG.....',
      '...GGLLLLGGGG...',
      '..GGLLGGGGGGGG..',
      '..GGLGGGGGGGGG..',
      '.GGGGDDGGGGDDGG.',
      '.GGGGDDGGGGDDGG.',
      '.GGGGGGGGGGGGGG.',
      '.GGDDDDGGGGDDGG.',
      '..GGGGGGGGGGGG..',
      '...DDDDDDDDDD...',
      '................',
      '................',
    ],
    palette: { G: '#22c55e', L: '#86efac', D: '#14532d' },
  },
  mob_slime_king: {
    grid: [
      '.....Y..Y..Y....',
      '.....YYYYYYY....',
      '.....YRYRYRY....',
      '....GGGGGGGG....',
      '..GGLLLLGGGGGG..',
      '.GGLLGGGGGGGGGG.',
      '.GGLGGGGGGGGGGG.',
      'GGGGGDDGGGGDDGGG',
      'GGGGGDDGGGGDDGGG',
      'GGGGGGGGGGGGGGGG',
      'GGGGDDDDDDDDGGGG',
      'GGGGGGGGGGGGGGGG',
      '.GGGGGGGGGGGGGG.',
      '..DDDDDDDDDDDD..',
      '................',
      '................',
    ],
    palette: { G: '#16a34a', L: '#bbf7d0', D: '#14532d', Y: '#facc15', R: '#ef4444' },
  },
  mob_wolf: {
    grid: [
      '................',
      '................',
      '..GG........GG..',
      '..GGG......GGG..',
      '...GGGGGGGGGG...',
      '..GGGLLGGLLGGG..',
      '..GGGRRGGGRRGG..',
      '..GGGGGGGGGGGG..',
      '...GGWWGGWWGG...',
      '....GGGGGGGG....',
      '...GGGGGGGGGG...',
      '..GGG.GGGG.GGG..',
      '..GG..GGGG..GG..',
      '..DD..DD.D..DD..',
      '................',
      '................',
    ],
    palette: { G: '#64748b', L: '#cbd5e1', D: '#1e293b', R: '#facc15', W: '#f8fafc' },
  },
  mob_goblin: {
    grid: [
      '................',
      '................',
      '.GG..GGGGGG..GG.',
      '..GGGGGGGGGGGG..',
      '...GGYGGGGYGG...',
      '....GGGGGGGG....',
      '....GWWWWWWG....',
      '...BBBBBBBBBB...',
      '..GBBBLBBLBBBG..',
      '..GBBBBBBBBBBG..',
      '....BBBBBBBB..S.',
      '....BB....BB..S.',
      '....GG....GG..L.',
      '...DDD....DDD...',
      '................',
      '................',
    ],
    palette: { G: '#65a30d', Y: '#ef4444', W: '#fef08a', B: '#78350f', L: '#a16207', D: '#3f6212', S: '#cbd5e1' },
  },
  mob_bandit: {
    grid: createHumanoidGrid('bandana', 'sword'),
    palette: { H: '#44403c', M: '#57534e', S: '#e5b58c', E: '#ef4444', C: '#7f1d1d', A: '#292524', B: '#1c1917', D: '#1c1917', L: '#451a03', G: '#dc2626', W: '#cbd5e1' },
  },
  mob_bandit_archer: {
    grid: createHumanoidGrid('hood', 'bow'),
    palette: { H: '#292524', M: '#44403c', S: '#e5b58c', E: '#f97316', C: '#451a03', A: '#78350f', B: '#292524', D: '#1c1917', L: '#713f12', G: '#ef4444', W: '#e2e8f0' },
  },
  mob_spider: {
    grid: [
      '................',
      '................',
      '....DD....DD....',
      '..D.DDDDDDDD.D..',
      '.D..DDDDDDDD..D.',
      'D..DDDRRDRRDD..D',
      'D..DDDRRDRRDD..D',
      '.D.DDDDDDDDDD.D.',
      '..DDDDPDDPDDDD..',
      '.D..DDDDDDDD..D.',
      'D..D.DDDDDD.D..D',
      'D.D...DDDD...D.D',
      '.D............D.',
      '................',
      '................',
      '................',
    ],
    palette: { D: '#1e1b4b', R: '#ef4444', P: '#a855f7' },
  },
  mob_skeleton: {
    grid: [
      '................',
      '.....WWWWWW.....',
      '....WWWWWWWW....',
      '....WDDWWDDW....',
      '....WWWWWWWW....',
      '.....W.WW.W.....',
      '....WWWWWW......',
      '...WW.WWWW..S...',
      '...W..WWWW..S...',
      '.....WWWWWW.S...',
      '......W..W..L...',
      '.....WW..WW.....',
      '.....W....W.....',
      '....WW....WW....',
      '................',
      '................',
    ],
    palette: { W: '#e7e5e4', D: '#dc2626', S: '#94a3b8', L: '#78350f' },
  },
  mob_golem: {
    grid: [
      '................',
      '....SSSSSSSS....',
      '...SSCCCCCCSS...',
      '...SCYYCCYYCS...',
      '...SSCCCCCCSS...',
      '..SSSSSSSSSSSS..',
      '.SSCCSSSSSSCCSS.',
      '.SSCCSSCCSSCCSS.',
      '.SSCCSSCCSSCCSS.',
      '..SSSSCCCCSSSS..',
      '..SSSS....SSSS..',
      '..SSCC....CCSS..',
      '..SSSS....SSSS..',
      '.DDDDD....DDDDD.',
      '................',
      '................',
    ],
    palette: { S: '#64748b', C: '#94a3b8', D: '#334155', Y: '#38bdf8' },
  },
  mob_lich: {
    grid: createHumanoidGrid('wizard', 'staff'),
    palette: { H: '#1e1b4b', M: '#4c1d95', S: '#cbd5e1', E: '#22d3ee', C: '#312e81', A: '#581c87', B: '#1e1b4b', D: '#0f172a', L: '#475569', G: '#22d3ee', W: '#e0f2fe' },
  },
  mob_cursed_knight: {
    grid: createHumanoidGrid('helm', 'axe'),
    palette: { H: '#312e81', M: '#4c1d95', S: '#1e1b4b', E: '#f43f5e', C: '#1e1b4b', A: '#4c1d95', B: '#0f172a', D: '#09090b', L: '#3b0764', G: '#f43f5e', W: '#c084fc' },
  },
  mob_ghoul: {
    grid: [
      '................',
      '.....GGGGGG.....',
      '....GGGGGGGG....',
      '....GYYGGYYG....',
      '....GGGGGGGG....',
      '.....GRRRRG.....',
      '...GGGGGGGGGG...',
      '..GGDGGGGGGDGG..',
      '..GG..GGGG..GG..',
      '..G...GGGG...G..',
      '.....GG..GG.....',
      '.....GG..GG.....',
      '....DDD..DDD....',
      '................',
      '................',
      '................',
    ],
    palette: { G: '#4d7c0f', D: '#365314', Y: '#bef264', R: '#991b1b' },
  },
  mob_swamp_witch: {
    grid: createHumanoidGrid('wizard', 'staff'),
    palette: { H: '#14532d', M: '#166534', S: '#a3e635', E: '#facc15', C: '#052e16', A: '#14532d', B: '#1c1917', D: '#052e16', L: '#3f6212', G: '#4ade80', W: '#d9f99d' },
  },
  mob_salamander: {
    grid: [
      '................',
      '................',
      '.....RRRRRR.....',
      '...RROOOOOORR...',
      '..RROYYOYYOORR..',
      '..RROOOOOOOORR..',
      '...RRRRRRRRRR...',
      '..RROOYYYYOORR..',
      '.RROOYYYYYYOORR.',
      '.RR..OOOOOO..RR.',
      '..D..OO..OO..D..',
      '.....DD..DD.....',
      '....RRR..RRR....',
      '................',
      '................',
      '................',
    ],
    palette: { R: '#b91c1c', O: '#f97316', Y: '#fde047', D: '#450a0a' },
  },
  mob_magma_golem: {
    grid: [
      '................',
      '....DDDDDDDD....',
      '...DDOOOOOODD...',
      '...DOYYOOYYOD...',
      '...DDOOOOOODD...',
      '..DDDDDDDDDDDD..',
      '.DDOODDDDDDOODD.',
      '.DDOODDYYDDOODD.',
      '.DDODDDYYDDDODD.',
      '..DDDDOOOODDDD..',
      '..DDDD....DDDD..',
      '..DDOO....OODD..',
      '..DDDD....DDDD..',
      '.DDDDD....DDDDD.',
      '................',
      '................',
    ],
    palette: { D: '#27272a', O: '#ea580c', Y: '#fef08a' },
  },
  mob_dragon_boss: {
    grid: [
      '..DD........DD..',
      '.DDDD......DDDD.',
      'DD..DDYYYYDD..DD',
      'D...DDOOOODD...D',
      'D..DDOYOOYODD..D',
      'DD.DDDOOOODDD.DD',
      'DDDDDDOYYODDDDDD',
      '.DDDDDOOOODDDDD.',
      '..DDDDOYYODDDD..',
      '...DDDOOOODDD...',
      '...DDDDDDDDDD...',
      '..DDD.DDDD.DDD..',
      '..DD..DDDD..DD..',
      '.YYY..YYYY..YYY.',
      '................',
      '................',
    ],
    palette: { D: '#18181b', O: '#dc2626', Y: '#facc15' },
  },
  mob_boar: {
    grid: [
      '................',
      '................',
      '....DD....DD....',
      '...DBBBBBBBBD...',
      '..DBBBBBBBBBBD..',
      '.DBBBRBBBBBRBBD.',
      '.DBBBBBPPBBBBBD.',
      '.DBBWBBPPBBWBBD.',
      '.DBBWWBBBBWWBBD.',
      '..DBBBBBBBBBBD..',
      '..DBBLBBBBBLBD..',
      '...DBB.BB.BBD...',
      '...DD..DD..DD...',
      '................',
      '................',
      '................',
    ],
    palette: { B: '#78350f', D: '#292524', L: '#a16207', P: '#f472b6', W: '#fef3c7', R: '#ef4444' },
  },
  mob_mushroom: {
    grid: [
      '................',
      '....RRRRRRRR....',
      '..RRRWWRRRWWRR..',
      '.RRRRWWRRRWWRRR.',
      '.RRRRRRRRRRRRRR.',
      'RRRWWWRRRRWWWRRR',
      'RRRRRRRRRRRRRRRR',
      '.DDDDDDDDDDDDDD.',
      '....CCCCCCCC....',
      '...CCDDCCDDCC...',
      '...CCCCCCCCCC...',
      '....CCCCCCCC....',
      '....CCC..CCC....',
      '...DDD....DDD...',
      '................',
      '................',
    ],
    palette: { R: '#dc2626', W: '#fef9c3', D: '#7f1d1d', C: '#fde68a' },
  },
  mob_bat: {
    grid: [
      '................',
      '................',
      '.PP..........PP.',
      'PPPP..P..P..PPPP',
      'PPPPP.PPPP.PPPPP',
      'PPPPPPPPPPPPPPPP',
      '.PPPPPPRRPPPPPP.',
      '..PPPPPPPPPPPP..',
      '..PP.PPWWPP.PP..',
      '..P...PPPP...P..',
      '......PPPP......',
      '.....PP..PP.....',
      '.....D....D.....',
      '................',
      '................',
      '................',
    ],
    palette: { P: '#4c1d95', D: '#1e1b4b', R: '#f43f5e', W: '#f8fafc' },
  },
  mob_crab: {
    grid: [
      '................',
      '.RR..........RR.',
      'R..R........R..R',
      'R..R..RRRR..R..R',
      '.RRR.RRRRRR.RRR.',
      '..RRRRRRRRRRRR..',
      '..RROOORROOORR..',
      '.RRRRDDDRRDDDRR.',
      '.RRRRRRRRRRRRRR.',
      'RR.RRRRRRRRRR.RR',
      'R..RR.RRRR.RR..R',
      'R..R..R..R..R..R',
      '................',
      '................',
      '................',
      '................',
    ],
    palette: { R: '#e11d48', O: '#fb7185', D: '#0f172a' },
  },
  mob_orc: {
    grid: [
      '................',
      '....GGGGGGGG....',
      '...GGGGGGGGGG...',
      '...GGRRGGGRRG...',
      '...GGGGGGGGGG...',
      '...GGWGGGGWGG...',
      '..BBBBBBBBBBBB..',
      '.GBBBSSBBSSBBBG.',
      '.GBBBBBBBBBBBBG.',
      '..G.BBBBBBBB.SS.',
      '....BBBBBBBB.SS.',
      '....BBB..BBB.LL.',
      '....GGG..GGG.LL.',
      '...DDDD..DDDD...',
      '................',
      '................',
    ],
    palette: { G: '#4d7c0f', R: '#ef4444', W: '#fef3c7', B: '#44403c', S: '#cbd5e1', L: '#78350f', D: '#1c1917' },
  },
  mob_harpy: {
    grid: [
      '................',
      '.....CCCCCC.....',
      '....CCYYYYCC....',
      '....CYRYYRYC....',
      '.CC..CYYYYC..CC.',
      'CCCC..CCCC..CCCC',
      'CCCCC.CCCC.CCCCC',
      '.CCCC.BBBB.CCCC.',
      '..CCC.BBBB.CCC..',
      '....C.BBBB.C....',
      '......B..B......',
      '.....YY..YY.....',
      '....Y.Y..Y.Y....',
      '................',
      '................',
      '................',
    ],
    palette: { C: '#0284c7', Y: '#fde047', R: '#ef4444', B: '#7c2d12' },
  },
  mob_scorpion: {
    grid: [
      '..........YYYY..',
      '.........YY..YR.',
      '.............YY.',
      '.OO.......OO.YY.',
      'O..O.....O..OYY.',
      '.OOO.OOOOOOO.YY.',
      '..OOOOOOOOOOOO..',
      '..OORROORROOOO..',
      '.OOOOOOOOOOOO...',
      'OO.OOOOOOOOO.OO.',
      'O..OO.OOO.OO..O.',
      '...O..O.O..O....',
      '................',
      '................',
      '................',
      '................',
    ],
    palette: { O: '#b45309', Y: '#f59e0b', R: '#ef4444' },
  },
  mob_minotaur: {
    grid: [
      '.WW..........WW.',
      '..WW..BBBB..WW..',
      '...WBBBBBBBBW...',
      '....BBRBBRBB....',
      '....BBBBBBBB....',
      '.....BBYYBB.....',
      '..BBBBBBBBBBBB..',
      '.BBBDDDBBDDDBBB.',
      '.BBBBBBBBBBBBBB.',
      '..B.BBBBBBBB.SS.',
      '....BBBBBBBB.SS.',
      '....BBB..BBB.LL.',
      '....BBB..BBB....',
      '...DDD....DDD...',
      '................',
      '................',
    ],
    palette: { W: '#fef3c7', B: '#78350f', R: '#ef4444', Y: '#facc15', D: '#292524', S: '#cbd5e1', L: '#57534e' },
  },
  mob_treant: {
    grid: [
      '..GG..GGGG..GG..',
      '.GGGGGGGGGGGGGG.',
      '..GGGBBBBBGGGGG.',
      '...GGBBBBBBG....',
      '....BBYBBYBB....',
      '....BBBBBBBB....',
      '...BBBDDDDDBB...',
      '..BBBBBBBBBBBB..',
      '.GG.BBBBBBBB.GG.',
      '....BBBBBBBB....',
      '....BBB..BBB....',
      '...BBBB..BBBB...',
      '..BBB......BBB..',
      '..DD........DD..',
      '................',
      '................',
    ],
    palette: { G: '#16a34a', B: '#713f12', D: '#422006', Y: '#bef264' },
  },
  mob_gargoyle: {
    grid: [
      '..SS........SS..',
      '.SSSS.SSSS.SSSS.',
      'SSSS.SSSSSS.SSSS',
      'SSS..SYSSYS..SSS',
      'SSS..SSSSSS..SSS',
      '.SSS.SDDDDS.SSS.',
      '..SS.SSSSSS.SS..',
      '.....SSCCSS.....',
      '....SSSSSSSS....',
      '....SSS..SSS....',
      '....SS....SS....',
      '...DDD....DDD...',
      '................',
      '................',
      '................',
      '................',
    ],
    palette: { S: '#475569', C: '#94a3b8', D: '#1e293b', Y: '#f59e0b' },
  },
  mob_wisp: {
    grid: [
      '................',
      '......CCCC......',
      '....CCWWWWCC....',
      '...CWWWWWWWWC...',
      '..CWWBWWWWBWWC..',
      '..CWWWWWWWWWWC..',
      '..CWWBWWWWBWWC..',
      '...CWWWWWWWWC...',
      '....CCWWWWCC....',
      '.....CCCCCC.....',
      '....CC.CC.CC....',
      '...CC..CC..CC...',
      '.......CC.......',
      '................',
      '................',
      '................',
    ],
    palette: { C: '#38bdf8', W: '#e0f2fe', B: '#0284c7' },
  },
  mob_vampire: {
    grid: createHumanoidGrid('wizard', 'sword'),
    palette: { H: '#18181b', M: '#7f1d1d', S: '#f1f5f9', E: '#ef4444', C: '#991b1b', A: '#18181b', B: '#09090b', D: '#09090b', L: '#7f1d1d', G: '#dc2626', W: '#fca5a5' },
  },
  mob_wyvern: {
    grid: [
      '.TT..........TT.',
      'TTTT..TTTT..TTTT',
      'TTT..TTTTTT..TTT',
      'TT...TYTTYT...TT',
      'TTT..TTTTTT..TTT',
      '.TTT.TYYYYT.TTT.',
      '..TTT.TTTT.TTT..',
      '.....TTTTTT.....',
      '....TTYYYYTT....',
      '....TTT..TTT....',
      '...TT......TT...',
      '..YY........YY..',
      '................',
      '................',
      '................',
      '................',
    ],
    palette: { T: '#0f766e', Y: '#f59e0b' },
  },
  mob_mimic: {
    grid: [
      '................',
      '................',
      '..DDDDDDDDDDDD..',
      '.DBBBYYYYYYBBBD.',
      '.DBBBYPPPPYBBBD.',
      '.DDDDDDDDDDDDDD.',
      '.DWWWWWDDWWWWWD.',
      '.DRRRRRRRRRRRRD.',
      '.DRWWWRRRRWWWRD.',
      '.DDDDDDDDDDDDDD.',
      '.DBBBBYYYYBBBBD.',
      '.DBBBBBBBBBBBBD.',
      '..DDDDDDDDDDDD..',
      '................',
      '................',
      '................',
    ],
    palette: { D: '#1c1917', B: '#92400e', Y: '#facc15', P: '#a855f7', W: '#f8fafc', R: '#be123c' },
  },
};

const PROP_SPRITE_DEFS: Record<string, { grid: string[]; palette: Palette }> = {
  chest_wood: {
    grid: [
      '................',
      '................',
      '................',
      '................',
      '..DDDDDDDDDDDD..',
      '.DBBBBBBBBBBBBD.',
      '.DBBBLBBBBLBBBD.',
      '.DDDDDDDDDDDDDD.',
      '.DBBBBYYYYBBBBD.',
      '.DBBBBYDDYBBBBD.',
      '.DBBBBBBBBBBBBD.',
      '.DBBBLBBBBLBBBD.',
      '..DDDDDDDDDDDD..',
      '................',
      '................',
      '................',
    ],
    palette: { D: '#29170a', B: '#92400e', L: '#b45309', Y: '#94a3b8' },
  },
  chest_bronze: {
    grid: [
      '................',
      '................',
      '................',
      '................',
      '..DDDDDDDDDDDD..',
      '.DCCCCCCCCCCCCD.',
      '.DCBBCCCCCCBBCD.',
      '.DDDDDDDDDDDDDD.',
      '.DCCBBYYYYBBCCD.',
      '.DCCBBYDDYBBCCD.',
      '.DCBBBBBBBBBBCD.',
      '.DCCCCCCCCCCCCD.',
      '..DDDDDDDDDDDD..',
      '................',
      '................',
      '................',
    ],
    palette: { D: '#29170a', B: '#78350f', C: '#d97706', Y: '#fbbf24' },
  },
  chest_silver: {
    grid: [
      '................',
      '................',
      '................',
      '................',
      '..DDDDDDDDDDDD..',
      '.DSSSSSSSSSSSSD.',
      '.DSBBSSSSSSBSSD.',
      '.DDDDDDDDDDDDDD.',
      '.DSSBBCCCCBBSSD.',
      '.DSSBBCBBCBBSSD.',
      '.DSBBBBBBBBBBSD.',
      '.DSSSSSSSSSSSSD.',
      '..DDDDDDDDDDDD..',
      '................',
      '................',
      '................',
    ],
    palette: { D: '#1e293b', B: '#334155', S: '#cbd5e1', C: '#38bdf8' },
  },
  chest_gold: {
    grid: [
      '................',
      '................',
      '................',
      '................',
      '..DDDDDDDDDDDD..',
      '.DGGGGGGGGGGGGD.',
      '.DGRRGGGGGGRRGD.',
      '.DDDDDDDDDDDDDD.',
      '.DGGRRWWWWWRGGD.',
      '.DGGRRWRRWRRGGD.',
      '.DGRRRRRRRRRRGD.',
      '.DGGGGGGGGGGGGD.',
      '..DDDDDDDDDDDD..',
      '................',
      '................',
      '................',
    ],
    palette: { D: '#451a03', R: '#991b1b', G: '#facc15', W: '#fef08a' },
  },
  chest_ancient: {
    grid: [
      '................',
      '................',
      '......PPPP......',
      '....PPCCCCPP....',
      '..DDDDDDDDDDDD..',
      '.DPPPPPPPPPPPPD.',
      '.DPGGPPPPPPGGPD.',
      '.DDDDDDDDDDDDDD.',
      '.DPPGCCCCCCGGPD.',
      '.DPPGCPPPPCGGPD.',
      '.DPGGGGGGGGGGPD.',
      '.DPPPPPPPPPPPPD.',
      '..DDDDDDDDDDDD..',
      '................',
      '................',
      '................',
    ],
    palette: { D: '#09090b', P: '#581c87', G: '#eab308', C: '#22d3ee' },
  },
  chest_opened: {
    grid: [
      '................',
      '................',
      '..DDDDDDDDDDDD..',
      '.DGGGGGGGGGGGGD.',
      '.DGGGGGGGGGGGGD.',
      '..DDDDDDDDDDDD..',
      '.DBBBBBBBBBBBBD.',
      '.DDDDDDDDDDDDDD.',
      '.DBBDDDDDDDDBBD.',
      '.DBBDDDDDDDDBBD.',
      '.DBBBBBBBBBBBBD.',
      '..DDDDDDDDDDDD..',
      '................',
      '................',
      '................',
      '................',
    ],
    palette: { D: '#1c1917', B: '#573b22', G: '#44403c' },
  },
  tree_meadow: {
    grid: [
      '.....GGGGGG.....',
      '...GGLLLLGGGG...',
      '..GGLLGGGGGGGG..',
      '.GGLLGGGGGGGGGG.',
      '.GGGGGGGGGGDDGG.',
      '.GGGGGGGGDDDDGG.',
      '..GGGGGGDDDDGG..',
      '...GGGGDDDDGG...',
      '....DDDDDDDD....',
      '......BBBB......',
      '......BBBB......',
      '......BBLB......',
      '......BBBB......',
      '.....BBBBBB.....',
      '................',
      '................',
    ],
    palette: { G: '#15803d', L: '#4ade80', D: '#14532d', B: '#5c3416', K: '#3b210d' },
  },
  tree_dark: {
    grid: [
      '......GGGG......',
      '....GGLLLLGG....',
      '...GGGGGGGGGG...',
      '..GGGDDGGDDGGG..',
      '.GGGGGGGGGGGGGG.',
      '.GGGDDDDDDDDGGG.',
      '..GGDDDDDDDDGG..',
      '...GGDDDDDDGG...',
      '.....DDDDDD.....',
      '......BBBB......',
      '......BBBB......',
      '......BBBB......',
      '.....BBBBBB.....',
      '....BBBBBBBB....',
      '................',
      '................',
    ],
    palette: { G: '#1e3a2f', L: '#2f6b55', D: '#0f201a', B: '#3b2618' },
  },
  res_berry: {
    grid: [
      '................',
      '................',
      '................',
      '.....GGGGGG.....',
      '...GGRRGGGGG....',
      '..GGRRGGGRRGG...',
      '..GGGGGGGGGG....',
      '...GGRRGGGRG....',
      '....GDDDDDG.....',
      '.....BBBBB......',
      '................',
      '................',
    ],
    palette: { G: '#16a34a', D: '#14532d', R: '#f43f5e', B: '#451a03' },
  },
  res_herb: {
    grid: [
      '................',
      '.......W........',
      '......LLL.......',
      '....LL.G.LL.....',
      '...LGG.G.GGL....',
      '....GGGGG.G.....',
      '.....GGGGG......',
      '......DDD.......',
      '.......D........',
      '......DDD.......',
      '................',
      '................',
    ],
    palette: { G: '#22c55e', L: '#a3e635', D: '#15803d', W: '#fef9c3' },
  },
  res_swamp_herb: {
    grid: [
      '................',
      '.....CCCCC......',
      '...CCWWWWWCC....',
      '..CCWCCCCWCC....',
      '...CCCCCCCC..CC.',
      '......PPP...CWWC',
      '......PPP....PP.',
      '.....PPPPP...PP.',
      '....DD...DD.DDD.',
      '................',
      '................',
      '................',
    ],
    palette: { C: '#22d3ee', W: '#cffafe', P: '#7e22ce', D: '#3b0764' },
  },
  res_ore: {
    grid: [
      '................',
      '................',
      '.....SSSSSS.....',
      '...SSCCSSSSSS...',
      '..SSCCSSSSCCSS..',
      '..SSSSSSSSCCSS..',
      '.SSSSDDSSSSSSDD.',
      '.DDDDDDDDDDDDDD.',
      '..DDDDDDDDDDDD..',
      '................',
      '................',
      '................',
    ],
    palette: { S: '#64748b', D: '#334155', C: '#fbbf24' },
  },
  res_obsidian: {
    grid: [
      '.......K........',
      '......KKK.......',
      '.....KKOKK......',
      '....KKOYOKK..K..',
      '...KKKOYOKKKKD..',
      '...KKDOOODKKDD..',
      '..KKDDOOODDKDD..',
      '..KDDDDDDDDDDD..',
      '.DDDDDDDDDDDDD..',
      '..DDDDDDDDDDD...',
      '................',
      '................',
    ],
    palette: { K: '#09090b', D: '#27272a', O: '#f97316', Y: '#fef08a' },
  },
  res_ore_copper: {
    grid: [
      '................',
      '................',
      '................',
      '....TTTTTTT.....',
      '..TTCCCTTTGTT...',
      '.TTCCCOOTTTGGT..',
      '.TTCCCTTTTCCCT..',
      '.DDDDTTTTTDCCDD.',
      '.DDDDDDDDDDDDDD.',
      '..DDDDDDDDDDDD..',
      '................',
      '................',
    ],
    palette: { T: '#9a7b5c', D: '#5c4632', C: '#ea580c', O: '#fdba74', G: '#2dd4bf' },
  },
  res_ore_iron: {
    grid: [
      '................',
      '....SSSS........',
      '...SIIIIS.......',
      '..SIHHIIIS..SS..',
      '..SIIIISSSSIIS..',
      '.SSSDDDSSSIIHIS.',
      '.SDDDDDDSSIIIIS.',
      '.DDDDDDDDDDDDDD.',
      '..DDDDDDDDDDDD..',
      '................',
      '................',
      '................',
    ],
    palette: { S: '#64748b', D: '#334155', I: '#94a3b8', H: '#e2e8f0' },
  },
  res_ore_silver: {
    grid: [
      '......W.........',
      '.....WWB........',
      '....SWWBS...W...',
      '....SWWBS..WWB..',
      '...SSWWBSSSWWBS.',
      '..SSSWWSSSSWWBS.',
      '..SDDWWDDDDWWDS.',
      '.DDDDDDDDDDDDDD.',
      '..DDDDDDDDDDDD..',
      '................',
      '................',
      '................',
    ],
    palette: { S: '#64748b', D: '#334155', W: '#f8fafc', B: '#93c5fd' },
  },
  res_ore_gold: {
    grid: [
      '................',
      '......Y.........',
      '.....GGY..GG....',
      '...SSGGGGGGGS...',
      '..SSGGYGGGGGGS..',
      '.SSSGGGGSSGGYSS.',
      '.SDDDGGDDDDGGDS.',
      '.DDDDDDDDDDDDDD.',
      '..DDDDDDDDDDDD..',
      '................',
      '................',
      '................',
    ],
    palette: { S: '#57534e', D: '#292524', G: '#f59e0b', Y: '#fef9c3' },
  },
  res_ore_mithril: {
    grid: [
      '.......W........',
      '......WCW.......',
      '...W..CCC...W...',
      '..WCW.CCW..WCW..',
      '..CCC.CCC..CCC..',
      '..CCMMCCCMMCCC..',
      '..MMMMMMMMMMMM..',
      '.DDDDDDDDDDDDDD.',
      '..DDDDDDDDDDDD..',
      '................',
      '................',
      '................',
    ],
    palette: { M: '#64748b', D: '#1e293b', C: '#38bdf8', W: '#e0f2fe' },
  },
  res_ore_adamantite: {
    grid: [
      '....K......K....',
      '...KRK....KRK...',
      '...KPRKKKKRPK...',
      '..KKRPRKKRPRKK..',
      '..KDDDRRRRDDDKK.',
      '.KDDDDRPPRDDDDK.',
      '.KDDDRRKKRRDDDK.',
      '.DDDDDDDDDDDDDD.',
      '..DDDDDDDDDDDD..',
      '................',
      '................',
      '................',
    ],
    palette: { K: '#18181b', D: '#292524', R: '#dc2626', P: '#fda4af' },
  },
  res_ore_depleted: {
    grid: [
      '................',
      '................',
      '................',
      '................',
      '................',
      '.....SSSSSS.....',
      '...SSDDDDDDSS...',
      '..SDDDDDDDDDDS..',
      '...DDDDDDDDDD...',
      '................',
      '................',
      '................',
    ],
    palette: { S: '#57534e', D: '#292524' },
  },
  res_herb_bush: {
    grid: [
      '................',
      '......L..L......',
      '...L..G..G..L...',
      '..LGL.GWG..LGL..',
      '..GGGLGGGGGGGL..',
      '...GGGGGGGGGG...',
      '....GGDDDDGG....',
      '.....DDDDDD.....',
      '......BBBB......',
      '................',
      '................',
      '................',
    ],
    palette: { G: '#16a34a', L: '#86efac', D: '#14532d', W: '#ecfccb', B: '#422006' },
  },
  res_berry_bush: {
    grid: [
      '................',
      '................',
      '....GGGGGGGG....',
      '..GGRRGGGGPPGG..',
      '.GGGRRGGGGPPGGG.',
      '.GGGGGGGRRGGGGG.',
      '.GGPPGGGRRGGPPGG',
      '..GGDDDDDDDDGG..',
      '....DDDDDDDD....',
      '.....BBBBBB.....',
      '................',
      '................',
    ],
    palette: { G: '#15803d', D: '#14532d', R: '#f43f5e', P: '#a855f7', B: '#451a03' },
  },
  res_alch_bush: {
    grid: [
      '......YY........',
      '.....YWWY...YY..',
      '.....YOOY..YWWY.',
      '......YY...YOOY.',
      '....GG..G...YY..',
      '...GGGGGGGGGG...',
      '..GGGDDDDDDGGG..',
      '...GGDDDDDDGG...',
      '.....BBBBBB.....',
      '................',
      '................',
      '................',
    ],
    palette: { G: '#166534', D: '#052e16', Y: '#fde047', O: '#f59e0b', W: '#fefce8', B: '#422006' },
  },
  res_rare_bush: {
    grid: [
      '.......W........',
      '......PWP.......',
      '....PPWCWPP.....',
      '...PP.PWP.PP....',
      '....NNPPPNN.....',
      '...NNNNNNNNN....',
      '..NNDDDDDDDNN...',
      '...NDDDDDDDN....',
      '.....BBBBB......',
      '................',
      '................',
      '................',
    ],
    palette: { N: '#1e3a5f', D: '#0f172a', P: '#c084fc', W: '#f5d0fe', C: '#67e8f9', B: '#3b0764' },
  },
  res_bush_depleted: {
    grid: [
      '................',
      '................',
      '................',
      '................',
      '......G..G......',
      '.....G.BB.G.....',
      '....BBBBBBBB....',
      '.....BBBBBB.....',
      '......BBBB......',
      '................',
      '................',
      '................',
    ],
    palette: { G: '#365314', B: '#57534e' },
  },
  campfire: {
    grid: [
      '................',
      '.......Y........',
      '......YYY.......',
      '.....YOYYO......',
      '....OOYYYOO.....',
      '....OROOORO.....',
      '.....RRRRR......',
      '...BBB...BBB....',
      '..BBBBBBBBBBB...',
      '...BB.....BB....',
      '................',
      '................',
    ],
    palette: { Y: '#fef08a', O: '#f97316', R: '#dc2626', B: '#78350f' },
  },
  torch: {
    grid: [
      '.......Y........',
      '......YYY.......',
      '......OYO.......',
      '......ORO.......',
      '......MMM.......',
      '.......B........',
      '.......B........',
      '.......B........',
      '.......B........',
      '.......B........',
      '......BBB.......',
      '................',
    ],
    palette: { Y: '#fef08a', O: '#fb923c', R: '#ef4444', M: '#64748b', B: '#78350f' },
  },
};

// Item icon 12x12 pixel matrices
const ICON_DEFS: Record<string, { grid: string[]; palette: Palette }> = {
  icon_sword: {
    grid: [
      '.........WW.',
      '........WWW.',
      '.......WWW..',
      '......WWW...',
      '.....WWW....',
      '..G.WWW.....',
      '...GWW......',
      '..BBG.......',
      '.BBB.G......',
      '.BB.........',
      '............',
      '............',
    ],
    palette: { W: '#e2e8f0', G: '#eab308', B: '#78350f' },
  },
  icon_axe: {
    grid: [
      '....WWWW....',
      '...WWWWWW...',
      '...WWBBWW...',
      '....WBBW....',
      '.....BB.....',
      '.....BB.....',
      '.....BB.....',
      '.....BB.....',
      '.....BB.....',
      '....BBBB....',
      '............',
      '............',
    ],
    palette: { W: '#cbd5e1', B: '#78350f' },
  },
  icon_bow: {
    grid: [
      '....BBBB....',
      '...BB..W....',
      '..BB...W....',
      '..B....W....',
      '..B....W....',
      '..B....W....',
      '..B....W....',
      '..BB...W....',
      '...BB..W....',
      '....BBBB....',
      '............',
      '............',
    ],
    palette: { B: '#a16207', W: '#e2e8f0' },
  },
  icon_dagger: {
    grid: [
      '........WW..',
      '.......WWW..',
      '......WWW...',
      '.....WWW....',
      '....GWW.....',
      '...GGG......',
      '..BB........',
      '.BB.........',
      '............',
      '............',
      '............',
      '............',
    ],
    palette: { W: '#cbd5e1', G: '#a855f7', B: '#334155' },
  },
  icon_staff: {
    grid: [
      '.......CCC..',
      '......CWWC..',
      '......CCCC..',
      '......BB....',
      '.....BB.....',
      '....BB......',
      '...BB.......',
      '..BB........',
      '.BB.........',
      '............',
      '............',
      '............',
    ],
    palette: { C: '#38bdf8', W: '#e0f2fe', B: '#78350f' },
  },
  icon_mace: {
    grid: [
      '.....GG.....',
      '....GGGG....',
      '...GGWWGG...',
      '....GGGG....',
      '.....BB.....',
      '.....BB.....',
      '.....BB.....',
      '.....BB.....',
      '....BBBB....',
      '............',
      '............',
      '............',
    ],
    palette: { G: '#facc15', W: '#fef9c3', B: '#78350f' },
  },
  icon_hammer: {
    grid: [
      '..SSSSSSSS..',
      '..SWWWWWWS..',
      '..SSSSSSSS..',
      '.....BB.....',
      '.....BB.....',
      '.....BB.....',
      '.....BB.....',
      '.....BB.....',
      '....BBBB....',
      '............',
      '............',
      '............',
    ],
    palette: { S: '#64748b', W: '#cbd5e1', B: '#78350f' },
  },
  icon_grimoire: {
    grid: [
      '..PPPPPPPP..',
      '..PGGGGGGP..',
      '..PGWWWWGP..',
      '..PGWPPWGP..',
      '..PGWWWWGP..',
      '..PGGGGGGP..',
      '..PPPPPPPP..',
      '..PPPPPPPP..',
      '..DDDDDDDD..',
      '............',
      '............',
      '............',
    ],
    palette: { P: '#581c87', G: '#eab308', W: '#4ade80', D: '#2e1065' },
  },
  icon_lute: {
    grid: [
      '........BB..',
      '.......BB...',
      '......BB....',
      '....GGGG....',
      '...GGWWGG...',
      '...GGWWGG...',
      '...GGGGGG...',
      '....GGGG....',
      '............',
      '............',
      '............',
      '............',
    ],
    palette: { B: '#78350f', G: '#d97706', W: '#fef3c7' },
  },
  icon_greatsword: {
    grid: [
      '.........SS.',
      '........SSS.',
      '.......SSSS.',
      '......SSSS..',
      '.....SSSS...',
      '....SSSS....',
      '..GGSSS.....',
      '...GGG......',
      '..BGG.......',
      '.BB..G......',
      'BB..........',
      '............',
    ],
    palette: { S: '#e2e8f0', G: '#eab308', B: '#78350f' },
  },
  icon_spear: {
    grid: [
      '.........WW.',
      '........WWW.',
      '.......WWW..',
      '......GG....',
      '.....BB.....',
      '....BB......',
      '...BB.......',
      '..BB........',
      '.BB.........',
      'BB..........',
      '............',
      '............',
    ],
    palette: { W: '#cbd5e1', G: '#eab308', B: '#92400e' },
  },
  icon_katana: {
    grid: [
      '..........S.',
      '.........SS.',
      '........SS..',
      '.......SS...',
      '......SS....',
      '.....SS.....',
      '....SS......',
      '...GG.......',
      '..RR........',
      '.RR.........',
      '............',
      '............',
    ],
    palette: { S: '#f1f5f9', G: '#facc15', R: '#b91c1c' },
  },
  icon_hand_crossbow: {
    grid: [
      '....BBB.....',
      '...B...B....',
      '..B.SSS.B...',
      '..BSSSSSB...',
      '....SSS.....',
      '....BBB.....',
      '...B.BB.....',
      '..B...BB....',
      '............',
      '............',
      '............',
      '............',
    ],
    palette: { B: '#92400e', S: '#cbd5e1' },
  },
  icon_wand: {
    grid: [
      '........CC..',
      '.......CWWC.',
      '........CC..',
      '.......GG...',
      '......BB....',
      '.....BB.....',
      '....BB......',
      '...BB.......',
      '..GG........',
      '............',
      '............',
      '............',
    ],
    palette: { C: '#38bdf8', W: '#e0f2fe', G: '#facc15', B: '#78350f' },
  },
  icon_scythe: {
    grid: [
      '...SSSSSS...',
      '..SSSS.SSS..',
      '.SSS....BB..',
      '.SS....BB...',
      '......BB....',
      '.....BB.....',
      '....BB......',
      '...BB.......',
      '..BB........',
      '.BB.........',
      '............',
      '............',
    ],
    palette: { S: '#c084fc', B: '#475569' },
  },
  icon_hatchet: {
    grid: [
      '.....SSSS...',
      '....SSSSSS..',
      '....SSBBSS..',
      '.....BBSS...',
      '....BB......',
      '...BB.......',
      '..BB........',
      '.BB.........',
      '............',
      '............',
      '............',
      '............',
    ],
    palette: { S: '#cbd5e1', B: '#92400e' },
  },
  icon_rapier: {
    grid: [
      '..........S.',
      '.........S..',
      '........S...',
      '.......S....',
      '......S.....',
      '.....S......',
      '...GS.......',
      '..GGG.......',
      '..BG........',
      '.B..........',
      '............',
      '............',
    ],
    palette: { S: '#f8fafc', G: '#eab308', B: '#7c2d12' },
  },
  icon_armor: {
    grid: [
      '..SS....SS..',
      '.SSSSSSSSSS.',
      '.SSGGGGGGSS.',
      '..SSSSSSSS..',
      '..SSGGGGSS..',
      '..SSSSSSSS..',
      '..SSSSSSSS..',
      '..SSS..SSS..',
      '............',
      '............',
      '............',
      '............',
    ],
    palette: { S: '#64748b', G: '#cbd5e1' },
  },
  icon_helm: {
    grid: [
      '....SSSS....',
      '...SSSSSS...',
      '..SSGGGGSS..',
      '..SSSSSSSS..',
      '..SS....SS..',
      '..SS....SS..',
      '...S....S...',
      '............',
      '............',
      '............',
      '............',
      '............',
    ],
    palette: { S: '#94a3b8', G: '#eab308' },
  },
  icon_boots: {
    grid: [
      '..BB....BB..',
      '..BB....BB..',
      '..BB....BB..',
      '..BBB..BBB..',
      '.BBBB..BBBB.',
      '.DDDD..DDDD.',
      '............',
      '............',
      '............',
      '............',
      '............',
      '............',
    ],
    palette: { B: '#78350f', D: '#451a03' },
  },
  icon_ring: {
    grid: [
      '....CCCC....',
      '....CWWC....',
      '...GGCCGG...',
      '..GG....GG..',
      '..G......G..',
      '..GG....GG..',
      '...GGGGGG...',
      '............',
      '............',
      '............',
      '............',
      '............',
    ],
    palette: { G: '#facc15', C: '#38bdf8', W: '#e0f2fe' },
  },
  icon_potion_red: {
    grid: [
      '.....BB.....',
      '....WWWW....',
      '.....WW.....',
      '...WWRRWW...',
      '..WRRRRRRW..',
      '..WRRWRRRW..',
      '..WRRRRRRW..',
      '...WWWWWW...',
      '............',
      '............',
      '............',
      '............',
    ],
    palette: { B: '#a16207', W: '#e2e8f0', R: '#ef4444' },
  },
  icon_potion_blue: {
    grid: [
      '.....BB.....',
      '....WWWW....',
      '.....WW.....',
      '...WWCCWW...',
      '..WCCCCCCW..',
      '..WCCWCCCW..',
      '..WCCCCCCW..',
      '...WWWWWW...',
      '............',
      '............',
      '............',
      '............',
    ],
    palette: { B: '#a16207', W: '#e2e8f0', C: '#3b82f6' },
  },
  icon_potion_green: {
    grid: [
      '.....BB.....',
      '....WWWW....',
      '.....WW.....',
      '...WWGGWW...',
      '..WGGGGGGW..',
      '..WGGWGGGW..',
      '..WGGGGGGW..',
      '...WWWWWW...',
      '............',
      '............',
      '............',
      '............',
    ],
    palette: { B: '#a16207', W: '#e2e8f0', G: '#22c55e' },
  },
  icon_potion_gold: {
    grid: [
      '.....BB.....',
      '....WWWW....',
      '.....WW.....',
      '...WWGGWW...',
      '..WGGGGGGW..',
      '..WGGWGGGW..',
      '..WGGGGGGW..',
      '...WWWWWW...',
      '............',
      '............',
      '............',
      '............',
    ],
    palette: { B: '#a16207', W: '#fef9c3', G: '#f59e0b' },
  },
  icon_potion_purple: {
    grid: [
      '.....BB.....',
      '....WWWW....',
      '.....WW.....',
      '...WWPPWW...',
      '..WPPPPPPW..',
      '..WPPWPPPW..',
      '..WPPPPPPW..',
      '...WWWWWW...',
      '............',
      '............',
      '............',
      '............',
    ],
    palette: { B: '#a16207', W: '#e2e8f0', P: '#a855f7' },
  },
  icon_food: {
    grid: [
      '....BBBB....',
      '..BBLLLLBB..',
      '.BLLLLLLLLB.',
      '.BLLBBLBLLB.',
      '.BBBBBBBBBB.',
      '..DDDDDDDD..',
      '............',
      '............',
      '............',
      '............',
      '............',
      '............',
    ],
    palette: { B: '#b45309', L: '#fbbf24', D: '#78350f' },
  },
  icon_meat: {
    grid: [
      '.....RRRR...',
      '...RRRRRRR..',
      '..RRRWWRRRR.',
      '..RRRRRRRR..',
      '...RRRRRR...',
      '....BBBB....',
      '...WW.......',
      '..WW........',
      '............',
      '............',
      '............',
      '............',
    ],
    palette: { R: '#b91c1c', W: '#fef3c7', B: '#78350f' },
  },
  icon_drink: {
    grid: [
      '....BBBB....',
      '...BCCCCB...',
      '...BCCCCB...',
      '..BBCCCCBB..',
      '..BCCCCCCB..',
      '..BCCCCCCB..',
      '...BBBBBB...',
      '............',
      '............',
      '............',
      '............',
      '............',
    ],
    palette: { B: '#92400e', C: '#38bdf8' },
  },
  icon_key_bronze: {
    grid: [
      '...GGGG.....',
      '..G....G....',
      '..G....G....',
      '...GGGG.....',
      '.....GG.....',
      '.....GG.....',
      '.....GGGG...',
      '.....GG.....',
      '.....GGG....',
      '............',
      '............',
      '............',
    ],
    palette: { G: '#d97706' },
  },
  icon_key_silver: {
    grid: [
      '...GGGG.....',
      '..G....G....',
      '..G....G....',
      '...GGGG.....',
      '.....GG.....',
      '.....GG.....',
      '.....GGGG...',
      '.....GG.....',
      '.....GGG....',
      '............',
      '............',
      '............',
    ],
    palette: { G: '#cbd5e1' },
  },
  icon_key_gold: {
    grid: [
      '...GGGG.....',
      '..G....G....',
      '..G....G....',
      '...GGGG.....',
      '.....GG.....',
      '.....GG.....',
      '.....GGGG...',
      '.....GG.....',
      '.....GGG....',
      '............',
      '............',
      '............',
    ],
    palette: { G: '#facc15' },
  },
  icon_key_ancient: {
    grid: [
      '...PPPP.....',
      '..P.CC.P....',
      '..P.CC.P....',
      '...PPPP.....',
      '.....PP.....',
      '.....PP.....',
      '.....PPCC...',
      '.....PP.....',
      '.....PPC....',
      '............',
      '............',
      '............',
    ],
    palette: { P: '#a855f7', C: '#22d3ee' },
  },
  icon_lockpick: {
    grid: [
      '.........SS.',
      '........SS..',
      '.......SS...',
      '......SS....',
      '.....SS.....',
      '....SS......',
      '...SS.......',
      '..SS........',
      '.SS.........',
      '............',
      '............',
      '............',
    ],
    palette: { S: '#94a3b8' },
  },
  icon_scroll: {
    grid: [
      '..BBBBBBBB..',
      '..PPPPPPPP..',
      '..PCCCCPPP..',
      '..PPPPPPPP..',
      '..PPCCCCPP..',
      '..PPPPPPPP..',
      '..BBBBBBBB..',
      '............',
      '............',
      '............',
      '............',
      '............',
    ],
    palette: { B: '#78350f', P: '#fef3c7', C: '#38bdf8' },
  },
  icon_material: {
    grid: [
      '....GGGG....',
      '...GLLLLG...',
      '..GLLGGLLG..',
      '..GGGGGGGG..',
      '...GGGGGG...',
      '....DDDD....',
      '............',
      '............',
      '............',
      '............',
      '............',
      '............',
    ],
    palette: { G: '#64748b', L: '#facc15', D: '#334155' },
  },
  icon_bag: {
    grid: [
      '....BBBB....',
      '...BGGGGb...',
      '..BDDDDDDB..',
      '..BDDDDDDB..',
      '.BDDDGGDDDB.',
      '.BDDDDDDDDB.',
      '.BDDDDDDDDB.',
      '.BDDDDDDDDB.',
      '..BDDDDDDB..',
      '...BBBBBB...',
      '............',
      '............',
    ],
    palette: { B: '#451a03', D: '#92400e', G: '#fbbf24', b: '#78350f' },
  },
  icon_enchant_shard: {
    grid: [
      '.....CC.....',
      '....CWWC....',
      '...CWWBBC...',
      '..CWWBBBBC..',
      '..CWBBBBBC..',
      '...CBBBBC...',
      '....CGGC....',
      '.....GG.....',
      '............',
      '............',
      '............',
      '............',
    ],
    palette: { C: '#38bdf8', W: '#e0f2fe', B: '#0284c7', G: '#f59e0b' },
  },
  icon_enchant_crystal: {
    grid: [
      '.....PP.....',
      '....PWWP....',
      '...PWWCCP...',
      '..PWWCCCCP..',
      '..PWCCPPCP..',
      '..PPCPPPCP..',
      '...PPPPPP...',
      '....PDDP....',
      '.....DD.....',
      '............',
      '............',
      '............',
    ],
    palette: { P: '#a855f7', W: '#f3e8ff', C: '#38bdf8', D: '#581c87' },
  },
  icon_enchant_soulstone: {
    grid: [
      '.....GG.....',
      '....GWWG....',
      '...GWMMWG...',
      '..GWMMMMWG..',
      '..GMMWWMMG..',
      '..GMMMMMMG..',
      '...GMMMMG...',
      '....GGGG....',
      '.....DD.....',
      '............',
      '............',
      '............',
    ],
    palette: { G: '#facc15', W: '#fef9c3', M: '#ec4899', D: '#9d174d' },
  },
  item_sub_shield_heavy: {
    grid: [
      '..GGGGGGGG..',
      '.GSSSSSSSSG.',
      '.GSGSSSSGSG.',
      '.GSSSGGSSSG.',
      '.GSSSGGSSSG.',
      '.GSSSSSSSSG.',
      '..GSSSSSSG..',
      '...GSSSSG...',
      '....GSSG....',
      '.....GG.....',
      '............',
      '............',
    ],
    palette: { G: '#f59e0b', S: '#64748b' },
  },
  item_sub_buckler: {
    grid: [
      '....GGGG....',
      '..GGSSSSGG..',
      '.GSSSSSSSSG.',
      '.GSSGGGGSSG.',
      '.GSSGGGGSSG.',
      '.GSSSSSSSSG.',
      '..GGSSSSGG..',
      '....GGGG....',
      '............',
      '............',
      '............',
      '............',
    ],
    palette: { G: '#d97706', S: '#94a3b8' },
  },
  item_sub_spear: {
    grid: [
      '.........SS.',
      '........SSS.',
      '.......SS...',
      '......BB....',
      '.....BB.....',
      '....BB......',
      '...BB.......',
      '..BB........',
      '.BB.........',
      '............',
      '............',
      '............',
    ],
    palette: { S: '#e2e8f0', B: '#92400e' },
  },
  item_sub_axe: {
    grid: [
      '.....SSSS...',
      '....SSWWSS..',
      '....SSBBSS..',
      '.....SBB....',
      '......BB....',
      '.....BB.....',
      '....BB......',
      '...BB.......',
      '............',
      '............',
      '............',
      '............',
    ],
    palette: { S: '#94a3b8', W: '#f8fafc', B: '#78350f' },
  },
  item_sub_gauntlet: {
    grid: [
      '...W.W.W....',
      '...SSSSSS...',
      '..SSSSSSSS..',
      '..SSGGGGSS..',
      '..SSSSSSSS..',
      '...SSSSSS...',
      '...GGGGGG...',
      '............',
      '............',
      '............',
      '............',
      '............',
    ],
    palette: { W: '#f8fafc', S: '#64748b', G: '#f59e0b' },
  },
  item_sub_quiver: {
    grid: [
      '...R.W.R....',
      '....S.S.....',
      '...BBBBBB...',
      '...BGGBBB...',
      '...BBBBBB...',
      '....BBBB....',
      '....BBBB....',
      '.....BB.....',
      '............',
      '............',
      '............',
      '............',
    ],
    palette: { R: '#ef4444', W: '#f8fafc', S: '#cbd5e1', B: '#78350f', G: '#f59e0b' },
  },
  item_sub_dagger: {
    grid: [
      '........SS..',
      '.......SS...',
      '......SS....',
      '.....SS.....',
      '...GGGG.....',
      '....BB......',
      '...BB.......',
      '............',
      '............',
      '............',
      '............',
      '............',
    ],
    palette: { S: '#e2e8f0', G: '#f59e0b', B: '#57534e' },
  },
  item_sub_knives: {
    grid: [
      '..SS..SS..SS',
      '..SS..SS..SS',
      '..GG..GG..GG',
      '..BB..BB..BB',
      '............',
      '............',
      '............',
      '............',
      '............',
      '............',
      '............',
      '............',
    ],
    palette: { S: '#cbd5e1', G: '#22c55e', B: '#475569' },
  },
  item_sub_orb: {
    grid: [
      '....CCCC....',
      '..CCWWWWCC..',
      '.CCWWCCCCPC.',
      '.CCWCCCCCCP.',
      '.CCCCCCCCPP.',
      '..CCPPPPCC..',
      '....GGGG....',
      '...GGGGGG...',
      '............',
      '............',
      '............',
      '............',
    ],
    palette: { C: '#38bdf8', W: '#e0f2fe', P: '#818cf8', G: '#f59e0b' },
  },
  item_sub_tome: {
    grid: [
      '..PPPPPPPP..',
      '..PGGGGGGP..',
      '..PGWWWWGP..',
      '..PGWWWWGP..',
      '..PGGGGGGP..',
      '..PPPPPPPP..',
      '..PWWWWWWP..',
      '..PPPPPPPP..',
      '............',
      '............',
      '............',
      '............',
    ],
    palette: { P: '#6d28d9', G: '#facc15', W: '#fef3c7' },
  },
  item_sub_lantern: {
    grid: [
      '.....GG.....',
      '....GGGG....',
      '...GCCCCG...',
      '...GCWWCG...',
      '...GCWWCG...',
      '...GCCCCG...',
      '....GGGG....',
      '.....GG.....',
      '............',
      '............',
      '............',
      '............',
    ],
    palette: { G: '#d97706', C: '#22d3ee', W: '#fef9c3' },
  },
  item_sub_belt: {
    grid: [
      '............',
      '.BBBBBBBBBB.',
      '.BGBBGBBGBB.',
      '.BGBBGBBGBB.',
      '.BBBBBBBBBB.',
      '............',
      '............',
      '............',
      '............',
      '............',
      '............',
      '............',
    ],
    palette: { B: '#78350f', G: '#22c55e' },
  },
  item_sub_flute: {
    grid: [
      '.........GG.',
      '........GG..',
      '.......GY...',
      '......GG....',
      '.....GY.....',
      '....GG......',
      '...GY.......',
      '..GG........',
      '............',
      '............',
      '............',
      '............',
    ],
    palette: { G: '#f59e0b', Y: '#fef08a' },
  },
  item_sub_charm: {
    grid: [
      '.....GG.....',
      '....G..G....',
      '...WWWWWW...',
      '...WDDDDW...',
      '...WDWWWD...',
      '...WDDDDW...',
      '...WWWWWW...',
      '............',
      '............',
      '............',
      '............',
      '............',
    ],
    palette: { G: '#facc15', W: '#f8fafc', D: '#1e293b' },
  },
  icon_ore_copper: {
    grid: [
      '............',
      '....SSSS....',
      '..SSCCSSSS..',
      '.SSCCSSSSCS.',
      '.SSSSSSCCSS.',
      '..SDDDDDDS..',
      '...DDDDDD...',
      '............',
      '............',
      '............',
      '............',
      '............',
    ],
    palette: { S: '#6b7280', D: '#374151', C: '#ea580c' },
  },
  icon_ore_silver: {
    grid: [
      '............',
      '....WWWW....',
      '..SSWWSSSS..',
      '.SSWWSSSSWS.',
      '.SSSSSSWWSS.',
      '..SDDDDDDS..',
      '...DDDDDD...',
      '............',
      '............',
      '............',
      '............',
      '............',
    ],
    palette: { S: '#64748b', D: '#334155', W: '#f1f5f9' },
  },
  icon_ore_gold: {
    grid: [
      '............',
      '....GGGG....',
      '..SSGGSSYY..',
      '.SSYYSSSSGS.',
      '.SSSSSSGGSS.',
      '..SDDDDDDS..',
      '...DDDDDD...',
      '............',
      '............',
      '............',
      '............',
      '............',
    ],
    palette: { S: '#57534e', D: '#292524', G: '#f59e0b', Y: '#fef08a' },
  },
  icon_ore_mithril: {
    grid: [
      '............',
      '....CCCC....',
      '..SSWWCCCC..',
      '.SSCCSSSSCS.',
      '.SSSSWWCCSS.',
      '..SDDDDDDS..',
      '...DDDDDD...',
      '............',
      '............',
      '............',
      '............',
      '............',
    ],
    palette: { S: '#475569', D: '#1e293b', C: '#38bdf8', W: '#e0f2fe' },
  },
  icon_ore_adamantite: {
    grid: [
      '............',
      '....RRRR....',
      '..DDRRPPDD..',
      '.DDPPDDDDRD.',
      '.DDDDPPRRDD.',
      '..DDDDDDDD..',
      '...DDDDDD...',
      '............',
      '............',
      '............',
      '............',
      '............',
    ],
    palette: { D: '#1c1917', R: '#dc2626', P: '#fda4af' },
  },
  icon_herb_mint: {
    grid: [
      '............',
      '.....CC.....',
      '...CCGGCC...',
      '..CCGGGGCC..',
      '...GGGGGG...',
      '....GDDG....',
      '.....DD.....',
      '.....DD.....',
      '............',
      '............',
      '............',
      '............',
    ],
    palette: { C: '#67e8f9', G: '#10b981', D: '#065f46' },
  },
  icon_herb_sun: {
    grid: [
      '............',
      '....YYYY....',
      '...YYGGYY...',
      '..GGYYYYGG..',
      '...GGGGGG...',
      '....GDDG....',
      '.....DD.....',
      '.....DD.....',
      '............',
      '............',
      '............',
      '............',
    ],
    palette: { Y: '#facc15', G: '#22c55e', D: '#15803d' },
  },
  icon_herb_moon: {
    grid: [
      '............',
      '....PPPP....',
      '...PPWWPP...',
      '..PPWWWWPP..',
      '...PPPPPP...',
      '....GDDG....',
      '.....DD.....',
      '.....DD.....',
      '............',
      '............',
      '............',
      '............',
    ],
    palette: { P: '#a855f7', W: '#e9d5ff', G: '#3b82f6', D: '#1e3a8a' },
  },
  icon_herb_blood: {
    grid: [
      '............',
      '....RRRR....',
      '...RRPPRR...',
      '..RRRRRRRR..',
      '...RRDDRR...',
      '....GDDG....',
      '.....DD.....',
      '.....DD.....',
      '............',
      '............',
      '............',
      '............',
    ],
    palette: { R: '#e11d48', P: '#fda4af', G: '#15803d', D: '#4c0519' },
  },
};

const ALL_SPRITE_DEFS: Record<string, { grid: string[]; palette: Palette }> = {
  ...JOB_SPRITE_DEFS,
  ...MONSTER_SPRITE_DEFS,
  ...PROP_SPRITE_DEFS,
  ...ICON_DEFS,
};

export function getPlayerHeroSpriteKey(player: Pick<PlayerState, 'activeJob' | 'jobData'>): string {
  const baseKey = `job_${player.activeJob}`;
  const jd = player.jobData?.[player.activeJob];
  if (jd?.tier3BranchId) {
    const t3 = getAdvancementBranchById(jd.tier3BranchId);
    const hex = (t3?.accentColor || '#fbbf24').replace('#', '');
    return `${baseKey}__t3_${hex}`;
  }
  if (jd?.tier2BranchId) {
    const t2 = getAdvancementBranchById(jd.tier2BranchId);
    const hex = (t2?.accentColor || '#f59e0b').replace('#', '');
    return `${baseKey}__t2_${hex}`;
  }
  return baseKey;
}

function paintTierEvolutionOverlay(
  canvas: HTMLCanvasElement,
  tier: 2 | 3,
  accentHex: string,
  pose: SpriteAnimPose = 'idle0'
): HTMLCanvasElement {
  const out = document.createElement('canvas');
  out.width = canvas.width;
  out.height = canvas.height;
  const ctx = out.getContext('2d');
  if (!ctx) return canvas;
  ctx.imageSmoothingEnabled = false;
  const s = 2; // 2px per pixel cell (16x18 -> 32x36)
  const accent = `#${accentHex.replace('#', '')}`;
  const gold = tier === 3 ? '#fef08a' : '#fbbf24';
  const dy = pose === 'idle1' ? 1 : pose === 'walk2' || pose === 'walk4' ? -1 : 0;
  const cloakFlare = pose === 'walk1' || pose === 'walk3' ? 1 : 0;

  // Flowing cloak / haori mantle behind torso (flutters gently during walk strides!)
  ctx.fillStyle = accent;
  ctx.fillRect((2 - cloakFlare) * s, (7 + dy) * s, (2 + cloakFlare) * s, 7 * s);
  ctx.fillRect(12 * s, (7 + dy) * s, (2 + cloakFlare) * s, 7 * s);
  if (tier === 3) {
    ctx.fillRect((1 - cloakFlare) * s, (9 + dy) * s, 1 * s, 6 * s);
    ctx.fillRect((14 + cloakFlare) * s, (9 + dy) * s, 1 * s, 6 * s);
    // Radiant golden mythic halo behind head
    ctx.fillStyle = gold;
    if (dy >= 0) {
      ctx.fillRect(5 * s, Math.max(0, 0 + dy) * s, 6 * s, 1 * s);
      ctx.fillRect(4 * s, (1 + dy) * s, 1 * s, 1 * s);
      ctx.fillRect(11 * s, (1 + dy) * s, 1 * s, 1 * s);
    } else {
      ctx.fillRect(5 * s, 0, 6 * s, 1 * s);
      ctx.fillRect(4 * s, 0, 1 * s, 1 * s);
      ctx.fillRect(11 * s, 0, 1 * s, 1 * s);
    }
  }

  // Draw base job sprite on top of mantle
  ctx.drawImage(canvas, 0, 0);

  // Tier 2 / Tier 3 shoulder pauldrons & sash crest (shift cleanly with breathing/stride)
  ctx.fillStyle = accent;
  ctx.fillRect(3 * s, (6 + dy) * s, 2 * s, 2 * s);
  ctx.fillRect(11 * s, (6 + dy) * s, 2 * s, 2 * s);
  ctx.fillStyle = gold;
  ctx.fillRect(3 * s, (6 + dy) * s, 1 * s, 1 * s);
  ctx.fillRect(12 * s, (6 + dy) * s, 1 * s, 1 * s);
  // Crown / crest jewel at top center
  ctx.fillRect(7 * s, Math.max(0, 0 + dy) * s, 2 * s, 1 * s);
  // Belt buckle / gilded trim
  ctx.fillRect(7 * s, (10 + dy) * s, 2 * s, 1 * s);

  if (tier === 3) {
    // Mythic glowing pauldrons + radiant blade/staff gleam
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(7 * s, Math.max(0, 0 + dy) * s, 2 * s, 1 * s);
    const wShift = pose === 'walk1' ? 1 : pose === 'walk3' ? -1 : 0;
    ctx.fillRect((13 + wShift) * s, Math.max(0, 3 + dy) * s, 1 * s, 2 * s);
    ctx.fillStyle = accent;
    ctx.fillRect(Math.min(15, 14 + wShift) * s, Math.max(0, 2 + dy) * s, 1 * s, 3 * s);
  }
  return out;
}

export function getAnimatedSpriteCanvas(key: string, pose: SpriteAnimPose = 'idle0'): HTMLCanvasElement {
  if (pose === 'idle0') return getSpriteCanvas(key);
  const cacheKey = `${key}@${pose}`;
  const existing = spriteCache.get(cacheKey);
  if (existing) return existing;

  const tierMatch = key.match(/^(.+)__t([23])_([0-9a-fA-F]{6})$/);
  if (tierMatch) {
    const [, baseKey, tierStr, hex] = tierMatch;
    const baseCanvas = getAnimatedSpriteCanvas(baseKey, pose);
    const evolved = paintTierEvolutionOverlay(baseCanvas, tierStr === '3' ? 3 : 2, hex, pose);
    spriteCache.set(cacheKey, evolved);
    return evolved;
  }

  const meta = HUMANOID_ANIM_META[key];
  const def = ALL_SPRITE_DEFS[key];
  if (meta && def) {
    const grid = createHumanoidGrid(meta.hat, meta.weapon, pose);
    const canvas = buildPixelCanvas(grid, def.palette, 2);
    spriteCache.set(cacheKey, canvas);
    return canvas;
  }

  if ((key === 'ally_skeleton' || key === 'mob_skeleton') && def) {
    const grid = createSkeletonGrid(pose);
    const canvas = buildPixelCanvas(grid, def.palette, 2);
    spriteCache.set(cacheKey, canvas);
    return canvas;
  }

  return getSpriteCanvas(key);
}

export function getSpriteCanvas(key: string): HTMLCanvasElement {
  const existing = spriteCache.get(key);
  if (existing) return existing;

  const tierMatch = key.match(/^(.+)__t([23])_([0-9a-fA-F]{6})$/);
  if (tierMatch) {
    const [, baseKey, tierStr, hex] = tierMatch;
    const baseCanvas = getSpriteCanvas(baseKey);
    const evolved = paintTierEvolutionOverlay(baseCanvas, tierStr === '3' ? 3 : 2, hex, 'idle0');
    spriteCache.set(key, evolved);
    return evolved;
  }

  const def = ALL_SPRITE_DEFS[key] || ALL_SPRITE_DEFS.icon_material;
  const canvas = buildPixelCanvas(def.grid, def.palette, 2);
  spriteCache.set(key, canvas);
  return canvas;
}

export function getSpriteDataUrl(key: string): string {
  const existing = dataUrlCache.get(key);
  if (existing) return existing;

  const canvas = getSpriteCanvas(key);
  const url = canvas.toDataURL();
  dataUrlCache.set(key, url);
  return url;
}
