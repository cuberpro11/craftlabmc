import { getUniqueKitItems } from './conflicts';
import { isValidFingerId } from './fingers';
import { DEFAULT_KEYBINDS, DEFAULT_OFFHAND_KEYBIND, KITS_BY_ID, MCPVP_KITS } from './kits';
import type {
  FingerId,
  KeybindsState,
  KitLayout,
  KitRowInstance,
  SameFingerRule,
  SlotRef,
  ThemeMode,
} from './types';

export const STORAGE_KEY = 'mc-toolkit:keybinds:v1';
export const LAYOUT_SCHEMA_VERSION = 2;
export const THEME_STORAGE_KEY = 'mc-toolkit:theme:v1';

export function createDefaultKitLayout(baseKitId: string): KitLayout {
  const def = KITS_BY_ID[baseKitId];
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
  const kitRows: KitRowInstance[] = [];
  for (const kit of MCPVP_KITS) {
    kitRows.push({ rowId: kit.id, baseKitId: kit.id, isDuplicate: false });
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
    kitRows,
    hiddenRowIds: [],
    layouts,
    sameFingerRules: {},
  };
}

function sameMultiset(a: (string | null)[], b: (string | null)[]): boolean {
  const cleanA = a.filter((x): x is string => x !== null).sort();
  const cleanB = b.filter((x): x is string => x !== null).sort();
  if (cleanA.length !== cleanB.length) return false;
  return cleanA.every((val, idx) => val === cleanB[idx]);
}

function sanitizeRulesMap(raw: unknown): Record<string, SameFingerRule[]> {
  if (!raw || typeof raw !== 'object') return {};
  const out: Record<string, SameFingerRule[]> = {};
  for (const [baseKitId, list] of Object.entries(raw as Record<string, unknown>)) {
    if (!KITS_BY_ID[baseKitId] || !Array.isArray(list)) continue;
    const validItems = new Set(getUniqueKitItems(baseKitId));
    const cleanList: SameFingerRule[] = [];
    for (const item of list) {
      if (!item || typeof item !== 'object') continue;
      const r = item as Partial<SameFingerRule>;
      if (typeof r.id !== 'string' || !r.id.trim()) continue;
      if (!Array.isArray(r.itemIds)) continue;
      const filteredItems = Array.from(
        new Set(r.itemIds.filter((id): id is string => typeof id === 'string' && validItems.has(id))),
      );
      if (filteredItems.length < 2) continue;
      const color =
        typeof r.color === 'string' && /^#[0-9a-fA-F]{6}$/.test(r.color) ? r.color : '#ef4444';
      const name =
        typeof r.name === 'string' && r.name.trim() ? r.name.trim().slice(0, 48) : 'Conflict Rule';
      cleanList.push({
        id: r.id,
        name,
        itemIds: filteredItems,
        color,
      });
    }
    if (cleanList.length > 0) {
      out[baseKitId] = cleanList;
    }
  }
  return out;
}

interface LegacyStateShape extends Partial<KeybindsState> {
  kitOrder?: unknown;
  hiddenKitIds?: unknown;
}

/**
 * Validates and hydrates persisted state (migrating legacy kitOrder/hiddenKitIds cleanly)
 * while ensuring locked kit pools match defaults.
 */
