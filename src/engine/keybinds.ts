export type KeybindContext = 'overworld' | 'battle';

export type OverworldAction =
  | 'moveUp'
  | 'moveDown'
  | 'moveLeft'
  | 'moveRight'
  | 'interact'
  | 'rest'
  | 'openCharacter'
  | 'openInventory'
  | 'openSkills'
  | 'openCrafting'
  | 'openQuests'
  | 'openWorldMap'
  | 'quickSlot1'
  | 'quickSlot2'
  | 'quickSlot3'
  | 'quickSlot4';

export type BattleActionKey =
  | 'attack'
  | 'guard'
  | 'items'
  | 'flee'
  | 'cycleTarget'
  | 'skill1'
  | 'skill2'
  | 'skill3'
  | 'skill4'
  | 'skill5'
  | 'skill6';

export interface KeybindConfig {
  overworld: Record<OverworldAction, string>;
  battle: Record<BattleActionKey, string>;
}

const KEYBIND_STORAGE_KEY = 'valdris_keybinds_v1';

export const DEFAULT_KEYBINDS: KeybindConfig = {
  overworld: {
    moveUp: 'KeyW',
    moveDown: 'KeyS',
    moveLeft: 'KeyA',
    moveRight: 'KeyD',
    interact: 'Space',
    rest: 'KeyR',
    openCharacter: 'KeyC',
    openInventory: 'KeyI',
    openSkills: 'KeyK',
    openCrafting: 'KeyB',
    openQuests: 'KeyQ',
    openWorldMap: 'KeyM',
    quickSlot1: 'Digit5',
    quickSlot2: 'Digit6',
    quickSlot3: 'Digit7',
    quickSlot4: 'Digit8',
  },
  battle: {
    attack: 'Space',
    guard: 'KeyG',
    items: 'KeyE',
    flee: 'KeyF',
    cycleTarget: 'Tab',
    skill1: 'Digit1',
    skill2: 'Digit2',
    skill3: 'Digit3',
    skill4: 'Digit4',
    skill5: 'Digit5',
    skill6: 'Digit6',
  },
};

export const OVERWORLD_ACTION_META: { action: OverworldAction; label: string; group: string }[] = [
  { action: 'moveUp', label: 'Move Up', group: 'Movement' },
  { action: 'moveDown', label: 'Move Down', group: 'Movement' },
  { action: 'moveLeft', label: 'Move Left', group: 'Movement' },
  { action: 'moveRight', label: 'Move Right', group: 'Movement' },
  { action: 'interact', label: 'Interact (1-Tile) / Wait', group: 'Field Actions' },
  { action: 'rest', label: 'Campfire Rest', group: 'Field Actions' },
  { action: 'openCharacter', label: 'Character Stats', group: 'Menus' },
  { action: 'openInventory', label: 'Inventory & Gear', group: 'Menus' },
  { action: 'openSkills', label: 'Skills & Job Guild', group: 'Menus' },
  { action: 'openCrafting', label: 'Crafting & Cooking', group: 'Menus' },
  { action: 'openQuests', label: 'Quests & Party', group: 'Menus' },
  { action: 'openWorldMap', label: 'World Map', group: 'Menus' },
  { action: 'quickSlot1', label: 'Quick-Item Slot 1', group: 'Quick-Slots' },
  { action: 'quickSlot2', label: 'Quick-Item Slot 2', group: 'Quick-Slots' },
  { action: 'quickSlot3', label: 'Quick-Item Slot 3', group: 'Quick-Slots' },
  { action: 'quickSlot4', label: 'Quick-Item Slot 4', group: 'Quick-Slots' },
];

export const BATTLE_ACTION_META: { action: BattleActionKey; label: string; group: string }[] = [
  { action: 'attack', label: 'Basic Attack', group: 'Combat Commands' },
  { action: 'guard', label: 'Guard (-35% DMG)', group: 'Combat Commands' },
  { action: 'items', label: 'Toggle Combat Items', group: 'Combat Commands' },
  { action: 'flee', label: 'Attempt Flee', group: 'Combat Commands' },
  { action: 'cycleTarget', label: 'Switch Enemy Target', group: 'Combat Commands' },
  { action: 'skill1', label: 'Equipped Skill 1', group: 'Skill Bar' },
  { action: 'skill2', label: 'Equipped Skill 2', group: 'Skill Bar' },
  { action: 'skill3', label: 'Equipped Skill 3', group: 'Skill Bar' },
  { action: 'skill4', label: 'Equipped Skill 4', group: 'Skill Bar' },
  { action: 'skill5', label: 'Equipped Skill 5', group: 'Skill Bar' },
  { action: 'skill6', label: 'Equipped Skill 6', group: 'Skill Bar' },
];

