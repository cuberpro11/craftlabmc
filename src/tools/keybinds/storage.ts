import { isValidFingerId } from './fingers';
import { DEFAULT_KEYBINDS, DEFAULT_OFFHAND_KEYBIND, KITS_BY_ID, MCPVP_KITS } from './kits';
import type { FingerId, KeybindsState, KitLayout, SlotRef, ThemeMode } from './types';

export const STORAGE_KEY = 'mc-toolkit:keybinds:v1';
export const LAYOUT_SCHEMA_VERSION = 2;
export const THEME_STORAGE_KEY = 'mc-toolkit:theme:v1';

export function createDefaultKitLayout(kitId: string): KitLayout {
  const def = KITS_BY_ID[kitId];
  if (!def) {
    return { hotbar: Array(9).fill(null), offhand: null };
  }
  return {
    hotbar: [...def.defaultHotbar],
    offhand: def.defaultOffhand,
  };
}

export function createDefaultState(): KeybindsState {
  const layouts: Record<string, KitLayout> = {};
  for (const kit of MCPVP_KITS) {
    layouts[kit.id] = createDefaultKitLayout(kit.id);
  }
  return {
    version: LAYOUT_SCHEMA_VERSION,
    keybinds: [...DEFAULT_KEYBINDS],
    offhandKeybind: DEFAULT_OFFHAND_KEYBIND,
    showOffhand: true,
    slotFingers: Array<FingerId | null>(9).fill(null),
    offhandFinger: null,
    showFingerColors: true,
    kitOrder: MCPVP_KITS.map((k) => k.id),
    hiddenKitIds: [],
    layouts,
  };
}

function sameMultiset(a: (string | null)[], b: (string | null)[]): boolean {
  const cleanA = a.filter((x): x is string => x !== null).sort();
  const cleanB = b.filter((x): x is string => x !== null).sort();
  if (cleanA.length !== cleanB.length) return false;
  return cleanA.every((val, idx) => val === cleanB[idx]);
}

/**
 * Validates and hydrates persisted state while ensuring locked kit pools match defaults.
 */
export function sanitizeState(raw: unknown): KeybindsState {
  const fallback = createDefaultState();
  if (!raw || typeof raw !== 'object') return fallback;
  const data = raw as Partial<KeybindsState>;

  const keybinds =
    Array.isArray(data.keybinds) && data.keybinds.length === 9
      ? data.keybinds.map((k, i) =>
          typeof k === 'string' && k.trim() ? k.trim().slice(0, 8) : DEFAULT_KEYBINDS[i],
        )
      : fallback.keybinds;

  const offhandKeybind =
    typeof data.offhandKeybind === 'string' && data.offhandKeybind.trim()
      ? data.offhandKeybind.trim().slice(0, 8)
      : fallback.offhandKeybind;

  const showOffhand =
    typeof data.showOffhand === 'boolean' ? data.showOffhand : fallback.showOffhand;

  const slotFingers: (FingerId | null)[] =
    Array.isArray(data.slotFingers) && data.slotFingers.length === 9
      ? data.slotFingers.map((f) => (isValidFingerId(f) ? f : null))
      : fallback.slotFingers;

  const offhandFinger: FingerId | null = isValidFingerId(data.offhandFinger)
    ? data.offhandFinger
    : null;

  const showFingerColors =
    typeof data.showFingerColors === 'boolean' ? data.showFingerColors : fallback.showFingerColors;

  const validKitIds = new Set(MCPVP_KITS.map((k) => k.id));
  const seen = new Set<string>();
  const kitOrder: string[] = [];
  if (Array.isArray(data.kitOrder)) {
    for (const id of data.kitOrder) {
      if (typeof id === 'string' && validKitIds.has(id) && !seen.has(id)) {
        kitOrder.push(id);
        seen.add(id);
      }
    }
  }
  for (const kit of MCPVP_KITS) {
    if (!seen.has(kit.id)) kitOrder.push(kit.id);
  }

  const hiddenKitIds = Array.isArray(data.hiddenKitIds)
    ? data.hiddenKitIds.filter((id): id is string => typeof id === 'string' && validKitIds.has(id))
    : [];

  const layouts: Record<string, KitLayout> = {};
  const isCurrentVersion = data.version === LAYOUT_SCHEMA_VERSION;
  for (const kit of MCPVP_KITS) {
    const saved = data.layouts?.[kit.id];
    const defaultPool = [...kit.defaultHotbar, kit.defaultOffhand];
    if (
      isCurrentVersion &&
      saved &&
      Array.isArray(saved.hotbar) &&
      saved.hotbar.length === 9 &&
      (saved.offhand === null || typeof saved.offhand === 'string') &&
      sameMultiset([...saved.hotbar, saved.offhand], defaultPool)
    ) {
      layouts[kit.id] = {
        hotbar: [...saved.hotbar],
        offhand: saved.offhand,
      };
    } else {
      layouts[kit.id] = createDefaultKitLayout(kit.id);
    }
  }

  return {
    version: LAYOUT_SCHEMA_VERSION,
    keybinds,
    offhandKeybind,
    showOffhand,
    slotFingers,
    offhandFinger,
    showFingerColors,
    kitOrder,
    hiddenKitIds,
    layouts,
  };
}