export function sanitizeState(raw: unknown): KeybindsState {
  const fallback = createDefaultState();
  if (!raw || typeof raw !== 'object') return fallback;
  const data = raw as LegacyStateShape;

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
  const seenRowIds = new Set<string>();
  const seenBaseKits = new Set<string>();
  const kitRows: KitRowInstance[] = [];

  if (Array.isArray(data.kitRows)) {
    for (const entry of data.kitRows) {
      if (!entry || typeof entry !== 'object') continue;
      const r = entry as Partial<KitRowInstance>;
      if (
        typeof r.rowId !== 'string' ||
        !r.rowId.trim() ||
        typeof r.baseKitId !== 'string' ||
        !validKitIds.has(r.baseKitId) ||
        seenRowIds.has(r.rowId)
      ) {
        continue;
      }
      const isDuplicate = r.rowId !== r.baseKitId || Boolean(r.isDuplicate);
      seenRowIds.add(r.rowId);
      if (!isDuplicate) seenBaseKits.add(r.baseKitId);
      kitRows.push({
        rowId: r.rowId,
        baseKitId: r.baseKitId,
        label: typeof r.label === 'string' && r.label.trim() ? r.label.trim().slice(0, 40) : undefined,
        isDuplicate,
      });
    }
  } else if (Array.isArray(data.kitOrder)) {
    // Seamless migration from legacy kitOrder
    for (const id of data.kitOrder) {
      if (typeof id === 'string' && validKitIds.has(id) && !seenRowIds.has(id)) {
        seenRowIds.add(id);
        seenBaseKits.add(id);
        kitRows.push({ rowId: id, baseKitId: id, isDuplicate: false });
      }
    }
  }

  // Ensure every base kit row exists
  for (const kit of MCPVP_KITS) {
    if (!seenBaseKits.has(kit.id) && !seenRowIds.has(kit.id)) {
      seenRowIds.add(kit.id);
      kitRows.push({ rowId: kit.id, baseKitId: kit.id, isDuplicate: false });
    }
  }

  const rawHidden = Array.isArray(data.hiddenRowIds)
    ? data.hiddenRowIds
    : Array.isArray(data.hiddenKitIds)
      ? data.hiddenKitIds
      : [];
  const hiddenRowIds = rawHidden.filter(
    (id): id is string => typeof id === 'string' && seenRowIds.has(id),
  );

  const layouts: Record<string, KitLayout> = {};
  const isCurrentVersion = data.version === LAYOUT_SCHEMA_VERSION;
  for (const row of kitRows) {
    const def = KITS_BY_ID[row.baseKitId];
    const saved = data.layouts?.[row.rowId];
    const defaultPool = [...def.defaultHotbar, def.defaultOffhand];
    if (
      isCurrentVersion &&
      saved &&
      Array.isArray(saved.hotbar) &&
      saved.hotbar.length === 9 &&
      (saved.offhand === null || typeof saved.offhand === 'string') &&
      sameMultiset([...saved.hotbar, saved.offhand], defaultPool)
    ) {
      layouts[row.rowId] = {
        hotbar: [...saved.hotbar],
        offhand: saved.offhand,
      };
    } else {
      layouts[row.rowId] = createDefaultKitLayout(row.baseKitId);
    }
  }

  const sameFingerRules = sanitizeRulesMap(data.sameFingerRules);

  return {
    version: LAYOUT_SCHEMA_VERSION,
    keybinds,
    offhandKeybind,
    showOffhand,
    slotFingers,
    offhandFinger,
    showFingerColors,
    kitRows,
    hiddenRowIds,
    layouts,
    sameFingerRules,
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
  if (from.rowId !== to.rowId) return layout;
  if (from.slotType === to.slotType && from.index === to.index) return layout;

  const nextHotbar = [...layout.hotbar];
  let nextOffhand = layout.offhand;

  const getVal = (ref: SlotRef) =>
    ref.slotType === 'offhand' ? nextOffhand : nextHotbar[ref.index];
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
 * Clones a kit row right underneath sourceRowId with an auto-numbered label (e.g. "Spear Mace #2").
 */
export function createDuplicateRow(state: KeybindsState, sourceRowId: string): KeybindsState {
  const idx = state.kitRows.findIndex((r) => r.rowId === sourceRowId);
  if (idx < 0) return state;
  const source = state.kitRows[idx];
  const def = KITS_BY_ID[source.baseKitId];
  if (!def) return state;

  const existingIds = new Set(state.kitRows.map((r) => r.rowId));
  let num = 2;
  let newRowId = `${source.baseKitId}__dup_${num}`;
  while (existingIds.has(newRowId)) {
    num++;
    newRowId = `${source.baseKitId}__dup_${num}`;
  }

  const sameBaseCount = state.kitRows.filter((r) => r.baseKitId === source.baseKitId).length;
  const label = `${def.name} #${sameBaseCount + 1}`;
  const sourceLayout = state.layouts[sourceRowId] ?? createDefaultKitLayout(source.baseKitId);

  const newRow: KitRowInstance = {
    rowId: newRowId,
    baseKitId: source.baseKitId,
    label,
    isDuplicate: true,
  };

  const nextRows = [...state.kitRows];
  nextRows.splice(idx + 1, 0, newRow);

  return {
    ...state,
    kitRows: nextRows,
    layouts: {
      ...state.layouts,
      [newRowId]: {
        hotbar: [...sourceLayout.hotbar],
        offhand: sourceLayout.offhand,
      },
    },
  };
}

/**
 * Reorders kitRows cleanly when dragging a row before or after a target row.
 */
export function reorderKitRows(
  rows: KitRowInstance[],
  draggedRowId: string,
  targetRowId: string,
  position: 'before' | 'after',
): KitRowInstance[] {
  if (draggedRowId === targetRowId) return rows;
  const fromIdx = rows.findIndex((r) => r.rowId === draggedRowId);
  const toIdx = rows.findIndex((r) => r.rowId === targetRowId);
  if (fromIdx < 0 || toIdx < 0) return rows;

  const next = [...rows];
  const [moved] = next.splice(fromIdx, 1);
  const adjustedTargetIdx = next.findIndex((r) => r.rowId === targetRowId);
  const insertAt = position === 'before' ? adjustedTargetIdx : adjustedTargetIdx + 1;
  next.splice(insertAt, 0, moved);
  return next;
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
