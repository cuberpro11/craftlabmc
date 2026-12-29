import { ITEMS } from './items';
import { KITS_BY_ID } from './kits';
import type { FingerId, KitLayout, SameFingerRule, SlotConflict } from './types';

export const CONFLICT_COLORS: { name: string; hex: string }[] = [
  { name: 'Red', hex: '#ef4444' },
  { name: 'Yellow', hex: '#facc15' },
  { name: 'Magenta', hex: '#ec4899' },
  { name: 'Lime', hex: '#84cc16' },
  { name: 'Orange', hex: '#fb923c' },
  { name: 'Cyan', hex: '#38bdf8' },
  { name: 'Violet', hex: '#c084fc' },
  { name: 'White', hex: '#f8fafc' },
];

export interface ConflictPreset {
  name: string;
  itemIds: string[];
}

export const KIT_CONFLICT_PRESETS: Record<string, ConflictPreset[]> = {
  spear_mace: [
    { name: 'Pearl Catch', itemIds: ['wind_charge', 'ender_pearl'] },
    { name: 'Lunge Swap', itemIds: ['wind_charge', 'netherite_spear'] },
    { name: 'Stun Slam', itemIds: ['netherite_axe', 'mace'] },
  ],
  mace: [
    { name: 'Pearl Catch', itemIds: ['wind_charge', 'ender_pearl'] },
    { name: 'Wind Mace', itemIds: ['wind_charge', 'density_mace'] },
    { name: 'Stun Slam', itemIds: ['netherite_axe', 'breach_mace'] },
  ],
  cart: [
    { name: 'Insta-Cart', itemIds: ['flame_bow', 'rail', 'tnt_minecart'] },
    { name: 'Web Cart', itemIds: ['cobweb', 'rail', 'tnt_minecart'] },
  ],
  vanilla: [
    { name: 'Crystal', itemIds: ['obsidian', 'end_crystal'] },
    { name: 'Anchor', itemIds: ['respawn_anchor', 'glowstone'] },
    { name: 'Pearl + Totem', itemIds: ['ender_pearl', 'totem_of_undying'] },
  ],
  uhc: [
    { name: 'Web + Lava', itemIds: ['cobweb_8', 'lava_bucket'] },
    { name: 'Axe + Sword', itemIds: ['diamond_axe', 'diamond_sword'] },
  ],
  smp: [
    { name: 'Axe + Sword', itemIds: ['netherite_axe', 'netherite_sword'] },
    { name: 'Pearl + Totem', itemIds: ['ender_pearl', 'totem_of_undying'] },
  ],
  axe: [{ name: 'Axe + Sword', itemIds: ['diamond_axe', 'diamond_sword'] }],
};

/**
 * Returns the distinct item IDs present in a base kit (preserving default hotbar + offhand order).
 */
export function getUniqueKitItems(baseKitId: string): string[] {
  const def = KITS_BY_ID[baseKitId];
  if (!def) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const id of [...def.defaultHotbar, def.defaultOffhand]) {
    if (id && ITEMS[id] && !seen.has(id)) {
      seen.add(id);
      out.push(id);
    }
  }
  return out;
}

/**
 * Picks the first unused X color from CONFLICT_COLORS for a kit's next rule.
 */
export function getNextConflictColor(existingRules: SameFingerRule[]): string {
  const used = new Set(existingRules.map((r) => r.color.toLowerCase()));
  const unused = CONFLICT_COLORS.find((c) => !used.has(c.hex.toLowerCase()));
  if (unused) return unused.hex;
  return CONFLICT_COLORS[existingRules.length % CONFLICT_COLORS.length].hex;
}

export interface RowConflictEvaluation {
  hotbarConflicts: SlotConflict[][]; // length 9
  offhandConflicts: SlotConflict[];
  violatedRuleIds: string[];
}

/**
 * Evaluates all Same-Finger Conflict rules for a single kit row against the active finger columns.
 * A rule triggers ONLY when 2 or more DISTINCT itemIds from rule.itemIds share the same non-null FingerId.
 */
export function evaluateRowConflicts(
  layout: KitLayout,
  rules: SameFingerRule[] | undefined,
  slotFingers: (FingerId | null)[],
  offhandFinger: FingerId | null,
  showOffhand: boolean,
): RowConflictEvaluation {
  const hotbarConflicts: SlotConflict[][] = Array.from({ length: 9 }, () => []);
  const offhandConflicts: SlotConflict[] = [];
  const violatedSet = new Set<string>();

  if (!rules || rules.length === 0) {
    return { hotbarConflicts, offhandConflicts, violatedRuleIds: [] };
  }

  for (const rule of rules) {
    if (rule.itemIds.length < 2) continue;
    const ruleItems = new Set(rule.itemIds);

    // Map FingerId -> slots matching this rule
    const byFinger = new Map<
      FingerId,
      { slotType: 'hotbar' | 'offhand'; index: number; itemId: string }[]
    >();

    for (let i = 0; i < 9; i++) {
      const itemId = layout.hotbar[i];
      const finger = slotFingers[i];
      if (!itemId || !finger || !ruleItems.has(itemId)) continue;
      const list = byFinger.get(finger) ?? [];
      list.push({ slotType: 'hotbar', index: i, itemId });
      byFinger.set(finger, list);
    }

    if (showOffhand && layout.offhand && offhandFinger && ruleItems.has(layout.offhand)) {
      const list = byFinger.get(offhandFinger) ?? [];
      list.push({ slotType: 'offhand', index: 0, itemId: layout.offhand });
      byFinger.set(offhandFinger, list);
    }

    for (const [fingerId, entries] of byFinger.entries()) {
      const distinctItems = new Set(entries.map((e) => e.itemId));
      if (distinctItems.size < 2) continue;

      violatedSet.add(rule.id);
      const conflict: SlotConflict = {
        ruleId: rule.id,
        ruleName: rule.name,
        color: rule.color,
        fingerId,
      };
      for (const entry of entries) {
        if (entry.slotType === 'offhand') {
          offhandConflicts.push(conflict);
        } else {
          hotbarConflicts[entry.index].push(conflict);
        }
      }
    }
  }

  return {
    hotbarConflicts,
    offhandConflicts,
    violatedRuleIds: Array.from(violatedSet),
  };
}
