export type ItemCategory =
  | 'sword'
  | 'axe'
  | 'mace'
  | 'spear'
  | 'wind_charge'
  | 'pearl'
  | 'gapple'
  | 'totem'
  | 'shield'
  | 'potion_heal'
  | 'potion_buff'
  | 'ranged'
  | 'explosive'
  | 'utility'
  | 'block'
  | 'mobility'
  | 'food';

export type FingerId = 'pinky' | 'ring' | 'middle' | 'index' | 'thumb' | 'mouse';

export interface FingerMeta {
  id: FingerId;
  label: string;
  shortLabel: string;
  color: string;
}

export interface McItem {
  id: string;
  name: string;
  texture: string;
  category: ItemCategory;
  badge?: string;
  badgeColor?: string;
  enchanted?: boolean;
}

export interface KitDefinition {
  id: string;
  name: string;
  shortDesc: string;
  accent: string;
  iconItemId: string;
  defaultHotbar: (string | null)[]; // length 9
  defaultOffhand: string | null;
}

export interface KitRowInstance {
  rowId: string; // e.g. 'spear_mace' or 'spear_mace__dup_1'
  baseKitId: string; // e.g. 'spear_mace' (links to MCPVP_KITS & shared Same-Finger Conflicts)
  label?: string; // e.g. 'Spear Mace #2'
  isDuplicate?: boolean;
}

export interface SameFingerRule {
  id: string;
  name: string;
  itemIds: string[]; // 2+ distinct itemIds from that baseKitId
  color: string;
}

export interface SlotConflict {
  ruleId: string;
  ruleName: string;
  color: string;
  fingerId: FingerId;
}

export interface KitLayout {
  hotbar: (string | null)[]; // length 9
  offhand: string | null;
}

export interface KeybindsState {
  version?: number;
  keybinds: string[]; // length 9
  offhandKeybind: string;
  showOffhand: boolean;
  slotFingers: (FingerId | null)[]; // length 9
  offhandFinger: FingerId | null;
  showFingerColors: boolean;
  kitRows: KitRowInstance[];
  hiddenRowIds: string[];
  layouts: Record<string, KitLayout>; // keyed by rowId
  sameFingerRules: Record<string, SameFingerRule[]>; // keyed by baseKitId
}

export interface SlotRef {
  rowId: string;
  slotType: 'hotbar' | 'offhand';
  index: number; // 0..8 for hotbar, 0 for offhand
}

export type ThemeMode = 'dark' | 'light';