export function formatKeyCode(code: string): string {
  if (!code) return '?';
  if (code.startsWith('Key')) return code.slice(3).toUpperCase();
  if (code.startsWith('Digit')) return code.slice(5);
  if (code.startsWith('Numpad')) return `Num${code.slice(6)}`;
  switch (code) {
    case 'Space': return 'SPACE';
    case 'ArrowUp': return '↑';
    case 'ArrowDown': return '↓';
    case 'ArrowLeft': return '←';
    case 'ArrowRight': return '→';
    case 'Tab': return 'TAB';
    case 'ShiftLeft':
    case 'ShiftRight': return 'SHIFT';
    case 'ControlLeft':
    case 'ControlRight': return 'CTRL';
    case 'AltLeft':
    case 'AltRight': return 'ALT';
    case 'BracketLeft': return '[';
    case 'BracketRight': return ']';
    case 'Minus': return '-';
    case 'Equal': return '=';
    case 'Comma': return ',';
    case 'Period': return '.';
    case 'Slash': return '/';
    case 'Semicolon': return ';';
    case 'Quote': return "'";
    case 'Backquote': return '`';
    default: return code.toUpperCase();
  }
}

export function loadKeybinds(): KeybindConfig {
  try {
    const raw = localStorage.getItem(KEYBIND_STORAGE_KEY);
    if (!raw) {
      return {
        overworld: { ...DEFAULT_KEYBINDS.overworld },
        battle: { ...DEFAULT_KEYBINDS.battle },
      };
    }
    const parsed = JSON.parse(raw) as Partial<KeybindConfig>;
    return {
      overworld: { ...DEFAULT_KEYBINDS.overworld, ...(parsed.overworld || {}) },
      battle: { ...DEFAULT_KEYBINDS.battle, ...(parsed.battle || {}) },
    };
  } catch {
    return {
      overworld: { ...DEFAULT_KEYBINDS.overworld },
      battle: { ...DEFAULT_KEYBINDS.battle },
    };
  }
}

export function saveKeybinds(config: KeybindConfig): void {
  try {
    localStorage.setItem(KEYBIND_STORAGE_KEY, JSON.stringify(config));
  } catch {
    // ignore quota errors
  }
}

export function resetKeybinds(): KeybindConfig {
  const fresh: KeybindConfig = {
    overworld: { ...DEFAULT_KEYBINDS.overworld },
    battle: { ...DEFAULT_KEYBINDS.battle },
  };
  saveKeybinds(fresh);
  return fresh;
}

/**
 * Validates and updates a keybinding.
 * Duplicate keys are FORBIDDEN within the same context (Overworld or Battle),
 * but the same key CAN be shared between Overworld and Battle.
 */
export function tryRebindKey(
  current: KeybindConfig,
  context: KeybindContext,
  action: OverworldAction | BattleActionKey,
  newCode: string
): { ok: boolean; config: KeybindConfig; error?: string } {
  if (newCode === 'Escape' || newCode === 'Enter') {
    return {
      ok: false,
      config: current,
      error: `${formatKeyCode(newCode)} is reserved for system menus and cannot be rebound.`,
    };
  }

  if (context === 'overworld') {
    const act = action as OverworldAction;
    for (const meta of OVERWORLD_ACTION_META) {
      if (meta.action !== act && current.overworld[meta.action] === newCode) {
        return {
          ok: false,
          config: current,
          error: `Key "${formatKeyCode(newCode)}" is already bound to "${meta.label}" in Overworld Controls! Choose a different key.`,
        };
      }
    }
    const updated: KeybindConfig = {
      overworld: { ...current.overworld, [act]: newCode },
      battle: { ...current.battle },
    };
    saveKeybinds(updated);
    return { ok: true, config: updated };
  } else {
    const act = action as BattleActionKey;
    for (const meta of BATTLE_ACTION_META) {
      if (meta.action !== act && current.battle[meta.action] === newCode) {
        return {
          ok: false,
          config: current,
          error: `Key "${formatKeyCode(newCode)}" is already bound to "${meta.label}" in Battle Controls! Choose a different key.`,
        };
      }
    }
    const updated: KeybindConfig = {
      overworld: { ...current.overworld },
      battle: { ...current.battle, [act]: newCode },
    };
    saveKeybinds(updated);
    return { ok: true, config: updated };
  }
}

export function getTutorialFlags(): { overworldSeen: boolean; battleSeen: boolean } {
  try {
    return {
      overworldSeen: localStorage.getItem('valdris_tutorial_overworld_v1') === '1',
      battleSeen: localStorage.getItem('valdris_tutorial_battle_v1') === '1',
    };
  } catch {
    return { overworldSeen: false, battleSeen: false };
  }
}

export function markTutorialSeen(kind: 'overworld' | 'battle'): void {
  try {
    localStorage.setItem(
      kind === 'overworld' ? 'valdris_tutorial_overworld_v1' : 'valdris_tutorial_battle_v1',
      '1'
    );
  } catch {
    // ignore storage errors
  }
}
