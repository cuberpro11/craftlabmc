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

export interface KitLayout {
  hotbar: (string | null)[]; // length 9
  offhand: string | null;
}

export interface KeybindsState {
  version?: number;
  keybinds: string[]; // length 9
  offhandKeybind: string;
  showOffhand: boolean;
  kitOrder: string[];
  hiddenKitIds: string[];
  layouts: Record<string, KitLayout>;
}

export interface SlotRef {
  kitId: string;
  slotType: 'hotbar' | 'offhand';
  index: number; // 0..8 for hotbar, 0 for offhand
}

export type ThemeMode = 'dark' | 'light';