export function loadKeybindsState(): KeybindsState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createDefaultState();
    return sanitizeState(JSON.parse(raw));
  } catch {
    return createDefaultState();
  }
}

export function saveKeybindsState(state: KeybindsState): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore quota/private mode errors
  }
}

export function loadTheme(): ThemeMode {
  try {
    const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === 'light' || saved === 'dark') return saved;
  } catch {
    // ignore
  }
  return 'dark';
}

export function saveTheme(theme: ThemeMode): void {
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // ignore
  }
}

/**
 * Pure helper to swap two slots within the same kit row (supports hotbar <-> hotbar and hotbar <-> offhand).
 */
export function swapKitSlots(layout: KitLayout, from: SlotRef, to: SlotRef): KitLayout {
  if (from.kitId !== to.kitId) return layout;
  if (from.slotType === to.slotType && from.index === to.index) return layout;

  const nextHotbar = [...layout.hotbar];
  let nextOffhand = layout.offhand;

  const getVal = (ref: SlotRef) => (ref.slotType === 'offhand' ? nextOffhand : nextHotbar[ref.index]);
  const setVal = (ref: SlotRef, val: string | null) => {
    if (ref.slotType === 'offhand') {
      nextOffhand = val;
    } else {
      nextHotbar[ref.index] = val;
    }
  };

  const fromVal = getVal(from);
  const toVal = getVal(to);
  setVal(from, toVal);
  setVal(to, fromVal);

  return {
    hotbar: nextHotbar,
    offhand: nextOffhand,
  };
}

/**
 * Formats keyboard / mouse events into concise Minecraft-style keybind labels.
 */
export function formatKeyboardEvent(e: Pick<KeyboardEvent, 'code' | 'key'>): string | null {
  if (e.code === 'Escape') return null;

  if (e.code.startsWith('Digit')) return e.code.slice(5);
  if (e.code.startsWith('Key')) return e.code.slice(3);
  if (e.code.startsWith('Numpad')) return `N${e.code.slice(6)}`;
  if (/^F([1-9]|1[0-2])$/.test(e.code)) return e.code;

  const map: Record<string, string> = {
    Backquote: '`',
    Minus: '-',
    Equal: '=',
    BracketLeft: '[',
    BracketRight: ']',
    Backslash: '\\',
    Semicolon: ';',
    Quote: "'",
    Comma: ',',
    Period: '.',
    Slash: '/',
    Space: 'SPC',
    Tab: 'TAB',
    CapsLock: 'CAPS',
    ShiftLeft: 'LSHF',
    ShiftRight: 'RSHF',
    ControlLeft: 'LCTL',
    ControlRight: 'RCTL',
    AltLeft: 'LALT',
    AltRight: 'RALT',
    Backspace: 'BKSP',
    Enter: 'ENT',
    ArrowUp: 'UP',
    ArrowDown: 'DN',
    ArrowLeft: 'LT',
    ArrowRight: 'RT',
  };

  if (map[e.code]) return map[e.code];
  if (e.key && e.key.length === 1) return e.key.toUpperCase();
  return e.code.slice(0, 6).toUpperCase();
}

export function formatMouseButton(button: number): string | null {
  switch (button) {
    case 0:
      return 'LMB';
    case 1:
      return 'MMB';
    case 2:
      return 'RMB';
    case 3:
      return 'MB4';
    case 4:
      return 'MB5';
    default:
      return `MB${button + 1}`;
  }
}

export function formatWheelDirection(deltaY: number): string | null {
  if (deltaY < 0) return 'MWU';
  if (deltaY > 0) return 'MWD';
  return null;
}
